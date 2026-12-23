/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 *
 * DesignSystemTemplates.js
 * ------------------------
 * One publishing path for the templates a design system ships
 * (haxtheweb/issues#3040). A design system names its template list when it
 * registers with the DesignSystemManager:
 *
 *   manager.addDesignSystem({
 *     name: "patternfly",
 *     ...
 *     templates: {
 *       importer: () => import("./PatternflyTemplates.js"),
 *       exportName: "patternflyTemplates", // an array, or a function returning one
 *     },
 *   });
 *
 * Each template uses the DDD pattern entry shape (see DDDPatternLibrary.js):
 *   { id, title, description, components: [tag, ...], html,
 *     hax: { publish: "stax-page" | "stax-area", templateType: "page" | "area" } }
 *
 * Rules this module keeps:
 *  - A template is listed only while its design system is active, or a
 *    dialect of it is (DesignSystemManager.isActiveCompatible). Switching to
 *    an unrelated system takes its templates back out of the editor.
 *  - Every component a template names must be HAX-capable, so what it
 *    inserts stays editable in HAX; templates naming anything else are left
 *    out and reported as gaps.
 *  - Every tag in the recipe must be one it names in `components`, so the
 *    capability gate sees the whole recipe.
 *  - Block templates honour platformAllows("blockTemplates") and page
 *    templates platformAllows("pageTemplates").
 *  - Nothing loads outside the HAX editor: the template lists are dynamic
 *    imports pulled in only once a HAX store exists.
 */
import { HAX_CAPABILITY } from "./DDDPatternLibrary.js";

/** prefix for the haxsgId of every stax this module registers */
export const DESIGN_SYSTEM_STAX_PREFIX = "design-system:";

/**
 * HTML tags a recipe may use without listing them as components: the
 * text-level and structural markup HAX authors with its own editor.
 */
const PLAIN_HTML_TAGS = new Set([
  "a",
  "b",
  "blockquote",
  "br",
  "code",
  "div",
  "em",
  "figcaption",
  "figure",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "hr",
  "i",
  "li",
  "mark",
  "ol",
  "p",
  "span",
  "strong",
  "sub",
  "sup",
  "table",
  "tbody",
  "td",
  "th",
  "thead",
  "tr",
  "u",
  "ul",
]);

/**
 * Stable id for a design system template, used for de-duplication in the
 * store and to find the stax again when the system stops being active.
 * @param {string} systemName
 * @param {string} templateId
 * @returns {string}
 */
export function designSystemStaxId(systemName, templateId) {
  return `${DESIGN_SYSTEM_STAX_PREFIX}${systemName}:${templateId}`;
}

/**
 * Every tag name used in a recipe, lower case, in order of first use.
 * @param {string} html
 * @returns {string[]}
 */
export function recipeTags(html) {
  const tags = [];
  const pattern = /<([a-zA-Z][a-zA-Z0-9-]*)/g;
  let match = pattern.exec(html || "");
  while (match) {
    const tag = match[1].toLowerCase();
    if (!tags.includes(tag)) {
      tags.push(tag);
    }
    match = pattern.exec(html || "");
  }
  return tags;
}

/**
 * Custom element tags a recipe uses but does not list in `components`.
 * @param {object} template
 * @returns {string[]}
 */
export function unlistedRecipeTags(template) {
  const listed = template.components || [];
  return recipeTags(template.html).filter(
    (tag) => !PLAIN_HTML_TAGS.has(tag) && !listed.includes(tag),
  );
}

/**
 * Whether a tag is known to be HAX-capable. The DDD capability table is
 * checked first; a tag it doesn't mention passes when the HAX store has a
 * schema for it (a bridge's own HAX-capable element).
 * @param {string} tag
 * @param {object} [store] HaxStore instance
 * @returns {boolean}
 */
export function isHaxCapable(tag, store) {
  if (HAX_CAPABILITY[tag] === true) {
    return true;
  }
  if (HAX_CAPABILITY[tag] === false) {
    return false;
  }
  return !!(store && store.elementList && store.elementList[tag]);
}

/**
 * Why a template can't be published, or null when it can.
 * @param {object} template
 * @param {object} [store] HaxStore instance
 * @returns {{reason: string, components: string[]}|null}
 */
export function templateGap(template, store) {
  const unlisted = unlistedRecipeTags(template);
  if (unlisted.length > 0) {
    return {
      reason: "recipe uses tags it does not list as components",
      components: unlisted,
    };
  }
  const notCapable = (template.components || []).filter(
    (tag) => !isHaxCapable(tag, store),
  );
  if (notCapable.length > 0) {
    return {
      reason: "non-HAX-capable component referenced",
      components: notCapable,
    };
  }
  return null;
}

const loadedTemplateLists = {};

/**
 * Load the template list a design system registered (cached per system).
 * @param {object} system the registered design system object
 * @returns {Promise<object[]>}
 */
export async function loadSystemTemplates(system) {
  if (!system || !system.templates) {
    return [];
  }
  if (loadedTemplateLists[system.name]) {
    return loadedTemplateLists[system.name];
  }
  const source = system.templates;
  let list = [];
  try {
    if (Array.isArray(source)) {
      list = source;
    } else if (typeof source.importer === "function") {
      const mod = await source.importer();
      const value = source.exportName ? mod[source.exportName] : mod.default;
      list = typeof value === "function" ? await value() : value;
    }
  } catch (e) {
    console.warn(e);
    list = [];
  }
  loadedTemplateLists[system.name] = Array.isArray(list) ? list : [];
  return loadedTemplateLists[system.name];
}

/**
 * The stax details shape for a design system template.
 * @param {object} template
 * @param {object} system
 * @returns {object}
 */
function buildStaxDetails(template, system) {
  const source = system.title || system.name;
  return {
    title: template.title,
    image: "",
    author: source,
    description: template.description,
    status: "available",
    rating: "0",
    tags: ["design-system", system.name, template.hax.templateType],
    templateType: template.hax.templateType,
    // the Templates tab marks where a template came from (#3052)
    source: source,
    designSystem: system.name,
    haxsgId: designSystemStaxId(system.name, template.id),
  };
}

/**
 * Take design system stax back out of the store when their system is no
 * longer compatible with the active one.
 * @param {object} store HaxStore instance
 * @param {string[]} keepSystems names of systems whose templates stay
 * @returns {string[]} the haxsgIds removed
 */
export function removeIncompatibleTemplates(store, keepSystems) {
  const removed = [];
  if (!store || !Array.isArray(store.staxList)) {
    return removed;
  }
  const kept = store.staxList.filter((stax) => {
    const details = stax && stax.details;
    if (!details || !details.designSystem) {
      return true;
    }
    if (keepSystems.includes(details.designSystem)) {
      return true;
    }
    removed.push(details.haxsgId);
    return false;
  });
  if (removed.length > 0) {
    kept.forEach((stax, index) => {
      stax.index = index;
    });
    store.staxList = kept;
    if (typeof store.write === "function") {
      store.write("staxList", store.staxList, store);
    }
  }
  return removed;
}

/** How many blocks a template's HTML has at its top level (parsed inert). */
function topLevelCount(html) {
  const doc = new globalThis.DOMParser().parseFromString(
    String(html || ""),
    "text/html",
  );
  return Math.max(1, doc.body.children.length);
}

/**
 * Register one template as a stax with the store.
 * @param {object} store HaxStore instance
 * @param {object} template
 * @param {object} system
 * @returns {Promise<boolean>} whether it was registered
 */
async function registerTemplate(store, template, system) {
  if (!globalThis.document || typeof store.htmlToHaxElements !== "function") {
    return false;
  }
  let staxElements = [];
  try {
    staxElements = await store.htmlToHaxElements(template.html);
  } catch {
    return false;
  }
  // a block the store doesn't know yet is dropped from the answer. The
  // template waits for the blocks to load (a later sync) rather than being
  // offered with pieces missing (haxtheweb/issues#3559 S95)
  if (!staxElements || staxElements.length < topLevelCount(template.html)) {
    return false;
  }
  const staxEl = globalThis.document.createElement("hax-stax");
  staxEl.data = {
    details: buildStaxDetails(template, system),
    stax: staxElements,
  };
  store.appendChild(staxEl);
  return true;
}

/**
 * Bring the store's design system templates in line with the active design
 * system: remove those of systems no longer compatible, add those of the
 * active system and every system it extends.
 * @param {object} store HaxStore instance
 * @param {object} manager DesignSystemManager instance
 * @returns {Promise<{registered: string[], removed: string[], skipped: object[], gaps: object[]}>}
 */
export async function syncDesignSystemTemplates(store, manager) {
  const result = { registered: [], removed: [], skipped: [], gaps: [] };
  if (!store || !manager) {
    return result;
  }
  const chain =
    manager.active && typeof manager.systemChain === "function"
      ? manager.systemChain(manager.active)
      : [];
  const compatible = chain.map((system) => system.name);
  result.removed = removeIncompatibleTemplates(store, compatible);
  const allow = {
    area: store.platformAllows ? store.platformAllows("blockTemplates") : true,
    page: store.platformAllows ? store.platformAllows("pageTemplates") : true,
  };
  const present = new Set(
    (store.staxList || [])
      .map((stax) => stax && stax.details && stax.details.haxsgId)
      .filter(Boolean),
  );
  for (const system of chain) {
    const templates = await loadSystemTemplates(system);
    for (const template of templates) {
      const id = designSystemStaxId(system.name, template.id);
      const publish = template.hax && template.hax.publish;
      if (publish !== "stax-page" && publish !== "stax-area") {
        continue;
      }
      if (present.has(id)) {
        continue;
      }
      const gap = templateGap(template, store);
      if (gap) {
        result.gaps.push({ id, title: template.title, ...gap });
        continue;
      }
      const type = publish === "stax-page" ? "page" : "area";
      if (!allow[type]) {
        result.skipped.push({
          id,
          reason: `${type === "page" ? "pageTemplates" : "blockTemplates"} not allowed on this platform`,
        });
        continue;
      }
      if (await registerTemplate(store, template, system)) {
        present.add(id);
        result.registered.push(id);
      }
    }
  }
  return result;
}

/**
 * Keep the editor's templates in step with the active design system from
 * now on. Safe to call more than once; syncs run one after another.
 * @returns {void}
 */
export function activateDesignSystemTemplates() {
  if (globalThis.__designSystemTemplatesActive) {
    return;
  }
  globalThis.__designSystemTemplatesActive = true;
  let queue = Promise.resolve();
  const sync = () => {
    queue = queue.then(() => {
      const store = globalThis.HaxStore && globalThis.HaxStore.instance;
      const manager =
        globalThis.DesignSystemManager &&
        globalThis.DesignSystemManager.instance;
      if (!store || !manager) {
        return null;
      }
      return syncDesignSystemTemplates(store, manager).catch((e) => {
        console.warn(e);
      });
    });
    return queue;
  };
  sync();
  if (globalThis.addEventListener) {
    globalThis.addEventListener("hax-store-ready", sync);
    // the site's blocks are known once its app store answers, and the rest
    // once they have loaded
    globalThis.addEventListener("hax-store-app-store-loaded", sync);
    globalThis.addEventListener("hax-store-blocks-loaded", sync);
    globalThis.addEventListener("design-system-active-changed", sync);
  }
}
