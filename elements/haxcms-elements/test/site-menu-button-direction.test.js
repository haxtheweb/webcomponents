import { fixture, expect, html } from "@open-wc/testing";
import "../lib/ui-components/navigation/site-menu-button.js";

// site-menu-button's optional Previous / Next caption (direction-label)
describe("site-menu-button direction-label", () => {
  it("draws no caption unless asked", async () => {
    const el = await fixture(
      html`<site-menu-button type="next"></site-menu-button>`,
    );
    await el.updateComplete;
    expect(el.shadowRoot.querySelector(".direction")).to.equal(null);
  });

  it("captions the arrow and leads the accessible name with it", async () => {
    const el = await fixture(
      html`<site-menu-button type="next" direction-label></site-menu-button>`,
    );
    await el.updateComplete;
    el.label = "Unit 1 Assignment";
    await el.updateComplete;
    const caption = el.shadowRoot.querySelector(".direction");
    expect(caption.textContent.trim()).to.equal("Next");
    // the caption is shown, not announced twice: the name carries it
    expect(caption.getAttribute("aria-hidden")).to.equal("true");
    expect(
      el.shadowRoot.querySelector("#menulink").getAttribute("aria-label"),
    ).to.equal("Next: Unit 1 Assignment");
  });

  it("says Previous for the prev button", async () => {
    const el = await fixture(
      html`<site-menu-button type="prev" direction-label></site-menu-button>`,
    );
    await el.updateComplete;
    expect(
      el.shadowRoot.querySelector(".direction").textContent.trim(),
    ).to.equal("Previous");
  });
});
