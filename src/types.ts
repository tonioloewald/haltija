/**
 * Haltija - Browser Control for AI Agents
 * https://github.com/anthropics/claude-code
 * 
 * Copyright 2025 Tonio Loewald
 * SPDX-License-Identifier: Apache-2.0
 * 
 * Dev Channel Types
 * 
 * Pub/sub message types for communication between:
 * - Browser page (tosijs-dev component)
 * - Local server (WebSocket hub)
 * - Agent/CLI (REST or WebSocket client)
 */

export interface DevMessage {
  id: string
  channel: string  // e.g. 'dom', 'console', 'build', 'test', 'events'
  action: string   // e.g. 'query', 'log', 'error', 'complete', 'click'
  payload: any
  timestamp: number
  source: 'browser' | 'server' | 'agent'
}

export interface DevResponse {
  id: string       // Matches request id
  success: boolean
  data?: any
  error?: string
  timestamp: number
  /**
   * How long ago the answering tab last painted a frame, in milliseconds, measured by the widget
   * at the instant it answered.
   *
   * `active` (from `visibilityState`) answers "is this tab selected", which is NOT the same as
   * "is this tab being composited" — they diverge for an occluded window, an offscreen window and
   * a sleeping display. A tab in that state reports itself perfectly visible while painting
   * nothing, so anything rAF-driven never runs and a missing element stops being evidence of
   * anything (issue #28 — an agent reproduced four phantom "routes not mounting" bugs that way).
   *
   * This is the measured signal for that case. It rides on the response rather than on a periodic
   * report because the useful question is "was the tab awake for THIS command", and because a
   * value computed and sent by the same clock needs no skew correction. Absent when the widget is
   * older than 1.12.7 or the answer did not come from a browser tab.
   */
  paintAgeMs?: number
  /**
   * Set when the result is real but may be MISLEADING — currently: it came from a tab that
   * reported itself hidden, where rAF/timers are throttled so rAF-driven content may never have
   * mounted. The command succeeded; the number may still be wrong. See src/tab-liveness.ts.
   */
  warning?: string
  /**
   * True when `warning` describes a condition already reported within the recent cooldown. The
   * condition still holds — this only says "you've been told". Clients suppress the repeat for
   * humans; strict/CI consumers must fail on `warning` regardless of this flag.
   */
  warningRepeated?: boolean
}

// ============================================
// DOM Queries
// ============================================

export interface DomQueryRequest {
  selector?: string       // CSS/text selector (omit when using ref)
  ref?: string            // Ref ID from /tree output (alternative to selector)
  all?: boolean           // querySelectorAll vs querySelector
  properties?: string[]   // Which properties to return (default: basic set)
}

export interface DomElement {
  tagName: string
  id: string
  className: string
  textContent: string
  innerText: string
  outerHTML: string
  attributes: Record<string, string>
  rect?: DOMRect
  computedStyle?: Record<string, string>
}

// ============================================
// Element Inspector (detailed view)
// ============================================

export interface ElementInspection {
  // Identity
  selector: string
  tagName: string
  id?: string
  classList: string[]
  
  // Geometry
  box: {
    x: number
    y: number
    width: number
    height: number
    visible: boolean        // Is it in viewport?
    display: string         // computed display value
    visibility: string      // computed visibility
    opacity: number         // computed opacity
  }
  
  // Offset hierarchy (for understanding positioning)
  offsets: {
    offsetTop: number
    offsetLeft: number
    offsetWidth: number
    offsetHeight: number
    offsetParent: string | null  // selector of offsetParent
    scrollTop: number
    scrollLeft: number
    scrollWidth: number
    scrollHeight: number
  }
  
  // Content
  text: {
    innerText: string       // Truncated to 500 chars
    textContent: string     // Truncated to 500 chars
    value?: string          // For inputs
    placeholder?: string
    innerHTML: string       // Truncated to 1000 chars
  }
  
  // Attributes (all of them)
  attributes: Record<string, string>
  
  // Data attributes (convenience)
  dataset: Record<string, string>
  
  // Key properties for common element types
  properties: {
    // State
    hidden?: boolean
    disabled?: boolean
    checked?: boolean
    selected?: boolean
    open?: boolean          // for details/dialog
    
    // Form elements
    type?: string
    name?: string
    required?: boolean
    readOnly?: boolean
    
    // Links
    href?: string
    target?: string
    
    // Media
    src?: string
    alt?: string
    
    // ARIA
    role?: string
    ariaLabel?: string
    ariaExpanded?: boolean
    ariaHidden?: boolean
    ariaDisabled?: boolean
    ariaSelected?: boolean
    ariaCurrent?: string

    // Editing
    isContentEditable?: boolean
    contentEditable?: string  // 'true', 'false', or 'inherit'

    // Custom element
    isCustomElement: boolean
    shadowRoot: boolean
  }
  
