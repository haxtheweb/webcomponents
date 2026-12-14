/**
 * Copyright 2025 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
/**
 * Site Skeleton Generator - Part of HAXcms Elements
 * Extracts live site data into reusable skeleton templates
 */

import { store } from "../haxcms-site-store.js";
import { adminConfirm } from "../admin/haxcms-admin-confirm.js";
import { toJS } from "mobx";
import { generateResourceID } from "@haxtheweb/utils/lib/ids.js";
import { extractFilesAttrPaths } from "@haxtheweb/utils/lib/safe-html.js";

class SiteSkeletonGenerator {
  /**
   * Generate skeleton from current live site
   * @param {boolean} confirmed - Whether user confirmed for large sites
   * @param {Object} t - Optional translated strings from the calling element
   *   (key: skeletonLargeSiteConfirm, with a {count} placeholder)
   * @returns {Object} Skeleton schema
   */
  static async generateFromCurrentSite(confirmed = false, t = {}) {
    const manifest = toJS(store.manifest);

    if (!manifest || !manifest.items) {
      throw new Error("No site data available to generate skeleton");
    }

    // Check for large sites and get confirmation
    if (manifest.items.length > 20 && !confirmed) {
      const confirmText =
        (t && t.skeletonLargeSiteConfirm) ||
        "This site has {count} pages. Generating a skeleton may take a while and create a large file. Continue?";
      const shouldContinue = await adminConfirm({
        title: (t && t.skeletonLargeSiteTitle) || "Large site",
        message: confirmText.replace("{count}", () => manifest.items.length),
        confirmLabel: (t && t.skeletonContinue) || "Continue",
        cancelLabel: (t && t.cancel) || "Cancel",
      });
      if (!shouldContinue) {
        throw new Error("Skeleton generation cancelled by user");
      }
    }

    const themeConfig = this.extractThemeConfiguration(manifest);
    const originalMetadata = this.extractSiteMetadata(manifest);
    const originalSettings = this.extractSiteSettings(manifest);
    // each page's content is read once and shared by the structure and the
    // file scan (each used to load every page again)
    const contents = await this.loadSiteContents(manifest.items);
    const structure = await this.extractSiteStructure(manifest.items, contents);
    const files = await this.extractSiteFiles(contents);

    // Format skeleton to match createSite API structure directly
    const skeleton = {
      // Metadata for discoverability and template management
      meta: {
        name: this.getSiteMetaName(manifest),
        // machineName is required for downstream template systems (even if name changes later)
        machineName: this.getSiteMetaName(manifest),
        // priority allows sorting / ordering of templates; default to 0 so it can be adjusted later
        priority: 0,
        description: this.getSiteDescription(manifest),
        version: "1.0.0",
        created: new Date().toISOString(),
        type: "skeleton",
        // the site's own address, never the editor page it was made from:
        // no admin route, query or hash travels with a shared Kit
        sourceUrl: this.getSiteSourceUrl(),
        // Fields used by app-hax v2 presentation layer
        useCaseTitle: this.getSiteMetaName(manifest),
        useCaseDescription: this.getSiteDescription(manifest),
        useCaseImage: `@haxtheweb/haxcms-elements/lib/theme-screenshots/theme-${themeConfig.element}-thumb.jpg`, // optional preview image; can be set later
        category: this.extractSiteCategories(manifest) || [],
        tags: this.extractSiteTags(manifest) || [],
        attributes: [], // optional icon badges [{icon, tooltip}]
      },

      // Direct mapping to createSite API format
      site: {
        name: this.getSiteMetaName(manifest),
        description: this.getSiteDescription(manifest),
        theme: themeConfig.element || "clean-one",
        settings: originalSettings || {},
        platform: originalMetadata.platform || {},
      },

      build: {
        type: "skeleton",
        structure: "from-skeleton",
        items: structure,
        files: files.map((filePath) => ({ path: filePath })),
      },

      theme: {
        // Include theme variables from original site if available
        ...(themeConfig.variables || {}),
        // Include theme settings/colors from original
        ...(themeConfig.settings || {}),
      },

      // Additional metadata for template system
      _skeleton: {
        fullThemeConfig: {
          element: themeConfig.element,
          variables: themeConfig.variables,
        },
      },
    };

    return skeleton;
  }

  /**
   * The address of the site a Kit is made from: the site's base address,
   * without the page, query or hash the export ran on
   * @returns {string}
   */
  static getSiteSourceUrl() {
    const base =
      globalThis.document && globalThis.document.baseURI
        ? globalThis.document.baseURI
        : globalThis.location.href;
    const url = new URL(base);
    url.search = "";
    url.hash = "";
    return url.href;
  }

