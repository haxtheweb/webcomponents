/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 *
 * What the camera sees, read from one frame: is the Future Traveler's hat on
 * the head, are the goggles down over the eyes, are glasses on. Pure
 * functions over a frame's pixels ({ data, width, height }, like ImageData)
 * and the face landmarks (normalized 0..1, as MediaPipe's Face Landmarker
 * gives them), so they run the same in a test as in the browser. Nothing
 * here keeps or sends a frame anywhere.
 */

// face landmark indexes (MediaPipe face mesh, 478 points with irises)
export const LM = {
  forehead: 10,
  cheekRight: 234,
  cheekLeft: 454,
  eyeRightOut: 33,
  eyeRightIn: 133,
  eyeLeftIn: 362,
  eyeLeftOut: 263,
  irisRight: 468,
  irisLeft: 473,
  noseBridge: 168,
  cheekSkinRight: 50,
  cheekSkinLeft: 280,
  noseTip: 1,
  chin: 152,
};

/** a point from landmark i, in pixels of a frame w by h */
const px = (lms, i, w, h) => ({ x: lms[i].x * w, y: lms[i].y * h });
const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

/**
 * The eyes in pixels: the iris centers when the landmarker gives them, else
 * the middle of each eye's corners. `span` is the distance between them, the
 * yardstick everything else is measured in, and `angle` the head's roll.
 */
export function eyesOf(lms, w, h) {
  if (!lms || lms.length < 468) {
    return null;
  }
  const right =
    lms.length > LM.irisRight
      ? px(lms, LM.irisRight, w, h)
      : mid(px(lms, LM.eyeRightOut, w, h), px(lms, LM.eyeRightIn, w, h));
  const left =
    lms.length > LM.irisLeft
      ? px(lms, LM.irisLeft, w, h)
      : mid(px(lms, LM.eyeLeftIn, w, h), px(lms, LM.eyeLeftOut, w, h));
  const span = dist(right, left);
  if (!(span > 1)) {
    return null;
  }
  // the roll, measured from the eye nearer the frame's left edge, so a
  // mirrored frame (a selfie view) gives the same upright angle
  const a = right.x <= left.x ? right : left;
  const b = a === right ? left : right;
  return {
    right,
    left,
    center: mid(right, left),
    span,
    angle: Math.atan2(b.y - a.y, b.x - a.x),
  };
}

/** hue 0..360, saturation and value 0..1 */
export function hsv(r, g, b) {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  let hue = 0;
  if (d > 0) {
    if (max === r) {
      hue = ((g - b) / d) % 6;
    } else if (max === g) {
      hue = (b - r) / d + 2;
    } else {
      hue = (r - g) / d + 4;
    }
    hue *= 60;
    if (hue < 0) {
      hue += 360;
    }
  }
  return { h: hue, s: max === 0 ? 0 : d / max, v: max / 255 };
}

// the hat's red through a webcam sits at hue 0 to 15, strongly saturated;
// an orange wall or door starts near hue 25, so the cut stays under 20
const isRed = (c) => (c.h <= 19 || c.h >= 335) && c.s >= 0.55 && c.v >= 0.25;
const isWhite = (c) => c.s <= 0.22 && c.v >= 0.55;
const isDark = (c, below) => c.v <= below;

/** the color at x, y, or null outside the frame */
const at = (img, x, y) => {
  const ix = Math.round(x);
  const iy = Math.round(y);
  if (ix < 0 || iy < 0 || ix >= img.width || iy >= img.height) {
    return null;
  }
  const o = (iy * img.width + ix) * 4;
  return hsv(img.data[o], img.data[o + 1], img.data[o + 2]);
};

// the hat band, in eye spans: rows from just above the brow to past the
// crown, as wide as the head; the same rows further out show what is behind
export const HAT_BAND = { from: 0.9, to: 2.6, half: 1.1, rows: 10, cols: 13 };

