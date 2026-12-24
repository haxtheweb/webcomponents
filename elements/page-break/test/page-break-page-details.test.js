import { fixture, expect, html, waitUntil } from "@open-wc/testing";
import {
  readPreference,
  clearPreference,
} from "@haxtheweb/utils/lib/user-preferences.js";
import { store } from "@haxtheweb/haxcms-elements/lib/core/haxcms-site-store.js";
import "../page-break.js";
// the key lib/page-break-band.js remembers the callout under
const PAGE_DETAILS_INTRO_KEY = "page-break.pageDetailsIntro";

// haxtheweb/issues#3433: entering edit mode reveals the page details band,
// names it, and explains it once per browser
const frame = (el) => el.shadowRoot.querySelector(".pd-frame");
const callout = (el) => el.shadowRoot.querySelector(".pd-callout");
const live = (el) => el.shadowRoot.querySelector(".pd-live");
// the button a user presses (inside simple-toolbar-button)
const press = (el, selector) =>
  callout(el)
    .querySelector(selector)
    .shadowRoot.querySelector("button")
    .click();
// whether the callout is showing (a boolean, so a failing assertion never
// has to print a DOM node)
const calloutOpen = (el) => callout(el) !== null;

async function enterEditMode(el) {
  store.editMode = true;
  el.haxeditModeChanged(true);
  el.setAttribute("data-hax-ray", "page-break");
  await waitUntil(() => frame(el), "band did not render");
}
async function leaveEditMode(el) {
  el.removeAttribute("data-hax-ray");
  el.haxeditModeChanged(false);
  store.editMode = false;
  await el.updateComplete;
}

