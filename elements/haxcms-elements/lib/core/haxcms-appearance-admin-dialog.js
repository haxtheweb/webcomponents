/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { resolveThemeThumbnail } from "./utils/haxcms-admin-helpers.js";
import { HaxcmsAdminSectionMixin } from "./admin/HaxcmsAdminSectionMixin.js";
import { html, css, nothing } from "lit";
import { live } from "lit/directives/live.js";
import { toJS, reaction } from "mobx";
import {
  HaxUiAdminTokens,
  HaxUiAdminPrimitives,
  HaxUiAdminControls,
  HaxUiAdminIcons,
} from "@haxtheweb/hax-body/lib/hax-ui-styles.js";
import { HaxUiAdminSidePanelFields } from "@haxtheweb/d-d-d/lib/HaxUiAdminControls.js";
import { SimpleColorsSharedStylesGlobal } from "@haxtheweb/simple-colors-shared-styles/simple-colors-shared-styles.js";
import { DDD } from "@haxtheweb/d-d-d/d-d-d.js";
import { I18NMixin } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";
import { store } from "@haxtheweb/haxcms-elements/lib/core/haxcms-site-store.js";
import { MicroFrontendRegistry } from "@haxtheweb/micro-frontend-registry/micro-frontend-registry.js";
import {
  HaxSchematizer,
  HaxElementizer,
} from "@haxtheweb/hax-body-behaviors/lib/HAXFields.js";
import { waitForHAXCMSSiteApiRegistryReady } from "./utils/haxcms-site-api-registry.js";
import {
  applySiteDesignSystem,
  loadDesignSystemRegistry,
  siteDesignSystemName,
  themeAcceptsDesignSystems,
  themeDefaultDesignSystem,
  themeDefaultDesignSystemTitle,
} from "./utils/HAXCMSDesignSystems.js";
import "./ui/haxcms-design-system-picker.js";
import {
  loadThemeSettingsForm,
  saveThemeSettingsValues,
} from "./utils/site-theme-settings.js";
import "@haxtheweb/simple-fields/simple-fields.js";
import "@haxtheweb/simple-icon/lib/simple-icon-lite.js";
import "@haxtheweb/hax-iconset/lib/simple-hax-iconset.js";

// the themes.json shipped with these elements: what each theme is for, for
// the theme browser. Asked for once, when the settings code loads, so it is
// in hand by the time Appearance draws its theme list.
let shippedThemesRequest = null;
function loadShippedThemes() {
  if (!shippedThemesRequest) {
    shippedThemesRequest = fetch(new URL("../themes.json", import.meta.url))
      .then((response) => (response.ok ? response.json() : {}))
      .catch(() => ({}));
  }
  return shippedThemesRequest;
}
loadShippedThemes();

/**
 * `haxcms-appearance-admin-dialog`
 * The Appearance admin section: theme, palette and branding. What the
 * theme's regions show is Appearance › Regions (haxcms-regions-admin):
 * region records, edited where they show (haxtheweb/issues#3408).
 * Renders inside the one admin dialog (haxcms-site-admin) and implements
 * its section contract: it stages edits against the values loaded from the
 * manifest, reports them with `haxcms-admin-section-state`, and its
 * `save()` fires the same `haxcms-save-appearance-settings` event and
 * payload as before. A theme / palette picked in the full-screen theme
 * preview (`applyThemePreviewSelection`) counts as an unsaved change.
 */
