# CLAUDE.md

> **Shared engineering practices** live at
> **https://github.com/tonioloewald/tosijs-coding-practices** — and, when checked out beside
> this repo, at [`../tosijs-coding-practices`](../tosijs-coding-practices/README.md). Read that
> index first for the cross-project defaults (development, testing, code quality, performance,
> review, releasing, deployment, and the **observant** tosijs/tjs stack). This file records only
> what is **specific to or divergent from** those defaults — when they conflict, this file wins.
>
> Those docs are **living, not graven in stone.** Don't rewrite them unprompted, but do speak up:
> voice concerns, flag inconsistencies, and suggest improvements as you work. Continuous
> improvement is the goal — see the repo's `CONTRIBUTING.md`.


This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What is Haltija?

Haltija gives AI agents eyes and hands in the browser. Instead of guessing what's on screen, agents can see the actual DOM, click elements, type text, and watch for changes. The server exposes a REST API that routes commands to browser widgets connected via WebSocket.

## Agent Skill / Plugin

This repo ships a Claude Code **plugin** that teaches agents to use Haltija — both live
browser control and authoring/running the JSON regression tests via `hj test-suite`.

- Skill: `plugins/haltija-skill/skills/haltija/SKILL.md`
- Plugin manifest: `plugins/haltija-skill/.claude-plugin/plugin.json`
- Marketplace (repo root): `.claude-plugin/marketplace.json`

Install (anyone): `/plugin marketplace add <this-repo>` then
`/plugin install haltija-skill@haltija`. (Local testing: add the repo path instead of the
GitHub slug.) This is the **skill** path; the older MCP path is `bunx haltija --setup-mcp`.

**Keep the skill in sync with the tool.** When you add or change an `hj` command, a
test-step `action`, an `assertion` type, **or any new agent-facing signal — a `warning`
string, a result field, a stderr hint** — update `SKILL.md` in the same change. The skill is
the agent-facing contract and silently drifts out of date otherwise; the 1.5.0 hidden-tab and
focus-ambiguity warnings shipped without reaching it precisely because this rule used to name
only commands/actions/assertions. Bump `plugin.json`'s `version` on a release (or omit it to
let the git SHA drive updates).

## Build & Test Commands

```bash
# Build (compiles TypeScript, embeds assets, bundles component.js)
bun run build
bun run build:assets              # Regenerate src/embedded-assets.ts only

# Desktop app (Electron)
bun run electron                  # Full build + launch Electron
bun run electron:quick            # Launch Electron without rebuilding

# Unit tests (run with Bun)
bun run test                      # All unit tests — this is `bun test src/`
bun test src/server.test.ts       # Single test file
bun run test:server               # Shortcut for src/server.test.ts
bun run test:https                # Shortcut for src/https.test.ts
bun run test:both                 # Shortcut for src/both-mode.test.ts
bun run test:integration          # Integration tests (needs running desktop app)

# Note: bare `bun test` (no path) is NOT the unit suite. There is no bunfig.toml test
# root, so it also discovers tests/haltija.test.ts and apps/desktop/integration.test.ts,
# both of which need a live server and will fail without one. Always scope it: `bun run
# test`, or `bun test src/`.

# Integration tests (requires running haltija server)
bun test tests/haltija.test.ts    # Tests using haltija/test helper

# E2E tests (run with Playwright on Node.js - NOT Bun)
bun run test:e2e

# Run all tests (unit + E2E)
bun run test:all

# Desktop app integration test (against a running Haltija)
bun test apps/desktop/integration.test.ts

# Run server for development
bun run dist/server.js
# or
bunx haltija

# Server CLI options
haltija --https              # HTTPS mode (auto-generates certs)
haltija --both               # HTTP + HTTPS simultaneously
haltija --port 3000          # Custom port (sets HALTIJA_PORT)
haltija --name dashboard     # Register in ~/.haltija/servers/ for hj resolution
haltija --token <secret>     # Require X-Haltija-Token on every request
haltija --headless           # Playwright headless Chromium with auto-injection
haltija --ci                 # CI mode (Electron + wait + sandbox disabled)
haltija --wait-ready         # Block until server + browser fully connected
haltija --docs-dir ./docs    # Custom reference docs directory
# Without --port: tries 8700, falls back to a kernel-assigned ephemeral port

# hj CLI (agent-facing commands)
hj tree                       # DOM tree
hj click 42                   # Click element by ref ID
hj type 10 "hello"            # Type text into element
hj eval "1+1"                 # Eval JS in browser
hj status                     # Server status
hj where                      # Which server this shell targets + what's alive there (add --json)
hj --help                     # List all subcommands

# Targeting a project-specific server (per-shell)
export HALTIJA_NAME=dashboard # resolve via ~/.haltija/servers/dashboard.json
export HALTIJA_PORT=9123      # bypass the registry; talk to a port directly
export HALTIJA_TOKEN=secret   # required when server was started with --token
hj --name dashboard tree      # one-off name override
hj --port 9123 tree           # one-off port override
hj --token secret tree        # one-off token override
```

## Critical: Bun vs Playwright Test Separation

**Playwright runs on Node.js, not Bun.** This is the most common source of test failures:

- Unit tests (`*.test.ts`) use Bun APIs and run with `bun test`
- E2E tests use `.playwright.ts` suffix (e.g., `e2e.playwright.ts`, `mutation.playwright.ts`)
- Playwright tests CANNOT import Bun-only code - if you see "Cannot find package 'bun'" in Playwright, you're importing Bun-specific code
- `playwright.config.ts` uses `testMatch: '**/*.playwright.ts'` to only run Playwright tests

## Architecture

```
Browser Tab              Server (Bun)           AI Agent
    │                        │                      │
    │◄──── WebSocket ───────►│◄──── REST API ──────►│
    │                        │                      │
    └─ component.ts          └─ server.ts           └─ curl/MCP
       Widget in browser        Routes messages         Any HTTP client