  // Hierarchy
  hierarchy: {
    parent: string | null    // Selector
    children: number         // Count
    childTags: string[]      // Unique tag names of children
    previousSibling?: string // Tag name
    nextSibling?: string     // Tag name
    depth: number            // How deep in DOM tree
  }
  
  // Computed styles (only the useful ones)
  styles: {
    display: string
    position: string
    visibility: string
    opacity: string
    overflow: string
    zIndex: string
    pointerEvents: string
    cursor: string
    color: string
    backgroundColor: string
    fontSize: string
    fontWeight: string
  }
  
  // All computed styles (only present if fullStyles=true)
  allStyles?: Record<string, string>
  
  // Matched CSS rules (only present if matchedRules=true)
  // Sorted by specificity (lowest first), so later rules override earlier
  matchedRules?: Array<{
    selector: string
    source: string  // stylesheet href, 'inline', or '<style>'
    specificity: [number, number, number]  // [id, class, element]
    properties: Record<string, string>
  }>
}

// ============================================
// Event Watching & Recording
// ============================================

export interface EventWatchRequest {
  selector?: string       // Watch events on specific elements (default: document)
  events: string[]        // Event types to watch: ['click', 'input', 'keydown', etc.]
  capture?: boolean       // Use capture phase
  passive?: boolean       // Passive listener
}

export interface RecordedEvent {
  type: string            // 'click', 'input', 'keydown', etc.
  timestamp: number
  target: {
    selector: string      // CSS selector path to element
    tagName: string
    id?: string
    className?: string
    textContent?: string  // Truncated
    value?: string        // For inputs
  }
  // Event-specific data
  position?: { x: number, y: number, clientX: number, clientY: number }
  key?: string            // For keyboard events
  code?: string
  modifiers?: { alt: boolean, ctrl: boolean, meta: boolean, shift: boolean }
  value?: string          // For input/change events
  detail?: any            // Custom event detail
}

// ============================================
// Synthetic Events (Replay/Testing)
// ============================================

export interface SyntheticEventRequest {
  selector: string        // Target element
  event: string           // Event type
  options?: {
    // Mouse events
    clientX?: number
    clientY?: number
    button?: number
    bubbles?: boolean
    cancelable?: boolean
    // Keyboard events
    key?: string
    code?: string
    altKey?: boolean
    ctrlKey?: boolean
    metaKey?: boolean
    shiftKey?: boolean
    // Input events
    value?: string
    inputType?: string
    // Custom
    detail?: any
  }
}

export interface ActionSequence {
  name: string
  description?: string
  steps: SyntheticEventRequest[]
  delays?: number[]       // Delay before each step (ms)
}

// ============================================
// Semantic Events (Phase 6: Smart Event Streams)
// ============================================

/**
 * Event categories for subscription filtering.
 * Agents subscribe to what they need, ignore the rest.
 */
export type SemanticEventCategory = 
  | 'interaction'   // clicks, submits, form changes
  | 'navigation'    // page loads, hash changes, history
  | 'input'         // aggregated typing (not individual keystrokes)
  | 'hover'         // boundary crossings + dwell, not mousemove spam
  | 'scroll'        // meaningful stops, not every pixel
  | 'mutation'      // DOM changes with payloads
  | 'console'       // errors always, logs optional
  | 'focus'         // focus/blur on interactive elements
  | 'recording'     // user started/stopped recording a test

/**
 * Filter presets for common use cases.
 */
export type SemanticEventPreset = 
  | 'minimal'       // clicks, submits, navigation only
  | 'interactive'   // + hovers on buttons/links, form changes
  | 'detailed'      // + all element boundary crossings
  | 'debug'         // everything (rarely needed)

/**
 * A semantic event - aggregated, meaningful, with payload.
 * The "textual glance" applied to time.
 */
export interface SemanticEvent {
  /** Event type in format category:action */
  type: string
  /** When this event occurred (or completed, for aggregated events) */
  timestamp: number
  /** Category for filtering */
  category: SemanticEventCategory
  /** Target element info (when applicable) */
  target?: {
    selector: string
    tag: string
    id?: string
    text?: string         // Truncated innerText
    role?: string         // ARIA role
    label?: string        // aria-label or associated label
    /** Fallback selector (more robust, often text-based) for test recording */
    fallbackSelector?: string
    /** Selector confidence: 'high' = test-id/stable-id, 'medium' = aria/text, 'low' = structural */
    selectorConfidence?: 'high' | 'medium' | 'low'
    /** Whether the primary selector is known to be fragile */
    selectorFragile?: boolean
  }
  /** Event-specific payload - always included, never requires re-query */
  payload: Record<string, any>
}

