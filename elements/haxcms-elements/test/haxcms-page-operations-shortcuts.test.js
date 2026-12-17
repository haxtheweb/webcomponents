import { fixture, expect, html } from "@open-wc/testing";
import { store } from "../lib/core/haxcms-site-store.js";
import { KeyboardShortcutManagerInstance } from "@haxtheweb/utils/utils.js";
import "../lib/core/micros/haxcms-page-operations.js";

// the pencil menu shows the global shortcut Merlin lists for an action
describe("haxcms-page-operations shortcuts", () => {
  let realAllows;
  before(() => {
    realAllows = store.platformAllows;
    store.platformAllows = () => true;
    if (!KeyboardShortcutManagerInstance.getById("cms-add-page")) {
      KeyboardShortcutManagerInstance.register({
        id: "cms-add-page",
        key: "9",
        ctrl: true,
        shift: true,
        callback: () => {},
        description: "Add page",
      });
    }
  });
  after(() => {
    store.platformAllows = realAllows;
  });

  // Ctrl+Shift+9 is the top bar's "Add page"; this row adds a child page,
  // so it must not claim that shortcut (haxtheweb/issues#3542 D8)
  it("Add child page shows no shortcut: Ctrl+Shift+9 adds a page", async () => {
    const el = await fixture(
      html`<haxcms-page-operations></haxcms-page-operations>`,
    );
    await el.updateComplete;
    const addPage = el.shadowRoot.querySelector("haxcms-button-add");
    expect(addPage.getAttribute("type")).to.equal("child");
    expect(addPage.getAttribute("label")).to.equal("Add child page");
    expect(!!addPage.getAttribute("shortcut-label")).to.equal(false);
    expect(!!addPage.getAttribute("key-shortcuts")).to.equal(false);
    expect(
      KeyboardShortcutManagerInstance.getById("cms-add-page").description,
    ).to.equal("Add page");
  });

  it("Site outline has no shortcut: it lives under Site settings", async () => {
    const el = await fixture(
      html`<haxcms-page-operations></haxcms-page-operations>`,
    );
    await el.updateComplete;
    const outline = [
      ...el.shadowRoot.querySelectorAll("simple-toolbar-button"),
    ].find((b) => b.label === el.t.siteOutline);
    expect(!!outline.getAttribute("shortcut-label")).to.equal(false);
  });

  it("shows nothing for an action with no registered shortcut", async () => {
    const el = await fixture(
      html`<haxcms-page-operations></haxcms-page-operations>`,
    );
    await el.updateComplete;
    expect(el._shortcut("not-a-shortcut")).to.deep.equal({
      label: "",
      aria: "",
    });
    const moveUp = [
      ...el.shadowRoot.querySelectorAll("simple-toolbar-button"),
    ].find((b) => b.label === el.t.moveUp);
    expect(!!moveUp.getAttribute("shortcut-label")).to.equal(false);
  });
});
