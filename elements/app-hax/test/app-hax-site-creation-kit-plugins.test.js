import { fixture, expect, html, waitUntil } from "@open-wc/testing";

globalThis.appSettings = {};

const { store } = await import("../lib/v2/AppHaxStore.js");
await import("../lib/v2/app-hax-site-creation-modal.js");
const { AppHaxBackendAPI } = await import("../lib/v2/AppHaxBackendAPI.js");
const { kitPluginIds, kitPluginRows, kitPluginsToSend } =
  await import("../lib/v2/app-hax-kit-plugins.js");

const plugin = (id, more = {}) => ({
  id,
  title: id[0].toUpperCase() + id.slice(1),
  description: `What ${id} does.`,
  status: "available",
  enabled: false,
  enableScopes: ["site", "system"],
  offered: true,
  dependencies: [],
  ...more,
});

const REGISTRY = [
  plugin("comments", { dependencies: ["store@^1"] }),
  plugin("store"),
  plugin("poll"),
  plugin("log", { enabled: true, status: "active", scope: "system" }),
  plugin("importer", { enableScopes: ["system"], offered: false }),
  plugin("blocked", { blocked: true, status: "refused" }),
  plugin("lti", { dependencies: ["keys"] }),
  plugin("guard", { dependencies: ["lti"] }),
];

const byId = (rows) => Object.fromEntries(rows.map((r) => [r.id, r]));

describe("Kit plugins: the rules", () => {
  it("reads the ids a Kit names, once each, and drops bad ones", () => {
    expect(
      kitPluginIds({
        site: { plugins: ["poll", "poll", "../x", 4, null, "log"] },
      }),
    ).to.deep.equal(["poll", "log"]);
    expect(kitPluginIds(null)).to.deep.equal([]);
    expect(kitPluginIds({ site: { plugins: "poll" } })).to.deep.equal([]);
  });

  it("starts every one that can be turned on checked", () => {
    const rows = kitPluginRows(["poll", "store"], REGISTRY);
    expect(rows.every((r) => r.on && !r.fixed)).to.equal(true);
    expect(kitPluginsToSend(rows)).to.deep.equal(["poll", "store"]);
  });

  it("keeps on what a checked one needs, and lets go when it is unchecked", () => {
    let r = byId(kitPluginRows(["comments", "store"], REGISTRY, ["store"]));
    expect(r.store).to.include({ on: true, fixed: true, state: "needed" });
    expect(r.store.list).to.deep.equal(["Comments"]);
    r = byId(kitPluginRows(["comments", "store"], REGISTRY, ["comments"]));
    expect(r.store).to.include({ on: true, fixed: false });
    const none = kitPluginRows(["comments", "store"], REGISTRY, [
      "comments",
      "store",
    ]);
    expect(kitPluginsToSend(none)).to.deep.equal([]);
  });

  it("stops one whose requirement the Kit doesn't name", () => {
    const [row] = kitPluginRows(["comments"], REGISTRY);
    expect(row).to.include({ on: false, fixed: true, state: "requires" });
    expect(row.list).to.deep.equal(["Store"]);
  });

  it("follows a missing requirement down the chain", () => {
    const r = byId(kitPluginRows(["guard", "lti"], REGISTRY));
    expect(r.lti.state).to.equal("requires");
    expect(r.guard.state).to.equal("requires");
    expect(r.guard.list).to.deep.equal(["Lti"]);
  });

  it("counts a requirement that is on for every site", () => {
    const registry = REGISTRY.map((p) =>
      p.id === "store" ? { ...p, enabled: true, status: "inactive" } : p,
    );
    const rows = kitPluginRows(["comments"], registry);
    expect(kitPluginsToSend(rows)).to.deep.equal(["comments"]);
  });

  it("says which can't be turned on, and never sends them", () => {
    const rows = kitPluginRows(
      ["log", "importer", "blocked", "nowhere"],
      REGISTRY,
    );
    expect(rows.map((r) => r.state)).to.deep.equal([
      "everywhere",
      "unavailable",
      "unavailable",
      "missing",
    ]);
    expect(rows.every((r) => r.fixed)).to.equal(true);
    expect(rows[0].on).to.equal(true);
    expect(kitPluginsToSend(rows)).to.deep.equal([]);
  });

  it("stops one that can't run where this HAXcms runs, with the reason", () => {
    const why = "Needs running commands on the machine";
    const registry = [
      plugin("rsync", { unfit: [{ key: "backend.process", message: why }] }),
      plugin("after", { dependencies: ["rsync"] }),
      plugin("poll", {
        limited: [{ key: "backend.visitors", message: "Needs visitors" }],
        targets: { server: "full", browser: "limited" },
      }),
    ];
    const r = byId(kitPluginRows(["rsync", "after", "poll"], registry));
    expect(r.rsync).to.include({ on: false, fixed: true, state: "unfit" });
    expect(r.rsync.list).to.deep.equal([why]);
    expect(r.after.state).to.equal("requires");
    // limited only says so: it still turns on
    expect(r.poll).to.include({ on: true, fixed: false, server: true });
    expect(r.poll.limited).to.deep.equal(["Needs visitors"]);
    expect(kitPluginsToSend(Object.values(r))).to.deep.equal(["poll"]);
  });

  it("does not hang when two need each other", () => {
    const loop = [
      plugin("a", { dependencies: ["b"] }),
      plugin("b", { dependencies: ["a"] }),
    ];
    const rows = kitPluginRows(["a", "b"], loop);
    expect(kitPluginsToSend(rows)).to.deep.equal(["a", "b"]);
  });

  it("offers the Kit's ids when the list could not be read", () => {
    const rows = kitPluginRows(["poll", "nowhere"], null);
    expect(rows.map((r) => r.title)).to.deep.equal(["poll", "nowhere"]);
    expect(kitPluginsToSend(rows)).to.deep.equal(["poll", "nowhere"]);
  });

  it("hides a helper only while something in the Kit needs it", () => {
    const registry = REGISTRY.map((p) =>
      p.id === "store" ? { ...p, hidden: true } : p,
    );
    const r = byId(kitPluginRows(["comments", "store"], registry));
    expect(r.store.hidden).to.equal(true);
    expect(kitPluginsToSend(Object.values(r))).to.include("store");
    expect(kitPluginRows(["store"], registry)[0].hidden).to.equal(false);
  });
});

