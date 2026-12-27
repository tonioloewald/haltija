import { describe, it, expect } from 'bun:test'
import endpoints from '../apps/mcp/src/endpoints.json'
import {
  buildCatalog, search, formatResults, planRun, legacyGuidance, legacyToolName, findEndpoint, type EndpointDef,
} from '../apps/mcp/src/catalog'
import { TEST_STEP_ACTIONS, ASSERTION_TYPE_NAMES, staticStepIssue } from './test-actions'

// The two MCP tools' logic (virta #4229): what `search` finds, the request `run` makes, and what a
// client calling an old per-endpoint tool is told. src/mcp-package.test.ts drives the shipped server.
const ENDPOINTS = endpoints as EndpointDef[]
const CATALOG = buildCatalog(ENDPOINTS)

describe('the catalog search reads', () => {
  it('holds every endpoint, step action and assertion type', () => {
    const names = (kind: string) => CATALOG.filter((e) => e.kind === kind).map((e) => e.name)
    expect(names('endpoint')).toEqual(ENDPOINTS.map((e) => e.path))
    expect(names('step')).toEqual([...TEST_STEP_ACTIONS])
    expect(names('assertion')).toEqual([...ASSERTION_TYPE_NAMES])
  })

  it("every entry's run example is valid JSON, and every step it shows passes validation", () => {
    for (const e of CATALOG) {
      const run = JSON.parse(e.run)
      for (const step of run.steps ?? []) expect(staticStepIssue(step)).toBeNull()
      if (run.endpoint) expect(findEndpoint(ENDPOINTS, run.endpoint)).toBeTruthy()
    }
  })
})

describe('search', () => {
  it('finds by what you want to do', () => {
    expect(search(CATALOG, 'screenshot').entries[0].name).toBe('/screenshot')
    expect(search(CATALOG, 'console').entries.map((e) => e.name)).toContain('/console')
  })

  it('an exact name comes first, with its whole description', () => {
    const found = search(CATALOG, '/tree')
    expect(found.exact).toBe(true)
    expect(found.entries[0].name).toBe('/tree')
    const tree = ENDPOINTS.find((e) => e.path === '/tree')!
    expect(formatResults(found, '/tree', CATALOG)).toContain(tree.description!.trim().split('\n').pop()!.trim())
  })

  it('a word that is both an endpoint and a step finds both', () => {
    const kinds = search(CATALOG, 'click').entries.filter((e) => e.name.replace('/', '') === 'click').map((e) => e.kind)
    expect(kinds.sort()).toEqual(['endpoint', 'step'])
  })

  it('finds assertion types, by name and by the old tool spelling of an endpoint', () => {
    expect(search(CATALOG, 'not-exists').entries[0]).toMatchObject({ kind: 'assertion', name: 'not-exists' })
    expect(search(CATALOG, 'events_watch').entries[0].name).toBe('/events/watch')
  })

  it('leaves deprecated endpoints out unless named exactly', () => {
    expect(search(CATALOG, 'select start', 20).entries.map((e) => e.name)).not.toContain('/select/start')
    expect(search(CATALOG, '/select/start').entries[0].name).toBe('/select/start')
  })

  it('an empty query lists everything that is not deprecated, and nothing says nothing matched', () => {
    const all = formatResults(search(CATALOG, ''), '', CATALOG)
    for (const e of CATALOG.filter((e) => !e.deprecated)) expect(all).toContain(`  ${e.name} — `)
    expect(all).not.toContain('/select/start')
    expect(formatResults(search(CATALOG, 'zzqx'), 'zzqx', CATALOG)).toContain('Nothing matches')
  })
})

describe('planRun: the request run makes', () => {
  it('code runs as /eval', () => {
    expect(planRun(ENDPOINTS, { code: 'document.title', window: 'w1' })).toEqual({ method: 'POST', path: '/eval', body: { code: 'document.title', window: 'w1' } })
  })

  it('steps run as one test', () => {
    const steps = [{ action: 'click', selector: '#a' }]
    expect(planRun(ENDPOINTS, { steps })).toEqual({ method: 'POST', path: '/test/run', body: { test: { version: 1, name: 'mcp run', steps }, format: 'json' } })
  })

  it('an endpoint gets its args as the body, and window where the schema takes it', () => {
    expect(planRun(ENDPOINTS, { endpoint: '/tree', args: { depth: 2 }, window: 'w1' })).toEqual({ method: 'POST', path: '/tree', body: { depth: 2, window: 'w1' } })
  })

  it('an image comes back inline unless the caller asks for a file', () => {
    expect(planRun(ENDPOINTS, { endpoint: '/screenshot' })).toEqual({ method: 'POST', path: '/screenshot', body: { file: false } })
    expect(planRun(ENDPOINTS, { endpoint: '/screenshot', args: { file: true } })).toMatchObject({ body: { file: true } })
    expect(planRun(ENDPOINTS, { endpoint: '/click', args: { selector: '#a' } })).toMatchObject({ body: { selector: '#a' } })
  })

  it('an example names the element to act on', () => {
    expect(CATALOG.find((e) => e.name === '/click')!.run).toBe('{"endpoint":"/click","args":{"selector":"…"}}')
  })

  it('a GET endpoint gets its args and window as query parameters', () => {
    expect(planRun(ENDPOINTS, { endpoint: 'console', window: 'w 1' })).toEqual({ method: 'GET', path: '/console?window=w+1' })
  })

  it('refuses none, or more than one, of code, steps and endpoint, and an unknown endpoint', () => {
    expect(planRun(ENDPOINTS, {})).toHaveProperty('error')
    expect(planRun(ENDPOINTS, { code: '1', endpoint: '/status' })).toHaveProperty('error')
    expect(planRun(ENDPOINTS, { steps: [] })).toHaveProperty('error')
    expect((planRun(ENDPOINTS, { endpoint: '/nope' }) as { error: string }).error).toContain('No endpoint')
  })
})

describe('an old per-endpoint tool name gets the run call that replaces it', () => {
  it('every old name is answered, and none collides with the new tools', () => {
    for (const ep of ENDPOINTS) {
      const name = legacyToolName(ep.path)
      expect(['search', 'run']).not.toContain(name)
      expect(legacyGuidance(ENDPOINTS, name)).toContain(`run {"endpoint":"${ep.path}"`)
    }
  })

  it('carries the arguments over, and offers the step form for a page action', () => {
    const g = legacyGuidance(ENDPOINTS, 'click', { selector: '#save' })!
    expect(g).toContain('`click` is no longer a tool')
    expect(g).toContain('run {"endpoint":"/click","args":{"selector":"#save"}}')
    expect(g).toContain('run {"steps":[{"action":"click"')
    expect(legacyGuidance(ENDPOINTS, 'tabs_open')).toContain('"action":"tabs-open"')
    expect(legacyGuidance(ENDPOINTS, 'status')).not.toContain('steps')
  })

  it('eval becomes run {code}', () => {
    expect(legacyGuidance(ENDPOINTS, 'eval', { code: 'document.title' })).toContain('run {"code":"document.title"}')
  })

  it('a name that was never a tool gets nothing to translate', () => {
    expect(legacyGuidance(ENDPOINTS, 'frobnicate')).toBeNull()
  })
})
