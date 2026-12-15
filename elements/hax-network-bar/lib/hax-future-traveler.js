/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { html, svg, css } from "lit";

/**
 * The Future Traveler across time. He has been to every era and carries its
 * best ideas in his pack, so the same icon can be drawn the way each era
 * would have drawn it. The eras run in time order after today, from cave
 * walls to the future we build; the full record for each (its leap, its
 * pillar, where people gathered, its cheat code) is in
 * hax-future-traveler-registry.js, the era contract
 * (haxtheweb/issues#3462). `from` names the haxtheweb/art poster an era is
 * drawn after, and is empty for an era that has no poster yet. `now` is the
 * icon as it ships (hax:future-traveler).
 *
 * Every era keeps the five parts (helmet, wordmark, goggle band, lenses,
 * bulb) and the two lens centers (8.2, 16.6 and 15.8, 16.6), so the goggles
 * and the camera overlay line up whichever era he is in.
 *
 * The network bar loads this file the first time its traveler is hovered,
 * focused or clicked, so a page that never touches him never downloads it.
 */
export const HAX_TRAVELER_ERAS = [
  { id: "now", label: "Today", from: "hax:future-traveler" },
  { id: "cave", label: "Cave walls", from: "" },
  { id: "egypt", label: "Egypt", from: "" },
  { id: "phoenicia", label: "Phoenicia", from: "" },
  { id: "rome", label: "Rome", from: "" },
  { id: "scribes", label: "Scholars and scribes", from: "" },
  { id: "press", label: "Printing press", from: "" },
  { id: "renaissance", label: "Renaissance", from: "" },
  { id: "steam", label: "1880s steam age", from: "hax_1880s_poster" },
  { id: "nouveau", label: "1900s modern marvel", from: "hax_1900s_poster" },
  { id: "deco", label: "1920s roaring twenties", from: "hax_1920s_poster" },
  { id: "wartime", label: "1940s home front", from: "" },
  {
    id: "tomorrow",
    label: "1960s world of tomorrow",
    from: "hax_tomorrow_all_poster",
  },
  { id: "rainbow", label: "1970s rainbow", from: "hax_1970s_poster" },
  { id: "stripes", label: "1980s home computer", from: "hax_1980s_poster" },
  { id: "neon", label: "1980s cyberpunk", from: "hax_1980s_cyberpunk_poster" },
  {
    id: "handheld",
    label: "Handheld, four greens",
    from: "hax_gameboy_poster",
  },
  { id: "genx", label: "1990s Gen X", from: "" },
  { id: "web", label: "1990s early web", from: "hax_1990s_poster" },
  { id: "polygon", label: "64-bit polygons", from: "hax_ps_poster" },
  { id: "terminal", label: "1999 terminal", from: "hax_hacker_poster" },
  { id: "flash", label: "2000s web cartoon", from: "" },
  { id: "future", label: "A ubiquitous future", from: "" },
];

/**
 * The World of Tomorrow posters come one to a pillar, each in its pillar's
 * color; the tomorrow era takes any of them as its tint.
 */
export const HAX_TRAVELER_PILLAR_TINTS = {
  ubiquity: "#2a7f86",
  accessible: "#1e407c",
  efficient: "#e98300",
  extensible: "#3ea39e",
  open: "#ffd100",
  agnostic: "#009cde",
  remixable: "#bc204b",
  sustainable: "#99cc00",
};

/** pillar colors light enough that the word on them is drawn in ink */
const LIGHT_TINTS = ["#e98300", "#ffd100", "#99cc00", "#3ea39e", "#009cde"];
const HELMET = "M3.2 15.4C3.2 9.6 7 6.6 12 6.6s8.8 3 8.8 8.8Z";
let made = 0;

/** the icon's parts, each colored by the era */
const parts = (o) => svg`
  ${o.back || ``}
  <path d="M12 6.6v-.8" fill="none" stroke="${o.stalk}" stroke-width="1.4" stroke-linecap="round"></path>
  ${
    o.bulbShape ||
    svg`<circle class="ft-bulb" cx="12" cy="4" r="1.8" fill="${o.bulb}" stroke="${o.bulbLine || "none"}" stroke-width=".6"></circle>`
  }
  <path d="${HELMET}" fill="${o.helmet}" stroke="${o.line || "none"}" stroke-width="${o.lineWidth || 0}" stroke-linejoin="round"></path>
  ${o.over || ``}
  ${
    o.word === false
      ? ``
      : svg`<text x="12" y="12.8" font-size="4.6" font-weight="900" fill="${o.word}" text-anchor="middle" font-family="${o.font || "Roboto, Arial, sans-serif"}">HAX</text>`
  }
  <rect x="3" y="14.4" width="18" height="2.4" rx="1.2" fill="${o.band}" stroke="${o.line || "none"}" stroke-width="${o.lineWidth || 0}"></rect>
  <g fill="${o.band}" stroke="${o.line || "none"}" stroke-width="${o.lineWidth || 0}">
    <circle cx="8.2" cy="16.6" r="3.4"></circle>
    <circle cx="15.8" cy="16.6" r="3.4"></circle>
  </g>
  <g class="ft-lens" fill="${o.lens}" stroke="${o.lensLine || "none"}" stroke-width=".5">
    <circle cx="8.2" cy="16.6" r="2.2"></circle>
    <circle cx="15.8" cy="16.6" r="2.2"></circle>
  </g>
  ${o.front || ``}`;

/**
 * A glow, drawn: the same outline again, wider and faint, under the real
 * one. A CSS filter on the svg would do it too, but leaves torn copies behind
 * when something inside it moves.
 */
const glow = (
  helmet,
  goggles,
  bulb,
) => svg`<g class="ft-glow" fill="none" stroke-linejoin="round" opacity=".3">
    <path d="${HELMET}" stroke="${helmet}" stroke-width="3"></path>
    <rect x="3" y="14.4" width="18" height="2.4" rx="1.2" stroke="${helmet}" stroke-width="2.6"></rect>
    <circle cx="8.2" cy="16.6" r="2.8" stroke="${goggles}" stroke-width="3"></circle>
    <circle cx="15.8" cy="16.6" r="2.8" stroke="${goggles}" stroke-width="3"></circle>
    <circle cx="12" cy="4" r="1.8" stroke="${bulb}" stroke-width="2.4"></circle>
  </g>`;

/** a star's points: n points, outer radius R, inner radius r */
const star = (cx, cy, R, r, n) =>
  Array.from({ length: n * 2 }, (_, k) => {
    const a = (Math.PI * k) / n - Math.PI / 2;
    const d = k % 2 ? r : R;
    return `${(cx + d * Math.cos(a)).toFixed(2)},${(cy + d * Math.sin(a)).toFixed(2)}`;
  }).join(" ");

/** a candle or torch flame standing where the bulb sits */
const flame = (fill, line) =>
  svg`<path class="ft-bulb ft-flame" d="M12 .8c1.4 1.4 1.9 2.4 1.9 3.3a1.9 1.9 0 0 1-3.8 0c0-.9.5-1.9 1.9-3.3z" fill="${fill}" stroke="${line}" stroke-width=".5" stroke-linejoin="round"></path>`;

/** HAX as straight strokes, for carved and painted lettering */
const haxStrokes = (cx, top, h, w, gap) => {
  const x = cx - (3 * w + 2 * gap) / 2;
  const b = top + h;
  const a = x + w + gap;
  const k = a + w + gap;
  const f = (n) => n.toFixed(2);
  return `M${f(x)} ${f(top)}V${f(b)}M${f(x + w)} ${f(top)}V${f(b)}M${f(x)} ${f(top + h / 2)}H${f(x + w)}M${f(a)} ${f(b)}L${f(a + w / 2)} ${f(top)}L${f(a + w)} ${f(b)}M${f(a + w * 0.24)} ${f(top + h * 0.64)}H${f(a + w * 0.76)}M${f(k)} ${f(top)}L${f(k + w)} ${f(b)}M${f(k + w)} ${f(top)}L${f(k)} ${f(b)}`;
};

