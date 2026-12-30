/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 *
 * The site's plugin API in the shape the system Extend screen calls
 * (haxtheweb/issues#3506): Site Settings › Plugins renders the same
 * haxcms-system-extend element with this adapter, so a site's plugin list,
 * staging, dependency rules, review and Configure pages are the system's
 * own, reaching the site plugin routes instead:
 *   GET  <site>/x/api/v1/plugins                    the site's registry
 *   POST <site>/x/api/v1/plugins/{plugin}/enable    on for this site only
 *   POST <site>/x/api/v1/plugins/{plugin}/disable
 *   GET  <site>/x/api/v1/plugins/{plugin}/settings  its settings form
 *   POST <site>/x/api/v1/plugins/{plugin}/settings
 *   GET  <site>/x/api/v1/plugins/contributions      what plugins add to its admin screens
 *   POST <site>/x/api/v1/plugins/insights.check     results plugins add to core's screens
 * and a plugin's own site-scope operations through its openapi.json.
 *
 * Answers have makeCall's shape: { status, data, message } (an empty object
 * for a key this adapter doesn't handle, as makeCall gives for a backend
 * without the operation). Credentials are the editor's own (siteApiFetch and
 * the site token); nothing here takes a token from its caller.
 */
import { siteApiFetch, SITE_API_STATE_KEY } from "./site-api-auth-fetch.js";
import { PLUGINS_CHANGED } from "./haxcms-plugin-front-end.js";
import { pluginLanguageQuery } from "./haxcms-plugin-language.js";
import { waitForHAXCMSSiteApiRegistryReady } from "./haxcms-site-api-registry.js";
import { store } from "../haxcms-site-store.js";
import {
  REAUTH_HEADER,
  withReauthentication,
} from "./haxcms-reauthentication.js";

const PLUGIN_ID = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/;
const OPERATION_ID = /^[A-Za-z][A-Za-z0-9_]*$/;
// a route under /v1/plugins: no "..", no unfilled {param}; "%" for
// path parameters already encoded
const ROUTE = /^[A-Za-z0-9._~/%-]*$/;
// the system keys that stand for one plugin's site route
const PLUGIN_KEYS = [
  "enableSystemPlugin",
  "disableSystemPlugin",
  "getSystemPluginSettings",
  "saveSystemPluginSettings",
];

/** The site API base (".../x/api") the registry connected to, or "". */
function siteApiBase() {
  const state = globalThis[SITE_API_STATE_KEY];
  const base =
    state && typeof state.siteApiBasePath === "string"
      ? state.siteApiBasePath
      : "";
  return base.replace(/\/+$/, "");
}

export class HAXCMSSitePluginsAPI {
  constructor() {
    // plugin id -> { operationId -> { method, route } }
    this.__ops = {};
    // GET address -> the request on its way, shared by everyone asking for
    // the same thing at the same moment
    this.__asking = new Map();
    // each change is announced (PLUGINS_CHANGED) as it lands. A screen that
    // makes several in a row turns this off, then announces once itself.
    this.announceChanges = true;
  }

  /**
   * One request to a site plugin route, answered as makeCall answers.
   * @param {string} route under /v1/plugins (no leading slash), "" for the registry
   * @param {string} method
   * @param {Object} [opts] { body, query, raw, reauth }: `reauth` is the
   *   nonce of a fresh sign-in check the person has just passed
   */
  async _send(route, method = "GET", opts = {}) {
    const clean = String(route || "").replace(/^\/+/, "");
    if (!ROUTE.test(clean) || clean.split("/").includes("..")) {
      return { status: 400, data: null, message: "invalid plugin route" };
    }
    await waitForHAXCMSSiteApiRegistryReady();
    const base = siteApiBase();
    if (base === "") {
      return {};
    }
    const url = new URL(
      `${base}/v1/plugins${clean === "" ? "" : `/${clean}`}`,
      globalThis.location.href,
    );
    Object.entries(opts.query || {}).forEach(([k, v]) => {
      if (v !== undefined && v !== null) {
        url.searchParams.set(k, String(v));
      }
    });
    const state = globalThis[SITE_API_STATE_KEY] || {};
    const headers = { Accept: "application/json" };
    if (state.auth && state.auth.siteToken) {
      headers["X-HAXCMS-Site-Token"] = state.auth.siteToken;
    }
    if (typeof opts.reauth === "string" && opts.reauth !== "") {
      headers[REAUTH_HEADER] = opts.reauth;
    }
    const init = { method, headers };
    if (opts.body !== undefined) {
      headers["Content-Type"] = "application/json";
      init.body = JSON.stringify(opts.body);
    }
    // two screens asking for the same thing at once share one request
    // (haxtheweb/issues#3593 T10). Only a plain read: nothing is kept once
    // it has answered, so the next ask reads again.
    const shared =
      method === "GET" && opts.body === undefined && !opts.raw
        ? `${url.href} ${headers["X-HAXCMS-Site-Token"] || ""}`
        : "";
    if (shared && this.__asking.has(shared)) {
      // each asker gets its own copy, so one changing what it was handed
      // never changes what another reads
      return this.__asking.get(shared).then((answer) => {
        try {
          return structuredClone(answer);
        } catch {
          return answer;
        }
      });
    }
    const answering = this._answer(url.href, init, opts);
    if (shared) {
      this.__asking.set(shared, answering);
      const done = () => this.__asking.delete(shared);
      answering.then(done, done);
    }
    return answering;
  }

