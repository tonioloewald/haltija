/**
 * Haltija - Browser Control for AI Agents
 * https://github.com/anthropics/claude-code
 * 
 * Copyright 2025 Tonio Loewald
 * SPDX-License-Identifier: Apache-2.0
 * 
 * Haltija Server
 * 
 * A Bun-based server that:
 * - Accepts WebSocket connections from browser components
 * - Provides REST API for agent/CLI communication
 * - Routes messages between browsers and agents
 * - Buffers recent messages for late joiners
 */

import type { DevMessage, DevResponse, ConsoleEntry, BuildEvent, DevChannelTest, StepResult, PageSnapshot, DomTreeNode, VerifyExpectation, VerifyStep, TestStep } from './types'
import type { SelectionElement } from './agent-message-format'
import { injectorCode } from './bookmarklet'
import { embedDocsForServer } from './loader-snippet'
import { VERSION } from './version'
import { generateTestPage } from './test-page'
import { ICON_SVG, API_MD, DOCS_MD, LLMS_TXT, COMPONENT_JS } from './embedded-assets'
import * as api from './api-schema'
import { SCHEMA_FINGERPRINT, computeSchemaFingerprint } from './api-schema'
import { formatTestGitHub, formatTestHuman, formatSuiteGitHub, formatSuiteHuman, inferSuggestion, type OutputFormat, type TestRunResult, type SuiteRunResult } from './test-formatters'
import { createRouter, type ContextFactory } from './api-router'
import type { HandlerContext } from './api-handlers'
import { performDrag } from './drag'
import { staticStepIssue, resolveStepAction, deprecationNotice, ASSERTION_TYPE_NAMES } from './test-actions'
import { register as registerNamedInstance, unregister as unregisterNamedInstance, autoNameFor, list as listInstances } from './sessions'
import { isOlderThan } from './semver'
import { candidatePorts, planForServer, planFreePort, GUARDS_VERSION, type ServerProbe } from './legacy-servers'
import { recordMachineAction } from './machine-log'
import { HJ_MARKER, bundleVersion, identifyHjBounded, planHjInstall, type HjIdentity } from './hj-install'
import { listenerPidsOnPort, listenerPidOnPort, isHaltijaProcess } from './port-pid'
import { hiddenTabWarning, stalePaintWarning } from './tab-liveness'
import { countsAsActivity, resolveIdlePolicy, isExpired, expiryMessage } from './idle-timeout'
import { isRefusedMachineControlPath, machineControlRefusal } from './machine-control'
import { mayOpenMachineSocket, requiresLocalOrigin } from './ws-origin'
import { refusesRemoteCaller, refusalLogLine, REMOTE_REFUSAL } from './remote-gate'
import {
  formatResponse,
  machineChannelEnabled,
  parseRequestLine,
  splitLines,
} from './machine-channel'
import { DEFAULT_HTTP_PORT, DEFAULT_HTTPS_PORT, PUBLIC_PORTS } from './ports'
import { returnedWindow, newlyOpenedWindow, clampPageWait, expectedOriginAfter, notBackMessage, type PageTarget } from './page-wait'
import { resolveTransportMode, sharedChannelDegradedWarning, resolveCertDir, planCertSetup, httpsPortFor, mayReclaimHttpsPort } from './transports'
import { ambiguousFocusWarning } from './focus-ambiguity'
import { shouldEmitWarning } from './warning-dedupe'
import { cliNameForEndpoint } from './cli-commands'
import { isVisibleTab, isDrivable, summarizeWindow } from './window-state'
import { createTerminalState, updateStatus, removeStatus, getStatusLine, pushMessage, getPushMessages, loadConfig, dispatchCommand, registerShell, unregisterShell, setShellName, getShellByName, getShellByWs, listShells, createCommandCache, getCachedResult, cacheResult, STATUS_ITEMS, type TerminalState, type ShellIdentity, type CommandCache } from './terminal'
import { loadBoard, reloadBoard, dispatchTaskCommand, getBoardSummary, type TaskBoard } from './tasks'
import { createAgentSession, getAgentSession, removeAgentSession, getTranscript, runAgentPrompt, killAgent, sendToAgent, listTranscripts, loadTranscript, restoreSession, sendAgentMessage, getAgentMessageCount, consumeAgentMessages, setLastActiveAgent, getLastActiveAgent, listAgentSessions, type AgentConfig, type AgentEvent } from './agent-shell'
import { formatRecordingMessage, type SemanticEvent } from './agent-message-format'
import { readFileSync, existsSync, mkdirSync, writeFileSync, readdirSync, lstatSync, statSync, openSync, readSync, closeSync, unlinkSync, copyFileSync, chmodSync, renameSync } from 'fs'
import { X509Certificate, createPrivateKey } from 'crypto'
import { join, dirname } from 'path'
import { fileURLToPath } from 'url'
import { execSync } from 'child_process'
import { homedir, platform } from 'os'

// ============================================
// MCP Configuration Detection (for /status endpoint)
// ============================================

/** Get Claude Desktop config path based on platform */
function getClaudeDesktopConfigPath(): string {
  const home = homedir()
  switch (platform()) {
    case 'darwin':
      return join(home, 'Library', 'Application Support', 'Claude', 'claude_desktop_config.json')
    case 'win32':
      return join(home, 'AppData', 'Roaming', 'Claude', 'claude_desktop_config.json')
    default:
      return join(home, '.config', 'claude', 'claude_desktop_config.json')
  }
}

/** Check if Haltija MCP is configured in Claude Desktop */
function getMcpStatus(): { configured: boolean; configPath: string; setupCommand: string } {
  const configPath = getClaudeDesktopConfigPath()
  let configured = false
  
  if (existsSync(configPath)) {
    try {
      const config = JSON.parse(readFileSync(configPath, 'utf8'))
      configured = !!config?.mcpServers?.haltija
    } catch {}
  }
  
  return {
    configured,
    configPath,
    setupCommand: 'bunx haltija --setup-mcp'
  }
}

// Product naming - single source of truth
const PRODUCT_NAME = 'Haltija'
const TAG_NAME = 'haltija-dev'
const LOG_PREFIX = '[haltija]'

// Port resolution. When the user expresses a preference (HALTIJA_PORT or
// DEV_CHANNEL_PORT env, or --port flag handled by the launcher) we use it
// strictly, killing any zombie holding that port. Without a preference we
// try the canonical default (8700) and fall back to a kernel-assigned
// ephemeral port — `haltija --name foo` records whichever port we end up
// on so `hj --name foo` can resolve back to it.
// A PRIVATE instance is the "ephemeral automation" role (see issue #1): a run that spawns its
// own server + browser to drive a fixed set of pages and exit, and must NEVER see, adopt, or
// navigate the shared interactive browser. So it binds a kernel-assigned EPHEMERAL port (never
// the shared default 8700), does not register in the shared instance registry (interactive `hj`
// / cwd-routing can't route to it), and does not touch other servers. It reports its address on
// stdout (`HALTIJA_PRIVATE_READY {json}`) and to HALTIJA_PORT_FILE so the caller can drive it.
const IS_PRIVATE = process.env.HALTIJA_PRIVATE === '1'

/**
 * A private server must not outlive the run that spawned it (issue #7's sibling).
 *
 * Launcher-side cleanup can't cover a SIGKILL — no trap runs — so the child watches instead. The
 * spawner's pid arrives in the environment rather than via `process.ppid`, because a reparented
 * child sees ppid 1 and would think its spawner is alive forever. Private only: a shared server's
 * lifetime is the user's business, and killing one out from under them is the harm this project
 * spent 1.4.0 eliminating.
 */
if (IS_PRIVATE && process.env.HALTIJA_SPAWNER_PID) {
  const spawnerPid = parseInt(process.env.HALTIJA_SPAWNER_PID, 10)
  if (Number.isFinite(spawnerPid)) {
    const watch = setInterval(() => {
      try {
        process.kill(spawnerPid, 0) // signal 0 = existence check, sends nothing
      } catch (err: any) {
        // EPERM means the process EXISTS but belongs to another user — the opposite of gone. Only
        // ESRCH ("no such process") justifies exiting; treating any error as death would kill a
        // healthy run mid-flight, which is far worse than leaking a process.
        if (err?.code === 'EPERM') return
        clearInterval(watch)
        console.log(`${LOG_PREFIX} spawner ${spawnerPid} is gone — shutting down this private server`)
        process.exit(0)
      }
    }, 1000)
    if (typeof watch.unref === 'function') watch.unref()
  }
}
const PORT_PREFERENCE = process.env.HALTIJA_PORT || process.env.DEV_CHANNEL_PORT
// Private never binds a fixed shared port — always ephemeral, so it can't collide with or adopt
// the shared server.
const PORT_IS_STRICT = !!PORT_PREFERENCE && !IS_PRIVATE
let PORT = IS_PRIVATE ? 0 : parseInt(PORT_PREFERENCE || String(DEFAULT_HTTP_PORT))
// Defaults come from `src/ports.ts`, which is the whole point of that file: this line and
// `apps/desktop/main.js`'s internal-port default were two independent `8701` literals, and they
// cannot both bind (#32a).
const HTTPS_PORT_EXPLICIT = process.env.DEV_CHANNEL_HTTPS_PORT
  ? parseInt(process.env.DEV_CHANNEL_HTTPS_PORT)
  : null
// Provisional. The real port depends on the HTTP bind (only the server holding 8700 may claim
// 8701), so it is settled by `httpsPortFor` just before the HTTPS listener starts.
let HTTPS_PORT = IS_PRIVATE ? 0 : (HTTPS_PORT_EXPLICIT ?? DEFAULT_HTTPS_PORT)
const INSTANCE_NAME = process.env.HALTIJA_NAME || ''
// `desktop` is reserved for the Haltija desktop app (it registers under that name, cwd-less, so
// `hj --name desktop` reaches it). A normal server claiming it (`--name desktop` / HALTIJA_NAME=
// desktop) would clobber the app's registry entry and re-open the cross-project misroute the
// registry exists to prevent — so fail fast rather than mis-register. The app itself does NOT use
// --name (it registers via the isDesktopApp path), so this only rejects a user misusing the name.
if (INSTANCE_NAME === 'desktop' && process.env.HALTIJA_DESKTOP !== '1') {
  console.error('[haltija] The name "desktop" is reserved for the Haltija desktop app. Use a different --name / HALTIJA_NAME.')
  process.exit(1)
}
const SNAPSHOTS_DIR = process.env.DEV_CHANNEL_SNAPSHOTS_DIR || null
const DOCS_DIR = process.env.DEV_CHANNEL_DOCS_DIR || null
const __dirname = dirname(fileURLToPath(import.meta.url))

// Mode: 'http', 'https', or 'both' — now defaulting to BOTH (#32a). The channel is shared across
// projects, so an HTTP-only default was not a choice a project made for itself: it decided, for
// every neighbour on the machine, whether https:// pages could connect at all. In #32 that cost
// tosijs-3d its entire channel while every indicator reported healthy.
const TRANSPORTS = resolveTransportMode(process.env, { isPrivate: IS_PRIVATE })
const MODE = TRANSPORTS.mode
const WANT_HTTPS = MODE === 'https' || MODE === 'both'
const WANT_HTTP = MODE === 'http' || MODE === 'both'
if (TRANSPORTS.degradesSharedChannel && process.env.HALTIJA_NO_TRANSPORT_WARN !== '1') {
  console.warn(`${LOG_PREFIX} ⚠️  ${sharedChannelDegradedWarning(MODE)}`)
}

// The certificate is MACHINE-level (`~/.haltija/certs`), not per-install. Per-install certs were
// tolerable while almost nobody had any; with HTTPS on by default they would mean the user re-accepts
// a browser warning every time a different install wins the race to bind 8701, and again after every
// `npm install` that wipes node_modules. A warning you must click through routinely is one you stop
// reading. See src/transports.ts.
const certsDir = resolveCertDir(process.env, homedir())
const legacyCertsDir = join(__dirname, '../certs')
const certValidUntil = (p: string): Date | null => {
  try {
    return new Date(new X509Certificate(readFileSync(p)).validTo)
  } catch {
    return null
  }
}
const certPairMatches = (pair: { cert: string; key: string }): boolean => {
  try {
    return new X509Certificate(readFileSync(pair.cert)).checkPrivateKey(createPrivateKey(readFileSync(pair.key)))
  } catch {
    return false
  }
}
const certPlan = planCertSetup({
  certDir: certsDir,
  legacyCertDir: legacyCertsDir,
  exists: existsSync,
  validUntil: certValidUntil,
  pairMatches: certPairMatches,
})
const certPath = certPlan.paths.cert
const keyPath = certPlan.paths.key

// Why HTTPS is down, when it is. /status reports it and `hj where` prints it, so it must name the
// real cause: a bad certificate used to be reported as "port N is held by another process".
let httpsDownReason: string | null = null

let certsAvailable = certPlan.action === 'use'
if (WANT_HTTPS && !certsAvailable) {
  const replacing = certPlan.action === 'generate' ? certPlan.replacing : undefined
  // Written to temp names and renamed into place, so a crash or full disk mid-write cannot leave a
  // truncated file. The two renames are separate, so two servers renewing at once CAN interleave
  // into a mismatched pair; planCertSetup checks the key against the cert, so the next start
  // treats that as unreadable and heals it rather than keeping HTTPS down for good.
  const tmp = `.tmp-${process.pid}`
  const tmpCert = certPath + tmp
  const tmpKey = keyPath + tmp
  try {
    // 0700: the private key is the one thing here worth protecting from other users on a shared
    // machine. Free to do correctly, and awkward to retrofit once keys are already on disk.
    mkdirSync(certsDir, { recursive: true, mode: 0o700 })
    if (certPlan.action === 'adopt') {
      // Carry forward a cert the user has ALREADY clicked through a browser warning for. Generating
      // a fresh one would silently revoke that decision and re-prompt, punishing existing users for
      // an internal reorganisation they cannot see.
      copyFileSync(certPlan.from.cert, tmpCert)
      copyFileSync(certPlan.from.key, tmpKey)
    } else {
      try {
        execSync(`mkcert -cert-file "${tmpCert}" -key-file "${tmpKey}" localhost 127.0.0.1 ::1`, { stdio: 'pipe' })
      } catch {
        // Fall back to an openssl self-signed cert. 365 days: planCertSetup renews it 30 days out.
        execSync(`openssl req -x509 -newkey rsa:2048 -keyout "${tmpKey}" -out "${tmpCert}" -days 365 -nodes -subj "/CN=localhost"`, { stdio: 'pipe' })
        console.error(`${LOG_PREFIX} For a certificate browsers trust without a warning: brew install mkcert && mkcert -install`)
      }
    }
    try { chmodSync(tmpKey, 0o600) } catch { /* best effort; a readable key is not worth failing over */ }
    // Replacing a pair: keep the old one as .bak. HALTIJA_CERTS_DIR may point at a directory the
    // user owns (mkcert's default file names are the same), and a renewal must be undoable.
    if (replacing && existsSync(certPath) && existsSync(keyPath)) {
      copyFileSync(certPath, certPath + '.bak')
      copyFileSync(keyPath, keyPath + '.bak')
      chmodSync(keyPath + '.bak', 0o600)
    }
    renameSync(tmpKey, keyPath)
    renameSync(tmpCert, certPath)
    const why = certPlan.action === 'adopt'
      ? `adopted the existing certificate from ${legacyCertsDir} (your browser's trust for it still applies)`
      : replacing === 'expiring'
        ? 'renewed the TLS certificate, which was expiring; the old pair is kept as *.bak (browsers may ask to trust the new one)'
        : replacing === 'unreadable'
          ? 'replaced an unreadable or mismatched TLS certificate; the old pair is kept as *.bak'
          : 'generated a TLS certificate'
    recordMachineAction({ kind: 'cert', detail: `${why} in ${certsDir} (set HALTIJA_CERTS_DIR to use another directory)` })
    certsAvailable = true
  } catch (err) {
    for (const f of [tmpCert, tmpKey]) {
      try { unlinkSync(f) } catch { /* not there */ }
    }
    const why = err instanceof Error ? err.message.split('\n')[0] : String(err)
    const oldUntil = replacing === 'expiring' ? certValidUntil(certPath) : null
    if (oldUntil && oldUntil.getTime() > Date.now()) {
      // A failed RENEWAL must not throw away a cert that still works for up to 30 more days.
      console.error(`${LOG_PREFIX} Could not renew the TLS certificate (${why}); using the current one, valid until ${oldUntil.toISOString().slice(0, 10)}.`)
      certsAvailable = true
    } else {
      // NOT fatal in `both`: HTTP still serves, and `hj` still works. The machine may simply have
      // neither mkcert nor openssl, which is a missing tool, not a broken haltija.
      httpsDownReason = `could not obtain a TLS certificate in ${certsDir} (${why})`
      console.error(`${LOG_PREFIX} Could not obtain a TLS certificate (${why})`)
      console.error(`${LOG_PREFIX} HTTPS will be unavailable — pages served over https:// cannot connect to this channel.`)
      console.error(`${LOG_PREFIX} Install mkcert (brew install mkcert && mkcert -install) or openssl, then restart.`)
    }
  }
}

const USE_HTTPS = WANT_HTTPS && certsAvailable
const USE_HTTP = WANT_HTTP

// Generate unique server session ID at startup
const SERVER_SESSION_ID = Math.random().toString(36).slice(2) + Date.now().toString(36)

// Optional shared-secret token. When set, every REST request must carry a
// matching X-Haltija-Token header and every widget WebSocket must connect
// with ?token=<value>. Off by default (local dev). Intended as a minimal
// hook for projects embedding haltija in production. Not a substitute for
// TLS or proper auth — those are the embedder's responsibility.
const REQUIRED_TOKEN = process.env.HALTIJA_TOKEN || ''

// Component.js paths for dynamic loading (try multiple locations for compiled binary support)
const componentJsPaths = [
  join(__dirname, '../dist/component.js'),           // Dev mode: relative to src/
  join(__dirname, 'component.js'),                   // Compiled: same dir as binary
  join(process.cwd(), 'dist/component.js'),          // CWD fallback
  join(process.cwd(), 'component.js'),               // CWD direct
]

// Inject the server session ID into the component bundle (bundler emits 'var').
function withSessionId(componentJs: string): string {
  return componentJs.replace(
    /var SERVER_SESSION_ID\s*=\s*["'][^"']*["']/,
    `var SERVER_SESSION_ID = "${SERVER_SESSION_ID}"`
  )
}

// Load component.js fresh on each request to always serve the latest build during
// development. Falls back to the copy embedded into this bundle at build time, so a
// published/relocated server can always serve the widget even without dist/component.js.
function getComponentJs(): string {
  for (const componentJsPath of componentJsPaths) {
    try {
      if (!existsSync(componentJsPath)) continue
      return withSessionId(readFileSync(componentJsPath, 'utf-8'))
    } catch {
      continue
    }
  }
  // No on-disk copy found — serve the embedded fallback (empty only if this server
  // was itself built before the component existed, which the build prevents).
  return COMPONENT_JS ? withSessionId(COMPONENT_JS) : ''
}

// Connected browser clients (WebSocket -> browserId)
const browsers = new Map<WebSocket, string>()

// Window tracking for multi-window support
interface TrackedWindow {
  id: string           // windowId from sessionStorage
  browserId: string    // browserId (changes on page load)
  ws: WebSocket        // WebSocket connection
  url: string          // Current page URL
  title: string        // Current page title
  active: boolean      // Whether window is active (responding to commands)
  connectedAt: number  // When first connected
  lastSeen: number     // Last message time
  label?: string       // Optional agent-assigned label
  windowType?: string  // 'tab', 'popup', or 'iframe'
}
const windows = new Map<string, TrackedWindow>()

// Tab-warning (hidden #3 / focus-ambiguity #2) de-duplication. `recentTabWarnings` maps a warning's
// exact text → when it was last emitted, so an identical repeat within the cooldown is suppressed
// (see warning-dedupe.ts). `HALTIJA_NO_TAB_WARN=1` turns the warnings off entirely.
const recentTabWarnings = new Map<string, number>()
/** Peers already told, on stderr, why the #815 gate refused them (once each; see refusalLogLine). */
const remotePeersTold = new Set<string>()
const TAB_WARN_COOLDOWN_MS = 15_000
const TAB_WARN_DISABLED = process.env.HALTIJA_NO_TAB_WARN === '1'

// Connected agent clients (could be multiple)
const agents = new Set<WebSocket>()

// Track the currently focused window ID (for routing untargeted commands)
let focusedWindowId: string | null = null

/**
 * Point untargeted commands at a specific tab — pure server state, no browser roundtrip (issue #4).
 * Returns the window, or null if it isn't connected. THE single source of truth for the REST
 * handler (`ctx.focusWindow`) and the test-runner `tabs-focus` step, so the two can't drift (the
 * test path used to set `focusedWindowId` directly and skip `updateHjStatus()`).
 */
/** Bumped by every DELIBERATE focus change, so a navigation wait can tell it must not undo one. */
let focusGeneration = 0

function setFocusedWindow(windowId: string): TrackedWindow | null {
  const win = windows.get(windowId)
  if (!win) return null
  focusedWindowId = windowId
  focusGeneration++
  updateHjStatus()
  raiseTabInDesktopApp(windowId)
  return win
}

/**
 * Best-effort: physically bring a tab to the front in the desktop app.
 *
 * Issue #4 established that focus must be SERVER-SIDE — dispatching to the target tab timed out
 * precisely when the target was hidden, which is when you most want to focus it. That rule is intact
 * here, via one observation: **the messenger doesn't have to be the target.** Any live widget can
 * ask the app to raise any tab, because the request travels preload → IPC → main process, and the
 * main process owns every webview. So we send it to a tab we know is awake and let it raise the
 * sleeping one.
 *
 * Strictly fire-and-forget: no pending response, no timeout, no effect on the routing that already
 * succeeded. If the app isn't there, or no tab is awake, focus still works — you just don't get the
 * cosmetic raise. It must never be able to fail the operation it decorates.
 */
function raiseTabInDesktopApp(windowId: string): void {
  if (!isDesktopApp) return
  try {
    // Prefer a VISIBLE tab other than the target: the target may be asleep (that's the whole point),
    // and a hidden messenger's throttled event loop might never deliver the message.
    const candidates = Array.from(windows.values()).filter(isVisibleTab)
    const messenger = candidates.find((w) => w.id !== windowId) || candidates[0]
    if (!messenger) return
    messenger.ws.send(JSON.stringify({
      id: uid(),
      channel: 'tabs',
      action: 'focus',
      payload: { windowId },
      timestamp: Date.now(),
      source: 'server',
    }))
  } catch {
    // Cosmetic only — never let it disturb the focus change that already happened.
  }
}

// Set by the Electron desktop app when it spawns this server. When true the
// server emits __NEED_WINDOW__ to stdout for the parent process to react.
const isDesktopApp = process.env.HALTIJA_DESKTOP === '1'

// Per-launch secret proving a `file://` frame belongs to the app that started this server (review
// M1). Set by the desktop app; absent for a plain `bunx haltija`, where nothing legitimately opens
// a machine-scope socket from a null origin anyway.
const WS_NONCE = process.env.HALTIJA_WS_NONCE || null

/**
 * Idle lifetime bound (issue #39) — the backstop for when teardown never runs at all.
 *
 * Policy, the "is this activity" rule, and the exit message live in `idle-timeout.ts` so they
 * can be unit-tested without launching a server. Note especially why this is NOT keyed on "any
 * REST request": the desktop app polls its own `/status` every 5 seconds, which would refresh
 * the timer forever for `--private --app` — the exact configuration #39 found twelve days old.
 */
let lastActivityAt = Date.now()
const idlePolicy = resolveIdlePolicy({
  HALTIJA_IDLE_TIMEOUT_HOURS: process.env.HALTIJA_IDLE_TIMEOUT_HOURS,
  isPrivate: IS_PRIVATE,
})
if (idlePolicy.invalid !== undefined) {
  console.warn(
    `${LOG_PREFIX} ⚠️  HALTIJA_IDLE_TIMEOUT_HOURS="${idlePolicy.invalid}" is not a number — ` +
      `ignoring it and using ${idlePolicy.source}. (Use 0 to disable, or a number of hours.)`,
  )
}
if (idlePolicy.timeoutMs !== null) {
  // Check once a minute. The bound is measured in hours, so a coarse tick costs nothing and
  // keeps an idle process genuinely idle; `unref` keeps this timer from being the reason the
  // event loop stays alive, which would be an absurd way to implement an idle timeout.
  const idleWatch = setInterval(() => {
    const idleFor = Date.now() - lastActivityAt
    if (!isExpired(Date.now(), lastActivityAt, idlePolicy.timeoutMs)) return
    clearInterval(idleWatch)
    console.log(`${LOG_PREFIX} ${expiryMessage(idleFor, idlePolicy)}`)
    if (IS_PRIVATE && isDesktopApp) {
      // Same reasoning as POST /shutdown: this server is a child of a private Electron app, and
      // exiting only ourselves would orphan the app, its sibling server and its helpers. Signal
      // the parent; its 'will-quit' tears down the whole instance. Exiting anyway is the
      // fallback for a parent that is already gone.
      try {
        if (process.ppid > 1) process.kill(process.ppid, 'SIGTERM')
      } catch {}
    }
    setTimeout(() => process.exit(0), 100)
  }, 60_000)
  if (typeof idleWatch.unref === 'function') idleWatch.unref()
}

// Track the currently active browser ID (legacy, for backwards compatibility)
let activeBrowserId: string | null = null

// Message buffer for late joiners
const messageBuffer: DevMessage[] = []
const MAX_BUFFER = 100

// Snapshot storage (in-memory, keyed by ID)
const snapshots = new Map<string, PageSnapshot>()
const MAX_SNAPSHOTS = 50

// Default agent names — diverse, short, friendly
const DEFAULT_AGENT_NAMES = [
  'Claude', 'Aria', 'Kenji', 'Priya', 'Soren',
  'Amara', 'Ravi', 'Linnea', 'Dayo', 'Mika',
  'Zara', 'Oran', 'Yuki', 'Ines', 'Kofi',
]

// Terminal state
const terminalState = createTerminalState()
const terminalConfig = loadConfig(process.cwd())
const terminalClients = new Set<any>() // WebSocket clients for /ws/terminal
const commandCache = createCommandCache(30000) // 30s TTL

// Task board (loaded on startup)
let taskBoard: TaskBoard | null = null
try {
  taskBoard = loadBoard(process.cwd())
  const summary = getBoardSummary(taskBoard)
  if (summary !== 'empty') updateStatus(terminalState, 'todos', summary)
} catch { /* no task board yet — created on first tasks command */ }

// ==========================================
// File Viewer State
// ==========================================

interface TouchEntry {
  path: string
  op: 'read' | 'write' | 'diff'
  timestamp: number
}

let fileTouches: Map<string, TouchEntry[]> | null = null

