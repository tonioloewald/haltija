# Changelog

## Unreleased

### Fixed

- **`hj select` and `hj events stats` do what the help says** (virta #6249). `hj select`,
  `hj select status` and `hj select-status` answered "Unknown command", and `hj events stats` was
  quietly fuzzy-matched to plain `hj events`, a different endpoint, with nothing said. Both were
  advertised by `hj help` and the quick start (`/docs`).
  - The quick start now asks the CLI's own command list which commands exist, so it names only
    ones that work: an endpoint with no CLI form shows its REST path, and deprecated endpoints are
    left to the full reference (`hj api`). A test runs every command the quick start and `hj help`
    name through the CLI's resolver.
  - A bare noun with a flag after it (`hj mutations --json`, `hj video --json`) answered "Unknown
    command" while the same noun alone worked; it now takes the same default.

## 1.14.0-beta.1 (2026-12-27)

### Changed — breaking for MCP clients

- **The MCP server has two tools, `search` and `run`, instead of one per endpoint** (virta #4229).
  Every tool definition sits in the model's context on every turn, and 67 of them spent that
  before the agent did anything. `search` finds endpoints, test-step actions and assertion types
  and answers with the `run` arguments for each; `run` takes `code` (JavaScript in the page),
  `steps` (a test-step script) or `endpoint` with `args` (any endpoint). Images come back as MCP
  images: `/screenshot` and `/map` are asked for one inline instead of a file path a client with
  no file access can't open. Agents with a shell are unaffected: `hj` and the skill are unchanged.

  **Calling an old tool name returns the `run` call that replaces it**, with your arguments carried
  over, instead of running it. Each old tool `<name>` maps to `run {"endpoint": "/<name>", "args":
  {...}}` with `_` read as `/` (`events_watch` → `/events/watch`); `eval` is `run {"code": ...}`;
  `click`, `type`, `key`, `drag`, `wait`, `navigate` and `tabs_open` / `tabs_close` / `tabs_focus`
  also work as steps. The old names: `session_attach`, `session_read`, `session_write`, `session_detach`, `tree`, `query`, `inspect`, `inspectAll`, `find`, `form`, `click`, `type`, `key`, `drag`, `highlight`, `unhighlight`, `scroll`, `wait`, `navigate`, `refresh`, `location`, `mutations_watch`, `mutations_unwatch`, `mutations_status`, `network`, `network_watch`, `network_unwatch`, `network_stats`, `events_watch`, `events_unwatch`, `events`, `events_stats`, `console`, `eval`, `fetch`, `call`, `screenshot`, `select`, `select_start`, `select_cancel`, `select_status`, `select_result`, `select_clear`, `windows`, `map`, `tabs_open`, `tabs_close`, `tabs_focus`, `recording`, `recording_start`, `recording_stop`, `recording_generate`, `recordings`, `test_run`, `test_suite`, `test_validate`, `snapshot`, `video_start`, `video_stop`, `video_status`, `dialog_configure`, `dialog_history`, `status`, `stats`, `version`, `docs`, `api`.

## 1.13.4 (2026-12-27)

### Fixed

- **An unknown assertion type fails instead of passing** (virta #5866). The runner had no case
  for a type it didn't know, so the step passed: `attribute`, documented as an assertion type,
  never checked anything, and a typo (`exsits`) passed `hj test validate` and the run. Both now
  fail and name the valid types. `attribute` is implemented (`selector`, `name`, optional
  `value`), and the five types that worked but were undocumented (`not-exists`, `title`,
  `console-contains`, `console-empty`, `eval`) are now listed.

## 1.13.3 (2026-12-23)

### Added

- **The selection bar has a 📋 Copy button.** It puts the selection's text (with `ref` ids) and
  a schematic of the viewport with the selection outlined on the clipboard as one item, and then
  says whether the copy worked. Before this, Send reached only an agent tab in the desktop app,
  and most agents run somewhere else.

### Fixed

- **Request bodies are checked item by item, however long a list is** (virta #5841). tosijs-schema
  sampled lists of 194 or more items through 1.15, so one wrong-typed entry in a long
  `excludePatterns`, `tags` or `categories` list was accepted. Upgraded to 1.16.0, which checks
  every item, and `validateInput` asks for that explicitly.
- **A project server's `/llms.txt` gives its own ports** (virta #4145). The embedding section,
  loader included, was generated with the shared channel's 8700/8701, so an agent reading it
  from a `--port`/`--name` server embedded a loader that sent https pages to another project's
  server. A project server already gets its own HTTPS port (ephemeral, or `--https-port`), since
  1.13.0; now its docs say so. The startup hint pointed at `/docs` for the loader, which has
  none; it now points at `/llms.txt`.
- **`hj type` into a number input keeps the whole number** (virta #4561). Typing `11.25` left
  `25`: each character was appended to the input's `value`, and a number input's value reads
  empty while its text is not yet a number (`11.`, `-`), so everything before was lost. The text
  being typed is now kept for the length of the type, as the browser keeps it for a keyboard.
  Typo corrections in the humanlike mode had the same fault.

### Changed

- Dependency updates: tosijs-schema 1.16.0, the MCP SDK 1.32.3 (and, within range, its
  cross-spawn and hono, clearing four advisories that could not reach haltija), CodeMirror,
  Playwright 1.66.1, and Electron 43.10.1 for the desktop app.

## 1.13.2 (2026-11-10)

### Added

- **The MCP server says when it has fallen behind the haltija server** (virta #3383). Setup pins
  the MCP entry to a version, so after an upgrade its tool list can lag the server. On the first
  call against a server a minor or more away, the result carries a note with the setup command
  to re-run. Patch drift is normal and stays quiet, as in `hj`.
- **`hj dialog-configure --prompt-answer <text>`** auto-fills prompts. `--prompt <text>` still
  answers, but now says so on stderr, because a mistyped mode (`--prompt dismis`) silently became
  the page's answer.
- **The build prints each bundle's gzip size and its change since the last release**
  (`dist-sizes.json`, recorded from the v1.13.1 build; virta #1076). Re-record it with
  `bun run sizes:record` at each tag.

### Fixed

- **`click` reaches controls built on pointer events** (virta #3382). The realistic click sent
  mouse events only, so a control listening for `pointerdown`/`pointerup` (as many widget
  libraries do) saw nothing while the click reported success. Each pointer event now precedes its
  mouse twin, as in a browser, and a cancelled `pointerdown` suppresses the compatibility
  `mousedown`/`mouseup` but not `click`. This applies to `hj click`, `POST /click` and the `click`
  and `check` steps.
- **Stopping the server that holds a port you asked for no longer crashes on a slow teardown**
  (virta #3122). A `/status` that timed out was taken to mean the server had gone, and the bind
  that followed was not retried, so a peer still shutting down crashed startup. A timeout now
  keeps waiting, and the bind retries briefly. This path now has a spawned test: a strict
  `--port`, and an explicit HTTPS port over TLS (#1079), each stop a haltija holder, and a holder
  that is not haltija is left alone. `HALTIJA_NO_LEGACY_SWEEP=1` (new) turns off only the
  startup sweep for pre-1.4.0 servers, so that test can run without probing 8700/8701.
- **A refusal whose socket had already closed is no longer logged as a container misconfiguration.**
  The #815 gate refuses a request with no readable address (the socket is gone), and its log line
  used to give the other-machine `--token` advice, which a local widget's reconnect storm could
  trigger. It now says only what is known.
- **`hj where` names the right remedy when a server refuses this shell for being on another
  machine** (virta #3382). A container or VM reaching haltija through a forwarded port gets the #815
  403; `hj where` used to answer "export HALTIJA_TOKEN", which cannot help until the server itself
  is restarted with `--token`. It now says so.
- **The desktop app shows its layered (Liquid Glass) icon on macOS 26** (virta #3740).
  `CFBundleIconName` said `AppIcon`, but actool names the icon after the `.icon` bundle
  (`haltija`), so macOS fell back to the static `icon.icns`. A test now checks the two names agree.

### Changed

- **`/navigate`, `/refresh` and the `navigate` step share one rule for "did the page come back"**
  (virta #3384). They had two copies that differed: `/navigate` did not resolve a relative URL
  against the page it left, the step sent the widget an unclamped wait, and their messages
  disagreed. A step that times out waiting now says which (no widget came back, or a different tab
  appeared).
- **The launcher and the desktop renderer take their port defaults from `src/ports.ts`** through
  compiled twins (`bin/ports.mjs`, `apps/desktop/renderer/ports.js`), and a test fails if either
  declares its own again. A new test also fails if a shipped entry point imports a package that
  installing haltija does not provide.
- **Dependencies:** minor and patch updates in every tree, including Playwright 1.57 → 1.65 and
  tosijs-schema 1.9 → 1.14 (no generated output changed). CI's actions moved to their Node 24
  releases, pinned by SHA.
- **The loader-snippet LAN control measures both layers.** Chromium 158 now lets an https page's
  `ws://` reach a LAN address (Chromium 143 threw a SecurityError); haltija's #815 gate is what
  refuses it there. Firefox 159 and WebKit 27.2 still block it in the browser. The control now
  asserts each engine's answer and that the channel never opens from a LAN page, and a runner with
  no LAN address fails the control instead of skipping it.

## 1.13.1 (2026-11-01)

### Changed

- **Page text is neutralized by floorplan's own `neutralizeProvenance`** (tosijs-floorplan 0.7.0,
  virta #3387), replacing haltija's hand copy of that policy. Output is identical.
- **Schematics use tosijs-floorplan 0.6.0** (virta #3388). Floorplan now draws haltija's ref pill
  itself (`refStyle: 'pill'`), so haltija's own pill plugin is gone; the picture is unchanged.
- **A schematic can carry floorplan's `note`**, which says what the drawing can't be trusted to say:
  nothing could be drawn for the region, or (on the tosi-agent tier) no record carries affordance
  evidence. haltija now tells floorplan that its DOM map checked every element (`introspected`), so
  a page with no controls is reported as having none rather than as a blind spot.

### Fixed

- **MCP tools now tell the agent their argument types.** Every optional argument is typed
  `["string", "null"]` in the API schema, and the MCP server's converter matched none of those, so
  `click`'s `selector`, `ref`, `text` and every other optional field reached the agent untyped.
- **The "SCHEMATIC" banner is no longer cut off on narrow viewports** (virta #3381). The geometric
  frame was sized to the page content alone; it is now at least as wide as the banner, as the
  stacked layout's always was.

### Security

- **The bundled MCP server (`dist/mcp.js`) carried two vulnerable libraries.** Affected: haltija
  **1.13.0-beta.4 to 1.13.0**, the releases that ship that bundle. `fast-uri` 3.1.8 (via the MCP
  SDK's `ajv`; GHSA-333x-w4r6-6crp, GHSA-w74x-v6f9-j3xg, GHSA-wjr9-j795-jxcr, GHSA-xhq7-xmqj-769h)
  is now 3.1.9, and `zod` 3.25.76 (GHSA-mrhx-c7xc-m3w5, memory exhaustion on oversized
  collections; no 3.x fix) is now 4.6.7. The MCP server's only caller is the local MCP client over
  stdio, so neither was reachable from the network.
- **Development installs only, nothing shipped:** the desktop app's `electron` 43.8.6
  (GHSA-jr5w-w6x2-84p9, compromised eMudhra intermediate certificates), its `undici` 7.30.1
  (GHSA-xjj6-f33q-929c), and `body-parser` 2.4.0 (GHSA-27r3-jxmh-p828, via the MCP SDK's express,
  which the bundle does not include). Lockfile updates; no other dependency moved.

## 1.13.0 (2026-10-18)

The 1.13 betas, released. Read **Security** and **Upgrading from 1.12** before moving off 1.12.x.
The beta sections below have the detail and the reasoning; this section is the list. The changes
made after beta.5 are at the end.

### Security

- **Through 1.12.9, anything on your network could drive your browser.** The server listens on
  every interface and, without `--token`, answered any machine, `/eval` included. Affected: every
  release through **1.12.9** (the previous `latest`) and **1.13.0-beta.1 to beta.4**. In 1.13.0 a
  connection from another machine is refused (403) unless the server has a token (virta #815,
  GitHub #44; first shipped in beta.5). If you stay on 1.12.x, start the server with `--token
  <secret>` on any network you don't trust.
- **Pages on this machine can still call the API, and that is by design.** beta.1 listed this as a
  known issue with "an origin gate planned before 1.13.0". That gate is not coming: the widget is
  injected into arbitrary pages, so the REST surface must answer any origin, and an origin check
  would break exactly the pages haltija exists for. `--token` closes it, as it closes a tunnel or
  reverse proxy running on this machine (which connects from localhost). The README's Security
  section says what is and isn't covered.

### Upgrading from 1.12

Each of these changes something that worked before. Before → after:

- **Other machines need a token.** Phones, headsets, other computers, and browsers in a container,
  VM or WSL2 that reach haltija through a forwarded port: they connected freely, and now get a 403
  until the server has `--token <secret>` and the client sends it (beta.5).
- **Both transports by default.** `DEV_CHANNEL_MODE` was `http`; it is `both`, so HTTPS 8701 comes
  up too. `--http` opts out, and says what that costs other projects (beta.1).
- **The certificate lives in `~/.haltija/certs`.** It was per-install; an existing one is copied
  forward, so trust you already granted survives (beta.1).
- **The desktop app's internal server moved from 8701 to 8710.** `HALTIJA_PORT=8701 hj tree`
  (inspecting the app's own UI) is now `HALTIJA_PORT=8710 hj tree` (beta.1).
- **Only the server on 8700 takes HTTPS 8701.** A `--port` / `--name` server's HTTPS is now
  ephemeral, shown in its banner and `/status`, unless you pass `--https-port` (beta.1).
- **`server` from `haltija/server` is the HTTP listener**, and `server`, `httpServer` and
  `httpsServer` are typed `ListeningServer` (`port`, `hostname`, `url`, `stop()`) instead of
  Bun's server type. Code that used other Bun server methods on them needs a cast (beta.1).
- **Navigate and refresh wait for the page's widget.** They returned at once; now they block until
  the widget reconnects, up to `--timeout` (default 10 s). A page that doesn't load the widget
  itself (a bookmarklet tab) waits that long every time: pass `--no-wait` there. `navigate()` and
  `refresh()` in `DevChannelClient` / `haltija/test` now return `{ reconnected, warning? }` (beta.2).
- **The widget writes `window.name` while navigating**, and restores the page's own value after.
  An app that keeps state in `window.name` can see the marker briefly (beta.2).
- **`press` acts at the focused element.** In `haltija/test` and `DevChannelClient.press` it was one
  `keydown` at `body`; now it is the full key sequence at the focused element, like `hj key`
  (beta.4).
- **Schematics are drawn by tosijs-floorplan.** Same response fields; the picture looks different
  (beta.5).

### Fixed after beta.5

From the 1.13.0 release review (`reviews/1.13.0-*.md`):

- **A refused connection from another machine is now logged on the server**, once per address, with
  the `--token` remedy. A browser cannot read why a WebSocket handshake failed, so a widget in a
  container or VM retried forever while the server said nothing.
- **`DevChannelClient` and `haltija/test` send `HALTIJA_TOKEN`.** `hj` and the MCP bridge always
  did; these two never did, so a test suite could not reach a `--token` server at all, which since
  beta.5 is the setup for any runner on another machine.
- **`haltija --token=<secret>` sets a token.** The launcher read only `--token <secret>`, so the `=`
  form, like a misspelled flag, started a server with no token and no complaint. `--flag=value` now
  works for every launcher flag that takes a value, an unknown flag is reported, and the banner has
  an `AUTH:` line saying whether a token is in force.
- **`/drag`, `hj drag` and the `drag` step move pointer-driven controls.** They sent bare mouse
  events (some of them `CustomEvent`s with no coordinates), so a slider, resize handle or orbit
  camera that listens for pointer events didn't move while the drag reported success. They now use
  the same pointer-and-mouse sequence as `dragFrom`, with `buttons` set while pressed.
- **MCP setup replaces a stale entry.** Before 1.13 setup wrote `node …/apps/mcp/build/index.js`,
  which no longer exists. `--check` reported such an entry as configured, and re-running setup said
  "already configured". Both now call it stale, and setup rewrites it. The help named
  `npx haltija-mcp-setup`, a package that does not exist; it is `npx -p haltija haltija-mcp-setup`.
- **The `test:integration` lane runs its tests.** It needed a server it was never given, so every
  1.13 beta attested "0 pass, 11 skip" as a pass. It now starts its own private headless instance,
  and a lane that only skipped fails.
- Docs: the README no longer shows a demo image that doesn't exist, and links the API reference and
  the browser-test guide (`docs/TEST-IN-BROWSER.md`).

## 1.13.0-beta.5 (2026-10-18)

### Changed

- **Schematics are drawn by tosijs-floorplan** (virta #873). `hj map --image`, `hj screenshot
  --schematic` and the no-capture fallback used haltija's own ~600-line renderer. haltija now emits
  floorplan's record format and floorplan draws it, so haltija and tosijs share one renderer and one
  affordance grammar. The response is unchanged: same fields, same `legend`, and refs still drawn as
  dark pills. What looks different: captions show content instead of tag names (`Place order`, not
  `@18 button Place order`), long text wraps to the box, checkboxes and radios are drawn as
  geometry, an editable region wears a `↔` badge, and findings are short coloured bars on the left
  edge (`contrast 1.1:1`, `target 16x16`) with the full text in the legend. A map with no geometry,
  or `layout: 'structural'`, is still drawn as stacked boxes by haltija, since floorplan draws only
  what has bounds. The widget is about 3 KB larger gzipped.
- **Page text can no longer pose as a binding** (virta #816). In the record format, `text ⟷ path`
  means "two-way bound to path", and haltija copied page text into its map verbatim, so a page
  could make its own text read as a writable binding. The `⟷` and `⟵` arrows in page text, labels,
  values and placeholders now become `<->` and `<-` as the map is built. Link destinations are kept
  verbatim.
- **Without `--token`, haltija refuses connections from other machines** (virta #815, GitHub #44).
  The server listens on every interface, and anything on your network could drive your browser,
  `/eval` included, unless you had thought to pass `--token`. Now a request or socket whose peer
  address is not loopback gets a 403 that says to restart with `--token`. Same-machine use is
  unchanged. To keep using haltija from another device (a phone, a headset, a second computer), start
  it with `--token <secret>` and send the token as before. The check uses the connection's address,
  never a header the caller writes.
  - What it does not change, now said plainly in the README: a page you visit on this machine can
    still call the API (the widget's whole job), and a tunnel or reverse proxy on this machine
    connects from localhost, so it counts as local. Use `--token` for either.

## 1.13.0-beta.4 (2026-10-17)

### Added

- **Dialogs can be let through to a person: `hj dialog-configure --alert show`** (virta #3274).
  `show` is a new policy value for `alert`, `confirm` and `prompt` (also `POST /dialog/configure
  {"alert":"show"}`). The dialog reaches the person at the page, and it is still recorded and
  reported with their answer (`shown: true` in `/dialog/history`). It is opt-in: interception stays
  the default, because a native modal blocks the page and an agent driving it cannot see or answer
  one. The policy lives in the tab and resets on reload.
  - `hj dialog-configure` and `hj dialog-history` are now real commands. Both endpoints declared
    those CLI names, but neither was ever invokable.
  - An unknown policy value is refused with the valid ones named. It used to answer success and
    change nothing; for `prompt`, every prompt then returned `undefined`.
  - The documented response shapes of both endpoints are corrected to `{ success, data: … }`.

### Fixed

- **An intercepted `alert`, `confirm` or `prompt` now says so on the page's console** (virta #3274).
  The dev channel answers native dialogs so an agent driving the page is never blocked, but a person
  using the same page saw `alert()` do nothing, with no hint why. Each intercepted dialog now logs
  one `[haltija] intercepted …` line naming what it answered and how to show dialogs instead. The line
  goes to the real console only; it is not captured as page output in `/console`. Interception
  itself is unchanged.

- **`press` in `haltija/test` (and `DevChannelClient.press`) is a real key sequence at the focused
  element** (virta #3121). It goes through `/key`, like `hj key`: the modifier keys go down, then
  keydown → … → keyup for the key, then the modifiers come up. It used to be one `keydown` dispatched
  at `body`, so a handler on a focused input, or one listening for `keyup`, never fired. A test that
  relied on the event's target being `body` will now see the focused element instead.

- **With nothing focused, `hj doctor` judges the tab commands actually reach** (virta #3123). It
  picked the first visible tab, where the server picks the most recently seen active one, so its
  `observability:` line could describe a tab no command goes to. `/status` now reports
  `targetWindowId` (the server's own answer) and doctor reads it; against an older server it falls
  back as before.

- **`clickAt` and `dragFrom` refuse the shared default 8700 like `click` does** (virta #3120). They
  act through `eval`, which `haltija/test` leaves open on the shared port so reads keep working, so
  with no `HALTIJA_PORT` / `HALTIJA_URL` they dispatched pointer events into whatever tab was focused
  there, possibly another project's. `read` and `hj.eval` are unchanged; `HALTIJA_TEST_ALLOW_SHARED=1`
  still opts in.

- **`hj test validate <file>` works** (GitHub #55). It returned HTTP 500 ("undefined is not an
  object (evaluating 'test.steps.length')") for every file, because the CLI sends `{ test }` as the
  schema documents and the server read only a bare test. Both shapes are accepted now; a body with
  no `steps` array is a 400 that says so. The documented response shape is corrected to what the
  endpoint returns: `{ valid, issues, stepCount }`.

- **The MCP server works from npm** (GitHub #46, #47). `haltija --setup-mcp` (Claude Desktop) and
  `haltija-mcp-setup` (Claude Code) both exited 1 for every npm user: they looked for
  `apps/mcp/build/index.js`, which the package never contained. Even if it had been shipped, that
  file imported an SDK npm never installs for a nested package. The server now ships as
  `dist/mcp.js` (bin `haltija-mcp`), one bundle with its dependencies inlined, about 170 KB gzipped,
  and adds no dependencies to an install.
  - Both setup commands write a command that starts it. When the package runs from an npx/bunx
    cache, they write a version-pinned `npx -p haltija@<version> haltija-mcp` instead of a path the
    cache will delete.
  - The server sends `HALTIJA_TOKEN`, so it works against a server started with `--token`, and it
    reports haltija's version instead of `0.1.0`.
  - It compiles again: `tsc` failed with TS2589 on handler types inferred from a runtime-built shape.
    In-range updates cleared ten advisories (1 critical, 3 high).
  - Tested the way a user gets it: a new test packs the tarball, extracts it with no `node_modules`
    above it, runs each setup command, and calls a tool through the written config against a live,
    token-protected server.

- **The test runner's `wait` with `forWindow: true` no longer stops at an iframe, and returns as
  soon as the window appears** (virta #2468). It accepted any new window, including a frame
  injecting its own widget, and then slept a fixed 300 ms. A window registers on its `connected`
  message, so it already takes commands at that point. The step now waits for a new tab or popup.

- **The desktop app says when it ignores your `DEV_CHANNEL_MODE`** (virta #1078). Its public
  server always serves both transports, because it serves other projects' pages too. That is
  unchanged, but an explicit `http` or `https` used to be dropped without a word. It now prints one
  line naming what was ignored and why.

## 1.13.0-beta.3 (2026-10-08)

### Added

- **`hj doctor` prints an `observability:` line whenever a tab is connected** (#821, GitHub #50). It
  says whether the tab that commands go to is visible and painting and, for widgets 1.12.6 or
  newer, how long ago it last drew a frame. When
  it isn't, the line says what that invalidates: geometry, screenshots and anything rAF-driven. A
  backgrounded tab still answers, just wrongly, so this matters even when nothing fails. Also in
  `--json` as `observability`.

- **`hj map` reads tosijs's shipped agent-surface contract** (#787, GitHub #16). It reads
  `describe().version`, `exposure` and `writable` instead of inferring them, and was verified
  against real tosijs 1.10.6.
  - A read-only surface (a manifest without `write: true`) is reported as read-only. The map used
    to tell agents to call `write()`, which the surface refuses.
  - The callable actions are listed.
  - An empty `'closed'` surface, the tosijs default, comes with a hint on how the app's author
    enables it.
  - A surface version haltija doesn't read produces a warning.
  - The tier is no longer marked experimental, in the skill or in the `/map` API description.

- **`playwrightBridge(page)`** in `haltija/test`: runs `testInBrowser` probes in Firefox and WebKit
  through a Playwright page you launch (virta #3088). Tested in all three engines. New
  `docs/TEST-IN-BROWSER.md` covers it, the bridge contract, and which engine each route reaches.

### Fixed

- **A bridge that wraps its `eval` reply is now named as the problem** (virta #2415).
  `BrowserBridge.eval` was typed `Promise<any>` with no stated contract, and a bridge returning
  `{ success: true, value }` made every `read()` fail with a bare "probe threw" although the probe
  had run. The return shape is now typed and documented, and the error says the bridge returned no
  `{ ok }` envelope and lists the keys it did return.

  - Type change: `BrowserBridge.eval` now resolves to `unknown` rather than `any`. Bridges you
    wrote still compile. Code that calls `.eval()` on a `BrowserBridge`-typed value and reads a
    property off the result needs a cast.

- **`haltija --server` no longer leaves its server running when the launcher is stopped.** The
  server is a child process, and nothing passed a signal on, so a process manager (or a closed
  terminal) that stopped the launcher left the server alive and holding its ports. SIGTERM, SIGINT
  and SIGHUP now stop both.

- **The docs no longer say `--headless` gives Firefox/WebKit coverage.** It launches Chromium and
  has no engine flag. `--help`, the CI guide, the skill and `/llms.txt` all said to pick it for
  multi-engine coverage.

- **`hj doctor` checks visibility on the tab commands actually go to**, not across all tabs. A
  hidden target used to pass with a note as long as some other tab was visible, while every
  command went to the hidden one. For a project with declared origins that is the tab its
  commands are pinned to, whichever tab has focus.

- **Freeing a busy HTTPS port is now deliberate.** It used to probe the HTTPS port with plain HTTP,
  which always failed, so the holder was refused as "a server we could not identify". That was the
  right outcome only by accident, and the message misled (#1079).
  - The HTTPS port is freed only when it was itself explicitly requested (`--https-port` /
    `DEV_CHANNEL_HTTPS_PORT`). Being strict about the HTTP port says nothing about the HTTPS one,
    and stopping a server's HTTPS listener stops its whole process, HTTP included.
  - The holder is identified over TLS and asked to stop, under the same rules as the HTTP port.

## 1.13.0-beta.2 (2026-09-29)

### Changed

- **Navigating or reloading now blocks until the page's widget is back** (see Fixed). This
  applies everywhere: `hj navigate` / `hj refresh`, REST `/navigate` / `/refresh`, the MCP
  bridge, `DevChannelClient` and `haltija/test`, and the test runner's `navigate` step.
  - Usually it takes tens of milliseconds. On a page that doesn't load the widget itself (a
    bookmarklet tab), nothing comes back, so each call waits out `--timeout` (default 10 s, max
    50 s) and then returns with a warning. Pass `--no-wait` (`wait: false`, or `timeout: 0`)
    there.
  - Focus follows the navigated tab, so the next untargeted command reaches the page just
    loaded, unless focus was deliberately changed during the load.
  - `DevChannelClient.navigate()` / `refresh()` (and the `haltija/test` wrappers) now return
    `{ reconnected, warning?, candidateWindowId? }` instead of nothing. `refresh()` with no
    argument is a hard reload, matching the endpoint. It always was one, by accident; see Fixed.
  - **The widget writes to the page's `window.name`** when it navigates, to carry the tab's
    identity across. It writes `haltija-handoff:<id>|<the page's own name>` just before an http(s)
    navigation that loads a new page. The next page's widget restores the page's own value.
    - If the page stays (a 204, a download, a cancelled navigation), the widget restores it once
      the caller's wait is over.
    - If the next page doesn't load the widget, the marker is left there.
    - The next page's own scripts can see the marker until the widget loads and removes it. That
      matters for an app that keeps state in `window.name`.

### Fixed

- **`hj navigate` and `hj refresh` wait for the new page** (#54, reported from a closed-source app). Both replied
  as soon as the navigation started, before the old page had unloaded. A command sent straight
  after was answered by the page being left, failed with "No browser connected" during the
  handover, or was lost and timed out after 5 s. There it showed up as a page that "stopped
  loading", worked around with a 2.5 s pause.
  - They now return once the tab is back from the new page (`data.reconnected: true`).
  - A tab keeps its identity across origins: the widget hands its window id to the next page
    through `window.name`, since the sessionStorage it normally uses is per-origin. The tab is
    therefore recognised by its id, never by guessing which new window it might be. A tab that
    merely appears on the destination origin during a slow load is not mistaken for it.
  - Where `window.name` does not survive, the call returns within about 2 s with
    `reconnected: false`, a `warning`, and the new window as `candidateWindowId`, and never claims
    that window. In the test runner, a `navigate` step fails in this case. How often that happens
    depends on the browser (measured):
    - Chromium, which includes `--headless` and the desktop app's engine, keeps `window.name`
      across origins and sites, including redirects. It is cleared only when the browsing-context
      group changes, which COOP (sent by some OAuth providers) causes.
    - Firefox and WebKit clear it on any cross-origin navigation, including a move to another
      localhost port.
    - In the desktop app a tab's id is stable anyway.
  - The URL is resolved and normalised once, and that URL is both what is loaded and what the
    server waits for. `/docs` used to go to `https:///docs`, and `#x` became a web search in the
    desktop app. A `#hash`-only navigation, which returns at once, was misjudged when written
    differently (`http://localhost:3000#x`, an uppercase host). A bare host (`localhost:3000`)
    still reaches the desktop app raw, so it keeps falling back to http.
  - Warnings are joined to any already attached, rather than replacing them.
  - The test runner's `navigate` step uses the same wait and tab choice. It had failed
    cross-origin navigations and spent a fixed 400 ms per navigation.
- **`DevChannelClient.refresh(false)` was always a hard reload:** it sent `hard` to an endpoint
  that reads `soft`.

## 1.13.0-beta.1 (2026-09-26)

Beta (`npm i haltija@beta`); `latest` stays 1.12.9. Breaking changes are listed first.

### Known issue: any web page can call the REST API (#44)

The REST API answers any origin (`Access-Control-Allow-Origin: *`) and needs no token by default,
so a page you visit can call `/eval` in your connected tabs, or `/shutdown`, and read the results.
This predates 1.13. What 1.13 changes: with HTTPS on by default, https pages in **Safari** can now
reach it once the certificate is trusted, where mixed-content blocking used to stop them. Until an
origin gate lands (planned before 1.13.0), start the server with `--token <secret>` (or set
`HALTIJA_TOKEN`) on any machine where that matters, and don't leave a server running you aren't
using.

### Changed (breaking)

- **A server now opens BOTH transports by default** (#32a). `DEV_CHANNEL_MODE` defaults to `both`
  instead of `http`, so HTTP 8700 *and* HTTPS 8701 come up whichever project starts the channel.

  #32 reported this as a missing-certificate problem — `foresight/node_modules/haltija/certs`
  didn't exist, so that instance came up HTTP-only. The causation runs the other way: certs are
  only generated when HTTPS is *wanted*, and the mode defaulted to `http`. The certs were absent
  **because** the transport was, so shipping certs in the package would have fixed nothing.

  The default is a cross-project decision, which is what makes it worth changing rather than
  documenting. The channel is shared, so an HTTP-only default is not a choice a project makes for
  itself — it decides, for every neighbour on the machine, whether `https://` pages can connect at
  all. In #32 that cost tosijs-3d its entire channel while every indicator said healthy: `hj where`
  reported "haltija 1.12.2, 1 tab", the dev server logged "dev-channel ready", and every command
  routed into an unrelated project's page. An unrecognised `DEV_CHANNEL_MODE` now falls back to
  `both` rather than `http`, so a typo cannot produce the half-open channel either.

  **`--http` now actually does something.** It was listed in `--help` but never parsed — it
  "worked" only because the `else` branch made HTTP the default. It is a real flag now, and
  choosing it (or `--https`) explicitly on a shared server prints what it costs your neighbours
  (#32d). The default is never warned about; a warning that fires routinely is one nobody reads.

- **The TLS certificate moved to `~/.haltija/certs`** — machine-level, not per-install. This is a
  consequence of the above: per-install certs were nearly invisible while almost nobody had any,
  but with HTTPS on by default they mean the browser's "I trust this" memory is invalidated every
  time a different install wins the race to bind 8701, and again after every `npm install` that
  wipes `node_modules`. The user would be asked to trust localhost repeatedly with no way to make
  it stop. An existing per-install certificate is **adopted** (copied forward) rather than
  regenerated, so trust you have already granted survives the move. The private key is written
  `0600` into a `0700` directory. Override with `HALTIJA_CERTS_DIR`.

  If neither `mkcert` nor `openssl` is present, HTTPS is skipped with an explanation and HTTP still
  serves — a missing tool is not a broken haltija.

- **The desktop app's internal chrome-widget port moved from 8701 to 8710** (#32a). `8701` was
  *also* the default for the public HTTPS listener — one number with two independent literals, in
  `src/server.ts` and `apps/desktop/main.js`, neither file aware of the other. They cannot both bind.

  This was live, not latent. Verified on a developer machine mid-fix: one process (a project's
  `haltija --both`) held **8700 and 8701 together**, because both transports share a process. Launch
  the desktop app in `serverMode: 'builtin'` against that and `killZombieServer()` POSTs `/shutdown`
  to 8701 to claim it for a private widget — shutting down that project's **HTTP** channel as
  collateral. It also blocked #32's headline request outright: "both transports by default" cannot
  ship while the desktop app claims one of them.

  **The internal port moved rather than HTTPS**, because HTTPS 8701 has callers we do not ship —
  the injected loader and bookmarklet hardcode `https://localhost:8701` (see #38 for the last time
  that string drifted), adopters' dev servers import from it, and self-signed-cert trust is
  per-origin, so moving it would silently un-trust the cert and present as a dead channel. The
  internal port's only client is the app's own renderer, updated in the same binary.

  **Who is affected:** anyone who targeted the chrome widget as `HALTIJA_PORT=8701 hj tree` should
  now use `8710`. A desktop app older than 1.13.0 still holds 8701, so a new `--both` server may
  fail to bind HTTPS until that app restarts. Setting `HALTIJA_INTERNAL_PORT=8701` by hand now
  prints what will break instead of surfacing as a bind failure in a process you forgot was
  involved.

  Every well-known port and its role now lives in **`src/ports.ts`** (8700 public HTTP / 8701 public
  HTTPS / 8710 internal HTTP / 8711 reserved), compiled to a CJS twin for Electron main the same way
  `server-env.js` is. `src/ports.test.ts` asserts the public and internal blocks stay disjoint — and
  asserts the *roles*, not the literals, since two literals agreeing is precisely what the bug was.
  Verified against a real `--private --app` launch: chrome widget connected, ports released on
  teardown, and the unrelated `--both` server on 8700/8701 untouched throughout.

- **Only the server holding 8700 takes the well-known HTTPS port 8701.** A server started with
  `--port`/`--name`, or one that fell back off a busy 8700 onto an ephemeral port, now opens HTTPS
  on an ephemeral port shown in its banner and `/status`, unless given `--https-port`. Before
  this, with `both` as the default, the first 1.13 server started in any project could capture
  every project's https pages while the real channel and `hj` saw 0 tabs.

- **The startup banner and the `server` export prefer HTTP.** They preferred HTTPS, which with
  `both` as the default pointed `curl` at a self-signed certificate and made the DEV MODE
  one-liner fail silently on http pages. `server` is the HTTP listener whenever HTTP is up; use
  `httpsServer` for the HTTPS one.

- **A server run from a source checkout installs `hj` by copy, never by symlink,** and only a
  bundle whose stamped version matches the server's. The old symlink fallback pinned
  `~/.local/bin/hj` to that checkout permanently, because a symlinked `hj` is treated as a
  deliberate choice and never repaired.

### Added

- **`testInBrowser`** — jest-shaped tests whose assertions run on the host and whose probes run in a
  real browser (#51). The body stays on the host with its real `expect`; only the probe crosses.
  Coordinates (`clickAt`, `dragFrom`) are first-class alongside selectors, because SVG-based UI has
  no selectable element to name. Design credit tosijs-3d; corpus-liveness requirement from
  tosijs-3d-ensemble; the numbers that made the case from tosijs-ui.

- **The embed snippet falls back to the other transport** (#32c). It tries the transport matching
  the page, then the other; an https page drops to http only on `localhost`. If neither works it
  logs `haltija: no channel reachable` in the page console, naming the HTTPS address to accept,
  instead of failing silently. The snippet now has one source (`src/loader-snippet.ts`) shared by
  the `/docs` copy and its Playwright suite, and `bun run test:engines` runs that suite in
  Chromium, Firefox and WebKit.

### Fixed

- **Whether an https page can reach `http://localhost` depends on the browser, and the docs now
  say so.** Chromium and Firefox allow it; **Safari (WebKit) blocks it as mixed content**. The docs
  had said it was always blocked. Earlier in this release they were changed to say it was never
  blocked, based on a Chromium-only measurement. Both were wrong. The effect is that the fallback
  above helps Chromium and Firefox, but https pages in Safari still need the HTTPS transport. That
  is the strongest reason for `both` being the default. #33's original "mixed content" diagnosis
  was correct for Safari.

- **`haltija/server`'s types no longer require `@types/bun`.** Its `.d.ts` exported Bun's own
  server type, so a TypeScript project importing it failed to compile with "Cannot find name
  'Bun'". `server`, `httpServer` and `httpsServer` are now typed as a small `ListeningServer`
  interface (`port`, `hostname`, `url`, `stop()`); the runtime values are unchanged. Found by the
  new publish workflow's consumer smoke test.

- **The machine-level certificate is renewed before it expires**, and one that can't be read is
  replaced. It used to be regenerated by every `npm install`; kept in `~/.haltija/certs` it would
  have lapsed after the openssl fallback's 365 days, while `/status` still reported HTTPS up.
  Writing, adopting or renewing it now leaves a receipt in `~/.haltija/machine-actions.log` and a
  line on stderr. A replaced pair is kept as `*.bak`, since `HALTIJA_CERTS_DIR` may point at a
  directory you own. A key that doesn't match its cert is replaced too, so a pair left
  mismatched by two servers renewing at once heals on the next start. A failed renewal keeps
  using the current cert while it is still valid.

- **A bad certificate costs HTTPS only.** A mismatched or corrupt pair in `~/.haltija/certs` used
  to stop every haltija server on the machine from starting, HTTP included. `/status` (and so
  `hj where`) now names the real reason HTTPS is down; it used to blame "port N is held by
  another process" for certificate problems.

- **`testInBrowser`: `clickAt` and `dragFrom` send pointer events** as well as mouse events, with
  `buttons` set, and moves go to the element under the pointer. Pointer-driven controls (3D camera
  orbits) ignored them before, and the drag still reported success. `clickAt` also accepts a real
  point above the fold on a scrolled page, which it rejected as "outside the document", and
  `click`/`type`/`press` now fail on a `{ success: false }` reply from a bridge instead of passing.

- **The test suites no longer touch the real 8701 or `~/.haltija/certs`.** The Playwright helper
  opted out of HTTPS with a variable nothing had read since v0.1.7, which stopped mattering only
  while `http` was the default. CI now fails if a suite writes anything under `~/.haltija`.

- **The README no longer says "localhost only by default".** The server listens on all
  interfaces, and without `--token` any page or anything on the network can call its REST API.

## 1.12.9

Remediation of a Tier 1 review that returned **BLOCK** on the already-published 1.12.7/1.12.8.
Full report: `reviews/1.12.9-tier1-v1.12.6-to-v1.12.8.md`.

### Security

- **Babylon.js is pinned and integrity-checked (review B1).** The 3D preview added in 1.12.7 loaded
  `cdn.babylonjs.com/babylon.js` — rolling latest, no pin, no SRI — into the one frame holding a
  postMessage relay that reaches `spawn('sh','-c')` and the filesystem. The app strips CSP headers
  globally and the iframe has no sandbox, so a CDN compromise, a bad publish, or a TLS-intercepting
  proxy meant arbitrary code execution on the developer's machine. Shipped, ironically, in the
  release that removed a *network*-reachable RCE. Now pinned to `v9.25.0` with `integrity` +
  `crossorigin`, so substituted bytes cannot execute at all.
- **The renderer relay now default-denies its sender.** It validated message *shape* only, so any
  frame in the renderer could reach shell and filesystem. It now requires `event.source` to be a
  known terminal iframe. This is what turned "third-party code in a preview pane" into "third-party
  code with a shell", and it would have handed shell access to any plain `<iframe>` added later.
- **`/ws/terminal` upgrades are restricted (review B3).** It accepted unauthenticated
  cross-origin upgrades and volunteers `{shellId, cwd}` on connect, streaming the developer's
  working directory and absolute file paths to any web page. It now admits: a **loopback hostname**
  origin, an opaque/`file:` origin that presents a per-launch nonce the desktop app gives only to
  its own terminal frame, or a request with **no `Origin` header at all** (a non-browser client — a
  browser always sends one cross-origin).

  **Stated precisely, because an earlier draft of this bullet was false in three directions and a
  pre-publish review caught it.** What is *not* claimed: `/ws/agent` and `/ws/browser` are
  deliberately **not** gated — the REST surface already answers any origin
  (`Access-Control-Allow-Origin: *`), so any page can already `POST /tree` and `/eval`; gating the
  socket alone would close nothing and would break non-browser agents, which is why an attempt to
  do so was reverted during this release. And the `/ws/terminal` rule is not "local machine only":
  a loopback match is **hostname-only, any port**, so a third-party script on your own
  `localhost:3000` dev server qualifies, and an absent `Origin` is admitted from anywhere on the
  LAN because the server binds `0.0.0.0`. **`--token` is what addresses those**, not this gate.
- **The channel grant no longer leaks to child processes.** `HALTIJA_MACHINE_CHANNEL=1` was spread
  into every command the terminal or an agent spawned, so a nested `bunx haltija` would start
  treating its own stdin as an authenticated control channel.

### `haltija/test` no longer mutates a browser nobody chose (#42)

`resolveTestServerUrl` falls back to `http://localhost:8700` — the *shared* interactive server — and
the only gate was a stderr warning. This project proved on itself that a warning is not a boundary:
on 2026-09-03 our own suite adopted another project's server and called `navigate`/`click` against
its six live tabs. We fixed our lane and left the published library adopting, and **a hazard fixed
in your own lane but left in the library you ship is not fixed**.

Mutating calls (`navigate`, `click`, `type`, `press`, `refresh`) now **throw** when no
`HALTIJA_URL`/`HALTIJA_PORT` was set, with a message naming the remedy. Read-only calls (`status`,
`query`, `eval`) are unaffected — reading from a shared server harms nobody, and a guard that blocks
harmless calls gets disabled wholesale. `HALTIJA_TEST_ALLOW_SHARED=1` opts back in deliberately.

**This is a behaviour change in a published API.** Anyone whose suite relied on the 8700 fallback
for mutating calls will now get a loud error instead of silently driving whichever browser answered
— which is the point.

### Dependencies

- **`tosijs-schema` was pinned to an exact `1.5.1`, four minors behind.** Surfaced by a new Tier 0
  check (from tosijs-ui#61's finding #2: *declared ranges whose window excludes what a consumer
  installs today*). An exact pin in a regular dependency also invites a duplicate install alongside
  a consumer's own copy. Moved to `^1.9.0` after verifying the upgrade rather than assuming it:
  977 unit + 125 e2e green, and every schema-derived generated artifact (`API.md`, `DOCS.md`,
  `llms.txt`, `bin/hints.json`, `apps/mcp/src/endpoints.json`) rebuilt **byte-identical**.

### Coverage and structure (the two gaps the reviews left open)

- **Nothing exercised the terminal's WebSocket**, which is why a regression that broke it was
  invisible to 977 green tests: `/terminal/command` travels over the stdio pipe and never needed
  the socket, so commands kept working. Two guards now: a live upgrade test against a real private
  server (raw HTTP upgrade, so it can set `Origin` — which the browser WebSocket API forbids), and
  a wiring test asserting `main.js` actually *passes* what `buildServerEnv` can grant. The second
  is the one that matters: the function was already tested; the defect was a caller that silently
  dropped an argument. Both verified by mutation.
- **The base64 Response shim existed twice and had already diverged** (only one copy had
  `dataUrl()`). Now one source, `src/machine-response.ts`, built twice — ESM for the renderer's
  modules, a global for `terminal.html`, which is an inline-script page with no import mechanism.

### Fixes

- **Window recreation was dead code (review B2).** The 1.12.7 stdout refactor tested
  `__NEED_WINDOW__` against the *residual line buffer*; the marker always arrives newline-terminated,
  so the check was always false and the correct one below it unreachable. Every `hj` command against
  a windowless-but-alive desktop app hung 8s and failed.
- **Root cause of the above: the wire protocol was implemented twice.** `main.js` hand-rolled the
  prefixes, the line split and the parse while `src/machine-channel.ts` owned and tested them. It is
  now a generated twin (`apps/desktop/machine-channel.js`), like `server-env.js`.
- **Timeout layering was inverted**, so a ~30s command (`npm ci`, a slow build) reported "Timed out
  on the machine channel" and discarded the server's real output. Each outer deadline is now
  strictly longer than the one it wraps (server 30s → main 45s → iframe 50s), so a timeout at a
  layer means that layer genuinely lost the answer.
- **The desktop guard test only recognised template-literal fetches**, so
  `fetch(getServerUrl() + '/files/read')` passed green and 410'd at runtime — the exact silent
  breakage it exists to prevent. It now matches the call and the path independently (verified by
  mutation), skips comments, and states its remaining line-scoped limit rather than implying none.
- Bun's Unix-socket defect is now **filed upstream** (oven-sh/bun#41381) and mirrored in
  `UPSTREAM.md`, per "we file, we don't fix". The stdio channel stays regardless — it is good on its
  own merits.
- Docs corrected: `docs/AGENTIC-IDE.md` no longer advertises two routes that now return 410;
  `CLAUDE.md` no longer contradicts itself about whether the tabs were restored; published versions
  are no longer marked `(unreleased)`; and the absolute "no machine-control surface on any
  transport" claim is stated precisely, since an earlier version of it was false.

## 1.12.8

- **Electron discovery assumed macOS, so Linux re-downloaded Electron every run (#43).** The npx-cache
  search looked for `Electron.app` — a macOS bundle — behind a `platform() !== 'win32'` guard, so
  Linux took the branch and matched nothing. A populated cache was never detected: the launcher
  printed "Electron not cached" on every run and fell back to `npx --yes electron`, putting an
  npm-registry round-trip on the browser-readiness path. During a registry degradation on
  2026-09-04 that became a server which never bound its port across three CI lanes.

  The defect was two expressions of "what an Electron dist looks like", only one of them
  platform-aware. The search now finds dist *directories* and lets `binaryInDist()` — which had it
  right all along — decide the binary name, so there is one authority instead of two to drift.
  Reported from a closed-source app, with the diagnosis and the fix.

## 1.12.7

### File preview: 3D models, video, audio and fonts

The terminal's file browser previews a lot more than text and images now.

- **3D models** — `.glb`, `.gltf`, `.obj`, `.stl`, `.fbx`, `.ply`, `.splat`/`.spz`, `.bvh`. Babylon.js
  is fetched from the CDN **on demand**, not bundled: a terminal that mostly shows text should not
  carry a 3D engine to start up, and the browser caches it after the first model. Orbit/zoom, and
  the scene is disposed when you open anything else (a WebGL context is a capped resource).
- **Video and audio** — anything `<video>`/`<audio>` can decode. Deliberately no codec allowlist:
  container support depends on the build, so the file is handed to the element and **its own**
  error is reported if it cannot decode. Claiming support we do not have is the failure worth
  avoiding; a silent black rectangle looks like a corrupt file.
- **Fonts** — `.ttf`, `.otf`, `.woff`, `.woff2`, `.ttc`: charset plus a pangram at seven sizes. Each
  preview registers a uniquely-named family, so a failed load can never leave the *previous*
  typeface on screen pretending to be this one.

Two things that would otherwise have made this quietly useless:

- `/files/read` reports anything over 1MB as `tooLarge`, which is most real models and every video.
  Rich previews are decided **before** that guard and the binary guard, or a 3.6MB `.glb` would
  simply say "File too large".
- Sibling files (`.mtl`, `.bin`, textures) cannot resolve from a blob URL, so OBJ/FBX/glTF may load
  geometry without materials. The preview says so — on failure *and* in the caption on success —
  rather than letting a limitation look like a bad asset.

Large files **warn rather than refuse**: over 64MB you get the size, what it will cost, and a
"Preview anyway" button. These are local files and the user knows what they opened.

Not supported, and left out on purpose: `.dae` (COLLADA) and `.usdz` — Babylon has no loader for
either, and listing them would produce a canvas that fails instead of an honest "not supported".

### Desktop app fixes found while testing the above

- **The terminal iframe was always told port 8700.** `window.haltija.port` has never existed —
  preload exposes `serverUrl` — so `window.haltija?.port || 8700` silently resolved to the shared
  default for every launch. It happened to be right whenever the app's own server was on 8700, and
  was an **isolation violation** on a `--private` run: the terminal's WebSocket registered its shell
  on a *different project's* server while everything else used the private one. Symptoms were the
  Claude tab reporting "shell not found" and the file browser stuck on haltija's own directory
  (`/files/tree` falls back to the server's cwd when the shell id resolves to nothing).
- **The file panel did not follow `cd`.** It only loaded when toggled, so after changing directory
  the tree and the prompt disagreed about where you were. It now refreshes on `cwd-changed`, when
  visible. Pre-existing.

### Security: shell execution and filesystem access are no longer served over HTTP (#40)

A default `bunx haltija` answered `POST /terminal/command` → `spawn('sh', ['-c', …])`,
`POST /terminal/agent-prompt` → `claude --permission-mode dontAsk`, and the whole `/files/*`
surface, to **any caller on the port**.

Verified, not theorised: a cross-origin POST with a `text/plain` body — a CORS-*simple* request, so
the browser issues **no preflight** — returned 200 and its shell command wrote a file. The `Origin`
header was present and ignored. So the exposure was not "someone on your LAN"; it was **any web
page open in your browser** while haltija ran on the default port. We also send
`Access-Control-Allow-Private-Network: true`, which opts out of the browser mitigation built to
stop exactly this.

**Removed rather than gated.** A token gate would leave `spawn('sh','-c')` reachable and depend on
the gate staying correct forever. A development tool has no business offering remote code execution
on a network port at all, so `/terminal/*` and `/files/*` are refused with **410 and an explanation**.

Two decisions worth recording:

- **The refusal is on the PREFIX, not a list of routes.** There are 21 routes under those two
  prefixes; removing the four obvious ones would have left `/files/tree` (directory listing) and
  `/files/image` (arbitrary file read) serving happily. Default-deny means the route nobody has
  written yet is refused too.
- **The allowlist is empty.** One route had a legitimate cross-origin caller — the injected widget
  reads the running-agent list — and the first version carved it out as an exception. It moved to
  **`/agents`** instead, so the rule is "nothing under these prefixes is served": a sentence that
  cannot be subtly wrong, and no hole for a future need to widen.

**Browser control is unaffected** — `/tree`, `/click`, `/eval`, `/screenshot`, the widget, the
bookmarklet and the tunnel path all behave exactly as before. Nothing here was public API: these
routes appear in no `API.md`, `DOCS.md`, `llms.txt` or `api-schema.ts` entry.

**Known limitation:** if the app *attaches* to a haltija server that was already running
(`serverMode: 'auto'`, the default, when something is on 8700), the terminal/agent/file tabs are
unavailable — the pipe requires being the server's parent. The app says so and names
`HALTIJA_SERVER_MODE=builtin`. Tracked in `TODO.md` with a clean fix.

**The desktop tabs keep working** (when the app started its own server), over a channel a browser
cannot address: `terminal.html`
postMessages the renderer, which reaches Electron main over IPC, which talks to the server child
over its **stdio**. A pipe has no origin, no port and no URL `fetch()` can name.

The channel opens only when the spawning parent sets `HALTIJA_MACHINE_CHANNEL=1` — which the app
does for its own public server. So a plain `bunx haltija` now has **no machine-control surface on
any transport at all**, which is a stronger position than before this release, when it was on by
default and reachable from any web page.

(A Unix socket was the obvious choice and does not work: Bun 1.4.0 accepts the connection and never
responds, verified three ways against a working Node↔Node control. Noted so nobody retries it.)


- **Our own integration lane was driving other projects' browsers.** `tests/haltija.test.ts`
  adopted whatever answered on the shared default port 8700 and then called `navigate` and `click`
  against it. On a machine running a second project, that is a stranger's browser. It now runs only
  against a server it was explicitly pointed at (`HALTIJA_PORT` / `HALTIJA_URL`), and skips
  otherwise with instructions. No library or runtime change — test lane only.
- Filed #42: the same default ships in `haltija/test` for every adopter, which is a
  published-API decision rather than housekeeping.

## 1.12.6

Security updates, three silent-failure fixes in the path from "server tells page how to reach me",
a new way to watch — and talk to — the agent driving your browser, and both halves of the
shared-browser trade: instances that never died, and tabs that answer while asleep.

### Security

- **Electron 40.6.1 → 43.4.1.** 40.6.1 sat inside the range for **two context-isolation bypasses**,
  and context isolation is haltija's security boundary — the desktop app strips CSP and injects into
  arbitrary pages. One bump clears eight advisories.
- **`apps/mcp` re-locked** off a cross-client data leak in `@modelcontextprotocol/sdk` 1.25.2
  (→ 1.30.0), plus `hono`, `@hono/node-server` and `fast-uri`.
- **`electron-builder` is no longer a dependency.** It was pulling **271 transitive packages** into
  `apps/desktop` — 285 before, 14 after — and supplied five advisories including a critical `tar`
  one, all for DMG packaging nothing exercises. The `build:*` scripts invoke it on demand instead.

### Three ways the page could not reach the server, all silent

Each of these ended with no widget, `hj where` reporting `0 tabs`, and the reasonable conclusion
that your own setup was wrong.

- **Access over LAN or Bonjour never worked.** `/inject.js` and `/dev.js` handed the browser URLs
  built as `localhost:<port>` — and `localhost` in a served script means the *browser's* machine. A
  page opened from another device was told to connect to itself. Both now derive the host from the
  request, which is exactly "how the client reached us", so LAN hostnames, `.local` names, fixed IPs
  and tunnels all work. The generated embed snippet had the same bug and now uses
  `location.hostname`.
- **Server-side recording was broken for every `wss://` configuration**, including ordinary HTTPS
  localhost. `"wss://host/…".replace("ws:", "http:")` is a no-op — the substring is `wss:` — so the
  derived URL stayed `wss://`, which `fetch` cannot use. Three places derived an HTTP base from a WS
  URL and two were wrong; there is one function now.
- **The widget never sent its token.** Eight `fetch` call sites, zero `X-Haltija-Token`, so on a
  `--token` server every page-side feature returned 401. That made "require a token" and "the page
  can talk to the server" mutually exclusive — which matters most over a tunnel, exactly where a
  token matters most.

### Two halves of the shared-browser trade (#39, #41)

Moving to shared tabs and servers stopped per-run Electron instances proliferating and stopped a
launch killing a peer's channel. It also swapped in two problems, reported together.

- **A `--private` instance now has a lifetime bound.** It exits after 8h with no client activity,
  saying why on the way out — an instance that vanishes silently is indistinguishable from a crash.
  The only previous bound was spawner-pid polling, which cannot help when teardown never *runs*: a
  SIGKILLed session, a sleeping laptop, a crashed harness. #39 found one twelve days old at 5.7 GB
  and ~150% CPU on a machine at load average 212, with the slowdown blamed on unrelated code.
  Shared servers stay unbounded — their stickiness is the feature. `HALTIJA_IDLE_TIMEOUT_HOURS`
  overrides in both directions; `0` disables.

  Polling does **not** count as activity. The desktop app's own renderer hits `/status` every five
  seconds forever, so under the obvious implementation a `--private --app` instance would have
  refreshed its idle clock from its own UI and never expired — leaving exactly the configuration
  #39 reported as the one case still immune.

- **A tab can report `visible` and not be painting, and now says so.** `visibilityState` means "is
  this tab selected", not "is it being composited"; they diverge for occluded windows, offscreen
  windows and a sleeping display. In that gap the tab answers confidently about content that never
  rendered, and a screenshot shows a stale frame the compositor is holding. Every result now carries
  `paintAgeMs`, and a stale one attaches a warning naming the cause. `hj doctor` reads the same
  number rather than keeping its own opinion.

  Not fixed: getting a foreground window cheaply, which is what #41 actually asks for. That needs a
  shape decision and is tracked in `TODO.md`.

### `hj session` — watch the agent, and talk back

```bash
hj session attach <tmux-session>   # opt in (read-only)
hj session read --follow           # watch it work
hj session write "this is wrong"   # needs --allow-input at attach
```

Mirrors an agent running in tmux into the browser channel, so a **page** — including one on a VR
headset over a tunnel — can watch the agent work and say something to it. `capture-pane` returns
already-rendered text, so the page view is a `<pre>` rather than a terminal emulator, and tmux can
attach to a session that is **already running**.

Writing uses `send-keys`, so your sentence arrives on the agent's stdin as a normal turn — no queue,
no message API, no polling primitive.

**Reading and writing are separate grants**, because they are different risks: reading leaks what the
agent *prints*, writing decides what the agent *does* — including answering a permission prompt,
where this is indistinguishable from the operator typing. A mirror attached for watching refuses
writes; detaching revokes the grant. Attaching an **unauthenticated** server warns, because a mirror
turns "can reach this port" into "can read everything the agent prints".

## 1.12.5

**Installing this delivers 1.12.3 and 1.12.4 as well** — both were tagged but never published, so
npm went straight from 1.12.2 to here. Their entries below still describe what they contained.

### Embedding on an HTTPS dev server no longer fails silently ([#33](https://github.com/tonioloewald/haltija/issues/33))

An `https://` page cannot load an `http://` script: the browser blocks it as **mixed content** and
reports nothing that names the cause. You get no widget, `hj where` says `0 tabs`, and the natural
conclusion is that your own setup is wrong. The reporter worked it out from `--help` and source.

This is not an edge case — the tosijs-ui doc-system dev server is HTTPS by default (`bun run tls`),
so the default project setup hits it on the first attempt.

A static `src` cannot branch on the page's scheme, so the canonical embed snippet is now a
three-line loader that picks the matching transport, with the plain tag kept below as the equivalent
for HTTP pages. Serving an HTTPS page also needs `bunx haltija --server --both` and accepting the
self-signed cert once at `https://localhost:8701`.

Same root cause as [#32](https://github.com/tonioloewald/haltija/issues/32) from the other end:
there, a shared HTTP-only server silently denied another project's HTTPS pages; here, an HTTPS page
silently cannot reach an HTTP server. **Opening both transports by default would remove the class
rather than documenting it**, which is why that remains the top of the queue rather than something
more prose can fix.

## 1.12.4

Backlog work done while releases were paused. **Includes everything in 1.12.3**, which was tagged
but never published — installing 1.12.4 gets both.

### Three bugs found by closing a coverage hole

**Ten of seventeen step actions had no executable coverage in any lane** — including the
deprecated-alias branch and the `select-text` dispatch that shipped in 1.12.3. Nothing was red; the
lanes simply never ran those paths, and the failure mode there is a *silent success*. There is now a
blocking suite that asserts an **observable effect** per action (a checkbox actually checked, a
keydown that actually arrived), and it found:

- **`hj drag` does nothing to a native `<input type=range>` and reported success.** Measured: a 60px
  drag leaves a native range at 0 while moving a custom div thumb 0 → 60px. Browsers drive native
  controls from *trusted* input only; a custom implementation listens for `mousemove` on `document`,
  which is why MUI sliders, resize handles and reorder lists are unaffected. `/drag` now returns a
  warning naming the cause and the way round it.
- **`hj test validate` accepted an `assert` step with no `assertion` object** — the shape our own
  `CLAUDE.md` documented. Such a step never checks anything: a guard that cannot fail.
- **`tests/haltija.test.ts` reported 11 passes for work it never did.** With no server it early-returned
  from each test body, and bun records that as PASSED. Now 0 pass / 11 skip.

### The MCP server has been shipping 43 of 63 endpoints since January

`apps/mcp/build/endpoints.json` — what the committed MCP server imports at runtime — had drifted
seven months behind. Anyone on the MCP path had no `/map`, `/find`, `/wait`, `/key`, `/call`,
`/form`, `/fetch`, `/select`, `/recording`, `/test/suite`, or the `/network`, `/video` and `/dialog`
families. Twenty endpoints.

`docs-drift` could not catch it, and that is the lesson: the gate asserts a build leaves the tree
clean, and **nothing in the build wrote that file**. A drift gate only covers what the build
produces. Now it writes it, with a test asserting the runtime copy matches the generated one.

Also fixed: `hj --setup-mcp` pointed at `node_modules/tosijs-dev/…` in two of three lookups, a
package name that changed long ago. (`apps/mcp` is still not in the npm `files` list — that is a
packaging decision, deliberately left rather than guessed at.)

### `hj where` says which transports are open — and why one is not ([#32](https://github.com/tonioloewald/haltija/issues/32))

```
transports: http 8700 ✓   https 8701 ✗ (no certs in <path>)
```

The channel is shared across projects, so **one project's transport choice is paid for by another**:
an instance that came up HTTP-only leaves every `https` page with nothing to import, because mixed
content blocks the fallback. The reporter's doc site had no haltija at all while `hj where` said
"haltija 1.12.2, 1 tab" and everything looked healthy. A half-open channel and a full one were
indistinguishable from outside; now the reason is named (`not requested`, `no certs at <path>`, or
`port N is held`). A `--private` instance reports transports but not the cross-project warning — it
is isolated by construction and denies nobody.

Opening both transports by default (the other half of that issue) needs a release to exercise and is
queued rather than rushed.

### Also

- Four stale copies folded in, including a **fourth** hand-maintained step list in `api-schema.ts`
  that had drifted to 8 of 17 and propagated to `API.md` and the MCP definitions.
- `CLAUDE.md`'s test-JSON example used the flat `assert` shape the runner ignores.

## 1.12.3

Documentation-drift machinery, a measured rename, and the six blockers a nine-lens review raised
against all of it. **Known open:** [#26](https://github.com/tonioloewald/haltija/issues/26) (a tab
becoming permanently undrivable — observed, not reproducible on any version) and
[#16](https://github.com/tonioloewald/haltija/issues/16) (native tosiAgent bridge, on hold).

**Recorded suites now use `select-text`, which servers before 1.12.3 reject.** If you record on an
updated machine and run against a pinned older haltija, that step fails with `unknown step action`.
The paved CI path (`bunx haltija@latest`) is unaffected.


### `select` is now `select-text` — and `select` is being freed

Measured, not argued. Shown the bare step vocabulary with no descriptions, **3/3 agents reached for
`select` to choose an option from a dropdown, and 3/3 read it cold as "choose an `<option>`".
Nobody read it as text selection** — which is what it does. A name that unanimously means something
else to competent readers is not a documentation problem.

`select-text` says what it does. **`select` still works** as a deprecated alias, so existing suites
keep running; steps using it now carry a `warning` naming the replacement, rendered in the test
report rather than only present in `--json`.

The recorder also stopped emitting two illegal steps it had emitted since long before this release:
`set` (not a step action at all — recorded suites died with "Unsupported step action: set") and
`select` for **dropdowns**, which resolved to `select-text` and dispatched a text-selection event at
the `<select>`, passing while choosing nothing. Both now record an explicit `eval` that works, and a
test asserts every action the recorder can emit is legal and non-deprecated.

The point of the deprecation is the reuse: once the alias can be dropped, `select` is free to mean
what everyone already expects — pick an option from a `<select>` — which haltija cannot do at all
today. A test enforces that the two meanings can never overlap (`no alias may shadow a live
action`), because a word meaning two things depending on vintage is exactly the silent-wrong-action
trap the rename exists to remove.

**Correction, and it matters more than the rename.** An earlier draft of these notes acquitted
`check`, `verify` and `tabs-focus` as "measured and fine". That was wrong: the harness spawned each
agent **in this repo**, so every "first impression" had our own `CLAUDE.md` — which documents the
vocabulary under test — in context. Re-run from a neutral directory, `check` is cold-read as
*"asserts that some condition is true"* by **3/3** (the exact confusion it was cleared of), and
`verify` slips to 2/3. What survives is narrower and honest: with the full vocabulary in view agents
still pick `assert` for assertions and `check` for checkboxes, so `check` is safe **in context** and
misleading **in isolation**. `tabs-focus` holds at 3/3.

The `select` verdict is unaffected — contamination ran in its favour and it still lost 3/3, and the
clean re-run agrees. The probe now runs each sample in an empty temp directory, and its vocabularies
are derived from the registries rather than hand-copied (the old copy still listed `select`, stale
as of the commit it motivated). Harness: `tools/naming-probe.mjs`, run with bun.

## 1.12.2

Two fixes, both from an agent driving real apps. Each is a case where haltija reported success — or
green health — while quietly producing something you couldn't trust, which is the same thread the
1.12.x line has been pulling on throughout.

**[#26](https://github.com/tonioloewald/haltija/issues/26) remains open and is NOT a 1.12.0
regression.** The reporter's own control run settled it: the known-bad version survived the original
failing surface through seven hard navigations plus an HMR rebuild. A tab becoming permanently
undrivable was really observed, so the issue stays open as a standing record — but neither of us can
currently reproduce it on any version, and nothing here claims to fix it.


### `--private` instances get their own Electron profile — [#31](https://github.com/tonioloewald/haltija/issues/31)

Private mode isolated ports, the registry, retirement and teardown — but **not the Electron
profile**, so every instance ran with the same `--user-data-dir`. Chromium's single-instance locking
means the second one to launch can't take the profile lock and falls back to caches it cannot
persist, losing the HTTP cache and the V8 code cache. A large app bundle is then fully re-parsed on
every navigation: **roughly 10x slower page boots**.

The damage isn't the slowness, it's that it **lies in the one workflow private mode exists for**.
Comparing two versions side by side, the failure followed **launch order, not version** — 22.1s vs
2.04s, the same version passing or failing depending only on which started first, and each fine
alone. The reporter nearly wrote up a version regression that did not exist. Every health signal
read green throughout, including `hj doctor` and a measured 120fps rAF cadence, because nothing was
broken — it was just slow.

Each private instance now gets `<tmpdir>/haltija-private-<pid>` as its `userData` and `sessionData`,
set before `app.whenReady()` and before anything reads `preferences.json`.

Two related leaks closed at the same time, both cases of "private" having meant *private ports*
rather than *touches nothing of yours*:

- **A private run no longer writes `~/.haltija/last-quit`.** That marker tells `hj`'s auto-launch the
  user deliberately quit, so an automated run ending was suppressing auto-launch for the interactive
  app a developer was using.
- **Stale private scratch is swept** at the start of the next private run — profiles and the
  port-files the launcher writes (175 had accumulated on one machine). Swept at startup rather than
  on exit because Chromium flushes its caches *after* `will-quit`, so deleting the profile there
  just gets it recreated. The sweep keys on whether the owning pid is still alive and **never
  touches a live peer** — `EPERM` from `kill(pid, 0)` counts as alive, since the process exists and
  merely belongs to someone else. That decision is a tested function (`src/private-state.ts`), not a
  loop in the launcher, because deleting a running instance's profile would be far worse than the
  litter it tidies.

### The test-suite runner gains `drag`, and a `wait` can no longer pass without waiting — [#30](https://github.com/tonioloewald/haltija/issues/30)

**`drag` is now a step action.** `hj drag` and `POST /drag` had shipped for releases; the runner's
dispatcher simply had no case, so a perfectly reasonable suite failed with `Unsupported step action:
drag`. Sliders, resize handles and drag-reorder lists are exactly the interactions you cannot cover
another way — a synthetic keydown on a slider thumb is not a faithful substitute.

The routine now lives in `src/drag.ts` and both `/drag` and the runner call it. Dragging is not one
message to the widget (scroll into view → measure → mouseenter/over/move → mousedown → N
interpolated mousemoves → mouseup), and a second copy in the runner's switch would have been the
fifth instance this cycle of one idea with two implementations.

**A `wait` step with nothing to wait for was reported as PASSING.** `{"action": "wait",
"forElement": "tbody tr", "timeout": 10000}` fell out of the runner's chain to `break`, and since a
step passes by default it looked green — so a guard that had never waited for anything let every
assertion after it race the page. Two fixes: `forElement` is now accepted as an alias of `selector`
(the name `/wait` uses, and the name **our own SKILL.md example used**, which means the documented
example never waited), and a `wait` carrying none of `duration`/`ms`/`selector`/`forElement`/
`forWindow`/`url` is now an **error**.

This is the same defect as the CLI's `hj wait --hidden`, fixed in 1.12.0 — that fix landed in the
CLI and never reached the runner.

**`hj test validate` now rejects illegal steps before the suite runs**, with a "did you mean":

```
step 0: unknown step action "drg" — did you mean "drag"?. Legal actions: navigate, click, …
step 1: wait step has nothing to wait for — give it `duration` (ms), `selector` (or `forElement`) …
```

Validation previously checked only that selectors resolved, so `{"action": "drag"}` validated clean
and then died in CI.

**And the list is published and enforced.** There was nowhere to look up the legal actions: `hj api`
documents the HTTP endpoints, which reads as though the same verbs work as steps. The canonical list
is now `TEST_STEP_ACTIONS` in `src/test-actions.ts`, printed in `SKILL.md`, `CLAUDE.md` and
`docs/CI-INTEGRATION.md` — and a test asserts it matches the runner's `switch (step.action)` in
**both** directions. Writing that guard immediately found `screenshot` documented in `SKILL.md` as a
step action when the runner has never had one.

## 1.12.1

A patch of fixes reported by an agent driving a real React + web-components admin app against
1.12.0 — the kind of surface no fixture reproduces. Four of the five below are cases where haltija
answered confidently and wrongly, which is the same thread 1.12.0 was pulling on.

**Still open: [#26](https://github.com/tonioloewald/haltija/issues/26)** — tabs reportedly
disconnect permanently on webpack-dev-server (CRA) origins in 1.12.0, and rc.5 is unaffected. It is
**not fixed here**, because I could not reproduce it: a real webpack-dev-server (v5 client, `hot` +
`liveReload`) survived on both 1.12.0 and the rc.5 widget, the opposite of the reporter's A/B. The
re-injection fix below may cover it and may not. If you drive a CRA dev server, test before you rely
on this release, and please add to that issue.


### Text selectors pick the element you could actually click — [#27](https://github.com/tonioloewald/haltija/issues/27)

Two ways the same selector chose the wrong element, both found driving a real admin app:

- **A hidden duplicate that came first won.** `click` took the first match in DOM order and left the
  visibility gate to complain afterwards, so a `display:none` copy made `hj click ':text(Save
  Changes)'` fail with "zero-size bounding rect" while the visible copy sat right there — and
  `hj find`, which filters before choosing, returned the right one. One selector, two answers.
- **An off-canvas element was clicked silently.** The `position:absolute; left:-9999px` skip-link
  idiom has a perfectly normal box (measured: 99x35 at x=-9999), so every size and style check
  passed it. `click` actuated an element no human can see and reported **success** — a script then
  asserts against a state it never produced. This is the worse of the two: it fails confidently.

Resolution now filters *before* choosing, and `find` and `click` share one predicate so they cannot
disagree. An off-canvas element that is the ONLY match fails loudly (`positioned off-canvas`) rather
than being clicked invisibly.

Off-canvas is measured in **page** coordinates, so content merely **below the fold** is unaffected —
visible still means *rendered*, not *on screen*. That is also why `elementFromPoint` isn't used
here despite catching this case: it rejects everything scrolled out of view, which would fail
legitimate content in a small headless viewport.

### `hj doctor` probes requestAnimationFrame — [#28](https://github.com/tonioloewald/haltija/issues/28)

**A tab can report `visibilityState: "visible"` and still not be compositing.** Occluded windows,
offscreen windows and a sleeping display all do it. Nothing rAF-driven then renders — React's
scheduler, tosijs `queueRender`, animations, virtual scrollers — while geometry probes keep
returning real numbers, so the absence of an element stops being evidence of anything.

That doesn't merely hide information, it manufactures a plausible wrong answer. The reporter found
four routes "not mounting" on hard navigation, had a coherent mechanism (the router gates its first
mount on rAF), reproduced it four times, and nearly filed it as an application bug. Opening a second
tab fixed all four.

`hj doctor` now measures it directly and fails with `requestAnimationFrame DID NOT FIRE within 2s`.
If the probe itself can't run, that is reported as **unchecked** — never as a pass — and the probe
is bounded at 3s so a pre-flight can't hang on a socket that never answers.

### `hj tabs` — the array is `windows`, and a `tabs` alias now exists ([#29](https://github.com/tonioloewald/haltija/issues/29))

`d['tabs']` KeyError'd because the payload key is `windows` — accurate, since the list holds popups
and iframes too, but the command is `hj tabs`, so the obvious guess failed and it looked like the
caller's bug. `tabs` is now sent as an alias of the same array. The hint no longer mixes the two
vocabularies in one sentence ("Multiple **tabs** connected. Use `?window=<id>`"), which is where the
wrong idea came from.

Popups being indistinguishable from user-opened tabs, the other half of that report, is fixed by the
popup work below: they carry `windowType: "popup"` and never take focus.

### Popups are popups again (desktop app) — [#25](https://github.com/tonioloewald/haltija/issues/25)

A page calling `window.open(url, name, 'width=...')` now gets a genuine popup: `window.open()`
returns a real `WindowProxy`, the child has `window.opener`, and `opener.postMessage(...)` reaches
the parent.

Previously the desktop app decided by **guessing from the URL** — allow if it contained `oauth`,
`signin`, `login`, `accounts.google.com` or `/__/auth/`; deny everything else and re-open it as a
tab, which severs the opener in both directions. `window.open()` returned `null` and the child had
no `opener`. That is the shape of every OAuth popup flow: the SDK keeps the returned window to poll
`.closed` and to `.close()`, and the callback page delivers its credential via `opener.postMessage`.
With neither, a user can complete a sign-in in a window that cannot report back and the app just
waits — arguably worse than a clean block.

The heuristic failed both ways: an innocent `/login-help` page became a popup, while the common SDK
pattern of opening `about:blank` and *then* navigating matched nothing and was denied — the very
case the list existed to catch. The decision now keys on Electron's `disposition`, which is what the
page actually asked for, so there is nothing to guess.

Two things come free, because the window model already handled popups correctly: the popup registers
as `windowType: "popup"` (tellable from a user-opened tab) and it **does not steal focus**, so
untargeted commands keep going to the tab you were driving.

Ordinary `<a target="_blank">` links still open as tabs in the app's tab strip — that behaviour is
deliberate and unchanged. **Known residual:** a featureless `window.open(url, '_blank')` is
indistinguishable from a `target="_blank"` link at this layer (both report `foreground-tab`), so it
still becomes a tab and still returns `null`.

## 1.12.0 — trustworthy by default

**Trustworthy by default.** A minor, gated on the nine-lens pre-release review: every finding it
raised is fixed, not deferred. The theme is narrow and deliberate — *the instrument must not lie*,
and where it cannot know something it must say so rather than guess.

Most of what follows is not new capability. It is haltija being wrong in ways that looked right.

### Two changed defaults — read these

**`hj map --image` now prints ONLY the file path.** It used to print the whole affordance map and
then *append* the image metadata and path, so it cost strictly more than plain `hj map` — measured,
5,910 characters against 5,447. A flag whose entire purpose is to be cheaper could not pay off under
any circumstances. It is now 103 characters; size, format and a measured cost comparison go to
**stderr**. Pass `--json` if you want the map JSON and the image together.

**Artifacts live under `tmpdir()`, not `/tmp`, and are pruned.** These are the same directory on
Linux and *not* on macOS (`/var/folders/…`), and `/tmp` may be unwritable in a sandbox. Screenshots
and schematics: 24 h, most recent 200. Videos: 24 h, most recent **20** — a lower cap because
recordings are orders of magnitude larger, and until now they were never pruned at all. If you keep
captures, copy them out of that directory. Anything already in `/tmp/haltija-screenshots` or
`/tmp/haltija-schematics` from an earlier version is **left alone** — an upgrade that deletes your
files to tidy up its own directory move is exactly the behaviour this release exists to stop.

### The schematic map is now a map

`hj map --image` used to be a stack of boxes — one small step up from the wall of text it exists to
replace. It now draws the page **where it actually is**, at real coordinates. That is the whole
point: layout is high-information, and a diagram that throws it away is barely better than prose.

- **Layout-faithful**, and it reports which renderer ran (`layout`, `boundsCoverage`) instead of
  leaving you to infer it. Force either with `--layout geometric|structural`.
- **Clipped to the viewport by default.** Full-page renders produced 1126x22304 strips that no
  amount of downscaling makes readable. Use `--full-page` when you need what is off screen.
- **Content, not just controls** — text, headings and images are drawn; elements whose only
  contribution is layout are not.
- **A legend beside the image** (`*.legend.json`; path on stderr): a flat `ref -> facts` index. The
  image says *where* and *which*, the legend says *what* — which is what makes it safe to stop
  cramming captions into boxes too small to hold them.
- **Refs on a contrasting chip**, legible against any background; **checkboxes and radios drawn as
  SVG** rather than unicode glyphs that rasterize to mush; **placeholders distinguished from real
  text**; interactive, disabled and focused states visually distinct.
- **Child text is no longer duplicated inside its parent's caption** — a parent shows `[@42]` where
  the child already speaks for itself.
- **`/map` and `/query` pierce open shadow roots.** `hj map` reported a web component as empty while
  `hj tree` listed its contents — in a design-system codebase that is most of the interactive page.

Accessibility findings ride along, because the geometry was already there: **contrast** (a failing
ratio used to round *up* into a pass, so 4.49 reported as 4.5 and passed) and **touch targets**
below the 24x24 / 44x44 thresholds, flagged on the image and in the legend.

### `hj find` returned the entire application, and said `found: true`

[#24](https://github.com/tonioloewald/haltija/issues/24), reported against rc.5 while this release
was being cut.

`/find` carried its **own** text search — `document.querySelectorAll(tag)` in document order,
returning the FIRST match. Every ancestor of a hit also contains its text, so the first match is the
**outermost** one: on a real app it answered `app-layout:nth-of-type(1)`, the whole application,
with `found: true` and exit 0. A false positive that reads as a success is worse than a miss,
because you act on it.

It survived because `:text()` was fixed to prefer the innermost match in a *different* code path,
and nothing tied the two together. `/find` now gathers candidates through the widget's own resolver,
so there is one implementation of "find me the element with this text" — which also gets `/find`
shadow-DOM piercing for free. Matches inside a shadow root are marked `inShadow`, because the CSS
selector we hand back cannot cross that boundary and pretending otherwise is the same class of lie.

Two related visibility fixes, both from the same report:

- **`offsetParent === null` is not a hidden test.** It is null for `html`, `body`, and **every
  `position: fixed` element** — fixed app shells, modals and sticky chrome are all perfectly
  visible. `/find` used that gate with no exemptions at all and skipped them; the click path had
  exemptions but was missing `HTML`. `/find` now uses the same "rendered" rule as
  `assert visible` (non-zero rect plus display/visibility/opacity).
- **The innermost filter was shadow-blind.** `Node.contains` stops at a shadow boundary while the
  candidate list pierces it, so a real ancestor reported "does not contain" and the outermost match
  won anyway. Both filters now walk through shadow hosts.

### A same-origin iframe silently overwrote the tab it was inside

sessionStorage is shared between a tab and its same-origin (or `srcdoc`/`about:blank`) frames, so a
widget injected into a frame read the same `haltija-window-id` and **overwrote the tab's entry** in
the server's window map. `hj windows` then listed one window whose type had flipped to `iframe` and
whose url had become `about:blank`, and every command — including one explicitly targeting the
tab's own id — was answered by the frame. The page you meant to drive was unaddressable while still
appearing present. It bites hardest in CI, where the widget is auto-injected into every frame.

Frames now mint their own id and register as their own window (`windowType: "iframe"`, drivable with
`--window <id>`); only real tabs ever become the untargeted target.

### `hj test` can fail a build again

**`hj test run` and `hj test suite` exited 0 even when tests failed** — in every form, including
`--json`, `--strict` and `HALTIJA_STRICT=1`. The FAIL report printed correctly; only the exit code
was wrong, so a CI lane gating on haltija could not gate on anything. Present in 1.11.2.

The envelope's `success` describes the **request**, not the tests: "the run happened" and "the tests
passed" are different facts, and only the second belongs in an exit code. Gate on `summary.failed`,
`passed`, or `results[].passed`. An unrecognised response shape is still treated as a pass — exiting
1 on something we do not understand would break working lanes — but now says so on stderr instead of
exiting 0 silently.

### Commands that reported success without doing the thing

- **`hj wait <selector>` returned success in ~50 ms without waiting.** The CLI sent `selector`; the
  endpoint reads `forElement`. An unrecognised key validates fine, so the argument was dropped and
  the command reported success. `/wait` now accepts both and returns 400 when given nothing to wait
  for, rather than "succeeding" instantly.
- **Ten CLI flags were advertised in `--help` and read by no parser**, on endpoints that accept all
  of them. Worst: `hj type 10 "hello" --clear` typed the literal characters `hello --clear` into the
  field. And `hj key s --ctrl` sent a keystroke with **no modifier** — the parser emitted `ctrl`
  where `/key` reads `ctrlKey`, the same field-name mismatch as `hj wait`.
- **`/map` ignored `maxWidth`, `maxHeight`, `format` and `quality`.** They were honoured by the
  widget from 1.11.x, never declared in the schema, and dropped by the handler's forwarding list —
  so `{maxWidth:300, format:'jpeg'}` returned a byte-identical full-size PNG with a 200. Now
  declared, forwarded, and available from the CLI as `--max-width` / `--max-height` / `--format` /
  `--quality`.
- **`hj type <ref> "text"` never typed, and `hj key --ref` hit the wrong element.** `/type` and
  `/key` both *declared* `ref` and neither handler forwarded it — so the headline example in README,
  DOCS.md and SKILL.md failed every time, and `/key {ref}` returned `success: true` having acted on
  `document.activeElement`.
- **`hj find` printed nothing and exited 0** on a call that had succeeded and located the element.
  `/find` answers at the top level and the CLI only ever printed `json.data`. Probing every command
  found `hj form` doing the same, unreported. Silence plus a success code is the worst possible
  rendering of a correct answer: no human sees it and no script can detect it.
- **`hj snapshot` with no arguments could never succeed.** An all-optional body was reduced to no
  body at all, so the server answered "Invalid JSON body" — and dumped a schema alongside that
  happens to contain an unrelated malformed entry, so the reporter reasonably blamed the schema. A
  diagnostic that volunteers a plausible-looking irrelevance costs more than a terse one.
- **`hj wait --hidden` (no selector) was a 1-second `sleep` reported as success**, because the CLI
  manufactured an `ms` the user never asked for, which suppressed the endpoint's own 400.

- **The desktop app's "Server URL" setting reverted on every launch.** It saved, displayed, and
  silently stopped applying. A URL you type now persists; a `--private` instance still overrides it,
  because isolation is not a preference.

### Diagnostics that claimed to know things they did not

- **`hj doctor` reports three verdicts, not two.** `✓` checked and fine, `✗` checked and broken,
  `?` **could not be checked** — which is not a pass. `--strict` (or `HALTIJA_STRICT=1`) makes `?`
  exit non-zero too. Collapsing "I could not check" into "fine" is how a preflight reports green on
  a server it never reached.
- **`hj where` and `hj servers` tell an auth refusal from a dead server.** A 401/403 means something
  is *there*.
- **`/screenshot` says what the user actually shared.** The 🖥 button only *defaults* the picker to
  the current tab; a window or whole-monitor grant returns pixels that are not this tab, for the
  life of the grant, on every call. Results now carry `displaySurface`
  (`browser`/`window`/`monitor`/**`null` when the browser doesn't report it**) and warn on the two
  wrong ones. `null` means unchecked, not fine.
- **A `--private` run no longer advertises `http://localhost:8700`.** The banner printed the shared
  address and told you to `curl` it — instructions that drive another project's browser, from the
  one mode whose purpose is not to touch it.
- **`HTTPS-only: not registering an instance`** was printed by private HTTP runs that had just
  announced their HTTP URL. `CAN_BE_REGISTERED` has two reasons; the message only ever cited one.
- **`hj <cmd> --help` was empty for 35 of 69 commands** — including `hj doctor` and `hj where`, the
  two this release most wants you to reach for. Summaries are now generated from the API schema, and
  local commands have written descriptions.

### Fixed

- `resolveCanvasDeep` had an early return that contradicted its own comment and skipped the
  shadow-root fallback.
- A zero-size wrapper no longer prunes its visible children out of the affordance map; `zeroSize:
  true` marks a control that is operable but occupies no box (the accessible file-input pattern).
- The `tosiAgent` tier no longer degrades silently *and* mislabels itself; unexpected shapes warn,
  and `agentSurfaceVersion` is reported so a bug report can name it.
- WebSocket `maxPayloadLength` is explicit (64 MB). Bun's default drops an oversized frame and
  closes the socket, which surfaced as "the browser widget disconnected" while the tab was fine.
- `haltija --private` without `--port-file` crashed with `ReferenceError: tmpdir is not defined`
  ([#17](https://github.com/tonioloewald/haltija/issues/17)) — shipped dead in **nineteen** tagged
  releases, v1.4.1 through v1.11.3.
- `hj navigate file://…` no longer wedges the desktop app. It cannot inject the widget there, so
  the tab disconnected permanently — and `navigate` reported `success: true`, because the navigation
  genuinely happened. The next command failed with a generic "No browser connected", and `hj tabs
  open`, the obvious recovery, needs a connected browser. Now refused **in the desktop app** with
  the HTTP workaround in the message; `file://` still works under `--headless`.
- `hj <anything on Object.prototype>` no longer crashes or runs the wrong command. `hj toString`
  died inside node's own bootstrap; `hj constructor` silently ran `hj console`, because suggestions
  matched on a shared three-character stem. Lookup tables keyed by user input are now
  prototype-less, and a suggestion must be a whole command that prefixes what you typed.
- `queryAllDeep` threw on very large pages: `push(...matches)` passes every match as an argument and
  the engine caps that (measured — 120k fine, 200k `RangeError`). The failure scaled with page size,
  so it appeared only on the documents most worth inspecting.
- The schematic legend could overwrite the image it describes, where an artifact path had no
  extension. Latent rather than live, and now impossible by construction rather than by that
  invariant holding.
- Docs state where the map walk **stops** — closed shadow roots (which nothing can pierce), iframes,
  opaque media, `maxNodes` truncation — so a childless node can be told from a genuinely empty
  element. Related: `pierceShadow` and `pierceFrames` **default to true**; the docs implied opt-in.

### Guards, because most of the above should have been caught

- `bun run build` now type-checks the shipped `bin/*.mjs` and fails on undefined identifiers. That
  is the #17 class exactly: `node --check` parses it happily and it dies at run time.
- The Playwright suites are type-checked too. They were excluded from the only type check in the
  build, which made 116 tests the least-checked code in the repo.
- A declarative invariant asserts every command whose parser handles flags is registered in
  `KNOWN_FLAGS`. It found the ten dead flags above.
- Every handler is asserted against its schema in **both** directions: nothing an endpoint
  declares may be dropped, and nothing a handler reads may be undeclared. The first version of
  that check covered `/map` alone — which is precisely how `/type` and `/key` went out broken in
  the release that fixed `/map`. **A guard written for one instance of a class does not guard the
  class.** The read-direction half was added after a dependency bump began enforcing
  `additionalProperties: false` and turned nine undeclared-but-working fields on
  `/recording/generate` into a 400 on a documented endpoint.
- Running the unit suite **deleted the developer's screenshots** older than 24 h — production prune
  defaults, no test seam. Fixed, and CI now fails if the suite touches the real artifact directory.
- Two Playwright suites still held fixed ports with unconfirmed teardown, so an interrupted run
  poisoned every later run with an EADDRINUSE stack that read as a code bug.

## 1.11.3

Patch. Test infrastructure — no behaviour change.

### New: distribution-parity lane

haltija ships the same CLI twice: `bin/hj.mjs` in the npm package, and `dist/hj.js` as a single
bundled file installed to `~/.local/bin/hj`. They report the same version, so nothing signalled when
they diverged — and in 1.11.0 they did, which is how an adopter verified a readiness probe against a
real repro and still shipped a no-op ([#14](https://github.com/tonioloewald/haltija/issues/14)).

A lane now runs **both artifacts** and diffs what a consumer can observe: version, command list,
stdout bytes, exit codes, and error hints. Mutation-tested rather than assumed — reintroducing each
original bug (bundle without hints; advisory text on stdout) makes it fail.

## 1.11.2

Patch. Four field reports from tosijs-3d and tosijs-ui, all confirmed.

### Fixed: `--canvas` couldn't reach a canvas in a shadow root ([#15](https://github.com/tonioloewald/haltija/issues/15))

Which is where every component-based renderer puts it — so the exact-pixels escape hatch failed on
exactly the pages where pixels are the only thing worth looking at. Canvas resolution now pierces
shadow DOM and accepts every shape someone would reasonably write:

```bash
hj screenshot --canvas "tosi-b3d canvas"       # descendant, crossing the boundary
hj screenshot --canvas "tosi-b3d >>> canvas"   # explicit piercing form
hj screenshot --canvas "canvas"                # found inside shadow roots too
hj screenshot --canvas                         # no selector: the largest canvas on the page
```

A genuine miss now lists the canvases that *do* exist, with working selectors. The **schematic**
embeds shadow-root canvases as well — previously it silently showed none on these pages.

### Fixed: advisory hints were printed to stdout ([#14](https://github.com/tonioloewald/haltija/issues/14))

A dim hint line was appended to **stdout** after JSON output, so `JSON.parse(await $\`hj windows\`)`
threw — and an adopter's readiness probe fell into an open catch and silently did nothing. All
advisory text is on stderr now; stdout is the data channel.

Two related fixes from the same report:

- **`hj <cmd> --help` now describes that command** instead of falling through to global help, which
  read exactly like "unknown command" (a reporter concluded `doctor` and `map` didn't exist in their
  build). haltija's own error messages recommend this form, so the remedy we printed was broken.
- **The standalone `hj` bundle now carries its hints.** They were read from a sibling `hints.json`,
  which doesn't exist next to `~/.local/bin/hj` — so two distributions reporting the same version
  produced different output. Hints are compiled in, like the version and semver helpers.

### Fixed: contrast false positives on text-less ancestors ([#13](https://github.com/tonioloewald/haltija/issues/13))

A container propagates `color`/`background` but has no font size, so `large` is *unknowable* —
defaulting it to false held it to 4.5:1 and manufactured failures for text that passes as large on
the child that actually renders it. About half the findings on a typical page. Only elements with
their own direct text are graded now.

## 1.11.1

Patch, per the rule that a minor bump waits for a cleared backlog and a nine-lens review.

### Fixed: contrast audit noise

Two sources of false findings, fixed before anyone acts on a long list of them:

- **Containers with no text of their own were flagged.** A `<div>`/`<form>` inherits a colour but
  displays nothing, so a "failure" there is noise. Only elements that actually render text, a label
  or a value get a verdict now.
- **Text over a `background-image`** (gradient, photo) was judged against whatever background-*color*
  sat beneath it — which can be wrong in either direction. Those are now reported as
  `colors.uncertain` rather than asserted as pass or fail.

An audit people learn to skim is worth nothing, so the bar is: only claim what can be justified.

### Per-tab routing, by declaration ([#1](https://github.com/tonioloewald/haltija/issues/1), [#2](https://github.com/tonioloewald/haltija/issues/2))

cwd routing gets a command to the right *server*; which **tab** answers then fell back to focus, so
two projects on a shared server could drive each other's pages. Ranking tabs by "this origin looks
like your project" was rejected twice — there's no reliable origin→directory map, and a
usually-right guess reintroduces the silent misroute cwd routing exists to prevent.

So the project declares it. A `.haltija.json` at the project root:

```json
{ "origins": ["https://localhost:8030", "http://localhost:3000"] }
```

…and `hj`, run anywhere inside that project, pins commands to a connected tab on one of those
origins regardless of focus. **Entirely opt-in** (no file = unchanged behaviour) and it never
guesses: if you declared origins and no connected tab matches, `hj` says so loudly instead of
quietly driving another project's page — and refuses outright under `--strict`. `HALTIJA_ORIGINS`
overrides for one-off shells and CI.

### `hj screenshot --schematic`

Ask for the schematic even when real capture *is* available — it's cheaper, deterministic, and
carries the contrast audit. Canvases are still embedded as real pixels.

## 1.11.0

### Errors now tell you what to do

Following the tjs lesson that an error's job is the next action, not the diagnosis:

- **"Element not found"** branches on what you passed. A stale **ref** explains that refs are only
  valid while the element is in the DOM and to re-run `hj tree` (or target by text, which survives
  re-renders); a **selector** gets the recovery order — `hj map`/`hj tree` to see what's there, the
  hidden-elements rule, prefer `:text()`/`[data-testid]` over structural selectors, and `hj wait` if
  the page is still loading.
- **Unknown-action errors list the valid actions** instead of only rejecting yours.
- **"No active recording" / "No selection available" / "url is required"** now say how to reach a
  valid state.
- **Schema-validation failures** carry a `hint` with the CLI form and a runnable example body — and
  `hj` now prints `hint` on errors, which it previously discarded, so the teachable half reached
  nobody.

### Fixed: six endpoints were missing from every generated doc

All three doc generators iterated a hardcoded category list and silently dropped anything not in it,
so every `/network/*` and `/dialog/*` endpoint appeared in **no** generated documentation. They now
append unlisted categories, so a new category can't vanish.

### New: a docs-coverage gate

`docs-drift` catches generated files going stale against the schema; it can't catch a feature
shipping that the prose never mentions — which is how `hj map`, `--canvas` and `hj shutdown` all
shipped undiscoverable. A test now asserts every public endpoint reaches the reference and
`llms.txt`, every agent-facing command is named in `SKILL.md`, and headline capabilities are
explained rather than merely listed — failing with exactly what to add.

## 1.10.0

### New: a screenshot you can't take now degrades to a labelled schematic

In a plain browser with no desktop app and no screen-share grant, `hj screenshot` used to just fail.
It now returns a **schematic** of the page instead — and because canvases need **no permission**, any
`<canvas>` is embedded as **real pixels** inside it. For a 3D app or a chart that's the actual visual
content, so the substitute is genuinely useful rather than a consolation prize.

Labelled three ways, because a schematic quietly standing in for a screenshot would be exactly the
plausible-but-wrong result this tool exists to prevent: `source: "schematic"`, a `warning` naming
both routes to real pixels, and a red banner burned across the image. `--no-fallback` restores the
hard error, and `--strict` turns the warning into a non-zero exit.

### New: the schematic surfaces contrast problems

The schematic is drawn in the **page's own colours** — element background as fill, border as stroke,
text colour for the caption — so a control the user can barely read is a box you can barely read.
Poor contrast shows itself instead of hiding in a JSON blob. It's machine-checkable too: DOM-tier
nodes carry `colors: {fg, bg, contrast, passes}` and a `contrastFail` string when they miss WCAG AA.
(The verdict is drawn in legible red on purpose — a warning about unreadable text mustn't itself be
unreadable.)

### Fixed: the widget was served without a charset

`Content-Type: application/javascript` carried no `; charset=utf-8`, so browsers parsed
`component.js` as Latin-1 and **every non-ASCII string literal in the widget was corrupted at parse
time** — em-dashes, `×`, `·`, and the `⟷`/`⟵` binding-arrow legend. The bytes on disk were always
valid UTF-8; the browser was mis-decoding them. Fixed on all five JS responses.

## 1.9.0

### New: `hj map --image` — the map as a rasterized schematic

Renders the affordance map as a PNG: one labeled box per control, nested by structure, each showing
its handle (`@ref` or `#index`) so the picture doubles as an **index** — glance at it, pick a
target, act on that one record.

It has to be a **bitmap** to be worth anything: an image of text costs a vision encoder far fewer
tokens than the same text tokenized, but that applies to rendered pixels, not to SVG markup (which
is just text tokens, and worse than the JSON it would replace). Rasterized in the browser, so there
is no new dependency.

**The win is density-dependent, and the response says so rather than assuming.** An image costs
~1000–1600 vision tokens regardless of content, so a small page is cheaper as JSON; the image pays
off once the map is large. `cost.approxJsonTokens` reports the JSON size for that page so the choice
is measurable. The schematic is also deterministic, which makes a diff between two runs a regression
a human can see.

## 1.8.0

### New: `hj map` — what can I interact with, and what is it wired to?

An affordance map of the page. Usually a better first move than `hj tree` or a screenshot when
you're deciding what to *do*: structural, deterministic (no fonts/theme/viewport/animation timing),
and dense — a small page is a few hundred bytes (~100 tokens) against ~1–1.5k vision tokens for a
screenshot.

Two tiers, and the response always says which one produced it:

- **`source: "tosi-agent"`** — when the page exposes an agent surface (`globalThis.tosiAgent`, a
  tosijs app calling `enableAgentInterface()`), the map is the app's **own wiring records**, passed
  through unchanged. Those carry what the DOM cannot: which state path each control is bound to and
  in which **direction** (`⟷` two-way/user-writable, `⟵` display-only, absent = static), the handler
  path each event calls, and the callable actions. Act through the paths rather than synthesizing
  input — `hj eval "tosiAgent.write('app.filter','milk')"` — and note that writing a `⟵`
  display-only path via the DOM won't stick, which is exactly the "I typed into it and nothing
  happened" trap.
- **`source: "dom"`** — any other page: structural, visible-only, each node carrying a `ref` for
  `hj click <ref>`. Labelled an approximation with **no** binding provenance, so it can't be
  mistaken for real wiring.

Credit to the tosijs agent for the idea (#12).

## 1.7.0

### New: capture a `<canvas>` directly — `hj screenshot --canvas <selector>`

Reads the canvas's own pixels (`toDataURL`) instead of capturing the screen. For a WebGL scene
(Babylon/three.js) or a UI rendered into a texture that means **exact pixels at native resolution,
no screen-share grant, no desktop app required** — and it works even when the canvas is scrolled
out of view or the tab isn't frontmost. Takes the same `--scale`/`--format`/`--max-width`/file
options as any screenshot.

It also handles the trap that makes naive canvas capture untrustworthy: a WebGL context clears its
drawing buffer after compositing unless created with `{ preserveDrawingBuffer: true }`, so
`toDataURL` can hand back a **blank image with no error**. Haltija samples the result and returns a
`warning` explaining the likely cause instead of a silent empty picture — and deliberately doesn't
cry wolf: a canvas with real content warns not at all, and a uniform *opaque* colour (which may be a
perfectly legitimate solid background) gets a softer note than a fully transparent one. A canvas
tainted by cross-origin textures returns a clear CORS error rather than crashing.

### New: adopter-context test lane

The suite now includes tests that reproduce the *dirty machine* adopters actually have — a server
already running with zero windows, two projects in different directories each expecting their own,
and ambiguous targeting from an unrelated directory. Every field bug this project has shipped lived
in that gap, invisible to a suite that starts from nothing.

## 1.6.1

Makes haltija's detection reachable by automation ([#8](https://github.com/tonioloewald/haltija/issues/8),
[#11](https://github.com/tonioloewald/haltija/issues/11)).

haltija already *detects* the situations that wreck a test lane — the wrong project's browser, a
hidden tab returning stale results, a server with nothing to drive. It only ever **warned on
stderr**, so scripts consumed plausible-but-wrong results and failed much later, pointing at the
caller's own code.

### New: `ready` — "server is up" is not "server is drivable"

`/status` and `/windows` now return **`ready`**: true when at least one top-level tab is connected.
A server running with *zero* windows answers `/status` 200, so an adopter's reuse probe skipped
starting its own browser and then had nothing to navigate. Gate a lane on `ready`, not on the 200.

### New: `hj doctor`

One-command preflight that **exits non-zero**: server reachable → a tab is connected → the target
isn't ambiguous → tabs aren't all hidden → versions aligned. `--json` for machine-readable output.
Use it as the wait-loop condition in CI.

### New: `hj --strict` / `HALTIJA_STRICT=1`

Turns the advisory warnings into **non-zero exits**, and refuses to print a suspect result to
stdout at all — a script must not consume a value that may be wrong. A warning is the right default
for a human at a prompt and the wrong one for a lane.

### Fixed

- **Warning de-duplication silently defeated strict mode.** The server withheld a repeated warning
  entirely, so the first command in a lane failed and every later one within the cooldown passed.
  The server now always reports the condition and marks repeats (`warningRepeated`); de-dup is a
  presentation concern, so `hj` stays quiet on a repeat while `--strict` fails on any warning.

## 1.6.0

Consolidating release: rolls up everything from 1.5.2–1.5.7 (the last npm-published version was
1.5.4) and adds the fixes from a full nine-lens pre-release review of the whole span.

**Highlights since 1.5.4** (see the per-version entries below for detail):

- **`--private --app` teardown** (1.5.5, #7) — private Electron no longer orphans: skips the
  single-instance lock, self-terminates when its spawner dies, `hj shutdown` tears it all down.
- **Console capture** (1.5.6) — uncaught exceptions, unhandled rejections, and `console.error(Error)`
  messages/stacks are now captured (all were previously dropped).
- **Server picker** (1.5.7) — `hj servers` lists every live server; the desktop app is reachable as
  `hj --name desktop`.

**Review-driven fixes in this release:**

- **`hj shutdown` no longer orphans a running desktop app.** It refuses (with a clear message —
  quit the app from its window) instead of killing just the embedded server and leaving the window
  on screen with dead tabs. `--private` instances still tear down fully.
- **`--name desktop` is reserved** — a normal server can no longer claim it and clobber the desktop
  app's registry entry.
- The uncaught-error listeners are removed on widget disconnect (no leak across re-injection).
- `hj ls` is now an alias for `hj servers` (was `hj tree`); the old alias is gone.
- Added tabs-focus regression tests and `hj servers` / `hj --name desktop` / `hj shutdown` to the
  generated docs and the agent skill.

## 1.5.7

Pick between coexisting servers.

When a normal haltija server and the Electron desktop app both ran, there was no way to see them or
target the app — it was unregistered, invisible to `hj where` and the registry.

- **`hj servers`** (alias `hj ls`) lists every live server: registry entries, the probed defaults
  8700/8701, and this shell's target — with port, name, version, tab count, whether it's the
  desktop app, and a `▸` on the one `hj` would drive.
- **The desktop app is now reachable as `hj --name desktop`.** Its public server registers under
  the reserved name `desktop`, but *cwd-less* — so it's nameable without ever hijacking cwd routing.
  (The internal chrome server stays unregistered; a `--private` app registers nothing.)

## 1.5.6

`hj console` now captures the errors that actually matter.

It intercepted `console.*` calls, but the most important errors slipped through: an **uncaught
exception** (`throw`) and an **unhandled promise rejection** were never captured (no `window`
error / `unhandledrejection` listener), and `console.error(new Error(...))` recorded `{}` because
`JSON.stringify` drops an Error's message and stack. A page could be throwing on every action while
`hj console` showed it clean.

- Uncaught exceptions and unhandled rejections are now captured as `error` entries, with the real
  stack. The `error` listener uses the capture phase, so failed resource loads (img/script/…) are
  seen too.
- Error objects serialize to `{name, message, stack}` (at any depth), so the message survives.
- Note: capture begins when the widget is injected, so errors thrown *before* injection are only
  caught by the desktop app (which injects at document-start).

## 1.5.5

`--private` now really is "torn down with the run" ([#7](https://github.com/tonioloewald/haltija/issues/7)).

The private Electron instance used to survive teardown — holding Electron's single-instance lock (so
the **next** `--private` run failed with "Another instance is already running") and leaking a process
per run. Fixed three ways, all verified with real Electron:

- **A private run never takes the single-instance lock.** Private instances are isolated on ephemeral
  ports and meant to run concurrently / back-to-back, so an orphan can no longer block the next run,
  and two private runs coexist.
- **The private Electron self-terminates** when its spawner dies (even via SIGKILL) or on
  SIGTERM/SIGINT. It reparents to launchd, so it watches the launcher's pid (`HALTIJA_SPAWNER_PID`)
  and calls `app.quit()` — which reaps its own helper processes, unlike an external tree-kill.
- **`hj shutdown` / `hj quit`** (and `POST /shutdown`) on a private-desktop instance tears down the
  whole thing — Electron and its servers — for a deterministic end-of-run teardown.

## 1.5.4

The `hj tabs open` client-less-tab trap now explains itself ([#5](https://github.com/tonioloewald/haltija/issues/5)).

Outside the desktop app, `hj tabs open <url>` has no tab API, so it falls back to `window.open()` —
and that new tab has **no haltija widget** unless its page injects one. So the server never hears
from it, it doesn't appear in `hj tabs`, and commands can't reach it (they go to the focused widget
tab). It presents as "the tab opened fine but every command goes somewhere else" — indistinguishable
from a routing bug.

- The fallback response now carries a `reason`, promoted to a top-level `warning` that `hj` prints
  on stderr — at the one moment the client-less tab is created.
- The `/tabs/open` schema and `SKILL.md` now state plainly that only widget-injected tabs are
  controllable and appear in `hj tabs`, so a non-responding tab is the first thing to check.

## 1.5.3

Discoverability fix for the two CI browser engines ([#6](https://github.com/tonioloewald/haltija/issues/6)).

Both `--headless` and `--ci` said "for CI" with no hint that they drive **different** engines:
`--headless` is Playwright Chromium (and needs the `playwright` package), while `--ci` / `--app` /
`--private --app` drive Electron and need no Playwright. An agent picked `--headless`, hit
"Playwright not installed", and wrongly concluded haltija's CI mode is just a Playwright wrapper.

- `hj --help` now names the engine per mode and adds a "Choosing a CI engine" block; `--private` is
  clarified as an *isolation* modifier that pairs with either engine (not "pair with `--headless`").
- The "Playwright not installed" error points at the Electron path (`--ci` / `--private --app`) as
  the no-Playwright alternative.
- `llms.txt`, `docs/CI-INTEGRATION.md`, and `SKILL.md` get an honest "which engine?" framing:
  it's Electron vs Playwright (neither is bundled), and the real reason to choose Playwright is
  multi-engine coverage (Firefox/WebKit), not the words "for CI".

## 1.5.2

Two follow-ups from the 1.5.0 review, both about the multi-tab experience on a shared server.

### Fixed

- **`hj tabs focus <id>` no longer times out** ([#4](https://github.com/tonioloewald/haltija/issues/4)).
  It was dispatching a `focus` command to the browser, routed to the *focused* tab rather than the
  target, so nobody answered — and even routed correctly, a backgrounded tab can't raise itself.
  Focus is now a **server-side** routing change: it validates the tab and points untargeted commands
  at it, returning instantly (unknown tab → a clean error, never a timeout). It does not physically
  raise the tab; to pin a single command use `--window <id>`. "Focus follows the visible tab" still
  applies when you physically switch tabs — that's genuine intent that should win over a stale pin.

### Changed

- **The hidden-tab / focus-ambiguity warnings are de-duplicated within a short (15s) cooldown**, so
  a burst of commands from one agent doesn't repeat the same block every time. A *changed* condition
  (different tab, newly-hidden tab, a new origin on the server) always re-warns; the cooldown
  re-arms rather than suppressing forever. Set `HALTIJA_NO_TAB_WARN=1` to silence them entirely.

## 1.5.1

Low-risk follow-ups from the 1.5.0 pre-release review — the two new "instrument must not lie"
warnings now reach more of the surfaces where they matter.

### Fixed

- **The hidden-tab / focus-ambiguity warning is no longer dropped on the paths where it's most
  useful.** It's now attached on the **timeout** path — a hidden tab whose rAF-driven `eval` never
  resolves now returns a `Timeout` that *explains* it may be asleep, instead of a bare timeout —
  and preserved by the `hj find` / `hj form` handlers, which previously reshaped the response and
  lost it. (`hj screenshot` already carried it; `hj call` intentionally still returns the raw value
  with no envelope.)

### Internal

- Extracted the `hj --window <id>` argument handling into a pure, unit-tested helper
  (`bin/arg-utils.mjs`), covering both the leading and trailing positions — the leading form was
  the escape hatch that broke in 1.4.0, and it now has a regression test.
- A private-app startup that fails to learn its ephemeral port no longer leaves its temp port-files
  behind.

## 1.5.0

Completes the **private-automation** feature (`--private`) begun in 1.4.1 — now for the Electron
app as well as headless — and adds two **"the instrument must not lie"** guards so a command that
lands on the wrong or sleeping tab says so instead of returning a plausible-but-wrong answer.

### New: `--private --app` — isolated Electron automation ([#1](https://github.com/tonioloewald/haltija/issues/1))

`--private` gave headless runs an isolated server + browser on an ephemeral port. `--private --app`
extends that to the desktop app: it spawns its **own** public and internal servers on ephemeral
ports (never 8700/8701), drives its **own** browser, writes the public address to `--port-file`,
and never sees, adopts, registers, or touches the shared interactive channel. The app's port
constants are now resolved *after* the private servers report their ephemeral ports, so every
downstream use — widget injection, `/status`, content tabs — follows the ephemeral instance.

### New: hidden-tab warning ([#3](https://github.com/tonioloewald/haltija/issues/3))

A backgrounded tab **answers** — `hj eval 'document.querySelectorAll("x").length'` returns `0`, not
a timeout — because browsers stop `requestAnimationFrame` and throttle timers in a hidden tab, so
anything mounted by rAF/IntersectionObserver never ran. The page looks broken when it's merely
asleep. When a command is routed to a tab that reported itself hidden, the result now carries a
warning that the number can be plausible-but-wrong, with how to target a visible tab.

### New: focus-ambiguity warning ([#2](https://github.com/tonioloewald/haltija/issues/2))

cwd routing gets an untargeted `hj` command to the right shared *server* and then stops — which
*tab* answers falls back to focus. So two agents each staying in their own project can drive each
other's pages once both have a tab on the shared server. When a command isn't pinned to a window
and the server spans more than one origin, the result now warns that *focus*, not your directory,
chose the tab — and lists the other tabs as `--window` pins. It deliberately does **not** guess
which tab is "yours" (there's no reliable origin→directory map); ranking waits for one that can
justify itself.

### Fixed

- **`hj --window <id> <cmd>`** — the documented leading form printed the usage banner instead of
  targeting the window (`--window` wasn't pre-parsed like `--port`/`--name`). Both positions work now.
- **Desktop-spawned servers get their port** via the env the server actually reads
  (`HALTIJA_PORT`/`DEV_CHANNEL_PORT`, not `PORT`) — the app couldn't control its servers' ports before.

## 1.4.1

Five cross-project bugs, all of the same shape: **haltija reaching out and disrupting a healthy
peer.** If you run more than one project on a machine, this is the release that stops your
browser channel vanishing.

### Behavior changes (no API breaks)

Nothing was removed or renamed — no endpoint, export, or flag — so nothing should fail to compile
or resolve. Two *runtime* behaviors changed, and in both the old behavior was the bug:

- **The desktop app attaches to an existing server instead of replacing it.** If you relied on a
  launch always giving you a pristine embedded server, set `HALTIJA_SERVER_MODE=builtin`.
- **`--https` (https-only) now exits if it cannot bind its port**, instead of silently starting on
  an ephemeral one. The old "success" produced a channel no widget could reach.

### New: `--private` — isolated automation instances ([#1](https://github.com/tonioloewald/haltija/issues/1))

haltija plays two roles that were conflated. A **shared interactive** browser on the default port
is a feature — whatever window is focused is what `hj` drives, across projects. But **ephemeral
automation** (a test lane that spawns a browser, drives fixed pages, and exits) was consulting
that shared server and, if any was reachable, *adopting and navigating it* — so one project's
doc-test lane yanked another project's live browser to different pages, and then failed on a
timeout. Intermittent and baffling, because it only bit when a foreign haltija happened to be up.

`haltija --private` (pair with `--headless`) is isolated by construction:

- binds an **ephemeral port, never 8700** — it can't collide with or be mistaken for the shared server;
- is **not registered** in the shared registry, so interactive `hj` / cwd-routing can't adopt it;
- **never reaches out** — it retires nothing and touches no other server;
- **reports its address** on stdout (`HALTIJA_PRIVATE_READY {json}`) and to `--port-file` — since
  it's not in the registry, that's how you find it.

A consumer's test lane should request a private instance and drive *that* by the port it reports,
instead of an unscoped `hj windows` check that races whatever else is on the machine.

### Fixed: the desktop app killed other projects' channels

Its default was to stop any server on 8700/8701 and start fresh — so launching the app (`bunx
haltija`, an `hj` auto-launch, `--ci`, the integration test) silently took down a live channel
another project was using, and made its widget vanish. It now **attaches to a healthy existing
server and says so**. Force the old behavior with `HALTIJA_SERVER_MODE=builtin`.

### Fixed: a half-dead `--both` channel (HTTPS silently on the wrong port)

When the HTTPS port was busy (a fast restart racing the previous server), the HTTPS side quietly
fell back to an **ephemeral** port. But a widget on an https page connects to the *known* port —
so 8701 sat empty, the page couldn't connect, and the server looked healthy because HTTP was fine.
HTTPS now retries its intended port and, failing that, **fails loudly** rather than relocating;
the startup banner never advertises a port it didn't bind.

### Fixed: silent HTTP port relocation

When the wanted HTTP port was taken, the server bound an ephemeral one without a word — so a
caller probing a fixed port had no idea why nothing was there. It now says
`<port> was taken; bound HTTP on <n> instead. Find it with \`hj where\`.`

### Fixed: the test suite disrupted other servers

`bun test` bound fixed 87xx ports — the range real servers live in — and on a collision would
`POST /shutdown` whatever was there, including another project's channel. The suite now uses
high, per-process-unique ports and can never stop a server it didn't start.

### Docs

A "tab that reads as unreachable" troubleshooting section in `DOCS.md` and `llms.txt`: a hidden,
backgrounded, minimized, or occluded tab (and an active WebXR session) suspends
`requestAnimationFrame` and throttles timers, so the tab can stop answering even though the page
is fine. Bring it forward, or target it explicitly with `hj --window <id>`.


## 1.4.0

**`hj` now routes to the server that owns your current directory.** If you run more than one
project, this changes where your commands go — for the better, but read the first section.

### Fixed: `hj` drove the wrong browser across projects

`hj` never looked at your working directory. Every invocation, in every project, fell back to
port 8700 and drove whatever browser was focused there — silently, with no error. The only way
to target a project's own server was per-shell environment variables that agents spawning fresh
shells routinely lose.

Servers now record the directory they were started in, and `hj` picks the live server whose
directory is the nearest ancestor of your cwd. Inside a project with its own server, plain
`hj tree` just works — no flags, no env vars.

- Falling back to the shared default port while other servers are running now **warns** on
  stderr instead of quietly misrouting.
- **`hj where`** tells you which port you're targeting, *why* it was chosen, and what's alive
  there. Reach for it first when a command seems to hit the wrong page.
- Precedence is unchanged and still wins: `--port` > `--name`/`HALTIJA_NAME` > `HALTIJA_PORT` >
  `DEV_CHANNEL_PORT` > cwd match > port 8700.

### Fixed: a stale server could hand every project an old `hj`

`hj` is a single binary on your `PATH`, and every haltija server used to overwrite it on
startup — so the last server to boot decided which `hj` *every project on the machine* ran. One
forgotten `bunx haltija@beta` could silently downgrade the CLI for an unrelated, up-to-date
project.

- A **symlinked `hj` is never touched.** Point it at your own build and it stays put.
- Servers **only bootstrap or repair** `hj` — they write it when nothing is there, or when
  what's there is strictly older. They never downgrade it, and never rewrite it just because
  the bytes differ. To find out what's installed they ask it (`hj --version`).
- **`hj --version`**, and `hj` now warns when its version differs from the server it's driving.
- `HALTIJA_NO_INSTALL=1` opts out of the install entirely.

### New: pre-1.4.0 servers are retired on startup

Older servers have none of the guards above and cannot be fixed in code that already shipped, so
a 1.4.0+ server **asks** any haltija server **below 1.4.0** to stop when it starts, and says what
it did. Retirement is `POST /shutdown` — an endpoint every haltija has understood since 0.1.7 —
so it needs no process IDs and does no killing.

This is deliberately narrow: it never stops a peer (1.4.0 and 1.4.1 coexist, and once 1.3.x is
gone it never fires again), never touches a running desktop app, and never touches anything it
cannot identify as haltija. When it can't stop a server, it complains rather than failing
silently.

`HALTIJA_NO_RETIRE=1` opts out. See "Housekeeping" in the README.

### Also

- HTTPS-only servers no longer advertise an HTTP port they aren't listening on.
- Every REST response carries `X-Haltija-Version`.
- **`hj` exits non-zero when an operation fails** (`success:false`) — not just with `--json`, but on action commands too (`hj click`, `navigate`, `key`, …). A click that didn't land, or any command with no browser connected, now exits 1 instead of 0, so an agent checking the exit code can't read a failed step as success. (Commands with their own human formatting were already this way; this closes the gap for the rest.)
- `HALTIJA_REGISTRY_DIR` overrides the instance-registry location.
- `hj` no longer auto-spawns a server against an **explicitly targeted** port (`--port`/`--name`/`HALTIJA_PORT`) or under `--no-launch` — a read-only command against a server you manage will not start a colliding one; it errors instead. Auto-spawn remains only for the bare default port.

### Platform

macOS and Linux. Native Windows is not supported — use WSL, where all of this works unmodified.
