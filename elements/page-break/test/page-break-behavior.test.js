import { fixture, expect, html, waitUntil } from "@open-wc/testing";
import { store } from "@haxtheweb/haxcms-elements/lib/core/haxcms-site-store.js";
import "../page-break.js";
// pre-load the dynamically imported editing UI so menu buttons upgrade
import "@haxtheweb/simple-toolbar/lib/simple-toolbar-button.js";
import "@haxtheweb/simple-fields/lib/simple-context-menu.js";

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
// the editing band loads on demand when HAX turns editing on
const editing = async (el) => {
  el.setAttribute("data-hax-ray", "page-break");
  await waitUntil(() => el.shadowRoot.querySelector(".pb-row"));
  await el.updateComplete;
};

describe("page-break defaults and platform gating", () => {
  it("seeds defaults", async () => {
    const el = await fixture(html`<page-break title="test"></page-break>`);
    await wait(150);
    expect(el.tagName).to.equal("PAGE-BREAK");
    expect(el.breakType).to.equal("node");
    expect(el.iconType).to.equal("editor:format-page-break");
    expect(el.title).to.equal("test");
    expect(el.entityType).to.equal("page");
    expect(el.status).to.equal("");
    expect(el.linkTarget).to.equal("_self");
    expect(el.published).to.equal(false);
    expect(el.locked).to.equal(false);
    expect(el.hideInMenu).to.equal(false);
    expect(el.isLoggedIn).to.equal(false);
    expect(el.hasAttribute("hidden")).to.equal(false);
    expect(el.t.newPage).to.equal("New page");
    expect(el.t.selectToEditPageDetails).to.equal(
      "Select to edit Page details",
    );
  });

  it("defaults the title to the new page translation", async () => {
    const el = await fixture(html`<page-break></page-break>`);
    await el.updateComplete;
    expect(el.title).to.equal("New page");
  });

  it("hides the break when the platform does not allow page breaks", async () => {
    store.platformAllows = (capability) => capability !== "pageBreak";
    const el = await fixture(html`<page-break></page-break>`);
    expect(el.hasAttribute("hidden")).to.equal(true);
    delete store.platformAllows;
  });
});

describe("page-break lifecycle and target wiring", () => {
  it("targets a following heading as its title source", async () => {
    const root = await fixture(html`
      <div>
        <page-break></page-break>
        <h2>Section title</h2>
        <p>Content</p>
      </div>
    `);
    const pb = root.querySelector("page-break");
    expect(pb.title).to.equal("Section title");
    expect(pb.target.tagName).to.equal("H2");
    // let the manager registration recalculation settle first; the
    // recalculation routes the replacement heading through setupTargetData
    // so the mutation observer tracks it without a manual re-attach
    await wait(150);
    // heading edits flow back into the title through the observer
    pb.target.innerText = "Edited title";
    await wait(50);
    expect(pb.title).to.equal("Edited title");
    // title edits flow down into the heading text
    pb.title = "Typed title";
    await pb.updateComplete;
    await wait(50);
    expect(pb.target.innerText).to.equal("Typed title");
  });

  it("injects a heading when no sibling heading exists", async () => {
    const root = await fixture(html`
      <div>
        <page-break title="Injected"></page-break>
        <p>Content</p>
      </div>
    `);
    const pb = root.querySelector("page-break");
    await wait(200);
    const headings = root.querySelectorAll("h2");
    expect(headings.length).to.equal(1);
    expect(headings[0].getAttribute("data-original-level")).to.equal("H2");
    expect(headings[0].innerText).to.equal("Injected");
    expect(pb.target === headings[0]).to.equal(true);
    expect(pb.title).to.equal("Injected");
    // the injected heading lands between the break and the content
    expect(root.firstElementChild.tagName).to.equal("PAGE-BREAK");
    expect(root.children[1].tagName).to.equal("H2");
    expect(root.children[2].tagName).to.equal("P");
  });

  it("injects a deeper heading for depth 1 breaks", async () => {
    const root = await fixture(html`
      <div>
        <page-break depth="1" title="Deep"></page-break>
        <p>Content</p>
      </div>
    `);
    await wait(200);
    expect(root.querySelector("h3") === null).to.equal(false);
    expect(root.querySelector("h2")).to.equal(null);
  });

  it("dispatches registration and change events on connect and disconnect", async () => {
    const events = [];
    const handler = (e) => {
      events.push(e.detail.action ? e.type + ":" + e.detail.action : e.type);
    };
    globalThis.addEventListener("page-break-registration", handler);
    globalThis.addEventListener("page-break-change", handler);
    const root = await fixture(html`
      <div><page-break title="Events"></page-break></div>
    `);
    await wait(50);
    root.querySelector("page-break").remove();
    await wait(50);
    globalThis.removeEventListener("page-break-registration", handler);
    globalThis.removeEventListener("page-break-change", handler);
    expect(events.includes("page-break-registration:add")).to.equal(true);
    expect(events.includes("page-break-registration:remove")).to.equal(true);
    expect(events.includes("page-break-change")).to.equal(true);
  });

  it("cleans up every kind of store disposer on disconnect", async () => {
    const root = await fixture(html`
      <div><page-break title="Disposers"></page-break></div>
    `);
    const pb = root.querySelector("page-break");
    const disposed = [];
    pb.__disposer.push({ dispose: () => disposed.push("object") });
    pb.remove();
    await wait(20);
    expect(disposed.length).to.equal(1);
  });

  it("warns and ignores invalid targets in setupTargetData", async () => {
    const warnings = [];
    const origWarn = console.warn;
    console.warn = (...args) => {
      warnings.push(args.join(" "));
    };
    const root = await fixture(html`
      <div>
        <page-break title="Invalid"></page-break>
        <h2>Real</h2>
      </div>
    `);
    const pb = root.querySelector("page-break");
    pb.setupTargetData(null);
    console.warn = origWarn;
    expect(pb.target).to.equal(null);
    expect(warnings.length).to.equal(1);
    expect(warnings[0].includes("invalid target")).to.equal(true);
  });
});

