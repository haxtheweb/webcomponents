/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 *
 * Images on the page being edited that need alt text, by the same rules
 * the Dashboard's "Image alt text review" uses (insights-spec.json and
 * altStatus), so the editor and the report agree (haxtheweb/issues#3437).
 * Only images the review marks Fix are listed: alt="" is the author saying
 * the image is decorative, and the editor does not ask about it.
 */

let rulesPromise = null;

/**
 * altStatus and the insights spec, loaded the first time they are needed
 * (the analyzer is large and most edits never need it). Cached.
 * @returns {Promise<{altStatus: Function, spec: Object}>}
 */
export function loadAltRules() {
  if (!rulesPromise) {
    rulesPromise = Promise.all([
      import("../insights/insights-analyzer.js"),
      import("../insights/insights-loader.js"),
    ])
      .then(([analyzer, loader]) =>
        loader.loadInsightsSpec().then((spec) => ({
          altStatus: analyzer.altStatus,
          spec,
        })),
      )
      .catch((e) => {
        rulesPromise = null;
        throw e;
      });
  }
  return rulesPromise;
}

function fileName(src) {
  const clean = String(src || "")
    .split("#")[0]
    .split("?")[0];
  const parts = clean.split("/");
  return parts[parts.length - 1] || "";
}

/**
 * Image blocks under `root` whose alt the review marks Fix: no alt at all,
 * a file name, or a placeholder word.
 * @param {Element} root the page body (hax-body)
 * @param {{altStatus: Function, spec: Object}} rules from loadAltRules
 * @returns {Array<{node: Element, reason: string}>}
 */
export function imagesNeedingAlt(root, rules) {
  if (!root || !rules || !rules.spec || !rules.spec.accessibility) {
    return [];
  }
  const imageTags = rules.spec.accessibility.imageTags || [];
  if (imageTags.length === 0) {
    return [];
  }
  const srcAttr = {};
  imageTags.forEach((t) => {
    srcAttr[t.tag] = t.src;
  });
  const found = [];
  root
    .querySelectorAll(imageTags.map((t) => t.tag).join(","))
    .forEach((node) => {
      const tag = node.tagName.toLowerCase();
      const src =
        node.getAttribute(srcAttr[tag] || "src") ||
        node.getAttribute("src") ||
        "";
      const alt = node.hasAttribute("alt") ? node.getAttribute("alt") : null;
      const status = rules.altStatus(
        alt,
        { inLink: !!node.closest("a[href]"), file: fileName(src) },
        rules.spec,
      );
      if (status && status.status === "fix") {
        found.push({ node, reason: status.reason });
      }
    });
  return found;
}
