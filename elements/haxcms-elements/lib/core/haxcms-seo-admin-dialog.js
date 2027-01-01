/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { HaxcmsAdminPanelStyles } from "./admin/HaxcmsAdminPanelStyles.js";
import { renderAdminSchemaField } from "./admin/haxcms-admin-schema-field.js";
import { HaxcmsAdminFieldsMixin } from "./admin/HaxcmsAdminSectionMixin.js";
import { html, css, nothing } from "lit";
import { DDD } from "@haxtheweb/d-d-d/d-d-d.js";
import { I18NMixin } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";
import { store } from "@haxtheweb/haxcms-elements/lib/core/haxcms-site-store.js";
import { autorun, toJS } from "mobx";
import { licenseList } from "@haxtheweb/license-element/license-element.js";
import {
  fetchLineage,
  shareAlike,
  attributionOn,
} from "@haxtheweb/haxcms-elements/lib/core/utils/site-lineage.js";
import {
  HaxUiAdminStyles,
  HaxUiAdminIcons,
} from "@haxtheweb/d-d-d/lib/HaxUiAdminStyles.js";
import { HaxUiAdminSidePanelFields } from "@haxtheweb/d-d-d/lib/HaxUiAdminControls.js";
import "@haxtheweb/simple-icon/lib/simple-icon-lite.js";
import "@haxtheweb/hax-iconset/lib/simple-hax-iconset.js";
import "./haxcms-language-picker.js";
import { sitePluginsApi } from "./utils/haxcms-site-plugins-api.js";
import "./haxcms-site-audits.js";

/**
 * `haxcms-seo-admin-dialog`
 * The SEO admin section: how the site is described and found (SEO group)
 * and who made it (Author group). The "author" admin route renders this
 * same element with `activeGroup` set to "author", which opens that group.
 * Renders inside the one admin dialog (haxcms-site-admin) and implements
 * its section contract: it stages edits, reports them with
 * `haxcms-admin-section-state`, and its `save()` fires the same
 * `haxcms-save-seo-data` event and payload as before.
 */
class HAXCMSSEOAdminDialog extends HaxcmsAdminFieldsMixin(I18NMixin(DDD)) {
  static get tag() {
    return "haxcms-seo-admin-dialog";
  }

  static get properties() {
    return {
      groups: { type: Array },
      values: { type: Object },
      errorMessage: { type: String, attribute: "error-message" },
      licenseOptions: { type: Object, attribute: false },
      activeGroup: { type: String, attribute: "active-group" },
      /** set by haxcms-site-admin: the shell owns the Save button */
      inShell: { type: Boolean, attribute: "in-shell", reflect: true },
    };
  }

  constructor() {
    super();
    this.t = this.t || {};
    this.t = {
      ...this.t,
      author: "Author",
      description: "Description",
      descriptionDescription: "Simple description of the site",
      favicon: "Favicon",
      faviconDescription:
        "Browser tab image / used on phones as small site logo",
      domain: "Domain",
      domainDescription: "Domain of this website",
      sameAs: "Other profiles of this site",
      sameAsDescription:
        "One link per line to this site's or organization's profiles elsewhere (GitHub, LinkedIn, YouTube, Mastodon). Search engines use them to connect those profiles to this site.",
      keywords: "Keywords",
      keywordsDescription:
        "What this site is about, separated by commas (for example: web components, open education). Search engines and AI agents read them as the site's main subjects.",
      mcpServers: "MCP servers for agents",
      mcpServersDescription:
        "Opt in: one https address per line of an MCP server agents can use with this site, such as https://mcp.hax.cloud/mcp. Each one is listed in the site's agent discovery files. Leave it empty to list none.",
      language: "Language",
      languageDescription:
        "Language of this site. Search by name or code, or enter another code such as fr-CA.",
      googleAnalyticsId: "Google Analytics ID",
      googleAnalyticsIdDescription:
        "Tracking ID used for analytics integrations",
      privateSite: "Private site",
      privateSiteDescription:
        "Prevent indexing and require authentication to access content",
      loginLink: "Show a login link",
      loginLinkDescription:
        "Visitors see a small link to log in at the end of each page. A static copy of the site never shows it.",
      canonical: "Canonical",
      canonicalDescription:
        "Treat domain as canonical to improve SEO consistency",
      pathauto: "Pathauto",
      pathautoDescription: "Automatically maintain and update page paths",
      hideUnpublishedPages: "Hide unpublished pages",
      hideUnpublishedPagesDescription:
        "Check the box to hide unpublished pages",
      license: "License",
      licenseDescription: "License applied to your site content",
      licenseShareAlike:
        "This site is a remix of ShareAlike work: if you share it, use the same license and keep the credit to who made it.",
      attribution: "Ask for credit when remixed",
      attributionDescription:
        "Remixes of this site keep the credit to who made it and its license, and show it at the bottom of their pages.",
      attributionLocked:
        "This site is a remix of work that asked for credit, so this stays on.",
      image: "Image",
      imageDescription: "Photo path or URL",
      name: "Name",
      nameDescription: "Author name",
      email: "Email",
      emailDescription: "Primary email for author contact",
      socialMediaLink: "Social media link",
      socialMediaLinkDescription: "A primary social space or point of contact",
      socialMediaLink2: "Social media link 2",
      socialMediaLink2Description:
        "An additional social space or point of contact",
      phone: "Phone",
      phoneDescription: "Phone number for contact",
      location: "Location",
      locationDescription: "Author location or address",
      website: "Website",
      websiteDescription: "Personal website or portfolio URL",
      website2: "Website 2",
      website2Description: "Additional website URL",
      unableToLoadSeoSettings: "Unable to load SEO settings.",
      noSeoSettings: "No SEO settings are available.",
      normalizeSlugs: "Normalize slugs",
      save: "Save",
      seo: "SEO",
      audits: "Audits",
      changed: "changed",
      hasChanges: "has changes",
      on: "On",
      off: "Off",
    };
    this.registerLocalization({
      context: this,
      localesPath:
        new URL(
          "../../locales/haxcms-seo-admin-dialog.en.json",
          import.meta.url,
        ).href + "/../",
    });
    this.groups = [];
    this.values = {};
    this.errorMessage = "";
    this.licenseOptions = new licenseList("select");
    this.activeGroup = "seo";
    this.inShell = false;
    this.__baseline = {};
    this.__manifestReaction = null;
    // the site is a remix of ShareAlike work (its lineage, haxtheweb/issues#2743)
    this.__shareAlike = false;
    // the site holds a lineage, so its attribution stays on
    this.__lineageHeld = false;
    this.__lineageChecked = false;
  }

