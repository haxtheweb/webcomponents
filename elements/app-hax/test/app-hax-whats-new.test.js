import { expect, fixture, html, waitUntil } from "@open-wc/testing";

globalThis.appSettings = {};

const { UserScaffoldInstance } =
  await import("@haxtheweb/user-scaffold/user-scaffold.js");
const data = await import("../lib/v2/app-hax-whats-new-data.js");
await import("../lib/v2/app-hax-whats-new.js");
await import("../lib/v2/app-hax-attention.js");

const FEATURE = {
  uuid: "1d0d9f37-8a0d-4b35-98c5-5a2612df1370",
  key: "feature",
  label: "Feature",
  icon: "icons:stars",
  color: "--ddd-primary-8",
  ink: "black",
};
const item = (uuid, kind = "update", over = {}) => ({
  uuid,
  slug: uuid,
  kind,
  type: FEATURE.uuid,
  label: `Entry ${uuid}`,
  description: `About ${uuid}`,
  ...over,
});
const FEED = {
  types: [FEATURE],
  items: [item("a"), item("b"), item("c"), item("t1", "tip")],
};

function forgetSeen() {
  UserScaffoldInstance.writePreference(data.WHATS_NEW_PREFERENCE, {});
}

describe("What's New data (haxtheweb/issues#3172)", () => {
  beforeEach(forgetSeen);

  it("loads the shipped feed with a picture url for each screenshot", async () => {
    data.resetWhatsNew();
    const feed = await data.loadWhatsNew("en");
    expect(feed.types.length).to.equal(6);
    expect(feed.items.length).to.be.greaterThan(0);
    const shot = feed.items.find(
      (e) => e.visual && e.visual.mode === "screenshot",
    );
    expect(shot.visual.src).to.contain("/lib/whats-new/visuals/");
    expect(shot.visual.alt).to.not.equal("");
    // the feed never says which release a site runs
    expect(JSON.stringify(feed)).to.not.contain("version");
  });

  it("drops entries it cannot show", () => {
    const feed = data.normalizeFeed({
      types: [FEATURE],
      items: [item("ok"), item("orphan", "update", { type: "nope" }), {}],
    });
    expect(feed.items.map((e) => e.uuid)).to.deep.equal(["ok"]);
  });

  it("lays translations over the English text", () => {
    const feed = data.translateFeed(FEED, {
      a: { label: "Entrada A" },
      [FEATURE.uuid]: { label: "Función" },
    });
    expect(feed.items[0].label).to.equal("Entrada A");
    expect(feed.items[0].description).to.equal("About a");
    expect(feed.types[0].label).to.equal("Función");
  });

  it("counts updates (not tips) until each person has seen them", () => {
    expect(data.unseenUpdates(FEED.items, "ada").length).to.equal(3);
    data.markWhatsNewSeen("ada", ["a", "t1"], FEED.items);
    expect(
      data.unseenUpdates(FEED.items, "ada").map((e) => e.uuid),
    ).to.deep.equal(["b", "c"]);
    // someone else on the same browser still has everything new
    expect(data.unseenUpdates(FEED.items, "grace").length).to.equal(3);
  });

  it("forgets seen entries that left the feed", () => {
    data.markWhatsNewSeen("ada", ["gone", "a"]);
    data.markWhatsNewSeen("ada", ["b"], FEED.items);
    expect(data.seenWhatsNew("ada")).to.deep.equal(["a", "b"]);
  });

  it("picks the same tip all day, as the announcements plugin does", () => {
    const tips = [item("t1", "tip"), item("t2", "tip"), item("t3", "tip")];
    const day = new Date("2026-12-02T08:00:00Z");
    const later = new Date("2026-12-02T23:00:00Z");
    expect(data.tipOfTheDay(tips, day)).to.equal(data.tipOfTheDay(tips, later));
    // FNV-1a over "2026-12-02:" (the plugin's "<day>:<seed>", no seed)
    let h = 0x811c9dc5;
    for (const b of new TextEncoder().encode("2026-12-02:")) {
      h ^= b;
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    expect(data.tipOfTheDay(tips, day)).to.equal(tips[h % tips.length]);
    expect(data.tipOfTheDay([item("a")], day)).to.equal(null);
  });
});

describe("app-hax-whats-new", () => {
  beforeEach(forgetSeen);

  async function openAt(uuid) {
    const el = await fixture(html`<app-hax-whats-new></app-hax-whats-new>`);
    el.items = FEED.items;
    el.types = FEED.types;
    await el.openAt(uuid);
    await el.updateComplete;
    return el;
  }

  it("opens at an entry and marks it seen", async () => {
    const el = await openAt("b");
    expect(el.index).to.equal(1);
    expect(el.shadowRoot.querySelector("#entry-title").textContent).to.equal(
      "Entry b",
    );
    expect(data.seenWhatsNew("")).to.deep.equal(["b"]);
    // still flagged new while it is open
    expect(el.shadowRoot.querySelector(".flag").textContent).to.equal("New");
  });

  it("steps through entries, seeing each, and closes on Done", async () => {
    const el = await openAt();
    const next = () =>
      [...el.shadowRoot.querySelectorAll(".button-group .hax-ui-btn")].pop();
    next().click();
    await el.updateComplete;
    next().click();
    await el.updateComplete;
    next().click();
    await el.updateComplete;
    expect(el.index).to.equal(3);
    expect(el.shadowRoot.querySelector(".flag").textContent).to.equal("Tip");
    expect(next().textContent).to.contain("Done");
    expect(data.unseenUpdates(FEED.items, "")).to.deep.equal([]);
    next().click();
    await el.updateComplete;
    expect(el.open).to.equal(false);
  });

  it("shows the screenshot with its alt text, or the type's mark", async () => {
    const el = await fixture(html`<app-hax-whats-new></app-hax-whats-new>`);
    el.types = FEED.types;
    el.items = [
      item("shot", "update", {
        visual: {
          mode: "screenshot",
          file: "x.webp",
          src: "/x.webp",
          alt: "The workbench",
        },
      }),
      item("plain"),
    ];
    await el.openAt("shot");
    await el.updateComplete;
    expect(
      el.shadowRoot.querySelector(".visual img").getAttribute("alt"),
    ).to.equal("The workbench");
    el._go(1);
    await el.updateComplete;
    expect(el.shadowRoot.querySelector(".visual img")).to.equal(null);
    expect(
      el.shadowRoot.querySelector(".visual.mark simple-icon-lite").icon,
    ).to.equal("icons:stars");
  });
});

describe("app-hax-attention with What's New", () => {
  beforeEach(forgetSeen);

  async function bell(sites = []) {
    // let the bell's own feed load settle before handing it test data
    await data.loadWhatsNew();
    const el = await fixture(html`<app-hax-attention></app-hax-attention>`);
    await waitUntil(() => el.messages.length > 0, "the feed loads");
    el.messages = FEED.items;
    el.types = FEED.types;
    el.sites = sites;
    el._countUnseen();
    await el.updateComplete;
    return el;
  }

  it("counts new updates on the bell when the sites are fine", async () => {
    const el = await bell();
    expect(el.unseen).to.equal(3);
    const badge = el.shadowRoot.querySelector(
      ".attention-count .ddd-indicator",
    );
    expect(badge.getAttribute("data-tone")).to.equal("info");
    expect(badge.textContent.trim()).to.equal("3");
    expect(el.summary(el.findings)).to.equal("What's new: 3 new");
  });

  it("adds news to the site count, in the site problem's tone", async () => {
    const el = await bell([
      {
        id: "x",
        title: "x",
        slug: "/sites/x/",
        metadata: { site: { status: { pageCheck: { state: "fix", fix: 1 } } } },
      },
    ]);
    const badge = el.shadowRoot.querySelector(
      ".attention-count .ddd-indicator",
    );
    expect(badge.getAttribute("data-tone")).to.equal("error");
    expect(badge.textContent.trim()).to.equal("4");
    expect(el.summary(el.findings)).to.equal(
      "1 site to fix. What's new: 3 new",
    );
  });

  it("lists updates, today's tip and a way into all of them", async () => {
    const el = await bell();
    const rows = [
      ...el.shadowRoot.querySelectorAll(
        'app-hax-user-menu-button[slot="post-menu"]',
      ),
    ];
    expect(rows.map((r) => r.label)).to.deep.equal([
      "Entry a",
      "Entry b",
      "Entry c",
      "Tip of the day",
      "See everything new",
    ]);
    expect(rows[0].description).to.equal("New · Feature");
    expect(rows[3].description).to.equal("Entry t1");
  });

  it("drops the count as entries are seen", async () => {
    const el = await bell();
    data.markWhatsNewSeen("", ["a", "b", "c"], FEED.items);
    await el.updateComplete;
    expect(el.unseen).to.equal(0);
    expect(el.shadowRoot.querySelector(".attention-count")).to.equal(null);
  });
});
