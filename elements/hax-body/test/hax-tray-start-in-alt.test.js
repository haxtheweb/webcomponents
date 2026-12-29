import { fixture, expect, html, waitUntil } from "@open-wc/testing";
import "../lib/hax-tray.js";
import { HAXStore } from "../lib/hax-store.js";

// A picture that has just landed on the page has its address already; the
// form asks for its alternative text first (haxtheweb/issues#3593 W6).
describe("hax-tray: a block waiting on alternative text", () => {
  const PIC = {
    gizmo: { title: "Picture" },
    settings: {
      configure: [
        { property: "source", title: "URL", inputMethod: "textfield" },
        {
          property: "alt",
          title: "Alternative text",
          inputMethod: "textfield",
        },
      ],
    },
  };
  let tray, stored;

  beforeEach(async () => {
    const { elementList, haxTray, activeNode, editMode } = HAXStore;
    stored = { elementList, haxTray, activeNode, editMode };
    HAXStore.elementList = structuredClone({ "x-pic": PIC });
    tray = await fixture(html`<hax-tray></hax-tray>`);
    HAXStore.haxTray = tray;
    await tray.updateComplete;
  });
  afterEach(() => {
    tray.editMode = false;
    clearTimeout(tray.__contextPropDebounce);
    Object.assign(HAXStore, stored);
  });

  async function select(node) {
    tray.activeNode = node;
    HAXStore.activeNode = node;
    await tray.updateComplete;
    await HAXStore.refreshActiveNodeForm();
    // the form is built once the block's settings are read
    await waitUntil(() => settings().length >= 2);
  }
  // the tray is not laid out in a bare test page, so the settings are read
  // from the form whether or not they have a size
  const settings = () =>
    Array.from(
      tray.shadowRoot.querySelectorAll("#settingsform simple-fields-field"),
    );
  const named = (name) =>
    settings().find(
      (el) =>
        String(el.name || "")
          .split(".")
          .pop() === name,
    );

  it("moves from the address to an empty Alternative text", async () => {
    await select(await fixture(html`<x-pic source="files/cat.jpg"></x-pic>`));
    const fields = settings();
    expect(named("source"), "URL setting").to.equal(fields[0]);
    expect(named("alt"), "Alternative text setting").to.exist;
    expect(tray._moveToEmptyAlt(fields, fields[0])).to.equal(named("alt"));
    // focus on the form itself counts as the form having taken it
    const form = tray.shadowRoot.querySelector("#settingsform");
    expect(tray._moveToEmptyAlt(fields, form, form)).to.equal(named("alt"));
  });

  it("stays in the first setting when the alternative text is written", async () => {
    await select(
      await fixture(html`<x-pic source="files/cat.jpg" alt="A cat"></x-pic>`),
    );
    const fields = settings();
    expect(named("alt").value).to.equal("A cat");
    expect(tray._moveToEmptyAlt(fields, fields[0])).to.equal(null);
  });

  it("leaves focus alone when it is somewhere else, or nowhere", async () => {
    await select(await fixture(html`<x-pic source="files/cat.jpg"></x-pic>`));
    const fields = settings();
    const outside = globalThis.document.createElement("button");
    expect(tray._moveToEmptyAlt(fields, outside)).to.equal(null);
    expect(tray._moveToEmptyAlt(fields, null)).to.equal(null);
    expect(tray._moveToEmptyAlt(fields, named("alt"))).to.equal(null);
    expect(tray._moveToEmptyAlt([], outside)).to.equal(null);
  });
});
