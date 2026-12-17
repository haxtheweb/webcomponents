import { expect } from "@open-wc/testing";
import { HAXCMSInPlace } from "../lib/core/micros/haxcms-in-place.js";

// Where an open in-place editor sits against its value. Page tags sit under
// the page title, beside the menu: their editor opens under them, running
// toward the content, so it covers neither (haxtheweb/issues#3542 D5)
describe("haxcms-in-place panel placement", () => {
  const place = (input, box) => {
    const panel = document.createElement("div");
    panel.matches = () => true;
    panel.getBoundingClientRect = () => ({ width: 300, height: 120 });
    const host = document.createElement("div");
    document.body.appendChild(host);
    Object.defineProperty(host, "shadowRoot", {
      value: { querySelector: () => panel },
    });
    Object.defineProperty(host, "_field", { value: { input } });
    host._kind = "field";
    host.below = false;
    host.getBoundingClientRect = () => box;
    HAXCMSInPlace.prototype._placePanel.call(host);
    host.remove();
    return {
      left: parseInt(panel.style.left, 10),
      top: parseInt(panel.style.top, 10),
    };
  };
  // a value well down the page and in from the left edge
  const box = { left: 200, right: 360, top: 300, bottom: 320 };

  it("opens the tags editor under the tags, from their start", () => {
    const at = place("tags", box);
    expect(at.top).to.equal(box.bottom + 8);
    expect(at.left).to.equal(box.left);
  });

  it("opens other fields above the value, at its end", () => {
    const at = place("textfield", box);
    expect(at.top).to.equal(box.top - 120 - 8);
    expect(at.left).to.equal(box.right - 300);
  });

  it("puts the tags editor above when there is no room under them", () => {
    const low = {
      left: 200,
      right: 260,
      top: globalThis.innerHeight - 40,
      bottom: globalThis.innerHeight - 20,
    };
    const at = place("tags", low);
    expect(at.top).to.equal(low.top - 120 - 8);
  });
});
