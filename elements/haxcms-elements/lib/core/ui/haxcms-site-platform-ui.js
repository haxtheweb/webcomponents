/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { compareCategories } from "../utils/haxcms-admin-helpers.js";
import { HaxcmsAdminSectionMixin } from "../admin/HaxcmsAdminSectionMixin.js";
import { html, css, nothing } from "lit";
import { autorun, toJS } from "mobx";
import { DDD } from "@haxtheweb/d-d-d/d-d-d.js";
import { HAXStore } from "@haxtheweb/hax-body/lib/hax-store.js";
import { store } from "@haxtheweb/haxcms-elements/lib/core/haxcms-site-store.js";
import { HAXCMSI18NMixin } from "../utils/HAXCMSI18NMixin.js";
import {
  HaxUiAdminStyles,
  HaxUiAdminIcons,
} from "@haxtheweb/d-d-d/lib/HaxUiAdminStyles.js";
import { HaxUiAdminSimpleFields } from "@haxtheweb/d-d-d/lib/HaxUiAdminControls.js";
import "@haxtheweb/simple-fields/lib/simple-fields-field.js";
import "@haxtheweb/simple-icon/lib/simple-icon-lite.js";
import "@haxtheweb/hax-iconset/lib/simple-hax-iconset.js";

const FEATURE_DEFS = [
  {
    key: "addPage",
    label: "Add pages",
    icon: "hax:add-page",
    group: "CMS",
    description:
      "Allows creating new pages from the top bar, outline actions, and command search actions.",
  },
  {
    key: "deletePage",
    label: "Delete pages",
    icon: HaxUiAdminIcons.delete,
    group: "CMS",
    description:
      "Allows deleting pages from page actions, outline actions, and related admin flows.",
  },
  {
    key: "outlineDesigner",
    label: "Outline designer",
    icon: HaxUiAdminIcons.structure,
    group: "CMS",
    description:
      "Enables site structure tools, including outline actions and Structure admin operations.",
  },
  {
    // Keep "insights" as the platform feature key for compatibility; this controls Reports UI.
    key: "insights",
    label: "Reports",
    icon: HaxUiAdminIcons.reports,
    group: "CMS",
    description:
      "Enables Reports in admin and command search so analytics and insights views are available.",
  },
  {
    key: "siteManifest",
    label: "Site settings",
    icon: "hax:home-edit",
    group: "CMS",
    description:
      "Controls Site Settings sections for Details, Blocks, and Editor configuration.",
  },
  {
    key: "themeManifest",
    label: "Theme settings",
    icon: "hax:home-edit",
    group: "CMS",
    description:
      "Enables the Appearance/Theme settings section in site administration.",
  },
  {
    key: "palette",
    label: "Change palette",
    icon: "image:palette",
    group: "CMS",
    description:
      "Lets site owners change the color palette. Turn off to keep the palette the Kit sets.",
  },
  {
    key: "authorManifest",
    label: "Author settings",
    icon: "hax:home-edit",
    group: "CMS",
    description:
      "Enables author profile and author metadata settings in site administration.",
  },
  {
    key: "seoManifest",
    label: "SEO settings",
    icon: "hax:home-edit",
    group: "CMS",
    description:
      "Enables search engine and metadata optimization settings in site administration.",
  },
  {
    key: "pageBreak",
    label: "Edit page details",
    icon: "hax:page-edit",
    group: "CMS",
    description:
      "Shows page-level metadata editing controls like title, icon, status, tags, and locking.",
  },
  {
    key: "addBlock",
    label: "Add blocks",
    icon: "hax:add-brick",
    group: "HAX",
    description:
      "Shows the blocks browser and allows adding new content blocks while editing.",
  },
  {
    key: "popularGizmos",
    label: "Popular blocks section",
    icon: "hax:add-brick",
    group: "HAX",
    description: "Shows the Popular blocks section inside the block picker.",
  },
  {
    key: "recentGizmos",
    label: "Recent blocks section",
    icon: "hax:add-brick",
    group: "HAX",
    description: "Shows the Recent blocks section inside the block picker.",
  },
  {
    key: "contentMap",
    label: "Page content map",
    icon: "hax:newspaper",
    group: "HAX",
    description:
      "Shows the page content map/structure panel while editing content.",
  },
  {
    key: "viewSource",
    label: "View source",
    icon: "hax:html-code",
    group: "HAX",
    description: "Enables HTML source view for direct page markup editing.",
  },
  {
    key: "uploadMedia",
    label: "Upload media",
    icon: "hax:add-page",
    group: "HAX",
    description:
      "Enables file upload workflows and related media/file management access.",
  },
  {
    key: "onlineMedia",
    label: "Online media search",
    icon: "hax:add-page",
    group: "HAX",
    description:
      "Enables online media integrations and remote media search sources.",
  },
  {
    key: "community",
    label: "Community outreach",
    icon: "hax:add-page",
    group: "HAX",
    description:
      "Enables community-related command search context and outreach-oriented actions.",
  },
];

