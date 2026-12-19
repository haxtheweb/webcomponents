import { fixture, expect, html } from "@open-wc/testing";
import { setViewport } from "@web/test-runner-commands";
import "@haxtheweb/d-d-d/d-d-d.js";
import {
  captureViewport,
  realProperties,
} from "../lib/core/ui/haxcms-goggles-screenshot.js";

// the goggles' Flag screenshot copies only real style properties into its
// clone, not DDD's thousand custom properties: the same picture for much
// less work on the page's only thread (haxtheweb/issues#3542 D18)
describe("haxcms-goggles screenshot", function () {
  this.timeout(30000);

  it("copies real properties, never custom ones", async () => {
    await fixture(html`<d-d-d></d-d-d>`);
    const computed = globalThis.getComputedStyle(
      globalThis.document.documentElement,
    );
    const props = realProperties(computed);
    expect(props.length).to.be.above(100);
    expect(props.some((p) => p.startsWith("--"))).to.equal(false);
    expect(props).to.include("color");
    expect(props).to.include("background-color");
    // the page does have custom properties: they are what is left out
    expect(computed.length).to.be.above(props.length);
  });

  it("leaves out properties that draw nothing in a still picture (haxtheweb/issues#3546 D18)", async () => {
    const computed = globalThis.getComputedStyle(
      globalThis.document.documentElement,
    );
    const props = realProperties(computed);
    [
      "transition-duration",
      "animation-name",
      "cursor",
      "pointer-events",
    ].forEach((name) => expect(props).to.not.include(name));
    ["display", "font-family", "border-top-color", "transform"].forEach(
      (name) => expect(props).to.include(name),
    );
  });

  it("still draws the screen, colours and all", async () => {
    await setViewport({ width: 800, height: 600 });
    await fixture(
      html`<div
        style="position: fixed; inset: 0; background-color: rgb(0, 128, 0);"
      >
        <p style="color: rgb(255, 255, 255);">Flagged</p>
      </div>`,
    );
    const canvas = await captureViewport({ exclude: [] });
    expect(canvas.width).to.equal(800);
    expect(canvas.height).to.equal(600);
    const [r, g, b] = canvas.getContext("2d").getImageData(400, 500, 1, 1).data;
    expect([r, g, b]).to.deep.equal([0, 128, 0]);
  });

  it("draws a long clone that hands the page back, and leaves no frame behind (haxtheweb/issues#3546 D18)", async () => {
    await setViewport({ width: 800, height: 600 });
    // enough on screen that the clone yields many times: each yield lets
    // the page run, which used to swap out the library's own style sandbox
    const cells = Array.from({ length: 1500 }, (_, i) => i);
    await fixture(
      html`<div
        style="position: fixed; inset: 0; background-color: rgb(0, 0, 128); display: flex; flex-wrap: wrap; align-content: flex-start;"
      >
        ${cells.map(
          (i) =>
            html`<span style="width: 16px; height: 16px; font-size: 8px;"
              >${i}</span
            >`,
        )}
      </div>`,
    );
    const frames = globalThis.document.querySelectorAll("iframe").length;
    const canvas = await captureViewport({ exclude: [] });
    expect(globalThis.document.querySelectorAll("iframe").length).to.equal(
      frames,
    );
    const [r, g, b] = canvas.getContext("2d").getImageData(790, 590, 1, 1).data;
    expect([r, g, b]).to.deep.equal([0, 0, 128]);
  });
});
