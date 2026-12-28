/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
/**
 * Where a new site goes: the Waypoints the create dialog shows and the
 * supplier jobs it follows after the site is made (haxtheweb/issues#3422).
 *
 * The Waypoints come from the backend through AppHaxAPI, already filtered
 * for this person, install and Kit. A backend that doesn't offer them (no
 * `waypoints` flag in its connection settings) shows nothing, and so does
 * one that answers with none: anything that won't work is hidden.
 *
 *   getSiteWaypoints   GET  ?kit=<skeleton machine name>
 *                      -> { data: { waypoints: [Waypoint] } }
 *   startWaypointJob   POST { site: { id, name }, waypoint, kind }
 *                      -> { data: { job } }
 *   getWaypointJob     GET  /{jobId} ?waypoint=<name>
 *                      -> { data: { job } }
 *
 * A Waypoint is { id, name, supplier, icon, destination, access,
 * capabilities, mode, setBy } (supplier is the supplier's machineName, so
 * the Waypoint is named `<supplier>#<id>`, waypoint-schema#12). destination
 * and access follow waypoint-schema#14, mode and setBy the install's own
 * setting and kit-schema#7, capabilities and jobs waypoint-schema as it is.
 *
 * After the jobs, the dialog saves what the site was set up with into the
 * site's publishing settings, its Waypoint wiring (haxtheweb/issues#3483):
 *
 *   getSitePublishing  GET  <site>/x/api/v1/publishing (site token)
 *                      -> { data: { waypoints: [Row], canonical } }
 *   saveSitePublishing PUT  the same, { waypoints, canonical }
 *
 * A Row is { waypoint, mode, setBy, on, status, address, job, updated }.
 * The site API can't add, change or remove a locked row (409
 * waypoint-locked): the install writes those. So the dialog keeps every
 * locked row exactly as the site has it, records only the job results for
 * them, and adds the optional Waypoints the person ticked.
 */

/** the access labels a Waypoint may carry (waypoint-schema#14) */
export const WAYPOINT_ACCESS = [
  "open",
  "oer",
  "course",
  "private",
  "stage",
  "store",
];

/** how long to wait between asking how a job is doing */
export const WAYPOINT_POLL_MS = 1000;

/** a job in one of these states is over */
export const WAYPOINT_JOB_FINISHED = ["done", "failed", "cancelled"];

const MODES = ["locked", "optional"];
const SET_BY = ["install", "kit"];
// waypoint-schema waypoint-supplier.schema.json: a supplier's machineName
// (usually its domain) and a Waypoint's id within it. A Waypoint is named
// <supplier machineName>#<id>.
const SUPPLIER_NAME = /^[a-z0-9]([a-z0-9.-]{0,251}[a-z0-9])?$/;
const WAYPOINT_ID = /^[a-z0-9][a-z0-9-]{0,62}$/;
// RFC 3339 date-time (JSON Schema format "date-time"), the form a job's
// times take; ranges are checked in isDateTime. The same rule as the
// publishing record in haxcms-nodejs and haxcms-php (haxcms-nodejs#532),
// so a time this keeps never makes the site API refuse the save.
const DATE_TIME =
  /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d{1,9})?(?:Z|[+-](\d{2}):(\d{2}))$/;

/**
 * Whether a value is an RFC 3339 date-time with real values: a month of
 * 01-12, a day that month has, a time of day, and an offset of at most
 * 23:59. Date.parse alone takes far more ("2026", "Dec 1"), and some of it
 * differs between browsers.
 * @param {*} value
 */
export function isDateTime(value) {
  if (typeof value !== "string" || value.length > 64) {
    return false;
  }
  const m = DATE_TIME.exec(value);
  if (!m) {
    return false;
  }
  const [year, month, day, hour, minute, second] = m.slice(1, 7).map(Number);
  const leap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return (
    month >= 1 &&
    month <= 12 &&
    day >= 1 &&
    day <= days[month - 1] &&
    hour <= 23 &&
    minute <= 59 &&
    second <= 59 &&
    Number(m[7] || 0) <= 23 &&
    Number(m[8] || 0) <= 59
  );
}

function text(value, max) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

