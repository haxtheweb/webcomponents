/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { html, css } from "lit";
import { DDD } from "@haxtheweb/d-d-d/d-d-d.js";
import { I18NMixin } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";
import { HaxUiAdminTokens } from "@haxtheweb/d-d-d/lib/HaxUiAdminTokens.js";
import {
  DDDIndicatorStyles,
  renderDDDIndicator,
} from "@haxtheweb/d-d-d/lib/DDDIndicator.js";
import "@haxtheweb/simple-icon/lib/simple-icon-lite.js";
import "@haxtheweb/simple-icon/lib/simple-icons.js";
import "@haxtheweb/simple-tooltip/simple-tooltip.js";
import "@haxtheweb/haxcms-elements/lib/core/ui/app-hax-user-menu.js";
import "@haxtheweb/haxcms-elements/lib/core/ui/app-hax-user-menu-button.js";
import { autorun, toJS } from "mobx";
import { store } from "./AppHaxStore.js";
import {
  loadWhatsNew,
  unseenUpdates,
  seenWhatsNew,
  tipOfTheDay,
  WHATS_NEW_SEEN_EVENT,
} from "./app-hax-whats-new-data.js";

/** the latest updates listed in the menu; the dialog has them all */
const MENU_UPDATES = 4;

/**
 * `app-hax-attention`
 * The workbench's status in the top bar (haxtheweb/issues#3455): a bell
 * with a DDD indicator in its corner saying how your sites are doing, and a
 * menu of what needs your attention. Same button, icon size and badge
 * placement as the editor's page check button (haxtheweb/issues#3437).
 * Reads listSites metadata.site.status: { pageCheck: { state, fix, check },
 * publish: { changes } } (publish only where a backend reports it).
 * Below those, What's New (haxtheweb/issues#3172): the latest updates from
 * the feed built by elements/app-hax/whats-new, today's tip, and a way into
 * all of them. Updates you haven't opened count as new; with nothing wrong
 * on your sites, the bell shows that count.
 */
export class AppHaxAttention extends I18NMixin(DDD) {
  static get tag() {
    return "app-hax-attention";
  }

  static get properties() {
    return {
      ...super.properties,
      sites: { type: Array, attribute: false },
      messages: { type: Array, attribute: false },
      types: { type: Array, attribute: false },
      unseen: { type: Number, attribute: false },
      isOpen: { type: Boolean, attribute: false },
    };
  }

  constructor() {
    super();
    this.sites = [];
    this.isOpen = false;
    // What's New: the feed's entries and types (haxtheweb/issues#3172)
    this.messages = [];
    this.types = [];
    this.unseen = 0;
    this.__dispose = null;
    this._onSeen = () => this._countUnseen();
    this.t = this.t || {};
    this.t = {
      ...this.t,
      needsAttention: "Needs your attention",
      needsAttentionLabel: "Needs your attention: {summary}",
      pageCheck: "Page check",
      notPublished: "Not published yet",
      sitesToFix: "{count} sites to fix",
      siteToFix: "1 site to fix",
      sitesToReview: "{count} to review",
      sitesUnpublished: "{count} with unpublished changes",
      allClear: "All your sites are clear",
      nothingYet: "Nothing needs your attention",
      pageCheckFix: "Page check: {count} to fix",
      pageCheckReview: "Page check: {count} to review",
      unpublishedChange: "1 unpublished change",
      unpublishedChanges: "{count} unpublished changes",
      whatsNew: "What's new",
      newCount: "{count} new",
      newEntry: "New · {type}",
      tipOfTheDay: "Tip of the day",
      seeAllNew: "See everything new",
      seeAllNewDescription: "Step through each update with a picture",
    };
    this.registerLocalization({
      context: this,
      localesPath:
        new URL("../../locales/app-hax-attention.en.json", import.meta.url)
          .href + "/../",
    });
  }

