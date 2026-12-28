/**
 * Copyright 2026 haxtheweb
 * @license Apache-2.0, see LICENSE for full text.
 *
 * DDD frame settings: how an element that draws its own frame answers the
 * settings an author picks in the HAX editor (haxtheweb/webcomponents#1970).
 *
 * The page puts data-padding on the element itself, which is outside a frame
 * drawn in its shadow root, so there padding looks the same as margin.
 * dddFramePadding moves it inside: the host gives its padding up and the
 * frame takes the value (--ddd-frame-padding, set with each data-padding
 * step in DDDStyles). Margin stays outside the frame.
 *
 * DDDBlockStyles already does this for .ddd-block. An element with another
 * frame names it:
 *
 *   import { dddFramePadding } from "@haxtheweb/d-d-d/lib/DDDFrame.js";
 *   static get styles() { return [super.styles, css`...`, dddFramePadding(".card")]; }
 *
 * An element that adopts DDDBlockStyles for its buttons or header only, and
 * has no .ddd-block, keeps padding on the host with DDDHostPaddingStyles.
 *
 * dddTypeSettings does the same for the Type settings: text whose size, font
 * or weight an element fixes for itself takes the author's choice when there
 * is one. Nothing changes without the matching data attribute.
 *
 * Standalone on purpose, like DDDBlock.js: it adds no exports to d-d-d.js or
 * DDDStyles.js.
 */
import { css, unsafeCSS } from "lit";

/**
 * Padding inside the frame an element draws.
 * @param {String} selector the frame in the element's shadow root; a fixed
 *   selector from the element's own source, never page content
 * @returns {CSSResult}
 */
export function dddFramePadding(selector) {
  return css`
    :host([data-padding]) {
      padding: 0 !important;
    }
    /* like every padding setting, above small screens only */
    @media (min-width: 600px) {
      :host([data-padding]) ${unsafeCSS(selector)} {
        box-sizing: border-box;
        padding: var(--ddd-frame-padding);
      }
    }
  `;
}

/**
 * Padding stays on the host: for an element that is its own frame but
 * adopts DDDBlockStyles. Add it after DDDBlockStyles.
 */
export const DDDHostPaddingStyles = css`
  @media (min-width: 600px) {
    :host([data-padding]) {
      padding: var(--ddd-frame-padding) !important;
    }
  }
`;

/**
 * Colors settings on a block with the DDD block header: Primary colours the
 * chip, Accent the header. Add it after the element's own styles. Colours
 * that carry a meaning (correct, warning, playing) are not touched.
 */
export const DDDBlockColorStyles = css`
  :host([data-primary]) .ddd-block-chip {
    background-color: var(--ddd-theme-primary);
    color: var(--ddd-theme-on-primary, var(--ddd-theme-default-white));
  }
  /* an accent is a light surface in light and dark mode alike, so what sits
     on it takes its light mode colours */
  :host([data-accent]) .ddd-block-header {
    color-scheme: light;
    background-color: var(--ddd-theme-accent);
    /* text and buttons that inherit, whose colour was worked out in the
       page's scheme, not here */
    color: var(--ddd-theme-default-coalyGray);
  }
`;

/**
 * Type settings (data-font-size, data-font-family, data-font-weight) for
 * text an element styles itself. Main text takes the chosen size; details
 * stay a step smaller than it.
 * @param {Object} o fixed selectors from the element's own source
 * @param {String} o.main the text a reader came for
 * @param {String} [o.detail] supporting text (dates, roles, captions)
 * @param {String} [o.wrap] ancestors of that text that set a size or font of
 *   their own, so the choice passes through them
 * @returns {CSSResult}
 */
export function dddTypeSettings(o) {
  const sized = unsafeCSS([o.wrap, o.main].filter(Boolean).join(", "));
  const all = unsafeCSS(o.detail ? `${o.main}, ${o.detail}` : o.main);
  const family = unsafeCSS(
    [o.wrap, o.main, o.detail].filter(Boolean).join(", "),
  );
  return css`
    :host([data-font-size]) :is(${all}) {
      line-height: var(--ddd-lh-120);
    }
    :host([data-font-size]) :is(${sized}) {
      font-size: inherit;
    }
    ${
      o.detail
        ? css`
            :host([data-font-size]) :is(${unsafeCSS(o.detail)}) {
              font-size: max(0.8em, var(--ddd-font-size-6xs));
            }
          `
        : css``
    }
    :host([data-font-family]) :is(${family}) {
      font-family: inherit;
    }
    :host([data-font-weight]) :is(${all}) {
      font-weight: inherit;
    }
  `;
}