  /**
   * Every page's content, loaded once
   * @param {Array} items site items
   * @returns {Promise<Map<string, string>>} item id to content ("" when it
   *   could not be read)
   */
  static async loadSiteContents(items = []) {
    const contents = new Map();
    for (const item of items) {
      if (!item || contents.has(item.id)) {
        continue;
      }
      try {
        contents.set(item.id, (await store.loadItemContent(item.id)) || "");
      } catch (error) {
        console.warn(`Could not fetch content for page ${item.id}:`, error);
        contents.set(item.id, "");
      }
    }
    return contents;
  }

  /**
   * Get site meta name safely
   * @param {Object} manifest - Site manifest
   * @returns {string} Site name
   */
  static getSiteMetaName(manifest) {
    if (
      manifest.metadata &&
      manifest.metadata.site &&
      manifest.metadata.site.name
    ) {
      return manifest.metadata.site.name;
    }
    return "Untitled Skeleton";
  }

  /**
   * Get site description safely
   * @param {Object} manifest - Site manifest
   * @returns {string} Site description
   */
  static getSiteDescription(manifest) {
    if (manifest.description) {
      return `Template based on ${manifest.description}`;
    }
    if (manifest.title) {
      return `Template based on ${manifest.title}`;
    }
    return "Template based on HAX Site";
  }

  /**
   * Extract site metadata for template
   * @param {Object} manifest - Site manifest
   * @returns {Object} Site metadata template
   */
  static extractSiteMetadata(manifest) {
    const metadata = manifest.metadata || {};
    const siteData = metadata.site || {};

    return {
      site: {
        category: siteData.category || [],
        tags: siteData.tags || [],
        settings: this.cleanSiteSettings(siteData.settings || {}),
      },
      licensing: metadata.licensing || {},
      node: metadata.node || {},
      platform: metadata.platform || {},
    };
  }

  /**
   * Clean site settings removing instance-specific data
   * @param {Object} settings - Original settings
   * @returns {Object} Cleaned settings
   */
  static cleanSiteSettings(settings) {
    const cleaned = { ...settings };
    // Remove instance-specific timestamps
    delete cleaned.created;
    delete cleaned.updated;
    return cleaned;
  }

  /**
   * Extract theme configuration
   * @param {Object} manifest - Site manifest
   * @returns {Object} Theme configuration
   */
  static extractThemeConfiguration(manifest) {
    const metadata = manifest.metadata || {};
    const theme = metadata.theme || {};

    return {
      element: theme.element || "clean-one",
      variables: theme.variables || {},
      settings: {
        hexCode: theme.hexCode,
        cssVariable: theme.cssVariable,
        icon: theme.icon,
        image: theme.image,
        // Extract any other theme properties
        ...this.extractCustomThemeProperties(theme),
      },
    };
  }

  /**
   * Extract custom theme properties
   * @param {Object} theme - Theme object
   * @returns {Object} Custom properties
   */
  static extractCustomThemeProperties(theme) {
    const custom = {};
    const standardProps = [
      "element",
      "variables",
      "hexCode",
      "cssVariable",
      "icon",
      "image",
    ];

    Object.keys(theme).forEach((key) => {
      if (!standardProps.includes(key)) {
        custom[key] = theme[key];
      }
    });

    return custom;
  }

  /**
   * Extract site structure with UUIDs for relationships and content
   * @param {Array} items - Site items/pages
   * @param {Map<string, string>} [contents] - page contents already loaded
   *   (loadSiteContents); pages missing from it are loaded here
   * @returns {Array} Structure template
   */
  static async extractSiteStructure(items, contents = null) {
    // Create UUID mappings for items
    const uuidMap = new Map();
    items.forEach((item) => {
      uuidMap.set(item.id, generateResourceID(""));
    });

    const structure = [];

    for (let i = 0; i < items.length; i++) {
      const item = items[i];

      // Get page content using store helper method
      let content = "";
      if (contents && contents.has(item.id)) {
        content = contents.get(item.id);
      } else {
        try {
          // Use the store's loadItemContent method to get page content
          content = await store.loadItemContent(item.id);
        } catch (error) {
          console.warn(`Could not fetch content for page ${item.id}:`, error);
          content = "";
        }
      }
      // rewrite site-item UUIDs embedded in content so they match the
      // newly generated structure UUIDs (see siteToSkeleton haxHook)
      content = this.rewriteContentUuids(content, uuidMap);

      structure.push({
        id: uuidMap.get(item.id),
        title: item.title,
        slug: item.slug,
        // keep an explicit order (0 included); only fall back to the
        // manifest position when the item has none
        order:
          item.order !== undefined && item.order !== null && item.order !== ""
            ? item.order
            : i,
        parent: item.parent ? uuidMap.get(item.parent) : null,
        indent: item.indent || 0,
        content: content,
        metadata: {
          published: this.getMetadataValue(item, "published", true),
          hideInMenu: this.getMetadataValue(item, "hideInMenu", false),
          tags: this.getMetadataValue(item, "tags", []),
          ...this.extractRelevantMetadata(item.metadata || {}),
        },
      });
    }

    return structure;
  }

