# E2E Testing with Haltija in CI

<!--{ "order": 40 }-->

Run browser tests in GitHub Actions using Haltija. Your tests run against a real Electron browser — same engine your users run, no headless quirks.

## Quick Start (Using npm package)

For most projects, install Haltija as a dev dependency and run tests against your app:

```yaml
name: E2E Tests
on: [push, pull_request]

jobs:
  e2e:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: oven-sh/setup-bun@v2

      - name: Install system dependencies
        run: |
          sudo apt-get update
          sudo apt-get install -y xvfb jq libnss3 libatk1.0-0 libatk-bridge2.0-0 \
            libcups2 libdrm2 libxkbcommon0 libxcomposite1 libxdamage1 \
            libxfixes3 libxrandr2 libgbm1 libpango-1.0-0 libcairo2 libasound2t64

      - name: Start your app
        run: |
          npm start &
          until curl -sf http://localhost:3000 > /dev/null; do sleep 1; done

      - name: Launch Haltija
        run: |
          export PATH="$HOME/.local/bin:$PATH"
          xvfb-run --auto-servernum --server-args="-screen 0 1280x720x24" \
            bunx haltija@latest --ci &
          
          # --ci mode waits for server + browser to be ready
          # and sets ELECTRON_DISABLE_SANDBOX automatically

      - name: Run tests
        run: |
          export PATH="$HOME/.local/bin:$PATH"
          hj navigate http://localhost:3000
          hj test-run tests/my-test.json
```

The `--ci` flag is a convenience mode that:
- Launches the Electron app (same browser your users run)
- Sets `ELECTRON_DISABLE_SANDBOX=1` automatically (required in containers)
- Waits for server + browser to be fully ready
- Reports clear errors if startup fails

Use with `xvfb-run` on Linux to provide a virtual display for Electron.

## System Dependencies

### Required packages (Ubuntu/Debian)

```bash
sudo apt-get install -y xvfb jq libnss3 libatk1.0-0 libatk-bridge2.0-0 \
  libcups2 libdrm2 libxkbcommon0 libxcomposite1 libxdamage1 \
  libxfixes3 libxrandr2 libgbm1 libpango-1.0-0 libcairo2 libasound2t64
```

| Package | Purpose |
|---------|---------|
| `xvfb` | Virtual framebuffer (required for headless display) |
| `jq` | JSON parsing in shell scripts |
| `libnss3`, `libatk*`, etc. | Chromium/Electron runtime dependencies |

### Bun setup

```yaml
- uses: oven-sh/setup-bun@v2
  with:
    bun-version: latest
```

## Environment Variables

| Variable | Purpose | When needed |
|----------|---------|-------------|
| `ELECTRON_DISABLE_SANDBOX` | Disable Electron sandbox | Containers, some CI environments |
| `PATH` | Include `~/.local/bin` for `hj` CLI | When using `hj` commands |

Example:
```yaml
env:
  ELECTRON_DISABLE_SANDBOX: 1
run: |
  export PATH="$HOME/.local/bin:$PATH"
  hj tree
```

## Launch Options

### Which engine? (read this first)

Haltija can drive one of two browser engines in CI, and they need **different** external browsers —
picking by the words "for CI" alone leads people to the wrong one:

| You want | Use | Engine | External dependency |
| --- | --- | --- | --- |
| The default CI path | `--ci` | **Electron** (Chromium) | Electron (auto-fetched via `npx`) — **no Playwright** |
| Isolated CI instance, own ephemeral port | `--private --app` | **Electron** (Chromium) | Electron (as above) |
| A lighter single-engine run | `--headless` | **Playwright** Chromium (Chromium only) | the `playwright` package (`npm i playwright && npx playwright install`) |

Neither engine is bundled in the npm package, so *something* is downloaded either way — the choice
is **Electron vs. Playwright**, not "deps vs. no deps". Both are Chromium: `--headless` does
not give you Firefox or WebKit (see Option 3). For a straight
Chromium CI lane, `--ci` (Electron) needs no separate `playwright` install. `--private` is an
*isolation* modifier — it pairs with either engine (`--private --app` = Electron, `--private
--headless` = Playwright).

