/**
 * Copyright 2026 haxtheweb
 * @license Apache-2.0, see LICENSE for full text.
 */
/**
 * The ecosystem web's data model, layout and geometry, kept free of the DOM so
 * it can be tested on its own. Ported from the PRAW ecosystem player
 * (https://github.com/haxtheweb/praw/tree/main/ecosystem); the source format is
 * the same: a Mermaid flowchart subset with `%%@` annotations, plus a JSON file
 * of details per web.
 */

// DDD named colours a tile may use (`color=<name>` on its %%@ line)
export const COLORS = {
  pughBlue: "#96bee6",
  beaverBlue: "#1e407c",
  nittanyNavy: "#001e44",
  slateGray: "#314d64",
  creekTeal: "#3ea39e",
  skyBlue: "#009cde",
  shrineTan: "#b88965",
  roarGolden: "#bf8226",
  original87Pink: "#bc204b",
  discoveryCoral: "#f2665e",
  wonderPurple: "#491d70",
  athertonViolet: "#ac8dce",
  inventOrange: "#e98300",
  keystoneYellow: "#ffd100",
  opportunityGreen: "#008755",
  futureLime: "#99cc00",
  forestGreen: "#4a7729",
  landgrantBrown: "#6a3028",
  limestoneGray: "#a2aaad",
  coalyGray: "#262626",
};
/**
 * The icon motions a tile can name: the DDD icon motion library
 * (@haxtheweb/d-d-d/lib/DDDMotion.js, DDDMotionIconNames).
 */
export const MOTIONS = [
  "pop",
  "wiggle",
  "tilt",
  "beat",
  "lift",
  "spin",
  "nudge",
  "strike",
  "glow",
];
/**
 * Names a web written before the library was named may still use: the
 * scale motion was called pulse, which in DDD is the attention ring.
 */
const MOTION_ALIASES = { pulse: "beat" };
const SHAPES = {
  "((": "circle",
  "{{": "hex",
  "[[": "org",
  "[(": "cyl",
  "([": "pill",
  "[": "box",
  ">": "talk",
};
const OPENERS = ["((", "{{", "[[", "[(", "([", "[", ">"];
const CLOSERS = ["))", "}}", "]]", ")]", "])", "]"];
const ARROWS = ["-.->", "-->", "---", "--o", "==>"];
const WORD = /^\w+$/;
/** text between brackets, without its surrounding spaces and quotes */
function unquote(s) {
  let t = String(s).trim();
  if (t.startsWith('"')) t = t.slice(1);
  if (t.endsWith('"')) t = t.slice(0, -1);
  return t.trim();
}
const KINDS = {
  "-->": "rel",
  "==>": "pillar",
  "-.->": "schema",
  "--o": "org",
  "---": "contrib",
};
export const KIND_ORDER = ["pillar", "contrib", "org", "schema", "rel"];
export const DEF_RINGS = [0, 182, 440, 640, 880];
export const DEF_SIZES = [92, 62, 50, 46, 40];
const TAU = Math.PI * 2;
const wrap = (a) => {
  a %= TAU;
  return a < 0 ? a + TAU : a;
};
const adiff = (a, b) => {
  const d = wrap(a - b);
  return d > Math.PI ? d - TAU : d;
};

/** `a=1 b portal=x` -> {a: "1", b: true, portal: "x"} */
export function kv(s) {
  const o = {};
  (s || "")
    .split(/\s+/)
    .filter(Boolean)
    .forEach((p) => {
      const i = p.indexOf("=");
      if (i < 0) o[p] = true;
      else o[p.slice(0, i)] = p.slice(i + 1);
    });
  return o;
}

/** WCAG relative luminance of a #rrggbb colour */
export function luminance(hex) {
  const c = [1, 3, 5]
    .map((i) => parseInt(hex.substr(i, 2), 16) / 255)
    .map((v) =>
      v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4),
    );
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
/** black or white, whichever reads better on the tile colour */
export function glyphFor(hex) {
  const L = luminance(hex);
  return (L + 0.05) / 0.05 >= 1.05 / (L + 0.05) ? "#000" : "#fff";
}

