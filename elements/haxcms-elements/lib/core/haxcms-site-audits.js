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
import { sitePluginsApi } from "./utils/haxcms-site-plugins-api.js";
import { PLUGINS_CHANGED } from "./utils/haxcms-plugin-front-end.js";
import "@haxtheweb/simple-icon/lib/simple-icon-lite.js";
import "@haxtheweb/simple-icon/lib/simple-icons.js";
import "@haxtheweb/hax-iconset/lib/simple-hax-iconset.js";

/**
 * `haxcms-site-audits`
 * Outside tools that check this site, as cards (haxtheweb/issues#3575). Each
 * one links to the tool with the site's address filled in. A plugin that can
 * fetch a tool's score adds it to the same card: `load()` reads what is
 * saved, and a new check is made only when someone presses Check now, so
 * nothing is sent anywhere by opening this.
 *
 * @fires haxcms-audit-plugin - someone wants to turn on a plugin or finish
 *   its settings: { plugin, configure }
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
      /**
       * by result name, the plugin that can give it:
       * { plugin, state: on | needs-settings | off, settingsEditable }
       */
      _providers: { state: true },
      /** by result name: the last answer, or { state: "checking" } */
      _results: { state: true },
      /** said to a screen reader when a check starts and ends */
      _said: { state: true },
    };
  }

  constructor() {
    super();
    this.domain = "";
    this.openAt = globalThis.document ? globalThis.document.baseURI : "";
    this.private = false;
    this._providers = {};
    this._results = {};
    this._said = "";
    this.__loaded = false;
    this.__onPlugins = () => this.__loaded && this.load();
    this.t = {
      ...this.t,
      intro: "Free tools that check this site from the outside.",
      sends: "Each one gets this address:",
      guessed:
        "That is where the site is open now. If visitors use another address, add it as the Domain.",
      to: "to",
      open: "Open report",
      newTab: "opens in a new tab",
      checkNow: "Check now",
      checking: "Checking",
      checkingLong: "Checking. This can take up to a minute.",
      notChecked: "Not checked yet",
      done: "Check finished",
      failed: "Could not get a score. Try again later, or open the report.",
      limited: "Too many checks for now. Try again later, or open the report.",
      unreachable:
        "It could not open this address. Check that the site is published there.",
      keyRefused: "The API key was refused. Check it in the plugin's settings.",
      checked: "Last checked",
      wholeHost: "Grades all of {host}, not only this site.",
      pluginOff: "Its plugin can show the score here.",
      pluginOn: "Turn on plugin",
      pluginKey: "The plugin needs an API key to show scores here.",
      pluginAddKey: "Add key",
      good: "good",
      fair: "needs work",
      poor: "poor",
      phone: "Phone",
      desktop: "Computer",
      performance: "Performance",
      accessibility: "Accessibility",
      bestPractices: "Best practices",
      seo: "SEO",
      agentReadiness: "Agent readiness",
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
        .scores {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(6.5em, 1fr));
          gap: var(--hax-ui-gap) var(--hax-ui-gap-lg);
          margin: 0;
          padding: var(--hax-ui-gap-md);
          border: 0;
          border-radius: var(--hax-ui-radius);
          background-color: var(--hax-ui-sunken);
        }
        .scores div {
          display: flex;
          flex-direction: column-reverse;
        }
        .scores dt,
        .scores dd {
          margin: 0;
          padding: 0;
          border: 0;
          font-family: inherit;
        }
        .scores dt {
          font-size: var(--hax-ui-admin-font-size-xs);
          font-weight: var(--ddd-font-weight-regular, 400);
          line-height: 1.3;
          color: var(--hax-ui-text);
        }
        .scores dd {
          display: flex;
          align-items: center;
          gap: var(--hax-ui-gap);
          font-size: var(--hax-ui-admin-font-size-lg);
          font-weight: var(--ddd-font-weight-bold, 700);
          line-height: 1.3;
          color: var(--hax-ui-text);
        }
        [data-tone="good"] simple-icon-lite {
          color: var(--hax-ui-success);
        }
        [data-tone="fair"] simple-icon-lite {
          color: var(--hax-ui-warning);
        }
        [data-tone="poor"] simple-icon-lite {
          color: var(--hax-ui-danger);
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
        .busy {
          display: flex;
          align-items: center;
          gap: var(--hax-ui-gap-md);
        }
        .busy simple-icon-lite {
          flex: none;
          animation: audit-spin 1.1s linear infinite;
        }
        @keyframes audit-spin {
          to {
            transform: rotate(360deg);
          }
        }
        @media (prefers-reduced-motion: reduce) {
          .busy simple-icon-lite {
            animation: none;
          }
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

  _fire(name, detail = {}) {
    this.dispatchEvent(
      new CustomEvent(name, { bubbles: true, composed: true, detail }),
    );
  }

  _when(value) {
    const date = new Date(value);
    return Number.isNaN(date.getTime())
      ? ""
      : date.toLocaleString(globalThis.document.documentElement.lang || "en", {
          dateStyle: "medium",
          timeStyle: "short",
        });
  }

  connectedCallback() {
    super.connectedCallback();
    globalThis.addEventListener(PLUGINS_CHANGED, this.__onPlugins);
  }

  disconnectedCallback() {
    clearTimeout(this.__reload);
    globalThis.removeEventListener(PLUGINS_CHANGED, this.__onPlugins);
    super.disconnectedCallback();
  }

  updated(changed) {
    super.updated(changed);
    // another address has its own saved scores; Domain is typed a letter at a time
    if (this.__loaded && (changed.has("domain") || changed.has("private"))) {
      clearTimeout(this.__reload);
      this.__reload = setTimeout(() => this.load(), 600);
    }
  }

  /** the address the tools are given, or null when there is none to give */
  get _address() {
    const found = this.private ? null : auditAddress(this.domain, this.openAt);
    return found ? found.url : null;
  }

  /**
   * Reads which plugins can add a score and the scores they saved. Sends
   * nothing to the tools. A backend without the route leaves links only.
   */
  async load() {
    this.__loaded = true;
    const address = this._address;
    if (!address) {
      return;
    }
    const answer = await sitePluginsApi().insightsCheck({
      provides: SITE_AUDITS.filter((audit) => audit.result).map(
        (audit) => audit.result,
      ),
      url: address.href,
    });
    const data = answer && answer.status === 200 ? answer.data : null;
    const providers = {};
    ((data && data.providers) || []).forEach((provider) => {
      (provider.provides || []).forEach((name) => {
        // one that is on wins over another that could be turned on
        if (!providers[name] || provider.state === "on") {
          providers[name] = provider;
        }
      });
    });
    this._providers = providers;
    const results = { ...((data && data.results) || {}) };
    // a check that is still running keeps its place
    Object.keys(this._results).forEach((name) => {
      if (this._results[name].state === "checking") {
        results[name] = this._results[name];
      }
    });
    this._results = results;
  }

  /** a new check of one tool, asked for by a person */
  async _check(audit, address) {
    const name = audit.result;
    if ((this._results[name] || {}).state === "checking") {
      return;
    }
    this._results = {
      ...this._results,
      [name]: { state: "checking", summary: { url: address.href } },
    };
    this._said = `${audit.name}: ${this.t.checkingLong}`;
    const answer = await sitePluginsApi().insightsCheck({
      provides: [name],
      url: address.href,
      fresh: true,
    });
    const given =
      answer && answer.status === 200 && answer.data && answer.data.results
        ? answer.data.results[name]
        : null;
    const result = given || {
      status: "unavailable",
      reason: answer && answer.status === 429 ? "rate-limited" : "failed",
    };
    this._results = {
      ...this._results,
      [name]: {
        ...result,
        summary: { ...(result.summary || {}), url: address.href },
      },
    };
    this._said = `${audit.name}: ${
      this._scores(this._results[name]).length
        ? this.t.done
        : this._why(result.reason)
    }`;
  }

  _scores(result) {
    const scores = result && result.summary ? result.summary.scores : null;
    return Array.isArray(scores) ? scores : [];
  }

  /** the result for this address: one for another address says nothing here */
  _resultFor(audit, address) {
    const result = this._results[audit.result];
    return result && result.summary && result.summary.url === address.href
      ? result
      : null;
  }

  _why(reason) {
    const reasons = {
      "rate-limited": this.t.limited,
      unreachable: this.t.unreachable,
      key: this.t.keyRefused,
    };
    return reasons[reason] || this.t.failed;
  }

  _label(score) {
    const labels = {
      performance: this.t.performance,
      accessibility: this.t.accessibility,
      "best-practices": this.t.bestPractices,
      seo: this.t.seo,
      "agent-readiness": this.t.agentReadiness,
    };
    return labels[score.id] || score.title;
  }

  _renderScores(result) {
    const icons = {
      good: HaxUiAdminIcons.check,
      fair: HaxUiAdminIcons.warning,
      poor: HaxUiAdminIcons.error,
    };
    const devices = { phone: this.t.phone, desktop: this.t.desktop };
    const device = devices[result.summary.device];
    return html`<dl class="scores">
        ${this._scores(result).map((score) => {
          const tone = icons[score.tone] ? score.tone : "fair";
          return html`<div data-tone="${tone}">
            <dt>${this._label(score)}</dt>
            <dd>
              <simple-icon-lite
                icon="${icons[tone]}"
                aria-hidden="true"
              ></simple-icon-lite
              >${score.value}${score.grade ? ` (${score.grade})` : nothing}<span
                class="hax-ui-sr-only"
                >, ${this.t[tone]}</span
              >
            </dd>
          </div>`;
        })}
      </dl>
      <p class="small">
        ${this.t.checked}
        ${this._when(result.checkedAt)}${device ? html` · ${device}` : nothing}
      </p>`;
  }

  /** what a plugin adds to the card, between what it checks and its buttons */
  _renderPlugin(audit, address) {
    const provider = this._providers[audit.result];
    const state = provider ? provider.state : "";
    if (state === "off") {
      return html`<p class="small">${this.t.pluginOff}</p>`;
    }
    if (state === "needs-settings") {
      return html`<p class="small">${this.t.pluginKey}</p>`;
    }
    if (state !== "on") {
      return nothing;
    }
    const result = this._resultFor(audit, address);
    if (result && result.state === "checking") {
      return html`<p class="small busy">
        <simple-icon-lite
          icon="${HaxUiAdminIcons.refresh}"
          aria-hidden="true"
        ></simple-icon-lite
        >${this.t.checkingLong}
      </p>`;
    }
    if (this._scores(result).length) {
      return this._renderScores(result);
    }
    return result && result.reason !== "not-checked"
      ? html`<p class="hax-ui-message" data-tone="warning">
          ${this._why(result.reason)}
        </p>`
      : html`<p class="small">${this.t.notChecked}</p>`;
  }

  _renderPluginButton(audit, address) {
    const provider = this._providers[audit.result];
    const state = provider ? provider.state : "";
    const configure = state === "needs-settings";
    if (state === "off" || (configure && provider.settingsEditable)) {
      return html`<button
        type="button"
        class="hax-ui-btn ghost"
        @click="${() =>
          this._fire("haxcms-audit-plugin", {
            plugin: provider.plugin,
            configure,
          })}"
      >
        <simple-icon-lite
          icon="${configure ? HaxUiAdminIcons.key : HaxUiAdminIcons.components}"
          aria-hidden="true"
        ></simple-icon-lite
        >${configure ? this.t.pluginAddKey : this.t.pluginOn}<span
          class="hax-ui-sr-only"
          >: ${audit.name}</span
        >
      </button>`;
    }
    if (state !== "on") {
      return nothing;
    }
    const busy = (this._results[audit.result] || {}).state === "checking";
    return html`<button
      type="button"
      class="hax-ui-btn ghost"
      aria-disabled="${busy ? "true" : "false"}"
      @click="${() => this._check(audit, address)}"
    >
      <simple-icon-lite
        icon="${HaxUiAdminIcons.refresh}"
        aria-hidden="true"
      ></simple-icon-lite
      >${busy ? this.t.checking : this.t.checkNow}<span class="hax-ui-sr-only"
        >: ${audit.name}</span
      >
    </button>`;
  }

  _renderCard(audit, address) {
    const link = sanitizeURLValue(audit.link(address), "");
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
          : this._renderPlugin(audit, address)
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
        ${wholeHost ? nothing : this._renderPluginButton(audit, address)}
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
          @click="${() => this._fire("haxcms-audit-domain")}"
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
      </div>
      <p class="hax-ui-sr-only" role="status">${this._said}</p>`;
  }
}

globalThis.customElements.define(HAXCMSSiteAudits.tag, HAXCMSSiteAudits);
export { HAXCMSSiteAudits };
