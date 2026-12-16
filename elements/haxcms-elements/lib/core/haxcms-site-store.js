/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import {
  observable,
  makeObservable,
  computed,
  autorun,
  toJS,
  configure,
} from "mobx";
import { varExists, varGet } from "@haxtheweb/utils/lib/object-path.js";
import { localStorageGet } from "@haxtheweb/utils/lib/storage.js";
import {
  readPreference,
  onPreferenceChanged,
} from "@haxtheweb/utils/lib/user-preferences.js";
import { JsonOutlineSchema } from "@haxtheweb/json-outline-schema/json-outline-schema.js";
import { DeviceDetails } from "@haxtheweb/replace-tag/lib/PerformanceDetect.js";
import { SimpleIconsetStore } from "@haxtheweb/simple-icon/lib/simple-iconset.js";
import { parsePreviewFrameName } from "./utils/HAXCMSPreview.js";
import { fetchRegionRecords } from "./utils/site-regions.js";
import { I18NManagerStore } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";
// the Future Traveler's era: shared across hax.cloud sites, shown as the
// tab's icon, and announced so the sounds below follow it
import "@haxtheweb/hax-network-bar/lib/hax-traveler-era.js";
// HAX's sounds: the Future Traveler's era makes them, today included
// (lib/core/ui/haxcms-goggles-eras.js), loaded once when wanted
let eraSoundsLoading = null;
const eraSounds = () =>
  eraSoundsLoading ||
  (eraSoundsLoading = import("./ui/haxcms-goggles-eras.js"));
// the era the Future Traveler was left in (hax-future-traveler-mark)
const storedTravelerEra = () =>
  readPreference("hax.travelerEra", "now") || "now";
configure({ enforceActions: false }); // strict mode off
/**
 * A JSON Outline Schema item id (or parent) as a string: a whole number
 * becomes its decimal string (7 -> "7", 0 -> "0"); anything else (null, "",
 * strings, fractions, numbers past Number.MAX_SAFE_INTEGER) is returned
 * unchanged. The same rule as JSONOutlineSchema.normalizeOutlineId in
 * haxcms-nodejs and haxcms-php, which apply it when they load site.json.
 */
export function normalizeOutlineId(value) {
  if (Number.isSafeInteger(value)) {
    // String(-0) is "0"
    return String(value);
  }
  return value;
}
/**
 * The ids of a manifest's items in outline order, the way the site store has
 * always ordered them, without building any DOM (haxtheweb/issues#3431: a
 * server render has no DOM to build it in).
 *
 * The store used to turn the items into a <ul>/<li> tree with
 * JsonOutlineSchema.itemsToNodes and read it back with nodesToItems. This
 * keeps that exact result:
 * - the tree comes from JsonOutlineSchema's own unflattenItems, so items are
 *   sorted by order within each level, their order is renumbered 0..n there,
 *   and each parent gets its children array, as before;
 * - the walk is depth first, a parent before its children, as reading the
 *   tree back was; items no top-level page reaches (orphans, cycles) are
 *   left out, as before;
 * - ids come back as they did through the data-jos-id attribute: as strings,
 *   and an empty id as one that matches no item (OUTLINE_NO_ID).
 * @param {Array} items manifest items (mutated as described above)
 * @returns {Array<string|symbol>} ids in order
 */
/**
 * Mark the page light or dark from the site's own choice: always one of
 * body.dark-mode / body.light-mode, so a light site stays light when the
 * system is dark (DDDGlobalStyles sets color-scheme from them)
 * @param {boolean} dark
 */
export function applySiteColorScheme(dark) {
  const body = globalThis.document && globalThis.document.body;
  if (body) {
    body.classList.toggle("dark-mode", !!dark);
    body.classList.toggle("light-mode", !dark);
  }
}
export const OUTLINE_NO_ID = Symbol("outline item with an empty id");
export function outlineOrderIds(items) {
  const tree = JsonOutlineSchema.prototype.unflattenItems.call(
    JsonOutlineSchema.prototype,
    items,
  );
  const ids = [];
  const walk = (level) => {
    for (let i in level) {
      const id = String(level[i].id);
      ids.push(id === "" ? OUTLINE_NO_ID : id);
      if (level[i].children && level[i].children.length > 0) {
        walk(level[i].children);
      }
    }
  };
  walk(tree);
  return ids;
}
// whether this browser remembers a sound setting
function hasStoredSoundPreference() {
  return typeof readPreference("hax.sound", null) === "boolean";
}

// the sound setting this browser remembers, or on unless on a phone
function getDefaultSoundStatus() {
  const saved = readPreference("hax.sound", null);
  return typeof saved === "boolean" ? saved : !DeviceDetails.mobileDevice();
}

/**
 * Whether a site shows the HAX network bar (haxtheweb/issues#3535): one site
 * setting, metadata.site.settings.networkBar, for every theme. Sites made
 * before it asked with the theme variable network: "hax", which still counts
 * while the setting is unset; the backends remove that variable when the
 * setting is turned off.
 * @param {Object} manifest site.json
 * @returns {Boolean}
 */
export function siteWantsNetworkBar(manifest) {
  const metadata = manifest && manifest.metadata ? manifest.metadata : null;
  const settings =
    metadata && metadata.site && metadata.site.settings
      ? metadata.site.settings
      : null;
  if (settings && typeof settings.networkBar === "boolean") {
    return settings.networkBar;
  }
  const theme = metadata && metadata.theme ? metadata.theme : null;
  return !!(theme && theme.variables && theme.variables.network === "hax");
}
export function iconFromPageType(type) {
  switch (type) {
    case "content":
      return "lrn:page";
    case "assessment":
      return "lrn:assessment";
    case "quiz":
      return "lrn:quiz";
    case "submission":
      return "icons:move-to-inbox";
    case "lesson":
      return "hax:lesson";
    case "module":
      return "hax:module";
    case "unit":
      return "hax:unit";
    case "task":
      return "hax:task";
    case "activity":
      return "hax:ticket";
    case "project":
      return "hax:bulletin-board";
    case "practice":
      return "hax:shovel";
    case "connection":
      return "courseicons:chem-connection";
    case "knowledge":
      return "courseicons:knowledge";
    case "strategy":
      return "courseicons:strategy";
    case "discuss":
      return "courseicons:strategy";
    case "listen":
      return "courseicons:listen";
    case "make":
      return "courseicons:strategy";
    case "observe":
      return "courseicons:strategy";
    case "present":
      return "courseicons:strategy";
    case "read":
      return "courseicons:strategy";
    case "reflect":
      return "courseicons:strategy";
    case "research":
      return "courseicons:strategy";
    case "watch":
      return "courseicons:strategy";
    case "write":
      return "lrn:write";
  }
  return "courseicons:learning-objectives";
}

