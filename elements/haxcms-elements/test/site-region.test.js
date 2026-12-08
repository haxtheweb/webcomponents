import { expect, fixture, html, waitUntil } from "@open-wc/testing";
import { store } from "../lib/core/haxcms-site-store.js";
import { regionsForPage } from "../lib/core/utils/site-regions.js";
import "../lib/ui-components/layout/site-region.js";

// Regions on a page (haxtheweb/issues#3408). The resolve cases are a copy
// of json-outline-schema conformance/entities/regions.json, the same cases
// haxcms-nodejs and haxcms-php run.

const CASES = new URL("./fixtures/regions-conformance.json", import.meta.url)
  .href;

describe("regionsForPage follows the region conformance cases", () => {
  let doc;
  before(async () => {
    doc = await (await fetch(CASES)).json();
  });
  it("resolves every resolve case", () => {
    doc.cases
      .filter((c) => c.kind === "resolve")
      .forEach((c) => {
        const byName = regionsForPage(doc.records, doc.items, c.page);
        const ids = {};
        Object.keys(byName).forEach((name) => {
          ids[name] = byName[name].map((record) => record.id);
        });
        expect(ids, c.id).to.deep.equal(c.expect);
      });
  });
});

describe("site-region", () => {
  let saved;
  let savedFetch;
  const files = {
    "_config/regions/call-us.html": "<p>Call 555-0100</p>",
    "_config/regions/about.html":
      "<p>About footer</p><script>globalThis.__regionScript = true</script>",
  };

  beforeEach(() => {
    saved = {
      manifest: store.manifest,
      activeId: store.activeId,
      regionRecords: store.regionRecords,
      load: store.loadRegionRecords,
    };
    savedFetch = globalThis.fetch;
    globalThis.fetch = async (url) => {
      const key = String(url);
      return key in files
        ? new Response(files[key], { status: 200 })
        : new Response("", { status: 404 });
    };
    // the records are set by each test, never fetched from the page
    store.loadRegionRecords = () => Promise.resolve(store.regionRecords);
    store.manifest = {
      id: "region-site",
      title: "Regions",
      metadata: { site: { name: "region-site" }, theme: { regions: {} } },
      items: [
        { id: "home", parent: null, title: "Home", location: "x.html" },
        { id: "about", parent: null, title: "About", location: "y.html" },
      ],
    };
    store.activeId = "home";
    store.regionRecords = [
      {
        id: "about",
        title: "About",
        location: "regions/about.html",
        order: 0,
        metadata: {
          region: "footerPrimary",
          visibility: "page",
          page: "about",
        },
      },
      {
        id: "call-us",
        title: "Call us",
        location: "regions/call-us.html",
        order: 1,
        metadata: {
          region: "footerPrimary",
          visibility: "everywhere",
          page: null,
        },
      },
    ];
  });

  afterEach(() => {
    globalThis.fetch = savedFetch;
    store.manifest = saved.manifest;
    store.activeId = saved.activeId;
    store.regionRecords = saved.regionRecords;
    store.loadRegionRecords = saved.load;
  });

  const entityIds = (el) =>
    Array.from(el.querySelectorAll("[data-region-entity]")).map((node) =>
      node.getAttribute("data-region-entity"),
    );

  it("draws this region's records for the active page, in order", async () => {
    const el = await fixture(
      html`<site-region name="footerPrimary"></site-region>`,
    );
    await waitUntil(() => entityIds(el).length === 1);
    expect(entityIds(el)).to.deep.equal(["call-us"]);
    const wrapper = el.querySelector(".site-region-wrapper");
    expect(wrapper.getAttribute("part")).to.equal(
      "site-region-wrapper-footerPrimary",
    );
    expect(wrapper.innerHTML).to.contain("555-0100");
    store.activeId = "about";
    await waitUntil(() => entityIds(el).length === 2);
    expect(entityIds(el)).to.deep.equal(["about", "call-us"]);
    // content is sanitized before it is inserted
    expect(el.querySelector("script")).to.equal(null);
    expect(globalThis.__regionScript).to.equal(undefined);
  });

  it("keeps records drawn on the server when the same ones resolve", async () => {
    const el = await fixture(
      html`<site-region data-haxcms-ssr name="footerPrimary"
        ><div
          class="site-region-wrapper"
          part="site-region-wrapper-footerPrimary"
          data-region-entity="call-us"
        >
          <p id="stamped">Call 555-0100</p>
        </div></site-region
      >`,
    );
    const stamped = el.querySelector("#stamped");
    await waitUntil(() => !el.hasAttribute("data-haxcms-ssr"));
    expect(el.querySelector("#stamped")).to.equal(stamped);
    expect(entityIds(el)).to.deep.equal(["call-us"]);
  });

  it("replaces server-drawn records that no longer match", async () => {
    store.activeId = "about";
    const el = await fixture(
      html`<site-region data-haxcms-ssr name="footerPrimary"
        ><div class="site-region-wrapper" data-region-entity="call-us">
          <p id="stamped">old</p>
        </div></site-region
      >`,
    );
    await waitUntil(() => entityIds(el).length === 2);
    expect(entityIds(el)).to.deep.equal(["about", "call-us"]);
    expect(el.querySelector("#stamped")).to.equal(null);
  });

  it("draws nothing for a region with no records", async () => {
    const el = await fixture(html`<site-region name="header"></site-region>`);
    await el.updateComplete;
    await new Promise((resolve) => requestAnimationFrame(resolve));
    expect(entityIds(el)).to.deep.equal([]);
  });
});