describe("page-break user and derived state", () => {
  let savedHaxcms;
  beforeEach(() => {
    savedHaxcms = globalThis.HAXCMS;
  });
  afterEach(() => {
    globalThis.HAXCMS = savedHaxcms;
  });

  it("resolves the current user from HAXcms, the global store or neither", async () => {
    const el = await fixture(html`<page-break title="Users"></page-break>`);
    expect(el.getCurrentUser()).to.equal(null);
    globalThis.HAXCMS = {
      requestAvailability: () => ({
        store: { userData: { userName: "cms-user" } },
      }),
    };
    expect(el.getCurrentUser()).to.equal("cms-user");
    globalThis.HAXCMS = undefined;
    globalThis.store = { user: { name: "app-user" } };
    expect(el.getCurrentUser()).to.equal("app-user");
    delete globalThis.store;
  });

  it("auto stamps the current user as author when content changes", async () => {
    globalThis.HAXCMS = {
      requestAvailability: () => ({
        store: { userData: { userName: "cms-user" } },
      }),
    };
    const el = await fixture(html`<page-break title="Author"></page-break>`);
    expect(el.author).to.equal(null);
    el.description = "A new description";
    await el.updateComplete;
    expect(el.author).to.equal("cms-user");
    // further changes keep the same author
    el.tags = "tag-one";
    await el.updateComplete;
    expect(el.author).to.equal("cms-user");
  });

  it("builds relatedItems from noderefs", async () => {
    const el = await fixture(html`<page-break title="Refs"></page-break>`);
    el.noderefs = [{ node: "one" }, { node: "two" }];
    await el.updateComplete;
    expect(el.relatedItems).to.equal("one,two");
  });

  it("derives itemId from a schema resource id when unset", async () => {
    const el = await fixture(html`<page-break title="Schema"></page-break>`);
    expect(el.itemId).to.equal(null);
    el.schemaResourceID = "#resource-9";
    el.willUpdate(new Map([["schemaResourceID", "#resource-9"]]));
    expect(el.itemId).to.equal("item-resource-9");
  });

  it("switches iconType with breakType", async () => {
    const el = await fixture(html`<page-break title="Icon"></page-break>`);
    el.breakType = "site";
    await el.updateComplete;
    expect(el.iconType).to.equal("hax:page-details");
    el.breakType = "node";
    await el.updateComplete;
    expect(el.iconType).to.equal("editor:format-page-break");
  });
});

