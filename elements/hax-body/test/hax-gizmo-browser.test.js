import { fixture, expect, html } from "@open-wc/testing";

import "../lib/hax-gizmo-browser.js";
import { HaxGizmoBrowser } from "../lib/hax-gizmo-browser.js";
import { HAXStore } from "../lib/hax-store.js";

describe("hax-gizmo-browser", () => {
  let el;
  beforeEach(async () => {
    el = await fixture(html`<hax-gizmo-browser></hax-gizmo-browser>`);
    await el.updateComplete;
  });

  it("instantiates", () => {
    expect(el.tagName.toLowerCase()).to.equal("hax-gizmo-browser");
    expect(el.items).to.deep.equal([]);
    expect(el.categories).to.deep.equal([]);
    expect(el.recentGizmoList).to.deep.equal([]);
    expect(el.popularGizmoList).to.deep.equal([]);
  });

  it("has static tag", () => {
    expect(HaxGizmoBrowser.tag).to.equal("hax-gizmo-browser");
  });

  it("filter is a search box: placeholder, search icon, accessible label", () => {
    const filter = el.shadowRoot.querySelector("#inputfilter");
    expect(filter.getAttribute("placeholder")).to.equal(
      el.t.filterContentTypes,
    );
    expect(filter.getAttribute("label")).to.equal(el.t.filterContentTypes);
    const icon = filter.querySelector('simple-icon-lite[slot="prefix"]');
    expect(icon).to.exist;
    expect(icon.getAttribute("icon")).to.equal("hax:admin-search");
  });

  it("filtering says how many blocks are left, each counted once", async () => {
    const count = () =>
      el.shadowRoot.querySelector("#block-count").textContent.trim();
    const quote = { tag: "block-quote", title: "Quote", tags: ["Text"] };
    el.filtered = [quote, { tag: "p", title: "Paragraph", tags: ["Text"] }];
    el.popularGizmoList = [quote];
    await el.updateComplete;
    expect(count(), "quiet until something is typed").to.equal("");
    el.like = "quote";
    el.filtered = [quote];
    await el.updateComplete;
    expect(count()).to.equal("Blocks shown: 1");
    el.like = "zzz";
    el.filtered = [];
    await el.updateComplete;
    expect(count(), "no match has its own message").to.equal("");
  });

  it("has an after-filter slot for the tray's upload box", () => {
    const toolbar = el.shadowRoot.querySelector(".toolbar-inner");
    const slot = el.shadowRoot.querySelector('slot[name="after-filter"]');
    expect(slot).to.exist;
    expect(toolbar.nextElementSibling).to.equal(slot);
  });

  describe("ucfirst", () => {
    it("capitalizes first letter", () => {
      expect(el.ucfirst("text")).to.equal("Text");
      expect(el.ucfirst("media")).to.equal("Media");
    });

    it("handles empty string", () => {
      expect(el.ucfirst("")).to.equal("");
    });
  });

  describe("updateCategories", () => {
    it("extracts first tag from each gizmo", () => {
      const list = [
        { tags: ["Text", "content"] },
        { tags: ["Media", "image"] },
        { tags: ["Text", "other"] },
      ];
      const cats = el.updateCategories(list);
      expect(cats).to.include("Text");
      expect(cats).to.include("Media");
    });

    it("puts Text first", () => {
      const list = [{ tags: ["Media"] }, { tags: ["Text"] }];
      const cats = el.updateCategories(list);
      expect(cats[0]).to.equal("Text");
      expect(cats[1]).to.equal("Media");
    });

    it("puts Other last", () => {
      const list = [{ tags: ["Other"] }, { tags: ["Media"] }];
      const cats = el.updateCategories(list);
      expect(cats[cats.length - 1]).to.equal("Other");
    });

    it("sorts regular categories alphabetically", () => {
      const list = [
        { tags: ["Zebra"] },
        { tags: ["Apple"] },
        { tags: ["Mango"] },
      ];
      const cats = el.updateCategories(list);
      expect(cats).to.deep.equal(["Apple", "Mango", "Zebra"]);
    });

    it("handles empty list", () => {
      const cats = el.updateCategories([]);
      expect(cats).to.deep.equal([]);
    });

    it("handles gizmos without tags", () => {
      const list = [{}, { tags: ["Text"] }];
      const cats = el.updateCategories(list);
      expect(cats).to.deep.equal(["Text"]);
    });

    it("deduplicates categories", () => {
      const list = [{ tags: ["Text"] }, { tags: ["Text"] }, { tags: ["Text"] }];
      const cats = el.updateCategories(list);
      expect(cats).to.deep.equal(["Text"]);
    });

    it("orders Text, alpha, Other together", () => {
      const list = [
        { tags: ["Other"] },
        { tags: ["Zebra"] },
        { tags: ["Apple"] },
        { tags: ["Text"] },
      ];
      const cats = el.updateCategories(list);
      expect(cats).to.deep.equal(["Text", "Apple", "Zebra", "Other"]);
    });
  });

  describe("_gizmoSearchIndex", () => {
    it("builds index from title and tag", () => {
      const gizmo = { title: "My Element", tag: "my-element" };
      const index = el._gizmoSearchIndex(gizmo);
      expect(index).to.contain("My Element");
      expect(index).to.contain("my-element");
    });

    it("includes tags array joined", () => {
      const gizmo = {
        title: "T",
        tag: "t",
        tags: ["alpha", "beta"],
      };
      const index = el._gizmoSearchIndex(gizmo);
      expect(index).to.contain("alpha");
      expect(index).to.contain("beta");
    });

    it("includes description", () => {
      const gizmo = {
        title: "T",
        tag: "t",
        description: "a cool element",
      };
      const index = el._gizmoSearchIndex(gizmo);
      expect(index).to.contain("a cool element");
    });

    it("includes meta.author", () => {
      const gizmo = {
        title: "T",
        tag: "t",
        meta: { author: "someone" },
      };
      const index = el._gizmoSearchIndex(gizmo);
      expect(index).to.contain("someone");
    });

    it("handles missing fields gracefully", () => {
      const gizmo = {};
      const index = el._gizmoSearchIndex(gizmo);
      expect(typeof index).to.equal("string");
    });
  });

  describe("lifecycle", () => {
    it("marks experimental blocks Beta and deprecated ones Deprecated", () => {
      const beta = { title: "Poll", meta: { lifecycle: "experimental" } };
      const old = { title: "Old", meta: { lifecycle: "deprecated" } };
      const plain = { title: "Text", meta: { lifecycle: "stable" } };
      expect(el._lifecycleBadge(beta)).to.equal("Beta");
      expect(el._lifecycleBadge(old)).to.equal("Deprecated");
      expect(el._lifecycleBadge(plain)).to.equal("");
      expect(el._lifecycleBadge({ title: "No meta" })).to.equal("");
      expect(el._tileLabel(beta)).to.equal("Poll (Beta)");
      expect(el._tileLabel(plain)).to.equal("Text");
    });

    it("finds experimental blocks by searching for beta", () => {
      const index = el._gizmoSearchIndex({
        title: "Launch",
        tag: "lti-launch",
        meta: { lifecycle: "experimental" },
      });
      expect(index).to.contain("Beta");
      expect(index).to.contain("experimental");
    });
  });

  describe("_gizmoAllowedInTray", () => {
    beforeEach(() => {
      // Ensure platformAllows returns true for our tests
      if (HAXStore.platformAllows) {
        HAXStore.platformAllows = () => true;
      }
      HAXStore.requiredPrimitives = new Set();
    });

    it("returns false for null gizmo", () => {
      expect(el._gizmoAllowedInTray(null)).to.equal(false);
    });

    it("returns false for gizmo without tag", () => {
      expect(el._gizmoAllowedInTray({})).to.equal(false);
    });

    it("returns false for inlineOnly meta", () => {
      expect(
        el._gizmoAllowedInTray({
          tag: "test",
          meta: { inlineOnly: true },
        }),
      ).to.equal(false);
    });

    it("returns false for hidden meta", () => {
      expect(
        el._gizmoAllowedInTray({
          tag: "test",
          meta: { hidden: true },
        }),
      ).to.equal(false);
    });

    it("returns false for requiresParent meta", () => {
      expect(
        el._gizmoAllowedInTray({
          tag: "test",
          meta: {},
          requiresParent: true,
        }),
      ).to.equal(false);
    });

    it("returns false for platformRestricted when not required primitive", () => {
      expect(
        el._gizmoAllowedInTray({
          tag: "test",
          platformRestricted: true,
        }),
      ).to.equal(false);
    });

    it("returns true for normal gizmo", () => {
      expect(el._gizmoAllowedInTray({ tag: "test" })).to.equal(true);
    });

    it("returns true for required primitive even if platform restricted", () => {
      HAXStore.requiredPrimitives = new Set(["test"]);
      expect(
        el._gizmoAllowedInTray({
          tag: "test",
          platformRestricted: true,
        }),
      ).to.equal(true);
    });
  });

  describe("_filterAuxList", () => {
    it("returns list unchanged when no like filter", () => {
      el.like = "";
      const list = [{ title: "A", tag: "a" }];
      expect(el._filterAuxList(list)).to.equal(list);
    });

    it("filters list by like query", () => {
      el.like = "alpha";
      el.caseSensitive = false;
      el.multiMatch = false;
      const list = [
        { title: "Alpha Block", tag: "alpha-block" },
        { title: "Beta Block", tag: "beta-block" },
      ];
      const filtered = el._filterAuxList(list);
      expect(filtered.length).to.equal(1);
      expect(filtered[0].title).to.equal("Alpha Block");
    });
  });
});