  connectedCallback() {
    super.connectedCallback();
    this.__dispose = autorun(() => {
      const manifest = toJS(store.manifest);
      Promise.resolve().then(() => {
        this.sites = manifest && manifest.items ? manifest.items : [];
      });
    });
    globalThis.addEventListener(WHATS_NEW_SEEN_EVENT, this._onSeen);
    loadWhatsNew().then((feed) => {
      this.messages = feed.items;
      this.types = feed.types;
      this._countUnseen();
    });
  }

  disconnectedCallback() {
    if (this.__dispose) {
      this.__dispose();
    }
    globalThis.removeEventListener(WHATS_NEW_SEEN_EVENT, this._onSeen);
    super.disconnectedCallback();
  }

  get _userName() {
    return store.user && store.user.name ? store.user.name : "";
  }

  _countUnseen() {
    this.unseen = unseenUpdates(this.messages, this._userName).length;
  }

  _typeOf(entry) {
    return (this.types || []).find((t) => t.uuid === entry.type) || null;
  }

  /** open What's New at an entry (or its first) */
  _openWhatsNew(uuid = "") {
    this.isOpen = false;
    const app = store.appEl || globalThis.document.querySelector("app-hax");
    if (app && app.openWhatsNew) {
      app.openWhatsNew(uuid);
    }
  }

  static get styles() {
    return [
      super.styles,
      ...HaxUiAdminTokens,
      ...DDDIndicatorStyles,
      css`
        :host {
          display: inline-flex;
          align-items: center;
          /* the menu opens leftward from here, and the HAX mark sits to our
             right, so a 280px menu runs off a 320px screen */
          --app-hax-user-menu-width: min(280px, calc(100vw - 80px));
        }
        /* level with the bar's other items, like the editor's page check
           menu: its toggle centers the button in the 64px bar */
        app-hax-user-menu {
          height: var(--top-bar-height, 64px);
        }
        app-hax-user-menu::part(menuToggle) {
          display: flex;
          align-items: center;
        }
        /* the editor's page check button (haxtheweb/issues#3437):
           status by default; hover, focus and the open menu show the count */
        .attention-button {
          position: relative;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: var(--ddd-control-height-sm, 40px);
          height: var(--ddd-control-height-sm, 40px);
          margin: 0;
          padding: 0;
          border: none;
          border-radius: var(--hax-ui-radius-lg);
          background: transparent;
          color: var(--hax-ui-on-titlebar);
          cursor: pointer;
          transition: background-color var(--hax-ui-duration)
            var(--hax-ui-easing);
          --simple-icon-width: 24px;
          --simple-icon-height: 24px;
          --ddd-indicator-ring: var(--ddd-theme-default-coalyGray);
        }
        .attention-button:hover {
          background-color: var(--hax-ui-hover);
        }
        .attention-button[aria-expanded="true"] {
          background-color: color-mix(
            in srgb,
            var(--hax-ui-on-titlebar) 16%,
            transparent
          );
        }
        .attention-button:focus-visible {
          outline: var(--hax-ui-focus-width) solid var(--hax-ui-focus);
          outline-offset: 2px;
        }
        .attention-button .attention-count {
          display: none;
        }
        .attention-button:is(:hover, :focus-visible, [aria-expanded="true"])
          .attention-count {
          display: inline-block;
        }
        .attention-button[data-has-count]:is(
            :hover,
            :focus-visible,
            [aria-expanded="true"]
          )
          .attention-status {
          display: none;
        }
        simple-tooltip {
          --simple-tooltip-width: max-content;
          --simple-tooltip-max-width: none;
          font-family: var(--hax-ui-admin-font-family);
          white-space: nowrap;
          border-radius: var(--hax-ui-radius);
        }
        simple-tooltip[data-showing] {
          outline: 1px solid var(--hax-ui-line-strong);
        }
        .summary {
          padding: var(--hax-ui-gap-md, 8px) var(--hax-ui-gap-lg, 12px);
          font-size: var(--hax-ui-admin-font-size);
          color: var(--hax-ui-text);
          text-align: start;
        }
        .group {
          padding: var(--hax-ui-gap-md, 8px) var(--hax-ui-gap-lg, 12px) 0;
          font-size: var(--hax-ui-admin-font-size-xs);
          font-weight: var(--ddd-font-weight-bold, 700);
          color: var(--hax-ui-text-muted);
          text-align: start;
        }
        app-hax-user-menu-button[data-status="fix"] {
          --simple-icon-color: var(--hax-ui-danger);
        }
        app-hax-user-menu-button[data-status="check"] {
          --simple-icon-color: var(--hax-ui-warning);
        }
        app-hax-user-menu-button[data-new] {
          --simple-icon-color: var(--hax-ui-accent-strong);
        }
      `,
    ];
  }