```

### Key Source Files

| File | Purpose |
|------|---------|
| `src/server.ts` | HTTP/WebSocket server, REST endpoints, window tracking |
| `src/component.ts` | Browser widget (custom element `<haltija-dev>`) |
| `src/api-schema.ts` | Schema definitions for all endpoints (single source of truth) |
| `src/api-router.ts` | Schema-driven request routing |
| `src/api-handlers.ts` | Handler implementations for routed endpoints |
| `src/types.ts` | All TypeScript types (DevMessage, TestStep, SemanticEvent, etc.) |
| `src/cli-commands.ts` | **The** list of what `hj` accepts. Compiled to `bin/` so the CLI and the server-side hint writers can't disagree — three hand-maintained copies is how `hj wait` became uninvokable and 40 commands reported "no such command" |
| `src/floorplan-records.ts` | haltija's map as tosijs-floorplan records (#873): floorplan draws every geometric schematic, haltija only produces. Page text is stripped of the `⟷`/`⟵` provenance arrows with floorplan's `neutralizeProvenance` (#816, in component.ts's map walk), and the small-target finding uses floorplan's `target` flag kind (#819). The stacked `structural` layout stays in component.ts, because floorplan draws nothing for a record without bounds |
| `src/window-state.ts` | One vocabulary for "is this tab drivable" (`isVisibleTab`, `isDrivable`, `summarizeWindow`). `/status` and `/windows` once reported opposite polarities of the same fact |
| `src/project-origins.ts` | Declared-origin per-tab routing (`.haltija.json`) — routing by declaration, never by inference |
| `src/server-list.ts` | `hj servers` enumeration + `isAmbiguousTarget` (which must exclude the resolved server, or `hj doctor` fails against the server it just validated) |
| `src/desktop-server-env.ts` | The env each spawned server child gets. Testable without launching Electron; getting it wrong is silent |
| `src/text-selector.ts` | Custom `:text()` pseudo-selector parser (shared by component + tests) |
| `src/test-generator.ts` | Converts semantic events to test JSON |
| `src/test-formatters.ts` | Output formatting for test results (JSON, GitHub, human-readable) |
| `src/test.ts` | `haltija/test` helper — `HaltijaTestClient` for integration tests (requires running server) |
| `src/client.ts` | Typed REST client class (`DevChannelClient`) wrapping all server endpoints |
| `src/tasks.ts` | Kanban task board persistence as Markdown (`.haltija/tasks-*.md`) |
| `src/task-board.ts` | `<task-board>` web component — interactive kanban UI |
| `src/agent-shell.ts` | Spawns `claude -p` subprocesses, parses stream-JSON output |
| `src/terminal.ts` | Status registry, push notification buffer, command dispatch to tools |
| `src/codemirror-bundle.ts` | CodeMirror 6 entry point, bundled as IIFE for terminal file viewer |
| `src/embedded-assets.ts` | Auto-generated asset embeds (do not edit — run `bun run build:assets`) |

### `hj` CLI Architecture

The `bin/` directory mixes **three** kinds of file — Node.js `.mjs` (runtime), `.ts` (build-only),
and **generated `.mjs` compiled from `src/`** (`cli-commands`, `window-state`, `tab-liveness`, `project-origins`,
`server-list`, `hints`, plus `apps/desktop/server-env.js`). The generated ones carry an
`AUTO-GENERATED … DO NOT EDIT` header: edit the `src/` original, not the twin, or the next build
reverts you. Runtime files:
- `hj.mjs` — CLI entry point, parses args and delegates to subcommands
- `cli-subcommand.mjs` — Translates subcommand invocations (e.g., `hj click 42`) into REST API calls against the running server, using a `COMMAND_HINTS` registry generated from `api-schema.ts` at build time
- `format-tree.mjs`, `format-events.mjs`, `format-test.mjs`, `format-network.mjs` — Render API responses for human-readable terminal output
- `tosijs-dev.mjs` — Entry point for the `haltija` binary (server launcher). There is ONE launcher: an unshipped `tosijs-dev.ts` copy used to be what the HTTPS tests exercised, and its argument parsing had to be edited in lockstep (#1080).
- `mcp-setup.mjs` — Entry point for `haltija-mcp-setup` (Claude Code). `bunx haltija --setup-mcp` (Claude Desktop) lives in `tosijs-dev.mjs`; both locate the server via `mcp-locate.mjs`
- `build-bookmarklet.ts`, `server.ts` — Build-time helpers, not shipped runtime

### Request Flow

1. Agent makes REST call (e.g., `POST /click {"selector": "#btn"}`)
2. Server validates against schema in `api-schema.ts`
3. Router in `api-router.ts` dispatches to handler
4. Handler calls `requestFromBrowser()` which sends WebSocket message to browser
5. Browser widget (`component.ts`) executes action and returns response
6. Response flows back through WebSocket → REST response

### Diff Mode

The `/click` and `/type` endpoints accept optional `diff: true` and `diffDelay` (ms, default 100) parameters. When enabled, the handler captures a DOM snapshot before the action, waits `diffDelay` ms after, then returns a semantic diff (`{ added, removed, changed, scrolled }`) alongside the normal response. This lets agents verify that an action had the intended effect.

### Ref ID System

The `/tree` endpoint assigns stable ref IDs (e.g., `1`, `42`) to elements. Interaction endpoints (`/click`, `/type`, `/key`) accept `ref` parameter as an alternative to `selector`:
- More efficient than CSS selectors (direct lookup vs DOM query)
- Survives DOM updates within same page load
- Use `ref: "1"` instead of `selector: "#btn"` when working with tree output

### Text Selectors

Haltija extends CSS selectors with custom pseudo-selectors for finding elements by visible text. These work everywhere a `selector` parameter is accepted (`/click`, `/type`, `/query`, `/inspect`, `/tree`, etc.):

| Pseudo-selector | Behavior |
|----------------|----------|
| `:text(str)` | Contains `str` (case-insensitive) |
| `:text-is(str)` | Exact match of `str` (case-insensitive) |
| `:has-text(str)` | Alias for `:text()` (Playwright compat) |
| `:text(/regex/)` | Matches regex (case-sensitive) |
| `:text(/regex/i)` | Matches regex (case-insensitive) |

Examples:
```
button:text(sign in)        # Button containing "sign in" (case-insensitive)
button:text(/Sign in/)      # Case-sensitive match
a:text(/docs|blog/i)        # Link containing "docs" or "blog"
h1:text-is(Dashboard)       # Exact text match
h1:text(/^Dashboard$/)      # Same thing via anchored regex
```

The base CSS selector (before `:text()`) is used to narrow candidates, then text filtering is applied. Quotes around the text are optional: `:text(foo)`, `:text("foo")`, and `:text('foo')` are equivalent.

Implementation: `src/text-selector.ts` (parser), `src/component.ts` (`resolveSelector`/`resolveSelectorAll`).

### Eval Semantics (`hj eval`, `POST /eval`, `eval` test step)

All three paths funnel into the same place: the code string is passed through the server verbatim
and run by `evalCode()` in `src/component.ts`. Async code works:

```bash
hj eval "document.title"                              # sync expression → its value
hj eval "fetch('/api').then(r => r.json())"           # returned Promise → resolved value
hj eval "await fetch('/api').then(r => r.json())"     # top-level await → resolved value
hj eval "const r = await fetch('/api'); return r.status"  # multi-statement → needs `return`
```

The same applies to `"action": "eval"` steps in test JSON.

**Why `evalCode` is a three-step ladder, not one `eval`:** direct `eval` never inherits an async
context (even though the calling method is `async`), so top-level `await` — and `return` — are
`SyntaxError`s. So it tries direct `eval` first, then retries inside an async IIFE in expression
position (preserves the completion value), then as a statement body (needs an explicit `return`).

The retry is deliberately gated on the code matching `/\b(await|return)\b/`. A *runtime*
`SyntaxError` (e.g. `JSON.parse('{')`) is indistinguishable from a parse failure at that point, and
retrying would re-run any side effects the code already had. Keep that guard if you touch this.

### Shadow DOM & Iframe Piercing

`/tree`, `/query`, and related lookups take `pierceShadow` and `pierceFrames` — **both default to `true`** (CLI: `hj tree --shadow`, `hj tree --frames` are the explicit forms, not the enabling ones). The widget descends into open shadow roots and same-origin iframe documents and flattens them into the same tree / ref ID space. `/map` traverses open shadow roots but **not** iframes.

A **closed** shadow root is invisible to any script, so its host reports as childless everywhere and no flag changes that. Where a page injects the widget into an iframe, that frame registers as its own window (`windowType: 'iframe'`) — it gets a fresh id per load and never persists one, because sessionStorage is shared with the parent and a frame reusing the stored id used to *overwrite the tab's* registry entry, silently rerouting every command into the frame.

### Multi-Window Support

- Each browser tab gets a stable `windowId` (persisted in sessionStorage)
- Commands can target specific windows: `?window=<id>`
- `focusedWindowId` tracks which window receives untargeted commands
- `windows` Map tracks all connected windows with their state
- Window types: `tab`, `popup`, `iframe` (tracked via `windowType`)

### Chrome Widget on Internal Port

The Electron desktop app spawns *two* haltija servers: a public one on `HALTIJA_PORT` (default 8700) for content tabs, and an internal one on `HALTIJA_INTERNAL_PORT` (**default 8710**) that hosts the outer "chrome" widget — the haltija UI inspecting itself. The chrome widget never connects to the public server, so it never appears in agent listings on 8700; no exclusion logic needed.

### Transports: both by default (#32a)

`DEV_CHANNEL_MODE` defaults to **`both`**, so HTTP 8700 and HTTPS 8701 come up whichever project
starts the channel. Policy lives in `src/transports.ts`.

**The channel is shared, so the transport default is a decision made on other projects' behalf.**
#32 reported it as a missing-cert problem; the causation is the reverse — certs are only generated
when HTTPS is *wanted*, and the mode defaulted to `http`, so the certs were absent **because** the
transport was. Shipping certs in the package would have fixed nothing. An unrecognised mode falls
back to `both`, never `http`: a typo must not be able to produce the half-open channel.

Two consequences worth knowing before you touch this:

- **The certificate is machine-level (`~/.haltija/certs`), not per-install.** Per-install certs were
  tolerable when nobody had any; with HTTPS on by default they would re-prompt the user every time a
  different install won the race to bind 8701, and after every `npm install`. An existing
  per-install cert is **adopted** (copied forward) so trust already granted survives. Key `0600`,
  dir `0700`. `HALTIJA_CERTS_DIR` overrides — **tests must set it**, along with
  `DEV_CHANNEL_MODE=http`, or every spawned test server reaches for the real 8701 and contends with
  the machine's live dev channel. `isolateTestMachineState()` does both; `uniqueTestPort()` alone is
  not enough because it only ever moved the HTTP side.
- **`buildServerEnv` pins the desktop INTERNAL server to `http`.** Neither desktop child is told an
  HTTPS port, so both would default to 8701 and one would lose the race and print the loud
  "HTTPS could not bind" failure on every launch. The internal server's only client is the app's own
  `file://` chrome widget, which can never be an https caller. The public child is left unset so it
  inherits `both` — the desktop app serves other projects' pages too.

