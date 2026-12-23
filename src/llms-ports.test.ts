import { describe, it, expect, afterAll } from 'bun:test'
import { spawn, type Subprocess } from 'bun'
import { mkdtempSync, readFileSync, rmSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { embedDocsForServer, loaderSnippetHtml } from './loader-snippet'
import { DEFAULT_HTTP_PORT, DEFAULT_HTTPS_PORT } from './ports'
import { isolatedServerEnv, uniqueTestPort } from './test-ports'
import { waitForServer, SERVER_START_HOOK_MS } from './test-support'

// A project server's /llms.txt must tell agents to embed a loader pointed at ITS OWN ports, not
// the shared channel's 8700/8701 (virta #4145). llms.txt is generated with the shared ports.
const LLMS = readFileSync(join(import.meta.dir, '..', 'llms.txt'), 'utf8')
const SHARED = [`\${host}:${DEFAULT_HTTP_PORT}\``, `\${host}:${DEFAULT_HTTPS_PORT}\``, `localhost:${DEFAULT_HTTP_PORT}`, `localhost:${DEFAULT_HTTPS_PORT}`]

describe('embedDocsForServer (#4145)', () => {
  it('llms.txt carries the default loader, the block it replaces', () => {
    // Without this, the rewrite below would silently change nothing.
    expect(LLMS).toContain(loaderSnippetHtml())
  })

  it('the shared channel serves the docs unchanged', () => {
    expect(embedDocsForServer(LLMS, { httpPort: DEFAULT_HTTP_PORT, httpsPort: DEFAULT_HTTPS_PORT })).toBe(LLMS)
  })

  it('a project server names its own ports, and no shared-channel address remains', () => {
    const out = embedDocsForServer(LLMS, { httpPort: 8720, httpsPort: 51234 })
    expect(out).toContain('${host}:8720`')
    expect(out).toContain('${host}:51234`')
    expect(out).toContain('ws://localhost:8720/ws/browser')
    for (const s of SHARED) expect(out).not.toContain(s)
    // Prose about the shared default stays true as written.
    expect(out).toContain(`shared default port ${DEFAULT_HTTP_PORT}`)
  })

  it('with no HTTPS listener, nothing points at the shared 8701', () => {
    const out = embedDocsForServer(LLMS, { httpPort: 8720, httpsPort: null })
    for (const s of SHARED) expect(out).not.toContain(s)
  })
})

describe('a spawned project server serves /llms.txt for its own ports (#4145)', () => {
  const dir = mkdtempSync(join(tmpdir(), 'haltija-llms-ports-'))
  let proc: Subprocess | null = null
  afterAll(() => {
    proc?.kill()
    rmSync(dir, { recursive: true, force: true })
  })

  it('both transports on a custom HTTP port: an ephemeral HTTPS port, and /llms.txt names both', async () => {
    const port = uniqueTestPort()
    // No DEV_CHANNEL_HTTPS_PORT: a custom HTTP port takes an ephemeral HTTPS port, never 8701.
    proc = spawn({
      cmd: ['bun', 'run', join(import.meta.dir, '..', 'bin', 'server.ts')],
      env: { ...(process.env as Record<string, string>), ...isolatedServerEnv(dir), HALTIJA_PORT: String(port), DEV_CHANNEL_MODE: 'both' },
      stdout: 'pipe',
      stderr: 'pipe',
    })
    const status = await waitForServer(`http://localhost:${port}`, proc)
    expect(status.transports.https.listening).toBe(true)
    const httpsPort = status.transports.https.port
    expect(httpsPort).not.toBe(DEFAULT_HTTPS_PORT)
    const llms = await (await fetch(`http://localhost:${port}/llms.txt`)).text()
    expect(llms).toContain(`\${host}:${port}\``)
    expect(llms).toContain(`\${host}:${httpsPort}\``)
    for (const s of SHARED) expect(llms).not.toContain(s)
  }, SERVER_START_HOOK_MS)
})
