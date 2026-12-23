/**
 * Haltija API Schema Definitions
 *
 * Single source of truth for:
 * - Server request validation
 * - API documentation generation
 * - the MCP server's search catalog
 * - Self-documenting endpoints (GET returns schema, POST executes)
 *
 * Uses tosijs-schema for JSON Schema generation with TypeScript inference.
 */

import { s, type Infer, type Base } from 'tosijs-schema'
import { TEST_STEP_ACTIONS } from './test-actions'

/** The step vocabulary, for endpoint prose. A FOURTH hand-copy of this list lived here and
 * had drifted to 8 of 17 — propagating to API.md, the MCP endpoint defs and embedded-assets. */
const STEP_ACTIONS_FOR_SCHEMA = TEST_STEP_ACTIONS.join(', ')

// ============================================
// Endpoint Definition Type
// ============================================

/** Example of valid input for an endpoint */
export interface EndpointExample<T = any> {
  name: string // Short identifier for the example
  input: T // Valid input object
  description?: string // What this example demonstrates
  response?: any // Example response (for documentation)
  curl?: string // Example curl command (for documentation)
}

/** Example of invalid input (for test generation) */
export interface InvalidExample {
  name?: string // Optional identifier
  input: any // Invalid input object
  error: string // Expected error substring
}

/** CLI subcommand configuration - drives hj command generation */
export interface CliConfig {
  /** Subcommand name (e.g., 'send' for 'hj send') */
  name: string
  /** Aliases for the command (e.g., ['msg'] for 'hj msg') */
  aliases?: string[]
  /** Positional argument names in order */
  args?: string[]
  /** Named flags (e.g., ['--no-submit', '--json']) */
  flags?: string[]
  /** If true, uses GET instead of POST */
  isGet?: boolean
}

/** Visibility controls where endpoint appears */
export type EndpointVisibility = 
  | 'public'      // Shown in API.md and the MCP search catalog
  | 'internal'    // Server-to-app communication, hidden from docs
  | 'deprecated'  // Shown with deprecation warning

export interface EndpointDef<TInput = any> {
  path: string
  method: 'GET' | 'POST'
  summary: string // One-line description
  description?: string // Detailed description for docs
  // A tosijs-schema builder (e.g. s.object({...})). Typed as Base<TInput> so
  // TInput is inferred from the schema itself — this is what makes Infer<typeof
  // x.input> and the handler `body` type reflect the declared parameters.
  input?: Base<TInput>
  examples?: EndpointExample<TInput>[] // Valid input examples
  invalidExamples?: InvalidExample[] // Invalid inputs for testing
  category?: string // Grouping for docs (interaction, dom, events, etc.)
  visibility?: EndpointVisibility // Default: 'public'
  cli?: CliConfig // CLI subcommand config (omit if not CLI-accessible)
  /** Quick hints shown after CLI output to help discovery */
  hints?: string // e.g., "-d 5 (depth), --json, selector"
}

// Helper to create endpoint with proper typing
function endpoint<T>(def: EndpointDef<T>): EndpointDef<T> {
  return def
}

// ============================================
// DOM Endpoints
// ============================================
//
// Choosing the right DOM tool:
// - /tree: Get page structure overview. Start here to understand layout.
// - /query: Quick check if element exists, get basic info (tag, id, class, text).
// - /inspect: Deep dive on ONE element (styles, ARIA, geometry, state).
// - /inspectAll: Deep dive on MULTIPLE elements (e.g., all buttons on page).
//
// Typical workflow: tree (overview) → query (find target) → inspect (verify) → click/type

export const tree = endpoint({
  path: '/tree',
  method: 'POST',
  summary: 'Get DOM tree structure',
  description: `Returns hierarchical view of page elements. Best for understanding page structure before interacting.

Response structure:
  { tag, id?, classes?, attrs?, text?, value?, checked?, children?, flags?: { interactive, hidden, hasAria, ... } }

Flags help identify interactive elements (buttons, inputs) and hidden content.
Form inputs include live value/checked state (not just HTML attribute).

Use ancestors:true to see parent elements when inspecting deep elements.`,
  category: 'dom',
  input: s.object({
    selector: s.string.describe('Root element selector').optional,
    depth: s.number.describe('Max depth (-1 = unlimited). Default: unlimited').optional,
    includeText: s.boolean.describe('Include text content (default true)')
      .optional,
    visibleOnly: s.boolean.describe('Only visible elements (default false)')
      .optional,
    interactiveOnly: s.boolean.describe('Only interactive elements and their ancestors (default false)')
      .optional,
    pierceShadow: s.boolean.describe('Pierce shadow DOM (default true)')
      .optional,
    pierceFrames: s.boolean.describe(
      'Pierce same-origin iframes (default true)',
    ).optional,
    compact: s.boolean.describe('Minimal output (default false)').optional,
    ancestors: s.boolean.describe(
      'Include ancestor path from root (default false)',
    ).optional,
    includeBox: s.boolean.describe(
      'Include each node\'s bounding box { x, y, w, h, visible } (default false)',
    ).optional,
    mode: s.string.describe(
      "'actionable' returns a page action summary (url, title, headings, buttons, links, inputs, selects) instead of the DOM tree",
    ).optional,
    window: s.string.describe('Target window ID').optional,
  }),
  examples: [
    {
      name: 'overview',
      input: { depth: 3 },
      description: 'Quick page overview (shallow)',
    },
    {
      name: 'form-only',
      input: { selector: 'form' },
      description: 'Full form structure',
    },
    {
      name: 'interactive',
      input: { interactiveOnly: true },
      description: 'Only buttons, inputs, links, and their containers',
    },
    {
      name: 'with-context',
      input: { selector: '#deep-element', ancestors: true },
      description: 'See element with parent context',
    },
  ],
  hints: '-d 3 (shallow), -i (interactive only), --visible, --compact | see: inspect, query, click',
})

export const query = endpoint({
  path: '/query',
  method: 'POST',
  summary: 'Query DOM elements by selector',
  description: `Quick element lookup. Returns basic info: tagName, id, className, textContent, attributes.

Use this to check if an element exists before clicking/typing. For detailed info, use /inspect instead.

Response: { tagName, id, className, textContent, attributes: {...} }`,
  category: 'dom',
  input: s.object({
    ref: s.string.describe('Ref ID from /tree output (e.g., 1, 42) - preferred for efficiency').optional,
    selector: s.string.describe('CSS selector').optional,
    all: s.boolean.describe('Return all matches (default false = first only)')
      .optional,
  }),
  examples: [
    {
      name: 'by-ref',
      input: { ref: '42' },
      description: 'Query element by ref ID from /tree',
    },
    {
      name: 'by-id',
      input: { selector: '#submit-btn' },
      description: 'Find element by ID',
      response: {
        success: true,
        data: {
          tagName: 'button',
          id: 'submit-btn',
          className: 'btn primary',
          textContent: 'Submit',
          attributes: {
            id: 'submit-btn',
            class: 'btn primary',
            type: 'submit',
          },
        },
      },
    },
    {
      name: 'all-inputs',
      input: { selector: 'input[type="text"]', all: true },
      description: 'Find all text inputs',
    },
  ],
  invalidExamples: [
    { name: 'missing-target', input: {}, error: 'ref or selector is required' },
    {
      name: 'wrong-type',
      input: { selector: 123 },
      error: 'selector must be string',
    },
  ],
  hints: '@ref or "selector", --all | see: tree, inspect',
})

export const inspect = endpoint({
  path: '/inspect',
  method: 'POST',
  summary: 'Deep inspection of an element',
  description: `Get everything about ONE element: geometry, computed styles, ARIA attributes, scroll position, visibility state.

Response includes:
  - box: { x, y, width, height, visible }
  - text: { innerText, value, placeholder }
  - properties: { disabled, checked, hidden, role, ariaLabel, ... }
  - styles: { display, visibility, opacity, ... } (curated subset)
  - allStyles: { ...all computed styles } (only if fullStyles=true)
  - matchedRules: [ { selector, source, specificity, properties } ] (only if matchedRules=true)
  - hierarchy: { parent, children count, depth }

Use before clicking to verify element is visible and enabled.`,
  category: 'dom',
  input: s.object({
    ref: s.string.describe('Ref ID from /tree output (e.g., 1, 42) - preferred for efficiency').optional,
    selector: s.string.describe('CSS selector').optional,
    fullStyles: s.boolean.describe(
      'Include all computed styles (default: false)',
    ).optional,
    matchedRules: s.boolean.describe(
      'Include matched CSS rules with specificity (default: false)',
    ).optional,
    window: s.string.describe('Target window ID').optional,
  }),
  examples: [
    {
      name: 'by-ref',
      input: { ref: '42' },
      description: 'Inspect element by ref ID from /tree',
    },
    {
      name: 'check-button',
      input: { selector: '#submit' },
      description: 'Verify button is clickable',
      response: {
        success: true,
        data: {
          selector: 'body > form > button#submit',
          tagName: 'button',
          classList: ['btn', 'primary'],
          box: {
            x: 100,
            y: 200,
            width: 120,
            height: 40,
            visible: true,
            display: 'inline-block',
            visibility: 'visible',
            opacity: 1,
          },
          text: {
            innerText: 'Submit',
            textContent: 'Submit',
            innerHTML: 'Submit',
          },
          attributes: { id: 'submit', class: 'btn primary', type: 'submit' },
          properties: { disabled: false, hidden: false, type: 'submit' },
          hierarchy: { parent: 'form#login', children: 0, depth: 4 },
          styles: {
            display: 'inline-block',
            visibility: 'visible',
            opacity: '1',
          },
        },
      },
    },
    {
      name: 'check-input',
      input: { selector: 'input[name="email"]' },
      description: 'Get input state and value',
    },
  ],
  invalidExamples: [
    { name: 'missing-target', input: {}, error: 'ref or selector is required' },
  ],
  hints: '@ref or "selector", --styles, --rules | see: tree (for ancestors), query',
})

export const inspectAll = endpoint({
  path: '/inspectAll',
  method: 'POST',
  summary: 'Inspect multiple elements',
  description: `Deep inspection of ALL elements matching selector (up to limit).

Same detailed info as /inspect, but for multiple elements. Great for:
  - Finding all buttons/links on a page
  - Checking which form fields are required
  - Listing all interactive elements

Response: array of inspection objects`,
  category: 'dom',
  input: s.object({
    ref: s.string.describe('Ref ID from /tree output - returns single element as array').optional,
    selector: s.string.describe('CSS selector').optional,
    limit: s.number.describe('Max elements (default 10)').optional,
    fullStyles: s.boolean.describe(
      'Include all computed styles (default: false)',
    ).optional,
    matchedRules: s.boolean.describe(
      'Include matched CSS rules with specificity (default: false)',
    ).optional,
    window: s.string.describe('Target window ID').optional,
  }),
  examples: [
    {
      name: 'all-buttons',
      input: { selector: 'button, [role="button"]', limit: 20 },
      description: 'Find all clickable buttons',
    },
    {
      name: 'form-fields',
      input: { selector: 'input, select, textarea' },
      description: 'List all form inputs',
    },
    {
      name: 'nav-links',
      input: { selector: 'nav a', limit: 15 },
      description: 'Get navigation links',
    },
  ],
})

// ============================================
// Interaction Endpoints
// ============================================
//
// These simulate real user interactions. Elements are auto-scrolled into view.
// Use /inspect first to verify element is visible and enabled.

