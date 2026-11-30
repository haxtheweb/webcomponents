import { fixture, expect, html, waitUntil } from "@open-wc/testing";

import "../lib/simple-context-menu.js";

const pointer = (type, target, pointerType = "mouse", x = 0, y = 0) => {
  const e = new PointerEvent(type, {
    pointerType,
    clientX: x,
    clientY: y,
    bubbles: type !== "pointerenter" && type !== "pointerleave",
    composed: true,
  });
  target.dispatchEvent(e);
  return e;
};

describe("simple-context-menu hover to open", () => {
  let wrap;
  let trigger;
  let menu;
  beforeEach(async () => {
    wrap = await fixture(html`
      <div>
        <button id="trigger" style="position:fixed;top:20px;left:20px">
          Actions
        </button>
        <simple-context-menu title="Actions">
          <button>One</button>
          <button>Two</button>
        </simple-context-menu>
      </div>
    `);
    trigger = wrap.querySelector("#trigger");
    menu = wrap.querySelector("simple-context-menu");
    await menu.updateComplete;
    menu.hoverDelay = 0;
    menu.hoverCloseDelay = 0;
    trigger.addEventListener("pointerenter", (e) => menu.hoverEnter(e));
    trigger.addEventListener("pointerleave", (e) => menu.hoverLeave(e));
  });
  afterEach(() => {
    menu.close();
  });

  it("opens when a mouse rests on the trigger", async () => {
    pointer("pointerenter", trigger);
    await waitUntil(() => menu.open, "menu did not open on hover");
    expect(menu._hoverOpened).to.equal(true);
  });

  it("does not open for touch or pen, so a tap still toggles it", async () => {
    pointer("pointerenter", trigger, "touch");
    pointer("pointerenter", trigger, "pen");
    expect(menu.__hoverOpenTimer).to.equal(null);
    expect(menu.open).to.equal(false);
  });

  it("does not open when the mouse only passes over", async () => {
    menu.hoverDelay = 60000;
    pointer("pointerenter", trigger);
    pointer("pointerleave", trigger);
    expect(menu.__hoverOpenTimer).to.equal(null);
    expect(menu.open).to.equal(false);
  });

  it("closes when the mouse moves away from trigger and menu", async () => {
    pointer("pointerenter", trigger);
    await waitUntil(() => menu.open);
    const dialog = menu.shadowRoot.querySelector("#menu");
    pointer("pointermove", dialog, "mouse", 5000, 5000);
    await waitUntil(() => !menu.open, "menu did not close on leaving");
  });

  it("stays open while the mouse is on the trigger or the menu", async () => {
    menu.hoverCloseDelay = 60000;
    pointer("pointerenter", trigger);
    await waitUntil(() => menu.open);
    const dialog = menu.shadowRoot.querySelector("#menu");
    const r = dialog.getBoundingClientRect();
    pointer("pointermove", dialog, "mouse", r.left + 2, r.top + 2);
    expect(menu.__hoverCloseTimer).to.equal(null);
    const t = trigger.getBoundingClientRect();
    pointer("pointermove", dialog, "mouse", t.left + 2, t.top + 2);
    expect(menu.__hoverCloseTimer).to.equal(null);
  });

  it("a click on the trigger after hover keeps the menu open", async () => {
    pointer("pointerenter", trigger);
    await waitUntil(() => menu.open);
    const dialog = menu.shadowRoot.querySelector("#menu");
    const t = trigger.getBoundingClientRect();
    menu._handleBackdropClick({
      target: dialog,
      clientX: t.left + 2,
      clientY: t.top + 2,
    });
    expect(menu.open).to.equal(true);
    expect(menu._hoverOpened).to.equal(false);
    // pinned: moving away no longer closes it
    pointer("pointermove", dialog, "mouse", 5000, 5000);
    expect(menu.__hoverCloseTimer).to.equal(null);
    expect(menu.open).to.equal(true);
  });

  it("a click outside after hover still closes it", async () => {
    menu.hoverCloseDelay = 60000;
    pointer("pointerenter", trigger);
    await waitUntil(() => menu.open);
    const dialog = menu.shadowRoot.querySelector("#menu");
    menu._handleBackdropClick({
      target: dialog,
      clientX: 5000,
      clientY: 5000,
    });
    expect(menu.open).to.equal(false);
  });

  it("a key in the menu keeps it open", async () => {
    pointer("pointerenter", trigger);
    await waitUntil(() => menu.open);
    const dialog = menu.shadowRoot.querySelector("#menu");
    dialog.dispatchEvent(
      new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }),
    );
    expect(menu._hoverOpened).to.equal(false);
    expect(menu.open).to.equal(true);
  });

  it("a click opens it the old way, which moving away does not close", async () => {
    menu.toggle(trigger);
    expect(menu.open).to.equal(true);
    expect(menu._hoverOpened).to.equal(false);
    const dialog = menu.shadowRoot.querySelector("#menu");
    pointer("pointermove", dialog, "mouse", 5000, 5000);
    expect(menu.__hoverCloseTimer).to.equal(null);
    expect(menu.open).to.equal(true);
  });
});