class Store {
  constructor() {
    this.badDevice = false;
    // ids of pages whose order loadManifest renumbered (see there)
    this.renumberedOrderIds = new Set();
    this.internalRoutes = {
      "displays/search": {
        titleKey: "search",
        component: "site-search-route",
      },
      "displays/tags": {
        titleKey: "tags",
        component: "site-tags-route",
      },
      random: {
        titleKey: "random",
        component: "site-random-route",
      },
      home: {
        titleKey: "home",
        component: "site-home-route",
      },
      print: {
        titleKey: "print",
        component: "site-print-route",
      },
    };
    this.evaluatebadDevice();
    this.location = null;
    this.currentRouterLocation = {};
    this.appSettings = globalThis.appSettings || {};
    this.jwt = null;
    this.connectionValidated = false;
    this.soundStatus = getDefaultSoundStatus();
    // the person's choice, light or dark; with none, the system's
    const savedDark = readPreference("hax.darkMode", null);
    this.darkMode =
      typeof savedDark === "boolean"
        ? savedDark
        : !!(
            globalThis.matchMedia &&
            globalThis.matchMedia("(prefers-color-scheme: dark)").matches
          );
    // dark mode and sound are one setting for the dashboard and every
    // site: follow a change made elsewhere (another tab, Settings on this
    // browser). Clearing leaves this page as it is until the next visit.
    onPreferenceChanged("hax.darkMode", (v) => {
      if (typeof v === "boolean" && v !== this.darkMode) {
        this.darkMode = v;
      }
    });
    onPreferenceChanged("hax.sound", (v) => {
      if (typeof v === "boolean" && v !== this.soundStatus) {
        this.soundStatus = v;
      }
    });

    this.responsiveSize = "";
    // preview: an author who is logged in sees the site as a visitor would.
    // Login state does not change; only what is drawn does. A page loaded in
    // the preview frame (window name haxcms-preview-frame) starts in preview
    // and never loads the editor.
    this.previewMode = this.inPreviewFrame;
    // the page preview started on: it and its parents stay visible even if
    // unpublished. The frame gets it from its window name.
    this.previewKeepId = parsePreviewFrameName(globalThis.name).keepId;
    this.showAllThemes = false;
    this.setupSlots = {
      "haxcms-site-editor-ui-prefix-avatar": [],
      "haxcms-site-editor-ui-prefix-buttons": [],
      "haxcms-site-editor-ui-suffix-buttons": [],
      "haxcms-site-editor-ui-main-menu": [],
      "haxcms-site-editor-ui-topbar-character-button": [],
    };
    this.appReady = false;
    this.editMode = false;
    this.adminMode = false;
    this.trayStatus = "";
    this.manifest = null;
    // the site's region records (_config/entities/regions.json), loaded the
    // first time a theme's site-region asks; null until then
    this.regionRecords = null;
    // the region being edited in place, or null: one thing is editable at a
    // time, the page or one region
    this.regionEditing = null;
    // a region record to open where it shows ({ name, id, pageId }), asked for away
    // from the page (Appearance › Regions); the site-region drawing that
    // region on the page opens it, or it lapses
    this.regionEditRequest = null;
    this.pageAllowed = false;
    this.activeItemContent = "";
    // Theme Preview's Specimen page: drawn in the theme in place of the
    // page while true (never in edit mode); the page itself is untouched
    this.themePreviewSpecimen = false;
    this.themeElement = null;
    this.themeStyleElement = globalThis.document.createElement("style");
    this.themeStyleElement.id = "haxcms-theme-global-style-element";
    this.t = {
      close: "Close",
      search: "Search",
      contentTags: "Content tags",
      random: "Random page",
      homePage: "Home page",
      printPage: "Print page",
      pageNotFound: "Page not found",
    };
    // Store is not an element; register it against the shared haxcms namespace
    I18NManagerStore.registerLocalization({
      context: this,
      namespace: "haxcms",
      localesPath:
        new URL("../../locales/app-hax-top-bar.en.json", import.meta.url).href +
        "/../",
    });
    this.activeId = null;
    this.userData = {};
    this.cmsSiteEditor = {
      instance: null,
    };
    this.cmsSiteEditorBackend = {
      instance: null,
    };
    // the Outline Actions on the current page's row in the site menu, or null
    // when no menu shows that page (deeper than the menu goes, hidden from
    // it, or a theme without the menu)
    this.pageOperationsElement = null;
    // the Outline Actions the page itself offers when no menu row has them
    this.pageOperationsFallbackElement = null;
    this._registration = {}; // used for initial state registration as system setsup
    makeObservable(this, {
      location: observable.ref, // router location in url
      pageOperationsElement: observable.ref, // Outline Actions in the site menu
      currentRouterLocation: observable.ref,
      internalRoutes: observable, // internal routes to haxcms
      editMode: observable, // global editing state
      adminMode: observable, // global admin modal state
      trayStatus: observable, // tray status (collapsed/expanded)
      appSettings: observable, // global app settings object
      jwt: observable, // JSON Web Token
      connectionValidated: observable, // auth gate result from connectionTest
      userData: observable, // user data object for logged in users
      manifest: observable, // JOS / manifest
      activeItemContent: observable, // active site content, cleaned up
      themePreviewSpecimen: observable, // Theme Preview shows the Specimen page
      themeElement: observable, // theme element
      routerManifest: computed, // router mixed in manifest w/ routes / paths
      siteTitle: computed, // site title
      siteDescription: computed, // site description
      isLoggedIn: computed, // simple boolean for state so we can style based on logged in
      themeData: computed, // get the active theme from manifest + activeId
      regionData: computed, // get the active region data from manifest + activeId
      regionRecords: observable.ref, // region records from the site's _config (#3408)
      regionEditing: observable, // the region name being edited in place, or null
      regionEditRequest: observable.ref, // { name, id, pageId } to open where it shows
      entityData: computed, // get entity data from manifest
      homeLink: computed,
      activeId: observable, // this affects all state changes associated to activeItem
      activeItem: computed, // active item object
      activeItemFields: computed, // active item field values
      activeManifestIndex: computed, // active array index, used for pagination
      activeManifestIndexCounter: computed, // active array index counter, used for pagination
      activeTitle: computed, // active page title
      documentTitle: computed, // browser tab title, "Site | Page"
      activeTags: computed, // active page tags
      parentTitle: computed, // active page parent title
      ancestorTitle: computed, // active page ancestor title
      ancestorItem: computed, // active page ancestor
      pageCounter: computed, // current and total page count
      siblingsPrevNext: computed, // previous and next sibling items
      darkMode: observable, // dark mode pref
      responsiveSize: observable, // viewport size bucket from theme responsive utility
      showAllThemes: observable, // reveal hidden/terrible/legacy themes in theme pickers
      isMobile: computed, // derived mobile mode for store consumers
      previewMode: observable, // logged in, but drawing the site as a visitor sees it
      previewKeepId: observable, // page preview started on; stays visible if unpublished
      showUnpublished: computed, // logged in and not previewing
      soundStatus: observable, // toggle sounds on and off
      appReady: observable, // system is ready via firstUpdated of haxcms-site-builder
      badDevice: observable, // if we have a low performance device
      pageAllowed: observable, // if the page operations are allowed to be viewed
      platformConfig: computed,
    });
  }

  /**
   * entityData is pulled out of theme info
   */
  get entityData() {
    if (this.manifest && this.manifest.items) {
      let entityData = {};
      this.manifest.items.map((item) => {
        if (item.metadata) {
          entityData[item.id] = {
            id: item.id,
            title: item.title,
            color: item.metadata.color || null,
            icon: item.metadata.icon || null,
            type: item.metadata.entityType || "page",
          };
        }
      });
      return entityData;
    }
    return undefined;
  }

  /**
   * Load the site's region records once (haxtheweb/issues#3408); force
   * reloads them, after a region is saved. Resolves to the records.
   */
  /**
   * Open a region record where it shows: the theme's site-region for that
   * region takes the request once the page asked for is in view. A theme
   * that doesn't draw the region leaves it, and it lapses with a toast.
   * @param {Object} where { name, id, pageId }: the region, the record to
   *   start on (or null) and the page it is opened on (or null for any)
   * @param {string} lapsed what the toast says when nothing took it
   * @param {number} wait how long a site-region has to take it
   */
  requestRegionEdit(where, lapsed = "", wait = 6000) {
    const request = {
      name: where && where.name ? where.name : "",
      id: where && where.id ? where.id : null,
      pageId: where && where.pageId ? where.pageId : null,
    };
    this.regionEditRequest = request;
    clearTimeout(this.__regionEditLapse);
    this.__regionEditLapse = setTimeout(() => {
      if (this.regionEditRequest === request) {
        this.regionEditRequest = null;
        if (lapsed) {
          this.toast(lapsed, 5000, { hat: "error" });
        }
      }
    }, wait);
    return request;
  }

  loadRegionRecords(force = false) {
    if (!force && this.__regionRecordsLoad) {
      return this.__regionRecordsLoad;
    }
    this.__regionRecordsLoad = fetchRegionRecords().then((records) => {
      this.regionRecords = records;
      return records;
    });
    return this.__regionRecordsLoad;
  }

