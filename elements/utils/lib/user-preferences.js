/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 *
 * One place for every setting a browser remembers (haxtheweb/issues#3454).
 *
 * Settings live in the user-scaffold learner profile, in
 * `profile.preferences` inside long-term memory (localStorage key
 * `user-scaffold-ltMemory`). When the user-scaffold element is on the page
 * every read and write goes through it, so its in-memory copy never writes a
 * stale profile over a change; without it, this module reads and writes the
 * same storage itself. Either way it is synchronous, so first paint can read
 * a setting.
 *
 * HAX_PREFERENCES names every setting and the old localStorage keys it
 * replaces. The first time a setting is read on a page its old key's value
 * is copied in (when the profile has none yet) and the old key removed, so
 * nobody loses a choice and nothing is left behind.
 *
 * Every change is announced on globalThis as `hax-preference-changed`
 * (detail: { key, value, source }), also when another tab changed it
 * (source "storage") or it was cleared (value undefined, source "clear"),
 * so one setting is read the same everywhere it overlaps.
 *
 * Kept elsewhere on purpose: the sign-in token, learner progress and
 * checklist ticks (they clear with My learning), wizard state and editor
 * data. `yarn lint:rules` (preference-keys) stops new code from adding its
 * own localStorage key for a preference.
 */

/** where user-scaffold keeps long-term memory; the profile lives inside */
export const LT_MEMORY_KEY = "user-scaffold-ltMemory";
/** the profile's shape version (user-scaffold USER_PROFILE_VERSION) */
export const USER_PROFILE_VERSION = 1;
/** announced on globalThis whenever a setting changes */
export const PREFERENCE_EVENT = "hax-preference-changed";

const PROFILE_KEY = "profile";
/** where a transcript or narration sits beside its media (video, audio,
 * narrated slides): one setting every player follows */
export const MEDIA_TRANSCRIPT_PLACEMENT = "media.transcriptPlacement";

/* ---------- how an old key's text becomes the setting's value ---------- */
// JSON written by localStorageSet
const json = (key) => ({ key, read: (raw) => JSON.parse(raw) });
// plain text written by localStorage.setItem
const text = (key) => ({ key, read: (raw) => raw || undefined });
// "1" / "0"
const flag = (key) => ({ key, read: (raw) => raw === "1" });
// "true" / "false"
const bool = (key) => ({ key, read: (raw) => raw === "true" });
// a number that indexed a list of choices; the setting keeps the choice
const indexed = (key, choices) => ({
  key,
  read: (raw) => choices[JSON.parse(raw)],
});
// a setting the profile already kept under an older, un-namespaced name
const profile = (name, read = (v) => v) => ({ profile: name, read });
// a map setting whose entries were each kept under their own key
const prefixed = (prefix, read) => ({
  match: (k) => (k.indexOf(prefix) === 0 ? k.slice(prefix.length) : null),
  entry: (sub) => prefix + sub,
  read,
});

/* ---------- what a value may be: a JSON Schema subset ---------- */
const BOOLEAN = { type: "boolean" };
// an id-like name: an era, a lens, an admin group
const NAME = { type: "string", pattern: "^[a-z0-9][a-z0-9-]*$", maxLength: 64 };
const oneOf = (...values) => ({ type: "string", enum: values });
// one entry per thing (a person, a panel, a TV, a service)
const mapOf = (schema) => ({
  type: "object",
  additionalProperties: schema,
  maxProperties: 200,
});

/**
 * How a setting is named: `<namespace>.<name>`. The namespace is the
 * element's tag when one element owns it (`hax-tray.align`)
 * or a system's name when several share it (`hax`, `reading`, `media`,
 * `goggles`, `admin`); the name is camelCase. Two elements can't collide,
 * and a site's own element registers under its own tag.
 */
export const PREFERENCE_KEY_PATTERN =
  /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*\.[a-z][a-zA-Z0-9]*$/;

/**
 * Every setting a HAX browser remembers. Each one declares:
 * - group: where the My Settings view lists it
 * - sync: "person" (a choice about how this person reads, listens and works;
 *   it may follow them to another device once a backend keeps settings) or
 *   "device" (about this screen or this shared browser: panel positions,
 *   open rails, a map keyed by several people's names)
 * - default: the value with nothing stored. Writing it forgets the setting,
 *   so only real choices are kept; null means the element decides
 * - schema: what a value may be (a JSON Schema subset, matchesSchema), so a
 *   backend can check the same values later; a value that doesn't match is
 *   not written, and a stored one that doesn't match reads as unset
 *
 * legacy lists where it was kept before (old localStorage
 * keys, or an older name in the profile; first one found wins); a map
 * setting keeps one entry per thing (person, panel, TV) and `entries` says
 * how each entry was kept before. preferLegacy: the old key is newer than a
 * copy the profile may already hold, so it wins once.
 */
export const HAX_PREFERENCES = {
  // HAX as a whole: the dashboard and every site
  "hax.darkMode": {
    group: "display",
    sync: "person",
    default: null,
    schema: BOOLEAN,
    preferLegacy: true,
    legacy: [json("app-hax-darkMode"), profile("darkMode")],
  },
  "hax.sound": {
    group: "display",
    sync: "person",
    default: null,
    schema: BOOLEAN,
    preferLegacy: true,
    legacy: [
      json("app-hax-soundStatus"),
      profile("soundStatus"),
      bool("awesome-explosion-sound-enabled"),
    ],
  },
  "hax.travelerEra": {
    group: "display",
    sync: "person",
    default: "now",
    schema: NAME,
    legacy: [text("hax-future-traveler-era")],
  },
  // the workbench's language; none follows the browser. A site keeps its own
  "hax.language": {
    group: "display",
    sync: "person",
    default: "",
    schema: {
      type: "string",
      pattern: "^([A-Za-z]{2,3}(-[A-Za-z0-9]{1,8})*)?$",
    },
  },
  // reading: every theme that offers Text settings (HAXCMSReadingSettingsMixin)
  "reading.size": {
    group: "reading",
    sync: "person",
    default: 1,
    schema: { type: "integer", minimum: 0, maximum: 3 },
    // the older menus had five steps (0-4, 1 normal); reading has four
    legacy: [
      {
        key: "haxcms-userPref-fontSize",
        read: (raw) => Math.min(3, JSON.parse(raw)),
      },
      {
        key: "haxcms-bootstrap-userPref-fontSize",
        read: (raw) => Math.min(3, JSON.parse(raw)),
      },
    ],
  },
  "reading.font": {
    group: "reading",
    sync: "person",
    default: "",
    schema: oneOf("", "serif", "sans"),
    legacy: [
      indexed("haxcms-userPref-fontFamily", ["serif", "sans"]),
      indexed("haxcms-bootstrap-userPref-fontFamily", ["sans", "sans"]),
    ],
  },
  "reading.width": {
    group: "reading",
    sync: "person",
    default: "medium",
    schema: oneOf("narrow", "medium", "wide"),
  },
  "reading.spacing": {
    group: "reading",
    sync: "person",
    default: "normal",
    schema: oneOf("normal", "relaxed"),
  },
  // the page colour the reader picked: light, paper, sepia or dark. None
  // (null) follows the site's dark mode (hax.darkMode), which a page colour
  // never changes (haxtheweb/issues#3542 I2)
  "reading.page": {
    group: "reading",
    sync: "person",
    default: null,
    schema: oneOf("light", "paper", "sepia", "dark"),
    legacy: [
      indexed("haxcms-userPref-colorTheme", [undefined, "sepia", undefined]),
      indexed("haxcms-bootstrap-userPref-colorTheme", [
        undefined,
        undefined,
        undefined,
      ]),
    ],
  },
  "reading.dim": {
    group: "reading",
    sync: "person",
    default: 0,
    schema: { type: "number", minimum: 0, maximum: 1 },
  },
  "reading.texture": {
    group: "reading",
    sync: "person",
    default: false,
    schema: BOOLEAN,
  },
  "reading.textureStrength": {
    group: "reading",
    sync: "person",
    default: 1,
    schema: { type: "number", minimum: 0.25, maximum: 1.5 },
  },
  // ways to read: bold word starts, and read aloud's speed
  "reading.bionic": {
    group: "reading",
    sync: "person",
    default: false,
    schema: BOOLEAN,
  },
  "reading.voiceRate": {
    group: "reading",
    sync: "person",
    default: 1,
    schema: { type: "number", enum: [0.75, 1, 1.25, 1.5] },
  },
  // read aloud's voice, as the device names it (voiceURI); empty is the
  // device's default
  "reading.voice": {
    group: "reading",
    sync: "person",
    default: "",
    schema: { type: "string", maxLength: 300 },
  },
  // read aloud goes on to the next page by itself at the end of each one
  "reading.autoNext": {
    group: "reading",
    sync: "person",
    default: false,
    schema: BOOLEAN,
  },
  // video and audio
  "media.audioDescription": {
    group: "media",
    sync: "person",
    default: null,
    schema: BOOLEAN,
    // was one choice per video: on if it was on for any of them
    legacy: [
      profile("audioDescription", (v) =>
        v && typeof v === "object"
          ? Object.values(v).some((x) => x === true)
          : v === true,
      ),
      {
        prefix: "video-player-ad-",
        read: (raws) => raws.some((r) => r === "true"),
      },
    ],
  },
  // where a transcript or narration sits beside its media: one choice for
  // every video, audio and narrated deck. layout "side" | "below" |
  // "hidden" (slide-deck only), side "left" | "right"
  [MEDIA_TRANSCRIPT_PLACEMENT]: {
    group: "media",
    sync: "person",
    default: null,
    schema: {
      type: "object",
      properties: {
        layout: oneOf("side", "below", "hidden"),
        side: oneOf("left", "right"),
      },
      required: ["layout"],
      additionalProperties: false,
    },
    legacy: [
      json("a11y-media-transcript-layout"),
      profile("a11y-media-transcript-layout"),
      // slide-deck kept it with its speed; slide-deck.narrationSpeed takes
      // the speed and removes the key, so this one leaves it in place
      {
        key: "slide-deck-narration",
        keep: true,
        read: (raw) => {
          const v = JSON.parse(raw);
          return v && v.layout
            ? { layout: v.layout, side: v.side === "left" ? "left" : "right" }
            : undefined;
        },
      },
    ],
  },
  "slide-deck.narrationSpeed": {
    group: "media",
    sync: "person",
    default: 1,
    schema: { type: "number", minimum: 0.25, maximum: 4 },
    legacy: [
      {
        key: "slide-deck-narration",
        read: (raw) => {
          const n = Number((JSON.parse(raw) || {}).speed);
          return n > 0 && n !== 1 ? n : undefined;
        },
      },
    ],
  },
  "retro-tv.power": {
    group: "media",
    sync: "device",
    default: null,
    schema: mapOf(oneOf("on", "off")),
    map: true,
    // the page author named each TV's old key (remember-power)
    entries: { match: () => null, entry: (sub) => sub, read: (raw) => raw },
  },
  // the editor
  "hax-tray.align": {
    group: "editor",
    sync: "person",
    default: null,
    schema: oneOf("left", "right"),
    legacy: [json("hax-tray-elementAlign")],
  },
  "hax-body.blockBarMore": {
    group: "editor",
    sync: "person",
    default: false,
    schema: BOOLEAN,
    legacy: [flag("hax-block-bar-more")],
  },
  "hax-view-source.format": {
    group: "editor",
    sync: "person",
    default: "html",
    schema: oneOf("html", "markdown"),
    legacy: [text("hax-view-source-format")],
  },
  // what a dropped file of one type becomes, by extension, chosen with
  // "Always do this" in the file drop question (hax-file-drop-choice):
  // "element:<tag>" shows it with that block, "import:<id>" brings its
  // contents in; clearing an entry asks again
  "hax-file-drop-choice.remembered": {
    group: "editor",
    sync: "person",
    default: null,
    schema: mapOf({
      type: "string",
      pattern: "^(element|import):[a-z0-9][a-z0-9-]*$",
      maxLength: 80,
    }),
  },
  // by site: the folder in files/ that files were last put in
  "hax-upload-field.folders": {
    group: "editor",
    sync: "device",
    default: null,
    schema: mapOf({
      type: "string",
      pattern: "^[A-Za-z0-9][A-Za-z0-9._-]*(/[A-Za-z0-9][A-Za-z0-9._-]*)*$",
      maxLength: 519,
    }),
  },
  // layout: admin screens share density and the rail
  "admin.listDensity": {
    group: "layout",
    sync: "person",
    default: "default",
    schema: oneOf("compact", "default", "roomy"),
    legacy: [
      text("outline-designer-density"),
      text("haxcms-site-reports-density"),
    ],
  },
  "admin.railCollapsed": {
    group: "layout",
    sync: "device",
    default: false,
    schema: BOOLEAN,
    legacy: [
      flag("haxcms-system-settings-rail-collapsed"),
      flag("haxcms-site-admin-rail-collapsed"),
    ],
  },
  // which groups of the admin rail are expanded (admin.railCollapsed is the
  // whole rail)
  "haxcms-site-admin.railGroupsOpen": {
    group: "layout",
    sync: "device",
    default: null,
    schema: { type: "array", items: NAME, maxItems: 50 },
    legacy: [json("haxcms-site-admin-rail-open")],
  },
  "haxcms-mobile-menu.open": {
    group: "layout",
    sync: "device",
    default: null,
    schema: BOOLEAN,
    legacy: [json("hax-mobile-menu-menuOpen")],
  },
  "hax-app-installer.tvMinimized": {
    group: "layout",
    sync: "device",
    default: null,
    schema: BOOLEAN,
    legacy: [flag("hax-app-installer-tv-min")],
  },
  "hax-app-installer.kit": {
    group: "layout",
    sync: "person",
    default: null,
    schema: oneOf("helmet", "goggle", "bulb"),
    legacy: [text("hax-app-installer-kit")],
  },
  "ecosystem-web.layout": {
    group: "layout",
    sync: "device",
    default: "side",
    schema: oneOf("side", "below"),
    legacy: [text("ecosystem-web-layout")],
  },
  // the goggles
  "goggles.developerMode": {
    group: "goggles",
    sync: "person",
    default: false,
    schema: BOOLEAN,
    legacy: [json("haxcms-developer-mode")],
  },
  "goggles.lens": {
    group: "goggles",
    sync: "person",
    default: null,
    schema: {
      type: "object",
      properties: {
        lens: NAME,
        person: { type: ["string", "null"], maxLength: 64 },
      },
      required: ["lens"],
      additionalProperties: false,
    },
    legacy: [json("haxcms-goggles-lens")],
  },
  "goggles.language": {
    group: "goggles",
    sync: "person",
    default: null,
    schema: { type: "string", pattern: "^[A-Za-z]{2,3}(-[A-Za-z0-9]{1,8})*$" },
    legacy: [json("haxcms-goggles-translate-lang")],
  },
  "goggles.panels": {
    group: "goggles",
    sync: "device",
    default: null,
    schema: mapOf({
      type: ["object", "null"],
      properties: { x: { type: "number" }, y: { type: "number" } },
      additionalProperties: false,
    }),
    map: true,
    entries: {
      match: (k) => {
        // the goggles' lens panels (haxcms-goggles-panel subclasses)
        const m =
          /^(ecosystem-connect|site-lost-page-lens|haxcms-goggles-[a-z0-9-]+)-place$/.exec(
            k,
          );
        return m ? m[1] : null;
      },
      entry: (sub) => sub + "-place",
      read: (raw) => JSON.parse(raw),
    },
  },
  "rpg-character.avatars": {
    group: "people",
    sync: "device",
    default: null,
    schema: mapOf({ type: "string", maxLength: 200 }),
    map: true,
    entries: prefixed("rpg-character-avatar:", (raw) => raw || undefined),
  },
  // seen once
  "app-hax-attention.hidden": {
    group: "seen",
    sync: "device",
    default: null,
    // by person: what they dismissed or put off, by notification
    schema: mapOf({ type: "object" }),
    legacy: [profile("notifications")],
  },
  "app-hax.gettingStarted": {
    group: "seen",
    sync: "device",
    default: null,
    schema: mapOf(oneOf("done", "skipped")),
    legacy: [profile("gettingStarted")],
  },
  "page-break.pageDetailsIntro": {
    group: "seen",
    sync: "person",
    default: false,
    schema: BOOLEAN,
    legacy: [{ key: "haxcms-page-details-intro", read: (r) => r === "seen" }],
  },
  "haxcms-system-settings.versionSeen": {
    group: "seen",
    sync: "person",
    default: null,
    schema: { type: "string", maxLength: 64 },
    legacy: [text("haxcms-system-settings-last-version")],
  },
  // privacy
  "hax.consent": {
    group: "privacy",
    sync: "device",
    default: null,
    schema: mapOf(oneOf("allow", "deny")),
    legacy: [json("hax-consent")],
  },
};

/**
 * Add a setting to the registry (a site's own element, a plugin). Its old
 * keys migrate the same way. Left out: a key already registered, one that
 * isn't named `<tag-or-system>.<camelCaseName>` (PREFERENCE_KEY_PATTERN),
 * or one that doesn't declare sync ("person" | "device"), default and
 * schema (registryProblems).
 * @param {string} key
 * @param {object} def { group, sync, default, schema, legacy, map, entries,
 *   preferLegacy }
 * @returns {boolean} whether it was added
 */
export function registerPreference(key, def = {}) {
  if (!key || HAX_PREFERENCES[key]) {
    return false;
  }
  if (!PREFERENCE_KEY_PATTERN.test(key)) {
    globalThis.console?.warn?.(
      `registerPreference: "${key}" is not <tag-or-system>.<camelCaseName>`,
    );
    return false;
  }
  const entry = Object.assign({ group: "other" }, def);
  const problems = entryProblems(key, entry);
  if (problems.length) {
    globalThis.console?.warn?.(`registerPreference: ${problems.join("; ")}`);
    return false;
  }
  HAX_PREFERENCES[key] = entry;
  return true;
}

function entryProblems(key, def) {
  const out = [];
  if (!PREFERENCE_KEY_PATTERN.test(key)) {
    out.push(`"${key}" is not <tag-or-system>.<camelCaseName>`);
  }
  if (def.sync !== "person" && def.sync !== "device") {
    out.push(`"${key}" needs sync: "person" or "device"`);
  }
  if (!("default" in def)) {
    out.push(`"${key}" needs a default (null: the element decides)`);
  }
  if (!def.schema || typeof def.schema !== "object") {
    out.push(`"${key}" needs a schema`);
  } else if (
    def.default !== null &&
    def.default !== undefined &&
    !matchesSchema(def.default, def.schema)
  ) {
    out.push(`"${key}" default does not fit its schema`);
  }
  return out;
}
/**
 * What is wrong with the registry, one line per problem (tests and the
 * rule check run this; empty means every setting is well formed)
 * @returns {string[]}
 */
export function registryProblems() {
  return Object.keys(HAX_PREFERENCES).flatMap((k) =>
    entryProblems(k, HAX_PREFERENCES[k]),
  );
}

/* ---------- checking values ---------- */
const typeOf = (v) =>
  v === null
    ? "null"
    : Array.isArray(v)
      ? "array"
      : Number.isInteger(v)
        ? "integer"
        : typeof v;
/**
 * Whether a value fits a schema: the JSON Schema keywords the registry uses
 * (type, enum, minimum, maximum, pattern, maxLength, items, maxItems,
 * properties, required, additionalProperties, maxProperties)
 * @param {*} value
 * @param {object} schema
 * @returns {boolean}
 */
export function matchesSchema(value, schema) {
  if (!schema || typeof schema !== "object") {
    return true;
  }
  const t = typeOf(value);
  if (schema.type) {
    const types = [].concat(schema.type);
    const ok = types.some(
      (want) => want === t || (want === "number" && t === "integer"),
    );
    if (!ok || (t === "number" && !Number.isFinite(value))) {
      return false;
    }
  }
  if (schema.enum && !schema.enum.some((e) => same(e, value))) {
    return false;
  }
  if (t === "number" || t === "integer") {
    if (schema.minimum !== undefined && value < schema.minimum) return false;
    if (schema.maximum !== undefined && value > schema.maximum) return false;
  }
  if (t === "string") {
    if (schema.maxLength !== undefined && value.length > schema.maxLength) {
      return false;
    }
    if (schema.pattern && !new RegExp(schema.pattern).test(value)) {
      return false;
    }
  }
  if (t === "array") {
    if (schema.maxItems !== undefined && value.length > schema.maxItems) {
      return false;
    }
    if (schema.items && !value.every((v) => matchesSchema(v, schema.items))) {
      return false;
    }
  }
  if (t === "object") {
    const keys = Object.keys(value);
    const props = schema.properties || {};
    if (
      schema.maxProperties !== undefined &&
      keys.length > schema.maxProperties
    ) {
      return false;
    }
    if ((schema.required || []).some((k) => !(k in value))) {
      return false;
    }
    for (const k of keys) {
      if (props[k]) {
        if (!matchesSchema(value[k], props[k])) return false;
      } else if (schema.additionalProperties === false) {
        return false;
      } else if (
        schema.additionalProperties &&
        !matchesSchema(value[k], schema.additionalProperties)
      ) {
        return false;
      }
    }
  }
  return true;
}
/**
 * Whether a value may be stored for a setting (undefined forgets, always ok)
 * @param {string} key
 * @param {*} value
 * @returns {boolean}
 */
export function preferenceValueOk(key, value) {
  const def = HAX_PREFERENCES[key];
  return (
    Boolean(def) && (value === undefined || matchesSchema(value, def.schema))
  );
}
/**
 * The registry as plain JSON: each setting's group, sync, default and
 * schema. What a backend needs to check or keep settings for a person.
 * @returns {object}
 */
export function describePreferences() {
  const out = {};
  Object.keys(HAX_PREFERENCES).forEach((key) => {
    const { group, sync, schema } = HAX_PREFERENCES[key];
    out[key] = copy({
      group,
      sync,
      default: HAX_PREFERENCES[key].default,
      schema,
    });
  });
  return out;
}

/* ---------- storage ---------- */
let storageOverride = null;
/**
 * Use another Storage (tests); null goes back to localStorage
 * @param {Storage|null} storage
 */
export function setPreferenceStorage(storage) {
  storageOverride = storage || null;
  migrated.clear();
}
function store() {
  if (storageOverride) {
    return storageOverride;
  }
  try {
    return globalThis.localStorage || null;
  } catch {
    // blocked (sandboxed frames, some private windows)
    return null;
  }
}
// the user-scaffold element when it is on the page; never imported here
function scaffold() {
  if (storageOverride) {
    return null;
  }
  const us = globalThis.UserScaffold;
  const inst = us && us.instance;
  return inst &&
    typeof inst.readProfile === "function" &&
    typeof inst.writePreference === "function"
    ? inst
    : null;
}
const copy = (v) =>
  v === undefined || v === null || typeof v !== "object"
    ? v
    : JSON.parse(JSON.stringify(v));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// parsed long-term memory, reused while the stored text is unchanged
let cachedRaw = null;
let cachedMemory = {};
function readMemory() {
  const s = store();
  let raw = null;
  try {
    raw = s ? s.getItem(LT_MEMORY_KEY) : null;
  } catch {
    raw = null;
  }
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    try {
      const parsed = raw ? JSON.parse(raw) : {};
      cachedMemory = parsed && typeof parsed === "object" ? parsed : {};
    } catch {
      cachedMemory = {};
    }
  }
  return cachedMemory;
}
function writeMemory(memory) {
  const s = store();
  if (!s) {
    return false;
  }
  try {
    const raw = JSON.stringify(memory);
    s.setItem(LT_MEMORY_KEY, raw);
    cachedRaw = raw;
    cachedMemory = memory;
    return true;
  } catch {
    // full or blocked: the setting applies until the page closes
    return false;
  }
}
// the same new profile user-scaffold makes (user-scaffold.js _profile)
function newProfile() {
  return {
    v: USER_PROFILE_VERSION,
    preferences: {},
    session: {},
    sites: {},
    migrations: { readingProgress: new Date().toISOString() },
  };
}

