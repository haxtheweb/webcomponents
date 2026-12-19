/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 *
 * The HAXcms template provider (haxtheweb/issues#3052): HAXStore's saved
 * templates kept as `template` entity records through the site API,
 * /x/api/v1/entities/template (json-outline-schema ENTITIES.md#routes).
 *
 * - "user" is My templates, kept at the HAXcms level; "site" is This site,
 *   kept in the site's public _config and cloned and published with it.
 * - A host whose user scope is one folder for every user (HAXiam, until
 *   haxtheweb/issues#2479) refuses scope=user, so only This site is offered
 *   there and one person's templates never show up as another's.
 * - Lists never carry HTML; a template's content is fetched when it is
 *   previewed or inserted.
 * - A template can carry the site files it uses (haxtheweb/issues#3499):
 *   carryFiles() copies them next to it, and use() copies them into this
 *   site and answers the content with any moved file's references rewritten.
 *   A backend without those routes still keeps and inserts templates.
 */
import { MicroFrontendRegistry } from "@haxtheweb/micro-frontend-registry/micro-frontend-registry.js";
import { waitForHAXCMSSiteApiRegistryReady } from "./haxcms-site-api-registry.js";

export const TEMPLATE_OPERATIONS = {
  list: "@site/listEntityRecords",
  create: "@site/createEntityRecord",
  load: "@site/getEntityRecord",
  save: "@site/saveEntityRecord",
  remove: "@site/deleteEntityRecord",
};
// optional: a backend without them keeps templates without their files
export const TEMPLATE_FILE_OPERATIONS = {
  carry: "@site/carryTemplateFiles",
  use: "@site/useTemplate",
};
const TYPE = "template";
// the order scopes are offered in: the first is the default
const SCOPES = ["user", "site"];

function has(name) {
  return (
    !!MicroFrontendRegistry &&
    typeof MicroFrontendRegistry.has === "function" &&
    MicroFrontendRegistry.has(name)
  );
}

function hasOperations() {
  return Object.values(TEMPLATE_OPERATIONS).every(has);
}

/**
 * True when this site's backend can keep templates (an editor on a HAXcms
 * server that has the entity routes)
 * @returns {Promise<boolean>}
 */
export async function siteTemplatesAvailable() {
  try {
    await waitForHAXCMSSiteApiRegistryReady();
  } catch {
    return false;
  }
  return hasOperations();
}

function failure(response, fallback) {
  const body = response && response.body ? response.body : null;
  const data =
    body && body.data && typeof body.data === "object" ? body.data : {};
  const error = new Error(
    (response && response.message) || data.message || fallback,
  );
  error.status = response && response.status ? response.status : 0;
  error.reason = typeof data.reason === "string" ? data.reason : "";
  return error;
}

// one call to a site route; resolves with its data or rejects with a
// displayable Error
async function call(operation, params, scope, fallback) {
  const query = scope ? `?scope=${encodeURIComponent(scope)}` : "";
  const response = await MicroFrontendRegistry.call(
    operation,
    params,
    null,
    null,
    // GET carries the scope in params; the other methods send params as
    // the JSON body, which only takes the record, so scope rides the address
    params && params.__get ? "" : query,
  );
  const status =
    response && typeof response.status === "number" ? response.status : 0;
  if (status >= 200 && status < 300 && response.data !== null) {
    return response.data;
  }
  throw failure(response, fallback);
}

function getParams(params, scope) {
  // __get only tells call() where the scope goes; never sent
  const out = Object.assign({ type: TYPE, scope }, params);
  Object.defineProperty(out, "__get", { value: true, enumerable: false });
  return out;
}

/**
 * Make the provider HAXStore.registerTemplateProvider() takes.
 * @param {Object} labels { user, site }: what each scope is called
 * @param {Object} messages { failed }: fallback error text
 */
export function createSiteTemplateProvider(labels = {}, messages = {}) {
  const failed = messages.failed || "The site didn't answer";
  let scopesPromise = null;
  // the list each scope gave while scopes() asked whether it is kept here;
  // the first list() uses it instead of asking the same thing again
  // (haxtheweb/issues#3542 J1: two requests per scope on every load)
  let firstLists = {};
  const provider = {
    /**
     * Where a template can be kept here. My templates is offered only when
     * this host keeps one per user (asked once).
     */
    scopes() {
      if (!scopesPromise) {
        scopesPromise = (async () => {
          const found = [];
          // the host says its user scope is shared (HAXiam, until
          // haxtheweb/issues#2479): don't ask for scope=user at all, so
          // the editor never logs a 400 for it (haxtheweb/issues#3508)
          const settings = globalThis.appSettings;
          const sharedUserScope =
            settings && typeof settings === "object"
              ? settings.sharedUserScope === true
              : false;
          for (const scope of SCOPES) {
            if (scope === "user" && sharedUserScope) {
              continue;
            }
            try {
              firstLists[scope] = await call(
                TEMPLATE_OPERATIONS.list,
                getParams({ limit: 500 }, scope),
                scope,
                failed,
              );
              found.push({ scope, label: labels[scope] || scope });
            } catch (e) {
              // scope-not-allowed: this host doesn't keep that scope
              if (e.reason !== "scope-not-allowed") {
                scopesPromise = null;
                throw e;
              }
            }
          }
          return found;
        })();
      }
      return scopesPromise;
    },
    /** Every saved template, without its HTML, with the scope it is in */
    async list() {
      const scopes = await provider.scopes();
      const lists = await Promise.all(
        scopes.map(async ({ scope }) => {
          const kept = firstLists[scope];
          delete firstLists[scope];
          const data =
            kept ||
            (await call(
              TEMPLATE_OPERATIONS.list,
              getParams({ limit: 500 }, scope),
              scope,
              failed,
            ));
          return (data.items || []).map((item) => ({
            id: item.id,
            scope,
            title: item.title,
            metadata: item.metadata || {},
          }));
        }),
      );
      return lists.flat();
    },
    /** One template's HTML */
    async load(scope, id) {
      const record = await call(
        TEMPLATE_OPERATIONS.load,
        getParams({ key: id }, scope),
        scope,
        failed,
      );
      return typeof record.content === "string" ? record.content : "";
    },
    /** A new template; the backend names it and sanitizes its HTML */
    async save({ scope, title, metadata, content }) {
      firstLists = {};
      return call(
        TEMPLATE_OPERATIONS.create,
        { type: TYPE, title, metadata: metadata || {}, content: content || "" },
        scope,
        failed,
      );
    },
    /** A new name; everything else is saved as it was */
    async rename(scope, id, title) {
      firstLists = {};
      const record = await call(
        TEMPLATE_OPERATIONS.load,
        getParams({ key: id }, scope),
        scope,
        failed,
      );
      return call(
        TEMPLATE_OPERATIONS.save,
        {
          type: TYPE,
          key: id,
          title,
          order: record.order || 0,
          metadata: record.metadata || {},
          content: typeof record.content === "string" ? record.content : "",
        },
        scope,
        failed,
      );
    },
    /**
     * New blocks for a saved template; its name, order and the rest of its
     * details stay. The backend sanitizes the HTML.
     */
    async update(scope, id, { content, metadata } = {}) {
      firstLists = {};
      const record = await call(
        TEMPLATE_OPERATIONS.load,
        getParams({ key: id }, scope),
        scope,
        failed,
      );
      return call(
        TEMPLATE_OPERATIONS.save,
        {
          type: TYPE,
          key: id,
          title: record.title,
          order: record.order || 0,
          metadata: Object.assign({}, record.metadata || {}, metadata || {}),
          content: typeof content === "string" ? content : "",
        },
        scope,
        failed,
      );
    },
    async remove(scope, id) {
      firstLists = {};
      await call(
        TEMPLATE_OPERATIONS.remove,
        { type: TYPE, key: id },
        scope,
        failed,
      );
    },
    /** True when this backend can keep the files a template uses */
    carriesFiles() {
      return Object.values(TEMPLATE_FILE_OPERATIONS).every(has);
    },
    /**
     * Copy the site files a saved template uses next to it
     * @returns {Promise<Array>} [{ path, size }]
     */
    async carryFiles(scope, id) {
      const data = await call(
        TEMPLATE_FILE_OPERATIONS.carry,
        { key: id },
        scope,
        failed,
      );
      return Array.isArray(data.files) ? data.files : [];
    },
    /**
     * A template's HTML ready for this site: the files it carries are
     * copied into files/ and references to any that moved are rewritten
     * @returns {Promise<{content: String, files: Array}>}
     */
    async use(scope, id) {
      const data = await call(
        TEMPLATE_FILE_OPERATIONS.use,
        { key: id },
        scope,
        failed,
      );
      return {
        content: typeof data.content === "string" ? data.content : "",
        files: Array.isArray(data.files) ? data.files : [],
      };
    },
  };
  return provider;
}

// site files a template's HTML points at: files/<path> in attribute values
// and srcset candidates (the same rule the backends keep when they carry
// them, haxtheweb/issues#3499)
function referencedFiles(content) {
  const found = [];
  const seen = new Set();
  const add = (value) => {
    const path = String(value || "")
      .trim()
      .replace(/^\.\//, "");
    if (!path.startsWith("files/") || path.includes("..") || seen.has(path)) {
      return;
    }
    seen.add(path);
    found.push(path);
  };
  const values = /=\s*(?:"([^"]*)"|'([^']*)')/g;
  let match;
  while ((match = values.exec(String(content || ""))) !== null) {
    const value = match[1] ?? match[2] ?? "";
    value.split(",").forEach((part) => add(part.trim().split(/\s+/)[0]));
  }
  return found;
}

/**
 * Load the demo's templates: the same layout a HAXcms site keeps them in,
 * _config/entities/templates.json and _config/templates/<id>.html, read as
 * static files. Nothing found is an empty list.
 * @param {String} base address of the site's folder ("" for relative)
 */
export async function fetchDemoTemplates(base = "") {
  try {
    const response = await fetch(`${base}_config/entities/templates.json`);
    if (!response.ok) {
      return [];
    }
    const index = await response.json();
    const items = Array.isArray(index && index.items) ? index.items : [];
    const records = await Promise.all(
      items
        .filter(
          (item) =>
            item &&
            typeof item.id === "string" &&
            /^[a-z0-9-]+$/.test(item.id) &&
            typeof item.title === "string",
        )
        .map(async (item) => {
          const html = await fetch(`${base}_config/templates/${item.id}.html`);
          return {
            id: item.id,
            title: item.title,
            metadata: item.metadata || {},
            content: html.ok ? await html.text() : "",
          };
        }),
    );
    return records;
  } catch {
    return [];
  }
}

/**
 * A provider that keeps templates in memory for this visit only. For the
 * HAXcms demo (globalThis.HAXCMSContext === "demo"), whose backend serves
 * static fixtures and can't store anything, so the save / list / preview /
 * insert / rename / delete flow can still be tried and reviewed there.
 * Carrying files is shown the same way: the files a template points at are
 * listed on it, and using it finds them already in place (one demo site).
 * @param {String} label what the one scope is called
 * @param {Array} seed templates the demo starts with ({ id, title, metadata, content })
 */
export function createMemoryTemplateProvider(label = "This demo", seed = []) {
  const records = new Map();
  let next = 1;
  (Array.isArray(seed) ? seed : []).forEach((item) => {
    if (item && typeof item.id === "string") {
      records.set(item.id, {
        id: item.id,
        title: item.title || item.id,
        metadata: Object.assign({}, item.metadata || {}),
        content: item.content || "",
      });
    }
  });
  const find = (id) => {
    const record = records.get(id);
    if (!record) {
      throw new Error(`No template ${id}`);
    }
    return record;
  };
  return {
    async scopes() {
      return [{ scope: "site", label }];
    },
    async list() {
      return Array.from(records.values()).map(({ id, title, metadata }) => ({
        id,
        scope: "site",
        title,
        metadata: Object.assign({}, metadata),
      }));
    },
    async load(_scope, id) {
      return find(id).content;
    },
    async save({ title, metadata, content }) {
      const id = `template-demo-${next++}`;
      const kept = Object.assign({}, metadata || {});
      // like the backends: a new template never takes its file list as sent
      delete kept.files;
      const record = {
        id,
        title,
        metadata: kept,
        content: content || "",
      };
      records.set(id, record);
      return Object.assign({}, record);
    },
    async rename(_scope, id, title) {
      const record = find(id);
      record.title = title;
      return Object.assign({}, record);
    },
    async update(_scope, id, { content, metadata } = {}) {
      const record = find(id);
      record.content = typeof content === "string" ? content : "";
      record.metadata = Object.assign({}, record.metadata, metadata || {});
      return Object.assign({}, record);
    },
    async remove(_scope, id) {
      records.delete(id);
    },
    carriesFiles() {
      return true;
    },
    async carryFiles(_scope, id) {
      const record = find(id);
      const files = referencedFiles(record.content).map((path) => ({
        path,
        size: 0,
      }));
      record.metadata = Object.assign({}, record.metadata, { files });
      return files;
    },
    async use(_scope, id) {
      const record = find(id);
      const files = Array.isArray(record.metadata.files)
        ? record.metadata.files
        : [];
      return {
        content: record.content,
        files: files.map((file) => ({
          from: file.path,
          to: file.path,
          copied: false,
        })),
      };
    },
  };
}
