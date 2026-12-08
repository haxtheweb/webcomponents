/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see License.md for full text.
 *
 * Draws HAX's placeholder media: the images a demo insert (demoSchema)
 * puts on a page until the author swaps in their own.
 *
 *   node scripts/generate-demo-media.mjs
 *
 * Every placeholder is plainly a placeholder (a small "Placeholder" tag
 * with its shape) and is also a small set piece from the era the Future
 * Traveler is in while you build: an 1880s WANTED poster with a reward of
 * innovation, a 1940s "The Future wants you" poster, a Gen X photocopied
 * flyer, an early web "under construction" page. The Traveler in each is
 * his real drawing for that era (hax-network-bar/lib/hax-future-traveler.js)
 * and the colors are the era's palette from the era contract
 * (hax-future-traveler-registry.js, haxtheweb/issues#3462), so a change
 * there is a re-run here.
 *
 * Writes elements/d-d-d/lib/demo-media/:
 *   placeholder-<shape>.svg            today (the URLs demoSchema names)
 *   eras/<era>/placeholder-<shape>.svg every other era
 * demoSchema always names today's file; era-demo-media.js swaps in the
 * active era's file when a block is inserted.
 *
 * Needs @lit-labs/ssr (a dev dependency) to draw the Traveler as static SVG.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { render } from "@lit-labs/ssr";
import { collectResultSync } from "@lit-labs/ssr/lib/render-result.js";
import { SHAPES, ERA_PIECES } from "../elements/d-d-d/lib/demo-media/era-demo-media.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.join(root, "elements/d-d-d/lib/demo-media");
const { futureTraveler, HAX_TRAVELER_ERAS } = await import(
  path.join(root, "elements/hax-network-bar/lib/hax-future-traveler.js")
);
const { HAX_TRAVELER_REGISTRY } = await import(
  path.join(root, "elements/hax-network-bar/lib/hax-future-traveler-registry.js")
);

const esc = (s) =>
  String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
const f1 = (n) => Number(n.toFixed(1));

// everything from "<!--" to "-->" and from "<?" to ">" cut out of text
function cutMarkers(text) {
  let out = "";
  let i = 0;
  while (i < text.length) {
    const comment = text.indexOf("<!--", i);
    const pi = text.indexOf("<?", i);
    const at = [comment, pi].filter((n) => n >= 0);
    if (!at.length) return out + text.slice(i);
    const start = Math.min(...at);
    out += text.slice(i, start);
    const isComment = start === comment;
    const end = text.indexOf(isComment ? "-->" : ">", start);
    if (end < 0) return out;
    i = end + (isComment ? 3 : 1);
  }
  return out;
}

// the Traveler as static SVG markup (inner content of his 24 x 24 drawing)
let travelerCount = 0;
function travelerInner(era) {
  // Lit's SSR part markers (<!--lit-part-->, <?>) are not part of the
  // drawing; cut them out until none are left
  let raw = collectResultSync(render(futureTraveler(era))).replace(/\s+/g, " ");
  let before;
  do {
    before = raw;
    raw = cutMarkers(raw);
  } while (raw !== before);
  const inner = raw.replace(/^.*?<svg[^>]*>/, "").replace(/<\/svg>\s*$/, "");
  // ids inside one drawing must not repeat across drawings in a file
  travelerCount++;
  return inner.replace(/(id="|url\(#)([^")]+)/g, `$1t${travelerCount}-$2`);
}
// place him: centered at cx, cy, size s (his 24 grid scaled)
const traveler = (era, cx, cy, s, ink) =>
  `<g transform="translate(${f1(cx - s / 2)} ${f1(cy - s / 2)}) scale(${f1(s / 24)})" color="${ink}">${travelerInner(era)}</g>`;

// fonts every system has a version of (an <img> SVG cannot load webfonts)
// average glyph width of each family, in em, to fit a line to the poster
const GLYPH = { sans: 0.56, serif: 0.55, slab: 0.6, mono: 0.62, poster: 0.46, pixel: 0.62 };
const FONTS = {
  sans: "system-ui, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
  serif: "Georgia, 'Times New Roman', Times, serif",
  slab: "Rockwell, 'Roboto Slab', Georgia, serif",
  mono: "'Courier New', Courier, ui-monospace, monospace",
  poster: "Impact, Haettenschweiler, 'Arial Narrow Bold', 'Arial Black', sans-serif",
  pixel: "'Courier New', Courier, monospace",
};

