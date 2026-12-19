/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 *
 * Site admin section registry: one ordered list of every section the
 * Site settings launcher shows. The launcher, the section rail, Features
 * gating (route -> platform capability) and the one admin dialog all read
 * it, so adding a section is one entry here. See haxtheweb/issues#3180.
 *
 * `shell: true` sections render inside haxcms-site-admin (the one admin
 * dialog). Structure's import step, Revisions and the full-screen theme
 * preview still open through their own openers in haxcms-site-editor-ui.
 */
import { HaxUiAdminIcons } from "@haxtheweb/d-d-d/lib/HaxUiAdminIcons.js";
import {
  HaxUiDialogTitlebar,
  HaxUiDialogConfirm,
} from "@haxtheweb/d-d-d/lib/HaxUiDialogFrame.js";

/**
 * @typedef {Object} SiteAdminSection
 * @property {string} route        key in ADMIN_ROUTE_QUERY_PATHS (?admin=)
 * @property {"primary"|"advanced"|"help"} group  rail and launcher group:
 *   primary first, then advanced, then help (About) on its own at the end
 * @property {string} labelKey     i18n key on haxcms-site-admin's `t`
 * @property {string} descriptionKey i18n key for the one-line help
 * @property {string} icon         simple-icon name
 * @property {?string} capability  platform feature key, null = always allowed
 * @property {boolean} shell       true = renders inside the one admin dialog
 * @property {string} [tag]        section element (shell sections)
 * @property {Function} [load]     lazy import of the section element
 * @property {"form"|"selection"|"none"} [footer] action bar mode:
 *   form = status, Discard and Save; selection = "N selected", Clear and
 *   the section's bulk actions; none = no bar
 * @property {boolean} [header] false when the section draws its own header
 * @property {boolean} [fill] true when the section scrolls inside itself
 *   and should fill the dialog body (Structure)
 * @property {SiteAdminChild[]} [children] parts of the section, listed
 *   under it in the rail and in its hover tooltip
 */

/**
 * A part of a section. `route` children are their own pages (Reports'
 * screens, SEO's Author); `anchor` children are headings inside the
 * section's page, which the dialog scrolls to (and opens, when the heading
 * is a collapsed group). Anchors resolve to `[data-anchor]`, then
 * `[data-group]`, then `#id`, then `#group-id` in the section's shadow root.
 * @typedef {Object} SiteAdminChild
 * @property {string} key          unique within the section
 * @property {string} labelKey     i18n key on haxcms-site-admin's `t`
 * @property {string} [descriptionKey] one-line help for a route child
 * @property {string} [icon]       shown in the narrow icon rail
 * @property {string} [route]      shell route this child opens
 * @property {?string} [capability] platform feature key gating a route
 *   child; omitted = the section's
 * @property {boolean} [hidden]     a step reached from another screen, not
 *   listed in the rail
 * @property {string} [anchor]     heading id inside the section
 * @property {string} [tag]        a route child with its own screen: the
 *   element to render instead of the section's (with `load`, `footer`,
 *   `fill`, `header` as on a section)
 */