// Specific semantic event types

export interface TypedEvent extends SemanticEvent {
  type: 'input:typed'
  payload: {
    text: string          // The aggregated text that was typed
    field: string         // Selector of the input
    fieldType?: string    // input type (text, email, password, etc.)
    duration: number      // How long the typing took
    finalValue: string    // Current value of the field
  }
}

export interface ClickedEvent extends SemanticEvent {
  type: 'interaction:click'
  payload: {
    text?: string         // Button/link text
    href?: string         // For links
    disabled?: boolean    // Was it disabled?
    position: { x: number, y: number }
  }
}

export interface SubmittedEvent extends SemanticEvent {
  type: 'interaction:submit'
  payload: {
    formId?: string
    formAction?: string
    fieldCount: number
    method?: string
  }
}

export interface NavigatedEvent extends SemanticEvent {
  type: 'navigation:navigate'
  payload: {
    from: string
    to: string
    trigger: 'click' | 'submit' | 'script' | 'popstate' | 'initial'
  }
}

export interface ScrolledEvent extends SemanticEvent {
  type: 'scroll:stop'
  payload: {
    to: string            // Selector of element scrolled to (or "top"/"bottom")
    direction: 'up' | 'down'
    distance: number      // Pixels scrolled
    duration: number      // How long the scroll took
  }
}

export interface HoveredEvent extends SemanticEvent {
  type: 'hover:dwell'
  payload: {
    duration: number      // How long they hovered
    element: string       // What they hovered on
    interactive: boolean  // Is it a button/link/input?
  }
}

export interface EnteredEvent extends SemanticEvent {
  type: 'hover:enter'
  payload: {
    from?: string         // Element they came from
  }
}

export interface LeftEvent extends SemanticEvent {
  type: 'hover:leave'
  payload: {
    to?: string           // Element they went to
    dwellTime: number     // How long they were on this element
  }
}

export interface MutatedEvent extends SemanticEvent {
  type: 'mutation:change'
  payload: {
    changeType: 'added' | 'removed' | 'text' | 'attribute'
    element: string       // Selector
    text?: string         // New text content (for text changes)
    attribute?: string    // Which attribute changed
    oldValue?: string     // Previous value
    newValue?: string     // New value
  }
}

export interface FocusedEvent extends SemanticEvent {
  type: 'focus:in' | 'focus:out'
  payload: {
    fieldType?: string
    hasValue: boolean
    required?: boolean
  }
}

export interface ConsoleEvent extends SemanticEvent {
  type: 'console:error' | 'console:warn' | 'console:log'
  payload: {
    message: string
    stack?: string
    count: number         // If same message repeated
  }
}

/**
 * Subscription request for semantic events.
 */
export interface SemanticEventSubscription {
  /** Use a preset, or specify categories */
  preset?: SemanticEventPreset
  /** Specific categories to subscribe to (overrides preset) */
  categories?: SemanticEventCategory[]
  /** Only events on elements matching this selector */
  selector?: string
  /** Debounce threshold for typing aggregation (ms, default: 500) */
  typingDebounce?: number
  /** Dwell threshold for hover events (ms, default: 300) */
  dwellThreshold?: number
  /** Scroll stop threshold (ms, default: 150) */
  scrollDebounce?: number
}

/**
 * The hindsight buffer - recent events with full payloads.
 * Agent can ask "what just happened?" and get context.
 */
export interface HindsightBuffer {
  /** Events in chronological order */
  events: SemanticEvent[]
  /** When the buffer started (oldest event) */
  since: number
  /** Maximum events retained */
  maxSize: number
}

// ============================================
// Console Capture
// ============================================

export interface ConsoleEntry {
  level: 'log' | 'info' | 'warn' | 'error' | 'debug'
  args: any[]
  timestamp: number
  stack?: string
}

// ============================================
// Build Events
// ============================================

export interface BuildEvent {
  type: 'start' | 'complete' | 'error' | 'warning'
  file?: string
  line?: number
  column?: number
  message?: string
  duration?: number
}

// ============================================
// Test Events
// ============================================

export interface TestEvent {
  type: 'suite-start' | 'suite-end' | 'test-pass' | 'test-fail' | 'test-skip'
  name: string
  file?: string
  duration?: number
  error?: string
}

// ============================================
// Recording Sessions
// ============================================