export const click = endpoint({
  path: '/click',
  method: 'POST',
  summary: 'Click an element',
  description: `Scrolls element into view, then performs full click sequence: mouseenter, mouseover, mousedown, mouseup, click.

Three ways to target elements:
- ref: Ref ID from /tree output (e.g., 1, 42) - fastest, survives DOM changes
- selector: CSS selector (traditional)
- text + tag: Find by text content (more reliable for dynamic UIs)

Options:
- autoWait: Wait for element to appear before clicking (default false). Eliminates need for separate /wait call.
- diff: Return what changed after the click (added/removed elements, attribute changes)

Automatically fails if element is not found or is disabled. Check response.success to verify.`,
  category: 'interaction',
  input: s.object({
    ref: s.string.describe('Ref ID from /tree output (e.g., 1, 42) - preferred for efficiency').optional,
    selector: s.string.describe('CSS selector of element to click').optional,
    text: s.string.describe('Text content to find (alternative to selector)')
      .optional,
    tag: s.string.describe(
      'Tag name when using text (default: any clickable element)',
    ).optional,
    autoWait: s.boolean.describe(
      'Wait for element to appear before clicking (default false)',
    ).optional,
    timeout: s.number.describe(
      'Max wait time in ms when autoWait is true (default 5000)',
    ).optional,
    diff: s.boolean.describe(
      'Return DOM diff showing what changed after click (default false)',
    ).optional,
    diffDelay: s.number.describe(
      'Wait ms before capturing "after" state (default 100)',
    ).optional,
    window: s.string.describe('Target window ID').optional,
  }),
  examples: [
    {
      name: 'by-ref',
      input: { ref: '42' },
      description: 'Click by ref from /tree (fastest)',
    },
    {
      name: 'by-id',
      input: { selector: '#submit' },
      description: 'Click button by ID',
    },
    {
      name: 'by-class',
      input: { selector: '.btn-primary' },
      description: 'Click by class',
    },
    {
      name: 'by-text',
      input: { text: 'Save' },
      description: 'Click element containing "Save"',
    },
    {
      name: 'button-by-text',
      input: { text: 'Submit', tag: 'button' },
      description: 'Click button by text',
    },
    {
      name: 'link-by-text',
      input: { text: 'Learn more', tag: 'a' },
      description: 'Click link by text',
    },
    {
      name: 'by-role',
      input: { selector: '[role="button"][aria-label="Close"]' },
      description: 'Click by ARIA',
    },
    {
      name: 'with-diff',
      input: { selector: '.add-item', diff: true },
      description: 'Click and see what changed',
    },
    {
      name: 'auto-wait',
      input: { selector: '.modal-button', autoWait: true },
      description: 'Wait for element then click',
    },
    {
      name: 'auto-wait-timeout',
      input: { selector: '.slow-element', autoWait: true, timeout: 10000 },
      description: 'Wait up to 10s for element',
    },
  ],
  invalidExamples: [
    { name: 'missing-both', input: {}, error: 'selector or text is required' },
    {
      name: 'wrong-type',
      input: { selector: 123 },
      error: 'selector must be string',
    },
  ],
  hints: '@ref or "selector", :text(Button), --diff | see: tree, wait, type',
})

export const type = endpoint({
  path: '/type',
  method: 'POST',
  summary: 'Type text into an element',
  description: `Focus element and type text character by character with realistic event lifecycle.

Target element via ref (from /tree output) or selector.

Simulates real user behavior:
1. Focus via mouse click (default) or keyboard Tab
2. Full keystroke events: keydown → beforeinput → input → keyup
3. Fires change event on completion

Handles native inputs, textareas, contenteditable, and framework-wrapped inputs (React, MUI, etc).

Options:
- autoWait: Wait for element to appear before typing (default false). Eliminates need for separate /wait call.
- humanlike: Add realistic delays and occasional typos (default true)
- focusMode: How to focus the element before typing
  - "mouse" (default): Full mouse lifecycle (mouseenter → click → focus)
  - "keyboard": Tab key navigation (for accessibility testing)
  - "direct": Just .focus() (fast, for simple tests)
- clear: Clear existing content before typing (default false)`,
  category: 'interaction',
  input: s.object({
    ref: s.string.describe('Ref ID from /tree output (e.g., 1, 42) - preferred for efficiency').optional,
    selector: s.string.describe(
      'CSS selector of input/textarea/contenteditable',
    ).optional,
    text: s.string.describe('Text to type'),
    autoWait: s.boolean.describe(
      'Wait for element to appear before typing (default false)',
    ).optional,
    timeout: s.number.describe(
      'Max wait time in ms when autoWait is true (default 5000)',
    ).optional,
    humanlike: s.boolean.describe('Human-like delays and typos (default true)')
      .optional,
    focusMode: s
      .enum(['mouse', 'keyboard', 'direct'] as const)
      .describe('How to focus: mouse (default), keyboard, or direct').optional,
    clear: s.boolean.describe(
      'Clear existing content before typing (default false)',
    ).optional,
    blur: s.boolean.describe(
      'Blur element after typing to trigger change event (default true)',
    ).optional,
    typoRate: s.number.describe('Typo probability 0-1 (default 0.03)').optional,
    minDelay: s.number.describe('Min ms between keys (default 50)').optional,
    maxDelay: s.number.describe('Max ms between keys (default 150)').optional,
    diff: s.boolean.describe(
      'Return DOM diff showing what changed after typing (default false)',
    ).optional,
    diffDelay: s.number.describe(
      'Wait ms before capturing "after" state (default 100)',
    ).optional,
    window: s.string.describe('Target window ID').optional,
  }),
  examples: [
    {
      name: 'email',
      input: { selector: '#email', text: 'user@example.com' },
      description: 'Type email address',
    },
    {
      name: 'password',
      input: { selector: 'input[type="password"]', text: 'secret123' },
      description: 'Type password',
    },
    {
      name: 'fast-test',
      input: {
        selector: 'input',
        text: 'hello',
        humanlike: false,
        focusMode: 'direct',
      },
      description: 'Fast typing for tests',
    },
    {
      name: 'keyboard-focus',
      input: { selector: '#search', text: 'query', focusMode: 'keyboard' },
      description: 'Focus via Tab key',
    },
    {
      name: 'clear-first',
      input: { selector: '#name', text: 'New Name', clear: true },
      description: 'Clear field then type',
    },
    {
      name: 'contenteditable',
      input: { selector: '[contenteditable]', text: 'Hello world' },
      description: 'Type into contenteditable',
    },
  ],
  invalidExamples: [
    {
      name: 'missing-text',
      input: { selector: '#input' },
      error: 'text is required',
    },
    {
      name: 'missing-selector',
      input: { text: 'hello' },
      error: 'selector is required',
    },
  ],
  hints: '@ref, --clear, --humanlike false (fast) | see: click, key',
})

export const key = endpoint({
  path: '/key',
  method: 'POST',
  summary: 'Send keyboard input',
  description: `Send key press with full event lifecycle: keydown → keypress → beforeinput → input → keyup.

Target element defaults to document.activeElement. Use ref or selector to focus a specific element first.

Supports modifiers (ctrlKey, shiftKey, altKey, metaKey) and repeat count for holding keys.

Common keys: Enter, Escape, Tab, ArrowUp/Down/Left/Right, Backspace, Delete, Home, End, PageUp/PageDown, F1-F12, or any printable character.`,
  category: 'interaction',
  input: s.object({
    key: s.string.describe(
      'Key to press (e.g., "Enter", "Escape", "a", "ArrowDown")',
    ),
    ref: s.string.describe('Ref ID from /tree output (e.g., 1, 42) - preferred for efficiency').optional,
    selector: s.string.describe(
      'Element to focus first (default: activeElement)',
    ).optional,
    ctrlKey: s.boolean.describe('Hold Ctrl/Control').optional,
    shiftKey: s.boolean.describe('Hold Shift').optional,
    altKey: s.boolean.describe('Hold Alt/Option').optional,
    metaKey: s.boolean.describe('Hold Meta/Command').optional,
    repeat: s.number.describe('Repeat count for key hold (default 1)').optional,
    window: s.string.describe('Target window ID').optional,
  }),
  examples: [
    {
      name: 'escape',
      input: { key: 'Escape' },
      description: 'Close modal/cancel',
    },
    { name: 'enter', input: { key: 'Enter' }, description: 'Submit form' },
    {
      name: 'save',
      input: { key: 's', ctrlKey: true },
      description: 'Ctrl+S save shortcut',
    },
    {
      name: 'tab',
      input: { key: 'Tab', selector: '#first-input' },
      description: 'Tab from element',
    },
    {
      name: 'shift-tab',
      input: { key: 'Tab', shiftKey: true },
      description: 'Shift+Tab backwards',
    },
    {
      name: 'arrow-nav',
      input: { key: 'ArrowDown', repeat: 3 },
      description: 'Navigate down 3 times',
    },
    {
      name: 'select-all',
      input: { key: 'a', ctrlKey: true, selector: '#editor' },
      description: 'Ctrl+A in element',
    },
  ],
  invalidExamples: [
    { name: 'missing-key', input: {}, error: 'key is required' },
  ],
  hints: '<key> --ctrl --shift --alt --meta, --repeat 3 | see: type, click',
})

export const drag = endpoint({
  path: '/drag',
  method: 'POST',
  summary: 'Drag from an element',
  description: `Simulates drag gesture: mousedown on element, mousemove by delta, mouseup.

Good for: sliders, resize handles, drag-and-drop reordering, range inputs.`,
  category: 'interaction',
  input: s.object({
    ref: s.string.describe('Ref ID from /tree output (e.g., 1, 42) - preferred for efficiency').optional,
    selector: s.string.describe('CSS selector of drag handle').optional,
    deltaX: s.number.describe('Horizontal distance in pixels').optional,
    deltaY: s.number.describe('Vertical distance in pixels').optional,
    duration: s.number.describe('Drag duration in ms (default 300)').optional,
    window: s.string.describe('Target window ID').optional,
  }),
  examples: [
    {
      name: 'by-ref',
      input: { ref: '15', deltaX: 100 },
      description: 'Drag element by ref ID',
    },
    {
      name: 'slider-right',
      input: { selector: '.slider-handle', deltaX: 100 },
      description: 'Move slider right',
    },
    {
      name: 'resize',
      input: { selector: '.resize-handle', deltaX: 50, deltaY: 50 },
      description: 'Resize element',
    },
    {
      name: 'reorder',
      input: { selector: '.drag-item', deltaY: 80 },
      description: 'Drag item down in list',
    },
  ],
  invalidExamples: [
    {
      name: 'missing-target',
      input: { deltaX: 100 },
      error: 'ref or selector is required',
    },
  ],
  hints: '@ref or "selector" <deltaX> <deltaY>, --duration 500 | see: click, scroll',
})

export const highlight = endpoint({
  path: '/highlight',
  method: 'POST',
  summary: 'Visually highlight an element',
  description: `Draw attention to an element with colored border and optional label.

Great for showing users what you found or pointing out issues. Use /unhighlight to remove.`,
  category: 'interaction',
  input: s.object({
    ref: s.string.describe('Ref ID from /tree output (e.g., 1, 42) - preferred for efficiency').optional,
    selector: s.string.describe('CSS selector').optional,
    label: s.string.describe('Label text to show').optional,
    color: s.string.describe('CSS color (default #6366f1)').optional,
    duration: s.number.describe('Auto-hide after ms (omit for manual)')
      .optional,
    window: s.string.describe('Target window ID').optional,
  }),
  examples: [
    {
      name: 'by-ref',
      input: { ref: '42', label: 'Found it!' },
      description: 'Highlight element by ref ID',
    },
    {
      name: 'point-out',
      input: { selector: '#login-btn', label: 'Click here' },
      description: 'Show user where to click',
    },
    {
      name: 'error-red',
      input: { selector: '.error', label: 'Problem', color: '#ef4444' },
      description: 'Highlight error in red',
    },
    {
      name: 'temporary',
      input: { selector: 'button', duration: 3000 },
      description: 'Auto-hide after 3s',
    },
  ],
  invalidExamples: [
    { name: 'missing-target', input: {}, error: 'ref or selector is required' },
  ],
  hints: '@ref or "selector", --label "text", --color #f00, --duration 3000 | see: unhighlight, screenshot',
})

export const unhighlight = endpoint({
  path: '/unhighlight',
  method: 'POST',
  summary: 'Remove highlight',
  description: 'Remove any active highlight overlay created by /highlight.',
  category: 'interaction',
  input: s.object({}),
})

