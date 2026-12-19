// While a region is edited in place (haxtheweb/issues#3408) the top bar
// says so, and its Save and Cancel act on the region, never on the page.
// With no region open the page's own Save and Cancel are what they were.
import { fixture, expect, html, waitUntil } from "@open-wc/testing";
import "../lib/core/haxcms-site-editor-ui.js";
import { store } from "../lib/core/haxcms-site-store.js";

describe("haxcms-site-editor-ui while a region is open", () => {
  let el;
  let saved;
  let events;
  const names = [
    "haxcms-region-save",
    "haxcms-region-cancel",
    "haxcms-save-node",
    "hax-cancel",
  ];
  const record = (e) => events.push(e.type);

  beforeEach(async () => {
    saved = {
      regionEditing: store.regionEditing,
      activeId: store.activeId,
      manifest: store.manifest,
      toast: store.toast,
      sound: store.playSound,
    };
    store.toast = () => {};
    store.playSound = () => {};
    events = [];
    names.forEach((n) => globalThis.addEventListener(n, record));
    el = await fixture(html`<haxcms-site-editor-ui></haxcms-site-editor-ui>`);
    el.pageAllowed = true;
    await el.updateComplete;
  });

  afterEach(() => {
    names.forEach((n) => globalThis.removeEventListener(n, record));
    store.regionEditing = saved.regionEditing;
    store.toast = saved.toast;
    store.playSound = saved.sound;
  });

  const q = (sel) => el.shadowRoot.querySelector(sel);

  it("says which region is being edited", async () => {
    expect(q('[data-testid="haxcms-site-editor-ui-region-editing"]')).to.equal(
      null,
    );
    store.regionEditing = "footerPrimary";
    await waitUntil(() => el.regionEditing === "footerPrimary", "synced");
    await el.updateComplete;
    const chip = q('[data-testid="haxcms-site-editor-ui-region-editing"]');
    expect(chip).to.not.equal(null);
    expect(chip.getAttribute("role")).to.equal("status");
    expect(chip.textContent.trim()).to.equal("Editing Footer");
    // the bar's editing controls are shown; the page's own menus are not
    expect(q("#cancelbutton").hidden).to.equal(false);
    expect(q("#content-add").hidden).to.equal(false);
    expect(q("#undo").hidden).to.equal(false);
    expect(q("#site-menu").hidden).to.equal(true);
    expect(el.__editIcon).to.equal("icons:save");
    store.regionEditing = null;
    await waitUntil(() => el.regionEditing === null, "cleared");
    await el.updateComplete;
    expect(q('[data-testid="haxcms-site-editor-ui-region-editing"]')).to.equal(
      null,
    );
    expect(el.__editIcon).to.equal("icons:create");
  });

  it("Save and Cancel go to the region, not the page", async () => {
    store.regionEditing = "footerPrimary";
    await waitUntil(() => el.regionEditing === "footerPrimary", "synced");
    el._editButtonTap();
    await el._cancelButtonTap();
    expect(events).to.deep.equal([
      "haxcms-region-save",
      "haxcms-region-cancel",
    ]);
    expect(el.editMode).to.equal(false);
  });

  it("a locked page does not stop saving a region", async () => {
    store.regionEditing = "footerPrimary";
    await waitUntil(() => el.regionEditing === "footerPrimary", "synced");
    el.activeItem = { id: "a", metadata: { locked: true } };
    await el.updateComplete;
    expect(q("#editbutton").disabled).to.equal(false);
    expect(q("#lockbutton").hidden).to.equal(true);
    el._editButtonTap();
    expect(events).to.deep.equal(["haxcms-region-save"]);
  });

  it("with no region open, the page's Save is unchanged", async () => {
    store.regionEditing = null;
    el.editMode = true;
    await el.updateComplete;
    el._editButtonTap();
    expect(events).to.deep.equal(["haxcms-save-node"]);
    expect(el.editMode).to.equal(false);
  });

  it("with no region open, a locked page still refuses page editing", async () => {
    store.regionEditing = null;
    el.activeItem = { id: "a", metadata: { locked: true } };
    await el.updateComplete;
    expect(q("#editbutton").disabled).to.equal(true);
    // and looks it: not the filled primary action (haxtheweb/issues#3542 D9)
    const edit = q("#editbutton");
    await edit.updateComplete;
    const inner = edit.shadowRoot.querySelector("button");
    expect(inner.disabled).to.equal(true);
    const bg = getComputedStyle(edit).backgroundColor;
    // and its icon can be seen: the off button once drew the HAX UI light
    // surface under the bar's light muted icon, an empty white box (WCAG
    // 1.4.11). Outlined on the always-dark bar, the icon holds 3:1 there.
    expect(bg).to.equal("rgba(0, 0, 0, 0)");
    const icon = edit.shadowRoot.querySelector("simple-icon-lite, simple-icon");
    const parse = (c) => c.match(/[\d.]+/g).map(Number);
    const [r, g, b, a = 1] = parse(getComputedStyle(icon).color);
    const bar = [38, 38, 38]; // coalyGray, the bar in both schemes
    const mix = [r, g, b].map((v, i) => v * a + bar[i] * (1 - a));
    const lum = (rgb) =>
      rgb
        .map((v) => v / 255)
        .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
        .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
    const [hi, lo] = [lum(mix), lum(bar)].sort((x, y) => y - x);
    expect((hi + 0.05) / (lo + 0.05)).to.be.at.least(3);
    el.activeItem = { id: "a", metadata: { locked: false } };
    await el.updateComplete;
    await edit.updateComplete;
    expect(edit.disabled).to.equal(false);
    expect(getComputedStyle(edit).backgroundColor).to.not.equal(bg);
  });
});