export interface RecordingSession {
  id: string
  name: string
  startTime: number
  endTime?: number
  events: RecordedEvent[]
  consoleEntries: ConsoleEntry[]
  snapshots?: DomSnapshot[]  // Periodic DOM snapshots
}

export interface DomSnapshot {
  timestamp: number
  html: string              // document.documentElement.outerHTML (could be large)
  url: string
  title: string
}

// ============================================
// Page Snapshots (for test failure debugging)
// ============================================

/**
 * A lightweight snapshot of page state at a point in time.
 * Designed for "time travel" debugging of test failures.
 */
export interface PageSnapshot {
  /** Unique snapshot ID */
  id: string
  /** When the snapshot was taken */
  timestamp: number
  /** Current URL */
  url: string
  /** Page title */
  title: string
  /** DOM tree (compact representation) */
  tree: DomTreeNode
  /** Console logs captured up to this point */
  console: ConsoleEntry[]
  /** Viewport dimensions */
  viewport: { width: number; height: number }
  /** Optional: what triggered this snapshot */
  trigger?: 'manual' | 'test-failure' | 'assertion-failure' | 'error'
  /** Optional: associated test/step info */
  context?: {
    testName?: string
    stepIndex?: number
    stepDescription?: string
    error?: string
  }
}

// ============================================
// Test Format (JSON)
// ============================================

/**
 * A test file that can be saved, loaded, and replayed.
 * Pure JSON format - no code, just data that maps to atomic actions.
 * Designed for both human recording and AI generation.
 */
export interface DevChannelTest {
  /** Schema version for forward compatibility */
  version: 1
  /** Test metadata */
  name: string
  description?: string
  /** URL the test was recorded on (or should run on) */
  url: string
  /** When the test was created */
  createdAt: number
  /** Who created this test */
  createdBy?: 'human' | 'ai'
  /** Tags for categorization (e.g., ["auth", "critical-path", "smoke"]) */
  tags?: string[]
  /** Steps to execute */
  steps: TestStep[]
}

/**
 * A single step in a test.
 */
export type TestStep =
  | NavigateStep
  | ClickStep
  | TypeStep
  | CheckStep
  | KeyStep
  | SelectStep
  | ClipboardStep
  | WaitStep
  | AssertStep
  | EvalStep
  | VerifyStep
  | TabsOpenStep
  | TabsCloseStep
  | TabsFocusStep
  | DragStep

interface BaseStep {
  /** Human-readable description of what this step does (the "what") */
  description?: string
  /** Why this step matters - enables meaningful failure messages (the "why") */
  purpose?: string
  /** Delay in ms before executing this step (default: 0) */
  delay?: number
  /** Per-step timeout in ms (overrides global timeout, useful for slow cross-origin navigations) */
  timeout?: number
  /** Reference to the plan that generated this step (e.g., "checkout-flow/plan.md#guest-checkout") */
  planRef?: string
}

/**
 * Extended step interface with fallback selector support.
 * Used for steps that target elements (click, type, check, wait, assert).
 */
interface StepWithSelector {
  /** Primary selector for the target element */
  selector: string
  /** Fallback selector to use if primary fails (more robust, often text-based) */
  fallbackSelector?: string
  /** Selector confidence: 'high' = test-id/stable-id, 'medium' = aria/text, 'low' = structural */
  selectorConfidence?: 'high' | 'medium' | 'low'
  /** Whether the primary selector is known to be fragile (uses dynamic IDs/classes) */
  selectorFragile?: boolean
}

export interface NavigateStep extends BaseStep {
  action: 'navigate'
  url: string
}

export interface ClickStep extends BaseStep, StepWithSelector {
  action: 'click'
  /** Optional: specific position within element */
  position?: { x: number, y: number }
}

export interface TypeStep extends BaseStep, StepWithSelector {
  action: 'type'
  text: string
  /** Clear existing value first (default: true) */
  clear?: boolean
  /** Use paste simulation instead of per-character typing (default: false) */
  paste?: boolean
  /** Enable human-like typing delays (default: true, ignored when paste: true) */
  humanlike?: boolean
  /** Min delay between keystrokes in ms (default: 30, ignored when paste: true) */
  minDelay?: number
  /** Max delay between keystrokes in ms (default: 80, ignored when paste: true) */
  maxDelay?: number
}

export interface CheckStep extends BaseStep, StepWithSelector {
  action: 'check'
  /** Expected value after check (e.g. "on") */
  value?: string
}

