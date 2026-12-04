import { expect } from "@open-wc/testing";
import { mergeRanges, milestoneKey } from "../user-scaffold.js";
import {
  IndexedDBStatementAdapter,
  LocalStorageMemoryAdapter,
  MemoryMemoryAdapter,
  MemoryStatementAdapter,
} from "../lib/user-scaffold-storage.js";

const SITE = "site-1";
let n = 0;
// small xAPI statement, the shape user-action's buildStatement makes
const st = (objectId, verb, result = {}, tag = "multiple-choice") => ({
  id: `00000000-0000-4000-8000-${String(++n).padStart(12, "0")}`,
  verb: {
    id: `http://adlnet.gov/expapi/verbs/${verb}`,
    display: { "en-US": verb },
  },
  object: {
    id: objectId,
    objectType: "Activity",
    definition: { name: { "en-US": objectId } },
  },
  result,
  context: {
    extensions: { "https://haxtheweb.org/xapi/extensions/element": tag },
  },
  timestamp: new Date(Date.now() + n).toISOString(),
});
const answered = (id, success, attempts = 1, max = 0, done) =>
  st(id, "answered", {
    success,
    completion: done != null ? done : success,
    response: success ? "right" : "wrong",
    score: { raw: success ? 1 : 0, max: 1, min: 0, scaled: success ? 1 : 0 },
    extensions: {
      "https://haxtheweb.org/xapi/extensions/attempts": attempts,
      "https://haxtheweb.org/xapi/extensions/max-attempts": max,
    },
  });

// the page's own reading activity, as HAXcms learner progress sends it
const HAX_PROGRESS = "https://haxtheweb.org/xapi/extensions/progress";
const VIDEO_PROGRESS = "https://w3id.org/xapi/video/extensions/progress";
const reading = (pageUrl, verb, share) =>
  st(
    pageUrl,
    verb,
    { completion: verb === "completed", extensions: { [HAX_PROGRESS]: share } },
    "haxcms-page",
  );
const readPage = (us, page, share = 1) =>
  us.recordStatement(
    SITE,
    reading(
      `https://s.test/${page}`,
      share >= 1 ? "completed" : "progressed",
      share,
    ),
    { page, tag: "haxcms-page", trackable: false, reading: true },
  );

function freshScaffold() {
  const el = globalThis.document.createElement("user-scaffold");
  el.setMemoryAdapter(new MemoryMemoryAdapter());
  el.setStatementAdapter(new MemoryStatementAdapter());
  return el;
}

