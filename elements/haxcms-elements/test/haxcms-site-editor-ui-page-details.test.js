// haxtheweb/issues#3433: the edit mode top bar has a labelled Page details
// button that selects the page's details band (page-break) in HAX
import { fixture, expect, html, waitUntil } from "@open-wc/testing";
import { setViewport } from "@web/test-runner-commands";
import { HAXStore } from "@haxtheweb/hax-body/lib/hax-store.js";
import "../lib/core/haxcms-site-editor-ui.js";

const shown = (btn) => btn.getBoundingClientRect().width > 0;

describe("haxcms-site-editor-ui Page details button", () => {
  let el;
  let realBody;
  beforeEach(async () => {
    await setViewport({ width: 1280, height: 800 });
    el = await fixture(html`<haxcms-site-editor-ui></haxcms-site-editor-ui>`);
    el.painting = false;
    el.pageAllowed = true;
    realBody = HAXStore.activeHaxBody;
    await el.updateComplete;
  });
  afterEach(async () => {
    HAXStore.activeHaxBody = realBody;
    el.editMode = false;
    await setViewport({ width: 1280, height: 800 });
  });

  it("only shows in edit mode, with its label", async () => {
    const btn = el.shadowRoot.querySelector("#pagedetailsbtn");
    expect(shown(btn)).to.equal(false);
    el.editMode = true;
    await el.updateComplete;
    await waitUntil(() => shown(btn), "button did not show");
    expect(btn.getAttribute("label")).to.equal("Page details");
    expect(btn.hasAttribute("show-text-label")).to.equal(true);
  });

  it("leaves the narrow bar to the edit tools", async () => {
    el.editMode = true;
    await el.updateComplete;
    const btn = el.shadowRoot.querySelector("#pagedetailsbtn");
    await setViewport({ width: 899, height: 800 });
    await waitUntil(() => !shown(btn), "button still showing under 900px");
  });

  it("selects the page's details band and points at it on hover", async () => {
    const calls = [];
    const pageBreak = {
      selectPageDetails: () => calls.push("select"),
      highlightPageDetails: (on) => calls.push(on ? "hint" : "unhint"),
    };
    HAXStore.activeHaxBody = {
      querySelector: (sel) => (sel === "page-break" ? pageBreak : null),
    };
    el.editMode = true;
    await el.updateComplete;
    const btn = el.shadowRoot.querySelector("#pagedetailsbtn");
    btn.dispatchEvent(new PointerEvent("pointerenter"));
    btn.dispatchEvent(new PointerEvent("pointerleave"));
    // simple-toolbar-button has its own click(); press its button as a user would
    btn.shadowRoot.querySelector("button").click();
    expect(calls).to.deep.equal(["hint", "unhint", "select"]);
  });
});