export interface KeyStep extends BaseStep {
  action: 'key'
  key: string
  /** Element to focus before dispatching the key (recorded for context); defaults to body */
  selector?: string
  modifiers?: { alt?: boolean, ctrl?: boolean, meta?: boolean, shift?: boolean }
}

/** Text-selection and clipboard steps generated by the recorder. */
export interface SelectStep extends BaseStep {
  /**
   * `select` is a DEPRECATED alias for `select-text`. It is kept so existing suites keep running,
   * and it is being freed: measured on agents, `select` unanimously reads as "choose an <option>",
   * which is a capability haltija does not have yet and which the word should eventually mean.
   */
  action: 'select-text' | 'select'
  selector: string
  /** The selected text (for description/verification) */
  text?: string
}

export interface ClipboardStep extends BaseStep {
  action: 'cut' | 'copy' | 'paste'
  selector: string
  /** The cut/copied/pasted text (for description/verification) */
  text?: string
}

export interface WaitStep extends BaseStep {
  action: 'wait'
  /** Wait for selector to appear */
  selector?: string
  /**
   * Alias for `selector` — the name `/wait` and the recorder use. Accepted because a step author
   * copying from the REST endpoint reasonably writes this, and it used to match nothing and make
   * the whole step a silent PASS (#30).
   */
  forElement?: string
  /** Wait for fixed duration (ms) */
  duration?: number
  /** Wait for URL to match */
  url?: string | RegExp
  /** Wait for a new window/tab to connect (use after tabs-open) */
  forWindow?: boolean
}

/**
 * Drag from an element's centre by a pixel delta.
 *
 * `hj drag` and `POST /drag` shipped long before this type allowed it as a STEP — which is exactly
 * why the runner had no case for it and a suite reported "Unsupported step action: drag" (#30).
 * Sliders, resize handles and drag-reorder lists are the interactions hardest to cover any other
 * way: a synthetic keydown on a slider thumb is not a faithful substitute, and hand-rolling
 * mousedown/mousemove/mouseup through an `eval` step re-implements what /drag already does.
 */
export interface DragStep extends BaseStep, StepWithSelector {
  action: 'drag'
  /** Horizontal distance in pixels */
  deltaX?: number
  /** Vertical distance in pixels */
  deltaY?: number
  /** Drag duration in ms (default 300); also sets how many mousemoves are interpolated */
  duration?: number
  /** Target window ID */
  window?: string
}

export interface AssertStep extends BaseStep {
  action: 'assert'
  /** What to assert */
  assertion: TestAssertion
}

export interface EvalStep extends BaseStep {
  action: 'eval'
  /** JavaScript code to execute */
  code: string
  /** Expected return value (optional) */
  expect?: any
}

/**
 * Verify step - async eval with retry/polling for backend state verification.
 * 
 * Unlike assert (which checks DOM state) or eval (which runs once), verify
 * polls an expression until it matches the expected value or times out.
 * 
 * Ideal for checking:
 * - Backend state via window.__test helpers (e.g., Firestore data)
 * - Async operations that take time to complete
 * - State that may not be immediately consistent
 * 
 * @example
 * ```json
 * {
 *   "action": "verify",
 *   "eval": "window.__test.getUser('uid123')",
 *   "expect": { "contains": { "role": "admin" } },
 *   "timeout": 5000,
 *   "description": "User role updated to admin"
 * }
 * ```
 */
export interface VerifyStep extends BaseStep {
  action: 'verify'
  /** JavaScript expression to evaluate. Can return a Promise. */
  eval: string
  /** 
   * Expected value or matching rule:
   * - Primitive: exact match (===)
   * - { equals: value }: explicit exact match
   * - { matches: "regex" }: regex match for strings
   * - { contains: value }: subset match for objects/arrays
   * - { truthy: true }: just needs to be truthy
   * - { falsy: true }: just needs to be falsy
   * - { gt: n } / { gte: n } / { lt: n } / { lte: n }: numeric comparisons
   */
  expect: VerifyExpectation
  /** How long to poll before giving up (ms, default: 5000) */
  timeout?: number
  /** How often to poll (ms, default: 100) */
  interval?: number
}

export interface TabsOpenStep extends BaseStep {
  action: 'tabs-open'
  /** URL to open in the new tab */
  url?: string
}

export interface TabsCloseStep extends BaseStep {
  action: 'tabs-close'
  /** Window ID of the tab to close */
  window: string
}

export interface TabsFocusStep extends BaseStep {
  action: 'tabs-focus'
  /** Window ID of the tab to focus */
  window: string
}

/**
 * Expectation types for verify step.
 */
