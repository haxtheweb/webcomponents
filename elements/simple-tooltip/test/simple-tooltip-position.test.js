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
});