function logTouch(shellId: string, filePath: string, op: TouchEntry['op']) {
  if (!fileTouches) fileTouches = new Map()
  if (!fileTouches.has(shellId)) fileTouches.set(shellId, [])
  const touches = fileTouches.get(shellId)!
  // Dedupe: if same path+op is the most recent, just update timestamp
  const last = touches[touches.length - 1]
  if (last?.path === filePath && last?.op === op) {
    last.timestamp = Date.now()
  } else {
    touches.push({ path: filePath, op, timestamp: Date.now() })
  }
  // Cap at 200 entries
  if (touches.length > 200) touches.splice(0, touches.length - 200)
  // Broadcast to terminals
  broadcastToTerminals({ type: 'file-touched', path: filePath, op, shellId, timestamp: Date.now() })
}

function extToLanguage(ext: string): string {
  const map: Record<string, string> = {
    '.js': 'javascript', '.mjs': 'javascript', '.cjs': 'javascript',
    '.ts': 'typescript', '.mts': 'typescript', '.cts': 'typescript',
    '.jsx': 'javascript', '.tsx': 'typescript',
    '.html': 'html', '.htm': 'html',
    '.css': 'css', '.scss': 'css', '.less': 'css',
    '.json': 'json', '.jsonc': 'json',
    '.md': 'markdown', '.mdx': 'markdown',
    '.py': 'python',
    '.sh': 'shell', '.bash': 'shell', '.zsh': 'shell',
    '.yaml': 'yaml', '.yml': 'yaml',
    '.xml': 'xml', '.svg': 'xml',
    '.toml': 'toml',
    '.rs': 'rust', '.go': 'go', '.java': 'java',
    '.c': 'c', '.h': 'c', '.cpp': 'cpp', '.hpp': 'cpp',
    '.rb': 'ruby', '.php': 'php', '.swift': 'swift',
    '.sql': 'sql', '.graphql': 'graphql', '.gql': 'graphql',
  }
  return map[ext] || 'text'
}

// Helper: Update hj (browser) status for terminals
function updateHjStatus() {
  const focusedWindow = focusedWindowId ? windows.get(focusedWindowId) : null
  let hjStatus: string
  if (focusedWindow) {
    try {
      const urlObj = new URL(focusedWindow.url)
      // file:// URLs are the Haltija chrome window itself — show the server address instead
      if (urlObj.protocol === 'file:') {
        hjStatus = `localhost:${PORT}`
      } else {
        hjStatus = urlObj.host || `localhost:${PORT}`
      }
    } catch {
      hjStatus = 'connected'
    }
  } else if (windows.size > 0) {
    hjStatus = `${windows.size} tabs`
  } else {
    hjStatus = STATUS_ITEMS.hj.default
  }
  updateStatus(terminalState, 'hj', hjStatus)
  broadcastToTerminals({ type: 'status', line: getStatusLine(terminalState) })
}

// Recording storage (in-memory, keyed by ID)
interface StoredRecording {
  id: string
  url: string
  title: string
  startTime: number
  endTime: number
  events: unknown[]
  createdAt: number
}
const recordings = new Map<string, StoredRecording>()
const MAX_RECORDINGS = 20

// Active recording sessions (keyed by windowId)
// These survive page navigations - the session persists even when the widget reloads
interface ActiveRecordingSession {
  windowId: string
  startTime: number
  startUrl: string
  events: unknown[]  // SemanticEvent objects streamed from browser
  name?: string      // Optional test name
}
const activeRecordingSessions = new Map<string, ActiveRecordingSession>()

// Create snapshots directory if configured
if (SNAPSHOTS_DIR) {
  try {
    mkdirSync(SNAPSHOTS_DIR, { recursive: true })
    console.log(`${LOG_PREFIX} Snapshots will be saved to: ${SNAPSHOTS_DIR}`)
  } catch (err) {
    console.error(`${LOG_PREFIX} Failed to create snapshots directory:`, err)
  }
}

// Save snapshot to disk if directory is configured
function saveSnapshotToDisk(snapshot: PageSnapshot): void {
  if (!SNAPSHOTS_DIR) return
  try {
    const filePath = join(SNAPSHOTS_DIR, `${snapshot.id}.json`)
    writeFileSync(filePath, JSON.stringify(snapshot, null, 2))
  } catch (err) {
    console.error(`${LOG_PREFIX} Failed to save snapshot to disk:`, err)
  }
}

// Helper to capture a snapshot
async function captureSnapshot(trigger: PageSnapshot['trigger'], context?: PageSnapshot['context']): Promise<string | undefined> {
  try {
    const locationResponse = await requestFromBrowser('navigation', 'location', {})
    if (!locationResponse.success) return undefined
    
    const treeResponse = await requestFromBrowser('dom', 'tree', { 
      selector: 'body', 
      depth: 5,
      compact: true 
    })
    
    const consoleResponse = await requestFromBrowser('console', 'get', {})
    
    const viewportResponse = await requestFromBrowser('eval', 'exec', {
      code: 'JSON.stringify({width: window.innerWidth, height: window.innerHeight})'
    })
    
    const snapshotId = `snap_${Date.now()}_${uid()}`
    const snapshot: PageSnapshot = {
      id: snapshotId,
      timestamp: Date.now(),
      url: locationResponse.data?.url || '',
      title: locationResponse.data?.title || '',
      tree: treeResponse.data || { tag: 'body', text: '[unavailable]' },
      console: consoleResponse.data || [],
      viewport: viewportResponse.success ? JSON.parse(viewportResponse.data) : { width: 0, height: 0 },
      trigger,
      context,
    }
    
    if (snapshots.size >= MAX_SNAPSHOTS) {
      const oldest = snapshots.keys().next().value
      if (oldest) snapshots.delete(oldest)
    }
    snapshots.set(snapshotId, snapshot)
    saveSnapshotToDisk(snapshot)
    
    return snapshotId
  } catch {
    return undefined
  }
}

// Pending responses (request id -> resolver)
const pendingResponses = new Map<string, {
  resolve: (r: DevResponse) => void
  timeout: ReturnType<typeof setTimeout>
}>()

// Generate unique IDs
const uid = () => Math.random().toString(36).slice(2) + Date.now().toString(36)

// Validation helper for POST endpoints
interface FieldSpec {
  name: string
  type: 'string' | 'number' | 'boolean' | 'object' | 'array'
  required?: boolean
}

function validateBody(
  body: Record<string, unknown>,
  fields: FieldSpec[],
  endpoint: string
): { valid: true } | { valid: false; error: string; hint?: string } {
  const errors: string[] = []
  const expectedFields: string[] = []
  
  for (const field of fields) {
    expectedFields.push(`${field.name}: ${field.type}${field.required ? '' : '?'}`)
    const value = body[field.name]
    
    if (field.required && (value === undefined || value === null)) {
      errors.push(`missing required field "${field.name}"`)
      continue
    }
    
    if (value !== undefined && value !== null) {
      const actualType = Array.isArray(value) ? 'array' : typeof value
      if (actualType !== field.type) {
        errors.push(`"${field.name}" should be ${field.type}, got ${actualType}`)
      }
    }
  }
  
  if (errors.length > 0) {
    // Name the endpoint and show a runnable shape. "root: Missing url" tells a caller what broke but
    // not how to fix it; the point of an error is the next action, not the diagnosis.
    const cli = cliNameForEndpoint(endpoint)
    return {
      valid: false,
      error: `${endpoint}: ${errors.join(', ')}`,
      hint:
        `Expected body: { ${expectedFields.join(', ')} }. ` +
        (cli ? `Try \`hj ${cli} --help\` for usage, ` : '') +
        `\`hj api\` for the full reference, or GET ${endpoint} to see this endpoint's schema.`,
    }
  }
  
  return { valid: true }
}

// Helper to return validation error response
function validationError(result: { error: string; hint?: string }, headers: Record<string, string>): Response {
  return Response.json({ 
    success: false, 
    error: result.error,
    hint: result.hint 
  }, { status: 400, headers })
}

// Helper for "wrong method" responses
function wrongMethod(endpoint: string, correctMethod: string, headers: Record<string, string>): Response {
  return Response.json({
    success: false,
    error: `${endpoint} requires ${correctMethod}`,
    hint: `Use: curl -X ${correctMethod} http://localhost:${PORT}${endpoint}` + 
          (correctMethod === 'POST' ? ' -H "Content-Type: application/json" -d \'{"..."}\'': '')
  }, { status: 405, headers })
}

// Schema-based endpoint handler
// - GET on POST endpoints returns self-documenting schema
// - POST validates body against schema before calling handler
function schemaEndpoint(
  ep: api.EndpointDef,
  req: Request,
  headers: Record<string, string>,
  handler: (body: any) => Promise<Response>
): Promise<Response> | Response {
  if (req.method === 'GET' && ep.method === 'POST') {
    // Self-documenting: return schema info
    return Response.json(api.getEndpointDocs(ep), { headers })
  }
  
  if (req.method !== ep.method) {
    return wrongMethod(ep.path, ep.method, headers)
  }
  
  // For POST, validate body
  if (ep.method === 'POST') {
    return req.json().then(body => {
      const validation = api.validateInput(ep, body)
      if (!validation.valid) {
        return Response.json({
          success: false,
          error: validation.error,
          schema: api.getInputSchema(ep),
        }, { status: 400, headers })
      }
      return handler(body)
    }).catch(() => {
      return Response.json({
        success: false,
        error: 'Invalid JSON body',
        schema: api.getInputSchema(ep),
      }, { status: 400, headers })
    })
  }
  
  return handler({})
}

function bufferMessage(msg: DevMessage) {
  messageBuffer.push(msg)
  if (messageBuffer.length > MAX_BUFFER) {
    messageBuffer.shift()
  }
}

// Clear only mutation-related messages from buffer
function clearMutationMessages() {
  for (let i = messageBuffer.length - 1; i >= 0; i--) {
    if (messageBuffer[i].channel === 'mutations') {
      messageBuffer.splice(i, 1)
    }
  }
}

function broadcast(msg: DevMessage, exclude?: WebSocket) {
  const data = JSON.stringify(msg)
  
  // Send to browsers (system messages only - for tab coordination)
  if (msg.channel === 'system') {
    for (const [ws] of browsers) {
      if (ws !== exclude && ws.readyState === WebSocket.OPEN) {
        ws.send(data)
      }
    }
  }
  
  // Send to agents (everything except system messages)
  if (msg.channel !== 'system') {
    for (const ws of agents) {
      if (ws !== exclude && ws.readyState === WebSocket.OPEN) {
        ws.send(data)
      }
    }
  }
}

function sendToBrowsers(msg: DevMessage) {
  const data = JSON.stringify(msg)
  for (const [ws] of browsers) {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(data)
    }
  }
}

function sendToAgents(msg: DevMessage | DevResponse) {
  const data = JSON.stringify(msg)
  for (const ws of agents) {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(data)
    }
  }
}

function broadcastToTerminals(msg: Record<string, any>) {
  const data = JSON.stringify(msg)
  for (const ws of terminalClients) {
    try {
      if ((ws as any).readyState === WebSocket.OPEN) {
        (ws as any).send(data)
      }
    } catch { /* ignore dead sockets */ }
  }
}

// Send request to browser and wait for response
// If windowId is provided, send only to that window; otherwise send to focused window or all
/**
 * Which tab an untargeted (or targeted) command goes to. ONE definition: requestFromBrowser uses it
 * to send, and /navigate uses it to know which tab to wait on. Order: the named window, else the
 * focused one, else the most recently seen active one, else the most recently seen of any.
 */
function pickTargetWindow(windowId?: string) {
  if (windowId) return windows.get(windowId) ?? null
  if (focusedWindowId && windows.has(focusedWindowId)) return windows.get(focusedWindowId)!
  const byRecency = (a: { lastSeen: number }, b: { lastSeen: number }) => b.lastSeen - a.lastSeen
  const active = Array.from(windows.values()).filter((w) => w.active).sort(byRecency)
  if (active.length > 0) return active[0]
  return Array.from(windows.values()).sort(byRecency)[0] ?? null
}

/** Snapshot of the tab a navigation is about to go to, for `waitForNewPage`. */
function pageTarget(windowId?: string): PageTarget | null {
  const w = pickTargetWindow(windowId)
  return w ? { id: w.id, browserId: w.browserId ?? null, windowType: w.windowType, focused: w.id === focusedWindowId, url: w.url } : null
}

/**
 * Wait until a navigated tab's widget is back from the NEW page, and say which window it is (the
 * rule, including the cross-origin new-windowId case, is `returnedWindow` in page-wait.ts).
 *
 * If the navigated tab was the focused one, focus follows it to wherever it came back, so the next
 * untargeted command reaches the page just loaded rather than whatever focus fell back to.
 *
 * Polls every 25 ms with no fixed sleeps: the widget accepts commands as soon as it has sent
 * `connected`, which is what makes it appear here, so the old 100 ms + 300 ms pauses were dead time
 * (measured: 407 ms per navigate for a 21 ms reconnect). The test runner's `navigate` step and the
 * /navigate and /refresh endpoints all wait through here.
 */
/** How long a possible-but-unproven tab is given to turn out to be the real one coming back. */
const CANDIDATE_GRACE_MS = 2000

async function waitForNewPage(
  target: PageTarget | null,
  opts: { timeoutMs?: number; expectedOrigin?: string | null } = {},
): Promise<{ reconnected: boolean; windowId?: string; candidate?: { windowId: string; url: string } }> {
  const deadline = Date.now() + clampPageWait(opts.timeoutMs)
  const known = new Set(windows.keys())
  const generation = focusGeneration
  let candidateSince: number | null = null
  for (;;) {
    const back = returnedWindow(windows, target, known, opts.expectedOrigin ?? null)
    if (back?.confirmed) {
      // Focus follows the tab only if it had focus and nobody changed focus on purpose meanwhile
      // (a user switching desktop tabs, another agent's tabs-focus): a snapshot must not undo that.
      // A tab that returns HIDDEN (window minimised or covered while the agent works) still gets
      // focus back: the disconnect had handed it to an arbitrary window, and untargeted commands
      // silently went there (round-4 review). A tab that took focus by becoming visible meanwhile
      // bumped focusGeneration, so it keeps it.
      if (target?.focused && focusGeneration === generation && focusedWindowId !== back.window.id) {
        setFocusedWindow(back.window.id)
      }
      return { reconnected: true, windowId: back.window.id }
    }
    if (back) {
      // Not provably the tab: a cross-site navigation wiped its identity, OR an unrelated tab opened
      // in the gap after the old page unloaded while the real one is still loading. Give the real
      // tab CANDIDATE_GRACE_MS to come back as itself before reporting the candidate — reporting at
      // first sight misfired on exactly that second case. Either way it is never claimed as the
      // tab and never given focus.
      candidateSince ??= Date.now()
      if (Date.now() - candidateSince >= CANDIDATE_GRACE_MS || Date.now() >= deadline) {
        return { reconnected: false, candidate: { windowId: back.window.id, url: back.window.url } }
      }
    } else {
      candidateSince = null
    }
    if (Date.now() >= deadline) return { reconnected: false }
    await new Promise((r) => setTimeout(r, 25))
  }
}

async function requestFromBrowser(
  channel: string, 
  action: string, 
  payload: any,
  timeoutMs = 5000,
  windowId?: string
): Promise<DevResponse> {
  if (browsers.size === 0) {
    return { id: '', success: false, error: 'No browser connected. Start a browser and visit the Haltija server URL, or launch the Haltija desktop app.', timestamp: Date.now() }
  }
  
  const id = uid()
  
  // Include windowId in payload if targeting specific window
  const targetPayload = windowId ? { ...payload, windowId } : payload
  
  const msg: DevMessage = {
    id,
    channel,
    action,
    payload: targetPayload,
    timestamp: Date.now(),
    source: 'agent',
  }
  
  return new Promise((resolve) => {
    // Track the window we actually send to, so a result that came from a HIDDEN tab can say so
    // instead of passing off a plausible-but-wrong answer as fact (issue #3).
    let sentTo: { id: string; title?: string; active?: boolean } | null = null
    // Attach warnings (if any) to whatever the tab answers: the tab was asleep (#3) and/or *focus*
    // rather than the caller's directory chose which tab answered (#2). Both can apply at once.
    // Also runs on the TIMEOUT path — a hidden tab whose rAF-driven eval never resolves is exactly
    // when the "this tab is asleep" caveat is most useful (it explains *why* it timed out).
    const attachWarning = (res: DevResponse): DevResponse => {
      if (TAB_WARN_DISABLED) return res
      const hidden = hiddenTabWarning(sentTo)
      // The measured counterpart to `hidden`: a tab can report itself visible and still not be
      // painting (occluded, offscreen, display asleep). See stalePaintWarning / issue #28.
      const stale = stalePaintWarning(sentTo, res.paintAgeMs)
      const ambiguous = ambiguousFocusWarning({
        windows: Array.from(windows.values()),
        sentToId: sentTo?.id,
        wasTargeted: !!windowId,
      })
      const warning = [hidden, stale, ambiguous].filter(Boolean).join('\n\n')
      if (!warning) return res
      // ALWAYS report the condition; only mark whether it's a repeat. De-duplication is a
      // *presentation* concern (don't spam a human with the same block on every command), so the
      // client decides — `hj` stays quiet on a repeat, but `--strict` fails on ANY warning.
      // Withholding the field instead (as this did originally) silently defeated strict mode: the
      // first command in a lane failed, every later one within the cooldown saw no warning and
      // passed — the exact "detection doesn't reach the exit code" bug strict mode exists to fix.
      const repeated = !shouldEmitWarning(warning, recentTabWarnings, Date.now(), TAB_WARN_COOLDOWN_MS)
      return repeated ? { ...res, warning, warningRepeated: true } : { ...res, warning }
    }

    const timeout = setTimeout(() => {
      pendingResponses.delete(id)
      resolve(attachWarning({ id, success: false, error: 'Timeout', timestamp: Date.now() }))
    }, timeoutMs)

    const resolveWithLiveness = (res: DevResponse) => resolve(attachWarning(res))
    pendingResponses.set(id, { resolve: resolveWithLiveness, timeout })
    
    const target = pickTargetWindow(windowId)
    if (target) {
      sentTo = target
      target.ws.send(JSON.stringify(msg))
    } else {
      clearTimeout(timeout)
      pendingResponses.delete(id)
      resolve({
        id,
        success: false,
        error: windowId
          ? `Window ${windowId} not found`
          : 'No browser windows connected. Open a page in the Haltija desktop app or inject the widget into your page.',
        timestamp: Date.now(),
      })
    }
  })
}

// Handle incoming WebSocket message
function handleMessage(ws: WebSocket, raw: string, isBrowser: boolean) {
  try {
    const data = JSON.parse(raw)
    
    // Check if it's a response to a pending request
    if ('success' in data && pendingResponses.has(data.id)) {
      const pending = pendingResponses.get(data.id)!
      clearTimeout(pending.timeout)
      pendingResponses.delete(data.id)
      pending.resolve(data as DevResponse)
      
      // Also forward to agents
      sendToAgents(data)
      return
    }
    
    const msg = data as DevMessage
    
    // Handle recording save messages - store the recording server-side
    if (msg.channel === 'recording' && msg.action === 'save' && msg.payload) {
      const payload = msg.payload as { id: string; url: string; title: string; startTime: number; endTime: number; events: unknown[] }
      const recording: StoredRecording = {
        id: payload.id,
        url: payload.url,
        title: payload.title,
        startTime: payload.startTime,
        endTime: payload.endTime,
        events: payload.events,
        createdAt: Date.now(),
      }
      
      // Evict oldest if over limit
      if (recordings.size >= MAX_RECORDINGS) {
        const oldest = recordings.keys().next().value
        if (oldest) recordings.delete(oldest)
      }
      recordings.set(recording.id, recording)
      console.log(`${LOG_PREFIX} Saved recording: ${recording.id} (${recording.events.length} events)`)
    }
    
    // Handle streamed recording events from browser (for cross-page recording)
    if (msg.channel === 'recording' && msg.action === 'event' && msg.payload) {
      const payload = msg.payload as { windowId: string; event: unknown }
      const session = activeRecordingSessions.get(payload.windowId)
      if (session) {
        session.events.push(payload.event)
      }
    }
    
    // Don't buffer system messages, but do broadcast them
    if (msg.channel !== 'system') {
      bufferMessage(msg)
    }
    
    // Broadcast all messages
    broadcast(msg, ws)
    
  } catch (err) {
    console.error(`${LOG_PREFIX} Invalid message:`, err)
  }
}

// ============================================
// Schema-driven API Router
// ============================================

/**
 * The headers on every JSON response.
 *
 * ONE definition, used by both the router context and the REST handler. There
 * used to be two copies, and `X-Haltija-Version` was added to only one — so the
 * documented "hj warns about version skew on any command" was quietly false for
 * every routed endpoint (/tree, /click, /type, …), which is every command that
 * matters.
 *
 * CORS includes Private Network Access so HTTPS pages can reach this localhost
 * server. `X-Haltija-Version` lets hj notice on ANY command that it is a different
 * version from the server it is driving, without spending an extra round trip.
 */
function jsonHeaders(): Record<string, string> {
  return {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Access-Control-Request-Private-Network, X-Haltija-Token',
    'Access-Control-Allow-Private-Network': 'true',
    'Access-Control-Expose-Headers': 'X-Haltija-Version',
    'Content-Type': 'application/json',
    'X-Haltija-Version': VERSION,
  }
}

// Create context factory for the router
const createHandlerContext = (req: Request, url: URL): HandlerContext => {
  // Window targeting: ?window=<id> query param, otherwise the focused window
  const targetWindowId = url.searchParams.get('window') || undefined

  const headers = jsonHeaders()

  // Helper to get window info for response context
  const getWindowInfo = (windowId?: string) => {
    const id = windowId || targetWindowId || focusedWindowId
    if (!id) return undefined
    const win = windows.get(id)
    if (!win) return undefined
    return { id, url: win.url, title: win.title }
  }

  // Recording session management (for cross-page recording)
  const startRecordingSession = (windowId: string, startUrl: string, name?: string) => {
    activeRecordingSessions.set(windowId, {
      windowId,
      startTime: Date.now(),
      startUrl,
      events: [],
      name,
    })
    console.log(`${LOG_PREFIX} Started recording session for window ${windowId}`)
  }
  
  const stopRecordingSession = (windowId: string) => {
    const session = activeRecordingSessions.get(windowId)
    if (session) {
      activeRecordingSessions.delete(windowId)
      console.log(`${LOG_PREFIX} Stopped recording session for window ${windowId} (${session.events.length} events)`)
    }
    return session
  }
  
  const getRecordingSession = (windowId: string) => {
    return activeRecordingSessions.get(windowId)
  }
  
  // Save a recording to permanent storage
  const saveRecording = (recording: StoredRecording) => {
    // Evict oldest if over limit
    if (recordings.size >= MAX_RECORDINGS) {
      const oldest = recordings.keys().next().value
      if (oldest) recordings.delete(oldest)
    }
    recordings.set(recording.id, recording)
    console.log(`${LOG_PREFIX} Saved recording: ${recording.id} (${recording.events.length} events)`)
  }
  
  // List all saved recordings
  const listRecordings = () => {
    return Array.from(recordings.values()).map(r => ({
      id: r.id,
      url: r.url,
      title: r.title,
      startTime: r.startTime,
      endTime: r.endTime,
      eventCount: r.events.length,
      createdAt: r.createdAt,
    }))
  }
  
  // Get a specific recording
  const getRecording = (id: string) => {
    return recordings.get(id)
  }
  
  // requestFromBrowser wrapper. In desktop app mode, waits briefly for a
  // content tab to connect if none are present (common startup race where
  // hj runs before the widget connects, or no content tab is open yet).
  // Desktop app: if no windows are connected, signal the parent process to
  // create one and wait briefly. Skip for plain server mode to avoid blocking.
  const ensureDesktopWindow = async () => {
    if (isDesktopApp && windows.size === 0) {
      console.log('__NEED_WINDOW__')
      const waitStart = Date.now()
      while (Date.now() - waitStart < 8000) {
        if (windows.size > 0) break
        await new Promise(r => setTimeout(r, 250))
      }
    }
  }
  const routedRequest: typeof requestFromBrowser = async (
    channel, action, payload, timeoutMs?, windowId?
  ) => {
    await ensureDesktopWindow()
    const effectiveWindowId = windowId || targetWindowId
    return requestFromBrowser(channel, action, payload, timeoutMs, effectiveWindowId)
  }

  return {
    requestFromBrowser: routedRequest,
    targetWindowId,
    // Same resolution routedRequest applies, so a caller waiting on "the tab this command went to"
    // waits on the right one.
    // After the same need-window wait routedRequest applies. Resolving the target BEFORE it (the
    // first version) left a desktop cold start with no target, and a null target accepted the tab
    // that had just connected — the unchanged page — as "reconnected" (beta.2 review).
    commandTarget: async (windowId?: string) => {
      await ensureDesktopWindow()
      return pageTarget(windowId || targetWindowId)
    },
    waitForNewPage,
    headers,
    url,
    getWindowInfo,
    // Server-side focus: point untargeted commands at a specific tab without dispatching anything to
    // the browser (so it never times out on a hidden tab — issue #4). "Focus follows the visible
    // tab" still applies on a real visibilitychange, which is correct: if the user physically
    // switches tabs, that's genuine intent that should win over a stale CLI pin.
    focusWindow: (windowId: string) => {
      const win = setFocusedWindow(windowId)
      if (!win) {
        return { ok: false, error: `Tab ${windowId} not found (run \`hj tabs\` to list connected tabs)` }
      }
      return { ok: true, active: win.active, windowType: win.windowType, title: win.title }
    },
    startRecordingSession,
    stopRecordingSession,
    getRecordingSession,
    saveRecording,
    listRecordings,
    getRecording,
  }
}

// Create the router instance
const apiRouter = createRouter(createHandlerContext)

// REST API handlers
/**
 * `viaMachineChannel` is true only for requests that arrived on the stdio channel (#40). It is a
 * PARAMETER, not something read off the request: a value derived from a header would be forgeable
 * by exactly the callers this distinguishes against, which would reintroduce the hole.
 */
