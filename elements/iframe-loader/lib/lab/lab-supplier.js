/**
 * Copyright 2026 djfusco
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 *
 * Ported from labs/shared/lab-supplier.js in
 * https://github.com/djfusco/cyber-hax-kit (Apache-2.0).
 *
 * Reads a lab supplier file, /.well-known/lab-supplier.json, version 1 of the
 * HAX lab spec (https://github.com/haxtheweb/lab-schema). Everything a page
 * would load (a lab's url, versions and icon, and the supplier's icon) is on
 * the supplier's own origin, and its machineName is that origin's host.
 */
import { isOrigin } from "./lab-protocol.js";

/** Where a lab supplier serves its file. */
export const SUPPLIER_PATH = "/.well-known/lab-supplier.json";
/** The supplier file version we write and read. */
export const LAB_SUPPLIER_VERSION = 1;
/** The most labs one supplier file may list (the spec's maxItems). */
export const LABS_MAX = 100;
/** The most goals one lab may list. */
export const GOALS_MAX = 50;
/** The cost levels: never a price. */
export const COSTS = Object.freeze(["free", "free-with-upgrades", "paid"]);
/** The most entries needs.network may list: a lab that talks to more should say so another way. */
export const NETWORK_MAX = 20;
/** A lab id: lower case letters, digits and dashes. */
export const LAB_ID = /^[a-z0-9][a-z0-9-]{0,63}$/;
/** A supplier's machineName: a lower case host name, no port. */
export const MACHINE_NAME = /^[a-z0-9](?:[a-z0-9.-]{0,251}[a-z0-9])?$/;
const GOAL_ID = /^[A-Za-z0-9][A-Za-z0-9_.-]{0,63}$/;
/** A version, as the spec's pattern: three numbers and an optional pre-release tag, at most 40 characters. */
export const VERSION_PATTERN = /^[0-9]+\.[0-9]+\.[0-9]+(?:-[0-9A-Za-z.-]+)?$/;
export const VERSION_MAX = 40;
export const isVersion = (v) =>
  typeof v === "string" && v.length <= VERSION_MAX && VERSION_PATTERN.test(v);
const SPDX = /^[A-Za-z0-9][A-Za-z0-9.+-]*$/;
// control (C0 including tab and newline, DEL, C1), bidi and zero-width characters, and the line separators
const NOT_PLAIN =
  // eslint-disable-next-line no-control-regex
  /[\u0000-\u001f\u007f-\u009f\u061c\u200b-\u200f\u2028-\u202e\u2060\u2066-\u2069\ufeff]/;
const LOOPBACK = new Set(["localhost", "127.0.0.1", "[::1]"]);
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const isObj = (v) => !!v && typeof v === "object" && !Array.isArray(v);
const str = (v, max) =>
  typeof v === "string" && v.trim().length > 0 && v.length <= max;
/** One line of plain text with something in it: no control, bidi or zero-width characters. */
// caps count UTF-16 code units (String length), as hax-lab.js does
const LONE =
  /[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/;
const line = (v, max) => str(v, max) && !NOT_PLAIN.test(v) && !LONE.test(v);
const unique = (list) => new Set(list).size === list.length;

function parseUrl(s) {
  if (typeof s !== "string" || s.length > 2000) return null;
  try {
    return new URL(s);
  } catch {
    return null;
  }
}

const onLoopback = (u) => u.protocol === "http:" && LOOPBACK.has(u.hostname);

/** An IPv4 address on this computer or a local network: unspecified, private, loopback, shared, link-local, multicast, reserved and broadcast. */
function localV4(a, b) {
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    a >= 224
  );
}

/** The 8 groups of an IPv6 address as the URL parser writes it (lower case hex, :: once), or null. */
function v6Groups(h) {
  if (!/^[0-9a-f:]+$/.test(h)) return null;
  const [head, tail, more] = h.split("::");
  if (more !== undefined) return null;
  const part = (x) => (x ? x.split(":").map((g) => parseInt(g, 16)) : []);
  const left = part(head);
  const right = tail === undefined ? [] : part(tail);
  const fill = tail === undefined ? 0 : 8 - left.length - right.length;
  const groups = [...left, ...Array(Math.max(fill, 0)).fill(0), ...right];
  return groups.length === 8 &&
    groups.every((g) => Number.isInteger(g) && g >= 0 && g <= 0xffff)
    ? groups
    : null;
}