/**
 * Whether a Waypoint can do something, from its waypoint-schema
 * capabilities ({ beam: { available: true }, ... }).
 * @param {object} waypoint
 * @param {string} name a capability name: beam, broadcast, preview, ...
 */
export function waypointCan(waypoint, name) {
  const caps =
    waypoint &&
    waypoint.capabilities &&
    typeof waypoint.capabilities === "object"
      ? waypoint.capabilities
      : {};
  const cap = caps[name];
  return !!(cap && typeof cap === "object" && cap.available === true);
}

/** `<supplier machineName>#<id>`, the name a Waypoint goes by */
export function waypointKey(waypoint) {
  return `${waypoint.supplier}#${waypoint.id}`;
}

/**
 * Keep the Waypoints the dialog can show, in the order given: each needs an
 * id, a name, a supplier, a mode, and something to do at create (a beam, a
 * broadcast to reserve for, or a preview). Anything else is dropped, and a
 * Waypoint listed twice shows once.
 * @param {Array} list what the backend sent
 * @returns {Array} clean Waypoints, with `key` and `ticked` (optional ones
 *   a Kit turned on start ticked; the install's own start unticked)
 */
export function normalizeWaypoints(list) {
  const out = [];
  const seen = new Set();
  (Array.isArray(list) ? list : []).forEach((w) => {
    if (!w || typeof w !== "object") {
      return;
    }
    const id = text(w.id, 63);
    const supplier = text(w.supplier, 253);
    const name = text(w.name, 80);
    if (!WAYPOINT_ID.test(id) || !SUPPLIER_NAME.test(supplier) || !name) {
      return;
    }
    if (MODES.indexOf(w.mode) === -1) {
      return;
    }
    if (
      !waypointCan(w, "beam") &&
      !waypointCan(w, "broadcast") &&
      !waypointCan(w, "preview")
    ) {
      return;
    }
    const clean = {
      id,
      supplier,
      name,
      icon: text(w.icon, 64) || "icons:cloud-upload",
      destination: text(w.destination, 120),
      access: WAYPOINT_ACCESS.indexOf(w.access) !== -1 ? w.access : "",
      capabilities: w.capabilities,
      mode: w.mode,
      setBy: SET_BY.indexOf(w.setBy) !== -1 ? w.setBy : "install",
    };
    clean.key = waypointKey(clean);
    if (seen.has(clean.key)) {
      return;
    }
    seen.add(clean.key);
    clean.ticked = clean.mode === "optional" && clean.setBy === "kit";
    out.push(clean);
  });
  return out;
}

/**
 * What a Waypoint's job does when the site is made. One that can launch
 * only reserves the name, and stages a preview when it has one; a person
 * launches it later. One that only stores beams a copy at once, and one
 * that only previews stages its preview. Locked never means a site goes
 * live by itself.
 * @param {object} waypoint
 * @returns {"preview"|"reserve"|"beam"}
 */
export function waypointCreateKind(waypoint) {
  if (waypointCan(waypoint, "broadcast")) {
    return waypointCan(waypoint, "preview") ? "preview" : "reserve";
  }
  return waypointCan(waypoint, "beam") ? "beam" : "preview";
}

/**
 * An address as people read it: host and path, without the scheme, the
 * query (a preview's key), the hash or a trailing slash.
 * @param {string} url
 */
