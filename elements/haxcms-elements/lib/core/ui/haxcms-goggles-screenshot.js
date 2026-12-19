/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 *
 * Screenshot of what is on screen right now, drawn from the live DOM
 * (shadow roots included) with modern-screenshot (MIT). haxcms-goggles
 * imports this only when someone flags a piece, so nobody else pays for it.
 */
import { createContext, domToCanvas } from "modern-screenshot";

// how long the clone may hold the page before it lets the page paint and
// take input again (haxtheweb/issues#3546 D18)
const SLICE_MS = 8;

/**
 * The frame modern-screenshot reads each tag's default style from. Left to
 * itself the library gives its frame a srcdoc, so the blank document it
 * reads from is replaced as soon as the page gets a turn, which the clone
 * now gives it. A frame with no srcdoc keeps the same blank document the
 * library has always read its defaults from.
 * @param {Document} doc
 * @returns {HTMLIFrameElement}
 */
function blankSandbox(doc) {
  const frame = doc.createElement("iframe");
  frame.setAttribute("aria-hidden", "true");
  frame.tabIndex = -1;
  frame.width = "0";
  frame.height = "0";
  frame.style.visibility = "hidden";
  frame.style.position = "fixed";
  doc.body.appendChild(frame);
  return frame;
}

// the properties that place and paint a box, by name or family: a report's
// screenshot needs to be read, not to be a perfect copy. The clone copies
// each one on every element it keeps, so this list is the clone's cost:
// all 480 the browser lists made flagging freeze the page
// (haxtheweb/issues#3546 D18)
const DRAWN =
  /^(-webkit-)?(display|position|inset|top|right|bottom|left|z-index|float|clear|box-sizing|width|height|min-width|min-height|max-width|max-height|inline-size|block-size|aspect-ratio|margin|padding|border|outline|box-shadow|background|color|opacity|visibility|overflow|clip|mask|filter|backdrop-filter|mix-blend-mode|isolation|transform|translate|rotate|scale|perspective|font|line-height|letter-spacing|word-spacing|text-|white-space|word-break|overflow-wrap|tab-size|direction|unicode-bidi|writing-mode|vertical-align|list-style|counter-|content|quotes|flex|order|align-|justify-|place-|gap|row-gap|column-gap|grid|columns|column-|object-|image-rendering|fill|stroke|stop-|paint-order|dominant-baseline|baseline-shift|shape-rendering|color-scheme|line-clamp|box-orient|box-decoration-break|table-layout|border-collapse|empty-cells|caption-side|resize|appearance|accent-color|contain|content-visibility|container|zoom)/;

/**
 * The style properties worth copying into a clone: the real ones, without
 * custom properties (their values are already resolved into the real ones)
 * @param {CSSStyleDeclaration} computed
 * @returns {string[]}
 */
export function realProperties(computed) {
  const out = [];
  for (let i = 0; i < computed.length; i++) {
    const name = computed.item(i);
    if (!name.startsWith("--") && DRAWN.test(name)) {
      out.push(name);
    }
  }
  return out;
}

/**
 * Draws the viewport as the visitor sees it.
 * - Only what is on screen or above it is cloned: everything below the fold
 *   is skipped (that is most of the cost), everything above is kept so the
 *   layout does not shift.
 * - The clone has no scroll position, so its root is moved up by scrollY.
 * - Sticky parts on screen are pinned where they sit now.
 * @param {Object} options
 * @param {Array<Element>} options.exclude elements to leave out (the goggles themselves)
 * @returns {Promise<HTMLCanvasElement>}
 */
