import { expect, fixture, html, waitUntil } from "@open-wc/testing";
import { store } from "../lib/core/haxcms-site-store.js";
import {
  fetchLineage,
  forgetLineage,
  attributionNotice,
  attributionOn,
  shareAlike,
} from "../lib/core/utils/site-lineage.js";
import "../lib/ui-components/layout/site-region.js";

// The attribution notice of a remixed site (haxtheweb/issues#2743): the
// same markup both HAXcms backends stamp into static pages, added live by
// footerPrimary when the page has none.
// https://github.com/haxtheweb/json-outline-schema/blob/master/ENTITIES.md#the-attribution-notice

const ORIGINAL = {
  title: "Intro to the Web",
  source: "https://course.example.edu/intro-to-the-web/",
  author: { name: "Example University", url: "https://example.edu/" },
  license: {
    id: "CC-BY-SA-4.0",
    url: "https://creativecommons.org/licenses/by-sa/4.0/",
  },
  modified: false,
  date: "2026-09-01",
};
const REMIX = {
  title: "Tags & <b>more</b>",
  source: "https://remix.example.com/course/",
  author: { name: "A Teacher" },
  license: {
    id: "CC-BY-SA-4.0",
    url: "https://creativecommons.org/licenses/by-sa/4.0/",
  },
  modified: true,
  date: "2026-12-01",
};

// what haxcms-nodejs lib/lineage.js notice() gives for [ORIGINAL, REMIX]
const STAMPED =
  '<aside class="haxcms-attribution" data-haxcms-attribution aria-label="Attribution">' +
  "<p>This site is a remix of:</p><ul>" +
  '<li><a href="https://course.example.edu/intro-to-the-web/">Intro to the Web</a> by ' +
  '<a href="https://example.edu/">Example University</a>, ' +
  '<a href="https://creativecommons.org/licenses/by-sa/4.0/" rel="license">CC-BY-SA-4.0</a></li>' +
  '<li><a href="https://remix.example.com/course/">Tags &amp; &lt;b&gt;more&lt;/b&gt;</a> by A Teacher, ' +
  '<a href="https://creativecommons.org/licenses/by-sa/4.0/" rel="license">CC-BY-SA-4.0</a>, changed</li>' +
  "</ul></aside>";

function parsed(markup) {
  const template = globalThis.document.createElement("template");
  // eslint-disable-next-line haxtheweb-html/unsanitized-html-sink -- an inert template holding this test's own fixed markup
  template.innerHTML = markup;
  return template.content.firstElementChild;
}

describe("the attribution notice", () => {
  it("is the markup the backends stamp, text kept as text", () => {
    const notice = attributionNotice([ORIGINAL, REMIX]);
    expect(notice.isEqualNode(parsed(STAMPED))).to.equal(true);
    expect(notice.querySelector("b")).to.equal(null);
  });

  it("links only http(s) addresses", () => {
    const notice = attributionNotice([
      Object.assign({}, ORIGINAL, {
        source: "javascript:alert(1)",
        author: { name: "Someone", url: "data:text/html,hi" },
      }),
    ]);
    const hrefs = Array.from(notice.querySelectorAll("a")).map((a) =>
      a.getAttribute("href"),
    );
    expect(hrefs).to.deep.equal([
      "https://creativecommons.org/licenses/by-sa/4.0/",
    ]);
    expect(notice.textContent).to.contain("Intro to the Web by Someone");
  });

  it("is nothing without entries", () => {
    expect(attributionNotice([])).to.equal(null);
    expect(attributionNotice(null)).to.equal(null);
  });

  it("knows a ShareAlike lineage", () => {
    expect(shareAlike([ORIGINAL])).to.equal(true);
    expect(
      shareAlike([
        Object.assign({}, ORIGINAL, { license: { id: "CC-BY-4.0" } }),
      ]),
    ).to.equal(false);
  });
});

describe("attributionOn", () => {
  it("is on only when the site turned it on", () => {
    expect(
      attributionOn({
        metadata: { site: { settings: { attribution: true } } },
      }),
    ).to.equal(true);
    expect(
      attributionOn({
        metadata: { site: { settings: { attribution: "true" } } },
      }),
    ).to.equal(false);
    expect(attributionOn({ metadata: { site: {} } })).to.equal(false);
    expect(attributionOn(null)).to.equal(false);
  });
});

