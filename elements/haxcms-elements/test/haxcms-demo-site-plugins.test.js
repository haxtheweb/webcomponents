import { expect } from "@open-wc/testing";
import { sitePluginsApi } from "../lib/core/utils/haxcms-site-plugins-api.js";
import { demoSitePlugins } from "../lib/core/utils/haxcms-demo-site-plugins.js";

// Site Settings › Plugins in the haxcms-elements demo: the real shipped list
// (demo/dist/dev/site-api/plugins.json) with page-lived states
describe("haxcms demo site plugins", () => {
  let savedContext;
  let savedSettings;
  before(() => {
    savedContext = globalThis.HAXCMSContext;
    savedSettings = globalThis.appSettings;
    globalThis.HAXCMSContext = "demo";
    globalThis.appSettings = {
      demoSiteApiBasePath: new URL("../demo/dist/dev/site-api", import.meta.url)
        .href,
    };
    delete globalThis.__HAXCMSDemoSitePlugins;
  });
  after(() => {
    globalThis.HAXCMSContext = savedContext;
    globalThis.appSettings = savedSettings;
    delete globalThis.__HAXCMSDemoSitePlugins;
  });

  const list = async () =>
    (await sitePluginsApi().makeCall("listSystemPlugins")).data;
  const byId = async (id) => (await list()).find((p) => p.id === id);

  it("lists the shipped plugins a site would see, no importers or helpers", async () => {
    const plugins = await list();
    const ids = plugins.map((p) => p.id);
    expect(ids).to.include.members([
      "youtube",
      "glossary",
      "feeds",
      "google-analytics",
      "log",
      "remix-button",
    ]);
    expect(ids.some((id) => id.startsWith("importer-"))).to.equal(false);
    expect(ids).to.not.include("import-source");
  });

  it("shows each demo case", async () => {
    expect((await byId("log")).scope).to.equal("system");
    expect((await byId("glossary")).status).to.equal("active");
    const ga = await byId("google-analytics");
    expect(ga.status).to.equal("inactive");
    expect(ga.unmet.map((u) => u.key)).to.include("settings.measurementId");
    const nasa = await byId("nasa");
    expect(nasa.unmet.map((u) => u.key)).to.include("dependency.media-proxy");
  });

  it("says which settings a site saves", async () => {
    expect((await byId("feeds")).settingsEditable).to.equal(true);
    expect((await byId("log")).settingsEditable).to.equal(false);
  });

  it("turns plugins on and off with the site rules", async () => {
    const api = sitePluginsApi();
    const on = await api.makeCall("enableSystemPlugin", { plugin: "vimeo" });
    expect(on.status).to.equal(200);
    expect(on.data.scope).to.equal("site");
    const blocked = await api.makeCall("enableSystemPlugin", {
      plugin: "nasa",
    });
    expect(blocked.status).to.equal(409);
    expect(blocked.data.dependencies).to.deep.equal(["media-proxy"]);
    const locked = await api.makeCall("disableSystemPlugin", { plugin: "log" });
    expect(locked.status).to.equal(409);
    const off = await api.makeCall("disableSystemPlugin", { plugin: "vimeo" });
    expect(off.data.enabled).to.equal(false);
  });

  it("saves settings and clears what was waiting", async () => {
    const api = sitePluginsApi();
    const form = await api.makeCall("getSystemPluginSettings", {
      plugin: "google-analytics",
    });
    expect(form.data.fields[0].property).to.equal("measurementId");
    const saved = await api.makeCall("saveSystemPluginSettings", {
      plugin: "google-analytics",
      values: { measurementId: "G-DEMO12345" },
    });
    expect(saved.data.status).to.equal("active");
    expect(demoSitePlugins()).to.equal(demoSitePlugins());
  });

  it("answers the Audits cards for each state a plugin can be in", async () => {
    const api = sitePluginsApi();
    const url = "https://example.edu/";
    const ask = async (body) =>
      (await api.insightsCheck({ url, ...body })).data;
    const provides = ["audit.pagespeed", "audit.ora"];
    const states = async () =>
      Object.fromEntries(
        (await ask({ provides })).providers.map((p) => [
          p.provides[0],
          p.state,
        ]),
      );
    expect(await states()).to.deep.equal({
      "audit.pagespeed": "needs-settings",
      "audit.ora": "on",
    });
    await api.makeCall("saveSystemPluginSettings", {
      plugin: "pagespeed",
      values: { apiKey: "demo" },
    });
    await api.makeCall("disableSystemPlugin", { plugin: "ora" });
    expect(await states()).to.deep.equal({
      "audit.pagespeed": "on",
      "audit.ora": "off",
    });
    const before = (await ask({ provides })).results["audit.pagespeed"];
    expect(before.reason).to.equal("not-checked");
    await ask({ provides: ["audit.pagespeed"], fresh: true });
    const after = (await ask({ provides })).results["audit.pagespeed"];
    expect(after.summary.url).to.equal(url);
    expect(after.summary.scores.length).to.equal(4);
  });
});
