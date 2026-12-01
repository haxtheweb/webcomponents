import { fixture, expect, html } from "@open-wc/testing";
import "../lib/map-menu-item.js";

// With no theme colors set, the active row used to be the inherited (often
// dark) text on a solid black fill. It is now a tint of its own text color.
describe("map-menu-item active row default", () => {
  it("does not draw a black fill behind inherited text", async () => {
    const wrap = await fixture(
      html`<div style="color:#262626;background:#ffffff">
        <map-menu-item itemtitle="Active" url="/a" active></map-menu-item>
      </div>`,
    );
    const el = wrap.querySelector("map-menu-item");
    await el.updateComplete;
    const button = el.shadowRoot.querySelector("button");
    const bg = getComputedStyle(button).backgroundColor;
    expect(bg).to.not.equal("rgb(0, 0, 0)");
    // a translucent tint, so the text keeps its contrast with the page
    const alpha =
      bg.match(/\/\s*([\d.]+)\)$/) || bg.match(/rgba\([^)]*,\s*([\d.]+)\)$/);
    expect(alpha === null).to.equal(false);
    expect(Number(alpha[1])).to.be.below(0.5);
  });

  it("keeps a theme's own active colors", async () => {
    const wrap = await fixture(
      html`<div
        style="--map-menu-item-a-active-background-color:rgb(0, 0, 0);--map-menu-item-a-active-color:rgb(255, 255, 255)"
      >
        <map-menu-item itemtitle="Active" url="/a" active></map-menu-item>
      </div>`,
    );
    const el = wrap.querySelector("map-menu-item");
    await el.updateComplete;
    const button = el.shadowRoot.querySelector("button");
    expect(getComputedStyle(button).backgroundColor).to.equal("rgb(0, 0, 0)");
    expect(getComputedStyle(button).color).to.equal("rgb(255, 255, 255)");
  });
});