  connectedCallback() {
    super.connectedCallback();
    // the upload field (and its file actions) comes from hax-body; load it
    // the way the HAX elementizer used to, only once the section is shown
    import("@haxtheweb/hax-body/lib/hax-upload-field.js");
    if (!this.__manifestReaction) {
      this.__manifestReaction = autorun(() => {
        const _mobx_val_0 = toJS(store.manifest);
        Promise.resolve().then(() => {
          this.refreshFromManifest(_mobx_val_0);
        });
      });
    }
  }

  static get styles() {
    return [
      super.styles,
      ...HaxUiAdminStyles,
      ...HaxUiAdminSidePanelFields,
      HaxcmsAdminPanelStyles,
      css`
        /* the row draws the visible label (label-hidden keeps it as the
           control's accessible name); size the picker like the inputs */
        haxcms-language-picker {
          --haxcms-language-picker-font-size: var(--hax-ui-admin-font-size);
          --haxcms-language-picker-option-font-size: var(
            --hax-ui-admin-font-size
          );
          --haxcms-language-picker-input-height: var(
            --ddd-textfield-height-sm,
            40px
          );
          --haxcms-language-picker-border: 1px solid;
          --haxcms-language-picker-border-color: var(--hax-ui-line-strong);
          --haxcms-language-picker-radius: var(--hax-ui-radius);
          font-family: var(--ddd-font-primary, sans-serif);
        }
        /* compact: one row at the control height, small Image info row */
        hax-upload-field {
          --hax-upload-field-font-size: var(--hax-ui-admin-font-size);
          --hax-upload-field-control-height: var(
            --ddd-textfield-height-sm,
            40px
          );
          --hax-upload-field-info-height: var(--hax-ui-row-height);
        }
        /* favicon and language: the tray's row shape around their own
           controls */
        .fs-custom {
          display: grid;
          grid-template-columns: 240px minmax(0, 1fr);
          gap: var(--hax-ui-gap-md);
          align-items: center;
          min-height: var(--hax-ui-row-height);
          padding: calc((var(--hax-ui-gap-lg) + 1px) / 2) var(--hax-ui-gap-lg);
          border-bottom: 1px solid var(--hax-ui-line);
          font-family: var(--ddd-font-primary, sans-serif);
        }
        .fs-custom .fs-label {
          display: flex;
          flex-direction: column;
          gap: 2px;
          min-width: 0;
        }
        .fs-custom .lab {
          font-size: var(--hax-ui-admin-font-size);
          font-weight: 700;
          line-height: 1.2;
          color: var(--hax-ui-text);
        }
        .fs-custom .help {
          font-size: var(--hax-ui-admin-font-size-xs);
          color: var(--hax-ui-text-muted);
        }
        /* the panel's width, not the window's (haxtheweb/issues#3546):
           the fieldset is the container (HaxcmsAdminPanelStyles) */
        @container (max-width: 640px) {
          .fs-custom {
            grid-template-columns: minmax(0, 1fr);
          }
        }
        /* Normalize slugs sits under the Pathauto switch */
        .fs-field .normalize {
          margin: var(--hax-ui-gap-md) 0 var(--hax-ui-gap-md)
            var(--hax-ui-gap-lg);
        }
        .swrow {
          display: flex;
          align-items: center;
          gap: var(--hax-ui-gap-lg);
          min-height: var(--ddd-textfield-height-sm, 40px);
          font-size: var(--hax-ui-admin-font-size);
          color: var(--hax-ui-text-muted);
        }
        .swrow .spacer {
          flex: 1;
        }
        /* status lines are the shared .hax-ui-message (danger tone for
           errors); only the spacing is local */
        .status {
          margin: var(--ddd-spacing-4, 16px) 0 0;
        }
        .standalone-actions {
          display: flex;
          justify-content: flex-end;
          padding-top: var(--ddd-spacing-4, 16px);
        }
      `,
    ];
  }

