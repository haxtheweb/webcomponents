/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { resolveThemeThumbnail } from "../utils/haxcms-admin-helpers.js";
import { HaxcmsAdminSectionMixin } from "../admin/HaxcmsAdminSectionMixin.js";
import { html, css } from "lit";
import { toJS } from "mobx";
import { DDD } from "@haxtheweb/d-d-d/d-d-d.js";
import { I18NMixin } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";
import { MicroFrontendRegistry } from "@haxtheweb/micro-frontend-registry/micro-frontend-registry.js";
import { store } from "../haxcms-site-store.js";
import { waitForHAXCMSSiteApiRegistryReady } from "../utils/haxcms-site-api-registry.js";
import "../haxcms-theme-picker.js";
import {
  HaxUiAdminTokens,
  HaxUiAdminPrimitives,
} from "@haxtheweb/d-d-d/lib/HaxUiAdminTokens.js";
import { HaxUiAdminControls } from "@haxtheweb/d-d-d/lib/HaxUiAdminControls.js";
import "@haxtheweb/d-d-d/lib/hax-palette-picker.js";
import { getDDDPaletteOptionByValue } from "@haxtheweb/d-d-d/lib/DDDPaletteRegistry.js";
import "@haxtheweb/a11y-collapse/a11y-collapse.js";
import "@haxtheweb/simple-icon/lib/simple-icon-lite.js";
import "@haxtheweb/simple-icon/lib/simple-icons.js";
import "@haxtheweb/hax-iconset/lib/simple-hax-iconset.js";
import "./haxcms-design-system-picker.js";
import {
  designSystemRecord,
  loadDesignSystemRegistry,
  siteDesignSystemName,
  themeAcceptsDesignSystems,
  themeDefaultDesignSystem,
} from "../utils/HAXCMSDesignSystems.js";

class HAXCMSThemePreviewPanel extends HaxcmsAdminSectionMixin(I18NMixin(DDD)) {
  static get tag() {
    return "haxcms-theme-preview-panel";
  }

  static get properties() {
    return {
      ...super.properties,
      open: { type: Boolean, reflect: true },
      activeTheme: { type: String, attribute: "active-theme" },
      activePalette: { type: String, attribute: "active-palette" },
      selectedTheme: { type: String, attribute: "selected-theme" },
      selectedPalette: { type: String, attribute: "selected-palette" },
      selectedDesignSystem: {
        type: String,
        attribute: "selected-design-system",
      },
      _designSystems: { type: Object, state: true },
      /** "pages" (the site's own) or "specimen" (the Specimen page) */
      _view: { type: String, state: true },
      /** Save this look is asking to confirm */
      _confirming: { type: Boolean, state: true },
      themeOptions: { type: Array, attribute: false },
      loadingThemes: {
        type: Boolean,
        attribute: "loading-themes",
        reflect: true,
      },
      showAllThemes: { type: Boolean, attribute: "show-all-themes" },
      collapsed: { type: Boolean, reflect: true },
      _themesRegistry: { type: Object, attribute: false },
    };
  }

  constructor() {
    super();
    this.open = false;
    this.activeTheme = "";
    this.activePalette = "";
    this.selectedTheme = "";
    this.selectedPalette = "";
    // haxtheweb/issues#3350: "" is DDD
    this.selectedDesignSystem = "";
    this._designSystems = {};
    this._view = "pages";
    this._confirming = false;
    this.themeOptions = [];
    this.loadingThemes = false;
    this.showAllThemes = false;
    this.collapsed = false;
    this._themesRegistry = {};
    this.__snapshotThemeData = null;
    this.__windowKeyHandler = this._windowKeydown.bind(this);
    this.t = this.t || {};
    this.t = {
      ...this.t,
      showThemePreview: "Show Theme Preview",
      hideThemePreview: "Hide Theme Preview",
      themePreviewPanel: "Theme Preview Panel",
      themePreview: "Theme Preview",
      themePreviewDescription:
        "Try a look on this site before you save it. The theme lays out the page, the design system styles what is on it, and the palette adds accent color.",
      hide: "Hide",
      show: "Show",
      yourPages: "Your pages",
      specimenPage: "Specimen page",
      loadingThemes: "Loading themes...",
      theme: "Theme",
      themeHelp: "The layout: menu, header, sidebars and page regions.",
      palette: "Palette",
      paletteHelp:
        "Accent colors: bullets, quote edges, highlight bands and headings set to a palette color. Warning and status colors never change.",
      paletteThemeDefault: "Theme default",
      paletteNumber: "Palette {number}",
      designSystem: "Design system",
      designSystemHelp:
        "Color, type, corners, spacing and density for every block. Most are made by an organization for its own products.",
      designSystemLocked:
        "{theme} draws only with {designSystem}. Pick another theme to try a different design system.",
      cancel: "Cancel",
      settings: "Settings",
      openAppearanceSettings: "Open Appearance Settings",
      saveThisLook: "Save this look",
      saveQuestion: "Make this the site's look?",
      saveQuestionDetail: "Everyone who visits will see it.",
      lookSummary: "{theme} · {designSystem} · {palette}.",
      keepLooking: "Keep looking",
      save: "Save",
    };
    this.registerLocalization({
      context: this,
      localesPath:
        new URL(
          "../../../locales/haxcms-theme-preview-panel.en.json",
          import.meta.url,
        ).href + "/../",
    });
  }