  /** what needs attention, worst first */
  get findings() {
    const out = [];
    (this.sites || []).forEach((item) => {
      const site = item && item.metadata ? item.metadata.site : null;
      const s = site && site.status ? site.status : null;
      if (!s) {
        return;
      }
      const check = s.pageCheck || {};
      if (check.state === "fix" || check.state === "check") {
        const n = String(
          Number(check.state === "fix" ? check.fix : check.check) || 0,
        );
        out.push({
          status: check.state,
          item: item,
          icon: check.state === "fix" ? "icons:error" : "icons:warning",
          label: item.title,
          description: (check.state === "fix"
            ? this.t.pageCheckFix
            : this.t.pageCheckReview
          ).replace("{count}", () => n),
        });
      }
      const changes =
        s.publish && Number(s.publish.changes) > 0
          ? Number(s.publish.changes)
          : 0;
      if (changes > 0) {
        out.push({
          status: "info",
          item: item,
          icon: "icons:cloud-upload",
          label: item.title,
          description:
            changes === 1
              ? this.t.unpublishedChange
              : this.t.unpublishedChanges.replace("{count}", () =>
                  String(changes),
                ),
        });
      }
    });
    const rank = { fix: 0, check: 1, info: 2 };
    return out.sort((a, b) => rank[a.status] - rank[b.status]);
  }

  /** fix, check or clear; "" when no site has a status yet */
  get overall() {
    const f = this.findings;
    if (f.some((i) => i.status === "fix")) return "fix";
    if (f.some((i) => i.status === "check")) return "check";
    const known = (this.sites || []).some(
      (item) =>
        item &&
        item.metadata &&
        item.metadata.site &&
        item.metadata.site.status,
    );
    return known ? "clear" : "";
  }

  summary(findings) {
    const fix = findings.filter((f) => f.status === "fix").length;
    const check = findings.filter((f) => f.status === "check").length;
    const publish = findings.filter((f) => f.status === "info").length;
    const parts = [];
    if (fix) {
      parts.push(
        fix === 1
          ? this.t.siteToFix
          : this.t.sitesToFix.replace("{count}", () => String(fix)),
      );
    }
    if (check) {
      parts.push(this.t.sitesToReview.replace("{count}", () => String(check)));
    }
    if (publish) {
      parts.push(
        this.t.sitesUnpublished.replace("{count}", () => String(publish)),
      );
    }
    let text = parts.length
      ? parts.join(", ")
      : this.overall
        ? this.t.allClear
        : "";
    if (this.unseen > 0) {
      const news = `${this.t.whatsNew}: ${this.t.newCount.replace(
        "{count}",
        () => String(this.unseen),
      )}`;
      text = text ? `${text}. ${news}` : news;
    }
    return text || this.t.nothingYet;
  }

  _toggle() {
    this.isOpen = !this.isOpen;
  }

  _openChanged(e) {
    if (e && e.detail && typeof e.detail.value === "boolean") {
      this.isOpen = e.detail.value;
    }
  }

  _go(finding) {
    this.isOpen = false;
    if (finding && finding.item && finding.item.slug) {
      globalThis.location.href = finding.item.slug;
    }
  }