  /**
   * Rewrite site-item UUIDs embedded in page content so the skeleton's
   * structure and content stay in sync. Fires the siteToSkeleton haxHook
   * on any custom element in the content that declares it.
   * @see haxHooks: siteToSkeleton
   * @param {string} content - HTML content string
   * @param {Map} uuidMap - old item id -> new item id
   * @returns {string} Rewritten content, or the original on any failure
   */
  static rewriteContentUuids(content, uuidMap) {
    if (!content || typeof content !== "string" || content.trim() === "") {
      return content;
    }
    try {
      // security: parse the page in an inert document (no browsing
      // context) so nothing in it runs or loads, e.g. an img onerror in a
      // page file that never went through the server's save sanitizer
      const inert = new globalThis.DOMParser().parseFromString(
        `<body>${content}</body>`,
        "text/html",
      );
      const container = inert.body;
      const walker = inert.createTreeWalker(container, NodeFilter.SHOW_ELEMENT);
      const targets = [];
      let node = walker.nextNode();
      while (node) {
        if (node.tagName && node.tagName.indexOf("-") !== -1) {
          const proxy = SiteSkeletonGenerator.hookProxy(node);
          if (proxy) {
            targets.push({ node, proxy });
          }
        }
        node = walker.nextNode();
      }
      for (let i = 0; i < targets.length; i++) {
        const { node, proxy } = targets[i];
        try {
          const before = SiteSkeletonGenerator.attributeSnapshot(proxy);
          const details = { uuidMap, direction: "site-to-skeleton" };
          proxy[proxy.haxHooks()["siteToSkeleton"]](details);
          SiteSkeletonGenerator.applyAttributeChanges(before, proxy, node);
        } catch (e) {
          console.warn("siteToSkeleton hook failed for", node.tagName, e);
        }
      }
      return container.innerHTML;
    } catch (e) {
      console.warn("rewriteContentUuids failed, using original content", e);
      return content;
    }
  }

  /**
   * A live, detached stand-in for a custom element found in inert content,
   * so its siteToSkeleton hook can run (an inert document has no element
   * registry, so nothing in it upgrades). Event handler attributes are not
   * copied over. Returns null when the tag has no hook to run.
   * @param {HTMLElement} node - element from the inert document
   * @returns {HTMLElement|null}
   */
  static hookProxy(node) {
    const tag = node.tagName.toLowerCase();
    if (!globalThis.customElements.get(tag)) {
      return null;
    }
    const proxy = globalThis.document.createElement(tag);
    for (const attr of Array.from(node.attributes)) {
      if (!/^on/i.test(attr.name)) {
        proxy.setAttribute(attr.name, attr.value);
      }
    }
    if (
      typeof proxy.haxHooks === "function" &&
      proxy.haxHooks()["siteToSkeleton"]
    ) {
      return proxy;
    }
    return null;
  }

  /**
   * Attribute name -> value map of an element
   * @param {HTMLElement} el
   * @returns {Map}
   */
  static attributeSnapshot(el) {
    const snap = new Map();
    for (const attr of Array.from(el.attributes)) {
      snap.set(attr.name, attr.value);
    }
    return snap;
  }

  /**
   * Copy the attribute changes a hook made on the stand-in back onto the
   * inert element, so the serialized content carries them. Only what the
   * hook changed moves; event handler attributes never do.
   * @param {Map} before - snapshot taken just before the hook ran
   * @param {HTMLElement} proxy - stand-in the hook ran on
   * @param {HTMLElement} node - inert element to update
   */
  static applyAttributeChanges(before, proxy, node) {
    const after = SiteSkeletonGenerator.attributeSnapshot(proxy);
    after.forEach((value, name) => {
      if (!/^on/i.test(name) && before.get(name) !== value) {
        node.setAttribute(name, value);
      }
    });
    before.forEach((value, name) => {
      if (!after.has(name)) {
        node.removeAttribute(name);
      }
    });
  }

