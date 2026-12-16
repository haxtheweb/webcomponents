import { fixture, expect, html, waitUntil } from "@open-wc/testing";
import { MicroFrontendRegistry } from "@haxtheweb/micro-frontend-registry/micro-frontend-registry.js";
import { store } from "../lib/core/haxcms-site-store.js";
import "../lib/core/haxcms-regions-admin.js";

// Appearance › Regions (haxtheweb/issues#3408): every region record, by
// region, with where it shows; records are edited where they show.
const RECORDS = [
  {
    id: "call-us",
    title: "Call us",
    location: "regions/call-us.html",
    order: 1,
    metadata: { region: "footerPrimary", visibility: "everywhere", page: null },
  },
  {
    id: "about-note",
    title: "About note",
    location: "regions/about-note.html",
    order: 0,
    metadata: { region: "footerPrimary", visibility: "page", page: "about" },
  },
  {
    id: "unit-banner",
    title: "Unit banner",
    location: "regions/unit-banner.html",
    order: 0,
    metadata: {
      region: "header",
      visibility: "pageAndChildren",
      page: "unit",
    },
  },
  {
    id: "lost",
    title: "Lost note",
    location: "regions/lost.html",
    order: 0,
    metadata: { region: "sidebarFirst", visibility: "page", page: "gone" },
  },
];

const MANIFEST = {
  id: "region-site",
  title: "Regions",
  metadata: { site: { name: "region-site" }, theme: {} },
  items: [
    { id: "home", parent: null, title: "Home", slug: "home" },
    { id: "about", parent: null, title: "About", slug: "about" },
    { id: "unit", parent: null, title: "Unit 1", slug: "unit-1" },
  ],
};

const confirmDialog = async () => {
  await waitUntil(() => document.querySelector("haxcms-admin-confirm"));
  const el = document.querySelector("haxcms-admin-confirm");
  await el.updateComplete;
  await waitUntil(() => el.shadowRoot.querySelector("dialog").open);
  return el;
};

