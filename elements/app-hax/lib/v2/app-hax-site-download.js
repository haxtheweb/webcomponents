/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { store } from "./AppHaxStore.js";
import {
  dismissNotification,
  NOTIFICATIONS_REFRESH_EVENT,
} from "./app-hax-notifications.js";
import { haxcmsApiMessage } from "@haxtheweb/haxcms-elements/lib/core/utils/HAXCMSApiMessages.js";
import { sanitizeURLValue } from "@haxtheweb/utils/lib/url.js";

/**
 * Site download for the workbench (haxtheweb/issues#3460), used by the site
 * card's menu and the site details panel.
 *
 * It asks the backend for a site-download job and follows it: the bell shows
 * each step while the zip is built, and when the job is done the download
 * starts, as it always has. The bell's "<site>.zip is ready" item for that
 * job is then dismissed, so it doesn't toast for a file that is already
 * downloading. Someone who leaves the workbench before the job finishes
 * still gets that item (and its toast) the next time the bell asks.
 *
 * A backend that has no jobs (older ones, haxcms-browser) ignores the
 * request for a job and answers with the archive; that link opens as before.
 */

/** how long to wait between asking how a job is doing */
export const POLL_MS = 1000;
const FINISHED = ["done", "failed", "cancelled"];

/** start a browser download of a link, named `name` */
export function openDownload(link, name) {
  const a = globalThis.document.createElement("a");
  // a script or data address never becomes a link
  a.href = sanitizeURLValue(link, "");
  if (name) {
    a.setAttribute("download", name);
  }
  // an anchor is a real navigation, so it isn't blocked as a popup
  a.style.display = "none";
  globalThis.document.body.appendChild(a);
  a.click();
  globalThis.document.body.removeChild(a);
}

function refreshBell() {
  globalThis.dispatchEvent(new CustomEvent(NOTIFICATIONS_REFRESH_EVENT));
}

function failed(response) {
  return (
    !response ||
    typeof response !== "object" ||
    (typeof response.status === "number" && response.status >= 400)
  );
}

async function call(api, name, data, save = false) {
  try {
    return await api.makeCall(name, data, save);
  } catch {
    // a network failure reads as a refusal
    return null;
  }
}

/**
 * Download a site.
 * @param {{ name: string, id?: string }} site
 * @param {{ wait?: (ms) => Promise, maxPolls?: number, open?: (link, name) => void }} options
 *   `wait` and `open` are there for tests
 * @returns {Promise<{ ok: boolean, response?: object, job?: object }>}
 *   ok is false when the backend refused, or the job failed or was cancelled;
 *   `response` is the refusal, `job` the job as it ended
 */
export async function downloadSite(site, options = {}) {
  const wait =
    options.wait || ((ms) => new Promise((resolve) => setTimeout(resolve, ms)));
  const open = options.open || openDownload;
  const maxPolls = Number.isInteger(options.maxPolls)
    ? options.maxPolls
    : 30 * 60;
  const api = store.AppHaxAPI;
  const response = await call(
    api,
    "downloadSite",
    { site: { name: site.name, id: site.id }, job: true },
    true,
  );
  if (failed(response)) {
    return { ok: false, response };
  }
  const data = response.data || {};
  const link = sanitizeURLValue(data.link, "");
  if (link) {
    open(link, data.name || "");
    return { ok: true };
  }
  let job = data.job;
  if (!job || !job.id) {
    return { ok: false, response };
  }
  refreshBell();
  for (let i = 0; i < maxPolls && FINISHED.indexOf(job.state) === -1; i++) {
    await wait(POLL_MS);
    const res = await call(api, "getJob", { jobId: job.id });
    if (failed(res) || !res.data || !res.data.job) {
      return { ok: false, response: res, job };
    }
    const before = `${job.state}/${job.step}`;
    job = res.data.job;
    if (`${job.state}/${job.step}` !== before) {
      refreshBell();
    }
  }
  const doneLink =
    job.state === "done" && job.result
      ? sanitizeURLValue(job.result.link, "")
      : "";
  if (doneLink) {
    open(doneLink, job.result.name || "");
    // it is downloading now: the bell doesn't need to offer it again
    dismissNotification(
      { id: `core.jobs/${job.id}`, fingerprint: "done", dismiss: "forever" },
      store.user && store.user.name ? store.user.name : "",
    );
    refreshBell();
    return { ok: true, job };
  }
  refreshBell();
  return { ok: false, job };
}

/**
 * What the site card and site details run when someone confirms Download:
 * close the confirm, say the zip is being made, follow the job, and say how
 * it went.
 * @param {object} site the site record (metadata.site.name, id)
 * @param {object} t the element's strings (downloadPreparing,
 *   siteOperationSuccessful, siteOperationFailed)
 * @param {string} verb the translated "download"
 */
export async function confirmSiteDownload(site, t, verb) {
  const name = site.metadata.site.name;
  globalThis.dispatchEvent(
    new CustomEvent("simple-modal-hide", { bubbles: true, composed: true }),
  );
  store.toast(
    t.downloadPreparing.replace("{siteName}", () => name),
    3000,
    { hat: "random" },
  );
  const outcome = await downloadSite({ name, id: site.id });
  const fallback = t.siteOperationFailed
    .replace("{siteName}", () => name)
    .replace("{operation}", () => verb);
  if (outcome.ok) {
    store.toast(
      t.siteOperationSuccessful
        .replace("{siteName}", () => name)
        .replace("{operation}", () => verb),
      3000,
      { hat: "random" },
    );
  } else if (outcome.job && outcome.job.error) {
    store.toast(outcome.job.error, 5000, { hat: "random" });
  } else {
    store.toast(haxcmsApiMessage(outcome.response, fallback), 5000, {
      hat: "random",
    });
  }
  return outcome;
}
