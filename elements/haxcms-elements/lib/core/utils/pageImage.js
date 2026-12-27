/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 *
 * A page's own image (metadata.image), for themes that list pages by their
 * pictures. The backends keep its size and a smaller copy beside it as
 * metadata.imageInfo = { image, width, height, small }
 * (haxtheweb/issues#3578), so a list can lay out before anything has loaded
 * and doesn't download every original.
 */

// the only place the backends write a copy
const SMALL = /^files\/haxcms-managed\/simple-img\/[A-Za-z0-9._-]+\.jpg$/;

/**
 * What to draw for a page, or null when it has no image. `src` is the small
 * copy when there is one, else the image itself. `ratio` (width / height) is
 * 0 when the size isn't known: measure the image once it has loaded.
 *
 * imageInfo counts only while it describes the image the page has now, so a
 * page whose image was changed by anything else is drawn from the image.
 * @param {Object} item a page of the site's outline
 * @returns {{src: string, image: string, ratio: number}|null}
 */
export function pageImage(item) {
  const image = item?.metadata?.image;
  if (typeof image !== "string" || !image) {
    return null;
  }
  const info = item.metadata.imageInfo;
  const known = info?.image === image && info.width > 0 && info.height > 0;
  return {
    image,
    src: known && SMALL.test(info.small) ? info.small : image,
    ratio: known ? info.width / info.height : 0,
  };
}

/**
 * For the image's error event: a small copy that isn't there gives way to
 * the image itself, once.
 * @param {Event} e
 * @param {string} image pageImage().image
 */
export function showWholeImage(e, image) {
  if (e.target.getAttribute("src") !== image) {
    e.target.setAttribute("src", image);
  }
}