/** The IPv4 address whose first two bytes are this IPv6 group, as local or not (the range checks need only those). */
const embeddedLocal = (hi) => localV4(hi >> 8, hi & 255);

/**
 * True when a host is this computer or a local network: localhost (and
 * *.localhost, *.local, with or without a trailing dot), the local IPv4
 * ranges (localV4), and in IPv6: unspecified, loopback, unique-local,
 * link-local, site-local and multicast, any IPv4-mapped address, and the
 * IPv4-compatible, NAT64 (64:ff9b::/96) and 6to4 (2002::/16) forms of a
 * local IPv4 address. needs.network lists internet origins only: reaching
 * the learner's computer is needs.localAI. Kept in step with isLocalHost in
 * the lab spec's rules.mjs (test/lab-schema.test.js checks both).
 */
export function isLocalHost(hostname) {
  // trailing dots trimmed without a regex, so a long run of dots stays linear
  let h = String(hostname).toLowerCase();
  let end = h.length;
  while (end > 0 && h[end - 1] === ".") end--;
  h = h.slice(0, end);
  if (h === "localhost" || h.endsWith(".localhost") || h.endsWith(".local"))
    return true;
  const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(h);
  if (m) return localV4(Number(m[1]), Number(m[2]));
  if (!(h.startsWith("[") && h.endsWith("]"))) return false;
  const g = v6Groups(h.slice(1, -1));
  if (!g) return true; // not an address we can read: never an internet origin
  const zero = (from, to) => g.slice(from, to).every((x) => x === 0);
  if (zero(0, 8) || (zero(0, 7) && g[7] === 1)) return true; // :: and ::1
  if ((g[0] & 0xfe00) === 0xfc00) return true; // unique-local fc00::/7
  if ((g[0] & 0xffc0) === 0xfe80 || (g[0] & 0xffc0) === 0xfec0) return true; // link-local, site-local
  if ((g[0] & 0xff00) === 0xff00) return true; // multicast
  if (zero(0, 5) && g[5] === 0xffff) return true; // IPv4-mapped ::ffff:a.b.c.d
  if (zero(0, 6)) return embeddedLocal(g[6]); // IPv4-compatible ::a.b.c.d
  if (g[0] === 0x64 && g[1] === 0xff9b && zero(2, 6))
    return embeddedLocal(g[6]); // NAT64
  if (g[0] === 0x2002) return embeddedLocal(g[1]); // 6to4
  return false;
}

/** isLocalHost for an origin. False for anything that is not a URL. */
export function isLocalOrigin(origin) {
  try {
    return isLocalHost(new URL(origin).hostname);
  } catch {
    return false;
  }
}

/**
 * An address: https, no user name or password; http on this computer only
 * when the supplier file is too (`local`).
 */
function addressOk(u, local) {
  if (!u || u.username || u.password) return false;
  if (u.protocol === "https:") return isOrigin(u.origin);
  return local && onLoopback(u);
}

/** A reference link: any https address (http on this computer only from a local supplier file). */
function checkLink(field, value, { bad, local }) {
  if (!addressOk(parseUrl(value), local))
    bad(
      `${field} must be an https URL${local ? " (or http on this computer)" : ""}`,
    );
}