  connectedCallback() {
    super.connectedCallback();
    globalThis.addEventListener("keydown", this.__windowKeyHandler);
    this._captureSessionSnapshot();
    this._hydrateSelectionFromManifest();
    this._loadThemeRegistry();
  }

  disconnectedCallback() {
    store.themePreviewSpecimen = false;
    this._restoreSnapshot();
    globalThis.removeEventListener("keydown", this.__windowKeyHandler);
    super.disconnectedCallback();
  }

  updated(changedProperties) {
    if (super.updated) {
      super.updated(changedProperties);
    }
    if (changedProperties.has("collapsed")) {
      this.dispatchEvent(
        new CustomEvent("haxcms-theme-preview-collapsed-changed", {
          bubbles: true,
          composed: true,
          cancelable: true,
          detail: {
            value: this.collapsed,
          },
        }),
      );
    }
  }

  firstUpdated(changedProperties) {
    if (super.firstUpdated) {
      super.firstUpdated(changedProperties);
    }
    this.setAttribute("tabindex", "-1");
    this.focus();
  }

  static get styles() {
    return [
      super.styles,
      ...HaxUiAdminTokens,
      ...HaxUiAdminPrimitives,
      ...HaxUiAdminControls,
      css`
        /* a HAX UI side panel over the page: a header with Hide at its top
           right, the cascade (Theme, Design system, Palette) as setting
           groups like the HAX tray's Configure / Advanced / Developer, and
           an action bar */
        :host {
          position: fixed;
          top: calc(
            var(--top-bar-height, 64px) + var(--haxcms-top-offset, 0px)
          );
          right: 0;
          bottom: 0;
          width: var(--haxcms-theme-preview-width, 360px);
          display: flex;
          flex-direction: column;
          box-sizing: border-box;
          z-index: calc(var(--ddd-z-modal, 10000) - 2);
          color-scheme: var(--hax-ui-color-scheme, inherit);
          border-left: 1px solid var(--hax-ui-line-strong);
          background-color: var(--hax-ui-surface);
          color: var(--hax-ui-text);
          font-family: var(--hax-ui-admin-font-family);
          font-size: var(--hax-ui-admin-font-size);
          box-shadow: var(--hax-ui-shadow-popover);
          overflow: hidden;
          outline: none;
        }
        /* folded away: only Show stays, in the same top right corner */
        :host([collapsed]) {
          left: auto;
          width: auto;
          bottom: auto;
          border-left: 0;
          box-shadow: none;
          background: transparent;
          overflow: visible;
        }
        :host(:focus-visible) {
          outline: var(--hax-ui-focus-width) solid var(--hax-ui-focus);
          outline-offset: calc(-1 * var(--hax-ui-focus-width));
        }
        .hax-ui-btn simple-icon-lite {
          --simple-icon-width: var(--hax-ui-icon);
          --simple-icon-height: var(--hax-ui-icon);
        }
        .panel-show {
          display: none;
        }
        :host([collapsed]) .panel-show {
          display: inline-flex;
          margin: var(--hax-ui-gap-md);
          box-shadow: var(--hax-ui-shadow-popover);
        }
        .shell {
          display: flex;
          flex-direction: column;
          flex: 1;
          min-height: 0;
        }
        :host([collapsed]) .shell {
          display: none;
        }
        .header {
          padding: var(--hax-ui-gap-md) var(--ddd-spacing-4, 16px)
            var(--hax-ui-gap-lg);
          border-bottom: 1px solid var(--hax-ui-line);
        }
        .title-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: var(--hax-ui-gap-md);
        }
        .title {
          margin: 0;
          font-size: var(--hax-ui-admin-font-size-lg);
          font-weight: var(--ddd-font-weight-bold, 700);
          line-height: 1.2;
        }
        .description,
        .what {
          margin: var(--hax-ui-gap) 0 0;
          font-size: var(--hax-ui-admin-font-size-xs);
          line-height: 1.4;
          color: var(--hax-ui-text-muted);
        }
        .what {
          margin: 0 0 var(--hax-ui-gap-md);
        }
        .views {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: var(--hax-ui-gap-md);
          margin-top: var(--hax-ui-gap-md);
        }
        .views .hax-ui-btn[aria-pressed="true"] {
          background-color: var(--hax-ui-selected);
          border-color: var(--hax-ui-text);
        }
        .sections {
          flex: 1;
          min-height: 0;
          overflow-y: auto;
          overscroll-behavior: contain;
        }
        /* the cascade: HAX UI setting groups, the same rows as the tray's
           Configure / Advanced / Developer (32px, chevron first, bold label,
           a line under), each naming what is picked */
        a11y-collapse {
          margin: 0;
          --a11y-collapse-margin: 0;
          --a11y-collapse-border: none;
          --a11y-collapse-border-between: none;
          --a11y-collapse-vertical-padding: 0;
          --a11y-collapse-horizontal-padding: 0;
          --a11y-collapse-heading-font-weight: 700;
          --a11y-collapse-heading-color: var(--hax-ui-text);
          /* hax:admin-chevron points right: closed as is, open turned down */
          --a11y-collapse-transform-deg: 90deg;
          --a11y-collapse-transform-rotated-deg: 0deg;
          --a11y-collapse-border-radius: 0;
          --a11y-collapse-group-radius: 0;
          --a11y-collapse-heading-hover-background-color: var(
            --hax-ui-control-hover
          );
        }
        a11y-collapse::part(heading-id) {
          flex-direction: row-reverse;
          justify-content: flex-end;
          gap: var(--hax-ui-gap-md);
          min-height: calc(var(--hax-ui-row-height) - 1px);
          padding: 0 var(--hax-ui-gap-lg);
          border-bottom: 1px solid var(--hax-ui-line);
          cursor: pointer;
          transition: background-color var(--hax-ui-duration)
            var(--hax-ui-easing);
        }
        a11y-collapse::part(heading-id):hover {
          background-color: var(--hax-ui-control-hover);
          color: var(--hax-ui-accent-strong);
        }
        a11y-collapse::part(icon) {
          --simple-icon-width: var(--hax-ui-icon);
          --simple-icon-height: var(--hax-ui-icon);
          width: var(--hax-ui-icon);
          height: var(--hax-ui-icon);
          border: none;
          border-radius: 0;
          background-color: transparent;
          color: inherit;
        }
        a11y-collapse::part(tooltip) {
          display: none;
        }
        span[slot="heading"] {
          display: flex;
          align-items: baseline;
          gap: var(--hax-ui-gap-md);
          margin: 0;
          font-size: var(--hax-ui-admin-font-size);
          line-height: calc(var(--hax-ui-row-height) - 1px);
          color: var(--hax-ui-text);
        }
        .group-name {
          font-weight: var(--ddd-font-weight-bold, 700);
        }
        .group-pick {
          font-weight: normal;
          font-size: var(--hax-ui-admin-font-size-xs);
          color: var(--hax-ui-text-muted);
        }
        .group {
          padding: var(--hax-ui-gap-md) var(--hax-ui-gap-lg)
            var(--hax-ui-gap-lg);
          border-bottom: 1px solid var(--hax-ui-line);
        }
        .locked {
          margin: 0;
          padding: var(--hax-ui-gap-md) var(--hax-ui-gap-lg);
          border-inline-start: var(--ddd-border-size-md) solid
            var(--hax-ui-text);
          font-size: var(--hax-ui-admin-font-size-xs);
        }
        .theme-picker {
          --haxcms-theme-picker-min-card-width: 120px;
          --haxcms-theme-picker-mini-preview-height: 64px;
        }
        .actions {
          display: flex;
          flex-wrap: wrap;
          gap: var(--hax-ui-gap-md);
          justify-content: flex-end;
          align-items: center;
          min-height: var(--hax-ui-action-bar-height);
          padding: var(--hax-ui-gap-md) var(--ddd-spacing-4, 16px)
            calc(var(--hax-ui-gap-md) + env(safe-area-inset-bottom, 0px));
          border-top: 1px solid var(--hax-ui-line);
          background-color: var(--hax-ui-surface);
        }
        .confirm-question {
          flex: 1 1 100%;
          margin: 0;
          font-size: var(--hax-ui-admin-font-size-xs);
          line-height: 1.4;
        }
        @media screen and (max-width: 1100px) {
          :host(:not([collapsed])) {
            width: min(100vw, var(--haxcms-theme-preview-width, 360px));
          }
          .theme-picker {
            --haxcms-theme-picker-min-card-width: 96px;
            --haxcms-theme-picker-mini-preview-height: 52px;
          }
          .actions .hax-ui-btn {
            flex: 1 1 auto;
          }
        }
      `,
    ];
  }