  /** sends one request and reads its answer the way makeCall answers */
  async _answer(href, init, opts = {}) {
    let res;
    try {
      res = await siteApiFetch(href, init);
    } catch (e) {
      return {
        status: 0,
        data: null,
        message: e && e.message ? e.message : "",
      };
    }
    if (opts.raw) {
      return res;
    }
    let body = null;
    try {
      body = await res.json();
    } catch {
      body = null;
    }
    if (!res.ok) {
      return {
        status: res.status,
        // a plugin engine's own refusal carries its code at the top
        data:
          body && body.data !== undefined
            ? body.data
            : body && typeof body.code === "string"
              ? body
              : null,
        message:
          (body && body.data && body.data.message) ||
          (body && (body.message || body.error)) ||
          "",
      };
    }
    if (body && typeof body === "object" && "data" in body) {
      return { status: res.status, data: body.data };
    }
    return { status: res.status, data: body };
  }

  /** The Extend screen's calls, by the system key each stands in for. */
  async makeCall(key, data = {}) {
    // the haxcms-elements demo has no site API: a page-lived stand-in with
    // the real shipped plugin list answers instead
    if (globalThis.HAXCMSContext === "demo") {
      const { demoSitePlugins } = await import("./haxcms-demo-site-plugins.js");
      return demoSitePlugins().makeCall(key, data);
    }
    const id = data && typeof data.plugin === "string" ? data.plugin : "";
    // every one of these answers with what plugins say about themselves
    const query = pluginLanguageQuery();
    if (key === "listSystemPlugins") {
      return this._send("", "GET", { query });
    }
    if (key === "getSystemPluginContributions") {
      return this._send("contributions", "GET", { query });
    }
    if (!PLUGIN_KEYS.includes(key)) {
      return {};
    }
    if (!PLUGIN_ID.test(id)) {
      return { status: 404, data: null, message: "not installed" };
    }
    switch (key) {
      case "enableSystemPlugin": {
        // a site turns a plugin on for itself only: never everySite
        const body = {};
        if (data.options && typeof data.options === "object") {
          body.options = data.options;
        }
        // a plugin may ask for a fresh sign-in check before it is turned
        // on (spec/03): the person is asked, then the enable goes again
        return this._changed(
          withReauthentication((reauth) =>
            this._send(`${id}/enable`, "POST", { body, query, reauth }),
          ),
        );
      }
      case "disableSystemPlugin":
        return this._changed(
          this._send(`${id}/disable`, "POST", { body: {}, query }),
        );
      case "getSystemPluginSettings":
        return this._send(`${id}/settings`, "GET", { query });
      case "saveSystemPluginSettings":
        return this._send(`${id}/settings`, "POST", {
          body: { values: data.values || {} },
          query,
        });
      default:
        return {};
    }
  }

  /**
   * Results plugins add to core's screens, by result name (the
   * insights.check contract): what is saved, or a new check with `fresh`.
   * @param {Object} body { provides, url, fresh }
   */
  async insightsCheck(body) {
    if (globalThis.HAXCMSContext === "demo") {
      const { demoSitePlugins } = await import("./haxcms-demo-site-plugins.js");
      return demoSitePlugins().insightsCheck(body);
    }
    return this._send("insights.check", "POST", { body });
  }

  /**
   * The screens plugins ask to have in the site admin menu (spec/07, a
   * siteMenu contribution whose action opens the plugin's own page).
   * @returns {Promise<Array<{plugin: string, label: string, icon: string}>>}
   */
  async menuScreens() {
    const answer = await this.makeCall("getSystemPluginContributions");
    const list =
      answer && answer.status === 200 && answer.data
        ? answer.data.contributions
        : null;
    const seen = new Set();
    return (Array.isArray(list) ? list : [])
      .filter((c) => {
        const ok =
          c &&
          c.placement === "siteMenu" &&
          c.action &&
          c.action.kind === "screen" &&
          PLUGIN_ID.test(String(c.plugin)) &&
          typeof c.label === "string" &&
          c.label.trim() !== "" &&
          !seen.has(c.plugin);
        if (ok) {
          seen.add(c.plugin);
        }
        return ok;
      })
      .map((c) => ({
        plugin: c.plugin,
        label: c.label,
        icon: typeof c.icon === "string" ? c.icon : "",
      }));
  }

