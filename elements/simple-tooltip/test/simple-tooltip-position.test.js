import { expect, waitUntil } from "@open-wc/testing";
import "../simple-tooltip.js";

// A tooltip in a shadow tree that is slotted into a dialog has no usable
// offsetParent (the dialog sits in another element's shadow root). It still
// has to land beside its target, not on top of it.
class TtSheetProbe extends HTMLElement {
  constructor() {
    super();
    // eslint-disable-next-line haxtheweb-html/unsanitized-html-sink -- static test markup
    this.attachShadow({ mode: "open" }).innerHTML =
      '<dialog style="margin:120px auto auto 80px;padding:24px"><slot></slot></dialog>';
  }
}
class TtPlayerProbe extends HTMLElement {
  constructor() {
    super();
    // eslint-disable-next-line haxtheweb-html/unsanitized-html-sink -- static test markup
    this.attachShadow({ mode: "open" }).innerHTML =
      '<div style="padding:16px"><button id="gear" style="width:40px;height:40px">S</button><simple-tooltip for="gear" position="bottom" offset="14">Settings</simple-tooltip></div>';
  }
}
if (!customElements.get("tt-sheet-probe")) {
  customElements.define("tt-sheet-probe", TtSheetProbe);
}
if (!customElements.get("tt-player-probe")) {
  customElements.define("tt-player-probe", TtPlayerProbe);
}

describe("simple-tooltip placement", () => {
  it("sits below its target inside a slotted dialog", async () => {
    const sheet = globalThis.document.createElement("tt-sheet-probe");
    const player = globalThis.document.createElement("tt-player-probe");
    sheet.appendChild(player);
    globalThis.document.body.appendChild(sheet);
    sheet.shadowRoot.querySelector("dialog").showModal();
    const tip = player.shadowRoot.querySelector("simple-tooltip");
    const gear = player.shadowRoot.querySelector("#gear");
    await waitUntil(
      () => tip.shadowRoot && tip.shadowRoot.querySelector("#tooltip"),
    );
    tip.show();
    await waitUntil(() => tip.getClientRects().length > 0);
    tip.updatePosition();
    const g = gear.getBoundingClientRect();
    const t = tip.getBoundingClientRect();
    expect(Math.abs(t.top - (g.bottom + 14))).to.be.below(2);
    expect(Math.abs(t.left + t.width / 2 - (g.left + g.width / 2))).to.be.below(
      2,
    );
    sheet.remove();
  });

  // a bar that slides in moves the button under a resting pointer
  // (haxtheweb/issues#3559 S42)
  it("follows a target that moves and goes with one that is hidden", async () => {
    const bar = globalThis.document.createElement("div");
    bar.style.cssText = "position:fixed;top:40px;left:40px";
    const player = globalThis.document.createElement("tt-player-probe");
    bar.appendChild(player);
    globalThis.document.body.appendChild(bar);
    const tip = player.shadowRoot.querySelector("simple-tooltip");
    const gear = player.shadowRoot.querySelector("#gear");
    await waitUntil(
      () => tip.shadowRoot && tip.shadowRoot.querySelector("#tooltip"),
    );
    const centered = () => {
      const g = gear.getBoundingClientRect();
      const t = tip.getBoundingClientRect();
      return Math.abs(t.left + t.width / 2 - (g.left + g.width / 2)) < 2;
    };
    bar.style.transform = "translateX(300px)";
    tip.show();
    await waitUntil(centered, "not centered while the bar is away");
    bar.style.transform = "";
    await waitUntil(centered, "left behind when the bar settled");
    gear.style.display = "none";
    await waitUntil(() => !tip._showing, "stayed after its target went");
    bar.remove();
  });

  // a tooltip left open (focus resting on a button) must not work on every
  // frame for as long as it stays open (haxtheweb/issues#3261)
  it("stops checking every frame once its target is still, and still follows it", async () => {
    const bar = globalThis.document.createElement("div");
    bar.style.cssText = "position:fixed;top:40px;left:40px";
    const player = globalThis.document.createElement("tt-player-probe");
    bar.appendChild(player);
    globalThis.document.body.appendChild(bar);
    const tip = player.shadowRoot.querySelector("simple-tooltip");
    const gear = player.shadowRoot.querySelector("#gear");
    await waitUntil(
      () => tip.shadowRoot && tip.shadowRoot.querySelector("#tooltip"),
    );
    const centered = () => {
      const g = gear.getBoundingClientRect();
      const t = tip.getBoundingClientRect();
      return Math.abs(t.left + t.width / 2 - (g.left + g.width / 2)) < 2;
    };
    const original = globalThis.requestAnimationFrame;
    let frames = 0;
    globalThis.requestAnimationFrame = function (step) {
      frames++;
      return original.call(globalThis, step);
    };
    const nextFrame = () => new Promise((resolve) => original(resolve));
    try {
      tip.show();
      let seen = -1;
      let quiet = 0;
      await waitUntil(
        async () => {
          await nextFrame();
          quiet = frames === seen ? quiet + 1 : 0;
          seen = frames;
          return quiet > 10;
        },
        "kept asking for frames while nothing moved",
        { timeout: 6000 },
      );
      expect(tip._showing).to.equal(true);
      bar.style.transform = "translateX(300px)";
      await waitUntil(centered, "left behind after resting");
    } finally {
      globalThis.requestAnimationFrame = original;
      bar.remove();
    }
  });
});