/** a run of waves along y, starting at x0, n of them */
const waves = (y, x0, n) => `M${x0} ${y}` + "q1.5-1.3 3 0t3 0".repeat(n);

/** a laurel wreath around (cx, cy): six leaves a side */
const wreath = (cx, cy, r, fill, line) => {
  const leaves = [];
  [1, -1].forEach((side) => {
    for (let k = 0; k < 6; k++) {
      const deg = 112 + k * 27;
      const a = (deg * Math.PI) / 180;
      const x = (cx - side * r * Math.cos(a)).toFixed(2);
      const y = (cy - r * Math.sin(a)).toFixed(2);
      const rot = side * (55 - deg);
      leaves.push(
        svg`<ellipse cx="${x}" cy="${y}" rx=".95" ry=".4" transform="rotate(${rot} ${x} ${y})" fill="${fill}" stroke="${line}" stroke-width=".15"></ellipse>`,
      );
    }
  });
  return leaves;
};

/** the icon on a 12 by 12 grid of pixels, for the handheld era */
const PIXELS = [
  ".....BB.....",
  ".....BB.....",
  ".....SS.....",
  "...HHHHHH...",
  "..HHHHHHHH..",
  ".HHHHHHHHHH.",
  ".HVLVLLVLVH.",
  ".HVVVLLVVVH.",
  "GGGGGGGGGGGG",
  ".GEEG..GEEG.",
  ".GEEG..GEEG.",
  "..GG....GG..",
];
const pixels = (ink, only) => {
  const out = [];
  PIXELS.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      const c = row[x];
      let w = 1;
      while (x + w < row.length && row[x + w] === c) w++;
      if (ink[c] && (only ? only === c : c !== "E")) {
        out.push(
          svg`<rect x="${x * 2}" y="${y * 2}" width="${w * 2}" height="2" fill="${ink[c]}"></rect>`,
        );
      }
      x += w;
    }
  });
  return out;
};

/**
 * Gen X breaks like glass from a point of impact and snaps back: the drawing
 * is cut into these shards (24 by 24 grid), each flung its own way.
 * [polygon points, x, y, turn]
 */
const SHARDS = [
  ["12,13.4 12,-2 26,-2 26,6", 2.2, -3.2, 18],
  ["12,13.4 26,6 26,15", 3.6, -0.6, -24],
  ["12,13.4 26,15 26,26 16,26", 3, 3.4, 30],
  ["12,13.4 16,26 7,26", -0.4, 4, -14],
  ["12,13.4 7,26 -2,26 -2,17", -3.2, 3, 26],
  ["12,13.4 -2,17 -2,8", -3.8, -0.2, -30],
  ["12,13.4 -2,8 -2,-2 6,-2", -2.6, -3.4, 22],
  ["12,13.4 6,-2 12,-2", -0.6, -4, -18],
];