/** One lab entry. `at` prefixes field names in messages, such as "labs[0].". */
function checkLab(m, { at, origin, local, bad }) {
  if (!isObj(m))
    return bad(
      at ? `${at.slice(0, -1)} must be an object` : "the lab must be an object",
    );
  if (!(typeof m.id === "string" && LAB_ID.test(m.id)))
    bad(`${at}id must be lower case letters, digits and dashes`);
  if (!line(m.name, 120))
    bad(`${at}name is required: one line of plain text, up to 120 characters`);
  if (own(m, "description") && !line(m.description, 500))
    bad(
      `${at}description must be one line of plain text, up to 500 characters`,
    );
  if (!isVersion(m.version))
    bad(`${at}version must look like 1.2.0 (up to ${VERSION_MAX} characters)`);

  // what gets loaded: on the supplier's own origin
  const sameOrigin = (field, value) => {
    const u = parseUrl(value);
    if (!u) return bad(`${at}${field} must be an absolute URL`);
    if (origin && u.origin !== origin)
      bad(
        `${at}${field} must be on the supplier's own origin (${origin}), got ${u.origin}`,
      );
    else if (!addressOk(u, local))
      bad(`${at}${field} must be an https URL, with no user name or password`);
  };
  sameOrigin("url", m.url);
  if (own(m, "icon")) sameOrigin("icon", m.icon);
  if (own(m, "versions")) {
    if (typeof m.versions !== "string" || !m.versions.includes("{version}"))
      bad(`${at}versions must be a URL with {version} in it`);
    // checked with a version in place, the way a lab block builds it
    // (a valid one only: encodeURIComponent throws on half a surrogate pair)
    else
      sameOrigin(
        "versions",
        m.versions.replaceAll(
          "{version}",
          encodeURIComponent(isVersion(m.version) ? m.version : "0.0.0"),
        ),
      );
  }

  // reference links: kit-schema lineage shapes, any https address
  if (own(m, "author")) {
    if (!isObj(m.author) || !line(m.author.name, 200))
      bad(`${at}author must be { name, url }, the name one line of plain text`);
    else if (own(m.author, "url"))
      checkLink(`${at}author.url`, m.author.url, { bad, local });
  }
  if (own(m, "license")) {
    if (
      !isObj(m.license) ||
      !(
        typeof m.license.id === "string" &&
        m.license.id.length <= 100 &&
        SPDX.test(m.license.id)
      )
    )
      bad(
        `${at}license must be { id, url }, the id an SPDX identifier such as Apache-2.0`,
      );
    else if (own(m.license, "url"))
      checkLink(`${at}license.url`, m.license.url, { bad, local });
  }

  if (own(m, "size")) {
    const s = m.size;
    if (!isObj(s)) bad(`${at}size must be an object`);
    else {
      if (
        own(s, "minHeight") &&
        !(
          Number.isInteger(s.minHeight) &&
          s.minHeight > 0 &&
          s.minHeight <= 10000
        )
      )
        bad(`${at}size.minHeight must be a whole number of pixels`);
      if (
        own(s, "aspect") &&
        !(
          typeof s.aspect === "string" &&
          /^[1-9][0-9]{0,2}:[1-9][0-9]{0,2}$/.test(s.aspect)
        )
      )
        bad(`${at}size.aspect must look like 16:9`);
    }
  }
  if (own(m, "needs")) {
    const n = m.needs;
    if (!isObj(n)) bad(`${at}needs must be an object`);
    else {
      if (
        own(n, "network") &&
        !(
          Array.isArray(n.network) &&
          n.network.every((x) => x === "self" || isOrigin(x))
        )
      )
        bad(`${at}needs.network must list "self" or origins`);
      else if (own(n, "network") && n.network.length > NETWORK_MAX)
        bad(`${at}needs.network lists at most ${NETWORK_MAX} entries`);
      else if (own(n, "network") && !unique(n.network))
        bad(`${at}needs.network lists an entry twice`);
      else if (
        own(n, "network") &&
        n.network.some(
          (x) => x !== "self" && (!x.startsWith("https:") || isLocalOrigin(x)),
        )
      )
        bad(
          `${at}needs.network must list internet origins (https, not this computer or a private network; that is needs.localAI)`,
        );
      for (const k of ["localAI", "camera"])
        if (own(n, k) && typeof n[k] !== "boolean")
          bad(`${at}needs.${k} must be true or false`);
    }
  }
  if (!(
    Array.isArray(m.protocol) &&
    m.protocol.length &&
    m.protocol.every((v) => Number.isInteger(v) && v > 0)
  ))
    bad(`${at}protocol must list the protocol versions, such as [1]`);
  else if (!unique(m.protocol)) bad(`${at}protocol lists a version twice`);
  if (own(m, "goals")) {
    if (!Array.isArray(m.goals)) bad(`${at}goals must be a list`);
    else if (m.goals.length > GOALS_MAX)
      bad(`${at}goals lists at most ${GOALS_MAX} goals`);
    else {
      const seen = new Set();
      m.goals.forEach((g, i) => {
        if (!isObj(g) || typeof g.id !== "string" || !GOAL_ID.test(g.id))
          return bad(`${at}goals[${i}].id is not a goal id`);
        if (!line(g.label, 200))
          bad(
            `${at}goals[${i}].label is required: one line of plain text, up to 200 characters`,
          );
        if (seen.has(g.id)) bad(`${at}goals[${i}].id ${g.id} is listed twice`);
        seen.add(g.id);
      });
    }
  }
}

