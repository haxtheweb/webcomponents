/**
 * Copyright 2026 haxtheweb
 * @license Apache-2.0, see LICENSE for full text.
 */
import { css, html } from "lit";
import { autorun, toJS } from "mobx";
import { HAXCMSLitElementTheme } from "@haxtheweb/haxcms-elements/lib/core/HAXCMSLitElementTheme.js";
import { store } from "@haxtheweb/haxcms-elements/lib/core/haxcms-site-store.js";
import { DDDSuper } from "@haxtheweb/d-d-d/d-d-d.js";
import { HaxUiAdminTokens } from "@haxtheweb/d-d-d/lib/HaxUiAdminTokens.js";
import { HAXCMSThemeParts } from "@haxtheweb/haxcms-elements/lib/core/utils/HAXCMSThemeParts.js";
import "@haxtheweb/haxcms-elements/lib/ui-components/navigation/site-menu.js";
import "@haxtheweb/haxcms-elements/lib/ui-components/active-item/site-active-title.js";
import "@haxtheweb/haxcms-elements/lib/ui-components/layout/site-region.js";
import "@haxtheweb/simple-icon/lib/simple-icon-lite.js";
import { sanitizeURLValue } from "@haxtheweb/utils/lib/url.js";
import {
  siteLens,
  toggleGoggles,
} from "@haxtheweb/haxcms-elements/lib/core/ui/haxcms-goggles-site.js";

/** True when the page address asks for the embed view (?embed, but not ?embed=0). */
function readEmbed() {
  try {
    const q = new URLSearchParams(globalThis.location.search);
    return q.has("embed") && q.get("embed") !== "0";
  } catch {
    return false;
  }
}

/**
 * Move to a page the way the site menu does: the HAXcms router
 * (history.pushState plus popstate, no reload) when the site has one, else a
 * normal load.
 */
function go(url) {
  let router = null;
  try {
    router = globalThis.HAXCMS.requestAvailability().storePieces.siteRouter;
  } catch {
    router = null;
  }
  if (router) {
    globalThis.history.pushState({}, "", url);
    globalThis.dispatchEvent(new PopStateEvent("popstate"));
  } else {
    globalThis.location.assign(url);
  }
}

// The HAX network bar sits above the theme (the network-bar plugin writes it
// first in the body), outside this theme's styles. The theme sets the bar's
// gutter on the page itself so its edges line up with the content, and in
// the embed view, which draws no site chrome, takes the bar away.
const ECOSYSTEM_GUTTER =
  ":root{--hax-network-bar-gutter:var(--ddd-spacing-8);}" +
  "@media (max-width:900px){:root{--hax-network-bar-gutter:var(--ddd-spacing-4);}}" +
  "@media (max-width:400px){:root{--hax-network-bar-gutter:var(--ddd-spacing-3);}}";
const ECOSYSTEM_EMBED =
  "body>hax-network-bar[pinned]{display:none !important;}";
const ecosystemSheets = { gutter: null, embed: null };
/**
 * Add or take away this theme's page-level styles.
 * @param {boolean} on the theme is on the page
 * @param {boolean} embed the page is drawn in the embed view
 */
function adoptEcosystemPageSheet(on, embed) {
  const doc = globalThis.document;
  if (!doc || !("adoptedStyleSheets" in doc) || !globalThis.CSSStyleSheet) {
    return;
  }
  if (!ecosystemSheets.gutter) {
    ecosystemSheets.gutter = new globalThis.CSSStyleSheet();
    ecosystemSheets.gutter.replaceSync(ECOSYSTEM_GUTTER);
    ecosystemSheets.embed = new globalThis.CSSStyleSheet();
    ecosystemSheets.embed.replaceSync(ECOSYSTEM_EMBED);
  }
  const others = doc.adoptedStyleSheets.filter(
    (sheet) =>
      sheet !== ecosystemSheets.gutter && sheet !== ecosystemSheets.embed,
  );
  const mine = on
    ? embed
      ? [ecosystemSheets.gutter, ecosystemSheets.embed]
      : [ecosystemSheets.gutter]
    : [];
  doc.adoptedStyleSheets = [...others, ...mine];
}

/**
 * What the theme reads of the site's outline, as plain objects. The store's
 * pages are observable and a site can have thousands, so only these fields
 * are read, never a copy of everything in them (haxtheweb/issues#3550).
 * @param {Object|null} manifest the store's manifest
 * @returns {Array<Object>}
 */
function outlineOf(manifest) {
  const items = manifest && manifest.items ? manifest.items : [];
  return items
    .filter((item) => item)
    .map((item) => ({
      id: item.id,
      title: item.title,
      slug: item.slug,
      parent: item.parent,
      description: item.description,
      metadata: { ecosystem: toJS(item.metadata?.ecosystem) },
    }));
}

