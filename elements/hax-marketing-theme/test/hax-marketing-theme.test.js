import { html, fixture, expect, waitUntil } from "@open-wc/testing";
import { store } from "@haxtheweb/haxcms-elements/lib/core/haxcms-site-store.js";
import {
  forceThemeReveal,
  lockLightColorScheme,
} from "@haxtheweb/haxcms-elements/lib/core/utils/HAXCMSThemeA11yTestHelpers.js";
import { HaxMarketingTheme } from "../hax-marketing-theme.js";
import { applyMarketingPalette } from "../lib/hax-marketing-palette.js";

// a theme made from this one, as the README describes
class MarketingSubTheme extends HaxMarketingTheme {
  static get tag() {
    return "marketing-sub-theme";
  }
  renderHero({ active }) {
    return html`<div class="hero own">
      <h1>${active ? active.title : ""}</h1>
    </div>`;
  }
  renderContentTop() {
    return html`<p class="own-top">Above the page</p>`;
  }
}
globalThis.customElements.define(MarketingSubTheme.tag, MarketingSubTheme);

const tick = (ms) => new Promise((r) => setTimeout(r, ms || 60));

const item = (id, title, order, parent = null, metadata = {}) => ({
  id,
  title,
  slug: id,
  order,
  parent,
  indent: parent ? 1 : 0,
  description: id === "start" ? "Pick what it is for." : "",
  location: `pages/${id}/index.html`,
  metadata: { published: true, ...metadata },
});

const manifest = (variables = {}) => ({
  title: "HAX",
  metadata: {
    site: {},
    theme: {
      element: "hax-marketing-theme",
      path: "@haxtheweb/hax-marketing-theme/hax-marketing-theme.js",
      name: "HAX marketing",
      variables,
    },
  },
  items: [
    item("start", "I want a website that", 0),
    item("compare", "Compare", 1),
    item("hidden", "Hidden page", 2, null, { hideInMenu: true }),
    item("get-started", "Get started", 3),
    item("hosting", "Hosting", 4, "get-started"),
  ],
});

