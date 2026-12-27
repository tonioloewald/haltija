(() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  function __accessProp(key) {
    return this[key];
  }
  var __toCommonJS = (from) => {
    var entry = (__moduleCache ??= new WeakMap).get(from), desc;
    if (entry)
      return entry;
    entry = __defProp({}, "__esModule", { value: true });
    if (from && typeof from === "object" || typeof from === "function") {
      for (var key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(entry, key))
          __defProp(entry, key, {
            get: __accessProp.bind(from, key),
            enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable
          });
    }
    __moduleCache.set(from, entry);
    return entry;
  };
  var __moduleCache;
  var __returnValue = (v) => v;
  function __exportSetter(name, newValue) {
    this[name] = __returnValue.bind(null, newValue);
  }
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, {
        get: all[name],
        enumerable: true,
        configurable: true,
        set: __exportSetter.bind(all, name)
      });
  };

  // src/component.ts
  var exports_component = {};
  __export(exports_component, {
    DevChannel: () => DevChannel,
    VERSION: () => VERSION2,
    inject: () => inject
  });

  // src/version.ts
  var VERSION = "1.14.0-beta.1";

  // src/ws-url.ts
  function httpBaseFromWsUrl(wsUrl2, fallback = "http://localhost:8700") {
    if (!wsUrl2)
      return fallback;
    return wsUrl2.replace(/^wss:/, "https:").replace(/^ws:/, "http:").replace("/ws/browser", "");
  }

  // src/navigation-url.ts
  function resolveNavigationUrl(raw, base) {
    const url = String(raw ?? "").trim();
    if (!url)
      throw new Error("url is required");
    if (/^[a-z][a-z0-9+.-]*:\/\//i.test(url) || /^(about|data|blob|javascript|mailto):/i.test(url)) {
      return { href: new URL(url).href, bare: false };
    }
    if (/^(\/|#|\?|\.\.?\/)/.test(url))
      return { href: new URL(url, base).href, bare: false };
    return { href: new URL("https://" + url).href, bare: true };
  }
  function isSameDocument(resolved, current) {
    let a, b;
    try {
      a = new URL(resolved).href;
      b = new URL(current).href;
    } catch {
      return false;
    }
    return a.includes("#") && a.split("#")[0] === b.split("#")[0];
  }
  function needsHandoff(resolved) {
    try {
      return /^https?:$/.test(new URL(resolved).protocol);
    } catch {
      return false;
    }
  }
  var HANDOFF = "haltija-handoff:";
  function withHandoff(currentName, windowId) {
    const { original } = readHandoff(currentName);
    return `${HANDOFF}${windowId}|${original}`;
  }
  function readHandoff(name) {
    if (!name.startsWith(HANDOFF))
      return { windowId: null, original: name };
    const rest = name.slice(HANDOFF.length);
    const bar = rest.indexOf("|");
    const id = bar === -1 ? rest : rest.slice(0, bar);
    const original = bar === -1 ? "" : rest.slice(bar + 1);
    return { windowId: /^[a-z0-9]{6,40}$/i.test(id) ? id : null, original };
  }

  // src/text-selector.ts
  var TEXT_PSEUDO_RE = /:(?:text-is|has-text|text)\(/;
  function parseTextSelector(selector) {
    const match = selector.match(/:(?:text-is|has-text|text)\(/);
    if (!match || match.index === undefined)
      return null;
    const pseudoStart = match.index;
    const pseudoName = match[0].slice(1, -1);
    let depth = 1;
    let i = pseudoStart + match[0].length;
    while (i < selector.length && depth > 0) {
      if (selector[i] === "(")
        depth++;
      else if (selector[i] === ")")
        depth--;
      i++;
    }
    if (depth !== 0)
      return null;
    const rawArg = selector.slice(pseudoStart + match[0].length, i - 1).trim();
    const baseSelector = (selector.slice(0, pseudoStart) + selector.slice(i)).trim() || "*";
    const regexMatch = rawArg.match(/^\/(.+)\/([gimsuy]*)$/);
    if (regexMatch) {
      try {
        return {
          baseSelector,
          pseudoType: pseudoName,
          searchRegex: new RegExp(regexMatch[1], regexMatch[2])
        };
      } catch {}
    }
    const unquoted = rawArg.startsWith('"') && rawArg.endsWith('"') || rawArg.startsWith("'") && rawArg.endsWith("'") ? rawArg.slice(1, -1) : rawArg;
    return {
      baseSelector,
      pseudoType: pseudoName,
      searchText: unquoted.toLowerCase()
    };
  }
  function textMatches(elementText, parsed) {
    const text = elementText.trim();
    if (parsed.searchRegex) {
      return parsed.searchRegex.test(text);
    }
    const lower = text.toLowerCase();
    if (parsed.pseudoType === "text-is") {
      return lower === parsed.searchText;
    }
    return lower.includes(parsed.searchText);
  }

  // src/key-codes.ts
  function keyToCode(key) {
    const specialKeys = {
      Enter: "Enter",
      Escape: "Escape",
      Tab: "Tab",
      Backspace: "Backspace",
      Delete: "Delete",
      ArrowUp: "ArrowUp",
      ArrowDown: "ArrowDown",
      ArrowLeft: "ArrowLeft",
      ArrowRight: "ArrowRight",
      Home: "Home",
      End: "End",
      PageUp: "PageUp",
      PageDown: "PageDown",
      " ": "Space",
      Space: "Space",
      ".": "Period",
      ",": "Comma",
      "/": "Slash",
      ";": "Semicolon",
      "'": "Quote",
      "[": "BracketLeft",
      "]": "BracketRight",
      "\\": "Backslash",
      "-": "Minus",
      "=": "Equal",
      "`": "Backquote"
    };
    if (specialKeys[key])
      return specialKeys[key];
    if (/^F\d{1,2}$/.test(key))
      return key;
    if (/^[a-zA-Z]$/.test(key))
      return `Key${key.toUpperCase()}`;
    if (/^[0-9]$/.test(key))
      return `Digit${key}`;
    return key;
  }

  // src/schematic-size.ts
  function approxVisionTokens(width, height) {
    if (!(width > 0) || !(height > 0))
      return 0;
    return Math.round(width * height / 750);
  }
  function normalizeQuality(q) {
    if (typeof q !== "number" || !Number.isFinite(q))
      return;
    const scaled = q > 1 ? q / 100 : q;
    return Math.min(1, Math.max(0, scaled));
  }
  var MAX_SCHEMATIC_PIXELS = 8000000;
  function fitSchematicSize(width, height, scale = 1, limits = {}) {
    let w = width * scale;
    let h = height * scale;
    const fit = (limit, value) => limit && limit > 0 && value > limit ? limit / value : 1;
    const k = Math.min(fit(limits.maxWidth, w), fit(limits.maxHeight, h));
    w *= k;
    h *= k;
    const maxPixels = limits.maxPixels ?? MAX_SCHEMATIC_PIXELS;
    const over = w * h / maxPixels;
    if (over > 1) {
      const shrink = Math.sqrt(1 / over);
      w *= shrink;
      h *= shrink;
    }
    let W = Math.max(1, Math.ceil(w));
    let H = Math.max(1, Math.ceil(h));
    while (W * H > maxPixels && (W > 1 || H > 1)) {
      if (W >= H)
        W--;
      else
        H--;
    }
    return { width: W, height: H };
  }

  // node_modules/tosijs-floorplan/dist/index.js
  var BOUND_TO_DOM = "⟵";
  var BOUND_TWO_WAY = "⟷";
  var shownValue = (v) => {
    if (typeof v !== "string")
      return;
    const at = Math.max(v.lastIndexOf(BOUND_TWO_WAY), v.lastIndexOf(BOUND_TO_DOM));
    return neutralizeArrows(at >= 0 ? v.slice(0, at).trim() : v);
  };
  var PROVENANCE_REWRITES = [
    [BOUND_TWO_WAY, "<->"],
    [BOUND_TO_DOM, "<-"]
  ];
  var neutralizeArrows = (s) => PROVENANCE_REWRITES.reduce((out, [token, neutral]) => out.replaceAll(token, neutral), s);
  var PROVENANCE_TOKENS = Object.freeze(PROVENANCE_REWRITES.map(([token]) => token));
  function neutralizeProvenance(text) {
    return typeof text === "string" ? neutralizeArrows(text) : text;
  }
  var boundTwoWay = (v) => {
    if (typeof v !== "string")
      return false;
    const at = v.lastIndexOf(BOUND_TWO_WAY);
    return at >= 0 && at > v.lastIndexOf(BOUND_TO_DOM);
  };
  var NEVER_BOUND = new Set([
    "tag",
    "id",
    "part",
    "role",
    "label",
    "placeholder",
    "type",
    "description",
    "href",
    "ref",
    "image"
  ]);
  var hasTwoWayBinding = (w) => Object.entries(w).some(([key, v]) => !NEVER_BOUND.has(key) && boundTwoWay(v));
  var hasActEvidence = (w) => w.on != null || w.interactive === true || typeof w.href === "string" && w.href !== "";
  var hasEditEvidence = (w) => w.editable === true || w.contentEditable === true || hasTwoWayBinding(w);
  var hasCapabilityEvidence = (w) => w.on != null || w.interactive === true || w.editable === true || Object.entries(w).some(([key, v]) => !NEVER_BOUND.has(key) && typeof v === "string" && (v.includes(BOUND_TWO_WAY) || v.includes(BOUND_TO_DOM)));
  var isGround = (w) => w.structural === true || w.list != null && !hasActEvidence(w) && !hasEditEvidence(w);
  var isInteractive = (w) => !isGround(w) && (hasActEvidence(w) || hasEditEvidence(w));
  var TARGET_SIZE_DEFAULT = 24;
  var TARGET_FLAG_KINDS = new Set([
    "target",
    "target-size",
    "targetsize",
    "target_size",
    "smalltarget"
  ]);
  var sizeFinding = (w, width, height, targetSize = TARGET_SIZE_DEFAULT, { honorProducerFlags = false } = {}) => {
    if (targetSize <= 0 || !isInteractive(w))
      return null;
    if (width <= 0 || height <= 0)
      return null;
    if (w.type === "checkbox" || w.type === "radio")
      return null;
    if (w.tag === "a" && typeof w.text === "string" && w.text !== "" && width > height) {
      return null;
    }
    if (honorProducerFlags && Array.isArray(w.flags) && w.flags.some((f) => typeof f?.kind === "string" && TARGET_FLAG_KINDS.has(f.kind.toLowerCase()))) {
      return null;
    }
    return width < targetSize || height < targetSize ? `${width}×${height} — below ${targetSize}×${targetSize} (WCAG 2.5.8)` : null;
  };
  var finiteBounds = (b) => Number.isFinite(b.x) && Number.isFinite(b.y) && Number.isFinite(b.width) && Number.isFinite(b.height);
  var intersects = (a, b) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
  var contains = (outer, inner) => inner.x >= outer.x && inner.y >= outer.y && inner.x + inner.width <= outer.x + outer.width && inner.y + inner.height <= outer.y + outer.height;
  var esc = (s) => typeof s !== "string" ? "" : s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
  var TRANSPARENT = "rgba(0, 0, 0, 0)";
  var styleColor = (style, key, fallback) => {
    const value = style != null && typeof style === "object" ? style[key] : undefined;
    return typeof value === "string" ? value : fallback;
  };
  var FLAG_COLORS = {
    error: "#d32f2f",
    warn: "#e6a700",
    info: "#888888"
  };
  var flagColor = (severity) => typeof severity === "string" && Object.hasOwn(FLAG_COLORS, severity) ? FLAG_COLORS[severity] : FLAG_COLORS.warn;
  var wrapCaption = (caption, maxChars, maxLines) => {
    if (maxLines <= 1 || caption.length <= maxChars) {
      return [caption.slice(0, maxChars + 2)];
    }
    const words = caption.split(" ");
    const lines = [];
    let line = "";
    for (const word of words) {
      const candidate = line === "" ? word : `${line} ${word}`;
      if (candidate.length <= maxChars) {
        line = candidate;
      } else {
        if (line !== "")
          lines.push(line);
        line = word.length > maxChars ? word.slice(0, maxChars) : word;
        if (lines.length === maxLines)
          break;
      }
    }
    if (lines.length < maxLines && line !== "")
      lines.push(line);
    if (lines.length > maxLines || lines.length === maxLines && line !== "" && !lines.includes(line)) {
      lines.length = maxLines;
      lines[maxLines - 1] = lines[maxLines - 1].slice(0, maxChars - 1) + "…";
    }
    return lines;
  };
  var schematic = (description, options = {}) => {
    const {
      minLabelHeight: minLabelHeightIn = 14,
      maxCaption: maxCaptionIn = 36,
      within: withinIn,
      index: showIndex = false,
      targetSize = TARGET_SIZE_DEFAULT,
      legendNote = true,
      decorate
    } = options;
    const padIn = options.pad;
    const pad = padIn === null || typeof padIn === "number" && Number.isFinite(padIn) && padIn >= 0 ? padIn : 8;
    const fontSizeIn = options.fontSize;
    const fontSize = fontSizeIn === null || typeof fontSizeIn === "number" && Number.isFinite(fontSizeIn) && fontSizeIn > 0 ? fontSizeIn : 11;
    const minLabelHeight = Number.isNaN(minLabelHeightIn) ? 14 : minLabelHeightIn;
    const maxCaption = typeof maxCaptionIn === "number" && (Number.isNaN(maxCaptionIn) || maxCaptionIn < 1) ? 36 : maxCaptionIn;
    const refStyle = options.refStyle === "pill" ? "pill" : "stamp";
    const legend = [];
    const within = withinIn == null ? undefined : {
      x: withinIn.x,
      y: withinIn.y,
      width: withinIn.width,
      height: withinIn.height
    };
    const withinOk = within == null || finiteBounds(within);
    const geometry = new Map;
    const snapshotOf = (w) => {
      if (geometry.has(w))
        return geometry.get(w);
      const b = w.bounds;
      const g = b == null ? null : { x: b.x, y: b.y, width: b.width, height: b.height };
      const usable = g != null && finiteBounds(g) ? g : null;
      geometry.set(w, usable);
      return usable;
    };
    const boxes = description.wiring.filter((w) => {
      if (!withinOk)
        return false;
      const g = snapshotOf(w);
      if (g == null)
        return false;
      return g.width > 0 && g.height > 0 && (w.viewportFixed === true || g.x + g.width > 0 && g.y + g.height > 0) && (within == null || w.viewportFixed === true || intersects(g, within));
    });
    const flow = boxes.filter((w) => w.viewportFixed !== true);
    const emptyMap = (why) => why == null ? {
      svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 0 0"></svg>',
      legend
    } : {
      svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 0 0">' + `<desc>${esc(why)}</desc></svg>`,
      legend,
      note: why
    };
    if (!withinOk) {
      return emptyMap("nothing drawn: `within` is not a usable region (a field is not a " + "finite number) — this is not an empty region");
    }
    if (boxes.length === 0)
      return emptyMap();
    const fitBoxes = flow.length > 0 ? flow : boxes;
    const minXRaw = within != null ? within.x - pad : Math.min(...fitBoxes.map((w) => geometry.get(w).x)) - pad;
    const minYRaw = within != null ? within.y - pad : Math.min(...fitBoxes.map((w) => geometry.get(w).y)) - pad;
    const maxXRaw = within != null ? within.x + within.width + pad : Math.max(...fitBoxes.map((w) => geometry.get(w).x + geometry.get(w).width)) + pad;
    const maxYRaw = within != null ? within.y + within.height + pad : Math.max(...fitBoxes.map((w) => geometry.get(w).y + geometry.get(w).height)) + pad;
    const overflow = ![
      minXRaw,
      minYRaw,
      maxXRaw,
      maxYRaw,
      maxXRaw - minXRaw,
      maxYRaw - minYRaw
    ].every(Number.isFinite);
    const [minX, minY, maxX, maxY] = overflow ? [0, 0, 0, 0] : [minXRaw, minYRaw, maxXRaw, maxYRaw];
    const parts = [
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${minX} ${minY} ${maxX - minX} ${maxY - minY}" width="${maxX - minX}" height="${maxY - minY}">`
    ];
    const drawOrder = [...boxes].sort((a, b) => Number(isGround(b)) - Number(isGround(a)));
    const blind = description.introspected !== true && boxes.some((w) => !isGround(w)) && !description.wiring.some(isInteractive) && !description.wiring.some(hasCapabilityEvidence);
    const note = blind ? "no record carries affordance evidence (on, href, contentEditable, " + "a two-way binding, or an interactive/editable assertion), and none " + "shows the producer can see wiring at all (no handler, assertion, " + 'or provenance arrow anywhere) — "nothing here is actionable" is ' + "NOT established; a producer that cannot introspect handlers " + "should assert `interactive`/`editable` per record (see README)" : undefined;
    const boxGeometry = boxes.map((b) => geometry.get(b));
    for (const w of drawOrder) {
      const index = description.wiring.indexOf(w);
      const pinOffsetX = w.viewportFixed === true ? minX + pad : 0;
      const pinOffsetY = w.viewportFixed === true ? minY + pad : 0;
      const own = geometry.get(w);
      const x = own.x + pinOffsetX;
      const y = own.y + pinOffsetY;
      const { width, height } = own;
      let isContainer = false;
      if (w.viewportFixed !== true)
        for (let j = 0;j < boxes.length && !isContainer; j++)
          isContainer = boxes[j] !== w && boxes[j].viewportFixed !== true && contains(own, boxGeometry[j]);
      const toggle = w.type === "checkbox" || w.type === "radio";
      const secret = Boolean(w.secret);
      const image = w.image;
      let caption;
      let hint = false;
      if (secret) {
        caption = `<${w.tag}> [withheld]`;
      } else if (isContainer) {
        caption = String(w.label ?? "");
      } else if (toggle) {
        caption = String(w.label ?? "");
      } else if (w.tag === "input" || w.tag === "textarea" || w.tag === "select" || w.contentEditable === true) {
        const value = shownValue(w.value);
        if (value) {
          caption = w.label != null ? `${w.label}: ${value}` : value;
        } else if (w.placeholder != null && w.placeholder !== "") {
          caption = String(w.placeholder);
          hint = true;
        } else {
          caption = String(w.label ?? w.text ?? `<${w.tag}>`);
        }
      } else {
        caption = String(w.label ?? shownValue(w.text) ?? shownValue(w.value) ?? w.href ?? `<${w.tag}>`);
      }
      caption = neutralizeArrows(caption);
      const structural = isGround(w);
      const actable = !structural && hasActEvidence(w);
      const editable = !structural && hasEditEvidence(w);
      const fill = structural ? "none" : styleColor(w.style, "background", "transparent");
      const border = styleColor(w.style, "borderColor", "currentColor");
      const stroke = !structural && border !== TRANSPARENT ? border : "currentColor";
      const color = styleColor(w.style, "color", "currentColor");
      const drawImage = !structural && !secret && typeof image === "string" && image.startsWith("data:");
      const cramped = !structural && (height < minLabelHeight || width < fontSize * 3);
      const undersized = sizeFinding(w, width, height, targetSize, {
        honorProducerFlags: true
      });
      const emphasis = structural ? ' stroke-dasharray="1 3" stroke-linecap="round" opacity="0.45"' : w.disabled === true ? ' opacity="0.4"' : actable ? ' stroke-width="2"' : "";
      parts.push(`<g data-record="${index}"${w.ref != null ? ` data-ref="${esc(String(w.ref))}"` : ""}>`);
      if (w.type === "radio") {
        const r = Math.min(width, height) / 2;
        const cx = x + width / 2;
        const cy = y + height / 2;
        parts.push(`<circle cx="${cx}" cy="${cy}" r="${r - 0.5}" fill="${esc(fill)}" ` + `stroke="${esc(stroke)}"${emphasis}/>`);
        if (w.checked === true) {
          parts.push(`<circle cx="${cx}" cy="${cy}" r="${Math.max(2, r * 0.45)}" ` + `fill="${esc(color)}"/>`);
        }
      } else {
        parts.push(`<rect x="${x}" y="${y}" width="${width}" height="${height}" ` + `fill="${esc(fill)}" stroke="${esc(stroke)}"${emphasis}/>`);
        if (drawImage) {
          parts.push(`<image x="${x + 1}" y="${y + 1}" width="${width - 2}" ` + `height="${height - 2}" href="${esc(image)}" ` + `preserveAspectRatio="xMidYMid meet"/>`);
        }
        if (w.type === "checkbox" && w.checked === true) {
          const inset = 3;
          parts.push(`<line x1="${x + inset}" y1="${y + inset}" x2="${x + width - inset}" ` + `y2="${y + height - inset}" stroke="${esc(color)}" stroke-width="1.5"/>`, `<line x1="${x + inset}" y1="${y + height - inset}" ` + `x2="${x + width - inset}" y2="${y + inset}" ` + `stroke="${esc(color)}" stroke-width="1.5"/>`);
        }
      }
      if (!cramped && !structural && Array.isArray(w.flags) && w.flags.length > 0) {
        w.flags.forEach((flag, at) => {
          parts.push(`<rect x="${x + at * 3}" y="${y}" width="3" height="${height}" ` + `fill="${flagColor(flag?.severity)}" ` + `data-flag="${esc(typeof flag?.kind === "string" ? flag.kind : "")}"/>`);
        });
        const first = w.flags[0];
        if (typeof first?.label === "string" && first.label !== "" && height >= minLabelHeight) {
          parts.push(`<rect x="${x + w.flags.length * 3 + 1}" y="${y + height - 9}" ` + `width="${first.label.length * 4.5 + 2}" height="8" ` + `fill="white" opacity="0.85"/>`, `<text x="${x + w.flags.length * 3 + 2}" y="${y + height - 2}" ` + `font-size="7" font-family="monospace" ` + `fill="${flagColor(first.severity)}">` + `${esc(neutralizeArrows(first.label))}</text>`);
        }
      }
      if (undersized != null) {
        parts.push(`<rect x="${x}" y="${y}" width="3" height="${height}" ` + `fill="${FLAG_COLORS.warn}" data-flag="target-size"/>`);
      }
      if (w.invalid === true && !structural) {
        const flagSize = Math.min(7, Math.floor(Math.min(width, height) / 2));
        parts.push(`<path d="M${x} ${y} l${flagSize} 0 l-${flagSize} ${flagSize} z" ` + `fill="#d32f2f"/>`);
      }
      if (w.focused === true && !structural) {
        parts.push(`<rect x="${x - 2.5}" y="${y - 2.5}" width="${width + 5}" ` + `height="${height + 5}" fill="none" stroke="${esc(stroke)}" ` + `stroke-width="1.5"/>`);
      }
      if (editable && !toggle && !cramped) {
        parts.push(`<text x="${x + width - 3}" y="${y + height - 4}" ` + `font-size="${fontSize}" text-anchor="end" ` + `font-family="monospace" fill="${esc(color)}">↔</text>`);
      }
      let drawnCaption = null;
      const shownCaption = w.required === true && !structural && caption !== "" ? `${caption} *` : caption;
      if (toggle) {
        if (shownCaption !== "") {
          parts.push(`<text x="${x + width + 4}" ` + `y="${y + height / 2 + fontSize / 2 - 1}" ` + `font-size="${fontSize}" font-family="monospace" ` + `fill="${esc(color)}">` + `${esc(shownCaption.slice(0, maxCaption + 2))}</text>`);
        }
      } else if (!cramped && height >= minLabelHeight && shownCaption !== "") {
        const lineHeight = fontSize + 2;
        const maxLines = Math.max(1, Math.floor((height - 6) / lineHeight));
        const perLine = Math.min(maxCaption, Math.max(8, Math.floor((width - 8) / (fontSize * 0.6))));
        const lines = wrapCaption(shownCaption, perLine, maxLines);
        drawnCaption = lines.join(" ");
        const styleAttrs = `font-size="${fontSize}" font-family="monospace" fill="${esc(color)}"` + `${hint ? ' font-style="italic" opacity="0.6"' : ""}`;
        if (lines.length === 1) {
          parts.push(`<text x="${x + 4}" y="${y + Math.min(height - 4, fontSize + 2)}" ` + `${styleAttrs}>${esc(lines[0])}</text>`);
        } else {
          parts.push(`<text x="${x + 4}" y="${y + fontSize + 2}" ${styleAttrs}>` + lines.map((line, at) => `<tspan x="${x + 4}"${at > 0 ? ` dy="${lineHeight}"` : ""}>` + `${esc(line)}</tspan>`).join("") + "</text>");
        }
      }
      const truncated = drawnCaption != null && drawnCaption.length < shownCaption.split(" ").filter(Boolean).join(" ").length;
      const elided = { index, tag: w.tag };
      if (w.ref != null)
        elided.ref = String(w.ref);
      if (typeof w.href === "string" && w.href !== "" && !structural && !secret) {
        elided.href = w.href;
      }
      if (cramped || truncated) {
        if (shownCaption !== "" && !toggle)
          elided.caption = caption;
        const heldValue = secret ? undefined : shownValue(w.value);
        if (heldValue)
          elided.value = heldValue;
        if (cramped) {
          if (editable)
            elided.editable = true;
          if (w.required === true)
            elided.required = true;
          if (Array.isArray(w.flags) && w.flags.length > 0) {
            elided.flags = w.flags;
          }
        }
      }
      if (w.invalid === true && cramped)
        elided.invalid = true;
      if (w.disabled === true && cramped)
        elided.disabled = true;
      if (undersized != null)
        elided.undersized = undersized;
      if (secret)
        elided.redacted = true;
      const inLegend = elided.redacted != null || elided.caption != null || elided.href != null || elided.value != null || elided.editable != null || elided.required != null || elided.flags != null || elided.invalid != null || elided.disabled != null || elided.undersized != null;
      if (inLegend)
        legend.push(elided);
      if (showIndex || w.ref != null || inLegend) {
        const shown = w.ref != null ? String(w.ref) : String(index);
        const indexX = toggle ? x - 3 : x + width - 2;
        if (refStyle === "pill") {
          parts.push(`<rect x="${indexX - shown.length * 5 - 2}" y="${y + 1}" ` + `width="${shown.length * 5 + 3}" height="9" rx="2" ` + `fill="#0f172a" data-index-backdrop="true"/>`, `<text x="${indexX - 1}" y="${y + 8}" font-size="8" ` + `text-anchor="end" font-family="monospace" font-weight="bold" ` + `fill="white">${esc(shown)}</text>`);
        } else {
          parts.push(`<rect x="${indexX - shown.length * 5 - 1}" y="${y + 1}" ` + `width="${shown.length * 5 + 2}" height="8" fill="white" ` + `opacity="0.85" data-index-backdrop="true"/>`, `<text x="${indexX}" y="${y + 8}" font-size="8" ` + `text-anchor="end" font-family="monospace" fill="black" ` + `opacity="0.8">${esc(shown)}</text>`);
        }
      }
      if (decorate != null && !overflow) {
        decorate({
          record: w,
          index,
          x,
          y,
          width,
          height,
          structural,
          emit: (svg) => parts.push(svg)
        });
      }
      parts.push("</g>");
    }
    if (overflow) {
      return emptyMap("nothing drawn: the map's extent overflows a finite number (a " + "coordinate, size or pad near Number.MAX_VALUE); the legend still " + "carries every record's facts");
    }
    const footerExtra = legendNote && legend.length > 0 ? 14 : 0;
    if (footerExtra > 0) {
      parts.push(`<text x="${minX + pad}" y="${maxY + 10}" font-size="8" ` + `font-family="monospace" fill="currentColor" opacity="0.75">` + `${legend.length} element${legend.length === 1 ? "" : "s"} with ` + `details in legend — match by stamped number</text>`);
    }
    const descBits = [];
    if (legend.length > 0) {
      descBits.push(`${description.wiring.length} records; ${legend.length} ` + "legend entries carry metadata the drawing could not — pair this " + "image with its legend JSON (schematic().legend), matched by the " + "stamped number / data-record index.");
    }
    if (note != null)
      descBits.push(note);
    parts[0] = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${minX} ${minY} ${maxX - minX} ${maxY - minY + footerExtra}" width="${maxX - minX}" height="${maxY - minY + footerExtra}">` + (descBits.length > 0 ? `<desc>${esc(descBits.join(" "))}</desc>` : "");
    parts.push("</svg>");
    const result = { svg: parts.join(""), legend };
    if (note != null)
      result.note = note;
    return result;
  };

  // src/floorplan-records.ts
  var PAGE_TEXT_FIELDS = ["label", "placeholder", "text", "value"];
  function isPureLayout(n) {
    return !!n.children?.length && !n.label && !n.text && n.value === undefined && !n.href && !n.placeholder && !n.contrastFail && !n.interactive && !n.ownBg && !n.ownBorder;
  }
  var STRUCTURAL_TAGS = new Set([
    "main",
    "nav",
    "header",
    "footer",
    "aside",
    "section",
    "form",
    "dialog"
  ]);
  function toRecord(n) {
    const r = { tag: n.tag };
    if (n.ref)
      r.ref = n.ref;
    if (n.id)
      r.id = n.id;
    if (n.role)
      r.role = n.role;
    if (n.label)
      r.label = n.label;
    if (n.placeholder)
      r.placeholder = n.placeholder;
    if (n.text)
      r.text = n.text;
    if (n.value !== undefined && n.value !== "")
      r.value = String(n.value);
    if (n.href)
      r.href = n.href;
    if (n.type && n.type !== "text" && n.type !== "submit" && n.type !== "button")
      r.type = n.type;
    if (n.checked)
      r.checked = true;
    if (n.disabled)
      r.disabled = true;
    if (n.focused)
      r.focused = true;
    if (n.interactive)
      r.interactive = true;
    if (n.editable) {
      r.editable = true;
      r.contentEditable = true;
    }
    if (STRUCTURAL_TAGS.has(n.tag) && !n.interactive && !n.ownBg && !n.ownBorder)
      r.structural = true;
    if (n.svgImage)
      r.image = n.svgImage;
    if (n.colors && (n.colors.bg || n.colors.fg || n.colors.border)) {
      const border = n.colors.border || (n.interactive ? "#334155" : "rgba(0,0,0,.18)");
      r.style = {
        ...n.colors.bg ? { background: n.colors.bg } : {},
        borderColor: border,
        ...n.colors.fg ? { color: n.colors.fg } : {}
      };
    }
    const flags = [];
    if (n.contrastFail)
      flags.push({ kind: "contrast", label: `contrast ${n.contrastFail.split(" ")[0]}`, severity: "error" });
    if (n.smallTarget)
      flags.push({ kind: "target", label: `target ${n.smallTarget.split(" ")[0]}`, severity: "warn" });
    if (flags.length)
      r.flags = flags;
    if (n.rect) {
      const { x, y, w, h } = n.rect;
      r.bounds = { x: Number(x), y: Number(y), width: Number(w), height: Number(h) };
    }
    return r;
  }
  function toFloorplanRecords(nodes, canvases = []) {
    const out = [];
    const visit = (n) => {
      if (n.ref && !isPureLayout(n))
        out.push(toRecord(n));
      for (const c of n.children || [])
        visit(c);
    };
    nodes.forEach(visit);
    for (const c of canvases) {
      if (!c.rect)
        continue;
      out.push({
        tag: "canvas",
        ref: c.ref,
        label: c.error ? `${c.label} — ${c.error}` : c.label,
        ...c.image ? { image: c.image } : {},
        bounds: { x: c.rect.x, y: c.rect.y, width: c.rect.w, height: c.rect.h }
      });
    }
    return out;
  }

  // src/dialog-policy.ts
  var DIALOG_POLICY_VALUES = {
    alert: ["dismiss", "show"],
    confirm: ["accept", "dismiss", "show"],
    prompt: ["dismiss", "show", '{ "response": "text" }'],
    beforeunload: ["allow", "block"]
  };
  function dialogPolicyError(payload2) {
    if (!payload2)
      return null;
    for (const key of ["alert", "confirm", "beforeunload"]) {
      const v = payload2[key];
      if (v !== undefined && !DIALOG_POLICY_VALUES[key].includes(v)) {
        return `dialog ${key} must be one of ${DIALOG_POLICY_VALUES[key].map((x) => `"${x}"`).join(", ")}; got ${JSON.stringify(v)}`;
      }
    }
    const p = payload2.prompt;
    if (p !== undefined && p !== "dismiss" && p !== "show" && !(p && typeof p === "object" && typeof p.response === "string")) {
      return `dialog prompt must be "dismiss", "show" or { "response": "text" }; got ${JSON.stringify(p)}`;
    }
    return null;
  }

  // src/component.ts
  var VERSION2 = VERSION;
  var PRODUCT_NAME = "Haltija";
  var TAG_NAME = "haltija-dev";
  var LOG_PREFIX = "[haltija]";
  var SERVER_SESSION_ID = "";
  var uid = () => Math.random().toString(36).slice(2) + Date.now().toString(36);

  class RefRegistry {
    refs = new Map;
    elementToRef = new WeakMap;
    counter = 0;
    highWaterMark = 0;
    assign(el) {
      const existing = this.elementToRef.get(el);
      if (existing) {
        const weakRef = this.refs.get(existing);
        if (weakRef?.deref() === el) {
          return existing;
        }
      }
      const ref = String(++this.counter);
      this.highWaterMark = Math.max(this.highWaterMark, this.counter);
      this.refs.set(ref, new WeakRef(el));
      this.elementToRef.set(el, ref);
      return ref;
    }
    resolveWithStatus(ref) {
      const refNum = parseInt(ref, 10);
      if (isNaN(refNum) || refNum > this.highWaterMark || refNum < 1) {
        return { element: null, status: "never_assigned" };
      }
      const weakRef = this.refs.get(ref);
      if (!weakRef) {
        return { element: null, status: "garbage_collected" };
      }
      const el = weakRef.deref();
      if (!el) {
        this.refs.delete(ref);
        return { element: null, status: "garbage_collected" };
      }
      if (!document.contains(el)) {
        this.refs.delete(ref);
        return { element: null, status: "removed_from_dom" };
      }
      return { element: el, status: "valid" };
    }
    resolve(ref) {
      return this.resolveWithStatus(ref).element;
    }
    isValid(ref) {
      return this.resolve(ref) !== null;
    }
    getStats() {
      let valid = 0;
      let stale = 0;
      const staleRefs = [];
      for (const [ref, weakRef] of this.refs) {
        const el = weakRef.deref();
        if (el && document.contains(el)) {
          valid++;
        } else {
          stale++;
          staleRefs.push(ref);
        }
      }
      for (const ref of staleRefs) {
        this.refs.delete(ref);
      }
      return { assigned: this.counter, valid, stale, highWaterMark: this.highWaterMark };
    }
    clear() {
      this.refs.clear();
      this.counter = 0;
      this.highWaterMark = 0;
    }
  }
  var refRegistry = new RefRegistry;
  var stats = {
    sessionStart: Date.now(),
    rawEventsReceived: 0,
    semanticEventsEmitted: 0,
    eventsByCategory: {},
    domNodesProcessed: 0,
    domNodesInTree: 0,
    domNodesInActionable: 0,
    refsAssigned: 0,
    refsResolved: 0,
    refsStale: 0,
    endpointCalls: {}
  };
  function recordEndpointCall(endpoint, success, durationMs) {
    if (!stats.endpointCalls[endpoint]) {
      stats.endpointCalls[endpoint] = { success: 0, errors: 0, totalMs: 0 };
    }
    if (success) {
      stats.endpointCalls[endpoint].success++;
    } else {
      stats.endpointCalls[endpoint].errors++;
    }
    stats.endpointCalls[endpoint].totalMs += durationMs;
  }
  function getFormattedStats() {
    const uptimeMs = Date.now() - stats.sessionStart;
    const hours = Math.floor(uptimeMs / 3600000);
    const minutes = Math.floor(uptimeMs % 3600000 / 60000);
    const seconds = Math.floor(uptimeMs % 60000 / 1000);
    const eventReduction = stats.rawEventsReceived > 0 ? ((1 - stats.semanticEventsEmitted / stats.rawEventsReceived) * 100).toFixed(1) : "0.0";
    const domReduction = stats.domNodesProcessed > 0 ? ((1 - stats.domNodesInTree / stats.domNodesProcessed) * 100).toFixed(1) : "0.0";
    const refHitRate = stats.refsResolved + stats.refsStale > 0 ? (stats.refsResolved / (stats.refsResolved + stats.refsStale) * 100).toFixed(1) : "100.0";
    const endpoints = {};
    for (const [name, data] of Object.entries(stats.endpointCalls)) {
      const calls = data.success + data.errors;
      endpoints[name] = {
        calls,
        success: data.success,
        errors: data.errors,
        avgMs: calls > 0 ? Math.round(data.totalMs / calls) : 0
      };
    }
    return {
      session: {
        startTime: new Date(stats.sessionStart).toISOString(),
        uptimeMs,
        uptimeFormatted: `${hours}h ${minutes}m ${seconds}s`
      },
      events: {
        raw: stats.rawEventsReceived,
        semantic: stats.semanticEventsEmitted,
        reductionPercent: parseFloat(eventReduction),
        byCategory: { ...stats.eventsByCategory }
      },
      dom: {
        processed: stats.domNodesProcessed,
        inTree: stats.domNodesInTree,
        inActionable: stats.domNodesInActionable,
        reductionPercent: parseFloat(domReduction)
      },
      refs: {
        assigned: stats.refsAssigned,
        resolved: stats.refsResolved,
        stale: stats.refsStale,
        hitRate: parseFloat(refHitRate)
      },
      endpoints
    };
  }
  function getSelector(el) {
    const shadowPrefix = [];
    let rootNode = el.getRootNode();
    let hostEl = null;
    while (rootNode instanceof ShadowRoot) {
      shadowPrefix.unshift("::shadow");
      hostEl = rootNode.host;
      const hostParts = [];
      let current = hostEl;
      while (current) {
        let selector = current.tagName.toLowerCase();
        if (current.id) {
          selector = `#${current.id}`;
          hostParts.unshift(selector);
          break;
        }
        if (current.className && typeof current.className === "string") {
          const classes = current.className.trim().split(/\s+/).slice(0, 2).join(".");
          if (classes)
            selector += `.${classes}`;
        }
        hostParts.unshift(selector);
        const nextRoot = current.getRootNode();
        if (nextRoot instanceof ShadowRoot) {
          break;
        }
        current = current.parentElement;
      }
      shadowPrefix.unshift(...hostParts);
      rootNode = hostEl.getRootNode();
    }
    if (el.id) {
      if (shadowPrefix.length > 0) {
        return `${shadowPrefix.join(" > ")} > #${el.id}`;
      }
      return `#${el.id}`;
    }
    const parts = [];
    let current = el;
    while (current && current !== document.documentElement) {
      const currentRoot = current.getRootNode();
      if (currentRoot instanceof ShadowRoot) {
        let selector = current.tagName.toLowerCase();
        if (current.id) {
          selector = `#${current.id}`;
          parts.unshift(selector);
          break;
        }
        if (current.className && typeof current.className === "string") {
          const classes = current.className.trim().split(/\s+/).slice(0, 2).join(".");
          if (classes)
            selector += `.${classes}`;
        }
        const parent = current.parentElement || currentRoot;
        if (parent) {
          const children = parent instanceof ShadowRoot ? Array.from(parent.children) : Array.from(parent.children);
          const siblings = children.filter((c) => c.tagName === current.tagName);
          if (siblings.length > 1) {
            const index = siblings.indexOf(current) + 1;
            selector += `:nth-child(${index})`;
          }
        }
        parts.unshift(selector);
        current = current.parentElement;
        if (!current)
          break;
      } else {
        let selector = current.tagName.toLowerCase();
        if (current.id) {
          selector = `#${current.id}`;
          parts.unshift(selector);
          break;
        }
        if (current.className && typeof current.className === "string") {
          const classes = current.className.trim().split(/\s+/).slice(0, 2).join(".");
          if (classes)
            selector += `.${classes}`;
        }
        const parent = current.parentElement;
        if (parent) {
          const siblings = Array.from(parent.children).filter((c) => c.tagName === current.tagName);
          if (siblings.length > 1) {
            const index = siblings.indexOf(current) + 1;
            selector += `:nth-child(${index})`;
          }
        }
        parts.unshift(selector);
        current = current.parentElement;
      }
    }
    if (shadowPrefix.length > 0) {
      return `${shadowPrefix.join(" > ")} > ${parts.join(" > ")}`;
    }
    return parts.join(" > ");
  }
  var UNSTABLE_ID_PATTERNS = [
    /^mui-\d+/,
    /^react-select-\d+/,
    /^rc-\d+/,
    /^headlessui-/,
    /-\d{4,}$/,
    /^:r[a-z0-9]+:/,
    /^\d+$/
  ];
  var UNSTABLE_CLASS_PATTERNS = [
    /^css-[a-z0-9]{6,}$/i,
    /^sc-[a-zA-Z]{10,}/,
    /^makeStyles-[a-zA-Z]+-\d+$/,
    /^jss\d+$/,
    /^Mui[A-Z][a-zA-Z]+-root-\d+$/,
    /^_[a-z0-9]{5,}_[a-z0-9]+$/i,
    /^[a-zA-Z]+_[a-z0-9]{5,}$/,
    /^[a-z]+-[a-z0-9]{6,8}$/,
    /^[a-z]{1,3}[0-9a-z]{4,}$/i,
    /^[a-z]{2,4}\d{2,}[a-z]*$/i,
    /^[a-zA-Z-]+-\d{3,}$/,
    /-[a-f0-9]{8,}$/,
    /^ng-[a-z]+-\d+$/,
    /^cdk-[a-z]+-\d+$/,
    /^chakra-[a-z]+-[a-z0-9]+$/i,
    /^__[a-z]+_[a-z0-9]+__$/i
  ];
  function isUnstableId(id) {
    return UNSTABLE_ID_PATTERNS.some((pattern) => pattern.test(id));
  }
  function isUnstableClass(className) {
    return UNSTABLE_CLASS_PATTERNS.some((pattern) => pattern.test(className));
  }
  function isSelectorFragile(selector) {
    const idMatch = selector.match(/#([a-zA-Z0-9_-]+)/);
    if (idMatch && isUnstableId(idMatch[1])) {
      return true;
    }
    const classMatches = selector.matchAll(/\.([a-zA-Z0-9_-]+)/g);
    for (const match of classMatches) {
      if (isUnstableClass(match[1])) {
        return true;
      }
    }
    const nthMatch = selector.match(/:nth-child\((\d+)\)/);
    if (nthMatch && parseInt(nthMatch[1]) > 5) {
      return true;
    }
    return false;
  }
  function getStableSelector(el) {
    return getStableSelectorWithFallback(el).primary;
  }
  function getStableSelectorWithFallback(el) {
    const htmlEl = el;
    const tag = el.tagName.toLowerCase();
    const getTextFallback = () => {
      const text = htmlEl.innerText?.trim();
      if (text && text.length < 50 && !text.includes(`
`)) {
        return `${tag}:has-text("${text.slice(0, 30)}")`;
      }
      return;
    };
    const getAriaSelector = () => {
      const ariaLabel = el.getAttribute("aria-label");
      if (ariaLabel && ariaLabel.length < 50) {
        const matches = document.querySelectorAll(`${tag}[aria-label="${CSS.escape(ariaLabel)}"]`);
        if (matches.length === 1) {
          return `${tag}[aria-label="${ariaLabel}"]`;
        }
      }
      return;
    };
    const getRoleSelector = () => {
      const role = el.getAttribute("role");
      const ariaLabel = el.getAttribute("aria-label");
      if (role && ariaLabel) {
        const matches = document.querySelectorAll(`[role="${role}"][aria-label="${CSS.escape(ariaLabel)}"]`);
        if (matches.length === 1) {
          return `[role="${role}"][aria-label="${ariaLabel}"]`;
        }
      }
      if (role) {
        const text = htmlEl.innerText?.trim();
        if (text && text.length < 30) {
          return `[role="${role}"]:has-text("${text}")`;
        }
      }
      return;
    };
    const testId = el.getAttribute("data-testid") || el.getAttribute("data-cy") || el.getAttribute("data-test") || el.getAttribute("data-test-id");
    if (testId) {
      return {
        primary: `[data-testid="${testId}"]`,
        fallback: getTextFallback() || getAriaSelector(),
        isFragile: false,
        confidence: "high"
      };
    }
    if (el.id && !isUnstableId(el.id)) {
      return {
        primary: `#${el.id}`,
        fallback: getTextFallback() || getAriaSelector(),
        isFragile: false,
        confidence: "high"
      };
    }
    const ariaSelector = getAriaSelector();
    if (ariaSelector) {
      return {
        primary: ariaSelector,
        fallback: getTextFallback() || getRoleSelector(),
        isFragile: false,
        confidence: "medium"
      };
    }
    if (["button", "a"].includes(tag) || el.getAttribute("role") === "button") {
      const text = htmlEl.innerText?.trim();
      if (text && text.length < 30 && !text.includes(`
`)) {
        const selector = tag === "a" ? "a" : 'button, [role="button"]';
        const allSimilar = document.querySelectorAll(selector);
        const matchingText = Array.from(allSimilar).filter((e) => e.innerText?.trim() === text);
        if (matchingText.length === 1) {
          const structuralSelector = getSelector(el);
          return {
            primary: `${tag}:text-is("${text}")`,
            fallback: !isSelectorFragile(structuralSelector) ? structuralSelector : undefined,
            isFragile: false,
            confidence: "medium"
          };
        }
      }
    }
    if (tag === "input" || tag === "textarea" || tag === "select") {
      const name = el.getAttribute("name");
      if (name && !isUnstableId(name)) {
        const placeholder = el.getAttribute("placeholder");
        return {
          primary: `${tag}[name="${name}"]`,
          fallback: placeholder ? `${tag}[placeholder="${placeholder}"]` : undefined,
          isFragile: false,
          confidence: "medium"
        };
      }
      const placeholder = el.getAttribute("placeholder");
      if (placeholder && placeholder.length < 40) {
        const matches = document.querySelectorAll(`${tag}[placeholder="${CSS.escape(placeholder)}"]`);
        if (matches.length === 1) {
          return {
            primary: `${tag}[placeholder="${placeholder}"]`,
            fallback: undefined,
            isFragile: false,
            confidence: "medium"
          };
        }
      }
    }
    const roleSelector = getRoleSelector();
    if (roleSelector) {
      const structuralSelector = getSelector(el);
      return {
        primary: roleSelector,
        fallback: !isSelectorFragile(structuralSelector) ? structuralSelector : undefined,
        isFragile: false,
        confidence: "medium"
      };
    }
    const structuralSelector = getSelector(el);
    const isFragile = isSelectorFragile(structuralSelector);
    let fallback;
    if (isFragile) {
      fallback = getTextFallback() || getRoleSelector();
    }
    return {
      primary: structuralSelector,
      fallback,
      isFragile,
      confidence: "low"
    };
  }
  function getVisibleText(el) {
    const clone = el.cloneNode(true);
    clone.querySelectorAll("svg, script, style, noscript, template").forEach((n) => n.remove());
    return clone.innerText ?? "";
  }
  function elementTextMatches(el, parsed) {
    const text = getVisibleText(el);
    return textMatches(text, parsed);
  }
  var NON_RENDERED_TEXT = new Set(["SCRIPT", "STYLE", "NOSCRIPT", "TEMPLATE", "TITLE"]);
  function containsDeep(ancestor, node) {
    let cur = node;
    while (cur) {
      if (cur === ancestor)
        return true;
      cur = cur.parentNode ?? cur.host ?? null;
    }
    return false;
  }
  function textMatchesInDocument(parsed) {
    const candidates = queryAllDeep(parsed.baseSelector).filter((el) => !NON_RENDERED_TEXT.has(el.tagName) && elementTextMatches(el, parsed));
    return candidates.filter((el) => !candidates.some((other) => other !== el && containsDeep(el, other)));
  }
  function isOffCanvas(el) {
    const r = el.getBoundingClientRect();
    return r.right + window.scrollX <= 0 || r.bottom + window.scrollY <= 0;
  }
  function isActionable(el) {
    const cs = getComputedStyle(el);
    if (cs.display === "none" || cs.visibility === "hidden" || cs.opacity === "0")
      return false;
    const r = el.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0)
      return false;
    return !isOffCanvas(el);
  }
  function resolveSelector(selector) {
    if (!TEXT_PSEUDO_RE.test(selector)) {
      return document.querySelector(selector) || queryAllDeep(selector)[0] || null;
    }
    const parsed = parseTextSelector(selector);
    if (!parsed)
      return document.querySelector(selector);
    const matches = textMatchesInDocument(parsed);
    return matches.find(isActionable) || matches[0] || null;
  }
  function resolveSelectorAll(selector) {
    if (!TEXT_PSEUDO_RE.test(selector)) {
      return queryAllDeep(selector);
    }
    const parsed = parseTextSelector(selector);
    if (!parsed)
      return Array.from(document.querySelectorAll(selector));
    return textMatchesInDocument(parsed);
  }
  function resolveRefOrSelector(ref, selector) {
    if (ref) {
      const result = refRegistry.resolveWithStatus(ref);
      if (result.element) {
        stats.refsResolved++;
        return { element: result.element, targetDesc: `@${ref}` };
      }
      stats.refsStale++;
      const errorMsg = refFailureMessage(ref, result.status);
      return { element: null, targetDesc: `@${ref}`, error: errorMsg };
    }
    if (selector) {
      const el = resolveSelector(selector);
      return { element: el, targetDesc: selector };
    }
    return { element: null, targetDesc: "(none)", error: "ref or selector is required" };
  }
  function refFailureMessage(ref, status) {
    const high = refRegistry.getStats().highWaterMark;
    const fresh = "Run `hj tree` (or `hj map`) for current refs, or target by text instead — " + "`hj click 'button:text(save)'` survives re-renders, refs do not.";
    if (status === "never_assigned") {
      return high === 0 ? `Ref @${ref} was never assigned — no refs exist yet because nothing has been listed on this page. Run \`hj tree\` (or \`hj map\`) first; it assigns the refs that \`hj click <ref>\` uses.` : `Ref @${ref} was never assigned (highest ref is @${high}). ${fresh}`;
    }
    if (status === "removed_from_dom") {
      return `Ref @${ref} pointed to an element that has since been removed from the DOM — the page re-rendered or navigated. ${fresh}`;
    }
    return `Ref @${ref} is stale (its element was garbage collected). ${fresh}`;
  }
  function resolveRefOrSelectorAll(ref, selector) {
    if (ref) {
      const result = refRegistry.resolveWithStatus(ref);
      if (result.element) {
        stats.refsResolved++;
        return { elements: [result.element], targetDesc: `@${ref}` };
      }
      stats.refsStale++;
      const errorMsg = refFailureMessage(ref, result.status);
      return { elements: [], targetDesc: `@${ref}`, error: errorMsg };
    }
    if (selector) {
      const els = resolveSelectorAll(selector);
      return { elements: els, targetDesc: selector };
    }
    return { elements: [], targetDesc: "(none)", error: "ref or selector is required" };
  }
  function extractElement(el) {
    const rect = el.getBoundingClientRect();
    const attrs = {};
    for (const attr of el.attributes) {
      attrs[attr.name] = attr.value;
    }
    return {
      tagName: el.tagName.toLowerCase(),
      id: el.id,
      className: el.className?.toString() || "",
      textContent: el.textContent?.slice(0, 1000) || "",
      innerText: el.innerText?.slice(0, 1000) || "",
      outerHTML: el.outerHTML.slice(0, 5000),
      attributes: attrs,
      rect: {
        x: rect.x,
        y: rect.y,
        width: rect.width,
        height: rect.height,
        top: rect.top,
        right: rect.right,
        bottom: rect.bottom,
        left: rect.left,
        toJSON: () => rect
      }
    };
  }
  function inspectElement(el, options = {}) {
    const htmlEl = el;
    const rect = el.getBoundingClientRect();
    const computed = getComputedStyle(el);
    const inViewport = rect.top < window.innerHeight && rect.bottom > 0 && rect.left < window.innerWidth && rect.right > 0;
    let depth = 0;
    let parent = el.parentElement;
    while (parent) {
      depth++;
      parent = parent.parentElement;
    }
    const attrs = {};
    for (const attr of el.attributes) {
      attrs[attr.name] = attr.value;
    }
    const dataset = {};
    if (htmlEl.dataset) {
      for (const key of Object.keys(htmlEl.dataset)) {
        dataset[key] = htmlEl.dataset[key] || "";
      }
    }
    const childTags = [
      ...new Set(Array.from(el.children).map((c) => c.tagName.toLowerCase()))
    ];
    return {
      selector: getSelector(el),
      tagName: el.tagName.toLowerCase(),
      id: el.id || undefined,
      classList: Array.from(el.classList),
      box: {
        x: Math.round(rect.x),
        y: Math.round(rect.y),
        width: Math.round(rect.width),
        height: Math.round(rect.height),
        visible: inViewport && computed.display !== "none" && computed.visibility !== "hidden",
        display: computed.display,
        visibility: computed.visibility,
        opacity: parseFloat(computed.opacity)
      },
      offsets: {
        offsetTop: htmlEl.offsetTop,
        offsetLeft: htmlEl.offsetLeft,
        offsetWidth: htmlEl.offsetWidth,
        offsetHeight: htmlEl.offsetHeight,
        offsetParent: htmlEl.offsetParent ? getSelector(htmlEl.offsetParent) : null,
        scrollTop: htmlEl.scrollTop,
        scrollLeft: htmlEl.scrollLeft,
        scrollWidth: htmlEl.scrollWidth,
        scrollHeight: htmlEl.scrollHeight
      },
      text: {
        innerText: htmlEl.innerText?.slice(0, 500) || "",
        textContent: el.textContent?.slice(0, 500) || "",
        value: htmlEl.value || undefined,
        placeholder: htmlEl.placeholder || undefined,
        innerHTML: el.innerHTML.slice(0, 1000)
      },
      attributes: attrs,
      dataset,
      properties: {
        hidden: htmlEl.hidden,
        disabled: htmlEl.disabled,
        checked: htmlEl.checked,
        selected: htmlEl.selected,
        open: htmlEl.open,
        type: htmlEl.type || undefined,
        name: htmlEl.name || undefined,
        required: htmlEl.required,
        readOnly: htmlEl.readOnly,
        href: htmlEl.href || undefined,
        target: htmlEl.target || undefined,
        src: htmlEl.src || undefined,
        alt: htmlEl.alt || undefined,
        role: el.getAttribute("role") || undefined,
        ariaLabel: el.getAttribute("aria-label") || undefined,
        ariaExpanded: el.getAttribute("aria-expanded") === "true",
        ariaHidden: el.getAttribute("aria-hidden") === "true",
        ariaDisabled: el.getAttribute("aria-disabled") === "true",
        ariaSelected: el.getAttribute("aria-selected") === "true",
        ariaCurrent: el.getAttribute("aria-current") || undefined,
        isContentEditable: htmlEl.isContentEditable,
        contentEditable: htmlEl.contentEditable,
        isCustomElement: el.tagName.includes("-"),
        shadowRoot: !!el.shadowRoot
      },
      hierarchy: {
        parent: el.parentElement ? getSelector(el.parentElement) : null,
        children: el.children.length,
        childTags,
        previousSibling: el.previousElementSibling?.tagName.toLowerCase(),
        nextSibling: el.nextElementSibling?.tagName.toLowerCase(),
        depth
      },
      styles: {
        display: computed.display,
        position: computed.position,
        visibility: computed.visibility,
        opacity: computed.opacity,
        overflow: computed.overflow,
        zIndex: computed.zIndex,
        pointerEvents: computed.pointerEvents,
        cursor: computed.cursor,
        color: computed.color,
        backgroundColor: computed.backgroundColor,
        fontSize: computed.fontSize,
        fontWeight: computed.fontWeight
      },
      allStyles: options.fullStyles ? getAllComputedStyles(computed) : undefined,
      matchedRules: options.matchedRules ? getMatchedCSSRules(el) : undefined
    };
  }
  function getAllComputedStyles(computed) {
    const styles = {};
    for (let i = 0;i < computed.length; i++) {
      const prop = computed[i];
      styles[prop] = computed.getPropertyValue(prop);
    }
    return styles;
  }
  function getMatchedCSSRules(el) {
    const matched = [];
    const htmlEl = el;
    if (htmlEl.style && htmlEl.style.length > 0) {
      const props = {};
      for (let i = 0;i < htmlEl.style.length; i++) {
        const prop = htmlEl.style[i];
        props[prop] = htmlEl.style.getPropertyValue(prop);
      }
      matched.push({
        selector: "[inline]",
        source: "inline",
        specificity: [1, 0, 0],
        properties: props
      });
    }
    for (const sheet of document.styleSheets) {
      try {
        if (!sheet.cssRules)
          continue;
        const source = sheet.href || sheet.ownerNode?.tagName?.toLowerCase() === "style" ? "<style>" : "unknown";
        for (const rule of sheet.cssRules) {
          if (rule instanceof CSSStyleRule) {
            try {
              if (el.matches(rule.selectorText)) {
                const props = {};
                for (let i = 0;i < rule.style.length; i++) {
                  const prop = rule.style[i];
                  props[prop] = rule.style.getPropertyValue(prop);
                }
                matched.push({
                  selector: rule.selectorText,
                  source: sheet.href || source,
                  specificity: calculateSpecificity(rule.selectorText),
                  properties: props
                });
              }
            } catch {}
          }
        }
      } catch {}
    }
    matched.sort((a, b) => {
      for (let i = 0;i < 3; i++) {
        if (a.specificity[i] !== b.specificity[i]) {
          return a.specificity[i] - b.specificity[i];
        }
      }
      return 0;
    });
    return matched;
  }
  function calculateSpecificity(selector) {
    let ids = 0;
    let classes = 0;
    let elements = 0;
    const withoutNot = selector.replace(/:not\(([^)]+)\)/g, (_, inner) => {
      const innerSpec = calculateSpecificity(inner);
      ids += innerSpec[0];
      classes += innerSpec[1];
      elements += innerSpec[2];
      return "";
    });
    ids += (withoutNot.match(/#[a-zA-Z_-][\w-]*/g) || []).length;
    classes += (withoutNot.match(/\.[a-zA-Z_-][\w-]*/g) || []).length;
    classes += (withoutNot.match(/\[[^\]]+\]/g) || []).length;
    classes += (withoutNot.match(/:[a-zA-Z_-][\w-]*/g) || []).length;
    const elementsOnly = withoutNot.replace(/#[a-zA-Z_-][\w-]*/g, "").replace(/\.[a-zA-Z_-][\w-]*/g, "").replace(/\[[^\]]+\]/g, "").replace(/:[a-zA-Z_-][\w-]*/g, "");
    elements += (elementsOnly.match(/[a-zA-Z_-][\w-]*/g) || []).length;
    elements += (withoutNot.match(/::[a-zA-Z_-][\w-]*/g) || []).length;
    return [ids, classes, elements];
  }
  var FILTER_PRESETS = {
    none: {},
    xinjs: {
      interestingClasses: ["-xin-event", "-xin-data", "-xin-"],
      interestingAttributes: ["aria-", "role", "title", "data-"],
      ignoreClasses: [
        "^animate-",
        "^transition-",
        "^fade-"
      ]
    },
    b8rjs: {
      interestingAttributes: [
        "data-event",
        "data-bind",
        "data-list",
        "data-component",
        "aria-",
        "role",
        "title"
      ],
      ignoreClasses: ["^animate-", "^transition-"]
    },
    tailwind: {
      ignoreClasses: [
        "^flex",
        "^grid",
        "^block",
        "^inline",
        "^hidden",
        "^p-",
        "^m-",
        "^px-",
        "^py-",
        "^mx-",
        "^my-",
        "^pt-",
        "^pb-",
        "^pl-",
        "^pr-",
        "^mt-",
        "^mb-",
        "^ml-",
        "^mr-",
        "^gap-",
        "^space-",
        "^w-",
        "^h-",
        "^min-",
        "^max-",
        "^bg-",
        "^text-",
        "^border-",
        "^ring-",
        "^shadow-",
        "^font-",
        "^text-",
        "^leading-",
        "^tracking-",
        "^rounded",
        "^border",
        "^opacity-",
        "^blur-",
        "^brightness-",
        "^transition",
        "^duration-",
        "^ease-",
        "^delay-",
        "^scale-",
        "^rotate-",
        "^translate-",
        "^skew-",
        "^cursor-",
        "^select-",
        "^pointer-",
        "^absolute",
        "^relative",
        "^fixed",
        "^sticky",
        "^static",
        "^top-",
        "^right-",
        "^bottom-",
        "^left-",
        "^inset-",
        "^z-",
        "^overflow-",
        "^truncate",
        "^justify-",
        "^items-",
        "^content-",
        "^self-",
        "^place-",
        "^col-",
        "^row-",
        "^order-",
        "^sm:",
        "^md:",
        "^lg:",
        "^xl:",
        "^2xl:",
        "^hover:",
        "^focus:",
        "^active:",
        "^disabled:",
        "^group-",
        "^dark:"
      ],
      interestingAttributes: ["aria-", "role", "title", "data-"]
    },
    react: {
      ignoreAttributes: [
        "__reactFiber",
        "__reactProps",
        "__reactEvents",
        "data-reactroot",
        "data-reactid"
      ],
      ignoreClasses: ["^css-"],
      interestingAttributes: ["aria-", "role", "title", "data-testid", "data-cy"]
    },
    minimal: {
      ignoreAttributes: ["style", "class"],
      ignoreClasses: [".*"]
    },
    smart: {
      interestingClasses: ["-xin-event", "-xin-data"],
      interestingAttributes: [
        "aria-",
        "role",
        "title",
        "data-event",
        "data-bind",
        "data-list",
        "data-component",
        "data-testid",
        "disabled",
        "hidden",
        "open",
        "checked",
        "selected"
      ],
      ignoreElements: [
        "script",
        "style",
        "link",
        "meta",
        "noscript",
        '[id^="__"]'
      ],
      ignoreClasses: [
        "^animate-",
        "^transition-",
        "^fade-",
        "^slide-",
        "^is-",
        "^has-",
        "^was-"
      ],
      ignoreAttributes: ["style"]
    }
  };
  function detectFramework() {
    const detected = [];
    try {
      if (document.querySelector('[class*="-xin-"]') || typeof window.xin !== "undefined") {
        detected.push("xinjs");
      }
      if (document.querySelector("[data-event]") || document.querySelector("[data-bind]") || typeof window.b8r !== "undefined") {
        detected.push("b8rjs");
      }
      const hasReactRoot = document.querySelector("[data-reactroot]") !== null;
      const hasReactGlobal = typeof window.React !== "undefined";
      const hasReactFiber = Array.from(document.body?.children || []).some((el) => Object.keys(el).some((key) => key.startsWith("__reactFiber") || key.startsWith("__reactProps")));
      if (hasReactRoot || hasReactGlobal || hasReactFiber) {
        detected.push("react");
      }
      const hasTailwind = document.querySelector('[class*="flex"]') && document.querySelector('[class*="p-"]') && document.querySelector('[class*="text-"]');
      if (hasTailwind) {
        detected.push("tailwind");
      }
    } catch (err) {
      console.warn(`${LOG_PREFIX} Framework detection failed:`, err);
    }
    return detected;
  }
  function mergeFilterRules(...rules) {
    const merged = {
      ignoreClasses: [],
      ignoreAttributes: [],
      ignoreElements: [],
      interestingClasses: [],
      interestingAttributes: [],
      onlySelectors: []
    };
    for (const rule of rules) {
      if (!rule)
        continue;
      if (rule.ignoreClasses)
        merged.ignoreClasses.push(...rule.ignoreClasses);
      if (rule.ignoreAttributes)
        merged.ignoreAttributes.push(...rule.ignoreAttributes);
      if (rule.ignoreElements)
        merged.ignoreElements.push(...rule.ignoreElements);
      if (rule.interestingClasses)
        merged.interestingClasses.push(...rule.interestingClasses);
      if (rule.interestingAttributes)
        merged.interestingAttributes.push(...rule.interestingAttributes);
      if (rule.onlySelectors)
        merged.onlySelectors.push(...rule.onlySelectors);
    }
    return merged;
  }
  function matchesPatterns(value, patterns) {
    for (const pattern of patterns) {
      try {
        if (new RegExp(pattern).test(value))
          return true;
      } catch {
        if (value === pattern || value.includes(pattern))
          return true;
      }
    }
    return false;
  }
  function filterClasses(classes, rules) {
    const ignored = [];
    const interesting = [];
    const other = [];
    for (const cls of classes) {
      if (rules.ignoreClasses?.length && matchesPatterns(cls, rules.ignoreClasses)) {
        ignored.push(cls);
      } else if (rules.interestingClasses?.length && matchesPatterns(cls, rules.interestingClasses)) {
        interesting.push(cls);
      } else {
        other.push(cls);
      }
    }
    return { ignored, interesting, other };
  }
  function isInterestingAttribute(name, rules) {
    if (rules.ignoreAttributes?.some((pattern) => name.startsWith(pattern) || name === pattern)) {
      return false;
    }
    if (rules.interestingAttributes?.some((pattern) => name.startsWith(pattern) || name === pattern)) {
      return true;
    }
    return false;
  }
  function shouldIgnoreElement(el, rules) {
    if (!rules.ignoreElements?.length)
      return false;
    for (const selector of rules.ignoreElements) {
      try {
        if (el.matches(selector))
          return true;
      } catch {
        if (el.tagName.toLowerCase() === selector.toLowerCase())
          return true;
      }
    }
    return false;
  }
  function matchesOnlyFilter(el, rules) {
    if (!rules.onlySelectors?.length)
      return true;
    for (const selector of rules.onlySelectors) {
      try {
        if (el.matches(selector))
          return true;
      } catch {
        continue;
      }
    }
    return false;
  }
  var INTERACTIVE_TAGS = new Set([
    "A",
    "BUTTON",
    "INPUT",
    "SELECT",
    "TEXTAREA",
    "DETAILS",
    "SUMMARY"
  ]);
  var DEFAULT_INTERESTING_CLASSES = ["-xin-event", "-xin-data", "-xin-"];
  var DEFAULT_INTERESTING_ATTRS = [
    "aria-",
    "role",
    "title",
    "href",
    "src",
    "alt",
    "part",
    "data-event",
    "data-bind",
    "data-list",
    "data-component",
    "data-testid",
    "disabled",
    "hidden",
    "open",
    "checked",
    "selected",
    "required",
    "readonly",
    "type",
    "name",
    "value",
    "placeholder"
  ];
  var DEFAULT_IGNORE_SELECTORS = [
    "script",
    "style",
    "link",
    "meta",
    "noscript",
    "svg",
    "path",
    "[data-reactroot-hidden]",
    "#__react-devtools-global-hook__",
    '[class*="__reactdevtools"]',
    "#__vconsole",
    '[id^="__"]'
  ];
  function checkVisibility(el) {
    const htmlEl = el;
    if (htmlEl.hidden) {
      return { visible: false, reason: "hidden-attr" };
    }
    if (el.getAttribute("aria-hidden") === "true") {
      return { visible: false, reason: "aria-hidden" };
    }
    const closedDetails = el.closest("details:not([open])");
    if (closedDetails && !el.closest("summary")) {
      return { visible: false, reason: "collapsed-details" };
    }
    const computed = getComputedStyle(el);
    if (computed.display === "none") {
      return { visible: false, reason: "display" };
    }
    if (computed.visibility === "hidden") {
      return { visible: false, reason: "visibility" };
    }
    const opacity = parseFloat(computed.opacity);
    if (opacity === 0) {
      return { visible: false, reason: "opacity" };
    }
    if (opacity < 0.05) {
      return { visible: false, reason: "near-transparent" };
    }
    if (computed.pointerEvents === "none") {
      return { visible: false, reason: "pointer-events-none" };
    }
    if (computed.clip === "rect(0px, 0px, 0px, 0px)" || computed.clipPath === "inset(100%)" || computed.clipPath === "polygon(0 0, 0 0, 0 0, 0 0)") {
      return { visible: false, reason: "clipped" };
    }
    const rect = el.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) {
      return { visible: false, reason: "zero-size" };
    }
    const inViewport = rect.bottom > 0 && rect.top < window.innerHeight && rect.right > 0 && rect.left < window.innerWidth;
    if (!inViewport && (rect.width > 0 || rect.height > 0)) {
      return { visible: false, reason: "off-screen" };
    }
    return { visible: true };
  }
  function getInputLabel(el) {
    const htmlEl = el;
    const ariaLabel = el.getAttribute("aria-label");
    if (ariaLabel)
      return ariaLabel;
    const labelledBy = el.getAttribute("aria-labelledby");
    if (labelledBy) {
      const labelEl = document.getElementById(labelledBy);
      if (labelEl)
        return labelEl.textContent?.trim();
    }
    if (htmlEl.id) {
      const label = document.querySelector(`label[for="${htmlEl.id}"]`);
      if (label)
        return label.textContent?.trim();
    }
    const parentLabel = el.closest("label");
    if (parentLabel) {
      const clone = parentLabel.cloneNode(true);
      const inputs = clone.querySelectorAll("input, select, textarea");
      inputs.forEach((input) => input.remove());
      const text = clone.textContent?.trim();
      if (text)
        return text;
    }
    if (htmlEl.placeholder)
      return htmlEl.placeholder;
    return;
  }
  function buildAffordanceMap(opts = {}) {
    const globalName = opts.global || "tosiAgent";
    const agent = globalThis[globalName];
    if (agent && typeof agent.describe === "function") {
      try {
        const description = agent.describe();
        const wiring = description?.wiring;
        const shapeWarning = wiring === undefined ? `${globalName}.describe() returned no 'wiring' — this haltija understands the agent ` + `surface as { wiring: [{ tag, id, label, on }] }. The map below is passed through ` + `unchanged and may be missing structure; the schematic will be empty. Check the ` + `tosijs version, or use hj map with the DOM fallback (a page without tosiAgent).` : !Array.isArray(wiring) ? `${globalName}.describe().wiring is ${typeof wiring}, expected an array — passing it ` + `through unchanged, but the schematic cannot render it.` : undefined;
        const d = description;
        const surfaceVersion = d?.version ?? agent.version;
        const surfaceMajor = surfaceVersion && typeof surfaceVersion === "object" && typeof surfaceVersion.surface === "string" ? surfaceVersion.surface.split(".")[0] : null;
        const versionWarning = surfaceMajor !== null && surfaceMajor !== "1" ? `${globalName} reports agent surface ${surfaceVersion.surface}; this haltija reads surface ` + `1.x, so fields may be missing or misread. Update haltija.` : undefined;
        const warning = [shapeWarning, versionWarning].filter(Boolean).join(" ") || undefined;
        const closedHint = d?.exposure === "closed" && Array.isArray(wiring) && wiring.length === 0 ? `The app exposes no wiring: exposure is 'closed', the tosijs default. Its author enables ` + `it with expose: { roots } (add write: true to allow write()). Until then, find controls ` + `with hj tree and drive them with hj click / hj type.` : undefined;
        const actions = Array.isArray(d?.actions) ? d.actions : undefined;
        const writeAdvice = d?.writable === false ? `This surface is READ-ONLY (describe().writable is false): ${globalName}.write() will be ` + `refused, so act through actions or realistic input instead.` : d?.writable === true ? `${globalName}.write(path, value) for a ⟷ two-way binding.` : `${globalName}.write(path, value) for a ⟷ two-way binding (writability not reported ` + `by this surface; it may refuse).`;
        const callAdvice = actions && actions.length === 0 ? `It exposes no actions.` : `${globalName}.call(actionPath) for an action${actions ? ` (one of: ${actions.slice(0, 8).join(", ")}${actions.length > 8 ? ", …" : ""})` : ""}.`;
        return {
          url: location.href,
          title: document.title,
          source: "tosi-agent",
          global: globalName,
          agentSurfaceVersion: surfaceVersion,
          ...warning ? { warning } : {},
          ...closedHint ? { hint: closedHint } : {},
          ...description,
          act: {
            note: `Act through the paths, not synthesized input. ${writeAdvice} ${callAdvice}` + (actions && actions.length === 0 ? "" : ` Run one with: hj eval "${globalName}.call('some.action')"`),
            legend: {
              "⟷": "two-way binding — user-writable; writing the path updates the UI and app state",
              "⟵": "bound to DOM — display only; it reflects the path, writing the DOM will not stick",
              none: "static content — not bound to app state"
            }
          }
        };
      } catch (err) {
        return {
          url: location.href,
          title: document.title,
          source: "dom",
          agentError: `${globalName}.describe() threw: ${err?.message || err}. Falling back to DOM reconstruction.`,
          ...buildDomAffordances(opts.maxNodes)
        };
      }
    }
    return {
      url: location.href,
      title: document.title,
      source: "dom",
      hint: `No agent surface found at globalThis.${globalName}. This map is reconstructed from the DOM, ` + `so it has no binding provenance (what a control is wired to). A tosijs app can expose the ` + `real wiring via enableAgentInterface().`,
      ...buildDomAffordances(opts.maxNodes)
    };
  }
  function serverHeaders(extra = {}) {
    const token = window.__haltija_config__?.token;
    return token ? { ...extra, "X-Haltija-Token": String(token) } : { ...extra };
  }
  function isOwnWidget(el) {
    if (el.tagName === TAG_NAME.toUpperCase())
      return true;
    try {
      return !!el.closest?.(TAG_NAME);
    } catch {
      return false;
    }
  }
  function queryAllDeep(selector, root = document) {
    const out = [];
    const visit = (node) => {
      try {
        for (const el of node.querySelectorAll(selector)) {
          if (!isOwnWidget(el))
            out.push(el);
        }
      } catch {}
      for (const el of Array.from(node.querySelectorAll("*"))) {
        if (isOwnWidget(el))
          continue;
        const sr = el.shadowRoot;
        if (sr)
          visit(sr);
      }
    };
    visit(root);
    return out;
  }
  function findCanvasesDeep(root = document) {
    const found = [];
    const visit = (node) => {
      for (const el of Array.from(node.querySelectorAll("*"))) {
        if (el.tagName === "CANVAS")
          found.push(el);
        const sr = el.shadowRoot;
        if (sr)
          visit(sr);
      }
    };
    visit(root);
    return found;
  }
  function resolveCanvasDeep(selector) {
    const all = findCanvasesDeep();
    if (!selector || !String(selector).trim()) {
      if (!all.length)
        return { canvas: null };
      const largest = all.slice().sort((a, b) => b.width * b.height - a.width * a.height)[0];
      return {
        canvas: largest,
        note: all.length > 1 ? `page has ${all.length} canvases; captured the largest (${largest.width}×${largest.height}). Pass a selector to choose another.` : undefined
      };
    }
    const sel = String(selector).trim();
    if (sel.includes(">>>")) {
      const parts = sel.split(">>>").map((p) => p.trim()).filter(Boolean);
      let scope = document;
      let el = null;
      for (const part of parts) {
        if (!scope)
          return { canvas: null };
        el = scope.querySelector(part);
        if (!el)
          return { canvas: null };
        scope = el.shadowRoot || el;
      }
      return { canvas: el && el.tagName === "CANVAS" ? el : scope?.querySelector?.("canvas") || null };
    }
    const light = resolveSelector(sel);
    if (light && light.tagName === "CANVAS")
      return { canvas: light };
    if (light) {
      const inHost = light.shadowRoot?.querySelector("canvas");
      if (inHost)
        return { canvas: inHost };
    }
    const nonCanvas = light && light.tagName !== "CANVAS" ? light : undefined;
    const tokens = sel.split(/\s+/).filter(Boolean);
    if (tokens.length > 1) {
      const descend = (scope, i) => {
        if (i >= tokens.length)
          return null;
        const rest = tokens.slice(i).join(" ");
        const direct = scope.querySelector(rest);
        if (direct && direct.tagName === "CANVAS")
          return direct;
        for (const cand of Array.from(scope.querySelectorAll(tokens[i]))) {
          const sr = cand.shadowRoot;
          if (!sr)
            continue;
          const hit = descend(sr, i + 1);
          if (hit)
            return hit;
        }
        return null;
      };
      const crossed = descend(document, 0);
      if (crossed)
        return { canvas: crossed };
    }
    for (const el of Array.from(document.querySelectorAll("*"))) {
      const sr = el.shadowRoot;
      if (!sr)
        continue;
      const hit = sr.querySelector(sel);
      if (hit && hit.tagName === "CANVAS")
        return { canvas: hit };
    }
    return nonCanvas ? { canvas: null, matchedNonCanvas: nonCanvas } : { canvas: null };
  }
  function collectCanvasThumbnails(maxEdge = 320) {
    const out = [];
    for (const el of findCanvasesDeep()) {
      const c = el;
      if (!c.width || !c.height)
        continue;
      if (!isEffectivelyVisible(c))
        continue;
      const scale = Math.min(1, maxEdge / Math.max(c.width, c.height));
      const w = Math.max(1, Math.round(c.width * scale));
      const h = Math.max(1, Math.round(c.height * scale));
      const label = `canvas${c.id ? "#" + c.id : ""} ${c.width}×${c.height}`;
      const ref = refRegistry.assign(c);
      const r0 = c.getBoundingClientRect();
      const rect = { x: Math.round(r0.left + window.scrollX), y: Math.round(r0.top + window.scrollY), w: Math.round(r0.width), h: Math.round(r0.height) };
      try {
        const tmp = document.createElement("canvas");
        tmp.width = w;
        tmp.height = h;
        tmp.getContext("2d").drawImage(c, 0, 0, w, h);
        out.push({ ref, label, image: tmp.toDataURL("image/png"), w, h, rect });
      } catch (err) {
        out.push({ ref, label, w, h: 24, rect, error: /security|tainted/i.test(err?.message || err?.name || "") ? "cross-origin: pixels unreadable" : "unreadable" });
      }
    }
    return out;
  }
  function renderMapSchematic(map, canvases = [], banner, fullPage = false, layoutMode = "auto", extra = {}) {
    const PAD = 8;
    const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
    const records = map.source === "tosi-agent" ? map.wiring || [] : toFloorplanRecords(map.nodes || [], canvases).map((r) => r.ref ? { ...r, ref: `@${r.ref}` } : r);
    const finite = (b) => !!b && [b.x, b.y, b.width, b.height].every((v) => typeof v === "number" && Number.isFinite(v));
    const withRect = records.filter((r) => finite(r.bounds)).length;
    const boundsCoverage = `${withRect}/${records.length}`;
    const geometric = layoutMode === "geometric" ? withRect > 0 : layoutMode === "structural" ? false : records.length > 0 && withRect / records.length >= 0.5;
    const BANNER_H = banner ? 26 : 0;
    const bannerSvg = (width) => banner ? `<rect x="0" y="0" width="${width}" height="${BANNER_H}" fill="#7f1d1d"/>` + `<text x="${PAD}" y="17" font-family="ui-monospace,Menlo,monospace" font-size="11" font-weight="bold" fill="#fee2e2">${esc(banner)}</text>` : "";
    if (geometric) {
      const within = fullPage ? undefined : extra.within || { x: window.scrollX, y: window.scrollY, width: Math.max(1, window.innerWidth), height: Math.max(1, window.innerHeight) };
      const result = schematic({ wiring: records, ...map.source === "tosi-agent" ? {} : { introspected: true } }, { within, targetSize: 0, pad: PAD, maxCaption: 200, refStyle: "pill" });
      const w = Number(/\bwidth="([\d.]+)"/.exec(result.svg)?.[1] || 0);
      const h = Number(/\bheight="([\d.]+)"/.exec(result.svg)?.[1] || 0);
      if (w > 0 && h > 0) {
        const bannerCtx = banner ? document.createElement("canvas").getContext("2d") : null;
        if (bannerCtx)
          bannerCtx.font = "bold 11px ui-monospace, Menlo, monospace";
        const bannerW = bannerCtx ? Math.ceil(bannerCtx.measureText(banner).width) + PAD * 2 : 0;
        const width = Math.max(Math.ceil(w), bannerW);
        const height = Math.ceil(h + BANNER_H);
        const hl = extra.highlight?.rect;
        const inner = hl ? result.svg.replace(/<\/svg>$/, `<rect x="${hl.x}" y="${hl.y}" width="${hl.width}" height="${hl.height}" fill="rgba(99,102,241,0.12)" stroke="#6366f1" stroke-width="3" stroke-dasharray="8 4"/></svg>`) : result.svg;
        const svg = `<?xml version="1.0" encoding="UTF-8"?>` + `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">` + `<rect width="${width}" height="${height}" fill="#ffffff"/>` + bannerSvg(width) + inner.replace("<svg ", `<svg x="0" y="${BANNER_H}" `) + `</svg>`;
        return { svg, width, height, layout: "geometric", boundsCoverage, ...result.note ? { note: result.note } : {} };
      }
    }
    const ROW = 22;
    const FONT = "11px ui-monospace, Menlo, monospace";
    const measureCtx = document.createElement("canvas").getContext("2d");
    measureCtx.font = FONT;
    const textW = (s) => measureCtx.measureText(s).width;
    const toBoxes = () => {
      if (map.source === "tosi-agent") {
        return (map.wiring || []).map((w, i) => {
          const bound = [];
          for (const [k, v] of Object.entries(w)) {
            if (["tag", "id", "part", "role", "label", "text", "on", "list", "detail", "bounds"].includes(k))
              continue;
            if (typeof v === "string")
              bound.push(`${k}: ${v}`);
          }
          if (typeof w.text === "string" && PROVENANCE_TOKENS.some((t) => w.text.includes(t)))
            bound.push(String(w.text));
          const handlers = w.on ? Object.entries(w.on).map(([ev, path]) => `${ev} → ${Array.isArray(path) ? path.join(",") : path}`) : [];
          return {
            handle: `#${i}`,
            label: `${w.tag}${w.id ? "#" + w.id : ""}${w.label ? ` "${w.label}"` : ""}`,
            detail: [...bound, ...handlers].join("  |  ") || (typeof w.text === "string" ? w.text : ""),
            children: []
          };
        });
      }
      const walk = (n) => ({
        handle: n.ref ? `@${n.ref}` : "",
        label: `${n.tag}${n.role ? `[${n.role}]` : ""}`,
        detail: [n.label, n.text, n.value !== undefined ? `= ${n.value}` : "", n.href].filter(Boolean).join("  ").slice(0, 200),
        colors: n.colors,
        contrastFail: n.contrastFail,
        children: (n.children || []).map(walk)
      });
      return (map.nodes || []).map(walk);
    };
    const headOf = (b) => `${b.handle ? b.handle + " " : ""}${b.label}`;
    const GAP = 12;
    const measure = (b) => {
      const own = PAD * 2 + textW(headOf(b)) + (b.detail ? GAP + textW(b.detail) : 0);
      if (!b.children.length)
        return { w: Math.max(120, Math.ceil(own)), h: ROW };
      const kids = b.children.map(measure);
      return {
        w: Math.ceil(Math.max(own, ...kids.map((k) => k.w))) + PAD * 2,
        h: ROW + kids.reduce((a, k) => a + k.h + 4, 0) + PAD
      };
    };
    const parts = [];
    let uniformW = 0;
    const draw = (b, x, y, depth) => {
      const m = measure(b);
      const w = depth === 0 && uniformW ? uniformW : m.w;
      const fill = b.colors?.bg || ["#f8fafc", "#eef2f7", "#e6ecf3", "#dde5ee"][Math.min(depth, 3)];
      const selected = !!b.handle && !!extra.highlight?.refs.includes(b.handle.slice(1));
      const stroke = selected ? "#6366f1" : b.colors?.border || (b.colors ? "rgba(0,0,0,.15)" : "#94a3b8");
      parts.push(`<rect x="${x}" y="${y}" width="${w}" height="${m.h}" rx="4" fill="${fill}" stroke="${stroke}" stroke-width="${selected ? 3 : 1}"/>`);
      if (b.contrastFail)
        parts.push(`<rect x="${x}" y="${y}" width="4" height="${m.h}" fill="#dc2626"/>`);
      const fg = b.colors?.fg || "#0f172a";
      const head = headOf(b);
      parts.push(`<text x="${x + PAD}" y="${y + 15}" font-family="ui-monospace,Menlo,monospace" font-size="11" fill="${fg}">${esc(head)}</text>`);
      let dx = x + PAD + textW(head) + GAP;
      if (b.detail) {
        parts.push(`<text x="${dx}" y="${y + 15}" font-family="ui-monospace,Menlo,monospace" font-size="11" fill="${fg}" opacity="0.85">${esc(b.detail)}</text>`);
        dx += textW(b.detail) + GAP;
      }
      if (b.contrastFail) {
        parts.push(`<text x="${dx}" y="${y + 15}" font-family="ui-monospace,Menlo,monospace" font-size="11" font-weight="bold" fill="#b91c1c">${esc("⚠ contrast " + b.contrastFail)}</text>`);
      }
      let cy = y + ROW;
      for (const c of b.children)
        cy += draw(c, x + PAD, cy, depth + 1) + 4;
      return m.h;
    };
    const boxes = toBoxes();
    let maxW = 0;
    for (const b of boxes)
      maxW = Math.max(maxW, measure(b).w);
    for (const c of canvases)
      maxW = Math.max(maxW, c.w + PAD * 2);
    if (banner) {
      measureCtx.font = `bold ${FONT}`;
      maxW = Math.max(maxW, Math.ceil(measureCtx.measureText(banner).width) + PAD * 2);
      measureCtx.font = FONT;
    }
    uniformW = maxW;
    let y = PAD + BANNER_H;
    for (const c of canvases) {
      const boxH = (c.image ? c.h : 20) + 18;
      parts.push(`<rect x="${PAD}" y="${y}" width="${maxW}" height="${boxH}" rx="4" fill="#0f172a" stroke="#334155"/>`);
      parts.push(`<text x="${PAD + 6}" y="${y + 13}" font-family="ui-monospace,Menlo,monospace" font-size="10" fill="#93c5fd">@${esc(c.ref)} ${esc(c.label)}${c.error ? " — " + esc(c.error) : ""}</text>`);
      if (c.image)
        parts.push(`<image x="${PAD + 6}" y="${y + 16}" width="${c.w}" height="${c.h}" href="${c.image}" preserveAspectRatio="xMinYMin meet"/>`);
      y += boxH + 6;
    }
    for (const b of boxes)
      y += draw(b, PAD, y, 0) + 6;
    const width = Math.ceil(Math.max(320, maxW + PAD * 2));
    const height = Math.ceil(y + PAD);
    const title = `${map.source === "tosi-agent" ? "wiring" : "dom"} · ${esc(map.title || "")}`;
    const svg = `<?xml version="1.0" encoding="UTF-8"?>` + `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">` + `<rect width="${width}" height="${height}" fill="#ffffff"/>` + bannerSvg(width) + parts.join("") + `<text x="${PAD}" y="${height - 4}" font-family="ui-monospace,Menlo,monospace" font-size="9" fill="#94a3b8">${title}</text>` + `</svg>`;
    return { svg, width, height, layout: "structural", boundsCoverage };
  }
  function buildLegend(map) {
    const legend = {};
    const visit = (n) => {
      if (n?.ref) {
        const entry = { tag: n.tag };
        for (const k of ["role", "label", "placeholder", "text", "value", "href", "type"]) {
          if (n[k] !== undefined && n[k] !== "")
            entry[k] = n[k];
        }
        if (n.disabled)
          entry.disabled = true;
        if (n.checked)
          entry.checked = true;
        if (n.focused)
          entry.focused = true;
        if (n.editable)
          entry.editable = true;
        if (n.zeroSize)
          entry.zeroSize = true;
        const flags = [];
        if (n.contrastFail)
          flags.push(`contrast ${n.contrastFail}`);
        if (n.smallTarget)
          flags.push(`target ${n.smallTarget}`);
        if (flags.length)
          entry.flags = flags;
        legend[n.ref] = entry;
      }
      (n?.children || []).forEach(visit);
    };
    (map?.nodes || []).forEach(visit);
    return legend;
  }
  async function buildSchematicResponse(map, payload2, banner) {
    const canvases = collectCanvasThumbnails();
    const { svg, width, height, layout, boundsCoverage, note } = renderMapSchematic(map, canvases, banner, payload2?.fullPage === true, payload2?.layout || "auto");
    const format = payload2?.format || "png";
    const raster = await rasterizeSchematic(svg, width, height, payload2?.scale || 1, {
      maxWidth: payload2?.maxWidth,
      maxHeight: payload2?.maxHeight,
      mimeType: format === "webp" ? "image/webp" : format === "jpeg" ? "image/jpeg" : "image/png",
      quality: normalizeQuality(payload2?.quality)
    });
    return {
      image: raster.image,
      width: raster.width,
      height: raster.height,
      format: raster.format,
      source: "schematic",
      layout,
      boundsCoverage,
      ...note ? { note } : {},
      legend: buildLegend(map),
      canvasesRendered: canvases.filter((c) => c.image).length,
      map
    };
  }
  async function rasterizeSchematic(svg, width, height, scale = 1, opts = {}) {
    const img = new Image;
    const bytes = new TextEncoder().encode(svg);
    let bin = "";
    for (const b of bytes)
      bin += String.fromCharCode(b);
    const url = "data:image/svg+xml;base64," + btoa(bin);
    await new Promise((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error("could not rasterize the schematic SVG"));
      img.src = url;
    });
    const fitted = fitSchematicSize(width, height, scale, {
      maxWidth: opts.maxWidth,
      maxHeight: opts.maxHeight
    });
    const canvas = document.createElement("canvas");
    canvas.width = fitted.width;
    canvas.height = fitted.height;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const mime = opts.mimeType || "image/png";
    return {
      image: canvas.toDataURL(mime, opts.quality),
      width: canvas.width,
      height: canvas.height,
      format: mime.replace("image/", "")
    };
  }
  function visibilityOf(el) {
    const anyEl = el;
    if (typeof anyEl.checkVisibility === "function") {
      if (!anyEl.checkVisibility({ checkVisibilityCSS: true, checkOpacity: false }))
        return "hidden";
    } else {
      const cs = getComputedStyle(el);
      if (cs.display === "none" || cs.visibility === "hidden")
        return "hidden";
      if (el.offsetParent === null && cs.position !== "fixed")
        return "hidden";
    }
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0 ? "visible" : "zero-size";
  }
  function isEffectivelyVisible(el) {
    return visibilityOf(el) === "visible";
  }
  function parseCssColor(v) {
    const m = /rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,/\s]+([\d.]+))?/i.exec(v || "");
    if (!m)
      return null;
    return { r: +m[1], g: +m[2], b: +m[3], a: m[4] === undefined ? 1 : +m[4] };
  }
  function over(fg, bg) {
    return {
      r: fg.r * fg.a + bg.r * (1 - fg.a),
      g: fg.g * fg.a + bg.g * (1 - fg.a),
      b: fg.b * fg.a + bg.b * (1 - fg.a)
    };
  }
  function effectiveBackground(el) {
    let node = el;
    let acc = { r: 255, g: 255, b: 255 };
    const stack = [];
    let imaged = false;
    while (node) {
      const cs = getComputedStyle(node);
      if (cs.backgroundImage && cs.backgroundImage !== "none")
        imaged = true;
      const c = parseCssColor(cs.backgroundColor);
      if (c && c.a > 0) {
        stack.push(c);
        if (c.a === 1)
          break;
      }
      node = node.parentElement;
    }
    for (let i = stack.length - 1;i >= 0; i--)
      acc = over(stack[i], acc);
    return { ...acc, imaged };
  }
  var relLuminance = (c) => {
    const ch = (v) => {
      const s = v / 255;
      return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
    };
    return 0.2126 * ch(c.r) + 0.7152 * ch(c.g) + 0.0722 * ch(c.b);
  };
  function contrastRatio(a, b) {
    const l1 = relLuminance(a);
    const l2 = relLuminance(b);
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  }
  var cssRgb = (c) => `rgb(${Math.round(c.r)},${Math.round(c.g)},${Math.round(c.b)})`;
  function probeColors(el) {
    const cs = getComputedStyle(el);
    const bg = effectiveBackground(el);
    const fgRaw = parseCssColor(cs.color) || { r: 0, g: 0, b: 0, a: 1 };
    const fg = over(fgRaw, bg);
    const size = parseFloat(cs.fontSize) || 16;
    const weight = parseInt(cs.fontWeight, 10) || 400;
    const large = size >= 24 || size >= 18.66 && weight >= 700;
    const ratio = contrastRatio(fg, bg);
    const bw = parseFloat(cs.borderTopWidth) || 0;
    const bc = parseCssColor(cs.borderTopColor);
    const border = bw > 0 && bc && bc.a > 0 ? cssRgb(over(bc, bg)) : undefined;
    return {
      fg: cssRgb(fg),
      bg: cssRgb(bg),
      border,
      contrast: Math.floor(ratio * 10) / 10,
      passes: ratio >= (large ? 3 : 4.5),
      large,
      ...bg.imaged ? { uncertain: true } : {}
    };
  }
  function elementNotFoundMessage(target) {
    const isRef = /^@?\d+$/.test(String(target).trim());
    const base = `Element not found: ${target}.`;
    if (isRef) {
      return `${base} Ref IDs are assigned by \`hj tree\` and only stay valid while that element is in the ` + `DOM — a re-render or navigation invalidates them. Run \`hj tree\` again for fresh refs, or ` + `target by text instead (\`hj click 'button:text(save)'\`), which survives re-renders.`;
    }
    return `${base} Check in this order: (1) \`hj map\` or \`hj tree\` to see what is actually there; ` + `(2) if it exists but is hidden, it is deliberately not matched — untargeted commands ignore ` + `invisible elements; (3) prefer text over structure — \`:text(save)\`, \`:text-is(Save)\` or ` + `\`[data-testid=…]\` survive restyling where \`.some-class > div:nth-child(2)\` does not; ` + `(4) if the page is still loading, \`hj wait <selector>\` before acting.`;
  }
  function buildDomAffordances(maxNodes = 400) {
    const INTERACTIVE = "a[href],button,input,select,textarea,label,[role=button],[role=link],[role=checkbox],[role=tab],[role=menuitem],[onclick],[tabindex],[contenteditable]";
    const STRUCTURAL = "main,nav,header,footer,aside,section,form,dialog,h1,h2,h3,h4,h5,h6,[role=region],[role=dialog],[role=navigation]";
    const CONTENT = "p,li,blockquote,pre,td,th,dt,dd,figcaption,summary,img,svg,video,picture";
    let count = 0;
    let truncated = false;
    const describeEl = (el, keptEls = new Map) => {
      const tag = el.tagName.toLowerCase();
      const node = { ref: refRegistry.assign(el), tag };
      const role = el.getAttribute("role");
      if (role)
        node.role = role;
      const label = el.getAttribute("aria-label") || el.getAttribute("title") || el.getAttribute("alt") || undefined;
      if (label)
        node.label = label;
      const placeholder = el.placeholder;
      if (placeholder)
        node.placeholder = placeholder;
      {
        const own = [];
        const collect = (n) => {
          if (n.nodeType === 3) {
            const t = (n.textContent || "").trim();
            if (t)
              own.push(t);
            return;
          }
          if (n.nodeType !== 1)
            return;
          if (keptEls.has(n)) {
            const childRef = keptEls.get(n);
            if (childRef)
              own.push(`[@${childRef}]`);
            return;
          }
          if (visibilityOf(n) === "hidden")
            return;
          for (const c of Array.from(n.childNodes))
            collect(c);
        };
        for (const c of Array.from(el.childNodes))
          collect(c);
        const text = own.join(" ").replace(/\s+/g, " ").trim();
        if (text)
          node.text = text.length <= 200 ? text : text.slice(0, 199) + "…";
      }
      const val = el.value;
      if (val !== undefined && val !== "" && ["input", "textarea", "select"].includes(tag))
        node.value = val;
      try {
        if (el.isContentEditable) {
          node.editable = true;
          const inner = (el.textContent || "").trim();
          if (inner)
            node.value = inner.length > 80 ? inner.slice(0, 79) + "…" : inner;
          else {
            const hint = el.getAttribute("data-placeholder") || el.getAttribute("aria-placeholder") || el.getAttribute("placeholder");
            if (hint)
              node.placeholder = hint;
            node.empty = true;
          }
        }
      } catch {}
      if (el.type)
        node.type = el.type;
      if (el.disabled)
        node.disabled = true;
      if (el.checked)
        node.checked = true;
      if (el.matches(INTERACTIVE))
        node.interactive = true;
      try {
        if (el === document.activeElement && el !== document.body)
          node.focused = true;
      } catch {}
      if (el.href)
        node.href = el.getAttribute("href");
      if (tag === "svg") {
        try {
          const clone = el.cloneNode(true);
          const r = el.getBoundingClientRect();
          if (r.width > 0 && r.height > 0 && !clone.getAttribute("viewBox")) {
            clone.setAttribute("viewBox", `0 0 ${Math.round(r.width)} ${Math.round(r.height)}`);
          }
          clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
          const markup = new XMLSerializer().serializeToString(clone);
          if (markup.length <= 20000) {
            const bytes = new TextEncoder().encode(markup);
            let bin = "";
            for (const b of bytes)
              bin += String.fromCharCode(b);
            node.svgImage = "data:image/svg+xml;base64," + btoa(bin);
          }
        } catch {}
      }
      if (["img", "video", "svg", "picture"].includes(tag)) {
        node.media = tag;
        const alt = el.getAttribute("alt");
        if (alt)
          node.label = node.label || alt;
        const src = el.currentSrc || el.getAttribute("src") || "";
        if (src)
          node.src = src.length > 80 ? src.slice(0, 40) + "…" + src.slice(-24) : src;
        if (tag === "img" && alt === null)
          node.altMissing = true;
      }
      try {
        const c = probeColors(el);
        node.colors = c;
        const hasOwnText = Array.from(el.childNodes).some((n) => n.nodeType === 3 && (n.textContent || "").trim().length > 0);
        const textRenderer = hasOwnText ? el : Array.from(el.querySelectorAll("*")).find((d) => Array.from(d.childNodes).some((n) => n.nodeType === 3 && (n.textContent || "").trim().length > 0)) || null;
        const hasReadableText = hasOwnText || !!textRenderer || !!(node.label || node.value);
        const graded = textRenderer && textRenderer !== el ? probeColors(textRenderer) : c;
        if (graded !== c) {
          node.colors = {
            ...c,
            fg: graded.fg,
            contrast: graded.contrast,
            passes: graded.passes,
            large: graded.large,
            ...graded.uncertain ? { uncertain: true } : {}
          };
        }
        if (!graded.passes && hasReadableText && !graded.uncertain && !node.disabled) {
          node.contrastFail = `${graded.contrast}:1 (needs ${graded.large ? 3 : 4.5}:1)`;
        }
      } catch {}
      try {
        const own = getComputedStyle(el);
        const ownBgColor = parseCssColor(own.backgroundColor);
        node.ownBg = !!(ownBgColor && ownBgColor.a > 0) || own.backgroundImage !== "none";
        node.ownBorder = (parseFloat(own.borderTopWidth) || 0) > 0 || (parseFloat(own.borderLeftWidth) || 0) > 0 || (parseFloat(own.borderBottomWidth) || 0) > 0 || (parseFloat(own.borderRightWidth) || 0) > 0;
      } catch {}
      try {
        if (node.interactive && !node.disabled) {
          const r = el.getBoundingClientRect();
          const min = Math.min(r.width, r.height);
          const inlineInText = getComputedStyle(el).display.startsWith("inline") && !!el.parentElement && Array.from(el.parentElement.childNodes).some((n) => n.nodeType === 3 && (n.textContent || "").trim().length > 0);
          if (min > 0 && min < 24 && !inlineInText) {
            node.smallTarget = `${Math.round(r.width)}x${Math.round(r.height)} (WCAG 2.5.8 needs 24x24; 44x44 recommended)`;
          }
        }
      } catch {}
      try {
        const r = el.getBoundingClientRect();
        node.rect = {
          x: Math.round(r.left + window.scrollX),
          y: Math.round(r.top + window.scrollY),
          w: Math.round(r.width),
          h: Math.round(r.height)
        };
      } catch {}
      for (const k of PAGE_TEXT_FIELDS)
        if (typeof node[k] === "string")
          node[k] = neutralizeProvenance(node[k]);
      return node;
    };
    const walk = (el) => {
      if (count >= maxNodes) {
        truncated = true;
        return null;
      }
      if (isOwnWidget(el))
        return null;
      const isInteractive = el.matches(INTERACTIVE);
      const isStructural = el.matches(STRUCTURAL);
      const isContent = el.matches(CONTENT);
      const vis = isInteractive || isStructural || isContent ? visibilityOf(el) : "visible";
      if (vis === "hidden")
        return null;
      const children = [];
      const keptEls = new Map;
      const kids = [
        ...el.shadowRoot ? Array.from(el.shadowRoot.children) : [],
        ...Array.from(el.children)
      ];
      for (const child of kids) {
        const c = walk(child);
        if (c) {
          children.push(c);
          keptEls.set(child, c.ref);
        }
      }
      if (vis === "zero-size" && !isInteractive) {
        if (children.length === 1)
          return children[0];
        if (children.length > 1)
          return { tag: el.tagName.toLowerCase(), children };
        return null;
      }
      if (isInteractive || isStructural || isContent) {
        count++;
        const node = describeEl(el, keptEls);
        if (vis === "zero-size")
          node.zeroSize = true;
        if (children.length)
          node.children = children;
        return node;
      }
      if (children.length === 1)
        return children[0];
      if (children.length > 1)
        return { tag: el.tagName.toLowerCase(), children };
      return null;
    };
    const root = walk(document.body);
    const nodes = root ? root.children && !root.ref ? root.children : [root] : [];
    return truncated ? { nodes, truncated: true } : { nodes };
  }
  function buildActionableSummary(root) {
    const summary = {
      url: window.location.href,
      title: document.title,
      headings: [],
      buttons: [],
      links: [],
      inputs: [],
      selects: [],
      summary: {
        totalInteractive: 0,
        visibleInteractive: 0,
        hiddenCount: 0,
        formCount: document.forms.length
      }
    };
    const headings = root.querySelectorAll("h1, h2, h3, h4, h5, h6");
    for (const h of headings) {
      const vis = checkVisibility(h);
      if (vis.visible) {
        const level = parseInt(h.tagName[1]);
        summary.headings.push({
          level,
          text: h.innerText?.trim().slice(0, 100) || "",
          selector: getSelector(h)
        });
      }
    }
    const buttons = root.querySelectorAll('button, [role="button"], input[type="button"], input[type="submit"]');
    for (const btn of buttons) {
      const vis = checkVisibility(btn);
      const htmlBtn = btn;
      const text = htmlBtn.innerText?.trim() || htmlBtn.value || btn.getAttribute("aria-label") || "";
      summary.summary.totalInteractive++;
      if (vis.visible) {
        summary.summary.visibleInteractive++;
        summary.buttons.push({
          text: text.slice(0, 100),
          selector: getSelector(btn),
          disabled: htmlBtn.disabled || undefined
        });
      } else {
        summary.summary.hiddenCount++;
      }
    }
    const links = root.querySelectorAll("a[href]");
    for (const link of links) {
      const vis = checkVisibility(link);
      const htmlLink = link;
      const text = htmlLink.innerText?.trim() || htmlLink.getAttribute("aria-label") || "";
      summary.summary.totalInteractive++;
      if (vis.visible) {
        summary.summary.visibleInteractive++;
        if (!text && !htmlLink.getAttribute("aria-label"))
          continue;
        summary.links.push({
          text: text.slice(0, 100),
          href: htmlLink.href,
          selector: getSelector(link)
        });
      } else {
        summary.summary.hiddenCount++;
      }
    }
    const inputs = root.querySelectorAll('input:not([type="hidden"]):not([type="button"]):not([type="submit"]), textarea');
    for (const input of inputs) {
      const vis = checkVisibility(input);
      const htmlInput = input;
      summary.summary.totalInteractive++;
      if (vis.visible) {
        summary.summary.visibleInteractive++;
        summary.inputs.push({
          type: htmlInput.type || "text",
          name: htmlInput.name || undefined,
          label: getInputLabel(input),
          placeholder: htmlInput.placeholder || undefined,
          value: htmlInput.type === "password" ? undefined : htmlInput.value || undefined,
          selector: getSelector(input),
          disabled: htmlInput.disabled || undefined,
          required: htmlInput.required || undefined
        });
      } else {
        summary.summary.hiddenCount++;
      }
    }
    const selects = root.querySelectorAll("select");
    for (const select of selects) {
      const vis = checkVisibility(select);
      const htmlSelect = select;
      summary.summary.totalInteractive++;
      if (vis.visible) {
        summary.summary.visibleInteractive++;
        const options = Array.from(htmlSelect.options).map((opt) => opt.text.trim()).slice(0, 20);
        summary.selects.push({
          name: htmlSelect.name || undefined,
          label: getInputLabel(select),
          options,
          selected: htmlSelect.options[htmlSelect.selectedIndex]?.text.trim(),
          selector: getSelector(select),
          disabled: htmlSelect.disabled || undefined
        });
      } else {
        summary.summary.hiddenCount++;
      }
    }
    return summary;
  }
  function pruneNonInteractive(node) {
    const isInteractive = node.flags?.interactive || node.flags?.hasEvents;
    const children = node.children?.map((c) => pruneNonInteractive(c)).filter((c) => c !== null);
    const shadowChildren = node.shadowChildren?.map((c) => pruneNonInteractive(c)).filter((c) => c !== null);
    const hasInteractiveDescendant = children && children.length > 0 || shadowChildren && shadowChildren.length > 0;
    if (!isInteractive && !hasInteractiveDescendant)
      return null;
    return {
      ...node,
      children: children?.length ? children : undefined,
      shadowChildren: shadowChildren?.length ? shadowChildren : undefined
    };
  }
  function buildDomTree(el, options, currentDepth = 0) {
    const {
      depth = -1,
      includeText = true,
      allAttributes = false,
      includeStyles = false,
      includeBox = false,
      interestingClasses = DEFAULT_INTERESTING_CLASSES,
      interestingAttributes = DEFAULT_INTERESTING_ATTRS,
      ignoreSelectors = DEFAULT_IGNORE_SELECTORS,
      compact = false,
      pierceShadow = true,
      pierceFrames = true,
      visibleOnly = false
    } = options;
    for (const selector of ignoreSelectors) {
      try {
        if (el.matches(selector))
          return null;
      } catch {
        if (el.tagName.toLowerCase() === selector.toLowerCase())
          return null;
      }
    }
    const visibility = checkVisibility(el);
    if (visibleOnly && !visibility.visible) {
      return null;
    }
    const tagName = el.tagName.toLowerCase();
    const htmlEl = el;
    stats.domNodesProcessed++;
    const node = {
      tag: tagName
    };
    node.ref = refRegistry.assign(el);
    stats.refsAssigned++;
    if (el.id) {
      node.id = el.id;
    }
    const allClasses = el.className?.toString().split(/\s+/).filter(Boolean) || [];
    if (allClasses.length > 0) {
      if (allAttributes) {
        node.classes = allClasses;
      } else {
        const interesting = allClasses.filter((cls) => interestingClasses.some((pattern) => {
          try {
            return new RegExp(pattern).test(cls);
          } catch {
            return cls.includes(pattern);
          }
        }));
        if (interesting.length > 0) {
          node.classes = interesting;
        } else if (!compact && allClasses.length <= 3) {
          node.classes = allClasses.slice(0, 3);
        }
      }
    }
    const attrs = {};
    for (const attr of el.attributes) {
      if (attr.name === "id" || attr.name === "class")
        continue;
      if (allAttributes) {
        attrs[attr.name] = attr.value;
      } else {
        const isInteresting = interestingAttributes.some((pattern) => attr.name.startsWith(pattern) || attr.name === pattern);
        if (isInteresting) {
          attrs[attr.name] = attr.value;
        }
      }
    }
    if (Object.keys(attrs).length > 0) {
      node.attrs = attrs;
    }
    const flags = {};
    if (allClasses.some((c) => c.includes("-xin-event")) || el.hasAttribute("data-event")) {
      flags.hasEvents = true;
    }
    if (allClasses.some((c) => c.includes("-xin-data")) || el.hasAttribute("data-bind") || el.hasAttribute("data-list")) {
      flags.hasData = true;
    }
    if (INTERACTIVE_TAGS.has(el.tagName)) {
      flags.interactive = true;
    }
    if (tagName.includes("-")) {
      flags.customElement = true;
    }
    if (el.shadowRoot) {
      flags.shadowRoot = true;
    }
    if (!visibility.visible) {
      flags.hidden = true;
      if (visibility.reason) {
        flags.hiddenReason = visibility.reason;
      }
      if (visibility.reason === "off-screen") {
        flags.offScreen = true;
      }
      if (visibility.reason === "collapsed-details") {
        flags.collapsed = true;
      }
    }
    if (Array.from(el.attributes).some((a) => a.name.startsWith("aria-") || a.name === "role")) {
      flags.hasAria = true;
    }
    if (htmlEl instanceof HTMLInputElement || htmlEl instanceof HTMLTextAreaElement || htmlEl instanceof HTMLSelectElement) {
      if (htmlEl.required) {
        flags.required = true;
      }
      if (htmlEl.disabled) {
        flags.disabled = true;
      }
      if ("readOnly" in htmlEl && htmlEl.readOnly) {
        flags.readOnly = true;
      }
      if (!htmlEl.validity.valid) {
        flags.invalid = true;
        if (htmlEl.validationMessage) {
          flags.validationMessage = htmlEl.validationMessage;
        }
      }
    }
    if (visibility.visible) {
      const rect = el.getBoundingClientRect();
      const inViewport = rect.top >= 0 && rect.bottom <= window.innerHeight && rect.left >= 0 && rect.right <= window.innerWidth;
      if (!inViewport && rect.width > 0 && rect.height > 0) {
        flags.wouldScroll = true;
      }
    }
    if (document.activeElement === el) {
      flags.focused = true;
    }
    if (Object.keys(flags).length > 0) {
      node.flags = flags;
    }
    if (includeBox) {
      const rect = el.getBoundingClientRect();
      const computed = getComputedStyle(el);
      const inViewport = rect.top < window.innerHeight && rect.bottom > 0 && rect.left < window.innerWidth && rect.right > 0;
      node.box = {
        x: Math.round(rect.x),
        y: Math.round(rect.y),
        w: Math.round(rect.width),
        h: Math.round(rect.height),
        visible: inViewport && computed.display !== "none" && computed.visibility !== "hidden"
      };
    }
    if (includeText) {
      const childElements = el.children.length;
      const directText = Array.from(el.childNodes).filter((n) => n.nodeType === Node.TEXT_NODE).map((n) => n.textContent?.trim()).filter(Boolean).join(" ");
      if (childElements === 0 && directText) {
        node.text = directText.slice(0, 200);
      } else if (directText && directText.length <= 50) {
        node.text = directText;
      } else if (childElements > 0) {
        const interactiveTags = new Set([
          "a",
          "button",
          "label",
          "summary",
          "option",
          "th",
          "td",
          "li",
          "h1",
          "h2",
          "h3",
          "h4",
          "h5",
          "h6"
        ]);
        if (interactiveTags.has(tagName)) {
          const innerText = htmlEl.innerText?.trim();
          if (innerText && innerText.length <= 100) {
            node.text = innerText;
          } else if (innerText) {
            node.text = innerText.slice(0, 100) + "…";
          }
        }
      }
    }
    if (htmlEl instanceof HTMLInputElement) {
      const inputType = htmlEl.type.toLowerCase();
      if (inputType === "checkbox" || inputType === "radio") {
        node.checked = htmlEl.checked;
      } else if (inputType !== "password" && inputType !== "hidden") {
        if (htmlEl.value)
          node.value = htmlEl.value.slice(0, 200);
      }
    } else if (htmlEl instanceof HTMLTextAreaElement) {
      if (htmlEl.value)
        node.value = htmlEl.value.slice(0, 500);
    } else if (htmlEl instanceof HTMLSelectElement) {
      node.value = htmlEl.value;
      node.selectedIndex = htmlEl.selectedIndex;
    } else if (htmlEl.isContentEditable && htmlEl.textContent) {
      node.editableContent = htmlEl.textContent.slice(0, 500);
    }
    const maxDepth = depth < 0 ? Infinity : depth;
    if (pierceShadow && el.shadowRoot && currentDepth < maxDepth) {
      const shadowChildren = [];
      const shadowSkipTags = new Set([
        "STYLE",
        "SLOT",
        "LINK",
        "SCRIPT",
        "TEMPLATE"
      ]);
      for (const child of el.shadowRoot.children) {
        if (shadowSkipTags.has(child.tagName))
          continue;
        if (child.tagName.toLowerCase().startsWith("haltija"))
          continue;
        if (shadowChildren.length >= 50)
          break;
        const childNode = buildDomTree(child, options, currentDepth + 1);
        if (childNode) {
          shadowChildren.push(childNode);
        }
      }
      if (shadowChildren.length > 0) {
        node.shadowChildren = shadowChildren;
      }
    }
    if (tagName === "iframe") {
      const iframe = el;
      node.frameSrc = iframe.src || (iframe.getAttribute("srcdoc") ? "(srcdoc)" : undefined);
      if (pierceFrames && currentDepth < maxDepth) {
        try {
          const iframeDoc = iframe.contentDocument;
          if (iframeDoc && iframeDoc.body) {
            const frameBody = buildDomTree(iframeDoc.body, options, currentDepth + 1);
            if (frameBody) {
              node.frameContent = frameBody;
              if (!node.flags)
                node.flags = {};
              node.flags.framePierced = true;
            }
          }
        } catch (e) {
          if (!node.flags)
            node.flags = {};
          node.flags.crossOrigin = true;
        }
      }
    }
    if (currentDepth < maxDepth && el.children.length > 0) {
      const children = [];
      let truncatedCount = 0;
      for (const child of el.children) {
        if (children.length >= 50) {
          truncatedCount = el.children.length - children.length;
          break;
        }
        const childNode = buildDomTree(child, options, currentDepth + 1);
        if (childNode) {
          children.push(childNode);
        }
      }
      if (children.length > 0) {
        node.children = children;
      }
      if (truncatedCount > 0) {
        node.truncated = true;
        node.childCount = el.children.length;
      }
    } else if (el.children.length > 0) {
      node.truncated = true;
      node.childCount = el.children.length;
    }
    stats.domNodesInTree++;
    return node;
  }
  var highlightOverlay = null;
  var highlightLabel = null;
  var highlightStyles = null;
  function createHighlightOverlay() {
    if (highlightOverlay)
      return;
    highlightStyles = document.createElement("style");
    highlightStyles.textContent = `
    :root {
      --tosijs-highlight: #6366f1;
      --tosijs-highlight-bg: rgba(99, 102, 241, 0.1);
      --tosijs-highlight-glow: rgba(99, 102, 241, 0.3);
    }

    #haltija-highlight {
      position: fixed;
      pointer-events: none;
      z-index: 999998;
      border: 3px solid var(--tosijs-highlight);
      border-radius: 4px;
      background: var(--tosijs-highlight-bg);
      box-shadow: 0 0 0 4px var(--tosijs-highlight-glow), 0 0 20px var(--tosijs-highlight-glow);
      transition: all 0.15s ease-out;
      display: none;
    }

    #haltija-highlight-label {
      position: absolute;
      top: -28px;
      left: -3px;
      background: var(--tosijs-highlight);
      color: white;
      font: 600 11px system-ui, -apple-system, sans-serif;
      padding: 4px 8px;
      border-radius: 4px 4px 0 0;
      white-space: nowrap;
      max-width: 300px;
      overflow: hidden;
      text-overflow: ellipsis;
    }
  `;
    document.head.appendChild(highlightStyles);
    highlightOverlay = document.createElement("div");
    highlightOverlay.id = "haltija-highlight";
    highlightLabel = document.createElement("div");
    highlightLabel.id = "haltija-highlight-label";
    highlightOverlay.appendChild(highlightLabel);
    document.body.appendChild(highlightOverlay);
  }
  function showHighlight(el, label, color) {
    createHighlightOverlay();
    if (!highlightOverlay || !highlightLabel)
      return;
    const rect = el.getBoundingClientRect();
    if (color) {
      highlightOverlay.style.setProperty("--tosijs-highlight", color);
      const match = color.match(/^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i);
      if (match) {
        const r = parseInt(match[1], 16);
        const g = parseInt(match[2], 16);
        const b = parseInt(match[3], 16);
        highlightOverlay.style.setProperty("--tosijs-highlight-bg", `rgba(${r}, ${g}, ${b}, 0.1)`);
        highlightOverlay.style.setProperty("--tosijs-highlight-glow", `rgba(${r}, ${g}, ${b}, 0.3)`);
      }
    } else {
      highlightOverlay.style.removeProperty("--tosijs-highlight");
      highlightOverlay.style.removeProperty("--tosijs-highlight-bg");
      highlightOverlay.style.removeProperty("--tosijs-highlight-glow");
    }
    highlightOverlay.style.display = "block";
    highlightOverlay.style.top = `${rect.top - 3}px`;
    highlightOverlay.style.left = `${rect.left - 3}px`;
    highlightOverlay.style.width = `${rect.width + 6}px`;
    highlightOverlay.style.height = `${rect.height + 6}px`;
    const tagName = el.tagName.toLowerCase();
    const id = el.id ? `#${el.id}` : "";
    const classes = el.className && typeof el.className === "string" ? "." + el.className.split(" ").slice(0, 2).join(".") : "";
    highlightLabel.textContent = label || `${tagName}${id}${classes}`;
  }
  function hideHighlight() {
    if (highlightOverlay) {
      highlightOverlay.style.display = "none";
    }
  }
  function pulseHighlight(el, label, color, duration = 2000) {
    showHighlight(el, label, color);
    setTimeout(() => hideHighlight(), duration);
  }
  var currentTagName = TAG_NAME;
  var registrationCount = 0;

  class DevChannel extends HTMLElement {
    static get tagName() {
      return currentTagName;
    }
    static elementCreator() {
      return () => document.createElement(currentTagName);
    }
    ws = null;
    state = "disconnected";
    consoleBuffer = [];
    errorCaptureInstalled = false;
    eventWatchers = new Map;
    mutationObserver = null;
    shadowObservers = new Map;
    mutationDebounceTimer = null;
    pendingMutations = [];
    mutationConfig = null;
    mutationFilterRules = null;
    recording = null;
    testRecording = null;
    originalConsole = {};
    originalDialogs = {};
    dialogPolicy = { alert: "dismiss", confirm: "accept", prompt: "dismiss", beforeunload: "allow" };
    dialogHistory = [];
    _inHaltijaUI = false;
    widgetHidden = false;
    serverUrl = "wss://localhost:8700/ws/browser";
    windowId;
    isElectron = false;
    browserId = uid();
    killed = false;
    displayStream = null;
    displaySurface = null;
    displayVideo = null;
    isActive = true;
    visibilityHandler = null;
    homeLeft = 0;
    homeBottom = 16;
    headless = false;
    localPending = new Map;
    cursorOverlay = null;
    subtitleOverlay = null;
    cursorHideTimeout = null;
    subtitleHideTimeout = null;
    logPanelOpen = false;
    logAutoScroll = true;
    isRecording = false;
    recordingStartTime = 0;
    recordingEvents = [];
    lastRecordingId = null;
    serverManagedRecording = false;
    pending = new Map;
    semanticEventsEnabled = false;
    semanticEventBuffer = [];
    SEMANTIC_BUFFER_MAX = 100;
    semanticSubscription = null;
    SEMANTIC_PRESETS = {
      minimal: ["interaction", "navigation", "recording"],
      interactive: ["interaction", "navigation", "input", "focus", "recording"],
      detailed: [
        "interaction",
        "navigation",
        "input",
        "focus",
        "hover",
        "scroll",
        "recording"
      ],
      debug: [
        "interaction",
        "navigation",
        "input",
        "focus",
        "hover",
        "scroll",
        "mutation",
        "console",
        "recording"
      ]
    };
    rawEventCounts = {};
    semanticEventCounts = {
      interaction: 0,
      navigation: 0,
      input: 0,
      hover: 0,
      scroll: 0,
      mutation: 0,
      console: 0,
      focus: 0,
      recording: 0
    };
    statsStartTime = 0;
    typingState = { field: null, startTime: 0, text: "", timeout: null };
    TYPING_DEBOUNCE = 500;
    scrollState = { startY: 0, startTime: 0, timeout: null };
    SCROLL_DEBOUNCE = 150;
    hoverState = { element: null, enterTime: 0, timeout: null };
    DWELL_THRESHOLD = 300;
    semanticHandlers = {};
    selectionActive = false;
    selectionStart = null;
    selectionRect = null;
    selectionResult = null;
    selectionOverlay = null;
    selectionBox = null;
    highlightedElements = [];
    static get observedAttributes() {
      return ["server", "hidden", "mode"];
    }
    static async runTests() {
      const el = document.querySelector(TAG_NAME);
      if (!el) {
        console.error(`${LOG_PREFIX} No ${TAG_NAME} element found. Inject first.`);
        return { passed: 0, failed: 1, error: `No ${TAG_NAME} element` };
      }
      const results = [];
      const test = (name, fn) => {
        return async () => {
          try {
            await fn();
            results.push({ name, passed: true });
            console.log(`  %c✓ ${name}`, "color: #22c55e");
          } catch (err) {
            const error = err instanceof Error ? err.message : String(err);
            results.push({ name, passed: false, error });
            console.log(`  %c✗ ${name}: ${error}`, "color: #ef4444");
          }
        };
      };
      console.log(`%c${LOG_PREFIX} Running tests...`, "color: #6366f1; font-weight: bold");
      await test("element exists", () => {
        if (!document.querySelector(TAG_NAME))
          throw new Error("Missing");
      })();
      await test("has shadow root", () => {
        if (!el.shadowRoot)
          throw new Error("No shadow root");
      })();
      await test("widget visible", () => {
        const widget = el.shadowRoot?.querySelector(".widget");
        if (!widget)
          throw new Error("No widget");
      })();
      await test("status indicator", () => {
        const status = el.shadowRoot?.querySelector(".status-ring");
        if (!status)
          throw new Error("No status ring");
      })();
      await test("control buttons", () => {
        const btns = el.shadowRoot?.querySelectorAll(".btn");
        if (!btns || btns.length < 3)
          throw new Error(`Expected 3 buttons, got ${btns?.length}`);
      })();
      await test("bookmark link", () => {
        const link = el.shadowRoot?.querySelector('a[href^="javascript:"]');
        if (!link)
          throw new Error("No bookmark link");
      })();
      await test("console interception", async () => {
        const marker = `test-${Date.now()}`;
        const before = el.consoleBuffer.length;
        console.log(marker);
        await new Promise((r) => setTimeout(r, 50));
        if (el.consoleBuffer.length <= before)
          throw new Error("Console not captured");
      })();
      await test("DOM query", () => {
        const body = document.querySelector("body");
        if (!body)
          throw new Error("No body element");
      })();
      await test("connection state valid", () => {
        const valid = ["disconnected", "connecting", "connected", "paused"];
        if (!valid.includes(el.state))
          throw new Error(`Invalid state: ${el.state}`);
      })();
      const passed = results.filter((r) => r.passed).length;
      const failed = results.filter((r) => !r.passed).length;
      const color = failed === 0 ? "#22c55e" : "#ef4444";
      console.log(`%c${LOG_PREFIX} ${passed}/${results.length} tests passed`, `color: ${color}; font-weight: bold`);
      return { passed, failed, results };
    }
    constructor() {
      super();
      this.attachShadow({ mode: "open" });
      const config = window.__haltija_config__;
      if (config?.windowId) {
        this.windowId = config.windowId;
        this.isElectron = true;
      } else {
        const WINDOW_ID_KEY = "haltija-window-id";
        let storedWindowId = null;
        const isTopWindow = (() => {
          try {
            return window.top === window.self;
          } catch {
            return false;
          }
        })();
        if (!isTopWindow) {
          storedWindowId = uid();
        } else {
          try {
            const handoff = readHandoff(window.name);
            if (handoff.windowId) {
              window.name = handoff.original;
              sessionStorage.setItem(WINDOW_ID_KEY, handoff.windowId);
            }
            storedWindowId = sessionStorage.getItem(WINDOW_ID_KEY);
            if (!storedWindowId) {
              storedWindowId = uid();
              sessionStorage.setItem(WINDOW_ID_KEY, storedWindowId);
            }
          } catch {
            storedWindowId = uid();
          }
        }
        this.windowId = storedWindowId;
      }
      if (config?.mode === "headless") {
        this.headless = true;
      }
    }
    connectedCallback() {
      this.killed = false;
      this.serverUrl = this.getAttribute("server") || this.serverUrl;
      if (this.getAttribute("mode") === "headless") {
        this.headless = true;
      }
      if (!this.headless) {
        this.render();
        const rect = this.getBoundingClientRect();
        this.homeLeft = window.innerWidth - rect.width - 16;
        this.homeBottom = 16;
        this.style.left = `${this.homeLeft}px`;
        this.style.bottom = `${this.homeBottom}px`;
        this.setupKeyboardShortcut();
      } else {
        this.style.display = "none";
      }
      this.interceptConsole();
      this.interceptDialogs();
      if (typeof document !== "undefined") {
        this.visibilityHandler = () => {
          if (document.visibilityState === "hidden") {
            this.deactivate();
          } else {
            this.activate();
          }
        };
        document.addEventListener("visibilitychange", this.visibilityHandler);
      }
      this.startPaintHeartbeat();
      this.connect();
    }
    disconnectedCallback() {
      this.killed = true;
      this.disconnect();
      this.restoreConsole();
      this.uninstallErrorCapture();
      this.restoreDialogs();
      this.clearEventWatchers();
      this.stopMutationWatch();
      this.stopScreenCapture();
      if (this.visibilityHandler && typeof document !== "undefined") {
        document.removeEventListener("visibilitychange", this.visibilityHandler);
        this.visibilityHandler = null;
      }
      this.stopPaintHeartbeat();
    }
    attributeChangedCallback(name, _old, value) {
      if (name === "server") {
        this.serverUrl = value;
        if (this.state !== "disconnected") {
          this.disconnect();
          this.connect();
        }
      }
      if (name === "mode") {
        this.headless = value === "headless";
        if (this.headless) {
          this.style.display = "none";
        }
      }
    }
    render() {
      if (this.headless)
        return;
      if (this.shadowRoot.querySelector(".widget")) {
        this.updateUI();
        return;
      }
      const shadow = this.shadowRoot;
      shadow.innerHTML = `
      <style>
        :host {
          display: block;
          position: fixed;
          z-index: 2147483647; /* Max z-index to ensure visibility over all content */
          font-family: system-ui, -apple-system, sans-serif;
          font-size: 12px;
        }

        :host(.widget-hidden) {
          display: none;
        }

        :host(.animating-hide) {
          transition: left 0.3s ease-out, bottom 0.3s ease-in;
        }

        :host(.animating-show) {
          transition: left 0.3s ease-in, bottom 0.3s ease-out;
        }



        .widget {
          background: #1a1a2e;
          color: #eee;
          border-radius: 8px;
          box-shadow: 0 4px 20px rgba(0,0,0,0.3);
          overflow: hidden;
          min-width: 320px;
          transition: all 0.3s ease-out;
        }

        :host(.minimized) .widget {
          border-radius: 8px 8px 0 0;
        }

        :host(.minimized) .body {
          display: none;
        }

        .widget.flash {
          animation: flash 0.5s ease-out;
        }

        @keyframes flash {
          0%, 100% { box-shadow: 0 4px 20px rgba(0,0,0,0.3); }
          50% { box-shadow: 0 0 30px rgba(99, 102, 241, 0.8); }
        }

        .header {
          display: flex;
          align-items: center;
          gap: 8px;
          padding: 8px 12px;
          background: #16213e;
          cursor: move;
          user-select: none;
        }

        .logo-wrapper {
          position: relative;
          width: 24px;
          height: 24px;
          display: flex;
          align-items: center;
          justify-content: center;
        }

        .status-ring {
          position: absolute;
          inset: 0;
          border-radius: 50%;
          border: 2px solid #666;
        }

        .status-ring.connected { border-color: #22c55e; }
        .status-ring.connecting { border-color: #eab308; animation: pulse 1s infinite; }
        .status-ring.paused { border-color: #f97316; }
        .status-ring.disconnected { border-color: #ef4444; }

        .logo {
          font-size: 14px;
          line-height: 1;
          z-index: 1;
        }

        @keyframes pulse {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.5; }
        }

        .title {
          flex: 1;
          font-weight: 500;
          font-size: 12px;
        }

        .controls {
          display: flex;
          gap: 4px;
        }

        .btn {
          background: transparent;
          border: none;
          color: #888;
          cursor: pointer;
          padding: 4px;
          border-radius: 4px;
          font-size: 14px;
          line-height: 1;
        }

        .btn:hover { background: rgba(255,255,255,0.1); color: #fff; }
        .btn.active { color: #6366f1; }
        .btn.has-selection { color: #22c55e; } /* Green to show selection is ready for retrieval */
        .btn.danger:hover { color: #ef4444; }
        .btn.recording { 
          background: #ef4444; 
          color: white; 
          border-radius: 3px;
          padding: 2px 4px;
          font-size: 9px;
          font-weight: bold;
          animation: pulse 1s infinite; 
        }
        .btn[data-action="record"] {
          font-size: 10px;
          font-weight: 500;
          padding: 2px 6px;
          border-radius: 4px;
          background: rgba(255,255,255,0.1);
        }
        .btn[data-action="record"]:hover:not(.recording) {
          background: rgba(255,255,255,0.2);
        }
        .btn[data-action="record"].recording {
          background: #ef4444;
          color: white;
          animation: pulse 1s infinite;
        }
        .btn[data-action="screen"].sharing {
          background: #3b82f6;
          color: white;
        }
        .btn[data-action="logs"] {
          font-size: 10px;
          font-weight: 500;
          padding: 2px 6px;
          border-radius: 4px;
          background: rgba(255,255,255,0.1);
        }
        .btn[data-action="logs"]:hover:not(.has-errors) {
          background: rgba(255,255,255,0.2);
        }
        .btn[data-action="logs"].has-errors {
          background: #ef4444;
          color: white;
        }
        .btn[data-action="logs"].has-errors:hover {
          background: #dc2626;
        }
        .btn.info-btn {
          width: 18px;
          height: 18px;
          padding: 0;
          border-radius: 50%;
          background: #3b82f6;
          color: white;
          font-size: 12px;
          font-weight: bold;
          font-style: italic;
          font-family: Georgia, serif;
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .btn.info-btn:hover {
          background: #2563eb;
        }
        @keyframes pulse {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.5; }
        }

        .body {
          padding: 8px 12px;
          font-size: 10px;
          color: #666;
        }

        .test-controls {
          display: flex;
          gap: 4px;
          margin-top: 8px;
          padding-top: 8px;
          border-top: 1px solid #333;
        }

        .test-btn {
          flex: 1;
          background: #2a2a4a;
          border: 1px solid #444;
          color: #aaa;
          cursor: pointer;
          padding: 6px 8px;
          border-radius: 4px;
          font-size: 10px;
          font-weight: 500;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 4px;
        }

        .test-btn:hover { background: #3a3a5a; color: #fff; border-color: #666; }
        .test-btn:disabled { opacity: 0.5; cursor: not-allowed; }
        .test-btn.recording { background: #4a2a2a; border-color: #ef4444; color: #ef4444; }
        .test-btn.recording:hover { background: #5a3a3a; }

        .step-count {
          font-size: 9px;
          color: #888;
          margin-top: 4px;
        }

        /* Log Viewer Panel */
        .log-panel {
          display: none;
          border-top: 1px solid #333;
          max-height: 300px;
          overflow: hidden;
          flex-direction: column;
        }

        .log-panel.open {
          display: flex;
        }

        .log-header {
          display: flex;
          align-items: center;
          gap: 8px;
          padding: 6px 12px;
          background: #16213e;
          border-bottom: 1px solid #333;
          flex-shrink: 0;
        }

        .log-title {
          flex: 1;
          font-size: 10px;
          font-weight: 500;
          color: #888;
        }

        .log-filter {
          font-size: 9px;
          padding: 2px 6px;
          background: #2a2a4a;
          border: 1px solid #444;
          border-radius: 4px;
          color: #aaa;
          cursor: pointer;
        }

        .log-filter:hover {
          background: #3a3a5a;
          border-color: #666;
        }

        .log-scroll-btn {
          font-size: 10px;
          padding: 2px 6px;
          background: transparent;
          border: 1px solid #444;
          border-radius: 4px;
          color: #666;
          cursor: pointer;
        }

        .log-scroll-btn.active {
          background: #2a4a2a;
          border-color: #22c55e;
          color: #22c55e;
        }

        .log-scroll-btn:hover {
          border-color: #666;
          color: #888;
        }

        .log-content {
          flex: 1;
          overflow-y: auto;
          overflow-x: hidden;
          font-family: ui-monospace, monospace;
          font-size: 10px;
        }

        .log-empty {
          padding: 20px;
          text-align: center;
          color: #555;
          font-style: italic;
        }

        .log-entry {
          border-bottom: 1px solid #222;
        }

        .log-entry:hover {
          background: #222;
        }

        details.log-entry > summary {
          cursor: pointer;
          list-style: none;
        }

        details.log-entry > summary::-webkit-details-marker {
          display: none;
        }

        details.log-entry[open] {
          background: #1a1a2e;
        }

        .log-entry-main {
          display: flex;
          gap: 8px;
          padding: 4px 12px;
          align-items: baseline;
        }

        .log-entry.no-payload .log-entry-main {
          padding: 4px 12px;
        }

        .log-time {
          color: #555;
          flex-shrink: 0;
          width: 65px;
        }

        .log-cat {
          font-size: 8px;
          padding: 1px 4px;
          border-radius: 3px;
          flex-shrink: 0;
          text-transform: uppercase;
          font-weight: 600;
        }

        .log-cat.interaction { background: #3b82f6; color: white; }
        .log-cat.navigation { background: #8b5cf6; color: white; }
        .log-cat.input { background: #22c55e; color: white; }
        .log-cat.hover { background: #f59e0b; color: black; }
        .log-cat.scroll { background: #6b7280; color: white; }
        .log-cat.focus { background: #06b6d4; color: white; }
        .log-cat.mutation { background: #ec4899; color: white; }
        .log-cat.console { background: #ef4444; color: white; }
        .log-cat.error { background: #ef4444; color: white; }
        .log-cat.warn { background: #f59e0b; color: black; }
        .log-cat.log { background: #6b7280; color: white; }

        .console-entry.error { border-left: 3px solid #ef4444; }
        .console-entry.warn { border-left: 3px solid #f59e0b; }

        .log-console-detail {
          padding: 8px;
          background: #1a1a2e;
        }

        .log-console-detail pre {
          margin: 0;
          white-space: pre-wrap;
          word-break: break-all;
          font-size: 10px;
          color: #ccc;
        }

        .log-stack {
          margin-top: 8px !important;
          color: #888 !important;
          font-size: 9px !important;
        }

        .log-type {
          color: #aaa;
          flex-shrink: 0;
        }

        .log-target {
          color: #6366f1;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
          flex: 1;
        }

        .log-payload-table {
          width: 100%;
          margin: 4px 12px 8px 12px;
          font-size: 9px;
          border-collapse: collapse;
        }

        .log-payload-table td {
          padding: 2px 8px 2px 0;
          vertical-align: top;
        }

        .log-key {
          color: #888;
          white-space: nowrap;
          width: 1%;
        }

        .log-val {
          color: #aaa;
          word-break: break-all;
        }

        /* Test output modal */
        .test-modal {
          display: none;
          position: fixed;
          top: 0; left: 0; right: 0; bottom: 0;
          background: rgba(0,0,0,0.8);
          z-index: 999999;
          justify-content: center;
          align-items: center;
        }
        .test-modal.open { display: flex; }
        .test-modal-content {
          background: #1a1a1a;
          border: 1px solid #333;
          border-radius: 8px;
          width: 90%;
          max-width: 600px;
          max-height: 80vh;
          display: flex;
          flex-direction: column;
        }
        .test-modal-header {
          padding: 12px 16px;
          border-bottom: 1px solid #333;
          display: flex;
          justify-content: space-between;
          align-items: center;
        }
        .test-modal-header h3 {
          margin: 0;
          font-size: 14px;
          color: #fff;
        }
        .test-modal-body {
          padding: 16px;
          overflow: auto;
          flex: 1;
        }
        .test-modal-body input {
          width: calc(100% - 16px);
          padding: 8px;
          margin-bottom: 12px;
          background: #222;
          border: 1px solid #444;
          border-radius: 4px;
          color: #fff;
          font-size: 13px;
        }
        .test-modal-body textarea {
          width: calc(100% - 16px);
          height: 200px;
          padding: 8px;
          background: #111;
          border: 1px solid #333;
          border-radius: 4px;
          color: #0f0;
          font-family: monospace;
          font-size: 11px;
          resize: vertical;
        }
        .test-modal-footer {
          padding: 12px 16px;
          border-top: 1px solid #333;
          display: flex;
          gap: 12px;
          justify-content: flex-end;
          align-items: center;
        }
        .test-modal-footer button {
          padding: 8px 16px;
          border: none;
          border-radius: 4px;
          cursor: pointer;
          font-size: 12px;
        }
        .test-modal-footer .btn-primary {
          background: #6366f1;
          color: #fff;
        }
        .test-modal-footer .btn-primary:hover {
          background: #4f46e5;
        }
        .test-modal-footer .btn-secondary {
          background: #333;
          color: #fff;
        }
        .test-modal-footer .btn-secondary:hover {
          background: #444;
        }
        .test-modal .success-msg {
          color: #22c55e;
          font-size: 11px;
          flex: 1;
        }
        .test-modal-footer .btn-cancel {
          background: transparent;
          border: 1px solid #444;
          color: #888;
          padding: 8px 16px;
          border-radius: 4px;
          cursor: pointer;
          font-size: 12px;
          margin-right: auto;
        }
        .test-modal-footer .btn-cancel:hover {
          background: #222;
          color: #fff;
          border-color: #666;
        }
      </style>

      <div class="widget">
        <div class="header">
          <div class="logo-wrapper">
            <div class="status-ring"></div>
            <span class="logo">\uD83E\uDDDD</span>
          </div>
          <div class="title">${PRODUCT_NAME}</div>
          <div class="controls">
            <button class="btn" data-action="select" title="Click or drag to select elements" aria-label="Select elements">\uD83D\uDC46</button>
            <button class="btn" data-action="record" title="Record test (click to start/stop)" aria-label="Record test">REC</button>
            <button class="btn" data-action="screen" title="Share screen so the agent can take screenshots (browser only; not needed in Haltija desktop app)" aria-label="Share screen for screenshots">\uD83D\uDDA5</button>
            <button class="btn" data-action="logs" title="Show event log panel" aria-label="Toggle event log">LOG</button>
            <button class="btn info-btn" data-action="stats" title="Copy stats to clipboard" aria-label="Copy stats">i</button>
            <button class="btn" data-action="minimize" title="Minimize widget (⌥Tab)" aria-label="Minimize">─</button>
            ${this.isElectron ? "" : '<button class="btn danger" data-action="kill" title="Close and disconnect" aria-label="Close widget">✕</button>'}
          </div>
        </div>
        <div class="body"${this.isElectron ? ' style="display:none"' : ""}>
            <a href="javascript:(function(){fetch('${httpBaseFromWsUrl(this.serverUrl)}/inject.js').then(r=>r.text()).then(eval).catch(e=>alert('${PRODUCT_NAME}: Cannot reach server'))})();"
               style="color: #6366f1; text-decoration: none;"
               title="Drag to bookmarks bar"
               class="bookmark-link">\uD83E\uDDDD bookmark</a>
        </div>
        <div class="log-panel">
          <div class="log-header">
            <span class="log-title">Events</span>
            <select class="log-filter" title="Filter events by category" aria-label="Event category filter">
              <option value="all">All</option>
              <option value="interaction">Clicks</option>
              <option value="input">Input</option>
              <option value="navigation">Nav</option>
              <option value="hover">Hover</option>
              <option value="focus">Focus</option>
              <option value="console">Console</option>
            </select>
            <button class="log-scroll-btn active" title="Auto-scroll to new events (click to toggle)" aria-label="Toggle auto-scroll">⤓</button>
            <button class="btn" data-action="clear-logs" title="Clear all events" aria-label="Clear event log">\uD83D\uDDD1</button>
          </div>
          <div class="log-content">
            <div class="log-empty">No events yet. Events will appear when semantic event watching is active.</div>
          </div>
        </div>
      </div>

      <div class="test-modal">
        <div class="test-modal-content">
          <div class="test-modal-header">
            <h3>Name and Save Your Test</h3>
            <button class="btn" data-action="close-modal" title="Close">✕</button>
          </div>
          <div class="test-modal-body">
            <input type="text" class="test-name" placeholder="Enter test name..." value="">
            <textarea class="test-json" readonly></textarea>
          </div>
          <div class="test-modal-footer">
            <button class="btn-cancel" data-action="close-modal">Cancel</button>
            <span class="success-msg"></span>
            <button class="btn-secondary" data-action="send-to-agent" title="Send recording to agent">\uD83E\uDD16 Agent ▾</button>
            <button class="btn-secondary" data-action="download-test">\uD83D\uDCBE Save</button>
            <button class="btn-primary" data-action="copy-test">\uD83D\uDCCB Copy</button>
          </div>
        </div>
      </div>
    `;
      this.updateUI();
      shadow.querySelectorAll("[data-action]").forEach((btn) => {
        btn.addEventListener("mousedown", (e) => {
          e.stopPropagation();
        });
        btn.addEventListener("click", (e) => {
          e.stopPropagation();
          const action2 = e.currentTarget.dataset.action;
          if (action2 === "minimize")
            this.toggleMinimize();
          if (action2 === "kill")
            this.kill();
          if (action2 === "logs") {
            const btn = e.currentTarget;
            if (btn.classList.contains("has-errors")) {
              const logFilter = this.shadowRoot?.querySelector(".log-filter");
              if (logFilter) {
                logFilter.value = "console";
              }
            }
            this.toggleLogPanel();
          }
          if (action2 === "clear-logs")
            this.clearLogPanel();
          if (action2 === "record")
            this.toggleRecording();
          if (action2 === "select")
            this.startSelection();
          if (action2 === "screen")
            this.toggleScreenCapture();
          if (action2 === "stats")
            this.copyStatsToClipboard();
          if (action2 === "close-modal")
            this.closeTestModal();
          if (action2 === "copy-test")
            this.copyTest();
          if (action2 === "download-test")
            this.downloadTest();
          if (action2 === "send-to-agent")
            this.sendToAgent();
        });
      });
      const logFilter = shadow.querySelector(".log-filter");
      if (logFilter) {
        logFilter.addEventListener("change", () => this.updateLogPanel());
      }
      const logScrollBtn = shadow.querySelector(".log-scroll-btn");
      if (logScrollBtn) {
        logScrollBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          this.logAutoScroll = !this.logAutoScroll;
          logScrollBtn.classList.toggle("active", this.logAutoScroll);
          if (this.logAutoScroll) {
            this.scrollLogToBottom();
          }
        });
      }
      const logContent = shadow.querySelector(".log-content");
      if (logContent) {
        logContent.addEventListener("scroll", () => {
          const el = logContent;
          const atBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 20;
          if (!atBottom && this.logAutoScroll) {
            this.logAutoScroll = false;
            shadow.querySelector(".log-scroll-btn")?.classList.remove("active");
          }
        });
      }
      const bookmarkLink = shadow.querySelector(".bookmark-link");
      if (bookmarkLink) {
        bookmarkLink.addEventListener("mouseenter", () => {
          bookmarkLink.textContent = `\uD83E\uDDDD ${PRODUCT_NAME}`;
        });
        bookmarkLink.addEventListener("mouseleave", () => {
          bookmarkLink.textContent = "\uD83E\uDDDD bookmark";
        });
      }
      this.setupDrag(shadow.querySelector(".header"));
    }
    updateUI() {
      const shadow = this.shadowRoot;
      const statusRing = shadow.querySelector(".status-ring");
      if (statusRing) {
        statusRing.className = `status-ring ${this.state}`;
      }
      const logBtn = shadow.querySelector('[data-action="logs"]');
      if (logBtn) {
        const errorCount = this.consoleBuffer.filter((e) => e.level === "error").length;
        logBtn.classList.toggle("active", this.logPanelOpen);
        logBtn.classList.toggle("has-errors", errorCount > 0);
        if (errorCount > 0) {
          logBtn.textContent = `${errorCount} ⚠`;
          logBtn.setAttribute("title", `${errorCount} error${errorCount > 1 ? "s" : ""} - click to view logs`);
        } else {
          logBtn.textContent = "LOG";
          logBtn.setAttribute("title", "Show event log panel");
        }
      }
    }
    toggleLogPanel() {
      this.logPanelOpen = !this.logPanelOpen;
      const panel = this.shadowRoot?.querySelector(".log-panel");
      if (panel) {
        panel.classList.toggle("open", this.logPanelOpen);
        if (this.logPanelOpen) {
          if (!this.semanticEventsEnabled) {
            this.semanticSubscription = { preset: "interactive" };
            this.startSemanticEvents();
          }
          this.updateLogPanel();
          if (this.logAutoScroll) {
            this.scrollLogToBottom();
          }
          requestAnimationFrame(() => this.ensureOnScreen());
        } else {
          if (this.semanticEventsEnabled && this.semanticSubscription?.preset === "interactive") {
            this.stopSemanticEvents();
            this.semanticSubscription = null;
          }
        }
      }
      this.updateUI();
    }
    ensureOnScreen() {
      const rect = this.getBoundingClientRect();
      const viewportHeight = window.innerHeight;
      const viewportWidth = window.innerWidth;
      let newBottom = parseInt(this.style.bottom) || 16;
      let newLeft = parseInt(this.style.left) || this.homeLeft;
      if (rect.top < 0) {
        newBottom = viewportHeight - rect.height - 8;
      }
      if (rect.bottom > viewportHeight) {
        newBottom = 8;
      }
      if (rect.right > viewportWidth) {
        newLeft = viewportWidth - rect.width - 8;
      }
      if (rect.left < 0) {
        newLeft = 8;
      }
      this.style.bottom = `${newBottom}px`;
      this.style.left = `${newLeft}px`;
    }
    clearLogPanel() {
      this.semanticEventBuffer.length = 0;
      this.updateLogPanel();
    }
    scrollLogToBottom() {
      const content = this.shadowRoot?.querySelector(".log-content");
      if (content) {
        content.scrollTop = content.scrollHeight;
      }
    }
    updateLogPanel() {
      const content = this.shadowRoot?.querySelector(".log-content");
      if (!content)
        return;
      const filter = this.shadowRoot?.querySelector(".log-filter")?.value || "all";
      if (filter === "console") {
        if (this.consoleBuffer.length === 0) {
          content.innerHTML = `<div class="log-empty">No console messages captured.</div>`;
          return;
        }
        content.innerHTML = this.consoleBuffer.map((entry) => {
          const time = new Date(entry.timestamp).toLocaleTimeString("en-US", {
            hour12: false,
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
            fractionalSecondDigits: 1
          });
          const levelClass = entry.level === "error" ? "error" : entry.level === "warn" ? "warn" : "log";
          const args = entry.args.map((a) => typeof a === "object" ? JSON.stringify(a) : String(a)).join(" ");
          const displayArgs = args.length > 100 ? args.slice(0, 100) + "…" : args;
          return `
          <details class="log-entry console-entry ${levelClass}" data-ts="${entry.timestamp}">
            <summary class="log-entry-main">
              <span class="log-time">${time}</span>
              <span class="log-cat ${levelClass}">${entry.level.slice(0, 3)}</span>
              <span class="log-type">console.${entry.level}</span>
              <span class="log-target" title="${this.escapeHtml(args)}">${this.escapeHtml(displayArgs)}</span>
            </summary>
            <div class="log-console-detail">
              <pre>${this.escapeHtml(args)}</pre>
              ${entry.stack ? `<pre class="log-stack">${this.escapeHtml(entry.stack)}</pre>` : ""}
            </div>
          </details>
        `;
        }).join("");
        if (this.logAutoScroll) {
          this.scrollLogToBottom();
        }
        return;
      }
      const events = filter === "all" ? this.semanticEventBuffer : this.semanticEventBuffer.filter((e) => e.category === filter);
      if (events.length === 0) {
        content.innerHTML = `<div class="log-empty">No events yet. Interact with the page to see events.</div>`;
        return;
      }
      content.innerHTML = events.map((event) => {
        const time = new Date(event.timestamp).toLocaleTimeString("en-US", {
          hour12: false,
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
          fractionalSecondDigits: 1
        });
        const target = event.target ? event.target.label || event.target.text || event.target.selector || event.target.tag : "";
        const payloadEntries = Object.entries(event.payload).filter(([_, v]) => v != null && v !== "");
        const hasPayload = payloadEntries.length > 0;
        const payloadTable = hasPayload ? `
        <table class="log-payload-table">
          ${payloadEntries.map(([k, v]) => {
          const val = typeof v === "object" ? JSON.stringify(v) : String(v);
          const displayVal = val.length > 60 ? val.slice(0, 60) + "…" : val;
          return `<tr><td class="log-key">${this.escapeHtml(k)}</td><td class="log-val" title="${this.escapeHtml(val)}">${this.escapeHtml(displayVal)}</td></tr>`;
        }).join("")}
        </table>
      ` : "";
        if (hasPayload) {
          return `
          <details class="log-entry" data-ts="${event.timestamp}">
            <summary class="log-entry-main">
              <span class="log-time">${time}</span>
              <span class="log-cat ${event.category}">${event.category.slice(0, 3)}</span>
              <span class="log-type">${event.type}</span>
              <span class="log-target" title="${this.escapeHtml(target)}">${this.escapeHtml(target)}</span>
            </summary>
            ${payloadTable}
          </details>
        `;
        } else {
          return `
          <div class="log-entry no-payload" data-ts="${event.timestamp}">
            <div class="log-entry-main">
              <span class="log-time">${time}</span>
              <span class="log-cat ${event.category}">${event.category.slice(0, 3)}</span>
              <span class="log-type">${event.type}</span>
              <span class="log-target" title="${this.escapeHtml(target)}">${this.escapeHtml(target)}</span>
            </div>
          </div>
        `;
        }
      }).join("");
      if (this.logAutoScroll) {
        this.scrollLogToBottom();
      }
    }
    escapeHtml(str) {
      return str.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
    }
    async toggleRecording() {
      if (this.isRecording || this.serverManagedRecording) {
        await this.stopRecordingViaServer();
      } else {
        await this.startRecordingViaServer();
      }
    }
    async startRecordingViaServer() {
      try {
        const config = window.__haltija_config__;
        const serverUrl2 = httpBaseFromWsUrl(config?.serverUrl);
        const response = await fetch(`${serverUrl2}/recording`, {
          method: "POST",
          headers: serverHeaders({ "Content-Type": "application/json" }),
          body: JSON.stringify({ action: "start", window: this.windowId })
        });
        const result = await response.json();
        if (result.success) {
          this.isRecording = true;
          this.serverManagedRecording = true;
          this.recordingStartTime = Date.now();
          this.recordingEvents = [];
          if (!this.semanticEventsEnabled) {
            this.semanticSubscription = { preset: "interactive" };
            this.startSemanticEvents();
          }
          this.updateRecordingUI(true);
          console.log("[Haltija] Recording started (server-managed)");
        } else {
          console.error("[Haltija] Failed to start recording:", result.error);
        }
      } catch (err) {
        console.error("[Haltija] Failed to start recording:", err);
      }
    }
    async stopRecordingViaServer() {
      try {
        const config = window.__haltija_config__;
        const serverUrl2 = httpBaseFromWsUrl(config?.serverUrl);
        const response = await fetch(`${serverUrl2}/recording`, {
          method: "POST",
          headers: serverHeaders({ "Content-Type": "application/json" }),
          body: JSON.stringify({ action: "stop", window: this.windowId })
        });
        const result = await response.json();
        if (result.success && result.data) {
          this.recordingEvents = result.data.events || [];
          this.recordingStartTime = result.data.startTime || this.recordingStartTime;
          const recordingId = `rec_${this.recordingStartTime}_${Math.random().toString(36).slice(2, 8)}`;
          this.lastRecordingId = recordingId;
          console.log(`[Haltija] Recording stopped (${this.recordingEvents.length} events)`);
        }
        this.isRecording = false;
        this.serverManagedRecording = false;
        this.updateRecordingUI(false);
        this.generateAndShowTest();
      } catch (err) {
        console.error("[Haltija] Failed to stop recording:", err);
        this.isRecording = false;
        this.serverManagedRecording = false;
        this.updateRecordingUI(false);
      }
    }
    startRecording() {
      this.isRecording = true;
      this.recordingStartTime = Date.now();
      this.recordingEvents = [];
      if (!this.semanticEventsEnabled) {
        this.semanticSubscription = { preset: "interactive" };
        this.startSemanticEvents();
      }
      this.emitSemanticEvent({
        type: "recording:started",
        timestamp: this.recordingStartTime,
        category: "recording",
        target: { selector: "document", tag: "document" },
        payload: {
          url: window.location.href,
          title: document.title
        }
      });
      this.updateRecordingUI(true);
    }
    stopRecording() {
      this.isRecording = false;
      const stopTime = Date.now();
      this.recordingEvents = this.semanticEventBuffer.filter((e) => e.timestamp >= this.recordingStartTime);
      const recordingId = `rec_${this.recordingStartTime}_${Math.random().toString(36).slice(2, 8)}`;
      this.lastRecordingId = recordingId;
      this.emitSemanticEvent({
        type: "recording:stopped",
        timestamp: stopTime,
        category: "recording",
        target: { selector: "document", tag: "document" },
        payload: {
          id: recordingId,
          url: window.location.href,
          title: document.title,
          startTime: this.recordingStartTime,
          endTime: stopTime,
          duration: stopTime - this.recordingStartTime,
          eventCount: this.recordingEvents.length
        }
      });
      this.saveRecordingToServer(recordingId, stopTime);
      this.updateRecordingUI(false);
      this.generateAndShowTest();
    }
    saveRecordingToServer(recordingId, endTime) {
      this.send("recording", "save", {
        id: recordingId,
        url: window.location.href,
        title: document.title,
        startTime: this.recordingStartTime,
        endTime,
        events: this.recordingEvents
      });
    }
    async generateAndShowTest() {
      const test = this.eventsToTest(this.recordingEvents, {
        name: "",
        url: window.location.href,
        addAssertions: true
      });
      const modal = this.shadowRoot?.querySelector(".test-modal");
      const nameInput = this.shadowRoot?.querySelector(".test-name");
      const jsonArea = this.shadowRoot?.querySelector(".test-json");
      const successMsg = this.shadowRoot?.querySelector(".success-msg");
      const agentBtn = this.shadowRoot?.querySelector('[data-action="send-to-agent"]');
      if (modal && nameInput && jsonArea) {
        nameInput.value = "";
        jsonArea.value = JSON.stringify(test, null, 2);
        modal.classList.add("open");
        setTimeout(() => nameInput.focus(), 100);
        if (successMsg)
          successMsg.textContent = "";
        nameInput.oninput = () => {
          test.name = nameInput.value;
          jsonArea.value = JSON.stringify(test, null, 2);
        };
        if (agentBtn) {
          agentBtn.disabled = false;
          agentBtn.title = "Send to agent";
        }
      }
    }
    cleanDescription(text, maxLen = 30) {
      if (!text)
        return "";
      return text.replace(/\s+/g, " ").trim().slice(0, maxLen) + (text.length > maxLen ? "..." : "");
    }
    eventsToTest(events, options) {
      const steps = [];
      let prevTimestamp = events[0]?.timestamp || Date.now();
      const withFallback = (step, target) => {
        if (target?.fallbackSelector) {
          step.fallbackSelector = target.fallbackSelector;
        }
        if (target?.selectorConfidence) {
          step.selectorConfidence = target.selectorConfidence;
        }
        if (target?.selectorFragile) {
          step.selectorFragile = target.selectorFragile;
        }
        return step;
      };
      for (let i = 0;i < events.length; i++) {
        const event = events[i];
        const delay = i > 0 ? Math.min(event.timestamp - prevTimestamp, 5000) : undefined;
        prevTimestamp = event.timestamp;
        const selector = event.target?.selector || "";
        const text = event.target?.text || event.target?.label || "";
        switch (event.type) {
          case "interaction:click":
            const clickText = this.cleanDescription(text);
            steps.push(withFallback({
              action: "click",
              selector,
              description: clickText ? `Click "${clickText}"` : `Click ${selector}`,
              ...delay && delay > 50 ? { delay } : {}
            }, event.target));
            const nextEvent = events[i + 1];
            if (nextEvent?.type === "navigation:navigate" && options.addAssertions) {
              steps.push({
                action: "assert",
                assertion: { type: "url", pattern: nextEvent.payload?.url || "" },
                description: `Verify navigation to ${nextEvent.payload?.url}`
              });
              i++;
            }
            break;
          case "input:typed":
          case "input:cleared":
          case "input:changed":
          case "input:checked":
            const inputValue = event.payload?.text ?? event.payload?.value ?? "";
            const inputType = event.payload?.fieldType || event.target?.tag || "input";
            const inputLabel = this.cleanDescription(event.target?.label || inputType);
            const isCleared = event.type === "input:cleared" || inputValue === "";
            let inputAction = "type";
            let inputDesc = "";
            if (isCleared) {
              inputDesc = `Clear ${inputLabel}`;
            } else if (inputType === "range" || inputType === "select-one" || inputType === "select-multiple" || inputType === "date" || inputType === "time" || inputType === "color") {
              inputAction = "eval";
              inputDesc = `Set ${inputLabel} to "${inputValue}"`;
            } else if (inputType === "checkbox" || inputType === "radio") {
              inputAction = "check";
              inputDesc = `Check ${inputLabel}`;
            } else {
              inputDesc = `Type "${inputValue}" in ${inputLabel}`;
            }
            steps.push(withFallback({
              action: inputAction,
              selector,
              ...inputAction === "eval" ? {
                code: `const el = document.querySelector(${JSON.stringify(selector)});` + ` el.value = ${JSON.stringify(inputValue)};` + ` el.dispatchEvent(new Event('input', { bubbles: true }));` + ` el.dispatchEvent(new Event('change', { bubbles: true }));`
              } : inputAction === "type" ? { text: inputValue } : { value: inputValue },
              description: inputDesc,
              ...delay && delay > 50 ? { delay } : {}
            }, event.target));
            if (options.addAssertions && inputValue) {
              steps.push({
                action: "assert",
                assertion: { type: "value", selector, value: inputValue },
                description: `Verify ${inputLabel} is "${inputValue}"`
              });
            }
            break;
          case "navigation:navigate":
            if (event.payload?.trigger !== "click" && event.payload?.trigger !== "submit" && event.payload?.trigger !== "initial") {
              const navUrl = event.payload?.url || event.payload?.to || "";
              steps.push({
                action: "navigate",
                url: navUrl,
                description: `Navigate to ${navUrl}`
              });
            }
            break;
          case "interaction:submit":
            steps.push(withFallback({
              action: "click",
              selector: event.target?.selector || 'button[type="submit"]',
              description: `Submit form`,
              ...delay && delay > 50 ? { delay } : {}
            }, event.target));
            break;
          case "interaction:select":
            const selectedText = this.cleanDescription(event.payload?.text || "", 50);
            steps.push({
              action: "select-text",
              selector,
              text: event.payload?.text || "",
              description: `Select text "${selectedText}"`,
              ...delay && delay > 50 ? { delay } : {}
            });
            break;
          case "interaction:cut":
            const cutText = this.cleanDescription(event.payload?.text || "", 50);
            steps.push({
              action: "cut",
              selector,
              text: event.payload?.text || "",
              description: `Cut "${cutText}"`,
              ...delay && delay > 50 ? { delay } : {}
            });
            break;
          case "interaction:copy":
            const copyText = this.cleanDescription(event.payload?.text || "", 50);
            steps.push({
              action: "copy",
              selector,
              text: event.payload?.text || "",
              description: `Copy "${copyText}"`,
              ...delay && delay > 50 ? { delay } : {}
            });
            break;
          case "interaction:paste":
            const pasteText = this.cleanDescription(event.payload?.text || "", 50);
            steps.push({
              action: "paste",
              selector,
              text: event.payload?.text || "",
              description: `Paste "${pasteText}"`,
              ...delay && delay > 50 ? { delay } : {}
            });
            break;
          case "input:newline":
            steps.push({
              action: "key",
              selector,
              key: "Enter",
              description: `Press Enter`,
              ...delay && delay > 50 ? { delay } : {}
            });
            break;
          case "input:escape":
            steps.push({
              action: "key",
              selector,
              key: "Escape",
              description: `Press Escape`,
              ...delay && delay > 50 ? { delay } : {}
            });
            break;
        }
      }
      return {
        version: 1,
        name: options.name,
        url: options.url,
        createdAt: Date.now(),
        createdBy: "human",
        steps
      };
    }
    closeTestModal() {
      const modal = this.shadowRoot?.querySelector(".test-modal");
      if (modal) {
        modal.classList.remove("open");
      }
    }
    async sendToAgent() {
      const nameInput = this.shadowRoot?.querySelector(".test-name");
      const successMsg = this.shadowRoot?.querySelector(".success-msg");
      const agentBtn = this.shadowRoot?.querySelector('[data-action="send-to-agent"]');
      const description = nameInput?.value?.trim() || "";
      if (!this.lastRecordingId) {
        if (successMsg)
          successMsg.textContent = "⚠️ No recording available";
        return;
      }
      if (agentBtn) {
        this._pendingRecordingDescription = description;
        this.showAgentPicker(agentBtn, "recording");
      }
    }
    async doSendRecordingToAgent(agentId, agentName, description) {
      const successMsg = this.shadowRoot?.querySelector(".success-msg");
      const agentBtn = this.shadowRoot?.querySelector('[data-action="send-to-agent"]');
      if (!this.lastRecordingId) {
        if (successMsg)
          successMsg.textContent = "⚠️ No recording available";
        return;
      }
      if (agentBtn) {
        agentBtn.disabled = true;
        agentBtn.textContent = "...";
      }
      try {
        const serverUrl2 = this.serverUrl.replace("ws://", "http://").replace("wss://", "https://").replace("/ws/browser", "");
        const response = await fetch(`${serverUrl2}/recording/${this.lastRecordingId}/send`, {
          method: "POST",
          headers: serverHeaders({ "Content-Type": "application/json" }),
          body: JSON.stringify({ description, agentId })
        });
        const result = await response.json();
        if (result.error) {
          if (successMsg) {
            successMsg.textContent = `⚠️ ${result.error}`;
            successMsg.style.color = "#f59e0b";
          }
        } else {
          if (successMsg) {
            successMsg.textContent = `✓ Sent to ${agentName}${result.interrupted ? " (interrupted)" : ""}`;
            successMsg.style.color = "#22c55e";
          }
          setTimeout(() => this.closeTestModal(), 1500);
        }
      } catch (err) {
        if (successMsg) {
          successMsg.textContent = `⚠️ Failed to send`;
          successMsg.style.color = "#ef4444";
        }
      } finally {
        if (agentBtn) {
          agentBtn.disabled = false;
          agentBtn.textContent = "\uD83E\uDD16 Agent ▾";
        }
        setTimeout(() => {
          if (successMsg) {
            successMsg.textContent = "";
            successMsg.style.color = "";
          }
        }, 3000);
      }
    }
    copyTest() {
      const jsonArea = this.shadowRoot?.querySelector(".test-json");
      const successMsg = this.shadowRoot?.querySelector(".success-msg");
      if (jsonArea) {
        navigator.clipboard.writeText(jsonArea.value).then(() => {
          if (successMsg) {
            successMsg.textContent = "Copied!";
            setTimeout(() => {
              successMsg.textContent = "";
            }, 2000);
          }
        });
      }
    }
    async copyStatsToClipboard() {
      const refStats = refRegistry.getStats();
      stats.refsStale = refStats.stale;
      const formattedStats = getFormattedStats();
      const json = JSON.stringify(formattedStats, null, 2);
      console.log(`${LOG_PREFIX} Stats:`);
      console.log(formattedStats);
      try {
        await navigator.clipboard.writeText(json);
        this.showSubtitle("Stats copied to clipboard", 2000);
      } catch (err) {
        console.error(`${LOG_PREFIX} Failed to copy stats:`, err);
        this.showSubtitle("Stats logged to console", 2000);
      }
    }
    downloadTest() {
      const nameInput = this.shadowRoot?.querySelector(".test-name");
      const jsonArea = this.shadowRoot?.querySelector(".test-json");
      const successMsg = this.shadowRoot?.querySelector(".success-msg");
      if (!nameInput?.value.trim()) {
        if (successMsg) {
          successMsg.textContent = "Please enter a test name";
          successMsg.style.color = "#ef4444";
          setTimeout(() => {
            successMsg.textContent = "";
            successMsg.style.color = "";
          }, 2000);
        }
        nameInput?.focus();
        return;
      }
      if (jsonArea && nameInput) {
        const testData = JSON.parse(jsonArea.value);
        testData.name = nameInput.value.trim();
        const updatedJson = JSON.stringify(testData, null, 2);
        const filename = nameInput.value.trim().toLowerCase().replace(/\s+/g, "-").replace(/[^a-z0-9-]/g, "") + ".test.json";
        const blob = new Blob([updatedJson], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        if (successMsg) {
          successMsg.textContent = `Saved as ${filename}`;
          setTimeout(() => {
            successMsg.textContent = "";
          }, 3000);
        }
      }
    }
    startSelection() {
      if (this.windowId === "hj-chrome")
        return;
      if (this.selectionActive) {
        this.cancelSelection();
        return;
      }
      this.selectionActive = true;
      this.selectionResult = null;
      const selectBtn = this.shadowRoot?.querySelector('[data-action="select"]');
      if (selectBtn) {
        selectBtn.classList.add("active");
        selectBtn.setAttribute("title", "Cancel selection (click or Esc)");
      }
      this.selectionOverlay = document.createElement("div");
      this.selectionOverlay.style.cssText = `
      position: fixed;
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
      background: rgba(0, 0, 0, 0.1);
      cursor: crosshair;
      z-index: 2147483645;
    `;
      this.selectionBox = document.createElement("div");
      this.selectionBox.style.cssText = `
      position: fixed;
      border: 2px dashed #6366f1;
      background: rgba(99, 102, 241, 0.1);
      pointer-events: none;
      z-index: 2147483646;
      display: none;
    `;
      document.body.appendChild(this.selectionOverlay);
      document.body.appendChild(this.selectionBox);
      const onMouseDown = (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.clearHighlights();
        if (this.selectionIndicator) {
          this.selectionIndicator.remove();
          this.selectionIndicator = null;
        }
        this.selectionStart = { x: e.clientX, y: e.clientY };
        this.selectionRect = null;
        this.selectionBox.style.display = "block";
        this.selectionBox.style.left = `${e.clientX}px`;
        this.selectionBox.style.top = `${e.clientY}px`;
        this.selectionBox.style.width = "0";
        this.selectionBox.style.height = "0";
      };
      const onMouseMove = (e) => {
        if (!this.selectionStart)
          return;
        const x = Math.min(this.selectionStart.x, e.clientX);
        const y = Math.min(this.selectionStart.y, e.clientY);
        const width = Math.abs(e.clientX - this.selectionStart.x);
        const height = Math.abs(e.clientY - this.selectionStart.y);
        this.selectionBox.style.left = `${x}px`;
        this.selectionBox.style.top = `${y}px`;
        this.selectionBox.style.width = `${width}px`;
        this.selectionBox.style.height = `${height}px`;
        this.selectionRect = { x, y, width, height };
        this.updateSelectionHighlights();
      };
      const onMouseUp = (e) => {
        if (!this.selectionStart) {
          this.cancelSelection();
          return;
        }
        const dx = e.clientX - this.selectionStart.x;
        const dy = e.clientY - this.selectionStart.y;
        const isClick = Math.abs(dx) < 5 && Math.abs(dy) < 5;
        if (isClick) {
          this.selectionBox.style.display = "none";
          this.selectionOverlay.style.visibility = "hidden";
          const target = document.elementFromPoint(e.clientX, e.clientY);
          this.selectionOverlay.style.visibility = "visible";
          if (target && target !== document.body && !target.closest(TAG_NAME)) {
            const rect = target.getBoundingClientRect();
            this.selectionRect = {
              x: rect.left,
              y: rect.top,
              width: rect.width,
              height: rect.height
            };
            this.finalizeSelection();
          } else {
            this.cancelSelection();
          }
        } else {
          if (!this.selectionRect) {
            this.cancelSelection();
            return;
          }
          this.finalizeSelection();
        }
      };
      const onKeyDown = (e) => {
        if (e.key === "Escape") {
          this.cancelSelection();
        }
      };
      this.selectionOverlay.addEventListener("mousedown", onMouseDown);
      document.addEventListener("mousemove", onMouseMove);
      document.addEventListener("mouseup", onMouseUp);
      document.addEventListener("keydown", onKeyDown);
      this.selectionOverlay._cleanup = () => {
        this.selectionOverlay?.removeEventListener("mousedown", onMouseDown);
        document.removeEventListener("mousemove", onMouseMove);
        document.removeEventListener("mouseup", onMouseUp);
        document.removeEventListener("keydown", onKeyDown);
      };
    }
    updateSelectionHighlights() {
      this.clearHighlights();
      if (!this.selectionRect || this.selectionRect.width < 5 || this.selectionRect.height < 5) {
        return;
      }
      const elements = this.getElementsInRect(this.selectionRect);
      for (const el of elements) {
        const rect = el.getBoundingClientRect();
        const highlight = document.createElement("div");
        highlight.style.cssText = `
        position: fixed;
        left: ${rect.left}px;
        top: ${rect.top}px;
        width: ${rect.width}px;
        height: ${rect.height}px;
        border: 2px solid #ef4444;
        background: rgba(239, 68, 68, 0.15);
        pointer-events: none;
        z-index: 2147483646;
        box-sizing: border-box;
      `;
        document.body.appendChild(highlight);
        this.highlightedElements.push(highlight);
      }
    }
    getElementsInRect(rect) {
      const elements = [];
      const allElements = document.body.querySelectorAll("*");
      for (const el of allElements) {
        if (el.closest(TAG_NAME))
          continue;
        const id = el.id || "";
        if (id.startsWith("haltija-"))
          continue;
        if (el instanceof HTMLElement && el.style.zIndex === "2147483646")
          continue;
        const elRect = el.getBoundingClientRect();
        if (elRect.width === 0 || elRect.height === 0)
          continue;
        const enclosed = elRect.left >= rect.x && elRect.right <= rect.x + rect.width && elRect.top >= rect.y && elRect.bottom <= rect.y + rect.height;
        if (enclosed) {
          elements.push(el);
        }
      }
      return elements;
    }
    clearHighlights() {
      for (const highlight of this.highlightedElements) {
        highlight.remove();
      }
      this.highlightedElements = [];
    }
    selectionIndicator = null;
    async finalizeSelection() {
      if (!this.selectionRect) {
        this.cancelSelection();
        return;
      }
      const elements = this.getElementsInRect(this.selectionRect);
      const savedRegion = { ...this.selectionRect };
      this.selectionResult = {
        region: savedRegion,
        elements: elements.map((el) => {
          const rect = el.getBoundingClientRect();
          const attrs = {};
          for (const attr of el.attributes) {
            attrs[attr.name] = attr.value;
          }
          const ref = refRegistry.assign(el);
          stats.refsAssigned++;
          return {
            ref,
            selector: getSelector(el),
            tagName: el.tagName.toLowerCase(),
            text: (el.textContent || "").trim().slice(0, 200),
            html: el.outerHTML.slice(0, 500),
            rect: {
              x: Math.round(rect.x),
              y: Math.round(rect.y),
              width: Math.round(rect.width),
              height: Math.round(rect.height)
            },
            attributes: attrs
          };
        }),
        timestamp: Date.now()
      };
      this.send("selection", "completed", this.selectionResult);
      console.log(`${LOG_PREFIX} Selection completed: ${elements.length} elements`);
      this.selectionOverlay?.remove();
      this.selectionBox?.remove();
      this.selectionOverlay = null;
      this.selectionBox = null;
      this.selectionActive = false;
      this.selectionStart = null;
      this.selectionRect = null;
      const selectBtn = this.shadowRoot?.querySelector('[data-action="select"]');
      if (selectBtn) {
        selectBtn.classList.remove("active");
        selectBtn.classList.add("has-selection");
        selectBtn.setAttribute("title", "Selection ready - click to clear");
      }
      this.selectionScroll = { x: window.scrollX, y: window.scrollY };
      this.createSelectionIndicator(savedRegion, elements.length);
    }
    selectionScroll = { x: 0, y: 0 };
    copySelection(btn, region) {
      const indicator = this.selectionIndicator;
      btn.textContent = "\uD83D\uDCCB Copying…";
      this.copySelectionToClipboard(region).then((what) => {
        if (this.selectionIndicator !== indicator)
          return;
        btn.textContent = what ? "\uD83D\uDCCB Copied" : "\uD83D\uDCCB Not copied";
        btn.title = what === "both" ? "On your clipboard: the selection's text, and a schematic of the page with it outlined. Paste the text, or paste the image (Ctrl+V in Claude Code). Click to copy again." : what === "text" ? "The selection's text is on your clipboard. The schematic could not be copied in this browser." : "This page cannot write to the clipboard (it needs https or localhost, and the browser's permission).";
        this.showSubtitle(what === "both" ? "Copied the selection's text and a schematic to the clipboard" : what === "text" ? "Copied the selection's text to the clipboard (no schematic)" : "Could not copy the selection to the clipboard", 2500);
      });
    }
    formatSelectionText() {
      const elements = this.selectionResult?.elements || [];
      const maxElements = 15;
      const elementSummary = elements.slice(0, maxElements).map((el, i) => {
        const ref = el.ref ? `(ref:${el.ref})` : "";
        const text = el.text ? `"${el.text.slice(0, 30)}${el.text.length > 30 ? "..." : ""}"` : "";
        const desc = text || `<${el.tagName}>`;
        return `  ${i + 1}. ${ref} ${desc} → ${el.selector}`;
      }).join(`
`);
      const moreText = elements.length > maxElements ? `
  ... +${elements.length - maxElements} more` : "";
      return `Selection from "${document.title}" (${window.location.href}):

${elementSummary}${moreText}`;
    }
    copySelectionToClipboard(region) {
      const text = this.formatSelectionText();
      const clipboard = navigator.clipboard;
      if (!clipboard)
        return Promise.resolve(null);
      const writeText = () => clipboard.writeText(text).then(() => "text", () => null);
      if (typeof ClipboardItem === "undefined" || !clipboard.write)
        return writeText();
      const { x: sx, y: sy } = this.selectionScroll;
      let png;
      try {
        const indicator = this.selectionIndicator;
        if (indicator)
          indicator.style.display = "none";
        let map;
        try {
          map = buildAffordanceMap();
        } finally {
          if (indicator)
            indicator.style.display = "";
        }
        const { svg, width, height } = renderMapSchematic(map, collectCanvasThumbnails(), undefined, false, "auto", {
          within: { x: sx, y: sy, width: Math.max(1, window.innerWidth), height: Math.max(1, window.innerHeight) },
          highlight: {
            rect: { x: region.x + sx, y: region.y + sy, width: region.width, height: region.height },
            refs: (this.selectionResult?.elements || []).map((e) => e.ref)
          }
        });
        png = rasterizeSchematic(svg, width, height, 1).then(({ image }) => {
          const bin = atob(image.slice(image.indexOf(",") + 1));
          const bytes = new Uint8Array(bin.length);
          for (let i = 0;i < bin.length; i++)
            bytes[i] = bin.charCodeAt(i);
          return new Blob([bytes], { type: "image/png" });
        });
      } catch (err) {
        png = Promise.reject(err);
      }
      png.catch(() => {});
      return clipboard.write([new ClipboardItem({ "text/plain": new Blob([text], { type: "text/plain" }), "image/png": png })]).then(() => "both", (err) => {
        console.warn(`${LOG_PREFIX} Could not copy the selection's schematic, copying its text only:`, err);
        return writeText();
      });
    }
    createSelectionIndicator(region, elementCount) {
      this.selectionIndicator?.remove();
      const indicator = document.createElement("div");
      indicator.className = "haltija-selection-indicator";
      indicator.style.cssText = `
      position: fixed;
      left: ${region.x}px;
      top: ${region.y}px;
      width: ${region.width}px;
      height: ${region.height}px;
      border: 2px dashed #6366f1;
      background: rgba(99, 102, 241, 0.1);
      pointer-events: none;
      z-index: 2147483645;
      box-sizing: border-box;
    `;
      const buttonBar = document.createElement("div");
      buttonBar.style.cssText = `
      position: absolute;
      bottom: -28px;
      left: 0;
      display: flex;
      gap: 4px;
      pointer-events: auto;
    `;
      const label = document.createElement("div");
      label.style.cssText = `
      background: #6366f1;
      color: white;
      font-size: 11px;
      font-family: system-ui, -apple-system, sans-serif;
      padding: 4px 8px;
      border-radius: 3px;
      white-space: nowrap;
      cursor: pointer;
    `;
      label.textContent = `${elementCount} element${elementCount !== 1 ? "s" : ""} selected`;
      label.title = "Click to clear selection";
      label.onclick = () => this.clearSelection();
      const sendBtn = document.createElement("div");
      sendBtn.style.cssText = `
      background: #22c55e;
      color: white;
      font-size: 11px;
      font-family: system-ui, -apple-system, sans-serif;
      padding: 4px 8px;
      border-radius: 3px;
      white-space: nowrap;
      cursor: pointer;
      position: relative;
    `;
      sendBtn.textContent = "\uD83E\uDD16 Send ▾";
      sendBtn.title = "Send selection to an agent tab in the Haltija app";
      sendBtn.onclick = (e) => {
        e.stopPropagation();
        this.showAgentPicker(sendBtn, "selection");
      };
      const clearBtn = document.createElement("div");
      clearBtn.style.cssText = `
      background: #64748b;
      color: white;
      font-size: 11px;
      font-family: system-ui, -apple-system, sans-serif;
      padding: 4px 8px;
      border-radius: 3px;
      white-space: nowrap;
      cursor: pointer;
    `;
      clearBtn.textContent = "✕";
      clearBtn.title = "Clear selection";
      clearBtn.onclick = () => this.clearSelection();
      const copyBtn = document.createElement("div");
      copyBtn.className = "haltija-selection-copy";
      copyBtn.style.cssText = label.style.cssText + "background: #0ea5e9;";
      copyBtn.textContent = "\uD83D\uDCCB Copy";
      copyBtn.title = "Copy the selection's text and a schematic of the page with it outlined";
      copyBtn.onclick = (e) => {
        e.stopPropagation();
        this.copySelection(copyBtn, region);
      };
      buttonBar.appendChild(label);
      buttonBar.appendChild(copyBtn);
      buttonBar.appendChild(sendBtn);
      buttonBar.appendChild(clearBtn);
      indicator.appendChild(buttonBar);
      document.body.appendChild(indicator);
      this.selectionIndicator = indicator;
    }
    removeSelectionIndicator() {
      this.selectionIndicator?.remove();
      this.selectionIndicator = null;
      const selectBtn = this.shadowRoot?.querySelector('[data-action="select"]');
      if (selectBtn) {
        selectBtn.classList.remove("has-selection");
        selectBtn.setAttribute("title", "Click or drag to select elements");
      }
    }
    cancelSelection() {
      if (this.selectionOverlay?._cleanup) {
        this.selectionOverlay._cleanup();
      }
      this.selectionOverlay?.remove();
      this.selectionBox?.remove();
      this.clearHighlights();
      this.selectionOverlay = null;
      this.selectionBox = null;
      this.selectionActive = false;
      this.selectionStart = null;
      this.selectionRect = null;
      const selectBtn = this.shadowRoot?.querySelector('[data-action="select"]');
      if (selectBtn) {
        selectBtn.classList.remove("active");
        selectBtn.setAttribute("title", "Click or drag to select elements");
      }
    }
    getSelectionResult() {
      return this.selectionResult;
    }
    clearSelection() {
      this.selectionResult = null;
      this.clearHighlights();
      this.removeSelectionIndicator();
    }
    agentPickerEl = null;
    async showAgentPicker(anchor, type) {
      this.agentPickerEl?.remove();
      this.agentPickerEl = null;
      const serverUrl2 = this.serverUrl.replace("ws://", "http://").replace("wss://", "https://").replace("/ws/browser", "");
      let agents = [];
      try {
        const response = await fetch(`${serverUrl2}/agents`, { headers: serverHeaders() });
        const data = await response.json();
        agents = data.agents || [];
      } catch (err) {
        console.error(`${LOG_PREFIX} Failed to fetch agents:`, err);
      }
      const picker = document.createElement("div");
      picker.style.cssText = `
      position: fixed;
      background: #1f2937;
      border: 1px solid #374151;
      border-radius: 4px;
      z-index: 2147483647;
      box-shadow: 0 4px 12px rgba(0,0,0,0.3);
      min-width: 150px;
      font-family: system-ui, -apple-system, sans-serif;
      font-size: 12px;
    `;
      const rect = anchor.getBoundingClientRect();
      picker.style.left = `${rect.left}px`;
      picker.style.top = `${rect.bottom + 4}px`;
      const createOption = (content, onClick, style) => {
        const option = document.createElement("div");
        option.style.cssText = `
        padding: 8px 12px;
        cursor: pointer;
        color: #e5e7eb;
        display: flex;
        align-items: center;
        gap: 8px;
        ${style || ""}
      `;
        option.onmouseenter = () => option.style.background = "#374151";
        option.onmouseleave = () => option.style.background = "transparent";
        if (typeof content === "string") {
          option.textContent = content;
        } else {
          option.appendChild(content);
        }
        option.onclick = onClick;
        return option;
      };
      for (const agent of agents) {
        const row = document.createElement("div");
        row.style.cssText = "display: flex; align-items: center; gap: 8px; width: 100%;";
        const statusDot = document.createElement("span");
        statusDot.style.cssText = `
        width: 8px;
        height: 8px;
        border-radius: 50%;
        flex-shrink: 0;
        background: ${agent.status === "thinking" ? "#fbbf24" : "#22c55e"};
      `;
        row.appendChild(statusDot);
        const nameSpan = document.createElement("span");
        nameSpan.textContent = agent.name;
        nameSpan.style.flex = "1";
        row.appendChild(nameSpan);
        if (agent.isLastActive) {
          const activeTag = document.createElement("span");
          activeTag.style.cssText = `
          font-size: 9px;
          background: #6366f1;
          color: white;
          padding: 1px 4px;
          border-radius: 2px;
        `;
          activeTag.textContent = "active";
          row.appendChild(activeTag);
        }
        const option = createOption(row, () => {
          picker.remove();
          this.agentPickerEl = null;
          if (type === "selection") {
            this.sendSelectionToAgent(agent.id, agent.name);
          } else if (type === "recording") {
            this.sendRecordingToAgent(agent.id, agent.name);
          }
        });
        picker.appendChild(option);
      }
      if (agents.length > 0) {
        const separator = document.createElement("div");
        separator.style.cssText = "border-top: 1px solid #374151; margin: 4px 0;";
        picker.appendChild(separator);
      }
      const newAgentRow = document.createElement("div");
      newAgentRow.style.cssText = "display: flex; align-items: center; gap: 8px; width: 100%;";
      const plusIcon = document.createElement("span");
      plusIcon.textContent = "+";
      plusIcon.style.cssText = "width: 8px; text-align: center; color: #6366f1; font-weight: bold;";
      newAgentRow.appendChild(plusIcon);
      const newAgentText = document.createElement("span");
      newAgentText.textContent = "New agent";
      newAgentText.style.cssText = "flex: 1; color: #a5b4fc;";
      newAgentRow.appendChild(newAgentText);
      const newAgentOption = createOption(newAgentRow, async () => {
        picker.remove();
        this.agentPickerEl = null;
        const haltija = window.haltija;
        if (haltija?.openAgentTab) {
          newAgentText.textContent = "Creating...";
          const result = await haltija.openAgentTab();
          if (result?.shellId) {
            await new Promise((r) => setTimeout(r, 300));
            if (type === "selection") {
              this.sendSelectionToAgent(result.shellId, result.name || "agent");
            } else if (type === "recording") {
              this.sendRecordingToAgent(result.shellId, result.name || "agent");
            }
          } else {
            console.error(`${LOG_PREFIX} Failed to create agent tab`);
          }
        } else {
          const tooltip = document.createElement("div");
          tooltip.style.cssText = `
          position: fixed;
          background: #1f2937;
          color: #fbbf24;
          font-size: 11px;
          font-family: system-ui, -apple-system, sans-serif;
          padding: 8px 12px;
          border-radius: 4px;
          border: 1px solid #374151;
          z-index: 2147483647;
          box-shadow: 0 4px 12px rgba(0,0,0,0.3);
        `;
          tooltip.textContent = "Open an agent tab (>*) in the Haltija app first";
          tooltip.style.left = `${rect.left}px`;
          tooltip.style.top = `${rect.bottom + 4}px`;
          document.body.appendChild(tooltip);
          setTimeout(() => tooltip.remove(), 3000);
        }
      });
      picker.appendChild(newAgentOption);
      const closeHandler = (e) => {
        if (!picker.contains(e.target) && e.target !== anchor) {
          picker.remove();
          this.agentPickerEl = null;
          document.removeEventListener("click", closeHandler);
        }
      };
      setTimeout(() => document.addEventListener("click", closeHandler), 0);
      document.body.appendChild(picker);
      this.agentPickerEl = picker;
    }
    async sendSelectionToAgent(agentId, agentName) {
      if (!this.selectionResult) {
        console.warn(`${LOG_PREFIX} No selection to send`);
        return;
      }
      const serverUrl2 = this.serverUrl.replace("ws://", "http://").replace("wss://", "https://").replace("/ws/browser", "");
      const messageText = this.formatSelectionText();
      try {
        const response = await fetch(`${serverUrl2}/selection/send`, {
          method: "POST",
          headers: serverHeaders({ "Content-Type": "application/json" }),
          body: JSON.stringify({
            agentId,
            message: messageText,
            context: `selection from ${window.location.host}`
          })
        });
        const result = await response.json();
        if (result.sent) {
          this.clearSelection();
          console.log(`${LOG_PREFIX} Selection sent to ${agentName}`);
        }
      } catch (err) {
        console.error(`${LOG_PREFIX} Failed to send selection:`, err);
      }
    }
    async sendRecordingToAgent(agentId, agentName) {
      const description = this._pendingRecordingDescription || "";
      delete this._pendingRecordingDescription;
      await this.doSendRecordingToAgent(agentId, agentName, description);
    }
    setupDrag(handle) {
      let startX = 0, startY = 0, startLeft = 0, startBottom = 0;
      const onMouseMove = (e) => {
        const dx = e.clientX - startX;
        const dy = e.clientY - startY;
        this.style.left = `${startLeft + dx}px`;
        this.style.bottom = `${startBottom - dy}px`;
      };
      const onMouseUp = () => {
        document.removeEventListener("mousemove", onMouseMove);
        document.removeEventListener("mouseup", onMouseUp);
        if (!this.classList.contains("minimized")) {
          const rect = this.getBoundingClientRect();
          this.homeLeft = rect.left;
          this.homeBottom = window.innerHeight - rect.bottom;
        }
      };
      handle.addEventListener("mousedown", (e) => {
        const me = e;
        startX = me.clientX;
        startY = me.clientY;
        const rect = this.getBoundingClientRect();
        startLeft = rect.left;
        startBottom = window.innerHeight - rect.bottom;
        if (this.classList.contains("minimized")) {
          this.classList.remove("minimized");
        }
        document.addEventListener("mousemove", onMouseMove);
        document.addEventListener("mouseup", onMouseUp);
      });
    }
    setupKeyboardShortcut() {
      document.addEventListener("keydown", (e) => {
        if (e.altKey && e.key === "Tab") {
          e.preventDefault();
          this.toggleMinimize();
        }
      });
    }
    flash() {
      if (this.headless)
        return;
      const widget = this.shadowRoot?.querySelector(".widget");
      widget?.classList.add("flash");
      setTimeout(() => widget?.classList.remove("flash"), 500);
    }
    show() {
      if (this.headless)
        return;
      this.widgetHidden = false;
      this.classList.remove("widget-hidden");
      this.render();
      this.flash();
    }
    hide() {
      if (this.headless)
        return;
      this.widgetHidden = true;
      this.classList.add("widget-hidden");
    }
    toggleHidden() {
      if (this.headless)
        return;
      if (this.widgetHidden) {
        this.show();
      } else {
        this.hide();
      }
    }
    async toggleScreenCapture() {
      if (this.displayStream) {
        this.stopScreenCapture();
        return;
      }
      if (typeof navigator === "undefined" || !navigator.mediaDevices?.getDisplayMedia) {
        console.warn(`${LOG_PREFIX} Screen capture not supported in this browser.`);
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getDisplayMedia({
          video: { frameRate: { ideal: 5 } },
          audio: false,
          preferCurrentTab: true
        });
        this.displayStream = stream;
        this.displaySurface = stream.getVideoTracks()[0]?.getSettings()?.displaySurface ?? null;
        const video = document.createElement("video");
        video.srcObject = stream;
        video.muted = true;
        video.playsInline = true;
        await video.play().catch(() => {});
        this.displayVideo = video;
        stream.getVideoTracks()[0]?.addEventListener("ended", () => {
          this.stopScreenCapture();
        });
        const btn = this.shadowRoot?.querySelector('.btn[data-action="screen"]');
        btn?.classList.add("sharing");
      } catch (err) {
        console.log(`${LOG_PREFIX} Screen capture not started: ${err.message}`);
      }
    }
    stopScreenCapture() {
      if (this.displayStream) {
        for (const track of this.displayStream.getTracks()) {
          try {
            track.stop();
          } catch {}
        }
        this.displayStream = null;
      }
      this.displaySurface = null;
      if (this.displayVideo) {
        try {
          this.displayVideo.pause();
        } catch {}
        this.displayVideo.srcObject = null;
        this.displayVideo = null;
      }
      const btn = this.shadowRoot?.querySelector('.btn[data-action="screen"]');
      btn?.classList.remove("sharing");
    }
    toggleMinimize() {
      if (this.headless)
        return;
      const isMinimized = this.classList.contains("minimized");
      const rect = this.getBoundingClientRect();
      const currentLeft = rect.left;
      const currentBottom = window.innerHeight - rect.bottom;
      if (isMinimized) {
        this.style.left = `${currentLeft}px`;
        this.style.bottom = `${currentBottom}px`;
        this.classList.remove("minimized");
        this.offsetHeight;
        this.classList.add("animating-show");
        this.style.left = `${this.homeLeft}px`;
        this.style.bottom = `${this.homeBottom}px`;
        setTimeout(() => this.classList.remove("animating-show"), 350);
      } else {
        this.homeLeft = currentLeft;
        this.homeBottom = currentBottom;
        this.style.left = `${currentLeft}px`;
        this.style.bottom = `${currentBottom}px`;
        this.offsetHeight;
        this.classList.add("animating-hide");
        this.style.left = "16px";
        this.style.bottom = "0px";
        this.classList.add("minimized");
        setTimeout(() => this.classList.remove("animating-hide"), 350);
      }
    }
    togglePause() {
      if (this.state === "paused") {
        this.state = "connected";
        this.show();
      } else if (this.state === "connected") {
        this.state = "paused";
        hideHighlight();
        this.stopMutationWatch();
      }
      this.render();
    }
    get isDefunct() {
      return this.killed;
    }
    kill() {
      this.killed = true;
      hideHighlight();
      this.restoreConsole();
      this.clearEventWatchers();
      this.stopMutationWatch();
      this.stopTestRecording();
      this.disconnect();
      this.remove();
    }
    testRecordingHandler = null;
    toggleTestRecording() {
      if (this.testRecording) {
        this.stopTestRecording();
      } else {
        this.startTestRecording();
      }
      this.render();
    }
    startTestRecording() {
      this.testRecording = {
        steps: [],
        startUrl: location.href,
        startTime: Date.now()
      };
      this.testRecordingHandler = (e) => {
        if (!this.testRecording)
          return;
        const target = e.target;
        if (!target || target.closest(TAG_NAME))
          return;
        const step = this.eventToTestStep(e);
        if (step) {
          this.testRecording.steps.push(step);
          this.render();
          this.send("test-recording", "step", {
            index: this.testRecording.steps.length - 1,
            step
          });
        }
      };
      document.addEventListener("click", this.testRecordingHandler, true);
      document.addEventListener("input", this.testRecordingHandler, true);
      document.addEventListener("change", this.testRecordingHandler, true);
      document.addEventListener("submit", this.testRecordingHandler, true);
      this.send("test-recording", "started", { url: location.href });
    }
    stopTestRecording() {
      if (this.testRecordingHandler) {
        document.removeEventListener("click", this.testRecordingHandler, true);
        document.removeEventListener("input", this.testRecordingHandler, true);
        document.removeEventListener("change", this.testRecordingHandler, true);
        document.removeEventListener("submit", this.testRecordingHandler, true);
        this.testRecordingHandler = null;
      }
      if (this.testRecording) {
        this.send("test-recording", "stopped", {
          stepCount: this.testRecording.steps.length
        });
      }
    }
    getBestSelector(el) {
      const tag = el.tagName.toLowerCase();
      const htmlEl = el;
      const testId = el.getAttribute("data-testid") || el.getAttribute("data-test-id");
      if (testId) {
        return `[data-testid="${testId}"]`;
      }
      if (el.id && !isUnstableId(el.id)) {
        return `#${el.id}`;
      }
      const ariaLabel = el.getAttribute("aria-label");
      if (ariaLabel) {
        return `${tag}[aria-label="${ariaLabel.slice(0, 40)}"]`;
      }
      const title = el.getAttribute("title");
      if (title) {
        return `${tag}[title="${title.slice(0, 40)}"]`;
      }
      if (el.matches("input, select, textarea")) {
        const input = el;
        const labelFor = input.id && document.querySelector(`label[for="${input.id}"]`);
        if (labelFor) {
          const labelText = labelFor.innerText?.trim().slice(0, 30);
          if (labelText) {
            return `${tag} labeled "${labelText}"`;
          }
        }
        const parentLabel = el.closest("label");
        if (parentLabel) {
          const labelText = parentLabel.innerText?.trim().slice(0, 30);
          if (labelText) {
            return `${tag} labeled "${labelText}"`;
          }
        }
        const labelledBy = el.getAttribute("aria-labelledby");
        if (labelledBy) {
          const labelEl = document.getElementById(labelledBy);
          if (labelEl) {
            return `${tag} labeled "${labelEl.innerText?.trim().slice(0, 30)}"`;
          }
        }
        if (input.placeholder) {
          return `${tag}[placeholder="${input.placeholder.slice(0, 30)}"]`;
        }
      }
      const name = el.getAttribute("name");
      if (name && !isUnstableId(name) && el.matches("input, select, textarea, button")) {
        return `${tag}[name="${name}"]`;
      }
      const role = el.getAttribute("role");
      if (role) {
        const accName = ariaLabel || htmlEl.innerText?.trim().slice(0, 30);
        if (accName) {
          return `${role} "${accName}"`;
        }
        return `[role="${role}"]`;
      }
      if (el.matches("main, nav, header, footer, aside, article, section")) {
        const heading = el.querySelector("h1, h2, h3, h4");
        if (heading) {
          const headingText = heading.innerText?.trim().slice(0, 30);
          if (headingText) {
            return `${tag} "${headingText}"`;
          }
        }
        return tag;
      }
      if (tag === "button" || tag === "a") {
        const text = htmlEl.innerText?.trim();
        if (text && text.length < 50 && !text.includes(`
`)) {
          return `${tag} "${text.slice(0, 30)}"`;
        }
        if (tag === "a") {
          const href = el.getAttribute("href");
          if (href && !href.startsWith("javascript:")) {
            return `link to "${href.slice(0, 40)}"`;
          }
        }
      }
      if (tag === "img") {
        const alt = el.getAttribute("alt");
        if (alt) {
          return `img "${alt.slice(0, 40)}"`;
        }
      }
      const classList = Array.from(el.classList).filter((c) => !c.match(/^(p|m|w|h|text|bg|flex|grid|hidden|block|inline|absolute|relative|overflow|cursor|transition|transform|opacity|z-)-/) && !c.match(/^-?xin-/) && !c.match(/^(ng-|ember-|react-|vue-)/) && c.length > 2);
      if (classList.length > 0) {
        const selector = `${tag}.${classList.slice(0, 2).join(".")}`;
        if (document.querySelectorAll(selector).length === 1) {
          return selector;
        }
      }
      const landmark = el.closest("main, nav, header, footer, aside, article, section, form");
      if (landmark && landmark !== el) {
        const landmarkDesc = this.getBestSelector(landmark);
        const siblings = Array.from(landmark.querySelectorAll(tag));
        const index = siblings.indexOf(el);
        if (siblings.length === 1) {
          return `${tag} in ${landmarkDesc}`;
        } else if (index >= 0) {
          return `${tag}[${index + 1}] in ${landmarkDesc}`;
        }
      }
      return getSelector(el);
    }
    eventToTestStep(e) {
      const target = e.target;
      const selector = this.getBestSelector(target);
      if (e.type === "click") {
        if (["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) {
          return null;
        }
        return {
          action: "click",
          selector,
          description: this.describeElement(target)
        };
      }
      if (e.type === "input" || e.type === "change") {
        const inputEl = target;
        if (this.testRecording && this.testRecording.steps.length > 0) {
          const lastStep = this.testRecording.steps[this.testRecording.steps.length - 1];
          if (lastStep.action === "type" && lastStep.selector === selector) {
            lastStep.text = inputEl.value;
            return null;
          }
        }
        return {
          action: "type",
          selector,
          text: inputEl.value,
          description: this.describeElement(target)
        };
      }
      if (e.type === "submit") {
        const form = target;
        const submitBtn = form.querySelector('button[type="submit"], input[type="submit"], button:not([type])');
        if (submitBtn) {
          return {
            action: "click",
            selector: this.getBestSelector(submitBtn),
            description: "Submit form"
          };
        }
      }
      return null;
    }
    describeElement(el) {
      const tag = el.tagName.toLowerCase();
      const htmlEl = el;
      if (tag === "button" || tag === "a") {
        const text = htmlEl.innerText?.trim().slice(0, 30);
        if (text)
          return `Click "${text}"`;
      }
      if (tag === "input" || tag === "textarea" || tag === "select") {
        const inputEl = el;
        const labelFor = inputEl.id && document.querySelector(`label[for="${inputEl.id}"]`);
        if (labelFor) {
          return `Enter ${labelFor.innerText?.trim()}`;
        }
        if (inputEl.placeholder) {
          return `Enter ${inputEl.placeholder}`;
        }
        if (inputEl.name) {
          return `Enter ${inputEl.name.replace(/[_-]/g, " ")}`;
        }
        if (inputEl.type) {
          return `Enter ${inputEl.type}`;
        }
      }
      return `Interact with ${tag}`;
    }
    addTestAssertion() {
      if (!this.testRecording)
        return;
      this._inHaltijaUI = true;
      try {
        this._addTestAssertionImpl();
      } finally {
        this._inHaltijaUI = false;
      }
    }
    _addTestAssertionImpl() {
      if (!this.testRecording)
        return;
      const type = prompt(`What to check?

` + `1. Element exists (selector)
` + `2. Text content (selector, text)
` + `3. Input value (selector, value)
` + `4. URL contains (pattern)
` + `5. Element visible (selector)

` + "Enter number (1-5):");
      if (!type)
        return;
      let assertion = null;
      let description = "";
      switch (type.trim()) {
        case "1": {
          const selector = prompt("Enter CSS selector:");
          if (selector) {
            assertion = { type: "exists", selector };
            description = `Verify ${selector} exists`;
          }
          break;
        }
        case "2": {
          const selector = prompt("Enter CSS selector:");
          const text = prompt("Enter expected text (or part of it):");
          if (selector && text) {
            assertion = { type: "text", selector, text, contains: true };
            description = `Verify ${selector} contains "${text}"`;
          }
          break;
        }
        case "3": {
          const selector = prompt("Enter CSS selector for input:");
          const value = prompt("Enter expected value:");
          if (selector && value) {
            assertion = { type: "value", selector, value };
            description = `Verify ${selector} has value "${value}"`;
          }
          break;
        }
        case "4": {
          const pattern = prompt("Enter URL pattern to match:");
          if (pattern) {
            assertion = { type: "url", pattern };
            description = `Verify URL contains "${pattern}"`;
          }
          break;
        }
        case "5": {
          const selector = prompt("Enter CSS selector:");
          if (selector) {
            assertion = { type: "visible", selector };
            description = `Verify ${selector} is visible`;
          }
          break;
        }
      }
      if (assertion) {
        const step = {
          action: "assert",
          assertion,
          description
        };
        this.testRecording.steps.push(step);
        this.render();
        this.send("test-recording", "assertion", {
          index: this.testRecording.steps.length - 1,
          step
        });
      }
    }
    saveTest() {
      this._inHaltijaUI = true;
      try {
        this._saveTestImpl();
      } finally {
        this._inHaltijaUI = false;
      }
    }
    _saveTestImpl() {
      if (!this.testRecording || this.testRecording.steps.length === 0) {
        alert("No steps recorded!");
        return;
      }
      const name = prompt("Test name:", "Recorded test");
      if (!name)
        return;
      const description = prompt("Test description (optional):");
      const test = {
        version: 1,
        name,
        description: description || undefined,
        url: this.testRecording.startUrl,
        createdAt: this.testRecording.startTime,
        createdBy: "human",
        steps: this.testRecording.steps
      };
      const json = JSON.stringify(test, null, 2);
      const blob = new Blob([json], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${name.toLowerCase().replace(/\s+/g, "-")}.test.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      this.send("test-recording", "saved", { test });
      this.testRecording = null;
      this.render();
      alert(`Test saved: ${a.download}`);
    }
    startSemanticEvents() {
      if (this.semanticEventsEnabled)
        return;
      this.semanticEventsEnabled = true;
      this.semanticHandlers.click = (e) => {
        this.countRawEvent("click");
        const target = e.target;
        if (!target || this.contains(target))
          return;
        const inputType = target.type;
        if (target.tagName === "INPUT" && (inputType === "checkbox" || inputType === "radio")) {
          return;
        }
        this.emitSemanticEvent({
          type: "interaction:click",
          timestamp: Date.now(),
          category: "interaction",
          target: this.getTargetInfo(target),
          payload: {
            text: target.innerText?.slice(0, 100),
            href: target.href,
            disabled: target.disabled,
            position: { x: e.clientX, y: e.clientY }
          }
        });
      };
      this.semanticHandlers.input = (e) => {
        this.countRawEvent("input");
        const target = e.target;
        if (!target || this.contains(target))
          return;
        if (target.tagName === "INPUT") {
          const inputType = target.type;
          if ([
            "checkbox",
            "radio",
            "range",
            "color",
            "date",
            "time",
            "datetime-local",
            "month",
            "week",
            "file"
          ].includes(inputType)) {
            return;
          }
        }
        const isContentEditable = target.isContentEditable;
        const isFormField = "value" in target;
        if (!isContentEditable && !isFormField)
          return;
        const currentValue = isContentEditable ? target.innerText || "" : target.value;
        if (this.typingState.field === target) {
          if (this.typingState.timeout)
            clearTimeout(this.typingState.timeout);
        } else {
          this.flushTyping();
          this.typingState.field = target;
          this.typingState.startTime = Date.now();
          this.typingState.text = "";
        }
        this.typingState.text = currentValue;
        this.typingState.timeout = setTimeout(() => this.flushTyping(), this.TYPING_DEBOUNCE);
      };
      this.semanticHandlers.keydown = (e) => {
        this.countRawEvent("keydown");
        const target = e.target;
        if (!target || this.contains(target))
          return;
        if (e.key === "Enter" && !e.isComposing) {
          const isContentEditable = target.isContentEditable;
          const isTextarea = target.tagName === "TEXTAREA";
          if (isContentEditable || isTextarea) {
            this.emitSemanticEvent({
              type: "input:newline",
              timestamp: Date.now(),
              category: "input",
              target: this.getTargetInfo(target),
              payload: {
                field: this.getBestSelector(target),
                shiftKey: e.shiftKey
              }
            });
          }
        }
        if (e.key === "Escape") {
          this.emitSemanticEvent({
            type: "input:escape",
            timestamp: Date.now(),
            category: "input",
            target: this.getTargetInfo(target),
            payload: {}
          });
        }
      };
      this.semanticHandlers.change = (e) => {
        this.countRawEvent("change");
        const target = e.target;
        if (!target || this.contains(target))
          return;
        const tagName = target.tagName.toLowerCase();
        const inputType = target.type || "";
        if (tagName === "input" && [
          "text",
          "password",
          "email",
          "search",
          "tel",
          "url",
          "number"
        ].includes(inputType)) {
          return;
        }
        if (tagName === "select") {
          const select = target;
          const selectedOptions = Array.from(select.selectedOptions).map((o) => o.value);
          const value = select.multiple ? selectedOptions.join(", ") : select.value;
          this.emitSemanticEvent({
            type: "input:changed",
            timestamp: Date.now(),
            category: "input",
            target: this.getTargetInfo(target),
            payload: {
              text: value,
              value,
              field: this.getBestSelector(target),
              fieldType: select.multiple ? "select-multiple" : "select-one",
              selectedOptions
            }
          });
          return;
        }
        if (tagName === "input") {
          const input = target;
          let value = input.value;
          let eventType = "input:changed";
          if (inputType === "checkbox" || inputType === "radio") {
            eventType = "input:checked";
            value = input.checked ? input.value || "on" : "";
          }
          if (inputType === "file" && input.files) {
            value = Array.from(input.files).map((f) => f.name).join(", ");
          }
          this.emitSemanticEvent({
            type: eventType,
            timestamp: Date.now(),
            category: "input",
            target: this.getTargetInfo(target),
            payload: {
              text: value,
              value,
              field: this.getBestSelector(target),
              fieldType: inputType,
              checked: input.checked
            }
          });
        }
      };
      this.semanticHandlers.scroll = () => {
        this.countRawEvent("scroll");
        const now = Date.now();
        if (this.scrollState.timeout) {
          clearTimeout(this.scrollState.timeout);
        } else {
          this.scrollState.startY = window.scrollY;
          this.scrollState.startTime = now;
        }
        this.scrollState.timeout = setTimeout(() => this.flushScroll(), this.SCROLL_DEBOUNCE);
      };
      this.semanticHandlers.mouseover = (e) => {
        this.countRawEvent("mouseover");
        const target = e.target;
        if (!target || this.contains(target))
          return;
        if (this.hoverState.element === target)
          return;
        this.flushHover();
        this.hoverState.element = target;
        this.hoverState.enterTime = Date.now();
        this.emitSemanticEvent({
          type: "hover:enter",
          timestamp: Date.now(),
          category: "hover",
          target: this.getTargetInfo(target),
          payload: {
            from: e.relatedTarget ? this.getBestSelector(e.relatedTarget) : undefined
          }
        });
        this.hoverState.timeout = setTimeout(() => {
          if (this.hoverState.element === target) {
            const isInteractive = target.matches('a, button, input, select, textarea, [role="button"], [tabindex]');
            this.emitSemanticEvent({
              type: "hover:dwell",
              timestamp: Date.now(),
              category: "hover",
              target: this.getTargetInfo(target),
              payload: {
                duration: Date.now() - this.hoverState.enterTime,
                element: this.getBestSelector(target),
                interactive: isInteractive
              }
            });
          }
        }, this.DWELL_THRESHOLD);
      };
      this.semanticHandlers.mouseout = (e) => {
        const target = e.target;
        if (!target || this.hoverState.element !== target)
          return;
        this.flushHover();
      };
      this.semanticHandlers.focus = (e) => {
        this.countRawEvent("focus");
        const target = e.target;
        if (!target || this.contains(target))
          return;
        this.emitSemanticEvent({
          type: "focus:in",
          timestamp: Date.now(),
          category: "focus",
          target: this.getTargetInfo(target),
          payload: {
            fieldType: target.type,
            hasValue: !!target.value,
            required: target.required
          }
        });
      };
      this.semanticHandlers.blur = (e) => {
        this.countRawEvent("blur");
        const target = e.target;
        if (!target || this.contains(target))
          return;
        this.emitSemanticEvent({
          type: "focus:out",
          timestamp: Date.now(),
          category: "focus",
          target: this.getTargetInfo(target),
          payload: {
            fieldType: target.type,
            hasValue: !!target.value,
            required: target.required
          }
        });
      };
      this.semanticHandlers.submit = (e) => {
        this.countRawEvent("submit");
        const form = e.target;
        if (!form || this.contains(form))
          return;
        this.emitSemanticEvent({
          type: "form:submit",
          timestamp: Date.now(),
          category: "interaction",
          target: this.getTargetInfo(form),
          payload: {
            formId: form.id,
            formName: form.name,
            formAction: form.action,
            fieldCount: form.elements.length,
            method: form.method
          }
        });
      };
      this.semanticHandlers.reset = (e) => {
        this.countRawEvent("reset");
        const form = e.target;
        if (!form || this.contains(form))
          return;
        this.emitSemanticEvent({
          type: "form:reset",
          timestamp: Date.now(),
          category: "interaction",
          target: this.getTargetInfo(form),
          payload: {
            formId: form.id,
            formName: form.name
          }
        });
      };
      this.semanticHandlers.invalid = (e) => {
        this.countRawEvent("invalid");
        const target = e.target;
        if (!target || this.contains(target))
          return;
        this.emitSemanticEvent({
          type: "form:invalid",
          timestamp: Date.now(),
          category: "input",
          target: this.getTargetInfo(target),
          payload: {
            field: this.getBestSelector(target),
            fieldName: target.name,
            fieldType: target.type,
            validationMessage: target.validationMessage,
            validity: {
              valueMissing: target.validity.valueMissing,
              typeMismatch: target.validity.typeMismatch,
              patternMismatch: target.validity.patternMismatch,
              tooShort: target.validity.tooShort,
              tooLong: target.validity.tooLong,
              rangeUnderflow: target.validity.rangeUnderflow,
              rangeOverflow: target.validity.rangeOverflow,
              stepMismatch: target.validity.stepMismatch
            }
          }
        });
      };
      this.semanticHandlers.popstate = () => {
        this.countRawEvent("popstate");
        this.emitSemanticEvent({
          type: "navigation:navigate",
          timestamp: Date.now(),
          category: "navigation",
          payload: {
            from: document.referrer,
            to: location.href,
            trigger: "popstate"
          }
        });
      };
      let dragState = null;
      this.semanticHandlers.mousedown = (e) => {
        this.countRawEvent("mousedown");
        const target = e.target;
        if (!target || this.contains(target))
          return;
        dragState = {
          target,
          startX: e.clientX,
          startY: e.clientY,
          startTime: Date.now()
        };
      };
      this.semanticHandlers.mouseup = (e) => {
        this.countRawEvent("mouseup");
        if (!dragState)
          return;
        const dx = e.clientX - dragState.startX;
        const dy = e.clientY - dragState.startY;
        const distance = Math.sqrt(dx * dx + dy * dy);
        const duration = Date.now() - dragState.startTime;
        const isSignificantMove = distance > 10;
        const isDeliberateHold = duration > 200;
        if (isSignificantMove || isDeliberateHold) {
          this.emitSemanticEvent({
            type: "interaction:drag",
            timestamp: Date.now(),
            category: "interaction",
            target: this.getTargetInfo(dragState.target),
            payload: {
              startX: dragState.startX,
              startY: dragState.startY,
              endX: e.clientX,
              endY: e.clientY,
              distance: Math.round(distance),
              duration,
              direction: Math.abs(dx) > Math.abs(dy) ? dx > 0 ? "right" : "left" : dy > 0 ? "down" : "up"
            }
          });
        }
        dragState = null;
      };
      this.semanticHandlers.cut = (e) => {
        this.countRawEvent("cut");
        const target = e.target;
        if (!target || this.contains(target))
          return;
        const selection = document.getSelection();
        const text = selection?.toString() || "";
        this.emitSemanticEvent({
          type: "interaction:cut",
          timestamp: Date.now(),
          category: "interaction",
          target: this.getTargetInfo(target),
          payload: {
            text: text.slice(0, 200),
            length: text.length
          }
        });
      };
      this.semanticHandlers.copy = (e) => {
        this.countRawEvent("copy");
        const target = e.target;
        if (!target || this.contains(target))
          return;
        const selection = document.getSelection();
        const text = selection?.toString() || "";
        this.emitSemanticEvent({
          type: "interaction:copy",
          timestamp: Date.now(),
          category: "interaction",
          target: this.getTargetInfo(target),
          payload: {
            text: text.slice(0, 200),
            length: text.length
          }
        });
      };
      this.semanticHandlers.paste = (e) => {
        this.countRawEvent("paste");
        const target = e.target;
        if (!target || this.contains(target))
          return;
        const text = e.clipboardData?.getData("text") || "";
        this.emitSemanticEvent({
          type: "interaction:paste",
          timestamp: Date.now(),
          category: "interaction",
          target: this.getTargetInfo(target),
          payload: {
            text: text.slice(0, 200),
            length: text.length
          }
        });
      };
      let selectionTimeout = null;
      this.semanticHandlers.selectionchange = () => {
        this.countRawEvent("selectionchange");
        if (selectionTimeout)
          clearTimeout(selectionTimeout);
        selectionTimeout = setTimeout(() => {
          const selection = document.getSelection();
          if (!selection || selection.isCollapsed)
            return;
          const text = selection.toString().trim();
          if (!text || text.length < 2)
            return;
          const anchorNode = selection.anchorNode;
          const element = anchorNode?.nodeType === Node.TEXT_NODE ? anchorNode.parentElement : anchorNode;
          if (!element || this.contains(element))
            return;
          this.emitSemanticEvent({
            type: "interaction:select",
            timestamp: Date.now(),
            category: "interaction",
            target: this.getTargetInfo(element),
            payload: {
              text: text.slice(0, 200),
              length: text.length,
              selector: this.getBestSelector(element)
            }
          });
        }, 300);
      };
      document.addEventListener("click", this.semanticHandlers.click, true);
      document.addEventListener("input", this.semanticHandlers.input, true);
      document.addEventListener("change", this.semanticHandlers.change, true);
      document.addEventListener("keydown", this.semanticHandlers.keydown, true);
      document.addEventListener("cut", this.semanticHandlers.cut, true);
      document.addEventListener("copy", this.semanticHandlers.copy, true);
      document.addEventListener("paste", this.semanticHandlers.paste, true);
      document.addEventListener("selectionchange", this.semanticHandlers.selectionchange);
      window.addEventListener("scroll", this.semanticHandlers.scroll, {
        passive: true
      });
      document.addEventListener("mouseover", this.semanticHandlers.mouseover, true);
      document.addEventListener("mouseout", this.semanticHandlers.mouseout, true);
      document.addEventListener("focusin", this.semanticHandlers.focus, true);
      document.addEventListener("focusout", this.semanticHandlers.blur, true);
      document.addEventListener("submit", this.semanticHandlers.submit, true);
      document.addEventListener("reset", this.semanticHandlers.reset, true);
      document.addEventListener("invalid", this.semanticHandlers.invalid, true);
      window.addEventListener("popstate", this.semanticHandlers.popstate);
      document.addEventListener("mousedown", this.semanticHandlers.mousedown, true);
      document.addEventListener("mouseup", this.semanticHandlers.mouseup, true);
      this.emitSemanticEvent({
        type: "navigation:navigate",
        timestamp: Date.now(),
        category: "navigation",
        payload: {
          from: document.referrer,
          to: location.href,
          trigger: "initial"
        }
      });
      const originalFetch = window.fetch;
      const self = this;
      window.fetch = async function(input, init) {
        const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
        const method = init?.method || "GET";
        const startTime = Date.now();
        try {
          const response = await originalFetch.call(window, input, init);
          if (!response.ok) {
            self.emitSemanticEvent({
              type: "network:error",
              timestamp: Date.now(),
              category: "console",
              payload: {
                url,
                method,
                status: response.status,
                statusText: response.statusText,
                duration: Date.now() - startTime
              }
            });
          }
          return response;
        } catch (error) {
          self.emitSemanticEvent({
            type: "network:error",
            timestamp: Date.now(),
            category: "console",
            payload: {
              url,
              method,
              status: 0,
              statusText: error instanceof Error ? error.message : "Network error",
              duration: Date.now() - startTime
            }
          });
          throw error;
        }
      };
      this.semanticHandlers.originalFetch = originalFetch;
    }
    stopSemanticEvents() {
      if (!this.semanticEventsEnabled)
        return;
      this.semanticEventsEnabled = false;
      this.flushTyping();
      this.flushScroll();
      this.flushHover();
      if (this.semanticHandlers.click) {
        document.removeEventListener("click", this.semanticHandlers.click, true);
      }
      if (this.semanticHandlers.input) {
        document.removeEventListener("input", this.semanticHandlers.input, true);
      }
      if (this.semanticHandlers.change) {
        document.removeEventListener("change", this.semanticHandlers.change, true);
      }
      if (this.semanticHandlers.keydown) {
        document.removeEventListener("keydown", this.semanticHandlers.keydown, true);
      }
      if (this.semanticHandlers.cut) {
        document.removeEventListener("cut", this.semanticHandlers.cut, true);
      }
      if (this.semanticHandlers.copy) {
        document.removeEventListener("copy", this.semanticHandlers.copy, true);
      }
      if (this.semanticHandlers.paste) {
        document.removeEventListener("paste", this.semanticHandlers.paste, true);
      }
      if (this.semanticHandlers.selectionchange) {
        document.removeEventListener("selectionchange", this.semanticHandlers.selectionchange);
      }
      if (this.semanticHandlers.scroll) {
        window.removeEventListener("scroll", this.semanticHandlers.scroll);
      }
      if (this.semanticHandlers.mouseover) {
        document.removeEventListener("mouseover", this.semanticHandlers.mouseover, true);
      }
      if (this.semanticHandlers.mouseout) {
        document.removeEventListener("mouseout", this.semanticHandlers.mouseout, true);
      }
      if (this.semanticHandlers.focus) {
        document.removeEventListener("focusin", this.semanticHandlers.focus, true);
      }
      if (this.semanticHandlers.blur) {
        document.removeEventListener("focusout", this.semanticHandlers.blur, true);
      }
      if (this.semanticHandlers.submit) {
        document.removeEventListener("submit", this.semanticHandlers.submit, true);
      }
      if (this.semanticHandlers.reset) {
        document.removeEventListener("reset", this.semanticHandlers.reset, true);
      }
      if (this.semanticHandlers.invalid) {
        document.removeEventListener("invalid", this.semanticHandlers.invalid, true);
      }
      if (this.semanticHandlers.popstate) {
        window.removeEventListener("popstate", this.semanticHandlers.popstate);
      }
      if (this.semanticHandlers.mousedown) {
        document.removeEventListener("mousedown", this.semanticHandlers.mousedown, true);
      }
      if (this.semanticHandlers.mouseup) {
        document.removeEventListener("mouseup", this.semanticHandlers.mouseup, true);
      }
      if (this.semanticHandlers.originalFetch) {
        window.fetch = this.semanticHandlers.originalFetch;
      }
      this.semanticHandlers = {};
    }
    flushTyping() {
      if (this.typingState.field) {
        const field = this.typingState.field;
        const isContentEditable = field.isContentEditable;
        if (field.tagName === "INPUT") {
          const inputType = field.type;
          if ([
            "checkbox",
            "radio",
            "range",
            "color",
            "date",
            "time",
            "datetime-local",
            "month",
            "week",
            "file"
          ].includes(inputType)) {
            if (this.typingState.timeout)
              clearTimeout(this.typingState.timeout);
            this.typingState = {
              field: null,
              startTime: 0,
              text: "",
              timeout: null
            };
            return;
          }
        }
        const finalValue = isContentEditable ? field.innerText || "" : field.value;
        const fieldType = isContentEditable ? "contenteditable" : field.type || field.tagName.toLowerCase();
        if (this.typingState.text || finalValue === "") {
          this.emitSemanticEvent({
            type: finalValue === "" ? "input:cleared" : "input:typed",
            timestamp: Date.now(),
            category: "input",
            target: this.getTargetInfo(field),
            payload: {
              text: finalValue,
              field: this.getBestSelector(field),
              fieldType,
              duration: Date.now() - this.typingState.startTime,
              finalValue
            }
          });
        }
      }
      if (this.typingState.timeout)
        clearTimeout(this.typingState.timeout);
      this.typingState = { field: null, startTime: 0, text: "", timeout: null };
    }
    flushScroll() {
      if (this.scrollState.timeout) {
        const distance = Math.abs(window.scrollY - this.scrollState.startY);
        if (distance > 50) {
          const viewportMid = window.innerHeight / 2;
          const elemAtMid = document.elementFromPoint(window.innerWidth / 2, viewportMid);
          let toSelector = "unknown";
          if (window.scrollY < 100) {
            toSelector = "top";
          } else if (window.scrollY + window.innerHeight >= document.body.scrollHeight - 100) {
            toSelector = "bottom";
          } else if (elemAtMid) {
            toSelector = this.getBestSelector(elemAtMid);
          }
          this.emitSemanticEvent({
            type: "scroll:stop",
            timestamp: Date.now(),
            category: "scroll",
            payload: {
              to: toSelector,
              direction: window.scrollY > this.scrollState.startY ? "down" : "up",
              distance,
              duration: Date.now() - this.scrollState.startTime
            }
          });
        }
        clearTimeout(this.scrollState.timeout);
      }
      this.scrollState = { startY: 0, startTime: 0, timeout: null };
    }
    flushHover() {
      if (this.hoverState.element) {
        const dwellTime = Date.now() - this.hoverState.enterTime;
        this.emitSemanticEvent({
          type: "hover:leave",
          timestamp: Date.now(),
          category: "hover",
          target: this.getTargetInfo(this.hoverState.element),
          payload: {
            to: undefined,
            dwellTime
          }
        });
      }
      if (this.hoverState.timeout)
        clearTimeout(this.hoverState.timeout);
      this.hoverState = { element: null, enterTime: 0, timeout: null };
    }
    getTargetInfo(el) {
      const dualSelector = getStableSelectorWithFallback(el);
      return {
        selector: dualSelector.primary,
        tag: el.tagName.toLowerCase(),
        id: el.id || undefined,
        text: el.innerText?.slice(0, 50),
        role: el.getAttribute("role") || undefined,
        label: el.getAttribute("aria-label") || el.labels?.[0]?.innerText,
        fallbackSelector: dualSelector.fallback,
        selectorConfidence: dualSelector.confidence,
        selectorFragile: dualSelector.isFragile || undefined
      };
    }
    countRawEvent(eventType) {
      this.rawEventCounts[eventType] = (this.rawEventCounts[eventType] || 0) + 1;
      stats.rawEventsReceived++;
    }
    emitSemanticEvent(event) {
      this.semanticEventCounts[event.category]++;
      stats.semanticEventsEmitted++;
      stats.eventsByCategory[event.category] = (stats.eventsByCategory[event.category] || 0) + 1;
      if (this.semanticSubscription) {
        const categories = this.semanticSubscription.categories || (this.semanticSubscription.preset ? this.SEMANTIC_PRESETS[this.semanticSubscription.preset] : null);
        if (categories && !categories.includes(event.category)) {
          return;
        }
      }
      this.semanticEventBuffer.push(event);
      if (this.semanticEventBuffer.length > this.SEMANTIC_BUFFER_MAX) {
        this.semanticEventBuffer.shift();
      }
      if (this.serverManagedRecording && this.ws && this.windowId) {
        this.ws.send(JSON.stringify({
          id: uid(),
          channel: "recording",
          action: "event",
          payload: {
            windowId: this.windowId,
            event
          },
          timestamp: Date.now(),
          source: "browser"
        }));
      }
      if (this.logPanelOpen) {
        this.updateLogPanel();
      }
      this.send("semantic", event.type, event);
    }
    getSemanticBuffer(since) {
      if (since) {
        return this.semanticEventBuffer.filter((e) => e.timestamp > since);
      }
      return [...this.semanticEventBuffer];
    }
    connect() {
      if (this.ws)
        return;
      if (this.killed)
        return;
      this.state = "connecting";
      this.render();
      try {
        this.ws = new WebSocket(this.serverUrl);
        this.ws.onopen = () => {
          this.state = "connected";
          this.show();
          const windowType = window.opener ? "popup" : window.parent !== window ? "iframe" : "tab";
          this.isActive = typeof document === "undefined" || document.visibilityState !== "hidden";
          this.send("system", "connected", {
            windowId: this.windowId,
            browserId: this.browserId,
            version: VERSION2,
            serverSessionId: SERVER_SESSION_ID,
            url: location.href,
            title: document.title,
            active: this.isActive,
            windowType
          });
          this.setupNavigationWatcher();
        };
        this.ws.onmessage = (e) => {
          if (this.state === "paused")
            return;
          try {
            const msg2 = JSON.parse(e.data);
            this.handleMessage(msg2);
          } catch {}
        };
        this.ws.onclose = () => {
          this.ws = null;
          this.state = "disconnected";
          this.render();
          if (!this.killed) {
            setTimeout(() => this.connect(), 3000);
          }
        };
        this.ws.onerror = () => {
          this.ws?.close();
        };
      } catch (err) {
        this.state = "disconnected";
        this.render();
      }
    }
    disconnect() {
      if (this.ws) {
        this.ws.close();
        this.ws = null;
      }
      this.state = "disconnected";
      this.pending.forEach((p) => p.reject(new Error("Disconnected")));
      this.pending.clear();
      this.cleanupNavigationWatcher();
    }
    lastReportedUrl = "";
    lastReportedTitle = "";
    navigationWatcherInterval = null;
    setupNavigationWatcher() {
      this.lastReportedUrl = location.href;
      this.lastReportedTitle = document.title;
      this.navigationWatcherInterval = setInterval(() => {
        const currentUrl = location.href;
        const currentTitle = document.title;
        if (currentUrl !== this.lastReportedUrl || currentTitle !== this.lastReportedTitle) {
          this.lastReportedUrl = currentUrl;
          this.lastReportedTitle = currentTitle;
          this.send("system", "window-updated", {
            windowId: this.windowId,
            url: currentUrl,
            title: currentTitle
          });
        }
      }, 500);
    }
    cleanupNavigationWatcher() {
      if (this.navigationWatcherInterval) {
        clearInterval(this.navigationWatcherInterval);
        this.navigationWatcherInterval = null;
      }
    }
    activate() {
      this.isActive = true;
      this.send("system", "window-state", {
        windowId: this.windowId,
        active: true
      });
      this.render();
    }
    deactivate() {
      this.isActive = false;
      this.send("system", "window-state", {
        windowId: this.windowId,
        active: false
      });
      this.render();
    }
    lastPaintAt = Date.now();
    paintTimer = null;
    paintAgeOnArrival = new Map;
    startPaintHeartbeat() {
      if (typeof requestAnimationFrame !== "function" || typeof setTimeout !== "function")
        return;
      const tick = () => {
        requestAnimationFrame(() => {
          this.lastPaintAt = Date.now();
        });
        this.paintTimer = setTimeout(tick, 1000);
      };
      tick();
    }
    stopPaintHeartbeat() {
      if (this.paintTimer !== null) {
        clearTimeout(this.paintTimer);
        this.paintTimer = null;
      }
    }
    paintAgeMs() {
      return Date.now() - this.lastPaintAt;
    }
    send(channel, action2, payload2, id) {
      if (!this.ws || this.ws.readyState !== WebSocket.OPEN)
        return;
      const msg2 = {
        id: id || uid(),
        channel,
        action: action2,
        payload: payload2,
        timestamp: Date.now(),
        source: "browser"
      };
      this.ws.send(JSON.stringify(msg2));
    }
    respond(requestId, success, data, error) {
      const arrivalPaintAge = this.paintAgeOnArrival.get(requestId);
      this.paintAgeOnArrival.delete(requestId);
      const local = this.localPending.get(requestId);
      if (local) {
        this.localPending.delete(requestId);
        if (success) {
          local.resolve(data);
        } else {
          local.reject(new Error(error || "Unknown error"));
        }
        return;
      }
      const response = {
        id: requestId,
        success,
        data,
        error,
        timestamp: Date.now(),
        paintAgeMs: arrivalPaintAge ?? this.paintAgeMs()
      };
      this.ws?.send(JSON.stringify(response));
    }
    dispatchLocal(channel, action2, payload2 = {}) {
      return new Promise((resolve, reject) => {
        const id = `local-${uid()}`;
        this.localPending.set(id, { resolve, reject });
        this.handleMessage({
          id,
          channel,
          action: action2,
          payload: { ...payload2, windowId: this.windowId },
          source: "agent",
          timestamp: Date.now()
        });
      });
    }
    handleMessage(msg2) {
      if (msg2.id) {
        if (this.paintAgeOnArrival.size > 200) {
          const oldest = this.paintAgeOnArrival.keys().next().value;
          if (oldest !== undefined)
            this.paintAgeOnArrival.delete(oldest);
        }
        this.paintAgeOnArrival.set(msg2.id, this.paintAgeMs());
      }
      if (msg2.source === "agent" || msg2.source === "server") {
        this.show();
      }
      const targetWindowId = msg2.payload?.windowId;
      const isTargeted = !!targetWindowId;
      const isForUs = !targetWindowId || targetWindowId === this.windowId;
      if (isTargeted && !isForUs) {
        return;
      }
      if (!this.isActive && !isForUs && msg2.channel !== "system") {
        return;
      }
      switch (msg2.channel) {
        case "system":
          this.handleSystemMessage(msg2);
          break;
        case "dom":
          this.handleDomMessage(msg2);
          break;
        case "events":
          this.handleEventsMessage(msg2);
          break;
        case "console":
          this.handleConsoleMessage(msg2);
          break;
        case "eval":
          this.handleEvalMessage(msg2);
          break;
        case "fetch":
          this.handleFetchMessage(msg2);
          break;
        case "recording":
          this.handleRecordingMessage(msg2);
          break;
        case "selection":
          this.handleSelectionMessage(msg2);
          break;
        case "navigation":
          this.handleNavigationMessage(msg2);
          break;
        case "tabs":
          this.handleTabsMessage(msg2);
          break;
        case "mutations":
          this.handleMutationsMessage(msg2);
          break;
        case "semantic":
          this.handleSemanticMessage(msg2);
          break;
        case "interaction":
          this.handleInteractionMessage(msg2);
          break;
        case "dialog":
          this.handleDialogMessage(msg2);
          break;
        case "video":
          this.handleVideoMessage(msg2);
          break;
        case "network":
          this.handleNetworkMessage(msg2);
          break;
      }
      this.render();
    }
    handleDialogMessage(msg2) {
      const { action: action2, payload: payload2 } = msg2;
      if (action2 === "configure") {
        const bad = dialogPolicyError(payload2);
        if (bad) {
          this.respond(msg2.id, false, undefined, bad);
          return;
        }
        if (payload2.alert !== undefined)
          this.dialogPolicy.alert = payload2.alert;
        if (payload2.confirm !== undefined)
          this.dialogPolicy.confirm = payload2.confirm;
        if (payload2.prompt !== undefined)
          this.dialogPolicy.prompt = payload2.prompt;
        if (payload2.beforeunload !== undefined)
          this.dialogPolicy.beforeunload = payload2.beforeunload;
        this.respond(msg2.id, true, { policy: this.dialogPolicy });
      } else if (action2 === "get-config") {
        this.respond(msg2.id, true, { policy: this.dialogPolicy });
      } else if (action2 === "history") {
        this.respond(msg2.id, true, { history: this.dialogHistory });
      } else {
        this.respond(msg2.id, false, undefined, `Unknown dialog action: ${action2}. Valid actions: configure, get-config, history.`);
      }
    }
    handleVideoMessage(msg2) {
      const { action: action2, payload: payload2 } = msg2;
      const haltija = window.haltija;
      if (action2 === "start") {
        if (!haltija?.startVideoCapture) {
          this.respond(msg2.id, false, undefined, "Video capture requires the Haltija Desktop app. Run: npx haltija@latest -f");
          return;
        }
        haltija.startVideoCapture({ maxDuration: payload2.maxDuration }).then((result) => {
          if (result.success) {
            this.respond(msg2.id, true, { recordingId: result.recordingId });
          } else {
            this.respond(msg2.id, false, undefined, result.error || "Failed to start video");
          }
        }).catch((err) => {
          this.respond(msg2.id, false, undefined, `Failed to start video: ${err.message}`);
        });
      } else if (action2 === "stop") {
        if (!haltija?.stopVideoCapture) {
          this.respond(msg2.id, false, undefined, "Video capture requires the Haltija Desktop app. Run: npx haltija@latest -f");
          return;
        }
        haltija.stopVideoCapture().then((result) => {
          if (result.success) {
            this.respond(msg2.id, true, { path: result.path, duration: result.duration, size: result.size, format: result.format });
          } else {
            this.respond(msg2.id, false, undefined, result.error || "Failed to stop video");
          }
        }).catch((err) => {
          this.respond(msg2.id, false, undefined, `Failed to stop video: ${err.message}`);
        });
      } else if (action2 === "status") {
        if (!haltija?.videoStatus) {
          this.respond(msg2.id, true, { recording: false });
          return;
        }
        haltija.videoStatus().then((result) => {
          this.respond(msg2.id, true, result);
        }).catch(() => {
          this.respond(msg2.id, true, { recording: false });
        });
      } else {
        this.respond(msg2.id, false, undefined, `Unknown video action: ${action2}. Valid actions: start, stop, status (desktop app only).`);
      }
    }
    handleNetworkMessage(msg2) {
      const { action: action2, payload: payload2 } = msg2;
      const haltija = window.haltija;
      const notAvailable = "Network monitoring requires the Haltija Desktop app (CDP access)";
      if (action2 === "watch") {
        if (!haltija?.networkWatch) {
          this.respond(msg2.id, false, undefined, notAvailable);
          return;
        }
        haltija.networkWatch(payload2 || {}).then((result) => {
          this.respond(msg2.id, result.success !== false, result);
        }).catch((err) => {
          this.respond(msg2.id, false, undefined, err.message);
        });
      } else if (action2 === "unwatch") {
        if (!haltija?.networkUnwatch) {
          this.respond(msg2.id, false, undefined, notAvailable);
          return;
        }
        haltija.networkUnwatch().then((result) => {
          this.respond(msg2.id, true, result);
        }).catch((err) => {
          this.respond(msg2.id, false, undefined, err.message);
        });
      } else if (action2 === "get") {
        if (!haltija?.networkLog) {
          this.respond(msg2.id, false, undefined, notAvailable);
          return;
        }
        haltija.networkLog(payload2 || {}).then((result) => {
          this.respond(msg2.id, true, result);
        }).catch((err) => {
          this.respond(msg2.id, false, undefined, err.message);
        });
      } else if (action2 === "stats") {
        if (!haltija?.networkStats) {
          this.respond(msg2.id, false, undefined, notAvailable);
          return;
        }
        haltija.networkStats().then((result) => {
          this.respond(msg2.id, true, result);
        }).catch((err) => {
          this.respond(msg2.id, false, undefined, err.message);
        });
      } else if (action2 === "clear") {
        if (!haltija?.networkClear) {
          this.respond(msg2.id, false, undefined, notAvailable);
          return;
        }
        haltija.networkClear().then((result) => {
          this.respond(msg2.id, true, result);
        }).catch((err) => {
          this.respond(msg2.id, false, undefined, err.message);
        });
      } else {
        this.respond(msg2.id, false, undefined, `Unknown network action: ${action2}. Valid actions: watch, unwatch, get, stats. Start with \`hj network-watch\`, then \`hj network\`.`);
      }
    }
    handleSemanticMessage(msg2) {
      const { action: action2, payload: payload2 } = msg2;
      if (action2 === "start" || action2 === "watch") {
        this.semanticSubscription = payload2 || null;
        this.rawEventCounts = {};
        this.semanticEventCounts = {
          interaction: 0,
          navigation: 0,
          input: 0,
          hover: 0,
          scroll: 0,
          mutation: 0,
          console: 0,
          focus: 0,
          recording: 0
        };
        this.statsStartTime = Date.now();
        this.startSemanticEvents();
        const categories = this.semanticSubscription?.categories || (this.semanticSubscription?.preset ? this.SEMANTIC_PRESETS[this.semanticSubscription.preset] : Object.values(this.SEMANTIC_PRESETS).flat());
        this.respond(msg2.id, true, {
          watching: true,
          preset: this.semanticSubscription?.preset,
          categories: [...new Set(categories)]
        });
      } else if (action2 === "stop" || action2 === "unwatch") {
        this.stopSemanticEvents();
        this.semanticSubscription = null;
        this.respond(msg2.id, true, { watching: false });
      } else if (action2 === "buffer" || action2 === "get") {
        const since = payload2?.since;
        const category = payload2?.category;
        let events = this.getSemanticBuffer(since);
        if (category) {
          events = events.filter((e) => e.category === category);
        }
        this.respond(msg2.id, true, {
          events,
          enabled: this.semanticEventsEnabled
        });
      } else if (action2 === "status") {
        this.respond(msg2.id, true, {
          enabled: this.semanticEventsEnabled,
          bufferSize: this.semanticEventBuffer.length,
          subscription: this.semanticSubscription
        });
      } else if (action2 === "stats") {
        const totalRaw = Object.values(this.rawEventCounts).reduce((a, b) => a + b, 0);
        const totalSemantic = Object.values(this.semanticEventCounts).reduce((a, b) => a + b, 0);
        const duration = Date.now() - this.statsStartTime;
        const byPreset = {};
        for (const [preset, categories] of Object.entries(this.SEMANTIC_PRESETS)) {
          const count = categories.reduce((sum, cat) => sum + (this.semanticEventCounts[cat] || 0), 0);
          byPreset[preset] = { events: count, categories };
        }
        this.respond(msg2.id, true, {
          duration,
          raw: {
            total: totalRaw,
            byType: this.rawEventCounts
          },
          semantic: {
            total: totalSemantic,
            byCategory: this.semanticEventCounts
          },
          byPreset,
          noiseReduction: totalRaw > 0 ? Math.round((1 - totalSemantic / totalRaw) * 100) : 0
        });
      }
    }
    handleSystemMessage(msg) {
      const { action, payload } = msg;
      if (action === "connected" && payload?.browserId && payload.browserId !== this.browserId) {
        if (payload.windowId === this.windowId) {
          this.kill();
        }
      }
      if (action === "version") {
        this.respond(msg.id, true, {
          version: VERSION2,
          windowId: this.windowId,
          browserId: this.browserId,
          url: location.href,
          title: document.title,
          state: this.state,
          active: this.isActive
        });
      }
      if (action === "activate") {
        if (!payload?.windowId || payload.windowId === this.windowId) {
          this.isActive = true;
          this.render();
          this.respond(msg.id, true, { windowId: this.windowId, active: true });
        }
      }
      if (action === "deactivate") {
        if (!payload?.windowId || payload.windowId === this.windowId) {
          this.isActive = false;
          this.render();
          this.respond(msg.id, true, { windowId: this.windowId, active: false });
        }
      }
      if (action === "focus") {
        if (!payload?.windowId || payload.windowId === this.windowId) {
          window.focus();
          this.isActive = true;
          this.render();
          this.respond(msg.id, true, { windowId: this.windowId, focused: true });
        }
      }
      if (action === "window-info") {
        this.respond(msg.id, true, {
          windowId: this.windowId,
          browserId: this.browserId,
          url: location.href,
          title: document.title,
          active: this.isActive
        });
      }
      if (action === "reload") {
        this.respond(msg.id, true, { reloading: true, oldVersion: VERSION2 });
        this.ws?.close();
        const serverUrl = this.serverUrl.replace("/ws/browser", "").replace("ws://", "http://").replace("wss://", "https://");
        fetch(`${serverUrl}/component.js?t=${Date.now()}`).then((r) => r.text()).then((code) => {
          const wsUrl = this.serverUrl;
          this.remove();
          eval(code);
          const NewDevChannel = window.DevChannel;
          const creator = NewDevChannel.elementCreator();
          const newWidget = creator();
          newWidget.setAttribute("server", wsUrl);
          newWidget.setAttribute("data-version", NewDevChannel.VERSION || VERSION2);
          document.body.appendChild(newWidget);
        }).catch((err) => {
          console.error(`${LOG_PREFIX} Failed to reload:`, err);
        });
      }
      if (action === "stats") {
        const refStats = refRegistry.getStats();
        stats.refsStale = refStats.stale;
        this.respond(msg.id, true, getFormattedStats());
      }
    }
    handOffIdentity(waitMs) {
      try {
        window.name = withHandoff(window.name, this.windowId);
      } catch {
        return;
      }
      setTimeout(() => {
        try {
          const { windowId, original } = readHandoff(window.name);
          if (windowId === this.windowId)
            window.name = original;
        } catch {}
      }, Math.max(0, waitMs) + 1000);
    }
    handleNavigationMessage(msg2) {
      const { action: action2, payload: payload2 } = msg2;
      if (action2 === "refresh") {
        if (payload2.soft) {
          location.reload();
          this.respond(msg2.id, true);
        } else {
          const haltija = window.haltija;
          if (haltija?.hardRefresh) {
            haltija.hardRefresh().then(() => this.respond(msg2.id, true)).catch(() => {
              location.reload();
              this.respond(msg2.id, true);
            });
            return;
          }
          if (typeof caches !== "undefined") {
            caches.keys().then((names) => Promise.all(names.map((n) => caches.delete(n)))).then(() => location.reload()).catch(() => location.reload());
          } else {
            location.reload();
          }
          this.respond(msg2.id, true);
        }
      } else if (action2 === "goto") {
        let href;
        let bare;
        try {
          ({ href, bare } = resolveNavigationUrl(payload2.url, location.href));
        } catch (err) {
          this.respond(msg2.id, false, null, `Cannot navigate to ${JSON.stringify(payload2.url)}: ${err?.message || err}`);
          return;
        }
        const sameDocument = isSameDocument(href, location.href);
        const haltija = window.haltija;
        if (haltija?.navigate) {
          haltija.navigate(bare ? String(payload2.url).trim() : href).then(() => this.respond(msg2.id, true, { sameDocument, url: href })).catch((err) => this.respond(msg2.id, false, null, err.message));
          return;
        }
        if (!sameDocument && window.top === window.self && needsHandoff(href)) {
          this.handOffIdentity(Number(payload2.waitMs ?? 1e4));
        }
        location.href = href;
        this.respond(msg2.id, true, { sameDocument, url: href });
      } else if (action2 === "location") {
        this.respond(msg2.id, true, {
          url: location.href,
          title: document.title,
          pathname: location.pathname,
          search: location.search,
          hash: location.hash
        });
      }
    }
    handleTabsMessage(msg2) {
      const { action: action2, payload: payload2 } = msg2;
      const haltija = window.haltija;
      if (action2 === "open") {
        if (haltija?.openTab) {
          haltija.openTab(payload2.url).then((opened) => {
            this.respond(msg2.id, true, { opened });
          }).catch((err) => {
            this.respond(msg2.id, false, null, err.message);
          });
        } else {
          window.open(payload2.url, "_blank");
          this.respond(msg2.id, true, {
            opened: true,
            fallback: true,
            reason: "Opened a plain browser tab via window.open() (this is not the Haltija desktop app). " + "That tab has NO Haltija widget unless its page injects one, so it will NOT appear in " + "`hj tabs` and hj commands cannot reach it — untargeted commands go to the focused " + "widget tab instead. To control the new tab: inject the widget on that page (e.g. " + "HALTIJA_DEV=1 / haltijaDev:true in that project), or use the Haltija desktop app, " + "which auto-injects into every tab."
          });
        }
      } else if (action2 === "close") {
        if (haltija?.closeTab) {
          haltija.closeTab(payload2.windowId);
          this.respond(msg2.id, true);
        } else {
          this.respond(msg2.id, false, null, "Tab close not available outside Electron app");
        }
      } else if (action2 === "focus") {
        if (haltija?.focusTab) {
          haltija.focusTab(payload2.windowId);
          this.respond(msg2.id, true);
        } else {
          this.respond(msg2.id, false, null, "Tab focus not available outside Electron app");
        }
      } else {
        this.respond(msg2.id, false, null, `Unknown tabs action: ${action2}. Valid actions: open, close, focus. Try \`hj windows\` to list tabs first.`);
      }
    }
    async handleDomMessage(msg2) {
      const { action: action2, payload: payload2 } = msg2;
      if (action2 === "query") {
        const req = payload2;
        try {
          if (req.all) {
            const { elements, error } = resolveRefOrSelectorAll(req.ref, req.selector);
            if (error && elements.length === 0) {
              this.respond(msg2.id, false, null, error);
              return;
            }
            this.respond(msg2.id, true, elements.map(extractElement));
          } else {
            const { element, targetDesc, error } = resolveRefOrSelector(req.ref, req.selector);
            if (error) {
              this.respond(msg2.id, false, null, error);
              return;
            }
            this.respond(msg2.id, true, element ? extractElement(element) : null);
          }
        } catch (err) {
          this.respond(msg2.id, false, null, err.message);
        }
      } else if (action2 === "inspect") {
        try {
          const { element: el, targetDesc, error } = resolveRefOrSelector(payload2.ref, payload2.selector);
          if (error) {
            this.respond(msg2.id, false, null, error);
            return;
          }
          if (!el) {
            this.respond(msg2.id, false, null, elementNotFoundMessage(targetDesc));
            return;
          }
          const opts = {
            fullStyles: payload2.fullStyles,
            matchedRules: payload2.matchedRules
          };
          this.respond(msg2.id, true, inspectElement(el, opts));
        } catch (err) {
          this.respond(msg2.id, false, null, err.message);
        }
      } else if (action2 === "inspectAll") {
        try {
          const { elements, error } = resolveRefOrSelectorAll(payload2.ref, payload2.selector);
          if (error && elements.length === 0) {
            this.respond(msg2.id, false, null, error);
            return;
          }
          const opts = {
            fullStyles: payload2.fullStyles,
            matchedRules: payload2.matchedRules
          };
          const results = elements.slice(0, payload2.limit || 10).map((el) => inspectElement(el, opts));
          this.respond(msg2.id, true, results);
        } catch (err) {
          this.respond(msg2.id, false, null, err.message);
        }
      } else if (action2 === "highlight") {
        try {
          const { element: el, targetDesc, error } = resolveRefOrSelector(payload2.ref, payload2.selector);
          if (error) {
            this.respond(msg2.id, false, null, error);
            return;
          }
          if (!el) {
            this.respond(msg2.id, false, null, elementNotFoundMessage(targetDesc));
            return;
          }
          if (payload2.duration) {
            pulseHighlight(el, payload2.label, payload2.color, payload2.duration);
          } else {
            showHighlight(el, payload2.label, payload2.color);
          }
          this.respond(msg2.id, true, { highlighted: targetDesc });
        } catch (err) {
          this.respond(msg2.id, false, null, err.message);
        }
      } else if (action2 === "unhighlight") {
        hideHighlight();
        this.respond(msg2.id, true);
      } else if (action2 === "map") {
        try {
          const map = buildAffordanceMap({
            global: payload2?.global,
            maxNodes: payload2?.maxNodes
          });
          if (payload2?.image) {
            const built = await buildSchematicResponse(map, payload2);
            const jsonChars = JSON.stringify(map).length;
            this.respond(msg2.id, true, {
              ...map,
              ...built,
              image: built.image,
              width: built.width,
              height: built.height,
              format: built.format,
              cost: {
                jsonChars,
                approxJsonTokens: Math.round(jsonChars / 4),
                approxImageTokens: approxVisionTokens(built.width, built.height),
                note: "jsonChars is the COMPACT JSON. Anything that pretty-prints this map — `hj map` " + "does — emits roughly 1.8x more, so treat approxJsonTokens as a lower bound on " + "what you would actually pay for the JSON. approxImageTokens is (w*h)/750, " + "Anthropic's approximation for Claude, computed from this schematic's actual " + "size — there is NO fixed floor, and ~1600 is the practical ceiling because " + "larger images are downscaled before tokenisation. Other encoders differ. " + "Compare the two numbers for THIS page."
              }
            });
          } else {
            this.respond(msg2.id, true, map);
          }
        } catch (err) {
          this.respond(msg2.id, false, null, err?.message || String(err));
        }
      } else if (action2 === "tree") {
        try {
          const request = payload2;
          const el = resolveSelector(request.selector);
          if (!el) {
            this.respond(msg2.id, false, null, elementNotFoundMessage(request.selector));
            return;
          }
          if (request.mode === "actionable") {
            const summary = buildActionableSummary(el);
            this.respond(msg2.id, true, summary);
          } else {
            let tree = buildDomTree(el, request);
            if (request.interactiveOnly && tree) {
              tree = pruneNonInteractive(tree);
            }
            if (request.ancestors && tree) {
              const ancestors = [];
              let parent = el.parentElement;
              while (parent && parent !== document.body.parentElement) {
                const ancestorNode = {
                  tag: parent.tagName.toLowerCase()
                };
                if (parent.id)
                  ancestorNode.id = parent.id;
                const classes = parent.className?.toString().split(/\s+/).filter(Boolean);
                if (classes?.length)
                  ancestorNode.classes = classes.slice(0, 3);
                ancestors.unshift(ancestorNode);
                parent = parent.parentElement;
              }
              if (ancestors.length > 0) {
                tree.ancestors = ancestors;
              }
            }
            this.respond(msg2.id, true, tree);
          }
        } catch (err) {
          this.respond(msg2.id, false, null, err.message);
        }
      } else if (action2 === "screenshot") {
        try {
          const delay = payload2?.delay ?? 0;
          if (delay > 0) {
            await this.sleep(delay);
          }
          const viewport = {
            width: window.innerWidth,
            height: window.innerHeight,
            scrollX: window.scrollX,
            scrollY: window.scrollY,
            devicePixelRatio: window.devicePixelRatio,
            url: location.href,
            title: document.title
          };
          const format = payload2?.format || "png";
          const quality = normalizeQuality(payload2?.quality) ?? (format === "png" ? 1 : 0.85);
          const scale = payload2?.scale || 1;
          const maxWidth = payload2?.maxWidth;
          const maxHeight = payload2?.maxHeight;
          const chyron = payload2?.chyron !== false;
          const mimeType = format === "webp" ? "image/webp" : format === "jpeg" ? "image/jpeg" : "image/png";
          const drawChyron = (ctx, width, height) => {
            const chyronHeight = 24;
            const padding = 8;
            const fontSize = 12;
            ctx.fillStyle = "rgba(0, 0, 0, 0.75)";
            ctx.fillRect(0, height - chyronHeight, width, chyronHeight);
            ctx.fillStyle = "#ffffff";
            ctx.font = `${fontSize}px system-ui, -apple-system, sans-serif`;
            ctx.textBaseline = "middle";
            const timestamp = new Date().toLocaleTimeString();
            const title = document.title || "(no title)";
            const url = location.href;
            const maxUrlLen = Math.floor((width - padding * 2) / (fontSize * 0.6)) - title.length - timestamp.length - 10;
            const truncatedUrl = url.length > maxUrlLen ? url.slice(0, maxUrlLen - 3) + "..." : url;
            const text = `${title} | ${truncatedUrl} | ${timestamp}`;
            ctx.fillText(text, padding, height - chyronHeight / 2);
          };
          const convertFormat = async (dataUrl) => {
            return new Promise((resolve) => {
              const img = new Image;
              img.onload = () => {
                let targetWidth = img.width * scale;
                let targetHeight = img.height * scale;
                if (maxWidth && targetWidth > maxWidth) {
                  const ratio = maxWidth / targetWidth;
                  targetWidth = maxWidth;
                  targetHeight *= ratio;
                }
                if (maxHeight && targetHeight > maxHeight) {
                  const ratio = maxHeight / targetHeight;
                  targetHeight = maxHeight;
                  targetWidth *= ratio;
                }
                targetWidth = Math.round(targetWidth);
                targetHeight = Math.round(targetHeight);
                const needsCanvas = chyron || format !== "png" || targetWidth !== img.width || targetHeight !== img.height;
                if (!needsCanvas) {
                  resolve({
                    image: dataUrl,
                    width: img.width,
                    height: img.height
                  });
                  return;
                }
                const canvas = document.createElement("canvas");
                canvas.width = targetWidth;
                canvas.height = targetHeight;
                const ctx = canvas.getContext("2d");
                ctx.drawImage(img, 0, 0, targetWidth, targetHeight);
                if (chyron) {
                  drawChyron(ctx, targetWidth, targetHeight);
                }
                resolve({
                  image: canvas.toDataURL(mimeType, quality),
                  width: targetWidth,
                  height: targetHeight
                });
              };
              img.src = dataUrl;
            });
          };
          let targetSelector = payload2?.selector;
          if (payload2?.ref) {
            const { element, targetDesc, error } = resolveRefOrSelector(payload2.ref, undefined);
            if (error) {
              this.respond(msg2.id, false, null, error);
              return;
            }
            if (element) {
              targetSelector = element.id ? `#${element.id}` : element.getAttribute("data-testid") ? `[data-testid="${element.getAttribute("data-testid")}"]` : undefined;
            }
          }
          if (payload2?.schematic) {
            const built = await buildSchematicResponse(buildAffordanceMap({}), payload2, "SCHEMATIC — requested (not a screenshot)");
            this.respond(msg2.id, true, { ...built, viewport, requested: true });
            return;
          }
          if (payload2?.canvas !== undefined) {
            const resolved = resolveCanvasDeep(payload2.canvas);
            const el = resolved.canvas;
            if (!el && resolved.matchedNonCanvas) {
              const wrong = resolved.matchedNonCanvas;
              this.respond(msg2.id, false, null, `Element "${payload2.canvas}" is a <${wrong.tagName.toLowerCase()}>, not a <canvas>, ` + `and contains no canvas. Use selector/ref for a normal screenshot, point --canvas at ` + `the canvas itself, or omit the selector to capture the largest canvas on the page.`);
              return;
            }
            if (!el) {
              const all = findCanvasesDeep();
              const inventory = all.length ? `Found ${all.length} canvas element(s): ` + all.map((c) => {
                const host = c.getRootNode()?.host;
                return `${host ? host.tagName.toLowerCase() + " >>> " : ""}canvas${c.id ? "#" + c.id : ""} (${c.width}×${c.height})`;
              }).join(", ") + `. Try one of those, or omit the selector to capture the largest.` : `No <canvas> exists on this page (shadow roots included). \`hj map\` shows what is here.`;
              this.respond(msg2.id, false, null, `Canvas not found: ${payload2.canvas || "(largest)"}. ${inventory}`);
              return;
            }
            if (typeof el.toDataURL !== "function") {
              this.respond(msg2.id, false, null, `Element "${payload2.canvas}" is a <${el.tagName.toLowerCase()}>, not a <canvas>. ` + `Use selector/ref for a normal screenshot, or point --canvas at the canvas itself.`);
              return;
            }
            if (!el.width || !el.height) {
              this.respond(msg2.id, false, null, `Canvas "${payload2.canvas}" has zero size (${el.width}x${el.height}) — nothing to capture.`);
              return;
            }
            try {
              let targetW = Math.max(1, Math.round(el.width * scale));
              let targetH = Math.max(1, Math.round(el.height * scale));
              if (maxWidth && targetW > maxWidth) {
                targetH = Math.round(targetH * (maxWidth / targetW));
                targetW = maxWidth;
              }
              if (maxHeight && targetH > maxHeight) {
                targetW = Math.round(targetW * (maxHeight / targetH));
                targetH = maxHeight;
              }
              const out = document.createElement("canvas");
              out.width = targetW;
              out.height = targetH + (chyron ? 40 : 0);
              const ctx = out.getContext("2d");
              ctx.drawImage(el, 0, 0, targetW, targetH);
              if (chyron)
                drawChyron(ctx, targetW, targetH);
              const image = out.toDataURL(mimeType, quality);
              let warning;
              try {
                const probe = document.createElement("canvas");
                probe.width = 8;
                probe.height = 8;
                const pctx = probe.getContext("2d", { willReadFrequently: true });
                pctx.drawImage(el, 0, 0, 8, 8);
                const px = pctx.getImageData(0, 0, 8, 8).data;
                let uniform = true;
                for (let i = 4;i < px.length; i += 4) {
                  if (px[i] !== px[0] || px[i + 1] !== px[1] || px[i + 2] !== px[2] || px[i + 3] !== px[3]) {
                    uniform = false;
                    break;
                  }
                }
                if (uniform && px[3] === 0) {
                  warning = `The captured canvas is fully transparent. For a WebGL canvas that almost always ` + `means the drawing buffer had already been cleared after compositing, not that the ` + `scene is empty. Create the context with { preserveDrawingBuffer: true }, or capture ` + `in the same frame as a render (e.g. inside the rAF callback that draws).`;
                } else if (uniform) {
                  warning = `The captured canvas is a single uniform colour. That may be exactly right (a solid ` + `background), but if you expected visible content: a WebGL drawing buffer is cleared ` + `after compositing unless the context was created with { preserveDrawingBuffer: true }, ` + `and capturing in the same frame as a render avoids it.`;
                }
              } catch {}
              this.respond(msg2.id, true, {
                image,
                viewport,
                format,
                width: targetW,
                height: targetH,
                source: "canvas",
                canvas: {
                  selector: payload2.canvas || "(largest)",
                  intrinsic: { width: el.width, height: el.height },
                  displayed: { width: el.clientWidth, height: el.clientHeight },
                  inShadowRoot: el.getRootNode()?.host ? el.getRootNode().host.tagName.toLowerCase() : undefined,
                  ...resolved.note ? { note: resolved.note } : {}
                },
                ...warning ? { warning } : {}
              });
            } catch (err) {
              const tainted = err?.name === "SecurityError" || /tainted|cross-origin/i.test(err?.message || "");
              this.respond(msg2.id, false, null, tainted ? `Canvas "${payload2.canvas}" is tainted by cross-origin content, so its pixels cannot be read. ` + `Serve the textures/images with CORS headers and set crossOrigin="anonymous" when loading them.` : `Canvas capture failed: ${err?.message || err}`);
            }
            return;
          }
          const haltija = window.haltija;
          if (haltija?.capturePage) {
            try {
              const capturePromise = targetSelector ? haltija.captureElement(targetSelector) : haltija.capturePage();
              const timeoutPromise = new Promise((resolve) => setTimeout(() => resolve({ success: false, error: "Screenshot capture timed out after 10s" }), 1e4));
              const result = await Promise.race([capturePromise, timeoutPromise]);
              if (result?.success && result.data) {
                const converted = await convertFormat(result.data);
                this.respond(msg2.id, true, {
                  image: converted.image,
                  viewport,
                  format,
                  width: converted.width,
                  height: converted.height,
                  source: "electron"
                });
                return;
              } else if (result && !result.success) {
                this.respond(msg2.id, false, null, result.error || "Electron capture failed");
                return;
              }
            } catch (err) {
              this.respond(msg2.id, false, null, `Screenshot error: ${err.message}`);
              return;
            }
          }
          if (this.displayVideo && this.displayStream) {
            try {
              const video = this.displayVideo;
              const w = video.videoWidth;
              const h = video.videoHeight;
              if (!w || !h) {
                this.respond(msg2.id, false, null, "Screen capture stream has no frame data yet — try again in a moment.");
                return;
              }
              const canvas = document.createElement("canvas");
              canvas.width = w;
              canvas.height = h;
              const ctx = canvas.getContext("2d");
              ctx.drawImage(video, 0, 0, w, h);
              const dataUrl = canvas.toDataURL("image/png");
              const converted = await convertFormat(dataUrl);
              const surfaceWarning = this.displaySurface === "monitor" ? "The screen-share grant is a WHOLE MONITOR, not this tab — these pixels are whatever is on screen, including other applications, and will not track this tab. Click \uD83D\uDDA5 twice to re-pick and choose this tab." : this.displaySurface === "window" ? "The screen-share grant is a WINDOW, not this tab — these pixels are that window, not necessarily this page. Click \uD83D\uDDA5 twice to re-pick and choose this tab." : undefined;
              this.respond(msg2.id, true, {
                image: converted.image,
                viewport,
                format,
                width: converted.width,
                height: converted.height,
                source: "getDisplayMedia",
                displaySurface: this.displaySurface,
                ...surfaceWarning ? { warning: surfaceWarning } : {}
              });
              return;
            } catch (err) {
              this.respond(msg2.id, false, null, `Screen capture frame failed: ${err.message}`);
              return;
            }
          }
          if (payload2?.fallback === false) {
            this.respond(msg2.id, false, null, "No screenshot capture available. Either run the Haltija Desktop app (npx haltija@latest -f) or click the \uD83D\uDDA5 button in the Haltija widget to share your screen.");
            return;
          }
          try {
            const built = await buildSchematicResponse(buildAffordanceMap({}), payload2, "SCHEMATIC — not a screenshot (no pixel capture available)");
            const shown = built.canvasesRendered;
            this.respond(msg2.id, true, {
              ...built,
              viewport,
              warning: `This is NOT a screenshot. No pixel capture was available (no Haltija desktop app, and ` + `no screen-share grant), so haltija returned a schematic of the page's affordances` + (shown ? `, with ${shown} canvas element(s) rendered as real pixels (canvases need no permission)` : "") + `. Layout, styling and non-canvas visuals are NOT represented. For real pixels: run the ` + `desktop app, click the \uD83D\uDDA5 button in the widget to grant screen share, or use ` + `\`--canvas <selector>\` to capture a specific canvas exactly.`
            });
          } catch (err) {
            this.respond(msg2.id, false, null, `No screenshot capture available, and the schematic fallback failed: ${err?.message || err}`);
          }
        } catch (err) {
          this.respond(msg2.id, false, null, err.message);
        }
      }
    }
    handleEventsMessage(msg2) {
      const { action: action2, payload: payload2 } = msg2;
      if (action2 === "watch") {
        const req = payload2;
        this.watchEvents(req, msg2.id);
      } else if (action2 === "unwatch") {
        const unwatcher = this.eventWatchers.get(payload2.watchId);
        if (unwatcher) {
          unwatcher();
          this.eventWatchers.delete(payload2.watchId);
        }
        this.respond(msg2.id, true);
      } else if (action2 === "dispatch") {
        this.dispatchSyntheticEvent(payload2, msg2.id);
      }
    }
    handleConsoleMessage(msg2) {
      const { action: action2, payload: payload2 } = msg2;
      if (action2 === "get") {
        const since = payload2?.since || 0;
        const entries = this.consoleBuffer.filter((e) => e.timestamp > since);
        this.respond(msg2.id, true, entries);
      } else if (action2 === "clear") {
        this.consoleBuffer = [];
        this.respond(msg2.id, true);
      }
    }
    async handleEvalMessage(msg2) {
      try {
        const result = this.evalCode(msg2.payload.code);
        const resolved = result instanceof Promise ? await result : result;
        this.respond(msg2.id, true, resolved);
      } catch (err) {
        this.respond(msg2.id, false, null, err.message);
      }
    }
    evalCode(code) {
      try {
        return eval(code);
      } catch (err) {
        if (!(err instanceof SyntaxError) || !/\b(await|return)\b/.test(code))
          throw err;
      }
      try {
        return eval(`(async () => (${code}))()`);
      } catch (err) {
        if (!(err instanceof SyntaxError))
          throw err;
      }
      return eval(`(async () => { ${code} })()`);
    }
    async handleFetchMessage(msg2) {
      const { url } = msg2.payload;
      if (!url) {
        this.respond(msg2.id, false, null, "url is required. Usage: `hj navigate <url>` (absolute, e.g. https://example.com/page, or a path like /docs).");
        return;
      }
      try {
        if (url.startsWith("data:")) {
          const match = url.match(/^data:([^;,]+)?(?:;base64)?,(.*)$/);
          if (!match) {
            this.respond(msg2.id, false, null, "Invalid data URL format");
            return;
          }
          const mimeType = match[1] || "text/plain";
          const isBase64 = url.includes(";base64,");
          const data = match[2];
          const base64 = isBase64 ? data : btoa(decodeURIComponent(data));
          const size = isBase64 ? Math.ceil(data.length * 0.75) : data.length;
          this.respond(msg2.id, true, { mimeType, base64, size, url });
          return;
        }
        const response = await fetch(url);
        if (!response.ok) {
          this.respond(msg2.id, false, null, `Fetch failed: ${response.status} ${response.statusText}`);
          return;
        }
        const blob = await response.blob();
        const mimeType = blob.type || response.headers.get("content-type") || "application/octet-stream";
        const base64 = await new Promise((resolve, reject) => {
          const reader = new FileReader;
          reader.onloadend = () => {
            const dataUrl = reader.result;
            const base64Part = dataUrl.split(",")[1] || "";
            resolve(base64Part);
          };
          reader.onerror = () => reject(new Error("Failed to read blob"));
          reader.readAsDataURL(blob);
        });
        this.respond(msg2.id, true, {
          mimeType,
          base64,
          size: blob.size,
          url
        });
      } catch (err) {
        this.respond(msg2.id, false, null, err.message || "Fetch failed");
      }
    }
    handleInteractionMessage(msg2) {
      const { action: action2, payload: payload2 } = msg2;
      if (action2 === "type") {
        this.performRealisticType(payload2, msg2.id);
      } else if (action2 === "click") {
        this.performRealisticClick(payload2, msg2.id);
      } else if (action2 === "key") {
        this.performKey(payload2, msg2.id);
      } else {
        this.respond(msg2.id, false, null, `Unknown interaction action: ${action2}. Run \`hj --help\` for the command list, or \`hj api\` for the full REST reference.`);
      }
    }
    typedText = new WeakMap;
    async performRealisticType(payload2, responseId) {
      const {
        selector,
        ref,
        text,
        focusMode = "mouse",
        clear = false,
        blur = true,
        humanlike = true,
        typoRate = 0.03,
        minDelay = 50,
        maxDelay = 150
      } = payload2;
      let el = null;
      let targetDesc = "";
      if (ref) {
        const result = refRegistry.resolveWithStatus(ref);
        el = result.element;
        targetDesc = `@${ref}`;
        if (el) {
          stats.refsResolved++;
        } else {
          stats.refsStale++;
          const errorMsg = refFailureMessage(ref, result.status);
          this.respond(responseId, false, null, errorMsg);
          return;
        }
      } else if (selector) {
        el = resolveSelector(selector);
        targetDesc = selector;
      }
      if (!el) {
        this.respond(responseId, false, null, elementNotFoundMessage(targetDesc));
        return;
      }
      try {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
        await this.sleep(300);
        const tagName = el.tagName.toLowerCase();
        const isInput = tagName === "input";
        const isTextarea = tagName === "textarea";
        const isContentEditable = el.isContentEditable;
        const isNativeInput = isInput || isTextarea;
        const rect = el.getBoundingClientRect();
        const centerX = rect.left + rect.width / 2;
        const centerY = rect.top + rect.height / 2;
        const elementLabel = this.getElementLabel(el);
        const displayText = text.length > 20 ? text.slice(0, 20) + "..." : text;
        this.showCursor(centerX, rect.bottom, "⌨️");
        this.showSubtitle(`Typing "${displayText}" in ${elementLabel}`, 4000);
        await this.sleep(200);
        await this.focusElement(el, focusMode, centerX, centerY);
        if (clear) {
          await this.clearElement(el, isNativeInput, isContentEditable);
        }
        this.typedText.delete(el);
        const adjacentKeys = this.getAdjacentKeys();
        let typoCount = 0;
        for (let i = 0;i < text.length; i++) {
          const char = text[i];
          const delay = humanlike ? minDelay + Math.random() * (maxDelay - minDelay) : 0;
          if (humanlike && Math.random() < typoRate && adjacentKeys[char.toLowerCase()]) {
            const wrongKeys = adjacentKeys[char.toLowerCase()];
            const wrongChar = wrongKeys[Math.floor(Math.random() * wrongKeys.length)];
            const typoChar = char === char.toUpperCase() ? wrongChar.toUpperCase() : wrongChar;
            this.pulseCursor();
            await this.typeCharacter(el, typoChar, isNativeInput, isContentEditable);
            await this.sleep(delay);
            await this.sleep(100 + Math.random() * 200);
            this.pulseCursor();
            await this.deleteCharacter(el, isNativeInput, isContentEditable);
            await this.sleep(delay * 0.5);
            typoCount++;
          }
          this.pulseCursor();
          await this.typeCharacter(el, char, isNativeInput, isContentEditable);
          this.updateCursorToCaretPosition(el, isNativeInput, isContentEditable);
          if (humanlike && delay > 0) {
            await this.sleep(delay);
            if (Math.random() < 0.05) {
              await this.sleep(200 + Math.random() * 300);
            }
          }
        }
        if (blur) {
          if (isNativeInput) {
            el.dispatchEvent(new Event("change", { bubbles: true }));
          }
          el.dispatchEvent(new FocusEvent("focusout", { bubbles: true }));
          el.dispatchEvent(new FocusEvent("blur", { bubbles: false }));
          el.blur();
        }
        this.hideCursorAfter(4000);
        this.respond(responseId, true, {
          typed: text,
          typos: typoCount,
          elementType: isContentEditable ? "contenteditable" : tagName,
          focusMode
        });
      } catch (err) {
        this.respond(responseId, false, null, err.message);
      }
    }
    async focusElement(el, mode, x, y) {
      if (mode === "direct") {
        el.focus();
        el.dispatchEvent(new FocusEvent("focusin", { bubbles: true }));
        el.dispatchEvent(new FocusEvent("focus", { bubbles: false }));
        return;
      }
      if (mode === "keyboard") {
        if (document.activeElement && document.activeElement !== document.body) {
          const prev = document.activeElement;
          prev.dispatchEvent(new KeyboardEvent("keydown", {
            key: "Tab",
            code: "Tab",
            bubbles: true
          }));
          prev.dispatchEvent(new FocusEvent("focusout", { bubbles: true }));
          prev.dispatchEvent(new FocusEvent("blur", { bubbles: false }));
        }
        el.focus();
        el.dispatchEvent(new FocusEvent("focusin", { bubbles: true }));
        el.dispatchEvent(new FocusEvent("focus", { bubbles: false }));
        el.dispatchEvent(new KeyboardEvent("keyup", { key: "Tab", code: "Tab", bubbles: true }));
        return;
      }
      const mouseOpts = {
        bubbles: true,
        cancelable: true,
        clientX: x,
        clientY: y
      };
      el.dispatchEvent(new MouseEvent("mouseenter", { ...mouseOpts, bubbles: false }));
      el.dispatchEvent(new MouseEvent("mouseover", mouseOpts));
      el.dispatchEvent(new MouseEvent("mousemove", mouseOpts));
      await this.sleep(10);
      el.dispatchEvent(new MouseEvent("mousedown", { ...mouseOpts, button: 0 }));
      el.dispatchEvent(new FocusEvent("focusin", { bubbles: true }));
      el.dispatchEvent(new FocusEvent("focus", { bubbles: false }));
      el.focus();
      await this.sleep(10);
      el.dispatchEvent(new MouseEvent("mouseup", { ...mouseOpts, button: 0 }));
      el.dispatchEvent(new MouseEvent("click", { ...mouseOpts, button: 0 }));
    }
    async clearElement(el, isNativeInput, isContentEditable) {
      if (isNativeInput) {
        const input = el;
        try {
          input.select();
        } catch {}
        await this.sleep(10);
        el.dispatchEvent(new KeyboardEvent("keydown", {
          key: "Backspace",
          code: "Backspace",
          bubbles: true
        }));
        el.dispatchEvent(new InputEvent("beforeinput", {
          bubbles: true,
          cancelable: true,
          inputType: "deleteContentBackward"
        }));
        this.setNativeValue(input, "");
        el.dispatchEvent(new InputEvent("input", {
          bubbles: true,
          inputType: "deleteContentBackward"
        }));
        el.dispatchEvent(new KeyboardEvent("keyup", {
          key: "Backspace",
          code: "Backspace",
          bubbles: true
        }));
      } else if (isContentEditable) {
        const selection = window.getSelection();
        const range = document.createRange();
        range.selectNodeContents(el);
        selection?.removeAllRanges();
        selection?.addRange(range);
        await this.sleep(10);
        el.dispatchEvent(new KeyboardEvent("keydown", {
          key: "Backspace",
          code: "Backspace",
          bubbles: true
        }));
        el.dispatchEvent(new InputEvent("beforeinput", {
          bubbles: true,
          cancelable: true,
          inputType: "deleteContentBackward"
        }));
        document.execCommand("delete", false);
        el.dispatchEvent(new InputEvent("input", {
          bubbles: true,
          inputType: "deleteContentBackward"
        }));
        el.dispatchEvent(new KeyboardEvent("keyup", {
          key: "Backspace",
          code: "Backspace",
          bubbles: true
        }));
      }
    }
    async typeCharacter(el, char, isNativeInput, isContentEditable) {
      const code2 = this.getKeyCode(char);
      const isShift = char !== char.toLowerCase() && char === char.toUpperCase();
      el.dispatchEvent(new KeyboardEvent("keydown", {
        key: char,
        code: code2,
        bubbles: true,
        shiftKey: isShift
      }));
      const beforeInputEvent = new InputEvent("beforeinput", {
        bubbles: true,
        cancelable: true,
        inputType: "insertText",
        data: char
      });
      const allowed = el.dispatchEvent(beforeInputEvent);
      if (allowed) {
        if (isNativeInput) {
          const input = el;
          if (this.supportsSelection(input)) {
            const start = input.selectionStart ?? input.value.length;
            const end = input.selectionEnd ?? input.value.length;
            const newValue = input.value.slice(0, start) + char + input.value.slice(end);
            this.setNativeValue(input, newValue);
            input.selectionStart = input.selectionEnd = start + 1;
          } else {
            const typed = (this.typedText.get(input) ?? input.value) + char;
            this.typedText.set(input, typed);
            this.setNativeValue(input, typed);
          }
        } else if (isContentEditable) {
          document.execCommand("insertText", false, char);
        }
        el.dispatchEvent(new InputEvent("input", {
          bubbles: true,
          inputType: "insertText",
          data: char
        }));
      }
      el.dispatchEvent(new KeyboardEvent("keyup", {
        key: char,
        code: code2,
        bubbles: true,
        shiftKey: isShift
      }));
    }
    async deleteCharacter(el, isNativeInput, isContentEditable) {
      el.dispatchEvent(new KeyboardEvent("keydown", {
        key: "Backspace",
        code: "Backspace",
        bubbles: true
      }));
      const beforeInputEvent = new InputEvent("beforeinput", {
        bubbles: true,
        cancelable: true,
        inputType: "deleteContentBackward"
      });
      const allowed = el.dispatchEvent(beforeInputEvent);
      if (allowed) {
        if (isNativeInput) {
          const input = el;
          if (this.supportsSelection(input)) {
            const start = input.selectionStart ?? input.value.length;
            const end = input.selectionEnd ?? input.value.length;
            if (start === end && start > 0) {
              const newValue = input.value.slice(0, start - 1) + input.value.slice(end);
              this.setNativeValue(input, newValue);
              input.selectionStart = input.selectionEnd = start - 1;
            } else if (start !== end) {
              const newValue = input.value.slice(0, start) + input.value.slice(end);
              this.setNativeValue(input, newValue);
              input.selectionStart = input.selectionEnd = start;
            }
          } else {
            const typed = this.typedText.get(input) ?? input.value;
            if (typed.length > 0) {
              this.typedText.set(input, typed.slice(0, -1));
              this.setNativeValue(input, typed.slice(0, -1));
            }
          }
        } else if (isContentEditable) {
          document.execCommand("delete", false);
        }
        el.dispatchEvent(new InputEvent("input", {
          bubbles: true,
          inputType: "deleteContentBackward"
        }));
      }
      el.dispatchEvent(new KeyboardEvent("keyup", {
        key: "Backspace",
        code: "Backspace",
        bubbles: true
      }));
    }
    supportsSelection(el) {
      try {
        if (el.tagName === "TEXTAREA")
          return true;
        const type = el.type;
        const noSelection = ["email", "number", "date", "datetime-local", "month", "time", "week"];
        return !noSelection.includes(type);
      } catch {
        return false;
      }
    }
    setNativeValue(el, value) {
      const prototype = el.tagName === "TEXTAREA" ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
      const nativeSetter = Object.getOwnPropertyDescriptor(prototype, "value")?.set;
      if (nativeSetter) {
        nativeSetter.call(el, value);
      } else {
        el.value = value;
      }
    }
    getAdjacentKeys() {
      return {
        a: ["s", "q", "w", "z"],
        b: ["v", "g", "h", "n"],
        c: ["x", "d", "f", "v"],
        d: ["s", "e", "r", "f", "c", "x"],
        e: ["w", "r", "d", "s"],
        f: ["d", "r", "t", "g", "v", "c"],
        g: ["f", "t", "y", "h", "b", "v"],
        h: ["g", "y", "u", "j", "n", "b"],
        i: ["u", "o", "k", "j"],
        j: ["h", "u", "i", "k", "m", "n"],
        k: ["j", "i", "o", "l", "m"],
        l: ["k", "o", "p"],
        m: ["n", "j", "k"],
        n: ["b", "h", "j", "m"],
        o: ["i", "p", "l", "k"],
        p: ["o", "l"],
        q: ["w", "a"],
        r: ["e", "t", "f", "d"],
        s: ["a", "w", "e", "d", "x", "z"],
        t: ["r", "y", "g", "f"],
        u: ["y", "i", "j", "h"],
        v: ["c", "f", "g", "b"],
        w: ["q", "e", "s", "a"],
        x: ["z", "s", "d", "c"],
        y: ["t", "u", "h", "g"],
        z: ["a", "s", "x"]
      };
    }
    getHiddenReason(el) {
      if (isOffCanvas(el)) {
        return "positioned off-canvas (e.g. left:-9999px) — rendered but not reachable by a user";
      }
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 && rect.height === 0) {
        return "zero-size bounding rect (element not rendered or in hidden container)";
      }
      const style = getComputedStyle(el);
      if (style.display === "none") {
        return "display: none";
      }
      if (style.visibility === "hidden") {
        return "visibility: hidden";
      }
      if (style.opacity === "0") {
        return "opacity: 0";
      }
      const hiddenAncestor = el.closest('[hidden], [aria-hidden="true"]');
      if (hiddenAncestor) {
        return `ancestor has hidden attribute: ${hiddenAncestor.tagName.toLowerCase()}${hiddenAncestor.id ? "#" + hiddenAncestor.id : ""}`;
      }
      if (el.offsetParent === null && style.position !== "fixed" && el.tagName !== "BODY" && el.tagName !== "HTML") {
        return "offsetParent is null (likely hidden ancestor)";
      }
      return null;
    }
    async performRealisticClick(payload2, responseId) {
      let el = null;
      let targetDesc = "";
      if (payload2.ref) {
        const result = refRegistry.resolveWithStatus(payload2.ref);
        el = result.element;
        targetDesc = `@${payload2.ref}`;
        if (el) {
          stats.refsResolved++;
        } else {
          stats.refsStale++;
          const errorMsg = refFailureMessage(payload2.ref, result.status);
          this.respond(responseId, false, null, errorMsg);
          return;
        }
      } else if (payload2.selector) {
        el = resolveSelector(payload2.selector);
        targetDesc = payload2.selector;
      }
      if (!el) {
        this.respond(responseId, false, null, elementNotFoundMessage(targetDesc));
        return;
      }
      const hiddenReason = this.getHiddenReason(el);
      if (hiddenReason) {
        this.respond(responseId, false, null, `Element "${targetDesc}" is not visible: ${hiddenReason}`);
        return;
      }
      try {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
        await this.sleep(100);
        const rect = el.getBoundingClientRect();
        const x = rect.left + rect.width / 2;
        const y = rect.top + rect.height / 2;
        const mouseOpts = {
          bubbles: true,
          cancelable: true,
          clientX: x,
          clientY: y,
          button: 0
        };
        const elementLabel = this.getElementLabel(el);
        this.showCursor(x, y, "\uD83D\uDC46");
        this.showSubtitle(`Clicking ${elementLabel}`, 4000);
        await this.sleep(100);
        const pointerOpts = { ...mouseOpts, pointerId: 1, pointerType: "mouse", isPrimary: true };
        el.dispatchEvent(new PointerEvent("pointerover", pointerOpts));
        el.dispatchEvent(new PointerEvent("pointerenter", { ...pointerOpts, bubbles: false }));
        el.dispatchEvent(new MouseEvent("mouseover", mouseOpts));
        el.dispatchEvent(new MouseEvent("mouseenter", { ...mouseOpts, bubbles: false }));
        el.dispatchEvent(new PointerEvent("pointermove", pointerOpts));
        el.dispatchEvent(new MouseEvent("mousemove", mouseOpts));
        await this.sleep(10);
        this.pulseCursor();
        const compat = el.dispatchEvent(new PointerEvent("pointerdown", { ...pointerOpts, buttons: 1 }));
        if (compat)
          el.dispatchEvent(new MouseEvent("mousedown", { ...mouseOpts, buttons: 1 }));
        if (el.tabIndex >= 0 || ["INPUT", "TEXTAREA", "SELECT", "BUTTON", "A"].includes(el.tagName)) {
          el.dispatchEvent(new FocusEvent("focusin", { bubbles: true }));
          el.dispatchEvent(new FocusEvent("focus", { bubbles: false }));
          el.focus();
        }
        await this.sleep(10);
        el.dispatchEvent(new PointerEvent("pointerup", { ...pointerOpts, buttons: 0 }));
        if (compat)
          el.dispatchEvent(new MouseEvent("mouseup", mouseOpts));
        el.dispatchEvent(new MouseEvent("click", mouseOpts));
        this.hideCursorAfter(4000);
        this.respond(responseId, true, { clicked: payload2.selector });
      } catch (err) {
        this.respond(responseId, false, null, err.message);
      }
    }
    async performKey(payload2, responseId) {
      const {
        key,
        selector,
        ref,
        ctrlKey,
        shiftKey,
        altKey,
        metaKey,
        repeat = 1
      } = payload2;
      try {
        let target = null;
        let targetDesc = "";
        if (ref) {
          const result = refRegistry.resolveWithStatus(ref);
          target = result.element;
          targetDesc = `@${ref}`;
          if (target) {
            stats.refsResolved++;
            target.focus();
          } else {
            stats.refsStale++;
            const errorMsg = refFailureMessage(ref, result.status);
            this.respond(responseId, false, null, errorMsg);
            return;
          }
        } else if (selector) {
          target = resolveSelector(selector);
          targetDesc = selector;
          if (!target) {
            this.respond(responseId, false, null, elementNotFoundMessage(selector));
            return;
          }
          target.focus();
        } else {
          target = document.activeElement || document.body;
          targetDesc = "activeElement";
        }
        const modifiers = [];
        if (ctrlKey)
          modifiers.push({ key: "Control", code: "ControlLeft" });
        if (shiftKey)
          modifiers.push({ key: "Shift", code: "ShiftLeft" });
        if (altKey)
          modifiers.push({ key: "Alt", code: "AltLeft" });
        if (metaKey)
          modifiers.push({ key: "Meta", code: "MetaLeft" });
        for (let i = modifiers.length - 1;i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [modifiers[i], modifiers[j]] = [modifiers[j], modifiers[i]];
        }
        const eventOpts = {
          bubbles: true,
          cancelable: true,
          ctrlKey: !!ctrlKey,
          shiftKey: !!shiftKey,
          altKey: !!altKey,
          metaKey: !!metaKey
        };
        const code2 = this.getKeyCode(key);
        const modStr = [
          ctrlKey && "Ctrl",
          shiftKey && "Shift",
          altKey && "Alt",
          metaKey && "Cmd"
        ].filter(Boolean).join("+");
        const keyLabel = modStr ? `${modStr}+${key}` : key;
        const targetRect = target.getBoundingClientRect();
        const targetCenterX = targetRect.left + targetRect.width / 2;
        const targetCenterY = targetRect.top + targetRect.height / 2;
        this.showCursor(targetCenterX, targetCenterY, "⌨️");
        this.showSubtitle(`Pressing ${keyLabel}${repeat > 1 ? ` ×${repeat}` : ""}`, 4000);
        for (const mod of modifiers) {
          target.dispatchEvent(new KeyboardEvent("keydown", {
            ...eventOpts,
            key: mod.key,
            code: mod.code
          }));
          await this.sleep(10 + Math.random() * 20);
        }
        for (let i = 0;i < repeat; i++) {
          const isRepeat = i > 0;
          target.dispatchEvent(new KeyboardEvent("keydown", {
            ...eventOpts,
            key,
            code: code2,
            repeat: isRepeat
          }));
          if (key.length === 1) {
            target.dispatchEvent(new KeyboardEvent("keypress", {
              ...eventOpts,
              key,
              code: code2,
              charCode: key.charCodeAt(0)
            }));
          }
          if (isRepeat) {
            await this.sleep(30 + Math.random() * 20);
          }
        }
        target.dispatchEvent(new KeyboardEvent("keyup", {
          ...eventOpts,
          key,
          code: code2
        }));
        const releaseOrder = [...modifiers].reverse();
        for (const mod of releaseOrder) {
          await this.sleep(10 + Math.random() * 20);
          target.dispatchEvent(new KeyboardEvent("keyup", {
            ...eventOpts,
            key: mod.key,
            code: mod.code
          }));
        }
        this.hideCursorAfter(4000);
        this.respond(responseId, true, {
          key,
          modifiers: { ctrlKey, shiftKey, altKey, metaKey },
          repeat,
          target: selector || "activeElement"
        });
      } catch (err) {
        this.respond(responseId, false, null, err.message);
      }
    }
    getKeyCode(key) {
      return keyToCode(key);
    }
    getElementLabel(el) {
      const text = el.textContent?.trim().slice(0, 30);
      const ariaLabel = el.getAttribute("aria-label");
      const title = el.getAttribute("title");
      const placeholder = el.placeholder;
      const name = el.name;
      const id = el.id;
      const tagName = el.tagName.toLowerCase();
      if (ariaLabel)
        return `"${ariaLabel}"`;
      if (title)
        return `"${title}"`;
      if (text && text.length > 0 && text.length < 30)
        return `"${text}"`;
      if (placeholder)
        return `${tagName} "${placeholder}"`;
      if (name)
        return `${tagName} [${name}]`;
      if (id)
        return `#${id}`;
      return tagName;
    }
    sleep(ms) {
      return new Promise((resolve) => setTimeout(resolve, ms));
    }
    ensureCursorOverlay() {
      if (!this.cursorOverlay) {
        this.cursorOverlay = document.createElement("div");
        this.cursorOverlay.id = "haltija-cursor";
        this.cursorOverlay.dataset.haltija = "overlay";
        this.cursorOverlay.style.cssText = `
        position: absolute;
        z-index: 1073741824;
        pointer-events: none;
        font-size: 64px;
        line-height: 1;
        transform: translate(-50%, -10%);
        transition: left 0.3s ease-out, top 0.3s ease-out, opacity 0.5s ease-out, filter 0.15s ease-out;
        opacity: 0;
        filter: drop-shadow(0 0 0px transparent);
        user-select: none;
      `;
        this.cursorOverlay.textContent = "\uD83D\uDC46";
      }
      document.body.appendChild(this.cursorOverlay);
      return this.cursorOverlay;
    }
    ensureSubtitleOverlay() {
      if (!this.subtitleOverlay) {
        this.subtitleOverlay = document.createElement("div");
        this.subtitleOverlay.id = "haltija-subtitle";
        this.subtitleOverlay.dataset.haltija = "overlay";
        this.subtitleOverlay.style.cssText = `
        position: fixed;
        bottom: 80px;
        left: 50%;
        transform: translateX(-50%);
        z-index: 1073741824;
        pointer-events: none;
        background: rgba(0, 0, 0, 0.8);
        color: white;
        padding: 12px 24px;
        border-radius: 8px;
        font-family: system-ui, -apple-system, sans-serif;
        font-size: 16px;
        font-weight: 500;
        max-width: 80%;
        text-align: center;
        opacity: 0;
        transition: opacity 0.3s ease-out;
        user-select: none;
        backdrop-filter: blur(4px);
      `;
      }
      document.body.appendChild(this.subtitleOverlay);
      return this.subtitleOverlay;
    }
    showCursor(x, y, emoji = "\uD83D\uDC46", glow = false) {
      const cursor = this.ensureCursorOverlay();
      cursor.textContent = emoji;
      cursor.style.left = `${x + window.scrollX}px`;
      cursor.style.top = `${y + window.scrollY}px`;
      cursor.style.transform = emoji === "⌨️" ? "translate(-50%, 0%)" : "translate(-50%, -10%)";
      cursor.style.opacity = "1";
      if (glow) {
        cursor.style.filter = emoji === "⌨️" ? "drop-shadow(0 0 12px rgba(99, 102, 241, 0.9))" : "drop-shadow(0 0 12px rgba(239, 68, 68, 0.9))";
      } else {
        cursor.style.filter = "drop-shadow(0 0 0px transparent)";
      }
      if (this.cursorHideTimeout) {
        clearTimeout(this.cursorHideTimeout);
        this.cursorHideTimeout = null;
      }
    }
    updateCursorToCaretPosition(el, isNativeInput, isContentEditable) {
      try {
        let x, y;
        if (isContentEditable) {
          const sel = window.getSelection();
          if (sel && sel.rangeCount > 0) {
            const range = sel.getRangeAt(0);
            const caretRect = range.getBoundingClientRect();
            if (caretRect.width === 0 && caretRect.height > 0) {
              x = caretRect.left;
              y = caretRect.bottom;
            } else {
              const elRect = el.getBoundingClientRect();
              x = elRect.left + elRect.width / 2;
              y = elRect.bottom;
            }
          } else {
            return;
          }
        } else {
          const input = el;
          const caretPos = input.selectionStart ?? 0;
          const textBeforeCaret = input.value.substring(0, caretPos);
          const mirror = document.createElement("span");
          mirror.style.cssText = `
          position: absolute;
          visibility: hidden;
          white-space: pre;
          font: ${getComputedStyle(el).font};
          letter-spacing: ${getComputedStyle(el).letterSpacing};
        `;
          mirror.textContent = textBeforeCaret || "​";
          document.body.appendChild(mirror);
          const elRect = el.getBoundingClientRect();
          const mirrorWidth = mirror.getBoundingClientRect().width;
          document.body.removeChild(mirror);
          const paddingLeft = parseFloat(getComputedStyle(el).paddingLeft) || 0;
          x = Math.min(elRect.left + paddingLeft + mirrorWidth, elRect.right - 4);
          y = elRect.bottom;
        }
        this.showCursor(x, y, "⌨️");
      } catch {}
    }
    pulseCursor() {
      const cursor = this.cursorOverlay;
      if (!cursor)
        return;
      const emoji = cursor.textContent;
      const glowColor = emoji === "⌨️" ? "rgba(99, 102, 241, 0.9)" : "rgba(239, 68, 68, 0.9)";
      cursor.style.filter = `drop-shadow(0 0 16px ${glowColor})`;
      setTimeout(() => {
        if (cursor)
          cursor.style.filter = "drop-shadow(0 0 4px rgba(99, 102, 241, 0.5))";
      }, 150);
    }
    hideCursorAfter(ms) {
      if (this.cursorHideTimeout) {
        clearTimeout(this.cursorHideTimeout);
      }
      this.cursorHideTimeout = setTimeout(() => {
        if (this.cursorOverlay) {
          this.cursorOverlay.style.opacity = "0";
        }
        this.cursorHideTimeout = null;
      }, ms);
    }
    showSubtitle(text, durationMs = 2000) {
      const subtitle = this.ensureSubtitleOverlay();
      subtitle.textContent = text;
      subtitle.style.opacity = "1";
      if (this.subtitleHideTimeout) {
        clearTimeout(this.subtitleHideTimeout);
      }
      this.subtitleHideTimeout = setTimeout(() => {
        if (this.subtitleOverlay) {
          this.subtitleOverlay.style.opacity = "0";
        }
        this.subtitleHideTimeout = null;
      }, durationMs);
    }
    cleanupOverlays() {
      if (this.cursorOverlay) {
        this.cursorOverlay.remove();
        this.cursorOverlay = null;
      }
      if (this.subtitleOverlay) {
        this.subtitleOverlay.remove();
        this.subtitleOverlay = null;
      }
      if (this.cursorHideTimeout) {
        clearTimeout(this.cursorHideTimeout);
        this.cursorHideTimeout = null;
      }
      if (this.subtitleHideTimeout) {
        clearTimeout(this.subtitleHideTimeout);
        this.subtitleHideTimeout = null;
      }
    }
    handleRecordingMessage(msg2) {
      const { action: action2, payload: payload2 } = msg2;
      if (action2 === "start") {
        this.recording = {
          id: uid(),
          name: payload2?.name || "Recording",
          startTime: Date.now(),
          events: [],
          consoleEntries: []
        };
        this.serverManagedRecording = payload2?.serverManaged === true;
        this.watchEvents({
          events: [
            "click",
            "input",
            "change",
            "keydown",
            "submit",
            "focus",
            "blur"
          ]
        }, `recording-${this.recording.id}`);
        if (!this.semanticEventsEnabled) {
          this.semanticSubscription = { preset: "interactive" };
          this.startSemanticEvents();
        }
        this.isRecording = true;
        this.recordingStartTime = Date.now();
        this.recordingEvents = [];
        this.respond(msg2.id, true, {
          sessionId: this.recording.id,
          serverManaged: this.serverManagedRecording
        });
      } else if (action2 === "stop") {
        if (this.recording || this.serverManagedRecording) {
          if (this.recording) {
            this.recording.endTime = Date.now();
            this.recording.consoleEntries = [...this.consoleBuffer];
            const session = this.recording;
            this.eventWatchers.get(`recording-${session.id}`)?.();
            this.eventWatchers.delete(`recording-${session.id}`);
            this.recording = null;
          }
          this.isRecording = false;
          this.serverManagedRecording = false;
          this.recordingEvents = [];
          this.respond(msg2.id, true, { stopped: true });
        } else {
          this.respond(msg2.id, false, null, 'No active recording. Start one with `hj recording-start "<name>"`, perform the actions in the browser, then `hj recording-stop`.');
        }
      } else if (action2 === "resume") {
        console.log("[Haltija] Resuming recording session from server");
        this.serverManagedRecording = true;
        this.isRecording = true;
        this.recordingStartTime = payload2?.startTime || Date.now();
        this.recordingEvents = [];
        if (!this.semanticEventsEnabled) {
          this.semanticSubscription = { preset: "interactive" };
          this.startSemanticEvents();
        }
        this.updateRecordingUI(true);
      } else if (action2 === "replay") {
        this.replaySession(payload2.session, payload2.speed || 1, msg2.id);
      }
    }
    updateRecordingUI(recording) {
      const recordBtn = this.shadowRoot?.querySelector('[data-action="record"]');
      if (recordBtn) {
        if (recording) {
          recordBtn.textContent = "REC";
          recordBtn.classList.add("recording");
          recordBtn.setAttribute("title", "Stop recording (click to finish)");
        } else {
          recordBtn.textContent = "REC";
          recordBtn.classList.remove("recording");
          recordBtn.setAttribute("title", "Start recording");
        }
      }
    }
    handleSelectionMessage(msg2) {
      const { action: action2 } = msg2;
      if (action2 === "start") {
        this.startSelection();
        this.respond(msg2.id, true, { active: true });
      } else if (action2 === "cancel") {
        this.cancelSelection();
        this.respond(msg2.id, true, { active: false });
      } else if (action2 === "status") {
        this.respond(msg2.id, true, {
          active: this.selectionActive,
          hasResult: this.selectionResult !== null
        });
      } else if (action2 === "result") {
        if (this.selectionResult) {
          const result = this.selectionResult;
          this.clearSelection();
          this.respond(msg2.id, true, result);
        } else {
          this.respond(msg2.id, false, null, "No selection available yet. Run `hj select-start` to put the page into selection mode, ask the user to click an element, then read it with `hj select-result`.");
        }
      } else if (action2 === "clear") {
        this.clearSelection();
        this.respond(msg2.id, true, { cleared: true });
      } else {
        this.respond(msg2.id, false, null, `Unknown selection action: ${action2}. Valid actions: start, cancel, clear, status, result. Begin with \`hj select-start\`, then ask the user to select, then \`hj select-result\`.`);
      }
    }
    handleMutationsMessage(msg2) {
      const { action: action2, payload: payload2 } = msg2;
      try {
        if (action2 === "watch") {
          this.startMutationWatch(payload2);
          this.respond(msg2.id, true, { watching: true });
        } else if (action2 === "unwatch") {
          this.stopMutationWatch();
          this.respond(msg2.id, true, { watching: false });
        } else if (action2 === "status") {
          this.respond(msg2.id, true, {
            watching: this.mutationObserver !== null,
            config: this.mutationConfig
          });
        }
      } catch (err) {
        this.respond(msg2.id, false, null, err.message);
      }
    }
    startMutationWatch(config) {
      this.stopMutationWatch();
      this.mutationConfig = config;
      const root = config.root ? resolveSelector(config.root) : document.body;
      if (!root) {
        this.send("mutations", "error", {
          error: `Root element not found: ${config.root}`
        });
        return;
      }
      const preset = config.preset ?? "smart";
      let presetRules;
      if (preset === "smart") {
        const detected = detectFramework();
        const detectedRules = detected.map((p) => FILTER_PRESETS[p]);
        presetRules = mergeFilterRules(FILTER_PRESETS.smart, ...detectedRules);
        this.send("mutations", "detected", { frameworks: detected });
      } else {
        presetRules = FILTER_PRESETS[preset];
      }
      this.mutationFilterRules = mergeFilterRules(presetRules, config.filters);
      const debounceMs = config.debounce ?? 100;
      this.mutationObserver = new MutationObserver((mutations) => {
        this.pendingMutations.push(...mutations);
        if (this.mutationDebounceTimer) {
          clearTimeout(this.mutationDebounceTimer);
        }
        this.mutationDebounceTimer = setTimeout(() => {
          this.flushMutations();
        }, debounceMs);
      });
      const observerOptions = {
        childList: config.childList ?? true,
        attributes: config.attributes ?? true,
        characterData: config.characterData ?? false,
        subtree: config.subtree ?? true,
        attributeOldValue: config.attributes ?? true,
        characterDataOldValue: config.characterData ?? false
      };
      this.mutationObserver.observe(root, observerOptions);
      if (config.pierceShadow) {
        this.attachShadowObservers(root, observerOptions, debounceMs);
      }
      this.send("mutations", "started", {
        config,
        shadowRoots: this.shadowObservers.size
      });
    }
    attachShadowObservers(root, options, debounceMs) {
      const attachToShadowRoot = (shadowRoot) => {
        if (this.shadowObservers.has(shadowRoot))
          return;
        const observer = new MutationObserver((mutations) => {
          this.pendingMutations.push(...mutations);
          if (this.mutationDebounceTimer) {
            clearTimeout(this.mutationDebounceTimer);
          }
          this.mutationDebounceTimer = setTimeout(() => {
            this.flushMutations();
          }, debounceMs);
        });
        observer.observe(shadowRoot, options);
        this.shadowObservers.set(shadowRoot, observer);
        for (const el of shadowRoot.querySelectorAll("*")) {
          if (el.shadowRoot) {
            attachToShadowRoot(el.shadowRoot);
          }
        }
      };
      for (const el of root.querySelectorAll("*")) {
        if (el.shadowRoot) {
          attachToShadowRoot(el.shadowRoot);
        }
      }
      if (root.shadowRoot) {
        attachToShadowRoot(root.shadowRoot);
      }
    }
    checkNewElementsForShadowRoots(mutations) {
      if (!this.mutationConfig?.pierceShadow)
        return;
      const debounceMs = this.mutationConfig.debounce ?? 100;
      const options = {
        childList: this.mutationConfig.childList ?? true,
        attributes: this.mutationConfig.attributes ?? true,
        characterData: this.mutationConfig.characterData ?? false,
        subtree: this.mutationConfig.subtree ?? true,
        attributeOldValue: this.mutationConfig.attributes ?? true,
        characterDataOldValue: this.mutationConfig.characterData ?? false
      };
      for (const mutation of mutations) {
        for (const node of mutation.addedNodes) {
          if (node.nodeType === Node.ELEMENT_NODE) {
            const el = node;
            if (el.shadowRoot) {
              this.attachShadowObservers(el, options, debounceMs);
            }
            for (const child of el.querySelectorAll("*")) {
              if (child.shadowRoot) {
                this.attachShadowObservers(child, options, debounceMs);
              }
            }
          }
        }
      }
    }
    stopMutationWatch() {
      if (this.mutationObserver) {
        this.mutationObserver.disconnect();
        this.mutationObserver = null;
      }
      for (const observer of this.shadowObservers.values()) {
        observer.disconnect();
      }
      this.shadowObservers.clear();
      if (this.mutationDebounceTimer) {
        clearTimeout(this.mutationDebounceTimer);
        this.mutationDebounceTimer = null;
      }
      this.pendingMutations = [];
      this.mutationConfig = null;
      this.mutationFilterRules = null;
    }
    flushMutations() {
      if (this.pendingMutations.length === 0)
        return;
      const mutations = this.pendingMutations;
      this.pendingMutations = [];
      this.checkNewElementsForShadowRoots(mutations);
      const rules = this.mutationFilterRules || {};
      let added = 0;
      let removed = 0;
      let attributeChanges = 0;
      let textChanges = 0;
      let ignored = 0;
      const notable = [];
      for (const m of mutations) {
        if (m.type === "childList") {
          for (const node of m.addedNodes) {
            if (node.nodeType === Node.ELEMENT_NODE) {
              const el = node;
              if (shouldIgnoreElement(el, rules)) {
                ignored++;
                continue;
              }
              if (!matchesOnlyFilter(el, rules)) {
                ignored++;
                continue;
              }
              added++;
              const hasId = !!el.id;
              const isSignificant = [
                "DIALOG",
                "MODAL",
                "FORM",
                "BUTTON",
                "A",
                "INPUT",
                "SELECT",
                "TEXTAREA"
              ].includes(el.tagName);
              const isCustomElement = el.tagName.includes("-");
              const classes = el.className?.toString().split(/\s+/).filter(Boolean) || [];
              const { interesting: interestingClasses } = filterClasses(classes, rules);
              const hasInterestingClasses = interestingClasses.length > 0;
              const hasInterestingAttrs = Array.from(el.attributes).some((attr) => isInterestingAttribute(attr.name, rules));
              if (hasId || isSignificant || isCustomElement || hasInterestingClasses || hasInterestingAttrs) {
                const mutation = {
                  type: "added",
                  selector: getSelector(el),
                  tagName: el.tagName.toLowerCase(),
                  id: el.id || undefined,
                  className: interestingClasses.length > 0 ? interestingClasses.join(" ") : classes.slice(0, 3).join(" ") || undefined
                };
                notable.push(mutation);
              }
            }
          }
          for (const node of m.removedNodes) {
            if (node.nodeType === Node.ELEMENT_NODE) {
              const el = node;
              if (shouldIgnoreElement(el, rules)) {
                ignored++;
                continue;
              }
              removed++;
              const hasId = !!el.id;
              const isSignificant = [
                "DIALOG",
                "MODAL",
                "FORM",
                "BUTTON",
                "A",
                "INPUT",
                "SELECT",
                "TEXTAREA"
              ].includes(el.tagName);
              const isCustomElement = el.tagName.includes("-");
              if (hasId || isSignificant || isCustomElement) {
                notable.push({
                  type: "removed",
                  selector: getSelector(el),
                  tagName: el.tagName.toLowerCase(),
                  id: el.id || undefined,
                  className: el.className?.toString().split(/\s+/).slice(0, 3).join(" ") || undefined
                });
              }
            }
          }
        } else if (m.type === "attributes") {
          const el = m.target;
          const attrName = m.attributeName || "";
          if (shouldIgnoreElement(el, rules)) {
            ignored++;
            continue;
          }
          if (rules.ignoreAttributes?.some((pattern) => attrName.startsWith(pattern) || attrName === pattern)) {
            ignored++;
            continue;
          }
          if (attrName === "class") {
            const oldClasses = (m.oldValue || "").split(/\s+/).filter(Boolean);
            const newClasses = (el.className?.toString() || "").split(/\s+/).filter(Boolean);
            const addedClasses = newClasses.filter((c) => !oldClasses.includes(c));
            const removedClasses = oldClasses.filter((c) => !newClasses.includes(c));
            const { interesting: addedInteresting, ignored: addedIgnored } = filterClasses(addedClasses, rules);
            const { interesting: removedInteresting, ignored: removedIgnored } = filterClasses(removedClasses, rules);
            if (addedClasses.length === addedIgnored.length && removedClasses.length === removedIgnored.length) {
              ignored++;
              continue;
            }
            attributeChanges++;
            if (addedInteresting.length > 0 || removedInteresting.length > 0) {
              notable.push({
                type: "attribute",
                selector: getSelector(el),
                tagName: el.tagName.toLowerCase(),
                id: el.id || undefined,
                attribute: "class",
                oldValue: removedInteresting.length > 0 ? `-${removedInteresting.join(" -")}` : undefined,
                newValue: addedInteresting.length > 0 ? `+${addedInteresting.join(" +")}` : undefined
              });
            }
          } else {
            attributeChanges++;
            const isInteresting = isInterestingAttribute(attrName, rules);
            if (isInteresting) {
              notable.push({
                type: "attribute",
                selector: getSelector(el),
                tagName: el.tagName.toLowerCase(),
                id: el.id || undefined,
                attribute: attrName,
                oldValue: m.oldValue || undefined,
                newValue: el.getAttribute(attrName) || undefined
              });
            }
          }
        } else if (m.type === "characterData") {
          textChanges++;
        }
      }
      if (added === 0 && removed === 0 && attributeChanges === 0 && textChanges === 0) {
        return;
      }
      const batch = {
        timestamp: Date.now(),
        count: mutations.length,
        summary: { added, removed, attributeChanges, textChanges },
        notable: notable.slice(0, 20)
      };
      if (ignored > 0) {
        batch.ignored = ignored;
      }
      this.send("mutations", "batch", batch);
    }
    watchEvents(req, watchId) {
      const target = req.selector ? resolveSelector(req.selector) : document;
      if (!target) {
        this.respond(watchId, false, null, `Element not found: ${req.selector}`);
        return;
      }
      const handlers = [];
      for (const eventType of req.events) {
        const handler = (e) => {
          const recorded = this.recordEvent(e);
          this.send("events", "captured", recorded);
          if (this.recording) {
            this.recording.events.push(recorded);
          }
        };
        target.addEventListener(eventType, handler, {
          capture: req.capture,
          passive: req.passive
        });
        handlers.push([eventType, handler]);
      }
      this.eventWatchers.set(watchId, () => {
        for (const [type, handler] of handlers) {
          target.removeEventListener(type, handler);
        }
      });
      this.respond(watchId, true, { watchId });
    }
    recordEvent(e) {
      const target = e.target;
      const recorded = {
        type: e.type,
        timestamp: Date.now(),
        target: {
          selector: getSelector(target),
          tagName: target.tagName?.toLowerCase() || "",
          id: target.id || undefined,
          className: target.className?.toString() || undefined,
          textContent: target.textContent?.slice(0, 100) || undefined,
          value: target.value || undefined
        }
      };
      if (e instanceof MouseEvent) {
        recorded.position = {
          x: e.pageX,
          y: e.pageY,
          clientX: e.clientX,
          clientY: e.clientY
        };
        recorded.modifiers = {
          alt: e.altKey,
          ctrl: e.ctrlKey,
          meta: e.metaKey,
          shift: e.shiftKey
        };
      }
      if (e instanceof KeyboardEvent) {
        recorded.key = e.key;
        recorded.code = e.code;
        recorded.modifiers = {
          alt: e.altKey,
          ctrl: e.ctrlKey,
          meta: e.metaKey,
          shift: e.shiftKey
        };
      }
      if (e.type === "input" || e.type === "change") {
        recorded.value = e.target.value;
      }
      return recorded;
    }
    clearEventWatchers() {
      this.eventWatchers.forEach((unwatch) => unwatch());
      this.eventWatchers.clear();
    }
    dispatchSyntheticEvent(req, responseId) {
      const el = resolveSelector(req.selector);
      if (!el) {
        this.respond(responseId, false, null, `Element not found: ${req.selector}`);
        return;
      }
      try {
        const opts = req.options || {};
        let event;
        if (req.event === "click" || req.event === "mousedown" || req.event === "mouseup") {
          event = new MouseEvent(req.event, {
            bubbles: opts.bubbles ?? true,
            cancelable: opts.cancelable ?? true,
            clientX: opts.clientX,
            clientY: opts.clientY,
            button: opts.button ?? 0
          });
        } else if (req.event === "keydown" || req.event === "keyup" || req.event === "keypress") {
          event = new KeyboardEvent(req.event, {
            bubbles: opts.bubbles ?? true,
            cancelable: opts.cancelable ?? true,
            key: opts.key,
            code: opts.code,
            altKey: opts.altKey,
            ctrlKey: opts.ctrlKey,
            metaKey: opts.metaKey,
            shiftKey: opts.shiftKey
          });
        } else if (req.event === "input") {
          if (opts.value !== undefined && "value" in el) {
            el.value = opts.value;
          }
          event = new InputEvent(req.event, {
            bubbles: opts.bubbles ?? true,
            cancelable: opts.cancelable ?? true,
            inputType: opts.inputType || "insertText",
            data: opts.value
          });
        } else if (req.event === "focus") {
          el.focus();
          this.respond(responseId, true);
          return;
        } else if (req.event === "blur") {
          el.blur();
          this.respond(responseId, true);
          return;
        } else {
          event = new CustomEvent(req.event, {
            bubbles: opts.bubbles ?? true,
            cancelable: opts.cancelable ?? true,
            detail: opts.detail
          });
        }
        el.dispatchEvent(event);
        this.respond(responseId, true);
      } catch (err) {
        this.respond(responseId, false, null, err.message);
      }
    }
    async replaySession(session, speed, responseId) {
      const events = session.events;
      let lastTime = events[0]?.timestamp || 0;
      for (const event of events) {
        const delay = (event.timestamp - lastTime) / speed;
        lastTime = event.timestamp;
        if (delay > 0) {
          await new Promise((r) => setTimeout(r, delay));
        }
        await new Promise((resolve) => {
          this.dispatchSyntheticEvent({
            selector: event.target.selector,
            event: event.type,
            options: {
              clientX: event.position?.clientX,
              clientY: event.position?.clientY,
              key: event.key,
              code: event.code,
              altKey: event.modifiers?.alt,
              ctrlKey: event.modifiers?.ctrl,
              metaKey: event.modifiers?.meta,
              shiftKey: event.modifiers?.shift,
              value: event.value
            }
          }, uid());
          resolve();
        });
      }
      this.respond(responseId, true);
    }
    interceptDialogs() {
      this.originalDialogs.alert = window.alert.bind(window);
      this.originalDialogs.confirm = window.confirm.bind(window);
      this.originalDialogs.prompt = window.prompt.bind(window);
      const self = this;
      const announce = (type, msg2, outcome) => {
        const info = self.originalConsole.info ?? console.info;
        const shown = msg2.length > 80 ? msg2.slice(0, 77) + "..." : msg2;
        info.call(console, `[haltija] intercepted ${type}(${JSON.stringify(shown)}) and ${outcome}: the dev channel answers native dialogs so an agent driving the page is never blocked by one. To show dialogs instead: hj dialog-configure --alert show (or --confirm / --prompt show).`);
      };
      window.alert = function(message) {
        if (self._inHaltijaUI)
          return self.originalDialogs.alert(message);
        const msg2 = String(message ?? "");
        const shown = self.dialogPolicy.alert === "show";
        const entry = { type: "alert", message: msg2, response: undefined, shown, timestamp: Date.now() };
        self.dialogHistory.push(entry);
        if (self.dialogHistory.length > 50)
          self.dialogHistory = self.dialogHistory.slice(-25);
        self.send("dialog", "opened", { type: "alert", message: msg2, shown, windowId: self.windowId });
        if (shown)
          return self.originalDialogs.alert(message);
        announce("alert", msg2, "did not show it");
      };
      window.confirm = function(message) {
        if (self._inHaltijaUI)
          return self.originalDialogs.confirm(message);
        const msg2 = String(message ?? "");
        const shown = self.dialogPolicy.confirm === "show";
        const accept = shown ? self.originalDialogs.confirm(message) : self.dialogPolicy.confirm === "accept";
        const entry = { type: "confirm", message: msg2, response: accept, shown, timestamp: Date.now() };
        self.dialogHistory.push(entry);
        if (self.dialogHistory.length > 50)
          self.dialogHistory = self.dialogHistory.slice(-25);
        self.send("dialog", "opened", {
          type: "confirm",
          message: msg2,
          response: accept,
          shown,
          windowId: self.windowId
        });
        if (shown)
          return accept;
        announce("confirm", msg2, `answered ${accept ? "OK" : "Cancel"} without showing it`);
        return accept;
      };
      window.prompt = function(message, defaultValue) {
        if (self._inHaltijaUI)
          return self.originalDialogs.prompt(message, defaultValue);
        const msg2 = String(message ?? "");
        const policy = self.dialogPolicy.prompt;
        const shown = policy === "show";
        const response = shown ? self.originalDialogs.prompt(message, defaultValue) : policy === "dismiss" ? null : policy.response;
        const entry = { type: "prompt", message: msg2, defaultValue, response, shown, timestamp: Date.now() };
        self.dialogHistory.push(entry);
        if (self.dialogHistory.length > 50)
          self.dialogHistory = self.dialogHistory.slice(-25);
        self.send("dialog", "opened", {
          type: "prompt",
          message: msg2,
          defaultValue,
          response,
          shown,
          windowId: self.windowId
        });
        if (shown)
          return response;
        announce("prompt", msg2, `answered ${response === null ? "Cancel" : JSON.stringify(response)} without showing it`);
        return response;
      };
    }
    restoreDialogs() {
      if (this.originalDialogs.alert)
        window.alert = this.originalDialogs.alert;
      if (this.originalDialogs.confirm)
        window.confirm = this.originalDialogs.confirm;
      if (this.originalDialogs.prompt)
        window.prompt = this.originalDialogs.prompt;
      this.originalDialogs = {};
    }
    serializeConsoleArg(arg) {
      try {
        return JSON.parse(JSON.stringify(arg, (_k, v) => v instanceof Error ? { name: v.name, message: v.message, stack: v.stack } : v));
      } catch {
        return String(arg);
      }
    }
    recordConsoleEntry(entry) {
      try {
        this.consoleBuffer.push(entry);
        if (this.consoleBuffer.length > 1000) {
          this.consoleBuffer = this.consoleBuffer.slice(-500);
        }
        if (entry.level === "error") {
          if (this.state === "connected")
            this.send("console", "error", entry);
          this.updateUI();
        }
      } catch {}
    }
    interceptConsole() {
      const levels = [
        "log",
        "info",
        "warn",
        "error",
        "debug"
      ];
      for (const level of levels) {
        this.originalConsole[level] = console[level];
        console[level] = (...args) => {
          this.originalConsole[level].apply(console, args);
          try {
            const entry = {
              level,
              args: args.map((arg) => this.serializeConsoleArg(arg)),
              timestamp: Date.now()
            };
            if (level === "error") {
              const errArg = args.find((a) => a instanceof Error);
              entry.stack = errArg?.stack || new Error().stack;
            }
            this.recordConsoleEntry(entry);
          } catch {}
        };
      }
      this.installErrorCapture();
    }
    onWindowError = null;
    onUnhandledRejection = null;
    installErrorCapture() {
      if (typeof window === "undefined" || this.errorCaptureInstalled)
        return;
      this.errorCaptureInstalled = true;
      this.onWindowError = (event) => {
        try {
          const err = event.error;
          let message;
          let stack;
          if (err instanceof Error) {
            message = `Uncaught ${err.name}: ${err.message}`;
            stack = err.stack;
          } else if (event.target?.tagName) {
            const el = event.target;
            message = `Resource failed to load: <${String(el.tagName).toLowerCase()}> ${el.src || el.href || ""}`.trim();
          } else {
            message = `Uncaught error: ${event.message || "unknown"}`;
          }
          const where = event.filename ? ` (${event.filename}:${event.lineno}:${event.colno})` : "";
          this.recordConsoleEntry({
            level: "error",
            args: [message + where],
            timestamp: Date.now(),
            stack
          });
        } catch {}
      };
      window.addEventListener("error", this.onWindowError, true);
      this.onUnhandledRejection = (event) => {
        try {
          const reason = event.reason;
          const args = reason instanceof Error ? [`Unhandled promise rejection: ${reason.name}: ${reason.message}`] : ["Unhandled promise rejection:", this.serializeConsoleArg(reason)];
          this.recordConsoleEntry({
            level: "error",
            args,
            timestamp: Date.now(),
            stack: reason instanceof Error ? reason.stack : undefined
          });
        } catch {}
      };
      window.addEventListener("unhandledrejection", this.onUnhandledRejection);
    }
    uninstallErrorCapture() {
      if (typeof window !== "undefined") {
        if (this.onWindowError)
          window.removeEventListener("error", this.onWindowError, true);
        if (this.onUnhandledRejection)
          window.removeEventListener("unhandledrejection", this.onUnhandledRejection);
      }
      this.onWindowError = null;
      this.onUnhandledRejection = null;
      this.errorCaptureInstalled = false;
    }
    restoreConsole() {
      for (const [level, fn] of Object.entries(this.originalConsole)) {
        if (fn) {
          console[level] = fn;
        }
      }
    }
  }
  function registerDevChannel() {
    if (customElements.get(TAG_NAME)) {
      currentTagName = TAG_NAME;
      return;
    }
    customElements.define(TAG_NAME, DevChannel);
    currentTagName = TAG_NAME;
    window.__haltija_resolveSelector = resolveSelector;
    window.__haltija_resolveSelectorAll = resolveSelectorAll;
    window.__haltija_isActionable = isActionable;
    window.__haltija_refRegistry = refRegistry;
  }
  registerDevChannel();
  var WIDGET_ID = "haltija-widget";
  function inject(serverUrl2 = "wss://localhost:8700/ws/browser", options) {
    const existing = document.getElementById(WIDGET_ID);
    if (existing) {
      console.log(`${LOG_PREFIX} Already injected`);
      const existingVersion = existing.getAttribute("data-version") || "0.0.0";
      if (existingVersion !== VERSION2) {
        console.log(`${LOG_PREFIX} Version mismatch (${existingVersion} -> ${VERSION2}), replacing`);
        existing.remove();
      } else if (existing.isDefunct) {
        console.log(`${LOG_PREFIX} Existing widget is defunct (killed), replacing`);
        existing.remove();
      } else {
        return existing;
      }
    }
    let resolvedServerUrl = serverUrl2;
    if (options?.token) {
      const sep = serverUrl2.includes("?") ? "&" : "?";
      resolvedServerUrl = `${serverUrl2}${sep}token=${encodeURIComponent(options.token)}`;
    }
    const el = DevChannel.elementCreator()();
    el.id = WIDGET_ID;
    el.setAttribute("server", resolvedServerUrl);
    if (options?.mode)
      el.setAttribute("mode", options.mode);
    el.setAttribute("data-version", VERSION2);
    document.body.appendChild(el);
    console.log(`${LOG_PREFIX} Injected${options?.mode === "headless" ? " (headless)" : ""}`);
    return el;
  }
  function autoInject() {
    if (typeof window === "undefined")
      return;
    const config = window.__haltija_config__;
    if (config?.autoInject !== false) {
      if (config) {
        inject(config.serverUrl || config.wsUrl, { mode: config.mode, token: config.token });
        return;
      }
    }
    try {
      const scripts = document.querySelectorAll('script[src*="component.js"]');
      for (const script of scripts) {
        const src = script.getAttribute("src");
        if (!src)
          continue;
        const url = new URL(src, location.href);
        if (url.searchParams.get("autoInject") === "true") {
          const serverUrl2 = url.searchParams.get("serverUrl") || url.searchParams.get("wsUrl");
          inject(serverUrl2 || undefined);
          return;
        }
      }
    } catch {}
  }
  if (typeof window !== "undefined") {
    window.DevChannel = DevChannel;
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", autoInject);
    } else {
      autoInject();
    }
    const existingHaltija = window.haltija || {};
    const preservedProps = {};
    for (const key of Object.keys(existingHaltija)) {
      try {
        preservedProps[key] = existingHaltija[key];
      } catch (e) {}
    }
    if (typeof existingHaltija.capturePage === "function") {
      preservedProps.capturePage = existingHaltija.capturePage;
    }
    if (typeof existingHaltija.captureElement === "function") {
      preservedProps.captureElement = existingHaltija.captureElement;
    }
    window.haltija = {
      ...preservedProps,
      stats: () => getFormattedStats(),
      copyStats: async () => {
        const formattedStats = getFormattedStats();
        const json = JSON.stringify(formattedStats, null, 2);
        try {
          await navigator.clipboard.writeText(json);
          console.log(`${LOG_PREFIX} Stats copied to clipboard!`);
          console.log(formattedStats);
          return formattedStats;
        } catch (err) {
          console.error(`${LOG_PREFIX} Failed to copy to clipboard:`, err);
          console.log(`${LOG_PREFIX} Stats:`, json);
          return formattedStats;
        }
      },
      refs: () => refRegistry.getStats(),
      clearRefs: () => {
        refRegistry.clear();
        console.log(`${LOG_PREFIX} Ref registry cleared`);
      },
      resolveRef: (ref) => refRegistry.resolve(ref),
      version: VERSION2
    };
    const getWidget = () => document.getElementById(WIDGET_ID);
    window._haltija = {
      get connected() {
        return getWidget()?.state === "connected";
      },
      get version() {
        return VERSION2;
      },
      tree: (opts) => getWidget()?.dispatchLocal("dom", "tree", opts),
      click: (refOrSelector, opts) => getWidget()?.dispatchLocal("interaction", "click", {
        ...typeof refOrSelector === "number" || /^\d+$/.test(String(refOrSelector)) ? { ref: String(refOrSelector) } : { selector: String(refOrSelector) },
        ...opts
      }),
      type: (refOrSelector, text, opts) => getWidget()?.dispatchLocal("interaction", "type", {
        ...typeof refOrSelector === "number" || /^\d+$/.test(String(refOrSelector)) ? { ref: String(refOrSelector) } : { selector: String(refOrSelector) },
        text,
        ...opts
      }),
      key: (key, opts) => getWidget()?.dispatchLocal("interaction", "key", { key, ...opts }),
      eval: (code2) => getWidget()?.dispatchLocal("debug", "eval", { code: code2 }),
      screenshot: (opts) => getWidget()?.dispatchLocal("dom", "screenshot", opts),
      events: (opts) => getWidget()?.dispatchLocal("semantic", "get", opts),
      console: (opts) => getWidget()?.dispatchLocal("console", "get", opts),
      inspect: (refOrSelector) => getWidget()?.dispatchLocal("dom", "inspect", {
        ...typeof refOrSelector === "number" || /^\d+$/.test(String(refOrSelector)) ? { ref: String(refOrSelector) } : { selector: String(refOrSelector) }
      }),
      status: () => {
        const w = getWidget();
        return { connected: w?.state === "connected", state: w?.state, windowId: w?.windowId };
      },
      get widget() {
        return getWidget();
      }
    };
  }
})();