const ERA = {
  // as it ships; the bulb lights up when he is hovered
  now: () =>
    parts({
      stalk: "#1d5e3c",
      bulbShape: svg`<g class="ft-lit-rays" stroke="#f2b632" stroke-width=".5" stroke-linecap="round" opacity="0"><path d="M12 .2v1M8.8 1.3l.7.8M15.2 1.3l-.7.8M8.9 4H8M16 4h-.9"></path></g><circle class="ft-lit" cx="12" cy="4" r="1.8" fill="#e4e5e7" stroke="#5b5b5b" stroke-width=".6"></circle>`,
      helmet: "#bc204b",
      word: "#fff",
      band: "#1d5e3c",
      lens: "#2fd3e0",
    }),
  // ochre on stone by torchlight
  cave: () =>
    parts({
      back: svg`<g fill="#f0dfc2" opacity=".55"><circle cx="4.4" cy="5.2" r=".5"></circle><circle cx="6" cy="3.6" r=".4"></circle><circle cx="19.4" cy="5" r=".5"></circle><circle cx="18" cy="3.4" r=".4"></circle><circle cx="2.6" cy="8.4" r=".35"></circle><circle cx="21.4" cy="8.2" r=".35"></circle></g>`,
      stalk: "#8a5a2b",
      bulbShape: flame("#f2a33a", "#c2552d"),
      helmet: "#c2552d",
      line: "#f0dfc2",
      lineWidth: 0.4,
      over: svg`<path d="M5.6 13.6c.5-2.4 1.8-4.2 3.8-5.2M18.4 13.6c-.5-2.4-1.8-4.2-3.8-5.2" fill="none" stroke="#7a2f17" stroke-width=".5" stroke-linecap="round" stroke-dasharray="1.2 .8"></path>`,
      word: "#f0dfc2",
      font: "'Trebuchet MS', Verdana, sans-serif",
      band: "#8a5a2b",
      lens: "#f0dfc2",
    }),
  // the sun disc of Ra with a cobra, HAX in a cartouche, painted colors
  egypt: () => {
    const id = `ft-nemes-${++made}`;
    return parts({
      back: svg`<defs><clipPath id="${id}"><path d="${HELMET}"></path></clipPath></defs>`,
      stalk: "#e8b33a",
      bulbShape: svg`<path d="M9.7 5.6c-1.3.6-2.5 0-2.6-1.1-.1-.8.5-1.5 1.3-1.4" fill="none" stroke="#2e8b57" stroke-width=".6" stroke-linecap="round"></path><circle cx="8.5" cy="2.9" r=".55" fill="#1f5fa8" stroke="#e8b33a" stroke-width=".2"></circle><circle class="ft-bulb" cx="12" cy="3.5" r="2" fill="#c8401f" stroke="#e8b33a" stroke-width=".75"></circle>`,
      helmet: "#e8b33a",
      line: "#1a2b4a",
      lineWidth: 0.4,
      over: svg`<g clip-path="url(#${id})" stroke-width=".75"><path stroke="#1f5fa8" d="M3 8.6h4.6M3 11.4h3.6M3 14.2h3.2M16.4 8.6H21M17.4 11.4H21M17.8 14.2H21"></path><path stroke="#2e8b57" d="M3 10h4M17 10h4"></path><path stroke="#c8401f" d="M3 12.8h3.3M17.7 12.8H21"></path></g>
        <rect x="6.5" y="9.1" width="10.6" height="4.5" rx="2.2" fill="#1a2b4a" stroke="#e8b33a" stroke-width=".4"></rect><path d="M17.7 9.5v3.7" stroke="#1a2b4a" stroke-width=".55" stroke-linecap="round"></path>
        <path d="${haxStrokes(11.8, 10.1, 2.5, 1.8, 0.9)}" fill="none" stroke="#f1c75a" stroke-width=".55" stroke-linecap="square" stroke-linejoin="miter"></path>`,
      word: false,
      band: "#1a2b4a",
      lens: "#f3e6c0",
      lensLine: "#e8b33a",
      front: svg`<g fill="#1f5fa8"><circle cx="8.2" cy="16.6" r="1.05"></circle><circle cx="15.8" cy="16.6" r="1.05"></circle></g><g fill="#0d1526"><circle cx="8.2" cy="16.6" r=".45"></circle><circle cx="15.8" cy="16.6" r=".45"></circle></g><path d="M19.4 17.4c1 .2 1.7.8 2 1.7M4.6 17.4c-1 .2-1.7.8-2 1.7" fill="none" stroke="#1a2b4a" stroke-width=".6" stroke-linecap="round"></path>`,
    });
  },
  // traders' script, riding endless waves
  phoenicia: () => {
    const id = `ft-sea-${++made}`;
    return svg`<defs><clipPath id="${id}"><rect x="-1" y="19.6" width="26" height="6"></rect></clipPath></defs>
      <g class="ft-bob">${parts({
        stalk: "#2a1f3d",
        bulb: "#f2c14e",
        bulbLine: "#2a1f3d",
        helmet: "#6a2c70",
        line: "#2a1f3d",
        lineWidth: 0.4,
        over: svg`<path d="M7.6 12.8c.6-1.6 1-2.6 1.1-3.3M8 11.2c.8-.3 1.6-.4 2.4-.3M10.6 9.6c-.2 1.2-.5 2.2-.9 3.2M11.4 12.8c.4-.9 1-1.7 1.8-1.9.5-.1.6.4.4 1-.2.6-.3 1-.1 1 .3 0 .6-.3.9-.6M13.2 11.6c-.4.5-.6 1-.5 1.2M14.9 10.9c.7.5 1.3 1.2 1.6 2M16.6 10.8c-.6.6-1.3 1.3-2.1 2" fill="none" stroke="#fff6e0" stroke-width=".55" stroke-linecap="round" stroke-linejoin="round"></path>`,
        word: false,
        band: "#2a1f3d",
        lens: "#1e7fa3",
        lensLine: "#efe6d6",
      })}</g>
      <g clip-path="url(#${id})" fill="none" stroke-linecap="round"><path class="ft-wave" d="${waves(21.6, -12, 10)}" stroke="#1e7fa3" stroke-width=".8"></path><path class="ft-wave ft-wave-b" d="${waves(23.3, -15, 10)}" stroke="#4aa8c9" stroke-width=".7"></path></g>`;
  },
  // carved stone and incised capitals under a laurel wreath
  rome: () =>
    parts({
      back: svg`<g class="ft-wreath">${wreath(12, 3.7, 3.1, "#a88a2e", "#6b5518")}</g>`,
      stalk: "#6e604a",
      bulb: "#9b1c1c",
      bulbLine: "#c9a227",
      helmet: "#cdbfa6",
      line: "#6e604a",
      lineWidth: 0.5,
      over: svg`<path d="M5.4 12.9l1-.6M17.4 9.3l.9.7M16 14l.8-.3M7.6 9.2l.5.7" fill="none" stroke="#8d7f68" stroke-width=".3" stroke-linecap="round"></path>
        <text x="12.22" y="13.12" font-size="5" font-weight="700" fill="#f6efdd" text-anchor="middle" font-family="'Trajan Pro', Georgia, 'Times New Roman', serif" letter-spacing=".5">HAX</text>
        <text x="12" y="12.9" font-size="5" font-weight="700" fill="#4a3d2c" text-anchor="middle" font-family="'Trajan Pro', Georgia, 'Times New Roman', serif" letter-spacing=".5">HAX</text>`,
      word: false,
      band: "#9b1c1c",
      lens: "#f1ece4",
      lensLine: "#4a3d2c",
    }),
  // a vellum page: an illuminated H, a candle and a quill that writes
  scribes: () =>
    parts({
      stalk: "none",
      bulbShape: svg`<rect x="11.35" y="4.6" width="1.3" height="2.1" fill="#efe6c8" stroke="#5a3a22" stroke-width=".25"></rect><g transform="translate(2.4 -.4) scale(.8)">${flame("#f6c445", "#c8701e")}</g>`,
      helmet: "#f3e9cf",
      line: "#5a3a22",
      lineWidth: 0.5,
      over: svg`<path d="M5 11.2h14M4.2 13.6h15.6M6.6 8.8h10.8" fill="none" stroke="#cdb78c" stroke-width=".18"></path>
        <rect x="5.5" y="8.9" width="3.9" height="4.7" fill="#1f4e8c" stroke="#c89b2a" stroke-width=".4"></rect>
        <path d="M6.6 9.9v2.7M8.3 9.9v2.7M6.6 11.25h1.7" fill="none" stroke="#f1d27a" stroke-width=".65" stroke-linecap="round"></path>
        <g fill="#b3261e"><circle cx="5.95" cy="9.35" r=".2"></circle><circle cx="8.95" cy="9.35" r=".2"></circle><circle cx="5.95" cy="13.15" r=".2"></circle><circle cx="8.95" cy="13.15" r=".2"></circle></g>
        <text x="12.9" y="13" font-size="4.6" font-weight="700" fill="#2a1a10" text-anchor="middle" font-family="'Old English Text MT', UnifrakturCook, Luminari, 'URW Bookman', Georgia, serif">AX</text>
        <g class="ft-quill"><path d="M16.6 12 22.8 1.4c1 2.7.2 5.8-2.2 8.4-1 1.1-2.3 1.9-4 2.2z" fill="#fbf6e8" stroke="#5a3a22" stroke-width=".3" stroke-linejoin="round"></path><path d="M16.4 12.4 22.6 1.8M19.2 7.6l2.2-.5M18.2 9.3l2-.2M20.3 5.8l1.9-.9" fill="none" stroke="#5a3a22" stroke-width=".22"></path><path d="M16.6 12l-.8 1.3" stroke="#1a1008" stroke-width=".55" stroke-linecap="round"></path></g>`,
      word: false,
      band: "#6b4a2e",
      lens: "#f3e9cf",
      lensLine: "#c89b2a",
    }),
  // a broadsheet: black ink, with the red layer a touch out of register
  press:
    () => svg`<g class="ft-register" transform="translate(.8 .6)" opacity=".9">${parts({ stalk: "#b3261e", bulb: "#b3261e", helmet: "#b3261e", word: false, band: "#b3261e", lens: "#b3261e" })}</g>
    ${parts({ stalk: "#1a1a1a", bulb: "#efe7d8", bulbLine: "#1a1a1a", helmet: "#1a1a1a", word: "#efe7d8", font: "Rockwell, 'Courier New', Georgia, serif", band: "#1a1a1a", lens: "#efe7d8" })}`,
  // a red-chalk notebook sketch: construction lines, schematic goggles,
  // a flying machine's wings
  renaissance: () => {
    const id = `ft-sketch-${++made}`;
    const S = "#8a3b22";
    const wing = (cls) =>
      svg`<g class="ft-wing ${cls}" fill="none" stroke="${S}" stroke-linecap="round" stroke-linejoin="round"><path stroke-width=".4" d="M3.5 12.6-.9 6.4M3.5 12.6-1.8 9.2M3.5 12.6-1.7 12M3.5 12.6-.6 14.6"></path><path stroke-width=".28" d="M-.9 6.4q-1 1.3-.9 2.8-.5 1.4.1 2.8 0 1.4 1.1 2.6M1.6 9.9l-1.4 3.9M2.5 11.2l-3.6-.7"></path></g>`;
    return svg`<defs><filter id="${id}" x="-30%" y="-30%" width="160%" height="160%"><feTurbulence type="fractalNoise" baseFrequency=".8" numOctaves="2" seed="7" result="n"></feTurbulence><feDisplacementMap in="SourceGraphic" in2="n" scale=".4"></feDisplacementMap></filter></defs>
      <g filter="url(#${id})" fill="none" stroke="${S}" stroke-linecap="round">
        <g stroke-width=".16" opacity=".7"><circle cx="12" cy="12.6" r="10.9"></circle><rect x="2.3" y="2.9" width="19.4" height="19.4"></rect><path d="M12 .6v23M.8 16.6h22.4M8.2 11.6v9.6M15.8 11.6v9.6" stroke-dasharray=".6 .5"></path></g>
        ${wing("ft-wing-l")}<g transform="translate(24 0) scale(-1 1)">${wing("ft-wing-r")}</g>
        <path d="M12 6.6v-.9" stroke-width=".5"></path>
        <circle class="ft-bulb" cx="12" cy="4" r="1.8" fill="#e6d2a8" stroke-width=".45"></circle><circle cx="12.1" cy="3.95" r="1.95" stroke-width=".16"></circle><path d="M10.9 4h2.2M12 2.9v2.2" stroke-width=".18"></path>
        <path d="${HELMET}" fill="#e6d2a8" stroke-width=".5" stroke-linejoin="round"></path><path d="${HELMET}" stroke-width=".18" transform="translate(.18 -.14)"></path>
        <path d="M4.2 14.6l1.3-2M4.4 13l1.6-2.4M5 11.6l1.6-2.2M5.9 10.4l1.5-1.9M7 9.3l1.2-1.4M17.6 9.2l1.4 1.9M18.6 10.8l1.2 2M19.4 12.8l.6 1.8" stroke-width=".2"></path>
        <text x="12" y="12.9" font-size="4.7" font-weight="700" font-style="italic" fill="${S}" stroke="none" text-anchor="middle" font-family="'Apple Chancery', 'URW Chancery L', 'Lucida Calligraphy', Georgia, serif">HAX</text>
        <rect x="3" y="14.4" width="18" height="2.4" rx="1.2" fill="#e6d2a8" stroke-width=".4"></rect>
        <g fill="#e6d2a8" stroke-width=".45"><circle cx="8.2" cy="16.6" r="3.4"></circle><circle cx="15.8" cy="16.6" r="3.4"></circle></g>
        <g stroke-width=".18"><circle cx="8.3" cy="16.5" r="3.55"></circle><circle cx="15.7" cy="16.7" r="3.55"></circle></g>
        <g class="ft-lens" stroke-width=".35"><circle cx="8.2" cy="16.6" r="2.2"></circle><circle cx="15.8" cy="16.6" r="2.2"></circle></g>
        <g stroke-width=".18"><circle cx="8.2" cy="16.6" r="1"></circle><circle cx="15.8" cy="16.6" r="1"></circle><path d="M6.7 15.1l3 3M14.3 15.1l3 3M6.4 17.6l1.2-1.6M14 17.6l1.2-1.6"></path>
          <path d="M4.8 21.4h6.8M4.8 21v.8M11.6 21v.8M12.4 21.4h6.8M12.4 21v.8M19.2 21v.8"></path>
          <path d="M15 1.3q.4-.4.8 0t.8 0 .8 0 .8 0 .8 0 .8 0M15.4 2.3q.4-.4.8 0t.8 0 .8 0 .8 0 .8 0M2.6 22.9q.4-.4.8 0t.8 0 .8 0 .8 0 .8 0 .8 0 .8 0"></path></g>
      </g>`;
  },
  // an engraving: knurled black goggle rims like the real hat's, and a
  // smokestack for a bulb
  steam: () =>
    parts({
      stalk: "none",
      bulbShape: svg`<g fill="#9a9080"><circle class="ft-puff" cx="12.3" cy="1.5" r=".8"></circle><circle class="ft-puff ft-puff-b" cx="13.5" cy=".5" r="1"></circle><circle class="ft-puff ft-puff-c" cx="15.1" cy="-.7" r="1.25"></circle></g><path d="M10.8 6.7 11.15 3.3h1.7l.35 3.4z" fill="#3d2b1f"></path><path d="M10.3 3.3h3.4l-.4-1.1h-2.6z" fill="#3d2b1f"></path><rect x="10.95" y="4.5" width="2.1" height=".55" fill="#b8862f"></rect>`,
      helmet: "#ead8b2",
      line: "#3d2b1f",
      lineWidth: 0.6,
      over: svg`<path d="M4.6 14.2c.3-2.2 1.3-4 2.9-5.2M19.4 14.2c-.3-2.2-1.3-4-2.9-5.2M5.6 14.4c.2-1.5.8-2.8 1.8-3.8M18.4 14.4c-.2-1.5-.8-2.8-1.8-3.8" fill="none" stroke="#3d2b1f" stroke-width=".3" stroke-linecap="round"></path>`,
      word: "#24150c",
      font: "Georgia, 'Times New Roman', serif",
      band: "#2a211a",
      lens: "#e4eeee",
      lensLine: "#b8862f",
      // each knurled rim turns on its own lens, like focusing binoculars
      front: svg`<g fill="none"><circle cx="8.2" cy="16.6" r="3.25" stroke="#141414" stroke-width="1.5"></circle><circle cx="15.8" cy="16.6" r="3.25" stroke="#141414" stroke-width="1.5"></circle>
        <g stroke="#6a6a6a" stroke-width="1.1" stroke-dasharray=".22 .46"><circle class="ft-dial" cx="8.2" cy="16.6" r="3.45"></circle><circle class="ft-dial ft-dial-alt" cx="15.8" cy="16.6" r="3.45"></circle></g>
        <path d="M6.9 15.6c.4-.5.9-.8 1.5-.9M14.5 15.6c.4-.5.9-.8 1.5-.9" stroke="#ffffff" stroke-width=".4" stroke-linecap="round"></path></g>`,
    }),
  // art nouveau: cream, teal and gold, whiplash curves, a carbon-filament bulb
  nouveau: () =>
    parts({
      back: svg`<path class="ft-sway" d="M2.2 20.4c-1.4-4.6.2-9 3.4-11.6M21.8 20.4c1.4-4.6-.2-9-3.4-11.6M1.6 12.2c.2-1.6 1.2-2.6 2.6-2.6M22.4 12.2c-.2-1.6-1.2-2.6-2.6-2.6" fill="none" stroke="#c9a94e" stroke-width=".7" stroke-linecap="round"></path>`,
      stalk: "#6b6a2f",
      bulbShape: svg`<path class="ft-edison" d="M12 .7c1.5 0 2.5 1.1 2.5 2.4 0 .9-.5 1.5-.9 2-.3.4-.5.7-.5 1.1h-2.2c0-.4-.2-.7-.5-1.1-.4-.5-.9-1.1-.9-2C9.5 1.8 10.5.7 12 .7z" fill="#f3ecd6" fill-opacity=".5" stroke="#6b6a2f" stroke-width=".4"></path><path class="ft-filament" d="M11.2 6V4.1l.4-1 .4 1 .4-1 .4 1V6" fill="none" stroke="#b8862f" stroke-width=".38" stroke-linejoin="round" stroke-linecap="round"></path><rect x="10.9" y="5.9" width="2.2" height=".8" rx=".2" fill="#6b6a2f"></rect>`,
      helmet: "#2f6f6a",
      line: "#f3ecd6",
      lineWidth: 0.5,
      word: "#f3ecd6",
      font: "Georgia, 'Times New Roman', serif",
      band: "#6b6a2f",
      lens: "#e0bf5a",
    }),
  // art deco: black and gold, a sunburst behind him
  deco: () =>
    parts({
      back: svg`<g class="ft-rays" stroke="#d4af37" stroke-width=".5" stroke-linecap="round">
        <path d="M12 15V.6M12 15 5.2 2.2M12 15l6.8-12.8M12 15 .8 6.4M12 15l11.2-8.6M12 15 .4 11.6M12 15l11.6-3.4"></path>
      </g>`,
      stalk: "#d4af37",
      bulb: "#d4af37",
      helmet: "#101010",
      line: "#d4af37",
      lineWidth: 0.7,
      over: svg`<path d="M5.4 13.9c.5-3.2 3-5.6 6.6-5.6s6.1 2.4 6.6 5.6" fill="none" stroke="#d4af37" stroke-width=".35"></path>`,
      word: "#d4af37",
      band: "#101010",
      lens: "#d4af37",
    }),
  // the home front: an olive steel helmet, a leather chin strap, a gold
  // star like a medal of commendation
  wartime: () =>
    parts({
      back: svg`<g class="ft-strap"><path d="M4.5 15C4 19.6 7.2 23 12 23s8-3.4 7.5-8" fill="none" stroke="#7a5a34" stroke-width=".95" stroke-linecap="round"></path><path d="M4.5 15C4 19.6 7.2 23 12 23s8-3.4 7.5-8" fill="none" stroke="#a37c4b" stroke-width=".25" stroke-dasharray=".5 .5"></path><rect x="10.9" y="22.2" width="2.2" height="1.5" rx=".25" fill="#efe3c4" stroke="#3a2c18" stroke-width=".4"></rect></g>`,
      stalk: "#8a6414",
      bulbShape: svg`<polygon class="ft-star" points="${star(12, 3.3, 2.7, 1.1, 5)}" fill="#e8b33a" stroke="#8a6414" stroke-width=".35" stroke-linejoin="round"></polygon><polygon points="${star(12, 3.3, 1.2, 0.5, 5)}" fill="#f6d778"></polygon>`,
      helmet: "#5a6130",
      line: "#2c3018",
      lineWidth: 0.35,
      over: svg`<path d="M5.2 13.6c.5-2.9 2-4.9 4.2-5.9" fill="none" stroke="#7b8440" stroke-width=".9" stroke-linecap="round"></path><path d="M3.5 14.7C7 13.8 17 13.8 20.5 14.7" fill="none" stroke="#7a4a2a" stroke-width=".7" stroke-linecap="round"></path>`,
      word: "#efe3c4",
      font: "Stencil, Impact, 'Arial Black', sans-serif",
      band: "#8a6a3a",
      lens: "#cfe0e6",
      lensLine: "#2c3018",
    }),
  // a 1960s travel poster, in the color of one pillar
  tomorrow: (tint) =>
    parts({
      back: svg`<circle cx="12" cy="12" r="11.4" fill="#f3e6c4"></circle>
        <ellipse class="ft-orbit" cx="12" cy="11.4" rx="11" ry="3.4" fill="none" stroke="${tint}" stroke-width=".7" transform="rotate(-18 12 11.4)"></ellipse>
        <path d="M19.6 3.4l.4 1 1 .4-1 .4-.4 1-.4-1-1-.4 1-.4z" fill="#e8742c"></path>`,
      stalk: "#1a2a44",
      bulb: "#fff7df",
      bulbLine: "#1a2a44",
      helmet: tint,
      line: "#1a2a44",
      lineWidth: 0.5,
      word: LIGHT_TINTS.includes(tint) ? "#1a2a44" : "#fff7df",
      band: "#1a2a44",
      lens: "#fff7df",
    }),
  // the 1970s: one rainbow arch inside another, and an arcade joystick knob
  rainbow: () => {
    const arch = (s, fill) =>
      svg`<path d="${HELMET}" fill="${fill}" transform="translate(12 15.4) scale(${s}) translate(-12 -15.4)"></path>`;
    return parts({
      stalk: "none",
      bulbShape: svg`<g class="ft-stick"><path d="M12 6.4V3.4" fill="none" stroke="#f6e7c1" stroke-width="1" stroke-linecap="round"></path><circle cx="12" cy="2.6" r="2" fill="#d32d1f" stroke="#3a1e0e" stroke-width=".4"></circle><circle cx="11.3" cy="1.9" r=".55" fill="#ff9a86"></circle></g><rect x="10" y="5.9" width="4" height="1" rx=".35" fill="#151515"></rect>`,
      helmet: "#6b3a1e",
      over: svg`${arch(0.86, "#c8402a")}${arch(0.72, "#e8742c")}${arch(0.58, "#f2b632")}${arch(0.44, "#f6e7c1")}`,
      word: false,
      band: "#6b3a1e",
      lens: "#f2b632",
    });
  },
  // the home computer: built from stripes, and on hover the whole mark
  // flips from white on dark to dark on white
  stripes: () => {
    const id = `ft-stripes-${++made}`;
    return svg`<g class="ft-flip" style="color:var(--ft-flip-ink, #ffffff)"><rect class="ft-plate" x="-2" y="-2" width="28" height="28" rx="3" style="fill:var(--ft-flip-plate, none)"></rect>${parts(
      {
        back: svg`<defs><clipPath id="${id}"><path d="${HELMET}"></path></clipPath></defs>`,
        stalk: "currentColor",
        bulb: "currentColor",
        helmet: "none",
        over: svg`<g clip-path="url(#${id})" stroke="currentColor" stroke-width=".8">
          <path d="M0 7.4h24M0 9h24M0 10.6h24M0 12.2h24M0 13.8h24M0 15.4h24"></path>
        </g>`,
        word: false,
        band: "currentColor",
        lens: "#262626",
        front: svg`<path d="M6.6 16.6h3.2M14.2 16.6h3.2" stroke="currentColor" stroke-width=".8"></path>`,
      },
    )}</g>`;
  },
  // cyberpunk: nothing but neon tube
  neon: () =>
    parts({
      back: glow("#ff4fb0", "#2fe6ff", "#ffe14a"),
      stalk: "#2fe6ff",
      bulb: "none",
      bulbLine: "#ffe14a",
      helmet: "none",
      line: "#ff4fb0",
      lineWidth: 0.9,
      word: "#ff4fb0",
      band: "none",
      lens: "none",
      lensLine: "#2fe6ff",
    }),
  // a handheld screen: twelve pixels square, four greens; his goggle eyes
  // blink and his bulb flips on
  handheld: () => {
    const ink = {
      B: "#8bac0f",
      S: "#306230",
      H: "#306230",
      V: "#0f380f",
      L: "#9bbc0f",
      G: "#0f380f",
      E: "#9bbc0f",
    };
    return svg`<g shape-rendering="crispEdges">
      <rect width="24" height="24" fill="#9bbc0f"></rect>
      ${pixels(ink)}
      <path d="M9.5 0h5v4.5h-5z" fill="none" stroke="#0f380f" stroke-width="1"></path>
      <g class="ft-eyes">${pixels(ink, "E")}</g>
      <g class="ft-pixlit" opacity="0">${pixels({ B: "#e6f7a8" }, "B")}<g fill="#0f380f"><rect x="6" y="0" width="2" height="2"></rect><rect x="16" y="0" width="2" height="2"></rect><rect x="5" y="3" width="2" height="1"></rect><rect x="17" y="3" width="2" height="1"></rect></g></g>
    </g>`;
  },
  // Gen X: the red cap, a monogram outlined in white, slim dark shades;
  // on hover he breaks like glass and snaps back
  genx: () => {
    const base = `ft-shard-${++made}`;
    const cap = svg`<path d="M12 6.6v-.8" fill="none" stroke="#8a9a4a" stroke-width="1.4" stroke-linecap="round"></path><circle class="ft-bulb" cx="12" cy="4" r="1.8" fill="#ffd21f" stroke="#5b5b5b" stroke-width=".6"></circle>
      <path d="${HELMET}" fill="#d22630"></path><path d="M12 6.8c-2.6 1.8-3.8 4.6-4 8.4M12 6.8c2.6 1.8 3.8 4.6 4 8.4" fill="none" stroke="#9b1b30" stroke-width=".5"></path><circle cx="12" cy="6.7" r=".8" fill="#9b1b30"></circle>
      <text x="12" y="13.3" font-size="6" font-weight="900" fill="#0e1736" stroke="#ffffff" stroke-width=".75" paint-order="stroke" stroke-linejoin="round" text-anchor="middle" letter-spacing="-.55" font-family="Georgia, 'Times New Roman', serif">HAX</text>
      <path d="M3.2 15.5h17.6" fill="none" stroke="#c9ccd1" stroke-width=".5" stroke-linecap="round"></path><rect x="4.4" y="14.7" width="6.8" height="3.5" rx="1.7" fill="#101317" stroke="#c9ccd1" stroke-width=".45"></rect><path d="M5.7 15.7h1.9" stroke="#7fd1ff" stroke-width=".4" stroke-linecap="round"></path>
      <path d="M11.2 15.7q.8-.8 1.6 0" fill="none" stroke="#c9ccd1" stroke-width=".45"></path><rect x="12.8" y="14.7" width="6.8" height="3.5" rx="1.7" fill="#101317" stroke="#c9ccd1" stroke-width=".45"></rect><path d="M14.1 15.7H16" stroke="#7fd1ff" stroke-width=".4" stroke-linecap="round"></path>`;
    return svg`<defs>${SHARDS.map(
      ([points], i) =>
        svg`<clipPath id="${base}-${i}"><polygon points="${points}"></polygon></clipPath>`,
    )}</defs>
      ${SHARDS.map(
        ([, x, y, turn], i) =>
          svg`<g class="ft-shard" style="--ft-dx:${x}px;--ft-dy:${y}px;--ft-turn:${turn}deg" clip-path="url(#${base}-${i})"><g>${cap}</g></g>`,
      )}`;
  },
  // the early web: a rainbow fill, a hard drop shadow and a ribbed
  // starburst that pulses
  web: () => {
    const id = `ft-web-${++made}`;
    return svg`<defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#ff3b7f"></stop><stop offset=".35" stop-color="#ffd23f"></stop>
        <stop offset=".7" stop-color="#3fe08a"></stop><stop offset="1" stop-color="#3fa9ff"></stop>
      </linearGradient></defs>
      <g transform="translate(.9 .9)" opacity=".9">${parts({ stalk: "#1b1b8f", bulb: "#1b1b8f", helmet: "#1b1b8f", word: false, band: "#1b1b8f", lens: "#1b1b8f" })}</g>
      ${parts({
        stalk: "#8a8a8a",
        bulbShape: svg`<polygon class="ft-burst" points="${star(12, 3.3, 3, 1.9, 12)}" fill="#ffff33" stroke="#1b1b8f" stroke-width=".35" stroke-linejoin="round"></polygon>`,
        helmet: `url(#${id})`,
        line: "#1b1b8f",
        lineWidth: 0.4,
        word: "#fff",
        font: "'Comic Sans MS', 'Comic Neue', cursive",
        band: "#ececec",
        lens: "#0000ee",
      })}`;
  },
  // 32-bit: every surface a flat-shaded polygon, floating
  polygon: () => svg`<g class="ft-float">
    <path d="M12 6.6v-.8" fill="none" stroke="#7d8790" stroke-width="1.4"></path>
    <path class="ft-bulb" d="M12 2 13.8 3.1v1.9L12 6l-1.8-1V3.1z" fill="#ffe14a"></path>
    <path d="M12 2 13.8 3.1 12 4.1 10.2 3.1z" fill="#fff3a6"></path>
    <path d="M3.2 15.4 4.6 10.4 8 7.6 12 6.6V15.4z" fill="#a51a3f"></path>
    <path d="M12 6.6 16 7.6 19.4 10.4 20.8 15.4H12z" fill="#d42a57"></path>
    <path d="M4.6 10.4 8 7.6 12 6.6 16 7.6 19.4 10.4 12 11.8z" fill="#ef5b82"></path>
    <path d="M2.8 14.4h18.4l-.8 2.4H3.6z" fill="#17694a"></path>
    <g class="ft-lens">
      <path d="M8.2 13.4 10.6 14.6 11.4 16.8 10.4 19 8.2 19.8 6 19 5 16.8 5.8 14.6z" fill="#1aa7a0"></path>
      <path d="M8.2 13.4 10.6 14.6 8.2 16.6 5.8 14.6z" fill="#7be3dc"></path>
      <path d="M15.8 13.4 18.2 14.6 19 16.8 18 19 15.8 19.8 13.6 19 12.6 16.8 13.4 14.6z" fill="#1aa7a0"></path>
      <path d="M15.8 13.4 18.2 14.6 15.8 16.6 13.4 14.6z" fill="#7be3dc"></path>
    </g></g>`,
  // a terminal: green phosphor, drawn in dashes, with a cursor
  terminal: () =>
    svg`${parts({
      back: glow("#33ff66", "#33ff66", "#33ff66"),
      stalk: "#33ff66",
      bulb: "none",
      bulbLine: "#33ff66",
      helmet: "none",
      line: "#33ff66",
      lineWidth: 0.6,
      over: svg`<path d="${HELMET}" fill="none" stroke="#33ff66" stroke-width=".5" stroke-dasharray=".5 .7" transform="translate(12 15.4) scale(.8) translate(-12 -15.4)"></path>`,
      word: "#33ff66",
      font: "'Courier New', ui-monospace, monospace",
      band: "none",
      lens: "none",
      lensLine: "#33ff66",
    })}<rect class="ft-cursor" x="20" y="19.6" width="2.4" height="3" fill="#33ff66"></rect>`,
  // a web cartoon of the 2000s: thick ink outline, flat color, eyes that
  // roll around
  flash: () =>
    parts({
      stalk: "#111111",
      bulb: "#ffe14d",
      bulbLine: "#111111",
      helmet: "#e5352b",
      line: "#111111",
      lineWidth: 1,
      word: "#ffffff",
      font: "'Comic Sans MS', 'Trebuchet MS', sans-serif",
      band: "#2f9bd8",
      lens: "#ffffff",
      lensLine: "#111111",
      front: svg`<g fill="#111111"><circle class="ft-roll" style="transform-origin:8.2px 16.6px" cx="9.1" cy="17.2" r=".9"></circle><circle class="ft-roll ft-roll-r" style="transform-origin:15.8px 16.6px" cx="16.7" cy="17.2" r=".9"></circle></g><path d="M6.4 9.6c1-1.2 2.3-1.9 3.8-2.1" fill="none" stroke="#ffffff" stroke-width=".8" stroke-linecap="round"></path>`,
    }),
  // today's Traveler, tilted up and heading off into space, trailing his
  // colors, Eureka! lit
  future:
    () => svg`<g fill="#e8f0ff"><circle class="ft-twinkle" cx="2.2" cy="3" r=".35"></circle><circle class="ft-twinkle ft-twinkle-b" cx="21.6" cy="2.2" r=".3"></circle><circle class="ft-twinkle" cx="22.4" cy="21" r=".35"></circle><circle class="ft-twinkle ft-twinkle-b" cx="5" cy="22.4" r=".25"></circle><circle cx="18.2" cy="23" r=".2"></circle><circle cx="1.2" cy="12.4" r=".2"></circle></g>
    <g class="ft-warp"><g transform="rotate(-13 12 13) translate(1.6 0)">
      <g class="ft-speed" fill="none" stroke-linecap="round" stroke-dasharray="3 1.6"><path d="M2.4 9.8h-7" stroke="#bc204b" stroke-width=".7" opacity=".85"></path><path d="M1.8 12.6h-8.4" stroke="#ffd21f" stroke-width=".5" opacity=".7"></path><path d="M2 15.6h-7.4" stroke="#2fd3e0" stroke-width=".7" opacity=".85"></path></g>
      ${parts({
        stalk: "#1d5e3c",
        bulbShape: svg`<g stroke="#ffd21f" stroke-width=".5" stroke-linecap="round"><path d="M12 .2v1M8.8 1.3l.7.8M15.2 1.3l-.7.8M8.9 4H8M16 4h-.9"></path></g><circle class="ft-bulb" cx="12" cy="4" r="1.8" fill="#ffd21f" stroke="#b8860b" stroke-width=".6"></circle>`,
        helmet: "#bc204b",
        word: "#fff",
        band: "#1d5e3c",
        lens: "#2fd3e0",
      })}
    </g></g>`,
};

/**
 * The Future Traveler as one era drew him.
 * @param {string} era an id from HAX_TRAVELER_ERAS; anything else is today
 * @param {string} tint the tomorrow era's color: a pillar from
 *   HAX_TRAVELER_PILLAR_TINTS, or any color
 */
export function futureTraveler(era = "now", tint = "ubiquity") {
  const draw = ERA[era] || ERA.now;
  return html`<svg
    class="future-traveler"
    data-era="${ERA[era] ? era : "now"}"
    viewBox="0 0 24 24"
    aria-hidden="true"
    focusable="false"
  >
    ${draw(HAX_TRAVELER_PILLAR_TINTS[tint] || tint)}
  </svg>`;
}

/** Today remixes the other eras on a grid this many blocks to a side */
export const HAX_TRAVELER_REMIX_GRID = 3;

/**
 * Today's remix: the Future Traveler cut into a grid of blocks, each drawn
 * in its own era, like a puzzle cube part way through a turn.
 * @param {Array<string>} cells an era id for each block, row by row
 *   (HAX_TRAVELER_REMIX_GRID squared of them)
 * @param {Array<string>} tints the tomorrow era's pillar for each block
 */
export function futureTravelerMix(cells = [], tints = []) {
  const n = HAX_TRAVELER_REMIX_GRID;
  const side = 24 / n;
  const id = `ft-mix-${++made}`;
  return html`<svg
    class="future-traveler"
    data-era="remix"
    viewBox="0 0 24 24"
    aria-hidden="true"
    focusable="false"
  >
    <defs>
      ${cells.map(
        (_, i) =>
          svg`<clipPath id="${id}-${i}"><rect x="${(i % n) * side}" y="${Math.floor(i / n) * side}" width="${side}" height="${side}"></rect></clipPath>`,
      )}
    </defs>
    ${cells.map((era, i) => {
      const draw = ERA[era] || ERA.now;
      const tint = tints[i] || "ubiquity";
      return svg`<g clip-path="url(#${id}-${i})">${draw(HAX_TRAVELER_PILLAR_TINTS[tint] || tint)}</g>`;
    })}
  </svg>`;
}

/**
 * Today's hover: remix the eras he has been to a block at a time, like
 * turning a puzzle cube, then bring every block back to today, row by row.
 * No more than three blocks change a second and nothing flashes. Every
 * place he is drawn as today shares this, so he hovers the same anywhere.
 * @param {Function} show called with (cells, tints) for futureTravelerMix,
 *   first right away (all today) and then at every turn
 * @param {Function} done called once he has landed back on today
 * @returns {Function} stops the remix where it is (done is not called)
 */
export function remixTraveler(show, done) {
  const n = HAX_TRAVELER_REMIX_GRID;
  const ids = HAX_TRAVELER_ERAS.map((e) => e.id).filter((id) => id !== "now");
  const tints = Object.keys(HAX_TRAVELER_PILLAR_TINTS);
  const pick = (list) => list[Math.floor(Math.random() * list.length)];
  const cells = Array.from({ length: n * n }, (_, i) => i);
  let steps = 5 + Math.floor(Math.random() * 4);
  let row = 0;
  let timer = null;
  let mix = cells.map(() => "now");
  const mixTints = cells.map(() => pick(tints));
  const set = (which, era) => {
    mix = [...mix];
    which.forEach((i) => {
      mix[i] = era;
    });
    show(mix, mixTints);
  };
  const tick = () => {
    if (steps-- > 0) {
      const k = Math.floor(Math.random() * n);
      const turn = Math.random();
      if (turn < 0.2) {
        set(
          cells.filter((i) => Math.floor(i / n) === k),
          pick(ids),
        );
      } else if (turn < 0.35) {
        set(
          cells.filter((i) => i % n === k),
          pick(ids),
        );
      } else {
        set([pick(cells)], pick(ids));
      }
      timer = globalThis.setTimeout(tick, 380);
      return;
    }
    if (row < n) {
      set(
        cells.filter((i) => Math.floor(i / n) === row),
        "now",
      );
      row++;
      timer = globalThis.setTimeout(tick, 340);
      return;
    }
    timer = null;
    done();
  };
  show(mix, mixTints);
  timer = globalThis.setTimeout(tick, 250);
  return () => {
    globalThis.clearTimeout(timer);
    timer = null;
  };
}

/**
 * Styles. The svg takes --future-traveler-size. Put the class ft-glitch on
 * its host for a moment to tear between two eras (the host swaps the era
 * halfway through); hover or focus on a host with class ft-host runs each
 * era's own small motion. Nothing moves for a visitor who asks for less,
 * and nothing changes faster than three times a second or flashes: the
 * tear shifts and slices the drawing without inverting or recoloring it.
 */
export const HaxFutureTravelerStyles = css`
  svg.future-traveler {
    display: block;
    flex: none;
    width: var(--future-traveler-size, 36px);
    height: var(--future-traveler-size, 36px);
    overflow: visible;
  }
  .ft-bulb,
  .ft-eyes,
  .ft-glow,
  .ft-dial,
  .ft-rays,
  .ft-orbit,
  .ft-sway,
  .ft-cursor,
  .ft-wing,
  .ft-register,
  .ft-burst,
  .ft-float,
  .ft-warp,
  .ft-star,
  .ft-wreath,
  .ft-bob,
  .ft-puff,
  .ft-shard {
    transform-box: fill-box;
    transform-origin: center;
  }
  .ft-stick,
  .ft-roll,
  .ft-strap,
  .ft-quill {
    transform-box: view-box;
  }
  .ft-stick {
    transform-origin: 12px 6.4px;
  }
  .ft-strap {
    transform-origin: 12px 15px;
  }
  .ft-quill {
    transform-origin: 15.8px 13.3px;
  }
  .ft-orbit {
    transform: rotate(-18deg);
  }
  svg.future-traveler[data-era="handheld"] {
    image-rendering: pixelated;
  }
  /* lights coming on are a change of state, not motion */
  .ft-lit,
  .ft-lit-rays,
  .ft-edison,
  .ft-filament {
    transition:
      fill 0.15s,
      stroke 0.15s,
      opacity 0.15s,
      fill-opacity 0.15s;
  }
  .ft-host:hover .ft-lit,
  .ft-host:focus-visible .ft-lit {
    fill: #ffd21f;
    stroke: #b8860b;
  }
  .ft-host:hover .ft-lit-rays,
  .ft-host:focus-visible .ft-lit-rays {
    opacity: 1;
  }
  .ft-host:hover .ft-edison,
  .ft-host:focus-visible .ft-edison {
    fill: #ffe08a;
    fill-opacity: 0.95;
  }
  .ft-host:hover .ft-filament,
  .ft-host:focus-visible .ft-filament {
    stroke: #ff7a00;
  }
  @media (prefers-reduced-motion: no-preference) {
    .ft-glitch svg.future-traveler {
      animation: ft-glitch 0.32s steps(1, end);
    }
    .ft-host:hover .ft-bulb,
    .ft-host:focus-visible .ft-bulb {
      animation: ft-blink 1.1s ease-in-out infinite;
    }
    .ft-host:hover .ft-flame,
    .ft-host:focus-visible .ft-flame {
      transform-origin: 50% 100%;
      animation: ft-flame 0.5s ease-in-out infinite;
    }
    .ft-host:hover .ft-dial,
    .ft-host:focus-visible .ft-dial {
      animation: ft-focus 1.6s ease-in-out infinite;
    }
    .ft-host:hover .ft-dial-alt,
    .ft-host:focus-visible .ft-dial-alt {
      animation: ft-focus-alt 1.3s ease-in-out infinite;
    }
    .ft-host:hover .ft-rays,
    .ft-host:focus-visible .ft-rays {
      transform-origin: 50% 100%;
      animation: ft-fan 1.1s ease-in-out infinite;
    }
    .ft-host:hover .ft-orbit,
    .ft-host:focus-visible .ft-orbit {
      animation: ft-tilt 1.1s ease-in-out infinite;
    }
    .ft-host:hover .ft-sway,
    .ft-host:focus-visible .ft-sway,
    .ft-host:hover .ft-wreath,
    .ft-host:focus-visible .ft-wreath {
      animation: ft-fan 1.2s ease-in-out infinite;
    }
    .ft-host:hover .ft-cursor,
    .ft-host:focus-visible .ft-cursor {
      animation: ft-cursor 0.7s steps(1, end) infinite;
    }
    .ft-host:hover .ft-eyes,
    .ft-host:focus-visible .ft-eyes {
      animation: ft-wink 1.6s steps(1, end) infinite;
    }
    .ft-host:hover .ft-pixlit,
    .ft-host:focus-visible .ft-pixlit {
      animation: ft-pixlit 0.8s steps(1, end) infinite;
    }
    .ft-host:hover .ft-glow,
    .ft-host:focus-visible .ft-glow {
      animation: ft-hum 1.3s ease-in-out infinite;
    }
    .ft-host:hover .ft-wave,
    .ft-host:focus-visible .ft-wave {
      animation: ft-wave 1.6s linear infinite;
    }
    .ft-host:hover .ft-wave-b,
    .ft-host:focus-visible .ft-wave-b {
      animation: ft-wave 2.3s linear infinite reverse;
    }
    .ft-host:hover .ft-bob,
    .ft-host:focus-visible .ft-bob {
      animation: ft-bob 1.6s ease-in-out infinite;
    }
    .ft-host:hover .ft-quill,
    .ft-host:focus-visible .ft-quill {
      animation: ft-write 0.9s ease-in-out infinite;
    }
    .ft-host:hover .ft-register,
    .ft-host:focus-visible .ft-register {
      animation: ft-register 1.2s ease-in-out infinite;
    }
    .ft-host:hover .ft-wing-l,
    .ft-host:focus-visible .ft-wing-l {
      transform-origin: 100% 80%;
      animation: ft-flap 0.9s ease-in-out infinite;
    }
    .ft-host:hover .ft-wing-r,
    .ft-host:focus-visible .ft-wing-r {
      transform-origin: 100% 80%;
      animation: ft-flap 0.9s ease-in-out infinite;
    }
    .ft-host:hover .ft-puff,
    .ft-host:focus-visible .ft-puff {
      animation: ft-puff 1.5s ease-out infinite;
    }
    .ft-host:hover .ft-puff-b,
    .ft-host:focus-visible .ft-puff-b {
      animation-delay: 0.3s;
    }
    .ft-host:hover .ft-puff-c,
    .ft-host:focus-visible .ft-puff-c {
      animation-delay: 0.6s;
    }
    .ft-host:hover .ft-star,
    .ft-host:focus-visible .ft-star {
      animation: ft-gleam 1.4s ease-in-out infinite;
    }
    .ft-host:hover .ft-strap,
    .ft-host:focus-visible .ft-strap {
      animation: ft-swing 1.8s ease-in-out infinite;
    }
    .ft-host:hover .ft-filament,
    .ft-host:focus-visible .ft-filament {
      animation: ft-blink 0.5s ease-in-out infinite;
    }
    .ft-host:hover .ft-stick,
    .ft-host:focus-visible .ft-stick {
      animation: ft-stick 1s ease-in-out infinite;
    }
    .ft-host:hover .ft-flip,
    .ft-host:focus-visible .ft-flip {
      animation: ft-flip 1.6s steps(1, end) infinite;
    }
    .ft-host:hover .ft-shard,
    .ft-host:focus-visible .ft-shard {
      animation: ft-shatter 1.2s cubic-bezier(0.2, 0.8, 0.3, 1) both;
    }
    .ft-host:hover .ft-burst,
    .ft-host:focus-visible .ft-burst {
      animation: ft-burst 0.7s ease-in-out infinite;
    }
    .ft-host:hover .ft-float,
    .ft-host:focus-visible .ft-float {
      animation: ft-float 1.8s ease-in-out infinite;
    }
    .ft-host:hover .ft-roll,
    .ft-host:focus-visible .ft-roll {
      animation: ft-roll 0.7s linear infinite;
    }
    .ft-host:hover .ft-roll-r,
    .ft-host:focus-visible .ft-roll-r {
      animation: ft-roll 0.9s linear infinite reverse;
    }
    .ft-host:hover .ft-warp,
    .ft-host:focus-visible .ft-warp {
      animation: ft-warp 3.6s ease-in-out infinite;
    }
    .ft-host:hover .ft-speed,
    .ft-host:focus-visible .ft-speed {
      animation: ft-streak 1.1s linear infinite;
    }
    .ft-host:hover .ft-twinkle,
    .ft-host:focus-visible .ft-twinkle {
      animation: ft-hum 2.2s ease-in-out infinite;
    }
    .ft-host:hover .ft-twinkle-b,
    .ft-host:focus-visible .ft-twinkle-b {
      animation-delay: 1.1s;
    }
  }
  /* the tear between two eras: slices shift and fringe, nothing inverts */
  @keyframes ft-glitch {
    0% {
      transform: translate(0, 0);
      clip-path: inset(0 0 0 0);
    }
    20% {
      transform: translate(-2px, 1px) skewX(12deg);
      clip-path: inset(12% 0 55% 0);
      filter: drop-shadow(1px 0 #2fe6ff) drop-shadow(-1px 0 #ff4fb0);
    }
    45% {
      transform: translate(2px, -1px) skewX(-10deg);
      clip-path: inset(58% 0 8% 0);
      filter: drop-shadow(-1px 0 #2fe6ff) drop-shadow(1px 0 #ffe14a);
    }
    70% {
      transform: translate(-1px, 0) skewX(6deg);
      clip-path: inset(30% 0 30% 0);
      filter: drop-shadow(1px 0 #2fe6ff) drop-shadow(-1px 0 #ff4fb0);
    }
    100% {
      transform: translate(0, 0);
      clip-path: inset(0 0 0 0);
    }
  }
  @keyframes ft-blink {
    50% {
      opacity: 0.45;
    }
  }
  @keyframes ft-flame {
    50% {
      transform: scale(0.88, 1.12) skewX(6deg);
    }
  }
  @keyframes ft-focus {
    35% {
      transform: rotate(60deg);
    }
    70% {
      transform: rotate(-25deg);
    }
  }
  @keyframes ft-focus-alt {
    40% {
      transform: rotate(-50deg);
    }
    75% {
      transform: rotate(30deg);
    }
  }
  @keyframes ft-fan {
    50% {
      transform: scale(1.08);
    }
  }
  @keyframes ft-tilt {
    50% {
      transform: rotate(-32deg);
    }
  }
  @keyframes ft-wink {
    0%,
    100% {
      opacity: 1;
    }
    42%,
    50% {
      opacity: 0;
    }
    58% {
      opacity: 1;
    }
    64%,
    70% {
      opacity: 0;
    }
  }
  @keyframes ft-pixlit {
    0%,
    49% {
      opacity: 1;
    }
    50%,
    100% {
      opacity: 0;
    }
  }
  @keyframes ft-hum {
    50% {
      opacity: 0.55;
    }
  }
  @keyframes ft-cursor {
    50% {
      opacity: 0;
    }
  }
  @keyframes ft-wave {
    100% {
      transform: translateX(-6px);
    }
  }
  @keyframes ft-bob {
    50% {
      transform: translateY(-0.5px) rotate(-1.5deg);
    }
  }
  @keyframes ft-write {
    0%,
    100% {
      transform: rotate(0);
    }
    25% {
      transform: rotate(-5deg) translate(-0.5px, 0.1px);
    }
    60% {
      transform: rotate(4deg) translate(0.5px, -0.2px);
    }
  }
  @keyframes ft-register {
    50% {
      transform: translate(1.5px, 1.1px);
    }
  }
  @keyframes ft-flap {
    50% {
      transform: rotate(14deg);
    }
  }
  @keyframes ft-puff {
    0% {
      transform: translate(-1px, 1.6px) scale(0.4);
      opacity: 0;
    }
    30% {
      opacity: 0.95;
    }
    100% {
      transform: translate(1.4px, -1.6px) scale(1.25);
      opacity: 0;
    }
  }
  @keyframes ft-gleam {
    50% {
      transform: scale(1.18) rotate(8deg);
    }
  }
  @keyframes ft-swing {
    0%,
    100% {
      transform: rotate(-4deg);
    }
    50% {
      transform: rotate(4deg);
    }
  }
  @keyframes ft-stick {
    0%,
    100% {
      transform: rotate(-20deg);
    }
    50% {
      transform: rotate(20deg);
    }
  }
  @keyframes ft-flip {
    50% {
      --ft-flip-ink: #111111;
      --ft-flip-plate: #ffffff;
    }
  }
  @keyframes ft-shatter {
    0% {
      transform: none;
    }
    35% {
      transform: translate(var(--ft-dx), var(--ft-dy)) rotate(var(--ft-turn));
    }
    60%,
    100% {
      transform: none;
    }
  }
  @keyframes ft-burst {
    50% {
      transform: scale(1.4) rotate(15deg);
    }
  }
  @keyframes ft-float {
    50% {
      transform: translateY(-1.4px);
    }
  }
  @keyframes ft-roll {
    100% {
      transform: rotate(360deg);
    }
  }
  @keyframes ft-warp {
    0%,
    100% {
      transform: none;
    }
    50% {
      transform: translate(0.5px, -0.45px);
    }
  }
  @keyframes ft-streak {
    100% {
      stroke-dashoffset: 4.6;
    }
  }
`;
