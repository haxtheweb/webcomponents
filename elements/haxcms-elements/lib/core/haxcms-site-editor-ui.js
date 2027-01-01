/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { html, css } from "lit";
import "./ui/app-hax-user-menu-toggle.js";
import { adminPrompt } from "./admin/haxcms-admin-confirm.js";
import { focusFirstBlock } from "./utils/EditorFocus.js";
import { store } from "./haxcms-site-store.js";
import { REGION_LABELS } from "./utils/site-regions.js";
import {
  createMemoryTemplateProvider,
  fetchDemoTemplates,
  createSiteTemplateProvider,
  siteTemplatesAvailable,
} from "./utils/site-template-provider.js";
import { HAXStore } from "@haxtheweb/hax-body/lib/hax-store.js";
import { autorun, toJS } from "mobx";
import { ResponsiveUtilityBehaviors } from "@haxtheweb/responsive-utility/lib/responsive-utility-behaviors.js";
import {
  readPreference,
  writePreference,
  clearPreference,
} from "@haxtheweb/utils/lib/user-preferences.js";
import {
  winEventsElement,
  validURL,
  sanitizeHTMLForImport,
  KeyboardShortcutManagerInstance,
} from "@haxtheweb/utils/utils.js";
import "@haxtheweb/simple-icon/simple-icon.js";
import "@haxtheweb/simple-icon/lib/simple-icons.js";
import "@haxtheweb/hax-iconset/lib/simple-hax-iconset.js";
import { HAXCMSThemeParts } from "./utils/HAXCMSThemeParts.js";
import { HAXCMSI18NMixin } from "./utils/HAXCMSI18NMixin.js";
import { loadElementGizmo } from "./utils/ElementGizmo.js";
import "./ui/app-hax-top-bar.js";
import "./ui/app-hax-user-menu.js";
import "./ui/app-hax-user-menu-button.js";
import "./ui/hax-future-traveler-mark.js";
import "./ui/hax-confirm-dialog.js";
import { DDD } from "@haxtheweb/d-d-d/d-d-d.js";
import { HaxUiAdminIcons } from "@haxtheweb/d-d-d/lib/HaxUiAdminIcons.js";
import {
  DDDIndicatorStyles,
  renderDDDIndicator,
} from "@haxtheweb/d-d-d/lib/DDDIndicator.js";
import { DDDMotionIconStyles } from "@haxtheweb/d-d-d/lib/DDDMotion.js";
import {
  HaxUiAdminTokens,
  HaxUiDarkChromeDeclarations,
  HAX_UI_DARK_CHROME,
} from "@haxtheweb/d-d-d/lib/HaxUiAdminTokens.js";
import { SuperDaemonInstance } from "@haxtheweb/super-daemon/super-daemon.js";
import "@haxtheweb/super-daemon/lib/super-daemon-search.js";
import { MicroFrontendRegistry } from "@haxtheweb/micro-frontend-registry/micro-frontend-registry.js";
import { enableServices } from "@haxtheweb/micro-frontend-registry/lib/microServices.js";
import { UserScaffoldInstance } from "@haxtheweb/user-scaffold/user-scaffold.js";
import { HAXCMSKeyboardShortcutsInstance } from "./utils/HAXCMSKeyboardShortcuts.js";
import {
  loadAuditRules,
  auditPage,
  findingNode,
  imageAltVerdict,
  decorativeAttribute,
  mediaTitleField,
} from "./utils/haxcms-page-audit.js";
import {
  KEYBOARD_SHORTCUTS_HIDDEN_MEDIA,
  labelWithShortcut,
} from "@haxtheweb/utils/lib/keyboardShortcuts.js";
import {
  PREVIEW_DEVICES,
  previewFrameName,
  previewFrameSrc,
  previewDevice,
  previewFrameSize,
  lockPreviewFrame,
  waitForPreviewStore,
  showContentInPreview,
} from "./utils/HAXCMSPreview.js";
import { styleMap } from "lit/directives/style-map.js";
import "@haxtheweb/simple-modal/simple-modal.js";
import "@haxtheweb/simple-toolbar/lib/simple-toolbar-button.js";
import "./haxcms-darkmode-toggle.js";
import { haxcmsApiMessage } from "./utils/HAXCMSApiMessages.js";
import { urlHostMatches } from "./utils/urlHost.js";
import { trimSlashes } from "@haxtheweb/utils/lib/safe-html.js";
import { settleOnce } from "@haxtheweb/utils/lib/events.js";
import {
  addressImportedPages,
  documentTitle,
  liftDocumentTitle,
} from "./utils/import-addresses.js";
import { keepFocus } from "@haxtheweb/utils/lib/focus-keeper.js";
import {
  gogglesContributeOption,
  gogglesShortcutOptions,
} from "@haxtheweb/hax-network-bar/lib/hax-goggles-contribute.js";
import {
  HAX_COMMUNITY_PRIORITY,
  HAX_COMMUNITY_CONTEXT,
} from "@haxtheweb/hax-body/lib/hax-community.js";
import {
  SITE_ADMIN_CONFIRM_STYLES,
  SITE_ADMIN_TITLEBAR_STYLES,
  SITE_ADMIN_MODAL_SIZE,
  siteAdminDockedModalStyles,
  resolveSiteAdminRoute,
  siteAdminRouteCapability,
} from "./admin/site-admin-sections.js";
import { sitePluginsApi } from "./utils/haxcms-site-plugins-api.js";
import {
  handleDockedMerlinRow,
  isDockedAdminOpen,
  closeDockedAdmin,
} from "./admin/docked-admin.js";
import {
  flushPageDraft,
  comparablePageHTML,
  discardPageDraft,
  clearAllPageDrafts,
} from "./utils/HAXCMSPageDrafts.js";
import { sanitizeURLValue } from "@haxtheweb/utils/lib/url.js";
import "@haxtheweb/simple-fields/lib/simple-fields-field.js";
import { HaxUiAdminSimpleFields } from "@haxtheweb/d-d-d/lib/HaxUiAdminControls.js";
import {
  availableVisionViews,
  visionFilterDefs,
  visionFilterValue,
} from "./utils/HAXCMSVisionView.js";

const ADMIN_ROUTE_QUERY_PATHS = {
  admin: "admin",
  about: "admin-about",
  appearance: "admin-appearance",
  "theme-preview": "admin-theme-preview",
  site: "admin-site",
  seo: "admin-seo",
  author: "admin-author",
  structure: "admin-structure",
  "structure-import": "admin-structure-import",
  "structure-trash": "admin-structure-trash",
  regions: "admin-regions",
  redirects: "admin-redirects",
  content: "admin-content",
  files: "admin-files",
  // opens the views plugin's screen; addresses saved for it keep working
  views: "admin-views",
  transfer: "admin-transfer",
  reports: "admin-reports",
  "reports-accessibility": "admin-reports-accessibility",
  "reports-content": "admin-reports-content",
  "reports-links": "admin-reports-links",
  "reports-media": "admin-reports-media",
  "reports-instructional": "admin-reports-instructional",
  "reports-learning": "admin-reports-learning",
  "reports-cadence": "admin-reports-cadence",
  "reports-freshness": "admin-reports-freshness",
  "reports-metadata": "admin-reports-metadata",
  "reports-components": "admin-reports-components",
  blocks: "admin-blocks",
  editor: "admin-editor",
  features: "admin-features",
  plugins: "admin-plugins",
  revisions: "admin-content-revisions",
};

const ADMIN_QUERY_PATH_TO_ROUTE = {};
Object.keys(ADMIN_ROUTE_QUERY_PATHS).forEach((routePath) => {
  ADMIN_QUERY_PATH_TO_ROUTE[ADMIN_ROUTE_QUERY_PATHS[routePath]] = routePath;
});

const ADMIN_ROUTE_PATHS = new Set(Object.keys(ADMIN_ROUTE_QUERY_PATHS));

// other names people use for a screen in ?admin= (outline-designer is the
// Structure screen; Trash and Page history live under it)
const ADMIN_ROUTE_ALIASES = {
  outline: "structure",
  trash: "structure-trash",
  history: "revisions",
};

// Ctrl+Shift chords. A chord means one thing: edit-mode chords (the tray
// panels) and view-mode chords (top bar menus) never share a key, so muscle
// memory from one mode does nothing surprising in the other
// (haxtheweb/issues#3435). Labels and bindings both read from here.
//   both: 1 User menu, 8 Preview
//   edit: 2 Source, 3 Structure, 4 Blocks, 5 Configure, S Save, / Cancel,
//         ' text / tray
//   view: E Edit, 6 Site outline actions, 7 Site Settings, 9 Add page,
//         0 Page actions
export const CMS_CHORDS = {
  userMenu: "1",
  preview: "8",
  viewSource: "2",
  pageStructure: "3",
  blocks: "4",
  configure: "5",
  outlineActions: "6",
  siteSettings: "7",
  addPage: "9",
  pageActions: "0",
};
const chord = (name) => "Ctrl⇧" + CMS_CHORDS[name];

// developer mode (the goggles) and the lens they remember
// (ui/haxcms-goggles.js), settings this browser keeps; the lens is
// forgotten with developer mode
const DEVELOPER_MODE_KEY = "goggles.developerMode";
const GOGGLES_LENS_KEY = "goggles.lens";

/**
 * `haxcms-site-editor-ui`
 * `haxcms editor element buttons that you see`
 *
 * @demo demo/index.html
 * @microcopy - the mental model for this element
 */

class HAXCMSSiteEditorUI extends HAXCMSThemeParts(
  HAXCMSI18NMixin(winEventsElement(ResponsiveUtilityBehaviors(DDD))),
) {
  static get styles() {
    return [
      super.styles,
      ...HaxUiAdminTokens,
      ...HaxUiAdminSimpleFields,
      ...DDDIndicatorStyles,
      DDDMotionIconStyles,
      css`
        :host *:not(:defined) {
          display: none;
        }
        :host {
          /* Merlin's field width; toasts line up with its start */
          --haxcms-editor-merlin-width: 360px;
          display: block;
          position: relative;
          height: 64px;
          left: 0;
          top: 0;
          right: 0;
          z-index: var(--ddd-z-modal, 10000);
          visibility: visible;
          /* the bar arrives after the page has drawn: open its room and
             bring it in instead of jerking the page down 64px at once */
          animation: haxcms-editor-ui-arrive var(--ddd-duration-normal, 0.3s)
            cubic-bezier(0.2, 0, 0, 1);
        }
        app-hax-top-bar {
          animation: haxcms-editor-ui-bar-arrive
            var(--ddd-duration-normal, 0.3s) cubic-bezier(0.2, 0, 0, 1);
        }
        @keyframes haxcms-editor-ui-arrive {
          from {
            height: 0;
          }
        }
        @keyframes haxcms-editor-ui-bar-arrive {
          from {
            opacity: 0;
            transform: translateY(-100%);
          }
        }
        @media (prefers-reduced-motion: reduce) {
          :host,
          app-hax-top-bar {
            animation: none;
          }
        }
        :host([edit-mode]),
        :host([region-editing]) {
          z-index: calc(var(--ddd-z-modal, 10000) - 1);
        }
        /* the admin dialog is docked below the bar: the bar (and its user
           and site menus) stays above the dialog, which hax-ui-styles pins
           at 100000001 once the editor loads. Merlin (super-daemon) shares
           this layer and comes later in the page, so it stays on top. */
        :host([admin-docked]) {
          z-index: calc(var(--ddd-z-toast, 100000000) + 2);
        }
        :host *[hidden] {
          display: none;
        }
        simple-tooltip:not(:defined) {
          display: none !important;
        }
        /* hidden only until the first render lands; no slide / fade in,
           the bar should just be there */
        :host([painting]) {
          visibility: hidden;
        }
        #editbutton {
          visibility: hidden;
          opacity: 0;
          /* the "start editing" pulse in the bar's own sky, not the page
             theme's primary, so it reads the same in light and dark */
          --ddd-animation-pulse-color: 204, 233, 255, 0.55;
        }

        :host([page-allowed]) #editbutton,
        :host([page-allowed]) #editdetails {
          visibility: visible;
          opacity: 1;
        }
        /* Ensure edit and save buttons are visible when in edit mode */
        :host([edit-mode]) #editbutton {
          visibility: visible;
          opacity: 1;
        }
        /* Edit (and Save in edit mode) is the one filled, primary action
           on the bar */
        #editbutton {
          --simple-toolbar-button-bg: var(--hax-ui-primary);
          --simple-toolbar-button-color: var(--hax-ui-on-primary);
          --simple-toolbar-button-hover-bg: var(--hax-ui-primary-hover);
          --simple-toolbar-button-hover-color: var(--hax-ui-on-primary);
          --simple-icon-color: var(--hax-ui-on-primary);
          background-color: var(--hax-ui-primary);
          color: var(--hax-ui-on-primary);
        }
        /* a locked page: Edit is off, and has to look it, not like the
           filled primary action (haxtheweb/issues#3542 D9). Outlined on
           the bar itself: the bar is always dark, so --hax-ui-surface (the
           HAX UI light surface) under the bar's dark muted text drew an
           empty white box with an invisible icon */
        #editbutton[disabled] {
          --simple-toolbar-button-bg: transparent;
          --simple-toolbar-button-color: var(--hax-ui-text-muted);
          --simple-toolbar-button-hover-bg: transparent;
          --simple-toolbar-button-hover-color: var(--hax-ui-text-muted);
          --simple-toolbar-button-disabled-color: var(--hax-ui-text-muted);
          --simple-toolbar-button-disabled-bg: transparent;
          --simple-toolbar-button-disabled-border-color: var(
            --hax-ui-line-strong
          );
          --simple-toolbar-button-disabled-opacity: 1;
          --simple-icon-color: var(--hax-ui-text-muted);
          --ddd-animation-pulse-color: 0, 0, 0, 0;
          background-color: transparent;
          color: var(--hax-ui-text-muted);
          box-shadow: none;
        }
        #editbutton[disabled]::part(button),
        #editbutton[disabled]::part(button):hover {
          cursor: not-allowed;
          background-color: transparent;
          color: var(--hax-ui-text-muted);
        }

        #merlin {
          color: var(--ddd-theme-default-wonderPurple);
        }

        /* Merlin's field draws its own HAX UI look and wand; this only
           places it, centered in the 64px bar */
        /* centered on the same line as the bar's 40px buttons; it sits
           16px after the hidden #merlin anchor, which is where the open
           popover draws its own field, so the two line up exactly */
        super-daemon-search.merlin {
          /* a darker well than the bar, so the field reads as a field */
          --hax-ui-background-color: #111;
          border: none;
          height: var(--ddd-control-height-sm, 40px);
          margin: 0 0 0 calc(var(--ddd-spacing-4, 16px) + 1px);
          --super-daemon-search-width: var(--haxcms-editor-merlin-width);
        }
        .toolbar-buttons.center-toolbar-buttons {
          gap: 0;
        }
        /* the way back out of Merlin when it fills a phone's bar */
        #merlinclose {
          display: none;
          margin-right: var(--hax-ui-gap-md, 8px);
        }

        :host([dark-mode]) #merlin {
          color: white; /* Ensure text is visible on blue background */
        }

        /* Save vs Cancel must read apart without color (greyscale screens,
           red/green color vision). skyBlue and discoveryCoral have the
           same luminance, so both turned the same grey. Save is now the
           filled, high-contrast primary and Cancel is an outlined, hatched
           danger button: fill weight says which is primary and the hatch
           (outline-designer's pending-delete pattern) says it throws work
           away. Checked by scripts/vision-pairs-check.mjs. */

        #cancelbutton {
          --haxcms-editor-cancel-color: var(--ddd-theme-default-original87Pink);
          --simple-toolbar-button-border-color: var(
            --haxcms-editor-cancel-color
          );
          color: var(--haxcms-editor-cancel-color);
          background-color: transparent;
          background-image: repeating-linear-gradient(
            -45deg,
            color-mix(
                in srgb,
                var(--haxcms-editor-cancel-color) 22%,
                transparent
              )
              0 4px,
            transparent 4px 8px
          );
        }
        :host([dark-mode]) #cancelbutton {
          --haxcms-editor-cancel-color: var(--ddd-theme-default-discoveryCoral);
        }

        #cancelbutton::part(button):hover,
        #cancelbutton::part(button):focus {
          border-color: var(--haxcms-editor-cancel-color);
        }

        :host([dark-mode]) #cancelbutton::part(button):hover,
        :host([dark-mode]) #cancelbutton::part(button):focus {
          --simple-toolbar-button-hover-bg: var(
            --simple-colors-default-theme-grey-3
          );
        }

        simple-toolbar-menu-item a {
          color: var(--simple-colors-default-theme-grey-12);
          text-decoration: none;
        }
        simple-toolbar-menu-item simple-toolbar-button {
          --simple-toolbar-button-min-width: 100%;
        }

        simple-toolbar-button.top-bar-button::part(button),
        haxcms-button-add::part(button) {
          --simple-toolbar-button-border-width: 1px;
        }

        simple-toolbar-button:not(#editbutton):not(.merlin):hover,
        simple-toolbar-button:not(#editbutton):not(.merlin):focus,
        simple-toolbar-button:not(#editbutton):not(.merlin):active,
        simple-toolbar-button:not(#editbutton):not(.merlin):focus-visible,
        simple-toolbar-menu:hover,
        simple-toolbar-menu:active,
        simple-toolbar-menu:focus,
        simple-toolbar-menu:focus-visible {
          color: var(--hax-ui-on-titlebar);
          --simple-toolbar-button-hover-bg: var(--hax-ui-hover);
          --simple-toolbar-button-hover-color: var(--hax-ui-on-titlebar);
          --simple-toolbar-button-hover-border-color: transparent;
        }

        #editbutton::part(button):hover,
        #editbutton::part(button):focus,
        #editbutton::part(button):active {
          border-color: transparent;
          background-color: var(--hax-ui-primary-hover);
          color: var(--hax-ui-on-primary);
        }
        haxcms-button-add::part(button):hover,
        haxcms-button-add::part(button):focus,
        haxcms-button-add::part(button):active {
          border-color: transparent;
          background-color: var(--hax-ui-hover);
          color: var(--hax-ui-on-titlebar);
        }

        simple-toolbar-button.top-bar-button::part(button):focus-visible,
        simple-toolbar-menu.top-bar-button::part(button):focus-visible,
        haxcms-button-add.top-bar-button::part(button):focus-visible,
        .mysiteslink:focus-visible {
          outline: var(--hax-ui-focus-width) solid var(--hax-ui-focus);
          outline-offset: 2px;
        }
        :host(:hover),
        :host(:active),
        :host(:focus) {
          opacity: 1;
        }
        /* the bar is HAX UI admin chrome: the titlebar surface in both
           schemes, so it reads the same as the admin dialog it opens.
           color-scheme dark makes every light-dark() token on it resolve
           to its dark half (light primary, yellow focus) */
        /* --haxcms-top-offset: room a page keeps above the bar for its own
           strip (demo.hax.cloud's hax-network-bar); everything that sits
           under the bar (toasts, Merlin's wand popover, the tray, the
           preview stage and menus, the theme panel) adds it too */
        app-hax-top-bar {
          z-index: 1000;
          top: var(--haxcms-top-offset, 0px);
          right: 0px;
          left: 0px;
          position: fixed;
          color-scheme: dark;
          /* Coaly gray in both schemes so the bar stands apart from light
             pages and from Potential midnight, the usual dark page ground */
          --bg-color: var(--ddd-theme-default-coalyGray);
          /* indicator badges on the bar cut out of their icons in its
             colour (DDDIndicator.js) */
          --ddd-indicator-ring: var(--ddd-theme-default-coalyGray);
          /* the bar and everything in it (menus, Merlin, the edit tools) is
             HAX UI dark whatever theme the page or the HAX UI uses, so
             nothing on it flips between light and dark */
          ${HaxUiDarkChromeDeclarations}
          /* your character's frame: the same dark well as Merlin's field */
          --app-hax-user-menu-toggle-background: #111;
          --app-hax-user-menu-toggle-background-hover: #222;
          --app-hax-user-menu-toggle-border-color: var(--hax-ui-line-strong);
          --accent-color: var(--hax-ui-on-titlebar);
          color: var(--hax-ui-on-titlebar);
          font-family: var(--hax-ui-admin-font-family);
        }
        /* the search sits in the middle while there is room. The groups on
           either side keep the width of what they hold, so their buttons
           never slide under the search: it moves over and narrows first */
        app-hax-top-bar::part(top-bar) {
          grid-template-columns:
            minmax(max-content, 1fr) minmax(0, auto)
            minmax(max-content, 1fr);
          overflow: visible;
          display: grid;
          border-bottom: 1px solid var(--hax-ui-line);
        }
        /* edit mode says so with a heavier accent rule under the bar */
        app-hax-top-bar[edit-mode]::part(top-bar) {
          border-bottom: var(--hax-ui-focus-width) solid
            var(--hax-ui-accent-strong);
        }
        .topbar-divider {
          display: inline-block;
          flex: none;
          align-self: center;
          width: 1px;
          height: var(--ddd-spacing-6, 24px);
          margin: 0 var(--hax-ui-gap, 4px);
          background-color: var(--hax-ui-line);
        }
        .topbar-divider[hidden] {
          display: none;
        }
        .topbar-left-group,
        .topbar-center-group,
        .topbar-right-group {
          align-items: center;
          display: flex;
          height: var(--top-bar-height, 64px);
        }
        .topbar-left-group {
          justify-content: flex-start;
          gap: var(--hax-ui-gap-md, 8px);
          padding-left: var(--hax-ui-gap-lg, 12px);
        }
        .topbar-right-group {
          gap: var(--hax-ui-gap-md, 8px);
          padding-right: var(--hax-ui-gap-lg, 12px);
        }
        /* the field keeps a gap from the page tools as it narrows */
        .topbar-center-group {
          justify-content: center;
          min-width: 0;
          padding: 0 var(--hax-ui-gap-md, 8px);
        }
        .center-toolbar-buttons,
        super-daemon-search.merlin {
          min-width: 0;
        }
        .topbar-right-group {
          justify-content: flex-end;
        }
        .home-btn {
          align-items: center;
          display: inline-flex;
          height: var(--top-bar-height, 64px);
        }
        /* the HAX mark: the Future Traveler, decorative only */
        .haxLogo {
          display: inline-grid;
          place-items: center;
          width: var(--ddd-control-height-sm, 40px);
          height: var(--ddd-control-height-sm, 40px);
          --simple-icon-height: var(--ddd-icon-xs, 32px);
          --simple-icon-width: var(--ddd-icon-xs, 32px);
          /* decorative, but clickable: he remixes his era (an easter egg) */
          pointer-events: auto;
        }
        /* a HAX UI menu row with a switch, like the dark mode row */
        .soundToggle {
          display: flex;
          align-items: center;
          gap: var(--hax-ui-gap-md, 8px);
          width: 100%;
          border: none;
          margin: 0;
          min-height: var(--hax-ui-row-height-roomy, 40px);
          padding: 0 var(--hax-ui-gap-md, 8px);
          border-radius: var(--hax-ui-radius);
          font-family: var(--hax-ui-admin-font-family);
          font-size: var(--hax-ui-admin-font-size);
          font-weight: var(--ddd-font-weight-medium, 500);
          text-align: left;
          color: var(--hax-ui-text);
          background: transparent;
          cursor: pointer;
          box-sizing: border-box;
          transition: background-color var(--hax-ui-duration)
            var(--hax-ui-easing);
        }
        .soundToggle:hover,
        .soundToggle:focus-visible {
          background-color: var(--hax-ui-hover);
        }
        .soundToggle:focus-visible {
          outline: var(--hax-ui-focus-width) solid var(--hax-ui-focus);
          outline-offset: -2px;
        }
        .soundToggle simple-icon-lite {
          flex-shrink: 0;
          display: flex;
          align-items: center;
          --simple-icon-width: var(--ddd-icon-3xs, 20px);
          --simple-icon-height: var(--ddd-icon-3xs, 20px);
        }
        .sound-label {
          flex: 1;
          text-align: left;
        }
        .hax-ui-switch {
          position: relative;
          flex: none;
          width: 36px;
          height: 20px;
          border-radius: var(--hax-ui-radius-pill);
          background-color: var(--hax-ui-line-strong);
          transition: background-color var(--hax-ui-duration)
            var(--hax-ui-easing);
        }
        .hax-ui-switch .knob {
          position: absolute;
          top: 2px;
          left: 2px;
          width: 16px;
          height: 16px;
          border-radius: 50%;
          background-color: var(--hax-ui-surface);
          transition: transform var(--hax-ui-duration) var(--hax-ui-easing);
        }
        .soundToggle[aria-pressed="true"] .hax-ui-switch {
          background-color: var(--hax-ui-primary);
        }
        .soundToggle[aria-pressed="true"] .hax-ui-switch .knob {
          transform: translateX(16px);
          background-color: var(--hax-ui-on-primary);
        }
        #site-menu {
          --app-hax-user-menu-width: 320px;
        }

        :host([edit-mode]) simple-toolbar simple-toolbar-button,
        :host([edit-mode]) simple-toolbar simple-toolbar-menu,
        :host([region-editing]) simple-toolbar simple-toolbar-button,
        :host([region-editing]) simple-toolbar simple-toolbar-menu {
          --simple-toolbar-border-color: black;
        }

        simple-toolbar simple-toolbar-button,
        simple-toolbar simple-toolbar-menu {
          --simple-toolbar-border-radius: var(--ddd-radius-md);
          border-radius: var(--ddd-radius-md);
          background-color: var(--simple-colors-default-theme-grey-1);
        }

        app-hax-search-bar {
          vertical-align: middle;
          display: inline-flex;
        }
        .toolbar-buttons {
          display: flex;
          align-items: stretch;
          justify-content: center;
          height: var(--top-bar-height);
          gap: 0;
        }
        .left-toolbar-buttons {
          justify-content: flex-start;
        }
        .center-toolbar-buttons {
          justify-content: center;
        }
        .right-toolbar-buttons {
          justify-content: flex-end;
        }
        .merlin-anchor-button {
          opacity: 0;
          pointer-events: none;
          height: 1px !important;
          width: 1px !important;
          margin: 0 !important;
        }
        /* the hidden popover anchor takes no room in the bar: the bar's
           button min-width otherwise held it open at 40px, invisible,
           squeezing the search field (and on a phone, the page tools). It
           tucks back over the field's 16px lead-in, so the field still
           starts exactly 16px after the anchor's end and the popover opens
           right over it. Opened across a phone's bar (merlin-phone-open,
           below) the anchor is laid out its own way. */
        :host(:not([merlin-phone-open])) .merlin-anchor-button {
          min-width: 0 !important;
          width: 0 !important;
          margin-left: calc(-1 * (var(--ddd-spacing-4, 16px) + 1px)) !important;
        }
        /* one button shape: 40px squares, no border at rest, the HAX UI
           hover wash; the name and shortcut live in the tooltip */
        .toolbar-buttons {
          gap: var(--hax-ui-gap-md, 8px);
          align-items: center;
        }
        .toolbar-buttons simple-toolbar-button,
        .toolbar-buttons simple-toolbar-menu,
        .toolbar-buttons haxcms-button-add {
          width: var(--ddd-control-height-sm, 40px);
          height: var(--ddd-control-height-sm, 40px);
          min-width: var(--ddd-control-height-sm, 40px);
          margin: 0;
          color: var(--hax-ui-on-titlebar);
          --simple-icon-color: currentColor;
          --simple-icon-width: var(--ddd-icon-3xs, 20px);
          --simple-icon-height: var(--ddd-icon-3xs, 20px);
          --simple-toolbar-button-color: var(--hax-ui-on-titlebar);
          --simple-toolbar-button-bg: transparent;
          --simple-toolbar-button-hover-bg: var(--hax-ui-hover);
          --simple-toolbar-button-hover-border-color: transparent;
          --simple-toolbar-border-color: transparent;
          --simple-toolbar-button-border-color: transparent;
          --simple-toolbar-button-disabled-opacity: 0.38;
          --simple-toolbar-button-disabled-border-color: transparent;
          --simple-toolbar-button-padding: 0;
          --simple-toolbar-border-radius: var(--hax-ui-radius-lg);
          --simple-toolbar-button-border-radius: var(--hax-ui-radius-lg);
          border-radius: var(--hax-ui-radius-lg);
        }
        /* Visually indicate which HAX content tab is active (config / blocks / map / source) */
        .toolbar-buttons simple-toolbar-button[active]::part(button),
        .toolbar-buttons simple-toolbar-button[active]:hover::part(button),
        .toolbar-buttons simple-toolbar-button[active]:focus::part(button),
        .toolbar-buttons
          simple-toolbar-button[active]:focus-visible::part(button),
        .toolbar-buttons simple-toolbar-button[active]:active::part(button) {
          background-color: var(--hax-ui-selected) !important;
          border-color: var(--hax-ui-accent-strong) !important;
        }
        .toolbar-buttons simple-toolbar-menu {
          --a11y-menu-button-bg-color: light-dark(
            var(--ddd-theme-default-white),
            var(--ddd-theme-default-coalyGray)
          );
          --a11y-menu-button-list-bg-color: light-dark(
            var(--ddd-theme-default-white),
            var(--ddd-theme-default-coalyGray)
          );
          --a11y-menu-button-color: light-dark(
            var(--ddd-theme-default-coalyGray),
            var(--ddd-theme-default-white)
          );
        }
        simple-toolbar {
          align-items: stretch;
          justify-content: center;
          height: var(--top-bar-height);
          --simple-toolbar-button-disabled-border-color: transparent;
          --simple-toolbar-button-disabled-opacity: 0.3;
          --simple-toolbar-button-padding: 3px 6px;
        }

        simple-toolbar::part(buttons) {
          flex: 0 1 auto;
        }
        .ops-panel {
          display: flex;
          flex-direction: column;
          padding: 0;
          width: 100%;
        }

        .menu-toggle-wrapper {
          display: inline-flex;
          align-items: center;
          cursor: pointer;
          min-height: var(--top-bar-height, 64px);
        }

        .mysiteslink {
          display: block;
          text-decoration: none;
        }

        simple-toolbar-menu,
        simple-toolbar-button,
        haxcms-button-add {
          margin: 0;
        }
        /* the house and its quick links ride in the same menu element as
           the user menu */
        .site-menu {
          height: var(--top-bar-height, 64px);
        }
        /* the open quick links replace the house's tooltip */
        #manifestbtn[aria-expanded="true"]::part(tooltip) {
          display: none;
        }
        .site-menu::part(menuToggle),
        #user-menu::part(menuToggle),
        #previewmenu::part(menuToggle),
        #auditmenu::part(menuToggle) {
          display: flex;
          align-items: center;
        }
        /* the device menu's toggle sits on the bar's line like the house:
           its button centered in the 64px bar, level with Preview */
        #previewmenu,
        #auditmenu {
          height: var(--top-bar-height, 64px);
        }
        .site-menu[hidden] {
          display: none;
        }
        simple-toolbar-menu-item.menu-item-delete simple-toolbar-button {
          border-top: var(--ddd-border-size-sm) solid;
          border-color: light-dark(black, white);
          margin-top: var(--ddd-spacing-1);
          padding-top: var(--ddd-spacing-2);
        }
        simple-toolbar-menu-item.menu-item-delete simple-toolbar-button:hover {
          color: var(--ddd-theme-default-error);
          background-color: var(--ddd-theme-default-errorLight);
        }

        /* Preview (haxtheweb/issues#2951): the bar collapses to its right
           end, a flag in the top right corner holding the device button,
           Preview and the HAX mark. The page underneath lays out as it does
           for a visitor: no 64px spacer, no edit affordances. */
        .preview-toolbar-buttons {
          position: relative;
          gap: var(--hax-ui-gap-md, 8px);
          align-items: center;
        }
        :host([preview-mode]) {
          height: 0;
        }
        :host([preview-mode]) app-hax-top-bar {
          pointer-events: none;
        }
        :host([preview-mode]) app-hax-top-bar::part(top-bar) {
          background-color: transparent;
          border-bottom-color: transparent;
        }
        /* display, not visibility: the Edit button sets its own
           visibility, which would show through a hidden parent */
        :host([preview-mode]) .topbar-left-group,
        :host([preview-mode]) .topbar-center-group,
        :host([preview-mode]) .right-toolbar-buttons {
          display: none;
        }
        :host([preview-mode]) .topbar-right-group {
          pointer-events: auto;
          width: max-content;
          margin-left: auto;
          padding-left: var(--hax-ui-gap-lg, 12px);
          box-sizing: border-box;
          background-color: var(--ddd-theme-default-coalyGray);
          border-left: 1px solid var(--hax-ui-line);
          border-bottom: 1px solid var(--hax-ui-line);
          border-bottom-left-radius: var(--hax-ui-radius-lg);
        }
        /* editing keeps edit mode's accent rule under the flag */
        :host([preview-mode][edit-mode]) .topbar-right-group {
          border-bottom: var(--hax-ui-focus-width) solid
            var(--hax-ui-accent-strong);
        }
        /* page check: the page icon with a DDD indicator in its top
           right corner (approved mockup, haxtheweb/issues#3437). The
           status shows by default; hover, keyboard focus and the open
           menu show the count instead. */
        /* a region open in place (#3408): what the bar's Save, Cancel,
           Blocks, Undo and Redo act on */
        .region-editing {
          display: inline-flex;
          align-items: center;
          gap: var(--ddd-spacing-1, 4px);
          max-width: 16rem;
          min-height: var(--ddd-control-height-sm, 40px);
          padding: 0 var(--ddd-spacing-3, 12px);
          border: var(--ddd-border-size-xs, 1px) solid var(--hax-ui-on-titlebar);
          border-radius: var(--hax-ui-radius-lg);
          color: var(--hax-ui-on-titlebar);
          font-family: var(--hax-ui-admin-font-family);
          font-size: var(--ddd-font-size-4xs, 14px);
          font-weight: var(--ddd-font-weight-bold, 700);
          white-space: nowrap;
          flex: 0 1 auto;
          min-width: 0;
          box-sizing: border-box;
          --simple-icon-width: 20px;
          --simple-icon-height: 20px;
        }
        .region-editing-label {
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .audit-button {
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
        }
        .audit-button:hover {
          background-color: var(--hax-ui-hover);
        }
        .audit-button[aria-expanded="true"] {
          background-color: color-mix(
            in srgb,
            var(--hax-ui-on-titlebar) 16%,
            transparent
          );
        }
        .audit-button:focus-visible {
          outline: var(--hax-ui-focus-width) solid var(--hax-ui-focus);
          outline-offset: 2px;
        }
        /* one dark line under the icon: the counts in words */
        #auditmenu simple-tooltip {
          /* the HAX UI tooltip look (inherited from HaxUiAdminTokens);
             this one only stays on one line */
          --simple-tooltip-width: max-content;
          --simple-tooltip-max-width: none;
          font-family: var(--hax-ui-admin-font-family);
          white-space: nowrap;
          border-radius: var(--hax-ui-radius);
        }
        /* an edge so it holds on a dark page as well as a light one; only
           while it shows, or the hidden 0px tooltip draws its outline as a
           stray dot on the bar beside the audit button */
        #auditmenu simple-tooltip[data-showing] {
          outline: 1px solid var(--hax-ui-line-strong);
        }
        .audit-button .audit-count {
          display: none;
        }
        .audit-button:is(:hover, :focus-visible, [aria-expanded="true"])
          .audit-count {
          display: inline-block;
        }
        .audit-button[data-has-count]:is(
            :hover,
            :focus-visible,
            [aria-expanded="true"]
          )
          .audit-status {
          display: none;
        }
        .audit-summary {
          padding: var(--hax-ui-gap-md, 8px) var(--hax-ui-gap-lg, 12px);
          font-size: var(--hax-ui-admin-font-size);
          color: var(--hax-ui-text);
        }
        app-hax-user-menu-button.audit-finding[data-status="fix"] {
          --simple-icon-color: var(--hax-ui-danger);
        }
        app-hax-user-menu-button.audit-finding[data-status="check"] {
          --simple-icon-color: var(--hax-ui-warning);
        }
        .preview-device-button {
          display: inline-flex;
          align-items: center;
          gap: var(--hax-ui-gap-md, 8px);
          height: var(--ddd-control-height-sm, 40px);
          margin: 0;
          padding: 0 var(--hax-ui-gap, 4px) 0 var(--hax-ui-gap-md, 8px);
          border: none;
          border-radius: var(--hax-ui-radius-lg);
          font-family: var(--hax-ui-admin-font-family);
          font-size: var(--hax-ui-admin-font-size);
          color: var(--hax-ui-on-titlebar, var(--hax-ui-text));
          background: transparent;
          white-space: nowrap;
          cursor: pointer;
          transition: background-color var(--hax-ui-duration)
            var(--hax-ui-easing);
        }
        .preview-device-button:hover,
        .preview-device-button:focus-visible,
        .preview-device-button[aria-expanded="true"] {
          background-color: var(--hax-ui-hover);
        }
        .preview-device-button:focus-visible {
          outline: var(--hax-ui-focus-width) solid var(--hax-ui-focus);
          outline-offset: -2px;
        }
        .preview-device-button simple-icon-lite,
        .preview-menu-row simple-icon-lite {
          flex: none;
          --simple-icon-width: var(--hax-ui-icon, 16px);
          --simple-icon-height: var(--hax-ui-icon, 16px);
        }
        /* .hax-ui-pill[data-tone="warning"] */
        .preview-chip {
          display: inline-flex;
          align-items: center;
          flex: none;
          padding: 0 var(--hax-ui-gap-md, 8px);
          border-radius: var(--hax-ui-radius-pill);
          font-family: var(--hax-ui-admin-font-family);
          font-size: var(--hax-ui-admin-font-size-xs);
          font-weight: var(--ddd-font-weight-medium, 500);
          line-height: 1.5;
          white-space: nowrap;
          color: var(--hax-ui-warning);
          background-color: var(--hax-ui-warning-soft);
        }
        /* never taller (or wider) than the screen: it scrolls instead */
        #previewmenu::part(dropdown),
        #auditmenu::part(dropdown) {
          max-width: calc(100vw - 2 * var(--hax-ui-gap-md, 8px));
          max-height: calc(
            100vh - var(--top-bar-height, 64px) - var(--hax-ui-gap-md, 8px)
          );
          max-height: calc(
            100dvh - var(--top-bar-height, 64px) - var(--hax-ui-gap-md, 8px)
          );
          overflow-y: auto;
          overscroll-behavior: contain;
        }
        /* closes a device view (back to this window), top left of the stage
           where the flag isn't; drawn like the flag */
        .preview-stage-close {
          position: absolute;
          top: calc(
            (var(--top-bar-height, 64px) - var(--ddd-control-height-sm, 40px)) /
              2
          );
          left: var(--hax-ui-gap-lg, 12px);
          display: inline-grid;
          place-items: center;
          width: var(--ddd-control-height-sm, 40px);
          height: var(--ddd-control-height-sm, 40px);
          margin: 0;
          padding: 0;
          border: 1px solid var(--hax-ui-line-strong);
          border-radius: var(--hax-ui-radius-lg);
          color: var(--ddd-theme-default-white);
          background-color: var(--ddd-theme-default-coalyGray);
          box-shadow: var(--hax-ui-shadow-popover);
          cursor: pointer;
          color-scheme: dark;
        }
        .preview-stage-close:hover {
          background-color: var(--ddd-theme-default-potentialMidnight);
        }
        .preview-stage-close:focus-visible {
          outline: var(--hax-ui-focus-width) solid var(--hax-ui-focus);
          outline-offset: 2px;
        }
        .preview-stage-close simple-icon-lite {
          --simple-icon-width: var(--ddd-icon-3xs, 20px);
          --simple-icon-height: var(--ddd-icon-3xs, 20px);
        }
        /* the device menu is the bar's own popover (app-hax-user-menu);
           these rows sit in its post-menu group like the dark mode and sound
           rows in the user menu */
        .preview-menu-row {
          display: flex;
          align-items: center;
          gap: var(--hax-ui-gap-md, 8px);
          width: 100%;
          min-height: var(--hax-ui-row-height-roomy, 40px);
          margin: 0;
          padding: 0 var(--hax-ui-gap-md, 8px);
          box-sizing: border-box;
          border: none;
          border-radius: var(--hax-ui-radius);
          font-family: inherit;
          font-size: var(--hax-ui-admin-font-size);
          line-height: 1.25;
          text-align: left;
          color: var(--hax-ui-text);
          background: transparent;
        }
        .preview-seg button:focus-visible {
          outline: var(--hax-ui-focus-width) solid var(--hax-ui-focus);
          outline-offset: -2px;
        }
        .preview-view-as simple-fields-field {
          flex: 1;
          min-width: 0;
        }
        /* View as: a click-through lens over the site and the preview stage
           (999), under the bar (1000), its menus and Theme Preview */
        .vision-view {
          position: fixed;
          inset: 0;
          z-index: 999;
          pointer-events: none;
        }
        .preview-menu-row .preview-row-label {
          flex: 1;
        }
        .preview-menu-row[data-disabled] {
          color: var(--hax-ui-text-muted);
        }
        /* .hax-ui-seg */
        .preview-seg {
          display: inline-flex;
          flex: none;
          border: 1px solid var(--hax-ui-line-strong);
          border-radius: var(--hax-ui-radius);
          overflow: hidden;
        }
        .preview-seg button {
          all: unset;
          box-sizing: border-box;
          cursor: pointer;
          display: inline-flex;
          align-items: center;
          height: calc(var(--hax-ui-row-height, 32px) - 2px);
          padding: 0 10px;
          font-family: var(--hax-ui-admin-font-family);
          font-size: 13px;
          color: var(--hax-ui-text);
        }
        .preview-seg button + button {
          border-left: 1px solid var(--hax-ui-line-strong);
        }
        .preview-seg button:hover {
          background-color: var(--hax-ui-hover);
        }
        .preview-seg button[aria-pressed="true"] {
          font-weight: var(--ddd-font-weight-bold, 700);
          background-color: var(--hax-ui-accent-soft);
          box-shadow: inset 0 -3px 0 var(--hax-ui-accent-strong);
        }
        .preview-seg button[disabled] {
          cursor: default;
          color: var(--hax-ui-text-muted);
          background-color: transparent;
          box-shadow: none;
          font-weight: inherit;
        }
        /* the stage behind a device frame, or a full window frame while
           editing; under the flag (the bar is z-index 1000) */
        .preview-stage {
          position: fixed;
          inset: 0;
          z-index: 999;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: var(--hax-ui-gap-md, 8px);
          padding: calc(
              var(--top-bar-height, 64px) + var(--haxcms-top-offset, 0px)
            )
            var(--ddd-spacing-4, 16px) var(--ddd-spacing-4, 16px);
          box-sizing: border-box;
          background-color: var(--hax-ui-sunken, #f2f2f4);
          color-scheme: var(--hax-ui-color-scheme, inherit);
        }
        .preview-stage.full {
          padding: 0;
        }
        .preview-device {
          position: relative;
          flex: none;
          overflow: hidden;
          box-sizing: content-box;
          background-color: var(--ddd-theme-default-white);
          box-shadow: var(--hax-ui-shadow-popover);
        }
        .preview-device.bezel {
          border: var(--ddd-border-size-lg, 4px) solid
            var(--ddd-theme-default-coalyGray);
          border-radius: var(--ddd-radius-lg, 16px);
        }
        .preview-device.monitor {
          border: 1px solid var(--ddd-theme-default-coalyGray);
          border-radius: var(--hax-ui-radius-lg);
        }
        .preview-stage.full .preview-device {
          box-shadow: none;
        }
        .preview-device iframe {
          position: absolute;
          top: 0;
          left: 0;
          /* the frame keeps the device's own size; only transform shrinks it */
          max-width: none;
          max-height: none;
          border: 0;
          transform-origin: 0 0;
          background-color: var(--ddd-theme-default-white);
        }
        .preview-caption {
          font-family: var(--hax-ui-admin-font-family);
          font-size: var(--hax-ui-admin-font-size-xs);
          color: var(--hax-ui-text-muted);
        }

        @media screen and (max-width: 800px) {
          :host([edit-mode]),
          :host([region-editing]) {
            bottom: unset;
          }
          #undo,
          #redo {
            display: none;
          }
          simple-toolbar {
            --simple-toolbar-button-padding: 3px 3px;
          }
          haxcms-button-add,
          simple-toolbar-menu,
          simple-toolbar-button {
            font-size: 10px;
          }
          simple-toolbar-menu {
            --icon-offset-right: 2px;
            --icon-offset-left: 2px;
          }
          simple-toolbar-menu::part(dropdown-icon) {
            right: 0;
            top: 10px;
          }
          :host([edit-mode]) #addmenubutton,
          :host([edit-mode]) #editdetails,
          :host([region-editing]) #addmenubutton,
          :host([region-editing]) #editdetails {
            display: none;
          }
        }
        /* up to 680px the search folds to a button: below that width the
           edit tools leave it no room to be a field (it needs 100px) */
        @media (max-width: 680px) {
          /* preview sits on the right, after Merlin's button; the device
             button shows just its icon, and the device menu spans the
             screen under the bar so it always fits */
          .preview-device-label {
            display: none;
          }
          /* the right group holds only Preview here (the HAX mark is
             hidden), so drop its gaps and the mark's empty slot: the page
             tools on the left keep their room */
          .topbar-right-group {
            gap: 0;
            padding-right: var(--hax-ui-gap-md, 8px);
          }
          .home-btn {
            display: none;
          }
          /* and the thin group dividers go, so Edit still fits beside you,
             the house and Add page */
          .topbar-left-group .topbar-divider {
            display: none;
          }
          #previewmenu::part(dropdown),
          #auditmenu::part(dropdown) {
            position: fixed;
            top: calc(
              var(--top-bar-height, 64px) - var(--hax-ui-gap, 4px) +
                var(--haxcms-top-offset, 0px)
            );
            left: var(--hax-ui-gap-md, 8px);
            right: var(--hax-ui-gap-md, 8px);
            min-width: 0;
          }
          /** hide buttons on a phone bc its too small */
          .haxLogo,
          #exportbtn,
          #content-map {
            display: none;
          }
          simple-toolbar {
            --simple-toolbar-button-padding: 0px;
            justify-content: space-between;
            background-color: white;
            height: auto;
          }

          /* you and the page tools on the left; Merlin folds to his
             button on the right and opens across the whole bar. The HAX
             mark is hidden: Merlin's Traveler is the one mark here */
          :host {
            --haxcms-editor-merlin-width: var(--ddd-control-height-sm, 40px);
          }
          app-hax-top-bar::part(top-bar) {
            grid-template-columns: minmax(0, 1fr) auto auto !important;
          }
          .topbar-left-group {
            min-width: 0;
          }
          .topbar-center-group {
            padding: 0 var(--hax-ui-gap, 4px);
            min-width: 0;
            justify-content: flex-end;
          }
          super-daemon-search.merlin::part(filter) {
            display: none;
          }
          /* folded to a button there is no room for the Alt⇧ chip */
          super-daemon-search.merlin::part(shortcut) {
            display: none;
          }
          super-daemon-search.merlin::part(field) {
            justify-content: center;
            padding: 0;
            gap: 0;
            min-width: 0;
            cursor: pointer;
          }
          /* open: the search takes the bar, with a way back */
          :host([merlin-phone-open]) {
            --haxcms-editor-merlin-width: 100%;
          }
          :host([merlin-phone-open]) app-hax-top-bar::part(top-bar) {
            grid-template-columns: 0 minmax(0, 1fr) 0 !important;
          }
          :host([merlin-phone-open]) .topbar-left-group {
            visibility: hidden;
          }
          :host([merlin-phone-open]) .topbar-center-group {
            justify-content: flex-start;
          }
          :host([merlin-phone-open]) .center-toolbar-buttons {
            flex: 1 1 auto;
            min-width: 0;
          }
          :host([merlin-phone-open]) #merlinclose {
            display: inline-flex;
            margin-right: 0;
          }
          /* tuck the hidden popover anchor under the back button so the
             field (and the popover drawn over it) starts right after it */
          :host([merlin-phone-open]) #merlin {
            margin-left: calc(
              var(--hax-ui-gap-md, 8px) -
                (
                  var(--ddd-control-height-sm, 40px) +
                    var(--ddd-spacing-4, 16px) + 1px
                )
            ) !important;
          }
          :host([merlin-phone-open]) super-daemon-search.merlin {
            flex: 1 1 auto;
            min-width: 0;
          }
          :host([merlin-phone-open]) super-daemon-search.merlin::part(filter) {
            display: flex;
          }
          /* the tools swipe sideways; Edit (Save and Cancel in edit
             mode, and Merlin, in his own column) never move, so the way
             into editing can't be pushed off a phone's bar by whatever
             else the bar grows (goggles, audit, preview) */
          /* half gaps on the left: at 412px (with goggles and audit on
             the right) you, the house, Add page and Edit all still fit;
             narrower than that the house and Add page swipe under Edit */
          .topbar-left-group,
          .left-toolbar-buttons {
            gap: var(--hax-ui-gap, 4px);
          }
          .topbar-left-group {
            padding-left: var(--hax-ui-gap-md, 8px);
          }
          .left-toolbar-buttons {
            min-width: 0;
            overflow-x: auto;
            overflow-y: hidden;
            scrollbar-width: none;
            flex-wrap: nowrap;
          }
          .left-toolbar-buttons::-webkit-scrollbar {
            display: none;
          }
          .left-toolbar-buttons > * {
            flex: none;
          }
          :host([edit-mode]) #cancelbutton,
          :host([region-editing]) #cancelbutton,
          #editbutton {
            position: sticky;
            z-index: 1;
            background-color: var(--ddd-theme-default-coalyGray);
            box-shadow: 0 0 0 4px var(--ddd-theme-default-coalyGray);
          }
          #editbutton {
            right: 0;
          }
          /* one phone gap (above) left of Save, so Cancel never rides
             over the tool beside it */
          :host([edit-mode]) #cancelbutton,
          :host([region-editing]) #cancelbutton {
            right: calc(
              var(--ddd-control-height-sm, 40px) + var(--hax-ui-gap, 4px)
            );
          }
          /* editing on a phone the bar is the edit tools, Cancel and Save,
             Merlin, the audit and Preview: the goggles wait for view mode */
          :host([edit-mode]) #gogglesbutton,
          :host([region-editing]) #gogglesbutton {
            display: none;
          }
        }
        /* a small phone (iPhone SE / mini, most Androids at 360px) keeps
           the edit tools whole beside Cancel and Save: the audit waits for
           view mode too, instead of the tools swiping half under Cancel */
        @media (max-width: 400px) {
          :host([edit-mode]) #auditmenu,
          :host([region-editing]) #auditmenu {
            display: none;
          }
          /* the region's name stays readable beside Cancel and Save */
          .region-editing {
            padding: 0 var(--ddd-spacing-2, 8px);
          }
          .region-editing simple-icon-lite {
            display: none;
          }
        }
      `,
    ];
  }
  /**
   * Store the tag name to make it easier to obtain directly.
   */
  static get tag() {
    return "haxcms-site-editor-ui";
  }

  _expandSettingsPanel(_e) {
    this.shadowRoot.querySelector("#content-edit").click();
  }

  // a file needs to be selected via the program and then sub-program options presented
  selectFileToProcess() {
    import("@haxtheweb/file-system-broker/file-system-broker.js").then(
      async (_e) => {
        const broker = globalThis.FileSystemBroker.requestAvailability();
        let contents;
        try {
          contents = await broker.getFileContents("*");
        } catch {
          // the picker was closed without a file: say nothing was imported
          // rather than leave the person wondering where Settings went
          store.toast(this.t.noFileChosen, 4000);
          return;
        }
        const fileData = broker.fileHandler;
        let tmp = fileData.name.split(".");
        let type = "";
        // don't assume there is a file extension
        if (tmp.length > 1) {
          type = tmp.pop().toLowerCase();
        }
        // wand hands off for next part now that we've got a file selected
        SuperDaemonInstance.waveWand(
          [
            "",
            "/",
            {
              operation: "file-selected",
              contents: contents,
              data: fileData,
              type: type,
            },
            "hax-agent",
            this.t.uploadAFile,
          ],
          this.shadowRoot.querySelector("#merlin"),
          "coin2",
        );
      },
    );
  }

  // Process URL directly from Merlin search input
  processUrlFromInput(input) {
    const url = input.trim();
    if (this.isValidUrl(url)) {
      // wand hands off for next part now that we've got a URL entered
      SuperDaemonInstance.waveWand(
        [
          "",
          "/",
          {
            operation: "url-selected",
            url: url,
            data: url,
          },
          "hax-link-agent",
          this.t.createBlockFromLink,
        ],
        this.shadowRoot.querySelector("#merlin"),
        "coin2",
      );
    } else {
      store.toast(this.t.invalidUrlProvided, 3000, {
        hat: "construction",
        tone: "warning",
      });
    }
  }

  // URL validation helper
  isValidUrl(string) {
    try {
      new URL(string);
      return true;
    } catch {
      return false;
    }
  }

  // URL type detection helper
  detectUrlType(url) {
    try {
      const urlObj = new URL(url);
      const pathname = urlObj.pathname.toLowerCase();
      const search = urlObj.search.toLowerCase();

      // YouTube detection
      if (urlHostMatches(url, ["youtube.com", "youtu.be"])) {
        return "youtube";
      }

      // Kaltura MediaSpace detection
      // https://{tenant}.mediaspace.kaltura.com/media/t/{mediaId}
      if (
        urlHostMatches(url, ["mediaspace.kaltura.com"]) &&
        pathname.includes("/media/t/")
      ) {
        return "kaltura";
      }

      // Image detection (by extension)
      if (pathname.match(/\.(jpg|jpeg|png|gif|webp|svg|bmp)$/i)) {
        return "image";
      }

      // Video detection (by extension)
      if (pathname.match(/\.(mp4|webm|ogg|mov|avi|wmv|flv)$/i)) {
        return "video";
      }

      // PDF detection
      if (pathname.match(/\.pdf$/i) || search.includes(".pdf")) {
        return "pdf";
      }

      // Audio detection
      if (pathname.match(/\.(mp3|wav|ogg|flac|aac|m4a)$/i)) {
        return "audio";
      }

      return "generic";
    } catch {
      return "generic";
    }
  }

  // URL processing method similar to processFileContentsBasedOnUserDesire
  /**
   * A link from a URL goes in as a paragraph holding the link, never a bare
   * block-level <a>, and takes the place of the empty paragraph the cursor
   * sat in rather than landing after it (haxtheweb/issues#3542 D15)
   * @param {string} url
   * @returns {HTMLElement|null} the paragraph
   */
  _insertLinkParagraph(url) {
    const body = HAXStore.activeHaxBody;
    if (!body) {
      return null;
    }
    const href = sanitizeURLValue(url, "");
    if (!href) {
      return null;
    }
    const link = globalThis.document.createElement("a");
    link.setAttribute("href", href);
    link.setAttribute("target", "_blank");
    link.setAttribute("rel", "noopener");
    link.textContent = url;
    const active = body.activeNode;
    const empty =
      active &&
      active.tagName === "P" &&
      active.parentNode &&
      active.textContent.trim() === "" &&
      !active.querySelector(":not(br)");
    const paragraph = body.haxInsert("p", link.outerHTML, {});
    if (empty && paragraph && active !== paragraph && active.parentNode) {
      active.remove();
    }
    return paragraph;
  }

  async processUrlContentsBasedOnUserDesire(values, mode) {
    const url = values.url;
    this.setProcessingVisual();

    // Ensure we're in edit mode
    if (store.editMode === false) {
      store.editMode = true;
    }

    setTimeout(() => {
      let elementToInsert = null;

      switch (mode) {
        case "embed-youtube": {
          // Extract YouTube video ID
          const videoId = this.extractYouTubeId(url);
          if (videoId) {
            elementToInsert = HAXStore.activeHaxBody.haxInsert(
              "video-player",
              "",
              {
                source: `https://www.youtube.com/watch?v=${videoId}`,
                "source-type": "youtube",
              },
            );
          }
          break;
        }

        case "embed-kaltura":
          // Insert the Kaltura MediaSpace share URL; video-player's
          // cleanVideoSource will transform it into the secure embed iframe URL.
          // https://{tenant}.mediaspace.kaltura.com/media/t/{mediaId}
          elementToInsert = HAXStore.activeHaxBody.haxInsert(
            "video-player",
            "",
            {
              source: url,
              "source-type": "kaltura",
            },
          );
          break;

        case "insert-image":
          elementToInsert = HAXStore.activeHaxBody.haxInsert("img", "", {
            src: url,
            alt: this.t.imageFromUrl,
            loading: "lazy",
          });
          break;

        case "embed-pdf":
          elementToInsert = HAXStore.activeHaxBody.haxInsert("iframe", "", {
            src: url,
            width: "100%",
            height: "500px",
            frameborder: "0",
          });
          break;

        case "embed-video":
          elementToInsert = HAXStore.activeHaxBody.haxInsert("video", "", {
            src: url,
            controls: true,
            width: "100%",
          });
          break;

        case "insert-rich-link":
          // Try to create a rich link with preview
          elementToInsert = this._insertLinkParagraph(url);
          break;

        case "hax-default": {
          // Use HAX's original insertLogicFromValues method for automatic detection
          const haxValues = {
            source: url,
            title: values.title || url,
          };
          if (
            HAXStore.insertLogicFromValues(haxValues, HAXStore, false, true)
          ) {
            return;
          }
          // Fallback to simple link if HAX logic doesn't handle it
          elementToInsert = this._insertLinkParagraph(url);
          break;
        }

        case "apply-to-selected-text": {
          // Apply URL as link to currently selected text
          const selection = globalThis.getSelection();
          if (selection && !selection.isCollapsed) {
            const range = selection.getRangeAt(0);
            const selectedText = selection.toString().trim();

            // Security (JS-URL): the address is never a javascript:, data:
            // or vbscript: link; such an address links nothing
            const href = sanitizeURLValue(url, "");
            if (selectedText && range && href) {
              const linkElement = globalThis.document.createElement("a");
              linkElement.setAttribute("href", href);
              linkElement.setAttribute("target", "_blank");
              linkElement.setAttribute("rel", "noopener noreferrer");
              linkElement.textContent = selectedText;

              range.deleteContents();
              range.insertNode(linkElement);

              // Position cursor after the link
              setTimeout(() => {
                range.setStartAfter(linkElement);
                range.setEndAfter(linkElement);
                selection.removeAllRanges();
                selection.addRange(range);
              }, 0);

              store.toast(this.t.linkAppliedToSelectedText, 3000, {
                hat: "construction",
                walking: true,
                tone: "success",
              });
              return;
            }
          }
          // Fallback to simple link if no selection
          elementToInsert = this._insertLinkParagraph(url);
          break;
        }

        case "insert-simple-link":
        default:
          elementToInsert = this._insertLinkParagraph(url);
          break;
      }

      if (elementToInsert) {
        store.toast(this.t.urlProcessedSuccessfully, 3000, {
          hat: "construction",
          walking: true,
          tone: "success",
        });
      }
    }, 300);
  }

  // Helper to extract YouTube video ID from various YouTube URL formats
  extractYouTubeId(url) {
    const regExp =
      /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|&v=)([^#&?]*).*/;
    const match = url.match(regExp);
    return match && match[2].length === 11 ? match[2] : null;
  }

  // processing visualization
  // duration defaults to 5s for short operations (page saves, deletes);
  // pass a larger value (e.g. 600000) for long-running import/export work
  // on very large sites so the indicator does not vanish mid-operation.
  // Always pair with clearProcessingVisual() once the work finishes.
  setProcessingVisual(duration = 5000) {
    let loadingIcon = globalThis.document.createElement("simple-icon-lite");
    loadingIcon.icon = "hax:loading";
    loadingIcon.style.setProperty("--simple-icon-height", "40px");
    loadingIcon.style.setProperty("--simple-icon-width", "40px");
    loadingIcon.style.marginLeft = "8px";
    store.toast(this.t.processing, duration, {
      tone: "working",
      hat: "construction",
      speed: 150,
      walking: true,
      slot: loadingIcon,
    });
  }

  // dismiss the processing toast. Call this before firing a result toast
  // (success or error) so the new toast gets a fresh auto-hide timer.
  clearProcessingVisual() {
    globalThis.dispatchEvent(
      new CustomEvent("haxcms-toast-hide", {
        bubbles: true,
        composed: true,
        cancelable: true,
        detail: {},
      }),
    );
  }

  // Convert CSV text to an HTML table element
  csvToHtmlTable(csvText) {
    try {
      const table = globalThis.document.createElement("table");
      const tbody = globalThis.document.createElement("tbody");
      table.appendChild(tbody);

      // Simple CSV parser that handles quoted fields with commas
      const rows = [];
      let i = 0;
      let field = "";
      let row = [];
      let inQuotes = false;

      const pushField = () => {
        // Unwrap quotes and unescape double quotes
        let val = field;
        if (val.length > 0 && val[0] === '"' && val[val.length - 1] === '"') {
          val = val.substring(1, val.length - 1).replace(/""/g, '"');
        }
        row.push(val);
        field = "";
      };

      while (i < csvText.length) {
        const char = csvText[i];
        if (inQuotes) {
          if (char === '"') {
            if (csvText[i + 1] === '"') {
              field += '"';
              i += 2;
              continue;
            } else {
              inQuotes = false;
              i++;
              continue;
            }
          } else {
            field += char;
            i++;
            continue;
          }
        } else {
          if (char === '"') {
            inQuotes = true;
            i++;
            continue;
          }
          if (char === ",") {
            pushField();
            i++;
            continue;
          }
          if (char === "\n" || char === "\r") {
            // handle CRLF and LF
            if (char === "\r" && csvText[i + 1] === "\n") {
              i += 2;
            } else {
              i++;
            }
            pushField();
            rows.push(row);
            row = [];
            continue;
          }
          field += char;
          i++;
        }
      }
      // push last field/row
      pushField();
      if (row.length > 0) {
        rows.push(row);
      }

      // build table body
      rows.forEach((cols, idx) => {
        if (cols.length === 1 && cols[0].trim() === "") return;
        const tr = globalThis.document.createElement("tr");
        cols.forEach((col) => {
          const cell = globalThis.document.createElement(
            idx === 0 ? "th" : "td",
          );
          if (idx === 0) {
            cell.setAttribute("scope", "col");
          }
          cell.textContent = col;
          tr.appendChild(cell);
        });
        tbody.appendChild(tr);
      });

      return table;
    } catch (e) {
      console.warn("CSV to table conversion failed:", e);
      return null;
    }
  }

  // upload file and do what the user asked contextually
  async processFileContentsBasedOnUserDesire(values, mode, operationType) {
    toJS(UserScaffoldInstance.data);
    this.setProcessingVisual();
    switch (mode) {
      // upload and possibly link/embed the item
      case "set-page-media":
        // Upload file first, then set as page media
        this.dispatchEvent(
          new CustomEvent("hax-file-upload", {
            bubbles: true,
            cancelable: true,
            composed: true,
            detail: {
              file: values.data,
              placeHolderElement: null,
              operationType: "upload-only",
              callback: (fileData) => {
                // After upload completes, set as page media
                const item = toJS(store.activeItem);
                if (item && item.id && fileData && fileData.file) {
                  globalThis.dispatchEvent(
                    new CustomEvent("haxcms-save-node-details", {
                      bubbles: true,
                      composed: true,
                      cancelable: true,
                      detail: {
                        id: item.id,
                        operation: "setMedia",
                        media: fileData.file,
                      },
                    }),
                  );
                  store.toast(this.t.pageMediaUpdatedSuccessfully, 3000, {
                    hat: "construction",
                    walking: true,
                    tone: "success",
                  });
                }
              },
            },
          }),
        );
        break;
      case "upload":
      case "link":
      case "insert-file":
        if (mode === "upload") {
          // do the uploading
          // confirm it went through
          // put link in the dialog confirmation if desired to open in new window
          // fire this specialized event up so things like HAX can intercept
          this.dispatchEvent(
            new CustomEvent("hax-file-upload", {
              bubbles: true,
              cancelable: true,
              composed: true,
              detail: {
                file: values.data,
                placeHolderElement: null,
                operationType: operationType,
              },
            }),
          );
        } else if (mode === "link") {
          if (store.editMode === false) {
            store.editMode = true;
          }
          // do the uploading
          // take resulting upload
          // put in editMode if we have to
          // insert link in bottom of page / below whatever is active
          setTimeout(() => {
            let p = HAXStore.activeHaxBody.haxInsert("p", "", {});
            // fire this specialized event up so things like HAX can intercept
            this.dispatchEvent(
              new CustomEvent("hax-file-upload", {
                bubbles: true,
                cancelable: true,
                composed: true,
                detail: {
                  file: values.data,
                  placeHolderElement: p,
                  operationType: operationType,
                },
              }),
            );
          }, 300);
        } else {
          if (store.editMode === false) {
            store.editMode = true;
          }
          // upload
          // take resulting upload
          // put in editMode if we have to
          // insert result into bottom of page / active
          // allowing hax to evaluate what type should be inserted (gizmoGuess)
          setTimeout(() => {
            let p = HAXStore.activeHaxBody.haxInsert("p", "", {});
            // fire this specialized event up so things like HAX can intercept
            this.dispatchEvent(
              new CustomEvent("hax-file-upload", {
                bubbles: true,
                cancelable: true,
                composed: true,
                detail: {
                  file: values.data,
                  placeHolderElement: p,
                  operationType: operationType,
                },
              }),
            );
          }, 300);
        }
        break;
      case "insert-table":
      case "insert-csv": {
        // Handle Excel file conversion to CSV and table
        let excelDataToPost = new FormData();
        excelDataToPost.append("upload", values.data); // Excel file

        if (store.editMode === false) {
          store.editMode = true;
        }

        try {
          const excelResponse = await MicroFrontendRegistry.call(
            "@system/xlsxToCsv",
            excelDataToPost,
          );

          if (excelResponse.status === 200) {
            const csvData = excelResponse.data.contents;

            setTimeout(() => {
              if (mode === "insert-table") {
                // Convert CSV to HTML table
                const tableElement = this.csvToHtmlTable(csvData);
                if (tableElement) {
                  HAXStore.activeHaxBody.haxInsert(
                    "table",
                    tableElement.innerHTML,
                    {},
                  );
                  store.toast(this.t.excelConvertedToTable, 3000, {
                    hat: "construction",
                    walking: true,
                    tone: "success",
                  });
                }
              } else {
                // Insert as formatted CSV text
                HAXStore.activeHaxBody.haxInsert("pre", csvData, {});
                store.toast(this.t.excelConvertedToCsv, 3000, {
                  hat: "construction",
                  walking: true,
                  tone: "success",
                });
              }
            }, 300);
          } else {
            store.toast(
              this.t.errorConvertingExcelFile.replace("{error}", () =>
                haxcmsApiMessage(excelResponse, this.t.unknownError),
              ),
              4000,
              {
                hat: "construction",
                tone: "danger",
              },
            );
          }
        } catch (error) {
          console.error("Excel conversion error:", error);
          store.toast(
            this.t.errorProcessingExcelFile.replace(
              "{error}",
              () => error.message,
            ),
            4000,
            {
              hat: "construction",
              tone: "danger",
            },
          );
        }
        break;
      }
      case "insert-html":
      case "create-sibling":
      case "create-child":
      case "create-branch": {
        let endpointCall = null;
        let dataToPost = new FormData();
        switch (values.type) {
          case "docx":
          case "doc":
            dataToPost.append("upload", values.data); // should contain our file
            // single file vs whole site processing
            endpointCall = "@system/docxToHtml";
            if (mode === "insert-html") {
              // the page it goes into, so the backend saves the document's
              // images as files of this page (haxtheweb/issues#3058)
              const page = toJS(store.activeItem);
              const manifest = toJS(store.manifest);
              if (
                page &&
                page.id &&
                manifest &&
                manifest.metadata &&
                manifest.metadata.site &&
                manifest.metadata.site.name
              ) {
                dataToPost.append("siteName", manifest.metadata.site.name);
                dataToPost.append("itemId", page.id);
              }
            }
            if (mode === "create-branch") {
              endpointCall = "@system/importDocx";
              dataToPost.append("method", "branch");
              dataToPost.append("type", "branch");
              // set parent to same as current page's parent
              const item = toJS(store.activeItem);
              dataToPost.append("parentId", item.parent);
            }
            break;
          case "pdf":
            dataToPost.append("upload", values.data);
            endpointCall = "@system/pdfToHtml";
            if (mode === "create-branch") {
              endpointCall = "@system/importPdf";
              dataToPost.append("method", "branch");
              dataToPost.append("type", "branch");
              // set parent to same as current page's parent
              const itemPdf = toJS(store.activeItem);
              dataToPost.append("parentId", itemPdf.parent);
            }
            break;
          case "pptx":
            dataToPost.append("upload", values.data);
            endpointCall = "@system/pptxToHtml";
            if (mode === "create-branch") {
              endpointCall = "@system/importPptx";
              dataToPost.append("method", "branch");
              dataToPost.append("type", "branch");
              // set parent to same as current page's parent
              const itemPptx = toJS(store.activeItem);
              dataToPost.append("parentId", itemPptx.parent);
            }
            break;
          case "odp":
            dataToPost.append("upload", values.data);
            endpointCall = "@system/odpToHtml";
            if (mode === "create-branch") {
              endpointCall = "@system/importOdp";
              dataToPost.append("method", "branch");
              dataToPost.append("type", "branch");
              // set parent to same as current page's parent
              const itemOdp = toJS(store.activeItem);
              dataToPost.append("parentId", itemOdp.parent);
            }
            break;
          case "odt":
            dataToPost.append("upload", values.data);
            endpointCall = "@system/odtToHtml";
            if (mode === "create-branch") {
              endpointCall = "@system/importOdt";
              dataToPost.append("method", "branch");
              dataToPost.append("type", "branch");
              // set parent to same as current page's parent
              const itemOdt = toJS(store.activeItem);
              dataToPost.append("parentId", itemOdt.parent);
            }
            break;
          case "md":
          case "markdown":
          case "txt":
            // the import route reads the file itself: front matter is
            // taken off and text is read as Markdown, the same as making
            // a whole site from it
            dataToPost.append("upload", values.data);
            endpointCall = "@system/importMd";
            if (mode === "create-branch") {
              dataToPost.append("method", "branch");
              dataToPost.append("type", "branch");
              // set parent to same as current page's parent
              const itemMd = toJS(store.activeItem);
              dataToPost.append("parentId", itemMd.parent);
            } else {
              dataToPost.append("method", "page");
            }
            break;
          case "html":
          case "htm":
            if (
              ["insert-html", "create-sibling", "create-child"].includes(mode)
            ) {
              dataToPost.append("upload", values.data);
              endpointCall = "@system/htmlToSite";
              dataToPost.append("method", "page");
            } else if (mode === "create-branch") {
              dataToPost.append("upload", values.data);
              endpointCall = "@system/htmlToSite";
              dataToPost.append("method", "branch");
              dataToPost.append("type", "branch");
              // set parent to same as current page's parent
              const itemHtml = toJS(store.activeItem);
              dataToPost.append("parentId", itemHtml.parent);
            }
            break;
        }
        // put in editMode if we have to
        // insert result into bottom of page
        let response = {};

        if (endpointCall) {
          if (mode === "insert-html") {
            response = await MicroFrontendRegistry.call(
              endpointCall,
              dataToPost,
            );
            if (response.status == 200) {
              let insertHtml = null;
              if (
                response.data &&
                response.data.contents &&
                typeof response.data.contents === "string"
              ) {
                insertHtml = response.data.contents;
              } else if (
                response.data &&
                response.data.items &&
                response.data.items.length > 0 &&
                response.data.items[0].contents &&
                typeof response.data.items[0].contents === "string"
              ) {
                insertHtml = response.data.items[0].contents;
                // the importer lifts the file's top heading out as the
                // page's title; brought into an existing page it stays, as
                // a section heading (a title made from the file's name is
                // not a heading the file had)
                const lifted = this._liftedHeading(
                  response.data.items[0].title,
                  response.data.filename || (values && values.name),
                );
                if (lifted) {
                  const heading = globalThis.document.createElement("h2");
                  heading.textContent = lifted;
                  insertHtml = heading.outerHTML + insertHtml;
                }
              } else if (typeof response.data === "string") {
                insertHtml = response.data;
              }
              if (insertHtml) {
                // fake file event from built in method for same ux
                this.insertElementsFromContentBlob(insertHtml);
              }
            }
          } else {
            response = await MicroFrontendRegistry.call(
              endpointCall,
              dataToPost,
            );
            if (response.status == 200) {
              if (["create-sibling", "create-child"].includes(mode)) {
                let convertedHtml = null;
                if (
                  response.data &&
                  response.data.contents &&
                  typeof response.data.contents === "string"
                ) {
                  convertedHtml = response.data.contents;
                } else if (
                  response.data &&
                  response.data.items &&
                  response.data.items.length > 0 &&
                  response.data.items[0].contents &&
                  typeof response.data.items[0].contents === "string"
                ) {
                  convertedHtml = response.data.items[0].contents;
                } else if (typeof response.data === "string") {
                  convertedHtml = response.data;
                }
                // the page takes the title the importer read from the file
                // (its heading or document title), else the file's name
                // (haxtheweb/issues#3542 A9)
                const imported =
                  response.data &&
                  response.data.items &&
                  response.data.items[0] &&
                  typeof response.data.items[0].title === "string"
                    ? response.data.items[0].title.trim()
                    : response.data && typeof response.data.title === "string"
                      ? response.data.title.trim()
                      : "";
                // a converted document (Word, OpenDocument) comes back whole:
                // its opening heading is the page's title, not part of the
                // page, and a file name is a title without its extension
                // (haxtheweb/issues#3559 S59)
                // a web page's importer answers with the file's name when it
                // read no title: then the document's own is used, the same
                // way (haxtheweb/issues#3559 S108)
                const isWebPage = /\.html?$/i.test(values.data.name || "");
                const read = isWebPage
                  ? this._liftedHeading(imported, values.data.name)
                  : imported;
                const lifted = read
                  ? { title: "", contents: convertedHtml }
                  : liftDocumentTitle(convertedHtml);
                const own =
                  isWebPage &&
                  !read &&
                  !lifted.title &&
                  typeof values.data.text === "function"
                    ? documentTitle(await values.data.text())
                    : "";
                this.createNewNode(
                  mode.replace("create-", ""),
                  read ||
                    lifted.title ||
                    own ||
                    String(values.data.name || "").replace(
                      /(.)\.[A-Za-z0-9]{1,8}$/,
                      "$1",
                    ),
                  lifted.contents || "<p></p>",
                  values && values.contextItemId ? values.contextItemId : null,
                  this._createOptionsFor(values),
                );
              } else {
                if (
                  response.data &&
                  response.data.items &&
                  response.data.items.length > 0
                ) {
                  this._openImportHierarchy(response.data.items, false, {});
                } else {
                  store.toast(this.t.noValidItemsFoundInImportResponse, 4000, {
                    hat: "construction",
                    tone: "danger",
                  });
                }
              }
            }
          }
        } else {
          // implies HTML so just use the file without processing
          // we don't support create-branch for this yet
          if (mode === "insert-html") {
            this.insertElementsFromContentBlob(values.contents);
          }
          // @todo we may support create-branch in the future for non-docx paths but just in case we goof up for now
          else if (mode !== "create-branch") {
            this.createNewNode(
              mode.replace("create-", ""),
              values.data.name,
              values.contents,
              values && values.contextItemId ? values.contextItemId : null,
              this._createOptionsFor(values),
            );
          }
        }
        break;
      }
    }
  }
  /**
   * An opt-in a caller other than Merlin's own menu can put on `values`
   * (Content's add area): `keepOpen` keeps the admin dialog open and stays
   * on the current page after the page is made. Merlin sets none, so its
   * behavior is unchanged.
   */
  _createOptionsFor(values) {
    return { keepOpen: !!(values && values.keepOpen) };
  }

  // create node w/ title and contents passed in
  async createNewNode(
    type,
    title = this.t.newPageDefaultTitle,
    contents = "<p></p>",
    contextItemId = null,
    options = {},
  ) {
    let order = null;
    let parent = null;
    let item = null;
    if (contextItemId) {
      item = toJS(await store.findItemAsObject(contextItemId));
    }
    if (!item) {
      item = toJS(store.activeItem);
    }
    if (item) {
      if (type === "sibling") {
        parent = item.parent;
        // one past it, so the new page is put right after it
        order = parseInt(item.order) + 1;
      } else if (type === "child") {
        parent = item.id;
        // find last child, or just be the 1st one.
        const childItem = toJS(await store.getLastChildItem(item.id));
        let tmp = null;
        if (childItem && (childItem.order || childItem.order === 0)) {
          tmp = childItem.order;
        }
        order = 0;
        if (tmp || tmp === 0) {
          order = parseInt(tmp) + 1;
        }
      } else if (type === "branch") {
        parent = null;
        order = 0;
      } else {
        // API invoked incorrectly
        parent = null;
        order = 0;
      }
    }
    if (title == "") {
      title = this.t.newPageDefaultTitle;
    }
    let payload = {
      node: {
        title: title,
        location: "",
        contents: contents,
      },
      order: order,
      parent: parent,
    };
    // haxcms is in charge of making the node from here
    this.dispatchEvent(
      new CustomEvent("haxcms-create-node", {
        bubbles: true,
        composed: true,
        cancelable: true,
        detail: {
          originalTarget: this,
          values: payload,
          keepOpen: !!(options && options.keepOpen),
        },
      }),
    );
  }

  // insert content based on the contents we read from a file
  // this will be under the active node
  /**
   * The heading an importer took out of a file as its page title, or ""
   * when the title only repeats the file's name.
   * @param {string} title the imported item's title
   * @param {string} fileName the file it came from
   * @returns {string}
   */
  _liftedHeading(title, fileName) {
    const text = typeof title === "string" ? title.trim() : "";
    if (!text) {
      return "";
    }
    const plain = (value) =>
      String(value || "")
        .replace(/\.[a-z0-9]+$/i, "")
        .replace(/[^a-z0-9]+/gi, " ")
        .trim()
        .toLowerCase();
    return plain(text) === plain(fileName) ? "" : text;
  }
  insertElementsFromContentBlob(content) {
    let addToEnd = false;
    let slot = false;
    // insert HTML needs to be editing the active page if its not in edit mode
    if (store.editMode === false) {
      store.editMode = true;
      addToEnd = true;
    } else if (this.activeNode && this.activeNode.hasAttribute("slot")) {
      // test for slot on insert attempt
      slot = this.activeNode.getAttribute("slot");
    }
    // security: content comes back from a microservice / import; parse it in
    // an inert document and run the full sanitizer (handlers, javascript:
    // URLs, srcdoc, <base>/<meta>, stray scripts) before anything is adopted
    // into the live page. The old removeBadJSEventAttributes pass ran after
    // the live innerHTML write, when <img onerror> had already fired.
    const div = globalThis.document.createElement("div");
    div.appendChild(sanitizeHTMLForImport(content));
    // the page's title is its one H1: a file's top heading ("# Title" in
    // Markdown, a Word title) comes in as a section heading, not dropped
    // and not a second H1 the page check flags
    div.querySelectorAll(":scope > h1").forEach((h1) => {
      const h2 = globalThis.document.createElement("h2");
      Array.from(h1.attributes).forEach((a) =>
        h2.setAttribute(a.name, a.value),
      );
      while (h1.firstChild) {
        h2.appendChild(h1.firstChild);
      }
      h1.replaceWith(h2);
    });
    const importedChildren = Array.from(div.children);

    // ensure we have a parent or we won't be able to insert beyond active and should just append to the bottom
    if (!addToEnd && this.activeNode && this.activeNode.parentNode) {
      for (let i = importedChildren.length - 1; i >= 0; i--) {
        if (slot) {
          importedChildren[i].setAttribute("slot", slot);
        }
        this.activeNode.parentNode.insertBefore(
          importedChildren[i],
          this.activeNode.nextSibling,
        );
      }
    } else {
      // give initial setup time to process since we forced it into edit mode to be here
      setTimeout(() => {
        for (let i = 0; i < importedChildren.length; i++) {
          HAXStore.activeHaxBody.appendChild(importedChildren[i]);
        }
        setTimeout(() => {
          HAXStore.activeHaxBody.scrollHere(this.activeNode);
          setTimeout(() => {
            HAXStore.activeHaxBody.scrollHere(this.activeNode);
          }, 500);
        }, 1000);
      }, 300);
    }
    HAXStore.toast(this.t.contentImported, 3000, { tone: "success" });
  }

  // insert URL w/ variations in method
  async insertUrl(input, mode) {
    if (store.editMode === false) {
      store.editMode = true;
    }
    if (mode) {
      const response = await MicroFrontendRegistry.call(
        "@core/websiteMetadata",
        {
          q: input,
        },
      );
      if (response.data && (response.data["og:title"] || response.data.title)) {
        let values = {
          title: response.data["og:title"] || response.data.title,
          source: input,
        };
        HAXStore.insertLogicFromValues(values, this);
      }
    }
  }

  // Generate a slug from title text
  generateSlugFromTitle(title) {
    return title
      .toLowerCase()
      .split(" ")
      .join("-")
      .replace(/[^0-9\-/a-z]/gi, "");
  }

  // Create page with title - method called by Merlin programs
  async createPageWithTitle(title, type, templateContent = null) {
    // When invoked from the create-page Merlin program, always prefer the
    // live Merlin input value so rapid typing + Enter uses the latest text.
    const SuperDaemonInstance =
      globalThis.SuperDaemonManager &&
      globalThis.SuperDaemonManager.requestAvailability();
    if (
      SuperDaemonInstance &&
      SuperDaemonInstance.programName === "create-page" &&
      SuperDaemonInstance.value &&
      SuperDaemonInstance.value.trim() !== ""
    ) {
      title = SuperDaemonInstance.value.trim();
    }

    let order = null;
    let parent = null;
    const item = toJS(store.activeItem);

    if (item) {
      if (type === "sibling") {
        parent = item.parent;
        order = parseInt(item.order) + 1;
      } else if (type === "child") {
        parent = item.id;
        // see if we have a last child of the current item
        let item2 = toJS(await store.getLastChildItem(item.id));
        order = 0;
        if (item2.order) {
          order = parseInt(item2.order) + 1;
        }
      } else if (type === "duplicate") {
        parent = item.parent;
        order = parseInt(item.order) + 1;
      }
    }

    const payload = {
      node: {
        title: title,
      },
      order: order,
      parent: parent,
      // Mark this as created by a Merlin program for auto-edit enhancement
      merlinCreated: true,
    };

    // For duplicate, add the duplicate flag
    if (type === "duplicate" && item) {
      payload.node.duplicate = item.id;
    }

    // If template content is provided, add it to the payload
    if (templateContent) {
      payload.node.contents = templateContent;
    }

    // Create the page
    this.dispatchEvent(
      new CustomEvent("haxcms-create-node", {
        bubbles: true,
        composed: true,
        cancelable: true,
        detail: {
          originalTarget: this,
          values: payload,
        },
      }),
    );

    // the editor says how it went once the backend has answered
    // ("Page created: ..."), so nothing here claims it worked yet

    // Close the daemon once the request is on its way
    SuperDaemonInstance.close();
  }

  // Move page under a new parent - method called by Move Page Merlin program
  async movePageUnderParent(pageId, newParentId) {
    if (!pageId) {
      store.toast(this.t.errorNoPageToMove, 3000, {
        fire: true,
        tone: "danger",
      });
      return;
    }

    // Get the page being moved
    const pageToMove = await store.findItem(pageId);
    if (!pageToMove) {
      store.toast(this.t.errorPageNotFound, 3000, {
        fire: true,
        tone: "danger",
      });
      return;
    }

    // Determine the new order (make it the last child of the new parent)
    let newOrder = 0;
    if (newParentId) {
      const lastChild = toJS(await store.getLastChildItem(newParentId));
      if (lastChild && (lastChild.order || lastChild.order === 0)) {
        newOrder = parseInt(lastChild.order) + 1;
      }
    } else {
      // Moving to root - find last root item
      const lastChild = toJS(await store.getLastChildItem(null));
      if (lastChild && (lastChild.order || lastChild.order === 0)) {
        newOrder = parseInt(lastChild.order) + 1;
      }
    }

    // Dispatch the save node details event with setParent operation
    // Match the structure used by other operations (moveUp, moveDown, indent, outdent)
    store.playSound("click");
    globalThis.dispatchEvent(
      new CustomEvent("haxcms-save-node-details", {
        bubbles: true,
        composed: true,
        cancelable: true,
        detail: {
          id: pageId,
          operation: "setParent",
          parent: newParentId,
          order: newOrder,
        },
      }),
    );

    // Provide user feedback
    const parentTitle = newParentId
      ? (await store.findItem(newParentId)).title
      : this.t.rootLevel;
    store.toast(
      this.t.pageMovedUnder.replace("{parent}", () => parentTitle),
      3000,
      {
        hat: "construction",
        walking: true,
      },
    );

    // Close the daemon
    SuperDaemonInstance.close();
  }

  constructor() {
    super();
    this.__winEvents = {
      "can-redo-changed": "_redoChanged",
      "can-undo-changed": "_undoChanged",
      "haxcms-open-theme-preview-program": "_openThemePreviewFromProgram",
      "haxcms-open-page-revisions": "_openPageRevisionsFromEvent",
      "haxcms-save-page-as-template": "_savePageAsTemplate",
      "haxcms-docx-import-items": "_openImportHierarchyFromEvent",
      "haxcms-outline-import-request": "_selectFileForHierarchyImport",
      "hax-drop-focus-event": "_expandSettingsPanel",
      popstate: "_adminRoutePopState",
      "simple-modal-breadcrumb-click": "_simpleModalBreadcrumbClick",
      "simple-modal-closed": "_simpleModalClosed",
      "simple-modal-opened": "_syncAdminDocked",
      "simple-modal-show": "_queueSyncAdminDocked",
      "super-daemon-close": "sdCloseEvent",
      "super-daemon-row-selected": "_merlinRowSelectedWhileDocked",
      "super-daemon-konami-code": "_konamiCodeActivated",
    };
    this.rpgWalk = false;
    enableServices(["core", "haxcms"]);
    this.konamiCodeActivated = false; // Track if cheat codes are unlocked
    this.rpgHat = "none";
    this.userAvatarCode = "";
    this.darkMode = false;
    this.__editText = "Edit";
    this.userMenuOpen = false;
    this.siteMenuOpen = false;
    this.adminDocked = false;
    this.__inertSiteBuilders = [];
    this.__menuHoverTimers = {};
    this.soundIcon = "";
    this.__disposer = this.__disposer || [];
    this.__currentAdminRoutePath = null;
    this.__themePreviewImporting = null;
    this.__appearancePreviewSelection = null;
    this.t = this.t || {};
    // defined up front since Merlin programs below read these while the
    // constructor is still running
    this.t = {
      ...this.t,
      uploadAFile: "Upload a file",
      createBlockFromLink: "Create block from Link",
      invalidUrlProvided: "Invalid URL provided",
      imageFromUrl: "Image from URL",
      linkAppliedToSelectedText: "Link applied to selected text!",
      urlProcessedSuccessfully: "URL processed successfully!",
      processing: "Processing",
      pageMediaUpdatedSuccessfully: "Page media updated successfully!",
      excelConvertedToTable: "Excel converted to table successfully!",
      excelConvertedToCsv: "Excel converted to CSV text!",
      errorConvertingExcelFile: "Error converting Excel file: {error}",
      unknownError: "That could not be done. Try again.",
      errorProcessingExcelFile: "Error processing Excel file: {error}",
      noValidItemsFoundInImportResponse:
        "No valid items found in import response.",
      newPageDefaultTitle: "New page",
      errorNoPageToMove: "Error: No page to move",
      errorPageNotFound: "Error: Page not found",
      rootLevel: "Root Level",
      pageMovedUnder: 'Page moved under "{parent}"',
      editThisPageToAdd: "Edit this page to add {term}",
      auditPageCheck: "Page check",
      auditFix: "Fix",
      auditCheck: "Check",
      auditOk: "Looks OK",
      auditSummaryFix: "{fix} to fix, {check} to check",
      auditSummaryCheck: "{check} to check",
      auditSummaryOk: "No known issues on this page",
      auditButtonLabel: "Page check: {summary}",
      auditChecking: "checking this page",
      auditOpenReport: "Open the Accessibility report",
      auditHeadingH1: "Extra h1: the page title is already the h1",
      auditHeadingSkip: "Heading skips a level ({from} to {to})",
      auditAltFix: "Image needs alt text",
      auditAltCheck: "Image alt text to review",
      auditAltOk: "Describes the image. Check it says what matters here.",
      auditAltEmptyHint:
        "No description. Describe the image, or mark it decorative if it adds nothing.",
      auditAltDecorative: "Marked decorative: screen readers skip it.",
      auditAltDecorativeWithAlt:
        "Marked decorative but has alt text: clear one or the other.",
      auditDecorativeImage: "Decorative image (no alt text needed)",
      auditMediaTitleMissing: "Media has no title",
      auditMediaTitleGeneric: "Media title is too general",
      auditMediaTitleOk: "Names the media for screen readers",
      auditMediaTitleMissingText:
        "Screen readers announce it with no name. Say what it shows.",
      auditMediaTitleGenericText:
        "Words like video or embed do not say what it is.",
      auditCaptions: "Video has no captions",
      auditCaptionsYoutube: "YouTube video: confirm it has captions",
      auditTableHeaders: "Table has no header cells",
      auditLinkName: "Link has no text",
      noResultsTry: "Try",
      noResultsTryWords: "page, structure, settings",
      // while editing, words the block and page commands answer
      noResultsTryWordsEditing: "heading, image, structure",
      pageBlockStructure: "Structure: blocks on this page",
      expectingToSeeAnOptionMerlinDidntProvide:
        "Expecting to see an option that isn't here?",
      flagItWithTheGoggles: "Put on the goggles and flag where you expected it",
      // no longer shown (suggestions come in through the goggles); kept
      // until the nightly translations drop it from every locale
      // (translated files may not have keys en lacks)
      makeASuggestionToImproveResults: "Make a suggestion to improve results",
      createAPage: "Create a page",
      pageTitlePlaceholder: "Page title",
      createNewPageTypeToName: "Create New Page (type a title to name it)",
      createTitleWithView: "Create {title} with view",
      createTitle: "Create {title}",
      duplicateCurrentPage: "Duplicate current page",
      duplicateCurrentPageRenameTo: "Duplicate current page, rename to {title}",
      copyOfTitle: "{title} (copy)",
      errorMessage: "Error: {error}",
      movePage: "Move Page",
      typeToFilterPages: "Type to filter pages",
      errorNoPageSelectedToMove: "Error: No page selected to move",
      moveToRootLevel: "Move to Root Level",
      noMatchingPagesFound: "No matching pages found",
      newSiblingPageFromType: "New Sibling Page from {type}",
      newChildPageFromType: "New Child Page from {type}",
      createOutlineFromType: "Create outline from {type}",
      insertTypeContentsInPage: "Insert {type} contents in Page",
      importFileContents: "Import the contents",
      importCsvAsTable: "Table you can edit",
      importCsvAsTableDesc: "Bring the rows onto this page as a table",
      importFileContentsDesc:
        "Turn the file into blocks you can edit on this page",
      embedTypeInPage: "Embed {type} in page",
      insertTypeInPage: "Insert {type} in page",
      insertTypeAsTable: "Insert {type} as table",
      insertTypeAsCsvText: "Insert {type} as CSV text",
      linkToTypeFile: "Link to {type} file",
      justUploadTypeFile: "Just Upload {type} file",
      embedSlideDeckInPage: "Embed slide deck in page",
      setAsTheMediaForTheActivePage: "Set as the media for the active page",
      pageCreatedNextToCurrent: "Page created next to current",
      pageCreatedUnderCurrent: "Page created under current",
      h1H2TagsCreateMenuPages: "H1,H2 tags create menu pages",
      contentConvertedToHtmlAndInserted:
        "Content converted to HTML and inserted",
      pdfEmbeddedInAFrameElement: "PDF embedded in a frame element",
      powerPointConvertedToSlideDeck:
        "PowerPoint converted to a slide-deck element",
      imageEmbeddedInPage: "Image embedded in page",
      imageSetAsPageMedia: "Image set as page media",
      videoEmbeddedInPage: "Video embedded in page",
      audioEmbeddedInPage: "Audio embedded in page",
      spreadsheetConvertedToHtmlTable: "Spreadsheet converted to HTML table",
      spreadsheetConvertedToCsvText: "Spreadsheet converted to CSV text",
      fileUploadedAndLinkedTo: "File uploaded and linked to",
      fileUploadedForLaterUse: "File uploaded for later use",
      watchMerlinWorkHisMagic: "Watch the Future Traveler get to work!",
      youtubeVideoEmbeddedInPage: "YouTube video embedded in page",
      kalturaMediaEmbeddedInPage: "Kaltura media embedded in page",
      imageFromUrlEmbeddedInPage: "Image from URL embedded in page",
      pdfDocumentEmbeddedInPage: "PDF document embedded in page",
      richLinkWithPreviewInserted: "Rich link with preview inserted",
      simpleHyperlinkInserted: "Simple hyperlink inserted",
      haxAutomaticallyDetectsBestElementType:
        "HAX automatically detects best element type",
      urlAppliedAsLinkToSelectedText: "URL applied as link to selected text",
      enterAnyUrlToSeeProcessingOptions:
        "Enter any URL to see processing options",
      embedYoutubeVideo: "Embed YouTube Video",
      embedKalturaMedia: "Embed Kaltura Media",
      insertImageFromUrl: "Insert Image from URL",
      embedPdfDocument: "Embed PDF Document",
      embedVideo: "Embed Video",
      insertAsRichLink: "Insert as Rich Link",
      insertAsSimpleLink: "Insert as Simple Link",
      useHaxDefaultProcessing: "Use HAX Default Processing",
      applyLinkToSelectedText: 'Apply Link to Selected Text: "{text}"',
      pasteUrlInSearchBoxAboveAndPressEnter:
        "Paste URL in search box above and press Enter",
      userMenuFor: "User menu for {name}",
      myLearning: "My Learning",
      mySettings: "My Settings",
      toggleSoundEffectsOff: "Toggle sound effects off",
      toggleSoundEffectsOn: "Toggle sound effects on",
      soundEffects: "Sound effects",
      soundOffToast: "Sound off.. hey.. HELLO!?!",
      soundOnToast: "Can you hear me now? Good.",
      adminSection: "Site Settings: {section}",
      appearance: "Appearance",
      themePreview: "Theme Preview",
      details: "Details",
      editor: "Editor",
      features: "Features",
      plugins: "Plugins",
      importExport: "Import / Export",
      darkModeToggle: "Dark Mode Toggle",
      soundToggle: "Sound Toggle",
      loadComponentSchema: "Load component schema",
      editThisPage: "Edit this page",
      createANewPage: "Create a new page",
      editSiteOutline: "Edit site structure",
      accessibilityReview: "Accessibility",
      deleteThisPage: "Delete this page",
      publishOrUnpublishThisPage: "Publish or unpublish this page",
      pageLockedCannotChange:
        "This page is locked. Unlock it before changing it.",
      changeSiteSettings: "Change site settings",
      dontShowThisWelcomeAgain: "Don't show this welcome again",
      showGettingStartedTasks: "Show getting started tasks",
      unlockAllThemes: "Unlock all themes",
      pageDataFormats: "Page data formats",
      switchToAnotherSite: "Switch to another site",
      printOptions: "Print options",
      exportThisPage: "Export this page",
      exportThisSite: "Export this site",
      preview: "Preview",
      userPreview: "User preview",
      visitorAndDevicePreview: "Visitor and Device Preview",
      previewDescription:
        "See this site as a visitor would, on the device you pick, without logging out",
      uxStudy: "UX study recording",
      uxStudyStart: "Start UX study recording",
      uxStudyStartFor: "Start UX study for {participant}",
      uxStudyStartDescription:
        "Type a participant code (no names) before choosing, then use the site as normal",
      uxStudyMarkAs: "Mark task: {label}",
      uxStudyMarkHint: "Type a task name to mark it",
      uxStudyRecording: "Recording UX study",
      uxStudyMark: "Mark task",
      uxStudyMarkPrompt: "Task or note",
      uxStudyStopAndExport: "Stop and export",
      uxStudyStarted:
        "UX study recording started. Nothing leaves this browser until you export it.",
      uxStudyExported: "UX study saved as {file}",
      uxStudyNotRecording: "No UX study is recording",
      renameThisPage: "Rename this page",
      updatePageDescription: "Update page description",
      renameThisSite: "Rename this site",
      updateSiteDescription: "Update site description",
      saveSiteTitleValue: "Save site title: {title}",
      saveSiteDescriptionValue: "Save site description: {description}",
      updateSiteIcon: "Update site icon",
      updateSiteBanner: "Update site banner",
      updateSiteBannerAlt: "Update banner alt text",
      searchSiteImagesOrAddress: "Search site images or type a web address",
      enterNewAltText: "Enter new alt text",
      useAsSiteBanner: "Use {name} as the site banner",
      saveSiteBannerValue: "Save site banner: {image}",
      removeSiteBanner: "Remove the site banner",
      noSiteImagesFound:
        "No images in this site's files match. Type a web address to use one.",
      saveSiteBannerAltValue: "Save banner alt text: {alt}",
      saveSiteBannerAltEmpty: "Save an empty alt text (decorative banner)",
      noSiteBanner:
        "This site has no banner yet. Add one with Update site banner.",
      updatePageUrlSlug: "Change address",
      updatePageTags: "Update page tags",
      updatePageIcon: "Update page icon",
      viewPageRevisions: "View page revisions",
      openAPageInThisSite: "Open a page in this site",
      shareCurrentPageLink: "Share current page link",
      insertALinkToAPage: "Insert a link to a page",
      viewKeyboardShortcuts: "View keyboard shortcuts",
      enterNewTitle: "Enter new title",
      enterNewDescription: "Enter new description",
      enterNewSlug: "Type a new address",
      enterTagsSeparatedByCommas: "Enter tags separated by commas",
      typeToSearchIconsByName: "Type to search icons by name",
      openRevisionHistoryForCurrentPage:
        "Open revision history for the current page",
      noActivePageSelected: "No active page selected",
      noActivePage: "No active page",
      openRevisionsFor: "Open revisions for {title}",
      currentPageLower: "current page",
      allThemesUnlockedSpeech:
        "All terrible, hidden and legacy themes unlocked. You must choose, but choose wisely.",
      gettingStartedPickTask: "Getting started: pick a task",
      welcomeProgramDismissed:
        "Welcome program dismissed. You can always open search and commands by pressing Alt+Shift or clicking the search bar.",
      noActivePageFound: "No active page found",
      noActivePageFoundToShare: "No active page found to share",
      linkCopiedFor: "Link copied for {title}",
      unableToCopyAutomatically:
        "Unable to copy automatically. Open search and commands to view the share link.",
      shortcutSavePageAndExitEditMode: "Save page and exit edit mode",
      shortcutEnterEditMode: "Enter edit mode",
      shortcutCancelEditing: "Cancel editing",
      shortcutOpenUserMenu: "Open user menu",
      shortcutViewSource: "View source",
      shortcutPageStructure: "Page structure",
      shortcutBlocksBrowser: "Blocks browser",
      shortcutConfigurePanel: "Configure panel",
      shortcutSiteSettingsMenu: "Site Settings menu",
      shortcutAddPage: "Add page",
      shortcutPageActions: "Page actions",
      shortcutSiteOutlineActions: "Site outline actions",
      shortcutModeEditing: "Editing",
      shortcutModeViewing: "Viewing",
      shortcutModeAnyMode: "Any mode",
      shortcutModeNow: "now",
      shortcutJumpBetweenTextAndTray:
        "Jump between text editing and tray options",
      pageLockedCannotEdit:
        "This page is locked. Click the lock button to unlock it before editing.",
      saveBeforeLeavingSourceEditor: "Save before leaving source editor?",
      admin: "Admin",
      revisions: "Revisions",
      pageRevisions: "Page revisions",
      pageRevisionsFor: "Page revisions — {title}",
      pageHistory: "Page history",
      ok: "OK",
      discardUnsavedChanges: "Discard unsaved changes?",
      thisPage: "This page",
      deletePageToTrashMessage:
        '"{title}" goes to the Trash. You can restore it from Site Settings, Content, Trash for 30 days.',
      deletePageSubPagesMoveUp:
        "Its {count} sub-pages stay and move up a level.",
      deleteThisPageTitle: "Delete this page?",
      enterTitleForDuplicatedPage: "Enter title for duplicated page:",
      duplicatePageTitle: "Duplicate page",
      myTemplates: "My templates",
      thisSiteTemplates: "This site",
      demoTemplates: "This demo",
      savePageAsTemplate: "Save this page as a template",
      templatesSiteUnavailable: "The site didn't answer",
      templatesUnavailable: "Templates can't be saved on this site",
      duplicateAction: "Duplicate",
      newPageTitle: "Title",
      importFromUrlTitle: "Import from a URL",
      urlLabel: "URL",
      titleCopy: "{title} (copy)",
      importLabel: "Import",
      pasteUrlToImport: "Paste URL to import:",
      cheatCodesUnlocked:
        "🎮 Cheat codes unlocked! Check search and commands for new programs.",
      failedToUnlockCheatCodes: "🎮 Failed to unlock cheat codes",
      cheatCodes: "Cheat codes (↑↑↓↓←→←→ B A)",
      cheatCodesDescription:
        "Unlock silly extras. Or type up up down down left right left right B A anywhere, even with search open.",
      platformSettings: "Platform settings",
      selectFileEllipsis: "Select file..",
    };
    this._configureWasFocused = false; // Track toggle state for Ctrl+Shift+5
    this.__themePreviewReady = false;
    this.themePreviewOpen = false;
    this.themePreviewCollapsed = false;

    // default sub-contexts for Merlin before platform filtering
    this.platformContexts = {
      cms: ["addPage", "admin"],
      global: ["uploadMedia", "community"],
    };
    // track if site editor is using the initial version of platformConfig
    this.__initialPlatformConfig = true;
    this.__dragCounter = 0;

    // allow commands to go through at any time
    // hax-store default is only when editor is open to avoid conflicts w/ other UX
    SuperDaemonInstance.allowedCallback = () => {
      return true;
    };
    SuperDaemonInstance.keyHandlerCallback = () => {
      const merlin = this.shadowRoot.querySelector("#merlin");
      store.playSound("click");
      // modal shouldn't be possible but just in-case
      if (merlin.getAttribute("data-event") === "super-daemon-modal") {
        HAXStore.haxTray.collapsed = false;
      } else {
        SuperDaemonInstance.mini = true;
        SuperDaemonInstance.wand = true;
        SuperDaemonInstance.activeNode =
          this.shadowRoot.querySelector("#merlin");
      }
      SuperDaemonInstance.runProgram("", "*");
      return true;
    };
    // nothing found: the goggles' Flag lens, to point at where the option
    // was expected. A real link (?goggles=flag) so it works by keyboard and
    // middle click too; a plain click puts them on right here.
    SuperDaemonInstance.noResultsSlot = (term) => {
      // Never a blank list (haxtheweb/issues#3436): content searches while
      // viewing point at edit mode, where blocks live, and a few searches
      // that do match are offered to try
      const typed = String(term || "").trim();
      const inProgram = !!SuperDaemonInstance.programName;
      const editToAdd =
        typed !== "" &&
        !inProgram &&
        !this.editMode &&
        this.pageAllowed &&
        store.platformAllows("addBlock");
      const tryWords = inProgram
        ? []
        : String(
            (this.editMode
              ? this.t.noResultsTryWordsEditing
              : this.t.noResultsTryWords) || "",
          )
            .split(",")
            .map((w) => w.trim())
            .filter((w) => w !== "" && w.toLowerCase() !== typed.toLowerCase());
      return html`${
          editToAdd
            ? html`<div class="no-results-actions">
                <simple-toolbar-button
                  icon="hax:page-edit"
                  show-text-label
                  label="${this.t.editThisPageToAdd.replace(
                    "{term}",
                    () => typed,
                  )}"
                  @click="${() => this._editAndSearchBlocks(typed)}"
                ></simple-toolbar-button>
              </div>`
            : ``
        }${
          tryWords.length
            ? html`<div class="no-results-actions">
                <span>${this.t.noResultsTry}</span>
                ${tryWords.map(
                  (word) =>
                    html`<simple-toolbar-button
                      icon="icons:search"
                      show-text-label
                      label="${word}"
                      @click="${() => SuperDaemonInstance.setSearch(word)}"
                    ></simple-toolbar-button>`,
                )}
              </div>`
            : ``
        }
        <div class="no-results">
          ${this.t.expectingToSeeAnOptionMerlinDidntProvide}
        </div>
        <a
          href="${this._gogglesLinkHref("flag")}"
          @click="${this._flagMissingOption}"
          >${this.t.flagItWithTheGoggles}</a
        >`;
    };
    SuperDaemonInstance.appendContext("CMS");
    this.platformContexts.global.forEach((item) =>
      SuperDaemonInstance.appendContext(item),
    );
    // Unified page creation program
    SuperDaemonInstance.defineOption({
      i18n: {
        context: this,
        title: "createAPage",
        "value.placeholder": "pageTitlePlaceholder",
      },
      title: this.t.createAPage,
      icon: "hax:add-page",
      priority: -2000,
      tags: ["page", "add", "create", "new", "CMS"],
      // Links this Merlin option to the Ctrl+Shift+9 (cms-add-page) binding
      // registered in _registerKeyboardShortcuts via the shared shortcut
      // registry so the row renders the shortcut chip.
      shortcut: "cms-add-page",
      eventName: "super-daemon-run-program",
      path: "CMS/action/add/page",
      context: "addPage",
      value: {
        name: "create-page",
        machineName: "create-page",
        placeholder: this.t.pageTitlePlaceholder,
        program: async (input, values) => {
          // Get reference to site editor UI regardless of how program was accessed
          const siteEditorUI =
            globalThis.document.querySelector("haxcms-site-editor-ui") || this;
          const currentItem = toJS(store.activeItem);
          const createType = values && values.type ? values.type : "sibling";
          const templateContent =
            values && values.templateContent ? values.templateContent : null;

          // Every option shows from the start, empty field or not, so the
          // list never changes shape as you type: typing only names them.
          // Empty, each option says it takes the title you type; with a
          // title, each option says what it will be called.
          const typed = input ? input.trim() : "";
          // an untitled page gets the same default every surface stores
          // ("New page"), so a blank title reads the same wherever it came from
          const title = typed || this.t.newPageDefaultTitle;
          try {
            const results = [];

            // blank page first
            let blankTitle = this.t.createNewPageTypeToName;
            if (typed) {
              blankTitle = templateContent
                ? this.t.createTitleWithView.replace("{title}", () => typed)
                : this.t.createTitle.replace("{title}", () => typed);
            }
            results.push({
              title: blankTitle,
              icon: "hax:add-page",
              tags: ["page", "blank", "create"],
              value: {
                target: siteEditorUI,
                method: "createPageWithTitle",
                args: [title, createType, templateContent],
              },
              eventName: "super-daemon-element-method",
              path: "CMS/action/create/page/blank",
            });

            // duplicate the current page, renamed to the typed title (or
            // kept as a copy of the current title when nothing is typed)
            if (currentItem) {
              results.push({
                title: typed
                  ? this.t.duplicateCurrentPageRenameTo.replace(
                      "{title}",
                      () => typed,
                    )
                  : this.t.duplicateCurrentPage,
                icon: "hax:duplicate",
                tags: ["page", "duplicate", "create"],
                value: {
                  target: siteEditorUI,
                  method: "createPageWithTitle",
                  args: [
                    typed ||
                      this.t.copyOfTitle.replace(
                        "{title}",
                        () => currentItem.title,
                      ),
                    "duplicate",
                  ],
                },
                eventName: "super-daemon-element-method",
                path: "CMS/action/create/page/duplicate",
              });
            }

            return results;
          } catch (error) {
            console.error("Error in create-page program:", error);
            return [
              {
                title: this.t.errorMessage.replace(
                  "{error}",
                  () => error.message,
                ),
                icon: "icons:error",
                tags: ["error"],
                value: { disabled: true },
                eventName: "disabled",
                path: "Error occurred",
              },
            ];
          }
        },
      },
    });

    // Move Page program
    SuperDaemonInstance.defineOption({
      i18n: {
        context: this,
        title: "movePage",
        "value.placeholder": "typeToFilterPages",
      },
      title: this.t.movePage,
      icon: "icons:open-with",
      priority: 0,
      tags: ["page", "move", "relocate", "parent", "CMS"],
      eventName: "super-daemon-run-program",
      path: "CMS/action/move/page",
      context: ["CMS"],
      value: {
        name: "move-page",
        machineName: "move-page",
        placeholder: this.t.typeToFilterPages,
        program: async (input, values) => {
          // Get pageId from values or fall back to active item
          const pageId =
            values.pageId || (store.activeItem ? store.activeItem.id : null);
          if (!pageId) {
            return [
              {
                title: this.t.errorNoPageSelectedToMove,
                icon: "icons:error",
                tags: ["error"],
                value: { disabled: true },
                eventName: "disabled",
                path: "Error occurred",
              },
            ];
          }

          // Get the page being moved
          const pageToMove = await store.findItem(pageId);
          if (!pageToMove) {
            return [
              {
                title: this.t.errorPageNotFound,
                icon: "icons:error",
                tags: ["error"],
                value: { disabled: true },
                eventName: "disabled",
                path: "Error occurred",
              },
            ];
          }

          // Get all pages in the site
          const itemManifest = store.getManifestItems(true);
          const results = [];

          // Filter search input
          const searchTerm = input ? input.toLowerCase().trim() : "";

          // Add option to move to root level
          if (
            !searchTerm ||
            searchTerm.includes("root") ||
            searchTerm.includes("top") ||
            searchTerm.includes("level")
          ) {
            results.push({
              title: this.t.moveToRootLevel,
              icon: "hax:site-map",
              tags: ["root", "top", "level"],
              value: {
                target: globalThis.document.querySelector(
                  "haxcms-site-editor-ui",
                ),
                method: "movePageUnderParent",
                args: [pageId, null],
              },
              eventName: "super-daemon-element-method",
              path: "CMS/action/move/page/root",
            });
          }

          // Filter and display pages as potential parents
          itemManifest.forEach((item) => {
            // Don't allow moving under itself or its children
            if (item.id === pageId) {
              return;
            }

            // Check if this item is a child of the page being moved
            let isChild = false;
            let checkItem = item;
            while (checkItem && checkItem.parent) {
              if (checkItem.parent === pageId) {
                isChild = true;
                break;
              }
              checkItem = itemManifest.find((i) => i.id === checkItem.parent);
            }
            if (isChild) {
              return;
            }

            // Apply search filter
            if (searchTerm && !item.title.toLowerCase().includes(searchTerm)) {
              return;
            }

            // Calculate indentation to show hierarchy
            let itemBuilder = item;
            let distance = "";
            while (itemBuilder && itemBuilder.parent != null) {
              itemBuilder = itemManifest.find(
                (i) => i.id === itemBuilder.parent,
              );
              if (itemBuilder) {
                distance = "--" + distance;
              }
            }

            results.push({
              title: `${distance}${distance ? " " : ""}${item.title}`,
              icon: "hax:add-child-page",
              tags: ["move", "parent"],
              value: {
                target: globalThis.document.querySelector(
                  "haxcms-site-editor-ui",
                ),
                method: "movePageUnderParent",
                args: [pageId, item.id],
              },
              eventName: "super-daemon-element-method",
              path: `CMS/action/move/page/${item.id}`,
            });
          });

          if (results.length === 0) {
            return [
              {
                title: this.t.noMatchingPagesFound,
                icon: "icons:search",
                tags: ["empty"],
                value: { disabled: true },
                eventName: "disabled",
                path: "No results",
              },
            ];
          }

          return results;
        },
      },
    });

    SuperDaemonInstance.defineOption({
      i18n: {
        context: this,
        title: "uploadAFile",
        "value.name": "uploadAFile",
      },
      title: this.t.uploadAFile,
      icon: "icons:file-upload",
      priority: -10000,
      tags: ["Agent", "help", "merlin"],
      eventName: "super-daemon-run-program",
      path: "HAX/agent",
      context: "uploadMedia",
      inline: true,
      value: {
        name: this.t.uploadAFile,
        machineName: "hax-agent",
        program: async (input, values) => {
          const usAction = toJS(UserScaffoldInstance.action);
          const usMemory = toJS(UserScaffoldInstance.memory);
          const usData = toJS(UserScaffoldInstance.data);
          let results = [];
          // file selected, so we are looping back around
          if (values.operation === "file-selected") {
            switch (values.type) {
              case "pdf":
              case "md":
              case "markdown":
              case "docx":
              case "doc":
              case "odt":
              case "pptx":
              case "odp":
              case "txt":
              case "html":
              case "htm":
                // only show options to make new content if we are NOT in edit mode
                if (!usMemory.editMode) {
                  results.push({
                    title: this.t.newSiblingPageFromType.replace(
                      "{type}",
                      () => values.type,
                    ),
                    icon: "hax:add-page",
                    tags: ["agent"],
                    value: {
                      target: this,
                      method: "processFileContentsBasedOnUserDesire",
                      args: [values, "create-sibling"],
                    },
                    eventName: "super-daemon-element-method",
                    path: this.t.pageCreatedNextToCurrent,
                  });
                  results.push({
                    title: this.t.newChildPageFromType.replace(
                      "{type}",
                      () => values.type,
                    ),
                    icon: "hax:add-child-page",
                    tags: ["agent"],
                    value: {
                      target: this,
                      method: "processFileContentsBasedOnUserDesire",
                      args: [values, "create-child"],
                    },
                    eventName: "super-daemon-element-method",
                    path: this.t.pageCreatedUnderCurrent,
                  });
                  if (
                    [
                      "docx",
                      "doc",
                      "odt",
                      "pdf",
                      "pptx",
                      "odp",
                      "md",
                      "markdown",
                      "txt",
                      "html",
                      "htm",
                    ].includes(values.type)
                  ) {
                    results.push({
                      title: this.t.createOutlineFromType.replace(
                        "{type}",
                        () => values.type,
                      ),
                      icon: "hax:site-map",
                      tags: ["agent"],
                      value: {
                        target: this,
                        method: "processFileContentsBasedOnUserDesire",
                        args: [values, "create-branch"],
                      },
                      eventName: "super-daemon-element-method",
                      path: this.t.h1H2TagsCreateMenuPages,
                    });
                  }
                }
                results.push({
                  title: this.t.insertTypeContentsInPage.replace(
                    "{type}",
                    () => values.type,
                  ),
                  icon: "hax:html-code",
                  tags: ["agent"],
                  value: {
                    target: this,
                    method: "processFileContentsBasedOnUserDesire",
                    args: [values, "insert-html"],
                  },
                  eventName: "super-daemon-element-method",
                  path: this.t.contentConvertedToHtmlAndInserted,
                });
                if (values.type === "pdf") {
                  results.push({
                    title: this.t.embedTypeInPage.replace(
                      "{type}",
                      () => values.type,
                    ),
                    icon: "hax:file-pdf",
                    tags: ["agent"],
                    value: {
                      target: this,
                      method: "processFileContentsBasedOnUserDesire",
                      args: [values, "insert-file", "pdf"],
                    },
                    eventName: "super-daemon-element-method",
                    path: this.t.pdfEmbeddedInAFrameElement,
                  });
                }
                if (values.type === "pptx") {
                  // surface this as the top option since it's the most
                  // common desire when uploading a pptx via Merlin
                  results.unshift({
                    title: this.t.embedSlideDeckInPage,
                    icon: "image:slideshow",
                    tags: ["agent"],
                    value: {
                      target: this,
                      method: "processFileContentsBasedOnUserDesire",
                      args: [values, "insert-file", "pptx"],
                    },
                    eventName: "super-daemon-element-method",
                    path: this.t.powerPointConvertedToSlideDeck,
                  });
                }
                break;
              case "png":
              case "jpeg":
              case "gif":
              case "jpg":
              case "webp":
                results.push({
                  title: this.t.insertTypeInPage.replace(
                    "{type}",
                    () => values.type,
                  ),
                  icon: "editor:insert-photo",
                  tags: ["agent"],
                  value: {
                    target: this,
                    method: "processFileContentsBasedOnUserDesire",
                    args: [values, "insert-file", "image"],
                  },
                  eventName: "super-daemon-element-method",
                  path: this.t.imageEmbeddedInPage,
                });
                results.push({
                  title: this.t.setAsTheMediaForTheActivePage,
                  icon: "image:photo-library",
                  tags: ["agent"],
                  value: {
                    target: this,
                    method: "processFileContentsBasedOnUserDesire",
                    args: [values, "set-page-media", "image"],
                  },
                  eventName: "super-daemon-element-method",
                  path: this.t.imageSetAsPageMedia,
                });
                break;
              case "mp4":
              case "webm":
              case "mov":
                results.push({
                  title: this.t.insertTypeInPage.replace(
                    "{type}",
                    () => values.type,
                  ),
                  icon: "av:play-circle-filled",
                  tags: ["agent"],
                  value: {
                    target: this,
                    method: "processFileContentsBasedOnUserDesire",
                    args: [values, "insert-file", "video"],
                  },
                  eventName: "super-daemon-element-method",
                  path: this.t.videoEmbeddedInPage,
                });
                break;
              case "midi":
              case "mid":
              case "mp3":
                results.push({
                  title: this.t.insertTypeInPage.replace(
                    "{type}",
                    () => values.type,
                  ),
                  icon: "av:volume-up",
                  tags: ["agent"],
                  value: {
                    target: this,
                    method: "processFileContentsBasedOnUserDesire",
                    args: [values, "insert-file", "audio"],
                  },
                  eventName: "super-daemon-element-method",
                  path: this.t.audioEmbeddedInPage,
                });
                break;
              case "xlsx":
              case "xls":
              case "ods":
                results.push({
                  title: this.t.insertTypeAsTable.replace(
                    "{type}",
                    () => values.type,
                  ),
                  icon: "editor:border-all",
                  tags: ["agent"],
                  value: {
                    target: this,
                    method: "processFileContentsBasedOnUserDesire",
                    args: [values, "insert-table"],
                  },
                  eventName: "super-daemon-element-method",
                  path: this.t.spreadsheetConvertedToHtmlTable,
                });
                results.push({
                  title: this.t.insertTypeAsCsvText.replace(
                    "{type}",
                    () => values.type,
                  ),
                  icon: "icons:code",
                  tags: ["agent"],
                  value: {
                    target: this,
                    method: "processFileContentsBasedOnUserDesire",
                    args: [values, "insert-csv"],
                  },
                  eventName: "super-daemon-element-method",
                  path: this.t.spreadsheetConvertedToCsvText,
                });
                break;
              default:
                // go run the hax hooks to see if any web components supply
                // a way of handling material that is of that file type
                break;
            }
            results.push({
              title: this.t.linkToTypeFile.replace("{type}", () => values.type),
              icon: "editor:insert-link",
              tags: ["agent"],
              value: {
                target: this,
                method: "processFileContentsBasedOnUserDesire",
                args: [values, "link", "link"],
              },
              eventName: "super-daemon-element-method",
              path: this.t.fileUploadedAndLinkedTo,
            });
            results.push({
              title: this.t.justUploadTypeFile.replace(
                "{type}",
                () => values.type,
              ),
              icon: "file-upload",
              tags: ["agent"],
              value: {
                target: this,
                method: "processFileContentsBasedOnUserDesire",
                args: [values, "upload", "upload-only"],
              },
              eventName: "super-daemon-element-method",
              path: this.t.fileUploadedForLaterUse,
            });
          } else if (usAction.type === "drop" && values.type === "drop") {
            const file = usData.file;
            const contents = await file.text();
            let tmp = file.name.split(".");
            let type = "";
            // don't assume there is a file extension
            if (tmp.length > 1) {
              type = tmp.pop().toLowerCase();
            }
            // wand hands off for next part now that we've got a file selected
            SuperDaemonInstance.waveWand(
              [
                "",
                "/",
                {
                  operation: "file-selected",
                  contents: contents,
                  data: file,
                  type: type,
                },
                "hax-agent",
                this.t.uploadAFile,
              ],
              this.shadowRoot.querySelector("#merlin"),
              "coin2",
            );
          }
          // default actions when we have no context
          else {
            results = [
              {
                title: this.t.selectFileEllipsis,
                icon: "folder-open",
                tags: ["agent"],
                value: {
                  target: this,
                  method: "selectFileToProcess",
                  args: [],
                },
                eventName: "super-daemon-element-method",
                path: this.t.watchMerlinWorkHisMagic,
              },
            ];
            // this forces it to just happen
            // and can be disabled later if we obtain different magic file operations
            this.selectFileToProcess();
            /*
            results = [
              {
                title: "URL with page title",
                icon: "hax:hax2022",
                tags: ["agent"],
                value: {
                  target: this,
                  method: "insertUrl",
                  args: [input, true],
                },
                eventName: "super-daemon-element-method",
                path: "HAX/agent/insert",
              },
              {
                title: "Insert url alone",
                icon: "hax:hax2022",
                tags: ["agent"],
                value: {
                  target: this,
                  method: "insertUrl",
                  args: [input, false],
                },
                eventName: "super-daemon-element-method",
                path: "HAX/agent/insert",
              },
            ];
            */
          }
          return results;
        },
      },
    });

    // Add Magic Link Wand program
    SuperDaemonInstance.defineOption({
      i18n: {
        context: this,
        title: "createBlockFromLink",
        "value.name": "createBlockFromLink",
      },
      title: this.t.createBlockFromLink,
      icon: "editor:insert-link",
      // after Create a page (-2000) and Edit (-1500): what most people do
      // first comes first
      priority: -1000,
      tags: ["Agent", "help", "merlin", "url", "link"],
      eventName: "super-daemon-run-program",
      path: "CMS/action/link-agent",
      context: ["CMS"],
      inline: true,
      value: {
        name: this.t.createBlockFromLink,
        machineName: "hax-link-agent",
        program: async (input, values) => {
          const usAction = toJS(UserScaffoldInstance.action);
          toJS(UserScaffoldInstance.memory);
          const usData = toJS(UserScaffoldInstance.data);
          let results = [];

          // URL selected/entered, so we are processing it
          if (values.operation === "url-selected") {
            const url = values.url;
            const urlType = this.detectUrlType(url);

            switch (urlType) {
              case "youtube":
                results.push({
                  title: this.t.embedYoutubeVideo,
                  icon: "av:play-circle-filled",
                  tags: ["agent", "video"],
                  value: {
                    target: this,
                    method: "processUrlContentsBasedOnUserDesire",
                    args: [values, "embed-youtube"],
                  },
                  eventName: "super-daemon-element-method",
                  path: this.t.youtubeVideoEmbeddedInPage,
                });
                break;

              case "kaltura":
                results.push({
                  title: this.t.embedKalturaMedia,
                  icon: "av:play-circle-filled",
                  tags: ["agent", "video", "kaltura", "mediaspace"],
                  value: {
                    target: this,
                    method: "processUrlContentsBasedOnUserDesire",
                    args: [values, "embed-kaltura"],
                  },
                  eventName: "super-daemon-element-method",
                  path: this.t.kalturaMediaEmbeddedInPage,
                });
                break;

              case "image":
                results.push({
                  title: this.t.insertImageFromUrl,
                  icon: "editor:insert-photo",
                  tags: ["agent", "image"],
                  value: {
                    target: this,
                    method: "processUrlContentsBasedOnUserDesire",
                    args: [values, "insert-image"],
                  },
                  eventName: "super-daemon-element-method",
                  path: this.t.imageFromUrlEmbeddedInPage,
                });
                break;

              case "pdf":
                results.push({
                  title: this.t.embedPdfDocument,
                  icon: "hax:file-pdf",
                  tags: ["agent", "document"],
                  value: {
                    target: this,
                    method: "processUrlContentsBasedOnUserDesire",
                    args: [values, "embed-pdf"],
                  },
                  eventName: "super-daemon-element-method",
                  path: this.t.pdfDocumentEmbeddedInPage,
                });
                break;

              case "video":
                results.push({
                  title: this.t.embedVideo,
                  icon: "av:videocam",
                  tags: ["agent", "video"],
                  value: {
                    target: this,
                    method: "processUrlContentsBasedOnUserDesire",
                    args: [values, "embed-video"],
                  },
                  eventName: "super-daemon-element-method",
                  path: this.t.videoEmbeddedInPage,
                });
                break;

              default:
                // Generic URL handling
                results.push({
                  title: this.t.insertAsRichLink,
                  icon: "editor:insert-link",
                  tags: ["agent", "link"],
                  value: {
                    target: this,
                    method: "processUrlContentsBasedOnUserDesire",
                    args: [values, "insert-rich-link"],
                  },
                  eventName: "super-daemon-element-method",
                  path: this.t.richLinkWithPreviewInserted,
                });
                break;
            }

            // Always provide option to insert as simple link
            results.push({
              title: this.t.insertAsSimpleLink,
              icon: "editor:insert-link",
              tags: ["agent", "link"],
              value: {
                target: this,
                method: "processUrlContentsBasedOnUserDesire",
                args: [values, "insert-simple-link"],
              },
              eventName: "super-daemon-element-method",
              path: this.t.simpleHyperlinkInserted,
            });

            // Add HAX default processing option for compatibility with existing behavior
            results.push({
              title: this.t.useHaxDefaultProcessing,
              icon: "hax:hax2022",
              tags: ["agent", "hax", "auto"],
              value: {
                target: this,
                method: "processUrlContentsBasedOnUserDesire",
                args: [values, "hax-default"],
              },
              eventName: "super-daemon-element-method",
              path: this.t.haxAutomaticallyDetectsBestElementType,
            });

            // Add option to apply link to selected text if there's a selection
            const sel = globalThis.getSelection && globalThis.getSelection();
            if (sel && !sel.isCollapsed && sel.toString().trim()) {
              results.push({
                title: this.t.applyLinkToSelectedText.replace(
                  "{text}",
                  () =>
                    `${sel.toString().trim().substring(0, 30)}${sel.toString().trim().length > 30 ? "..." : ""}`,
                ),
                icon: "editor:format-color-text",
                tags: ["agent", "link", "selection"],
                value: {
                  target: this,
                  method: "processUrlContentsBasedOnUserDesire",
                  args: [values, "apply-to-selected-text"],
                },
                eventName: "super-daemon-element-method",
                path: this.t.urlAppliedAsLinkToSelectedText,
              });
            }
          } else if (usAction.type === "paste" && values.type === "paste") {
            // Handle paste detection
            const pastedText = usData.text;
            if (this.isValidUrl(pastedText)) {
              // wand hands off for next part now that we've got a URL detected
              SuperDaemonInstance.waveWand(
                [
                  "",
                  "/",
                  {
                    operation: "url-selected",
                    url: pastedText.trim(),
                    data: pastedText,
                  },
                  "hax-link-agent",
                  this.t.createBlockFromLink,
                ],
                this.shadowRoot.querySelector("#merlin"),
                "coin2",
              );
            }
          } else {
            // Check if user entered a URL in the search input
            if (input && this.isValidUrl(input.trim())) {
              // Process the URL directly from input
              this.processUrlFromInput(input);
              return [];
            }
            // Default actions when we have no context - just show instructions
            results = [
              {
                title: this.t.pasteUrlInSearchBoxAboveAndPressEnter,
                icon: "editor:insert-link",
                tags: ["agent", "link", "instruction"],
                value: {},
                eventName: "super-daemon-noop",
                path: this.t.enterAnyUrlToSeeProcessingOptions,
              },
            ];
          }
          return results;
        },
      },
    });
    if (HAXStore.ready) {
      // links need to be given support for internal linkage updates on the form
      if (!HAXStore.primativeHooks.a) {
        HAXStore.primativeHooks.a = {};
      }
      HAXStore.primativeHooks.a.setupActiveElementForm = (_props) => {
        const itemManifest = store.getManifestItems(true);
        // default to null parent as the whole site
        let items = [
          {
            text: `-- ${this.t.selectPage} --`,
            value: null,
          },
        ];
        itemManifest.forEach((el) => {
          if (el.id != this.itemId) {
            // calculate -- depth so it looks like a tree
            let itemBuilder = el;
            // walk back through parent tree
            let distance = "- ";
            while (itemBuilder && itemBuilder.parent != null) {
              itemBuilder = itemManifest.find(
                (i) => i.id == itemBuilder.parent,
              );
              // double check structure is sound
              if (itemBuilder) {
                distance = "--" + distance;
              }
            }
            items.push({
              text: distance + el.title,
              value: el.id,
            });
          }
        });
      };
    }
    this.t = {
      ...this.t,
      selectPage: "Select page",
      finishRegionFirst:
        "Save or cancel the region you are editing before editing the page",
      editingRegion: "Editing {region}",
      exitPreview: "Exit preview",
      haxFutureTraveler: "HAX Future Traveler",
      previewDevice: "Preview device",
      previewThisWindow: "This window",
      tryDifferentLook: "Try a different look",
      tryDifferentLookDescription:
        "Theme, design system and palette, before you save",
      viewAs: "View as",
      viewAsFullColor: "Full color",
      viewAsGrayscale: "Grayscale: no color at all",
      viewAsDeuteranomaly: "Deuteranomaly: weak green (most common)",
      viewAsDeuteranopia: "Deuteranopia: no green",
      viewAsProtanomaly: "Protanomaly: weak red",
      viewAsProtanopia: "Protanopia: no red",
      viewAsTritanomaly: "Tritanomaly: weak blue",
      viewAsTritanopia: "Tritanopia: no blue",
      themePreviewSaveFailed: "The look could not be saved",
      previewBigScreen: "Big screen",
      previewDesktop: "Desktop",
      previewTablet: "Tablet",
      previewPhone: "Phone",
      previewOrientation: "Orientation",
      previewUpright: "Upright",
      previewSideways: "Sideways",
      previewDarkMode: "Dark mode (preview only)",
      previewUnsavedShown: "Unsaved edits shown",
      previewLinksOff: "Links are off while you preview unsaved edits",
      previewFrameTitle: "Preview of this page",
      previewShownAt: "{device}, shown at {percent}%",
      previewCloseDevice: "Close {device} view",
      developerModeGoggles: "Developer mode: goggles",
      developerModeGogglesDescription:
        "Adds the goggles to the top bar: see how any part of HAX is made, who made it, and flag what needs fixing",
      developerModeOn: "Developer mode on: the goggles are in the top bar",
      gogglesCamera: "Developer mode: goggles by camera",
      gogglesCameraDescription:
        "Put on the Future Traveler's hat and goggles (or any glasses) in front of your camera: goggles down puts the goggles on, goggles up takes them off",
      developerModeOff: "Developer mode off",
      gogglesPutOn: "Put on the goggles",
      gogglesTakeOff: "Take off the goggles",
      gogglesContribute: "Contribute with the goggles",
      gogglesContributeAbout:
        "Put on the goggles to learn how HAX is made and help make it better: X-ray any piece to see the code behind it, see who built it, report a bug or an idea with a screenshot pointed right at it, fix a translation in your language, and find the open issues for what is in front of you.",
      gogglesProjectLinks: "More about the project",
      gogglesLinkLab: "HAX Lab: how to get involved",
      gogglesLinkPraw: "PRAW: the people, ideas and stories behind HAX",
      gogglesLinkLearn: "Learn HAX: tutorials",
      gogglesLinkCode: "HAX on GitHub: the code",
      gogglesReportIssue: "Community: Report an issue",
      gogglesReportIssueAbout:
        "Put on the goggles with Flag, click the piece that is broken and fill in what happened. Submit opens a GitHub issue already filled in, screenshot and all.",
      gogglesRequestFeature: "Community: Request a feature",
      gogglesRequestFeatureAbout:
        "Put on the goggles with Flag, click the piece you want more from and say what you wish it did. Submit opens a GitHub issue already filled in.",
      gogglesReportDocs: "Community: Report confusing help or docs",
      gogglesReportDocsAbout:
        "Put on the goggles with Flag, click the piece that confused you and say what was unclear. Submit opens a GitHub issue already filled in.",
      gogglesReportA11y: "Community: Report an accessibility problem",
      gogglesReportA11yAbout:
        "Put on the goggles with Flag, click the piece you could not use and say how you were trying to use it. Submit opens a GitHub issue already filled in.",
      gogglesSuggestTemplate: "Community: Suggest a template",
      gogglesSuggestTemplateAbout:
        "Put on the goggles with Flag, click the piece you'd like to reuse and say what it's for. Submit opens a GitHub issue with its HTML and a screenshot, so it can become a template anyone can insert.",
      gogglesReportTranslation: "Community: Report a translation problem",
      gogglesReportTranslationAbout:
        "Put on the goggles with Translate, click the words that are wrong in your language and give the right ones. Submit opens a GitHub issue already filled in.",
      previewDialogOpen: "Close the open dialog to preview the site",
      shortcutPreview: "Preview the site as a visitor sees it",
      siteDashboard: "My Workbench",
      systemSettings: "System Settings",
      menuViewing: "Viewing",
      menuEditing: "Editing",
      cancel: "Cancel",
      unsavedPageChangesWillBeLost:
        "Your unsaved changes to this page will be lost.",
      discardChanges: "Discard changes",
      keepEditing: "Keep editing",
      add: "Add",
      source: "Source",
      viewSource: "Source",
      confirmHtmlSourceExit:
        "HTML source changes will not be saved without pressing the `Update HTML` button. Save without HTML code editor changes?",
      findMedia: "Media",
      undo: "Undo",
      redo: "Redo",
      media: "Media",
      outline: "Outline",
      blocks: "Blocks",
      addBlock: "Blocks",
      addPage: "Add page",
      addChildPage: "Add child page",
      clonePage: "Clone page",
      delete: "Delete page",
      siteSettings: "Site Settings",
      siteMenuDashboard: "Site dashboard",
      closeMerlin: "Close search and commands",
      siteMenuContent: "Content",
      siteMenuStructure: "Structure",
      siteMenuFiles: "Files",
      siteMenuAppearance: "Appearance",
      siteMenuDashboardDescription:
        "How this site is doing and what to fix next",
      siteMenuContentDescription: "Search, filter and replace across pages",
      siteMenuStructureDescription: "Add, reorder and nest pages",
      siteMenuFilesDescription: "Uploads and media",
      siteMenuAppearanceDescription: "Theme, colors and regions",
      about: "About",
      themeSettings: "Theme Settings",
      seoSettings: "SEO Settings",
      authorSettings: "Author Settings",
      close: "Close",
      settings: "Settings",
      edit: "Edit",
      configureBlock: "Configure",
      configure: "Configure",
      save: "Save",
      saveAndEdit: "Save & Edit",
      unlockPage: "Unlock page",
      accountInfo: "Account Info",
      outlineDesigner: "Site Outline",
      pageOutline: "Structure",
      more: "More",
      pageActions: "Page actions",
      reports: "Reports",
      dashboard: "Site dashboard",
      adminDashboard: "Dashboard",
      merlin: "Search and commands",
      noFileChosen: "No file chosen. Nothing was imported.",
      summonMerlin: "Open search and commands",
      logOut: "Log out",
      menu: "Menu",
      showMore: "More",
      contentImported: "Content imported!",
      content: "Content",
      files: "Files",
      views: "Views",
      regionsSection: "Regions",
      regionsMerlinDescription:
        "Headers, footers and sidebars: content that shows on more than one page. See what each region holds, search it and jump to it.",
    };
    // falls back to this.t.siteDashboard in render so it can be translated
    this.backText = null;
    // a HAXcms that holds one site has no list of sites to go back to: the
    // same link opens its System Settings (haxtheweb/issues#2910)
    this.oneSite = !!(
      globalThis.appSettings && globalThis.appSettings.singleSite
    );
    this.merlinPhoneOpen = false;
    this.painting = true;
    this.pageAllowed = false;
    this.editMode = false;
    this.__editIcon = "icons:create";
    this.regionEditing = null;
    this.manifestEditMode = false;
    this.backLink = "../../";
    this.activeTagName = "";
    this.previewMode = false;
    this.developerMode = readPreference(DEVELOPER_MODE_KEY, false) === true;
    this.gogglesOn = false;
    this.previewDevice = "window";
    this.previewSideways = false;
    this.previewDark = false;
    this.previewVisionView = "";
    this.previewMenuOpen = false;
    this.auditStatus = "";
    this.auditFindings = [];
    this.auditMenuOpen = false;
    this.__previewSrc = null;
    this.__previewContent = null;
    this.__previewUnsaved = false;
    this.__previewStartDark = false;
    this.__previewAbort = null;
    this.__previewUnlock = null;
    this.__previewKeepId = null;
    this.__previewEntering = false;
    this.__previewActiveNode = null;
    this.activeNode = null;
    this.activeDrag = false;
    this.activeType = null;
    this.siteTitle = "";
    this.__haxcmsButtonAddReady = false;
    this.__haxcmsButtonAddImporting = false;
    if (globalThis.appSettings && globalThis.appSettings.backLink) {
      this.backLink = globalThis.appSettings.backLink;
    }
    autorun(() => {
      const _mobx_val_0 = toJS(store.isLoggedIn);
      Promise.resolve().then(() => {
        const isLoggedIn = _mobx_val_0;
        if (isLoggedIn) {
          this._ensureHaxcmsButtonAddLoaded();
        }
        UserScaffoldInstance.writeMemory("isLoggedIn", this.isLoggedIn);
        const tstamp = Math.floor(Date.now() / 1000);

        if (isLoggedIn && !this.loggedInTime) {
          this.displayConsoleWarning();
          this.loggedInTime = tstamp;
          let ll = UserScaffoldInstance.readMemory("recentLogins");
          if (!ll) {
            UserScaffoldInstance.writeMemory("recentLogins", [tstamp], "long");
          } else if (ll) {
            // cap at last 5 login times
            if (ll.length < 5) {
              ll.shift();
            }
            ll.push(tstamp);
            UserScaffoldInstance.writeMemory("recentLogins", ll, "long");
          }
        }
      });
    });
    // user scaffolding to superDaemon
    autorun(() => {
      const _mobx_val_0 = toJS(UserScaffoldInstance.memory);
      const _mobx_val_1 = toJS(UserScaffoldInstance.action);
      const _mobx_val_2 = toJS(UserScaffoldInstance.data.value);
      Promise.resolve().then(() => {
        const memory = _mobx_val_0;
        const usAction = _mobx_val_1;
        // try to pulse edit / merlin if they are here and don't do anything...
        if (
          memory.editMode === false &&
          memory.interactionDelay >= 3600 &&
          usAction.type === null &&
          store.cmsSiteEditor.haxCmsSiteEditorUIElement &&
          store.cmsSiteEditor.haxCmsSiteEditorUIElement.shadowRoot
        ) {
          // small delay so the pulse is noticed after first paint
          setTimeout(() => {
            const editbtn =
              store.cmsSiteEditor.haxCmsSiteEditorUIElement.shadowRoot.querySelector(
                "#editbutton",
              );
            editbtn.dataPulse = "1";
          }, 300);
        }
        // try to evaluate typing in merlin
        if (
          UserScaffoldInstance.active &&
          UserScaffoldInstance.memory.isLoggedIn &&
          UserScaffoldInstance.memory.recentTarget === SuperDaemonInstance &&
          SuperDaemonInstance.programName === null &&
          UserScaffoldInstance.memory.interactionDelay > 600 &&
          ["paste", "key"].includes(usAction.type)
        ) {
          if (validURL(SuperDaemonInstance.value)) {
            SuperDaemonInstance.waveWand(
              [
                SuperDaemonInstance.value,
                "/",
                {},
                "hax-agent",
                this.t.uploadAFile,
              ],
              null,
              "coin2",
            );
          }
        } else if (
          UserScaffoldInstance.active &&
          UserScaffoldInstance.memory.isLoggedIn &&
          SuperDaemonInstance.programName === null &&
          ["paste"].includes(usAction.type) &&
          UserScaffoldInstance.data.architype == "url"
        ) {
          SuperDaemonInstance.waveWand(
            [_mobx_val_2, "/", {}, "hax-agent", this.t.uploadAFile],
            null,
            "coin2",
          );
        }
      });
    });
    // user scaffolding to superDaemon
    autorun(() => {
      const _mobx_val_0 = toJS(UserScaffoldInstance.action);
      const _mobx_val_1 = toJS(UserScaffoldInstance.data);
      Promise.resolve().then(() => {
        const usAction = _mobx_val_0;
        const usData = _mobx_val_1;
        // try to evaluate typing in merlin
        if (
          UserScaffoldInstance.active &&
          UserScaffoldInstance.memory.isLoggedIn &&
          SuperDaemonInstance.programName === null &&
          usAction.type === "drag" &&
          usData.architype === "file"
        ) {
          this.activeDrag = true;
          this.activeType = usData.value || usData.architype;
        } else if (
          UserScaffoldInstance.active &&
          UserScaffoldInstance.memory.isLoggedIn &&
          SuperDaemonInstance.programName === null &&
          usAction.type === "dragleave"
        ) {
          this.activeDrag = false;
          this.activeType = null;
        }
      });
    });
    autorun(() => {
      const _mobx_val_0 = toJS(HAXStore.activeGizmo);
      Promise.resolve().then(() => {
        const activeGizmo = _mobx_val_0;
        if (activeGizmo && activeGizmo.title) {
          this.activeTagName = activeGizmo.title;
        }
      });
    });
    autorun(() => {
      const _mobx_val_0 = toJS(HAXStore.activeNode);
      Promise.resolve().then(() => {
        this.activeNode = _mobx_val_0;
      });
    });
    autorun(() => {
      const _mobx_val_0 = toJS(store.badDevice);
      Promise.resolve().then(() => {
        const badDevice = _mobx_val_0;
        // good device, we can inject font we use
        if (badDevice === true) {
          globalThis.document.body.classList.add("bad-device");
        }
      });
    });
    autorun(() => {
      const _mobx_val_0 = toJS(store.darkMode);
      const _mobx_val_1 = toJS(store.darkMode);
      Promise.resolve().then(() => {
        this.darkMode = _mobx_val_0;
        this.dark = this.darkMode;
        if (_mobx_val_1) {
          SuperDaemonInstance.dark = true;
          SuperDaemonInstance.toastInstance.darkMode = true;
          HAXStore.globalPreferences.haxUiTheme = "haxdark";
        } else {
          HAXStore.globalPreferences.haxUiTheme = "hax";
          SuperDaemonInstance.dark = false;
          SuperDaemonInstance.toastInstance.darkMode = false;
        }
      });
    });
    autorun(() => {
      const _mobx_val_0 = toJS(store.soundStatus);
      Promise.resolve().then(() => {
        this.soundIcon = _mobx_val_0
          ? new URL(
              "../../../app-hax/lib/assets/images/FullVolume.svg",
              import.meta.url,
            ).href
          : new URL(
              "../../../app-hax/lib/assets/images/Silence.svg",
              import.meta.url,
            ).href;
      });
    });
  }
  displayConsoleWarning() {
    setTimeout(() => {
      const headStyle =
        "color: white; padding: 10px; font-weight: bold; font-size: 5em;font-family: arial; background-color: darkred; border: 5px solid white; border: 5px solid white;";
      const bodyStyle =
        "font-size: 1.5em; font-family: arial; color: white; background-color: darkred; padding: 10px";
      console.warn("%c⚠️STOP⚠️", headStyle);
      console.warn(
        "%cThis is a browser feature intended for developers. If someone told you to copy and paste something here to enable a hidden feature, it is likely a scam and could give them access to your account.",
        bodyStyle,
      );
    }, 3500);
  }
  soundToggle() {
    const status = !toJS(store.soundStatus);
    store.soundStatus = status;
    writePreference("hax.sound", status);
    if (!status) {
      store.toast(this.t.soundOffToast, 2000, { fire: true });
    } else {
      store.toast(this.t.soundOnToast, 2000, { hat: "random" });
      store.playSound("click");
    }
  }

  closeMenu() {
    this.userMenuOpen = false;
  }
  _userMenuOpenChanged(e) {
    if (!e || !e.detail || typeof e.detail.value !== "boolean") {
      return;
    }
    if (this.userMenuOpen !== e.detail.value) {
      this.userMenuOpen = e.detail.value;
    }
  }

  toggleMenu() {
    // hover already opened it: the click that follows keeps it open
    if (this.userMenuOpen && this.__userMenuHoverOpened) {
      this.__userMenuHoverOpened = false;
      // the press still clicks
      store.playSound("click");
      return;
    }
    this.__userMenuHoverOpened = false;
    this.userMenuOpen = !this.userMenuOpen;
    if (this.userMenuOpen) {
      this.siteMenuOpen = false;
    }
    store.playSound("click");
  }
  /**
   * The site settings quick links under the house, in the order the admin
   * launcher shows its primary sections. Routes the person can't open
   * (platform capability) are left out.
   */
  get siteMenuItems() {
    return [
      {
        route: "reports",
        label: this.t.siteMenuDashboard,
        description: this.t.siteMenuDashboardDescription,
        icon: HaxUiAdminIcons.reports,
      },
      {
        route: "content",
        label: this.t.siteMenuContent,
        description: this.t.siteMenuContentDescription,
        icon: HaxUiAdminIcons.content,
      },
      {
        route: "structure",
        label: this.t.siteMenuStructure,
        description: this.t.siteMenuStructureDescription,
        icon: HaxUiAdminIcons.structure,
      },
      {
        route: "files",
        label: this.t.siteMenuFiles,
        description: this.t.siteMenuFilesDescription,
        icon: HaxUiAdminIcons.files,
      },
      {
        route: "appearance",
        label: this.t.siteMenuAppearance,
        description: this.t.siteMenuAppearanceDescription,
        icon: HaxUiAdminIcons.appearance,
      },
    ].filter((item) => this._adminRouteAllowed(item.route));
  }
  /**
   * The house goes straight to the site Dashboard; when that route is not
   * allowed it falls back to the settings launcher, as before.
   */
  _siteHomeTap(e) {
    // the click wins over a hover that has not opened the menu yet
    clearTimeout(this.__menuHoverTimers.site);
    this.siteMenuOpen = false;
    this._openSiteHome(e);
  }
  /**
   * Site Settings in the user menu: the same place the house goes
   */
  _openSiteSettingsFromUserMenu(e) {
    this.closeMenu();
    this._openSiteHome(e);
  }
  /**
   * The user menu offers Site Settings to those who can manage the site:
   * signed in, with a settings route the platform allows, and not while
   * editing (the house is off then too)
   */
  _userMenuSiteSettingsAllowed() {
    if (this.editMode || this.regionEditing || !store.isLoggedIn) {
      return false;
    }
    return this._adminRouteAllowed("reports") || this.siteMenuItems.length > 0;
  }
  _openSiteHome(e) {
    // with the admin dialog docked below, the house moves it to another
    // section, so unsaved changes are asked about first
    this._siteAdminGuard(() => {
      if (this._adminRouteAllowed("reports")) {
        store.playSound("click");
        this.setAdminPath("reports", "push", false);
      } else {
        this._manifestButtonTap(e);
      }
    });
  }
  _siteMenuItemTap(e) {
    const route =
      e && e.currentTarget ? e.currentTarget.getAttribute("data-route") : null;
    clearTimeout(this.__menuHoverTimers.site);
    this.siteMenuOpen = false;
    if (route && this._adminRouteAllowed(route)) {
      this._siteAdminGuard(() => {
        store.playSound("click");
        this.setAdminPath(route, "push", false);
      });
    }
  }
  _siteMenuOpenChanged(e) {
    if (!e || !e.detail || typeof e.detail.value !== "boolean") {
      return;
    }
    if (this.siteMenuOpen !== e.detail.value) {
      this.siteMenuOpen = e.detail.value;
    }
  }
  /**
   * ArrowDown on the house opens the quick links for keyboard users
   * (Enter / Space keep going to the Dashboard).
   */
  _siteHomeKeydown(e) {
    if (e.key !== "ArrowDown" || this.siteMenuOpen) {
      return;
    }
    e.preventDefault();
    e.stopPropagation();
    this._openSiteMenuFromKeyboard();
  }
  /**
   * Open the site settings quick links with the first one focused, the
   * way ArrowDown on the house and Ctrl+Shift+7 do.
   */
  _openSiteMenuFromKeyboard() {
    if (this.editMode) {
      return;
    }
    this.siteMenuOpen = true;
    this.userMenuOpen = false;
    this.updateComplete.then(() => {
      const menu = this.shadowRoot.querySelector("#site-menu");
      if (menu && menu.updateComplete) {
        menu.updateComplete.then(() => {
          menu._focusFirstItem(menu._getMenuItems());
        });
      }
    });
  }
  /**
   * Open the user menu with its first item focused, the way Ctrl+Shift+7
   * opens the site settings quick links.
   */
  _openUserMenuFromKeyboard() {
    this.__userMenuHoverOpened = false;
    this.userMenuOpen = true;
    this.siteMenuOpen = false;
    store.playSound("click");
    this.updateComplete.then(() => {
      const menu = this.shadowRoot.querySelector("#user-menu");
      if (menu && menu.updateComplete) {
        menu.updateComplete.then(() => {
          menu._focusFirstItem(menu._getMenuItems());
        });
      }
    });
  }
  /**
   * Hover opens a top bar menu (house quick links, user menu) for mouse
   * pointers; leaving closes it after a short grace period so the pointer
   * can travel into the menu. Touch and pen keep using tap.
   */
  _menuPointerEnter(e) {
    if (!e || e.pointerType !== "mouse" || this.editMode) {
      return;
    }
    // a dialog is open: passing over the bar does not drop a menu over it
    // (a click still opens it; haxtheweb/issues#3542 E3)
    const dialogOpen = () => {
      const modal =
        globalThis.SimpleModal && globalThis.SimpleModal.requestAvailability
          ? globalThis.SimpleModal.requestAvailability()
          : null;
      return !!(this.adminDocked || (modal && modal.opened));
    };
    if (dialogOpen()) {
      return;
    }
    const which = e.currentTarget.getAttribute("data-menu");
    clearTimeout(this.__menuHoverTimers[which]);
    this.__menuHoverTimers[which] = setTimeout(() => {
      // a click that landed before this ran may have opened a dialog:
      // the menu does not then open over it and take its clicks
      // (haxtheweb/issues#3546)
      if (dialogOpen()) {
        return;
      }
      if (which === "site") {
        this.siteMenuOpen = true;
        this.userMenuOpen = false;
      } else {
        this.__userMenuHoverOpened = !this.userMenuOpen;
        this.userMenuOpen = true;
        this.siteMenuOpen = false;
      }
    }, 150);
  }
  _menuPointerLeave(e) {
    if (!e || e.pointerType !== "mouse") {
      return;
    }
    const menu = e.currentTarget;
    const which = menu.getAttribute("data-menu");
    clearTimeout(this.__menuHoverTimers[which]);
    this.__menuHoverTimers[which] = setTimeout(() => {
      // keyboard focus inside the menu keeps it open
      if (menu && menu.matches && menu.matches(":focus-within")) {
        return;
      }
      if (which === "site") {
        this.siteMenuOpen = false;
      } else {
        this.userMenuOpen = false;
        this.__userMenuHoverOpened = false;
      }
    }, 300);
  }
  shouldAutoOpenTrayOnEdit() {
    const responsiveWidth = parseInt(this.responsiveWidth);
    const mediumBreakpoint = parseInt(this.md) || 900;
    const isNarrowViewport =
      !Number.isNaN(responsiveWidth) && responsiveWidth < mediumBreakpoint;
    return !(["xs", "sm"].includes(this.responsiveSize) || isNarrowViewport);
  }
  getIconPosition(size) {
    return !["xl", "lg"].includes(size) ? "top" : "left";
  }
  async _ensureHaxcmsButtonAddLoaded() {
    if (this.__haxcmsButtonAddReady || this.__haxcmsButtonAddImporting) {
      return;
    }
    if (globalThis.customElements.get("haxcms-button-add")) {
      this.__haxcmsButtonAddReady = true;
      this.requestUpdate();
      return;
    }
    this.__haxcmsButtonAddImporting = true;
    await import("./micros/haxcms-button-add.js");
    this.__haxcmsButtonAddReady = true;
    this.__haxcmsButtonAddImporting = false;
    this.requestUpdate();
  }
  // render function
  render() {
    return html`
      <app-hax-top-bar
        part="top-bar"
        ?edit-mode="${this.editMode || !!this.regionEditing}"
      >
        <div slot="left" class="topbar-left-group">
          <slot name="haxcms-site-editor-ui-prefix-avatar"></slot>
          <app-hax-user-menu
            id="user-menu"
            part="app-hax-user-menu"
            align="start"
            label="${this.userName}"
            doing="${
              this.editMode || this.regionEditing
                ? this.t.menuEditing
                : this.t.menuViewing
            }"
            where="${this.siteTitle || ""}"
            shortcut="${chord("userMenu")}"
            data-menu="user"
            ?is-open="${this.userMenuOpen}"
            @is-open-changed="${this._userMenuOpenChanged}"
            @pointerenter="${this._menuPointerEnter}"
            @pointerleave="${this._menuPointerLeave}"
          >
            <div
              class="menu-toggle-wrapper"
              slot="menuButton"
              id="menubtn"
              @click="${this.toggleMenu}"
            >
              <app-hax-user-menu-toggle
                seed="${this.userName}"
                avatar-code="${this.userAvatarCode}"
                width="68"
                height="68"
                hat="${this.rpgHat}"
                ?walking="${this.rpgWalk}"
                aria-label="${this.t.userMenuFor.replace(
                  "{name}",
                  () => this.userName,
                )}"
                aria-expanded="${this.userMenuOpen}"
                @mouseover="${this.rpgStartWalk}"
                @focusin="${this.rpgStartWalk}"
                @mouseout="${this.rpgStopWalk}"
                @focusout="${this.rpgStopWalk}"
              ></app-hax-user-menu-toggle>
              <slot name="haxcms-site-editor-ui-topbar-character-button"></slot>
            </div>
            <simple-tooltip
              for="menubtn"
              slot="menuButton"
              position="bottom"
              ?hidden="${this.editMode || !this.userName || this.userMenuOpen}"
              >${this.userName}</simple-tooltip
            >
            <div slot="pre-menu" class="ops-panel">
              <slot name="haxcms-site-editor-ui-pre-menu"></slot>
              <haxcms-darkmode-toggle></haxcms-darkmode-toggle>
              <button
                class="soundToggle"
                @click="${this.soundToggle}"
                aria-label="${
                  this.soundIcon && this.soundIcon.indexOf("Full") !== -1
                    ? this.t.toggleSoundEffectsOff
                    : this.t.toggleSoundEffectsOn
                }"
                aria-pressed="${
                  this.soundIcon && this.soundIcon.indexOf("Full") !== -1
                    ? "true"
                    : "false"
                }"
              >
                <simple-icon-lite
                  src="${this.soundIcon}"
                  loading="lazy"
                  decoding="async"
                  aria-hidden="true"
                ></simple-icon-lite>
                <span class="sound-label">${this.t.soundEffects}</span>
                <span class="hax-ui-switch" aria-hidden="true"
                  ><span class="knob"></span
                ></span>
              </button>
            </div>
            <!-- system to person, closest to furthest: this site's
                 settings (for those who can manage it), the workbench it
                 lives in, then what is yours -->
            ${
              this._userMenuSiteSettingsAllowed()
                ? html`<app-hax-user-menu-button
                    slot="main-menu"
                    icon="hax:site-settings"
                    part="sitesettingsbtn"
                    id="sitesettingsbtn"
                    label="${this.t.siteSettings}"
                    @click="${this._openSiteSettingsFromUserMenu}"
                  ></app-hax-user-menu-button>`
                : ""
            }
            <slot
              slot="main-menu"
              name="haxcms-site-editor-ui-main-menu"
            ></slot>
            <!-- the row's own button is the one tab stop (it follows this
                 link on click / Enter); the link itself stays out of the
                 tab order so the item isn't focused twice -->
            <a
              class="mysiteslink"
              href="${sanitizeURLValue(this.backLink, "")}"
              slot="main-menu"
              part="mysiteslink"
              tabindex="-1"
              @click="${this._sitesDashboardLinkClick}"
            >
              <app-hax-user-menu-button
                icon="${
                  this.oneSite ? "icons:settings-applications" : "hax:workbench"
                }"
                label="${this.backText || this._backLabel()}"
                part="mysitesbtn"
              ></app-hax-user-menu-button>
            </a>
            <app-hax-user-menu-button
              slot="main-menu"
              icon="social:school"
              part="mylearningbtn"
              id="mylearningbtn"
              label="${this.t.myLearning}"
              @click="${this._openMyLearningGuarded}"
            ></app-hax-user-menu-button>
            <app-hax-user-menu-button
              slot="main-menu"
              icon="hax:user-settings"
              part="mysettingsbtn"
              id="mysettingsbtn"
              label="${this.t.mySettings}"
              @click="${this._openMySettingsGuarded}"
            ></app-hax-user-menu-button>
            <slot
              slot="post-menu"
              name="haxcms-site-editor-ui-post-menu"
            ></slot>
            <app-hax-user-menu-button
              slot="post-menu"
              part="logoutbtn"
              class="logout"
              icon="icons:exit-to-app"
              label="${this.t.logOut}"
              @click=${this._logoutGuarded}
            ></app-hax-user-menu-button>
          </app-hax-user-menu>
          <span class="topbar-divider" aria-hidden="true"></span>
          <div class="toolbar-buttons left-toolbar-buttons" role="group">
            <slot name="haxcms-site-editor-ui-prefix-buttons"></slot>
            <app-hax-user-menu
              id="site-menu"
              class="site-menu"
              part="site-menu"
              align="start"
              label="${this.t.siteSettings}"
              shortcut="${chord("siteSettings")}"
              data-menu="site"
              ?hidden="${this.editMode || this.regionEditing}"
              ?is-open="${this.siteMenuOpen}"
              @is-open-changed="${this._siteMenuOpenChanged}"
              @pointerenter="${this._menuPointerEnter}"
              @pointerleave="${this._menuPointerLeave}"
            >
              <simple-toolbar-button
                slot="menuButton"
                @click="${this._siteHomeTap}"
                @keydown="${this._siteHomeKeydown}"
                icon="hax:home-edit"
                part="manifestbtn"
                ?active="${this.adminDocked}"
                class="top-bar-button"
                id="manifestbtn"
                aria-haspopup="true"
                aria-expanded="${this.siteMenuOpen ? "true" : "false"}"
                ?disabled="${this.editMode || this.regionEditing}"
                label="${labelWithShortcut(this.t.siteSettings, chord("siteSettings"))}"
              ></simple-toolbar-button>
              ${this.siteMenuItems.map(
                (item) =>
                  html`<app-hax-user-menu-button
                    slot="main-menu"
                    data-route="${item.route}"
                    icon="${item.icon}"
                    label="${item.label}"
                    description="${item.description}"
                    shortcut="${item.shortcut || ""}"
                    @click="${this._siteMenuItemTap}"
                  ></app-hax-user-menu-button>`,
              )}
            </app-hax-user-menu>
            ${
              this.__haxcmsButtonAddReady
                ? html`<haxcms-button-add
                    ?hidden="${
                      this.editMode ||
                      this.regionEditing ||
                      !store.platformAllows("addPage")
                    }"
                    ?disabled="${
                      this.editMode || this.regionEditing || this.adminDocked
                    }"
                    id="addpagebutton"
                    class="top-bar-button"
                    align-horizontal="center"
                    icon="hax:add-page"
                    label="${labelWithShortcut(this.t.addPage, chord("addPage"))}"
                    merlin
                  ></haxcms-button-add>`
                : ``
            }
            <span
              class="topbar-divider"
              aria-hidden="true"
              ?hidden="${this.editMode || this.regionEditing}"
            ></span>
            ${
              this.regionEditing
                ? html`<span
                    class="region-editing"
                    role="status"
                    data-testid="haxcms-site-editor-ui-region-editing"
                    title="${this._regionLabel}"
                    ><simple-icon-lite
                      icon="icons:view-quilt"
                      aria-hidden="true"
                    ></simple-icon-lite
                    ><span class="region-editing-label"
                      >${this._regionLabel}</span
                    ></span
                  >`
                : ``
            }
            <simple-toolbar-button
              id="exportbtn"
              icon="hax:html-code"
              label="${labelWithShortcut(this.t.viewSource, chord("viewSource"))}"
              data-event="view-source"
              class="top-bar-button"
              @click="${this.haxButtonOp}"
              voice-command="view (page) source"
              icon-position="${this.getIconPosition(this.responsiveSize)}"
              ?hidden="${!this.editMode || !store.platformAllows("viewSource")}"
              ?disabled="${!this.editMode}"
              ?active="${this.trayDetail === "view-source"}"
            >
            </simple-toolbar-button>
            <simple-toolbar-button
              ?hidden="${!this.editMode || !store.platformAllows("contentMap")}"
              ?disabled="${!this.editMode}"
              data-event="content-map"
              icon="editor:format-line-spacing"
              id="content-map"
              class="top-bar-button"
              label="${labelWithShortcut(this.t.pageOutline, chord("pageStructure"))}"
              voice-command="select content outline (menu)"
              @click="${this.haxButtonOp}"
              ?active="${this.trayDetail === "content-map"}"
              icon-position="${this.getIconPosition(this.responsiveSize)}"
            >
            </simple-toolbar-button>
            <simple-toolbar-button
              ?hidden="${
                !(this.editMode || this.regionEditing) ||
                !store.platformAllows("addBlock")
              }"
              ?disabled="${!(this.editMode || this.regionEditing)}"
              data-event="content-add"
              icon="hax:add-brick"
              id="content-add"
              class="top-bar-button"
              label="${labelWithShortcut(this.t.addBlock, chord("blocks"))}"
              voice-command="select blocks (menu)"
              ?active="${this.trayDetail === "content-add"}"
              icon-position="${this.getIconPosition(this.responsiveSize)}"
              @click="${this.haxButtonOp}"
            >
            </simple-toolbar-button>
            <simple-toolbar-button
              data-event="content-edit"
              icon="image:tune"
              class="top-bar-button"
              @click="${this.haxButtonOp}"
              id="content-edit"
              label="${labelWithShortcut(this.t.configureBlock, chord("configure"))}"
              ?hidden="${!(this.editMode || this.regionEditing)}"
              ?disabled="${
                !this.activeTagName ||
                this.activeTagName == "" ||
                !this.activeNode ||
                !this.activeNode.tagName
              }"
              voice-command="(modify)(configure)(edit) selected"
              controls="tray-detail"
              tooltip="${this.t.configure} ${this.activeTagName}"
              ?active="${this.trayDetail === "content-edit"}"
              icon-position="${this.getIconPosition(this.responsiveSize)}"
            >
            </simple-toolbar-button>
            <span
              class="topbar-divider"
              aria-hidden="true"
              ?hidden="${!(this.editMode || this.regionEditing)}"
            ></span>
            <simple-toolbar-button
              icon="icons:undo"
              class="top-bar-button"
              icon-position="${this.getIconPosition(this.responsiveSize)}"
              ?disabled="${!this.canUndo}"
              @click="${this.haxButtonOp}"
              label="${labelWithShortcut(this.t.undo, "Ctrl Z")}"
              data-event="undo"
              id="undo"
              ?hidden="${!(this.editMode || this.regionEditing)}"
              voice-command="undo"
            >
            </simple-toolbar-button>
            <simple-toolbar-button
              icon="icons:redo"
              class="top-bar-button"
              @click="${this.haxButtonOp}"
              ?disabled="${!this.canRedo}"
              ?hidden="${!(this.editMode || this.regionEditing)}"
              label="${labelWithShortcut(this.t.redo, "Ctrl⇧Z")}"
              data-event="redo"
              id="redo"
              voice-command="redo"
              icon-position="${this.getIconPosition(this.responsiveSize)}"
            >
            </simple-toolbar-button>
            <span
              class="topbar-divider"
              aria-hidden="true"
              ?hidden="${!(this.editMode || this.regionEditing)}"
            ></span>
            <simple-toolbar-button
              id="cancelbutton"
              data-testid="haxcms-site-editor-ui-cancel"
              class="top-bar-button"
              icon="icons:cancel"
              icon-position="${this.getIconPosition(this.responsiveSize)}"
              @click="${this._cancelButtonTap}"
              ?hidden="${!(this.editMode || this.regionEditing)}"
              ?disabled="${!(this.editMode || this.regionEditing)}"
              label="${labelWithShortcut(this.t.cancel, "Ctrl⇧/")}"
              voice-command="cancel (editing)"
            ></simple-toolbar-button>
            <simple-toolbar-button
              ?hidden="${!this.pageAllowed}"
              ?disabled="${
                this.adminDocked ||
                (this.activeItem &&
                  this.activeItem.metadata &&
                  this.activeItem.metadata.locked &&
                  !this.editMode &&
                  !this.regionEditing)
              }"
              class="top-bar-button"
              id="editbutton"
              data-testid="haxcms-site-editor-ui-edit-save"
              icon="${this.__editIcon}"
              icon-position="${this.getIconPosition(this.responsiveSize)}"
              @click="${this._editButtonTap}"
              label="${this.__editText}"
              voice-command="edit (this) page"
            ></simple-toolbar-button>
            <simple-toolbar-button
              ?hidden="${
                !this.activeItem ||
                !this.activeItem.metadata ||
                !this.activeItem.metadata.locked ||
                this.editMode ||
                this.regionEditing
              }"
              id="lockbutton"
              ?disabled="${this.adminDocked}"
              class="top-bar-button"
              icon="icons:lock"
              icon-position="${this.getIconPosition(this.responsiveSize)}"
              label="${this.t.unlockPage}"
              @click="${this._toggleLockedStatus}"
            ></simple-toolbar-button>
          </div>
        </div>
        <div slot="center" class="topbar-center-group">
          <div class="toolbar-buttons center-toolbar-buttons" role="group">
            <simple-toolbar-button
              id="merlinclose"
              class="top-bar-button"
              icon="icons:arrow-back"
              label="${this.t.closeMerlin}"
              @click="${this._closeMerlin}"
            ></simple-toolbar-button>
            <simple-toolbar-button
              icon="hax:future-traveler-plain"
              label="${this.t.merlin}"
              class="merlin top-bar-button merlin-anchor-button"
              id="merlin"
              aria-hidden="true"
              inert
            ></simple-toolbar-button>
            <super-daemon-search
              no-autofocus
              @click="${this.haxButtonOp}"
              @value-changed="${this.haxButtonOp}"
              @drop="${this.dropEvent}"
              @dragenter="${this.dragenterEvent}"
              @dragleave="${this.dragleaveEvent}"
              @dragover="${this.dragoverEvent}"
              icon="hax:future-traveler-plain"
              id="search"
              class="merlin"
              data-event="super-daemon"
              mini
              wand
              show-shortcut
              droppable-type="${this.activeType}"
              ?droppable="${this.activeDrag}"
            >
            </super-daemon-search>
          </div>
        </div>
        <div slot="right" class="topbar-right-group">
          <div class="toolbar-buttons right-toolbar-buttons" role="group">
            <slot name="haxcms-site-editor-ui-suffix-buttons"></slot>
          </div>
          ${this._renderPreviewControls()}
          <span class="home-btn">
            <!-- the HAX mark: it says you are in HAX, so it is named as an
                 image (haxtheweb/issues#3542 I10), never a tab stop; the
                 way back to your sites is in the user menu. Click him and he
                 glitches into another era, and stays there (an easter egg) -->
            <span
              class="haxLogo"
              id="backtosites"
              part="hax-logo"
              role="img"
              aria-label="${this.t.haxFutureTraveler}"
            >
              <hax-future-traveler-mark></hax-future-traveler-mark>
            </span>
          </span>
        </div>
      </app-hax-top-bar>
      ${this._renderPreviewStage()} ${this._renderVisionView()}
      ${
        this.themePreviewOpen && this.__themePreviewReady
          ? html`<haxcms-theme-preview-panel
              open
              @haxcms-theme-preview-collapsed-changed=${
                this._handleThemePreviewCollapsedChanged
              }
              @haxcms-theme-preview-cancel=${this._handleThemePreviewCancel}
              @haxcms-theme-preview-open-admin=${
                this._handleThemePreviewOpenAdmin
              }
              @haxcms-theme-preview-save=${this._handleThemePreviewSave}
            ></haxcms-theme-preview-panel>`
          : ``
      }
    `;
  }

  /**
   * Positions of the left group's buttons that are showing, by id.
   */
  _topbarButtonRects() {
    const rects = {};
    const group =
      this.shadowRoot && this.shadowRoot.querySelector(".left-toolbar-buttons");
    if (!group) {
      return rects;
    }
    Array.from(group.children).forEach((el) => {
      if (el.id && !el.hidden) {
        const r = el.getBoundingClientRect();
        if (r.width > 0) {
          rects[el.id] = r.left;
        }
      }
    });
    return rects;
  }
  /**
   * Switching between view and edit mode slides the bar over instead of
   * swapping it: buttons in both modes (Edit becoming Save) glide from
   * their old spot to the new one, and the ones that just appeared slide
   * in after them, one after another. Nothing moves with reduced motion.
   */
  _animateModeSwitch(before) {
    if (
      !globalThis.matchMedia ||
      globalThis.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }
    const group = this.shadowRoot.querySelector(".left-toolbar-buttons");
    if (!group || !group.animate) {
      return;
    }
    const after = this._topbarButtonRects();
    let appeared = 0;
    Array.from(group.children).forEach((el) => {
      if (!el.id || after[el.id] === undefined || !el.animate) {
        return;
      }
      if (before[el.id] !== undefined) {
        const dx = before[el.id] - after[el.id];
        if (Math.abs(dx) > 1) {
          el.animate(
            [
              { transform: `translateX(${dx}px)` },
              { transform: "translateX(0)" },
            ],
            { duration: 300, easing: "cubic-bezier(0.2, 0, 0, 1)" },
          );
        }
      } else {
        el.animate(
          [
            { opacity: 0, transform: "translateX(-16px)" },
            { opacity: 1, transform: "translateX(0)" },
          ],
          {
            duration: 240,
            delay: 30 * appeared,
            easing: "cubic-bezier(0.2, 0, 0, 1)",
            fill: "backwards",
          },
        );
        appeared++;
      }
    });
  }
  /**
   * Menus anchored on the page (the page actions pencil) open above their
   * button when there is no room below; on a phone that drew them over
   * this fixed top bar. The bar's bottom edge is where the page starts for
   * them (simple-context-menu reads it; haxtheweb/issues#3546).
   */
  _syncMenuTopInset() {
    const bar =
      this.shadowRoot && this.shadowRoot.querySelector("app-hax-top-bar");
    const root = globalThis.document && globalThis.document.documentElement;
    if (!bar || !root) {
      return;
    }
    const bottom = Math.max(0, Math.round(bar.getBoundingClientRect().bottom));
    root.style.setProperty("--simple-context-menu-top-inset", `${bottom}px`);
    // the bar can move without the window resizing (something drawn above
    // it, fonts settling): measure again when the page around it changes
    if (!this.__menuInsetObserver && globalThis.ResizeObserver) {
      this.__menuInsetObserver = new globalThis.ResizeObserver(() =>
        this._syncMenuTopInset(),
      );
      this.__menuInsetObserver.observe(bar);
      if (globalThis.document.body) {
        this.__menuInsetObserver.observe(globalThis.document.body);
      }
    }
  }

  /**
   * The open Merlin popover draws its own field: keep it the same width as
   * the top bar field so it covers it exactly instead of overhanging, and
   * HAX UI dark like the bar it opens from. Measured, so it follows Merlin
   * when the bar's groups change width (edit mode, smaller screens).
   */
  _syncMerlinPopover() {
    this._syncMenuTopInset();
    if (
      !this.shadowRoot ||
      !SuperDaemonInstance ||
      !SuperDaemonInstance.style
    ) {
      return;
    }
    const search = this.shadowRoot.querySelector("#search");
    const sdStyle = SuperDaemonInstance.style;
    const rect = search ? search.getBoundingClientRect() : null;
    Object.keys(HAX_UI_DARK_CHROME).forEach((name) => {
      sdStyle.setProperty(name, HAX_UI_DARK_CHROME[name]);
    });
    if (!rect || rect.width === 0) {
      sdStyle.removeProperty("--super-daemon-search-width");
      sdStyle.removeProperty("--super-daemon-width");
      return;
    }
    // on a narrow window (the 768px breakpoint super-daemon pins the
    // popover to the window's edge at) the top bar field shrinks to an
    // icon; the popover keeps a readable width there instead of matching
    // it, so its results and hints are never cut off (WCAG 1.4.4, 1.4.10).
    // Wider windows keep the popover exactly over the field.
    const viewport = globalThis.innerWidth || 1024;
    const readable = viewport <= 768 ? Math.min(360, viewport - 32) : 0;
    const width = `${Math.round(Math.max(rect.width, readable))}px`;
    // the popover's own field too: opened by its keys or a command (not
    // by tapping the folded button, which first opens it across the bar),
    // it drew its field as narrow as that button (haxtheweb/issues#3546)
    sdStyle.setProperty("--super-daemon-search-width", width);
    sdStyle.setProperty("--super-daemon-width", width);
  }

  rpgStartWalk() {
    if (!globalThis.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      this.rpgWalk = true;
    }
  }
  rpgStopWalk() {
    this.rpgWalk = false;
  }

  __isFileDrop(e) {
    return (
      e.dataTransfer &&
      e.dataTransfer.items &&
      e.dataTransfer.items.length > 0 &&
      e.dataTransfer.items[0].kind === "file"
    );
  }
  /**
   * Window-level drag enter: highlight Merlin whenever the user
   * drags a file onto the page (regardless of edit mode).
   */
  __windowDragEnter(e) {
    this.__dragCounter++;
    // Site settings (Files, Content...) has its own drop area that lights
    // up for the drag; Merlin lighting up too pointed at the wrong place
    if (this.adminDocked) {
      return;
    }
    if (this.__isFileDrop(e) && this.__dragCounter === 1) {
      if (this.sdSearch) {
        this.sdSearch.classList.add("window-file-drag");
      }
    }
  }
  /**
   * Window-level drag leave: remove highlight once the drag truly leaves
   * the browser window (counter handles nested element churn).
   */
  __windowDragLeave(_e) {
    this.__dragCounter--;
    if (this.__dragCounter <= 0) {
      this.__dragCounter = 0;
      if (this.sdSearch) {
        this.sdSearch.classList.remove("window-file-drag");
      }
    }
  }
  /**
   * Window-level drag over: prevent default for file drops so the browser
   * allows a drop.
   */
  __windowDragOver(e) {
    if (this.__isFileDrop(e)) {
      e.preventDefault();
    }
  }
  /**
   * Window-level drop: if the user drops a file within the top bar (64px)
   * and it didn't originate from Merlin, process it via Merlin.
   */
  __windowDrop(e) {
    this.__dragCounter = 0;
    if (this.sdSearch) {
      this.sdSearch.classList.remove("window-file-drag");
    }
    if (!this.__isFileDrop(e)) {
      return;
    }
    // If the drop originated from the Merlin search box, let it handle it
    if (e.target && e.target.closest && e.target.closest("#search")) {
      return;
    }
    // Only process drops that actually land on the top bar area
    if (e.clientY <= 64) {
      e.preventDefault();
      e.stopPropagation();
      this.dropEvent(e);
    }
  }
  /**
   * Capture-phase drop listener to ensure the drag highlight is removed
   * even when nested components (e.g., hax-body) stop event propagation.
   */
  __windowDropCleanup(e) {
    if (!this.__isFileDrop(e)) {
      return;
    }
    this.__dragCounter = 0;
    if (this.sdSearch) {
      this.sdSearch.classList.remove("window-file-drag");
    }
  }
  /**
   * drag / drop event block
   */
  dropEvent(e) {
    e.preventDefault();
    this.activeDrag = false;
    this.activeType = null;
    SuperDaemonInstance.waveWand(
      ["", "/", e, "hax-agent", this.t.uploadAFile],
      this.shadowRoot.querySelector("#merlin"),
    );
  }
  dragenterEvent(e) {
    e.preventDefault();
    this.sdSearch.dragover = true;
  }
  dragoverEvent(e) {
    e.preventDefault();
    this.sdSearch.dragover = true;
  }
  dragleaveEvent(e) {
    e.preventDefault();
    this.sdSearch.dragover = false;
  }
  // daemon was told to close so enable the search bar again
  sdCloseEvent(_e) {
    this.merlinPhoneOpen = false;
    setTimeout(() => {
      // trap helps ensure user expectation of no input but without triggering
      // an input change event which activates things running
      this._ignoreReset = true;
      this.sdSearch.value = "";
    }, 0);
    this.sdSearch.disabled = false;
    this.sdSearch.dragover = false;
    this.sdSearch.droppable = false;
    this.sdSearch.droppableType = null;
  }

  /**
   * The way back out of Merlin when it fills a phone's bar.
   */
  _closeMerlin() {
    SuperDaemonInstance.close();
    this.merlinPhoneOpen = false;
  }

  haxButtonOp(e) {
    let exec = e.target.getAttribute("data-event");
    switch (exec) {
      case "super-daemon":
        // a phone's bar is too narrow for the field: Merlin is a button
        // that opens the search across the whole bar first
        // (same query as the CSS that folds the field, so a 680px wide
        // screen that shows the button also opens across the bar)
        if (
          (globalThis.matchMedia
            ? globalThis.matchMedia("(max-width: 680px)").matches
            : this.responsiveSize === "xs") &&
          e.type === "click" &&
          !this.merlinPhoneOpen
        ) {
          this.merlinPhoneOpen = true;
          this.updateComplete.then(() => {
            this._syncMerlinPopover();
            SuperDaemonInstance.waveWand(
              ["", "*"],
              this.shadowRoot.querySelector("#merlin"),
              null,
            );
          });
          break;
        }
        if (!this._ignoreReset || e.type === "click") {
          const value = this.sdSearch.value;
          if (e.type === "value-changed") {
            if (value) {
              SuperDaemonInstance.waveWand(
                [value, "*"],
                this.shadowRoot.querySelector("#merlin"),
                null,
              );
            }
          } else {
            SuperDaemonInstance.waveWand(
              [value, "*"],
              this.shadowRoot.querySelector("#merlin"),
              null,
            );
          }
          // this will reset UX expectation but also trigger this to run again so need to
          // have weird loop above to ensure it's not going to affect it
          this.sdSearch.value = null;
          // this helps with accessibility
          this.sdSearch.disabled = false;
          this.sdSearch.dragover = false;
          this.sdSearch.droppable = false;
          this.sdSearch.droppableType = null;
        }
        this._ignoreReset = false;
        break;
      case "super-daemon-modal":
        if (!this._ignoreReset || e.type === "click") {
          store.playSound("click");
          SuperDaemonInstance.open();
          HAXStore.haxTray.collapsed = false;
        }
        break;
      case "media-program":
        store.playSound("click");
        SuperDaemonInstance.waveWand(
          ["", "/"],
          this.shadowRoot.querySelector("#merlin"),
          null,
        );
        break;
      case "content-edit":
      case "content-map":
      case "content-add": {
        // switching panels while the tray is open clicks; opening or
        // closing the tray already plays its own open / close
        const wasOpen = !HAXStore.haxTray.collapsed;
        const wasDetail = HAXStore.haxTray.trayDetail;
        if (HAXStore.haxTray.trayDetail == exec) {
          HAXStore.haxTray.collapsed = !HAXStore.haxTray.collapsed;
        } else {
          HAXStore.haxTray.collapsed = false;
        }
        //If HAXStore.haxTray.collapsed by doble click, clear active state
        if (HAXStore.haxTray.collapsed) {
          HAXStore.haxTray.trayDetail = "no-active-tray";
        } else {
          HAXStore.haxTray.trayDetail = exec;
          if (wasOpen && wasDetail !== exec) {
            store.playSound("click");
          }
        }
        break;
      }
      case "undo":
        HAXStore.activeHaxBody.undo();
        break;
      case "redo":
        HAXStore.activeHaxBody.redo();
        break;
      case "view-source": {
        const wasOpen = !HAXStore.haxTray.collapsed;
        const wasDetail = HAXStore.haxTray.trayDetail;
        HAXStore.haxTray.shadowRoot.querySelector("#view-source").openSource();
        if (HAXStore.haxTray.trayDetail == exec) {
          HAXStore.haxTray.collapsed = !HAXStore.haxTray.collapsed;
        } else {
          HAXStore.haxTray.collapsed = false;
        }
        HAXStore.haxTray.trayDetail = exec;
        if (wasOpen && !HAXStore.haxTray.collapsed && wasDetail !== exec) {
          store.playSound("click");
        }
        break;
      }
    }
  }

  /**
   * Their character: the Character view of My Settings (the getting
   * started checklist and older callers still ask for it by this name)
   * @param {Event} [e]
   */
  _openCharacterBuilder(e) {
    return this._openMySettings(e, "character");
  }

  /**
   * "My Learning" in the user menu: the learner dashboard for the whole
   * site in a dialog (my-learning, loaded on first use)
   */
  async _openMyLearning(e) {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    this.closeMenu();
    // the package path, like the wc-registry autoloader uses for the tag,
    // so a page that already shows my-learning shares one definition
    const { openMyLearning } =
      await import("@haxtheweb/haxcms-elements/lib/ui-components/progress/my-learning.js");
    return openMyLearning(this, { title: this.t.myLearning, scope: "site" });
  }

  /**
   * My Settings (user menu, Merlin): what HAX keeps about the person,
   * Character (their avatar), Privacy (third-party services) and Saved on
   * this browser (every remembered setting, to clear), in the same site
   * admin dialog as My Learning. ui/haxcms-my-settings.js is loaded on
   * first use.
   * @param {Event} [e]
   * @param {string} [view] "character" (default), "privacy" or "saved"
   */
  async _openMySettings(e, view = "character") {
    if (e && e.preventDefault) {
      e.preventDefault();
      e.stopPropagation();
    }
    this.closeMenu();
    const { openMySettings } = await import("./ui/haxcms-my-settings.js");
    return openMySettings(this, {
      title: this.t.mySettings,
      view: view,
      userName: this.userName,
      avatarCode: this.userAvatarCode,
      saveLabel: this.t.save,
      cancelLabel: this.t.cancel,
      styles: { ...SITE_ADMIN_TITLEBAR_STYLES, ...SITE_ADMIN_MODAL_SIZE },
    });
  }

  /**
   * Log out from the editor menu, then reload once the server has answered
   * the logout. jwt-login clears the local token first, so reloading on
   * jwt-logged-in false (as this used to) could cut the logout request off
   * and leave the refresh cookie alive, logging the user straight back in
   * (haxtheweb/issues#3209 item 5, already fixed the same way in app-hax).
   * Falls back to a timed reload if no jwt-login-logout-complete arrives.
   */
  _logout() {
    if (this.__logoutReloadPending) {
      return;
    }
    this.__logoutReloadPending = true;
    // unsaved page edits kept in this browser go with the session, so the
    // next person at a shared computer never sees them
    clearAllPageDrafts();
    settleOnce("jwt-login-logout-complete", 5000, () =>
      this._reloadAfterLogout(),
    );
    globalThis.dispatchEvent(
      new CustomEvent("jwt-login-logout", {
        composed: true,
        bubbles: true,
        cancelable: false,
        detail: { redirect: false },
      }),
    );
  }
  _reloadAfterLogout() {
    this.__logoutReloadPending = false;
    globalThis.location.reload();
  }

  firstUpdated(changedProperties) {
    if (super.firstUpdated) {
      super.firstUpdated(changedProperties);
    }
    this._resumeUXStudy();
    // what the site's enabled plugins add: Merlin options and programs, admin
    // elements (haxcms-plugins spec/07 8.3); loaded after first paint
    import("./utils/haxcms-plugin-front-end.js").then(
      ({ loadPluginFrontEnd }) => loadPluginFrontEnd(SuperDaemonInstance),
    );
    this.shadowRoot
      .querySelectorAll("[data-super-daemon-path]")
      .forEach((item) => {
        SuperDaemonInstance.defineOption({
          title: item.getAttribute("data-super-daemon-label"),
          icon: item.getAttribute("data-super-daemon-icon"),
          tags: ["page", "operation", "command", "add", "create"],
          value: {
            target: item,
          },
          context: "CMS",
          eventName: "super-daemon-element-click",
          path: item.getAttribute("data-super-daemon-path"),
        });
      });
    this.sdSearch = this.shadowRoot.querySelector("super-daemon-search");
    SuperDaemonInstance.wandTarget = this.shadowRoot.querySelector("#merlin");
    // load up commands for daemon
    SuperDaemonInstance.defineOption({
      i18n: { context: this, title: "save" },
      title: this.t.save,
      icon: "icons:save",
      tags: ["CMS", "save", "page", "operation", "command"],
      // Links this Merlin option to the Ctrl+Shift+S binding registered in
      // _registerKeyboardShortcuts via the shared shortcut registry.
      shortcut: "cms-save",
      value: {
        target: this,
        method: "_editButtonTap",
      },
      context: "HAX",
      eventName: "super-daemon-element-method",
      path: "CMS/action/save",
    });
    // while editing, the site's Structure is out of reach (leaving would
    // lose the edit); "structure" and "outline" find the page's own block
    // Structure instead of nothing (haxtheweb/issues#3466)
    SuperDaemonInstance.defineOption({
      i18n: { context: this, title: "pageBlockStructure" },
      title: this.t.pageBlockStructure,
      icon: "icons:toc",
      tags: ["HAX", "structure", "outline", "blocks", "page", "panel"],
      value: {
        target: this,
        method: "_openPageBlockStructure",
      },
      context: "HAX",
      eventName: "super-daemon-element-method",
      path: "HAX/panel/structure",
    });
    if (store.platformAllows("insights")) {
      SuperDaemonInstance.defineOption({
        title: this.t.adminSection.replace("{section}", () => this.t.dashboard),
        icon: "hax:graph",
        tags: [
          "CMS",
          "admin",
          "reports",
          "report",
          "data",
          "operation",
          "dashboard",
          "site dashboard",
          "health",
          "insights",
        ],
        value: {
          target: this,
          method: "_reportsButtonTap",
          args: [null, true],
        },
        context: "admin",
        eventName: "super-daemon-element-method",
        path: "CMS/admin/reports",
      });
    }
    SuperDaemonInstance.defineOption({
      i18n: { context: this, title: "edit" },
      title: this.t.edit,
      icon: "hax:page-edit",
      priority: -1500,
      tags: ["CMS", "edit", "page", "operation", "command"],
      // Links this Merlin option to the Ctrl+Shift+E binding registered in
      // _registerKeyboardShortcuts via the shared shortcut registry.
      shortcut: "cms-edit",
      value: {
        target: this,
        method: "_editButtonTap",
      },
      context: "CMS",
      eventName: "super-daemon-element-method",
      path: "CMS/action/edit",
    });
    SuperDaemonInstance.defineOption({
      title: this.t.siteSettings,
      icon: "hax:site-settings",
      tags: ["CMS", "admin", "site", "settings", "operation", "command"],
      // Links this Merlin option to the Ctrl+Shift+7 binding registered in
      // _registerKeyboardShortcuts via the shared shortcut registry.
      shortcut: "cms-site-settings",
      value: {
        target: this,
        method: "_manifestButtonTap",
        args: [{ target: this.shadowRoot.querySelector("#manifestbtn") }],
      },
      context: "admin",
      eventName: "super-daemon-element-method",
      path: "CMS/admin/site-settings",
    });
    SuperDaemonInstance.defineOption({
      title: this.t.adminSection.replace("{section}", () => this.t.about),
      icon: "help",
      tags: ["CMS", "admin", "about", "help", "tutorials", "community"],
      value: {
        target: this,
        method: "_openAboutAdmin",
        args: [true, this.t.about],
      },
      context: "admin",
      eventName: "super-daemon-element-method",
      path: "CMS/admin/about",
    });
    if (store.platformAllows("themeManifest")) {
      SuperDaemonInstance.defineOption({
        title: this.t.adminSection.replace(
          "{section}",
          () => this.t.appearance,
        ),
        icon: "lrn:palette",
        tags: [
          "CMS",
          "admin",
          "appearance",
          "theme",
          "settings",
          "operation",
          "command",
          "color",
          "colour",
          "palette",
          "logo",
          "branding",
          "font",
          "style",
        ],
        value: {
          target: this,
          method: "_openAppearanceSettings",
          args: [true, "Appearance"],
        },
        context: "admin",
        eventName: "super-daemon-element-method",
        path: "CMS/admin/appearance",
      });
      SuperDaemonInstance.defineOption({
        title: this.t.adminSection.replace(
          "{section}",
          () => this.t.themePreview,
        ),
        icon: "image:style",
        tags: [
          "CMS",
          "admin",
          "theme",
          "palette",
          "preview",
          "off-canvas",
          "operation",
          "command",
        ],
        value: {
          target: this,
          method: "_openThemePreview",
        },
        context: "admin",
        eventName: "super-daemon-element-method",
        path: "CMS/admin/theme-preview",
      });
    }
    if (store.platformAllows("seoManifest")) {
      SuperDaemonInstance.defineOption({
        title: this.t.adminSection.replace(
          "{section}",
          () => this.t.seoSettings,
        ),
        icon: "icons:search",
        tags: [
          "CMS",
          "admin",
          "seo",
          "search",
          "engine",
          "settings",
          "operation",
          "command",
        ],
        value: {
          target: this,
          method: "_openSeoAdmin",
          args: [true, "seo"],
        },
        context: "admin",
        eventName: "super-daemon-element-method",
        path: "CMS/admin/seo",
      });
    }
    if (store.platformAllows("authorManifest")) {
      SuperDaemonInstance.defineOption({
        title: this.t.adminSection.replace(
          "{section}",
          () => this.t.authorSettings,
        ),
        icon: "account-circle",
        tags: ["CMS", "admin", "author", "settings", "site settings"],
        value: {
          target: this,
          method: "_openSeoAdmin",
          args: [true, "author"],
        },
        context: "admin",
        eventName: "super-daemon-element-method",
        path: "CMS/admin/author",
      });
    }
    SuperDaemonInstance.defineOption({
      title: this.t.adminSection.replace("{section}", () => this.t.content),
      icon: "editor:insert-drive-file",
      tags: [
        "CMS",
        "admin",
        "content",
        "site settings",
        "operation",
        "publish",
        "unpublish",
        "delete",
        "find",
        "replace",
        "pages",
      ],
      value: {
        target: this,
        method: "_openContentAdmin",
        args: [true],
      },
      context: "admin",
      eventName: "super-daemon-element-method",
      path: "CMS/admin/content",
    });
    // regions are easy to miss: content in a header, footer or sidebar that
    // shows on many pages (haxtheweb/issues#3408). Searching any of those
    // words finds the Regions page, which lists them all.
    if (store.platformAllows("outlineDesigner")) {
      SuperDaemonInstance.defineOption({
        title: this.t.adminSection.replace(
          "{section}",
          () => this.t.regionsSection,
        ),
        icon: HaxUiAdminIcons.regions,
        tags: [
          "CMS",
          "admin",
          "regions",
          "region",
          "header",
          "footer",
          "sidebar",
          "banner",
          "every page",
          "site-wide",
          "appearance",
          "site settings",
        ],
        more: html`<span>${this.t.regionsMerlinDescription}</span>`,
        value: {
          target: this,
          method: "_openAdminRouteFromMerlin",
          args: ["regions"],
        },
        context: "admin",
        eventName: "super-daemon-element-method",
        path: "CMS/admin/regions",
      });
    }
    SuperDaemonInstance.defineOption({
      title: this.t.adminSection.replace("{section}", () => this.t.views),
      icon: "hax:view-gallery",
      tags: ["CMS", "admin", "views", "display", "query", "site settings"],
      value: {
        target: this,
        method: "_openViewsAdmin",
        args: [true],
      },
      context: "admin",
      eventName: "super-daemon-element-method",
      path: "CMS/admin/views",
    });
    if (store.platformAllows("views")) {
      // list the block from its settings alone: importing site-view for them
      // would load every element it can draw results with
      fetch(
        new URL(
          "../ui-components/magic/site-view.haxProperties.json",
          import.meta.url,
        ),
      )
        .then((response) => response.json())
        .then((properties) => {
          this.dispatchEvent(
            new CustomEvent("hax-register-properties", {
              bubbles: true,
              composed: true,
              cancelable: true,
              detail: { tag: "site-view", properties },
            }),
          );
        })
        .catch((error) => console.warn(error));
    }
    if (store.platformAllows("siteManifest")) {
      SuperDaemonInstance.defineOption({
        title: this.t.adminSection.replace("{section}", () => this.t.details),
        icon: "settings",
        tags: ["CMS", "admin", "details", "site", "settings", "metadata"],
        value: {
          target: this,
          method: "_openDetailsAdmin",
          args: [true, "Details"],
        },
        context: "admin",
        eventName: "super-daemon-element-method",
        path: "CMS/admin/details",
      });
      SuperDaemonInstance.defineOption({
        title: this.t.adminSection.replace("{section}", () => this.t.blocks),
        icon: "hax:blocks",
        tags: ["CMS", "admin", "blocks", "settings", "site settings"],
        value: {
          target: this,
          method: "_openAllowedBlocksSettings",
          args: [true, "Blocks"],
        },
        context: "admin",
        eventName: "super-daemon-element-method",
        path: "CMS/admin/blocks",
      });
      SuperDaemonInstance.defineOption({
        title: this.t.adminSection.replace("{section}", () => this.t.editor),
        icon: "hax:page-edit",
        tags: ["CMS", "admin", "editor", "settings", "site settings"],
        value: {
          target: this,
          method: "_openEditorSettings",
          args: [true, "Editor"],
        },
        context: "admin",
        eventName: "super-daemon-element-method",
        path: "CMS/admin/editor",
      });
    }
    SuperDaemonInstance.defineOption({
      title: this.t.adminSection.replace("{section}", () => this.t.features),
      icon: "hax:add-item",
      tags: ["CMS", "admin", "features", "platform", "settings"],
      value: {
        target: this,
        method: "_openPlatformSettings",
        args: [true, "Features"],
      },
      context: "admin",
      eventName: "super-daemon-element-method",
      path: "CMS/admin/features",
    });
    SuperDaemonInstance.defineOption({
      title: this.t.adminSection.replace("{section}", () => this.t.plugins),
      icon: HaxUiAdminIcons.components,
      tags: ["CMS", "admin", "plugins", "plugin", "extend", "settings"],
      value: {
        target: this,
        method: "_openSitePlugins",
        args: [true],
      },
      context: "admin",
      eventName: "super-daemon-element-method",
      path: "CMS/admin/plugins",
    });
    if (store.platformAllows("uploadMedia")) {
      SuperDaemonInstance.defineOption({
        title: this.t.adminSection.replace("{section}", () => this.t.files),
        icon: "icons:folder",
        tags: ["CMS", "admin", "files", "media", "site settings"],
        value: {
          target: this,
          method: "_openFilesAdmin",
          args: [true],
        },
        context: "admin",
        eventName: "super-daemon-element-method",
        path: "CMS/admin/files",
      });
    }
    SuperDaemonInstance.defineOption({
      title: this.t.adminSection.replace(
        "{section}",
        () => this.t.importExport,
      ),
      icon: "icons:file-download",
      tags: [
        "CMS",
        "admin",
        "import",
        "export",
        "transfer",
        "site settings",
        "download",
        "backup",
      ],
      value: {
        target: this,
        method: "_openImportExportDashboard",
        args: [true, "Import / Export"],
      },
      context: "admin",
      eventName: "super-daemon-element-method",
      path: "CMS/admin/import-export",
    });
    SuperDaemonInstance.defineOption({
      i18n: { context: this, title: "logOut" },
      title: this.t.logOut,
      icon: "add",
      tags: ["CMS", "user", "logout"],
      value: {
        target: this,
        method: "_logout",
      },
      context: ["logged-in", "CMS"],
      eventName: "super-daemon-element-method",
      path: "CMS/user/logout",
    });
    // back to My Workbench: the generic workbench icon, never the era one,
    // and through the same link as the user menu so leave checks still run
    SuperDaemonInstance.defineOption({
      i18n: {
        context: this,
        title: this.oneSite ? "systemSettings" : "siteDashboard",
      },
      title: this._backLabel(),
      icon: this.oneSite ? "icons:settings-applications" : "hax:workbench",
      tags: ["CMS", "user", "workbench", "my sites", "sites", "home"],
      value: {
        target: this,
        method: "_goToWorkbench",
      },
      context: ["logged-in", "CMS"],
      eventName: "super-daemon-element-method",
      path: "CMS/user/workbench",
    });

    SuperDaemonInstance.defineOption({
      i18n: { context: this, title: "darkModeToggle" },
      title: this.t.darkModeToggle,
      icon: "device:brightness-medium",
      tags: ["CMS", "dark mode"],
      value: {
        target: this.shadowRoot.querySelector("haxcms-darkmode-toggle"),
        method: "toggle",
      },
      voice: "(toggle) dark mode",
      eventName: "super-daemon-element-method",
      path: "CMS/action/darkMode",
      context: ["CMS"],
    });

    SuperDaemonInstance.defineOption({
      i18n: { context: this, title: "soundToggle" },
      title: this.t.soundToggle,
      icon: "av:volume-up",
      tags: ["CMS", "sound"],
      value: {
        target: this.shadowRoot.querySelector(".soundToggle"),
      },
      eventName: "super-daemon-element-click",
      path: "CMS/action/sound",
      context: ["CMS"],
    });

    // what HAX keeps about the person on this browser: privacy choices and
    // every remembered setting, to see, change and clear
    SuperDaemonInstance.defineOption({
      i18n: { context: this, title: "mySettings" },
      title: this.t.mySettings,
      icon: "hax:user-settings",
      tags: [
        "CMS",
        "settings",
        "my settings",
        "character",
        "avatar",
        "privacy",
        "consent",
        "browser",
        "preferences",
        "clear",
        "dark mode",
        "sound",
      ],
      value: {
        target: this,
        method: "_openMySettings",
        args: [null, "character"],
      },
      eventName: "super-daemon-element-method",
      path: "CMS/user/my-settings",
      context: ["CMS"],
    });

    if (store.platformAllows("outlineDesigner")) {
      SuperDaemonInstance.defineOption({
        title: this.t.adminSection.replace(
          "{section}",
          () => this.t.pageOutline,
        ),
        icon: "hax:site-map",
        tags: [
          "CMS",
          "admin",
          "outline",
          "designer",
          "site outline",
          "operation",
          "command",
          "structure",
          "reorder",
          "move",
          "delete",
          "pages",
        ],
        value: {
          target: this,
          method: "_outlineButtonTap",
          args: [null, true, "Structure"],
        },
        context: "admin",
        eventName: "super-daemon-element-method",
        path: "CMS/admin/structure",
      });
    }
    // Commands people search for by name (haxtheweb/issues#3436): the
    // accessibility review, and deleting / publishing the page they are on
    if (store.platformAllows("insights")) {
      SuperDaemonInstance.defineOption({
        title: this.t.adminSection.replace(
          "{section}",
          () => this.t.accessibilityReview,
        ),
        icon: HaxUiAdminIcons.accessibility,
        tags: [
          "CMS",
          "admin",
          "accessibility",
          "a11y",
          "alt text",
          "headings",
          "captions",
          "contrast",
          "report",
          "review",
        ],
        value: {
          target: this,
          method: "_openAdminRouteFromMerlin",
          args: ["reports-accessibility"],
        },
        context: "admin",
        eventName: "super-daemon-element-method",
        path: "CMS/admin/reports/accessibility",
      });
    }
    if (store.platformAllows("deletePage")) {
      SuperDaemonInstance.defineOption({
        i18n: { context: this, title: "deleteThisPage" },
        title: this.t.deleteThisPage,
        icon: "icons:delete",
        tags: ["CMS", "delete", "remove", "page", "operation", "command"],
        value: {
          target: this,
          method: "_deleteFromMerlin",
        },
        context: "CMS",
        eventName: "super-daemon-element-method",
        path: "CMS/action/delete/page",
      });
    }
    if (store.platformAllows("pageTemplates")) {
      SuperDaemonInstance.defineOption({
        i18n: { context: this, title: "savePageAsTemplate" },
        title: this.t.savePageAsTemplate,
        icon: "hax:templates",
        tags: [
          "CMS",
          "template",
          "templates",
          "save",
          "reuse",
          "page",
          "operation",
          "command",
        ],
        value: {
          target: this,
          method: "_savePageAsTemplate",
        },
        context: "CMS",
        eventName: "super-daemon-element-method",
        path: "CMS/action/save/template",
      });
    }
    SuperDaemonInstance.defineOption({
      i18n: { context: this, title: "publishOrUnpublishThisPage" },
      title: this.t.publishOrUnpublishThisPage,
      icon: "icons:visibility",
      tags: [
        "CMS",
        "publish",
        "unpublish",
        "hide",
        "draft",
        "page",
        "operation",
        "command",
      ],
      value: {
        target: this,
        method: "_togglePublishedFromMerlin",
      },
      context: "CMS",
      eventName: "super-daemon-element-method",
      path: "CMS/action/publish/page",
    });
    // force item to load schema
    SuperDaemonInstance.defineOption({
      i18n: {
        context: this,
        title: "loadComponentSchema",
        "value.name": "loadComponentSchema",
      },
      title: this.t.loadComponentSchema,
      icon: "hax:hax2022",
      tags: ["Developer", "schema", "load", "demo", "testing"],
      eventName: "super-daemon-run-program",
      path: ">hax/loadElement",
      context: [">"],
      value: {
        name: this.t.loadComponentSchema,
        context: ">",
        program: async (input, _values) => {
          const reg = globalThis.WCAutoload.requestAvailability();
          let results = [];
          const tags = Object.keys(reg.registry.list);
          // a schema is an object or the URL of its JSON file; read either
          const gizmos = await Promise.all(
            tags.map((tag) =>
              globalThis.customElements.get(tag)
                ? loadElementGizmo(tag)
                : Promise.resolve(null),
            ),
          );
          tags.forEach((tag, index) => {
            let icon = "hax:hax2022";
            if (gizmos[index] && gizmos[index].icon) {
              icon = gizmos[index].icon;
            }
            if (input == "" || tag.includes(input)) {
              let tmp = {};
              tmp[tag] = reg.registry.list[tag];
              results.push({
                title: tag,
                icon: icon,
                tags: ["schema"],
                value: {
                  target: globalThis.HaxStore.instance,
                  method: "_handleDynamicImports",
                  args: [tmp, globalThis.HaxStore.instance.haxAutoloader],
                },
                eventName: "super-daemon-element-method",
                context: [">", ">hax/loadElement/" + tag],
                path: ">hax/loadElement/" + tag,
              });
            }
          });
          return results;
        },
      },
    });
    // Welcome to HAX program - the most common operations for new users,
    // what can be done right now first: upload, add a page, edit this one
    const welcomeOps = [
      {
        title: this.t.uploadAFile,
        icon: "file-upload",
        tags: ["welcome", "common", "operation"],
        value: {
          target: this,
          method: "executeWelcomeAction",
          args: ["upload-file"],
        },
        eventName: "super-daemon-element-method",
        context: "CMS",
        path: "CMS/welcome/upload-file",
      },
      {
        title: this.t.createANewPage,
        icon: "hax:add-page",
        tags: ["welcome", "common", "operation"],
        shortcut: "cms-add-page",
        value: {
          target: this,
          method: "executeWelcomeAction",
          args: ["create-page"],
        },
        eventName: "super-daemon-element-method",
        context: "addPage",
        path: "CMS/welcome/create-page",
      },
      {
        title: this.t.editThisPage,
        icon: "hax:page-edit",
        tags: ["welcome", "common", "operation"],
        shortcut: "cms-edit",
        value: {
          target: this,
          method: "executeWelcomeAction",
          args: ["edit-page"],
        },
        eventName: "super-daemon-element-method",
        context: "CMS",
        path: "CMS/welcome/edit-page",
      },
      {
        title: this.t.editSiteOutline,
        icon: "hax:site-map",
        tags: ["welcome", "common", "operation"],
        value: {
          target: this,
          method: "executeWelcomeAction",
          args: ["outline-designer"],
        },
        eventName: "super-daemon-element-method",
        context: "outlineDesigner",
        path: "CMS/welcome/outline-designer",
      },
      {
        title: this.t.changeSiteSettings,
        icon: "hax:site-settings",
        tags: ["welcome", "common", "operation"],
        shortcut: "cms-site-settings",
        value: {
          target: this,
          method: "executeWelcomeAction",
          args: ["site-settings"],
        },
        eventName: "super-daemon-element-method",
        context: "admin",
        path: "CMS/welcome/site-settings",
      },
      {
        title: this.t.dontShowThisWelcomeAgain,
        icon: "icons:visibility-off",
        tags: ["welcome", "dismiss", "settings"],
        value: {
          target: this,
          method: "dismissWelcomeProgram",
          args: [],
        },
        eventName: "super-daemon-element-method",
        context: "CMS",
        path: "CMS/welcome/dismiss",
      },
    ];
    // Resolve each welcome op's shortcut id into a display label so the
    // rows render a chip in the welcome program. Bindings are registered in
    // connectedCallback (_registerKeyboardShortcuts) which runs before this
    // firstUpdated hook, so the registry lookups succeed.
    welcomeOps.forEach((op) => {
      if (op.shortcut) {
        op.shortcutLabel = SuperDaemonInstance._resolveShortcutLabel(
          op.shortcut,
        );
      }
    });
    // The "Create a page" option is defined in the constructor, which runs
    // before _registerKeyboardShortcuts (connectedCallback) registers the
    // cms-add-page binding. Re-resolve its shortcut label now that the
    // binding is in the shared registry so the row renders the chip.
    const createPageOption = SuperDaemonInstance.allItems.find(
      (item) => item.path === "CMS/action/add/page",
    );
    if (createPageOption && createPageOption.shortcut) {
      createPageOption.shortcutLabel =
        SuperDaemonInstance._resolveShortcutLabel(createPageOption.shortcut);
    }
    SuperDaemonInstance.defineOption({
      i18n: {
        context: this,
        title: "showGettingStartedTasks",
        "value.placeholder": "gettingStartedPickTask",
      },
      title: this.t.showGettingStartedTasks,
      icon: "hax:hax2022",
      tags: [
        "welcome",
        "tutorial",
        "getting started",
        "onboarding",
        "help",
        "guide",
      ],
      eventName: "super-daemon-run-program",
      path: "CMS/welcome",
      context: ["CMS", "logged-in"],
      priority: 2000, // Low priority to appear at bottom
      value: {
        name: "Show getting started tasks",
        // names the field it opens on, so it isn't just "Filter commands"
        placeholder: this.t.gettingStartedPickTask,
        machineName: "welcome",
        operation: "welcome",
        context: "CMS",
        program: async (_input, _values) => {
          // Five most common operations for new users
          return welcomeOps.filter(
            (item) =>
              item.context === "CMS" ||
              item.context === "admin" ||
              store.platformAllows(item.context),
          );
        },
      },
    });
    // the Konami code, listed with the developer commands so people know
    // the silly extras exist; running it does what typing the code does
    SuperDaemonInstance.defineOption({
      i18n: { context: this, title: "cheatCodes" },
      title: this.t.cheatCodes,
      icon: "hardware:videogame-asset",
      tags: ["Developer", "cheat", "konami", "secret", "fun", "silly"],
      eventName: "super-daemon-element-method",
      path: ">developer/cheat-codes",
      context: [">"],
      // always the very last developer command; the cheats it unlocks sit
      // just above it (haxcms-cheat-codes.js)
      priority: 1000000,
      more: html`<span>${this.t.cheatCodesDescription}</span>`,
      value: {
        target: this,
        method: "_konamiCodeActivated",
        args: [],
      },
    });
    SuperDaemonInstance.defineOption({
      i18n: { context: this, title: "unlockAllThemes" },
      title: this.t.unlockAllThemes,
      icon: "image:style",
      tags: ["Developer", "theme", "hidden", "terrible", "legacy"],
      eventName: "super-daemon-element-method",
      path: ">developer/hax/unlockAllThemes",
      context: [">"],
      value: {
        target: this,
        method: "unlockAllThemes",
        args: [],
      },
    });
    SuperDaemonInstance.defineOption({
      i18n: {
        context: this,
        title: "pageDataFormats",
        "value.name": "pageDataFormats",
      },
      title: this.t.pageDataFormats,
      icon: "hax:code-json",
      tags: [
        "Developer",
        "page",
        "data",
        "format",
        "json",
        "yaml",
        "md",
        "xml",
        "robot",
        "llm",
      ],
      eventName: "super-daemon-run-program",
      path: ">developer/page-as-data",
      context: [">"],
      voice: "page as data",
      value: {
        name: this.t.pageDataFormats,
        machineName: "page-as-data",
        context: ">",
        program: async (input, values) => {
          const { createPageAsDataProgram } =
            await import("./utils/PageAsDataProgram.js");
          const pageAsDataProgram = createPageAsDataProgram(this);
          return await pageAsDataProgram(input, values);
        },
      },
    });
    SuperDaemonInstance.defineOption({
      i18n: {
        context: this,
        title: "uxStudy",
        "value.name": "uxStudy",
      },
      title: this.t.uxStudy,
      icon: "av:fiber-manual-record",
      tags: [
        "Developer",
        "ux",
        "study",
        "usability",
        "record",
        "recording",
        "heatmap",
        "research",
      ],
      eventName: "super-daemon-run-program",
      path: ">developer/ux-study",
      context: [">"],
      voice: "ux study",
      value: {
        name: this.t.uxStudy,
        machineName: "ux-study",
        context: ">",
        program: async (input, values) => {
          const { createUXStudyProgram } =
            await import("./utils/UXStudyRecorder.js");
          return await createUXStudyProgram(this)(input, values);
        },
      },
    });
    // developer mode: turning it on puts the goggles in the top bar; their
    // code (ui/haxcms-goggles.js) is imported the first time they go on
    SuperDaemonInstance.defineOption({
      i18n: { context: this, title: "developerModeGoggles" },
      title: this.t.developerModeGoggles,
      icon: "hax:goggles",
      tags: [
        "Developer",
        "goggles",
        "developer mode",
        "x-ray",
        "inspect",
        "makers",
        "contributors",
        "issue",
        "screenshot",
      ],
      eventName: "super-daemon-element-method",
      path: ">developer/goggles",
      context: [">"],
      more: html`<span>${this.t.developerModeGogglesDescription}</span>`,
      value: {
        target: this,
        method: "toggleDeveloperMode",
        args: [],
      },
    });
    // the goggles by camera: put the real hat and goggles on and HAX sees
    // it (future-traveler-ar); nothing of it loads until it is run
    SuperDaemonInstance.defineOption({
      i18n: { context: this, title: "gogglesCamera" },
      title: this.t.gogglesCamera,
      icon: "hax:goggles",
      tags: [
        "Developer",
        "goggles",
        "camera",
        "augmented reality",
        "AR",
        "hat",
        "glasses",
        "future traveler",
      ],
      eventName: "super-daemon-element-method",
      path: ">developer/goggles-camera",
      context: [">"],
      more: html`<span>${this.t.gogglesCameraDescription}</span>`,
      value: {
        target: this,
        method: "gogglesByCamera",
        args: [],
      },
    });
    // contributing: the goggles lead Merlin's Community group (Tutorials and
    // the Discord follow, from hax-store); turning them on turns on
    // developer mode so their buttons stay in the top bar
    SuperDaemonInstance.defineOption(
      gogglesContributeOption(this, {
        method: "contributeWithGoggles",
        priority: HAX_COMMUNITY_PRIORITY - 1,
        context: HAX_COMMUNITY_CONTEXT.slice(),
      }),
    );
    // and straight into one of their report forms, so searching "report
    // issue" or "translation" still finds what someone came to do
    gogglesShortcutOptions(this, {
      method: "contributeWithGoggles",
      priority: HAX_COMMUNITY_PRIORITY - 1,
      context: HAX_COMMUNITY_CONTEXT.slice(),
    }).forEach((o) => SuperDaemonInstance.defineOption(o));
    // not a developer tool: the same Preview as the top bar button, listed
    // with the everyday actions and showing its Ctrl⇧8 shortcut
    SuperDaemonInstance.defineOption({
      i18n: { context: this, title: "visitorAndDevicePreview" },
      title: this.t.visitorAndDevicePreview,
      icon: "visibility",
      shortcut: "cms-preview",
      tags: [
        "CMS",
        "view",
        "read-only",
        "preview",
        "anonymous",
        "logged out",
        "logged-out",
        "unauthenticated",
        "guest",
        "visitor",
        "view only",
        "device",
        "phone",
        "tablet",
      ],
      eventName: "super-daemon-element-method",
      path: "CMS/action/preview",
      context: ["CMS"],
      more: html`<span>${this.t.previewDescription}</span>`,
      voice: "preview",
      value: {
        target: this,
        method: "enterPreview",
        args: [],
      },
    });
    // force item to load schema
    SuperDaemonInstance.defineOption({
      i18n: {
        context: this,
        title: "switchToAnotherSite",
        "value.name": "switchToAnotherSite",
      },
      title: this.t.switchToAnotherSite,
      icon: "hax:hax2022",
      tags: ["Developer", "change", "sites", "administration"],
      eventName: "super-daemon-run-program",
      path: "/hax/changeSite",
      context: ["CMS"],
      value: {
        name: this.t.switchToAnotherSite,
        context: "CMS",
        program: async (input, _values) => {
          let results = [];
          // will work in a production haxiam environment to allow hopping between spaces
          await fetch("./../../system/api/v1/sites")
            .then((response) => {
              if (response.ok) {
                return response.json();
              }
              return [];
            })
            .then((manifest) => {
              if (manifest.data && manifest.data.items.length > 0) {
                manifest.data.items.forEach(async (site) => {
                  if (
                    input == "" ||
                    (site.metadata.site &&
                      site.metadata.site.name &&
                      site.metadata.site.name.includes(input) &&
                      store.manifest.metadata.site.name !=
                        site.metadata.site.name)
                  ) {
                    results.push({
                      title: site.title,
                      icon: site.metadata.theme.variables.icon,
                      tags: ["site", site.description],
                      value: {
                        target: this,
                        method: "goToLocation",
                        args: [site.slug],
                      },
                      eventName: "super-daemon-element-method",
                      context: [
                        "/",
                        "/hax/changeSite/" + site.metadata.site.name,
                      ],
                      path: "/hax/changeSite/" + site.metadata.site.name,
                    });
                  }
                });
              }
            });
          return results;
        },
      },
    });

    // Print Options Program
    SuperDaemonInstance.defineOption({
      i18n: {
        context: this,
        title: "printOptions",
        "value.name": "printOptions",
      },
      title: this.t.printOptions,
      icon: "icons:print",
      tags: ["CMS", "print", "page", "site", "pdf"],
      eventName: "super-daemon-run-program",
      path: "CMS/action/print",
      context: ["CMS"],
      voice: "print (options)",
      value: {
        name: this.t.printOptions,
        machineName: "print-options",
        program: async (input, values) => {
          // Import the print program dynamically
          const { createPrintProgram } =
            await import("./utils/PrintProgram.js");
          const printProgram = createPrintProgram(this);
          return await printProgram(input, values);
        },
      },
    });

    // Export Page Program
    SuperDaemonInstance.defineOption({
      i18n: {
        context: this,
        title: "exportThisPage",
        "value.name": "exportThisPage",
      },
      title: this.t.exportThisPage,
      icon: "icons:file-download",
      tags: ["CMS", "export", "page", "download"],
      eventName: "super-daemon-run-program",
      path: "CMS/export/page",
      context: ["CMS", "HAX"],
      voice: "export page",
      value: {
        name: this.t.exportThisPage,
        machineName: "export-page",
        program: async (input, values) => {
          const { createExportPageProgram } =
            await import("./utils/ExportPageProgram.js");
          const exportPageProgram = createExportPageProgram(this);
          return await exportPageProgram(input, values);
        },
      },
    });

    // Export Site Program
    SuperDaemonInstance.defineOption({
      i18n: {
        context: this,
        title: "exportThisSite",
        "value.name": "exportThisSite",
      },
      title: this.t.exportThisSite,
      icon: "icons:file-download",
      tags: ["CMS", "export", "site", "download"],
      eventName: "super-daemon-run-program",
      path: "CMS/export/site",
      context: ["CMS"],
      voice: "export site",
      value: {
        name: this.t.exportThisSite,
        machineName: "export-site",
        program: async (input, values) => {
          const { createExportSiteProgram } =
            await import("./utils/ExportSiteProgram.js");
          const exportSiteProgram = createExportSiteProgram(this);
          return await exportSiteProgram(input, values);
        },
      },
    });

    // Edit Title Program
    SuperDaemonInstance.defineOption({
      i18n: {
        context: this,
        title: "renameThisPage",
        "value.name": "renameThisPage",
        "value.placeholder": "enterNewTitle",
      },
      title: this.t.renameThisPage,
      icon: "editor:title",
      tags: ["CMS", "edit", "title", "metadata"],
      eventName: "super-daemon-run-program",
      path: "CMS/edit/title",
      context: ["CMS"],
      voice: "edit title",
      value: {
        name: this.t.renameThisPage,
        machineName: "edit-title",
        placeholder: this.t.enterNewTitle,
        program: async (input, values) => {
          const { createEditTitleProgram } =
            await import("./utils/EditTitleProgram.js");
          const editTitleProgram = createEditTitleProgram(this);
          return await editTitleProgram(input, values);
        },
      },
    });

    // Edit Description Program
    SuperDaemonInstance.defineOption({
      i18n: {
        context: this,
        title: "updatePageDescription",
        "value.name": "updatePageDescription",
        "value.placeholder": "enterNewDescription",
      },
      title: this.t.updatePageDescription,
      icon: "editor:format-quote",
      tags: ["CMS", "edit", "description", "metadata"],
      eventName: "super-daemon-run-program",
      path: "CMS/edit/description",
      context: ["CMS"],
      voice: "edit description",
      value: {
        name: this.t.updatePageDescription,
        machineName: "edit-description",
        placeholder: this.t.enterNewDescription,
        program: async (input, values) => {
          const { createEditDescriptionProgram } =
            await import("./utils/EditDescriptionProgram.js");
          const editDescriptionProgram = createEditDescriptionProgram(this);
          return await editDescriptionProgram(input, values);
        },
      },
    });

    // Edit Site Title Program: the site-level counterpart of edit-title
    SuperDaemonInstance.defineOption({
      i18n: {
        context: this,
        title: "renameThisSite",
        "value.name": "renameThisSite",
        "value.placeholder": "enterNewTitle",
      },
      title: this.t.renameThisSite,
      icon: "editor:title",
      tags: ["CMS", "edit", "site", "title", "metadata"],
      eventName: "super-daemon-run-program",
      path: "CMS/edit/site-title",
      context: ["CMS"],
      voice: "edit site title",
      value: {
        name: this.t.renameThisSite,
        machineName: "edit-site-title",
        placeholder: this.t.enterNewTitle,
        program: async (input, values) => {
          const { createEditSiteTitleProgram } =
            await import("./utils/EditSiteDetailsProgram.js");
          return await createEditSiteTitleProgram(this)(input, values);
        },
      },
    });

    // Edit Site Description Program
    SuperDaemonInstance.defineOption({
      i18n: {
        context: this,
        title: "updateSiteDescription",
        "value.name": "updateSiteDescription",
        "value.placeholder": "enterNewDescription",
      },
      title: this.t.updateSiteDescription,
      icon: "editor:format-quote",
      tags: ["CMS", "edit", "site", "description", "metadata"],
      eventName: "super-daemon-run-program",
      path: "CMS/edit/site-description",
      context: ["CMS"],
      voice: "edit site description",
      value: {
        name: this.t.updateSiteDescription,
        machineName: "edit-site-description",
        placeholder: this.t.enterNewDescription,
        program: async (input, values) => {
          const { createEditSiteDescriptionProgram } =
            await import("./utils/EditSiteDetailsProgram.js");
          return await createEditSiteDescriptionProgram(this)(input, values);
        },
      },
    });

    // Edit Site Icon Program
    SuperDaemonInstance.defineOption({
      i18n: {
        context: this,
        title: "updateSiteIcon",
        "value.name": "updateSiteIcon",
        "value.placeholder": "typeToSearchIconsByName",
      },
      title: this.t.updateSiteIcon,
      icon: "image:style",
      tags: ["CMS", "edit", "site", "icon", "metadata"],
      eventName: "super-daemon-run-program",
      path: "CMS/edit/site-icon",
      context: ["CMS"],
      voice: "edit site icon",
      value: {
        name: this.t.updateSiteIcon,
        machineName: "edit-site-icon",
        placeholder: this.t.typeToSearchIconsByName,
        program: async (input, values) => {
          const { createEditSiteIconProgram } =
            await import("./utils/EditSiteDetailsProgram.js");
          return await createEditSiteIconProgram(this)(input, values);
        },
      },
    });

    // Edit Site Banner Program
    SuperDaemonInstance.defineOption({
      i18n: {
        context: this,
        title: "updateSiteBanner",
        "value.name": "updateSiteBanner",
        "value.placeholder": "searchSiteImagesOrAddress",
      },
      title: this.t.updateSiteBanner,
      icon: "image:image",
      tags: ["CMS", "edit", "site", "banner", "image", "metadata"],
      eventName: "super-daemon-run-program",
      path: "CMS/edit/site-banner",
      context: ["CMS"],
      voice: "edit site banner",
      value: {
        name: this.t.updateSiteBanner,
        machineName: "edit-site-banner",
        placeholder: this.t.searchSiteImagesOrAddress,
        program: async (input, values) => {
          const { createEditSiteBannerProgram } =
            await import("./utils/EditSiteDetailsProgram.js");
          return await createEditSiteBannerProgram(this)(input, values);
        },
      },
    });

    // Edit Site Banner Alt Text Program
    SuperDaemonInstance.defineOption({
      i18n: {
        context: this,
        title: "updateSiteBannerAlt",
        "value.name": "updateSiteBannerAlt",
        "value.placeholder": "enterNewAltText",
      },
      title: this.t.updateSiteBannerAlt,
      icon: "editor:short-text",
      tags: ["CMS", "edit", "site", "banner", "alt", "metadata"],
      eventName: "super-daemon-run-program",
      path: "CMS/edit/site-banner-alt",
      context: ["CMS"],
      voice: "edit banner alt text",
      value: {
        name: this.t.updateSiteBannerAlt,
        machineName: "edit-site-banner-alt",
        placeholder: this.t.enterNewAltText,
        program: async (input, values) => {
          const { createEditSiteBannerAltProgram } =
            await import("./utils/EditSiteDetailsProgram.js");
          return await createEditSiteBannerAltProgram(this)(input, values);
        },
      },
    });

    // Edit Slug Program
    SuperDaemonInstance.defineOption({
      i18n: {
        context: this,
        title: "updatePageUrlSlug",
        "value.name": "updatePageUrlSlug",
        "value.placeholder": "enterNewSlug",
      },
      title: this.t.updatePageUrlSlug,
      icon: "editor:insert-link",
      tags: ["CMS", "edit", "slug", "url", "metadata"],
      eventName: "super-daemon-run-program",
      path: "CMS/edit/slug",
      context: ["CMS"],
      voice: "edit slug",
      value: {
        name: this.t.updatePageUrlSlug,
        machineName: "edit-slug",
        placeholder: this.t.enterNewSlug,
        program: async (input, values) => {
          const { createEditSlugProgram } =
            await import("./utils/EditSlugProgram.js");
          const editSlugProgram = createEditSlugProgram(this);
          return await editSlugProgram(input, values);
        },
      },
    });

    // Edit Tags Program
    SuperDaemonInstance.defineOption({
      i18n: {
        context: this,
        title: "updatePageTags",
        "value.name": "updatePageTags",
        "value.placeholder": "enterTagsSeparatedByCommas",
      },
      title: this.t.updatePageTags,
      icon: "icons:label",
      tags: ["CMS", "edit", "tags", "metadata"],
      eventName: "super-daemon-run-program",
      path: "CMS/edit/tags",
      context: ["CMS"],
      voice: "edit tags",
      value: {
        name: this.t.updatePageTags,
        machineName: "edit-tags",
        placeholder: this.t.enterTagsSeparatedByCommas,
        // Pre-fill the input with the active page's current tags so the
        // user can edit them in place when launched from Merlin search.
        initialValue: (_values) => {
          const activeItem = toJS(store.activeItem);
          const tags =
            (activeItem && activeItem.metadata && activeItem.metadata.tags) ||
            "";
          return Array.isArray(tags) ? tags.join(", ") : tags;
        },
        program: async (input, values) => {
          const { createEditTagsProgram } =
            await import("./utils/EditTagsProgram.js");
          const editTagsProgram = createEditTagsProgram(this);
          return await editTagsProgram(input, values);
        },
      },
    });

    // Edit Icon Program
    SuperDaemonInstance.defineOption({
      i18n: {
        context: this,
        title: "updatePageIcon",
        "value.name": "updatePageIcon",
        "value.placeholder": "typeToSearchIconsByName",
      },
      title: this.t.updatePageIcon,
      icon: "hax:hax2022",
      tags: ["CMS", "edit", "icon", "metadata"],
      eventName: "super-daemon-run-program",
      path: "CMS/edit/icon",
      context: ["CMS"],
      voice: "edit icon",
      value: {
        name: this.t.updatePageIcon,
        machineName: "edit-icon",
        placeholder: this.t.typeToSearchIconsByName,
        program: async (input, values) => {
          const { createEditIconProgram } =
            await import("./utils/EditIconProgram.js");
          const editIconProgram = createEditIconProgram(this);
          return await editIconProgram(input, values);
        },
      },
    });

    SuperDaemonInstance.defineOption({
      i18n: {
        context: this,
        title: "viewPageRevisions",
        "value.name": "viewPageRevisions",
        "value.placeholder": "openRevisionHistoryForCurrentPage",
      },
      title: this.t.viewPageRevisions,
      icon: "icons:history",
      tags: ["CMS", "edit", "revisions", "history", "metadata"],
      eventName: "super-daemon-run-program",
      path: "CMS/edit/revisions",
      context: ["CMS"],
      voice: "page revisions",
      value: {
        name: this.t.viewPageRevisions,
        machineName: "page-revisions",
        placeholder: this.t.openRevisionHistoryForCurrentPage,
        program: async (_input, _values) => {
          const activeItem = toJS(store.activeItem);
          if (!activeItem || !activeItem.id) {
            return [
              {
                title: this.t.noActivePageSelected,
                icon: "icons:error",
                tags: ["error"],
                value: { disabled: true },
                eventName: "disabled",
                path: this.t.noActivePage,
              },
            ];
          }
          return [
            {
              title: this.t.openRevisionsFor.replace(
                "{title}",
                () => activeItem.title || this.t.currentPageLower,
              ),
              icon: "icons:history",
              tags: ["revisions", "history", "page"],
              value: {
                target: this,
                method: "_openPageRevisionsForActivePage",
                args: [],
              },
              eventName: "super-daemon-element-method",
              path: "CMS/edit/revisions/current",
            },
          ];
        },
      },
    });

    // Core site navigation programs - available regardless of theme
    SuperDaemonInstance.defineOption({
      i18n: {
        context: this,
        title: "openAPageInThisSite",
        "value.name": "openAPageInThisSite",
      },
      title: this.t.openAPageInThisSite,
      icon: "link",
      tags: ["Site", "navigation"],
      eventName: "super-daemon-run-program",
      context: ["CMS"],
      path: "/site/navigation",
      value: {
        name: this.t.openAPageInThisSite,
        context: "CMS",
        program: async (input, _values) => {
          let results = [];
          const manifest = toJS(store.routerManifest) || toJS(store.manifest);
          if (manifest && manifest.items && manifest.items.length > 0) {
            manifest.items.forEach(async (item) => {
              if (
                item.title.toLowerCase().includes(input.toLowerCase()) ||
                input === ""
              ) {
                results.push({
                  title: item.title,
                  icon: "link",
                  tags: ["CMS", "page"],
                  value: {
                    target: globalThis.location,
                    method: "assign",
                    args: [item.slug],
                  },
                  context: ["CMS"],
                  eventName: "super-daemon-element-method",
                  path: "site/navigation/page",
                });
              }
            });
          }
          return results;
        },
      },
    });
    // Share current page program
    SuperDaemonInstance.defineOption({
      i18n: {
        context: this,
        title: "shareCurrentPageLink",
        "value.name": "shareCurrentPageLink",
      },
      title: this.t.shareCurrentPageLink,
      icon: "editor:insert-link",
      tags: [
        "CMS",
        "share",
        "link",
        "copy",
        "url",
        "page",
        "google",
        "classroom",
      ],
      eventName: "super-daemon-run-program",
      context: ["CMS", "HAX"],
      path: "CMS/action/share/page",
      voice: "share page",
      value: {
        name: this.t.shareCurrentPageLink,
        machineName: "share-page-link",
        program: async (input, values) => {
          const { createSharePageProgram } =
            await import("./utils/SharePageProgram.js");
          const sharePageProgram = createSharePageProgram(this);
          return await sharePageProgram(input, values);
        },
      },
    });

    // Core site page linking program - available in HAX editor for linking to pages
    SuperDaemonInstance.defineOption({
      i18n: {
        context: this,
        title: "insertALinkToAPage",
        "value.name": "insertALinkToAPage",
      },
      title: this.t.insertALinkToAPage,
      icon: "hax:file-link-outline",
      tags: ["Search", "pages", "links"],
      eventName: "super-daemon-run-program",
      path: "/sources/site-pages",
      context: ["HAX", "/"],
      // with the media searches, after Insert blocks (see hax-store)
      priority: 15,
      value: {
        name: this.t.insertALinkToAPage,
        context: "/",
        program: async (input, _values) => {
          let results = [];
          const manifest = toJS(store.routerManifest) || toJS(store.manifest);
          if (manifest && manifest.items && manifest.items.length > 0) {
            manifest.items.forEach(async (item) => {
              if (
                item.title.toLowerCase().includes(input.toLowerCase()) ||
                input === ""
              ) {
                results.push({
                  title: item.title,
                  icon: "link",
                  tags: ["CMS", "page"],
                  value: {
                    value: "a",
                    eventName: "insert-tag",
                    properties: {
                      href: item.slug,
                      "data-uuid": item.id,
                    },
                    content: item.title,
                  },
                  context: ["HAX", "/", "/sources/site-pages"],
                  eventName: "hax-super-daemon-insert-tag",
                  path: "/sources/site-pages",
                });
              }
            });
          }
          return results;
        },
      },
    });

    // Keyboard shortcuts program - displays all shortcuts (bindings +
    // markdown triggers) from the shared registry and executes the selected
    // one on click.
    SuperDaemonInstance.defineOption({
      i18n: {
        context: this,
        title: "viewKeyboardShortcuts",
        "value.name": "viewKeyboardShortcuts",
      },
      title: this.t.viewKeyboardShortcuts,
      icon: "hardware:keyboard",
      tags: ["help", "shortcuts", "keyboard", "reference"],
      eventName: "super-daemon-run-program",
      path: "CMS/help/keyboard-shortcuts",
      context: ["CMS"],
      value: {
        name: this.t.viewKeyboardShortcuts,
        context: "CMS",
        program: async (input) => {
          const shortcuts = KeyboardShortcutManagerInstance.getForDisplay();
          // Grouped by mode, the mode the author is in first, so the list
          // reads "what works right now", then "what works in the other mode"
          const now = this.editMode ? "edit" : "view";
          const groupOf = (shortcut) =>
            shortcut.context === "edit" || shortcut.context === "view"
              ? shortcut.context
              : "global";
          const rank = (shortcut) => {
            const group = groupOf(shortcut);
            if (group === now) return 0;
            if (group === "global") return 1;
            return 2;
          };
          const modeName = {
            edit: this.t.shortcutModeEditing,
            view: this.t.shortcutModeViewing,
            global: this.t.shortcutModeAnyMode,
          };
          const sorted = shortcuts
            .map((shortcut, index) => ({ shortcut, index }))
            .sort(
              (a, b) =>
                rank(a.shortcut) - rank(b.shortcut) || a.index - b.index,
            )
            .map((entry) => entry.shortcut);
          const results = [];

          sorted.forEach((shortcut) => {
            const group = groupOf(shortcut);
            const mode =
              group === now
                ? `${modeName[group]} (${this.t.shortcutModeNow})`
                : modeName[group];
            // Filter by search input against the description, label and mode
            const haystack =
              `${shortcut.description || ""} ${shortcut.label || ""} ${mode}`.toLowerCase();
            if (input === "" || haystack.includes(input.toLowerCase())) {
              results.push({
                title: `${mode}: ${shortcut.description} • ${shortcut.label}`,
                icon: "hardware:keyboard",
                tags: ["shortcut", "keyboard", shortcut.context],
                shortcutLabel: shortcut.label,
                value: {
                  shortcutId: shortcut.id,
                },
                context: ["CMS"],
                eventName: "execute-keyboard-shortcut",
                path: "CMS/help/keyboard-shortcuts",
              });
            }
          });

          return results;
        },
      },
    });

    // Keeps a list of disabled platform features, preventing them from re-enabling during menu switches
    if (store.platformConfig && store.platformConfig.features) {
      Object.keys(store.platformConfig.features).forEach((key) => {
        if (store.platformAllows(key)) return;
        // "insights" is the compatibility platform feature key for the Reports context.
        const contextKey = key === "insights" ? "reports" : key;
        // If an option isn't supported, add it to the array so we don't re-enable it
        Object.keys(this.platformContexts).forEach((type) => {
          if (this.platformContexts[type].includes(contextKey)) {
            this.platformContexts[type] = this.platformContexts[type].filter(
              (item) => item !== contextKey,
            );
            SuperDaemonInstance.removeContext(contextKey);
          }
        });
      });
    }

    // Listen for keyboard shortcut execution from Merlin. The row dispatches
    // its value object as the event detail, so e.detail is the { shortcutId }
    // value we pushed in the program above. Resolve the descriptor by id from
    // the shared registry and dispatch it: bindings run their callback when
    // the condition passes; markdown triggers insert their block in edit mode.
    this.addEventListener("execute-keyboard-shortcut", (e) => {
      if (store.adminMode) {
        return;
      }
      const shortcutId = e.detail && e.detail.shortcutId;
      if (!shortcutId) {
        return;
      }
      const descriptor = KeyboardShortcutManagerInstance.getById(shortcutId);
      if (!descriptor) {
        return;
      }
      if (descriptor.type === "markdown") {
        // Markdown triggers only apply in edit mode; insert the block. Skip
        // tagless markdown entries (e.g. inline-token programs like :::)
        // since they open a Merlin program rather than insert a block.
        if (this.editMode && HAXStore.activeHaxBody && descriptor.tag) {
          HAXStore.activeHaxBody.haxInsert(
            descriptor.tag,
            descriptor.content || "",
            {},
          );
        }
        return;
      }
      // Binding shortcut: run its callback when the condition passes.
      if (
        descriptor.callback &&
        descriptor.condition &&
        descriptor.condition()
      ) {
        const syntheticEvent = new KeyboardEvent("keydown", {
          key: descriptor.key,
          ctrlKey: descriptor.ctrl,
          shiftKey: descriptor.shift,
          altKey: descriptor.alt,
          metaKey: descriptor.meta,
          bubbles: true,
        });
        descriptor.callback(syntheticEvent);
      }
    });

    // load user data
    this.dispatchEvent(
      new CustomEvent("haxcms-load-user-data", {
        bubbles: true,
        composed: true,
        cancelable: false,
        detail: true,
      }),
    );

    // Auto-trigger welcome program for first-time users
    this.checkAndTriggerWelcomeProgram();
  }
  // enable lab experiments
  unlockAllThemes() {
    store.showAllThemes = true;
    globalThis.dispatchEvent(
      new CustomEvent("haxcms-theme-picker-refresh", {
        bubbles: true,
        composed: true,
        cancelable: false,
        detail: true,
      }),
    );
    if (typeof store.playSound === "function") {
      store.playSound("coin");
      setTimeout(() => {
        store.playSound("coin2");
      }, 120);
      setTimeout(() => {
        store.playSound("success");
      }, 260);
    }
    if (
      SuperDaemonInstance &&
      typeof SuperDaemonInstance.merlinSpeak === "function"
    ) {
      SuperDaemonInstance.merlinSpeak(this.t.allThemesUnlockedSpeech);
    }
  }

  /**
   * Long-term memory key recording that the getting started welcome has
   * opened on its own for this person. It opens the first time only, on
   * their first site: after that they know what it is and where to find it
   * (Search and commands), so a new site does not show it again
   * (haxtheweb/issues#3435, #3540).
   */
  _welcomeSeenKey() {
    const user =
      store.userData && store.userData.userName
        ? String(toJS(store.userData.userName))
        : "";
    return "hasSeenHaxWelcome:" + user;
  }
  /**
   * The welcome opens on its own only when the person never chose "Don't
   * show this welcome again" and has not seen it before, on any site.
   */
  _welcomeShouldAutoOpen() {
    if (UserScaffoldInstance.readMemory("hasSeenHaxWelcome")) {
      return false;
    }
    const key = this._welcomeSeenKey();
    if (UserScaffoldInstance.readMemory(key)) {
      return false;
    }
    // it was once recorded per site ("hasSeenHaxWelcome:<user>:<site>"):
    // someone who saw it under that record has seen it
    // (haxtheweb/issues#3542 D7)
    const memory = toJS(UserScaffoldInstance.memory) || {};
    return !Object.keys(memory).some(
      (name) => name.startsWith(key + ":") && memory[name],
    );
  }
  /**
   * True while another dialog or admin view is open (Site Settings, a
   * report, a confirm): the welcome waits for it to close instead of
   * opening on top of it (haxtheweb/issues#3542 D7)
   */
  _welcomeBlockedByView() {
    if (this.adminDocked || store.adminMode) {
      return true;
    }
    if (this._getAdminRoutePathFromLocation()) {
      return true;
    }
    const modal =
      globalThis.SimpleModal && globalThis.SimpleModal.requestAvailability
        ? globalThis.SimpleModal.requestAvailability()
        : null;
    return !!(modal && modal.opened);
  }
  /**
   * True when the author is already at work: the page is in edit mode, or
   * keyboard focus is in something they type into (a field or an editable
   * block). The welcome never opens on its own then, because Merlin takes
   * keyboard focus and the rest of what they type would land in Merlin's
   * search (WCAG 3.2.1, no change of context they did not ask for).
   */
  _authorIsBusy() {
    if (store.editMode) {
      return true;
    }
    let active = globalThis.document ? globalThis.document.activeElement : null;
    while (active && active.shadowRoot && active.shadowRoot.activeElement) {
      active = active.shadowRoot.activeElement;
    }
    if (!active) {
      return false;
    }
    return (
      active.isContentEditable === true ||
      ["INPUT", "TEXTAREA", "SELECT"].includes(active.tagName)
    );
  }
  /**
   * True while Merlin shows the getting started welcome
   */
  _welcomeShowing() {
    return (
      SuperDaemonInstance.opened &&
      typeof SuperDaemonInstance.programValue === "function" &&
      SuperDaemonInstance.programValue("operation") === "welcome"
    );
  }

  // Check if user should see welcome program and trigger it
  checkAndTriggerWelcomeProgram() {
    const isMobileWelcomeSuppressed = () => {
      if (globalThis.matchMedia) {
        return globalThis.matchMedia("(max-width: 600px)").matches;
      }
      return this.responsiveSize === "xs";
    };
    // Only trigger if user is logged in and hasn't seen the welcome before
    if (store.isLoggedIn && this._welcomeShouldAutoOpen()) {
      this._watchAuthorInput();
      // Wait for the store and UI to be fully ready
      const triggerWelcome = () => {
        // this runs on a timer, so look again: the welcome may have been
        // dismissed since it was scheduled, Merlin may already be open
        // with a prompt the welcome list must not replace, and the author
        // may already be typing or clicking: opening then would take the
        // keyboard mid-word (haxtheweb/issues#3520). It stays unseen, so
        // it opens on a later visit, and in Merlin as "Show getting started
        // tasks".
        if (
          !this._welcomeShouldAutoOpen() ||
          this.__authorActed ||
          SuperDaemonInstance.opened ||
          this.siteMenuOpen ||
          this.userMenuOpen
        ) {
          this._stopWatchingAuthorInput();
          return;
        }
        // the author started working before the welcome was ready: leave
        // them to it. Not marked seen, so it opens on their next visit
        if (this._authorIsBusy()) {
          return;
        }
        // another dialog or admin view is open: wait for it to close. What
        // they do in it is not "starting work", so the watch pauses and
        // starts again once it has closed
        if (this._welcomeBlockedByView()) {
          this._stopWatchingAuthorInput();
          this.__welcomeWaitedForView = true;
          setTimeout(triggerWelcome, 1000);
          return;
        }
        if (this.__welcomeWaitedForView) {
          this.__welcomeWaitedForView = false;
          this._watchAuthorInput();
          setTimeout(triggerWelcome, 1500);
          return;
        }
        const merlinButton =
          this.shadowRoot && this.shadowRoot.querySelector("#merlin");
        if (store.appReady && merlinButton) {
          // Never auto-trigger welcome mini mode on mobile-sized viewports
          // and only evaluate this after app readiness to avoid startup false
          // positives from default responsive values.
          if (isMobileWelcomeSuppressed()) {
            return;
          }
          // Seen on this site from now on: reloads and page navigation do
          // not bring it back. It stays in Merlin as "Show getting started
          // tasks".
          UserScaffoldInstance.writeMemory(
            this._welcomeSeenKey(),
            true,
            "long",
          );
          // Auto-trigger the welcome program using waveWand for mini mode.
          // searchOnShortcut: the open shortcut goes to search instead of
          // closing it, since the author did not ask for this program
          SuperDaemonInstance.waveWand(
            [
              "", // empty search to show all results
              "CMS", // context
              { operation: "welcome", searchOnShortcut: true }, // values
              "welcome", // program machine name
              "Show getting started tasks", // display name
            ],
            merlinButton, // target for mini mode
            "coin2", // sound
          );
          this._stopWatchingAuthorInput();
        } else {
          // Retry after a short delay if not ready yet
          setTimeout(triggerWelcome, 500);
        }
      };

      // Give some time for everything to initialize
      setTimeout(triggerWelcome, 2000);
    }
  }

  /**
   * While the welcome waits to open on its own, note whether the author
   * starts working (a key or a pointer press anywhere); it then stays shut
   */
  _watchAuthorInput() {
    this._stopWatchingAuthorInput();
    this.__authorActed = false;
    const watch = new AbortController();
    this.__authorInputWatch = watch;
    const acted = () => {
      this.__authorActed = true;
      this._stopWatchingAuthorInput();
    };
    globalThis.addEventListener("keydown", acted, {
      capture: true,
      signal: watch.signal,
    });
    globalThis.addEventListener("pointerdown", acted, {
      capture: true,
      signal: watch.signal,
    });
  }
  _stopWatchingAuthorInput() {
    if (this.__authorInputWatch) {
      this.__authorInputWatch.abort();
      this.__authorInputWatch = null;
    }
  }

  // Method to dismiss the welcome program permanently
  dismissWelcomeProgram() {
    // Mark that the user has seen and dismissed the welcome program
    UserScaffoldInstance.writeMemory("hasSeenHaxWelcome", true, "long");

    // Close Merlin
    SuperDaemonInstance.close();

    // Show confirmation toast
    store.toast(this.t.welcomeProgramDismissed, 5000, {
      hat: "good",
    });
  }

  // Method to execute welcome program actions
  executeWelcomeAction(actionType) {
    // Execute the appropriate action based on type
    switch (actionType) {
      case "create-page":
        // Trigger the add page button
        SuperDaemonInstance.close();
        setTimeout(() => {
          this.shadowRoot.querySelector("#addpagebutton").HAXCMSButtonClick();
        }, 100);
        break;
      case "edit-page":
        // Trigger the edit page button
        this._editButtonTap();
        break;

      case "upload-file":
        // Use waveWand to trigger the file upload program
        SuperDaemonInstance.waveWand(
          [
            "", // empty search to show all file options
            "/", // context for file operations
            { operation: "file-upload" },
            "hax-agent",
            this.t.uploadAFile,
          ],
          this.shadowRoot.querySelector("#merlin"),
          "coin2",
        );
        break;

      case "outline-designer":
        // Trigger the Site Outline
        this._outlineButtonTap();
        break;

      case "site-settings":
        // Trigger the site settings
        this._manifestButtonTap({
          target: this.shadowRoot.querySelector("#manifestbtn"),
        });
        break;

      default:
        console.warn("Unknown welcome action type:", actionType);
    }
  }

  goToLocation(location) {
    globalThis.location = location;
  }
  /**
   * UX study recording (Merlin >developer/ux-study). Closing Merlin uses
   * _closeMerlin() above, which also resets the phone bar.
   */
  _uxStudyStrings() {
    return {
      uxStudyRecording: this.t.uxStudyRecording,
      uxStudyMark: this.t.uxStudyMark,
      uxStudyMarkPrompt: this.t.uxStudyMarkPrompt,
      uxStudyStopAndExport: this.t.uxStudyStopAndExport,
    };
  }
  async startUXStudy(participant = "") {
    const { UXStudyRecorder } = await import("./utils/UXStudyRecorder.js");
    const manifest = toJS(store.manifest);
    let siteName = "";
    let theme = "";
    if (manifest && manifest.metadata) {
      if (manifest.metadata.site && manifest.metadata.site.name) {
        siteName = manifest.metadata.site.name;
      }
      if (manifest.metadata.theme && manifest.metadata.theme.element) {
        theme = manifest.metadata.theme.element;
      }
    }
    UXStudyRecorder.requestAvailability().start({
      participant: participant,
      siteName: siteName,
      theme: theme,
      t: this._uxStudyStrings(),
    });
    this._closeMerlin();
    HAXStore.toast(this.t.uxStudyStarted, 4000, "fit-bottom");
  }
  async markUXStudy(label = "") {
    const { UXStudyRecorder } = await import("./utils/UXStudyRecorder.js");
    const recorder = UXStudyRecorder.requestAvailability();
    if (!recorder.active) {
      HAXStore.toast(this.t.uxStudyNotRecording, 3000, "fit-bottom");
      return;
    }
    if (label) {
      recorder.mark(label);
      this._closeMerlin();
    }
  }
  async stopUXStudy() {
    const { UXStudyRecorder } = await import("./utils/UXStudyRecorder.js");
    const result = UXStudyRecorder.requestAvailability().stopAndExport();
    this._closeMerlin();
    if (result) {
      HAXStore.toast(
        this.t.uxStudyExported.replace("{file}", () => result.fileName),
        4000,
        "fit-bottom",
      );
    } else {
      HAXStore.toast(this.t.uxStudyNotRecording, 3000, "fit-bottom");
    }
  }
  /**
   * A full page reload mid-study resumes the session kept in sessionStorage
   */
  async _resumeUXStudy() {
    let pending = false;
    try {
      pending = !!globalThis.sessionStorage.getItem("haxcms-ux-study-session");
    } catch {
      pending = false;
    }
    if (pending) {
      const { UXStudyRecorder } = await import("./utils/UXStudyRecorder.js");
      UXStudyRecorder.requestAvailability().start({
        resume: true,
        t: this._uxStudyStrings(),
      });
    }
  }
  openPageAsDataFormat(format) {
    const supportedFormats = ["json", "yaml", "md", "xml"];
    if (!format) {
      return;
    }
    const normalizedFormat = format.toLowerCase();
    if (supportedFormats.indexOf(normalizedFormat) === -1) {
      return;
    }
    const activeItem = toJS(store.activeItem);
    if (!activeItem || !activeItem.id) {
      HAXStore.toast(this.t.noActivePageFound, 3000, "fit-bottom");
      return;
    }
    const baseElement = globalThis.document.querySelector("base");
    const baseUrl =
      (baseElement && baseElement.href) || `${globalThis.location.origin}/`;
    try {
      const url = new URL(
        `x/api/v1/items/${encodeURIComponent(String(activeItem.id).trim())}`,
        baseUrl,
      );
      url.searchParams.set("format", normalizedFormat);
      globalThis.location.href = url.toString();
    } catch {
      // intentionally empty
    }
  }
  getCurrentPageShareLink(activeItem = null) {
    let item = activeItem;
    if (!item) {
      item = toJS(store.activeItem);
    }

    let baseHref = "";
    const baseElement = globalThis.document.querySelector("base");
    if (baseElement && baseElement.href) {
      baseHref = baseElement.href;
    } else {
      baseHref = `${globalThis.location.origin}/`;
    }

    let shareUrl = null;
    try {
      if (item && item.slug) {
        shareUrl = new URL(item.slug, baseHref);
      } else {
        shareUrl = new URL(globalThis.location.href);
      }
    } catch {
      return globalThis.location.href;
    }

    if (shareUrl.searchParams && shareUrl.searchParams.has("format")) {
      shareUrl.searchParams.delete("format");
    }
    shareUrl.hash = "";
    return shareUrl.toString();
  }
  async copyCurrentPageShareLink(link = null, pageTitle = null) {
    if (!pageTitle) {
      pageTitle = this.t.currentPageLower;
    }
    const shareLink = link || this.getCurrentPageShareLink();
    if (!shareLink) {
      HAXStore.toast(this.t.noActivePageFoundToShare, 3000, "fit-bottom");
      return;
    }

    let copied = false;
    try {
      if (
        globalThis.navigator &&
        globalThis.navigator.clipboard &&
        globalThis.navigator.clipboard.writeText
      ) {
        await globalThis.navigator.clipboard.writeText(shareLink);

        copied = true;
      }
    } catch {
      copied = false;
    }

    if (!copied) {
      try {
        const textArea = globalThis.document.createElement("textarea");
        // textContent (not .value): a new textarea shows its text as its
        // value, and this keeps the link a plain string to static analysis
        textArea.textContent = shareLink;
        textArea.setAttribute("readonly", "true");
        textArea.style.position = "absolute";
        textArea.style.left = "-9999px";
        globalThis.document.body.appendChild(textArea);
        textArea.select();
        copied = globalThis.document.execCommand("copy");
        globalThis.document.body.removeChild(textArea);
      } catch {
        copied = false;
      }
    }

    if (copied) {
      HAXStore.toast(
        this.t.linkCopiedFor.replace("{title}", () => pageTitle),
        3000,
        "fit-bottom",
      );
    } else {
      HAXStore.toast(this.t.unableToCopyAutomatically, 4000, "fit-bottom");
    }
  }

  // Export methods from ExportPageProgram
  async exportPageAs(format) {
    const { exportPageAs } = await import("./utils/ExportPageProgram.js");
    return exportPageAs.call(this, format);
  }

  async _exportPageAsHTML(content, title) {
    const { _exportPageAsHTML } = await import("./utils/ExportPageProgram.js");
    return _exportPageAsHTML.call(this, content, title);
  }

  async _exportPageAsMarkdown(content, title) {
    const { _exportPageAsMarkdown } =
      await import("./utils/ExportPageProgram.js");
    return _exportPageAsMarkdown.call(this, content, title);
  }

  async _exportPageAsDOCX(content, title) {
    const { _exportPageAsDOCX } = await import("./utils/ExportPageProgram.js");
    return _exportPageAsDOCX.call(this, content, title);
  }

  async _exportPageAsPDF(content, title) {
    const { _exportPageAsPDF } = await import("./utils/ExportPageProgram.js");
    return _exportPageAsPDF.call(this, content, title);
  }

  async _exportPageAsHAXSchema() {
    const { _exportPageAsHAXSchema } =
      await import("./utils/ExportPageProgram.js");
    return _exportPageAsHAXSchema.call(this);
  }

  // Export methods from ExportSiteProgram
  async exportSiteAs(format, options = {}) {
    const { exportSiteAs } = await import("./utils/ExportSiteProgram.js");
    return exportSiteAs.call(this, format, options);
  }

  async _exportSiteAsHTML(manifest, title, baseUrl) {
    const { _exportSiteAsHTML } = await import("./utils/ExportSiteProgram.js");
    return _exportSiteAsHTML.call(this, manifest, title, baseUrl);
  }

  async _exportSiteAsMarkdown(manifest, title, baseUrl) {
    const { _exportSiteAsMarkdown } =
      await import("./utils/ExportSiteProgram.js");
    return _exportSiteAsMarkdown.call(this, manifest, title, baseUrl);
  }

  async _exportSiteAsDOCX(manifest, title, baseUrl) {
    const { _exportSiteAsDOCX } = await import("./utils/ExportSiteProgram.js");
    return _exportSiteAsDOCX.call(this, manifest, title, baseUrl);
  }

  async _exportSiteAsPDF(manifest, title, baseUrl) {
    const { _exportSiteAsPDF } = await import("./utils/ExportSiteProgram.js");
    return _exportSiteAsPDF.call(this, manifest, title, baseUrl);
  }

  async _exportSiteAsEPUB(manifest, title, baseUrl) {
    const { _exportSiteAsEPUB } = await import("./utils/ExportSiteProgram.js");
    return _exportSiteAsEPUB.call(this, manifest, title, baseUrl);
  }

  async _downloadSiteArchive() {
    const { _downloadSiteArchive } =
      await import("./utils/ExportSiteProgram.js");
    return _downloadSiteArchive.call(this);
  }

  async _exportSiteAsSkeleton(manifest, title, baseUrl, options = {}) {
    const { _exportSiteAsSkeleton } =
      await import("./utils/ExportSiteProgram.js");
    return _exportSiteAsSkeleton.call(this, manifest, title, baseUrl, options);
  }

  // Utility methods from both export programs
  _downloadFile(content, filename, mimeType = "text/plain") {
    const blob = new Blob([content], { type: mimeType });
    this._downloadBlob(blob, filename);
  }

  _downloadBlob(blob, filename) {
    const link = globalThis.document.createElement("a");
    link.href = globalThis.URL.createObjectURL(blob);
    link.download = filename;
    link.target = "_blank";
    globalThis.document.body.appendChild(link);
    link.click();
    globalThis.document.body.removeChild(link);
    globalThis.URL.revokeObjectURL(link.href);
  }

  willUpdate(changedProperties) {
    if (super.willUpdate) {
      super.willUpdate(changedProperties);
    }
    // remember where the bar's buttons sit before a mode switch so the
    // ones that stay can slide to their new place (see _animateModeSwitch)
    if (
      changedProperties.has("editMode") &&
      changedProperties.get("editMode") !== undefined &&
      this.shadowRoot
    ) {
      this.__modeSwitchRects = this._topbarButtonRects();
    }
    // Derive reactive display state in willUpdate so it batches into the
    // current update cycle. Setting rpgHat / __editIcon / __editText in
    // updated() scheduled a redundant second update (Lit change-in-update
    // warning). _editModeChanged (called from updated) still sets __editIcon
    // but that becomes a no-op since willUpdate already set it.
    if (
      changedProperties.has("userMenuOpen") &&
      changedProperties.get("userMenuOpen") !== undefined
    ) {
      this.rpgHat = this.userMenuOpen ? "edit" : "none";
    }
    if (
      changedProperties.has("editMode") ||
      changedProperties.has("regionEditing")
    ) {
      if (this.editMode || this.regionEditing) {
        this.rpgHat = "construction";
        this.__editIcon = "icons:save";
      } else {
        this.rpgHat = "none";
        this.__editIcon = "icons:create";
      }
      // Update edit button label when mode changes
      this._updateEditButtonLabel();
    }
    if (changedProperties.has("editMode")) {
      this._auditWatchEditor(this.editMode);
    }
    if (changedProperties.has("responsiveSize")) {
      this._updateEditButtonLabel();
    }
    // Recompute __editText when the i18n t object loads/changes so the edit
    // button label reflects the active locale. Without this, __editText stays
    // stale (the initial English default) until the next editMode/responsiveSize
    // change, and _editModeChanged (in updated) re-setting __editText here
    // would schedule a redundant second update (Lit change-in-update warning).
    if (changedProperties.has("t")) {
      this._updateEditButtonLabel();
    }
  }
  updated(changedProperties) {
    if (super.updated) {
      super.updated(changedProperties);
    }
    if (changedProperties.has("adminDocked")) {
      this._setSiteContentInert(this.adminDocked);
    }
    // one popover at a time: a top bar menu opening closes the welcome
    if (
      ((changedProperties.has("siteMenuOpen") && this.siteMenuOpen) ||
        (changedProperties.has("userMenuOpen") && this.userMenuOpen)) &&
      this._welcomeShowing()
    ) {
      SuperDaemonInstance.close();
    }
    // a preview of edits is only good while those edits are open
    if (
      changedProperties.has("editMode") &&
      changedProperties.get("editMode") !== undefined &&
      this.previewMode
    ) {
      this.exitPreview();
    }
    if (
      changedProperties.has("responsiveSize") &&
      this.responsiveSize !== "xs" &&
      this.merlinPhoneOpen
    ) {
      this.merlinPhoneOpen = false;
    }
    // the bar's groups change width with edit mode; keep Merlin's popover
    // the same width as its field
    if (
      changedProperties.has("editMode") ||
      changedProperties.has("responsiveSize")
    ) {
      this._syncMerlinPopover();
    }
    if (changedProperties.has("editMode") && this.__modeSwitchRects) {
      this._animateModeSwitch(this.__modeSwitchRects);
      this.__modeSwitchRects = null;
    }
    changedProperties.forEach((oldValue, propName) => {
      if (propName == "editMode") {
        // Capture the user's scroll position BEFORE _editModeChanged writes
        // store.editMode. That store write triggers the theme + hax-body
        // autoruns to reflect the edit-mode change, which reflows the page
        // (hiding/showing #slot, mounting/unmounting the editor) and can
        // clamp or otherwise move scrollY. Capturing here (editor UI's own
        // update, before the store propagates) preserves the real position
        // for hax-body to restore on BOTH entering and exiting edit mode.
        if (oldValue !== undefined) {
          HAXStore.__editModeScrollY =
            globalThis.scrollY != null
              ? globalThis.scrollY
              : globalThis.pageYOffset;
        }
        if (oldValue !== undefined) {
          SuperDaemonInstance.close();
        }
        // observer (side effects: store.editMode, tray, daemon contexts;
        // __editIcon set inside is a no-op since willUpdate already set it)
        this._editModeChanged(this[propName], oldValue);
        // notify
        this.dispatchEvent(
          new CustomEvent("edit-mode-changed", {
            detail: this[propName],
          }),
        );
      }
      if (propName == "manifestEditMode") {
        // observer
        this._manifestEditModeChanged(this[propName], oldValue);
        // notify
        this.dispatchEvent(
          new CustomEvent("manifest-edit-mode-changed", {
            detail: this[propName],
          }),
        );
      }
    });
  }
  _redoChanged(e) {
    this.canRedo = e.detail.value;
  }
  _undoChanged(e) {
    this.canUndo = e.detail.value;
  }
  static get properties() {
    return {
      ...super.properties,
      t: {
        type: Object,
      },
      rpgWalk: { type: Boolean },
      /** the site's title, shown in the user menu (it is not in the editor UI otherwise) */
      siteTitle: { type: String, attribute: false },
      userName: {
        type: String,
        attribute: "user-name",
      },
      activeDrag: {
        type: Boolean,
      },
      activeType: {
        type: String,
      },
      activeNode: {
        type: Object,
      },
      activeTagName: {
        type: String,
      },
      /**
       * logged in, drawing the site as a visitor sees it; the bar
       * collapses to a flag at the top right. store.previewMode follows it
       * only while the preview is shown in place (see _syncStorePreview)
       */
      previewMode: {
        type: Boolean,
        reflect: true,
        attribute: "preview-mode",
      },
      /**
       * developer mode (Merlin >developer/goggles), kept per browser: shows
       * the goggles buttons in the top bar. Nothing of the goggles loads
       * until they are first put on.
       */
      developerMode: {
        type: Boolean,
        reflect: true,
        attribute: "developer-mode",
      },
      gogglesOn: {
        type: Boolean,
        attribute: false,
      },
      /**
       * device id from PREVIEW_DEVICES the preview is shown on
       */
      previewDevice: {
        type: String,
        attribute: "preview-device",
      },
      /**
       * tablet / phone turned sideways
       */
      previewSideways: {
        type: Boolean,
      },
      /**
       * light or dark for the preview only; never saved
       */
      previewDark: {
        type: Boolean,
      },
      /** View as: "" full color, or a lens from HAXCMSVisionView.js */
      previewVisionView: {
        type: String,
        attribute: false,
      },
      /**
       * the preview device menu is open
       */
      previewMenuOpen: {
        type: Boolean,
      },
      /**
       * Page check (haxtheweb/issues#3437): "fix", "check", "ok", or ""
       * before the first check
       */
      auditStatus: {
        type: String,
        attribute: "audit-status",
        reflect: true,
      },
      auditFindings: {
        type: Array,
      },
      auditMenuOpen: {
        type: Boolean,
      },
      /**
       * The region being edited in place (site-region-editor), by its
       * standard name, or null. The bar shows that it is being edited and
       * its Save, Cancel, Blocks, Undo and Redo act on it
       * (haxtheweb/issues#3408)
       */
      regionEditing: {
        type: String,
        attribute: "region-editing",
        reflect: true,
      },
      /**
       * If we can currently undo based on stack position
       */
      canUndo: {
        type: Boolean,
        attribute: "can-undo",
      },
      /**
       * If we can currently redo based on stack position
       */
      canRedo: {
        type: Boolean,
        attribute: "can-redo",
      },
      rpgHat: { type: String },
      userPicture: {
        type: String,
        attribute: "user-picture",
      },
      /** avatar code from the backend (userData.avatarCode), when it stores one */
      userAvatarCode: {
        type: String,
        attribute: "user-avatar-code",
      },
      userMenuOpen: {
        type: Boolean,
      },
      /** Site settings quick links (under the house) are open */
      siteMenuOpen: {
        type: Boolean,
      },
      /**
       * The one admin dialog is open, docked below the bar. The bar stays
       * usable; the page behind the dialog is inert.
       */
      adminDocked: {
        type: Boolean,
        reflect: true,
        attribute: "admin-docked",
      },
      soundIcon: { type: String },
      darkMode: { type: Boolean, reflect: true, attribute: "dark-mode" },
      backLink: {
        type: String,
      },
      /**
       * On a phone, Merlin is open across the whole bar
       */
      merlinPhoneOpen: {
        type: Boolean,
        reflect: true,
        attribute: "merlin-phone-open",
      },
      backText: {
        type: String,
      },
      __editIcon: {
        type: String,
      },
      __editText: {
        type: String,
      },
      /**
       * small visual lock that events break on initial paint
       */
      painting: {
        type: Boolean,
        reflect: true,
      },
      /**
       * page allowed
       */
      pageAllowed: {
        type: Boolean,
        attribute: "page-allowed",
        reflect: true,
      },
      /**
       * if the page is in an edit state or not
       */
      editMode: {
        type: Boolean,
        reflect: true,
        attribute: "edit-mode",
      },
      /**
       * Manifest editing state
       */
      manifestEditMode: {
        type: Boolean,
        attribute: "manifest-edit-mode",
        reflect: true,
      },
      activeTitle: {
        type: String,
        attribute: "active-title",
      },
      activeItem: {
        type: Object,
      },
      manifest: {
        type: Object,
      },
      /**
       * Current active tray detail (content-edit, content-add, content-map, view-source)
       * mirrored from HAXStore.haxTray.trayDetail so the top bar can expose state
       */
      trayDetail: {
        type: String,
        attribute: "tray-detail",
        reflect: true,
      },
      themePreviewOpen: {
        type: Boolean,
        attribute: "theme-preview-open",
        reflect: true,
      },
      themePreviewCollapsed: {
        type: Boolean,
      },
      __themePreviewReady: {
        type: Boolean,
      },
      /**
       * Whether we're currently on an internal route
       */
      onInternalRoute: {
        type: Boolean,
      },
      /**
       * Fine-grained default contexts under Merlin (used with platformConfig)
       */
      platformContexts: {
        type: Array,
      },
    };
  }
  connectedCallback() {
    super.connectedCallback();
    // a control that a save or a delete takes away hands focus to what is
    // left near it, else to Edit (haxtheweb/issues#3559 S16)
    if (!this.__releaseFocus) {
      this.__releaseFocus = keepFocus(() =>
        this.shadowRoot ? this.shadowRoot.querySelector("#editbutton") : null,
      );
    }
    this._registerTemplateProvider();
    // a file dropped in the editor can have its contents brought in: the
    // file drop question offers it next to the blocks that show the file
    if (!this.__unregisterFileImporter) {
      const editor = this;
      const offTable = HAXStore.registerFileImporter({
        id: "table",
        extensions: ["csv"],
        icon: "image:grid-on",
        get label() {
          return editor.t.importCsvAsTable;
        },
        get desc() {
          return editor.t.importCsvAsTableDesc;
        },
        run: async ({ file, placeHolder }) => {
          // a spreadsheet's CSV often starts with a byte order mark
          const text = (await file.text()).replace(/^\uFEFF/, "");
          const table = this.csvToHtmlTable(text);
          if (!table || !table.querySelector("td, th")) {
            throw new Error("No rows in the CSV file");
          }
          HAXStore.activeHaxBody.haxReplaceNode(placeHolder, table);
          HAXStore.activeNode = table;
        },
      });
      const offContents = HAXStore.registerFileImporter({
        id: "contents",
        extensions: [
          "docx",
          "doc",
          "odt",
          "pdf",
          "md",
          "markdown",
          "txt",
          "html",
          "htm",
        ],
        icon: "hax:html-code",
        // read when asked, so they follow the editor's language
        get label() {
          return editor.t.importFileContents;
        },
        get desc() {
          return editor.t.importFileContentsDesc;
        },
        run: async ({ file, ext, placeHolder }) => {
          // the contents go where the file was dropped
          if (placeHolder && placeHolder.isConnected) {
            this.activeNode = placeHolder;
          }
          await this.processFileContentsBasedOnUserDesire(
            { type: ext, data: file, name: file.name },
            "insert-html",
          );
        },
      });
      this.__unregisterFileImporter = () => {
        offTable();
        offContents();
      };
    }
    // page check while viewing: the saved page as it renders
    if (!this.__auditDispose) {
      this.__auditDispose = autorun(() => {
        const content = toJS(store.activeItemContent);
        const loggedIn = store.isLoggedIn;
        Promise.resolve().then(() => {
          if (loggedIn && !this.editMode) {
            this._auditSaved(content);
          }
        });
      });
    }
    if (this.developerMode) {
      this._watchGoggles(true);
    }
    // ?goggles=<lens>&lang=<language> puts the goggles on for this visit
    this._gogglesFromLink();
    // Merlin's popover covers its field exactly
    this.__boundSyncMerlinPopover = this._syncMerlinPopover.bind(this);
    globalThis.addEventListener("resize", this.__boundSyncMerlinPopover);
    this.updateComplete.then(() => {
      this._syncMerlinPopover();
      // the field's width also moves without a resize (the bar's tools and
      // the page's fonts settle after first paint): follow the field itself
      const search =
        this.shadowRoot && this.shadowRoot.querySelector("#search");
      if (search && globalThis.ResizeObserver && !this.__merlinFieldObserver) {
        this.__merlinFieldObserver = new globalThis.ResizeObserver(
          this.__boundSyncMerlinPopover,
        );
        this.__merlinFieldObserver.observe(search);
      }
    });
    // shortcut suffixes on labels and tooltips are dropped on a phone; redo
    // them when the viewport crosses that line (rotation, resize)
    if (globalThis.matchMedia) {
      this.__shortcutsMedia = globalThis.matchMedia(
        KEYBOARD_SHORTCUTS_HIDDEN_MEDIA,
      );
      this.__boundShortcutsMediaChange = () => {
        this._updateEditButtonLabel();
        this.requestUpdate();
      };
      this.__shortcutsMedia.addEventListener(
        "change",
        this.__boundShortcutsMediaChange,
      );
    }

    // Register keyboard shortcuts
    this._registerKeyboardShortcuts();
    HAXCMSKeyboardShortcutsInstance.enable();

    // Window-level drag listeners so the top-bar drop zone is detectable
    // from anywhere on the screen when NOT in edit mode.
    this.__boundWindowDragEnter = this.__windowDragEnter.bind(this);
    this.__boundWindowDragLeave = this.__windowDragLeave.bind(this);
    this.__boundWindowDragOver = this.__windowDragOver.bind(this);
    this.__boundWindowDrop = this.__windowDrop.bind(this);
    this.__boundWindowDropCleanup = this.__windowDropCleanup.bind(this);
    // the tray's Files view sends people to Files admin to manage files
    this.__boundTrayFilesManage = () => this._openFilesAdmin();
    globalThis.addEventListener(
      "hax-tray-files-manage",
      this.__boundTrayFilesManage,
    );
    globalThis.addEventListener("dragenter", this.__boundWindowDragEnter);
    globalThis.addEventListener("dragleave", this.__boundWindowDragLeave);
    globalThis.addEventListener("dragover", this.__boundWindowDragOver);
    globalThis.addEventListener("drop", this.__boundWindowDrop);
    globalThis.addEventListener("drop", this.__boundWindowDropCleanup, true);

    // Mirror HAX tray detail into this element so we can expose and style active state.
    // IMPORTANT: use the observable HAXStore.trayDetail, not haxTray.trayDetail,
    // so MobX actually tracks and updates this value.
    this.__disposer.push(
      autorun((_reaction) => {
        const _mobx_val_0 = toJS(HAXStore.trayDetail);
        Promise.resolve().then(() => {
          this.trayDetail = _mobx_val_0;
        });
      }),
    );

    // saved templates (haxtheweb/issues#3052): make sure the provider is
    // registered by the time someone is editing
    this.__disposer.push(
      autorun(() => {
        if (store.editMode) {
          Promise.resolve().then(() => this._registerTemplateProvider());
        }
      }),
    );

    // detect changes in platformConfig for internal testing with Merlin
    this.__disposer.push(
      autorun((_reaction) => {
        if (store.platformConfig) {
          // Don't redundantly reload the page on first boot
          if (!this.__initialPlatformConfig) {
            this.requestUpdate();
          } else {
            this.__initialPlatformConfig = false;
          }
        }
      }),
    );

    this.__disposer.push(
      autorun(() => {
        const title =
          store.manifest && store.manifest.title
            ? String(toJS(store.manifest.title))
            : "";
        Promise.resolve().then(() => {
          this.siteTitle = title;
        });
      }),
    );
    // a region open in place (#3408): the bar shows it is being edited
    this.__disposer.push(
      autorun((_reaction) => {
        const _mobx_val_0 = toJS(store.regionEditing);
        Promise.resolve().then(() => {
          const was = this.regionEditing;
          this.regionEditing = _mobx_val_0 || null;
          const tray = HAXStore.haxTray;
          if (!tray || !was === !this.regionEditing) {
            return;
          }
          // the tray opens and closes as it does for the page: open on
          // wide screens, left for the Blocks button on narrow ones
          if (this.regionEditing && this.shouldAutoOpenTrayOnEdit()) {
            // start at Blocks: a Configure panel left from the page is for
            // a block that can't be edited while the region is open
            tray.trayDetail = "content-add";
            tray.collapsed = false;
          } else {
            tray.trayDetail = "no-active-tray";
            tray.collapsed = true;
          }
        });
      }),
    );
    this.__disposer.push(
      autorun((_reaction) => {
        const _mobx_val_0 = toJS(store.userData.userName);
        const _mobx_val_1 = toJS(store.userData.userPicture);
        const _mobx_val_2 = toJS(store.userData.avatarCode);
        Promise.resolve().then(() => {
          if (store.userData) {
            this.userName = _mobx_val_0;
            this.userPicture = _mobx_val_1;
            this.userAvatarCode = _mobx_val_2 || "";
          }
        });
      }),
    );
    this.__disposer.push(
      autorun((_reaction) => {
        const _mobx_val_0 = toJS(store.editMode);
        Promise.resolve().then(() => {
          const previousEditMode = this.editMode;
          const newEditMode = _mobx_val_0;
          this.editMode = newEditMode;
          UserScaffoldInstance.writeMemory("editMode", this.editMode);
          const autoOpenTray = this.shouldAutoOpenTrayOnEdit();
          // When we first enter edit mode and there is an active node selected,
          // prefer the Configure tab over Blocks as the default tray panel.
          if (
            !previousEditMode &&
            newEditMode &&
            autoOpenTray &&
            HAXStore.activeNode &&
            HAXStore.activeNode.tagName
          ) {
            HAXStore.trayDetail = "content-edit";
            if (HAXStore.haxTray) {
              HAXStore.haxTray.trayDetail = "content-edit";
              HAXStore.haxTray.collapsed = !autoOpenTray;
            }
          } else if (!previousEditMode && newEditMode && !autoOpenTray) {
            HAXStore.trayDetail = "no-active-tray";
            if (HAXStore.haxTray) {
              HAXStore.haxTray.trayDetail = "no-active-tray";
              HAXStore.haxTray.collapsed = true;
            }
          }
        });
      }),
    );
    this.__disposer.push(
      autorun((_reaction) => {
        const _mobx_val_0 = toJS(store.adminMode);
        Promise.resolve().then(() => {
          this.manifestEditMode = _mobx_val_0;
        });
      }),
    );
    this.__disposer.push(
      autorun((_reaction) => {
        const _mobx_val_0 = toJS(store.pageAllowed);
        Promise.resolve().then(() => {
          this.pageAllowed = _mobx_val_0;
        });
      }),
    );
    this.__disposer.push(
      autorun((_reaction) => {
        const _mobx_val_0 = toJS(store.activeItem);
        Promise.resolve().then(() => {
          const activeItem = _mobx_val_0;
          this.activeItem = activeItem;
          // update buttons to match since we got a state response
          setTimeout(() => {
            if (!this.shadowRoot) return;
            if (globalThis.appSettings && globalThis.appSettings.backText) {
              this.backText = globalThis.appSettings.backText;
            }
          }, 100);

          if (activeItem && activeItem.id) {
            this.activeTitle = activeItem.title;
            this.onInternalRoute = activeItem._internalRoute || false;
            // Use the store method to determine if editing is allowed
            const supportsEditor = store.currentRouteSupportsHaxEditor();
            // Show the button if editor is supported, regardless of lock status
            store.pageAllowed = supportsEditor;
          } else {
            this.onInternalRoute = false;
            store.pageAllowed = false;
          }
          if (
            this.themePreviewOpen &&
            this._getAdminRoutePathFromLocation() !== "theme-preview"
          ) {
            this.__currentAdminRoutePath = "theme-preview";
            store.adminMode = true;
            this._setAdminRoutePathOnLocation("theme-preview", "replace");
          }
        });
      }),
    );
    this.__disposer.push(
      autorun((_reaction) => {
        const _mobx_val_0 = toJS(store.appReady);
        const _mobx_val_1 = toJS(store.isLoggedIn);
        Promise.resolve().then(() => {
          const appReady = _mobx_val_0;
          const isLoggedIn = _mobx_val_1;
          const routePath = this._getAdminRoutePathFromLocation();
          if (
            appReady &&
            isLoggedIn &&
            this.themePreviewOpen &&
            routePath !== "theme-preview"
          ) {
            this.__currentAdminRoutePath = "theme-preview";
            store.adminMode = true;
            this._setAdminRoutePathOnLocation("theme-preview", "replace");
          }
          if (
            appReady &&
            isLoggedIn &&
            routePath &&
            !this.__currentAdminRoutePath
          ) {
            this._applyAdminRoutePath(routePath, 0, true);
          }
        });
      }),
    );
  }
  disconnectedCallback() {
    if (this.__releaseFocus) {
      this.__releaseFocus();
      this.__releaseFocus = null;
    }
    if (
      this.__templateProvider &&
      HAXStore.templateProvider === this.__templateProvider
    ) {
      HAXStore.registerTemplateProvider(null);
    }
    this.__templateProvider = null;
    if (this.__unregisterFileImporter) {
      this.__unregisterFileImporter();
      this.__unregisterFileImporter = null;
    }
    if (this.__auditDispose) {
      this.__auditDispose();
      this.__auditDispose = null;
    }
    this._auditWatchEditor(false);
    this._setSiteContentInert(false);
    this._watchGoggles(false);
    if (this.__previewAbort) {
      this.__previewAbort.abort();
      this.__previewAbort = null;
    }
    if (this.__previewUnlock) {
      this.__previewUnlock();
      this.__previewUnlock = null;
    }
    // never leave the site drawn in preview without a way out
    if (this.previewMode) {
      this.previewMode = false;
      store.previewMode = false;
      store.previewKeepId = null;
      if (store.darkMode !== this.__previewStartDark) {
        store.darkMode = this.__previewStartDark;
      }
    }
    // Unregister keyboard shortcuts
    HAXCMSKeyboardShortcutsInstance.disable();
    globalThis.removeEventListener("resize", this.__boundSyncMerlinPopover);
    if (this.__merlinFieldObserver) {
      this.__merlinFieldObserver.disconnect();
      this.__merlinFieldObserver = null;
    }
    if (this.__menuInsetObserver) {
      this.__menuInsetObserver.disconnect();
      this.__menuInsetObserver = null;
    }
    if (globalThis.document && globalThis.document.documentElement) {
      globalThis.document.documentElement.style.removeProperty(
        "--simple-context-menu-top-inset",
      );
    }
    globalThis.removeEventListener(
      "hax-tray-files-manage",
      this.__boundTrayFilesManage,
    );
    if (SuperDaemonInstance && SuperDaemonInstance.style) {
      [
        ...Object.keys(HAX_UI_DARK_CHROME),
        "--super-daemon-search-width",
        "--super-daemon-width",
      ].forEach((name) => SuperDaemonInstance.style.removeProperty(name));
    }
    Object.keys(this.__menuHoverTimers || {}).forEach((key) => {
      clearTimeout(this.__menuHoverTimers[key]);
    });

    globalThis.removeEventListener("dragenter", this.__boundWindowDragEnter);
    globalThis.removeEventListener("dragleave", this.__boundWindowDragLeave);
    globalThis.removeEventListener("dragover", this.__boundWindowDragOver);
    globalThis.removeEventListener("drop", this.__boundWindowDrop);
    globalThis.removeEventListener("drop", this.__boundWindowDropCleanup, true);
    for (let i in this.__disposer) {
      const disposer = this.__disposer[i];
      if (typeof disposer === "function") {
        disposer();
      } else if (disposer && typeof disposer.dispose === "function") {
        disposer.dispose();
      }
    }
    this.__disposer = [];
    if (this.__shortcutsMedia && this.__boundShortcutsMediaChange) {
      this.__shortcutsMedia.removeEventListener(
        "change",
        this.__boundShortcutsMediaChange,
      );
    }
    this._stopWatchingAuthorInput();
    super.disconnectedCallback();
  }

  /**
   * Update edit button label with appropriate shortcut
   */
  _updateEditButtonLabel() {
    if (this.editMode || this.regionEditing) {
      this.__editText = labelWithShortcut(this.t.save, "Ctrl⇧S");
    } else {
      this.__editText = labelWithShortcut(this.t.edit, "Ctrl⇧E");
    }
  }
  _closeOpenContextMenus(excludeMenu = null, root = globalThis.document) {
    if (!root || !root.querySelectorAll) {
      return;
    }
    const menus = root.querySelectorAll("simple-context-menu");
    menus.forEach((menu) => {
      if (
        menu !== excludeMenu &&
        menu.open &&
        typeof menu.close === "function"
      ) {
        menu.close();
      }
    });
    const descendants = root.querySelectorAll("*");
    descendants.forEach((node) => {
      if (node.shadowRoot) {
        this._closeOpenContextMenus(excludeMenu, node.shadowRoot);
      }
    });
  }

  _openShortcutMenu(button, menu) {
    if (!button || !menu) {
      return false;
    }
    const rect = button.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) {
      return false;
    }
    this._closeOpenContextMenus(menu);
    button.focus();
    if (menu.open) {
      menu.close();
    }
    if (typeof menu.openMenu === "function") {
      menu.openMenu(button);
    } else {
      button.click();
    }
    return true;
  }

  _triggerPageActionsShortcut() {
    const activeItem = toJS(store.activeItem);
    const activeId = activeItem && activeItem.id ? activeItem.id : null;
    let pageBreak = null;
    if (activeId) {
      pageBreak = globalThis.document.querySelector(
        `page-break[item-id="${activeId}"]`,
      );
    }
    if (!pageBreak) {
      pageBreak = globalThis.document.querySelector("page-break");
    }
    if (!pageBreak || !pageBreak.shadowRoot) {
      return false;
    }
    const button = pageBreak.shadowRoot.querySelector("#pageactionsbtn");
    const menu = pageBreak.shadowRoot.querySelector("#menu");
    return this._openShortcutMenu(button, menu);
  }

  _triggerOutlineActionsShortcut() {
    const operations =
      store.pageOperationsElement || store.pageOperationsFallbackElement;
    if (!operations || !operations.isConnected || !operations.shadowRoot) {
      return false;
    }
    const button = operations.shadowRoot.querySelector("#outlineactionsbtn");
    const menu = operations.shadowRoot.querySelector("simple-context-menu");
    return this._openShortcutMenu(button, menu);
  }

  _getDeepActiveElement(root = globalThis.document) {
    if (!root || !root.activeElement) {
      return null;
    }
    let activeElement = root.activeElement;
    while (
      activeElement &&
      activeElement.shadowRoot &&
      activeElement.shadowRoot.activeElement
    ) {
      activeElement = activeElement.shadowRoot.activeElement;
    }
    return activeElement;
  }

  _isElementInsideTag(element, tagName) {
    if (!element || !tagName) {
      return false;
    }
    const normalizedTag = tagName.toUpperCase();
    let current = element;
    while (current) {
      if (current.tagName === normalizedTag) {
        return true;
      }
      const root = current.getRootNode ? current.getRootNode() : null;
      if (root && root.host) {
        current = root.host;
      } else {
        current = current.parentNode;
      }
    }
    return false;
  }

  _focusFirstFocusableElement(root) {
    if (!root || !root.querySelectorAll) {
      return null;
    }
    const selector =
      'input:not([type="hidden"]):not([disabled]), select:not([disabled]), textarea:not([disabled]), button:not([disabled]), [contenteditable="true"], [tabindex]:not([tabindex="-1"])';
    const candidates = root.querySelectorAll(selector);
    for (const candidate of candidates) {
      if (
        candidate &&
        !candidate.hidden &&
        candidate.getAttribute("aria-hidden") !== "true" &&
        typeof candidate.focus === "function"
      ) {
        const style = globalThis.getComputedStyle(candidate);
        if (style.display !== "none" && style.visibility !== "hidden") {
          return candidate;
        }
      }
    }
    const descendants = root.querySelectorAll("*");
    for (const node of descendants) {
      if (node.shadowRoot) {
        const nestedTarget = this._focusFirstFocusableElement(node.shadowRoot);
        if (nestedTarget) {
          return nestedTarget;
        }
      }
    }
    return null;
  }

  _focusTrayForActiveNodeOptions() {
    if (!HAXStore.haxTray || !HAXStore.haxTray.shadowRoot) {
      return false;
    }
    HAXStore.haxTray.collapsed = false;
    HAXStore.haxTray.trayDetail = "content-edit";
    const tryFocusTray = () => {
      let target = this._focusFirstFocusableElement(
        HAXStore.haxTray.shadowRoot.querySelector("#settingsform"),
      );
      if (!target) {
        target = HAXStore.haxTray.shadowRoot.querySelector("#tray-detail");
      }
      if (target && typeof target.focus === "function") {
        target.focus();
        return true;
      }
      return false;
    };
    if (!tryFocusTray()) {
      setTimeout(() => {
        tryFocusTray();
      }, 50);
    }
    return true;
  }

  _focusCurrentActiveNode() {
    if (
      !HAXStore.activeNode ||
      typeof HAXStore.activeNode.focus !== "function"
    ) {
      return false;
    }
    HAXStore.activeNode.focus();
    if (
      HAXStore.isTextElement(HAXStore.activeNode) &&
      typeof HAXStore._positionCursorInNode === "function"
    ) {
      try {
        const range = globalThis.document.createRange();
        const selection = HAXStore.getSelection();
        range.selectNodeContents(HAXStore.activeNode);
        range.collapse(false);
        selection.removeAllRanges();
        selection.addRange(range);
      } catch {
        HAXStore._positionCursorInNode(HAXStore.activeNode, 0);
      }
    }
    return true;
  }

  _triggerEditorTrayFocusShortcut() {
    if (!this.editMode || !HAXStore.haxTray) {
      return false;
    }
    const activeElement = this._getDeepActiveElement();
    const focusedInTray = this._isElementInsideTag(activeElement, "hax-tray");
    if (focusedInTray) {
      return this._focusCurrentActiveNode();
    }
    return this._focusTrayForActiveNodeOptions();
  }

  /**
   * Register all keyboard shortcuts for HAXcms
   */
  _registerKeyboardShortcuts() {
    // Ctrl+Shift+S - Save (only when in edit mode)
    HAXCMSKeyboardShortcutsInstance.register({
      id: "cms-save",
      key: "S",
      ctrl: true,
      shift: true,
      callback: (e) => {
        this._editButtonTap(e);
      },
      condition: () =>
        store.isLoggedIn &&
        ((this.pageAllowed && this.editMode) || !!store.regionEditing),
      description: this.t.shortcutSavePageAndExitEditMode,
      context: "edit",
    });

    // Ctrl+Shift+E - Edit (only when NOT in edit mode)
    HAXCMSKeyboardShortcutsInstance.register({
      id: "cms-edit",
      key: "E",
      ctrl: true,
      shift: true,
      callback: (e) => {
        this._editButtonTap(e);
      },
      condition: () =>
        store.isLoggedIn &&
        this.pageAllowed &&
        !this.editMode &&
        !store.regionEditing,
      description: this.t.shortcutEnterEditMode,
      context: "view",
    });

    // Ctrl+Shift+/ - Cancel editing (register as / not ?)
    HAXCMSKeyboardShortcutsInstance.register({
      key: "/",
      ctrl: true,
      shift: true,
      callback: (e) => {
        this._cancelButtonTap(e);
      },
      condition: () =>
        store.isLoggedIn && (this.editMode || !!store.regionEditing),
      description: this.t.shortcutCancelEditing,
      context: "edit",
    });

    // One chord, one action: see CMS_CHORDS for the full map.
    // Ctrl+Shift+1 - User menu (both modes)
    HAXCMSKeyboardShortcutsInstance.register({
      id: "cms-user-menu",
      key: CMS_CHORDS.userMenu,
      ctrl: true,
      shift: true,
      callback: () => {
        // same focus dynamics as Ctrl+Shift+7: open with the first item
        // focused so arrows / Tab / Enter work straight away; pressing it
        // again while open closes it and returns focus to the avatar
        if (this.userMenuOpen) {
          this.userMenuOpen = false;
          const toggle = this.shadowRoot.querySelector(
            "app-hax-user-menu-toggle",
          );
          const toggleButton =
            toggle && toggle.shadowRoot
              ? toggle.shadowRoot.querySelector("button")
              : null;
          if (toggleButton) {
            toggleButton.focus();
          }
          return;
        }
        this._openUserMenuFromKeyboard();
      },
      condition: () => store.isLoggedIn,
      description: this.t.shortcutOpenUserMenu,
      context: "global",
    });

    // Edit mode: the tray panels, in the order the edit bar shows them
    const trayPanel = (id, key, detail, description, focus) => {
      HAXCMSKeyboardShortcutsInstance.register({
        id: id,
        key: key,
        ctrl: true,
        shift: true,
        callback: () => {
          const tray = HAXStore.haxTray;
          if (!tray) {
            return;
          }
          const inside = tray.shadowRoot && tray.shadowRoot.activeElement;
          if (
            focus &&
            tray.trayDetail === detail &&
            !tray.collapsed &&
            !inside
          ) {
            // open, but the person is elsewhere (Blocks can open with a new
            // page): take them to it. Pressed from inside, it closes
          } else if (tray.trayDetail === detail) {
            tray.collapsed = !tray.collapsed;
          } else {
            tray.trayDetail = detail;
            if (detail === "view-source") {
              tray.shadowRoot.querySelector("#view-source").openSource();
            }
            tray.collapsed = false;
          }
          if (focus && !tray.collapsed) {
            tray.focusTrayDetail();
          }
        },
        condition: () => store.isLoggedIn && this.editMode,
        description: description,
        context: "edit",
      });
    };
    trayPanel(
      "cms-view-source",
      CMS_CHORDS.viewSource,
      "view-source",
      this.t.shortcutViewSource,
      false,
    );
    trayPanel(
      "cms-page-structure",
      CMS_CHORDS.pageStructure,
      "content-map",
      this.t.shortcutPageStructure,
      false,
    );
    trayPanel(
      "cms-blocks",
      CMS_CHORDS.blocks,
      "content-add",
      this.t.shortcutBlocksBrowser,
      true,
    );
    // Configure opens (never toggles) so it can follow the selected block
    HAXCMSKeyboardShortcutsInstance.register({
      id: "cms-configure",
      key: CMS_CHORDS.configure,
      ctrl: true,
      shift: true,
      callback: () => {
        if (HAXStore.haxTray) {
          HAXStore.haxTray.trayDetail = "content-edit";
          HAXStore.haxTray.collapsed = false;
          HAXStore.haxTray.focusTrayDetail();
        }
      },
      condition: () => store.isLoggedIn && this.editMode,
      description: this.t.shortcutConfigurePanel,
      context: "edit",
    });

    // View mode: the top bar menus. None of these chords is used in edit mode
    HAXCMSKeyboardShortcutsInstance.register({
      id: "cms-site-settings",
      key: CMS_CHORDS.siteSettings,
      ctrl: true,
      shift: true,
      callback: () => {
        // the site settings quick links, first one focused
        this._openSiteMenuFromKeyboard();
      },
      condition: () => store.isLoggedIn && !this.editMode,
      description: this.t.shortcutSiteSettingsMenu,
      context: "view",
    });

    HAXCMSKeyboardShortcutsInstance.register({
      id: "cms-add-page",
      key: CMS_CHORDS.addPage,
      ctrl: true,
      shift: true,
      callback: () => {
        if (store.platformAllows("addPage")) {
          const addButton = this.shadowRoot.querySelector("#addpagebutton");
          if (addButton) {
            addButton.HAXCMSButtonClick();
          }
        }
      },
      condition: () => store.isLoggedIn && !this.editMode,
      description: this.t.shortcutAddPage,
      context: "view",
    });

    HAXCMSKeyboardShortcutsInstance.register({
      // the page actions menu (page-break) shows this on its button
      id: "cms-page-actions",
      key: CMS_CHORDS.pageActions,
      ctrl: true,
      shift: true,
      callback: () => {
        if (store.platformAllows("pageBreak")) {
          this._triggerPageActionsShortcut();
        }
      },
      condition: () => store.isLoggedIn && !this.editMode,
      description: this.t.shortcutPageActions,
      context: "view",
    });

    HAXCMSKeyboardShortcutsInstance.register({
      id: "cms-outline-actions",
      key: CMS_CHORDS.outlineActions,
      ctrl: true,
      shift: true,
      callback: () => {
        if (store.platformAllows("outlineDesigner")) {
          this._triggerOutlineActionsShortcut();
        }
      },
      condition: () => store.isLoggedIn && !this.editMode,
      description: this.t.shortcutSiteOutlineActions,
      context: "view",
    });

    // Ctrl+Shift+8 - Preview the site as a visitor sees it. While previewing
    // the shortcut manager is off and _previewKeydown handles Ctrl⇧8 and Esc
    HAXCMSKeyboardShortcutsInstance.register({
      id: "cms-preview",
      key: CMS_CHORDS.preview,
      ctrl: true,
      shift: true,
      callback: () => {
        this.togglePreview();
      },
      condition: () => store.isLoggedIn,
      description: this.t.shortcutPreview,
      context: "global",
    });

    // Ctrl+Shift+' - Jump between text editing and tray options
    HAXCMSKeyboardShortcutsInstance.register({
      key: "'",
      ctrl: true,
      shift: true,
      callback: () => {
        this._triggerEditorTrayFocusShortcut();
      },
      condition: () => store.isLoggedIn && this.editMode,
      description: this.t.shortcutJumpBetweenTextAndTray,
      context: "edit",
      allowInInput: true,
    });
  }

  /**
   * Developer mode on or off (Merlin >developer/goggles). Off takes the
   * goggles off and forgets the setting.
   */
  toggleDeveloperMode() {
    this.developerMode = !this.developerMode;
    if (this.developerMode) {
      writePreference(DEVELOPER_MODE_KEY, true);
      this._watchGoggles(true);
    } else {
      clearPreference(DEVELOPER_MODE_KEY);
      clearPreference(GOGGLES_LENS_KEY);
      this._watchGoggles(false);
      if (this.gogglesOn) {
        import("./ui/haxcms-goggles.js").then((m) =>
          m.GogglesState.set({ on: false }),
        );
      }
      this.gogglesOn = false;
    }
    HAXStore.toast(
      this.developerMode ? this.t.developerModeOn : this.t.developerModeOff,
      3000,
      "fit-bottom",
    );
  }
  /**
   * Merlin's "Contribute with the goggles": developer mode on (so the
   * goggles' buttons are in the top bar) and the goggles on, on `lens` when
   * given, else the lens used last. A Merlin shortcut also passes `kind`, the
   * Flag form's kind of report (bug, wish, docs, a11y) to open on.
   * @param {string} lens
   * @param {string} kind
   */
  async contributeWithGoggles(lens, kind) {
    if (!this.developerMode) {
      this.toggleDeveloperMode();
    }
    const { GogglesState } = await import("./ui/haxcms-goggles.js");
    const change = {
      on: true,
      lensOn: true,
      flagKind: typeof kind === "string" && kind ? kind : null,
    };
    if (typeof lens === "string" && lens) {
      change.lens = lens;
      change.person = null;
    }
    GogglesState.set(change);
  }
  /**
   * Merlin's "goggles by camera": the camera picture in picture
   * (future-traveler-ar) in the corner. The hat or goggles going on puts the
   * real goggles on, coming off or stopping takes them off. It is removed
   * once stopped, so nothing keeps running; when the camera or tracking
   * could not start it stays, to say why.
   */
  async gogglesByCamera() {
    await import("@haxtheweb/future-traveler-ar/future-traveler-ar.js");
    let cam = globalThis.document.querySelector("future-traveler-ar");
    if (!cam) {
      cam = globalThis.document.createElement("future-traveler-ar");
      cam.addEventListener("future-traveler-ar-changed", (e) => {
        // the editor shows goggles mode: its own goggles and top bar buttons
        e.preventDefault();
        if (e.detail.goggles) {
          this.contributeWithGoggles();
        } else {
          this._gogglesOff();
        }
      });
      cam.addEventListener("future-traveler-ar-stopped", (e) => {
        this._gogglesOff();
        if (e.detail && e.detail.reason === "user" && cam.parentNode) {
          cam.remove();
        }
      });
      globalThis.document.body.appendChild(cam);
    }
    cam.start();
  }
  /** the goggles off, when they are on */
  _gogglesOff() {
    if (this.gogglesOn) {
      import("./ui/haxcms-goggles.js").then((m) =>
        m.GogglesState.set({ on: false }),
      );
    }
  }
  /** this page with ?goggles=<lens>, which puts the goggles on as it loads */
  _gogglesLinkHref(lens) {
    try {
      const u = new URL(globalThis.location.href);
      u.searchParams.set("goggles", lens);
      return u.href;
    } catch {
      return "?goggles=" + encodeURIComponent(lens);
    }
  }
  /** Merlin found nothing: close him and put the goggles on with Flag */
  _flagMissingOption(e) {
    if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) {
      return;
    }
    e.preventDefault();
    SuperDaemonInstance.close();
    this.contributeWithGoggles("flag");
  }
  /** the top bar buttons follow the goggles' state while developer mode is on */
  _watchGoggles(on) {
    if (on && !this.__gogglesSync) {
      this.__gogglesSync = (e) => {
        this.gogglesOn = !!e.detail.on;
      };
      globalThis.addEventListener("haxcms-goggles-changed", this.__gogglesSync);
    } else if (!on && this.__gogglesSync) {
      globalThis.removeEventListener(
        "haxcms-goggles-changed",
        this.__gogglesSync,
      );
      this.__gogglesSync = null;
    }
  }
  /**
   * A link can put the goggles on: ?goggles=code|makers|flag|translate, and
   * for the Translate lens &lang=<language> (a BCP 47 tag). A replay link
   * adds &goggles-at=<mark> to hold still on the piece it was made for. Developer mode is
   * on for this visit only; nothing about it is saved. The language becomes
   * the translator's language, so the page opens in it with the lens on.
   */
  async _gogglesFromLink() {
    if (
      !globalThis.location ||
      globalThis.location.search.indexOf("goggles=") === -1
    ) {
      return;
    }
    const { gogglesFromLink, TRANSLATE_LANG_KEY } =
      await import("./ui/haxcms-goggles-translate.js");
    const asked = gogglesFromLink();
    if (!asked) {
      return;
    }
    if (!this.developerMode) {
      this.developerMode = true;
      this._watchGoggles(true);
    }
    if (asked.lang) {
      writePreference(TRANSLATE_LANG_KEY, asked.lang);
    }
    const { GogglesState } = await import("./ui/haxcms-goggles.js");
    GogglesState.set({
      on: true,
      lens: asked.lens,
      lensOn: true,
      person: null,
      flagKind: asked.kind || null,
    });
    // a replay link (browser.hax.cloud) also names the piece to hold still on
    if (asked.at) {
      const { parseMark } = await import("./ui/haxcms-goggles-report.js");
      const goggles = globalThis.document.querySelector("haxcms-goggles");
      if (goggles) {
        goggles.holdAt(parseMark(asked.at));
      }
    }
  }
  async toggleGoggles() {
    const { GogglesState } = await import("./ui/haxcms-goggles.js");
    // the lens chosen last stays chosen; GogglesState remembers it
    GogglesState.set({ on: !GogglesState.on, lensOn: true });
  }
  /**
   * The goggles' buttons, only in developer mode: put them on or take them
   * off, and (while they are on) the lenses off so the system can be used
   * with the rims still showing.
   */
  _renderGogglesButtons() {
    return html`
      <simple-toolbar-button
        id="gogglesbutton"
        class="top-bar-button"
        icon="hax:goggles"
        label="${this.gogglesOn ? this.t.gogglesTakeOff : this.t.gogglesPutOn}"
        voice-command="goggles"
        ?active="${this.gogglesOn}"
        icon-position="${this.getIconPosition(this.responsiveSize)}"
        @click="${this.toggleGoggles}"
      ></simple-toolbar-button>
    `;
  }
  /**
   * Preview controls in the bar's right group, just left of the HAX mark:
   * the Preview button, and while previewing the device button, the device
   * menu and (while editing) the unsaved edits pill.
   */
  _renderPreviewControls() {
    const device = previewDevice(this.previewDevice);
    return html`
      <div
        class="toolbar-buttons preview-toolbar-buttons"
        role="group"
        part="preview-controls"
      >
        ${
          this.previewMode && this.editMode && this.__previewUnsaved
            ? html`<span class="preview-chip"
                >${this.t.previewUnsavedShown}</span
              >`
            : ``
        }
        ${
          this.previewMode
            ? html`<app-hax-user-menu
                id="previewmenu"
                part="preview-menu"
                align="end"
                label="${this.t.previewDevice}"
                data-menu="preview"
                ?is-open="${this.previewMenuOpen}"
                @is-open-changed="${this._previewMenuOpenChanged}"
              >
                <button
                  slot="menuButton"
                  type="button"
                  id="previewdevicebutton"
                  class="preview-device-button"
                  aria-haspopup="true"
                  aria-expanded="${this.previewMenuOpen ? "true" : "false"}"
                  aria-label="${this.t.previewDevice}: ${this.t[device.label]}"
                  @click="${this._togglePreviewMenu}"
                >
                  <simple-icon-lite
                    icon="${device.icon}"
                    aria-hidden="true"
                  ></simple-icon-lite>
                  <span class="preview-device-label"
                    >${this.t[device.label]}</span
                  >
                  <simple-icon-lite
                    icon="icons:arrow-drop-down"
                    aria-hidden="true"
                  ></simple-icon-lite>
                </button>
                ${PREVIEW_DEVICES.map(
                  (d) =>
                    html`<app-hax-user-menu-button
                      slot="main-menu"
                      data-device="${d.id}"
                      icon="${d.icon}"
                      label="${this.t[d.label]}"
                      ?current="${d.id === device.id}"
                      @click="${this._previewDeviceTap}"
                    ></app-hax-user-menu-button>`,
                )}
                <div
                  slot="post-menu"
                  class="preview-menu-row"
                  ?data-disabled="${!device.rotates}"
                  role="group"
                  aria-label="${this.t.previewOrientation}"
                >
                  <simple-icon-lite
                    icon="device:screen-rotation"
                    aria-hidden="true"
                  ></simple-icon-lite>
                  <span class="preview-row-label"
                    >${this.t.previewOrientation}</span
                  >
                  <span class="preview-seg">
                    <button
                      type="button"
                      aria-pressed="${!this.previewSideways ? "true" : "false"}"
                      ?disabled="${!device.rotates}"
                      @click="${() => this._setPreviewSideways(false)}"
                    >
                      ${this.t.previewUpright}
                    </button>
                    <button
                      type="button"
                      aria-pressed="${this.previewSideways ? "true" : "false"}"
                      ?disabled="${!device.rotates}"
                      @click="${() => this._setPreviewSideways(true)}"
                    >
                      ${this.t.previewSideways}
                    </button>
                  </span>
                </div>
                <button
                  slot="post-menu"
                  type="button"
                  id="previewdarktoggle"
                  class="soundToggle"
                  aria-pressed="${this.previewDark ? "true" : "false"}"
                  @click="${this._togglePreviewDark}"
                >
                  <simple-icon-lite
                    icon="image:brightness-4"
                    aria-hidden="true"
                  ></simple-icon-lite>
                  <span class="sound-label">${this.t.previewDarkMode}</span>
                  <span class="hax-ui-switch" aria-hidden="true"
                    ><span class="knob"></span
                  ></span>
                </button>
                ${
                  store.platformAllows("themeManifest")
                    ? html`<app-hax-user-menu-button
                        slot="post-menu"
                        data-testid="haxcms-site-editor-ui-try-look"
                        icon="image:palette"
                        label="${this.t.tryDifferentLook}"
                        description="${this.t.tryDifferentLookDescription}"
                        @click="${this._previewTryLook}"
                      ></app-hax-user-menu-button>`
                    : ``
                }
                <div slot="post-menu" class="preview-menu-row preview-view-as">
                  <simple-icon-lite
                    icon="image:remove-red-eye"
                    aria-hidden="true"
                  ></simple-icon-lite>
                  <simple-fields-field
                    class="hax-ui-simple-field compact"
                    data-testid="haxcms-site-editor-ui-view-as"
                    type="select"
                    label="${this.t.viewAs}"
                    .value="${this.previewVisionView}"
                    .itemsList="${availableVisionViews().map((view) => ({
                      value: view.value,
                      text: this.t[view.label],
                    }))}"
                    @value-changed="${this._previewVisionViewChanged}"
                  ></simple-fields-field>
                </div>
              </app-hax-user-menu>`
            : ``
        }
        ${this.developerMode && !this.previewMode ? this._renderGogglesButtons() : ``}
        ${this._renderAuditMenu()}
        <simple-toolbar-button
          id="previewbutton"
          class="top-bar-button"
          icon="icons:visibility"
          label="${labelWithShortcut(this.previewMode ? this.t.exitPreview : this.t.userPreview, chord("preview"))}"
          voice-command="preview (site)"
          ?active="${this.previewMode}"
          icon-position="${this.getIconPosition(this.responsiveSize)}"
          @click="${this.togglePreview}"
        ></simple-toolbar-button>
      </div>
    `;
  }

  _previewMenuOpenChanged(e) {
    if (!e || !e.detail || typeof e.detail.value !== "boolean") {
      return;
    }
    if (this.previewMenuOpen !== e.detail.value) {
      this.previewMenuOpen = e.detail.value;
    }
  }

  /**
   * a frame is used for any device size, and for unsaved edits (the live
   * editor underneath is never changed by preview)
   */
  _previewFramed() {
    return !!(
      this.previewMode &&
      (this.previewDevice !== "window" || this.editMode)
    );
  }

  _renderPreviewStage() {
    if (!this._previewFramed()) {
      return ``;
    }
    if (!this.__previewSrc) {
      // this page on this origin, without query or hash
      this.__previewSrc = previewFrameSrc(globalThis.location);
    }
    const viewport = {
      width: globalThis.innerWidth || 1280,
      height: globalThis.innerHeight || 800,
    };
    const device = previewDevice(this.previewDevice);
    const size = previewFrameSize(this.previewDevice, this.previewSideways, {
      // room for the flag above and the caption below
      width: viewport.width - 32,
      height: viewport.height - 64 - 48,
    });
    const full = size.full;
    const width = full ? viewport.width : size.width;
    const height = full ? viewport.height : size.height;
    const scale = full ? 1 : size.scale;
    const deviceClass = full ? "" : size.rotates ? "bezel" : "monitor";
    const percent = Math.round(scale * 100);
    return html`
      <div class="preview-stage ${full ? "full" : ""}" part="preview-stage">
        ${
          this.previewDevice !== "window"
            ? html`<button
                type="button"
                id="previewstageclose"
                class="preview-stage-close"
                title="${this.t.previewCloseDevice.replace(
                  "{device}",
                  () => this.t[device.label],
                )}"
                aria-label="${this.t.previewCloseDevice.replace(
                  "{device}",
                  () => this.t[device.label],
                )}"
                @click="${this._previewBackToWindow}"
              >
                <simple-icon-lite
                  icon="icons:close"
                  aria-hidden="true"
                ></simple-icon-lite>
              </button>`
            : ``
        }
        <div
          class="preview-device ${deviceClass}"
          style=${styleMap({
            width: Math.round(width * scale) + "px",
            height: Math.round(height * scale) + "px",
          })}
        >
          <iframe
            name="${previewFrameName(this.__previewKeepId)}"
            title="${this.t.previewFrameTitle}"
            src="${this.__previewSrc}"
            style=${styleMap({
              width: width + "px",
              height: height + "px",
              transform: "scale(" + scale + ")",
            })}
            @load="${this._previewFrameLoaded}"
          ></iframe>
        </div>
        ${
          full
            ? ``
            : html`<span class="preview-caption"
                >${this.t.previewShownAt
                  .replace("{device}", () => this.t[device.label])
                  .replace("{percent}", () => String(percent))}</span
              >`
        }
      </div>
    `;
  }

  /**
   * Preview the site as a visitor sees it, or close preview
   * (Ctrl⇧8, haxtheweb/issues#2951)
   */
  togglePreview() {
    if (this.previewMode) {
      this.exitPreview();
    } else {
      this.enterPreview();
    }
  }

  /**
   * dialogs (site admin, outline, page settings) can hold unsaved work, so
   * preview waits until they are closed
   */
  _previewBlockedByDialog() {
    const modal =
      globalThis.SimpleModal && globalThis.SimpleModal.requestAvailability
        ? globalThis.SimpleModal.requestAvailability()
        : null;
    return !!(modal && modal.opened);
  }

  /**
   * store.previewMode drives what the page itself draws (themes, pencils,
   * the menu). It is on only while the preview is shown in place: a framed
   * preview (a device size, or unsaved edits) is drawn by the frame's own
   * store, and the page underneath, including an open edit, is left alone.
   */
  _syncStorePreview() {
    const inPlace = !!(this.previewMode && !this._previewFramed());
    if (inPlace) {
      // keep first, so the menu never recomputes without it
      store.previewKeepId = this.__previewKeepId;
      store.previewMode = true;
    } else {
      store.previewMode = false;
      store.previewKeepId = null;
    }
  }

  async enterPreview() {
    if (this.previewMode || this.__previewEntering || !store.isLoggedIn) {
      return false;
    }
    if (this._previewBlockedByDialog()) {
      store.toast(this.t.previewDialogOpen, 3000, { hat: "random" });
      return false;
    }
    this.__previewEntering = true;
    try {
      // the page preview started on stays visible, with its parents, even
      // if it is unpublished
      const activeItem = toJS(store.activeItem);
      this.__previewKeepId = activeItem && activeItem.id ? activeItem.id : null;
      this.__previewStartDark = !!store.darkMode;
      this.previewDark = this.__previewStartDark;
      this.previewDevice = "window";
      this.previewSideways = false;
      this.previewMenuOpen = false;
      this.__previewSrc = null;
      this.__previewContent = null;
      this.__previewUnsaved = false;
      this.__previewActiveNode = null;
      if (this.editMode && HAXStore.activeHaxBody) {
        // nothing typed can land in the hidden editor while previewing
        const focused = this._getDeepActiveElement();
        if (focused && focused.blur) {
          focused.blur();
        }
        this.__previewActiveNode = HAXStore.activeNode;
        // exactly what Save would send; the editor itself is left alone
        this.__previewContent = await HAXStore.activeHaxBody.haxToContent();
        this.__previewUnsaved =
          comparablePageHTML(this.__previewContent) !==
          comparablePageHTML(this._originalContent);
      }
      // while previewing only Esc and Ctrl⇧8 do anything; the rest of the
      // editor's shortcuts would act on tools that are not on screen
      HAXCMSKeyboardShortcutsInstance.disable();
      this.__previewAbort = new AbortController();
      const signal = this.__previewAbort.signal;
      globalThis.document.addEventListener(
        "keydown",
        (e) => this._previewKeydown(e),
        { signal, capture: true },
      );
      globalThis.addEventListener("resize", () => this.requestUpdate(), {
        signal,
      });
      this.previewMode = true;
      this._syncStorePreview();
    } finally {
      this.__previewEntering = false;
    }
    this.updateComplete.then(() => {
      const btn =
        this.shadowRoot && this.shadowRoot.querySelector("#previewbutton");
      if (btn && btn.focus && this.previewMode) {
        btn.focus();
      }
    });
    return true;
  }

  exitPreview() {
    if (!this.previewMode) {
      return false;
    }
    if (this.__previewAbort) {
      this.__previewAbort.abort();
      this.__previewAbort = null;
    }
    if (this.__previewUnlock) {
      this.__previewUnlock();
      this.__previewUnlock = null;
    }
    this.previewMenuOpen = false;
    // View as is a lens for the preview; full color again outside it
    this.previewVisionView = "";
    this.__previewSrc = null;
    this.__previewContent = null;
    this.__previewUnsaved = false;
    this.previewMode = false;
    this._syncStorePreview();
    this.__previewKeepId = null;
    // the preview's light / dark choice was never saved; put back yours
    if (store.darkMode !== this.__previewStartDark) {
      store.darkMode = this.__previewStartDark;
    }
    // after the keypress that closed preview has finished dispatching
    setTimeout(() => {
      if (!this.previewMode && this.isConnected) {
        HAXCMSKeyboardShortcutsInstance.enable();
      }
    }, 0);
    // back to the block you were on
    const activeNode = this.__previewActiveNode;
    this.__previewActiveNode = null;
    if (
      this.editMode &&
      activeNode &&
      activeNode.isConnected &&
      HAXStore.activeNode !== activeNode
    ) {
      HAXStore.activeNode = activeNode;
    }
    this.updateComplete.then(() => {
      const btn =
        this.shadowRoot && this.shadowRoot.querySelector("#previewbutton");
      if (btn && btn.focus) {
        btn.focus();
      }
    });
    return true;
  }

  _isPreviewShortcut(e) {
    return !!(
      e &&
      (e.ctrlKey || e.metaKey) &&
      e.shiftKey &&
      !e.altKey &&
      (e.code === "Digit8" || e.code === "Numpad8")
    );
  }

  _previewKeydown(e) {
    if (!this.previewMode) {
      return;
    }
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopImmediatePropagation();
      this._previewEscape();
      return;
    }
    if (this._isPreviewShortcut(e)) {
      // consume it: the shortcut manager comes back on as preview closes
      // and must not see this same keypress (it would reopen preview)
      e.preventDefault();
      e.stopImmediatePropagation();
      this.exitPreview();
    }
  }

  /**
   * Esc steps back one level: the device menu closes, then a device view
   * goes back to this window, then preview closes
   */
  _previewEscape() {
    if (this.previewMenuOpen) {
      this.previewMenuOpen = false;
      const btn = this.shadowRoot.querySelector("#previewdevicebutton");
      if (btn) {
        btn.focus();
      }
    } else if (this.previewDevice !== "window") {
      this._previewBackToWindow();
    } else {
      this.exitPreview();
    }
  }

  _togglePreviewMenu() {
    this.previewMenuOpen = !this.previewMenuOpen;
  }

  /**
   * close a device view: back to the preview of this window
   */
  _previewBackToWindow() {
    this._setPreviewDevice("window");
    this.updateComplete.then(() => {
      const btn =
        this.shadowRoot &&
        this.shadowRoot.querySelector("#previewdevicebutton");
      if (btn && btn.focus) {
        btn.focus();
      }
    });
  }

  _previewDeviceTap(e) {
    this._setPreviewDevice(e.currentTarget.getAttribute("data-device"));
  }

  _setPreviewDevice(id) {
    const wasFramed = this._previewFramed();
    this.previewDevice = previewDevice(id).id;
    if (!previewDevice(this.previewDevice).rotates) {
      this.previewSideways = false;
    }
    if (wasFramed !== this._previewFramed()) {
      // moving between this window and a frame: what the page draws and
      // the dark choice follow
      this.__previewSrc = null;
      this._syncStorePreview();
      this._applyPreviewDark();
    }
    this.previewMenuOpen = false;
  }

  _setPreviewSideways(sideways) {
    if (previewDevice(this.previewDevice).rotates) {
      this.previewSideways = !!sideways;
    }
  }

  /** User preview's "Try a different look": opens Theme Preview */
  _previewTryLook() {
    this.previewMenuOpen = false;
    this._openThemePreview();
  }

  /** User preview's "View as" choice; fires for its first value too */
  _previewVisionViewChanged(e) {
    const value =
      e && e.detail && typeof e.detail.value === "string" ? e.detail.value : "";
    if (value !== this.previewVisionView) {
      this.previewVisionView = value;
    }
  }

  /**
   * View as, drawn while previewing: a click-through layer over the site and
   * the preview stage that filters what is behind it. The bar, its menus and
   * Theme Preview are above it and keep their color.
   */
  _renderVisionView() {
    const filter = this.previewMode
      ? visionFilterValue(this.previewVisionView)
      : "";
    if (!filter) {
      return ``;
    }
    return html`${visionFilterDefs}
      <div
        class="vision-view"
        aria-hidden="true"
        data-view="${this.previewVisionView}"
        style="backdrop-filter: ${filter}; -webkit-backdrop-filter: ${filter};"
      ></div>`;
  }

  _togglePreviewDark() {
    this.previewDark = !this.previewDark;
    this._applyPreviewDark();
  }

  /**
   * light / dark for what the preview shows: the frame's own store when
   * framed, otherwise this page (the site builder doesn't save it while
   * previewing, and exitPreview puts the author's choice back)
   */
  _applyPreviewDark() {
    const frameStore = this._previewFrameStore();
    if (this._previewFramed()) {
      if (frameStore) {
        frameStore.darkMode = this.previewDark;
      }
      if (store.darkMode !== this.__previewStartDark) {
        store.darkMode = this.__previewStartDark;
      }
    } else if (store.darkMode !== this.previewDark) {
      store.darkMode = this.previewDark;
    }
  }

  _previewFrameStore() {
    const frame =
      this.shadowRoot && this.shadowRoot.querySelector(".preview-stage iframe");
    try {
      return frame &&
        frame.contentWindow &&
        frame.contentWindow.HAXCMS &&
        frame.contentWindow.HAXCMS.instance
        ? frame.contentWindow.HAXCMS.instance.store
        : null;
    } catch {
      return null;
    }
  }

  async _previewFrameLoaded(e) {
    const frame = e.target;
    let win = null;
    try {
      win = frame.contentWindow;
    } catch {
      return;
    }
    if (!win || !this.previewMode) {
      return;
    }
    if (this.__previewUnlock) {
      this.__previewUnlock();
      this.__previewUnlock = null;
    }
    try {
      win.document.addEventListener(
        "keydown",
        (ev) => {
          if (ev.key === "Escape") {
            ev.preventDefault();
            this._previewEscape();
          } else if (this._isPreviewShortcut(ev)) {
            ev.preventDefault();
            this.exitPreview();
          }
        },
        true,
      );
    } catch {
      // the frame followed a link off this site; nothing here to wire up
      return;
    }
    // a preview of unsaved edits stays on its page
    if (this.editMode) {
      this.__previewUnlock = lockPreviewFrame(win, () => {
        store.toast(this.t.previewLinksOff, 3000, { hat: "random" });
      });
    }
    const frameStore = await waitForPreviewStore(win);
    if (!frameStore || !this.previewMode) {
      return;
    }
    frameStore.darkMode = this.previewDark;
    if (this.editMode && typeof this.__previewContent === "string") {
      showContentInPreview(win, frameStore, this.__previewContent);
    }
  }

  /**
   * toggle state on button tap
   */
  _editButtonTap(e) {
    // a region open in place: Save saves it (a locked page does not stop
    // editing a region, which is not the page)
    if (store.regionEditing) {
      this._regionOp("save");
      return false;
    }
    // Check if the active page is locked
    const activeItem = toJS(store.activeItem);
    if (
      activeItem &&
      activeItem.metadata &&
      activeItem.metadata.locked &&
      !this.editMode
    ) {
      store.toast(this.t.pageLockedCannotEdit, 3000, { hat: "error" });
      store.playSound("error");
      return false;
    }

    if (
      this.editMode &&
      HAXStore.haxTray &&
      HAXStore.haxTray.trayDetail === "view-source"
    ) {
      this._confirmHtmlSourceExit(e);
      return false;
    }
    this._toggleEditMode();
  }
  _confirmHtmlSourceExit(e) {
    let confirmDialog = globalThis.document.createElement("hax-confirm-dialog");
    confirmDialog.message = this.t.confirmHtmlSourceExit;
    confirmDialog.confirmLabel = this.t.save;
    confirmDialog.cancelLabel = this.t.cancel;
    confirmDialog.closeOnConfirm = false;
    confirmDialog.confirmCallback = this._toggleEditMode.bind(this);
    confirmDialog.cancelCallback = () => store.playSound("error");
    const evt = new CustomEvent("simple-modal-show", {
      bubbles: true,
      composed: true,
      cancelable: false,
      detail: {
        title: this.t.saveBeforeLeavingSourceEditor,
        styles: SITE_ADMIN_CONFIRM_STYLES,
        elements: { content: confirmDialog },
        invokedBy:
          (e && e.target) ||
          this.shadowRoot.querySelector("#editbutton") ||
          this,
        clone: false,
        modal: true,
        showClose: false,
      },
    });
    globalThis.dispatchEvent(evt);
  }
  /**
   * Save or Cancel for the region open in place: site-region-editor
   * listens for these (haxtheweb/issues#3408). The page's own save
   * (haxcms-save-node) and cancel (hax-cancel) are never sent for it.
   * @param {"save"|"cancel"} op
   */
  _regionOp(op) {
    globalThis.dispatchEvent(
      new CustomEvent(`haxcms-region-${op}`, {
        detail: { region: store.regionEditing },
      }),
    );
  }
  get _regionLabel() {
    const name = this.regionEditing || "";
    return this.t.editingRegion.replace(
      "{region}",
      () => REGION_LABELS[name] || name,
    );
  }
  _toggleEditMode() {
    // one thing is editable at a time: a region open in place
    // (site-region-editor) is saved or cancelled before the page opens
    if (!this.editMode && store.regionEditing) {
      store.toast(this.t.finishRegionFirst, 3000, { hat: "construction" });
      store.playSound("error");
      return;
    }
    store.playSound("click");
    // leaving edit mode sends the save: take the copy kept in this browser
    // now, while the edits are still in the editor. Once edit mode is off
    // the page is no longer watched, so a save pressed within seconds of
    // the last change would otherwise fail with nothing kept.
    if (this.editMode) {
      flushPageDraft();
    }
    this.editMode = !this.editMode;
    // save button shifted to edit
    if (!this.editMode) {
      this.dispatchEvent(
        new CustomEvent("haxcms-save-node", {
          bubbles: true,
          composed: true,
          cancelable: false,
          detail: store.activeItem,
        }),
      );
    }
    globalThis.dispatchEvent(
      new CustomEvent("simple-modal-hide", {
        bubbles: true,
        cancelable: true,
        detail: {},
      }),
    );
  }
  _normalizeAdminRoutePath(path = "") {
    if (typeof path !== "string") {
      return null;
    }
    let normalized = path.trim().toLowerCase();
    if (!normalized) {
      return null;
    }
    normalized = trimSlashes(normalized);
    if (!normalized) {
      return null;
    }
    if (ADMIN_ROUTE_PATHS.has(normalized)) {
      return normalized;
    }
    return null;
  }
  _adminRoutePathFromQueryValue(path = "") {
    if (typeof path !== "string") {
      return null;
    }
    const normalized = trimSlashes(path.trim().toLowerCase());
    if (!normalized) {
      return null;
    }
    if (
      Object.prototype.hasOwnProperty.call(
        ADMIN_QUERY_PATH_TO_ROUTE,
        normalized,
      )
    ) {
      return ADMIN_QUERY_PATH_TO_ROUTE[normalized];
    }
    // a route name without the admin- prefix (?admin=reports-accessibility,
    // as the dashboard's Run page check sent it) opens the same screen
    // (haxtheweb/issues#3508)
    if (ADMIN_ROUTE_PATHS.has(normalized)) {
      return normalized;
    }
    if (Object.prototype.hasOwnProperty.call(ADMIN_ROUTE_ALIASES, normalized)) {
      return ADMIN_ROUTE_ALIASES[normalized];
    }
    return null;
  }
  _adminRouteQueryValueFromPath(path = "") {
    const normalizedPath = this._normalizeAdminRoutePath(path);
    if (!normalizedPath) {
      return null;
    }
    if (
      Object.prototype.hasOwnProperty.call(
        ADMIN_ROUTE_QUERY_PATHS,
        normalizedPath,
      )
    ) {
      return ADMIN_ROUTE_QUERY_PATHS[normalizedPath];
    }
    return null;
  }
  _getAdminRoutePathFromLocation() {
    const params = new URLSearchParams(globalThis.location.search);
    return this._adminRoutePathFromQueryValue(params.get("admin"));
  }
  _normalizeAdminRouteNodeId(nodeId = "") {
    if (typeof nodeId === "number") {
      return `${nodeId}`;
    }
    if (typeof nodeId !== "string") {
      return null;
    }
    const normalized = nodeId.trim();
    if (!normalized) {
      return null;
    }
    return normalized;
  }
  _getAdminRouteNodeIdFromLocation() {
    const params = new URLSearchParams(globalThis.location.search);
    return this._normalizeAdminRouteNodeId(params.get("adminNode"));
  }
  _setAdminRoutePathOnLocation(
    path = null,
    historyMode = "push",
    routeContext = {},
  ) {
    const params = new URLSearchParams(globalThis.location.search);
    const normalizedPath = path ? this._normalizeAdminRoutePath(path) : null;
    const routeNodeId = this._normalizeAdminRouteNodeId(
      routeContext ? routeContext.nodeId : null,
    );
    if (normalizedPath) {
      params.set("admin", this._adminRouteQueryValueFromPath(normalizedPath));
    } else {
      params.delete("admin");
    }
    if (normalizedPath === "revisions" && routeNodeId) {
      params.set("adminNode", routeNodeId);
    } else {
      params.delete("adminNode");
    }
    const nextSearch = params.toString();
    const nextUrl = `${globalThis.location.pathname}${nextSearch ? `?${nextSearch}` : ""}${globalThis.location.hash || ""}`;
    if (historyMode === "replace") {
      globalThis.history.replaceState(globalThis.history.state, "", nextUrl);
    } else {
      globalThis.history.pushState(globalThis.history.state, "", nextUrl);
    }
  }
  _clearAdminRoutePathFromLocation(historyMode = "replace") {
    this.__currentAdminRoutePath = null;
    store.adminMode = false;
    this._setAdminRoutePathOnLocation(null, historyMode);
  }
  _adminRouteCapability(path = "") {
    // route -> platform capability lives in the site admin section registry
    return siteAdminRouteCapability(path);
  }
  _adminRouteAllowed(path = "") {
    const normalizedPath = this._normalizeAdminRoutePath(path);
    if (!normalizedPath || !store.isLoggedIn) {
      return false;
    }
    const capability = this._adminRouteCapability(normalizedPath);
    if (!capability) {
      return true;
    }
    return store.platformAllows(capability);
  }
  _syncAdminRoutePath(path, routeOptions = {}) {
    const normalizedPath = this._normalizeAdminRoutePath(path);
    if (!normalizedPath) {
      return false;
    }
    if (!this._adminRouteAllowed(normalizedPath)) {
      return false;
    }
    this.__currentAdminRoutePath = normalizedPath;
    store.adminMode = true;
    if (routeOptions.skipUrlUpdate) {
      return true;
    }
    const currentPath = this._getAdminRoutePathFromLocation();
    const routeNodeId =
      normalizedPath === "revisions"
        ? this._normalizeAdminRouteNodeId(
            routeOptions ? routeOptions.nodeId : null,
          )
        : null;
    const currentNodeId =
      normalizedPath === "revisions"
        ? this._getAdminRouteNodeIdFromLocation()
        : null;
    if (
      currentPath === normalizedPath &&
      (normalizedPath !== "revisions" || currentNodeId === routeNodeId)
    ) {
      return true;
    }
    this._setAdminRoutePathOnLocation(
      normalizedPath,
      routeOptions.historyMode || "push",
      {
        nodeId: routeNodeId,
      },
    );
    return true;
  }
  setAdminPath(path, historyMode = "push", silent = false, routeContext = {}) {
    const syncOptions = {
      historyMode: historyMode,
    };
    if (
      routeContext &&
      typeof routeContext === "object" &&
      Object.prototype.hasOwnProperty.call(routeContext, "nodeId")
    ) {
      syncOptions.nodeId = routeContext.nodeId;
    }
    if (!this._syncAdminRoutePath(path, syncOptions)) {
      return false;
    }
    this._applyAdminRoutePath(
      this._getAdminRoutePathFromLocation(),
      0,
      false,
      silent,
    );
    return true;
  }
  _canApplyAdminRoutePath() {
    return (
      !!this.shadowRoot &&
      !!this.shadowRoot.querySelector("#manifestbtn") &&
      store.appReady &&
      !this.painting &&
      store.isLoggedIn
    );
  }
  _openAdminRouteFromPath(path, routeOptions = {}) {
    const normalizedPath = this._normalizeAdminRoutePath(path);
    if (!normalizedPath || !this._adminRouteAllowed(normalizedPath)) {
      return false;
    }
    if (normalizedPath !== "theme-preview" && this.themePreviewOpen) {
      this._closeThemePreview(false);
    }
    const invokedTarget =
      this.shadowRoot && this.shadowRoot.querySelector("#manifestbtn")
        ? this.shadowRoot.querySelector("#manifestbtn")
        : null;
    const routeNodeId =
      normalizedPath === "revisions"
        ? this._normalizeAdminRouteNodeId(
            routeOptions ? routeOptions.nodeId : null,
          ) || this._getAdminRouteNodeIdFromLocation()
        : null;
    switch (normalizedPath) {
      case "admin":
        // Site settings opens on Reports (the site's dashboard); the card
        // launcher is the fallback when Features turn Reports off
        if (this._adminRouteAllowed("reports")) {
          this.setAdminPath("reports", "replace", false);
          return true;
        }
        this._manifestButtonTap({ target: invokedTarget }, routeOptions);
        return true;
      case "structure":
        this._outlineButtonTap(null, true, "Structure", routeOptions);
        return true;
      case "structure-import":
        if (
          !this.__importHierarchyItems ||
          this.__importHierarchyItems.length === 0
        ) {
          this._outlineButtonTap(null, true, "Structure", {
            skipUrlUpdate: true,
          });
          return true;
        }
        this._openImportHierarchy(this.__importHierarchyItems, true, {
          skipUrlUpdate: true,
          silent: true,
        });
        return true;
      case "appearance":
        this._openAppearanceSettings(true, "Appearance", routeOptions);
        return true;
      case "theme-preview":
        globalThis.dispatchEvent(
          new CustomEvent("simple-modal-hide", {
            bubbles: true,
            cancelable: true,
            detail: {},
          }),
        );
        this._openThemePreview(null, routeOptions);
        return true;
      case "site":
        this._openDetailsAdmin(true, "Details", routeOptions);
        return true;
      case "about":
        this._openAboutAdmin(true, this.t.about, routeOptions);
        return true;
      case "structure-trash":
        this._openTrashAdmin(routeOptions);
        return true;
      case "regions":
        this._openRegionsAdmin(routeOptions);
        return true;
      case "redirects":
        this._openRedirectsAdmin(routeOptions);
        return true;
      case "seo":
        this._openSeoAdmin(true, "seo", routeOptions);
        return true;
      case "author":
        this._openSeoAdmin(true, "author", routeOptions);
        return true;
      case "content":
        this._openContentAdmin(true, routeOptions);
        return true;
      case "views":
        this._openViewsAdmin(true, routeOptions);
        return true;
      case "revisions":
        this._openPageRevisions(routeNodeId, "", {
          skipUrlUpdate: true,
          silent: routeOptions && routeOptions.silent === true,
          nodeId: routeNodeId,
          invokedBy:
            routeOptions &&
            routeOptions.invokedBy &&
            routeOptions.invokedBy.nodeType === 1
              ? routeOptions.invokedBy
              : invokedTarget,
          fromContentAdmin: true,
        });
        return true;
      case "files":
        this._openFilesAdmin(true, routeOptions);
        return true;
      case "transfer":
        this._openImportExportDashboard(true, "Import / Export", routeOptions);
        return true;
      case "reports":
      case "reports-accessibility":
      case "reports-content":
      case "reports-links":
      case "reports-media":
      case "reports-instructional":
      case "reports-learning":
      case "reports-cadence":
      case "reports-freshness":
      case "reports-metadata":
      case "reports-components":
        this._reportsButtonTap(
          null,
          true,
          Object.assign({}, routeOptions, { reportsRoute: normalizedPath }),
        );
        return true;
      case "blocks":
        this._openAllowedBlocksSettings(true, "Blocks", routeOptions);
        return true;
      case "editor":
        this._openEditorSettings(true, "Editor", routeOptions);
        return true;
      case "features":
        this._openPlatformSettings(true, "Features", routeOptions);
        return true;
      case "plugins":
        this._openSitePlugins(true, routeOptions);
        return true;
      default:
        return false;
    }
  }
  _applyAdminRoutePath(
    path,
    attempt = 0,
    fromInitialLoad = false,
    silent = true,
  ) {
    const normalizedPath = this._normalizeAdminRoutePath(path);
    if (!normalizedPath) {
      return;
    }
    if (!this._canApplyAdminRoutePath()) {
      if (attempt < 120) {
        setTimeout(() => {
          this._applyAdminRoutePath(
            normalizedPath,
            attempt + 1,
            fromInitialLoad,
            silent,
          );
        }, 100);
      }
      return;
    }
    const routeNodeId =
      normalizedPath === "revisions"
        ? this._getAdminRouteNodeIdFromLocation()
        : null;
    const opened = this._openAdminRouteFromPath(normalizedPath, {
      skipUrlUpdate: true,
      silent: silent,
      nodeId: routeNodeId,
    });
    if (!opened) {
      this._clearAdminRoutePathFromLocation("replace");
      globalThis.dispatchEvent(
        new CustomEvent("simple-modal-hide", {
          bubbles: true,
          cancelable: true,
          detail: {},
        }),
      );
    }
  }
  _applyInitialAdminRoutePath() {
    const routePath = this._getAdminRoutePathFromLocation();
    if (routePath) {
      this._applyAdminRoutePath(routePath, 0, true);
    }
  }
  _adminRoutePopState(_e) {
    const routePath = this._getAdminRoutePathFromLocation();
    const shell = this.__siteAdminShell;
    if (
      shell &&
      shell.isConnected &&
      shell.needsLeaveCheck &&
      this.__currentAdminRoutePath &&
      routePath !== this.__currentAdminRoutePath
    ) {
      // put the section back in the address bar, then ask
      this._setAdminRoutePathOnLocation(this.__currentAdminRoutePath, "push");
      shell.requestLeave(() => {
        if (routePath) {
          this.setAdminPath(routePath, "push", false);
        } else {
          globalThis.dispatchEvent(
            new CustomEvent("simple-modal-hide", {
              bubbles: true,
              cancelable: true,
              detail: {},
            }),
          );
        }
      });
      return;
    }
    if (routePath) {
      store.adminMode = true;
      this._applyAdminRoutePath(routePath);
      return;
    }
    if (this.themePreviewOpen) {
      this.__currentAdminRoutePath = "theme-preview";
      store.adminMode = true;
      this._setAdminRoutePathOnLocation("theme-preview", "replace");
      return;
    }
    if (this.__currentAdminRoutePath) {
      if (this.__currentAdminRoutePath === "theme-preview") {
        this._closeThemePreview(false);
        this.__currentAdminRoutePath = null;
        store.adminMode = false;
        return;
      }
      this.__currentAdminRoutePath = null;
      store.adminMode = false;
      globalThis.dispatchEvent(
        new CustomEvent("simple-modal-hide", {
          bubbles: true,
          cancelable: true,
          detail: {},
        }),
      );
    }
  }
  _simpleModalClosed(_e) {
    this._syncAdminDocked();
    const initialRoutePath = this._getAdminRoutePathFromLocation();
    if (
      this.__currentAdminRoutePath === "theme-preview" ||
      initialRoutePath === "theme-preview"
    ) {
      return;
    }
    const hasAdminContext = this.__currentAdminRoutePath || initialRoutePath;
    if (!hasAdminContext) {
      return;
    }
    setTimeout(() => {
      const routePath = this._getAdminRoutePathFromLocation();
      if (
        this.__currentAdminRoutePath === "theme-preview" ||
        routePath === "theme-preview"
      ) {
        return;
      }
      let modalOpen = false;
      if (
        globalThis.SimpleModal &&
        globalThis.SimpleModal.requestAvailability
      ) {
        modalOpen = globalThis.SimpleModal.requestAvailability().opened;
      }
      if (modalOpen) {
        return;
      }
      this._refreshActivePageFromSource();
      if (routePath) {
        this._clearAdminRoutePathFromLocation("replace");
      } else {
        this.__currentAdminRoutePath = null;
        store.adminMode = false;
      }
    }, 40);
  }
  /**
   * The admin dialog (outline designer, files, settings) can change what the
   * page on screen shows: its place in the outline, its files, its parent.
   * When the dialog closes, load the site and the page again from source so
   * the page and its page-break match what the backend holds. Not while
   * editing: that would throw away the author's unsaved work.
   */
  _refreshActivePageFromSource() {
    if (store.editMode) {
      return;
    }
    globalThis.dispatchEvent(
      new CustomEvent("haxcms-trigger-update", {
        bubbles: true,
        composed: true,
        cancelable: false,
        detail: true,
      }),
    );
    globalThis.dispatchEvent(
      new CustomEvent("haxcms-trigger-update-node", {
        bubbles: true,
        composed: true,
        cancelable: false,
        detail: true,
      }),
    );
  }
  _reportsButtonTap(e, _fromSiteSettings = false, routeOptions = {}) {
    // a Reports screen route (reports-accessibility, ...) or the overview
    const route =
      routeOptions &&
      typeof routeOptions.reportsRoute === "string" &&
      routeOptions.reportsRoute.indexOf("reports") === 0
        ? routeOptions.reportsRoute
        : "reports";
    const hasReportContext =
      routeOptions &&
      (routeOptions.reportScope === "page" ||
        this._normalizeAdminRouteNodeId(
          routeOptions ? routeOptions.reportNodeId : null,
        ) ||
        this._normalizeAdminRouteNodeId(
          routeOptions ? routeOptions.nodeId : null,
        ));
    if (!routeOptions.skipUrlUpdate) {
      if (!hasReportContext) {
        this.setAdminPath(route, routeOptions.historyMode || "push", false);
        return;
      }
      if (
        !this._syncAdminRoutePath(route, {
          historyMode: routeOptions.historyMode || "push",
        })
      ) {
        return;
      }
    }
    if (
      routeOptions.skipUrlUpdate &&
      !this._syncAdminRoutePath(route, routeOptions)
    ) {
      return;
    }
    if (!routeOptions.silent) {
      store.playSound("click");
    }
    this._showSiteAdminShell(route, routeOptions);
  }
  /**
   * Section titles are passed around in English because routing logic
   * compares them (see _platformSettingsRoute); translate only for display.
   */
  _sectionLabel(sectionTitle) {
    const sectionKeys = {
      Structure: "pageOutline",
      Appearance: "appearance",
      Details: "details",
      Blocks: "blocks",
      Editor: "editor",
      Features: "features",
      "Import / Export": "importExport",
      About: "about",
    };
    const key = sectionKeys[sectionTitle];
    return key && this.t[key] ? this.t[key] : sectionTitle;
  }
  _siteSettingsTrailTitle(sectionTitle) {
    return `${this.t.siteSettings} / ${this._sectionLabel(sectionTitle)}`;
  }
  _siteSettingsBreadcrumbMeta(
    sectionTitle,
    sectionIcon = HaxUiAdminIcons.home,
  ) {
    return {
      title: this._siteSettingsTrailTitle(sectionTitle),
      titleIcon: sectionIcon,
      breadcrumbs: [
        {
          label: this.t.siteSettings,
          icon: HaxUiAdminIcons.home,
          action: "site-settings-dashboard",
          clickable: true,
        },
        {
          label: this._sectionLabel(sectionTitle),
          icon: sectionIcon,
          clickable: false,
        },
      ],
    };
  }
  _platformSettingsIcon(sectionTitle = "") {
    const title = `${sectionTitle}`.toLowerCase();
    switch (title) {
      case "blocks":
        return HaxUiAdminIcons.blocks;
      case "editor":
        return HaxUiAdminIcons.editor;
      default:
        return HaxUiAdminIcons.features;
    }
  }
  _platformSettingsRoute(sectionTitle = "") {
    const title = `${sectionTitle}`.toLowerCase();
    switch (title) {
      case "blocks":
        return "blocks";
      case "editor":
        return "editor";
      default:
        return "features";
    }
  }
  _simpleModalBreadcrumbClick(e) {
    if (!e || !e.detail || !e.detail.breadcrumb) {
      return;
    }
    const breadcrumb = e.detail.breadcrumb;
    if (!breadcrumb.action) {
      return;
    }
    this._siteAdminGuard(() => {
      switch (breadcrumb.action) {
        case "site-settings-dashboard":
          this._manifestButtonTap({
            target: this.shadowRoot.querySelector("#manifestbtn"),
          });
          break;
        case "content-admin":
          this._openContentAdmin(true);
          break;
        case "structure":
          this._outlineButtonTap(null, true, "Structure", {
            skipUrlUpdate: true,
          });
          break;
        default:
          break;
      }
    });
  }
  async _openThemePreviewFromProgram(e) {
    await this._openThemePreview(e);
  }
  _openPageRevisionsFromEvent(e) {
    const detail = e && e.detail ? e.detail : {};
    const nodeId =
      typeof detail.nodeId === "undefined" || detail.nodeId === null
        ? ""
        : `${detail.nodeId}`.trim();
    const nodeTitle =
      typeof detail.nodeTitle === "undefined" || detail.nodeTitle === null
        ? ""
        : `${detail.nodeTitle}`;
    const invokedBy =
      detail && detail.invokedBy && detail.invokedBy.nodeType === 1
        ? detail.invokedBy
        : e && e.target
          ? e.target
          : null;
    this._openPageRevisions(nodeId, nodeTitle, {
      invokedBy: invokedBy,
      silent: detail.silent === true,
      fromContentAdmin: detail.source === "content-admin-dialog",
    });
  }
  _openPageRevisionsForActivePage() {
    const activeItem = toJS(store.activeItem);
    const nodeId = activeItem && activeItem.id ? `${activeItem.id}`.trim() : "";
    const nodeTitle = activeItem && activeItem.title ? activeItem.title : "";
    this._openPageRevisions(nodeId, nodeTitle, {
      invokedBy: this.shadowRoot
        ? this.shadowRoot.querySelector("#merlin")
        : null,
      silent: false,
    });
  }
  _openPageRevisions(nodeId = "", nodeTitle = "", options = {}) {
    const activeItem = toJS(store.activeItem);
    let resolvedNodeId = "";
    if (typeof nodeId === "string") {
      resolvedNodeId = nodeId.trim();
    } else if (nodeId) {
      resolvedNodeId = String(nodeId);
    }
    if (!resolvedNodeId && activeItem && activeItem.id) {
      resolvedNodeId = String(activeItem.id);
    }
    if (!resolvedNodeId) {
      return;
    }
    if (
      !this._syncAdminRoutePath("revisions", {
        historyMode: options.historyMode || "push",
        skipUrlUpdate: options.skipUrlUpdate === true,
        nodeId: resolvedNodeId,
      })
    ) {
      return;
    }
    let resolvedNodeTitle = "";
    if (typeof nodeTitle === "string" && nodeTitle.trim() !== "") {
      resolvedNodeTitle = nodeTitle;
    } else if (activeItem && activeItem.title) {
      resolvedNodeTitle = activeItem.title;
    }
    if (!options.silent) {
      store.playSound("click");
    }
    // Page history is a part of Content in the one admin dialog
    this._showSiteAdminShell("revisions", {
      nodeId: resolvedNodeId,
      nodeTitle: resolvedNodeTitle,
      invokedBy:
        options && options.invokedBy
          ? options.invokedBy
          : this.shadowRoot.querySelector("#manifestbtn"),
    });
  }
  async _ensureThemePreviewLoaded() {
    if (
      this.__themePreviewReady ||
      globalThis.customElements.get("haxcms-theme-preview-panel")
    ) {
      this.__themePreviewReady = true;
      return;
    }
    if (this.__themePreviewImporting) {
      await this.__themePreviewImporting;
      return;
    }
    this.__themePreviewImporting = import("./ui/haxcms-theme-preview-panel.js")
      .then(() => {
        this.__themePreviewReady = true;
      })
      .finally(() => {
        this.__themePreviewImporting = null;
      });
    await this.__themePreviewImporting;
  }
  _setThemePreviewCanvasState(isOpen, isCollapsed = false) {
    if (!store.themeElement) {
      return;
    }
    if (isOpen) {
      const previewMargin = isCollapsed
        ? "0px"
        : "var(--haxcms-theme-preview-width, 420px)";
      store.themeElement.style.setProperty("margin-right", previewMargin);
      store.themeElement.style.setProperty(
        "transition",
        "margin-right 180ms ease-in-out",
      );
    } else {
      store.themeElement.style.removeProperty("margin-right");
      store.themeElement.style.removeProperty("transition");
    }
  }
  _closeThemePreview(clearRoute = true, historyMode = "replace") {
    this.themePreviewOpen = false;
    this.themePreviewCollapsed = false;
    this._setThemePreviewCanvasState(false);
    if (
      clearRoute &&
      (this.__currentAdminRoutePath === "theme-preview" ||
        this._getAdminRoutePathFromLocation() === "theme-preview")
    ) {
      this._clearAdminRoutePathFromLocation(historyMode);
    }
  }
  async _openThemePreview(e, routeOptions = {}) {
    if (!routeOptions.skipUrlUpdate) {
      this.setAdminPath(
        "theme-preview",
        routeOptions.historyMode || "push",
        false,
      );
      return;
    }
    if (!this._syncAdminRoutePath("theme-preview", routeOptions)) {
      return;
    }
    if (!store.platformAllows("themeManifest")) {
      return;
    }
    if (this.themePreviewOpen) {
      return;
    }
    await this._ensureThemePreviewLoaded();
    this.themePreviewOpen = true;
    this.themePreviewCollapsed = false;
    this._setThemePreviewCanvasState(true, this.themePreviewCollapsed);
    if (!routeOptions.silent) {
      store.playSound("click");
    }
  }
  _handleThemePreviewCollapsedChanged(e) {
    if (!this.themePreviewOpen) {
      return;
    }
    const isCollapsed = !!(
      e &&
      e.detail &&
      typeof e.detail.value === "boolean" &&
      e.detail.value
    );
    this.themePreviewCollapsed = isCollapsed;
    this._setThemePreviewCanvasState(true, this.themePreviewCollapsed);
  }
  _handleThemePreviewCancel(_e) {
    this._closeThemePreview(true, "replace");
    store.playSound("error");
  }
  /**
   * Theme Preview's "Save this look", confirmed in the panel. The pick goes
   * through the Appearance section the same way Appearance settings saves
   * it (applyThemePreviewSelection, then save(): the same
   * haxcms-save-appearance-settings event and payload), measured against
   * the look the site had before the preview. The previewed look stays on
   * the page and the panel closes without putting the old one back.
   */
  async _handleThemePreviewSave(e) {
    const panel = e && e.target;
    const selection = e && e.detail ? e.detail : null;
    if (!panel || !selection || !store.manifest || !store.manifest.metadata) {
      return;
    }
    const previewed = toJS(store.manifest.metadata.theme);
    panel._restoreSnapshot();
    const section = globalThis.document.createElement(
      "haxcms-appearance-admin-dialog",
    );
    section.hidden = true;
    section.inShell = true;
    let sent = false;
    try {
      await import("./haxcms-appearance-admin-dialog.js");
      globalThis.document.body.appendChild(section);
      await section.whenReady();
      section.applyThemePreviewSelection({
        theme: selection.theme || "",
        palette: selection.palette || "",
        designSystem: selection.designSystem || "",
      });
      await section.updateComplete;
      sent = section.save();
    } finally {
      section.remove();
    }
    store.manifest.metadata.theme = previewed;
    panel.commitPreview();
    this._closeThemePreview(true, "replace");
    if (!sent) {
      store.toast(this.t.themePreviewSaveFailed, 3000, {
        fire: true,
        tone: "warning",
      });
      store.playSound("error");
    }
  }

  _handleThemePreviewOpenAdmin(e) {
    let previewSelection = null;
    if (e && e.detail) {
      const selectedTheme =
        typeof e.detail.theme === "undefined" || e.detail.theme === null
          ? ""
          : `${e.detail.theme}`.trim();
      const selectedPalette =
        typeof e.detail.palette === "undefined" || e.detail.palette === null
          ? ""
          : `${e.detail.palette}`.trim();
      if (selectedTheme !== "" || selectedPalette !== "") {
        previewSelection = {
          theme: selectedTheme,
          palette: selectedPalette,
        };
        // the design system picked in Theme Preview (haxtheweb/issues#3350)
        if (typeof e.detail.designSystem === "string") {
          previewSelection.designSystem = e.detail.designSystem.trim();
        }
      }
    }
    this.__appearancePreviewSelection = previewSelection;
    this._closeThemePreview(false);
    this._openAppearanceSettings(true, "Appearance");
  }
  async _cancelButtonTap(e) {
    if (store.regionEditing) {
      this._regionOp("cancel");
      return false;
    }
    if (!HAXStore.activeHaxBody) {
      this._cancelEditing(e);
      return false;
    }
    const body = await HAXStore.activeHaxBody.haxToContent();
    if (
      comparablePageHTML(body) !== comparablePageHTML(this._originalContent)
    ) {
      // keep a copy while the person decides: "Keep editing" loses nothing.
      // "Discard changes" drops it (_confirmCancelEditing), as it says
      flushPageDraft();
      this._confirmCancelEditing(e);
      return false;
    }
    this._cancelEditing(e);
  }
  _confirmCancelEditing(e) {
    let confirmDialog = globalThis.document.createElement("hax-confirm-dialog");
    confirmDialog.message = this.t.unsavedPageChangesWillBeLost;
    confirmDialog.confirmLabel = this.t.discardChanges;
    confirmDialog.cancelLabel = this.t.keepEditing;
    confirmDialog.destructive = true;
    confirmDialog.closeOnConfirm = false;
    confirmDialog.confirmCallback = async () => {
      await discardPageDraft();
      this._cancelEditing(e);
    };
    confirmDialog.cancelCallback = () => store.playSound("error");
    const evt = new CustomEvent("simple-modal-show", {
      bubbles: true,
      composed: true,
      cancelable: false,
      detail: {
        title: this.t.discardUnsavedChanges,
        styles: SITE_ADMIN_CONFIRM_STYLES,
        elements: { content: confirmDialog },
        invokedBy:
          (e && e.target) ||
          this.shadowRoot.querySelector("#cancelbutton") ||
          this,
        clone: false,
        modal: true,
        showClose: false,
      },
    });
    globalThis.dispatchEvent(evt);
  }
  _cancelEditing(e) {
    // the selected block goes with the discarded edits: nothing may keep
    // offering its Configure form (haxtheweb/issues#3542 D1)
    HAXStore.activeNode = null;
    this.editMode = false;
    store.playSound("error");
    this.dispatchEvent(
      new CustomEvent("hax-cancel", {
        bubbles: true,
        composed: true,
        cancelable: false,
        detail: e && e.detail ? e.detail : {},
      }),
    );
    globalThis.dispatchEvent(
      new CustomEvent("simple-modal-hide", {
        bubbles: true,
        cancelable: true,
        detail: {},
      }),
    );
  }
  /**
   * Delete button hit, confirm they want to do this
   */
  /**
   * Page check (haxtheweb/issues#3437): the page's accessibility findings by
   * the Dashboard's rules, shown as a chip next to User preview. Red when
   * something needs fixing, yellow when something needs a look, green when
   * clear. While editing it follows every change.
   */
  async _auditSaved(content) {
    if (!this.auditStatus) {
      // first check of this page: the badge says it is working on it
      this.auditStatus = "checking";
    }
    let rules = null;
    try {
      rules = await loadAuditRules();
    } catch {
      // no rules, no verdict: never leave it saying it is checking
      if (this.auditStatus === "checking") {
        this.auditStatus = "";
      }
      return;
    }
    if (this.editMode) {
      return;
    }
    // DOMParser builds an inert document: nothing in it runs or loads
    const doc = new DOMParser().parseFromString(
      String(content || ""),
      "text/html",
    );
    this._applyAudit(auditPage(doc.body, rules));
  }
  async _auditEditor() {
    let rules = null;
    try {
      rules = await loadAuditRules();
    } catch {
      return;
    }
    const body = HAXStore.activeHaxBody;
    if (this.editMode && body) {
      this._applyAudit(auditPage(body, rules));
    }
  }
  _applyAudit(result) {
    const rank = { fix: 2, check: 1 };
    const before = rank[this.auditStatus] || 0;
    this.auditFindings = result.findings;
    this.auditStatus = result.status;
    // worse than before: the badge beats once (DDD motion beat; nothing
    // moves with reduced motion). Better is quiet.
    if ((rank[result.status] || 0) > before) {
      this.__auditBeat = true;
      clearTimeout(this.__auditBeatTimer);
      this.__auditBeatTimer = setTimeout(() => {
        this.__auditBeat = false;
        this.requestUpdate();
      }, 1000);
    }
  }
  /**
   * Edit mode on: check the page as it changes, and give the Configure
   * fields their live verdicts. Off: back to the saved page.
   */
  async _auditWatchEditor(on) {
    if (this.__auditObserver) {
      this.__auditObserver.disconnect();
      this.__auditObserver = null;
    }
    clearTimeout(this.__auditTimer);
    if (!on) {
      this._auditSaved(toJS(store.activeItemContent));
      return;
    }
    let rules = null;
    try {
      rules = await loadAuditRules();
    } catch {
      return;
    }
    this._registerFieldFeedback(rules);
    for (let i = 0; i < 100 && this.editMode && !HAXStore.activeHaxBody; i++) {
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    const body = HAXStore.activeHaxBody;
    if (!this.editMode || !body || this.__auditObserver) {
      return;
    }
    this.__auditObserver = new MutationObserver(() => {
      clearTimeout(this.__auditTimer);
      this.__auditTimer = setTimeout(() => this._auditEditor(), 400);
    });
    this.__auditObserver.observe(body, {
      subtree: true,
      childList: true,
      attributes: true,
      characterData: true,
    });
    this._auditEditor();
  }
  /**
   * Live verdicts under Configure fields: alt text, and media titles
   */
  _registerFieldFeedback(rules) {
    if (this.__fieldFeedbackRegistered) {
      return;
    }
    this.__fieldFeedbackRegistered = true;
    const decorative = decorativeAttribute(rules);
    HAXStore.registerFieldFeedback("alt", (value, node) => {
      // an empty field on an image with no alt attribute is no alt at all
      let alt = value === undefined || value === null ? "" : String(value);
      if (alt === "" && node.getAttribute("alt") !== "") {
        alt = null;
      }
      const verdict = imageAltVerdict(node, rules, alt);
      if (!verdict) {
        return null;
      }
      const marked = node.hasAttribute(decorative);
      let text = verdict.text;
      if (verdict.reason === "emptyAlt" || verdict.reason === "noAlt") {
        // an empty alt is only right when someone says so
        text = this.t.auditAltEmptyHint;
      } else if (verdict.reason === "decorative") {
        text = this.t.auditAltDecorative;
      } else if (verdict.reason === "decorativeWithAlt") {
        text = this.t.auditAltDecorativeWithAlt;
      } else if (verdict.status === "ok") {
        // "no pattern matched" means nothing to someone typing
        text = this.t.auditAltOk;
      }
      return {
        status: verdict.status,
        label: this._auditStatusLabel(verdict.status),
        text,
        // a reviewed, stored answer: decorative images keep alt="" and
        // say so with data-decorative-image, so the empty alt stops
        // being flagged here, in Page check and on the Dashboard. Not for
        // an image inside a link: the link needs its words.
        toggle: node.closest("a[href]")
          ? null
          : {
              label: this.t.auditDecorativeImage,
              checked: marked,
              onChange: (checked, field) => {
                if (checked) {
                  node.setAttribute(decorative, "");
                  node.setAttribute("alt", "");
                  if ("alt" in node) {
                    node.alt = "";
                  }
                  if (field && field.value) {
                    field.value = "";
                  }
                } else {
                  node.removeAttribute(decorative);
                }
              },
            },
      };
    });
    const titleProvider = (attribute) => (value, node) => {
      const field = mediaTitleField(node, rules);
      if (!field || field.attribute !== attribute) {
        return null;
      }
      const st = rules.titleStatus(value, rules.spec);
      const status =
        st === "missing" ? "fix" : st === "generic" ? "check" : "ok";
      return {
        status,
        label: this._auditStatusLabel(status),
        text:
          st === "missing"
            ? this.t.auditMediaTitleMissingText
            : st === "generic"
              ? this.t.auditMediaTitleGenericText
              : this.t.auditMediaTitleOk,
      };
    };
    const attributes = new Set(
      ((rules.spec.media && rules.spec.media.titleFields) || []).map(
        (f) => f.attribute,
      ),
    );
    attributes.forEach((attribute) => {
      const provider = titleProvider(attribute);
      HAXStore.registerFieldFeedback(attribute, provider);
      // the field is named by property (mediaTitle) as well as attribute
      const camel = attribute.replace(/-([a-z])/g, (m, c) => c.toUpperCase());
      if (camel !== attribute) {
        HAXStore.registerFieldFeedback(camel, provider);
      }
    });
    const tray = HAXStore.haxTray;
    if (tray && typeof tray._updateFieldFeedback === "function") {
      tray._updateFieldFeedback();
    }
  }
  _auditStatusLabel(status) {
    return status === "fix"
      ? this.t.auditFix
      : status === "check"
        ? this.t.auditCheck
        : this.t.auditOk;
  }
  _auditFindingTitle(f) {
    const d = f.data || {};
    switch (f.kind) {
      case "headingH1":
        return this.t.auditHeadingH1;
      case "headingSkip":
        return this.t.auditHeadingSkip
          .replace("{from}", () => d.from)
          .replace("{to}", () => d.to);
      case "alt":
        return f.status === "fix" ? this.t.auditAltFix : this.t.auditAltCheck;
      case "mediaTitleMissing":
        return this.t.auditMediaTitleMissing;
      case "mediaTitleGeneric":
        return this.t.auditMediaTitleGeneric;
      case "captions":
        return this.t.auditCaptions;
      case "captionsYoutube":
        return this.t.auditCaptionsYoutube;
      case "tableHeaders":
        return this.t.auditTableHeaders;
      case "linkName":
        return this.t.auditLinkName;
      default:
        return f.kind;
    }
  }
  _auditFindingDetail(f) {
    const d = f.data || {};
    const parts = [this._auditStatusLabel(f.status)];
    if (d.text) {
      parts.push(d.text);
    } else if (d.title) {
      parts.push(d.title);
    } else {
      parts.push("<" + f.tag + ">");
    }
    return parts.join(" · ");
  }
  _auditSummary() {
    const fix = this.auditFindings.filter((f) => f.status === "fix").length;
    const check = this.auditFindings.filter((f) => f.status === "check").length;
    if (fix) {
      return this.t.auditSummaryFix
        .replace("{fix}", () => String(fix))
        .replace("{check}", () => String(check));
    }
    if (check) {
      return this.t.auditSummaryCheck.replace("{check}", () => String(check));
    }
    return this.t.auditSummaryOk;
  }
  _renderAuditMenu() {
    if (!store.isLoggedIn || this.previewMode || !this.auditStatus) {
      return ``;
    }
    const status = this.auditStatus;
    const count = this.auditFindings.length;
    const summary =
      status === "checking" ? this.t.auditChecking : this._auditSummary();
    const label = this.t.auditButtonLabel.replace("{summary}", () => summary);
    // the badge: a DDD indicator, so it reads like every other status in HAX
    const badge =
      status === "checking"
        ? { state: "working", tone: "neutral", corner: "top" }
        : { state: status === "ok" ? "clear" : status };
    const tone = status === "fix" ? "error" : "warning";
    return html`<app-hax-user-menu
      id="auditmenu"
      part="audit-menu"
      align="end"
      label="${this.t.auditPageCheck}"
      data-menu="audit"
      ?is-open="${this.auditMenuOpen}"
      @is-open-changed="${this._auditMenuOpenChanged}"
    >
      <button
        slot="menuButton"
        type="button"
        id="auditbutton"
        class="audit-button"
        data-status="${status}"
        ?data-has-count="${count > 0}"
        aria-haspopup="true"
        aria-expanded="${this.auditMenuOpen ? "true" : "false"}"
        aria-label="${label}"
        @click="${this._toggleAuditMenu}"
      >
        <simple-icon-lite
          icon="hax:admin-page"
          aria-hidden="true"
        ></simple-icon-lite>
        <span class="audit-status"
          >${renderDDDIndicator({
            ...badge,
            part: this.__auditBeat ? "ddd-motion-beat ddd-motion-play" : "",
          })}</span
        >
        ${
          count > 0
            ? html`<span class="audit-count"
                >${renderDDDIndicator({ state: "count", tone, count })}</span
              >`
            : ``
        }
      </button>
      <simple-tooltip
        for="auditbutton"
        slot="menuButton"
        position="bottom"
        ?hidden="${this.auditMenuOpen}"
        >${summary}</simple-tooltip
      >
      <div slot="pre-menu" class="audit-summary" data-status="${status}">
        ${summary}
      </div>
      ${this.auditFindings.map(
        (f) =>
          html`<app-hax-user-menu-button
            slot="main-menu"
            class="audit-finding"
            data-status="${f.status}"
            icon="${f.status === "fix" ? "icons:error" : "icons:warning"}"
            label="${this._auditFindingTitle(f)}"
            description="${this._auditFindingDetail(f)}"
            @click="${() => this._openAuditFinding(f)}"
          ></app-hax-user-menu-button>`,
      )}
      ${
        this._adminRouteAllowed("reports-accessibility")
          ? html`<app-hax-user-menu-button
              slot="post-menu"
              icon="${HaxUiAdminIcons.accessibility}"
              label="${this.t.auditOpenReport}"
              @click="${() => {
                this.auditMenuOpen = false;
                this._openAdminRouteFromMerlin("reports-accessibility");
              }}"
            ></app-hax-user-menu-button>`
          : ``
      }
    </app-hax-user-menu>`;
  }
  _toggleAuditMenu() {
    this.auditMenuOpen = !this.auditMenuOpen;
  }
  _auditMenuOpenChanged(e) {
    if (!e || !e.detail || typeof e.detail.value !== "boolean") {
      return;
    }
    if (this.auditMenuOpen !== e.detail.value) {
      this.auditMenuOpen = e.detail.value;
    }
  }
  /**
   * Go to a finding: edit mode if needed, select its block, open Configure
   * on the field that fixes it (alt, media title)
   */
  async _openAuditFinding(finding) {
    this.auditMenuOpen = false;
    if (!this.editMode) {
      this._editButtonTap();
    }
    // the store, not our own editMode: ours flips first, and until the store
    // follows the editor says no import is on its way
    const ready = () => store.editMode && HAXStore.activeHaxBody;
    for (let i = 0; i < 100 && !ready(); i++) {
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    if (!ready()) {
      return;
    }
    // entering edit mode imports the page into hax-body after a tick and a
    // frame, then swaps it in and puts the scroll position back. Until then
    // the body is empty or stale, so wait for the editor to say it is ready
    // and for the frame after the swap before finding the block
    const editor =
      store.cmsSiteEditor && store.cmsSiteEditor.instance
        ? store.cmsSiteEditor.instance
        : null;
    if (editor && typeof editor.whenEditModeReady === "function") {
      await editor.whenEditModeReady();
    }
    await new Promise((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(resolve)),
    );
    let node = null;
    for (let i = 0; i < 20; i++) {
      node = findingNode(HAXStore.activeHaxBody, finding);
      if (node) {
        break;
      }
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    if (!node) {
      return;
    }
    if (typeof node.scrollIntoView === "function") {
      node.scrollIntoView({ block: "center" });
    }
    HAXStore.activeNode = node;
    await this.updateComplete;
    this._focusTrayForActiveNodeOptions();
    const want =
      finding.kind === "alt"
        ? ["alt"]
        : finding.kind.indexOf("mediaTitle") === 0
          ? ["mediaTitle", "media-title", "title"]
          : [];
    // entering edit mode puts the old scroll position back once the editor
    // swaps in, which can land after the scroll above: bring the block back
    const keepInView = () => {
      if (!node.isConnected || typeof node.scrollIntoView !== "function") {
        return;
      }
      const r = node.getBoundingClientRect();
      if (r.bottom < 0 || r.top > globalThis.innerHeight) {
        node.scrollIntoView({ block: "center" });
      }
    };
    if (!want.length) {
      for (let i = 0; i < 10; i++) {
        await new Promise((resolve) => setTimeout(resolve, 100));
        keepInView();
      }
      return;
    }
    // the form stamps once the tray opens, and on a first entry to edit
    // mode it can stamp again and focus its first field. Put focus on the
    // field that fixes it and keep it there until it holds for a few checks
    const findField = () => {
      const tray = HAXStore.haxTray;
      const form =
        tray && tray.shadowRoot
          ? tray.shadowRoot.querySelector("#settingsform")
          : null;
      return form
        ? Array.from(form.querySelectorAll("simple-fields-field")).find((el) =>
            want.includes(
              String(el.getAttribute("name") || "")
                .split(".")
                .pop(),
            ),
          )
        : null;
    };
    const holds = (field) => {
      let a = globalThis.document.activeElement;
      while (a && a.shadowRoot && a.shadowRoot.activeElement) {
        if (a === field) {
          return true;
        }
        a = a.shadowRoot.activeElement;
      }
      return a === field || (a && field.contains(a));
    };
    let steady = 0;
    for (let i = 0; i < 30 && steady < 3; i++) {
      await new Promise((resolve) => setTimeout(resolve, 100));
      const field = findField();
      if (!field) {
        steady = 0;
        continue;
      }
      keepInView();
      if (holds(field)) {
        steady++;
      } else {
        steady = 0;
        field.focus({ preventScroll: true });
      }
    }
  }
  /**
   * Merlin, while viewing: a search that only edit mode can answer (image,
   * video, quiz) enters edit mode and runs the same search there, where the
   * blocks are
   */
  async _editAndSearchBlocks(term) {
    SuperDaemonInstance.close();
    if (!this.editMode) {
      this._editButtonTap();
    }
    const ready = () => this.editMode && HAXStore.activeHaxBody;
    for (let i = 0; i < 100 && !ready(); i++) {
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    if (!ready()) {
      return;
    }
    await this.updateComplete;
    const merlin = this.shadowRoot.querySelector("#merlin");
    SuperDaemonInstance.opened = true;
    SuperDaemonInstance.mini = true;
    SuperDaemonInstance.wand = true;
    SuperDaemonInstance.activeNode = merlin;
    SuperDaemonInstance.runProgram("", "*");
    SuperDaemonInstance.setSearch(term);
  }
  /**
   * Merlin: open one Site Settings route (a Dashboard report, say), asking
   * about unsaved admin changes first
   */
  _openAdminRouteFromMerlin(route) {
    if (!this._adminRouteAllowed(route)) {
      return;
    }
    SuperDaemonInstance.close();
    this._siteAdminGuard(() => {
      store.playSound("click");
      this.setAdminPath(route, "push", false);
    });
  }
  /**
   * Merlin: delete the page being viewed, through the same confirm as the
   * page menu
   */
  /**
   * Saved templates (haxtheweb/issues#3052) are template entity records on
   * this site's backend; register them with HAX once the site API is known
   */
  async _registerTemplateProvider() {
    if (
      this.__templateProvider ||
      this.__templateProviderPending ||
      !store.platformAllows("pageTemplates")
    ) {
      return;
    }
    // asked on connect and again on every entry to edit mode, since the
    // site API may not be known yet the first time
    this.__templateProviderPending = true;
    let available = false;
    try {
      available = await siteTemplatesAvailable();
    } finally {
      this.__templateProviderPending = false;
    }
    if (!this.isConnected || this.__templateProvider) {
      return;
    }
    if (available) {
      this.__templateProvider = createSiteTemplateProvider(
        { user: this.t.myTemplates, site: this.t.thisSiteTemplates },
        { failed: this.t.templatesSiteUnavailable },
      );
    } else if (globalThis.HAXCMSContext === "demo") {
      // the demo's backend is static fixtures: keep templates for this
      // visit, starting from the demo site's own (_config/templates)
      // (relative to the page, as the site's regions are read)
      const seed = await fetchDemoTemplates();
      if (!this.isConnected || this.__templateProvider) {
        return;
      }
      this.__templateProvider = createMemoryTemplateProvider(
        this.t.demoTemplates,
        seed,
      );
    } else {
      return;
    }
    HAXStore.registerTemplateProvider(this.__templateProvider);
  }
  /**
   * The tray's Structure panel: the blocks on the page being edited.
   */
  async _openPageBlockStructure() {
    SuperDaemonInstance.close();
    if (!HAXStore.haxTray) {
      return;
    }
    const tray = HAXStore.haxTray;
    tray.collapsed = false;
    tray.trayDetail = "content-map";
  }
  /**
   * Save the page being viewed as a template: edit mode, the outline, and
   * its Save as template form set to the whole page. From the page actions
   * menu and Merlin.
   */
  async _savePageAsTemplate() {
    SuperDaemonInstance.close();
    if (!HAXStore.templateProvider) {
      store.toast(this.t.templatesUnavailable, 3000, { hat: "error" });
      return;
    }
    const entering = store.editMode === false;
    if (entering) {
      store.editMode = true;
    }
    // edit mode brings the page into HAX and the tray; wait for both
    const ready = () =>
      HAXStore.editMode &&
      HAXStore.activeHaxBody &&
      HAXStore.haxTray &&
      HAXStore.haxTray.shadowRoot;
    const frame = () =>
      new Promise((resolve) => requestAnimationFrame(resolve));
    for (let tries = 0; tries < 120 && !ready(); tries++) {
      await frame();
    }
    if (!ready()) {
      return;
    }
    // starting to edit ends with the page handing the tray to Configure
    // (or Blocks, with nothing selected). Let that finish first, or it
    // lands after the outline opens and hides the form behind the tab the
    // tray was last on (haxtheweb/issues#3546)
    if (entering) {
      const state = HAXStore.activeHaxBody._contentState;
      let started = false;
      for (let tries = 0; state && tries < 240; tries++) {
        if (state.getState("editModeTransitioning")) {
          started = true;
        } else if (started || tries > 30) {
          break;
        }
        await frame();
      }
    }
    const tray = HAXStore.haxTray;
    tray.collapsed = false;
    tray.trayDetail = "content-map";
    await tray.updateComplete;
    const map = tray.shadowRoot.querySelector("hax-map");
    if (map && map.openSaveTemplate) {
      map.openSaveTemplate("page");
    }
  }
  _deleteFromMerlin() {
    const item = toJS(store.activeItem);
    if (!item || !item.id) {
      return;
    }
    SuperDaemonInstance.close();
    if (item.metadata && item.metadata.locked) {
      store.toast(this.t.pageLockedCannotChange, 3000, { hat: "error" });
      store.playSound("error");
      return;
    }
    this._deleteButtonTap();
  }
  /**
   * Merlin: publish the page being viewed if it is unpublished, and the
   * other way round. Same save the page menu sends.
   */
  _togglePublishedFromMerlin() {
    const item = toJS(store.activeItem);
    if (!item || !item.id) {
      return;
    }
    SuperDaemonInstance.close();
    const metadata = item.metadata || {};
    if (metadata.locked) {
      store.toast(this.t.pageLockedCannotChange, 3000, { hat: "error" });
      store.playSound("error");
      return;
    }
    const raw = metadata.published;
    const published = !(raw === false || raw === "0" || raw === 0);
    store.playSound("click");
    globalThis.dispatchEvent(
      new CustomEvent("haxcms-save-node-details", {
        bubbles: true,
        composed: true,
        cancelable: true,
        detail: {
          id: item.id,
          idOrSlug: item.id,
          operation: "setPublished",
          published: !published,
        },
      }),
    );
  }
  _deleteButtonTap(e) {
    store.playSound("click");
    const activeTitle =
      store.activeItem && store.activeItem.title
        ? store.activeItem.title
        : this.t.thisPage;
    let confirmDialog = globalThis.document.createElement("hax-confirm-dialog");
    let message = this.t.deletePageToTrashMessage.replace(
      "{title}",
      () => activeTitle,
    );
    // sub-pages are not deleted with their parent: they move up a level
    const activeId = store.activeItem ? store.activeItem.id : null;
    const subPages =
      activeId && store.manifest && Array.isArray(store.manifest.items)
        ? store.manifest.items.filter((i) => i && i.parent === activeId).length
        : 0;
    if (subPages > 0) {
      message += ` ${this.t.deletePageSubPagesMoveUp.replace("{count}", () =>
        String(subPages),
      )}`;
    }
    confirmDialog.message = message;
    confirmDialog.confirmLabel = this.t.delete;
    confirmDialog.cancelLabel = this.t.cancel;
    confirmDialog.destructive = true;
    confirmDialog.confirmCallback = this._deleteActive.bind(this);
    confirmDialog.cancelCallback = () => store.playSound("error");
    const evt = new CustomEvent("simple-modal-show", {
      bubbles: true,
      composed: true,
      cancelable: false,
      detail: {
        title: this.t.deleteThisPageTitle,
        styles: SITE_ADMIN_CONFIRM_STYLES,
        elements: { content: confirmDialog },
        invokedBy: e && e.target ? e.target : this,
        clone: false,
        modal: true,
        showClose: false,
      },
    });
    globalThis.dispatchEvent(evt);
  }
  /**
   * delete active item
   */
  _deleteActive(_e) {
    // the confirm dialog played the delete sound
    const evt = new CustomEvent("haxcms-delete-node", {
      bubbles: true,
      composed: true,
      cancelable: false,
      detail: {
        item: store.activeItem,
      },
    });
    this.dispatchEvent(evt);
  }
  /**
   * Toggle locked status
   */
  _toggleLockedStatus(_e) {
    const item = toJS(store.activeItem);
    if (!item || !item.id) {
      return;
    }
    const currentStatus = item.metadata && item.metadata.locked ? true : false;
    const newStatus = !currentStatus;
    store.playSound("click");
    globalThis.dispatchEvent(
      new CustomEvent("haxcms-save-node-details", {
        bubbles: true,
        composed: true,
        cancelable: true,
        detail: {
          id: item.id,
          operation: "setLocked",
          locked: newStatus,
        },
      }),
    );
  }
  /**
   * toggle state on button tap
   */
  _outlineButtonTap(
    _e,
    _fromSiteSettings = false,
    _sectionTitle = null,
    routeOptions = {},
  ) {
    if (!routeOptions.skipUrlUpdate) {
      this.setAdminPath("structure", routeOptions.historyMode || "push", false);
      return;
    }
    if (!this._syncAdminRoutePath("structure", routeOptions)) {
      return;
    }
    if (!routeOptions.silent) {
      store.playSound("click");
    }
    // Structure is a section of the one admin dialog, so the rail stays
    // beside outline-designer; the dialog keeps its own Save Outline flow.
    // Structure is opened from the house's site settings menu, so closing
    // the dialog returns focus to the house.
    this._showSiteAdminShell(
      "structure",
      Object.assign({}, routeOptions, {
        invokedBy:
          routeOptions && routeOptions.invokedBy
            ? routeOptions.invokedBy
            : this.shadowRoot.querySelector("#manifestbtn"),
      }),
    );
  }
  _openImportHierarchy(items, _fromSiteSettings = false, routeOptions = {}) {
    if (!routeOptions.skipUrlUpdate) {
      this.__importHierarchyItems = addressImportedPages(items, (id) => {
        const page = toJS(store.findItem(id));
        return page && page.slug ? page.slug : "";
      });
      this.setAdminPath(
        "structure-import",
        routeOptions.historyMode || "push",
        false,
      );
      return;
    }
    if (!this._syncAdminRoutePath("structure-import", routeOptions)) {
      return;
    }
    if (!routeOptions.silent) {
      store.playSound("click");
    }
    // Structure's import step is a screen of the one admin dialog: the rail
    // stays beside it and the shell's Save adds the pages (the same
    // haxcms-create-node request as before)
    this._showSiteAdminShell("structure-import", {
      invokedBy:
        routeOptions && routeOptions.invokedBy
          ? routeOptions.invokedBy
          : this.shadowRoot.querySelector("#manifestbtn"),
    });
  }
  _openImportHierarchyFromEvent(e) {
    const detail = e && e.detail ? e.detail : {};
    const items = detail.items || [];
    this._openImportHierarchy(items, false, {});
  }
  _selectFileForHierarchyImport(_e) {
    globalThis.dispatchEvent(
      new CustomEvent("haxcms-create-node", {
        bubbles: true,
        composed: true,
        cancelable: true,
        detail: {
          originalTarget: this,
          values: {
            docximport: "branch",
            parent: null,
          },
        },
      }),
    );
  }
  /**
   * toggle state on button tap
   */
  _manifestButtonTap(e, routeOptions = {}) {
    if (!routeOptions.skipUrlUpdate) {
      this.setAdminPath("admin", routeOptions.historyMode || "push", false);
      return;
    }
    if (!this._syncAdminRoutePath("admin", routeOptions)) {
      return;
    }
    if (!routeOptions.silent) {
      store.playSound("click");
    }
    this._showSiteAdminShell("admin");
  }
  /**
   * The one admin dialog (haxtheweb/issues#3180). Created once and kept, so
   * moving between shell sections swaps the body instead of re-opening the
   * modal.
   */
  _getSiteAdminShell() {
    if (!this.__siteAdminShell) {
      const shell = globalThis.document.createElement("haxcms-site-admin");
      shell.addEventListener("haxcms-site-admin-navigate", (e) => {
        const route = e && e.detail ? e.detail.route : null;
        if (route) {
          this.setAdminPath(route, "push", false);
        }
      });
      shell.configureSection = (route, el) =>
        this._configureSiteAdminSection(route, el);
      this.__siteAdminShell = shell;
    }
    this.__siteAdminShell.allowRoute = (route) =>
      this._adminRouteAllowed(route);
    return this.__siteAdminShell;
  }
  /**
   * Show a shell route ("admin" for the launcher, or a section with
   * `shell: true` in the registry). Route syncing has already happened.
   */
  _showSiteAdminShell(route, routeOptions = {}) {
    return import("./admin/haxcms-site-admin.js").then(() => {
      const shell = this._getSiteAdminShell();
      const meta = this._siteAdminRouteMeta(route);
      this.__siteAdminRouteOptions = routeOptions || {};
      const modal =
        globalThis.SimpleModal && globalThis.SimpleModal.requestAvailability
          ? globalThis.SimpleModal.requestAvailability()
          : null;
      const showing = !!(modal && modal.opened && shell.parentNode === modal);
      if (shell.route === route && route !== "admin") {
        // same section asked for again: build it fresh so it gets this
        // open's values (a theme preview pick, a Reports scope). While it is
        // on screen, ask first if it holds unsaved edits.
        if (showing) {
          shell.requestLeave(() => shell.reload());
        } else {
          shell.reload();
        }
      }
      shell.route = route;
      shell.requestUpdate();
      if (showing) {
        modal.title = meta.title;
        modal.titleIcon = meta.titleIcon;
        modal.breadcrumbs = meta.breadcrumbs;
        return shell;
      }
      const invokedBy =
        routeOptions &&
        routeOptions.invokedBy &&
        routeOptions.invokedBy.nodeType === 1
          ? routeOptions.invokedBy
          : this.shadowRoot.querySelector("#manifestbtn");
      globalThis.dispatchEvent(
        new CustomEvent("simple-modal-show", {
          bubbles: true,
          composed: true,
          cancelable: false,
          detail: {
            title: meta.title,
            titleIcon: meta.titleIcon,
            breadcrumbs: meta.breadcrumbs,
            styles: siteAdminDockedModalStyles(this._siteAdminDockTop()),
            elements: {
              content: shell,
            },
            invokedBy: invokedBy,
            clone: false,
            modal: true,
            showClose: true,
            docked: true,
          },
        }),
      );
      return shell;
    });
  }
  /**
   * Titlebar title, icon and breadcrumb for a shell route, using the same
   * labels the old per-section dialogs showed.
   */
  _siteAdminRouteMeta(route) {
    if (route === "admin") {
      return {
        title: this.t.siteSettings,
        titleIcon: HaxUiAdminIcons.home,
        breadcrumbs: [],
      };
    }
    const resolved = resolveSiteAdminRoute(route);
    const icon = resolved ? resolved.icon : HaxUiAdminIcons.home;
    // the rail's order (Content holds Structure, Page history and Trash;
    // Features holds Blocks and Toolbar; Details holds SEO)
    const dashboard = this.t.adminDashboard || "Dashboard";
    const content = this.t.content;
    const labels = {
      appearance: "Appearance",
      site: "Details",
      blocks: "Features › Blocks",
      editor: "Features › Toolbar",
      features: "Features",
      plugins: "Plugins",
      transfer: "Import / Export",
      about: "About",
      content: content,
      revisions: `${content} › ${this.t.pageHistory || "Page history"}`,
      structure: `${content} › Structure`,
      "structure-import": `${content} › Structure › Import pages`,
      "structure-trash": `${content} › Trash`,
      regions: "Appearance › Regions",
      redirects: `${this.t.details || "Details"} › Redirects`,
      files: this.t.files,
      reports: dashboard,
      "reports-accessibility": `${dashboard} › Accessibility`,
      "reports-content": `${dashboard} › Content health`,
      "reports-links": `${dashboard} › Links`,
      "reports-media": `${dashboard} › Media`,
      "reports-instructional": `${dashboard} › Instructional`,
      "reports-learning": `${dashboard} › Learning activity`,
      "reports-cadence": `${dashboard} › Cadence`,
      "reports-freshness": `${dashboard} › Freshness`,
      "reports-metadata": `${dashboard} › Metadata`,
      "reports-components": `${dashboard} › Components`,
      seo: `Details › ${this.t.seoSettings}`,
      author: `Details › ${this.t.authorSettings}`,
    };
    const label = Object.prototype.hasOwnProperty.call(labels, route)
      ? labels[route]
      : route;
    return this._siteSettingsBreadcrumbMeta(label, icon);
  }
  /**
   * Hand a section the per-open values and listeners its old opener set,
   * before it connects inside the one admin dialog.
   */
  _configureSiteAdminSection(route, el) {
    const routeOptions = this.__siteAdminRouteOptions || {};
    switch (route) {
      case "structure-import":
        el.items = Array.isArray(this.__importHierarchyItems)
          ? this.__importHierarchyItems
          : [];
        break;
      case "revisions": {
        const activeItem = toJS(store.activeItem);
        el.nodeId =
          routeOptions.nodeId ||
          (activeItem && activeItem.id ? String(activeItem.id) : "");
        el.nodeTitle =
          routeOptions.nodeTitle ||
          (activeItem && activeItem.title ? activeItem.title : "");
        break;
      }
      case "transfer":
        el.allowImportFiles = this._adminRouteAllowed("files");
        el.allowImportLinks = true;
        el.allowPageExport = true;
        el.allowSiteExport = true;
        el.addEventListener(
          "haxcms-site-import-export-action",
          this._importExportDashboardAction.bind(this),
        );
        break;
      case "content":
        el.addEventListener("haxcms-content-dashboard-operation", (e) => {
          if (e && typeof e.stopPropagation === "function") {
            e.stopPropagation();
          }
          globalThis.dispatchEvent(
            new CustomEvent("haxcms-content-dashboard-operation", {
              bubbles: true,
              composed: true,
              cancelable: true,
              detail: e.detail,
            }),
          );
        });
        break;
      case "files": {
        const siteEditor = store.cmsSiteEditorAvailability();
        el.method =
          siteEditor && siteEditor.method ? siteEditor.method : "POST";
        if (
          store.manifest &&
          store.manifest.metadata &&
          store.manifest.metadata.site &&
          store.manifest.metadata.site.name
        ) {
          el.siteName = store.manifest.metadata.site.name;
        }
        if (store.activeItem && store.activeItem.id) {
          el.nodeId = store.activeItem.id;
        }
        el.addEventListener("haxcms-files-dashboard-operation", (e) => {
          globalThis.dispatchEvent(
            new CustomEvent("haxcms-files-dashboard-operation", {
              bubbles: true,
              composed: true,
              cancelable: true,
              detail: e.detail,
            }),
          );
        });
        break;
      }
      case "appearance": {
        const previewSelection = this.__appearancePreviewSelection;
        this.__appearancePreviewSelection = null;
        el.refreshFromManifest();
        if (
          previewSelection &&
          typeof el.applyThemePreviewSelection === "function"
        ) {
          el.applyThemePreviewSelection(previewSelection);
        }
        break;
      }
      case "seo":
      case "author":
        el.activeGroup = route === "author" ? "author" : "seo";
        break;
      case "features":
        el.platformSettingsMode = true;
        break;
      case "reports":
      case "reports-accessibility":
      case "reports-content":
      case "reports-links":
      case "reports-media":
      case "reports-instructional":
      case "reports-learning":
      case "reports-cadence":
      case "reports-freshness":
      case "reports-metadata":
      case "reports-components": {
        el.section = route === "reports" ? "overview" : route.slice(8);
        const activeItem = toJS(store.activeItem);
        const reportNodeId = this._normalizeAdminRouteNodeId(
          routeOptions.reportNodeId,
        );
        const routeNodeId = this._normalizeAdminRouteNodeId(
          routeOptions.nodeId,
        );
        if (routeOptions.reportScope === "page") {
          if (reportNodeId) {
            el.selectedReportId = reportNodeId;
          } else if (routeNodeId) {
            el.selectedReportId = routeNodeId;
          } else if (activeItem && activeItem.id) {
            el.selectedReportId = `${activeItem.id}`;
          } else {
            el.selectedReportId = "";
          }
        } else {
          el.selectedReportId = "";
        }
        break;
      }
      default:
        break;
    }
  }
  /**
   * Where the docked admin dialog starts: the bottom edge of the bar.
   */
  _siteAdminDockTop() {
    const bar =
      this.shadowRoot && this.shadowRoot.querySelector
        ? this.shadowRoot.querySelector("app-hax-top-bar")
        : null;
    const rect =
      bar && typeof bar.getBoundingClientRect === "function"
        ? bar.getBoundingClientRect()
        : null;
    return rect && rect.bottom > 0 ? rect.bottom : 64;
  }
  _queueSyncAdminDocked() {
    // simple-modal handles the show first; read its state after
    setTimeout(() => this._syncAdminDocked(), 0);
  }
  /**
   * adminDocked follows the modal: true only while it is open, docked and
   * holding the one admin dialog.
   */
  _syncAdminDocked() {
    const docked = isDockedAdminOpen(this.__siteAdminShell);
    if (this.adminDocked !== docked) {
      this.adminDocked = docked;
    }
  }
  /**
   * While the admin dialog is docked, the bar and the dialog are the only
   * things a keyboard or screen reader can reach. The dialog is not
   * aria-modal and does not trap focus (so the bar stays reachable), so the
   * site content behind it is made inert instead. Only the elements this
   * made inert are restored.
   */
  _setSiteContentInert(on) {
    if (!on) {
      this.__inertSiteBuilders.forEach((el) => {
        el.inert = false;
      });
      this.__inertSiteBuilders = [];
      return;
    }
    if (!(globalThis.document && globalThis.document.querySelectorAll)) {
      return;
    }
    const modal =
      globalThis.SimpleModal && globalThis.SimpleModal.instance
        ? globalThis.SimpleModal.instance
        : null;
    globalThis.document
      .querySelectorAll("haxcms-site-builder")
      .forEach((el) => {
        if (
          el.inert ||
          el.contains(this) ||
          (modal && el.contains(modal)) ||
          this.__inertSiteBuilders.indexOf(el) !== -1
        ) {
          return;
        }
        el.inert = true;
        this.__inertSiteBuilders.push(el);
      });
  }
  /**
   * Leaving the site from the bar while the docked admin dialog holds
   * unsaved changes asks first, as leaving a section does.
   */
  /**
   * Merlin's "My Workbench": follow the user menu's link, so a page with
   * unsaved admin changes still asks before leaving
   */
  _goToWorkbench() {
    const link =
      this.shadowRoot && this.shadowRoot.querySelector("a.mysiteslink");
    if (link) {
      link.click();
    }
  }

  _backLabel() {
    return this.oneSite ? this.t.systemSettings : this.t.siteDashboard;
  }
  _sitesDashboardLinkClick(e) {
    if (this.__sitesLinkAllowed) {
      // the guard let the link through: it clicked when it was first pressed
      this.__sitesLinkAllowed = false;
      return;
    }
    store.playSound("click");
    const shell = this.__siteAdminShell;
    if (
      !this.adminDocked ||
      !(shell && shell.isConnected && shell.needsLeaveCheck)
    ) {
      return;
    }
    const link = e.currentTarget;
    e.preventDefault();
    this._siteAdminGuard(() => {
      this.__sitesLinkAllowed = true;
      link.click();
    });
  }
  // the user menu's items click like the site settings menu's do
  _openMyLearningGuarded(e) {
    store.playSound("click");
    this._siteAdminGuard(() => this._openMyLearning(e));
  }
  _openMySettingsGuarded(e) {
    store.playSound("click");
    this._siteAdminGuard(() => this._openMySettings(e));
  }
  _openCharacterBuilderGuarded(e) {
    store.playSound("click");
    this._siteAdminGuard(() => this._openCharacterBuilder(e));
  }
  _logoutGuarded(_e) {
    store.playSound("click");
    this._siteAdminGuard(() => this._logout());
  }
  /**
   * Merlin stays live above the docked dialog: admin commands (CMS/admin/...)
   * move it, anything else closes it first, and unsaved changes are asked
   * about first (docked-admin.js has the rules).
   */
  _merlinRowSelectedWhileDocked(e) {
    if (!this.adminDocked) {
      return;
    }
    handleDockedMerlinRow(e, {
      host: this,
      dialog: this.__siteAdminShell,
      isAdminCommand: (path) => path.indexOf("CMS/admin/") === 0,
      closeDialog: () => this._closeDockedAdmin(),
      guard: (proceed) => this._siteAdminGuard(proceed),
      closeMerlin: () => SuperDaemonInstance.close(),
    });
  }
  _closeDockedAdmin() {
    if (!this.adminDocked) {
      return;
    }
    closeDockedAdmin();
  }
  /**
   * Run `proceed`, first asking the one admin dialog to confirm leaving
   * when its open section has unsaved changes.
   */
  _siteAdminGuard(proceed) {
    const shell = this.__siteAdminShell;
    if (shell && shell.isConnected && shell.needsLeaveCheck) {
      shell.requestLeave(proceed);
      return false;
    }
    proceed();
    return true;
  }
  _importExportDashboardAction(e) {
    const detail = e && e.detail ? e.detail : {};
    const action = detail && detail.action ? `${detail.action}` : "";
    const format = detail && detail.format ? `${detail.format}` : "";
    switch (action) {
      case "import-file":
        store.playSound("click");
        globalThis.dispatchEvent(
          new CustomEvent("simple-modal-hide", {
            bubbles: true,
            cancelable: true,
            detail: {},
          }),
        );
        setTimeout(() => {
          this.selectFileToProcess();
        }, 0);
        break;
      case "import-link": {
        store.playSound("click");
        globalThis.dispatchEvent(
          new CustomEvent("simple-modal-hide", {
            bubbles: true,
            cancelable: true,
            detail: {},
          }),
        );
        setTimeout(async () => {
          const urlInput = await adminPrompt({
            title: this.t.importFromUrlTitle,
            label: this.t.pasteUrlToImport,
            placeholder: "https://",
            required: true,
            confirmLabel: this.t.importLabel,
            cancelLabel: this.t.cancel,
          });
          if (typeof urlInput !== "string" || urlInput.trim() === "") {
            return;
          }
          const trimmedUrl = urlInput.trim();
          if (this.isValidUrl(trimmedUrl)) {
            this.processUrlFromInput(trimmedUrl);
          } else {
            store.toast(this.t.invalidUrlProvided, 3000, {
              hat: "construction",
              tone: "warning",
            });
          }
        }, 0);
        break;
      }
      case "export-page":
        if (format) {
          store.playSound("click");
          this.exportPageAs(format);
        }
        break;
      case "export-site":
        if (format) {
          store.playSound("click");
          this.exportSiteAs(format);
        }
        break;
    }
  }
  _openImportExportDashboard(
    _fromSiteSettings = false,
    _sectionTitle = "Import / Export",
    routeOptions = {},
  ) {
    if (!routeOptions.skipUrlUpdate) {
      this.setAdminPath("transfer", routeOptions.historyMode || "push", false);
      return;
    }
    if (!this._syncAdminRoutePath("transfer", routeOptions)) {
      return;
    }
    if (!routeOptions.silent) {
      store.playSound("click");
    }
    this._showSiteAdminShell("transfer", routeOptions);
  }
  _openContentAdmin(_fromSiteSettings = false, routeOptions = {}) {
    if (!routeOptions.skipUrlUpdate) {
      this.setAdminPath("content", routeOptions.historyMode || "push", false);
      return;
    }
    if (!this._syncAdminRoutePath("content", routeOptions)) {
      return;
    }
    this._showSiteAdminShell("content", routeOptions);
  }
  _openFilesAdmin(_fromSiteSettings = false, routeOptions = {}) {
    if (!routeOptions.skipUrlUpdate) {
      this.setAdminPath("files", routeOptions.historyMode || "push", false);
      return;
    }
    if (!this._syncAdminRoutePath("files", routeOptions)) {
      return;
    }
    this._showSiteAdminShell("files", routeOptions);
  }
  /** Site Settings › Plugins (haxtheweb/issues#3506): this site's plugins */
  _openSitePlugins(_fromSiteSettings = false, routeOptions = {}) {
    if (!routeOptions.skipUrlUpdate) {
      this.setAdminPath("plugins", routeOptions.historyMode || "push", false);
      return;
    }
    if (!this._syncAdminRoutePath("plugins", routeOptions)) {
      return;
    }
    if (!routeOptions.silent) {
      store.playSound("click");
    }
    this._showSiteAdminShell("plugins", routeOptions);
  }
  /**
   * Views come from the views plugin (haxtheweb/issues#2958): Site Settings ›
   * Plugins, on its screen, or on its entry in the list when it is off.
   */
  _openViewsAdmin(_fromSiteSettings = false, routeOptions = {}) {
    if (!this._adminRouteAllowed("plugins")) {
      return;
    }
    sitePluginsApi().showNext({ plugin: "views", configure: true });
    // an address saved for the old screen (admin/views) is replaced, so Back
    // does not return to it
    this.setAdminPath(
      "plugins",
      routeOptions.skipUrlUpdate ? "replace" : "push",
      false,
    );
  }
  _openAppearanceSettings(
    _fromSiteSettings = false,
    _sectionTitle = "Appearance",
    routeOptions = {},
  ) {
    if (!routeOptions.skipUrlUpdate) {
      this.setAdminPath(
        "appearance",
        routeOptions.historyMode || "push",
        false,
      );
      return;
    }
    if (!this._syncAdminRoutePath("appearance", routeOptions)) {
      return;
    }
    if (!routeOptions.silent) {
      store.playSound("click");
    }
    this._showSiteAdminShell("appearance", routeOptions);
  }
  _openAllowedBlocksSettings(
    _fromSiteSettings = false,
    _sectionTitle = "Blocks",
    routeOptions = {},
  ) {
    if (!routeOptions.skipUrlUpdate) {
      this.setAdminPath("blocks", routeOptions.historyMode || "push", false);
      return;
    }
    if (!this._syncAdminRoutePath("blocks", routeOptions)) {
      return;
    }
    if (!routeOptions.silent) {
      store.playSound("click");
    }
    this._showSiteAdminShell("blocks", routeOptions);
  }
  _openEditorSettings(
    _fromSiteSettings = false,
    _sectionTitle = "Editor",
    routeOptions = {},
  ) {
    if (!routeOptions.skipUrlUpdate) {
      this.setAdminPath("editor", routeOptions.historyMode || "push", false);
      return;
    }
    if (!this._syncAdminRoutePath("editor", routeOptions)) {
      return;
    }
    if (!routeOptions.silent) {
      store.playSound("click");
    }
    this._showSiteAdminShell("editor", routeOptions);
  }
  _openAboutAdmin(
    _fromSiteSettings = false,
    _sectionTitle = "About",
    routeOptions = {},
  ) {
    if (!routeOptions.skipUrlUpdate) {
      this.setAdminPath("about", routeOptions.historyMode || "push", false);
      return;
    }
    if (!this._syncAdminRoutePath("about", routeOptions)) {
      return;
    }
    if (!routeOptions.silent) {
      store.playSound("click");
    }
    this._showSiteAdminShell("about", routeOptions);
  }
  /**
   * Content › Trash: pages deleted in the last 30 days, to restore or
   * delete for good (haxtheweb/issues#3466)
   */
  _openTrashAdmin(routeOptions = {}) {
    if (!routeOptions.skipUrlUpdate) {
      this.setAdminPath(
        "structure-trash",
        routeOptions.historyMode || "push",
        false,
      );
      return;
    }
    if (!this._syncAdminRoutePath("structure-trash", routeOptions)) {
      return;
    }
    if (!routeOptions.silent) {
      store.playSound("click");
    }
    this._showSiteAdminShell("structure-trash", routeOptions);
  }
  /** Details › Redirects (haxtheweb/issues#3580) */
  _openRedirectsAdmin(routeOptions = {}) {
    if (!routeOptions.skipUrlUpdate) {
      this.setAdminPath("redirects", routeOptions.historyMode || "push", false);
      return;
    }
    if (!this._syncAdminRoutePath("redirects", routeOptions)) {
      return;
    }
    if (!routeOptions.silent) {
      store.playSound("click");
    }
    this._showSiteAdminShell("redirects", routeOptions);
  }
  /**
   * Appearance › Regions: every region record, where it shows, and a way to
   * it on the page (haxtheweb/issues#3408)
   */
  _openRegionsAdmin(routeOptions = {}) {
    if (!routeOptions.skipUrlUpdate) {
      this.setAdminPath("regions", routeOptions.historyMode || "push", false);
      return;
    }
    if (!this._syncAdminRoutePath("regions", routeOptions)) {
      return;
    }
    if (!routeOptions.silent) {
      store.playSound("click");
    }
    this._showSiteAdminShell("regions", routeOptions);
  }
  _openPlatformSettings(
    _fromSiteSettings = false,
    sectionTitle = "Features",
    routeOptions = {},
  ) {
    const routePath = this._platformSettingsRoute(sectionTitle);
    if (!routeOptions.skipUrlUpdate) {
      this.setAdminPath(routePath, routeOptions.historyMode || "push", false);
      return;
    }
    if (!this._syncAdminRoutePath(routePath, routeOptions)) {
      return;
    }
    this._showSiteAdminShell(routePath, routeOptions);
  }
  _openDetailsAdmin(
    _fromSiteSettings = false,
    _sectionTitle = "Details",
    routeOptions = {},
  ) {
    if (!routeOptions.skipUrlUpdate) {
      this.setAdminPath("site", routeOptions.historyMode || "push", false);
      return;
    }
    if (!this._syncAdminRoutePath("site", routeOptions)) {
      return;
    }
    if (!routeOptions.silent) {
      store.playSound("click");
    }
    this._showSiteAdminShell("site", routeOptions);
  }
  _openSeoAdmin(_fromSiteSettings = false, section = "seo", routeOptions = {}) {
    if (section && typeof section === "object") {
      routeOptions = section;
      section = "seo";
    }
    const routePath = section === "author" ? "author" : "seo";
    if (!routeOptions.skipUrlUpdate) {
      this.setAdminPath(routePath, routeOptions.historyMode || "push", false);
      return;
    }
    if (!this._syncAdminRoutePath(routePath, routeOptions)) {
      return;
    }
    if (!routeOptions.silent) {
      store.playSound("click");
    }
    this._showSiteAdminShell(routePath, routeOptions);
  }
  /**
   * Edit state has changed.
   */
  _editModeChanged(newValue, oldValue) {
    // NOTE: __editIcon and __editText are derived in willUpdate (on editMode
    // / t / responsiveSize changes) so they batch into the current update
    // cycle. Do NOT re-set them here — doing so in updated() scheduled a
    // redundant second update (Lit change-in-update warning). This method
    // now only handles the store / daemon / tray side-effects.
    if (newValue) {
      this._dropDetachedActiveNode();
      // store a content copy of original state as text, waiting for a paint / full setup
      setTimeout(async () => {
        this._dropDetachedActiveNode();
        if (HAXStore.activeHaxBody) {
          this._originalContent = await HAXStore.activeHaxBody.haxToContent();
        }
      }, 100);
      SuperDaemonInstance.appendContext("HAX");
      SuperDaemonInstance.removeContext("CMS");
      // remove fine-grained CMS contexts that platformConfig doesn't disable
      this.platformContexts.cms.forEach((item) =>
        SuperDaemonInstance.removeContext(item),
      );
    } else {
      SuperDaemonInstance.appendContext("CMS");
      // Add fine-grained CMS contexts that platformConfig doesn't disable
      this.platformContexts.cms.forEach((item) =>
        SuperDaemonInstance.appendContext(item),
      );
      SuperDaemonInstance.removeContext("HAX");
    }
    if (typeof oldValue !== typeof undefined) {
      store.editMode = newValue;
      // force tray status to be the opposite of the editMode
      // to open when editing and close when not
      if (newValue && HAXStore.haxTray) {
        const autoOpenTray = this.shouldAutoOpenTrayOnEdit();
        if (!autoOpenTray) {
          HAXStore.trayDetail = "no-active-tray";
          HAXStore.haxTray.trayDetail = "no-active-tray";
        }
        HAXStore.haxTray.collapsed = !autoOpenTray;
      }
      // Accessibility (WCAG 2.4.3): the control that switched modes may be
      // gone now, which drops focus to <body>; put it somewhere useful
      const pressed =
        this.shadowRoot && this.shadowRoot.activeElement
          ? this.shadowRoot.activeElement.id
          : "";
      setTimeout(() => this._focusAfterEditModeChange(newValue, pressed), 300);
    }
  }
  /**
   * A save draws the page again, so the block selected before it is no longer
   * on the page. Nothing may keep offering its Configure form: what is typed
   * there would go nowhere (haxtheweb/issues#3559 S52)
   */
  _dropDetachedActiveNode() {
    const node = HAXStore.activeNode;
    if (node && node.nodeType && !node.isConnected) {
      HAXStore.activeNode = null;
    }
  }
  /**
   * After entering edit mode focus the active block (or the first one);
   * after leaving it, the Edit button. Only when focus has been lost.
   * @param {Boolean} editing
   * @param {String} pressed id of the top bar control that had focus when the
   *   mode changed, or ""
   */
  async _focusAfterEditModeChange(editing, pressed = "") {
    // a new page opens for editing as its dialog closes, before the page is
    // drawn: focus waits for its first block instead of settling on Save
    // (haxtheweb/issues#3559 S79)
    if (editing && !pressed) {
      const lost = () => {
        const at = globalThis.document.activeElement;
        return (
          store.editMode &&
          (at === globalThis.document.body ||
            (at === this && this.shadowRoot.activeElement?.id === "editbutton"))
        );
      };
      if (await focusFirstBlock(() => HAXStore.activeHaxBody, lost)) {
        return;
      }
    }
    let now = globalThis.document.activeElement;
    while (now && now.shadowRoot && now.shadowRoot.activeElement) {
      now = now.shadowRoot.activeElement;
    }
    if (
      now &&
      now !== globalThis.document.body &&
      now.isConnected &&
      now.getClientRects().length > 0
    ) {
      return;
    }
    let target = null;
    if (editing && HAXStore.activeHaxBody) {
      target =
        HAXStore.activeNode && HAXStore.activeNode.isConnected
          ? HAXStore.activeNode
          : // the page's details come first and can't hold the caret
            HAXStore.activeHaxBody.querySelector(
              ":scope > [contenteditable='true']",
            ) || HAXStore.activeHaxBody.firstElementChild;
    } else if (!editing && this.shadowRoot) {
      target = this.shadowRoot.querySelector("#editbutton");
    }
    if (target && typeof target.focus === "function") {
      target.focus({ preventScroll: true });
    }
    // a new page has nothing to put the caret in yet: Save (or Edit) is
    // where the keyboard goes on from
    if (
      this.shadowRoot &&
      globalThis.document.activeElement === globalThis.document.body
    ) {
      const button = this.shadowRoot.querySelector("#editbutton");
      if (button) {
        button.focus({ preventScroll: true });
      }
    }
  }
  /**
   * Note changes to the outline / structure of the page's items
   */
  _manifestEditModeChanged(newValue, _oldValue) {
    this.dispatchEvent(
      new CustomEvent("haxcms-manifest-edit-mode-changed", {
        bubbles: true,
        composed: true,
        cancelable: false,
        detail: newValue,
      }),
    );
  }

  /**
   * Handle Konami Code activation - dynamically load cheat codes
   */
  async _konamiCodeActivated(_e) {
    if (!this.konamiCodeActivated) {
      this.konamiCodeActivated = true;

      try {
        // Dynamically import the cheat codes module for performance
        const cheatModule = await import("./haxcms-cheat-codes.js");

        // Add all cheat code methods to this instance
        cheatModule.addCheatCodeMethods(this, SuperDaemonInstance);

        // Define all cheat code programs in Merlin
        cheatModule.defineCheatCodes(this, SuperDaemonInstance);

        // Show notification that cheat codes are now available
        HAXStore.toast(this.t.cheatCodesUnlocked);

        // Close Merlin first to reset state, then reopen after delay
        SuperDaemonInstance.close();

        setTimeout(() => {
          SuperDaemonInstance.mini = true;
          SuperDaemonInstance.wand = true;
          SuperDaemonInstance.activeNode =
            this.shadowRoot.querySelector("#merlin");
          SuperDaemonInstance.open();
          // Force refresh of items to include new cheat codes
          SuperDaemonInstance.items = SuperDaemonInstance.filterItems(
            SuperDaemonInstance.allItems,
            SuperDaemonInstance.context,
          );
          // cheats live only in the developer (>) commands, so open there
          // already filtered to them
          SuperDaemonInstance.runProgram("cheat", ">");
        }, 100);
      } catch (error) {
        console.error("🎮 Failed to load cheat codes:", error);
        HAXStore.toast(this.t.failedToUnlockCheatCodes);
      }
    }
  }
}
globalThis.customElements.define(HAXCMSSiteEditorUI.tag, HAXCMSSiteEditorUI);
export { HAXCMSSiteEditorUI };
