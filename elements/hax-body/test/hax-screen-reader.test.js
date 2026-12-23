/**
 * What a screen reader is told in the editor (haxtheweb/issues#3562): adding a
 * block says so, block grids have names, and the panel is not one big live
 * region with its buttons inside its heading.
 */
import { fixture, expect, html, waitUntil } from "@open-wc/testing";
import "../hax-body.js";
import "../lib/hax-tray.js";
import "../lib/hax-gizmo-browser.js";
import { HAXStore } from "../lib/hax-store.js";

describe("hax-body says what was added", () => {
  let body, saved;
  const said = () =>
    [...body.shadowRoot.querySelectorAll('.sr-only[aria-live="polite"]')]
      .map((el) => el.textContent)
      .join("|");

  beforeEach(async () => {
    saved = [HAXStore.activeHaxBody, HAXStore.activeNode, HAXStore.elementList];
    HAXStore.elementList = {
      ...HAXStore.elementList,
      "x-block": { gizmo: { title: "Field Notes" }, settings: {} },
    };
    body = await fixture(html`<hax-body><p>First</p></hax-body>`);
    HAXStore.activeHaxBody = body;
    HAXStore.activeNode = null;
  });
  afterEach(() => {
    [HAXStore.activeHaxBody, HAXStore.activeNode, HAXStore.elementList] = saved;
  });

  it("announces the block by its title when a person inserts it", async () => {
    await HAXStore._haxStoreInsertContent({
      detail: { tag: "x-block", content: "", properties: {} },
    });
    await waitUntil(() => said().includes("Field Notes added"));
    expect(body.querySelector("x-block")).to.exist;
  });

  it("announces the same block again when it is added twice", async () => {
    body.announceInsert(["x-block"]);
    await body.updateComplete;
    const first = said();
    body.announceInsert(["x-block"]);
    await body.updateComplete;
    expect(said()).to.not.equal(first);
    expect(said()).to.include("Field Notes added");
  });

  it("announces a template as a count", async () => {
    HAXStore._haxStoreInsertMultiple({
      detail: [
        { tag: "p", content: "One" },
        { tag: "p", content: "Two" },
      ],
    });
    await waitUntil(() => said().includes("Blocks added: 2"));
  });

  it("says nothing when the editor inserts on its own", async () => {
    body.haxInsert("p", "typed", {}, null);
    await body.updateComplete;
    expect(said()).to.not.include("added");
  });
});

describe("hax-tray panel", () => {
  it("is not live, and its heading is the title alone", async () => {
    const tray = await fixture(html`<hax-tray></hax-tray>`);
    await waitUntil(() => tray.shadowRoot.querySelector("#haxMenuAlign"));
    const panel = tray.shadowRoot.querySelector("#tray-detail");
    expect(panel.hasAttribute("aria-live")).to.equal(false);
    const heading = panel.querySelector("h4");
    expect(heading.querySelectorAll("hax-tray-button").length).to.equal(0);
    expect(panel.querySelector(".tray-detail-titlebar #haxMenuAlign")).to.exist;
  });
});

describe("hax-gizmo-browser grids", () => {
  it("names every block grid", async () => {
    const el = await fixture(html`<hax-gizmo-browser></hax-gizmo-browser>`);
    const gizmo = { tag: "x-block", title: "Field Notes", tags: ["media"] };
    el.categories = ["media"];
    el.filtered = [gizmo];
    await el.updateComplete;
    const names = [...el.shadowRoot.querySelectorAll("simple-button-grid")].map(
      (grid) => grid.getAttribute("aria-label"),
    );
    expect(names.length).to.be.greaterThan(0);
    expect(names.every(Boolean)).to.equal(true);
    expect(names).to.include("Media");
  });
});