/** The identity block: who the supplier is. Its machineName is the host the file is served from. */
function checkIdentity(id, { where, origin, local, bad }) {
  if (!isObj(id))
    return bad("identity must be { name, machineName, owner, ... }");
  if (!line(id.name, 60))
    bad(
      "identity.name is required: one line of plain text, up to 60 characters",
    );
  if (!(
    typeof id.machineName === "string" && MACHINE_NAME.test(id.machineName)
  ))
    bad("identity.machineName must be a lower case host name");
  else if (where && id.machineName !== where.hostname)
    bad(
      `identity.machineName must be ${where.hostname}, the host this file is served from`,
    );
  if (!line(id.owner, 200))
    bad(
      "identity.owner is required: one line of plain text, up to 200 characters",
    );
  if (own(id, "description") && !line(id.description, 280))
    bad(
      "identity.description must be one line of plain text, up to 280 characters",
    );
  if (own(id, "author") && id.author !== null && !line(id.author, 200))
    bad(
      "identity.author must be one line of plain text, up to 200 characters, or null",
    );
  if (own(id, "icon") && id.icon !== null) {
    const u = parseUrl(id.icon);
    if (!u) bad("identity.icon must be an absolute URL, or null");
    else if (origin && u.origin !== origin)
      bad(
        `identity.icon must be on the supplier's own origin (${origin}), got ${u.origin}`,
      );
    else if (!addressOk(u, local))
      bad("identity.icon must be an https URL, with no user name or password");
  }
  for (const k of ["url", "source", "terms", "privacy", "plans"]) {
    if (own(id, k) && id[k] !== null)
      checkLink(`identity.${k}`, id[k], { bad, local });
  }
}

/**
 * Check a supplier file, given the address it was fetched from, which must
 * end in SUPPLIER_PATH. Returns { ok, errors, labs, identity, default }.
 * Fields it doesn't know are ignored, as the spec says a lab block does.
 */
export function validateSupplier(m, fileUrl) {
  const errors = [];
  const bad = (s) => errors.push(s);
  const none = { identity: null, default: "" };
  const done = (labs, extra = {}) => {
    const ok = errors.length === 0;
    return { ok, errors, labs: ok ? labs : [], ...none, ...(ok ? extra : {}) };
  };
  if (!isObj(m))
    return {
      ok: false,
      errors: ["the supplier file must be a JSON object"],
      labs: [],
      ...none,
    };
  const where = parseUrl(fileUrl);
  const origin =
    where && isOrigin(where.origin) && !where.username && !where.password
      ? where.origin
      : "";
  const local = !!origin && onLoopback(where);
  if (!origin)
    return {
      ok: false,
      errors: [
        "the supplier file's own address must be https (or http on this computer)",
      ],
      labs: [],
      ...none,
    };

  if (where.pathname !== SUPPLIER_PATH) {
    bad(`the supplier file must be served at ${SUPPLIER_PATH}`);
    return done([]);
  }

  if (m.labSupplier !== LAB_SUPPLIER_VERSION)
    bad(`labSupplier must be ${LAB_SUPPLIER_VERSION}`);
  checkIdentity(m.identity, { where, origin, local, bad });
  if (!Array.isArray(m.labs) || m.labs.length === 0) {
    bad("labs must list at least one lab");
    return done([]);
  }
  if (m.labs.length > LABS_MAX) {
    bad(`labs lists at most ${LABS_MAX} labs`);
    return done([]);
  }
  const ids = new Set();
  m.labs.forEach((lab, i) => {
    checkLab(lab, { at: `labs[${i}].`, origin, local, bad });
    if (isObj(lab) && typeof lab.id === "string") {
      if (ids.has(lab.id)) bad(`labs[${i}].id ${lab.id} is listed twice`);
      ids.add(lab.id);
    }
  });
  if (
    own(m, "default") &&
    !(
      typeof m.default === "string" &&
      LAB_ID.test(m.default) &&
      ids.has(m.default)
    )
  )
    bad("default must be the id of one of labs");
  const identity = isObj(m.identity) ? m.identity : null;
  return done(m.labs.slice(), {
    identity,
    default: typeof m.default === "string" ? m.default : "",
  });
}

/**
 * A lab reference as a site stores it: `<supplier machineName>#<id>`.
 * Returns { machineName, id }, or null when it isn't one.
 */
