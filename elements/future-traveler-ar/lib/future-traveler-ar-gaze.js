/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 *
 * Where on the screen you are looking, from the face landmarks of one
 * camera frame (normalized 0..1, as MediaPipe's Face Landmarker gives
 * them, 478 points with irises). A webcam gets you to a region of the
 * screen, not a pixel: the goggles snap that region to an element and your
 * voice does the rest. Pure functions, so they run the same in a test as in
 * the browser; nothing here keeps or sends a frame.
 *
 * How: each frame gives a few numbers (where each iris sits between its eye
 * corners and lids, and where the nose points). A short calibration (look
 * at a few dots) fits a linear map from those numbers to screen x and y;
 * after that every frame is one dot product, smoothed so the point does
 * not jitter.
 */

// landmark indexes (MediaPipe face mesh with irises)
const RIGHT = { out: 33, in: 133, top: 159, bottom: 145, iris: 468 };
const LEFT = { out: 263, in: 362, top: 386, bottom: 374, iris: 473 };
const NOSE_TIP = 1;

/** where the calibration dots go, as fractions of the screen */
export const GAZE_TARGETS = [
  { x: 0.5, y: 0.5 },
  { x: 0.1, y: 0.12 },
  { x: 0.9, y: 0.12 },
  { x: 0.9, y: 0.88 },
  { x: 0.1, y: 0.88 },
  { x: 0.5, y: 0.12 },
  { x: 0.5, y: 0.88 },
  { x: 0.1, y: 0.5 },
  { x: 0.9, y: 0.5 },
];

/** one eye: where its iris sits, along the eye (u) and across it (v), in eye widths */
function eyeOffset(lms, eye) {
  const a = lms[eye.out];
  const b = lms[eye.in];
  const iris = lms[eye.iris];
  const ax = b.x - a.x;
  const ay = b.y - a.y;
  const width = Math.hypot(ax, ay);
  if (!(width > 0)) {
    return null;
  }
  const ux = ax / width;
  const uy = ay / width;
  const cx = (a.x + b.x) / 2;
  const cy = (a.y + b.y) / 2;
  const dx = iris.x - cx;
  const dy = iris.y - cy;
  // across the eye: measured from the middle of the lids, so a blink or a
  // squint moves it less than the corners would
  const lidY = (lms[eye.top].y + lms[eye.bottom].y) / 2;
  return {
    u: (dx * ux + dy * uy) / width,
    // down the frame, the same way for both eyes (calibration absorbs a
    // slightly rolled head)
    v: (iris.y - lidY) / width,
  };
}

/**
 * The numbers one frame gives: [1, u, v, hx, hy]. u and v are both eyes'
 * iris offsets averaged, hx and hy where the nose tip sits from the middle
 * of the eyes in eye spans (the head turning). Null without irises.
 */
export function gazeFeatures(lms) {
  if (!lms || lms.length <= LEFT.iris) {
    return null;
  }
  const r = eyeOffset(lms, RIGHT);
  const l = eyeOffset(lms, LEFT);
  if (!r || !l) {
    return null;
  }
  // the left eye's corners run the other way across the face, so its
  // along-the-eye offset is flipped to agree with the right eye's
  const u = (r.u - l.u) / 2;
  const v = (r.v + l.v) / 2;
  const er = lms[RIGHT.iris];
  const el = lms[LEFT.iris];
  const span = Math.hypot(el.x - er.x, el.y - er.y);
  if (!(span > 0)) {
    return null;
  }
  const nose = lms[NOSE_TIP];
  const hx = (nose.x - (er.x + el.x) / 2) / span;
  const hy = (nose.y - (er.y + el.y) / 2) / span;
  return [1, u, v, hx, hy];
}

/** solve A w = b for a small square A (Gauss-Jordan with partial pivoting) */
function solve(A, b) {
  const n = b.length;
  const M = A.map((row, i) => row.concat([b[i]]));
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) {
      if (Math.abs(M[r][c]) > Math.abs(M[p][c])) {
        p = r;
      }
    }
    if (Math.abs(M[p][c]) < 1e-12) {
      return null;
    }
    const swap = M[c];
    M[c] = M[p];
    M[p] = swap;
    for (let r = 0; r < n; r++) {
      if (r !== c) {
        const f = M[r][c] / M[c][c];
        for (let k = c; k <= n; k++) {
          M[r][k] -= f * M[c][k];
        }
      }
    }
  }
  return M.map((row, i) => row[n] / row[i]);
}

/**
 * Fit the map from features to the screen: least squares with a little
 * ridge so a short calibration cannot blow up. samples are
 * [{ f: features, x, y }] with x and y as fractions of the screen.
 * Returns { wx, wy } or null when there is too little to fit.
 */
export function fitGaze(samples, ridge = 1e-4) {
  const rows = (samples || []).filter((s) => s && s.f);
  if (rows.length < 10) {
    return null;
  }
  const n = rows[0].f.length;
  const FtF = Array.from({ length: n }, () => new Array(n).fill(0));
  const Ftx = new Array(n).fill(0);
  const Fty = new Array(n).fill(0);
  rows.forEach((s) => {
    for (let i = 0; i < n; i++) {
      Ftx[i] += s.f[i] * s.x;
      Fty[i] += s.f[i] * s.y;
      for (let j = 0; j < n; j++) {
        FtF[i][j] += s.f[i] * s.f[j];
      }
    }
  });
  // the constant term is left free; only the features are held back
  for (let i = 1; i < n; i++) {
    FtF[i][i] += ridge * rows.length;
  }
  const wx = solve(FtF, Ftx);
  const wy = solve(FtF, Fty);
  return wx && wy ? { wx, wy } : null;
}

/** where one frame's features land, as fractions of the screen, held inside it */
export function mapGaze(fit, f) {
  if (!fit || !f) {
    return null;
  }
  const dot = (w) => w.reduce((sum, wi, i) => sum + wi * f[i], 0);
  const clamp = (v) => Math.min(1, Math.max(0, v));
  return { x: clamp(dot(fit.wx)), y: clamp(dot(fit.wy)) };
}

/**
 * Smooths the point: small moves (the eye's own tremble, the model's
 * noise) are eased heavily, a real jump to another part of the screen
 * follows quickly.
 */
export function createSmoother({ slow = 0.12, fast = 0.5, jump = 0.12 } = {}) {
  let at = null;
  return {
    feed(p) {
      if (!p) {
        return at;
      }
      if (!at) {
        at = { x: p.x, y: p.y };
        return at;
      }
      const d = Math.hypot(p.x - at.x, p.y - at.y);
      const k = d > jump ? fast : slow;
      at = { x: at.x + (p.x - at.x) * k, y: at.y + (p.y - at.y) * k };
      return at;
    },
    reset() {
      at = null;
    },
  };
}