export const scroll = endpoint({
  path: '/scroll',
  method: 'POST',
  summary: 'Scroll to element or position',
  description: `Smooth scroll with natural easing. Multiple modes:

- ref/selector: Scroll element into view (most common)
- x/y: Scroll to absolute position
- deltaX/deltaY: Scroll relative to current position

At least one of ref, selector, x, y, deltaX, or deltaY must be provided.`,
  category: 'interaction',
  input: s.object({
    ref: s.string.describe('Ref ID from /tree output (e.g., 1, 42) - preferred for efficiency').optional,
    selector: s.string.describe('CSS selector to scroll into view').optional,
    x: s.number.describe('Absolute X position in pixels').optional,
    y: s.number.describe('Absolute Y position in pixels').optional,
    deltaX: s.number.describe('Relative horizontal scroll in pixels').optional,
    deltaY: s.number.describe('Relative vertical scroll in pixels').optional,
    duration: s.number.describe('Animation duration in ms (default 500)')
      .optional,
    easing: s.string.describe(
      'Easing function: ease-out (default), ease-in-out, linear',
    ).optional,
    block: s.string.describe(
      'Vertical alignment: center (default), start, end, nearest',
    ).optional,
    window: s.string.describe('Target window ID').optional,
  }),
  examples: [
    {
      name: 'by-ref',
      input: { ref: '42' },
      description: 'Scroll element into view by ref ID',
    },
    {
      name: 'to-element',
      input: { selector: '#pricing' },
      description: 'Scroll pricing section into view',
    },
    { name: 'to-top', input: { y: 0 }, description: 'Scroll to top of page' },
    {
      name: 'to-bottom',
      input: { selector: 'footer' },
      description: 'Scroll to footer',
    },
    {
      name: 'down-500',
      input: { deltaY: 500 },
      description: 'Scroll down 500px',
    },
    {
      name: 'slow-scroll',
      input: { selector: '#section', duration: 1000, easing: 'ease-in-out' },
      description: 'Slow animated scroll',
    },
  ],
  hints: '@ref or "selector" or <deltaY>, --duration 500 | see: click, wait',
})

// ============================================
// Navigation Endpoints
// ============================================

export const wait = endpoint({
  path: '/wait',
  method: 'POST',
  summary: 'Wait for time, element, or condition',
  description: `Flexible wait for async UI scenarios. Multiple modes:

- ms: Wait for a fixed time (simple delay)
- forElement: Poll until element appears (or disappears with hidden:true)
- Both: Wait for element, then add extra ms delay

All modes support timeout (default 5000ms). Returns immediately if condition already met.

Passing NEITHER \`ms\` nor \`forElement\`/\`selector\` is an error (HTTP 400), not a no-op success —
a wait that reports success without waiting makes every assertion after it race the page.

Response: { success: true, waited: ms, found?: boolean }`,
  category: 'interaction',
  input: s.object({
    ms: s.number.describe('Milliseconds to wait').optional,
    forElement: s.string.describe('CSS selector to wait for').optional,
    selector: s.string.describe('Alias for forElement — accepted so the CLI, the test-runner wait step and this endpoint all take the same field').optional,
    hidden: s.boolean.describe('Wait for element to disappear (default false)')
      .optional,
    timeout: s.number.describe('Max wait time in ms (default 5000)').optional,
    pollInterval: s.number.describe('Polling interval in ms (default 100)')
      .optional,
    window: s.string.describe('Target window ID').optional,
  }),
  examples: [
    { name: 'delay', input: { ms: 500 }, description: 'Simple 500ms delay' },
    {
      name: 'for-element',
      input: { forElement: '.modal' },
      description: 'Wait for modal to appear',
    },
    {
      name: 'for-hidden',
      input: { forElement: '.loading', hidden: true },
      description: 'Wait for loading to disappear',
    },
    {
      name: 'with-timeout',
      input: { forElement: 'button[data-ready]', timeout: 10000 },
      description: 'Wait up to 10s',
    },
    {
      name: 'element-plus-delay',
      input: { forElement: '.dropdown', ms: 100 },
      description: 'Wait for dropdown, then 100ms for animation',
    },
  ],
  hints: '"selector", --timeout 5000, --hidden | see: click, navigate',
})

export const formData = endpoint({
  path: '/form',
  method: 'POST',
  summary: 'Extract all form values as structured JSON',
  description: `Get all form field values without needing to know the component's API.

Introspects forms and returns structured data:
- Input values (text, email, password, etc.)
- Checkbox/radio states
- Select values (single and multiple)
- Textarea content
- Custom form elements with value property

Response: { fields: { name: value, ... }, form: { action, method, id } }

Works with standard forms and most framework components (React, Vue, etc).`,
  category: 'dom',
  input: s.object({
    selector: s.string.describe('Form selector (default: first form on page)')
      .optional,
    includeDisabled: s.boolean.describe(
      'Include disabled fields (default false)',
    ).optional,
    includeHidden: s.boolean.describe('Include hidden fields (default false)')
      .optional,
    window: s.string.describe('Target window ID').optional,
  }),
  examples: [
    { name: 'first-form', input: {}, description: 'Get data from first form' },
    {
      name: 'by-id',
      input: { selector: '#login-form' },
      description: 'Get specific form data',
    },
    {
      name: 'with-hidden',
      input: { selector: 'form', includeHidden: true },
      description: 'Include hidden fields like CSRF tokens',
    },
  ],
})

export const find = endpoint({
  path: '/find',
  method: 'POST',
  summary: 'Find elements by text content',
  description: `Search for elements containing specific text. Saves writing querySelector + filter patterns.

Returns first match by default, or all matches with all:true.

Response: { found: true, selector: "...", element: {...} } or { found: true, elements: [...] }`,
  category: 'dom',
  input: s.object({
    text: s.string.describe('Text to search for (substring match)'),
    tag: s.string.describe('Limit to specific tag (button, a, div, etc)')
      .optional,
    exact: s.boolean.describe(
      'Require exact text match (default false = substring)',
    ).optional,
    all: s.boolean.describe('Return all matches (default false = first only)')
      .optional,
    visible: s.boolean.describe('Only visible elements (default true)')
      .optional,
    window: s.string.describe('Target window ID').optional,
  }),
  examples: [
    {
      name: 'button-by-text',
      input: { text: 'Submit', tag: 'button' },
      description: 'Find Submit button',
    },
    {
      name: 'link-by-text',
      input: { text: 'Learn more', tag: 'a' },
      description: 'Find link by text',
    },
    {
      name: 'exact-match',
      input: { text: 'OK', tag: 'button', exact: true },
      description: 'Find button with exact "OK" text',
    },
    {
      name: 'all-matches',
      input: { text: 'Delete', tag: 'button', all: true },
      description: 'Find all Delete buttons',
    },
    {
      name: 'any-element',
      input: { text: 'Error:' },
      description: 'Find any element containing "Error:"',
    },
  ],
  invalidExamples: [
    {
      name: 'missing-text',
      input: { tag: 'button' },
      error: 'text is required',
    },
  ],
})

export const navigate = endpoint({
  path: '/navigate',
  method: 'POST',
  summary: 'Navigate to a URL',
  description: `Navigate the browser to a new URL, and by default wait until the widget has reconnected from the NEW page (data.reconnected), so the next command reaches it rather than the page being left. A same-document navigation (only the #hash changes) returns at once. If no widget reconnects within the timeout (a page that doesn't load the widget itself), it still succeeds, with a warning.

Pass wait: false to return as soon as navigation starts.`,
  category: 'navigation',
  input: s.object({
    url: s.string.describe('URL to navigate to'),
    window: s.string.describe('Target window ID').optional,
    wait: s.boolean.describe('Wait for the new page to reconnect (default true)').optional,
    timeout: s.number.describe('How long to wait for it, in ms (default 10000, max 50000; 0 = no wait)').optional,
  }),
  examples: [
    {
      name: 'full-url',
      input: { url: 'https://example.com/login' },
      description: 'Navigate to full URL',
    },
    {
      name: 'relative',
      input: { url: '/dashboard' },
      description: 'Navigate to relative path',
    },
  ],
  invalidExamples: [
    { name: 'missing-url', input: {}, error: 'url is required' },
  ],
})

export const refresh = endpoint({
  path: '/refresh',
  method: 'POST',
  summary: 'Refresh the page',
  description:
    'Hard reload the current page, bypassing all caches (CSS, JS, images). Use soft: true for cache-friendly reload. Like /navigate, waits until the widget reconnects from the reloaded page (data.reconnected); wait: false returns at once.',
  category: 'navigation',
  input: s.object({
    soft: s.boolean.describe(
      'Use cached resources if available (default false = hard refresh that busts all caches)',
    ).optional,
    window: s.string.describe('Target window ID').optional,
    wait: s.boolean.describe('Wait for the reloaded page to reconnect (default true)').optional,
    timeout: s.number.describe('How long to wait for it, in ms (default 10000, max 50000; 0 = no wait)').optional,
  }),
  examples: [
    {
      name: 'hard',
      input: {},
      description: 'Hard refresh (default, bypasses all caches)',
    },
    {
      name: 'soft',
      input: { soft: true },
      description: 'Soft refresh (uses cache)',
    },
  ],
})

export const location = endpoint({
  path: '/location',
  method: 'GET',
  summary: 'Get current URL and title',
  description: `Returns current page info.

Response: { url, title, pathname, search, hash }

Use after /navigate to verify you're on the expected page.`,
  category: 'navigation',
})

// ============================================
// Mutation Watching
// ============================================
//
// Mutations vs Events:
// - /mutations/watch: Low-level DOM changes (elements added/removed, attributes changed)
// - /events/watch: High-level semantic events (user typed, clicked, scrolled)
//
// Use mutations for: detecting dynamic content loading, watching for error messages
// Use events for: tracking user behavior, recording interactions

export const mutationsWatch = endpoint({
  path: '/mutations/watch',
  method: 'POST',
  summary: 'Start watching DOM mutations',
  description: `Begin capturing DOM changes: elements added/removed, attributes changed, text modified.

Presets filter out framework noise:
- smart (default): Auto-detects React, Tailwind, etc.
- minimal: Only element add/remove
- none: Everything (noisy)

Get captured mutations via /mutations/status.`,
  category: 'mutations',
  input: s.object({
    root: s.string.describe('Root selector to watch (default body)').optional,
    childList: s.boolean.describe(
      'Watch child additions/removals (default true)',
    ).optional,
    attributes: s.boolean.describe('Watch attribute changes (default true)')
      .optional,
    characterData: s.boolean.describe(
      'Watch text content changes (default false)',
    ).optional,
    subtree: s.boolean.describe('Watch all descendants (default true)')
      .optional,
    debounce: s.number.describe('Debounce ms (default 100)').optional,
    preset: s.string.describe(
      'Filter preset: smart, xinjs, b8rjs, tailwind, react, minimal, none',
    ).optional,
    filters: s.any.describe('Custom filter configuration').optional,
    pierceShadow: s.boolean.describe('Watch inside shadow DOM (default false)')
      .optional,
  }),
  examples: [
    {
      name: 'default',
      input: {},
      description: 'Watch all DOM changes with smart filtering',
    },
    {
      name: 'form-only',
      input: { root: 'form', preset: 'minimal' },
      description: 'Watch form for new elements',
    },
    {
      name: 'react-app',
      input: { preset: 'react' },
      description: 'Filter React internals',
    },
  ],
})

export const mutationsUnwatch = endpoint({
  path: '/mutations/unwatch',
  method: 'POST',
  summary: 'Stop watching mutations',
  description:
    'Stop capturing DOM mutations. Call this when done to free resources.',
  category: 'mutations',
  input: s.object({}),
})

export const mutationsStatus = endpoint({
  path: '/mutations/status',
  method: 'GET',
  summary: 'Get mutation watch status',
  description: `Check if mutation watching is active and get captured mutations.

Response: { watching: boolean, mutations: [...], summary: { added, removed, changed } }`,
  category: 'mutations',
})

// ============================================
// Network Monitoring (CDP)
// ============================================

export const networkWatch = endpoint({
  path: '/network/watch',
  method: 'POST',
  summary: 'Start capturing network traffic',
  description: `Begin monitoring HTTP requests and responses via Chrome DevTools Protocol.
Requires the Haltija Desktop app (uses Electron's CDP access).

Presets control what's captured:
- errors: only 4xx, 5xx, timeouts, CORS failures
- minimal: errors + XHR/fetch requests (no images, scripts, CSS)
- standard: all requests except analytics/tracking noise (default)
- verbose: everything including preflights and tracking

Output is token-optimized: ~10 tokens per request vs 200+ for raw HAR.`,
  category: 'network',
  input: s.object({
    preset: s.string.describe('Filter preset: errors, minimal, standard, verbose').optional,
    includePatterns: s.array(s.string).describe('URL regex patterns to always include').optional,
    excludePatterns: s.array(s.string).describe('URL regex patterns to exclude').optional,
    maxBuffer: s.number.describe('Max entries to buffer (default 200)').optional,
  }),
})