  /**
   * regionData is pulled out of theme info
   */
  get regionData() {
    // fallback juuuuust to be safe... this is also what we hand back when
    // there is no manifest yet, so consumers (site-region) always get a
    // region object to read keys from instead of undefined
    let regionData = {
      header: null,
      sidebarFirst: null,
      sidebarSecond: null,
      contentTop: null,
      contentBottom: null,
      footerPrimary: null,
      footerSecondary: null,
    };
    if (this.manifest) {
      // this is required so better be...
      if (varExists(this.manifest, "metadata.theme.regions")) {
        regionData = this.manifest.metadata.theme.regions;
      }
    }
    return regionData;
  }
  /**
   * Get a unique slug name / path based on existing slug, page data and if we are to automatically generate
   * @param {*} slug
   * @param {*} page
   * @param {*} pathAuto
   * @returns
   */
  getUniqueSlugName(slug, page = null, pathAuto = false) {
    let rSlug = slug;
    // check for pathauto setting and this having a parent
    if (page != null && page.parent != null && page.parent != "" && pathAuto) {
      let item = page;
      let pieces = [slug];
      while ((item = this.findItem(item.parent))) {
        let tmp = item.slug.split("/");
        pieces.unshift(tmp.pop());
      }
      slug = pieces.join("/");
      rSlug = slug;
    }
    let loop = 0;
    let ready = false;
    // while not ready, keep checking
    while (!ready) {
      ready = true;
      // loop through items
      for (let key in this.manifest.items) {
        let item = this.manifest.items[key];
        // if our slug matches an existing
        if (rSlug == item.slug) {
          // if we have a page, and it matches that, bail out cause we have it already
          if (page != null && item.id == page.id) {
            return rSlug;
          } else {
            // increment the number
            loop++;
            // append to the new slug
            rSlug = slug + "-" + loop;
            // force a new test
            ready = false;
          }
        }
      }
    }
    return rSlug
      .toLowerCase()
      .split(" ")
      .join("-")
      .replace(/[^0-9\-/a-z]/gi, "");
  }
  // see if this device is poor
  async evaluatebadDevice() {
    this.badDevice = await DeviceDetails.badDevice();
    if (this.badDevice && !hasStoredSoundPreference()) {
      this.soundStatus = false;
    }
  }

  /**
   * Play a HAX sound in the time period being worked in: the era the
   * Future Traveler is in (goggles on or off), today included, which plays
   * his own sounds. The era sounds load the first time one is wanted.
   * `era` plays it in that era instead (travel names the era being
   * arrived in).
   */
  playSound(sound, era) {
    if (this.soundStatus && this.appReady) {
      eraSounds()
        .then((m) => m.playHaxSound(sound, era))
        .catch((e) => console.warn(e));
    }
  }
  /**
   * Global toast bridge so we don't have to keep writing custom event
   */
  toast(
    message,
    duration = 2000,
    extras = {},
    classStyle = "capsule",
    closeText = this.t.close,
    eventCallback = null,
    slot = null,
  ) {
    if (this.appReady) {
      // gets it all the way to the top immediately
      globalThis.dispatchEvent(
        new CustomEvent("haxcms-toast-show", {
          bubbles: true,
          composed: true,
          cancelable: true,
          detail: {
            text: message,
            duration: duration,
            classStyle: classStyle,
            closeText: closeText,
            eventCallback: eventCallback,
            slot: slot,
            ...extras,
          },
        }),
      );
    }
  }
  /**
   * Load a manifest / site.json / JSON outline schema
   * and prep it for usage in HAXcms
   */
  async loadManifest(manifest, target = null) {
    // support a custom target or ensure event fires off window
    if (target == null && globalThis) {
      target = globalThis;
    }
    // @todo replace this with a schema version mapper
    if (varExists(manifest, "metadata.siteName")) {
      let git = varGet(manifest, "publishing.git", {});
      manifest.metadata.site = {
        name: manifest.metadata.siteName,
        git: git,
        created: manifest.metadata.created,
        updated: manifest.metadata.updated,
      };
      manifest.metadata.theme.variables = {
        image: manifest.metadata.image,
        icon: manifest.metadata.icon,
        hexCode: manifest.metadata.hexCode,
        cssVariable: manifest.metadata.cssVariable,
      };
      manifest.metadata.node = {
        dynamicElementLoader: manifest.metadata.dynamicElementLoader,
        fields: manifest.metadata.fields,
      };
      delete manifest.metadata.publishing;
      delete manifest.metadata.created;
      delete manifest.metadata.updated;
      delete manifest.metadata.siteName;
      delete manifest.metadata.image;
      delete manifest.metadata.icon;
      delete manifest.metadata.hexCode;
      delete manifest.metadata.cssVariable;
      delete manifest.metadata.dynamicElementLoader;
      delete manifest.metadata.fields;
    }
    // Ensure platform exists so platformConfig is never null downstream
    if (!manifest.metadata.platform) {
      manifest.metadata.platform = {};
    }

    // repair slug not being in earlier builds of json schema
    await manifest.items.forEach((item, index, array) => {
      // ids and parents are strings everywhere downstream (menus, routing,
      // outline-designer, the Save Outline payload): a hand-made site.json
      // can hold whole numbers, which the backends only rewrite on save
      if (item && typeof item === "object") {
        if ("id" in item) {
          item.id = normalizeOutlineId(item.id);
        }
        if ("parent" in item) {
          item.parent = normalizeOutlineId(item.parent);
        }
      }
      // if we did not have a slug, generate one off location
      if (!item.slug) {
        array[index].slug = item.location
          .replace("pages/", "")
          .replace("/index.html", "");
      }
      // we default published to true if not set
      // this avoids constantly checking downstream
      if (!Object.prototype.hasOwnProperty.call(item.metadata, "published")) {
        array[index].metadata.published = true;
      }
      // fix order typing
      array[index].order = Number(array[index].order);
      // we default locked to false if not set
      if (!Object.prototype.hasOwnProperty.call(item.metadata, "locked")) {
        array[index].metadata.locked = false;
      }
      // normalize parent to null if empty string or undefined
      if (array[index].parent === "" || array[index].parent === undefined) {
        array[index].parent = null;
      }
    });
    // the orders site.json holds, before outlineOrderIds renumbers each
    // sibling group 0..n-1 (it heals gaps and repeats in place)
    const savedOrders = new Map();
    manifest.items.forEach((item) => {
      if (item && item.id != null) {
        savedOrders.set(item.id, item.order);
      }
    });
    // outline order, computed without DOM so the store also loads on a
    // server (haxtheweb/issues#3431)
    const correctOrder = outlineOrderIds(manifest.items);
    // pages whose order the store just renumbered: the next outline save
    // writes their new order, so Save outline counts them as updated
    this.renumberedOrderIds = new Set();
    manifest.items.forEach((item) => {
      if (
        item &&
        savedOrders.has(item.id) &&
        savedOrders.get(item.id) !== item.order
      ) {
        this.renumberedOrderIds.add(item.id);
      }
    });
    let newItems = [];
    // build a new array in the correct order by pushing the old items around
    for (let key in correctOrder) {
      newItems.push(
        manifest.items.find((element) => {
          return element.id === correctOrder[key];
        }),
      );
    }
    // support for language being defined in the manifest of the site
    if (globalThis.document.documentElement && manifest.metadata.site.lang) {
      globalThis.document.documentElement.lang = manifest.metadata.site.lang;
      globalThis.dispatchEvent(
        new CustomEvent("languagechange", {
          detail: manifest.metadata.site.lang,
        }),
      );
    }
    manifest.items = newItems;
    this.manifest = manifest;
    target.dispatchEvent(
      new CustomEvent("json-outline-schema-changed", {
        bubbles: true,
        composed: true,
        cancelable: false,
        detail: manifest,
      }),
    );
    globalThis.dispatchEvent(
      new CustomEvent("haxcms-item-rebuild", {
        bubbles: true,
        composed: true,
        cancelable: false,
        detail: true,
      }),
    );
  }
  /**
   * Ensure there's a copy of the site-editor globally available
   */
  cmsSiteEditorAvailability() {
    // the preview frame shows the site as a visitor sees it: no editor
    if (this.inPreviewFrame) {
      return null;
    }

    if (!this.cmsSiteEditor.instance) {
      this.cmsSiteEditor.instance =
        globalThis.document.createElement("haxcms-site-editor");
    }
    return this.cmsSiteEditor.instance;
  }