describe("user-scaffold learner profile", () => {
  let us;
  beforeEach(() => {
    us = freshScaffold();
  });
  afterEach(() => {
    us.disconnectedCallback();
  });

  it("keeps one versioned profile in long-term memory", () => {
    const p = us.readProfile();
    expect(p.v).to.equal(1);
    expect(p).to.have.keys([
      "v",
      "preferences",
      "session",
      "sites",
      "migrations",
    ]);
    // a new profile has nothing from before reading was tracked
    expect(p.migrations.readingProgress).to.be.a("string");
    us.writePreference("darkMode", true);
    us.recordSession({ login: true });
    const again = us.readProfile();
    expect(again.preferences.darkMode).to.equal(true);
    expect(again.session.visits).to.equal(1);
    expect(again.session.lastLogin).to.be.a("string");
    expect(us._memoryAdapter.load().profile.preferences.darkMode).to.equal(
      true,
    );
  });

  it("moves a record kept under the old fingerprint id once", () => {
    us.recordStatement(SITE, answered("old-fp", true), {
      page: "p1",
      trackable: true,
    });
    // read with the new id: found through the legacy id and moved
    const a = us.readActivity(SITE, "new-res", "old-fp");
    expect(a.status).to.equal("correct");
    expect(a.migratedFrom).to.equal("old-fp");
    expect(us.readActivity(SITE, "old-fp")).to.equal(null);
    expect(us.readSite(SITE).pages.p1.activities).to.deep.equal(["new-res"]);
    // once only: new data under the new id is never replaced by old data
    us.recordStatement(SITE, answered("old-fp-2", false), { page: "p1" });
    us.recordStatement(SITE, answered("new-2", true), { page: "p1" });
    expect(us.readActivity(SITE, "new-2", "old-fp-2").success).to.equal(true);
    expect(us.readActivity(SITE, "old-fp-2").success).to.equal(false);
  });

  it("moves the old record when the first new statement arrives", () => {
    us.recordStatement(SITE, answered("fp", false, 1, 3, false), {
      page: "p2",
      trackable: true,
    });
    us.recordStatement(SITE, answered("res", true, 2, 3), {
      page: "p2",
      trackable: true,
      legacyId: "fp",
      responseText: "Huey, Dewey",
    });
    const a = us.readActivity(SITE, "res");
    expect(a.count).to.equal(2);
    expect(a.attempts).to.equal(2);
    expect(a.responseText).to.equal("Huey, Dewey");
    expect(us.readSite(SITE).pages.p2.activities).to.deep.equal(["res"]);
    expect(us.pageProgress(SITE, "p2").engaged).to.equal(1);
  });

  it("gives each site a pseudonymous actor", () => {
    const a = us.siteActor(SITE, { url: "https://s.test/" });
    expect(a.objectType).to.equal("Agent");
    expect(Object.keys(a.account).sort()).to.deep.equal(["homePage", "name"]);
    expect(a.account.homePage).to.equal("https://s.test/");
    expect(us.siteActor(SITE)).to.deep.equal(a);
  });

  it("records attempts, accuracy and the answer, once per statement", () => {
    const s = answered("q1", false, 1, 3, false);
    us.recordStatement(SITE, s, { page: "p1", trackable: true });
    expect(us.recordStatement(SITE, s, { page: "p1" })).to.equal(null);
    us.recordStatement(SITE, answered("q1", true, 2, 3), {
      page: "p1",
      trackable: true,
    });
    const a = us.readActivity(SITE, "q1");
    expect(a.count).to.equal(2);
    expect(a.attempts).to.equal(2);
    expect(a.maxAttempts).to.equal(3);
    expect(a.status).to.equal("correct");
    expect(a.response).to.equal("right");
    expect(a.done).to.equal(true);
    expect(a.tag).to.equal("multiple-choice");
    const site = us.readSite(SITE);
    expect(site.counts.byElement["multiple-choice"].answered).to.equal(2);
    expect(site.counts.byVerb.answered).to.equal(2);
    expect(site.pages.p1.activities).to.deep.equal(["q1"]);
  });

  it("never records an activity id that would reach Object.prototype", () => {
    for (const bad of ["__proto__", "constructor", "prototype"]) {
      expect(
        us.recordStatement(SITE, answered(bad, true), { page: "p1" }),
      ).to.equal(null);
    }
    expect({}.responseText).to.equal(undefined);
    expect({}.count).to.equal(undefined);
  });

  it("ignores an import for an activity that already has data", () => {
    us.recordStatement(SITE, answered("q1", true), { page: "p1" });
    expect(
      us.recordStatement(SITE, st("q1", "progressed"), {
        page: "p1",
        imported: true,
      }),
    ).to.equal(null);
    expect(
      us.recordStatement(SITE, st("list", "progressed"), {
        page: "p1",
        imported: true,
      }).imported,
    ).to.equal(true);
  });

  it("marks a page done only when it was read and every trackable activity on it is done", () => {
    expect(us.pageStatus(SITE, "p1")).to.equal("not-started");
    us.recordPageVisit(SITE, "p1", { title: "One" });
    expect(us.pageStatus(SITE, "p1")).to.equal("visited");
    // not trackable: never holds a page back
    us.recordStatement(SITE, st("seen", "experienced", {}, "user-action"), {
      page: "p1",
      trackable: false,
    });
    expect(us.pageStatus(SITE, "p1")).to.equal("visited");
    us.recordStatement(SITE, answered("q1", true), {
      page: "p1",
      trackable: true,
    });
    us.recordStatement(SITE, answered("q2", false, 1, 0, false), {
      page: "p1",
      trackable: true,
    });
    expect(us.pageStatus(SITE, "p1")).to.equal("in-progress");
    // out of attempts counts as done
    us.recordStatement(SITE, answered("q2", false, 2, 2, true), {
      page: "p1",
      trackable: true,
    });
    // every activity is done but the page was not read yet
    expect(us.pageStatus(SITE, "p1")).to.equal("in-progress");
    readPage(us, "p1");
    expect(us.pageStatus(SITE, "p1")).to.equal("done");
    // two more trackable activities on the page the learner hasn't touched
    us.setPageTrackable(SITE, "p1", 4, { "multiple-choice": 4 });
    expect(us.pageProgress(SITE, "p1")).to.deep.include({
      status: "in-progress",
      engaged: 2,
      done: 2,
      trackable: 4,
    });
    us.recordStatement(SITE, answered("q3", true), {
      page: "p1",
      trackable: true,
    });
    us.recordStatement(SITE, answered("q4", true), {
      page: "p1",
      trackable: true,
    });
    expect(us.pageStatus(SITE, "p1")).to.equal("done");
    const site = us.siteProgress(SITE, ["p1", "p2", "p3"]);
    expect(site.done).to.equal(1);
    expect(site.total).to.equal(3);
    expect(site.engaged).to.equal(true);
    expect(site.byPage).to.deep.equal({
      p1: "done",
      p2: "not-started",
      p3: "not-started",
    });
  });

  it("clears one site and its statements", async () => {
    us.recordStatement(SITE, answered("q1", true), { page: "p1" });
    us.recordStatement("other", answered("q9", true), { page: "x" });
    expect((await us.statements(SITE)).length).to.equal(1);
    await us.clearSite(SITE);
    expect(us.readSite(SITE)).to.equal(null);
    expect((await us.statements(SITE)).length).to.equal(0);
    expect(us.readSite("other")).to.not.equal(null);
  });

  it("moves legacy preference keys into the profile and removes them", () => {
    const store = new Map([
      ["video-player-ad-https://v.test/a.mp4", "true"],
      ["app-hax-darkMode", "true"],
      ["haxcms-userPref-colorTheme", "1"],
      ["outline-designer-density", "roomy"],
      ["unrelated", "1"],
    ]);
    const fake = {
      get length() {
        return store.size;
      },
      key: (i) => Array.from(store.keys())[i],
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      removeItem: (k) => store.delete(k),
    };
    expect(us.importLegacyPreferences(fake)).to.equal(true);
    expect(us.readPreference("media.audioDescription")).to.equal(true);
    expect(us.readPreference("hax.darkMode")).to.equal(true);
    expect(us.readPreference("reading.page")).to.equal("sepia");
    expect(us.readPreference("admin.listDensity")).to.equal("roomy");
    expect(us.importLegacyPreferences(fake)).to.equal(false);
    expect(Array.from(store.keys())).to.deep.equal(["unrelated"]);
  });

  it("renames settings the profile kept under older names", () => {
    us.writePreference("soundStatus", false);
    us.writePreference("audioDescription", { "https://v.test/a.mp4": true });
    const empty = {
      length: 0,
      key: () => null,
      getItem: () => null,
      removeItem: () => {},
    };
    expect(us.importLegacyPreferences(empty)).to.equal(true);
    expect(us.readPreference("hax.sound")).to.equal(false);
    expect(us.readPreference("media.audioDescription")).to.equal(true);
    expect(us.readPreference("soundStatus")).to.equal(null);
    expect(us.readPreference("audioDescription")).to.equal(null);
  });

  it("deleting one long-term key keeps the rest (the profile)", () => {
    const ls = new LocalStorageMemoryAdapter("user-scaffold-test-lt");
    us.setMemoryAdapter(ls);
    us.writePreference("darkMode", false);
    us.writeMemory("ViewOnlyMode", true, "long");
    us.deleteMemory("ViewOnlyMode", "long");
    const saved = ls.load();
    expect(saved.ViewOnlyMode).to.equal(undefined);
    expect(saved.profile.preferences.darkMode).to.equal(false);
    ls.clear();
  });
});

