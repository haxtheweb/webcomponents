/**
 * Copyright 2020 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { html, css } from "lit";
import { HAXCMSLitElementTheme } from "@haxtheweb/haxcms-elements/lib/core/HAXCMSLitElementTheme.js";
import { HAXCMSRememberRoute } from "@haxtheweb/haxcms-elements/lib/core/utils/HAXCMSRememberRoute.js";
import { HAXCMSThemeParts } from "@haxtheweb/haxcms-elements/lib/core/utils/HAXCMSThemeParts.js";
import { PrintBranchMixin } from "@haxtheweb/haxcms-elements/lib/core/utils/PrintBranchMixin.js";
import { PDFPageMixin } from "@haxtheweb/haxcms-elements/lib/core/utils/PDFPageMixin.js";
import { QRCodeMixin } from "@haxtheweb/haxcms-elements/lib/core/utils/QRCodeMixin.js";
import { HAXCMSMobileMenuMixin } from "@haxtheweb/haxcms-elements/lib/core/utils/HAXCMSMobileMenu.js";
import { HAXCMSOperationButtons } from "@haxtheweb/haxcms-elements/lib/core/utils/HAXCMSOperationButtons.js";
import { LTIResizingMixin } from "@haxtheweb/haxcms-elements/lib/core/utils/LTIResizingMixin.js";
import { store } from "@haxtheweb/haxcms-elements/lib/core/haxcms-site-store.js";
import "@haxtheweb/haxcms-elements/lib/ui-components/active-item/site-active-title.js";
import "@haxtheweb/haxcms-elements/lib/ui-components/active-item/site-active-tags.js";
import "@haxtheweb/haxcms-elements/lib/ui-components/navigation/site-breadcrumb.js";
import { autorun, toJS } from "mobx";
import "@haxtheweb/simple-icon/simple-icon.js";
import "@haxtheweb/simple-icon/lib/simple-icons.js";
import { MicroFrontendRegistry } from "@haxtheweb/micro-frontend-registry/micro-frontend-registry.js";
import "@haxtheweb/haxcms-elements/lib/ui-components/layout/site-modal.js";
import "@haxtheweb/haxcms-elements/lib/ui-components/navigation/site-menu-content.js";
import "@haxtheweb/haxcms-elements/lib/ui-components/progress/my-learning-button.js";
import { DDDSuper } from "@haxtheweb/d-d-d/d-d-d.js";
import {
  DDDReadingSurface,
  dddReadingProse,
} from "@haxtheweb/d-d-d/lib/DDDReading.js";
import { applyFromStore } from "@haxtheweb/haxcms-elements/lib/core/utils/storeApply.js";
import { HAXCMSLearnerProgressMixin } from "@haxtheweb/haxcms-elements/lib/core/utils/HAXCMSLearnerProgressMixin.js";
/**
 * `Clean two`
 *
 * @microcopy - language worth noting:
 *  - HAXcms - A headless content management system
 *  - HAXCMSTheme - A super class that provides correct baseline wiring to build a new theme
 *
 * @haxcms-theme-category Course
 * @haxcms-theme-description Online courses with a compact menu rail and a tool column for search, print and progress beside each lesson.
 * @haxcms-theme-layout Sidebar
 * @haxcms-theme-internal false
 * @haxcms-theme-priority 0
 * @demo demo/index.html
 * @element clean-two
 */
