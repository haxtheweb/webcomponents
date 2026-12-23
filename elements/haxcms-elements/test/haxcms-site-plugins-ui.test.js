import { fixture, expect, html, waitUntil } from "@open-wc/testing";
import { store } from "../lib/core/haxcms-site-store.js";
import { drawnRegions } from "../lib/core/utils/site-regions.js";
import "../lib/core/ui/haxcms-site-plugins-ui.js";

// Site Settings › Plugins: a plugin can place a region, so the page behind
// follows a save, and the theme's regions decide what is warned about.
describe("haxcms-site-plugins-ui", () => {
  let load;
  beforeEach(() => {
    load = store.loadRegionRecords;
  });
  afterEach(() => {
    store.loadRegionRecords = load;
  });

  it("reads the site's regions again after a plugin changes, while open", async () => {
    const calls = [];
    store.loadRegionRecords = (force) => {
      calls.push(force);
      return Promise.resolve([]);
    };
    const el = await fixture(
      html`<haxcms-site-plugins-ui></haxcms-site-plugins-ui>`,
    );
    calls.length = 0;
    globalThis.dispatchEvent(new CustomEvent("haxcms-plugins-changed"));
    expect(calls).to.deep.equal([true]);
    el.remove();
    globalThis.dispatchEvent(new CustomEvent("haxcms-plugins-changed"));
    expect(calls).to.deep.equal([true]);
  });

  it("hands the list the regions the theme draws", async () => {
    // a stand-in for the theme, regions inside its shadow root
    const theme = document.createElement("div");
    const region = document.createElement("site-region");
    region.setAttribute("name", "footerSecondary");
    theme.attachShadow({ mode: "open" }).appendChild(region);
    document.body.appendChild(theme);
    const el = await fixture(
      html`<haxcms-site-plugins-ui></haxcms-site-plugins-ui>`,
    );
    await waitUntil(() => el.shadowRoot.querySelector("haxcms-system-extend"));
    const list = el.shadowRoot.querySelector("haxcms-system-extend");
    expect([...list.drawnRegions]).to.deep.equal(["footerSecondary"]);
    expect([...drawnRegions(theme)]).to.deep.equal([]);
    theme.remove();
  });
});
