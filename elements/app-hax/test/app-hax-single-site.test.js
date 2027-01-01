// A HAXcms that holds one site (haxtheweb/issues#2910): the site is at the
// root, and this page is only where its System Settings are. They open by
// themselves, closing them goes back to the site, and nothing here makes
// another site.
import { fixture, expect, html, waitUntil } from "@open-wc/testing";

// see app-hax.test.js: no demo session, so the backend does not reload the
// page mid-run
globalThis.appSettings = {};

const { store } = await import("../lib/v2/AppHaxStore.js");
await import("../app-hax.js");
await import("../lib/v2/admin/haxcms-system-settings.js");
await import("@haxtheweb/simple-modal/simple-modal.js");

const hideModal = () =>
  globalThis.dispatchEvent(
    new CustomEvent("simple-modal-hide", { detail: {} }),
  );

describe("app-hax with one site", () => {
  const AppHaxClass = customElements.get("app-hax");
  const realLogin = AppHaxClass.prototype.login;
  const startUrl = globalThis.location.href;
  let el;
  let went;

  before(() => {
    AppHaxClass.prototype.login = function () {};
  });
  after(() => {
    AppHaxClass.prototype.login = realLogin;
  });

  beforeEach(async () => {
    went = 0;
    el = await fixture(
      html`<app-hax base-path="/course/" single-site="/course/"></app-hax>`,
    );
    el._goToSingleSite = () => (went += 1);
    await el.updateComplete;
  });

  afterEach(async () => {
    hideModal();
    await waitUntil(() => !document.querySelector("simple-modal").opened);
    document
      .querySelectorAll("haxcms-system-settings")
      .forEach((node) => node.remove());
    globalThis.history.replaceState(globalThis.history.state, "", startUrl);
  });

  it("has a way to the site, and no sites to list or make", async () => {
    expect(el.shadowRoot.querySelector("app-hax-use-case-filter")).to.equal(
      null,
    );
    expect(el.shadowRoot.querySelector(".not-found")).to.equal(null);
    const link = el.shadowRoot.querySelector(".single-site a");
    expect(link.getAttribute("href")).to.equal("/course/");
    expect(link.textContent.trim()).to.equal(el.t.goToSite);
    expect(el._fileDropAllowed()).to.equal(false);
    await expect(link).to.be.accessible();
  });

  it("opens System Settings by itself, and closing goes to the site", async () => {
    // signed in: what the page has waited for since it loaded
    el._allowSystemSettings = () => true;
    el._canApplyAdminRoutePath = () => true;
    await waitUntil(
      () =>
        document.querySelector("simple-modal") &&
        document.querySelector("simple-modal").opened,
      "System Settings open",
    );
    expect(went).to.equal(0);
    hideModal();
    await waitUntil(() => went === 1, "back to the site");
  });

  it("never sends people to a script address", () => {
    el.singleSite = "javascript:alert(1)";
    return el.updateComplete.then(() => {
      expect(
        el.shadowRoot.querySelector(".single-site a").getAttribute("href"),
      ).to.not.contain("javascript");
    });
  });

  it("knows its address as a page of its own", () => {
    const route = store.baseRoutes.find(
      (item) => item.path === "system/workbench",
    );
    expect(el._translateRoute(route).title).to.equal(el.t.systemSettings);
  });
});

describe("app-hax with many sites", () => {
  it("is the workbench, as before", async () => {
    const el = await fixture(html`<app-hax base-path="/"></app-hax>`);
    expect(el.shadowRoot.querySelector("app-hax-use-case-filter")).to.exist;
    expect(el.shadowRoot.querySelector(".single-site")).to.equal(null);
  });
});