  get processedItems() {
    return undefined;
  }
  /**
   * Get children given an item
   */
  getItemChildren(itemId) {
    if (this.manifest && this.manifest.items) {
      return this.manifest.items.filter((item) => item.parent === itemId);
    }
  }
  /**
   * Compute items leveraging the site query engine
   */
  _computeItems(start, end, parent, dynamicMethodology, _routerManifest) {
    if (_routerManifest) {
      let items = [];
      let data = [];
      let tmpItem;
      _routerManifest.items.forEach((element) => {
        // find top level parents
        if (!element.parent) {
          items.push(element);
        }
      });
      switch (dynamicMethodology) {
        case "parent":
          tmpItem = _routerManifest.items.find((d) => parent === d.id);
          // shift up 1 if we found something
          if (tmpItem) {
            parent = tmpItem.parent;
          }
          break;
        case "ancestor":
          tmpItem = _routerManifest.items.find((d) => parent === d.id);
          // walk back up to the root
          while (tmpItem && tmpItem.parent != null) {
            // take the parent object of this current item
            tmpItem = _routerManifest.items.find((i) => i.id == tmpItem.parent);
          }
          if (tmpItem) {
            parent = tmpItem.id;
          }
          break;
      }
      items.forEach((item, _i) => {
        this._spiderChildren(item, data, start, end, parent, false);
      });
      return data;
    }
  }
  /**
   * Recursively search through a data to find children
   * of a specified item.
   */
  _setChildren(item, data) {
    // find all children
    const children = data.filter((d) => item.id === d.parent);
    item.children = children;
    if (item.children.length > 0) {
      item.children.forEach((child) => {
        // recursively call itself
        this._setChildren(child, data);
      });
    }
  }
  /**
   * The manifest but with routing mixed in
   */
  get routerManifest() {
    const manifest = this.manifest;
    if (globalThis.document && globalThis.document.body) {
      globalThis.document.body.dispatchEvent(
        new CustomEvent("json-outline-schema-changed", {
          bubbles: true,
          composed: true,
          cancelable: false,
          detail: manifest,
        }),
      );
    }
    if (manifest && typeof manifest.items !== "undefined") {
      // O(n): one id -> item map for parents, one parent -> children map,
      // and a memoized published walk. The previous version ran find()/filter()
      // over the whole list for every item (O(n^2) or worse: ~97ms at 500
      // items). Output is identical: same new item objects, a fresh children
      // array on every item, first match wins for duplicate ids.
      const sourceById = new Map();
      for (let n = 0; n < manifest.items.length; n++) {
        const d = manifest.items[n];
        if (!sourceById.has(d.id)) {
          sourceById.set(d.id, d);
        }
      }
      let manifestItems = manifest.items.map((i) => {
        let parentLocation = null;
        let parentSlug = null;
        let parent = sourceById.get(i.parent);
        if (parent) {
          parentLocation = parent.location;
          parentSlug = parent.slug;
        }
        let metadata = i.metadata;
        let location = i.location;
        let slug = i.slug;
        // support generating page type for icon visualized
        // but default to icon it says if they defined one already
        if (metadata && metadata.pageType && !metadata.icon) {
          i.metadata.icon = iconFromPageType(metadata.pageType);
        }
        return Object.assign({}, i, {
          parentLocation: parentLocation,
          parentSlug: parentSlug,
          location: location,
          slug: slug,
          metadata: metadata,
        });
      });

      // build the children into a hierarchy too
      const childrenByParent = new Map();
      for (let n = 0; n < manifestItems.length; n++) {
        const item = manifestItems[n];
        let siblings = childrenByParent.get(item.parent);
        if (!siblings) {
          siblings = [];
          childrenByParent.set(item.parent, siblings);
        }
        siblings.push(item);
      }
      for (let n = 0; n < manifestItems.length; n++) {
        const item = manifestItems[n];
        const children = childrenByParent.get(item.id);
        item.children = children ? children.slice() : [];
      }

      /**
       * Publish Pages Option
       *
       * This option enables the notion of published and unpublished pages.
       * To enable this option set manifest.metadata.site.settings.publishPagesOn = true
       *
       * By default all pages will be published unless "metadata.published" is set to "true" on the
       * item.
       */
      if (
        varGet(manifest, "metadata.site.settings.publishPagesOn", true) === true
      ) {
        // hide unpublished items from visitors, and while previewing. The
        // page preview started on stays, with its parents, so its route
        // still resolves and it can still be looked at.
        if (!this.showUnpublished) {
          const itemById = new Map();
          for (let n = 0; n < manifestItems.length; n++) {
            if (!itemById.has(manifestItems[n].id)) {
              itemById.set(manifestItems[n].id, manifestItems[n]);
            }
          }
          const keep = {};
          if (this.previewMode && this.previewKeepId) {
            let current = itemById.get(this.previewKeepId);
            while (current && !keep[current.id]) {
              keep[current.id] = true;
              current = itemById.get(current.parent);
            }
          }
          const visible = new Map();
          // an item is shown when it and every ancestor are not explicitly
          // unpublished. An item without a metadata object is not explicitly
          // unpublished (issue #3077, bug 43).
          const isVisible = (item) => {
            const chain = [];
            let current = item;
            let result = true;
            while (current) {
              if (visible.has(current)) {
                result = visible.get(current);
                break;
              }
              if (current.metadata && current.metadata.published === false) {
                result = false;
                break;
              }
              // a malformed outline where an item is its own ancestor: stop
              if (chain.indexOf(current) !== -1) {
                break;
              }
              chain.push(current);
              current = itemById.get(current.parent);
            }
            for (let n = 0; n < chain.length; n++) {
              visible.set(chain[n], result);
            }
            return result;
          };
          manifestItems = manifestItems.filter(
            (i) => keep[i.id] || isVisible(i),
          );
        }
      }

      return Object.assign({}, manifest, {
        items: manifestItems,
      });
    }
    return undefined;
  }
  /**
   * Return the site title
   */
  get siteTitle() {
    if (this.manifest && this.manifest.title) {
      return this.manifest.title;
    }
    return "";
  }
  /**
   * Return the site description
   */
  get siteDescription() {
    if (this.manifest && this.manifest.description) {
      return this.manifest.description;
    }
    return "";
  }
  /**
   * Figure out the home page, lazily the 1st thing in the manifest
   */
  get homeLink() {
    // if we are on the homepage then load the first item in the manifest and set it active
    if (this.manifest) {
      const firstItem = this.manifest.items.find(
        (i) => typeof i.id !== "undefined",
      );
      if (firstItem) {
        return firstItem.slug;
      }
    }
    return "/";
  }
  /**
   * Get the active Item based on activeId
   */
  get activeItem() {
    let item = this.findItem(this.activeId);
    // test alternate routes bc we didn't get it on item
    if (
      this.activeId &&
      HAXcmsStore.storePieces &&
      HAXcmsStore.storePieces.siteRouter &&
      (item === null || typeof item === "undefined")
    ) {
      switch (this.activeId) {
        case "404": {
          // 404 page bc of a miss on the router
          item = {
            id: "404",
            _internalRoute: true,
            title: this.t.pageNotFound,
            location: "hax-fake-404.html",
          };
          const internalRouteTest = store.getInternalRoute();
          if (internalRouteTest && store.internalRoutes[internalRouteTest]) {
            const routeConfig = store.internalRoutes[internalRouteTest];
            // if we have an internal route callback then call it
            // also account for initial load in which this MAY not exist via TTFP
            // but does exist some time later
            if (typeof routeConfig.callback === "function") {
              routeConfig.callback();
            }
            item = {
              id: "x/" + internalRouteTest,
              _internalRoute: true,
              component: routeConfig.component
                ? routeConfig.component
                : `site-${internalRouteTest.split("/").join("-")}-route`,
              title:
                this.t[routeConfig.titleKey || internalRouteTest] ||
                internalRouteTest, // translation otherwise just the route name
              location: "hax-internal-route.html",
            };
          }
          break;
        }
      }
    }
    // ensure we found something, return null for consistency in data
    if (item) {
      return item;
    }
    return null;
  }
  /**
   * Get the fields from the node
   */
  get activeItemFields() {
    // need to have metadata to be valid so..
    if (this.activeItem && this.activeItem.metadata) {
      // core "fields" we'd expect
      let fields = {
        title: this.activeItem.title,
        description: this.activeItem.description,
        location: this.activeItem.location,
        slug: this.activeItem.slug,
        created: this.activeItem.metadata.created,
        updated: this.activeItem.metadata.created,
      };
      // mix in any custom field definitions
      if (this.activeItem.metadata.fields) {
        return Object.assign({}, fields, this.activeItem.metadata.fields);
      }
    }
    return undefined;
  }
  /**
   * get theme data from manifest + activeId combo
   */
  get themeData() {
    if (this.manifest) {
      let themeData = {};
      // this is required so better be...
      if (varExists(this.manifest, "metadata.theme")) {
        themeData = this.manifest.metadata.theme;
      } else {
        // fallback: return a minimal valid theme object
        themeData = {
          element: "haxcms-basic-theme",
          path: "@haxtheweb/haxcms-elements/lib/core/themes/haxcms-basic-theme.js",
          name: "Basic theme",
          variables: {
            icon: "icons:record-voice-over",
            cssVariable: "pink",
            image: "assets/banner.jpg",
            imageAlt: "",
            imageLink: "",
          },
          regions: {
            header: null,
            sidebarFirst: null,
            sidebarSecond: null,
            contentTop: null,
            contentBottom: null,
            footerPrimary: null,
            footerSecondary: null,
          },
        };
      }
      // ooo you sneaky devil you...
      if (this.activeItem && varExists(this.activeItem, "metadata.theme")) {
        return this.activeItem.metadata.theme;
      }
      return themeData;
    }
    return undefined;
  }
  /**
   * Get the active manifest index array position
   * -1 if not found
   */
  get activeManifestIndex() {
    if (this.manifest && this.manifest.items && this.activeId) {
      for (let index in this.manifest.items) {
        if (this.manifest.items[index].id === this.activeId) {
          return parseInt(index);
        }
      }
    }
    return -1;
  }
  get activeRouterManifestIndex() {
    if (this.routerManifest && this.routerManifest.items && this.activeId) {
      for (let index in this.routerManifest.items) {
        if (this.routerManifest.items[index].id === this.activeId) {
          return parseInt(index);
        }
      }
    }
    return -1;
  }
  /**
   * Better for visualizing the counter
   */
  get activeManifestIndexCounter() {
    if (this.activeManifestIndex !== null) {
      return 1 + this.activeManifestIndex;
    }
    return 0;
  }
  /**
   * shortcut for active page title
   */
  get activeTitle() {
    if (this.activeItem) {
      return this.activeItem.title;
    }
    return "";
  }
  /**
   * The browser tab title: "Site | Page", matching the server-rendered
   * <title> in both backends, or the site title alone with no active page
   */
  get documentTitle() {
    const siteTitle =
      this.manifest && this.manifest.title ? this.manifest.title : "";
    const pageTitle = this.activeTitle;
    if (siteTitle && pageTitle) {
      return siteTitle + " | " + pageTitle;
    }
    return pageTitle || siteTitle;
  }
  /**
   * shortcut for active page title
   */
  get activeTags() {
    if (
      this.activeItem &&
      this.activeItem.metadata &&
      this.activeItem.metadata.tags
    ) {
      return this.activeItem.metadata.tags;
    }
    return null;
  }
  /**
   * shortcut for active page parent title
   */
  get parentTitle() {
    if (this.manifest && this.activeItem) {
      let tmpItem = this.manifest.items.find(
        (d) => this.activeItem.parent === d.id,
      );
      // shift up 1 if we found something
      if (tmpItem) {
        return tmpItem.title;
      }
    }
    return "";
  }
  /**
   * gets current/max page number using index counter and items length
   */
  get pageCounter() {
    if (this.manifest && this.manifest.items) {
      return {
        current: this.activeManifestIndexCounter,
        total: this.manifest.items.length,
      };
    }
    return { current: 0, total: 0 };
  }
  /**
   * gets and previous siblings of activeItem
   */
  get siblingsPrevNext() {
    if (this.manifest && this.manifest.items && this.activeItem) {
      // filter siblings out from items using activeItem
      const siblings = this.manifest.items.filter(
        (item) => item.parent === this.activeItem.parent,
      );
      // find index of activeItem from siblings
      const currentIndex = siblings.findIndex(
        (item) => item.id === this.activeItem.id,
      );
      // return items at previous and next index of activeItem, if exists
      return {
        prev: siblings[currentIndex - 1] || null,
        next: siblings[currentIndex + 1] || null,
      };
    }
    return { prev: null, next: null };
  }

