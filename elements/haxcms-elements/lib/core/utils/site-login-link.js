/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
// A site's "Log in" link (haxtheweb/issues#2345): when a visitor sees it and
// where it goes on the page. haxcms-login-link draws it, and is only loaded
// when it is shown.
// Invariants:
// - opt in (metadata.site.settings.loginLink): a site that hasn't turned it
//   on never shows it;
// - shown only where signing in can work: this site's backend answered that
//   nobody is signed in, or the page names the sign-in page people use
//   (HAXiam). A static copy has neither, so it never shows one;
// - one link on a page, last in the footer region the theme draws, or at the
//   end of the page's content when the theme draws none.
import { autorun } from "mobx";
import { store } from "../haxcms-site-store.js";

export const LOGIN_LINK_REGION = "footerPrimary";
// how long a theme has to draw its footer before the link joins the content
const FOOTER_WAIT = 1500;

const footers = new Set();
let link = null;
let wanted = false;
let signedOut = false;
let waited = null;
// each page's content replaces the one before it, and the link with it
let pages = null;

/**
 * Whether a site asks for the link (opt in).
 * @param {Object} manifest the site's site.json
 */
export function loginLinkOn(manifest) {
  return manifest?.metadata?.site?.settings?.loginLink === true;
}

/**
 * The sign-in page this page names, ready to come back to `slug`, or "".
 * Security (SEC-REDIRECT): only an http(s) address the server printed. The
 * server checks the way back again.
 * @param {string} slug the page to come back to
 * @param {string} address globalThis.HAXCMSSignIn
 */
export function signInAddress(slug = "", address = globalThis.HAXCMSSignIn) {
  let url = null;
  try {
    url = new URL(String(address || ""));
  } catch {
    return "";
  }
  const back = url.searchParams.get("return");
  if (!/^https?:$/.test(url.protocol) || !back) {
    return "";
  }
  url.searchParams.set(
    "return",
    back + String(slug).split("/").map(encodeURIComponent).join("/"),
  );
  return url.href;
}

function place() {
  if (!wanted) {
    pages?.disconnect();
    pages = null;
    link?.remove();
    return;
  }
  const footer = Array.from(footers).pop();
  if (!footer && !waited) {
    waited = new Promise((resolve) => setTimeout(resolve, FOOTER_WAIT)).then(
      place,
    );
    return;
  }
  // the theme element holds the page's content
  const builder = globalThis.document.querySelector("haxcms-site-builder");
  if (!footer && !builder) {
    return;
  }
  if (footer) {
    pages?.disconnect();
    pages = null;
  } else if (!pages) {
    pages = new MutationObserver(place);
    pages.observe(builder, { childList: true, subtree: true });
  }
  const end = footer || builder.firstElementChild;
  if (!end) {
    return;
  }
  if (!link) {
    link = globalThis.document.createElement("haxcms-login-link");
    import("../../ui-components/site/haxcms-login-link.js");
  }
  link.toggleAttribute("alone", !footer);
  // where it goes may have changed since it was last drawn
  link.requestUpdate?.();
  if (end.lastElementChild !== link) {
    end.appendChild(link);
  }
}

/** A footer region was drawn: the link goes last in it. */
export function footerDrawn(region) {
  if (region.name === LOGIN_LINK_REGION && region.isConnected) {
    footers.add(region);
    if (wanted) {
      place();
    }
  }
}

/** A footer region left the page, as when the theme changes. */
export function footerGone(region) {
  if (footers.delete(region) && wanted) {
    place();
  }
}

function update() {
  const can = signedOut ? !!store.appSettings?.login : signInAddress("") !== "";
  const next = can && !store.isLoggedIn && loginLinkOn(store.manifest);
  if (next !== wanted) {
    wanted = next;
    place();
  }
}

/** Start watching; the site builder does, once. */
let started = false;
export function watchLoginLink() {
  if (started) {
    return;
  }
  started = true;
  // the site's backend answered: there is one, and nobody is signed in
  globalThis.addEventListener("haxcms-not-logged-in", () => {
    signedOut = true;
    update();
  });
  autorun(() => {
    // read both before deciding, so a change to either runs this again
    const state = [store.isLoggedIn, loginLinkOn(store.manifest)];
    Promise.resolve(state).then(update);
  });
}