async function handleRest(req: Request, viaMachineChannel = false): Promise<Response> {
  const url = new URL(req.url)
  const path = url.pathname

  // Idle lifetime (#39): a client doing work keeps the instance alive. Timer-driven polling from
  // our own UI deliberately does not — see `countsAsActivity`.
  if (countsAsActivity(path, req.method)) lastActivityAt = Date.now()

  // Window targeting: ?window=<windowId> routes command to specific window
  // If not specified, command goes to all active windows
  const targetWindowId = url.searchParams.get('window') || undefined
  
  const headers = jsonHeaders()

  // Machine control is not served over the network (#40). Placed HERE, before the token check and
  // before any routing, so it cannot be reached by a route registered further down — the point of
  // a prefix refusal is that it also covers the route nobody has written yet.
  if (!viaMachineChannel && isRefusedMachineControlPath(path)) {
    const refusal = machineControlRefusal(path)
    return Response.json(refusal.body, { status: refusal.status, headers })
  }

  if (req.method === 'OPTIONS') {
    return new Response(null, { headers })
  }

  // Token check (only when REQUIRED_TOKEN is set). The /inject.js endpoint
  // is exempt because it must be reachable to bootstrap the widget — but
  // the widget's WebSocket connection is still gated by token below.
  if (REQUIRED_TOKEN && path !== '/inject.js' && path !== '/component.js' && path !== '/dev.js') {
    const provided = req.headers.get('X-Haltija-Token') || url.searchParams.get('token') || ''
    if (provided !== REQUIRED_TOKEN) {
      return Response.json({ error: 'Unauthorized: missing or invalid X-Haltija-Token' }, { status: 401, headers })
    }
  }

  // Static files for bookmarklet injection
  // Replace placeholders with actual URLs based on request protocol
  if (path === '/inject.js') {
    const isSecure = req.url.startsWith('https:')
    const protocol = isSecure ? 'https' : 'http'
    const wsProtocol = isSecure ? 'wss' : 'ws'
    const port = isSecure ? HTTPS_PORT : PORT
    // POINT THE PAGE BACK AT WHATEVER HOST IT USED TO REACH US, not at "localhost".
    //
    // These scripts are handed to a browser, and `localhost` there means the BROWSER's machine. A
    // page loaded from another device on the LAN — `http://macbook.local:8700/inject.js`, or a
    // fixed IP — was told to connect to its OWN localhost, where nothing is listening. It fails
    // silently: no widget, `hj where` reports 0 tabs, and the natural conclusion is that your setup
    // is wrong. Same shape as the mixed-content trap in #33, one layer down.
    //
    // The Host header is exactly "how the client reached us", so it is the right answer for LAN
    // hostnames, Bonjour `.local` names, fixed IPs and tunnels alike — and it degrades to
    // `localhost` when that is genuinely what was used.
    const reachedHost = new URL(req.url).hostname || 'localhost'
    const serverUrl = `${protocol}://${reachedHost}:${port}`
    const wsUrl = `${wsProtocol}://${reachedHost}:${port}/ws/browser`
    
    const code = injectorCode
      .replace('__SERVER_URL__', serverUrl)
      .replace('__WS_URL__', wsUrl)
      .replace('__VERSION__', VERSION)
    
    return new Response(code, { 
      headers: { ...headers, 'Content-Type': 'application/javascript; charset=utf-8' } 
    })
  }
  
  if (path === '/component.js') {
    const componentJs = getComponentJs()
    if (!componentJs) {
      return new Response(
        '// Haltija component bundle unavailable.\n' +
        '// This server was built without the browser component. Run `bun run build`\n' +
        '// in the haltija source, or reinstall the package (a complete publish ships\n' +
        '// dist/component.js and embeds it in the server bundle).',
        {
          status: 503,
          headers: { ...headers, 'Content-Type': 'application/javascript; charset=utf-8' }
        }
      )
    }
    return new Response(componentJs, { 
      headers: { ...headers, 'Content-Type': 'application/javascript; charset=utf-8' } 
    })
  }
  
  // Serve the icon SVG (embedded at build time)
  if (path === '/icon.svg') {
    return new Response(ICON_SVG, {
      headers: { ...headers, 'Content-Type': 'image/svg+xml' }
    })
  }
  
  // Dev mode one-liner endpoint - injects widget with localhost check and console badge
  if (path === '/dev.js') {
    const isSecure = req.url.startsWith('https:')
    const protocol = isSecure ? 'https' : 'http'
    const wsProtocol = isSecure ? 'wss' : 'ws'
    const port = isSecure ? HTTPS_PORT : PORT
    // Same reasoning as /inject.js above: `localhost` in a served script means the BROWSER's
    // machine, so a page reached over the LAN or Bonjour must be pointed back at the host it used.
    const reachedHost = new URL(req.url).hostname || 'localhost'
    const serverUrl = `${protocol}://${reachedHost}:${port}`
    const wsUrl = `${wsProtocol}://${reachedHost}:${port}/ws/browser`
    
    const devCode = `
// ${PRODUCT_NAME}: Browser control for AI agents
// Remove this before deploying to production!
(function() {
  // Only run on localhost
  if (!/^localhost$|^127\\./.test(location.hostname)) {
    console.warn('%c${LOG_PREFIX}%c Skipped - not localhost', 
      'background:#ef4444;color:white;padding:2px 6px;border-radius:3px;font-weight:bold',
      'color:#ef4444');
    return;
  }
  
  // Don't inject twice
  if (document.querySelector('${TAG_NAME}')) return;
  
  // Announce ourselves
  console.log(
    '%c🧝 ${PRODUCT_NAME}%c connected %c⚠️ Remove before production!',
    'background:#6366f1;color:white;padding:2px 8px;border-radius:3px 0 0 3px;font-weight:bold',
    'background:#22c55e;color:white;padding:2px 8px',
    'background:#f97316;color:white;padding:2px 8px;border-radius:0 3px 3px 0'
  );
  
  // Fetch and inject the component (cache-bust with timestamp)
  fetch('${serverUrl}/inject.js?_=' + Date.now())
    .then(r => r.text())
    .then(eval)
    .catch(e => {
      console.error('%c${LOG_PREFIX}%c Failed to connect:', 
        'background:#ef4444;color:white;padding:2px 6px;border-radius:3px;font-weight:bold',
        'color:#ef4444', e.message);
    });
})();
`
    return new Response(devCode, { 
      headers: { ...headers, 'Content-Type': 'application/javascript; charset=utf-8' } 
    })
  }
  
  // Serve a simple test page
  if (path === '/' || path === '/test' || path === '/test.html') {
    const isSecure = req.url.startsWith('https:')
    const protocol = isSecure ? 'https' : 'http'
    const port = isSecure ? HTTPS_PORT : PORT
    // Check if request is from Electron app (via user agent or referrer)
    const userAgent = req.headers.get('user-agent') || ''
    const isElectronApp = userAgent.includes('Electron')
    const html = generateTestPage(protocol, port, isElectronApp)
    return new Response(html, { 
      headers: { ...headers, 'Content-Type': 'text/html' } 
    })
  }
  
  // Server version
  const SERVER_VERSION = VERSION
  
  // Built-in docs (shipped with Haltija)
  const builtinDocs: Record<string, { path: string; description: string }> = {
    'ux-crimes': {
      path: join(__dirname, '../docs/UX-CRIMES.md'),
      description: 'The Haltija Criminal Code - 35 detectable UX anti-patterns'
    }
  }
  
  // Helper to get all available docs (built-in + custom)
  function getAvailableDocs(): Array<{ name: string; description: string; source: 'builtin' | 'custom' }> {
    const docs: Array<{ name: string; description: string; source: 'builtin' | 'custom' }> = []
    
    // Add built-in docs
    for (const [name, info] of Object.entries(builtinDocs)) {
      if (existsSync(info.path)) {
        docs.push({ name, description: info.description, source: 'builtin' })
      }
    }
    
    // Add custom docs from DOCS_DIR
    if (DOCS_DIR && existsSync(DOCS_DIR)) {
      try {
        const files = readdirSync(DOCS_DIR)
        for (const file of files) {
          if (file.endsWith('.md')) {
            const name = file.replace(/\.md$/, '')
            // Custom docs can override built-in
            const existing = docs.findIndex(d => d.name === name)
            if (existing >= 0) {
              docs[existing] = { name, description: `(custom override)`, source: 'custom' }
            } else {
              // Try to extract description from first line
              try {
                const content = readFileSync(join(DOCS_DIR, file), 'utf-8')
                const firstLine = content.split('\n')[0]?.replace(/^#\s*/, '').trim() || file
                docs.push({ name, description: firstLine, source: 'custom' })
              } catch {
                docs.push({ name, description: file, source: 'custom' })
              }
            }
          }
        }
      } catch {
        // Ignore read errors
      }
    }
    
    return docs.sort((a, b) => a.name.localeCompare(b.name))
  }
  
  // Helper to get a specific doc by name
  function getDoc(name: string): { content: string; source: 'builtin' | 'custom' } | null {
    // Check custom docs first (allows override)
    if (DOCS_DIR && existsSync(DOCS_DIR)) {
      const customPath = join(DOCS_DIR, `${name}.md`)
      if (existsSync(customPath)) {
        try {
          return { content: readFileSync(customPath, 'utf-8'), source: 'custom' }
        } catch {
          // Fall through to builtin
        }
      }
    }
    
    // Check built-in docs
    const builtin = builtinDocs[name]
    if (builtin && existsSync(builtin.path)) {
      try {
        return { content: readFileSync(builtin.path, 'utf-8'), source: 'builtin' }
      } catch {
        return null
      }
    }
    
    return null
  }
  
  // List all available docs (discovery endpoint)
  if (path === '/docs/list' && req.method === 'GET') {
    const docs = getAvailableDocs()
    return Response.json({ 
      docs,
      customDocsDir: DOCS_DIR || null,
      hint: 'Use GET /docs/:name to fetch a specific doc'
    }, { headers })
  }
  
  // Get a specific doc by name
  // Match /docs/xyz where xyz is NOT 'list' (already handled above)
  const docMatch = path.match(/^\/docs\/([^/]+)$/)
  if (docMatch && docMatch[1] !== 'list' && req.method === 'GET') {
    const docName = docMatch[1]
    const doc = getDoc(docName)
    if (doc) {
      return new Response(doc.content, { 
        headers: { 
          ...headers, 
          'Content-Type': 'text/markdown',
          'X-Doc-Source': doc.source
        } 
      })
    } else {
      const available = getAvailableDocs().map(d => d.name)
      return Response.json({ 
        error: `Doc '${docName}' not found`,
        available,
        hint: DOCS_DIR ? `Add ${docName}.md to ${DOCS_DIR}` : 'Use --docs-dir to add custom docs'
      }, { status: 404, headers })
    }
  }
  
  // Agent documentation endpoint - everything an LLM needs to use this tool
  if (path === '/docs' && req.method === 'GET') {
    return new Response(DOCS_MD, {
      headers: { ...headers, 'Content-Type': 'text/plain; charset=utf-8' }
    })
  }

  // Agent discovery file (https://llmstxt.org) — concise, link-first capability overview
  if (path === '/llms.txt' && req.method === 'GET') {
    return new Response(embedDocsForServer(LLMS_TXT, { httpPort: PORT, httpsPort: httpsServer ? HTTPS_PORT : null }), {
      headers: { ...headers, 'Content-Type': 'text/plain; charset=utf-8' }
    })
  }


  // Full API reference endpoint (served from embedded API.md)
  if (path === '/api' && req.method === 'GET') {
    return new Response(API_MD, { 
      headers: { ...headers, 'Content-Type': 'text/plain; charset=utf-8' } 
    })
  }

  // Compact JSON endpoint listing for agent discoverability
  // Returns minimal info about all endpoints - what an agent needs to understand capabilities
  if (path === '/endpoints' && req.method === 'GET') {
    const endpointList = api.ALL_ENDPOINTS.map(ep => {
      const inputSchema = api.getInputSchema(ep)
      const params = inputSchema && typeof inputSchema === 'object' && 'properties' in inputSchema
        ? Object.keys((inputSchema as any).properties || {})
        : []
      return {
        path: ep.path,
        method: ep.method,
        summary: ep.summary,
        params,
        category: (ep as any).category || 'other',
      }
    })
    return Response.json({ 
      endpoints: endpointList,
      count: endpointList.length,
      hint: 'GET /api for full documentation, GET /docs for quick start'
    }, { headers })
  }

  // ============================================
  // Schema-driven router (Phase 1: fall through if no handler)
  // ============================================
  // Try the new router first - it will return null if no handler registered
  const routerResponse = await apiRouter(req)
  if (routerResponse) {
    return routerResponse
  }

  // Status endpoint - includes window summary to avoid follow-up /windows call
  if (path === '/status') {
    const mcpStatus = getMcpStatus()

    const allWindows = Array.from(windows.values())

    const windowList = allWindows.map(w => ({
      // The shared shape, then this endpoint's extras. Both endpoints hand-rolled it, and the
      // expressions LOOKED different enough that a reviewer reasonably concluded they disagreed on
      // polarity. They didn't — but `summarizeWindow`'s doc comment claimed to be "the shape both
      // /status and /windows report" while being called by nothing outside its own test, so the
      // docs described an architecture that did not exist. Fixed by making the comment true.
      //
      // `hidden` here also used to read `!isVisibleTab({ ...w, windowType: 'tab' })`: forcing the
      // type neutered the helper's top-level check (making it a wordy `!isVisible`) and cloned
      // every window — including its live `ws` handle — on every /status poll.
      ...summarizeWindow(w),
      title: w.title?.slice(0, 50) || '(untitled)',
      focused: w.id === focusedWindowId,
      recording: activeRecordingSessions.has(w.id),
    }))
    
    // Count active recordings
    const activeRecordings = activeRecordingSessions.size
    
    return Response.json({
      ok: allWindows.length > 0,
      windows: windowList,
      // "Server is up" is NOT "server is drivable" (issue #11). A 200 from /status only proves the
      // former; an adopter that treats it as the latter skips spawning its own browser and then
      // fails much later on a timeout. `ready` is the signal that actually predicts success: at
      // least one top-level TAB is connected. Mirrors /windows.
      ready: isDrivable(allWindows),
      // The window an untargeted command goes to RIGHT NOW (pickTargetWindow — the one rule). hj
      // doctor reads this instead of re-deriving it: its own fallback picked the first visible tab
      // where the server picks the most recently seen active one, so with nothing focused it could
      // describe a different tab than the one commands reach (#3123).
      targetWindowId: pickTargetWindow()?.id ?? null,
      serverVersion: SERVER_VERSION,
      // Lets a newer server identify us without shelling out to lsof.
      pid: process.pid,
      recording: activeRecordings > 0,
      activeRecordings,
      // True when this server is hosted by the Haltija desktop app — hj uses
      // this to know it should NOT auto-launch a second Haltija.app instance.
      desktopApp: isDesktopApp,
      // Legacy fields for backwards compatibility
      browsers: browsers.size,
      agents: agents.size,
      mcp: {
        configured: mcpStatus.configured,
      },
      // WHICH TRANSPORTS ARE ACTUALLY OPEN, and why one is not (issue #32).
      //
      // The channel is shared across local projects, so the cost of one project's transport choice
      // is paid by a DIFFERENT project: an instance that came up HTTP-only because its install had
      // no certs leaves an HTTPS page with nothing to import (in Safari, WebKit blocks
      // http://localhost from https as mixed content; Chromium/Firefox allow it, and only the
      // fallback loader snippet uses that — engine table in src/transports.ts),
      // and everything still LOOKS healthy — `hj where` said "haltija 1.12.2, 1 tab", the dev
      // server logged "ready", and commands routed to the other project's page. Diagnosing it took
      // reading server.js and lsof, because a half-open channel and a fully-open one were
      // indistinguishable from outside. Now they are not.
      // Private instances are isolated by construction, so a missing HTTPS transport there denies
      // nobody else — the cross-project consequence in #32 is a SHARED-channel property. Reported so
      // the CLI can say the true thing rather than the alarming one.
      isPrivate: IS_PRIVATE,
      transports: {
        http: { port: PORT, listening: USE_HTTP },
        https: {
          port: HTTPS_PORT || null,
          listening: httpsServer !== null,
          reason: httpsServer !== null
            ? undefined
            : !WANT_HTTPS
              ? `not requested (mode=${MODE})`
              : !certsAvailable
                ? httpsDownReason ?? `no certs at ${certsDir}`
                : httpsDownReason ?? `port ${HTTPS_PORT} is held by another process`,
        },
      },
    }, { headers })
  }

  // Stats endpoint - efficiency and usage metrics
  if (path === '/stats' && req.method === 'GET') {
    const windowId = url.searchParams.get('window') || undefined
    const response = await requestFromBrowser('system', 'stats', {}, 5000, windowId)
    if (response.success) {
      return Response.json(response.data, { headers })
    } else {
      return Response.json({ error: response.error || 'Failed to get stats' }, { status: 500, headers })
    }
  }
  
  // Version endpoint - DEPRECATED, use /status instead
  if (path === '/version' && req.method === 'GET') {
    const response = await requestFromBrowser('system', 'version', {})
    const deprecated = 'Use GET /status instead - version is included there'
    if (response.success) {
      return Response.json({
        server: SERVER_VERSION,
        component: response.data.version,
        browser: {
          id: response.data.browserId,
          url: response.data.url,
          title: response.data.title,
          state: response.data.state,
        },
        deprecated,
      }, { headers })
    } else {
      return Response.json({
        server: SERVER_VERSION,
        component: null,
        error: response.error || 'No browser connected',
        deprecated,
      }, { headers })
    }
  }
  
  // Reload widget with fresh code (no need to click bookmarklet again)
  if (path === '/reload' && req.method === 'POST') {
    const response = await requestFromBrowser('system', 'reload', {})
    return Response.json(response, { headers })
  }
  
  // Get recent messages
  if (path === '/messages' && req.method === 'GET') {
    const since = parseInt(url.searchParams.get('since') || '0')
    const messages = messageBuffer.filter(m => m.timestamp > since)
    return Response.json(messages, { headers })
  }
  
  // Send message (for agents without WebSocket)
  if (path === '/send' && req.method === 'GET') {
    return wrongMethod('/send', 'POST', headers)
  }
  if (path === '/send' && req.method === 'POST') {
    const body = await req.json()
    const validation = validateBody(body, [
      { name: 'channel', type: 'string', required: true },
      { name: 'action', type: 'string', required: true },
      { name: 'payload', type: 'object' },
      { name: 'id', type: 'string' }
    ], '/send')
    if (!validation.valid) return validationError(validation, headers)
    
    const msg: DevMessage = {
      id: body.id || uid(),
      channel: body.channel,
      action: body.action,
      payload: body.payload,
      timestamp: Date.now(),
      source: 'agent',
    }
    bufferMessage(msg)
    sendToBrowsers(msg)
    return Response.json({ success: true, id: msg.id }, { headers })
  }
  
  // Request/response (for agents without WebSocket)
  if (path === '/request' && req.method === 'GET') {
    return wrongMethod('/request', 'POST', headers)
  }
  if (path === '/request' && req.method === 'POST') {
    const body = await req.json()
    const validation = validateBody(body, [
      { name: 'channel', type: 'string', required: true },
      { name: 'action', type: 'string', required: true },
      { name: 'payload', type: 'object' },
      { name: 'timeout', type: 'number' }
    ], '/request')
    if (!validation.valid) return validationError(validation, headers)
    
    const response = await requestFromBrowser(
      body.channel,
      body.action,
      body.payload,
      body.timeout || 5000
    )
    return Response.json(response, { headers })
  }
  
  // /query - now handled by api-router
  
  // Console get shorthand
  if (path === '/console' && req.method === 'GET') {
    const since = parseInt(url.searchParams.get('since') || '0')
    const response = await requestFromBrowser('console', 'get', { since })
    return Response.json(response, { headers })
  }
  
  // /eval, /click - now handled by api-router
  
  // /drag - now handled by api-router
  
  // /type, /recording/start, /recording/stop - now handled by api-router
  
  // Generate test from semantic events
  if (path === '/recording/generate') {
    return schemaEndpoint(api.recordingGenerate, req, headers, async (body) => {
      // Get semantic events from buffer or from request body
      let events = body.events
      if (!events) {
        // Get events from the semantic event buffer via browser
        const eventsResponse = await requestFromBrowser('semantic', 'get', { since: body.since || 0 })
        if (!eventsResponse.success) {
          return Response.json({ success: false, error: 'Failed to get events' }, { headers })
        }
        events = eventsResponse.data?.events || []
      }
      
      // Import the test generator
      const { semanticEventsToTest, suggestAssertions } = await import('./test-generator')
      
      // Generate the test
      const test = semanticEventsToTest(events, {
        name: body.name || 'Recorded Test',
        description: body.description,
        url: body.url || events[0]?.payload?.to || 'http://localhost:3000',
        addAssertions: body.addAssertions !== false,
        minDelay: body.minDelay,
        createdBy: body.createdBy || 'human',
        tags: body.tags,
      })
      
      // Optionally add suggested assertions at the end
      if (body.suggestAssertions) {
        const suggestions = suggestAssertions(events)
        test.steps.push(...suggestions)
      }
      
      return Response.json({ success: true, test }, { headers })
    })
  }
  
  // Publish build event (for dev servers to call)
  if (path === '/build' && req.method === 'POST') {
    const body = await req.json() as BuildEvent
    const msg: DevMessage = {
      id: uid(),
      channel: 'build',
      action: body.type,
      payload: body,
      timestamp: Date.now(),
      source: 'server',
    }
    bufferMessage(msg)
    broadcast(msg)
    return Response.json({ success: true }, { headers })
  }
  
  // /refresh, /navigate, /tabs/* - now handled by api-router
  
  // Get current URL and title
  if (path === '/location' && req.method === 'GET') {
    const response = await requestFromBrowser('navigation', 'location', {}, 5000, targetWindowId)
    return Response.json(response, { headers })
  }
  
  // Restart the server
  if (path === '/restart' && req.method === 'POST') {
    console.log(`${LOG_PREFIX} Restart requested, exiting...`)
    setTimeout(() => process.exit(0), 100)
    return Response.json({ success: true, message: 'Server restarting...' }, { headers })
  }
  
  // Shutdown the server (for Electron app to kill external servers)
  if (path === '/shutdown' && req.method === 'POST') {
    console.log(`${LOG_PREFIX} Shutdown requested`)
    if (IS_PRIVATE && isDesktopApp) {
      // This server is a CHILD of a private Electron app (issue #7). Exiting only ourselves would
      // orphan the app (and its other server + helpers). Signal our parent — Electron — to quit;
      // its 'will-quit' tears down every child server (this one included) and its own helpers.
      // process.exit is a fallback in case the parent is already gone.
      setTimeout(() => {
        try { if (process.ppid > 1) process.kill(process.ppid, 'SIGTERM') } catch {}
        process.exit(0)
      }, 100)
      return Response.json({ success: true, message: 'Private app shutting down (Electron + servers)...' }, { headers })
    }
    if (isDesktopApp) {
      // A NON-private desktop app's OWN server (a reused external server is not isDesktopApp).
      // Exiting just this server would leave the Electron window on screen with every tab's socket
      // dead — the exact "never orphan a visible desktop app" invariant retirement honors. Refuse,
      // and say how to actually stop it. (A --private instance IS torn down by hj shutdown, above.)
      return Response.json({
        success: false,
        error:
          "This is the Haltija desktop app's own server — refusing to shut it down and orphan the " +
          'window (its tabs would go dead while the app stays on screen). Quit the app from its ' +
          'window or menu (⌘Q) to stop it. `hj shutdown` fully tears down a --private instance, not ' +
          'the interactive desktop app.',
      }, { status: 409, headers })
    }
    setTimeout(() => process.exit(0), 100)
    return Response.json({ success: true, message: 'Server shutting down...' }, { headers })
  }
  
  // Clear message buffer (useful for debugging)
  if (path === '/clear' && req.method === 'POST') {
    messageBuffer.length = 0
    console.log(`${LOG_PREFIX} Message buffer cleared`)
    return Response.json({ success: true }, { headers })
  }
  
  // /mutations/watch, /mutations/unwatch - now handled by api-router
  
  // Get mutation watch status
  if (path === '/mutations/status' && req.method === 'GET') {
    const response = await requestFromBrowser('mutations', 'status', {})
    return Response.json(response, { headers })
  }
  
  // /events/watch, /events/unwatch - now handled by api-router
  
  // Get semantic event buffer (hindsight)
  if (path === '/events' && req.method === 'GET') {
    const since = parseInt(url.searchParams.get('since') || '0')
    const response = await requestFromBrowser('semantic', 'get', { since })
    return Response.json(response, { headers })
  }
  
  // Get semantic events status
  if (path === '/events/status' && req.method === 'GET') {
    const response = await requestFromBrowser('semantic', 'status', {})
    return Response.json(response, { headers })
  }
  
  // Get noise reduction statistics
  if (path === '/events/stats' && req.method === 'GET') {
    const response = await requestFromBrowser('semantic', 'stats', {})
    return Response.json(response, { headers })
  }
  
  // /inspect, /inspectAll, /highlight, /unhighlight - now handled by api-router
  
  // /scroll, /tree - now handled by api-router
  
  // /screenshot - now handled by api-router
  
  // ==========================================
  // Terminal Endpoints
  // ==========================================
  
  // Update a tool's status
  if (path === '/terminal/status' && req.method === 'POST') {
    const body = await req.json() as { tool: string; state: string }
    if (!body.tool) {
      return Response.json({ success: false, error: 'tool is required' }, { status: 400, headers })
    }
    updateStatus(terminalState, body.tool, body.state || '')
    broadcastToTerminals({ type: 'status', line: getStatusLine(terminalState) })
    return Response.json({ success: true }, { headers })
  }
  
  // Get current status line
  if (path === '/terminal/status' && req.method === 'GET') {
    const line = getStatusLine(terminalState)
    return new Response(line, { headers: { ...headers, 'Content-Type': 'text/plain' } })
  }
  
  // Push a notification
  if (path === '/terminal/push' && req.method === 'POST') {
    const body = await req.json() as { tool: string; text: string }
    if (!body.tool || !body.text) {
      return Response.json({ success: false, error: 'tool and text are required' }, { status: 400, headers })
    }
    pushMessage(terminalState, body.tool, body.text)
    broadcastToTerminals({ type: 'push', tool: body.tool, text: body.text, timestamp: Date.now() })
    return Response.json({ success: true }, { headers })
  }
  
  // Get push messages since timestamp
  if (path === '/terminal/messages' && req.method === 'GET') {
    const since = parseInt(url.searchParams.get('since') || '0')
    const messages = getPushMessages(terminalState, since)
    return Response.json({ messages }, { headers })
  }
  
  // Check if hj CLI is globally available
  if (path === '/terminal/hj-status' && req.method === 'GET') {
    const localBin = join(homedir(), '.local', 'bin')
    const hjTarget = join(localBin, 'hj')
    const isCompiledBinary = __dirname.startsWith('/$bunfs/') || __dirname.startsWith('/snapshot/')
    
    // For source installs, symlink to source file
    // For compiled binary (DMG), the binary was already copied during startup
    const hjSource = join(__dirname, '..', 'bin', 'hj.mjs')
    const installCmd = isCompiledBinary 
      ? `echo "hj should have been installed automatically. Try restarting the app."` 
      : `mkdir -p "${localBin}" && ln -sf "${hjSource}" "${hjTarget}"`
    
    // Quick check: if ~/.local/bin/hj exists, it's installed.
    // The server process already has ~/.local/bin in PATH (added during auto-install),
    // so terminal/agent tabs can use it even if the user's login shell doesn't have it.
    if (existsSync(hjTarget)) {
      // Verify it's in the server process's PATH (it should be after auto-install)
      const pathDirs = (process.env.PATH || '').split(':')
      if (!pathDirs.includes(localBin)) {
        process.env.PATH = `${localBin}:${process.env.PATH}`
      }
      return Response.json({ installed: true }, { headers })
    }
    
    // Also check via which (covers cases where hj is installed elsewhere)
    try {
      const whichResult = execSync('which hj', { stdio: 'pipe' }).toString().trim()
      if (whichResult) {
        return Response.json({ installed: true }, { headers })
      }
    } catch {
      // hj not in PATH
    }
    
    return Response.json({ 
      installed: false, 
      installCommand: installCmd,
      message: isCompiledBinary 
        ? 'hj CLI was not installed. Try restarting the Haltija app.'
        : 'Auto-install of hj failed. Run this command manually to enable browser control for agents.'
    }, { headers })
  }

  // Agent init — register a shell via REST (no WebSocket needed)
  if (path === '/terminal/init' && req.method === 'POST') {
    const body = await req.json() as { name?: string }
    const shell = registerShell(terminalState, null) // no ws for REST-only agents
    
    // Assign name: explicit > next available from config names list > shell ID
    const agentNames = (terminalConfig as any)?.agent?.names || DEFAULT_AGENT_NAMES
    let name: string = body.name ?? ''
    if (!name) {
      // Find next available name (not already taken by shell or agent session)
      const existingAgentSessions = listAgentSessions()
      const takenNames = new Set([
        ...Array.from(terminalState.shells.values()).map(s => s.name).filter(Boolean),
        ...existingAgentSessions.map(a => a.name),
      ])
      name = agentNames.find((n: string) => !takenNames.has(n)) || `agent-${shell.id}`
    }
    
    setShellName(terminalState, shell.id, name)
    
    // Create agent session so it appears in /terminal/agents
    createAgentSession(shell.id, name, shell.cwd)
    
    broadcastToTerminals({ type: 'shell-joined', shellId: shell.id, name })
    const statusLine = getStatusLine(terminalState)
    const boardSummary = taskBoard ? getBoardSummary(taskBoard) : 'empty'
    return Response.json({
      shellId: shell.id,
      name,
      status: statusLine,
      board: boardSummary,
    }, { headers })
  }

  // Agent prompt — send a prompt to a Claude subprocess
  if (path === '/terminal/agent-prompt' && req.method === 'POST') {
    const body = await req.json() as { shellId: string; prompt: string }
    if (!body.prompt?.trim()) {
      return new Response('error: prompt is required', { status: 400, headers })
    }
    if (!body.shellId) {
      return new Response('error: shellId is required', { status: 400, headers })
    }

    const shell = terminalState.shells.get(body.shellId)
    if (!shell) {
      return new Response('error: shell not found', { status: 404, headers })
    }

    // Create agent session if needed
    let session = getAgentSession(body.shellId)
    if (!session) {
      session = createAgentSession(body.shellId, shell.name || shell.id)
    }

    // If agent is already thinking, send message directly to stdin (real-time interrupt)
    if (session.status === 'thinking') {
      const sent = sendToAgent(body.shellId, body.prompt.trim())
      if (sent) {
        return new Response('sent to running agent', { headers: { ...headers, 'Content-Type': 'text/plain' } })
      }
      // Process died or stdin closed - fall through to start new process
    }

    // Get agent config from haltija.json
    const agentConfig: AgentConfig = (terminalConfig as any)?.agent || {}
    
    // Default system prompt tells agent about hj browser control
    if (!agentConfig.systemPrompt) {
      agentConfig.systemPrompt = `You have browser control via the 'hj' CLI. Use it to see and interact with web pages.

Each message starts with a status line like: hj localhost:8700 | hj tasks 2 active
Each segment is a runnable command showing current state.

Key commands:
- hj status - check connection
- hj tree - see page structure
- hj click "selector" - click elements
- hj type "selector" "text" - type in inputs
- hj screenshot - capture the page
- hj tasks - view the shared task board (NOT your built-in TodoWrite tool)

Run 'hj --help' for all commands.`
    }

    // Event handler: forward events to the shell's WebSocket
    const onEvent = (event: AgentEvent) => {
      // Track file touches from agent tool calls (Read, Write, Edit)
      if (event.type === 'agent-tool' && event.tool) {
        const toolName = event.tool
        if (toolName === 'Read' || toolName === 'Write' || toolName === 'Edit') {
          try {
            const input = typeof event.input === 'string' ? JSON.parse(event.input) : event.input
            const filePath = input?.file_path
            if (filePath) {
              const op = toolName === 'Read' ? 'read' as const : 'write' as const
              logTouch(body.shellId, filePath, op)
            }
          } catch { /* ignore parse errors */ }
        }
      }

      if (shell.ws && (shell.ws as any).readyState === WebSocket.OPEN) {
        try {
          (shell.ws as any).send(JSON.stringify(event))
        } catch { /* ignore dead socket */ }
      }
    }

    // Use shell's cwd as the agent's working directory (scoped like Zed)
    const agentCwd = shell.cwd || process.env.HOME || process.cwd()

    // Build compact UI state line to prepend to prompt
    // Each segment is a runnable hj command: hj localhost:8700 | hj tasks 2 active
    const focusedWindow = focusedWindowId ? windows.get(focusedWindowId) : null
    let browserStatus: string
    if (focusedWindow) {
      try {
        const urlObj = new URL(focusedWindow.url)
        // file:// URLs are the Haltija chrome window itself — show the server address instead
        const host = urlObj.protocol === 'file:' ? `localhost:${PORT}` : (urlObj.host || `localhost:${PORT}`)
        browserStatus = `hj ${host}`
      } catch {
        browserStatus = 'hj connected'
      }
    } else {
      browserStatus = `hj ${STATUS_ITEMS.hj.default}`
    }
    const taskStatus = taskBoard ? getBoardSummary(taskBoard) : STATUS_ITEMS.tasks.default

    const uiState = `${browserStatus} | hj tasks ${taskStatus}

`
    // Inject any pending messages before the user's prompt
    const pendingMessages = consumeAgentMessages(body.shellId)
    const fullPrompt = uiState + pendingMessages + body.prompt.trim()

    // Spawn agent asynchronously — don't await
    runAgentPrompt(body.shellId, fullPrompt, agentConfig, agentCwd, onEvent, agentConfig.systemPrompt)

    return new Response('ok', { headers: { ...headers, 'Content-Type': 'text/plain' } })
  }

  // Agent transcript — get full transcript for a shell
  if (path === '/terminal/agent-transcript' && req.method === 'GET') {
    const shellId = url.searchParams.get('shellId')
    if (!shellId) {
      return Response.json({ error: 'shellId required' }, { status: 400, headers })
    }
    const transcript = getTranscript(shellId)
    return Response.json({ transcript }, { headers })
  }

  // List saved transcripts for the working directory
  if (path === '/terminal/transcripts' && req.method === 'GET') {
    const cwd = process.env.HOME || process.cwd()
    const transcripts = await listTranscripts(cwd)
    return Response.json({ transcripts }, { headers })
  }

  // Load a saved transcript by filename
  if (path === '/terminal/transcript/load' && req.method === 'GET') {
    const filename = url.searchParams.get('filename')
    if (!filename) {
      return Response.json({ error: 'filename required' }, { status: 400, headers })
    }
    const cwd = process.env.HOME || process.cwd()
    const transcript = await loadTranscript(cwd, filename)
    if (!transcript) {
      return Response.json({ error: 'transcript not found' }, { status: 404, headers })
    }
    return Response.json(transcript, { headers })
  }

  // Restore a session from a saved transcript
  if (path === '/terminal/transcript/restore' && req.method === 'POST') {
    const body = await req.json() as { filename: string; shellId: string }
    if (!body.filename || !body.shellId) {
      return Response.json({ error: 'filename and shellId required' }, { status: 400, headers })
    }
    const cwd = process.env.HOME || process.cwd()
    const transcriptFile = await loadTranscript(cwd, body.filename)
    if (!transcriptFile) {
      return Response.json({ error: 'transcript not found' }, { status: 404, headers })
    }
    const session = restoreSession(body.shellId, transcriptFile)
    return Response.json({ 
      shellId: session.id, 
      name: session.name, 
      entryCount: session.transcript.length,
      createdAt: session.createdAt 
    }, { headers })
  }

  // Agent kill/stop — stop a running agent
  if ((path === '/terminal/agent-kill' || path === '/terminal/agent-stop') && req.method === 'POST') {
    const body = await req.json() as { shellId: string }
    if (!body.shellId) {
      return new Response('error: shellId required', { status: 400, headers })
    }
    const killed = killAgent(body.shellId)
    return new Response(killed ? 'stopped' : 'no running agent', { headers: { ...headers, 'Content-Type': 'text/plain' } })
  }
  
  // List active agents — for browser widget to know where to send recordings
  // Moved off /terminal/* deliberately (#40). This is the ONE thing under that prefix with a
  // legitimate cross-origin caller — the injected widget's agent indicator — and carving it out as
  // an allowlist exception would have left a permanent hole in a default-deny that someone would
  // eventually widen. Relocating it instead lets the machine-control refusal have NO exceptions,
  // which is a rule you can state in one sentence and cannot get subtly wrong.
  if (path === '/agents' && req.method === 'GET') {
    const agents = listAgentSessions()
    return Response.json({ agents }, { headers })
  }
  
  // Mark agent as last active — called when agent tab is focused
  if (path === '/terminal/agent-focus' && req.method === 'POST') {
    const body = await req.json() as { shellId: string }
    if (body.shellId) {
      setLastActiveAgent(body.shellId)
    }
    return Response.json({ ok: true }, { headers })
  }

  // Return the current task board file path (for opening in the file viewer)
  if (path === '/terminal/tasks-path' && req.method === 'GET') {
    return Response.json({ path: taskBoard?.filePath || null }, { headers })
  }

  // Dispatch a command to a tool
  if (path === '/terminal/command' && req.method === 'POST') {
    const body = await req.json() as { command: string; shellId?: string }
    const command = body.command?.trim()
    if (!command && !body.shellId) {
      return Response.json({ success: false, error: 'command is required' }, { status: 400, headers })
    }

    // Resolve shell identity
    const shell = body.shellId ? terminalState.shells.get(body.shellId) : undefined
    const shellName = shell?.name || shell?.id || 'unknown'

    // Helper: append status footer to response
    function respond(output: string): Response {
      const statusLine = getStatusLine(terminalState)
      const footer = statusLine ? `\n---\n${statusLine} ${shellName}` : ''
      return new Response(output + footer, { headers: { ...headers, 'Content-Type': 'text/plain' } })
    }

    // Empty command → list all tools
    if (!command) {
      const output = terminalConfig ? await dispatchCommand(terminalConfig, '') : 'no haltija.json found'
      return respond(output)
    }

    // Meta-command: who
    if (command === 'who') {
      return respond(listShells(terminalState))
    }

    // Meta-command: whoami [name]
    if (command === 'whoami' || command.startsWith('whoami ')) {
      let name = command.slice(6).trim()
      if (name && shell) {
        // Special case: "whoami agent" triggers name rotation and creates agent session
        if (name === 'agent') {
          const agentNames = (terminalConfig as any)?.agent?.names || DEFAULT_AGENT_NAMES
          // Find next available name (not already taken by shell or agent session)
          const existingAgentSessions = listAgentSessions()
          const takenNames = new Set([
            ...Array.from(terminalState.shells.values()).map(s => s.name).filter(Boolean),
            ...existingAgentSessions.map(a => a.name),
          ])
          name = agentNames.find((n: string) => !takenNames.has(n)) || `agent-${shell.id}`
          
          // Create agent session so it appears in /terminal/agents
          if (!getAgentSession(shell.id)) {
            createAgentSession(shell.id, name, shell.cwd)
          }
        }
        setShellName(terminalState, shell.id, name)
        broadcastToTerminals({ type: 'shell-renamed', shellId: shell.id, name })
        return respond(`${shell.id} → ${name}`)
      }
      return respond(shell ? `${shell.id}${shell.name ? ` (${shell.name})` : ''}` : 'unknown')
    }

    // Meta-command: @name message (DM to shell)
    if (command.startsWith('@')) {
      const spaceIdx = command.indexOf(' ', 1)
      if (spaceIdx === -1) {
        return respond('error: @name message')
      }
      const targetName = command.slice(1, spaceIdx)
      const msgText = command.slice(spaceIdx + 1).trim()
      const targetShell = getShellByName(terminalState, targetName)
      if (!targetShell) {
        return respond(`error: shell "${targetName}" not found`)
      }
      try {
        if ((targetShell.ws as any).readyState === WebSocket.OPEN) {
          (targetShell.ws as any).send(JSON.stringify({
            type: 'message',
            from: shellName,
            text: msgText,
            timestamp: Date.now(),
          }))
        }
      } catch { /* ignore dead socket */ }
      return respond(`→ ${targetName}: ${msgText}`)
    }
    
    // Meta-command: send:name message (paste into agent's input field)
    if (command.startsWith('send:')) {
      const spaceIdx = command.indexOf(' ')
      if (spaceIdx === -1) {
        return respond('error: send:agent-name message body')
      }
      const targetName = command.slice(5, spaceIdx)
      const msgText = command.slice(spaceIdx + 1).trim()
      
      // Find the agent's shell by name
      const targetShell = getShellByName(terminalState, targetName)
      if (!targetShell) {
        return respond(`error: agent "${targetName}" not found`)
      }
      
      // Send directly to the agent's terminal UI for pasting into input field
      // (Don't queue server-side - let user review and send)
      try {
        if ((targetShell.ws as any).readyState === WebSocket.OPEN) {
          (targetShell.ws as any).send(JSON.stringify({
            type: 'agent-message-queued',
            from: shellName,
            text: msgText,
            count: 0, // Not queued server-side
          }))
          return respond(`→ ${targetName}: message sent to input`)
        } else {
          return respond(`error: agent "${targetName}" not connected`)
        }
      } catch {
        return respond(`error: failed to send to "${targetName}"`)
      }
    }

    // Builtin: todos (alias: tasks) - todo list / memory aid
    const parts = command.split(/\s+/)
    if (parts[0] === 'todos' || parts[0] === 'tasks') {
      // Ensure board exists
      if (!taskBoard) {
        taskBoard = loadBoard(process.cwd())
      } else {
        reloadBoard(taskBoard)
      }
      let verb = parts[1]
      let args = parts.slice(2)
      
      // Default: list top 5 priority items
      if (!verb) {
        verb = 'top'
        args = ['5']
      }
      
      const result = dispatchTaskCommand(taskBoard, verb, args, shellName)
      if (result.mutated) {
        const summary = getBoardSummary(taskBoard)
        updateStatus(terminalState, 'todos', summary)
        broadcastToTerminals({ type: 'status', line: getStatusLine(terminalState) })
        broadcastToTerminals({ type: 'task-changed', by: shellName })
      }
      return respond(result.output)
    }

    // Get shell's working directory
    const shellCwd = shell?.cwd || process.env.HOME || process.cwd()

    // Meta-command: cd [path]
    if (command === 'cd' || command.startsWith('cd ')) {
      const targetPath = command.slice(2).trim() || process.env.HOME || '/'
      const { resolve } = await import('path')
      const { existsSync, statSync } = await import('fs')
      
      // Resolve relative to current cwd
      const newCwd = targetPath.startsWith('/') || targetPath.startsWith('~')
        ? targetPath.replace(/^~/, process.env.HOME || '')
        : resolve(shellCwd, targetPath)
      
      if (!existsSync(newCwd)) {
        return respond(`cd: no such directory: ${targetPath}`)
      }
      if (!statSync(newCwd).isDirectory()) {
        return respond(`cd: not a directory: ${targetPath}`)
      }
      
      if (shell) {
        shell.cwd = newCwd
        // Notify the terminal of cwd change
        try {
          if ((shell.ws as any).readyState === WebSocket.OPEN) {
            (shell.ws as any).send(JSON.stringify({ type: 'cwd-changed', cwd: newCwd }))
          }
        } catch { /* ignore */ }
      }
      return respond(newCwd)
    }

    // Meta-command: pwd
    if (command === 'pwd') {
      return respond(shellCwd)
    }

    // Meta-command: help [topic] (also: man)
    if (command === 'help' || command.startsWith('help ') || command === 'man' || command.startsWith('man ')) {
      const isMan = command.startsWith('man')
      const topic = command.slice(isMan ? 3 : 4).trim()
      if (!topic) {
        // List available tools
        const tools = terminalConfig?.tools ? Object.keys(terminalConfig.tools) : []
        const builtins = ['who', 'whoami', 'cd', 'pwd', 'tasks', 'help']
        return respond(`Builtins: ${builtins.join(', ')}\nTools: ${tools.length ? tools.join(', ') : '(none)'}\n\nType 'help <topic>' for details.`)
      }
      // Try <topic> --help, then <topic> help
      const { executeShellInDir } = await import('./terminal')
      let output = await executeShellInDir(`${topic} --help`, [], shellCwd)
      if (output.includes('not found') || output.includes('Unknown') || output.includes('error')) {
        output = await executeShellInDir(`${topic} help`, [], shellCwd)
      }
      return respond(output)
    }

    // Try tool dispatch first (if config exists)
    if (terminalConfig) {
      const toolParts = command.split(/\s+/)
      const toolName = toolParts[0]
      
      // Check if it's a known tool
      if (terminalConfig.tools[toolName]) {
        const cached = getCachedResult(commandCache, command)
        if (cached !== null) {
          return respond(cached)
        }
        const output = await dispatchCommand(terminalConfig, command)
        cacheResult(commandCache, command, output)
        return respond(output)
      }
    }

    // Fallback: execute as shell command in shell's cwd
    const { executeShellInDir } = await import('./terminal')
    const output = await executeShellInDir(command, [], shellCwd)
    return respond(output)
  }
  
  // ==========================================
  // File Viewer Endpoints (internal, for desktop app UI)
  // ==========================================

  // Read a file
  if (path === '/files/read' && req.method === 'GET') {
    const filePath = url.searchParams.get('path')
    const shellId = url.searchParams.get('shellId')
    if (!filePath) {
      return Response.json({ error: 'path is required' }, { status: 400, headers })
    }

    const shell = shellId ? terminalState.shells.get(shellId) : undefined
    const baseCwd = shell?.cwd || process.cwd()

    const { resolve, extname, relative } = await import('path')
    const { readFileSync, statSync } = await import('fs')

    const resolved = filePath.startsWith('/') ? filePath : resolve(baseCwd, filePath)

    // Security: reject paths outside cwd
    const rel = relative(baseCwd, resolved)
    if (rel.startsWith('..') && !filePath.startsWith('/')) {
      return Response.json({ error: 'path escapes working directory' }, { status: 403, headers })
    }

    try {
      const stat = statSync(resolved)
      if (stat.isDirectory()) {
        return Response.json({ error: 'path is a directory' }, { status: 400, headers })
      }

      // Size cap: 1MB
      if (stat.size > 1_048_576) {
        return Response.json({ tooLarge: true, size: stat.size, path: resolved }, { headers })
      }

      const ext = extname(resolved).toLowerCase()
      const imageExts = ['.png', '.jpg', '.jpeg', '.gif', '.svg', '.webp', '.ico']
      if (imageExts.includes(ext)) {
        return Response.json({
          image: true,
          mimeType: ext === '.svg' ? 'image/svg+xml' : `image/${ext.slice(1).replace('jpg', 'jpeg')}`,
          size: stat.size,
          path: resolved,
          // Base64 encode for inline display
          data: readFileSync(resolved).toString('base64'),
        }, { headers })
      }

      // Binary detection: check for null bytes in first 8KB
      const buf = readFileSync(resolved)
      const sample = buf.subarray(0, 8192)
      if (sample.includes(0)) {
        return Response.json({ binary: true, size: stat.size, path: resolved }, { headers })
      }

      const content = buf.toString('utf-8')
      const language = extToLanguage(ext)

      // Log touch
      logTouch(shellId || '_global', resolved, 'read')

      return Response.json({ content, language, size: stat.size, mtime: stat.mtimeMs, path: resolved }, { headers })
    } catch (err: any) {
      return Response.json({ error: err.message }, { status: 404, headers })
    }
  }

  // Write a file
  if (path === '/files/write' && req.method === 'POST') {
    const body = await req.json() as { path: string; content: string; shellId?: string }
    if (!body.path || body.content === undefined) {
      return Response.json({ error: 'path and content are required' }, { status: 400, headers })
    }

    const shell = body.shellId ? terminalState.shells.get(body.shellId) : undefined
    const baseCwd = shell?.cwd || process.cwd()

    const { resolve, relative } = await import('path')
    const { writeFileSync } = await import('fs')

    const resolved = body.path.startsWith('/') ? body.path : resolve(baseCwd, body.path)
    const rel = relative(baseCwd, resolved)
    if (rel.startsWith('..') && !body.path.startsWith('/')) {
      return Response.json({ error: 'path escapes working directory' }, { status: 403, headers })
    }

    try {
      writeFileSync(resolved, body.content, 'utf-8')
      logTouch(body.shellId || '_global', resolved, 'write')
      return Response.json({ success: true, size: Buffer.byteLength(body.content), path: resolved }, { headers })
    } catch (err: any) {
      return Response.json({ error: err.message }, { status: 500, headers })
    }
  }

  // Directory tree
  if (path === '/files/tree' && req.method === 'GET') {
    const root = url.searchParams.get('root') || '.'
    const depth = parseInt(url.searchParams.get('depth') || '3')
    const shellId = url.searchParams.get('shellId')
    const shell = shellId ? terminalState.shells.get(shellId) : undefined
    const baseCwd = shell?.cwd || process.cwd()

    const { resolve, join, relative, basename } = await import('path')
    const { readdirSync, statSync } = await import('fs')

    const rootDir = root.startsWith('/') ? root : resolve(baseCwd, root)

    // Get gitignored files (best-effort)
    let ignoredSet: Set<string> | null = null
    try {
      const proc = Bun.spawnSync(['git', 'ls-files', '--others', '--ignored', '--exclude-standard', '--directory'], { cwd: rootDir })
      if (proc.exitCode === 0) {
        ignoredSet = new Set(proc.stdout.toString().trim().split('\n').filter(Boolean).map(f => f.replace(/\/$/, '')))
      }
    } catch { /* not a git repo */ }

    const alwaysSkip = new Set(['node_modules', '.git', '.DS_Store'])

    interface TreeNode {
      name: string
      type: 'file' | 'dir'
      path: string
      children?: TreeNode[]
    }

    function walkDir(dir: string, currentDepth: number): TreeNode[] {
      if (currentDepth > depth) return []
      try {
        const entries = readdirSync(dir, { withFileTypes: true })
          .filter(e => !alwaysSkip.has(e.name))
          .sort((a, b) => {
            // Dirs first, then alphabetical
            if (a.isDirectory() !== b.isDirectory()) return a.isDirectory() ? -1 : 1
            return a.name.localeCompare(b.name)
          })

        const nodes: TreeNode[] = []
        for (const entry of entries) {
          const relPath = relative(rootDir, join(dir, entry.name))
          if (ignoredSet?.has(relPath)) continue

          if (entry.isDirectory()) {
            const children = walkDir(join(dir, entry.name), currentDepth + 1)
            nodes.push({ name: entry.name, type: 'dir', path: relPath, children })
          } else {
            nodes.push({ name: entry.name, type: 'file', path: relPath })
          }
        }
        return nodes
      } catch { return [] }
    }

    const tree = walkDir(rootDir, 1)
    return Response.json({ root: rootDir, tree }, { headers })
  }

  // Touch stream
  if (path === '/files/touches' && req.method === 'GET') {
    const shellId = url.searchParams.get('shellId') || '_global'
    const touches = fileTouches?.get(shellId) || []
    return Response.json({ touches: [...touches].reverse() }, { headers })
  }

  // Serve CodeMirror bundle
  if (path === '/assets/codemirror.js' && req.method === 'GET') {
    try {
      // Try dist/ first (development), then resources/ (packaged app)
      const { readFileSync } = await import('fs')
      const { join } = await import('path')
      let cmCode: string
      try {
        cmCode = readFileSync(join(import.meta.dir, '../dist/codemirror.js'), 'utf-8')
      } catch {
        try {
          cmCode = readFileSync(join(import.meta.dir, '../apps/desktop/resources/codemirror.js'), 'utf-8')
        } catch {
          return new Response('CodeMirror bundle not found — run bun run build', { status: 404, headers })
        }
      }
      return new Response(cmCode, { headers: { ...headers, 'Content-Type': 'application/javascript; charset=utf-8', 'Cache-Control': 'public, max-age=86400' } })
    } catch (err: any) {
      return new Response(`Error: ${err.message}`, { status: 500, headers })
    }
  }

  // Serve image files for the file viewer
  if (path === '/files/image' && req.method === 'GET') {
    const filePath = url.searchParams.get('path')
    if (!filePath) return new Response('path required', { status: 400, headers })

    const { readFileSync } = await import('fs')
    const { extname } = await import('path')
    try {
      const data = readFileSync(filePath)
      const ext = extname(filePath).toLowerCase()
      const mimeMap: Record<string, string> = {
        '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
        '.gif': 'image/gif', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.ico': 'image/x-icon',
        // 3D models: the terminal's preview reads the bytes through this route. octet-stream would
        // work (the loader is told the extension), but naming the type keeps the response honest.
        '.glb': 'model/gltf-binary', '.gltf': 'model/gltf+json',
        '.obj': 'model/obj', '.stl': 'model/stl', '.ply': 'model/ply', '.fbx': 'application/octet-stream',
      }
      return new Response(data, { headers: { ...headers, 'Content-Type': mimeMap[ext] || 'application/octet-stream' } })
    } catch (err: any) {
      return new Response(err.message, { status: 404, headers })
    }
  }

  // ==========================================
  // Test Runner Endpoints
  // ==========================================
  
  // Validate a test (check all selectors exist without executing actions)
  if (path === '/test/validate' && req.method === 'POST') {
    // The schema (and `hj test validate`) send `{ test }`; DevChannelClient.validateTest sends the
    // bare test. Reading only the bare form made every CLI validate a 500 — "undefined is not an
    // object (evaluating 'test.steps.length')" — so suites could not be linted (GitHub #55).
    const body = await req.json().catch(() => null) as any
    const test = (body && typeof body === 'object' && body.test && typeof body.test === 'object' ? body.test : body) as DevChannelTest
    if (!test || !Array.isArray(test.steps)) {
      return Response.json({
        valid: false,
        issues: [{ step: -1, selector: '', error: 'no test to validate: expected { test: { steps: [...] } } (or the test object itself) with a steps array' }],
        stepCount: 0,
      }, { status: 400, headers })
    }
    const issues: Array<{ step: number; selector: string; error: string }> = []

    for (let i = 0; i < test.steps.length; i++) {
      const step = test.steps[i]

      // STATIC problems first — an illegal action or a wait with nothing to wait for. Validation
      // used to check only that selectors resolved, so `{"action":"drag"}` validated CLEAN and then
      // died in CI with "Unsupported step action: drag" (#30). A validate command that cannot catch
      // a step the runner will refuse is not doing the job it exists for.
      const staticIssue = staticStepIssue(step as unknown as Record<string, unknown>)
      if (staticIssue) {
        issues.push({ step: i, selector: '', error: staticIssue })
        continue
      }

      let selector: string | undefined
      
      // Extract selector from step
      if ('selector' in step) {
        selector = step.selector
      } else if (step.action === 'assert' && 'selector' in step.assertion) {
        selector = step.assertion.selector
      }
      
      if (selector) {
        const response = await requestFromBrowser('dom', 'query', { selector })
        if (!response.success || !response.data) {
          issues.push({
            step: i,
            selector,
            error: `Element not found: ${selector}`,
          })
        }
      }
    }
    
    return Response.json({
      valid: issues.length === 0,
      issues,
      stepCount: test.steps.length,
    }, { headers })
  }

  // Helper: Check if actual value matches a VerifyExpectation
  function matchesExpectation(actual: any, expect: VerifyExpectation): boolean {
    // Handle null/undefined
    if (expect === null) return actual === null
    if (expect === undefined) return actual === undefined

    // Check for expectation objects with specific matchers
    if (typeof expect === 'object' && expect !== null) {
      // { equals: value } - explicit exact match
      if ('equals' in expect) {
        return JSON.stringify(actual) === JSON.stringify(expect.equals)
      }

      // { matches: "regex" } - regex for strings
      if ('matches' in expect) {
        if (typeof actual !== 'string') return false
        return new RegExp(expect.matches).test(actual)
      }

      // { contains: value } - subset match for objects/arrays
      if ('contains' in expect) {
        if (Array.isArray(actual) && Array.isArray(expect.contains)) {
          // Every item in expected should exist in actual
          return expect.contains.every((expectedItem: any) =>
            actual.some((actualItem: any) =>
              JSON.stringify(actualItem) === JSON.stringify(expectedItem) ||
              (typeof expectedItem === 'object' && matchesExpectation(actualItem, { contains: expectedItem }))
            )
          )
        }
        if (typeof actual === 'object' && actual !== null && typeof expect.contains === 'object') {
          // Every key in expected should match in actual
          for (const key of Object.keys(expect.contains)) {
            if (!(key in actual)) return false
            const expectedVal = expect.contains[key]
            const actualVal = actual[key]
            // Recursively check nested objects
            if (typeof expectedVal === 'object' && expectedVal !== null) {
              if (!matchesExpectation(actualVal, { contains: expectedVal })) return false
            } else if (actualVal !== expectedVal) {
              return false
            }
          }
          return true
        }
        // For strings, check if actual contains expected
        if (typeof actual === 'string' && typeof expect.contains === 'string') {
          return actual.includes(expect.contains)
        }
        return false
      }

      // { truthy: true } - value is truthy
      if ('truthy' in expect && expect.truthy === true) {
        return !!actual
      }

      // { falsy: true } - value is falsy
      if ('falsy' in expect && expect.falsy === true) {
        return !actual
      }

      // { gt: n } - greater than
      if ('gt' in expect) {
        return typeof actual === 'number' && actual > expect.gt
      }

      // { gte: n } - greater than or equal
      if ('gte' in expect) {
        return typeof actual === 'number' && actual >= expect.gte
      }

      // { lt: n } - less than
      if ('lt' in expect) {
        return typeof actual === 'number' && actual < expect.lt
      }

      // { lte: n } - less than or equal
      if ('lte' in expect) {
        return typeof actual === 'number' && actual <= expect.lte
      }

      // No special matcher found - fall through to deep equality
    }

    // Default: deep equality via JSON comparison
    return JSON.stringify(actual) === JSON.stringify(expect)
  }

  // Helper: Wait for browser to reconnect after navigation
  // Tracks a specific window by ID + browserId so it works correctly with multiple tabs
  // Run a test and return results
  if (path === '/test/run' && req.method === 'POST') {
    const body = await req.json()
    const test = (body.steps ? body : body.test) as DevChannelTest
    const format = (body.format || 'json') as OutputFormat
    const testFile = body.testFile as string | undefined  // Optional path for GitHub annotations
    const options = {
      stepDelay: body.stepDelay ?? 100,  // ms between steps
      timeout: body.timeout ?? 5000,      // ms timeout per step
      stopOnFailure: body.stopOnFailure ?? true,
    }
    
    // Elastic patience: racing-game checkpoint model
    const patience = body.patience ?? 0  // total failures allowed (0 = classic mode)
    const patienceStreak = body.patienceStreak ?? 2  // consecutive failures to bail
    const timeoutBonusMs = body.timeoutBonusMs ?? 1000  // ms earned per success (capped at initial timeout)
    const initialTimeout = options.timeout
    let remainingPatience = patience
    let failureCount = 0
    let consecutiveFailures = 0
    let currentTimeout = options.timeout
    
    const startTime = Date.now()
    const stepResults: StepResult[] = []
    let passed = true
    
    for (let i = 0; i < test.steps.length; i++) {
      // Resolve a deprecated spelling ONCE, by rewriting the step, so everything downstream — the
      // dispatch switch, the error messages, the recorded result — sees the canonical name. Doing
      // it here rather than at the switch keeps `step.action` as the DISCRIMINANT TypeScript needs
      // to narrow the union; switching on a separate string variable gave that up and produced 149
      // type errors, which was the compiler correctly objecting rather than getting in the way.
      const rawStep = test.steps[i]
      const resolved = resolveStepAction((rawStep as { action?: unknown }).action)
      const step = (resolved.deprecatedFrom
        ? { ...rawStep, action: resolved.action }
        : rawStep) as TestStep
      const stepStart = Date.now()
      let stepPassed = true
      let error: string | undefined
      let context: Record<string, any> | undefined
      // Advisory, never fatal: a deprecated spelling still runs. Surfaced on the step result so a
      // suite author sees it in the report rather than discovering it when the alias is removed.
      let dragWarning: string | undefined
      const deprecationWarning = resolved.deprecatedFrom
        ? deprecationNotice(resolved.deprecatedFrom, resolved.action)
        : undefined
      
      // Check patience before starting step
      if (patience > 0 && (remainingPatience <= 0 || consecutiveFailures >= patienceStreak)) {
        const reason = consecutiveFailures >= patienceStreak
          ? `${consecutiveFailures} consecutive failures`
          : `${failureCount} total failures exceeded limit of ${patience}`
        error = `Patience exhausted: ${reason}`
        context = { patienceExhausted: true, failureCount, consecutiveFailures, patience, patienceStreak }
        const snapId = await captureSnapshot('test-failure', {
          testName: test.name, stepIndex: i, error,
        })
        stepResults.push({ index: i, step, passed: false, duration: 0, error, context, snapshotId: snapId })
        passed = false
        break
      }
      
      // Apply step delay
      if (step.delay || options.stepDelay) {
        await new Promise(r => setTimeout(r, step.delay || options.stepDelay))
      }
      
      // Per-step timeout override, then elastic timeout, then global
      const baseTimeout = patience > 0 ? currentTimeout : options.timeout
      const stepTimeout = step.timeout ?? baseTimeout
      
      try {
        switch (step.action) {
          case 'navigate': {
            // The same target rule and the same wait as /navigate. This step had its own copy of
            // both: a different window-selection rule (focused, else most recent of ALL windows) and
            // a wait that only knew same-windowId reconnects.
            const target = pageTarget()
            const waitMs = clampPageWait(stepTimeout)
            const response = await requestFromBrowser('navigation', 'goto', { url: step.url, waitMs }, stepTimeout, target?.id)
            if (!response.success) {
              stepPassed = false
              error = response.error || 'Navigation failed'
              break
            }
            if (!response.data?.sameDocument) {
              const expected = expectedOriginAfter(response.data?.url, step.url, target)
              const back = await waitForNewPage(target, { timeoutMs: waitMs, expectedOrigin: expected })
              const notBack = notBackMessage(back, waitMs)
              if (notBack) {
                stepPassed = false
                error = notBack
              }
            }
            break
          }
          
          case 'click': {
            // Use realistic click (same as /click REST endpoint)
            let clickResponse = await requestFromBrowser('interaction', 'click', {
              selector: step.selector,
            }, stepTimeout)
            
            let usedFallback = false
            let matchedSelector = step.selector
            
            // If primary selector failed and we have a fallback, try it
            if (!clickResponse.success && step.fallbackSelector) {
              clickResponse = await requestFromBrowser('interaction', 'click', {
                selector: step.fallbackSelector,
              }, stepTimeout)
              
              if (clickResponse.success) {
                usedFallback = true
                matchedSelector = step.fallbackSelector
              }
            }
            
            if (!clickResponse.success) {
              stepPassed = false

              // Gather page context - what's actually there?
              const pageButtonsResponse = await requestFromBrowser('eval', 'exec', {
                code: `Array.from(document.querySelectorAll('button, [role="button"], a.btn, input[type="submit"]'))
                  .slice(0, 10)
                  .map(el => el.innerText?.trim() || el.value || el.getAttribute('aria-label') || '')
                  .filter(Boolean)`
              })
              const buttonsOnPage = pageButtonsResponse.data || []

              error = clickResponse.error || step.description || `Click ${step.selector}`
              context = {
                reason: clickResponse.error || 'Element not found',
                selector: step.selector,
                fallbackSelector: step.fallbackSelector,
                triedFallback: !!step.fallbackSelector,
                buttonsOnPage,
                suggestion: inferSuggestion(step, { buttonsOnPage })
              }
            } else {
              // Track which selector worked
              context = usedFallback ? { usedFallback, matchedSelector } : undefined
            }
            break
          }
          
          case 'type': {
            if (step.paste) {
              // Paste mode: simulate Ctrl+V paste with full event lifecycle
              // Fast but still triggers React/form frameworks correctly
              const pasteResponse = await requestFromBrowser('eval', 'exec', {
                code: `(function(){
                  const el = (window.__haltija_resolveSelector || document.querySelector.bind(document))(${JSON.stringify(step.selector)});
                  if (!el) return { error: 'not_found' };
                  
                  // Scroll into view
                  el.scrollIntoView({behavior: "smooth", block: "center"});
                  
                  // Focus with proper events
                  el.dispatchEvent(new FocusEvent('focusin', {bubbles: true}));
                  el.dispatchEvent(new FocusEvent('focus', {bubbles: false}));
                  el.focus();
                  
                  // Select all existing content (like Ctrl+A before paste)
                  if (el.select) el.select();
                  
                  // Simulate paste event
                  const clipboardData = new DataTransfer();
                  clipboardData.setData('text/plain', ${JSON.stringify(step.text)});
                  const pasteEvent = new ClipboardEvent('paste', {
                    bubbles: true, cancelable: true, clipboardData
                  });
                  const allowed = el.dispatchEvent(pasteEvent);
                  
                  // Set value using native setter (React compatibility)
                  const proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
                  const nativeSetter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
                  if (nativeSetter) nativeSetter.call(el, ${JSON.stringify(step.text)});
                  else el.value = ${JSON.stringify(step.text)};
                  
                  // Fire input + change events
                  el.dispatchEvent(new InputEvent('input', {bubbles: true, inputType: 'insertFromPaste', data: ${JSON.stringify(step.text)}}));
                  el.dispatchEvent(new Event('change', {bubbles: true}));
                  
                  // Blur
                  el.dispatchEvent(new FocusEvent('focusout', {bubbles: true}));
                  el.dispatchEvent(new FocusEvent('blur', {bubbles: false}));
                  el.blur();
                  
                  return { ok: true };
                })()`
              }, stepTimeout)
              
              const pasteResult = pasteResponse.data
              if (!pasteResponse.success || pasteResult?.error === 'not_found') {
                stepPassed = false
                const pageInputsResponse = await requestFromBrowser('eval', 'exec', {
                  code: `Array.from(document.querySelectorAll('input, textarea, select, [contenteditable="true"]'))
                    .slice(0, 10)
                    .map(el => {
                      const label = el.id && document.querySelector('label[for="' + el.id + '"]')?.innerText?.trim()
                      return label || el.placeholder || el.name || el.type || el.tagName.toLowerCase()
                    })
                    .filter(Boolean)`
                })
                const inputsOnPage = pageInputsResponse.data || []
                error = step.description || `Type in ${step.selector}`
                context = {
                  reason: 'Input element not found',
                  selector: step.selector,
                  inputsOnPage,
                  suggestion: inputsOnPage.length === 0
                    ? 'No input elements found - page may not have loaded or form is conditionally rendered'
                    : 'Input may have been renamed or removed'
                }
              }
            } else {
              // Default: realistic per-character typing (same as /type REST endpoint)
              let typeResponse = await requestFromBrowser('interaction', 'type', {
                selector: step.selector,
                text: step.text,
                clear: step.clear !== false,
                humanlike: step.humanlike !== false,
                minDelay: step.minDelay ?? 30,
                maxDelay: step.maxDelay ?? 80,
                typoRate: 0,  // No typos in tests
              }, stepTimeout + (step.text?.length || 0) * 200)
              
              let usedFallback = false
              let matchedSelector = step.selector
              
              // If primary selector failed and we have a fallback, try it
              if (!typeResponse.success && step.fallbackSelector) {
                typeResponse = await requestFromBrowser('interaction', 'type', {
                  selector: step.fallbackSelector,
                  text: step.text,
                  clear: step.clear !== false,
                  humanlike: step.humanlike !== false,
                  minDelay: step.minDelay ?? 30,
                  maxDelay: step.maxDelay ?? 80,
                  typoRate: 0,
                }, stepTimeout + (step.text?.length || 0) * 200)
                
                if (typeResponse.success) {
                  usedFallback = true
                  matchedSelector = step.fallbackSelector
                }
              }
              
              if (!typeResponse.success) {
                stepPassed = false
                const pageInputsResponse = await requestFromBrowser('eval', 'exec', {
                  code: `Array.from(document.querySelectorAll('input, textarea, select, [contenteditable="true"]'))
                    .slice(0, 10)
                    .map(el => {
                      const label = el.id && document.querySelector('label[for="' + el.id + '"]')?.innerText?.trim()
                      return label || el.placeholder || el.name || el.type || el.tagName.toLowerCase()
                    })
                    .filter(Boolean)`
                })
                const inputsOnPage = pageInputsResponse.data || []
                error = typeResponse.error || step.description || `Type in ${step.selector}`
                context = {
                  reason: typeResponse.error || 'Input element not found',
                  selector: step.selector,
                  fallbackSelector: step.fallbackSelector,
                  triedFallback: !!step.fallbackSelector,
                  inputsOnPage,
                  suggestion: inputsOnPage.length === 0
                    ? 'No input elements found - page may not have loaded or form is conditionally rendered'
                    : 'Input may have been renamed or removed'
                }
              } else {
                // Track which selector worked
                context = usedFallback ? { usedFallback, matchedSelector } : undefined
              }
            }
            break
          }
          
          case 'check': {
            // Check/uncheck a checkbox or radio — uses realistic click
            let checkResponse = await requestFromBrowser('interaction', 'click', {
              selector: step.selector,
            }, stepTimeout)
            
            let usedFallback = false
            let matchedSelector = step.selector
            
            // If primary selector failed and we have a fallback, try it
            if (!checkResponse.success && step.fallbackSelector) {
              checkResponse = await requestFromBrowser('interaction', 'click', {
                selector: step.fallbackSelector,
              }, stepTimeout)
              
              if (checkResponse.success) {
                usedFallback = true
                matchedSelector = step.fallbackSelector
              }
            }
            
            if (!checkResponse.success) {
              stepPassed = false
              error = checkResponse.error || step.description || `Check ${step.selector}`
              context = {
                reason: checkResponse.error || 'Element not found',
                selector: step.selector,
                fallbackSelector: step.fallbackSelector,
                triedFallback: !!step.fallbackSelector,
              }
            } else {
              // Track which selector worked
              context = usedFallback ? { usedFallback, matchedSelector } : undefined
            }
            break
          }

          case 'key': {
            await requestFromBrowser('events', 'dispatch', {
              selector: step.selector || 'body',
              event: 'keydown',
              options: {
                key: step.key,
                altKey: step.modifiers?.alt,
                ctrlKey: step.modifiers?.ctrl,
                metaKey: step.modifiers?.meta,
                shiftKey: step.modifiers?.shift,
              },
            })
            break
          }

          // Text-selection and clipboard steps (recorded by the widget). Replayed
          // as the corresponding DOM event dispatched at the target element.
          case 'select-text':
          case 'cut':
          case 'copy':
          case 'paste': {
            // The DOM event for `select-text` is still called `select` — the rename is ours, the
            // platform's event name is not.
            const resp = await requestFromBrowser('events', 'dispatch', {
              selector: step.selector || 'body',
              event: step.action === 'select-text' ? 'select' : step.action,
            })
            if (!resp.success) {
              stepPassed = false
              error = resp.error || `Failed to ${step.action} on ${step.selector}`
            }
            break
          }
          
          case 'wait': {
            const waitDuration = step.duration ?? (step as any).ms
            // `forElement` is what the REST endpoint calls this, and `hj wait <selector>` sends
            // `selector` — so a step author copying from either one reasonably writes `forElement`.
            // It used to match NOTHING here and fall out of the chain below as a pass.
            const waitSelector = step.selector ?? (step as any).forElement
            if (waitDuration) {
              await new Promise(r => setTimeout(r, waitDuration))
            } else if (waitSelector) {
              // Wait for selector to appear
              const waitStart = Date.now()
              let found = false
              while (Date.now() - waitStart < stepTimeout) {
                const response = await requestFromBrowser('dom', 'query', { selector: waitSelector })
                if (response.success && response.data) {
                  found = true
                  break
                }
                await new Promise(r => setTimeout(r, 100))
              }
              if (!found) {
                stepPassed = false
                error = `Timeout waiting for selector: ${waitSelector}`
              }
            } else if (step.forWindow) {
              // Wait for a new window/tab to connect (use after tabs-open)
              const existingWindowIds = new Set(windows.keys())
              const waitStart = Date.now()
              let newWindowId: string | null = null
              while (Date.now() - waitStart < stepTimeout) {
                newWindowId = newlyOpenedWindow(windows, existingWindowIds)?.id ?? null
                if (newWindowId) break
                await new Promise(r => setTimeout(r, 25))
              }
              if (!newWindowId) {
                stepPassed = false
                error = 'Timeout waiting for new window to connect'
                context = { existingWindows: Array.from(existingWindowIds) }
              } else {
                context = { newWindowId }
              }
            } else if (step.url) {
              // Wait for URL to match
              const waitStart = Date.now()
              let matched = false
              const pattern = typeof step.url === 'string' ? step.url : step.url.source
              while (Date.now() - waitStart < stepTimeout) {
                const response = await requestFromBrowser('navigation', 'location', {})
                if (response.success && response.data) {
                  const url = response.data.url || response.data.href
                  if (url.includes(pattern) || new RegExp(pattern).test(url)) {
                    matched = true
                    break
                  }
                }
                await new Promise(r => setTimeout(r, 100))
              }
              if (!matched) {
                stepPassed = false
                error = `Timeout waiting for URL to match: ${pattern}`
                const locResponse = await requestFromBrowser('navigation', 'location', {})
                context = { actualUrl: locResponse.data?.url || locResponse.data?.href }
              }
            } else {
              // NOTHING TO WAIT ON. This used to fall straight out of the chain to `break`, and
              // since stepPassed defaults to true the step was reported as PASSING — so a guard
              // like {"action":"wait","forElement":"tbody tr","timeout":10000} had never waited for
              // anything, and every assertion after it silently raced the page.
              //
              // This is the same defect as the CLI's `hj wait --hidden`, fixed in 1.12.0 — the CLI
              // half was fixed and the runner half was not, which is the pattern this whole cycle
              // has been about. A guard that cannot fail is worse than no guard: it is a green
              // light nobody earned.
              stepPassed = false
              error =
                'wait step has nothing to wait for — give it `duration` (ms), `selector` ' +
                '(or `forElement`), `forWindow: true`, or `url`'
            }
            break
          }
          
          case 'assert': {
            const assertion = step.assertion
            
            switch (assertion.type) {
              case 'exists': {
                const response = await requestFromBrowser('dom', 'query', { selector: assertion.selector })
                if (!response.success || !response.data) {
                  stepPassed = false
                  error = `Element does not exist: ${assertion.selector}`
                }
                break
              }
              
              case 'not-exists': {
                const response = await requestFromBrowser('dom', 'query', { selector: assertion.selector })
                if (response.success && response.data) {
                  stepPassed = false
                  error = `Element should not exist: ${assertion.selector}`
                }
                break
              }
              
              case 'text': {
                const response = await requestFromBrowser('dom', 'inspect', { selector: assertion.selector })
                if (!response.success || !response.data) {
                  stepPassed = false
                  error = `Element not found: ${assertion.selector}`
                  break
                }
                const actualText = response.data.text?.innerText || response.data.text?.textContent || ''
                const matches = assertion.contains 
                  ? actualText.includes(assertion.text)
                  : actualText.trim() === assertion.text.trim()
                if (!matches) {
                  stepPassed = false
                  error = assertion.contains 
                    ? `Text "${actualText}" does not contain "${assertion.text}"`
                    : `Text mismatch: expected "${assertion.text}", got "${actualText}"`
                  context = { expected: assertion.text, actual: actualText }
                }
                break
              }
              
              case 'value': {
                const response = await requestFromBrowser('dom', 'inspect', { selector: assertion.selector })
                if (!response.success || !response.data) {
                  stepPassed = false
                  error = `Element not found: ${assertion.selector}`
                  break
                }
                const actualValue = response.data.text?.value || ''
                if (actualValue !== assertion.value) {
                  stepPassed = false
                  error = `Value mismatch: expected "${assertion.value}", got "${actualValue}"`
                  context = { expected: assertion.value, actual: actualValue }
                }
                break
              }
              
              case 'visible': {
                // "visible" means rendered + not explicitly hidden + has dimensions.
                // It does NOT require the element to be in the viewport — tests
                // commonly assert visibility on content below the fold (especially
                // in headless CI with a small default viewport). Use a
                // `scrollIntoView` eval first if you actually need on-screen.
                const response = await requestFromBrowser('dom', 'inspect', { selector: assertion.selector })
                if (!response.success || !response.data) {
                  stepPassed = false
                  error = `Element not found: ${assertion.selector}`
                  break
                }
                const box = response.data.box || {}
                const display = box.display ?? response.data.styles?.display
                const visibility = box.visibility ?? response.data.styles?.visibility
                const isRendered = display !== 'none'
                  && visibility !== 'hidden'
                  && (box.width || 0) > 0
                  && (box.height || 0) > 0
                if (!isRendered) {
                  stepPassed = false
                  error = `Element is not visible: ${assertion.selector}`
                  context = {
                    display,
                    visibility,
                    width: box.width,
                    height: box.height,
                  }
                }
                break
              }

              case 'hidden': {
                const response = await requestFromBrowser('dom', 'inspect', { selector: assertion.selector })
                // Element not existing counts as hidden
                if (!response.success || !response.data) break

                const box = response.data.box || {}
                const display = box.display ?? response.data.styles?.display
                const visibility = box.visibility ?? response.data.styles?.visibility
                const isRendered = display !== 'none'
                  && visibility !== 'hidden'
                  && (box.width || 0) > 0
                  && (box.height || 0) > 0
                if (isRendered) {
                  stepPassed = false
                  error = `Element is visible but should be hidden: ${assertion.selector}`
                }
                break
              }
              
              case 'url': {
                const response = await requestFromBrowser('navigation', 'location', {})
                if (!response.success) {
                  stepPassed = false
                  error = 'Could not get current URL'
                  break
                }
                const url = response.data?.url || response.data?.href || ''
                if (!url.includes(assertion.pattern) && !new RegExp(assertion.pattern).test(url)) {
                  stepPassed = false
                  error = `URL does not match pattern "${assertion.pattern}"`
                  context = { actualUrl: url, pattern: assertion.pattern }
                }
                break
              }
              
              case 'title': {
                const response = await requestFromBrowser('navigation', 'location', {})
                if (!response.success) {
                  stepPassed = false
                  error = 'Could not get page title'
                  break
                }
                const title = response.data?.title || ''
                if (!title.includes(assertion.pattern) && !new RegExp(assertion.pattern).test(title)) {
                  stepPassed = false
                  error = `Title does not match pattern "${assertion.pattern}"`
                  context = { actualTitle: title, pattern: assertion.pattern }
                }
                break
              }
              
              case 'console-contains': {
                const response = await requestFromBrowser('console', 'get', { since: 0 })
                if (!response.success) {
                  stepPassed = false
                  error = 'Could not get console entries'
                  break
                }
                const entries = response.data || []
                const filtered = assertion.level 
                  ? entries.filter((e: any) => e.level === assertion.level)
                  : entries
                const found = filtered.some((e: any) => 
                  e.args?.some((arg: any) => 
                    String(arg).includes(assertion.text)
                  )
                )
                if (!found) {
                  stepPassed = false
                  error = `Console does not contain "${assertion.text}"${assertion.level ? ` at level ${assertion.level}` : ''}`
                }
                break
              }

              case 'console-empty': {
                const response = await requestFromBrowser('console', 'get', { since: 0 })
                if (!response.success) {
                  stepPassed = false
                  error = 'Could not get console entries'
                  break
                }
                const entries = response.data || []
                const offending = assertion.level
                  ? entries.filter((e: any) => e.level === assertion.level)
                  : entries
                if (offending.length > 0) {
                  stepPassed = false
                  error = `Expected console to be empty${assertion.level ? ` of ${assertion.level}` : ''}, found ${offending.length} entr${offending.length === 1 ? 'y' : 'ies'}`
                }
                break
              }

              case 'eval': {
                const response = await requestFromBrowser('eval', 'exec', { code: assertion.code })
                if (!response.success) {
                  stepPassed = false
                  error = response.error || 'Eval failed'
                  break
                }
                if (response.data !== assertion.expected) {
                  stepPassed = false
                  error = `Eval result mismatch`
                  context = { expected: assertion.expected, actual: response.data }
                }
                break
              }

              case 'attribute': {
                const response = await requestFromBrowser('dom', 'query', { selector: assertion.selector })
                if (!response.success || !response.data) {
                  stepPassed = false
                  error = `Element not found: ${assertion.selector}`
                  break
                }
                const attrs: Record<string, string> = response.data.attributes || {}
                if (!(assertion.name in attrs)) {
                  stepPassed = false
                  error = `Attribute "${assertion.name}" not present on ${assertion.selector}`
                  context = { attributes: attrs }
                } else if (assertion.value !== undefined && attrs[assertion.name] !== assertion.value) {
                  stepPassed = false
                  error = `Attribute "${assertion.name}" mismatch: expected "${assertion.value}", got "${attrs[assertion.name]}"`
                  context = { expected: assertion.value, actual: attrs[assertion.name] }
                }
                break
              }

              // A type with no case used to leave the step PASSED, which is how every `attribute`
              // assertion passed before it had a case (#5866). Unknown is a failure.
              default: {
                stepPassed = false
                error = `Unknown assertion type "${(assertion as { type?: unknown }).type}" — the runner checks ${ASSERTION_TYPE_NAMES.join(', ')}`
              }
            }
            break
          }
          
          case 'eval': {
            const response = await requestFromBrowser('eval', 'exec', { code: step.code }, stepTimeout)
            if (!response.success) {
              stepPassed = false
              error = response.error || 'Eval failed'
              break
            }
            if (step.expect !== undefined && response.data !== step.expect) {
              stepPassed = false
              error = 'Eval result did not match expected value'
              context = { expected: step.expect, actual: response.data }
            }
            break
          }

          case 'verify': {
            const verifyStep = step as VerifyStep
            const timeout = Math.min(verifyStep.timeout ?? 5000, stepTimeout)
            const interval = verifyStep.interval ?? 100
            const deadline = Date.now() + timeout
            let lastActual: any
            let matched = false

            while (Date.now() < deadline) {
              // Wrap expression to support async and handle errors
              const wrappedCode = `(async () => { try { return await (${verifyStep.eval}); } catch(e) { return { __error: e.message }; } })()`
              const response = await requestFromBrowser('eval', 'exec', { code: wrappedCode }, Math.min(interval * 2, 2000))
              
              if (response.success) {
                lastActual = response.data
                
                // Check for eval error
                if (lastActual && typeof lastActual === 'object' && '__error' in lastActual) {
                  // Expression threw - keep polling in case it's a timing issue
                  await new Promise(r => setTimeout(r, interval))
                  continue
                }

                if (matchesExpectation(lastActual, verifyStep.expect)) {
                  matched = true
                  break
                }
              }
              
              await new Promise(r => setTimeout(r, interval))
            }

            if (!matched) {
              stepPassed = false
              error = `Verify timeout after ${timeout}ms: expression did not match expected value`
              context = { 
                expression: verifyStep.eval,
                expected: verifyStep.expect, 
                actual: lastActual,
                timeout
              }
            }
            break
          }

          case 'tabs-open': {
            const resp = await requestFromBrowser('tabs', 'open', { url: step.url }, stepTimeout)
            if (!resp.success) {
              stepPassed = false
              error = resp.error || 'Failed to open tab'
            }
            break
          }

          case 'tabs-close': {
            const resp = await requestFromBrowser('tabs', 'close', { windowId: step.window }, stepTimeout)
            if (!resp.success) {
              stepPassed = false
              error = resp.error || 'Failed to close tab'
            }
            break
          }

          case 'tabs-focus': {
            // Server-side focus (issue #4): set the routing target, don't dispatch to the browser.
            // Dispatching timed out whenever the target tab was hidden — exactly when you'd want to
            // focus it. Shares setFocusedWindow() with the REST handler so the two can't drift.
            if (!step.window || !setFocusedWindow(step.window)) {
              stepPassed = false
              error = `Tab ${step.window ?? '(none)'} not found`
            }
            break
          }

          case 'drag': {
            // `hj drag` and POST /drag both existed; the runner had no case, so a suite step failed
            // with "Unsupported step action: drag" (#30). Sliders, resize handles and drag-reorder
            // lists are exactly what you cannot cover another way — a synthetic keydown on a slider
            // thumb is not a faithful substitute.
            //
            // Shares performDrag() with the REST handler rather than re-implementing the
            // mousedown/move/up sequence here. Dragging is a multi-message routine, not one
            // dispatch, and a second copy is how these two would drift.
            const result = await performDrag(
              (channel, action, payload, timeout, windowId) =>
                requestFromBrowser(channel as never, action, payload as never, timeout, windowId),
              {
                ref: (step as any).ref,
                selector: step.selector,
                deltaX: (step as any).deltaX,
                deltaY: (step as any).deltaY,
                duration: (step as any).duration,
              },
              (step as any).window,
            )
            if (!result.success) {
              stepPassed = false
              error = result.error || 'Drag failed'
            } else {
              context = { from: result.from, to: result.to }
              // A drag onto a native control dispatches and moves nothing; say so rather than
              // reporting a clean pass (see performDrag).
              if (result.warning) dragWarning = result.warning
            }
            break
          }

          default: {
            // Unknown action: fail loudly rather than silently passing (stepPassed
            // defaults to true, so a missing case would otherwise be a false pass).
            stepPassed = false
            error = `Unsupported step action: ${(step as { action?: string }).action}`
            break
          }
        }
      } catch (err) {
        stepPassed = false
        error = err instanceof Error ? err.message : String(err)
      }
      
      // Capture snapshot on failure
      let stepSnapshotId: string | undefined
      if (!stepPassed) {
        stepSnapshotId = await captureSnapshot('test-failure', {
          testName: test.name,
          stepIndex: i,
          stepDescription: step.description,
          error,
        })
      }
      
      stepResults.push({
        index: i,
        step,
        passed: stepPassed,
        duration: Date.now() - stepStart,
        error,
        description: step.description,
        purpose: step.purpose,
        context,
        snapshotId: stepSnapshotId,
        warning: deprecationWarning ?? dragWarning,
        // Track fallback selector usage
        usedFallback: context?.usedFallback,
        matchedSelector: context?.matchedSelector,
      })
      
      if (!stepPassed) {
        passed = false
        failureCount++
        consecutiveFailures++
        if (patience > 0) {
          remainingPatience--
          // Shrink timeout on failure (floor of 1s)
          currentTimeout = Math.max(1000, currentTimeout - timeoutBonusMs)
          // Patience or streak exhausted — stop after this step
          if (remainingPatience <= 0 || consecutiveFailures >= patienceStreak) break
        } else if (options.stopOnFailure) {
          break
        }
      } else if (patience > 0) {
        // Success: reset streak, earn timeout bonus (capped at initial)
        consecutiveFailures = 0
        currentTimeout = Math.min(initialTimeout, currentTimeout + timeoutBonusMs)
      }
    }
    
    // Capture final snapshot if test failed
    let testSnapshotId: string | undefined
    if (!passed) {
      testSnapshotId = await captureSnapshot('test-failure', {
        testName: test.name,
        error: stepResults.find(s => !s.passed)?.error,
      })
    }

    // Build result object
    const result: TestRunResult = {
      test: test.name,
      passed,
      duration: Date.now() - startTime,
      snapshotId: testSnapshotId,
      steps: stepResults,
      summary: {
        total: test.steps.length,
        executed: stepResults.length,
        passed: stepResults.filter(s => s.passed).length,
        failed: stepResults.filter(s => !s.passed).length,
      },
      ...(patience > 0 && {
        patience: {
          allowed: patience,
          streak: patienceStreak,
          failures: failureCount,
          consecutiveFailures,
          remaining: remainingPatience,
          finalTimeoutMs: currentTimeout,
        },
      }),
    }

    // Return in requested format
    if (format === 'github') {
      return new Response(formatTestGitHub(result, test, testFile), {
        headers: { ...headers, 'Content-Type': 'text/plain' }
      })
    } else if (format === 'human') {
      return new Response(formatTestHuman(result, test), {
        headers: { ...headers, 'Content-Type': 'text/plain' }
      })
    } else {
      return Response.json(result, { headers })
    }
  }
  
  // Run a test suite (multiple tests)
  if (path === '/test/suite' && req.method === 'POST') {
    const body = await req.json()
    const tests = (Array.isArray(body) ? body : body.tests) as DevChannelTest[]
    const format = (body.format || 'json') as OutputFormat
    const testFiles = body.testFiles as string[] | undefined  // Optional paths for GitHub annotations
    const options = {
      testDelay: body.testDelay ?? 500,  // ms between tests
      stepDelay: body.stepDelay ?? 100,
      timeout: body.timeout ?? 5000,
      stopOnFailure: body.stopOnFailure ?? false,  // continue to next test by default
    }

    const suiteStart = Date.now()
    const results: TestRunResult[] = []

    for (const test of tests) {
      // Run the test by making internal request (always get JSON, we format at suite level)
      const testResult = await handleRest(new Request(`http://localhost/test/run`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          test, format: 'json', ...options,
          patience: body.patience,
          patienceStreak: body.patienceStreak,
          timeoutBonusMs: body.timeoutBonusMs,
        }),
      }))

      const result = await testResult.json() as TestRunResult
      results.push(result)

      if (!result.passed && options.stopOnFailure) break

      // Delay between tests
      await new Promise(r => setTimeout(r, options.testDelay))
    }

    // Build suite result
    const suiteResult: SuiteRunResult = {
      duration: Date.now() - suiteStart,
      results,
      summary: {
        total: tests.length,
        executed: results.length,
        passed: results.filter(r => r.passed).length,
        failed: results.filter(r => !r.passed).length,
      },
    }

    // Return in requested format
    if (format === 'github') {
      return new Response(formatSuiteGitHub(suiteResult, tests, testFiles), {
        headers: { ...headers, 'Content-Type': 'text/plain' }
      })
    } else if (format === 'human') {
      return new Response(formatSuiteHuman(suiteResult, tests), {
        headers: { ...headers, 'Content-Type': 'text/plain' }
      })
    } else {
      return Response.json(suiteResult, { headers })
    }
  }
  
  // ============================================
  // Snapshot endpoints
  // ============================================
  
  // Capture a snapshot of current page state
  if (path === '/snapshot') {
    return schemaEndpoint(api.snapshot, req, headers, async (body) => {
      const trigger = body.trigger || 'manual'
      const context = body.context || {}
      
      try {
        // Get current location
        const locationResponse = await requestFromBrowser('navigation', 'location', {})
        if (!locationResponse.success) {
          return Response.json({ error: 'No browser connected' }, { status: 503, headers })
        }
        
        // Get DOM tree
        const treeResponse = await requestFromBrowser('dom', 'tree', { 
          selector: 'body', 
          depth: 5,
          compact: true 
        })
        
        // Get console logs
        const consoleResponse = await requestFromBrowser('console', 'get', {})
        
        // Get viewport
        const viewportResponse = await requestFromBrowser('eval', 'exec', {
          code: 'JSON.stringify({width: window.innerWidth, height: window.innerHeight})'
        })
        
        const snapshotId = `snap_${Date.now()}_${uid()}`
        const snapshotData: PageSnapshot = {
          id: snapshotId,
          timestamp: Date.now(),
          url: locationResponse.data?.url || '',
          title: locationResponse.data?.title || '',
          tree: treeResponse.data || { tag: 'body', text: '[unavailable]' },
          console: consoleResponse.data || [],
          viewport: viewportResponse.success ? JSON.parse(viewportResponse.data) : { width: 0, height: 0 },
          trigger,
          context,
        }
        
        // Store snapshot (with eviction if over limit)
        if (snapshots.size >= MAX_SNAPSHOTS) {
          const oldest = snapshots.keys().next().value
          if (oldest) snapshots.delete(oldest)
        }
        snapshots.set(snapshotId, snapshotData)
        saveSnapshotToDisk(snapshotData)
        
        return Response.json({ 
          snapshotId,
          timestamp: snapshotData.timestamp,
          url: snapshotData.url,
          title: snapshotData.title,
        }, { headers })
      } catch (err) {
        return Response.json({ error: String(err) }, { status: 500, headers })
      }
    })
  }
  
  // Get a snapshot by ID
  if (path.startsWith('/snapshot/') && req.method === 'GET') {
    const snapshotId = path.slice('/snapshot/'.length)
    const snapshot = snapshots.get(snapshotId)
    
    if (!snapshot) {
      return Response.json({ error: 'Snapshot not found' }, { status: 404, headers })
    }
    
    return Response.json(snapshot, { headers })
  }
  
  // List all snapshots (metadata only)
  if (path === '/snapshots' && req.method === 'GET') {
    const list = Array.from(snapshots.values()).map(s => ({
      id: s.id,
      timestamp: s.timestamp,
      url: s.url,
      title: s.title,
      trigger: s.trigger,
    }))
    return Response.json(list, { headers })
  }
  
  // Delete a snapshot
  if (path.startsWith('/snapshot/') && req.method === 'DELETE') {
    const snapshotId = path.slice('/snapshot/'.length)
    const deleted = snapshots.delete(snapshotId)
    return Response.json({ deleted }, { headers })
  }
  
  // ==========================================
  // RECORDINGS (user-created test recordings)
  // ==========================================
  
  // List all recordings (metadata only)
  if (path === '/recordings' && req.method === 'GET') {
    const list = Array.from(recordings.values()).map(r => ({
      id: r.id,
      url: r.url,
      title: r.title,
      startTime: r.startTime,
      endTime: r.endTime,
      duration: r.endTime - r.startTime,
      eventCount: r.events.length,
      createdAt: r.createdAt,
    }))
    return Response.json(list, { headers })
  }
  
  // Get a recording by ID (full events included)
  if (path.startsWith('/recording/') && req.method === 'GET') {
    const recordingId = path.slice('/recording/'.length)
    const recording = recordings.get(recordingId)
    
    if (!recording) {
      return Response.json({ error: 'Recording not found' }, { status: 404, headers })
    }
    return Response.json(recording, { headers })
  }
  
  // Delete a recording
  if (path.startsWith('/recording/') && req.method === 'DELETE') {
    const recordingId = path.slice('/recording/'.length)
    const deleted = recordings.delete(recordingId)
    return Response.json({ deleted }, { headers })
  }
  
  // Send a recording to an agent
  // POST /recording/:id/send { description?: "What this recording shows", agentId?: "shell-id", agentName?: "Claude" }
  if (path.match(/^\/recording\/[^/]+\/send$/) && req.method === 'POST') {
    const recordingId = path.slice('/recording/'.length, -'/send'.length)
    const body = await req.json() as { description?: string; agentId?: string; agentName?: string }
    
    const recording = recordings.get(recordingId)
    if (!recording) {
      return Response.json({ error: 'Recording not found' }, { status: 404, headers })
    }
    
    // Find target agent - use provided id, name, last active, or first available
    let targetSession = body.agentId 
      ? getAgentSession(body.agentId)
      : body.agentName 
        ? getAgentSession(getShellByName(terminalState, body.agentName)?.id || '')
        : getLastActiveAgent()
    
    if (!targetSession) {
      return Response.json({ error: 'No agent available - open an agent tab first' }, { status: 404, headers })
    }
    
    const targetShell = terminalState.shells.get(targetSession.id)
    if (!targetShell) {
      return Response.json({ error: 'Agent shell not found' }, { status: 404, headers })
    }
    
    // Format using shared module (indented for humans, refs for agents)
    const messageText = formatRecordingMessage(
      recording.events as SemanticEvent[],
      recording.title || 'Untitled',
      recording.url,
      body.description
    )
    
    // Send directly to the agent's terminal UI for pasting (don't queue server-side)
    try {
      if ((targetShell.ws as any).readyState === WebSocket.OPEN) {
        (targetShell.ws as any).send(JSON.stringify({
          type: 'agent-message-queued',
          from: 'browser',
          text: messageText,
          count: 0, // Not queued server-side
        }))
        
        return Response.json({ 
          sent: true, 
          agentName: targetShell.name || targetShell.id,
          eventCount: recording.events.length,
        }, { headers })
      } else {
        return Response.json({ error: 'Agent not connected' }, { status: 503, headers })
      }
    } catch {
      return Response.json({ error: 'Failed to send to agent' }, { status: 500, headers })
    }
  }
  
  // /select/start, /select/cancel, /select/clear - now handled by api-router
  
  // GET /select/status - Check if selection is active or has result
  if (path === '/select/status' && req.method === 'GET') {
    const response = await requestFromBrowser('selection', 'status', {})
    return Response.json(response, { headers })
  }
  
  // GET /select/result - Get the current selection result
  if (path === '/select/result' && req.method === 'GET') {
    const response = await requestFromBrowser('selection', 'result', {})
    return Response.json(response, { headers })
  }
  
  // POST /selection/send - Send selection to an agent
  if (path === '/selection/send' && req.method === 'POST') {
    const body = await req.json() as { agentId: string; message: string; context?: string }
    
    if (!body.agentId || !body.message) {
      return Response.json({ error: 'agentId and message required' }, { status: 400, headers })
    }
    
    // Find the agent's shell
    const targetShell = terminalState.shells.get(body.agentId)
    if (!targetShell) {
      return Response.json({ error: 'Agent not found' }, { status: 404, headers })
    }
    
    // Send directly to the agent's terminal UI for pasting (don't queue server-side)
    try {
      if ((targetShell.ws as any).readyState === WebSocket.OPEN) {
        (targetShell.ws as any).send(JSON.stringify({
          type: 'agent-message-queued',
          from: 'browser',
          text: body.message, // Send the full message content
          count: 0, // Not queued server-side
        }))
        
        return Response.json({ 
          sent: true, 
          agentName: targetShell.name || targetShell.id,
        }, { headers })
      } else {
        return Response.json({ error: 'Agent not connected' }, { status: 503, headers })
      }
    } catch {
      return Response.json({ error: 'Failed to send to agent' }, { status: 500, headers })
    }
  }
  
  // POST /send/message - Send a plain text message to an agent
  // hj send <agentName> <message> → POST /send/message { agent: "name", message: "text", submit: true }
  if (path === '/send/message' && req.method === 'POST') {
    const body = await req.json() as { agent?: string; agentId?: string; message: string; submit?: boolean }
    
    if (!body.message) {
      return Response.json({ error: 'message required' }, { status: 400, headers })
    }
    
    // Default to submit: true for CLI usage
    const shouldSubmit = body.submit !== false
    
    // Find target agent - by name, id, or last active
    let targetShell: ShellIdentity | null = null
    if (body.agent) {
      targetShell = getShellByName(terminalState, body.agent)
    } else if (body.agentId) {
      targetShell = terminalState.shells.get(body.agentId) || null
    } else {
      // Use last active agent
      const lastActive = getLastActiveAgent()
      if (lastActive) {
        targetShell = terminalState.shells.get(lastActive.id) || null
      }
    }
    
    if (!targetShell) {
      const agents = listAgentSessions()
      if (agents.length === 0) {
        return Response.json({ error: 'No agents available - open an agent tab first' }, { status: 404, headers })
      }
      return Response.json({ 
        error: body.agent ? `Agent "${body.agent}" not found` : 'No target agent specified',
        available: agents.map(a => a.name || a.id),
      }, { status: 404, headers })
    }
    
    // Send directly to the agent's terminal UI
    try {
      if ((targetShell.ws as any).readyState === WebSocket.OPEN) {
        (targetShell.ws as any).send(JSON.stringify({
          type: 'agent-message-queued',
          from: 'cli',
          text: body.message,
          submit: shouldSubmit,
          count: 0,
        }))
        
        return Response.json({ 
          sent: true, 
          agent: targetShell.name || targetShell.id,
          submitted: shouldSubmit,
        }, { headers })
      } else {
        return Response.json({ error: 'Agent not connected' }, { status: 503, headers })
      }
    } catch {
      return Response.json({ error: 'Failed to send to agent' }, { status: 500, headers })
    }
  }
  
  // POST /send/selection - Send current browser selection to an agent (shorthand)
  if (path === '/send/selection' && req.method === 'POST') {
    const body = await req.json().catch(() => ({})) as { agent?: string; agentId?: string; context?: string; submit?: boolean }
    
    // Default to submit: true for CLI usage
    const shouldSubmit = body.submit !== false
    
    // Get the current selection from the browser. The widget returns the
    // selection result object in `data` (elements, region, screenshot).
    const selectionResp = await requestFromBrowser('selection', 'result', {})
    const selection = selectionResp?.data as { elements?: SelectionElement[] } | undefined
    if (!selection?.elements?.length) {
      return Response.json({ error: 'No selection available - use the selection tool in browser first' }, { status: 400, headers })
    }
    
    // Find target agent
    let targetShell: ShellIdentity | null = null
    if (body.agent) {
      targetShell = getShellByName(terminalState, body.agent)
    } else if (body.agentId) {
      targetShell = terminalState.shells.get(body.agentId) || null
    } else {
      const lastActive = getLastActiveAgent()
      if (lastActive) {
        targetShell = terminalState.shells.get(lastActive.id) || null
      }
    }
    
    if (!targetShell) {
      return Response.json({ error: 'No agent available' }, { status: 404, headers })
    }
    
    // Format selection message. Page title/URL come from the focused window's
    // tracked state; optional caller context is prepended.
    const { formatSelectionMessage } = await import('./agent-message-format')
    const selWindow = focusedWindowId ? windows.get(focusedWindowId) : undefined
    let messageText = formatSelectionMessage(
      selection.elements,
      selWindow?.title || '',
      selWindow?.url || '',
    )
    if (body.context) messageText = `${body.context}\n\n${messageText}`
    
    // Send to agent
    try {
      if ((targetShell.ws as any).readyState === WebSocket.OPEN) {
        (targetShell.ws as any).send(JSON.stringify({
          type: 'agent-message-queued',
          from: 'browser',
          text: messageText,
          submit: shouldSubmit,
          count: 0,
        }))
        
        return Response.json({ 
          sent: true, 
          agent: targetShell.name || targetShell.id,
          elementCount: selection.elements?.length || 0,
          submitted: shouldSubmit,
        }, { headers })
      } else {
        return Response.json({ error: 'Agent not connected' }, { status: 503, headers })
      }
    } catch {
      return Response.json({ error: 'Failed to send selection' }, { status: 500, headers })
    }
  }
  
  // POST /send/recording - Send current or specified recording to an agent
  if (path === '/send/recording' && req.method === 'POST') {
    const body = await req.json().catch(() => ({})) as { agent?: string; agentId?: string; recordingId?: string; description?: string; submit?: boolean }
    
    // Default to submit: true for CLI usage
    const shouldSubmit = body.submit !== false
    
    // Find the recording - use specified ID or most recent
    let recording: any = null
    let recordingId = body.recordingId
    
    if (recordingId) {
      recording = recordings.get(recordingId)
    } else {
      // Get most recent recording
      let mostRecent: any = null
      let mostRecentTime = 0
      for (const [id, rec] of recordings) {
        const startTime = (rec.events as any[])?.[0]?.timestamp || 0
        if (startTime > mostRecentTime) {
          mostRecent = rec
          mostRecentTime = startTime
          recordingId = id
        }
      }
      recording = mostRecent
    }
    
    if (!recording) {
      return Response.json({ error: 'No recording available - start recording in browser first' }, { status: 400, headers })
    }
    
    // Find target agent
    let targetShell: ShellIdentity | null = null
    if (body.agent) {
      targetShell = getShellByName(terminalState, body.agent)
    } else if (body.agentId) {
      targetShell = terminalState.shells.get(body.agentId) || null
    } else {
      const lastActive = getLastActiveAgent()
      if (lastActive) {
        targetShell = terminalState.shells.get(lastActive.id) || null
      }
    }
    
    if (!targetShell) {
      return Response.json({ error: 'No agent available' }, { status: 404, headers })
    }
    
    // Format recording message
    const { formatRecordingMessage } = await import('./agent-message-format')
    const messageText = formatRecordingMessage(
      recording.events as SemanticEvent[],
      recording.title || 'Untitled',
      recording.url,
      body.description
    )
    
    // Send to agent
    try {
      if ((targetShell.ws as any).readyState === WebSocket.OPEN) {
        (targetShell.ws as any).send(JSON.stringify({
          type: 'agent-message-queued',
          from: 'browser',
          text: messageText,
          submit: shouldSubmit,
          count: 0,
        }))
        
        return Response.json({ 
          sent: true, 
          agent: targetShell.name || targetShell.id,
          eventCount: recording.events.length,
          recordingId,
          submitted: shouldSubmit,
        }, { headers })
      } else {
        return Response.json({ error: 'Agent not connected' }, { status: 503, headers })
      }
    } catch {
      return Response.json({ error: 'Failed to send recording' }, { status: 500, headers })
    }
  }
  
  // ==========================================
  // Window Management Endpoints
  // ==========================================
  
  // GET /windows - List all connected windows
  if (path === '/windows' && req.method === 'GET') {
    // Desktop app: if no windows are connected, signal the parent process to
    // create one and wait briefly. Skip for plain server mode to avoid blocking.
    if (isDesktopApp && windows.size === 0) {
      console.log('__NEED_WINDOW__')
      const waitStart = Date.now()
      while (Date.now() - waitStart < 8000) {
        if (windows.size > 0) break
        await new Promise(r => setTimeout(r, 250))
      }
    }

    const allWindows = Array.from(windows.values())

    const windowList = allWindows.map(w => ({
      ...summarizeWindow(w),
      focused: w.id === focusedWindowId,
      connectedAt: w.connectedAt,
      lastSeen: w.lastSeen,
      label: w.label,
    }))

    // "Server is up" is NOT "server is drivable" (issue #11): an adopter's lane probes for a live
    // server, gets yes, skips spawning its own — and then has nothing to navigate, failing much
    // later with a confusing timeout. `ready` is that missing signal, so nobody has to reimplement
    // "count > 0" (and forget to, until a release gate). It counts top-level TABS only: an iframe or
    // popup can't be the target of an untargeted command. Hidden tabs DO count as ready — they are
    // reachable, just possibly stale, which is what the hidden-tab warning is for.
    const ready = isDrivable(windowList)

    // The hint used to say "Multiple TABS connected. Use ?window=<id>" — mixing the two vocabularies
    // in one sentence, which is where a reporter got the idea the array was called `tabs` (#29).
    // The list is `windows` because it holds popups and iframes too, not only tabs; say `window`
    // throughout so the prose matches the payload.
    const hint = windowList.length > 1
      ? 'Multiple windows connected. Use ?window=<id> to target a specific one (e.g., /tree?window=abc123). The array is `windows` — it includes popups and iframes, not only tabs.'
      : windowList.length === 1
        ? 'One window connected. Commands automatically target it.'
        : 'No windows connected. Inject the widget into a browser tab.'

    return Response.json({
      windows: windowList,
      // `hj tabs` is the CLI name, so `d['tabs']` is the natural first guess and KeyErrors — it cost
      // the reporter two debug cycles, and the failure looks like their parser's fault rather than
      // ours, so it doesn't get reported quickly. An alias is a cheap way to make the obvious guess
      // work; `windows` remains the documented name because the list is not only tabs.
      tabs: windowList,
      focused: focusedWindowId,
      count: windowList.length,
      ready,
      hint,
    }, { headers })
  }
  
  // GET /windows/:id - Get specific window info
  if (path.startsWith('/windows/') && req.method === 'GET' && !path.includes('/focus') && !path.includes('/activate') && !path.includes('/deactivate') && !path.includes('/label')) {
    const windowId = path.slice('/windows/'.length)
    const win = windows.get(windowId)
    
    if (!win) {
      return Response.json({ error: 'Window not found' }, { status: 404, headers })
    }
    
    return Response.json({
      id: win.id,
      url: win.url,
      title: win.title,
      active: win.active,
      connectedAt: win.connectedAt,
      lastSeen: win.lastSeen,
      label: win.label,
      focused: focusedWindowId === win.id,
    }, { headers })
  }
  
  // POST /windows/blur - Clear focused window (e.g. when desktop app switches to terminal/agent tab)
  if (path === '/windows/blur' && req.method === 'POST') {
    const previousFocused = focusedWindowId
    focusedWindowId = null
    focusGeneration++ // deliberate: a pending navigation must not undo it
    return Response.json({ 
      success: true, 
      previousFocused,
      message: 'No window focused — commands require explicit ?window= parameter'
    }, { headers })
  }

  // POST /windows/:id/focus - Focus a window (bring to front and make active)
  if (path.match(/^\/windows\/[^/]+\/focus$/) && req.method === 'POST') {
    const windowId = path.split('/')[2]
    const win = windows.get(windowId)
    
    if (!win) {
      return Response.json({ error: 'Window not found' }, { status: 404, headers })
    }
    
    // Set as focused
    focusedWindowId = windowId
    focusGeneration++ // deliberate: a pending navigation must not undo it
    
    // Send focus command to the browser
    const msg: DevMessage = {
      id: uid(),
      channel: 'system',
      action: 'focus',
      payload: { windowId },
      timestamp: Date.now(),
      source: 'server',
    }
    win.ws.send(JSON.stringify(msg))
    
    return Response.json({ 
      success: true, 
      windowId, 
      focused: true 
    }, { headers })
  }
  
  // POST /windows/:id/activate - Activate a window (respond to commands)
  if (path.match(/^\/windows\/[^/]+\/activate$/) && req.method === 'POST') {
    const windowId = path.split('/')[2]
    const win = windows.get(windowId)
    
    if (!win) {
      return Response.json({ error: 'Window not found' }, { status: 404, headers })
    }
    
    win.active = true
    
    const msg: DevMessage = {
      id: uid(),
      channel: 'system',
      action: 'activate',
      payload: { windowId },
      timestamp: Date.now(),
      source: 'server',
    }
    win.ws.send(JSON.stringify(msg))
    
    return Response.json({ 
      success: true, 
      windowId, 
      active: true 
    }, { headers })
  }
  
  // POST /windows/:id/deactivate - Deactivate a window (stop responding to untargeted commands)
  if (path.match(/^\/windows\/[^/]+\/deactivate$/) && req.method === 'POST') {
    const windowId = path.split('/')[2]
    const win = windows.get(windowId)
    
    if (!win) {
      return Response.json({ error: 'Window not found' }, { status: 404, headers })
    }
    
    win.active = false
    
    const msg: DevMessage = {
      id: uid(),
      channel: 'system',
      action: 'deactivate',
      payload: { windowId },
      timestamp: Date.now(),
      source: 'server',
    }
    win.ws.send(JSON.stringify(msg))
    
    return Response.json({ 
      success: true, 
      windowId, 
      active: false 
    }, { headers })
  }
  
  // POST /windows/:id/label - Set a label for a window
  if (path.match(/^\/windows\/[^/]+\/label$/) && req.method === 'POST') {
    const windowId = path.split('/')[2]
    const win = windows.get(windowId)
    
    if (!win) {
      return Response.json({ error: 'Window not found' }, { status: 404, headers })
    }
    
    try {
      const body = await req.json() as { label?: string }
      win.label = body.label
      return Response.json({ 
        success: true, 
        windowId, 
        label: win.label 
      }, { headers })
    } catch {
      return Response.json({ error: 'Invalid JSON body' }, { status: 400, headers })
    }
  }
  
  return Response.json({ error: 'Not found' }, { status: 404, headers })
}

