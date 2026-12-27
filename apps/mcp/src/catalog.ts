/**
 * What the two MCP tools know (virta #4229): the catalog `search` looks through, the request `run`
 * makes, and what to tell a client that calls one of the old per-endpoint tools.
 *
 * Pure, so it is tested directly (src/mcp-catalog.test.ts); index.ts does the I/O.
 *
 * Why two tools: every tool definition sits in the model's context on every turn. One tool per
 * endpoint (67 of them) spent that before the agent did anything. `search` finds what haltija can
 * do and how to call it; `run` does it.
 */
import { TEST_ACTIONS, ASSERTION_TYPES } from '../../../src/test-actions'

export interface EndpointDef {
  path: string
  method: 'GET' | 'POST'
  summary: string
  description?: string
  inputSchema?: { type: 'object'; properties?: Record<string, any>; required?: string[] }
}

export interface Entry {
  kind: 'endpoint' | 'step' | 'assertion'
  /** `/click`, `click` (a step action) or `exists` (an assertion type). */
  name: string
  summary: string
  description: string
  /** The `run` arguments that do it, as JSON. */
  run: string
  /** One line per argument, for endpoints. */
  args: string[]
  deprecated: boolean
}

const json = (v: unknown) => JSON.stringify(v)

function placeholder(schema: any): unknown {
  const type = Array.isArray(schema?.type) ? schema.type.find((t: string) => t !== 'null') : schema?.type
  if (Array.isArray(schema?.enum)) return schema.enum.find((v: unknown) => v !== null) ?? '…'
  return type === 'number' ? 0 : type === 'boolean' ? true : type === 'array' ? [] : type === 'object' ? {} : '…'
}

function argLines(ep: EndpointDef): string[] {
  const props = ep.inputSchema?.properties || {}
  const required = new Set(ep.inputSchema?.required || [])
  return Object.entries(props).map(([name, p]) => {
    const type = Array.isArray(p?.type) ? p.type.filter((t: string) => t !== 'null').join('|') : p?.type || 'any'
    return `${name} (${type}${required.has(name) ? ', required' : ''})${p?.description ? ` — ${p.description}` : ''}`
  })
}

export function buildCatalog(endpoints: EndpointDef[]): Entry[] {
  const out: Entry[] = []
  for (const ep of endpoints) {
    const props = ep.inputSchema?.properties || {}
    // The required fields, plus the element to act on when the endpoint takes one: `/click` with no
    // selector is not an example anyone can use.
    const required = ep.inputSchema?.required || []
    const shown = required.length === 0 && 'selector' in props ? ['selector'] : required
    const args = Object.fromEntries(shown.map((k) => [k, placeholder(props[k])]))
    out.push({
      kind: 'endpoint',
      name: ep.path,
      summary: ep.summary,
      description: ep.description || '',
      run: json(shown.length ? { endpoint: ep.path, args } : { endpoint: ep.path }),
      args: argLines(ep),
      deprecated: ep.summary.startsWith('[Deprecated]'),
    })
  }
  for (const [action, doc] of Object.entries(TEST_ACTIONS)) {
    out.push({
      kind: 'step',
      name: action,
      summary: doc.summary,
      description: `Fields: ${doc.fields ?? 'none'}`,
      run: json({ steps: [JSON.parse(doc.example)] }),
      args: [],
      deprecated: false,
    })
  }
  for (const [type, doc] of Object.entries(ASSERTION_TYPES)) {
    out.push({
      kind: 'assertion',
      name: type,
      summary: doc.summary,
      description: `Fields: ${doc.fields}`,
      run: json({ steps: [{ action: 'assert', assertion: JSON.parse(doc.example) }] }),
      args: [],
      deprecated: false,
    })
  }
  return out
}

const bare = (name: string) => name.replace(/^\//, '').toLowerCase()
const words = (s: string) => s.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean)

/**
 * Rank entries by how well they match `query`. A name match outranks a summary match, which
 * outranks the description; deprecated endpoints only appear when asked for by name.
 */
