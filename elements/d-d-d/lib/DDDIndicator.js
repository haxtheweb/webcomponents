/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { css, html, svg } from "lit";

/**
 * DDD indicators: the small badge in the corner of an icon that says how
 * a thing is doing. One contract for every "how is this going" signal:
 * the page check in the HAX editor, a connection (starting, running,
 * offline), a person's presence in a list, an unread count.
 *
 * Why it is the way it is (approved mockup:
 * https://claude.ai/artifact/W5Cq8ycmmwJCcP9ZKHeF33, haxtheweb/issues#3437):
 *
 * - The icon is the thing and never changes; the corner says how it is.
 *   Top right is the status of the thing and counts. Bottom right is the
 *   state of a person or a connection, the way chat apps place presence,
 *   so an avatar can carry both.
 * - Never colour alone. Every state has its own shape and glyph: fix is a
 *   circle with !, check a triangle with !, clear a circle with a check,
 *   working an arc, off a hollow ring, offline a ring with a slash, busy a
 *   bar. Whatever shows the badge also says the state in words (its
 *   accessible name, a tooltip).
 * - Colours follow the SURFACE behind the badge, not the page's scheme.
 *   Each token is light-dark(light, dark), so dark chrome (the HAX editor
 *   bar, which sets color-scheme: dark) gets the dark fills in a light
 *   page too. Every fill clears 3:1 against its surface and every glyph or
 *   number clears 4.5:1 on its fill. That is why light warning is Roar
 *   golden (Keystone yellow is 1.5:1 on white) with Potential midnight on
 *   it (white is 3.3:1), and dark error is Discovery coral (Original 87
 *   pink is 2.5:1 on Coaly gray).
 * - A 2px ring in the colour of the surface (--ddd-indicator-ring) cuts
 *   the badge out of the icon so it never reads as part of the icon.
 *   Whatever draws the badge sets the ring to its own background.
 * - Separate from --ddd-status-* (DDDStatusTokens.js). Those say whether
 *   an answer is right (correct green, incorrect purple). Indicators say
 *   how a thing is doing.
 * - Motion: when a status gets worse the badge beats once (the DDD motion
 *   "beat", DDDMotion.js). Getting better is quiet. Reduced motion: none.
 *
 *   state   shape                tone      e.g.
 *   fix     circle + !           error     page check: something to fix
 *   check   triangle + !         warning   something needs a look
 *   clear   circle + check       success   nothing found
 *   working ring with an arc     info      saving, checking, starting
 *   off     hollow ring          neutral   away, paused
 *   offline ring with a slash    neutral   offline, not connected
 *   online  filled dot           success   running, active, connected
 *   busy    filled dot + bar     error     do not disturb
 *   count   pill with a number   any       findings, unread (1-9, then 9+)
 *
 * Use:
 *   import { DDDIndicatorStyles, renderDDDIndicator } from
 *     "@haxtheweb/d-d-d/lib/DDDIndicator.js";
 *   static styles = [...DDDIndicatorStyles];
 *   <span class="ddd-indicator-anchor">
 *     <simple-icon-lite icon="hax:admin-page"></simple-icon-lite>
 *     ${renderDDDIndicator({ state: "fix", corner: "top" })}
 *   </span>
 */

/* the tokens: light-dark pairs from the DDD palette (with the palette's
   value as a fallback where the page has not loaded DDDVariables) */
export const DDDIndicatorTokens = css`
  :root,
  :host {
    --ddd-indicator-error: light-dark(
      var(--ddd-theme-default-original87Pink, #bc204b),
      var(--ddd-theme-default-discoveryCoral, #f2665e)
    );
    --ddd-indicator-error-on: light-dark(
      var(--ddd-theme-default-white, #ffffff),
      var(--ddd-theme-default-potentialMidnight, #000321)
    );
    --ddd-indicator-warning: light-dark(
      var(--ddd-theme-default-roarGolden, #bf8226),
      var(--ddd-theme-default-keystoneYellow, #ffd100)
    );
    --ddd-indicator-warning-on: var(
      --ddd-theme-default-potentialMidnight,
      #000321
    );
    --ddd-indicator-success: light-dark(
      var(--ddd-theme-default-opportunityGreen, #008755),
      var(--ddd-theme-default-futureLime, #99cc00)
    );
    --ddd-indicator-success-on: light-dark(
      var(--ddd-theme-default-white, #ffffff),
      var(--ddd-theme-default-potentialMidnight, #000321)
    );
    --ddd-indicator-info: light-dark(
      var(--ddd-theme-default-beaverBlue, #1e407c),
      var(--ddd-theme-default-skyBlue, #009cde)
    );
    --ddd-indicator-info-on: light-dark(
      var(--ddd-theme-default-white, #ffffff),
      var(--ddd-theme-default-potentialMidnight, #000321)
    );
    --ddd-indicator-neutral: light-dark(
      var(--ddd-theme-default-slateGray, #314d64),
      var(--ddd-theme-default-limestoneGray, #a2aaad)
    );
    --ddd-indicator-neutral-on: light-dark(
      var(--ddd-theme-default-white, #ffffff),
      var(--ddd-theme-default-potentialMidnight, #000321)
    );
    /* the surface the badge sits on: whatever draws it sets this to its
       own background so the 2px ring cuts the badge out of the icon */
    --ddd-indicator-ring: light-dark(
      var(--ddd-theme-default-white, #ffffff),
      var(--ddd-theme-default-potentialMidnight, #000321)
    );
    /* an 18px badge on a 24px icon in a 40px target; 14px for dots */
    --ddd-indicator-size: 18px;
    --ddd-indicator-dot-size: 14px;
  }
`;