/** @type {SiteAdminSection[]} */
export const SITE_ADMIN_SECTIONS = [
  {
    route: "reports",
    group: "primary",
    labelKey: "reports",
    descriptionKey: "reportsDescription",
    icon: HaxUiAdminIcons.reports,
    // "insights" is the compatibility platform feature key for Reports
    capability: "insights",
    shell: true,
    // Insights: nine screens computed in the browser; each is a route.
    // Learning activity (after Instructional) is drawn by its own element,
    // haxcms-learning-activity-report, inside the same section. Cadence
    // reads the same scan and plays the course as music (issues#3045).
    tag: "haxcms-site-reports",
    load: () => import("../insights/haxcms-site-reports.js"),
    footer: "none",
    children: [
      {
        key: "accessibility",
        labelKey: "reportsAccessibility",
        descriptionKey: "reportsAccessibilityDescription",
        icon: HaxUiAdminIcons.accessibility,
        route: "reports-accessibility",
      },
      {
        key: "content",
        labelKey: "reportsContent",
        descriptionKey: "reportsContentDescription",
        icon: HaxUiAdminIcons.text,
        route: "reports-content",
      },
      {
        key: "links",
        labelKey: "reportsLinks",
        descriptionKey: "reportsLinksDescription",
        icon: HaxUiAdminIcons.link,
        route: "reports-links",
      },
      {
        key: "media",
        labelKey: "reportsMedia",
        descriptionKey: "reportsMediaDescription",
        icon: HaxUiAdminIcons.image,
        route: "reports-media",
      },
      {
        key: "instructional",
        labelKey: "reportsInstructional",
        descriptionKey: "reportsInstructionalDescription",
        icon: HaxUiAdminIcons.instructional,
        route: "reports-instructional",
      },
      {
        key: "learning",
        labelKey: "reportsLearning",
        descriptionKey: "reportsLearningDescription",
        icon: HaxUiAdminIcons.check,
        route: "reports-learning",
      },
      {
        key: "cadence",
        labelKey: "reportsCadence",
        descriptionKey: "reportsCadenceDescription",
        icon: HaxUiAdminIcons.instructional,
        route: "reports-cadence",
      },
      {
        key: "freshness",
        labelKey: "reportsFreshness",
        descriptionKey: "reportsFreshnessDescription",
        icon: HaxUiAdminIcons.freshness,
        route: "reports-freshness",
      },
      {
        key: "metadata",
        labelKey: "reportsMetadata",
        descriptionKey: "reportsMetadataDescription",
        icon: HaxUiAdminIcons.metadata,
        route: "reports-metadata",
      },
      {
        key: "components",
        labelKey: "reportsComponents",
        descriptionKey: "reportsComponentsDescription",
        icon: HaxUiAdminIcons.components,
        route: "reports-components",
      },
    ],
  },
  {
    route: "content",
    group: "primary",
    labelKey: "content",
    descriptionKey: "contentDescription",
    icon: HaxUiAdminIcons.content,
    capability: null,
    shell: true,
    tag: "haxcms-content-admin-dialog",
    load: () => import("../haxcms-content-admin-dialog.js"),
    footer: "selection",
    children: [
      {
        key: "structure",
        labelKey: "structure",
        descriptionKey: "structureDescription",
        icon: HaxUiAdminIcons.structure,
        route: "structure",
        capability: "outlineDesigner",
        tag: "haxcms-outline-editor-dialog",
        load: () => import("../haxcms-outline-editor-dialog.js"),
        // outline-designer scrolls inside itself; like every panel it has a
        // page header, and its action bar holds the checked pages' Delete,
        // then Discard and Save (the same save and confirm as before)
        fill: true,
        footer: "form",
      },
      {
        key: "import",
        labelKey: "importPages",
        descriptionKey: "importPagesDescription",
        icon: HaxUiAdminIcons.upload,
        route: "structure-import",
        capability: "outlineDesigner",
        // a step of Structure, not a place to go: it only opens with the
        // pages an import found, so the rail does not list it
        hidden: true,
        tag: "haxcms-outline-import-dialog",
        load: () => import("../haxcms-outline-import-dialog.js"),
        footer: "form",
        fill: true,
      },
      {
        key: "history",
        labelKey: "pageHistory",
        descriptionKey: "pageHistoryDescription",
        icon: HaxUiAdminIcons.history,
        route: "revisions",
        // its own screen, not Content's: every saved version of one page
        tag: "haxcms-page-revisions-dialog",
        load: () => import("../haxcms-page-revisions-dialog.js"),
        footer: "none",
        fill: true,
      },
      {
        key: "trash",
        labelKey: "trash",
        descriptionKey: "trashDescription",
        icon: HaxUiAdminIcons.delete,
        route: "structure-trash",
        capability: "outlineDesigner",
        // deleted pages, kept outside the site for 30 days to restore
        // (haxtheweb/issues#3466)
        tag: "haxcms-trash-dialog",
        load: () => import("../haxcms-trash-dialog.js"),
        footer: "none",
        fill: true,
      },
    ],
  },
  {
    route: "files",
    group: "primary",
    labelKey: "files",
    descriptionKey: "filesDescription",
    icon: HaxUiAdminIcons.files,
    capability: "uploadMedia",
    shell: true,
    tag: "haxcms-files-admin-dialog",
    load: () => import("../haxcms-files-admin-dialog.js"),
    footer: "selection",
    // the shell's page header holds its add area (area 9); it scrolls its
    // table and inspector inside itself
    fill: true,
  },
  {
    route: "appearance",
    group: "primary",
    labelKey: "appearance",
    descriptionKey: "appearanceDescription",
    icon: HaxUiAdminIcons.appearance,
    capability: "themeManifest",
    shell: true,
    tag: "haxcms-appearance-admin-dialog",
    load: () => import("../haxcms-appearance-admin-dialog.js"),
    footer: "form",
    children: [
      {
        key: "theme",
        labelKey: "theme",
        icon: HaxUiAdminIcons.theme,
        anchor: "theme",
      },
      {
        key: "palette",
        labelKey: "palette",
        icon: HaxUiAdminIcons.palette,
        anchor: "palette",
      },
      {
        key: "branding",
        labelKey: "branding",
        icon: HaxUiAdminIcons.branding,
        anchor: "branding",
      },
      {
        key: "regions",
        labelKey: "regions",
        descriptionKey: "regionsDescription",
        icon: HaxUiAdminIcons.regions,
        route: "regions",
        // what each region shows, and where; edited where it shows
        // (haxtheweb/issues#3408), gated like the region editor
        capability: "outlineDesigner",
        tag: "haxcms-regions-admin",
        load: () => import("../haxcms-regions-admin.js"),
        footer: "none",
        fill: true,
      },
    ],
  },
  {
    route: "features",
    group: "advanced",
    labelKey: "features",
    descriptionKey: "featuresDescription",
    icon: HaxUiAdminIcons.features,
    capability: null,
    shell: true,
    tag: "haxcms-site-platform-ui",
    load: () => import("../ui/haxcms-site-platform-ui.js"),
    footer: "form",
    children: [
      {
        key: "cms",
        labelKey: "featuresCms",
        icon: HaxUiAdminIcons.cms,
        anchor: "cms",
      },
      {
        key: "hax",
        labelKey: "featuresEditor",
        icon: HaxUiAdminIcons.editor,
        anchor: "hax",
      },
      {
        key: "blocks",
        labelKey: "blocks",
        descriptionKey: "blocksDescription",
        icon: HaxUiAdminIcons.blocks,
        route: "blocks",
        capability: "siteManifest",
        tag: "haxcms-allowed-blocks-ui",
        load: () => import("../ui/haxcms-allowed-blocks-ui.js"),
        footer: "form",
      },
      {
        key: "toolbar",
        labelKey: "toolbar",
        descriptionKey: "editorDescription",
        icon: HaxUiAdminIcons.editor,
        route: "editor",
        capability: "siteManifest",
        tag: "haxcms-editor-settings-dialog-ui",
        load: () => import("../ui/haxcms-editor-settings-dialog-ui.js"),
        footer: "form",
      },
    ],
  },
  {
    // this site's plugins (haxtheweb/issues#3506): the system Extend screen
    // with the site's plugin routes; it draws its own Review and save
    route: "plugins",
    group: "advanced",
    labelKey: "plugins",
    descriptionKey: "pluginsDescription",
    icon: HaxUiAdminIcons.components,
    capability: null,
    shell: true,
    tag: "haxcms-site-plugins-ui",
    load: () => import("../ui/haxcms-site-plugins-ui.js"),
    footer: "none",
  },
  {
    route: "site",
    group: "advanced",
    labelKey: "details",
    descriptionKey: "detailsDescription",
    icon: HaxUiAdminIcons.details,
    capability: "siteManifest",
    shell: true,
    tag: "haxcms-site-details-dialog",
    load: () => import("../haxcms-site-details-dialog.js"),
    footer: "form",
    children: [
      {
        key: "seo",
        labelKey: "seo",
        descriptionKey: "seoDescription",
        icon: HaxUiAdminIcons.seo,
        route: "seo",
        capability: "seoManifest",
        tag: "haxcms-seo-admin-dialog",
        load: () => import("../haxcms-seo-admin-dialog.js"),
        footer: "form",
      },
      {
        key: "author",
        labelKey: "author",
        descriptionKey: "authorDescription",
        icon: HaxUiAdminIcons.author,
        route: "author",
        capability: "authorManifest",
        // SEO's page with its Author group open: reached from SEO, so the
        // rail does not list it on its own
        hidden: true,
        tag: "haxcms-seo-admin-dialog",
        load: () => import("../haxcms-seo-admin-dialog.js"),
        footer: "form",
      },
      {
        key: "advanced",
        labelKey: "advanced",
        icon: HaxUiAdminIcons.advanced,
        anchor: "advanced",
      },
    ],
  },
  {
    route: "views",
    group: "advanced",
    labelKey: "views",
    descriptionKey: "viewsDescription",
    icon: HaxUiAdminIcons.views,
    capability: null,
    shell: true,
    tag: "haxcms-views-admin-dialog",
    load: () => import("../haxcms-views-admin-dialog.js"),
    // works today; saving views waits on backend storage engines
    status: "beta",
    // Embed in page and Create as new page sit in the action bar as
    // Soon until then
    footer: "selection",
    children: [
      {
        key: "source",
        labelKey: "viewsSource",
        icon: HaxUiAdminIcons.content,
        anchor: "source",
      },
      {
        key: "show",
        labelKey: "viewsShow",
        icon: HaxUiAdminIcons.preview,
        anchor: "show",
      },
      {
        key: "filter",
        labelKey: "viewsFilter",
        icon: HaxUiAdminIcons.search,
        anchor: "filter",
      },
      {
        key: "sort",
        labelKey: "viewsSort",
        icon: HaxUiAdminIcons.importExport,
        anchor: "sort",
      },
    ],
  },
  {
    route: "transfer",
    group: "advanced",
    labelKey: "importExport",
    descriptionKey: "importExportDescription",
    icon: HaxUiAdminIcons.importExport,
    capability: null,
    shell: true,
    tag: "haxcms-site-import-export-dashboard",
    load: () => import("../haxcms-site-import-export-dashboard.js"),
    footer: "none",
    children: [
      {
        key: "import",
        labelKey: "import",
        icon: HaxUiAdminIcons.upload,
        anchor: "import",
      },
      {
        key: "export-page",
        labelKey: "exportPage",
        icon: HaxUiAdminIcons.download,
        anchor: "export-page",
      },
      {
        key: "export-site",
        labelKey: "exportSite",
        icon: HaxUiAdminIcons.download,
        anchor: "export-site",
      },
    ],
  },
  {
    route: "about",
    group: "help",
    labelKey: "about",
    descriptionKey: "aboutDescription",
    icon: HaxUiAdminIcons.about,
    capability: null,
    shell: true,
    tag: "haxcms-about-dialog-ui",
    load: () => import("../ui/haxcms-about-dialog-ui.js"),
    footer: "none",
    children: [
      {
        key: "community",
        labelKey: "aboutCommunity",
        icon: HaxUiAdminIcons.community,
        anchor: "community",
      },
      {
        key: "tutorials",
        labelKey: "aboutTutorials",
        icon: HaxUiAdminIcons.tutorials,
        anchor: "tutorials",
      },
      {
        key: "api",
        labelKey: "aboutApi",
        icon: HaxUiAdminIcons.api,
        anchor: "api",
      },
      {
        key: "shortcuts",
        labelKey: "aboutShortcuts",
        icon: HaxUiAdminIcons.shortcuts,
        anchor: "shortcuts",
      },
    ],
  },
];

