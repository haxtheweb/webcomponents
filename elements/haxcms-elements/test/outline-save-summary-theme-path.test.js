import { expect } from "@open-wc/testing";
import "../lib/core/haxcms-outline-editor-dialog.js";
import "../lib/core/haxcms-site-editor-ui.js";
import { store } from "../lib/core/haxcms-site-store.js";
import { themeModuleURL } from "../lib/core/haxcms-site-builder.js";
import { registryModuleURL } from "../lib/core/utils/registry-module-url.js";

// Fixes from a dev pass (Dec 14, 2026):
// - Save outline listed fewer updated pages than it rewrote: the store
//   renumbers sibling groups with gaps (orders 2,3,4) on load, and the save
//   writes those new orders without the pages being marked modified.
// - ?admin=outline did not open Structure.
// - The site builder imported a theme from one folder above node_modules,
//   so the import always failed.

function manifest() {
  const item = (id, parent, order) => ({
    id,
    title: id,
    slug: id,
    location: `pages/${id}/index.html`,
    order,
    parent,
    indent: parent ? 1 : 0,
    metadata: { published: true, locked: false },
  });
  return {
    id: "site-orders",
    title: "Orders",
    metadata: {
      site: { name: "orders" },
      theme: { element: "clean-one", variables: {} },
      node: { fields: {} },
    },
    // a Kit can number a parent's pages on from the top level (2, 3, 4)
    items: [
      item("start", null, 0),
      item("lesson", null, 1),
      item("a", "lesson", 2),
      item("b", "lesson", 3),
      item("c", "lesson", 4),
    ],
  };
}

describe("Save outline counts pages the store renumbered", () => {
  let saved;
  before(() => {
    saved = store.manifest;
  });
  after(() => {
    store.manifest = saved;
  });

  it("records which pages loadManifest renumbered", async () => {
    await store.loadManifest(manifest());
    expect([...store.renumberedOrderIds].sort()).to.deep.equal(["a", "b", "c"]);
  });

  it("records none when site.json orders are already whole and in sequence", async () => {
    const m = manifest();
    m.items.find((i) => i.id === "a").order = 0;
    m.items.find((i) => i.id === "b").order = 1;
    m.items.find((i) => i.id === "c").order = 2;
    await store.loadManifest(m);
    expect(store.renumberedOrderIds.size).to.equal(0);
  });

  it("counts them in the save confirmation, not in the unsaved indicator", async () => {
    await store.loadManifest(manifest());
    const dialog = document.createElement("haxcms-outline-editor-dialog");
    const items = [
      { id: "new", new: true },
      { id: "start", modified: true },
      { id: "lesson", modified: true },
      { id: "a" },
      { id: "b" },
      { id: "c" },
    ];
    expect(dialog._getItemChangeSummary(items, true)).to.deep.equal({
      added: 1,
      modified: 5,
      deleted: 0,
    });
    expect(dialog._getItemChangeSummary(items)).to.deep.equal({
      added: 1,
      modified: 2,
      deleted: 0,
    });
  });
});

describe("?admin= names for Structure, Trash and Page history", () => {
  it("opens the screen by its usual name", () => {
    const ui = document.createElement("haxcms-site-editor-ui");
    expect(ui._adminRoutePathFromQueryValue("outline")).to.equal("structure");
    expect(ui._adminRoutePathFromQueryValue("trash")).to.equal(
      "structure-trash",
    );
    expect(ui._adminRoutePathFromQueryValue("history")).to.equal("revisions");
    // the names that already worked still do
    expect(ui._adminRoutePathFromQueryValue("structure")).to.equal("structure");
    expect(ui._adminRoutePathFromQueryValue("admin-structure")).to.equal(
      "structure",
    );
    expect(ui._adminRoutePathFromQueryValue("nope")).to.equal(null);
  });
});

describe("theme module paths", () => {
  it("resolves a registry path inside the packages, not above them", () => {
    const url = registryModuleURL("@haxtheweb/clean-one/clean-one.js");
    expect(url).to.match(/\/clean-one\/clean-one\.js$/);
    // published: under node_modules/@haxtheweb/; monorepo: under elements/
    expect(url).to.match(
      /(\/node_modules\/@haxtheweb\/|\/elements\/)clean-one\//,
    );
  });

  it("resolves a site's own theme against the site, same origin only", () => {
    expect(themeModuleURL("./custom/build/custom.es6.js")).to.equal(
      new URL("./custom/build/custom.es6.js", document.baseURI).href,
    );
    expect(() => themeModuleURL("https://example.com/theme.js")).to.throw();
  });
});

// Passes on three backends (Dec 16, 2026) found the save question
// undercounting address changes: sub-pages of a moved page and renamed
// pages were left out, and a page indented under a page that is then
// deleted was counted though it ends up where it started.
describe("Save outline counts every page whose address changes", () => {
  let saved;
  let dialog;
  const site = (pathauto = true) => {
    const m = manifest();
    m.metadata.site.settings = { pathauto };
    return m;
  };
  const rows = (changes = {}) =>
    site().items.map((item) => ({ ...item, ...(changes[item.id] || {}) }));
  before(() => {
    saved = store.manifest;
    dialog = globalThis.document.createElement("haxcms-outline-editor-dialog");
  });
  after(() => {
    store.manifest = saved;
  });
  beforeEach(() => {
    store.manifest = site();
  });

  it("counts the sub-pages of a page that moves", () => {
    // "lesson" goes under "start": it and a, b, c all get new addresses
    const text = dialog._formatMoveConsequences(
      rows({ lesson: { parent: "start", modified: true } }),
    );
    expect(text).to.contain("4 pages get a new web address");
  });

  // haxtheweb/issues#3596: redirects keep the old addresses working
  it("says old addresses break only on a site that doesn't keep them", () => {
    const moved = rows({ lesson: { parent: "start", modified: true } });
    expect(dialog._formatMoveConsequences(moved)).to.contain(
      "their old addresses will lead to them",
    );
    store.manifest = site();
    store.manifest.metadata.site.settings.recordRedirects = false;
    expect(dialog._formatMoveConsequences(moved)).to.contain(
      "links to their old addresses will stop working",
    );
  });

  it("counts a renamed page and the pages under it", () => {
    const text = dialog._formatMoveConsequences(
      rows({ lesson: { title: "Lesson one", modified: true } }),
    );
    expect(text).to.contain("4 pages get a new web address");
  });

  it("counts a deleted page's sub-pages once, where they end up", () => {
    const text = dialog._formatMoveConsequences(
      rows({ lesson: { delete: true } }),
    );
    expect(text).to.contain("3 sub-pages of deleted pages move up a level");
    expect(text).to.contain("3 pages get a new web address");
  });

  it("leaves out a page that ends up where it started", () => {
    // "start" is indented under "lesson", then "lesson" is deleted
    const text = dialog._formatMoveConsequences(
      rows({
        start: { parent: "lesson", modified: true },
        lesson: { delete: true },
      }),
    );
    expect(text).to.contain("4 sub-pages of deleted pages move up a level");
    expect(text).to.contain("3 pages get a new web address");
  });

  it("leaves out a page that sets its own address", () => {
    const text = dialog._formatMoveConsequences(
      rows({
        a: {
          title: "A renamed",
          modified: true,
          metadata: { overridePathauto: true },
        },
      }),
    );
    expect(text).to.equal("");
  });

  it("counts none when the site does not name addresses", () => {
    store.manifest = site(false);
    const text = dialog._formatMoveConsequences(
      rows({ lesson: { parent: "start", modified: true } }),
    );
    expect(text).to.equal("");
  });
});
