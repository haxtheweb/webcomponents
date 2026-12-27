/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 *
 * What enabled HAXcms plugins add to the editor (haxcms-plugins spec/07 8.3):
 * the site contributions list each plugin's Merlin declarations and admin
 * elements, with every plugin file as an absolute URL. This defines the
 * declared Merlin options and programs and loads the admin elements, except a
 * plugin's own screen: its page loads that when someone opens it.
 *
 * Programs (spec/07 7.2):
 * - kind static: the declared rows are the results;
 * - kind module: the module is imported and its factory is called with a
 *   context whose call() reaches the plugin's own site-scope routes with the
 *   editor's credentials, so plugin code never handles a token itself.
 * kind api programs are not run here yet and are skipped.
 *
 * Security: plugin code is imported only from this page's own origin, the
 * same rule the editor applies to app store autoloader imports.
 */
import { siteApiFetch, SITE_API_STATE_KEY } from "./site-api-auth-fetch.js";
import { waitForHAXCMSSiteApiRegistryReady } from "./haxcms-site-api-registry.js";

/** On the window once a plugin was turned on or off for this site. */
export const PLUGINS_CHANGED = "haxcms-plugins-changed";

const PLUGIN_ID = /^[a-z][a-z0-9-]*$/;
// "%" for path parameters already encoded
const ROUTE = /^[A-Za-z0-9._~/%-]*$/;

/** The site API base (".../x/api") the registry connected to, or "". */
function siteApiBase() {
  const state = globalThis[SITE_API_STATE_KEY];
  const base =
    state && typeof state.siteApiBasePath === "string"
      ? state.siteApiBasePath
      : "";
  return base.replace(/\/+$/, "");
}

/** Is this an absolute URL on this page's own origin? */
export function isSameOriginURL(value) {
  try {
    return new URL(String(value)).origin === globalThis.location.origin;
  } catch {
    return false;
  }
}

/**
 * A call to a site-scope plugin route (`<site>/x/api/v1/plugins/<route>`)
 * with the editor's access token and this site's token. Resolves to the
 * parsed JSON body; rejects with the server's message on a non-2xx answer.
 * @param {string} route under /v1/plugins/, such as "contributions" or "scorm/packages"
 * @param {{method?: string, body?: any, query?: Object}} [opts]
 */
export async function callSitePluginRoute(route, opts = {}) {
  const clean = String(route || "").replace(/^\/+/, "");
  if (!ROUTE.test(clean) || clean.split("/").includes("..")) {
    throw new Error(`invalid plugin route ${route}`);
  }
  await waitForHAXCMSSiteApiRegistryReady();
  const base = siteApiBase();
  if (base === "") {
    throw new Error("the site API is not connected");
  }
  const url = new URL(`${base}/v1/plugins/${clean}`, globalThis.location.href);
  for (const [k, v] of Object.entries(opts.query || {})) {
    url.searchParams.set(k, String(v));
  }
  const state = globalThis[SITE_API_STATE_KEY] || {};
  const headers = { Accept: "application/json" };
  if (state.auth && state.auth.siteToken) {
    headers["X-HAXCMS-Site-Token"] = state.auth.siteToken;
  }
  const init = { method: opts.method || "GET", headers };
  if (opts.body !== undefined) {
    headers["Content-Type"] = "application/json";
    init.body = JSON.stringify(opts.body);
  }
  const res = await siteApiFetch(url.href, init);
  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }
  if (!res.ok) {
    const message =
      (data && data.data && data.data.message) ||
      (data && data.error) ||
      `HTTP ${res.status}`;
    throw new Error(message);
  }
  return data;
}

/** The context a module program's factory gets: calls scoped to its own plugin. */
function programContext(plugin) {
  return {
    plugin,
    call: (route, opts = {}) =>
      callSitePluginRoute(
        `${plugin}/${String(route || "").replace(/^\/+/, "")}`,
        opts,
      ),
    t: (text) => text,
  };
}

/** A Merlin option for one declaration, or null when it cannot be run here. */
function optionFor(entry) {
  if (!entry || !PLUGIN_ID.test(String(entry.plugin)) || !entry.option) {
    return null;
  }
  const option = structuredClone(entry.option);
  if (!entry.program) {
    return option;
  }
  const program = entry.program;
  option.value = Object.assign({}, option.value);
  if (program.kind === "static") {
    const rows = Array.isArray(program.results) ? program.results : [];
    option.value.program = async () => structuredClone(rows);
    return option;
  }
  if (program.kind === "module") {
    if (
      !isSameOriginURL(program.module) ||
      typeof program.factory !== "string"
    ) {
      console.warn(
        `plugin ${entry.plugin}: program module refused, not on this origin`,
      );
      return null;
    }
    let run = null;
    option.value.program = async (input, values) => {
      if (!run) {
        const mod = await import(program.module);
        const factory = mod[program.factory] || mod.default;
        if (typeof factory !== "function") {
          return [];
        }
        run = factory(programContext(entry.plugin));
      }
      return run(input, values);
    };
    return option;
  }
  return null;
}

/**
 * Fetch the site contributions and define each plugin's Merlin options and
 * load its admin elements. Resolves to what was defined; never throws, so a
 * plugin problem cannot stop the editor.
 * @param {{defineOption: Function}} merlin the SuperDaemon instance
 */
export async function loadPluginFrontEnd(merlin) {
  const out = { options: 0, admin: 0 };
  let data;
  try {
    data = await callSitePluginRoute("contributions");
  } catch {
    return out;
  }
  const lists = (data && data.data) || {};
  for (const entry of Array.isArray(lists.merlin) ? lists.merlin : []) {
    const option = optionFor(entry);
    if (option && merlin && typeof merlin.defineOption === "function") {
      merlin.defineOption(option);
      out.options += 1;
    }
  }
  for (const el of Array.isArray(lists.admin) ? lists.admin : []) {
    if (
      el &&
      el.screen !== true &&
      isSameOriginURL(el.import) &&
      !globalThis.customElements.get(el.tag)
    ) {
      try {
        await import(el.import);
        out.admin += 1;
      } catch (e) {
        console.warn(`plugin ${el.plugin}: ${el.tag} failed to load`, e);
      }
    }
  }
  return out;
}
