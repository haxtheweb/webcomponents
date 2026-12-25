/**
 * Copyright 2026 djfusco
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 *
 * Ported from labs/shared/hax-lab.js in
 * https://github.com/djfusco/cyber-hax-kit (Apache-2.0).
 *
 * The page's side of the hax-lab postMessage protocol, version 1
 * (https://github.com/haxtheweb/lab-schema, SPEC.md). Invariants:
 * - messages go only to the lab's one origin, never "*", and are taken only
 *   from that origin and that frame's window;
 * - every message is checked strictly: unknown types are dropped, unknown
 *   fields left out, and a known field of the wrong type drops the message;
 * - text is plain text, stripped and capped (LIMITS). It is untrusted: show
 *   it as text, never as markup;
 * - no message can carry AI settings, keys, progress or answers to the lab;
 * - a message can never change who is talking to whom.
 */
export const PROTOCOL = "hax-lab";
export const VERSION = 1;
export const RESULTS = Object.freeze(["met", "partly", "not_yet"]);
export const THEMES = Object.freeze(["light", "dark"]);

/** Size caps, in characters unless named otherwise. */
export const LIMITS = Object.freeze({
  goals: 50, // goals in a ready message
  goalId: 64,
  goalLabel: 200,
  items: 200, // entries in evidence.commands and evidence.queries (the newest are kept)
  item: 2000, // one command or query
  notes: 20000, // evidence.notes
  evidence: 60000, // all evidence text together
  outcomeEvidence: 1000, // outcome.evidence
  learner: 128,
  locale: 35,
  height: 10000, // pixels, for resize
});

// Which side may send which type, and the fields each type carries.
const FROM_LAB = Object.freeze({
  ready: ["goals"],
  resize: ["height"],
  outcome: ["goal", "result", "evidence"],
  evidence: ["request", "commands", "queries", "notes"],
});
const FROM_HOST = Object.freeze({
  context: ["theme", "locale", "learner"],
  "request-evidence": ["request"],
});

const GOAL_ID = /^[A-Za-z0-9][A-Za-z0-9_.-]*$/;
const LEARNER = /^[A-Za-z0-9_.:-]+$/;
const LOCALE = /^[A-Za-z]{2,3}(?:-[A-Za-z0-9]{1,8}){0,4}$/;
// The id that ties an evidence answer to its request: short, random, plain.
const REQUEST_ID = /^[A-Za-z0-9_-]{8,64}$/;
// C0 controls except tab and newline, DEL, C1 controls; the bidi marks,
// overrides and isolates (ALM, LRM, RLM, LRE to RLO, LRI to PDI) that can
// make text read differently than it is; the zero-width characters (ZWSP,
// ZWNJ, ZWJ, word joiner, BOM); and the Unicode line and paragraph separators.
const CONTROL =
  // eslint-disable-next-line no-control-regex
  /[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u061c\u200b-\u200f\u2028-\u202e\u2060\u2066-\u2069\ufeff]/g;