// Shared server config
const serverConfig = {
  idleTimeout: 30, // 30 seconds for slow operations like screenshots
  // NOTE: do NOT add `reusePort: true` here. SO_REUSEPORT lets TWO servers bind the SAME port
  // and silently load-balance between them — which defeats the EADDRINUSE detection haltija
  // relies on ("another server is already here") and would be far worse than the TIME_WAIT it
  // was meant to dodge. The restart/TIME_WAIT case is handled by retrying the bind below.
  fetch(req: Request, server: any) {
    const url = new URL(req.url)

    // Another machine needs a token (#815). Before everything else, sockets included: the peer
    // address is the one fact here the caller cannot write. See src/remote-gate.ts.
    const peer = server.requestIP(req)?.address
    if (refusesRemoteCaller(peer, REQUIRED_TOKEN)) {
      const line = refusalLogLine(peer, remotePeersTold)
      if (line) console.warn(`${LOG_PREFIX} ${line}`)
      return Response.json({ error: REMOTE_REFUSAL }, { status: 403, headers: jsonHeaders() })
    }

    // WebSocket upgrade — gated by token if REQUIRED_TOKEN is set
    if (url.pathname === '/ws/browser' || url.pathname === '/ws/agent' || url.pathname === '/ws/terminal') {
      if (REQUIRED_TOKEN) {
        const provided = url.searchParams.get('token') || req.headers.get('X-Haltija-Token') || ''
        if (provided !== REQUIRED_TOKEN) {
          return new Response('Unauthorized', { status: 401 })
        }
      }
      // Machine-scope sockets require a LOCAL origin (review B3). /ws/terminal volunteers the
      // shell's cwd on connect and streams absolute file paths; it accepted cross-origin upgrades,
      // so any web page could read that. /ws/browser is deliberately exempt — the widget connects
      // from whatever origin the page it was injected into has, which is the whole product.
      if (
        requiresLocalOrigin(url.pathname) &&
        !mayOpenMachineSocket({
          origin: req.headers.get('Origin'),
          nonce: url.searchParams.get('nonce'),
          expectedNonce: WS_NONCE,
        })
      ) {
        console.warn(`${LOG_PREFIX} refused ${url.pathname} upgrade (origin ${req.headers.get('Origin')})`)
        return new Response(
          'Forbidden: machine-scope sockets require a loopback origin, or the launch nonce',
          { status: 403 },
        )
      }
      const type = url.pathname.slice('/ws/'.length) // 'browser' | 'agent' | 'terminal'
      const upgraded = server.upgrade(req, { data: { type } })
      return upgraded ? undefined : new Response('Upgrade failed', { status: 500 })
    }

    // REST API
    return handleRest(req)
  },
  
  websocket: {
    /**
     * Big enough for a real capture, and EXPLICIT so the limit is a number we chose.
     *
     * Bun's default is 16 MB. A schematic of a long page can approach that as base64 (the pixel
     * budget allows 8 Mpx, and base64 adds a third), and a frame over the limit is dropped with the
     * socket closed — which surfaces as "the browser widget disconnected". That is the tool
     * manufacturing a false diagnosis: the tab is fine, the page is fine, and the user goes looking
     * for a connection problem that does not exist.
     *
     * 64 MB is comfortably above anything the capture paths can produce, so hitting it means
     * something is genuinely wrong rather than merely large.
     */
    maxPayloadLength: 64 * 1024 * 1024,
    open(ws: { data: { type: string }, send: (msg: string) => void }) {
      const type = ws.data?.type
      if (type === 'browser') {
        // Add with temporary ID - will be updated when we get the 'connected' message
        const newWs = ws as unknown as WebSocket
        browsers.set(newWs, uid())
      } else if (type === 'agent') {
        agents.add(ws as unknown as WebSocket)
        
        // Send buffered messages to new agent
        for (const msg of messageBuffer) {
          ws.send(JSON.stringify(msg))
        }
      } else if (type === 'terminal') {
        terminalClients.add(ws as unknown as WebSocket)
        // Register shell identity
        const shell = registerShell(terminalState, ws)
        // Send identity + current status + cwd
        ws.send(JSON.stringify({ type: 'identity', shellId: shell.id, cwd: shell.cwd }))
        const line = getStatusLine(terminalState)
        ws.send(JSON.stringify({ type: 'status', line }))
        // Broadcast join to other terminals
        broadcastToTerminals({ type: 'shell-joined', shellId: shell.id })
      }
    },
    
    message(ws: { data: { type: string } }, message: string | Buffer) {
      const type = ws.data?.type
      const wsTyped = ws as unknown as WebSocket
      
      // Track browser IDs and windows when they send 'connected' message
      if (type === 'browser') {
        try {
          const data = JSON.parse(message.toString())
          if (data.channel === 'system' && data.action === 'connected' && data.payload?.browserId) {
            const { windowId, browserId, url, title, active, windowType } = data.payload

            browsers.set(wsTyped, browserId)
            activeBrowserId = browserId

            // Track window info
            if (windowId) {
              const existingWindow = windows.get(windowId)
              const now = Date.now()

              // If window already exists with different websocket, close old one
              if (existingWindow && existingWindow.ws !== wsTyped) {
                try { existingWindow.ws.close() } catch {}
              }

              windows.set(windowId, {
                id: windowId,
                browserId,
                ws: wsTyped,
                url: url || '',
                title: title || '',
                active: active !== false, // Default to active
                connectedAt: existingWindow?.connectedAt || now,
                lastSeen: now,
                label: existingWindow?.label,
                windowType: windowType || 'tab', // 'tab', 'popup', or 'iframe'
              })

              // Focus this window if nothing is focused, it was previously
              // focused, or it's a visible tab. A freshly-opened foreground tab
              // should receive untargeted commands; a background-loaded tab
              // reports active:false and won't steal focus. (Only real tabs —
              // never iframes/popups — become the untargeted-command target.)
              // Named `drivable`, not `isVisibleTab` — it used to shadow the imported helper of
              // that name and then hand-write the predicate underneath it, so the import looked
              // used and wasn't.
              const drivable = isVisibleTab({ id: windowId, windowType, active })
              if (!focusedWindowId || focusedWindowId === windowId || drivable) {
                // A different, VISIBLE tab taking focus is a real change of what the user is
                // looking at: count it, so a navigation waiting elsewhere does not take focus back.
                if (drivable && focusedWindowId && focusedWindowId !== windowId) focusGeneration++
                focusedWindowId = windowId
              }
              
              console.log(`${LOG_PREFIX} Window connected: ${windowId} (${url})`)
              
              // Update hj status for terminals
              updateHjStatus()
            }
            
            // Check if widget has a different server session ID
            // This can happen when:
            // 1. Server restarted and widget hasn't reloaded
            // 2. External browser connected to a different server instance
            // Instead of forcing reload (which can cause infinite loops with cached widgets),
            // just log it and accept the connection. The widget will work fine.
            const widgetSessionId = data.payload.serverSessionId
            if (widgetSessionId && widgetSessionId !== SERVER_SESSION_ID) {
              console.log(`${LOG_PREFIX} Widget from different session (${widgetSessionId.slice(0, 8)}... vs ${SERVER_SESSION_ID.slice(0, 8)}...), accepting anyway`)
            }
            
            // Check if there's an active recording session for this window
            if (windowId) {
              const recordingSession = activeRecordingSessions.get(windowId)
              if (recordingSession) {
                console.log(`${LOG_PREFIX} Resuming recording for window ${windowId}`)
                wsTyped.send(JSON.stringify({
                  id: uid(),
                  channel: 'recording',
                  action: 'resume',
                  payload: { 
                    windowId,
                    startTime: recordingSession.startTime,
                    eventCount: recordingSession.events.length
                  },
                  timestamp: Date.now(),
                  source: 'server'
                }))
              }
            }
          }
          
          // Handle window-updated messages (URL/title changes)
          if (data.channel === 'system' && data.action === 'window-updated' && data.payload?.windowId) {
            const { windowId, url, title } = data.payload
            const win = windows.get(windowId)
            if (win) {
              win.url = url || win.url
              win.title = title || win.title
              win.lastSeen = Date.now()
            }
          }
          
          // Handle window-state messages (active/inactive changes)
          if (data.channel === 'system' && data.action === 'window-state' && data.payload?.windowId) {
            const { windowId, active } = data.payload
            const win = windows.get(windowId)
            if (win) {
              win.active = active
              win.lastSeen = Date.now()
              // Focus follows the visible tab: when a tab reports it became
              // active (visible/foreground), route subsequent untargeted
              // commands to it. Ignore iframes/popups so they can't hijack.
              if (active && win.windowType === 'tab') {
                // A user switching tabs is the most deliberate focus change there is, so a
                // navigation waiting in another tab must not take focus back when it lands.
                if (focusedWindowId !== windowId) focusGeneration++
                focusedWindowId = windowId
              }
            }
          }
        } catch {}
      }
      
      handleMessage(wsTyped, message.toString(), type === 'browser')
    },
    
    close(ws: { data: { type: string } }) {
      const type = ws.data?.type
      if (type === 'browser') {
        const wsTyped = ws as unknown as WebSocket
        const browserId = browsers.get(wsTyped)
        browsers.delete(wsTyped)
        if (browserId === activeBrowserId) {
          activeBrowserId = null
        }
        
        // Clean up window tracking
        for (const [windowId, win] of windows) {
          if (win.ws === wsTyped) {
            windows.delete(windowId)
            console.log(`${LOG_PREFIX} Window disconnected: ${windowId}`)
            if (focusedWindowId === windowId) {
              // Focus next available window
              focusedWindowId = windows.size > 0 ? (windows.keys().next().value ?? null) : null
            }
            // Update hj status for terminals
            updateHjStatus()
            break
          }
        }
      } else if (type === 'agent') {
        agents.delete(ws as unknown as WebSocket)
      } else if (type === 'terminal') {
        terminalClients.delete(ws as unknown as WebSocket)
        const shell = getShellByWs(terminalState, ws)
        if (shell) {
          unregisterShell(terminalState, shell.id)
          broadcastToTerminals({ type: 'shell-left', shellId: shell.id, name: shell.name })
        }
      }
    },
  },
}

