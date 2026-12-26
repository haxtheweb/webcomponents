/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 *
 * Outside link status for Reports (haxtheweb/issues#3167).
 *
 * Asks the site's own backend, POST x/api/v1/site/check-links (operation
 * @site/checkSiteLinks), whether outside links still answer. A browser cannot
 * tell by itself: a cross-origin fetch in no-cors mode is opaque, so a 404
 * and a 200 look the same. The backend only checks links that are in this
 * site's pages, caps each request at LINK_CHECK_BATCH links, rate limits per
 * user and site, and caches answers, so nothing here goes to a third party.
 *
 * Answers are kept for the page's life in one shared map so the Links and
 * Overview screens (each its own element) agree, and moving between screens
 * does not re-check. The backend stores each answer too, privately, so the
 * map starts from the last ones (@site/getSiteLinkChecks) and a link that
 * used to work says when it stopped (haxtheweb/issues#3574).
 */
import { MicroFrontendRegistry } from "@haxtheweb/micro-frontend-registry/micro-frontend-registry.js";
import { waitForHAXCMSSiteApiRegistryReady } from "../utils/haxcms-site-api-registry.js";
import { haxcmsApiMessage } from "../utils/HAXCMSApiMessages.js";
import { insightsRecord } from "./insights-records.js";

export const LINK_CHECK_OPERATION = "@site/checkSiteLinks";
export const LINK_RECORD_OPERATION = "@site/getSiteLinkChecks";
/** links per request; the backend refuses more */
export const LINK_CHECK_BATCH = 25;
/** states a result can have, in display order */
export const LINK_STATES = ["broken", "check", "redirected", "ok", "skipped"];
// a request that runs out of time answers "deferred"; send those again
const MAX_PASSES = 4;
const DAY_MS = 86400000;

const results = new Map();
const listeners = new Set();
let running = null;
let stored = null;

function notify() {
  listeners.forEach((fn) => {
    try {
      fn();
    } catch {
      // a listener's failure is its own
    }
  });
}

function hasOperation(name = LINK_CHECK_OPERATION) {
  return !!(
    MicroFrontendRegistry &&
    typeof MicroFrontendRegistry.has === "function" &&
    MicroFrontendRegistry.has(name)
  );
}

/**
 * True when this site's backend can check links (an editor on a HAXcms
 * server). False on published or static copies.
 * @returns {Promise<boolean>}
 */
export async function linkCheckAvailable() {
  try {
    await waitForHAXCMSSiteApiRegistryReady();
  } catch {
    return false;
  }
  return hasOperation();
}

/**
 * The last answer for an href, or null.
 * @param {string} href as written in the page
 */
export function getLinkStatus(href) {
  const key = typeof href === "string" ? href.trim() : "";
  return results.has(key) ? results.get(key) : null;
}

/**
 * Counts of each state over `hrefs`, plus how many have no answer yet.
 * @param {string[]} hrefs
 */
export function linkStatusSummary(hrefs) {
  const summary = {
    total: 0,
    checked: 0,
    unchecked: 0,
    ok: 0,
    redirected: 0,
    broken: 0,
    check: 0,
    skipped: 0,
  };
  const seen = new Set();
  (hrefs || []).forEach((href) => {
    const key = typeof href === "string" ? href.trim() : "";
    if (key === "" || seen.has(key)) {
      return;
    }
    seen.add(key);
    summary.total++;
    const row = results.get(key);
    if (!row || row.reason === "deferred") {
      summary.unchecked++;
      return;
    }
    summary.checked++;
    if (Object.prototype.hasOwnProperty.call(summary, row.state)) {
      summary[row.state]++;
    }
  });
  return summary;
}

/**
 * Call `fn` whenever answers change. Returns the unsubscribe function.
 * @param {Function} fn
 */
export function onLinkStatusChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

async function readStored() {
  if (!(await linkCheckAvailable()) || !hasOperation(LINK_RECORD_OPERATION)) {
    return false;
  }
  let response = null;
  try {
    response = await MicroFrontendRegistry.call(
      LINK_RECORD_OPERATION,
      {},
      null,
      null,
    );
  } catch {
    return false;
  }
  const data = response && response.data;
  if (!data || !Array.isArray(data.results)) {
    return false;
  }
  data.results.forEach((row) => {
    // an answer from this visit is newer
    if (row && typeof row.href === "string" && !results.has(row.href)) {
      results.set(row.href, row);
    }
  });
  notify();
  return true;
}

/**
 * Start from the answers this site's backend stored. Asked once per page.
 * @returns {Promise<boolean>} false where nothing stores them
 */
export function loadLinkStatus() {
  if (!stored) {
    stored = readStored().then((ok) => {
      if (!ok) {
        stored = null;
      }
      return ok;
    });
  }
  return stored;
}

function checkedAt(row) {
  return (row && Date.parse(row.checkedAt)) || 0;
}

/**
 * The oldest of the answers for `hrefs`, as a time in milliseconds, or 0 when
 * there are none.
 * @param {string[]} hrefs
 */
export function oldestLinkCheck(hrefs) {
  return (hrefs || []).reduce((oldest, href) => {
    const at = checkedAt(getLinkStatus(href));
    return at && (!oldest || at < oldest) ? at : oldest;
  }, 0);
}

/**
 * Check outside links again when the site asked for that and an answer is
 * older than the interval it chose. Runs in the editor's browser, so no
 * server needs a scheduled job. Only links with an old answer, or none, are
 * sent; whatever is not reached is still old on the next visit.
 * @param {Object} [opts]
 * @param {Object|null} [opts.results] a whole-site scan made just now
 * @param {Function} [opts.scan] runs the scan; default loadInsights()
 * @param {number} [opts.now] milliseconds
 * @returns {Promise<boolean>} whether links were checked
 */
export async function recheckLinksWhenDue(opts = {}) {
  const now = typeof opts.now === "number" ? opts.now : Date.now();
  const record = await insightsRecord();
  const days = record && record.settings ? record.settings.linkRecheckDays : 0;
  if (!Number.isInteger(days) || days < 1 || !(await loadLinkStatus())) {
    return false;
  }
  const isOld = (at) => now - at >= days * DAY_MS;
  const oldest = oldestLinkCheck([...results.keys()]);
  const last = record.scans.length
    ? record.scans[record.scans.length - 1].at * 1000
    : 0;
  // no answers at all: a site without outside links, looked at once per
  // interval in case it has some now
  if (!isOld(oldest || last)) {
    return false;
  }
  try {
    const scanned =
      opts.results ||
      (await (opts.scan || (await import("./insights-loader.js")).loadInsights)(
        { scope: "site" },
      ));
    const due = scanned.links.outsideLinks.urls
      .map((url) => url.href)
      .filter((href) => isOld(checkedAt(getLinkStatus(href))))
      .sort(
        (a, b) => checkedAt(getLinkStatus(a)) - checkedAt(getLinkStatus(b)),
      );
    if (due.length === 0) {
      return false;
    }
    await checkLinks(due, { force: true });
    return true;
  } catch {
    // left for the next visit
    return false;
  }
}

/** True while a check is running. */
export function linkCheckRunning() {
  return running !== null;
}

async function sendBatch(batch) {
  const response = await MicroFrontendRegistry.call(
    LINK_CHECK_OPERATION,
    { links: batch },
    null,
    null,
  );
  const status =
    response && typeof response.status === "number" ? response.status : 0;
  const data =
    response && response.data && typeof response.data === "object"
      ? response.data
      : null;
  if ((status === 200 || status === 0) && data && Array.isArray(data.results)) {
    return { ok: true, results: data.results };
  }
  let retryAfterSeconds = 0;
  const body = response && response.body ? response.body : response;
  if (body && body.data && typeof body.data.retryAfterSeconds === "number") {
    retryAfterSeconds = body.data.retryAfterSeconds;
  }
  return {
    ok: false,
    status: status,
    retryAfterSeconds: retryAfterSeconds,
    message: haxcmsApiMessage(body, ""),
  };
}

async function run(hrefs, o) {
  const options = o || {};
  const unique = [];
  const seen = new Set();
  (hrefs || []).forEach((href) => {
    const key = typeof href === "string" ? href.trim() : "";
    if (key === "" || seen.has(key)) {
      return;
    }
    seen.add(key);
    const known = results.get(key);
    if (!options.force && known && known.reason !== "deferred") {
      return;
    }
    unique.push(key);
  });
  const outcome = {
    total: unique.length,
    done: 0,
    error: "",
    status: 0,
    retryAfterSeconds: 0,
  };
  const progress = () => {
    if (typeof options.onProgress === "function") {
      options.onProgress({ done: outcome.done, total: outcome.total });
    }
  };
  progress();
  let queue = unique;
  for (let pass = 0; pass < MAX_PASSES && queue.length; pass++) {
    const again = [];
    for (let i = 0; i < queue.length; i += LINK_CHECK_BATCH) {
      if (options.signal && options.signal.aborted) {
        return outcome;
      }
      const batch = queue.slice(i, i + LINK_CHECK_BATCH);
      const answer = await sendBatch(batch);
      if (!answer.ok) {
        outcome.error = answer.message || "";
        outcome.status = answer.status;
        outcome.retryAfterSeconds = answer.retryAfterSeconds;
        notify();
        return outcome;
      }
      answer.results.forEach((row) => {
        if (!row || typeof row.href !== "string") {
          return;
        }
        results.set(row.href, row);
        if (row.reason === "deferred") {
          again.push(row.href);
        } else {
          outcome.done++;
        }
      });
      progress();
      notify();
    }
    queue = again;
  }
  return outcome;
}

/**
 * Check `hrefs` (outside links as written in the pages). Links that already
 * have an answer are skipped unless `force`. One check runs at a time; a
 * second call while one runs waits for it and returns its outcome.
 * @param {string[]} hrefs
 * @param {{force?: boolean, onProgress?: Function, signal?: AbortSignal}} [o]
 * @returns {Promise<{total:number, done:number, error:string, status:number,
 *   retryAfterSeconds:number}>}
 */
export async function checkLinks(hrefs, o) {
  if (running) {
    return running;
  }
  if (!(await linkCheckAvailable())) {
    return {
      total: 0,
      done: 0,
      error: "",
      status: 0,
      retryAfterSeconds: 0,
      unavailable: true,
    };
  }
  running = run(hrefs, o).finally(() => {
    running = null;
    notify();
  });
  notify();
  return running;
}

/** Test-only: forget every answer. */
export function _resetLinkStatus() {
  results.clear();
  running = null;
  stored = null;
  notify();
}