/* ---------- textures and props, each a function of the palette ---------- */
function pattern(id, w, h, body) {
  return `<pattern id="${id}" width="${w}" height="${h}" patternUnits="userSpaceOnUse">${body}</pattern>`;
}
const TEXTURE = {
  dots: (p, u) =>
    pattern("tx", u * 3, u * 3, `<circle cx="${u * 1.5}" cy="${u * 1.5}" r="${f1(u * 0.25)}" fill="${p.ink}" opacity=".08"/>`),
  stone: (p, u) =>
    pattern("tx", u * 9, u * 7, `<circle cx="${u}" cy="${u * 2}" r="${u * 0.5}" fill="${p.ink}" opacity=".08"/><circle cx="${u * 5}" cy="${u * 5}" r="${u * 0.8}" fill="${p.glow}" opacity=".08"/><circle cx="${u * 7}" cy="${u}" r="${u * 0.35}" fill="${p.ink}" opacity=".1"/>`),
  paper: (p, u) =>
    pattern("tx", u * 6, u * 6, `<path d="M0 ${u * 3}h${u * 6}" stroke="${p.ink}" stroke-width="${f1(u * 0.12)}" opacity=".06"/>`),
  lines: (p, u) =>
    pattern("tx", u * 4, u * 4, `<path d="M0 ${u * 4}L${u * 4} 0" stroke="${p.ink}" stroke-width="${f1(u * 0.3)}" opacity=".07"/>`),
  grid: (p, u) =>
    pattern("tx", u * 5, u * 5, `<path d="M${u * 5} 0V${u * 5}H0" fill="none" stroke="${p.accent}" stroke-width="${f1(u * 0.2)}" opacity=".25"/>`),
  scan: (p, u) =>
    pattern("tx", u, u * 1.2, `<rect width="${u}" height="${f1(u * 0.4)}" fill="${p.glow}" opacity=".18"/>`),
  pixel: (p, u) =>
    pattern("tx", u * 2, u * 2, `<rect width="${u}" height="${u}" fill="${p.accent}" opacity=".12"/>`),
  tile: (p, u) =>
    pattern("tx", u * 8, u * 8, `<rect width="${u * 4}" height="${u * 4}" fill="${p.ink}" opacity=".06"/><rect x="${u * 4}" y="${u * 4}" width="${u * 4}" height="${u * 4}" fill="${p.ink}" opacity=".06"/>`),
  stars: (p, u) =>
    pattern("tx", u * 14, u * 11, `<circle cx="${u * 2}" cy="${u * 3}" r="${f1(u * 0.25)}" fill="${p.ink}" opacity=".7"/><circle cx="${u * 9}" cy="${u * 1.5}" r="${f1(u * 0.18)}" fill="${p.ink}" opacity=".5"/><circle cx="${u * 11}" cy="${u * 8}" r="${f1(u * 0.3)}" fill="${p.glow}" opacity=".7"/><circle cx="${u * 5}" cy="${u * 9}" r="${f1(u * 0.15)}" fill="${p.ink}" opacity=".5"/>`),
  halftone: (p, u) =>
    pattern("tx", u * 2, u * 2, `<circle cx="${u}" cy="${u}" r="${f1(u * 0.45)}" fill="${p.ink}" opacity=".07"/>`),
};