/**
 * Shell routes that are not launcher entries: they render a parent
 * section (marked current in the rail) with their own title.
 */
export const SITE_ADMIN_CHILD_SECTIONS = Object.freeze(
  SITE_ADMIN_SECTIONS.reduce((map, section) => {
    (section.children || []).forEach((child) => {
      if (child.route && child.route !== section.route) {
        map[child.route] = {
          parent: section.route,
          key: child.key,
          labelKey: child.labelKey,
          descriptionKey: child.descriptionKey || section.descriptionKey,
          icon: child.icon || section.icon,
          view: child.tag
            ? {
                tag: child.tag,
                load: child.load,
                footer: child.footer,
                fill: child.fill,
                header: child.header,
              }
            : null,
        };
      }
    });
    return map;
  }, {}),
);

/**
 * Routes that open from a section but are not launcher entries, with the
 * capability that gates them.
 */
const CHILD_ROUTE_CAPABILITIES = {
  "theme-preview": "themeManifest",
};

/**
 * Route -> platform capability for every admin route. A route not listed
 * here has no capability gate (null).
 */
export const SITE_ADMIN_ROUTE_CAPABILITIES = Object.freeze(
  SITE_ADMIN_SECTIONS.reduce(
    (map, section) => {
      map[section.route] = section.capability;
      // a child route takes its section's gate unless it names its own
      // (Structure under Content keeps outlineDesigner, Author keeps
      // authorManifest)
      (section.children || []).forEach((child) => {
        if (
          child.route &&
          !Object.prototype.hasOwnProperty.call(map, child.route)
        ) {
          map[child.route] = Object.prototype.hasOwnProperty.call(
            child,
            "capability",
          )
            ? child.capability
            : section.capability;
        }
      });
      return map;
    },
    Object.assign({}, CHILD_ROUTE_CAPABILITIES),
  ),
);

