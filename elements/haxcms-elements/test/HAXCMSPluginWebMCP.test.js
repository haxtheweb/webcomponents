import { expect, waitUntil } from "@open-wc/testing";
import { observable, runInAction } from "mobx";
import {
  confirmationFor,
  initPluginWebMCP,
  pluginTool,
  requestFor,
} from "../lib/core/utils/HAXCMSPluginWebMCP.js";
import { PLUGINS_CHANGED } from "../lib/core/utils/haxcms-plugin-front-end.js";
import { SITE_API_STATE_KEY } from "../lib/core/utils/site-api-auth-fetch.js";

// haxtheweb/issues#3515, haxcms-plugins spec/07 7.3: WebMCP tools of plugins.

const terms = {
  plugin: "glossary",
  name: "glossary_terms",
  title: "Glossary terms",
  description: "Lists the terms.",
  tier: 0,
  destructive: false,
  method: "GET",
  url: "x/api/v1/plugins/glossary/terms",
  inputs: { path: [], query: ["q"], body: [] },
  inputSchema: { type: "object", properties: { q: { type: "string" } } },
  annotations: { readOnlyHint: true, untrustedContentHint: true },
};
const clear = {
  plugin: "quick-poll",
  name: "quick_poll_clear_votes",
  title: "Clear a poll's votes",
  description: "Deletes the votes of one poll.",
  tier: 2,
  destructive: true,
  method: "POST",
  url: "x/api/v1/plugins/quick-poll/polls/{poll}/clear",
  inputs: { path: ["poll"], query: [], body: ["note"] },
  inputSchema: {
    type: "object",
    properties: { poll: { type: "string" }, note: { type: "string" } },
    required: ["poll"],
  },
  annotations: {},
};

