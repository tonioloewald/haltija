# Haltija: Browser Control for AI Agents

<!--{"order":20,"title":"The hj CLI: browser control for AI agents","description":"Every hj command an agent uses to see and drive a browser tab: status, tree, click, type, eval, events, tabs and tests, generated from the API schema."}-->

> **Auto-generated from `src/api-schema.ts`** - Do not edit directly.

You have access to a live browser tab. Use the `hj` command to see the DOM,
click elements, type text, run JavaScript, and watch for changes.

## Quick Start

```
hj status              # Check connection
hj doctor              # Preflight for a script: EXITS 1 if not drivable
hj map                 # What can I interact with, and what is it wired to?
hj tree                # See page structure (ref IDs for targeting)
hj click 42            # Click element by ref ID
hj click "#submit"     # Click by CSS selector
hj type 10 "hello"     # Type into input (realistic keystroke simulation)
hj key Enter           # Press keys
hj screenshot          # Capture page
hj screenshot --canvas "#scene"   # Read a <canvas> exactly (3D/WebGL; no grant needed)
hj servers             # List every live server; hj shutdown stops one

# Opt-in per-tab routing: .haltija.json at your project root
#   { "origins": ["https://localhost:8030"] }   → hj pins commands to YOUR tab, not the focused one
hj --help              # All commands
```

### Seeing the page: three options, cheapest first

- **`hj map`** — the affordances, structural and deterministic. On a tosijs app it also carries
  each control's bound state path and direction (`⟷` two-way, `⟵` display-only), which the DOM
  cannot tell you. Usually the right first move when deciding what to DO.
- **`hj screenshot --canvas <sel>`** — exact pixels from a `<canvas>` (WebGL/2D). No screen-share
  grant, works off-screen. The right tool for a 3D scene or a chart.
- **`hj screenshot`** — real pixels of the page. Needs the desktop app or a screen-share grant;
  without either it returns a clearly-labelled *schematic* instead of failing (`source:
  "schematic"`, with any canvases embedded as real pixels). `--no-fallback` to hard-fail.

The schematic is drawn in the page's own colours, so poor contrast is visible at a glance —
and every node carries `colors` + a `contrastFail` verdict so it is machine-checkable too.

## Commands by Category

### Status & Info

- `hj status` - Server status
- `hj stats` - Efficiency and usage statistics
- `hj version` - [Deprecated] Use /status instead
- `hj docs` - [Deprecated] Use /api instead
- `hj api` - Full API reference

### See the Page

- `hj tree [selector, depth, includeText, ...]` - Get DOM tree structure
- `hj query [ref, selector, all]` - Query DOM elements by selector
- `hj inspect [ref, selector, fullStyles, ...]` - Deep inspection of an element
- `hj inspectAll [ref, selector, limit, ...]` - Inspect multiple elements
- `hj find [text, tag, exact, ...]` - Find elements by text content
- `hj form [selector, includeDisabled, includeHidden, ...]` - Extract all form values as structured JSON
- `hj map [global, maxNodes, image, ...]` - Affordance map — what can be interacted with, and what it is wired to

### Interact

- `hj click [ref, selector, text, ...]` - Click an element
- `hj type [ref, selector, text, ...]` - Type text into an element
- `hj key [key, ref, selector, ...]` - Send keyboard input
- `hj drag [ref, selector, deltaX, ...]` - Drag from an element
- `hj highlight [ref, selector, label, ...]` - Visually highlight an element
- `hj unhighlight` - Remove highlight
- `hj scroll [ref, selector, x, ...]` - Scroll to element or position
- `hj wait [ms, forElement, selector, ...]` - Wait for time, element, or condition
- `hj call [ref, selector, method, ...]` - Call a method or get a property on an element

### Navigate

- `hj navigate [url, window, wait, ...]` - Navigate to a URL
- `hj refresh [soft, window, wait, ...]` - Refresh the page
- `hj location` - Get current URL and title

### Watch Events

- `hj events-watch [preset, categories]` - Start watching semantic events
- `hj events-unwatch` - Stop watching events
- `hj events` - Get captured semantic events
- `hj events-stats` - Get event aggregation statistics

### Watch DOM Changes

- `hj mutations-watch [root, childList, attributes, ...]` - Start watching DOM mutations
- `hj mutations-unwatch` - Stop watching mutations
- `hj mutations-status` - Get mutation watch status

### User Selection

- `hj select [action, window]` - Interactive element selection
- `hj select-start` - [Deprecated] Use /select with action:"start"
- `hj select-cancel` - [Deprecated] Use /select with action:"cancel"
- `hj select-status` - [Deprecated] Use /select with action:"status"
- `hj select-result` - [Deprecated] Use /select with action:"result"
- `hj select-clear` - [Deprecated] Use /select with action:"clear"