/**
 * @param {string} route
 * @returns {?SiteAdminSection}
 */
export function getSiteAdminSection(route) {
  return SITE_ADMIN_SECTIONS.find((section) => section.route === route) || null;
}

/**
 * @param {string} route
 * @returns {?string} the platform capability gating this route, or null
 */
export function siteAdminRouteCapability(route) {
  if (
    typeof route === "string" &&
    Object.prototype.hasOwnProperty.call(SITE_ADMIN_ROUTE_CAPABILITIES, route)
  ) {
    return SITE_ADMIN_ROUTE_CAPABILITIES[route];
  }
  return null;
}

/**
 * True when the route renders inside the one admin dialog. The launcher
 * ("admin") always does.
 * @param {string} route
 */
export function isSiteAdminShellRoute(route) {
  if (route === "admin") {
    return true;
  }
  const resolved = resolveSiteAdminRoute(route);
  return !!(resolved && resolved.section.shell);
}

/**
 * The section a shell route renders, plus its own label and icon (child
 * routes such as "author" render their parent section).
 * @param {string} route
 * @returns {?{route: string, section: SiteAdminSection, labelKey: string,
 *   descriptionKey: string, icon: string}}
 */
export function resolveSiteAdminRoute(route) {
  const section = getSiteAdminSection(route);
  if (section) {
    return {
      route: route,
      section: section,
      labelKey: section.labelKey,
      descriptionKey: section.descriptionKey,
      icon: section.icon,
    };
  }
  const child = Object.prototype.hasOwnProperty.call(
    SITE_ADMIN_CHILD_SECTIONS,
    route,
  )
    ? SITE_ADMIN_CHILD_SECTIONS[route]
    : null;
  const parent = child ? getSiteAdminSection(child.parent) : null;
  if (!parent) {
    return null;
  }
  return {
    route: route,
    section: parent,
    childKey: child.key,
    labelKey: child.labelKey,
    descriptionKey: child.descriptionKey,
    icon: child.icon,
    view: child.view,
  };
}

