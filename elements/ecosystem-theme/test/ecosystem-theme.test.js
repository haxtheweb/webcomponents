import { html, fixture, expect, waitUntil } from "@open-wc/testing";
import { store } from "@haxtheweb/haxcms-elements/lib/core/haxcms-site-store.js";
import {
  forceThemeReveal,
  lockLightColorScheme,
} from "@haxtheweb/haxcms-elements/lib/core/utils/HAXCMSThemeA11yTestHelpers.js";
import "@haxtheweb/ecosystem-web/ecosystem-web.js";
import "@haxtheweb/simple-cta/simple-cta.js";
import "../ecosystem-theme.js";

const MANIFEST = {
  title: "hax.cloud",
  metadata: {
    site: { name: "hax-cloud", domain: "https://hax.cloud" },
    theme: {
      element: "ecosystem-theme",
      variables: {},
      regions: {},
    },
  },
  items: [
    {
      id: "home",
      title: "Ecosystem web",
      slug: "ecosystem",
      parent: null,
      metadata: { ecosystem: { web: "main" } },
    },
    {
      id: "goal",
      title: "4. Quality Education",
      slug: "un-sdgs/4-quality-education",
      parent: "home",
      metadata: { ecosystem: { web: "sdgs", node: "sdg_4" } },
    },
    {
      id: "tours",
      title: "Tours",
      slug: "tours",
      parent: null,
      metadata: {},
    },
    {
      id: "growth",
      title: "Growth",
      slug: "growth",
      parent: null,
      metadata: { ecosystemView: "page" },
    },
  ],
};

// hax.cloud's region records: the greeting on the home page, the web on
// every page, a footer line (haxtheweb/issues#3531)
const RECORDS = [
  {
    id: "welcome",
    title: "Welcome",
    location: "regions/welcome.html",
    order: 0,
    metadata: { region: "contentTop", visibility: "page", page: "home" },
  },
  {
    id: "web",
    title: "Ecosystem web",
    location: "regions/web.html",
    order: 1,
    metadata: { region: "contentTop", visibility: "everywhere", page: null },
  },
  {
    id: "footer",
    title: "Footer",
    location: "regions/footer.html",
    order: 0,
    metadata: { region: "footerPrimary", visibility: "everywhere", page: null },
  },
];
const FILES = {
  "_config/regions/welcome.html":
    '<p data-eyebrow="">Welcome</p><h2>Everything in HAX is connected</h2><p>One web.</p><p><simple-cta link="growth" label="Watch HAX grow"></simple-cta></p>',
  "_config/regions/web.html":
    '<ecosystem-web src="about:blank"></ecosystem-web>',
  "_config/regions/footer.html": "<p>Built from PRAW.</p>",
};

/** The theme with the site's records drawn: the placed web is routed. */
async function themed(tpl, records = RECORDS) {
  store.regionRecords = records;
  const el = await fixture(tpl);
  await el.updateComplete;
  const r = el.shadowRoot;
  await waitUntil(
    () => r.querySelector("site-region .site-region-wrapper"),
    "the region records are drawn",
  );
  if (records.some((rec) => rec.id === "web")) {
    await waitUntil(
      () => r.querySelector("site-region ecosystem-web#webview"),
      "the theme finds the placed web",
    );
  }
  await el.updateComplete;
  await forceThemeReveal(el);
  return el;
}
/** Move to a page and wait for the theme to follow. */
async function visit(el, id) {
  store.activeId = id;
  await waitUntil(
    () => el._active && el._active.id === id,
    `the theme is on ${id}`,
  );
  await el.updateComplete;
}