describe("hax-marketing-theme", function () {
  this.timeout(10000);
  let element;
  let restoreColorScheme;
  let saved;

  before(() => {
    restoreColorScheme = lockLightColorScheme();
    saved = { manifest: store.manifest, activeId: store.activeId };
  });

  after(() => {
    restoreColorScheme();
    store.manifest = saved.manifest;
    store.activeId = saved.activeId;
  });

  const show = async (activeId, variables) => {
    store.manifest = manifest(variables);
    store.activeId = activeId;
    element = await fixture(html`<hax-marketing-theme></hax-marketing-theme>`);
    await tick();
    await element.updateComplete;
    await forceThemeReveal(element);
    return element.shadowRoot;
  };

  // haxtheweb/issues#3431: a server render constructs the theme and renders
  // it without ever calling connectedCallback, where it subscribes
  it("has the site's outline as soon as it is constructed", () => {
    store.manifest = manifest();
    store.activeId = "compare";
    const el = globalThis.document.createElement("hax-marketing-theme");
    expect(el._title).to.equal("HAX");
    expect(el.activeId).to.equal("compare");
    expect(el._items.map((i) => i.id)).to.deep.equal([
      "start",
      "compare",
      "get-started",
    ]);
    expect(el._all.map((i) => i.id)).to.not.include("hidden");
  });

  it("keeps the content contract HAX needs and a skip link", async () => {
    const root = await show("start");
    expect(root.querySelector("a.skip-link")).to.exist;
    expect(root.querySelector("#contentcontainer #slot slot")).to.exist;
  });

  it("lists the shown top-level pages after home and marks the current one", async () => {
    const root = await show("compare");
    const links = [...root.querySelectorAll("header nav a")].map((a) =>
      a.textContent.trim(),
    );
    expect(links).to.deep.equal(["Compare", "Get started", "Hosting"]);
    expect(
      root
        .querySelector('header nav a[aria-current="page"]')
        .textContent.trim(),
    ).to.equal("Compare");
    expect(root.querySelector("header .brand a").textContent.trim()).to.equal(
      "HAX",
    );
  });

  it("lists every shown page in the footer, children under their parent", async () => {
    const root = await show("start");
    const columns = [...root.querySelectorAll("footer .cols > div")].map(
      (div) => [
        div.querySelector("h2").textContent.trim(),
        [...div.querySelectorAll("a")].map((a) => a.textContent.trim()),
      ],
    );
    expect(columns).to.deep.equal([
      ["HAX", ["I want a website that", "Compare", "Get started"]],
      ["Get started", ["Hosting"]],
    ]);
  });

  it("opens a menu of the pages under a page, and closes it with Escape", async () => {
    const root = await show("compare");
    const more = root.querySelector("header nav button.more");
    expect(more.getAttribute("aria-expanded")).to.equal("false");
    expect(more.getAttribute("aria-label")).to.equal("Pages under Get started");
    more.click();
    await element.updateComplete;
    expect(more.getAttribute("aria-expanded")).to.equal("true");
    expect(more.closest("li").classList.contains("open")).to.be.true;
    more.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
    );
    await element.updateComplete;
    expect(more.getAttribute("aria-expanded")).to.equal("false");
  });

  it("marks the parent in the menu and shows the way up on a page under it", async () => {
    const root = await show("hosting");
    expect(
      root.querySelector("header nav li.within > a").textContent.trim(),
    ).to.equal("Get started");
    expect(root.querySelector(".crumb a").textContent.trim()).to.equal(
      "Get started",
    );
  });

  it("names the previous and next page", async () => {
    const root = await show("compare");
    expect(
      root.querySelector(".pager .to-prev .where").textContent.trim(),
    ).to.equal("I want a website that");
    expect(
      root.querySelector(".pager .to-next .where").textContent.trim(),
    ).to.equal("Get started");
    const last = await show("hosting");
    expect(last.querySelector(".pager .to-next")).to.not.exist;
  });

  it("opens the remix panel from the header and keeps it shut until asked", async () => {
    const root = await show("start");
    const panel = root.querySelector("#remix");
    expect(panel.hidden).to.be.true;
    const buttons = root.querySelectorAll("header .remix button");
    expect(buttons.length).to.equal(2);
    buttons[1].click();
    await element.updateComplete;
    expect(panel.hidden).to.be.false;
    expect(buttons[1].getAttribute("aria-expanded")).to.equal("true");
  });

  it("has a back to top button that waits until the page has scrolled", async () => {
    const root = await show("start");
    expect(root.querySelector("scroll-button").hidden).to.be.true;
  });

  it("draws the eyebrow, payoff, links and license lines from region records", async () => {
    // what haxtheweb.org writes as region content (haxtheweb/issues#3531)
    const files = {
      "_config/regions/eyebrow.html": "<p>Free. Open.</p>",
      "_config/regions/payoff.html": "<p>This one is yours.</p>",
      "_config/regions/legal.html":
        '<ul><li><a href="https://example.com">Home base</a></li></ul><p>Copyright 2026 Someone.</p>',
    };
    const record = (id, region, visibility, page = null) => ({
      id,
      title: id,
      location: `regions/${id}.html`,
      order: 0,
      metadata: { region, visibility, page },
    });
    const before = {
      records: store.regionRecords,
      load: store.loadRegionRecords,
      fetch: globalThis.fetch,
    };
    store.loadRegionRecords = () => Promise.resolve(store.regionRecords);
    globalThis.fetch = async (url) =>
      String(url) in files
        ? new Response(files[String(url)], { status: 200 })
        : new Response("", { status: 404 });
    store.regionRecords = [
      record("eyebrow", "header", "page", "start"),
      record("payoff", "footerSecondary", "everywhere"),
      record("legal", "footerPrimary", "everywhere"),
    ];
    try {
      const root = await show("start");
      const region = (name) =>
        root.querySelector(`site-region[name="${name}"]`);
      await waitUntil(
        () => region("footerPrimary").querySelector("a"),
        "the region records are drawn",
      );
      await waitUntil(() => region("header").querySelector("p"));
      // the eyebrow sits in the title band, above the title
      expect(region("header").closest(".hero")).to.exist;
      expect(region("header").textContent.trim()).to.equal("Free. Open.");
      // the payoff opens the footer, the links and license lines close it
      const footer = root.querySelector("footer .inner");
      expect(footer.firstElementChild).to.equal(region("footerSecondary"));
      expect(footer.lastElementChild).to.equal(region("footerPrimary"));
      await waitUntil(() => region("footerSecondary").querySelector("p"));
      expect(region("footerSecondary").textContent.trim()).to.equal(
        "This one is yours.",
      );
      expect(region("footerPrimary").textContent).to.include(
        "Copyright 2026 Someone.",
      );
    } finally {
      store.regionRecords = before.records;
      store.loadRegionRecords = before.load;
      globalThis.fetch = before.fetch;
    }
  });

  it("gives a page under the first its own sticker from the list", async () => {
    const picture = new URL("../demo/files/traveler-logo.svg", import.meta.url)
      .href;
    const root = await show("compare", {
      stickers: [
        { src: picture, alt: "One" },
        { src: picture, alt: "Two" },
        { src: picture, alt: "Three" },
      ],
    });
    expect(root.querySelector(".hero hax-reel.sticker").index).to.equal(1);
  });

  it("marks the property the site names in the network bar", async () => {
    let root = await show("start", { network: "hax" });
    expect(root.querySelector("hax-network-bar").current).to.equal("web");
    root = await show("start", { network: "hax", networkCurrent: "learn" });
    expect(root.querySelector("hax-network-bar").current).to.equal("learn");
  });

  // haxtheweb/issues#3535: the bar is one site setting for every theme
  it("shows the network bar from the site setting, which wins over the theme variable", async () => {
    const withSetting = async (networkBar, variables) => {
      const m = manifest(variables);
      m.metadata.site = { settings: { networkBar } };
      store.manifest = m;
      store.activeId = "start";
      element = await fixture(
        html`<hax-marketing-theme></hax-marketing-theme>`,
      );
      await tick();
      await element.updateComplete;
      await forceThemeReveal(element);
      return element.shadowRoot;
    };
    let root = await withSetting(true, {});
    expect(root.querySelector("hax-network-bar")).to.exist;
    root = await withSetting(false, { network: "hax" });
    expect(root.querySelector("hax-network-bar")).to.equal(null);
  });

  it("lets a theme made from it replace the title band and add above the page", async () => {
    store.manifest = manifest();
    store.activeId = "compare";
    const sub = await fixture(
      html`<marketing-sub-theme></marketing-sub-theme>`,
    );
    await tick();
    await sub.updateComplete;
    await forceThemeReveal(sub);
    const root = sub.shadowRoot;
    expect(root.querySelector(".hero.own h1").textContent).to.equal("Compare");
    expect(root.querySelector("site-active-title")).to.not.exist;
    expect(root.querySelector("main .own-top")).to.exist;
    // the parts it did not replace are still the parent's
    expect(root.querySelector("header nav")).to.exist;
    expect(root.querySelector("#contentcontainer #slot slot")).to.exist;
    // page rules are written under the new theme's own tag
    const rules = sub
      .HAXCMSGlobalStyleSheetContent()
      .map((sheet) => sheet.cssText)
      .join("");
    expect(rules).to.include("marketing-sub-theme h2");
    expect(rules).to.not.include("hax-marketing-theme h2");
  });

  it("draws nothing site specific until the site sets it", async () => {
    const root = await show("start");
    expect(root.querySelector("hax-network-bar")).to.not.exist;
    expect(root.querySelector("hax-reel")).to.not.exist;
    // the old text variables are not read: they are region records now
    const old = await show("start", {
      eyebrow: "Free. Open.",
      payoff: "This one is yours.",
      copyright: "Copyright 2026 Someone.",
      legal: "Apache-2.0",
      footerLinks: [{ label: "Home base", url: "https://example.com" }],
    });
    [
      "Free. Open.",
      "This one is yours.",
      "Copyright 2026",
      "Home base",
    ].forEach((text) => expect(old.textContent, text).to.not.include(text));
  });

  it("takes its buttons and art from the theme variables", async () => {
    const picture = new URL("../demo/files/traveler-logo.svg", import.meta.url)
      .href;
    const root = await show("start", {
      cta: "Start building",
      heroAction: "Pick a starter",
      logos: [
        { src: picture, alt: "Logo" },
        { src: picture, alt: "Logo again" },
      ],
      art: [{ src: picture, alt: "Art" }],
    });
    expect(root.querySelector("header a.cta").textContent.trim()).to.equal(
      "Start building",
    );
    expect(
      root.querySelector(".hero .actions a.cta").textContent.trim(),
    ).to.equal("Pick a starter");
    expect(
      root.querySelector(".hero .actions a.ghost").textContent.trim(),
    ).to.equal("Get started");
    expect(root.querySelector("header hax-reel.logo")).to.exist;
    expect(root.querySelector(".hero hax-reel.traveler")).to.exist;
  });

  it("takes the header call to action to the starter picker", async () => {
    const root = await show("start", { cta: "Start building" });
    const picker = globalThis.document.createElement("hax-use-case-picker");
    picker.setAttribute("source", "javascript:void(0)");
    element.appendChild(picker);
    const go = new MouseEvent("click", { bubbles: true, cancelable: true });
    root.querySelector("header a.cta").dispatchEvent(go);
    expect(go.defaultPrevented).to.be.true;
    expect(picker.getAttribute("tabindex")).to.equal("-1");
    picker.remove();
  });

  it("lets the header call to action go home when the picker is not on the page", async () => {
    const root = await show("compare", { cta: "Start building" });
    let prevented = null;
    // the test page must not navigate; record what the theme did first
    const hold = (e) => {
      prevented = e.defaultPrevented;
      e.preventDefault();
    };
    root.addEventListener("click", hold);
    root
      .querySelector("header a.cta")
      .dispatchEvent(
        new MouseEvent("click", { bubbles: true, cancelable: true }),
      );
    root.removeEventListener("click", hold);
    expect(prevented).to.be.false;
  });

  it("shows the page description as the lede", async () => {
    const root = await show("start");
    expect(root.querySelector(".lede").textContent.trim()).to.equal(
      "Pick what it is for.",
    );
  });

  it("sets palette roles that read on each other", async () => {
    await show("start");
    await tick(100);
    const onBrand = element.style.getPropertyValue("--hm-on-brand");
    expect(["#000000", "#ffffff"]).to.include(onBrand);
  });

  it("takes a design system the site picks", () => {
    expect(customElements.get("hax-marketing-theme").acceptsDesignSystems).to.be
      .true;
  });

  it("carries the style switcher in its chrome", async () => {
    const root = await show("start");
    expect(root.querySelector(".switcher hax-style-switcher")).to.exist;
  });

  it("passes the a11y audit", async () => {
    await show("start", { cta: "Start building" });
    await tick(100);
    // the skip link's target is inside the shadow root, which axe cannot
    // resolve from a shadowDom audit (same as writing-theme)
    await expect(element).shadowDom.to.be.accessible({
      ignoredRules: ["skip-link"],
    });
  });
});