/** a plain copy of every stored setting */
function allPreferences() {
  const inst = scaffold();
  if (inst) {
    try {
      const p = inst.readProfile();
      return (p && p.preferences) || {};
    } catch {
      return {};
    }
  }
  const p = readMemory()[PROFILE_KEY];
  return p && p.v === USER_PROFILE_VERSION && p.preferences
    ? copy(p.preferences)
    : {};
}
// store one setting (undefined removes it); true when something changed
function put(key, value) {
  const inst = scaffold();
  if (inst) {
    const before = allPreferences()[key];
    if (same(before, value)) {
      return false;
    }
    if (value === undefined) {
      if (typeof inst.deletePreference === "function") {
        inst.deletePreference(key);
      } else {
        inst.writePreference(key, undefined);
      }
    } else {
      inst.writePreference(key, copy(value));
    }
    return true;
  }
  const memory = copy(readMemory()) || {};
  let p = memory[PROFILE_KEY];
  if (!p || typeof p !== "object" || p.v !== USER_PROFILE_VERSION) {
    if (value === undefined) {
      return false;
    }
    p = memory[PROFILE_KEY] = newProfile();
  }
  p.preferences = p.preferences || {};
  if (same(p.preferences[key], value)) {
    return false;
  }
  if (value === undefined) {
    delete p.preferences[key];
  } else {
    p.preferences[key] = copy(value);
  }
  writeMemory(memory);
  return true;
}
function announce(key, value, source) {
  try {
    globalThis.dispatchEvent(
      new CustomEvent(PREFERENCE_EVENT, {
        detail: { key, value: copy(value), source },
      }),
    );
  } catch {
    // no window (server render)
  }
}
function removeKey(s, k) {
  try {
    s.removeItem(k);
  } catch {
    // blocked
  }
}
function keysOf(s) {
  const out = [];
  try {
    for (let i = 0; i < s.length; i++) {
      const k = s.key(i);
      if (k) {
        out.push(k);
      }
    }
  } catch {
    // blocked
  }
  return out;
}

