import { fixture, expect, html, oneEvent } from "@open-wc/testing";
import "../lib/core/haxcms-theme-browser.js";

// the options the Appearance settings build from themes.json
const options = [
  {
    value: "clean-one",
    label: "Clean One",
    description: "Online courses and documentation.",
    category: ["Course", "Documentation"],
    layout: "Sidebar",
    acceptsDesignSystems: true,
  },
  {
    value: "papermod-theme",
    label: "PaperMod",
    description: "A fast, clean blog for writers.",
    category: ["Blog", "Website"],
    layout: "Single column",
    inspiredBy: "Hugo",
  },
  {
    value: "terrible-themes",
    label: "Terrible 407",
    description: "A deliberately terrible fan site.",
    category: ["Fun", "Website"],
    terrible: true,
  },
];

async function makeBrowser(props = {}) {
  const el = await fixture(
    html`<haxcms-theme-browser
      .options=${options}
      .value=${props.value || "clean-one"}
      .activeValue=${props.activeValue || "clean-one"}
      .showAllThemes=${!!props.showAllThemes}
    ></haxcms-theme-browser>`,
  );
  await el.updateComplete;
  const filter = el.shadowRoot.querySelector("app-hax-design-filter");
  await filter.updateComplete;
  return { el, filter };
}

const names = (filter) =>
  [...filter.shadowRoot.querySelectorAll(".grid li")].map(
    (li) => li.dataset.machineName,
  );

describe("haxcms-theme-browser", () => {
  it("draws the workbench filter as a single choice over the themes", async () => {
    const { filter } = await makeBrowser();
    expect(filter.selectable).to.equal(true);
    expect(filter.kind).to.equal("blank");
    expect(names(filter)).to.deep.equal(["clean-one", "papermod-theme"]);
    const desc = filter.shadowRoot.querySelector(
      'li[data-machine-name="papermod-theme"] .desc',
    );
    expect(desc.textContent.trim()).to.equal("A fast, clean blog for writers.");
  });

  it("filters by the theme facets", async () => {
    const { filter } = await makeBrowser();
    filter._toggle("layout", "Single column");
    await filter.updateComplete;
    expect(names(filter)).to.deep.equal(["papermod-theme"]);
    filter.reset();
    filter.search = "courses";
    await filter.updateComplete;
    expect(names(filter)).to.deep.equal(["clean-one"]);
  });

  it("shows terrible themes once every theme is unlocked or the site uses one", async () => {
    const unlocked = await makeBrowser({ showAllThemes: true });
    expect(names(unlocked.filter)).to.include("terrible-themes");
    const inUse = await makeBrowser({ activeValue: "terrible-themes" });
    expect(names(inUse.filter)).to.include("terrible-themes");
  });

  it("reports a pick with its option, and keeps search and filters to itself", async () => {
    const { el, filter } = await makeBrowser();
    let leaked = 0;
    el.addEventListener("value-changed", (e) => {
      if (e.detail.value !== "papermod-theme") leaked += 1;
    });
    filter.search = "blog";
    await filter.updateComplete;
    const card = filter.shadowRoot.querySelector(
      'li[data-machine-name="papermod-theme"] app-hax-use-case',
    );
    setTimeout(() => card.click());
    const ev = await oneEvent(el, "value-changed");
    expect(ev.detail.value).to.equal("papermod-theme");
    expect(ev.detail.option.label).to.equal("PaperMod");
    expect(el.value).to.equal("papermod-theme");
    expect(leaked).to.equal(0);
  });

  it("grows with its content so only the page scrolls (haxtheweb/issues#3542 E6)", async () => {
    const { filter } = await makeBrowser();
    expect(filter.hasAttribute("flow")).to.equal(true);
    const results = filter.shadowRoot.querySelector(".results");
    expect(getComputedStyle(results).overflowY).to.equal("visible");
    if (!filter.narrow) {
      const facets = filter.shadowRoot.querySelector(".facets");
      expect(getComputedStyle(facets).position).to.equal("sticky");
    }
  });

  it("passes the a11y audit", async () => {
    const { el } = await makeBrowser({ value: "papermod-theme" });
    await expect(el).shadowDom.to.be.accessible();
  });
});
