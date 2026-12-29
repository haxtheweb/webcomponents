/**
 * Copyright 2018 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { licenseData } from "./lib/licenses-data.js";

/**
 * The groups licenses are sorted into, in display order. `name` is the English
 * label for the group; CC, public domain and software licenses are kept apart
 * because they say very different things about reuse.
 * Built from lib/licenses.json (see licenses-data.js).
 */
export const licenseGroups = {};
licenseData.groups.forEach((group) => {
  licenseGroups[group.id] = { name: group.name };
});

/**
 * A list of licenses that we support the references for.
 * The list itself is data: lib/licenses.json is the single source for the
 * client, haxcms-nodejs and haxcms-php. Add or change a license there, then
 * run `yarn run language-registry-sync`; do not edit this class or
 * lib/licenses-data.js by hand.
 *
 * `name` is the English label; elements that display it translate via
 * `this.t[tKey]` (see license-element / citation-element _licenseDisplayName).
 * Software license names are proper names and are not translated.
 * `group` is a key of `licenseGroups`; `image` is empty when the license has
 * no badge. Codes are lower case and match the SPDX identifier where one exists.
 *
 * Modes:
 * - "full" (default): code -> { name, tKey?, group, link, image }
 * - "select": code -> "<Group>: <name>", for forms that take a flat option map
 * - "grouped": [{ value, text, group }] in display order, for selects that
 *   can render option groups (`group` is the English group label)
 */
export class licenseList {
  constructor(mode = "full") {
    let list = {};
    licenseData.licenses.forEach((license) => {
      list[license.code] = {
        name: license.name,
        group: license.group,
        link: license.link,
        image: license.image,
      };
      if (license.tKey) {
        list[license.code].tKey = license.tKey;
      }
    });
    // support mutating the array into a select list
    if (mode === "select") {
      let select = {};
      for (let i in list) {
        select[i] = `${licenseGroups[list[i].group].name}: ${list[i].name}`;
      }
      return select;
    }
    // or into grouped options in display order
    if (mode === "grouped") {
      return Object.keys(list).map((i) => ({
        value: i,
        text: list[i].name,
        group: licenseGroups[list[i].group].name,
      }));
    }
    return list;
  }
}
/**
 * Short text for the DDD license badge, e.g. "CC BY", "CC0" or "PD";
 * empty when the code is not a known license. Shared with citation-element
 * so the license family draws one badge.
 */
export function licenseBadgeText(code) {
  const key = typeof code === "string" ? code.trim() : "";
  const entry = key ? new licenseList()[key] : null;
  if (!entry) {
    return "";
  }
  if (entry.group === "creative-commons") {
    return "CC " + key.toUpperCase();
  }
  if (key === "pdm") {
    return "PD";
  }
  return key.toUpperCase();
}

import { LitElement, html, css } from "lit";
import { dddFramePadding } from "@haxtheweb/d-d-d/lib/DDDFrame.js";
import { SchemaBehaviors } from "@haxtheweb/schema-behaviors/schema-behaviors.js";
import { DDDSuper } from "@haxtheweb/d-d-d/d-d-d.js";
import { I18NMixin } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";
import { sanitizeURLValue } from "@haxtheweb/utils/lib/url.js";
/**
 * `license-element`
 * `A simple way of applying a semantically accurate license to work.`
 * @demo demo/index.html
 * @element license-element
 */