export const networkUnwatch = endpoint({
  path: '/network/unwatch',
  method: 'POST',
  summary: 'Stop capturing network traffic',
  description: 'Stop monitoring network requests. Clears the capture buffer.',
  category: 'network',
  input: s.object({}),
})

export const network = endpoint({
  path: '/network',
  method: 'GET',
  summary: 'Get captured network requests',
  description: `Returns buffered network entries in compact format.

Each entry: { m: method, s: status, url: trimmed_url, t: time_ms, sz: human_size, type: resource_type }
Status -1 means failed (timeout, CORS, canceled). Summary line always included.

Use preset parameter to override the watch preset for this query.`,
  category: 'network',
})

export const networkStats = endpoint({
  path: '/network/stats',
  method: 'GET',
  summary: 'Network traffic summary',
  description: 'Returns: total requests, failures, pending, average latency, total bytes, and a one-line summary string.',
  category: 'network',
})

// ============================================
// Event Watching
// ============================================

export const eventsWatch = endpoint({
  path: '/events/watch',
  method: 'POST',
  summary: 'Start watching semantic events',
  description: `Begin capturing high-level user actions. Events are aggregated and meaningful:
- "user typed 'hello@example.com'" not 18 keydown events
- "user clicked Submit" not mousedown/mouseup/click

Presets control verbosity:
- minimal: clicks, submits, navigation only
- interactive: + hovers on buttons, form changes (recommended)
- detailed: + all element interactions
- debug: everything

Categories: interaction, navigation, input, hover, scroll, mutation, focus, console`,
  category: 'events',
  input: s.object({
    preset: s.string.describe(
      'Verbosity: minimal, interactive, detailed, debug',
    ).optional,
    categories: s.array(s.string).describe('Specific categories to watch')
      .optional,
  }),
  examples: [
    {
      name: 'default',
      input: { preset: 'interactive' },
      description: 'Recommended for most use cases',
    },
    {
      name: 'minimal',
      input: { preset: 'minimal' },
      description: 'Only clicks and navigation',
    },
    {
      name: 'custom',
      input: { categories: ['interaction', 'input', 'console'] },
      description: 'Specific categories',
    },
  ],
})

export const eventsUnwatch = endpoint({
  path: '/events/unwatch',
  method: 'POST',
  summary: 'Stop watching events',
  description: 'Stop capturing semantic events. Events buffer is cleared.',
  category: 'events',
  input: s.object({}),
})

export const events = endpoint({
  path: '/events',
  method: 'GET',
  summary: 'Get captured semantic events',
  description: `Returns buffered events since watch started.

Response: { events: [{ type, timestamp, category, target?, payload }], since, count }

Event types: interaction:click, input:typed, navigation:navigate, hover:dwell, scroll:stop, etc.`,
  category: 'events',
  hints: 'events-watch first | see: recording, console, mutations-watch',
})

export const eventsStats = endpoint({
  path: '/events/stats',
  method: 'GET',
  summary: 'Get event aggregation statistics',
  description: `Shows noise reduction metrics.

Response: { rawEvents, semanticEvents, reductionPercent, byCategory: {...} }

Typically see 90%+ reduction (e.g., 2000 raw events → 80 semantic events).`,
  category: 'events',
})

// ============================================
// Console & Eval
// ============================================

export const console_ = endpoint({
  path: '/console',
  method: 'GET',
  summary: 'Get console output',
  description: `Returns captured console.log/warn/error/info/debug from the page — AND uncaught
exceptions and unhandled promise rejections (as level 'error'), which never route through
console.error. Error objects keep their message and stack (a plain console.error(err) used to
serialize to {}).

Response: { entries: [{ level, args, timestamp, stack? }] }

Great for debugging — check for errors after actions fail. Note: capture starts when the widget is
injected, so errors thrown BEFORE injection are missed for bookmarklet/dev-server injection; the
desktop app injects at document-start and catches them.`,
  category: 'debug',
})

export const eval_ = endpoint({
  path: '/eval',
  method: 'POST',
  summary: 'Execute JavaScript',
  description: `Run arbitrary JavaScript in the browser context. Returns the result.

The code runs in the page's context with access to window, document, etc.
Return values are JSON-serialized.

Async code is supported: a returned Promise is awaited, and top-level \`await\`
works. Multi-statement code needs an explicit \`return\` to produce a value.

  document.title                        -> the title
  await fetch('/api').then(r => r.json()) -> the parsed body
  const r = await fetch('/api'); return r.status -> the status code`,
  category: 'debug',
  input: s.object({
    code: s.string.describe('JavaScript code to execute'),
    window: s.string.describe('Target window ID').optional,
  }),
  examples: [
    {
      name: 'get-title',
      input: { code: 'document.title' },
      description: 'Get page title',
    },
    {
      name: 'count-items',
      input: { code: 'document.querySelectorAll(".item").length' },
      description: 'Count elements',
    },
    {
      name: 'get-value',
      input: { code: 'document.querySelector("#email").value' },
      description: 'Get input value',
    },
    {
      name: 'check-state',
      input: { code: 'window.localStorage.getItem("token") !== null' },
      description: 'Check auth state',
    },
    {
      name: 'scroll-position',
      input: { code: '({ x: window.scrollX, y: window.scrollY })' },
      description: 'Get scroll position',
    },
  ],
  invalidExamples: [
    { name: 'missing-code', input: {}, error: 'code is required' },
  ],
  hints: '"code" (returns result) | see: console, snapshot',
})

export const fetchUrl = endpoint({
  path: '/fetch',
  method: 'POST',
  summary: 'Fetch a URL from within the tab context',
  description: `Fetch a URL from within the browser tab's context. Essential for accessing blob: URLs
which are only valid in the tab that created them.

Returns the content as base64 with MIME type. Works with:
- blob: URLs (e.g., blob:https://example.com/abc-123)
- data: URLs (returned as-is)
- Regular http/https URLs (fetched from tab's origin)

Response: { success: true, data: { mimeType, base64, size, url } }

Use this when you see a blob URL in the DOM and need to access its content.`,
  category: 'debug',
  input: s.object({
    url: s.string.describe('The URL to fetch (blob:, data:, http:, https:)'),
    window: s.string.describe('Target window ID').optional,
  }),
  examples: [
    {
      name: 'fetch-blob',
      input: { url: 'blob:https://example.com/abc-123-def' },
      description: 'Fetch a blob URL created by the page',
    },
    {
      name: 'fetch-image',
      input: { url: 'https://example.com/image.png' },
      description: 'Fetch an image from the page origin',
    },
  ],
  invalidExamples: [
    { name: 'missing-url', input: {}, error: 'url is required' },
  ],
})

export const call = endpoint({
  path: '/call',
  method: 'POST',
  summary: 'Call a method or get a property on an element',
  description: `Call a method or access a property on an element by selector. Convenience wrapper around /eval.

This avoids writing querySelector boilerplate. Two modes:
- With args (even empty []): Calls element.method(...args)
- Without args: Returns element.property value

Return value is JSON-serialized. Promises are awaited.

Response: { success: true, data: <return value> }`,
  category: 'interaction',
  input: s.object({
    ref: s.string.describe('Ref ID from /tree output (e.g., 1, 42) - preferred for efficiency').optional,
    selector: s.string.describe('CSS selector of the element').optional,
    method: s.string.describe('Method name to call or property name to get'),
    args: s
      .array(s.any)
      .describe('Arguments to pass (omit to get property value)').optional,
    window: s.string.describe('Target window ID').optional,
  }),
  examples: [
    // Property access (no args)
    {
      name: 'by-ref',
      input: { ref: '42', method: 'value' },
      description: 'Get property by ref ID',
    },
    {
      name: 'get-value',
      input: { selector: '#email', method: 'value' },
      description: 'Get input value',
    },
    {
      name: 'get-checked',
      input: { selector: '#agree', method: 'checked' },
      description: 'Get checkbox state',
    },
    {
      name: 'get-inner-html',
      input: { selector: '#content', method: 'innerHTML' },
      description: 'Get element HTML',
    },
    {
      name: 'get-dataset',
      input: { selector: '#item', method: 'dataset' },
      description: 'Get data attributes',
    },
    {
      name: 'get-open',
      input: { selector: 'dialog', method: 'open' },
      description: 'Check if dialog is open',
    },
    // Method calls (with args, even empty)
    {
      name: 'show-popover',
      input: { selector: '#my-popover', method: 'showPopover', args: [] },
      description: 'Show a popover element',
    },
    {
      name: 'hide-popover',
      input: { selector: '#my-popover', method: 'hidePopover', args: [] },
      description: 'Hide a popover element',
    },
    {
      name: 'play-video',
      input: { selector: 'video', method: 'play', args: [] },
      description: 'Play a video element',
    },
    {
      name: 'focus',
      input: { selector: '#email', method: 'focus', args: [] },
      description: 'Focus an input element',
    },
    {
      name: 'scroll-into-view',
      input: {
        selector: '#section',
        method: 'scrollIntoView',
        args: [{ behavior: 'smooth' }],
      },
      description: 'Scroll with options',
    },
    {
      name: 'set-attribute',
      input: {
        selector: '#btn',
        method: 'setAttribute',
        args: ['disabled', 'true'],
      },
      description: 'Set an attribute',
    },
    {
      name: 'get-bounding-rect',
      input: { selector: '#box', method: 'getBoundingClientRect', args: [] },
      description: 'Get element geometry',
    },
  ],
  invalidExamples: [
    {
      name: 'missing-target',
      input: { method: 'click' },
      error: 'ref or selector is required',
    },
    {
      name: 'missing-method',
      input: { selector: '#btn' },
      error: 'method is required',
    },
  ],
  hints: '@ref or "selector" <method>, --args [...]  | see: eval, inspect',
})

// ============================================
// Screenshots
// ============================================