describe("Kit plugins: the create dialog", () => {
  let saved;
  beforeEach(() => {
    saved = store.AppHaxAPI;
  });
  afterEach(() => {
    store.AppHaxAPI = saved;
    store.skeletonPlugins = null;
    store.skeletonMachineName = null;
    document.body.style.overflow = "";
  });

  const api = (answer, supported = true) => {
    const calls = [];
    return {
      calls,
      lastResponse: {},
      supportsCall: (c) => supported && c === "listSystemPlugins",
      makeCall: async (c) => {
        calls.push(c);
        return typeof answer === "function" ? answer() : answer;
      },
    };
  };

  async function open(theApi, plugins, extra = {}) {
    store.AppHaxAPI = theApi;
    const el = await fixture(
      html`<app-hax-site-creation-modal></app-hax-site-creation-modal>`,
    );
    el.title = "Club Website";
    el.siteName = "Book club";
    el.skeletonMachineName = "club-website";
    el.skeletonData = {
      site: { plugins },
      build: { structure: "from-skeleton", items: [] },
    };
    Object.assign(el, extra);
    el.openModal();
    await el._pluginsLoaded;
    await el.updateComplete;
    return el;
  }

  const fields = (el) => [
    ...el.shadowRoot.querySelectorAll(".kit-plugins simple-fields-field"),
  ];
  const ok = { status: 200, data: REGISTRY };

  it("asks nothing and shows nothing for a Kit with no plugins", async () => {
    const a = api(ok);
    const el = await open(a, undefined);
    expect(a.calls).to.deep.equal([]);
    expect(fields(el)).to.have.length(0);
    el.closeModal();
  });

  it("shows nothing when the backend has no plugins, and leaves them out", async () => {
    const el = await open(api(ok, false), ["poll"]);
    expect(fields(el)).to.have.length(0);
    await el.createSite();
    expect(store.skeletonPlugins).to.equal(null);
    el.closeModal();
  });

  it("ignores a Kit's list on an import: only the site's own counts", async () => {
    const el = await open(api(ok), ["poll"], {
      skeletonData: {
        site: { plugins: ["poll"] },
        build: { structure: "import", items: [] },
      },
    });
    expect(fields(el)).to.have.length(0);
    el.closeModal();
  });

  it("offers what an imported site had on, says so, and sends what is kept", async () => {
    const el = await open(api(ok), [], {
      skeletonData: {
        site: {},
        build: {
          structure: "import",
          items: [],
          plugins: ["comments", "store", "poll", "nowhere", "../x"],
        },
      },
      skeletonMachineName: null,
    });
    const f = fields(el);
    expect(f.map((x) => x.label)).to.deep.equal([
      "Comments",
      "Store",
      "Poll",
      "nowhere",
    ]);
    expect(f.map((x) => x.value)).to.deep.equal([true, true, true, false]);
    const box = el.shadowRoot.querySelector(".kit-plugins");
    expect(box.querySelector("legend").textContent.trim()).to.equal(
      "Plugins this site had on",
    );
    expect(box.textContent).to.contain("settings don't come with the site");
    await expect(el).shadowDom.to.be.accessible();
    el._toggleKitPlugin("poll", false);
    await el.createSite();
    expect(store.skeletonPlugins).to.deep.equal(["comments", "store"]);
    el.closeModal();
  });

  it("asks nothing for an import that names no plugins", async () => {
    const a = api(ok);
    const el = await open(a, [], {
      skeletonData: { site: {}, build: { structure: "import", items: [] } },
      skeletonMachineName: null,
    });
    expect(a.calls).to.deep.equal([]);
    expect(fields(el)).to.have.length(0);
    el.closeModal();
  });

  it("offers them checked, with what each does, and is accessible", async () => {
    const el = await open(api(ok), ["comments", "store", "poll", "nowhere"]);
    const f = fields(el);
    expect(f.map((x) => x.label)).to.deep.equal([
      "Comments",
      "Store",
      "Poll",
      "nowhere",
    ]);
    expect(f.map((x) => x.value)).to.deep.equal([true, true, true, false]);
    expect(f.map((x) => x.disabled)).to.deep.equal([false, true, false, true]);
    const about = f.map((x) =>
      x.parentElement
        .querySelector(".kit-plugin-about")
        .textContent.replace(/\s+/g, " ")
        .trim(),
    );
    expect(about).to.deep.equal([
      "What comments does.",
      "Needed by Comments. What store does.",
      "What poll does.",
      "Not installed here, so it can't be turned on.",
    ]);
    await expect(el).shadowDom.to.be.accessible();
    el.closeModal();
  });

  it("sends the ones kept, by clicking the real checkbox", async () => {
    const el = await open(api(ok), ["comments", "store", "poll"]);
    const poll = fields(el)[2];
    await waitUntil(() => poll.field);
    poll.field.click();
    await waitUntil(() => el._pluginsOff.length === 1);
    await el.updateComplete;
    await el.createSite();
    expect([...store.skeletonPlugins]).to.deep.equal(["comments", "store"]);
    el.closeModal();
  });

  it("sends an empty list when every one is unchecked", async () => {
    const el = await open(api(ok), ["poll"]);
    el._toggleKitPlugin("poll", false);
    await el.createSite();
    expect([...store.skeletonPlugins]).to.deep.equal([]);
    el.closeModal();
  });

  it("still offers them by id when the list fails", async () => {
    const el = await open(
      api(() => {
        throw new Error("offline");
      }),
      ["poll"],
    );
    expect(fields(el).map((x) => x.label)).to.deep.equal(["poll"]);
    el.closeModal();
  });

  it("drops an answer that comes after the dialog closed", async () => {
    let release;
    const wait = new Promise((r) => {
      release = r;
    });
    const a = api(() => wait);
    store.AppHaxAPI = a;
    const el = await fixture(
      html`<app-hax-site-creation-modal></app-hax-site-creation-modal>`,
    );
    el.skeletonMachineName = "club-website";
    el.skeletonData = { site: { plugins: ["poll"] }, build: {} };
    el.openModal();
    el.closeModal();
    release(ok);
    await el._pluginsLoaded;
    expect(el._pluginRegistry).to.equal(undefined);
  });

  it("says which weren't turned on once the site is made", async () => {
    const el = await open(api(ok), ["comments", "store", "poll"]);
    el.currentStep = 3;
    el.siteUrl = "/sites/book-club/";
    el._readKitPluginResult({
      plugins: {
        enabled: ["store"],
        skipped: [
          { id: "poll", reason: "refused", message: "raw engine text" },
          { id: "comments", reason: "refused", dependencies: ["store"] },
        ],
      },
    });
    await el.updateComplete;
    const note = el.shadowRoot.querySelector(".kit-plugin-results");
    expect(note.textContent).to.contain("Poll");
    expect(note.textContent).to.contain("could not turn it on");
    expect(note.textContent).to.contain("Needs Store");
    expect(note.textContent).to.not.contain("raw engine text");
    expect(note.querySelector("a").href).to.match(
      /\/sites\/book-club\/\?admin=admin-plugins$/,
    );
    await expect(el).shadowDom.to.be.accessible();
    el.closeModal();
  });
});

