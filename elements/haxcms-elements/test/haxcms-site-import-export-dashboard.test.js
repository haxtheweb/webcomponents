import { fixture, expect, html } from "@open-wc/testing";
import "../lib/core/haxcms-site-import-export-dashboard.js";

// WCAG 2.5.3 (label in name): each action card is named by the text it
// shows (title, description, turned-off note), not by an aria-label of the
// title alone that hid the rest of the card
describe("haxcms-site-import-export-dashboard action cards", () => {
  it("are named by their visible text", async () => {
    const el = await fixture(
      html`<haxcms-site-import-export-dashboard></haxcms-site-import-export-dashboard>`,
    );
    await el.updateComplete;
    const buttons = [...el.shadowRoot.querySelectorAll("button.action-button")];
    expect(buttons.length).to.be.greaterThan(0);
    for (const button of buttons) {
      expect(button.hasAttribute("aria-label")).to.equal(false);
      expect(button.querySelector(".action-title").textContent.trim()).to.not.be
        .empty;
    }
    await expect(el).shadowDom.to.be.accessible();
  });
});