// what sits behind the poster, filling the whole image
const BACKDROP = {
  rays: (p, w, h) => {
    const cx = w / 2;
    const cy = h * 1.05;
    const n = 18;
    let d = "";
    for (let i = 0; i < n; i += 2) {
      const a0 = Math.PI + (Math.PI * i) / n;
      const a1 = Math.PI + (Math.PI * (i + 1)) / n;
      const R = Math.max(w, h) * 1.4;
      d += `M${f1(cx)} ${f1(cy)}L${f1(cx + R * Math.cos(a0))} ${f1(cy + R * Math.sin(a0))}L${f1(cx + R * Math.cos(a1))} ${f1(cy + R * Math.sin(a1))}Z`;
    }
    return `<path d="${d}" fill="${p.accent}" opacity=".18"/>`;
  },
  rainbow: (p, w, h) => {
    const colors = ["#e8742c", "#f2b632", "#9bbf3a", "#2a9d8f", "#7a4fa0"];
    const r0 = Math.max(w, h) * 0.75;
    const band = Math.min(w, h) * 0.06;
    return colors
      .map(
        (c, i) =>
          `<circle cx="${f1(w / 2)}" cy="${f1(h * 1.15)}" r="${f1(r0 - i * band)}" fill="none" stroke="${c}" stroke-width="${f1(band)}" opacity=".75"/>`,
      )
      .join("");
  },
  stripes: (p, w, h) => {
    const colors = ["#e03c31", "#f68b1f", "#fdbb30", "#62bb47", "#009ddc"];
    const t = Math.min(w, h) * 0.035;
    return colors
      .map(
        (c, i) =>
          `<rect x="0" y="${f1(h - (colors.length - i) * t - t)}" width="${w}" height="${f1(t)}" fill="${c}"/>`,
      )
      .join("");
  },
  synth: (p, w, h) => {
    const hz = h * 0.62;
    let lines = "";
    for (let i = 1; i <= 6; i++) {
      const y = hz + ((h - hz) * i * i) / 36;
      lines += `<path d="M0 ${f1(y)}H${w}"/>`;
    }
    for (let i = -8; i <= 8; i++) {
      lines += `<path d="M${f1(w / 2 + i * w * 0.02)} ${f1(hz)}L${f1(w / 2 + i * w * 0.16)} ${h}"/>`;
    }
    const r = Math.min(w, h) * 0.22;
    return `<circle cx="${f1(w / 2)}" cy="${f1(hz)}" r="${f1(r)}" fill="${p.ink}" opacity=".35"/><g stroke="${p.accent}" stroke-width="${f1(Math.min(w, h) * 0.006)}" opacity=".55">${lines}</g>`;
  },
  waves: (p, w, h) => {
    const a = Math.min(w, h) * 0.03;
    const step = a * 4;
    let d = `M0 ${f1(h - a * 3)}`;
    for (let x = 0; x < w + step; x += step)
      d += `q${f1(step / 4)} ${f1(-a)} ${f1(step / 2)} 0t${f1(step / 2)} 0`;
    return `<path d="${d}V${h}H0Z" fill="${p.glow}" opacity=".35"/>`;
  },
  hazard: (p, w, h) => {
    const t = Math.min(w, h) * 0.07;
    let d = "";
    for (let x = -t * 2; x < w + t * 2; x += t * 2)
      d += `M${f1(x)} ${f1(h)}l${f1(t)} ${f1(-t)}h${f1(t)}l${f1(-t)} ${f1(t)}Z`;
    return `<rect y="${f1(h - t)}" width="${w}" height="${f1(t)}" fill="#ffd100"/><path d="${d}" fill="#111"/>`;
  },
  polys: (p, w, h) => {
    const s = Math.min(w, h) * 0.25;
    let d = "";
    for (let y = 0; y < h + s; y += s)
      for (let x = 0; x < w + s; x += s)
        if ((x / s + y / s) % 2 < 1) d += `M${f1(x)} ${f1(y)}l${f1(s)} 0l${f1(-s / 2)} ${f1(s)}Z`;
    return `<path d="${d}" fill="${p.accent}" opacity=".12"/>`;
  },
  rise: (p, w, h) => {
    const r = Math.min(w, h) * 0.3;
    let lines = "";
    for (let i = 0; i < 5; i++)
      lines += `<path d="M${f1(w * 0.05)} ${f1(h * (0.25 + i * 0.12))}h${f1(w * (0.1 + (i % 3) * 0.05))}"/>`;
    return `<circle cx="${f1(w / 2)}" cy="${f1(h * 1.02)}" r="${f1(r)}" fill="${p.accent}" opacity=".4"/><g stroke="${p.glow}" stroke-width="${f1(Math.min(w, h) * 0.008)}" stroke-linecap="round" opacity=".6">${lines}</g>`;
  },
};