export const DDDIndicatorStyles = [
  DDDIndicatorTokens,
  css`
    /* the icon the badge belongs to: give it a box to sit in */
    .ddd-indicator-anchor {
      position: relative;
      display: inline-flex;
    }
    .ddd-indicator {
      position: absolute;
      display: inline-block;
      line-height: 0;
      pointer-events: none;
      height: var(--ddd-indicator-size);
    }
    .ddd-indicator[data-dot] {
      height: var(--ddd-indicator-dot-size);
    }
    .ddd-indicator[data-corner="top"] {
      top: 1px;
      right: 1px;
    }
    .ddd-indicator[data-corner="bottom"] {
      bottom: 0;
      right: 0;
    }
    .ddd-indicator svg {
      height: 100%;
      width: auto;
      display: block;
      overflow: visible;
    }
    .ddd-indicator .ring {
      stroke: var(--ddd-indicator-ring);
    }
    .ddd-indicator .ring-fill {
      fill: var(--ddd-indicator-ring);
    }
    .ddd-indicator[data-tone="error"] {
      --ddd-indicator-fill: var(--ddd-indicator-error);
      --ddd-indicator-on: var(--ddd-indicator-error-on);
    }
    .ddd-indicator[data-tone="warning"] {
      --ddd-indicator-fill: var(--ddd-indicator-warning);
      --ddd-indicator-on: var(--ddd-indicator-warning-on);
    }
    .ddd-indicator[data-tone="success"] {
      --ddd-indicator-fill: var(--ddd-indicator-success);
      --ddd-indicator-on: var(--ddd-indicator-success-on);
    }
    .ddd-indicator[data-tone="info"] {
      --ddd-indicator-fill: var(--ddd-indicator-info);
      --ddd-indicator-on: var(--ddd-indicator-info-on);
    }
    .ddd-indicator[data-tone="neutral"] {
      --ddd-indicator-fill: var(--ddd-indicator-neutral);
      --ddd-indicator-on: var(--ddd-indicator-neutral-on);
    }
    .ddd-indicator .fill {
      fill: var(--ddd-indicator-fill);
    }
    .ddd-indicator .stroke {
      stroke: var(--ddd-indicator-fill);
      fill: none;
    }
    .ddd-indicator .on {
      fill: var(--ddd-indicator-on);
    }
    .ddd-indicator .on-stroke {
      stroke: var(--ddd-indicator-on);
      fill: none;
    }
    .ddd-indicator text {
      font-family: var(--ddd-font-navigation, "Roboto Condensed", sans-serif);
      font-size: 11.5px;
      font-weight: var(--ddd-font-weight-bold, 700);
    }
  `,
];

/** state -> shape and default tone (see the table above) */
export const DDD_INDICATOR_STATES = Object.freeze({
  fix: { shape: "alert", tone: "error" },
  check: { shape: "triangle", tone: "warning" },
  clear: { shape: "check", tone: "success" },
  working: { shape: "arc", tone: "info" },
  off: { shape: "ring", tone: "neutral" },
  offline: { shape: "slash", tone: "neutral" },
  online: { shape: "dot", tone: "success" },
  busy: { shape: "bar", tone: "error" },
  count: { shape: "count", tone: "error" },
});

const DOTS = new Set(["arc", "ring", "slash", "dot", "bar"]);

/**
 * The label a count badge shows: 1-9, then 9+
 */
export function dddIndicatorCount(count) {
  const n = Math.max(0, Math.floor(Number(count) || 0));
  return n > 9 ? "9+" : String(n);
}

