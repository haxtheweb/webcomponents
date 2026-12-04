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
    expect(readPreference("darkMode")).to.equal(null);
    expect(readPreference("darkMode", false)).to.equal(false);
    writePreference("darkMode", true);
    expect(readPreference("darkMode")).to.equal(true);
    const p = profileIn(s);
    expect(p.v).to.equal(1);
    expect(p.preferences.darkMode).to.equal(true);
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
    writePreference("soundStatus", false);
    const memory = JSON.parse(s.getItem(LT_MEMORY_KEY));
    expect(memory.other).to.equal(5);
    expect(memory.profile.sites.a.url).to.equal("x");
    expect(memory.profile.preferences.soundStatus).to.equal(false);
  });

  it("moves an old key in on first read and removes it", () => {
    s.setItem("app-hax-darkMode", "true");
    s.setItem("outline-designer-density", "roomy");
    expect(readPreference("darkMode")).to.equal(true);
    expect(s.getItem("app-hax-darkMode")).to.equal(null);
    expect(readPreference("listDensity")).to.equal("roomy");
    expect(s.getItem("outline-designer-density")).to.equal(null);
  });

  it("merges settings that lived under several names", () => {
    // the first old key found wins, and every one is removed
    s.setItem("haxcms-site-admin-rail-collapsed", "1");
    s.setItem("haxcms-system-settings-rail-collapsed", "0");
    expect(readPreference("adminRailCollapsed")).to.equal(false);
    expect(s.getItem("haxcms-site-admin-rail-collapsed")).to.equal(null);
    expect(s.getItem("haxcms-system-settings-rail-collapsed")).to.equal(null);
  });

  it("keeps a numbered choice by name, whichever menu numbered it", () => {
    s.setItem("haxcms-bootstrap-userPref-colorTheme", "1");
    expect(readPreference("readingColors")).to.equal("night");
    clearPreference("readingColors");
    s.setItem("haxcms-userPref-colorTheme", "1");
    expect(readPreference("readingColors")).to.equal("sepia");
  });

  it("an old key replaces a profile copy once where it is newer", () => {
    s.setItem(
      LT_MEMORY_KEY,
      JSON.stringify({
        profile: { v: 1, preferences: { darkMode: false, listDensity: "x" } },
      }),
    );
    s.setItem("app-hax-darkMode", "true");
    s.setItem("outline-designer-density", "roomy");
    expect(readPreference("darkMode")).to.equal(true);
    // the profile wins for the rest
    expect(readPreference("listDensity")).to.equal("x");
    expect(s.getItem("outline-designer-density")).to.equal(null);
  });

  it("drops an unreadable old key and keeps the default", () => {
    s.setItem("hax-tray-elementAlign", "{oops");
    expect(readPreference("trayAlign", "left")).to.equal("left");
    expect(s.getItem("hax-tray-elementAlign")).to.equal(null);
  });

  it("keeps one entry per thing in a map setting", () => {
    s.setItem("video-player-ad-https://v.test/a.mp4", "true");
    expect(
      readPreferenceEntry("audioDescription", "https://v.test/a.mp4"),
    ).to.equal(true);
    expect(s.getItem("video-player-ad-https://v.test/a.mp4")).to.equal(null);
    writePreferenceEntry("audioDescription", "https://v.test/b.mp4", false);
    expect(readPreference("audioDescription")).to.deep.equal({
      "https://v.test/a.mp4": true,
      "https://v.test/b.mp4": false,
    });
    writePreferenceEntry("audioDescription", "https://v.test/a.mp4", null);
    writePreferenceEntry("audioDescription", "https://v.test/b.mp4", null);
    expect(readPreference("audioDescription")).to.equal(null);
  });

  it("moves an entry kept under an author-named key", () => {
    s.setItem("my-tv", "off");
    expect(
      readPreferenceEntry("retroTvPower", "my-tv", "on", "my-tv"),
    ).to.equal("off");
    expect(s.getItem("my-tv")).to.equal(null);
  });

  it("announces writes and clears, once per change", () => {
    const seen = [];
    const stop = onPreferenceChanged("travelerEra", (v, d) =>
      seen.push([v, d.source]),
    );
    writePreference("travelerEra", "neon");
    writePreference("travelerEra", "neon");
    clearPreference("travelerEra");
    stop();
    writePreference("travelerEra", "rome");
    expect(seen).to.deep.equal([
      ["neon", "write"],
      [undefined, "clear"],
    ]);
  });

  it("clearing a setting removes its old keys as well", () => {
    writePreference("darkMode", true);
    s.setItem("app-hax-darkMode", "false");
    s.setItem("rpg-character-avatar:sam", "abc");
    clearPreference("darkMode");
    clearPreference("avatars");
    expect(readPreference("darkMode")).to.equal(null);
    expect(s.getItem("app-hax-darkMode")).to.equal(null);
    expect(s.getItem("rpg-character-avatar:sam")).to.equal(null);
  });

  it("lists every setting, registered ones first, and clears them all", () => {
    registerPreference("siteThing", { group: "other" });
    writePreference("unknownThing", 1);
    writePreference("soundStatus", false);
    s.setItem("hax-future-traveler-era", "egypt");
    const list = listPreferences();
    expect(list.map((i) => i.key)).to.deep.equal([
      "soundStatus",
      "travelerEra",
      "unknownThing",
    ]);
    expect(list[1]).to.deep.equal({
      key: "travelerEra",
      group: "display",
      value: "egypt",
    });
    const cleared = [];
    const stop = onPreferenceChanged("*", (v, d) => cleared.push(d.key));
    s.setItem("haxcms-goggles-lens", JSON.stringify({ lens: "flag" }));
    clearAllPreferences();
    stop();
    expect(cleared).to.include.members([
      "soundStatus",
      "travelerEra",
      "unknownThing",
    ]);
    expect(listPreferences()).to.deep.equal([]);
    expect(s.getItem("haxcms-goggles-lens")).to.equal(null);
  });

  it("goes through user-scaffold when it is on the page", () => {
    setPreferenceStorage(null);
    const saved = globalThis.UserScaffold;
    const prefs = { darkMode: false };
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
      expect(readPreference("darkMode")).to.equal(false);
      writePreference("darkMode", true);
      expect(prefs.darkMode).to.equal(true);
      clearPreference("darkMode");
      expect("darkMode" in prefs).to.equal(false);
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
      profile: { v: 1, preferences: { darkMode: false, soundStatus: true } },
    });
    const after = JSON.stringify({
      profile: { v: 1, preferences: { darkMode: true, soundStatus: true } },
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
    expect(seen).to.deep.equal([["darkMode", true, "storage"]]);
    expect(PREFERENCE_EVENT).to.equal("hax-preference-changed");
  });
});
