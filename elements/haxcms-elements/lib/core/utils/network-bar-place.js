/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
/**
 * The HAX network bar above a site's theme (haxtheweb/issues#3431).
 *
 * A site in the HAX network says so with the site setting
 * metadata.site.settings.networkBar (haxtheweb/issues#3535; older sites,
 * the theme variable `network: "hax"`): see siteWantsNetworkBar in
 * haxcms-site-store.js. A theme that draws the bar itself
 * (hax-marketing-theme, `static get drawsNetworkBar()`) has it in its own
 * markup; for any other theme the platform puts one bar at the top of the
 * page, above the theme. It is the same element from the shared build on
 * every site: it finds which property it is on from the page's address.
 *
 * A static build draws the bar into the page (the server's copy carries
 * data-haxcms-network); the front end then keeps that one. The bar's height
 * is kept on the page as --haxcms-top-offset, the room a page keeps above
 * its own fixed headers and the editor's bar.
 */

/** the bar is 65px tall at every width (64px plus its 1px border) */
export const NETWORK_BAR_HEIGHT = 65;
const MARK = "data-haxcms-network";

/**
 * Whether a site's theme settings ask for the HAX network bar (the older
 * theme variable; the site setting comes first, see siteWantsNetworkBar).
 * @param {Object} themeData site.json metadata.theme
 * @returns {Boolean}
 */
export function wantsNetworkBar(themeData) {
  return !!(
    themeData &&
    themeData.variables &&
    themeData.variables.network === "hax"
  );
}

/**
 * The bar the platform placed (or the server drew) at the top of the page.
 * @param {Document} doc
 * @returns {HTMLElement|null}
 */
export function placedNetworkBar(doc = globalThis.document) {
  return doc && doc.body
    ? doc.body.querySelector(`:scope > hax-network-bar[${MARK}]`)
    : null;
}

/** keep the bar's height on the page as --haxcms-top-offset */
function trackHeight(bar, doc) {
  if (bar.__haxcmsNetworkTracked) {
    return;
  }
  bar.__haxcmsNetworkTracked = true;
  const root = doc.documentElement;
  const size = () => {
    if (!bar.isConnected) {
      return;
    }
    const height = Math.ceil(bar.getBoundingClientRect().height);
    if (height > 0) {
      root.style.setProperty("--haxcms-top-offset", `${height}px`);
    }
  };
  if (globalThis.ResizeObserver) {
    new globalThis.ResizeObserver(size).observe(bar);
  }
  size();
}

/**
 * Put the bar at the top of the page, or keep the one already there, and
 * load its code.
 * @param {Document} doc
 * @param {Function} [load] loads the bar's code (the shared build by default)
 * @returns {HTMLElement|null} the bar
 */
export function placeNetworkBar(doc = globalThis.document, load = null) {
  if (!doc || !doc.body) {
    return null;
  }
  let bar = placedNetworkBar(doc);
  if (!bar) {
    bar = doc.createElement("hax-network-bar");
    bar.setAttribute(MARK, "");
    doc.body.insertBefore(bar, doc.body.firstChild);
  }
  // until its code runs, the bar holds its place (the server's copy has
  // these in its page styles already)
  bar.style.display = "flow-root";
  bar.style.position = "sticky";
  bar.style.top = "0";
  // over a theme's pinned header (--ddd-z-sticky) and its content
  bar.style.zIndex = "1000";
  if (
    !globalThis.customElements ||
    !globalThis.customElements.get(bar.localName)
  ) {
    bar.style.minHeight = `${NETWORK_BAR_HEIGHT}px`;
  }
  Promise.resolve()
    .then(() =>
      load ? load() : import("@haxtheweb/hax-network-bar/hax-network-bar.js"),
    )
    .then(() => {
      // the bar holds its own height now
      bar.style.minHeight = "";
    })
    .catch(() => {});
  trackHeight(bar, doc);
  return bar;
}

/**
 * The bar for a site's theme: placed when the site asks for it and the theme
 * doesn't draw it itself (static drawsNetworkBar), taken away otherwise.
 * Decided once the theme's code is defined.
 * @param {String} themeTag the theme element's tag
 * @param {Boolean|Object} wanted whether the site shows the bar
 *   (siteWantsNetworkBar), or its site.json metadata.theme as before
 * @param {Function} [isCurrent] whether themeTag is still the site's theme
 */
export function networkBarForTheme(themeTag, wanted, isCurrent = null) {
  const registry = globalThis.customElements;
  const shows = typeof wanted === "boolean" ? wanted : wantsNetworkBar(wanted);
  if (!shows || !registry || !themeTag) {
    removeNetworkBar();
    return;
  }
  const decide = (Theme) => {
    // the theme can change before its code arrives
    if (isCurrent && !isCurrent()) {
      return;
    }
    if (Theme && Theme.drawsNetworkBar === true) {
      removeNetworkBar();
    } else {
      placeNetworkBar();
    }
  };
  const defined = registry.get(themeTag);
  if (defined) {
    decide(defined);
  } else {
    registry.whenDefined(themeTag).then(decide);
  }
}

/**
 * Take the platform's bar away (the theme changed to one that draws its own,
 * or to a site that isn't in the network).
 * @param {Document} doc
 */
export function removeNetworkBar(doc = globalThis.document) {
  const bar = placedNetworkBar(doc);
  if (bar) {
    bar.remove();
    doc.documentElement.style.removeProperty("--haxcms-top-offset");
  }
}