/* ---------- the poster (the set piece) and its frame ---------- */
function frame(kind, p, x, y, w, h, u) {
  const r = f1(u);
  switch (kind) {
    case "wanted": {
      const nail = (nx, ny) =>
        `<circle cx="${f1(nx)}" cy="${f1(ny)}" r="${f1(u * 0.9)}" fill="${p.glow}"/><circle cx="${f1(nx)}" cy="${f1(ny)}" r="${f1(u * 0.4)}" fill="${p.ink}" opacity=".5"/>`;
      return `<rect x="${f1(x)}" y="${f1(y)}" width="${f1(w)}" height="${f1(h)}" fill="#efdcb2" transform="rotate(-1.2 ${f1(x + w / 2)} ${f1(y + h / 2)})"/><rect x="${f1(x + u * 1.5)}" y="${f1(y + u * 1.5)}" width="${f1(w - u * 3)}" height="${f1(h - u * 3)}" fill="none" stroke="${p.ink}" stroke-width="${f1(u * 0.4)}" transform="rotate(-1.2 ${f1(x + w / 2)} ${f1(y + h / 2)})"/>${nail(x + u * 2.5, y + u * 2.5)}${nail(x + w - u * 2.5, y + u * 2.5)}`;
    }
    case "cartouche":
      return `<rect x="${f1(x)}" y="${f1(y)}" width="${f1(w)}" height="${f1(h)}" rx="${f1(Math.min(w, h) * 0.22)}" fill="#f4e6bd" stroke="${p.ink}" stroke-width="${f1(u * 0.6)}"/><rect x="${f1(x + u * 1.4)}" y="${f1(y + u * 1.4)}" width="${f1(w - u * 2.8)}" height="${f1(h - u * 2.8)}" rx="${f1(Math.min(w, h) * 0.22 - u * 1.4)}" fill="none" stroke="${p.accent}" stroke-width="${f1(u * 0.3)}"/>`;
    case "tablet":
      return `<rect x="${f1(x)}" y="${f1(y)}" width="${f1(w)}" height="${f1(h)}" fill="#e7e0d3" stroke="#b9ad98" stroke-width="${f1(u * 0.8)}"/><rect x="${f1(x + u * 1.6)}" y="${f1(y + u * 1.6)}" width="${f1(w - u * 3.2)}" height="${f1(h - u * 3.2)}" fill="none" stroke="${p.glow}" stroke-width="${f1(u * 0.3)}"/>`;
    case "manuscript":
      return `<rect x="${f1(x)}" y="${f1(y)}" width="${f1(w)}" height="${f1(h)}" rx="${r}" fill="#f3e9cf"/><rect x="${f1(x + u * 1.2)}" y="${f1(y + u * 1.2)}" width="${f1(w - u * 2.4)}" height="${f1(h - u * 2.4)}" fill="none" stroke="${p.accent}" stroke-width="${f1(u * 0.5)}" stroke-dasharray="${f1(u * 1.2)} ${f1(u * 0.6)}"/>`;
    case "broadsheet":
      return `<rect x="${f1(x)}" y="${f1(y)}" width="${f1(w)}" height="${f1(h)}" fill="#f7f1e3" stroke="${p.ink}" stroke-width="${f1(u * 0.3)}"/><path d="M${f1(x + u * 2)} ${f1(y + h * 0.3)}H${f1(x + w - u * 2)}" stroke="${p.ink}" stroke-width="${f1(u * 0.3)}"/>`;
    case "sketch":
      return `<rect x="${f1(x)}" y="${f1(y)}" width="${f1(w)}" height="${f1(h)}" fill="#ecdcb5" transform="rotate(.8 ${f1(x + w / 2)} ${f1(y + h / 2)})"/><g fill="none" stroke="${p.ink}" stroke-width="${f1(u * 0.2)}" opacity=".5"><path d="M${f1(x + w * 0.06)} ${f1(y + h * 0.1)}q${f1(w * 0.1)} ${f1(-h * 0.12)} ${f1(w * 0.2)} 0q${f1(-w * 0.05)} ${f1(h * 0.08)} ${f1(-w * 0.2)} 0z"/><path d="M${f1(x + w * 0.78)} ${f1(y + h * 0.1)}l${f1(w * 0.14)} 0m${f1(-w * 0.07)} ${f1(-h * 0.04)}v${f1(h * 0.08)}"/><circle cx="${f1(x + w * 0.85)}" cy="${f1(y + h * 0.1)}" r="${f1(u * 2)}"/></g>`;
    case "nouveau":
      return `<rect x="${f1(x)}" y="${f1(y)}" width="${f1(w)}" height="${f1(h)}" rx="${f1(u * 3)}" fill="#fbf6e6" stroke="${p.ink}" stroke-width="${f1(u * 0.5)}"/><path d="M${f1(x + u * 2)} ${f1(y + h - u * 2)}C${f1(x + u * 2)} ${f1(y + h * 0.4)} ${f1(x + w * 0.3)} ${f1(y + u * 6)} ${f1(x + w / 2)} ${f1(y + u * 2)}C${f1(x + w * 0.7)} ${f1(y + u * 6)} ${f1(x + w - u * 2)} ${f1(y + h * 0.4)} ${f1(x + w - u * 2)} ${f1(y + h - u * 2)}" fill="none" stroke="${p.accent}" stroke-width="${f1(u * 0.5)}"/>`;
    case "deco": {
      const s = u * 1.6;
      return `<path d="M${f1(x + s)} ${f1(y)}H${f1(x + w - s)}V${f1(y + s)}H${f1(x + w)}V${f1(y + h - s)}H${f1(x + w - s)}V${f1(y + h)}H${f1(x + s)}V${f1(y + h - s)}H${f1(x)}V${f1(y + s)}H${f1(x + s)}Z" fill="#161616" stroke="${p.ink}" stroke-width="${f1(u * 0.5)}"/><path d="M${f1(x + w * 0.2)} ${f1(y + u * 2)}H${f1(x + w * 0.8)}M${f1(x + w * 0.2)} ${f1(y + h - u * 2)}H${f1(x + w * 0.8)}" stroke="${p.ink}" stroke-width="${f1(u * 0.3)}"/>`;
    }
    case "propaganda":
      return `<rect x="${f1(x)}" y="${f1(y)}" width="${f1(w)}" height="${f1(h)}" fill="#f5ead0" stroke="${p.glow}" stroke-width="${f1(u * 1.2)}"/><rect x="${f1(x)}" y="${f1(y + h - u * 3)}" width="${f1(w)}" height="${f1(u * 3)}" fill="#b3261e"/>`;
    case "fair":
      return `<rect x="${f1(x)}" y="${f1(y)}" width="${f1(w)}" height="${f1(h)}" rx="${f1(u * 4)}" fill="#fff8e6" stroke="${p.accent}" stroke-width="${f1(u * 0.7)}"/>`;
    case "cassette":
      return `<rect x="${f1(x)}" y="${f1(y)}" width="${f1(w)}" height="${f1(h)}" rx="${f1(u * 1.5)}" fill="#2b1a0f"/><rect x="${f1(x + u * 2)}" y="${f1(y + u * 2)}" width="${f1(w - u * 4)}" height="${f1(h - u * 4)}" rx="${f1(u)}" fill="#f6e7c1"/><path d="M${f1(x + u * 2)} ${f1(y + u * 5)}H${f1(x + w - u * 2)}" stroke="${p.accent}" stroke-width="${f1(u * 1.2)}"/>`;
    case "screen":
      return `<rect x="${f1(x)}" y="${f1(y)}" width="${f1(w)}" height="${f1(h)}" rx="${f1(u * 2)}" fill="#111" stroke="#6b6b6b" stroke-width="${f1(u * 1.2)}"/>`;
    case "neon":
      return `<rect x="${f1(x)}" y="${f1(y)}" width="${f1(w)}" height="${f1(h)}" rx="${f1(u * 2)}" fill="#1d0b2e" stroke="${p.ink}" stroke-width="${f1(u * 0.6)}"/><rect x="${f1(x - u * 0.6)}" y="${f1(y - u * 0.6)}" width="${f1(w + u * 1.2)}" height="${f1(h + u * 1.2)}" rx="${f1(u * 2.4)}" fill="none" stroke="${p.ink}" stroke-width="${f1(u * 1.6)}" opacity=".25"/>`;
    case "lcd":
      return `<rect x="${f1(x - u * 2)}" y="${f1(y - u * 2)}" width="${f1(w + u * 4)}" height="${f1(h + u * 4)}" rx="${f1(u * 2)}" fill="#8a8a8a"/><rect x="${f1(x)}" y="${f1(y)}" width="${f1(w)}" height="${f1(h)}" fill="${p.bg}" stroke="${p.ink}" stroke-width="${f1(u * 0.4)}"/>`;
    case "zine":
      return `<rect x="${f1(x)}" y="${f1(y)}" width="${f1(w)}" height="${f1(h)}" fill="#e9e4d8" transform="rotate(1.6 ${f1(x + w / 2)} ${f1(y + h / 2)})"/><rect x="${f1(x + w * 0.38)}" y="${f1(y - u * 1.2)}" width="${f1(w * 0.24)}" height="${f1(u * 2.4)}" fill="#c9c0a8" opacity=".85" transform="rotate(-3 ${f1(x + w / 2)} ${f1(y)})"/><path d="M${f1(x + w * 0.78)} ${f1(y + h * 0.1)}l${f1(-w * 0.06)} ${f1(h * 0.14)}l${f1(w * 0.05)} ${f1(h * 0.05)}l${f1(-w * 0.07)} ${f1(h * 0.16)}M${f1(x + w * 0.72)} ${f1(y + h * 0.24)}l${f1(-w * 0.08)} ${f1(-h * 0.03)}" fill="none" stroke="#2a2a28" stroke-width="${f1(u * 0.25)}" opacity=".6"/>`;
    case "window":
      return `<rect x="${f1(x)}" y="${f1(y)}" width="${f1(w)}" height="${f1(h)}" fill="#ffffff" stroke="#000" stroke-width="${f1(u * 0.3)}"/><rect x="${f1(x)}" y="${f1(y)}" width="${f1(w)}" height="${f1(u * 3)}" fill="#000080"/><rect x="${f1(x + w - u * 2.6)}" y="${f1(y + u * 0.5)}" width="${f1(u * 2)}" height="${f1(u * 2)}" fill="#c0c0c0" stroke="#000" stroke-width="${f1(u * 0.2)}"/>`;
    case "loading":
      return `<rect x="${f1(x)}" y="${f1(y)}" width="${f1(w)}" height="${f1(h)}" rx="${f1(u)}" fill="#26263a" stroke="${p.accent}" stroke-width="${f1(u * 0.4)}"/>`;
    case "terminal":
      return `<rect x="${f1(x)}" y="${f1(y)}" width="${f1(w)}" height="${f1(h)}" fill="#020a04" stroke="${p.glow}" stroke-width="${f1(u * 0.3)}"/>`;
    case "glossy":
      return `<rect x="${f1(x)}" y="${f1(y)}" width="${f1(w)}" height="${f1(h)}" rx="${f1(u * 3)}" fill="url(#gloss)" stroke="${p.glow}" stroke-width="${f1(u * 0.6)}"/>`;
    case "space":
      return `<rect x="${f1(x)}" y="${f1(y)}" width="${f1(w)}" height="${f1(h)}" rx="${f1(u * 3)}" fill="#121a48" stroke="${p.glow}" stroke-width="${f1(u * 0.5)}"/>`;
    case "cave":
      return `<path d="M${f1(x + w * 0.05)} ${f1(y + h * 0.1)}Q${f1(x + w * 0.5)} ${f1(y - h * 0.06)} ${f1(x + w * 0.95)} ${f1(y + h * 0.08)}Q${f1(x + w * 1.04)} ${f1(y + h * 0.5)} ${f1(x + w * 0.94)} ${f1(y + h * 0.92)}Q${f1(x + w * 0.5)} ${f1(y + h * 1.06)} ${f1(x + w * 0.06)} ${f1(y + h * 0.9)}Q${f1(x - w * 0.04)} ${f1(y + h * 0.5)} ${f1(x + w * 0.05)} ${f1(y + h * 0.1)}Z" fill="#5a4330"/><g fill="${p.accent}" opacity=".55"><circle cx="${f1(x + w * 0.12)}" cy="${f1(y + h * 0.2)}" r="${f1(u * 1.4)}"/><circle cx="${f1(x + w * 0.88)}" cy="${f1(y + h * 0.78)}" r="${f1(u * 1.1)}"/></g>`;
    case "sail":
      return `<rect x="${f1(x)}" y="${f1(y)}" width="${f1(w)}" height="${f1(h)}" rx="${r}" fill="#f8f1e4" stroke="${p.accent}" stroke-width="${f1(u * 0.6)}"/><path d="M${f1(x)} ${f1(y + u * 2.5)}H${f1(x + w)}M${f1(x)} ${f1(y + h - u * 2.5)}H${f1(x + w)}" stroke="${p.glow}" stroke-width="${f1(u * 0.5)}"/>`;
    case "card":
    default:
      return `<rect x="${f1(x)}" y="${f1(y)}" width="${f1(w)}" height="${f1(h)}" rx="${f1(u * 2)}" fill="#ffffff" stroke="${p.ink}" stroke-width="${f1(u * 0.4)}"/>`;
  }
}