  _windowKeydown(e) {
    if (!e || e.defaultPrevented) {
      return;
    }
    if (e.key === "Escape") {
      e.preventDefault();
      this._cancelPreview();
    }
  }

  _captureSessionSnapshot() {
    const manifest = toJS(store.manifest);
    if (
      manifest &&
      manifest.metadata &&
      manifest.metadata.theme &&
      typeof manifest.metadata.theme === "object"
    ) {
      this.__snapshotThemeData = this._cloneData(manifest.metadata.theme);
      this.activeTheme = this.__snapshotThemeData.element
        ? `${this.__snapshotThemeData.element}`
        : "";
      if (
        this.__snapshotThemeData.variables &&
        typeof this.__snapshotThemeData.variables === "object" &&
        typeof this.__snapshotThemeData.variables.palette !== "undefined" &&
        this.__snapshotThemeData.variables.palette !== null
      ) {
        this.activePalette =
          `${this.__snapshotThemeData.variables.palette}`.trim();
      } else if (
        store.themeElement &&
        typeof store.themeElement.dataPalette !== typeof undefined &&
        store.themeElement.dataPalette !== null
      ) {
        this.activePalette = `${store.themeElement.dataPalette}`.trim();
      } else {
        this.activePalette = "";
      }
      return;
    }
    this.__snapshotThemeData = null;
    this.activeTheme = "";
    this.activePalette = "";
  }

