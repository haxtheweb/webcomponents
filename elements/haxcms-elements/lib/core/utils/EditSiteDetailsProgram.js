/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
/**
 * Rename this site / Update site description / Update site icon / Update
 * site banner / Update banner alt text programs for Merlin: one value, one
 * save, the site-level counterpart of the Rename this page / Update page
 * description / Update page icon programs. Each result fires
 * haxcms-save-site-details, the same single-field save
 * (@site/updateSiteDetails) a theme's in-place controls use, so the value
 * updates in place with a toast and no reload.
 */
import { store } from "@haxtheweb/haxcms-elements/lib/core/haxcms-site-store.js";
import { toJS } from "mobx";
import { MicroFrontendRegistry } from "@haxtheweb/micro-frontend-registry/micro-frontend-registry.js";
import { waitForHAXCMSSiteApiRegistryReady } from "@haxtheweb/haxcms-elements/lib/core/utils/haxcms-site-api-registry.js";

// English defaults; translations come from the context element's this.t
const EDIT_SITE_T = {
  saveSiteTitleValue: "Save site title: {title}",
  saveSiteDescriptionValue: "Save site description: {description}",
  noIconsFoundFor: 'No icons found for "{search}"',
  showingIconsTypeToSearch: "Showing {shown} of {total} icons - type to search",
  useAsSiteBanner: "Use {name} as the site banner",
  saveSiteBannerValue: "Save site banner: {image}",
  removeSiteBanner: "Remove the site banner",
  noSiteImagesFound:
    "No images in this site's files match. Type a web address to use one.",
  saveSiteBannerAltValue: "Save banner alt text: {alt}",
  saveSiteBannerAltEmpty: "Save an empty alt text (decorative banner)",
  noSiteBanner: "This site has no banner yet. Add one with Update site banner.",
};
const _t = (context, key) =>
  context && context.t && context.t[key] ? context.t[key] : EDIT_SITE_T[key];

const _themeVariables = () => {
  const manifest = toJS(store.manifest) || {};
  return manifest.metadata &&
    manifest.metadata.theme &&
    manifest.metadata.theme.variables
    ? manifest.metadata.theme.variables
    : {};
};

const _note = (title, icon, path) => ({
  title: title,
  icon: icon,
  tags: ["info"],
  value: { disabled: true },
  eventName: "disabled",
  path: path,
});

const _save = (title, icon, path, detail) => ({
  title: title,
  icon: icon,
  tags: ["confirm", "save"],
  value: {
    target: globalThis,
    method: "dispatchEvent",
    args: [
      new CustomEvent("haxcms-save-site-details", {
        bubbles: true,
        composed: true,
        cancelable: true,
        detail: detail,
      }),
    ],
  },
  eventName: "super-daemon-element-method",
  path: path,
});

export const createEditSiteTitleProgram = (context) => {
  return async (input) => {
    const manifest = toJS(store.manifest) || {};
    const value =
      input && input.trim() !== "" ? input.trim() : manifest.title || "";
    if (value === "") {
      return [];
    }
    return [
      _save(
        _t(context, "saveSiteTitleValue").replace("{title}", () => value),
        "icons:check",
        "CMS/edit/site-title/confirm",
        { operation: "setTitle", title: value },
      ),
    ];
  };
};

export const createEditSiteDescriptionProgram = (context) => {
  return async (input) => {
    const manifest = toJS(store.manifest) || {};
    const value =
      input && input.trim() !== "" ? input.trim() : manifest.description || "";
    return [
      _save(
        _t(context, "saveSiteDescriptionValue").replace(
          "{description}",
          () => value,
        ),
        "icons:check",
        "CMS/edit/site-description/confirm",
        { operation: "setDescription", description: value },
      ),
    ];
  };
};

