import { fixture, expect, html, aTimeout } from "@open-wc/testing";
import "../lib/core/haxcms-site-editor-ui.js";
import { store } from "../lib/core/haxcms-site-store.js";
import "@haxtheweb/simple-modal/simple-modal.js";

describe("haxcms-site-editor-ui user menu: Site Settings to My Settings", () => {
  let element;
  beforeEach(async () => {
    element = await fixture(
      html`<haxcms-site-editor-ui></haxcms-site-editor-ui>`,
    );
    await aTimeout(0);
  });

  const mainMenu = () =>
    [
      ...element.shadowRoot
        .querySelector("#user-menu")
        .querySelectorAll('[slot="main-menu"]'),
    ].map((n) => n.getAttribute("part") || n.tagName.toLowerCase());

  it("runs system to person: My Workbench, My Learning, My Settings", () => {
    const items = mainMenu();
    const at = items.indexOf("mysiteslink");
    expect(at).to.be.greaterThan(-1);
    // the workbench this site lives in, then what is yours
    expect(items.indexOf("mylearningbtn")).to.equal(at + 1);
    expect(items.indexOf("mysettingsbtn")).to.equal(at + 2);
    expect(items.indexOf("customizecharacterbtn")).to.equal(-1);
    const btn = element.shadowRoot.querySelector("#mylearningbtn");
    expect(btn.getAttribute("label")).to.equal("My Learning");
    expect(
      element.shadowRoot.querySelector("#mysettingsbtn").getAttribute("icon"),
    ).to.equal("hax:user-settings");
  });

  it("offers Site Settings first only to those who can manage the site", async () => {
    const was = { jwt: store.jwt, appSettings: store.appSettings };
    try {
      store.appSettings = {};
      store.jwt = null;
      element.requestUpdate();
      await element.updateComplete;
      expect(mainMenu()).to.not.include("sitesettingsbtn");
      store.jwt = "test-token";
      element.requestUpdate();
      await element.updateComplete;
      const items = mainMenu();
      expect(items[0]).to.equal("sitesettingsbtn");
      expect(items.indexOf("mysiteslink")).to.be.greaterThan(0);
      const btn = element.shadowRoot.querySelector("#sitesettingsbtn");
      expect(btn.getAttribute("label")).to.equal("Site Settings");
      expect(btn.getAttribute("icon")).to.equal("hax:site-settings");
      // not while editing: the house is off then too
      element.editMode = true;
      await element.updateComplete;
      expect(mainMenu()).to.not.include("sitesettingsbtn");
      element.editMode = false;
      await element.updateComplete;
    } finally {
      store.jwt = was.jwt;
      store.appSettings = was.appSettings;
    }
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