class CleanTwo extends LTIResizingMixin(
  HAXCMSOperationButtons(
    HAXCMSRememberRoute(
      PDFPageMixin(
        PrintBranchMixin(
          QRCodeMixin(
            HAXCMSThemeParts(
              HAXCMSMobileMenuMixin(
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
          --ddd-theme-body-font-size: var(--ddd-font-size-xxs);
          display: block;
          color-scheme: light dark;
          color: light-dark(
            var(--ddd-theme-default-black),
            var(--ddd-accent-6)
          );
          background-color: light-dark(
            var(--ddd-accent-6),
            var(--ddd-primary-4)
          );
        }
        .link-actions {
          margin: 0;
          display: block;
          padding: 0;
          border-top: var(--ddd-border-sm);
          margin-top: 24px;
          align-items: center;
          padding-top: 24px;
          flex-direction: row;
          -webkit-box-align: center;
          -webkit-box-orient: horizontal;
          -webkit-box-direction: normal;
        }
        .link-actions .inner {
          width: auto;
          margin: 0;
          display: grid;
          padding: 0;
          -ms-grid-rows: auto;
          grid-column-gap: 24px;
          -ms-grid-columns: 1fr 1fr;
          grid-template-rows: auto;
          grid-template-areas: "previous next";
          grid-template-columns: 1fr 1fr;
        }
        site-menu-button {
          --site-menu-button-link-decoration: none;
          /* hover and focus outline the card and its arrow in the site
             palette's link color (made to read on light and dark) */
          --site-menu-button-button-hover-color: var(
            --ddd-palette-link,
            light-dark(var(--ddd-primary-4), var(--ddd-accent-6))
          );
          --site-menu-button-focus-color: var(
            --ddd-palette-link,
            light-dark(var(--ddd-primary-4), var(--ddd-accent-6))
          );
          transition: all var(--ddd-duration-normal, 0.3s) ease-in-out;
          color: light-dark(var(--ddd-primary-4), var(--ddd-accent-6));
          border: var(--ddd-border-sm);
          margin: 0;
          display: block;
          padding: 0;
          position: relative;
          align-self: stretch;
          box-shadow: var(--ddd-boxShadow-sm);
          transition: border var(--ddd-duration-normal, 0.3s) ease;
          align-items: center;
          justify-self: stretch;
          text-overflow: ellipsis;
          border-radius: 3px;
          flex-direction: row;
          text-decoration: none;
          background-color: light-dark(
            var(--ddd-accent-6),
            var(--ddd-primary-4)
          );
          -webkit-box-align: center;
          page-break-inside: avoid;
          -ms-grid-row-align: stretch;
          -webkit-box-orient: horizontal;
          -ms-grid-column-align: stretch;
          -webkit-box-direction: normal;
        }

        site-git-corner {
          height: 40px;
          width: 40px;
          margin-left: -66px;
          padding: 0;
          --github-corner-size: 40px;
          --site-git-corner-color: light-dark(
            var(--ddd-primary-4),
            var(--ddd-accent-6)
          );
          --site-git-corner-background: transparent;
          background-color: transparent;
          color: light-dark(var(--ddd-primary-4), var(--ddd-accent-6));
          padding: 8px;
          display: block;
          float: unset;
        }
        .print-branch-btn simple-icon-button-lite,
        .pdf-page-btn simple-icon-button-lite {
          --simple-icon-button-background-color: transparent;
          --simple-icon-button-focus-background-color: transparent;
          --simple-icon-button-disabled-background-color: transparent;
          --simple-icon-height: var(--ddd-icon-xxs);
          --simple-icon-width: var(--ddd-icon-xxs);
          color: light-dark(var(--ddd-primary-4), var(--ddd-accent-6));
          padding: 8px;
          display: block;
          width: 36px;
          margin-left: -60px;
        }
        site-menu-button * {
          font-family: var(--ddd-font-navigation);
        }
        site-menu-button[edit-mode][disabled] {
          display: block;
        }
        site-menu-button[type="prev"] {
          grid-area: previous;
        }
        site-menu-button[type="next"] {
          grid-area: next;
        }
        site-menu-button div.wrapper {
          flex: 1;
          margin: 0;
          display: block;
          padding: 16px;
          text-overflow: ellipsis;
          text-decoration: none;
          font-weight: var(--ddd-font-weight-bold);
          text-transform: none;
        }
        site-menu-button div .top {
          font-size: var(--ddd-font-size-4xs);
          font-weight: var(--ddd-font-weight-regular);
        }
        simple-datetime {
          color: light-dark(var(--ddd-primary-4), var(--ddd-accent-6));
        }
        site-menu-button div .bottom {
          font-size: var(--ddd-font-size-xxs);
          font-weight: var(--ddd-font-weight-bold);
          margin-top: var(--ddd-spacing-2);
          max-height: 50px;
          overflow: hidden;
        }
        site-menu-button:focus-visible,
        site-menu-button:focus-within,
        site-menu-button:hover {
          color: light-dark(var(--ddd-primary-4), var(--ddd-accent-6));
          background-color: light-dark(
            var(--ddd-accent-6),
            var(--ddd-primary-4)
          );
        }
        site-menu-button[type="next"] div {
          text-align: left;
        }
        site-menu-button[type="prev"] div {
          text-align: right;
        }
        site-active-title {
          display: block;
          padding: 0;
          flex-wrap: wrap;
          align-items: baseline;
          flex-direction: row;
          -webkit-box-align: baseline;
          -webkit-box-lines: multiple;
          -webkit-box-orient: horizontal;
          -webkit-box-direction: normal;
          flex: auto;
          margin: 0;
        }
        site-active-title h1 {
          margin: 0 0 var(--ddd-spacing-4) 0;
        }

        .body-wrapper {
          flex: 1;
          height: auto;
          height: 100vh;
          height: 100dvh;
          position: absolute;
          width: 100%;
          margin: 0 auto;
          display: flex;
          background-color: light-dark(
            var(--ddd-accent-6),
            var(--ddd-primary-4)
          );
          padding: 0;
          transition: margin-bottom var(--ddd-duration-normal, 0.3s) ease;
          align-items: stretch;
          -webkit-box-align: stretch;
          overflow-x: hidden;
          contain: layout paint;
        }
        :host([is-logged-in]) .body-wrapper {
          height: calc(100vh - 56px);
          height: calc(100dvh - 56px);
        }
        :host([menu-open]) .body-wrapper .left-col {
          margin-left: 0px;
          position: sticky;
          top: 0px;
          z-index: 16;
          background-color: light-dark(
            var(--ddd-accent-6),
            var(--ddd-primary-4)
          );
        }
        .body-wrapper .content-wrapper .content {
          margin: 0;
          padding: 0 var(--ddd-spacing-2) var(--ddd-spacing-8)
            var(--ddd-spacing-16);
        }

        nav {
          display: -webkit-box;
          display: -moz-box;
          display: -ms-flexbox;
          display: -webkit-flex;
          flex: 0 0 auto;
          display: flex;
          z-index: 15;
          min-width: 332px;
          width: 332px;
          max-width: 332px;
          overflow-x: hidden;
          background: light-dark(var(--ddd-accent-6), var(--ddd-primary-4));
          align-items: stretch;
          border-right: 1px solid
            light-dark(var(--ddd-primary-4), var(--ddd-accent-6));
          flex-direction: column;
          -webkit-box-align: stretch;
          -webkit-box-orient: vertical;
          -webkit-box-direction: normal;
          contain: layout paint;
        }
        .left-col {
          display: -webkit-box;
          display: -moz-box;
          display: -ms-flexbox;
          display: -webkit-flex;
          display: flex;
          flex: 0 1 0%;
          margin: 0;
          padding: 0;
          margin-left: -333px;
          transition: margin var(--ddd-duration-normal, 0.3s) ease;
          height: fit-content;
        }
        /*
         * Suppress the slide transition until the theme has completed its
         * first render (theme-ready). HAXCMSMobileMenuMixin auto-closes the
         * menu on initial mobile load, which would otherwise visibly slide
         * off-screen; on a fresh/mobile load the menu should just appear
         * already closed. Once theme-ready is set, user-triggered toggles
         * animate normally again.
         */
        :host(:not([theme-ready])) .left-col,
        :host(:not([theme-ready])) .body-wrapper {
          transition: none;
        }
        @media screen and (min-width: 900px) {
          .left-col {
            flex: 0 0 auto;
            width: auto;
            z-index: 15;
            width: 332px;
            align-items: stretch;
            flex-direction: column;
            -webkit-box-align: stretch;
            -webkit-box-orient: vertical;
            -webkit-box-direction: normal;
          }
        }
        site-menu {
          padding-bottom: var(--ddd-spacing-3);
          --site-menu-color: light-dark(
            var(--ddd-primary-4),
            var(--ddd-accent-6)
          );
          --site-menu-active-color: light-dark(
            var(--ddd-accent-6),
            var(--ddd-primary-4)
          );
          --site-menu-item-active-item-color: light-dark(
            var(--ddd-accent-6),
            var(--ddd-primary-4)
          );
          background-color: light-dark(
            var(--ddd-accent-6),
            var(--ddd-primary-4)
          );
          color: light-dark(
            var(--ddd-theme-default-black),
            var(--ddd-accent-6)
          );
          --map-menu-item-a-active-background-color: light-dark(
            var(--ddd-primary-4),
            var(--ddd-accent-6)
          );
          --map-menu-item-a-active-color: light-dark(
            var(--ddd-accent-6),
            var(--ddd-primary-4)
          );
          --map-menu-item-icon-active-color: light-dark(
            var(--ddd-primary-4),
            var(--ddd-accent-6)
          );
          /* the open page stays the rail inverted in every palette; hovering
             a row (and the path to it) takes the palette accent and its ink */
          --map-menu-item-a-hover-color: var(--ddd-palette-accent-ink);
          --map-menu-item-a-hover-background-color: var(--ddd-palette-accent);
          --site-menu-container-background-color: light-dark(
            var(--ddd-accent-6),
            var(--ddd-primary-4)
          );
          font-family: var(--ddd-font-navigation);
          font-weight: var(--ddd-font-weight-light);
          --site-menu-font-size: var(--ddd-font-size-3xs);
          overflow-y: auto;
          flex: 1 1 auto;
          height: calc(100vh - var(--ddd-spacing-10));
          height: calc(100dvh - var(--ddd-spacing-10));
          left: 0;
          margin: 0;
          display: block;
          padding: var(--ddd-spacing-5) 0 0 0;
          overflow-x: hidden;
          -webkit-overflow-scrolling: touch;
        }

        /* Monotone, the default, keeps the look the theme always had */
        :host([data-palette="5"]) site-menu {
          --map-menu-item-a-hover-color: light-dark(
            var(--ddd-accent-6),
            var(--ddd-primary-4)
          );
          --map-menu-item-a-hover-background-color: light-dark(
            var(--ddd-primary-4),
            var(--ddd-accent-6)
          );
        }
        :host([data-palette="5"]) site-breadcrumb {
          --site-breadcrumb-color: light-dark(
            var(--ddd-theme-default-link),
            var(--ddd-theme-default-linkLight)
          );
        }

        site-menu::part(map-menu) {
          margin-right: -16px;
          padding-right: 8px;
        }

        :host([is-logged-in]) site-menu {
          height: calc(100vh - 56px);
          height: calc(100dvh - 56px);
        }

        main {
          margin: 0 auto;
          max-width: 800px;
          padding: 0 32px;
        }
        :host([responsive-size="xl"]) footer,
        :host([responsive-size="xl"]) main {
          width: 900px;
          max-width: 900px;
          padding: 0 5vw;
        }
        :host([responsive-size="lg"]) footer,
        :host([responsive-size="lg"]) main {
          width: 800px;
        }
        /*
         * The page navigation and footer share the content column on
         * desktop: main is centered with auto side margins (and lg pads
         * it like the base main rule), so the footer gets the same
         * centering and side padding. Without this the footer sits at the
         * left edge of .content instead of under the content blocks.
         */
        :host([responsive-size="lg"]) footer,
        :host([responsive-size="xl"]) footer {
          margin-left: auto;
          margin-right: auto;
        }
        :host([responsive-size="lg"]) footer {
          padding: 0 var(--ddd-spacing-8);
        }

        .qr-code-btn {
          padding: 8px;
          display: block;
          margin-left: -60px;
          width: 36px;
        }
        /* My learning in the icon rail: the ring only, centred on the rail */
        .header my-learning-button {
          display: flex;
          width: var(--ddd-control-height-sm);
          margin: var(--ddd-spacing-1) 0 var(--ddd-spacing-1) -52px;
        }
        .header my-learning-button[hidden] {
          display: none;
        }
        .content-wrapper {
          width: -moz-available;
          width: -webkit-fill-available;
          width: stretch;
          max-width: 100%;
          margin: 0;
          display: flex;
          padding: 0;
          flex-direction: column;
          scroll-padding-top: var(--ddd-spacing-5);
          -webkit-box-orient: vertical;
          -webkit-box-direction: normal;
        }
        :host([is-logged-in]) .content-wrapper {
          scroll-padding-top: calc(var(--ddd-spacing-5) + 56px);
        }
        .header {
          z-index: 2;
          height: 0;
          margin-top: var(--ddd-spacing-5);
        }
        :host([edit-mode]) .header {
          z-index: unset;
        }
        .header #haxcmsmobilemenubutton {
          margin-left: -52px;
          padding: 4px;
          color: light-dark(var(--ddd-primary-4), var(--ddd-accent-6));
          --simple-icon-height: var(--ddd-icon-xs);
          --simple-icon-width: var(--ddd-icon-xs);
        }
        .header site-menu-content {
          display: inline-flex;
          float: right;
          color: light-dark(var(--ddd-primary-4), var(--ddd-accent-6));
          margin-right: -52px;
          --simple-popover-background-color: light-dark(
            var(--ddd-accent-6),
            var(--ddd-primary-4)
          );
          --page-contents-menu-link: light-dark(
            var(--ddd-primary-4),
            var(--ddd-accent-6)
          );
        }
        :host([responsive-size="xs"]) site-menu-content[mobile] {
          right: 24px;
          width: 24px;
          height: 24px;
          top: 48px;
        }
        :host([responsive-size="xs"][is-logged-in]) site-menu-content[mobile] {
          top: 72px;
        }
        .header site-menu-content[mobile] {
          position: fixed;
          z-index: 16;
          right: 72px;
          width: 32px;
          height: 32px;
          margin-right: 0px;
          display: block;
          background-color: light-dark(
            var(--ddd-accent-6),
            var(--ddd-primary-4)
          );
        }
        .content {
          flex: 1 1 auto;
          margin: 0px 16px;
          display: block;
          padding: 0;
        }
        #haxcms-theme-top {
          scroll-margin-top: var(--ddd-spacing-5);
        }
        :host([is-logged-in]) #haxcms-theme-top {
          scroll-margin-top: calc(var(--ddd-spacing-5) + 56px);
        }
        @media screen and (max-width: 640px) {
          site-breadcrumb {
            display: none;
          }
          .header {
            height: 0px;
          }
          site-active-title h1 {
            /* a long title wraps onto more lines instead of being cut
               off at a fixed height (WCAG 1.4.4) */
            width: 100%;
            min-height: 48px;
            margin: 0;
            overflow-wrap: anywhere;
            font-size: var(--ddd-font-size-xs);
          }
        }
        @media screen and (max-width: 400px) {
          .content {
            min-width: 200px;
          }
          .body-wrapper {
            overflow-x: hidden;
          }

          :host([menu-open]) #haxcmsmobilemenubutton {
            margin-left: -52px;
          }
          .link-actions .inner {
            display: block;
          }
          site-menu-button {
            margin: 10px 0;
          }
          #slot ::slotted(iframe) {
            width: auto;
          }
        }
        @media screen and (max-width: 600px) {
          .link-actions .inner {
            display: block;
          }
          site-menu-button {
            margin: 10px 0;
          }
          #slot ::slotted(iframe) {
            width: auto;
          }
          #slot ::slotted(h1),
          #slot ::slotted(h2),
          #slot ::slotted(h3) {
            font-size: 1.1em !important;
          }
          #slot ::slotted(h4),
          #slot ::slotted(h5),
          #slot ::slotted(h6) {
            font-size: 0.9em !important;
          }
          #slot ::slotted(replace-tag) {
            overflow: hidden;
          }
        }
        .right-col {
          margin: 0;
          padding: 0;
          position: relative;
          margin-right: auto;
          max-width: 100%;
          flex-direction: column;
          -webkit-box-orient: vertical;
          -webkit-box-direction: normal;
          min-height: 100%;
        }
        .site-menu-content-wrapper {
          display: -webkit-box;
          display: -moz-box;
          display: -ms-flexbox;
          display: -webkit-flex;
          flex: 0 0 auto;
          padding-right: 0;
          width: 200px;
          flex: 1;
          margin: 0;
          display: block;
          max-height: 976px;
          z-index: 1;
          display: -webkit-box;
          display: -moz-box;
          display: -ms-flexbox;
          display: -webkit-flex;
          height: 100%;
          margin: 0;
          display: flex;
          margin-top: 24px;
          flex-direction: column;
          padding-bottom: 40px;
          -webkit-box-orient: vertical;
          -webkit-box-direction: normal;
        }
        .right-col site-menu-content {
          flex: 1;
          margin: 0;
          display: flex;
          padding: 0;
          background-color: light-dark(
            var(--ddd-accent-6),
            var(--ddd-primary-4)
          );
          overflow: hidden;
          position: fixed;
          counter-reset: toc;
          flex-direction: column;
          -webkit-box-orient: vertical;
          -webkit-box-direction: normal;
        }

        .right-col site-menu-content::before {
          top: 0;
          left: 0;
          height: 100%;
          content: " ";
          position: absolute;
        }
        .footer {
          margin: 0;
          display: flex;
          padding: 0;
          border-top: var(--ddd-border-sm);
          margin-top: 24px;
          align-items: center;
          padding-top: 24px;
          flex-direction: row;
          -webkit-box-align: center;
          -webkit-box-orient: horizontal;
          -webkit-box-direction: normal;
        }
        .footer-left {
          flex: 1;
          margin: 0;
          display: block;
          padding: 0;
          font-size: 12px;
        }
        .footer-right {
          flex: 1;
          margin: 0;
          display: block;
          padding: 0;
        }
        simple-icon-button,
        replace-tag[with="site-print-button"],
        site-print-button {
          color: light-dark(var(--ddd-primary-4), var(--ddd-accent-6));
        }
        replace-tag[with="site-print-button"],
        replace-tag[with="site-git-corner"] {
          display: none;
        }
        site-print-button,
        site-modal {
          --simple-icon-button-background-color: transparent;
          --simple-icon-button-focus-background-color: transparent;
          --simple-icon-button-disabled-background-color: transparent;
          --simple-icon-height: var(--ddd-icon-xxs);
          --simple-icon-width: var(--ddd-icon-xxs);
          padding: 8px;
          display: block;
          margin-left: -52px;
          width: 36px;
        }
        site-breadcrumb {
          --site-breadcrumb-margin: var(--ddd-spacing-2) 0 var(--ddd-spacing-7);
          color: light-dark(
            var(--ddd-theme-default-black),
            var(--ddd-accent-6)
          );
          /* breadcrumb links take the palette's link color (made to read on
             light and dark) */
          --site-breadcrumb-color: var(
            --ddd-palette-link,
            light-dark(
              var(--ddd-theme-default-link),
              var(--ddd-theme-default-linkLight)
            )
          );
          --site-breadcrumb-last-color: light-dark(
            var(--ddd-theme-default-black),
            var(--ddd-accent-6)
          );
        }
        .search-modal-btn {
          margin-top: 16px;
        }
        a:focus-visible,
        button:focus-visible {
          outline: 2px solid currentColor;
          outline-offset: 2px;
        }
      `,
    ];
  }

  HAXCMSGlobalStyleSheetContent() {
    return [
      ...super.HAXCMSGlobalStyleSheetContent(),
      dddReadingProse("clean-two"),
      css`
        /* links in the page take the site palette's link color (made to
           read on light and dark); Monotone, the default, keeps the DDD
           link color it always had. Class-less links only, so links styled
           as buttons or chips keep their own colors */
        clean-two:not([data-palette="5"]) a:any-link:not([class]) {
          color: var(--ddd-palette-link);
        }
      `,
    ];
  }
  firstUpdated(changedProperties) {
    if (super.firstUpdated) {
      super.firstUpdated(changedProperties);
    }
    globalThis.document.body.style.overflow = "hidden";
    const themeTop = this.shadowRoot.querySelector("#haxcms-theme-top");
    const bodyWrapper = this.shadowRoot.querySelector(".body-wrapper");
    const contentWrapper = this.shadowRoot.querySelector(".content-wrapper");
    const inEmbeddedContext = globalThis.self !== globalThis.top;
    this.HAXCMSThemeSettings.themeTop = themeTop;
    this.HAXCMSThemeSettings.siteMenuContent = bodyWrapper;
    this.HAXCMSThemeSettings.scrollSettings = {
      behavior: "instant",
      block: "start",
      inline: "nearest",
    };
    // a new page starts at the top of the theme's own scroller (the body
    // wrapper). scrollIntoView on the top marker also scrolled the page
    // around the theme, which body overflow: hidden then kept the reader
    // from scrolling back (mobile lost the top of the rail); scrollTo on
    // the wrapper moves only the theme
    this.HAXCMSThemeSettings.scrollTarget =
      inEmbeddedContext && contentWrapper
        ? contentWrapper
        : bodyWrapper
          ? { scrollTo: (options) => bodyWrapper.scrollTo(options) }
          : themeTop || contentWrapper;
    globalThis.AbsolutePositionStateManager.requestAvailability().scrollTarget =
      contentWrapper || this.HAXCMSThemeSettings.siteMenuContent;
    // shadow ready which means we should be able to open this even on a slow load
    // if we are the route in question
    store.internalRoutes["displays/search"].callback = this.siteModalForceClick;
    let DesignSystemManager =
      globalThis.DesignSystemManager.requestAvailability();
    DesignSystemManager.active = "ddd";
  }

  searchItemSelected(_e) {
    // an item was picked, let's just make the UI jump to that item
    this.searchTerm = "";
  }

  // render function
  render() {
    return html`
      <div class="body-wrapper">
        <a class="skip-link" href="#contentcontainer"
          >${this.t.skipToContent}</a
        >
        <div class="left-col" part="left-col" ?inert="${!this.menuOpen}">
          ${this.HAXCMSMobileMenu()}
        </div>
        <div class="content-wrapper">
          <div class="content">
            <div id="haxcms-theme-top"></div>
            <header class="header">
              ${
                !["xl"].includes(this.responsiveSize)
                  ? html`
                      <div part="site-menu-content">
                        <site-menu-content
                          .part="${this.editMode ? `edit-mode-active` : ``}"
                          mobile
                        ></site-menu-content>
                      </div>
                    `
                  : ``
              }
              ${this.HAXCMSMobileMenuButton("right")}
              <my-learning-button
                compact
                tooltip-position="right"
                class="learning-btn"
                part="my-learning-btn"
              ></my-learning-button>
              <site-modal
                @site-modal-click="${this.siteModalClick}"
                ?disabled="${this.editMode}"
                icon="icons:search"
                title="${this.t.searchSite}"
                class="search-modal-btn"
                button-label="${this.t.search}"
                part="search-btn"
                position="right"
              >
                <site-search></site-search>
              </site-modal>
              ${this.PDFPageButton()}
              ${
                MicroFrontendRegistry.has("@system/siteToHtml")
                  ? html`${this.PrintSiteButton()}${this.PrintBranchButton()}`
                  : html`<replace-tag
                      with="site-print-button"
                      position="right"
                      class="btn js-toolbar-action"
                      import-method="view"
                      part="print-btn"
                    ></replace-tag>`
              }
              ${this.QRCodeButton("right")}
              <replace-tag
                with="site-git-corner"
                size="small"
                circle
                position="right"
                direction="right"
                import-method="view"
                part="git-corner-btn"
              ></replace-tag>
            </header>
            <site-search
              hide-input
              part="search-btn"
              search="${this.searchTerm}"
              @search-item-selected="${this.searchItemSelected}"
              ?hidden="${this.searchTerm != "" ? false : true}"
            ></site-search>
            <main>
              <site-breadcrumb part="page-breadcrumb"></site-breadcrumb>
              <site-active-title part="page-title"></site-active-title>
              <site-active-tags
                part="page-tags"
                auto-accent-color
              ></site-active-tags>
              <article
                id="contentcontainer"
                class="ddd-reading"
                ?hidden="${this.searchTerm != "" ? true : false}"
              >
                <section id="slot">
                  <slot></slot>
                </section>
              </article>
            </main>
            <footer>
              <div class="link-actions">
                <div class="inner">
                  <replace-tag
                    with="site-menu-button"
                    import-only
                  ></replace-tag>
                  <site-menu-button
                    hide-label
                    type="prev"
                    position="right"
                    class="navigation"
                    @label-changed="${this.__prevPageLabelChanged}"
                  >
                    <div slot="suffix" class="wrapper">
                      <div class="top">${this.t.previous}</div>
                      <div class="bottom">${this.prevPage}</div>
                    </div>
                  </site-menu-button>
                  <site-menu-button
                    hide-label
                    type="next"
                    position="left"
                    class="navigation"
                    @label-changed="${this.__nextPageLabelChanged}"
                  >
                    <div slot="prefix" class="wrapper">
                      <div class="top">${this.t.next}</div>
                      <div class="bottom">${this.nextPage}</div>
                    </div>
                  </site-menu-button>
                </div>
              </div>
              <div class="footer" part="footer">
                <div class="footer-left" part="footer-left">
                  ${
                    this.pageTimestamp
                      ? html`${this.t.lastUpdated}
                          <replace-tag
                            with="simple-datetime"
                            import-only
                          ></replace-tag>
                          <simple-datetime
                            unix
                            .timestamp="${this.pageTimestamp}"
                          ></simple-datetime>`
                      : ``
                  }
                </div>
                <!-- no Edit page button here: the top bar has Edit, and a
                     second one in the footer only repeated it -->
                <div class="footer-right" part="footer-right"></div>
              </div>
            </footer>
          </div>
        </div>
        ${
          ["xl"].includes(this.responsiveSize)
            ? html`
                <div class="right-col" part="site-menu-content right-col">
                  <div class="site-menu-content-wrapper">
                    <site-menu-content
                      .part="${this.editMode ? `edit-mode-active` : ``}"
                    ></site-menu-content>
                  </div>
                </div>
              `
            : ``
        }
      </div>
    `;
  }

  __prevPageLabelChanged(e) {
    this.prevPage = e.detail.value;
  }
  __nextPageLabelChanged(e) {
    this.nextPage = e.detail.value;
  }
  // properties available to the custom element for data binding
  static get properties() {
    let props = {};
    if (super.properties) {
      props = super.properties;
    }
    return {
      ...props,
      /**
       * Site palette; Monotone (5) unless the site picks another. Any
       * palette works: it accents the menu on hover, the breadcrumb and
       * previous / next, and the rail keeps its own colors.
       */
      dataPalette: { type: Number, reflect: true, attribute: "data-palette" },
      searchTerm: {
        type: String,
      },
      prevPage: {
        type: String,
      },
      nextPage: {
        type: String,
      },
      pageTimestamp: {
        type: Number,
      },
    };
  }

  /**
   * Store the tag name to make it easier to obtain directly.
   * @notice function name must be here for tooling to operate correctly
   */
  static get tag() {
    return "clean-two";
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
      searchSite: "Search site",
      search: "Search",
      previous: "Previous",
      next: "Next",
      lastUpdated: "Last updated",
    };
    this.xl = 1800;
    this.HAXCMSThemeSettings.autoScroll = true;
    this.dataPalette = 5;
    this.searchTerm = "";
    this.__disposer = this.__disposer ? this.__disposer : [];
    this.__disposer.push(
      autorun((_reaction) => {
        const _mobx_val_0 = toJS(store.activeManifestIndex);
        applyFromStore(_reaction, () => {
          this.activeManifestIndex = _mobx_val_0;
        });
      }),
    );

    this.__disposer.push(
      autorun((_reaction) => {
        // no date (the lost page, a page never saved): no "Last updated"
        // line, rather than the last page's date or an empty one
        // (haxtheweb/issues#3542 I8)
        const _mobx_val_0 =
          store.activeItem &&
          store.activeItem.metadata &&
          store.activeItem.metadata.updated
            ? toJS(store.activeItem.metadata.updated)
            : undefined;
        applyFromStore(_reaction, () => {
          this.pageTimestamp = _mobx_val_0;
        });
      }),
    );
  }
  siteModalForceClick(_e) {
    setTimeout(() => {
      const theme = globalThis.document.querySelector("clean-two");
      // edge cases where we're switching themes and this callback is not valid
      if (
        theme &&
        theme.shadowRoot &&
        theme.shadowRoot.querySelector("site-modal") &&
        theme.shadowRoot.querySelector("site-modal").shadowRoot &&
        theme.shadowRoot
          .querySelector("site-modal")
          .shadowRoot.querySelector("simple-icon-button-lite")
      ) {
        theme.shadowRoot
          .querySelector("site-modal")
          .shadowRoot.querySelector("simple-icon-button-lite")
          .click();
      }
    }, 500);
  }
  /**
   * Delay importing site-search until we click to open it directly
   */
  siteModalClick(_e) {
    // prettier-ignore
    import(
      "@haxtheweb/haxcms-elements/lib/ui-components/site/site-search.js"
    ).then((_m) => {
      if (store.getInternalRoute() !== 'displays/search') {
        globalThis.history.replaceState({}, null, "x/displays/search");
      }
      const params = new URLSearchParams(store.currentRouterLocation.search);
      const input = globalThis.SimpleModal.requestAvailability().querySelector("site-search").shadowRoot.querySelector("simple-fields-field");
      input.focus();
      // if we have a search param already, set it to the field on open
      if (params.get("search")) {
        input.value = params.get("search");
        // stall to allow value to be set
        setTimeout(() => {
          input.select();          
        }, 0);
      }
    });
  }
  /**
   * life cycle, element is removed from the DOM
   */
  disconnectedCallback() {
    // remove overflow
    globalThis.document.body.style.removeProperty("overflow");
    super.disconnectedCallback();
  }
}
globalThis.customElements.define(CleanTwo.tag, CleanTwo);
export { CleanTwo };