  /**
   * Extract file references in the site
   * @param {Map<string, string>} [contents] - page contents already loaded
   *   (loadSiteContents); pages missing from it are loaded here
   * @returns {Array} Array of file paths referenced in the site content
   */
  static async extractSiteFiles(contents = null) {
    const fileReferences = new Set();
    const manifest = toJS(store.manifest);
    const filesBaseUrl = "files/";

    // Get all page content and look for file references
    for (const item of manifest.items) {
      try {
        const content =
          contents && contents.has(item.id)
            ? contents.get(item.id)
            : await store.loadItemContent(item.id);
        if (content) {
          // Look for local file references in the content
          const fileRefs = this.extractFileReferences(content, filesBaseUrl);
          fileRefs.forEach((ref) => fileReferences.add(ref.path));
        }
      } catch (error) {
        console.warn(`Could not process files for page ${item.id}:`, error);
      }
    }

    return Array.from(fileReferences);
  }

  /**
   * Extract file references from content
   * @param {string} content - HTML content
   * @param {string} filesBaseUrl - Base URL for files folder
   * @returns {Array} Array of file references
   */
  static extractFileReferences(content, _filesBaseUrl) {
    const fileRefs = [];
    // Look for attributes like src="files/..." or href="files/..." etc.
    // Ensure the path ends with a file extension
    for (const filePath of extractFilesAttrPaths(content)) {
      fileRefs.push({
        path: filePath,
      });
    }

    return fileRefs;
  }

  /**
   * Safely get metadata value
   * @param {Object} item - Site item
   * @param {string} key - Metadata key
   * @param {*} defaultValue - Default value
   * @returns {*} Metadata value
   */
  static getMetadataValue(item, key, defaultValue) {
    if (item.metadata && item.metadata[key] !== undefined) {
      return item.metadata[key];
    }
    return defaultValue;
  }

  /**
   * Extract relevant metadata for templates
   * @param {Object} metadata - Original metadata
   * @returns {Object} Template-relevant metadata
   */
  static extractRelevantMetadata(metadata) {
    const relevant = {};
    const preserveFields = [
      "wordCount",
      "difficulty",
      "audience",
      "contentType",
    ];

    preserveFields.forEach((field) => {
      if (metadata[field] !== undefined) {
        relevant[field] = metadata[field];
      }
    });

    return relevant;
  }

  /**
   * Extract site categories for template discoverability
   * @param {Object} manifest - Site manifest
   * @returns {Array} Categories array
   */
  static extractSiteCategories(manifest) {
    const metadata = manifest.metadata || {};
    const siteData = metadata.site || {};
    return siteData.category || [];
  }

  /**
   * Extract site tags for template discoverability
   * @param {Object} manifest - Site manifest
   * @returns {Array} Tags array
   */
  static extractSiteTags(manifest) {
    const metadata = manifest.metadata || {};
    const siteData = metadata.site || {};
    return siteData.tags || [];
  }

  /**
   * Extract site settings
   * @param {Object} manifest - Site manifest
   * @returns {Object} Site settings template
   */
  static extractSiteSettings(manifest) {
    const metadata = manifest.metadata || {};
    const siteData = metadata.site || {};
    // instance-specific timestamps never travel into a skeleton
    const settings = this.cleanSiteSettings(siteData.settings || {});

    const extractedSettings = {};

    // Only include non-empty settings
    Object.keys(settings).forEach((key) => {
      const value = settings[key];
      if (
        value !== undefined &&
        value !== null &&
        value !== "" &&
        !(Array.isArray(value) && value.length === 0) &&
        !(typeof value === "object" && Object.keys(value).length === 0)
      ) {
        extractedSettings[key] = value;
      }
    });

    // Reset instance-specific settings to sane defaults so skeletons never
    // carry over the source site's live values.
    extractedSettings.canonical = true;
    extractedSettings.gaID = "";

    return extractedSettings;
  }

  /**
   * Generate downloadable skeleton file
   * @param {Object} skeleton - Skeleton schema
   * @returns {Blob} Downloadable file
   */
  static generateDownloadableFile(skeleton) {
    const content = JSON.stringify(skeleton, null, 2);
    return new Blob([content], { type: "application/json" });
  }

  /**
   * Download skeleton as file
   * @param {Object} skeleton - Skeleton schema
   * @param {string} filename - Download filename
   */
  static downloadSkeleton(skeleton, filename) {
    const defaultFilename = `${skeleton.meta.name.replace(/[^a-z0-9]/gi, "-").toLowerCase()}-skeleton.json`;
    const blob = this.generateDownloadableFile(skeleton);
    const url = URL.createObjectURL(blob);

    const a = document.createElement("a");
    a.href = url;
    a.download = filename || defaultFilename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }
}

export default SiteSkeletonGenerator;
