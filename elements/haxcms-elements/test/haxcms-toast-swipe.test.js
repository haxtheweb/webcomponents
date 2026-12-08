// Swipe to dismiss on the HAXcms toast: on touch it closes like the close
// button, the timer holds while a finger is on it and runs on after a
// short drag; mouse and keyboard keep hover pause, the close button and Esc.
import { fixture, expect, html, waitUntil } from "@open-wc/testing";
import "../lib/core/haxcms-toast.js";

const fire = (el, type, x, y, pointerType = "touch") => {
  el.dispatchEvent(
    new PointerEvent(type, {
      pointerId: 9,
      pointerType,
      isPrimary: true,
      clientX: x,
      clientY: y,
      bubbles: true,
      composed: true,
    }),
  );
};

describe("haxcms-toast swipe to dismiss", () => {
  let element;

  beforeEach(async () => {
    element = await fixture(html`<haxcms-toast></haxcms-toast>`);
    element.showSimpleToast({ detail: { text: "Saved", duration: 10000 } });
    await element.updateComplete;
    await waitUntil(() => element.opened, "the toast opened");
  });

  afterEach(() => {
    element.alwaysvisible = false;
    element.hide();
  });

  it("closes when swiped sideways, the way the close button does", async () => {
    let closedBy = "";
    globalThis.addEventListener(
      "swipe-test-callback",
      () => {
        closedBy = "callback";
      },
      { once: true },
    );
    element.eventCallback = "swipe-test-callback";
    fire(element, "pointerdown", 300, 100);
    fire(element, "pointermove", 340, 100);
    fire(element, "pointermove", 420, 100);
    fire(element, "pointermove", 500, 100);
    fire(element, "pointerup", 500, 100);
    await waitUntil(() => !element.opened, "the toast closed", {
      timeout: 1000,
    });
    expect(closedBy).to.equal("callback");
    expect(element.style.getPropertyValue("translate")).to.equal("");
  });

  it("holds the timer while a finger drags it and runs on after a short drag", async () => {
    fire(element, "pointerdown", 300, 100);
    fire(element, "pointermove", 320, 100);
    expect(element.paused).to.equal(true);
    await new Promise((r) => requestAnimationFrame(r));
    await new Promise((r) => requestAnimationFrame(r));
    fire(element, "pointermove", 321, 100);
    fire(element, "pointerup", 321, 100);
    await waitUntil(() => !element.paused, "the timer ran on", {
      timeout: 1000,
    });
    expect(element.opened).to.equal(true);
    expect(element.style.getPropertyValue("translate")).to.equal("");
  });

  it("closes when swiped up, toward the top bar it drops from", async () => {
    fire(element, "pointerdown", 300, 120);
    fire(element, "pointermove", 300, 100);
    fire(element, "pointermove", 300, 40);
    fire(element, "pointermove", 300, -20);
    fire(element, "pointerup", 300, -20);
    await waitUntil(() => !element.opened, "the toast closed", {
      timeout: 1000,
    });
  });

  it("keeps the close button working", async () => {
    element.shadowRoot.querySelector(".close").click();
    await element.updateComplete;
    expect(element.opened).to.equal(false);
  });

  it("does not drag with a mouse", async () => {
    fire(element, "pointerdown", 300, 100, "mouse");
    fire(element, "pointermove", 500, 100, "mouse");
    fire(element, "pointerup", 500, 100, "mouse");
    expect(element.hasAttribute("swiping")).to.equal(false);
    expect(element.opened).to.equal(true);
  });

  it("springs back when it is always visible", async () => {
    element.alwaysvisible = true;
    fire(element, "pointerdown", 300, 100);
    fire(element, "pointermove", 500, 100);
    fire(element, "pointerup", 500, 100);
    await waitUntil(
      () => element.style.getPropertyValue("translate") === "",
      "it came back to rest",
      { timeout: 1000 },
    );
    expect(element.opened).to.equal(true);
  });
});
