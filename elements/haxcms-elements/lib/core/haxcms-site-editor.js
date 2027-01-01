/**
 * Copyright 2018 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { LitElement, html } from "lit";
import { I18NMixin } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";
import { focusFirstBlock, hasCaret } from "./utils/EditorFocus.js";
import { store } from "@haxtheweb/haxcms-elements/lib/core/haxcms-site-store.js";
import { autorun, toJS } from "mobx";
import "@haxtheweb/jwt-login/jwt-login.js";
import "@haxtheweb/h-a-x/h-a-x.js";
import "@haxtheweb/simple-modal/simple-modal.js";
import { enableServices } from "@haxtheweb/micro-frontend-registry/lib/microServices.js";
import { MicroFrontendRegistry } from "@haxtheweb/micro-frontend-registry/micro-frontend-registry.js";
import { HAXStore } from "@haxtheweb/hax-body/lib/hax-store.js";
import { normalizeEventPath } from "@haxtheweb/utils/lib/events.js";
import { DDDVariables } from "@haxtheweb/d-d-d/lib/DDDStyles.js";
import {
  haxcmsApiMessage,
  apiMessageParts,
  isHardDenial,
} from "./utils/HAXCMSApiMessages.js";
import {
  configureHAXCMSSiteApiRegistry,
  waitForHAXCMSSiteApiRegistryReady,
  haxcmsSiteApiRegistryLastError,
} from "./utils/haxcms-site-api-registry.js";
import { keepsOldAddresses } from "./utils/site-redirects.js";
import {
  startPageDraft,
  stopPageDraft,
  flushPageDraft,
  pageDraftDiffers,
  markPageDraftSaved,
  markPageDraftUnsaved,
  pageDraftSending,
  keepBodyOnReread,
  pageDraftReread,
  readPageDraft,
  clearPageDraft,
  keepPageDraftAgain,
  listSitePageDrafts,
  pageDraftsToResume,
  PAGE_DRAFT_RESUME_MAX,
  comparablePageHTML,
} from "./utils/HAXCMSPageDrafts.js";
import {
  drawnRegions,
  filledRegions,
  REGION_LABELS,
} from "./utils/site-regions.js";
import { findTagAttrValue } from "@haxtheweb/utils/lib/safe-html.js";
import {
  inPlaceField,
  SITE_DETAIL_OPERATIONS,
  IN_PLACE_FIELD_LABELS,
} from "./utils/HAXCMSInPlaceFields.js";

// how long a person has to stop typing before a question may take the keyboard
const TYPING_PAUSE_MS = 600;

// every value updateSiteDetails takes, by the name the backends use
const SITE_DETAIL_VALUE_KEYS = [
  "title",
  "description",
  "icon",
  "image",
  "imageAlt",
  "authorName",
  "authorImage",
  "logo",
  "license",
  "authorEmail",
  "authorSocialLink",
  "authorSocialLink2",
];

// where a site operation's saved value lives in site.json, outside the
// title, description and theme variables: { from: response key, in:
// metadata object (none: the manifest itself), key }
const SITE_DETAIL_PLACES = {
  setAuthorName: { from: "authorName", in: "author", key: "name" },
  setAuthorImage: { from: "authorImage", in: "author", key: "image" },
  setAuthorEmail: { from: "authorEmail", in: "author", key: "email" },
  setAuthorSocialLink: {
    from: "authorSocialLink",
    in: "author",
    key: "socialLink",
  },
  setAuthorSocialLink2: {
    from: "authorSocialLink2",
    in: "author",
    key: "socialLink2",
  },
  setLogo: { from: "logo", in: "site", key: "logo" },
  setLicense: { from: "license", key: "license" },
};
import { ensureItemPageBreak } from "./utils/page-content-html.js";
import { reportPageCheckFromHtml } from "./utils/haxcms-page-check-report.js";

const RESCAN_AFTER_MS = 20000;

/**
 * `haxcms-site-editor`
 * `haxcms editor element that provides all editing capabilities`
 *
 * @demo demo/index.html
 */

class HAXCMSSiteEditor extends I18NMixin(LitElement) {
  /**
   * Store the tag name to make it easier to obtain directly.
   */
  static get tag() {
    return "haxcms-site-editor";
  }