  _firstDefinedString(values = []) {
    for (let i = 0; i < values.length; i++) {
      const value = values[i];
      if (typeof value !== "undefined" && value !== null) {
        const normalized = String(value).trim();
        if (normalized !== "") {
          return normalized;
        }
      }
    }
    return "";
  }

  _buildSeoGroups() {
    const options = this._cloneData(this.licenseOptions || {});
    const activeGroup = this.activeGroup === "author" ? "author" : "seo";
    return [
      {
        key: "seo",
        label: this.t.seo,
        icon: HaxUiAdminIcons.seo,
        open: activeGroup === "seo",
        fields: [
          {
            property: "manifest-description",
            title: this.t.description,
            description: this.t.descriptionDescription,
            inputMethod: "textfield",
            required: false,
          },
          {
            property: "manifest-metadata-site-logo",
            title: this.t.favicon,
            description: this.t.faviconDescription,
            inputMethod: "haxupload",
            required: false,
            fileActions: true,
            noVoiceRecord: true,
            noScreenRecord: true,
          },
          {
            property: "manifest-metadata-site-domain",
            title: this.t.domain,
            description: this.t.domainDescription,
            inputMethod: "textfield",
            required: false,
          },
          {
            property: "manifest-metadata-site-keywords",
            title: this.t.keywords,
            description: this.t.keywordsDescription,
            inputMethod: "textfield",
            required: false,
          },
          {
            property: "manifest-metadata-site-sameAs",
            title: this.t.sameAs,
            description: this.t.sameAsDescription,
            inputMethod: "textarea",
            required: false,
          },
          {
            property: "manifest-metadata-site-mcp",
            title: this.t.mcpServers,
            description: this.t.mcpServersDescription,
            inputMethod: "textarea",
            required: false,
          },
          {
            property: "manifest-metadata-site-settings-lang",
            title: this.t.language,
            description: this.t.languageDescription,
            inputMethod: "haxcms-language-picker",
            allowCustom: true,
            required: false,
          },
          {
            property: "manifest-metadata-site-settings-gaID",
            title: this.t.googleAnalyticsId,
            description: this.t.googleAnalyticsIdDescription,
            inputMethod: "textfield",
            required: false,
          },
          {
            property: "manifest-metadata-site-settings-private",
            title: this.t.privateSite,
            description: this.t.privateSiteDescription,
            inputMethod: "boolean",
            required: false,
          },
          {
            property: "manifest-metadata-site-settings-loginLink",
            title: this.t.loginLink,
            description: this.t.loginLinkDescription,
            inputMethod: "boolean",
            required: false,
          },
          {
            property: "manifest-metadata-site-settings-canonical",
            title: this.t.canonical,
            description: this.t.canonicalDescription,
            inputMethod: "boolean",
            required: false,
          },
          {
            property: "manifest-metadata-site-settings-pathauto",
            title: this.t.pathauto,
            description: this.t.pathautoDescription,
            inputMethod: "boolean",
            required: false,
          },
          {
            property: "manifest-metadata-site-settings-publishPagesOn",
            title: this.t.hideUnpublishedPages,
            description: this.t.hideUnpublishedPagesDescription,
            inputMethod: "boolean",
            required: false,
          },
        ],
      },
      {
        key: "author",
        label: this.t.author,
        icon: HaxUiAdminIcons.author,
        open: activeGroup === "author",
        fields: [
          {
            property: "manifest-license",
            title: this.t.license,
            description: this.__shareAlike
              ? `${this.t.licenseDescription}. ${this.t.licenseShareAlike}`
              : this.t.licenseDescription,
            inputMethod: "select",
            options: options,
            required: false,
          },
          {
            property: "manifest-metadata-site-settings-attribution",
            title: this.t.attribution,
            description: this.__lineageHeld
              ? this.t.attributionLocked
              : this.t.attributionDescription,
            inputMethod: "boolean",
            locked: this.__lineageHeld,
            required: false,
          },
          {
            property: "manifest-metadata-author-image",
            title: this.t.image,
            description: this.t.imageDescription,
            inputMethod: "haxupload",
            required: false,
            fileActions: true,
            noVoiceRecord: true,
            noScreenRecord: true,
          },
          {
            property: "manifest-metadata-author-name",
            title: this.t.name,
            description: this.t.nameDescription,
            inputMethod: "textfield",
            required: false,
          },
          {
            property: "manifest-metadata-author-email",
            title: this.t.email,
            description: this.t.emailDescription,
            inputMethod: "textfield",
            required: false,
          },
          {
            property: "manifest-metadata-author-socialLink",
            title: this.t.socialMediaLink,
            description: this.t.socialMediaLinkDescription,
            inputMethod: "textfield",
            required: false,
          },
          {
            property: "manifest-metadata-author-socialLink2",
            title: this.t.socialMediaLink2,
            description: this.t.socialMediaLink2Description,
            inputMethod: "textfield",
            required: false,
          },
          {
            property: "manifest-metadata-author-phone",
            title: this.t.phone,
            description: this.t.phoneDescription,
            inputMethod: "textfield",
            required: false,
          },
          {
            property: "manifest-metadata-author-location",
            title: this.t.location,
            description: this.t.locationDescription,
            inputMethod: "textfield",
            required: false,
          },
          {
            property: "manifest-metadata-author-website",
            title: this.t.website,
            description: this.t.websiteDescription,
            inputMethod: "textfield",
            required: false,
          },
          {
            property: "manifest-metadata-author-website2",
            title: this.t.website2,
            description: this.t.website2Description,
            inputMethod: "textfield",
            required: false,
          },
        ],
      },
    ];
  }