/**
 * Free a port we were explicitly asked to bind (the EADDRINUSE path).
 *
 * ASK FIRST, like everywhere else. This used to go straight to SIGTERM, which meant that
 * `--port 8700` would kill the user's **running desktop app** — a GUI they can see, with
 * live tabs — and would also kill a perfectly healthy same-version peer. Both are outcomes
 * `planForServer`'s `complain` branch exists to prevent; this path simply hadn't been taught
 * the rule, and it wrote a "left alone" line while doing the opposite.
 *
 * Order: identify → refuse if it's the desktop app (or unidentifiable) → ask → only then,
 * as a last resort, signal a listener that `ps` confirms is haltija.
 */
/**
 * `scheme` is how the port speaks. It matters: probing a TLS port with plain HTTP fails, which used
 * to make every HTTPS holder "a server we could not identify" — a refusal that was right only by
 * accident, with a message that misled (#1079).
 */
/**
 * Bind a port we just freed. The peer has stopped answering, but its listener can outlive that by a
 * moment, so retry EADDRINUSE briefly rather than crash on the first attempt (#3122).
 */
function bindRetrying<T>(bind: () => T, attempts = 10, delayMs = 200): T {
  for (let i = 1; ; i++) {
    try {
      return bind()
    } catch (err: any) {
      if (err?.code !== 'EADDRINUSE' || i >= attempts) throw err
      Bun.sleepSync(delayMs)
    }
  }
}

