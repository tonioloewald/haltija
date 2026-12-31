#!/usr/bin/env node
/**
 * Haltija CLI
 * 
 * Usage:
 *   npx haltija                 # Launch desktop app (or server if electron unavailable)
 *   npx haltija --server        # Server only (for CI, headless, bookmarklet usage)
 *   npx haltija --app           # Explicitly launch desktop app
 *   npx haltija --https         # Start HTTPS server (auto-generates certs)
 *   npx haltija --headless      # Start with headless Chromium (for CI)
 *   npx haltija --setup-mcp     # Configure Claude Desktop integration
 *   npx haltija --help          # Show help
 */

import { spawn, execSync as execSyncImported } from 'child_process'
import { existsSync, readFileSync, writeFileSync, mkdirSync, readdirSync, rmSync } from 'fs'
import { homedir, platform, tmpdir } from 'os'
import { fileURLToPath } from 'url'
import { dirname, join } from 'path'
import { stalePrivateEntries, pidIsAlive } from './private-state.mjs'
import { mcpServerPath, mcpServerCommand, staleMcpEntry } from './mcp-locate.mjs'
import { DEFAULT_HTTP_PORT } from './ports.mjs'

const __dirname = dirname(fileURLToPath(import.meta.url))
const serverPath = join(__dirname, '../dist/server.js')

const args = process.argv.slice(2)

// Colors for terminal output
const green = (s) => `\x1b[32m${s}\x1b[0m`
const yellow = (s) => `\x1b[33m${s}\x1b[0m`
const red = (s) => `\x1b[31m${s}\x1b[0m`
const bold = (s) => `\x1b[1m${s}\x1b[0m`
const dim = (s) => `\x1b[2m${s}\x1b[0m`

if (args.includes('--help') || args.includes('-h')) {
  console.log(`
${bold('haltija')} - Browser control for AI agents

Usage:
  haltija [options]

Modes: ${dim('(the browser ENGINE differs — see "Choosing a CI engine" below)')}
  ${dim('(default)')}       Launch desktop app if electron available, otherwise server
  --app           Explicitly launch desktop app (Electron — Chromium)
  --server        Server only; bring your own browser (inject the widget). For bookmarklets/CI-lite
  --headless      Headless Chromium via ${bold('Playwright')} (needs the 'playwright' package) — for CI
  --ci            CI mode: ${bold('Electron')} app + wait-ready + sandbox off. No Playwright. Recommended for CI

Options:
  --http          HTTP only on port 8700. NOT the default, and it degrades the SHARED
                  channel: https:// pages on this machine then cannot connect at all (#32)
  --https         HTTPS only on port 8701 (auto-generates certs)
  --both          Both HTTP (8700) and HTTPS (8701) — this is the DEFAULT
  --headless-url <url>  URL to open in headless browser (default: none)
  --snapshots-dir <path>  Save snapshots to disk (for CI artifacts)
  --docs-dir <path>       Directory with custom docs (*.md files)
  --port <n>      Set HTTP port (default: 8700)
  --https-port <n> Set HTTPS port (default: 8701 for the server on 8700, else ephemeral).
                  Like --port, naming a port CLAIMS it: a haltija server already holding
                  it is asked to stop, which ends its HTTP side too. Pick a free port.
  --token <value> Require X-Haltija-Token header on REST and ?token= on WebSocket
                  (default: off; sets HALTIJA_TOKEN). Without it, connections from
                  other machines are refused; this machine needs no token.
  --name <foo>    Register this server as <foo> in ~/.haltija/servers/ so
                  HALTIJA_NAME=foo hj <cmd> can resolve back to its port
  --force, -f     Restart even if server already running
  --wait-ready    Block until server + browser are ready (for scripts)
  --private       Isolated automation instance: own server on an EPHEMERAL port (never
                  8700), own browser, torn down with the run. Never sees/adopts/navigates
                  the shared interactive browser. Reports its address on stdout
                  (HALTIJA_PRIVATE_READY {json}) and to --port-file. This is an ISOLATION
                  modifier, not an engine: pair with --app (Electron, no Playwright) or
                  --headless (Playwright Chromium).
  --port-file <p> Write the (private) server's bound address as JSON to <p> when ready.
  --setup-mcp     Configure Claude Desktop MCP integration
  --setup-mcp-check  Check MCP configuration status
  --setup-mcp-remove Remove Haltija from Claude Desktop config
  --help, -h      Show this help

What this does to your machine (see "Housekeeping" in the README):
  - Installs the hj CLI into ~/.local/bin (never overwrites a symlink, never
    downgrades a newer hj). Disable with HALTIJA_NO_INSTALL=1.
  - Registers itself in ~/.haltija/servers/ so hj in this directory finds it.
  - On startup, stops any haltija server older than 1.4.0 that it finds — those
    versions overwrite the shared ~/.local/bin/hj on every boot. It will not touch
    a running desktop app, or any process it cannot identify as haltija.
    Disable with HALTIJA_NO_RETIRE=1.
  - Everything it does outside this project is logged to
    ~/.haltija/machine-actions.log and announced on stderr.

Environment Variables:
  HALTIJA_PORT             HTTP port (default: try 8700, else ephemeral)
  HALTIJA_NAME             Register this server under <name> for hj resolution
  HALTIJA_TOKEN            Shared-secret required on every REST + WebSocket request
                           (default: unset = this machine only, no auth)
  HALTIJA_NO_RETIRE        Set to 1: do not stop pre-1.4.0 haltija servers
  HALTIJA_NO_INSTALL       Set to 1: do not install hj into ~/.local/bin
  HALTIJA_NO_SKEW_WARN     Set to 1: silence hj's version-skew warning
  HALTIJA_NO_TAB_WARN      Set to 1: silence hidden-tab / focus-ambiguity result warnings
  HALTIJA_REGISTRY_DIR     Instance registry location (default: ~/.haltija/servers)
  DEV_CHANNEL_PORT         Legacy alias for HALTIJA_PORT
  DEV_CHANNEL_HTTPS_PORT   HTTPS port (default: 8701 for the server on 8700, else ephemeral)
  DEV_CHANNEL_MODE         'http', 'https', or 'both' (default: 'both')
  HALTIJA_CERTS_DIR        TLS certificate location (default: ~/.haltija/certs)
  DEV_CHANNEL_SNAPSHOTS_DIR  Directory to save snapshots (default: memory only)
  DEV_CHANNEL_DOCS_DIR       Directory with custom docs (default: built-in only)

Subcommands:
  haltija <command> [args]         Run API commands directly (see hj --help)
  haltija tree                     DOM tree with ref IDs
  haltija click @42                Click element by ref
  haltija type @10 Hello           Type text into element
  haltija eval document.title      Run JS in browser
  haltija status                   Server status

  Use 'hj' as a short alias: hj tree, hj click @42, etc.

Choosing a CI engine ${dim('(both need one external browser, but a DIFFERENT one):')}
  ${bold('Electron')} (Chromium, same engine the desktop app uses) — no Playwright:
    haltija --ci                   # recommended: Electron + wait-ready + sandbox off
    haltija --private --app        # + isolation (own ephemeral port, adopts nothing)
    ${dim('Electron is fetched via npx if not already installed.')}
  ${bold('Playwright')} Chromium — needs the 'playwright' package:
    npm i playwright && npx playwright install chromium
    haltija --headless             # single-engine; or --private --headless for isolation
    ${dim("Chromium only. For Firefox/WebKit, launch Playwright yourself: docs/TEST-IN-BROWSER.md.")}

Examples:
  haltija                          # Desktop app (or server fallback)
  haltija --app                    # Desktop app explicitly
  haltija --server                 # Server only (bring your own browser)
  haltija --server --https         # HTTPS server only
  haltija --ci                     # CI: Electron (no Playwright) + wait + sandbox off
  haltija --headless               # CI: Playwright Chromium (needs playwright)
  haltija --setup-mcp              # Configure Claude Desktop integration
`)
  process.exit(0)
}