  _buildValueState(manifest) {
    const values = {};
    const metadata =
      manifest && manifest.metadata && typeof manifest.metadata === "object"
        ? manifest.metadata
        : {};
    const metadataAuthor =
      metadata && metadata.author && typeof metadata.author === "object"
        ? metadata.author
        : {};
    const metadataSite =
      metadata && metadata.site && typeof metadata.site === "object"
        ? metadata.site
        : {};
    const topAuthorObject =
      manifest && manifest.author && typeof manifest.author === "object"
        ? manifest.author
        : {};
    const siteAuthorObject =
      metadata &&
      metadata.site &&
      metadata.site.author &&
      typeof metadata.site.author === "object"
        ? metadata.site.author
        : {};
    const topAuthorString =
      manifest && typeof manifest.author === "string" ? manifest.author : "";
    const siteSettings =
      metadataSite &&
      metadataSite.settings &&
      typeof metadataSite.settings === "object"
        ? metadataSite.settings
        : {};
    const seoSettings =
      manifest && manifest.seo && typeof manifest.seo === "object"
        ? manifest.seo
        : {};
    const license = this._firstDefinedString([
      manifest ? manifest.license : "",
      metadataAuthor.license,
      topAuthorObject.license,
      siteAuthorObject.license,
    ]);
    const authorImage = this._firstDefinedString([
      metadataAuthor.image,
      topAuthorObject.image,
      siteAuthorObject.image,
    ]);
    const authorName = this._firstDefinedString([
      metadataAuthor.name,
      topAuthorObject.name,
      siteAuthorObject.name,
      topAuthorString,
    ]);
    const authorSocialLink = this._firstDefinedString([
      metadataAuthor.socialLink,
      topAuthorObject.socialLink,
      siteAuthorObject.socialLink,
      topAuthorObject.social,
      siteAuthorObject.social,
    ]);
    const authorSocialLink2 = this._firstDefinedString([
      metadataAuthor.socialLink2,
      topAuthorObject.socialLink2,
      siteAuthorObject.socialLink2,
    ]);
    const authorPhone = this._firstDefinedString([
      metadataAuthor.phone,
      topAuthorObject.phone,
      siteAuthorObject.phone,
    ]);
    const authorLocation = this._firstDefinedString([
      metadataAuthor.location,
      topAuthorObject.location,
      siteAuthorObject.location,
    ]);
    const authorWebsite = this._firstDefinedString([
      metadataAuthor.website,
      topAuthorObject.website,
      siteAuthorObject.website,
    ]);
    const authorWebsite2 = this._firstDefinedString([
      metadataAuthor.website2,
      topAuthorObject.website2,
      siteAuthorObject.website2,
    ]);
    const authorEmail = this._firstDefinedString([
      metadataAuthor.email,
      topAuthorObject.email,
      siteAuthorObject.email,
    ]);
    const domain = this._firstDefinedString([metadataSite.domain]);
    // metadata.site.sameAs is a list; the form edits it one URL per line
    const sameAs = Array.isArray(metadataSite.sameAs)
      ? metadataSite.sameAs
          .filter((link) => typeof link === "string" && link !== "")
          .join("\n")
      : "";
    // metadata.site.keywords is a list; the form edits it comma separated
    const keywords = Array.isArray(metadataSite.keywords)
      ? metadataSite.keywords
          .filter((word) => typeof word === "string" && word !== "")
          .join(", ")
      : "";
    // metadata.site.mcp is a list; the form edits it one URL per line
    const mcp = Array.isArray(metadataSite.mcp)
      ? metadataSite.mcp
          .filter((link) => typeof link === "string" && link !== "")
          .join("\n")
      : "";
    const siteDescription = this._firstDefinedString([
      manifest ? manifest.description : "",
    ]);
    const favicon = this._firstDefinedString([metadataSite.logo]);
    const lang = this._firstDefinedString([
      siteSettings.lang,
      seoSettings.lang,
    ]);
    const gaID = this._firstDefinedString([
      siteSettings.gaID,
      seoSettings.gaID,
    ]);
    const privateSite =
      typeof siteSettings.private !== "undefined"
        ? siteSettings.private
        : seoSettings.private;
    const canonical =
      typeof siteSettings.canonical !== "undefined"
        ? siteSettings.canonical
        : seoSettings.canonical;
    const pathauto =
      typeof siteSettings.pathauto !== "undefined"
        ? siteSettings.pathauto
        : seoSettings.pathauto;
    const publishPagesOn =
      typeof siteSettings.publishPagesOn !== "undefined"
        ? siteSettings.publishPagesOn
        : seoSettings.publishPagesOn;
    values["manifest-license"] = license !== "" ? license : "by-sa";
    values["manifest-metadata-author-image"] = authorImage;
    values["manifest-metadata-author-name"] = authorName;
    values["manifest-metadata-author-email"] = authorEmail;
    values["manifest-metadata-author-socialLink"] = authorSocialLink;
    values["manifest-metadata-author-socialLink2"] = authorSocialLink2;
    values["manifest-metadata-author-phone"] = authorPhone;
    values["manifest-metadata-author-location"] = authorLocation;
    values["manifest-metadata-author-website"] = authorWebsite;
    values["manifest-metadata-author-website2"] = authorWebsite2;
    values["manifest-description"] = siteDescription;
    values["manifest-metadata-site-logo"] = favicon;
    values["manifest-metadata-site-domain"] = domain;
    values["manifest-metadata-site-keywords"] = keywords;
    values["manifest-metadata-site-sameAs"] = sameAs;
    values["manifest-metadata-site-mcp"] = mcp;
    values["manifest-metadata-site-settings-lang"] = lang;
    values["manifest-metadata-site-settings-gaID"] = gaID;
    values["manifest-metadata-site-settings-private"] = this._toBoolValue(
      privateSite,
      false,
    );
    values["manifest-metadata-site-settings-loginLink"] = this._toBoolValue(
      siteSettings.loginLink,
      false,
    );
    values["manifest-metadata-site-settings-canonical"] = this._toBoolValue(
      canonical,
      true,
    );
    values["manifest-metadata-site-settings-pathauto"] = this._toBoolValue(
      pathauto,
      false,
    );
    values["manifest-metadata-site-settings-publishPagesOn"] =
      this._toBoolValue(publishPagesOn, true);
    values["manifest-metadata-site-settings-attribution"] = this._toBoolValue(
      siteSettings.attribution,
      false,
    );
    return values;
  }