// half of a UTF-16 surrogate pair on its own, which no plain text carries (the lab spec strips it)
const LONE =
  /[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/g;
const LOOPBACK = new Set(["localhost", "127.0.0.1", "[::1]"]);

const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const isPlain = (v) => {
  if (!v || typeof v !== "object" || Array.isArray(v)) return false;
  const p = Object.getPrototypeOf(v);
  return p === Object.prototype || p === null;
};

/** Cut to n characters without splitting a surrogate pair. */
function cut(s, n) {
  if (s.length <= n) return s;
  let out = s.slice(0, n);
  const last = out.charCodeAt(out.length - 1);
  if (last >= 0xd800 && last <= 0xdbff) out = out.slice(0, -1);
  return out;
}

/** Plain text: control characters removed, line ends made \n, cut to max. */
export function plainText(s, max) {
  return cut(
    String(s).replace(/\r\n?/g, "\n").replace(CONTROL, "").replace(LONE, ""),
    max,
  );
}
const oneLine = (s, max) =>
  cut(
    plainText(s, max * 4)
      .replace(/[\n\t]+/g, " ")
      .trim(),
    max,
  );

/**
 * True for a serialized origin we may post to: https, or http on a loopback
 * host (for local work). Never "*", never "null", never a path.
 */
export function isOrigin(s) {
  if (typeof s !== "string" || s.length > 300) return false;
  let u;
  try {
    u = new URL(s);
  } catch {
    return false;
  }
  if (u.origin !== s) return false;
  return (
    u.protocol === "https:" ||
    (u.protocol === "http:" && LOOPBACK.has(u.hostname))
  );
}

function cleanGoals(v) {
  if (!Array.isArray(v) || v.length > LIMITS.goals) return null;
  const out = [];
  const seen = new Set();
  for (const g of v) {
    if (
      !isPlain(g) ||
      typeof g.id !== "string" ||
      !GOAL_ID.test(g.id) ||
      g.id.length > LIMITS.goalId
    )
      return null;
    // every goal has a label with something in it (the lab spec): like a bad id, a missing one drops the message
    if (typeof g.label !== "string") return null;
    const label = oneLine(g.label, LIMITS.goalLabel);
    if (!label) return null;
    if (seen.has(g.id)) continue;
    seen.add(g.id);
    out.push({ id: g.id, label });
  }
  return out;
}

/**
 * Evidence as plain text within LIMITS. Strict (the host's check of what a lab
 * sent): returns null if a field has the wrong type. Lenient (the lab's own
 * data before it is sent): wrong types are skipped instead.
 * `cut` is how many characters were left out, so a page can say so.
 */
export function cleanEvidence(v, { strict = true } = {}) {
  if (!isPlain(v))
    return strict ? null : { commands: [], queries: [], notes: "", cut: 0 };
  let dropped = 0;
  const list = (name) => {
    if (!own(v, name)) return [];
    const a = v[name];
    if (!Array.isArray(a)) return strict ? null : [];
    const strs = [];
    for (const x of a) {
      if (typeof x === "string") strs.push(x);
      else if (strict) return null;
    }
    const kept = strs.slice(-LIMITS.items);
    for (const x of strs.slice(0, strs.length - kept.length))
      dropped += x.length;
    return kept.map((x) => {
      const t = plainText(x, LIMITS.item);
      dropped += Math.max(0, x.length - t.length);
      return t;
    });
  };
  const commands = list("commands");
  const queries = list("queries");
  if (commands === null || queries === null) return null;
  let notes = "";
  if (own(v, "notes")) {
    if (typeof v.notes === "string") {
      notes = plainText(v.notes, LIMITS.notes);
      dropped += Math.max(0, v.notes.length - notes.length);
    } else if (strict) return null;
  }
  // the total cap: notes first, then the newest commands, then the newest queries
  let budget = LIMITS.evidence - notes.length;
  const fit = (items) => {
    const kept = [];
    for (let i = items.length - 1; i >= 0; i--) {
      if (items[i].length > budget) {
        for (let j = i; j >= 0; j--) dropped += items[j].length;
        break;
      }
      budget -= items[i].length;
      kept.unshift(items[i]);
    }
    return kept;
  };
  return {
    commands: fit(commands),
    queries: fit(queries),
    notes,
    cut: dropped,
  };
}

/**
 * Check one incoming message. `from` is the side that sent it: 'lab' or
 * 'host'. Returns a fresh, clean message, or null to drop it. Only known
 * fields are copied, so "__proto__" and friends never reach the caller.
 */
export function parseMessage(data, from) {
  const types = from === "lab" ? FROM_LAB : from === "host" ? FROM_HOST : null;
  if (!types || !isPlain(data)) return null;
  if (
    data.protocol !== PROTOCOL ||
    data.version !== VERSION ||
    typeof data.type !== "string" ||
    !own(types, data.type)
  )
    return null;
  const type = data.type;
  const has = (k) => own(data, k);
  const msg = { protocol: PROTOCOL, version: VERSION, type };
  switch (type) {
    case "ready": {
      if (has("goals")) {
        const goals = cleanGoals(data.goals);
        if (!goals) return null;
        msg.goals = goals;
      }
      return msg;
    }
    case "resize": {
      const h = data.height;
      if (typeof h !== "number" || !Number.isFinite(h) || h < 0) return null;
      msg.height = Math.min(Math.round(h), LIMITS.height);
      return msg;
    }
    case "outcome": {
      if (
        typeof data.goal !== "string" ||
        !GOAL_ID.test(data.goal) ||
        data.goal.length > LIMITS.goalId
      )
        return null;
      if (typeof data.result !== "string" || !RESULTS.includes(data.result))
        return null;
      msg.goal = data.goal;
      msg.result = data.result;
      if (has("evidence")) {
        if (typeof data.evidence !== "string") return null;
        msg.evidence = plainText(data.evidence, LIMITS.outcomeEvidence);
      }
      return msg;
    }
    case "evidence": {
      if (typeof data.request !== "string" || !REQUEST_ID.test(data.request))
        return null;
      msg.request = data.request;
      const picked = {};
      for (const k of ["commands", "queries", "notes"])
        if (has(k)) picked[k] = data[k];
      const ev = cleanEvidence(picked, { strict: true });
      if (!ev) return null;
      // `cut` is ours, not the lab's: how much the caps left out on arrival
      msg.commands = ev.commands;
      msg.queries = ev.queries;
      msg.notes = ev.notes;
      msg.cut = ev.cut;
      return msg;
    }
    case "context": {
      if (has("theme")) {
        if (typeof data.theme !== "string" || !THEMES.includes(data.theme))
          return null;
        msg.theme = data.theme;
      }
      if (has("locale")) {
        if (
          typeof data.locale !== "string" ||
          data.locale.length > LIMITS.locale ||
          !LOCALE.test(data.locale)
        )
          return null;
        msg.locale = data.locale;
      }
      if (has("learner")) {
        if (
          typeof data.learner !== "string" ||
          data.learner.length > LIMITS.learner ||
          !LEARNER.test(data.learner)
        )
          return null;
        msg.learner = data.learner;
      }
      return msg;
    }
    case "request-evidence":
      if (typeof data.request !== "string" || !REQUEST_ID.test(data.request))
        return null;
      msg.request = data.request;
      return msg;
  }
  return null;
}

const envelope = (type, fields = {}) => ({
  protocol: PROTOCOL,
  version: VERSION,
  type,
  ...fields,
});

/** A new request id: 16 random characters from the platform's crypto. */
function requestId(win) {
  const c = (win && win.crypto) || globalThis.crypto;
  const bytes = new Uint8Array(16);
  c.getRandomValues(bytes);
  const abc =
    "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
  let out = "";
  for (const b of bytes) out += abc[b & 63];
  return out;
}

/**
 * Start the host side for one lab iframe. Call it before the iframe loads.
 *
 *   labOrigin   the one origin the lab is on (required; the frame must have
 *               this origin, so its sandbox needs allow-scripts and
 *               allow-same-origin, on an origin other than the site's)
 *   context     { theme, locale, learner } sent after each `ready`
 *   onReady     ({ goals }) => {}: once, on the first ready
 *   onOutcome   ({ goal, result, evidence }) => {}
 *   onResize    (height) => {}: default sets the iframe's height
 *   timeoutMs   how long requestEvidence waits
 *
 * Goals are fixed by the first `ready`. A later `ready` (the lab page reloaded
 * in the frame, same origin and window) is a re-handshake: we send context
 * again but keep the first goals.
 *
 * Returns { ready, goals(), requestEvidence(), sendContext(ctx), close() }.
 * Each request-evidence carries a random `request` id, and the lab's evidence
 * must echo it. Evidence with any other id (say, a late answer to a request
 * that timed out) is dropped.
 * Evidence and outcome text is untrusted: show it with textContent only.
 */
export function connectLab(
  iframe,
  {
    labOrigin,
    context,
    onReady,
    onOutcome,
    onResize,
    timeoutMs = 5000,
    win = globalThis,
  } = {},
) {
  if (!iframe) throw new Error("hax-lab: connectLab needs the lab iframe");
  if (!isOrigin(labOrigin))
    throw new Error(
      'hax-lab: labOrigin must be one https origin (or http on localhost), never "*"',
    );
  if (
    typeof win.location === "object" &&
    win.location &&
    win.location.origin === labOrigin
  )
    throw new Error(
      "hax-lab: the lab must be on a different origin from this page",
    );
  let ctx =
    context === undefined
      ? null
      : parseMessage(envelope("context", context), "host");
  if (context !== undefined && !ctx)
    throw new Error("hax-lab: context has a field of the wrong type");
  let goals = null;
  let closed = false;
  let pending = null;
  let resolveReady;
  const ready = new Promise((r) => {
    resolveReady = r;
  });
  const frameWin = () => iframe.contentWindow;
  const post = (msg) => {
    const w = frameWin();
    if (w && !closed) w.postMessage(msg, labOrigin);
  };

  function onMessage(event) {
    if (
      closed ||
      event.origin !== labOrigin ||
      !event.source ||
      event.source !== frameWin()
    )
      return;
    // Evidence only ever answers our pending request, by its id. Check that
    // before the full cleaning, so unasked evidence costs little.
    const d = event.data;
    if (
      isPlain(d) &&
      d.type === "evidence" &&
      (!pending || d.request !== pending.id)
    )
      return;
    const msg = parseMessage(d, "lab");
    if (!msg) return;
    if (msg.type === "ready") {
      const first = goals === null;
      if (first) goals = msg.goals || [];
      if (ctx) post(ctx);
      if (first) {
        resolveReady({ goals: goals.map((g) => ({ ...g })) });
        if (typeof onReady === "function")
          onReady({ goals: goals.map((g) => ({ ...g })) });
      }
      if (pending) post(envelope("request-evidence", { request: pending.id }));
      return;
    }
    if (goals === null) return; // nothing counts before ready
    if (msg.type === "resize") {
      if (typeof onResize === "function") onResize(msg.height);
      else if (iframe.style) iframe.style.height = `${msg.height}px`;
    } else if (msg.type === "outcome") {
      if (goals.length && !goals.some((g) => g.id === msg.goal)) return;
      if (typeof onOutcome === "function")
        onOutcome({
          goal: msg.goal,
          result: msg.result,
          ...(msg.evidence !== undefined ? { evidence: msg.evidence } : {}),
        });
    } else if (msg.type === "evidence") {
      if (!pending || msg.request !== pending.id) return;
      const p = pending;
      pending = null;
      win.clearTimeout(p.timer);
      p.resolve({
        commands: msg.commands,
        queries: msg.queries,
        notes: msg.notes,
        cut: msg.cut,
      });
    }
  }
  win.addEventListener("message", onMessage);

  return {
    ready,
    goals: () => (goals ? goals.map((g) => ({ ...g })) : null),
    /** Ask the lab what the learner did. One request at a time; callers share it. */
    requestEvidence() {
      if (closed) return Promise.reject(new Error("hax-lab: closed"));
      if (pending) return pending.promise;
      let resolve, reject;
      const promise = new Promise((res, rej) => {
        resolve = res;
        reject = rej;
      });
      const timer = win.setTimeout(() => {
        if (pending && pending.promise === promise) pending = null;
        reject(new Error("hax-lab: the lab did not send evidence in time"));
      }, timeoutMs);
      pending = { id: requestId(win), promise, resolve, reject, timer };
      if (goals !== null)
        post(envelope("request-evidence", { request: pending.id }));
      return promise;
    },
    /** Send new context (for example after a theme change). */
    sendContext(next) {
      const msg = parseMessage(envelope("context", next), "host");
      if (!msg)
        throw new Error("hax-lab: context has a field of the wrong type");
      ctx = msg;
      if (goals !== null) post(ctx);
    },
    close() {
      closed = true;
      win.removeEventListener("message", onMessage);
      if (pending) {
        win.clearTimeout(pending.timer);
        pending.reject(new Error("hax-lab: closed"));
        pending = null;
      }
    },
  };
}