/* ---------- one placeholder ---------- */
function placeholder(era, shape, variant = "a") {
  const piece = ERA_PIECES[era];
  const reg = HAX_TRAVELER_REGISTRY[era];
  const p = { ...reg.palette, ...(piece.palette || {}) };
  const S = SHAPES[shape];
  const [w, h] = S.size;
  const u = Math.min(w, h) / 60; // one unit; layouts are in units
  const lines = (variant === "b" && piece.b) || piece.a;
  const fonts = FONTS[piece.font] || FONTS.sans;
  const t = piece.text || {};
  const head = t.head || p.ink;
  const sub = t.sub || p.ink;
  // the poster: centered, inset from the edges
  const wide = w / h >= 1.8;
  const pw = wide ? Math.min(w * 0.62, h * 1.6) : Math.min(w * 0.78, h * 0.92);
  const ph = wide ? h * 0.78 : Math.min(h * 0.82, pw * (shape === "3x4" ? 1.45 : 0.95));
  const px = (w - pw) / 2;
  const py = (h - ph) / 2 - (wide ? 0 : u * 1.2);
  let inner;
  const cw = GLYPH[piece.font] || GLYPH.sans;
  const fit = (text, share) => (pw * share) / (Math.max(text.length, 4) * cw);
  const headSize = Math.min(fit(lines[0], piece.tracking ? 0.72 : 0.84), ph * (wide ? 0.2 : 0.15));
  const subSize = Math.max(
    Math.min(fit(lines[1], 0.8), ph * 0.075, headSize * 0.7),
    Math.min(ph * 0.055, fit(lines[1], 0.92)),
  );
  if (wide) {
    const ts = ph * 0.7;
    inner =
      traveler(era, px + ph * 0.5, py + ph / 2, ts, p.ink) +
      `<text x="${f1(px + ph * 0.95)}" y="${f1(py + ph * 0.48)}" font-family="${fonts}" font-size="${f1(Math.min(headSize * 0.9, ((pw - ph) * 0.92) / (Math.max(lines[0].length, 4) * cw)))}" font-weight="${piece.weight || 800}" fill="${head}" letter-spacing="${f1(piece.tracking ? u * 0.3 : 0)}">${esc(lines[0])}</text>` +
      `<text x="${f1(px + ph * 0.95)}" y="${f1(py + ph * 0.48 + subSize * 1.7)}" font-family="${fonts}" font-size="${f1(Math.min(subSize, ((pw - ph) * 0.92) / (Math.max(lines[1].length, 4) * cw)))}" font-weight="600" fill="${sub}">${esc(lines[1])}</text>`;
  } else {
    const ts = Math.min(pw * 0.5, ph * 0.46);
    // headline, Traveler, subline: one block, centered in the poster
    const gap = ph * 0.04;
    const block = headSize * 0.8 + gap + ts + gap + subSize;
    const top = py + (ph - block) / 2;
    const hy = top + headSize * 0.8;
    const ty = hy + gap + ts / 2;
    const sy = ty + ts / 2 + gap + subSize * 0.8;
    inner =
      `<text x="${f1(w / 2)}" y="${f1(hy)}" text-anchor="middle" font-family="${fonts}" font-size="${f1(headSize)}" font-weight="${piece.weight || 800}" fill="${head}" letter-spacing="${f1(piece.tracking ? u * 0.3 : 0)}">${esc(lines[0])}</text>` +
      traveler(era, w / 2, ty, ts, p.ink) +
      `<text x="${f1(w / 2)}" y="${f1(sy)}" text-anchor="middle" font-family="${fonts}" font-size="${f1(subSize)}" font-weight="600" fill="${sub}">${esc(lines[1])}</text>`;
  }
  const tex = TEXTURE[piece.texture || "dots"](p, u);
  const back = piece.backdrop ? BACKDROP[piece.backdrop](p, w, h) : "";
  const gloss =
    piece.frame === "glossy"
      ? `<linearGradient id="gloss" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".5" stop-color="#e8f4fc"/><stop offset=".51" stop-color="#cfe8f7"/><stop offset="1" stop-color="#ffffff"/></linearGradient>`
      : "";
  // the tag that says what it is: small, readable, always there
  const tagText = `Placeholder · ${S.label}`;
  const tagSize = Math.max(9, u * 2.6);
  const tagW = tagText.length * tagSize * 0.56 + tagSize;
  const tag = `<g><rect x="${f1(w - tagW - u * 1.5)}" y="${f1(h - tagSize * 1.9 - u * 1.5)}" width="${f1(tagW)}" height="${f1(tagSize * 1.9)}" rx="${f1(tagSize * 0.95)}" fill="#ffffff" opacity=".92"/><text x="${f1(w - tagW / 2 - u * 1.5)}" y="${f1(h - tagSize * 0.62 - u * 1.5)}" text-anchor="middle" font-family="${FONTS.sans}" font-size="${f1(tagSize)}" font-weight="700" fill="#262626">${esc(tagText)}</text></g>`;
  const title = `Placeholder image (${reg.label}): ${lines[0]} ${lines[1]}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-labelledby="t d">
<title id="t">${esc(title)}</title>
<desc id="d">${esc(`Placeholder art from HAX in the ${reg.label} era of the Future Traveler. Swap it for your own image.`)}</desc>
<defs>${tex}${gloss}</defs>
<rect width="${w}" height="${h}" fill="${p.bg}"/>
<rect width="${w}" height="${h}" fill="url(#tx)"/>
${back}
${frame(piece.frame, p, px, py, pw, ph, u)}
${inner}
${tag}
</svg>
`;
}

