/**
 * Copyright 2020 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { html, css, unsafeCSS } from "lit";
import { HAXCMSLitElementTheme } from "@haxtheweb/haxcms-elements/lib/core/HAXCMSLitElementTheme.js";
import { HAXCMSThemeParts } from "@haxtheweb/haxcms-elements/lib/core/utils/HAXCMSThemeParts.js";
import { HAXCMSRememberRoute } from "@haxtheweb/haxcms-elements/lib/core/utils/HAXCMSRememberRoute.js";
import { QRCodeMixin } from "@haxtheweb/haxcms-elements/lib/core/utils/QRCodeMixin.js";
import {
  HAXCMSReadingSettingsMixin,
  READING_INK,
} from "@haxtheweb/haxcms-elements/lib/core/utils/HAXCMSReadingSettingsMixin.js";
import { HAXCMSMobileMenuMixin } from "@haxtheweb/haxcms-elements/lib/core/utils/HAXCMSMobileMenu.js";
import { LTIResizingMixin } from "@haxtheweb/haxcms-elements/lib/core/utils/LTIResizingMixin.js";
import { store } from "@haxtheweb/haxcms-elements/lib/core/haxcms-site-store.js";
import {
  DDDReadingSurface,
  dddReadingProse,
} from "@haxtheweb/d-d-d/lib/DDDReading.js";
import { autorun, toJS } from "mobx";
import "@haxtheweb/scroll-button/scroll-button.js";
import "@haxtheweb/haxcms-elements/lib/ui-components/active-item/site-active-title.js";
import "@haxtheweb/haxcms-elements/lib/ui-components/site/site-title.js";
import "@haxtheweb/haxcms-elements/lib/ui-components/active-item/site-active-tags.js";
import "@haxtheweb/haxcms-elements/lib/ui-components/navigation/site-breadcrumb.js";
import "@haxtheweb/haxcms-elements/lib/ui-components/progress/my-learning-button.js";
import "./lib/clean-one-search-box.js";
import { PrintBranchMixin } from "@haxtheweb/haxcms-elements/lib/core/utils/PrintBranchMixin.js";
import { MicroFrontendRegistry } from "@haxtheweb/micro-frontend-registry/micro-frontend-registry.js";
import { PDFPageMixin } from "@haxtheweb/haxcms-elements/lib/core/utils/PDFPageMixin.js";
import { DDDSuper } from "@haxtheweb/d-d-d/d-d-d.js";
import "@haxtheweb/d-d-d/lib/DDDStyles.js";
import { DDDBreakpoints } from "@haxtheweb/d-d-d/lib/DDDLayout.js";
import { UserScaffoldInstance } from "@haxtheweb/user-scaffold/user-scaffold.js";
import { HAXCMSLearnerProgressMixin } from "@haxtheweb/haxcms-elements/lib/core/utils/HAXCMSLearnerProgressMixin.js";

// CSS custom properties cannot be used inside media queries, so the DDD
// breakpoint scale is interpolated as numbers. These are "max-width" values
// (one px below each breakpoint), matching the "below this size" intent of the
// previous hard-coded 640 / 900 / 1240 / 1400 queries.
const bpBelowSm = unsafeCSS(DDDBreakpoints.sm - 1);
const bpBelowMd = unsafeCSS(DDDBreakpoints.md - 1);
const bpBelowLg = unsafeCSS(DDDBreakpoints.lg - 1);
// a reader's page colour, for the chrome around the page (see styles)
const readingInk = (page, role) =>
  unsafeCSS(
    role === "surface"
      ? READING_INK[page].surfaces[0]
      : READING_INK[page][role],
  );
const bpBelowXl = unsafeCSS(DDDBreakpoints.xl - 1);

/**
 * `Clean one`
 *
 * @microcopy - language worth noting:
 *  - HAXcms - A headless content management system
 *  - HAXCMSTheme - A super class that provides correct baseline wiring to build a new theme
 *
 * @haxcms-theme-category Course, Documentation
 * @haxcms-theme-description Online courses and documentation that need a clear left menu, previous and next arrows and plenty of room to read.
 * @haxcms-theme-layout Sidebar
 * @haxcms-theme-internal false
 * @haxcms-theme-priority -2
 * @demo demo/index.html
 * @element clean-one
 *
 * Every palette works, Monotone (5) by default: the site palette accents
 * the menu on hover, the breadcrumb, page navigation and back to top, while
 * the menu rail, the open page and the reading surface stay neutral.
 */
