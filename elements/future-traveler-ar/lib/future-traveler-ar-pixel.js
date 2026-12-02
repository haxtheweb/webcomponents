/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 *
 * Your face as pixel art in the rpg-character style: traced from your own
 * face landmarks onto a coarse grid, so it keeps your face's shape, nose and
 * mouth, outlined in black like an RPG sprite and filled in the pixel skin
 * tone nearest your own. The mouth and eyes follow yours every frame, so
 * the Future Traveler talks and blinks when you do. Plain canvas drawing,
 * a few hundred cells a frame.
 */

// MediaPipe face mesh landmarks
const FACE_OVAL = [
  10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378,
  400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21,
  54, 103, 67, 109,
];
export const PX = {
  irisRight: 468,
  irisLeft: 473,
  lidRightUp: 159,
  lidRightDown: 145,
  lidLeftUp: 386,
  lidLeftDown: 374,
  noseBridge: 168,
  noseTip: 1,
  mouthRight: 61,
  mouthLeft: 291,
  lipUp: 13,
  lipDown: 14,
  cheekRight: 50,
  cheekLeft: 280,
};

/** pixel-art skin tones, light to dark */
export const SKIN_TONES = [
  "#fbdcc0",
  "#f0bf96",
  "#d9a172",
  "#b97d4e",
  "#8d5a34",
  "#5e3b22",
];
export const PIXEL_COLORS = {
  outline: "#000000",
  eye: "#000000",
  glint: "#ffffff",
  mouth: "#3b1717",
  tongue: "#e57373",
};

/** the pixel skin tone nearest an rgb color */
export function nearestTone(rgb) {
  let best = 0;
  let bestD = Infinity;
  SKIN_TONES.forEach((hex, i) => {
    const r = parseInt(hex.substring(1, 3), 16);
    const g = parseInt(hex.substring(3, 5), 16);
    const b = parseInt(hex.substring(5, 7), 16);
    const d = (r - rgb[0]) ** 2 + (g - rgb[1]) ** 2 + (b - rgb[2]) ** 2;
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  });
  return best;
}

/** your skin's average color from the cheeks and nose tip of a frame */
export function skinRgbOf(img, lms) {
  let r = 0;
  let g = 0;
  let b = 0;
  let n = 0;
  [PX.cheekRight, PX.cheekLeft, PX.noseTip].forEach((i) => {
    if (!lms[i]) {
      return;
    }
    const x = Math.round(lms[i].x * img.width);
    const y = Math.round(lms[i].y * img.height);
    if (x < 0 || y < 0 || x >= img.width || y >= img.height) {
      return;
    }
    const o = (y * img.width + x) * 4;
    r += img.data[o];
    g += img.data[o + 1];
    b += img.data[o + 2];
    n++;
  });
  return n ? [r / n, g / n, b / n] : null;
}

/** a color a step darker, for shading */
export function shade(hex, amount = 0.78) {
  const c = (i) =>
    Math.round(parseInt(hex.substring(i, i + 2), 16) * amount)
      .toString(16)
      .padStart(2, "0");
  return "#" + c(1) + c(3) + c(5);
}

const inside = (poly, x, y) => {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i];
    const b = poly[j];
    if (
      a.y > y !== b.y > y &&
      x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x
    ) {
      hit = !hit;
    }
  }
  return hit;
};

/**
 * Trace a face onto the pixel grid. Points are in pixels of the stage; the
 * grid is laid in the head's own frame (it turns with the head), one cell a
 * fifth of the distance between the eyes, centered between the eyes.
 * Returns { cell, angle, center, cells: [{ i, j, color }] } or null.
 * @param {Array} pts face landmarks in stage pixels ({ x, y })
 * @param {object} eyes from eyesOf, in the same pixels
 * @param {number} tone index into SKIN_TONES
 */
