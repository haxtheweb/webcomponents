/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { FRAMING_SIZES } from "@haxtheweb/d-d-d/lib/ImageFraming.js";

/**
 * The shape of the page image's banner (site-active-media-banner) at each
 * DDD screen size, for framing the page image (haxtheweb/issues#2976): a
 * typical screen width of the size and the banner's height there. Heights
 * follow the banner's default (540px) and the sizes Polaris Flex sets
 * (400px for tablets, 360px for phones); a theme that sizes the banner
 * differently shows a little more or less of the framed area.
 */
export const MEDIA_BANNER_SHAPES = Object.freeze({
  sm: Object.freeze({ width: 390, height: 360 }),
  md: Object.freeze({ width: 768, height: 400 }),
  lg: Object.freeze({ width: 1280, height: 540 }),
  xl: Object.freeze({ width: 1920, height: 540 }),
});

/** the frames the image-framing field and dialog draw for the banner */
export function mediaBannerFrames() {
  return FRAMING_SIZES.map((size) => ({
    ...size,
    width: MEDIA_BANNER_SHAPES[size.id].width,
    height: MEDIA_BANNER_SHAPES[size.id].height,
  }));
}
