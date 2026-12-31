/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 *
 * WebMCP tools that HAXcms plugins offer (haxtheweb/issues#3515,
 * haxcms-plugins spec/07 7.3), registered next to core's own
 * (HAXCMSWebMCP.js) under the same rules (haxtheweb/issues#3131).
 *
 * Invariants:
 * - a tool only calls the plugin operation it names, on the site in this tab,
 *   with what the person in it may do: a visitor's call carries no
 *   credentials, an editor's the ones the editor already uses;
 * - visitors get tier 0 only; a private site offers visitors nothing;
 * - every tier 2 call is put to the person first, in a HAX dialog that lists
 *   what the agent sent. A no, or closing it, sends nothing;
 * - signing in or out, another site and turning a plugin on or off withdraw
 *   what was registered before anything else is;
 * - an agent's extra inputs are dropped, never sent on.
 *
 * An agent that controls the browser itself could press the dialog's button.
 * It is there because a person is, and is no barrier against such an agent;
 * the operation's own permissions are.
 */
import { autorun, toJS } from "mobx";
import { I18NManagerStore } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";
import { isPrivateSite } from "./HAXCMSWebMCP.js";
import {
  callSitePluginRoute,
  PLUGINS_CHANGED,
} from "./haxcms-plugin-front-end.js";
import { getSiteApiJwt } from "./site-api-auth-fetch.js";

const NAME = /^[a-z][a-z0-9_]{0,63}$/;
const VALUE_MAX = 200;
const VALUES_MAX = 12;

const words = {
  t: {
    webmcpAsks: "An agent in this tab asks to do this on your site.",
    webmcpDelete: "This can delete or reorganize content.",
    webmcpAllow: "Allow once",
    webmcpRefuse: "Don't allow",
    webmcpMore: "and {count} more",
  },
};
I18NManagerStore.registerLocalization({
  context: words,
  namespace: "haxcms-plugin-webmcp",
  localesPath:
    new URL("../../../locales/haxcms-plugin-webmcp.en.json", import.meta.url)
      .href + "/../",
});

/** One line for a value, so what an agent sends can't look like the dialog. */
function oneLine(value) {
  const text =
    (typeof value === "string" ? value : JSON.stringify(value)) ?? "";
  const line = text.replace(/\s+/g, " ").trim();
  return line.length > VALUE_MAX ? `${line.slice(0, VALUE_MAX)}…` : line;
}

/** What the person is asked before a tier 2 tool runs. */
export function confirmationFor(tool, input) {
  const sent = Object.entries(input);
  const lines = sent
    .slice(0, VALUES_MAX)
    .map(([name, value]) => `${name}: ${oneLine(value)}`);
  if (sent.length > VALUES_MAX) {
    lines.push(
      words.t.webmcpMore.replace("{count}", () => sent.length - VALUES_MAX),
    );
  }
  const intro = [words.t.webmcpAsks];
  if (tool.destructive) {
    intro.push(words.t.webmcpDelete);
  }
  return {
    title: tool.title || tool.name,
    message: [intro.join(" "), ...lines].join("\n"),
    confirmLabel: words.t.webmcpAllow,
    cancelLabel: words.t.webmcpRefuse,
    danger: tool.destructive === true,
    // it opens on its own, maybe while the person types
    ignoreTyping: true,
  };
}

// one question at a time: agents call tools side by side
let asking = Promise.resolve();
function ask(question) {
  const next = asking.then(async () => {
    const { adminConfirm } = await import("../admin/haxcms-admin-confirm.js");
    return adminConfirm(question);
  });
  asking = next.catch(() => {});
  return next;
}

/** The tool's own inputs out of what an agent sent; the rest is dropped. */
function pick(tool, sent) {
  const names = ["path", "query", "body"].flatMap(
    (where) => (tool.inputs && tool.inputs[where]) || [],
  );
  const input = {};
  names.forEach((name) => {
    if (sent && Object.hasOwn(sent, name) && sent[name] !== undefined) {
      input[name] = sent[name];
    }
  });
  return input;
}

/** { route, method, query, body } for one call; route is below plugins/. */
export function requestFor(tool, input) {
  const prefix = `x/api/v1/plugins/${tool.plugin}`;
  if (!String(tool.url).startsWith(prefix)) {
    throw new Error("not this plugin's operation");
  }
  const from = (names) =>
    Object.fromEntries(
      (names || [])
        .filter((name) => Object.hasOwn(input, name))
        .map((name) => [name, input[name]]),
    );
  const route = `${tool.plugin}${tool.url.slice(prefix.length)}`.replace(
    /\{([^}]+)\}/g,
    (_, name) => encodeURIComponent(String(input[name] ?? "")),
  );
  // "." and ".." would name another operation
  if (route.split("/").some((part) => ["", ".", ".."].includes(part))) {
    throw new Error("a value can't be used in this address");
  }
  const request = {
    route,
    method: tool.method,
    query: from(tool.inputs.query),
  };
  if ((tool.inputs.body || []).length) {
    request.body = from(tool.inputs.body);
  }
  return request;
}

/** A visitor's call: the site's public API, no credentials. */
async function callAsVisitor({ route, method, query }) {
  const url = new URL(`x/api/v1/plugins/${route}`, globalThis.document.baseURI);
  Object.entries(query).forEach(([name, value]) =>
    url.searchParams.set(name, String(value)),
  );
  const response = await globalThis.fetch(url.href, {
    method,
    credentials: "omit",
    headers: { Accept: "application/json" },
  });
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(
      (data && ((data.data && data.data.message) || data.error)) ||
        `HTTP ${response.status}`,
    );
  }
  return data;
}