export function displayAddress(url) {
  if (typeof url !== "string" || url === "") {
    return "";
  }
  try {
    const u = new URL(url);
    return `${u.host}${u.pathname}`.replace(/\/$/, "");
  } catch {
    return url.replace(/^https?:\/\//i, "").replace(/\/$/, "");
  }
}

/** the job from a { data: { job } } answer, or null */
export function jobOf(response) {
  const job =
    response && response.data && response.data.job ? response.data.job : null;
  return job && typeof job === "object" && typeof job.id === "string"
    ? job
    : null;
}

/** true when a backend answer is a refusal or empty */
export function refused(response) {
  return (
    !response ||
    typeof response !== "object" ||
    (typeof response.status === "number" && response.status >= 400)
  );
}

/** at most this many Waypoints in a site's publishing settings */
export const WAYPOINT_MAX = 32;

/** a site's status on a Waypoint (waypoint-schema site.schema.json) */
export const WAYPOINT_SITE_STATUS = [
  "reserved",
  "stored",
  "live",
  "private",
  "taken-down",
];

// a job id (waypoint-schema job.schema.json)
const JOB_ID = /^[A-Za-z0-9_-]{1,128}$/;
const ROW_SET_BY = ["install", "kit", "site"];

/** `<supplier machineName>#<id>`, each part as waypoint-schema defines it */
export function isWaypointName(value) {
  if (typeof value !== "string" || value.length > 317) {
    return false;
  }
  const parts = value.split("#");
  return (
    parts.length === 2 &&
    SUPPLIER_NAME.test(parts[0]) &&
    WAYPOINT_ID.test(parts[1])
  );
}

/**
 * Security (SEC-SANITIZE): an address to keep, or null. Plain http(s) with
 * no user name or password, at most 2048 characters, the same rule the site
 * API applies, so a credential or a script address is never stored.
 * @param {*} value
 */
export function safeAddress(value) {
  if (typeof value !== "string" || value === "" || value.length > 2048) {
    return null;
  }
  try {
    const url = new URL(value);
    if (
      (url.protocol !== "http:" && url.protocol !== "https:") ||
      url.username !== "" ||
      url.password !== ""
    ) {
      return null;
    }
    return value;
  } catch {
    return null;
  }
}

function nullableText(value, max) {
  return typeof value === "string" && value.length <= max ? value : null;
}

/**
 * One stored row as the site API answers it, or null when any field breaks
 * the publishing rules. The answer is untrusted: nothing is coerced.
 */
function cleanRow(row) {
  if (!row || typeof row !== "object" || Array.isArray(row)) {
    return null;
  }
  if (
    !isWaypointName(row.waypoint) ||
    MODES.indexOf(row.mode) === -1 ||
    ROW_SET_BY.indexOf(row.setBy) === -1 ||
    typeof row.on !== "boolean"
  ) {
    return null;
  }
  if (row.mode === "locked" && (row.on !== true || row.setBy === "site")) {
    return null;
  }
  const status = row.status == null ? null : row.status;
  if (status !== null && WAYPOINT_SITE_STATUS.indexOf(status) === -1) {
    return null;
  }
  const address = row.address == null ? null : safeAddress(row.address);
  if (row.address != null && address === null) {
    return null;
  }
  const job = row.job == null ? null : nullableText(row.job, 128);
  const updated = row.updated == null ? null : nullableText(row.updated, 64);
  if ((row.job != null && job === null) || (row.updated != null && !updated)) {
    return null;
  }
  return {
    waypoint: row.waypoint,
    mode: row.mode,
    setBy: row.setBy,
    on: row.on,
    status,
    address,
    job,
    updated,
  };
}

/**
 * A site's publishing settings from a getSitePublishing answer, or null
 * when the answer is missing, refused or breaks any rule. Null means the
 * dialog saves nothing: without a trusted copy it can't keep the locked
 * rows as they are.
 * @param {object} response { status, data: { waypoints, canonical } }
 * @returns {{waypoints: Array, canonical: (string|null)}|null}
 */
export function publishingOf(response) {
  if (refused(response)) {
    return null;
  }
  const data = response.data;
  if (!data || typeof data !== "object" || !Array.isArray(data.waypoints)) {
    return null;
  }
  if (data.waypoints.length > WAYPOINT_MAX) {
    return null;
  }
  const waypoints = [];
  const seen = new Set();
  for (const raw of data.waypoints) {
    const row = cleanRow(raw);
    if (!row || seen.has(row.waypoint)) {
      return null;
    }
    seen.add(row.waypoint);
    waypoints.push(row);
  }
  let canonical = null;
  if (data.canonical != null) {
    const row = waypoints.find((w) => w.waypoint === data.canonical);
    if (!row || row.on !== true) {
      return null;
    }
    canonical = data.canonical;
  }
  return { waypoints, canonical };
}

/**
 * What a finished job says about the site on its Waypoint, as the
 * publishing row records it. waypoint-schema jobs report a state, not a
 * site status, so the status comes from the job kind: a done reserve is
 * reserved, a beam stored, a broadcast live (private when its result says
 * it isn't live), a take-down taken-down. A preview never changes what the
 * site is on the Waypoint, and its private address isn't kept. A job that
 * didn't finish reports nothing.
 * @param {string} kind reserve, beam, broadcast, preview or take-down
 * @param {object} job the job as the supplier last answered
 * @returns {{status, address, job, updated}|null}
 */
export function jobReport(kind, job) {
  if (!job || typeof job !== "object" || !JOB_ID.test(String(job.id))) {
    return null;
  }
  const report = {
    status: null,
    address: null,
    job: job.id,
    updated: isDateTime(job.finished) ? job.finished : new Date().toISOString(),
  };
  if (job.state !== "done") {
    return report;
  }
  const result = job.result && typeof job.result === "object" ? job.result : {};
  if (kind === "reserve") {
    report.status = "reserved";
  } else if (kind === "beam") {
    report.status = "stored";
  } else if (kind === "broadcast") {
    report.status = result.live === false ? "private" : "live";
    report.address = safeAddress(result.url);
  } else if (kind === "take-down") {
    report.status = "taken-down";
  }
  return report;
}

/**
 * The publishing settings to save after create: every locked row exactly
 * as the site has it (only its job results change), the optional rows it
 * already had, then the optional Waypoints the person ticked. Never adds a
 * locked row: the site API refuses that (waypoint-locked). At most
 * WAYPOINT_MAX rows.
 * @param {object} current publishingOf() of the site's settings
 * @param {Array} ticked the optional Waypoints the person ticked
 *   (normalizeWaypoints entries)
 * @param {object} reports jobReport() by Waypoint name
 * @returns {{waypoints: Array, canonical: (string|null)}|null} null when
 *   there's nothing to record
 */
export function publishingUpdate(current, ticked, reports) {
  if (!current || !Array.isArray(current.waypoints)) {
    return null;
  }
  const got = reports && typeof reports === "object" ? reports : {};
  const report = (name) =>
    Object.prototype.hasOwnProperty.call(got, name) && got[name]
      ? got[name]
      : null;
  const merge = (row) => {
    const r = report(row.waypoint);
    if (!r) {
      return row;
    }
    return {
      ...row,
      status: r.status !== null ? r.status : row.status,
      address: r.address !== null ? r.address : row.address,
      job: r.job,
      updated: r.updated,
    };
  };
  let changed = false;
  const rows = current.waypoints.map((row) => {
    const next = merge(row);
    if (next !== row) {
      changed = true;
    }
    return next;
  });
  (Array.isArray(ticked) ? ticked : []).forEach((w) => {
    if (!w || w.mode !== "optional" || rows.length >= WAYPOINT_MAX) {
      return;
    }
    const name = waypointKey(w);
    const at = rows.findIndex((row) => row.waypoint === name);
    if (at !== -1) {
      // already listed: a locked one stays as the install set it
      if (rows[at].mode === "optional" && rows[at].on !== true) {
        rows[at] = { ...rows[at], on: true };
        changed = true;
      }
      return;
    }
    const r = report(name);
    rows.push({
      waypoint: name,
      mode: "optional",
      setBy: SET_BY.indexOf(w.setBy) !== -1 ? w.setBy : "install",
      on: true,
      status: r ? r.status : null,
      address: r ? r.address : null,
      job: r ? r.job : null,
      updated: r ? r.updated : null,
    });
    changed = true;
  });
  if (!changed) {
    return null;
  }
  return { waypoints: rows, canonical: current.canonical };
}

/**
 * The new site's token from a createSite answer ({ siteToken } or
 * { data: { siteToken } }), or "". The site API needs it
 * (X-HAXCMS-Site-Token); without one the publishing settings aren't saved.
 * @param {object} result the createSite answer
 */
export function siteTokenOf(result) {
  const pick = (o) =>
    o && typeof o === "object" && typeof o.siteToken === "string"
      ? o.siteToken.trim()
      : "";
  const token = pick(result) || pick(result && result.data);
  return /^[A-Za-z0-9._~+/=-]{1,512}$/.test(token) ? token : "";
}