### Multiple Tabs

- `hj windows` - List connected windows
- `hj tabs-open [url]` - Open a new tab
- `hj tabs-close [window]` - Close a tab
- `hj tabs-focus [window]` - Focus a tab (route untargeted commands to it)

### Record & Replay

- `hj recording [action, name, id, ...]` - Record user actions and generate tests
- `hj recording-start [name]` - [Deprecated] Use /recording with action:"start"
- `hj recording-stop` - [Deprecated] Use /recording with action:"stop"
- `hj recording-generate [name, events, since, ...]` - [Deprecated] Use /recording with action:"generate"
- `hj recordings` - [Deprecated] Use /recording with action:"list"

### Run Tests

- `hj test-run [test, format, stepDelay, ...]` - Run a JSON test
- `hj test-suite [tests, format, testDelay, ...]` - Run multiple tests
- `hj test-validate [test]` - Validate test without running

### Debug & Eval

- `hj session-attach [target, allowInput]` - Mirror a tmux session into the channel (opt-in, read-only)
- `hj session-read [lines]` - Read the mirrored terminal session
- `hj session-write [text, submit, writeKey]` - Type into the mirrored session (requires the input grant)
- `hj session-detach` - Stop mirroring the terminal session
- `hj console` - Get console output
- `hj eval [code, window]` - Execute JavaScript
- `hj fetch [url, window]` - Fetch a URL from within the tab context
- `hj screenshot [ref, selector, canvas, ...]` - Capture a screenshot
- `hj snapshot [trigger, context]` - Capture page snapshot
- `hj video-start [maxDuration, window]` - Start video recording
- `hj video-stop [window]` - Stop video recording
- `hj video-status` - Check video recording status

### dialog

- `hj dialog-configure [alert, confirm, prompt, ...]` - Configure native dialog auto-response policy
- `hj dialog-history` - Get recent dialog history

### network

- `hj network` - Get captured network requests
- `hj network-watch [preset, includePatterns, excludePatterns, ...]` - Start capturing network traffic
- `hj network-unwatch` - Stop capturing network traffic
- `hj network-stats` - Network traffic summary

## Tips

1. `hj tree` first — ref IDs are the fastest way to target elements
2. Selectors support `:text()` pseudo-selector: `hj click "button:text(Sign in)"`
3. `:text(/regex/i)` for regex matching: `hj click "a:text(/sign\s+up/i)"`
4. `hj events` shows what happened — aggregated semantic events, not raw DOM
5. `hj highlight 42 "Look here"` to show the user something
6. `hj recording start` survives page navigations — record OAuth flows, multi-page checkouts
7. `hj api` for the full API reference with all parameters

## Which Server Does `hj` Talk To?

**The one that owns the directory you are in.** A haltija server records the
directory it was started in, and `hj` picks the live server whose directory is
the nearest ancestor of your cwd. So inside a project with its own server,
plain `hj tree` just works — no flags, no environment variables.

```bash
cd ~/my-project && bunx haltija --server   # this project now owns a server
hj tree                                    # ...and plain hj reaches it

hj where                                   # which port, WHY, and what is alive there
hj servers                                 # list ALL live servers; pick with --port/--name
hj doctor                                  # preflight for a script: EXITS 1 if not drivable
hj --strict <cmd>                          # warnings (wrong project / hidden tab) become errors
```

**In a script or CI lane, gate on `hj doctor` (or the `ready` field), not on "the server
answered".** A server can be up with zero connected tabs — `/status` returns 200 and there
is still nothing to drive, so a lane that adopts it fails later on a timeout that points at
your own code. `hj doctor` exits non-zero on exactly that, and `--strict` turns the advisory
warnings into failures so a suspect result is never consumed.

When several haltijas run at once (e.g. a project server AND the desktop app),
`hj servers` (alias `hj ls`) lists them all — the desktop app is reachable as
`hj --name desktop`. If no server owns your directory, `hj` falls back to the shared default port
8700 and **warns on stderr when other servers are running**. Heed that warning:
it means the command may have driven a *different project's* browser. Misroutes
are silent — they look like a flaky page, not an error. When something seems to
hit the wrong page, run `hj where` first.

`hj --version` prints the CLI version; `hj` warns if it is meaningfully out of
step with the server it is driving.

### Overriding it

Precedence: `--port` > `--name`/`HALTIJA_NAME` > `HALTIJA_PORT` > cwd > 8700.

```bash
haltija --name dashboard --server      # register under a name
hj --name dashboard tree                # address it by name
hj --port 9123 tree                     # or by port
```

Or pin a port directly if you prefer:

```bash
export HALTIJA_PORT=9123
hj --port 9123 tree
```