export const createEditSiteIconProgram = (context) => {
  return async (input) => {
    const { SimpleIconsetStore } =
      await import("@haxtheweb/simple-icon/lib/simple-iconset.js");
    const allIcons =
      SimpleIconsetStore && SimpleIconsetStore.iconlist
        ? [...SimpleIconsetStore.iconlist].sort()
        : [];
    const searchTerm = input ? input.toLowerCase() : "";
    const icons = searchTerm
      ? allIcons.filter((icon) => icon.toLowerCase().includes(searchTerm))
      : allIcons.slice(0, 50);
    const results = icons.map((icon) =>
      _save(
        `${icon
          .replace(/^.*:/, "")
          .replace(/-/g, " ")
          .replace(/\b\w/g, (l) => l.toUpperCase())} (${icon})`,
        icon,
        `CMS/edit/site-icon/${icon}`,
        { operation: "setIcon", icon: icon },
      ),
    );
    if (results.length === 0) {
      return [
        {
          title: _t(context, "noIconsFoundFor").replace(
            "{search}",
            () => searchTerm,
          ),
          icon: "icons:search",
          tags: ["empty"],
          value: { disabled: true },
          eventName: "disabled",
          path: "No results",
        },
      ];
    }
    if (!searchTerm && allIcons.length > 50) {
      results.push({
        title: _t(context, "showingIconsTypeToSearch")
          .replace("{shown}", 50)
          .replace("{total}", () => allIcons.length),
        icon: "icons:info",
        tags: ["info"],
        value: { disabled: true },
        eventName: "disabled",
        path: "Info",
      });
    }
    return results;
  };
};

// a web address or a path into the site (files/banner.jpg), not a search word
const _looksLikeImageAddress = (value) =>
  /^(https?:)?\/\//i.test(value) ||
  (/^[^\s]+\.[a-z0-9]{2,5}([?#].*)?$/i.test(value) && value.indexOf("/") > -1);

/**
 * Pick the site banner from the site's own images (searched by name), or
 * type a web address; Remove when there is one.
 */
export const createEditSiteBannerProgram = (context) => {
  return async (input) => {
    const term = input ? input.trim() : "";
    const current = _themeVariables().image || "";
    const results = [];
    if (term && _looksLikeImageAddress(term)) {
      results.push(
        _save(
          _t(context, "saveSiteBannerValue").replace("{image}", () => term),
          "icons:check",
          "CMS/edit/site-banner/confirm",
          { operation: "setImage", image: term },
        ),
      );
    } else {
      let files = [];
      try {
        await waitForHAXCMSSiteApiRegistryReady();
        if (
          MicroFrontendRegistry &&
          typeof MicroFrontendRegistry.has === "function" &&
          MicroFrontendRegistry.has("@site/listFiles")
        ) {
          const params = {
            "filter.type": "image",
            "page.limit": 20,
            "page.offset": 0,
          };
          if (term) {
            params["filter.nameContains"] = term;
          }
          const response = await MicroFrontendRegistry.call(
            "@site/listFiles",
            params,
            null,
            context,
          );
          files =
            response && response.data && Array.isArray(response.data.files)
              ? response.data.files
              : [];
        }
      } catch {
        files = [];
      }
      files.forEach((file) => {
        const path = String(file.path || file.url || "").replace(/^\/+/, "");
        if (!path || path === current) {
          return;
        }
        const name = file.name || path.split("/").pop();
        results.push(
          _save(
            _t(context, "useAsSiteBanner").replace("{name}", () => name),
            "image:image",
            `CMS/edit/site-banner/${path}`,
            { operation: "setImage", image: path },
          ),
        );
      });
      if (results.length === 0) {
        results.push(
          _note(_t(context, "noSiteImagesFound"), "icons:search", "No results"),
        );
      }
    }
    if (current) {
      results.push(
        _save(
          _t(context, "removeSiteBanner"),
          "icons:delete",
          "CMS/edit/site-banner/remove",
          { operation: "setImage", image: "" },
        ),
      );
    }
    return results;
  };
};

/** The banner's alt text; empty is a choice (a decorative banner). */
export const createEditSiteBannerAltProgram = (context) => {
  return async (input) => {
    const variables = _themeVariables();
    if (!variables.image) {
      return [_note(_t(context, "noSiteBanner"), "icons:info", "No banner")];
    }
    const value =
      input && input.trim() !== "" ? input.trim() : variables.imageAlt || "";
    return [
      _save(
        value
          ? _t(context, "saveSiteBannerAltValue").replace("{alt}", () => value)
          : _t(context, "saveSiteBannerAltEmpty"),
        "icons:check",
        "CMS/edit/site-banner-alt/confirm",
        { operation: "setImageAlt", imageAlt: value },
      ),
    ];
  };
};