class LicenseElement extends I18NMixin(SchemaBehaviors(DDDSuper(LitElement))) {
  /**
   * LitElement constructable styles enhancement
   */
  static get styles() {
    return [
      css`
        :host {
          display: block;
          line-height: var(--ddd-lh-140);
          background-color: var(--license-background-color);
        }
        /* "License" uses the DDD eyebrow pattern (navigation font, bold,
           uppercase) as the first line of the card, matching
           ai-usage-license; real text so it is translated and read in
           order */
        .license-label {
          display: block;
          margin: 0 0 var(--ddd-spacing-3);
          font-family: var(--ddd-eyebrow-font-family);
          font-size: var(--ddd-eyebrow-font-size);
          font-weight: var(--ddd-eyebrow-font-weight);
          letter-spacing: var(--ddd-eyebrow-letter-spacing);
          line-height: var(--ddd-eyebrow-line-height);
          text-transform: var(--ddd-eyebrow-text-transform);
          color: var(--ddd-eyebrow-color);
        }
        /* light-dark() follows the page or theme color scheme (DDD sets
           light dark on :root, body.dark-mode forces dark) */
        .license-body {
          padding: var(--ddd-spacing-6) var(--ddd-spacing-8);
          /* the body takes the palette tint (data-palette) */
          background-color: var(
            --ddd-palette-tint,
            light-dark(
              var(--ddd-theme-default-limestoneMaxLight),
              var(--ddd-theme-default-coalyGray)
            )
          );
          color: light-dark(
            var(--ddd-theme-default-slateGray),
            var(--ddd-theme-default-limestoneMaxLight)
          );
        }

        :host([display-method="footnote"]) {
          visibility: hidden;
          opacity: 0;
        }
        :host([display-method="popup"]) {
          display: block;
        }
        .license-link {
          font-style: italic;
        }
        a,
        a:any-link,
        a:-webkit-any-link {
          color: light-dark(
            var(--ddd-theme-default-link),
            var(--ddd-theme-default-linkLight)
          );
          font-weight: var(--ddd-font-weight-bold);
        }
        a:focus-visible {
          outline: var(--ddd-focus-ring);
          outline-offset: var(--ddd-focus-offset);
        }
        /* the license code drawn with DDD tokens in place of the badge
           image, the same badge ai-usage-license and citation-element
           draw; decorative because the sentence names and links the
           license */
        .license-chip {
          display: inline-flex;
          margin-inline-end: var(--ddd-spacing-2);
          padding: var(--ddd-spacing-1) var(--ddd-spacing-2);
          border: var(--ddd-border-sm);
          border-color: light-dark(
            var(--ddd-theme-default-nittanyNavy),
            var(--ddd-theme-default-pughBlue)
          );
          border-radius: var(--ddd-radius-xs);
          background-color: light-dark(
            var(--ddd-theme-default-white),
            var(--ddd-theme-default-potentialMidnight)
          );
          color: light-dark(
            var(--ddd-theme-default-nittanyNavy),
            var(--ddd-theme-default-white)
          );
          font-family: var(--ddd-font-navigation);
          font-size: var(--ddd-font-size-4xs);
          font-style: normal;
          font-weight: var(--ddd-font-weight-bold);
          line-height: var(--ddd-lh-120);
          white-space: nowrap;
          vertical-align: middle;
        }
        .work-title {
          font-weight: var(--ddd-font-weight-bold);
        }
      `,
      dddFramePadding(".license-body"),
    ];
  }
  render() {
    const badge = licenseBadgeText(this.license);
    return html`
      <meta
        rel="cc:license"
        href="${sanitizeURLValue(this.licenseLink, "")}"
        content="License: ${this.licenseName}"
      />
      <div
        class="license-body"
        typeof="oer:SupportingMaterial"
        xmlns:cc="${this.licenseLink}"
        xmlns:dc="http://purl.org/dc/elements/1.1/"
      >
        <meta property="oer:name" content="${this.title}" />
        <meta property="oer:uri" content="${this.source}" />
        <p class="license-label">${this.t.licenseLabel}</p>
        ${
          badge
            ? html`<span class="license-chip" aria-hidden="true"
                >${badge}</span
              >`
            : ``
        }
        ${this._fillTemplate(
          this.license ? this.t.workByCreatorLicensed : this.t.workByCreator,
          {
            title: html`<a
              class="work-title license-link"
              rel="dc:type"
              href="${this.source}"
              property="dc:title"
              >${this.title}</a
            >`,
            creator: html`<span
              rel="cc:attributionURL"
              property="cc:attributionName"
              >${this.creator}</span
            >`,
            license: html`<a
              class="license-link"
              target="_blank"
              href="${sanitizeURLValue(this.licenseLink, "")}"
              >${this._licenseDisplayName()}</a
            >`,
          },
        )} <span rel="dc:source" href="${this.source}"></span>
        ${
          this.hasMore
            ? html`
                <span
                  >${this._fillTemplate(this.t.permissionsBeyondScope, {
                    link: html`<a
                      rel="cc:morePermissions noopener noreferrer"
                      target="_blank"
                      href="${sanitizeURLValue(this.moreLink, "")}"
                      >${this.moreLabel}</a
                    >`,
                  })}</span
                >
              `
            : ``
        }
      </div>
    `;
  }

