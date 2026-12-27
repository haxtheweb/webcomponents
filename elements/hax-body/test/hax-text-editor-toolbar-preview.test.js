import { fixture, expect, html, waitUntil } from "@open-wc/testing";
import "../lib/hax-text-editor-toolbar-preview.js";
import { HAXStore } from "../lib/hax-store.js";

// Site Settings › Toolbar draws the editor's own toolbar for picks that are
// not saved yet (haxtheweb/issues#3574)
describe("hax-text-editor-toolbar-preview", () => {
  const draw = async (audience, hiddenButtons = []) => {
    const el = await fixture(
      html`<hax-text-editor-toolbar-preview
        .audience="${audience}"
        .hiddenButtons="${hiddenButtons}"
        label="Toolbar"
        selected-text="Selected text"
        sample-text="here."
      ></hax-text-editor-toolbar-preview>`,
    );
    await waitUntil(
      () => el.shadowRoot.querySelector('[command="italic"]'),
      "the toolbar is drawn",
    );
    return el;
  };
  const seen = (el, selector) =>
    [...el.shadowRoot.querySelectorAll(selector)].filter(
      (node) => node.getBoundingClientRect().width > 0,
    );
  const bold = (el) => seen(el, '[command="bold"]');
  const alignment = (el) =>
    [...el.shadowRoot.querySelectorAll("hax-plate-context")].some((plate) =>
      plate.shadowRoot.querySelector(".seg"),
    );

  it("changes the buttons in place, and leaves the site's own alone", async () => {
    const before = HAXStore.platformConfig;
    const el = await draw("expert");
    await waitUntil(() => bold(el).length === 1, "bold shows once");
    expect(bold(el)[0].disabled).to.equal(false);
    expect(alignment(el)).to.equal(true);
    el.hiddenButtons = ["bold", "alignment"];
    await waitUntil(() => bold(el).length === 0, "bold is gone");
    expect(seen(el, '[command="italic"]').length).to.equal(1);
    expect(alignment(el)).to.equal(false);
    el.hiddenButtons = [];
    await waitUntil(() => bold(el).length === 1, "bold is back");
    expect(HAXStore.platformConfig).to.equal(before);
  });

  it("draws the novice toolbar, without the selection bubble", async () => {
    const el = await draw("expert");
    el.audience = "novice";
    await waitUntil(
      () => !el.shadowRoot.querySelector(".hax-selection-bubble"),
      "no bubble",
    );
    await waitUntil(() => bold(el).length === 1, "bold shows");
    expect(seen(el, '[command="subscript"]').length).to.equal(0);
    expect(alignment(el)).to.equal(false);
  });

  it("is a picture: nothing in it takes focus", async () => {
    const el = await draw("expert");
    expect(el.shadowRoot.querySelector('[role="img"]').ariaLabel).to.equal(
      "Toolbar",
    );
    expect(el.shadowRoot.querySelector(".stage").inert).to.equal(true);
    await expect(el).to.be.accessible();
  });

  it("does not take part in editing", async () => {
    const el = await draw("expert");
    const bubble = () =>
      el.shadowRoot.querySelector(".hax-selection-bubble[data-open]");
    await waitUntil(bubble, "the bubble shows");
    // the editor's own bar follows the active block; the preview's does not
    const bar = await fixture(html`<hax-plate-context></hax-plate-context>`);
    HAXStore.activeNode = globalThis.document.createElement("h2");
    await waitUntil(
      () => bar.activeNode && bar.activeNode.tagName === "H2",
      "the editor's bar follows",
    );
    expect(bubble()).to.not.equal(null);
    expect(
      el.shadowRoot.querySelector("hax-plate-context").activeNode.tagName,
    ).to.equal("P");
    HAXStore.activeNode = null;
  });
});