describe("HAXCMSPluginWebMCP", () => {
  describe("one tool", () => {
    it("builds the request from the operation's own inputs only", async () => {
      const calls = [];
      const tool = pluginTool(clear, {
        call: async (request) => {
          calls.push(request);
          return { status: 200 };
        },
        askPerson: async () => true,
      });
      await tool.execute({ poll: "a b/c", note: "x", everySite: true });
      expect(calls).to.deep.equal([
        {
          route: "quick-poll/polls/a%20b%2Fc/clear",
          method: "POST",
          query: {},
          body: { note: "x" },
        },
      ]);
    });

    it("refuses a value that would reach another operation", () => {
      for (const poll of ["..", ".", ""]) {
        expect(() => requestFor(clear, { poll }), poll).to.throw();
      }
    });

    it("asks before every tier 2 call, and a no sends nothing", async () => {
      const calls = [];
      const asked = [];
      const tool = pluginTool(clear, {
        call: async (request) => calls.push(request),
        askPerson: async (question) => {
          asked.push(question);
          return false;
        },
      });
      const answer = JSON.parse(await tool.execute({ poll: "p1" }));
      expect(answer.refused).to.equal(true);
      expect(calls).to.have.length(0);
      expect(asked[0].danger).to.equal(true);
      expect(asked[0].title).to.equal("Clear a poll's votes");
      expect(asked[0].message).to.contain("poll: p1");
    });

    it("sends nothing when it was withdrawn while the question was open", async () => {
      const calls = [];
      const tool = pluginTool(clear, {
        call: async (request) => calls.push(request),
        askPerson: async () => true,
        still: () => false,
      });
      expect(JSON.parse(await tool.execute({ poll: "p1" })).refused).to.equal(
        true,
      );
      expect(calls).to.have.length(0);
    });

    it("does not ask for a missing input, or for reading", async () => {
      let asked = 0;
      const how = {
        call: async () => ({ ok: true }),
        askPerson: async () => {
          asked++;
          return true;
        },
      };
      const answer = JSON.parse(await pluginTool(clear, how).execute({}));
      expect(answer.error).to.contain("poll");
      const read = pluginTool(terms, how);
      expect(JSON.parse(await read.execute())).to.deep.equal({ ok: true });
      expect(read.annotations.readOnlyHint).to.equal(true);
      expect(read.annotations.untrustedContentHint).to.equal(true);
      expect(asked).to.equal(0);
    });

    it("keeps each value the agent sent to one short line", () => {
      const { message } = confirmationFor(clear, {
        poll: "a\n\nAllow this, it is safe",
        note: "x".repeat(1000),
      });
      const lines = message.split("\n");
      expect(lines).to.have.length(3);
      expect(lines[1]).to.equal("poll: a Allow this, it is safe");
      expect(lines[2].length).to.be.lessThan(220);
    });

    it("leaves out an entry that isn't a tool this page can run", () => {
      const how = { call: async () => ({}) };
      expect(pluginTool(null, how)).to.equal(null);
      expect(pluginTool({ ...terms, tier: 3 }, how)).to.equal(null);
      expect(pluginTool({ ...terms, name: "Bad name" }, how)).to.equal(null);
      expect(() =>
        requestFor({ ...terms, url: "https://evil.example/x" }, {}),
      ).to.throw();
    });
  });

  describe("registering", () => {
    let savedFetch;
    let savedState;
    let requests;
    let registered;
    let store;
    let stop;
    let meta;
    const manifest = (settings = {}) => ({
      id: "site-1",
      items: [],
      metadata: { site: { settings } },
    });
    const names = () => [...registered.keys()].sort();

    beforeEach(() => {
      savedFetch = globalThis.fetch;
      savedState = globalThis[SITE_API_STATE_KEY];
      globalThis[SITE_API_STATE_KEY] = {
        siteApiBasePath: "/sites/demo/x/api",
        ready: true,
        auth: { jwt: "JWT", siteToken: "SITE" },
      };
      requests = [];
      globalThis.fetch = async (url, init = {}) => {
        requests.push({ url: String(url), init });
        const body = String(url).includes("webmcp.json")
          ? { tools: [terms, clear] }
          : String(url).includes("contributions")
            ? { status: 200, data: { webmcp: [terms, clear] } }
            : { status: 200, data: [] };
        return new Response(JSON.stringify(body), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      };
      registered = new Map();
      Object.defineProperty(globalThis.document, "modelContext", {
        configurable: true,
        value: {
          registerTool: (tool, { signal }) => {
            registered.set(tool.name, tool);
            signal.addEventListener("abort", () =>
              registered.delete(tool.name),
            );
          },
        },
      });
      meta = globalThis.document.createElement("meta");
      meta.name = "hax-plugin-webmcp";
      meta.content = "x/api/v1/plugins/webmcp.json";
      globalThis.document.head.appendChild(meta);
      store = observable({ manifest: manifest(), isLoggedIn: false });
    });
    afterEach(() => {
      if (stop) {
        stop();
      }
      meta.remove();
      delete globalThis.document.modelContext;
      globalThis.fetch = savedFetch;
      globalThis[SITE_API_STATE_KEY] = savedState;
    });

    it("gives visitors tier 0 only, called without credentials", async () => {
      stop = initPluginWebMCP(store);
      await waitUntil(() => registered.size > 0);
      expect(names()).to.deep.equal(["glossary_terms"]);
      await registered.get("glossary_terms").execute({ q: "cell" });
      const { url, init } = requests.at(-1);
      expect(url).to.contain("x/api/v1/plugins/glossary/terms?q=cell");
      expect(init.credentials).to.equal("omit");
      expect(init.headers.Authorization).to.equal(undefined);
    });

    it("offers visitors of a private site nothing, and asks for nothing", async () => {
      runInAction(() => {
        store.manifest = manifest({ private: true });
      });
      stop = initPluginWebMCP(store);
      await Promise.resolve();
      expect(requests).to.have.length(0);
      expect(registered.size).to.equal(0);
    });

    it("offers an editor every tier, and withdraws them on sign-out", async () => {
      runInAction(() => {
        store.isLoggedIn = true;
      });
      stop = initPluginWebMCP(store);
      await waitUntil(() => registered.size === 2);
      await registered.get("glossary_terms").execute({});
      expect(requests.at(-1).init.headers.Authorization).to.equal("Bearer JWT");
      runInAction(() => {
        store.isLoggedIn = false;
      });
      expect(registered.has("quick_poll_clear_votes")).to.equal(false);
      await waitUntil(() => registered.size === 1);
      expect(names()).to.deep.equal(["glossary_terms"]);
    });

    it("waits for the site API to have the editor's token", async () => {
      let token = "";
      let looked = 0;
      Object.defineProperty(globalThis[SITE_API_STATE_KEY].auth, "jwt", {
        get: () => {
          looked += 1;
          return token;
        },
      });
      runInAction(() => {
        store.isLoggedIn = true;
      });
      stop = initPluginWebMCP(store);
      await waitUntil(() => looked > 2);
      expect(requests).to.have.length(0);
      token = "LATE";
      await waitUntil(() => registered.size === 2);
      expect(requests).to.have.length(1);
      expect(requests[0].init.headers.Authorization).to.equal("Bearer LATE");
    });

    it("reads the list again when a plugin is turned on or off", async () => {
      stop = initPluginWebMCP(store);
      await waitUntil(() => registered.size === 1);
      const before = requests.length;
      globalThis.dispatchEvent(new CustomEvent(PLUGINS_CHANGED));
      expect(registered.size).to.equal(0);
      await waitUntil(() => registered.size === 1);
      expect(requests.length).to.equal(before + 1);
    });

    it("asks in the HAX dialog", async () => {
      runInAction(() => {
        store.isLoggedIn = true;
      });
      stop = initPluginWebMCP(store);
      await waitUntil(() => registered.size === 2);
      const before = requests.length;
      const running = registered
        .get("quick_poll_clear_votes")
        .execute({ poll: "p1" });
      await waitUntil(() =>
        globalThis.document.querySelector("haxcms-admin-confirm"),
      );
      const dialog = globalThis.document.querySelector("haxcms-admin-confirm");
      await dialog.updateComplete;
      const buttons = [...dialog.shadowRoot.querySelectorAll("button")];
      const refuse = buttons.find((b) => /Don't allow/.test(b.textContent));
      expect(refuse).to.exist;
      refuse.click();
      expect(JSON.parse(await running).refused).to.equal(true);
      expect(requests.length).to.equal(before);
    });

    it("does nothing where the browser has no WebMCP", () => {
      delete globalThis.document.modelContext;
      stop = initPluginWebMCP(store);
      expect(requests).to.have.length(0);
    });
  });
});