async function freePort(port: number, scheme: 'http' | 'https' = 'http'): Promise<boolean> {
  // freePort reaches out and stops ANOTHER server — a machine-scope action, exactly what
  // HALTIJA_NO_RETIRE governs. The test suite sets NO_RETIRE, and on a shared machine (CI, or
  // a dev box running other haltija servers — including other agents') a test that bound a
  // fixed port and hit EADDRINUSE would otherwise SIGTERM/`/shutdown` a stranger's server.
  // Under NO_RETIRE we never touch it: the bind simply fails, which is the caller's problem to
  // handle, not license to disrupt someone else's process.
  if (process.env.HALTIJA_NO_RETIRE === '1') return false

  if (listenerPidsOnPort(port).length === 0) return false

  const probe = await probePort(port, scheme)

  // A running desktop app is never collateral for a port request, and neither is anything we
  // could not identify (a token-gated or slow server probes as unidentified). Pure, tested
  // decision — see planFreePort.
  if (planFreePort(probe) === 'decline') {
    recordMachineAction({
      kind: 'declined',
      detail: `port ${port} is held by the Haltija desktop app, or a server we could not identify — refusing to stop it for a port request. Quit it yourself, or choose another port.`,
    })
    return false
  }

  // Positively identified as a haltija server that isn't the desktop app: ask it to stop.
  if (await requestShutdown(port, 3000, scheme)) {
    recordMachineAction({
      kind: 'server-stopped',
      detail: `stopped the haltija server on :${port} because this server was explicitly asked to bind that port`,
    })
    return true
  }

  // Unresponsive, or not answering /status at all. Signal only a LISTENER that ps confirms
  // is haltija — never a client, never a stranger.
  let killed = false
  for (const pid of listenerPidsOnPort(port)) {
    if (!isHaltijaProcess(pid)) {
      recordMachineAction({
        kind: 'declined',
        detail: `port ${port} is held by pid ${pid}, which is not a haltija server — leaving it alone`,
      })
      continue
    }
    try {
      process.kill(pid, 'SIGTERM')
      recordMachineAction({
        kind: 'server-stopped',
        detail: `stopped an unresponsive haltija server (pid ${pid}) holding :${port}`,
      })
      killed = true
    } catch {
      // Process may have already exited
    }
  }
  if (killed) Bun.sleepSync(100)
  return killed
}

