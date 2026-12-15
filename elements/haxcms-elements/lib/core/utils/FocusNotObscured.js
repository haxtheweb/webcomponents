/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 *
 * Focus not obscured (WCAG 2.2 SC 2.4.11, AA) for HAXcms themes.
 *
 * Invariant: a control that gets keyboard focus is never left entirely
 * hidden behind a fixed or sticky header, footer, toolbar or tray the site
 * itself draws. Browsers scroll the focused control into view, but they do
 * not know about boxes pinned over the page, so a control that lands under
 * a sticky footer on a phone, or under a fixed top bar, is in view and
 * still not visible.
 *
 * How: on keyboard focus (focus-visible), after the browser has scrolled,
 * sample five points inside the control (centre and just inside each
 * corner) with elementFromPoint, through shadow roots. Where what is on top
 * is neither the control nor something holding it, and sits in a fixed or
 * sticky box that does not hold the control, that box covers the point. If
 * the box covers the whole control, scroll the nearest scrolling ancestor
 * just enough that the control clears it, with a small gap. Mouse and touch
 * focus are left alone, so a click never makes the page jump.
 *
 * scripts/focus-obscured-check.mjs runs the same sampling test in
 * every theme from themes.json.
 */

const GAP = 8;

function parentOf(node) {
  if (!node) return null;
  if (node.assignedSlot) return node.assignedSlot;
  if (node.parentElement) return node.parentElement;
  const root = node.getRootNode ? node.getRootNode() : null;
  return root && root.host ? root.host : null;
}

// composed: is ancestor the node itself or one of its ancestors?
function holds(ancestor, node) {
  for (let n = node; n; n = parentOf(n)) {
    if (n === ancestor) return true;
  }
  return false;
}

function deepElementFromPoint(doc, x, y) {
  let hit = doc.elementFromPoint(x, y);
  while (hit && hit.shadowRoot) {
    const inner = hit.shadowRoot.elementFromPoint(x, y);
    if (!inner || inner === hit) break;
    hit = inner;
  }
  return hit;
}

// does what is on top draw anything there? A transparent band (a footer
// spanning the width for one button at its end) catches elementFromPoint
// but hides nothing
function paints(node) {
  if (!node || node.nodeType !== 1) return false;
  if (
    /^(img|svg|canvas|video|iframe|input|button|select|textarea|path|rect|circle|use|image)$/i.test(
      node.localName,
    )
  )
    return true;
  const cs = globalThis.getComputedStyle(node);
  const bg = cs.backgroundColor;
  if (cs.backgroundImage !== "none") return true;
  if (bg && bg !== "transparent" && !bg.replace(/\s/g, "").endsWith(",0)"))
    return true;
  if (cs.backdropFilter && cs.backdropFilter !== "none") return true;
  for (const c of node.childNodes) {
    if (c.nodeType === 3 && c.textContent.trim()) return true;
  }
  return false;
}

// the nearest fixed / sticky box around node that does not also hold el
function pinnedLayer(node, el) {
  const doc = el.ownerDocument;
  for (let n = node; n && n !== doc.documentElement; n = parentOf(n)) {
    if (n.nodeType !== 1) continue;
    const cs = globalThis.getComputedStyle(n);
    if (cs.visibility === "hidden" || Number(cs.opacity) === 0) return null;
    if (
      (cs.position === "fixed" || cs.position === "sticky") &&
      !holds(n, el)
    ) {
      return n;
    }
  }
  return null;
}

/**
 * The fixed / sticky boxes that cover all of el, or [] when any part of it
 * shows (or it is off screen, which is the browser's scroll to fix).
 * @param {Element} el
 * @returns {Element[]}
 */
