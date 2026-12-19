/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
/**
 * In-page probes for scripts/vpat-criteria-check.mjs. Loaded into the page
 * under test with addScriptTag; defines globalThis.__vpat. Each probe walks
 * the document and every open shadow root, because HAX draws almost
 * everything inside shadow DOM.
 */
(() => {
  const parentOf = (node) =>
    node.assignedSlot ||
    node.parentElement ||
    (node.getRootNode && node.getRootNode().host) ||
    null;

  /** every element in the document and in open shadow roots, in order */
  const deepAll = () => {
    const out = [];
    const walk = (root) => {
      const tw = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT);
      let n = tw.currentNode.nodeType === 1 ? tw.currentNode : tw.nextNode();
      while (n) {
        out.push(n);
        if (n.shadowRoot) walk(n.shadowRoot);
        n = tw.nextNode();
      }
    };
    walk(document.documentElement);
    return out;
  };
  const shadowRoots = () =>
    deepAll()
      .filter((n) => n.shadowRoot)
      .map((n) => n.shadowRoot);

  const describe = (node) => {
    if (!node || !node.localName) return "";
    const label =
      (node.getAttribute && node.getAttribute("aria-label")) ||
      (node.getAttribute && node.getAttribute("label")) ||
      (node.textContent || "").trim().replace(/\s+/g, " ").slice(0, 40);
    const r = node.getRootNode && node.getRootNode();
    const host = r && r.host;
    return (
      (host ? host.localName + " >> " : "") +
      node.localName +
      (node.id ? "#" + node.id : "") +
      (label ? ` "${label}"` : "")
    );
  };

  /** the block (all-blocks page) or top-level element a node belongs to */
  const ownerOf = (node) => {
    let top = null;
    for (let n = node; n; n = parentOf(n)) {
      if (n.closest) {
        const s = n.closest("section[data-block]");
        if (s) return s.getAttribute("data-block");
      }
      if (n.localName && n.localName.includes("-")) top = n.localName;
    }
    return top || "";
  };

  /** inside something inert or marked disabled: inactive, so WCAG exempts it */
  const inactive = (el) => {
    for (let n = el; n; n = parentOf(n)) {
      if (n.nodeType !== 1) continue;
      if (n.inert || n.getAttribute("aria-disabled") === "true") return true;
      if (n.disabled === true) return true;
    }
    return false;
  };

  const visible = (el) => {
    if (!el || !el.getBoundingClientRect) return false;
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) return false;
    if (el.checkVisibility) {
      return el.checkVisibility({
        opacityProperty: true,
        visibilityProperty: true,
      });
    }
    const cs = getComputedStyle(el);
    return cs.visibility !== "hidden" && cs.display !== "none";
  };

  /**
   * Text cut off by its own box: an element that clips (overflow hidden or
   * clip, or a line clamp) holding text, whose content is bigger than the
   * box. Visually hidden helpers (1 or 2 px boxes) are left out.
   */
  const clippedText = () => {
    const out = [];
    for (const el of deepAll()) {
      if (!visible(el)) continue;
      const cs = getComputedStyle(el);
      const clipsX = /hidden|clip/.test(cs.overflowX);
      const clipsY = /hidden|clip/.test(cs.overflowY);
      const clamp =
        cs.webkitLineClamp && cs.webkitLineClamp !== "none"
          ? cs.webkitLineClamp
          : "";
      if (!clipsX && !clipsY && !clamp) continue;
      if (el.clientWidth <= 2 || el.clientHeight <= 2) continue;
      const text = (el.innerText || el.textContent || "").trim();
      if (!text) continue;
      const overX = clipsX && el.scrollWidth > el.clientWidth + 2;
      const overY = clipsY && el.scrollHeight > el.clientHeight + 2;
      // a scroll container the reader can scroll keeps its content
      if (!overX && !overY) continue;
      if (/auto|scroll/.test(cs.overflowX + cs.overflowY)) continue;
      // only text cut off counts: a box can clip decorative overhang (a
      // drawn paper edge, a shadow) while every word inside it shows
      if (!textBeyond(el, overX, overY)) continue;
      out.push({
        owner: ownerOf(el),
        node: describe(el),
        how: [
          overX ? "width" : "",
          overY ? "height" : "",
          clamp ? "line-clamp" : "",
          cs.textOverflow === "ellipsis" ? "ellipsis" : "",
        ]
          .filter(Boolean)
          .join("+"),
        text: text.replace(/\s+/g, " ").slice(0, 60),
      });
    }
    return out;
  };

  /** does any text inside el (shadow roots and slots included) reach past
   * its box on a clipped axis */
  const textBeyond = (el, x, y) => {
    const box = el.getBoundingClientRect();
    let checked = 0;
    const range = document.createRange();
    const walk = (node) => {
      if (checked > 800) return false;
      if (node.nodeType === 3) {
        if (!node.textContent.trim()) return false;
        checked++;
        range.selectNodeContents(node);
        for (const r of range.getClientRects()) {
          if (r.width < 1 || r.height < 1) continue;
          if (x && (r.right > box.right + 2 || r.left < box.left - 2))
            return true;
          if (y && (r.bottom > box.bottom + 2 || r.top < box.top - 2))
            return true;
        }
        return false;
      }
      if (node.nodeType === 1) {
        if (/^(style|script|template)$/.test(node.localName)) return false;
        // decoration hidden from assistive tech is not content
        if (node.getAttribute("aria-hidden") === "true") return false;
        // nor is screen-reader-only text: positioned off screen or into a
        // box of a pixel or less, by design
        const ncs0 = getComputedStyle(node);
        if (/absolute|fixed/.test(ncs0.position)) {
          const nr = node.getBoundingClientRect();
          if (nr.width <= 1 || nr.height <= 1 || nr.right < 0 || nr.bottom < 0)
            return false;
        }
        // text in its own scrolling box (a code sample) can be scrolled to
        if (node !== el) {
          const ncs = getComputedStyle(node);
          if (/auto|scroll/.test(ncs.overflowX + ncs.overflowY)) return false;
        }
        if (node.shadowRoot && walk(node.shadowRoot)) return true;
        if (node.localName === "slot") {
          for (const a of node.assignedNodes({ flatten: true }))
            if (walk(a)) return true;
          return false;
        }
      }
      for (const c of node.childNodes) if (walk(c)) return true;
      return false;
    };
    return walk(el);
  };

  /** WCAG 1.4.12's four text spacing settings, in every tree */
  const SPACING = `* { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important; }
p { margin-bottom: 2em !important; }`;
  const injectSpacing = () => {
    const add = (target) => {
      const sheet = new CSSStyleSheet();
      sheet.replaceSync(SPACING);
      target.adoptedStyleSheets = [...target.adoptedStyleSheets, sheet];
    };
    add(document);
    for (const r of shadowRoots()) add(r);
    return true;
  };

  /** media queries on orientation, in every style sheet the page uses */
  const orientationRules = () => {
    const out = [];
    const scan = (sheet, owner) => {
      let rules;
      try {
        rules = sheet.cssRules;
      } catch {
        return;
      }
      const walk = (list) => {
        for (const rule of list) {
          if (rule.media && /orientation/i.test(rule.conditionText || "")) {
            const body = rule.cssText.replace(/\s+/g, " ");
            out.push({
              owner,
              condition: rule.conditionText,
              hidesOrRotates:
                /display:\s*none|rotate\(|visibility:\s*hidden/.test(body),
              css: body.slice(0, 160),
            });
          }
          if (rule.cssRules) walk(rule.cssRules);
        }
      };
      walk(rules);
    };
    for (const s of document.styleSheets) scan(s, "document");
    for (const s of document.adoptedStyleSheets) scan(s, "document");
    for (const r of shadowRoots()) {
      for (const s of r.adoptedStyleSheets) scan(s, r.host.localName);
      for (const s of r.styleSheets) scan(s, r.host.localName);
    }
    const seen = new Set();
    return out.filter((o) => {
      const k = o.owner + o.css;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  };

  /**
   * What a person would notice changing: the address, an open dialog or
   * menu, a pressed or checked control, edit mode, the title.
   */
  const state = (scope) => {
    // counts of pressed / expanded / checked controls stay inside the block
    // or top-level element under test, so lazy content elsewhere on a long
    // page doesn't read as a change
    const els = scope
      ? deepAll().filter((el) => ownerOf(el) === scope)
      : deepAll();
    let dialogs = 0;
    let expanded = 0;
    let pressed = 0;
    let checked = 0;
    for (const el of els) {
      if (
        (el.localName === "dialog" && el.open) ||
        ((el.getAttribute("role") === "dialog" ||
          el.getAttribute("aria-modal") === "true") &&
          visible(el))
      )
        dialogs++;
      if (el.getAttribute("aria-expanded") === "true") expanded++;
      if (el.getAttribute("aria-pressed") === "true") pressed++;
      if (el.checked === true) checked++;
    }
    const store =
      globalThis.HAXCMS && globalThis.HAXCMS.instance
        ? globalThis.HAXCMS.instance.store
        : null;
    return JSON.stringify({
      url: location.pathname + location.search + location.hash,
      title: document.title,
      dialogs,
      expanded,
      pressed,
      checked,
      editMode: store ? !!store.editMode : null,
    });
  };

  const activeDeep = () => {
    let el = document.activeElement;
    while (el && el.shadowRoot && el.shadowRoot.activeElement) {
      el = el.shadowRoot.activeElement;
    }
    return el;
  };

  const INTERACTIVE =
    'a[href], button, input:not([type="hidden"]), select, textarea, summary, [role="button"], [role="link"], [role="tab"], [role="menuitem"], [role="checkbox"], [role="switch"], [role="option"], [tabindex="0"]';

  /** visible controls, kept for later calls by index */
  const controls = (limit) => {
    const list = deepAll().filter(
      (el) =>
        el.matches &&
        el.matches(INTERACTIVE) &&
        !el.disabled &&
        el.getAttribute("aria-disabled") !== "true" &&
        visible(el),
    );
    globalThis.__vpatControls = list.slice(0, limit || 1e9);
    return globalThis.__vpatControls.map((el) => ({
      owner: ownerOf(el),
      node: describe(el),
    }));
  };
  /** scroll control i into view and say where its middle is */
  const controlPoint = (i) => {
    const el = (globalThis.__vpatControls || [])[i];
    if (!el || !el.isConnected) return null;
    el.scrollIntoView({ block: "center", inline: "center" });
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) return null;
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  };

  /** tooltips HAX draws itself (native title tooltips are the browser's) */
  const tooltips = () => {
    const tips = deepAll().filter(
      (el) =>
        el.localName === "simple-tooltip" ||
        el.localName === "paper-tooltip" ||
        el.getAttribute("role") === "tooltip",
    );
    globalThis.__vpatTips = [];
    const out = [];
    for (const tip of tips) {
      let target = null;
      const forId = tip.getAttribute("for");
      if (forId) {
        const root = tip.getRootNode();
        target = root.getElementById ? root.getElementById(forId) : null;
      }
      if (!target) target = tip.target || parentOf(tip);
      if (!target || !visible(target)) continue;
      globalThis.__vpatTips.push({ tip, target });
      out.push({ owner: ownerOf(tip), node: describe(target) });
    }
    return out;
  };
  const tipVisible = (tip) => {
    const r = tip.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) return false;
    const inner =
      tip.shadowRoot && tip.shadowRoot.querySelector("#tooltip, .tooltip");
    for (const n of [tip, inner].filter(Boolean)) {
      const cs = getComputedStyle(n);
      if (
        cs.display === "none" ||
        cs.visibility === "hidden" ||
        Number(cs.opacity) < 0.1
      )
        return false;
    }
    return !tip.hidden && !tip.hasAttribute("hidden");
  };
  const tipTarget = (i) => {
    const t = (globalThis.__vpatTips || [])[i];
    if (!t) return null;
    t.target.scrollIntoView({ block: "center" });
    const r = t.target.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  };
  const tipState = (i) => {
    const t = (globalThis.__vpatTips || [])[i];
    if (!t) return null;
    const r = t.tip.getBoundingClientRect();
    const x = r.left + r.width / 2;
    const y = r.top + r.height / 2;
    let hit = document.elementFromPoint(x, y);
    while (hit && hit.shadowRoot) {
      const inner = hit.shadowRoot.elementFromPoint(x, y);
      if (!inner || inner === hit) break;
      hit = inner;
    }
    let onTop = false;
    for (let n = hit; n; n = parentOf(n)) if (n === t.tip) onTop = true;
    return { visible: tipVisible(t.tip), onTop, x, y };
  };

  /** running animations and playing video, for 2.2.2 and 2.3.1 */
  const motion = () => {
    const out = [];
    for (const a of document.getAnimations()) {
      if (a.playState !== "running") continue;
      const t = a.effect && a.effect.getComputedTiming();
      const target = a.effect && a.effect.target;
      if (!t || !target || !visible(target)) continue;
      const total =
        t.iterations === Infinity ? Infinity : t.duration * t.iterations;
      const frames = a.effect.getKeyframes
        ? a.effect.getKeyframes().flatMap((k) => Object.keys(k))
        : [];
      out.push({
        owner: ownerOf(target),
        node: describe(target),
        name: a.animationName || a.id || "",
        duration: t.duration,
        iterations: t.iterations === Infinity ? "infinite" : t.iterations,
        longerThan5s: total > 5000,
        properties: [
          ...new Set(
            frames.filter(
              (f) => !/^(offset|easing|composite|computedOffset)$/.test(f),
            ),
          ),
        ],
      });
    }
    for (const v of deepAll().filter((e) => e.localName === "video")) {
      if (!v.paused && visible(v)) {
        out.push({
          owner: ownerOf(v),
          node: describe(v),
          name: "video",
          duration: v.duration * 1000,
          iterations: v.loop ? "infinite" : 1,
          longerThan5s: v.loop || v.duration > 5,
          properties: ["video"],
          muted: v.muted,
        });
      }
    }
    return out;
  };

  /** ways to reach a page besides the menu, for 2.4.5 */
  const ways = () => {
    const found = new Set();
    for (const el of deepAll()) {
      const n = el.localName;
      if (/^site-(menu|top-menu|menu-content)$/.test(n)) found.add("menu");
      if (/search/.test(n) || el.getAttribute("role") === "search")
        found.add("search");
      if (/breadcrumb/.test(n)) found.add("breadcrumb");
      if (
        /^site-(menu-button|print-button)$/.test(n) &&
        /prev|next/.test(el.getAttribute("type") || "")
      )
        found.add("prev-next");
      if (
        n === "a" &&
        /sitemap|toc|table-of-contents/i.test(el.getAttribute("href") || "")
      )
        found.add("site map");
    }
    return [...found].sort();
  };

  // ---- contrast helpers (1.4.11) ----
  // any CSS color the browser computes (rgb, color(srgb ...), oklch,
  // color-mix results) resolved to rgba by painting it on a canvas
  let paintCtx = null;
  const parse = (c) => {
    if (!c || c === "transparent") return null;
    const m = /^rgba?\(([^)]+)\)$/.exec(c.trim());
    if (m) {
      const p = m[1]
        .split(/[\s,/]+/)
        .filter(Boolean)
        .map(Number);
      return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 };
    }
    if (!paintCtx) {
      const canvas = document.createElement("canvas");
      canvas.width = 1;
      canvas.height = 1;
      paintCtx = canvas.getContext("2d", { willReadFrequently: true });
    }
    paintCtx.clearRect(0, 0, 1, 1);
    paintCtx.fillStyle = "rgba(0, 0, 0, 0)";
    paintCtx.fillStyle = c;
    paintCtx.fillRect(0, 0, 1, 1);
    const d = paintCtx.getImageData(0, 0, 1, 1).data;
    return { r: d[0], g: d[1], b: d[2], a: d[3] / 255 };
  };
  const lum = ({ r, g, b }) => {
    const f = (v) => {
      v /= 255;
      return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    };
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  };
  const ratio = (a, b) => {
    const x = lum(a);
    const y = lum(b);
    return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
  };
  const over = (top, bottom) => ({
    r: top.r * top.a + bottom.r * (1 - top.a),
    g: top.g * top.a + bottom.g * (1 - top.a),
    b: top.b * top.a + bottom.b * (1 - top.a),
    a: 1,
  });
  /** the color behind a node, from its own and its ancestors' backgrounds */
  const backdrop = (node) => {
    const layers = [];
    for (let n = node; n; n = parentOf(n)) {
      if (n.nodeType !== 1) continue;
      const cs = getComputedStyle(n);
      if (cs.backgroundImage !== "none") return null; // can't know
      const c = parse(cs.backgroundColor);
      if (c && c.a > 0) {
        layers.push(c);
        if (c.a >= 1) break;
      }
    }
    const dark = matchMedia("(prefers-color-scheme: dark)").matches;
    let base = dark
      ? { r: 18, g: 18, b: 18, a: 1 }
      : { r: 255, g: 255, b: 255, a: 1 };
    const rootBg = parse(
      getComputedStyle(document.documentElement).backgroundColor,
    );
    if (rootBg && rootBg.a >= 1) base = rootBg;
    let c = base;
    for (const l of layers.reverse()) c = over(l, c);
    return c;
  };

  /**
   * Fields need a boundary a person can find (3:1 against what is around
   * them); icon-only buttons need an icon that stands out (3:1).
   */
  const nonTextContrast = () => {
    const out = [];
    const all = deepAll();
    for (const el of all) {
      if (!visible(el)) continue;
      const n = el.localName;
      const isField =
        (n === "input" &&
          !/^(hidden|checkbox|radio|range|color|file|submit|button|image|reset)$/.test(
            el.type,
          )) ||
        n === "select" ||
        n === "textarea";
      if (!isField || inactive(el)) continue;
      const around = backdrop(parentOf(el));
      if (!around) continue;
      const cs = getComputedStyle(el);
      if (isField) {
        const own = parse(cs.backgroundColor);
        const fill = own && own.a > 0 ? over(own, around) : around;
        let best = ratio(fill, around);
        for (const side of ["Top", "Right", "Bottom", "Left"]) {
          if (parseFloat(cs[`border${side}Width`]) >= 1) {
            const bc = parse(cs[`border${side}Color`]);
            if (bc && bc.a > 0)
              best = Math.max(best, ratio(over(bc, around), around));
          }
        }
        // a wrapper around the field may draw the boundary (simple-fields
        // draws it on its host; a search bar wraps icons and chips with the
        // input): ancestors in the same row, at most a label above it and
        // a few icons beside it
        const er = el.getBoundingClientRect();
        for (
          let box = parentOf(el), hops = 0;
          box && hops < 8;
          box = parentOf(box), hops++
        ) {
          if (box.nodeType !== 1) continue;
          const br = box.getBoundingClientRect();
          if (
            er.left - br.left > 160 ||
            br.right - er.right > 160 ||
            er.top - br.top > 48 ||
            br.bottom - er.bottom > 32
          )
            break;
          const bcs = getComputedStyle(box);
          const outer = backdrop(parentOf(box));
          if (!outer) break;
          for (const side of ["Top", "Right", "Bottom", "Left"]) {
            if (parseFloat(bcs[`border${side}Width`]) >= 1) {
              const bc = parse(bcs[`border${side}Color`]);
              if (bc && bc.a > 0)
                best = Math.max(best, ratio(over(bc, outer), outer));
            }
          }
          const boxBg = parse(bcs.backgroundColor);
          if (boxBg && boxBg.a > 0)
            best = Math.max(best, ratio(over(boxBg, outer), outer));
        }
        if (best < 3) {
          out.push({
            owner: ownerOf(el),
            node: describe(el),
            kind: "field boundary",
            ratio: Math.round(best * 100) / 100,
          });
        }
      }
    }
    return out;
  };

  /**
   * Icon-only buttons, for 1.4.11. Icons are drawn many ways (svg, masks,
   * images), so their contrast is measured from the pixels on screen by the
   * runner; this only finds them and says where they are.
   */
  const iconButtons = () => {
    const list = deepAll().filter((el) => {
      const n = el.localName;
      if (n !== "button" && el.getAttribute("role") !== "button") return false;
      if ((el.innerText || "").trim()) return false;
      if (!visible(el) || inactive(el)) return false;
      return !!(
        el.querySelector("simple-icon, simple-icon-lite, svg, img") ||
        (el.shadowRoot &&
          el.shadowRoot.querySelector(
            "simple-icon, simple-icon-lite, svg, img",
          ))
      );
    });
    globalThis.__vpatIcons = list;
    return list.map((el) => ({ owner: ownerOf(el), node: describe(el) }));
  };
  const iconRect = (i) => {
    const el = (globalThis.__vpatIcons || [])[i];
    if (!el || !el.isConnected) return null;
    el.scrollIntoView({ block: "center", inline: "center" });
    const r = el.getBoundingClientRect();
    if (r.width < 4 || r.height < 4) return null;
    // only a button drawn on top can be measured from the screen: one
    // clipped by a scrolling menu or under another layer is skipped
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    let hit = document.elementFromPoint(cx, cy);
    while (hit && hit.shadowRoot) {
      const inner = hit.shadowRoot.elementFromPoint(cx, cy);
      if (!inner || inner === hit) break;
      hit = inner;
    }
    let mine = false;
    for (let n = hit; n; n = parentOf(n)) if (n === el) mine = true;
    for (let n = el; n && !mine; n = parentOf(n)) if (n === hit) mine = true;
    if (!mine) return null;
    // measure the icon itself: in a wide button a thin glyph covers too
    // few of the button's pixels to be told from its background
    const icon =
      el.querySelector("simple-icon, simple-icon-lite, svg, img") ||
      (el.shadowRoot &&
        el.shadowRoot.querySelector("simple-icon, simple-icon-lite, svg, img"));
    const ir = icon ? icon.getBoundingClientRect() : null;
    if (ir && ir.width >= 4 && ir.height >= 4) {
      // a little room around the glyph, so the background is the most
      // common color in the crop
      const pad = Math.max(2, Math.round(Math.min(ir.width, ir.height) / 4));
      const x = Math.max(r.left, ir.left - pad);
      const y = Math.max(r.top, ir.top - pad);
      return {
        x,
        y,
        width: Math.min(r.right, ir.right + pad) - x,
        height: Math.min(r.bottom, ir.bottom + pad) - y,
      };
    }
    return { x: r.left, y: r.top, width: r.width, height: r.height };
  };

  /**
   * An icon button's contrast from styles, when they settle it: the glyph's
   * color (simple-icon paints in its own color) against the solid
   * backgrounds behind it. null when they don't (an image icon, a
   * background image or gradient): the screen is measured instead.
   */
  const iconComputed = (i) => {
    const el = (globalThis.__vpatIcons || [])[i];
    if (!el || !el.isConnected) return null;
    const icon =
      el.querySelector("simple-icon, simple-icon-lite") ||
      (el.shadowRoot &&
        el.shadowRoot.querySelector("simple-icon, simple-icon-lite"));
    if (!icon || icon.hasAttribute("no-colorize")) return null;
    const fg = parse(getComputedStyle(icon).color);
    if (!fg) return null;
    let opacity = 1;
    for (let n = icon; n; n = parentOf(n)) {
      if (n.nodeType === 1) opacity *= Number(getComputedStyle(n).opacity);
    }
    const bg = backdrop(icon);
    if (!bg) return null;
    const glyph = over({ ...fg, a: fg.a * opacity }, bg);
    return Math.round(ratio(glyph, bg) * 100) / 100;
  };

  /** text in live regions, for 4.1.3 */
  const liveText = () =>
    deepAll()
      .filter((el) => {
        const live = el.getAttribute("aria-live");
        const role = el.getAttribute("role");
        return (
          (live && live !== "off") || /^(status|alert|log)$/.test(role || "")
        );
      })
      .map((el) => ({
        node: describe(el),
        text: deepText(el).slice(0, 120),
      }));

  /** the text a node shows, shadow roots included */
  const deepText = (node) => {
    const parts = [];
    const walk = (n) => {
      if (n.nodeType === 3) {
        const t = n.textContent.trim();
        if (t) parts.push(t);
        return;
      }
      if (n.nodeType !== 1 && n.nodeType !== 11) return;
      if (n.nodeType === 1) {
        if (/^(style|script|template)$/.test(n.localName)) return;
        if (!visible(n) && n.localName !== "slot") return;
        if (n.shadowRoot) {
          walk(n.shadowRoot);
          return;
        }
        if (n.localName === "slot") {
          for (const a of n.assignedNodes({ flatten: true })) walk(a);
          return;
        }
      }
      for (const c of n.childNodes) walk(c);
    };
    walk(node);
    return parts.join(" ").replace(/\s+/g, " ");
  };

  /** question blocks (QuestionElement): check with nothing picked, then with a wrong pick */
  const questions = () => {
    const qs = deepAll().filter(
      (el) => typeof el.checkAnswer === "function" && visible(el),
    );
    globalThis.__vpatQuestions = qs;
    return qs.map((q) => ({ owner: ownerOf(q), node: q.localName }));
  };
  const questionButton = (i, which) => {
    const q = (globalThis.__vpatQuestions || [])[i];
    if (!q) return null;
    const root = q.shadowRoot || q;
    const want =
      which === "check" ? /check answer|check|submit/i : /try again|reset/i;
    const btn = [
      ...root.querySelectorAll(
        "button, simple-cta, [role=button], simple-toolbar-button",
      ),
    ].find(
      (b) =>
        want.test(
          (b.getAttribute("label") || "") +
            " " +
            (b.innerText || b.textContent || ""),
        ) && visible(b),
    );
    if (!btn) return null;
    btn.scrollIntoView({ block: "center" });
    const r = btn.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  };
  const questionText = (i) => {
    const q = (globalThis.__vpatQuestions || [])[i];
    return q ? deepText(q) : "";
  };
  /** pick the first answer a person can pick that the element marks wrong */
  const pickWrong = (i) => {
    const q = (globalThis.__vpatQuestions || [])[i];
    if (!q || !Array.isArray(q.answers)) return false;
    const idx = q.answers.findIndex((a) => a && !a.correct);
    if (idx < 0) return false;
    const root = q.shadowRoot || q;
    const inputs = [
      ...root.querySelectorAll(
        "input[type=radio], input[type=checkbox], simple-fields-field",
      ),
    ];
    const el = inputs[idx];
    if (!el) return false;
    el.click();
    return true;
  };

  /** live regions present before a toast fires, so its text is announced */
  const toastRegions = () =>
    deepAll()
      .filter((el) => /toast/.test(el.localName))
      .map((el) => ({
        node: el.localName,
        live: el.getAttribute("aria-live"),
        role: el.getAttribute("role"),
      }));

  // ---- forms: 3.2.2 On Input, 3.3.1 Error Identification, 3.3.3 Error Suggestion ----

  /** true when a host chain from el reaches an element named tag */
  const inside = (el, tag) => {
    for (let n = el; n; n = parentOf(n)) {
      if (n.localName === tag) return true;
    }
    return false;
  };
  /** the native control a person types in: el itself, or a simple-fields-field's own */
  const nativeOf = (el) =>
    el.localName === "simple-fields-field" && el.shadowRoot
      ? el.shadowRoot.querySelector("input, select, textarea") || el
      : el;
  const isField = (el) =>
    el.localName === "simple-fields-field" ||
    (/^(input|select|textarea)$/.test(el.localName) &&
      !/^(hidden|file|submit|button|reset|image)$/.test(el.type || "") &&
      // the input inside a simple-fields-field is reached through its host
      !(el.getRootNode().host || {}).localName?.startsWith("simple-fields"));
  /** the fields a person can use inside the element named scope */
  const formFields = (scope) => {
    const els = deepAll().filter(
      (el) =>
        isField(el) &&
        inside(el, scope) &&
        !el.disabled &&
        !nativeOf(el).disabled &&
        visible(el),
    );
    globalThis.__vpatFields = els;
    return els.map((el) => ({
      node: describe(el),
      required: !!(el.required || nativeOf(el).required),
      kind:
        el.localName === "simple-fields-field"
          ? el.type || "text"
          : el.localName === "input"
            ? el.type || "text"
            : el.localName,
    }));
  };
  const fire = (el, type) =>
    el.dispatchEvent(new Event(type, { bubbles: true, composed: true }));
  /** change field i the way a person would: next option, a toggle, or typed text */
  const fieldChange = (i) => {
    const el = (globalThis.__vpatFields || [])[i];
    if (!el || !el.isConnected) return null;
    const n = nativeOf(el);
    el.scrollIntoView({ block: "center" });
    n.focus();
    if (n.localName === "select") {
      const next = [...n.options].findIndex((o) => !o.selected && !o.disabled);
      if (next < 0) return null;
      n.selectedIndex = next;
    } else if (/^(checkbox|radio)$/.test(n.type)) {
      n.click();
      return describe(el);
    } else if (/^(color|range|date|time|number)$/.test(n.type)) {
      return null;
    } else {
      n.value = (n.value || "") + "x";
    }
    fire(n, "input");
    fire(n, "change");
    return describe(el);
  };
  /** empty field i and leave it, as a person skipping it would */
  const fieldClear = (i) => {
    const el = (globalThis.__vpatFields || [])[i];
    if (!el || !el.isConnected) return false;
    const n = nativeOf(el);
    el.scrollIntoView({ block: "center" });
    n.focus();
    if (n.localName === "select") {
      const blank = [...n.options].findIndex((o) => o.value === "");
      if (blank < 0) return false;
      n.selectedIndex = blank;
    } else {
      n.value = "";
    }
    fire(n, "input");
    fire(n, "change");
    n.blur();
    fire(n, "blur");
    fire(n, "focusout");
    return true;
  };
  /** text of the elements an id list names, looked up in root */
  const idsText = (root, ids) =>
    String(ids || "")
      .split(/\s+/)
      .filter(Boolean)
      .map((id) => {
        const t = root.getElementById ? root.getElementById(id) : null;
        return t ? deepText(t) : "";
      })
      .filter(Boolean)
      .join(" ");
  /** how field i shows an error: marked invalid, its message, and what was announced */
  const fieldError = (i) => {
    const el = (globalThis.__vpatFields || [])[i];
    if (!el || !el.isConnected) return null;
    const n = nativeOf(el);
    const root = n.getRootNode();
    const invalid =
      n.getAttribute("aria-invalid") === "true" ||
      el.getAttribute("aria-invalid") === "true" ||
      el.error === true;
    const described = [
      idsText(root, n.getAttribute("aria-describedby")),
      idsText(root, n.getAttribute("aria-errormessage")),
    ]
      .join(" ")
      .trim();
    const label =
      el.label ||
      n.getAttribute("aria-label") ||
      (n.labels && n.labels[0] ? deepText(n.labels[0]) : "") ||
      n.name ||
      "";
    return {
      node: describe(el),
      label: String(label).trim(),
      invalid,
      message: (el.errorMessage && el.error ? el.errorMessage : described)
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 200),
      browserMessage: n.validationMessage || "",
    };
  };
  /** live region text inside the element named scope */
  const scopeLive = (scope) =>
    deepAll()
      .filter((el) => {
        const live = el.getAttribute("aria-live");
        const role = el.getAttribute("role");
        return (
          ((live && live !== "off") ||
            /^(status|alert|log)$/.test(role || "")) &&
          inside(el, scope)
        );
      })
      .map((el) => ({ node: describe(el), text: deepText(el).slice(0, 200) }))
      .filter((l) => l.text);

  globalThis.__vpat = {
    formFields,
    fieldChange,
    fieldClear,
    fieldError,
    scopeLive,
    deepText,
    questions,
    questionButton,
    questionText,
    pickWrong,
    toastRegions,
    deepAll,
    describe,
    clippedText,
    injectSpacing,
    orientationRules,
    state,
    activeDeep: () => describe(activeDeep()),
    controls,
    controlPoint,
    tooltips,
    tipTarget,
    tipState,
    motion,
    ways,
    nonTextContrast,
    iconButtons,
    iconRect,
    iconComputed,
    liveText,
  };
})();
