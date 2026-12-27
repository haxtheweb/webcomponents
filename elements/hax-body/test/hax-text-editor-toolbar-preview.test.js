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

  // the two rows were laid out as one wrapped row, as wide as both together,
  // which ran off the screen
  it("the novice bar is as wide as its wider row, and drawn like it", async () => {
    const el = await draw("novice");
    await waitUntil(() => bold(el).length === 1, "bold shows");
    const bar = el.shadowRoot.querySelector("#topcontextmenu");
    const plate = bar.querySelector("hax-plate-context");
    const buttons = seen(el, "[command]");
    const width = (nodes) =>
      Math.max(...nodes.map((node) => node.getBoundingClientRect().right)) -
      bar.getBoundingClientRect().left;
    const top = [...plate.shadowRoot.querySelectorAll("button")];
    expect(bar.getBoundingClientRect().width).to.be.at.most(
      Math.max(width(buttons), width(top)) + 16,
    );
    // the same button size in both rows
    expect(buttons[0].getBoundingClientRect().height).to.equal(
      plate.shadowRoot.querySelector("#up").getBoundingClientRect().height,
    );
    // nothing behind More tools, so no button for it
    expect(
      plate.shadowRoot.querySelector("#more").getBoundingClientRect().width,
    ).to.equal(0);
  });

  it("the novice bar wraps inside a narrow space", async () => {
    const el = await draw("novice");
    el.style.width = "240px";
    await waitUntil(() => bold(el).length === 1, "bold shows");
    const right = el.getBoundingClientRect().right;
    seen(el, "[command]").forEach((button) =>
      expect(button.getBoundingClientRect().right).to.be.at.most(right),
    );
  });

  it("More tools shows for a novice when the block brings a tool", async () => {
    const el = await draw("novice");
    const plate = el.shadowRoot.querySelector("hax-plate-context");
    const more = () =>
      plate.shadowRoot.querySelector("#more").getBoundingClientRect().width;
    expect(more()).to.equal(0);
    plate.ceButtons = [{ icon: "add", label: "Add item", callback: "add" }];
    await plate.updateComplete;
    expect(more()).to.be.above(0);
  });

  it("every toolbar gets a block's button, whichever saw it first", async () => {
    const el = await draw("expert");
    const tag = "test-inline-thing";
    globalThis.dispatchEvent(
      new CustomEvent("hax-register-properties", {
        detail: {
          tag,
          properties: {
            gizmo: { title: "Thing", icon: "add", meta: { inlineOnly: true } },
          },
        },
      }),
    );
    await waitUntil(
      () =>
        [...el.shadowRoot.querySelectorAll("hax-text-editor-toolbar")].every(
          (bar) =>
            [...bar.querySelectorAll("hax-text-editor-button")].some(
              (button) => button.element.gizmo.tag === tag,
            ),
        ),
      "both toolbars have it",
      { timeout: 3000 },
    );
    delete globalThis.HaxTextEditorToolbarConfig.inlineGizmos[tag];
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