export function focusObscuredBy(el) {
  if (!el || !el.getBoundingClientRect) return [];
  const doc = el.ownerDocument || globalThis.document;
  const r = el.getBoundingClientRect();
  const vw = globalThis.innerWidth;
  const vh = globalThis.innerHeight;
  if (r.width < 1 || r.height < 1) return [];
  if (r.right <= 0 || r.bottom <= 0 || r.left >= vw || r.top >= vh) return [];
  const left = Math.min(r.left + 2, r.right);
  const right = Math.max(r.right - 2, r.left);
  const top = Math.min(r.top + 2, r.bottom);
  const bottom = Math.max(r.bottom - 2, r.top);
  const points = [
    [(r.left + r.right) / 2, (r.top + r.bottom) / 2],
    [left, top],
    [right, top],
    [left, bottom],
    [right, bottom],
  ].filter(([x, y]) => x >= 0 && y >= 0 && x < vw && y < vh);
  if (!points.length) return [];
  const layers = [];
  for (const [x, y] of points) {
    const hit = deepElementFromPoint(doc, x, y);
    if (!hit || holds(el, hit) || holds(hit, el)) return [];
    const layer = paints(hit) ? pinnedLayer(hit, el) : null;
    if (!layer) return [];
    if (!layers.includes(layer)) layers.push(layer);
  }
  return layers;
}

// every scrolling box around el, nearest first, then the page
function scrollers(el) {
  const list = [];
  for (let n = parentOf(el); n; n = parentOf(n)) {
    if (n.nodeType !== 1) continue;
    const cs = globalThis.getComputedStyle(n);
    if (
      /(auto|scroll|overlay)/.test(cs.overflowY) &&
      n.scrollHeight > n.clientHeight
    ) {
      list.push(n);
    }
  }
  const doc = el.ownerDocument || globalThis.document;
  list.push(doc.scrollingElement || doc.documentElement);
  return list;
}

/**
 * Scroll el out from under whatever pinned boxes cover it. Returns true
 * when it scrolled.
 * @param {Element} el
 */
export function revealFocused(el) {
  let moved = false;
  // the nearest scroller first; a list that scrolls inside the page (a
  // crossword's clues) may not be able to move el far enough, so go out
  // one scroller at a time until el shows
  for (const box of scrollers(el)) {
    const layers = focusObscuredBy(el);
    if (!layers.length) break;
    const r = el.getBoundingClientRect();
    let delta = 0;
    for (const layer of layers) {
      const pin = layer.getBoundingClientRect();
      if ((pin.top + pin.bottom) / 2 > globalThis.innerHeight / 2) {
        // pinned to the bottom: scroll down until el is above it
        delta = Math.max(delta, r.bottom - pin.top + GAP);
      } else {
        // pinned to the top: scroll up until el is below it
        delta = Math.min(delta, r.top - pin.bottom - GAP);
      }
    }
    if (!delta) break;
    const before = box.scrollTop;
    box.scrollBy({ top: delta, behavior: "instant" });
    if (box.scrollTop !== before) moved = true;
  }
  return moved;
}

/**
 * Listen for keyboard focus anywhere in the document and reveal it.
 * Returns a function that stops listening.
 * @param {Document} [doc]
 */
export function watchFocusNotObscured(doc = globalThis.document) {
  const onFocus = (e) => {
    const path = e.composedPath ? e.composedPath() : [];
    const el = path[0];
    if (!el || el.nodeType !== 1) return;
    let visible = false;
    try {
      visible = el.matches(":focus-visible");
    } catch {
      visible = true;
    }
    if (!visible) return;
    // after the browser's own scroll into view, which is animated where
    // scroll-behavior is smooth: wait until the scroll positions stop
    // changing (at most about a second), then look
    const boxes = scrollers(el);
    const positions = () => boxes.map((b) => b.scrollTop).join(",");
    let last = null;
    let frames = 0;
    const settle = () => {
      if (!el.isConnected || doc.activeElement === doc.body) return;
      const now = positions();
      if (now === last || frames > 60) {
        revealFocused(el);
        return;
      }
      last = now;
      frames++;
      globalThis.requestAnimationFrame(settle);
    };
    globalThis.requestAnimationFrame(settle);
  };
  doc.addEventListener("focusin", onFocus, true);
  return () => doc.removeEventListener("focusin", onFocus, true);
}
