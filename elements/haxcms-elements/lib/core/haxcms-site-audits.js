/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { html, css, nothing } from "lit";
import { DDD } from "@haxtheweb/d-d-d/d-d-d.js";
import { I18NMixin } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";
import {
  HaxUiAdminStyles,
  HaxUiAdminIcons,
} from "@haxtheweb/d-d-d/lib/HaxUiAdminStyles.js";
import { sanitizeURLValue } from "@haxtheweb/utils/lib/url.js";
import { SITE_AUDITS, auditAddress } from "./utils/site-audits.js";
import "@haxtheweb/simple-icon/lib/simple-icon-lite.js";
import "@haxtheweb/simple-icon/lib/simple-icons.js";
import "@haxtheweb/hax-iconset/lib/simple-hax-iconset.js";

/**
 * `haxcms-site-audits`
 * Outside tools that check this site, as cards (haxtheweb/issues#3575). Each
 * one links to the tool with the site's address filled in; nothing is sent
 * anywhere until someone opens one.
 *
 * @fires haxcms-audit-domain - someone wants to set the site's domain
 */
class HAXCMSSiteAudits extends I18NMixin(DDD) {
  static get tag() {
    return "haxcms-site-audits";
  }

  static get properties() {
    return {
      /** the site's Domain setting */
      domain: { type: String },
      /** where the site is open, used when there is no domain */
      openAt: { type: String, attribute: "open-at" },
      private: { type: Boolean },
    };
  }

  constructor() {
    super();
    this.domain = "";
    this.openAt = globalThis.document ? globalThis.document.baseURI : "";
    this.private = false;
    this.t = {
      ...this.t,
      intro: "Free tools that check this site from the outside.",
      sends: "Each one gets this address:",
      guessed:
        "That is where the site is open now. If visitors use another address, add it as the Domain.",
      to: "to",
      open: "Open report",
      newTab: "opens in a new tab",
      wholeHost: "Grades all of {host}, not only this site.",
      privateTitle: "This site is private",
      privateText:
        "Outside tools can only read public pages, so they can't check it.",
      noAddressTitle: "This site has no public address yet",
      noAddressText:
        "Outside tools need one to read. Once the site is published, add it as the Domain.",
      setDomain: "Set the domain",
      pagespeedAbout:
        "Speed, accessibility, best practices and SEO, from Google's Lighthouse.",
      oraAbout: "How well AI agents can find, read and use this site.",
      waveAbout: "Accessibility problems, marked on the page itself.",
      richResultsAbout: "What Google can show from this site's metadata.",
      schemaAbout: "Mistakes in the metadata that describes each page.",
    };
    this.registerLocalization({
      context: this,
      localesPath:
        new URL("../../locales/haxcms-site-audits.en.json", import.meta.url)
          .href + "/../",
    });
  }