  _hydrateSelectionFromManifest() {
    const manifest = toJS(store.manifest);
    let activeTheme = "";
    let activePalette = "";
    if (
      manifest &&
      manifest.metadata &&
      manifest.metadata.theme &&
      typeof manifest.metadata.theme === "object"
    ) {
      if (manifest.metadata.theme.element) {
        activeTheme = `${manifest.metadata.theme.element}`;
      }
      if (
        manifest.metadata.theme.variables &&
        typeof manifest.metadata.theme.variables === "object" &&
        typeof manifest.metadata.theme.variables.palette !== "undefined" &&
        manifest.metadata.theme.variables.palette !== null
      ) {
        activePalette = `${manifest.metadata.theme.variables.palette}`.trim();
      } else if (
        store.themeElement &&
        typeof store.themeElement.dataPalette !== typeof undefined &&
        store.themeElement.dataPalette !== null
      ) {
        activePalette = `${store.themeElement.dataPalette}`.trim();
      }
    }
    this.selectedTheme = activeTheme;
    this.selectedPalette = activePalette;
    this.selectedDesignSystem = siteDesignSystemName(
      manifest && manifest.metadata ? manifest.metadata.theme : null,
    );
    this._whenThemeDefined(this.selectedTheme);
    loadDesignSystemRegistry().then((registry) => {
      this._designSystems =
        registry && typeof registry === "object" ? registry : {};
    });
    if (!this.selectedTheme && this.activeTheme) {
      this.selectedTheme = this.activeTheme;
    }
    if (!this.selectedPalette && this.activePalette) {
      this.selectedPalette = this.activePalette;
    }
  }

  _normalizeThemeMapEntry(incoming = {}, key = "") {
    if (!incoming || typeof incoming !== "object") {
      return {
        element: key,
        name: key,
      };
    }
    const normalized = this._cloneData(incoming);
    if (!normalized.element) {
      normalized.element = key;
    }
    if (!normalized.name) {
      normalized.name = key;
    }
    return normalized;
  }