/* ---------- moving old keys in ---------- */
const migrated = new Set();

/**
 * Copy where one setting was kept before into a preferences object, and
 * list the old localStorage keys and the older profile names to remove.
 * Pure apart from reading `storage`, so user-scaffold can run it on its own
 * profile (importLegacyPreferences).
 * @param {object} prefs the profile's preferences (changed in place)
 * @param {string} key the setting
 * @param {Storage} storage
 * @returns {{changed: boolean, remove: string[], drop: string[]}}
 */
export function adoptLegacy(prefs, key, storage) {
  const def = HAX_PREFERENCES[key];
  const out = { changed: false, remove: [], drop: [] };
  if (!def || !storage) {
    return out;
  }
  const get = (k) => {
    try {
      return storage.getItem(k);
    } catch {
      return null;
    }
  };
  if (def.map && def.entries) {
    const found = keysOf(storage)
      .map((k) => [k, def.entries.match(k)])
      .filter(([, sub]) => sub);
    if (found.length) {
      const map = {
        ...(prefs[key] && typeof prefs[key] === "object" ? prefs[key] : {}),
      };
      found.forEach(([k, sub]) => {
        if (!(sub in map)) {
          try {
            const v = def.entries.read(get(k));
            const fits =
              !def.schema ||
              !def.schema.additionalProperties ||
              matchesSchema(v, def.schema.additionalProperties);
            if (v !== undefined && fits) {
              map[sub] = v;
              out.changed = true;
            }
          } catch {
            // unreadable; dropped with its key
          }
        }
        out.remove.push(k);
      });
      if (out.changed) {
        prefs[key] = map;
      }
    }
    return out;
  }
  let taken = false;
  (def.legacy || []).forEach((old) => {
    let raw = null;
    if (old.profile) {
      // an older name in the profile itself
      if (!(old.profile in prefs) || old.profile === key) {
        return;
      }
      raw = prefs[old.profile];
      delete prefs[old.profile];
      out.drop.push(old.profile);
    } else if (old.prefix) {
      // one key per thing (per video): read all of them together
      const keys = keysOf(storage).filter((k) => k.indexOf(old.prefix) === 0);
      if (!keys.length) {
        return;
      }
      raw = keys.map(get);
      out.remove.push(...keys);
    } else {
      raw = get(old.key);
      if (raw === null) {
        return;
      }
      // keep: another setting reads the same old key and removes it
      if (!old.keep) {
        out.remove.push(old.key);
      }
    }
    const have = key in prefs && prefs[key] !== undefined;
    // first old place found wins (even when it holds the default);
    // preferLegacy lets it replace a profile copy once
    if ((!have || def.preferLegacy) && !taken) {
      taken = true;
      try {
        const v = old.read(raw);
        // an old value that doesn't fit is dropped with its key
        if (
          v !== undefined &&
          matchesSchema(v, def.schema) &&
          !same(prefs[key], v) &&
          !same(v, def.default)
        ) {
          prefs[key] = v;
          out.changed = true;
        }
      } catch {
        // not readable; the default stands
      }
    }
  });
  return out;
}

