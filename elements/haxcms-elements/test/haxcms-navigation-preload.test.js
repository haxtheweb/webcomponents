import { expect, waitUntil } from "@open-wc/testing";
import {
  linkFromEvent,
  requestedPreload,
  siteRootOf,
  speculate,
} from "../lib/core/utils/HAXCMSNavigationPreload.js";
import { store } from "../lib/core/haxcms-site-store.js";
import "../lib/core/haxcms-site-builder.js";

// haxtheweb/issues#3468: preloading on intent and the builder's warm cache
describe("HAXCMSNavigationPreload", () => {
  afterEach(() => {
    globalThis.document
      .querySelectorAll('script[type="speculationrules"], link[rel="prefetch"]')
      .forEach((el) => el.remove());
  });

  it("finds the site root of an address the way the shells do", () => {
    expect(siteRootOf("/sites/ist256/week-1")).to.equal("/sites/ist256/");
    expect(siteRootOf("/bto108/sites/ist402/")).to.equal(
      "/bto108/sites/ist402/",
    );
    expect(siteRootOf("/_sites/ist256/week-1")).to.equal("/_sites/ist256/");
    expect(siteRootOf("/sites/ist256")).to.equal(null);
    expect(siteRootOf("/dashboard/")).to.equal(null);
  });

  it("reads only the two preload values a link may ask for", () => {
    const a = globalThis.document.createElement("a");
    expect(requestedPreload(a)).to.equal("");
    a.setAttribute("data-hax-preload", "prerender");
    expect(requestedPreload(a)).to.equal("prerender");
    a.setAttribute("data-hax-preload", "prefetch");
    expect(requestedPreload(a)).to.equal("prefetch");
    a.setAttribute("data-hax-preload", "everything");
    expect(requestedPreload(a)).to.equal("");
  });

  it("speculates a same-origin address once, and never another origin", () => {
    const here = new URL("/sites/speculate-once/", globalThis.location.href)
      .href;
    expect(speculate(here, "prerender")).to.equal(true);
    expect(speculate(here, "prerender")).to.equal(false);
    expect(speculate("https://example.com/sites/other/", "prefetch")).to.equal(
      false,
    );
    const asked = globalThis.document.querySelectorAll(
      'script[type="speculationrules"], link[rel="prefetch"]',
    );
    expect(asked.length).to.equal(1);
    if (asked[0].tagName === "SCRIPT") {
      const rules = JSON.parse(asked[0].textContent);
      expect(rules.prerender[0].urls).to.deep.equal([here]);
      // prefetch is the fallback when prerender is declined
      expect(rules.prefetch[0].urls).to.deep.equal([here]);
    }
  });

  it("leaves out downloads, new windows and other origins", () => {
    const pick = (attrs) => {
      const a = globalThis.document.createElement("a");
      Object.entries(attrs).forEach(([k, v]) => a.setAttribute(k, v));
      return linkFromEvent({ composedPath: () => [a] });
    };
    expect(pick({ href: "/sites/a/" })).to.not.equal(null);
    expect(pick({ href: "/sites/a/", download: "" })).to.equal(null);
    expect(pick({ href: "/sites/a/", target: "_blank" })).to.equal(null);
    expect(pick({ href: "https://example.com/sites/a/" })).to.equal(null);
  });

  it("finds a link inside a shadow root through the composed path", () => {
    const host = globalThis.document.createElement("div");
    const root = host.attachShadow({ mode: "open" });
    const a = globalThis.document.createElement("a");
    a.href = "/sites/shadow/";
    const span = globalThis.document.createElement("span");
    a.appendChild(span);
    root.appendChild(a);
    expect(
      linkFromEvent({ composedPath: () => [span, a, root, host] }),
    ).to.equal(a);
  });
});

describe("haxcms-site-builder warm pages", () => {
  let builder;
  let realFetch;
  let fetched;
  beforeEach(() => {
    builder = globalThis.document.createElement("haxcms-site-builder");
    builder.outlineLocation = "";
    builder._timeStamp = "";
    realFetch = globalThis.fetch;
    fetched = [];
    globalThis.fetch = (url) => {
      fetched.push(String(url));
      return Promise.resolve(new Response("<p>warm</p>", { status: 200 }));
    };
  });
  afterEach(() => {
    globalThis.fetch = realFetch;
  });

  it("builds the body address loadPageData asks for, with its timestamp", () => {
    builder.outlineLocation = "/sites/x/";
    expect(builder._pageBodyUrl("pages/a/index.html")).to.equal(
      "/sites/x/pages/a/index.html",
    );
    builder._timeStamp = "123";
    expect(builder._pageBodyUrl("pages/a/index.html")).to.equal(
      "/sites/x/pages/a/index.html?123",
    );
  });

  it("warms a page once and hands the copy out once", async () => {
    const item = { id: "item-warm", location: "pages/warm/index.html" };
    expect(builder.preloadPage(item)).to.equal(true);
    expect(builder.preloadPage(item)).to.equal(false);
    expect(fetched).to.deep.equal(["pages/warm/index.html"]);
    const first = builder._takeWarmPage("pages/warm/index.html");
    expect(first).to.not.equal(null);
    expect(await (await first).text()).to.equal("<p>warm</p>");
    expect(builder._takeWarmPage("pages/warm/index.html")).to.equal(null);
  });

  // haxtheweb/issues#3596: the server answers 404 for a page visitors can't open
  it("does not ask for an unpublished neighbor", () => {
    store.jwt = null;
    for (const published of [false, "false"]) {
      expect(
        builder.preloadPage({
          id: "item-draft",
          location: "pages/draft/index.html",
          metadata: { published },
        }),
      ).to.equal(false);
    }
  });

  it("does not warm while logged in, or the page being shown", () => {
    builder.isLoggedIn = true;
    expect(
      builder.preloadPage({ id: "item-a", location: "pages/a/index.html" }),
    ).to.equal(false);
    builder.isLoggedIn = false;
    const activeId = store.activeId;
    store.activeId = "item-active";
    expect(
      builder.preloadPage({
        id: "item-active",
        location: "pages/b/index.html",
      }),
    ).to.equal(false);
    store.activeId = activeId;
    expect(fetched.length).to.equal(0);
  });

  it("drops a warm copy past its time and when the outline changes", async () => {
    builder.preloadPage({ id: "item-old", location: "pages/old/index.html" });
    builder.__warmPages.get("pages/old/index.html").at = 0;
    expect(builder._takeWarmPage("pages/old/index.html")).to.equal(null);
    builder.preloadPage({ id: "item-new", location: "pages/new/index.html" });
    builder._updateManifest({ items: [] });
    expect(builder.__warmPages.size).to.equal(0);
  });

  it("finds the outline item a link to this site points at", async () => {
    const before = store.manifest;
    store.manifest = {
      items: [
        { id: "home", slug: "welcome", location: "pages/home/index.html" },
        { id: "w1", slug: "week-1", location: "pages/w1/index.html" },
      ],
    };
    await waitUntil(() => store.manifest && store.manifest.items.length === 2);
    const base = new URL("./", globalThis.document.baseURI).href;
    expect(builder._itemForHref(base + "week-1").id).to.equal("w1");
    expect(builder._itemForHref(base + "week-1/").id).to.equal("w1");
    expect(builder._itemForHref(base).id).to.equal("home");
    expect(builder._itemForHref(base + "nope")).to.equal(null);
    expect(builder._itemForHref("https://example.com/week-1")).to.equal(null);
    store.manifest = before;
  });
});
