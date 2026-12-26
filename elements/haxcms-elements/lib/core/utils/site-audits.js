/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
/**
 * Outside tools that can check a site, and the address they are given
 * (haxtheweb/issues#3575). Every tool is a link that works with no key and
 * no backend. `result` names the score a plugin can add to the same card
 * (the insights.check contract of haxtheweb/haxcms-plugins); which plugin
 * gives it is never known here.
 */

/**
 * `scope` is what the tool grades: the page it is given, or the whole host.
 * `link` builds the tool's own address from an http(s) URL object.
 */
export const SITE_AUDITS = [
  {
    id: "pagespeed",
    result: "audit.pagespeed",
    name: "PageSpeed Insights",
    about: "pagespeedAbout",
    icon: "icons:timeline",
    scope: "page",
    link: (url) =>
      `https://pagespeed.web.dev/analysis?url=${encodeURIComponent(url.href)}`,
  },
  {
    id: "ora",
    result: "audit.ora",
    name: "ora",
    about: "oraAbout",
    icon: "hardware:memory",
    scope: "host",
    link: (url) => `https://ora.ai/score/${encodeURIComponent(url.hostname)}`,
  },
  {
    id: "wave",
    name: "WAVE",
    about: "waveAbout",
    icon: "hax:admin-accessibility",
    scope: "page",
    link: (url) =>
      `https://wave.webaim.org/report?url=${encodeURIComponent(url.href)}`,
  },
  {
    id: "rich-results",
    name: "Rich Results Test",
    about: "richResultsAbout",
    icon: "hax:admin-search",
    scope: "page",
    link: (url) =>
      `https://search.google.com/test/rich-results?url=${encodeURIComponent(url.href)}`,
  },
  {
    id: "schema",
    name: "Schema.org validator",
    about: "schemaAbout",
    icon: "hax:admin-metadata",
    scope: "page",
    link: (url) =>
      `https://validator.schema.org/#url=${encodeURIComponent(url.href)}`,
  },
];

/**
 * Hosts that run HAX inside the person's own browser: a site open there has
 * an address nobody else can reach, whatever its name looks like.
 */
const LOCAL_ONLY_HOSTS = ["browser.hax.cloud", "make.hax.cloud"];

/** true for a host name the public web can reach, as far as its name says */
export function isPublicHost(hostname) {
  const host = String(hostname || "").toLowerCase();
  // a name with no dot, an IP address, or a name kept for private use
  if (host.indexOf(".") === -1 || /^[\d.]+$/.test(host) || host[0] === "[") {
    return false;
  }
  return !/\.(localhost|local|internal|test|example|invalid|lan|home\.arpa)$/.test(
    host,
  );
}

function httpURL(value) {
  const text = typeof value === "string" ? value.trim() : "";
  if (text === "") {
    return null;
  }
  try {
    const url = new URL(
      /^[a-z][a-z0-9+.-]*:/i.test(text) ? text : `https://${text}`,
    );
    if (
      (url.protocol !== "http:" && url.protocol !== "https:") ||
      url.username !== "" ||
      url.password !== ""
    ) {
      return null;
    }
    url.search = "";
    url.hash = "";
    return url;
  } catch {
    return null;
  }
}

/**
 * The address outside tools are given: the site's Domain, or where the site
 * is open when that is public.
 * @param {string} domain the Domain setting, with or without https://
 * @param {string} openAt the address the site is open at
 * @returns {{url: URL, guessed: boolean}|null} `guessed` when it is only
 *   where the site is open
 */
export function auditAddress(domain, openAt) {
  const set = httpURL(domain);
  if (set) {
    return isPublicHost(set.hostname) ? { url: set, guessed: false } : null;
  }
  const open = httpURL(openAt);
  return open &&
    isPublicHost(open.hostname) &&
    LOCAL_ONLY_HOSTS.indexOf(open.hostname) === -1
    ? { url: open, guessed: true }
    : null;
}