/**
 * What a resolved route renders: its own screen for a route child that has
 * one (Page history), else its section's.
 * @param {?Object} resolved from resolveSiteAdminRoute
 * @returns {?{tag: string, load: Function, footer: string, fill: boolean,
 *   header: boolean, shell: boolean}}
 */
export function siteAdminRouteView(resolved) {
  if (!resolved) {
    return null;
  }
  const section = resolved.section;
  if (resolved.view) {
    return Object.assign({ shell: section.shell }, resolved.view);
  }
  return {
    tag: section.tag,
    load: section.load,
    footer: section.footer,
    fill: section.fill,
    header: section.header,
    shell: section.shell,
  };
}

/**
 * The admin titlebar on its own: the same look for dialogs that are not in
 * the shell yet (Structure, its import step, Revisions), so every admin
 * screen's breadcrumb sits at the same size and spacing. It is the HAX UI
 * dialog frame's titlebar (@haxtheweb/d-d-d/lib/HaxUiDialogFrame.js).
 */
export const SITE_ADMIN_TITLEBAR_STYLES = HaxUiDialogTitlebar;

/**
 * The admin dialog takes nearly the whole screen: the margin around it
 * grows from 0 on a phone to 32px on a wide screen (2vw less 8px, clamped),
 * so a phone gets the full screen with square corners and a desktop keeps a
 * thin frame of the page.
 */