describe("user-scaffold summarize", () => {
  let us;
  const outline = [
    { id: "unit1", parent: null, title: "Unit 1", tags: "waves" },
    { id: "p1", parent: "unit1", title: "Sound", tags: "waves, sound" },
    { id: "p2", parent: "unit1", title: "Light", tags: ["waves"] },
    { id: "unit2", parent: null, title: "Unit 2", tags: "" },
    { id: "p3", parent: "unit2", title: "Review", tags: "" },
  ];
  beforeEach(() => {
    us = freshScaffold();
    us.recordPageVisit(SITE, "p1");
    us.setPageTrackable(SITE, "p1", 3, {});
    us.recordStatement(SITE, answered("q1", true), {
      page: "p1",
      trackable: true,
    });
    us.recordStatement(SITE, answered("q2", false, 1, 0, false), {
      page: "p1",
      trackable: true,
    });
    us.recordStatement(
      SITE,
      st("vid", "completed", { completion: true }, "video-player"),
      {
        page: "p2",
        trackable: true,
      },
    );
    us.recordStatement(SITE, st("p3", "experienced", {}, "haxcms-page"), {
      page: "p3",
      trackable: false,
    });
  });
  afterEach(() => us.disconnectedCallback());

  it("groups by verb and by element over the whole site", () => {
    const v = us.summarize({ site: SITE, outline, groupBy: "verb" });
    expect(v.groups.answered.statements).to.equal(2);
    expect(v.groups.completed.done).to.equal(1);
    expect(v.groups.experienced.statements).to.equal(1);
    expect(v.totals.accuracy).to.equal(0.5);
    const e = us.summarize({ site: SITE, outline, groupBy: "element" });
    expect(e.groups["multiple-choice"].activities).to.equal(2);
    expect(e.groups["video-player"].done).to.equal(1);
  });

  it("groups by page tag and by section, resolved from the outline", () => {
    const t = us.summarize({ site: SITE, outline, groupBy: "tag" });
    expect(t.groups.waves.activities).to.equal(3);
    expect(t.groups.sound.activities).to.equal(2);
    expect(t.groups["(untagged)"].activities).to.equal(1);
    const s = us.summarize({ site: SITE, outline, groupBy: "section" });
    expect(s.groups.unit1.activities).to.equal(3);
    expect(s.groups.unit1.trackable).to.equal(3);
    expect(s.groups.unit2.activities).to.equal(1);
  });

  it("limits to a scope of the outline", () => {
    const page = us.summarize({
      site: SITE,
      outline,
      scope: "page",
      pageId: "p1",
    });
    expect(page.totals.activities).to.equal(2);
    expect(page.totals.answered).to.equal(2);
    expect(page.totals.correct).to.equal(1);
    const branch = us.summarize({
      site: SITE,
      outline,
      scope: "branch",
      pageId: "unit1",
    });
    expect(branch.pages).to.deep.equal(["unit1", "p1", "p2"]);
    expect(branch.totals.activities).to.equal(3);
    const children = us.summarize({
      site: SITE,
      outline,
      scope: "children",
      pageId: "unit2",
    });
    expect(children.totals.activities).to.equal(1);
    const parent = us.summarize({
      site: SITE,
      outline,
      scope: "parent",
      pageId: "p2",
    });
    expect(parent.totals.activities).to.equal(3);
  });

  it("covers explicit pages, sections under a root and activity kinds", () => {
    // q3 wrong first, then right: right in the end, not right first time
    us.recordStatement(SITE, answered("q3", false), {
      page: "p2",
      trackable: true,
    });
    us.recordStatement(SITE, answered("q3", true, 2), {
      page: "p2",
      trackable: true,
    });
    const only = us.summarize({ site: SITE, outline, pages: ["p2"] });
    expect(only.pages).to.deep.equal(["p2"]);
    expect(only.totals.activities).to.equal(2);
    expect(only.totals.answered).to.equal(1);
    expect(only.totals.correct).to.equal(1);
    expect(only.totals.firstTryCorrect).to.equal(0);
    expect(only.totals.firstTryAccuracy).to.equal(0);
    const all = us.summarize({ site: SITE, outline });
    // q1 right first time, q2 wrong, q3 right on the second try
    expect(all.totals.firstTryCorrect).to.equal(1);
    expect(all.totals.firstTryAccuracy).to.equal(0.333);
    expect(all.totals.accuracy).to.equal(0.667);
    expect(all.totals.engaged).to.equal(4);
    expect(all.totals.engagedDone).to.equal(3);
    expect(all.totals.visited).to.equal(1);
    const under = us.summarize({
      site: SITE,
      outline,
      groupBy: "section",
      pages: ["unit1", "p1", "p2"],
      sectionRoot: "unit1",
    });
    expect(Object.keys(under.groups).sort()).to.deep.equal(["p1", "p2"]);
    expect(under.groups.p1.activities).to.equal(2);
    const kinds = us.summarize({
      site: SITE,
      outline,
      groupBy: "activity",
      kindOf: (a) => (a.tag === "video-player" ? "videos" : ""),
    });
    expect(Object.keys(kinds.groups)).to.deep.equal(["videos"]);
    expect(kinds.totals.activities).to.equal(5);
    const byVerb = us.summarize({ site: SITE, outline, groupBy: "activity" });
    expect(byVerb.groups.answered.activities).to.equal(3);
    const tracked = us.summarize({ site: SITE, outline, trackableOnly: true });
    expect(tracked.totals.activities).to.equal(4);
  });

  it("treats any tag or verb as a plain group key", () => {
    const evil = [
      { id: "p9", parent: null, title: "x", tags: "__proto__, constructor" },
    ];
    us.recordStatement(SITE, answered("q9", true), {
      page: "p9",
      trackable: true,
    });
    const t = us.summarize({ site: SITE, outline: evil, groupBy: "tag" });
    expect(
      Object.prototype.hasOwnProperty.call(t.groups, "__proto__"),
    ).to.equal(true);
    expect(t.groups.constructor.activities).to.equal(1);
    expect({}.activities).to.equal(undefined);
    expect({}.pages).to.equal(undefined);
  });
});

