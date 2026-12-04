/**
 * Copyright 2024 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { LitElement } from "lit";
import {
  SimpleColorsSuper,
  SimpleColorsStyles,
} from "@haxtheweb/simple-colors/simple-colors.js";
import {
  DDDReset,
  DDDAllStyles,
  DDDFonts,
  DDDPulseEffect,
  DDDAnimations,
  HAXOptionSampleFactory,
} from "./lib/DDDStyles.js";
import { DesignSystemManager } from "./lib/DesignSystemManager.js";
import { DDDMotionIconStyles } from "./lib/DDDMotion.js";
import { DDDReducedMotion } from "./lib/DDDReducedMotion.js";

/**
 * `d-d-d`
 * `design, develop, deliver`
 * @demo demo/index.html
 * @demo demo/ddd-next.html Blocks under each design system
 * @demo demo/motion.html Icon motion library
 */

// will have just pulse effect

export const DDDPulseEffectSuper = function (SuperClass) {
  return class extends SuperClass {
    constructor() {
      super();
      this.dataPulse = null;
      this.__abortController = new AbortController();
    }

    static get properties() {
      return {
        ...super.properties,
        dataPulse: { type: String, reflect: true, attribute: "data-pulse" },
      };
    }

    /**
     * LitElement style callback
     */
    static get styles() {
      // support for using in other classes
      let styles = [];
      if (super.styles) {
        styles = super.styles;
      }
      return [styles, DDDPulseEffect, DDDAnimations];
    }

    removePulseEffect(_e) {
      this.dataPulse = null;
    }

    togglePulseEffect(status) {
      // apply the effect or whatever
      if (status) {
        this.__abortController = new AbortController();
        this.addEventListener("mouseenter", this.removePulseEffect, {
          signal: this.__abortController.signal,
        });
      } else {
        this.removeEventListener("mouseenter", this.removePulseEffect);
        this.__abortController.abort();
      }
    }

    updated(changedProperties) {
      if (super.updated) {
        super.updated(changedProperties);
      }
      if (changedProperties.has("dataPulse")) {
        if (this.dataPulse !== null) {
          this.togglePulseEffect(true);
        } else {
          this.togglePulseEffect(false);
        }
      }
    }
  };
};

// super class so we can mix styles into other things more easily
// styles a server render leaves for hydration (see DDDSuper ssrStyles)
const DDD_SSR_FULL_ONLY = [DDDReset, SimpleColorsStyles];
export const DDDSuper = function (SuperClass) {
  return class extends SuperClass {
    constructor() {
      super();
      this.isSafari = globalThis.safari !== undefined;
      // DesignSystemManager is undefined without a document.body (e.g. Lit SSR)
      if (DesignSystemManager && !DesignSystemManager.systems.ddd) {
        DesignSystemManager.addDesignSystem({
          name: "ddd",
          // the icon motion library rides along so .ddd-motion-* classes and
          // a ddd-motion-trigger around icons work in the page itself
          styles: [...DDDAllStyles, DDDMotionIconStyles],
          fonts: DDDFonts,
          integrations: {
            hax: {
              importer: () =>
                import("@haxtheweb/d-d-d/lib/DDDStyleGuideAuthoring.js"),
              exportName: "registerDDDStyleGuideAuthoring",
              shouldLoad: (context) =>
                !!context &&
                !!context.editMode &&
                context.isAuthenticated !== false,
              options: {
                HAXOptionSampleFactory,
              },
            },
          },
          // HAX's own templates for the editor's Templates tab, loaded only
          // in the editor (lib/DesignSystemTemplates.js, issues#3040)
          templates: {
            importer: () => import("@haxtheweb/d-d-d/lib/DDDPatternLibrary.js"),
            exportName: "dddTemplates",
          },
          onload: () => {
            // check for css feature support
            if (!CSS.supports("initial-letter", "1")) {
              console.warn("CSS feature: initial-letter not supported");
              console.warn("Adding dropCap-noSupport class");
              globalThis.document.body.classList.add("dropCap-noSupport");
            }
          },
          hax: true,
        });
        DesignSystemManager.active = "ddd";
      }
    }
    static get properties() {
      return {
        ...super.properties,
        isSafari: { type: Boolean, reflect: true, attribute: "is-safari" },
      };
    }
    /**
     * LitElement style callback
     */
    static get styles() {
      // support for using in other classes
      let styles = [];
      if (super.styles) {
        styles = super.styles;
      }
      return [styles, DDDReset, DDDReducedMotion];
    }
    /**
     * The styles a server render (Lit SSR) writes into this element's
     * shadow root, for its first paint before it hydrates; hydration then
     * adopts the full styles. Each shadow root in declarative shadow DOM
     * carries its own copy, so a theme rendered on a server repeated the
     * whole set in every element (haxtheweb/issues#3406, #3431).
     *
     * By default: everything but the DDD reset (typography for authored
     * HTML in a shadow root) and the SimpleColors theme (accent and dark
     * custom properties). A class whose shadow root holds headings and text
     * its first paint must lay out (a HAXcms theme: the page title is drawn
     * in it) sets static ssrKeepsDDDReset to true to keep the reset. An
     * element whose first paint needs more, or less, defines its own
     * ssrStyles.
     */
    static get ssrStyles() {
      if (!this.elementStyles && typeof this.finalize === "function") {
        this.finalize();
      }
      const leave =
        this.ssrKeepsDDDReset === true
          ? [SimpleColorsStyles]
          : DDD_SSR_FULL_ONLY;
      return (this.elementStyles || []).filter(
        (style) => !leave.includes(style),
      );
    }
  };
};

// autoloads fonts and gives it a tag name; this is useful
class DDD extends DDDSuper(SimpleColorsSuper(LitElement)) {
  constructor() {
    super();
  }
  static get tag() {
    return "d-d-d";
  }
}

globalThis.customElements.define(DDD.tag, DDD);
export { DDD };

export { DDDFonts };

// Design system templates -> the HAX editor's Templates tab
// (https://github.com/haxtheweb/issues/issues/3040). Each design system names
// its templates when it registers (DDD's are above); this lists those of the
// active system, and of the systems it extends, while the editor is open.
// Nothing loads until a HAX store exists, so sites that only use DDD for
// styling never fetch the template lists.
if (globalThis.document && globalThis.addEventListener) {
  const activateTemplates = () =>
    import("./lib/DesignSystemTemplates.js").then(
      ({ activateDesignSystemTemplates }) => activateDesignSystemTemplates(),
      () => {},
    );
  if (globalThis.HaxStore && globalThis.HaxStore.instance) {
    activateTemplates();
  } else {
    globalThis.addEventListener("hax-store-ready", activateTemplates, {
      once: true,
    });
  }
}