const callAsEditor = ({ route, ...options }) =>
  callSitePluginRoute(route, options);

/**
 * What modelContext.registerTool takes for one plugin tool, or null when the
 * entry isn't one.
 * @param {Object} tool one entry of the contributions' webmcp list
 * @param {Object} how { call, askPerson, still } still() is false once the tool
 *   was withdrawn: a question left open then sends nothing
 */
export function pluginTool(
  tool,
  { call, askPerson = ask, still = () => true },
) {
  if (
    !tool ||
    !NAME.test(String(tool.name)) ||
    ![0, 1, 2].includes(tool.tier) ||
    !tool.inputs ||
    !tool.inputSchema
  ) {
    return null;
  }
  return {
    name: tool.name,
    title: tool.title,
    description: tool.description,
    inputSchema: tool.inputSchema,
    annotations: {
      readOnlyHint: tool.tier < 2,
      untrustedContentHint: !!(
        tool.annotations && tool.annotations.untrustedContentHint
      ),
      ...(tool.tier === 2
        ? { destructiveHint: tool.destructive === true }
        : {}),
    },
    execute: async (sent) => {
      const input = pick(tool, sent);
      const missing = (tool.inputSchema.required || []).filter(
        (name) => !Object.hasOwn(input, name) || input[name] === "",
      );
      if (missing.length) {
        return JSON.stringify({ error: `Missing: ${missing.join(", ")}.` });
      }
      try {
        const request = requestFor(tool, input);
        if (tool.tier === 2) {
          const yes = await askPerson(confirmationFor(tool, input));
          if (!yes || !still()) {
            return JSON.stringify({
              refused: true,
              error: "The person did not allow this. Nothing was changed.",
            });
          }
        }
        return JSON.stringify((await call(request)) ?? {});
      } catch (e) {
        return JSON.stringify({ error: String((e && e.message) || e) });
      }
    },
  };
}

/** The public list the page names (tier 0), or [] when it names none. */
async function visitorTools() {
  const meta = globalThis.document.querySelector(
    'meta[name="hax-plugin-webmcp"]',
  );
  if (!meta) {
    return [];
  }
  const url = new URL(
    meta.getAttribute("content") || "",
    globalThis.document.baseURI,
  );
  if (url.origin !== globalThis.location.origin) {
    return [];
  }
  const response = await globalThis.fetch(url.href, { credentials: "omit" });
  const data = response.ok ? await response.json() : null;
  return ((data && data.tools) || []).filter((tool) => tool.tier === 0);
}

// The store knows someone is signed in a moment before the site API has their
// token. A list asked for in between is refused, and the editor would have no
// plugin tools until the next page load (haxtheweb/issues#3596).
const TOKEN_CHECK_MS = 100;
const TOKEN_CHECKS = 150;
async function hasToken(still) {
  for (let i = 0; i < TOKEN_CHECKS && still(); i++) {
    if (getSiteApiJwt() !== "") {
      return true;
    }
    await new Promise((resolve) => setTimeout(resolve, TOKEN_CHECK_MS));
  }
  return false;
}

/** Every tier, from the list the editor's own credentials get. */
async function editorTools(still) {
  if (!(await hasToken(still))) {
    return [];
  }
  const answer = await callSitePluginRoute("contributions");
  return (answer && answer.data && answer.data.webmcp) || [];
}

/**
 * Register the site's plugin tools for whoever is here, and keep that right.
 * Returns a function that withdraws them and stops.
 * @param {Object} store the HAXcms site store
 */
export function initPluginWebMCP(store) {
  const modelContext =
    globalThis.document && globalThis.document.modelContext
      ? globalThis.document.modelContext
      : null;
  if (!modelContext || typeof modelContext.registerTool !== "function") {
    return () => {};
  }
  let controller = null;
  let who = "";
  const withdraw = () => {
    if (controller) {
      controller.abort();
      controller = null;
    }
  };
  const register = async () => {
    withdraw();
    if (who === "") {
      return;
    }
    const mine = new AbortController();
    controller = mine;
    const editor = who.startsWith("editor");
    let tools = [];
    try {
      tools = await (editor
        ? editorTools(() => !mine.signal.aborted)
        : visitorTools());
    } catch {
      // no plugins here, or not someone who can edit this site
      tools = [];
    }
    tools.forEach((entry) => {
      // someone signed out, or a plugin was turned off, while it loaded
      const tool = mine.signal.aborted
        ? null
        : pluginTool(entry, {
            call: editor ? callAsEditor : callAsVisitor,
            still: () => !mine.signal.aborted,
          });
      if (tool) {
        try {
          modelContext.registerTool(tool, { signal: mine.signal });
        } catch {
          // an agent-side failure must never break the site
        }
      }
    });
  };
  const dispose = autorun(() => {
    const manifest = toJS(store.manifest);
    const site =
      manifest && Array.isArray(manifest.items) ? manifest.id || "site" : "";
    let next = "";
    if (site && store.isLoggedIn) {
      next = `editor ${site}`;
    } else if (site && !isPrivateSite(manifest)) {
      next = `visitor ${site}`;
    }
    if (next !== who) {
      who = next;
      register();
    }
  });
  globalThis.addEventListener(PLUGINS_CHANGED, register);
  return () => {
    globalThis.removeEventListener(PLUGINS_CHANGED, register);
    dispose();
    who = "";
    withdraw();
  };
}