  refreshFromManifest(manifestData = null) {
    const manifest = manifestData || toJS(store.manifest);
    if (!manifest || !manifest.metadata) {
      this.groups = [];
      this.values = {};
      this.__baseline = {};
      this.errorMessage = this.t.unableToLoadSeoSettings;
      this._emitState();
      return;
    }
    this.errorMessage = "";
    this.groups = this._buildSeoGroups();
    this.values = this._buildValueState(manifest);
    this.__baseline = this._cloneData(this.values);
    this._emitState();
    if (attributionOn(manifest)) {
      this._checkLineage();
    }
  }

  // only a site with attribution on is asked for its lineage
  // (haxtheweb/issues#2743): when it holds one, attribution stays on, and a
  // remix of ShareAlike work says so where its license is chosen
  _checkLineage() {
    if (this.__lineageChecked) {
      return;
    }
    this.__lineageChecked = true;
    fetchLineage().then((entries) => {
      this.__lineageHeld = entries.length > 0;
      this.__shareAlike = shareAlike(entries);
      if (this.__lineageHeld) {
        this.groups = this._buildSeoGroups();
      }
    });
  }

  willUpdate(changedProperties) {
    if (super.willUpdate) {
      super.willUpdate(changedProperties);
    }
    // translations arrived: name the fields again, values stay as they are
    if (changedProperties.has("t") && this.groups.length > 0) {
      this.groups = this._buildSeoGroups();
    }
    // the editor picks the group (seo or author) before the section shows;
    // open that one if it changes after the groups were built
    if (
      changedProperties.has("activeGroup") &&
      typeof changedProperties.get("activeGroup") !== "undefined" &&
      this.groups.length > 0
    ) {
      const activeGroup = this.activeGroup === "author" ? "author" : "seo";
      this.groups = this.groups.map((group) =>
        Object.assign({}, group, { open: group.key === activeGroup }),
      );
    }
  }