export function parseLabRef(s) {
  if (typeof s !== "string" || s.length > 400) return null;
  const v = s.trim();
  if (!v) return null;
  const hash = v.indexOf("#");
  if (hash === -1) return null;
  const machineName = v.slice(0, hash);
  const id = v.slice(hash + 1);
  return MACHINE_NAME.test(machineName) && LAB_ID.test(id)
    ? { machineName, id }
    : null;
}

/** The reference a Workbench stores for a lab: `<machineName>#<id>`. */
export const labRef = (machineName, id) => `${machineName}#${id}`;

/**
 * The lab a page asked for, from a checked supplier file (validateSupplier).
 * `ref` is the page's reference:
 * - `<machineName>#<id>`: the machineName must be the file's, and the id
 *   listed. Never a guess.
 * - empty (a page saved without an id): the file's `default`; with none, the
 *   only lab when one is listed.
 * Returns { ok: true, lab, ref } or { ok: false, error } with 'lab-needed',
 * 'lab-unknown' or 'lab-other-supplier'.
 */
export function pickLab(checked, ref = "") {
  const list = checked && Array.isArray(checked.labs) ? checked.labs : [];
  const machineName =
    checked && checked.identity ? checked.identity.machineName : "";
  const found = (id) => {
    const lab = list.find((l) => l && l.id === id);
    return lab
      ? { ok: true, lab, ref: labRef(machineName, lab.id) }
      : { ok: false, error: "lab-unknown" };
  };
  const want = typeof ref === "string" ? ref.trim() : "";
  if (!want) {
    if (checked && checked.default) return found(checked.default);
    return list.length === 1
      ? found(list[0].id)
      : { ok: false, error: "lab-needed" };
  }
  const r = parseLabRef(want);
  if (!r) return { ok: false, error: "lab-unknown" };
  if (r.machineName !== machineName)
    return { ok: false, error: "lab-other-supplier" };
  return found(r.id);
}

// ------------------------------------------------------------- approval

/**
 * What a checked lab says it needs, as a lab block reads it. `stated` is
 * false when it says nothing; `network` is null when it doesn't list one.
 */
export function needsOfLab(lab) {
  const n = lab && isObj(lab.needs) ? lab.needs : null;
  if (!n)
    return { stated: false, network: null, localAI: false, camera: false };
  const network = Array.isArray(n.network)
    ? [...new Set(n.network.filter((x) => typeof x === "string"))].slice(
        0,
        NETWORK_MAX,
      )
    : null;
  return {
    stated: true,
    network,
    localAI: n.localAI === true,
    camera: n.camera === true,
  };
}

/** The largest `approved` record we read, in characters. */
export const APPROVED_MAX = 4096;

/**
 * The record a Workbench stores when the author approves a lab: the lab's
 * reference, the supplier file's SHA-256, and the lab's needs and protocol
 * as they were approved. Returns a plain object, ready for JSON.
 */
export function approvalOf(ref, lab, sha256) {
  const n = lab && isObj(lab.needs) ? lab.needs : null;
  const needs = n
    ? {
        ...(Array.isArray(n.network)
          ? { network: needsOfLab(lab).network }
          : {}),
        ...(n.localAI === true ? { localAI: true } : {}),
        ...(n.camera === true ? { camera: true } : {}),
      }
    : null;
  return {
    lab: ref,
    sha256: typeof sha256 === "string" ? sha256 : "",
    needs,
    protocol:
      Array.isArray(lab && lab.protocol) && lab.protocol.includes(1) ? [1] : [],
  };
}

/**
 * Read an `approved` attribute. Anything that isn't a record we wrote is
 * treated as no approval (null), so the page asks, as one with none does.
 */
export function parseApproved(s) {
  if (typeof s !== "string" || !s.trim() || s.length > APPROVED_MAX)
    return null;
  let v;
  try {
    v = JSON.parse(s);
  } catch {
    return null;
  }
  if (!isObj(v) || typeof v.lab !== "string" || !parseLabRef(v.lab))
    return null;
  const sha256 =
    typeof v.sha256 === "string" && /^[0-9a-f]{64}$/.test(v.sha256)
      ? v.sha256
      : "";
  let needs = null;
  if (isObj(v.needs)) {
    const n = v.needs;
    if (
      own(n, "network") &&
      !(
        Array.isArray(n.network) &&
        n.network.length <= NETWORK_MAX &&
        n.network.every((x) => typeof x === "string" && x.length <= 2000)
      )
    )
      return null;
    needs = {
      ...(own(n, "network") ? { network: [...new Set(n.network)] } : {}),
      ...(n.localAI === true ? { localAI: true } : {}),
      ...(n.camera === true ? { camera: true } : {}),
    };
  } else if (v.needs !== null && v.needs !== undefined) return null;
  const protocol =
    Array.isArray(v.protocol) && v.protocol.includes(1) ? [1] : [];
  return { lab: v.lab.trim(), sha256, needs, protocol };
}

