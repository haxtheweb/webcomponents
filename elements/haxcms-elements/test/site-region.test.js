import { expect, fixture, html, waitUntil } from "@open-wc/testing";
import { store } from "../lib/core/haxcms-site-store.js";
import {
  regionsForPage,
  outlineForRegions,
  fetchRegionRecords,
  fetchRegionContent,
} from "../lib/core/utils/site-regions.js";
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

describe("outlineForRegions reads only what placing records needs", () => {
  const noTouch = () => {
    throw new Error("read more of the outline than needed");
  };
  const item = (id, parent) => ({
    id,
    parent,
    get metadata() {
      return noTouch();
    },
    get title() {
      return noTouch();
    },
  });

  it("reads each page's id and parent, nothing else", () => {
    const items = [item("a", null), null, item("b", "a")];
    expect(outlineForRegions([{ id: "r" }], { items })).to.deep.equal([
      { id: "a", parent: null },
      { id: "b", parent: "a" },
    ]);
  });

  it("does not look at the pages without records", () => {
    const manifest = {
      get items() {
        return noTouch();
      },
    };
    expect(outlineForRegions(null, manifest)).to.deep.equal([]);
    expect(outlineForRegions([], manifest)).to.deep.equal([]);
    expect(outlineForRegions([{ id: "r" }], null)).to.deep.equal([]);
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

// haxtheweb/issues#3408: a live HAXcms server never serves _config as files,
// so records come from the site API there and from the files elsewhere
describe("site-regions reads", () => {
  let original;
  let context;
  let siteApi;
  let seen;
  const reply = (body, status = 200) =>
    new Response(typeof body === "string" ? body : JSON.stringify(body), {
      status,
    });
  beforeEach(() => {
    original = globalThis.fetch;
    context = globalThis.HAXCMSContext;
    siteApi = globalThis.HAXCMSSiteApi;
    seen = [];
  });
  afterEach(() => {
    globalThis.fetch = original;
    globalThis.HAXCMSContext = context;
    if (siteApi === undefined) {
      delete globalThis.HAXCMSSiteApi;
    } else {
      globalThis.HAXCMSSiteApi = siteApi;
    }
  });
  const record = {
    id: "call-us",
    title: "Call us",
    location: "regions/call-us.html",
    order: 0,
    metadata: { region: "footerPrimary", visibility: "everywhere" },
  };

  for (const backend of ["php", "nodejs"]) {
    it(`reads the site API on a live ${backend} server`, async () => {
      globalThis.HAXCMSContext = backend;
      globalThis.fetch = async (url) => {
        seen.push(String(url));
        return String(url).includes("/call-us")
          ? reply({ status: 200, data: { ...record, content: "<p>Hi</p>" } })
          : reply({ status: 200, data: { items: [record, { id: "../x" }] } });
      };
      expect(await fetchRegionRecords()).to.deep.equal([record]);
      expect(await fetchRegionContent(record)).to.equal("<p>Hi</p>");
      expect(seen).to.deep.equal([
        "x/api/v1/entities/region?limit=500",
        "x/api/v1/entities/region/call-us",
      ]);
    });
  }

  it("reads the site API on a published page a live server rendered", async () => {
    globalThis.HAXCMSContext = "published";
    globalThis.HAXCMSSiteApi = true;
    globalThis.fetch = async (url) => {
      seen.push(String(url));
      return String(url).includes("/call-us")
        ? reply({ status: 200, data: { ...record, content: "<p>Hi</p>" } })
        : reply({ status: 200, data: { items: [record] } });
    };
    expect(await fetchRegionRecords()).to.deep.equal([record]);
    expect(await fetchRegionContent(record)).to.equal("<p>Hi</p>");
    expect(seen).to.deep.equal([
      "x/api/v1/entities/region?limit=500",
      "x/api/v1/entities/region/call-us",
    ]);
  });

  it("reads the public files on a static host", async () => {
    globalThis.HAXCMSContext = "published";
    delete globalThis.HAXCMSSiteApi;
    globalThis.fetch = async (url) => {
      seen.push(String(url));
      return String(url).endsWith(".html")
        ? reply("<p>Hi</p>")
        : reply({ items: [record] });
    };
    expect(await fetchRegionRecords()).to.deep.equal([record]);
    expect(await fetchRegionContent(record)).to.equal("<p>Hi</p>");
    expect(seen).to.deep.equal([
      "_config/entities/regions.json",
      "_config/regions/call-us.html",
    ]);
  });

  it("answers no records and no content when a read fails", async () => {
    globalThis.HAXCMSContext = "php";
    globalThis.fetch = async () => reply("", 404);
    expect(await fetchRegionRecords()).to.deep.equal([]);
    expect(await fetchRegionContent(record)).to.equal(null);
  });

  it("never reads a record whose id or location is not one storage makes", async () => {
    globalThis.HAXCMSContext = "published";
    globalThis.fetch = async (url) => {
      seen.push(String(url));
      return reply("<p>x</p>");
    };
    expect(
      await fetchRegionContent({ id: "../x", location: "a.html" }),
    ).to.equal(null);
    expect(
      await fetchRegionContent({ id: "ok", location: "../secrets.html" }),
    ).to.equal(null);
    expect(seen).to.deep.equal([]);
  });
});
