/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
/**
 * Old page addresses that still work (haxtheweb/issues#3580), as the front
 * end needs them: what an address may be, whether a site records moves, and
 * where an old address leads.
 *
 * A site's _config folder is never served by a live HAXcms server, so the
 * list itself can't be read here. The address is asked for instead: a live
 * server and hosts with redirect rules answer with a redirect, and a static
 * host with the small page site:build-static puts there.
 */

const NOT_IN_A_PATH = /[\\?#<>"\p{Cc}]/u;
const HTTP_URL =
  /^https?:\/\/[A-Za-z0-9.-]+(?::[0-9]{1,5})?(?:[/?#][^\s"<>\\]*)?$/i;

/**
 * An address on this site as redirects keep it, or null when a page could
 * not have it. The same rule as normalizePath in the HAXcms backends.
 * @param {string} value
 * @returns {string|null}
 */
export function redirectPath(value) {
  if (typeof value !== "string" || NOT_IN_A_PATH.test(value)) {
    return null;
  }
  const path = value.replace(/^\//, "").replace(/\/$/, "");
  const parts = path.split("/");
  if (
    path === "" ||
    path.length > 512 ||
    parts[0] === "files" ||
    /^[._]/.test(parts[0]) ||
    parts.some((s) => s === "" || s === "." || s === ".." || s === "x")
  ) {
    return null;
  }
  return path;
}

/** Whether a redirect may lead to this address: http or https, plain host. */
export function isRedirectUrl(value) {
  return typeof value === "string" && HTTP_URL.test(value);
}

/** Whether this site keeps the old address of a page that moves. */
export function keepsOldAddresses(manifest) {
  const settings = manifest?.metadata?.site?.settings ?? {};
  const on = (value) => value === true || value === "true";
  return !on(settings.private) && String(settings.recordRedirects) !== "false";
}

/** The address in the page a static host has at an old address, or "". */
function addressInPage(text, base) {
  const doc = new DOMParser().parseFromString(text, "text/html");
  const link = doc.querySelector("main h1 a[href]");
  if (!link || !doc.querySelector('meta[http-equiv="refresh"]')) {
    return "";
  }
  try {
    return new URL(link.getAttribute("href"), base).href;
  } catch {
    return "";
  }
}

/**
 * Where an old address leads, asked of the host once.
 * @param {string} address the whole address
 * @param {number} wait give up after this many milliseconds
 * @returns {Promise<string>} the new address; the same address when it leads
 *   to another website the browser has to follow itself; "" when it leads
 *   nowhere
 */
export async function askOldAddress(address, wait = 4000) {
  const ask = (redirect) =>
    globalThis.fetch(address, {
      redirect,
      headers: { Accept: "text/html" },
      signal: AbortSignal.timeout(wait),
    });
  try {
    const response = await ask("follow");
    if (!response.ok) {
      return "";
    }
    // Safari follows a redirect a service worker answers with (HAX in the
    // browser) but leaves redirected false; the address still says so
    const { redirected, url } = response;
    if (redirected || (url && url !== address.split("#")[0])) {
      return url;
    }
    return addressInPage(await response.text(), address);
  } catch {
    // another website that doesn't let this page read it, or no answer
    try {
      return (await ask("manual")).type === "opaqueredirect" ? address : "";
    } catch {
      return "";
    }
  }
}
