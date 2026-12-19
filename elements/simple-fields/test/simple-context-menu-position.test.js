import { fixture, expect, html, waitUntil } from "@open-wc/testing";
import { emulateMedia } from "@web/test-runner-commands";
import "../lib/simple-context-menu.js";

// DDD gives every transition a near-zero duration under reduced motion, so
// the dialog's top and left are mid-transition when the menu places itself;
// it must still open where it was asked to, not in the corner
describe("simple-context-menu placement", () => {
  afterEach(async () => {
    await emulateMedia({ reducedMotion: "no-preference" });
  });

  const openAt = async (reducedMotion) => {
    await emulateMedia({ reducedMotion });
    const el = await fixture(
      html`<simple-context-menu title="Actions"
        ><button>One</button><button>Two</button></simple-context-menu
      >`,
    );
    el.positionStrategy = "fixed";
    el.x = 200;
    el.y = 150;
    el.openMenu(null);
    // a near-zero transition still needs a frame (or, on a loaded runner,
    // several) to land; wait for the dialog to leave the corner instead of
    // a fixed 100ms
    const dialog = el.shadowRoot.querySelector("dialog");
    await waitUntil(
      () => Math.abs(dialog.getBoundingClientRect().left - el.x) < 1,
      "menu never reached the pointer",
      { timeout: 5000 },
    );
    const rect = dialog.getBoundingClientRect();
    el.close();
    return rect;
  };

  ["no-preference", "reduce"].forEach((reducedMotion) => {
    it(`opens at the pointer with reduced motion ${reducedMotion}`, async () => {
      const rect = await openAt(reducedMotion);
      expect(Math.round(rect.left)).to.equal(200);
      expect(Math.round(rect.top)).to.equal(150);
    });
  });

  it("opens under its anchor with reduced motion", async () => {
    await emulateMedia({ reducedMotion: "reduce" });
    const host = await fixture(
      html`<div style="padding: 80px 120px">
        <button id="anchor">Open</button>
        <simple-context-menu><button>One</button></simple-context-menu>
      </div>`,
    );
    const anchor = host.querySelector("#anchor");
    const el = host.querySelector("simple-context-menu");
    el.openMenu(anchor);
    const a = anchor.getBoundingClientRect();
    const dialog = el.shadowRoot.querySelector("dialog");
    const wantTop = a.bottom + el.offset;
    await waitUntil(
      () => Math.abs(dialog.getBoundingClientRect().top - wantTop) < 1,
      "menu never landed under its anchor",
      { timeout: 5000 },
    );
    const rect = dialog.getBoundingClientRect();
    el.close();
    // compare within a pixel, not rounded to whole pixels: the anchor's
    // bottom can be fractional (font metrics differ per machine), and
    // rounding each side separately flaked as 116 vs 117 for the same
    // half-pixel position. Pinned to the corner would be ~100px off.
    expect(rect.left).to.be.closeTo(a.left, 1);
    expect(rect.top).to.be.closeTo(wantTop, 1);
  });

  // a tall menu near the bottom of a dialog's scrolling body opened upward
  // over the dialog's header and close button (haxtheweb/issues#3508)
  const tallMenu = (count) =>
    Array.from({ length: count }, (_, i) => html`<button>Item ${i}</button>`);

  it("with boundary scroll-parent it stays inside the trigger's scrolling area", async () => {
    await emulateMedia({ reducedMotion: "reduce" });
    const host = await fixture(
      html`<div
        style="position: fixed; top: 0; left: 0; right: 0; height: 100vh"
      >
        <header style="height: 120px">Header</header>
        <div
          id="body"
          style="position: absolute; top: 120px; bottom: 0; left: 0; right: 0; overflow-y: auto"
        >
          <div style="height: calc(100vh - 220px)"></div>
          <button id="anchor">Open</button>
          <simple-context-menu boundary="scroll-parent"
            >${tallMenu(30)}</simple-context-menu
          >
        </div>
      </div>`,
    );
    const body = host.querySelector("#body");
    const anchor = host.querySelector("#anchor");
    const el = host.querySelector("simple-context-menu");
    el.openMenu(anchor);
    const dialog = el.shadowRoot.querySelector("dialog");
    await waitUntil(() => dialog.getBoundingClientRect().top > 1, "placed", {
      timeout: 5000,
    });
    const rect = dialog.getBoundingClientRect();
    const area = body.getBoundingClientRect();
    el.close();
    expect(rect.top).to.be.at.least(area.top - 1);
    expect(rect.bottom).to.be.at.most(area.bottom + 1);
  });

  // a row near the middle of a short scrolling area: the menu fits neither
  // above nor below its trigger but fits the area, so it slides over the
  // trigger instead of being clipped to scroll (haxtheweb/issues#3542 D10)
  it("with boundary scroll-parent, a menu the area can hold is never clipped", async () => {
    await emulateMedia({ reducedMotion: "reduce" });
    const host = await fixture(
      html`<div
        style="position: fixed; top: 0; left: 0; right: 0; height: 100vh"
      >
        <div
          id="body"
          style="position: absolute; top: 40px; height: 420px; left: 0; right: 0; overflow-y: auto"
        >
          <div style="height: 200px"></div>
          <button id="anchor" style="height: 24px">Open</button>
          <div style="height: 600px"></div>
          <simple-context-menu boundary="scroll-parent"
            >${tallMenu(10)}</simple-context-menu
          >
        </div>
      </div>`,
    );
    const body = host.querySelector("#body");
    const anchor = host.querySelector("#anchor");
    const el = host.querySelector("simple-context-menu");
    el.openMenu(anchor);
    const dialog = el.shadowRoot.querySelector("dialog");
    await waitUntil(() => dialog.getBoundingClientRect().top > 1, "placed", {
      timeout: 5000,
    });
    const rect = dialog.getBoundingClientRect();
    const area = body.getBoundingClientRect();
    const a = anchor.getBoundingClientRect();
    const scrolls = dialog.scrollHeight > dialog.clientHeight + 1;
    el.close();
    // the case under test: no room on either side of the trigger
    expect(rect.height).to.be.above(area.bottom - a.bottom);
    expect(rect.height).to.be.above(a.top - area.top);
    expect(rect.top).to.be.at.least(area.top - 1);
    expect(rect.bottom).to.be.at.most(area.bottom + 1);
    expect(scrolls).to.equal(false);
  });

  it("a menu that fits neither side opens on the roomier side and scrolls", async () => {
    await emulateMedia({ reducedMotion: "reduce" });
    const host = await fixture(
      html`<div style="position: fixed; top: 60vh; left: 20px">
        <button id="anchor">Open</button>
        <simple-context-menu>${tallMenu(80)}</simple-context-menu>
      </div>`,
    );
    const anchor = host.querySelector("#anchor");
    const el = host.querySelector("simple-context-menu");
    el.openMenu(anchor);
    const dialog = el.shadowRoot.querySelector("dialog");
    const a = anchor.getBoundingClientRect();
    await waitUntil(
      () => dialog.getBoundingClientRect().bottom <= a.top + 1,
      "menu never went above its trigger",
      { timeout: 5000 },
    );
    const rect = dialog.getBoundingClientRect();
    const scrolls = dialog.scrollHeight > dialog.clientHeight;
    el.close();
    // never over its own trigger, never off the top of the screen
    expect(rect.top).to.be.at.least(-1);
    expect(rect.bottom).to.be.at.most(a.top + 1);
    expect(scrolls).to.equal(true);
  });
});
