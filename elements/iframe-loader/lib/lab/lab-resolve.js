/**
 * Copyright 2026 djfusco
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 *
 * Ported from elements/lab-embed/lib (resolve.js, workbench.js) in
 * https://github.com/djfusco/cyber-hax-kit (Apache-2.0).
 *
 * Where a lab lives, what it says it needs, and what its author approved.
 * No DOM. A lab with a supplier file may speak the hax-lab protocol; a plain
 * address never does.
 */
import { isOrigin } from "./lab-protocol.js";
import {
  SUPPLIER_PATH,
  approvalOf,
  isVersion,
  labRef,
  labTags,
  needsGrowth,
  needsOfLab,
  parseApproved,
  parseLabRef,
  pickLab,
  supplierSha256,
  validateSupplier,
} from "./lab-supplier.js";

// Permissions-Policy names for reaching the visitor's own computer
const LOCAL_NETWORK = "local-network-access; local-network; loopback-network";
/** The largest supplier file we read, in characters (the lab spec's 64 KB cap). */
export const SUPPLIER_MAX = 64 * 1024;
export const FETCH_TIMEOUT = 10000;
/** Frame heights we accept, in pixels. */
export const HEIGHT = Object.freeze({ min: 240, max: 2000 });

const LOOPBACK = new Set(["localhost", "127.0.0.1", "[::1]"]);
/** True when an origin's host is this computer. */
export function isLoopback(origin) {
  try {
    return LOOPBACK.has(new URL(origin).hostname);
  } catch {
    return false;
  }
}

/**
 * A lab address we may frame or fetch: https, no user name or password in
 * it, at most 2000 characters. Returns a URL or null. This refuses blob:,
 * data:, javascript: and file: addresses: a blob: URL's `origin` is its
 * creator's, so checking only the origin is not enough.
 * http on this computer (localhost, 127.0.0.1, [::1]) is for local work, so
 * it is accepted only when the page itself is on this computer: a published
 * page never reaches into the learner's machine.
 */
export function labUrl(s, { pageOrigin = "" } = {}) {
  if (typeof s !== "string" || s.length === 0 || s.length > 2000) return null;
  let u;
  try {
    u = new URL(s);
  } catch {
    return null;
  }
  if (u.protocol !== "https:" && u.protocol !== "http:") return null;
  if (u.username || u.password) return null;
  if (!isOrigin(u.origin)) return null;
  if (u.protocol === "http:" && !isLoopback(pageOrigin)) return null;
  return u;
}

/** Read a body, giving up past `max` characters. */
async function readCapped(res, max) {
  const len = Number(
    res.headers && typeof res.headers.get === "function"
      ? res.headers.get("content-length")
      : NaN,
  );
  if (Number.isFinite(len) && len > max * 4) return null;
  if (res.body && typeof res.body.getReader === "function") {
    const reader = res.body.getReader();
    const dec = new TextDecoder();
    let out = "";
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      out += dec.decode(value, { stream: true });
      if (out.length > max) {
        try {
          await reader.cancel();
        } catch {
          // gone already
        }
        return null;
      }
    }
    out += dec.decode();
    return out.length > max ? null : out;
  }
  const text = await res.text();
  return typeof text === "string" && text.length <= max ? text : null;
}

/**
 * Fetch a supplier file: no cookies, no redirects, a size cap and a time
 * limit. Returns { ok: true, file } or { ok: false, error }.
 */
