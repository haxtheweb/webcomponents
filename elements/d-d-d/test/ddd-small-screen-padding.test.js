import { fixture, expect, html, waitUntil } from "@open-wc/testing";
import { setViewport } from "@web/test-runner-commands";
import "../d-d-d.js";

// a callout (a filled, accented, bordered or shadowed block with
// data-padding) keeps some padding on a phone, so its text never touches
// its box (haxtheweb/issues#3542 I7); plain blocks still drop it there
describe("DDD data-padding on small screens", () => {
  after(async () => {
    await setViewport({ width: 1280, height: 800 });
  });

  it("keeps a callout's text off its box at 390px", async () => {
    await setViewport({ width: 390, height: 800 });
    const el = await fixture(
      html`<div>
        <d-d-d></d-d-d>
        <p
          class="callout"
          data-style-guide="calloutInfo"
          data-accent="9"
          data-border-radius="md"
          data-padding="s"
          data-box-shadow="sm"
        >
          Callout text
        </p>
        <p class="small" data-accent="9" data-padding="xs">Small</p>
        <p class="plain" data-padding="s">Plain</p>
      </div>`,
    );
    const pad = (sel) =>
      parseFloat(
        globalThis.getComputedStyle(el.querySelector(sel)).paddingLeft,
      );
    await waitUntil(() => pad(".callout") > 0, "callout has no padding");
    expect(pad(".callout")).to.be.at.least(8);
    expect(pad(".small")).to.be.above(0);
    expect(pad(".small")).to.be.below(pad(".callout"));
    expect(pad(".plain")).to.equal(0);
    // wider screens keep the padding the author picked
    await setViewport({ width: 1000, height: 800 });
    await waitUntil(() => pad(".callout") > 12, "desktop padding");
    expect(pad(".plain")).to.be.above(0);
  });
});