  _getSupportedPalettesForTheme(themeKey) {
    if (!themeKey) {
      return null;
    }
    // prefer backend registry if available
    const theme = this._themesRegistry && this._themesRegistry[themeKey];
    if (
      theme &&
      Array.isArray(theme.supportedPalettes) &&
      theme.supportedPalettes.length > 0
    ) {
      return theme.supportedPalettes;
    }
    // fallback: read from the custom element class if already defined
    const ElClass = globalThis.customElements.get(themeKey);
    if (ElClass && ElClass.supportedPalettes) {
      const palettes = ElClass.supportedPalettes;
      if (Array.isArray(palettes) && palettes.length > 0) {
        return palettes;
      }
    }
    return null;
  }

  _buildThemeOptions() {
    const options = Object.keys(this._themesRegistry).map((key) => {
      const theme = this._normalizeThemeMapEntry(
        this._themesRegistry[key],
        key,
      );
      const rawPriority =
        typeof theme.priority === "number"
          ? theme.priority
          : Number(theme.priority);
      const priority = Number.isFinite(rawPriority) ? rawPriority : 0;
      return {
        key: key,
        value: key,
        label: theme.name || key,
        name: theme.name || key,
        thumbnail: resolveThemeThumbnail(
          theme.thumbnail || "",
          import.meta.url,
        ),
        hidden: theme.hidden ? true : false,
        terrible: theme.terrible ? true : key.indexOf("terrible") === 0,
        legacy:
          theme.legacy || theme.deprecated || theme.isLegacy ? true : false,
        priority: priority,
      };
    });
    options.sort((a, b) => {
      if (a.priority !== b.priority) {
        return a.priority - b.priority;
      }
      return a.label.localeCompare(b.label);
    });
    if (
      this.selectedTheme &&
      !options.find((option) => option.value === this.selectedTheme)
    ) {
      options.unshift({
        key: this.selectedTheme,
        value: this.selectedTheme,
        label: this.selectedTheme,
        name: this.selectedTheme,
        thumbnail: "",
        hidden: false,
        terrible: false,
        legacy: false,
        priority: -1000,
      });
    }
    this.themeOptions = options;
  }

  _mergeThemeRegistry() {
    const merged = {};
    if (this._themesRegistry && typeof this._themesRegistry === "object") {
      Object.keys(this._themesRegistry).forEach((key) => {
        merged[key] = this._normalizeThemeMapEntry(
          this._themesRegistry[key],
          key,
        );
      });
    }
    this._themesRegistry = merged;
  }