// ============================================
// MCP Setup Functions
// ============================================

/** Get Claude Desktop config path based on platform */
function getClaudeDesktopConfigPath() {
  const home = homedir()
  switch (platform()) {
    case 'darwin':
      return join(home, 'Library', 'Application Support', 'Claude', 'claude_desktop_config.json')
    case 'win32':
      return join(home, 'AppData', 'Roaming', 'Claude', 'claude_desktop_config.json')
    case 'linux':
      return join(home, '.config', 'claude', 'claude_desktop_config.json')
    default:
      return join(home, '.config', 'claude', 'claude_desktop_config.json')
  }
}

/** Check MCP configuration status */
function checkMcpConfig() {
  console.log(bold('\nHaltija MCP Configuration Status\n'))
  
  const configPath = getClaudeDesktopConfigPath()
  const mcpPath = mcpServerPath()
  
  // Check Claude Desktop
  if (existsSync(dirname(configPath))) {
    console.log(green('✓') + ' Claude Desktop detected')
    console.log(dim(`  Config: ${configPath}`))
    
    if (existsSync(configPath)) {
      try {
        const config = JSON.parse(readFileSync(configPath, 'utf8'))
        const stale = config.mcpServers?.haltija && staleMcpEntry(config.mcpServers.haltija)
        if (stale) {
          console.log(red('✗') + ` Haltija's Claude Desktop entry is stale: ${stale}`)
          console.log(dim(`  Run: haltija --setup-mcp (it replaces the entry)`))
        } else if (config.mcpServers?.haltija) {
          console.log(green('✓') + ' Haltija is configured in Claude Desktop')
          console.log(dim(`  Command: ${config.mcpServers.haltija.command} ${config.mcpServers.haltija.args?.join(' ') || ''}`))
        } else {
          console.log(yellow('○') + ' Haltija is not configured')
          console.log(dim(`  Run: haltija --setup-mcp`))
        }
      } catch {
        console.log(yellow('○') + ' Config exists but could not be parsed')
      }
    } else {
      console.log(yellow('○') + ' Config file does not exist yet')
      console.log(dim(`  Run: haltija --setup-mcp`))
    }
  } else {
    console.log(yellow('○') + ' Claude Desktop not detected')
    console.log(dim(`  Install from: https://claude.ai/download`))
  }
  
  // Check MCP server
  if (mcpPath) {
    console.log(green('✓') + ' MCP server found')
    console.log(dim(`  Path: ${mcpPath}`))
  } else {
    console.log(red('✗') + ' MCP server not found')
    console.log(dim(`  In a haltija checkout, run: bun run build`))
  }
  
  // Check if server is running
  fetch(`http://localhost:${DEFAULT_HTTP_PORT}/status`, { signal: AbortSignal.timeout(1000) })
    .then(r => {
      if (r.ok) console.log(green('✓') + ` Haltija server is running on port ${DEFAULT_HTTP_PORT}`)
      else console.log(yellow('○') + ' Haltija server not running')
    })
    .catch(() => {
      console.log(yellow('○') + ' Haltija server not running')
      console.log(dim(`  Start with: haltija`))
    })
    .finally(() => {
      console.log('')
    })
}