### Option 1: CI mode (recommended)

```bash
xvfb-run --auto-servernum bunx haltija@latest --ci &
```

This is the simplest and most realistic option. The `--ci` flag:
- Launches the full Electron app (same browser engine your users run)
- Sets `ELECTRON_DISABLE_SANDBOX=1` (required in containers)
- Waits for server + browser to be ready
- Fails with clear error if startup fails

### Option 2: Electron app without wait

```bash
xvfb-run --auto-servernum bunx haltija@latest --app &
```

Same as `--ci` but doesn't wait for ready state. You'll need to poll `/status` yourself.

### Option 3: Playwright headless (Chromium)

```bash
npm install playwright && npx playwright install chromium   # required — not bundled
bunx haltija@latest --headless &
```

Uses **Playwright's** Chromium instead of Electron, so it needs the `playwright` package installed
(the command above; without it, `--headless` exits with a "Playwright not installed" error that
points you back to `--ci`). Choose this when you want a lighter run than Electron. For a plain
Chromium lane with no extra install, prefer Option 1 (`--ci`).

**`--headless` is Chromium only; it has no engine flag.** Earlier versions of this page said to pick
it for Firefox/WebKit coverage, which it has never provided. For those engines, launch Playwright
yourself: host-side tests reach the page through `playwrightBridge`
([TEST-IN-BROWSER.md](TEST-IN-BROWSER.md)), and no haltija server is involved.

### Option 4: Server-only mode (lighter weight)

If you're testing a web app and don't need the Electron shell:

```bash
bunx haltija@latest --server --headless &
```

This starts:
- The Haltija REST API server on port 8700
- A headless Chromium browser with the widget auto-injected

### Option 5: From source (for Haltija development)

```bash
bun install && bun run build
cd apps/desktop && npm install --omit=dev
xvfb-run --auto-servernum npx electron . &
```

## Waiting for Ready State

Don't use `sleep`, and **don't gate on "the server answered"** — that is the single most common
way a lane fails confusingly. A haltija server can be up with **zero connected tabs**: `/status`
returns 200, your lane decides haltija is available and skips starting its own browser, and then
`navigate` fails with "no browser reachable" — or worse, times out somewhere that looks like your
code's fault. *Server up ≠ drivable.*

Use the built-in preflight, which exits non-zero on exactly that case:

```bash
# Wait until the target is actually drivable (not merely alive)
for i in $(seq 1 30); do
  if hj doctor >/dev/null 2>&1; then break; fi
  sleep 1
done

hj doctor   # print the verdict; exits 1 if it's not drivable or the target is ambiguous
```

`hj doctor` checks, in the order they bite: server reachable → a tab is actually connected → the
target isn't ambiguous (your cwd matches, or you chose explicitly) → tabs aren't all hidden →
versions aligned. Add `--json` for machine-readable output.

Checking by hand instead? Gate on the **`ready`** field, not on the HTTP status:

```bash
curl -sf http://localhost:8700/status | jq -e '.ready'   # true only when a tab is connected
```

And for a lane, add **`--strict`** (or `HALTIJA_STRICT=1`) to your `hj` calls so advisory warnings —
cross-project targeting, a hidden tab returning stale results — become non-zero exits instead of
stderr noise your script ignores:

```bash
hj --strict navigate "$URL"
```

Best of all, don't share state at all: `haltija --private --app` (or `--private --headless`) gives
the lane its own isolated server and browser on an ephemeral port, which nothing else can adopt and
which tears down with the run.

## The hj CLI

The `hj` command is installed to `~/.local/bin` when Haltija starts. Add it to PATH:

```bash
export PATH="$HOME/.local/bin:$PATH"
```

Then use it:

```bash
hj status              # Check connection
hj tree                # See page structure
hj click "#submit"     # Click element
hj type "#email" user@example.com
hj test-run tests/login.json
```

Run `hj --help` for all commands.

## Writing Tests

Tests are JSON files with steps:

