import { fixture, expect, html, waitUntil } from "@open-wc/testing";
import "../lib/ddd-card.js";

// a description taller than the card scrolls, so it must be reachable by keyboard
describe("ddd-card description scrolling", () => {
  const desc = (el) => el.shadowRoot.querySelector(".description");

  it("adds no tab stop when the description fits", async () => {
    const el = await fixture(
      html`<ddd-card title="Short"><p>One line.</p></ddd-card>`,
    );
    expect(desc(el).hasAttribute("tabindex")).to.equal(false);
    expect(desc(el).hasAttribute("role")).to.equal(false);
  });

  it("becomes a named, focusable region when it overflows", async () => {
    const el = await fixture(
      html`<ddd-card title="Onboarding" style="--ddd-card-height: 40px"
        ><p>${"Lots of words to make this scroll. ".repeat(40)}</p></ddd-card
      >`,
    );
    await waitUntil(
      () => desc(el).getAttribute("tabindex") === "0",
      "description never became focusable",
    );
    expect(desc(el).getAttribute("role")).to.equal("region");
    expect(desc(el).getAttribute("aria-label")).to.equal("Onboarding");
    await expect(el).to.be.accessible();
  });
});