describe("user-scaffold across reloads and tabs", () => {
  const KEY = "user-scaffold-test-reload";
  afterEach(() => new LocalStorageMemoryAdapter(KEY).clear());
  const scaffold = () => {
    const el = globalThis.document.createElement("user-scaffold");
    el.setMemoryAdapter(new LocalStorageMemoryAdapter(KEY));
    el.setStatementAdapter(new MemoryStatementAdapter());
    return el;
  };

  it("keeps activities and visits after a reload", () => {
    const a = scaffold();
    a.recordPageVisit(SITE, "p1");
    a.recordStatement(SITE, answered("q1", true), { page: "p1" });
    readPage(a, "p1");
    a.disconnectedCallback();
    // a new page load reads what the last one saved
    const b = scaffold();
    const site = b.readSite(SITE);
    expect(site.pages.p1.visits).to.equal(1);
    expect(site.activities.q1.done).to.equal(true);
    expect(b.pageProgress(SITE, "p1").status).to.equal("done");
    b.disconnectedCallback();
  });

  it("takes another tab's save before writing its own", () => {
    const older = scaffold(); // opened first, loads an empty profile
    const newer = scaffold();
    newer.recordStatement(SITE, answered("q1", true), { page: "p1" });
    // the browser tells the older tab about the newer tab's save
    globalThis.dispatchEvent(
      new StorageEvent("storage", { key: KEY, newValue: "x" }),
    );
    older.recordPageVisit(SITE, "p2");
    const saved = new LocalStorageMemoryAdapter(KEY).load();
    expect(Object.keys(saved.profile.sites[SITE].activities)).to.deep.equal([
      "q1",
    ]);
    expect(saved.profile.sites[SITE].pages.p2.visits).to.equal(1);
    // other keys are ignored
    globalThis.dispatchEvent(new StorageEvent("storage", { key: "other" }));
    expect(older.readSite(SITE).activities.q1.done).to.equal(true);
    older.disconnectedCallback();
    newer.disconnectedCallback();
  });

  it("repairs a site from its statements, once", () => {
    const us = freshScaffold();
    const stored = [
      st("p1", "experienced", {}, "haxcms-page"),
      answered("q1", false),
      answered("q1", true, 2),
      st("p1", "experienced", {}, "haxcms-page"),
    ];
    const opts = {
      pageOf: () => "p1",
      trackableOf: (tag) => tag !== "haxcms-page",
      pageElement: "haxcms-page",
    };
    expect(us.repairSite(SITE, stored, opts)).to.be.greaterThan(0);
    const site = us.readSite(SITE);
    expect(site.activities.q1.count).to.equal(2);
    expect(site.activities.q1.firstTry).to.equal(false);
    expect(site.activities.p1.trackable).to.equal(false);
    expect(site.pages.p1.visits).to.equal(2);
    expect(us.repairSite(SITE, stored, opts)).to.equal(0);
    expect(us.readSite(SITE).activities.q1.count).to.equal(2);
    expect(us.repairSite("", stored, opts)).to.equal(0);
    expect(us.repairSite(SITE, stored, {})).to.equal(0);
    us.disconnectedCallback();
  });
});