/**
 * `ecosystem-theme`
 * The hax.cloud theme: the HAX ecosystem as a website, and a plain sidebar
 * theme anywhere else. Its places are regions (haxtheweb/issues#3408), so
 * what is particular to a site is that site's region content, not the
 * theme's:
 *
 * - `header`: under the network bar, before the breadcrumb
 * - `contentTop`: above the page; hax.cloud puts its home-page greeting and
 *   the interactive `<ecosystem-web>` here
 * - `sidebarFirst`: beside the page, under the site's menu
 * - `contentBottom`: under the page
 * - `footerPrimary`, `footerSecondary`: the footer
 *
 * **The web is region content.** When a site places an `<ecosystem-web>` in
 * a region, the theme routes it: every page whose `metadata.ecosystem` names
 * a web, tile or tour opens the web there, selecting a tile, opening a
 * sub-web or picking a tour moves the site to that page (so the address
 * always links to what is shown), the selected tile's text is the web's
 * details panel, the site's menu opens from the web's own menu button, and
 * the breadcrumb follows the web (ecosystem-web-trail). A page outside the
 * webs (Tours, Recent) shows the whole web with its own content below; a page
 * that stands on its own (`metadata.ecosystemView` is `"page"`, like Growth
 * or an animation) hides the web and offers an Ecosystem web button back to
 * the home web. A site with no web placed (any site but hax.cloud) gets the
 * site's menu in a sidebar beside each page, a breadcrumb from its outline
 * and nothing to load.
 *
 * A site that turns on the network-bar plugin (haxtheweb/issues#3535) has
 * the HAX network bar above this theme; the theme lines the bar's gutter up
 * with its own. Merlin, in the network bar, can jump to every page of the
 * site as well as across the network, and its developer list (">") holds
 * "Developer mode: goggles", which puts on the goggles with the Connect lens
 * (lib/ecosystem-connect.js).
 *
 * **Embed**: a page address ending in `?embed` (or the `embed` attribute)
 * draws the page for an iframe on another site: no network bar, no
 * breadcrumb or footer, only the page's title, a link that opens it on the
 * site itself, the web (when the page is part of one) and the page content.
 * Moving around the web inside the frame keeps the embed view.
 *
 * @title Ecosystem
 * @element ecosystem-theme
 * @haxcms-theme-category Website, Course, Organization
 * @haxcms-theme-description A sidebar theme with regions, made for hax.cloud: place an interactive ecosystem web in a region and every page becomes a tile or tour in it.
 * @haxcms-theme-layout Sidebar
 * @haxcms-theme-priority 5
 */
class EcosystemTheme extends HAXCMSThemeParts(DDDSuper(HAXCMSLitElementTheme)) {
  static get tag() {
    return "ecosystem-theme";
  }
  constructor() {
    super();
    this.t = {
      skip: "Skip to content",
      whereYouAre: "Where you are",
      siteMenu: "Site menu",
      openOn: "Open on",
      ecosystemWeb: "Ecosystem web",
      merlinWebs: "hax.cloud: webs",
      merlinTours: "hax.cloud: tours",
      merlinPages: "hax.cloud",
      connect: "Connect",
      gogglesAbout:
        "Put on the goggles. On hax.cloud they add the Connect lens: say more about a tile and connect it, copied as a prompt for a pull request to PRAW",
    };
    this.embed = readEmbed();
    this._trail = null;
    this._items = [];
    this._active = null;
    this._onHash = () => this._arrive();
    this._title = "";
    this._domain = "";
    this._disposers = [];
    this._onWebChanged = this._onWebChanged.bind(this);
    this._onMerlin = this._onMerlin.bind(this);
    /** the <ecosystem-web> the site placed in a region, once drawn */
    this._web = null;
    this._hasWeb = false;
    this._expectsWeb = false;
    // the placed web and the network bar live in this theme's shadow root
    // (region content, the bar): their events reach the host, and only the
    // placed web steers the site (a web inside page content is a figure)
    this.addEventListener("ecosystem-web-changed", (e) => {
      if (this._fromWeb(e)) this._onWebChanged(e);
    });
    this.addEventListener("ecosystem-web-trail", (e) => {
      if (this._fromWeb(e)) this._onTrail(e);
    });
  }

  static get properties() {
    return {
      ...super.properties,
      /** draw the page for an iframe on another site: no site chrome (set by ?embed in the address) */
      embed: { type: Boolean, reflect: true },
      /** where the page sits, as the web on it reports (ecosystem-web-trail) */
      _trail: { type: Array, state: true },
      _items: { type: Array, state: true },
      _active: { type: Object, state: true },
      _title: { type: String, state: true },
      _domain: { type: String, state: true },
      /** a site placed an <ecosystem-web> in one of the regions */
      _hasWeb: { type: Boolean, state: true },
    };
  }