export function tracePixelFace(pts, eyes, tone = 1) {
  if (!pts || !eyes || pts.length < 468) {
    return null;
  }
  const cell = Math.max(3, eyes.span / 5);
  const cos = Math.cos(-eyes.angle);
  const sin = Math.sin(-eyes.angle);
  // into the head's frame, in cells: 0,0 is between the eyes
  const head = (i) => {
    const dx = pts[i].x - eyes.center.x;
    const dy = pts[i].y - eyes.center.y;
    return { x: (dx * cos - dy * sin) / cell, y: (dx * sin + dy * cos) / cell };
  };
  const oval = FACE_OVAL.map(head);
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  oval.forEach((p) => {
    minX = Math.min(minX, p.x);
    maxX = Math.max(maxX, p.x);
    minY = Math.min(minY, p.y);
    maxY = Math.max(maxY, p.y);
  });
  const face = new Map();
  const key = (i, j) => i + "," + j;
  for (let j = Math.floor(minY); j <= Math.ceil(maxY); j++) {
    for (let i = Math.floor(minX); i <= Math.ceil(maxX); i++) {
      if (inside(oval, i, j)) {
        face.set(key(i, j), true);
      }
    }
  }
  const skin = SKIN_TONES[tone] || SKIN_TONES[1];
  const dark = shade(skin);
  const colors = new Map();
  face.forEach((v, k) => {
    const [i, j] = k.split(",").map(Number);
    const edge =
      !face.has(key(i - 1, j)) ||
      !face.has(key(i + 1, j)) ||
      !face.has(key(i, j - 1)) ||
      !face.has(key(i, j + 1));
    if (edge) {
      colors.set(k, PIXEL_COLORS.outline);
    } else if (!face.has(key(i + 2, j)) || !face.has(key(i, j + 2))) {
      // light from the upper left: shade the cells just inside the right
      // and bottom outline
      colors.set(k, dark);
    } else {
      colors.set(k, skin);
    }
  });
  const put = (i, j, color) => {
    if (face.has(key(i, j))) {
      colors.set(key(i, j), color);
    }
  };
  // nose: a shaded line down from the bridge, nostrils either side of the tip
  const bridge = head(PX.noseBridge);
  const tip = head(PX.noseTip);
  const nx = Math.round(tip.x);
  for (let j = Math.round(bridge.y) + 1; j <= Math.round(tip.y); j++) {
    put(nx, j, dark);
  }
  put(nx - 1, Math.round(tip.y), dark);
  put(nx + 1, Math.round(tip.y), dark);
  // eyes: a dark cell with a glint, or a line when the lids close
  [
    [PX.irisRight, PX.lidRightUp, PX.lidRightDown],
    [PX.irisLeft, PX.lidLeftUp, PX.lidLeftDown],
  ].forEach(([iris, up, down]) => {
    const c = head(iris);
    const open = Math.abs(head(down).y - head(up).y);
    const i = Math.round(c.x);
    const j = Math.round(c.y);
    if (open < 0.18) {
      put(i - 1, j, PIXEL_COLORS.eye);
      put(i, j, PIXEL_COLORS.eye);
      put(i + 1, j, PIXEL_COLORS.eye);
    } else {
      put(i, j, PIXEL_COLORS.eye);
      put(i, j - 1, PIXEL_COLORS.glint);
    }
  });
  // mouth: a line between the corners while closed (ends up for a smile),
  // open as far as your lips are apart, with a tongue once it is wide open
  const a = head(PX.mouthRight);
  const b = head(PX.mouthLeft);
  const up = head(PX.lipUp);
  const down = head(PX.lipDown);
  const left = Math.round(Math.min(a.x, b.x)) + 1;
  const right = Math.round(Math.max(a.x, b.x)) - 1;
  const row = Math.round((up.y + down.y) / 2);
  const open = down.y - up.y;
  if (open < 0.45) {
    const smile = (up.y + down.y) / 2 - (a.y + b.y) / 2 > 0.3;
    for (let i = left; i <= right; i++) {
      const end = i === left || i === right;
      put(i, smile && end ? row - 1 : row, PIXEL_COLORS.mouth);
    }
  } else {
    const rows = Math.max(1, Math.min(4, Math.round(open)));
    const top = row - Math.floor(rows / 2);
    for (let r = 0; r < rows; r++) {
      for (let i = left; i <= right; i++) {
        const tongue = rows >= 2 && r === rows - 1 && i > left && i < right;
        put(i, top + r, tongue ? PIXEL_COLORS.tongue : PIXEL_COLORS.mouth);
      }
    }
  }
  const cells = [];
  colors.forEach((color, k) => {
    const [i, j] = k.split(",").map(Number);
    cells.push({ i, j, color });
  });
  return { cell, angle: eyes.angle, center: eyes.center, cells };
}

/** draw a traced face on a 2d context, crisp cells turned with the head */
export function drawPixelFace(ctx, traced) {
  if (!traced) {
    return;
  }
  const c = traced.cell;
  ctx.save();
  ctx.translate(traced.center.x, traced.center.y);
  ctx.rotate(traced.angle);
  traced.cells.forEach((p) => {
    ctx.fillStyle = p.color;
    // a hair over a cell, so neighbors meet without seams once turned
    ctx.fillRect((p.i - 0.5) * c, (p.j - 0.5) * c, c + 0.6, c + 0.6);
  });
  ctx.restore();
}