describe("user-scaffold clearAll", () => {
  it("forgets the whole profile and every site's statements", async () => {
    const us = freshScaffold();
    us.writePreference("darkMode", true);
    us.writeMemory("otherKey", 5, "long");
    us.recordStatement("s1", answered("q1", true), { page: "a" });
    us.recordStatement("s2", answered("q2", true), { page: "b" });
    await us.statements("s1");
    await us.clearAll();
    expect(us.readSite("s1")).to.equal(null);
    expect(us.readSite("s2")).to.equal(null);
    expect(us.readPreference("darkMode")).to.equal(null);
    expect(await us.statements("s1")).to.deep.equal([]);
    expect(await us.statements("s2")).to.deep.equal([]);
    expect(us.readMemory("otherKey")).to.equal(5);
    us.disconnectedCallback();
  });

  it("clears each known site when the adapter has no clearAll", async () => {
    const us = freshScaffold();
    const cleared = [];
    us.setStatementAdapter({
      add: async () => true,
      list: async () => [],
      clear: async (site) => cleared.push(site),
    });
    us.recordStatement("s1", answered("q1", true), { page: "a" });
    us.recordStatement("s2", answered("q2", true), { page: "b" });
    await us.clearAll();
    expect(cleared.sort()).to.deep.equal(["s1", "s2"]);
    us.disconnectedCallback();
  });
});

describe("IndexedDB statement adapter", () => {
  it("adds, lists per site and clears (real IndexedDB)", async () => {
    const db = new IndexedDBStatementAdapter({
      dbName: `user-scaffold-test-${Date.now()}`,
    });
    const a = answered("q1", true);
    const b = answered("q2", false);
    expect(await db.add("s1", a)).to.equal(true);
    await db.add("s1", a);
    await db.add("s1", b);
    await db.add("s2", answered("q3", true));
    const list = await db.list("s1");
    expect(list.map((s) => s.id)).to.deep.equal([a.id, b.id]);
    await db.clear("s1");
    expect(await db.list("s1")).to.deep.equal([]);
    expect((await db.list("s2")).length).to.equal(1);
    await db.clearAll();
    expect(await db.list("s2")).to.deep.equal([]);
  });

  it("falls back to memory when IndexedDB is missing", async () => {
    const db = new IndexedDBStatementAdapter({ indexedDB: null });
    db.indexedDB = null;
    const a = answered("q1", true);
    await db.add("s1", a);
    expect((await db.list("s1")).length).to.equal(1);
  });
});

