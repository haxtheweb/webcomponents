import { expect, waitUntil } from "@open-wc/testing";
import { HAXCMSSitePluginsAPI } from "../lib/core/utils/haxcms-site-plugins-api.js";
import { PLUGINS_CHANGED } from "../lib/core/utils/haxcms-plugin-front-end.js";
import { SITE_API_STATE_KEY } from "../lib/core/utils/site-api-auth-fetch.js";

// One action, one request, one announcement (haxtheweb/issues#3593 T10)
describe("site plugins API: asked once, said once", () => {
  const context = globalThis.HAXCMSContext;
  const state = globalThis[SITE_API_STATE_KEY];
  let api;
  let sent;
  let release;
  beforeEach(() => {
    globalThis.HAXCMSContext = "nodejs";
    globalThis[SITE_API_STATE_KEY] = {
      siteApiBasePath: "/sites/demo/x/api",
      auth: { siteToken: "token-1" },
    };
    api = new HAXCMSSitePluginsAPI();
    sent = [];
    release = [];
    // where the request leaves: answered when the test lets it
    api._answer = (href, init) => {
      sent.push(`${init.method} ${new URL(href).pathname}`);
      return new Promise((resolve) =>
        release.push(() =>
          resolve({ status: 200, data: { contributions: [{ plugin: "a" }] } }),
        ),
      );
    };
  });
  afterEach(() => {
    globalThis.HAXCMSContext = context;
    globalThis[SITE_API_STATE_KEY] = state;
  });
  // the request leaves a moment after it is asked for
  const sentAre = (count) => waitUntil(() => sent.length === count);

  it("two screens asking for the same thing share one request", async () => {
    const first = api.makeCall("getSystemPluginContributions");
    const second = api.makeCall("getSystemPluginContributions");
    await sentAre(1);
    // the second asker joined the first: still one once both have asked
    await Promise.resolve();
    expect(sent).to.deep.equal([
      "GET /sites/demo/x/api/v1/plugins/contributions",
    ]);
    release.forEach((go) => go());
    const [a, b] = await Promise.all([first, second]);
    expect(a.data.contributions).to.deep.equal([{ plugin: "a" }]);
    expect(b.data.contributions).to.deep.equal([{ plugin: "a" }]);
    // each got its own copy
    a.data.contributions.push({ plugin: "mine" });
    expect(b.data.contributions.length).to.equal(1);
  });

  it("asks again once the first has answered: nothing is kept", async () => {
    const first = api.makeCall("getSystemPluginContributions");
    await sentAre(1);
    release.shift()();
    await first;
    const again = api.makeCall("getSystemPluginContributions");
    await sentAre(2);
    release.shift()();
    await again;
  });

  it("a different read is its own request", async () => {
    api.makeCall("getSystemPluginContributions");
    api.makeCall("listSystemPlugins");
    await sentAre(2);
    release.forEach((go) => go());
  });

  it("a change is never shared: two turn-ons are two requests", async () => {
    const one = api.makeCall("enableSystemPlugin", { plugin: "alpha" });
    const two = api.makeCall("enableSystemPlugin", { plugin: "alpha" });
    await sentAre(2);
    expect(sent).to.deep.equal([
      "POST /sites/demo/x/api/v1/plugins/alpha/enable",
      "POST /sites/demo/x/api/v1/plugins/alpha/enable",
    ]);
    release.forEach((go) => go());
    await Promise.all([one, two]);
  });

  it("announces a change as it lands, unless a screen is holding it", async () => {
    let heard = 0;
    const listen = () => heard++;
    globalThis.addEventListener(PLUGINS_CHANGED, listen);
    try {
      const on = api.makeCall("enableSystemPlugin", { plugin: "alpha" });
      await sentAre(1);
      release.shift()();
      await on;
      expect(heard).to.equal(1);
      api.announceChanges = false;
      const off = api.makeCall("disableSystemPlugin", { plugin: "alpha" });
      await sentAre(2);
      release.shift()();
      await off;
      expect(heard).to.equal(1);
    } finally {
      globalThis.removeEventListener(PLUGINS_CHANGED, listen);
    }
  });
});
