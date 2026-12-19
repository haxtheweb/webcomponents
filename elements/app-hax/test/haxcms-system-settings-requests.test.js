import { expect, fixture, html, waitUntil } from "@open-wc/testing";
import "../lib/v2/admin/haxcms-system-settings.js";

// haxtheweb/issues#3542 H2: opening System Settings asks for each panel's
// data once, the way app-hax opens it (panel set from the route, then the
// dialog put in the modal)
describe("haxcms-system-settings requests on open", () => {
  let counts;
  let saved;
  beforeEach(() => {
    counts = {};
    saved = globalThis.AppHaxAPI;
    const api = {
      async makeCall(key) {
        counts[key] = (counts[key] || 0) + 1;
        if (key === "listSystemPlugins") {
          return { status: 200, data: [] };
        }
        if (key === "getMediaSettings") {
          return {
            status: 200,
            data: { jpegQuality: 80, maxUploadSizeMb: 10, acceptedFormats: [] },
          };
        }
        return { status: 200, data: {} };
      },
    };
    globalThis.AppHaxAPI = { instance: api };
  });
  afterEach(() => {
    globalThis.AppHaxAPI = saved;
  });

  async function open(panel) {
    const el = document.createElement("haxcms-system-settings");
    el._backendApi = () => globalThis.AppHaxAPI.instance;
    el._supportsCall = () => true;
    el.setActivePanelFromRoute(panel);
    const first = await fixture(html`<div></div>`);
    first.appendChild(el);
    await el.updateComplete;
    // the modal takes the dialog into its own body
    const second = await fixture(html`<div></div>`);
    second.appendChild(el);
    await el.updateComplete;
    return el;
  }

  it("asks for media settings once", async () => {
    const el = await open("media");
    await waitUntil(() => counts.getMediaSettings >= 1);
    await el.updateComplete;
    expect(counts.getMediaSettings).to.equal(1);
  });

  it("asks for the plugin registry once", async () => {
    const el = await open("plugins");
    await waitUntil(() => counts.listSystemPlugins >= 1);
    await el.updateComplete;
    expect(counts.listSystemPlugins).to.equal(1);
  });
});

describe("haxcms-system-settings Media Save (haxtheweb/issues#3542 H2)", () => {
  it("is off with no changes", async () => {
    const saved = globalThis.AppHaxAPI;
    globalThis.AppHaxAPI = {
      instance: {
        async makeCall(key) {
          if (key === "getMediaSettings") {
            return {
              status: 200,
              data: {
                jpegQuality: 80,
                maxUploadSizeMb: 10,
                acceptedFormats: ["png", "jpg"],
              },
            };
          }
          return { status: 200, data: {} };
        },
      },
    };
    try {
      const el = document.createElement("haxcms-system-settings");
      el._backendApi = () => globalThis.AppHaxAPI.instance;
      el._supportsCall = () => true;
      el.setActivePanelFromRoute("media");
      const host = await fixture(html`<div style="width: 1100px"></div>`);
      host.appendChild(el);
      await waitUntil(() => el.__mediaLoaded, "media loaded");
      await el.updateComplete;
      const save = [...el.shadowRoot.querySelectorAll(".ftr button")].pop();
      await waitUntil(() => save && save.disabled, "Save is off");
      expect(
        el.shadowRoot.querySelector(".ftr .st").textContent.trim(),
      ).to.equal("No unsaved changes");
      expect(el._panelChanges("media")).to.deep.equal([]);
    } finally {
      globalThis.AppHaxAPI = saved;
    }
  });
});
