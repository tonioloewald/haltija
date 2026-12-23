#!/usr/bin/env node
/**
 * Haltija MCP Server
 *
 * Two tools (virta #4229): `search` finds what haltija can do and how to call it, and `run` does it,
 * as JavaScript in the page, a test-step script, or a call to any endpoint. It used to register one
 * tool per endpoint, 67 definitions in the model's context on every turn before the agent did
 * anything. A client that calls one of those old names is told the `run` call that replaces it.
 *
 * This server is for clients with no shell (Claude Desktop). An agent with a shell uses `hj` and the
 * skill instead.
 *
 * Usage:
 *   haltija-mcp                    # Connect to localhost:8700
 *   haltija-mcp --port 9000        # Connect to custom port
 *   HALTIJA_URL=http://... haltija-mcp  # Full URL override
 *   HALTIJA_TOKEN=secret haltija-mcp    # for a server started with --token
 *
 * Shipped as dist/mcp.js, one bundle with the SDK inlined (`npx -p haltija haltija-mcp`).
 */

// The low-level Server, not McpServer: the tools are plain JSON Schema, and an unknown tool name has
// to reach our handler (the old names get guidance), which McpServer answers itself.
import { Server } from "@modelcontextprotocol/sdk/server/index.js"
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js"
import { CallToolRequestSchema, ListToolsRequestSchema } from "@modelcontextprotocol/sdk/types.js"
// Inlined by the bundle (scripts/build.ts → dist/mcp.js), so the server reports haltija's version.
import { VERSION } from "../../../src/version"
import { DEFAULT_HTTP_PORT } from "../../../src/ports"
import { differsBeyondPatch } from "../../../src/semver"
import { buildCatalog, search, formatResults, planRun, legacyGuidance, type EndpointDef, type RunArgs } from "./catalog"

// Generated from api-schema.ts, the single source of truth.
import endpoints from "./endpoints.json" with { type: "json" }

const ENDPOINTS = endpoints as EndpointDef[]
const CATALOG = buildCatalog(ENDPOINTS)

const portArg = process.argv.indexOf('--port')
const port = process.env.HALTIJA_PORT || (portArg !== -1 ? process.argv[portArg + 1] : DEFAULT_HTTP_PORT)
const baseUrl = process.env.HALTIJA_URL || `http://localhost:${port}`

type Content = { type: 'text'; text: string } | { type: 'image'; data: string; mimeType: string }
type ToolResult = { content: Content[]; isError?: boolean }

// The MCP entry is version-pinned (`npx -p haltija@<version>`), so it stays put while the server is
// upgraded, and the catalog `search` reads (this version's schema) quietly falls behind (#3383).
// Said once, in a tool result, because stderr never reaches the agent. Patch drift is normal, as for hj.
let skewNote: string | null = null
let skewDelivered = false
function noteVersionSkew(serverVersion: string | null): void {
  if (skewNote || !serverVersion || !differsBeyondPatch(serverVersion, VERSION)) return
  skewNote =
    `Note: this MCP server is haltija ${VERSION} but the haltija server is ${serverVersion}, so search ` +
    `may miss or misdescribe endpoints. Re-run setup to update the pinned entry: ` +
    `\`npx -p haltija@${serverVersion} haltija-mcp-setup\` (Claude Code) or \`bunx haltija@${serverVersion} --setup-mcp\` (Claude Desktop), then restart the MCP client.`
}
function withSkewNote(result: ToolResult): ToolResult {
  if (!skewNote || skewDelivered) return result
  skewDelivered = true
  return { ...result, content: [...result.content, { type: 'text', text: skewNote }] }
}

const text = (t: string, isError = false): ToolResult => ({ content: [{ type: 'text', text: t }], ...(isError ? { isError } : {}) })

/**
 * A result as MCP content: an image the endpoint returned (a screenshot, `/map` with `image`) goes
 * out as an image the client can show, not as kilobytes of base64 inside JSON, and warnings go
 * first so they aren't buried at the end of a long result.
 */
function toContent(result: any): Content[] {
  const warnings = [result?.warning, result?.data?.warning, ...(Array.isArray(result?.warnings) ? result.warnings : [])].filter(
    (w) => typeof w === 'string' && w,
  )
  const images: Content[] = []
  let shown = result
  for (const holder of [result, result?.data]) {
    const img = holder?.image
    const m = typeof img === 'string' ? /^data:(image\/[a-z+]+);base64,(.*)$/s.exec(img) : null
    if (m) {
      images.push({ type: 'image', mimeType: m[1], data: m[2] })
      const copy = { ...holder, image: '(returned as an image)' }
      shown = holder === result ? copy : { ...result, data: copy }
    }
  }
  return [
    ...warnings.map((w): Content => ({ type: 'text', text: `Warning: ${w}` })),
    { type: 'text', text: JSON.stringify(shown, null, 2) },
    ...images,
  ]
}

