import { fixture, expect, html, waitUntil } from "@open-wc/testing";
import "../lib/simple-toast-el.js";

// Swipe to dismiss: touch and pen drag the toast away like a phone
// notification; a mouse, the timer and the close button work as before.
const fire = (el, type, x, y, pointerType = "touch", target = el) => {
  target.dispatchEvent(
    new PointerEvent(type, {
      pointerId: 7,
      pointerType,
      isPrimary: true,
      clientX: x,
      clientY: y,
      bubbles: true,
      composed: true,
    }),
  );
};

/** a drag from (x, y) by (dx, dy) in a few steps, then let go */
const drag = (el, dx, dy, pointerType = "touch", target = el) => {
  const x = 200;
  const y = 100;
  fire(el, "pointerdown", x, y, pointerType, target);
  for (let i = 1; i <= 4; i++) {
    fire(el, "pointermove", x + (dx * i) / 4, y + (dy * i) / 4, pointerType);
  }
  fire(el, "pointerup", x + dx, y + dy, pointerType);
};

const openToast = async (attrs = {}) => {
  const el = await fixture(
    html`<simple-toast-el
      duration="10000"
      style="top: 20px; left: 20px; width: 200px;"
      ?alwaysvisible="${!!attrs.alwaysvisible}"
    ></simple-toast-el>`,
  );
  el.opened = true;
  await el.updateComplete;
  await waitUntil(() => el.classList.contains("show"), "the toast showed");
  return el;
};

describe("simple-toast-el swipe to dismiss", () => {
  it("closes when swiped sideways far enough", async () => {
    const el = await openToast();
    drag(el, 150, 0);
    await waitUntil(() => !el.opened, "the toast closed", { timeout: 1000 });
    expect(el.classList.contains("show")).to.equal(false);
    expect(el.style.getPropertyValue("translate")).to.equal("");
  });

  it("closes when swiped to the left too", async () => {
    const el = await openToast();
    drag(el, -150, 0);
    await waitUntil(() => !el.opened, "the toast closed", { timeout: 1000 });
  });

  it("follows the finger while it drags", async () => {
    const el = await openToast();
    fire(el, "pointerdown", 200, 100);
    fire(el, "pointermove", 260, 100);
    expect(el.hasAttribute("swiping")).to.equal(true);
    expect(el.style.getPropertyValue("translate")).to.equal("60px");
    // the fade out waits while it is held
    expect(el.style.getPropertyValue("animation-play-state")).to.equal(
      "paused",
    );
    fire(el, "pointerup", 260, 100);
    el.hide();
  });

  it("springs back from a short drag and stays open", async () => {
    const el = await openToast();
    fire(el, "pointerdown", 200, 100);
    fire(el, "pointermove", 215, 100);
    fire(el, "pointermove", 230, 100);
    // let go slowly enough that it is not a flick
    await new Promise((r) => requestAnimationFrame(r));
    await new Promise((r) => requestAnimationFrame(r));
    fire(el, "pointermove", 231, 100);
    fire(el, "pointerup", 231, 100);
    await waitUntil(
      () => el.style.getPropertyValue("translate") === "",
      "it came back to rest",
      { timeout: 1000 },
    );
    expect(el.opened).to.equal(true);
    expect(el.hasAttribute("swiping")).to.equal(false);
    expect(el.style.getPropertyValue("animation-play-state")).to.equal("");
    el.hide();
  });

  it("closes when swiped toward the edge it sits on, not away from it", async () => {
    const el = await openToast();
    // near the top of the screen: down springs back
    fire(el, "pointerdown", 200, 100);
    fire(el, "pointermove", 200, 120);
    fire(el, "pointermove", 200, 200);
    fire(el, "pointerup", 200, 200);
    await waitUntil(
      () => el.style.getPropertyValue("translate") === "",
      "it came back to rest",
      { timeout: 1000 },
    );
    expect(el.opened).to.equal(true);
    // up puts it away
    drag(el, 0, -120);
    await waitUntil(() => !el.opened, "the toast closed", { timeout: 1000 });
  });

  it("ignores a mouse drag", async () => {
    const el = await openToast();
    drag(el, 150, 0, "mouse");
    expect(el.hasAttribute("swiping")).to.equal(false);
    expect(el.style.getPropertyValue("translate")).to.equal("");
    expect(el.opened).to.equal(true);
    el.hide();
  });

  it("springs back when it is always visible", async () => {
    const el = await openToast({ alwaysvisible: true });
    drag(el, 150, 0);
    await waitUntil(
      () => el.style.getPropertyValue("translate") === "",
      "it came back to rest",
      { timeout: 1000 },
    );
    expect(el.opened).to.equal(true);
    el.alwaysvisible = false;
    el.hide();
  });

  it("lets a tap through to a button but not the click a drag ends on", async () => {
    const el = await openToast();
    const button = globalThis.document.createElement("button");
    button.textContent = "Undo";
    el.appendChild(button);
    let clicks = 0;
    button.addEventListener("click", () => clicks++);
    // a tap
    fire(el, "pointerdown", 200, 100, "touch", button);
    fire(el, "pointerup", 200, 100, "touch", button);
    button.click();
    expect(clicks).to.equal(1);
    // a short drag that started on the button, then the click it sends
    fire(el, "pointerdown", 200, 100, "touch", button);
    fire(el, "pointermove", 220, 100);
    fire(el, "pointerup", 220, 100);
    button.click();
    expect(clicks).to.equal(1);
    el.hide();
  });

  it("keeps dragging when the part the finger touched hands its capture to the toast", async () => {
    const el = await openToast();
    const span = globalThis.document.createElement("span");
    span.textContent = "More";
    el.appendChild(span);
    fire(el, "pointerdown", 200, 100, "touch", span);
    fire(el, "pointermove", 240, 100);
    // a finger is captured by what it touched; the toast taking the
    // capture makes that part lose it, and the event bubbles up
    span.dispatchEvent(
      new PointerEvent("lostpointercapture", {
        pointerId: 7,
        pointerType: "touch",
        bubbles: true,
        composed: true,
      }),
    );
    fire(el, "pointermove", 280, 100);
    expect(el.hasAttribute("swiping")).to.equal(true);
    expect(el.style.getPropertyValue("translate")).to.equal("80px");
    fire(el, "pointerup", 280, 100);
    await waitUntil(() => !el.opened, "the toast closed", { timeout: 1000 });
  });

  it("springs back when the toast itself loses the capture mid drag", async () => {
    const el = await openToast();
    fire(el, "pointerdown", 200, 100);
    fire(el, "pointermove", 240, 100);
    el.dispatchEvent(
      new PointerEvent("lostpointercapture", {
        pointerId: 7,
        pointerType: "touch",
        bubbles: true,
        composed: true,
      }),
    );
    expect(el.hasAttribute("swiping")).to.equal(false);
    await waitUntil(
      () => el.style.getPropertyValue("translate") === "",
      "it came back to rest",
      { timeout: 1000 },
    );
    expect(el.opened).to.equal(true);
    el.hide();
  });

  it("starts the next toast at rest", async () => {
    const el = await openToast();
    fire(el, "pointerdown", 200, 100);
    fire(el, "pointermove", 260, 100);
    el.hide();
    await el.updateComplete;
    expect(el.style.getPropertyValue("translate")).to.equal("");
    expect(el.hasAttribute("swiping")).to.equal(false);
  });
});
