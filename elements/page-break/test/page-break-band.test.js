import { fixture, expect, html, waitUntil } from "@open-wc/testing";
import { store } from "@haxtheweb/haxcms-elements/lib/core/haxcms-site-store.js";
import "../page-break.js";
// pre-load the dynamically imported editing UI so toolbar buttons upgrade
import "@haxtheweb/simple-toolbar/lib/simple-toolbar-button.js";
import "@haxtheweb/simple-fields/lib/simple-context-menu.js";

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
// every network fetch of the lazily loaded band module so far
const bandRequests = () =>
  globalThis.performance
    .getEntriesByType("resource")
    .filter((entry) => entry.name.includes("lib/page-break-band.js"));
const bandRow = (el) => el.shadowRoot.querySelector(".pb-row");

// these run first, in a fresh page, before anything has edited a page-break
describe("page-break band: visitors", () => {
  it("does not download or render the band outside of edit mode", async () => {
    const el = await fixture(
      html`<page-break
        title="Visitor"
        slug="visitor"
        link-url="https://example.com"
      ></page-break>`,
    );
    el.isLoggedIn = true;
    await el.updateComplete;
    await wait(250);
    expect(bandRequests().length).to.equal(0);
    expect(bandRow(el)).to.equal(null);
    expect(el.shadowRoot.querySelector("button.pb")).to.equal(null);
    // what visitors get is unchanged: the anchor, hidden link details and,
    // when logged in, the page actions menu
    expect(el.shadowRoot.querySelector("a.sr-only").textContent).to.equal(
      "Visitor",
    );
    const info = el.shadowRoot.querySelector(".link-info");
    expect(getComputedStyle(info).display).to.equal("none");
    expect(el.shadowRoot.querySelector("#pageactionsbtn") === null).to.equal(
      false,
    );
    // no band styles were added to the shadow root
    expect(el.shadowRoot.adoptedStyleSheets.length).to.equal(1);
  });

  // HAXcms swaps the viewer for the editor once the editable copy reports
  // updateComplete, so the first band download has to be part of it or the
  // band pops in after the swap and pushes the page down (issues#3263)
  it("updateComplete includes the first band download", async () => {
    const el = await fixture(html`<page-break title="First"></page-break>`);
    await wait(50);
    expect(bandRequests().length).to.equal(0);
    el.haxeditModeChanged(true);
    await el.updateComplete;
    expect(bandRow(el)).to.not.equal(null);
    expect(el.shadowRoot.adoptedStyleSheets.length).to.equal(2);
    el.haxeditModeChanged(false);
    await el.updateComplete;
  });

  it("loads the band when HAX edit mode turns on", async () => {
    const el = await fixture(html`<page-break title="Toggle"></page-break>`);
    await wait(100);
    expect(bandRow(el)).to.equal(null);
    el.haxeditModeChanged(true);
    el.setAttribute("data-hax-ray", "page-break");
    await waitUntil(() => bandRow(el), "band did not render");
    expect(bandRequests().length).to.equal(1);
    expect(getComputedStyle(bandRow(el)).display).to.equal("flex");
    expect(el.shadowRoot.adoptedStyleSheets.length).to.equal(2);
    // toggling edit mode off and on again keeps a single copy of the styles
    el.removeAttribute("data-hax-ray");
    el.haxeditModeChanged(false);
    await el.updateComplete;
    expect(getComputedStyle(bandRow(el)).display).to.equal("none");
    el.setAttribute("data-hax-ray", "page-break");
    el.haxeditModeChanged(true);
    await el.updateComplete;
    expect(getComputedStyle(bandRow(el)).display).to.equal("flex");
    expect(el.shadowRoot.adoptedStyleSheets.length).to.equal(2);
    expect(bandRequests().length).to.equal(1);
  });
});

describe("page-break band: entering edit mode", () => {
  it("loads from the data-hax-ray attribute alone", async () => {
    const el = await fixture(html`<page-break title="Ray"></page-break>`);
    await wait(50);
    el.setAttribute("data-hax-ray", "page-break");
    await waitUntil(() => bandRow(el), "band did not render");
    expect(el._haxState).to.equal(false);
  });

  it("loads from the editModeChanged hook alone", async () => {
    const el = await fixture(html`<page-break title="Hook"></page-break>`);
    await wait(50);
    el.haxeditModeChanged(true);
    await waitUntil(() => bandRow(el), "band did not render");
  });

  it("renders straight away when created already in edit mode", async () => {
    const el = await fixture(
      html`<page-break
        title="Born editing"
        data-hax-ray="page-break"
      ></page-break>`,
    );
    await waitUntil(() => bandRow(el), "band did not render");
    expect(getComputedStyle(bandRow(el)).display).to.equal("flex");
    const created = globalThis.document.createElement("page-break");
    created.setAttribute("data-hax-ray", "page-break");
    created.setAttribute("title", "Created");
    globalThis.document.body.appendChild(created);
    await waitUntil(() => bandRow(created), "band did not render");
    expect(
      created.shadowRoot.querySelector(".pb-title-text").textContent,
    ).to.equal("Created");
    created.remove();
  });
});