class CleanOne extends LTIResizingMixin(
  PrintBranchMixin(
    PDFPageMixin(
      QRCodeMixin(
        HAXCMSReadingSettingsMixin(
          HAXCMSThemeParts(
            HAXCMSMobileMenuMixin(
              HAXCMSRememberRoute(
                HAXCMSLearnerProgressMixin(DDDSuper(HAXCMSLitElementTheme)),
              ),
            ),
          ),
        ),
      ),
    ),
  ),
) {
  //styles function
  static get styles() {
    return [
      super.styles,
      DDDReadingSurface,
      css`
        :host {
          --ddd-palette-light: var(--ddd-theme-default-white);
          --ddd-palette-dark: var(--ddd-theme-default-coalyGray);

          /* the chrome's own neutral ladder (dark to light); the site
             palette only accents (--ddd-palette-accent / -link) */
          --clean-one-1: var(--simple-colors-fixed-theme-grey-12);
          --clean-one-2: var(--ddd-theme-default-coalyGray);
          --clean-one-3: var(--simple-colors-fixed-theme-grey-9);
          --clean-one-4: var(--simple-colors-fixed-theme-grey-7);
          --clean-one-5: var(--simple-colors-fixed-theme-grey-5);
          --clean-one-6: var(--simple-colors-fixed-theme-grey-3);
          --clean-one-7: var(--ddd-theme-default-white);

          --ddd-lightDark-background: light-dark(
            var(--ddd-palette-light),
            var(--ddd-palette-dark)
          );
          --ddd-lightDark-text: light-dark(
            var(--ddd-palette-dark),
            var(--ddd-palette-light)
          );
          --ddd-lightDark-1: light-dark(
            var(--simple-colors-default-theme-grey-9),
            var(--simple-colors-default-theme-grey-3)
          );
          --ddd-lightDark-2: light-dark(var(--clean-one-2), var(--clean-one-6));
          --ddd-lightDark-3: light-dark(var(--clean-one-3), var(--clean-one-7));
          --ddd-lightDark-4: light-dark(var(--clean-one-4), var(--clean-one-4));
          --ddd-lightDark-5: light-dark(var(--clean-one-5), var(--clean-one-1));
          --ddd-lightDark-6: light-dark(var(--clean-one-6), var(--clean-one-2));
          --ddd-lightDark-7: light-dark(var(--clean-one-7), var(--clean-one-3));

          width: 100%;
          margin: 0;
          display: flex;
          padding: 0;
          min-height: 100vh;
          position: fixed;
          flex-direction: column;
          -webkit-box-orient: vertical;
          -webkit-box-direction: normal;
          --ddd-theme-body-font-size: var(--ddd-font-size-xxs);
          background-color: var(--ddd-lightDark-7);
          color: var(--ddd-lightDark-text);
          color-scheme: light dark;
        }
        /* a reader's page colour (Text settings) runs through the whole
           theme, not only the page: the menu, the space below the page,
           the phone tray and My Learning take it too, and the theme's
           light-dark() colours follow its light or dark
           (haxtheweb/issues#3542 I1) */
        :host([reading-page="light"]) {
          --clean-one-reading-bg: ${readingInk("light", "page")};
          --clean-one-reading-surface: ${readingInk("light", "surface")};
          color-scheme: only light;
        }
        :host([reading-page="paper"]) {
          --clean-one-reading-bg: ${readingInk("paper", "page")};
          --clean-one-reading-surface: ${readingInk("paper", "surface")};
          color-scheme: only light;
        }
        :host([reading-page="sepia"]) {
          --clean-one-reading-bg: ${readingInk("sepia", "page")};
          --clean-one-reading-surface: ${readingInk("sepia", "surface")};
          color-scheme: only light;
        }
        :host([reading-page="dark"]) {
          --clean-one-reading-bg: ${readingInk("dark", "page")};
          --clean-one-reading-surface: ${readingInk("dark", "surface")};
          color-scheme: only dark;
        }
        :host([reading-page]) {
          --ddd-lightDark-7: var(--clean-one-reading-bg);
          --ddd-lightDark-background: var(--clean-one-reading-bg);
          --my-learning-button-background: var(--clean-one-reading-surface);
        }
        /* Monotone, the default, keeps the look the theme always had:
           hovering a row inverts it like the open page */
        :host([data-palette="5"]) site-menu {
          --map-menu-item-a-hover-color: var(--ddd-lightDark-7);
          --map-menu-item-a-hover-background-color: var(--ddd-lightDark-1);
        }
        :host([data-palette="5"]) site-breadcrumb {
          --site-breadcrumb-color: var(--ddd-lightDark-2);
        }
        :host([data-palette="5"]) site-menu-button {
          --site-menu-button-button-hover-color: var(--ddd-lightDark-6);
          --site-menu-button-button-hover-background-color: var(
            --ddd-lightDark-2
          );
        }
        :host([data-palette="5"]) scroll-button {
          --scroll-button-color: var(--ddd-lightDark-1);
          --scroll-button-background-color: var(--ddd-lightDark-6);
        }
        :host([is-logged-in]) {
          min-height: calc(100vh - 56px);
        }
        site-git-corner {
          --site-git-corner-background: var(--ddd-palette-dark);
        }

        :host([hidden]) {
          display: none;
        }
        [hidden] {
          display: none;
        }
        site-menu-button:not(:defined) {
          display: none;
        }
        .btn-container {
          z-index: 2;
          height: 50px;
          padding: 6px 12px;
          display: flex;
          justify-content: space-between;
          align-items: center;
        }
        .btn-container .btn {
          padding: 8px 4px;
        }
        site-menu {
          padding-bottom: var(--ddd-spacing-3);
          background-color: var(--ddd-lightDark-7);
          color: var(--ddd-lightDark-1);
          height: var(--clean-one-site-menu-height, calc(100vh - 60px));
          --site-menu-active-color: var(--ddd-lightDark-2);
          --site-menu-item-active-item-color: var(--ddd-lightDark-7);
          --map-menu-item-a-color: var(--ddd-lightDark-1);
          /* the open page is the rail inverted (its text color as the
             background, its background as the text), the same in every
             palette; hovering a row (and the path to it) takes the palette
             accent and the ink DDD pairs with it */
          --map-menu-item-a-active-color: var(--ddd-lightDark-7);
          --map-menu-item-a-active-background-color: var(--ddd-lightDark-1);
          --map-menu-item-a-hover-color: var(--ddd-palette-accent-ink);
          --map-menu-item-a-hover-background-color: var(--ddd-palette-accent);
          /* the expand / collapse disc on a hovered or open row is drawn in
             the rail's own pair so it never matches the row (blank disc) */
          --map-menu-item-icon-active-color: var(--ddd-lightDark-1);
          --site-menu-container-background-color: var(--ddd-lightDark-7);
          font-family: var(--ddd-font-navigation);
          --site-menu-font-size: var(--ddd-font-size-3xs);
        }

        :host([is-logged-in]) site-menu {
          height: var(--clean-one-site-menu-height, calc(100vh - 108px));
        }
        /* back to top is filled with the palette accent and its paired
           ink; its tooltip stays on the neutral chrome */
        scroll-button {
          --scroll-button-color: var(--ddd-palette-accent-ink);
          --scroll-button-background-color: var(--ddd-palette-accent);
          --scroll-button-tooltip-background-color: var(--ddd-lightDark-1);
          --scroll-button-tooltip-color: var(--ddd-lightDark-7);
          color: var(--ddd-lightDark-1);
        }
        simple-icon-button,
        simple-icon-button-lite,
        site-print-button,
        site-git-corner {
          color: var(--ddd-lightDark-1);
          --site-git-corner-background: var(--ddd-lightDark-7);
          --site-git-corner-color: var(--ddd-lightDark-1);
          --simple-icon-fill-color: var(--ddd-lightDark-1);
        }

        button:focus-visible,
        button:hover {
          --simple-icon-button-background-color: var(--ddd-palette-color-1);
        }
        a:focus-visible,
        button:focus-visible {
          outline: 2px solid currentColor;
          outline-offset: 2px;
        }
        .pdf-page-btn,
        .print-branch-btn {
          padding: 8px 4px;
          display: inline-flex;
        }
        /* My learning: in the toolbar row right after the menu button; on mobile,
           where that row is hidden, bottom-left mirroring the page
           navigation cluster (see the max-width md rules) */
        .learning-btn {
          margin-inline-start: var(--ddd-spacing-1);
        }
        /* the site's name, a link home, in the top bar (haxtheweb/issues#3542
           I6); it can be renamed there when logged in */
        site-title {
          color: var(--ddd-lightDark-1);
          --site-title-link-display: block;
          --site-title-link-text-decoration: none;
          --site-title-heading-font-family: var(--ddd-font-navigation);
          --site-title-heading-font-weight: var(--ddd-font-weight-bold);
          --site-title-heading-margin: 0;
          --site-title-heading-padding: 0;
        }
        .header-site-title {
          min-width: 0;
          max-width: 40ch;
          --site-title-heading-font-size: var(--ddd-font-size-3xs);
        }
        .header-site-title::part(site-name) {
          overflow: hidden;
          white-space: nowrap;
          text-overflow: ellipsis;
          line-height: var(--ddd-lh-150);
        }
        .page-site-title {
          display: none;
          --site-title-heading-font-size: var(--ddd-font-size-3xs);
        }
        .page-site-title::part(site-name) {
          line-height: var(--ddd-lh-120);
        }
        footer .learning-btn-mobile {
          display: none;
        }
        site-breadcrumb {
          min-height: 48px;
          --site-breadcrumb-margin: var(--ddd-spacing-2) 0 var(--ddd-spacing-7);
          --site-breadcrumb-color: var(
            --ddd-palette-link,
            var(--ddd-lightDark-2)
          );
          --site-breadcrumb-last-color: var(--ddd-lightDark-1);
        }
        site-menu-button {
          --site-menu-button-link-decoration: none;
          /* previous / next take the palette accent on hover and focus */
          --site-menu-button-button-hover-color: var(--ddd-palette-accent-ink);
          --site-menu-button-button-hover-background-color: var(
            --ddd-palette-accent
          );
        }

        * {
          box-sizing: border-box;
          -webkit-overflow-scrolling: touch;
          -webkit-tap-highlight-color: transparent;
          -webkit-text-size-adjust: none;
          -webkit-touch-callout: none;
          -webkit-font-smoothing: antialiased;
        }
        /* links */

        :host([menu-open]) .menu-outline {
          left: 0;
        }
        .menu-outline {
          position: absolute;
          top: 0;
          left: calc(-1 * var(--ddd-theme-sidebar-width, 300px));
          bottom: 0;
          z-index: 1;
          overflow-y: hidden;
          width: var(--ddd-theme-sidebar-width, 300px);
          background-color: var(--ddd-lightDark-7);
          color: var(--ddd-lightDark-1);
          border-right: var(--ddd-border-xs);
          transition: left var(--ddd-duration-normal, 0.3s) ease-in-out;
          contain: layout paint;
        }
        /*
         * Suppress the slide transition until the theme has completed its
         * first render (theme-ready). HAXCMSMobileMenuMixin auto-closes the
         * menu on initial mobile load, which would otherwise visibly slide
         * off-screen; on a fresh/mobile load the menu should just appear
         * already closed. Once theme-ready is set, user-triggered toggles
         * animate normally again.
         */
        :host(:not([theme-ready])) .menu-outline,
        :host(:not([theme-ready])) .site-body {
          transition: none;
        }
        /* content */
        :host([edit-mode]) .main-section {
          outline: 1px solid grey;
          outline-offset: 20px;
        }
        :host([responsive-size="xs"][menu-open]) .pull-right {
          display: none;
        }
        .pull-right {
          display: flex;
          gap: 12px;
          align-items: center;
        }
        /* the phone tray's Text settings; shown with the tray (below) */
        footer .reading-tray {
          display: none;
        }
        .pull-left {
          display: flex;
          gap: 12px;
          align-items: center;
          min-width: 0;
        }
        .pull-right > simple-icon-button-lite,
        .pull-right > simple-icon-button,
        .pull-left > simple-icon-button-lite,
        .pull-left > simple-icon-button,
        .pull-right > div > simple-icon-button-lite,
        .pull-right > site-print-button simple-icon-button-lite {
          padding: 8px;
        }
        .main-content ::slotted(*) {
          box-sizing: border-box;
          font-size: inherit;
        }
        @media (prefers-reduced-motion: reduce) {
          #site-search-input,
          .site-header,
          .site-body,
          .navigation,
          .menu-outline {
            transition: none !important;
          }
        }

        :host([menu-open]) .site-body {
          left: var(--ddd-theme-sidebar-width, 300px);
        }
        .site-body {
          position: absolute;
          top: 0;
          right: 0;
          left: 0;
          bottom: 0;
          min-width: 375px;
          overflow-y: auto;
          transition: left var(--ddd-duration-normal, 0.3s) ease-in-out;
        }

        :host([responsive-size="xs"]) .page-wrapper,
        :host([responsive-size="sm"]) .page-wrapper,
        :host([responsive-size="md"]) .page-wrapper,
        :host([responsive-size="lg"]) .page-wrapper {
          padding: 48px 16px;
        }
        :host([responsive-size="sm"]) .page-wrapper {
          padding: 24px;
        }

        :host([responsive-size="xs"]) .page-inner {
          overflow-x: auto;
          /* start (not left) so RTL languages lay out correctly */
          text-align: start;
        }
        @media screen and (max-width: ${bpBelowSm}px) {
          .site-header {
            padding: 0px;
          }
          .header {
            height: 0px;
          }
          .main-content site-active-title h1 {
            height: 48px;
            margin: 0;
            overflow: hidden;
            text-overflow: ellipsis;
            word-break: break-all;
            font-size: var(--ddd-font-size-xs);
          }
        }
        h1 {
          font-size: 2em;
          margin: 0.67em 0;
        }
        .main-content h1 {
          margin-top: 1.275em;
          margin-bottom: 0.85em;
          font-weight: 700;
          page-break-after: avoid;
        }
        article,
        header,
        main,
        nav,
        section {
          display: block;
        }
        footer {
          display: flex;
        }
        .site-header {
          overflow: visible;
          z-index: 2;
          background: transparent;
          position: fixed;
          display: block;
          width: -moz-available;
          width: fill-available;
          width: -webkit-fill-available;
          padding: 0 16px;
          /* layout containment only: paint containment clipped the tooltips
             that open below the PDF and Print buttons (WCAG 1.4.13) */
          contain: layout;
          min-height: 50px;
        }
        @media (max-width: ${bpBelowXl}px) {
          .site-header {
            height: 50px;
            position: fixed;
            width: 100vw;
            background-color: var(--ddd-lightDark-7);
          }
          .pdf-page-btn,
          .print-branch-btn,
          .btn-container .btn {
            padding: 0 4px;
          }
        }
        /* the toolbar row spans the content area beside the menu (open or
           closed), so the controls at its right end (PDF, Print, QR) are on
           screen instead of past the edge of the viewport */
        .site-header {
          left: 0;
          right: 0;
          width: auto;
          transition: left var(--ddd-duration-normal, 0.3s) ease-in-out;
        }
        :host([menu-open]) .site-header {
          left: var(--ddd-theme-sidebar-width, 300px);
        }
        @media (max-width: ${bpBelowMd}px) {
          /* hide the top bar (print/PDF/QR/RSS/git controls and the desktop
             menu button) on mobile; the menu open/close control is relocated
             into the bottom nav tray so navigation stays reachable */
          .site-header {
            display: none;
          }
          site-breadcrumb {
            display: none;
          }
          .page-site-title:not([hidden]) {
            display: block;
            margin-block: var(--ddd-spacing-4) var(--ddd-spacing-2);
          }
          /* Text settings move from the hidden top bar to the tray */
          footer .reading-tray {
            display: inline-flex;
            pointer-events: auto;
            color: light-dark(
              var(--ddd-theme-default-coalyGray),
              var(--ddd-theme-default-white)
            );
          }
          /* the wrapper goes too, so no empty landmark is left behind */
          .back-to-top {
            display: none;
          }
          footer {
            position: fixed;
            bottom: 0;
            left: 0;
            right: 0;
            /* anchor the prev/next tray to the bottom-right corner instead
             * of spanning/centering across the full width */
            justify-content: flex-end;
            padding: 0 var(--ddd-spacing-3) var(--ddd-spacing-3) 0;
            /* no background on the tray itself so scrolling content stays
             * visible/interactable underneath; only the buttons themselves
             * get a background (via the circular treatment below) */
            background: transparent;
            /* let clicks/scroll gestures pass through the transparent tray
             * area; re-enabled on the buttons themselves just below */
            pointer-events: none;
          }
          :host([menu-open]) footer {
            left: var(--ddd-theme-sidebar-width, 300px);
          }
          footer {
            padding-bottom: max(
              var(--ddd-spacing-3),
              env(safe-area-inset-bottom)
            );
            padding-right: max(
              var(--ddd-spacing-3),
              env(safe-area-inset-right)
            );
          }
          footer .learning-btn-mobile:not([hidden]) {
            display: inline-flex;
            align-self: center;
            margin-inline-start: max(
              var(--ddd-spacing-3),
              env(safe-area-inset-left)
            );
            margin-inline-end: auto;
            pointer-events: auto;
          }
          footer nav {
            display: flex;
            align-items: center;
            gap: var(--ddd-spacing-2);
            padding: var(--ddd-spacing-1);
            background-color: var(--ddd-lightDark-background);
            opacity: 0.9;
            border-radius: var(--ddd-radius-xs);
            transition: opacity var(--ddd-duration-normal, 0.3s) ease-in-out;
          }
          footer nav site-menu-button:hover,
          footer nav site-menu-button:focus-within,
          footer nav:hover,
          footer nav:focus-within,
          footer:hover,
          footer:focus-within {
            opacity: 1;
          }
          footer site-menu-button.navigation {
            pointer-events: auto;
            opacity: 1;
            /* the base .navigation rule sets min/max-width for the fixed
             * desktop rail; override so the host box matches the small
             * circular button instead of leaving large empty tap padding */
            min-width: unset;
            max-width: unset;
            width: var(--ddd-target-comfortable, 44px);
            height: var(--ddd-target-comfortable, 44px);
            /* the base .navigation rule also sets margin: 0 auto, which as
             * a flex-item auto margin would fight the tray's gap spacing */
            margin: 0;
            /* smaller mobile touch target than desktop's 100px icon, while
             * still meeting a reasonable minimum tap-target size */
            --site-menu-button-icon-width: var(--ddd-icon-xxs);
            --site-menu-button-icon-height: var(--ddd-icon-xxs);
            --site-menu-button-button-width: var(
              --ddd-target-comfortable,
              44px
            );
            --site-menu-button-button-height: var(
              --ddd-target-comfortable,
              44px
            );
            --site-menu-button-button-background-color: var(--ddd-lightDark-7);
            --site-menu-button-button-border-radius: var(--ddd-radius-circle);
          }
          /* menu open/close button relocated into the bottom tray on mobile;
             same circular treatment as the prev/next arrows above */
          footer #haxcmsmobilemenubutton {
            pointer-events: auto;
            margin: 0;
            width: var(--ddd-target-comfortable, 44px);
            height: var(--ddd-target-comfortable, 44px);
            --simple-icon-height: var(--ddd-icon-xxs);
            --simple-icon-width: var(--ddd-icon-xxs);
            --simple-icon-button-background-color: var(--ddd-lightDark-7);
            --simple-icon-button-border-radius: var(--ddd-radius-circle);
            color: var(--ddd-lightDark-1);
          }
          /* suppress tooltips in the bottom tray on mobile so they do not
             overlap content when the buttons are tapped; the buttons retain
             their aria-labels for screen-reader access */
          footer simple-tooltip {
            display: none !important;
          }
        }

        @media (max-width: ${bpBelowSm}px) {
          .link-actions {
            display: none;
          }
          footer {
            color: var(--ddd-lightDark-6);
            margin: 0;
            padding: 0;
            padding-bottom: env(safe-area-inset-bottom, 0);
          }
        }
        @media (max-width: ${bpBelowLg}px) {
          .site-body {
            padding-bottom: 20px;
          }
        }
        /* the phone tray floats over the page: the page ends above it, so
           its last lines are never under the buttons */
        @media (max-width: ${bpBelowMd}px) {
          .site-body {
            padding-bottom: calc(
              var(--ddd-target-comfortable, 44px) + 2 *
                var(--ddd-spacing-3, 12px) + var(--ddd-spacing-2, 8px) +
                env(safe-area-inset-bottom, 0px)
            );
          }
          /* with the menu open the tray is only as wide as the page beside
             the menu: My Learning waits until it closes rather than being
             cut off */
          :host([menu-open]) footer .learning-btn-mobile {
            display: none;
          }
        }
        .site-body .site-inner {
          position: relative;
          top: 0;
          right: 0;
          left: 0;
          bottom: 0;
          overflow-y: auto;
        }
        .page-wrapper {
          position: relative;
          outline: 0;
        }
        .page-inner {
          position: relative;
          max-width: var(--ddd-theme-content-width, 840px);
          margin: 0 auto;
          min-height: 90vh;
          padding: 40px var(--ddd-theme-layout-gutter, 16px) 40px
            var(--ddd-theme-layout-gutter, 16px);
        }
        .main-section {
          display: block;
          word-wrap: break-word;
          text-size-adjust: 100%;
          -ms-text-size-adjust: 100%;
          -webkit-text-size-adjust: 100%;
          -moz-text-size-adjust: 100%;
        }
        /* Navigation arrows */
        site-menu-button {
          --site-menu-button-icon-width: 100px;
          --site-menu-button-icon-height: 100px;
        }
        :host([menu-open]) site-menu-button[type="prev"] {
          left: var(--ddd-theme-sidebar-width, 300px);
        }
        site-menu-button[type="prev"] {
          left: 0;
        }
        site-menu-button[type="next"] {
          right: 0;
        }
        .main-content site-active-title h1 {
          margin: 0 0 var(--ddd-spacing-4) 0;
        }
        .navigation {
          position: fixed;
          top: 40vh;
          bottom: 20vh;
          margin: 0 20px;
          max-width: 150px;
          min-width: 90px;
          display: flex;
          justify-content: center;
          align-content: center;
          flex-direction: column;
          font-size: 40px;
          color: var(--ddd-lightDark-1);
          text-align: center;
        }
        @media screen and (max-width: ${bpBelowSm}px) {
          .page-wrapper {
            width: 100vw;
          }
          #slot ::slotted(iframe) {
            width: auto;
          }
          #slot ::slotted(h1),
          #slot ::slotted(h2),
          #slot ::slotted(h3) {
            font-size: 1.5em !important;
          }
          #slot ::slotted(h4),
          #slot ::slotted(h5),
          #slot ::slotted(h6) {
            font-size: 1.2em !important;
          }
          #slot ::slotted(replace-tag) {
            overflow: hidden;
          }
        }
        @media (max-width: ${bpBelowLg}px) {
          .navigation {
            position: static;
            margin: 0 auto;
            display: inline-flex;
          }
        }
        /* color,font,size switchers */

        .site-body {
          /* auto, not scroll: no empty scrollbar track on a short page */
          overflow-y: auto;
          color: var(--ddd-lightDark-1);
          /* reading surface is fixed DDD neutrals so body text contrast never depends on the palette */
          background: light-dark(
            var(--ddd-theme-default-white),
            var(--ddd-theme-default-coalyGray)
          );
        }
        /* the reader's page color reaches under Previous and Next too
           (haxtheweb/issues#3559 S107) */
        :host([reading-page]) .site-body {
          background: var(--clean-one-reading-bg);
        }

        button {
          text-transform: none;
          line-height: normal;
          font-family: inherit;
          font-size: 100%;
          margin: 0;
        }
        scroll-button {
          position: absolute;
          bottom: 12px;
          right: 20px;
        }
        #site-search-input {
          padding: 6px;
          background: 0 0;
          transition: top var(--ddd-duration-normal, 0.3s) ease-in-out;
          border-bottom: 1px solid var(--ddd-lightDark-6);
          border-top: 1px solid var(--ddd-lightDark-6);
          margin-bottom: 10px;
          margin-top: -1px;
        }
        site-search {
          height: auto;
          width: auto;
          font-size: inherit;
          background-color: var(--ddd-lightDark-7);
          color: var(--ddd-lightDark-1);
        }
      `,
    ];
  }

  updated(changedProperties) {
    super.updated(changedProperties);
    if (changedProperties.has("dataPalette")) {
      UserScaffoldInstance.writeMemory(
        "HAXCMSSitePalette",
        this.dataPalette,
        "long",
      );
    }
  }

  // render function
  render() {
    return html`
      <div class="site">
        <a class="skip-link" href="#contentcontainer"
          >${this.t.skipToContent}</a
        >
        <nav
          class="menu-outline"
          aria-label="${this.t.siteMenu}"
          ?inert="${!this.menuOpen}"
        >
          <div id="site-search-input" role="search" part="search-btn">
            <clean-one-search-box
              part="${
                this.editMode ? `search-box edit-mode-active` : `search-box`
              }"
              ?inert="${this.editMode}"
              aria-disabled="${this.editMode ? `true` : `false`}"
              @input-changed="${this.searchChanged}"
              value="${this.searchTerm}"
            ></clean-one-search-box>
          </div>
          ${this.HAXCMSMobileMenu()}
        </nav>
        <div id="body" class="site-body" part="site-body">
          <div id="haxcms-theme-top"></div>
          <div class="site-inner">
            <!-- haxcms-reading-chrome: the bar sits over the page, so it
                 takes the reader's page colour too (haxtheweb/issues#3542 I6) -->
            <header class="site-header haxcms-reading-chrome">
              <div
                class="btn-container"
                part="${
                  this.editMode
                    ? `btn-container edit-mode-active`
                    : `btn-container`
                }"
                ?inert="${this.editMode}"
                aria-disabled="${this.editMode ? `true` : `false`}"
              >
                <div class="pull-left">
                  ${
                    !["xs", "sm"].includes(this.responsiveSize)
                      ? this.HAXCMSMobileMenuButton()
                      : ``
                  }
                  <my-learning-button
                    class="learning-btn"
                    part="my-learning-btn"
                  ></my-learning-button>
                  <site-title
                    class="header-site-title"
                    part="site-title"
                  ></site-title>
                </div>
                <div class="pull-right">
                  ${this.PDFPageButton("bottom")}
                  ${
                    MicroFrontendRegistry.has("@system/siteToHtml")
                      ? this.PrintBranchButton("bottom")
                      : html`
                          <site-print-button
                            class="btn js-toolbar-action"
                            part="print-btn"
                          ></site-print-button>
                        `
                  }
                  ${this.ReadingSettingsButton()} ${this.QRCodeButton()}
                  <site-git-corner
                    size="small"
                    part="git-corner-btn"
                  ></site-git-corner>
                </div>
              </div>
            </header>
            <main class="page-wrapper haxcms-reading-page" role="main">
              <article class="main-content page-inner">
                <!-- phones have no top bar: the site title leads the page -->
                <site-title
                  class="page-site-title"
                  part="site-title-mobile"
                  ?hidden="${this.searchTerm !== ""}"
                ></site-title>
                <site-breadcrumb
                  part="page-breadcrumb ${
                    this.editMode ? `edit-mode-active` : ``
                  }"
                  ?hidden="${this.searchTerm != "" ? true : false}"
                ></site-breadcrumb>
                <site-active-title
                  part="page-title"
                  ?hidden="${this.searchTerm != "" ? true : false}"
                ></site-active-title>
                <site-active-tags
                  part="page-tags"
                  auto-accent-color
                  ?hidden="${this.searchTerm != "" ? true : false}"
                ></site-active-tags>
                <div class="normal main-section ddd-reading">
                  <site-search
                    hide-input
                    part="search-btn"
                    search="${this.searchTerm}"
                    ?hidden="${this.searchTerm != "" ? false : true}"
                  ></site-search>
                  <section
                    id="contentcontainer"
                    ?hidden="${this.searchTerm != "" ? true : false}"
                  >
                    <div id="slot">
                      <slot></slot>
                    </div>
                  </section>
                </div>
              </article>
            </main>
          </div>
          <footer>
            <my-learning-button
              class="learning-btn-mobile"
              part="my-learning-btn-mobile"
            ></my-learning-button>
            <nav
              class="haxcms-reading-chrome"
              aria-label="${this.t.pageNavigation}"
            >
              <site-menu-button
                type="prev"
                position="right"
                class="navigation"
                ?hide-label="${["xs", "sm"].includes(this.responsiveSize)}"
                ?direction-label="${!["xs", "sm"].includes(this.responsiveSize)}"
              ></site-menu-button>
              <site-menu-button
                type="next"
                position="left"
                class="navigation"
                ?hide-label="${["xs", "sm"].includes(this.responsiveSize)}"
                ?direction-label="${!["xs", "sm"].includes(this.responsiveSize)}"
              ></site-menu-button>
              <span class="reading-tray"
                >${this.ReadingSettingsButton("left", null, "tray")}</span
              >
              ${
                ["xs", "sm"].includes(this.responsiveSize)
                  ? this.HAXCMSMobileMenuButton("top")
                  : ``
              }
            </nav>
          </footer>
        </div>
        <nav class="back-to-top" aria-label="${this.t.backToTop}">
          <scroll-button
            .part="${this.editMode ? `edit-mode-active` : ``}"
          ></scroll-button>
        </nav>
      </div>
    `;
  }

  searchChanged(e) {
    if (e.detail.value) {
      // prettier-ignore
      import(
         "@haxtheweb/haxcms-elements/lib/ui-components/site/site-search.js"
       ).then(() => {
        if (store.getInternalRoute() !== 'displays/search') {
          globalThis.history.replaceState({}, null, "x/displays/search");
        }
         this.searchTerm = e.detail.value;
       });
    } else {
      this.searchTerm = "";
    }
  }
  // properties available to the custom element for data binding
  /**
   * The chrome reads only --ddd-* tokens, so a site can give this theme
   * another design system (metadata.theme.designSystem: carbon, ...)
   */
  static get acceptsDesignSystems() {
    return true;
  }

  static get properties() {
    return {
      ...super.properties,
      dataPalette: { type: Number, reflect: true, attribute: "data-palette" },
      searchTerm: {
        type: String,
      },
    };
  }

  /**
   * Store the tag name to make it easier to obtain directly.
   * @notice function name must be here for tooling to operate correctly
   */
  static get tag() {
    return "clean-one";
  }
  /**
   * Add elements to cheat on initial paint here
   */
  constructor() {
    super();
    // this theme presents learner progress on the page open in its menu
    this.t = this.t || {};
    this.t = {
      ...this.t,
      skipToContent: "Skip to content",
      siteMenu: "Site menu",
      pageNavigation: "Page navigation",
      backToTop: "Back to top",
    };
    this.dataPalette = 5;
    this.searchTerm = "";
    this.HAXCMSThemeSettings.autoScroll = true;
    // prettier-ignore
    import(
       "@haxtheweb/haxcms-elements/lib/ui-components/navigation/site-menu-button.js"
     );
    // prettier-ignore
    import(
       "@haxtheweb/haxcms-elements/lib/ui-components/site/site-print-button.js"
     );
    // prettier-ignore
    import(
       "@haxtheweb/haxcms-elements/lib/ui-components/active-item/site-git-corner.js"
     );
    this.__disposer = this.__disposer ? this.__disposer : [];
    // skip the first (synchronous, construction-time) autorun firing so we
    // don't clobber a searchTerm value that may be set immediately after
    // construction (e.g. via a property binding); only clear the search box
    // on subsequent, real page navigations.
    let __isInitialManifestIndexRun = true;
    this.__disposer.push(
      autorun((_reaction) => {
        const _mobx_val_0 = toJS(store.activeManifestIndex);
        Promise.resolve().then(() => {
          this.activeManifestIndex = _mobx_val_0;
          if (__isInitialManifestIndexRun) {
            __isInitialManifestIndexRun = false;
          } else {
            this.searchTerm = "";
          }
        });
      }),
    );
  }

  HAXCMSGlobalStyleSheetContent() {
    return [
      ...super.HAXCMSGlobalStyleSheetContent(),
      dddReadingProse("clean-one"),
      css`
        /* links in the page take the site palette's link color (made to
           read on light and dark); Monotone, the default, keeps the DDD
           link color it always had. Class-less links only, so links styled
           as buttons or chips keep their own colors */
        clean-one:not([data-palette="5"]) a:any-link:not([class]) {
          color: var(--ddd-palette-link);
        }
      `,
      css`
        :host,
        html,
        body {
          --ddd-palette-light: var(--ddd-theme-default-white);
          --ddd-palette-dark: var(--ddd-theme-default-coalyGray);

          /* the chrome's own neutral ladder (dark to light); the site
             palette only accents (--ddd-palette-accent / -link) */
          --clean-one-1: var(--simple-colors-fixed-theme-grey-12);
          --clean-one-2: var(--ddd-theme-default-coalyGray);
          --clean-one-3: var(--simple-colors-fixed-theme-grey-9);
          --clean-one-4: var(--simple-colors-fixed-theme-grey-7);
          --clean-one-5: var(--simple-colors-fixed-theme-grey-5);
          --clean-one-6: var(--simple-colors-fixed-theme-grey-3);
          --clean-one-7: var(--ddd-theme-default-white);

          --ddd-lightDark-background: light-dark(
            var(--ddd-palette-light),
            var(--ddd-palette-dark)
          );
          --ddd-lightDark-text: light-dark(
            var(--ddd-palette-dark),
            var(--ddd-palette-light)
          );
          --ddd-lightDark-1: light-dark(
            var(--simple-colors-default-theme-grey-9),
            var(--simple-colors-default-theme-grey-3)
          );
          --ddd-lightDark-2: light-dark(var(--clean-one-2), var(--clean-one-6));
          --ddd-lightDark-3: light-dark(var(--clean-one-3), var(--clean-one-7));
          --ddd-lightDark-4: light-dark(var(--clean-one-4), var(--clean-one-4));
          --ddd-lightDark-5: light-dark(var(--clean-one-5), var(--clean-one-1));
          --ddd-lightDark-6: light-dark(var(--clean-one-6), var(--clean-one-2));
          --ddd-lightDark-7: light-dark(var(--clean-one-7), var(--clean-one-3));
        }
        body stop-note a,
        body stop-note a:any-link,
        body stop-note a:-webkit-any-link {
          color: var(--ddd-theme-colorContrast, var(--ddd-theme-default-link));
        }
      `,
    ];
  }

  /**
   * life cycle, element is afixed to the DOM
   */
  firstUpdated(changedProperties) {
    if (super.firstUpdated) {
      super.firstUpdated(changedProperties);
    }
    // the theme is fixed to the window and scrolls its own content area,
    // so the page itself never scrolls. A stylesheet rather than an inline
    // style: dialogs that clear body's inline overflow when they close
    // (simple-modal, the site creation modal) gave the page a second
    // scrollbar that moved nothing
    if (!CleanOne.__pageScrollLock && globalThis.CSSStyleSheet) {
      try {
        CleanOne.__pageScrollLock = new CSSStyleSheet();
        CleanOne.__pageScrollLock.replaceSync(
          "html, body { overflow: hidden; }",
        );
      } catch {
        CleanOne.__pageScrollLock = null;
      }
    }
    if (
      CleanOne.__pageScrollLock &&
      !globalThis.document.adoptedStyleSheets.includes(
        CleanOne.__pageScrollLock,
      )
    ) {
      globalThis.document.adoptedStyleSheets = [
        ...globalThis.document.adoptedStyleSheets,
        CleanOne.__pageScrollLock,
      ];
    } else if (!CleanOne.__pageScrollLock) {
      globalThis.document.body.style.overflow = "hidden";
    }
    this.HAXCMSThemeSettings.scrollTarget =
      this.shadowRoot.querySelector("main");
    globalThis.AbsolutePositionStateManager.requestAvailability().scrollTarget =
      this.HAXCMSThemeSettings.scrollTarget;
    // hook up the scroll target
    this.shadowRoot.querySelector("scroll-button").target =
      this.shadowRoot.querySelector("main");

    const params = new URLSearchParams(store.currentRouterLocation.search);
    // if we have a search param already, set it to the field on open
    if (
      store.getInternalRoute() === "displays/search" &&
      params.get("search")
    ) {
      import("@haxtheweb/haxcms-elements/lib/ui-components/site/site-search.js").then(
        () => {
          this.searchTerm = params.get("search");
          this.shadowRoot.querySelector("clean-one-search-box").focus();
          // stall to allow value to be set
          setTimeout(() => {
            this.shadowRoot.querySelector("clean-one-search-box").select();
          }, 0);
        },
      );
    }
    let DesignSystemManager =
      globalThis.DesignSystemManager.requestAvailability();
    DesignSystemManager.active = "ddd";
  }
  /**
   * life cycle, element is removed from the DOM
   */
  disconnectedCallback() {
    // remove overflow
    globalThis.document.body.style.removeProperty("overflow");
    if (CleanOne.__pageScrollLock) {
      globalThis.document.adoptedStyleSheets =
        globalThis.document.adoptedStyleSheets.filter(
          (sheet) => sheet !== CleanOne.__pageScrollLock,
        );
    }
    super.disconnectedCallback();
  }
}
globalThis.customElements.define(CleanOne.tag, CleanOne);
export { CleanOne };