describe("Kit plugins: the createSite request", () => {
  afterEach(() => {
    store.skeletonPlugins = null;
    store.skeletonMachineName = null;
  });

  it("adds build.plugins only for a Kit the backend resolves", () => {
    const api = new AppHaxBackendAPI();
    store.site.structure = "from-skeleton";
    store.skeletonMachineName = "club-website";
    store.skeletonPlugins = [];
    expect(api._formatSitePostData().build.plugins).to.deep.equal([]);
    store.skeletonPlugins = ["poll"];
    expect(api._formatSitePostData().build.plugins).to.deep.equal(["poll"]);
    store.skeletonPlugins = null;
    expect(api._formatSitePostData().build).to.not.have.property("plugins");
    store.skeletonPlugins = ["poll"];
    store.site.structure = "website";
    expect(api._formatSitePostData().build).to.not.have.property("plugins");
  });

  it("sends an import's kept plugins, and nothing when none are kept", () => {
    const api = new AppHaxBackendAPI();
    store.site.structure = "import";
    store.skeletonMachineName = null;
    store.skeletonPlugins = ["comments"];
    expect(api._formatSitePostData().build.plugins).to.deep.equal(["comments"]);
    store.skeletonPlugins = [];
    expect(api._formatSitePostData().build).to.not.have.property("plugins");
    store.skeletonPlugins = null;
    expect(api._formatSitePostData().build).to.not.have.property("plugins");
  });
});
