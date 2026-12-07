/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
// Preloading on intent for HAX documents (haxtheweb/issues#3468).
//
// A link is wanted when a pointer rests on it for 80ms, when it gets keyboard
// focus, or when it is pressed. Callers decide what wanting it means:
// haxcms-site-builder warms the page body for a link to its own site and
// prefetches a link to another site; app-hax prerenders a site from its card.
//
// Prerender and prefetch use speculation rules where the browser has them
// (Chrome, Edge) and <link rel="prefetch"> otherwise (Firefox). Safari has
// neither by default and simply loads the page on click. Nothing is
// speculated when the visitor asked to save data.
//
// The view transitions these navigations play are not here: they live in the
// inline script both HAXcms backends write into every site and dashboard
// shell, because pagereveal fires before any module runs.

const HOVER_DELAY = 80;

/**
 * The root path of the HAXcms site an address belongs to
 * (<anything>/sites/<name>/ or /_sites/<name>/, as both backends serve
 * them), or null when it is not inside a site.
 * The shells' transition script uses the same rule.
 */
export function siteRootOf(href) {
  try {
    const m = new URL(href, globalThis.document.baseURI).pathname.match(
      /^(.*\/_?sites\/[^/]+\/)/,
    );
    return m ? m[1] : null;
  } catch {
    return null;
  }
}

function savingData() {
  // eslint-disable-next-line baseline-js/use-baseline -- Save-Data is a hint only Chromium exposes; checked for, and absent means preload as usual
  const c = globalThis.navigator && globalThis.navigator.connection;
  return !!(c && c.saveData);
}

const started = new Set();
/**
 * Ask the browser to get a same-origin document ready before it is opened.
 * how: "prerender" (falls back to prefetch where prerender is unavailable or
 * declined) or "prefetch". Each address is asked for once per page.
 * Returns true when a request was made.
 */
export function speculate(href, how = "prefetch") {
  const doc = globalThis.document;
  if (!doc || !doc.head || savingData()) {
    return false;
  }
  let url;
  try {
    url = new URL(href, doc.baseURI);
  } catch {
    return false;
  }
  url.hash = "";
  if (
    url.origin !== globalThis.location.origin ||
    started.has(url.href) ||
    url.href === new URL(globalThis.location.href).href.split("#")[0]
  ) {
    return false;
  }
  started.add(url.href);
  const rulesSupported =
    globalThis.HTMLScriptElement &&
    typeof globalThis.HTMLScriptElement.supports === "function" &&
    globalThis.HTMLScriptElement.supports("speculationrules");
  if (rulesSupported) {
    const rules = { prefetch: [{ urls: [url.href], eagerness: "immediate" }] };
    if (how === "prerender") {
      rules.prerender = [{ urls: [url.href], eagerness: "immediate" }];
    }
    const script = doc.createElement("script");
    script.type = "speculationrules";
    script.textContent = JSON.stringify(rules);
    // Security (CSP nonce): inline scripts only run with the response's nonce,
    // which the backend exposes as <meta name="csp-nonce">
    const nonceMeta = doc.querySelector('meta[name="csp-nonce"]');
    if (nonceMeta && nonceMeta.content) {
      script.nonce = nonceMeta.content;
    }
    doc.head.appendChild(script);
  } else {
    const link = doc.createElement("link");
    link.rel = "prefetch";
    link.href = url.href;
    doc.head.appendChild(link);
  }
  return true;
}

/**
 * The link an event happened on, looking through shadow roots. Links that
 * download, open elsewhere, or point at another origin are not navigations
 * this page can speed up.
 */
export function linkFromEvent(e) {
  const path =
    e && typeof e.composedPath === "function" ? e.composedPath() : [];
  for (const node of path) {
    if (node && node.tagName === "A" && node.href) {
      if (
        node.hasAttribute("download") ||
        (node.target && node.target !== "_self")
      ) {
        return null;
      }
      try {
        if (new URL(node.href).origin !== globalThis.location.origin) {
          return null;
        }
      } catch {
        return null;
      }
      return node;
    }
  }
  return null;
}

const handlers = new Set();
let listening = false;
let hoverTimer = null;
function wanted(link) {
  handlers.forEach((handler) => {
    try {
      handler(link);
    } catch (e) {
      console.warn(e);
    }
  });
}
function listen() {
  const doc = globalThis.document;
  if (listening || !doc) {
    return;
  }
  listening = true;
  doc.addEventListener(
    "pointerover",
    (e) => {
      const link = linkFromEvent(e);
      clearTimeout(hoverTimer);
      if (link && e.pointerType !== "touch") {
        hoverTimer = setTimeout(() => wanted(link), HOVER_DELAY);
      }
    },
    { passive: true },
  );
  doc.addEventListener("pointerout", () => clearTimeout(hoverTimer), {
    passive: true,
  });
  doc.addEventListener("focusin", (e) => {
    const link = linkFromEvent(e);
    if (link) {
      wanted(link);
    }
  });
  doc.addEventListener(
    "pointerdown",
    (e) => {
      const link = linkFromEvent(e);
      if (link) {
        wanted(link);
      }
    },
    { passive: true },
  );
}

/**
 * Call handler(link) each time a same-origin link is wanted. The document
 * listeners are added once, on first use. Returns a function that removes
 * this handler.
 */
export function onNavigationIntent(handler) {
  listen();
  handlers.add(handler);
  return () => handlers.delete(handler);
}

/**
 * A link that asks for preloading itself: data-hax-preload="prerender" or
 * "prefetch". Returns the value, or "" when the link does not ask.
 */
export function requestedPreload(link) {
  const how = link && link.getAttribute("data-hax-preload");
  return how === "prerender" || how === "prefetch" ? how : "";
}
