/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
/**
 * Rename this site / Update site description / Update site icon programs
 * for Merlin: one value, one save, the site-level counterpart of the
 * Rename this page / Update page description / Update page icon programs. Each result fires haxcms-save-site-details, the
 * same single-field save (@site/updateSiteDetails) a theme's in-place
 * controls use, so the value updates in place with a toast and no reload.
 */
import { store } from "@haxtheweb/haxcms-elements/lib/core/haxcms-site-store.js";
import { toJS } from "mobx";

// English defaults; translations come from the context element's this.t
const EDIT_SITE_T = {
  saveSiteTitleValue: "Save site title: {title}",
  saveSiteDescriptionValue: "Save site description: {description}",
  noIconsFoundFor: 'No icons found for "{search}"',
  showingIconsTypeToSearch: "Showing {shown} of {total} icons - type to search",
};
const _t = (context, key) =>
  context && context.t && context.t[key] ? context.t[key] : EDIT_SITE_T[key];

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
