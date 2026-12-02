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

const isRed = (c) => (c.h <= 18 || c.h >= 335) && c.s >= 0.45 && c.v >= 0.22;
const isWhite = (c) => c.s <= 0.22 && c.v >= 0.62;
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

/**
 * The hat: a band above the forehead, as wide as the head, mostly red with
 * white spots. Sampled in the head's own frame (it tilts with the head), so a
 * red wall beside you or a red shirt below you is not counted. Returns
 * { score, seen }: score is the red share (white spots count half), seen the
 * share of the band that is inside the frame at all.
 */
export function hatScore(img, lms) {
  const eyes = eyesOf(lms, img.width, img.height);
  if (!eyes) {
    return { score: 0, seen: 0 };
  }
  const top = px(lms, LM.forehead, img.width, img.height);
  const width = dist(
    px(lms, LM.cheekRight, img.width, img.height),
    px(lms, LM.cheekLeft, img.width, img.height),
  );
  // "up" in the head's frame, so the band follows a tilted head
  const ux = Math.sin(eyes.angle);
  const uy = -Math.cos(eyes.angle);
  const ax = Math.cos(eyes.angle);
  const ay = Math.sin(eyes.angle);
  let red = 0;
  let white = 0;
  let inside = 0;
  let total = 0;
  const cols = 14;
  const rows = 6;
  for (let r = 0; r < rows; r++) {
    // from just above the hairline to about two thirds of a face up
    const up = width * (0.08 + (0.6 * r) / (rows - 1));
    for (let c = 0; c < cols; c++) {
      const across = width * (-0.5 + c / (cols - 1));
      total++;
      const color = at(
        img,
        top.x + ux * up + ax * across,
        top.y + uy * up + ay * across,
      );
      if (!color) {
        continue;
      }
      inside++;
      if (isRed(color)) {
        red++;
      } else if (isWhite(color)) {
        white++;
      }
    }
  }
  if (!inside) {
    return { score: 0, seen: 0 };
  }
  return { score: (red + white * 0.5) / inside, seen: inside / total };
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
 * - goggles: goggles mode is on (goggles down, or glasses on)
 * - art: draw the 2D hat and goggles over the head (no real hat to show)
 * - glow: light the lenses of the real goggles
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
  const goggles = down || glasses;
  return {
    traveler: hat,
    goggles,
    art: goggles && !hat,
    glow: goggles && hat && down,
  };
}

/**
 * Where the Future Traveler art goes so its goggles sit on your eyes. The
 * art is 24 units square with its lenses at (8.2, 16.6) and (15.8, 16.6).
 * Returns the art's size in pixels, its top-left corner and its rotation.
 */
export const ART_LENSES = { left: 8.2, right: 15.8, y: 16.6, box: 24 };
export function artPlacement(eyes) {
  if (!eyes) {
    return null;
  }
  const size =
    (eyes.span * ART_LENSES.box) / (ART_LENSES.right - ART_LENSES.left);
  const scale = size / ART_LENSES.box;
  return {
    size,
    x: eyes.center.x - 12 * scale,
    y: eyes.center.y - ART_LENSES.y * scale,
    angle: eyes.angle,
    originY: ART_LENSES.y / ART_LENSES.box,
  };
}