describe("page-break band: editing paths", () => {
  let savedCmsSiteEditor;
  let editorCalls;
  beforeEach(() => {
    savedCmsSiteEditor = store.cmsSiteEditor;
    editorCalls = [];
    store.cmsSiteEditor = {
      haxCmsSiteEditorUIElement: {
        _editButtonTap: (...args) => {
          editorCalls.push(["edit", args]);
        },
        _cancelButtonTap: (...args) => {
          editorCalls.push(["cancel", args]);
        },
      },
    };
  });
  afterEach(() => {
    store.cmsSiteEditor = savedCmsSiteEditor;
  });

  const editingBreak = async () => {
    const el = await fixture(
      html`<page-break
        title="Edit me"
        slug="edit-me"
        tags="one"
        locked
      ></page-break>`,
    );
    el.isLoggedIn = true;
    el.setAttribute("data-hax-ray", "page-break");
    el.haxeditModeChanged(true);
    await waitUntil(() => el.shadowRoot.querySelector("button.pb"));
    await el.updateComplete;
    return el;
  };

  it("renders the same band markup, labels and state", async () => {
    const el = await editingBreak();
    const band = el.shadowRoot.querySelector(".pb-row > button.pb");
    expect(band.getAttribute("type")).to.equal("button");
    expect(band.getAttribute("title")).to.equal("Select to edit Page details");
    expect(band.getAttribute("aria-label")).to.equal(
      "Edit me, Draft, Locked, 1 tag, /edit-me, Page details",
    );
    expect(
      Array.from(band.children).map((child) => child.className),
    ).to.deep.equal([
      "pb-rule lead",
      "pb-title",
      "pb-meta",
      "pb-rule",
      "pb-key",
    ]);
    expect(band.querySelector(".pb-key").textContent).to.equal("Enter");
    // the frame names the band; the band itself has no Page details pill
    expect(band.querySelector(".pb-action")).to.equal(null);
    expect(el.shadowRoot.querySelector(".pd-legend").textContent).to.contain(
      "Page details",
    );
    // save / cancel live only in the HAXcms top bar now
    expect(el.shadowRoot.querySelector(".pb-tools")).to.equal(null);
    expect(el.shadowRoot.querySelector(".save-button")).to.equal(null);
    expect(el.shadowRoot.querySelector(".cancel-button")).to.equal(null);
    // band state stays reactive to the host
    el.locked = false;
    el.published = true;
    await el.updateComplete;
    expect(band.getAttribute("aria-label")).to.equal(
      "Edit me, Published, Unlocked, 1 tag, /edit-me, Page details",
    );
  });

  it("lets a band click reach HAX for selection and keeps Enter local", async () => {
    const el = await editingBreak();
    const band = el.shadowRoot.querySelector("button.pb");
    let clicks = 0;
    el.addEventListener("click", () => {
      clicks++;
    });
    band.click();
    expect(clicks).to.equal(1);
    let keys = 0;
    const listener = () => {
      keys++;
    };
    globalThis.addEventListener("keydown", listener);
    band.dispatchEvent(
      new KeyboardEvent("keydown", {
        key: "Enter",
        bubbles: true,
        composed: true,
      }),
    );
    band.dispatchEvent(
      new KeyboardEvent("keydown", { key: " ", bubbles: true, composed: true }),
    );
    band.dispatchEvent(
      new KeyboardEvent("keydown", { key: "a", bubbles: true, composed: true }),
    );
    globalThis.removeEventListener("keydown", listener);
    expect(keys).to.equal(1);
    expect(editorCalls.length).to.equal(0);
  });

  // haxtheweb/issues#3542 D6: "PAGE DETAILS · click to edit" did nothing;
  // the frame let the click through to whatever was under its legend
  it("takes a click on the Page details legend, like the band", async () => {
    const el = await editingBreak();
    const legend = el.shadowRoot.querySelector(".pd-legend");
    expect(getComputedStyle(legend).pointerEvents).to.equal("auto");
    const r = legend.getBoundingClientRect();
    const hit = el.shadowRoot.elementFromPoint(
      r.left + r.width / 2,
      r.top + r.height / 2,
    );
    expect(legend.contains(hit)).to.equal(true);
  });

  it("keeps the Page details legend inside its frame in a wide font", async () => {
    const el = await editingBreak();
    el.style.width = "320px";
    const legend = el.shadowRoot.querySelector(".pd-legend");
    const full = legend.getBoundingClientRect().width;
    legend.style.letterSpacing = "0.3em";
    legend.querySelector(".pd-hint").style.letterSpacing = "0.6em";
    const frame = el.shadowRoot.querySelector(".pd-frame");
    const box = legend.getBoundingClientRect();
    expect(box.width).to.be.greaterThan(full);
    expect(box.right).to.be.at.most(frame.getBoundingClientRect().right);
  });

  it("brings the page actions menu back when edit mode turns off", async () => {
    const el = await editingBreak();
    el.haxeditModeChanged(false);
    await el.updateComplete;
    expect(el.shadowRoot.querySelector("#pageactionsbtn") === null).to.equal(
      false,
    );
  });
});
