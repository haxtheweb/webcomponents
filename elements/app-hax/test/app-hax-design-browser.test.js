import { fixture, expect, html, oneEvent } from "@open-wc/testing";
import "../lib/v2/app-hax-design-browser.js";

// the shapes the dashboard hands the browser: theme items carry the
// themes.json entry, template items carry the skeleton list entry
const items = [
  {
    dataType: "blank",
    machineName: "clean-one",
    useCaseTitle: "Clean One",
    useCaseDescription: "",
    originalData: {
      category: ["Course", "Documentation"],
      layout: "Sidebar",
      acceptsDesignSystems: true,
    },
  },
  {
    dataType: "blank",
    machineName: "carbon-theme",
    useCaseTitle: "Carbon",
    useCaseDescription: "",
    originalData: {
      category: ["Website", "Organization"],
      layout: "Sidebar",
      designSystem: "Carbon",
    },
  },
  {
    dataType: "blank",
    machineName: "papermod-theme",
    useCaseTitle: "PaperMod",
    useCaseDescription: "",
    originalData: {
      category: ["Blog", "Website"],
      layout: "Single column",
      inspiredBy: "Hugo PaperMod",
    },
  },
  {
    dataType: "skeleton",
    machineName: "blog",
    useCaseTitle: "Blog",
    useCaseDescription: "Posts and a journal",
    originalData: { category: ["Blog"], theme: "clean-one", pageCount: 10 },
  },
  {
    dataType: "skeleton",
    machineName: "studio",
    useCaseTitle: "Studio Starter",
    useCaseDescription: "",
    originalData: { category: ["Course"], scope: "user" },
  },
];

async function makeBrowser(kind) {
  const browser = await fixture(
    html`<app-hax-design-browser .items=${items}></app-hax-design-browser>`,
  );
  browser.show(kind);
  await browser.updateComplete;
  await filterOf(browser).updateComplete;
  return browser;
}

const cardTitles = (filter) =>
  [...filter.shadowRoot.querySelectorAll(".grid app-hax-use-case")].map(
    (c) => c.title,
  );

// the browser's filter, for the facet and search logic
async function makeFilter(kind) {
  const browser = await makeBrowser(kind);
  return filterOf(browser);
}

// the searching and filtering is the shared app-hax-design-filter
const filterOf = (el) => el.shadowRoot.querySelector("app-hax-design-filter");
const titles = (el) =>
  [...filterOf(el).shadowRoot.querySelectorAll(".grid app-hax-use-case")].map(
    (c) => c.title,
  );

