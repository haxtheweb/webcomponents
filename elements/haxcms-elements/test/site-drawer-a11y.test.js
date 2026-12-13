// site-drawer's toggle names itself and reports open/closed, and a closed
// drawer keeps its contents out of the tab order.
import { fixture, expect, html } from "@open-wc/testing";
import "../lib/ui-components/layout/site-drawer.js";

describe("site-drawer accessibility", () => {
  it("names the toggle and reflects the open state", async () => {
    const el = await fixture(
      html`<site-drawer><a href="/one">One</a></site-drawer>`,
    );
    const toggle = el.shadowRoot.querySelector(".toggle");
    expect(toggle.getAttribute("aria-label")).to.equal("Menu");
    expect(toggle.getAttribute("aria-expanded")).to.equal("false");
    expect(el.shadowRoot.querySelector("#drawer").inert).to.be.true;
    toggle.click();
    await el.updateComplete;
    expect(toggle.getAttribute("aria-expanded")).to.equal("true");
    expect(el.shadowRoot.querySelector("#drawer").inert).to.be.false;
  });

  it("closes on Escape and returns focus to the toggle", async () => {
    const el = await fixture(
      html`<site-drawer opened><a href="/one">One</a></site-drawer>`,
    );
    el.querySelector("a").focus();
    el.querySelector("a").dispatchEvent(
      new KeyboardEvent("keydown", {
        key: "Escape",
        bubbles: true,
        composed: true,
      }),
    );
    await el.updateComplete;
    expect(el.opened).to.be.false;
    expect(el.shadowRoot.activeElement).to.equal(
      el.shadowRoot.querySelector(".toggle"),
    );
  });

  it("passes the a11y audit open and closed", async () => {
    const el = await fixture(
      html`<site-drawer label="Site menu"><a href="/one">One</a></site-drawer>`,
    );
    await expect(el).shadowDom.to.be.accessible();
    el.opened = true;
    await el.updateComplete;
    await expect(el).shadowDom.to.be.accessible();
  });
});
