/**
 * Copyright 2021 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { store } from "@haxtheweb/haxcms-elements/lib/core/haxcms-site-store.js";
import { HAXCMSI18NMixin } from "./HAXCMSI18NMixin.js";
import { autorun, toJS } from "mobx";
import {
  localStorageGet,
  localStorageSet,
} from "@haxtheweb/utils/lib/storage.js";
import { safeNavigateHref } from "@haxtheweb/utils/lib/sanitize.js";
import { keepSharedStrings } from "./HAXCMSSharedStrings.js";

const HAXCMSRememberRoute = function (SuperClass) {
  return class extends HAXCMSI18NMixin(SuperClass) {
    constructor() {
      super();
      const resumeMessage = "Resume where you left off last session?";
      this.__evaluateRoute = false;
      this.__disposer = this.__disposer ? this.__disposer : [];
      this.t.resumeMessage = resumeMessage;
      this.t.resume = "Resume";
      keepSharedStrings(this);
      this.__disposer.push(
        autorun((_reaction) => {
          const _mobx_val_0 = toJS(
            store && store.location && store.location.pathname
              ? store.location.pathname
              : null,
          );
          Promise.resolve().then(() => {
            if (_mobx_val_0 && this.__evaluateRoute) {
              const siteName =
                store.manifest &&
                store.manifest.metadata &&
                store.manifest.metadata.site
                  ? store.manifest.metadata.site.name
                  : null;
              if (siteName) {
                localStorageSet(`HAXCMSlastRoute-${siteName}`, _mobx_val_0);
              }
            }
          });
        }),
      );
    }
    firstUpdated(changedProperties) {
      if (super.firstUpdated) {
        super.firstUpdated(changedProperties);
      }
      setTimeout(() => {
        const siteName =
          store.manifest &&
          store.manifest.metadata &&
          store.manifest.metadata.site
            ? store.manifest.metadata.site.name
            : null;
        // "last session" means the last time this site was open, not the
        // page before this one: offer it once per browser session (a tab
        // keeps sessionStorage across reloads and page loads)
        const askedKey = `HAXCMSlastRouteAsked-${siteName}`;
        let asked = false;
        try {
          asked = globalThis.sessionStorage.getItem(askedKey) === "1";
          globalThis.sessionStorage.setItem(askedKey, "1");
        } catch {
          asked = false;
        }
        if (
          !asked &&
          siteName &&
          store &&
          store.location &&
          store.location.pathname &&
          localStorageGet(`HAXCMSlastRoute-${siteName}`) &&
          localStorageGet(`HAXCMSlastRoute-${siteName}`) !=
            toJS(store.location.pathname)
        ) {
          let btn = globalThis.document.createElement("a");
          // security (JS-STORAGE, JS-URL): validate scheme before wiring
          // a persisted value into href (blocks javascript:/data: URL payloads)
          btn.setAttribute(
            "href",
            safeNavigateHref(localStorageGet(`HAXCMSlastRoute-${siteName}`)),
          );
          btn.addEventListener("click", this.resumeLastRoute.bind(this));
          // a plain link: the toast styles slotted links and buttons as HAX
          // UI buttons, so no inline styles and no nested <button> (also
          // invalid interactive content inside an <a>)
          btn.textContent = this.t.resume;
          const urlParams = new URLSearchParams(globalThis.location.search);
          const format = urlParams.get("format");
          // ensure we don't show this if we have an alternate format request
          if (!format) {
            store.toast(
              this.t.resumeMessage,
              5000,
              {},
              "capsule",
              null,
              null,
              btn,
            );
          }
        }
        this.__evaluateRoute = true;
      }, 500);
    }
    disconnectedCallback() {
      for (let i in this.__disposer) {
        const disposer = this.__disposer[i];
        if (typeof disposer === "function") {
          disposer();
        } else if (disposer && typeof disposer.dispose === "function") {
          disposer.dispose();
        }
      }
      this.__disposer = [];
      if (super.disconnectedCallback) {
        super.disconnectedCallback();
      }
    }
    /**
     * Respond to confirmation of wanting to resume the previous route
     */
    resumeLastRoute(e) {
      // go there through the site's router (the link lives in the toast's
      // shadow DOM, where the router does not see its click)
      const target = e && e.currentTarget ? e.currentTarget : null;
      const href = target ? target.getAttribute("href") : null;
      if (href) {
        e.preventDefault();
        globalThis.history.pushState({}, null, href);
        globalThis.dispatchEvent(new PopStateEvent("popstate"));
      }
      globalThis.dispatchEvent(
        new CustomEvent("haxcms-toast-hide", {
          bubbles: true,
          composed: true,
          cancelable: false,
          detail: false,
        }),
      );
    }
  };
};

export { HAXCMSRememberRoute };
