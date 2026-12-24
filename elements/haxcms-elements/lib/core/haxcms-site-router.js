/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { HaxRouter } from "./hax-router.js";
import { autorun } from "mobx";
import { store } from "./haxcms-site-store.js";
/**
 * `haxcms-site-router`
 * `front-end router for haxcms`
 */
class HAXCMSSiteRouter extends HTMLElement {
  get baseURI() {
    return this.getAttribute("base-uri");
  }
  set baseURI($value) {
    this.setAttribute("base-uri", $value);
  }
  /**
   * Store the tag name to make it easier to obtain directly.
   */
  static get tag() {
    return "haxcms-site-router";
  }
  /**
   * ready life cycle
   */
  constructor() {
    super();
    this.windowControllers = new AbortController();
    globalThis.HAXCMS.requestAvailability().storePieces.siteRouter = this;
    // create router
    let options = {};
    if (this.baseURI) {
      options.baseUrl = this.baseURI;
    }
    this.router = new HaxRouter(this, options);
    /**
     * Subscribe to changes in the manifest
     */
    this.__disposer = this.__disposer ? this.__disposer : [];
    this.__disposer.push(
      autorun((_reaction) => {
        this._updateRouter(store.routerManifest);
      }),
    );

    globalThis.addEventListener(
      "hax-router-location-changed",
      this._routerLocationChanged.bind(this),
      { signal: this.windowControllers.signal },
    );
    globalThis.addEventListener(
      "haxcms-site-router-add",
      this.addRoutesEvent.bind(this),
      { signal: this.windowControllers.signal },
    );
  }
  /**
   * Detached life cycle
   */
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
    this.windowControllers.abort();
  }
  addRoutesEvent(e) {
    this.addRoutes(e.detail);
  }
  addRoutes(pathAry) {
    this.router.addRoutes(pathAry);
  }
  _locationHasAdminQuery(location) {
    if (
      !location ||
      typeof location.search !== "string" ||
      location.search === ""
    ) {
      return false;
    }
    const search = location.search.startsWith("?")
      ? location.search.substring(1)
      : location.search;
    if (!search) {
      return false;
    }
    const params = new URLSearchParams(search);
    return params.has("admin");
  }

  /**
   * Update the router based on a manifest.
   * This should not be called directly. Use the store to change store.routerManifest
   *
   * @param {object} routerManifest
   */
  _updateRouter(routerManifest) {
    if (!routerManifest || typeof routerManifest.items === "undefined") return;
    const routerItems = routerManifest.items.map((i) => {
      return {
        path: i.slug,
        name: i.id,
        component: `fake-${i.id}-e`,
      };
    });
    this.router.setRoutes([
      ...routerItems,
      { path: "/", component: "fake-home-e", name: "home" },
      { path: "/(.*)", component: "fake-404-e", name: "404" },
    ]);
  }
  // validate that a route exists
  lookupRoute(routeName = null) {
    if (
      routeName &&
      store.routerManifest &&
      store.routerManifest.items &&
      store.routerManifest.items.filter((i) => i.slug === routeName).length > 0
    ) {
      return store.routerManifest.items.filter((i) => i.slug === routeName);
    }
    return false;
  }
  /**
   * React to page changes in the router and convert it
   * to a change in the mobx store.
   * @param {event} e
   */
  _routerLocationChanged(e) {
    // new routes after a save make the same address resolve again
    const where = `${e.detail.location.pathname || ""}${
      e.detail.location.search || ""
    }`;
    const samePlace = this.__lastWhere === where;
    this.__lastWhere = where;
    // someone editing went nowhere: what they have open stays open (the
    // "Discard unsaved changes?" question closed by itself, and editing
    // went on as if it had been answered)
    const stillEditing = samePlace && store.editMode === true;
    // no modal / toast should be open when we go to switch routes
    // except when URL-managed admin panels are being switched
    const hasAdminQuery = this._locationHasAdminQuery(e.detail.location);
    if (!hasAdminQuery && !stillEditing) {
      globalThis.dispatchEvent(
        new CustomEvent("simple-modal-hide", {
          bubbles: true,
          cancelable: true,
          detail: {},
        }),
      );
    }
    // a toast belongs to the page it was shown on: hide it when the address
    // changes, not when the same address resolves again, or a save's own
    // "saved" toast is hidden
    if (!samePlace) {
      globalThis.dispatchEvent(
        new CustomEvent("haxcms-toast-hide", {
          bubbles: true,
          cancelable: true,
          detail: {},
        }),
      );
    }
    if (!stillEditing) {
      globalThis.dispatchEvent(
        new CustomEvent("super-daemon-close", {
          bubbles: true,
          cancelable: true,
          detail: {},
        }),
      );
    }
    // need to store this separate from location bc it's possible to hit routes that are in the system
    // while location is assuming routes within the system itself
    store.currentRouterLocation = e.detail.location;
    // ignore 404s for files and assets as we actually might be reequesting those in page
    if (
      e.detail.location.route.name === "404" &&
      (e.detail.location.params[0].startsWith("files/") ||
        e.detail.location.params[0].startsWith("assets/"))
    ) {
      // go to the file, if it's a miss that's not our app's concern
      globalThis.location = e.detail.location.pathname;
    }
    // PWAs on static domains need to be able to handle 404s which redirect to ?p=/slug bc of our handles
    // this is ONLY used for initial page hit at these locations
    else if (
      e.detail.location.route.name === "home" &&
      e.detail.location.search.startsWith("?p=/") &&
      this.lookupRoute(
        e.detail.location.search.replace("?p=/", "").split("&")[0],
      )
    ) {
      let item = this.lookupRoute(
        e.detail.location.search.replace("?p=/", "").split("&")[0],
      )[0];
      // set active ID from the item we found here but
      // location match must match below or this will get undone
      store.activeId = item.id;
      globalThis.history.replaceState(
        {},
        null,
        e.detail.location.search.replace("?p=/", "").split("&")[0],
      );
      e.detail.location.search = e.detail.location.search
        .replace("?p=/", "")
        .split("&")[0];
      // ensure route gets the name of the 'search' param.
      // this ensures we get the correct item on initial paint
      // search param is an artifact that this happened
      e.detail.location.route.name = item.id;
      e.detail.location.route.path = e.detail.location.search;
      e.detail.location.route.component = `fake-${item.id}-e`;
      store.location = e.detail.location;
    }
    // a ?p=/slug that matches no page is a miss on the static host: show the
    // 404 view at that address instead of falling through to the home page.
    // Internal x/ routes arrive here too and resolve the same way a direct
    // hit on them does: through the 404 route's params.
    else if (
      e.detail.location.route.name === "home" &&
      e.detail.location.search.startsWith("?p=/") &&
      e.detail.location.search.replace("?p=/", "").split("&")[0] !== ""
    ) {
      const missed = e.detail.location.search.replace("?p=/", "").split("&")[0];
      globalThis.history.replaceState({}, null, missed);
      e.detail.location.search = "";
      // a new route object: the one on the event is the router's own home route
      e.detail.location.route = {
        path: "/(.*)",
        name: "404",
        component: "fake-404-e",
      };
      e.detail.location.params = Object.assign({}, e.detail.location.params, {
        0: missed,
      });
      store.location = e.detail.location;
    } else {
      store.location = e.detail.location;
    }
  }
}

globalThis.customElements.define(HAXCMSSiteRouter.tag, HAXCMSSiteRouter);
export { HAXCMSSiteRouter };
