/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 *
 * What Reports keeps for a site (haxtheweb/issues#3574): the settings people
 * changed and the totals of past scans.
 *
 * Stored by the site's own backend (x/api/v1/site/insights), private and
 * outside the site folder. A published copy, or a site opened with no HAXcms
 * behind it, has none: every function here then answers null or false and
 * Reports works from its defaults.
 *
 * Read once and shared for the page's life, so the screens (each its own
 * element) agree.
 */
import { MicroFrontendRegistry } from "@haxtheweb/micro-frontend-registry/micro-frontend-registry.js";
import { waitForHAXCMSSiteApiRegistryReady } from "../utils/haxcms-site-api-registry.js";
import { haxcmsApiMessage } from "../utils/HAXCMSApiMessages.js";

export const INSIGHTS_READ_OPERATION = "@site/getSiteInsights";
export const INSIGHTS_SETTINGS_OPERATION = "@site/updateSiteInsights";
export const INSIGHTS_SCAN_OPERATION = "@site/addSiteInsightsScan";

const DAY = 86400;

let record = null;
let reading = null;
const listeners = new Set();

function keep(next) {
  record = next;
  listeners.forEach((fn) => {
    try {
      fn(record);
    } catch {
      // a listener's failure is its own
    }
  });
}

async function hasOperation(name) {
  try {
    await waitForHAXCMSSiteApiRegistryReady();
  } catch {
    return false;
  }
  return !!(
    MicroFrontendRegistry &&
    typeof MicroFrontendRegistry.has === "function" &&
    MicroFrontendRegistry.has(name)
  );
}

/** Call an operation: { ok, message }, keeping the record it answers with. */
async function call(name, params) {
  if (!(await hasOperation(name))) {
    return { ok: false, message: "" };
  }
  let response = null;
  try {
    response = await MicroFrontendRegistry.call(name, params, null, null);
  } catch {
    return { ok: false, message: "" };
  }
  const status =
    response && typeof response.status === "number" ? response.status : 0;
  const data = response && response.data;
  if (
    (status === 200 || status === 0) &&
    data &&
    typeof data === "object" &&
    Array.isArray(data.scans)
  ) {
    keep({
      settings:
        data.settings && typeof data.settings === "object" ? data.settings : {},
      scans: data.scans,
    });
    return { ok: true, message: "" };
  }
  const body = response && response.body ? response.body : response;
  return { ok: false, message: haxcmsApiMessage(body, "") };
}

/**
 * This site's record, or null where there is no backend to keep one.
 * @returns {Promise<{settings: Object, scans: Array}|null>}
 */
export async function insightsRecord() {
  if (record) {
    return record;
  }
  if (!reading) {
    reading = call(INSIGHTS_READ_OPERATION, {}).finally(() => {
      reading = null;
    });
  }
  await reading;
  return record;
}

/** The record if it has been read already, or null. */
export function cachedInsightsRecord() {
  return record;
}

/** Forget what was read (tests). */
export function resetInsightsRecord() {
  keep(null);
}

/**
 * Call `fn(record)` whenever the record changes. Returns the unsubscribe
 * function.
 * @param {Function} fn
 */
export function onInsightsRecordChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/**
 * Save changed settings; null puts one back to its default.
 * @param {Object} changes { <setting>: number | null }
 * @returns {Promise<{ok: boolean, message: string}>}
 */
export function saveInsightsSettings(changes) {
  return call(INSIGHTS_SETTINGS_OPERATION, { settings: changes });
}

/**
 * The totals of a whole-site scan that are kept, or null when these results
 * are not for the whole site.
 * @param {Object} results from the Insights analyzer
 */
export function insightsScanTotals(results) {
  const r = results || {};
  if (!r.totals || !r.scope || r.scope.mode !== "site" || !r.totals.pages) {
    return null;
  }
  const from = {
    pages: r.totals.pages,
    words: r.totals.words,
    paragraphs: r.totals.paragraphs,
    images: r.totals.images,
    videos: r.totals.videos,
    accessibilityErrors: r.totals.accessibilityErrors,
    fix: r.pageCheck && r.pageCheck.fix,
    check: r.pageCheck && r.pageCheck.check,
    score: r.overview && r.overview.health && r.overview.health.score,
  };
  const totals = {};
  Object.keys(from).forEach((key) => {
    if (Number.isInteger(from[key]) && from[key] >= 0) {
      totals[key] = from[key];
    }
  });
  return totals;
}

/**
 * Keep a whole-site scan's totals.
 * @param {Object} results from the Insights analyzer
 * @returns {Promise<boolean>} whether they were kept
 */
export async function saveInsightsScan(results) {
  const totals = insightsScanTotals(results);
  if (!totals) {
    return false;
  }
  return (await call(INSIGHTS_SCAN_OPERATION, { totals })).ok;
}

/**
 * The analyzer's rules with this site's settings in place of the defaults.
 * The rules passed in are not changed.
 * @param {Object} spec insights-spec.json
 * @param {Object} settings a record's settings
 */
export function applyInsightsSettings(spec, settings) {
  const set = settings || {};
  const pick = (key, fallback) =>
    Number.isInteger(set[key]) ? set[key] : fallback;
  const bands = (spec.freshness && spec.freshness.ageBands) || {};
  const warningYears = pick("ageWarningYears", bands.warningYears);
  return {
    ...spec,
    content: {
      ...spec.content,
      longPageParagraphs: pick(
        "longPageParagraphs",
        spec.content.longPageParagraphs,
      ),
      paragraphsPerHeadingWarn: pick(
        "paragraphsPerHeadingWarn",
        spec.content.paragraphsPerHeadingWarn,
      ),
      thinMaxWords: pick("thinMaxWords", spec.content.thinMaxWords),
    },
    freshness: {
      ...spec.freshness,
      ageBands: {
        ...bands,
        warningYears,
        // very old is never sooner than old, whichever of the two was changed
        dangerYears: Math.max(
          pick("ageDangerYears", bands.dangerYears),
          warningYears,
        ),
      },
    },
  };
}

/**
 * Whether the site asked for a new scan and the last one is old enough.
 * @param {Object|null} kept a record
 * @param {number} now unix seconds
 */
export function insightsScanDue(kept, now) {
  const days = kept && kept.settings ? kept.settings.rescanDays : 0;
  if (!Number.isInteger(days) || days < 1) {
    return false;
  }
  const last = kept.scans.length ? kept.scans[kept.scans.length - 1].at : 0;
  return now - last >= days * DAY;
}

/**
 * Scan the site again in the background when it asked for that and the last
 * scan is old. Runs in the editor's browser, so no server needs a scheduled
 * job or a command line tool. A failed scan is left for the next visit.
 * @param {Object} [opts]
 * @param {Function} [opts.scan] runs the scan; default loadInsights()
 * @param {number} [opts.now] unix seconds
 * @returns {Promise<Object|null>} the new scan, or null when none ran
 */
export async function rescanInsightsWhenDue(opts = {}) {
  const now =
    typeof opts.now === "number" ? opts.now : Math.floor(Date.now() / 1000);
  if (!insightsScanDue(await insightsRecord(), now)) {
    return null;
  }
  try {
    const scan =
      opts.scan || (await import("./insights-loader.js")).loadInsights;
    return (await scan({ scope: "site" })) || null;
  } catch {
    return null;
  }
}
