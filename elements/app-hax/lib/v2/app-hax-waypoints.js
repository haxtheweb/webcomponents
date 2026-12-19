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
const NAME_PART = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/;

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
    const id = text(w.id, 64);
    const supplier = text(w.supplier, 64);
    const name = text(w.name, 80);
    if (!NAME_PART.test(id) || !NAME_PART.test(supplier) || !name) {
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