// bring a setting's old keys in. A plain setting looks for them on every
// read (one getItem per old key), so a key an older copy of an element
// writes later is still moved; a map setting scans storage once per page.
function ensure(key) {
  const s = store();
  const def = HAX_PREFERENCES[key];
  if (!s || !def || (!def.legacy && !def.entries)) {
    return;
  }
  if (def.map) {
    if (migrated.has(key)) {
      return;
    }
    migrated.add(key);
  } else {
    // keys kept one per thing are scanned for once per page
    const scan = def.legacy.some((old) => old.prefix) && !migrated.has(key);
    migrated.add(key);
    let names = null;
    const found =
      scan ||
      def.legacy.some((old) => {
        if (old.profile) {
          names = names || allPreferences();
          return old.profile in names;
        }
        if (old.prefix) {
          return false;
        }
        try {
          return s.getItem(old.key) !== null;
        } catch {
          return false;
        }
      });
    if (!found) {
      return;
    }
  }
  const prefs = allPreferences();
  const { changed, remove, drop } = adoptLegacy(prefs, key, s);
  if (changed) {
    put(key, prefs[key]);
  }
  drop.forEach((name) => put(name, undefined));
  remove.forEach((k) => removeKey(s, k));
}

/**
 * Bring in every old key now (the My Settings view lists them)
 */