/**
 * The hat: red on top of the head. The band is placed from the eyes (a brim
 * hides the forehead, the eyes stay in view) and read row by row in the
 * head's own frame, so it follows a tilted head. A row counts by its red
 * share, its white spots too once the row is clearly red; goggles resting
 * on the brim and the brim itself only darken some rows, so the score is
 * the best three rows. The same rows beside the head are taken away: a red
 * wall behind you is red there too, a hat is not. A red shirt is below the
 * band and never read. Returns { score, seen }: seen is the share of the
 * band inside the frame at all.
 */
export function hatScore(img, lms) {
  const eyes = eyesOf(lms, img.width, img.height);
  if (!eyes) {
    return { score: 0, seen: 0 };
  }
  const B = HAT_BAND;
  // "up" and "across" in the head's frame
  const ux = Math.sin(eyes.angle);
  const uy = -Math.cos(eyes.angle);
  const ax = Math.cos(eyes.angle);
  const ay = Math.sin(eyes.angle);
  const read = (up, across) =>
    at(
      img,
      eyes.center.x + ux * up + ax * across,
      eyes.center.y + uy * up + ay * across,
    );
  const rows = [];
  let inside = 0;
  let total = 0;
  for (let r = 0; r < B.rows; r++) {
    const up = eyes.span * (B.from + ((B.to - B.from) * r) / (B.rows - 1));
    let red = 0;
    let white = 0;
    let seen = 0;
    for (let c = 0; c < B.cols; c++) {
      total++;
      const color = read(
        up,
        eyes.span * B.half * (-1 + (2 * c) / (B.cols - 1)),
      );
      if (!color) {
        continue;
      }
      seen++;
      inside++;
      if (isRed(color)) {
        red++;
      } else if (isWhite(color)) {
        white++;
      }
    }
    // what is behind the head on this row, well clear of the hat
    let around = 0;
    let aroundSeen = 0;
    [-2.4, -2.1, -1.9, 1.9, 2.1, 2.4].forEach((k) => {
      const color = read(up, eyes.span * k);
      if (color) {
        aroundSeen++;
        if (isRed(color)) {
          around++;
        }
      }
    });
    if (seen >= B.cols / 2) {
      const share = red / seen;
      const hat = share >= 0.25 ? (red + white) / seen : share;
      rows.push(Math.max(0, hat - (aroundSeen ? around / aroundSeen : 0)));
    }
  }
  if (!rows.length) {
    return { score: 0, seen: 0 };
  }
  rows.sort((x, y) => y - x);
  const best = rows.slice(0, 3);
  return {
    score: best.reduce((n, x) => n + x, 0) / best.length,
    seen: inside / total,
  };
}

/**
 * How bright the skin is, to say what "dark" means in this light: the
 * brightest of the cheeks, nose tip and chin, since a goggle rim or a
 * shadow can sit over any one of them.
 */
export function skinValue(img, lms) {
  const samples = [LM.cheekSkinRight, LM.cheekSkinLeft, LM.noseTip, LM.chin]
    .map((i) => {
      const p = px(lms, i, img.width, img.height);
      return at(img, p.x, p.y);
    })
    .filter((c) => c);
  if (!samples.length) {
    return 0.5;
  }
  return samples.reduce((n, c) => Math.max(n, c.v), 0);
}

/**
 * The goggles, down over the eyes: a dark rim all the way around each eye.
 * Eyebrows are dark too, but only above the eye, so the ring is read in
 * eight slices and counts only when most of the slices, below the eye
 * included, are dark. Returns { score } 0..1: the share of dark slices,
 * the lower of the two eyes.
 */