  connectedCallback() {
    super.connectedCallback();
    // Merlin's jump list hears from the network bar, which sits above the
    // theme (first in the body), so its event reaches the window, not us
    globalThis.addEventListener("hax-network-merlin", this._onMerlin);
    this._syncPageSheet();
    // hax.cloud's own lens: Merlin's developer list and ?goggles=connect
    // links put the goggles on with it; the lens loads the first time
    siteLens({
      id: "connect",
      text: this.t.connect,
      icon: "icons:create",
      about: this.t.gogglesAbout,
      load: () => import("./lib/ecosystem-connect.js").then((m) => m.lens),
    });
    this._disposers.push(
      autorun(() => {
        const m = store.manifest;
        const items = outlineOf(m);
        const title = (m && m.title) || "";
        const domain = String(m?.metadata?.site?.domain || "");
        Promise.resolve().then(() => {
          this._items = items;
          this._title = title;
          this._domain = domain.replace(/^https?:\/\//, "");
        });
      }),
      autorun(() => {
        const a = toJS(store.activeItem);
        Promise.resolve().then(() => {
          this._active = a || null;
        });
      }),
      // a page's content arrived: land on the part the address names
      autorun(() => {
        if (store.activeItemContent) this._arrive();
      }),
    );
    globalThis.addEventListener("hashchange", this._onHash);
  }

  /**
   * Before the first draw, on the server and in the browser: whether the
   * site places a web in a region (theme.variables.web in site.json). The
   * placed web is only found once its region is drawn, and until then the
   * page would lay out as a site without one and jump when it arrives
   * (haxtheweb/issues#3550). What the regions hold decides from then on.
   */
  willUpdate(changed) {
    if (super.willUpdate) super.willUpdate(changed);
    if (!this.hasUpdated && !this._web) {
      this._hasWeb = store.manifest?.metadata?.theme?.variables?.web === true;
      this._expectsWeb = this._hasWeb;
    }
  }

  /**
   * Land where the address's #fragment points: the element in the page with
   * that id (the part before any &, so #watch&person=x lands on #watch and
   * leaves the rest to what is there). Content arrives a little after the
   * route changes, so look a few times before giving up.
   */
  _arrive(tries = 12) {
    clearTimeout(this._arriveTimer);
    let id = "";
    try {
      id = decodeURIComponent(
        String(globalThis.location.hash || "")
          .slice(1)
          .split("&")[0],
      );
    } catch {
      id = "";
    }
    if (!/^[A-Za-z][\w-]{0,60}$/.test(id)) return;
    const el = this.querySelector("#" + id);
    if (el) {
      el.scrollIntoView({
        block: "start",
        behavior: globalThis.matchMedia("(prefers-reduced-motion: reduce)")
          .matches
          ? "auto"
          : "smooth",
      });
      return;
    }
    if (tries > 0)
      this._arriveTimer = setTimeout(() => this._arrive(tries - 1), 150);
  }

  firstUpdated(changed) {
    if (super.firstUpdated) super.firstUpdated(changed);
    // region content comes and goes as pages change: find the web each time
    this._regionWatch = new MutationObserver(() => this._syncWeb());
    this._regionWatch.observe(this.shadowRoot, {
      childList: true,
      subtree: true,
    });
    this._syncWeb();
  }

  updated(changed) {
    if (super.updated) super.updated(changed);
    if (changed.has("_active") || changed.has("embed")) this._syncWeb();
    if (changed.has("embed")) this._syncPageSheet();
  }

  /** The event came from the web the site placed in a region. */
  _fromWeb(e) {
    const from = e.composedPath ? e.composedPath()[0] : e.target;
    return !!this._web && from === this._web;
  }

  /**
   * Find the web a site placed in a region and route it to the page: its
   * web, tile and tour, the site's menu in its menu button, and hidden where
   * the page stands on its own (or, embedded, is not part of a web).
   */
  _syncWeb() {
    const root = this.shadowRoot;
    const web = root ? root.querySelector("site-region ecosystem-web") : null;
    if (web !== this._web) {
      this._web = web;
      this._hasWeb = !!web;
      if (!web) this._trail = null;
    }
    if (!web) return;
    const eco = this._eco();
    const at = eco || { web: "main", node: "", tour: "" };
    if (!web.id) web.id = "webview";
    web.siteNav = true;
    if (web.web !== at.web) web.web = at.web;
    if ((web.node || "") !== (at.node || "")) web.node = at.node || "";
    if ((web.tour || "") !== (at.tour || "")) web.tour = at.tour || "";
    if (!web.querySelector(':scope > [slot="menu"]')) {
      const doc = globalThis.document;
      const nav = doc.createElement("nav");
      nav.setAttribute("slot", "menu");
      nav.classList.add("sitemenu");
      nav.setAttribute("aria-label", this.t.siteMenu);
      nav.appendChild(doc.createElement("site-menu"));
      web.appendChild(nav);
    }
    const place = web.closest(".site-region-wrapper") || web;
    const hide = this._standalone() || (this.embed && !eco);
    if (place.hidden !== hide) place.hidden = hide;
  }

  /**
   * The web's place is held: the site places one, this page shows it, and it
   * has not said where it is yet (it does once its data is in and drawn).
   */
  _holdsWebRoom() {
    return (
      this._expectsWeb && !this._trail && !this._standalone() && !this.embed
    );
  }

  /** The placed web shows on this page. */
  _webShown() {
    return this._hasWeb && !this._standalone() && !(this.embed && !this._eco());
  }

  /** The page-level styles this theme sets (see adoptEcosystemPageSheet). */
  _syncPageSheet() {
    if (this.isConnected) adoptEcosystemPageSheet(true, !!this.embed);
  }

  disconnectedCallback() {
    globalThis.removeEventListener("hax-network-merlin", this._onMerlin);
    adoptEcosystemPageSheet(false, false);
    if (this._regionWatch) this._regionWatch.disconnect();
    globalThis.removeEventListener("hashchange", this._onHash);
    clearTimeout(this._arriveTimer);
    this._disposers.forEach((d) => d());
    this._disposers = [];
    super.disconnectedCallback();
  }

  HAXCMSGlobalStyleSheetContent() {
    return [
      ...super.HAXCMSGlobalStyleSheetContent(),
      css`
        body {
          margin: var(--ddd-spacing-0);
          padding: var(--ddd-spacing-0);
          background-color: light-dark(
            var(--ddd-theme-default-white),
            var(--ddd-theme-default-coalyGray)
          );
        }
      `,
    ];
  }

  // ---------- page data ----------
  /** The web, tile and tour this page shows, or null when it is not part of a web. */
  _eco() {
    const a = this._active;
    const e = a && a.metadata && a.metadata.ecosystem;
    return e && e.web ? e : null;
  }
  /** This page stands on its own: its content only, no web (metadata.ecosystemView "page"). */
  _standalone() {
    const a = this._active;
    return (
      !this._eco() && !!(a && a.metadata && a.metadata.ecosystemView === "page")
    );
  }
  _itemBySlug(slug) {
    return this._items.find((i) => i.slug === slug) || null;
  }
  _pageUrl() {
    const slug = this._active ? this._active.slug : "";
    return `${this._domain}/${slug}`;
  }

  // ---------- actions ----------
  /** Move to a page of this site, staying in the embed view when in it. */
  _go(slug) {
    const u = new URL(slug, globalThis.document.baseURI);
    if (this.embed) u.search = "?embed";
    go(u.href);
  }
  /** The web moved (a tile, sub-web or tour): follow it when it has a page. */
  _onWebChanged(e) {
    const d = e.detail || {};
    const slug = String(d.path || "").replace(/^\//, "");
    if (!slug || !this._active || slug === this._active.slug) return;
    if (!this._eco() && d.web === "main" && !d.node && !d.tour) return;
    const item = this._itemBySlug(slug);
    if (item) this._go(item.slug);
  }
  /**
   * Merlin opened from the network strip for the first time: every web, tour
   * and tile of the site becomes a place he can jump to.
   */
  _onMerlin(e) {
    const d = e.detail || {};
    const merlin = d.merlin;
    if (!merlin || typeof merlin.defineOption !== "function") return;
    const byId = new Map(this._items.map((i) => [i.id, i]));
    this._items.forEach((i) => {
      const eco = (i.metadata && i.metadata.ecosystem) || null;
      const parent = i.parent ? byId.get(i.parent) : null;
      let path = this.t.merlinPages;
      let icon = "hax:page-details";
      if (eco && eco.tour) {
        path = this.t.merlinTours;
        icon = "maps:directions-walk";
      } else if (eco && !eco.node) {
        path = this.t.merlinWebs;
        icon = "hax:site-map";
      } else if (eco && parent) {
        path = `${this.t.merlinPages}: ${parent.title}`;
        icon = "hax:blocks";
      }
      merlin.defineOption({
        title: i.title,
        description: i.description || "",
        icon,
        tags: ["hax.cloud"],
        path,
        context: "*",
        value: { target: this, method: "goTo", args: [i.slug] },
        eventName: "super-daemon-element-method",
      });
    });
  }
  /** Put the goggles on or take them off, with hax.cloud's Connect lens (as Merlin does). */
  goggles() {
    return toggleGoggles("connect");
  }

  /** Go to a page of this site by its slug. */
  goTo(slug) {
    const item = this._itemBySlug(slug);
    if (item) this._go(item.slug);
  }
  // ---------- styles ----------
  static get styles() {
    return [
      super.styles,
      ...HaxUiAdminTokens,
      css`
        :host {
          display: block;
          color-scheme: light dark;
          --eco-bg: light-dark(
            var(--ddd-theme-default-white),
            var(--ddd-theme-default-coalyGray)
          );
          --eco-fg: light-dark(
            var(--ddd-theme-default-coalyGray),
            var(--ddd-theme-default-white)
          );
          --eco-heading: light-dark(
            var(--ddd-theme-default-nittanyNavy),
            var(--ddd-theme-default-white)
          );
          --eco-eyebrow: light-dark(
            var(--ddd-theme-default-beaverBlue),
            var(--ddd-theme-default-pughBlue)
          );
          --eco-muted: light-dark(
            var(--ddd-theme-default-slateGray),
            var(--ddd-theme-default-limestoneLight)
          );
          --eco-line: light-dark(
            var(--ddd-theme-default-limestoneLight),
            var(--ddd-theme-default-slateGray)
          );
          --eco-band: light-dark(
            var(--ddd-theme-default-slateMaxLight),
            var(--ddd-theme-default-potentialMidnight)
          );
          --eco-panel: light-dark(
            var(--ddd-theme-default-limestoneMaxLight),
            var(--ddd-theme-default-potentialMidnight)
          );
          --eco-current: light-dark(
            var(--ddd-theme-default-skyMaxLight),
            var(--ddd-theme-default-beaverBlue)
          );
          --eco-link: light-dark(
            var(--ddd-theme-default-link),
            var(--ddd-theme-default-linkLight)
          );
          --eco-wrap: 1440px;
          --eco-gutter: var(--ddd-spacing-8);
          background-color: var(--eco-bg);
          color: var(--eco-fg);
          /* the web's height on a full page: the screen under the network
             bar and the breadcrumb */
          --eco-web-room: calc(100vh - 118px);
          font-family: var(--ddd-font-primary);
          min-height: 100vh;
        }
        :host([dark-mode]) {
          color-scheme: dark;
        }
        .visually-hidden {
          position: absolute;
          width: 1px;
          height: 1px;
          overflow: hidden;
          clip-path: inset(50%);
          white-space: nowrap;
        }
        a {
          color: var(--eco-link);
          font-weight: var(--ddd-font-weight-bold);
          text-decoration: none;
        }
        a:hover {
          text-decoration: underline;
        }
        a:focus-visible,
        button:focus-visible {
          outline: var(--ddd-focus-ring);
          outline-offset: var(--ddd-focus-offset);
        }
        .wrap {
          max-width: var(--eco-wrap);
          margin: 0 auto;
          box-sizing: border-box;
          padding-inline: var(--eco-gutter);
        }

        /* ---------- header ---------- */
        /* ---------- the view bar ---------- */
        .viewbar {
          color-scheme: dark;
          position: relative;
          z-index: 1;
          background-color: var(--ddd-theme-default-potentialMidnight);
          color: var(--ddd-theme-default-white);
          border-bottom: var(--ddd-spacing-1) solid
            var(--ddd-theme-default-keystoneYellow);
          font-family: var(--ddd-font-navigation);
        }
        .viewbar .wrap {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: var(--ddd-spacing-2) var(--ddd-spacing-4);
          min-height: 56px;
          padding-block: var(--ddd-spacing-2);
        }
        .vb-crumbs {
          display: flex;
          align-items: center;
          gap: var(--ddd-spacing-2);
          flex: 1 1 280px;
          min-width: 0;
        }

        [hidden] {
          display: none !important;
        }
        /* the breadcrumb, following the web, on its own row of the bar */
        .viewbar .vb-crumbs {
          order: 10;
          flex: 1 1 100%;
        }
        .trail {
          min-width: 0;
          text-align: start;
          font-size: var(--ddd-font-size-3xs);
          line-height: var(--ddd-lh-120);
        }
        .trail ol {
          flex: 1 1 auto;
          min-width: 0;
          justify-content: flex-start;
          display: flex;
          flex-direction: row;
          flex-wrap: wrap;
          align-items: center;
          gap: var(--ddd-spacing-1) var(--ddd-spacing-2);
          margin: 0;
          padding: 0;
          list-style: none;
        }
        .trail li {
          overflow-wrap: anywhere;
          display: inline-flex;
          align-items: center;
          gap: var(--ddd-spacing-2);
          min-width: 0;
        }
        .trail li + li::before {
          content: "/";
          color: var(--ddd-theme-default-limestoneLight);
        }
        .trail a {
          color: var(--ddd-theme-default-white);
          text-decoration: underline;
          text-underline-offset: 3px;
          padding-block: var(--ddd-spacing-1);
        }
        .trail a:hover,
        .trail a:focus-visible {
          color: var(--ddd-theme-default-keystoneYellow);
        }
        .trail [aria-current="page"] {
          font-weight: var(--ddd-font-weight-bold);
          color: var(--ddd-theme-default-white);
        }
        /* the site's menu, in the panel the web opens from its menu button */
        nav.sitemenu {
          font-size: var(--ddd-font-size-4xs);
          --site-menu-font-size: var(--ddd-font-size-4xs);
          --site-menu-container-background-color: transparent;
          --site-menu-background-color: transparent;
          --site-menu-color: var(--eco-fg);
          --site-menu-item-active-item-color: var(--eco-heading);
          --map-menu-item-a-color: var(--eco-fg);
          --map-menu-item-a-active-color: var(--eco-heading);
          --map-menu-item-a-active-background-color: var(--eco-current);
          --map-menu-item-border-radius: var(--ddd-radius-sm);
          --map-menu-container-background-color: transparent;
          --map-menu-header-button-padding: var(--ddd-spacing-2)
            var(--ddd-spacing-3) var(--ddd-spacing-2) var(--ddd-spacing-8);
        }
        @media (max-width: 1100px) {
          .vb-crumbs {
            order: 3;
            flex-basis: 100%;
          }
        }

        /* ---------- regions ---------- */
        /*
         * Region content is light DOM of each site-region, inside this
         * shadow root, so these rules reach it. A record in contentTop is a
         * band across the page (hax.cloud's home-page greeting), except the
         * web, which takes the page's width.
         */
        site-region {
          display: block;
        }
        site-region[name="contentTop"] > .site-region-wrapper {
          box-sizing: border-box;
          padding: var(--ddd-spacing-8)
            max(
              var(--eco-gutter),
              calc((100% - var(--eco-wrap)) / 2 + var(--eco-gutter))
            );
          background-color: var(--eco-band);
          border-bottom: var(--ddd-border-xs);
          border-color: var(--eco-line);
          display: grid;
          grid-template-columns: minmax(0, 1fr) auto;
          column-gap: var(--ddd-spacing-10);
          align-items: center;
        }
        site-region[name="contentTop"] > .site-region-wrapper > * {
          grid-column: 1;
        }
        /* a row of buttons sits beside the words on a wide screen */
        site-region[name="contentTop"]
          > .site-region-wrapper
          > :has(> simple-cta) {
          grid-column: 2;
          grid-row: 1 / span 6;
          display: flex;
          flex-wrap: wrap;
          gap: var(--ddd-spacing-2);
          margin: 0;
        }
        site-region[name="contentTop"]
          > .site-region-wrapper:has(ecosystem-web) {
          display: block;
          padding: 0;
          max-width: var(--eco-wrap);
          margin: 0 auto;
          background-color: transparent;
          border-bottom: none;
        }
        site-region[name="contentTop"] p[data-eyebrow],
        site-region[name="header"] p[data-eyebrow] {
          margin: 0 0 var(--ddd-spacing-2);
          font-family: var(--ddd-font-navigation);
          font-size: var(--ddd-font-size-4xs);
          font-weight: var(--ddd-font-weight-bold);
          letter-spacing: 0.12em;
          text-transform: uppercase;
          color: var(--eco-eyebrow);
        }
        site-region[name="contentTop"] h2 {
          margin: 0 0 var(--ddd-spacing-3);
          font-size: var(--ddd-font-size-l);
          line-height: 1.15;
          color: var(--eco-heading);
          text-wrap: balance;
        }
        site-region[name="contentTop"] .site-region-wrapper > p {
          margin: 0;
          max-width: 68ch;
          font-size: var(--ddd-font-size-xs);
          line-height: 1.5;
        }
        /* a page that stands on its own never shows the web, from the first
           paint on (_syncWeb hides it too, once its code runs) */
        site-region.noweb > .site-region-wrapper:has(ecosystem-web) {
          display: none;
        }
        /* the web's place on the page until its code arrives */
        site-region ecosystem-web:not(:defined) {
          display: block;
          min-height: var(--eco-web-room);
        }
        /* and until its data arrives: the region is drawn again and the web
           starts as one line of text, which pulled the page up and then
           pushed it back down */
        site-region.webroom {
          display: block;
          min-height: var(--eco-web-room);
        }
        site-region ecosystem-web {
          --ddd-theme-primary: var(--ddd-theme-default-nittanyNavy);
        }
        /* embedded, only the web is drawn above the page */
        :host([embed])
          site-region[name="contentTop"]
          > .site-region-wrapper:not(:has(ecosystem-web)) {
          display: none;
        }
        site-region[name="header"] > .site-region-wrapper {
          max-width: var(--eco-wrap);
          margin: 0 auto;
          box-sizing: border-box;
          padding-inline: var(--eco-gutter);
        }

        .btn {
          font-family: var(--ddd-font-primary);
          font-size: var(--ddd-font-size-4xs);
          font-weight: var(--ddd-font-weight-bold);
          color: var(--ddd-theme-default-white);
          background-color: var(--ddd-theme-default-nittanyNavy);
          border: var(--ddd-border-size-sm) solid
            light-dark(
              var(--ddd-theme-default-nittanyNavy),
              var(--ddd-theme-default-pughBlue)
            );
          border-radius: var(--ddd-radius-sm);
          padding: var(--ddd-spacing-2) var(--ddd-spacing-4);
          min-height: var(--ddd-target-comfortable, 44px);
          cursor: pointer;
        }
        a.btn:hover {
          text-decoration: none;
        }
        .viewbar a.vb-web {
          display: inline-flex;
          align-items: center;
          gap: var(--ddd-spacing-2);
          min-height: 44px;
          box-sizing: border-box;
          color: var(--ddd-theme-default-nittanyNavy);
          background-color: var(--ddd-theme-default-keystoneYellow);
          font-size: var(--ddd-font-size-3xs);
          text-decoration: none;
        }
        .viewbar a.vb-web:hover,
        .viewbar a.vb-web:focus-visible {
          background-color: var(--ddd-theme-default-white);
        }
        .viewbar a.vb-web simple-icon-lite {
          --simple-icon-width: 24px;
          --simple-icon-height: 24px;
          --simple-icon-color: currentColor;
        }

        /* ---------- embed view ---------- */
        :host([embed]) {
          min-height: 0;
        }
        .embedbar {
          background-color: var(--eco-band);
          border-bottom: var(--ddd-border-xs);
          border-color: var(--eco-line);
        }
        .embedbar .wrap {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: space-between;
          gap: var(--ddd-spacing-2) var(--ddd-spacing-6);
          padding-block: var(--ddd-spacing-2);
        }
        .embedbar h1 {
          margin: var(--ddd-spacing-0);
          font-family: var(--ddd-font-navigation);
          font-size: var(--ddd-font-size-xs);
          font-weight: var(--ddd-font-weight-bold);
          line-height: 1.2;
          color: var(--eco-heading);
          overflow-wrap: anywhere;
        }
        .embedbar a.btn {
          display: inline-flex;
          align-items: center;
          box-sizing: border-box;
          line-height: 1.2;
          text-decoration: none;
          color: var(--ddd-theme-default-white);
          background-color: var(--ddd-theme-default-nittanyNavy);
          border-color: light-dark(
            var(--ddd-theme-default-nittanyNavy),
            var(--ddd-theme-default-pughBlue)
          );
        }

        /* ---------- the page under the web ---------- */
        main {
          display: block;
          min-width: 0;
        }
        /* the regions and the page's content arrive one after the other:
           main reaches the bottom of the screen from the first paint, so
           the footer starts below the fold instead of being pushed there */
        :host(:not([embed])) main {
          min-height: var(--eco-web-room);
        }
        .layout {
          max-width: var(--eco-wrap);
          margin: 0 auto;
          box-sizing: border-box;
          display: grid;
          grid-template-columns: minmax(0, 1fr);
        }
        /* a sidebar column only when it holds the menu or region content */
        .layout:has(
          > .sidebar.withmenu,
          > .sidebar > site-region:not([empty])
        ) {
          grid-template-columns: minmax(200px, 280px) minmax(0, 1fr);
          gap: var(--ddd-spacing-8);
        }
        .sidebar {
          display: none;
          min-width: 0;
          padding-block: var(--ddd-spacing-12) var(--ddd-spacing-8);
          padding-inline-start: var(--eco-gutter);
        }
        .layout:has(> .sidebar.withmenu, > .sidebar > site-region:not([empty]))
          > .sidebar {
          display: block;
        }
        .sidebar nav.sitemenu {
          position: sticky;
          top: var(--ddd-spacing-4);
          margin-block-end: var(--ddd-spacing-6);
        }
        .content {
          min-width: 0;
          box-sizing: border-box;
          padding: var(--ddd-spacing-12) var(--eco-gutter) var(--ddd-spacing-8);
        }
        .eyebrow {
          margin: 0 0 var(--ddd-spacing-2);
          font-family: var(--ddd-font-navigation);
          font-size: var(--ddd-font-size-4xs);
          font-weight: var(--ddd-font-weight-bold);
          letter-spacing: 0.12em;
          text-transform: uppercase;
          color: var(--eco-eyebrow);
        }
        site-active-title {
          --site-active-title-color: var(--eco-heading);
          color: var(--eco-heading);
        }
        #slot {
          font-size: var(--ddd-font-size-xs);
          line-height: 1.5;
        }
        ::slotted(h2) {
          color: var(--eco-heading);
        }
        ::slotted(p[data-eyebrow]) {
          display: none;
        }
        :host([edit-mode]) ::slotted(p[data-eyebrow]) {
          display: block;
        }

        /* ---------- footer ---------- */
        footer {
          background-color: var(--ddd-theme-default-nittanyNavy);
          color: var(--ddd-theme-default-white);
          color-scheme: dark;
        }
        footer .wrap {
          display: flex;
          flex-wrap: wrap;
          gap: var(--ddd-spacing-3) var(--ddd-spacing-8);
          padding-block: var(--ddd-spacing-6);
          font-size: var(--ddd-font-size-4xs);
        }
        footer a {
          color: var(--ddd-theme-default-linkLight);
          font-weight: var(--ddd-font-weight-regular);
        }
        /* a footer record's lines and lists of links run in one row */
        footer site-region {
          flex: 1 1 100%;
        }
        footer .site-region-wrapper,
        footer .site-region-wrapper > ul {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: var(--ddd-spacing-3) var(--ddd-spacing-8);
          margin: 0;
          padding: 0;
          list-style: none;
        }
        footer .site-region-wrapper p {
          margin: 0;
        }

        /* ---------- narrow screens ---------- */
        @media (max-width: 900px) {
          :host {
            --eco-gutter: var(--ddd-spacing-4);
          }
          site-region[name="contentTop"] > .site-region-wrapper {
            grid-template-columns: minmax(0, 1fr);
            padding-block: var(--ddd-spacing-6);
          }
          site-region[name="contentTop"]
            > .site-region-wrapper
            > :has(> simple-cta) {
            grid-column: 1;
            grid-row: auto;
            margin-block-start: var(--ddd-spacing-4);
          }
          site-region[name="contentTop"] h2 {
            font-size: var(--ddd-font-size-m);
          }
          .layout:has(
            > .sidebar.withmenu,
            > .sidebar > site-region:not([empty])
          ) {
            grid-template-columns: minmax(0, 1fr);
            gap: 0;
          }
          .sidebar {
            padding: var(--ddd-spacing-6) var(--eco-gutter) 0;
          }
          .sidebar nav.sitemenu {
            position: static;
          }
        }
        /* the narrowest phones: everything in the bar stays on one row */
        @media (max-width: 400px) {
          :host {
            --eco-gutter: var(--ddd-spacing-3);
          }
        }
      `,
    ];
  }

  // ---------- render ----------
  render() {
    const eco = this._eco();
    const embed = this.embed;
    const shown = this._webShown();
    // with no web placed, the site's menu sits beside the page
    const menu = !this._hasWeb && !embed;
    return html`
      <a
        class="skip-link"
        href="${shown && !embed ? "#webview" : "#contentcontainer"}"
        @click="${this._skip}"
        >${this.t.skip}</a
      >
      ${embed ? this._renderEmbedBar() : this._renderTop()}
      <main>
        ${
          eco && shown && !embed && this._active
            ? html`<h1 class="visually-hidden">${this._active.title}</h1>`
            : ""
        }
        <site-region
          name="contentTop"
          class="${
            this._standalone() ? "noweb" : this._holdsWebRoom() ? "webroom" : ""
          }"
        ></site-region>
        <div class="layout">
          ${
            embed
              ? ""
              : html`<aside class="sidebar ${menu ? "withmenu" : ""}">
                  ${
                    menu
                      ? html`<nav
                          class="sitemenu"
                          aria-label="${this.t.siteMenu}"
                        >
                          <site-menu></site-menu>
                        </nav>`
                      : ""
                  }
                  <site-region name="sidebarFirst"></site-region>
                </aside>`
          }
          <div class="content" ?hidden="${!!eco && shown && !embed}">
            ${
              (eco && shown) || embed
                ? ""
                : html`${
                      this._eyebrow()
                        ? html`<p class="eyebrow">${this._eyebrow()}</p>`
                        : ""
                    }<site-active-title></site-active-title>`
            }
            <div id="contentcontainer">
              <div id="slot">
                <slot @slotchange="${() => this.requestUpdate()}"></slot>
              </div>
            </div>
            ${embed ? "" : html`<site-region name="contentBottom"></site-region>`}
          </div>
        </div>
      </main>
      ${embed ? "" : this._renderFooter()}
    `;
  }
  /**
   * The skip link's target is in this shadow root, where a #fragment can't
   * reach it: move focus there instead.
   */
  _skip(e) {
    const id = String(e.currentTarget.getAttribute("href") || "").slice(1);
    const target = this.shadowRoot.getElementById(id);
    if (!target) return;
    e.preventDefault();
    if (!target.hasAttribute("tabindex")) target.setAttribute("tabindex", "-1");
    target.focus();
  }
  /** The header region, then the breadcrumb. */
  _renderTop() {
    return html`
      <site-region name="header"></site-region>
      <div class="viewbar">
        <div class="wrap">${this._renderWebButton()}${this._renderTrail()}</div>
      </div>
    `;
  }
  /** On a page that stands on its own, the way back to the web: the home page. */
  _renderWebButton() {
    const home = this._items.find((i) => !i.parent);
    if (!home || !this._hasWeb || !this._standalone()) return "";
    return html`<a
      class="btn withicon vb-web"
      href="${sanitizeURLValue(home.slug, "")}"
      @click="${(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey) return;
        e.preventDefault();
        this._go(home.slug);
      }}"
      ><simple-icon-lite
        icon="hax:site-map"
        aria-hidden="true"
      ></simple-icon-lite
      >${this.t.ecosystemWeb}</a
    >`;
  }
  /** The web on the page says where it is (ecosystem-web-trail). */
  _onTrail(e) {
    const d = e.detail || {};
    this._trail = Array.isArray(d.trail) ? d.trail : null;
  }
  /**
   * The breadcrumb: the webs above the page, its web, then its tile or tour,
   * as the web on the page reports them, so the breadcrumb and the web never
   * disagree. A page outside the webs (Tours, Magic script) gets its
   * breadcrumb from the site's outline. It is all the bar holds: it starts at
   * the home web, so it is also the way home.
   */
  _renderTrail() {
    const t = this._trail;
    const slug = this._active ? this._active.slug : "";
    const last = t && t.length ? t[t.length - 1] : null;
    if (!this._eco() || !this._webShown()) {
      return this._crumbList(this._outlineTrail());
    }
    if (!last || String(last.path || "").replace(/^\//, "") !== slug) {
      // the web has not said where it is yet: where the outline has the page
      return this._crumbList(this._outlineTrail());
    }
    return this._crumbList(t);
  }
  /**
   * A page outside the webs (Tours, Magic script, Recent): home, the pages
   * above it in the site, then the page.
   */
  _outlineTrail() {
    const home = this._items.find((i) => !i.parent);
    const a = this._active;
    if (!a) return [];
    const up = [];
    const byId = new Map(this._items.map((i) => [i.id, i]));
    let p = a.parent ? byId.get(a.parent) : null;
    while (p) {
      up.unshift(p);
      p = p.parent ? byId.get(p.parent) : null;
    }
    // the same page can come from the outline and the active item as two
    // objects: one crumb per page id
    const chain = [home, ...up, a].filter(
      (i, n, all) => i && all.findIndex((o) => o && o.id === i.id) === n,
    );
    return chain.map((i) => ({ label: i.title, path: i.slug }));
  }
  _crumbList(t) {
    if (!t || !t.length) return "";
    return html`<nav class="vb-crumbs trail" aria-label="${this.t.whereYouAre}">
      <ol>
        ${t.map(
          (c, i) =>
            html`<li>
              ${
                i === t.length - 1
                  ? html`<span aria-current="page">${c.label}</span>`
                  : html`<a href="${String(c.path || "").replace(/^\//, "")}"
                      >${c.label}</a
                    >`
              }
            </li>`,
        )}
      </ol>
    </nav>`;
  }
  /** The embed view's only chrome: the page's title and a link that opens it on the site. */
  _renderEmbedBar() {
    const title = this._active ? this._active.title : this._title;
    return html`
      <div class="embedbar">
        <div class="wrap">
          <h1>${title}</h1>
          ${
            this._domain
              ? html`<a
                  class="btn"
                  href="https://${this._pageUrl()}"
                  target="_blank"
                  rel="noopener"
                  >${this.t.openOn} ${this._domain} ↗</a
                >`
              : ""
          }
        </div>
      </div>
    `;
  }
  _renderFooter() {
    return html`
      <footer>
        <div class="wrap">
          <site-region name="footerPrimary"></site-region>
          <site-region name="footerSecondary"></site-region>
        </div>
      </footer>
    `;
  }
  /** The page's group, from its eyebrow paragraph (shown above the title of a page outside the webs). */
  _eyebrow() {
    const kids = this.children ? [...this.children] : [];
    const p = kids.find(
      (k) => k.tagName === "P" && k.hasAttribute("data-eyebrow"),
    );
    return p ? p.textContent.trim() : "";
  }
}

globalThis.customElements.define(EcosystemTheme.tag, EcosystemTheme);
export { EcosystemTheme };