/** Setup Claude Desktop MCP integration */
function setupMcp() {
  const mcpPath = mcpServerPath()
  if (!mcpPath) {
    console.log(red('Error:') + ' Could not find Haltija MCP server.')
    console.log('In a haltija checkout, run `bun run build` first; an installed package always has it.')
    process.exit(1)
  }
  
  const configPath = getClaudeDesktopConfigPath()
  const configDir = dirname(configPath)
  
  // Create config directory if needed
  if (!existsSync(configDir)) {
    console.log(dim(`Creating config directory: ${configDir}`))
    mkdirSync(configDir, { recursive: true })
  }
  
  // Read or create config
  let config = { mcpServers: {} }
  if (existsSync(configPath)) {
    try {
      config = JSON.parse(readFileSync(configPath, 'utf8'))
      if (!config.mcpServers) config.mcpServers = {}
    } catch {
      // Backup invalid config
      const backupPath = configPath + '.backup'
      console.log(yellow('Warning:') + ` Existing config invalid, backing up to ${backupPath}`)
      writeFileSync(backupPath, readFileSync(configPath))
      config = { mcpServers: {} }
    }
  }
  
  // Check if already configured
  const stale = config.mcpServers.haltija && staleMcpEntry(config.mcpServers.haltija)
  if (stale) {
    console.log(yellow('Replacing a stale Haltija entry:') + ` ${stale}`)
  } else if (config.mcpServers.haltija) {
    console.log(green('✓') + ' Haltija is already configured in Claude Desktop')
    console.log(dim(`  Config: ${configPath}`))
    console.log('')
    console.log('To reconfigure, first run: ' + bold('haltija --setup-mcp-remove'))
    process.exit(0)
  }
  
  // Add Haltija
  config.mcpServers.haltija = mcpServerCommand(mcpPath)
  
  try {
    writeFileSync(configPath, JSON.stringify(config, null, 2))
    console.log(green('✓') + ' Haltija configured successfully!')
    console.log(dim(`  Config: ${configPath}`))
    console.log('')
    console.log(bold('Next steps:'))
    console.log('  1. ' + yellow('Restart Claude Desktop') + ' to load the MCP server')
    console.log('  2. Start Haltija server: ' + dim('haltija'))
    console.log('  3. Connect browser and chat with Claude!')
    console.log('')
  } catch (err) {
    console.log(red('Error:') + ` Failed to write config: ${err.message}`)
    process.exit(1)
  }
}

/** Remove Haltija from Claude Desktop config */
function removeMcp() {
  const configPath = getClaudeDesktopConfigPath()
  
  if (!existsSync(configPath)) {
    console.log('Claude Desktop config does not exist.')
    process.exit(0)
  }
  
  try {
    const config = JSON.parse(readFileSync(configPath, 'utf8'))
    if (!config.mcpServers?.haltija) {
      console.log('Haltija is not configured in Claude Desktop.')
      process.exit(0)
    }
    
    delete config.mcpServers.haltija
    writeFileSync(configPath, JSON.stringify(config, null, 2))
    
    console.log(green('✓') + ' Removed Haltija from Claude Desktop config')
    console.log(dim(`  Config: ${configPath}`))
    console.log('')
    console.log(yellow('Restart Claude Desktop') + ' to apply changes.')
    console.log('')
  } catch (err) {
    console.log(red('Error:') + ` Failed to update config: ${err.message}`)
    process.exit(1)
  }
}

// ============================================
// CLI Subcommand Detection
// ============================================

import { isSubcommand, runSubcommand } from './cli-subcommand.mjs'
import { normalizeLauncherArgs } from './launcher-args.mjs'

// Check if first positional arg is a subcommand (not a flag, not a port number)
const firstNonFlag = args.find(a => !a.startsWith('-'))
if (firstNonFlag && isSubcommand(firstNonFlag)) {
  // Parse --port for subcommand mode. Priority: --port > HALTIJA_PORT > DEV_CHANNEL_PORT > 8700.
  let subPort = process.env.HALTIJA_PORT || process.env.DEV_CHANNEL_PORT || String(DEFAULT_HTTP_PORT)
  const subPortIdx = args.indexOf('--port')
  if (subPortIdx !== -1 && args[subPortIdx + 1]) {
    subPort = args[subPortIdx + 1]
  }
  // Collect args after the subcommand, removing --port <n>
  const subIdx = args.indexOf(firstNonFlag)
  const rawSubArgs = args.slice(subIdx + 1)
  const cleanSubArgs = []
  for (let i = 0; i < rawSubArgs.length; i++) {
    if (rawSubArgs[i] === '--port') { i++; continue }
    cleanSubArgs.push(rawSubArgs[i])
  }
  await runSubcommand(firstNonFlag, cleanSubArgs, subPort)
  process.exit(0)
}

// Handle MCP setup commands
if (args.includes('--setup-mcp')) {
  setupMcp()
  process.exit(0)
}

if (args.includes('--setup-mcp-check')) {
  checkMcpConfig()
  // Don't exit immediately - let the async fetch complete
  setTimeout(() => process.exit(0), 2000)
}

if (args.includes('--setup-mcp-remove')) {
  removeMcp()
  process.exit(0)
}

// Launcher mode from here on (subcommands took their own flags above). `--flag=value` is split
// in place, so every `args.indexOf('--flag')` below sees it; an unknown flag is said out loud.
{
  const { args: normalized, unknown } = normalizeLauncherArgs(args)
  args.splice(0, args.length, ...normalized)
  for (const flag of unknown) {
    console.error(yellow(`[haltija] unknown option ${flag} is ignored (see haltija --help)`))
  }
}

// Set up environment from args
const env = { ...process.env }

// Transport mode. The `else` branch deliberately sets NOTHING: the server defaults to `both`
// (#32a), and pinning `'http'` here would override that default while also looking to the server
// like a deliberate opt-out — so every plain `haltija` would print the #32d degradation warning
// about a choice the user never made.
if (args.includes('--https')) {
  env.DEV_CHANNEL_MODE = 'https'
} else if (args.includes('--both')) {
  env.DEV_CHANNEL_MODE = 'both'
} else if (args.includes('--http')) {
  // Explicit opt-out. The server warns that this degrades the shared channel for other projects.
  env.DEV_CHANNEL_MODE = 'http'
}

// HALTIJA_PORT is preferred; promote it to DEV_CHANNEL_PORT (the var the
// server actually reads) if --port isn't given.
if (env.HALTIJA_PORT && !env.DEV_CHANNEL_PORT) {
  env.DEV_CHANNEL_PORT = env.HALTIJA_PORT
}

const portIdx = args.indexOf('--port')
if (portIdx !== -1 && args[portIdx + 1]) {
  env.DEV_CHANNEL_PORT = args[portIdx + 1]
}

const httpsPortIdx = args.indexOf('--https-port')
if (httpsPortIdx !== -1 && args[httpsPortIdx + 1]) {
  env.DEV_CHANNEL_HTTPS_PORT = args[httpsPortIdx + 1]
}