describe("user-scaffold page completion (reading + items)", () => {
  let us;
  beforeEach(() => {
    us = freshScaffold();
  });
  afterEach(() => {
    us.disconnectedCallback();
  });
  const media = (id, verb, share) =>
    st(
      id,
      verb,
      {
        completion: verb === "completed",
        extensions: { [VIDEO_PROGRESS]: share },
      },
      "video-player",
    );

  it("keeps the fields consumers read and adds percent and items", () => {
    const empty = us.pageProgress(SITE, "nope");
    expect(empty).to.deep.include({
      status: "not-started",
      engaged: 0,
      done: 0,
      trackable: 0,
      percent: 0,
    });
    expect(empty.items).to.have.length(1);
    expect(empty.items[0]).to.deep.include({ kind: "reading", done: false });
    us.recordPageVisit(SITE, "p1", { url: "https://s.test/p1" });
    const p = us.pageProgress(SITE, "p1");
    expect(p).to.have.keys([
      "status",
      "engaged",
      "done",
      "trackable",
      "percent",
      "reading",
      "items",
      "itemsDone",
      "itemsTotal",
    ]);
    expect(p.status).to.equal("visited");
    expect(p.reading).to.deep.equal({
      key: "https://s.test/p1",
      kind: "reading",
      tag: "",
      progress: 0,
      done: false,
    });
  });

  it("averages reading and every item, partial media progress included (83%)", () => {
    us.recordPageVisit(SITE, "p1");
    us.setPageTrackable(SITE, "p1", 2, {
      "multiple-choice": 1,
      "video-player": 1,
    });
    readPage(us, "p1");
    us.recordStatement(SITE, answered("q1", true), {
      page: "p1",
      trackable: true,
    });
    us.recordStatement(SITE, media("vid", "attempted"), {
      page: "p1",
      tag: "video-player",
      trackable: true,
    });
    us.recordStatement(SITE, media("vid", "progressed", 0.5), {
      page: "p1",
      tag: "video-player",
      trackable: true,
    });
    const p = us.pageProgress(SITE, "p1");
    expect(p.status).to.equal("in-progress");
    expect(p.percent).to.equal(0.833);
    expect(p.itemsDone).to.equal(2);
    expect(p.itemsTotal).to.equal(3);
    expect(
      p.items.map(({ key, tag, progress, done }) => [key, tag, progress, done]),
    ).to.deep.equal([
      ["https://s.test/p1", "haxcms-page", 1, true],
      ["q1", "multiple-choice", 1, true],
      ["vid", "video-player", 0.5, false],
    ]);
    // progress never goes back
    us.recordStatement(SITE, media("vid", "progressed", 0.2), {
      page: "p1",
      tag: "video-player",
      trackable: true,
    });
    expect(us.readActivity(SITE, "vid").progress).to.equal(0.5);
    us.recordStatement(SITE, media("vid", "completed", 0.95), {
      page: "p1",
      tag: "video-player",
      trackable: true,
    });
    const after = us.pageProgress(SITE, "p1");
    expect(after.status).to.equal("done");
    expect(after.percent).to.equal(1);
  });

  it("counts items not engaged yet as 0, by tag", () => {
    us.recordPageVisit(SITE, "p1");
    us.setPageTrackable(SITE, "p1", 3, {
      "multiple-choice": 2,
      "bullet-check-list": 1,
    });
    us.recordStatement(SITE, answered("q1", true), {
      page: "p1",
      trackable: true,
    });
    readPage(us, "p1", 0.5);
    const p = us.pageProgress(SITE, "p1");
    expect(p.items.map((i) => [i.key, i.progress])).to.deep.equal([
      ["https://s.test/p1", 0.5],
      ["q1", 1],
      ["multiple-choice#2", 0],
      ["bullet-check-list#1", 0],
    ]);
    expect(p.percent).to.equal(0.375);
    expect(p.status).to.equal("in-progress");
  });

  it("a page of text alone is done once read, and counts in the site", () => {
    us.recordPageVisit(SITE, "p1");
    us.recordPageVisit(SITE, "p2");
    expect(us.siteProgress(SITE, ["p1", "p2"]).engaged).to.equal(false);
    readPage(us, "p1", 0.25);
    expect(us.pageStatus(SITE, "p1")).to.equal("in-progress");
    expect(us.siteProgress(SITE, ["p1", "p2"]).engaged).to.equal(true);
    readPage(us, "p1", 0.75);
    expect(us.pageProgress(SITE, "p1").percent).to.equal(0.75);
    readPage(us, "p1");
    readPage(us, "p2");
    const site = us.siteProgress(SITE, ["p1", "p2", "p3"]);
    expect(site).to.deep.include({ done: 2, total: 3, engaged: true });
    expect(site.byPage).to.deep.equal({
      p1: "done",
      p2: "done",
      p3: "not-started",
    });
    expect(site.percentByPage).to.deep.equal({ p1: 1, p2: 1, p3: 0 });
    expect(site.percent).to.equal(0.667);
  });

  it("reads progress given as a percentage and ignores junk", () => {
    us.recordStatement(SITE, media("v1", "progressed", 50), {
      page: "p1",
      trackable: true,
    });
    expect(us.readActivity(SITE, "v1").progress).to.equal(0.5);
    us.recordStatement(SITE, media("v2", "progressed", "nope"), {
      page: "p1",
      trackable: true,
    });
    expect(us.readActivity(SITE, "v2").progress).to.equal(undefined);
  });

  it("rebuilds reading from stored statements (repair)", () => {
    const stored = [
      st("https://s.test/p1", "experienced", {}, "haxcms-page"),
      reading("https://s.test/p1", "progressed", 0.5),
      reading("https://s.test/p1", "completed", 1),
    ];
    us.repairSite(SITE, stored, {
      pageOf: () => "p1",
      trackableOf: (tag) => tag !== "haxcms-page",
      pageElement: "haxcms-page",
    });
    const p = us.pageProgress(SITE, "p1");
    expect(p.reading.done).to.equal(true);
    expect(p.status).to.equal("done");
  });
});