describe("page-break reactive side effects", () => {
  it("replicates the lock state onto elements until the next break", async () => {
    const root = await fixture(html`
      <div>
        <page-break title="Locking"></page-break>
        <h2>Heading</h2>
        <p>Locked content</p>
        <page-break title="Next"></page-break>
        <p>After</p>
      </div>
    `);
    const breaks = root.querySelectorAll("page-break");
    breaks[0].locked = true;
    await breaks[0].updateComplete;
    expect(root.querySelector("h2").hasAttribute("data-hax-lock")).to.equal(
      true,
    );
    expect(
      root.querySelectorAll("p")[0].hasAttribute("data-hax-lock"),
    ).to.equal(true);
    expect(
      root.querySelectorAll("p")[1].hasAttribute("data-hax-lock"),
    ).to.equal(false);
    breaks[0].locked = false;
    await breaks[0].updateComplete;
    expect(root.querySelector("h2").hasAttribute("data-hax-lock")).to.equal(
      false,
    );
    expect(
      root.querySelectorAll("p")[0].hasAttribute("data-hax-lock"),
    ).to.equal(false);
  });

  it("refreshes the hax inline context menu when status changes", async () => {
    const el = await fixture(html`<page-break title="Menu"></page-break>`);
    const ceMenu = {};
    el.haxinlineContextMenu(ceMenu);
    expect(ceMenu.disableDuplicate).to.equal(true);
    el.locked = true;
    await el.updateComplete;
    expect(ceMenu.ceButtons.length).to.equal(2);
    expect(ceMenu.ceButtons[0].icon).to.equal("icons:lock");
    expect(ceMenu.ceButtons[0].label).to.equal("Toggle lock");
    expect(ceMenu.ceButtons[0].callback).to.equal("haxClickInlineLock");
    el.published = true;
    await el.updateComplete;
    expect(ceMenu.ceButtons[1].icon).to.equal("lrn:view");
    expect(ceMenu.ceButtons[1].label).to.equal("Toggle published");
    expect(ceMenu.ceButtons[1].callback).to.equal("haxClickInlinePublished");
    el.published = false;
    await el.updateComplete;
    expect(ceMenu.ceButtons[1].icon).to.equal("lrn:view-off");
    // leaving active element resets duplication for node breaks
    el.haxactiveElementChanged(el, false);
    expect(ceMenu.disableDuplicate).to.equal(false);
  });

  it("locks down the inline menu for site level breaks", async () => {
    const el = await fixture(
      html`<page-break break-type="site" title="Site"></page-break>`,
    );
    const ceMenu = {};
    el.haxinlineContextMenu(ceMenu);
    expect(ceMenu.disableOps).to.equal(true);
    expect(ceMenu.canMoveElement).to.equal(false);
    expect(ceMenu.insertAbove).to.equal(false);
    el.haxactiveElementChanged(el, false);
    expect(ceMenu.disableOps).to.equal(false);
    expect(ceMenu.canMoveElement).to.equal(true);
    expect(ceMenu.insertAbove).to.equal(true);
  });

  it("fires hax-refresh-tray-form when overridePathauto flips", async () => {
    const el = await fixture(html`<page-break title="Path"></page-break>`);
    let fired = 0;
    const handler = () => {
      fired++;
    };
    globalThis.addEventListener("hax-refresh-tray-form", handler);
    el.overridePathauto = true;
    await el.updateComplete;
    globalThis.removeEventListener("hax-refresh-tray-form", handler);
    expect(fired).to.equal(1);
  });

  it("fires page-break-change when title, parent or slug change", async () => {
    const el = await fixture(html`<page-break title="Events"></page-break>`);
    let fired = 0;
    const handler = () => {
      fired++;
    };
    globalThis.addEventListener("page-break-change", handler);
    el.slug = "new-slug";
    await el.updateComplete;
    el.parent = "item-1";
    await el.updateComplete;
    el.title = "Renamed";
    await el.updateComplete;
    globalThis.removeEventListener("page-break-change", handler);
    expect(fired).to.equal(3);
  });

  it("rewrites heading levels when depth changes", async () => {
    const root = await fixture(html`
      <div>
        <page-break title="Depth test"></page-break>
        <h2>Original</h2>
        <p>Text</p>
      </div>
    `);
    const pb = root.querySelector("page-break");
    await wait(150);
    pb.depth = 1;
    await pb.updateComplete;
    await wait(50);
    expect(root.querySelector("h2")).to.equal(null);
    const h3 = root.querySelector("h3");
    expect(h3 === null).to.equal(false);
    expect(h3.getAttribute("data-original-level")).to.equal("H2");
    expect(h3.innerText).to.equal("Original");
    expect(pb.target.tagName).to.equal("H3");
  });

  it("caps rewritten headings at h6", async () => {
    const root = await fixture(html`
      <div>
        <page-break title="Cap test"></page-break>
        <h2>Original</h2>
      </div>
    `);
    const pb = root.querySelector("page-break");
    await wait(150);
    pb.depth = 5;
    await pb.updateComplete;
    await wait(50);
    expect(root.querySelector("h2")).to.equal(null);
    expect(root.querySelector("h6") === null).to.equal(false);
    expect(root.querySelector("h7")).to.equal(null);
  });

  it("restores original heading levels while in hax edit state", async () => {
    const root = await fixture(html`
      <div>
        <page-break title="Edit state"></page-break>
        <h2>Original</h2>
        <p>Text</p>
      </div>
    `);
    const pb = root.querySelector("page-break");
    await wait(150);
    pb.depth = 1;
    await pb.updateComplete;
    await wait(50);
    expect(root.querySelector("h3") === null).to.equal(false);
    pb._haxState = true;
    await pb.updateComplete;
    await wait(50);
    expect(root.querySelector("h2") === null).to.equal(false);
    expect(root.querySelector("h3")).to.equal(null);
    pb._haxState = false;
    await pb.updateComplete;
    await wait(50);
    expect(root.querySelector("h3") === null).to.equal(false);
    expect(root.querySelector("h2")).to.equal(null);
  });
});

