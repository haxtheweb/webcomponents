import { fixture, expect, html, aTimeout } from "@open-wc/testing";
import "../lib/core/haxcms-site-editor-ui.js";
import "@haxtheweb/simple-modal/simple-modal.js";

describe("haxcms-site-editor-ui My learning menu item", () => {
  let element;
  beforeEach(async () => {
    element = await fixture(
      html`<haxcms-site-editor-ui></haxcms-site-editor-ui>`,
    );
    await aTimeout(0);
  });

  it("sits first in the main menu: My Learning, My Settings, My Workbench", () => {
    const menu = element.shadowRoot.querySelector("#user-menu");
    const items = [...menu.querySelectorAll('[slot="main-menu"]')].map(
      (n) => n.getAttribute("part") || n.tagName.toLowerCase(),
    );
    const at = items.indexOf("mylearningbtn");
    expect(at).to.be.greaterThan(-1);
    // My Learning, My Settings (the character is in there), My Workbench
    expect(items.indexOf("mysettingsbtn")).to.equal(at + 1);
    expect(items.indexOf("mysiteslink")).to.equal(at + 2);
    expect(items.indexOf("customizecharacterbtn")).to.equal(-1);
    const btn = element.shadowRoot.querySelector("#mylearningbtn");
    expect(btn.getAttribute("label")).to.equal("My Learning");
  });

  it("opens my-learning for the whole site in a dialog", async () => {
    let detail = null;
    const grab = (e) => {
      detail = e.detail;
      e.stopImmediatePropagation();
    };
    globalThis.addEventListener("simple-modal-show", grab, { capture: true });
    try {
      element.shadowRoot.querySelector("#mylearningbtn").click();
      for (let i = 0; i < 50 && !detail; i++) {
        await aTimeout(20);
      }
    } finally {
      globalThis.removeEventListener("simple-modal-show", grab, {
        capture: true,
      });
    }
    expect(detail).to.not.equal(null);
    expect(detail.title).to.equal("My Learning");
    expect(detail.modal).to.equal(true);
    const el = detail.elements.content;
    expect(el.tagName.toLowerCase()).to.equal("my-learning");
    expect(el.getAttribute("scope")).to.equal("site");
    expect(el.hasAttribute("in-dialog")).to.equal(true);
    expect(el.recent).to.equal(true);
    expect(el.preferences).to.equal(true);
  });

  it("has a close button and closes with it or with Escape", async () => {
    const modal = globalThis.SimpleModal.requestAvailability();
    const openIt = async () => {
      await element._openMyLearning();
      for (let i = 0; i < 50 && !modal.opened; i++) {
        await aTimeout(20);
      }
      await modal.updateComplete;
    };
    await openIt();
    expect(modal.opened).to.equal(true);
    expect(modal.querySelector("my-learning")).to.not.equal(null);
    const close = modal.shadowRoot.querySelector("#close");
    expect(close).to.not.equal(null);
    close.click();
    await aTimeout(50);
    expect(modal.opened).to.equal(false);
    await openIt();
    expect(modal.opened).to.equal(true);
    // Escape inside the clear confirm only cancels the confirm
    const ml = modal.querySelector("my-learning");
    await ml.updateComplete;
    ml.shadowRoot.querySelector("#clear").click();
    await ml.updateComplete;
    ml.shadowRoot.querySelector("#confirm").dispatchEvent(
      new KeyboardEvent("keydown", {
        key: "Escape",
        bubbles: true,
        composed: true,
      }),
    );
    await aTimeout(50);
    expect(modal.opened).to.equal(true);
    expect(ml.shadowRoot.querySelector("#confirm")).to.equal(null);
    globalThis.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
    );
    await aTimeout(50);
    expect(modal.opened).to.equal(false);
  });
});