export type VerifyExpectation =
  | any                                    // Primitive: exact match
  | { equals: any }                        // Explicit exact match
  | { matches: string }                    // Regex for strings
  | { contains: any }                      // Subset match for objects/arrays
  | { truthy: true }                       // Value is truthy
  | { falsy: true }                        // Value is falsy
  | { gt: number }                         // Greater than
  | { gte: number }                        // Greater than or equal
  | { lt: number }                         // Less than
  | { lte: number }                        // Less than or equal

/**
 * Assertions that can be made during a test.
 */
export type TestAssertion =
  | { type: 'exists', selector: string }
  | { type: 'not-exists', selector: string }
  | { type: 'text', selector: string, text: string, contains?: boolean }
  | { type: 'value', selector: string, value: string }
  | { type: 'visible', selector: string }
  | { type: 'hidden', selector: string }
  | { type: 'url', pattern: string }
  | { type: 'title', pattern: string }
  | { type: 'console-contains', text: string, level?: 'log' | 'warn' | 'error' }
  | { type: 'console-empty', level?: 'log' | 'warn' | 'error' }
  | { type: 'eval', code: string, expected: any }
  | { type: 'attribute', selector: string, name: string, value?: string }

/**
 * Result of running a test.
 */
export interface TestResult {
  test: DevChannelTest
  passed: boolean
  startTime: number
  endTime: number
  steps: StepResult[]
  error?: string
  /** Snapshot ID of final state (especially useful on failure) */
  snapshotId?: string
}

export interface StepResult {
  /**
   * Advisory note about the step itself — currently a deprecated action spelling.
   *
   * Separate from `error` on purpose: the step RAN and PASSED. Folding a deprecation into `error`
   * would fail suites that are merely old, and folding it into nothing would mean authors discover
   * the rename when the alias is deleted.
   */
  warning?: string

  /** Index of the step in the test */
  index: number
  /** The step that was executed */
  step: TestStep
  /** Whether the step passed */
  passed: boolean
  /** How long the step took (ms) */
  duration: number
  /** Error message if failed */
  error?: string
  /** Step description (copied from step for convenience) */
  description?: string
  /** Step purpose (copied from step for convenience) */
  purpose?: string
  /** Additional context about the failure (e.g., actual vs expected values) */
  context?: Record<string, any>
  /** Snapshot ID at point of failure (only present on failed steps) */
  snapshotId?: string
  /** True if the fallback selector was used instead of the primary */
  usedFallback?: boolean
  /** The actual selector that matched (primary or fallback) */
  matchedSelector?: string
}

// ============================================
// DOM Mutation Watching
// ============================================

/**
 * Mutation filter presets for common frameworks.
 * Each preset defines what to ignore and what to highlight.
 */
export type MutationFilterPreset = 
  | 'none'        // No filtering (raw mutations)
  | 'xinjs'       // xinjs: highlight -xin-event, -xin-data classes
  | 'b8rjs'       // b8r: highlight data-event, data-bind attributes  
  | 'tailwind'    // Ignore tailwind utility classes
  | 'react'       // Ignore React internals (__reactFiber, etc.)
  | 'minimal'     // Only show structural changes (add/remove elements)
  | 'smart'       // Auto-detect framework, apply sensible defaults

export interface MutationFilterRules {
  /** Class patterns to ignore (regex strings) */
  ignoreClasses?: string[]
  /** Attribute names to ignore */
  ignoreAttributes?: string[]
  /** Element selectors to completely ignore (e.g., 'script', 'style') */
  ignoreElements?: string[]
  /** Class patterns that are interesting (highlight these) */
  interestingClasses?: string[]
  /** Attribute patterns that are interesting (e.g., 'aria-', 'data-bind') */
  interestingAttributes?: string[]
  /** Only report mutations on elements matching these selectors */
  onlySelectors?: string[]
}

export interface MutationWatchRequest {
  /** CSS selector for subtree to observe (default: document.body) */
  root?: string
  /** Watch for child list changes */
  childList?: boolean
  /** Watch for attribute changes */
  attributes?: boolean
  /** Watch for text content changes */
  characterData?: boolean
  /** Watch entire subtree (default: true) */
  subtree?: boolean
  /** Debounce mutations (ms, default: 100) */
  debounce?: number
  /** Filter preset (default: 'smart') */
  preset?: MutationFilterPreset
  /** Custom filter rules (merged with preset) */
  filters?: MutationFilterRules
  /** Also watch mutations inside shadow DOM (default: false) */
  pierceShadow?: boolean
}

