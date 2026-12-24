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
 * Second invariant (WCAG 2.4.7 / 2.4.3, haxtheweb/issues#3542 A11Y-14): a
 * control that gets keyboard focus is not left entirely off screen by the
 * page moving under it. The browser scrolls the control into view when it
 * takes focus, but content around it can still change size right after:
 * blocks that load as they come into view (replace-tag swaps its
 * "Loading..." placeholder for the real element, which is taller or
 * shorter), images and frames that size themselves late. When that happens
 * above the control it is pushed out of the viewport and the person sees
 * focus vanish. So for a short while after keyboard focus, whenever the
 * control has stopped moving and is entirely outside the viewport, bring it
 * back, to the middle of the screen. A control that is off screen because it is
 * hidden (clipped by an overflow: hidden box, or inside a fixed box drawn
 * off the screen, like a closed drawer) is left alone: scrolling would not
 * show it, and that is the hiding element's own bug to fix. Any wheel,
 * touch, pointer or key press stops the watch, so it never fights the
 * person's own scrolling.
 *
 * scripts/focus-obscured-check.mjs runs the same sampling test in
 * every theme from themes.json, and lists controls left off screen.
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
export function holds(ancestor, node) {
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
 * Is el drawn entirely outside the viewport?
 * @param {Element} el
 * @returns {Boolean}
 */
export function focusOffScreen(el) {
  if (!el || !el.getBoundingClientRect) return false;
  const r = el.getBoundingClientRect();
  if (r.width < 1 && r.height < 1) return false;
  return (
    r.right <= 0 ||
    r.bottom <= 0 ||
    r.left >= globalThis.innerWidth ||
    r.top >= globalThis.innerHeight
  );
}

// can scrolling show el? Not when a box that clips without scrolling
// (overflow hidden / clip) has el outside it, or a fixed box holding el is
// itself off screen: el is hidden on purpose, not scrolled away
function scrollable(el) {
  const r = el.getBoundingClientRect();
  for (let n = parentOf(el); n; n = parentOf(n)) {
    if (n.nodeType !== 1 || n === el.ownerDocument.documentElement) continue;
    const cs = globalThis.getComputedStyle(n);
    if (cs.display === "contents") continue;
    if (cs.position === "fixed" && focusOffScreen(n)) return false;
    const clips = (o) => o === "hidden" || o === "clip";
    if (
      n !== el.ownerDocument.body &&
      (clips(cs.overflowX) || clips(cs.overflowY))
    ) {
      const b = n.getBoundingClientRect();
      if (
        (clips(cs.overflowY) && (r.bottom <= b.top || r.top >= b.bottom)) ||
        (clips(cs.overflowX) && (r.right <= b.left || r.left >= b.right))
      ) {
        return false;
      }
    }
  }
  return true;
}

/**
 * Bring a focused control the page pushed off screen back into view, to
 * the middle of it. Returns true when it scrolled.
 * @param {Element} el
 */
export function revealOffScreen(el) {
  if (!focusOffScreen(el) || !scrollable(el)) return false;
  // to the middle: at an edge it could land under a pinned bar
  el.scrollIntoView({
    block: "center",
    inline: "nearest",
    behavior: "instant",
  });
  return !focusOffScreen(el);
}

// how long after keyboard focus to keep the control in view while the page
// settles around it (blocks loading in on a slow device can take a while)
const WATCH_MS = 4000;

// the focused element, through open shadow roots
function deepActive(doc) {
  let a = doc.activeElement;
  while (a && a.shadowRoot && a.shadowRoot.activeElement) {
    a = a.shadowRoot.activeElement;
  }
  return a;
}

/**
 * Listen for keyboard focus anywhere in the document and reveal it.
 * Returns a function that stops listening.
 * @param {Document} [doc]
 */
export function watchFocusNotObscured(doc = globalThis.document) {
  let stopWatch = null;
  let watched = null;
  // was the last thing the person did a Tab (not a click or a tap)?
  let tabbed = false;
  const watch = (el) => {
    if (!el || el.nodeType !== 1) return;
    let visible = false;
    try {
      visible = el.matches(":focus-visible");
    } catch {
      visible = true;
    }
    // a frame Tab moves into does not match :focus-visible, but it is
    // keyboard focus all the same
    if (!visible && /^i?frame$/.test(el.localName)) visible = tabbed;
    if (stopWatch) stopWatch();
    if (!visible) return;
    watched = el;
    // after the browser's own scroll into view, which is animated where
    // scroll-behavior is smooth: wait until the control and the scroll
    // positions stop moving, then look; keep watching for a while, as
    // content loading around the control can move it again
    const boxes = scrollers(el);
    const where = () => {
      const r = el.getBoundingClientRect();
      return `${Math.round(r.top)},${Math.round(r.left)},${boxes
        .map((b) => b.scrollTop)
        .join(",")}`;
    };
    let last = null;
    let same = 0;
    const started = globalThis.performance.now();
    let checked = null;
    let stopped = false;
    let frame = null;
    // the person scrolling, clicking or pressing a key takes over
    const userMoved = () => stop();
    const inputs = ["wheel", "touchstart", "pointerdown", "keydown"];
    const stop = () => {
      stopped = true;
      if (frame) globalThis.cancelAnimationFrame(frame);
      inputs.forEach((t) => doc.removeEventListener(t, userMoved, true));
      if (stopWatch === stop) {
        stopWatch = null;
        watched = null;
      }
    };
    stopWatch = stop;
    inputs.forEach((t) =>
      doc.addEventListener(t, userMoved, { capture: true, passive: true }),
    );
    const settle = () => {
      frame = null;
      if (stopped) return;
      if (!el.isConnected || doc.activeElement === doc.body) return stop();
      const now = where();
      same = now === last ? same + 1 : 0;
      last = now;
      // still for three frames, and not already looked at in this spot
      if (same >= 2 && now !== checked) {
        revealOffScreen(el);
        revealFocused(el);
        checked = where();
      }
      if (globalThis.performance.now() - started > WATCH_MS) return stop();
      frame = globalThis.requestAnimationFrame(settle);
    };
    frame = globalThis.requestAnimationFrame(settle);
  };
  const onFocus = (e) => {
    const path = e.composedPath ? e.composedPath() : [];
    watch(path[0]);
  };
  const onKeyDown = (e) => {
    tabbed = e.key === "Tab";
  };
  // focus moving between two controls in one shadow root (the words of a
  // mark-the-words, the images of a gallery) sends no focusin out to the
  // document, so look again once Tab is let go
  const onKeyUp = (e) => {
    if (e.key !== "Tab") return;
    const el = deepActive(doc);
    if (el && el !== watched && el !== doc.body) watch(el);
  };
  // Tab into a frame inside the shadow root focus was already in: the
  // document hears neither focusin nor the key going up (that goes to the
  // frame), but the window loses focus to the frame
  const win = doc.defaultView || globalThis;
  const onBlur = (e) => {
    if (e.target !== win || !tabbed) return;
    const el = deepActive(doc);
    if (el && el !== watched && /^i?frame$/.test(el.localName)) watch(el);
  };
  const onPointer = () => {
    tabbed = false;
  };
  doc.addEventListener("keydown", onKeyDown, true);
  doc.addEventListener("keyup", onKeyUp, true);
  doc.addEventListener("pointerdown", onPointer, true);
  doc.addEventListener("focusin", onFocus, true);
  win.addEventListener("blur", onBlur);
  return () => {
    win.removeEventListener("blur", onBlur);
    doc.removeEventListener("keydown", onKeyDown, true);
    doc.removeEventListener("keyup", onKeyUp, true);
    doc.removeEventListener("pointerdown", onPointer, true);
    doc.removeEventListener("focusin", onFocus, true);
    if (stopWatch) stopWatch();
  };
}