describe("ecosystem-theme", function () {
  this.timeout(10000);
  let element;
  let restoreColorScheme;
  let savedManifest;
  let savedActiveId;
  let savedRecords;
  let savedLoad;
  let savedFetch;

  before(() => {
    restoreColorScheme = lockLightColorScheme();
    savedManifest = store.manifest;
    savedActiveId = store.activeId;
    savedRecords = store.regionRecords;
    savedLoad = store.loadRegionRecords;
    savedFetch = globalThis.fetch;
    // the records are set here, never fetched from the page
    store.loadRegionRecords = () => Promise.resolve(store.regionRecords);
    globalThis.fetch = async (url) => {
      const key = String(url);
      return key in FILES
        ? new Response(FILES[key], { status: 200 })
        : new Response("", { status: 404 });
    };
  });
  after(() => {
    restoreColorScheme();
    store.manifest = savedManifest;
    store.activeId = savedActiveId;
    store.regionRecords = savedRecords;
    store.loadRegionRecords = savedLoad;
    globalThis.fetch = savedFetch;
  });

  beforeEach(async () => {
    store.manifest = MANIFEST;
    store.activeId = "home";
    element = await themed(html`<ecosystem-theme></ecosystem-theme>`);
  });

  it("keeps the content contract HAX edits through", () => {
    const r = element.shadowRoot;
    expect(r.querySelector("a.skip-link[href='#webview']")).to.exist;
    expect(r.querySelector("#contentcontainer > #slot > slot")).to.exist;
  });

  it("shows every page with the web, the site's menu in the web's menu", () => {
    const r = element.shadowRoot;
    const web = r.querySelector('site-region[name="contentTop"] ecosystem-web');
    expect(web.id).to.equal("webview");
    expect(web.getAttribute("web")).to.equal("main");
    expect(web.hasAttribute("site-nav")).to.be.true;
    expect(web.querySelector('nav[slot="menu"] site-menu')).to.exist;
    // a page of a web is the web's details: its own text is not shown twice
    expect(r.querySelector(".content").hidden).to.be.true;
    // the menu is the web's: no sidebar copy of it
    expect(r.querySelector(".sidebar nav.sitemenu")).to.equal(null);
  });

  it("routes a tile page to its web with the tile selected", async () => {
    const web = element.shadowRoot.querySelector("ecosystem-web");
    await visit(element, "goal");
    await waitUntil(() => web.getAttribute("node") === "sdg_4");
    expect(web.getAttribute("web")).to.equal("sdgs");
    // the same web, routed: not drawn again
    expect(element.shadowRoot.querySelector("ecosystem-web")).to.equal(web);
  });

  it("shows a page outside the webs under the whole web, with a breadcrumb from the outline", async () => {
    await visit(element, "tours");
    const r = element.shadowRoot;
    const web = r.querySelector("ecosystem-web");
    expect(web.getAttribute("web")).to.equal("main");
    expect(web.getAttribute("node")).to.equal("");
    expect(r.querySelector(".content").hidden).to.be.false;
    expect(r.querySelector(".content site-active-title")).to.exist;
    const crumbs = [...r.querySelectorAll(".viewbar .trail li")].map((li) =>
      li.textContent.trim(),
    );
    expect(crumbs).to.deep.equal(["Ecosystem web", "Tours"]);
    expect(
      r.querySelector('.viewbar .trail [aria-current="page"]').textContent,
    ).to.equal("Tours");
  });

  it("holds the web's place until its data is in, where a site says it places one", async () => {
    const region = (el) =>
      el.shadowRoot.querySelector('site-region[name="contentTop"]');
    // no theme.variables.web: nothing is held
    expect(region(element).classList.contains("webroom")).to.be.false;
    store.manifest = {
      ...MANIFEST,
      metadata: {
        ...MANIFEST.metadata,
        theme: { ...MANIFEST.metadata.theme, variables: { web: true } },
      },
    };
    const el = await themed(html`<ecosystem-theme></ecosystem-theme>`);
    expect(region(el).classList.contains("webroom")).to.be.true;
    expect(getComputedStyle(region(el)).minHeight).to.equal(
      globalThis.innerHeight - 118 + "px",
    );
    // the web says where it is once its data is in and drawn
    el.shadowRoot.querySelector("ecosystem-web").dispatchEvent(
      new CustomEvent("ecosystem-web-trail", {
        bubbles: true,
        composed: true,
        detail: { trail: [{ label: "Ecosystem web", path: "/home" }] },
      }),
    );
    await el.updateComplete;
    expect(region(el).classList.contains("webroom")).to.be.false;
  });

  it("shows a page that stands on its own without the web, with a way back to it", async () => {
    store.activeId = "growth";
    const r = element.shadowRoot;
    await waitUntil(
      () => r.querySelector(".viewbar a.vb-web"),
      "the Ecosystem web button appears",
    );
    expect(
      r.querySelector("ecosystem-web").closest(".site-region-wrapper").hidden,
    ).to.be.true;
    expect(r.querySelector(".content").hidden).to.be.false;
    expect(r.querySelector(".content site-active-title")).to.exist;
    expect(r.querySelector("a.skip-link").getAttribute("href")).to.equal(
      "#contentcontainer",
    );
    const back = r.querySelector(".viewbar a.vb-web");
    expect(back.getAttribute("href")).to.equal("ecosystem");
    expect(back.textContent.trim()).to.equal("Ecosystem web");
    expect(
      back.querySelector("simple-icon-lite").getAttribute("icon"),
    ).to.equal("hax:site-map");
  });

  it("keeps the web and leaves out the button on every other page", () => {
    const r = element.shadowRoot;
    expect(r.querySelector(".viewbar a.vb-web")).to.equal(null);
    expect(
      r.querySelector("ecosystem-web").closest(".site-region-wrapper").hidden,
    ).to.be.false;
  });

  it("holds only the breadcrumb under the network bar", () => {
    const r = element.shadowRoot;
    [
      ".places-btn",
      ".views",
      ".copylink",
      "nav.outline",
      "figure.where",
      "site-breadcrumb",
    ].forEach((sel) => expect(r.querySelector(sel), sel).to.equal(null));
  });

  it("leaves the Future Traveler's corner to the network bar above it", () => {
    expect(element.shadowRoot.querySelector(".viewbar .haxLogo")).to.not.exist;
    // the bar is the network-bar plugin's, above the theme, never in it
    expect(element.shadowRoot.querySelector("hax-network-bar")).to.equal(null);
  });

  // haxtheweb/issues#3535: the bar sits first in the body (the network-bar
  // plugin), outside the theme
  it("lines the network bar's gutter up with its own, on the page", () => {
    expect(
      getComputedStyle(document.documentElement)
        .getPropertyValue("--hax-network-bar-gutter")
        .trim(),
    ).to.not.equal("");
  });

  it("gives Merlin its pages when the network bar above the theme asks", () => {
    const bar = document.createElement("div");
    document.body.prepend(bar);
    const options = [];
    bar.dispatchEvent(
      new CustomEvent("hax-network-merlin", {
        bubbles: true,
        composed: true,
        detail: { merlin: { defineOption: (o) => options.push(o) } },
      }),
    );
    bar.remove();
    expect(options.map((o) => o.title)).to.include("4. Quality Education");
  });

  it("welcomes you on the home page from its region record", async () => {
    const r = element.shadowRoot;
    const top = r.querySelector('site-region[name="contentTop"]');
    expect(top.querySelector("h2").textContent).to.equal(
      "Everything in HAX is connected",
    );
    expect(top.querySelector("simple-cta")).to.exist;
    // the page's h1 is its title, beside the web
    expect(r.querySelector("main > h1.visually-hidden")).to.exist;
    store.activeId = "goal";
    await waitUntil(
      () => !top.querySelector("h2"),
      "the greeting stays on the home page",
    );
    await waitUntil(
      () => top.querySelector("ecosystem-web"),
      "the web is drawn again without the greeting",
    );
  });

  it("draws the footer from its region records", () => {
    const foot = element.shadowRoot.querySelector(
      'footer site-region[name="footerPrimary"]',
    );
    expect(foot.textContent.trim()).to.equal("Built from PRAW.");
    expect(
      element.shadowRoot.querySelector(
        'footer site-region[name="footerSecondary"]',
      ),
    ).to.exist;
  });

  it("offers every standard region", () => {
    const names = [...element.shadowRoot.querySelectorAll("site-region")].map(
      (r) => r.getAttribute("name"),
    );
    expect(names).to.have.members([
      "header",
      "contentTop",
      "sidebarFirst",
      "contentBottom",
      "footerPrimary",
      "footerSecondary",
    ]);
  });

  describe("before the regions are drawn (haxtheweb/issues#3550)", () => {
    // site.json says a web is placed; its region has not arrived yet
    async function early(active, variables) {
      element.remove();
      store.regionRecords = null;
      store.manifest = {
        ...MANIFEST,
        metadata: {
          ...MANIFEST.metadata,
          theme: { element: "ecosystem-theme", variables, regions: {} },
        },
      };
      store.activeId = active;
      const el = await fixture(html`<ecosystem-theme></ecosystem-theme>`);
      await waitUntil(() => el._active && el._items.length > 0);
      await el.updateComplete;
      return el;
    }

    it("lays out for the web it will have", async () => {
      const el = await early("growth", { web: true });
      const r = el.shadowRoot;
      expect(r.querySelector(".sidebar.withmenu")).to.equal(null);
      expect(r.querySelector(".viewbar a.vb-web")).to.exist;
      expect(r.querySelector("site-region.noweb")).to.exist;
      const home = await early("home", { web: true });
      expect(home.shadowRoot.querySelector(".content").hidden).to.be.true;
      expect(home.shadowRoot.querySelector("site-region.noweb")).to.equal(null);
      expect(
        home.shadowRoot.querySelector(".trail [aria-current]").textContent,
      ).to.equal("Ecosystem web");
    });

    it("lays out without one when the site doesn't say so", async () => {
      const el = await early("growth", {});
      const r = el.shadowRoot;
      expect(r.querySelector(".sidebar.withmenu")).to.exist;
      expect(r.querySelector(".viewbar a.vb-web")).to.equal(null);
    });
  });

  describe("a site with no web placed (haxtheweb/issues#3531)", () => {
    let plain;
    beforeEach(async () => {
      element.remove();
      store.manifest = {
        ...MANIFEST,
        metadata: {
          ...MANIFEST.metadata,
          theme: { element: "ecosystem-theme", variables: {}, regions: {} },
        },
      };
      store.activeId = "tours";
      plain = await themed(html`<ecosystem-theme></ecosystem-theme>`, [
        RECORDS[2],
      ]);
    });

    it("loads no web and says nothing failed", () => {
      const r = plain.shadowRoot;
      expect(r.querySelector("ecosystem-web")).to.equal(null);
      expect(r.textContent).to.not.include("could not be loaded");
      expect(r.querySelector("hax-network-bar")).to.equal(null);
    });

    it("puts the site's menu in a sidebar beside the page", () => {
      const r = plain.shadowRoot;
      expect(r.querySelector(".sidebar.withmenu nav.sitemenu site-menu")).to
        .exist;
      expect(r.querySelector(".content").hidden).to.be.false;
      expect(r.querySelector(".content site-active-title")).to.exist;
      expect(r.querySelector("a.skip-link").getAttribute("href")).to.equal(
        "#contentcontainer",
      );
    });

    it("shows a page of a web as a page, with no button to a web it lacks", async () => {
      await visit(plain, "goal");
      const r = plain.shadowRoot;
      expect(r.querySelector(".content").hidden).to.be.false;
      expect(r.querySelector(".content site-active-title")).to.exist;
      await visit(plain, "growth");
      expect(r.querySelector(".viewbar a.vb-web")).to.equal(null);
    });

    it("passes the a11y audit", async () => {
      await expect(plain).shadowDom.to.be.accessible({
        ignoredRules: ["skip-link"],
      });
    });
  });

  describe("embed view", () => {
    let embedded;
    beforeEach(async () => {
      // one theme per page: the site-view fixture above gives way to the embed
      element.remove();
      store.activeId = "goal";
      embedded = await themed(html`<ecosystem-theme embed></ecosystem-theme>`);
    });

    it("hides the network bar above the page in the embed view", async () => {
      const bar = document.createElement("hax-network-bar");
      bar.setAttribute("pinned", "");
      document.body.prepend(bar);
      expect(getComputedStyle(bar).display).to.equal("none");
      bar.remove();
    });

    it("only the full page reaches the bottom of the screen", () => {
      const main = (theme) =>
        getComputedStyle(theme.shadowRoot.querySelector("main")).minHeight;
      const room = globalThis.innerHeight - 118 + "px";
      expect(main(embedded)).to.not.equal(room);
      embedded.removeAttribute("embed");
      expect(main(embedded)).to.equal(room);
      embedded.setAttribute("embed", "");
    });

    it("drops the site chrome and keeps the web, the content and a way back", () => {
      const r = embedded.shadowRoot;
      [
        "hax-network-bar",
        ".viewbar",
        "nav.outline",
        "footer",
        ".sidebar",
      ].forEach((sel) => expect(r.querySelector(sel), sel).to.equal(null));
      expect(r.querySelector(".embedbar h1").textContent).to.equal(
        "4. Quality Education",
      );
      const back = r.querySelector(".embedbar a.btn");
      expect(back.getAttribute("href")).to.equal(
        "https://hax.cloud/un-sdgs/4-quality-education",
      );
      expect(back.getAttribute("target")).to.equal("_blank");
      const web = r.querySelector("ecosystem-web");
      expect(web.getAttribute("node")).to.equal("sdg_4");
      expect(web.closest(".site-region-wrapper").hidden).to.be.false;
      expect(r.querySelector("#contentcontainer > #slot > slot")).to.exist;
    });

    it("shows a page outside the webs as its content alone", async () => {
      await visit(embedded, "tours");
      const r = embedded.shadowRoot;
      await waitUntil(
        () =>
          r.querySelector("ecosystem-web").closest(".site-region-wrapper")
            .hidden,
        "the web steps aside",
      );
      expect(r.querySelector(".sidebar")).to.equal(null);
      expect(r.querySelector(".embedbar h1").textContent).to.equal("Tours");
    });

    it("keeps the embed view when the web moves to another page", () => {
      const pushed = [];
      const push = globalThis.history.pushState;
      const assign = globalThis.HAXCMS;
      globalThis.HAXCMS = {
        requestAvailability: () => ({ storePieces: { siteRouter: {} } }),
      };
      globalThis.history.pushState = (a, b, url) => pushed.push(String(url));
      try {
        embedded._onWebChanged({ detail: { path: "/ecosystem" } });
      } finally {
        globalThis.history.pushState = push;
        globalThis.HAXCMS = assign;
      }
      expect(pushed.length).to.equal(1);
      expect(new URL(pushed[0]).search).to.equal("?embed");
      expect(new URL(pushed[0]).pathname.endsWith("/ecosystem")).to.be.true;
    });

    it("is accessible", async () => {
      // skip-link: see "passes the a11y audit" below
      await expect(embedded).shadowDom.to.be.accessible({
        ignoredRules: ["skip-link"],
      });
    });
  });

  it("follows only the web placed in its regions", () => {
    const moves = [];
    element._go = (slug) => moves.push(slug);
    const stray = globalThis.document.createElement("ecosystem-web");
    element.appendChild(stray);
    stray.dispatchEvent(
      new CustomEvent("ecosystem-web-changed", {
        bubbles: true,
        composed: true,
        detail: {
          web: "sdgs",
          node: "sdg_4",
          path: "/un-sdgs/4-quality-education",
        },
      }),
    );
    expect(moves).to.deep.equal([]);
    element.shadowRoot.querySelector("ecosystem-web").dispatchEvent(
      new CustomEvent("ecosystem-web-changed", {
        bubbles: true,
        composed: true,
        detail: {
          web: "sdgs",
          node: "sdg_4",
          path: "/un-sdgs/4-quality-education",
        },
      }),
    );
    expect(moves).to.deep.equal(["un-sdgs/4-quality-education"]);
    stray.remove();
  });

  it("gives Merlin every page of the site to jump to", () => {
    const options = [];
    element._onMerlin({
      detail: { merlin: { defineOption: (o) => options.push(o) } },
    });
    expect(options.map((o) => o.title)).to.deep.equal([
      "Ecosystem web",
      "4. Quality Education",
      "Tours",
      "Growth",
    ]);
    expect(options[0].path).to.equal("hax.cloud: webs");
    expect(options[1].path).to.equal("hax.cloud: Ecosystem web");
    expect(options[1].value).to.deep.equal({
      target: element,
      method: "goTo",
      args: ["un-sdgs/4-quality-education"],
    });
  });

  it("puts the goggles in Merlin's developer list, with the Connect lens", () => {
    const options = [];
    const merlin = { defineOption: (o) => options.push(o) };
    globalThis.dispatchEvent(
      new CustomEvent("hax-network-merlin", { detail: { merlin } }),
    );
    // once per Merlin, however often the bar asks
    globalThis.dispatchEvent(
      new CustomEvent("hax-network-merlin", { detail: { merlin } }),
    );
    // the theme adds its pages to the same Merlin; the goggles come once
    const goggles = options.filter(
      (o) => o.title === "Developer mode: goggles",
    );
    expect(goggles.length).to.equal(1);
    const g = goggles[0];
    expect(g.title).to.equal("Developer mode: goggles");
    expect(g.context).to.deep.equal([">"]);
    expect(g.path).to.equal(">developer/goggles");
    expect(g.tags).to.include("connect");
    expect(g.value.method).to.equal("toggleGoggles");
  });

  it("passes the a11y audit", async () => {
    // the skip-link target (#contentcontainer) lives in the shadow DOM beside
    // the link; axe-core resolves skip-link targets with
    // document.getElementById, so it cannot see one in a shadow root
    await expect(element).shadowDom.to.be.accessible({
      ignoredRules: ["skip-link"],
    });
  });
});