export interface MutationBatch {
  timestamp: number
  /** Number of mutations in this batch */
  count: number
  /** Summary of changes */
  summary: {
    added: number
    removed: number
    attributeChanges: number
    textChanges: number
  }
  /** Notable changes (elements added/removed that might be interesting) */
  notable: NotableMutation[]
  /** Number of mutations filtered out (if filtering is active) */
  ignored?: number
}

export interface NotableMutation {
  type: 'added' | 'removed' | 'attribute' | 'text'
  selector: string
  tagName: string
  id?: string
  className?: string
  /** For attribute changes */
  attribute?: string
  oldValue?: string
  newValue?: string
  /** For text changes */
  textContent?: string
}

// ============================================
// DOM Tree Inspector
// ============================================

/**
 * Request to build a DOM tree representation.
 * Designed for efficient, configurable snapshots of DOM subtrees.
 */
export interface DomTreeRequest {
  /** Root element selector */
  selector: string
  /** Maximum depth to traverse (default: -1 unlimited) */
  depth?: number
  /** Include text content of leaf nodes (default: true) */
  includeText?: boolean
  /** Include all attributes (default: false, includes only "interesting" ones) */
  allAttributes?: boolean
  /** Include computed styles (default: false) */
  includeStyles?: boolean
  /** Include box model info (default: false) */
  includeBox?: boolean
  /** Patterns for interesting classes (highlight these) */
  interestingClasses?: string[]
  /** Patterns for interesting attributes */
  interestingAttributes?: string[]
  /** Ignore elements matching these selectors */
  ignoreSelectors?: string[]
  /** Compact mode: minimal output (default: false) */
  compact?: boolean
  /** Pierce shadow DOM boundaries (default: true) */
  pierceShadow?: boolean
  /** Pierce same-origin iframe boundaries (default: true) */
  pierceFrames?: boolean
  /** Filter out hidden elements (default: false). When true, elements that are not visible are excluded from the tree. */
  visibleOnly?: boolean
  /** Only interactive elements (buttons, inputs, links, selects) and their ancestors (default: false) */
  interactiveOnly?: boolean
  /** Return actionable summary instead of full tree (buttons, links, inputs, headings) */
  mode?: 'tree' | 'actionable'
  /** Include ancestor path from document root (default: false) */
  ancestors?: boolean
}

/**
 * A node in the DOM tree representation.
 * Designed to be compact but informative.
 */
export interface DomTreeNode {
  /** Tag name (lowercase) */
  tag: string
  /** Ref ID for this element (e.g., 1, 2) - allows efficient re-targeting */
  ref?: string
  /** Element ID if present */
  id?: string
  /** Interesting classes only (filtered) */
  classes?: string[]
  /** Interesting attributes only (filtered) */
  attrs?: Record<string, string>
  /** Text content (for leaf nodes or if short) */
  text?: string
  /** Child nodes (light DOM) */
  children?: DomTreeNode[]
  /** Shadow DOM children (if pierceShadow is true) */
  shadowChildren?: DomTreeNode[]
  /** Iframe document content (if pierceFrames is true and same-origin) */
  frameContent?: DomTreeNode
  /** Iframe src URL (for reference, especially if cross-origin) */
  frameSrc?: string
  /** Flags for quick scanning */
  flags?: {
    /** Has event bindings (xinjs, b8r, etc.) */
    hasEvents?: boolean
    /** Has data bindings */
    hasData?: boolean
    /** Is interactive (button, input, a, etc.) */
    interactive?: boolean
    /** Is a custom element */
    customElement?: boolean
    /** Has shadow DOM */
    shadowRoot?: boolean
    /** Is hidden (display:none, visibility:hidden, [hidden], aria-hidden, etc.) */
    hidden?: boolean
    /** Has ARIA attributes */
    hasAria?: boolean
    /** Is off-screen (outside viewport) */
    offScreen?: boolean
    /** Is inside a closed <details> element */
    collapsed?: boolean
    /** Reason why element is not visible (if hidden, offScreen, or collapsed) */
    hiddenReason?: 'display' | 'visibility' | 'hidden-attr' | 'aria-hidden' | 'opacity' | 'near-transparent' | 'pointer-events-none' | 'clipped' | 'zero-size' | 'off-screen' | 'collapsed-details'
    /** Form field is required */
    required?: boolean
    /** Form field is disabled */
    disabled?: boolean
    /** Form field is read-only */
    readOnly?: boolean
    /** Form field has invalid value */
    invalid?: boolean
    /** Browser validation message (when invalid) */
    validationMessage?: string
    /** Element would need scroll to be fully visible */
    wouldScroll?: boolean
    /** Element currently has focus */
    focused?: boolean
    /** Iframe content was successfully accessed (same-origin) */
    framePierced?: boolean
    /** Iframe is cross-origin (content not accessible) */
    crossOrigin?: boolean
  }
  /** Position info (if requested) */
  box?: { x: number; y: number; w: number; h: number; visible: boolean }
  /** Truncation indicator */
  truncated?: boolean
  /** Child count if children were truncated */
  childCount?: number
  /** Current value for inputs/textareas/selects (live value, not attribute) */
  value?: string
  /** Checked state for checkboxes/radios */
  checked?: boolean
  /** Selected index for select elements */
  selectedIndex?: number
  /** Editable content for contenteditable elements */
  editableContent?: string
  /** Ancestor path from root (when ancestors:true) */
  ancestors?: Array<{ tag: string; id?: string; classes?: string[] }>
}