describe("user-scaffold data saved before reading was tracked", () => {
  // a profile as the previous version saved it: no migrations, no reading,
  // no progress
  const legacy = () => ({
    profile: {
      v: 1,
      preferences: {},
      session: { visits: 3 },
      sites: {
        [SITE]: {
          url: "https://s.test/",
          title: "Old",
          actor: {
            objectType: "Agent",
            account: { homePage: "https://s.test/", name: "x" },
          },
          pages: {
            p1: {
              title: "Done",
              url: "https://s.test/p1",
              visits: 2,
              activities: ["https://s.test/p1", "q1", "q2"],
              trackable: 2,
              trackableByTag: { "multiple-choice": 2 },
            },
            p2: {
              title: "Half",
              visits: 1,
              activities: ["q3"],
              trackable: 2,
              trackableByTag: { "multiple-choice": 2 },
            },
            p3: { title: "Text", visits: 1, activities: [] },
          },
          activities: {
            "https://s.test/p1": {
              page: "p1",
              tag: "haxcms-page",
              trackable: false,
              done: false,
              count: 2,
              verbs: { experienced: 2 },
            },
            q1: { page: "p1", tag: "multiple-choice", done: true, count: 1 },
            q2: { page: "p1", tag: "multiple-choice", done: true, count: 1 },
            q3: { page: "p2", tag: "multiple-choice", done: true, count: 1 },
          },
          counts: { byElement: {}, byVerb: {} },
          statementCount: 4,
        },
      },
    },
  });
  const load = (data) => {
    const el = globalThis.document.createElement("user-scaffold");
    const mem = new MemoryMemoryAdapter();
    mem.save(data);
    el.setMemoryAdapter(mem);
    el.setStatementAdapter(new MemoryStatementAdapter());
    return el;
  };

  it("keeps pages that were done done, and nothing else changes", () => {
    const us = load(legacy());
    const site = us.siteProgress(SITE, ["p1", "p2", "p3"]);
    expect(site.byPage).to.deep.equal({
      p1: "done",
      p2: "in-progress",
      p3: "visited",
    });
    expect(site.done).to.equal(1);
    expect(site.engaged).to.equal(true);
    const p1 = us.pageProgress(SITE, "p1");
    expect(p1).to.deep.include({
      engaged: 2,
      done: 2,
      trackable: 2,
      percent: 1,
    });
    expect(p1.reading).to.deep.include({
      key: "https://s.test/p1",
      progress: 1,
      done: true,
    });
    // p2: reading 0, one of two done
    expect(us.pageProgress(SITE, "p2").percent).to.equal(0.333);
    const saved = us._memoryAdapter.load().profile;
    expect(saved.migrations.readingProgress).to.be.a("string");
    expect(saved.sites[SITE].pages.p1.legacyRead).to.equal(true);
    expect(saved.sites[SITE].pages.p2.legacyRead).to.equal(undefined);
    expect(saved.sites[SITE].pages.p3.legacyRead).to.equal(undefined);
    us.disconnectedCallback();
  });

  it("runs once: later data is not marked read", () => {
    const us = load(legacy());
    us.readProfile();
    us.recordStatement(SITE, answered("q4", true), {
      page: "p2",
      trackable: true,
    });
    // p2 now has every trackable done, but it was not read
    expect(us.pageStatus(SITE, "p2")).to.equal("in-progress");
    us.disconnectedCallback();
  });
});