export async function captureViewport(options) {
  const exclude = (options && options.exclude) || [];
  const doc = globalThis.document;
  const vw = globalThis.innerWidth;
  const vh = globalThis.innerHeight;
  const y = globalThis.scrollY;
  const keep = new Set();
  const pinned = [];
  const visit = (el) => {
    if (exclude.indexOf(el) !== -1) {
      return false;
    }
    const cs = globalThis.getComputedStyle(el);
    if (cs.display === "none") {
      return false;
    }
    const r = el.getBoundingClientRect();
    // a box that starts below the fold (and is not taken out of the flow)
    // holds nothing on screen: skip it and everything in it, which is most
    // of a long page (a workbench of site cards) and most of the cost
    if (
      r.top > vh + 40 &&
      r.height > 0 &&
      cs.position !== "fixed" &&
      cs.position !== "absolute" &&
      cs.position !== "sticky" &&
      cs.display !== "contents"
    ) {
      return false;
    }
    if (cs.position === "sticky" && r.width > 0 && r.bottom > 0 && r.top < vh) {
      el.setAttribute(
        "data-hax-shot-pin",
        [r.top, r.left, r.width].map(Math.round).join(" "),
      );
      pinned.push(el);
    }
    let any = false;
    const kids = Array.from(el.children);
    if (el.shadowRoot) {
      Array.from(el.shadowRoot.children).forEach((k) => kids.push(k));
    }
    kids.forEach((k) => {
      if (visit(k)) {
        any = true;
      }
    });
    if (!any && cs.display !== "contents") {
      any = !(r.width === 0 && r.height === 0) && r.top < vh + 40;
    }
    if (any) {
      keep.add(el);
    }
    return any;
  };
  // let the page paint what it says while this runs ("Developing...")
  await new Promise((resolve) =>
    globalThis.requestAnimationFrame(() => setTimeout(resolve, 0)),
  );
  visit(doc.documentElement);
  // one pixel per CSS pixel: a report needs to be read, not printed, and a
  // 2x canvas is four times the drawing on the page's only thread
  const scale = 1;
  // every clone copies the computed style of its original. Left to itself
  // that is every property the browser lists, and on a HAX page that is
  // over a thousand: DDD's custom properties, all already resolved into the
  // real ones. Copying only the real ones draws the same picture for a
  // fraction of the work; scrollbars (nine more style reads per element)
  // are left out too. That was most of the freeze when flagging
  // (haxtheweb/issues#3542 D18).
  const props = realProperties(
    globalThis.getComputedStyle(doc.documentElement),
  );
  // made after the walk above, so it is never in `keep` and never drawn
  const sandbox = blankSandbox(doc);
  let last = globalThis.performance.now();
  try {
    const context = await createContext(doc.documentElement, {
      autoDestruct: true,
      width: vw,
      height: vh,
      scale: scale,
      backgroundColor: globalThis.getComputedStyle(doc.body).backgroundColor,
      includeStyleProperties: props,
      features: { copyScrollbar: false },
      filter: (n) =>
        n.nodeType !== 1 ||
        keep.has(n) ||
        ["head", "style", "link"].indexOf(n.localName) !== -1,
      onCloneNode: (root) => {
        root.style.marginTop = -y + "px";
      },
      // the clone awaits this after each node: hand the page back every
      // few milliseconds so flagging no longer freezes it while the clone
      // runs (one long task before)
      onCloneEachNode: async (c) => {
        if (globalThis.performance.now() - last > SLICE_MS) {
          await new Promise((resolve) => setTimeout(resolve, 0));
          last = globalThis.performance.now();
        }
        if (c.nodeType === 1 && c.hasAttribute("data-hax-shot-pin")) {
          const at = c.getAttribute("data-hax-shot-pin").split(" ");
          c.style.position = "fixed";
          c.style.top = at[0] + "px";
          c.style.left = at[1] + "px";
          c.style.width = at[2] + "px";
          c.style.margin = "0";
          c.removeAttribute("data-hax-shot-pin");
        }
      },
    });
    context.sandbox = sandbox;
    return await domToCanvas(context);
  } finally {
    pinned.forEach((el) => el.removeAttribute("data-hax-shot-pin"));
    // the library removes it when it is done; this covers a failed capture
    sandbox.remove();
  }
}