const tokenIdx = args.indexOf('--token')
if (tokenIdx !== -1 && args[tokenIdx + 1]) {
  env.HALTIJA_TOKEN = args[tokenIdx + 1]
}

const nameIdx = args.indexOf('--name')
if (nameIdx !== -1 && args[nameIdx + 1]) {
  env.HALTIJA_NAME = args[nameIdx + 1]
}

// Legacy: first positional arg as port
const firstArg = args.find(a => !a.startsWith('-'))
if (firstArg && !isNaN(parseInt(firstArg))) {
  env.DEV_CHANNEL_PORT = firstArg
}

// Snapshots directory for CI artifact upload
const snapshotsDirIdx = args.indexOf('--snapshots-dir')
if (snapshotsDirIdx !== -1 && args[snapshotsDirIdx + 1]) {
  env.DEV_CHANNEL_SNAPSHOTS_DIR = args[snapshotsDirIdx + 1]
}

// Custom docs directory
const docsDirIdx = args.indexOf('--docs-dir')
if (docsDirIdx !== -1 && args[docsDirIdx + 1]) {
  env.DEV_CHANNEL_DOCS_DIR = args[docsDirIdx + 1]
}

// ============================================
// Mode Detection
// ============================================

const ciMode = args.includes('--ci')
const headlessMode = args.includes('--headless')  // Playwright headless (separate from CI)
const headlessUrlIdx = args.indexOf('--headless-url')
const headlessUrl = headlessUrlIdx !== -1 ? args[headlessUrlIdx + 1] : null
const explicitServer = args.includes('--server')
const explicitApp = args.includes('--app') || ciMode  // CI mode uses Electron app
const waitReady = args.includes('--wait-ready') || ciMode

// --private: the "ephemeral automation" role (issue #1). An isolated instance — own server on an
// EPHEMERAL port (never 8700), its own browser, torn down with the run — that must never see,
// adopt, or navigate the shared interactive browser. It reports its address on stdout
// (HALTIJA_PRIVATE_READY {json}) and to --port-file, so the caller drives THAT, with no `hj
// windows` race against whatever else is on the machine. Sets the isolation env for the server.
const privateMode = args.includes('--private')
const portFileIdx = args.indexOf('--port-file')
let privatePortFile = null
if (privateMode) {
  // Mutate `env` (the object passed to the spawned server), NOT process.env — `env` was already
  // snapshotted above, so setting process.env here would never reach the server.
  env.HALTIJA_PRIVATE = '1'
  env.HALTIJA_NO_RETIRE = '1'   // never touch another server
  env.HALTIJA_NO_INSTALL = '1'  // never rewrite the shared ~/.local/bin/hj
  // Same rule as the private Electron (issue #7): a private child must not outlive its run. The
  // server polls this pid and exits when we're gone — the only thing that survives a SIGKILL of
  // this launcher, since no trap runs then.
  env.HALTIJA_SPAWNER_PID = String(process.pid)
  delete env.HALTIJA_PORT       // force ephemeral — never bind the shared default
  delete env.DEV_CHANNEL_PORT
  // The server writes its actual (ephemeral) address here on ready; we read it back to point our
  // own browser at it, and the caller can read it too. Default to a temp file if none was given.
  privatePortFile = (portFileIdx !== -1 && args[portFileIdx + 1])
    ? args[portFileIdx + 1]
    : join(tmpdir(), `haltija-private-${process.pid}.json`)
  env.HALTIJA_PORT_FILE = privatePortFile
  sweepStalePrivateState()
}

/**
 * Remove the scratch left by private runs that are no longer alive.
 *
 * Two kinds accumulate in tmpdir, both named `haltija-private-<pid>`:
 *   - the port-file (`<pid>.json`) this launcher writes
 *   - the Electron profile directory (issue #31), several MB of cache per run
 *
 * Swept at STARTUP rather than on exit because Chromium flushes its caches AFTER Electron's
 * 'will-quit' fires — deleting the profile there simply gets it recreated, which is what happened
 * when this was first written that way. Liveness of the owning pid is the test, so a sweep can
 * never touch a concurrent run: the whole point of private mode is that instances don't interfere,
 * and a cleanup that deletes a live peer's profile would be a far worse bug than the litter.
 *
 * Runs for `--private --headless` too, since the launcher is common to both.
 */
function sweepStalePrivateState() {
  const dir = tmpdir()
  let entries
  try {
    entries = readdirSync(dir)
  } catch {
    return
  }
  // The decision lives in src/private-state.ts and is unit-tested: never sweep a live peer, never
  // sweep ourselves, and treat EPERM from kill(pid,0) as ALIVE (the process exists, it is just not
  // ours to signal). Getting that backwards would delete another user's running instance.
  for (const name of stalePrivateEntries(entries, { selfPid: process.pid, isAlive: pidIsAlive })) {
    try {
      rmSync(join(dir, name), { recursive: true, force: true })
    } catch {
      // Best effort — the OS reaps tmpdir eventually, and failing to tidy must never stop a run.
    }
  }
}


/** Poll the private instance's port-file until it reports its ephemeral port. */
/**
 * Wait for a private instance to report its ephemeral port. 30s because this may be waiting on a
 * full Electron boot; the desktop app's own `readPort` (apps/desktop/main.js) uses 10s because it
 * waits only on a server child it just spawned. Different waits, different budgets — not drift.
 */
async function discoverPrivatePort(portFile, timeout = 30000) {
  const start = Date.now()
  while (Date.now() - start < timeout) {
    try {
      const data = JSON.parse(readFileSync(portFile, 'utf-8'))
      if (data && data.port) return data.port
    } catch {}
    await new Promise((r) => setTimeout(r, 200))
  }
  return null
}