describe("app-hax-design-browser", () => {
  it("lists only the open tab's items", async () => {
    const el = await makeBrowser("blank");
    expect(titles(el)).to.deep.equal(["Clean One", "Carbon", "PaperMod"]);
  });

  it("drops Website from use cases and defaults the design system to DDD", async () => {
    const el = await makeFilter("blank");
    expect(el._values(items[1], "useCase")).to.deep.equal(["Organization"]);
    expect(el._values(items[0], "designSystem")).to.deep.equal(["DDD"]);
    expect(el._values(items[1], "designSystem")).to.deep.equal(["Carbon"]);
  });

  it("filters by a facet and ORs values within one group", async () => {
    const el = await makeFilter("blank");
    el._toggle("layout", "Single column");
    await el.updateComplete;
    expect(cardTitles(el)).to.deep.equal(["PaperMod"]);
    el._toggle("layout", "Sidebar");
    await el.updateComplete;
    expect(cardTitles(el)).to.have.length(3);
  });

  it("templates read layout and design system from their theme", async () => {
    const el = await makeFilter("skeleton");
    expect(el._values(items[3], "layout")).to.deep.equal(["Sidebar"]);
    // a template whose list entry does not name its theme has no layout
    expect(el._values(items[4], "layout")).to.deep.equal([]);
    // user is a template you saved, config one installed for your
    // organization, anything else ships with HAX
    expect(el._values(items[4], "source")).to.deep.equal([el.t.you]);
    expect(
      el._values({ originalData: { scope: "config" } }, "source"),
    ).to.deep.equal([el.t.yours]);
    expect(el._values(items[3], "source")).to.deep.equal([el.t.hax]);
    expect(el._meta(items[3])).to.equal("Built on Clean One · 10 pages");
    expect(el._meta(items[4])).to.equal("");
  });

  it("draws every control as a simple-fields-field", async () => {
    const browser = await makeBrowser("blank");
    expect(
      browser.shadowRoot.querySelector("input, select, textarea"),
    ).to.equal(null);
    const root = filterOf(browser).shadowRoot;
    expect(root.querySelector("input, select, textarea")).to.equal(null);
    expect(root.querySelector("simple-fields-field.search")).to.exist;
    expect(root.querySelector('.sort simple-fields-field[type="select"]')).to
      .exist;
    expect(
      root.querySelectorAll('.facet simple-fields-field[type="checkbox"]')
        .length,
    ).to.be.greaterThan(0);
  });

  it("sets a filter from the checkbox state, so a repeat does not flip it", async () => {
    const el = await makeFilter("blank");
    el._setPick("layout", "Sidebar", true);
    el._setPick("layout", "Sidebar", true);
    expect(el.selected.layout).to.deep.equal(["Sidebar"]);
    el._setPick("layout", "Sidebar", false);
    expect(el.selected.layout).to.deep.equal([]);
  });

  it("searches title, description, tags and facet values", async () => {
    const el = await makeFilter("blank");
    el.search = "hugo";
    await el.updateComplete;
    expect(cardTitles(el)).to.deep.equal(["PaperMod"]);
    el.search = "nothing-matches-this";
    await el.updateComplete;
    expect(el.shadowRoot.querySelector(".empty-state")).to.exist;
  });

  it("hands the pick to the dashboard and closes", async () => {
    const el = await makeBrowser("skeleton");
    const card = filterOf(el).shadowRoot.querySelector(
      ".grid app-hax-use-case",
    );
    setTimeout(() => card.click());
    const ev = await oneEvent(el, "design-chosen");
    expect(ev.detail.machineName).to.equal("blog");
    expect(el.open).to.equal(false);
  });

  it("passes the a11y audit", async () => {
    const el = await makeBrowser("blank");
    await expect(el).shadowDom.to.be.accessible();
  });

  it("shows a theme's or a Kit's description under its card", async () => {
    const filter = await makeFilter("blank");
    filter.items = [
      { ...items[0], useCaseDescription: "Online courses and docs." },
      ...items.slice(1),
    ];
    await filter.updateComplete;
    const desc = filter.shadowRoot.querySelector(".grid li .desc");
    expect(desc.textContent.trim()).to.equal("Online courses and docs.");
    filter.kind = "skeleton";
    await filter.updateComplete;
    const kit = filter.shadowRoot.querySelector(
      'li[data-machine-name="blog"] .desc',
    );
    expect(kit.textContent.trim()).to.equal("Posts and a journal");
    // a Kit with no description draws no empty line
    expect(
      filter.shadowRoot.querySelector('li[data-machine-name="studio"] .desc'),
    ).to.equal(null);
  });

  it("switching tabs drops the last tab's filters", async () => {
    const browser = await makeBrowser("blank");
    const filter = filterOf(browser);
    filter._toggle("layout", "Sidebar");
    browser.kind = "skeleton";
    await browser.updateComplete;
    await filter.updateComplete;
    expect(filter.selected).to.deep.equal({});
  });
});

describe("app-hax-design-filter as a single choice", () => {
  async function makeChoice() {
    const el = await fixture(
      html`<app-hax-design-filter
        kind="blank"
        selectable
        .items=${items}
        .value=${"carbon-theme"}
        .activeValue=${"clean-one"}
      ></app-hax-design-filter>`,
    );
    await el.updateComplete;
    return el;
  }
  const card = (el, name) =>
    el.shadowRoot.querySelector(`li[data-machine-name="${name}"]`);

  it("marks the theme in use Active and the picked one Selected", async () => {
    const el = await makeChoice();
    expect(card(el, "clean-one").querySelector(".flag.active")).to.exist;
    expect(card(el, "carbon-theme").querySelector(".flag.selected")).to.exist;
    const pressed = card(el, "carbon-theme").querySelector("app-hax-use-case");
    await pressed.updateComplete;
    expect(
      pressed.shadowRoot.querySelector("button").getAttribute("aria-pressed"),
    ).to.equal("true");
    expect(
      pressed.shadowRoot.querySelector("button").hasAttribute("aria-haspopup"),
    ).to.equal(false);
  });

  it("reports a pick as a field value", async () => {
    const el = await makeChoice();
    const target = card(el, "papermod-theme").querySelector("app-hax-use-case");
    setTimeout(() => target.click());
    const ev = await oneEvent(el, "value-changed");
    expect(ev.detail.value).to.equal("papermod-theme");
    expect(el.value).to.equal("papermod-theme");
  });

  it("passes the a11y audit", async () => {
    const el = await makeChoice();
    await expect(el).shadowDom.to.be.accessible();
  });
});
