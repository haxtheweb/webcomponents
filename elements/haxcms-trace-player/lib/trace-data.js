/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 *
 * Reading HAXcms engine traces (haxcms-plugins spec/06, Traces): one trace
 * object, an array of them, or the NDJSON export (one transaction per line).
 * Pure functions, no DOM, so they can be tested and reused on their own.
 */

/** storage scopes a trace can name, in the order the player draws them */
export const TRACE_SCOPES = ["site", "siteData", "system", "user", "package"];

/** event kinds spec/06 defines; anything else in a trace is left out */
export const TRACE_KINDS = [
  "request",
  "hook",
  "resolve",
  "lock",
  "read",
  "write",
  "delete",
  "response",
];

/** fields a parity comparison ignores (hook-107): timings differ by design */
export const TRACE_TIMING_FIELDS = ["ms", "waitedMs"];

/**
 * One trace from whatever it was given, as
 * { id, origin, site, haxcms, caller, actor, events }. Events are sorted by seq and
 * only known kinds are kept. `n` names a trace that has no id of its own.
 * @param {object|Array} raw a spec/06 export line, or a bare events array
 * @param {number} n position, for the fallback id
 * @returns {object}
 */
export function normalizeTrace(raw, n = 0) {
  const t = raw && typeof raw === "object" ? raw : {};
  const list = Array.isArray(t) ? t : Array.isArray(t.events) ? t.events : [];
  const events = list
    .filter((e) => e && typeof e === "object" && TRACE_KINDS.includes(e.kind))
    .slice()
    .sort((a, b) => Number(a.seq) - Number(b.seq));
  const obj = (v) =>
    v && typeof v === "object" && !Array.isArray(v) ? v : null;
  return {
    id: t.trace ? String(t.trace) : `trace-${n + 1}`,
    origin: t.origin ? String(t.origin) : "",
    site: t.site ? String(t.site) : "",
    haxcms: obj(t.haxcms),
    caller: obj(t.caller),
    // who the request said drove it (spec/06, Where it came from): agent or human, anything else dropped
    actor: t.actor === "agent" || t.actor === "human" ? t.actor : null,
    events,
  };
}

/**
 * Traces from the text of an export: NDJSON (one transaction per line), a
 * JSON array of transactions, or one JSON transaction. Lines that do not
 * parse are skipped and counted.
 * @param {string} text
 * @returns {{traces: object[], skipped: number}}
 */
export function parseTraces(text) {
  const out = [];
  let skipped = 0;
  const src = String(text || "").trim();
  if (!src) {
    return { traces: out, skipped };
  }
  if (src.startsWith("[")) {
    try {
      const list = JSON.parse(src);
      (Array.isArray(list) ? list : []).forEach((t, i) =>
        out.push(normalizeTrace(t, i)),
      );
      return { traces: out, skipped };
    } catch {
      return { traces: out, skipped: 1 };
    }
  }
  for (const line of src.split(/\r?\n/)) {
    if (!line.trim()) {
      continue;
    }
    try {
      out.push(normalizeTrace(JSON.parse(line), out.length));
    } catch {
      skipped++;
    }
  }
  return { traces: out, skipped };
}

/**
 * Event-by-event differences between two event lists, ignoring ms and
 * waitedMs (as hook-107 compares Node and PHP traces).
 * @param {object[]} a
 * @param {object[]} b
 * @returns {Array<{i: number, a: object, b: object, same: boolean, fields: string[]}>}
 *   fields names what differs; "onlyA" / "onlyB" when one list is shorter
 */
export function diffTraces(a, b) {
  const len = Math.max(a.length, b.length);
  const rows = [];
  for (let i = 0; i < len; i++) {
    const x = a[i];
    const y = b[i];
    if (!x || !y) {
      rows.push({
        i,
        a: x,
        b: y,
        same: false,
        fields: [x ? "onlyA" : "onlyB"],
      });
      continue;
    }
    const keys = [...new Set([...Object.keys(x), ...Object.keys(y)])].filter(
      (k) => !TRACE_TIMING_FIELDS.includes(k),
    );
    const fields = keys.filter(
      (k) => JSON.stringify(x[k]) !== JSON.stringify(y[k]),
    );
    rows.push({ i, a: x, b: y, same: fields.length === 0, fields });
  }
  return rows;
}

/**
 * The lane an event is drawn in: request, hook, lock, or its storage scope.
 * @param {object} e
 * @returns {string}
 */
export function laneOf(e) {
  if (e.kind === "request" || e.kind === "response") {
    return "request";
  }
  if (e.kind === "hook" || e.kind === "lock") {
    return e.kind;
  }
  return TRACE_SCOPES.includes(e.scope) ? e.scope : "site";
}

/**
 * Lock spans: each acquired event paired with the next release of the same
 * scope and path, as { from, to } event indexes.
 * @param {object[]} events
 * @returns {Array<{from: number, to: number}>}
 */
export function lockSpans(events) {
  const spans = [];
  const open = {};
  events.forEach((e, i) => {
    if (e.kind !== "lock") {
      return;
    }
    const key = `${e.scope}|${e.path || ""}`;
    if (e.lock === "acquired") {
      open[key] = i;
    } else if (e.lock === "released" && open[key] !== undefined) {
      spans.push({ from: open[key], to: i });
      delete open[key];
    }
  });
  return spans;
}

/** whether an event stopped something: a veto, or a refused write */
export function isStop(e) {
  return (e.kind === "hook" && e.result === "veto") || e.result === "refused";
}