  /** the site a plugin's own screen works on: { id, url } */
  siteInfo() {
    const base = siteApiBase().replace(/x\/api$/, "");
    return {
      id: (store.manifest && store.manifest.id) || "",
      url: new URL(base, globalThis.location.href).href,
    };
  }

  /**
   * Which plugin Site Settings › Plugins opens on next, for a screen that
   * sends someone there: { plugin, configure }. Taken once.
   */
  showNext(show) {
    this.__show = show || null;
  }

  takeShown() {
    const show = this.__show || null;
    this.__show = null;
    return show;
  }

  /** tells the page once a plugin was turned on or off, then the answer */
  async _changed(sending) {
    const answer = await sending;
    if (answer && answer.status === 200 && this.announceChanges !== false) {
      globalThis.dispatchEvent(new CustomEvent(PLUGINS_CHANGED));
    }
    return answer;
  }

  /** a plugin's site-scope operations, from its own openapi.json */
  async _operations(plugin) {
    if (this.__ops[plugin]) {
      return this.__ops[plugin];
    }
    const answer = await this._send(`${plugin}/openapi.json`, "GET");
    const doc = answer && answer.status === 200 ? answer.data : null;
    const paths =
      doc && doc.paths && typeof doc.paths === "object" ? doc.paths : {};
    const mount = `/plugins/${plugin}/`;
    const ops = {};
    Object.keys(paths).forEach((p) => {
      const at = String(p).indexOf(mount);
      // only this plugin's own mount point
      if (at === -1) {
        return;
      }
      const route = `${plugin}/${String(p).slice(at + mount.length)}`;
      ["get", "post", "put", "patch", "delete"].forEach((method) => {
        const op = paths[p] && paths[p][method];
        if (op && OPERATION_ID.test(String(op.operationId || ""))) {
          ops[op.operationId] = { method: method.toUpperCase(), route };
        }
      });
    });
    if (Object.keys(ops).length) {
      this.__ops[plugin] = ops;
    }
    return ops;
  }

  /**
   * A plugin's own site-scope operation (its screen, or what a screen action
   * names), answered as AppHaxAPI.callPluginOperation answers.
   */
  async callPluginOperation(plugin, operationId, options = {}) {
    if (globalThis.HAXCMSContext === "demo") {
      const { demoSitePlugins } = await import("./haxcms-demo-site-plugins.js");
      return demoSitePlugins().callPluginOperation(
        plugin,
        operationId,
        options,
      );
    }
    if (!PLUGIN_ID.test(String(plugin))) {
      return { status: 404, data: null, message: "" };
    }
    const op = (await this._operations(plugin))[operationId];
    if (!op) {
      delete this.__ops[plugin];
      return { status: 404, data: null, message: "" };
    }
    const query = Object.assign({}, (options && options.query) || {});
    const params = (options && options.params) || {};
    // path parameters come from params, or else the query, whose rest stays
    const route = op.route.replace(/\{([A-Za-z0-9_]+)\}/g, (all, name) => {
      if (params[name] !== undefined) {
        return encodeURIComponent(String(params[name]));
      }
      const v = query[name];
      delete query[name];
      return v === undefined ? all : encodeURIComponent(String(v));
    });
    const read = op.method === "GET" || op.method === "HEAD";
    const send = (reauth) => {
      const opts = {
        query,
        body: read ? undefined : (options && options.body) || {},
        raw: !!(options && options.download),
      };
      if (reauth) {
        opts.reauth = reauth;
      }
      return this._send(route, op.method, opts);
    };
    // a download is a Response, read by its caller: nothing to ask about
    if (options && options.download) {
      return send("");
    }
    // an operation may ask for a fresh sign-in check (x-hax-reauth,
    // spec/05): the person is asked, then the call goes again
    return withReauthentication(send);
  }
}

/** One adapter per page. */
export function sitePluginsApi() {
  if (!globalThis.__HAXCMSSitePluginsAPI) {
    globalThis.__HAXCMSSitePluginsAPI = new HAXCMSSitePluginsAPI();
  }
  return globalThis.__HAXCMSSitePluginsAPI;
}