describe("fetchLineage", () => {
  let original;
  let context;
  beforeEach(() => {
    original = globalThis.fetch;
    context = globalThis.HAXCMSContext;
    forgetLineage();
  });
  afterEach(() => {
    globalThis.fetch = original;
    globalThis.HAXCMSContext = context;
    forgetLineage();
  });

  it("reads the site API on a live server and the public file elsewhere", async () => {
    const seen = [];
    globalThis.fetch = async (url) => {
      seen.push(String(url));
      const body = String(url).startsWith("x/api")
        ? { status: 200, data: { entries: [ORIGINAL] } }
        : { entries: [ORIGINAL, REMIX] };
      return new Response(JSON.stringify(body), { status: 200 });
    };
    globalThis.HAXCMSContext = "nodejs";
    expect(await fetchLineage()).to.deep.equal([ORIGINAL]);
    globalThis.HAXCMSContext = "published";
    expect(await fetchLineage()).to.deep.equal([ORIGINAL, REMIX]);
    expect(seen).to.deep.equal(["x/api/v1/lineage", "_config/lineage.json"]);
  });

  it("answers no entries when the site has none or a read fails", async () => {
    globalThis.fetch = async () => new Response("", { status: 404 });
    expect(await fetchLineage()).to.deep.equal([]);
  });
});

describe("site-region adds the notice to footerPrimary", () => {
  let lineageAsks = 0;
  let saved;
  let savedFetch;
  let context;
  beforeEach(() => {
    saved = {
      manifest: store.manifest,
      activeId: store.activeId,
      regionRecords: store.regionRecords,
      load: store.loadRegionRecords,
    };
    savedFetch = globalThis.fetch;
    context = globalThis.HAXCMSContext;
    globalThis.HAXCMSContext = "published";
    forgetLineage();
    lineageAsks = 0;
    globalThis.fetch = async (url) => {
      const key = String(url);
      if (key === "_config/lineage.json") {
        lineageAsks++;
        return new Response(JSON.stringify({ entries: [ORIGINAL, REMIX] }), {
          status: 200,
        });
      }
      if (key === "_config/regions/call-us.html") {
        return new Response("<p>Call 555-0100</p>", { status: 200 });
      }
      return new Response("", { status: 404 });
    };
    store.loadRegionRecords = () => Promise.resolve(store.regionRecords);
    store.manifest = {
      id: "lineage-site",
      title: "Lineage",
      metadata: {
        site: { name: "lineage-site", settings: { attribution: true } },
        theme: { regions: {} },
      },
      items: [{ id: "home", parent: null, title: "Home", location: "x.html" }],
    };
    store.activeId = "home";
    store.regionRecords = [
      {
        id: "call-us",
        title: "Call us",
        location: "regions/call-us.html",
        order: 0,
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
    globalThis.HAXCMSContext = context;
    store.manifest = saved.manifest;
    store.activeId = saved.activeId;
    store.regionRecords = saved.regionRecords;
    store.loadRegionRecords = saved.load;
    forgetLineage();
  });

  it("after the region's records", async () => {
    const el = await fixture(
      html`<site-region name="footerPrimary"></site-region>`,
    );
    await waitUntil(() => el.querySelector("[data-haxcms-attribution]"));
    const last = el.lastElementChild;
    expect(last.matches("aside.haxcms-attribution")).to.equal(true);
    expect(el.firstElementChild.getAttribute("data-region-entity")).to.equal(
      "call-us",
    );
    expect(last.isEqualNode(parsed(STAMPED))).to.equal(true);
  });

  it("not twice when the page already has one stamped", async () => {
    const el = await fixture(
      html`<div>
        <site-region data-haxcms-ssr name="footerPrimary"
          ><div class="site-region-wrapper" data-region-entity="call-us">
            <p>Call 555-0100</p>
          </div>
          <aside
            class="haxcms-attribution"
            data-haxcms-attribution
            aria-label="Attribution"
            id="stamped"
          ></aside
        ></site-region>
      </div>`,
    );
    const region = el.querySelector("site-region");
    await waitUntil(() => !region.hasAttribute("data-haxcms-ssr"));
    await fetchLineage();
    await new Promise((resolve) => requestAnimationFrame(resolve));
    expect(el.querySelectorAll("[data-haxcms-attribution]").length).to.equal(1);
    expect(el.querySelector("#stamped")).to.not.equal(null);
  });

  it("never asks a site that hasn't turned attribution on", async () => {
    store.manifest = Object.assign({}, store.manifest, {
      metadata: { site: { name: "lineage-site" }, theme: { regions: {} } },
    });
    const el = await fixture(
      html`<site-region name="footerPrimary"></site-region>`,
    );
    await waitUntil(() => el.querySelector("[data-region-entity]"));
    await new Promise((resolve) => requestAnimationFrame(resolve));
    expect(lineageAsks).to.equal(0);
    expect(el.querySelector("[data-haxcms-attribution]")).to.equal(null);
  });

  it("only in footerPrimary", async () => {
    const el = await fixture(html`<site-region name="header"></site-region>`);
    await el.updateComplete;
    await fetchLineage();
    await new Promise((resolve) => requestAnimationFrame(resolve));
    expect(el.querySelector("[data-haxcms-attribution]")).to.equal(null);
  });
});