// CI mode sets ELECTRON_DISABLE_SANDBOX automatically (needed for containerized CI).
//
// It must be set on `env` as well as `process.env`. `env` is snapshotted from `process.env` far
// above (`const env = { ...process.env }`), and `env` — not `process.env` — is what gets handed to
// the spawned Electron. Setting only `process.env` here, AFTER that snapshot, meant the flag never
// reached the child: `--ci` has advertised "sandbox disabled" (CLAUDE.md) while disabling nothing.
// Nobody noticed because the CI workflow passes `--no-sandbox` to electron directly on its other
// Electron step, so the one place this would have mattered was already covered by accident.
if (ciMode && !process.env.ELECTRON_DISABLE_SANDBOX) {
  process.env.ELECTRON_DISABLE_SANDBOX = '1'
  env.ELECTRON_DISABLE_SANDBOX = '1'
}

/** Detect desktop app directory */
function findDesktopApp() {
  const desktopDir = join(__dirname, '../apps/desktop')
  if (existsSync(desktopDir) && existsSync(join(desktopDir, 'main.js'))) {
    return desktopDir
  }
  return null
}

/** Read version from package.json */
function getVersion() {
  try {
    const pkg = JSON.parse(readFileSync(join(__dirname, '../package.json'), 'utf8'))
    return pkg.version || '0.0.0'
  } catch {
    return '0.0.0'
  }
}

/** Print startup banner */
function printBanner(mode, port) {
  const version = getVersion()
  const url = `http://localhost:${port}`
  const modeLabel = mode === 'ci' ? 'CI (Electron + xvfb)' :
                    mode === 'app' ? 'Desktop App' :
                    mode === 'headless' ? 'Headless (Playwright)' : 'Server'
  console.log('')
  console.log(dim('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━'))

  // A --private run binds KERNEL-ASSIGNED ports and is not known to hold `port` at all — `port` is
  // still the shared default here, because the ephemeral addresses aren't known until the child
  // servers report them. Printing it anyway announced `http://localhost:8700` and told the user to
  // `curl http://localhost:8700/tree`: instructions that drive ANOTHER project's browser, from the
  // one mode whose entire purpose is not to touch it. The banner must not name an address this run
  // doesn't own.
  if (privateMode) {
    console.log(`  ${bold('Haltija')} v${version} ${dim('—')} ${yellow('private instance')}`)
    console.log(`  Mode: ${modeLabel} ${dim('(isolated)')}`)
    console.log('')
    console.log(dim('  Ephemeral ports, no registry entry, shared 8700/8701 untouched.'))
    // Deliberately does NOT contain the string `HALTIJA_PRIVATE_READY`. That marker is a
    // line-oriented machine protocol on stdout, and consumers scan for it — the smoke test waits
    // for it to decide the launcher is up. A prose line that merely MENTIONS it satisfies that scan
    // early, so the reader stops before the real address is ever printed. Naming a protocol token
    // in human text makes the human text part of the protocol.
    console.log(dim('  Its address is printed below, on the machine-readable ready line(s).'))
    // `--app` starts TWO servers and prints two ready lines. Say which one to drive, in the banner
    // AND in the payload (`"role":"public"`), because a consumer that grabs the first match has a
    // coin-flip chance of driving the internal chrome server — where the only window is the app's
    // own UI, so every page command silently targets the wrong thing.
    if (explicitApp || ciMode) {
      console.log(dim('  TWO servers start in app mode: drive the one with "role":"public".'))
      console.log(dim('  The "internal" one hosts the app\'s own UI and is not what you want.'))
    }
    console.log(dim('  (Also written to --port-file, if given.) Drive it with: hj --port <port>'))
    console.log(dim('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━'))
    console.log('')
    return
  }

  console.log(`  ${bold('Haltija')} v${version} ${dim('—')} ${green(url)}`)
  console.log(`  Mode: ${modeLabel}`)
  console.log('')
  console.log(dim('  Agent setup:'))
  console.log(`    MCP:   ${dim('bunx haltija --setup-mcp')}`)
  console.log(`    Curl:  ${dim(`curl ${url}/tree`)}`)
  console.log(`    Docs:  ${dim(`curl ${url}/docs`)}`)
  console.log(dim('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━'))
  console.log('')
}

/** Resolve the electron binary path without spawning Electron.
 *  IMPORTANT: Never use `npx electron -e ...` or `electron --version` here —
 *  those launch a visible Electron window, causing UI flicker on startup. */
let _cachedElectronBinary = undefined
function resolveElectronBinary() {
  if (_cachedElectronBinary !== undefined) return _cachedElectronBinary

  // Helper: given an electron dist dir, return the binary path
  const binaryInDist = (distDir) => {
    const binary = platform() === 'darwin'
      ? join(distDir, 'Electron.app/Contents/MacOS/Electron')
      : platform() === 'win32'
        ? join(distDir, 'electron.exe')
        : join(distDir, 'electron')
    return existsSync(binary) ? binary : null
  }

  // 1. Check desktop app's own node_modules
  const desktopDist = join(__dirname, '../apps/desktop/node_modules/electron/dist')
  const desktopBin = binaryInDist(desktopDist)
  if (desktopBin) { _cachedElectronBinary = desktopBin; return desktopBin }

  // 2. Read the electron npm package's path.txt (no process spawn needed)
  try {
    const electronPkgDir = join(__dirname, '../apps/desktop/node_modules/electron')
    const pathTxt = join(electronPkgDir, 'path.txt')
    if (existsSync(pathTxt)) {
      const relPath = readFileSync(pathTxt, 'utf8').trim()
      const absPath = join(electronPkgDir, relPath)
      if (existsSync(absPath)) { _cachedElectronBinary = absPath; return absPath }
    }
  } catch {}

  // 3. Search npx cache for electron dist directories (no Electron launch)
  //
  // Look for the **dist directory itself**, not for a binary by name. This used to search for
  // `Electron.app` — a macOS bundle — under a `platform() !== 'win32'` guard, so Linux took the
  // branch and matched nothing: `resolveElectronBinary()` returned null on every run, the launcher
  // printed "Electron not cached" over a populated cache, and fell back to `npx --yes electron`,
  // putting an npm-registry round-trip on the browser-readiness path. On 2026-09-04 a registry
  // degradation turned that into a server that never bound its port across three CI lanes (#43,
  // from a closed-source app).
  //
  // The bug was TWO expressions of "what an Electron dist looks like", only one of them
  // platform-aware — `binaryInDist()` above had it right all along. So this no longer re-derives
  // the answer: it finds candidate dist dirs (a platform-neutral path) and lets `binaryInDist()`
  // decide, which is the one place that knows. Fixing the pattern per-platform would have left
  // the same two authorities to drift apart again.
  if (platform() !== 'win32') {
    try {
      const cacheHits = execSyncImported(
        `find ${homedir()}/.npm/_npx -type d -name dist -path "*/electron/dist" 2>/dev/null`,
        { encoding: 'utf-8', timeout: 3000 }
      ).trim().split('\n').filter(Boolean)
      for (const distDir of cacheHits) {
        const bin = binaryInDist(distDir)
        if (bin) { _cachedElectronBinary = bin; return bin }
      }
    } catch {}
  }

  _cachedElectronBinary = null
  return null
}