/**
 * `haxcms-site-platform-ui`
 * UI for selecting platformConfig settings and exporting a skeleton.
 *
 * Two uses:
 * - the Features admin section (platformSettingsMode, saves
 *   `haxcms-save-platform-settings`). Inside the one admin dialog
 *   (haxcms-site-admin, `inShell`) it implements the form section contract:
 *   it stages edits, reports them with `haxcms-admin-section-state`, and
 *   `save()` fires the same event and payload as its Save button.
 * - skeleton export (ExportSiteProgram, not platformSettingsMode): picks an
 *   experience level and features, then downloads a skeleton. Unchanged.
 */
class HAXCMSSitePlatformUI extends HaxcmsAdminSectionMixin(
  HAXCMSI18NMixin(DDD),
) {
  static get tag() {
    return "haxcms-site-platform-ui";
  }

  static get properties() {
    return {
      audience: { type: String },
      features: { type: Object },
      haxBlocks: { type: Array },
      allowedBlocks: { type: Object },
      blockFilter: { type: String, attribute: "block-filter" },
      busy: { type: Boolean, reflect: true },
      /** HAX dark mode (store.darkMode): the toolbar preview is drawn dark */
      dark: { type: Boolean, reflect: true },
      pageCount: { type: Number, attribute: "page-count" },
      platformConfig: { type: Object },
      platformSettingsMode: {
        type: Boolean,
        attribute: "platform-settings-mode",
      },
      isMobile: { type: Boolean, attribute: "is-mobile", reflect: true },
      /** set by haxcms-site-admin: the shell owns the title and Save button */
      inShell: { type: Boolean, attribute: "in-shell", reflect: true },
    };
  }

  constructor() {
    super();
    this.inShell = false;
    this.dark = false;
    this.__baseline = null;
    this.audience = "expert";
    this.audienceOptions = [
      { value: "novice", label: "Novice" },
      { value: "expert", label: "Expert" },
    ];
    this.features = {};
    this.haxBlocks = [];
    this.allowedBlocks = new Set();
    this.blockFilter = "";
    this.busy = false;
    this.pageCount = 0;
    this.platformConfig = {};
    this.platformSettingsMode = false;
    this.isMobile = false;

    this.__disposer = [];

    this.t = this.t || {};
    this.t = {
      ...this.t,
      title: "Platform Features",
      experienceLevel: "Experience level",
      cmsFeatures: "CMS features",
      editorFeatures: "Editor features",
      blocks: "Blocks",
      filterBlocks: "Filter blocks",
      requiredTextNote:
        "Some text tags are required and always enabled (shown disabled).",
      download: "Download as a Kit",
      cancel: "Cancel",
      save: "Save",
      generating: "Generating Kit…",
      generated: "Kit downloaded",
      enabled: "Enabled",
      feature: "Feature",
      details: "Details",
      featuresWarning:
        "Disabling these options can remove major authoring and administration capabilities.",
      largeSiteWarning:
        "This site has many pages. Making the Kit may take a while.",
      novice: "Novice",
      expert: "Expert",
      toolbarPreviewAlt: "{audience} editing toolbar preview",
      skeletonExportFailed: "Kit export failed: {error}",
      savingPlatformSettingsFailed: "Saving platform settings failed: {error}",
      // FEATURE_DEFS labels / descriptions, looked up by `${key}FeatureLabel`
      // and `${key}FeatureDescription` in _featureText
      addPageFeatureLabel: "Add pages",
      addPageFeatureDescription:
        "Allows creating new pages from the top bar, outline actions, and command search actions.",
      deletePageFeatureLabel: "Delete pages",
      deletePageFeatureDescription:
        "Allows deleting pages from page actions, outline actions, and related admin flows.",
      outlineDesignerFeatureLabel: "Outline designer",
      outlineDesignerFeatureDescription:
        "Enables site structure tools, including outline actions and Structure admin operations.",
      insightsFeatureLabel: "Reports",
      insightsFeatureDescription:
        "Enables Reports in admin and command search so analytics and insights views are available.",
      siteManifestFeatureLabel: "Site settings",
      siteManifestFeatureDescription:
        "Controls Site Settings sections for Details, Blocks, and Editor configuration.",
      themeManifestFeatureLabel: "Theme settings",
      themeManifestFeatureDescription:
        "Enables the Appearance/Theme settings section in site administration.",
      paletteFeatureLabel: "Change palette",
      paletteFeatureDescription:
        "Lets site owners change the color palette. Turn off to keep the palette the Kit sets.",
      authorManifestFeatureLabel: "Author settings",
      authorManifestFeatureDescription:
        "Enables author profile and author metadata settings in site administration.",
      seoManifestFeatureLabel: "SEO settings",
      seoManifestFeatureDescription:
        "Enables search engine and metadata optimization settings in site administration.",
      pageBreakFeatureLabel: "Edit page details",
      pageBreakFeatureDescription:
        "Shows page-level metadata editing controls like title, icon, status, tags, and locking.",
      addBlockFeatureLabel: "Add blocks",
      addBlockFeatureDescription:
        "Shows the blocks browser and allows adding new content blocks while editing.",
      popularGizmosFeatureLabel: "Popular blocks section",
      popularGizmosFeatureDescription:
        "Shows the Popular blocks section inside the block picker.",
      recentGizmosFeatureLabel: "Recent blocks section",
      recentGizmosFeatureDescription:
        "Shows the Recent blocks section inside the block picker.",
      contentMapFeatureLabel: "Page content map",
      contentMapFeatureDescription:
        "Shows the page content map/structure panel while editing content.",
      viewSourceFeatureLabel: "View source",
      viewSourceFeatureDescription:
        "Enables HTML source view for direct page markup editing.",
      uploadMediaFeatureLabel: "Upload media",
      uploadMediaFeatureDescription:
        "Enables file upload workflows and related media/file management access.",
      onlineMediaFeatureLabel: "Online media search",
      onlineMediaFeatureDescription:
        "Enables online media integrations and remote media search sources.",
      communityFeatureLabel: "Community outreach",
      communityFeatureDescription:
        "Enables community-related command search context and outreach-oriented actions.",
      changed: "changed",
      featureOn: "{label} on",
      featureOff: "{label} off",
      featuresOnCount: "{on} of {total} on",
      skeletonLargeSiteConfirm:
        "This site has {count} pages. Making a Kit may take a while and create a large file. Continue?",
    };

    this.registerLocalization({
      context: this,
      localesPath:
        new URL(
          "../../../locales/haxcms-site-platform-ui.en.json",
          import.meta.url,
        ).href + "/../",
    });
  }

  static get styles() {
    return [
      super.styles,
      ...HaxUiAdminStyles,
      ...HaxUiAdminSimpleFields,
      css`
        :host {
          --haxcms-admin-panel-height: calc(
            var(--simple-modal-height, 80vh) - var(
                --simple-modal-titlebar-height,
                80px
              ) - var(--ddd-spacing-8, 32px)
          );
          display: flex;
          flex-direction: column;
          box-sizing: border-box;
          font-family: var(--hax-ui-admin-font-family);
          font-size: var(--hax-ui-admin-font-size);
          min-height: min(60vh, var(--haxcms-admin-panel-height));
          height: var(--haxcms-admin-panel-height);
          max-height: var(--haxcms-admin-panel-height);
          overflow: hidden;
          padding: var(--ddd-spacing-4);
          color: var(--hax-ui-text);
          flex-shrink: 0;
        }

        :host([busy]) {
          pointer-events: none;
          opacity: var(--ddd-opacity-80, 0.8);
        }

        .dialog-title {
          margin: 0 0 var(--hax-ui-gap-lg);
          font-size: var(--hax-ui-admin-font-size-xl);
          font-weight: var(--ddd-font-weight-bold, 700);
          color: var(--hax-ui-text);
        }
        .panel-shell {
          display: flex;
          flex-direction: column;
          flex: 1;
          min-height: 0;
        }
        .panel-scroll {
          flex: 1;
          min-height: 0;
          overflow-y: auto;
          /* the toolbar picture loads above the list: the list must not be
             scrolled past its heading to make up for it */
          overflow-anchor: none;
          padding-right: var(--ddd-spacing-1);
        }
        .panel-scroll:focus {
          outline: none;
        }

        .audience-content {
          display: flex;
          flex-wrap: wrap;
          align-items: flex-end;
          justify-content: space-between;
          gap: var(--hax-ui-gap-lg);
          margin-bottom: var(--hax-ui-gap-lg);
        }
        .audience-selector {
          min-width: 200px;
        }

        /* the preview is a picture of the light toolbar; in HAX dark mode it
           is drawn as the dark toolbar (light icons on a dark band), and it
           is blended into the dialog's surface, so its white (or, inverted,
           black) background disappears: never a black box on the dark
           dialog (haxtheweb/issues#3542 E7) */
        .toolbar-img {
          display: block;
          max-width: 100%;
          height: auto;
          mix-blend-mode: multiply;
          border: 1px solid var(--hax-ui-line);
          border-radius: var(--hax-ui-radius);
        }
        :host([dark]) .toolbar-img {
          filter: invert(1) hue-rotate(180deg);
          mix-blend-mode: screen;
        }

        .actions {
          display: flex;
          justify-content: flex-end;
          gap: var(--hax-ui-gap-md);
          margin-top: var(--hax-ui-gap-lg);
          padding-top: var(--hax-ui-gap-lg);
          border-top: 1px solid var(--hax-ui-line);
          flex-shrink: 0;
        }

        .note {
          margin: 0 0 var(--hax-ui-gap-lg);
          color: var(--hax-ui-text-muted);
        }

        /* in the admin dialog: the HAX UI admin layer. The shell owns the
           title, the scrolling body and the action bar. */
        :host([in-shell]) {
          display: block;
          height: auto;
          min-height: 0;
          max-height: none;
          overflow: visible;
          padding: var(--hax-ui-gap-lg) var(--ddd-spacing-6, 24px)
            var(--ddd-spacing-8, 32px);
          font-family: var(--hax-ui-admin-font-family);
          font-size: var(--hax-ui-admin-font-size);
          color: var(--hax-ui-text);
          background-color: var(--hax-ui-surface);
        }
        :host([in-shell]) *,
        :host([in-shell]) *::before,
        :host([in-shell]) *::after {
          box-sizing: border-box;
        }
        .admin-note {
          display: flex;
          align-items: center;
          gap: var(--hax-ui-gap-md);
          margin: 0;
          padding: var(--hax-ui-gap-md) var(--hax-ui-gap-lg);
          border-radius: var(--hax-ui-radius);
          font-size: var(--hax-ui-admin-font-size);
          line-height: 1.35;
          color: light-dark(
            var(--ddd-theme-default-potentialMidnight, #000321),
            var(--ddd-theme-default-warningLight, #fff4e5)
          );
          background-color: light-dark(
            var(--ddd-theme-default-warningLight, #fff4e5),
            rgba(255, 174, 0, 0.14)
          );
        }
        .admin-note simple-icon-lite {
          --simple-icon-width: var(--hax-ui-icon);
          --simple-icon-height: var(--hax-ui-icon);
          --simple-icon-color: currentColor;
          flex: none;
        }
        .admin-count {
          margin: var(--hax-ui-gap-md) 0 0;
          font-size: var(--hax-ui-admin-font-size-xs);
          font-variant-numeric: tabular-nums;
          color: var(--hax-ui-text-muted);
        }
        .group-title {
          margin: var(--ddd-spacing-5, 20px) 0 var(--hax-ui-gap);
          padding: 0 var(--hax-ui-gap-md);
          font-size: var(--hax-ui-admin-font-size-xs);
          font-weight: var(--ddd-font-weight-bold, 700);
          letter-spacing: 0.04em;
          text-transform: uppercase;
          color: var(--hax-ui-text-muted);
        }
        .frow {
          display: grid;
          grid-template-columns: 44px minmax(0, 1fr);
          gap: var(--hax-ui-gap-lg);
          align-items: center;
          min-height: 52px;
          padding: var(--hax-ui-gap) var(--hax-ui-gap-md);
          border-bottom: 1px solid var(--hax-ui-line);
        }
        .frow:hover {
          background-color: var(--hax-ui-hover);
        }
        .frow-text {
          display: block;
          cursor: pointer;
        }
        .frow.chg {
          background-color: var(--hax-ui-accent-soft);
        }
        .frow .lab {
          display: flex;
          align-items: center;
          gap: var(--hax-ui-gap-md);
          font-weight: var(--ddd-font-weight-bold, 700);
        }
        .frow.off .lab {
          color: var(--hax-ui-text-muted);
        }
        .frow .help {
          display: block;
          margin-top: 2px;
          font-size: var(--hax-ui-admin-font-size-xs);
          line-height: 1.35;
          color: var(--hax-ui-text-muted);
        }
        .dot {
          width: 8px;
          height: 8px;
          flex: none;
          border-radius: 50%;
          background-color: var(--hax-ui-accent-strong);
        }

        @media screen and (max-width: 900px) {
          /* the same single scroll area as on a wide screen, sized from the
             modal: the title and the Download / Save button stay in view
             (a whole-panel scroll here was taller than the modal, so the
             modal scrolled too and the button started below the window) */
          :host {
            --haxcms-admin-panel-height: calc(
              var(--simple-modal-height, 80vh) - var(
                  --simple-modal-titlebar-mobile-height,
                  var(--simple-modal-titlebar-height, 80px)
                ) - var(--ddd-spacing-8, 32px)
            );
            min-width: 0;
            width: 100%;
            min-height: 0;
            overflow-x: hidden;
            padding: var(--ddd-spacing-3);
          }
          .panel-scroll {
            padding-right: 0;
          }

          .audience-content {
            flex-direction: column;
            align-items: stretch;
            gap: var(--ddd-spacing-3);
          }

          .toolbar-img {
            width: 100%;
            max-width: 320px;
          }

          .actions {
            padding-bottom: calc(
              var(--ddd-spacing-3) + env(safe-area-inset-bottom, 0px)
            );
          }
        }
      `,
    ];
  }

  connectedCallback() {
    super.connectedCallback();

    this.__disposer.push(
      autorun((_reaction) => {
        this.dark = !!toJS(store.darkMode);
      }),
    );

    this.__disposer.push(
      autorun((_reaction) => {
        const _mobx_val_0 = toJS(store.manifest);
        Promise.resolve().then(() => {
          const manifest = _mobx_val_0;
          if (manifest && manifest.items) {
            this.pageCount = manifest.items.length;
          }
        });
      }),
    );

    this.__disposer.push(
      autorun((_reaction) => {
        const _mobx_val_0 = toJS(HAXStore.platformConfig);
        const _mobx_val_1 = HAXStore.platformConfig
          ? toJS(HAXStore.platformConfig.features)
          : undefined;
        const _mobx_val_2 = toJS(HAXStore.gizmoList);
        Promise.resolve().then(() => {
          const platformConfig = _mobx_val_0;
          this.platformConfig = platformConfig || {};

          // hydrate local state from platformConfig so the UI reflects current site settings
          if (platformConfig) {
            if (platformConfig.audience) {
              this.audience = platformConfig.audience;
            }

            if (platformConfig.features) {
              this.features = _mobx_val_1;
            } else {
              this.features = {};
            }

            // allowedBlocks may arrive as null, a Set (store), or an Array (serialized)
            const allowedBlocks = platformConfig.allowedBlocks;
            if (allowedBlocks === null) {
              this.allowedBlocks = null;
            } else if (allowedBlocks instanceof Set) {
              this.allowedBlocks = new Set(Array.from(allowedBlocks));
            } else if (Array.isArray(allowedBlocks)) {
              this.allowedBlocks = new Set(allowedBlocks);
            } else {
              this.allowedBlocks = new Set();
            }
          } else {
            this.allowedBlocks = new Set();
            this.features = {};
          }

          const currentGizmos = _mobx_val_2;
          const gizmos = Array.isArray(currentGizmos) ? currentGizmos : [];
          this.haxBlocks = gizmos.filter(
            (item) =>
              !(
                item.meta &&
                (item.meta.inlineOnly ||
                  item.meta.hidden ||
                  item.meta.requiresParent)
              ),
          );
          this._captureBaseline();
        });
      }),
    );

    this.__disposer.push(
      autorun((_reaction) => {
        const _mobx_val_0 = toJS(store.isMobile);
        Promise.resolve().then(() => {
          this.isMobile = !!_mobx_val_0;
        });
      }),
    );

    // this.__haxRegisterPropertiesHandler = () => {
    //   this._refreshBlocksList()
    // }
    // globalThis.addEventListener(
    //   'hax-register-properties',
    //   this.__haxRegisterPropertiesHandler,
    // )

    // // Delay initial block list until HAXStore has had a chance to register
    // setTimeout(() => {
    //   this._refreshBlocksList()
    // }, 0)
  }

  disconnectedCallback() {
    while (this.__disposer.length) {
      // autorun() answers the function that disposes it
      const dispose = this.__disposer.pop();
      dispose();
    }
    // if (this.__haxRegisterPropertiesHandler) {
    //   globalThis.removeEventListener(
    //     'hax-register-properties',
    //     this.__haxRegisterPropertiesHandler,
    //   )
    // }
    super.disconnectedCallback();
  }

  render() {
    const cmsFeatures = FEATURE_DEFS.filter((f) => f.group === "CMS");
    const editorFeatures = FEATURE_DEFS.filter((f) => f.group === "HAX");
    if (this.inShell) {
      return this._renderShellBody(cmsFeatures, editorFeatures);
    }

    const toolbarImgPath = new URL(
      `./assets/${this.audience.toLowerCase()}.png`,
      import.meta.url,
    ).href;
    // the same rows as Site Settings > Features, with a level picker above
    // and the buttons below (haxtheweb/issues#3559 S45)
    return html`
      <div class="panel-shell">
        <div class="panel-scroll" tabindex="-1">
          <h2 class="dialog-title">${this.t.title}</h2>
          ${
            this.platformSettingsMode
              ? nothing
              : html`<div class="audience-content">
                    <div class="audience-selector">
                      <simple-fields-field
                        id="audience"
                        class="hax-ui-simple-field"
                        type="select"
                        label="${this.t.experienceLevel}"
                        .value="${this.audience}"
                        .itemsList="${this.audienceOptions.map((opt) => ({
                          value: opt.value,
                          text: this.t[opt.value] || opt.label,
                        }))}"
                        @value-changed="${this._audienceChanged}"
                      ></simple-fields-field>
                    </div>
                    <img
                      class="toolbar-img"
                      src=${toolbarImgPath}
                      alt="${this.t.toolbarPreviewAlt.replace(
                        "{audience}",
                        () => this.audience,
                      )}"
                    />
                  </div>
                  ${
                    this.pageCount > 20
                      ? html`<p class="note">${this.t.largeSiteWarning}</p>`
                      : nothing
                  }`
          }
          ${this._renderShellBody(cmsFeatures, editorFeatures)}
        </div>
        <div class="actions">
          <button
            type="button"
            class="hax-ui-btn cancel"
            ?disabled="${this.busy}"
            @click="${this._cancel}"
          >
            ${this.t.cancel}
          </button>
          <button
            type="button"
            class="hax-ui-btn primary"
            @click="${
              this.platformSettingsMode
                ? this._savePlatformSettings
                : this._download
            }"
          >
            <simple-icon-lite
              icon="${
                this.platformSettingsMode
                  ? HaxUiAdminIcons.check
                  : HaxUiAdminIcons.download
              }"
              aria-hidden="true"
            ></simple-icon-lite>
            ${
              this.busy
                ? this.t.generating
                : this.platformSettingsMode
                  ? this.t.save
                  : this.t.download
            }
          </button>
        </div>
      </div>
    `;
  }

  _isFeatureChecked(key) {
    if (this.features && Object.hasOwn(this.features, key)) {
      return this.features[key] !== false;
    }
    return store.platformAllows(key);
  }

  _setFeatureChecked(key, checked) {
    if (!key) {
      return;
    }
    this.features = {
      ...this.features,
      [key]: !!checked,
    };
    this._emitState();
  }

  /** remember what was loaded, so edits can be counted and discarded */
  _captureBaseline() {
    this.__baseline = {
      audience: this.audience,
      features: this._cloneData(this.features || {}),
      allowedBlocks:
        this.allowedBlocks === null
          ? null
          : Array.from(this.allowedBlocks || []),
    };
    this._emitState();
  }

  _cloneData(data) {
    return JSON.parse(JSON.stringify(data));
  }

  /** whether a feature was on in the loaded values */
  _baselineFeatureChecked(key) {
    const features = this.__baseline ? this.__baseline.features : {};
    if (features && Object.hasOwn(features, key)) {
      return features[key] !== false;
    }
    return store.platformAllows(key);
  }

  /** human labels of what differs from the loaded values */
  get changedFields() {
    if (!this.__baseline) {
      return [];
    }
    const changed = [];
    if (this.audience !== this.__baseline.audience) {
      changed.push(this.t.experienceLevel);
    }
    FEATURE_DEFS.forEach((item) => {
      const checked = this._isFeatureChecked(item.key);
      if (checked !== this._baselineFeatureChecked(item.key)) {
        const label = this._featureText(item, "label");
        changed.push(
          (checked ? this.t.featureOn : this.t.featureOff).replace(
            "{label}",
            () => label,
          ),
        );
      }
    });
    return changed;
  }

  /** only platform settings mode saves; the skeleton export downloads */
  get canSave() {
    return !!this.platformSettingsMode && !this.busy;
  }

  /** section contract: restore the values that were loaded */
  discard() {
    if (this.__baseline) {
      this.audience = this.__baseline.audience;
      this.features = this._cloneData(this.__baseline.features);
      this.allowedBlocks =
        this.__baseline.allowedBlocks === null
          ? null
          : new Set(this.__baseline.allowedBlocks);
    }
    this._emitState();
  }

  /**
   * section contract: send the save. Fires the same
   * haxcms-save-platform-settings event and payload as the Save button.
   * @returns {boolean} true when a save was sent
   */
  save() {
    if (!this.canSave) {
      return false;
    }
    let sent = false;
    try {
      this.busy = true;
      const platformConfig = this._platformConfigForExport();

      // bubble up to the site editor, which owns the calls
      this.dispatchEvent(
        new CustomEvent("haxcms-save-platform-settings", {
          bubbles: true,
          composed: true,
          cancelable: true,
          detail: platformConfig,
        }),
      );
      sent = true;

      // close modal; successful write will reload (just like saving the manifest)
      if (!this.inShell) {
        this.dispatchEvent(
          new CustomEvent("simple-modal-hide", {
            bubbles: true,
            composed: true,
            cancelable: false,
            detail: false,
          }),
        );
      }
    } catch (error) {
      console.error("Saving platform settings failed:", error);
      HAXStore.toast(
        this.t.savingPlatformSettingsFailed.replace(
          "{error}",
          () => error.message,
        ),
        5000,
        {},
        "fit-bottom",
      );
    }

    this.busy = false;
    return sent;
  }

  _renderShellBody(cmsFeatures, editorFeatures) {
    const all = cmsFeatures.concat(editorFeatures);
    const onCount = all.filter((f) => this._isFeatureChecked(f.key)).length;
    return html`
      <p class="admin-note" role="note">
        <simple-icon-lite
          icon="${HaxUiAdminIcons.warning}"
          aria-hidden="true"
        ></simple-icon-lite>
        ${this.t.featuresWarning}
      </p>
      <p class="admin-count">
        ${this.t.featuresOnCount
          .replace("{on}", () => onCount)
          .replace("{total}", () => all.length)}
      </p>
      ${this._renderShellGroup("cms", this.t.cmsFeatures, cmsFeatures)}
      ${this._renderShellGroup("hax", this.t.editorFeatures, editorFeatures)}
    `;
  }

  _renderShellGroup(key, title, features) {
    return html`
      <section aria-labelledby="group-${key}">
        <h3 class="group-title" id="group-${key}">${title}</h3>
        ${features.map((f) => this._renderShellRow(f))}
      </section>
    `;
  }

  _renderShellRow(item) {
    const checked = this._isFeatureChecked(item.key);
    const changed = checked !== this._baselineFeatureChecked(item.key);
    const id = `platform-feature-${item.group.toLowerCase()}-${item.key}`;
    return html`
      <div class="frow ${checked ? "" : "off"} ${changed ? "chg" : ""}">
        <button
          type="button"
          class="hax-ui-switch"
          id="${id}"
          data-key="${item.key}"
          role="switch"
          aria-checked="${checked ? "true" : "false"}"
          aria-labelledby="${id}-label"
          aria-describedby="${id}-help"
          @click="${() => this._setFeatureChecked(item.key, !checked)}"
        ></button>
        <!-- the label and help text label the switch, so a click on
             either toggles the feature, not only the switch -->
        <label class="frow-text" for="${id}">
          <span class="lab" id="${id}-label"
            >${
              changed
                ? html`<span
                    class="dot"
                    role="img"
                    aria-label="${this.t.changed}"
                  ></span>`
                : nothing
            }${this._featureText(item, "label")}</span
          ><span class="help" id="${id}-help"
            >${this._featureText(item, "description")}</span
          >
        </label>
      </div>
    `;
  }

  /**
   * translated label / description for a FEATURE_DEFS item (module scope
   * defs keep the English as the fallback)
   */
  _featureText(item, field) {
    const suffix = field === "description" ? "Description" : "Label";
    return this.t[`${item.key}Feature${suffix}`] || item[field];
  }

  _audienceChanged(e) {
    // simple-fields-field also fires for the value it was drawn with
    const value =
      e && e.detail && typeof e.detail.value === "string"
        ? e.detail.value
        : e && e.target && e.target.value
          ? e.target.value
          : "expert";
    if (value === this.audience) {
      return;
    }
    this.audience = value;
    this._emitState();
  }
  _groupBlocksByCategory(items) {
    const groupMap = {};
    items.forEach((item) => {
      const required = HAXStore.requiredPrimitives.has(item.tag);
      let category = "Other";
      if (Array.isArray(item.tags) && item.tags.length > 0) {
        category = item.tags[0];
      }
      // Ensure required text primitives show up in Writing group even if missing tags
      if (required && category === "Other") {
        category = "Text";
      }

      if (!groupMap[category]) {
        groupMap[category] = [];
      }
      groupMap[category].push(item);
    });

    const categories = Object.keys(groupMap);
    categories.sort(compareCategories);

    return categories.map((category) => ({
      category,
      blocks: groupMap[category],
    }));
  }

  _platformConfigForExport() {
    let allowedBlocks = [];
    if (this.allowedBlocks === null) {
      allowedBlocks = null;
    } else {
      allowedBlocks = Array.from(this.allowedBlocks || []).filter(
        (tag) => !HAXStore.requiredPrimitives.has(tag),
      );
      allowedBlocks.sort();
    }

    return {
      audience: this.audience,
      features: this.features,
      allowedBlocks: allowedBlocks,
    };
  }

  async _download() {
    try {
      this.busy = true;
      // Load generator on demand
      const { default: SiteSkeletonGenerator } =
        await import("../utils/site-skeleton-generator.js");

      const skeleton = await SiteSkeletonGenerator.generateFromCurrentSite(
        true,
        this.t,
      );

      const platformConfig = this._platformConfigForExport();
      if (!skeleton.site) {
        skeleton.site = {};
      }
      skeleton.site.platform = platformConfig;

      SiteSkeletonGenerator.downloadSkeleton(skeleton);

      HAXStore.toast(this.t.generated, 3000, {}, "fit-bottom");

      // close modal
      this.dispatchEvent(
        new CustomEvent("simple-modal-hide", {
          bubbles: true,
          composed: true,
          cancelable: false,
          detail: false,
        }),
      );
    } catch (error) {
      console.error("Skeleton export failed:", error);
      HAXStore.toast(
        this.t.skeletonExportFailed.replace("{error}", () => error.message),
        5000,
        {},
        "fit-bottom",
      );
    }

    this.busy = false;
  }

  /** close the dialog without downloading or saving (haxtheweb/issues#3542 E7) */
  _cancel() {
    this.dispatchEvent(
      new CustomEvent("simple-modal-hide", {
        bubbles: true,
        composed: true,
        cancelable: false,
        detail: false,
      }),
    );
  }

  /** the standalone Save button (platform settings mode outside the shell) */
  _savePlatformSettings() {
    this.save();
  }
}

globalThis.customElements.define(
  HAXCMSSitePlatformUI.tag,
  HAXCMSSitePlatformUI,
);
export { HAXCMSSitePlatformUI };
