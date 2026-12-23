// While the sign-in dialog is open, the workbench behind it is inert: a
// screen reader read all of it out before anyone had signed in
// (haxtheweb/issues#3562).
import { fixture, expect, html, waitUntil } from "@open-wc/testing";

// see app-hax.test.js: no demo session, so the backend does not reload the
// page mid-run
globalThis.appSettings = {};

const { store } = await import("../lib/v2/AppHaxStore.js");
await import("../app-hax.js");

describe("app-hax behind the sign-in dialog", () => {
  afterEach(() => {
    globalThis.dispatchEvent(
      new CustomEvent("simple-modal-hide", { detail: {} }),
    );
  });

  it("is inert while the dialog is open, and usable again after", async () => {
    store.appMode = "home";
    store.appReady = false;
    const el = await fixture(html`<app-hax base-path="/test/"></app-hax>`);
    const main = el.shadowRoot.querySelector("main");
    const bar = el.shadowRoot.querySelector(".bar-wrap");
    expect(main.inert).to.equal(false);
    el.login();
    await waitUntil(() => el.signInOpen, "the dialog opens", { timeout: 8000 });
    await el.updateComplete;
    expect(main.inert).to.equal(true);
    expect(bar.inert).to.equal(true);
    el.signInOpen = false;
    await el.updateComplete;
    expect(main.inert).to.equal(false);
    expect(bar.inert).to.equal(false);
  });
});