  /**
   * true when this page is the one rendered inside the editor's preview
   * frame (haxcms-site-editor-ui names that iframe haxcms-preview-frame)
   */
  get inPreviewFrame() {
    return parsePreviewFrameName(globalThis.name).inFrame;
  }

  /**
   * unpublished pages are shown to logged in authors, but not while they
   * preview the site as a visitor
   */
  get showUnpublished() {
    return this.isLoggedIn && !this.previewMode;
  }

  get isMobile() {
    return this.responsiveSize === "xs" || this.responsiveSize === "sm";
  }

  get isLoggedIn() {
    const hasJWT = this.jwt && this.jwt != "null";
    if (!hasJWT) {
      return false;
    }
    if (this.appSettings && this.appSettings.connectionTest) {
      return this.connectionValidated === true;
    }
    return true;
  }
  /**
   * shortcut for active page ancestor title
   */
  get ancestorTitle() {
    if (this.manifest && this.activeItem) {
      let tmpItem = this.manifest.items.find(
        (d) => this.activeItem.parent === d.id,
      );
      // walk back up to the root
      while (tmpItem && tmpItem.parent != null) {
        // take the parent object of this current item
        tmpItem = this.manifest.items.find((i) => i.id == tmpItem.parent);
      }
      if (tmpItem) {
        return tmpItem.title;
      }
    }
    return "";
  }
  /**
   * shortcut for active page ancestor
   */
  get ancestorItem() {
    if (this.manifest && this.activeItem) {
      let tmpItem = this.manifest.items.find(
        (d) => this.activeItem.parent === d.id,
      );
      // walk back up to the root
      while (tmpItem && tmpItem.parent != null) {
        // take the parent object of this current item
        tmpItem = this.manifest.items.find((i) => i.id == tmpItem.parent);
      }
      if (tmpItem) {
        return tmpItem;
      }
    }
    return null;
  }
  /**
   * shortcut to find an item in the manifest based on id
   */
  findItem(id) {
    // guard items as well; a manifest can be present before its items
    // array is hydrated, and reading find on a missing array throws
    if (this.manifest && this.manifest.items && id) {
      return this.manifest.items.find((item) => {
        if (item.id !== id) {
          return false;
        }
        return true;
      });
    }
    return null;
  }

  /**
   * shortcut to find the last child of an item
   */
  async getLastChildItem(id) {
    if (this.manifest) {
      let current = {};
      await this.manifest.items.map((item) => {
        if (item.parent === id) {
          if (typeof current.order === typeof undefined) {
            current = item;
          } else if (current.order < item.order) {
            current = item;
          }
        }
      });
      return current;
    }
    return null;
  }