/**
 * Actionable summary - what an AI agent can interact with on the page.
 * Returned when DomTreeRequest.mode === 'actionable'
 */
export interface ActionableSummary {
  /** Page URL */
  url: string
  /** Page title */
  title: string
  /** Headings on the page (h1-h6) */
  headings: Array<{
    level: number
    text: string
    selector: string
  }>
  /** Buttons that can be clicked */
  buttons: Array<{
    text: string
    selector: string
    disabled?: boolean
    hidden?: boolean
  }>
  /** Links that can be navigated */
  links: Array<{
    text: string
    href: string
    selector: string
    hidden?: boolean
  }>
  /** Form inputs that can be filled */
  inputs: Array<{
    type: string
    name?: string
    label?: string
    placeholder?: string
    value?: string
    selector: string
    disabled?: boolean
    required?: boolean
    hidden?: boolean
  }>
  /** Select dropdowns */
  selects: Array<{
    name?: string
    label?: string
    options: string[]
    selected?: string
    selector: string
    disabled?: boolean
    hidden?: boolean
  }>
  /** Summary of what's on the page */
  summary: {
    totalInteractive: number
    visibleInteractive: number
    hiddenCount: number
    formCount: number
  }
}

// ============================================
// Channel Subscription
// ============================================

export type MessageHandler = (message: DevMessage) => void | Promise<void>

// ============================================
// Window Management
// ============================================

/**
 * Represents a browser window/tab connected to the server.
 * Each widget instance generates a stable windowId persisted in sessionStorage.
 */
export interface BrowserWindow {
  /** Stable ID persisted in sessionStorage (survives refresh, not tab close) */
  id: string
  /** Current page URL */
  url: string
  /** Current page title */
  title: string
  /** Whether this window is active (responding to commands) or inactive */
  active: boolean
  /** When this window first connected */
  connectedAt: number
  /** When this window last sent a message */
  lastSeen: number
  /** Optional label set by agent for easier reference */
  label?: string
}

/**
 * Response from GET /windows
 */
export interface WindowListResponse {
  windows: BrowserWindow[]
  /** Which window is currently focused (if any) */
  focused?: string
}

/**
 * Request to focus/activate a window
 */
export interface WindowFocusRequest {
  /** Window ID to focus */
  windowId: string
  /** Also bring browser window to front (if possible) */
  bringToFront?: boolean
}

/**
 * Request to set a window's state
 */
export interface WindowStateRequest {
  /** Window ID */
  windowId: string
  /** Active state */
  active: boolean
  /** Optional label */
  label?: string
}

export interface DevChannelClient {
  // Connection
  connect(): Promise<void>
  disconnect(): void
  isConnected(): boolean
  
  // Pub/sub
  publish(channel: string, action: string, payload: any): void
  subscribe(channel: string, handler: MessageHandler): () => void
  request(channel: string, action: string, payload: any): Promise<DevResponse>
  
  // DOM convenience methods
  query(selector: string): Promise<DomElement | null>
  queryAll(selector: string): Promise<DomElement[]>
  eval(code: string): Promise<any>
  
  // Console
  getConsole(since?: number): Promise<ConsoleEntry[]>
  clearConsole(): void
  
  // Event watching
  watchEvents(options: EventWatchRequest): Promise<() => void>  // Returns unwatch fn
  
  // Synthetic events
  click(selector: string, options?: { x?: number, y?: number }): Promise<void>
  type(selector: string, text: string): Promise<void>
  press(key: string, modifiers?: { alt?: boolean, ctrl?: boolean, meta?: boolean, shift?: boolean }): Promise<void>
  dispatch(request: SyntheticEventRequest): Promise<void>
  
  // Recording
  startRecording(name: string): Promise<string>  // Returns session id
  stopRecording(): Promise<RecordingSession>
  replayRecording(session: RecordingSession, speed?: number): Promise<void>
}