export async function fetchSupplier(
  href,
  {
    fetchImpl = (...a) => globalThis.fetch(...a),
    timeoutMs = FETCH_TIMEOUT,
  } = {},
) {
  if (typeof fetchImpl !== "function")
    return { ok: false, error: "supplier-fetch" };
  const ctrl =
    typeof AbortController === "function" ? new AbortController() : null;
  const timer = ctrl ? setTimeout(() => ctrl.abort(), timeoutMs) : null;
  try {
    const res = await fetchImpl(href, {
      credentials: "omit",
      redirect: "error",
      cache: "no-cache",
      referrerPolicy: "strict-origin-when-cross-origin",
      headers: { Accept: "application/json" },
      ...(ctrl ? { signal: ctrl.signal } : {}),
    });
    if (!res || !res.ok) return { ok: false, error: "supplier-fetch" };
    const body = await readCapped(res, SUPPLIER_MAX);
    if (body === null) return { ok: false, error: "supplier-invalid" };
    let file;
    try {
      file = JSON.parse(body);
    } catch {
      // an HTML error page served as 200, say: it is not a file we could load
      return { ok: false, error: "supplier-fetch" };
    }
    return { ok: true, file };
  } catch {
    return { ok: false, error: "supplier-fetch" };
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/**
 * Check a supplier file's address against the page, fetch it and check it.
 * Returns { ok: true, url, file, checked } or { ok: false, error }.
 */
export async function loadSupplier(
  supplierUrl,
  {
    pageOrigin = "",
    fetchImpl = (...a) => globalThis.fetch(...a),
    timeoutMs,
  } = {},
) {
  if (!supplierUrl) return { ok: false, error: "no-lab" };
  const u = labUrl(supplierUrl, { pageOrigin });
  if (!u) return { ok: false, error: "bad-url" };
  if (pageOrigin && u.origin === pageOrigin)
    return { ok: false, error: "same-origin" };
  if (u.pathname !== SUPPLIER_PATH) return { ok: false, error: "supplier-url" };
  const got = await fetchSupplier(u.href, { fetchImpl, timeoutMs });
  if (!got.ok) return got;
  const checked = validateSupplier(got.file, u.href);
  if (!checked.ok)
    return {
      ok: false,
      error: "supplier-invalid",
      details: checked.errors.slice(0, 5),
    };
  return { ok: true, url: u, file: got.file, checked };
}

/** `size` from a checked lab: a capped minimum height, and an aspect ratio. */
export function sizeOf(m) {
  const s = m && m.size && typeof m.size === "object" ? m.size : {};
  const minHeight =
    Number.isInteger(s.minHeight) && s.minHeight > 0
      ? Math.min(s.minHeight, HEIGHT.max)
      : 0;
  let aspect = null;
  if (typeof s.aspect === "string") {
    const [w, h] = s.aspect.split(":").map(Number);
    if (
      Number.isInteger(w) &&
      Number.isInteger(h) &&
      w > 0 &&
      h > 0 &&
      w <= 999 &&
      h <= 999
    )
      aspect = [w, h];
  }
  return { minHeight, aspect };
}

/** What a checked lab says it needs. `known` is false when it says nothing. */
function needsFrom(m) {
  const n = needsOfLab(m);
  return {
    known: n.stated,
    network: n.network,
    localAI: n.localAI,
    camera: n.camera,
  };
}

const TIER0 = {
  mode: "plain",
  lab: "",
  ref: "",
  approvedOk: false,
  protocol: false,
  name: "",
  version: "",
  minHeight: 0,
  aspect: null,
  note: "",
  localAI: false,
  goals: [],
  needs: { known: false, network: null, localAI: false, camera: false },
};

/** A Tier 0 lab: a plain address, framed but never spoken to. */
export function resolvePlain(src, { pageOrigin = "" } = {}) {
  if (!src) return { ok: false, error: "no-lab" };
  const u = labUrl(src, { pageOrigin });
  if (!u) return { ok: false, error: "bad-url" };
  if (pageOrigin && u.origin === pageOrigin)
    return { ok: false, error: "same-origin" };
  return { ok: true, ...TIER0, labUrl: u.href, labOrigin: u.origin };
}

/**
 * A Tier 1 lab, from its supplier file. `lab` is the page's reference
 * (pickLab). The entry's addresses must be on the supplier's own origin
 * (validateSupplier), and so must the versioned URL built from its
 * `versions`: it is checked again after the version goes in.
 * `approved` is the page's approval record (a JSON string, or an object
 * from parseApproved). When it is for this lab and the lab now needs more,
 * the lab is refused ('lab-changed'): the author approves again first.
 */
export async function resolveSupplier(
  supplierUrl,
  version = "",
  {
    lab: labRef = "",
    approved = "",
    pageOrigin = "",
    fetchImpl = (...a) => globalThis.fetch(...a),
    timeoutMs,
  } = {},
) {
  if (!supplierUrl) return { ok: false, error: "no-lab" };
  // the address first, before any fetch (loadSupplier checks it again)
  const at = labUrl(supplierUrl, { pageOrigin });
  if (!at) return { ok: false, error: "bad-url" };
  if (pageOrigin && at.origin === pageOrigin)
    return { ok: false, error: "same-origin" };
  if (at.pathname !== SUPPLIER_PATH)
    return { ok: false, error: "supplier-url" };
  const want = String(version == null ? "" : version).trim();
  // a pinned version must match the spec's version pattern: no v1, latest or +build
  if (want && !isVersion(want)) return { ok: false, error: "version" };
  if (typeof labRef === "string" && labRef.trim() && !parseLabRef(labRef))
    return { ok: false, error: "lab-unknown" };
  const loaded = await loadSupplier(supplierUrl, {
    pageOrigin,
    fetchImpl,
    timeoutMs,
  });
  if (!loaded.ok) return loaded;
  const { url: u, checked } = loaded;
  const picked = pickLab(checked, labRef);
  if (!picked.ok) return { ok: false, error: picked.error };
  // from here on, every rule is about this one lab's entry
  const m = picked.lab;
  const ok =
    typeof approved === "string"
      ? parseApproved(approved)
      : approved && typeof approved === "object"
        ? approved
        : null;
  const record = ok && ok.lab === picked.ref ? ok : null;
  if (record && needsGrowth(record.needs, m, u.origin).length)
    return { ok: false, error: "lab-changed", ref: picked.ref };
  let href = m.url;
  let used = m.version;
  let note = "";
  if (want && want !== m.version) {
    if (m.versions) {
      href = m.versions.replaceAll("{version}", encodeURIComponent(want));
      used = want;
    } else {
      note = "version-unavailable";
    }
  }
  const lab = labUrl(href, { pageOrigin });
  if (!lab || lab.origin !== u.origin)
    return { ok: false, error: "supplier-invalid" };
  if (pageOrigin && lab.origin === pageOrigin)
    return { ok: false, error: "same-origin" };
  const needs = needsFrom(m);
  return {
    ok: true,
    mode: "supplier",
    lab: m.id,
    ref: picked.ref,
    supplierName: String(checked.identity.name).trim().slice(0, 60),
    machineName: checked.identity.machineName,
    // the author approved this lab, and it asks for no more than they did
    approvedOk: !!record,
    protocol: Array.isArray(m.protocol) && m.protocol.includes(1),
    labUrl: lab.href,
    labOrigin: lab.origin,
    name: String(m.name).trim().slice(0, 120),
    version: used,
    // the version the needs describe: a supplier file describes the current version only
    currentVersion: m.version,
    ...sizeOf(m),
    note,
    localAI: needs.localAI,
    needs,
    goals: Array.isArray(m.goals)
      ? m.goals.map((g) => ({ id: g.id, label: String(g.label).slice(0, 200) }))
      : [],
  };
}

/** Errors that never fall back to a plain embed: the author must act first. */
const NO_FALLBACK = new Set(["lab-changed"]);

/**
 * The lab for an element's settings. A supplier file wins. If there is
 * none, or it fails, a plain `src` gives Tier 0, with `fallbackFrom` saying
 * why the file was not used; except when the lab changed since the author
 * approved it, which is never loaded another way. Never throws.
 */
export async function resolveLab(
  { supplier = "", lab = "", version = "", src = "", approved = "" } = {},
  opts = {},
) {
  if (!supplier && !src) return { ok: false, error: "no-lab" };
  if (!supplier) return resolvePlain(src, opts);
  const r = await resolveSupplier(supplier, version, {
    ...opts,
    lab,
    approved,
  });
  if (r.ok || !src || NO_FALLBACK.has(r.error)) return r;
  const plain = resolvePlain(src, opts);
  return plain.ok
    ? { ...plain, fallbackFrom: r.error }
    : { ...plain, supplierError: r.error };
}

/** What the lab says it needs, for the needs panel. */
export function needsOf(resolved) {
  const n = (resolved && resolved.needs) || {
    known: false,
    network: null,
    localAI: false,
    camera: false,
  };
  const origin = resolved ? resolved.labOrigin : "";
  const network =
    n.network === null
      ? null
      : n.network.map((x) =>
          x === "self"
            ? { self: true, origin }
            : { self: x === origin, origin: x },
        );
  const others = network ? network.filter((x) => !x.self) : [];
  return {
    known: n.known,
    network,
    others: others.map((x) => x.origin),
    localAI: n.localAI === true,
    camera: n.camera === true,
    onlySelf:
      n.known &&
      network !== null &&
      others.length === 0 &&
      n.localAI !== true &&
      n.camera !== true,
  };
}

/** The lab URL with ?hax-lab-host=<our origin>, so the lab knows whom to talk to. */
export function withHost(href, hostOrigin) {
  const u = new URL(href);
  u.searchParams.set("hax-lab-host", hostOrigin);
  return u.href;
}

/**
 * What a lab's frame loads and may use. A lab from a supplier file that
 * speaks the protocol is told the page's origin, and may ask to reach this
 * computer when it says it needs a local AI. A plain address is told
 * nothing, and may ask only when the author allowed it (localNetwork).
 */
export function frameAttributes(lab, { pageOrigin, localNetwork = false }) {
  const speaks = lab.mode === "supplier" && lab.protocol === true;
  const local = speaks
    ? lab.localAI === true
    : lab.mode === "plain" && localNetwork === true;
  return {
    speaks,
    src: speaks ? withHost(lab.labUrl, pageOrigin) : lab.labUrl,
    allow: local ? `clipboard-write; ${LOCAL_NETWORK}` : "clipboard-write",
  };
}

/** A lab's resize request, kept inside HEIGHT. */
export const clampHeight = (h) =>
  Math.max(HEIGHT.min, Math.min(Number(h) || 0, HEIGHT.max));

/**
 * Check the block's lab for its author. Returns { ok: false, error } or
 * { ok: true, supplier, identity, origin, sha256, labs, chosen, status, changes }:
 *   labs     every lab in the file: { id, ref, name, description, tags, cost, needs, protocol }
 *   chosen   the reference the block uses now ('' when the file can't say which)
 *   status   'new' (never approved), 'approved', or 'grew' (approve again)
 *   changes  for 'grew': what it now needs more of
 */
export async function checkForWorkbench(
  { supplier = "", lab = "", approved = "" } = {},
  {
    pageOrigin = "",
    fetchImpl = (...a) => globalThis.fetch(...a),
    timeoutMs,
  } = {},
) {
  const at = labUrl(supplier, { pageOrigin });
  if (!at) return { ok: false, error: supplier ? "bad-url" : "no-lab" };
  const ref = typeof lab === "string" ? lab.trim() : "";
  const loaded = await loadSupplier(at.href, {
    pageOrigin,
    fetchImpl,
    timeoutMs,
  });
  if (!loaded.ok) return { ok: false, error: loaded.error };
  const { checked, url } = loaded;
  const origin = url.origin;
  const sha256 = await supplierSha256(loaded.file);
  const record = parseApproved(typeof approved === "string" ? approved : "");
  const picked = pickLab(checked, ref);
  const labs = checked.labs.map((l) => {
    const r = labRef(checked.identity.machineName, l.id);
    const n = needsOfLab(l);
    // as resolve.js keeps them, for needsOf and the needs panel
    const needs = {
      known: n.stated,
      network: n.network,
      localAI: n.localAI,
      camera: n.camera,
    };
    return {
      id: l.id,
      ref: r,
      name: String(l.name).trim().slice(0, 120),
      description:
        typeof l.description === "string"
          ? l.description.trim().slice(0, 500)
          : "",
      ...labTags(l, origin),
      needs,
      protocol: Array.isArray(l.protocol) && l.protocol.includes(1),
      minHeight: sizeOf(l).minHeight,
    };
  });
  let status = "new";
  let changes = [];
  if (picked.ok && record && record.lab === picked.ref) {
    changes = needsGrowth(record.needs, picked.lab, origin);
    if (
      !record.protocol.includes(1) &&
      Array.isArray(picked.lab.protocol) &&
      picked.lab.protocol.includes(1)
    )
      changes.push({ what: "protocol" });
    status = changes.length ? "grew" : "approved";
  }
  return {
    ok: true,
    supplier: url.href,
    identity: {
      name: String(checked.identity.name).trim().slice(0, 60),
      machineName: checked.identity.machineName,
      // where cost levels are explained: an https link the file was checked for
      plans:
        typeof checked.identity.plans === "string"
          ? checked.identity.plans
          : "",
    },
    origin,
    sha256,
    labs,
    chosen: picked.ok ? picked.ref : "",
    chosenError: picked.ok ? "" : picked.error,
    status,
    changes,
    // kept for approvalFor; not shown
    _checked: checked,
  };
}

/**
 * What to store when the author approves the lab `ref` from a check: the
 * supplier file's address, the reference, and the approval record (JSON).
 * Returns null when the check doesn't list that lab.
 */
export function approvalFor(check, ref) {
  if (!check || check.ok !== true) return null;
  const p = pickLab(check._checked, ref);
  if (!p.ok) return null;
  return {
    supplier: check.supplier,
    lab: p.ref,
    approved: JSON.stringify(approvalOf(p.ref, p.lab, check.sha256)),
  };
}