  /** fields whose value differs from what was loaded */
  get changedFields() {
    const changed = [];
    this.groups.forEach((group) => {
      group.fields.forEach((field) => {
        if (this._isChanged(field.property)) {
          changed.push(field);
        }
      });
    });
    return changed;
  }

  /** same rule as the old Save button: nothing to save without settings */
  get canSave() {
    return this.groups.length > 0;
  }

  _setValue(key, value) {
    if (JSON.stringify(this.values[key]) === JSON.stringify(value)) {
      return;
    }
    this.values = Object.assign({}, this.values, { [key]: value });
    this._emitState();
  }

  /** section contract: restore the values that were loaded */
  discard() {
    this.values = this._cloneData(this.__baseline);
    this._emitState();
    // a select the person changed keeps its own choice over ?selected
    this.updateComplete.then(() => {
      if (!this.shadowRoot) {
        return;
      }
      this.shadowRoot.querySelectorAll("select[name]").forEach((select) => {
        const v = this.values ? this.values[select.name] : "";
        select.value = v === undefined || v === null ? "" : String(v);
      });
    });
  }

  _buildSavePayload() {
    return {
      license: this.values["manifest-license"]
        ? String(this.values["manifest-license"])
        : "by-sa",
      description: this.values["manifest-description"]
        ? String(this.values["manifest-description"])
        : "",
      logo: this.values["manifest-metadata-site-logo"]
        ? String(this.values["manifest-metadata-site-logo"])
        : "",
      domain: this.values["manifest-metadata-site-domain"]
        ? String(this.values["manifest-metadata-site-domain"])
        : "",
      // the backend keeps only http(s) URLs (haxcms sameAs normalizer)
      sameAs: this.values["manifest-metadata-site-sameAs"]
        ? String(this.values["manifest-metadata-site-sameAs"])
            .split(/[\r\n]+/)
            .map((link) => link.trim())
            .filter((link) => link !== "")
        : [],
      // the backend keeps plain, short keywords (haxcms siteDiscovery)
      keywords: this.values["manifest-metadata-site-keywords"]
        ? String(this.values["manifest-metadata-site-keywords"])
            .split(/[,\r\n]+/)
            .map((word) => word.trim())
            .filter((word) => word !== "")
        : [],
      // the backend keeps only https URLs (haxcms siteDiscovery)
      mcp: this.values["manifest-metadata-site-mcp"]
        ? String(this.values["manifest-metadata-site-mcp"])
            .split(/[\r\n]+/)
            .map((link) => link.trim())
            .filter((link) => link !== "")
        : [],
      lang: this.values["manifest-metadata-site-settings-lang"]
        ? String(this.values["manifest-metadata-site-settings-lang"])
        : "",
      gaID: this.values["manifest-metadata-site-settings-gaID"]
        ? String(this.values["manifest-metadata-site-settings-gaID"])
        : "",
      private: this._toBoolValue(
        this.values["manifest-metadata-site-settings-private"],
        false,
      ),
      loginLink: this._toBoolValue(
        this.values["manifest-metadata-site-settings-loginLink"],
        false,
      ),
      canonical: this._toBoolValue(
        this.values["manifest-metadata-site-settings-canonical"],
        true,
      ),
      authorImage: this.values["manifest-metadata-author-image"]
        ? String(this.values["manifest-metadata-author-image"])
        : "",
      authorName: this.values["manifest-metadata-author-name"]
        ? String(this.values["manifest-metadata-author-name"])
        : "",
      authorEmail: this.values["manifest-metadata-author-email"]
        ? String(this.values["manifest-metadata-author-email"])
        : "",
      authorSocialLink: this.values["manifest-metadata-author-socialLink"]
        ? String(this.values["manifest-metadata-author-socialLink"])
        : "",
      authorSocialLink2: this.values["manifest-metadata-author-socialLink2"]
        ? String(this.values["manifest-metadata-author-socialLink2"])
        : "",
      authorPhone: this.values["manifest-metadata-author-phone"]
        ? String(this.values["manifest-metadata-author-phone"])
        : "",
      authorLocation: this.values["manifest-metadata-author-location"]
        ? String(this.values["manifest-metadata-author-location"])
        : "",
      authorWebsite: this.values["manifest-metadata-author-website"]
        ? String(this.values["manifest-metadata-author-website"])
        : "",
      authorWebsite2: this.values["manifest-metadata-author-website2"]
        ? String(this.values["manifest-metadata-author-website2"])
        : "",
      pathauto: this._toBoolValue(
        this.values["manifest-metadata-site-settings-pathauto"],
        false,
      ),
      publishPagesOn: this._toBoolValue(
        this.values["manifest-metadata-site-settings-publishPagesOn"],
        true,
      ),
      attribution: this._toBoolValue(
        this.values["manifest-metadata-site-settings-attribution"],
        false,
      ),
    };
  }

