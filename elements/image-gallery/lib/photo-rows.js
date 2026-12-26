/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */

/** Width over height used for a photo until its real shape is known */
export const DEFAULT_PHOTO_RATIO = 3 / 2;

// more photos than this never share a row
const MAX_PER_ROW = 9;
// a row that cannot reach the full width at a sane height (one tall photo,
// say) is held to this many times the row height and its photos are cropped
const TALLEST = 1.9;

/**
 * The row height that suits a wall of this width
 * @param {Number} width px
 * @returns {Number} px
 */
export function photoRowHeight(width) {
  if (width < 600) {
    return 190;
  }
  if (width < 1000) {
    return 240;
  }
  return width < 1700 ? 310 : 380;
}

/**
 * Sizes photos into rows. Every row fills the width, the last one included,
 * and the rows are as close to one height as the photos' shapes allow, so
 * photos keep their shape. The order never changes.
 * @param {Array<Number>} ratios width over height of each photo, in order
 * @param {Number} width of the wall, px
 * @param {Object} [options]
 * @param {Number} [options.gap] between photos, px
 * @param {Number} [options.rowHeight] to aim for, px
 * @returns {Array<{width: Number, height: Number}>} one size per photo
 */
export function layoutPhotoRows(
  ratios,
  width,
  { gap = 4, rowHeight = photoRowHeight(width) } = {},
) {
  const count = ratios.length;
  if (!(width > 0) || !count) {
    return [];
  }
  const shapes = ratios.map((r) => (r > 0 ? r : DEFAULT_PHOTO_RATIO));
  const sums = [0];
  shapes.forEach((r, i) => sums.push(sums[i] + r));
  // the height at which photos start..end-1 exactly fill the width
  const height = (start, end) =>
    Math.max(1, width - gap * (end - start - 1)) / (sums[end] - sums[start]);
  // cheapest way to break the first n photos into rows, for every n
  const cost = [0];
  const rowStart = [0];
  for (let end = 1; end <= count; end++) {
    cost[end] = Infinity;
    for (let start = Math.max(0, end - MAX_PER_ROW); start < end; start++) {
      const off = Math.log(height(start, end) / rowHeight);
      const total = cost[start] + off * off;
      if (total < cost[end]) {
        cost[end] = total;
        rowStart[end] = start;
      }
    }
  }
  const sizes = [];
  for (let end = count; end > 0; end = rowStart[end]) {
    const start = rowStart[end];
    const full = height(start, end);
    for (let i = start; i < end; i++) {
      sizes[i] = {
        // a hair under, so rounding never pushes the last photo to a new row
        width: Math.max(1, full * shapes[i] - 0.05),
        height: Math.min(full, rowHeight * TALLEST),
      };
    }
  }
  return sizes;
}

/**
 * Calls back with a wall's width, now and whenever it changes
 * @param {HTMLElement} wall the element the rows fill
 * @param {Function} onWidth called with the width in px
 * @returns {Function} stops watching
 */
export function watchPhotoRows(wall, onWidth) {
  let width = 0;
  let before = 0;
  const observer = new ResizeObserver(() => {
    const now = wall.clientWidth;
    // new rows can change the page's height enough to add or remove its
    // scrollbar, which changes the width back: stay at the narrower one
    const scrollbar = now > width && now === before && now - width < 20;
    if (!now || now === width || scrollbar) {
      return;
    }
    before = width;
    width = now;
    onWidth(now);
  });
  observer.observe(wall);
  return () => observer.disconnect();
}