describe("hax-gizmo-browser guarded category grids", () => {
  const gizmos = [
    { tag: "a-el", title: "A", icon: "add", tags: ["Text", "Media"] },
    { tag: "b-el", title: "B", icon: "add", tags: ["Media"] },
    { tag: "c-el", title: "C", icon: "add", tags: ["Other"] },
  ];
  const demosIn = (el, category) => {
    const collapse = [...el.shadowRoot.querySelectorAll("a11y-collapse")].find(
      (c) => c.getAttribute("heading") === category,
    );
    return [...collapse.querySelectorAll("hax-element-demo")].map((d) =>
      d.getAttribute("render-tag"),
    );
  };
  let el;
  beforeEach(async () => {
    el = await fixture(html`<hax-gizmo-browser></hax-gizmo-browser>`);
    el.categories = ["Text", "Media", "Other"];
    // set the filter output directly; items -> filtered is debounced
    el.filtered = [...gizmos];
    await el.updateComplete;
  });

  it("shows the preview in every category holding the hovered gizmo, and only there", async () => {
    el.activePreview = "0";
    await el.updateComplete;
    expect(demosIn(el, "Text")).to.deep.equal(["a-el"]);
    expect(demosIn(el, "Media")).to.deep.equal(["a-el"]);
    expect(demosIn(el, "Other")).to.deep.equal([]);
  });

  it("removes the previous preview when hover moves to another category", async () => {
    el.activePreview = "0";
    await el.updateComplete;
    el.activePreview = "2";
    await el.updateComplete;
    expect(demosIn(el, "Text")).to.deep.equal([]);
    expect(demosIn(el, "Media")).to.deep.equal([]);
    expect(demosIn(el, "Other")).to.deep.equal(["c-el"]);
    el.activePreview = null;
    await el.updateComplete;
    expect(demosIn(el, "Other")).to.deep.equal([]);
  });

  it("picking a block closes its preview (haxtheweb/issues#3559 S86)", async () => {
    el.activePreview = "0";
    await el.updateComplete;
    el.shadowRoot
      .querySelector("hax-tray-button")
      .dispatchEvent(
        new MouseEvent("click", { bubbles: true, composed: true }),
      );
    await el.updateComplete;
    expect(el.activePreview).to.equal(null);
    expect(demosIn(el, "Text")).to.deep.equal([]);
  });

  it("says so when no block matches the filter (haxtheweb/issues#3559 S87)", async () => {
    const none = () => el.shadowRoot.querySelector(".none").textContent.trim();
    expect(none()).to.equal("");
    el.like = "zzz";
    el.filtered = [];
    await el.updateComplete;
    expect(none()).to.equal('No blocks match "zzz"');
  });

  it("re-renders the grids when the filtered list changes", async () => {
    el.filtered = [gizmos[1]];
    await el.updateComplete;
    const media = [...el.shadowRoot.querySelectorAll("a11y-collapse")].find(
      (c) => c.getAttribute("heading") === "Media",
    );
    const labels = [...media.querySelectorAll("hax-tray-button")].map((b) =>
      b.getAttribute("label"),
    );
    expect(labels).to.deep.equal(["B"]);
  });

  it("_activePreviewInCategory only reports previews for that category", () => {
    el.activePreview = "1";
    expect(el._activePreviewInCategory("Media")).to.equal("1");
    expect(el._activePreviewInCategory("Text")).to.equal(null);
    el.activePreview = "popular-0";
    expect(el._activePreviewInCategory("Media")).to.equal(null);
  });
});