describe("haxcms-regions-admin", () => {
  let saved;
  let calls;
  beforeEach(() => {
    saved = {
      manifest: store.manifest,
      activeId: store.activeId,
      regionRecords: store.regionRecords,
      request: store.regionEditRequest,
      load: store.loadRegionRecords,
      call: MicroFrontendRegistry.call,
      context: globalThis.HAXCMSContext,
      toast: store.toast,
      sound: store.playSound,
    };
    store.manifest = MANIFEST;
    store.activeId = "home";
    store.regionRecords = RECORDS.map((r) => Object.assign({}, r));
    store.loadRegionRecords = () => Promise.resolve(store.regionRecords);
    store.toast = () => {};
    store.playSound = () => {};
    globalThis.HAXCMSContext = "";
    calls = [];
    MicroFrontendRegistry.call = async (name, params) => {
      calls.push([name, params]);
      return { status: 200, data: {} };
    };
  });
  afterEach(() => {
    store.manifest = saved.manifest;
    store.activeId = saved.activeId;
    store.regionRecords = saved.regionRecords;
    store.regionEditRequest = saved.request;
    store.loadRegionRecords = saved.load;
    MicroFrontendRegistry.call = saved.call;
    globalThis.HAXCMSContext = saved.context;
    store.toast = saved.toast;
    store.playSound = saved.sound;
    document
      .querySelectorAll("haxcms-admin-confirm")
      .forEach((n) => n.remove());
  });

  async function regions() {
    const el = await fixture(
      html`<haxcms-regions-admin in-shell></haxcms-regions-admin>`,
    );
    // stands in for the site's link handling
    el.went = [];
    el._go = (slug) => el.went.push(slug);
    await waitUntil(() => !el.loading, "loaded");
    await el.updateComplete;
    return el;
  }

  const row = (el, id) =>
    el.shadowRoot.querySelector(`li[data-region-entity="${id}"]`);

  it("lists every region in page order, its records in order, and where each shows", async () => {
    const el = await regions();
    const names = Array.from(
      el.shadowRoot.querySelectorAll("section[data-region]"),
    ).map((s) => s.getAttribute("data-region"));
    expect(names).to.deep.equal([
      "header",
      "contentTop",
      "sidebarFirst",
      "sidebarSecond",
      "contentBottom",
      "footerPrimary",
      "footerSecondary",
    ]);
    const footer = el.shadowRoot.querySelector(
      'section[data-region="footerPrimary"]',
    );
    expect(footer.querySelector("h3").textContent).to.equal("Footer");
    expect(
      Array.from(footer.querySelectorAll("li")).map((li) =>
        li.getAttribute("data-region-entity"),
      ),
    ).to.deep.equal(["about-note", "call-us"]);
    expect(row(el, "call-us").querySelector(".meta").textContent).to.equal(
      "On every page",
    );
    expect(row(el, "about-note").querySelector(".meta").textContent).to.equal(
      "Only on About",
    );
    expect(row(el, "unit-banner").querySelector(".meta").textContent).to.equal(
      "On Unit 1 and the pages under it",
    );
    // every action has an icon and a label
    el.shadowRoot.querySelectorAll("li button").forEach((b) => {
      expect(b.querySelector("simple-icon-lite")).to.exist;
      expect(b.textContent.trim()).to.not.equal("");
    });
  });

  it("a record whose page is gone shows nowhere and can only be deleted", async () => {
    const el = await regions();
    const lost = row(el, "lost");
    expect(lost.hasAttribute("data-orphan")).to.equal(true);
    expect(lost.querySelector(".meta").textContent).to.contain("Shows nowhere");
    expect(lost.querySelector('[data-action="edit"]')).to.equal(null);
    expect(lost.querySelector('[data-action="delete"]')).to.exist;
  });

  it("Edit on the page asks for the record on a page that shows it and leaves the dialog", async () => {
    const el = await regions();
    let hidden = false;
    const onHide = () => {
      hidden = true;
    };
    globalThis.addEventListener("simple-modal-hide", onHide);
    // a page-scoped record goes to its page
    row(el, "about-note").querySelector('[data-action="edit"]').click();
    expect(store.regionEditRequest).to.deep.equal({
      name: "footerPrimary",
      id: "about-note",
      pageId: "about",
    });
    // an everywhere record opens on the page in view
    row(el, "call-us").querySelector('[data-action="edit"]').click();
    expect(store.regionEditRequest).to.deep.equal({
      name: "footerPrimary",
      id: "call-us",
      pageId: "home",
    });
    // Add on the page: the region, no record
    el.shadowRoot
      .querySelector('section[data-region="contentTop"] [data-action="add"]')
      .click();
    expect(store.regionEditRequest).to.deep.equal({
      name: "contentTop",
      id: null,
      pageId: "home",
    });
    globalThis.removeEventListener("simple-modal-hide", onHide);
    expect(hidden).to.equal(true);
    // only the page that isn't in view is gone to
    expect(el.went).to.deep.equal(["about"]);
  });

  it("says when the theme doesn't show a region, and offers no way to it", async () => {
    const page = await fixture(
      html`<div><site-region name="footerPrimary"></site-region></div>`,
    );
    const el = await regions();
    const header = el.shadowRoot.querySelector('section[data-region="header"]');
    expect(header.textContent).to.contain(
      "Your theme doesn't show this region",
    );
    expect(header.querySelector('[data-action="add"]')).to.equal(null);
    expect(
      row(el, "unit-banner").querySelector('[data-action="edit"]'),
    ).to.equal(null);
    const footer = el.shadowRoot.querySelector(
      'section[data-region="footerPrimary"]',
    );
    expect(footer.querySelector('[data-action="add"]')).to.exist;
    page.remove();
  });

  it("offers no way to any region when the theme on screen shows none", async () => {
    // haxtheweb/issues#3542 A14: Clean One draws no regions, and "Add on the
    // page" closed settings onto nothing
    const theme = store.themeElement;
    store.themeElement = globalThis.document.createElement("div");
    try {
      const el = await regions();
      const footer = el.shadowRoot.querySelector(
        'section[data-region="footerPrimary"]',
      );
      expect(footer.textContent).to.contain(
        "Your theme doesn't show this region",
      );
      expect(el.shadowRoot.querySelector('[data-action="add"]')).to.equal(null);
    } finally {
      store.themeElement = theme;
    }
  });

  it("deletes a record after a confirm, through the site API", async () => {
    const el = await regions();
    row(el, "lost").querySelector('[data-action="delete"]').click();
    const dialog = await confirmDialog();
    dialog.shadowRoot.querySelector(".ok").click();
    await waitUntil(() => calls.length === 1, "deleted");
    expect(calls[0]).to.deep.equal([
      "@site/deleteEntityRecord",
      { type: "region", key: "lost" },
    ]);
  });

  it("deletes nothing when the confirm is cancelled", async () => {
    const el = await regions();
    row(el, "lost").querySelector('[data-action="delete"]').click();
    const dialog = await confirmDialog();
    dialog.shadowRoot.querySelector(".cancel").click();
    await waitUntil(
      () => !document.querySelector("haxcms-admin-confirm"),
      "closed",
    );
    expect(calls.length).to.equal(0);
    expect(row(el, "lost")).to.exist;
  });

  // region content is apart from the pages, so this page has its own
  // search over the records' text and titles
  describe("search", () => {
    const search = async (el, value) => {
      const field = el.shadowRoot.querySelector("simple-fields-field.search");
      field.value = value;
      field.dispatchEvent(
        new CustomEvent("value-changed", { detail: { value } }),
      );
      await waitUntil(() => el._texts !== null && !el._reading, "read");
      await el.updateComplete;
    };

    beforeEach(() => {
      store.regionRecords = RECORDS.map((r) =>
        Object.assign({}, r, {
          content:
            r.id === "call-us"
              ? "<p>Phone the <strong>front desk</strong> at 555-0100.</p><script>bad()</script>"
              : `<p>${r.title}</p>`,
        }),
      );
    });

    it("is a labelled simple-fields search field", async () => {
      const el = await regions();
      const field = el.shadowRoot.querySelector("simple-fields-field.search");
      expect(field).to.exist;
      expect(field.getAttribute("type")).to.equal("search");
      expect(field.getAttribute("label")).to.equal("Search region content");
    });

    it("finds records by the words in their content, with the match marked", async () => {
      const el = await regions();
      await search(el, "front desk");
      const rows = Array.from(el.shadowRoot.querySelectorAll("li"));
      expect(
        rows.map((li) => li.getAttribute("data-region-entity")),
      ).to.deep.equal(["call-us"]);
      expect(rows[0].querySelector(".snippet mark").textContent).to.equal(
        "front desk",
      );
      expect(rows[0].querySelector(".snippet").textContent).to.include(
        "555-0100",
      );
      // only regions with a match are listed
      expect(
        Array.from(el.shadowRoot.querySelectorAll("section[data-region]")).map(
          (s) => s.getAttribute("data-region"),
        ),
      ).to.deep.equal(["footerPrimary"]);
      expect(
        el.shadowRoot.querySelector(".search-status").textContent.trim(),
      ).to.equal("1 found for “front desk”");
    });

    it("matches titles too, ignoring case", async () => {
      const el = await regions();
      await search(el, "UNIT BANNER");
      expect(
        Array.from(el.shadowRoot.querySelectorAll("li")).map((li) =>
          li.getAttribute("data-region-entity"),
        ),
      ).to.deep.equal(["unit-banner"]);
    });

    it("says when nothing matches, and shows every region again when cleared", async () => {
      const el = await regions();
      await search(el, "nowhere at all");
      expect(el.shadowRoot.querySelectorAll("li").length).to.equal(0);
      expect(
        el.shadowRoot.querySelector(".search-status").textContent.trim(),
      ).to.equal("Nothing in your regions matches “nowhere at all”.");
      await search(el, "");
      expect(
        el.shadowRoot.querySelectorAll("section[data-region]").length,
      ).to.equal(7);
    });

    it("reads content as text: no script in it runs or shows", async () => {
      const el = await regions();
      await search(el, "bad");
      expect(el.shadowRoot.querySelectorAll("li").length).to.equal(0);
      expect(el.shadowRoot.querySelector("script")).to.equal(null);
    });

    it("passes an axe audit while showing matches", async () => {
      const el = await regions();
      await search(el, "front desk");
      await expect(el).to.be.accessible();
    });
  });
});