When the server is started with `--token <secret>`, set `HALTIJA_TOKEN` to
match (or pass `--token <secret>` to `hj`).

## Troubleshooting: a tab that reads as unreachable

The widget proves it is alive with a heartbeat. If the page's main thread or its
`requestAnimationFrame` loop is **suspended**, the heartbeat stalls and the tab
reads as *unreachable* — commands time out or report "no browser connected" — even
though the page itself is fine. This is the instrument going quiet, not the page
breaking; do not chase a page bug that isn't there. Known causes:

- **An active WebXR / immersive session.** WebXR suspends `window.requestAnimationFrame`
  for the duration of the session (rAF is driven by the XR compositor instead), so a
  heartbeat riding `window.rAF` stops. The tab is unreachable *while immersive*.
  Workaround: drive state out through your own channel instead of polling the tab —
  e.g. write the values you care about somewhere your test/agent can read them (an
  in-page debug source, an in-headset stats panel), rather than issuing `hj eval` that
  round-trips through the suspended heartbeat.
- **A tab that isn't visible on screen** — the common everyday case, and the one
  people hit without realizing. A backgrounded tab, a minimized window, or a window
  that is *maximized on another Space or fully occluded* (e.g. on macOS) all count as
  **hidden** (`document.visibilityState === "hidden"`). While hidden, browsers stop
  `requestAnimationFrame` entirely and throttle timers — and, on top of that, the
  Haltija widget deliberately **deactivates** a hidden tab so untargeted commands
  route to whichever tab is actually in front (focus-follows-visible-tab). So a page
  you can't see may not answer an untargeted `hj eval`/`hj tree`, and any
  `rAF`-driven state (scroll progress, animation frames) is frozen even if it does.
  Fixes: **bring the tab to the front**, or **target it explicitly** —
  `hj --window <id> eval …` (get the id from `hj windows`) reaches a specific tab
  regardless of visibility. Don't rely on rAF-driven values while a tab is hidden.
- **A heavily throttled background tab, or a long blocking task** on the main thread —
  same shape: the heartbeat can't run, so the tab looks dead until the thread frees up.

If a command hits the *wrong* page rather than a dead one, that's targeting, not
liveness — see "Which Server Does `hj` Talk To?" above and run `hj where`.

## Embed Haltija in Your App

```js
import { inject } from 'haltija/component'
inject('ws://localhost:9123/ws/browser')                    // visible widget
inject('ws://localhost:9123/ws/browser', { mode: 'headless' })  // invisible
inject('ws://localhost:9123/ws/browser', { token: 'secret' }) // production
```

Or in HTML: `<haltija-dev server="ws://localhost:9123/ws/browser"></haltija-dev>`

## Auto-Launch

If no browser windows are connected, `hj` automatically launches the Haltija
desktop app (macOS). Use `--no-launch` to disable this behavior.

```bash
hj tree                   # Auto-launches Haltija.app if needed
hj tree --no-launch       # Skip auto-launch
hj status                 # Info commands never trigger auto-launch
```

**The desktop app REUSES an existing server rather than replacing it.** If a
haltija server is already running on the port (e.g. another project started one
with `haltija --server --both`), the app attaches to it and says so, instead of
killing it to start its own — so launching the app (or an `hj` auto-launch) no
longer takes down another project's channel. Set `HALTIJA_SERVER_MODE=builtin` to
force the app to run its own fresh server instead.

## CI / Headless

```bash
# Install deps (Ubuntu)
apt-get install -y xvfb jq libnss3 libatk1.0-0 libatk-bridge2.0-0 \
  libcups2 libdrm2 libxkbcommon0 libxcomposite1 libxdamage1 \
  libxfixes3 libxrandr2 libgbm1 libasound2t64

# Start Haltija in CI mode (Electron + xvfb)
export PATH="$HOME/.local/bin:$PATH"
xvfb-run --auto-servernum bunx haltija@latest --ci &

# --ci waits for ready, then run tests
hj test-run tests/my-test.json
```

See docs/CI-INTEGRATION.md for complete examples.

## Test Runner

```
hj test-run tests/login.json       # Run a test
hj test-validate tests/login.json   # Validate format
hj test-suite tests/a.json tests/b.json  # Run multiple
```

Test steps: `navigate`, `click`, `type`, `check`, `key`, `select-text`, `cut`, `copy`, `paste`, `drag`, `wait`, `assert`, `eval`, `verify`, `tabs-open`, `tabs-close`, `tabs-focus`

The `type` action uses realistic per-character keystroke simulation by default.
Add `"paste": true` for fast paste-style input (still framework-compatible).

## Full API Reference

Run `hj api` for complete endpoint docs with all parameters and examples.