/** Parse one web's .mmd text. Returns {groups, nodes (Map), edges, errors, rings, sizes}. */
export function parseWeb(text) {
  const groups = [];
  const nodes = new Map();
  const edges = [];
  const errors = [];
  const ann = [];
  const lay = {};
  let cur = null;
  String(text || "")
    .split(/\r?\n/)
    .forEach((raw, i) => {
      // one space between words, so the matching below never backtracks over runs of whitespace
      const l = raw.split(/\s/).filter(Boolean).join(" ");
      const ln = i + 1;
      if (!l) return;
      if (l.startsWith("%%@")) {
        const w = l.slice(3).trim().split(" ");
        if ((w[0] === "group" || w[0] === "node") && WORD.test(w[1] || ""))
          ann.push({ t: w[0], id: w[1], a: kv(w.slice(2).join(" ")), ln });
        else if (w[0] === "layout") {
          const a = kv(w.slice(1).join(" "));
          if (a.rings) lay.rings = String(a.rings).split(",").map(Number);
          if (a.sizes) lay.sizes = String(a.sizes).split(",").map(Number);
        } else if (w[0] !== "scene")
          errors.push(`Line ${ln}: unknown annotation "${w[0]}"`);
        return;
      }
      if (
        l.startsWith("%%") ||
        l.startsWith("flowchart") ||
        l.startsWith("graph")
      )
        return;
      if (l.startsWith("subgraph ")) {
        const rest = l.slice(9);
        const cut = [rest.indexOf(" "), rest.indexOf("[")].filter(
          (x) => x >= 0,
        );
        const id = cut.length ? rest.slice(0, Math.min(...cut)) : rest;
        const a = rest.indexOf("[");
        const b = rest.lastIndexOf("]");
        const label = a >= 0 && b > a ? unquote(rest.slice(a + 1, b)) : "";
        if (WORD.test(id)) {
          cur = { id, label: label || id, tier: 2 };
          groups.push(cur);
          return;
        }
      }
      if (l === "end") {
        cur = null;
        return;
      }
      const head = l.match(/^\w+/);
      if (head) {
        const id = head[0];
        const rest = l.slice(id.length).trim();
        const arrow = ARROWS.find((x) => rest.startsWith(x));
        if (arrow) {
          let tail = rest.slice(arrow.length).trim();
          let label = "";
          if (tail.startsWith("|")) {
            const j = tail.indexOf("|", 1);
            if (j > 0) {
              label = tail.slice(1, j).trim();
              tail = tail.slice(j + 1).trim();
            }
          }
          if (WORD.test(tail)) {
            edges.push({ from: id, to: tail, kind: KINDS[arrow], label, ln });
            return;
          }
        }
        const open = OPENERS.find((x) => rest.startsWith(x));
        const close = CLOSERS.find((x) => rest.endsWith(x));
        if (open && close && rest.length >= open.length + close.length) {
          if (nodes.has(id)) {
            errors.push(`Line ${ln}: "${id}" is declared twice`);
            return;
          }
          nodes.set(id, {
            id,
            label: unquote(rest.slice(open.length, rest.length - close.length)),
            shape: SHAPES[open],
            group: cur,
            tier: 2,
            color: COLORS.limestoneGray,
            motion: "pop",
          });
          return;
        }
      }
      errors.push(`Line ${ln}: couldn't read "${l.slice(0, 40)}"`);
    });
  ann.forEach((a) => {
    if (a.t === "group") {
      const g = groups.find((x) => x.id === a.id);
      if (!g) errors.push(`Line ${a.ln}: no subgraph "${a.id}"`);
      else if (a.a.tier != null) g.tier = +a.a.tier;
      return;
    }
    const n = nodes.get(a.id);
    if (!n) {
      errors.push(`Line ${a.ln}: no node "${a.id}"`);
      return;
    }
    if (a.a.icon) n.icon = a.a.icon;
    if (a.a.image) n.image = a.a.image;
    if (a.a.motion) n.motion = MOTION_ALIASES[a.a.motion] || a.a.motion;
    if (a.a.new) n.isNew = true;
    if (a.a.mono) n.mono = String(a.a.mono).slice(0, 5);
    if (a.a.logo) n.logo = a.a.logo;
    if (a.a.web) n.web = a.a.web;
    if (a.a.portal) n.portal = a.a.portal === true ? true : String(a.a.portal);
    if (a.a.color) {
      const c =
        COLORS[a.a.color] ||
        (/^#[0-9a-f]{6}$/i.test(a.a.color) ? a.a.color : null);
      if (!c) errors.push(`Line ${a.ln}: unknown DDD color "${a.a.color}"`);
      else {
        n.color = c;
        n.colorName = a.a.color;
      }
    }
    if (MOTIONS.indexOf(n.motion) < 0)
      errors.push(`Line ${a.ln}: unknown motion "${n.motion}"`);
  });
  nodes.forEach((n) => {
    n.tier = n.group ? n.group.tier : 2;
  });
  edges.forEach((e) =>
    [e.from, e.to].forEach((id) => {
      if (!nodes.has(id))
        errors.push(`Line ${e.ln}: edge uses undeclared node "${id}"`);
    }),
  );
  return { groups, nodes, edges, errors, rings: lay.rings, sizes: lay.sizes };
}

/**
 * Attach a web's JSON details to its parsed model. `lookup(webId)` returns the
 * model of another web, so a portal tile can borrow its look and details from
 * the web that owns it.
 */
export function attachDetails(M, D, lookup) {
  M.D = D || {};
  M.meta = M.D.meta || {};
  const dn = M.D.nodes || {};
  Object.keys(dn).forEach((id) => {
    if (!M.nodes.has(id))
      M.errors.push(`JSON: details for unknown node "${id}"`);
  });
  M.nodes.forEach((n) => {
    n.doc = dn[n.id] || {};
    if (!n.portal) return;
    const src = lookup ? lookup(n.portal === true ? "main" : n.portal) : null;
    const b = src && src.nodes.get(n.id);
    if (!b) {
      M.errors.push(`Portal "${n.id}" has no node in its home web`);
      return;
    }
    [
      "icon",
      "image",
      "mono",
      "logo",
      "color",
      "colorName",
      "motion",
      "isNew",
      "shape",
      "web",
    ].forEach((k) => {
      if (b[k] != null && !(k === "web" && n.web)) n[k] = b[k];
    });
    if (n.label === n.id) n.label = b.label;
    n.doc = Object.assign({}, b.doc || {}, n.doc);
  });
  M.evidence = M.D.evidence || {};
  M.tours = (M.D.tours || []).map((t) => ({
    ...t,
    scenes: (t.scenes || []).map((s) => ({
      caption: s.caption,
      ids: (s.nodes || []).filter((id) => M.nodes.has(id)),
    })),
  }));
  if (!M.tours.length)
    M.tours = [
      {
        id: "everyone",
        label: "Everyone",
        message: "",
        scenes: [{ caption: "Everything at once.", ids: [] }],
      },
    ];
  return M;
}

/**
 * Place every tile on its ring. Sets n.x, n.y, n.a on each node and returns
 * {width, center, rings, sizes, neighbours}. Deterministic: the same web
 * always lays out the same way.
 */
export function layoutWeb(M) {
  const rings = M.rings && M.rings.length ? M.rings : DEF_RINGS;
  const sizes = M.sizes && M.sizes.length ? M.sizes : DEF_SIZES;
  let maxT = 0;
  M.nodes.forEach((n) => {
    maxT = Math.max(maxT, n.tier);
  });
  const width =
    2 * ((rings[maxT] != null ? rings[maxT] : rings[rings.length - 1]) + 80);
  const C = width / 2;
  const T = [[], [], [], [], []];
  M.nodes.forEach((n) => T[Math.min(4, Math.max(0, n.tier))].push(n));
  const nb = new Map();
  M.nodes.forEach((n) => nb.set(n.id, []));
  M.edges.forEach((e) => {
    if (nb.has(e.from) && nb.has(e.to)) {
      nb.get(e.from).push(e.to);
      nb.get(e.to).push(e.from);
    }
  });
  T[0].forEach((n, i) => {
    n.x = C + (i - (T[0].length - 1) / 2) * 118;
    n.y = C;
    n.a = null;
  });
  let units = 0;
  let prev = null;
  const slots = [];
  T[2].forEach((n) => {
    if (prev && n.group !== prev) units += 0.7;
    slots.push(units);
    units += 1;
    prev = n.group;
  });
  units += 0.7;
  T[2].forEach((n, i) => {
    n.a = wrap(-Math.PI / 2 + (slots[i] / units) * TAU);
  });
  [1, 3, 4].forEach((t) =>
    T[t].forEach((n, i, arr) => {
      n.a = wrap(-Math.PI / 2 + (i / arr.length) * TAU);
    }),
  );
  const place = (t, maxTier) => {
    T[t].forEach((n) => {
      let sx = 0;
      let sy = 0;
      nb.get(n.id).forEach((id) => {
        const o = M.nodes.get(id);
        if (o.a == null || o.tier > maxTier) return;
        const w = o.tier === 2 ? 1 : o.tier === t ? 0.5 : 0.7;
        sx += Math.cos(o.a) * w;
        sy += Math.sin(o.a) * w;
      });
      n.want = sx || sy ? wrap(Math.atan2(sy, sx)) : n.a;
    });
    const arr = T[t].slice().sort((a, b) => a.want - b.want);
    const N = arr.length;
    if (!N) return;
    let best = 0;
    let bs = 1e9;
    for (let k = 0; k < 240; k++) {
      const off = ((k / 240) * TAU) / N;
      let s = 0;
      arr.forEach((n, j) => {
        const d = adiff(off + (j / N) * TAU, n.want);
        s += d * d;
      });
      if (s < bs) {
        bs = s;
        best = off;
      }
    }
    arr.forEach((n, j) => {
      n.a = wrap(best + (j / N) * TAU);
    });
  };
  const tt = M.meta && M.meta.timelineTier;
  if (tt != null) {
    const arr = T[tt]
      .slice()
      .sort(
        (a, b) =>
          (a.doc.year || 9999) - (b.doc.year || 9999) ||
          a.label.localeCompare(b.label),
      );
    arr.forEach((n, j) => {
      n.a = wrap(-Math.PI / 2 + (j / arr.length) * TAU);
    });
    const free = [1, 2, 3, 4].filter((t) => t !== tt && T[t].length);
    for (let it = 0; it < 5; it++) free.forEach((t) => place(t, 4));
  } else {
    for (let it = 0; it < 4; it++) {
      place(1, 3);
      place(3, 3);
    }
    for (let it = 0; it < 3; it++) place(4, 4);
  }
  [1, 2, 3, 4].forEach((t) =>
    T[t].forEach((n) => {
      const R = rings[t] != null ? rings[t] : rings[rings.length - 1];
      n.x = C + R * Math.cos(n.a);
      n.y = C + R * Math.sin(n.a);
    }),
  );
  return { width, center: C, rings, sizes, neighbours: nb };
}

/** A quadratic curve between two placed tiles, bowed toward the center for same-ring links. */
export function edgePath(M, e, C) {
  const a = M.nodes.get(e.from);
  const b = M.nodes.get(e.to);
  const mx = (a.x + b.x) / 2;
  const my = (a.y + b.y) / 2;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  let cx;
  let cy;
  if (a.tier === b.tier && a.tier > 0) {
    const ux = C - mx;
    const uy = C - my;
    const ul = Math.hypot(ux, uy) || 1;
    cx = mx + (ux / ul) * len * 0.28;
    cy = my + (uy / ul) * len * 0.28;
  } else {
    const s = (a.a || 0) > (b.a || 0) ? 1 : -1;
    cx = mx - dy * 0.1 * s;
    cy = my + dx * 0.1 * s;
  }
  return `M${a.x.toFixed(1)} ${a.y.toFixed(1)}Q${cx.toFixed(1)} ${cy.toFixed(1)} ${b.x.toFixed(1)} ${b.y.toFixed(1)}`;
}

/** Split a label into lines of at most `max` characters, breaking on spaces. */
export function labelLines(t, max) {
  const out = [];
  let line = "";
  String(t || "")
    .split(" ")
    .forEach((x) => {
      if ((line + " " + x).trim().length > max && line) {
        out.push(line);
        line = x;
      } else line = (line + " " + x).trim();
    });
  out.push(line);
  return out;
}
export function labelWidth(n, tier) {
  return n.shape === "talk"
    ? 18
    : tier === 0
      ? 20
      : tier === 1 || tier === 2
        ? 11
        : 13;
}

/** The square that holds every listed tile, padded, as an SVG view {x, y, w}. */
export function boxOf(M, ids, pad, minW, width) {
  let x0 = 1e9;
  let y0 = 1e9;
  let x1 = -1e9;
  let y1 = -1e9;
  ids.forEach((id) => {
    const n = M.nodes.get(id);
    if (!n) return;
    x0 = Math.min(x0, n.x);
    y0 = Math.min(y0, n.y);
    x1 = Math.max(x1, n.x);
    y1 = Math.max(y1, n.y);
  });
  if (x0 > x1) return { x: 0, y: 0, w: width };
  const w = Math.max(minW || 0, x1 - x0 + pad * 2, y1 - y0 + pad * 2);
  return { x: (x0 + x1) / 2 - w / 2, y: (y0 + y1) / 2 - w / 2 + 10, w };
}

/** The steps of a tour: each adds its tiles to what is already shown. */
export function tourSteps(M, tourId) {
  const t = M.tours.find((x) => x.id === tourId) || M.tours[0];
  return t.scenes.map((s) => ({
    caption: s.caption,
    ids: s.ids,
    label: t.label,
  }));
}
/** The tiles visible at a step (null = all). */
export function visibleAt(steps, step) {
  if (step < 0 || !steps.length) return null;
  const S = steps[Math.min(step, steps.length - 1)];
  if (step >= steps.length - 1 && !S.ids.length) return null;
  return new Set(steps.slice(0, step + 1).flatMap((s) => s.ids));
}

/** A URL is followed only when it is http(s); anything else becomes "#". */
export function safeUrl(u) {
  return /^https?:\/\//i.test(u || "") ? u : "#";
}

/** Tile art is http(s), or an image carried in the bundle as a data: URL. */
export function safeImage(u) {
  return /^data:image\/(png|jpeg|gif|webp|svg\+xml)[;,]/i.test(u || "")
    ? u
    : safeUrl(u);
}

/**
 * Build every web in a bundle ({order: [...ids], webs: {id: {mmd, json}}}) into
 * laid-out models. The main web is built first, so portals can find their home.
 */
export function buildWebs(bundle) {
  const raw = (bundle && bundle.webs) || {};
  const order = (bundle && bundle.order) || Object.keys(raw);
  const models = {};
  const lookup = (id) => {
    if (models[id]) return models[id];
    const r = raw[id];
    if (!r) return null;
    const M = parseWeb(r.mmd);
    models[id] = M;
    attachDetails(M, r.json, lookup);
    // placed the first time it is read: a bundle holds many webs, and most
    // are never drawn. Placing also sets each node's x, y and a, so read geo
    // before those.
    let geo = null;
    Object.defineProperty(M, "geo", {
      enumerable: true,
      get: () => (geo = geo || layoutWeb(M)),
    });
    M.id = id;
    return M;
  };
  if (raw.main) lookup("main");
  order.forEach((id) => lookup(id));
  return models;
}

/** The SVG shapes a glyph may use, and the attributes kept on each. */
const GLYPH_ATTRS = {
  path: ["d", "fill-rule", "clip-rule"],
  circle: ["cx", "cy", "r"],
  ellipse: ["cx", "cy", "rx", "ry"],
  rect: ["x", "y", "width", "height", "rx", "ry"],
  polygon: ["points"],
  polyline: ["points"],
  line: ["x1", "y1", "x2", "y2"],
};
const GLYPH_COMMON = ["transform", "opacity", "fill", "stroke", "stroke-width"];
/** What makes a glyph art rather than one ink of basic shapes. */
const ART_TAGS =
  "mask, text, linearGradient, radialGradient, pattern, clipPath";

/**
 * Turn an icon's SVG markup into plain shape records ({tag, a: {attr: value}})
 * so the drawing can render it with templates instead of injecting markup.
 * Only basic shapes and their geometry survive; scripts, links, styles and
 * event attributes are dropped. Groups are flattened (their transform is
 * not kept, which the HAX iconsets do not use).
 *
 * A glyph that needs more than one ink (masks, lettering, gradients, like
 * the Future Traveler marks) comes back as `art` instead: the SVG as a
 * data: URL for an <image>, which draws it exactly but statically (an SVG
 * drawn as an image runs no script and loads nothing).
 * @param {string} markup the inner markup of an <svg>, or a whole <svg> file
 * @param {string} [vb] viewBox, when the markup has no <svg> root
 * @returns {{vb: string, shapes: Array<{tag: string, a: Object}>}|{vb: string, art: string}|null}
 */
export function parseGlyph(markup, vb) {
  if (!markup || typeof globalThis.DOMParser === "undefined") return null;
  const whole = markup.trim().startsWith("<svg") || markup.includes("<svg ");
  const text = whole
    ? markup
    : `<svg xmlns="http://www.w3.org/2000/svg">${markup}</svg>`;
  const doc = new globalThis.DOMParser().parseFromString(text, "image/svg+xml");
  const root = doc.documentElement;
  if (!root || root.nodeName !== "svg") return null;
  const box = vb || root.getAttribute("viewBox") || "0 0 24 24";
  if (root.querySelector(ART_TAGS)) {
    root
      .querySelectorAll("script, foreignObject, style")
      .forEach((el) => el.remove());
    root.setAttribute("viewBox", box);
    const out = new globalThis.XMLSerializer().serializeToString(root);
    return {
      vb: box,
      art: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(out)}`,
    };
  }
  const shapes = [];
  root.querySelectorAll("*").forEach((el) => {
    const keep = GLYPH_ATTRS[el.nodeName];
    if (!keep) return;
    const a = {};
    keep.concat(GLYPH_COMMON).forEach((k) => {
      const v = el.getAttribute(k);
      if (v == null) return;
      // paint is either "none" or the icon's own color, never a URL
      if ((k === "fill" || k === "stroke") && v !== "none") {
        a[k] = "currentColor";
        return;
      }
      a[k] = v;
    });
    shapes.push({ tag: el.nodeName, a });
  });
  if (!shapes.length) return null;
  return { vb: box, shapes };
}

/** Ease-out cubic, for camera moves. */
export function easeOut(p) {
  return 1 - Math.pow(1 - p, 3);
}

/** The camera part way (e, 0..1) from view a to view b. */
export function lerpView(a, b, e) {
  return {
    x: a.x + (b.x - a.x) * e,
    y: a.y + (b.y - a.y) * e,
    w: a.w + (b.w - a.w) * e,
  };
}

// ---------- lenses: reading the web by a measure ----------

/** The lenses, in the order they are offered. */
export const LENSES = [
  "fresh",
  "bus",
  "impact",
  "evidence",
  "parity",
  "reuse",
  "weight",
];

/** Weight bands: what a package adds beyond the shared core, in gzipped bytes. */
export const WEIGHT_CUTS = [10240, 40960];

/** The id of a portal tile's home web. */
function homeOf(n) {
  return n.portal === true ? "main" : n.portal;
}

/**
 * A tile's value in one of the bundle's outside layers ({kind: {web: {id: v}}}),
 * falling back to its home web for a portal.
 */
export function layerValue(layers, kind, web, n) {
  const L = (layers && layers[kind]) || {};
  let v = (L[web] || {})[n.id];
  if (v == null && n.portal) v = (L[homeOf(n)] || {})[n.id];
  return v;
}

/** Whether a tile is code: it has a repo, npm or code link, or a release. */
export function isCode(n) {
  const d = n.doc || {};
  const l = d.links || {};
  return !!(l.repo || l.npm || l.code || d.release);
}

/** The connections a tile has in its web. */
export function relsOf(M, id) {
  return M.edges.filter((e) => e.from === id || e.to === id);
}

/**
 * Every tile's distinct neighbours across all webs, and how many webs it
 * appears in: {id: {n, webs, ids: Set}}.
 */
export function impactIndex(models) {
  const nb = {};
  const webs = {};
  Object.keys(models || {}).forEach((w) => {
    models[w].edges.forEach((e) => {
      [
        [e.from, e.to],
        [e.to, e.from],
      ].forEach(([a, b]) => {
        (nb[a] = nb[a] || new Set()).add(b);
        (webs[a] = webs[a] || new Set()).add(w);
      });
    });
  });
  const out = {};
  Object.keys(nb).forEach((k) => {
    out[k] = { n: nb[k].size, webs: webs[k].size, ids: nb[k] };
  });
  return out;
}

/** The two impact counts that split a web's tiles into thirds. */
export function impactCuts(M, impact) {
  const v = [...M.nodes.values()]
    .map((n) => (impact[n.id] || { n: 0 }).n)
    .sort((a, b) => a - b);
  const lo = v[Math.floor(v.length / 3)] || 0;
  let hi = v[Math.floor((2 * v.length) / 3)] || 0;
  if (hi <= lo) hi = lo + 1;
  return [lo, hi];
}

/** How much backs a tile up: a source, its links, a year source, connection evidence. */
export function evidenceScore(M, n) {
  const d = n.doc || {};
  let s =
    (d.source ? 1 : 0) +
    // the growth link is a view of the same data, not evidence for the tile
    Object.keys(d.links || {}).filter((k) => k !== "growth").length +
    (d.yearSource ? 1 : 0);
  relsOf(M, n.id).forEach((e) => {
    s += (M.evidence[`${e.from}>${e.to}`] || []).length;
  });
  return s;
}

/** Where a tile stands in the parity run: a feature, a surface, planned, or nothing. */
export function featureOf(layers, web, n) {
  const P = (layers && layers.parity) || {};
  const F = P.features;
  if (!F || web === "openapi") return null;
  if (F.features && F.features[n.id])
    return { kind: "feature", f: F.features[n.id] };
  if ((F.surfaces || []).indexOf(n.id) >= 0) return { kind: "surface" };
  if ((F.planned || []).indexOf(n.id) >= 0) return { kind: "planned" };
  return null;
}

/** Whole days between an ISO date and now. */
export function daysSince(iso, now) {
  return Math.floor(((now || Date.now()) - Date.parse(iso)) / 864e5);
}

/**
 * Read one tile through a lens. Returns null when the lens does not measure
 * it, or {band, ...facts}: bands a (best), b, c, and for parity s (a surface
 * compared) and p (planned). For reuse, a is the most built upon; for weight,
 * a is the lightest. The facts are for the caller to put in words.
 * @param {string} kind one of LENSES
 * @param {Object} n the tile
 * @param {Object} ctx {M, web, layers, impact, cut, people: Set, maintainers: Set, now}
 */
export function lensOf(kind, n, ctx) {
  const { M, web, layers } = ctx;
  if (kind === "fresh") {
    const d = layerValue(layers, "fresh", web, n);
    if (!d) return null;
    const days = daysSince(d, ctx.now);
    const rel = layerValue(layers, "released", web, n);
    const legacy = (n.doc || {}).status === "legacy";
    const due = !!(
      rel &&
      !legacy &&
      (Date.parse(d) - Date.parse(rel)) / 864e5 > 14
    );
    return {
      band: days <= 90 ? "a" : days <= 365 ? "b" : "c",
      date: d,
      days,
      released: rel || "",
      due,
    };
  }
  if (kind === "bus") {
    const keep = ctx.maintainers || new Set();
    if (!isCode(n) || keep.has(n.id)) return null;
    const nb = (ctx.impact[n.id] || { ids: new Set() }).ids;
    const people = ctx.people || new Set();
    const who = [...nb].filter((x) => people.has(x) && !keep.has(x));
    return {
      band: who.length >= 2 ? "a" : who.length === 1 ? "b" : "c",
      badge: String(who.length),
      who,
    };
  }
  if (kind === "impact") {
    const v = ctx.impact[n.id] || { n: 0, webs: 0 };
    const cut = ctx.cut || [0, 0];
    return {
      band: v.n >= cut[1] ? "a" : v.n >= cut[0] ? "b" : "c",
      count: v.n,
      webs: v.webs,
    };
  }
  if (kind === "evidence") {
    const s = evidenceScore(M, n);
    return { band: s >= 3 ? "a" : s >= 1 ? "b" : "c", count: s };
  }
  if (kind === "parity") {
    if (web === "openapi") {
      const p = layerValue(layers, "parity", web, n);
      if (!p) return null;
      const both = p.php && p.nodejs;
      return {
        band: both && p.cli && p.mcp ? "a" : both ? "b" : "c",
        op: { php: !!p.php, nodejs: !!p.nodejs, cli: !!p.cli, mcp: !!p.mcp },
      };
    }
    const fo = featureOf(layers, web, n);
    if (!fo) return null;
    if (fo.kind === "surface") return { band: "s" };
    if (fo.kind === "planned") return { band: "p" };
    const dots = [fo.f.api, fo.f.cli, fo.f.agent];
    const got = dots.filter(Boolean);
    const gaps = got.filter((x) => x === "gap").length;
    return {
      band: gaps === 0 ? "a" : gaps === got.length ? "c" : "b",
      dots,
      why: fo.f.why || [],
    };
  }
  if (kind === "reuse") {
    // from PRAW's growth data: packages that import this one, themes that load it
    const r = layerValue(layers, "reuse", web, n);
    if (!r) return null;
    const total = (layers && layers.themeCount) || 0;
    const most = total > 0 && r.themes >= total * 0.8;
    return {
      band:
        r.usedBy >= 5 || most
          ? "a"
          : r.usedBy >= 1 || r.themes >= 1
            ? "b"
            : "c",
      badge: String(r.usedBy),
      usedBy: r.usedBy,
      themes: r.themes,
      total,
      package: r.package,
    };
  }
  if (kind === "weight") {
    // from PRAW's growth data: what the package loads, and adds beyond the core
    const r = layerValue(layers, "weight", web, n);
    if (!r) return null;
    return {
      band:
        r.adds <= WEIGHT_CUTS[0] ? "a" : r.adds <= WEIGHT_CUTS[1] ? "b" : "c",
      gz: r.gz,
      load: r.load,
      adds: r.adds,
      package: r.package,
    };
  }
  return null;
}

// ---------- timeline: the web growing year by year ----------

/**
 * The steps of "Over time": one per year, each adding the tiles that year
 * brought. A web with meta.timelineTier steps through the tiles of that ring
 * instead (semesters, say), bringing their neighbours along. `t` holds the
 * words: {today, todayCaption, next, nextCaption, everythingElse,
 * everythingElseCaption, personJoins, peopleJoin, andMore}.
 */
export function timelineSteps(M, t) {
  const nb = M.geo.neighbours;
  const nodes = [...M.nodes.values()];
  const always = nodes.filter((n) => n.doc.always).map((n) => n.id);
  const tt = M.meta && M.meta.timelineTier;
  if (tt != null) {
    const ring = nodes.filter((n) => n.tier === tt);
    const by = {};
    ring.forEach((n) => {
      if (n.doc.year) (by[n.doc.year] = by[n.doc.year] || []).push(n);
    });
    const withNb = (ns) => ns.flatMap((n) => [n.id].concat(nb.get(n.id) || []));
    const years = Object.keys(by)
      .map(Number)
      .sort((a, b) => a - b);
    const out = years.map((y, i) => ({
      label: by[y][0].doc.yearLabel || String(y),
      caption: `${by[y]
        .map((n) => {
          const kids = (nb.get(n.id) || [])
            .map((id) => M.nodes.get(id))
            .filter((o) => o && o.tier === tt + 1)
            .map((o) => o.label);
          return kids.length && n.doc.kind === "semester"
            ? `${n.label}: ${kids.slice(0, 4).join(", ")}${kids.length > 4 ? ` ${t.andMore.replace("{n}", kids.length - 4)}` : ""}`
            : n.label;
        })
        .join("; ")}.`,
      ids: (i === 0 ? always : []).concat(withNb(by[y])),
    }));
    out.push({
      label: t.everythingElse,
      caption: t.everythingElseCaption,
      ids: withNb(ring.filter((n) => !n.doc.year)),
    });
    return out;
  }
  const byYear = {};
  nodes.forEach((n) => {
    if (n.doc.year && !n.doc.always)
      (byYear[n.doc.year] = byYear[n.doc.year] || []).push(n);
  });
  const years = Object.keys(byYear)
    .map(Number)
    .sort((a, b) => a - b);
  const out = years.map((y, i) => {
    const ns = byYear[y];
    const notes = [
      ...new Set(
        ns
          .filter((n) => n.tier !== 4)
          .map((n) => n.doc.yearNote)
          .filter(Boolean),
      ),
    ];
    const ppl = ns.filter((n) => n.tier === 4).length;
    let cap = notes.slice(0, 3).join(". ");
    if (notes.length > 3)
      cap += `, ${t.andMore.replace("{n}", notes.length - 3)}`;
    if (ppl)
      cap +=
        (cap ? ". " : "") +
        (ppl === 1 ? t.personJoins : t.peopleJoin.replace("{n}", ppl));
    return {
      label: String(y),
      caption: `${cap}.`,
      ids: (i === 0 ? always : []).concat(ns.map((n) => n.id)),
    };
  });
  out.push({
    label: t.today,
    caption: t.todayCaption,
    ids: nodes.filter((n) => !n.doc.year && !n.doc.always).map((n) => n.id),
  });
  const planned = nodes.filter((n) => n.doc.status === "planned");
  if (planned.length)
    out.push({
      label: t.next,
      caption: `${t.nextCaption} ${planned.map((n) => n.label).join(", ")}.`,
      ids: planned.map((n) => n.id),
    });
  return out;
}

// ---------- search ----------

/** How many connections a tile has in its web. */
export function degree(M, id) {
  return M.edges.reduce(
    (c, e) => c + (e.from === id || e.to === id ? 1 : 0),
    0,
  );
}

/**
 * Tiles matching a query, best first: label starts with it, a word in the
 * label does, the label contains it, its group, icon, role or description
 * do, or one of its connections is named with it.
 */
export function searchNodes(M, q) {
  q = String(q || "")
    .trim()
    .toLowerCase();
  if (!q) return [];
  const score = (n) => {
    const L = n.label.toLowerCase();
    const d = n.doc || {};
    const hay = [
      n.id,
      n.group ? n.group.label : "",
      n.icon || "",
      n.mono || "",
      d.role || "",
      d.github || "",
      d.desc || "",
    ]
      .join(" ")
      .toLowerCase();
    if (L.startsWith(q)) return 0;
    if (L.split(/[\s\-:]+/).some((w) => w.startsWith(q))) return 1;
    if (L.includes(q)) return 2;
    if (hay.includes(q)) return 3;
    if (relsOf(M, n.id).some((e) => (e.label || "").toLowerCase().includes(q)))
      return 4;
    return 9;
  };
  return [...M.nodes.values()]
    .map((n) => ({ n, s: score(n) }))
    .filter((x) => x.s < 9)
    .sort((a, b) => a.s - b.s || a.n.label.localeCompare(b.n.label))
    .map((x) => x.n);
}

/** The arrow keys, as x and y. */
const ARROW_KEYS = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

/** How far a tile is in a direction, more when it is off to the side. */
function costToward(from, to, [dx, dy]) {
  const x = to.x - from.x;
  const y = to.y - from.y;
  const ahead = x * dx + y * dy;
  if (ahead <= 0.5) return Infinity;
  return ahead + 2 * (Math.abs(x * dy) + Math.abs(y * dx));
}

/**
 * Where each arrow key goes from each tile: the nearest tile that way. Every
 * tile can be reached: one that is nobody's nearest takes over the arrow that
 * points at it best and that nothing else depends on.
 * @param {object[]} nodes tiles with an id, x and y; the walk starts at the first
 * @returns {Map<string, object>} tile id to { ArrowLeft: id, ... }
 */
export function arrowMap(nodes) {
  const map = new Map();
  nodes.forEach((from) => {
    const go = {};
    Object.keys(ARROW_KEYS).forEach((key) => {
      let least = Infinity;
      nodes.forEach((to) => {
        const cost = costToward(from, to, ARROW_KEYS[key]);
        if (cost < least) {
          least = cost;
          go[key] = to.id;
        }
      });
    });
    map.set(from.id, go);
  });
  const reached = () => {
    const seen = new Set(nodes.length ? [nodes[0].id] : []);
    seen.forEach((id) =>
      Object.values(map.get(id)).forEach((next) => seen.add(next)),
    );
    return seen;
  };
  let seen = reached();
  nodes.forEach((lost) => {
    if (seen.has(lost.id)) return;
    const ways = nodes
      .filter((n) => seen.has(n.id))
      .flatMap((n) =>
        Object.keys(ARROW_KEYS).map((key) => ({
          go: map.get(n.id),
          key,
          cost: costToward(n, lost, ARROW_KEYS[key]),
        })),
      )
      .filter((way) => way.cost < Infinity)
      .sort((a, b) => a.cost - b.cost);
    for (const { go, key } of ways) {
      const was = go[key];
      go[key] = lost.id;
      const now = reached();
      if ([...seen].every((id) => now.has(id))) {
        seen = now;
        return;
      }
      go[key] = was;
    }
  });
  return map;
}