export function migrateAllPreferences() {
  Object.keys(HAX_PREFERENCES).forEach((k) => ensure(k));
}

/* ---------- reading and writing ---------- */
/**
 * A setting, or fallback when this browser has none
 * @param {string} key
 * @param {*} fallback
 */
export function readPreference(key, fallback = null) {
  ensure(key);
  const prefs = allPreferences();
  if (!(key in prefs) || prefs[key] === undefined) {
    return fallback;
  }
  // a stored value that doesn't fit (hand edited, an older shape) is unset
  const def = HAX_PREFERENCES[key];
  if (def && !matchesSchema(prefs[key], def.schema)) {
    return fallback;
  }
  return copy(prefs[key]);
}

/**
 * Remember a setting; undefined, null or its default forgets it. A key that
 * isn't registered (HAX_PREFERENCES, registerPreference) or a value that
 * doesn't fit its schema is not written.
 * @param {string} key
 * @param {*} value
 * @returns {boolean} false when the value was refused
 */
export function writePreference(key, value) {
  const def = HAX_PREFERENCES[key];
  let v = value === null ? undefined : value;
  if (!def) {
    globalThis.console?.warn?.(
      `writePreference: "${key}" is not registered (registerPreference)`,
    );
    return false;
  }
  if (v !== undefined && same(v, def.default)) {
    v = undefined;
  }
  if (!preferenceValueOk(key, v)) {
    globalThis.console?.warn?.(
      `writePreference: value for "${key}" does not fit its schema`,
    );
    return false;
  }
  ensure(key);
  if (put(key, v)) {
    announce(key, v, "write");
  }
  return true;
}