export const screenshot = endpoint({
  path: '/screenshot',
  method: 'POST',
  summary: 'Capture a screenshot',
  description: `Capture the page or a specific element as PNG/WebP/JPEG.

Works automatically in the Haltija Desktop app. In browser widget mode, captures viewport only.

**\`canvas\` — capture a <canvas> directly (best for 3D / render-to-texture).** Pass a selector and
haltija reads the canvas's own pixels via toDataURL instead of capturing the screen. That means:
exact pixels at native resolution, **no screen-share grant**, no Electron requirement, and it works
even when the canvas is scrolled out of view or the tab isn't frontmost. Ideal for a WebGL scene
(Babylon/three.js) or a UI rendered into a texture.

Caveat it handles for you: a WebGL context clears its drawing buffer after compositing unless
created with \`{ preserveDrawingBuffer: true }\`, so a naive toDataURL can silently return a BLANK
image. Haltija samples the result and returns a \`warning\` explaining that (rather than handing you
an empty picture). A canvas tainted by cross-origin content returns a clear error, not a crash.

When file=true (default from CLI), saves to <tmpdir>/haltija-screenshots/ and returns the file path.
Artifacts older than 24h (and beyond the most recent 200) are pruned automatically.
When file=false, returns base64 data URL in response JSON.

**\`displaySurface\` — what the user ACTUALLY shared.** On the \`source: "getDisplayMedia"\` path (the
🖥-button grant), the picker only *defaults* to the current tab; the user can pick anything, and the
grant lasts for the session. So a wrong pick means every later capture returns the wrong surface,
confidently, until it is re-picked (click 🖥 twice).

| \`displaySurface\` | meaning |
|---|---|
| \`"browser"\` | a tab — the expected case, no warning |
| \`"window"\` | a WINDOW, not this tab — carries a \`warning\`; the pixels are that window |
| \`"monitor"\` | a WHOLE MONITOR — carries a \`warning\`; may include other apps, won't follow the page |
| \`null\` | this browser does not report it. **Not a pass** — it means unchecked |

If a warning is present, do not reason about layout from that image. Note \`"browser"\` means "a tab",
not necessarily *your* tab: confirming that needs \`setCaptureHandleConfig()\`, which mutates
document-level state on the page the widget is injected into, and an injected tool should not
quietly change its host's configuration.

The Electron desktop app uses native \`capturePage\` instead and needs no grant, so none of this
applies there.

Response: { success, path?, image?, width, height, source, displaySurface?, canvas?, warning? }`,
  category: 'debug',
  input: s.object({
    ref: s.string.describe('Ref ID from /tree output - capture specific element').optional,
    selector: s.string.describe('Element to capture (omit for full page)')
      .optional,
    canvas: s.string.describe('Selector for a <canvas> — read its pixels directly (WebGL/2D). Exact pixels, no screen-share grant, works off-screen. PIERCES SHADOW DOM: accepts `host >>> canvas`, a plain selector (light DOM then shadow roots), a host element, or an EMPTY string to capture the largest canvas on the page. Best for 3D scenes and render-to-texture UI.').optional,
    format: s.string.describe('Image format: png (default), webp, or jpeg').optional,
    quality: s.number.describe('Quality for lossy formats (webp/jpeg). Either scale works: 0-1 (canvas-native) or 0-100 (percentage); anything above 1 is read as a percentage and clamped. Ignored for png.').optional,
    scale: s.number.describe('Scale factor (default 1)').optional,
    maxWidth: s.number.describe('Max width in pixels').optional,
    maxHeight: s.number.describe('Max height in pixels').optional,
    window: s.string.describe('Target window ID').optional,
    chyron: s.boolean.describe('Burn page title, URL, timestamp into image (default true, set false for clean screenshot)').optional,
    delay: s.number.describe('Wait ms before capturing (e.g. 1000 to let page settle after navigation)').optional,
    file: s.boolean.describe('Save to disk and return file path instead of data URL (default true — pass false for base64)').optional,
    schematic: s.boolean.describe('Return a schematic of the page INSTEAD of pixels, even when real capture is available. Cheaper, deterministic, and carries the contrast audit; canvases are still embedded as real pixels.').optional,
    fallback: s.boolean.describe('When no pixel capture is available, return a labelled SCHEMATIC of the page instead of failing (default true; canvases are embedded as real pixels since they need no permission). Pass false to hard-fail instead.').optional,
  }),
  examples: [
    { name: 'full-page', input: {}, description: 'Capture entire page with chyron showing URL/title' },
    {
      name: 'by-ref',
      input: { ref: '42' },
      description: 'Capture element by ref ID',
    },
    {
      name: 'element',
      input: { selector: '#chart' },
      description: 'Capture specific element',
    },
    {
      name: 'thumbnail',
      input: { scale: 0.5, maxWidth: 400 },
      description: 'Small thumbnail',
    },
    {
      name: 'clean',
      input: { chyron: false },
      description: 'Clean screenshot without burned-in metadata',
    },
  ],
  hints: '[selector], --format webp, --scale 0.5, --maxWidth 800 | see: highlight, snapshot',
})

// ============================================
// Selection Tool
// ============================================
//
// Interactive selection lets users point at elements instead of writing selectors.
// Consolidated endpoint: /select with action parameter

export const select = endpoint({
  path: '/select',
  method: 'POST',
  summary: 'Interactive element selection',
  description: `Let user point at elements on the page instead of writing selectors.

Actions:
- start: Begin selection mode (user can draw a rectangle)
- result: Get elements from completed selection
- cancel: Exit selection mode without capturing
- clear: Clear stored selection result
- status: Check if selection is active

Workflow: start → (user draws region) → result → use returned selectors`,
  category: 'selection',
  input: s.object({
    action: s
      .enum(['start', 'result', 'cancel', 'clear', 'status'] as const)
      .describe('Selection action to perform (default: result)').optional,
    window: s.string.describe('Target window ID').optional,
  }),
  examples: [
    {
      name: 'start',
      input: { action: 'start' },
      description: 'Begin selection mode',
    },
    {
      name: 'result',
      input: { action: 'result' },
      description: 'Get selected elements',
    },
    {
      name: 'status',
      input: { action: 'status' },
      description: 'Check if selection is active',
    },
  ],
})

// Legacy endpoints for backwards compatibility (deprecated)
export const selectStart = endpoint({
  path: '/select/start',
  method: 'POST',
  summary: '[Deprecated] Use /select with action:"start"',
  description: 'Deprecated: Use POST /select {"action":"start"} instead.',
  category: 'selection',
  input: s.object({}),
})

export const selectCancel = endpoint({
  path: '/select/cancel',
  method: 'POST',
  summary: '[Deprecated] Use /select with action:"cancel"',
  description: 'Deprecated: Use POST /select {"action":"cancel"} instead.',
  category: 'selection',
  input: s.object({}),
})

export const selectStatus = endpoint({
  path: '/select/status',
  method: 'GET',
  summary: '[Deprecated] Use /select with action:"status"',
  description: 'Deprecated: Use POST /select {"action":"status"} instead.',
  category: 'selection',
})

export const selectResult = endpoint({
  path: '/select/result',
  method: 'GET',
  summary: '[Deprecated] Use /select with action:"result"',
  description: 'Deprecated: Use POST /select {"action":"result"} instead.',
  category: 'selection',
})

export const selectClear = endpoint({
  path: '/select/clear',
  method: 'POST',
  summary: '[Deprecated] Use /select with action:"clear"',
  description: 'Deprecated: Use POST /select {"action":"clear"} instead.',
  category: 'selection',
  input: s.object({}),
})

// ============================================
// Windows / Tabs
// ============================================
//
// Multi-window support. Use /windows to list connected browsers/tabs.
// Desktop app: can open/close/focus tabs directly.
// Browser widget: each tab with widget injected appears as a window.

export const map = endpoint({
  path: '/map',
  method: 'POST',
  summary: 'Affordance map — what can be interacted with, and what it is wired to',
  description: `Returns a map of the page's affordances. Two tiers, and the difference matters:

**Native (\`source: "tosi-agent"\`).** haltija reads the contract tosijs ships: the surface's
\`version\`, \`exposure\` and \`writable\`. A read-only surface is reported as read-only, an empty
\`'closed'\` surface comes with a hint for the app's author, and a surface version haltija does not
read produces a \`warning\` and \`agentSurfaceVersion\` rather than a blank map passed off as a
success. When the page
exposes an agent surface at
\`globalThis.tosiAgent\` (a tosijs app calling \`enableAgentInterface()\`), the map is the app's OWN
wiring records. That carries what the DOM cannot: which state path each control is bound to and in
which **direction** — \`⟷\` two-way (user-writable), \`⟵\` bound-to-DOM (display only), absent
(static) — plus the handler path each event calls, and the list of callable actions.

With that you can act through paths instead of synthesized input:
\`hj eval "tosiAgent.write('app.filter', 'milk')"\` or \`tosiAgent.call('app.addItem')\`.

**Fallback (\`source: "dom"\`)** — any other page, reconstructed from tags/roles/labels/state, each
node carrying a haltija \`ref\` for \`hj click <ref>\`. Deliberately approximate: it has NO binding
provenance, because that information does not exist in the DOM. Always check \`source\` before
trusting the map as wiring rather than as a guess.

Cheaper and more stable than a screenshot for deciding what to do next: no fonts, themes, viewport
or animation timing, and structure (nesting) is carried for free.

A node may carry **\`smallTarget\`** — an interactive control below WCAG 2.5.8's 24x24 CSS px minimum
(44x44 is the AAA / Apple / Material recommendation), reported as e.g.
\`"16x16 (WCAG 2.5.8 needs 24x24; 44x44 recommended)"\` and drawn as an amber bar along the bottom
edge of the schematic. Inline links inside a sentence are exempt, per the spec — they are sized by
their text, and flagging them would fire on every paragraph.

With \`image\` and \`file\` (both default true), the response carries **\`legendPath\`**: a sibling
\`*.legend.json\` written beside the image, holding a flat \`ref -> facts\` index of the ref-bearing
nodes. The image says WHERE and WHICH, the legend says WHAT — which is what makes it safe to stop
cramming captions into boxes too small to hold them. Read the number off the picture, look it up
there.

A node may carry **\`zeroSize: true\`** — a real, operable control that occupies no box. The standard
accessible pattern for file inputs and custom checkboxes is a 0x0 \`<input>\` driven by a \`<label>\`,
so its coordinates are meaningless and clicking it directly may do nothing: click the associated
\`<label>\` instead. Genuinely hidden elements (\`display:none\`, hidden ancestor) are excluded
entirely, so \`zeroSize\` always means *operable but invisible*, never *not there*.

**Where the walk STOPS — an element with no children may not be empty.** A childless node in
\`nodes\` reads exactly like a genuinely empty element, and the two are worth telling apart:

- **Open shadow roots ARE traversed** (since 1.12.0) — shadow content appears under its host. But a
  **closed** shadow root (\`attachShadow({mode:'closed'})\`) is invisible to any script, so its host
  is reported childless and nothing can change that.
- **Iframes are NOT traversed here** — an \`<iframe>\` has no element children, so it is always a
  leaf in the map. \`/tree\` pierces same-origin frames (\`pierceFrames\`, default true). Where the
  frame has its own widget it also registers as a separate window: see \`/windows\` for a
  \`windowType: "iframe"\` entry and target it with \`window\`.
- **Opaque content** — \`<canvas>\`, \`<video>\`, images. There is nothing inside to report.
- **\`maxNodes\` truncation** (default 400) sets \`truncated: true\` alongside \`nodes\` (so on the
  map itself — top level for JSON, under \`map\` with \`--image\`); subtrees past the cap are simply
  absent. Check that flag before reading a short map as a small page.

So: when a node looks empty and you expected content, reach for \`hj tree --shadow --frames\` (which
pierces more) or \`hj map --image\` (which shows you the box that is there).`,
  category: 'dom',
  input: s.object({
    global: s.string.describe("Global to probe for the agent surface (default 'tosiAgent')").optional,
    maxNodes: s.number.describe('Cap on DOM-fallback nodes (default 400)').optional,
    image: s.boolean.describe('Also render the map as a schematic PNG (rasterized). NOTE: response.nodes is a TREE (recurse into .children — a <ul> holds its <li>s, a custom element holds its shadow content) while response.legend is a FLAT ref->facts index of only the ref-bearing nodes, so the two legitimately contain different sets. Vision cost scales with PIXELS, roughly (w*h)/750 for Claude — there is NO fixed floor, so a small or size-capped schematic can be very cheap (a 491x480 one is ~314 tokens; with maxWidth 200, ~52). ~1600 is the practical ceiling, since larger images are downscaled before tokenisation. response.cost reports approxJsonTokens and approxImageTokens for THIS page — compare those rather than assuming.').optional,
    scale: s.number.describe('Device-pixel scale for the schematic image (default 1). Raise it to make the captions legible to a vision model on a dense page.').optional,
    // These four reach `rasterizeSchematic`, which has honoured them since 1.11.x — but they were
    // never DECLARED here, so the router dropped them before the handler ran and `/map` returned a
    // byte-identical full-size PNG for `{maxWidth:300, maxHeight:300, format:'jpeg'}`, with a 200.
    // The rasterizer fix was real and, on this path, entirely dead. Same shape as a CLI flag that
    // exists in the help text and in no parser: two registries, one updated.
    layout: s.string.describe("Schematic layout: 'auto' (default), 'geometric' (boxes at true page coordinates) or 'structural' (nested stacked boxes). 'auto' picks geometric when most nodes carry bounds — which they do for a DOM map, but never for the tosi-agent tier, which describes wiring and has no geometry. The response reports which was used in `layout` and the evidence in `boundsCoverage`. Geometric schematics are drawn by tosijs-floorplan from haltija's map; when the drawing can't be trusted to say something (nothing could be drawn for the region, or a tosi-agent map with no affordance evidence), the response carries floorplan's `note`.").optional,
    fullPage: s.boolean.describe('Draw the WHOLE document rather than just the viewport (default false). The schematic is laid out at real page coordinates, so a long page becomes a tall thin strip — 1126x22304 is a 1:20 ratio that no downscaling makes readable. Ask for it only when you need the parts that are off screen.').optional,
    maxWidth: s.number.describe('Max width in pixels for the schematic image (aspect ratio preserved)').optional,
    maxHeight: s.number.describe('Max height in pixels for the schematic image (aspect ratio preserved)').optional,
    format: s.string.describe('Schematic image format: png (default), webp, or jpeg').optional,
    quality: s.number.describe('Quality for lossy formats (webp/jpeg). Either scale works: 0-1 (canvas-native) or 0-100 (percentage); anything above 1 is read as a percentage and clamped. Ignored for png.').optional,
    file: s.boolean.describe('With image: save the PNG under <tmpdir>/haltija-schematics and return its path in `path` (default true). Schematics older than 24h (and beyond the most recent 200) are pruned automatically. Pass false for a base64 data URL — note that is ~700KB of stdout and earns no vision-token discount unless something turns it back into an image.').optional,
    window: s.string.describe('Target window ID').optional,
  }),
  examples: [
    { name: 'map', input: {}, description: 'Affordance map of the focused tab' },
  ],
  hints: '--image, --scale N, --data-url, --global, --max-nodes N | see: tree, query, inspect',
})