// haxtheweb/issues#3428: all four colors are read in one style pass; the
// roles they produce are the same as reading them one at a time
describe("applyMarketingPalette", () => {
  it("sets the roles from the palette where the host sits", async () => {
    const host = await fixture(
      html`<div
        style="--ddd-palette-color-1: #001e44; --ddd-palette-color-4: #ffd100; --ddd-palette-color-6: #1e407c; color-scheme: light;"
      ></div>`,
    );
    applyMarketingPalette(host);
    const role = (name) => host.style.getPropertyValue(name);
    expect(role("--hm-brand")).to.equal("var(--ddd-palette-color-1)");
    // dark navy brand: white text on it, and it shows against a light page
    expect(role("--hm-on-brand")).to.equal("#ffffff");
    expect(role("--hm-edge")).to.equal("var(--ddd-palette-color-1)");
    // gold accent reads on the navy band, with black text on it
    expect(role("--hm-accent")).to.equal("var(--ddd-palette-color-4)");
    expect(role("--hm-on-accent")).to.equal("#000000");
    expect(role("--hm-shade")).to.equal("var(--ddd-palette-color-4)");
    expect(role("--hm-shade-2")).to.equal("var(--ddd-palette-color-6)");
    // the probes are gone
    expect(host.querySelector("span")).to.equal(null);
  });

  it("falls back to ink when the accent cannot show on the brand", async () => {
    const host = await fixture(
      html`<div
        style="--ddd-palette-color-1: #001e44; --ddd-palette-color-4: #002050; color-scheme: light;"
      ></div>`,
    );
    applyMarketingPalette(host);
    expect(host.style.getPropertyValue("--hm-accent")).to.equal("#ffffff");
    expect(host.style.getPropertyValue("--hm-on-accent")).to.equal(
      "var(--ddd-palette-color-1)",
    );
  });
});

describe("hax-marketing-theme era logo name", () => {
  // his visor reads HAX, so the button's name says it too (WCAG 2.5.3,
  // label in name): people who speak to their computer say what they see
  it("starts with the word on his visor", () => {
    const el = document.createElement("hax-marketing-theme");
    expect(el.t.eraLogo.startsWith("HAX")).to.equal(true);
    expect(el.t.eraLogo).to.contain("{era}");
  });
});
