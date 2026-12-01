/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 *
 * Page check: what the Dashboard's accessibility and media reports would
 * say about the page in front of the author, worked out from the page
 * itself (the editor's body while editing, the saved HTML while viewing).
 * Same rules and spec as the reports (insights-spec.json, altStatus,
 * titleStatus), so the top bar chip and the Dashboard agree.
 *
 * Every finding points at an element by tag and position (the nth <tag> in
 * the page), which stays true between the saved HTML and the editor, so a
 * finding found while viewing can be opened once edit mode is on.
 */

let rulesPromise = null;

/**
 * altStatus, titleStatus and the insights spec, loaded the first time they
 * are needed (the analyzer is large and most visits never need it). Cached.
 * @returns {Promise<{altStatus: Function, titleStatus: Function, spec: Object}>}
 */
export function loadAuditRules() {
  if (!rulesPromise) {
    rulesPromise = Promise.all([
      import("../insights/insights-analyzer.js"),
      import("../insights/insights-loader.js"),
    ])
      .then(([analyzer, loader]) =>
        loader.loadInsightsSpec().then((spec) => ({
          altStatus: analyzer.altStatus,
          titleStatus: analyzer.titleStatus,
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

const squash = (text) =>
  String(text || "")
    .replace(/\s+/g, " ")
    .trim();

const hostOf = (url) => {
  const m = /^(?:[a-z][a-z0-9+.-]*:)?\/\/([^/?#:]+)/i.exec(
    String(url || "").trim(),
  );
  return m ? m[1].toLowerCase() : "";
};

const fileName = (src) => {
  const parts = String(src || "")
    .split("#")[0]
    .split("?")[0]
    .split("/");
  return parts[parts.length - 1] || "";
};

const getIn = (obj, path) =>
  path.reduce((o, k) => (o && typeof o === "object" ? o[k] : undefined), obj);

/**
 * The alt verdict for an image element, as the Dashboard's Image alt text
 * review gives it: { status: "fix" | "check" | "ok", reason, text }.
 * `alt` overrides the element's current alt (a value being typed).
 */
export function imageAltVerdict(node, rules, alt) {
  const tags = getIn(rules, ["spec", "accessibility", "imageTags"]) || [];
  const tag = node && node.tagName ? node.tagName.toLowerCase() : "";
  const entry = tags.find((t) => t.tag === tag);
  if (!entry) {
    return null;
  }
  const src = node.getAttribute(entry.src) || node.getAttribute("src") || "";
  let value = alt;
  if (value === undefined) {
    value = node.hasAttribute("alt") ? node.getAttribute("alt") : null;
  }
  return rules.altStatus(
    value,
    {
      inLink: !!node.closest("a[href]"),
      file: fileName(src),
      decorative: node.hasAttribute(decorativeAttribute(rules)),
    },
    rules.spec,
  );
}

/**
 * The attribute that marks an image decorative (alt left empty on
 * purpose, and someone said so): data-decorative-image
 */
export function decorativeAttribute(rules) {
  return (
    getIn(rules, ["spec", "accessibility", "alt", "decorativeAttribute"]) ||
    "data-decorative-image"
  );
}

/**
 * The media title field for an element, from spec.media.titleFields
 * ({ tag, attribute }), or null when the element has none.
 */
export function mediaTitleField(node, rules) {
  const fields = getIn(rules, ["spec", "media", "titleFields"]) || [];
  const tag = node && node.tagName ? node.tagName.toLowerCase() : "";
  return fields.find((f) => f.tag === tag) || null;
}

/**
 * Check one page. `root` is an element or document holding the page body.
 * @returns {{ status: "fix"|"check"|"ok", findings: Array<Object> }}
 *   findings: { kind, status, tag, index, data } in page order
 */
export function auditPage(root, rules) {
  const findings = [];
  if (!root || !rules || !rules.spec) {
    return { status: "ok", findings };
  }
  const spec = rules.spec;
  const allNodes = Array.from(root.querySelectorAll("*"));
  const positions = new Map();
  const at = (node) => {
    const tag = node.tagName.toLowerCase();
    if (!positions.has(tag)) {
      positions.set(tag, Array.from(root.querySelectorAll(tag)));
    }
    return positions.get(tag).indexOf(node);
  };
  const add = (kind, status, node, data) => {
    findings.push({
      kind,
      status,
      tag: node.tagName.toLowerCase(),
      index: at(node),
      data: data || {},
      // page order, for sorting
      order: allNodes.indexOf(node),
    });
  };
  const imageTags = getIn(spec, ["accessibility", "imageTags"]) || [];
  const isImage = new Set(imageTags.map((t) => t.tag));
  const videoTags = new Set(getIn(spec, ["media", "videoTags"]) || []);
  const ytHosts = new Set(getIn(spec, ["media", "youtubeHosts"]) || []);
  const trackKinds = new Set(
    getIn(spec, ["media", "captionTrackKinds"]) || ["captions", "subtitles"],
  );

  // headings: the theme draws the page title as the h1, so the body starts
  // at h2 and never skips a level (same rule as the Dashboard)
  let prev = 1;
  allNodes.forEach((node) => {
    const tag = node.tagName.toLowerCase();
    if (/^h[1-6]$/.test(tag)) {
      const level = Number(tag.charAt(1));
      if (level === 1) {
        add("headingH1", "fix", node, { text: squash(node.textContent) });
      } else if (level > prev + 1) {
        add("headingSkip", "fix", node, {
          from: "h" + prev,
          to: "h" + level,
          text: squash(node.textContent),
        });
      }
      prev = level;
    }
    if (isImage.has(tag)) {
      const verdict = imageAltVerdict(node, rules);
      if (verdict && verdict.status !== "ok") {
        add("alt", verdict.status, node, {
          reason: verdict.reason,
          text: verdict.text,
        });
      }
    }
    const titleField = mediaTitleField(node, rules);
    if (titleField) {
      const value = node.getAttribute(titleField.attribute);
      const st = rules.titleStatus(value, spec);
      if (st === "missing") {
        add("mediaTitleMissing", "fix", node, {});
      } else if (st === "generic") {
        add("mediaTitleGeneric", "check", node, { title: squash(value) });
      }
    }
    if (videoTags.has(tag)) {
      let source = node.getAttribute("source") || node.getAttribute("src");
      if (!source) {
        const s = node.querySelector("source[src]");
        source = s ? s.getAttribute("src") : "";
      }
      let hasTrack = squash(node.getAttribute("track")) !== "";
      if (!hasTrack) {
        hasTrack = Array.from(node.querySelectorAll("track")).some((t) =>
          trackKinds.has(
            squash(t.getAttribute("kind")).toLowerCase() || "subtitles",
          ),
        );
      }
      if (!hasTrack) {
        // YouTube may caption it there; only a lookup could tell
        const youtube = ytHosts.has(hostOf(source));
        add(
          youtube ? "captionsYoutube" : "captions",
          youtube ? "check" : "fix",
          node,
        );
      }
    }
    if (tag === "table" && !node.querySelector("th")) {
      add("tableHeaders", "fix", node);
    }
    if (tag === "a" && node.hasAttribute("href")) {
      const img = imageTags.length
        ? node.querySelector(imageTags.map((t) => t.tag).join(","))
        : null;
      const name =
        squash(node.getAttribute("aria-label")) ||
        squash(node.textContent) ||
        (img ? squash(img.getAttribute("alt")) : "") ||
        squash(node.getAttribute("title")) ||
        squash(node.getAttribute("aria-labelledby"));
      if (!name) {
        add("linkName", "fix", node, { href: node.getAttribute("href") });
      }
    }
  });
  findings.sort((a, b) => a.order - b.order);
  const status = findings.some((f) => f.status === "fix")
    ? "fix"
    : findings.some((f) => f.status === "check")
      ? "check"
      : "ok";
  return { status, findings };
}

/**
 * The element a finding points at under `root` (the nth <tag>), or null
 */
export function findingNode(root, finding) {
  if (!root || !finding) {
    return null;
  }
  const list = root.querySelectorAll(finding.tag);
  return list[finding.index] || null;
}
