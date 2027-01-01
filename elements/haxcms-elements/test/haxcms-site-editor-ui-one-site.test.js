import { fixture, expect, html } from "@open-wc/testing";
import "../lib/core/haxcms-site-editor-ui.js";

// A HAXcms that holds one site has no list of sites to go back to: the same
// item in the user menu opens its System Settings (haxtheweb/issues#2910).
describe("haxcms-site-editor-ui with one site", () => {
  const before = globalThis.appSettings;
  afterEach(() => {
    globalThis.appSettings = before;
  });
  const item = async (settings) => {
    globalThis.appSettings = settings;
    const el = await fixture(
      html`<haxcms-site-editor-ui></haxcms-site-editor-ui>`,
    );
    return {
      el,
      link: el.shadowRoot.querySelector(".mysiteslink"),
      button: el.shadowRoot.querySelector("[part=mysitesbtn]"),
    };
  };

  it("opens System Settings", async () => {
    const { el, link, button } = await item({
      singleSite: true,
      backLink: "/course/system/workbench/?admin=admin",
    });
    expect(link.getAttribute("href")).to.equal(
      "/course/system/workbench/?admin=admin",
    );
    expect(button.getAttribute("label")).to.equal(el.t.systemSettings);
    expect(button.getAttribute("icon")).to.equal("icons:settings-applications");
  });

  it("is the workbench everywhere else", async () => {
    const { el, link, button } = await item({});
    expect(link.getAttribute("href")).to.equal("../../");
    expect(button.getAttribute("label")).to.equal(el.t.siteDashboard);
    expect(button.getAttribute("icon")).to.equal("hax:workbench");
  });
});