/**
 * How a lab's current needs grew past what was approved: a list of
 * { what, origin? }, empty when they ask for no more. `origin` is the
 * supplier's, so "self" and the origin itself are the same entry.
 *   network       a new origin
 *   network-unstated  the lab no longer lists its network (not stated is more than any list)
 *   localAI, camera   turned true
 */
export function needsGrowth(approvedNeeds, lab, origin) {
  const now = needsOfLab(lab);
  const was =
    approvedNeeds === null || approvedNeeds === undefined
      ? { stated: false, network: null, localAI: false, camera: false }
      : {
          stated: true,
          network: Array.isArray(approvedNeeds.network)
            ? approvedNeeds.network
            : null,
          localAI: approvedNeeds.localAI === true,
          camera: approvedNeeds.camera === true,
        };
  const out = [];
  const norm = (x) => (x === "self" ? origin : x);
  if (was.network !== null) {
    if (now.network === null) out.push({ what: "network-unstated" });
    else {
      const had = new Set(was.network.map(norm));
      for (const o of new Set(now.network.map(norm)))
        if (!had.has(o)) out.push({ what: "network", origin: o });
    }
  }
  if (now.localAI && !was.localAI) out.push({ what: "localAI" });
  if (now.camera && !was.camera) out.push({ what: "camera" });
  return out;
}

// ------------------------------------------------------------- the hash

/**
 * RFC 8785 (JCS) canonical JSON: object keys sorted by UTF-16 code units,
 * no spaces, strings and numbers as JSON.stringify writes them (which is
 * what JCS specifies for values that came from JSON.parse).
 */
export function canonicalJson(v) {
  if (v === null || typeof v === "boolean") return JSON.stringify(v);
  if (typeof v === "number") {
    if (!Number.isFinite(v))
      throw new Error("canonical JSON has no NaN or Infinity");
    return JSON.stringify(v);
  }
  if (typeof v === "string") return JSON.stringify(v);
  if (Array.isArray(v)) return `[${v.map(canonicalJson).join(",")}]`;
  if (isObj(v)) {
    const keys = Object.keys(v)
      .filter((k) => v[k] !== undefined)
      .sort();
    return `{${keys.map((k) => `${JSON.stringify(k)}:${canonicalJson(v[k])}`).join(",")}}`;
  }
  throw new Error("canonical JSON holds only JSON values");
}

/**
 * The supplier file's SHA-256, as the spec and trust lists take it: hex,
 * of its canonical JSON with any top-level $schema left out. '' when this
 * browser has no Web Crypto (an insecure page).
 */
export async function supplierSha256(file) {
  const subtle = globalThis.crypto && globalThis.crypto.subtle;
  if (!subtle || typeof subtle.digest !== "function") return "";
  const copy = isObj(file) ? { ...file } : file;
  if (isObj(copy)) delete copy.$schema;
  const bytes = new TextEncoder().encode(canonicalJson(copy));
  const sum = new Uint8Array(await subtle.digest("SHA-256", bytes));
  return Array.from(sum, (b) => b.toString(16).padStart(2, "0")).join("");
}

// ------------------------------------------------------------- tags

/**
 * The tags a Workbench shows for a lab, from what the file declares only,
 * never from text the supplier writes (the spec's Showing labs). Each is a
 * key; `cost` is one of COSTS or absent.
 *   progress     protocol includes 1 (the lab can send outcomes: claims, never grades)
 *   computer     needs.localAI is true
 *   camera       needs.camera is true
 *   own-origin   needs.network is present and lists only "self" or the lab's own origin
 */
export function labTags(lab, origin) {
  const tags = [];
  if (lab && Array.isArray(lab.protocol) && lab.protocol.includes(1))
    tags.push("progress");
  const n = needsOfLab(lab);
  if (n.localAI) tags.push("computer");
  if (n.camera) tags.push("camera");
  if (
    n.network !== null &&
    n.network.every((x) => x === "self" || x === origin)
  )
    tags.push("own-origin");
  return { tags, cost: lab && COSTS.includes(lab.cost) ? lab.cost : "" };
}