  render() {
    const findings = this.findings;
    const status = this.overall;
    const count = findings.length;
    const summary = this.summary(findings);
    const tone = status === "fix" ? "error" : "warning";
    const sites = findings.filter((f) => f.status !== "info");
    const publish = findings.filter((f) => f.status === "info");
    // a problem on a site outranks news; otherwise the bell counts what's new
    const showNew = this.unseen > 0 && status !== "fix" && status !== "check";
    const updates = (this.messages || []).filter((m) => m.kind === "update");
    const tip = tipOfTheDay(this.messages);
    const seen = seenWhatsNew(this._userName);
    return html`<app-hax-user-menu
      align="end"
      label="${this.t.needsAttention}"
      ?is-open="${this.isOpen}"
      @is-open-changed="${this._openChanged}"
    >
      <button
        slot="menuButton"
        type="button"
        id="attentionbutton"
        class="attention-button"
        data-status="${status}"
        ?data-has-count="${count > 0}"
        aria-haspopup="true"
        aria-expanded="${this.isOpen ? "true" : "false"}"
        aria-label="${this.t.needsAttentionLabel.replace(
          "{summary}",
          () => summary,
        )}"
        @click="${this._toggle}"
      >
        <simple-icon-lite
          icon="social:notifications"
          aria-hidden="true"
        ></simple-icon-lite>
        ${
          showNew
            ? html`<span class="attention-new"
                >${renderDDDIndicator({
                  state: "count",
                  tone: "info",
                  count: this.unseen,
                })}</span
              >`
            : status
              ? html`<span class="attention-status"
                  >${renderDDDIndicator({ state: status })}</span
                >`
              : ""
        }
        ${
          count > 0 && !showNew
            ? html`<span class="attention-count"
                >${renderDDDIndicator({ state: "count", tone, count })}</span
              >`
            : ""
        }
      </button>
      <simple-tooltip
        for="attentionbutton"
        slot="menuButton"
        position="bottom"
        ?hidden="${this.isOpen}"
        >${summary}</simple-tooltip
      >
      <div slot="pre-menu" class="summary" data-status="${status}">
        ${summary}
      </div>
      ${
        sites.length
          ? html`<div slot="main-menu" class="group">${this.t.pageCheck}</div>`
          : ""
      }
      ${sites.map(
        (f) =>
          html`<app-hax-user-menu-button
            slot="main-menu"
            data-status="${f.status}"
            icon="${f.icon}"
            label="${f.label}"
            description="${f.description}"
            @click="${() => this._go(f)}"
          ></app-hax-user-menu-button>`,
      )}
      ${
        publish.length
          ? html`<div slot="main-menu" class="group">
              ${this.t.notPublished}
            </div>`
          : ""
      }
      ${publish.map(
        (f) =>
          html`<app-hax-user-menu-button
            slot="main-menu"
            icon="${f.icon}"
            label="${f.label}"
            description="${f.description}"
            @click="${() => this._go(f)}"
          ></app-hax-user-menu-button>`,
      )}
      ${
        updates.length
          ? html`<div slot="post-menu" class="group">${this.t.whatsNew}</div>`
          : ""
      }
      ${updates.slice(0, MENU_UPDATES).map((m) => {
        const type = this._typeOf(m);
        const isNew = !seen.includes(m.uuid);
        return html`<app-hax-user-menu-button
          slot="post-menu"
          ?data-new="${isNew}"
          icon="${type ? type.icon : "icons:stars"}"
          label="${m.label}"
          description="${
            isNew
              ? this.t.newEntry.replace("{type}", () =>
                  type ? type.label : "",
                )
              : type
                ? type.label
                : ""
          }"
          @click="${() => this._openWhatsNew(m.uuid)}"
        ></app-hax-user-menu-button>`;
      })}
      ${
        tip
          ? html`<app-hax-user-menu-button
              slot="post-menu"
              icon="icons:lightbulb-outline"
              label="${this.t.tipOfTheDay}"
              description="${tip.label}"
              @click="${() => this._openWhatsNew(tip.uuid)}"
            ></app-hax-user-menu-button>`
          : ""
      }
      ${
        updates.length
          ? html`<app-hax-user-menu-button
              slot="post-menu"
              icon="social:notifications"
              label="${this.t.seeAllNew}"
              description="${this.t.seeAllNewDescription}"
              @click="${() => this._openWhatsNew()}"
            ></app-hax-user-menu-button>`
          : ""
      }
    </app-hax-user-menu>`;
  }
}
globalThis.customElements.define(AppHaxAttention.tag, AppHaxAttention);