export const windows = endpoint({
  path: '/windows',
  method: 'GET',
  summary: 'List connected windows',
  description: `Returns all connected browser windows/tabs with IDs, URLs, and titles.

Response: { windows: [{ id, url, title, focused, active, hidden, windowType }], tabs, count, ready, hint }

The array is **\`windows\`**, not \`tabs\` — it includes popups (\`windowType: "popup"\`) and
iframes (\`"iframe"\`), not only tabs. Because the CLI command is \`hj tabs\`, \`d['tabs']\` is the
natural first guess and used to KeyError, so **\`tabs\` is also sent as an alias** of the same
array. Prefer \`windows\`; \`tabs\` exists so the obvious guess works.

Only real tabs can be the target of an UNTARGETED command — a popup or iframe never becomes
\`focused\`, so a page opening a popup cannot silently re-route your commands.

\`active\` and \`hidden\` are exact inverses, and BOTH are sent on purpose: /status historically
emitted only \`hidden\` and /windows only \`active\`, so code moving between the two silently
inverted its own meaning. Read either; never infer one endpoint's polarity from the other.

Use window IDs in other endpoints (e.g., /click, /tree) to target specific tabs.

**\`ready\` is the signal to gate a test lane on, not "is the server up".** A server can be running
with zero connected tabs — it answers /status 200 but there is nothing to drive, and a lane that
adopts it fails later on a confusing timeout. \`ready\` is true when at least one top-level tab is
connected. (Hidden tabs count as ready — they're reachable, just possibly stale; see the hidden-tab
warning.) \`hj doctor\` checks this and exits non-zero, so a lane can fail fast on the real cause.`,
  category: 'windows',
  hints: '--json | see: tabs-open, tabs-close, tabs-focus, status',
})

export const tabsOpen = endpoint({
  path: '/tabs/open',
  method: 'POST',
  summary: 'Open a new tab',
  description: `Opens a new tab with optional URL. If url is omitted, opens a blank tab.

**In the Haltija desktop app** the new tab gets the widget auto-injected, so it's immediately
controllable. **Anywhere else** (widget injected into a normal browser via bookmarklet/dev-server)
there is no tab API, so this falls back to \`window.open()\` — the new tab is a plain browser tab
with NO widget unless its own page injects one. In that case the response has \`fallback: true\`
plus a \`reason\`, and a top-level \`warning\`: the tab will NOT appear in \`hj tabs\` and hj commands
cannot reach it (they go to the focused widget tab). To control it, inject the widget on that page
(e.g. HALTIJA_DEV / haltijaDev) or use the desktop app.`,
  category: 'windows',
  input: s.object({
    url: s.string.describe('URL to open').optional,
  }),
  examples: [
    { name: 'blank', input: {}, description: 'Open blank tab' },
    {
      name: 'with-url',
      input: { url: 'https://example.com' },
      description: 'Open tab with URL',
    },
  ],
  hints: '[url] | see: tabs-focus, tabs-close, windows',
})

export const tabsClose = endpoint({
  path: '/tabs/close',
  method: 'POST',
  summary: 'Close a tab',
  description: `Desktop app only. Closes the specified tab by window ID.

Get window IDs from /windows endpoint.`,
  category: 'windows',
  input: s.object({
    window: s.string.describe('Window ID to close'),
  }),
  examples: [
    {
      name: 'close',
      input: { window: 'window-abc123' },
      description: 'Close specific tab',
    },
  ],
  invalidExamples: [
    { name: 'missing-window', input: {}, error: 'window is required' },
  ],
  hints: '<window-id> | see: windows, tabs-focus, tabs-open',
})

export const tabsFocus = endpoint({
  path: '/tabs/focus',
  method: 'POST',
  summary: 'Focus a tab (route untargeted commands to it)',
  description: `Make the given tab the target of untargeted commands. This is a server-side
routing change, not a browser action: because it never dispatches to the target tab it cannot time
out, even when that tab is hidden.

**In the Haltija desktop app it also physically raises the tab**, best-effort: the request goes to a
tab that is awake, which asks the app's main process to bring the target forward — so a sleeping tab
gets raised without having to run anything itself. Outside the desktop app a background browser tab
cannot be raised remotely, so focus is routing-only there. After this, commands without a \`window\`/\`--window\` go to this tab until you
focus another or physically switch tabs in the browser. To pin a single command instead, use
\`--window <id>\`. If the tab is hidden the response includes a warning (a backgrounded tab's results
can be stale). Returns \`{ success, focused, active, title }\`.`,
  category: 'windows',
  input: s.object({
    window: s.string.describe('Window ID to focus'),
  }),
  examples: [
    {
      name: 'focus',
      input: { window: 'window-abc123' },
      description: 'Route untargeted commands to this tab',
    },
  ],
  hints: '<window-id> | see: windows, tabs-close, tabs-open',
})

// ============================================
// Recording & Testing
// ============================================
//
// Consolidated recording endpoint with action parameter

export const recording = endpoint({
  path: '/recording',
  method: 'POST',
  summary: 'Record user actions and generate tests',
  description: `Record user interactions and convert them to runnable tests.

**Cross-page recording**: Recordings now survive page navigations! The server tracks
the recording session by window ID, so you can record a multi-page flow (e.g., login → dashboard).

Actions:
- start: Begin capturing user interactions (survives page navigations)
- stop: Stop capturing, returns all recorded events including from previous pages
- status: Check if recording is active and get event count
- generate: Convert recording to JSON test format
- list: List all saved recordings (with index numbers for replay)
- replay: Replay a saved recording by index or ID

Workflow: start → (user interacts, navigates pages) → stop → list → replay`,
  category: 'recording',
  input: s.object({
    action: s
      .enum(['start', 'stop', 'status', 'generate', 'list', 'replay'] as const)
      .describe('Recording action to perform'),
    name: s.string.describe('Test name (for generate action)').optional,
    id: s.union([s.string, s.number]).describe('Recording ID or index number (for replay action)').optional,
    window: s.string.describe('Target window ID').optional,
  }),
  examples: [
    {
      name: 'start',
      input: { action: 'start' },
      description: 'Begin recording (survives page navigations)',
    },
    {
      name: 'stop',
      input: { action: 'stop' },
      description: 'Stop and get all events',
    },
    {
      name: 'status',
      input: { action: 'status' },
      description: 'Check recording status and event count',
    },
    {
      name: 'generate',
      input: { action: 'generate', name: 'Login flow' },
      description: 'Generate test from recording',
    },
    {
      name: 'list',
      input: { action: 'list' },
      description: 'List saved recordings with indices',
    },
    {
      name: 'replay by index',
      input: { action: 'replay', id: '0' },
      description: 'Replay most recent recording',
    },
    {
      name: 'replay by ID',
      input: { action: 'replay', id: 'rec_123456_abc' },
      description: 'Replay recording by ID',
    },
  ],
  hints: 'start, stop, list, replay <id|index> | see: test-run, events',
})

// Legacy endpoints for backwards compatibility (deprecated)
export const recordingStart = endpoint({
  path: '/recording/start',
  method: 'POST',
  summary: '[Deprecated] Use /recording with action:"start"',
  description: 'Deprecated: Use POST /recording {"action":"start"} instead.',
  category: 'recording',
  input: s.object({
    name: s.string.describe('Recording/test name').optional,
  }),
})

export const recordingStop = endpoint({
  path: '/recording/stop',
  method: 'POST',
  summary: '[Deprecated] Use /recording with action:"stop"',
  description: 'Deprecated: Use POST /recording {"action":"stop"} instead.',
  category: 'recording',
  input: s.object({}),
})

export const recordingGenerate = endpoint({
  path: '/recording/generate',
  method: 'POST',
  summary: '[Deprecated] Use /recording with action:"generate"',
  description: 'Deprecated: Use POST /recording {"action":"generate"} instead.',
  category: 'recording',
  input: s.object({
    // NINE fields are read by the handler; only `name` was declared. tosijs-schema 1.1.3 did not
    // enforce `additionalProperties: false`, so the other eight silently worked and nobody noticed
    // — the e2e case for this endpoint passes `events` and had been green for months. Upgrading to
    // 1.5.1, which does enforce it, turned "undeclared but working" into a 400.
    //
    // This is the MIRROR of the class fixed elsewhere this release. `handler-forwarding.test.ts`
    // asserts every DECLARED parameter reaches the widget; nothing asserted that every parameter
    // the handler READS is declared. Same family, opposite direction, and only a dependency bump
    // exposed it.
    name: s.string.describe('Test name').optional,
    events: s.array(s.any).describe('Semantic events to convert. Omit to use the server-side event buffer (see `since`).').optional,
    since: s.number.describe('When reading from the event buffer, only events after this timestamp').optional,
    url: s.string.describe('Starting URL for the generated test (defaults to the first navigation event)').optional,
    description: s.string.describe('Test description').optional,
    tags: s.array(s.string).describe('Tags to attach to the generated test').optional,
    createdBy: s.string.describe("Author recorded in the test ('human' by default)").optional,
    addAssertions: s.boolean.describe('Infer assertions from the events (default true)').optional,
    suggestAssertions: s.boolean.describe('Append suggested assertions at the end (default false)').optional,
    minDelay: s.number.describe('Drop inter-step delays shorter than this many ms').optional,
  }),
})

export const recordings = endpoint({
  path: '/recordings',
  method: 'GET',
  summary: '[Deprecated] Use /recording with action:"list"',
  description: 'Deprecated: Use POST /recording {"action":"list"} instead.',
  category: 'recording',
})

export const testRun = endpoint({
  path: '/test/run',
  method: 'POST',
  summary: 'Run a JSON test',
  description: `Execute a test defined in Haltija JSON format.

Test structure:
{
  "version": 1,
  "name": "Login flow",
  "url": "http://localhost:3000/login",
  "steps": [
    { "action": "type", "selector": "#email", "text": "user@example.com" },
    { "action": "type", "selector": "#password", "text": "secret123" },
    { "action": "click", "selector": "button[type=submit]" },
    { "action": "assert", "assertion": { "type": "url", "pattern": "/dashboard" } }
  ]
}

Step actions: ${STEP_ACTIONS_FOR_SCHEMA}

Output formats:
- json: Structured result with step-by-step details
- github: Annotations for GitHub Actions + markdown summary
- human: Colored terminal output`,
  category: 'testing',
  input: s.object({
    test: s.any.describe('Test object with steps'),
    format: s
      .enum(['json', 'github', 'human'] as const)
      .describe(
        'Output format: json (structured), github (annotations + summary), human (readable)',
      ).optional,
    stepDelay: s.number.describe('Milliseconds between steps (default 100)')
      .optional,
    timeout: s.number.describe('Milliseconds timeout per step (default 5000)')
      .optional,
    stopOnFailure: s.boolean.describe('Stop on first failure (default true)')
      .optional,
    patience: s.number.describe('Total failures allowed before giving up (0 = use stopOnFailure, default 0)').optional,
    patienceStreak: s.number.describe('Consecutive failures to bail immediately (default 2)').optional,
    timeoutBonusMs: s.number.describe('Ms added/removed from timeout on success/failure, capped at initial (default 1000)').optional,
  }),
  examples: [
    {
      name: 'simple-test',
      input: {
        test: {
          version: 1,
          name: 'Click button',
          url: 'http://localhost:3000',
          steps: [
            { action: 'click', selector: '#submit' },
            {
              action: 'assert',
              assertion: { type: 'exists', selector: '.success' },
            },
          ],
        },
      },
      description: 'Simple click and verify',
    },
    {
      name: 'github-output',
      input: {
        test: {
          version: 1,
          name: 'Test',
          url: 'http://localhost:3000',
          steps: [],
        },
        format: 'github',
      },
      description: 'Get GitHub Actions format',
    },
  ],
})