export function gogglesScore(img, lms) {
  const eyes = eyesOf(lms, img.width, img.height);
  if (!eyes) {
    return { score: 0 };
  }
  // darker than the skin by a clear margin, and dark outright
  const below = Math.min(0.3, skinValue(img, lms) * 0.55);
  const slices = 8;
  const eye = (c) => {
    let darkSlices = 0;
    for (let s = 0; s < slices; s++) {
      let dark = 0;
      let seen = 0;
      for (let k = 0; k < 4; k++) {
        const a = ((s + k / 4) / slices) * Math.PI * 2;
        for (let r = 0.36; r <= 0.6; r += 0.06) {
          const color = at(
            img,
            c.x + Math.cos(a) * eyes.span * r,
            c.y + Math.sin(a) * eyes.span * r,
          );
          if (!color) {
            continue;
          }
          seen++;
          if (isDark(color, below)) {
            dark++;
          }
        }
      }
      if (seen && dark / seen >= 0.25) {
        darkSlices++;
      }
    }
    return darkSlices / slices;
  };
  return { score: Math.min(eye(eyes.right), eye(eyes.left)) };
}

/**
 * The strip across both eyes and the bridge of the nose, as a small grid of
 * normalized brightness and edge strength. Glasses change it the same way
 * every time for one person in one room, which is what calibration learns.
 */
export function eyeStrip(img, lms, cols = 24, rows = 8) {
  const eyes = eyesOf(lms, img.width, img.height);
  if (!eyes) {
    return null;
  }
  const ax = Math.cos(eyes.angle);
  const ay = Math.sin(eyes.angle);
  const ux = -ay;
  const uy = ax;
  const values = [];
  for (let r = 0; r < rows; r++) {
    const down = eyes.span * (-0.45 + (0.9 * r) / (rows - 1));
    for (let c = 0; c < cols; c++) {
      const across = eyes.span * (-0.95 + (1.9 * c) / (cols - 1));
      const color = at(
        img,
        eyes.center.x + ax * across + ux * down,
        eyes.center.y + ay * across + uy * down,
      );
      values.push(color ? color.v : 0);
    }
  }
  const edges = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const i = r * cols + c;
      const right = c < cols - 1 ? values[i + 1] : values[i];
      const down = r < rows - 1 ? values[i + cols] : values[i];
      edges.push(Math.abs(right - values[i]) + Math.abs(down - values[i]));
    }
  }
  return normalize(values.concat(edges));
}

/** zero mean, unit length, so lighting changes matter less than shape */
export function normalize(v) {
  const mean = v.reduce((n, x) => n + x, 0) / v.length;
  const out = v.map((x) => x - mean);
  const len = Math.hypot.apply(null, out) || 1;
  return out.map((x) => x / len);
}

/** the average of several strips */
export function centroid(list) {
  if (!list || !list.length) {
    return null;
  }
  const out = new Array(list[0].length).fill(0);
  list.forEach((v) => v.forEach((x, i) => (out[i] += x)));
  return normalize(out.map((x) => x / list.length));
}

const dot = (a, b) => a.reduce((n, x, i) => n + x * b[i], 0);

/**
 * Glasses from a strip and what calibration learned: 1 when it looks like
 * the "on" samples, 0 like the "off" ones, 0.5 when it cannot tell.
 */
export function glassesScore(strip, learned) {
  if (!strip || !learned || !learned.on || !learned.off) {
    return { score: 0.5 };
  }
  const on = dot(strip, learned.on);
  const off = dot(strip, learned.off);
  // closeness to each, squeezed to 0..1 around the midpoint
  const diff = on - off;
  return { score: Math.max(0, Math.min(1, 0.5 + diff * 4)) };
}

/**
 * A yes or no that has to hold for `holdMs` before it changes, with a gap
 * between the score that turns it on and the one that turns it off, so a
 * hand passing the face or a blink does not flicker it. The first steady
 * reading sets it either way: gear already on at the start counts as on.
 */
export function createLatch({ on = 0.6, off = 0.4, holdMs = 400 } = {}) {
  return {
    value: null,
    _want: null,
    _since: 0,
    /** feed a score at time `now` (ms); returns the latched value */
    feed(score, now) {
      let want = this.value;
      if (score >= on) {
        want = true;
      } else if (score <= off) {
        want = false;
      } else if (this.value === null) {
        return this.value;
      }
      if (want === this.value) {
        this._want = null;
        return this.value;
      }
      if (this._want !== want) {
        this._want = want;
        this._since = now;
      }
      if (now - this._since >= holdMs) {
        this.value = want;
        this._want = null;
      }
      return this.value;
    },
    reset() {
      this.value = null;
      this._want = null;
      this._since = 0;
    },
  };
}