describe("page-break rendering", () => {
  it("renders a deep link anchor from itemId or slug", async () => {
    const el = await fixture(
      html`<page-break item-id="item-7" title="Anchor page"></page-break>`,
    );
    await el.updateComplete;
    const anchor = el.shadowRoot.querySelector("a.sr-only");
    expect(anchor === null).to.equal(false);
    expect(anchor.getAttribute("name")).to.equal("item-7");
    expect(anchor.getAttribute("href")).to.equal("#item-7");
    expect(anchor.textContent.trim()).to.equal("Anchor page");
    // off-screen anchor is a link target, never an invisible tab stop (WCAG 2.4.7)
    expect(anchor.getAttribute("tabindex")).to.equal("-1");
    const el2 = await fixture(
      html`<page-break slug="page-slug" title="Slug page"></page-break>`,
    );
    await el2.updateComplete;
    expect(
      el2.shadowRoot.querySelector("a.sr-only").getAttribute("href"),
    ).to.equal("page-slug");
  });

  it("never renders a script link URL as a link", async () => {
    const el = await fixture(html`<page-break title="Link"></page-break>`);
    // set as a property, as site.json data reaches it, not through content
    el.linkUrl = "javascript:alert(1)";
    await el.updateComplete;
    const link = el.shadowRoot.querySelector("a.link-url");
    expect(link).to.exist;
    expect(link.getAttribute("href")).to.equal("");
  });

  it("renders link details when linkUrl is set", async () => {
    const el = await fixture(html`
      <page-break
        link-url="https://example.com/docs"
        link-target="_blank"
        title="Link"
      ></page-break>
    `);
    await el.updateComplete;
    const info = el.shadowRoot.querySelector(".link-info");
    expect(info === null).to.equal(false);
    const link = info.querySelector("a.link-url");
    expect(link.getAttribute("href")).to.equal("https://example.com/docs");
    expect(link.getAttribute("target")).to.equal("_blank");
    expect(link.getAttribute("rel")).to.equal("noopener noreferrer");
    expect(link.textContent.trim()).to.equal("https://example.com/docs");
    expect(info.textContent.includes("Users will be redirected to:")).to.equal(
      true,
    );
    expect(info.textContent.includes("Opens in new window")).to.equal(true);
    const el2 = await fixture(html`
      <page-break
        link-url="https://example.com/same"
        link-target="_self"
        title="Link"
      ></page-break>
    `);
    await el2.updateComplete;
    expect(
      el2.shadowRoot
        .querySelector(".link-info")
        .textContent.includes("Opens in same window"),
    ).to.equal(true);
  });

  it("renders the page action menu only when logged in", async () => {
    const el = await fixture(html`<page-break title="Actions"></page-break>`);
    await wait(150);
    expect(el.shadowRoot.querySelector("#pageactionsbtn")).to.equal(null);
    el.isLoggedIn = true;
    await el.updateComplete;
    await wait(150);
    const btn = el.shadowRoot.querySelector("#pageactionsbtn");
    expect(btn === null).to.equal(false);
    expect(btn.getAttribute("label")).to.equal("Page Actions");
    const menu = el.shadowRoot.querySelector("#menu");
    expect(menu === null).to.equal(false);
    const items = menu.querySelectorAll("simple-toolbar-button");
    expect(items.length).to.equal(11);
    // Save page as template is in the menu (haxtheweb/issues#3052)
    const saveTemplate = Array.from(items).find(
      (item) => item.getAttribute("label") === "Save page as template",
    );
    expect(saveTemplate === undefined).to.equal(false);
    // the first item is edit page and reflects the lock state
    expect(items[0].getAttribute("label")).to.equal("Edit page");
    expect(items[0].hasAttribute("disabled")).to.equal(false);
    el.locked = true;
    await el.updateComplete;
    expect(
      menu.querySelector("simple-toolbar-button").hasAttribute("disabled"),
    ).to.equal(true);
    // hax state drops the page actions menu; save / cancel live only in
    // the HAXcms top bar, so the band carries no buttons of its own
    el._haxState = true;
    await el.updateComplete;
    expect(el.shadowRoot.querySelector(".save-button")).to.equal(null);
    expect(el.shadowRoot.querySelector(".cancel-button")).to.equal(null);
    expect(el.shadowRoot.querySelector("#pageactionsbtn")).to.equal(null);
  });

  it("shows registered shortcuts on the page actions button and Edit page row", async () => {
    const { KeyboardShortcutManagerInstance } =
      await import("@haxtheweb/utils/utils.js");
    const noop = () => {};
    KeyboardShortcutManagerInstance.register({
      id: "cms-edit",
      key: "E",
      ctrl: true,
      shift: true,
      callback: noop,
      description: "Enter edit mode",
    });
    KeyboardShortcutManagerInstance.register({
      id: "cms-page-actions",
      key: "0",
      ctrl: true,
      shift: true,
      callback: noop,
      description: "Page actions",
    });
    try {
      const el = await fixture(html`<page-break title="Keys"></page-break>`);
      el.isLoggedIn = true;
      await el.updateComplete;
      await wait(150);
      await el.updateComplete;
      const btn = el.shadowRoot.querySelector("#pageactionsbtn");
      expect(btn.getAttribute("label")).to.equal(
        "Page Actions \u2022 Ctrl\u21e70",
      );
      const edit = el.shadowRoot.querySelector("#menu simple-toolbar-button");
      expect(edit.getAttribute("label")).to.equal("Edit page");
      expect(edit.getAttribute("shortcut-label")).to.equal("Ctrl\u21e7E");
      expect(edit.getAttribute("key-shortcuts")).to.not.equal("");
    } finally {
      KeyboardShortcutManagerInstance.unregister("cms-edit");
      KeyboardShortcutManagerInstance.unregister("cms-page-actions");
    }
  });

  it("hides platform gated menu items when the platform denies them", async () => {
    store.platformAllows = (capability) => {
      return !["uploadMedia", "insights", "deletePage"].includes(capability);
    };
    const el = await fixture(html`<page-break title="Gated"></page-break>`);
    el.isLoggedIn = true;
    await el.updateComplete;
    await wait(150);
    const menu = el.shadowRoot.querySelector("#menu");
    const labels = Array.from(menu.querySelectorAll("simple-toolbar-button"))
      .filter((b) => b.hasAttribute("hidden"))
      .map((b) => b.getAttribute("label"));
    expect(labels.includes("Edit media")).to.equal(true);
    expect(labels.includes("Page report")).to.equal(true);
    expect(labels.includes("Delete")).to.equal(true);
    expect(labels.includes("Edit page")).to.equal(false);
    delete store.platformAllows;
  });

  it("reflects published and locked state in the action buttons", async () => {
    const el = await fixture(html`<page-break title="State"></page-break>`);
    el.isLoggedIn = true;
    await el.updateComplete;
    await wait(150);
    const menu = el.shadowRoot.querySelector("#menu");
    const byLabel = (label) =>
      Array.from(menu.querySelectorAll("simple-toolbar-button")).find(
        (b) => b.getAttribute("label") === label,
      );
    expect(byLabel("Publish").getAttribute("icon")).to.equal(
      "icons:visibility",
    );
    el.published = true;
    await el.updateComplete;
    expect(byLabel("Unpublish").getAttribute("icon")).to.equal(
      "icons:visibility-off",
    );
    expect(byLabel("Lock").getAttribute("icon")).to.equal("icons:lock-open");
    el.locked = true;
    await el.updateComplete;
    expect(byLabel("Unlock").getAttribute("icon")).to.equal("icons:lock");
  });

  it("passes a11y audits in default and logged in modes", async function () {
    // two sequential axe.run() calls reliably exceed mocha's 2000ms default
    // under test:all concurrency (see audio-player/test/audio-player.test.js
    // for the same pattern), so give this test real headroom.
    this.timeout(10000);
    const el = await fixture(html`<page-break title="A11y"></page-break>`);
    await expect(el).shadowDom.to.be.accessible();
    const el2 = await fixture(
      html`<page-break
        link-url="https://example.com"
        title="A11y link"
      ></page-break>`,
    );
    await el2.updateComplete;
    await expect(el2).shadowDom.to.be.accessible();
  });
});