/** Check if electron is available (cached by npx or installed) */
function isElectronAvailable() {
  return resolveElectronBinary() !== null
}

/** Launch the Electron desktop app using npx electron */
function launchApp(desktopDir, port) {
  // Check if electron is available without prompting
  if (!isElectronAvailable()) {
    console.log(yellow('Note:') + ' Electron not cached. Installing (one-time)...')
    console.log(dim('This may take a moment on first run.'))
    console.log('')
  }
  
  printBanner(ciMode ? 'ci' : 'app', port)

  // Resolve electron binary directly to avoid npx cache race conditions (ENOTEMPTY)
  const electronBinary = resolveElectronBinary()
  // A private app run must NOT pin DEV_CHANNEL_PORT — it binds ephemeral ports and never touches
  // 8700. `env` already carries HALTIJA_PRIVATE=1 / HALTIJA_PORT_FILE from the --private block.
  // For a private run we also hand the app OUR pid (HALTIJA_SPAWNER_PID): the Electron process
  // reparents to launchd shortly after startup, so it can't watch us via process.ppid — it polls
  // this pid instead and quits when we're gone (issue #7, "torn down with the run").
  const appEnv = privateMode
    ? { ...env, HALTIJA_SPAWNER_PID: String(process.pid) }
    : { ...env, DEV_CHANNEL_PORT: String(port) }
  const child = electronBinary
    ? spawn(electronBinary, [desktopDir], { env: appEnv, stdio: 'inherit' })
    : spawn('npx', ['--yes', 'electron', desktopDir], { env: appEnv, stdio: 'inherit' })

  child.on('error', (err) => {
    console.error(red('Error:') + ` Failed to launch desktop app: ${err.message}`)
    console.log(dim('Falling back to server mode...'))
    console.log('')
    startServer(port)
  })

  child.on('exit', code => {
    process.exit(code || 0)
  })

  // Belt-and-suspenders to the app's own spawner-pid poll: if WE get a signal, ask the app to quit
  // before we exit. (If we're SIGKILLed we can't do this — that's exactly what the poll covers.)
  const signalChild = () => { try { child.kill('SIGTERM') } catch {} ; process.exit(0) }
  process.on('SIGTERM', signalChild)
  process.on('SIGINT', signalChild)
  
  // In CI/wait-ready mode, wait for server + browser to be ready
  if (waitReady) {
    (async () => {
      // Resolve the port the SAME way the headless path does.
      //
      // A `--private` run binds an EPHEMERAL port and `port` is still the shared default, so
      // `--wait-ready` polled 8700 while the private browser connected on (say) 49815 — never saw
      // it, timed out, and exited non-zero. That exit then correctly tore down the instance, so a
      // false negative destroyed a working run. `--ci` implies `--wait-ready`, which is exactly
      // where nobody is watching to notice.
      //
      // The app writes the caller's port-file once with the PUBLIC address (each child server
      // writes its own separately), so this can't pick up the internal chrome server by mistake.
      const readyPort = privateMode ? await discoverPrivatePort(privatePortFile) : port
      if (!readyPort) {
        console.error(red('✗') + ' Private server did not report its port within timeout')
        process.exit(1)
      }
      console.log('[haltija] Waiting for server...')
      const serverReady = await waitForServer(readyPort)
      if (!serverReady) {
        console.error(red('✗') + ' Server failed to start within timeout')
        process.exit(1)
      }
      console.log('[haltija] Server ready, waiting for browser...')
      const browserReady = await waitForBrowser(readyPort)
      if (!browserReady) {
        console.error(red('✗') + ' Browser failed to connect within timeout')
        process.exit(1)
      }
      console.log(green('✓') + ' Haltija ready (server + browser connected)')
    })()
  }
}

/** Start the server (current behavior) */
function startServer(port) {
  printBanner('server', port)
  tryBun()
}

/** Wait for server to be ready */
async function waitForServer(port, timeout = 30000) {
  const start = Date.now()
  while (Date.now() - start < timeout) {
    try {
      const controller = new AbortController()
      const fetchTimeout = setTimeout(() => controller.abort(), 2000)
      const response = await fetch(`http://localhost:${port}/status`, { signal: controller.signal })
      clearTimeout(fetchTimeout)
      if (response.ok) {
        const data = await response.json()
        if (data.serverVersion) {
          return true
        }
      }
    } catch {}
    await new Promise(resolve => setTimeout(resolve, 500))
  }
  return false
}

/** Wait for browser to connect */
async function waitForBrowser(port, timeout = 30000) {
  const start = Date.now()
  while (Date.now() - start < timeout) {
    try {
      const controller = new AbortController()
      const fetchTimeout = setTimeout(() => controller.abort(), 2000)
      const response = await fetch(`http://localhost:${port}/windows`, { signal: controller.signal })
      clearTimeout(fetchTimeout)
      if (response.ok) {
        const data = await response.json()
        if (data.windows && data.windows.length > 0) {
          return true
        }
      }
    } catch {}
    await new Promise(resolve => setTimeout(resolve, 500))
  }
  return false
}