class HAXCMSAppearanceAdminDialog extends HaxcmsAdminSectionMixin(
  I18NMixin(DDD),
) {
  static get tag() {
    return "haxcms-appearance-admin-dialog";
  }

  static get properties() {
    return {
      groups: { type: Array },
      errorMessage: { type: String, attribute: "error-message" },
      /** set by haxcms-site-admin: the shell owns the Save button */
      inShell: { type: Boolean, attribute: "in-shell", reflect: true },
    };
  }

  constructor() {
    super();
    this.groups = [];
    this.values = {};
    this.errorMessage = "";
    this.inShell = false;
    this.__baseline = {};
    this.__fieldValues = {};
    this.__fieldLists = new WeakMap();
    this.__valueChangeLock = false;
    this.__themesRegistry = {};
    this.__themesRegistryLoaded = false;
    this.__themePreviewSelection = null;
    this.__designSystems = {};
    // the theme's own settings form (haxtheweb/issues#3467): the theme the
    // group shows and the last form loaded
    this.__themeSettingsTheme = "";
    this.__themeSettingsForm = null;
    this.__themeSettingsRequest = 0;
    this.t = this.t || {};
    this.t = {
      ...this.t,
      palette: "Palette",
      paletteColorsDescription: "The colors the whole theme uses",
      theme: "Theme",
      themeGroupDescription: "Choose the active theme for your site.",
      themeFieldDescription: "Design and presentation layer for your site",
      designSystem: "Design system",
      designSystemDescription:
        "Color, type, corners and density for this theme. The theme keeps its layout.",
      designSystemDefault: "DDD (default)",
      designSystemThemeDefault: "{name} (theme default)",
      paletteGroupDescription: "Control accent colors and DDD palette tokens.",
      accentColor: "Accent color",
      accentColorDescription:
        "Accent color applied to themes that implement it",
      branding: "Branding",
      brandingDescription:
        "Set brand imagery, iconography, and related metadata.",
      image: "Image",
      imageDescription: "Image applied to themes that implement one",
      bannerAlt: "Banner alt",
      bannerAltDescription: "Alternative text for the banner image",
      bannerLink: "Banner link",
      bannerLinkDescription: "Optional banner image link",
      icon: "Icon",
      iconDescription: "Icon to represent the site in themes that implement it",
      unableToLoadAppearanceSettings: "Unable to load appearance settings.",
      appearance: "Appearance",
      appearanceNote: "Configure theme, palette and branding for your site.",
      noAppearanceSettings: "No appearance settings are available.",
      themePreview: "Theme Preview",
      save: "Save",
      changed: "changed",
      accentNone: "None",
      themeSettings: "{name} settings",
      themeSettingsUnnamed: "Theme settings",
      themeSettingsDescription:
        "Options this theme offers. Each theme keeps its own, so switching themes and back keeps them.",
      themeSettingsNotSaved: "Theme settings were not saved: {message}",
    };
    this.registerLocalization({
      context: this,
      localesPath:
        new URL(
          "../../locales/haxcms-appearance-admin-dialog.en.json",
          import.meta.url,
        ).href + "/../",
    });
  }

  connectedCallback() {
    super.connectedCallback();
    this.refreshFromManifest();
    this.__themesRegistryRequest = this._loadThemeRegistry();
    // the manifest is what "saved" means here: when a save (from this
    // section or anywhere else) changes the site's theme details, read
    // them again so Active and the unsaved marks follow it
    if (!this.__themeReaction) {
      this.__themeReaction = reaction(
        () => {
          const manifest = toJS(store.manifest);
          return JSON.stringify(
            manifest && manifest.metadata && manifest.metadata.theme
              ? manifest.metadata.theme
              : null,
          );
        },
        () => {
          this._refreshKeepingStaged();
        },
      );
    }
  }

  /**
   * Resolves once the theme and design system registries have loaded and
   * the section has drawn, so a selection applied after it (Theme
   * Preview's "Save this look") sees every field
   * @returns {Promise}
   */
  async whenReady() {
    await this.__themesRegistryRequest;
    await this.updateComplete;
  }

  static get styles() {
    return [
      super.styles,
      ...HaxUiAdminTokens,
      ...HaxUiAdminPrimitives,
      ...HaxUiAdminControls,
      ...HaxUiAdminSidePanelFields,
      css`
        :host {
          display: block;
          box-sizing: border-box;
          padding: var(--hax-ui-gap) var(--ddd-spacing-6, 24px)
            var(--ddd-spacing-8, 32px);
          font-family: var(--hax-ui-admin-font-family);
          font-size: var(--hax-ui-admin-font-size);
          color: var(--hax-ui-text);
          background-color: var(--hax-ui-surface);
        }
        *,
        *::before,
        *::after {
          box-sizing: border-box;
        }
        /* standalone (not in the one admin dialog): the panel scrolls and
           keeps its own sticky Theme Preview and Save bar */
        :host(:not([in-shell])) {
          --haxcms-admin-panel-height: calc(
            var(--simple-modal-height, 80vh) - var(
                --simple-modal-titlebar-height,
                80px
              ) - var(--ddd-spacing-8, 32px)
          );
          display: flex;
          flex-direction: column;
          min-height: min(60vh, var(--haxcms-admin-panel-height));
          height: var(--haxcms-admin-panel-height);
          max-height: var(--haxcms-admin-panel-height);
          overflow: hidden;
          padding: var(--ddd-spacing-4, 16px);
        }
        .panel-shell {
          display: flex;
          flex-direction: column;
          flex: 1;
          min-height: 0;
        }
        :host(:not([in-shell])) .panel-scroll {
          flex: 1;
          min-height: 0;
          overflow-y: auto;
          overflow-x: hidden;
          padding-right: var(--hax-ui-gap);
        }
        .intro h2 {
          margin: 0 0 var(--hax-ui-gap);
          font-size: var(--ddd-font-size-xs, 20px);
          font-weight: var(--ddd-font-weight-bold, 700);
        }
        .intro p {
          margin: 0 0 var(--hax-ui-gap-lg);
          color: var(--hax-ui-text-muted);
        }
        /* admin fieldset (contract-admin-fieldset), not DDD's content-scale
           details: no +/- marker, no 650px cap, no tinted bar */
        details {
          margin: 0;
          padding: 0;
          max-width: none;
          overflow: visible;
        }
        details > summary::after,
        details[open] > summary::after {
          content: none;
        }
        summary,
        details[open] > summary {
          background-color: transparent;
          color: inherit;
          filter: none;
          font-size: var(--hax-ui-admin-font-size);
          text-wrap: nowrap;
          user-select: none;
          transition: none;
        }
        summary {
          list-style: none;
          cursor: pointer;
          display: flex;
          align-items: center;
          gap: var(--hax-ui-gap-md);
          height: var(--hax-ui-row-height);
          margin-top: var(--ddd-spacing-4, 16px);
          padding: 0 var(--hax-ui-gap-md);
          border-radius: var(--hax-ui-radius);
          font-weight: var(--ddd-font-weight-bold, 700);
        }
        summary::-webkit-details-marker {
          display: none;
        }
        details > summary:hover,
        details[open] > summary:hover {
          background-color: var(--hax-ui-hover);
        }
        summary:focus-visible {
          outline: var(--hax-ui-focus-width) solid var(--hax-ui-focus);
          outline-offset: 2px;
        }
        summary simple-icon-lite {
          --simple-icon-width: var(--hax-ui-icon);
          --simple-icon-height: var(--hax-ui-icon);
        }
        summary .chev {
          transition: transform var(--hax-ui-duration) var(--hax-ui-easing);
        }
        details[open] > summary .chev {
          transform: rotate(90deg);
        }
        summary h3 {
          margin: 0;
          font-size: var(--hax-ui-admin-font-size);
          font-weight: inherit;
        }
        summary .count {
          font-weight: normal;
          font-size: var(--hax-ui-admin-font-size-xs);
          color: var(--hax-ui-text-muted);
        }
        .group-help {
          display: block;
          margin: 2px 0 0;
          padding: 0 var(--hax-ui-gap-md) var(--hax-ui-gap-md)
            calc(
              var(--hax-ui-gap-md) + var(--hax-ui-icon) + var(--hax-ui-gap-md)
            );
          font-size: var(--hax-ui-admin-font-size-xs);
          line-height: 1.35;
          color: var(--hax-ui-text-muted);
        }
        /* one row per field: changed marker, then simple-fields drawn like
           the editor tray's Configure form (label left, control right);
           haxtheweb/issues#3542 E4 */
        .fr {
          display: grid;
          grid-template-columns: 8px minmax(0, 720px);
          gap: var(--hax-ui-gap-md);
          align-items: start;
          padding: var(--hax-ui-gap-sm, 4px) var(--hax-ui-gap-md);
        }
        .fr simple-fields.hax-ui-side-panel {
          --hax-ui-field-label-width-compact: 240px;
        }
        /* the theme browser is a gallery, not a form field: it takes the
           width the panel has, so its cards fill the row instead of three
           columns beside an empty third */
        .fr[data-field="manifest-metadata-theme-element"] {
          grid-template-columns: 8px minmax(0, 1fr);
        }
        .dot {
          display: block;
          width: 8px;
          height: 8px;
          margin-top: 7px;
          border-radius: 50%;
          background-color: var(--hax-ui-accent-strong);
        }
        /* accent color: the HAX UI select every admin dropdown uses, with a
           swatch of the chosen color; label and description stacked above
           it like the palette field */
        /* design system: the same picker as Theme Preview, label and
           description stacked above it like the palette field */
        .design-system-field {
          display: flex;
          flex-direction: column;
          gap: var(--hax-ui-gap-sm, 4px);
          min-width: 0;
        }
        .design-system-field .label {
          margin: 0;
          font-weight: var(--ddd-font-weight-bold, 700);
          font-size: var(--hax-ui-admin-font-size);
          color: var(--hax-ui-text);
        }
        .design-system-field .help {
          margin: 0 0 var(--hax-ui-gap-md);
          font-size: var(--hax-ui-admin-font-size-xs);
          color: var(--hax-ui-text-muted);
        }
        .accent-field {
          display: flex;
          flex-direction: column;
          gap: var(--hax-ui-gap-sm, 4px);
          min-width: 0;
        }
        .accent-field label {
          font-weight: var(--ddd-font-weight-bold, 700);
          font-size: var(--hax-ui-admin-font-size);
          color: var(--hax-ui-text);
        }
        .accent-field .help {
          margin: 0;
          font-size: var(--hax-ui-admin-font-size-xs);
          color: var(--hax-ui-text-muted);
        }
        .accent-control {
          display: flex;
          align-items: center;
          gap: var(--hax-ui-gap-md);
          max-width: 320px;
          margin-top: var(--hax-ui-gap-md);
        }
        .accent-swatch {
          flex: none;
          box-sizing: border-box;
          width: 24px;
          height: 24px;
          border-radius: 50%;
          border: 1px solid var(--hax-ui-line-strong);
        }
        .accent-swatch.none {
          background: linear-gradient(
            135deg,
            transparent calc(50% - 1px),
            var(--hax-ui-text-muted) calc(50% - 1px),
            var(--hax-ui-text-muted) calc(50% + 1px),
            transparent calc(50% + 1px)
          );
        }
        simple-fields {
          display: block;
          min-width: 0;
          --simple-fields-font-size: var(--hax-ui-admin-font-size);
          --simple-fields-font-family: var(--hax-ui-admin-font-family);
          --simple-fields-detail-font-size: var(--hax-ui-admin-font-size-xs);
          --simple-fields-detail-font-family: var(--hax-ui-admin-font-family);
          --simple-fields-color: var(--hax-ui-text);
          --simple-fields-input-background-color: var(--hax-ui-surface);
          --simple-fields-input-border: 1px solid var(--hax-ui-line-strong);
          --simple-fields-background-color: transparent;
          --simple-fields-fieldset-background-color: transparent;
          --simple-fields-border-color: var(--hax-ui-line-strong);
          --simple-fields-border-color-light: var(--hax-ui-line);
          --simple-fields-select-option-background-color: var(--hax-ui-surface);
          --simple-fields-select-option-selected-background-color: var(
            --hax-ui-selected
          );
          --simple-fields-button-background-color: transparent;
          --simple-fields-margin: var(--hax-ui-gap-lg);
          --simple-fields-margin-small: var(--hax-ui-gap-md);
        }
        simple-fields > * {
          margin-bottom: 0;
        }
        simple-fields-field::part(label),
        simple-fields-container::part(label) {
          font-weight: var(--ddd-font-weight-bold, 700);
          font-size: var(--hax-ui-admin-font-size);
        }
        simple-fields-container::part(field-desc) {
          font-size: var(--hax-ui-admin-font-size-xs);
          color: var(--hax-ui-text-muted);
        }
        simple-fields-field[type="text"]::part(option-input) {
          height: var(--ddd-textfield-height-sm, 40px);
          padding: 0 var(--hax-ui-gap-lg);
          border-radius: var(--hax-ui-radius);
        }
        simple-fields *::part(legend) {
          color: var(--hax-ui-text);
          background-color: transparent;
          font-weight: var(--ddd-font-weight-bold, 700);
          font-size: var(--hax-ui-admin-font-size);
        }
        simple-fields-array::part(fieldset) {
          margin: 0;
          padding: 0;
          border: 0;
        }
        simple-fields-array::part(add),
        simple-fields-array::part(expand) {
          min-height: var(--hax-ui-row-height);
          font-size: var(--hax-ui-admin-font-size-xs);
        }
        /* theme cards stay cards at HAX UI scale with the accent outline
           for the selected card; the palette picker takes the accent and
           admin font and draws its own rows */
        haxcms-theme-picker,
        hax-palette-picker {
          --ddd-theme-default-link: var(--hax-ui-accent-strong);
          --haxcms-theme-picker-legend-size: var(--hax-ui-admin-font-size);
          --haxcms-theme-picker-description-size: var(
            --hax-ui-admin-font-size-xs
          );
          --haxcms-theme-picker-theme-name-size: var(
            --hax-ui-admin-font-size-xs
          );
          --haxcms-theme-picker-fallback-size: var(--hax-ui-admin-font-size-xs);
          --haxcms-theme-picker-min-card-width: 140px;
          --haxcms-theme-picker-preview-height: 88px;
          font-family: var(--hax-ui-admin-font-family);
        }
        /* the theme browser takes its own height and the section scrolls:
           one scrollbar, not scrolling facets and cards inside a scrolling
           section (haxtheweb/issues#3542 E6) */
        haxcms-theme-browser {
          --haxcms-theme-browser-height: auto;
        }
        /* status lines are the shared .hax-ui-message (danger tone for
           errors); only the spacing is local */
        .status {
          margin: var(--ddd-spacing-4, 16px) 0 0;
        }
        .actions {
          display: flex;
          justify-content: flex-end;
          gap: var(--hax-ui-gap-md);
          padding-top: var(--ddd-spacing-4, 16px);
          margin-top: var(--hax-ui-gap-lg);
          border-top: 1px solid var(--hax-ui-line);
          background-color: var(--hax-ui-surface);
          position: sticky;
          bottom: 0;
          z-index: 2;
          flex-shrink: 0;
        }
        button.action {
          height: var(--hax-ui-row-height);
          padding: 0 var(--hax-ui-gap-lg);
          border: 1px solid var(--hax-ui-line-strong);
          border-radius: var(--hax-ui-radius);
          font: inherit;
          font-weight: var(--ddd-font-weight-bold, 700);
          color: var(--hax-ui-text);
          background-color: var(--hax-ui-surface);
          cursor: pointer;
        }
        button.action:hover {
          background-color: var(--hax-ui-hover);
        }
        button.action:focus-visible {
          outline: var(--hax-ui-focus-width) solid var(--hax-ui-focus);
          outline-offset: 2px;
        }
        button.action.primary {
          border-color: var(--hax-ui-accent-strong);
          color: var(--hax-ui-on-accent);
          background-color: var(--hax-ui-accent-strong);
        }
        .action[disabled] {
          opacity: 0.45;
          cursor: not-allowed;
        }
        @media (max-width: 768px) {
          :host {
            padding: var(--hax-ui-gap) var(--ddd-spacing-4, 16px)
              var(--ddd-spacing-6, 24px);
          }
          :host(:not([in-shell])) {
            height: auto;
            min-height: 0;
            max-height: calc(
              100dvh - var(
                  --simple-modal-titlebar-mobile-height,
                  var(--simple-modal-titlebar-height, 80px)
                ) - var(--ddd-spacing-4, 16px)
            );
            overflow-y: auto;
          }
          :host(:not([in-shell])) .panel-scroll {
            overflow: visible;
          }
          .fr {
            grid-template-columns: 8px minmax(0, 1fr);
            padding-left: 0;
            padding-right: 0;
          }
          .fr simple-fields.hax-ui-side-panel {
            --hax-ui-field-label-width-compact: var(--ddd-spacing-28, 112px);
          }
          .actions {
            padding-bottom: calc(
              var(--ddd-spacing-3, 12px) + env(safe-area-inset-bottom, 0px)
            );
          }
        }
        @media (prefers-reduced-motion: reduce) {
          summary .chev {
            transition: none;
          }
        }
      `,
    ];
  }

  _normalizeCssVariable(value) {
    if (typeof value !== "string") {
      return value || "";
    }
    return value
      .replace("--simple-colors-default-theme-", "")
      .replace(/-7$/g, "");
  }

  _extractScalarValue(value) {
    if (
      typeof value === "string" ||
      typeof value === "number" ||
      typeof value === "boolean"
    ) {
      return value;
    }
    if (!value || typeof value !== "object") {
      return "";
    }
    const keys = [
      "value",
      "url",
      "src",
      "path",
      "file",
      "icon",
      "element",
      "source",
      "id",
      "name",
    ];
    for (let i = 0; i < keys.length; i++) {
      const key = keys[i];
      if (typeof value[key] === "string" || typeof value[key] === "number") {
        return value[key];
      }
      if (key === "value" && value[key] && typeof value[key] === "object") {
        const nested = this._extractScalarValue(value[key]);
        if (nested !== "") {
          return nested;
        }
      }
    }
    return "";
  }

  _normalizeFieldValue(key, value) {
    if (key === "manifest-metadata-theme-variables-cssVariable") {
      return this._normalizeCssVariable(this._extractScalarValue(value));
    }
    return this._extractScalarValue(value);
  }

  async _loadThemeRegistry() {
    if (this.__themesRegistryLoaded) {
      return;
    }
    this.__themesRegistryLoaded = true;
    const shippedRequest = loadShippedThemes();
    try {
      this.__designSystems = await loadDesignSystemRegistry();
    } catch {
      this.__designSystems = {};
    }
    try {
      await waitForHAXCMSSiteApiRegistryReady();
      if (
        MicroFrontendRegistry &&
        typeof MicroFrontendRegistry.call === "function" &&
        typeof MicroFrontendRegistry.has === "function" &&
        MicroFrontendRegistry.has("@site/listThemes")
      ) {
        const response = await MicroFrontendRegistry.call(
          "@site/listThemes",
          {
            "page.limit": "500",
            includeDisabled: "true",
          },
          null,
          null,
        );
        let status = 0;
        if (response && typeof response.status === "number") {
          status = response.status;
        } else if (response && typeof response.status === "string") {
          const parsed = parseInt(response.status, 10);
          status = Number.isNaN(parsed) ? 0 : parsed;
        }
        if (status === 0 || status === 200) {
          const payload =
            response && response.data && typeof response.data === "object"
              ? response.data
              : {};
          const themes =
            payload && Array.isArray(payload.themes) ? payload.themes : [];
          if (themes.length > 0) {
            const registry = {};
            themes.forEach((theme) => {
              if (!theme || typeof theme !== "object") {
                return;
              }
              const machineName =
                typeof theme.machineName === "string"
                  ? theme.machineName.trim()
                  : "";
              const element =
                typeof theme.element === "string" ? theme.element.trim() : "";
              const key = element || machineName;
              if (!key) {
                return;
              }
              registry[key] = {
                ...theme,
                element: key,
                machineName: machineName || key,
                thumbnail: theme.screenshot || theme.thumbnail || "",
              };
            });
            this.__themesRegistry = registry;
          }
        }
      }
    } catch {
      // intentionally empty
    }
    const shipped = await shippedRequest;
    // read the registry after the wait: it is what the backend answered
    this.__themesRegistry = this._withShippedThemeDetails(
      this.__themesRegistry,
      shipped,
    );
    // rebuild with the registry's theme names and palettes, keeping any
    // edits staged while it loaded
    this._refreshKeepingStaged();
  }

  /**
   * Read the manifest again and put back any edit that is still unsaved.
   * After a save the manifest holds what was staged, so nothing is left
   * staged: the Active flag moves to the saved theme and the section reads
   * as saved.
   */
  _refreshKeepingStaged() {
    const staged = {};
    if (this.groups.length > 0) {
      Object.keys(this.values).forEach((key) => {
        if (this._isChanged(key)) {
          staged[key] = this._cloneData(this.values[key]);
        }
      });
    }
    this.refreshFromManifest();
    if (Object.keys(staged).length > 0 && this.groups.length > 0) {
      this.__valueChangeLock = true;
      Object.assign(this.values, staged);
      if (
        Object.prototype.hasOwnProperty.call(
          staged,
          "manifest-metadata-theme-element",
        )
      ) {
        this._updatePaletteFieldOptions(
          staged["manifest-metadata-theme-element"],
        );
      }
      this._resetFieldValues();
      this._emitState();
      setTimeout(() => {
        this.__valueChangeLock = false;
      }, 0);
    }
  }

  /**
   * The backend lists which themes this site can use and what each one is
   * for (description, priority, use case, layout, design system, inspired
   * by): listThemes sends those browsing fields on every record, with
   * layout always present (null when unset). A backend from before that
   * sends none of them; its themes take them from the themes.json shipped
   * with these elements, keeping the backend's own name, screenshot and
   * flags. A theme themes.json does not know (a custom one) keeps what the
   * backend sent either way.
   */
  _withShippedThemeDetails(registry = {}, shipped = {}) {
    if (!shipped || typeof shipped !== "object") {
      return registry;
    }
    const merged = {};
    Object.keys(registry || {}).forEach((key) => {
      const theme = registry[key] || {};
      const known = shipped[key];
      const sendsBrowsingFields = Object.prototype.hasOwnProperty.call(
        theme,
        "layout",
      );
      if (sendsBrowsingFields || !known || typeof known !== "object") {
        merged[key] = theme;
        return;
      }
      merged[key] = {
        ...theme,
        description: known.description || theme.description || "",
        priority:
          typeof theme.priority === "number" ? theme.priority : known.priority,
        category: Array.isArray(known.category)
          ? known.category
          : theme.category,
        layout: known.layout || theme.layout || null,
        designSystem: known.designSystem || theme.designSystem || null,
        inspiredBy: known.inspiredBy || theme.inspiredBy || null,
        inspiredByTheme: known.inspiredByTheme || theme.inspiredByTheme || null,
        acceptsDesignSystems:
          known.acceptsDesignSystems === true ||
          theme.acceptsDesignSystems === true,
        thumbnail: theme.thumbnail || known.thumbnail || "",
      };
    });
    return merged;
  }

  _themeOptions(currentThemeElement = "") {
    const mergedThemes = {};
    if (this.__themesRegistry && typeof this.__themesRegistry === "object") {
      Object.keys(this.__themesRegistry).forEach((key) => {
        mergedThemes[key] = this._cloneData(this.__themesRegistry[key]);
      });
    }
    const options = Object.keys(mergedThemes).map((key) => {
      const theme =
        mergedThemes[key] && typeof mergedThemes[key] === "object"
          ? mergedThemes[key]
          : {};
      const label = theme && theme.name ? theme.name : key;
      const rawPriority =
        typeof theme.priority === "number"
          ? theme.priority
          : Number(theme.priority);
      const priority = Number.isFinite(rawPriority) ? rawPriority : 0;
      return {
        key: key,
        value: key,
        label: label,
        name: label,
        thumbnail: resolveThemeThumbnail(
          theme && theme.thumbnail ? theme.thumbnail : "",
          import.meta.url,
        ),
        hidden: theme && theme.hidden ? true : false,
        terrible:
          theme && theme.terrible ? true : key.indexOf("terrible") === 0,
        legacy:
          theme && (theme.legacy || theme.deprecated || theme.isLegacy)
            ? true
            : false,
        priority: priority,
        // what the theme browser shows and filters on, from themes.json
        description:
          typeof theme.description === "string" ? theme.description : "",
        category: Array.isArray(theme.category) ? theme.category : [],
        layout: theme.layout || null,
        designSystem: theme.designSystem || null,
        inspiredBy: theme.inspiredBy || null,
        inspiredByTheme: theme.inspiredByTheme || null,
        acceptsDesignSystems: theme.acceptsDesignSystems === true,
      };
    });
    options.sort((a, b) => {
      if (a.priority !== b.priority) {
        return a.priority - b.priority;
      }
      return a.label.localeCompare(b.label);
    });
    if (
      currentThemeElement &&
      !options.find((option) => option.value === currentThemeElement)
    ) {
      options.unshift({
        key: currentThemeElement,
        value: currentThemeElement,
        label: currentThemeElement,
        name: currentThemeElement,
        thumbnail: "",
        hidden: false,
        terrible: false,
        legacy: false,
        priority: -1000,
      });
    }
    return options;
  }

  _getSupportedPalettesForTheme(themeElement) {
    if (!themeElement) {
      return null;
    }
    // prefer backend registry if available
    const theme = this.__themesRegistry && this.__themesRegistry[themeElement];
    if (
      theme &&
      Array.isArray(theme.supportedPalettes) &&
      theme.supportedPalettes.length > 0
    ) {
      return theme.supportedPalettes;
    }
    // fallback: read from the custom element class if already defined
    const ElClass = globalThis.customElements.get(themeElement);
    if (ElClass && ElClass.supportedPalettes) {
      const palettes = ElClass.supportedPalettes;
      if (Array.isArray(palettes) && palettes.length > 0) {
        return palettes;
      }
    }
    return null;
  }

  /**
   * The design system select, for a theme whose chrome takes one (only a
   * theme already loaded can say so), or null
   */
  _designSystemField(themeElement) {
    const names = Object.keys(this.__designSystems || {});
    if (names.length === 0 || !themeAcceptsDesignSystems(themeElement)) {
      return null;
    }
    // a theme that starts on its own system says which one "default" means
    const themeDefault = themeDefaultDesignSystemTitle(
      themeElement,
      this.__designSystems,
    );
    const options = {
      "": themeDefault
        ? this.t.designSystemThemeDefault.replace("{name}", () => themeDefault)
        : this.t.designSystemDefault,
    };
    names.forEach((name) => {
      options[name] = this.__designSystems[name].title || name;
    });
    return {
      property: "manifest-metadata-theme-designSystem",
      title: this.t.designSystem,
      description: this.t.designSystemDescription,
      inputMethod: "select",
      required: false,
      options: options,
    };
  }

  /** show or hide the design system select for the theme now chosen */
  _updateDesignSystemField(themeElement) {
    const index = this.groups.findIndex((g) => g.key === "theme");
    if (index === -1) {
      return;
    }
    const fields = this.groups[index].fields.filter(
      (f) => f.property !== "manifest-metadata-theme-designSystem",
    );
    const field = this._designSystemField(themeElement);
    if (field) {
      fields.push(field);
    }
    this.groups = [
      ...this.groups.slice(0, index),
      { ...this.groups[index], fields: fields },
      ...this.groups.slice(index + 1),
    ];
    this.requestUpdate();
  }

  /**
   * The theme's own settings as a group under Theme, for the theme chosen
   * now (haxtheweb/issues#3467). A theme without a settings form, or a
   * backend without theme settings, has no group. Each theme keeps its own
   * values, so a theme picked here shows that theme's saved settings. The
   * last form loaded is kept, so rebuilding the groups for the same theme
   * puts it back at once (and keeps edits made while something else loaded).
   */
  async _loadThemeSettingsGroup(themeElement) {
    const request = ++this.__themeSettingsRequest;
    const cached = this.__themeSettingsForm;
    if (cached && cached.theme === themeElement) {
      this._applyThemeSettingsForm(cached);
      return;
    }
    // a theme already found to have no settings form is not asked again
    // while the dialog is open: each ask was a 404 (haxtheweb/issues#3466)
    if (!this.__themesWithoutSettings) {
      this.__themesWithoutSettings = new Set();
    }
    if (this.__themesWithoutSettings.has(themeElement)) {
      this._applyThemeSettingsForm(null);
      return;
    }
    this._applyThemeSettingsForm(null);
    const form =
      themeElement && (await this._themeDeclaresSettings(themeElement))
        ? await loadThemeSettingsForm(themeElement)
        : null;
    // a newer pick or a closed dialog wins
    if (request !== this.__themeSettingsRequest || !this.isConnected) {
      return;
    }
    if (themeElement && !form) {
      this.__themesWithoutSettings.add(themeElement);
    }
    this.__themeSettingsForm = form;
    this._applyThemeSettingsForm(form);
  }

  /**
   * Whether a theme has a settings form to ask the site for. A theme in the
   * shipped themes.json has one only when its entry names a settings file;
   * a site's own theme (site.json metadata.theme) only when it does. A
   * theme neither knows (a plugin's) is asked, and the answer is kept.
   * Themes without settings are then never asked, on any load
   * (haxtheweb/issues#3542 E6).
   */
  async _themeDeclaresSettings(themeElement) {
    const listed =
      this.__themesRegistry && typeof this.__themesRegistry === "object"
        ? this.__themesRegistry[themeElement]
        : null;
    if (
      listed &&
      typeof listed === "object" &&
      Object.prototype.hasOwnProperty.call(listed, "settings")
    ) {
      return !!listed.settings;
    }
    const manifest = toJS(store.manifest);
    const own =
      manifest && manifest.metadata && manifest.metadata.theme
        ? manifest.metadata.theme
        : null;
    if (own && own.element === themeElement && own.settings) {
      return true;
    }
    const shipped = await loadShippedThemes();
    if (shipped && shipped[themeElement]) {
      return !!shipped[themeElement].settings;
    }
    return true;
  }

  /** put a theme's settings form (or none) into the groups and values */
  _applyThemeSettingsForm(form) {
    const prefix = "themeSettings-";
    const groups = this.groups.filter((g) => g.key !== "themeSettings");
    Object.keys(this.values)
      .filter((key) => key.startsWith(prefix))
      .forEach((key) => {
        delete this.values[key];
        delete this.__baseline[key];
        delete this.__fieldValues[key];
      });
    this.__themeSettingsTheme = form ? form.theme : "";
    if (form) {
      const fields = form.fields.map((field) => ({
        property: prefix + field.property,
        setting: field.property,
        title: field.title || field.property,
        description: field.description || "",
        // url, email and plain text are all one text field here
        inputMethod: ["url", "email", "textfield"].includes(field.inputMethod)
          ? "textfield"
          : field.inputMethod,
        options: field.options,
        required: false,
      }));
      fields.forEach((field) => {
        const value = Object.prototype.hasOwnProperty.call(
          form.values,
          field.setting,
        )
          ? form.values[field.setting]
          : field.inputMethod === "boolean"
            ? false
            : "";
        this.values[field.property] = value;
        this.__baseline[field.property] = this._cloneData(value);
      });
      // a site's own theme is not in the registry, so it has no name here
      const record = this.__themesRegistry[form.theme];
      const at = groups.findIndex((g) => g.key === "theme");
      groups.splice(at + 1, 0, {
        key: "themeSettings",
        label:
          record && record.name
            ? this.t.themeSettings.replace("{name}", () => record.name)
            : this.t.themeSettingsUnnamed,
        icon: HaxUiAdminIcons.theme,
        description: this.t.themeSettingsDescription,
        open: true,
        fields,
      });
    }
    this.groups = groups;
    this.requestUpdate();
    this._emitState();
  }

  /**
   * Save the theme's settings that changed; a failure is announced and
   * leaves them as they were
   */
  async _saveThemeSettings() {
    const theme = this.__themeSettingsTheme;
    const group = this.groups.find((g) => g.key === "themeSettings");
    if (!theme || !group) {
      return;
    }
    const values = {};
    group.fields.forEach((field) => {
      if (this._isChanged(field.property)) {
        values[field.setting] = this.values[field.property];
      }
    });
    if (Object.keys(values).length === 0) {
      return;
    }
    try {
      const saved = await saveThemeSettingsValues(theme, values);
      if (
        this.__themeSettingsForm &&
        this.__themeSettingsForm.theme === theme
      ) {
        this.__themeSettingsForm = {
          ...this.__themeSettingsForm,
          values: saved,
        };
      }
      group.fields.forEach((field) => {
        if (Object.prototype.hasOwnProperty.call(saved, field.setting)) {
          this.values[field.property] = saved[field.setting];
        }
        this.__baseline[field.property] = this._cloneData(
          this.values[field.property],
        );
      });
      this.requestUpdate();
      this._emitState();
    } catch (e) {
      store.toast(
        this.t.themeSettingsNotSaved.replace("{message}", () => e.message),
        5000,
        { hat: "error" },
      );
    }
  }

  /**
   * Preview a design system on the theme showing now; nothing is saved
   * until Save. Only the theme on screen can show it.
   */
  _previewDesignSystem(name) {
    const showing =
      store.themeElement && store.themeElement.tagName
        ? store.themeElement.tagName.toLowerCase()
        : "";
    if (
      showing &&
      showing === this.values["manifest-metadata-theme-element"] &&
      themeAcceptsDesignSystems(showing)
    ) {
      applySiteDesignSystem(name || "", showing);
    }
  }

  _buildAppearanceGroups(manifest) {
    const themeElement = this._normalizeFieldValue(
      "manifest-metadata-theme-element",
      manifest &&
        manifest.metadata &&
        manifest.metadata.theme &&
        manifest.metadata.theme.element
        ? manifest.metadata.theme.element
        : "",
    );
    const paletteOptions = this._getSupportedPalettesForTheme(themeElement);
    const paletteField = {
      property: "manifest-metadata-theme-variables-palette",
      title: this.t.palette,
      description: this.t.paletteColorsDescription,
      inputMethod: "hax-palette-picker",
      required: false,
    };
    if (paletteOptions) {
      paletteField.options = paletteOptions;
    }
    return [
      {
        key: "theme",
        label: this.t.theme,
        icon: HaxUiAdminIcons.theme,
        description: this.t.themeGroupDescription,
        open: true,
        fields: [
          {
            property: "manifest-metadata-theme-element",
            title: this.t.theme,
            description: this.t.themeFieldDescription,
            // the workbench's search and filters over the theme cards
            inputMethod: "haxcms-theme-browser",
            required: false,
            options: this._themeOptions(themeElement),
            showAllThemes: store.showAllThemes,
            activeValue: themeElement,
          },
          ...[this._designSystemField(themeElement)].filter((f) => f),
        ],
      },
      {
        key: "palette",
        label: this.t.palette,
        icon: HaxUiAdminIcons.palette,
        description: this.t.paletteGroupDescription,
        open: false,
        // a Kit that keeps its palette (platform feature "palette" off)
        // leaves the accent color as the only choice here
        fields: [
          ...(store.platformAllows("palette") ? [paletteField] : []),
          {
            property: "manifest-metadata-theme-variables-cssVariable",
            title: this.t.accentColor,
            description: this.t.accentColorDescription,
            inputMethod: "colorpicker",
            required: true,
          },
        ],
      },
      {
        key: "branding",
        label: this.t.branding,
        icon: HaxUiAdminIcons.branding,
        description: this.t.brandingDescription,
        open: false,
        fields: [
          {
            property: "manifest-metadata-theme-variables-image",
            title: this.t.image,
            description: this.t.imageDescription,
            inputMethod: "haxupload",
            fileActions: true,
            noVoiceRecord: true,
            noScreenRecord: true,
            noCamera: true,
            required: false,
          },
          {
            property: "manifest-metadata-theme-variables-imageAlt",
            title: this.t.bannerAlt,
            description: this.t.bannerAltDescription,
            inputMethod: "textfield",
            required: false,
            noVoiceRecord: true,
          },
          {
            property: "manifest-metadata-theme-variables-imageLink",
            title: this.t.bannerLink,
            description: this.t.bannerLinkDescription,
            inputMethod: "textfield",
            required: false,
          },
          {
            property: "manifest-metadata-theme-variables-icon",
            title: this.t.icon,
            description: this.t.iconDescription,
            inputMethod: "iconpicker",
            required: false,
          },
        ],
      },
    ];
  }

  _buildValueState(manifest) {
    const values = {};
    const metadata =
      manifest && manifest.metadata && manifest.metadata.theme
        ? manifest.metadata.theme
        : {};
    const variables = metadata.variables ? metadata.variables : {};
    values["manifest-metadata-theme-element"] = this._normalizeFieldValue(
      "manifest-metadata-theme-element",
      metadata.element,
    );
    values["manifest-metadata-theme-designSystem"] =
      typeof metadata.designSystem === "string" ? metadata.designSystem : "";
    values["manifest-metadata-theme-variables-image"] =
      this._normalizeFieldValue(
        "manifest-metadata-theme-variables-image",
        variables.image,
      );
    values["manifest-metadata-theme-variables-imageAlt"] =
      this._normalizeFieldValue(
        "manifest-metadata-theme-variables-imageAlt",
        variables.imageAlt,
      );
    values["manifest-metadata-theme-variables-imageLink"] =
      this._normalizeFieldValue(
        "manifest-metadata-theme-variables-imageLink",
        variables.imageLink,
      );
    values["manifest-metadata-theme-variables-cssVariable"] =
      this._normalizeFieldValue(
        "manifest-metadata-theme-variables-cssVariable",
        variables.cssVariable,
      );
    if (
      typeof variables.palette !== "undefined" &&
      variables.palette !== null
    ) {
      values["manifest-metadata-theme-variables-palette"] =
        this._normalizeFieldValue(
          "manifest-metadata-theme-variables-palette",
          variables.palette,
        );
    } else if (
      store.themeElement &&
      typeof store.themeElement.dataPalette !== typeof undefined &&
      store.themeElement.dataPalette !== null
    ) {
      values["manifest-metadata-theme-variables-palette"] =
        `${store.themeElement.dataPalette}`.trim();
    } else {
      values["manifest-metadata-theme-variables-palette"] = "";
    }
    values["manifest-metadata-theme-variables-icon"] =
      this._normalizeFieldValue(
        "manifest-metadata-theme-variables-icon",
        variables.icon,
      );
    return values;
  }

  refreshFromManifest() {
    const manifest = toJS(store.manifest);
    if (!manifest || !manifest.metadata) {
      this.groups = [];
      this.values = {};
      this.__baseline = {};
      this.__fieldValues = {};
      this.errorMessage = this.t.unableToLoadAppearanceSettings;
      this._emitState();
      return;
    }
    this.__valueChangeLock = true;
    this.errorMessage = "";
    this.groups = this._buildAppearanceGroups(manifest);
    this.values = this._buildValueState(manifest);
    // the manifest is the baseline; a theme preview pick on top of it is an
    // unsaved change
    this.__baseline = this._cloneData(this.values);
    this._loadThemeSettingsGroup(
      this.values["manifest-metadata-theme-element"],
    );
    this._applyStoredThemePreviewSelection();
    this._resetFieldValues();
    this._emitState();
    setTimeout(() => {
      this.__valueChangeLock = false;
    }, 0);
  }

  /** closing without saving drops a design system preview */
  disconnectedCallback() {
    if (
      this.groups.length > 0 &&
      this._isChanged("manifest-metadata-theme-designSystem")
    ) {
      this._previewDesignSystem(
        this.__baseline["manifest-metadata-theme-designSystem"],
      );
    }
    if (this.__themeReaction) {
      this.__themeReaction();
      this.__themeReaction = null;
    }
    super.disconnectedCallback();
  }

  _applyStoredThemePreviewSelection() {
    if (
      !this.__themePreviewSelection ||
      !this.values ||
      typeof this.values !== "object"
    ) {
      return;
    }
    const selection = this.__themePreviewSelection;
    const hasTheme =
      typeof selection.theme !== "undefined" && selection.theme !== null;
    // the Kit's palette stays when the platform does not allow changing it
    const hasPalette =
      typeof selection.palette !== "undefined" &&
      store.platformAllows("palette");
    if (hasTheme) {
      this.values["manifest-metadata-theme-element"] =
        this._normalizeFieldValue(
          "manifest-metadata-theme-element",
          selection.theme,
        );
    }
    if (hasPalette) {
      this.values["manifest-metadata-theme-variables-palette"] =
        this._normalizeFieldValue(
          "manifest-metadata-theme-variables-palette",
          selection.palette,
        );
    }
    // the design system picked in Theme Preview (haxtheweb/issues#3350)
    if (typeof selection.designSystem === "string") {
      this.values["manifest-metadata-theme-designSystem"] =
        siteDesignSystemName({ designSystem: selection.designSystem });
    }
  }

  applyThemePreviewSelection(selection = {}) {
    if (!selection || typeof selection !== "object") {
      return;
    }
    const hasTheme =
      typeof selection.theme !== "undefined" && selection.theme !== null;
    const hasPalette = typeof selection.palette !== "undefined";
    if (!hasTheme && !hasPalette) {
      return;
    }
    this.__themePreviewSelection = {};
    if (hasTheme) {
      this.__themePreviewSelection.theme = selection.theme;
    }
    if (hasPalette) {
      this.__themePreviewSelection.palette = selection.palette;
    }
    if (typeof selection.designSystem === "string") {
      this.__themePreviewSelection.designSystem = selection.designSystem;
    }
    this.__valueChangeLock = true;
    this._applyStoredThemePreviewSelection();
    this._updateDesignSystemField(
      this.values["manifest-metadata-theme-element"],
    );
    if (typeof selection.designSystem === "string") {
      this._previewDesignSystem(
        this.values["manifest-metadata-theme-designSystem"],
      );
    }
    this._resetFieldValues();
    this.requestUpdate();
    this._emitState();
    setTimeout(() => {
      this.__valueChangeLock = false;
    }, 0);
  }

  _openThemePreviewTap() {
    if (this.groups.length === 0) {
      return;
    }
    store.playSound("click");
    globalThis.dispatchEvent(
      new CustomEvent("simple-modal-hide", {
        bubbles: true,
        cancelable: true,
        detail: {},
      }),
    );
    setTimeout(() => {
      globalThis.dispatchEvent(
        new CustomEvent("haxcms-open-theme-preview-program", {
          bubbles: true,
          composed: true,
          cancelable: true,
          detail: {
            source: "appearance-admin-dialog",
          },
        }),
      );
    }, 0);
  }

  /**
   * Theme Preview from the shell's header. Opening it leaves the shell, so
   * with unsaved changes the shell asks first (Stay / Discard and leave /
   * Save and leave) through its public requestLeave.
   */
  _openThemePreviewFromShell() {
    if (this.groups.length === 0) {
      return;
    }
    const shell = this.parentNode;
    if (shell && typeof shell.requestLeave === "function") {
      shell.requestLeave(() => this._openThemePreviewTap());
      return;
    }
    this._openThemePreviewTap();
  }

  /** section contract: header actions the shell renders */
  runHeaderAction(id) {
    if (id === "themePreview") {
      this._openThemePreviewFromShell();
    }
  }

  /** the value object each field's simple-fields renders */
  _resetFieldValues() {
    this.__fieldValues = {};
    this.groups.forEach((group) => {
      group.fields.forEach((field) => {
        const key = field.property;
        this.__fieldValues[key] = {
          [key]:
            typeof this.values[key] !== "undefined"
              ? this._cloneData(this.values[key])
              : "",
        };
      });
    });
  }

  _fieldValue(field) {
    const key = field.property;
    if (!this.__fieldValues[key]) {
      this.__fieldValues[key] = {
        [key]:
          typeof this.values[key] !== "undefined"
            ? this._cloneData(this.values[key])
            : "",
      };
    }
    return this.__fieldValues[key];
  }

  /** a stable one-field list per field, so re-renders keep the inputs */
  _fieldList(field) {
    if (!this.__fieldLists.has(field)) {
      this.__fieldLists.set(field, [field]);
    }
    return this.__fieldLists.get(field);
  }

  _onFieldValueChanged(e) {
    if (this.__valueChangeLock) {
      return;
    }
    if (!e || !e.detail || !e.detail.value) {
      return;
    }
    const incoming = this._cloneData(e.detail.value);
    let changed = false;
    Object.keys(incoming).forEach((key) => {
      const normalizedValue = this._normalizeFieldValue(key, incoming[key]);
      if (
        JSON.stringify(this.values[key]) !== JSON.stringify(normalizedValue)
      ) {
        this.values[key] = normalizedValue;
        // keep the same object so simple-fields is not rebuilt mid-edit
        if (this.__fieldValues[key]) {
          this.__fieldValues[key][key] = this._cloneData(normalizedValue);
        }
        changed = true;
      }
    });
    if (!changed) {
      return;
    }
    // if the theme changed, update the palette field options and whether
    // it takes a design system
    if (
      Object.prototype.hasOwnProperty.call(
        incoming,
        "manifest-metadata-theme-element",
      )
    ) {
      const themeTag = this.values["manifest-metadata-theme-element"];
      this._updatePaletteFieldOptions(themeTag);
      this._updateDesignSystemField(themeTag);
      this._loadThemeSettingsGroup(themeTag);
      // without a backend registry, the palettes a theme supports are known
      // once its class loads; check the palette again then
      if (
        themeTag &&
        !this.__themesRegistry[themeTag] &&
        globalThis.customElements &&
        !globalThis.customElements.get(themeTag)
      ) {
        globalThis.customElements.whenDefined(themeTag).then(() => {
          if (this.values["manifest-metadata-theme-element"] === themeTag) {
            this._updatePaletteFieldOptions(themeTag);
            this._emitState();
          }
        });
      }
    }
    if (
      Object.prototype.hasOwnProperty.call(
        incoming,
        "manifest-metadata-theme-designSystem",
      )
    ) {
      this._previewDesignSystem(
        this.values["manifest-metadata-theme-designSystem"],
      );
    }
    this.requestUpdate();
    this._emitState();
  }

  /** a field's value in the form it is saved, for comparing */
  _savedForm(key, value) {
    return this._normalizeFieldValue(
      key,
      typeof value === "undefined" ? "" : value,
    );
  }

  _isChanged(key) {
    return (
      JSON.stringify(this._savedForm(key, this.values[key])) !==
      JSON.stringify(this._savedForm(key, this.__baseline[key]))
    );
  }

  /** section contract: labels of fields that differ from the manifest */
  get changedFields() {
    const changed = [];
    this.groups.forEach((group) => {
      group.fields.forEach((field) => {
        if (this._isChanged(field.property)) {
          changed.push(field.title);
        }
      });
    });
    return changed;
  }

  /** section contract: same rule as the old Save button */
  get canSave() {
    return this.groups.length > 0 && !this.errorMessage;
  }

  _emitState() {
    const changed = this.changedFields;
    const detail = {
      dirty: changed.length > 0,
      changes: changed,
      canSave: this.canSave,
    };
    if (this.inShell) {
      detail.headerActions = [
        {
          id: "themePreview",
          label: this.t.themePreview,
          icon: HaxUiAdminIcons.preview,
          disabled: this.groups.length === 0,
        },
      ];
    }
    this._dispatchSectionState(detail);
  }

  /** section contract: restore the values loaded from the manifest */
  discard() {
    this.__themePreviewSelection = null;
    this.__valueChangeLock = true;
    const previewed = this._isChanged("manifest-metadata-theme-designSystem");
    this.values = this._cloneData(this.__baseline) || {};
    this._updatePaletteFieldOptions(
      this.values["manifest-metadata-theme-element"],
    );
    this._updateDesignSystemField(
      this.values["manifest-metadata-theme-element"],
    );
    this._loadThemeSettingsGroup(
      this.values["manifest-metadata-theme-element"],
    );
    if (previewed) {
      this._previewDesignSystem(
        this.values["manifest-metadata-theme-designSystem"],
      );
    }
    this._resetFieldValues();
    this.requestUpdate();
    this._emitState();
    setTimeout(() => {
      this.__valueChangeLock = false;
    }, 0);
  }

  _updatePaletteFieldOptions(themeElement) {
    if (!themeElement || !this.groups) {
      return;
    }
    const paletteOptions = this._getSupportedPalettesForTheme(themeElement);
    const paletteGroupIndex = this.groups.findIndex((g) => g.key === "palette");
    if (paletteGroupIndex === -1) {
      return;
    }
    const paletteGroup = {
      ...this.groups[paletteGroupIndex],
      fields: [...this.groups[paletteGroupIndex].fields],
    };
    const paletteFieldIndex = paletteGroup.fields.findIndex(
      (f) => f.property === "manifest-metadata-theme-variables-palette",
    );
    if (paletteFieldIndex === -1) {
      return;
    }
    const paletteField = { ...paletteGroup.fields[paletteFieldIndex] };
    if (paletteOptions) {
      paletteField.options = paletteOptions;
      // a palette kept from the previous theme that this one does not
      // support goes back to the theme's default, so it cannot be saved
      const paletteKey = "manifest-metadata-theme-variables-palette";
      const current = this.values[paletteKey];
      if (
        current !== undefined &&
        current !== null &&
        current !== "" &&
        !paletteOptions.map((p) => String(p)).includes(String(current))
      ) {
        this.values[paletteKey] = "";
        // a new value object, so the picker redraws with no palette chosen
        this.__fieldValues[paletteKey] = { [paletteKey]: "" };
      }
    } else if (Object.prototype.hasOwnProperty.call(paletteField, "options")) {
      delete paletteField.options;
    }
    paletteGroup.fields[paletteFieldIndex] = paletteField;
    this.groups = [
      ...this.groups.slice(0, paletteGroupIndex),
      paletteGroup,
      ...this.groups.slice(paletteGroupIndex + 1),
    ];
    this.requestUpdate();
  }

  _buildSavePayload() {
    const manifest = toJS(store.manifest);
    let siteName = "";
    if (
      manifest &&
      manifest.metadata &&
      manifest.metadata.site &&
      manifest.metadata.site.name
    ) {
      siteName = manifest.metadata.site.name;
    }
    const theme = {};
    this.groups.forEach((group) => {
      // the theme's own settings are saved through their own route
      if (group.key === "themeSettings") {
        return;
      }
      group.fields.forEach((field) => {
        const key = field.property;
        // the design system goes only when edited, so a save that doesn't
        // touch it is the same request older backends (which don't know
        // the field) have always accepted
        if (
          key === "manifest-metadata-theme-designSystem" &&
          !this._isChanged(key)
        ) {
          return;
        }
        const value =
          typeof this.values[key] !== "undefined"
            ? this._cloneData(this.values[key])
            : "";
        theme[key] = this._normalizeFieldValue(key, value);
      });
    });
    return {
      site: {
        name: siteName,
      },
      manifest: {
        theme: theme,
      },
    };
  }

  /**
   * section contract: send the save. Fires the same
   * haxcms-save-appearance-settings event and payload as the old Save
   * button; the shell waits for haxcms-admin-save-result.
   * @returns {boolean} true when a save was sent
   */
  save() {
    if (!this.canSave) {
      return false;
    }
    store.playSound("click");
    this._saveThemeSettings();
    globalThis.dispatchEvent(
      new CustomEvent("haxcms-save-appearance-settings", {
        bubbles: true,
        composed: true,
        cancelable: true,
        detail: this._buildSavePayload(),
      }),
    );
    if (!this.inShell) {
      setTimeout(() => {
        globalThis.dispatchEvent(
          new CustomEvent("simple-modal-hide", {
            bubbles: true,
            cancelable: true,
            detail: {},
          }),
        );
      }, 0);
    }
    return true;
  }

  /** the standalone Save button */
  _saveAppearanceSettingsTap() {
    this.save();
  }

  _renderField(group, field) {
    const changed = this._isChanged(field.property);
    return html`<div
      class="fr"
      data-field="${field.property}"
      ?data-changed="${changed}"
    >
      ${
        changed
          ? html`<span
              class="dot"
              role="img"
              aria-label="${this.t.changed}: ${field.title}"
            ></span>`
          : html`<span></span>`
      }
      ${
        field.property === "manifest-metadata-theme-variables-cssVariable"
          ? this._renderAccentField(field)
          : field.property === "manifest-metadata-theme-designSystem"
            ? this._renderDesignSystemField(field)
            : html`<simple-fields
                class="hax-ui-side-panel"
                .disableAutofocus="${true}"
                data-group="${group.key}"
                .fields="${this._fieldList(field)}"
                .value="${this._fieldValue(field)}"
                .schematizer="${HaxSchematizer}"
                .elementizer="${HaxElementizer}"
                @value-changed="${this._onFieldValueChanged}"
              ></simple-fields>`
      }
    </div>`;
  }

  /** the simple-colors accent names, in their own order */
  _accentNames() {
    const colors =
      SimpleColorsSharedStylesGlobal && SimpleColorsSharedStylesGlobal.colors
        ? SimpleColorsSharedStylesGlobal.colors
        : {};
    return Object.keys(colors).filter((name) => name !== "accent");
  }

  /** "deep-purple" reads as "Deep purple" */
  _accentLabel(name) {
    const words = String(name).split("-").join(" ");
    return words.charAt(0).toUpperCase() + words.slice(1);
  }

  /**
   * The design system field draws the same picker as Theme Preview: each
   * system with its icon, maker and origin, and what the picked one is for
   */
  _renderDesignSystemField(field) {
    const key = field.property;
    const themeElement = this.values["manifest-metadata-theme-element"];
    return html`<div class="design-system-field">
      <p class="label">${field.title}</p>
      ${
        field.description
          ? html`<p class="help">${field.description}</p>`
          : nothing
      }
      <haxcms-design-system-picker
        label="${field.title}"
        .value="${this._fieldValue(field)[key] || ""}"
        default-name="${themeDefaultDesignSystem(themeElement)}"
        @value-changed="${(e) =>
          this._onFieldValueChanged({
            detail: { value: { [key]: e.detail.value } },
          })}"
      ></haxcms-design-system-picker>
    </div>`;
  }

  /**
   * The accent color as the HAX UI select. Its value is the same accent
   * name the simple-colors picker gave ("red", "" for none), so what is
   * saved does not change; it goes through the same value-changed path.
   */
  _renderAccentField(field) {
    const key = field.property;
    const id = "accent-" + key;
    const current = this._fieldValue(field)[key] || "";
    const names = this._accentNames();
    if (current && !names.includes(current)) {
      names.push(current);
    }
    return html`<div class="accent-field">
      <label for="${id}">${field.title}</label>
      ${
        field.description
          ? html`<p class="help" id="${id}-help">${field.description}</p>`
          : nothing
      }
      <div class="accent-control">
        <span
          class="accent-swatch ${current ? "" : "none"}"
          aria-hidden="true"
          style="${
            current
              ? `background-color: var(--simple-colors-default-theme-${current}-7)`
              : ""
          }"
        ></span>
        <select
          id="${id}"
          class="hax-ui-select"
          name="${key}"
          .value="${live(current)}"
          aria-describedby="${field.description ? id + "-help" : nothing}"
          @change="${(e) =>
            this._onFieldValueChanged({
              detail: { value: { [key]: e.target.value } },
            })}"
        >
          <option value="" ?selected="${!current}">${this.t.accentNone}</option>
          ${names.map(
            (name) =>
              html`<option value="${name}" ?selected="${name === current}">
                ${this._accentLabel(name)}
              </option>`,
          )}
        </select>
      </div>
    </div>`;
  }

  _renderGroup(group) {
    const count = group.fields.filter((field) =>
      this._isChanged(field.property),
    ).length;
    return html`
      <details ?open="${group.open}" data-group="${group.key}">
        <summary>
          <simple-icon-lite
            class="chev"
            icon="${HaxUiAdminIcons.chevron}"
            aria-hidden="true"
          ></simple-icon-lite>
          <simple-icon-lite
            icon="${group.icon}"
            aria-hidden="true"
          ></simple-icon-lite>
          <h3>${group.label}</h3>
          ${
            count > 0
              ? html`<span
                  class="dot"
                  role="img"
                  aria-label="${this.t.changed}"
                ></span>`
              : nothing
          }
        </summary>
        ${
          group.description
            ? html`<span class="group-help">${group.description}</span>`
            : nothing
        }
        ${group.fields.map((field) => this._renderField(group, field))}
      </details>
    `;
  }

  render() {
    return html`
      <div class="panel-shell">
        <div class="panel-scroll">
          ${
            !this.inShell
              ? html`<div class="intro">
                  <h2>${this.t.appearance}</h2>
                  <p>${this.t.appearanceNote}</p>
                </div>`
              : nothing
          }
          ${
            this.errorMessage
              ? html`<p
                  class="hax-ui-message status"
                  data-tone="danger"
                  role="alert"
                >
                  ${this.errorMessage}
                </p>`
              : nothing
          }
          ${
            !this.errorMessage && this.groups.length === 0
              ? html`<p class="hax-ui-message status">
                  ${this.t.noAppearanceSettings}
                </p>`
              : nothing
          }
          ${
            !this.errorMessage
              ? this.groups.map((group) => this._renderGroup(group))
              : nothing
          }
        </div>
        ${
          !this.inShell
            ? html`<div class="actions">
                <button
                  type="button"
                  class="action"
                  @click="${this._openThemePreviewTap}"
                  ?disabled="${this.groups.length === 0}"
                >
                  ${this.t.themePreview}
                </button>
                <button
                  type="button"
                  class="action primary"
                  @click="${this._saveAppearanceSettingsTap}"
                  ?disabled="${this.groups.length === 0}"
                >
                  ${this.t.save}
                </button>
              </div>`
            : nothing
        }
      </div>
    `;
  }
}

globalThis.customElements.define(
  HAXCMSAppearanceAdminDialog.tag,
  HAXCMSAppearanceAdminDialog,
);

export { HAXCMSAppearanceAdminDialog };
