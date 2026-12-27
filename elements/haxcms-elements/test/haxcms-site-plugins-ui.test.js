import { fixture, expect, html, waitUntil } from "@open-wc/testing";
import { store } from "../lib/core/haxcms-site-store.js";
import { drawnRegions } from "../lib/core/utils/site-regions.js";
import { sitePluginsApi } from "../lib/core/utils/haxcms-site-plugins-api.js";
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

  it("opens on the plugin a screen sent someone here for", async () => {
    sitePluginsApi().showNext({ plugin: "any-id", configure: true });
    const el = await fixture(
      html`<haxcms-site-plugins-ui></haxcms-site-plugins-ui>`,
    );
    expect(el.__show).to.deep.equal({ plugin: "any-id", configure: true });
    const again = await fixture(
      html`<haxcms-site-plugins-ui></haxcms-site-plugins-ui>`,
    );
    expect(again.__show).to.equal(null);
  });

  it("asks this site's own route for the results plugins add", async () => {
    const api = sitePluginsApi();
    const real = api._send;
    const context = globalThis.HAXCMSContext;
    globalThis.HAXCMSContext = "nodejs";
    const calls = [];
    api._send = async (...args) => {
      calls.push(args);
      return { status: 200, data: {} };
    };
    const body = { provides: ["audit.x"], url: "https://example.edu/" };
    try {
      await api.insightsCheck(body);
    } finally {
      api._send = real;
      globalThis.HAXCMSContext = context;
    }
    // lists on the page may still be reading the registry
    expect(calls.filter(([route]) => route !== "")).to.deep.equal([
      ["insights.check", "POST", { body }],
    ]);
  });

  describe("plugin screens", () => {
    const api = sitePluginsApi();
    const real = api._send;
    const context = globalThis.HAXCMSContext;
    let calls;
    let answers;
    beforeEach(() => {
      globalThis.HAXCMSContext = "nodejs";
      calls = [];
      answers = {};
      api._send = async (...args) => {
        calls.push(args);
        return { status: 200, data: answers[args[0]] || {} };
      };
      api.__ops = {};
    });
    afterEach(() => {
      api._send = real;
      api.__ops = {};
      globalThis.HAXCMSContext = context;
    });

    it("lists only site menu entries that open a screen, one per plugin", async () => {
      const entry = {
        plugin: "builder",
        surface: "site",
        placement: "siteMenu",
        icon: "icons:build",
        label: "Builder",
        action: { kind: "screen" },
      };
      answers.contributions = {
        contributions: [
          entry,
          { ...entry, label: "Again" },
          { ...entry, plugin: "tour", action: { kind: "tour" } },
          { ...entry, plugin: "slot", placement: "slot" },
          { ...entry, plugin: "../x" },
          { ...entry, plugin: "blank", label: " " },
        ],
      };
      expect(await api.menuScreens()).to.deep.equal([
        { plugin: "builder", label: "Builder", icon: "icons:build" },
      ]);
      answers.contributions = null;
      expect(await api.menuScreens()).to.deep.equal([]);
    });

    it("fills an address from params and keeps a write's query", async () => {
      answers["builder/openapi.json"] = {
        paths: {
          "/x/api/v1/plugins/builder/views/{id}": {
            put: { operationId: "builderSave" },
          },
        },
      };
      await api.callPluginOperation("builder", "builderSave", {
        params: { id: "a/b" },
        query: { dry: 1 },
        body: { title: "x" },
      });
      expect(calls.at(-1)).to.deep.equal([
        "builder/views/a%2Fb",
        "PUT",
        { query: { dry: 1 }, body: { title: "x" }, raw: false },
      ]);
    });
  });
});