  /**
   * shortcut to find an item in the manifest based on id
   */
  async findItemAsObject(
    id,
    attrLookup = "id",
    scope = "item",
    useToJS = true,
  ) {
    if (this.manifest && id) {
      let tmpItem = await this.manifest.items.find((item) => {
        if (item[attrLookup] !== id) {
          return false;
        }
        return true;
      });
      if (useToJS) {
        tmpItem = toJS(tmpItem);
      }
      if (scope == "item") {
        return tmpItem;
      } else if (scope == "parent" && tmpItem.parent) {
        return toJS(
          await this.manifest.items.find((d) => tmpItem.parent === d.id),
        );
      }
    }
    return null;
  }
  /**
   * return a fallback item because we just got a miss.
   * usually to avoid redirect loops
   */
  fallbackItemSlug() {
    if (this.manifest && this.activeItem) {
      if (
        this.activeManifestIndex > 0 &&
        this.manifest.items[this.activeManifestIndex - 1]
      ) {
        return this.manifest.items[this.activeManifestIndex - 1].slug;
      } else if (
        this.activeManifestIndex < this.manifest.items.length - 1 &&
        this.manifest.items[this.activeManifestIndex + 1]
      ) {
        return this.manifest.items[this.activeManifestIndex + 1].slug;
      }
    }
    return null;
  }
  /**
   * Return a clone of the manifest items list
   */
  getManifestItems(cloneIt = true) {
    if (!this.manifest) {
      return [];
    }
    if (cloneIt) {
      return toJS(this.manifest.items);
    }
    return this.manifest.items;
  }
  /**
   * Return a clone of the manifest
   */
  getManifest(cloneIt = true) {
    if (cloneIt) {
      return toJS(this.manifest);
    }
    return this.manifest;
  }
  /**
   * Return the platform block from the manifest + some sanitization
   */
  get platformConfig() {
    if (
      this.manifest &&
      this.manifest.metadata &&
      this.manifest.metadata.platform
    ) {
      const raw = this.manifest.metadata.platform;
      const platformConfigObj = {};

      // We need a list of expected capabilities to efficiently auto-resolve feature vs. block
      // NOTE: keep this list in sync with hax-body's platformAllows usage.
      platformConfigObj.__supportedFeatures = new Set([
        "addPage",
        "saveAndEdit",
        "deletePage",
        "outlineDesigner",
        // Keep "insights" for compatibility in platform config; it gates Reports UI.
        "insights",
        "siteManifest",
        "themeManifest",
        // a Kit can keep the palette it sets: false hides every palette picker
        "palette",
        "authorManifest",
        "seoManifest",
        "addBlock",
        "contentMap",
        "viewSource",
        "uploadMedia",
        "onlineMedia",
        "pageBreak",
        "pageTemplates",
        "blockTemplates",
        "popularGizmos",
        "recentGizmos",
        "community",
        "views",
      ]);

      // If audience is not defined, default to expert mode
      platformConfigObj.audience = raw.audience || "expert";

      // Features may be declared as raw.features (new-style), or as booleans on raw (legacy)
      platformConfigObj.features =
        raw.features && typeof raw.features === "object"
          ? { ...raw.features }
          : {};

      // Legacy support: if the raw object has known feature keys directly, absorb them
      platformConfigObj.__supportedFeatures.forEach((key) => {
        if (typeof raw[key] === "boolean") {
          platformConfigObj.features[key] = raw[key];
        }
      });
      // Legacy support: delete -> deletePage mapping
      if (
        typeof raw.delete === "boolean" &&
        typeof platformConfigObj.features.deletePage !== "boolean"
      ) {
        platformConfigObj.features.deletePage = raw.delete;
      }

      // allowedBlocks: prefer new-style allowedBlocks, fallback to legacy blocks.
      // Semantics:
      // - null => explicitly no optional blocks are allowed
      // - [] or missing => no allow-list has been defined yet
      // - [..tags] => explicit optional-block allow-list
      const hasAllowedBlocksProp = Object.prototype.hasOwnProperty.call(
        raw,
        "allowedBlocks",
      );
      const hasLegacyBlocksProp = Object.prototype.hasOwnProperty.call(
        raw,
        "blocks",
      );
      const rawAllowedBlocks = hasAllowedBlocksProp
        ? raw.allowedBlocks
        : hasLegacyBlocksProp
          ? raw.blocks
          : undefined;
      const hasExplicitNoOptionalBlocks = rawAllowedBlocks === null;
      const hasAllowedBlocksList =
        Array.isArray(rawAllowedBlocks) && rawAllowedBlocks.length > 0;

      platformConfigObj.allowedBlocksDefined =
        hasExplicitNoOptionalBlocks || hasAllowedBlocksList;
      platformConfigObj.allowedBlocks = hasExplicitNoOptionalBlocks
        ? null
        : hasAllowedBlocksList
          ? new Set(rawAllowedBlocks)
          : new Set();

      return platformConfigObj;
    }
    // If platform is not defined in site.json, return null
    return null;
  }

  /**
   * Check if a platform capability is allowed
   * Defaults to true if platformConfig is not explicitly defined
   * @param {string} capability - Capability name (e.g., 'delete', 'addPage', 'outlineDesigner')
   * @returns {boolean} Whether the capability is allowed
   */
  platformAllows(capability) {
    if (!this.platformConfig || typeof this.platformConfig !== "object") {
      return true; // No restrictions if no platform config
    }

    // If the capability is in the list of accepted features, evaluate as feature
    // If not defined, default to true (allowed), if it is defined, use its value
    if (this.platformConfig.__supportedFeatures.has(capability)) {
      return this.platformConfig.features[capability] !== false;
    }

    if (this.platformConfig.allowedBlocks === null) {
      return false;
    }

    const hasExplicitAllowedBlocks =
      this.platformConfig.allowedBlocks &&
      typeof this.platformConfig.allowedBlocks.size === "number" &&
      this.platformConfig.allowedBlocks.size > 0;
    if (!hasExplicitAllowedBlocks) {
      return true;
    }

    // Non-feature capabilities are treated as explicit block allow-list entries.
    return this.platformConfig.allowedBlocks.has(capability);
  }
  /**
   * Evaluates whether to enable a feature based on the current audience in platformConfig
   * @param {string} expectedAudience - Audience name to compare against (e.g., 'novice', 'advanced', 'expert')
   * @returns {boolean} Whether the parameter matches the current audience
   */
  isPlatformAudience(expectedAudience) {
    if (!this.platformConfig || typeof this.platformConfig !== "object") {
      return "expert" === expectedAudience; // Default to expert mode if there's no platformConfig
    }
    return this.platformConfig.audience === expectedAudience;
  }

  /**
   * Add an item
   */
  async addItem(item) {
    let schema = new JsonOutlineSchema();
    let newItem = schema.newItem();
    if (item.id) {
      newItem.id = item.id;
    }
    if (item.indent) {
      newItem.indent = item.indent;
    }
    newItem.location = item.location;
    newItem.slug = item.slug;
    newItem.order = item.order;
    newItem.parent = item.parent;
    newItem.title = item.title;
    // metadata can be anything so whatever
    newItem.metadata = item.metadata;
    // all items rebuilt
    schema.items = toJS(this.manifest.items);
    let safeItem = { ...schema.validateItem(newItem) };
    schema.items.push(safeItem);
    // we already have our items, pass them in
    let nodes = schema.itemsToNodes(schema.items);
    // smash outline into flat to get the correct order
    let correctOrder = schema.nodesToItems(nodes);
    let newItems = [];
    // build a new array in the correct order by pushing the old items around
    for (let key in correctOrder) {
      newItems.push(
        schema.items.find((element) => {
          return element.id === correctOrder[key].id;
        }),
      );
    }
    this.manifest.items.replace(newItems);
    globalThis.dispatchEvent(
      new CustomEvent("json-outline-schema-changed", {
        bubbles: true,
        composed: true,
        cancelable: false,
        detail: this.manifest,
      }),
    );
    globalThis.dispatchEvent(
      new CustomEvent("haxcms-item-rebuild", {
        bubbles: true,
        composed: true,
        cancelable: false,
        detail: true,
      }),
    );
    return this.findItem(newItem.id);
  }
  /**
   * Remove an item.
   * "new" items (not yet persisted) are spliced out immediately; otherwise
   * the item is flagged with the top-level `delete` flag that outline-designer
   * / saveOutline.php already use to signal deletion on next save.
   */
  removeItem(id) {
    const item = this.findItem(id);
    if (item) {
      if (item.new) {
        const index = this.manifest.items.indexOf(item);
        if (index > -1) {
          this.manifest.items.splice(index, 1);
        }
      } else {
        item.delete = true;
      }
    }
  }

  /**
   * Load content for a specific item by ID
   * @param {string} itemId - The ID of the item to load content for
   * @returns {Promise<string>} - The HTML content of the item
   */
  async loadItemContent(itemId) {
    const item = this.findItem(itemId);
    if (!item || !item.location) {
      return "";
    }

    try {
      // Get outlineLocation from site builder if available
      let outlineLocation = "";
      if (HAXcmsStore.storePieces && HAXcmsStore.storePieces.siteBuilder) {
        outlineLocation =
          HAXcmsStore.storePieces.siteBuilder.outlineLocation || "";
      }

      const url = `${outlineLocation}${item.location}`;
      const response = await fetch(url);
      if (response.ok) {
        return await response.text();
      }
    } catch (error) {
      console.warn("Failed to load content for item:", itemId, error);
    }

    return "";
  }