  /**
   * splits a translated sentence on {placeholders} and swaps in the
   * matching values (strings or templates) so links stay inside one string
   */
  _fillTemplate(str, values) {
    return str.split(/(\{[a-zA-Z]+\})/).map((part) => {
      const match = part.match(/^\{([a-zA-Z]+)\}$/);
      if (match && Object.prototype.hasOwnProperty.call(values, match[1])) {
        return values[match[1]];
      }
      return part;
    });
  }
  static get tag() {
    return "license-element";
  }
  static get properties() {
    return {
      ...super.properties,
      /**
       * Title of the work.
       */
      title: {
        type: String,
      },
      /**
       * Person or group that owns / created the work.
       */
      creator: {
        type: String,
      },
      /**
       * Address of the original work this content comes from.
       */
      source: {
        type: String,
      },
      /**
       * License name, calculated or supplied by the end user if we don't have them.
       */
      licenseName: {
        type: String,
        attribute: "license-name",
      },
      /**
       * URL of the license badge image. Kept as data for themes and
       * integrations; the element draws its own DDD badge instead.
       */
      licenseImage: {
        type: String,
        attribute: "license-image",
      },
      /**
       * License link for more details
       */
      licenseLink: {
        type: String,
        attribute: "license-link",
      },
      /**
       * License short name such as by, by-sa, by-nc or cc0; sets the link and
       * icon.
       */
      license: {
        type: String,
      },
      /**
       * More details label
       */
      moreLabel: {
        type: String,
        attribute: "more-label",
      },
      /**
       * More details link
       */
      moreLink: {
        type: String,
        attribute: "more-link",
      },
      /**
       * See if we have more things to point to
       */
      hasMore: {
        type: Boolean,
        attribute: "has-more",
      },
    };
  }
  constructor() {
    super();
    this.t = this.t || {};
    this.t = {
      ...this.t,
      licenseLabel: "License",
      licenseGraphic: "{license} graphic",
      workByCreator: "{title} by {creator}",
      workByCreatorLicensed:
        "{title} by {creator} is licensed under a {license}.",
      permissionsBeyondScope:
        "Permissions beyond the scope of this license are available {link}.",
      author: "(author)",
      onTheLicensingDetailsPage: "on the licensing details page",
      licenseBy: "Attribution",
      licenseBySa: "Attribution Share a like",
      licenseByNd: "Attribution No derivatives",
      licenseByNc: "Attribution non-commercial",
      licenseByNcSa: "Attribution non-commercial share a like",
      licenseByNcNd: "Attribution Non-commercial No derivatives",
    };
    this.registerLocalization({
      context: this,
      localesPath:
        new URL("./locales/license-element.en.json", import.meta.url).href +
        "/../",
    });
    this.licenseList = new licenseList();
    this.i18nDefault("creator", "author");
    this.source = null;
    this.i18nDefault("moreLabel", "onTheLicensingDetailsPage");
  }
  willUpdate(changedProperties) {
    if (super.willUpdate) super.willUpdate(changedProperties);
    // Derive licenseName/licenseLink/licenseImage from license in willUpdate
    // so reactive sets batch into the current update cycle. Setting them in
    // updated() (via _licenseUpdated) scheduled a redundant second update
    // (Lit change-in-update warning).
    if (changedProperties.has("license")) {
      this._licenseUpdated(this.license);
    }
    // Derive hasMore from moreLink in the same cycle; the old updated()
    // wrote this.hasMode (a typo) so the more-permissions block never
    // rendered from a more-link change
    if (changedProperties.has("moreLink")) {
      this.hasMore = this._computeHasMore(this.moreLink);
    }
  }
  static get haxProperties() {
    return {
      canScale: false,

      canEditSource: true,
      gizmo: {
        title: "License",
        description: "Provide a license for your work.",
        icon: "icons:copyright",
        color: "grey",
        tags: [
          "Content",
          "copyright",
          "license",
          "cc0",
          "cc-by",
          "cc-by-sa",
          "cc-by-nd",
          "cc-by-nc",
          "cc-by-nc-sa",
          "cc-by-nc-nd",
          "citation",
        ],
        handles: [
          {
            type: "license",
            source: "source",
            title: "title",
            author: "creator",
            license: "license",
          },
        ],
        meta: {
          author: "HAXTheWeb core team",
        },
      },
      settings: {
        configure: [
          {
            property: "title",
            title: "Title",
            description: "Title of the cited work.",
            inputMethod: "textfield",
            icon: "editor:title",
          },
          {
            property: "source",
            title: "Source link",
            description: "Source URL for the licensed work.",
            inputMethod: "textfield",
            icon: "link",
            validationType: "url",
          },
          {
            property: "license",
            title: "License",
            description: "License applied to this work.",
            inputMethod: "select",
            options: new licenseList("select"),
            icon: "link",
          },
          {
            property: "creator",
            title: "Creator",
            description: "Creator or owner of this work.",
            inputMethod: "textfield",
            icon: "link",
          },
        ],
        advanced: [
          {
            property: "moreLink",
            title: "Details page link",
            description: "Link to additional licensing details.",
            inputMethod: "textfield",
            validationType: "url",
          },
          {
            property: "moreLabel",
            title: "More label",
            description: "Label for additional licensing details.",
            inputMethod: "textfield",
          },
        ],
      },
      demoSchema: [
        {
          tag: "license-element",
          properties: {
            title: "Wonderland",
            creator: "Mad Hatter",
            source: "https://haxtheweb.org/",
            license: "by",
          },
          content: "",
        },
      ],
    };
  }
  /**
   * Calculate if we should show the advanced details area
   */
  _computeHasMore(link) {
    // only show if there's a link supplied for additional details
    if (typeof link !== typeof undefined && link !== "") {
      return true;
    }
    return false;
  }
  /**
   * translated license name for display; custom licenseName values pass through
   */
  _licenseDisplayName() {
    const entry =
      this.license && new licenseList()[this.license]
        ? new licenseList()[this.license]
        : null;
    if (
      entry &&
      entry.tKey &&
      entry.name === this.licenseName &&
      this.t[entry.tKey]
    ) {
      return this.t[entry.tKey];
    }
    return this.licenseName;
  }
  /**
   * License was updated, time to update license name and link.
   */
  _licenseUpdated(newValue) {
    if (
      typeof newValue !== typeof undefined &&
      typeof this.licenseList[newValue] !== typeof undefined
    ) {
      this.licenseName = this.licenseList[newValue].name;
      this.licenseLink = this.licenseList[newValue].link;
      this.licenseImage = this.licenseList[newValue].image;
    }
  }
}
globalThis.customElements.define(LicenseElement.tag, LicenseElement);
export { LicenseElement };
