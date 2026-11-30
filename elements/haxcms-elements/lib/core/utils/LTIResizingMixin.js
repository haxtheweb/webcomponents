/**
 * Copyright 2024 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
// this helps with resizing on learning management systems
// like cantvas and h4p
import "@haxtheweb/es-global-bridge/es-global-bridge.js";
import { store } from "@haxtheweb/haxcms-elements/lib/core/haxcms-site-store.js";
import { autorun } from "mobx";

// security: resolve the known LMS origin to use as postMessage targetOrigin instead of '*' (JS-MSG)
// never returns '*': if the origin can't be resolved confidently, the post is
// dropped (browser requires an exact origin match) rather than sent to any parent
function getLtiTargetOrigin() {
  try {
    const cmsStore =
      globalThis.HAXCMS &&
      globalThis.HAXCMS.instance &&
      globalThis.HAXCMS.instance.store;
    const settings = cmsStore && cmsStore.appSettings;
    if (settings && settings.ltiOrigin && settings.ltiOrigin !== "*") {
      return new URL(settings.ltiOrigin).origin;
    }
    if (globalThis.document && globalThis.document.referrer) {
      return new URL(globalThis.document.referrer).origin;
    }
  } catch {
    // origin resolution is best-effort; fall through to the same-origin default
  }
  // "/" is the postMessage targetOrigin meaning "same origin as this document",
  // a safe fallback that will not deliver cross-origin
  return globalThis.location && globalThis.location.origin
    ? globalThis.location.origin
    : "/";
}

export const LTIResizingMixin = function (SuperClass) {
  return class extends SuperClass {
    // the resizer and the LMS messages start when the theme is on the page,
    // not when it is constructed: a server render (Lit SSR) constructs
    // themes with no parent window to message and no document to load a
    // script into, and the autorun is now stopped when the theme leaves
    // (it was never disposed) (haxtheweb/issues#3431)
    connectedCallback() {
      if (super.connectedCallback) {
        super.connectedCallback();
      }
      // load resizer via es global bridge
      const h5pResizer = new URL(
        "../../../../h5p-element/lib/h5p-resizer.js",
        import.meta.url,
      ).href;
      globalThis.ESGlobalBridge.requestAvailability().load(
        "h5p-resizer",
        h5pResizer,
      );
      if (this.__ltiResizeDisposer) {
        this.__ltiResizeDisposer();
      }
      this.__ltiResizeDisposer = autorun(() => {
        // on content change, meaning it loaded, fire a resize statement
        if (store.activeItemContent || store.appReady) {
          parent.postMessage(
            '{"subject":"lti.scrollToTop"}',
            getLtiTargetOrigin(),
          );
          setTimeout(() => {
            let height = globalThis.document.body.scrollHeight;
            // scroll target is the content container
            if (
              this.HAXCMSThemeSettings.scrollTarget &&
              this.HAXCMSThemeSettings.scrollTarget.scrollHeight
            ) {
              height = this.HAXCMSThemeSettings.scrollTarget.scrollHeight;
            }
            // Resize the window via canvas API so we don't have 2 scroll bars.
            parent.postMessage(
              '{"subject":"lti.frameResize", "height":' + height + " }",
              getLtiTargetOrigin(),
            );
            parent.postMessage(
              '{"subject":"lti.scrollToTop"}',
              getLtiTargetOrigin(),
            );
          }, 100);
          // give content a chance to self resize if loading nested materials
          setTimeout(() => {
            let height = globalThis.document.body.scrollHeight;
            // scroll target is the content container
            if (
              this.HAXCMSThemeSettings.scrollTarget &&
              this.HAXCMSThemeSettings.scrollTarget.scrollHeight
            ) {
              height = this.HAXCMSThemeSettings.scrollTarget.scrollHeight;
            }
            // Resize the window via canvas API so we don't have 2 scroll bars.
            parent.postMessage(
              '{"subject":"lti.frameResize", "height":' + height + " }",
              getLtiTargetOrigin(),
            );
            parent.postMessage(
              '{"subject":"lti.scrollToTop"}',
              getLtiTargetOrigin(),
            );
          }, 1000);
        }
      });
    }
    disconnectedCallback() {
      if (this.__ltiResizeDisposer) {
        this.__ltiResizeDisposer();
        this.__ltiResizeDisposer = null;
      }
      if (super.disconnectedCallback) {
        super.disconnectedCallback();
      }
    }
  };
};
