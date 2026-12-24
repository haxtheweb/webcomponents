import { expect } from "@open-wc/testing";
import {
  addressImportedPages,
  documentTitle,
  placeImportedPages,
  liftDocumentTitle,
} from "../lib/core/utils/import-addresses.js";

describe("addressImportedPages (haxtheweb/issues#3559 S61)", () => {
  const slugs = { guide: "guide", deep: "guide/deep" };
  const slugOf = (id) => slugs[id] || "";

  it("puts imported pages under the page they go in, children included", () => {
    const items = [
      { id: "1", parent: "deep", slug: "coffee" },
      { id: "2", parent: "1", slug: "coffee/beans" },
      { id: "3", parent: "deep", slug: "coffee-shop" },
    ];
    const out = addressImportedPages(items, slugOf);
    expect(out.map((i) => i.slug)).to.deep.equal([
      "guide/deep/coffee",
      "guide/deep/coffee/beans",
      "guide/deep/coffee-shop",
    ]);
    // the import's own answer is not changed
    expect(items[0].slug).to.equal("coffee");
  });

  it("leaves top level pages and addresses that are already right", () => {
    const items = [
      { id: "1", parent: null, slug: "coffee" },
      { id: "2", parent: "guide", slug: "guide/tea" },
      { id: "3", parent: "unknown", slug: "milk" },
    ];
    expect(addressImportedPages(items, slugOf)).to.deep.equal(items);
    expect(addressImportedPages(null, slugOf)).to.deep.equal([]);
  });
});

describe("placeImportedPages (haxtheweb/issues#3559 S74, S75)", () => {
  const slugs = { guide: "guide", deep: "guide/deep", home: "home" };
  const slugOf = (id) => slugs[id] || "";
  // brought in from a sub-page of "guide": the importer gave them its parent
  const items = () => [
    { id: "1", parent: "guide", order: 0, slug: "guide/coffee" },
    { id: "2", parent: "1", order: 0, slug: "guide/coffee/beans" },
    { id: "3", parent: "guide", order: 1, slug: "guide/tea" },
  ];

  it("puts them under the page that was chosen, whatever parent they came with", () => {
    const source = items();
    const out = placeImportedPages(
      source,
      { id: "deep", parent: "guide", order: 0 },
      "children",
      slugOf,
    );
    expect(out.map((i) => i.parent)).to.deep.equal(["deep", "1", "deep"]);
    expect(out.map((i) => i.slug)).to.deep.equal([
      "guide/deep/coffee",
      "guide/deep/coffee/beans",
      "guide/deep/tea",
    ]);
    expect(source).to.deep.equal(items(), "asking again starts from the same");
  });

  it("puts them above or below a page, in their own order", () => {
    const home = { id: "home", parent: null, order: 4 };
    const below = placeImportedPages(items(), home, "below", slugOf);
    expect(below.map((i) => [i.parent, i.order, i.slug])).to.deep.equal([
      [null, 5, "coffee"],
      ["1", 0, "coffee/beans"],
      [null, 6, "tea"],
    ]);
    const above = placeImportedPages(items(), home, "above", slugOf);
    expect(above.map((i) => i.order)).to.deep.equal([2, 0, 3]);
  });

  it("gives a top level import the address of the page it goes under", () => {
    const out = placeImportedPages(
      [{ id: "1", parent: null, order: 0, slug: "coffee" }],
      { id: "guide", parent: null, order: 0 },
      "children",
      slugOf,
    );
    expect(out[0].slug).to.equal("guide/coffee");
    expect(placeImportedPages(items(), null, "children", slugOf)).to.deep.equal(
      items(),
    );
  });
});

describe("documentTitle (haxtheweb/issues#3559 S108)", () => {
  it("reads the title of a web page, or nothing", () => {
    expect(
      documentTitle("<html><head><title> My\n page </title></head></html>"),
    ).to.equal("My page");
    expect(documentTitle("<p>None</p>")).to.equal("");
  });
});

describe("liftDocumentTitle (haxtheweb/issues#3559 S59)", () => {
  it("takes the title from a heading 1 that opens the document", () => {
    expect(
      liftDocumentTitle("<h1>Coffee  <em>guide</em></h1><p>Intro</p>"),
    ).to.deep.equal({ title: "Coffee guide", contents: "<p>Intro</p>" });
    expect(
      liftDocumentTitle("<div><h1>Coffee</h1><p>Intro</p></div>").title,
    ).to.equal("Coffee");
  });

  it("finds it inside a web page's main region", () => {
    expect(
      liftDocumentTitle(
        "<main><header><h1>Coffee</h1></header><p>Intro</p></main>",
      ),
    ).to.deep.equal({
      title: "Coffee",
      contents: "<main><header></header><p>Intro</p></main>",
    });
  });

  it("changes nothing when the document opens with anything else", () => {
    for (const source of [
      "<p>Intro</p><h1>Later</h1>",
      "<h2>Second</h2>",
      '<h1><img src="a.png" alt="Logo">Logo</h1>',
      "",
    ]) {
      expect(liftDocumentTitle(source)).to.deep.equal({
        title: "",
        contents: source,
      });
    }
  });
});