  _normalizeSlugsTap() {
    store.playSound("click");
    globalThis.dispatchEvent(
      new CustomEvent("haxcms-normalize-slugs", {
        bubbles: true,
        composed: true,
        cancelable: true,
        detail: {},
      }),
    );
  }

  /**
   * section contract: send the save. Fires the same haxcms-save-seo-data
   * event and payload as before; the shell waits for
   * haxcms-admin-save-result.
   * @returns {boolean} true when a save was sent
   */
  save() {
    if (!this.canSave) {
      return false;
    }
    store.playSound("click");
    globalThis.dispatchEvent(
      new CustomEvent("haxcms-save-seo-data", {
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

  _renderLabel(field, id, useLabel = true) {
    const dot = this._isChanged(field.property)
      ? html`<span
          class="dot"
          role="img"
          aria-label="${this.t.changed}"
        ></span>`
      : nothing;
    return html`<div>
      ${
        useLabel
          ? html`<label class="lab" for="${id}" id="${id}-label"
              >${dot}${field.title}</label
            >`
          : html`<span class="lab" id="${id}-label">${dot}${field.title}</span>`
      }
      <span class="help" id="${id}-help">${field.description}</span>
    </div>`;
  }

  _renderField(field) {
    const key = field.property;
    const id = `f-${key}`;
    const value = this.values[key];
    switch (field.inputMethod) {
      case "select":
      case "boolean":
        return this._renderSchemaRow(field, value);
      case "haxupload":
        return this._renderCustomRow(
          field,
          id,
          html`<hax-upload-field
            id="${id}"
            name="${key}"
            label="${field.title}"
            compact
            label-hidden
            .value="${value || ""}"
            .fileActions="${!!field.fileActions}"
            ?no-voice-record="${field.noVoiceRecord}"
            ?no-screen-record="${field.noScreenRecord}"
            @value-changed="${(e) =>
              this._setValue(
                key,
                e.detail && typeof e.detail.value === "string"
                  ? e.detail.value
                  : "",
              )}"
          ></hax-upload-field>`,
        );
      case "haxcms-language-picker":
        return this._renderCustomRow(
          field,
          id,
          html`<haxcms-language-picker
            id="${id}"
            name="${key}"
            label="${field.title}"
            label-hidden
            .value="${value || ""}"
            ?allow-custom="${field.allowCustom}"
            @value-changed="${(e) =>
              this._setValue(
                key,
                e.detail && typeof e.detail.value === "string"
                  ? e.detail.value
                  : "",
              )}"
          ></haxcms-language-picker>`,
        );
      default:
        return this._renderSchemaRow(field, value);
    }
  }

  /**
   * A field whose control simple-fields does not draw (favicon upload,
   * language picker), laid out like the tray's Configure rows: bold label
   * column, control on the right, the same divider
   */
  _renderCustomRow(field, id, control) {
    const changed = this._isChanged(field.property);
    return html`<div class="fr fs" ?data-changed="${changed}">
      ${
        changed
          ? html`<span
              class="dot"
              role="img"
              aria-label="${this.t.changed}: ${field.title}"
            ></span>`
          : html`<span></span>`
      }
      <div class="fs-custom">
        <div class="fs-label">
          <span class="lab" id="${id}-label">${field.title}</span>
          <span class="help" id="${id}-help">${field.description}</span>
        </div>
        <div class="fs-control">${control}</div>
      </div>
    </div>`;
  }

  /**
   * A field drawn like the editor tray's Configure form (simple-fields,
   * hax-ui-side-panel): haxtheweb/issues#3542 E4. Pathauto keeps its
   * Normalize slugs button after the switch.
   */
  _renderSchemaRow(field, value) {
    const key = field.property;
    const changed = this._isChanged(key);
    return html`<div class="fr fs" ?data-changed="${changed}">
      ${
        changed
          ? html`<span
              class="dot"
              role="img"
              aria-label="${this.t.changed}: ${field.title}"
            ></span>`
          : html`<span></span>`
      }
      <div class="fs-field">
        ${renderAdminSchemaField(
          this,
          Object.assign({}, field, {
            disabled: !!field.locked || field.disabled,
          }),
          value,
          (prop, next) => this._setValue(prop, next),
          changed,
        )}
        ${
          key === "manifest-metadata-site-settings-pathauto"
            ? html`<button
                type="button"
                class="hax-ui-btn normalize"
                @click="${this._normalizeSlugsTap}"
              >
                ${this.t.normalizeSlugs}
              </button>`
            : nothing
        }
      </div>
    </div>`;
  }

  _groupChanged(group) {
    return group.fields.some((field) => this._isChanged(field.property));
  }

  /**
   * Outside tools that check the site (haxtheweb/issues#3575). They follow
   * the Domain and Private values as they are in the form, saved or not.
   */
  _renderAudits() {
    return html`<details data-group="audits" @toggle="${this._auditsToggled}">
      <summary>
        <simple-icon-lite
          icon="${HaxUiAdminIcons.chevron}"
          aria-hidden="true"
        ></simple-icon-lite>
        <h3>${this.t.audits}</h3>
      </summary>
      <haxcms-site-audits
        .domain="${this.values["manifest-metadata-site-domain"] || ""}"
        ?private="${this._toBoolValue(
          this.values["manifest-metadata-site-settings-private"],
          false,
        )}"
        @haxcms-audit-domain="${this._focusDomain}"
        @haxcms-audit-plugin="${this._goToPlugin}"
      ></haxcms-site-audits>
    </details>`;
  }

  /** saved scores are read when the group is opened, not with the section */
  _auditsToggled(e) {
    if (e.target.open) {
      this.shadowRoot.querySelector("haxcms-site-audits").load();
    }
  }

  /** Site Settings › Plugins, opened on the plugin a card names */
  _goToPlugin(e) {
    const go = () => {
      sitePluginsApi().showNext(e.detail);
      this.dispatchEvent(
        new CustomEvent("haxcms-site-admin-navigate", {
          bubbles: true,
          composed: true,
          cancelable: false,
          detail: { route: "plugins" },
        }),
      );
    };
    // asks first when this section has unsaved changes
    const shell = this.closest("haxcms-site-admin");
    if (shell && typeof shell.requestLeave === "function") {
      shell.requestLeave(go);
    } else {
      go();
    }
  }

  /** open the SEO group and put the caret in Domain */
  async _focusDomain() {
    this.shadowRoot.querySelector('details[data-group="seo"]').open = true;
    await this.updateComplete;
    this.shadowRoot
      .querySelector(
        'simple-fields[data-field="manifest-metadata-site-domain"]',
      )
      .focus();
  }

  render() {
    return html`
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
          ? html`<p class="hax-ui-message status">${this.t.noSeoSettings}</p>`
          : nothing
      }
      ${
        !this.errorMessage && this.groups.length > 0
          ? this._renderAudits()
          : nothing
      }
      ${
        !this.errorMessage
          ? this.groups.map(
              (group) => html`
                <details ?open="${group.open}" data-group="${group.key}">
                  <summary>
                    <simple-icon-lite
                      icon="${HaxUiAdminIcons.chevron}"
                      aria-hidden="true"
                    ></simple-icon-lite>
                    <h3>${group.label}</h3>
                    ${
                      this._groupChanged(group)
                        ? html`<span
                            class="dot"
                            role="img"
                            aria-label="${this.t.hasChanges}"
                          ></span>`
                        : nothing
                    }
                  </summary>
                  ${group.fields.map((field) => this._renderField(field))}
                </details>
              `,
            )
          : nothing
      }
      ${
        !this.inShell
          ? html`<div class="standalone-actions">
              <button
                type="button"
                class="hax-ui-btn primary save"
                ?disabled="${!this.canSave}"
                @click="${this.save}"
              >
                ${this.t.save}
              </button>
            </div>`
          : nothing
      }
    `;
  }
}

globalThis.customElements.define(
  HAXCMSSEOAdminDialog.tag,
  HAXCMSSEOAdminDialog,
);

export { HAXCMSSEOAdminDialog };
