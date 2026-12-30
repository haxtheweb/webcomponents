/**
 * Copyright 2025 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { LitElement, html, css } from "lit";
import { readPreference } from "@haxtheweb/utils/lib/user-preferences.js";
import { DDDSuper } from "@haxtheweb/d-d-d/d-d-d.js";
import {
  HaxUiAdminTokens,
  HaxUiAdminPrimitives,
} from "@haxtheweb/d-d-d/lib/HaxUiAdminTokens.js";
import {
  HaxUiDialogTitlebarStyles,
  presentWebDialogSurface,
  dialogClosedSound,
} from "@haxtheweb/d-d-d/lib/HaxUiDialogFrame.js";
import {
  HaxUiAdminControls,
  HaxUiAdminSimpleFields,
} from "@haxtheweb/d-d-d/lib/HaxUiAdminControls.js";
import { I18NMixin } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";
import "web-dialog/index.js";
import "@haxtheweb/simple-icon/lib/simple-icon-lite.js";
import "@haxtheweb/simple-icon/lib/simple-icons.js";
import "@haxtheweb/simple-fields/lib/simple-fields-field.js";
import "@haxtheweb/promise-progress/promise-progress.js";
import "./app-hax-simple-hat-progress.js";
import "@haxtheweb/rpg-character/rpg-character.js";
import {
  loadAvatarCode,
  AVATAR_EVENT,
} from "@haxtheweb/rpg-character/lib/rpg-character-avatar.js";
import { store } from "./AppHaxStore.js";
import { toJS } from "mobx";
import { haxcmsApiMessage } from "@haxtheweb/haxcms-elements/lib/core/utils/HAXCMSApiMessages.js";
import { trimChars } from "@haxtheweb/utils/lib/safe-html.js";
import { sanitizeURLValue } from "@haxtheweb/utils/lib/url.js";
import {
  normalizeWaypoints,
  waypointCan,
  waypointCreateKind,
  displayAddress,
  jobOf,
  jobReport,
  publishingOf,
  publishingUpdate,
  refused,
  siteTokenOf,
  WAYPOINT_POLL_MS,
  WAYPOINT_JOB_FINISHED,
} from "./app-hax-waypoints.js";
import {
  kitPluginIds,
  kitPluginRows,
  kitPluginsToSend,
} from "./app-hax-kit-plugins.js";

export class AppHaxSiteCreationModal extends I18NMixin(DDDSuper(LitElement)) {
  static get tag() {
    return "app-hax-site-creation-modal";
  }

  constructor() {
    super();
    this.t = this.t || {};
    this.t = {
      ...this.t,
      createNewSite: "Create New Site",
      creatingSite: "Creating Site",
      siteCreated: "Site Created",
      creatingSiteEllipsis: "Creating Site...",
      siteCreatedExclaim: "Site Created!",
      closeModal: "Close modal",
      siteNameRequired: "Enter a name for the site.",
      siteNameMinLength: "Site name must be at least 3 characters",
      siteNameMaxLength: "Site name must be less than 50 characters",
      siteNameInvalidCharacters: "Site name can't contain < or >",
      failedToCreateSite: "Failed to create site. Please try again.",
      siteCreationFailed: "Site creation failed. Please try again.",
      templatePreview: "{title} preview",
      whatYouGet: "What you're getting",
      builtOnTheme: "Theme",
      pagesLabel: "Starter pages",
      blocksLabel: "Blocks used",
      editorLabel: "Editor",
      designLabel: "Design",
      alsoBuiltOn: "Kits on this theme",
      onePageHome: "One blank Home page, ready for your content",
      morePages: "+{count} more",
      pagesCount: "{count} pages",
      blocksCount: "{count} blocks",
      blockCount: "1 block",
      sampleImages:
        "{count} sample images linked from the web; replace them with your own",
      sampleImage:
        "1 sample image linked from the web; replace it with your own",
      fullEditor: "Full editor: every block, page tools and outline",
      simplifiedEditor:
        "Simplified editor: page and block tools are turned off to keep it simple",
      swapsDesignSystems: "Swap design systems after creating",
      palettes: "{count} color palettes",
      previewTheme: "Preview this theme",
      layoutValue: "{layout} layout",
      inspiredByValue: "Inspired by {name}",
      designSystemValue: "{name} design system",
      sitePreviewFor: "Preview of {title}",
      siteName: "Site Name",
      enterSiteName: "Enter your site name...",
      createSite: "Create Site",
      cancel: "Cancel",
      creatingYourSite: "Creating your site...",
      percentComplete: "{percent}% complete",
      siteCreatedSuccessfully: "Site Created Successfully!",
      newSiteReady: 'Your new site "{siteName}" is ready to use.',
      stayHere: "Stay Here",
      goToSite: "Go to Site",
      stepOf: "Step {step} of {total}",
      kitQuestions: "This Kit asks",
      kitChoiceRequired: 'Answer "{label}" to create this site',
      kitPlugins: "Plugins this Kit turns on",
      kitPluginsHelp:
        "Uncheck any you don't want. You can change these later in Site Settings, Plugins.",
      sitePlugins: "Plugins this site had on",
      sitePluginsHelp:
        "The site you're importing used these. Uncheck any you don't want. Their settings don't come with the site; set them in Site Settings, Plugins.",
      pluginEverywhere: "Already on for every site.",
      pluginNeededBy: "Needed by {list}.",
      pluginMissing: "Not installed here, so it can't be turned on.",
      pluginUnavailable: "This HAXcms doesn't offer it to sites.",
      pluginUnfit: "Can't be turned on here. {list}.",
      pluginLimited: "Limited here. {list}.",
      pluginFullOnServer: "It works fully on a hosted HAXcms server.",
      pluginRequires: "Needs {list}, which can't be turned on here.",
      pluginsNotOn: "Your site is ready, but these plugins aren't on:",
      pluginRefused: "HAXcms could not turn it on.",
      openSitePlugins: "Open this site's plugins",
      whereItGoes: "Where it goes",
      setUpForYou: "Set up for you",
      alsoPublishTo: "Also publish to",
      changeLater: "Change these any time in Site settings.",
      waypointTo: "to",
      setForEverySite: "Set up for every site",
      setByThisKit: "Set by this Kit",
      accessOpen: "Anyone",
      accessOer: "Anyone, sign-in optional",
      accessCourse: "After sign-in",
      accessPrivate: "Named people",
      accessStage: "Only you",
      editAt: "Edit",
      settingUp: "Setting up…",
      backedUpTo: "Backed up to {destination}",
      backedUp: "Backed up",
      readyToLaunch: "Ready to launch",
      previewReady: "Preview ready",
      launch: "Launch",
      launchWaypoint: "Launch {name}",
      launching: "Launching…",
      launched: "Live",
      waypointFailed: "This didn't finish.",
      tryAgain: "Try again",
      tryAgainWaypoint: "Try {name} again",
    };
    this.registerLocalization({
      context: this,
      localesPath:
        new URL(
          "../../locales/app-hax-site-creation-modal.en.json",
          import.meta.url,
        ).href + "/../",
    });
    this.open = false;
    this.title = "";
    this.description = "";
    this.source = "";
    this.template = "";
    this.themeElement = "";
    this.siteName = "";
    this.currentStep = 1; // 1: naming, 2: creating, 3: success
    this.isCreating = false;
    this._suit = "";
    this._traveler = null;
    // today's remix while he is hovered on their head (remixTraveler)
    this._mix = null;
    this._mixTints = [];
    this._stopRemix = null;
    this.creationProgress = 0;
    this.errorMessage = "";
    this._choiceErrorId = "";
    this.showConfetti = false;
    this.siteUrl = "";
    this.creationCancelled = false;
    this.promises = [];
    this.max = 100;
    this.skeletonData = null;
    this.skeletonMachineName = null;
    // the Kit's questions (its skeletonsList entry's choices) and answers
    this.choices = [];
    this.choiceAnswers = {};
    // the person's saved character, so the progress hat sits on them
    this._avatarCode = "";
    this._onAvatarChanged = (e) => {
      if (e.detail && e.detail.userName === this._userName()) {
        this._avatarCode = e.detail.code || "";
        this.requestUpdate();
      }
    };
    // Used to decide if we should write `name=` into the URL
    this.__defaultSiteName = "";
    // the plugins this Kit asks for (haxtheweb/issues#3521): the installed
    // plugins once known (undefined until then, null when the list could not
    // be read), the ones the person unchecked, and what createSite answered
    this._pluginRegistry = undefined;
    this._pluginsOff = [];
    this._pluginsSkipped = [];
    // bumped on open and close, so a late answer is dropped
    this._pluginRun = 0;
    // where it goes: the Waypoints the backend allows for this Kit, the
    // optional ones the person ticked, and one job per Waypoint after create
    this.waypoints = [];
    this.waypointPicks = [];
    this.waypointJobs = {};
    // bumped on open and close, so a lookup or job that answers after the
    // dialog moved on is dropped
    this._waypointRun = 0;
    this._waypointPollMs = WAYPOINT_POLL_MS;
    this._createdSite = null;
    // the new site's token, when createSite hands one back, for saving its
    // publishing settings (haxtheweb/issues#3483)
    this._createdSiteToken = "";
    // how the last save of those settings went: "", "saved", "locked"
    // (the install holds a row the dialog can't change), "skipped" or
    // "failed". Never shown as an error: the site is made either way.
    this.waypointWiring = "";
    this._wiringSave = null;
  }

  static get properties() {
    return {
      open: { type: Boolean, reflect: true },
      title: { type: String },
      description: { type: String },
      source: { type: String },
      template: { type: String },
      themeElement: { type: String },
      siteName: { type: String },
      currentStep: { type: Number },
      isCreating: { type: Boolean },
      // the creating finale: "" wears the progress hat, "arriving" the hat
      // fades as the Future Traveler lowers onto their head, "on" he is on
      _suit: { type: String, state: true },
      _traveler: { type: Object, state: true },
      _mix: { type: Array, state: true },
      creationProgress: { type: Number },
      errorMessage: { type: String },
      showConfetti: { type: Boolean },
      siteUrl: { type: String },
      creationCancelled: { type: Boolean },
      promises: { type: Array },
      max: { type: Number },
      skeletonData: { type: Object },
      choices: { type: Array },
      choiceAnswers: { type: Object, attribute: false },
      // the Kit question an error is about, so that field (not the site
      // name) is the one marked invalid (WCAG 3.3.1)
      _choiceErrorId: { type: String, state: true },
      skeletonMachineName: { type: String },
      designItems: { type: Array },
      blockNames: { type: Object },
      kind: { type: String },
      demoLink: { type: String },
      _pluginRegistry: { type: Array, state: true },
      _pluginsOff: { type: Array, state: true },
      _pluginsSkipped: { type: Array, state: true },
      waypoints: { type: Array, attribute: false },
      waypointPicks: { type: Array, attribute: false },
      waypointJobs: { type: Object, attribute: false },
    };
  }

  static get styles() {
    return [
      super.styles,
      ...HaxUiAdminTokens,
      ...HaxUiAdminPrimitives,
      ...HaxUiDialogTitlebarStyles,
      ...HaxUiAdminControls,
      ...HaxUiAdminSimpleFields,
      css`
        /* HAX UI admin layer: the same titlebar, surface, field and action
           bar as the site admin dialog, so it follows dark mode */
        :host {
          font-family: var(--hax-ui-admin-font-family);
          font-size: var(--hax-ui-admin-font-size);
        }

        web-dialog {
          --dialog-width: 440px;
          --dialog-max-width: calc(100vw - var(--ddd-spacing-8, 32px));
          --dialog-max-height: calc(100dvh - var(--ddd-spacing-8, 32px));
          --dialog-border-radius: var(--hax-ui-radius-lg);
          z-index: var(--ddd-z-modal, 10000);
        }

        web-dialog::part(dialog) {
          display: flex;
          flex-direction: column;
        }
        .modal-content {
          flex: 1 1 auto;
          min-height: 0;
          overflow-y: auto;
          overscroll-behavior: contain;
        }
        .template-info {
          display: grid;
          grid-template-columns: minmax(0, 5fr) minmax(0, 6fr);
          gap: var(--hax-ui-gap-lg);
          align-items: start;
        }
        /* nothing to show (the Blank Kit): the details take the width */
        .template-info.no-visual {
          grid-template-columns: 1fr;
        }
        @media (max-width: 720px) {
          .template-info {
            grid-template-columns: 1fr;
          }
          /* stacked: the preview stays near the size it was drawn at
             instead of being stretched (and blurred) to the full width */
          .template-visual {
            max-width: 360px;
          }
        }
        @media (max-width: 480px) {
          dl.facts {
            grid-template-columns: 1fr;
            row-gap: var(--ddd-spacing-1, 4px);
          }
          dl.facts dd {
            margin-bottom: var(--ddd-spacing-2, 8px);
          }
        }
        .template-visual {
          display: flex;
          flex-direction: column;
          gap: var(--ddd-spacing-2, 8px);
        }
        .template-image {
          border-radius: var(--hax-ui-radius);
          overflow: hidden;
          border: 1px solid var(--hax-ui-line);
        }
        .template-image img {
          width: 100%;
          height: 100%;
          object-fit: cover;
          object-position: top left;
          display: block;
        }
        .template-details {
          min-width: 0;
          text-align: left;
        }
        .template-title {
          font-weight: var(--ddd-font-weight-bold, 700);
          color: var(--hax-ui-text);
        }
        .template-description {
          color: var(--hax-ui-text-muted);
        }
        .template-visual .template-image {
          width: 100%;
          height: auto;
          aspect-ratio: 16 / 10;
          background: var(--hax-ui-sunken);
        }
        .preview-link {
          display: inline-flex;
          align-items: center;
          gap: var(--ddd-spacing-1, 4px);
          align-self: flex-start;
          min-height: 32px;
          color: var(--hax-ui-text);
          font-size: var(--hax-ui-admin-font-size-xs);
          text-decoration: underline;
          --simple-icon-width: 16px;
          --simple-icon-height: 16px;
        }
        .preview-link:focus-visible {
          outline: var(--hax-ui-focus-width) solid var(--hax-ui-focus);
          outline-offset: 2px;
        }
        .template-info .template-title {
          font-size: var(--hax-ui-admin-font-size);
          margin: 0 0 var(--ddd-spacing-1, 4px);
        }
        .template-info .template-description {
          font-size: var(--hax-ui-admin-font-size);
          margin: 0 0 var(--ddd-spacing-3, 12px);
          line-height: 1.45;
        }
        .get-heading {
          margin: 0 0 var(--ddd-spacing-2, 8px);
          font-size: var(--hax-ui-admin-font-size-xs);
          font-weight: var(--ddd-font-weight-bold, 700);
          text-transform: uppercase;
          letter-spacing: 0.04em;
          color: var(--hax-ui-text-muted);
        }
        dl.facts {
          border: 0;
          padding: 0;
          background: transparent;
          display: grid;
          grid-template-columns: max-content 1fr;
          gap: var(--ddd-spacing-2, 8px) var(--ddd-spacing-3, 12px);
          margin: 0;
          font-size: var(--hax-ui-admin-font-size-xs);
        }
        dl.facts dt {
          display: flex;
          align-items: flex-start;
          gap: var(--ddd-spacing-1, 4px);
          color: var(--hax-ui-text-muted);
          --simple-icon-width: 16px;
          --simple-icon-height: 16px;
        }
        dl.facts dt,
        dl.facts dd,
        ol.outline li,
        .tags .tag {
          font-size: var(--hax-ui-admin-font-size-xs);
          font-family: var(--hax-ui-admin-font-family);
          line-height: 1.45;
          margin: 0;
          border: 0;
          font-weight: normal;
        }
        dl.facts dd {
          margin: 0;
          color: var(--hax-ui-text);
          line-height: 1.45;
        }
        .tags {
          display: flex;
          flex-wrap: wrap;
          gap: var(--ddd-spacing-1, 4px);
          list-style: none;
          margin: 0;
          padding: 0;
        }
        .tags .tag {
          flex: none;
          padding: 1px var(--ddd-spacing-2, 8px);
          border: 1px solid var(--hax-ui-line-strong);
          border-radius: var(--hax-ui-radius-pill);
        }
        ol.outline {
          display: block;
          list-style: none;
          margin: 0;
          padding: 0;
        }
        ol.outline li {
          padding: 0 0 0 calc(var(--indent, 0) * 14px);
          line-height: 1.5;
        }
        ol.outline li.more {
          color: var(--hax-ui-text-muted);
        }
        .note {
          display: block;
          color: var(--hax-ui-text-muted);
        }
        /* starter pages and blocks start collapsed so the site name
           field stays in view; the count is the summary */
        details.fact-disclosure summary {
          display: inline-flex;
          align-items: center;
          gap: var(--ddd-spacing-1, 4px);
          min-height: 24px;
          cursor: pointer;
          list-style: none;
          /* a line of text with a chevron, not the DDD accordion heading */
          padding: 0;
          background: none;
          filter: none;
          font-size: inherit;
          font-weight: inherit;
          color: var(--hax-ui-text);
          border-radius: var(--hax-ui-radius);
          --simple-icon-width: 16px;
          --simple-icon-height: 16px;
        }
        details.fact-disclosure summary::after {
          content: none;
        }
        details.fact-disclosure summary::-webkit-details-marker {
          display: none;
        }
        details.fact-disclosure summary:hover {
          text-decoration: underline;
        }
        details.fact-disclosure summary:focus-visible {
          outline: var(--hax-ui-focus-width) solid var(--hax-ui-focus);
          outline-offset: 2px;
        }
        details.fact-disclosure summary simple-icon-lite {
          transition: transform 0.15s ease-in-out;
        }
        details.fact-disclosure[open] summary simple-icon-lite {
          transform: rotate(90deg);
        }
        details.fact-disclosure[open] summary {
          margin-bottom: var(--ddd-spacing-1, 4px);
        }
        @media (prefers-reduced-motion: reduce) {
          details.fact-disclosure summary simple-icon-lite {
            transition: none;
          }
        }

        web-dialog::part(backdrop) {
          background: rgba(0, 0, 0, 0.6);
        }

        web-dialog::part(dialog) {
          background: var(--hax-ui-surface);
          color: var(--hax-ui-text);
          border-radius: var(--hax-ui-radius-lg);
          box-shadow: var(--hax-ui-shadow-popover);
          padding: 0;
          overflow: hidden;
        }

        .modal-content {
          display: flex;
          flex-direction: column;
          align-items: stretch;
          gap: var(--hax-ui-gap-lg);
          position: relative;
          padding: var(--ddd-spacing-4, 16px) var(--ddd-spacing-5, 20px)
            var(--ddd-spacing-5, 20px);
        }

        .step-indicator {
          display: flex;
          align-items: center;
          gap: var(--hax-ui-gap-md);
        }

        .step-label {
          flex: 1;
          font-size: var(--hax-ui-admin-font-size-xs);
          color: var(--hax-ui-text-muted);
        }

        .step-dot {
          width: var(--ddd-spacing-6, 24px);
          height: var(--ddd-spacing-1, 4px);
          border-radius: var(--hax-ui-radius-pill);
          background: var(--hax-ui-line);
          transition: background-color var(--hax-ui-duration)
            var(--hax-ui-easing);
        }

        .step-dot.active {
          background: var(--hax-ui-accent-strong);
        }

        .step-dot.completed {
          background: var(--hax-ui-success);
        }

        .form-group {
          display: flex;
          flex-direction: column;
          gap: var(--hax-ui-gap);
          position: relative;
        }

        .form-label {
          font-size: var(--hax-ui-admin-font-size);
          font-weight: var(--ddd-font-weight-medium, 500);
          color: var(--hax-ui-text);
          text-align: left;
        }

        .form-field {
          position: relative;
          display: flex;
          align-items: center;
        }

        .form-input {
          width: 100%;
        }

        .kit-choices {
          display: flex;
          flex-direction: column;
          gap: var(--hax-ui-gap-md);
          margin: 0;
          padding: var(--hax-ui-gap-md);
          border: 1px solid var(--hax-ui-line);
          border-radius: var(--hax-ui-radius);
          text-align: left;
        }

        .kit-choices legend {
          padding: 0 var(--hax-ui-gap);
          font-size: var(--hax-ui-admin-font-size);
          font-weight: var(--ddd-font-weight-medium, 500);
          color: var(--hax-ui-text);
        }

        .kit-choices fieldset {
          margin: 0;
          padding: 0;
          border: 0;
          display: flex;
          flex-direction: column;
          gap: var(--hax-ui-gap);
        }

        /* checkboxes read at the same size as the other admin fields; a
           pages question's options sit indented under their question */
        .kit-choices simple-fields-field.kit-check {
          --simple-fields-font-size: var(--hax-ui-admin-font-size);
          --simple-fields-color: var(--hax-ui-text);
        }

        .kit-choices simple-fields-field.kit-page {
          padding-inline-start: var(--hax-ui-gap-md);
        }

        .kit-choice-help {
          margin: 0;
          font-size: var(--hax-ui-admin-font-size-xs);
          color: var(--hax-ui-text-muted);
        }

        .error-message {
          color: var(--hax-ui-danger);
          font-size: var(--hax-ui-admin-font-size-xs);
          text-align: left;
        }

        .progress-container {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: var(--hax-ui-gap-md);
        }

        .progress-text,
        .progress-percentage {
          margin: 0;
          text-align: center;
        }

        .progress-text {
          font-size: var(--hax-ui-admin-font-size);
          font-weight: var(--ddd-font-weight-medium, 500);
        }

        .progress-percentage {
          font-size: var(--hax-ui-admin-font-size-xs);
          color: var(--hax-ui-text-muted);
        }

        /* the person's saved character wears the progress hat; flex: none
           keeps its height when the success step scrolls (its parts are
           positioned, so it would otherwise shrink to nothing and the hat
           would cover the words under it) */
        .hat-avatar {
          position: relative;
          flex: none;
          width: 160px;
          height: 222px;
          margin: 0 auto;
        }

        .hat-avatar rpg-character {
          position: absolute;
          left: 50%;
          bottom: 0;
          transform: translateX(-50%);
        }

        /* the brim sits on the character's own hair line: the art's crown
           is centred at x 208 of 405 (77px at 150px wide) and the sprite
           is 1.5px left of its box's centre, so the hat is placed from
           the left rather than centred; 16px down puts the brim's bottom
           edge on the bottom of the hair line */
        .hat-avatar app-hax-simple-hat-progress {
          position: absolute;
          left: calc(50% - 78.5px);
          top: 16px;
          width: 150px;
          z-index: 1;
        }

        /* the finale (_suitUp): the hat fades off, the Future Traveler
           lowers onto the same head, then his goggles light up */
        .hat-avatar .traveler {
          position: absolute;
          left: calc(50% - var(--hax-traveler-size) / 2 - 1.5px);
          top: var(--hax-traveler-top);
          width: var(--hax-traveler-size);
          z-index: 2;
          pointer-events: none;
        }
        .hat-avatar {
          --hax-traveler-size: 128px;
          --hax-traveler-top: 40px;
        }
        .hat-avatar .traveler svg {
          display: block;
          width: 100%;
          height: auto;
          overflow: visible;
        }
        .hat-avatar[data-suit="arriving"] app-hax-simple-hat-progress {
          animation: hax-hat-away var(--ddd-duration-slow, 0.6s)
            var(--ddd-timing-exit, ease-in) forwards;
        }
        .hat-avatar[data-suit="arriving"] .traveler {
          animation: hax-traveler-lower 1.3s cubic-bezier(0.2, 0.8, 0.3, 1) 0.5s
            both;
        }
        /* the handheld era is drawn on its screen; on a head he goes
           without it */
        .hat-avatar .traveler svg[data-era="handheld"] g > rect[width="24"] {
          display: none;
        }
        .hat-avatar[data-suit="arriving"] .traveler .ft-eyes {
          animation: hax-traveler-see 0.5s ease-out 1.7s both;
        }
        /* lit on their head he is an easter egg: hover plays his era's
           motion, click replays the sound he arrived with */
        .hat-avatar[data-suit="on"] .traveler {
          pointer-events: auto;
          cursor: pointer;
        }
        .hat-avatar[data-suit="on"] .traveler .ft-eyes {
          filter: brightness(1.45)
            drop-shadow(0 0 1px var(--ddd-theme-default-white, #ffffff));
        }
        @keyframes hax-hat-away {
          to {
            opacity: 0;
            transform: translateY(-14px) scale(1.06);
            filter: blur(4px);
          }
        }
        @keyframes hax-traveler-lower {
          from {
            opacity: 0;
            transform: translateY(-64px);
          }
          20% {
            opacity: 1;
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
        @keyframes hax-traveler-see {
          from {
            filter: brightness(0.6);
          }
          to {
            filter: brightness(1.45)
              drop-shadow(0 0 1px var(--ddd-theme-default-white, #ffffff));
          }
        }
        @media (prefers-reduced-motion: reduce) {
          .hat-avatar[data-suit="arriving"] app-hax-simple-hat-progress {
            animation: none;
            opacity: 0;
          }
          .hat-avatar[data-suit="arriving"] .traveler,
          .hat-avatar[data-suit="arriving"] .traveler .ft-eyes {
            animation: none;
          }
          .hat-avatar[data-suit="arriving"] .traveler .ft-eyes {
            filter: brightness(1.45)
              drop-shadow(0 0 1px var(--ddd-theme-default-white, #ffffff));
          }
        }

        promise-progress {
          display: none;
        }

        .success-content {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: var(--hax-ui-gap);
          text-align: center;
        }

        .success-title {
          display: flex;
          align-items: center;
          gap: var(--hax-ui-gap-md);
          font-size: var(--ddd-font-size-4xs, 16px);
          font-weight: var(--ddd-font-weight-bold, 700);
          color: var(--hax-ui-text);
          margin: var(--hax-ui-gap-md) 0 0 0;
        }

        .success-title simple-icon-lite {
          color: var(--hax-ui-success);
          --simple-icon-width: 20px;
          --simple-icon-height: 20px;
        }

        .success-subtitle {
          font-size: var(--hax-ui-admin-font-size);
          color: var(--hax-ui-text-muted);
          margin: 0;
          line-height: var(--ddd-lh-140, 1.4);
        }

        /* the action bar: staged actions at the bottom right, primary last */
        .button-group {
          display: flex;
          gap: var(--hax-ui-gap-md);
          justify-content: flex-end;
          align-items: center;
          min-height: var(--hax-ui-action-bar-height);
          padding: 0 var(--ddd-spacing-5, 20px);
          border-top: 1px solid var(--hax-ui-line);
          box-sizing: border-box;
        }

        .button {
          height: var(--hax-ui-row-height);
          padding: 0 var(--hax-ui-gap-lg);
          border-radius: var(--hax-ui-radius);
          font-size: var(--hax-ui-admin-font-size);
          font-weight: var(--ddd-font-weight-medium, 500);
          font-family: inherit;
          cursor: pointer;
          transition:
            background-color var(--hax-ui-duration) var(--hax-ui-easing),
            border-color var(--hax-ui-duration) var(--hax-ui-easing);
          border: 1px solid transparent;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: var(--hax-ui-gap);
          --simple-icon-width: var(--hax-ui-icon);
          --simple-icon-height: var(--hax-ui-icon);
        }

        .button:focus-visible {
          outline: var(--hax-ui-focus-width) solid var(--hax-ui-focus);
          outline-offset: 2px;
        }

        .button:disabled {
          opacity: var(--ddd-state-disabled-opacity, 0.5);
          cursor: not-allowed;
        }

        .button-primary {
          background: var(--hax-ui-primary);
          color: var(--hax-ui-on-primary);
          font-weight: var(--ddd-font-weight-bold, 700);
        }

        .button-primary:hover:not(:disabled) {
          background: var(--hax-ui-primary-hover);
        }

        .button-secondary {
          background: transparent;
          color: var(--hax-ui-text);
          border-color: var(--hax-ui-line-strong);
        }

        .button-secondary:hover:not(:disabled) {
          background: var(--hax-ui-hover);
          border-color: var(--hax-ui-text-muted);
        }

        .confetti {
          position: absolute;
          top: 0;
          left: 0;
          width: 100%;
          height: 100%;
          pointer-events: none;
          overflow: hidden;
        }

        .confetti-piece {
          position: absolute;
          width: 10px;
          height: 10px;
          background: var(--ddd-theme-default-futureLime, #99cc33);
          animation: confetti-fall 3s var(--ddd-timing-linear, linear) infinite;
        }

        .confetti-piece:nth-child(2n) {
          background: var(--ddd-theme-default-keystoneYellow, #ffd100);
          animation-delay: -0.6s;
        }

        .confetti-piece:nth-child(3n) {
          background: var(--ddd-theme-default-original87Pink, #e4007c);
          animation-delay: -1s;
        }

        .confetti-piece:nth-child(4n) {
          background: var(--ddd-theme-default-nittanyNavy, #001e44);
          animation-delay: -1.5s;
        }

        @keyframes confetti-fall {
          0% {
            transform: translateY(-100vh) rotate(0deg);
            opacity: 1;
          }
          100% {
            transform: translateY(100vh) rotate(360deg);
            opacity: 0;
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .confetti-piece {
            animation: none;
            display: none;
          }
        }

        /* where it goes (haxtheweb/issues#3422): the Waypoints set up for
           this site as quiet locked chips, and the ones the person can add
           as checkbox chips, each with where it goes and who can see it */
        fieldset.wp-goes {
          margin: 0;
          padding: 0;
          border: 0;
          min-inline-size: 0;
          display: flex;
          flex-direction: column;
          gap: var(--hax-ui-gap-md);
          text-align: start;
        }
        fieldset.wp-goes legend {
          padding: 0;
          margin-bottom: var(--hax-ui-gap-md);
        }
        .wp-row {
          display: grid;
          grid-template-columns: 8.5em minmax(0, 1fr);
          align-items: start;
          gap: var(--hax-ui-gap) var(--hax-ui-gap-md);
        }
        .wp-row-label {
          padding-top: var(--hax-ui-gap-md);
          font-size: var(--hax-ui-admin-font-size-xs);
          color: var(--hax-ui-text-muted);
        }
        .wp-items {
          display: flex;
          flex-wrap: wrap;
          gap: var(--hax-ui-gap);
          min-width: 0;
        }
        .wp-chip {
          flex: none;
          max-width: 100%;
          box-sizing: border-box;
          display: inline-flex;
          flex-wrap: wrap;
          align-items: center;
          gap: var(--hax-ui-gap) var(--hax-ui-gap-md);
          min-height: var(--hax-ui-row-height);
          padding: 0 var(--hax-ui-gap-md);
          border-radius: var(--hax-ui-radius);
          font-size: var(--hax-ui-admin-font-size);
          color: var(--hax-ui-text);
          --simple-icon-width: var(--hax-ui-icon);
          --simple-icon-height: var(--hax-ui-icon);
        }
        /* set up for you: no control, so no edge to look like one */
        .wp-locked {
          background-color: var(--hax-ui-sunken);
        }
        .wp-locked .wp-lock {
          color: var(--hax-ui-text-muted);
          --simple-icon-width: 14px;
          --simple-icon-height: 14px;
        }
        .wp-where {
          display: inline-flex;
          align-items: center;
          gap: 2px;
          min-width: 0;
          color: var(--hax-ui-text-muted);
          font-size: var(--hax-ui-admin-font-size-xs);
          overflow-wrap: anywhere;
          --simple-icon-width: 12px;
          --simple-icon-height: 12px;
        }
        .wp-where simple-icon-lite {
          flex: none;
        }
        /* also publish to: the box first, then the name; ticked adds a
           second line to the edge as well as the tick */
        .wp-pick {
          padding: 0 var(--hax-ui-gap-md) 0 var(--hax-ui-gap);
          border: 1px solid var(--hax-ui-line-strong);
        }
        .wp-pick.on {
          border-color: var(--hax-ui-accent-strong);
          box-shadow: inset 0 0 0 1px var(--hax-ui-accent-strong);
        }
        .wp-pick:focus-within {
          outline: var(--hax-ui-focus-width) solid var(--hax-ui-focus);
          outline-offset: 2px;
        }
        .wp-pick simple-fields-field {
          margin: 0;
          --simple-fields-margin: 0;
          --simple-fields-margin-small: 0;
          --simple-fields-font-family: var(--hax-ui-admin-font-family);
          --simple-fields-font-size: var(--hax-ui-admin-font-size);
          --simple-fields-color: var(--hax-ui-text);
          --simple-fields-accent-color: var(--hax-ui-accent-strong);
        }
        .wp-pick simple-fields-field::part(field-main) {
          flex-direction: row-reverse;
          justify-content: flex-end;
          align-items: center;
          gap: var(--hax-ui-gap);
        }
        .wp-pick simple-fields-field::part(option-inner) {
          align-items: center;
        }
        .wp-pick simple-fields-field::part(label) {
          margin: 0;
          max-width: none;
        }
        .wp-hint {
          margin: 0;
          font-size: var(--hax-ui-admin-font-size-xs);
          color: var(--hax-ui-text-muted);
        }
        /* a phone: the row labels sit above their chips, and an optional
           chip's destination wraps under its checkbox */
        @media (max-width: 520px) {
          .wp-row {
            grid-template-columns: minmax(0, 1fr);
          }
          .wp-row-label {
            padding-top: 0;
          }
          .wp-pick {
            padding-bottom: var(--hax-ui-gap);
          }
          .wp-pick .wp-where {
            flex-basis: 100%;
            padding-inline-start: var(--hax-ui-gap);
          }
        }

        /* the plugins a Kit turns on: one to a line, with what each does or
           why it can't be changed under its name */
        .kit-plugins .wp-items {
          flex-direction: column;
        }
        .kit-plugins .wp-pick {
          padding-block: var(--hax-ui-gap);
        }
        .kit-plugins .kit-fixed {
          border-color: transparent;
          background-color: var(--hax-ui-sunken);
        }
        .kit-plugins .kit-fixed simple-fields-field {
          background-color: transparent;
          --simple-fields-background-color: transparent;
          --simple-fields-color: var(--hax-ui-text-muted);
          --simple-fields-disabled-color: var(--hax-ui-text-muted);
          --simple-fields-disabled-opacity: 1;
        }
        .kit-plugin-about {
          flex-basis: 100%;
          padding-inline-start: var(--hax-ui-gap);
          font-size: var(--hax-ui-admin-font-size-xs);
          color: var(--hax-ui-text-muted);
        }
        .kit-plugin-about strong {
          font-weight: var(--ddd-font-weight-medium, 500);
          color: var(--hax-ui-text);
        }
        /* the ones that weren't turned on, once the site is made */
        .kit-plugin-results {
          align-self: stretch;
          margin-top: var(--hax-ui-gap-lg);
          font-size: var(--hax-ui-admin-font-size);
          color: var(--hax-ui-text);
          text-align: start;
        }
        .kit-plugin-results p {
          margin: 0;
        }
        .kit-plugin-results dl.wp-results {
          margin: var(--hax-ui-gap) 0;
        }
        .kit-plugin-results a {
          display: inline-block;
          padding: 3px 0;
          color: var(--hax-ui-text);
          text-decoration: underline;
        }
        .kit-plugin-results a:focus-visible {
          outline: var(--hax-ui-focus-width) solid var(--hax-ui-focus);
          outline-offset: 2px;
        }

        /* the success step's addresses: edit here, then one line per
           Waypoint following its job */
        dl.wp-results {
          align-self: stretch;
          display: grid;
          grid-template-columns: max-content minmax(0, 1fr);
          gap: var(--hax-ui-gap-md) var(--hax-ui-gap-lg);
          margin: var(--hax-ui-gap-lg) 0 0;
          padding: var(--hax-ui-gap-md) var(--hax-ui-gap-lg);
          border: 0;
          border-radius: var(--hax-ui-radius);
          background-color: var(--hax-ui-sunken);
          text-align: start;
        }
        dl.wp-results dt,
        dl.wp-results dd {
          margin: 0;
          padding: 0;
          border: 0;
          font-family: var(--hax-ui-admin-font-family);
          font-size: var(--hax-ui-admin-font-size-xs);
          line-height: 1.4;
          color: var(--hax-ui-text);
          --simple-icon-width: var(--hax-ui-icon);
          --simple-icon-height: var(--hax-ui-icon);
        }
        dl.wp-results dt {
          display: inline-flex;
          align-items: center;
          gap: var(--hax-ui-gap-md);
          min-height: var(--ddd-spacing-6, 24px);
          font-weight: var(--ddd-font-weight-medium, 500);
        }
        dl.wp-results dd {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: var(--hax-ui-gap) var(--hax-ui-gap-md);
          min-width: 0;
          min-height: var(--ddd-spacing-6, 24px);
          overflow-wrap: anywhere;
        }
        dl.wp-results simple-icon-lite {
          flex: none;
        }
        /* the words take the room left beside the icon, so a long
           address or error wraps beside it, not under it */
        dl.wp-results .wp-msg,
        dl.wp-results dd .wp-link {
          flex: 1 1 0;
          min-width: 0;
        }
        dl.wp-results .wp-link {
          display: inline-block;
          min-width: 0;
          max-width: 100%;
          min-height: var(--ddd-spacing-6, 24px);
          padding: 3px 0;
          box-sizing: border-box;
          word-break: break-all;
          color: var(--hax-ui-text);
          text-decoration: underline;
        }
        dl.wp-results .wp-link:focus-visible {
          outline: var(--hax-ui-focus-width) solid var(--hax-ui-focus);
          outline-offset: 2px;
        }
        dl.wp-results .wp-action {
          margin-inline-start: auto;
        }
        dl.wp-results .wp-ok {
          color: var(--hax-ui-success);
        }
        dl.wp-results .wp-bad {
          color: var(--hax-ui-danger);
        }
        .wp-spin {
          animation: wp-spin 1.1s var(--ddd-timing-linear, linear) infinite;
        }
        @keyframes wp-spin {
          to {
            transform: rotate(360deg);
          }
        }
        @media (prefers-reduced-motion: reduce) {
          .wp-spin {
            animation: none;
          }
        }

        @media (max-width: 600px) {
          .modal-content {
            padding: var(--ddd-spacing-4, 16px);
          }

          .button-group {
            padding: 0 var(--ddd-spacing-4, 16px);
          }

          .button {
            min-height: var(--hax-ui-row-height-roomy);
          }
        }
      `,
    ];
  }

  connectedCallback() {
    super.connectedCallback();
    globalThis.addEventListener(AVATAR_EVENT, this._onAvatarChanged);
  }

  disconnectedCallback() {
    clearTimeout(this._suitTimer);
    // drop any Waypoint lookup or job still answering
    this._waypointRun++;
    this._travelerRest();
    globalThis.removeEventListener(AVATAR_EVENT, this._onAvatarChanged);
    super.disconnectedCallback();
  }

  _userName() {
    const user = store && store.user ? toJS(store.user) : null;
    return user && user.name ? user.name : "";
  }

  updated(changedProperties) {
    if (changedProperties.has("open") && this.open) {
      this._avatarCode = loadAvatarCode(this._userName());
      this._loadBlockNames();
    }
    if (super.updated) {
      super.updated(changedProperties);
    }
    if (changedProperties.has("open") || changedProperties.has("currentStep")) {
      this._syncDialogA11yLabel();
    }
  }

  _getDialogLabel() {
    if (this.currentStep === 1) {
      return this.t.createNewSite;
    }
    if (this.currentStep === 2) {
      return this.t.creatingSite;
    }
    return this.t.siteCreated;
  }

  _syncDialogA11yLabel() {
    const modal =
      this.shadowRoot && this.shadowRoot.querySelector("web-dialog");
    if (!modal) {
      return;
    }
    const label = this._getDialogLabel();
    modal.setAttribute("aria-label", label);
    // the named web-dialog is the dialog; its inner surface is not a second one
    presentWebDialogSurface(modal);
  }

  _getNameParamFromUrl() {
    try {
      const url = new URL(globalThis.location.href);
      return url.searchParams.get("name") || "";
    } catch {
      return "";
    }
  }

  /**
   * The site's name as the person writes it, in any language and with its
   * accents and punctuation: only markup brackets, control characters and
   * extra spaces go. The web address is made from it apart
   * (_machineNameFrom).
   */
  _cleanSiteName(raw) {
    if (!raw || typeof raw !== "string") {
      return "";
    }
    const name = raw
      .replace(/[<>\p{Cc}]+/gu, " ")
      .replace(/\s+/g, " ")
      .trim();
    // by character, so an emoji or a rare letter is never cut in half
    return Array.from(name).slice(0, 50).join("").trim();
  }

  /**
   * The folder and web address for a site name: "Café Noël" gives
   * "cafe-noel". A name with no Latin letters or digits gives "site"; the
   * backend numbers it when that is taken.
   */
  _machineNameFrom(name) {
    const latin = {
      ß: "ss",
      æ: "ae",
      œ: "oe",
      ø: "o",
      ł: "l",
      đ: "d",
      ð: "d",
      þ: "th",
      ı: "i",
    };
    const slug = String(name || "")
      .toLowerCase()
      .normalize("NFD")
      .replace(/\p{M}+/gu, "")
      .replace(/[ßæœøłđðþı]/g, (letter) => latin[letter])
      .replace(/['’]/g, "")
      .replace(/[^a-z0-9_-]+/g, "-")
      .replace(/[-_]{2,}/g, "-");
    return trimChars(slug, "-_") || "site";
  }

  /**
   * The new site's title: what the person typed. A HAXcms site import keeps
   * its own title while the name it filled in is left as it was.
   */
  _newSiteTitle() {
    const build = this._importBuild();
    if (build?.title && this.siteName === this.__defaultSiteName) {
      return build.title;
    }
    return this.siteName.trim();
  }

  _updateUrlQueryParam(param, value) {
    if (!param || typeof param !== "string") {
      return;
    }
    try {
      const url = new URL(globalThis.location.href);
      if (value === null || typeof value === "undefined" || value === "") {
        url.searchParams.delete(param);
      } else {
        url.searchParams.set(param, value);
      }
      globalThis.history.replaceState(
        globalThis.history.state,
        "",
        `${url.pathname}${url.search}${url.hash}`,
      );
    } catch {
      // do nothing
    }
  }

  _clearUseCaseUrlParams() {
    // The `use-case` deep-link param (and its historical spelling variants)
    // and the `name` typed into the dialog describe the dialog that is open.
    // Once it closes (cancelled, or created and the person stayed on the
    // dashboard) they go, so a reload lands where the person actually is.
    this._updateUrlQueryParam("use-case", "");
    this._updateUrlQueryParam("use_case", "");
    this._updateUrlQueryParam("useCase", "");
    this._updateUrlQueryParam("name", "");
  }

  _syncUrlNameParam() {
    const current = this._cleanSiteName(this.siteName);
    const defaultName = this._cleanSiteName(this.__defaultSiteName);

    // Keep the on-screen value sanitized as well.
    if (current !== this.siteName) {
      this.siteName = current;
    }

    // `name=` describes the open dialog. The site name field reports the
    // value it renders with while the dialog is still closed, and that must
    // not clear a deep link's ?name= before openModal reads it.
    if (!this.open) {
      return;
    }

    // Only write `name=` when the user has changed it away from the default.
    if (!current || current === defaultName) {
      this._updateUrlQueryParam("name", "");
    } else {
      this._updateUrlQueryParam("name", current);
    }
  }

  _handleSiteNameInput(e) {
    const value =
      e && e.detail && typeof e.detail.value === "string"
        ? e.detail.value
        : e && e.target && typeof e.target.value === "string"
          ? e.target.value
          : "";
    this.siteName = this._cleanSiteName(value);
    // the field reports its empty starting value as it renders: "Site name
    // is required" waits until something was typed (and then cleared), or
    // Create is pressed
    if (this.siteName !== "") {
      this.__nameTyped = true;
    }
    if (this.siteName === "" && !this.__nameTyped) {
      this.errorMessage = "";
    } else {
      this.validateSiteName();
    }
    this._syncUrlNameParam();
  }

  openModal() {
    // the site name takes focus once the dialog has opened, unless the
    // person has already clicked or typed in it by then
    this.__personActed = false;
    // remember what opened the dialog so closing can put focus back there
    let active = globalThis.document.activeElement;
    while (active && active.shadowRoot && active.shadowRoot.activeElement) {
      active = active.shadowRoot.activeElement;
    }
    this.__returnFocus =
      active && active !== globalThis.document.body ? active : null;
    this.open = true;
    this.currentStep = 1;

    // Preserve any prepopulated siteName from the caller (typically the use-case title)
    this.siteName = this.siteName || "";
    this.__defaultSiteName = this.siteName;

    // If URL has ?name=..., use it (sanitized) to prepopulate the field
    const urlName = this._getNameParamFromUrl();
    if (urlName) {
      const sanitized = this._cleanSiteName(urlName);
      if (sanitized) {
        this.siteName = sanitized;
      }
    }

    // Keep URL in sync with the current name state (do not write `name=` for defaults)
    this._syncUrlNameParam();

    this.errorMessage = "";
    this._resetChoiceAnswers();
    this.showConfetti = false;
    this.isCreating = false;
    this.creationProgress = 0;
    this.creationCancelled = false;
    this.siteUrl = "";
    clearTimeout(this._suitTimer);
    this._travelerRest();
    this._suit = "";
    this._traveler = null;
    // kept so tests can wait for the answer instead of sleeping
    this._waypointsLoaded = this._loadWaypoints();
    this._pluginsLoaded = this._loadKitPlugins();

    // Prevent body scrolling while modal is open
    document.body.style.overflow = "hidden";

    // Wait for the component to update before setting modal state
    this.updateComplete.then(() => {
      const modal =
        this.shadowRoot && this.shadowRoot.querySelector("web-dialog");
      if (modal) {
        modal.open = true;
        this._syncDialogA11yLabel();
      }

      // Focus the site name once the dialog has opened (see
      // _onDialogOpened); this is the fallback if that event never comes
      setTimeout(() => this._focusSiteName(), 100);
    });
  }

  _onPersonActed(e) {
    // only what a person does: a click or a key, not focus moved by code
    if (e && e.isTrusted) {
      this.__personActed = true;
    }
  }

  /**
   * web-dialog focuses its first focusable element (the close button) in an
   * animation frame after it opens, which flashed the focus ring on Close;
   * move focus to the site name right after that instead.
   */
  _onDialogOpened() {
    requestAnimationFrame(() =>
      requestAnimationFrame(() => this._focusSiteName()),
    );
  }

  _focusSiteName() {
    // a person who already clicked or typed in the dialog keeps their place:
    // the late focus used to pull the keyboard out of a Kit question and
    // send the rest of the answer into the site name (haxtheweb/issues#3508)
    if (this.currentStep !== 1 || this.__personActed) {
      return;
    }
    const field =
      this.shadowRoot && this.shadowRoot.querySelector(".form-input");
    // simple-fields-field keeps its own input as .field once rendered
    const input = field && field.field ? field.field : null;
    if (field && this.shadowRoot.activeElement !== field) {
      (input || field).focus();
      // Select the full value so it's easy to overwrite via keyboard
      if (input && typeof input.select === "function") {
        input.select();
      }
    }
  }

  closeModal() {
    // If creation is in progress, cancel it
    if (this.isCreating) {
      this.creationCancelled = true;
    }

    // Consider it cancelled if we're in step 1 OR if we're in step 3 (success) and user chooses to stay
    const wasCancelled = this.currentStep === 1 || this.currentStep === 3;

    // Removed sound effects for modal close/cancel as requested

    // Restore body scrolling
    document.body.style.overflow = "";
    document.documentElement.style.overflow = "";

    this.open = false;
    const modal =
      this.shadowRoot && this.shadowRoot.querySelector("web-dialog");
    if (modal) {
      modal.open = false;
    }

    this.currentStep = 1;
    this.siteName = "";
    this.__defaultSiteName = "";
    this.__nameTyped = false;
    this.errorMessage = "";
    this.showConfetti = false;
    this.isCreating = false;
    this.creationProgress = 0;
    this.creationCancelled = false;
    this.siteUrl = "";
    this.themeElement = "";
    this.skeletonData = null;
    this.skeletonMachineName = null;
    this._resetWaypoints();
    this._resetKitPlugins();
    this._clearUseCaseUrlParams();

    const returnFocus = this._takeReturnFocus();
    this.dispatchEvent(
      new CustomEvent("modal-closed", {
        bubbles: true,
        composed: true,
        detail: { cancelled: wasCancelled, returnFocus: returnFocus },
      }),
    );
  }

  handleModalClosed(_e) {
    // web-dialog sends close event, we need to sync our state
    if (this.isCreating) {
      this.creationCancelled = true;
    }

    // Consider it cancelled if we're in step 1 OR if we're in step 3 (success) and user closes/stays
    const wasCancelled = this.currentStep === 1 || this.currentStep === 3;

    // Removed sound effects for modal close/cancel as requested

    // Restore body scrolling
    document.body.style.overflow = "";
    document.documentElement.style.overflow = "";

    this.open = false;
    this.currentStep = 1;
    this.siteName = "";
    this.__defaultSiteName = "";
    this.__nameTyped = false;
    this.errorMessage = "";
    this.showConfetti = false;
    this.isCreating = false;
    this.creationProgress = 0;
    this.creationCancelled = false;
    this.siteUrl = "";
    this.themeElement = "";
    this.skeletonData = null;
    this._resetWaypoints();
    this._resetKitPlugins();
    this._clearUseCaseUrlParams();

    const returnFocus = this._takeReturnFocus();
    this.dispatchEvent(
      new CustomEvent("modal-closed", {
        bubbles: true,
        composed: true,
        detail: { cancelled: wasCancelled, returnFocus: returnFocus },
      }),
    );
  }

  /**
   * Accessibility (WCAG 2.4.3): after the dialog closes, focus goes back to
   * the control that opened it. Runs once per close; returns that control
   * (or null) so the listener can pick another target if it is gone.
   * @returns {HTMLElement|null}
   */
  _takeReturnFocus() {
    const back = this.__returnFocus;
    this.__returnFocus = null;
    if (back && back.isConnected) {
      // after web-dialog has put back what it saved on open
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          if (back.isConnected) {
            back.focus({ preventScroll: true });
          }
        }),
      );
    }
    return back;
  }

  handleKeyDown(e) {
    if (e.key === "Enter" && this.currentStep === 1) {
      this.createSite();
    }
  }

  validateSiteName() {
    this._choiceErrorId = "";
    const name = this.siteName.trim();
    if (!name) {
      this.errorMessage = this.t.siteNameRequired;
      return false;
    }
    // two characters can be a whole name in scripts such as Japanese
    if (name.length < 3 && !/[^\p{ASCII}]/u.test(name)) {
      this.errorMessage = this.t.siteNameMinLength;
      return false;
    }
    if (Array.from(name).length > 50) {
      this.errorMessage = this.t.siteNameMaxLength;
      return false;
    }
    if (/[<>\p{Cc}]/u.test(name)) {
      this.errorMessage = this.t.siteNameInvalidCharacters;
      return false;
    }
    this.errorMessage = "";
    return true;
  }

  /**
   * The siteFiles, config, lineage and title a HAXcms site import carries,
   * or null when the build carries none of them
   * @returns {Object|null}
   */
  _importBuild() {
    const build = this.skeletonData && this.skeletonData.build;
    const site = this.skeletonData && this.skeletonData.site;
    if (!build || build.structure !== "import") {
      return null;
    }
    const out = {};
    ["siteFiles", "config", "lineage"].forEach((key) => {
      if (build[key]) {
        out[key] = build[key];
      }
    });
    if (site && typeof site.title === "string" && site.title !== "") {
      out.title = site.title;
    }
    return Object.keys(out).length > 0 ? out : null;
  }

  _extractSkeletonMachineName() {
    if (!this.skeletonData || typeof this.skeletonData !== "object") {
      return null;
    }
    let machineName = null;
    if (
      this.skeletonData.meta &&
      typeof this.skeletonData.meta === "object" &&
      this.skeletonData.meta.machineName &&
      typeof this.skeletonData.meta.machineName === "string"
    ) {
      machineName = this.skeletonData.meta.machineName;
    } else if (
      this.skeletonData.meta &&
      typeof this.skeletonData.meta === "object" &&
      this.skeletonData.meta.name &&
      typeof this.skeletonData.meta.name === "string"
    ) {
      machineName = this.skeletonData.meta.name;
    } else if (
      this.skeletonData.metadata &&
      typeof this.skeletonData.metadata === "object" &&
      this.skeletonData.metadata.skeleton &&
      typeof this.skeletonData.metadata.skeleton === "object" &&
      this.skeletonData.metadata.skeleton.machineName &&
      typeof this.skeletonData.metadata.skeleton.machineName === "string"
    ) {
      machineName = this.skeletonData.metadata.skeleton.machineName;
    }
    if (!machineName) {
      return null;
    }
    return machineName.replace(/\.json$/i, "").trim();
  }

  /** The Kit's questions this modal can ask; malformed entries are skipped. */
  _kitChoices() {
    const list = Array.isArray(this.choices) ? this.choices : [];
    return list.filter(
      (c) =>
        c &&
        typeof c === "object" &&
        typeof c.id === "string" &&
        c.id !== "" &&
        ["text", "select", "boolean", "pages", "theme"].indexOf(c.type) !== -1,
    );
  }

  /** Option list for a choice; a theme choice without options lists the installed themes. */
  _choiceOptions(choice) {
    const options = Array.isArray(choice.options) ? choice.options : [];
    if (options.length > 0 || choice.type !== "theme") {
      return options
        .filter((o) => o && typeof o.value === "string")
        .map((o) => ({ value: o.value, text: o.label || o.value }));
    }
    return (Array.isArray(this.designItems) ? this.designItems : [])
      .filter((i) => i && i.dataType === "blank")
      .map((i) => ({
        value: i.themeElement || i.machineName,
        text: i.useCaseTitle || i.machineName,
      }))
      .filter((o) => typeof o.value === "string" && o.value !== "");
  }

  /** Start every answer at the Kit's default. */
  _resetChoiceAnswers() {
    const answers = {};
    this._kitChoices().forEach((c) => {
      if (Object.prototype.hasOwnProperty.call(c, "default")) {
        answers[c.id] = Array.isArray(c.default) ? [...c.default] : c.default;
      } else if (c.type === "boolean") {
        answers[c.id] = false;
      } else if (c.type === "pages") {
        answers[c.id] = this._choiceOptions(c).map((o) => o.value);
      }
    });
    this.choiceAnswers = answers;
  }

  _setChoiceAnswer(id, value) {
    this.choiceAnswers = { ...this.choiceAnswers, [id]: value };
    if (this.errorMessage && this._choiceErrorId) {
      this.errorMessage = "";
    }
    this._choiceErrorId = "";
  }

  _togglePageAnswer(id, value, on) {
    const current = Array.isArray(this.choiceAnswers[id])
      ? this.choiceAnswers[id]
      : [];
    const next = current.filter((v) => v !== value);
    if (on) {
      next.push(value);
    }
    this._setChoiceAnswer(id, next);
  }

  /** The first required question with no answer, or null. */
  _unansweredChoice() {
    const choices = this._kitChoices();
    for (let i = 0; i < choices.length; i++) {
      const c = choices[i];
      const a = this.choiceAnswers[c.id];
      if (
        c.required === true &&
        (a === undefined ||
          a === null ||
          (typeof a === "string" && a.trim() === ""))
      ) {
        return c;
      }
    }
    return null;
  }

  /** Answers to send as build.choices: blank text is left to the Kit's default. */
  _choicePayload() {
    const out = {};
    this._kitChoices().forEach((c) => {
      const a = this.choiceAnswers[c.id];
      if (a === undefined || a === null) {
        return;
      }
      if (typeof a === "string" && a.trim() === "") {
        return;
      }
      out[c.id] = a;
    });
    return out;
  }

  renderChoices() {
    const choices = this._kitChoices();
    if (choices.length === 0) {
      return "";
    }
    const answers = this.choiceAnswers || {};
    // simple-fields marks a required field itself
    const label = (c) => c.label || c.id;
    return html`
      <fieldset class="kit-choices">
        <legend>${this.t.kitQuestions}</legend>
        ${choices.map((c) => {
          const help = c.description
            ? html`<p class="kit-choice-help" id="kit-help-${c.id}">
                ${c.description}
              </p>`
            : "";
          if (c.type === "boolean") {
            return html`<div>
              <simple-fields-field
                class="kit-check"
                type="checkbox"
                label="${label(c)}"
                .value=${answers[c.id] === true}
                @value-changed=${(e) =>
                  this._setChoiceAnswer(c.id, e.detail.value === true)}
              ></simple-fields-field>
              ${help}
            </div>`;
          }
          if (c.type === "pages") {
            const picked = Array.isArray(answers[c.id]) ? answers[c.id] : [];
            return html`<fieldset>
              <legend class="form-label">${label(c)}</legend>
              ${help}
              ${this._choiceOptions(c).map(
                (o) =>
                  html`<simple-fields-field
                    class="kit-check kit-page"
                    type="checkbox"
                    label="${o.text}"
                    .value=${picked.indexOf(o.value) !== -1}
                    @value-changed=${(e) =>
                      this._togglePageAnswer(
                        c.id,
                        o.value,
                        e.detail.value === true,
                      )}
                  ></simple-fields-field>`,
              )}
            </fieldset>`;
          }
          if (c.type === "select" || c.type === "theme") {
            return html`<div class="form-group">
              <simple-fields-field
                class="hax-ui-simple-field"
                type="select"
                data-choice="${c.id}"
                label="${label(c)}"
                ?required=${c.required === true}
                .error=${this._choiceErrorId === c.id}
                .errorMessage=${
                  this._choiceErrorId === c.id ? this.errorMessage : ""
                }
                .value=${typeof answers[c.id] === "string" ? answers[c.id] : ""}
                .itemsList=${this._choiceOptions(c)}
                @value-changed=${(e) =>
                  this._setChoiceAnswer(c.id, e.detail.value || "")}
              ></simple-fields-field>
              ${help}
            </div>`;
          }
          return html`<div class="form-group">
            <simple-fields-field
              class="hax-ui-simple-field"
              type="text"
              data-choice="${c.id}"
              label="${label(c)}"
              maxlength="500"
              ?required=${c.required === true}
              .error=${this._choiceErrorId === c.id}
              .errorMessage=${
                this._choiceErrorId === c.id ? this.errorMessage : ""
              }
              .value=${typeof answers[c.id] === "string" ? answers[c.id] : ""}
              @value-changed=${(e) =>
                this._setChoiceAnswer(c.id, e.detail.value || "")}
            ></simple-fields-field>
            ${help}
          </div>`;
        })}
      </fieldset>
    `;
  }

  /** whether this makes a site from an import instead of a Kit */
  _isImport() {
    const build = this.skeletonData && this.skeletonData.build;
    return !!build && build.structure === "import";
  }

  /**
   * The plugins to offer: the ones this Kit asks for (only a Kit the backend
   * resolves by name can), or the ones an imported site had on, which the
   * import read from the site's own config (haxtheweb/issues#3521).
   */
  _kitPluginIds() {
    const build = this.skeletonData && this.skeletonData.build;
    if (this._isImport()) {
      return kitPluginIds({ site: { plugins: build.plugins } });
    }
    if (
      !build ||
      (build.structure || "from-skeleton") !== "from-skeleton" ||
      !(this.skeletonMachineName || this._extractSkeletonMachineName())
    ) {
      return [];
    }
    return kitPluginIds(this.skeletonData);
  }

  /** forget the Kit's plugins and drop a lookup still answering */
  _resetKitPlugins() {
    this._pluginRun++;
    this._pluginRegistry = undefined;
    this._pluginsOff = [];
    this._pluginsSkipped = [];
  }

  /**
   * Read which plugins are installed, so the Kit's can be named and the ones
   * that can't be turned on say why. A backend with no plugins offers
   * nothing; one that fails to answer still shows what the Kit asks for.
   */
  async _loadKitPlugins() {
    this._resetKitPlugins();
    const run = this._pluginRun;
    const api = store && store.AppHaxAPI ? store.AppHaxAPI : null;
    if (
      this._kitPluginIds().length === 0 ||
      !api ||
      typeof api.supportsCall !== "function" ||
      typeof api.makeCall !== "function" ||
      !api.supportsCall("listSystemPlugins")
    ) {
      return;
    }
    let response = null;
    try {
      response = await api.makeCall("listSystemPlugins");
    } catch {
      response = null;
    }
    // the dialog closed, opened again or moved past naming meanwhile
    if (run !== this._pluginRun || !this.open || this.currentStep !== 1) {
      return;
    }
    this._pluginRegistry =
      !refused(response) && Array.isArray(response.data) ? response.data : null;
  }

  /** the Kit's plugins to show, or none until the backend has answered */
  _kitPluginRows() {
    return this._pluginRegistry === undefined
      ? []
      : kitPluginRows(
          this._kitPluginIds(),
          this._pluginRegistry,
          this._pluginsOff,
        );
  }

  _toggleKitPlugin(id, on) {
    // the field also reports the value it was drawn with; one that can't be
    // changed only ever reports that
    const row = this._kitPluginRows().find((r) => r.id === id);
    if (!row || row.fixed || row.on === on) {
      return;
    }
    const rest = this._pluginsOff.filter((v) => v !== id);
    this._pluginsOff = on ? rest : [...rest, id];
  }

  /** why a plugin's checkbox can't be changed, or "" */
  _kitPluginNote(row) {
    const notes = {
      everywhere: this.t.pluginEverywhere,
      needed: this.t.pluginNeededBy,
      missing: this.t.pluginMissing,
      unavailable: this.t.pluginUnavailable,
      requires: this.t.pluginRequires,
    };
    const out = [
      (notes[row.state] || "").replace("{list}", () => row.list.join(", ")),
    ];
    // what the place this HAXcms runs in can't do for it (spec/14)
    if (row.state === "unfit") {
      out.push(this.t.pluginUnfit.replace("{list}", () => row.list.join(". ")));
    } else if (row.limited.length) {
      out.push(
        this.t.pluginLimited.replace("{list}", () => row.limited.join(". ")),
      );
    }
    if (row.server && (row.state === "unfit" || row.limited.length)) {
      out.push(this.t.pluginFullOnServer);
    }
    return out.filter((n) => n).join(" ");
  }

  renderKitPlugins() {
    const rows = this._kitPluginRows().filter((r) => !r.hidden);
    if (!rows.length) {
      return "";
    }
    return html`
      <fieldset class="wp-goes kit-plugins" aria-describedby="kit-plugins-help">
        <legend class="form-label" id="kit-plugins-label">
          ${this._isImport() ? this.t.sitePlugins : this.t.kitPlugins}
        </legend>
        <div class="wp-items" role="list" aria-labelledby="kit-plugins-label">
          ${rows.map((row) => {
            const note = this._kitPluginNote(row);
            return html`<div
              class="wp-chip wp-pick ${row.on && !row.fixed ? "on" : ""} ${row.fixed ? "kit-fixed" : ""}"
              role="listitem"
              data-plugin="${row.id}"
            >
              <simple-fields-field
                type="checkbox"
                label="${row.title}"
                ?disabled=${row.fixed}
                .value=${row.on}
                @value-changed=${(e) => {
                  e.stopPropagation();
                  this._toggleKitPlugin(row.id, e.detail.value === true);
                }}
              ></simple-fields-field>
              ${
                note || row.description
                  ? html`<span class="kit-plugin-about"
                      >${note ? html`<strong>${note}</strong> ` : ""}${
                        row.description
                      }</span
                    >`
                  : ""
              }
            </div>`;
          })}
        </div>
        <p class="wp-hint" id="kit-plugins-help">
          ${this._isImport() ? this.t.sitePluginsHelp : this.t.kitPluginsHelp}
        </p>
      </fieldset>
    `;
  }

  /**
   * The success step's note on plugins createSite could not turn on. The
   * site is made either way.
   */
  renderKitPluginResults() {
    if (!this._pluginsSkipped.length) {
      return "";
    }
    return html`<div class="kit-plugin-results" role="status">
      <p>${this.t.pluginsNotOn}</p>
      <dl class="wp-results">
        ${this._pluginsSkipped.map(
          (s) =>
            html`<dt>${s.title}</dt>
              <dd>${s.note}</dd>`,
        )}
      </dl>
      <a
        href="${sanitizeURLValue(this._sitePluginsAddress(), "")}"
        target="_blank"
        rel="noopener"
        >${this.t.openSitePlugins}</a
      >
    </div>`;
  }

  /** the new site's own Plugins screen (Site Settings, Plugins) */
  _sitePluginsAddress() {
    try {
      const url = new URL(this.siteUrl, globalThis.location.href);
      url.searchParams.set("admin", "admin-plugins");
      return url.href;
    } catch {
      return "";
    }
  }

  /** read createSite's data.plugins.skipped into what the person is told */
  _readKitPluginResult(createResponse) {
    const skipped = createResponse?.plugins?.skipped;
    const title = (id) =>
      (this._pluginRegistry || []).find((p) => p && p.id === id)?.title || id;
    this._pluginsSkipped = (Array.isArray(skipped) ? skipped : [])
      .filter((s) => s && typeof s.id === "string")
      .map((s) => {
        let note = this.t.pluginRefused;
        if (s.reason === "not-installed") {
          note = this.t.pluginMissing;
        } else if (s.reason === "blocked") {
          note = this.t.pluginUnavailable;
        } else if (Array.isArray(s.dependencies) && s.dependencies.length) {
          note = this.t.pluginRequires.replace("{list}", () =>
            s.dependencies.map(title).join(", "),
          );
        }
        return { title: title(s.id), note };
      });
  }

  /**
   * Ask the backend where a site made from this Kit can go. A backend that
   * doesn't offer Waypoints, or answers with none, leaves the list empty
   * and "Where it goes" hidden (haxtheweb/issues#3422, decision 5).
   */
  async _loadWaypoints() {
    this._resetWaypoints();
    const run = this._waypointRun;
    const api = store && store.AppHaxAPI ? store.AppHaxAPI : null;
    if (
      !api ||
      typeof api.supportsCall !== "function" ||
      typeof api.makeCall !== "function" ||
      !api.supportsCall("getSiteWaypoints")
    ) {
      return;
    }
    let response = null;
    try {
      response = await api.makeCall("getSiteWaypoints", {
        kit:
          this.skeletonMachineName || this._extractSkeletonMachineName() || "",
      });
    } catch {
      response = null;
    }
    // the dialog closed, opened again or moved past naming meanwhile
    if (run !== this._waypointRun || !this.open || this.currentStep !== 1) {
      return;
    }
    if (refused(response) || !response.data) {
      return;
    }
    const list = normalizeWaypoints(response.data.waypoints);
    this.waypoints = list;
    this.waypointPicks = list.filter((w) => w.ticked).map((w) => w.key);
  }

  /** forget the Waypoints and drop any lookup or job still answering */
  _resetWaypoints() {
    this._waypointRun++;
    this.waypoints = [];
    this.waypointPicks = [];
    this.waypointJobs = {};
    this._createdSite = null;
    this._createdSiteToken = "";
    this.waypointWiring = "";
    this._wiringSave = null;
  }

  _toggleWaypointPick(key, on) {
    const rest = (this.waypointPicks || []).filter((k) => k !== key);
    this.waypointPicks = on ? [...rest, key] : rest;
  }

  /** "who can see it" for an access label; a store-only one says nothing */
  _waypointWho(w) {
    const labels = {
      open: this.t.accessOpen,
      oer: this.t.accessOer,
      course: this.t.accessCourse,
      private: this.t.accessPrivate,
      stage: this.t.accessStage,
    };
    return labels[w.access] || "";
  }

  /** "→ destination · who can see it", and who set it when a Kit did */
  _waypointWhere(w) {
    const parts = [w.destination, this._waypointWho(w)].filter((x) => x);
    if (w.setBy === "kit") {
      parts.push(this.t.setByThisKit);
    }
    if (!parts.length) {
      return "";
    }
    return html`<span class="wp-where"
      ><simple-icon-lite
        icon="icons:arrow-forward"
        aria-hidden="true"
      ></simple-icon-lite
      ><span class="hax-ui-sr-only">${this.t.waypointTo}</span
      >${parts.join(" · ")}</span
    >`;
  }

  /**
   * Where it goes, in the naming step: the Waypoints set up for every site
   * as quiet locked chips, then the ones the person can add as checkbox
   * chips. Rows are role="list", not ul/li, so DDD's list styles don't
   * stretch each chip to full width.
   */
  renderWaypoints() {
    const list = Array.isArray(this.waypoints) ? this.waypoints : [];
    const locked = list.filter((w) => w.mode === "locked");
    const optional = list.filter((w) => w.mode === "optional");
    if (!locked.length && !optional.length) {
      return "";
    }
    const picks = this.waypointPicks || [];
    return html`
      <fieldset class="wp-goes">
        <legend class="form-label">${this.t.whereItGoes}</legend>
        ${
          locked.length
            ? html`<div class="wp-row">
                <span class="wp-row-label" id="wp-locked"
                  >${this.t.setUpForYou}</span
                >
                <div class="wp-items" role="list" aria-labelledby="wp-locked">
                  ${locked.map(
                    (w) =>
                      html`<span
                        class="wp-chip wp-locked"
                        role="listitem"
                        data-waypoint="${w.key}"
                        ><simple-icon-lite
                          icon="${w.icon}"
                          aria-hidden="true"
                        ></simple-icon-lite
                        ><span class="wp-name">${w.name}</span
                        >${this._waypointWhere(w)}<simple-icon-lite
                          class="wp-lock"
                          icon="icons:lock"
                          aria-hidden="true"
                        ></simple-icon-lite
                        >${
                          w.setBy === "install"
                            ? html`<span class="hax-ui-sr-only"
                                >${this.t.setForEverySite}</span
                              >`
                            : ""
                        }</span
                      >`,
                  )}
                </div>
              </div>`
            : ""
        }
        ${
          optional.length
            ? html`<div class="wp-row">
                <span class="wp-row-label" id="wp-optional"
                  >${this.t.alsoPublishTo}</span
                >
                <div class="wp-items" role="list" aria-labelledby="wp-optional">
                  ${optional.map((w) => {
                    const on = picks.indexOf(w.key) !== -1;
                    return html`<span
                      class="wp-chip wp-pick ${on ? "on" : ""}"
                      role="listitem"
                      data-waypoint="${w.key}"
                      ><simple-fields-field
                        type="checkbox"
                        label="${w.name}"
                        .value="${on}"
                        @value-changed="${(e) => {
                          e.stopPropagation();
                          this._toggleWaypointPick(
                            w.key,
                            e.detail.value === true,
                          );
                        }}"
                      ></simple-fields-field
                      >${this._waypointWhere(w)}</span
                    >`;
                  })}
                </div>
              </div>`
            : ""
        }
        <p class="wp-hint">${this.t.changeLater}</p>
      </fieldset>
    `;
  }

  /**
   * The site exists: start one supplier job per locked Waypoint and per
   * ticked one. One that can launch only reserves the name (and stages a
   * preview); a person launches it from the success step. Store-only ones
   * beam at once.
   * @param {object} createResponse the createSite answer's data
   */
  _startWaypointJobs(createResponse) {
    const list = Array.isArray(this.waypoints) ? this.waypoints : [];
    const picks = this.waypointPicks || [];
    const go = list.filter(
      (w) => w.mode === "locked" || picks.indexOf(w.key) !== -1,
    );
    if (!go.length) {
      return;
    }
    const data =
      createResponse && typeof createResponse === "object"
        ? createResponse
        : {};
    const meta =
      data.metadata &&
      data.metadata.site &&
      typeof data.metadata.site === "object"
        ? data.metadata.site
        : {};
    this._createdSite = {
      id: typeof data.id === "string" ? data.id : "",
      name:
        typeof meta.name === "string" && meta.name !== ""
          ? meta.name
          : this.siteName,
    };
    const jobs = {};
    go.forEach((w) => {
      jobs[w.key] = { kind: waypointCreateKind(w), state: "working" };
    });
    this.waypointJobs = jobs;
    return Promise.all(
      go.map((w) => this._runWaypointJob(w, jobs[w.key].kind)),
    ).then(() => this._saveWaypointWiring());
  }

  /** Launch: a person asked for this one to go live */
  _launchWaypoint(w) {
    return this._runWaypointJob(w, "broadcast").then(() =>
      this._saveWaypointWiring(),
    );
  }

  /** Try again: the same job that failed */
  _retryWaypoint(w) {
    const rec = (this.waypointJobs || {})[w.key];
    return this._runWaypointJob(
      w,
      rec && rec.kind ? rec.kind : waypointCreateKind(w),
    ).then(() => this._saveWaypointWiring());
  }

  /**
   * Remember where the site goes: save the optional Waypoints the person
   * ticked, and every job's results, in the site's publishing settings
   * (GET then PUT <site>/x/api/v1/publishing, haxtheweb/issues#3483).
   * Locked rows are written by the install, so they're kept exactly as the
   * site has them; a 409 waypoint-locked is expected and shows nothing.
   * Works with or without the endpoint: with no site token, no endpoint or
   * an answer that breaks the rules, nothing is saved and nothing shows.
   * Saves one at a time, in order.
   */
  _saveWaypointWiring() {
    const run = this._waypointRun;
    const prev = this._wiringSave || Promise.resolve();
    const next = prev
      .then(() => this._saveWaypointWiringNow(run))
      .catch(() => {
        if (run === this._waypointRun) {
          this.waypointWiring = "failed";
        }
      });
    this._wiringSave = next;
    return next;
  }

  async _saveWaypointWiringNow(run) {
    const api = store && store.AppHaxAPI ? store.AppHaxAPI : null;
    const token = this._createdSiteToken;
    const site = this.siteUrl;
    if (
      run !== this._waypointRun ||
      !this._createdSite ||
      !token ||
      !site ||
      !api ||
      typeof api.makeCall !== "function" ||
      typeof api.supportsCall !== "function" ||
      !api.supportsCall("getSitePublishing") ||
      !api.supportsCall("saveSitePublishing")
    ) {
      this.waypointWiring = "skipped";
      return;
    }
    const current = publishingOf(
      await api.makeCall("getSitePublishing", { site, siteToken: token }),
    );
    if (run !== this._waypointRun) {
      return;
    }
    if (!current) {
      this.waypointWiring = "skipped";
      return;
    }
    const picks = this.waypointPicks || [];
    const ticked = (Array.isArray(this.waypoints) ? this.waypoints : []).filter(
      (w) => w.mode === "optional" && picks.indexOf(w.key) !== -1,
    );
    const reports = {};
    Object.entries(this.waypointJobs || {}).forEach(([key, rec]) => {
      if (rec && rec.report) {
        reports[key] = rec.report;
      }
    });
    const body = publishingUpdate(current, ticked, reports);
    if (!body) {
      this.waypointWiring = "saved";
      return;
    }
    const saved = await api.makeCall("saveSitePublishing", {
      site,
      siteToken: token,
      body,
    });
    if (run !== this._waypointRun) {
      return;
    }
    const reason =
      saved && saved.data && typeof saved.data === "object"
        ? saved.data.reason
        : "";
    if (saved && saved.status === 409 && reason === "waypoint-locked") {
      this.waypointWiring = "locked";
    } else if (refused(saved) || !saved.status) {
      this.waypointWiring = "failed";
    } else {
      this.waypointWiring = "saved";
    }
  }

  /**
   * Start one supplier job and follow it until it ends, keeping its state in
   * waypointJobs. Dropped once the dialog closes or opens again.
   * @param {object} w the Waypoint
   * @param {string} kind reserve, preview, beam or broadcast
   */
  async _runWaypointJob(w, kind) {
    const run = this._waypointRun;
    const set = (rec) => {
      if (run === this._waypointRun) {
        this.waypointJobs = {
          ...this.waypointJobs,
          [w.key]: { kind, ...rec },
        };
      }
    };
    const fail = (response, error) =>
      set({
        state: "failed",
        error:
          error ||
          (response ? haxcmsApiMessage(response, "") : "") ||
          this.t.waypointFailed,
      });
    set({ state: "working" });
    const api = store && store.AppHaxAPI ? store.AppHaxAPI : null;
    const site = this._createdSite;
    if (
      !site ||
      !api ||
      typeof api.makeCall !== "function" ||
      typeof api.supportsCall !== "function" ||
      !api.supportsCall("startWaypointJob")
    ) {
      fail(null);
      return;
    }
    const call = async (name, data) => {
      try {
        return await api.makeCall(name, data);
      } catch {
        return null;
      }
    };
    let response = await call("startWaypointJob", {
      site: { id: site.id, name: site.name },
      waypoint: w.key,
      kind,
    });
    if (run !== this._waypointRun) {
      return;
    }
    let job = jobOf(response);
    if (refused(response) || !job) {
      fail(response);
      return;
    }
    const maxPolls = 30 * 60;
    for (
      let i = 0;
      i < maxPolls && WAYPOINT_JOB_FINISHED.indexOf(job.state) === -1;
      i++
    ) {
      await new Promise((resolve) => setTimeout(resolve, this._waypointPollMs));
      if (run !== this._waypointRun) {
        return;
      }
      response = await call("getWaypointJob", {
        jobId: job.id,
        waypoint: w.key,
      });
      if (run !== this._waypointRun) {
        return;
      }
      const next = jobOf(response);
      if (refused(response) || !next) {
        fail(response);
        return;
      }
      job = next;
    }
    const report = jobReport(kind, job);
    if (job.state === "done") {
      const result =
        job.result && typeof job.result === "object" ? job.result : {};
      const url = sanitizeURLValue(result.url, "");
      set({
        state: "done",
        url: /^https?:\/\//i.test(url) ? url : "",
        live: result.live === true,
        report,
      });
      return;
    }
    set({
      state: "failed",
      error:
        (typeof job.error === "string" ? job.error.trim() : "") ||
        this.t.waypointFailed,
      report,
    });
  }

  /** the editing address for the success step, or null */
  _editAddress() {
    const raw = sanitizeURLValue(this.siteUrl, "");
    if (!raw) {
      return null;
    }
    let href = "";
    try {
      href = sanitizeURLValue(new URL(raw, globalThis.location.href).href, "");
    } catch {
      return null;
    }
    return href ? { href, text: displayAddress(href) } : null;
  }

  _waypointLink(url) {
    return html`<a
      class="wp-link"
      href="${sanitizeURLValue(url, "")}"
      target="_blank"
      rel="noopener"
      >${displayAddress(url)}</a
    >`;
  }

  /** one Waypoint's line on the success step, from its job */
  _waypointStatus(w, rec) {
    if (rec.state === "failed") {
      return html`<simple-icon-lite
          class="wp-bad"
          icon="icons:error"
          aria-hidden="true"
        ></simple-icon-lite
        ><span class="wp-msg">${rec.error || this.t.waypointFailed}</span
        ><button
          class="hax-ui-btn wp-action"
          data-testid="app-hax-site-creation-modal-waypoint-retry"
          aria-label="${this.t.tryAgainWaypoint.replace("{name}", () => w.name)}"
          @click="${() => this._retryWaypoint(w)}"
        >
          <simple-icon-lite
            icon="icons:refresh"
            aria-hidden="true"
          ></simple-icon-lite
          >${this.t.tryAgain}
        </button>`;
    }
    if (rec.state !== "done") {
      return html`<simple-icon-lite
          class="wp-spin"
          icon="icons:autorenew"
          aria-hidden="true"
        ></simple-icon-lite
        ><span class="wp-msg"
          >${rec.kind === "broadcast" ? this.t.launching : this.t.settingUp}</span
        >`;
    }
    const ok = html`<simple-icon-lite
      class="wp-ok"
      icon="icons:check-circle"
      aria-hidden="true"
    ></simple-icon-lite>`;
    if (rec.kind === "beam") {
      return html`${ok}<span class="wp-msg"
          >${
            w.destination
              ? this.t.backedUpTo.replace("{destination}", () => w.destination)
              : this.t.backedUp
          }</span
        >`;
    }
    if (rec.kind === "broadcast" || rec.live) {
      return html`${ok}${
        rec.url
          ? this._waypointLink(rec.url)
          : html`<span class="wp-msg">${this.t.launched}</span>`
      }`;
    }
    if (!waypointCan(w, "broadcast")) {
      // a Waypoint that only previews: its preview is ready
      return html`${ok}${
        rec.url
          ? this._waypointLink(rec.url)
          : html`<span class="wp-msg">${this.t.previewReady}</span>`
      }`;
    }
    // reserved (and previewed): ready for a person to launch
    return html`${ok}<span class="wp-msg">${this.t.readyToLaunch}</span>${
        rec.url ? this._waypointLink(rec.url) : ""
      }<button
        class="hax-ui-btn wp-action"
        data-testid="app-hax-site-creation-modal-waypoint-launch"
        aria-label="${this.t.launchWaypoint.replace("{name}", () => w.name)}"
        @click="${() => this._launchWaypoint(w)}"
      >
        <simple-icon-lite
          icon="icons:launch"
          aria-hidden="true"
        ></simple-icon-lite
        >${this.t.launch}
      </button>`;
  }

  /**
   * The success step's addresses: where to edit the site, then one line
   * per Waypoint that follows its job and turns into its address.
   */
  renderWaypointResults() {
    const jobs = this.waypointJobs || {};
    const list = (Array.isArray(this.waypoints) ? this.waypoints : []).filter(
      (w) => jobs[w.key],
    );
    if (!list.length) {
      return "";
    }
    const edit = this._editAddress();
    return html`<dl class="wp-results" aria-live="polite">
      ${
        edit
          ? html`<dt>
                <simple-icon-lite
                  icon="editor:mode-edit"
                  aria-hidden="true"
                ></simple-icon-lite
                >${this.t.editAt}
              </dt>
              <dd>
                <a
                  class="wp-link"
                  href="${sanitizeURLValue(edit.href, "")}"
                  target="_blank"
                  rel="noopener"
                  >${edit.text}</a
                >
              </dd>`
          : ""
      }
      ${list.map(
        (w) =>
          html`<dt data-waypoint="${w.key}">
              <simple-icon-lite
                icon="${w.icon}"
                aria-hidden="true"
              ></simple-icon-lite
              >${w.name}
            </dt>
            <dd data-waypoint="${w.key}">
              ${this._waypointStatus(w, jobs[w.key])}
            </dd>`,
      )}
    </dl>`;
  }

  async createSite() {
    if (!this.validateSiteName()) {
      return;
    }
    const unanswered = this._unansweredChoice();
    if (unanswered) {
      this.errorMessage = this.t.kitChoiceRequired.replace(
        "{label}",
        () => unanswered.label || unanswered.id,
      );
      this._choiceErrorId = unanswered.id;
      return;
    }

    // Set up the site data in store for the API call
    store.site.name = this._machineNameFrom(this.siteName);
    store.site.title = this._newSiteTitle();
    store.site.license = null;
    // If skeleton data exists, use its build configuration
    if (this.skeletonData && this.skeletonData.build) {
      store.site.structure =
        this.skeletonData.build.structure || "from-skeleton";
      store.site.type = this.skeletonData.build.type || "skeleton";
      if (
        this.skeletonData.site &&
        typeof this.skeletonData.site === "object" &&
        this.skeletonData.site.license &&
        typeof this.skeletonData.site.license === "string"
      ) {
        store.site.license = this.skeletonData.site.license;
      }
      // Pass skeleton items and files to store for API formatting
      if (this.skeletonData.build.items) {
        store.items = this.skeletonData.build.items;
      }
      if (this.skeletonData.build.files) {
        store.itemFiles = this.skeletonData.build.files;
      }
      // what a HAXcms site import carries beyond its pages
      store.importBuild = this._importBuild();
      store.skeletonMachineName =
        this.skeletonMachineName || this._extractSkeletonMachineName();
      store.skeletonChoices = this._choicePayload();
      // left out until the person could see them: the Kit's own list then
      store.skeletonPlugins =
        this._pluginRegistry !== undefined && this._kitPluginIds().length
          ? kitPluginsToSend(this._kitPluginRows())
          : null;
      // a theme answer is the site's theme
      this._kitChoices().forEach((c) => {
        const a = store.skeletonChoices[c.id];
        if (c.type === "theme" && typeof a === "string" && a !== "") {
          this.themeElement = a;
        }
      });
    } else {
      store.site.structure = this.themeElement || "website";
      store.site.type = "own";
      store.items = null;
      store.itemFiles = null;
      store.importBuild = null;
      store.skeletonMachineName = null;
      store.skeletonChoices = null;
      store.skeletonPlugins = null;
    }
    store.site.theme = this.themeElement || "polaris-flex-theme"; // Use selected theme

    this.currentStep = 2;
    this.isCreating = true;
    this.creationProgress = 0;
    this.creationCancelled = false;

    // forget the last creation's answer, so a create that fails without
    // one is never read as the earlier site's success
    if (store.AppHaxAPI && store.AppHaxAPI.lastResponse) {
      store.AppHaxAPI.lastResponse.createSite = null;
    }
    // Set up promises from store for real site creation
    this.promises = toJS(store.newSitePromiseList);

    try {
      // Start the promise progress system
      await this.updateComplete; // Wait for render
      const promiseProgress =
        this.shadowRoot.querySelector("#promise-progress");
      if (promiseProgress) {
        promiseProgress.process();
      }
    } catch (error) {
      if (!this.creationCancelled) {
        this.errorMessage = this.t.failedToCreateSite;
        this.currentStep = 1;
        this.isCreating = false;
        console.error("Site creation error:", error);
      }
    }
  }

  generateConfetti() {
    const confettiContainer = this.shadowRoot.querySelector(".confetti");
    if (!confettiContainer) return;

    // Clear existing confetti
    confettiContainer.innerHTML = "";

    // Generate confetti pieces
    for (let i = 0; i < 50; i++) {
      const piece = document.createElement("div");
      piece.className = "confetti-piece";
      piece.style.left = Math.random() * 100 + "%";
      piece.style.animationDuration = Math.random() * 3 + 2 + "s";
      piece.style.animationDelay = Math.random() * 2 + "s";
      confettiContainer.appendChild(piece);
    }

    // Remove confetti after animation
    setTimeout(() => {
      confettiContainer.innerHTML = "";
      this.showConfetti = false;
    }, 5000);
  }

  progressValueChanged(e) {
    this.creationProgress = e.detail.value;
    if (this.creationProgress >= (this.max || 100)) {
      this._suitUp();
    }
    // Update the hat progress component
    const hatProgress = this.shadowRoot.querySelector(
      "app-hax-simple-hat-progress",
    );
    if (hatProgress) {
      hatProgress.progress = this.creationProgress;
      hatProgress.requestUpdate();
    }
  }

  progressMaxChanged(e) {
    this.max = e.detail.value;
  }

  async promiseProgressFinished(e) {
    // e.detail.value is false when any step failed. The steps before the
    // create call only preload editor code (one can fail when the browser
    // still holds a module from before an upgrade), so the create result
    // decides: the dialog always ends on the site or on an error, never
    // part way (haxtheweb/issues#3466)
    if (e && e.detail) {
      // Verify the create actually succeeded before showing the success
      // view. A non-2xx status or missing data means creation failed —
      // surface the backend message instead of confetti + "Go to Site".
      const createResult = store.AppHaxAPI.lastResponse.createSite;
      if (!(
        createResult &&
        typeof createResult === "object" &&
        typeof createResult.status === "number" &&
        createResult.status >= 200 &&
        createResult.status < 400 &&
        createResult.data
      )) {
        this.currentStep = 1;
        this.isCreating = false;
        this.errorMessage = haxcmsApiMessage(
          createResult,
          this.t.siteCreationFailed,
        );
        return;
      }

      // Site creation completed successfully!
      const createResponse = createResult.data;
      // the new site's own token, when the backend hands one back, so its
      // publishing settings can be saved after the Waypoint jobs
      this._createdSiteToken = siteTokenOf(createResult);

      // Set the real site URL from the API response
      if (createResponse && createResponse.slug) {
        this.siteUrl = createResponse.slug.replace("index.html", "");
      } else if (createResponse && createResponse.link) {
        this.siteUrl = createResponse.link;
      } else {
        // Fallback URL if API doesn't return proper response
        const siteSlug = this._machineNameFrom(this.siteName);
        this.siteUrl = `/_sites/${siteSlug}/`;
      }

      // Success! Now that the site actually exists, drop the deep-link
      // `use-case` param so a reload doesn't look like nothing happened.
      this._clearUseCaseUrlParams();

      this.currentStep = 3;
      this.isCreating = false;
      this.creationProgress = this.max || 100; // Ensure 100% completion
      this._suitUp();
      // the site exists: set up where it goes, one job per Waypoint
      this._startWaypointJobs(createResponse);
      this._readKitPluginResult(createResponse);

      // Update hat progress to show 100% completion
      const hatProgress = this.shadowRoot.querySelector(
        "app-hax-simple-hat-progress",
      );
      if (hatProgress) {
        hatProgress.progress = this.creationProgress;
        hatProgress.requestUpdate();
      }

      this.showConfetti = true;
      this.generateConfetti();

      // After success UI renders, move focus to the primary action (Go to Site)
      this.updateComplete.then(() => {
        const goToSiteButton =
          this.shadowRoot &&
          this.shadowRoot.querySelector(".button.go-to-site");
        if (goToSiteButton) {
          goToSiteButton.focus();
        }
      });

      // Trigger confetti on main page
      this.triggerMainPageConfetti();

      // Play success sound if available
      if (store.appEl && store.appEl.playSound) {
        store.appEl.playSound("success");
      }
      // Always refresh site state after create and resolve URL from the
      // server list if needed (or to stabilize any race conditions).
      await this._refreshSiteListingFromServer();
    }
  }

  async _refreshSiteListingFromServer() {
    // one sites list request after a create: the cache-busted one below
    // updates store.manifest itself, so the store-wide refresh (which sends
    // its own request) only runs when that one can't (haxtheweb/issues#3508)
    const refreshFromStore = () => {
      if (store && store.refreshSiteListing) {
        store.refreshSiteListing();
      }
    };
    const api = store && store.AppHaxAPI ? store.AppHaxAPI : null;
    if (!api || !api.makeCall) {
      refreshFromStore();
      return;
    }

    // Verify the create succeeded (status < 400 with data) before trusting
    // the create response to match against the server list. On failure,
    // skip the server-list refresh and return early.
    const createResult =
      api.lastResponse && api.lastResponse.createSite
        ? api.lastResponse.createSite
        : null;
    if (
      !createResult ||
      typeof createResult !== "object" ||
      typeof createResult.status !== "number" ||
      createResult.status >= 400 ||
      !createResult.data
    ) {
      refreshFromStore();
      return;
    }
    const createResponse = createResult.data;

    // Give the backend a brief moment to complete async writes before a
    // cache-busted list refresh.
    await new Promise((resolve) => setTimeout(resolve, 500));

    try {
      const results = await api.makeCall("getSitesList", { _t: Date.now() });
      if (!results || !results.data) {
        refreshFromStore();
        return;
      }

      store.manifest = results.data;

      if (
        !results.data.items ||
        !Array.isArray(results.data.items) ||
        results.data.items.length === 0
      ) {
        return;
      }

      let matchedSite = null;

      if (createResponse && createResponse.id) {
        matchedSite = results.data.items.find(
          (item) => item && item.id === createResponse.id,
        );
      }

      if (!matchedSite && createResponse && createResponse.slug) {
        const createSlug = createResponse.slug.replace("index.html", "");
        matchedSite = results.data.items.find(
          (item) =>
            item &&
            item.slug &&
            (item.slug === createSlug || item.slug === createResponse.slug),
        );
      }

      if (!matchedSite && this.siteName) {
        const normalizedSiteName = this._machineNameFrom(this.siteName);
        matchedSite = results.data.items.find((item) => {
          if (
            !item ||
            !item.metadata ||
            !item.metadata.site ||
            !item.metadata.site.name
          ) {
            return false;
          }
          const itemName = trimChars(
            item.metadata.site.name
              .trim()
              .toLowerCase()
              .replace(/[^a-z0-9_-]+/g, "-")
              .replace(/[-_]{2,}/g, "-"),
            "-_",
          );
          return itemName === normalizedSiteName;
        });
      }

      if (matchedSite && matchedSite.slug) {
        this.siteUrl = matchedSite.slug.replace("index.html", "");
      }
      // its card is whole and in view behind this dialog, which keeps focus
      // (haxtheweb/issues#3559 S82)
      const name = matchedSite?.metadata?.site?.name;
      if (name) {
        globalThis.dispatchEvent(
          new CustomEvent("app-hax-focus-site", {
            detail: { name, focus: false },
          }),
        );
      }
    } catch {
      // Non-fatal: UI already has a fallback URL and can still continue.
      refreshFromStore();
    }
  }

  triggerMainPageConfetti() {
    // Find the main page confetti container and trigger confetti
    const mainConfettiContainer =
      store.appEl &&
      store.appEl.shadowRoot &&
      store.appEl.shadowRoot.querySelector("#confetti");
    if (mainConfettiContainer) {
      // Import and trigger confetti on main page
      import("@haxtheweb/multiple-choice/lib/confetti-container.js").then(
        () => {
          setTimeout(() => {
            mainConfettiContainer.setAttribute("popped", "");
            // Remove the attribute after animation to allow future confetti
            setTimeout(() => {
              mainConfettiContainer.removeAttribute("popped");
            }, 3000);
          }, 0);
        },
      );
    }
  }

  goToSite() {
    if (this.siteUrl) {
      globalThis.open(this.siteUrl, "_blank");
    }
    // Restore body scrolling before closing
    document.body.style.overflow = "";
    document.documentElement.style.overflow = "";
    this.closeModal();
  }

  renderStepIndicator() {
    const step = Math.min(this.currentStep, 2);
    return html`
      <div class="step-indicator">
        <span class="step-label">
          ${this.t.stepOf
            .replace("{step}", () => step)
            .replace("{total}", () => 2)}
        </span>
        ${[1, 2].map(
          (dot) => html`
            <div
              aria-hidden="true"
              class="step-dot ${
                this.currentStep > dot
                  ? "completed"
                  : this.currentStep === dot
                    ? "active"
                    : ""
              }"
            ></div>
          `,
        )}
      </div>
    `;
  }

  // the theme item (from the dashboard's list) this pick is built on
  _themeItem() {
    const items = this.designItems || [];
    return (
      items.find(
        (i) => i.dataType === "blank" && i.machineName === this.themeElement,
      ) || null
    );
  }

  // tag to name map for the blocks list, loaded once
  async _loadBlockNames() {
    if (this.blockNames || this._loadingBlockNames) return;
    this._loadingBlockNames = true;
    try {
      const url = new URL(
        "../../../haxcms-elements/lib/hax-elements-registry.json",
        import.meta.url,
      ).href;
      const r = await fetch(url);
      this.blockNames = r.ok ? await r.json() : {};
    } catch {
      this.blockNames = {};
    }
  }

  // facts about what this pick will create, read from the skeleton and theme data
  _facts() {
    const sk = this.skeletonData || {};
    const build = sk.build || {};
    const items = Array.isArray(build.items) ? build.items : [];
    const site = sk.site || {};
    const platform = site.platform || {};
    const theme = this._themeItem();
    const tod = theme ? theme.originalData || {} : {};
    const facets = {
      layout: tod.layout || "",
      designSystem: tod.designSystem || (theme ? "DDD" : ""),
      inspiredBy: [tod.inspiredBy, tod.inspiredByTheme]
        .filter((x) => x)
        .join(" "),
    };
    let images = 0;
    items.forEach((item) => {
      const c = item.content || "";
      images += (c.match(/<media-image[^>]*source="https?:/g) || []).length;
    });
    // the blocks the starter pages use, by the names the element registry gives them
    const names = this.blockNames || {};
    const blocks = [];
    items.forEach((item) => {
      const c = item.content || "";
      (c.match(/<[a-z][a-z0-9]*-[a-z0-9-]+/g) || []).forEach((m) => {
        const name = names[m.slice(1)];
        if (name && blocks.indexOf(name) === -1) blocks.push(name);
      });
    });
    blocks.sort();
    const features = platform.features || {};
    const limited = Object.keys(features).some((k) => features[k] === false);
    const related = (this.designItems || [])
      .filter(
        (i) =>
          i.dataType === "skeleton" &&
          (i.originalData || {}).theme === this.themeElement,
      )
      .map((i) => i.useCaseTitle);
    return { items, theme, tod, facets, blocks, images, limited, related };
  }

  renderNamingStep() {
    const f = this._facts();
    const isTheme = this.kind === "blank";
    const outline = f.items.slice(0, 7);
    const design = [
      f.facets.layout
        ? this.t.layoutValue.replace("{layout}", () => f.facets.layout)
        : "",
      f.facets.designSystem
        ? this.t.designSystemValue.replace(
            "{name}",
            () => f.facets.designSystem,
          )
        : "",
      f.facets.inspiredBy
        ? this.t.inspiredByValue.replace("{name}", () => f.facets.inspiredBy)
        : "",
      f.tod.acceptsDesignSystems ? this.t.swapsDesignSystems : "",
      Array.isArray(f.tod.supportedPalettes)
        ? this.t.palettes.replace(
            "{count}",
            () => f.tod.supportedPalettes.length,
          )
        : "",
    ].filter((x) => x);
    const themeDemo = f.theme ? f.theme.demoLink : "";
    const hasVisual = !!(this.source || themeDemo);
    return html`
      <div class="template-info ${hasVisual ? "" : "no-visual"}">
        ${
          hasVisual
            ? html`<div class="template-visual">
                ${
                  this.source
                    ? html`
                        <div class="template-image">
                          <img
                            src="${this.source}"
                            alt="${this.t.sitePreviewFor.replace(
                              "{title}",
                              () => this.title,
                            )}"
                            decoding="async"
                          />
                        </div>
                      `
                    : ""
                }
                ${
                  themeDemo
                    ? html`<a
                        class="preview-link"
                        href="${themeDemo}"
                        target="_blank"
                        rel="noopener"
                        ><simple-icon-lite
                          icon="icons:open-in-new"
                          aria-hidden="true"
                        ></simple-icon-lite
                        >${this.t.previewTheme}</a
                      >`
                    : ""
                }
              </div>`
            : ""
        }
        <div class="template-details">
          <h3 class="template-title">${this.title}</h3>
          <p class="template-description">${this.description}</p>
          <h4 class="get-heading">${this.t.whatYouGet}</h4>
          <dl class="facts">
            ${
              f.theme
                ? html`<dt>
                      <simple-icon-lite
                        icon="image:style"
                        aria-hidden="true"
                      ></simple-icon-lite
                      >${this.t.builtOnTheme}
                    </dt>
                    <dd>${f.theme.useCaseTitle}</dd>`
                : ""
            }
            <dt>
              <simple-icon-lite
                icon="icons:list"
                aria-hidden="true"
              ></simple-icon-lite
              >${this.t.pagesLabel}
            </dt>
            <dd>
              ${
                isTheme || f.items.length <= 1
                  ? this.t.onePageHome
                  : html`<details class="fact-disclosure">
                        <summary>
                          <simple-icon-lite
                            icon="hardware:keyboard-arrow-right"
                            aria-hidden="true"
                          ></simple-icon-lite
                          >${this.t.pagesCount.replace(
                            "{count}",
                            () => f.items.length,
                          )}
                        </summary>
                        <ol class="outline">
                          ${outline.map(
                            (i) =>
                              html`<li style="--indent:${i.indent || 0}">
                                ${i.title}
                              </li>`,
                          )}
                          ${
                            f.items.length > outline.length
                              ? html`<li class="more">
                                  ${this.t.morePages.replace(
                                    "{count}",
                                    () => f.items.length - outline.length,
                                  )}
                                </li>`
                              : ""
                          }
                        </ol>
                      </details>
                      ${
                        f.images
                          ? html`<span class="note"
                              >${
                                f.images === 1
                                  ? this.t.sampleImage
                                  : this.t.sampleImages.replace(
                                      "{count}",
                                      () => f.images,
                                    )
                              }</span
                            >`
                          : ""
                      }`
              }
            </dd>
            ${
              !isTheme && f.blocks.length
                ? html`<dt>
                      <simple-icon-lite
                        icon="hax:bricks"
                        aria-hidden="true"
                      ></simple-icon-lite
                      >${this.t.blocksLabel}
                    </dt>
                    <dd>
                      <details class="fact-disclosure">
                        <summary>
                          <simple-icon-lite
                            icon="hardware:keyboard-arrow-right"
                            aria-hidden="true"
                          ></simple-icon-lite
                          >${
                            f.blocks.length === 1
                              ? this.t.blockCount
                              : this.t.blocksCount.replace(
                                  "{count}",
                                  () => f.blocks.length,
                                )
                          }
                        </summary>
                        <div class="tags" role="list">
                          ${f.blocks.map(
                            (b) =>
                              html`<span class="tag" role="listitem"
                                >${b}</span
                              >`,
                          )}
                        </div>
                      </details>
                    </dd>`
                : ""
            }
            ${
              design.length
                ? html`<dt>
                      <simple-icon-lite
                        icon="image:palette"
                        aria-hidden="true"
                      ></simple-icon-lite
                      >${this.t.designLabel}
                    </dt>
                    <dd>${design.join(" · ")}</dd>`
                : ""
            }
            <dt>
              <simple-icon-lite
                icon="editor:mode-edit"
                aria-hidden="true"
              ></simple-icon-lite
              >${this.t.editorLabel}
            </dt>
            <dd>${f.limited ? this.t.simplifiedEditor : this.t.fullEditor}</dd>
            ${
              isTheme && f.related.length
                ? html`<dt>
                      <simple-icon-lite
                        icon="icons:content-copy"
                        aria-hidden="true"
                      ></simple-icon-lite
                      >${this.t.alsoBuiltOn}
                    </dt>
                    <dd>${f.related.join(", ")}</dd>`
                : ""
            }
          </dl>
        </div>
      </div>

      ${this.renderChoices()}
      <div class="form-group">
        <div class="form-field">
          <simple-fields-field
            id="siteName"
            class="hax-ui-simple-field form-input"
            stacked
            type="text"
            label="${this.t.siteName}"
            .value="${this.siteName}"
            @value-changed="${this._handleSiteNameInput}"
            @keydown="${this.handleKeyDown}"
            placeholder="${this.t.enterSiteName}"
            maxlength="50"
            required
            ?error="${!!this.errorMessage && !this._choiceErrorId}"
          ></simple-fields-field>
        </div>
        <div id="siteNameError" class="error-message" role="alert">
          ${this.errorMessage || ""}
        </div>
      </div>
      ${this.renderWaypoints()} ${this.renderKitPlugins()}
    `;
  }

  renderNamingButtons() {
    return html`
      <div class="button-group">
        <button class="button button-secondary" @click="${this.closeModal}">
          ${this.t.cancel}
        </button>
        <button
          class="button button-primary"
          @click="${this.createSite}"
          ?disabled="${!this.siteName.trim() || this.errorMessage}"
        >
          <simple-icon-lite
            icon="icons:add"
            aria-hidden="true"
          ></simple-icon-lite>
          ${this.t.createSite}
        </button>
      </div>
    `;
  }

  renderCreatingStep() {
    return html`
      <div class="progress-container">
        <promise-progress
          id="promise-progress"
          .list="${this.promises}"
          @value-changed="${this.progressValueChanged}"
          @max-changed="${this.progressMaxChanged}"
          @promise-progress-finished="${this.promiseProgressFinished}"
        ></promise-progress>

        <p class="progress-text" role="status">${this.t.creatingYourSite}</p>
        <div class="progress-percentage">
          ${this.t.percentComplete.replace(
            "{percent}",
            () => this.creationProgress,
          )}
        </div>
      </div>
    `;
  }

  renderSuccessStep() {
    return html`
      <div class="success-content">
        <h2 class="success-title">
          <simple-icon-lite
            icon="icons:check-circle"
            aria-hidden="true"
          ></simple-icon-lite>
          ${this.t.siteCreatedSuccessfully}
        </h2>
        <p class="success-subtitle">
          ${this.t.newSiteReady.replace("{siteName}", () => this.siteName)}
        </p>
        ${this.renderKitPluginResults()} ${this.renderWaypointResults()}
      </div>
    `;
  }

  /**
   * The finale at 100%: the progress hat fades away and the Future Traveler,
   * drawn in the era the person last left him in (today when they never
   * changed it), lowers onto their head and his goggles light up because
   * they can see the future now. With reduced motion he is simply there.
   */
  async _suitUp() {
    if (this._suit) return;
    this._suit = "arriving";
    // the era setting (HAX_TRAVELER_ERA_KEY in hax-future-traveler-mark)
    const era = readPreference("hax.travelerEra", "now") || "now";
    try {
      const eras =
        await import("@haxtheweb/hax-network-bar/lib/hax-future-traveler.js");
      // his hover motions, the same ones he has in the network bar
      if (this.shadowRoot && eras.HaxFutureTravelerStyles.styleSheet) {
        this.shadowRoot.adoptedStyleSheets = [
          ...this.shadowRoot.adoptedStyleSheets,
          eras.HaxFutureTravelerStyles.styleSheet,
        ];
      }
      this._eras = eras;
      this._travelerEra = era;
      this._traveler = eras.futureTraveler(era);
    } catch {
      // without the art the hat simply stays
      this._suit = "";
      return;
    }
    const still =
      globalThis.matchMedia &&
      globalThis.matchMedia("(prefers-reduced-motion: reduce)").matches;
    clearTimeout(this._suitTimer);
    this._suitTimer = setTimeout(
      () => {
        this._suit = "on";
      },
      still ? 0 : 2200,
    );
  }

  /**
   * An easter egg once he is on their head and lit: hover him and he plays
   * his era's own hover motion, as he does in the network bar (today
   * remixes the eras a block at a time, then lands lit). With reduced
   * motion nothing moves; today's bulb still lights while hovered (CSS).
   */
  _travelerHover() {
    if (
      this._suit !== "on" ||
      this._stopRemix ||
      this._travelerEra !== "now" ||
      !this._eras ||
      (globalThis.matchMedia &&
        globalThis.matchMedia("(prefers-reduced-motion: reduce)").matches)
    ) {
      return;
    }
    this._stopRemix = this._eras.remixTraveler(
      (cells, tints) => {
        this._mix = cells;
        this._mixTints = tints;
      },
      () => {
        this._mix = null;
        this._stopRemix = null;
      },
    );
  }

  /** the pointer left him (or the dialog reset): back to his era */
  _travelerRest() {
    if (this._stopRemix) {
      this._stopRemix();
    }
    this._stopRemix = null;
    this._mix = null;
  }

  /**
   * Click him once he is lit and he plays the sound he made arriving,
   * as often as you like; the era he is in never changes from here.
   */
  _travelerChime() {
    if (this._suit === "on" && store.appEl && store.appEl.playSound) {
      store.appEl.playSound("success");
    }
  }

  /**
   * The progress hat on the person's saved character (their seed look when
   * nothing is saved), so the wait reads as theirs.
   */
  renderHatAvatar(progress) {
    const suit = this._traveler ? this._suit : "";
    return html`
      <div class="hat-avatar" data-suit="${suit}">
        ${
          suit !== "on"
            ? html`<app-hax-simple-hat-progress
                .progress="${progress}"
                .max="100"
              ></app-hax-simple-hat-progress>`
            : ""
        }
        ${
          suit
            ? html`<rpg-character
                seed="${this._userName()}"
                code="${this._avatarCode}"
                hat="none"
                width="120"
                height="150"
                aria-hidden="true"
              ></rpg-character>`
            : html`<rpg-character
                seed="${this._userName()}"
                code="${this._avatarCode}"
                width="120"
                height="150"
                aria-hidden="true"
              ></rpg-character>`
        }
        ${
          suit
            ? html`<div
                class="traveler ${suit === "on" ? "ft-host" : ""}"
                aria-hidden="true"
                @mouseenter="${this._travelerHover}"
                @mouseleave="${this._travelerRest}"
                @click="${this._travelerChime}"
              >
                ${
                  this._mix && this._eras
                    ? this._eras.futureTravelerMix(this._mix, this._mixTints)
                    : this._traveler
                }
              </div>`
            : ""
        }
      </div>
    `;
  }

  /**
   * The finish actions. While the site is being made they are already in
   * place but disabled, so the dialog keeps its size from step to step.
   */
  renderSuccessButtons(waiting = false) {
    return html`
      <div class="button-group">
        <button
          class="button button-secondary"
          @click="${this.closeModal}"
          ?disabled="${waiting}"
        >
          ${this.t.stayHere}
        </button>
        <button
          class="button button-primary go-to-site"
          @click="${this.goToSite}"
          ?disabled="${waiting}"
        >
          ${this.t.goToSite}
          <simple-icon-lite
            icon="icons:launch"
            aria-hidden="true"
          ></simple-icon-lite>
        </button>
      </div>
    `;
  }

  render() {
    return html`
      <web-dialog
        style="--dialog-width: ${this.currentStep === 1 ? "760px" : "440px"}"
        .open="${this.open}"
        center
        role="dialog"
        aria-label="${this._getDialogLabel()}"
        @open="${this._onDialogOpened}"
        @pointerdown="${this._onPersonActed}"
        @keydown="${this._onPersonActed}"
        @close="${(e) => {
          dialogClosedSound();
          this.handleModalClosed(e);
        }}"
      >
        <div class="modal-header hax-ui-dialog-titlebar">
          <h2 class="modal-title hax-ui-dialog-title">
            ${
              this.currentStep === 1
                ? this.t.createNewSite
                : this.currentStep === 2
                  ? this.t.creatingSiteEllipsis
                  : this.t.siteCreatedExclaim
            }
          </h2>
          <button
            class="close-button hax-ui-dialog-close"
            @click="${this.closeModal}"
            ?disabled="${this.isCreating}"
            aria-label="${this.t.closeModal}"
          >
            <simple-icon-lite icon="icons:close"></simple-icon-lite>
          </button>
        </div>

        <div class="modal-content">
          ${this.showConfetti ? html`<div class="confetti"></div>` : ""}
          ${this.renderStepIndicator()}
          ${
            this.currentStep > 1
              ? this.renderHatAvatar(
                  this.currentStep === 3 ? 100 : this.creationProgress,
                )
              : ""
          }
          ${
            this.currentStep === 1
              ? this.renderNamingStep()
              : this.currentStep === 2
                ? this.renderCreatingStep()
                : this.renderSuccessStep()
          }
        </div>
        ${
          this.currentStep === 1
            ? this.renderNamingButtons()
            : this.renderSuccessButtons(this.currentStep === 2)
        }
      </web-dialog>
    `;
  }
}

customElements.define(AppHaxSiteCreationModal.tag, AppHaxSiteCreationModal);