  constructor() {
    super();
    this.t = this.t || {};
    this.t = {
      ...this.t,
      sessionExpired: "Session expired, please log in again",
      userDataEndpointUnavailable: "User data endpoint is not available.",
      addingPagesDisabled: "Adding pages is disabled for this site",
      finished: "finished!",
      invalidDocxResponse: "Invalid response from DOCX import.",
      createItemEndpointUnavailable: "Create item endpoint is not available.",
      deleteDisabled: "Delete is disabled for this site",
      unableToDeleteMissingId: "Unable to delete page: missing page id",
      deleteItemEndpointUnavailable: "Delete item endpoint is not available.",
      revisionRestoredLatest:
        "Restored. It is the latest version now; the one it replaced stays in Page history.",
      unableToSaveMissingSite: "Unable to save page: missing site context",
      pageSaveEndpointUnavailable: "Page save endpoint is not available.",
      outlineOperationsDisabled:
        "Outline operations are disabled for this site",
      unableToCompleteMissingId:
        "Unable to complete operation: missing page id",
      unableToCompleteMissingOperation:
        "Unable to complete operation: missing operation",
      itemUpdateEndpointUnavailable: "Item update endpoint is not available.",
      inPlaceSaved: "{field} saved",
      inPlaceRefused: "That value cannot be changed in place.",
      inPlaceWhileEditing:
        "Save or cancel your page edits first, then change this in place.",
      inPlaceFieldSiteTitle: "Site title",
      inPlaceFieldSiteDescription: "Site description",
      inPlaceFieldPageTitle: "Page title",
      inPlaceFieldPageDescription: "Page description",
      inPlaceFieldSiteIcon: "Site icon",
      inPlaceFieldPageIcon: "Page icon",
      inPlaceFieldPageImage: "Page image",
      inPlaceFieldBanner: "Banner",
      inPlaceFieldBannerAlt: "Banner alt text",
      inPlaceFieldAuthorName: "Author name",
      inPlaceFieldAuthorImage: "Author image",
      inPlaceFieldLogo: "Logo",
      inPlaceFieldLicense: "License",
      inPlaceFieldAuthorEmail: "Author email",
      inPlaceFieldAuthorSocialLink: "Social link",
      inPlaceFieldAuthorSocialLink2: "Second social link",
      inPlaceFieldPageTags: "Page tags",
      siteDetailsEndpointUnavailable:
        "Site details update endpoint is not available.",
      unableToCompleteOperation: "Unable to complete operation",
      outlineSaveEndpointUnavailable: "Outline save endpoint is not available.",
      siteSaveEndpointUnavailable: "Site save endpoint is not available.",
      slugNormalizationEndpointUnavailable:
        "Slug normalization endpoint is not available.",
      slugNormalizationCompleted: "Slug normalization completed.",
      slugNormalizationFailed: "Slug normalization failed.",
      seoSaveEndpointUnavailable: "SEO save endpoint is not available.",
      appearanceSaveEndpointUnavailable:
        "Appearance save endpoint is not available.",
      platformSettingsSaveEndpointUnavailable:
        "Platform settings save endpoint is not available.",
      editorSettingsSaveEndpointUnavailable:
        "Editor settings save endpoint is not available.",
      editorSettingsInvalid: "Editor settings are invalid.",
      blocksSaveEndpointUnavailable: "Blocks save endpoint is not available.",
      contentReplaceEndpointUnavailable:
        "Content replace endpoint is not available.",
      contentSearchEndpointUnavailable:
        "Content search endpoint is not available.",
      useUploadWorkflow: "Use the existing upload workflow to process files.",
      requestFailed: "Request failed",
      operationFailed: "Operation failed",
      pageDeletedSelecting: "Page deleted: {title}",
      createdOpenToEdit: "Created {title} — open it to edit",
      page: "page",
      unsavedEditsWaiting: "Unsaved edits to {title} are kept in this browser.",
      unsavedEditsWaitingMany:
        "{count} pages have unsaved edits kept in this browser. Pick one to keep editing.",
      resumeEditing: "Resume editing",
      discardKeptEdits: "Discard edits",
      keepKeptEdits: "Keep them",
      discardKeptEditsTitle: "Discard unsaved edits?",
      discardKeptEditsMessage:
        "The edits this browser kept for {title} will be removed. The saved page stays as it is.",
      keptEditsDiscarded: "Discarded the unsaved edits to {title}",
      aPreviousPage: "a previous page",
      restoredUnsavedEdits: "Restored unsaved edits to {title}",
      thisPage: "this page",
      restoreDraftTitle: "Restore unsaved edits?",
      restoreDraftMessage:
        "This browser kept edits to {title} from {time} that were never saved. Restore them to keep editing, or keep the saved version.",
      restoreDraftNewer: "The saved page has changed since then.",
      restoreDraftConfirm: "Restore edits",
      restoreDraftCancel: "Keep saved version",
      connectionLost:
        "Lost the connection to the server, so this was not saved. Your edits are kept in this browser.",
      reconnect: "Reconnect",
      pageNotSaved:
        "This page was not saved: the server could not save it. Your edits are kept in this browser.",
      pageNotSavedReason:
        "This page was not saved: {reason} Your edits are kept in this browser.",
      oldAddressKept: "{message}. The old address will keep working.",
      oldAddressesKept: "{message}. The old addresses will keep working.",
      pageSaved: "Page saved",
      outlineSaved: "Outline saved",
      saveTimedOut:
        "Saving timed out: the server did not answer. Your changes are kept here, but the server may still finish saving them.",
      operationCompleted: "Changes saved",
      pageLocked: "Page locked",
      pageUnlocked: "Page unlocked",
      pagePublished: "Page published",
      pageUnpublished: "Page unpublished",
      pageHiddenInMenu: "Page hidden from the menu",
      pageShownInMenu: "Page shown in the menu",
      pageDetailsSaved: "Page details saved",
      siteDetailsSaved: "Site details saved",
      unableToCompleteOperationStatus:
        "Unable to complete operation ({status})",
      normalizedPageSlugs: "Normalized {count} page slugs",
      createdTitle: "Page created: {title}",
      createdPages: "{count} pages created",
      pageMovedUp: "Page moved up",
      pageMovedDown: "Page moved down",
      pageMovedIn: "Page moved in a level",
      pageMovedOut: "Page moved out a level",
      pageMoved: "Page moved",
      processing: "Processing",
      regionsNotShown:
        "{theme} doesn't show these regions: {regions}. What is in them is kept, and shows again in a theme that has them.",
      seeRegions: "See regions",
    };
    this.registerLocalization({
      context: this,
      localesPath:
        new URL("../../locales/haxcms-site-editor.en.json", import.meta.url)
          .href + "/../",
    });
    this.__disposer = [];
    this.__lastContentDashboardOperation = "search";
    this.__lastContentSearchQuery = "";
    this.__refreshRetryCounts = {};
    this.__maxRefreshRetries = 2;
    // How long (ms) a site admin save may take before it is reported as
    // failed: the outline save's request is aborted after this long, and any
    // admin save waiting on a token refresh gives up after this long. Large
    // outlines rewrite many files, so this is generous; tests lower it.
    this.saveTimeout = 60000;
    // admin saves waiting on a token refresh: request target -> give up
    this.__refreshWaitingSaves = new Map();
    // the page whose unsaved edits are being kept in this browser
    this.__draftKey = null;
    // edits kept earlier whose question is still to be asked
    this.__unaskedDraft = null;
    // the page being edited because its unsaved edits were picked to resume
    this.__resumedDraftId = null;
    this.method = "POST";
    this.editMode = false;
    this.getUserDataHeaders = {};
    globalThis.SimpleModal.requestAvailability();
    this.__setupDisposers();
  }
  __setupDisposers() {
    if (this.__disposer && this.__disposer.length > 0) {
      return;
    }
    this.__disposer = [];
    this.__disposer.push(
      autorun((_reaction) => {
        const _mobx_val_0 = toJS(store.editMode);
        const _mobx_val_1 = toJS(HAXStore.activeHaxBody);
        const _mobx_val_2 = toJS(store.activeItemContent);
        Promise.resolve().then(() => {
          const entering = _mobx_val_0 && !this.editMode;
          const leaving = !_mobx_val_0 && this.editMode;
          // keep the viewer content on screen until the editable copy has
          // rendered; must start before editMode flips h-a-x to visible
          if (entering && _mobx_val_1) {
            this.__startEditModeReveal();
          } else if (!_mobx_val_0) {
            this.__finishEditModeReveal();
          }
          this.editMode = _mobx_val_0;
          // force import on editMode enabled
          if (this.editMode && _mobx_val_1) {
            this._readPageIntoBody(
              HAXStore.activeHaxBody,
              _mobx_val_2,
              entering,
            );
            // keep a copy of unsaved edits in this browser, and offer back
            // one kept earlier (haxtheweb/issues#1306)
            this._startPageDraft(HAXStore.activeHaxBody);
          } else if (!this.editMode) {
            stopPageDraft();
            this.__draftKey = null;
            // this page was reached from the list of pages with unsaved
            // edits: now that it is done with, say which others still wait.
            // Only on really leaving edit mode: this also runs for content
            // that loads while a page is not being edited.
            if (leaving && this.__resumedDraftId) {
              const doneId = this.__resumedDraftId;
              this.__resumedDraftId = null;
              clearTimeout(this.__moreDraftsTimer);
              this.__moreDraftsTimer = setTimeout(
                () => this._notePageDrafts(doneId),
                4000,
              );
            }
          }
        });
      }),
    );
    this.__disposer.push(
      autorun((_reaction) => {
        const _mobx_val_0 = toJS(store.manifest);
        Promise.resolve().then(() => {
          this.manifest = _mobx_val_0;
        });
      }),
    );
    // Sync activeItem directly from store via MobX for proper state management
    this.__disposer.push(
      autorun((_reaction) => {
        const _mobx_val_0 = toJS(store.activeItem);
        Promise.resolve().then(() => {
          this.activeItem = _mobx_val_0;
        });
      }),
    );
    this.__disposer.push(
      autorun((_reaction) => {
        const _mobx_val_0 = toJS(store.platformConfig);
        Promise.resolve().then(() => {
          HAXStore.platformConfig = _mobx_val_0;
          // not observable on purpose (settings screens hold unsaved picks
          // made from it), so say it changed: the text toolbar rebuilds
          globalThis.dispatchEvent(
            new CustomEvent("hax-platform-config-changed"),
          );
          // blocks are marked restricted when they register; a Blocks save
          // now applies without a page reload (haxtheweb/issues#3542 E2),
          // so mark them again against the saved list
          const gizmos = Array.isArray(HAXStore.gizmoList)
            ? HAXStore.gizmoList
            : [];
          gizmos.forEach((gizmo) => {
            if (
              !gizmo ||
              !gizmo.tag ||
              typeof HAXStore.platformAllows !== "function"
            ) {
              return;
            }
            gizmo.platformRestricted = !(
              HAXStore.platformAllows(gizmo.tag) ||
              (HAXStore.requiredPrimitives &&
                HAXStore.requiredPrimitives.has(gizmo.tag)) ||
              (gizmo.tag === "site-view" && HAXStore.platformAllows("views"))
            );
          });
        });
      }),
    );
  }
  /**
   * Page content goes into the editor. Every read of the page comes here,
   * from the store and from the page being drawn.
   * @param {HTMLElement} body
   * @param {string} content
   * @param {boolean} opening the page is not being edited yet
   */
  _readPageIntoBody(body, content, opening) {
    if (opening || !this._keepWhatWasTyped(body, content)) {
      body.importContent(content);
      if (!opening) {
        // what was read is what is saved, not an edit
        body.addEventListener(
          "hax-body-content-ready",
          () => pageDraftReread(body),
          { once: true },
        );
      }
    }
    this.__editedContent = content;
    this.__editedBody = body;
  }
  /**
   * The page being edited was read again. After a save this happens a few
   * times, up to a second or more after Edit was pressed again: importing it
   * then wiped whatever was typed in the meantime.
   * @param {HTMLElement} body
   * @param {string} content the page as read now
   * @returns {boolean} true when the body stays as it is
   */
  _keepWhatWasTyped(body, content) {
    // a revision was restored: it replaces the page, edits included
    if (this.__replaceEdits) {
      this.__replaceEdits = false;
      return false;
    }
    // another editor, or one with nothing in it, has nothing to keep
    if (
      this.__editedBody !== body ||
      (!this._bodyImporting(body) && body.children.length === 0)
    ) {
      return false;
    }
    const item = toJS(store.activeItem);
    if (
      !item ||
      !item.id ||
      this.__draftKey !== `${this._siteName()}|${item.id}`
    ) {
      return false;
    }
    // the content can still be the page before this one
    const idOf = (html) => {
      const found = /<page-break[^>]*\sitem-id="([^"]*)"/.exec(html || "");
      return found ? found[1] : String(item.id);
    };
    if (
      idOf(content) !== String(item.id) ||
      idOf(this.__editedContent) !== String(item.id)
    ) {
      return false;
    }
    // the very page it was given last: putting it in again only drops the
    // caret and what was typed
    if (
      content !== this.__editedContent &&
      (this._bodyImporting(body) ||
        !keepBodyOnReread(body, content, this.__editedContent))
    ) {
      return false;
    }
    // "keep editing" puts the selection back after an import; none came
    if (this._contentReadyHandler) {
      body.removeEventListener(
        "hax-body-content-ready",
        this._contentReadyHandler,
      );
      this._contentReadyHandler = null;
      this._restoreActiveIndex = null;
      this._restoreKeepEditMode = false;
    }
    return true;
  }
  /**
   * Resolves once the editable copy of the page has rendered after edit mode
   * was turned on, so a theme can hide its viewer content in the same frame
   * the editor appears instead of showing an empty page while content is
   * imported (haxtheweb/issues#3263). Resolves right away when no import is
   * on its way.
   * @returns {Promise}
   */
  whenEditModeReady() {
    if (!this.__editModeReveal) {
      const body = HAXStore.activeHaxBody;
      const importing =
        body && body._contentState && body._contentState.getState("importing");
      // our store autorun has not run yet (it will import), or an import
      // is already running
      if (body && store.editMode && (!this.editMode || importing)) {
        this.__startEditModeReveal();
      } else {
        return Promise.resolve();
      }
    }
    return this.__editModeReveal.promise;
  }
  __startEditModeReveal() {
    if (this.__editModeReveal) {
      return this.__editModeReveal;
    }
    const body = HAXStore.activeHaxBody;
    const hax = this.querySelector("h-a-x");
    let resolve;
    const promise = new Promise((r) => {
      resolve = r;
    });
    const reveal = { promise: promise, resolve: resolve, body: body };
    this.__editModeReveal = reveal;
    if (hax) {
      hax.classList.add("haxcms-edit-mode-pending");
      // not shown yet, so keep it out of focus order and the a11y tree
      hax.setAttribute("inert", "");
    }
    // import done: hooks ran and nodes are upgraded. Let the blocks the
    // visitor can already see finish rendering in the hidden copy, then swap
    // on the next frame so the editable state applied in that frame lands
    // with it
    reveal.onReady = () => {
      this.__settleEditableCopy(reveal.body).then(() => {
        requestAnimationFrame(() => {
          if (this.__editModeReveal === reveal) {
            this.__finishEditModeReveal();
          }
        });
      });
    };
    if (body && body.addEventListener) {
      body.addEventListener("hax-body-content-ready", reveal.onReady, {
        once: true,
      });
    }
    // never leave someone looking at the viewer if an import fails or stalls
    reveal.timer = setTimeout(() => {
      if (this.__editModeReveal === reveal) {
        this.__finishEditModeReveal();
      }
    }, 2000);
    return reveal;
  }
  /**
   * Blocks that render lazily (IntersectionObserverMixin, e.g.
   * video-player) only draw a placeholder until their observer
   * fires, which takes at least IODelay (100ms) after they are on screen.
   * The editable copy is hidden until the swap, so without this every such
   * block the visitor was looking at showed as an empty box (white in light
   * mode) for a few frames after the swap (haxtheweb/issues#3263).
   * Any block whose counterpart in the viewer copy is already rendered is
   * rendered now, while hidden, and the swap waits for it (bounded).
   * @param {HTMLElement} body the hax-body being revealed
   * @returns {Promise}
   */
  __settleEditableCopy(body) {
    const viewer = this.appElement;
    if (!body || !viewer || typeof viewer.querySelectorAll !== "function") {
      return Promise.resolve();
    }
    const waits = [];
    const seen = {};
    const nodes = body.querySelectorAll("*");
    for (let i = 0; i < nodes.length; i++) {
      const tag = nodes[i].tagName.toLowerCase();
      if (seen[tag] || !tag.includes("-")) {
        continue;
      }
      seen[tag] = true;
      const editable = body.querySelectorAll(tag);
      const viewed = viewer.querySelectorAll(tag);
      // pair blocks by position; when the copies differ we can't know which
      // block is which, so leave that tag to its observer
      if (editable.length !== viewed.length) {
        continue;
      }
      for (let j = 0; j < editable.length; j++) {
        const el = editable[j];
        if (
          el.elementVisible === false &&
          viewed[j].elementVisible === true &&
          el.IORemoveOnVisible !== false
        ) {
          // same as the observer reaching its limit with IORemoveOnVisible
          if (el.intersectionObserver) {
            el.intersectionObserver.disconnect();
          }
          el.elementVisible = true;
          if (el.updateComplete) {
            waits.push(this.__whenRendered(el, 0));
          }
        }
      }
    }
    // top level blocks still rendering (page-break loads its editing band
    // when edit mode starts and reports it through updateComplete)
    const blocks = body.children;
    for (let i = 0; i < blocks.length; i++) {
      if (blocks[i].updateComplete) {
        waits.push(blocks[i].updateComplete.catch(() => {}));
      }
    }
    // never hold the viewer on screen for long waiting on one block
    return Promise.race([
      Promise.all(waits),
      new Promise((resolve) => {
        setTimeout(resolve, 500);
      }),
    ]);
  }
  /**
   * Resolves once a Lit element and the Lit elements it rendered (a few
   * levels into shadow roots, e.g. video-player > a11y-media-player) have
   * finished updating.
   */
  async __whenRendered(el, depth) {
    try {
      await el.updateComplete;
      // media players (a11y-media-player) only lay out and paint their
      // poster once the media's metadata is in; until then they draw an
      // empty light box. The viewer copy already loaded it, so this is
      // normally a cache hit.
      const media = el.querySelectorAll(":scope > video, :scope > audio");
      const loads = [];
      for (let i = 0; i < media.length; i++) {
        if (media[i].readyState === 0 && media[i].preload !== "none") {
          loads.push(
            new Promise((resolve) => {
              media[i].addEventListener("loadedmetadata", resolve, {
                once: true,
              });
              media[i].addEventListener("error", resolve, { once: true });
            }),
          );
        }
      }
      if (loads.length) {
        await Promise.all(loads);
      }
      // the transcript / caption layout (flex-layout) follows the cues, so
      // wait for caption tracks that are loading as well
      const tracks = [];
      for (let i = 0; i < media.length; i++) {
        const list = media[i].querySelectorAll("track");
        for (let j = 0; j < list.length; j++) {
          const track = list[j];
          if (
            track.readyState < 2 &&
            track.track &&
            track.track.mode !== "disabled"
          ) {
            tracks.push(
              new Promise((resolve) => {
                track.addEventListener("load", resolve, { once: true });
                track.addEventListener("error", resolve, { once: true });
              }),
            );
          }
        }
      }
      if (tracks.length) {
        await Promise.all(tracks);
      }
      if (loads.length || tracks.length) {
        // let the player render what the media / cues changed
        await new Promise((resolve) => {
          setTimeout(resolve, 0);
        });
        await el.updateComplete;
      }
    } catch {
      return;
    }
    if (depth >= 3 || !el.shadowRoot) {
      return;
    }
    const inner = el.shadowRoot.querySelectorAll("*");
    const waits = [];
    for (let i = 0; i < inner.length; i++) {
      if (inner[i].updateComplete) {
        waits.push(this.__whenRendered(inner[i], depth + 1));
      }
    }
    await Promise.all(waits);
  }
  __finishEditModeReveal() {
    const reveal = this.__editModeReveal;
    if (!reveal) {
      return;
    }
    this.__editModeReveal = null;
    clearTimeout(reveal.timer);
    if (reveal.body && reveal.body.removeEventListener) {
      reveal.body.removeEventListener("hax-body-content-ready", reveal.onReady);
    }
    const hax = this.querySelector("h-a-x");
    if (hax) {
      hax.classList.remove("haxcms-edit-mode-pending");
      hax.removeAttribute("inert");
    }
    reveal.resolve();
  }
  __disposeDisposers() {
    if (this.__disposer && this.__disposer.length > 0) {
      for (let i in this.__disposer) {
        const disposer = this.__disposer[i];
        if (typeof disposer === "function") {
          disposer();
        } else if (disposer && typeof disposer.dispose === "function") {
          disposer.dispose();
        }
      }
    }
    this.__disposer = [];
  }
  // render function
  render() {
    return html`
      <style>
        haxcms-site-editor {
          display: block;
        }
        haxcms-site-editor[edit-mode] #editbutton {
          width: 100%;
          z-index: 100;
          right: 0;
          bottom: 0;
          border-radius: 0;
          height: 80px;
          margin: 0;
          padding: 8px;
          background-color: lightblue !important;
        }
        h-a-x {
          margin: auto;
          display: none;
        }
        haxcms-site-editor[edit-mode] h-a-x {
          display: block;
        }
        /* entering edit mode: the editable copy lays out at full width but
           takes no space and is not shown until it has rendered, then it
           swaps with the viewer content in one frame. Hidden with opacity
           (not inherited), never visibility: visibility is inherited, so
           blocks with transition: all (a11y-media-player) would animate
           hidden -> visible and paint only their empty light background
           for the first frame after the swap (haxtheweb/issues#3263) */
        haxcms-site-editor[edit-mode] h-a-x.haxcms-edit-mode-pending {
          opacity: 0;
          height: 0;
          overflow: hidden;
          pointer-events: none;
        }
      </style>
      <h-a-x
        id="hax"
        in-place
        element-align="left"
        offset-margin="calc(64px + var(--haxcms-top-offset, 0px)) 0 0 0"
        hide-panel-ops="hide-panel-ops"
        hide-toolbar="hide-toolbar"
      ></h-a-x>
    `;
  }

  static get properties() {
    return {
      getUserDataPath: {
        type: String,
        attribute: "get-user-data-path",
      },
      getUserDataHeaders: {
        type: Object,
      },

      /**
       * Allow method to be overridden, useful in local testing
       */
      method: {
        type: String,
      },

      /**
       * JSON Web token, it'll come from a global call if it's available
       */
      jwt: {
        type: String,
      },

      appendTarget: {
        type: Object,
      },
      appElement: {
        type: Object,
      },

      /**
       * appStore object from backend
       */
      appStore: {
        type: Object,
      },

      /**
       * if the node is in an edit state or not
       */
      editMode: {
        type: Boolean,
        reflect: true,
        attribute: "edit-mode",
      },
      /**
       * Active item of the node being worked on, JSON outline schema item format
       */
      activeItem: {
        type: Object,
      },

      /**
       * Outline of items in json outline schema format
       */
      manifest: {
        type: Object,
      },
    };
  }

  __deleteNodeResponseChanged(e) {
    // show message
    if (e.detail.value && e.detail.value.data && e.detail.value.data.title) {
      store.toast(
        this.t.pageDeletedSelecting.replace(
          "{title}",
          () => e.detail.value.data.title,
        ),
        4000,
      );
      store.playSound("coin");
    }
  }

  __createNodeResponseChanged(e) {
    // sanity check we have a slug, move to this page that we just made
    if (e.detail.value && e.detail.value.data && e.detail.value.data.slug) {
      const keepOpen = !!e.detail.keepOpen;
      setTimeout(() => {
        store.playSound("coin");
        const node = e.detail.value.data;
        // keepOpen (the site admin's add area) stays on the current page
        if (!keepOpen) {
          globalThis.history.pushState({}, null, node.slug);
          globalThis.dispatchEvent(new PopStateEvent("popstate"));
        }
        // an import answers with the last of the pages it made
        const count = Number(e.detail.count) || 1;
        store.toast(
          count > 1
            ? this.t.createdPages.replace("{count}", () => String(count))
            : this.t.createdTitle.replace("{title}", () => node.title),
          4000,
          {
            hat: "random",
            tone: "success",
          },
        );

        // Auto-enter edit mode if this page was created by a Merlin program.
        // Wait until the store has actually adopted the new page as the
        // active item before flipping editMode on; otherwise the editMode
        // autorun imports the previous page's content into the HAX body and
        // the eventual save writes to the duplication source instead of the
        // new page. See haxtheweb/issues#938.
        if (this._merlinCreated) {
          this._autoEnterEditModeForCreatedNode(node);
        }
      }, 900);
    }
  }
  /**
   * Wait until the store has adopted the just-created page as the active
   * item AND its content (with the correct <page-break item-id>) has loaded
   * before entering edit mode. Replaces a fixed-time delay that raced with
   * the manifest refresh + router re-resolve + page-content fetch.
   *
   * Why the page-break id check: the HAX body is saved by serializing its
   * children, the first of which is <page-break item-id="X">. The backend
   * saveNode resolves the target page from that item-id, OVERRIDING the
   * payload node.id. If editMode engages while store.activeItemContent still
   * holds the PREVIOUS page's content (whose page-break points at the
   * duplication source / parent), the body inherits the wrong item-id and
   * the save silently writes to the wrong page, then redirects to that
   * page's slug. Verifying the content's page-break matches the new node
   * before engaging edit mode closes the race for both duplicate and child
   * creates.
   *
   * A self-disposing autorun fires once activeItem.id and the content's
   * page-break item-id both match the new node. A safety timeout bails out
   * (leaving edit to the user) if the store never catches up, rather than
   * risk editing the wrong page.
   */
  _autoEnterEditModeForCreatedNode(node) {
    if (!node || !node.id) {
      this._merlinCreated = false;
      return;
    }
    this._enterEditModeOnPage(node.id, {
      done: () => {
        this._merlinCreated = false;
      },
      // the user can open the new page and edit manually
      giveUp: () => {
        this._merlinCreated = false;
        store.toast(
          this.t.createdOpenToEdit.replace(
            "{title}",
            () => node.title || this.t.page,
          ),
          4000,
          {
            hat: "random",
            tone: "success",
          },
        );
      },
    });
  }
  /** A page is on its way to being opened in the editor */
  get isOpeningEditor() {
    return !!this.__autoEditDisposer;
  }
  /**
   * Enter edit mode once a page is the one on screen: the store has
   * adopted it as active AND the content loaded is its own. One at a time:
   * asking for another page drops the wait for the last.
   * @param {string} itemId
   * @param {Object} [hooks]
   * @param {Function} [hooks.done] edit mode was entered
   * @param {Function} [hooks.giveUp] the page never arrived (10 seconds)
   */
  _enterEditModeOnPage(itemId, { done, giveUp } = {}) {
    // tear down any prior pending auto-edit reaction so repeated requests
    // don't stack reactions against different nodes
    if (this.__autoEditDisposer) {
      this.__autoEditDisposer();
      this.__autoEditDisposer = null;
    }
    if (this.__autoEditSafetyTimer) {
      clearTimeout(this.__autoEditSafetyTimer);
      this.__autoEditSafetyTimer = null;
    }
    const targetId = String(itemId);
    const finish = () => {
      store.editMode = true;
      if (this.__autoEditDisposer) {
        this.__autoEditDisposer();
        this.__autoEditDisposer = null;
      }
      if (this.__autoEditSafetyTimer) {
        clearTimeout(this.__autoEditSafetyTimer);
        this.__autoEditSafetyTimer = null;
      }
      if (done) {
        done();
      }
    };
    // fire once the store has adopted the page as active AND the
    // content loaded for it (page-break item-id matches). Checking the
    // page-break id — not just "content non-empty" — is what prevents
    // importing the previous page's content (and its page-break) into
    // the HAX body, which would route the save to the wrong page.
    // the page can already be the one on screen, in which case the
    // reaction below matches on its first run, before autorun has handed
    // back the disposer finish() needs: finish once it has
    let arrived = false;
    let watching = false;
    this.__autoEditDisposer = autorun(() => {
      const activeItem = toJS(store.activeItem);
      const content = toJS(store.activeItemContent);
      if (
        !arrived &&
        activeItem &&
        String(activeItem.id) === targetId &&
        this._extractPageBreakItemId(content) === targetId
      ) {
        arrived = true;
        if (watching) {
          finish();
        }
      }
    });
    watching = true;
    if (arrived) {
      finish();
    }
    // safety net: if the store hasn't adopted the page + content in
    // time, abandon auto-edit rather than risk editing the wrong page.
    this.__autoEditSafetyTimer = setTimeout(() => {
      if (!this.__autoEditDisposer) {
        return;
      }
      this.__autoEditDisposer();
      this.__autoEditDisposer = null;
      this.__autoEditSafetyTimer = null;
      if (giveUp) {
        giveUp();
      }
    }, 10000);
  }
  /**
   * Extract the item-id from the first <page-break> in an HTML content
   * string. Used by _autoEnterEditModeForCreatedNode to verify the loaded
   * content actually belongs to the just-created page before editing.
   * Returns null if there's no page-break or no item-id.
   */
  _extractPageBreakItemId(content) {
    if (typeof content !== "string" || content === "") {
      return null;
    }
    const itemId = findTagAttrValue(content, "page-break", "item-id");
    return itemId !== null ? String(itemId) : null;
  }

  _handleUserDataResponse(e) {
    if (e.detail.response && e.detail.response.data) {
      store.userData = e.detail.response.data;
      this.dispatchEvent(
        new CustomEvent("haxcms-user-data-updated", {
          composed: true,
          bubbles: true,
          cancelable: false,
          detail: e.detail.response.data,
        }),
      );
    }
  }
  _handleContentSearchResponse(e) {
    const response = e.detail && e.detail.response ? e.detail.response : {};
    const responseData =
      response.data && typeof response.data === "object" ? response.data : {};
    const responseOperation =
      typeof responseData.operation === "string"
        ? responseData.operation.toLowerCase().trim()
        : "";
    const operation =
      responseOperation || this.__lastContentDashboardOperation || "search";
    let query = this.__lastContentSearchQuery
      ? String(this.__lastContentSearchQuery)
      : "";
    if (responseData && typeof responseData.query === "string") {
      query = responseData.query;
    }
    if (operation === "replace") {
      globalThis.dispatchEvent(
        new CustomEvent("haxcms-content-dashboard-replace-results", {
          bubbles: true,
          composed: true,
          cancelable: true,
          detail: {
            operation,
            query,
            data: responseData,
            raw: response,
          },
        }),
      );
      return;
    }
    let results = [];
    if (responseData && Array.isArray(responseData.results)) {
      results = responseData.results;
    } else if (responseData && Array.isArray(responseData.matches)) {
      results = responseData.matches;
    } else if (Array.isArray(response.matches)) {
      results = response.matches;
    } else if (response.data && Array.isArray(response.data)) {
      results = response.data;
    }
    const matchIds = [];
    results.forEach((result) => {
      if (typeof result === "string") {
        matchIds.push(result);
      } else if (result && typeof result === "object") {
        if (typeof result.id === "string") {
          matchIds.push(result.id);
        } else if (typeof result.id === "number") {
          matchIds.push(String(result.id));
        }
      }
    });
    const uniqueMatchIds = [...new Set(matchIds)];
    if (uniqueMatchIds.length === 0 && Array.isArray(results)) {
      results.forEach((result) => {
        if (typeof result === "string") {
          uniqueMatchIds.push(result);
        }
      });
    }
    globalThis.dispatchEvent(
      new CustomEvent("haxcms-content-dashboard-search-results", {
        bubbles: true,
        composed: true,
        cancelable: true,
        detail: {
          query,
          matches: uniqueMatchIds,
          results,
          raw: response,
        },
      }),
    );
  }
  _getRefreshRetryKey(target) {
    if (target && target.id) {
      return target.id;
    }
    return "unknown-request";
  }
  _incrementRefreshRetryCount(target) {
    const retryKey = this._getRefreshRetryKey(target);
    if (!this.__refreshRetryCounts[retryKey]) {
      this.__refreshRetryCounts[retryKey] = 0;
    }
    this.__refreshRetryCounts[retryKey] += 1;
    return {
      retryKey,
      retryCount: this.__refreshRetryCounts[retryKey],
    };
  }
  _clearRefreshRetryCount(targetOrKey) {
    let retryKey = targetOrKey;
    if (targetOrKey && typeof targetOrKey === "object") {
      retryKey = this._getRefreshRetryKey(targetOrKey);
    }
    if (this.__refreshRetryCounts[retryKey]) {
      delete this.__refreshRetryCounts[retryKey];
    }
  }
  _clearAllRefreshRetryCounts() {
    this.__refreshRetryCounts = {};
  }
  _resetRefreshRetryCountFromResponse(e) {
    let target = e && e.detail && e.detail.target ? e.detail.target : null;
    if (!target && e && typeof e.composedPath === "function") {
      const path = normalizeEventPath(e);
      target = path && path.length > 0 ? path[0] : null;
    }
    if (target) {
      this._clearRefreshRetryCount(target);
    }
  }
  _responseStatusCode(response) {
    if (!response || typeof response !== "object") {
      return 0;
    }
    if (typeof response.status === "number") {
      return response.status;
    }
    if (typeof response.status === "string") {
      const parsed = parseInt(response.status, 10);
      return Number.isNaN(parsed) ? 0 : parsed;
    }
    return 0;
  }
  _responseStatusText(response, fallbackMessage = this.t.requestFailed) {
    if (!response || typeof response !== "object") {
      return fallbackMessage;
    }
    // the backend's message (translated by its code when possible) is more
    // useful than an HTTP reason phrase like "Bad Request" (issues#3157)
    const apiText = haxcmsApiMessage(response, "");
    if (apiText !== "") {
      return apiText;
    }
    if (
      typeof response.statusText === "string" &&
      response.statusText.trim() !== ""
    ) {
      return response.statusText.trim();
    }
    return fallbackMessage;
  }
  _isSuccessfulResponse(response) {
    const status = this._responseStatusCode(response);
    return status === 0 || (status >= 200 && status < 300);
  }
  /**
   * What a page detail change did, in words, when its caller didn't say:
   * "Page unlocked" rather than "Operation completed!".
   * @param {Object} detail the haxcms-save-node-details detail
   */
  _nodeDetailMessage(detail) {
    const d = detail && typeof detail === "object" ? detail : {};
    const value = (key) => (key in d ? d[key] : d.value);
    switch (d.operation) {
      case "setLocked":
        return value("locked") ? this.t.pageLocked : this.t.pageUnlocked;
      case "setPublished":
        return value("published") === false
          ? this.t.pageUnpublished
          : this.t.pagePublished;
      case "setHideInMenu":
        return value("hideInMenu")
          ? this.t.pageHiddenInMenu
          : this.t.pageShownInMenu;
      case "moveUp":
        return this.t.pageMovedUp;
      case "moveDown":
        return this.t.pageMovedDown;
      case "indent":
        return this.t.pageMovedIn;
      case "outdent":
        return this.t.pageMovedOut;
      case "setParent":
        return this.t.pageMoved;
      default:
        return this.t.pageDetailsSaved;
    }
  }
  _siteName() {
    if (
      this.manifest &&
      this.manifest.metadata &&
      this.manifest.metadata.site &&
      this.manifest.metadata.site.name
    ) {
      return String(this.manifest.metadata.site.name);
    }
    return "";
  }
  _buildRequestTarget(
    requestId = "site-request",
    body = {},
    requestExecutor,
    extraHeaders = {},
  ) {
    const defaultHeaders =
      extraHeaders && typeof extraHeaders === "object"
        ? Object.assign({}, extraHeaders)
        : {};
    const target = {
      id: requestId,
      body: body && typeof body === "object" ? body : {},
      headers: defaultHeaders,
    };
    target.generateRequest = async () => {
      target.headers = Object.assign({}, defaultHeaders);
      if (this.jwt) {
        target.headers.Authorization = `Bearer ${this.jwt}`;
      }
      if (typeof requestExecutor === "function") {
        return requestExecutor(target);
      }
      return null;
    };
    return target;
  }
  _emitRequestError(
    target,
    status,
    statusText = this.t.requestFailed,
    response = null,
  ) {
    const value = {
      status,
      statusText,
    };
    // keep the backend's code and English message so lastErrorChanged can
    // tell an expired session from a denial no refresh can fix
    if (response) {
      const parts = apiMessageParts(response);
      if (parts.code !== "") {
        value.code = parts.code;
      }
      if (parts.message !== "") {
        value.message = parts.message;
      }
    }
    // what the last failed request said, for a caller that follows up
    // (saveNode offers the kept edits back)
    this.__lastRequestError = value;
    this.lastErrorChanged({
      detail: {
        value,
        target,
      },
    });
  }
  /**
   * Call a Site API operation through MicroFrontendRegistry.
   * With a timeout (ms) the attempt gets an AbortSignal and, if it has not
   * answered by then, is aborted and reported as a failure (a danger toast;
   * the caller sees no response). Its late answer, if any, is ignored: the
   * caller has already been told the attempt failed, so nothing is applied.
   * The server may still finish the work it received; see saveOutline.
   */
  async _callSiteOperation(operationName, payload, target, timeout = 0) {
    await waitForHAXCMSSiteApiRegistryReady();
    if (
      !operationName ||
      !MicroFrontendRegistry ||
      typeof MicroFrontendRegistry.call !== "function" ||
      typeof MicroFrontendRegistry.has !== "function" ||
      !MicroFrontendRegistry.has(operationName)
    ) {
      return {
        unavailable: true,
        response: null,
      };
    }
    let controller = null;
    let timer = null;
    let timedOut = false;
    let callPayload = payload;
    if (
      timeout > 0 &&
      typeof AbortController === "function" &&
      payload &&
      typeof payload === "object" &&
      !(payload instanceof FormData)
    ) {
      controller = new AbortController();
      // the signal rides on this attempt only; target.body is reused by a
      // retry after a token refresh and stays as the caller built it
      callPayload = Object.assign({}, payload, {
        __fetchOptions: Object.assign({}, payload.__fetchOptions, {
          signal: controller.signal,
        }),
      });
    }
    try {
      const call = MicroFrontendRegistry.call(
        operationName,
        callPayload,
        null,
        null,
      );
      let response;
      if (controller) {
        // the aborted call settles on its own; nothing waits for it
        Promise.resolve(call).catch(() => {});
        try {
          response = await Promise.race([
            call,
            new Promise((resolve) => {
              timer = setTimeout(() => {
                timedOut = true;
                controller.abort();
                resolve(null);
              }, timeout);
            }),
          ]);
        } finally {
          clearTimeout(timer);
        }
      } else {
        response = await call;
      }
      if (timedOut) {
        store.toast(this.t.saveTimedOut, 5000, {
          fire: true,
          tone: "danger",
        });
        store.playSound("error");
        return {
          unavailable: false,
          response: null,
        };
      }
      if (this._isSuccessfulResponse(response)) {
        return {
          unavailable: false,
          response,
        };
      }
      const status = this._responseStatusCode(response);
      const statusText = this._responseStatusText(
        response,
        this.t.operationFailed,
      );
      this._emitRequestError(target, status, statusText, response);
      return {
        unavailable: false,
        response: null,
      };
    } catch (error) {
      let status = 500;
      if (error && typeof error.status !== "undefined") {
        const parsed = parseInt(error.status, 10);
        if (!Number.isNaN(parsed)) {
          status = parsed;
        }
      }
      const statusText =
        error &&
        typeof error.message === "string" &&
        error.message.trim() !== ""
          ? error.message.trim()
          : this.t.operationFailed;
      this._emitRequestError(target, status, statusText);
      return {
        unavailable: false,
        response: null,
      };
    }
  }
  _normalizeEndpointTarget(endpoint = "") {
    const normalizedEndpoint =
      typeof endpoint === "string" ? endpoint.trim() : "";
    if (normalizedEndpoint === "") {
      return "";
    }
    if (
      normalizedEndpoint.indexOf("http://") === 0 ||
      normalizedEndpoint.indexOf("https://") === 0 ||
      normalizedEndpoint.charAt(0) === "/"
    ) {
      return normalizedEndpoint;
    }
    return `/${normalizedEndpoint}`;
  }

  _normalizeRequestMethod(method = "") {
    const normalizedMethod =
      typeof method === "string" ? method.trim().toUpperCase() : "";
    if (normalizedMethod !== "") {
      return normalizedMethod;
    }
    if (this.method && typeof this.method === "string") {
      const defaultMethod = this.method.trim().toUpperCase();
      if (defaultMethod !== "") {
        return defaultMethod;
      }
    }
    return "POST";
  }

  async _callEndpointRequest(
    endpoint = "",
    payload = {},
    target = null,
    method = "",
  ) {
    const requestTarget = this._normalizeEndpointTarget(endpoint);
    if (requestTarget === "") {
      return {
        unavailable: true,
        response: null,
      };
    }
    const requestPayload =
      payload && typeof payload === "object" && !Array.isArray(payload)
        ? payload
        : {};
    const requestMethod = this._normalizeRequestMethod(method);
    const requestHeaders =
      target && target.headers && typeof target.headers === "object"
        ? Object.assign({}, target.headers)
        : {};
    let requestUrl = requestTarget;
    const requestOptions = {
      method: requestMethod,
      headers: requestHeaders,
      credentials: "include",
    };
    if (requestMethod === "GET" || requestMethod === "HEAD") {
      const searchParams = new URLSearchParams();
      const payloadKeys = Object.keys(requestPayload);
      for (let i = 0; i < payloadKeys.length; i++) {
        const key = payloadKeys[i];
        const value = requestPayload[key];
        if (
          typeof value === "undefined" ||
          value === null ||
          typeof value === "object"
        ) {
          continue;
        }
        searchParams.append(key, `${value}`);
      }
      const queryString = searchParams.toString();
      if (queryString !== "") {
        requestUrl += requestUrl.indexOf("?") === -1 ? "?" : "&";
        requestUrl += queryString;
      }
    } else {
      if (
        !Object.prototype.hasOwnProperty.call(
          requestOptions.headers,
          "Content-Type",
        )
      ) {
        requestOptions.headers["Content-Type"] = "application/json";
      }
      requestOptions.body = JSON.stringify(requestPayload);
    }
    try {
      const response = await fetch(requestUrl, requestOptions);
      const responseText = await response.text();
      let responseData = null;
      if (responseText && responseText.trim() !== "") {
        try {
          responseData = JSON.parse(responseText);
        } catch {
          // intentionally empty
        }
      }
      const normalizedResponse =
        responseData && typeof responseData === "object"
          ? Object.assign({}, responseData)
          : {};
      if (typeof normalizedResponse.status === "undefined") {
        normalizedResponse.status = response.status;
      }
      if (
        typeof normalizedResponse.statusText === "undefined" &&
        typeof response.statusText === "string" &&
        response.statusText.trim() !== ""
      ) {
        normalizedResponse.statusText = response.statusText;
      }
      if (this._isSuccessfulResponse(normalizedResponse)) {
        return {
          unavailable: false,
          response: normalizedResponse,
        };
      }
      const status = this._responseStatusCode(normalizedResponse);
      const statusText = this._responseStatusText(
        normalizedResponse,
        this.t.operationFailed,
      );
      this._emitRequestError(
        target,
        status || response.status,
        statusText,
        normalizedResponse,
      );
      return {
        unavailable: false,
        response: null,
      };
    } catch (error) {
      let status = 500;
      if (error && typeof error.status !== "undefined") {
        const parsed = parseInt(error.status, 10);
        if (!Number.isNaN(parsed)) {
          status = parsed;
        }
      }
      const statusText =
        error &&
        typeof error.message === "string" &&
        error.message.trim() !== ""
          ? error.message.trim()
          : this.t.operationFailed;
      this._emitRequestError(target, status, statusText);
      return {
        unavailable: false,
        response: null,
      };
    }
  }

  async _requestJson({
    requestId = "site-request",
    operationName = "",
    payload = {},
    endpoint = "",
    method = "",
    headers = {},
    unavailableMessage = "",
    onSuccess = null,
    timeout = 0,
    onSettled = null,
    quiet = false,
  } = {}) {
    const requestTarget = this._buildRequestTarget(
      requestId,
      payload,
      async (target) => {
        // a request its caller gave up on (see _requestAdminSave) is never
        // sent again, not even by a late token refresh
        if (target.__abandoned) {
          return null;
        }
        // this attempt is the retry a refresh was waiting for, if any
        target.__refreshPending = false;
        try {
          const response = await this._sendRequestTarget(target, {
            operationName,
            endpoint,
            method,
            unavailableMessage,
            onSuccess,
            timeout,
          });
          if (typeof onSettled === "function") {
            onSettled(response, target);
          }
          return response;
        } catch (error) {
          if (typeof onSettled === "function") {
            onSettled(null, target);
          }
          throw error;
        }
      },
      headers,
    );
    // the caller says what a failure means itself (saveNode)
    requestTarget.__quiet = quiet;
    return requestTarget.generateRequest();
  }

  /**
   * One attempt of a _requestJson request: the Site API operation, else the
   * endpoint. Returns the response, or null when it failed (already reported).
   */
  async _sendRequestTarget(
    target,
    { operationName, endpoint, method, unavailableMessage, onSuccess, timeout },
  ) {
    let operationResult = {
      unavailable: true,
      response: null,
    };
    const normalizedOperationName =
      operationName && typeof operationName === "string"
        ? operationName.trim()
        : "";
    if (normalizedOperationName !== "") {
      operationResult = await this._callSiteOperation(
        normalizedOperationName,
        target.body,
        target,
        timeout,
      );
    }
    if (
      !operationResult.response &&
      operationResult.unavailable === true &&
      endpoint &&
      typeof endpoint === "string"
    ) {
      operationResult = await this._callEndpointRequest(
        endpoint,
        target.body,
        target,
        method,
      );
    }
    let response = operationResult.response;
    if (!response) {
      if (operationResult.unavailable && unavailableMessage) {
        // the site API never connected (see waitForHAXCMSSiteApiRegistryReady)
        if (haxcmsSiteApiRegistryLastError() !== "") {
          this._showConnectionLost();
        } else {
          store.toast(unavailableMessage, 3000, {
            fire: true,
            tone: "warning",
          });
          store.playSound("error");
        }
      }
      return null;
    }
    this._clearRefreshRetryCount(target);
    if (typeof onSuccess === "function") {
      onSuccess(response, target);
    }
    return response;
  }

  /**
   * Handle the last error rolling in
   */
  lastErrorChanged(e) {
    if (e && e.detail && e.detail.value) {
      console.error(e);
      let target = e.detail.target ? e.detail.target : null;
      if (!target && e && typeof e.composedPath === "function") {
        const path = normalizeEventPath(e);
        target = path && path.length > 0 ? path[0] : null;
      }
      // Expired/invalid JWT OR forbidden. The Site API returns 401 for an
      // expired bearer while the System API returns 403; treat both as
      // "try to refresh first" when we still have a jwt, and only log out
      // when the refresh retry cap is exceeded or there are no credentials
      // to refresh in the first place.
      switch (parseInt(e.detail.value.status, 10)) {
        case 401:
        case 405:
        case 403: {
          // A denial no refresh can fix (feature disabled for this site,
          // file path not allowed, site access denied, method not allowed,
          // ...): tell the user and keep them signed in. Refreshing,
          // retrying and then logging out loses their session over a
          // "you can't do that" answer.
          // 401 means not signed in and keeps its refresh / logout handling.
          if (
            parseInt(e.detail.value.status, 10) !== 401 &&
            isHardDenial(e.detail.value)
          ) {
            if (target) {
              this._clearRefreshRetryCount(target);
            }
            store.toast(
              e.detail.value.statusText && e.detail.value.statusText !== ""
                ? e.detail.value.statusText
                : this.t.requestFailed,
              5000,
              {
                fire: true,
              },
            );
            store.playSound("error");
            return;
          }
          // no credentials at all -> genuine logged-out state
          if (!this.jwt || this.jwt === "" || this.jwt === "null") {
            this._clearAllRefreshRetryCounts();
            this._keepPageDraft();
            this._jwtLogout();
            return;
          }
          const retryMeta = this._incrementRefreshRetryCount(target);
          if (retryMeta.retryCount > this.__maxRefreshRetries) {
            this._clearRefreshRetryCount(retryMeta.retryKey);
            this._clearAllRefreshRetryCounts();
            this._keepPageDraft();
            this._jwtLogout();
            return;
          }
          // the request is retried once jwt-login has a new token
          // (refreshRequest); its caller can wait for that retry
          if (target && typeof target === "object") {
            target.__refreshPending = true;
          }
          this.dispatchEvent(
            new CustomEvent("jwt-login-refresh-token", {
              composed: true,
              bubbles: true,
              cancelable: false,
              detail: {
                element: {
                  obj: this,
                  callback: "refreshRequest",
                  params: [target, retryMeta.retryKey],
                },
              },
            }),
          );
          break;
        }
        default: {
          if (target && target.__quiet) {
            store.playSound("error");
            break;
          }
          // a refusal (4xx) the backend explains, such as the depth cap,
          // reads as its message alone: the number means nothing to the
          // person who asked (haxtheweb/issues#3466). A server failure (5xx)
          // or a bare reason phrase keeps the number, so it can be reported.
          const status = parseInt(e.detail.value.status, 10);
          const apiText = haxcmsApiMessage(e.detail.value, "");
          const reason =
            apiText !== ""
              ? apiText
              : e.detail.value.statusText && e.detail.value.statusText !== ""
                ? e.detail.value.statusText
                : this.t.requestFailed;
          const statusText =
            apiText !== "" && status >= 400 && status < 500
              ? reason
              : e.detail.value.status + " " + reason;
          store.toast(statusText, 5000, {
            fire: true,
            tone: "danger",
          });
          store.playSound("error");
          break;
        }
      }
    }
  }
  /**
   * Attempt to salvage the request that was kicked off
   * when our JWT needed refreshed
   */
  refreshRequest(jwt, element, retryKey = null) {
    // force the jwt to be the updated jwt
    // this helps avoid any possible event timing issue
    if (!jwt) {
      if (retryKey) {
        this._clearRefreshRetryCount(retryKey);
      }
      // no retry is coming: a save waiting on it has failed
      this._giveUpRefreshWait(element);
      // refresh returned no usable jwt (malformed success). The reactive
      // refresh-failure path (_tokenRefreshFailed) handles the normal case;
      // toast here too so this rare path isn't a silent kick to the homepage.
      try {
        store.toast(this.t.sessionExpired, 4000, {
          fire: true,
          tone: "warning",
        });
      } catch {
        // intentionally empty
      }
      return;
    }
    this.jwt = jwt;
    const appSettings =
      globalThis.appSettings && typeof globalThis.appSettings === "object"
        ? globalThis.appSettings
        : store && store.appSettings
          ? toJS(store.appSettings)
          : {};
    configureHAXCMSSiteApiRegistry(appSettings, this.jwt);
    if (
      element &&
      element.body &&
      Object.prototype.hasOwnProperty.call(element.body, "jwt")
    ) {
      element.body.jwt = jwt;
    }
    if (element) {
      element.headers = {
        Authorization: `Bearer ${this.jwt}`,
      };
    }
    // a request whose caller already reported it failed is not sent again
    if (element && element.__abandoned) {
      return;
    }
    // again, sanity check on delay
    setTimeout(() => {
      if (element && typeof element.generateRequest === "function") {
        element.generateRequest();
      }
    }, 0);
  }

  /**
   * An admin save waiting on a token refresh for this request target stops
   * waiting: the request is never sent again and the save is reported as
   * failed. No-op for a target nothing is waiting on.
   */
  _giveUpRefreshWait(target) {
    if (!target || !this.__refreshWaitingSaves.has(target)) {
      return;
    }
    const giveUp = this.__refreshWaitingSaves.get(target);
    giveUp();
  }

  loadingChanged(e) {
    this.loading = e.detail.value;
  }
  _ensureBaseDDDVariables() {
    if (!globalThis.document || !globalThis.document.head) {
      return;
    }
    const variableStyles =
      DDDVariables && DDDVariables.cssText ? DDDVariables.cssText : "";
    if (!variableStyles) {
      return;
    }
    if (!globalThis.document.head.querySelector("[data-haxcms-ddd-vars]")) {
      const style = globalThis.document.createElement("style");
      style.setAttribute("data-haxcms-ddd-vars", "");
      style.textContent = variableStyles;
      globalThis.document.head.appendChild(style);
    }
  }
  /**
   * Break the shadow root for this element (by design)
   */
  createRenderRoot() {
    return this;
  }
  /**
   * ready life cycle
   */
  firstUpdated(_changedProperties) {
    this._ensureBaseDDDVariables();
    if (HAXStore.ready) {
      let detail = {
        detail: true,
      };

      this._storeReadyToGo(detail);
    }
    // fire event suggesting that we were authorized to have a site editor
    // so the UI and other pieces can react to this news
    // this tag is going to be added by a backend if it has determined we have a valid one

    globalThis.dispatchEvent(
      new CustomEvent("haxcms-site-editor-loaded", {
        bubbles: true,
        composed: true,
        cancelable: false,
        detail: true,
      }),
    );
    // inject cms styles for uniformity between shadowroot
    const link = globalThis.document.createElement("link");
    link.rel = "stylesheet";
    link.href = new URL("../base.css", import.meta.url).href;
    this.querySelector("#hax")
      .shadowRoot.querySelector("style")
      .parentNode.insertBefore(
        link,
        this.querySelector("#hax").shadowRoot.querySelector("style")
          .nextSibling,
      );
  }

  updated(changedProperties) {
    changedProperties.forEach((oldValue, propName) => {
      if (propName == "appStore") {
        // Passes the location of appstore.json in HAXcms
        const appStoreUrl = JSON.parse(JSON.stringify(this[propName]));

        this.querySelector("#hax").setAttribute(
          "app-store",
          JSON.stringify(appStoreUrl),
        );
      }
      if (propName == "activeItem") {
        this.dispatchEvent(
          new CustomEvent("manifest-changed", {
            detail: this[propName],
          }),
        );

        this._activeItemChanged(this[propName], oldValue);
      } else if (propName == "manifest") {
        this.dispatchEvent(
          new CustomEvent("manifest-changed", {
            detail: this[propName],
          }),
        );

        this._manifestChanged(this[propName], oldValue);
      }
    });
  }
  /**
   * End the session through jwt-login and follow its redirect-url once the
   * logout request settles (jwt-login waits for the server before it
   * navigates). One place for every "session is gone" path in the editor.
   */
  _jwtLogout() {
    this.dispatchEvent(
      new CustomEvent("jwt-login-logout", {
        composed: true,
        bubbles: true,
        cancelable: false,
        detail: {
          redirect: true,
        },
      }),
    );
  }

  /**
   * Respond to a failed request to refresh the token by killing the logout process
   */
  // Phase 6 (L2 documentation): refresh-token family revocation on logout
  // (implemented in both backends via revokeRefreshSession) is the primary L2
  // fix. A refresh token exfiltrated before logout is invalidated server-side
  // when the user logs out. Access JWTs remain valid until their 15-minute exp
  // and are NOT revoked server-side; revoking those would require access-token
  // jti denylisting, which is not recommended unless the threat model changes.
  _tokenRefreshFailed(_e) {
    this._clearAllRefreshRetryCounts();
    // no retry is coming for any request that was waiting on this refresh
    Array.from(this.__refreshWaitingSaves.keys()).forEach((target) => {
      this._giveUpRefreshWait(target);
    });
    // only message + snapshot when we actually had a session to lose,
    // so a login failure (no jwt) doesn't toast "session expired"
    if (this.jwt && this.jwt !== "" && this.jwt !== "null") {
      try {
        store.toast(this.t.sessionExpired, 4000, {
          fire: true,
          tone: "warning",
        });
      } catch {
        // intentionally empty
      }
      this._keepPageDraft();
    }
    this._jwtLogout();
  }

  connectedCallback() {
    super.connectedCallback();
    if (!this.__disposer || this.__disposer.length === 0) {
      this.__setupDisposers();
    }
    if (this.windowControllers) {
      this.windowControllers.abort();
    }
    // sites that asked Reports to scan again by itself: once the editor has
    // settled, out of the way of opening the site (haxtheweb/issues#3574)
    clearTimeout(this.__rescanTimer);
    this.__rescanTimer = setTimeout(() => {
      Promise.all([
        import("./insights/insights-records.js"),
        import("./insights/insights-link-status.js"),
      ])
        .then(async ([records, links]) =>
          links.recheckLinksWhenDue({
            // one scan is enough for both
            results: await records.rescanInsightsWhenDue(),
          }),
        )
        .catch(() => {});
    }, RESCAN_AFTER_MS);
    this.windowControllers = new AbortController();
    globalThis.addEventListener(
      "jwt-login-refresh-error",
      this._tokenRefreshFailed.bind(this),
      { signal: this.windowControllers.signal },
    );
    this.addEventListener(
      "response",
      this._resetRefreshRetryCountFromResponse.bind(this),
      { signal: this.windowControllers.signal },
    );

    globalThis.addEventListener(
      "hax-store-ready",
      this._storeReadyToGo.bind(this),
      { signal: this.windowControllers.signal },
    );

    // Note: activeItem is now synced via MobX autorun in constructor
    // The json-outline-schema-active-item-changed event is still fired by the store
    // for backward compatibility with external consumers

    globalThis.addEventListener(
      "json-outline-schema-active-body-changed",
      this._bodyChanged.bind(this),
      { signal: this.windowControllers.signal },
    );

    globalThis.addEventListener(
      "haxcms-save-outline",
      this.saveOutline.bind(this),
      { signal: this.windowControllers.signal },
    );

    globalThis.addEventListener("haxcms-save-node", this.saveNode.bind(this), {
      signal: this.windowControllers.signal,
    });

    globalThis.addEventListener(
      "haxcms-save-site-data",
      this.saveManifest.bind(this),
      { signal: this.windowControllers.signal },
    );
    globalThis.addEventListener(
      "haxcms-save-seo-data",
      this.saveSEOSettings.bind(this),
      { signal: this.windowControllers.signal },
    );

    globalThis.addEventListener(
      "haxcms-save-platform-settings",
      this.savePlatformSettings.bind(this),
      { signal: this.windowControllers.signal },
    );
    globalThis.addEventListener(
      "haxcms-save-allowed-blocks",
      this.saveAllowedBlocks.bind(this),
      { signal: this.windowControllers.signal },
    );
    globalThis.addEventListener(
      "haxcms-save-editor-settings",
      this.saveEditorSettings.bind(this),
      { signal: this.windowControllers.signal },
    );
    globalThis.addEventListener(
      "haxcms-save-appearance-settings",
      this.saveAppearanceSettings.bind(this),
      { signal: this.windowControllers.signal },
    );

    globalThis.addEventListener(
      "haxcms-load-user-data",
      this.loadUserData.bind(this),
      { signal: this.windowControllers.signal },
    );

    globalThis.addEventListener(
      "haxcms-create-node",
      this.createNode.bind(this),
      {
        signal: this.windowControllers.signal,
      },
    );

    globalThis.addEventListener(
      "haxcms-save-node-details",
      (e) => this._detailsSave(e, "page"),
      {
        signal: this.windowControllers.signal,
      },
    );
    globalThis.addEventListener(
      "haxcms-save-site-details",
      (e) => this._detailsSave(e, "site"),
      {
        signal: this.windowControllers.signal,
      },
    );
    globalThis.addEventListener(
      "haxcms-load-node-revisions",
      this.loadNodeRevisions.bind(this),
      {
        signal: this.windowControllers.signal,
      },
    );
    globalThis.addEventListener(
      "haxcms-load-node-revision",
      this.loadNodeRevision.bind(this),
      {
        signal: this.windowControllers.signal,
      },
    );
    globalThis.addEventListener(
      "haxcms-restore-node-revision",
      this.restoreNodeRevision.bind(this),
      {
        signal: this.windowControllers.signal,
      },
    );
    globalThis.addEventListener(
      "haxcms-compare-node-revisions",
      this.compareNodeRevisions.bind(this),
      {
        signal: this.windowControllers.signal,
      },
    );

    globalThis.addEventListener(
      "haxcms-delete-node",
      this.deleteNode.bind(this),
      {
        signal: this.windowControllers.signal,
      },
    );
    globalThis.addEventListener(
      "haxcms-content-dashboard-operation",
      this.contentDashboardOperation.bind(this),
      {
        signal: this.windowControllers.signal,
      },
    );
    globalThis.addEventListener(
      "haxcms-files-dashboard-operation",
      this.filesDashboardOperation.bind(this),
      {
        signal: this.windowControllers.signal,
      },
    );
    globalThis.addEventListener(
      "haxcms-normalize-slugs",
      this.normalizeSlugs.bind(this),
      {
        signal: this.windowControllers.signal,
      },
    );
  }
  disconnectedCallback() {
    clearTimeout(this.__rescanTimer);
    if (this.windowControllers) {
      this.windowControllers.abort();
    }
    clearTimeout(this.__moreDraftsTimer);
    if (
      this._contentReadyHandler &&
      HAXStore.activeHaxBody &&
      HAXStore.activeHaxBody.removeEventListener
    ) {
      HAXStore.activeHaxBody.removeEventListener(
        "hax-body-content-ready",
        this._contentReadyHandler,
      );
      this._contentReadyHandler = null;
    }
    if (this.__autoEditDisposer) {
      this.__autoEditDisposer();
      this.__autoEditDisposer = null;
    }
    if (this.__autoEditSafetyTimer) {
      clearTimeout(this.__autoEditSafetyTimer);
      this.__autoEditSafetyTimer = null;
    }
    this.__finishEditModeReveal();
    this.__disposeDisposers();
    super.disconnectedCallback();
  }

  /**
   * Load user data from backend
   */

  loadUserData(_e) {
    const appSettings =
      globalThis.appSettings && typeof globalThis.appSettings === "object"
        ? globalThis.appSettings
        : null;
    let userHeaders =
      this.getUserDataHeaders && typeof this.getUserDataHeaders === "object"
        ? { ...this.getUserDataHeaders }
        : {};
    if (Object.keys(userHeaders).length === 0) {
      if (appSettings) {
        if (
          appSettings.getUserDataHeaders &&
          typeof appSettings.getUserDataHeaders === "object"
        ) {
          userHeaders = { ...appSettings.getUserDataHeaders };
        }
        if (
          Object.keys(userHeaders).length === 0 &&
          appSettings.userTokenHeader &&
          appSettings.userToken
        ) {
          const userTokenHeaderName = String(
            appSettings.userTokenHeader,
          ).trim();
          const userTokenHeaderValue = String(appSettings.userToken).trim();
          if (userTokenHeaderName !== "" && userTokenHeaderValue !== "") {
            userHeaders[userTokenHeaderName] = userTokenHeaderValue;
          }
        }
      }
    }
    const userDataEndpoint =
      typeof this.getUserDataPath === "string" &&
      this.getUserDataPath.trim() !== ""
        ? this.getUserDataPath.trim()
        : appSettings &&
            typeof appSettings.getUserDataPath === "string" &&
            appSettings.getUserDataPath.trim() !== ""
          ? appSettings.getUserDataPath.trim()
          : "";
    this._requestJson({
      requestId: "getuserdata",
      operationName: "@system/sessionUserGet",
      endpoint: userDataEndpoint,
      method: "GET",
      headers: userHeaders,
      unavailableMessage: this.t.userDataEndpointUnavailable,
      onSuccess: (response) => {
        this._handleUserDataResponse({
          detail: {
            response,
          },
        });
      },
    });
  }

  /**
   * create node event
   */

  async createNode(e) {
    // Check platform configuration before allowing page creation
    if (!store.platformAllows("addPage")) {
      store.toast(this.t.addingPagesDisabled, 3000, {
        fire: true,
        tone: "warning",
      });
      return;
    }

    if (e.detail.values) {
      let reqBody = e.detail.values;
      // ensure site name is set in request
      if (Object.prototype.hasOwnProperty.call(reqBody, "jwt")) {
        delete reqBody.jwt;
      }
      reqBody.site = {
        name: this.manifest.metadata.site.name,
      };
      // store who sent this in-case of multiple instances
      this._originalTarget = e.detail.originalTarget;
      // Store if this was created by a Merlin program for auto-edit enhancement
      this._merlinCreated = reqBody.merlinCreated || false;
      // the site admin's add area keeps its dialog open and stays put
      const keepOpen = !!e.detail.keepOpen;
      // docxImport use the routine from app-hax
      if (reqBody.docximport) {
        await import("@haxtheweb/file-system-broker/lib/docx-file-system-broker.js").then(
          async (_e) => {
            // enable core services
            enableServices(["haxcms"]);
            // get the broker for docx selection
            const broker = globalThis.FileSystemBroker.requestAvailability();
            const file = await broker.loadFile("docx");
            // tee up as a form for upload
            const formData = new FormData();
            formData.append("method", reqBody.docximport); // this is a branch or site based importer
            let structure = "course";
            if (
              this.manifest.metadata.build &&
              this.manifest.metadata.structure
            ) {
              structure = this.manifest.metadata.structure;
            }
            formData.append("type", structure);
            formData.append("parentId", reqBody.parent); // optional parent value, if set, this becomes the parent info for top level pages
            formData.append("upload", file);
            this.setProcessingVisual();
            const response = await MicroFrontendRegistry.call(
              "@system/importDocx",
              formData,
            );
            store.toast(this.t.finished, 300);
            if (
              response.status === 200 &&
              response.data &&
              response.data.items &&
              response.data.items.length > 0
            ) {
              globalThis.dispatchEvent(
                new CustomEvent("haxcms-docx-import-items", {
                  bubbles: true,
                  composed: true,
                  cancelable: true,
                  detail: {
                    items: response.data.items,
                    parentId: reqBody.parent,
                  },
                }),
              );
            } else {
              store.toast(this.t.invalidDocxResponse, 4000, {
                hat: "construction",
                tone: "danger",
              });
            }
          },
        );
      } else {
        this.setProcessingVisual();
        await this._requestJson({
          requestId: "createajax",
          operationName: "@site/createItem",
          payload: reqBody,
          unavailableMessage: this.t.createItemEndpointUnavailable,
          onSuccess: (response) => {
            this.__createNodeResponseChanged({
              detail: {
                value: response,
                keepOpen: keepOpen,
                count: Array.isArray(reqBody.items)
                  ? reqBody.items.filter((i) => i && !i.delete).length
                  : 1,
              },
            });
            this._handleCreateResponse({
              detail: {
                response,
              },
            });
          },
        });
        if (!keepOpen) {
          const evt = new CustomEvent("simple-modal-hide", {
            bubbles: true,
            composed: true,
            cancelable: true,
            detail: {},
          });
          globalThis.dispatchEvent(evt);
        }
      }
    }
  }

  _handleCreateResponse(_response) {
    const response =
      _response && _response.detail ? _response.detail.response : null;
    setTimeout(() => {
      this.dispatchEvent(
        new CustomEvent("haxcms-trigger-update", {
          bubbles: true,
          composed: true,
          cancelable: false,
          detail: true,
        }),
      );
      this.dispatchEvent(
        new CustomEvent("haxcms-create-node-success", {
          bubbles: true,
          composed: true,
          cancelable: false,
          detail: {
            value: true,
            originalTarget: this._originalTarget,
            // the page that was made, for a caller that needs its id
            item: response && response.data ? response.data : null,
          },
        }),
      );
    }, 300);
  }
  /**
   * delete the node we just got. `keepOpen: true` in the detail (the
   * Content admin's bulk Delete) leaves the admin dialog open, and only
   * moves off the page when the deleted page is the one showing.
   */

  deleteNode(e) {
    // Check platform configuration before allowing delete
    if (!store.platformAllows("deletePage")) {
      store.toast(this.t.deleteDisabled, 3000, { fire: true, tone: "warning" });
      return;
    }
    const itemId =
      e && e.detail && e.detail.item && e.detail.item.id
        ? String(e.detail.item.id)
        : "";
    if (!itemId) {
      store.toast(this.t.unableToDeleteMissingId, 3000, {
        fire: true,
        tone: "danger",
      });
      store.playSound("error");
      return;
    }
    const keepOpen = !!(e && e.detail && e.detail.keepOpen);
    this.setProcessingVisual();
    this._requestJson({
      requestId: "deleteajax",
      operationName: "@site/deleteItem",
      payload: {
        idOrSlug: itemId,
        site: {
          name: this._siteName(),
        },
        node: {
          id: itemId,
        },
      },
      unavailableMessage: this.t.deleteItemEndpointUnavailable,
      onSuccess: (response) => {
        this.__deleteNodeResponseChanged({
          detail: {
            value: response,
          },
        });
        this._handleDeleteResponse({
          detail: {
            response,
            keepOpen,
            itemId,
          },
        });
      },
    });
    if (keepOpen) {
      return;
    }
    const evt = new CustomEvent("simple-modal-hide", {
      bubbles: true,
      composed: true,
      cancelable: true,
      detail: {},
    });
    globalThis.dispatchEvent(evt);
  }
  /**
   * node deleted response
   */

  /**
   * The page URL with the admin's own route kept when the admin is open
   * (?admin=…), so moving to another page from inside the admin (a bulk
   * delete of the page showing, a rename that changes its slug) does not
   * close it; with no admin open the URL is the slug alone, as before
   */
  _keepAdminRoute(slug) {
    const params = new URLSearchParams(globalThis.location.search);
    if (!params.has("admin")) {
      return slug;
    }
    return `${slug}${globalThis.location.search}`;
  }

  _handleDeleteResponse(_response) {
    const detail = _response && _response.detail ? _response.detail : {};
    const showing =
      store.activeId && String(store.activeId) === String(detail.itemId);
    // this will force ID to update and avoid a page miss
    // when we deleted the node; a bulk delete that keeps the dialog open
    // only does this for the page that is showing
    if (!detail.keepOpen || showing) {
      // a delete from inside the open admin keeps the admin open
      const slug = detail.keepOpen
        ? this._keepAdminRoute(store.fallbackItemSlug())
        : store.fallbackItemSlug();
      globalThis.history.replaceState({}, null, slug);
      globalThis.dispatchEvent(new PopStateEvent("popstate"));
    }
    // delay ensures the fallback has been moved to prior to
    // rebuild of the manifest which should be lacking the deleted ID
    setTimeout(() => {
      this.dispatchEvent(
        new CustomEvent("haxcms-trigger-update", {
          bubbles: true,
          composed: true,
          cancelable: false,
          detail: true,
        }),
      );
    }, 300);
  }
  /**
   * Establish certain global settings in HAX once it claims to be ready to go
   */

  _storeReadyToGo(event) {
    if (event && event.detail) {
      // JWT is now transmitted exclusively via Authorization header
    }
    // say where unsaved edits from an earlier visit are waiting
    this._notePageDrafts();
  }
  /**
   * Take a copy of the page being edited now (before a forced log out, a
   * save, or a reload), so it can be restored next time. Best effort.
   */
  _keepPageDraft() {
    if (!this.editMode) {
      return Promise.resolve(false);
    }
    return flushPageDraft();
  }
  /**
   * Say which pages have unsaved edits waiting in this browser, each with
   * a button that goes to the page and opens it for editing, where the
   * edits are offered back. Shown when the editor starts, and again after
   * a page reached from here is done with while others still wait.
   * @param {string} [exceptId] a page to leave out (the one just edited)
   */
  async _notePageDrafts(exceptId = null) {
    const manifest = toJS(store.manifest);
    const siteName =
      this._siteName() ||
      (manifest && manifest.metadata && manifest.metadata.site
        ? String(manifest.metadata.site.name || "")
        : "");
    if (!siteName) {
      return;
    }
    const waiting = pageDraftsToResume(
      await listSitePageDrafts(siteName),
      (id) => store.findItem(id),
      exceptId,
    );
    // editing started while the list was read: this is not the moment
    if (waiting.length === 0 || store.editMode) {
      return;
    }
    const actions = globalThis.document.createDocumentFragment();
    waiting.slice(0, PAGE_DRAFT_RESUME_MAX).forEach((page) => {
      const resume = globalThis.document.createElement("button");
      resume.type = "button";
      resume.textContent =
        waiting.length === 1
          ? this.t.resumeEditing
          : page.title || this.t.aPreviousPage;
      resume.addEventListener("click", () => {
        this._resumePageDraft(page.id);
      });
      actions.appendChild(resume);
    });
    // one page waiting: the edits can also be thrown away from here, so
    // the offer does not come back on every load until they are saved
    if (waiting.length === 1) {
      const discard = globalThis.document.createElement("button");
      discard.type = "button";
      discard.textContent = this.t.discardKeptEdits;
      discard.addEventListener("click", () => {
        this._discardKeptPageDraft(siteName, waiting[0]);
      });
      actions.appendChild(discard);
    }
    const message =
      waiting.length === 1
        ? this.t.unsavedEditsWaiting.replace(
            "{title}",
            () => waiting[0].title || this.t.aPreviousPage,
          )
        : this.t.unsavedEditsWaitingMany.replace("{count}", () =>
            String(waiting.length),
          );
    store.toast(message, 15000, {
      fire: true,
      hat: "edit",
      tone: "info",
      slot: actions,
    });
  }
  /**
   * Throw away the edits this browser kept for a page, after asking: they
   * are the only copy.
   * @param {string} siteName
   * @param {{id: string, title: string}} page
   */
  async _discardKeptPageDraft(siteName, page) {
    const title = page.title || this.t.aPreviousPage;
    const { adminConfirm } = await import("./admin/haxcms-admin-confirm.js");
    const sure = await adminConfirm({
      title: this.t.discardKeptEditsTitle,
      message: this.t.discardKeptEditsMessage.replace("{title}", () => title),
      confirmLabel: this.t.discardKeptEdits,
      cancelLabel: this.t.keepKeptEdits,
      danger: true,
    });
    if (!sure) {
      return false;
    }
    await clearPageDraft(siteName, page.id);
    globalThis.dispatchEvent(
      new CustomEvent("haxcms-toast-hide", {
        bubbles: true,
        composed: true,
        cancelable: false,
        detail: false,
      }),
    );
    store.toast(
      this.t.keptEditsDiscarded.replace("{title}", () => title),
      4000,
      { tone: "info" },
    );
    return true;
  }
  /**
   * Go to a page with unsaved edits waiting and open it for editing; the
   * edits are offered back there (_startPageDraft).
   * @param {string} itemId
   */
  _resumePageDraft(itemId) {
    const item = store.findItem(itemId);
    if (!item || store.editMode) {
      return;
    }
    globalThis.dispatchEvent(
      new CustomEvent("haxcms-toast-hide", {
        bubbles: true,
        composed: true,
        cancelable: false,
        detail: false,
      }),
    );
    const activeItem = toJS(store.activeItem);
    if (!activeItem || String(activeItem.id) !== String(item.id)) {
      globalThis.history.pushState({}, null, item.slug);
      globalThis.dispatchEvent(new PopStateEvent("popstate"));
    }
    // a locked page is shown, not opened: unlocking it comes first
    if (item.metadata && item.metadata.locked) {
      return;
    }
    // "Resume editing" already says what to do with the kept edits: put
    // them back without asking a second time (_startPageDraft)
    this.__resumeDraftId = String(item.id);
    this._enterEditModeOnPage(item.id, {
      done: () => {
        // say what else is waiting once this page is done with
        this.__resumedDraftId = String(item.id);
      },
    });
  }
  /**
   * The page just opened for editing: once its saved content is in the
   * body, offer back edits this browser kept for it, then keep a copy of
   * new edits while it is open (haxtheweb/issues#1306).
   */
  async _startPageDraft(body) {
    const item = toJS(store.activeItem);
    const siteName = this._siteName();
    if (!body || !item || !item.id || !siteName) {
      return;
    }
    const key = `${siteName}|${item.id}`;
    // still the same page (its content was re-imported, e.g. after a save)
    if (this.__draftKey === key) {
      return;
    }
    this.__draftKey = key;
    // read before anything new can be kept over it
    const kept = readPageDraft(siteName, item.id);
    const early = this._watchEarlyTyping({ key, siteName, item, body });
    const typing = this._watchTyping(body);
    try {
      await this._offerKeptDraft({
        key,
        siteName,
        item,
        body,
        kept,
        early,
        typing,
      });
    } finally {
      typing.stop();
    }
  }
  /** _startPageDraft, once what it watches is in place */
  async _offerKeptDraft({ key, siteName, item, body, kept, early, typing }) {
    await new Promise((resolve) => {
      const done = () => {
        clearTimeout(timer);
        body.removeEventListener("hax-body-content-ready", done);
        resolve();
      };
      const timer = setTimeout(done, 3000);
      body.addEventListener("hax-body-content-ready", done);
    });
    // the editor can import the page a second time right after the first:
    // wait until the saved content is really in the body, so the copy kept
    // from here starts from it (not from a body wiped mid-import)
    await this._bodySettled(body);
    const draft = await kept;
    // from here to the start below nothing waits, so no typing falls between
    early.stop();
    if (this.__draftKey !== key || !this.editMode) {
      return;
    }
    if (!early.started()) {
      startPageDraft({ siteName, item, body });
    }
    // "Leave site?" asks only when the content differs from what was saved
    HAXStore.hasUnsavedEditsCheck = pageDraftDiffers;
    if (
      !draft ||
      typeof draft.value !== "string" ||
      comparablePageHTML(draft.value) === comparablePageHTML(body.innerHTML)
    ) {
      this.__unaskedDraft = null;
      if (draft) {
        clearPageDraft(siteName, item.id);
      }
      return;
    }
    // Edit pressed again right after Save: the kept edits are the ones being
    // saved. The page differs from them only by what the server filled in (a
    // description), which is nothing to ask about
    const save = this.__pageSave;
    if (
      save &&
      save.key === key &&
      draft.savedAt <= save.at &&
      (await save.landed)
    ) {
      const now = await readPageDraft(siteName, item.id);
      if (now && now.savedAt === draft.savedAt) {
        clearPageDraft(siteName, item.id);
      }
      this.__resumeDraftId = null;
      return;
    }
    if (this.__draftKey !== key || !this.editMode) {
      return;
    }
    const title = item.title || this.t.thisPage;
    let message = this.t.restoreDraftMessage
      .replace("{title}", () => title)
      .replace("{time}", () =>
        new Date(draft.savedAt).toLocaleString(undefined, {
          dateStyle: "medium",
          timeStyle: "short",
        }),
      );
    const draftUpdated = draft.meta ? draft.meta.updated : null;
    const savedUpdated =
      item.metadata && typeof item.metadata.updated === "number"
        ? item.metadata.updated
        : null;
    if (
      typeof draftUpdated === "number" &&
      savedUpdated !== null &&
      savedUpdated > draftUpdated
    ) {
      message += ` ${this.t.restoreDraftNewer}`;
    }
    const asked = this.__resumeDraftId === String(item.id);
    this.__resumeDraftId = null;
    let restore = true;
    if (!asked) {
      const { adminConfirm } = await import("./admin/haxcms-admin-confirm.js");
      // the question takes the keyboard: asked in the middle of a word it
      // took the letters, and the next space answered it "Keep saved
      // version", which drops the kept edits. Wait for a pause
      const unasked = { siteName, itemId: String(item.id), draft };
      this.__unaskedDraft = unasked;
      const here = () => this.__draftKey === key && !!this.editMode;
      await typing.paused(here);
      if (!here()) {
        // saved or left before the question: it is asked next time. A save
        // on its way clears the copy when it lands (_putBackUnaskedDraft)
        await keepPageDraftAgain(siteName, item.id, draft);
        return;
      }
      this.__unaskedDraft = null;
      restore = await adminConfirm({
        ignoreTyping: true,
        title: this.t.restoreDraftTitle,
        message,
        confirmLabel: this.t.restoreDraftConfirm,
        cancelLabel: this.t.restoreDraftCancel,
      });
    }
    if (this.__draftKey !== key || !this.editMode) {
      return;
    }
    if (!restore) {
      clearPageDraft(siteName, item.id);
      return;
    }
    // hax-body skips an import that arrives while another is running, which
    // dropped the kept edits when "Resume editing" put them back at once
    await this._bodySettled(body);
    if (this.__draftKey !== key || !this.editMode) {
      return;
    }
    // an ordinary change: undo takes it back to the saved page, and the
    // copy is kept again from here
    body.importContent(draft.value);
    this._focusRestored(body);
    store.toast(
      this.t.restoredUnsavedEdits.replace("{title}", () => title),
      4000,
      { fire: true, hat: "edit", tone: "info" },
    );
  }
  /**
   * Restoring replaces the block that had focus: give it to the first block
   * of what came back, unless the person has already gone somewhere
   * (WCAG 2.4.3)
   * @param {HTMLElement} body the hax-body
   */
  async _focusRestored(body) {
    await this._bodySettled(body);
    await focusFirstBlock(
      () => body,
      () => {
        // the dialog gives focus back to the editing area, but the caret
        // went with the blocks that were replaced
        let at = globalThis.document.activeElement;
        while (at && at !== body && at.shadowRoot?.activeElement) {
          at = at.shadowRoot.activeElement;
        }
        return (
          this.editMode &&
          (at === globalThis.document.body ||
            ((at === body || body.contains(at)) && !hasCaret(body)))
        );
      },
    );
  }
  /**
   * Typing can start before the page has settled (up to a few seconds after
   * Edit on a slow connection). Start keeping the page on the first typed
   * character, from the page as it was just before it: otherwise a save
   * sent in that time has no copy to fall back on, and what was typed is
   * taken for the saved page.
   * @returns {{started: Function, stop: Function}}
   */
  _watchEarlyTyping({ key, siteName, item, body }) {
    let started = false;
    const onInput = () => {
      // an import still running is about to replace what is in the body
      if (
        this.__draftKey !== key ||
        !this.editMode ||
        this._bodyImporting(body)
      ) {
        return;
      }
      started = true;
      stop();
      startPageDraft({ siteName, item, body });
      HAXStore.hasUnsavedEditsCheck = pageDraftDiffers;
    };
    const stop = () => body.removeEventListener("beforeinput", onInput, true);
    // beforeinput fires before the character is in the page
    body.addEventListener("beforeinput", onInput, true);
    return { started: () => started, stop };
  }
  /**
   * Know when the person typing in the page has paused.
   * @param {HTMLElement} body the hax-body
   * @returns {{paused: Function, stop: Function}} paused(still) resolves
   *   once nothing was typed for TYPING_PAUSE_MS (at once when nothing was
   *   typed), or when still() says there is no more reason to wait
   */
  _watchTyping(body) {
    let last = 0;
    const onKey = () => {
      last = Date.now();
    };
    const events = ["keydown", "beforeinput"];
    events.forEach((name) => body.addEventListener(name, onKey, true));
    return {
      paused: async (still) => {
        while (still() && Date.now() - last < TYPING_PAUSE_MS) {
          await new Promise((resolve) => setTimeout(resolve, 50));
        }
      },
      stop: () =>
        events.forEach((name) => body.removeEventListener(name, onKey, true)),
    };
  }
  /**
   * A page was saved before the person was asked about older edits kept for
   * it. The save dropped the only copy: put it back, to ask next time.
   * @param {string} siteName
   * @param {string} itemId the page that was saved
   */
  _putBackUnaskedDraft(siteName, itemId) {
    const unasked = this.__unaskedDraft;
    if (
      unasked &&
      unasked.siteName === siteName &&
      unasked.itemId === String(itemId)
    ) {
      this.__unaskedDraft = null;
      return keepPageDraftAgain(siteName, itemId, unasked.draft);
    }
    return Promise.resolve(false);
  }
  /** Whether the body is in the middle of importing content. */
  _bodyImporting(body) {
    return !!(
      body &&
      body._contentState &&
      typeof body._contentState.getState === "function" &&
      body._contentState.getState("importing")
    );
  }
  /**
   * Resolves once the body is not in the middle of importing content
   * (a short pause first, for an import that is about to start).
   * @param {HTMLElement} body the page's hax-body
   */
  async _bodySettled(body) {
    const importing = () => this._bodyImporting(body);
    await new Promise((resolve) => setTimeout(resolve, 150));
    for (let i = 0; i < 40 && importing(); i++) {
      await new Promise((resolve) => {
        const done = () => {
          clearTimeout(timer);
          body.removeEventListener("hax-body-content-ready", done);
          resolve();
        };
        const timer = setTimeout(done, 250);
        body.addEventListener("hax-body-content-ready", done);
      });
    }
  }
  /**
   * The site API could not be reached for a save, even after trying again:
   * say so, keep the edits in this browser, and offer a reload that
   * reconnects (the edits are offered back when the page is edited again).
   */
  _showConnectionLost() {
    this._keepPageDraft();
    const reconnect = globalThis.document.createElement("button");
    reconnect.type = "button";
    reconnect.textContent = this.t.reconnect;
    reconnect.addEventListener("click", async () => {
      reconnect.disabled = true;
      await this._keepPageDraft();
      globalThis.location.reload();
    });
    store.toast(this.t.connectionLost, 0, {
      fire: true,
      tone: "danger",
      slot: reconnect,
    });
    store.playSound("error");
  }

  /**
   * react to manifest being changed
   */

  _manifestChanged(newValue) {
    if (this.activeItem && newValue.metadata) {
      // set upload manager to point to this location in a more dynamic fashion
      HAXStore.connectionRewrites.appendUploadEndPoint =
        "siteName=" +
        newValue.metadata.site.name +
        "&nodeId=" +
        this.activeItem.id;
      // Also expose the active node id directly so hax-upload-field can
      // retarget local HAXcms uploads to POST /x/api/v1/files and send
      // nodeId as a multipart form field (v1 createFile) instead of as a
      // legacy query param. appendUploadEndPoint is kept because the media
      // browser browse path (hax-app-search) still reads it.
      HAXStore.connectionRewrites.uploadNodeId = String(this.activeItem.id);
    }
  }
  /**
   * active item changed
   */

  _activeItemChanged(newValue, _oldValue) {
    if (newValue && this.manifest) {
      // set upload manager to point to this location in a more dynamic fashion
      HAXStore.connectionRewrites.appendUploadEndPoint =
        "siteName=" +
        this.manifest.metadata.site.name +
        "&nodeId=" +
        newValue.id;
      // Mirror the active node id for the v1 upload retarget (see
      // _manifestChanged for the rationale).
      HAXStore.connectionRewrites.uploadNodeId = String(newValue.id);
    }
  }
  /**
   * handle update responses for nodes and outlines
   */

  /**
   * How many of these pages left an address that keeps working: published
   * ones whose address is another now, on a site that records moves
   * (haxtheweb/issues#3580). Ask before the store has the new addresses.
   * @param {Array<{id: string, slug: string}>} pages as the save answered
   */
  _addressesKept(pages) {
    if (!keepsOldAddresses(store.manifest)) {
      return 0;
    }
    return pages.filter((page) => {
      const was = page && page.id ? store.findItem(page.id) : null;
      return (
        was &&
        typeof was.slug === "string" &&
        was.slug !== "" &&
        typeof page.slug === "string" &&
        was.slug !== page.slug &&
        was.metadata?.published !== false
      );
    }).length;
  }

  /** a "saved" message, and that old addresses will keep working */
  _withOldAddresses(message, kept) {
    return kept === 0
      ? message
      : (kept === 1 ? this.t.oldAddressKept : this.t.oldAddressesKept).replace(
          "{message}",
          () => String(message).replace(/[.!]$/, ""),
        );
  }

  _handleNodeResponse(e) {
    // node response may include the item that got updated
    // it also may be a new path so let's ensure that's reflected
    const nodeResponse =
      e && e.detail && e.detail.value ? e.detail.value : null;
    const nodeData =
      nodeResponse && nodeResponse.data ? nodeResponse.data : null;
    const kept = this._addressesKept([nodeData]);
    if (
      nodeData &&
      nodeData.slug &&
      this.activeItem &&
      this.activeItem.slug !== nodeData.slug
    ) {
      globalThis.history.replaceState({}, null, nodeData.slug);
      globalThis.dispatchEvent(new PopStateEvent("popstate"));
    }
    // Patch the local manifest item from the server response so the editor
    // reflects the change immediately (slug/title/metadata.overridePathauto)
    // without waiting for the manifest reload. Without this, a second save
    // within the same second resubmits stale slug/override state (the
    // _timeStamp cache-buster doesn't change in-window, so loadJOSData is
    // skipped), which clobbers a just-set override or reverts a custom slug.
    if (nodeData && nodeData.id) {
      const item = store.findItem(nodeData.id);
      if (item) {
        if (typeof nodeData.title === "string") {
          item.title = nodeData.title;
        }
        if (typeof nodeData.slug === "string") {
          item.slug = nodeData.slug;
        }
        if (typeof nodeData.description === "string") {
          item.description = nodeData.description;
        }
        if (nodeData.metadata && typeof nodeData.metadata === "object") {
          if (!item.metadata || typeof item.metadata !== "object") {
            item.metadata = {};
          }
          // content saves set or clear these metadata fields; mirror the
          // server state locally so the next save serializes fresh values.
          const metadataKeys = [
            "tags",
            "icon",
            "image",
            "imageFraming",
            "relatedItems",
            "locked",
            "published",
            "hideInMenu",
            "hideTitle",
            "overridePathauto",
            "pageType",
            "theme",
            "accentColor",
            "linkUrl",
            "linkTarget",
            "author",
            "readtime",
            "videos",
            "images",
          ];
          metadataKeys.forEach((key) => {
            if (Object.prototype.hasOwnProperty.call(nodeData.metadata, key)) {
              item.metadata[key] = nodeData.metadata[key];
            } else if (
              Object.prototype.hasOwnProperty.call(item.metadata, key)
            ) {
              delete item.metadata[key];
            }
          });
        }
      }
    }
    // saved: the copy kept in this browser is no longer needed
    // (the page that was saved: another one can be open by now)
    const save = this.__pageSave;
    if (save && nodeData && String(nodeData.id) === save.itemId) {
      markPageDraftSaved(save.siteName, save.itemId, save.sent).then(() =>
        this._putBackUnaskedDraft(save.siteName, save.itemId),
      );
    } else if (this.activeItem && this.activeItem.id) {
      markPageDraftSaved(this._siteName(), this.activeItem.id);
    }
    setTimeout(() => {
      store.playSound("coin");
      this.dispatchEvent(
        new CustomEvent("haxcms-trigger-update", {
          bubbles: true,
          composed: true,
          cancelable: false,
          detail: true,
        }),
      ); // updates the node contents itself

      this.dispatchEvent(
        new CustomEvent("haxcms-trigger-update-node", {
          bubbles: true,
          composed: true,
          cancelable: false,
          detail: true,
        }),
      );

      // Restore active element position after DOM update for "keep editing" mode
      if (this._restoreKeepEditMode && this._restoreActiveIndex !== null) {
        // Clean up any existing listener to prevent duplicates
        if (this._contentReadyHandler) {
          HAXStore.activeHaxBody.removeEventListener(
            "hax-body-content-ready",
            this._contentReadyHandler,
          );
        }

        // Wait for hax-body content-ready event instead of arbitrary timeout
        this._contentReadyHandler = () => {
          try {
            if (HAXStore.activeHaxBody && HAXStore.activeHaxBody.children) {
              const bodyChildren = Array.from(HAXStore.activeHaxBody.children);
              // Check if the stored index is still valid
              if (
                this._restoreActiveIndex >= 0 &&
                this._restoreActiveIndex < bodyChildren.length
              ) {
                const elementToRestore = bodyChildren[this._restoreActiveIndex];
                if (elementToRestore) {
                  // Simply set the active node - focus and scroll logic will kick in automatically
                  HAXStore.activeNode = elementToRestore;
                }
              } else if (bodyChildren.length > 0) {
                // Fallback: if index is invalid, activate the last available element
                const fallbackIndex = Math.min(
                  this._restoreActiveIndex,
                  bodyChildren.length - 1,
                );
                const fallbackElement = bodyChildren[fallbackIndex];
                if (fallbackElement) {
                  HAXStore.activeNode = fallbackElement;
                }
              }
            }

            // Force UI component to re-render to update button visibility
            // editMode stayed true, so autorun won't fire - need manual update
            // Use RAF to ensure DOM is settled before requesting update
            requestAnimationFrame(() => {
              const uiElement = globalThis.document.querySelector(
                "haxcms-site-editor-ui",
              );
              if (uiElement) {
                // Force observable to fire by toggling and restoring
                const currentMode = store.editMode;
                store.editMode = false;
                requestAnimationFrame(() => {
                  store.editMode = currentMode;
                });
              }
            });
          } catch (error) {
            console.warn(
              "Failed to restore active element position after save:",
              error,
            );
          }
          // Clean up the restoration flags
          this._restoreActiveIndex = null;
          this._restoreKeepEditMode = false;
          this._contentReadyHandler = null;
        };

        // Listen for content-ready event from hax-body
        if (HAXStore.activeHaxBody) {
          HAXStore.activeHaxBody.addEventListener(
            "hax-body-content-ready",
            this._contentReadyHandler,
            { once: true },
          );
        }
      }

      // force an update in the store to reprocess what is "active"
      // otherwise the page data that was just saved won't be reflected until hitting a different
      // page, causing a temporary state error if going to edit again
      let tmp = store.activeId;
      store.activeId = null;
      store.activeId = tmp;
      store.toast(this._withOldAddresses(this.t.pageSaved, kept), 4000, {
        hat: "random",
        tone: "success",
      });
    }, 300);
  }

  _handleOutlineResponse(e) {
    const kept = this._addressesKept(e?.detail?.response?.data?.items ?? []);
    // trigger a refresh of the data in node
    setTimeout(() => {
      store.playSound("coin");
      this.dispatchEvent(
        new CustomEvent("haxcms-trigger-update", {
          bubbles: true,
          composed: true,
          cancelable: false,
          detail: true,
        }),
      );
      store.toast(this._withOldAddresses(this.t.outlineSaved, kept), 4000, {
        hat: "random",
        tone: "success",
      });
      // If the active page's slug changed, redirect to the new URL
      const activeItem = store.activeItem;
      // MicroFrontendRegistry.call returns the full {status, data} envelope,
      // and saveOutline returns {status:200, data:{items: site.manifest.items}}.
      // Read data.items (not response.items, which is always undefined).
      const responseItems =
        e &&
        e.detail &&
        e.detail.response &&
        e.detail.response.data &&
        e.detail.response.data.items
          ? e.detail.response.data.items
          : null;
      if (activeItem && activeItem.id && responseItems) {
        const updatedItem = responseItems.find(
          (item) => item && item.id === activeItem.id,
        );
        if (
          updatedItem &&
          updatedItem.slug &&
          updatedItem.slug !== activeItem.slug
        ) {
          // a rename saved from the open admin (Structure) keeps it open
          const newSlug = this._keepAdminRoute(updatedItem.slug);
          globalThis.history.replaceState({}, null, newSlug);
          globalThis.dispatchEvent(new PopStateEvent("popstate"));
        }
      }
    }, 300);
  }

  /**
   * A site settings save (Details, SEO, Appearance, Blocks, Editor,
   * Platform) went through: load site.json again so the store, the theme
   * and the editor's platform settings pick it up in place. No page reload:
   * that collapsed the settings menu, moved focus and could bring up the
   * service worker's update notice (haxtheweb/issues#3542 E2). The theme
   * swaps on store.manifest's theme, and HAXStore.platformConfig follows
   * store.platformConfig.
   */
  _refreshAfterSettingsSave() {
    store.playSound("coin");
    this.dispatchEvent(
      new CustomEvent("haxcms-trigger-update", {
        bubbles: true,
        composed: true,
        cancelable: false,
        detail: true,
      }),
    );
  }

  _handleManifestResponse(_e) {
    this._refreshAfterSettingsSave();
  }

  _handlePlatformSettingsResponse(_e) {
    this._refreshAfterSettingsSave();
  }
  _handleAllowedBlocksResponse(e) {
    this._handlePlatformSettingsResponse(e);
  }
  _handleEditorSettingsResponse(e) {
    this._handlePlatformSettingsResponse(e);
  }

  _handleAppearanceSettingsResponse(_e) {
    this._refreshAfterSettingsSave();
  }

  _handleNodeDetailsResponse(e) {
    // Patch the local manifest item from the server response so the editor
    // reflects the change immediately (title/slug/description/tags/icon/etc.)
    // without waiting for the manifest reload. This avoids stale values when
    // re-opening quick operations like edit-tags, especially when successive
    // saves happen within the same second (the _timeStamp cache-buster would
    // otherwise not change and skip the loadJOSData reload).
    const response = e && e.detail ? e.detail.response : null;
    const data = response && response.data ? response.data : null;
    const kept = this._addressesKept([data]);
    // Capture the active page's slug BEFORE patching so we can redirect the
    // browser when a node-details op (setTitle/setParent/indent/outdent/setSlug)
    // changed the active page's slug. Without this, the URL bar keeps the stale
    // slug and the next navigation/reload hits page-not-found.
    const activeItem = store.activeItem;
    const activeId = activeItem && activeItem.id ? activeItem.id : null;
    const previousActiveSlug =
      activeItem && typeof activeItem.slug === "string"
        ? activeItem.slug
        : null;
    if (data && data.id) {
      const item = store.findItem(data.id);
      if (item) {
        if (typeof data.title === "string") {
          item.title = data.title;
        }
        if (typeof data.slug === "string") {
          item.slug = data.slug;
        }
        if (typeof data.description === "string") {
          item.description = data.description;
        }
        // outline operations (move, indent, change parent) answer with the
        // page's new place; a null parent is the top level
        if (Object.prototype.hasOwnProperty.call(data, "parent")) {
          item.parent = data.parent ? data.parent : null;
        }
        if (Number.isFinite(Number(data.order)) && data.order !== null) {
          item.order = Number(data.order);
        }
        if (Number.isFinite(Number(data.indent)) && data.indent !== null) {
          item.indent = Number(data.indent);
        }
        this._syncPageBreakPlacement(item);
        if (data.metadata && typeof data.metadata === "object") {
          if (!item.metadata || typeof item.metadata !== "object") {
            item.metadata = {};
          }
          // node-detail operations set or clear these metadata fields; the
          // backend deletes on clear, so mirror that locally to keep the
          // manifest item in sync with the server.
          const metadataKeys = [
            "tags",
            "icon",
            "image",
            "imageFraming",
            "relatedItems",
            "locked",
            "published",
            "hideInMenu",
            "hideTitle",
            "overridePathauto",
          ];
          metadataKeys.forEach((key) => {
            if (Object.prototype.hasOwnProperty.call(data.metadata, key)) {
              item.metadata[key] = data.metadata[key];
            } else if (
              Object.prototype.hasOwnProperty.call(item.metadata, key)
            ) {
              delete item.metadata[key];
            }
          });
        }
      }
    }
    setTimeout(() => {
      store.playSound("coin");
      this.dispatchEvent(
        new CustomEvent("haxcms-trigger-update", {
          bubbles: true,
          composed: true,
          cancelable: false,
          detail: true,
        }),
      );
      // If this operation changed the active page's slug, redirect to the
      // new URL so the browser doesn't sit on a stale slug that no longer
      // resolves. Mirrors _handleOutlineResponse's redirect behavior. This
      // comes before the toast: a change of address hides any toast.
      if (
        data &&
        data.id &&
        activeId &&
        data.id === activeId &&
        typeof data.slug === "string" &&
        previousActiveSlug !== null &&
        data.slug !== previousActiveSlug
      ) {
        globalThis.history.replaceState({}, null, data.slug);
        globalThis.dispatchEvent(new PopStateEvent("popstate"));
      }
      // part of a larger action that says itself what it did
      if (e.detail?.quiet) {
        return;
      }
      store.toast(
        this._withOldAddresses(
          (e.detail && e.detail.successMessage) ||
            this._nodeDetailMessage(e.detail),
          kept,
        ),
        kept ? 4000 : 3000,
        {
          hat: "construction",
          tone: "success",
        },
      );
    }, 300);
  }
  /**
   * The page-break in the page was built when the content loaded. A content
   * save sends that page-break back, and the backend applies its parent,
   * order and slug, so after an outline operation it has to carry the page's
   * new place or the save would move the page back.
   */
  _syncPageBreakPlacement(item) {
    if (!item || !item.id) {
      return;
    }
    const roots = [globalThis.document];
    if (HAXStore.activeHaxBody) {
      roots.push(HAXStore.activeHaxBody);
    }
    const seen = [];
    roots.forEach((root) => {
      Array.from(root.querySelectorAll("page-break")).forEach((pageBreak) => {
        if (
          seen.includes(pageBreak) ||
          pageBreak.getAttribute("item-id") !== String(item.id)
        ) {
          return;
        }
        seen.push(pageBreak);
        if (item.parent) {
          pageBreak.setAttribute("parent", String(item.parent));
        } else {
          pageBreak.removeAttribute("parent");
        }
        if (Number.isFinite(Number(item.order)) && item.order !== null) {
          pageBreak.setAttribute("order", String(item.order));
        }
        if (typeof item.slug === "string" && item.slug !== "") {
          pageBreak.setAttribute("slug", item.slug);
        }
      });
    });
  }
  _handleRestoreNodeRevisionResponse(e) {
    const response = e && e.detail ? e.detail.response : null;
    if (!response || !response.data) {
      return;
    }
    this.__replaceEdits = store.editMode;
    setTimeout(() => {
      store.playSound("coin");
      this.dispatchEvent(
        new CustomEvent("haxcms-trigger-update", {
          bubbles: true,
          composed: true,
          cancelable: false,
          detail: true,
        }),
      );
      this.dispatchEvent(
        new CustomEvent("haxcms-trigger-update-node", {
          bubbles: true,
          composed: true,
          cancelable: false,
          detail: true,
        }),
      );
      store.toast(this.t.revisionRestoredLatest, 4000, {
        hat: "construction",
        tone: "success",
      });
      globalThis.dispatchEvent(
        new CustomEvent("haxcms-node-revision-restored", {
          bubbles: true,
          composed: true,
          cancelable: true,
          detail: {
            source: "backend",
            data: response.data,
            raw: response,
          },
        }),
      );
    }, 300);
  }
  /**
   * Tell Page history a restore did not happen, so it can say so instead of
   * waiting. Nothing changed on the server.
   */
  _restoreNodeRevisionFailed(nodeId, hash, status) {
    store.playSound("error");
    globalThis.dispatchEvent(
      new CustomEvent("haxcms-node-revision-restore-failed", {
        bubbles: true,
        composed: true,
        cancelable: false,
        detail: { nodeId: nodeId, hash: hash, status: status },
      }),
    );
  }
  async loadNodeRevisions(e) {
    const detail = e && e.detail ? e.detail : {};
    let nodeId = "";
    if (detail.nodeId) {
      nodeId = String(detail.nodeId);
    } else if (detail.node && detail.node.id) {
      nodeId = String(detail.node.id);
    } else if (this.activeItem && this.activeItem.id) {
      nodeId = String(this.activeItem.id);
    }
    nodeId = nodeId.trim();
    if (!nodeId) {
      return;
    }
    await waitForHAXCMSSiteApiRegistryReady();
    if (
      MicroFrontendRegistry &&
      typeof MicroFrontendRegistry.call === "function" &&
      typeof MicroFrontendRegistry.has === "function" &&
      MicroFrontendRegistry.has("@site/listItemRevisions")
    ) {
      const params = {
        idOrSlug: nodeId,
      };
      if (typeof detail.limit !== "undefined" && detail.limit !== null) {
        params["page.limit"] = String(detail.limit);
      }
      if (typeof detail.offset !== "undefined" && detail.offset !== null) {
        params["page.offset"] = String(detail.offset);
      }
      try {
        const response = await MicroFrontendRegistry.call(
          "@site/listItemRevisions",
          params,
          null,
          null,
        );
        let status = 0;
        if (response && typeof response.status === "number") {
          status = response.status;
        } else if (response && typeof response.status === "string") {
          const parsed = parseInt(response.status, 10);
          status = Number.isNaN(parsed) ? 0 : parsed;
        }
        if (status === 0 || status === 200) {
          const responseData =
            response && response.data && typeof response.data === "object"
              ? response.data
              : null;
          if (responseData) {
            globalThis.dispatchEvent(
              new CustomEvent("haxcms-node-revisions-loaded", {
                bubbles: true,
                composed: true,
                cancelable: true,
                detail: {
                  source: "backend",
                  data: responseData,
                  raw: response,
                },
              }),
            );
            return;
          }
        }
      } catch {
        // intentionally empty
      }
    }
  }
  async loadNodeRevision(e) {
    const detail = e && e.detail ? e.detail : {};
    let nodeId = "";
    if (detail.nodeId) {
      nodeId = String(detail.nodeId);
    } else if (detail.node && detail.node.id) {
      nodeId = String(detail.node.id);
    } else if (this.activeItem && this.activeItem.id) {
      nodeId = String(this.activeItem.id);
    }
    nodeId = nodeId.trim();
    const hash = detail.hash ? String(detail.hash).trim() : "";
    if (!nodeId || !hash) {
      return;
    }
    await waitForHAXCMSSiteApiRegistryReady();
    if (
      !MicroFrontendRegistry ||
      typeof MicroFrontendRegistry.call !== "function" ||
      typeof MicroFrontendRegistry.has !== "function" ||
      !MicroFrontendRegistry.has("@site/getItemRevisionById")
    ) {
      return;
    }
    try {
      const response = await MicroFrontendRegistry.call(
        "@site/getItemRevisionById",
        {
          idOrSlug: nodeId,
          revisionId: hash,
        },
        null,
        null,
      );
      let status = 0;
      if (response && typeof response.status === "number") {
        status = response.status;
      } else if (response && typeof response.status === "string") {
        const parsed = parseInt(response.status, 10);
        status = Number.isNaN(parsed) ? 0 : parsed;
      }
      if (
        (status === 0 || status === 200) &&
        response &&
        response.data &&
        typeof response.data === "object"
      ) {
        globalThis.dispatchEvent(
          new CustomEvent("haxcms-node-revision-loaded", {
            bubbles: true,
            composed: true,
            cancelable: true,
            detail: {
              source: "backend",
              data: response.data,
              raw: response,
            },
          }),
        );
      }
    } catch {
      // intentionally empty
    }
  }
  /**
   * Both sides of a page history comparison in one request, through
   * @site/compareItemRevisions. The event is cancelled at once when this
   * editor takes it, so the page history knows to wait; the answer is
   * haxcms-node-revisions-compared, or haxcms-node-revisions-compare-failed
   * when the backend has no compare (older sites) or it fails, and the page
   * history then loads each version on its own.
   */
  compareNodeRevisions(e) {
    const detail = e && e.detail ? e.detail : {};
    let nodeId = "";
    if (detail.nodeId) {
      nodeId = String(detail.nodeId);
    } else if (detail.node && detail.node.id) {
      nodeId = String(detail.node.id);
    } else if (this.activeItem && this.activeItem.id) {
      nodeId = String(this.activeItem.id);
    }
    nodeId = nodeId.trim();
    const from = detail.from ? String(detail.from).trim() : "";
    const to = detail.to ? String(detail.to).trim() : "";
    if (!nodeId || !from || !to) {
      return;
    }
    if (e && typeof e.preventDefault === "function") {
      e.preventDefault();
    }
    this._compareNodeRevisions(nodeId, from, to);
  }
  async _compareNodeRevisions(nodeId, from, to) {
    const failed = (status) => {
      globalThis.dispatchEvent(
        new CustomEvent("haxcms-node-revisions-compare-failed", {
          bubbles: true,
          composed: true,
          cancelable: false,
          detail: { nodeId: nodeId, from: from, to: to, status: status },
        }),
      );
    };
    await waitForHAXCMSSiteApiRegistryReady();
    if (
      !MicroFrontendRegistry ||
      typeof MicroFrontendRegistry.call !== "function" ||
      typeof MicroFrontendRegistry.has !== "function" ||
      !MicroFrontendRegistry.has("@site/compareItemRevisions")
    ) {
      failed(0);
      return;
    }
    try {
      const response = await MicroFrontendRegistry.call(
        "@site/compareItemRevisions",
        {
          idOrSlug: nodeId,
          revisionId: from,
          compareRevisionId: to,
        },
        null,
        null,
      );
      let status = 0;
      if (response && typeof response.status === "number") {
        status = response.status;
      } else if (response && typeof response.status === "string") {
        const parsed = parseInt(response.status, 10);
        status = Number.isNaN(parsed) ? 0 : parsed;
      }
      if (
        (status === 0 || status === 200) &&
        response &&
        response.data &&
        typeof response.data === "object"
      ) {
        globalThis.dispatchEvent(
          new CustomEvent("haxcms-node-revisions-compared", {
            bubbles: true,
            composed: true,
            cancelable: false,
            detail: {
              source: "backend",
              from: from,
              to: to,
              data: response.data,
              raw: response,
            },
          }),
        );
        return;
      }
      failed(status);
    } catch {
      failed(0);
    }
  }
  async restoreNodeRevision(e) {
    const detail = e && e.detail ? e.detail : {};
    let nodeId = "";
    if (detail.nodeId) {
      nodeId = String(detail.nodeId);
    } else if (detail.node && detail.node.id) {
      nodeId = String(detail.node.id);
    } else if (this.activeItem && this.activeItem.id) {
      nodeId = String(this.activeItem.id);
    }
    nodeId = nodeId.trim();
    const hash = detail.hash ? String(detail.hash).trim() : "";
    if (!nodeId || !hash) {
      return;
    }
    await waitForHAXCMSSiteApiRegistryReady();
    if (
      !MicroFrontendRegistry ||
      typeof MicroFrontendRegistry.call !== "function" ||
      typeof MicroFrontendRegistry.has !== "function" ||
      !MicroFrontendRegistry.has("@site/restoreItemRevision")
    ) {
      return;
    }
    this.setProcessingVisual();
    try {
      const params = {
        idOrSlug: nodeId,
        revisionId: hash,
      };
      // optional reason, added to the commit summary by the backend
      const note =
        typeof detail.note === "string"
          ? detail.note.replace(/\s+/g, " ").trim()
          : "";
      if (note) {
        params.note = note;
      }
      const response = await MicroFrontendRegistry.call(
        "@site/restoreItemRevision",
        params,
        null,
        null,
      );
      let status = 0;
      if (response && typeof response.status === "number") {
        status = response.status;
      } else if (response && typeof response.status === "string") {
        const parsed = parseInt(response.status, 10);
        status = Number.isNaN(parsed) ? 0 : parsed;
      }
      if (
        (status === 0 || status === 200) &&
        response &&
        response.data &&
        typeof response.data === "object"
      ) {
        this._handleRestoreNodeRevisionResponse({
          detail: {
            response: response,
          },
        });
      } else {
        this._restoreNodeRevisionFailed(nodeId, hash, status);
      }
    } catch (error) {
      console.warn("Restore revision error:", error);
      this._restoreNodeRevisionFailed(nodeId, hash, 0);
    } finally {
      this.clearProcessingVisual();
    }
  }
  /**
   * Save node event
   */
  async saveNode(e) {
    if (!this.activeItem || !this.activeItem.id || !HAXStore.activeHaxBody) {
      return;
    }
    // only the page's own body is ever saved as the page: a region open in
    // place (site-region-editor) has bodies of its own (haxtheweb/issues#3408)
    if (store.regionEditing) {
      return;
    }
    const siteName = this._siteName();
    if (!siteName) {
      store.toast(this.t.unableToSaveMissingSite, 3000, {
        fire: true,
        tone: "danger",
      });
      store.playSound("error");
      return;
    }
    // Capture active element index before save for "keep editing" mode
    let activeElementIndex = null;
    if (
      e.detail &&
      e.detail.keepEditMode &&
      HAXStore.activeHaxBody &&
      HAXStore.activeNode
    ) {
      const bodyChildren = Array.from(HAXStore.activeHaxBody.children);
      activeElementIndex = bodyChildren.indexOf(HAXStore.activeNode);
      // Store this for restoration after save
      this._restoreActiveIndex = activeElementIndex;
      this._restoreKeepEditMode = true;
    } else {
      this._restoreActiveIndex = null;
      this._restoreKeepEditMode = false;
    }

    // Serialize current DOM content (including page-break) as-is. Entity
    // normalization for attributes like title/description is handled on
    // the backend so we do not clobber freshly edited values here.
    const sent = pageDraftSending();
    let body = await HAXStore.activeHaxBody.haxToContent();
    // the body was replaced without its page-break (an import, a paste,
    // an agent): put this page's back, built from the page as it is now,
    // so the save keeps its title, slug and status (haxtheweb/issues#3437)
    body = ensureItemPageBreak(body, toJS(this.activeItem), {
      pageBreakHidden: store.platformAllows("pageBreak") === false,
    });
    const itemId = String(this.activeItem.id);
    // the editor has closed: show what was written, not the page as it was.
    // Before anything else is worked out from it, so the old text is on
    // screen as briefly as it can be (haxtheweb/issues#3559 S83)
    const drawn = !store.editMode && !(e.detail && e.detail.keepEditMode);
    if (drawn) {
      this._pageSaving({ itemId, html: body });
    }
    const schema = await HAXStore.htmlToHaxElements(body);
    // if the save never lands, the edits are still in this browser
    await this._keepPageDraft();
    this.setProcessingVisual();
    this.__lastRequestError = null;
    let answered;
    this.__pageSave = {
      key: `${siteName}|${itemId}`,
      siteName,
      itemId,
      sent,
      at: Date.now(),
      landed: new Promise((resolve) => {
        answered = resolve;
      }),
    };
    const saved = await this._requestJson({
      requestId: "nodeupdateajax",
      operationName: "@site/updateContentByIdOrSlug",
      payload: {
        idOrSlug: itemId,
        site: {
          name: siteName,
        },
        body,
        schema,
        node: {
          id: itemId,
          body: body,
          schema: schema,
        },
      },
      unavailableMessage: this.t.pageSaveEndpointUnavailable,
      // one message, not "500 Operation failed" and then the helpful one
      quiet: true,
      onSuccess: (response) => {
        this._handleNodeResponse({
          detail: {
            value: response,
          },
        });
        // the workbench shows each site's page check: report what was
        // saved (haxtheweb/issues#3455); never in the way of the save
        reportPageCheckFromHtml([{ id: itemId, html: body }], "save").catch(
          () => {},
        );
      },
    });
    answered(!!saved);
    if (!saved && drawn) {
      this._pageSaving({ itemId, failed: true });
    }
    // open again already: Cancel and leaving have to ask, since the page
    // opened with edits that never reached the server
    if (!saved && store.editMode && markPageDraftUnsaved(siteName, itemId)) {
      const ui = globalThis.document.querySelector("haxcms-site-editor-ui");
      if (ui) {
        ui._originalContent = "";
      }
    }
    // the connection-lost message has its own way back (Reconnect)
    if (!saved && haxcmsSiteApiRegistryLastError() === "") {
      const failed = this.__lastRequestError;
      const status = failed ? parseInt(failed.status, 10) : 0;
      // not offered (already editing again): the failure is still said.
      // 401, 403 and 405 are handled where they arrive
      if (
        !this._offerEditsAfterFailedSave(itemId) &&
        failed &&
        [401, 403, 405].indexOf(status) === -1
      ) {
        this.lastErrorChanged({ detail: { value: failed, target: null } });
      }
    }
  }
  /** tell the page on screen about a save (haxcms-site-builder) */
  _pageSaving(detail) {
    globalThis.dispatchEvent(
      new CustomEvent("haxcms-page-saving", { detail: detail }),
    );
  }
  /**
   * A page save that did not land: the editor has already closed and shows
   * the saved page, so say in plain words that the edits are kept and offer
   * them back with one button (the copy was taken before the request).
   * Left alone when the person was signed out or is still editing.
   * @param {string} itemId the page that was being saved
   */
  _offerEditsAfterFailedSave(itemId) {
    if (!this.jwt || this.jwt === "null" || store.editMode) {
      return false;
    }
    const failed = this.__lastRequestError || {};
    const status = parseInt(failed.status, 10);
    // a refusal the backend explains (a locked page) keeps its reason
    const reason =
      status >= 400 && status < 500 ? haxcmsApiMessage(failed, "") : "";
    const message =
      reason !== ""
        ? this.t.pageNotSavedReason.replace("{reason}", () => reason)
        : this.t.pageNotSaved;
    const resume = globalThis.document.createElement("button");
    resume.type = "button";
    resume.textContent = this.t.resumeEditing;
    resume.addEventListener("click", () => {
      this._resumePageDraft(itemId);
    });
    store.toast(message, 0, {
      fire: true,
      tone: "danger",
      slot: resume,
    });
    return true;
  }
  /**
   * Single-field site save: one of setTitle / setDescription / setIcon
   * through @site/updateSiteDetails, the site counterpart of the
   * haxcms-save-node-details single-field page save. The returned values
   * are patched into the store in place (no manifest reload), so whatever
   * shows them (a theme, Merlin) updates where it is.
   */
  /**
   * One single-field save (site or page), from Merlin, a theme's controls
   * or an in-place field. A save that names an in-place address must match
   * the allow-list (HAXCMSInPlaceFields.js): same scope, same operation and
   * the same page, or nothing is sent. The sender's respond(ok) hears how
   * it went; an in-place save's toast names the field.
   *
   * No in-place save while the page is open in HAX (edit mode): the editor
   * owns the page then, and its page-break carries the title, description
   * and icon it will save, so a change from outside would rewrite what the
   * person is editing (and could undo a title they just typed). Saves
   * without an address (the editor's own page details) are not affected.
   */
  async _detailsSave(e, scope) {
    const detail =
      e && e.detail && typeof e.detail === "object" ? e.detail : {};
    const respond =
      typeof detail.respond === "function" ? detail.respond : null;
    const clean = Object.assign({}, detail);
    delete clean.respond;
    delete clean.address;
    let successMessage = null;
    if (Object.prototype.hasOwnProperty.call(detail, "address")) {
      if (toJS(store.editMode)) {
        store.toast(this.t.inPlaceWhileEditing, 3000, {
          fire: true,
          tone: "danger",
        });
        store.playSound("error");
        if (respond) {
          respond(false);
        }
        return false;
      }
      const field = inPlaceField(detail.address);
      const pageId = String(detail.id || detail.idOrSlug || "");
      if (
        !field ||
        field.scope !== scope ||
        field.operation !== detail.operation ||
        (scope === "page" && field.id !== pageId)
      ) {
        store.toast(this.t.inPlaceRefused, 3000, {
          fire: true,
          tone: "danger",
        });
        store.playSound("error");
        if (respond) {
          respond(false);
        }
        return false;
      }
      const key =
        "inPlaceField" +
        field.label.charAt(0).toUpperCase() +
        field.label.substring(1);
      successMessage = this.t.inPlaceSaved.replace(
        "{field}",
        () => this.t[key] || IN_PLACE_FIELD_LABELS[field.label],
      );
    }
    let ok = false;
    try {
      ok =
        scope === "site"
          ? await this.saveSiteDetails({ detail: clean }, successMessage)
          : await this.saveNodeDetails({ detail: clean }, successMessage);
    } finally {
      if (respond) {
        respond(ok === true);
      }
    }
    return ok === true;
  }

  async saveSiteDetails(e, successMessage = null) {
    const detail =
      e && e.detail && typeof e.detail === "object" ? e.detail : {};
    const operation =
      typeof detail.operation === "string" ? detail.operation.trim() : "";
    if (!operation) {
      store.toast(this.t.unableToCompleteMissingOperation, 3000, {
        fire: true,
        tone: "danger",
      });
      store.playSound("error");
      return false;
    }
    // only the site operations the backends define are ever sent
    if (SITE_DETAIL_OPERATIONS.indexOf(operation) === -1) {
      store.toast(this.t.inPlaceRefused, 3000, {
        fire: true,
        tone: "danger",
      });
      store.playSound("error");
      return false;
    }
    this.setProcessingVisual();
    await waitForHAXCMSSiteApiRegistryReady();
    if (
      !MicroFrontendRegistry ||
      typeof MicroFrontendRegistry.call !== "function" ||
      typeof MicroFrontendRegistry.has !== "function" ||
      !MicroFrontendRegistry.has("@site/updateSiteDetails")
    ) {
      store.toast(this.t.siteDetailsEndpointUnavailable, 3000, {
        fire: true,
        tone: "warning",
      });
      store.playSound("error");
      return;
    }
    // the operation's own value goes with it (every field the backends
    // define for updateSiteDetails; nothing else is sent)
    const payload = { operation: operation };
    SITE_DETAIL_VALUE_KEYS.forEach((key) => {
      if (Object.prototype.hasOwnProperty.call(detail, key)) {
        payload[key] = detail[key];
      }
    });
    try {
      const response = await MicroFrontendRegistry.call(
        "@site/updateSiteDetails",
        payload,
        null,
        null,
      );
      const status =
        response && Number.isFinite(Number(response.status))
          ? Number(response.status)
          : 0;
      const data = response && response.data ? response.data : null;
      if ((status === 0 || status === 200) && data) {
        // patch in place: observers of store.manifest (themes, Merlin)
        // re-render with the saved values
        if (typeof data.title === "string") {
          store.manifest.title = data.title;
        }
        if (typeof data.description === "string") {
          store.manifest.description = data.description;
        }
        // theme variables the operation touched: the icon, or the banner
        // (setImage can also remove the alt text along with the banner)
        const themeKeys = {
          setIcon: ["icon"],
          setImage: ["image", "imageAlt"],
          setImageAlt: ["imageAlt"],
        }[operation];
        if (themeKeys && store.manifest.metadata) {
          if (!store.manifest.metadata.theme) {
            store.manifest.metadata.theme = {};
          }
          if (!store.manifest.metadata.theme.variables) {
            store.manifest.metadata.theme.variables = {};
          }
          const variables = store.manifest.metadata.theme.variables;
          themeKeys.forEach((key) => {
            if (data[key]) {
              variables[key] = data[key];
            } else if (key === "imageAlt" && operation === "setImageAlt") {
              // an empty alt is a choice (a decorative banner), kept as ""
              variables[key] = "";
            } else {
              delete variables[key];
            }
          });
        }
        // values kept elsewhere in site.json: the author, the logo, the
        // license (an empty value removes the key, as the backends do)
        const metadata = store.manifest.metadata;
        const place = SITE_DETAIL_PLACES[operation];
        if (place && metadata) {
          const value = data[place.from];
          let target = store.manifest;
          if (place.in) {
            if (!metadata[place.in] || typeof metadata[place.in] !== "object") {
              metadata[place.in] = {};
            }
            target = metadata[place.in];
          }
          if (typeof value === "string" && value !== "") {
            target[place.key] = value;
          } else {
            delete target[place.key];
          }
        }
        store.playSound("coin");
        store.toast(successMessage || this.t.siteDetailsSaved, 3000, {
          hat: "construction",
          tone: "success",
        });
        return true;
      }
      store.toast(
        haxcmsApiMessage(
          response,
          this.t.unableToCompleteOperationStatus.replace(
            "{status}",
            () => status,
          ),
        ),
        4000,
        { fire: true, tone: "danger" },
      );
      store.playSound("error");
    } catch {
      store.toast(this.t.unableToCompleteOperation, 4000, {
        fire: true,
        tone: "danger",
      });
      store.playSound("error");
    }
  }

  /**
   * Save node event
   */

  async saveNodeDetails(e, successMessage = null) {
    // Check platform configuration before allowing outline operations
    if (!store.platformAllows("outlineDesigner")) {
      store.toast(this.t.outlineOperationsDisabled, 3000, {
        fire: true,
        tone: "warning",
      });
      return;
    }

    const detail =
      e && e.detail && typeof e.detail === "object" ? e.detail : {};
    const itemId =
      detail && typeof detail.id === "string"
        ? detail.id.trim()
        : detail && detail.id
          ? String(detail.id).trim()
          : detail && typeof detail.idOrSlug === "string"
            ? detail.idOrSlug.trim()
            : detail && detail.idOrSlug
              ? String(detail.idOrSlug).trim()
              : "";
    if (!itemId) {
      store.toast(this.t.unableToCompleteMissingId, 3000, {
        fire: true,
        tone: "danger",
      });
      store.playSound("error");
      return;
    }
    const operation =
      detail && typeof detail.operation === "string"
        ? detail.operation.trim()
        : "";
    if (!operation) {
      store.toast(this.t.unableToCompleteMissingOperation, 3000, {
        fire: true,
        tone: "danger",
      });
      store.playSound("error");
      return;
    }

    this.setProcessingVisual();
    await waitForHAXCMSSiteApiRegistryReady();
    if (
      !MicroFrontendRegistry ||
      typeof MicroFrontendRegistry.call !== "function" ||
      typeof MicroFrontendRegistry.has !== "function" ||
      !MicroFrontendRegistry.has("@site/updateItem")
    ) {
      store.toast(this.t.itemUpdateEndpointUnavailable, 3000, {
        fire: true,
        tone: "warning",
      });
      store.playSound("error");
      return;
    }
    const payload = {
      ...detail,
      idOrSlug: itemId,
    };
    if (Object.prototype.hasOwnProperty.call(payload, "id")) {
      delete payload.id;
    }
    try {
      const response = await MicroFrontendRegistry.call(
        "@site/updateItem",
        payload,
        null,
        null,
      );
      let status = 0;
      if (response && typeof response.status === "number") {
        status = response.status;
      } else if (response && typeof response.status === "string") {
        const parsed = parseInt(response.status, 10);
        status = Number.isNaN(parsed) ? 0 : parsed;
      }
      if (status === 0 || status === 200) {
        this._handleNodeDetailsResponse({
          detail: {
            // what was asked for, so the toast can say what it did
            // ("Page unlocked", not "Page details saved";
            // haxtheweb/issues#3542 D9)
            ...detail,
            response: response,
            successMessage: successMessage,
          },
        });
        return true;
      }
      const message = haxcmsApiMessage(
        response,
        this.t.unableToCompleteOperationStatus.replace(
          "{status}",
          () => status,
        ),
      );
      store.toast(message, 4000, { fire: true, tone: "danger" });
      store.playSound("error");
    } catch {
      store.toast(this.t.unableToCompleteOperation, 4000, {
        fire: true,
        tone: "danger",
      });
      store.playSound("error");
    }
  }
  /**
   * Save the outline based on an event firing.
   */

  saveOutline(e) {
    const siteName = this._siteName();
    if (!siteName) {
      store.toast(this.t.outlineSaveEndpointUnavailable, 3000, {
        fire: true,
        tone: "warning",
      });
      store.playSound("error");
      this._emitAdminSaveResult("@site/updateSiteOutline", false);
      return;
    }
    this.setProcessingVisual();
    // the same request as before; _requestAdminSave also tells the site
    // admin dialog how it went, so Structure shows Saving and Saved
    this._requestAdminSave({
      requestId: "outlineupdateajax",
      operationName: "@site/updateSiteOutline",
      payload: {
        site: {
          name: siteName,
        },
        items: e && e.detail ? e.detail : [],
      },
      unavailableMessage: this.t.outlineSaveEndpointUnavailable,
      // a server that never answers must not leave Structure on Saving with
      // the unsaved outline only a reload away from being lost: after
      // saveTimeout the request is aborted and the save reported as failed,
      // keeping every change. Aborting stops the browser waiting, not the
      // server: it may still finish writing the outline. The next Save then
      // sends the same outline again (the client cannot know what landed),
      // which re-applies it; pages marked new would be created a second time,
      // as after any failure the server did not report (malformed answer,
      // dropped connection).
      timeout: this.saveTimeout,
      onSuccess: (response) => {
        this._handleOutlineResponse({
          detail: {
            response,
          },
        });
      },
    });
  }
  // processing visualization
  // duration defaults to 5s for short operations; pass a larger value for
  // long-running import/export work on very large sites so the indicator
  // does not vanish mid-operation. Pair with clearProcessingVisual().
  setProcessingVisual(duration = 5000) {
    let loadingIcon = globalThis.document.createElement("simple-icon-lite");
    loadingIcon.icon = "hax:loading";
    loadingIcon.style.setProperty("--simple-icon-height", "40px");
    loadingIcon.style.setProperty("--simple-icon-width", "40px");
    loadingIcon.style.height = "150px";
    loadingIcon.style.marginLeft = "8px";
    store.toast(this.t.processing, duration, {
      hat: "construction",
      slot: loadingIcon,
      tone: "working",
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
  /**
   * Save the outline based on an event firing.
   */

  saveManifest(e) {
    // now let's work on the outline
    let values = e && e.detail ? e.detail : {};
    if (!values || typeof values !== "object") {
      values = {};
    }
    if (!values.manifest || typeof values.manifest !== "object") {
      values.manifest = {};
    }
    const siteName = this._siteName();
    if (!siteName) {
      store.toast(this.t.siteSaveEndpointUnavailable, 3000, {
        fire: true,
        tone: "warning",
      });
      store.playSound("error");
      this._emitAdminSaveResult("@site/updateSiteSummary", false);
      return;
    }
    // add in our standard pieces

    if (values.site) {
      values.site.name = siteName;
    } else {
      values.site = {
        name: siteName,
      };
    }
    this.setProcessingVisual();
    this._requestAdminSave({
      requestId: "manifestupdateajax",
      operationName: "@site/updateSiteSummary",
      payload: values,
      unavailableMessage: this.t.siteSaveEndpointUnavailable,
      onSuccess: (response) => {
        this._handleManifestResponse({
          detail: {
            response,
          },
        });
      },
    });
  }

  /**
   * _requestJson for a site admin save: the same request, plus exactly one
   * haxcms-admin-save-result report with the save's final outcome.
   * - ok when onSuccess runs (the first attempt, or the retry after a token
   *   refresh)
   * - failed when the request resolves empty or throws, unless a token
   *   refresh is under way: then the retry's outcome is the save's outcome,
   *   and the shell keeps showing Saving (Save stays disabled, so nothing can
   *   be sent twice meanwhile)
   * - failed when the refresh fails, returns no token, or has not come back
   *   within saveTimeout; that request is then never sent again, so a save
   *   reported as failed cannot be applied later behind the person's back
   * options.timeout (ms) also bounds each attempt (see _callSiteOperation).
   */
  _requestAdminSave(options) {
    const operation = options.operationName;
    const onSuccess = options.onSuccess;
    let reported = false;
    let waiting = false;
    let waitTimer = null;
    let waitTarget = null;
    const stopWaiting = () => {
      clearTimeout(waitTimer);
      waitTimer = null;
      if (waitTarget) {
        this.__refreshWaitingSaves.delete(waitTarget);
      }
      waiting = false;
    };
    const report = (ok) => {
      stopWaiting();
      if (reported) {
        return;
      }
      reported = true;
      this._emitAdminSaveResult(operation, ok);
    };
    const giveUp = () => {
      if (!waitTarget || !waitTarget.__refreshPending) {
        return;
      }
      waitTarget.__abandoned = true;
      waitTarget.__refreshPending = false;
      this._clearRefreshRetryCount(waitTarget);
      report(false);
    };
    const request = this._requestJson(
      Object.assign({}, options, {
        onSuccess: (response) => {
          report(true);
          if (typeof onSuccess === "function") {
            onSuccess(response);
          }
        },
        onSettled: (response, target) => {
          if (response) {
            return;
          }
          if (target && target.__refreshPending && !reported) {
            // wait for the retry, but not forever
            stopWaiting();
            waiting = true;
            waitTarget = target;
            this.__refreshWaitingSaves.set(target, giveUp);
            const limit = this.saveTimeout > 0 ? this.saveTimeout : 60000;
            waitTimer = setTimeout(giveUp, limit);
            return;
          }
          report(false);
        },
      }),
    );
    Promise.resolve(request)
      .then((response) => {
        if (!response && !waiting) {
          report(false);
        }
      })
      .catch(() => {
        report(false);
      });
    return request;
  }

  /**
   * Tell the site admin dialog (haxcms-site-admin) how a save it sent went,
   * so it can show saved or failed and keep the person on the section.
   * Purely informational: it changes nothing about the save itself.
   */
  _emitAdminSaveResult(operation, ok) {
    globalThis.dispatchEvent(
      new CustomEvent("haxcms-admin-save-result", {
        bubbles: true,
        composed: true,
        cancelable: false,
        detail: { operation: operation, ok: !!ok },
      }),
    );
  }

  async normalizeSlugs(_e) {
    const siteName = this._siteName();
    if (!siteName) {
      store.toast(this.t.slugNormalizationEndpointUnavailable, 3000, {
        fire: true,
        tone: "warning",
      });
      store.playSound("error");
      return;
    }
    this.setProcessingVisual();
    await waitForHAXCMSSiteApiRegistryReady();
    if (
      !MicroFrontendRegistry ||
      !MicroFrontendRegistry.has("@site/normalizeSiteSlugs")
    ) {
      store.toast(this.t.slugNormalizationEndpointUnavailable, 3000, {
        fire: true,
        tone: "warning",
      });
      store.playSound("error");
      return;
    }
    try {
      const response = await MicroFrontendRegistry.call(
        "@site/normalizeSiteSlugs",
        { site: { name: siteName } },
        null,
        null,
      );
      // normalizeSiteSlugs returns {status:200, data:{changed, preview,
      // changes:[{id,title,oldSlug,newSlug}], skipped:[{...}]}}. Read the
      // changes array (not data.items, which does not exist on this payload).
      if (response && response.data && Array.isArray(response.data.changes)) {
        const changes = response.data.changes;
        store.playSound("success");
        if (changes.length > 0) {
          store.toast(
            this._withOldAddresses(
              this.t.normalizedPageSlugs.replace(
                "{count}",
                () => changes.length,
              ),
              this._addressesKept(
                changes.map((c) => ({ id: c.id, slug: c.newSlug })),
              ),
            ),
            4000,
            {
              hat: "random",
              tone: "success",
            },
          );
        } else {
          store.toast(this.t.slugNormalizationCompleted, 3000, {
            hat: "random",
            tone: "success",
          });
        }
        this.dispatchEvent(
          new CustomEvent("haxcms-trigger-update", {
            bubbles: true,
            composed: true,
            cancelable: false,
            detail: true,
          }),
        );
        // If the active page's slug changed, redirect to the new URL
        const activeItem = store.activeItem;
        if (activeItem && activeItem.id) {
          const updatedItem = changes.find(
            (change) => change && change.id === activeItem.id,
          );
          if (
            updatedItem &&
            updatedItem.newSlug &&
            updatedItem.newSlug !== activeItem.slug
          ) {
            globalThis.history.replaceState({}, null, updatedItem.newSlug);
            globalThis.dispatchEvent(new PopStateEvent("popstate"));
          }
        }
      } else {
        store.playSound("success");
        store.toast(this.t.slugNormalizationCompleted, 3000, {
          hat: "random",
          tone: "success",
        });
      }
    } catch (error) {
      console.warn(error);
      store.toast(this.t.slugNormalizationFailed, 3000, {
        fire: true,
        tone: "danger",
      });
      store.playSound("error");
    }
  }

  saveSEOSettings(e) {
    const siteName = this._siteName();
    if (!siteName) {
      store.toast(this.t.seoSaveEndpointUnavailable, 3000, {
        fire: true,
        tone: "warning",
      });
      store.playSound("error");
      this._emitAdminSaveResult("@site/updateSiteSeo", false);
      return;
    }
    const detail = e && e.detail ? e.detail : {};
    const manifestAuthor =
      this.manifest && this.manifest.metadata && this.manifest.metadata.author
        ? this.manifest.metadata.author
        : {};
    const manifestSite =
      this.manifest && this.manifest.metadata && this.manifest.metadata.site
        ? this.manifest.metadata.site
        : {};
    const manifestSiteSettings =
      manifestSite && manifestSite.settings ? manifestSite.settings : {};
    const normalizeString = (value, fallback = "") =>
      typeof value !== typeof undefined && value !== null
        ? String(value || "")
        : fallback;
    const toBoolValue = (value, defaultValue) => {
      if (
        value === false ||
        value === "false" ||
        value === 0 ||
        value === "0"
      ) {
        return false;
      }
      if (value === true || value === "true" || value === 1 || value === "1") {
        return true;
      }
      return defaultValue;
    };
    const license =
      detail.license && detail.license !== ""
        ? String(detail.license)
        : this.manifest && this.manifest.license
          ? String(this.manifest.license)
          : "by-sa";
    const authorImage = normalizeString(
      detail.authorImage,
      manifestAuthor && manifestAuthor.image
        ? String(manifestAuthor.image)
        : "",
    );
    const authorName = normalizeString(
      detail.authorName,
      manifestAuthor && manifestAuthor.name ? String(manifestAuthor.name) : "",
    );
    const authorEmail = normalizeString(
      detail.authorEmail,
      manifestAuthor && manifestAuthor.email
        ? String(manifestAuthor.email)
        : "",
    );
    const authorSocialLink = normalizeString(
      detail.authorSocialLink,
      manifestAuthor && manifestAuthor.socialLink
        ? String(manifestAuthor.socialLink)
        : "",
    );
    const authorSocialLink2 = normalizeString(
      detail.authorSocialLink2,
      manifestAuthor && manifestAuthor.socialLink2
        ? String(manifestAuthor.socialLink2)
        : "",
    );
    const authorPhone = normalizeString(
      detail.authorPhone,
      manifestAuthor && manifestAuthor.phone
        ? String(manifestAuthor.phone)
        : "",
    );
    const authorLocation = normalizeString(
      detail.authorLocation,
      manifestAuthor && manifestAuthor.location
        ? String(manifestAuthor.location)
        : "",
    );
    const authorWebsite = normalizeString(
      detail.authorWebsite,
      manifestAuthor && manifestAuthor.website
        ? String(manifestAuthor.website)
        : "",
    );
    const authorWebsite2 = normalizeString(
      detail.authorWebsite2,
      manifestAuthor && manifestAuthor.website2
        ? String(manifestAuthor.website2)
        : "",
    );
    const description = normalizeString(
      detail.description,
      this.manifest && this.manifest.description
        ? String(this.manifest.description)
        : "",
    );
    const logo = normalizeString(
      detail.logo,
      manifestSite && manifestSite.logo ? String(manifestSite.logo) : "",
    );
    const domain = normalizeString(
      detail.domain,
      manifestSite && manifestSite.domain ? String(manifestSite.domain) : "",
    );
    const lang = normalizeString(
      detail.lang,
      manifestSiteSettings && manifestSiteSettings.lang
        ? String(manifestSiteSettings.lang)
        : "",
    );
    const gaID = normalizeString(
      detail.gaID,
      manifestSiteSettings && manifestSiteSettings.gaID
        ? String(manifestSiteSettings.gaID)
        : "",
    );
    const privateSite =
      typeof detail.private !== typeof undefined
        ? toBoolValue(detail.private, false)
        : toBoolValue(
            manifestSiteSettings ? manifestSiteSettings.private : undefined,
            false,
          );
    // the "Log in" link is opt in (haxtheweb/issues#2345)
    const loginLink = toBoolValue(
      typeof detail.loginLink !== typeof undefined
        ? detail.loginLink
        : manifestSiteSettings?.loginLink,
      false,
    );
    const canonical =
      typeof detail.canonical !== typeof undefined
        ? toBoolValue(detail.canonical, true)
        : toBoolValue(
            manifestSiteSettings ? manifestSiteSettings.canonical : undefined,
            true,
          );
    const pathauto =
      typeof detail.pathauto !== typeof undefined
        ? toBoolValue(detail.pathauto, false)
        : toBoolValue(
            manifestSiteSettings ? manifestSiteSettings.pathauto : undefined,
            false,
          );
    const publishPagesOn =
      typeof detail.publishPagesOn !== typeof undefined
        ? toBoolValue(detail.publishPagesOn, true)
        : toBoolValue(
            manifestSiteSettings
              ? manifestSiteSettings.publishPagesOn
              : undefined,
            true,
          );
    // attribution is opt in (haxtheweb/issues#2743); the backend keeps it on
    // while the site holds a lineage
    const attribution =
      typeof detail.attribution !== typeof undefined
        ? toBoolValue(detail.attribution, false)
        : toBoolValue(
            manifestSiteSettings ? manifestSiteSettings.attribution : undefined,
            false,
          );
    // the site's profiles elsewhere (metadata.site.sameAs), a list of URLs
    const sameAs = Array.isArray(detail.sameAs)
      ? detail.sameAs.filter((link) => typeof link === "string")
      : manifestSite && Array.isArray(manifestSite.sameAs)
        ? manifestSite.sameAs.filter((link) => typeof link === "string")
        : [];
    // the site's keywords and the MCP servers it lists for agents
    // (haxtheweb/issues#3550), lists the backends normalize
    const keywords = Array.isArray(detail.keywords)
      ? detail.keywords.filter((word) => typeof word === "string")
      : manifestSite && Array.isArray(manifestSite.keywords)
        ? manifestSite.keywords.filter((word) => typeof word === "string")
        : [];
    const mcp = Array.isArray(detail.mcp)
      ? detail.mcp.filter((link) => typeof link === "string")
      : manifestSite && Array.isArray(manifestSite.mcp)
        ? manifestSite.mcp.filter((link) => typeof link === "string")
        : [];
    const seoValues = {
      description,
      logo,
      domain,
      sameAs,
      keywords,
      mcp,
      lang,
      gaID,
      private: privateSite,
      loginLink,
      canonical,
      pathauto,
      publishPagesOn,
    };
    const payload = {
      site: {
        name: siteName,
      },
      seo: seoValues,
      author: {
        license: license,
        attribution,
        image: authorImage,
        name: authorName,
        email: authorEmail,
        socialLink: authorSocialLink,
        socialLink2: authorSocialLink2,
        phone: authorPhone,
        location: authorLocation,
        website: authorWebsite,
        website2: authorWebsite2,
      },
      manifest: {
        author: {
          "manifest.license": license,
          "manifest.metadata.site.settings.attribution": attribution,
          "manifest.metadata.author.image": authorImage,
          "manifest.metadata.author.name": authorName,
          "manifest.metadata.author.email": authorEmail,
          "manifest.metadata.author.socialLink": authorSocialLink,
          "manifest.metadata.author.socialLink2": authorSocialLink2,
          "manifest.metadata.author.phone": authorPhone,
          "manifest.metadata.author.location": authorLocation,
          "manifest.metadata.author.website": authorWebsite,
          "manifest.metadata.author.website2": authorWebsite2,
        },
        seo: {
          "manifest.description": description,
          "manifest.metadata.site.logo": logo,
          "manifest.metadata.site.domain": domain,
          "manifest.metadata.site.sameAs": sameAs,
          "manifest.metadata.site.keywords": keywords,
          "manifest.metadata.site.mcp": mcp,
          "manifest.metadata.site.settings.lang": lang,
          "manifest.metadata.site.settings.gaID": gaID,
          "manifest.metadata.site.settings.private": privateSite,
          "manifest.metadata.site.settings.loginLink": loginLink,
          "manifest.metadata.site.settings.canonical": canonical,
          "manifest.metadata.site.settings.pathauto": pathauto,
          "manifest.metadata.site.settings.publishPagesOn": publishPagesOn,
        },
      },
    };
    this.setProcessingVisual();
    this._requestAdminSave({
      requestId: "seoupdateajax",
      operationName: "@site/updateSiteSeo",
      payload,
      unavailableMessage: this.t.seoSaveEndpointUnavailable,
      onSuccess: (response) => {
        this._handleManifestResponse({
          detail: {
            response,
          },
        });
      },
    });
  }

  saveAppearanceSettings(e) {
    const siteName = this._siteName();
    if (!siteName) {
      store.toast(this.t.appearanceSaveEndpointUnavailable, 3000, {
        fire: true,
        tone: "warning",
      });
      store.playSound("error");
      this._emitAdminSaveResult("@site/updateSiteAppearance", false);
      return;
    }
    let values = e && e.detail ? JSON.parse(JSON.stringify(e.detail)) : {};
    if (!values.manifest) {
      values.manifest = {};
    }
    if (!values.manifest.theme) {
      values.manifest.theme = {};
    }
    if (values.site) {
      values.site.name = siteName;
    } else {
      values.site = {
        name: siteName,
      };
    }
    this.setProcessingVisual();
    // what the regions hold now, before the theme can change
    const themeBefore = store.themeElement;
    const filledBefore = filledRegions().catch(() => new Set());
    this._requestAdminSave({
      requestId: "appearancesettingsajax",
      operationName: "@site/updateSiteAppearance",
      payload: values,
      unavailableMessage: this.t.appearanceSaveEndpointUnavailable,
      onSuccess: (response) => {
        this._handleAppearanceSettingsResponse({
          detail: {
            response,
          },
        });
        filledBefore.then((filled) =>
          this._noteHiddenRegions(filled, themeBefore),
        );
      },
    });
  }

  /**
   * A new theme may have no place for a region that holds something: say so
   * once it is on screen, instead of leaving the content (or a plugin's
   * button) to be missed later (haxtheweb/issues#3559 S36). Nothing is lost;
   * it shows again in a theme that has the region.
   * @param {Set<string>} filled region names that held something before
   * @param {Element} themeBefore the theme element before the save
   */
  async _noteHiddenRegions(filled, themeBefore) {
    if (!filled || filled.size === 0) {
      return;
    }
    const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
    // the theme swaps once site.json has been read again
    for (let i = 0; i < 40 && store.themeElement === themeBefore; i++) {
      await wait(250);
    }
    const theme = store.themeElement;
    if (!theme || theme === themeBefore) {
      return;
    }
    await globalThis.customElements.whenDefined(theme.localName);
    await theme.updateComplete;
    await wait(500);
    if (store.themeElement !== theme) {
      return;
    }
    const drawn = drawnRegions();
    const hidden = [...filled].filter((name) => !drawn.has(name));
    if (hidden.length === 0) {
      return;
    }
    const manifest = toJS(store.manifest);
    const themeName =
      manifest && manifest.metadata && manifest.metadata.theme
        ? manifest.metadata.theme.name || theme.localName
        : theme.localName;
    const open = globalThis.document.createElement("button");
    open.type = "button";
    open.textContent = this.t.seeRegions;
    open.addEventListener("click", () => {
      const ui = store.cmsSiteEditor.haxCmsSiteEditorUIElement;
      if (ui && typeof ui._openRegionsAdmin === "function") {
        ui._openRegionsAdmin({});
      }
    });
    store.toast(
      this.t.regionsNotShown
        .replace("{theme}", () => themeName)
        .replace("{regions}", () =>
          hidden.map((name) => REGION_LABELS[name] || name).join(", "),
        ),
      12000,
      { hat: "construction", tone: "warning", slot: open },
    );
  }

  savePlatformSettings(e) {
    const siteName = this._siteName();
    if (!siteName) {
      store.toast(this.t.platformSettingsSaveEndpointUnavailable, 3000, {
        fire: true,
        tone: "warning",
      });
      store.playSound("error");
      this._emitAdminSaveResult("@site/updateSitePlatform", false);
      return;
    }
    this.setProcessingVisual();
    this._requestAdminSave({
      requestId: "platformsettingsajax",
      operationName: "@site/updateSitePlatform",
      payload: {
        site: {
          name: siteName,
        },
        platform: e && e.detail ? e.detail : {},
      },
      unavailableMessage: this.t.platformSettingsSaveEndpointUnavailable,
      onSuccess: (response) => {
        this._handlePlatformSettingsResponse({
          detail: {
            response,
          },
        });
      },
    });
  }
  saveEditorSettings(e) {
    const siteName = this._siteName();
    if (!siteName) {
      store.toast(this.t.editorSettingsSaveEndpointUnavailable, 3000, {
        fire: true,
        tone: "warning",
      });
      store.playSound("error");
      this._emitAdminSaveResult("@site/updateSiteEditorSettings", false);
      return;
    }
    const detail = e && e.detail ? JSON.parse(JSON.stringify(e.detail)) : {};
    const audience = detail && detail.audience ? String(detail.audience) : "";
    if (audience !== "novice" && audience !== "expert") {
      store.toast(this.t.editorSettingsInvalid, 3000, {
        fire: true,
        tone: "danger",
      });
      store.playSound("error");
      this._emitAdminSaveResult("@site/updateSiteEditorSettings", false);
      return;
    }
    this.setProcessingVisual();
    this._requestAdminSave({
      requestId: "editorsettingsajax",
      operationName: "@site/updateSiteEditorSettings",
      payload: {
        site: {
          name: siteName,
        },
        platform: {
          audience: audience,
          ...(Array.isArray(detail.hiddenButtons)
            ? { hiddenButtons: detail.hiddenButtons }
            : {}),
        },
      },
      unavailableMessage: this.t.editorSettingsSaveEndpointUnavailable,
      onSuccess: (response) => {
        this._handleEditorSettingsResponse({
          detail: {
            response,
          },
        });
      },
    });
  }
  saveAllowedBlocks(e) {
    const siteName = this._siteName();
    if (!siteName) {
      store.toast(this.t.blocksSaveEndpointUnavailable, 3000, {
        fire: true,
        tone: "warning",
      });
      store.playSound("error");
      this._emitAdminSaveResult("@site/updateSiteAllowedBlocks", false);
      return;
    }
    const detail = e && e.detail ? JSON.parse(JSON.stringify(e.detail)) : {};
    const allowedBlocksDefined = detail.allowedBlocksDefined === true;
    const allowedBlocksValue = Object.prototype.hasOwnProperty.call(
      detail,
      "allowedBlocks",
    )
      ? detail.allowedBlocks
      : [];
    const platform = {};
    if (allowedBlocksDefined) {
      if (allowedBlocksValue === null) {
        platform.allowedBlocks = null;
      } else if (Array.isArray(allowedBlocksValue)) {
        platform.allowedBlocks =
          allowedBlocksValue.length === 0 ? null : allowedBlocksValue;
      } else {
        platform.allowedBlocks = null;
      }
    } else {
      platform.allowedBlocks = [];
    }
    this.setProcessingVisual();
    this._requestAdminSave({
      requestId: "allowedblocksajax",
      operationName: "@site/updateSiteAllowedBlocks",
      payload: {
        site: {
          name: siteName,
        },
        platform: platform,
      },
      unavailableMessage: this.t.blocksSaveEndpointUnavailable,
      onSuccess: (response) => {
        this._handleAllowedBlocksResponse({
          detail: {
            response,
          },
        });
      },
    });
  }
  /**
   * Notice body of content has changed and import into HAX
   */
  _bodyChanged(e) {
    const body = this.pageHaxBody();
    if (body) {
      this._readPageIntoBody(body, e.detail, !this.editMode);
    }
  }
  /**
   * The page's own HAX body, which page content goes into. It is not
   * always HAX's active body: while a region is open in place
   * (haxtheweb/issues#3408) HAX works in one of the region's bodies, and
   * page content that loads then (going to another page) must not land
   * there.
   */
  pageHaxBody() {
    const hax = this.querySelector("h-a-x");
    const body =
      hax && hax.shadowRoot ? hax.shadowRoot.querySelector("hax-body") : null;
    if (body) {
      return body;
    }
    return store.regionEditing ? null : HAXStore.activeHaxBody;
  }
  async contentDashboardOperation(e) {
    if (!e.detail || !e.detail.operation) {
      return;
    }
    const operation = e.detail.operation;
    const ids = Array.isArray(e.detail.itemIds) ? e.detail.itemIds : [];
    if (operation === "publish" || operation === "unpublish") {
      const published = operation === "publish";
      ids.forEach((id) => {
        this.saveNodeDetails({
          detail: {
            id,
            operation: "setPublished",
            published,
          },
        });
      });
      return;
    }
    if (operation === "delete") {
      ids.forEach((id) => {
        const item = store.findItem(id);
        if (item) {
          this.deleteNode({
            detail: {
              item,
            },
          });
        }
      });
      return;
    }
    if (operation === "search" || operation === "replace") {
      const searchValue =
        e.detail &&
        typeof e.detail.search === "string" &&
        e.detail.search.trim() !== ""
          ? String(e.detail.search).trim()
          : "";
      if (!searchValue) {
        return;
      }
      this.__lastContentDashboardOperation = operation;
      this.__lastContentSearchQuery = searchValue;
      const body = {
        operation: operation,
        search: searchValue,
      };
      const siteName = this._siteName();
      if (siteName !== "") {
        body.site = {
          name: siteName,
        };
      }
      if (operation === "replace") {
        body.searchMode = "fulltext";
        body.searchSelector = false;
        body.searchField = "content";
        body.replace =
          e.detail && typeof e.detail.replace === "string"
            ? e.detail.replace
            : "";
        if (e.detail && e.detail.replaceConfirm === true) {
          body.replaceConfirm = true;
        }
        if (e.detail && e.detail.replaceDestroyConfirm === true) {
          body.replaceDestroyConfirm = true;
        }
        if (e.detail && e.detail.searchCaseSensitive === true) {
          body.searchCaseSensitive = true;
        }
        // only a chosen subset of the matched pages; absent means every
        // matching page, so the default request body is unchanged
        if (e.detail && Array.isArray(e.detail.nodeIds)) {
          body.nodeIds = e.detail.nodeIds.filter(
            (id) => typeof id === "string" && id !== "",
          );
          // the server reads an empty list as "every page"; a subset that
          // names no page must never widen into a site-wide replace
          if (body.nodeIds.length === 0) {
            return;
          }
        }
      } else {
        if (
          e.detail &&
          typeof e.detail.searchField === "string" &&
          e.detail.searchField.trim() !== ""
        ) {
          body.searchField = e.detail.searchField.trim();
        }
        const requestedSearchMode =
          e.detail &&
          typeof e.detail.searchMode === "string" &&
          e.detail.searchMode.trim() !== ""
            ? e.detail.searchMode.trim().toLowerCase()
            : "";
        const selectorMode =
          (e.detail &&
            (e.detail.searchSelector === true ||
              e.detail.searchSelector === "true" ||
              e.detail.searchSelector === 1 ||
              e.detail.searchSelector === "1")) ||
          requestedSearchMode === "selector";
        body.searchSelector = selectorMode;
        if (selectorMode) {
          body.searchMode = "selector";
          body.searchField = "content";
        } else if (requestedSearchMode) {
          body.searchMode = requestedSearchMode;
        }
        if (e.detail && e.detail.searchCaseSensitive === true) {
          body.searchCaseSensitive = true;
        }
        if (
          e.detail &&
          typeof e.detail.searchLimit !== "undefined" &&
          e.detail.searchLimit !== null &&
          e.detail.searchLimit !== ""
        ) {
          const searchLimit = parseInt(e.detail.searchLimit, 10);
          if (!isNaN(searchLimit)) {
            body.searchLimit = searchLimit;
          }
        }
      }
      let response = null;
      if (operation === "replace") {
        response = await this._requestJson({
          requestId: "contentsearchajax",
          operationName: "@site/replaceContent",
          payload: body,
          unavailableMessage: this.t.contentReplaceEndpointUnavailable,
          onSuccess: (responseData) => {
            this._handleContentSearchResponse({
              detail: {
                response: responseData,
              },
            });
          },
        });
      } else {
        const searchPayload = {
          q: searchValue,
        };
        if (
          e.detail &&
          typeof e.detail.searchField === "string" &&
          e.detail.searchField.trim() !== ""
        ) {
          const searchField = e.detail.searchField.trim();
          if (searchField !== "all") {
            searchPayload.fields = searchField;
          }
        }
        if (body.searchMode === "selector") {
          searchPayload.fields = "content";
        }
        if (
          typeof body.searchLimit === "number" &&
          !Number.isNaN(body.searchLimit) &&
          body.searchLimit > 0
        ) {
          searchPayload["page.limit"] = body.searchLimit;
        }
        response = await this._requestJson({
          requestId: "contentsearchajax",
          operationName: "@site/searchContent",
          payload: searchPayload,
          unavailableMessage: this.t.contentSearchEndpointUnavailable,
          onSuccess: (responseData) => {
            this._handleContentSearchResponse({
              detail: {
                response: responseData,
              },
            });
          },
        });
      }
      if (response) {
        return;
      }
      globalThis.dispatchEvent(
        new CustomEvent(
          operation === "replace"
            ? "haxcms-content-dashboard-replace"
            : "haxcms-content-dashboard-search",
          {
            bubbles: true,
            composed: true,
            cancelable: true,
            detail: e.detail,
          },
        ),
      );
    }
  }
  filesDashboardOperation(e) {
    if (!e.detail || !e.detail.operation) {
      return;
    }
    if (e.detail.operation === "upload") {
      store.toast(this.t.useUploadWorkflow, 3000, {
        hat: "construction",
      });
      return;
    }
    globalThis.dispatchEvent(
      new CustomEvent("haxcms-files-dashboard-operation-request", {
        bubbles: true,
        composed: true,
        cancelable: true,
        detail: e.detail,
      }),
    );
  }
}

globalThis.customElements.define(HAXCMSSiteEditor.tag, HAXCMSSiteEditor);
export { HAXCMSSiteEditor };
