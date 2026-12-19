import { expect } from "@open-wc/testing";
import "../lib/v2/admin/haxcms-system-settings.js";

describe("haxcms-system-settings performance (page cache)", () => {
  let el;
  let calls;

  beforeEach(() => {
    el = document.createElement("haxcms-system-settings");
    calls = [];
    // stand-in for the backend: records each call and answers like the server
    el._supportsCall = () => true;
    el._callAppEndpointWithData = async (keys, data) => {
      calls.push({ key: keys[0], data });
      if (keys[0] === "savePerformanceSettings") {
        return {
          status: 200,
          data: {
            pageCache: {
              ...data.performanceSettings.pageCache,
              active: data.performanceSettings.pageCache.enabled,
              activeStorage: "memory",
              environmentOff: false,
            },
          },
        };
      }
      return { status: 200, data: data.localizationSettings };
    };
  });

  it("sits in Configuration after localization, on by default with automatic storage", () => {
    const panel = el._getPanelByKey("configuration");
    expect(panel.sections.map((s) => s.key)).to.deep.equal([
      "localization",
      "performance",
    ]);
    const [enabled, storage] = panel.sections[1].fields;
    expect(enabled.property).to.equal("pageCacheEnabled");
    expect(enabled.inputMethod).to.equal("boolean");
    expect(enabled.default).to.equal(true);
    expect(storage.property).to.equal("pageCacheStorage");
    expect(storage.inputMethod).to.equal("select");
    expect(Object.keys(storage.options)).to.deep.equal([
      "auto",
      "memory",
      "disk",
    ]);
    expect(storage.default).to.equal("auto");
  });

  it("reads the server record into panel values and keeps localization", () => {
    el._applyLocalizationSettingsRecord({ defaultLanguage: "fr-FR" });
    el._applyPerformanceSettingsRecord({
      pageCache: { enabled: false, storage: "disk", active: false },
    });
    expect(el._getPanelValue("configuration")).to.include({
      defaultLanguage: "fr-FR",
      pageCacheEnabled: false,
      pageCacheStorage: "disk",
    });
  });

  it("says so when the server environment keeps the cache off", () => {
    el._applyPerformanceSettingsRecord({
      pageCache: { enabled: true, storage: "auto", environmentOff: true },
    });
    expect(el.statusMessage).to.equal(el.t.pageCacheEnvironmentOff);
  });

  it("saves both blocks: the language and the page cache", async () => {
    const values = el._buildSavePayload("configuration", {
      defaultLanguage: "es-ES",
      pageCacheEnabled: false,
      pageCacheStorage: "memory",
    });
    const saved = await el._saveConfigurationData(values);
    expect(saved).to.equal(true);
    expect(calls.map((c) => c.key)).to.deep.equal([
      "saveLocalizationSettings",
      "savePerformanceSettings",
    ]);
    expect(calls[1].data).to.deep.equal({
      performanceSettings: { pageCache: { enabled: false, storage: "memory" } },
    });
  });

  it("never sends a storage value the server would refuse", () => {
    expect(
      el._buildPerformanceSavePayload({
        pageCacheEnabled: true,
        pageCacheStorage: "redis",
      }),
    ).to.deep.equal({ pageCache: { enabled: true, storage: "auto" } });
  });
});
