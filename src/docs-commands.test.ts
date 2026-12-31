/**
 * Every `hj` command the agent-facing docs name must be one `hj` accepts (board #6249).
 *
 * DOCS.md (served at /docs) once built its command list by turning each endpoint path into
 * `hj <path-with-dashes>`, without asking `src/cli-commands.ts`, which is THE list of what `hj`
 * accepts. So it told agents to run `hj select-status`, which answers "Unknown command", and
 * `hj events-stats`, which is worse: `hj` auto-runs the single closest fuzzy match, so it quietly
 * ran plain `hj events` (a different endpoint) and reported nothing amiss. `hj help` advertised
 * `events … stats` and `select … status` the same way.
 *
 * Same shape as how `hj wait` became uninvokable: one idea, two lists. This reads both documents
 * and asks the CLI's own resolver about every name in them.
 */
import { describe, it, expect } from 'bun:test'
import { readFileSync, mkdtempSync } from 'fs'
import { join } from 'path'
import { tmpdir } from 'os'
import { isKnownCommand } from './cli-commands'
import { listSubcommands } from '../bin/cli-subcommand.mjs'

const DOCS_MD = readFileSync(join(import.meta.dir, '..', 'DOCS.md'), 'utf-8')
const HELP = listSubcommands().replace(/\x1b\[[0-9;]*m/g, '')

describe('the commands the docs name resolve (#6249)', () => {
  it('every `hj <command>` in DOCS.md is a command hj accepts', () => {
    const named = [...DOCS_MD.matchAll(/`hj ([a-zA-Z][\w-]*)/g)].map((m) => m[1])
    expect(named.length).toBeGreaterThan(30)
    expect([...new Set(named.filter((c) => !isKnownCommand(c)))]).toEqual([])
  })

  it("every `noun a|b|c` in hj help reaches noun-a, not a fuzzy neighbour", () => {
    const lines = [...HELP.matchAll(/^\s+([a-z][a-z-]*) ([a-z]+(?:\|[a-z]+)+)\b/gm)]
    expect(lines.length).toBeGreaterThan(5)
    const unrouted = lines.flatMap(([, noun, subs]) =>
      subs.split('|').map((s) => `${noun}-${s}`).filter((c) => !isKnownCommand(c)),
    )
    // `tabs open|close|focus` and the rest resolve by joining the two words; one that doesn't join
    // falls through to the noun with the sub as an argument, or to a fuzzy match.
    expect(unrouted).toEqual([])
  })

  it('an endpoint with no CLI form is listed by its REST path, not as a command', () => {
    // /select has no `hj select` route of its own; the docs must not invent one.
    expect(DOCS_MD).not.toMatch(/`hj select \[/)
    expect(DOCS_MD).toMatch(/`POST \/select/)
  })

  it('a bare noun takes its default with a flag after it, as without one', () => {
    // Port 1: nothing listens, so a command that resolved says "nothing is answering" and one
    // that didn't says "Unknown command". No real server, registry or browser is involved.
    const env = { ...process.env, HALTIJA_REGISTRY_DIR: mkdtempSync(join(tmpdir(), 'hj-reg-')) }
    for (const noun of ['mutations', 'video', 'select', 'tabs']) {
      for (const argv of [[noun], [noun, '--json']]) {
        const r = Bun.spawnSync(['node', join(import.meta.dir, '..', 'bin', 'hj.mjs'), '--port', '1', '--no-launch', ...argv], { env })
        const out = r.stdout.toString() + r.stderr.toString()
        expect(`${argv.join(' ')}: ${out.includes('Unknown command')}`).toBe(`${argv.join(' ')}: false`)
      }
    }
  })
})