```json
{
  "version": 1,
  "name": "Login flow",
  "url": "http://localhost:3000/login",
  "steps": [
    {"action": "type", "selector": "#email", "text": "user@example.com"},
    {"action": "type", "selector": "#password", "text": "secret123"},
    {"action": "click", "selector": "button[type=submit]"},
    {"action": "wait", "selector": ".dashboard"},
    {"action": "assert", "assertion": {"type": "url", "pattern": "/dashboard"}}
  ]
}
```

### Test step actions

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

**A `wait` must be given something to wait for** — `duration`, `selector` (or `forElement`),
`forWindow`, or `url`. A `wait` carrying none of them used to be reported as a PASSING step,
so a guard that had never waited for anything looked green and every assertion after it raced
the page. It is now an error, and `hj test validate` catches it without running the suite.

### Text Selectors

All selectors support custom pseudo-selectors for finding elements by visible text:

```json
{"action": "click", "selector": "button:text(sign in)"}
{"action": "click", "selector": "a:text(forgot password)"}
{"action": "wait", "selector": "h1:text-is(Dashboard)"}
```

| Syntax | Behavior |
|--------|----------|
| `:text(str)` | Contains `str` (case-insensitive) |
| `:text-is(str)` | Exact text match (case-insensitive) |
| `:has-text(str)` | Alias for `:text()` |
| `:text(/regex/)` | Regex match (case-sensitive) |
| `:text(/regex/i)` | Regex match (case-insensitive) |

### Assertions

```json
{"type": "exists", "selector": ".modal"}
{"type": "not-exists", "selector": ".error"}
{"type": "text", "selector": "h1", "text": "Welcome"}
{"type": "url", "pattern": "/dashboard"}
{"type": "visible", "selector": "#content"}
```

### Step Metadata

Add context to improve failure messages:

```json
{
  "action": "click",
  "selector": "#checkout",
  "description": "Click checkout button",
  "purpose": "Button may be disabled if cart is empty"
}
```

## Running Tests

### Single test
```bash
hj test-run tests/login.json
```

### Multiple tests
```bash
hj test-suite tests/
```

### With output formats
```bash
hj test-run tests/login.json                # JSON (default)
hj test-run tests/login.json --format human # Human-readable
hj test-run tests/login.json --format github # GitHub Actions annotations
```

## Handling Flaky Tests

Use the patience model for CI environments with variable timing:

```json
{
  "test": {...},
  "patience": 5,
  "patienceStreak": 3,
  "timeout": 8000
}
```

- `patience: 5` — allow up to 5 step failures before bailing
- `patienceStreak: 3` — 3 consecutive failures bails immediately
- `timeout: 8000` — per-step timeout in ms

## Debugging Failures

### Capture state on failure
```yaml
- name: Debug info
  if: failure()
  run: |
    export PATH="$HOME/.local/bin:$PATH"
    hj screenshot > failure-screenshot.json
    hj console > console-logs.json
    hj snapshot > failure-state.json

- uses: actions/upload-artifact@v4
  if: failure()
  with:
    name: debug
    path: "*.json"
```

### Check what's on the page
```bash
hj tree                    # DOM structure
hj console                 # Browser console
hj screenshot              # Visual capture
```

## Platform Notes

### Containers, VMs and other machines

Without a token, haltija refuses every connection that doesn't come from its own machine (since
1.13.0). When haltija and the browser or test runner share a container, nothing changes. When
they don't, for example haltija in a container with the runner on the host connecting through a
published port, the connection arrives from a bridge address and gets a 403. Start the server with
`--token <secret>` (or `HALTIJA_TOKEN`), and give clients the same value (`HALTIJA_TOKEN` for `hj`
and `haltija/test`). The server's stderr names each refused address once.

### Linux (GitHub Actions)

Requires xvfb and Electron dependencies. In container environments:

```yaml
env:
  ELECTRON_DISABLE_SANDBOX: 1
run: |
  sudo apt-get install -y xvfb libnss3 libatk1.0-0 ...
  xvfb-run --auto-servernum bunx haltija@latest &
```

### macOS

No xvfb needed:

```bash
bunx haltija@latest &
```