describe("page-break firstUpdated seeding", () => {
  it("seeds noderefs from relatedItems and aligns the schema id", async () => {
    const el = await fixture(html`<page-break title="Seeding"></page-break>`);
    el.relatedItems = "node-a,node-b";
    el.itemId = "item-3";
    el.firstUpdated(new Map());
    expect(el.noderefs.length).to.equal(2);
    expect(el.noderefs[0].node).to.equal("node-a");
    expect(el.noderefs[1].node).to.equal("node-b");
    expect(el.schemaResourceID).to.equal("item-3");
  });
});

describe("page-break editing band", () => {
  it("hides the band unless HAX is editing (data-hax-ray)", async () => {
    const el = await fixture(html`<page-break title="Waves 101"></page-break>`);
    await wait(150);
    // the band is not rendered at all until HAX starts editing
    expect(el.shadowRoot.querySelector(".pb-row")).to.equal(null);
    el.setAttribute("data-hax-ray", "page-break");
    await waitUntil(() => el.shadowRoot.querySelector(".pb-row"));
    const row = el.shadowRoot.querySelector(".pb-row");
    expect(getComputedStyle(row).display).to.equal("flex");
    // leaving edit mode hides it again, as before
    el.removeAttribute("data-hax-ray");
    await el.updateComplete;
    expect(getComputedStyle(row).display).to.equal("none");
  });

  it("announces title, page settings and state chips", async () => {
    const el = await fixture(
      html`<page-break
        title="Waves 101"
        slug="waves-101"
        tags="a,b, c"
        published
      ></page-break>`,
    );
    await editing(el);
    const band = el.shadowRoot.querySelector("button.pb");
    expect(band.getAttribute("aria-label")).to.equal(
      "Waves 101, Published, Unlocked, 3 tags, /waves-101, Page details",
    );
    expect(band.getAttribute("aria-pressed")).to.equal("false");
    const chips = Array.from(el.shadowRoot.querySelectorAll(".pb-chip")).map(
      (c) => c.textContent.trim(),
    );
    expect(chips).to.deep.equal([
      "Published",
      "Unlocked",
      "3 tags",
      "/waves-101",
    ]);
    el.published = false;
    el.locked = true;
    el.tags = "";
    el.slug = "";
    await el.updateComplete;
    expect(band.getAttribute("aria-label")).to.equal(
      "Waves 101, Draft, Locked, No tags, Page details",
    );
    expect(el.shadowRoot.querySelector(".pb-chip.draft") === null).to.equal(
      false,
    );
  });

  it("truncates long titles and slugs without overflowing the band", async () => {
    const longTitle = "What is HAX? " + "dfgdfgdfg ".repeat(20);
    const longSlug = "what-is-hax-" + "dfgdfgdfg-".repeat(20);
    const el = await fixture(
      html`<div style="width: 600px">
        <page-break
          data-hax-ray="page-break"
          title="${longTitle}"
          slug="${longSlug}"
        ></page-break>
      </div>`,
    );
    const pb = el.querySelector("page-break");
    await wait(150);
    await pb.updateComplete;
    const titleText = pb.shadowRoot.querySelector(".pb-title-text");
    const slugChip = pb.shadowRoot.querySelector(".pb-chip.mono");
    // display text is capped and ends in an ellipsis
    expect(Array.from(titleText.textContent.trim()).length).to.equal(80);
    expect(titleText.textContent.trim().endsWith("…")).to.equal(true);
    expect(Array.from(slugChip.textContent.trim()).length).to.be.at.most(60);
    expect(slugChip.textContent.trim().endsWith("…")).to.equal(true);
    // full values stay available on hover and to assistive tech
    expect(titleText.getAttribute("title")).to.equal(longTitle);
    expect(slugChip.getAttribute("title")).to.equal(`/${longSlug}`);
    const band = pb.shadowRoot.querySelector("button.pb");
    expect(band.getAttribute("aria-label").startsWith(longTitle)).to.equal(
      true,
    );
    // the stored values are untouched
    expect(pb.title).to.equal(longTitle);
    expect(pb.slug).to.equal(longSlug);
    // nothing spills past the band's edge
    const bandRect = band.getBoundingClientRect();
    [titleText, slugChip].forEach((node) => {
      expect(node.getBoundingClientRect().right).to.be.at.most(
        bandRect.right + 1,
      );
    });
  });

  it("uses the page icon when set and a plain page icon otherwise", async () => {
    const el = await fixture(html`<page-break title="Icons"></page-break>`);
    await editing(el);
    const icon = () =>
      el.shadowRoot.querySelector(".pb-title simple-icon-lite").icon;
    expect(icon()).to.equal("editor:insert-drive-file");
    el.icon = "icons:flash-on";
    await el.updateComplete;
    expect(icon()).to.equal("icons:flash-on");
  });

  it("reflects HAX selection through the activeElementChanged hook", async () => {
    const el = await fixture(html`<page-break title="Selected"></page-break>`);
    await editing(el);
    el.haxactiveElementChanged(el, true);
    await el.updateComplete;
    const band = el.shadowRoot.querySelector("button.pb");
    expect(band.getAttribute("aria-pressed")).to.equal("true");
    expect(band.getAttribute("aria-label")).to.equal(
      "Selected, Draft, Unlocked, No tags, Page details",
    );
    el.haxactiveElementChanged(el, false);
    await el.updateComplete;
    expect(band.getAttribute("aria-pressed")).to.equal("false");
  });

  it("keeps Enter on the band away from the HAX body key handler", async () => {
    const el = await fixture(html`<page-break title="Keys"></page-break>`);
    await editing(el);
    let reached = false;
    const listener = () => {
      reached = true;
    };
    globalThis.addEventListener("keydown", listener);
    el.shadowRoot.querySelector("button.pb").dispatchEvent(
      new KeyboardEvent("keydown", {
        key: "Enter",
        bubbles: true,
        composed: true,
      }),
    );
    globalThis.removeEventListener("keydown", listener);
    expect(reached).to.equal(false);
  });
});