  /**
   * Spider children based on criteria and return what we found
   */
  spiderChildren(item, data, start, end, parent, parentFound, noDynamicLevel) {
    // see if we have the parent... or keep going
    if (item.id === parent || parentFound) {
      // set parent to current so it's gaurenteed to match on next one
      if (!parentFound) {
        parentFound = true;
        // support sliding scales, meaning that start / end is relative to active
        if (!noDynamicLevel && item.indent >= start) {
          start += item.indent;
          end += item.indent;
        }
      }
      // only add on what we're between
      if (item.indent >= start && item.indent <= end) {
        data.push(item);
      }
      // we've found it. Now everyone below here should match
      if (item.children.length > 0) {
        item.children.forEach((child) => {
          // recursively call itself
          this.spiderChildren(
            child,
            data,
            start,
            end,
            parent,
            parentFound,
            noDynamicLevel,
          );
        });
      }
    } else {
      if (item.children.length > 0) {
        item.children.forEach((child) => {
          // recursively call itself
          this.spiderChildren(
            child,
            data,
            end,
            parent,
            parentFound,
            noDynamicLevel,
          );
        });
      }
    }
  }
  // need to get the internal route if it exists
  getInternalRoute() {
    if (
      this.currentRouterLocation &&
      this.currentRouterLocation.params &&
      this.currentRouterLocation.params[0]
    ) {
      return this.currentRouterLocation.params[0].replace("x/", ""); // we always sub the x/ out bc it's assumed reserved
    }
    return false;
  }
  // check if the current route supports HAX editing
  currentRouteSupportsHaxEditor() {
    // If we have an activeItem and it's not an internal route, it supports editing
    if (
      this.activeItem &&
      this.activeItem.id &&
      !this.activeItem._internalRoute
    ) {
      return true;
    }
    // If we're on an internal route, check if it has useHaxEditor set to true
    const internalRoute = this.getInternalRoute();
    if (internalRoute && this.internalRoutes[internalRoute]) {
      return this.internalRoutes[internalRoute].useHaxEditor === true;
    }
    return false;
  }
  /**
   * Compute items leveraging the site query engine
   */
  computeItems(
    start,
    end,
    parent,
    dynamicMethodology,
    _routerManifest,
    noDynamicLevel,
  ) {
    if (_routerManifest) {
      let items = [];
      let data = [];
      let tmpItem;
      _routerManifest.items.forEach((element) => {
        // find top level parents
        if (!element.parent) {
          items.push(element);
        }
      });
      switch (dynamicMethodology) {
        case "parent":
          tmpItem = _routerManifest.items.find((d) => parent === d.id);
          // shift up 1 if we found something
          if (tmpItem) {
            parent = tmpItem.parent;
          }
          break;
        case "ancestor":
          tmpItem = _routerManifest.items.find((d) => parent === d.id);
          // walk back up to the root
          while (tmpItem && tmpItem.parent != null) {
            // take the parent object of this current item
            tmpItem = _routerManifest.items.find((i) => i.id == tmpItem.parent);
          }
          if (tmpItem) {
            parent = tmpItem.id;
          }
          break;
      }
      _routerManifest.items.forEach((item, _i) => {
        store.spiderChildren(
          item,
          data,
          start,
          end,
          parent,
          false,
          noDynamicLevel,
        );
      });
      return data;
    }
  }
}
/**
 * Central store
 */
export const store = new Store();
// register globally so we can make sure there is only one
globalThis.HAXCMS = globalThis.HAXCMS || {};
// developer command to force theme to change for testing
globalThis.HAXCMS.setTheme = function (theme) {
  globalThis.HAXCMS.instance.store.manifest.metadata.theme.element = theme;
};
// request if this exists. This helps invoke the element existing in the dom
// as well as that there is only one of them. That way we can ensure everything
// is rendered through the same modal
globalThis.HAXCMS.requestAvailability = () => {
  if (!globalThis.HAXCMS.instance) {
    globalThis.HAXCMS.instance =
      globalThis.document.createElement("haxcms-site-store");
    if (globalThis.document && globalThis.document.body) {
      globalThis.document.body.appendChild(globalThis.HAXCMS.instance);
    }
  }
  return globalThis.HAXCMS.instance;
};
// weird, but self appending
export const HAXcmsStore = globalThis.HAXCMS.requestAvailability();
/**
 * HTMLElement
 */