const SITE_ADMIN_MODAL_GAP = "clamp(0px, 2vw - 8px, 32px)";
export const SITE_ADMIN_MODAL_SIZE = Object.freeze({
  "--simple-modal-width": `calc(100vw - 2 * ${SITE_ADMIN_MODAL_GAP})`,
  "--simple-modal-max-width": "1680px",
  "--simple-modal-min-width": "300px",
  "--simple-modal-height": `calc(100dvh - 2 * ${SITE_ADMIN_MODAL_GAP})`,
  "--simple-modal-max-height": "100dvh",
  "--simple-modal-min-height": "360px",
  "--simple-modal-container-padding": "0",
  "--simple-modal-border-radius": "clamp(0px, 1vw - 4px, 8px)",
});
export const SITE_ADMIN_MODAL_STYLES = Object.freeze({
  ...SITE_ADMIN_TITLEBAR_STYLES,
  ...SITE_ADMIN_MODAL_SIZE,
  "--simple-modal-z-index": "100000000",
  "--simple-modal-content-padding": "0",
  "--simple-modal-content-container-background":
    "light-dark(var(--ddd-theme-default-white), var(--ddd-theme-default-coalyGray))",
});

/**
 * The one admin dialog docked under the HAXcms top bar: added on top of
 * SITE_ADMIN_MODAL_STYLES, which stay as they are. The dialog fills the
 * space below the bar's bottom edge (--simple-modal-dock-top, set when it
 * opens) with the same gap on every side as the floating dialog, so a phone
 * still gets every pixel below the bar.
 */
export const SITE_ADMIN_MODAL_DOCKED_SIZE = Object.freeze({
  "--simple-modal-height": `calc(100dvh - var(--simple-modal-dock-top, 64px) - 2 * ${SITE_ADMIN_MODAL_GAP})`,
  "--simple-modal-max-height":
    "calc(100dvh - var(--simple-modal-dock-top, 64px))",
});

/**
 * Styles for the admin dialog docked below a bar whose bottom edge is at
 * `dockTop` px.
 */
export function siteAdminDockedModalStyles(dockTop) {
  const top = Number(dockTop);
  return Object.assign(
    {},
    SITE_ADMIN_MODAL_STYLES,
    SITE_ADMIN_MODAL_DOCKED_SIZE,
    {
      "--simple-modal-dock-top": `${top > 0 && Number.isFinite(top) ? Math.round(top) : 64}px`,
    },
  );
}

/**
 * A confirm (discard changes, delete this page) as the admin's leave
 * prompt draws it: the HAX UI dialog frame's confirm card. Open it with a
 * hax-confirm-dialog as the content.
 */
export const SITE_ADMIN_CONFIRM_STYLES = HaxUiDialogConfirm;