// a portrait of him on the wall, the way the castle hangs its owner's
function person(era) {
  const piece = ERA_PIECES[era];
  const reg = HAX_TRAVELER_REGISTRY[era];
  const p = { ...reg.palette, ...(piece.palette || {}) };
  const s = 300;
  const u = s / 60;
  const oval = piece.portrait === "oval";
  const frameEl = oval
    ? `<ellipse cx="150" cy="150" rx="118" ry="134" fill="#d4af37"/><ellipse cx="150" cy="150" rx="104" ry="120" fill="${p.bg}" stroke="#8a6a1f" stroke-width="3"/>`
    : `<rect x="26" y="26" width="248" height="248" rx="${f1(u * 3)}" fill="none" stroke="${p.accent}" stroke-width="${f1(u * 1.4)}"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${s} ${s}" width="${s}" height="${s}" role="img" aria-labelledby="t d">
<title id="t">${esc(`Placeholder person (${reg.label})`)}</title>
<desc id="d">Placeholder portrait from HAX: the Future Traveler stands in for a person. Swap it for a real photo.</desc>
<defs>${TEXTURE[piece.texture || "dots"](p, u)}</defs>
<rect width="${s}" height="${s}" fill="${oval ? "#3b2a1e" : p.bg}"/>
<rect width="${s}" height="${s}" fill="url(#tx)"/>
${frameEl}
${traveler(era, 150, 162, 176, p.ink)}
</svg>
`;
}