describe("page-break: page details in edit mode", () => {
  beforeEach(() => {
    clearPreference(PAGE_DETAILS_INTRO_KEY);
    store.editMode = false;
  });
  afterEach(() => {
    clearPreference(PAGE_DETAILS_INTRO_KEY);
    store.editMode = false;
  });

  it("names the band Page details", async () => {
    const el = await fixture(html`<page-break title="Named"></page-break>`);
    await enterEditMode(el);
    expect(el.shadowRoot.querySelector(".pd-legend").textContent).to.contain(
      "Page details",
    );
    expect(
      el.shadowRoot.querySelector(".pb").getAttribute("aria-label"),
    ).to.contain("Page details");
    await leaveEditMode(el);
  });

  describe("the callout gives way to work in the page", () => {
    let page, el, text;
    const work = (type) =>
      text.dispatchEvent(new Event(type, { bubbles: true, composed: true }));
    beforeEach(async () => {
      page = await fixture(
        html`<div>
          <page-break title="Work"></page-break>
          <p>Words</p>
        </div>`,
      );
      el = page.querySelector("page-break");
      text = page.querySelector("p");
      await enterEditMode(el);
    });
    afterEach(() => leaveEditMode(el));

    ["pointerdown", "beforeinput"].forEach((type) => {
      it(`${type} in the text before it opens skips it, for now`, async () => {
        work(type);
        await waitUntil(() => el._pdPhase === "open", "band did not open");
        await waitUntil(() => el._pdPhase === "", "reveal did not settle", {
          timeout: 5000,
        });
        expect(calloutOpen(el)).to.equal(false);
        expect(readPreference(PAGE_DETAILS_INTRO_KEY, false)).to.equal(false);
        // the next edit offers it again
        await leaveEditMode(el);
        await enterEditMode(el);
        await waitUntil(() => callout(el), "callout did not open", {
          timeout: 4000,
        });
      });

      it(`${type} in the text closes it, for now`, async () => {
        await waitUntil(() => callout(el), "callout did not open", {
          timeout: 4000,
        });
        work(type);
        await el.updateComplete;
        expect(calloutOpen(el)).to.equal(false);
        expect(readPreference(PAGE_DETAILS_INTRO_KEY, false)).to.equal(false);
      });
    });

    it("a press on the callout itself leaves it open", async () => {
      await waitUntil(() => callout(el), "callout did not open", {
        timeout: 4000,
      });
      callout(el).dispatchEvent(
        new Event("pointerdown", { bubbles: true, composed: true }),
      );
      await el.updateComplete;
      expect(calloutOpen(el)).to.equal(true);
    });
  });

  it("holds, opens, then explains page details once", async () => {
    const el = await fixture(html`<page-break title="Reveal"></page-break>`);
    await enterEditMode(el);
    // the band starts closed: a seam marks where it will open
    await waitUntil(() => el._pdPhase === "seam", "no seam");
    expect(frame(el).classList.contains("seam")).to.equal(true);
    expect(el.getAnimations().length).to.equal(1);
    await waitUntil(() => callout(el), "callout did not open", {
      timeout: 4000,
    });
    expect(live(el).textContent).to.contain("Page details are now shown");
    // check it once its fade-in has finished
    await Promise.all(
      callout(el)
        .getAnimations()
        .map((a) => a.finished),
    );
    await expect(callout(el)).to.be.accessible();
    await leaveEditMode(el);
    expect(calloutOpen(el)).to.equal(false);
  });

  it("Got it is remembered: the band still opens, the callout stays away", async () => {
    const el = await fixture(html`<page-break title="Remember"></page-break>`);
    await enterEditMode(el);
    await waitUntil(() => callout(el), "callout did not open", {
      timeout: 4000,
    });
    press(el, ".pd-secondary");
    await el.updateComplete;
    expect(calloutOpen(el)).to.equal(false);
    expect(readPreference(PAGE_DETAILS_INTRO_KEY)).to.equal(true);
    await leaveEditMode(el);
    await enterEditMode(el);
    await waitUntil(() => el._pdPhase === "seam", "no seam on re-entry");
    await waitUntil(() => el._pdPhase === "open", "band did not open", {
      timeout: 4000,
    });
    await el.updateComplete;
    expect(calloutOpen(el)).to.equal(false);
    await leaveEditMode(el);
  });

  it("Escape closes the callout without remembering it", async () => {
    const el = await fixture(html`<page-break title="Escape"></page-break>`);
    await enterEditMode(el);
    await waitUntil(() => callout(el), "callout did not open", {
      timeout: 4000,
    });
    globalThis.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    await el.updateComplete;
    expect(calloutOpen(el)).to.equal(false);
    expect(readPreference(PAGE_DETAILS_INTRO_KEY)).to.equal(null);
    await leaveEditMode(el);
  });

  it("events in the callout do not reach HAX (it selects on focusin)", async () => {
    const el = await fixture(html`<page-break title="Contained"></page-break>`);
    await enterEditMode(el);
    await waitUntil(() => callout(el), "callout did not open", {
      timeout: 4000,
    });
    const seen = [];
    const note = (e) => seen.push(e.type);
    ["mousedown", "mouseup", "focusin", "click"].forEach((t) =>
      el.addEventListener(t, note),
    );
    const text = callout(el).querySelector("p");
    ["mousedown", "mouseup", "click"].forEach((t) =>
      text.dispatchEvent(new MouseEvent(t, { bubbles: true, composed: true })),
    );
    text.dispatchEvent(
      new FocusEvent("focusin", { bubbles: true, composed: true }),
    );
    expect(seen).to.deep.equal([]);
    await leaveEditMode(el);
  });

  it("a band drawn without entering edit mode does not play the reveal", async () => {
    const el = await fixture(html`<page-break title="Quiet"></page-break>`);
    // edit mode stays off in the store: HAX redrawing a band is not an entry
    el.haxeditModeChanged(true);
    el.setAttribute("data-hax-ray", "page-break");
    await waitUntil(() => frame(el), "band did not render");
    await el.updateComplete;
    expect(el._pdPhase === "seam" || el._pdPhase === "open").to.equal(false);
    el.removeAttribute("data-hax-ray");
    el.haxeditModeChanged(false);
    await el.updateComplete;
  });
});

// haxtheweb/issues#3466: a title cleared in Page details saved nothing (the
// heading kept the old text and gave it back on the next load)
describe("page-break: a cleared title", () => {
  it("becomes New page, and the heading follows", async () => {
    const wrap = await fixture(
      html`<div>
        <page-break title="Old title"></page-break>
        <h2>Old title</h2>
      </div>`,
    );
    const el = wrap.querySelector("page-break");
    await waitUntil(() => el.target, "heading linked");
    el.title = "";
    await el.updateComplete;
    expect(el.title).to.equal("New page");
    expect(el.getAttribute("title")).to.equal("New page");
    expect(wrap.querySelector("h2").innerText).to.equal("New page");
  });

  it("leaves the title alone while the heading itself is emptied", async () => {
    const wrap = await fixture(
      html`<div>
        <page-break title="Typing"></page-break>
        <h2>Typing</h2>
      </div>`,
    );
    const el = wrap.querySelector("page-break");
    await waitUntil(() => el.target, "heading linked");
    el.remoteHeadingobserver.observe(el.target, {
      childList: true,
      characterData: true,
      subtree: true,
    });
    wrap.querySelector("h2").innerText = "";
    await waitUntil(() => el.title === "", "title follows the heading");
    await el.updateComplete;
    expect(el.title).to.equal("");
  });
});
