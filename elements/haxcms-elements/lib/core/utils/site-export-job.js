/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
/**
 * Whole-site PDF, DOCX and EPUB exports as jobs (haxtheweb/issues#3460).
 *
 * The export address is asked for with ?job=true. A backend with jobs answers
 * at once with a site-export job, which this follows through the system API
 * (getJob) until it is finished, reporting each change so the editor can say
 * "Building PDF: page 12 of 40". A done job's result is a link to the file.
 * A backend without jobs ignores the flag and answers with the file, which
 * comes back as a blob, as before.
 */
import { haxcmsJobError } from "./HAXCMSApiMessages.js";
import { siteApiFetch } from "./site-api-auth-fetch.js";
import { sanitizeURLValue } from "@haxtheweb/utils/lib/url.js";

/** how long to wait between asking how a job is doing */
export const POLL_MS = 1000;
const FINISHED = ["done", "failed", "cancelled"];

/** the export address with ?job=true */
export function withJobFlag(url) {
  const address = new URL(url, globalThis.location.href);
  address.searchParams.set("job", "true");
  return address.toString();
}

// the system API's getJob, through the same registry downloadSite uses
async function systemGetJob(jobId) {
  const { MicroFrontendRegistry } =
    await import("@haxtheweb/micro-frontend-registry/micro-frontend-registry.js");
  const { waitForAppHAXSystemApiRegistryReady } =
    await import("@haxtheweb/app-hax/lib/v2/app-hax-system-api-registry.js");
  await waitForAppHAXSystemApiRegistryReady();
  if (
    !MicroFrontendRegistry ||
    typeof MicroFrontendRegistry.has !== "function" ||
    !MicroFrontendRegistry.has("@system/getJob")
  ) {
    return null;
  }
  const response = await MicroFrontendRegistry.call(
    "@system/getJob",
    { jobId, __method: "GET" },
    null,
    null,
  );
  return response && response.data && response.data.job
    ? response.data.job
    : null;
}

/**
 * Fetch a whole-site export, following its job when the backend makes one.
 * @param {string} url the export address (…/x/api/v1/site/export/<format>)
 * @param {{ onJob?: (job) => void, getJob?: (id) => Promise<object|null>,
 *   wait?: (ms) => Promise, maxPolls?: number }} options
 *   getJob and wait are there for tests
 * @returns {Promise<{ blob: Blob } | { link: string, name: string, job: object }>}
 * @throws an Error whose message is the job's error when it failed, or
 *   whose status is the HTTP status when the request was refused
 */
export async function fetchSiteExportFile(url, options = {}) {
  const onJob = typeof options.onJob === "function" ? options.onJob : null;
  const getJob = options.getJob || systemGetJob;
  const wait =
    options.wait || ((ms) => new Promise((resolve) => setTimeout(resolve, ms)));
  const maxPolls = Number.isInteger(options.maxPolls)
    ? options.maxPolls
    : 60 * 60;
  const response = await siteApiFetch(withJobFlag(url), {
    credentials: "include",
  });
  if (!response.ok) {
    const refused = new Error(`Site export failed: ${response.status}`);
    refused.status = response.status;
    throw refused;
  }
  const type = (response.headers && response.headers.get("content-type")) || "";
  if (type.indexOf("application/json") === -1) {
    // a backend without jobs answered with the file
    return { blob: await response.blob() };
  }
  const body = await response.json();
  let job = body && body.data && body.data.job ? body.data.job : null;
  if (!job || typeof job.id !== "string") {
    throw new Error("Site export failed");
  }
  if (onJob) {
    onJob(job);
  }
  for (let i = 0; i < maxPolls && FINISHED.indexOf(job.state) === -1; i++) {
    await wait(POLL_MS);
    const next = await getJob(job.id);
    if (!next) {
      throw new Error("Site export failed");
    }
    const before = JSON.stringify([job.state, job.step, job.progress]);
    job = next;
    if (
      onJob &&
      JSON.stringify([job.state, job.step, job.progress]) !== before
    ) {
      onJob(job);
    }
  }
  const link =
    job.state === "done" && job.result
      ? sanitizeURLValue(job.result.link, "")
      : "";
  if (!link) {
    const failed = new Error(haxcmsJobError(job, "Site export failed"));
    failed.job = job;
    throw failed;
  }
  return { link, name: String(job.result.name || ""), job };
}

/**
 * What to say while a site-export job runs, from the editor's strings:
 * exportJobPage ("Building {format}: page {done} of {total}"),
 * exportJobWorking ("Building {format}…") and exportJobSaving
 * ("Saving {format}…").
 * @param {object} job the job as the backend reports it
 * @param {string} format the format's name for people (PDF, DOCX, EPUB)
 * @param {object} t the strings
 */
export function siteExportJobLabel(job, format, t) {
  const progress = job && job.progress ? job.progress : null;
  if (
    job &&
    job.step === "pages" &&
    progress &&
    Number.isInteger(progress.total) &&
    progress.done > 0
  ) {
    return t.exportJobPage
      .replace("{format}", () => format)
      .replace("{done}", () => String(progress.done))
      .replace("{total}", () => String(progress.total));
  }
  if (job && job.step === "save") {
    return t.exportJobSaving.replace("{format}", () => format);
  }
  return t.exportJobWorking.replace("{format}", () => format);
}

/** start a browser download of a link (a real navigation, not a popup) */
export function openDownloadLink(link, name) {
  const a = globalThis.document.createElement("a");
  a.href = sanitizeURLValue(link, "");
  if (name) {
    a.setAttribute("download", name);
  }
  a.style.display = "none";
  globalThis.document.body.appendChild(a);
  a.click();
  globalThis.document.body.removeChild(a);
}
