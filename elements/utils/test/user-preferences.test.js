import { expect } from "@open-wc/testing";
import {
  LT_MEMORY_KEY,
  PREFERENCE_EVENT,
  readPreference,
  writePreference,
  clearPreference,
  clearAllPreferences,
  readPreferenceEntry,
  writePreferenceEntry,
  listPreferences,
  onPreferenceChanged,
  registerPreference,
  setPreferenceStorage,
  HAX_PREFERENCES,
  PREFERENCE_KEY_PATTERN,
  MEDIA_TRANSCRIPT_PLACEMENT,
  registryProblems,
  describePreferences,
  matchesSchema,
} from "../lib/user-preferences.js";

// a Storage of its own so the real one is never touched
function fakeStorage(entries = []) {
  const map = new Map(entries);
  return {
    map,
    get length() {
      return map.size;
    },
    key: (i) => Array.from(map.keys())[i] ?? null,
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  };
}
const profileIn = (s) => JSON.parse(s.getItem(LT_MEMORY_KEY)).profile;

describe("user-preferences", () => {
  let s;
  beforeEach(() => {
    s = fakeStorage();
    setPreferenceStorage(s);
  });
  afterEach(() => {
    setPreferenceStorage(null);
  });

  it("keeps settings in the user-scaffold profile", () => {
    expect(readPreference("hax.darkMode")).to.equal(null);
    expect(readPreference("hax.darkMode", false)).to.equal(false);
    writePreference("hax.darkMode", true);
    expect(readPreference("hax.darkMode")).to.equal(true);
    const p = profileIn(s);
    expect(p.v).to.equal(1);
    expect(p.preferences["hax.darkMode"]).to.equal(true);
    // the same new profile user-scaffold makes
    expect(p.sites).to.deep.equal({});
    expect(p.migrations.readingProgress).to.be.a("string");
  });

  it("keeps the rest of long-term memory and the profile", () => {
    s.setItem(
      LT_MEMORY_KEY,
      JSON.stringify({
        other: 5,
        profile: { v: 1, preferences: {}, sites: { a: { url: "x" } } },
      }),
    );
    writePreference("hax.sound", false);
    const memory = JSON.parse(s.getItem(LT_MEMORY_KEY));
    expect(memory.other).to.equal(5);
    expect(memory.profile.sites.a.url).to.equal("x");
    expect(memory.profile.preferences["hax.sound"]).to.equal(false);
  });

  it("moves an old key in on first read and removes it", () => {
    s.setItem("app-hax-darkMode", "true");
    s.setItem("outline-designer-density", "roomy");
    expect(readPreference("hax.darkMode")).to.equal(true);
    expect(s.getItem("app-hax-darkMode")).to.equal(null);
    expect(readPreference("admin.listDensity")).to.equal("roomy");
    expect(s.getItem("outline-designer-density")).to.equal(null);
  });

  it("merges settings that lived under several names", () => {
    // the first old key found wins, and every one is removed
    s.setItem("haxcms-site-admin-rail-collapsed", "1");
    s.setItem("haxcms-system-settings-rail-collapsed", "0");
    // false is the default: nothing stored, and the later "1" is not taken
    expect(readPreference("admin.railCollapsed", false)).to.equal(false);
    expect(s.getItem("haxcms-site-admin-rail-collapsed")).to.equal(null);
    expect(s.getItem("haxcms-system-settings-rail-collapsed")).to.equal(null);
  });

  it("keeps a numbered choice by name, from the older text menus", () => {
    s.setItem("haxcms-userPref-colorTheme", "1");
    s.setItem("haxcms-bootstrap-userPref-fontSize", "4");
    expect(readPreference("reading.page")).to.equal("sepia");
    // five steps became four
    expect(readPreference("reading.size")).to.equal(3);
  });

  it("renames a setting the profile kept under an older name", () => {
    s.setItem(
      LT_MEMORY_KEY,
      JSON.stringify({
        profile: {
          v: 1,
          preferences: {
            darkMode: true,
            gettingStarted: { sam: "done" },
            audioDescription: { "https://v.test/a.mp4": false },
          },
        },
      }),
    );
    expect(readPreference("hax.darkMode")).to.equal(true);
    expect(readPreference("app-hax.gettingStarted")).to.deep.equal({
      sam: "done",
    });
    expect(readPreference("media.audioDescription")).to.equal(false);
    expect(Object.keys(profileIn(s).preferences).sort()).to.deep.equal([
      "app-hax.gettingStarted",
      "hax.darkMode",
      "media.audioDescription",
    ]);
  });

  it("dismissed notifications move to a setting with a name (haxtheweb/issues#3559 S88)", () => {
    const hidden = { sam: { "core.page-check/site.a": { until: 5 } } };
    s.setItem(
      LT_MEMORY_KEY,
      JSON.stringify({
        profile: { v: 1, preferences: { notifications: hidden } },
      }),
    );
    expect(readPreference("app-hax-attention.hidden")).to.deep.equal(hidden);
    expect(Object.keys(profileIn(s).preferences)).to.deep.equal([
      "app-hax-attention.hidden",
    ]);
  });

  it("audio description is one choice: on if it was on for any video", () => {
    s.setItem("video-player-ad-https://v.test/a.mp4", "false");
    s.setItem("video-player-ad-https://v.test/b.mp4", "true");
    expect(readPreference("media.audioDescription")).to.equal(true);
    expect(s.getItem("video-player-ad-https://v.test/a.mp4")).to.equal(null);
    expect(s.getItem("video-player-ad-https://v.test/b.mp4")).to.equal(null);
  });

  it("one transcript place for players and narrated decks; the deck's old key splits", () => {
    s.setItem(
      "slide-deck-narration",
      JSON.stringify({ speed: 1.5, layout: "hidden", side: "left" }),
    );
    // the placement reads it and leaves it for the speed
    expect(readPreference(MEDIA_TRANSCRIPT_PLACEMENT)).to.deep.equal({
      layout: "hidden",
      side: "left",
    });
    expect(s.getItem("slide-deck-narration")).to.not.equal(null);
    expect(readPreference("slide-deck.narrationSpeed")).to.equal(1.5);
    expect(s.getItem("slide-deck-narration")).to.equal(null);
    // a video's older choice wins over the deck's
    clearAllPreferences();
    s.setItem(
      "a11y-media-transcript-layout",
      JSON.stringify({ layout: "below", side: "right" }),
    );
    s.setItem(
      "slide-deck-narration",
      JSON.stringify({ speed: 1, layout: "side", side: "left" }),
    );
    expect(readPreference(MEDIA_TRANSCRIPT_PLACEMENT)).to.deep.equal({
      layout: "below",
      side: "right",
    });
    // normal speed is the default: nothing kept
    expect(readPreference("slide-deck.narrationSpeed", 1)).to.equal(1);
    expect(s.getItem("slide-deck-narration")).to.equal(null);
    expect(profileIn(s).preferences).to.not.have.property(
      "slide-deck.narrationSpeed",
    );
  });

  it("names every setting <tag-or-system>.<camelCaseName>", () => {
    Object.keys(HAX_PREFERENCES).forEach((key) =>
      expect(PREFERENCE_KEY_PATTERN.test(key), key).to.equal(true),
    );
    const def = { sync: "person", default: null, schema: { type: "boolean" } };
    expect(registerPreference("myThing", def)).to.equal(false);
    expect(registerPreference("my-element.some-thing", def)).to.equal(false);
    // sync, default and schema are required, and the default must fit
    expect(registerPreference("my-element.someThing", {})).to.equal(false);
    expect(
      registerPreference("my-element.someThing", { ...def, sync: "cloud" }),
    ).to.equal(false);
    expect(
      registerPreference("my-element.someThing", { ...def, default: "yes" }),
    ).to.equal(false);
    expect(registerPreference("my-element.someThing", def)).to.equal(true);
    expect(registryProblems()).to.deep.equal([]);
  });

  it("writes only values that fit, and forgets the default", () => {
    expect(writePreference("not-registered.thing", 1)).to.equal(false);
    expect(writePreference("reading.size", 9)).to.equal(false);
    expect(writePreference("reading.page", "neon")).to.equal(false);
    expect(
      writePreference("media.transcriptPlacement", { layout: "side", x: 1 }),
    ).to.equal(false);
    expect(readPreference("reading.size")).to.equal(null);
    expect(writePreference("reading.size", 2)).to.equal(true);
    expect(readPreference("reading.size")).to.equal(2);
    // the default is not kept
    writePreference("reading.size", 1);
    expect(profileIn(s).preferences).to.not.have.property("reading.size");
    // a stored value that doesn't fit reads as unset
    const m = JSON.parse(s.getItem(LT_MEMORY_KEY));
    m.profile.preferences["reading.page"] = "neon";
    s.setItem(LT_MEMORY_KEY, JSON.stringify(m));
    expect(readPreference("reading.page", "light")).to.equal("light");
    // an old value that doesn't fit is dropped with its key
    s.setItem("hax-tray-elementAlign", JSON.stringify("middle"));
    expect(readPreference("hax-tray.align")).to.equal(null);
    expect(s.getItem("hax-tray-elementAlign")).to.equal(null);
  });

  it("describes every setting as plain JSON for a backend", () => {
    const all = describePreferences();
    expect(Object.keys(all)).to.deep.equal(Object.keys(HAX_PREFERENCES));
    Object.values(all).forEach((d) => {
      expect(["person", "device"]).to.include(d.sync);
      expect(d).to.have.property("default");
      expect(JSON.parse(JSON.stringify(d))).to.deep.equal(d);
    });
    expect(all["reading.page"].schema.enum).to.include("sepia");
    expect(matchesSchema({ a: "on" }, all["retro-tv.power"].schema)).to.equal(
      true,
    );
    expect(matchesSchema({ a: "up" }, all["retro-tv.power"].schema)).to.equal(
      false,
    );
  });

  it("an old key replaces a profile copy once where it is newer", () => {
    s.setItem(
      LT_MEMORY_KEY,
      JSON.stringify({
        profile: {
          v: 1,
          preferences: {
            "hax.darkMode": false,
            "admin.listDensity": "compact",
          },
        },
      }),
    );
    s.setItem("app-hax-darkMode", "true");
    s.setItem("outline-designer-density", "roomy");
    expect(readPreference("hax.darkMode")).to.equal(true);
    // the profile wins for the rest
    expect(readPreference("admin.listDensity")).to.equal("compact");
    expect(s.getItem("outline-designer-density")).to.equal(null);
  });

  it("drops an unreadable old key and keeps the default", () => {
    s.setItem("hax-tray-elementAlign", "{oops");
    expect(readPreference("hax-tray.align", "left")).to.equal("left");
    expect(s.getItem("hax-tray-elementAlign")).to.equal(null);
  });

  it("keeps one entry per thing in a map setting", () => {
    s.setItem("rpg-character-avatar:sam", "abc");
    expect(readPreferenceEntry("rpg-character.avatars", "sam")).to.equal("abc");
    expect(s.getItem("rpg-character-avatar:sam")).to.equal(null);
    writePreferenceEntry("rpg-character.avatars", "lee", "xyz");
    expect(readPreference("rpg-character.avatars")).to.deep.equal({
      sam: "abc",
      lee: "xyz",
    });
    writePreferenceEntry("rpg-character.avatars", "sam", null);
    writePreferenceEntry("rpg-character.avatars", "lee", null);
    expect(readPreference("rpg-character.avatars")).to.equal(null);
  });

  it("moves an entry kept under an author-named key", () => {
    s.setItem("my-tv", "off");
    expect(
      readPreferenceEntry("retro-tv.power", "my-tv", "on", "my-tv"),
    ).to.equal("off");
    expect(s.getItem("my-tv")).to.equal(null);
  });

  it("announces writes and clears, once per change", () => {
    const seen = [];
    const stop = onPreferenceChanged("hax.travelerEra", (v, d) =>
      seen.push([v, d.source]),
    );
    writePreference("hax.travelerEra", "neon");
    writePreference("hax.travelerEra", "neon");
    clearPreference("hax.travelerEra");
    stop();
    writePreference("hax.travelerEra", "rome");
    expect(seen).to.deep.equal([
      ["neon", "write"],
      [undefined, "clear"],
    ]);
  });

  it("clearing a setting removes its old keys as well", () => {
    writePreference("hax.darkMode", true);
    s.setItem("app-hax-darkMode", "false");
    s.setItem("rpg-character-avatar:sam", "abc");
    clearPreference("hax.darkMode");
    clearPreference("rpg-character.avatars");
    expect(readPreference("hax.darkMode")).to.equal(null);
    expect(s.getItem("app-hax-darkMode")).to.equal(null);
    expect(s.getItem("rpg-character-avatar:sam")).to.equal(null);
  });

  it("lists every setting, registered ones first, and clears them all", () => {
    registerPreference("my-element.thing", {
      group: "other",
      sync: "device",
      default: null,
      schema: { type: "integer" },
    });
    writePreference("my-element.thing", 1);
    writePreference("hax.sound", false);
    s.setItem("hax-future-traveler-era", "egypt");
    const list = listPreferences();
    expect(list.map((i) => i.key)).to.deep.equal([
      "hax.sound",
      "hax.travelerEra",
      "my-element.thing",
    ]);
    expect(list[1]).to.deep.equal({
      key: "hax.travelerEra",
      group: "display",
      sync: "person",
      value: "egypt",
    });
    const cleared = [];
    const stop = onPreferenceChanged("*", (v, d) => cleared.push(d.key));
    s.setItem("haxcms-goggles-lens", JSON.stringify({ lens: "flag" }));
    clearAllPreferences();
    stop();
    expect(cleared).to.include.members([
      "hax.sound",
      "hax.travelerEra",
      "my-element.thing",
    ]);
    expect(listPreferences()).to.deep.equal([]);
    expect(s.getItem("haxcms-goggles-lens")).to.equal(null);
  });

  it("goes through user-scaffold when it is on the page", () => {
    setPreferenceStorage(null);
    const saved = globalThis.UserScaffold;
    const prefs = { "hax.darkMode": false };
    globalThis.UserScaffold = {
      instance: {
        readProfile: () => ({ preferences: { ...prefs } }),
        writePreference: (k, v) => {
          prefs[k] = v;
        },
        deletePreference: (k) => {
          delete prefs[k];
        },
      },
    };
    try {
      expect(readPreference("hax.darkMode")).to.equal(false);
      writePreference("hax.darkMode", true);
      expect(prefs["hax.darkMode"]).to.equal(true);
      clearPreference("hax.darkMode");
      expect("hax.darkMode" in prefs).to.equal(false);
    } finally {
      globalThis.UserScaffold = saved;
    }
  });

  it("announces what another tab changed", async () => {
    const seen = [];
    const stop = onPreferenceChanged("*", (v, d) =>
      seen.push([d.key, v, d.source]),
    );
    const before = JSON.stringify({
      profile: {
        v: 1,
        preferences: { "hax.darkMode": false, "hax.sound": true },
      },
    });
    const after = JSON.stringify({
      profile: {
        v: 1,
        preferences: { "hax.darkMode": true, "hax.sound": true },
      },
    });
    globalThis.dispatchEvent(
      new StorageEvent("storage", {
        key: LT_MEMORY_KEY,
        oldValue: before,
        newValue: after,
      }),
    );
    await Promise.resolve();
    await Promise.resolve();
    stop();
    expect(seen).to.deep.equal([["hax.darkMode", true, "storage"]]);
    expect(PREFERENCE_EVENT).to.equal("hax-preference-changed");
  });
});