/** Forget one setting (and anything left under its old keys) */
export function clearPreference(key) {
  const s = store();
  if (s) {
    // old keys go too, read or not
    const def = HAX_PREFERENCES[key];
    if (def && def.legacy) {
      def.legacy.forEach((old) => {
        if (old.key) {
          removeKey(s, old.key);
        } else if (old.prefix) {
          keysOf(s)
            .filter((k) => k.indexOf(old.prefix) === 0)
            .forEach((k) => removeKey(s, k));
        } else if (old.profile && old.profile !== key) {
          put(old.profile, undefined);
        }
      });
    }
    if (def && def.map && def.entries) {
      keysOf(s)
        .filter((k) => def.entries.match(k))
        .forEach((k) => removeKey(s, k));
    }
  }
  if (put(key, undefined)) {
    announce(key, undefined, "clear");
  }
  // old entries that turn up again (an older copy of an element) are read
  // the next time
  migrated.delete(key);
}

/** Forget every setting this browser remembers */
export function clearAllPreferences() {
  const keys = new Set([
    ...Object.keys(HAX_PREFERENCES),
    ...Object.keys(allPreferences()),
  ]);
  keys.forEach((k) => clearPreference(k));
}

/**
 * One entry of a map setting (a video's audio description, a person's
 * avatar), or fallback. legacyKey: the exact old key this entry was kept
 * under when it cannot be found by its name (an author-named key).
 */