### Windows

Coming soon. For now, use WSL2 with the Linux instructions.

## Complete CI Example with Firebase Emulators

For apps that need emulators or other backend services:

```yaml
name: E2E Tests
on: [push]

jobs:
  e2e:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: oven-sh/setup-bun@v2
      - uses: actions/setup-node@v4
        with:
          node-version: 20

      - name: Install dependencies
        run: |
          npm ci
          sudo apt-get update
          sudo apt-get install -y xvfb jq libnss3 libatk1.0-0 libatk-bridge2.0-0 \
            libcups2 libdrm2 libxkbcommon0 libxcomposite1 libxdamage1 \
            libxfixes3 libxrandr2 libgbm1 libpango-1.0-0 libcairo2 libasound2t64

      - name: Run tests with emulators
        env:
          ELECTRON_DISABLE_SANDBOX: 1
        run: |
          firebase emulators:exec --project='my-project' --only functions,firestore,auth,hosting '
            export PATH="$HOME/.local/bin:$PATH"
            
            # Start Haltija
            xvfb-run --auto-servernum --server-args="-screen 0 1280x720x24" \
              bunx haltija@latest &
            
            # Wait for ready
            for i in $(seq 1 30); do
              if curl -sf http://localhost:8700/status > /dev/null 2>&1; then
                echo "Haltija ready"
                break
              fi
              sleep 1
            done
            
            # Run tests
            hj navigate http://127.0.0.1:5050
            hj test-run tests/app-tests.json
          '
```

## Shell Script Helpers

For complex test suites, create helper functions:

```bash
#!/bin/bash
# lib.sh

export PATH="$HOME/.local/bin:$PATH"

wait_for_haltija() {
  for i in $(seq 1 30); do
    if curl -sf http://localhost:8700/status | jq -e '.serverVersion' > /dev/null 2>&1; then
      return 0
    fi
    sleep 1
  done
  echo "Haltija failed to start"
  return 1
}

wait_for_element() {
  local selector="$1"
  local timeout="${2:-10}"
  hj wait "$selector" --timeout "${timeout}000"
}

assert_url_contains() {
  local pattern="$1"
  local url=$(hj location | jq -r '.url')
  if [[ "$url" == *"$pattern"* ]]; then
    return 0
  else
    echo "URL '$url' does not contain '$pattern'"
    return 1
  fi
}
```

## Tips

- **Don't use `sleep`** — use wait loops that check for actual readiness
- **Add `jq` to dependencies** — essential for parsing JSON responses in scripts
- **Export PATH** — `hj` is installed to `~/.local/bin`
- **Use `ELECTRON_DISABLE_SANDBOX`** — required in most container environments
- **Start simple** — one test, few steps, then expand
- **Use `purpose`** on steps that might fail — explains intent on failure
- **Navigate explicitly** — don't rely on default page state
- **Upload artifacts** — screenshots and snapshots are invaluable for debugging

## Troubleshooting

### "hj: command not found"

Add `~/.local/bin` to PATH:
```bash
export PATH="$HOME/.local/bin:$PATH"
```

### Electron sandbox errors

Set the environment variable:
```yaml
env:
  ELECTRON_DISABLE_SANDBOX: 1
```

### No browser connected

Make sure you're waiting for the browser connection, not just the server:
```bash
WINDOWS=$(curl -sf http://localhost:8700/windows | jq '.windows | length')
```

### Tests timing out

Increase step timeout or use the patience model:
```json
{"timeout": 10000}
```

Or in the test config:
```json
{"patience": 5, "timeout": 8000}
```

## REST API

For direct HTTP integration (scripts, other languages), see [REST-API.md](REST-API.md).

## Examples

See test files in the Haltija repo:
- [`tests/playground.json`](https://github.com/anthropics/haltija/blob/main/tests/playground.json)
- [`tests/homepage.json`](https://github.com/anthropics/haltija/blob/main/tests/homepage.json)
- [`.github/workflows/test-qa.yml`](https://github.com/anthropics/haltija/blob/main/.github/workflows/test-qa.yml)