/**
 * Ask the haltija server on `port` to stop, and wait until it actually has.
 *
 * This is THE way to stop another haltija server. `POST /shutdown` has shipped
 * since 0.1.7, so every server we could want to stop understands it — including
 * the pre-1.4.0 ones this release retires (verified against 1.3.0-beta.12).
 *
 * Prefer it over signalling a pid, always. Resolving a port to a pid needs `lsof`,
 * and that value is the most dangerous one in this file: `lsof -i :PORT` matches
 * connected CLIENTS too, so a wrong answer SIGTERMs the user's browser. Asking
 * needs no pid, so that entire class of mistake becomes impossible — and the server
 * exits cleanly, releasing its port and removing its own registry entry.
 *
 * Returns true only once the port has actually gone quiet.
 */
async function requestShutdown(port: number, timeoutMs = 3000, scheme: 'http' | 'https' = 'http'): Promise<boolean> {
  // /shutdown is token-gated. Send our token so this works at all for --token users — a peer
  // in the same project shares it. (A different project's token won't match; that server 401s
  // and simply doesn't shut down, which is correct: we're not authorized to stop it.)
  const authHeaders: Record<string, string> = REQUIRED_TOKEN ? { 'X-Haltija-Token': REQUIRED_TOKEN } : {}
  try {
    await fetch(`${scheme}://localhost:${port}/shutdown`, {
      method: 'POST',
      headers: authHeaders,
      signal: AbortSignal.timeout(1500),
      ...selfSigned(scheme),
    })
  } catch {
    // A server that dies mid-response is a success, not a failure — fall through
    // and let the liveness poll below decide.
  }

  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    try {
      await fetch(`${scheme}://localhost:${port}/status`, {
        headers: authHeaders,
        signal: AbortSignal.timeout(500),
        ...selfSigned(scheme),
      })
    } catch (err: any) {
      // Refused: nothing is listening, it's gone. A TIMEOUT is not that: a server busy tearing down
      // answers slowly, and calling it gone sent us straight into a bind that crashed (#3122).
      if (err?.name !== 'TimeoutError') return true
    }
    await new Promise((r) => setTimeout(r, 100))
  }
  return false
}

/** Ask a port what it is. Anything that doesn't answer cleanly is "not haltija". */
/** Our certificate is self-signed (or mkcert's): a local probe of our own kind must accept it. */
function selfSigned(scheme: 'http' | 'https'): Record<string, unknown> {
  return scheme === 'https' ? { tls: { rejectUnauthorized: false } } : {}
}

async function probePort(port: number, scheme: 'http' | 'https' = 'http'): Promise<ServerProbe> {
  // desktopApp: null means "we could not tell". It must NEVER be false here: false asserts
  // "identified, and not the desktop app" about a server we never successfully read, and
  // every consumer treats a false as license to stop it. A probe that fails — timeout, 401
  // from a token-gated /status, non-2xx, non-haltija JSON — is UNIDENTIFIED, and unidentified
  // is the one thing we must not touch. (This was a release blocker: unknown said `false`, so
  // freePort SIGTERMed token-gated and slow servers, including a running desktop app.)
  const unknown: ServerProbe = { port, version: null, desktopApp: null, pid: null }
  try {
    const resp = await fetch(`${scheme}://localhost:${port}/status`, {
      signal: AbortSignal.timeout(1000),
      ...selfSigned(scheme),
      // Send our token so a --token-configured server can identify (and later ask to stop)
      // its OWN peers. A different project's server with a different token still 401s and
      // stays unidentified, which is correct — we're not authorized to touch it.
      headers: (REQUIRED_TOKEN ? { 'X-Haltija-Token': REQUIRED_TOKEN } : {}) as Record<string, string>,
    })
    if (!resp.ok) return unknown
    const status = await resp.json() as { serverVersion?: unknown; desktopApp?: unknown; pid?: unknown }
    if (typeof status?.serverVersion !== 'string') return unknown
    return {
      port,
      version: status.serverVersion,
      // undefined (pre-1.3.0 /status had no such field) is NOT the same as false.
      // Collapsing them made a running pre-1.3.0 Haltija.app look like an ordinary
      // squatter, so we'd POST /shutdown to it and orphan a GUI the user can see —
      // exactly what the `complain` branch exists to prevent.
      desktopApp: status.desktopApp === undefined ? null : !!status.desktopApp,
      // Servers from 1.4.0 on report their own pid; older ones need lsof.
      pid: typeof status.pid === 'number' ? status.pid : listenerPidOnPort(port),
    }
  } catch {
    return unknown
  }
}

/**
 * Retire pre-1.4.0 servers before we bind.
 *
 * They overwrite the shared ~/.local/bin/hj on every boot and squat the default
 * port, and neither behavior can be fixed in code that has already shipped — the
 * only remedy is to stop them running. Done before binding so that a legacy
 * squatter on the port we want is actually reclaimed rather than merely killed
 * after we've already fallen back to an ephemeral port.
 *
 * Policy (and the reasoning for it) lives in src/legacy-servers.ts. Set
 * HALTIJA_NO_RETIRE=1 to disable.
 */
async function retireLegacyServers(): Promise<void> {
  if (process.env.HALTIJA_NO_RETIRE === '1') return
  // The sweep alone. It probes the well-known 8700/8701, so a test that exercises freePort (which
  // only ever touches the port it was told to bind) must be able to leave the sweep off (#3122).
  if (process.env.HALTIJA_NO_LEGACY_SWEEP === '1') return
  // A private instance is isolated by construction — it must never reach out to another server,
  // even if the launcher didn't set NO_RETIRE. Defense in depth for issue #1's whole point.
  if (IS_PRIVATE) return

  const registryPorts = listInstances().map((e) => e.port)
  const ports = candidatePorts({ defaults: [...PUBLIC_PORTS, PORT], registryPorts })
  let stopped = false

  for (const port of ports) {
    const plan = planForServer(await probePort(port), process.pid)

    if (plan.action === 'retire') {
      console.log(`  [legacy] ${plan.reason}`)
      // ASK, don't kill. `POST /shutdown` has existed since 0.1.7, so every server
      // we could ever want to retire can stop itself — cleanly, releasing its port
      // and removing its registry entry. We only reach here after /status told us
      // this port IS a haltija server, so the request goes to a known recipient.
      //
      // The signal path (resolve a pid, SIGTERM it) is strictly worse: it needs
      // `lsof`, and a pid resolved from a port is the single most dangerous value
      // in this file — get it wrong and you kill the user's browser instead. Asking
      // needs no pid at all, so that whole class of mistake cannot happen.
      if (await requestShutdown(port)) {
        recordMachineAction({
          kind: 'server-stopped',
          detail: `stopped the haltija server on :${port} — it predates ${GUARDS_VERSION} and overwrites the shared ~/.local/bin/hj (set HALTIJA_NO_RETIRE=1 to disable)`,
        })
        stopped = true
      } else {
        // Never fail silently: a legacy server we couldn't stop keeps overwriting
        // the user's hj, and they need to know why — and how to stop it themselves.
        console.warn(`  [legacy] ⚠️  Could not stop the haltija server on :${port} — it did not respond to a shutdown request`)
        console.warn(`  [legacy]    It will keep overwriting ~/.local/bin/hj. Stop it yourself, or set HALTIJA_NO_RETIRE=1 to stop asking.`)
      }
    } else if (plan.action === 'complain') {
      recordMachineAction({
        kind: 'declined',
        detail: `left alone: ${plan.reason} — ${plan.remedy}`,
      })
    }
  }

  // Give a stopped server a moment to release its port before we try to bind it.
  if (stopped) Bun.sleepSync(200)
}

await retireLegacyServers()

// Start servers based on mode
let httpServer: ReturnType<typeof Bun.serve> | null = null
let httpsServer: ReturnType<typeof Bun.serve> | null = null

if (USE_HTTP) {
  try {
    httpServer = Bun.serve({
      port: PORT,
      ...serverConfig,
    })
  } catch (err: unknown) {
    if (err && typeof err === 'object' && 'code' in err && err.code === 'EADDRINUSE') {
      const wantedHttpPort = PORT
      if (PORT_IS_STRICT) {
        // User asked for a specific port — try to free it and retry.
        if (await freePort(PORT)) {
          httpServer = bindRetrying(() => Bun.serve({ port: PORT, ...serverConfig }))
        } else {
          // Fail with a legible message, not a raw EADDRINUSE stack — a caller (or human)
          // needs to know WHICH port and WHY, especially since spawn stderr is often ignored.
          console.error('')
          console.error(`  ⚠️  Could not bind the HTTP port ${wantedHttpPort} you asked for — it is in use.`)
          console.error(`      Free it, or start on another port (--port N / HALTIJA_PORT).`)
          console.error('')
          throw err
        }
      } else {
        // No preference — fall back to an ephemeral port (the auto-port feature). This is
        // fine for hj (it discovers the real port via the registry / `hj where`), but SAY SO:
        // a caller that probes the default port, or a human, otherwise can't tell why the
        // server isn't on 8700. Silent relocation of a port someone may be waiting on is the
        // same "looks healthy, isn't" trap the HTTPS side had.
        httpServer = Bun.serve({ port: 0, ...serverConfig })
        console.warn(`  [port] ${wantedHttpPort} was taken; bound HTTP on ${httpServer.port} instead. Find it with \`hj where\` (or read ~/.haltija/servers/).`)
      }
    } else {
      throw err
    }
  }
  PORT = httpServer.port ?? PORT
}