export function search(catalog: Entry[], query: string, limit = 5): { entries: Entry[]; exact: boolean } {
  const q = query.trim().toLowerCase()
  const terms = words(q)
  const scored = catalog.map((e) => {
    const name = bare(e.name)
    const nameWords = words(name)
    let score = 0
    if (name === bare(q) || name.replace(/\//g, '_') === bare(q) || name.replace(/\//g, '-') === bare(q)) score += 100
    for (const t of terms) {
      if (nameWords.includes(t)) score += 10
      else if (name.includes(t)) score += 5
      if (words(e.summary).includes(t)) score += 3
      if (words(e.description).includes(t)) score += 1
    }
    if (e.deprecated && score < 100) score = 0
    return { e, score }
  })
  const hits = scored.filter((s) => s.score > 0).sort((a, b) => b.score - a.score)
  const exact = hits.length > 0 && hits[0].score >= 100
  return { entries: hits.slice(0, exact ? Math.min(limit, 3) : limit).map((s) => s.e), exact }
}

/** The text `search` returns. The top entry of an exact match gets its whole description. */
export function formatResults(found: { entries: Entry[]; exact: boolean }, query: string, catalog: Entry[]): string {
  if (!query.trim()) return overview(catalog)
  if (!found.entries.length) {
    return `Nothing matches "${query}". Search a word for what you want to do (click, screenshot, wait, console, tabs), or search with an empty query for everything.`
  }
  return found.entries
    .map((e, i) => {
      const full = found.exact && i === 0
      const body = full ? e.description : e.description.split(/\n\s*\n/)[0]
      const head = e.kind === 'endpoint' ? `endpoint ${e.name}` : e.kind === 'step' ? `step action "${e.name}"` : `assertion type "${e.name}"`
      return [
        `${head} — ${e.summary}`,
        `  run ${e.run}`,
        ...(e.args.length ? ['  args:', ...e.args.map((a) => `    ${a}`)] : []),
        ...(body ? [indent(body)] : []),
      ].join('\n')
    })
    .join('\n\n')
}

function indent(s: string): string {
  return s.split('\n').map((l) => `  ${l}`).join('\n')
}

function overview(catalog: Entry[]): string {
  const list = (kind: Entry['kind']) =>
    catalog.filter((e) => e.kind === kind && !e.deprecated).map((e) => `  ${e.name} — ${e.summary}`).join('\n')
  return [
    'Everything haltija can do. Search a name for its arguments and an example.',
    '',
    'Endpoints (run {"endpoint": "<path>", "args": {...}}):',
    list('endpoint'),
    '',
    'Test-step actions (run {"steps": [{"action": "<name>", ...}]}):',
    list('step'),
    '',
    'Assertion types (a step {"action": "assert", "assertion": {"type": "<name>", ...}}):',
    list('assertion'),
  ].join('\n')
}

export interface RunArgs {
  code?: string
  steps?: unknown[]
  endpoint?: string
  args?: Record<string, unknown>
  window?: string
}

export interface Plan {
  method: 'GET' | 'POST'
  path: string
  body?: Record<string, unknown>
}

/** Find an endpoint by `/events/watch`, `events/watch` or the old tool name `events_watch`. */
export function findEndpoint(endpoints: EndpointDef[], name: string): EndpointDef | undefined {
  const want = bare(name)
  return endpoints.find((ep) => bare(ep.path) === want || bare(ep.path).replace(/\//g, '_') === want)
}

/** The request `run` makes, or the reason it can't. */
export function planRun(endpoints: EndpointDef[], a: RunArgs): Plan | { error: string } {
  const given = (['code', 'steps', 'endpoint'] as const).filter((k) => a[k] !== undefined && a[k] !== null)
  if (given.length !== 1) {
    return {
      error:
        `run takes exactly one of code, steps or endpoint (got ${given.length ? given.join(', ') : 'none'}). ` +
        'code: JavaScript to run in the page. steps: a test-step script. endpoint (+ args): any endpoint search finds.',
    }
  }
  const windowQuery = a.window ? `?window=${encodeURIComponent(a.window)}` : ''
  if (a.code !== undefined) return { method: 'POST', path: '/eval', body: { code: a.code, ...(a.window ? { window: a.window } : {}) } }
  if (a.steps !== undefined) {
    if (!Array.isArray(a.steps) || a.steps.length === 0) return { error: 'steps must be a non-empty array of test steps, e.g. [{"action": "click", "selector": "#save"}].' }
    // Steps run on the focused tab; a tabs-focus step points them elsewhere.
    return { method: 'POST', path: '/test/run', body: { test: { version: 1, name: 'mcp run', steps: a.steps }, format: 'json' } }
  }
  const ep = findEndpoint(endpoints, a.endpoint!)
  if (!ep) return { error: `No endpoint "${a.endpoint}". Search for what you want to do to find its path.` }
  if (ep.method === 'GET') {
    const params = new URLSearchParams()
    for (const [k, v] of Object.entries(a.args || {})) if (v !== undefined && v !== null) params.set(k, String(v))
    if (a.window) params.set('window', a.window)
    const qs = params.toString()
    return { method: 'GET', path: ep.path + (qs ? `?${qs}` : '') }
  }
  const takesWindow = !!ep.inputSchema?.properties?.window
  // `/screenshot` and `/map` save the image on the server's disk by default and return its path,
  // which a client with no file access (Claude Desktop) cannot open. Inline unless asked otherwise,
  // so it comes back as an image.
  const inline = ep.inputSchema?.properties?.file && a.args?.file === undefined ? { file: false } : {}
  const body = { ...inline, ...(a.args || {}), ...(a.window && takesWindow ? { window: a.window } : {}) }
  return { method: 'POST', path: ep.path + (a.window && !takesWindow ? windowQuery : ''), body }
}

/** The tool name each endpoint had before #4229: `/events/watch` → `events_watch`. */
export const legacyToolName = (path: string) => path.slice(1).replace(/\//g, '_')

/**
 * What to tell a client that calls an old per-endpoint tool. It is not run: the answer names the
 * `run` call that does the same thing, so the agent re-issues it and learns the new surface.
 */
export function legacyGuidance(endpoints: EndpointDef[], name: string, args: Record<string, unknown> = {}): string | null {
  const ep = endpoints.find((e) => legacyToolName(e.path) === name)
  if (!ep) return null
  const same = ep.path === '/eval' && typeof args.code === 'string'
    ? json({ code: args.code, ...(args.window ? { window: args.window } : {}) })
    : json(Object.keys(args).length ? { endpoint: ep.path, args } : { endpoint: ep.path })
  const lines = [
    `\`${name}\` is no longer a tool. haltija's MCP server has two now: \`search\` finds what haltija can do and how to call it, and \`run\` does it.`,
    `The same call: run ${same}`,
  ]
  const action = ep.path.slice(1).replace(/\//g, '-')
  if (action in TEST_ACTIONS && ep.path !== '/eval') {
    lines.push(`Page actions also work as steps, several in one call: run ${json({ steps: [JSON.parse((TEST_ACTIONS as Record<string, { example: string }>)[action].example)] })}`)
  }
  return lines.join('\n')
}