async function run(args: RunArgs): Promise<ToolResult> {
  const plan = planRun(ENDPOINTS, args)
  if ('error' in plan) return text(plan.error, true)
  const response = await fetch(`${baseUrl}${plan.path}`, {
    method: plan.method,
    headers: {
      'Content-Type': 'application/json',
      // A server started with --token refuses every request without it.
      ...(process.env.HALTIJA_TOKEN ? { 'X-Haltija-Token': process.env.HALTIJA_TOKEN } : {}),
    },
    ...(plan.method === 'POST' ? { body: JSON.stringify(plan.body ?? {}) } : {}),
  })
  noteVersionSkew(response.headers.get('X-Haltija-Version'))
  if (!response.ok) return text(`Haltija API error: ${response.status} - ${await response.text()}`, true)
  const result = await response.json()
  // A test run that fails, or a call that reports success: false, is an error result.
  const failed = result?.success === false || result?.passed === false
  return { content: toContent(result), ...(failed ? { isError: true } : {}) }
}

const TOOLS = [
  {
    name: 'search',
    description:
      'Find what haltija can do in the browser, and how to call it with `run`: endpoints (see the page, click, type, ' +
      'screenshot, console, network, tabs, recording…), test-step actions and assertion types. Each result gives the ' +
      '`run` arguments that do it. Search a word for what you want to do; search an exact name for its full description; ' +
      'an empty query lists everything.',
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'What you want to do, or a name: "screenshot", "/tree", "wait", "exists".' },
        limit: { type: 'number', description: 'How many results (default 5, at most 20).' },
      },
    },
  },
  {
    name: 'run',
    description:
      'Do something in the browser haltija is connected to. Give exactly one of: `code`, JavaScript run in the page ' +
      '(async works; multi-statement code needs `return`); `steps`, a test-step script run in order on the focused tab, ' +
      'e.g. [{"action": "click", "selector": "button:text(Save)"}, {"action": "assert", "assertion": {"type": "visible", ' +
      '"selector": ".saved"}}]; or `endpoint` with `args`, any endpoint search finds, e.g. {"endpoint": "/screenshot"} or ' +
      '{"endpoint": "/tree", "args": {"depth": 3}}. Start with {"endpoint": "/status"} to see what is connected.',
    inputSchema: {
      type: 'object',
      properties: {
        code: { type: 'string', description: 'JavaScript to run in the page.' },
        steps: { type: 'array', items: { type: 'object' }, description: 'Test steps: {"action": ..., ...}. Search "steps" or an action name for the fields.' },
        endpoint: { type: 'string', description: 'An endpoint path from search, e.g. "/click", "/screenshot", "/console".' },
        args: { type: 'object', description: 'Arguments for `endpoint`.' },
        window: { type: 'string', description: 'Target tab for `code` or `endpoint` (an id from {"endpoint": "/windows"}). Steps use a tabs-focus step.' },
      },
    },
  },
]

const server = new Server(
  { name: "haltija", version: VERSION },
  {
    capabilities: { tools: {} },
    instructions:
      'haltija drives a real browser tab. `search` finds what it can do; `run` does it: JavaScript in the page (code), ' +
      'a test-step script (steps), or any endpoint (endpoint + args). Start with run {"endpoint": "/status"}.',
  },
)

server.setRequestHandler(ListToolsRequestSchema, async () => ({ tools: TOOLS }))

server.setRequestHandler(CallToolRequestSchema, async (request): Promise<ToolResult> => {
  const { name } = request.params
  const args = (request.params.arguments || {}) as Record<string, unknown>
  try {
    if (name === 'search') {
      const query = typeof args.query === 'string' ? args.query : ''
      const limit = Math.min(20, Math.max(1, Number(args.limit) || 5))
      return withSkewNote(text(formatResults(search(CATALOG, query, limit), query, CATALOG)))
    }
    if (name === 'run') return withSkewNote(await run(args as RunArgs))
    const guidance = legacyGuidance(ENDPOINTS, name, args)
    return text(guidance ?? `No tool "${name}". haltija's tools are \`search\` and \`run\`.`, true)
  } catch (error) {
    return withSkewNote(text(`Error: ${error instanceof Error ? error.message : String(error)}`, true))
  }
})

async function main() {
  await server.connect(new StdioServerTransport())
  console.error(`Haltija MCP server running, connecting to ${baseUrl}`)
}

main().catch((error) => {
  console.error("Fatal error:", error)
  process.exit(1)
})
