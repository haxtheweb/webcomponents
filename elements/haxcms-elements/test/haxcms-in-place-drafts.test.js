import { fixture, expect, html } from "@open-wc/testing";
import { LitElement } from "lit";
import { HAXCMSInPlaceDrafts } from "../lib/core/utils/HAXCMSInPlaceDrafts.js";

// an element that draws an in-place image the way a theme or its header does
class InPlaceDraftsProbe extends HAXCMSInPlaceDrafts(LitElement) {
  static get properties() {
    return { ...super.properties, logo: { type: String } };
  }
  render() {
    return html`<span class="drawn"
      >${this.inPlaceDraft("site:logo", this.logo)}</span
    >`;
  }
}
globalThis.customElements.define("in-place-drafts-probe", InPlaceDraftsProbe);

const draft = (from, address, value) =>
  from.dispatchEvent(
    new CustomEvent("haxcms-in-place-draft", {
      bubbles: true,
      composed: true,
      detail: { address, value },
    }),
  );

describe("HAXCMSInPlaceDrafts", () => {
  it("draws a pick before it is saved, and the saved value once it closes", async () => {
    const el = await fixture(
      html`<in-place-drafts-probe
        logo="files/saved.png"
      ></in-place-drafts-probe>`,
    );
    const drawn = () => el.shadowRoot.querySelector(".drawn").textContent;
    expect(drawn()).to.equal("files/saved.png");
    // the pick comes up from inside the element's own shadow tree
    draft(el.shadowRoot.querySelector(".drawn"), "site:logo", "files/new.png");
    await el.updateComplete;
    expect(drawn()).to.equal("files/new.png");
    // another address leaves this one alone
    draft(el, "site:image", "files/banner.png");
    await el.updateComplete;
    expect(drawn()).to.equal("files/new.png");
    expect(el.inPlaceDraft("site:image", "x")).to.equal("files/banner.png");
    // Remove draws as empty, not as the saved value
    draft(el, "site:logo", "");
    await el.updateComplete;
    expect(drawn()).to.equal("");
    // the panel closed (null): the saved value again
    draft(el, "site:logo", null);
    await el.updateComplete;
    expect(drawn()).to.equal("files/saved.png");
  });
});