// Start headless browser after server is ready
const startHeadlessBrowser = async (port) => {
  console.log('[tosijs-dev] Starting headless Chromium browser...')
  
  try {
    // Dynamic import to avoid requiring playwright if not using headless mode
    const { chromium } = await import('playwright')
    
    const browser = await chromium.launch({
      headless: true,
    })
    
    const context = await browser.newContext({
      viewport: { width: 1280, height: 720 },
    })
    
    const page = await context.newPage()
    
    // Inject tosijs-dev widget into every page
    await context.addInitScript({
      content: `
        // Auto-inject tosijs-dev widget
        (function() {
          if (document.querySelector('tosijs-dev')) return;
          
          console.log(
            '%c🦉 tosijs-dev%c headless mode',
            'background:#6366f1;color:white;padding:2px 8px;border-radius:3px 0 0 3px;font-weight:bold',
            'background:#22c55e;color:white;padding:2px 8px;border-radius:0 3px 3px 0'
          );
          
          fetch('http://localhost:${port}/inject.js')
            .then(r => r.text())
            .then(eval)
            .catch(e => console.error('[tosijs-dev] Failed to inject:', e));
        })();
      `
    })
    
    // Navigate to URL if specified
    if (headlessUrl) {
      console.log(`[tosijs-dev] Opening ${headlessUrl}...`)
      await page.goto(headlessUrl, { waitUntil: 'domcontentloaded' })
    } else {
      // Navigate to test page by default
      await page.goto(`http://localhost:${port}/`, { waitUntil: 'domcontentloaded' })
    }
    
    console.log('[tosijs-dev] Headless browser ready. Widget auto-injected.')
    console.log('[tosijs-dev] Use POST /navigate to change pages.')
    
    // Wait for browser connection if --wait-ready or --ci
    if (waitReady) {
      console.log('[tosijs-dev] Waiting for browser connection...')
      const browserReady = await waitForBrowser(port)
      if (browserReady) {
        console.log(green('✓') + ' Haltija ready (server + browser connected)')
      } else {
        console.error(red('✗') + ' Browser failed to connect within timeout')
        process.exit(1)
      }
    }
    
    // Keep browser alive
    process.on('SIGINT', async () => {
      console.log('\\n[tosijs-dev] Closing browser...')
      await browser.close()
      process.exit(0)
    })
    
    process.on('SIGTERM', async () => {
      await browser.close()
      process.exit(0)
    })
    
  } catch (err) {
    if (err.code === 'ERR_MODULE_NOT_FOUND') {
      console.error('[tosijs-dev] --headless uses Playwright Chromium, which is not installed.')
      console.error('[tosijs-dev]   To use Playwright: npm install playwright && npx playwright install chromium')
      console.error('[tosijs-dev]   Or skip Playwright entirely and use the ELECTRON engine instead:')
      console.error('[tosijs-dev]     haltija --ci                 (Electron, waits for ready, sandbox off)')
      console.error('[tosijs-dev]     haltija --private --app      (Electron + isolated ephemeral instance)')
      console.error('[tosijs-dev]   (--headless is Chromium only. For Firefox/WebKit see docs/TEST-IN-BROWSER.md.)')
    } else {
      console.error('[tosijs-dev] Failed to start headless browser:', err.message)
    }
    process.exit(1)
  }
}

/**
 * The server is a CHILD of this launcher, and it must not outlive it.
 *
 * It used to: nothing forwarded a signal on the --server path, so `kill <launcher>` (a process
 * manager, a test's afterAll, a closed terminal tab) left the server running with ppid 1, still
 * holding its ports. A shared server has no idle timeout, so it stayed for good. Found when the
 * HTTPS tests moved to this launcher (#1080) and each run of the suite left two servers behind.
 *
 * The 'exit' hook covers every path that ends in process.exit(), including the headless ones.
 * A signal with no handler ends the process WITHOUT firing 'exit', so the non-headless path
 * installs handlers; headless already has its own, which close the browser first.
 */
const superviseServer = (child) => {
  process.on('exit', () => { try { child.kill('SIGTERM') } catch {} })
  if (!headlessMode) {
    for (const sig of ['SIGTERM', 'SIGINT', 'SIGHUP']) process.on(sig, () => process.exit(0))
  }
}

// Try bun first, fall back to node
const tryBun = () => {
  const bun = spawn('bun', ['run', serverPath], {
    env,
    stdio: 'inherit'
  })
  
  bun.on('error', () => {
    // Bun not available, try node
    tryNode()
  })
  
  bun.on('exit', code => {
    process.exit(code || 0)
  })
  superviseServer(bun)
  
  // Start headless browser after server is ready
  if (headlessMode) {
    (async () => {
      const serverPort = privateMode
        ? await discoverPrivatePort(privatePortFile)
        : (env.DEV_CHANNEL_PORT || DEFAULT_HTTP_PORT)
      if (!serverPort) {
        console.error('[tosijs-dev] Private server did not report its port within timeout')
        process.exit(1)
      }
      console.log('[tosijs-dev] Waiting for server to be ready...')
      const serverReady = await waitForServer(serverPort)
      if (serverReady) {
        startHeadlessBrowser(serverPort)
      } else {
        console.error('[tosijs-dev] Server failed to start within timeout')
        process.exit(1)
      }
    })()
  }
}

const tryNode = () => {
  console.log('[tosijs-dev] Bun not found, using Node.js (some features may be limited)')
  
  const node = spawn('node', [serverPath], {
    env,
    stdio: 'inherit'
  })
  
  node.on('error', (err) => {
    console.error('Failed to start server:', err.message)
    process.exit(1)
  })
  
  node.on('exit', code => {
    process.exit(code || 0)
  })
  superviseServer(node)
  
  // Start headless browser after server is ready
  if (headlessMode) {
    (async () => {
      const serverPort = privateMode
        ? await discoverPrivatePort(privatePortFile)
        : (env.DEV_CHANNEL_PORT || DEFAULT_HTTP_PORT)
      if (!serverPort) {
        console.error('[tosijs-dev] Private server did not report its port within timeout')
        process.exit(1)
      }
      console.log('[tosijs-dev] Waiting for server to be ready...')
      const serverReady = await waitForServer(serverPort)
      if (serverReady) {
        startHeadlessBrowser(serverPort)
      } else {
        console.error('[tosijs-dev] Server failed to start within timeout')
        process.exit(1)
      }
    })()
  }
}