if (USE_HTTPS) {
  HTTPS_PORT = httpsPortFor({
    isPrivate: IS_PRIVATE,
    explicitHttpsPort: HTTPS_PORT_EXPLICIT,
    boundHttpPort: httpServer ? PORT : null,
  })
  // A bad pair (a hand-replaced half, a key that does not match) throws from Bun.serve with an
  // OpenSSL error, not EADDRINUSE. That used to be rethrown and took HTTP down with it, although
  // HTTP needs no certificate at all (1.13.0-beta.1 security review).
  // Only an OpenSSL/PEM error, or a failed read, is a CERTIFICATE problem. Anything else (EACCES on
  // a privileged --https-port, EADDRNOTAVAIL) must not advise deleting a certificate the user has
  // already trusted. Either way HTTP keeps serving and /status names the real cause.
  const certFailure = (err: unknown, knownCert = false): boolean => {
    const code = err && typeof err === 'object' && 'code' in err ? String((err as any).code) : ''
    if (code === 'EADDRINUSE' || !USE_HTTP) return false
    const why = err instanceof Error ? err.message.split('\n')[0] : String(err)
    const isCert = knownCert || /ERR_OSSL|X509|KEY_VALUES|PEM|certificate|private key/i.test(`${code} ${why}`)
    console.error('')
    if (isCert) {
      httpsDownReason = `the certificate in ${certsDir} could not be used (${why})`
      console.error(`  ⚠️  HTTPS could not start with the certificate in ${certsDir}: ${why}`)
      console.error(`      HTTP is still serving; pages served over https:// will not connect.`)
      console.error(`      Fix: delete ${certsDir} and restart, and haltija will make a new one.`)
    } else {
      httpsDownReason = `HTTPS could not bind port ${HTTPS_PORT} (${code || why})`
      console.error(`  ⚠️  HTTPS could not bind port ${HTTPS_PORT}: ${why}`)
      console.error(`      HTTP is still serving; pages served over https:// will not connect.`)
    }
    console.error('')
    return true
  }
  let tls: { cert: Buffer; key: Buffer } | null = null
  try {
    tls = { cert: readFileSync(certPath), key: readFileSync(keyPath) }
  } catch (err) {
    if (!certFailure(err, true)) throw err
  }
  const wantedHttpsPort = HTTPS_PORT
  const bindHttps = () => Bun.serve({ port: wantedHttpsPort, tls: tls!, ...serverConfig })
  try {
    if (tls) httpsServer = bindHttps()
  } catch (err: unknown) {
    if (certFailure(err)) {
      // HTTPS stays down; the transport report and /status say so.
    } else if (err && typeof err === 'object' && 'code' in err && err.code === 'EADDRINUSE') {
      // The HTTPS port is a CONTRACT: a widget on an https page connects to this exact port.
      // So — unlike the HTTP side, which hj rediscovers via the registry — we must NOT quietly
      // relocate it to an ephemeral port. That produced the "half-dead channel" bug: HTTP up,
      // HTTPS answering on a port nobody looks at, so the page silently can't connect.
      //
      // Bun sets SO_REUSEADDR by default, so a clean restart rebinds fine; EADDRINUSE here is
      // usually our PREVIOUS server still finishing its shutdown (a fast restart races it), and
      // occasionally a genuinely live conflict. Retry the SAME port a few times with a short
      // backoff to ride out the transient case, then give up LOUDLY.
      // Free it only if THIS port was explicitly asked for. Strictness about the HTTP port says
      // nothing about the HTTPS one, and stopping a server's HTTPS listener stops its whole
      // process — HTTP included, for every project using that channel (#32a). Probed over TLS, so
      // a holder is identified rather than declined as unknown by accident (#1079).
      if (mayReclaimHttpsPort({ explicitHttpsPort: HTTPS_PORT_EXPLICIT, httpPortIsStrict: PORT_IS_STRICT }) && await freePort(wantedHttpsPort, 'https')) {
        httpsServer = bindRetrying(bindHttps)
      } else {
        for (let attempt = 0; attempt < 5 && !httpsServer; attempt++) {
          Bun.sleepSync(400)
          try { httpsServer = bindHttps() } catch { /* still held; retry */ }
        }
        if (!httpsServer) {
          // Do NOT bind ephemeral and pretend to be healthy. Fail loudly and stay down on
          // HTTPS so the failure is visible, not a channel that looks up but can't be reached.
          console.error('')
          console.error(`  ⚠️  HTTPS could not bind its port ${wantedHttpsPort} — it is still in use`)
          console.error(`      (a previous server in TIME_WAIT, or another process holding it).`)
          console.error(`      A widget on an https page connects to :${wantedHttpsPort}, so it will`)
          console.error(`      NOT connect until this is free. Haltija is NOT silently relocating it.`)
          console.error(`      Fix: wait a few seconds and restart, or free port ${wantedHttpsPort}.`)
          console.error('')
          if (!USE_HTTP) {
            // HTTPS-only and we couldn't bind it — there's nothing to serve. Exit non-zero.
            throw err
          }
          // In --both, keep HTTP serving (hj still works) but leave HTTPS down and loud.
        }
      }
    } else {
      throw err
    }
  }
  if (httpsServer) HTTPS_PORT = httpsServer.port ?? HTTPS_PORT
}

// Build URLs for display. Advertise the HTTPS URL only if HTTPS actually bound — otherwise the
// banner would claim a channel that's down (the very "looks healthy, isn't" lie we just fixed).
const httpUrl = httpServer ? `http://localhost:${PORT}` : null
const httpsUrl = httpsServer ? `https://localhost:${HTTPS_PORT}` : null
// HTTP first. "HTTPS preferred" dated from when HTTPS meant someone had asked for `--both`; with
// `both` the default it pointed every banner at a self-signed cert: `curl https://…/docs` fails
// on an openssl cert, and `import('https://…/dev.js')` from an http page fails silently until the
// cert is accepted — the #33 silent-failure class (1.13.0-beta.1 correctness review).
const primaryUrl = httpUrl || httpsUrl

// A private instance reports its ephemeral address so the caller can drive it — it isn't in the
// registry, so this (or HALTIJA_PORT_FILE) is the ONLY way to find it. Machine-readable, one line.
if (IS_PRIVATE) {
  const ready = {
    // WHICH server this is. `--private --app` starts TWO, and both printed a byte-identical
    // envelope: same shape, different port, nothing inside to tell them apart. The only
    // disambiguation was the `[public server]` / `[internal server]` prefix the parent adds to
    // child stdout — human decoration, not part of the machine-readable protocol this line exists
    // to BE. So a consumer parsing the first match had a coin-flip chance of driving the internal
    // chrome server, where the only window is the app's own UI and every page command targets the
    // wrong thing.
    //
    // Found the hard way: I wrote this and still picked the wrong port. An agent with less context
    // has no chance, which makes it a defect and not a footnote.
    role: process.env.HALTIJA_DESKTOP_PUBLIC === '0' ? 'internal' : 'public',
    port: PORT,
    httpsPort: httpsServer ? HTTPS_PORT : null,
    url: httpUrl,
    httpsUrl,
    pid: process.pid,
  }
  console.log(`HALTIJA_PRIVATE_READY ${JSON.stringify(ready)}`)
  const portFile = process.env.HALTIJA_PORT_FILE
  if (portFile) {
    try { writeFileSync(portFile, JSON.stringify(ready)) } catch (err) {
      console.error(`${LOG_PREFIX} could not write HALTIJA_PORT_FILE ${portFile}: ${err instanceof Error ? err.message : err}`)
    }
  }
}

// Register this instance so `hj` can find it again — by name (`hj --name
// <foo>`) and, because the entry records our cwd, by directory: plain `hj`
// run anywhere inside this project routes here with no flags. We register the
// public HTTP port (the one agents target) — HTTPS is just a transport choice
// for the same logical server.
//
// The desktop app is deliberately excluded from *auto* registration. It owns
// the zero-config default port and is launched from wherever Electron happened
// to start, so its cwd says nothing about which project it serves; letting it
// win a cwd match would reintroduce the cross-project misrouting this exists to
// prevent. An explicit --name on a desktop server is still honored.
//
// Only ever register a port we are actually listening on over HTTP. Under
// `--https` the HTTP listener never binds, but PORT keeps its 8700 default — so
// registering it would publish a *phantom* entry claiming this project lives on
// 8700. Every plain `hj` under this directory would then cwd-match to 8700 and
// either fail, or (worse) silently drive the desktop app's browser, which is the
// exact misroute this release exists to eliminate. hj speaks HTTP only, so an
// https-only server is not reachable by it at all; publishing an entry for it
// would be a lie either way.
// A PRIVATE instance never registers in the shared registry — that is the isolation: interactive
// `hj` and cwd-routing must not be able to discover or adopt it. The caller drives it by the port
// it reported (HALTIJA_PRIVATE_READY / HALTIJA_PORT_FILE), not via the registry.
const CAN_BE_REGISTERED = USE_HTTP && !IS_PRIVATE
// The desktop app's PUBLIC server registers under a reserved name `desktop` so it's discoverable
// (`hj --name desktop`, `hj servers`) when it coexists with a normal server — but cwd-LESS (below),
// so it never wins cwd-routing (its launch directory says nothing about which project it serves).
// The INTERNAL chrome server (HALTIJA_DESKTOP_PUBLIC=0) and a reused external server are excluded.
const isPublicDesktopServer = isDesktopApp && process.env.HALTIJA_DESKTOP_PUBLIC === '1'
const REGISTRY_NAME = !CAN_BE_REGISTERED
  ? ''
  : (INSTANCE_NAME || (isDesktopApp ? (isPublicDesktopServer ? 'desktop' : '') : autoNameFor(PORT)))
if (!CAN_BE_REGISTERED && (INSTANCE_NAME || !isDesktopApp)) {
  // Name the reason that actually applied. `CAN_BE_REGISTERED` has TWO of them, and this line only
  // ever cited the HTTPS one — so a `--private --headless` run, which binds HTTP and is unregistered
  // purely because it is private, announced "HTTPS-only" a few lines below printing its HTTP URL.
  // A diagnostic that gives the wrong reason costs more than no diagnostic: it sends the reader
  // looking for a TLS problem that isn't there.
  console.log(
    IS_PRIVATE
      ? `${LOG_PREFIX} Private instance: not registering (isolation — drive it via the port reported above, not the registry)`
      : `${LOG_PREFIX} HTTPS-only: not registering an instance (hj speaks HTTP; cwd routing and --name need an HTTP port)`,
  )
}
if (REGISTRY_NAME) {
  try {
    // A cwd-less entry is skipped by cwd-routing (`resolveByCwd` requires `e.cwd`), so `desktop` is
    // nameable without hijacking projects.
    const reservedDesktop = REGISTRY_NAME === 'desktop' && !INSTANCE_NAME && isPublicDesktopServer
    registerNamedInstance(REGISTRY_NAME, PORT, { auto: !INSTANCE_NAME, ...(reservedDesktop ? { cwd: '' } : {}) })
    const cleanup = () => {
      try { unregisterNamedInstance(REGISTRY_NAME) } catch {}
    }
    process.on('SIGINT', () => { cleanup(); process.exit(130) })
    process.on('SIGTERM', () => { cleanup(); process.exit(143) })
    process.on('exit', cleanup)
  } catch (err) {
    console.error(`${LOG_PREFIX} Failed to register instance "${REGISTRY_NAME}":`, err instanceof Error ? err.message : err)
  }
}

// Auto-install hj CLI to ~/.local/bin (no sudo needed)
// For compiled binary (DMG), copies bundled binary
// For source install (bunx), creates symlink to source
//
// `hj` is a single global binary on the user's PATH, but every haltija server
// carries its own copy — so a server that overwrites it is deciding which `hj`
// *every project on the machine* runs. Three rules keep that from turning into a
// last-server-to-boot-wins race (which is exactly how a stale `bunx haltija@beta`
// ends up owning the `hj` of an unrelated, up-to-date project):
//
//   1. Never touch a symlink. A symlink is a deliberate install — typically a
//      developer pointing hj at their own build — and clobbering it silently
//      reverts their tooling under them.
//   2. Only bootstrap or repair. Write hj when nothing is there, or when what IS
//      there is strictly older. Never otherwise — a byte difference is not a reason
//      to touch a shared binary; being out of date is.
//   3. ASK THE BINARY what it is (`hj --version`). Never cache that in a side file:
//      a pre-1.4.0 server clobbers the BINARY and cannot know a record exists, so the
//      record goes stale claiming a repair already happened — and permanently blocks
//      the repair. Two sources of truth that cannot be kept in sync is worse than one.
;(async () => {
  // HALTIJA_NO_INSTALL=1 opts out. Every test-spawned server runs this IIFE, and
  // it writes to the developer's real ~/.local/bin — running the test suite must
  // not rewrite the `hj` on their PATH.
  if (process.env.HALTIJA_NO_INSTALL === '1') return

  const localBin = join(homedir(), '.local', 'bin')
  const hjTarget = join(localBin, 'hj')
  const isCompiledBinary = __dirname.startsWith('/$bunfs/') || __dirname.startsWith('/snapshot/')

  /** True if `p` is a symlink — dangling or not (lstat does not follow). */
  const isSymlink = (p: string): boolean => {
    try { return lstatSync(p).isSymbolicLink() } catch { return false }
  }


  /**
   * What version of `hj` is currently on the user's PATH?
   *
   * **Ask the binary. Never cache this.**
   *
   * There used to be a `~/.haltija/hj-install.json` record consulted first, and it was
   * a bug of exactly the kind this release is about. The record and the binary are two
   * sources of truth that cannot be kept in sync: a pre-1.4.0 server clobbers the
   * *binary* and has no idea the *record* exists. So the record would still say "1.4.0
   * is installed" while the actual `hj` on the PATH was the stale copy — and we would
   * read the record, conclude there was nothing to repair, and skip the repair
   * **forever**. It permanently defeated the one job this feature has. (Reproduced:
   * install 1.4.0 → overwrite the binary with a 1.3.x copy → the next server does
   * nothing.)
   *
   * `hj --version` exists as of 1.4.0, so the artifact can simply be asked. A copy that
   * cannot answer is a pre-1.4.0 one — which is precisely the stale artifact we want to
   * replace, so "no answer" is not ambiguity, it's a result.
   *
   * The strict `^\d+\.\d+\.\d+` match matters: a pre-1.4.0 hj does NOT reject
   * `--version`, it treats it as a subcommand and prints JSON from the /version endpoint.
   * Anything that isn't a bare version string is therefore "not a 1.4.0+ hj" — and the
   * unparseable direction is the safe one (we install), so a surprise here can only cost
   * us a redundant write, never a skipped repair.
   */
  const installedVersion = (): string | null => {
    try {
      const out = execSync(`${JSON.stringify(hjTarget)} --version 2>/dev/null`, {
        encoding: 'utf-8',
        timeout: 5000,
      }).trim()
      return /^\d+\.\d+\.\d+/.test(out) ? out : null
    } catch {
      return null
    }
  }

  try {
    // Create ~/.local/bin if needed
    if (!existsSync(localBin)) {
      mkdirSync(localBin, { recursive: true })
    }

    // The whole decision lives in src/hj-install.ts — a pure, tested decision table rather
    // than a hand-rolled closure. It was a closure, and it shipped two bugs in opposite
    // directions (it claimed a user's shim and disowned our own compiled binary), which is
    // exactly what an untestable policy buys you. Its siblings — legacy-servers.ts,
    // port-pid.ts — were extracted and tested; this one now is too.
    const symlinked = isSymlink(hjTarget)
    const present = existsSync(hjTarget)

    // Identity comes from the BYTES, before anything is executed. `installedVersion()` runs
    // the file, and running a stranger's script is not an option.
    let identity: HjIdentity | undefined
    if (present && !symlinked) {
      // Bounded reads: our compiled hj is a 60MB Bun runtime with ~66KB of haltija appended,
      // so slurping it whole would cost a 121MB read + RSS spike on every desktop launch
      // (two servers). Read a head window and, for big files, an 8MB tail — the marker lives
      // in the last ~1%.
      let fd: number | undefined
      try {
        const size = statSync(hjTarget).size
        fd = openSync(hjTarget, 'r')
        identity = identifyHjBounded(size, (offset, length) => {
          const buf = Buffer.alloc(length)
          const n = readSync(fd!, buf, 0, length, offset)
          return buf.subarray(0, n)
        })
      } catch {
        identity = 'foreign' // unreadable → not ours → hands off
      } finally {
        if (fd !== undefined) { try { closeSync(fd) } catch {} }
      }
    }

    const plan = planHjInstall(
      {
        exists: present,
        isSymlink: symlinked,
        symlinkResolves: symlinked ? present : undefined,
        identity,
        // Only ask a file for its version once we know it's ours.
        reportedVersion: identity && identity !== 'foreign' ? installedVersion() : undefined,
      },
      VERSION,
      isOlderThan,
    )

    if (plan.action === 'leave') return

    if (plan.action === 'decline') {
      recordMachineAction({
        kind: 'declined',
        detail: `${hjTarget}: ${plan.reason}. Haltija's own hj is not installed. Set HALTIJA_NO_INSTALL=1 to silence this.`,
      })
      return
    }

    if (plan.action === 'repair') {
      console.log(`  [hj] ${plan.reason}`)
    }

    if (isCompiledBinary) {
      // DMG distribution: install a ~400-byte SHIM, not a 60 MB binary.
      //
      // We used to ship `hj-<arch>`, produced by `bun build --compile`, which statically
      // links the ENTIRE Bun runtime and appends the payload — 60 MB of runtime to deliver
      // 66 KB of haltija, twice (two arches). But the app already bundles a Node runtime:
      // Electron, which runs as node under ELECTRON_RUN_AS_NODE=1. So the installed `hj`
      // just execs the 66 KB `hj.mjs` we ship in Resources, with the runtime already sitting
      // on disk a few directories away.
      //
      // (That 60 MB layout also caused a real bug: `bun build --compile` appends the payload,
      // so the ownership marker lived at byte 62,735,161 — past every head window — and the
      // installer disowned its own binary. Deleting the artifact deletes the bug class.)
      const resourcesDir = dirname(process.execPath)   // …/Contents/Resources
      const hjScript = join(resourcesDir, 'hj.mjs')
      const macosDir = join(dirname(resourcesDir), 'MacOS')

      if (!existsSync(hjScript)) {
        console.log(`  [hj] Bundled CLI not found: ${hjScript}`)
        return
      }

      // The Electron executable is the app's only binary in Contents/MacOS.
      let runtime = ''
      try {
        for (const f of readdirSync(macosDir)) {
          const candidate = join(macosDir, f)
          if (statSync(candidate).isFile()) { runtime = candidate; break }
        }
      } catch {}

      if (!runtime) {
        console.log(`  [hj] Could not locate the app's Node runtime under ${macosDir} — not installing hj`)
        return
      }

      // The marker makes this shim identifiable as ours (see src/hj-install.ts), and the
      // guard means a moved/deleted app produces an actionable message rather than a
      // confusing exec failure.
      const shim = [
        '#!/bin/sh',
        `# ${HJ_MARKER} v${VERSION}`,
        '# Installed by Haltija.app. Runs the hj CLI on the Node runtime Electron already',
        '# bundles, rather than shipping a second 60MB copy of a runtime.',
        `RUNTIME=${JSON.stringify(runtime)}`,
        `SCRIPT=${JSON.stringify(hjScript)}`,
        'if [ ! -x "$RUNTIME" ] || [ ! -f "$SCRIPT" ]; then',
        '  echo "hj: Haltija.app is not where it was when hj was installed." >&2',
        '  echo "hj: expected $RUNTIME" >&2',
        '  echo "hj: Launch Haltija once to reinstall hj, or reinstall the app." >&2',
        '  exit 127',
        'fi',
        'ELECTRON_RUN_AS_NODE=1 exec "$RUNTIME" "$SCRIPT" "$@"',
        '',
      ].join('\n')

      if (existsSync(hjTarget)) unlinkSync(hjTarget)
      writeFileSync(hjTarget, shim)
      chmodSync(hjTarget, 0o755)
      recordMachineAction({
        kind: 'hj-install',
        detail: `installed the shared hj CLI ${VERSION} at ${hjTarget} (set HALTIJA_NO_INSTALL=1 to disable)`,
      })
    } else {
      // Running from the package (dist/server.js) or a source checkout (src/server.ts via
      // bin/server.ts). Install ONLY the self-contained bundle, by copy.
      //
      // There used to be a fallback: with no bundle beside us, SYMLINK ~/.local/bin/hj to this
      // checkout's bin/hj.mjs. Rule 1 above says a symlinked hj is a deliberate developer choice
      // and is never touched again, so the server's own fallback manufactured something rule 1 then
      // protected forever: one `bun run bin/server.ts` in a checkout with an older hj installed
      // pinned the machine's hj to that checkout permanently, exempt from every later repair. The
      // 1.13.0-beta.1 review did exactly that to a real machine. A server may bootstrap or repair
      // with a copy; only a person makes a symlink.
      const candidates = [join(__dirname, 'hj.js'), join(__dirname, '..', 'dist', 'hj.js')]
      const source = candidates.find((p) => existsSync(p))
      if (!source) {
        console.error(`  [hj] Not installing hj: no built bundle at ${candidates.join(' or ')} (run \`bun run build\`).`)
        return
      }
      const built = bundleVersion(readFileSync(source, 'utf8').slice(0, 300))
      if (built !== VERSION) {
        console.error(`  [hj] Not installing hj: ${source} is ${built ?? 'unversioned'}, this server is ${VERSION} (run \`bun run build\`).`)
        return
      }
      if (existsSync(hjTarget)) {
        unlinkSync(hjTarget)
      }
      copyFileSync(source, hjTarget)
      chmodSync(hjTarget, 0o755)
      recordMachineAction({ kind: 'hj-install', detail: `installed the shared hj CLI ${VERSION} at ${hjTarget} (set HALTIJA_NO_INSTALL=1 to disable)` })
    }
    
    // Ensure ~/.local/bin is in PATH for this process and its children
    const pathDirs = (process.env.PATH || '').split(':')
    if (!pathDirs.includes(localBin)) {
      process.env.PATH = `${localBin}:${process.env.PATH}`
      console.log(`  [hj] Added ~/.local/bin to PATH for this session`)
    }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err)
    console.log(`  [hj] Auto-install skipped: ${msg}`)
  }
})()

/**
 * Machine-control channel (#40): serve /terminal/* and /files/* to our spawning parent over stdio.
 *
 * Reuses `handleRest`, so there is ONE router and one set of handlers; the transports differ only
 * in who may reach a route, never in what a route does. Started only when the parent asked.
 */
async function startMachineChannel(): Promise<void> {
  if (!machineChannelEnabled(process.env)) return
  console.log(`${LOG_PREFIX} machine control on stdio (no port, no origin — see issue #40)`)
  let buffered = ''
  try {
    // getReader() rather than `for await`: the ReadableStream type does not declare an async
    // iterator, and the build type-checks.
    const reader = Bun.stdin.stream().getReader()
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      buffered += Buffer.from(value).toString('utf-8')
      const { lines, rest } = splitLines(buffered)
      buffered = rest
      for (const line of lines) {
        const req = parseRequestLine(line)
        if (!req) continue // log noise and other prefixed messages are expected here
        // Each request is handled independently and concurrently; one slow `/files/tree` must not
        // stall the terminal's next keystroke.
        void (async () => {
          try {
            const init: RequestInit = { method: req.method, headers: req.headers }
            if (req.bodyB64 !== undefined && req.method !== 'GET' && req.method !== 'HEAD') {
              init.body = Buffer.from(req.bodyB64, 'base64')
            }
            // The host is a placeholder: nothing listens on it, and handleRest only reads pathname
            // and search. It exists because Request requires an absolute URL.
            const res = await handleRest(new Request(`http://machine.local${req.path}`, init), true)
            const bytes = Buffer.from(await res.arrayBuffer())
            process.stdout.write(
              formatResponse({
                id: req.id,
                status: res.status,
                headers: Object.fromEntries(res.headers.entries()),
                bodyB64: bytes.toString('base64'),
              }),
            )
          } catch (err: any) {
            // Always answer. A caller waiting on an id that never comes back hangs forever, which
            // presents as a frozen tab rather than an error anyone can act on.
            process.stdout.write(
              formatResponse({
                id: req.id,
                status: 500,
                headers: { 'content-type': 'application/json' },
                bodyB64: Buffer.from(
                  JSON.stringify({ success: false, error: String(err?.message || err) }),
                ).toString('base64'),
              }),
            )
          }
        })()
      }
    }
  } catch (err: any) {
    console.warn(`${LOG_PREFIX} machine channel closed: ${String(err?.message || err)}`)
  }
}
void startMachineChannel()

console.log(`
================================================================================
  ${PRODUCT_NAME} v${VERSION} - Browser Control for AI Agents
================================================================================
`)

if (httpUrl) {
  console.log(`  HTTP:      ${httpUrl}`)
}
if (httpsUrl) {
  console.log(`  HTTPS:     ${httpsUrl}`)
}
if (INSTANCE_NAME) {
  console.log(`  NAME:      ${INSTANCE_NAME}   (use HALTIJA_NAME=${INSTANCE_NAME} hj <cmd>)`)
}
// Whether a token is in force, said where it can be checked: a mistyped `--token` used to start an
// open server with nothing on screen to tell it from a protected one (1.13.0 review).
console.log(
  REQUIRED_TOKEN
    ? `  AUTH:      token required (X-Haltija-Token / ?token=), from any machine`
    : `  AUTH:      none; this machine only (other machines are refused without --token)`,
)

// /llms.txt serves the loader pointed at this server's own ports (embedDocsForServer, #4145). This
// hint used to point at /docs, which has no loader. A project server also gets the direct URL.
function httpsLoaderHint(): string {
  if (!httpsServer) return ''
  if (HTTPS_PORT === DEFAULT_HTTPS_PORT) {
    return `              On https pages use the loader in /llms.txt ("Embed in your app"): Safari
              blocks http://localhost from https, so they need the HTTPS transport.`
  }
  const pin = HTTPS_PORT_EXPLICIT !== null ? '' : ` This HTTPS port is ephemeral;
              pass --https-port <a free port> for a stable one.`
  return `              On https pages load https://localhost:${HTTPS_PORT}/component.js?autoInject=true&serverUrl=wss://localhost:${HTTPS_PORT}/ws/browser
              or use the loader in /llms.txt, which names this server's ports.${pin}`
}

console.log(`
  To connect: Visit the server URL and drag the bookmarklet to your toolbar.
              The bookmarklet auto-detects HTTP/HTTPS based on the target page.

  DEV MODE:   Paste this one-liner in your code (auto-disabled in production):

              /^localhost$|^127\\./.test(location.hostname)&&import('${primaryUrl}/dev.js')

${httpsLoaderHint()}

  AI AGENTS:  curl ${primaryUrl}/docs

================================================================================
`)

if (USE_HTTPS && !httpUrl) {
  console.log(`  Note: First visit ${httpsUrl} in your browser to accept the certificate.\n`)
}

if (MODE === 'both') {
  if (httpsServer) {
    console.log(`  Mode: both - Use HTTP (${PORT}) for HTTP sites, HTTPS (${HTTPS_PORT}) for HTTPS sites.\n`)
  } else {
    console.log(`  Mode: both - ⚠️  HTTP (${PORT}) is up but HTTPS is DOWN (see the warning above).`)
    console.log(`              Pages served over https will not connect until HTTPS binds.\n`)
  }
}

/**
 * What a caller gets for a running listener: a STRUCTURAL type, deliberately not Bun's.
 *
 * `haltija/server` runs only under Bun, but its `.d.ts` is read by any TypeScript consumer of the
 * package, and exporting `ReturnType<typeof Bun.serve>` made those types fail to compile without
 * `@types/bun` ("Cannot find name 'Bun'") — found by the publish workflow's consumer smoke test,
 * which typechecks the packed tarball with skipLibCheck off. Nothing in this repo uses these
 * exports as values (everything imports `dist/server.js` for its side effect), so the public
 * surface is the part a caller can reasonably want: where it is, and how to stop it.
 */
export interface ListeningServer {
  readonly port: number | undefined
  readonly hostname: string | undefined
  readonly url: URL
  stop(closeActiveConnections?: boolean): Promise<void> | void
}

// Export the primary server: HTTP when it is up, for the same reason as `primaryUrl` above.
const server: ListeningServer = (httpServer || httpsServer)!
const publicHttpServer: ListeningServer | null = httpServer
const publicHttpsServer: ListeningServer | null = httpsServer
export {
  server,
  publicHttpServer as httpServer,
  publicHttpsServer as httpsServer,
  PORT,
  HTTPS_PORT,
  USE_HTTP,
  USE_HTTPS,
}