**Every well-known port and its role lives in `src/ports.ts`** — 8700 public HTTP, 8701 public HTTPS, 8710 internal HTTP, 8711 reserved. No TypeScript module may declare its own port default; import it from `ports.ts`. The hand-written runtime files import compiled twins instead (`bin/ports.mjs`, `apps/desktop/ports.js`, `apps/desktop/renderer/ports.js`); what still carries literals is help and message text, and the injected loader's `https://localhost:8701`, so a port change must still grep for those. The internal server defaulted to **8701** through 1.12.x, which is *also* `src/server.ts`'s default for the public HTTPS listener: one number, two independent literals in two files that knew nothing about each other, and they cannot both bind (#32a). It was not theoretical — in `serverMode: 'builtin'` the app's `killZombieServer()` POSTs `/shutdown` to its internal port, so it shut down a bystander's `haltija --both` server and took that server's **HTTP** transport with it, since both transports share one process. The internal port moved (not HTTPS) because HTTPS 8701 is hardcoded in the injected loader, in adopters' dev servers, and in the user's per-origin self-signed-cert trust, whereas the internal port's only client is the app's own renderer. `src/ports.test.ts` asserts the public and internal blocks stay disjoint — and asserts the *roles*, not the literals, because two literals agreeing is exactly what the bug was.

**The app REUSES an existing server by default (`serverMode: 'auto'`, `apps/desktop/main.js`).** On a machine running more than one project, 8700/8701 are shared — another project may have a live channel there (`haltija --server --both`). The old default `'builtin'` treated that channel as a "zombie" and killed both ports via `killZombieServer()` to start fresh, so *any* desktop-app launch (`bunx haltija`, an `hj` auto-launch, `--ci`, the integration test) silently took down another project's channel and made its widget vanish. `'auto'` detects a healthy server on 8700 (`checkServerRunning` → `/status` 200) and attaches to it instead, announcing that it did. This is the same "don't harm a healthy peer" discipline as retirement — the desktop app is not exempt from it. Force a fresh own-server with `HALTIJA_SERVER_MODE=builtin`.

To inspect the outer Haltija UI from `hj`, target the internal port:

```bash
HALTIJA_PORT=8710 hj tree
```

Same model for embedders: each project chooses a port, agents target it via `HALTIJA_PORT`. Process boundary is the isolation primitive.

### Auto-Launch

- `hj` auto-launches the Haltija Electron app when no browser windows are connected
- Only triggers for action commands (tree, click, etc.), not info commands (status, windows)
- **Only for the bare, unconfigured default (port 8700).** When the shell explicitly targets a private/project-owned instance (`--port`, `--name`, `HALTIJA_PORT`, `HALTIJA_NAME`), the Electron launch is suppressed — that server runs its own browser (bring-your-own-browser), and the standalone app can't connect to a custom port anyway. Instead `hj` prints a hint to attach a browser (inject the widget). This keeps private setups from accidentally spawning Electron.
- `--no-launch` flag to disable
- macOS only currently (`open -a Haltija`), checks `/Applications`, `~/Applications`, and Spotlight

### Schema-Driven API

Endpoints are defined in `api-schema.ts` using `tosijs-schema`:
- GET on a POST endpoint returns self-documenting schema
- POST validates body against schema before calling handler
- Schema generates the catalog the MCP server's `search` tool reads (Claude Desktop)
- `SCHEMA_FINGERPRINT` tracks API changes for cache invalidation

### Semantic Events

The "hindsight buffer" - aggregated events that capture user intent:
- "user typed 'hello@example.com'" not 18 keydown events
- Categories: `interaction`, `navigation`, `input`, `hover`, `scroll`, `mutation`, `console`, `focus`
- Presets: `minimal`, `interactive`, `detailed`, `debug`

## Adding New Endpoints

1. Define schema in `src/api-schema.ts` using the `endpoint()` helper
2. Add to `endpoints` registry at bottom of file
3. Add handler in `src/api-handlers.ts` if using schema-driven routing
4. For complex endpoints, may need fallback handling in `src/server.ts`
5. **If the endpoint should be drivable from the CLI, add its name to `ROUTED_COMMANDS` in `src/cli-commands.ts` and run `bun run build`.** Omitting it is silent: the endpoint works over REST, `hj <name>` reports "Unknown command", and the docs-coverage gate passes because a null CLI name is legal. This is how `hj wait` became uninvokable. If it takes flags, add them to `KNOWN_FLAGS` too — a missing entry disables BOTH `--flag=value` and the unknown-flag warning, so `hj <cmd> --flag=x` silently parses to `{}`.
6. To deprecate: prefix summary with `[Deprecated]` and start description with `Deprecated: Use X instead` — the router auto-detects and adds deprecation headers

## Test JSON Format

Tests are pure JSON with atomic steps:
```json
{
  "version": 1,
  "name": "Login flow",
  "url": "http://localhost:3000",
  "steps": [
    {"action": "type", "selector": "#email", "text": "user@example.com"},
    {"action": "click", "selector": "button[type=submit]"},
    {"action": "assert", "assertion": {"type": "exists", "selector": ".dashboard"}}
  ]
}
```

Step types (generated from `src/test-actions.ts`):

<!-- GENERATED:step-actions -->
<!-- Do not edit by hand — see src/test-actions.ts -->
| action | fields | what it does | example |
| --- | --- | --- | --- |
| `navigate` | `url` | Load a URL, then wait for the widget to reconnect in that same tab. | `{"action": "navigate", "url": "http://localhost:3000/login"}` |
| `click` | `selector` or `ref` | Realistic click (scroll into view, pointer and mouse over/enter/move/down/up, then click). Prefers the match a user could act on when several exist. | `{"action": "click", "selector": "button:text(Sign in)"}` |
| `type` | `selector`/`ref`, `text`, `clear`, `paste`, `humanlike` | Per-character typing with the full key lifecycle. `paste: true` for fast entry that still triggers framework validation. | `{"action": "type", "selector": "#email", "text": "a@b.com"}` |
| `check` | `selector` or `ref` | Toggle a checkbox or radio via a realistic click. | `{"action": "check", "selector": "#agree"}` |
| `key` | `key`, `selector`, `modifiers` | Press a key, optionally with modifiers, at the focused element. | `{"action": "key", "key": "Enter"}` |
| `select-text` | `selector`, `text` | Select TEXT within an element (generated by the recorder) — not choosing a dropdown option. | `{"action": "select-text", "selector": "#note"}` |
| `cut` | `selector`, `text` | Dispatch a cut event at the element (generated by the recorder). | `{"action": "cut", "selector": "#note"}` |
| `copy` | `selector`, `text` | Dispatch a copy event at the element (generated by the recorder). | `{"action": "copy", "selector": "#note"}` |
| `paste` | `selector`, `text` | Dispatch a paste event at the element (generated by the recorder). | `{"action": "paste", "selector": "#note"}` |
| `drag` | `selector`/`ref`, `deltaX`, `deltaY`, `duration` | Drag from the element's centre by a pixel delta — sliders, resize handles, drag-reorder lists. | `{"action": "drag", "selector": ".slider-thumb", "deltaX": 50}` |
| `wait` | `duration` (ms), `selector` (alias `forElement`), `forWindow`, `url` | Pause, or poll until something is true. **Must be given something to wait for** — a wait with none of these fields is an error, not a no-op. | `{"action": "wait", "selector": ".dashboard", "timeout": 10000}` |
| `assert` | `assertion` — `exists`, `visible`, `hidden`, `text`, `value`, `attribute`, `url`; also `not-exists`, `title`, `console-contains`, `console-empty`, `eval` | Fail the step unless the assertion holds. | `{"action": "assert", "assertion": {"type": "visible", "selector": ".dashboard"}}` |
| `eval` | `code` | Run JavaScript in the page. Async works; multi-statement code needs an explicit `return`. | `{"action": "eval", "code": "return document.title"}` |
| `verify` | `eval`, `expect` | Poll an expression until it matches an expectation (or time out). | `{"action": "verify", "eval": "app.items.length", "expect": {"equals": 3}}` |
| `tabs-open` | `url` | Open a new tab (desktop app). Follow with `wait` + `forWindow` to await its widget. | `{"action": "tabs-open", "url": "http://localhost:3000"}` |
| `tabs-close` | `window` | Close a tab by window id. | `{"action": "tabs-close", "window": "hj-abc-1"}` |
| `tabs-focus` | `window` | Point untargeted commands at a tab — a server-side routing change, so it cannot time out on a hidden tab. | `{"action": "tabs-focus", "window": "hj-abc-1"}` |
<!-- END:step-actions -->

**The canonical list lives in `src/test-actions.ts` (`TEST_STEP_ACTIONS`), and
`src/test-actions.test.ts` asserts it matches the runner's `switch (step.action)` in both
directions.** An endpoint existing does NOT make it a step: `/drag` shipped long before the
runner had a `drag` case, so a documented capability failed with "Unsupported step action"
while `hj test validate` passed the file clean. Add a step type to the list, the union in
`types.ts`, and the runner together — the test fails if you don't.

**Assertion types have the same arrangement: `ASSERTION_TYPES` in `src/test-actions.ts`, compared
with the runner's `switch (assertion.type)` in both directions.** That switch had no `default`, so a
type with no case left the step PASSED: `attribute` was documented and never checked anything, and a
typo passed `hj test validate` too (#5866). An unknown type now fails in both places.

`select-text`/`cut`/`copy`/`paste` are generated by the recorder and replayed as the corresponding DOM event dispatched at the step's `selector` (`select-text` dispatches the DOM `select` event — the rename is ours, the platform's event name is not). `select` remains a deprecated alias. The runner fails on any unrecognized action (no silent pass).

### Template Variable Substitution

Test JSON files support `${VAR_NAME}` placeholders. When a test file is loaded, variables are resolved first from explicit CLI `vars`, then from `process.env`, and left as-is if unresolved. This allows environment-agnostic test files (e.g., `"url": "http://${HOST}:${PORT}"`). Implementation is in `bin/cli-subcommand.mjs` (`substituteVars`).

### Test Runner Behavior

- **`type`**: Uses realistic per-character keystroke simulation by default (native setter, keydown/input/keyup per character, focus/blur lifecycle). Add `"paste": true` for fast paste-style input that still triggers React/form framework validation. Add `"humanlike": false` for instant typing. `"typoRate"` is always 0 in tests.
- **`click`**: Uses realistic click simulation (scroll into view, then each PointerEvent before its MouseEvent twin: over/enter/move/down/up, then click). A cancelled `pointerdown` suppresses the compatibility `mousedown`/`mouseup` but not `click`, as in a browser.
- **`check`**: For checkboxes/radios — uses realistic click. The recording system generates these.
- **`eval`**: Executes JavaScript in the browser. Async code is supported — see "Eval Semantics" above. Multi-statement code needs an explicit `return`.
- **`tabs-open`**: Opens a new tab (desktop app only). Optional `url` field.
- **`tabs-close`**: Closes a tab by `window` ID.
- **`tabs-focus`**: Points untargeted commands at a tab by `window` ID — a **server-side** focus
  change, not a browser action. It never dispatches to the tab, so (unlike pre-1.5.2) it can't time
  out when the target is hidden. In the **desktop app** it also physically raises the tab
  (best-effort, via an awake messenger tab — see `raiseTabInDesktopApp`); outside it, focus is
  routing-only because a background browser tab can't be raised remotely. To pin one command use
  `--window <id>`.
- **`navigate`**: After navigation, waits for the specific window to reconnect (tracked by `windowId` + `browserId`). Works correctly with multiple tabs open.
- **`wait`** with `forWindow: true`: Polls until a new window/tab connects. Use after `tabs-open` to wait for the new tab's widget to initialize. Returns `newWindowId` in step context.
- **`assert` type `visible` / `hidden`**: "Rendered" semantics, not "on screen". Passes when `display != 'none'`, `visibility != 'hidden'`, and the element has non-zero width and height. Viewport position is intentionally NOT checked — headless CI's small default viewport often puts legitimate content below the fold, and that should not flake the test. If you actually need on-screen, prepend an `eval` step that calls `scrollIntoView()`.
- All interaction steps route through the same `performRealisticType`/`performRealisticClick` handlers as the REST API.

## Deployment paths (which mode, when)

Three ways Haltija runs, in priority order of where we invest:

1. **Private per-project server — the paved path for dev/debugging.** Run a haltija
   server scoped to your project (`bunx haltija --server --name <proj>`, or embed the
   widget on a port you pick) and drive it with the `hj` CLI or a coding agent (Claude
   Code) talking straight to the REST API. `hj where` shows which server a shell targets.
   This is where day-to-day agent-in-the-browser work happens.
2. **Purpose-built Electron app in CI — the killer CI story.** `haltija --headless` /
   `--ci` runs a headless Chromium with the widget auto-injected: deterministic, no DMG,
   ideal for running the JSON test fixtures in GitHub Actions. See `docs/CI-INTEGRATION.md`.
3. **Standalone notarized DMG — deprioritized.** The click-to-run desktop app (with its
   agent / terminal / file-browsing tabs) is no longer a focus: running Claude Code
   directly beats a bespoke harness for almost everything. Keep those tabs working since
   they may still prove useful, but don't invest until/unless they become a burden.
   **DMG building is not part of the standard beta loop** — build on demand only (see
   `AGENTS.md` → "Building a standalone DMG"). **As of 2026-08-23 we are done publishing DMGs**;
   the one plausible reason to return is building out the coding harness for locally-hosted LLMs,
   and even that is marginal.

   **`electron-builder` is therefore NOT a dependency** — the `build:*` scripts invoke
   `npx --yes electron-builder@26` on demand. It was pulling **271 transitive packages** into
   `apps/desktop` (285 → 14 without it) and supplied five of one week's security advisories
   including a critical `tar` one, all for a capability we do not exercise. Keeping it pinned
   bought a recurring sweep item and *false* assurance — nothing tests it, so a bump was
   unverifiable either way. On demand, it is always current and costs nothing until someone
   actually builds. The `build` config block in `apps/desktop/package.json` stays; only the
   dependency went.

## Desktop App (Electron)

Located in `apps/desktop/`. The Electron shell:
- Strips CSP headers for universal compatibility
- Auto-injects widget on page load
- Provides native screenshot capture (Electron `capturePage`)
- Supports multi-tab browsing

### Screenshots (two capture paths)

`/screenshot` resolves differently depending on how the widget was loaded:
- **Desktop app** — uses Electron's native `capturePage`; no user gesture needed.
- **Bookmarklet / injected `dev.js`** — uses `getDisplayMedia`. The user clicks the
  🖥 button in the widget header once to grant a screen/tab/window share; the stream
  is kept alive so subsequent `/screenshot` calls grab frames with no re-prompt.
  Clicking 🖥 again (or the browser's "Stop sharing") ends the session. Before a grant,
  `/screenshot` returns a prompt-to-share message rather than an image.

## MCP Integration

Source in `apps/mcp/src/`; shipped as **`dist/mcp.js`** (bin `haltija-mcp`), one bundle with the
SDK and its peer zod inlined. It is for clients with no shell (Claude Desktop); an agent with a shell
uses `hj` and the skill. Honours `HALTIJA_URL` / `HALTIJA_PORT` / `--port` and sends `HALTIJA_TOKEN`.
- **Two tools, `search` and `run` (#4229), not one per endpoint.** Every tool definition sits in the
  model's context on every turn, and 67 of them spent that before the agent did anything. `search`
  reads a catalog of every endpoint, test-step action and assertion type (built from
  `endpoints.json` and `src/test-actions.ts`, in `apps/mcp/src/catalog.ts`) and answers with the
  `run` arguments for each. `run` takes exactly one of `code` (→ `/eval`), `steps` (→ `/test/run`) or
  `endpoint` + `args` (any endpoint). An image a result carries goes out as an MCP image, and
  `/screenshot` / `/map` are asked for one inline, since a client with no file access can't open the
  path they return by default.
- **An old tool name is answered, not run:** `click` gets the `run` call that does the same thing,
  so the agent re-issues it and learns the surface. That is why it uses the SDK's low-level `Server`:
  `McpServer` answers an unregistered name itself.
- Setup: `bunx haltija --setup-mcp` (Claude Desktop) or `npx -p haltija haltija-mcp-setup` (Claude
  Code, writes `.mcp.json`). Both find the server through `bin/mcp-locate.mjs`, which writes a
  version-pinned `npx` command when the package is running from an npx/bunx cache.
- **Why a bundle:** npm never installs a nested package's dependencies (the same trap as
  `electron-store`), and `apps/mcp` was not in `files` either, so setup failed for every npm user
  while every check passed in the repo, where `apps/mcp/node_modules` existed (GitHub #47). The SDK
  and zod are root **devDependencies** so CI bundles exactly what a local build does, and
  `src/mcp-package.test.ts` packs the tarball and drives the server from an extracted copy with no
  `node_modules` anywhere above it. docs-drift type-checks `apps/mcp`; the build does not.

## Build Artifacts

The build script (`scripts/build.ts`) generates:
1. `src/version.ts` - Auto-generated from `package.json` version (do not edit)
2. `dist/component.js` - Browser widget bundle (**IIFE**, auto-injecting). Served at `/component.js` and loaded via `<script>`. Also embedded into the server bundle (see below) and synced to the desktop app.
3. `dist/component.esm.js` - Browser widget as **ESM** with real exports (`inject`, `VERSION`, `DevChannel`). This is what `import … from 'haltija/component'` resolves to. Do not use it as a script tag (it won't auto-run).
4. `dist/server.js`, `dist/client.js`, `dist/index.js`, `dist/test.js` - Bun runtime modules. `server.js` embeds `dist/component.js` (via `embed-assets`) so it can serve `/component.js` even when no on-disk copy exists.
5. `dist/*.d.ts` - TypeScript declarations for every entry point, emitted by `tsc -p tsconfig.build.json --emitDeclarationOnly` (bun build does not emit types). `tsconfig.build.json` excludes `*.test.ts`. **The build is gated on this type check — any type error fails `bun run build`.** Run `bunx tsc -p tsconfig.build.json --emitDeclarationOnly` to see errors during development.
6. `apps/desktop/resources/component.js` - Synced copy for desktop app
7. `apps/mcp/src/endpoints.json` - MCP endpoint definitions from schema, and `dist/mcp.js` - the bundled MCP server (fails the build if it keeps any non-builtin import)
8. `bin/hints.json` - CLI command hints generated from schema endpoints
9. `dist/hj.js` - Standalone hj CLI bundle (all deps inlined, shebang rewritten to `#!/usr/bin/env bun`). Carries an ownership marker (`HJ_MARKER`, see `src/hj-install.ts`) stamped by the build — **the build fails if it's missing**, because without it a server cannot tell its own `hj` from a file a developer happens to have named `hj`, and will either refuse to repair its own CLI or overwrite someone else's. Also copied to `apps/desktop/resources/hj.mjs`, which the desktop app installs via a ~400-byte shim rather than a compiled binary (see below).
10. `bin/cli-commands.mjs`, `bin/ports.mjs`, `apps/desktop/renderer/ports.js`, `bin/window-state.mjs`, `bin/tab-liveness.mjs`, `apps/desktop/machine-channel.js`, `apps/desktop/machine-response.global.js`, `apps/desktop/renderer/machine-response.js`, `bin/project-origins.mjs`, `bin/server-list.mjs`, `bin/hints.mjs`, `apps/desktop/server-env.js` - compiled twins of the `src/` modules above, so `bin/` and `apps/desktop/` share ONE implementation instead of hand-copies that drift. **These are committed, and they are what npm ships** (`files` includes `bin` and `apps/desktop/*.js`). Never hand-edit them — the next build reverts it. `docs-drift.yml` gates them by asserting `bun run build` leaves the tree clean, which is why it names no file list: a list can only ever omit the next generated file.
11. `dist/codemirror.js` - CodeMirror 6 IIFE bundle for terminal file viewer (also copied to `apps/desktop/resources/`)
12. `API.md` - Auto-generated API reference (do not edit directly)
13. `DOCS.md` - Auto-generated hj CLI quick-start docs served at `/docs` (do not edit directly)
14. `llms.txt` - Auto-generated agent-discovery file ([llmstxt.org](https://llmstxt.org)) served at `/llms.txt` and shipped in the npm package (do not edit directly)
15. **Marker-delimited regions INSIDE three hand-written docs** — `CLAUDE.md`, `SKILL.md` and
    `docs/CI-INTEGRATION.md` each contain `<!-- GENERATED:step-actions --> … <!-- END -->` blocks
    rewritten from `src/test-actions.ts` on every build. Every other rule here names whole FILES, so
    those three files' reputation says "hand-written" and an edit inside a block gets silently
    reverted by the next build. Edit `src/test-actions.ts` instead. A named target whose marker is
    missing is now a build FAILURE rather than a silent skip — a block nobody writes stays clean, so
    docs-drift would never have caught it.

**Build ordering note:** the IIFE component (#2) is built *before* `embed-assets` so it can be embedded into the server bundle; `embed-assets` also embeds `llms.txt`. Don't reorder these steps.

## Version Management

Version is managed in `package.json` only. The build script generates `src/version.ts` automatically. Never edit `version.ts` directly.

**A minor bump is a gated event, not a label for "this felt like a feature."** Ongoing work — fixes
*and* new capability — ships as **patches**. A breaking change goes out as a **beta** tag first. You
cut a real minor only when the backlog is genuinely clear AND the
[nine-lens pre-release review](#ciqa) (`/pre-release-review`) has run and its findings are addressed.

This exists because the rule was broken: 1.7.0 → 1.11.0 were cut in a single session with **zero**
reviews between them, while `tosijs-coding-practices/practices/review.md` says every minor gets one.
The review is slow and expensive and repeatedly catches real blockers — minting minors faster than
you can review them means either skipping the gate (so the number lies about the scrutiny applied)
or reviewing so often it gets skipped. Accumulate patches; let the review certify the minor.

## Publishing

Through `.github/workflows/publish.yml`, which is `tosijs-coding-practices/templates/publish.yml`
**copied unchanged**. Fixes go to the template, not here. The process is
[`publishing-via-oidc.md`](../tosijs-coding-practices/practices/publishing-via-oidc.md): CI can only
*stage*, and the maintainer's 2FA approval on npmjs.com (works from a phone) is what publishes.
Before tagging, run `gh workflow run publish.yml -f tag=main -f dry_run=true`.

Specific to haltija:

- **Four lanes are attested, not run in CI** (`releaseDoctor.attestedLanes`): `test:integration`
  needs a live haltija server with a browser attached, and `test:e2e` / `test:engines` /
  `test:all` need Playwright browsers the publish job doesn't install. At release, on the clean
  release commit: `bun run build && bun ../tosijs-coding-practices/tools/attest.ts`, commit **only**
  `release-attestation.json`, and tag that commit. CI rebuilds and must reproduce every shipped
  file byte-for-byte, so build with the pinned Bun (the build refuses otherwise).
- **Re-record the size baseline at each tag:** `bun run sizes:record` after the release build, and
  commit `dist-sizes.json` with the release commit (not the attestation commit, which must change
  nothing else). The build prints each bundle's gzip size and its change since that baseline.
- **`electron-store` is an optional peer**: npm never installs a nested non-workspace manifest's
  dependencies, so `apps/desktop/package.json`'s declaration never reached anyone. `main.js`
  falls back without it.

## Environment Variables

| Variable | Purpose | Default |
|----------|---------|---------|
| `HALTIJA_PORT` | HTTP server port; if unset, server tries 8700 then ephemeral. Also read by `hj`. | — |
| `HALTIJA_URL` | Full base URL override. Highest priority in the `haltija/test` helper (beats `HALTIJA_PORT`) and in the MCP bridge. | — |
| `HALTIJA_NAME` | Register/look up the server under this name in `~/.haltija/servers/` | — |
| `HALTIJA_INTERNAL_PORT` | Internal server port for the desktop app's chrome widget (was 8701 through 1.12.x — see #32a) | `8710` |
| `HALTIJA_TOKEN` | Shared-secret required on every REST + WebSocket request (off when unset) | — |
| `HALTIJA_SESSION_KEY` | Write capability handle for `hj session write`, returned once by `session attach --allow-input` (or pass `--key`) | — |
| `HALTIJA_DESKTOP` | Set by the Electron desktop app when it spawns the server (enables `__NEED_WINDOW__`) | — |
| `HALTIJA_NO_RETIRE` | Set to `1` to stop the server retiring pre-1.4.0 haltija servers on startup, and to stop it freeing an explicitly requested port held by another haltija server | — |
| `HALTIJA_NO_LEGACY_SWEEP` | Set to `1` to skip only the startup sweep for pre-1.4.0 servers (which probes 8700/8701), leaving port freeing on. For tests of `freePort` (`src/free-port-live.test.ts`) | — |
| `HALTIJA_NO_INSTALL` | Set to `1` to stop the server installing `hj` into `~/.local/bin` | — |
| `HALTIJA_NO_SKEW_WARN` | Set to `1` to silence `hj`'s client/server version-skew warning | — |
| `HALTIJA_NO_TRANSPORT_WARN` | Set to `1` to silence the #32d warning that an explicit single-transport mode degrades the shared channel for other projects | — |
| `HALTIJA_CERTS_DIR` | Where the machine-level TLS certificate lives (tests must point this at a temp dir) | `~/.haltija/certs` |
| `HALTIJA_NO_TAB_WARN` | Set to `1` to silence the hidden-tab / focus-ambiguity result warnings | — |
| `HALTIJA_MACHINE_CHANNEL` | *Set by the desktop app.* `1` opens the stdio machine-control channel on this server (#40). Absent = no `/terminal/*` or `/files/*` on any transport | — |
| `HALTIJA_IDLE_TIMEOUT_HOURS` | Exit after this many hours with no client activity. `0` disables. Defaults to 8h for `--private`, off for shared servers (#39) | — |
| `HALTIJA_ORIGINS` | Comma-separated origins for per-tab routing; overrides `.haltija.json` | — |
| `HALTIJA_STRICT` | Set to `1` (or `hj --strict`) to turn advisory warnings into non-zero exits | — |
| `HALTIJA_PRIVATE` | *Set by haltija.* Marks an isolated instance (ephemeral port, no registry) | — |
| `HALTIJA_PORT_FILE` | *Set by haltija.* Where a private server reports its bound address | — |
| `HALTIJA_SPAWNER_PID` | *Set by haltija.* Pid a private child polls so it dies with its run | — |
| `HALTIJA_SERVER_MODE` | Desktop app server strategy: `auto` (default), `builtin`, `external` | `auto` |
| `HALTIJA_DESKTOP_PUBLIC` | *Set by haltija.* Marks the public desktop server (registers as `desktop`) | — |
| `HALTIJA_PUBLIC_URL` | *Set by haltija.* The app instance's own public server, for the renderer | — |
| `HALTIJA_MACHINE_LOG` | Path for the machine-scope action receipt (tests point this at a temp dir) | `~/.haltija/machine-actions.log` |
| `HALTIJA_REGISTRY_DIR` | Instance registry location (tests must point this at a temp dir) | `~/.haltija/servers` |
| `HALTIJA_ARTIFACT_DIR` | Where screenshots/schematics/videos are written (tests must point this at a temp dir) | `tmpdir()` |
| `HALTIJA_WS_NONCE` | *Set by the desktop app.* Per-launch secret admitting its own `file://` terminal frame to `/ws/terminal`; a hostile page's sandboxed frame sends the same origin but cannot obtain it | — |
| `HALTIJA_TEST_ALLOW_SHARED` | Set to `1` to let `haltija/test` MUTATE the shared default 8700 (navigate/click/type). Off by default: driving a browser nobody named is how a suite hijacks another project's session (#42) | — |
| `HALTIJA_TEST_QUIET` | Silence `haltija/test`'s shared-default-port warning | — |
| `DEV_CHANNEL_PORT` | Legacy alias for `HALTIJA_PORT` | — |
| `DEV_CHANNEL_HTTPS_PORT` | HTTPS server port (public; immovable — hardcoded in the injected loader and in adopters' cert trust) | `8701` |
| `DEV_CHANNEL_MODE` | `http`, `https`, or `both`. **Defaults to `both` since 1.13.0** (#32a) — the channel is shared, so one project serving a single transport decides for every other project on the machine whether its pages can connect. An unrecognised value falls back to `both`, never `http`. | `both` |
| `DEV_CHANNEL_SNAPSHOTS_DIR` | Save test snapshots to disk (CI) | — |
| `DEV_CHANNEL_DOCS_DIR` | Custom docs directory | — |

### Two roles: shared interactive vs. private automation (issue #1)

haltija serves two distinct roles, and conflating them lets an automated run hijack a developer's
live browser:

- **Shared interactive** — a haltija you drive by hand on the default port (8700). One shared
  server across projects is a *feature*: whatever window is focused is what `hj` drives. This is
  the registry/cwd-routing world below.
- **Private automation** (`--private`) — an ephemeral run that spawns its own server + browser to
  drive fixed pages and exit. It is **isolated by construction** and must NEVER see, adopt, or
  navigate the shared interactive browser. `--private`:
  - binds a kernel-assigned **ephemeral** port (never 8700; `IS_PRIVATE` forces `PORT = 0`);
  - does **not** register in the shared registry (`CAN_BE_REGISTERED = USE_HTTP && !IS_PRIVATE`) —
    so interactive `hj` / cwd-routing can't route to it;
  - does **not** retire or touch other servers (`retireLegacyServers` returns early on `IS_PRIVATE`);
  - reports its address on stdout (`HALTIJA_PRIVATE_READY {json}`) and to `--port-file`, since the
    registry won't reveal it;
  - the launcher never consults the shared server for a `--private` run (the adopt-existing check
    is skipped), and `--private --headless` points the browser at the discovered ephemeral port.
  - **`--private --app`** (Electron) is isolated the same way: the desktop app spawns its own
    public **and** internal servers on ephemeral ports and drives its own browser. `main.js`'s
    `HALTIJA_PORT`/`HALTIJA_INTERNAL_PORT`/`*_SERVER` are `let`, resolved *after* the private
    servers report their ephemeral ports (each child writes a per-server port-file), so every
    downstream use — widget injection, `/status`, content tabs — follows the ephemeral instance.
    `ensureServer` short-circuits to `startEmbeddedServer` for private (never adopts/kills a shared
    server); the launcher stops pinning `DEV_CHANNEL_PORT`. The shared channel — 8700/8701's
    *server lifecycle and the registry* — is untouched (verified). One rough edge remains: the
    desktop app's default content tab still *loads* `http://localhost:8700` (`index.html`'s
    hardcoded address-bar default), so a private app opens a tab **showing** the shared server's
    page — a harmless GET (the app injects its own widget at the ephemeral port; the shared
    channel isn't driven), but it pollutes the private window list. **FIXED in 1.11.x** — and the
    original framing understated it: the renderer read `process.env`, which private mode never
    updated, so a private app's chrome widget connected to the **shared internal server** and its first tab to
    the shared 8700. That is a client connection to another project's server, not "a harmless GET".
    The narrow claim that 8700/8701's *server lifecycle and registry* stay untouched does survive.
    main.js now publishes the resolved addresses into `process.env` before any window exists, and
    refuses to fall back to the shared internal port when the internal server doesn't report.
  - **Teardown is part of the isolation (issue #7).** A private Electron must not outlive its run.
    Three cooperating rules: (1) a private run **never requests the single-instance lock** — so an
    orphan can't block the next run and concurrent private runs don't collide (`gotTheLock =
    IS_PRIVATE ? true : app.requestSingleInstanceLock()`); (2) it **self-terminates** — the launcher
    passes its pid as `HALTIJA_SPAWNER_PID` and the child polls it (a reparented child sees
    `process.ppid === 1`, so it is useless), calling `app.quit()` when the spawner dies or on
    SIGTERM/SIGINT. **The private *server* uses the same mechanism** — a `--private --headless` run
    used to orphan its server on a launcher SIGKILL. Note the poll ignores `EPERM`, which proves the
    process exists;
    `'will-quit'` then kills the child servers and Electron reaps its own helpers (an *external*
    kill famously doesn't); (3) **`hj shutdown`** / `POST /shutdown` on a private-desktop server
    signals its parent Electron to quit, tearing down the whole instance. Verified with real
    Electron: `hj shutdown`, launcher-SIGKILL, and two concurrent runs all tear down cleanly.

    **(4) An idle timeout, because correct teardown cannot be sufficient (issue #39).** All three
    rules above depend on teardown *running*. It doesn't when a session is SIGKILLed, when a laptop
    sleeps through it, when the harness crashes, or when the pid a child watches gets recycled. #39
    found the result: a `--private --app` instance **twelve days old**, 5.7 GB resident, ~150% CPU,
    on a machine at load average 212 — and the slowdown was blamed on an unrelated code change.
    So a private server now exits after 8h with no client activity (`HALTIJA_IDLE_TIMEOUT_HOURS`,
    `0` disables; shared servers are unbounded by default — their stickiness is the feature).
    Policy lives in `src/idle-timeout.ts`.

    **The subtle part is what counts as activity, and getting it wrong makes the guard vacuous.**
    The desktop app's own renderer polls `GET /status` every five seconds forever
    (`apps/desktop/renderer.js` → `checkHaltija`). Under a naive "any REST request resets the
    timer", a `--private --app` instance would refresh its own clock from its own UI and never
    expire — i.e. the exact configuration #39 reported would have been the one case still immune,
    while the feature looked correct. Poll endpoints are therefore excluded by name, and the
    live four-lane check (idle / polled / driven / matched control) is what proves it fires.

  **Consumers** (e.g. a dev-server test lane) should request a private instance and drive *that*
  by the port it reports — never an unscoped `hj windows` check that races whatever else is on the
  machine. The isolation belongs in haltija's model, not in every consumer reimplementing project
  scoping. Verified end-to-end with real Electron for both `--private --headless` and `--private --app`.

### Instance Registry & cwd Routing

Every server registers itself in `~/.haltija/servers/<name>.json` as `{ name, port, pid, cwd, startedAt, auto? }`, cleaned up on `SIGINT`/`SIGTERM`/`exit`. Stale entries (pid no longer alive) are removed lazily on lookup. Implementation: `src/sessions.ts`.

- `haltija --name <foo>` registers under `foo`, so `hj --name <foo>` (or `HALTIJA_NAME=foo hj`) finds its port. Names are alphanumerics, dashes, underscores, dots only.
- **Unnamed servers auto-register under `auto-<port>`**, recording the directory they were started in. That's what powers cwd routing.

**cwd routing is the thing that keeps projects from stepping on each other.** `hj` resolves its target port as:

```
--port flag > --name/HALTIJA_NAME > HALTIJA_PORT > DEV_CHANNEL_PORT > cwd match > 8700 default
```

The cwd step picks the live server whose recorded `cwd` is the *nearest ancestor* of the shell's cwd, so plain `hj` run anywhere inside a project reaches that project's server with no flags and no env vars. Servers started at `/` or in `$HOME` are excluded from matching — they're ancestors of everything and would recapture every project. When `hj` falls back to 8700 while other servers are alive, it warns on stderr rather than silently driving the wrong browser.

**Routing is by DECLARATION, never inference — decided, not accidental** (closes #1/#2). Guessing
which origin belongs to which checkout is the silent-wrong-answer class: a wrong guess drives another
project's browser without saying so, which is indistinguishable from a flaky page and is the exact
symptom those issues were opened about. Declaring costs the user a file; inferring costs them a
misroute they cannot see. Revisit only with evidence — a real case where declaring was impractical
or reliably forgotten AND inference would have been right.

Before this existed, every `hj` in every project resolved to 8700 and drove whatever tab was focused there. If you touch the resolution ladder, keep that failure mode in mind: **a misroute is silent and looks like a flaky test, not an error.**

The desktop app's **public** server registers under the reserved name **`desktop`**, but **cwd-less**
(`cwd: ''`) — so `hj --name desktop` (and `hj servers`) can find it when it coexists with a normal
server, yet it never wins **cwd routing** (`resolveByCwd` skips entries with no `cwd`; its launch
directory says nothing about which project it serves). Only the public server registers: main.js
sets `HALTIJA_DESKTOP_PUBLIC=1` on it and `0` on the **internal** chrome server (which agents never
target and which stays unregistered). A **private** desktop app registers nothing (isolation). A
reused external 8700 server keeps its own registration — `desktop` appears only when the app spawns
its own server.

**Listing what's alive.** `hj servers` (alias `hj ls`) enumerates every live server — registry
entries, the well-known defaults 8700/8701 (probed, to catch anything unregistered), and this
shell's resolved target — showing port, name, version, tab count, and whether it's the desktop app,
with a `▸` on the one `hj` would drive. It's the answer to "several haltijas are running; which is
which, and how do I pick?": target one with `hj --port <n>` or `hj --name <name>`.

### The `hj` binary on `~/.local/bin` is shared state

Servers auto-install `hj` into `~/.local/bin` on startup — a single global binary that every project on the machine runs. Three rules in `src/server.ts` keep that from becoming a last-server-to-boot-wins race (which is how a stale `bunx haltija@beta` ends up owning the `hj` of an unrelated, up-to-date project):

1. **A symlinked `hj` is never touched.** A symlink means someone deliberately pointed `hj` at their own build; clobbering it reverts their tooling under them. Developing on haltija? `ln -sf $PWD/dist/hj.js ~/.local/bin/hj` and every `bun run build` updates the `hj` you actually run.
2. **Install only to bootstrap or to repair.** Write `hj` when nothing is there, or when what's there is *strictly older*. Never otherwise. Retiring the legacy servers stops future clobbering, but it can't un-write the stale copy one of them already left on the PATH — that single repair is the *only* reason to overwrite. An earlier rule ("install if the bytes differ") was the last-writer-wins bug in miniature: two servers of the *same* version, built from slightly different local builds, would rewrite `hj` past each other on every boot. A byte difference is not a reason to touch a shared binary; being out of date is.
3. **To find out what's installed, ask the binary — and never cache the answer.** `installedVersion()` runs `hj --version`. There used to be a `~/.haltija/hj-install.json` record consulted first, and it was a bug of exactly the kind this release exists to fix: a pre-1.4.0 server clobbers the *binary* and cannot know the *record* exists, so the record kept claiming "1.4.0 is installed" while the real `hj` was the stale copy — and we skipped the repair **forever**. Two sources of truth that can't be kept in sync is worse than one. (Reproduced, then deleted.)

### Retiring legacy (pre-1.4.0) servers

Servers before 1.4.0 have none of the guards above, and that can't be fixed in code that already shipped — the only remedy is to stop them running. So **on startup, a 1.4.0+ server retires any pre-1.4.0 haltija server it finds** (`retireLegacyServers()` in `src/server.ts`; policy in `src/legacy-servers.ts`). It runs *before* binding, so a legacy squatter on the port we want is genuinely reclaimed.

**Retirement is `POST /shutdown`, not a kill.** That endpoint has shipped since 0.1.7, so every server we could want to retire can stop itself — cleanly, releasing its port and removing its registry entry. **Never replace this with a signal.** Signalling needs a port→pid lookup, and `lsof -i :PORT` matches sockets whose local *or remote* port is PORT — so it returns connected **clients**, and a browser open since login has the lower pid and sorts first. An earlier draft of this feature would have SIGTERM'd the user's browser while the legacy server survived, and logged success. Asking needs no pid, so that entire class of mistake is impossible. Where a port genuinely must be freed synchronously (`killProcessOnPort`, the desktop app's `killZombieOnPort`), signal only **listeners** (`-sTCP:LISTEN`) that `ps` confirms are haltija — see `src/port-pid.ts`.

**The rule keys on harm, not on age: we retire servers below `GUARDS_VERSION` (1.4.0), never servers merely "older than me."** That distinction is the whole design. If it were "older than me," a 1.4.1 server would kill a 1.4.0 server forever, and two projects pinned to different 1.4.x releases would murder each other's sessions on every boot. Keyed on 1.4.0 it is self-terminating — once no 1.3.x servers remain, it never fires again. There's a test named for exactly this (`NEVER kills a peer just for being an older 1.4.x`); don't "improve" the rule into a version comparison against `VERSION`.

Two things it deliberately will not kill:
- **A running desktop app** (`desktopApp` in `/status`) — killing it orphans a GUI the user can see, which is more startling than the bug. It complains and tells them to quit and update it.
- **Anything it can't identify.** No version, no answer, not haltija → left alone.

When it *can't* kill something harmful (EPERM, no discoverable pid), it complains loudly rather than failing silently — a legacy server it couldn't stop will go on overwriting the user's `hj`, and they need to know why.

Legacy servers don't register themselves, so they're invisible to the registry and can only be found by probing: well-known defaults (8700, 8701), our own port, plus registry ports. It is deliberately **not** a port scan. Set `HALTIJA_NO_RETIRE=1` to disable the sweep entirely.

## Other machines need a token (#815)

Without `HALTIJA_TOKEN`, `serverConfig.fetch` refuses (403) any request or socket whose **peer
address** is not loopback, before routing (`src/remote-gate.ts`). It keys on
`server.requestIP(req)`, never on `Host`/`Origin`/`X-Forwarded-For`, which the caller writes. LAN
use keeps working with `--token`. It deliberately does NOT cover pages in a browser on this machine
(the REST surface answers any origin; that is the widget's job) or a tunnel running on this machine,
which connects from loopback. `src/remote-gate-live.test.ts` reaches a real server through this
machine's own LAN address, so the peer is non-loopback exactly as a LAN client's would be.

## Machine control is not on the network (#40)

`/terminal/*` and `/files/*` are **refused with 410**, by a prefix check at the top of
`handleRest` (`src/machine-control.ts`). They used to serve `spawn('sh','-c')`, an agent started
with `--permission-mode dontAsk`, and arbitrary filesystem read/write, to any caller on the port.

**Measured, so nobody re-litigates it as theoretical:** a cross-origin POST with a `text/plain`
body is a CORS-*simple* request, so the browser sends it with **no preflight**; it returned 200 and
its command wrote a file, with `Origin` present and ignored. That is any web page you visit, not
just the LAN. `Access-Control-Allow-Private-Network: true` — which we must keep, because the widget
injected into a public `https://` page needs it to reach localhost — disables the browser's own
protection against this.

Three rules, each of which was a mistake in an earlier draft of the fix:

1. **Refuse the prefix, never a list of routes.** 21 routes live under those prefixes. "Remove the
   four dangerous ones" would have left `/files/tree` and `/files/image`. Same reasoning as
   `docs-drift.yml` naming no file list: a denylist omits the next thing someone adds.
2. **Keep the allowlist EMPTY.** Anything that genuinely needs a cross-origin caller moves *off*
   the prefix — `/terminal/agents` became **`/agents`** for the widget's indicator. An exception is
   a hole that whoever needs the next one will widen.
3. **Do not gate it with a token instead.** A gate leaves the shell reachable and depends on being
   correct forever. Removal makes the class stop existing.

The cost is the desktop app's terminal/agent/file tabs (`terminal.html` is a disk-loaded iframe
with no preload bridge, so it used HTTP to reach its own machine). Restoring them requires a
non-TCP channel. That cost WAS paid — see the stdio channel below, which restored the tabs. If you
are tempted to re-open one of these routes "just for the app", note that a drive-by page reaches a
desktop-app server exactly as easily.

### …and how the desktop tabs got it back: the stdio channel

The terminal / agent / file-browser tabs are useful, so the functionality is restored over a
channel a browser cannot address. **A pipe has no origin, no port, and no URL `fetch()` can name**,
so the drive-by class is structurally excluded rather than checked for.

```
terminal.html (iframe, no preload)  --postMessage-->  renderer (has window.haltija)
  --ipcRenderer.invoke-->  Electron main (owns the child)  --stdin/stdout-->  server child
  --> handleRest(req, viaMachineChannel=true)
```

- Framing in `src/machine-channel.ts`: one prefixed JSON line each way, bodies **base64 in both
  directions unconditionally** (`/files/image` is binary, and "encode only when it looks binary"
  eventually guesses wrong on a UTF-8 boundary and corrupts a file someone is editing).
- **`viaMachineChannel` is a PARAMETER of `handleRest`, never read off the request.** A value
  derived from a header would be forgeable by exactly the callers it distinguishes against.
- **The capability is granted, not ambient.** The reader starts only when the spawning parent sets
  `HALTIJA_MACHINE_CHANNEL=1`, which `buildServerEnv` does for the **public** role only. A plain
  `bunx haltija` therefore has no machine-control surface on *any* transport — stronger than before
  this work, when it was on by default and reachable from any web page.
- `ipcMain.handle('machine-request')` is registered at **module scope**. It was inside
  `spawnHaltijaServer`, which runs twice (public + internal) — Electron throws "second handler" and
  the app dies at startup. No unit test caught that; launching the app did.
- Main's IPC handler accepts **only** `/terminal/*` and `/files/*`, so a compromised renderer cannot
  use the channel as a general proxy to the server.
- Every layer answers on a deadline. A caller awaiting an id that never returns presents as a
  **frozen tab**, which is far worse to diagnose than an error.

**Don't retry a Unix socket.** Bun 1.4.0 cannot serve on one: `Bun.serve({unix})`, `node:http`
listening on a socket path, and raw `Bun.listen({unix})` all accept the connection and never
respond, while a Node↔Node control over UDS on the same machine works.

## Platform support: POSIX only, on purpose

Haltija targets **macOS and Linux**. Several things shell out to POSIX tools — retiring legacy servers maps port→pid with `lsof`, and `hj` auto-launch uses `open -a`. That's a deliberate choice, not an oversight.

**Native Windows is explicitly not a target.** Anyone developing on Windows today should use WSL, which is a Linux userland — `lsof` and `/proc` are present and everything here works unmodified. Do **not** add Windows codepaths, `tasklist`/`netstat` fallbacks, or cross-platform shims for these unless someone explicitly asks; it's compensating complexity for a case we've decided we don't serve.

### Version skew

`hj` carries its own version (`bin/version.mjs`, generated from `package.json` by the build and inlined into `dist/hj.js` — a runtime file read wouldn't survive bundling). `hj --version` prints it.

Every REST response carries an `X-Haltija-Version` header (set in **one** `jsonHeaders()` — it was once duplicated, and only one copy had the header, which quietly made this claim false for every routed endpoint). So `hj` detects skew on any command and warns once on stderr. Servers older than 1.4.0 don't send it — `hj where` still catches those by reading `serverVersion` from `/status`.

**It only warns when the versions differ by more than a patch** (`differsBeyondPatch` in `src/semver.ts`). One global `hj` drives many pinned per-project servers, so patch drift is the normal steady state and nothing the user does can make the numbers match. Warning on exact mismatch fires forever, on every command, with a remedy that can't fix it — and `SKILL.md` tells agents to *trust* this warning, so a permanent false alarm trains them to ignore the real ones. `HALTIJA_NO_SKEW_WARN=1` silences it.

## CI / QA

Four GitHub Actions workflows run on push/PR to main:

- **`unit-tests.yml`** — runs `bun test src/` (blocking), and asserts the suite left no
  machine-scope footprint (no `hj` on the PATH, no entries in the real registry). This is the
  gate that makes the process-killing / PATH-writing tests non-advisory.
- **`test-qa.yml`** — builds, launches Electron under xvfb, waits for server + browser connection,
  then runs the test JSON fixtures via `POST /test/run` (not `bun test`): `tests/playground.json`,
  `tests/homepage.json`. `tests/tosijs-ui-spa.json` is non-blocking (external site, but ours). On failure it
  captures a snapshot + screenshot as artifacts.
- **`e2e.yml`** — runs the Playwright suites (`src/*.playwright.ts`); each spawns its own haltija
  server and injects the widget into a real Chromium page. A second job, `engines`, runs
  `loader-snippet.playwright.ts` in Chromium, Firefox **and WebKit** (`bun run test:engines`),
  because whether an https page may reach `http://localhost` differs by engine (WebKit blocks it).
  A browser-behaviour claim measured in one engine is a claim about that engine only.
- **`docs-drift.yml`** — fails if the generated artifacts are stale relative to the schema. Any
  change to `src/api-schema.ts` **must** be followed by `bun run build` and a commit of the
  regenerated `API.md`, `DOCS.md`, `llms.txt`, `bin/hints.json`, and `apps/mcp/src/endpoints.json`,
  or CI goes red. **Build with the Bun in `.bun-version`** — every workflow reads it. Bun's bundler
  output changes between releases for identical source, so with CI on `latest` this gate sat red
  from 2026-09-04 onward with nothing actually stale. The build refuses (exit 1) if your Bun differs; `HALTIJA_ALLOW_BUN_MISMATCH=1` lets you try, but never commit that output. Bumping
  Bun means changing `.bun-version`, rebuilding, and committing the regenerated bundles together.

## Issue Tracking

- **The virta board** is the work queue: `virta brief`, `virta ls "project:haltija status:ready"`,
  `virta create`. The session hooks run the brief automatically. `TODO.md` is now a prose pointer
  to it, and must stay free of list items (the importer would read each one as a task). See
  `AGENTS.md` for the session-completion workflow (the "landing the plane" steps culminating in
  `git push`).
- Records, not work: `docs/DECISIONS.md` (design records and release history moved out of
  `TODO.md`) and `docs/ROADMAP-HISTORY.md` (finished phases). `ROADMAP.md` keeps the
  longer-range plan and the ideas parking lot, and `docs/ROADMAP.md` is the vision doc.

- Not applicable: "Prettier never touches markdown" (virta #2556) — haltija has no Prettier (no
  config, no dependency, no script), so the markdown `requirePragma` override has no config to live in.
  If Prettier is ever added, add that override with it.

## Related Docs

- `COMPONENT-PATTERNS.md` — Required reading before editing `component.ts`, `task-board.ts`, or any custom element. Covers stable-by-default rendering, shadow DOM encapsulation, animation gotchas (transitions need start points; can't animate `left`↔`right`), drag handling, console interception, and WebSocket reconnection with kill flags.
- `AGENTS.md` — Session workflow rules (the virta board, releases, mandatory push on session end).
- `docs/` — Hand-written reference docs (`agent-prompt.md`, `recipes.md`, `UX-CRIMES.md`, `CI-INTEGRATION.md`, `AGENTIC-IDE.md`, `REST-API.md`, `EXECUTIVE-SUMMARY.md`, `ROADMAP.md`, `getting-started/`). Distinct from the auto-generated `API.md` and `DOCS.md` at the repo root.
