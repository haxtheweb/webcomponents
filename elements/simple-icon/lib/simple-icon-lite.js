/**
 * Copyright 2020 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { html, svg, css, LitElement } from "lit";
import { SimpleIconsetStore } from "./simple-iconset.js";

// the icons on the page. One listener serves them all: a listener each made
// every icon added or removed slower than the last, so a page with tens of
// thousands of icons spent minutes on it (haxtheweb/issues#3261)
const connectedIcons = new Set();
const redrawIcons = () => {
  [...connectedIcons].forEach((icon) => {
    if (icon.isConnected && icon.icon) {
      icon.setSrcByIcon(icon);
    }
  });
};

export const SimpleIconBehaviors = function (SuperClass) {
  return class extends SuperClass {
    static get styles() {
      return [
        ...[super.styles || []],
        css`
          :host {
            display: inline-flex;
            align-items: center;
            justify-content: center;
            position: relative;
            vertical-align: middle;
            height: var(--simple-icon-height, 24px);
            width: var(--simple-icon-width, 24px);
            color: var(--simple-icon-color, currentColor);
          }
          /* icons are drawn the same in every direction on purpose: most
             glyphs (media controls, checkmarks, logos, clocks) must not
             mirror. An element whose arrow means "next in reading order"
             flips that icon itself, for example
             :host(:dir(rtl)) simple-icon-lite[icon="arrow-forward"] with
             transform: scaleX(-1) */
          :host([dir="rtl"]) svg {
            direction: rtl;
          }
          :host([hidden]) {
            display: none;
          }
          #svg-polyfill {
            background-color: var(--simple-icon-color, currentColor);
            height: var(--simple-icon-height, 24px);
            width: var(--simple-icon-width, 24px);
          }
          svg {
            height: var(--simple-icon-height, 24px);
            width: var(--simple-icon-width, 24px);
            max-height: var(--simple-icon-height, 24px);
            max-width: var(--simple-icon-width, 24px);
            filter: var(--simple-icon-color, initial);
            pointer-events: none;
          }
          feFlood {
            flood-color: var(--simple-icon-color, currentColor);
          }
        `,
      ];
    }
    // render function
    render() {
      return this.useSafariPolyfill
        ? html`
            <div
              id="svg-polyfill"
              style="mask:${this.safariMask};-webkit-mask:${this.safariMask}"
            ></div>
          `
        : svg`
        <svg xmlns="http://www.w3.org/2000/svg" part="simple-icon-svg" viewBox="0 0 24 24" preserveAspectRatio="xMidYMid meet">
          <filter
            color-interpolation-filters="sRGB"
            x="0"
            y="0"
            height="24px"
            width="24px"
          >
            ${this.feFlood}
            <feComposite operator="in" in="COLOR" in2="SourceAlpha" />
          </filter>
          <image
            xlink:href=""
            href="${this.src || ""}"
            width="24px"
            height="24px"
            focusable="false"
            preserveAspectRatio="xMidYMid meet"
          ></image>
        </svg>
      `;
    }

    get feFlood() {
      return !this.noColorize ? svg`<feFlood result="COLOR"/>` : ``;
    }

    // properties available to the custom element for data binding
    static get properties() {
      return {
        ...super.properties,
        dir: {
          type: String,
          reflect: true,
        },
        src: {
          type: String,
        },
        noColorize: {
          type: Boolean,
          attribute: "no-colorize",
        },
        icon: {
          type: String,
          attribute: "icon",
          reflect: true,
        },
        /**
         * Optional decorative motion, played once when the icon is hovered
         * or takes keyboard focus: pop, wiggle, tilt, beat, lift, spin,
         * nudge, strike or glow. The motions come from the DDD motion
         * library (@haxtheweb/d-d-d/lib/DDDMotion.js); where that is not
         * loaded, or with reduced motion on, the icon does not move.
         */
        motion: {
          type: String,
          reflect: true,
        },
        /**
         * Plays the motion now, as if the icon were hovered. For a parent
         * (button, card, tile) that wants its own hover or focus to move
         * the icon.
         */
        motionActive: {
          type: Boolean,
          attribute: "motion-active",
          reflect: true,
        },
      };
    }
    constructor() {
      super();
      this.noColorize = false;
      this.dir = this.documentDir;
    }
    get documentDir() {
      if (globalThis.document && globalThis.document.body) {
        return (
          globalThis.document.body.getAttribute("xml:dir") ||
          globalThis.document.body.getAttribute("dir") ||
          globalThis.document.documentElement.getAttribute("xml:dir") ||
          globalThis.document.documentElement.getAttribute("dir") ||
          "ltr"
        );
      }
      return "ltr";
    }
    get useSafariPolyfill() {
      // Chromium, Edge and other Chromium-based browsers also advertise
      // "Safari" in their user agent, so exclude them and only give the
      // mask-based polyfill to actual Safari
      let ua = globalThis.navigator && globalThis.navigator.userAgent;
      return (
        ua &&
        ua.indexOf("Safari") > -1 &&
        ua.indexOf("Chrome") === -1 &&
        ua.indexOf("Chromium") === -1 &&
        ua.indexOf("Edg") === -1
      );
    }
    get safariMask() {
      // quote the url so srcs containing spaces, parentheses or quotes
      // (data: URIs, encoded file names) stay a valid CSS url()
      return this.src && this.useSafariPolyfill
        ? `url("${String(this.src).replace(/["\\\n\r]/g, (c) => {
            return c === "\n" ? "\\a " : c === "\r" ? "\\d " : "\\" + c;
          })}") no-repeat center / contain`
        : "";
    }
    willUpdate(changedProperties) {
      if (super.willUpdate) {
        super.willUpdate(changedProperties);
      }
      // resolve icon -> src before the first render so server rendering (where
      // updated() never runs) and the first client paint both include the image
      if (changedProperties.has("icon") && this.icon) {
        const src = SimpleIconsetStore.getIcon(this.icon, this);
        if (src) this.src = src;
      }
    }
    firstUpdated(changedProperties) {
      if (super.firstUpdated) {
        super.firstUpdated(changedProperties);
      }
      if (this.useSafariPolyfill) return;
      const randomId = "f-" + Math.random().toString().slice(2, 10);
      this.shadowRoot.querySelector("image").style.filter = `url(#${randomId})`;
      this.shadowRoot.querySelector("filter").setAttribute("id", randomId);
    }
    /**
     * Take the motion styles from the DDD motion library when it is on the
     * page, or when it arrives later. This element does not import DDD:
     * without it the motion attribute changes nothing.
     */
    __adoptMotion() {
      const library = globalThis.DDDMotion;
      if (library && typeof library.adoptHost === "function") {
        this.__stopWaitingForMotion();
        return library.adoptHost(this.shadowRoot);
      }
      if (!this.__onMotionReady) {
        this.__onMotionReady = () => {
          this.__adoptMotion();
        };
        globalThis.addEventListener("ddd-motion-ready", this.__onMotionReady);
      }
      return false;
    }
    __stopWaitingForMotion() {
      if (this.__onMotionReady) {
        globalThis.removeEventListener(
          "ddd-motion-ready",
          this.__onMotionReady,
        );
        this.__onMotionReady = null;
      }
    }
    /**
     * An icon whose iconset has not registered yet waits in the iconset's
     * hydration list; leave it when removed and ask again when re-added
     * (the HAX editor moves elements by removing and re-adding them).
     */
    connectedCallback() {
      if (super.connectedCallback) {
        super.connectedCallback();
      }
      // a design system switched which set draws HAX icon names
      if (!connectedIcons.size) {
        globalThis.addEventListener("simple-iconset-aliases", redrawIcons);
      }
      connectedIcons.add(this);
      if (this.hasUpdated && this.icon && !this.src) {
        this.setSrcByIcon(this);
      }
      if (this.hasUpdated && this.motion) {
        this.__adoptMotion();
      }
    }
    disconnectedCallback() {
      this.__stopWaitingForMotion();
      connectedIcons.delete(this);
      if (!connectedIcons.size) {
        globalThis.removeEventListener("simple-iconset-aliases", redrawIcons);
      }
      if (SimpleIconsetStore && SimpleIconsetStore.cancelHydration) {
        SimpleIconsetStore.cancelHydration(this);
      }
      if (super.disconnectedCallback) {
        super.disconnectedCallback();
      }
    }
    /**
     * Set the src by the icon property
     */
    setSrcByIcon(context) {
      this.src = SimpleIconsetStore.getIcon(this.icon, context);
      return this.src;
    }
    updated(changedProperties) {
      if (super.updated) {
        super.updated(changedProperties);
      }
      if (changedProperties.has("motion") && this.motion) {
        this.__adoptMotion();
      }
      changedProperties.forEach((oldValue, propName) => {
        if (propName === "icon") {
          if (this[propName]) {
            // defer src lookup to avoid scheduling an update during the current cycle
            Promise.resolve().then(() => {
              this.setSrcByIcon(this);
            });
          } else {
            Promise.resolve().then(() => {
              this.src = null;
            });
          }
        }
        if (propName === "src") {
          // look this up in the registry
          if (this[propName] && !this.useSafariPolyfill) {
            this.shadowRoot
              .querySelector("image")
              .setAttribute("xlink:href", `${this[propName]}`);
          }
        }
      });
    }
  };
};
/**
 * `simple-icon-lite`
 * `Render an SVG based icon`
 *
 * @microcopy - language worth noting:
 *  -
 *
 * @customElement
 * @extends LitElement
 * @extends SimpleIconBehaviors
 * @demo demo/lite.html
 * @demo demo/button-lite.html Button (Lite)
 * @demo demo/motion.html Motion
 * @element simple-icon-lite
 */
class SimpleIconLite extends SimpleIconBehaviors(LitElement) {
  /**
   * This is a convention, not the standard
   */
  static get tag() {
    return "simple-icon-lite";
  }
}
globalThis.customElements.define(SimpleIconLite.tag, SimpleIconLite);
export { SimpleIconLite };
