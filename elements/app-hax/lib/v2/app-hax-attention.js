/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { html, css } from "lit";
import { ifDefined } from "lit/directives/if-defined.js";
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
  fetchNotifications,
  visibleNotifications,
  notificationCount,
  dismissNotification,
  restoreNotification,
  runNotificationAction,
  notificationText,
  NOTIFICATIONS_CHANGED_EVENT,
  NOTIFICATIONS_REFRESH_EVENT,
  WHATS_NEW_READ_EVENT,
} from "./app-hax-notifications.js";

/** the event a notification's toast fires when it closes */
const TOAST_CLOSED_EVENT = "app-hax-notification-toast-closed";
// how long a signed-in bell waits for the site list before asking anyway (ms)
const SITE_LIST_WAIT = 3000;
/** how far (share of the row's width) a swipe has to go to dismiss */
const SWIPE_DISMISS = 0.4;

/**
 * `app-hax-attention`
 * The workbench's notifications in the top bar (haxtheweb/issues#3172): a
 * bell with a DDD indicator in its corner and a menu of what the backend's
 * notifications endpoint lists: page check findings on your sites, the
 * release welcome, today's tip, and anything plugins add through its hook.
 * Same button, icon size and badge placement as the editor's page check
 * button (haxtheweb/issues#3437).
 *
 * - The badge is one count of everything that counts (tips don't), in the
 *   worst item's tone; with nothing to count it shows the clear state when
 *   your sites have page check results.
 * - Each item can be dismissed (a button, Delete on the row, or a swipe on
 *   touch): status items for a week, the release welcome for good, tips
 *   never. Dismissals are per person, in user-scaffold, and an item comes
 *   back when its fingerprint changes. The last one can be undone.
 * - An item the backend marks `toast` also pops a toast, once per session;
 *   closing that toast dismisses the item.
 */
export class AppHaxAttention extends I18NMixin(DDD) {
  static get tag() {
    return "app-hax-attention";
  }

  static get properties() {
    return {
      ...super.properties,
      sites: { type: Array, attribute: false },
      items: { type: Array, attribute: false },
      isOpen: { type: Boolean, attribute: false },
      _undo: { type: Object, attribute: false, state: true },
      _swipe: { type: Object, attribute: false, state: true },
    };
  }