  static get styles() {
    return [
      super.styles,
      ...HaxUiAdminStyles,
      css`
        :host {
          display: block;
          container-type: inline-size;
          padding: var(--hax-ui-gap-md) var(--hax-ui-gap-md)
            var(--hax-ui-gap-lg);
          font-family: var(--hax-ui-admin-font-family);
          font-size: var(--hax-ui-admin-font-size);
          color: var(--hax-ui-text);
        }
        *,
        *::before,
        *::after {
          box-sizing: border-box;
        }
        p,
        h4 {
          margin: 0;
          padding: 0;
          font-family: inherit;
          letter-spacing: normal;
        }
        .intro {
          margin-bottom: var(--hax-ui-gap-lg);
          font-size: var(--hax-ui-admin-font-size);
          line-height: 1.5;
          color: var(--hax-ui-text-muted);
        }
        .intro strong {
          color: var(--hax-ui-text);
          overflow-wrap: anywhere;
        }
        /* cards in the same row are the same height */
        .cards {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: var(--hax-ui-gap-lg);
        }
        .card {
          display: flex;
          flex-direction: column;
          gap: var(--hax-ui-gap-md);
          min-width: 0;
          padding: var(--hax-ui-gap-lg);
          border: 1px solid var(--hax-ui-line);
          border-radius: var(--hax-ui-radius-lg);
          background-color: var(--hax-ui-surface);
          --simple-icon-width: var(--hax-ui-icon);
          --simple-icon-height: var(--hax-ui-icon);
        }
        .card h4 {
          display: flex;
          align-items: center;
          gap: var(--hax-ui-gap-md);
          font-size: var(--hax-ui-admin-font-size);
          font-weight: var(--ddd-font-weight-bold, 700);
          line-height: 1.3;
          color: var(--hax-ui-text);
        }
        .about {
          font-size: var(--hax-ui-admin-font-size);
          line-height: 1.4;
        }
        .small {
          font-size: var(--hax-ui-admin-font-size-xs);
          line-height: 1.4;
          color: var(--hax-ui-text-muted);
        }
        /* where it goes, as a Waypoint says it in the site creation dialog */
        .where {
          display: inline-flex;
          align-items: center;
          gap: 2px;
          font-size: var(--hax-ui-admin-font-size-xs);
          color: var(--hax-ui-text-muted);
          overflow-wrap: anywhere;
          --simple-icon-width: 12px;
          --simple-icon-height: 12px;
        }
        .foot {
          display: flex;
          flex-wrap: wrap;
          gap: var(--hax-ui-gap-md);
          margin-top: auto;
          padding-top: var(--hax-ui-gap);
        }
        .foot a.hax-ui-btn {
          text-decoration: none;
        }
        .none {
          display: flex;
          flex-direction: column;
          align-items: flex-start;
          gap: var(--hax-ui-gap-md);
          padding: var(--hax-ui-gap-lg);
          border-radius: var(--hax-ui-radius);
          background-color: var(--hax-ui-sunken);
          line-height: 1.5;
        }
        @container (max-width: 760px) {
          .cards {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
        }
        @container (max-width: 480px) {
          .cards {
            grid-template-columns: minmax(0, 1fr);
          }
        }
      `,
    ];
  }

  _renderCard(audit, address) {
    const link = audit.link(address);
    const wholeHost = audit.scope === "host" && address.pathname !== "/";
    return html`<div class="card" role="listitem" data-audit="${audit.id}">
      <h4>
        <simple-icon-lite
          icon="${audit.icon}"
          aria-hidden="true"
        ></simple-icon-lite
        >${audit.name}
      </h4>
      <p class="about">${this.t[audit.about]}</p>
      <span class="where"
        ><simple-icon-lite
          icon="icons:arrow-forward"
          aria-hidden="true"
        ></simple-icon-lite
        ><span class="hax-ui-sr-only">${this.t.to}</span
        >${new URL(link).host}</span
      >
      ${
        wholeHost
          ? html`<p class="small">
              ${this.t.wholeHost.replace("{host}", address.hostname)}
            </p>`
          : nothing
      }
      <div class="foot">
        <a
          class="hax-ui-btn"
          href="${sanitizeURLValue(link, "")}"
          target="_blank"
          rel="noopener noreferrer"
          ><simple-icon-lite
            icon="${HaxUiAdminIcons.external}"
            aria-hidden="true"
          ></simple-icon-lite
          >${this.t.open}<span class="hax-ui-sr-only"
            >: ${audit.name}, ${this.t.newTab}</span
          ></a
        >
      </div>
    </div>`;
  }

  render() {
    if (this.private) {
      return html`<div class="none">
        <strong>${this.t.privateTitle}</strong>
        <p>${this.t.privateText}</p>
      </div>`;
    }
    const found = auditAddress(this.domain, this.openAt);
    if (!found) {
      return html`<div class="none">
        <strong>${this.t.noAddressTitle}</strong>
        <p>${this.t.noAddressText}</p>
        <button
          type="button"
          class="hax-ui-btn"
          @click="${() =>
            this.dispatchEvent(new CustomEvent("haxcms-audit-domain"))}"
        >
          <simple-icon-lite
            icon="${HaxUiAdminIcons.edit}"
            aria-hidden="true"
          ></simple-icon-lite
          >${this.t.setDomain}
        </button>
      </div>`;
    }
    const address = found.url;
    return html`<p class="intro">
        ${this.t.intro} ${this.t.sends} <strong>${address.href}</strong>${
          found.guessed ? html`<br />${this.t.guessed}` : nothing
        }
      </p>
      <div class="cards" role="list">
        ${SITE_AUDITS.map((audit) => this._renderCard(audit, address))}
      </div>`;
  }
}

globalThis.customElements.define(HAXCMSSiteAudits.tag, HAXCMSSiteAudits);
export { HAXCMSSiteAudits };