class HAXCMSSiteStore extends HTMLElement {
  constructor() {
    super();
    // keep track of the HTML element pieces dedicated to different
    // critical pieces of functionality like theme and editor builders.
    this.storePieces = {};
    // full on store that does the heavy lifting
    this.store = store;
    // source for reading in the store if different than default site.json
    this.source = "";
    globalThis.addEventListener("playaudio", this.playSoundEvent.bind(this));
    // a dialog closing gets the quiet close sound (only one that was open:
    // simple-modal also reports closed when it first renders)
    globalThis.addEventListener("simple-modal-opened", () => {
      this.__modalOpen = true;
    });
    globalThis.addEventListener("simple-modal-closed", () => {
      if (this.__modalOpen) {
        this.__modalOpen = false;
        this.store.playSound("close");
      }
    });
    // arriving in another time period as the Future Traveler: its sound
    if (storedTravelerEra() !== "now") {
      eraSounds().catch(() => {});
    }
    globalThis.addEventListener("hax-future-traveler-era-changed", (e) => {
      // a change made in another tab or frame played there already
      if (e.detail && e.detail.era && e.detail.source !== "storage") {
        this.store.playSound("travel", e.detail.era);
      }
    });
    globalThis.addEventListener(
      "hax-tray-status-changed",
      this.trayStatusChanged.bind(this),
    );
    /**
     * When location changes update activeItem
     */
    autorun(() => {
      if (
        store.location &&
        store.location.route &&
        store.location.route.component &&
        store.manifest &&
        store.manifest.items
      ) {
        // get the id from the router
        const id = store.location.route.name;
        // make sure that we aren't in edit mode
        let found = store.manifest.items.find((item) => {
          if (item.id !== id) {
            return false;
          }
          return true;
        });
        if (found) {
          // Check if this page has a link URL configured and user is not logged in
          // Only perform redirect check if the app and backend are fully ready to avoid timing issues.
          // A published (static) copy has no backend and no one can be logged
          // in, so its link pages redirect without waiting for one.
          const staticCopy = ["published", "11ty"].includes(
            globalThis.HAXCMSContext,
          );
          if (
            store.appReady &&
            (store.cmsSiteEditorBackend.instance || staticCopy) &&
            found.metadata &&
            found.metadata.linkUrl &&
            !store.isLoggedIn
          ) {
            // Additional delay to ensure JWT authentication check is complete
            setTimeout(() => {
              // Double-check authentication state after backend has had time to initialize
              if (!store.isLoggedIn) {
                // Handle link redirect for non-authenticated users
                const linkTarget = found.metadata.linkTarget || "_self";
                if (linkTarget === "_blank") {
                  globalThis.open(
                    found.metadata.linkUrl,
                    "_blank",
                    "noopener,noreferrer",
                  );
                } else {
                  globalThis.location.href = found.metadata.linkUrl;
                }
              } else {
                // User is authenticated, proceed normally
                store.activeId = id;
              }
            }, 100);
            return; // Don't set activeId immediately, wait for timeout
          }
          store.activeId = id;
        } else if (store.getInternalRoute()) {
          // we need other stuff to work with this.
          store.activeId = "404";
        } else {
          // Check if we're on home route and should use configured home page
          const routeName = store.location.route.name;
          let homeItem = null;

          if (routeName === "home") {
            // Check if there's a configured homePageId in the manifest
            const manifest = store.manifest;
            if (
              manifest &&
              manifest.metadata &&
              manifest.metadata.site &&
              manifest.metadata.site.homePageId &&
              manifest.metadata.site.homePageId !== ""
            ) {
              // Find the page with the configured home page ID
              homeItem = store.manifest.items.find(
                (item) => item.id === manifest.metadata.site.homePageId,
              );

              // Verify the home page exists and is valid
              if (homeItem && !homeItem._internalRoute) {
                // Verify page is published (if user is not logged in)
                if (
                  homeItem.metadata &&
                  homeItem.metadata.published === false &&
                  !store.isLoggedIn
                ) {
                  console.warn(
                    "Configured home page is not published, falling back to first page",
                  );
                  homeItem = null;
                }
              } else {
                console.warn(
                  "Configured home page ID does not exist in manifest, falling back to first page",
                );
                homeItem = null;
              }
            }
          }

          // Fall back to first item if no home page configured or found
          if (!homeItem) {
            homeItem = store.manifest.items.find(
              (i) => typeof i.id !== "undefined",
            );
          }

          if (homeItem) {
            store.activeId = homeItem.id;
          }
        }
      }
    });

    /**
     * When Active Item Changes notify json-outline-schema to have the backend
     * change the page.
     */
    autorun(() => {
      const _mobx_val_0 = toJS(store.findItem(store.activeId));
      Promise.resolve().then(() => {
        const foundItem = _mobx_val_0;
        if (foundItem) {
          globalThis.document.body.dispatchEvent(
            new CustomEvent("json-outline-schema-active-item-changed", {
              bubbles: true,
              composed: true,
              cancelable: false,
              detail: foundItem,
            }),
          );
          //change site title when page changes
          globalThis.document.title = store.documentTitle;
        }
      });
    });
    autorun(() => {
      if (store.appReady) {
        const favicon = globalThis.document.querySelector('link[rel="icon"]');
        if (favicon) {
          this.faviconSiteDefault = favicon.href;
          this.faviconInstance = favicon;
        }
      }
    });
    // View Only Mode was replaced by preview (haxtheweb/issues#2951); clear
    // a leftover flag once so nobody is left without an editor or a way out.
    // The flag sits in user-scaffold's long-term memory (localStorage); the
    // store only loads user-scaffold when the flag is actually there, so a
    // site that never used it doesn't download the learner profile
    const ltMemory = localStorageGet("user-scaffold-ltMemory", null);
    if (ltMemory && typeof ltMemory === "object" && ltMemory.ViewOnlyMode) {
      import("@haxtheweb/user-scaffold/user-scaffold.js").then(
        ({ UserScaffoldInstance }) => {
          if (UserScaffoldInstance) {
            UserScaffoldInstance.deleteMemory("ViewOnlyMode", "long");
          }
        },
        () => {},
      );
    }

    // next and previous are warmed by haxcms-site-builder (preloadPage): it
    // fetches the page body the site actually loads. The speculation-rule
    // prefetch of their slug documents that was here was never used by an
    // in-site navigation (haxtheweb/issues#3468).

    /**
     * When editMode changes notify HAXeditor.
     */
    autorun(() => {
      const _mobx_val_0 = toJS(store.editMode);
      Promise.resolve().then(() => {
        const editMode = _mobx_val_0;
        // trap for early setup
        if (
          globalThis.HaxStore &&
          globalThis.HaxStore.requestAvailability() &&
          globalThis.HaxStore.requestAvailability().write
        ) {
          globalThis.dispatchEvent(
            new CustomEvent("haxcms-edit-mode-changed", {
              bubbles: true,
              composed: true,
              cancelable: false,
              detail: editMode,
            }),
          );
          globalThis.HaxStore.requestAvailability().editMode = editMode;
          globalThis.HaxStore.requestAvailability().toastShowEventName =
            "haxcms-toast-show";
        }
      });
    });
  }
  trayStatusChanged(e) {
    const was = this.store.trayStatus;
    this.store.trayStatus = e.detail;
    // the block tray opening and closing, quietly
    if (was !== undefined && was !== e.detail) {
      if (e.detail === "collapsed") {
        this.store.playSound("close");
      } else if (was === "collapsed") {
        this.store.playSound("open");
      }
    }
  }
  // play sound on event
  playSoundEvent(e) {
    this.store.playSound(e.detail.sound, e.detail.era);
  }
  connectedCallback() {
    globalThis.document.body.appendChild(this.store.themeStyleElement);
  }
  disconnectedCallback() {
    this.store.themeStyleElement.remove();
    this.store.themeStyleElement = globalThis.document.createElement("style");
  }
  // short cut to revert to the default favicon
  resetFavicon() {
    this.setFavicon();
  }
  // set the favicon to something else
  setFavicon(icon = null, isIcon = true) {
    if (!icon) {
      icon = this.faviconSiteDefault;
    } else if (isIcon) {
      icon = SimpleIconsetStore.getIcon(icon);
    }
    if (this.faviconInstance) {
      this.faviconInstance.setAttribute("href", icon);
    }
  }
  resetCursor() {
    this.setCursor();
  }
  // set the cursor to something else
  setCursor(icon = null, isIcon = true) {
    // a newer call (or a reset) wins over a recolor still loading
    this.__cursorToken = (this.__cursorToken || 0) + 1;
    if (!icon) {
      globalThis.document.body.style.removeProperty("cursor");
    } else {
      const name = icon;
      if (isIcon) {
        icon = SimpleIconsetStore.getIcon(icon);
      }
      globalThis.document.body.style.cursor = `url("${icon}") 16 16, pointer`;
      // iconset SVGs draw in black, which vanishes on a dark page: swap in
      // a copy colored for the current mode, outlined in the opposite
      // color so it reads over any background
      if (isIcon && typeof icon === "string") {
        this.__applyCursorForMode(name, icon, this.__cursorToken);
      }
    }
  }
  /**
   * Recolor an iconset cursor for light / dark mode (cached per icon and mode)
   * @param {string} name icon name, for the cache
   * @param {string} url the icon's SVG
   * @param {number} token setCursor call this belongs to
   */
  async __applyCursorForMode(name, url, token) {
    const dark = !!store.darkMode;
    const key = `${name}|${dark ? "dark" : "light"}`;
    this.__cursorCache = this.__cursorCache || {};
    try {
      if (!this.__cursorCache[key]) {
        const text = await fetch(url).then((r) => (r.ok ? r.text() : ""));
        if (!text || text.indexOf("<svg") === -1) {
          return;
        }
        const ink = dark ? "#ffffff" : "#000000";
        const halo = dark ? "#000000" : "#ffffff";
        // rebuild the root tag so the added attributes never duplicate
        // ones the icon already sets (a duplicate makes the SVG invalid)
        const svg = text.replace(/<svg\b([^>]*)>/, (_m, attrs) => {
          const kept = attrs.replace(
            /\s(width|height|style|fill|color|stroke|stroke-width|paint-order)="[^"]*"/g,
            "",
          );
          return `<svg${kept} width="32" height="32" fill="${ink}" color="${ink}" stroke="${halo}" stroke-width="1" paint-order="stroke">`;
        });
        this.__cursorCache[key] =
          `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
      }
      if (token === this.__cursorToken) {
        globalThis.document.body.style.cursor = `url("${this.__cursorCache[key]}") 16 16, pointer`;
      }
    } catch {
      // keep the plain icon cursor
    }
  }
  /**
   * Try to get context of what backend is powering this
   */
  getApplicationContext() {
    let context = "";
    // figure out the context we need to apply for where the editing creds
    // and API might come from
    // beaker is a unique scenario
    if (typeof DatArchive !== typeof undefined) {
      context = "beaker"; // implies usage of BeakerBrowser, an experimental browser for decentralization
    } else {
      switch (globalThis.HAXCMSContext) {
        case "published": // implies this is to behave as if it is completely static
        case "nodejs": // implies nodejs based backend, tho no diff from
        case "php": // implies php backend
        case "11ty": // implies 11ty static site generator
        case "demo": // demo / local development
        case "desktop": // implies electron
        case "local": // implies ability to use local file system
        case "userfs": // implies hax.cloud stylee usage pattern
          context = globalThis.HAXCMSContext;
          break;
        default:
          // we don't have one so assume it's php for now
          // @notice change this in the future
          context = "php";
          break;
      }
    }
    return context;
  }
  static get tag() {
    return "haxcms-site-store";
  }
  static get observedAttributes() {
    return ["source"];
  }
  set source(value) {
    this[name] = value;
    if (value) {
      this.setAttribute("source", value);
    }
  }
  get source() {
    return this.getAttribute("source");
  }
  attributeChangedCallback(name, oldVal, newVal) {
    if (name == "source" && newVal != "") {
      fetch(this[name])
        .then((response) => {
          return response.json();
        })
        .then((data) => {
          this.store.loadManifest(data);
        })
        .catch((err) => {
          console.warn(err);
        });
    }
  }
}
globalThis.customElements.define(HAXCMSSiteStore.tag, HAXCMSSiteStore);
export { HAXCMSSiteStore };
