/**
 * Contrast of the text a theme draws itself: its page title, menu,
 * breadcrumb, previous / next, top bar and tray (everything in its shadow
 * trees, not the page content in its slot), measured against what is
 * painted behind each piece of text. Used by reading-contrast-matrix: a
 * reader's page colour must never leave the theme's own text on a page of
 * the same lightness (haxtheweb/issues#3542 I2).
 */

// one pixel canvas: turns any CSS colour (oklab, color-mix, ...) into sRGB
// and blends layers the way they are painted
const canvas = globalThis.document.createElement("canvas");
canvas.width = 1;
canvas.height = 1;
const ctx = canvas.getContext("2d", { willReadFrequently: true });

function paint(layers, topAlpha = 1) {
  ctx.clearRect(0, 0, 1, 1);
  ctx.globalAlpha = 1;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, 1, 1);
  layers.forEach((c, i) => {
    // the top layer can be drawn see-through (text in a faded element)
    ctx.globalAlpha = i === layers.length - 1 ? topAlpha : 1;
    ctx.fillStyle = "#000";
    ctx.fillStyle = c;
    ctx.fillRect(0, 0, 1, 1);
  });
  ctx.globalAlpha = 1;
  const d = ctx.getImageData(0, 0, 1, 1).data;
  return [d[0], d[1], d[2]];
}

function alphaOf(c) {
  ctx.clearRect(0, 0, 1, 1);
  ctx.fillStyle = "rgba(0, 0, 0, 0)";
  ctx.fillStyle = c;
  ctx.fillRect(0, 0, 1, 1);
  return ctx.getImageData(0, 0, 1, 1).data[3] / 255;
}

function luminance([r, g, b]) {
  const f = (v) => {
    v /= 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}

// the next box out, the way it is drawn (through slots and shadow hosts)
const outward = (el) =>
  el.assignedSlot ||
  el.parentElement ||
  (el.getRootNode && el.getRootNode().host) ||
  null;

// background colours from the first opaque one out to the element
function backgroundLayers(el) {
  const layers = [];
  for (let n = el; n && n.nodeType === 1; n = outward(n)) {
    const c = globalThis.getComputedStyle(n).backgroundColor;
    const a = alphaOf(c);
    if (a > 0) {
      layers.unshift(c);
      if (a >= 0.99) {
        break;
      }
    }
  }
  return layers;
}

function opacity(el) {
  let o = 1;
  for (let n = el; n && n.nodeType === 1; n = outward(n)) {
    o *= parseFloat(globalThis.getComputedStyle(n).opacity);
  }
  return o;
}

const ownText = (el) =>
  [...el.childNodes]
    .filter((c) => c.nodeType === 3)
    .map((c) => c.textContent)
    .join("")
    .trim();

function* allIn(root) {
  for (const el of root.querySelectorAll("*")) {
    yield el;
    if (el.shadowRoot) {
      yield* allIn(el.shadowRoot);
    }
  }
}

function where(el) {
  const parts = [];
  for (let n = el, i = 0; n && n.nodeType === 1 && i < 4; n = outward(n), i++) {
    parts.unshift(
      n.localName +
        (n.id ? `#${n.id}` : "") +
        [...n.classList]
          .slice(0, 2)
          .map((c) => `.${c}`)
          .join(""),
    );
  }
  return parts.join(" > ");
}

/**
 * Every piece of text the theme draws that is on screen and below AA
 * (4.5:1, or 3:1 for large text)
 * @param {HTMLElement} theme
 * @param {string[]} [seen] collects the text that was checked
 * @returns {string[]}
 */
export function chromeContrastProblems(theme, seen = []) {
  const problems = [];
  const vw = globalThis.innerWidth;
  const vh = globalThis.innerHeight;
  for (const el of allIn(theme.shadowRoot)) {
    const text = ownText(el);
    if (!text || /^(style|script|template|title)$/.test(el.localName)) {
      continue;
    }
    const cs = globalThis.getComputedStyle(el);
    if (cs.visibility !== "visible" || cs.display === "none") {
      continue;
    }
    // on screen, and not a visually hidden label (1px, clipped)
    const r = el.getBoundingClientRect();
    if (
      r.width < 2 ||
      r.height < 2 ||
      r.right <= 0 ||
      r.bottom <= 0 ||
      r.left >= vw ||
      r.top >= vh ||
      el.closest("[hidden], .sr-only, .visually-hidden")
    ) {
      continue;
    }
    // text that is drawn at all is read as drawn: a faded element's text
    // blends into what is behind it
    const shown = opacity(el);
    if (shown < 0.05) {
      continue;
    }
    seen.push(text);
    const layers = backgroundLayers(el);
    const back = paint(layers);
    const fore = paint([`rgb(${back.join(",")})`, cs.color], shown);
    const a = luminance(fore);
    const b = luminance(back);
    const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    const size = parseFloat(cs.fontSize);
    const large =
      size >= 24 || (size >= 18.66 && parseInt(cs.fontWeight, 10) >= 700);
    if (ratio < (large ? 3 : 4.5)) {
      problems.push(
        `${where(el)} "${text.slice(0, 30)}" ${ratio.toFixed(2)}:1 (${
          cs.color
        } on ${layers.join(" / ") || "the page"})`,
      );
    }
  }
  return problems;
}