export const testSuite = endpoint({
  path: '/test/suite',
  method: 'POST',
  summary: 'Run multiple tests',
  description: `Execute a suite of tests, optionally stopping on first failure.

Input: { tests: [test1, test2, ...], format?, stopOnFailure? }

Response includes per-test results and overall summary.`,
  category: 'testing',
  input: s.object({
    tests: s.array(s.any).describe('Array of test objects'),
    format: s
      .enum(['json', 'github', 'human'] as const)
      .describe(
        'Output format: json (structured), github (annotations + summary), human (readable)',
      ).optional,
    testDelay: s.number.describe('Milliseconds between tests (default 500)')
      .optional,
    stepDelay: s.number.describe('Milliseconds between steps (default 100)')
      .optional,
    timeout: s.number.describe('Milliseconds timeout per step (default 5000)')
      .optional,
    stopOnFailure: s.boolean.describe(
      'Stop on first failure (default false for suites)',
    ).optional,
    patience: s.number.describe('Total failures allowed per test before giving up (0 = use stopOnFailure, default 0)').optional,
    patienceStreak: s.number.describe('Consecutive failures to bail immediately (default 2)').optional,
    timeoutBonusMs: s.number.describe('Ms added/removed from timeout on success/failure, capped at initial (default 1000)').optional,
  }),
  examples: [
    {
      name: 'two-tests',
      input: {
        tests: [
          {
            version: 1,
            name: 'Login',
            url: 'http://localhost:3000/login',
            steps: [],
          },
          {
            version: 1,
            name: 'Dashboard',
            url: 'http://localhost:3000/dashboard',
            steps: [],
          },
        ],
        stopOnFailure: false,
      },
      description: 'Run two tests, continue on failure',
    },
  ],
})

export const testValidate = endpoint({
  path: '/test/validate',
  method: 'POST',
  summary: 'Validate test without running',
  description: `Check that a test is well-formed and all selectors exist on the current page.

Use this to pre-check tests before running. Returns validation errors without executing steps.

Response: { valid: boolean, issues: [{ step, selector, error }], stepCount }`,
  category: 'testing',
  input: s.object({
    test: s.any.describe('Test object to validate'),
  }),
  examples: [
    {
      name: 'validate',
      input: {
        test: {
          version: 1,
          name: 'Test',
          url: 'http://localhost:3000',
          steps: [{ action: 'click', selector: '#btn' }],
        },
      },
      description: 'Validate test before running',
    },
  ],
})

// ============================================
// Snapshots
// ============================================
//
// Snapshots capture full page state for debugging. Useful after test failures
// or when you need to understand what went wrong.

export const snapshot = endpoint({
  path: '/snapshot',
  method: 'POST',
  summary: 'Capture page snapshot',
  description: `Capture current page state for debugging.

Includes: DOM tree, console logs, viewport size, scroll position, URL, timestamp.

Response: { snapshot: { url, title, viewport, dom, console, timestamp } }

Great for debugging test failures - call this when something goes wrong.`,
  category: 'debug',
  input: s.object({
    trigger: s.string.describe(
      'What triggered the snapshot (e.g., "manual", "test-failure")',
    ).optional,
    context: s.any.describe('Additional context about the snapshot').optional,
  }),
  examples: [
    {
      name: 'manual',
      input: { trigger: 'manual' },
      description: 'Manual debug snapshot',
    },
    {
      name: 'test-fail',
      input: {
        trigger: 'test-failure',
        context: { step: 3, error: 'Element not found' },
      },
      description: 'Capture after test failure',
    },
  ],
})

// ============================================
// Video Capture
// ============================================
//
// Record the browser tab as video (WebM). Requires the Haltija Desktop app (Electron).
// Uses desktopCapturer + MediaRecorder for native video encoding.

export const videoStart = endpoint({
  path: '/video/start',
  method: 'POST',
  summary: 'Start video recording',
  description: `Start recording the browser tab as WebM video. Requires the Haltija Desktop app.

The recording saves to <tmpdir>/haltija-videos/ when stopped. Max duration is capped to prevent runaway recordings.
Recordings older than 24h (and beyond the most recent 20) are pruned automatically — a lower cap
than the other artifacts because video files are orders of magnitude larger. Copy anything you
want to keep out of that directory.

Response: { success, recordingId }`,
  category: 'debug',
  input: s.object({
    maxDuration: s.number.describe('Max recording duration in seconds (default 60, max 300)').optional,
    window: s.string.describe('Target window ID').optional,
  }),
  examples: [
    { name: 'start', input: {}, description: 'Start recording active tab' },
    { name: 'long', input: { maxDuration: 120 }, description: 'Record up to 2 minutes' },
  ],
  hints: '--maxDuration 120 | see: video-stop, video-status, screenshot',
})

export const videoStop = endpoint({
  path: '/video/stop',
  method: 'POST',
  summary: 'Stop video recording',
  description: `Stop recording and save the video file.

Response: { success, path, duration, size }`,
  category: 'debug',
  input: s.object({
    window: s.string.describe('Target window ID').optional,
  }),
  examples: [
    { name: 'stop', input: {}, description: 'Stop recording and get file path' },
  ],
  hints: '| see: video-start, video-status',
})

export const videoStatus = endpoint({
  path: '/video/status',
  method: 'GET',
  summary: 'Check video recording status',
  description: `Check if video recording is active.

Response: { recording, recordingId?, duration?, window? }`,
  category: 'debug',
  input: s.object({}),
  examples: [
    { name: 'check', input: {}, description: 'Check recording state' },
  ],
  hints: '| see: video-start, video-stop',
})

// ============================================
// Dialog Handling
// ============================================
//
// Native browser dialogs (alert, confirm, prompt) block execution and are invisible to agents.
// These endpoints let agents configure auto-response policies and see dialog history.

export const dialogConfigure = endpoint({
  path: '/dialog/configure',
  method: 'POST',
  summary: 'Configure native dialog auto-response policy',
  description: `Set how native browser dialogs (alert, confirm, prompt) are handled.

By default, Haltija intercepts all native dialogs and auto-responds:
- alert: dismissed immediately
- confirm: accepted (returns true)
- prompt: dismissed (returns null)

"show" (any of the three) passes the dialog through to the person at the page instead: it is still
recorded and reported, with the person's answer. Use it when a human is using a page the dev channel
is injected into. Do not use it while an agent drives the page: a native modal blocks the page, and
the agent cannot see or answer it. Unknown values are refused, not ignored. The policy lives in the
tab and resets when the page reloads.

Configure the policy **before** triggering actions that cause dialogs.
Each dialog is logged and reported via the dialog/opened push event.

Response: { success, data: { policy: { alert, confirm, prompt, beforeunload } } }; an unknown value is { success: false, error }`,
  category: 'dialog',
  input: s.object({
    alert: s.string.describe('"dismiss" or "show" (pass through to the person)').optional,
    confirm: s.string.describe('"accept", "dismiss" or "show"').optional,
    prompt: s.any.describe('"dismiss", "show", or { "response": "text" } to auto-fill').optional,
    beforeunload: s.string.describe('"allow" or "block" — controls page unload').optional,
    window: s.string.describe('Target window ID').optional,
  }),
  examples: [
    {
      name: 'accept-confirms',
      input: { confirm: 'accept' },
      description: 'Auto-accept all confirm dialogs',
    },
    {
      name: 'dismiss-confirms',
      input: { confirm: 'dismiss' },
      description: 'Auto-dismiss (cancel) all confirm dialogs',
    },
    {
      name: 'auto-fill-prompt',
      input: { prompt: { response: 'my answer' } },
      description: 'Auto-fill prompt dialogs with text',
    },
    {
      name: 'show-alerts',
      input: { alert: 'show' },
      description: 'Let alerts through to a person using the page',
    },
  ],
  cli: {
    name: 'dialog-configure',
    args: [],
    flags: ['--alert', '--confirm', '--prompt', '--beforeunload'],
  },
})

export const dialogHistory = endpoint({
  path: '/dialog/history',
  method: 'GET',
  summary: 'Get recent dialog history',
  description: `Returns a list of recently intercepted native dialogs.

Each entry includes: type (alert/confirm/prompt), message, response given, shown (true when the
policy was "show" and the person answered), timestamp.
Buffer holds the last 50 dialogs.

Response: { success, data: { history: [{ type, message, defaultValue?, response, shown, timestamp }] } }`,
  category: 'dialog',
  cli: {
    name: 'dialog-history',
    args: [],
    isGet: true,
  },
})

// ============================================
// Status & Meta
// ============================================
//
// Use /status to check server health and browser connections.
// Use /docs for quick start, /api for full reference.

export const status = endpoint({
  path: '/status',
  method: 'GET',
  summary: 'Server status',
  description: `Returns server info and connected browser count.

Response: { serverVersion, ready, targetWindowId, windows: [...], browsers: n, desktopApp, pid, ... }

\`targetWindowId\` is the window an untargeted command would go to right now (null with none).

Use to verify the server is running — but gate a test lane on **\`ready\`**, not on the 200. A
server can be up with zero connected tabs: /status answers fine and there is still nothing to
drive, so a lane that adopts it fails later on a timeout that points at the caller's own code.
\`ready\` is true when at least one top-level tab is connected. \`hj doctor\` checks this (plus
ambiguous targeting) and exits non-zero, which is the one-command preflight for a lane.`,
  category: 'meta',
  hints: '--json | see: windows, stats, console',
})

export const version = endpoint({
  path: '/version',
  method: 'GET',
  summary: '[Deprecated] Use /status instead',
  description: `Deprecated: Version is included in /status response.`,
  category: 'meta',
})

export const docs = endpoint({
  path: '/docs',
  method: 'GET',
  summary: '[Deprecated] Use /api instead',
  description: `Deprecated: Use /api for complete API documentation.`,
  category: 'meta',
})

export const api = endpoint({
  path: '/api',
  method: 'GET',
  summary: 'Full API reference',
  description: `Complete API documentation with all endpoints.

Returns structured JSON with all endpoints, their parameters, and examples.`,
  category: 'meta',
})

export const stats = endpoint({
  path: '/stats',
  method: 'GET',
  summary: 'Efficiency and usage statistics',
  description: `Returns metrics showing Haltija's efficiency vs raw DOM events.

Response includes:
- session: { startTime, uptimeMs, uptimeFormatted }
- events: { raw, semantic, reductionPercent, byCategory }
- dom: { processed, inTree, inActionable, reductionPercent }
- refs: { assigned, resolved, stale, hitRate }
- endpoints: { [name]: { calls, success, errors, avgMs } }

Use this to verify efficiency claims (99%+ event reduction, etc.) and debug performance.`,
  category: 'meta',
})

// ============================================
// Agent Communication Endpoints (Internal)
// ============================================
// These endpoints are for CLI-to-Desktop-app communication
// and are not part of the public browser automation API.

export const sendMessage = endpoint({
  path: '/send/message',
  method: 'POST',
  summary: 'Send message to agent',
  description: `Send a plain text message to an agent running in the Desktop app.

By default, auto-submits the message (hits enter). Use submit: false to paste only.

The agent is identified by name (case-insensitive) or ID. If no agent specified,
uses the last active agent.`,
  category: 'agent',
  visibility: 'internal',
  cli: {
    name: 'send',
    args: ['agent', 'message'],
    flags: ['--no-submit'],
  },
  input: s.object({
    agent: s.string.describe('Agent name (case-insensitive)').optional,
    agentId: s.string.describe('Agent shell ID').optional,
    message: s.string.describe('Message text to send'),
    submit: s.boolean.describe('Auto-submit message (default: true)').optional,
  }),
  examples: [
    {
      name: 'basic',
      input: { agent: 'claude', message: 'Hello, how are you?' },
      description: 'Send and auto-submit a message',
    },
    {
      name: 'paste-only',
      input: { agent: 'claude', message: 'Review this code', submit: false },
      description: 'Paste message without submitting',
    },
  ],
})