  async _loadThemeRegistry() {
    this.loadingThemes = true;
    this._themesRegistry = {};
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
            this._themesRegistry = registry;
          }
        }
      }
    } catch {
      // intentionally empty
    }
    this._mergeThemeRegistry();
    this._buildThemeOptions();
    this.loadingThemes = false;
    this._applyPreviewToManifest();
  }

  _themeFromRegistry(themeKey = "") {
    if (!themeKey || !this._themesRegistry[themeKey]) {
      return null;
    }
    return this._cloneData(this._themesRegistry[themeKey]);
  }

  _applyPreviewToManifest() {
    if (!store.manifest || !store.manifest.metadata) {
      return;
    }
    if (!store.manifest.metadata.theme) {
      store.manifest.metadata.theme = {};
    }
    const currentTheme =
      store.manifest.metadata.theme &&
      typeof store.manifest.metadata.theme === "object"
        ? this._cloneData(store.manifest.metadata.theme)
        : {};
    const registryTheme =
      this.selectedTheme && this._themeFromRegistry(this.selectedTheme)
        ? this._themeFromRegistry(this.selectedTheme)
        : {};
    const variables = {
      ...(registryTheme.variables && typeof registryTheme.variables === "object"
        ? registryTheme.variables
        : {}),
      ...(currentTheme.variables && typeof currentTheme.variables === "object"
        ? currentTheme.variables
        : {}),
    };
    // a Kit that keeps its palette: the site's own palette stays as it is
    if (!store.platformAllows("palette")) {
      if (
        currentTheme.variables &&
        typeof currentTheme.variables.palette !== "undefined"
      ) {
        variables.palette = currentTheme.variables.palette;
      } else {
        delete variables.palette;
      }
    } else if (this.selectedPalette !== "") {
      variables.palette = this.selectedPalette;
    } else {
      delete variables.palette;
    }
    const regions =
      currentTheme.regions && typeof currentTheme.regions === "object"
        ? this._cloneData(currentTheme.regions)
        : registryTheme.regions && typeof registryTheme.regions === "object"
          ? this._cloneData(registryTheme.regions)
          : {};
    const previewTheme = {
      ...currentTheme,
      ...registryTheme,
      variables: variables,
      regions: regions,
    };
    if (this.selectedTheme) {
      previewTheme.element = this.selectedTheme;
    }
    if (this.selectedDesignSystem) {
      previewTheme.designSystem = this.selectedDesignSystem;
    } else {
      delete previewTheme.designSystem;
    }
    store.manifest.metadata.theme = previewTheme;
  }

  _restoreSnapshot() {
    if (!store.manifest || !store.manifest.metadata) {
      return;
    }
    if (
      this.__snapshotThemeData &&
      typeof this.__snapshotThemeData === "object"
    ) {
      store.manifest.metadata.theme = this._cloneData(this.__snapshotThemeData);
    }
  }

  _themeValueChanged(e) {
    if (!e || !e.detail) {
      return;
    }
    const value =
      typeof e.detail.value === "undefined" || e.detail.value === null
        ? ""
        : `${e.detail.value}`.trim();
    if (!value || value === this.selectedTheme) {
      return;
    }
    this.selectedTheme = value;
    // a palette this theme does not support goes back to its default
    const supported = this._getSupportedPalettesForTheme(value);
    if (
      supported &&
      this.selectedPalette &&
      !supported.map((p) => String(p)).includes(String(this.selectedPalette))
    ) {
      this.selectedPalette = "";
    }
    this._applyPreviewToManifest();
    this._whenThemeDefined(value);
  }

  /** re-render once a theme is defined, so whether it takes a design system shows */
  _whenThemeDefined(themeTag) {
    if (
      themeTag &&
      globalThis.customElements &&
      !globalThis.customElements.get(themeTag)
    ) {
      globalThis.customElements.whenDefined(themeTag).then(() => {
        this.requestUpdate();
      });
    }
  }

  /** the design system picked in the Design system group */
  _designSystemPicked(e) {
    const value =
      e && e.detail && typeof e.detail.value === "string" ? e.detail.value : "";
    if (value === this.selectedDesignSystem) {
      return;
    }
    this.selectedDesignSystem = value;
    this._applyPreviewToManifest();
  }

  /** the picked theme's name, as the theme picker shows it */
  _themeName() {
    const option = (this.themeOptions || []).find(
      (o) => o.value === this.selectedTheme,
    );
    return option ? option.label : this.selectedTheme;
  }

  /**
   * the design system the picked theme draws with: the site's pick when the
   * theme takes one, otherwise the system the theme starts on (DDD when none)
   */
  _designSystemTitle() {
    const name = themeAcceptsDesignSystems(this.selectedTheme)
      ? this.selectedDesignSystem ||
        themeDefaultDesignSystem(this.selectedTheme)
      : "";
    return designSystemRecord(name, this._designSystems).title;
  }

  /**
   * the picked palette in the words the palette picker shows: DDD's palette
   * names, or "Palette N" under a bridged design system
   */
  _paletteName() {
    if (this.selectedPalette === "") {
      return this.t.paletteThemeDefault;
    }
    const option = getDDDPaletteOptionByValue(this.selectedPalette, "");
    const number =
      option && option.dataPalette != null
        ? option.dataPalette
        : this.selectedPalette;
    const bridged =
      this.selectedDesignSystem &&
      themeAcceptsDesignSystems(this.selectedTheme);
    return bridged || !option || !option.label
      ? this.t.paletteNumber.replace("{number}", () => number)
      : option.label;
  }

  /**
   * Your pages or the Specimen page: the site builder draws the Specimen
   * page in the theme while store.themePreviewSpecimen is on
   */
  _setView(view) {
    this._view = view;
    store.themePreviewSpecimen = view === "specimen";
  }

  /**
   * Save this look, after the panel asks once: the editor stages the pick in
   * the Appearance section and saves it (haxcms-site-editor-ui)
   */
  _saveLook() {
    this._confirming = false;
    this._setView("pages");
    this.dispatchEvent(
      new CustomEvent("haxcms-theme-preview-save", {
        bubbles: true,
        composed: true,
        cancelable: true,
        detail: {
          theme: this.selectedTheme,
          palette: this.selectedPalette,
          designSystem: this.selectedDesignSystem,
        },
      }),
    );
  }

  /**
   * the look on the page is now the site's: closing the panel keeps it
   * instead of putting back the one it opened with
   */
  commitPreview() {
    if (store.manifest && store.manifest.metadata) {
      this.__snapshotThemeData = this._cloneData(
        toJS(store.manifest.metadata.theme),
      );
    }
  }

  _paletteValueChanged(e) {
    if (!e || !e.detail) {
      return;
    }
    const value =
      typeof e.detail.value === "undefined" || e.detail.value === null
        ? ""
        : `${e.detail.value}`.trim();
    if (value === this.selectedPalette) {
      return;
    }
    this.selectedPalette = value;
    this._applyPreviewToManifest();
  }

  _cancelPreview() {
    this._setView("pages");
    this._confirming = false;
    this._restoreSnapshot();
    this.dispatchEvent(
      new CustomEvent("haxcms-theme-preview-cancel", {
        bubbles: true,
        composed: true,
        cancelable: true,
        detail: {
          restored: true,
        },
      }),
    );
  }

  _toggleCollapsed() {
    this.collapsed = !this.collapsed;
  }

  _openAdminTheme() {
    this._setView("pages");
    this.dispatchEvent(
      new CustomEvent("haxcms-theme-preview-open-admin", {
        bubbles: true,
        composed: true,
        cancelable: true,
        detail: {
          theme: this.selectedTheme,
          palette: this.selectedPalette,
          designSystem: this.selectedDesignSystem,
        },
      }),
    );
  }

  render() {
    const takesDesignSystem = themeAcceptsDesignSystems(this.selectedTheme);
    const view = this._view || "pages";
    const summary = this.t.lookSummary
      .replace("{theme}", () => this._themeName())
      .replace("{designSystem}", () => this._designSystemTitle())
      .replace("{palette}", () => this._paletteName());
    return html`
      <button
        class="hax-ui-btn panel-show"
        type="button"
        data-testid="haxcms-theme-preview-panel-show"
        @click=${this._toggleCollapsed}
        aria-expanded="false"
      >
        <simple-icon-lite
          icon="image:palette"
          aria-hidden="true"
        ></simple-icon-lite>
        ${this.t.themePreview}
      </button>
      <section class="shell" aria-label="${this.t.themePreviewPanel}">
        <header class="header">
          <div class="title-row">
            <h2 class="title">${this.t.themePreview}</h2>
            <button
              class="hax-ui-btn panel-hide"
              type="button"
              data-testid="haxcms-theme-preview-panel-hide"
              @click=${this._toggleCollapsed}
              aria-expanded="true"
            >
              <simple-icon-lite
                icon="icons:chevron-right"
                aria-hidden="true"
              ></simple-icon-lite>
              ${this.t.hide}
            </button>
          </div>
          <p class="description">${this.t.themePreviewDescription}</p>
          <div class="views" role="group" aria-label="${this.t.show}">
            <button
              class="hax-ui-btn"
              type="button"
              data-testid="haxcms-theme-preview-panel-pages"
              aria-pressed="${view === "pages" ? "true" : "false"}"
              @click=${() => this._setView("pages")}
            >
              <simple-icon-lite
                icon="icons:description"
                aria-hidden="true"
              ></simple-icon-lite>
              ${this.t.yourPages}
            </button>
            <button
              class="hax-ui-btn"
              type="button"
              data-testid="haxcms-theme-preview-panel-specimen"
              aria-pressed="${view === "specimen" ? "true" : "false"}"
              @click=${() => this._setView("specimen")}
            >
              <simple-icon-lite
                icon="editor:format-list-bulleted"
                aria-hidden="true"
              ></simple-icon-lite>
              ${this.t.specimenPage}
            </button>
          </div>
        </header>
        <div class="sections">
          <a11y-collapse heading-button icon="hax:admin-chevron" expanded>
            <span slot="heading"
              ><span class="group-name">${this.t.theme}</span
              ><span class="group-pick">${this._themeName()}</span></span
            >
            <div class="group">
              <p class="what">${this.t.themeHelp}</p>
              ${
                this.loadingThemes
                  ? html`<p class="what" role="status">
                      ${this.t.loadingThemes}
                    </p>`
                  : html`<haxcms-theme-picker
                      class="theme-picker"
                      mini
                      .label=${this.t.theme}
                      .value=${this.selectedTheme}
                      .showStatusFlags=${false}
                      .options=${this.themeOptions}
                      .showAllThemes=${this.showAllThemes}
                      @value-changed=${this._themeValueChanged}
                    ></haxcms-theme-picker>`
              }
            </div>
          </a11y-collapse>
          <a11y-collapse heading-button icon="hax:admin-chevron">
            <span slot="heading"
              ><span class="group-name">${this.t.designSystem}</span
              ><span class="group-pick"
                >${this._designSystemTitle()}</span
              ></span
            >
            <div class="group">
              <p class="what">${this.t.designSystemHelp}</p>
              ${
                takesDesignSystem
                  ? html`<haxcms-design-system-picker
                      .value=${this.selectedDesignSystem}
                      default-name="${themeDefaultDesignSystem(this.selectedTheme)}"
                      @value-changed=${this._designSystemPicked}
                    ></haxcms-design-system-picker>`
                  : html`<p class="locked">
                      ${this.t.designSystemLocked
                        .replace("{theme}", () => this._themeName())
                        .replace("{designSystem}", () =>
                          this._designSystemTitle(),
                        )}
                    </p>`
              }
            </div>
          </a11y-collapse>
          ${
            store.platformAllows("palette")
              ? html`<a11y-collapse heading-button icon="hax:admin-chevron">
                  <span slot="heading"
                    ><span class="group-name">${this.t.palette}</span
                    ><span class="group-pick"
                      >${this._paletteName()}</span
                    ></span
                  >
                  <div class="group">
                    <p class="what">${this.t.paletteHelp}</p>
                    <hax-palette-picker
                      .label=${this.t.palette}
                      .value=${this.selectedPalette}
                      .activeValue=${this.activePalette}
                      .showStatusFlags=${true}
                      .options=${this._getSupportedPalettesForTheme(this.selectedTheme)}
                      @value-changed=${this._paletteValueChanged}
                    ></hax-palette-picker>
                  </div>
                </a11y-collapse>`
              : ""
          }
        </div>
        ${
          this._confirming
            ? html`<div
                class="actions"
                role="group"
                aria-label="${this.t.saveThisLook}"
              >
                <p class="confirm-question">
                  <strong>${this.t.saveQuestion}</strong> ${summary}
                  ${this.t.saveQuestionDetail}
                </p>
                <button
                  class="hax-ui-btn action"
                  type="button"
                  data-testid="haxcms-theme-preview-panel-keep-looking"
                  @click=${() => {
                    this._confirming = false;
                  }}
                >
                  <simple-icon-lite
                    icon="icons:arrow-back"
                    aria-hidden="true"
                  ></simple-icon-lite>
                  ${this.t.keepLooking}
                </button>
                <button
                  class="hax-ui-btn primary action"
                  type="button"
                  data-testid="haxcms-theme-preview-panel-confirm-save"
                  @click=${this._saveLook}
                >
                  <simple-icon-lite
                    icon="icons:check"
                    aria-hidden="true"
                  ></simple-icon-lite>
                  ${this.t.save}
                </button>
              </div>`
            : html`<div class="actions">
                <button
                  class="hax-ui-btn action secondary"
                  type="button"
                  data-testid="haxcms-theme-preview-panel-cancel"
                  @click=${this._cancelPreview}
                >
                  <simple-icon-lite
                    icon="icons:undo"
                    aria-hidden="true"
                  ></simple-icon-lite>
                  ${this.t.cancel}
                </button>
                <button
                  class="hax-ui-btn action"
                  type="button"
                  data-testid="haxcms-theme-preview-panel-settings"
                  @click=${this._openAdminTheme}
                >
                  <simple-icon-lite
                    icon="icons:settings"
                    aria-hidden="true"
                  ></simple-icon-lite>
                  ${this.t.settings}
                </button>
                <button
                  class="hax-ui-btn primary action"
                  type="button"
                  data-testid="haxcms-theme-preview-panel-save"
                  @click=${() => {
                    this._confirming = true;
                  }}
                >
                  <simple-icon-lite
                    icon="icons:save"
                    aria-hidden="true"
                  ></simple-icon-lite>
                  ${this.t.saveThisLook}
                </button>
              </div>`
        }
      </section>
    `;
  }
}

globalThis.customElements.define(
  HAXCMSThemePreviewPanel.tag,
  HAXCMSThemePreviewPanel,
);
export { HAXCMSThemePreviewPanel };