// a stamp from the era, worth one idea
function stamp(era) {
  const piece = ERA_PIECES[era];
  const reg = HAX_TRAVELER_REGISTRY[era];
  const p = { ...reg.palette, ...(piece.palette || {}) };
  const w = 100;
  const h = 120;
  let holes = "";
  for (let x = 5; x < w; x += 10) holes += `<circle cx="${x}" cy="0" r="3.6"/><circle cx="${x}" cy="${h}" r="3.6"/>`;
  for (let y = 5; y < h; y += 10) holes += `<circle cx="0" cy="${y}" r="3.6"/><circle cx="${w}" cy="${y}" r="3.6"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-labelledby="t d">
<title id="t">${esc(`Placeholder stamp (${reg.label})`)}</title>
<desc id="d">Placeholder postage stamp from HAX, worth one idea. Swap it for your own image.</desc>
<defs><mask id="m"><rect width="${w}" height="${h}" fill="#fff"/><g fill="#000">${holes}</g></mask></defs>
<g mask="url(#m)">
<rect width="${w}" height="${h}" fill="#fbf7ee"/>
<rect x="9" y="9" width="${w - 18}" height="${h - 18}" fill="${p.bg}" stroke="${p.ink}" stroke-width="1.2"/>
${traveler(era, 50, 54, 58, p.ink)}
<text x="${w / 2}" y="${h - 16}" text-anchor="middle" font-family="${FONTS.sans}" font-size="10" font-weight="800" fill="${p.ink}">1 IDEA</text>
</g>
</svg>
`;
}

/* ---------- write them ---------- */
const ids = HAX_TRAVELER_ERAS.map((e) => e.id);
const missing = ids.filter((id) => !ERA_PIECES[id] || !HAX_TRAVELER_REGISTRY[id]);
if (missing.length) {
  console.error(`no set piece or registry entry for: ${missing.join(", ")}`);
  process.exit(1);
}
let count = 0;
for (const era of ids) {
  const dir = era === "now" ? OUT : path.join(OUT, "eras", era);
  fs.mkdirSync(dir, { recursive: true });
  for (const shape of Object.keys(SHAPES)) {
    const S = SHAPES[shape];
    const svgText =
      S.kind === "person"
        ? person(era)
        : S.kind === "stamp"
          ? stamp(era)
          : placeholder(era, shape, S.variant || "a");
    fs.writeFileSync(path.join(dir, S.file), svgText);
    count++;
  }
}
console.log(`demo media: ${count} placeholder(s) for ${ids.length} era(s) in ${path.relative(root, OUT)}`);