/**
 * What the readings add up to, for one detect setting:
 * - traveler: the hat is on (you are the Future Traveler)
 * - goggles: goggles mode is on. The hat alone turns it on (its goggles ride
 *   on the brim), and so do goggles down over the eyes, or glasses.
 * - art: draw the Future Traveler over the head (whenever goggles mode is on)
 * @param {string} detect auto | gear | goggles | glasses
 * @param {object} seen { hat, goggles, glasses } latched booleans (null = not read)
 */
export function travelerState(detect, seen) {
  const hat = detect === "auto" || detect === "gear" ? !!seen.hat : false;
  const down =
    detect === "auto" || detect === "gear" || detect === "goggles"
      ? !!seen.goggles
      : false;
  const glasses =
    detect === "auto" || detect === "glasses" ? !!seen.glasses : false;
  const goggles = hat || down || glasses;
  return { traveler: hat, goggles, art: goggles };
}

/**
 * Where the Future Traveler art goes so you become him: his goggle line on
 * your eye line, his helmet over your head and hat. The art is 24 units
 * square, its lenses at (8.2, 16.6) and (15.8, 16.6), its helmet 17.6 wide.
 * It is sized from the head (cheek to cheek), so the helmet covers a real
 * hat, and your eyes land inside his lenses. Returns the art's size in
 * pixels, its top-left corner and its rotation.
 * @param {object} eyes from eyesOf
 * @param {number} headWidth cheek to cheek in pixels; guessed from the eyes when missing
 */
export const ART = { lensY: 16.6, box: 24, helmet: 17.6, cover: 1.45 };
export function artPlacement(eyes, headWidth) {
  if (!eyes) {
    return null;
  }
  const head = headWidth > eyes.span ? headWidth : eyes.span * 2.1;
  const scale = (head * ART.cover) / ART.helmet;
  return {
    size: ART.box * scale,
    x: eyes.center.x - (ART.box / 2) * scale,
    y: eyes.center.y - ART.lensY * scale,
    angle: eyes.angle,
    originY: ART.lensY / ART.box,
  };
}

/** cheek to cheek, in pixels of a frame w by h */
export function headWidthOf(lms, w, h) {
  if (!lms || lms.length < 468) {
    return 0;
  }
  return dist(px(lms, LM.cheekRight, w, h), px(lms, LM.cheekLeft, w, h));
}

/**
 * Where an rpg-character goes so it becomes you: its eye line on your eye
 * line, its head covering yours (and a hat) and its body hanging below your
 * face. The character is drawn in a 113 by 142 art space with its eyes at
 * (35.5, 64.5) and (70.5, 64.5) and a head about 70 units wide. It is sized
 * by whichever is larger: its eyes on your eyes, or its head a quarter wider
 * than yours (cheek to cheek). Returns the scale from art units to pixels,
 * the art's top-left corner before scaling, the point it scales and turns
 * around (between its eyes) and the rotation.
 */
export const RPG = {
  w: 113,
  h: 142,
  eyeL: 35.5,
  eyeR: 70.5,
  eyeY: 64.5,
  head: 70,
  cover: 1.25,
};
export function rpgPlacement(eyes, headWidth) {
  if (!eyes) {
    return null;
  }
  const scale = Math.max(
    eyes.span / (RPG.eyeR - RPG.eyeL),
    headWidth > 0 ? (headWidth * RPG.cover) / RPG.head : 0,
  );
  const midX = (RPG.eyeL + RPG.eyeR) / 2;
  return {
    scale,
    x: eyes.center.x - midX,
    y: eyes.center.y - RPG.eyeY,
    originX: midX,
    originY: RPG.eyeY,
    angle: eyes.angle,
  };
}

