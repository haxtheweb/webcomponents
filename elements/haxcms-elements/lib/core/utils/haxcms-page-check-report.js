/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 *
 * Page check results for the workbench (haxtheweb/issues#3455).
 *
 * Page check runs in the browser (haxcms-page-audit.js); the backend stores
 * what it found through POST x/api/v1/site/page-check (operation
 * @site/reportSitePageCheck) and listSites shows it on the dashboard.
 * The editor reports a page after it saves; a site Insights scan reports
 * every page it scanned. Viewing a page reports nothing, so reading never
 * writes. Where the backend has no such operation (a published or static
 * copy, an older backend) nothing is sent.
 */
import { MicroFrontendRegistry } from "@haxtheweb/micro-frontend-registry/micro-frontend-registry.js";
import { waitForHAXCMSSiteApiRegistryReady } from "./haxcms-site-api-registry.js";
import { auditPage, loadAuditRules } from "./haxcms-page-audit.js";

export const PAGE_CHECK_OPERATION = "@site/reportSitePageCheck";
/** pages per request */
export const PAGE_CHECK_BATCH = 200;

/**
 * Findings to fix and to review in one auditPage() result
 * @param {{findings: Array}} result
 * @returns {{fix: number, check: number}}
 */
export function pageCheckCounts(result) {
  const findings =
    result && Array.isArray(result.findings) ? result.findings : [];
  return {
    fix: findings.filter((f) => f && f.status === "fix").length,
    check: findings.filter((f) => f && f.status === "check").length,
  };
}

/**
 * Send page check counts to the site's backend.
 * @param {Object} pages { <itemId>: { fix, check } }
 * @param {"save"|"insights"} source what ran the check
 * @returns {Promise<boolean>} true when every batch was stored
 */
// the last report sent: the same counts for the same pages within a few
// seconds are not sent again (opening a report could post the same scan
// twice: haxtheweb/issues#3542 G6)
const REPEAT_WINDOW_MS = 5000;
let lastReport = { key: "", at: 0, promise: null };

export async function reportPageCheck(pages, source = "save") {
  const ids = Object.keys(pages || {});
  if (ids.length === 0) {
    return false;
  }
  const key = `${source}|${JSON.stringify(
    ids.sort().map((id) => [id, pages[id]]),
  )}`;
  const now = Date.now();
  if (
    lastReport.promise &&
    lastReport.key === key &&
    now - lastReport.at < REPEAT_WINDOW_MS
  ) {
    return lastReport.promise;
  }
  const promise = sendPageCheck(pages, ids, source);
  lastReport = { key, at: now, promise };
  return promise;
}

async function sendPageCheck(pages, ids, source) {
  try {
    await waitForHAXCMSSiteApiRegistryReady();
  } catch {
    return false;
  }
  if (
    !MicroFrontendRegistry ||
    typeof MicroFrontendRegistry.has !== "function" ||
    !MicroFrontendRegistry.has(PAGE_CHECK_OPERATION)
  ) {
    return false;
  }
  let stored = true;
  for (let i = 0; i < ids.length; i += PAGE_CHECK_BATCH) {
    const batch = {};
    ids.slice(i, i + PAGE_CHECK_BATCH).forEach((id) => {
      batch[id] = pages[id];
    });
    try {
      const response = await MicroFrontendRegistry.call(
        PAGE_CHECK_OPERATION,
        { source: source, pages: batch },
        null,
        null,
      );
      const status =
        response && typeof response.status === "number" ? response.status : 0;
      if (status !== 200 && status !== 0) {
        stored = false;
      }
    } catch {
      // status is a convenience for the dashboard: a failed report never
      // gets in the author's way
      stored = false;
    }
  }
  return stored;
}

/**
 * Page check counts for saved page HTML, per page: { <itemId>: { fix, check } }
 * @param {Array<{id: string, html: string}>} entries
 * @returns {Promise<Object|null>} null when page check can't run here
 */
export async function pageCheckFromHtml(entries) {
  if (typeof globalThis.DOMParser !== "function" || !Array.isArray(entries)) {
    return null;
  }
  let rules = null;
  try {
    rules = await loadAuditRules();
  } catch {
    return null;
  }
  // DOMParser builds an inert document: nothing in it runs or loads
  const parser = new globalThis.DOMParser();
  const pages = {};
  entries.forEach((entry) => {
    if (!entry || !entry.id) {
      return;
    }
    const doc = parser.parseFromString(String(entry.html || ""), "text/html");
    pages[String(entry.id)] = pageCheckCounts(auditPage(doc.body, rules));
  });
  return pages;
}

/**
 * The totals a site card shows for these page check counts
 * @param {Object} pages { <itemId>: { fix, check } }
 * @returns {{pages: number, fix: number, check: number}}
 */
export function pageCheckTotals(pages) {
  const ids = Object.keys(pages || {});
  return ids.reduce(
    (sum, id) => {
      sum.fix += (pages[id] && pages[id].fix) || 0;
      sum.check += (pages[id] && pages[id].check) || 0;
      return sum;
    },
    { pages: ids.length, fix: 0, check: 0 },
  );
}

/**
 * Run page check over saved page HTML and report it.
 * @param {Array<{id: string, html: string}>} entries
 * @param {"save"|"insights"} source
 * @returns {Promise<boolean>}
 */
export async function reportPageCheckFromHtml(entries, source = "save") {
  const pages = await pageCheckFromHtml(entries);
  if (!pages) {
    return false;
  }
  return reportPageCheck(pages, source);
}