function shapeTemplate(shape, label) {
  switch (shape) {
    case "alert":
      return svg`<circle class="fill ring" cx="9" cy="9" r="8" stroke-width="2"></circle>
        <rect class="on" x="8" y="4.2" width="2" height="6.2" rx="1"></rect>
        <circle class="on" cx="9" cy="13.1" r="1.15"></circle>`;
    case "triangle":
      return svg`<path class="fill ring" d="M9 1.2 L17.2 16.2 H0.8 Z" stroke-width="2" stroke-linejoin="round"></path>
        <rect class="on" x="8" y="6.2" width="2" height="5" rx="1"></rect>
        <circle class="on" cx="9" cy="13.4" r="1.1"></circle>`;
    case "check":
      return svg`<circle class="fill ring" cx="9" cy="9" r="8" stroke-width="2"></circle>
        <polyline class="on-stroke" points="5.2,9.3 7.9,12 12.9,6.6" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"></polyline>`;
    case "info":
      return svg`<circle class="fill ring" cx="9" cy="9" r="8" stroke-width="2"></circle>
        <circle class="on" cx="9" cy="5.2" r="1.15"></circle>
        <rect class="on" x="8" y="7.4" width="2" height="6.4" rx="1"></rect>`;
    case "dot":
      return svg`<circle class="fill ring" cx="9" cy="9" r="7" stroke-width="3"></circle>`;
    case "bar":
      return svg`<circle class="fill ring" cx="9" cy="9" r="7" stroke-width="3"></circle>
        <rect class="on" x="5.2" y="8" width="7.6" height="2" rx="1"></rect>`;
    case "ring":
      return svg`<circle class="ring-fill ring" cx="9" cy="9" r="7" stroke-width="3"></circle>
        <circle class="stroke" cx="9" cy="9" r="5.2" stroke-width="2.4"></circle>`;
    case "slash":
      return svg`<circle class="ring-fill ring" cx="9" cy="9" r="7" stroke-width="3"></circle>
        <circle class="stroke" cx="9" cy="9" r="5.2" stroke-width="2.4"></circle>
        <line class="stroke" x1="5.6" y1="12.4" x2="12.4" y2="5.6" stroke-width="2.4" stroke-linecap="round"></line>`;
    case "arc":
      return svg`<circle class="ring-fill ring" cx="9" cy="9" r="7" stroke-width="3"></circle>
        <circle class="stroke" cx="9" cy="9" r="5.2" stroke-width="2.4" stroke-opacity="0.35"></circle>
        <path class="stroke" d="M9 3.8 A5.2 5.2 0 0 1 14.2 9" stroke-width="2.4" stroke-linecap="round"></path>`;
    case "count": {
      const wide = label.length > 1;
      const w = wide ? 26 : 18;
      return svg`<rect class="fill ring" x="1" y="1" width="${w - 2}" height="16" rx="8" stroke-width="2"></rect>
        <text class="on" x="${w / 2}" y="13" text-anchor="middle">${label}</text>`;
    }
    default:
      return svg``;
  }
}

/**
 * The badge, as an inline SVG in a positioned span. Decoration only
 * (aria-hidden): whatever shows it carries the state in its own name.
 * @param {Object} o
 * @param {string} [o.state] a DDD_INDICATOR_STATES key
 * @param {string} [o.shape] override the state's shape
 * @param {string} [o.tone] error | warning | success | info | neutral
 * @param {number} [o.count] for state "count": the number to show
 * @param {string} [o.corner] "top" (status, counts) or "bottom" (presence,
 *   connection); default by shape: dots bottom, the rest top
 * @param {string} [o.part] extra class names, e.g. "ddd-motion-beat"
 */
export function renderDDDIndicator(o = {}) {
  const preset = DDD_INDICATOR_STATES[o.state] || DDD_INDICATOR_STATES.clear;
  const shape = o.shape || preset.shape;
  const tone = o.tone || preset.tone;
  const label = shape === "count" ? dddIndicatorCount(o.count) : "";
  const vbw = shape === "count" && label.length > 1 ? 26 : 18;
  const dot = DOTS.has(shape);
  const corner = o.corner || (dot && shape !== "arc" ? "bottom" : "top");
  return html`<span
    class="ddd-indicator ${o.part || ""}"
    data-shape="${shape}"
    data-tone="${tone}"
    data-corner="${corner}"
    ?data-dot="${dot && shape !== "arc"}"
    aria-hidden="true"
    ><svg viewBox="0 0 ${vbw} 18" focusable="false">
      ${shapeTemplate(shape, label)}
    </svg></span
  >`;
}