export function readPreferenceEntry(key, sub, fallback = null, legacyKey = "") {
  adoptEntry(key, sub, legacyKey);
  const map = readPreference(key, {});
  return map && typeof map === "object" && sub in map ? map[sub] : fallback;
}
/** Remember one entry of a map setting; undefined or null forgets it */
export function writePreferenceEntry(key, sub, value, legacyKey = "") {
  adoptEntry(key, sub, legacyKey);
  const map = { ...(readPreference(key, {}) || {}) };
  if (value === undefined || value === null) {
    delete map[sub];
  } else {
    map[sub] = value;
  }
  writePreference(key, Object.keys(map).length ? map : undefined);
}
function adoptEntry(key, sub, legacyKey) {
  const def = HAX_PREFERENCES[key];
  const s = store();
  if (!def || !def.entries || !s || !sub) {
    return;
  }
  const k = legacyKey || def.entries.entry(sub);
  let raw = null;
  try {
    raw = s.getItem(k);
  } catch {
    raw = null;
  }
  if (raw === null) {
    return;
  }
  removeKey(s, k);
  const map = { ...(allPreferences()[key] || {}) };
  if (!(sub in map)) {
    try {
      const v = def.entries.read(raw);
      if (v !== undefined) {
        map[sub] = v;
        put(key, map);
      }
    } catch {
      // unreadable; dropped
    }
  }
}