/** a blendshape's score by name, 0 when the landmarker did not give it */
export function shape(blendshapes, name) {
  if (!blendshapes || !blendshapes.categories) {
    return 0;
  }
  for (const c of blendshapes.categories) {
    if (c.categoryName === name) {
      return c.score;
    }
  }
  return 0;
}

/**
 * Your face as an rpg-character expression, from MediaPipe's face
 * blendshapes (in your own left and right). Eyes first, since a blink is
 * short: both shut is blink, one shut is wink. Then the mouth: open with
 * brows up is surprised, open is talking (it flips with each syllable),
 * a smile is happy, a frown is sad.
 */
export function expressionOf(blendshapes) {
  if (!blendshapes) {
    return "none";
  }
  const left = shape(blendshapes, "eyeBlinkLeft");
  const right = shape(blendshapes, "eyeBlinkRight");
  if (left > 0.5 && right > 0.5) {
    return "blink";
  }
  if (Math.abs(left - right) > 0.35 && Math.max(left, right) > 0.55) {
    return "wink";
  }
  const jaw = shape(blendshapes, "jawOpen");
  const brows = shape(blendshapes, "browInnerUp");
  if (jaw > 0.45 && brows > 0.45) {
    return "surprised";
  }
  if (jaw > 0.18) {
    return "talking";
  }
  const smile =
    (shape(blendshapes, "mouthSmileLeft") +
      shape(blendshapes, "mouthSmileRight")) /
    2;
  if (smile > 0.45) {
    return "happy";
  }
  const frown =
    (shape(blendshapes, "mouthFrownLeft") +
      shape(blendshapes, "mouthFrownRight")) /
    2;
  if (frown > 0.4) {
    return "sad";
  }
  return "none";
}

/**
 * An era's scene: a HAX poster from the art repo (web-sized copies), and
 * how far down to center it when it is cropped to fill the camera view.
 * Eras with no poster of their own show the bulletin board, HAX's
 * landscape scene of every era together.
 */
export const SCENES = {
  now: { file: "hax_bulletin_board-1600w.webp", y: 0.5 },
  steam: { file: "social/hax_1880s_poster-1600w.webp", y: 0.42 },
  nouveau: { file: "social/hax_1900s_poster-1600w.webp", y: 0.42 },
  deco: { file: "social/hax_1920s_poster-1600w.webp", y: 0.42 },
  tomorrow: { file: "social/hax_tomorrow_all_poster-1600w.webp", y: 0.5 },
  rainbow: { file: "social/hax_1970s_poster-1600w.webp", y: 0.45 },
  stripes: { file: "social/hax_1980s_poster-1600w.webp", y: 0.45 },
  neon: { file: "social/hax_1980s_cyberpunk_poster-1600w.webp", y: 0.42 },
  handheld: { file: "social/hax_gameboy_poster-1600w.webp", y: 0.4 },
  web: { file: "social/hax_1990s_poster-1600w.webp", y: 0.42 },
  polygon: { file: "social/hax_ps_poster-1600w.webp", y: 0.42 },
  flash: { file: "social/hax_gba_poster-1600w.webp", y: 0.4 },
  terminal: { file: "social/hax_hacker_poster-1600w.webp", y: 0.42 },
};
export function sceneFor(era) {
  return SCENES[era] || SCENES.now;
}

/**
 * Where an image of w by h goes to fill a box of W by H (cropped, like
 * background-size: cover), centered across and at `y` (0 top, 1 bottom)
 * down. Returns the rectangle to draw it in.
 */
export function coverRect(w, h, W, H, y = 0.5) {
  const scale = Math.max(W / w, H / h);
  const dw = w * scale;
  const dh = h * scale;
  return {
    x: (W - dw) / 2,
    y: Math.min(0, Math.max(H - dh, H / 2 - dh * y)),
    w: dw,
    h: dh,
  };
}