describe("user-scaffold activity state (where the learner is)", () => {
  let us;
  beforeEach(() => {
    us = freshScaffold();
  });
  afterEach(() => {
    us.disconnectedCallback();
  });
  const media = (verb, share) =>
    st(
      "vid",
      verb,
      share == null
        ? {}
        : {
            completion: verb === "completed",
            extensions: { [VIDEO_PROGRESS]: share },
          },
      "video-player",
    );

  it("keeps each milestone sent, once", () => {
    us.recordStatement(SITE, media("attempted"), { page: "p1" });
    us.recordStatement(SITE, media("progressed", 0.25), { page: "p1" });
    us.recordStatement(SITE, media("progressed", 0.5), { page: "p1" });
    us.recordStatement(SITE, media("progressed", 0.5), { page: "p1" });
    const act = us.readActivity(SITE, "vid");
    expect(act.milestones).to.deep.equal([
      "attempted",
      "progressed@0.25",
      "progressed@0.5",
    ]);
    expect(milestoneKey("completed", 1)).to.equal("completed");
    expect(milestoneKey("progressed", 0.75)).to.equal("progressed@0.75");
  });

  it("saves state without adding a statement", async () => {
    us.recordStatement(SITE, media("attempted"), { page: "p1" });
    const before = us.readSite(SITE).statementCount;
    const act = us.updateActivityState(
      SITE,
      "vid",
      { covered: [[0, 9]], resume: 9.5, progress: 0.1 },
      { page: "p1", tag: "video-player" },
    );
    expect(act.state).to.deep.equal({ covered: [[0, 9]], resume: 9.5 });
    expect(act.progress).to.equal(0.1);
    expect(us.readSite(SITE).statementCount).to.equal(before);
    expect((await us.statements(SITE)).length).to.equal(1);
  });

  it("coverage only grows, progress never goes back, resume is replaced", () => {
    us.updateActivityState(SITE, "vid", {
      covered: [[0, 20]],
      resume: 20,
      progress: 0.4,
    });
    const act = us.updateActivityState(SITE, "vid", {
      covered: [
        [10, 12],
        [30, 35],
      ],
      resume: 12,
      progress: 0.2,
    });
    expect(act.state.covered).to.deep.equal([
      [0, 20],
      [30, 35],
    ]);
    expect(act.state.resume).to.equal(12);
    expect(act.progress).to.equal(0.4);
  });

  it("links the activity to its page and ignores bad ids", () => {
    us.updateActivityState(SITE, "vid", { resume: 3 }, { page: "p1" });
    expect(us.readSite(SITE).pages.p1.activities).to.include("vid");
    expect(us.updateActivityState(SITE, "__proto__", { resume: 1 })).to.equal(
      null,
    );
    expect(us.updateActivityState("", "vid", { resume: 1 })).to.equal(null);
    expect(us.updateActivityState(SITE, "vid", null)).to.equal(null);
  });

  it("state saved for page reading is the reading item, not an activity", () => {
    // reading checkpoints seen, before any reading statement was sent
    us.updateActivityState(
      SITE,
      "https://x.test/p9",
      { covered: [[1, 1]] },
      { page: "p9", tag: "haxcms-page", trackable: false, reading: true },
    );
    us.updateActivityState(
      SITE,
      "https://x.test/p9",
      { covered: [[0, 0]] },
      { page: "p9", reading: true },
    );
    const act = us.readActivity(SITE, "https://x.test/p9");
    expect(act.reading).to.equal(true);
    expect(act.state.covered).to.deep.equal([[0, 1]]);
    const pp = us.pageProgress(SITE, "p9");
    expect(pp.itemsTotal).to.equal(1);
    expect(pp.trackable).to.equal(0);
    expect(pp.reading.key).to.equal("https://x.test/p9");
    expect(pp.reading.done).to.equal(false);
  });

  it("keeps state when the activity is rebuilt from its statements", () => {
    us.updateActivityState(SITE, "vid", {
      covered: [[0, 50]],
      resume: 50,
      progress: 0.5,
    });
    const stored = [media("attempted"), media("progressed", 0.25)];
    us.repairSite(SITE, stored, { pageOf: () => "p1" });
    const act = us.readActivity(SITE, "vid");
    expect(act.count).to.equal(2);
    expect(act.state.covered).to.deep.equal([[0, 50]]);
    expect(act.progress).to.equal(0.5);
  });

  it("merges ranges and caps how many are kept", () => {
    expect(
      mergeRanges([
        [5, 7],
        [0, 2],
        [3, 4],
        [9, 9],
        ["x", 1],
        [12, 10],
      ]),
    ).to.deep.equal([
      [0, 7],
      [9, 12],
    ]);
    const many = [];
    for (let i = 0; i < 500; i++) {
      many.push([i * 3, i * 3]);
    }
    expect(mergeRanges(many).length).to.equal(200);
  });
});
