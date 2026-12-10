import { fixture, expect, html } from "@open-wc/testing";

import { templateMatches } from "../lib/hax-stax-browser.js";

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

  // the Templates tab filter (haxtheweb/issues#3499)
  describe("filter", () => {
    const list = [
      {
        index: 0,
        stax: [],
        details: {
          title: "Two columns",
          tags: ["layout"],
          description: "Text beside an image",
        },
      },
      {
        index: "saved-site-t1",
        templateRef: { scope: "site", id: "t1" },
        details: {
          title: "Lab safety callout",
          tags: ["science"],
          source: "site",
          sourceLabel: "This site",
        },
      },
      {
        index: "saved-user-t2",
        templateRef: { scope: "user", id: "t2" },
        details: {
          title: "Quiz intro",
          source: "user",
          sourceLabel: "My templates",
        },
      },
    ];
    const titles = (items) => items.map((stax) => stax.details.title);

    it("keeps everything with no words and no place", () => {
      expect(list.every((stax) => templateMatches(stax))).to.equal(true);
    });

    it("finds words in the title, tags, description or where it's kept, any case, every word", () => {
      expect(
        titles(list.filter((s) => templateMatches(s, "COLUMNS"))),
      ).to.deep.equal(["Two columns"]);
      expect(
        titles(list.filter((s) => templateMatches(s, "science"))),
      ).to.deep.equal(["Lab safety callout"]);
      expect(
        titles(list.filter((s) => templateMatches(s, "beside image"))),
      ).to.deep.equal(["Two columns"]);
      expect(
        titles(list.filter((s) => templateMatches(s, "my templates"))),
      ).to.deep.equal(["Quiz intro"]);
      expect(list.filter((s) => templateMatches(s, "two quiz"))).to.deep.equal(
        [],
      );
    });

    it("a design system's own templates count as built in", () => {
      const ddd = {
        index: 1,
        stax: [],
        details: { title: "Lecture", source: "ddd" },
      };
      expect(templateMatches(ddd, "", "builtin")).to.equal(true);
      expect(templateMatches(ddd, "", "ddd")).to.equal(false);
    });

    it("narrows to where it's kept; builtin is what HAX ships", () => {
      expect(
        titles(list.filter((s) => templateMatches(s, "", "site"))),
      ).to.deep.equal(["Lab safety callout"]);
      expect(
        titles(list.filter((s) => templateMatches(s, "", "builtin"))),
      ).to.deep.equal(["Two columns"]);
      expect(
        list.filter((s) => templateMatches(s, "two", "user")),
      ).to.deep.equal([]);
    });

    it("shows only what the filter keeps; typedStaxList stays whole", async () => {
      el.staxList = list;
      el.filterText = "quiz";
      await el.updateComplete;
      expect(el.typedStaxList.length).to.equal(3);
      expect(titles(el.filteredStaxList)).to.deep.equal(["Quiz intro"]);
      expect(el.shadowRoot.querySelectorAll("hax-tray-button").length).to.equal(
        1,
      );
      el.filterText = "";
      el.filterSource = "site";
      await el.updateComplete;
      expect(titles(el.filteredStaxList)).to.deep.equal(["Lab safety callout"]);
    });
  });
});
