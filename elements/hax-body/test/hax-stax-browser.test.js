import { fixture, expect, html } from "@open-wc/testing";

import "../lib/hax-stax-browser.js";

describe("hax-stax-browser", () => {
  let el;
  beforeEach(async () => {
    el = await fixture(html`<hax-stax-browser></hax-stax-browser>`);
    await el.updateComplete;
  });

  it("instantiates with default props", () => {
    expect(el.tagName.toLowerCase()).to.equal("hax-stax-browser");
    expect(el.staxList).to.deep.equal([]);
    expect(el.label).to.equal("Templates");
    expect(el.templateType).to.equal("area");
  });

  describe("filteredStaxList", () => {
    it("returns all when templateType is all", () => {
      el.staxList = [
        { details: { title: "A", templateType: "area" } },
        { details: { title: "B", templateType: "page" } },
      ];
      el.templateType = "all";
      expect(el.filteredStaxList.length).to.equal(2);
    });

    it("filters by area when templateType is area", () => {
      el.staxList = [
        { details: { title: "A", templateType: "area" } },
        { details: { title: "B", templateType: "page" } },
      ];
      el.templateType = "area";
      const filtered = el.filteredStaxList;
      expect(filtered.length).to.equal(1);
      expect(filtered[0].details.title).to.equal("A");
    });

    it("filters by page when templateType is page", () => {
      el.staxList = [
        { details: { title: "A", templateType: "area" } },
        { details: { title: "B", templateType: "page" } },
      ];
      el.templateType = "page";
      const filtered = el.filteredStaxList;
      expect(filtered.length).to.equal(1);
      expect(filtered[0].details.title).to.equal("B");
    });

    it("defaults to area when stax has no templateType", () => {
      el.staxList = [
        { details: { title: "NoType" } },
        { details: { title: "Page", templateType: "page" } },
      ];
      el.templateType = "area";
      const filtered = el.filteredStaxList;
      expect(filtered.length).to.equal(1);
      expect(filtered[0].details.title).to.equal("NoType");
    });

    it("returns empty list when staxList is empty", () => {
      el.staxList = [];
      el.templateType = "all";
      expect(el.filteredStaxList).to.deep.equal([]);
    });
  });

  describe("grouping", () => {
    const list = [
      {
        index: 0,
        stax: [],
        details: { title: "A", templateType: "area" },
      },
    ];

    it("renders nothing when it has no templates", async () => {
      el.staxList = [];
      await el.updateComplete;
      expect(el.shadowRoot.querySelector("a11y-collapse")).to.equal(null);
      expect(el.shadowRoot.querySelector("simple-button-grid")).to.equal(null);
    });

    it("wraps its templates in an open collapse by default", async () => {
      el.staxList = list;
      await el.updateComplete;
      const collapse = el.shadowRoot.querySelector("a11y-collapse");
      expect(collapse).to.exist;
      expect(collapse.hasAttribute("expanded")).to.be.true;
      expect(collapse.getAttribute("heading")).to.equal("Templates");
    });

    it("drops the collapse when flat", async () => {
      el.staxList = list;
      el.flat = true;
      await el.updateComplete;
      expect(el.shadowRoot.querySelector("a11y-collapse")).to.equal(null);
      const buttons = el.shadowRoot.querySelectorAll(
        "simple-button-grid hax-tray-button",
      );
      expect(buttons.length).to.equal(1);
    });
  });
});