// ============================================
// Port Conflict Detection
// ============================================

/** Check if a Haltija server is already running on the port */
async function checkExistingServer(port) {
  try {
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 2000)
    const response = await fetch(`http://localhost:${port}/status`, { 
      signal: controller.signal 
    })
    clearTimeout(timeout)
    if (response.ok) {
      const data = await response.json()
      // Check if it's actually a Haltija server (serverVersion field in /status response)
      if (data.serverVersion) {
        return { running: true, version: data.serverVersion }
      }
    }
    return { running: false }
  } catch {
    return { running: false }
  }
}

/** Kill process on port and any related Electron processes (cross-platform) */
function killOnPort(port) {
  const myPid = process.pid.toString()
  let killed = false

  // 1. Stop the haltija server on the port.
  //    `-sTCP:LISTEN` is load-bearing: `lsof -i :PORT` matches sockets whose local OR
  //    REMOTE port is PORT, so without it this list also contains connected CLIENTS —
  //    the user's browser, attached to the very server we're replacing. Browsers open
  //    since login sort first by pid, so the unfiltered version killed the browser.
  //    And `ps` must confirm it's haltija before we signal it: never signal a pid you
  //    have not identified.
  try {
    const output = execSyncImported(`lsof -ti :${port} -sTCP:LISTEN 2>/dev/null`, { encoding: 'utf-8' }).trim()
    if (output) {
      const pids = output.split('\n').filter(Boolean).filter(pid => pid !== myPid)
      for (const pid of pids) {
        let cmd = ''
        try {
          cmd = execSyncImported(`ps -p ${pid} -o command= 2>/dev/null`, { encoding: 'utf-8' }).trim()
        } catch {}
        if (!cmd || !/haltija|tosijs-dev/i.test(cmd)) {
          console.error(yellow(`  Port ${port} is held by pid ${pid}, which is not a haltija server — leaving it alone`))
          continue
        }
        try {
          process.kill(Number(pid), 'SIGTERM')
          killed = true
        } catch {}
      }
    }
  } catch {}

  // 2. Stop the Electron process running OUR desktop app.
  //    The Electron parent isn't on the port, so lsof won't find it. Without this, npx's
  //    cache directory stays locked and a restart fails with ENOTEMPTY.
  //
  //    This used to `pgrep -f 'Electron.*apps/desktop'` and kill EVERY match. `apps/desktop`
  //    is the standard Turborepo/Nx monorepo layout — it is haltija's own layout *because*
  //    it is the convention — so that pattern matches any other project's Electron app on
  //    the machine, and killed it. No identity check, no receipt, no way to know why your
  //    unrelated app died.
  //
  //    Match on OUR OWN installation path instead: whatever `apps/desktop` we would launch,
  //    not any string that happens to look like one.
  if (platform() !== 'win32') {
    const ourDesktopDir = join(__dirname, '..', 'apps', 'desktop')
    try {
      const output = execSyncImported(
        `pgrep -fl 'electron' 2>/dev/null`,
        { encoding: 'utf-8', timeout: 3000 }
      ).trim()
      for (const line of output.split('\n').filter(Boolean)) {
        const sp = line.indexOf(' ')
        const pid = line.slice(0, sp)
        const cmd = line.slice(sp + 1)
        if (!pid || pid === myPid) continue
        // Only ours: the command line must reference the very directory we launch from.
        if (!cmd.includes(ourDesktopDir)) continue
        try {
          process.kill(Number(pid), 'SIGTERM')
          console.log(dim(`  Stopped Haltija's Electron app (pid ${pid})`))
          killed = true
        } catch {}
      }
    } catch {}
  }

  return killed
}

// ============================================
// Launch Mode Selection
// ============================================

const port = env.DEV_CHANNEL_PORT || String(DEFAULT_HTTP_PORT)
const forceRestart = args.includes('--force') || args.includes('-f')

// A PRIVATE instance NEVER consults or adopts the shared server — that adoption is the exact
// bug issue #1 is about, and it lived right here in our own launcher (it saw the shared 8700
// server and exited, "already running"). Private always starts its own on an ephemeral port.
const existingServer = privateMode ? { running: false } : await checkExistingServer(port)
if (existingServer.running && !forceRestart) {
  console.log('')
  console.log(green('✓') + ` Haltija is already running on port ${port}` + 
    (existingServer.version ? dim(` (v${existingServer.version})`) : ''))
  console.log('')
  console.log('  To use the existing server, just connect your browser.')
  console.log('  To restart, run: ' + bold(`haltija --force`) + ' or ' + bold(`haltija -f`))
  console.log('')
  process.exit(0)
}

if (existingServer.running && forceRestart) {
  console.log(yellow('Restarting...') + ' Stopping existing Haltija server.')
  killOnPort(port)
  // Pause to let port release and Electron processes fully exit
  await new Promise(resolve => setTimeout(resolve, 500))
}

if (headlessMode) {
  // Headless mode: start server + headless browser
  printBanner('headless', port)
  tryBun()
} else if (explicitServer) {
  // Explicit server-only mode
  startServer(port)
} else if (explicitApp) {
  // Explicit app mode - fail if desktop app not found
  const desktopDir = findDesktopApp()
  if (!desktopDir) {
    console.error(red('Error:') + ' Desktop app not available.')
    console.log(dim('apps/desktop not found in package. Try reinstalling haltija.'))
    process.exit(1)
  }
  launchApp(desktopDir, port)
} else {
  // Default: try app, fall back to server
  const desktopDir = findDesktopApp()
  if (desktopDir) {
    launchApp(desktopDir, port)
  } else {
    startServer(port)
  }
}