export const sendSelection = endpoint({
  path: '/send/selection',
  method: 'POST',
  summary: 'Send browser selection to agent',
  description: `Send the current browser selection (from select tool) to an agent.

The selection includes element refs, selectors, and text content.
By default, auto-submits. Use submit: false to paste only.`,
  category: 'agent',
  visibility: 'internal',
  cli: {
    name: 'send-selection',
    aliases: ['send selection'],
    args: ['agent'],
    flags: ['--no-submit'],
  },
  input: s.object({
    agent: s.string.describe('Agent name (case-insensitive)').optional,
    agentId: s.string.describe('Agent shell ID').optional,
    context: s.string.describe('Additional context about the selection').optional,
    submit: s.boolean.describe('Auto-submit message (default: true)').optional,
  }),
  examples: [
    {
      name: 'basic',
      input: {},
      description: 'Send selection to last active agent',
    },
    {
      name: 'named',
      input: { agent: 'claude', context: 'These buttons need styling' },
      description: 'Send selection with context to named agent',
    },
  ],
})

export const sendRecording = endpoint({
  path: '/send/recording',
  method: 'POST',
  summary: 'Send recording to agent',
  description: `Send a recording (sequence of user actions) to an agent.

If no recording ID specified, sends the most recent recording.
By default, auto-submits. Use submit: false to paste only.`,
  category: 'agent',
  visibility: 'internal',
  cli: {
    name: 'send-recording',
    aliases: ['send recording'],
    args: ['agent'],
    flags: ['--no-submit'],
  },
  input: s.object({
    agent: s.string.describe('Agent name (case-insensitive)').optional,
    agentId: s.string.describe('Agent shell ID').optional,
    recordingId: s.string.describe('Recording ID (default: most recent)').optional,
    description: s.string.describe('Description of what the recording shows').optional,
    submit: s.boolean.describe('Auto-submit message (default: true)').optional,
  }),
  examples: [
    {
      name: 'basic',
      input: {},
      description: 'Send most recent recording to last active agent',
    },
    {
      name: 'described',
      input: { agent: 'claude', description: 'This shows the login bug' },
      description: 'Send recording with description',
    },
  ],
})

// ============================================
// All Endpoints Registry
// ============================================

/**
 * Mirror an agent's terminal session into the channel — the READ half of #37.
 *
 * A page (over the tosijs-ui tunnel, on a VR headset) can watch the agent work. Read-only and
 * opt-in by construction; see src/tmux-session.ts for why both of those are security properties
 * rather than conveniences.
 */
export const sessionAttach = endpoint({
  path: '/session/attach',
  method: 'POST',
  summary: 'Mirror a tmux session into the channel (opt-in, read-only)',
  description: `Point the session mirror at a running tmux session, so a page — including one on a
remote device over a tunnel — can watch the agent work.

**Opt-in on purpose.** Nothing is mirrored until you attach: the mirror carries EVERYTHING the agent
prints, including anything it echoes from a file it just read. There is no default target and no
config flag that turns this on.

**Writing is a SEPARATE grant.** Attaching without \`allowInput\` gives a read-only mirror that
/session/write will refuse. Typing into an agent's console can answer a permission prompt —
indistinguishable from the operator doing it — so it is never implied by the ability to watch.

**Requires a token.** This endpoint family refuses to run unless the server was started with
\`--token\`: it exposes a terminal running an agent with your privileges, and the server binds beyond
loopback by default.

Attaching to a name that does not exist FAILS and lists what does, rather than reporting success for
a mirror that would show nothing.

Requires the agent to be running inside tmux (\`tmux new -s agent\`, then start it there). tmux can
attach to a session that is already running, so you do not have to restart your agent.`,
  category: 'debug',
  input: s.object({
    target: s.string.describe('tmux session name, exactly as `tmux list-sessions` reports it'),
    allowInput: s.boolean.describe('ALSO permit typing into the session (default false). A separate grant from reading: typing can answer a permission prompt.').optional,
  }),
  examples: [
    { name: 'attach', input: { target: 'agent' }, description: 'Mirror the "agent" session, read-only' },
    { name: 'attach with input', input: { target: 'agent', allowInput: true }, description: 'Mirror it and permit typing' },
  ],
  hints: '--allow-input | see: session-read, session-write, session-detach',
})

export const sessionRead = endpoint({
  path: '/session/read',
  method: 'POST',
  summary: 'Read the mirrored terminal session',
  description: `Returns the rendered contents of the mirrored tmux pane as plain text.

Already rendered — \`capture-pane -p\` resolves the escape sequences, so this is displayable text
rather than a terminal stream. A page can put it in a \`<pre>\` without a terminal emulator, which
is what makes it usable on a headset.

Returns an error naming the target if the session has gone away, rather than empty text — an empty
mirror reads as "the agent is idle", which would be the wrong conclusion.`,
  category: 'debug',
  input: s.object({
    lines: s.number.describe('How many lines of scrollback to include (default 200, max 10000)').optional,
  }),
  examples: [{ name: 'read', input: {}, description: 'Current pane contents' }],
  hints: '--lines N, --follow | see: session-attach',
})

export const sessionWrite = endpoint({
  path: '/session/write',
  method: 'POST',
  summary: 'Type into the mirrored session (requires the input grant)',
  description: `Sends text to the mirrored tmux session exactly as a local user at the keyboard would.

The agent receives it on stdin as a normal turn — there is no queue, no message API and no await
primitive, because typing into the agent's own console is already all three.

**Requires the \`writeKey\` returned by attach.** The handle is minted when \`allowInput\` is granted
and returned once, to the attaching caller. Without it, reaching this endpoint would equal authority
to type into the agent — so a second caller could ride a grant it never requested.

**Requires \`allowInput\` at attach time.** Reading and writing are different risks: reading leaks
what the agent prints, writing decides what the agent DOES — including answering a permission prompt,
where this is indistinguishable from the operator typing. A mirror attached for watching cannot be
typed into.

\`submit\` defaults to true (hits Enter), matching /send/message. Pass false to paste without
submitting — useful when a human at the real keyboard should read it before it goes in.

Sent as one \`send-keys\` call, not per character: two writers on one pty interleave badly, and
line-at-a-time is correct for this.`,
  category: 'debug',
  input: s.object({
    text: s.string.describe('What to type'),
    submit: s.boolean.describe('Press Enter afterwards (default true)').optional,
    writeKey: s.string.describe('The handle returned by /session/attach when allowInput was granted. Required: reaching this endpoint is not the same as holding the capability.').optional,
  }),
  examples: [{ name: 'write', input: { text: 'the login button is off-centre in VR' }, description: 'Say something to the agent' }],
  hints: '--no-submit | see: session-attach',
})

export const sessionDetach = endpoint({
  path: '/session/detach',
  method: 'POST',
  summary: 'Stop mirroring the terminal session',
  description: 'Detach the mirror. Reads then report "no session attached" until you attach again.',
  category: 'debug',
  input: s.object({}),
  examples: [{ name: 'detach', input: {}, description: 'Stop mirroring' }],
  hints: 'see: session-attach',
})

export const endpoints = {
  sessionAttach,
  sessionRead,
  sessionWrite,
  sessionDetach,
  // DOM
  tree,
  query,
  inspect,
  inspectAll,
  find,
  formData,

  // Interaction
  click,
  type,
  key,
  drag,
  highlight,
  unhighlight,
  scroll,
  wait,

  // Navigation
  navigate,
  refresh,
  location,

  // Mutations
  mutationsWatch,
  mutationsUnwatch,
  mutationsStatus,

  // Network (CDP)
  network,
  networkWatch,
  networkUnwatch,
  networkStats,

  // Events
  eventsWatch,
  eventsUnwatch,
  events,
  eventsStats,

  // Console & Eval
  console: console_,
  eval: eval_,
  fetch: fetchUrl,
  call,

  // Screenshots
  screenshot,

  // Selection (consolidated)
  select,
  // Legacy selection endpoints (deprecated)
  selectStart,
  selectCancel,
  selectStatus,
  selectResult,
  selectClear,

  // Windows
  windows,
  map,
  tabsOpen,
  tabsClose,
  tabsFocus,

  // Recording (consolidated)
  recording,
  // Legacy recording endpoints (deprecated)
  recordingStart,
  recordingStop,
  recordingGenerate,
  recordings,
  
  // Testing
  testRun,
  testSuite,
  testValidate,

  // Snapshots
  snapshot,

  // Video
  videoStart,
  videoStop,
  videoStatus,

  // Dialogs
  dialogConfigure,
  dialogHistory,

  // Meta
  status,
  stats,
  version, // deprecated
  docs, // deprecated
  api,
  
  // Agent Communication (internal)
  sendMessage,
  sendSelection,
  sendRecording,
} as const

// Array form for iteration
export const ALL_ENDPOINTS = Object.values(endpoints)

// ============================================
// Schema Fingerprint (Canary)
// ============================================
// This fingerprint must be updated when the schema changes.
// Run `bun test src/api-schema.test.ts` to get the new fingerprint.
// This ensures schema changes are intentional and documented.

export const SCHEMA_FINGERPRINT = {
  // Bumped for the session mirror (#37): /session/attach|read|write|detach, plus attach's allowInput.
  updated: '2026-08-26T00:00:00.000Z',
  checksum: '84832b72',
}

/**
 * Compute a fingerprint of the schema for change detection.
 * Sorts endpoints alphabetically and hashes their essential properties.
 */
export function computeSchemaFingerprint(): string {
  // Build a simple representation of each endpoint
  const parts: string[] = []

  const names = Object.keys(endpoints).sort()
  for (const name of names) {
    const ep = endpoints[name as keyof typeof endpoints]
    // Get input property names if available
    const inputProps =
      ep.input && typeof ep.input === 'object' && 'properties' in ep.input
        ? Object.keys((ep.input as any).properties || {})
            .sort()
            .join(',')
        : ''
    parts.push(`${name}:${ep.path}:${ep.method}:${inputProps}`)
  }

  const str = parts.join('|')

  // Simple hash function (djb2)
  let hash = 5381
  for (let i = 0; i < str.length; i++) {
    hash = (hash << 5) + hash + str.charCodeAt(i)
    hash = hash >>> 0 // Convert to unsigned 32-bit
  }
  return hash.toString(16).padStart(8, '0')
}

// ============================================
// Helpers
// ============================================

/** Get JSON Schema object for an endpoint's input */
export function getInputSchema(ep: EndpointDef): object | undefined {
  return ep.input?.schema
}

/** Generate self-documenting response for GET on a POST endpoint */
export function getEndpointDocs(ep: EndpointDef): object {
  return {
    endpoint: ep.path,
    method: ep.method,
    summary: ep.summary,
    description: ep.description,
    input: ep.input?.schema,
    usage:
      ep.method === 'POST'
        ? `curl -X POST localhost:8700${ep.path} -H "Content-Type: application/json" -d '{...}'`
        : `curl localhost:8700${ep.path}`,
  }
}

/** Validate request body against endpoint schema */
export function validateInput(
  ep: EndpointDef,
  body: any,
): { valid: boolean; error?: string } {
  if (!ep.input) return { valid: true }

  let error: string | undefined
  // strict: every item of a list, not a sample. tosijs-schema sampled lists of 194+ items through
  // 1.15, so one wrong-typed entry in a long excludePatterns or tags list passed (virta #5841).
  // 1.16 checks everything by default; saying so keeps that true on an older copy.
  const valid = ep.input.validate(body, {
    strict: true,
    onError: (path: string, msg: string) => {
      error = `${path}: ${msg}`
    },
  })

  return { valid, error }
}

// ============================================
// Type Exports
// ============================================

export type TreeInput = Infer<typeof tree.input>
export type QueryInput = Infer<typeof query.input>
export type InspectInput = Infer<typeof inspect.input>
export type FindInput = Infer<typeof find.input>
export type ClickInput = Infer<typeof click.input>
export type TypeInput = Infer<typeof type.input>
export type DragInput = Infer<typeof drag.input>
export type HighlightInput = Infer<typeof highlight.input>
export type WaitInput = Infer<typeof wait.input>
export type NavigateInput = Infer<typeof navigate.input>
export type EvalInput = Infer<typeof eval_.input>
export type CallInput = Infer<typeof call.input>
export type ScreenshotInput = Infer<typeof screenshot.input>
