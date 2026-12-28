import { expect } from "@open-wc/testing";
import {
  isSameOriginURL,
  loadPluginFrontEnd,
  callSitePluginRoute,
  uploadSiteFile,
} from "../lib/core/utils/haxcms-plugin-front-end.js";
import { SITE_API_STATE_KEY } from "../lib/core/utils/site-api-auth-fetch.js";

// haxcms-plugins spec/07 8.3: the editor defines plugin Merlin options from the
// site contributions, runs module programs from this origin only, and calls a
// plugin's routes with the editor's credentials.
describe("haxcms-plugin-front-end", () => {
  const origin = globalThis.location.origin;
  let savedFetch;
  let savedState;
  let calls;
  const contributions = {
    status: 200,
    data: {
      merlin: [
        {
          plugin: "demo",
          option: {
            title: "Plain demo option",
            eventName: "hax-super-daemon-insert-tag",
            path: "HAX/insert/demo",
            value: { tag: "demo-block" },
          },
        },
        {
          plugin: "demo",
          option: {
            title: "Static demo program",
            eventName: "super-daemon-run-program",
            path: "HAX/action/demo",
            value: { name: "Static", machineName: "demo-static" },
          },
          program: { kind: "static", results: [{ title: "row" }] },
        },
        {
          plugin: "demo",
          option: {
            title: "Foreign module",
            eventName: "super-daemon-run-program",
            path: "HAX/action/foreign",
            value: { name: "Foreign", machineName: "demo-foreign" },
          },
          program: {
            kind: "module",
            module: "https://evil.example/p.js",
            factory: "createP",
          },
        },
      ],
      admin: [],
    },
  };

  beforeEach(() => {
    savedFetch = globalThis.fetch;
    savedState = globalThis[SITE_API_STATE_KEY];
    calls = [];
    globalThis[SITE_API_STATE_KEY] = {
      siteApiBasePath: "/sites/demo/x/api",
      siteOpenApiPath: "/sites/demo/x/api/openapi.json",
      auth: { jwt: "jwt-value", siteToken: "site-token", userToken: "" },
      readyPromise: Promise.resolve(true),
    };
    globalThis.fetch = async (url, init = {}) => {
      calls.push({ url: String(url), init });
      return new Response(JSON.stringify(contributions), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    };
  });
  afterEach(() => {
    globalThis.fetch = savedFetch;
    globalThis[SITE_API_STATE_KEY] = savedState;
  });

  it("tells this origin's URLs from others", () => {
    expect(isSameOriginURL(`${origin}/a.js`)).to.equal(true);
    expect(isSameOriginURL("https://evil.example/a.js")).to.equal(false);
    expect(isSameOriginURL("relative/a.js")).to.equal(false);
  });

  it("calls a plugin route with the access token and the site token", async () => {
    await callSitePluginRoute("demo/things", {
      method: "POST",
      body: { a: 1 },
    });
    expect(calls[0].url).to.equal(
      `${origin}/sites/demo/x/api/v1/plugins/demo/things`,
    );
    const headers = calls[0].init.headers;
    expect(headers["X-HAXCMS-Site-Token"]).to.equal("site-token");
    expect(headers.Authorization).to.equal("Bearer jwt-value");
    expect(calls[0].init.method).to.equal("POST");
  });

  describe("in another language", () => {
    const root = globalThis.document.documentElement;
    let before;
    let context;
    beforeEach(() => {
      before = root.getAttribute("lang");
      // not the demo page, whose stand-in answers for the site API
      context = globalThis.HAXCMSContext;
      globalThis.HAXCMSContext = "nodejs";
    });
    afterEach(() => {
      globalThis.HAXCMSContext = context;
      if (before === null) {
        root.removeAttribute("lang");
      } else {
        root.setAttribute("lang", before);
      }
    });

    it("asks for what plugins say about themselves in the page's language", async () => {
      const { sitePluginsApi } =
        await import("../lib/core/utils/haxcms-site-plugins-api.js");
      root.setAttribute("lang", "fr-CA");
      await loadPluginFrontEnd({ defineOption: () => {} });
      const api = sitePluginsApi();
      await api.makeCall("listSystemPlugins");
      await api.makeCall("getSystemPluginSettings", { plugin: "demo" });
      await api.makeCall("saveSystemPluginSettings", { plugin: "demo" });
      await api.makeCall("enableSystemPlugin", { plugin: "demo" });
      await api.makeCall("disableSystemPlugin", { plugin: "demo" });
      expect(
        calls
          .map((c) => c.url)
          .filter((url) => url.includes("/v1/plugins"))
          .map((url) => url.replace(`${origin}/sites/demo/x/api/v1/`, "")),
      ).to.deep.equal([
        "plugins/contributions?lang=fr-CA",
        "plugins?lang=fr-CA",
        "plugins/demo/settings?lang=fr-CA",
        "plugins/demo/settings?lang=fr-CA",
        "plugins/demo/enable?lang=fr-CA",
        "plugins/demo/disable?lang=fr-CA",
      ]);
    });

    it("asks nothing more in English, or for a plugin's own route", async () => {
      root.setAttribute("lang", "en-GB");
      await loadPluginFrontEnd({ defineOption: () => {} });
      root.setAttribute("lang", "fr");
      await callSitePluginRoute("demo/things");
      expect(calls.some((c) => c.url.includes("lang="))).to.equal(false);
    });
  });

  it("refuses a route that climbs out of /v1/plugins/", async () => {
    let failed = false;
    try {
      await callSitePluginRoute("../../admin");
    } catch {
      failed = true;
    }
    expect(failed).to.equal(true);
    expect(calls.length).to.equal(0);
  });

  it("uploads a file to the site's files with the editor's credentials", async () => {
    globalThis.fetch = async (url, init = {}) => {
      calls.push({ url: String(url), init });
      return new Response(
        JSON.stringify({
          status: 200,
          data: { file: { path: "files/course.zip", name: "course.zip" } },
        }),
        { status: 200 },
      );
    };
    const stored = await uploadSiteFile(new File(["x"], "course.zip"));
    expect(stored.path).to.equal("files/course.zip");
    expect(calls[0].url).to.equal(`${origin}/sites/demo/x/api/v1/files`);
    const { method, headers, body } = calls[0].init;
    expect(method).to.equal("POST");
    expect(headers["X-HAXCMS-Site-Token"]).to.equal("site-token");
    expect(headers.Authorization).to.equal("Bearer jwt-value");
    // the browser sets the boundary itself
    expect(Object.keys(headers)).to.not.include("Content-Type");
    expect(body.get("file-upload").name).to.equal("course.zip");
  });

  it("says why an upload was refused, and refuses an answer with no file", async () => {
    const answers = [
      new Response(
        JSON.stringify({ status: 413, data: { message: "File is too large" } }),
        { status: 413 },
      ),
      new Response(JSON.stringify({ status: 200, data: {} }), { status: 200 }),
    ];
    globalThis.fetch = async () => answers.shift();
    const said = [];
    for (let i = 0; i < 2; i++) {
      try {
        await uploadSiteFile(new File(["x"], "course.zip"));
      } catch (e) {
        said.push(e.message);
      }
    }
    expect(said).to.deep.equal([
      "File is too large",
      "the upload was not stored",
    ]);
  });

  it("defines plain and static options and skips a module on another origin", async () => {
    const defined = [];
    const out = await loadPluginFrontEnd({
      defineOption: (o) => defined.push(o),
    });
    expect(calls[0].url).to.equal(
      `${origin}/sites/demo/x/api/v1/plugins/contributions`,
    );
    expect(out.options).to.equal(2);
    expect(defined.map((o) => o.title)).to.deep.equal([
      "Plain demo option",
      "Static demo program",
    ]);
    const rows = await defined[1].value.program("", {});
    expect(rows).to.deep.equal([{ title: "row" }]);
  });

  it("leaves a plugin's own screen for its page to load", async () => {
    const { admin } = contributions.data;
    // a module that isn't there: loading it would warn and count nothing
    contributions.data.admin = [
      {
        plugin: "demo",
        tag: "demo-screen",
        import: `${origin}/missing-screen.js`,
        screen: true,
      },
    ];
    const warn = console.warn;
    const warned = [];
    console.warn = (...args) => warned.push(args.join(" "));
    try {
      const out = await loadPluginFrontEnd({ defineOption: () => {} });
      expect(out.admin).to.equal(0);
    } finally {
      console.warn = warn;
      contributions.data.admin = admin;
    }
    expect(warned.filter((w) => w.includes("demo-screen"))).to.deep.equal([]);
  });

  it("does nothing, and does not throw, when the site API is not connected", async () => {
    globalThis[SITE_API_STATE_KEY] = { siteApiBasePath: "", auth: {} };
    const out = await loadPluginFrontEnd({ defineOption: () => {} });
    expect(out).to.deep.equal({ options: 0, admin: 0 });
  });
});