  constructor() {
    super();
    this.sites = [];
    this.items = [];
    this.isOpen = false;
    this._undo = null;
    this._swipe = null;
    this.__dispose = [];
    this.__toasted = new Set();
    this.__toastItem = null;
    this.__loading = null;
    this.__waitForSites = null;
    this._onChanged = () => this.requestUpdate();
    this._onRefresh = () => this.refresh();
    this._onToastClosed = () => this._toastClosed();
    this._onWhatsNewRead = () => this._whatsNewRead();
    this.t = this.t || {};
    this.t = {
      ...this.t,
      needsAttention: "Needs your attention",
      needsAttentionLabel: "Needs your attention: {summary}",
      whatsNew: "What's new",
      oneNotification: "1 notification",
      notifications: "{count} notifications",
      allClear: "All your sites are clear",
      nothingYet: "Nothing needs your attention",
      nothingShownHidden: "Nothing needs your attention ({count} hidden)",
      onlyNews: "Nothing needs your attention. New in What's new: {count}",
      withNews: "{summary}. New in What's new: {count}",
      pageCheckFix: "Page check: {count} to fix",
      pageCheckReview: "Page check: {count} to review",
      stalePages: "{count} pages not saved in {days} days",
      stalePagesOne: "1 page not saved in {days} days",
      brokenLinks: "{count} outside links stopped working",
      brokenLinksOne: "1 outside link stopped working",
      releaseWelcome: "Welcome to HAX {version}",
      releaseWelcomeNoVersion: "Welcome to HAX",
      releaseWelcomeDescription: "See what's new in this release",
      setUpEmail: "Set up email",
      confirmYourEmail: "Confirm your email address",
      addYourEmail: "Add your email address",
      yourEmailDescription:
        "HAX can then send you a sign-in link if you forget your password.",
      tipOfTheDay: "Tip of the day",
      dismiss: "Dismiss {title}",
      snooze: "Hide {title} for a week",
      hiddenForAWeek: "Hidden for a week",
      dismissed: "Dismissed",
      undo: "Undo",
      open: "Open",
      jobSiteDownload: "Downloading a site",
      jobStepCollect: "Getting the site ready",
      jobStepZip: "Zipping the site",
      jobSiteDownloadReady: "{name} is ready",
      jobDownloadIt: "Download it",
      jobSiteDownloadFailed: "The site download stopped",
      jobProgress: "{title}: progress",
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
    // sites change (created, archived, page check saved) or someone signs
    // in: ask the backend again. Signing in is followed by the site list
    // loading, so wait for that list instead of asking twice on every
    // dashboard load; if it never arrives, ask anyway after a moment.
    this.__dispose.push(
      autorun(() => {
        const manifest = toJS(store.manifest);
        const loggedIn = toJS(store.isLoggedIn);
        Promise.resolve().then(() => {
          const listed = !!(manifest && Array.isArray(manifest.items));
          this.sites = listed ? manifest.items : [];
          this._cancelSiteWait();
          if (loggedIn === false) {
            return;
          }
          if (listed) {
            this.refresh();
          } else {
            this.__waitForSites = setTimeout(() => {
              this.__waitForSites = null;
              this.refresh();
            }, SITE_LIST_WAIT);
          }
        });
      }),
    );
    this.__dispose.push(() => this._cancelSiteWait());
    globalThis.addEventListener(NOTIFICATIONS_CHANGED_EVENT, this._onChanged);
    globalThis.addEventListener(NOTIFICATIONS_REFRESH_EVENT, this._onRefresh);
    globalThis.addEventListener(TOAST_CLOSED_EVENT, this._onToastClosed);
    globalThis.addEventListener(WHATS_NEW_READ_EVENT, this._onWhatsNewRead);
  }

  disconnectedCallback() {
    this.__dispose.forEach((d) => d());
    this.__dispose = [];
    globalThis.removeEventListener(
      NOTIFICATIONS_CHANGED_EVENT,
      this._onChanged,
    );
    globalThis.removeEventListener(
      NOTIFICATIONS_REFRESH_EVENT,
      this._onRefresh,
    );
    globalThis.removeEventListener(TOAST_CLOSED_EVENT, this._onToastClosed);
    globalThis.removeEventListener(WHATS_NEW_READ_EVENT, this._onWhatsNewRead);
    super.disconnectedCallback();
  }

  _cancelSiteWait() {
    if (this.__waitForSites) {
      clearTimeout(this.__waitForSites);
      this.__waitForSites = null;
    }
  }

  /** load the bell's items from the backend (one request at a time) */
  refresh() {
    if (!this.__loading) {
      this.__loading = fetchNotifications()
        .then((items) => {
          this.items = items;
        })
        .finally(() => {
          this.__loading = null;
        });
    }
    return this.__loading;
  }

  get _userName() {
    return store.user && store.user.name ? store.user.name : "";
  }

  get visible() {
    return visibleNotifications(this.items, this._userName);
  }

  /**
   * items hidden for a while (snoozed) for this person right now; a read
   * welcome or other item dismissed for good is done, not hidden
   */
  hiddenCount(visible = this.visible) {
    return (this.items || []).filter(
      (i) => i && i.dismiss === "snooze" && !visible.includes(i),
    ).length;
  }

  /**
   * "clear" when nothing counts and your sites have page check results.
   * Not while a site's item is only hidden: hiding it doesn't make the
   * site clear (haxtheweb/issues#3542 C7)
   */
  get overall() {
    const visible = this.visible;
    const siteHidden = (this.items || []).some(
      (i) => i && i.kind === "status" && !visible.includes(i),
    );
    if (siteHidden) {
      return "";
    }
    const known = (this.sites || []).some(
      (item) =>
        item &&
        item.metadata &&
        item.metadata.site &&
        item.metadata.site.status &&
        item.metadata.site.status.pageCheck,
    );
    return known ? "clear" : "";
  }

  summary(visible = this.visible) {
    const { count } = notificationCount(visible);
    if (count === 1) {
      return this.t.oneNotification;
    }
    if (count > 1) {
      return this.t.notifications.replace("{count}", () => String(count));
    }
    return this._emptySummary(visible);
  }

  /** what the panel says when nothing is listed for you to act on */
  _emptySummary(visible = this.visible) {
    const hidden = this.hiddenCount(visible);
    if (hidden > 0) {
      return this.t.nothingShownHidden.replace("{count}", () => String(hidden));
    }
    return this.overall ? this.t.allClear : this.t.nothingYet;
  }

  /**
   * The panel's heading describes the list under it: news and tips have
   * their own group, so a count of only What's New no longer heads an
   * empty list (haxtheweb/issues#3542 C7)
   */
  panelSummary(visible = this.visible, attention = []) {
    const { count } = notificationCount(attention);
    const news = notificationCount(
      visible.filter((i) => i.kind === "announcement"),
    ).count;
    if (count > 0) {
      const summary =
        count === 1
          ? this.t.oneNotification
          : this.t.notifications.replace("{count}", () => String(count));
      // the bell's badge is both together: name each part, so a badge of 3
      // never opens on "2 notifications"
      return news > 0
        ? this.t.withNews
            .replace("{summary}", () => summary)
            .replace("{count}", () => String(news))
        : summary;
    }
    if (attention.length > 0) {
      return "";
    }
    // the bell's badge counts news too: say what it is counting, so a
    // badge of 1 never sits beside "Nothing needs your attention"
    if (news > 0) {
      return this.t.onlyNews.replace("{count}", () => String(news));
    }
    return this._emptySummary(visible);
  }

  /**
   * What the bell says about itself, in its name and its tooltip: the same
   * thing its panel says. With something to act on that is the count; with
   * only news (or nothing) it is the panel's own sentence, so the bell never
   * says "Needs your attention: 1 notification" over a panel that says
   * nothing does (haxtheweb/issues#3593 W3).
   * @returns {{label: string, tip: string}}
   */
  bellText(visible = this.visible, attention = []) {
    const summary = this.summary(visible);
    if (notificationCount(attention).count > 0 || attention.length > 0) {
      return {
        label: this.t.needsAttentionLabel.replace("{summary}", () => summary),
        tip: summary,
      };
    }
    const said = this.panelSummary(visible, attention) || summary;
    return { label: said, tip: said };
  }

  /**
   * Titles that tell sites apart: two sites made from the same Kit share a
   * title, so their items add the site's folder name, as the site cards do
   * (haxtheweb/issues#3542 C7)
   */
  _titles(visible) {
    const counts = {};
    const titles = new Map();
    visible.forEach((item) => {
      const { title } = notificationText(item, this.t);
      titles.set(item, title);
      const key = title.trim().toLowerCase();
      counts[key] = (counts[key] || 0) + 1;
    });
    const sites = Array.isArray(this.sites) ? this.sites : [];
    visible.forEach((item) => {
      const title = titles.get(item);
      if (counts[title.trim().toLowerCase()] < 2) {
        return;
      }
      // page check items are "<source>/site.<site id>"; the folder name
      // comes from the site list, or else from the item's link
      const id = String(item.id || "");
      const at = id.lastIndexOf("/site.");
      const siteId = at === -1 ? "" : id.slice(at + 6);
      const site = siteId
        ? sites.find((s) => s && String(s.id) === siteId)
        : null;
      let name =
        site && site.metadata && site.metadata.site
          ? site.metadata.site.name || ""
          : "";
      if (!name && item.action && item.action.type === "link") {
        const parts = String(item.action.href || "")
          .split("/")
          .filter((p) => p);
        name = parts.length ? parts[parts.length - 1] : "";
      }
      if (name && name.toLowerCase() !== title.toLowerCase()) {
        titles.set(item, `${title} (${name})`);
      }
    });
    return titles;
  }

  /** What's New was read to the end: its welcome item is done */
  async _whatsNewRead() {
    if (!this.items || !this.items.length) {
      await this.refresh();
    }
    const welcome = this.visible.filter(
      (i) =>
        i &&
        i.kind === "announcement" &&
        i.action &&
        i.action.type === "program" &&
        i.action.program === "whatsNew",
    );
    welcome.forEach((item) =>
      dismissNotification(item, this._userName, this.items),
    );
    if (welcome.length) {
      this.requestUpdate();
    }
  }

  _focusBell() {
    const bell = this.shadowRoot
      ? this.shadowRoot.querySelector("#attentionbutton")
      : null;
    if (bell) {
      bell.focus();
    }
  }

  _toggle() {
    this.isOpen = !this.isOpen;
  }

  _openChanged(e) {
    if (e && e.detail && typeof e.detail.value === "boolean") {
      this.isOpen = e.detail.value;
      if (this.isOpen) {
        this.refresh();
      } else {
        this._undo = null;
      }
    }
  }

  _run(item) {
    this.isOpen = false;
    // the row is in the closing menu: a dialog it opens (What's New) gives
    // focus back to the bell, not the page body (haxtheweb/issues#3542 C8)
    this._focusBell();
    runNotificationAction(item);
  }

  _dismiss(item) {
    if (dismissNotification(item, this._userName, this.items)) {
      this._undo = item;
      if (this.__toastItem && this.__toastItem.id === item.id) {
        this.__toastItem = null;
        globalThis.dispatchEvent(new CustomEvent("haxcms-toast-hide"));
      }
      // keep focus in the menu, on the undo row
      this.updateComplete.then(() => {
        const undo = this.shadowRoot.querySelector(".undo button");
        if (undo) {
          undo.focus();
        }
      });
    }
  }

  _restore() {
    if (this._undo) {
      restoreNotification(this._undo, this._userName);
      this._undo = null;
    }
  }

  _rowKeydown(e, item) {
    if (
      (e.key === "Delete" || e.key === "Backspace") &&
      item.dismiss !== "never"
    ) {
      e.preventDefault();
      this._dismiss(item);
    }
  }

  // swipe a row sideways to dismiss it (touch and pen; a mouse uses the button)
  _swipeStart(e, item) {
    if (e.pointerType === "mouse" || item.dismiss === "never") {
      return;
    }
    const row = e.currentTarget;
    this._swipe = {
      id: item.id,
      x: e.clientX,
      y: e.clientY,
      dx: 0,
      width: row.getBoundingClientRect().width || 1,
      active: false,
    };
  }

  _swipeMove(e) {
    const s = this._swipe;
    if (!s) {
      return;
    }
    const dx = e.clientX - s.x;
    const dy = e.clientY - s.y;
    // a scroll, not a swipe
    if (!s.active && Math.abs(dy) > Math.abs(dx)) {
      this._swipe = null;
      return;
    }
    if (Math.abs(dx) > 8) {
      if (!s.active && e.currentTarget.setPointerCapture) {
        e.currentTarget.setPointerCapture(e.pointerId);
      }
      this._swipe = { ...s, dx, active: true };
    }
  }

  _swipeEnd(item) {
    const s = this._swipe;
    this._swipe = null;
    if (s && s.active && Math.abs(s.dx) > s.width * SWIPE_DISMISS) {
      this._dismiss(item);
    }
  }

  /** toast items the backend flags, once per session each */
  _toastNew(visible) {
    if (this.__toastItem) {
      return;
    }
    const next = visible.find((i) => i.toast && !this.__toasted.has(i.id));
    if (!next) {
      return;
    }
    this.__toasted.add(next.id);
    // the open panel shows it already, and a message would cover the panel
    // (haxtheweb/issues#3559 S107)
    if (this.isOpen) {
      return;
    }
    this.__toastItem = next;
    const { title } = notificationText(next, this.t);
    let slot = null;
    if (next.action) {
      slot = globalThis.document.createElement("button");
      slot.type = "button";
      slot.className = "hax-ui-btn primary";
      slot.textContent = this.t.open;
      slot.addEventListener("click", () => {
        runNotificationAction(next);
        // used it: it's done
        this._toastClosed();
        globalThis.dispatchEvent(new CustomEvent("haxcms-toast-hide"));
      });
    }
    store.toast(title, 0, {
      hat: next.severity === "error" ? "error" : undefined,
      eventCallback: TOAST_CLOSED_EVENT,
      ...(slot ? { slot } : {}),
    });
  }

  /** its toast closed: the item it showed is dismissed too */
  _toastClosed() {
    const item = this.__toastItem;
    this.__toastItem = null;
    if (item) {
      dismissNotification(item, this._userName, this.items);
    }
  }

  updated(changed) {
    if (super.updated) {
      super.updated(changed);
    }
    if (changed.has("items")) {
      this._toastNew(this.visible);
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
        app-hax-user-menu-button[data-severity="error"] {
          --simple-icon-color: var(--hax-ui-danger);
        }
        app-hax-user-menu-button[data-severity="warning"] {
          --simple-icon-color: var(--hax-ui-warning);
        }
        /* a row: the item, then its dismiss button; swiping moves both */
        .row {
          position: relative;
          display: flex !important;
          align-items: center;
          gap: 2px;
          touch-action: pan-y;
          transition:
            transform var(--hax-ui-duration) var(--hax-ui-easing),
            opacity var(--hax-ui-duration) var(--hax-ui-easing);
        }
        .row[data-swiping] {
          transition: none;
        }
        .row app-hax-user-menu-button {
          flex: 1;
          min-width: 0;
        }
        /* a running job's progress, along the bottom of its row; without a
           known total it is the browser's indeterminate bar */
        .job-progress {
          position: absolute;
          left: var(--ddd-spacing-3);
          right: var(--ddd-spacing-3);
          bottom: var(--ddd-spacing-1);
          width: auto;
          height: var(--ddd-spacing-1);
          accent-color: var(--hax-ui-accent, var(--ddd-theme-default-link));
          pointer-events: none;
        }
        .dismiss {
          flex: none;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: var(--hax-ui-row-height-roomy, 40px);
          height: var(--hax-ui-row-height-roomy, 40px);
          margin: 0;
          padding: 0;
          border: none;
          border-radius: var(--hax-ui-radius);
          background: transparent;
          color: var(--hax-ui-text-muted);
          cursor: pointer;
          --simple-icon-width: 16px;
          --simple-icon-height: 16px;
        }
        .dismiss:hover {
          background-color: var(--hax-ui-hover);
          color: var(--hax-ui-text);
        }
        .dismiss:focus-visible {
          outline: var(--hax-ui-focus-width) solid var(--hax-ui-focus);
          outline-offset: -2px;
        }
        .undo {
          box-sizing: border-box;
          display: flex !important;
          align-items: center;
          justify-content: space-between;
          gap: var(--hax-ui-gap-md, 8px);
          min-height: var(--hax-ui-row-height-roomy, 40px);
          padding: 0 var(--hax-ui-gap-md, 8px) 0 var(--hax-ui-gap-lg, 12px);
          font-size: var(--hax-ui-admin-font-size-xs);
          color: var(--hax-ui-text-muted);
        }
        .undo button {
          margin: 0;
          padding: 0 var(--hax-ui-gap-md, 8px);
          min-height: 32px;
          border: none;
          border-radius: var(--hax-ui-radius);
          background: transparent;
          color: var(--hax-ui-accent-strong);
          font: inherit;
          font-weight: var(--ddd-font-weight-bold, 700);
          cursor: pointer;
        }
        .undo button:hover {
          background-color: var(--hax-ui-hover);
        }
        .undo button:focus-visible {
          outline: var(--hax-ui-focus-width) solid var(--hax-ui-focus);
          outline-offset: -2px;
        }
        @media (prefers-reduced-motion: reduce) {
          .row {
            transition: none;
          }
        }
      `,
    ];
  }

  _row(item, slot, titles = null) {
    const text = notificationText(item, this.t);
    const description = text.description;
    const title = titles && titles.has(item) ? titles.get(item) : text.title;
    const swipe =
      this._swipe && this._swipe.id === item.id && this._swipe.active
        ? this._swipe
        : null;
    const style = swipe
      ? `transform: translateX(${swipe.dx}px); opacity: ${Math.max(
          0.3,
          1 - Math.abs(swipe.dx) / swipe.width,
        )};`
      : "";
    return html`<div
      slot="${slot}"
      class="row"
      data-id="${item.id}"
      ?data-swiping="${!!swipe}"
      style="${style}"
      @pointerdown="${(e) => this._swipeStart(e, item)}"
      @pointermove="${this._swipeMove}"
      @pointerup="${() => this._swipeEnd(item)}"
      @pointercancel="${() => {
        this._swipe = null;
      }}"
      @keydown="${(e) => this._rowKeydown(e, item)}"
    >
      <app-hax-user-menu-button
        data-severity="${item.severity}"
        data-kind="${item.kind}"
        icon="${item.icon || "social:notifications"}"
        label="${title}"
        description="${description}"
        @click="${() => this._run(item)}"
      ></app-hax-user-menu-button>
      ${
        item.kind === "job" && item.job && item.job.state === "working"
          ? html`<progress
              class="job-progress"
              max="1"
              value="${ifDefined(
                typeof item.job.progress === "number"
                  ? String(item.job.progress)
                  : undefined,
              )}"
              aria-label="${this.t.jobProgress.replace("{title}", () => title)}"
            ></progress>`
          : ""
      }
      ${
        item.dismiss !== "never"
          ? html`<button
              type="button"
              class="dismiss"
              aria-label="${(item.dismiss === "snooze"
                ? this.t.snooze
                : this.t.dismiss
              ).replace("{title}", () => title)}"
              title="${(item.dismiss === "snooze"
                ? this.t.snooze
                : this.t.dismiss
              ).replace("{title}", () => title)}"
              @click="${() => this._dismiss(item)}"
            >
              <simple-icon-lite
                icon="icons:close"
                aria-hidden="true"
              ></simple-icon-lite>
            </button>`
          : ""
      }
    </div>`;
  }

  render() {
    const visible = this.visible;
    const { count, severity } = notificationCount(visible);
    const status = count > 0 ? "" : this.overall;
    const tone = severity || "info";
    // what needs doing first, then news, then today's tip
    const attention = visible.filter(
      (i) => i.kind !== "announcement" && i.kind !== "tip",
    );
    const news = visible.filter((i) => i.kind === "announcement");
    const tips = visible.filter((i) => i.kind === "tip");
    const titles = this._titles(visible);
    const panelSummary = this.panelSummary(visible, attention);
    const bell = this.bellText(visible, attention);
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
        data-status="${status || tone}"
        ?data-has-count="${count > 0}"
        aria-haspopup="true"
        aria-expanded="${this.isOpen ? "true" : "false"}"
        aria-label="${bell.label}"
        @click="${this._toggle}"
      >
        <simple-icon-lite
          icon="social:notifications"
          aria-hidden="true"
        ></simple-icon-lite>
        ${
          count > 0
            ? html`<span class="attention-count"
                >${renderDDDIndicator({ state: "count", tone, count })}</span
              >`
            : status
              ? html`<span class="attention-status"
                  >${renderDDDIndicator({ state: status })}</span
                >`
              : ""
        }
      </button>
      <simple-tooltip
        for="attentionbutton"
        slot="menuButton"
        position="bottom"
        ?hidden="${this.isOpen}"
        >${bell.tip}</simple-tooltip
      >
      ${
        panelSummary
          ? html`<div
              slot="pre-menu"
              class="summary"
              data-status="${status || tone}"
            >
              ${panelSummary}
            </div>`
          : ""
      }
      ${
        this._undo
          ? html`<div slot="pre-menu" class="undo" role="status">
              <span
                >${
                  this._undo.dismiss === "snooze"
                    ? this.t.hiddenForAWeek
                    : this.t.dismissed
                }</span
              >
              <button type="button" @click="${this._restore}">
                ${this.t.undo}
              </button>
            </div>`
          : ""
      }
      ${attention.map((i) => this._row(i, "main-menu", titles))}
      ${
        news.length
          ? html`<div slot="post-menu" class="group">${this.t.whatsNew}</div>`
          : ""
      }
      ${news.map((i) => this._row(i, "post-menu", titles))}
      ${tips.map((i) => this._row(i, "post-menu", titles))}
    </app-hax-user-menu>`;
  }
}
globalThis.customElements.define(AppHaxAttention.tag, AppHaxAttention);