/**
 * Every setting this browser remembers, for My Settings (Saved on this browser)
 * view: [{ key, group, value }], registered settings first, in registry
 * order, then any the registry does not name.
 */
export function listPreferences() {
  migrateAllPreferences();
  const prefs = allPreferences();
  const order = Object.keys(HAX_PREFERENCES);
  return Object.keys(prefs)
    .filter((k) => prefs[k] !== undefined)
    .sort((a, b) => {
      const ia = order.indexOf(a);
      const ib = order.indexOf(b);
      return (ia === -1 ? 1e6 : ia) - (ib === -1 ? 1e6 : ib);
    })
    .map((key) => ({
      key,
      group: (HAX_PREFERENCES[key] && HAX_PREFERENCES[key].group) || "other",
      sync: (HAX_PREFERENCES[key] && HAX_PREFERENCES[key].sync) || "device",
      value: copy(prefs[key]),
    }));
}

/**
 * Call back whenever a setting changes, here or in another tab
 * @param {string} key one setting, or "*" for all
 * @param {Function} callback (value, detail)
 * @returns {Function} stop listening
 */
export function onPreferenceChanged(key, callback) {
  const handler = (e) => {
    const d = e && e.detail;
    if (d && (key === "*" || d.key === key)) {
      callback(d.value, d);
    }
  };
  globalThis.addEventListener(PREFERENCE_EVENT, handler);
  return () => globalThis.removeEventListener(PREFERENCE_EVENT, handler);
}

// another tab changed long-term memory: announce the settings it changed
function prefsIn(raw) {
  try {
    const m = raw ? JSON.parse(raw) : {};
    const p = m && m[PROFILE_KEY];
    return (p && p.preferences) || {};
  } catch {
    return {};
  }
}
if (globalThis.addEventListener && !globalThis.__haxPreferencesStorage) {
  globalThis.__haxPreferencesStorage = true;
  globalThis.addEventListener("storage", (e) => {
    if (!e || e.key !== LT_MEMORY_KEY) {
      return;
    }
    const before = prefsIn(e.oldValue);
    const after = prefsIn(e.newValue);
    // after user-scaffold (when on the page) has taken the new copy, so a
    // listener that reads the setting again gets the new value
    Promise.resolve().then(() =>
      new Set([...Object.keys(before), ...Object.keys(after)]).forEach((k) => {
        if (!same(before[k], after[k])) {
          announce(k, after[k], "storage");
        }
      }),
    );
  });
}
