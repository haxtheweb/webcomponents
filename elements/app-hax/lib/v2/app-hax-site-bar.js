/**
 * Copyright 2025 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
// dependencies / things imported
import { html, css } from "lit";
import "@haxtheweb/simple-icon/lib/simple-icons.js";
import "@haxtheweb/simple-icon/lib/simple-icon-button-lite.js";
import { SimpleColors } from "@haxtheweb/simple-colors/simple-colors.js";
import { I18NMixin } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";
import { HaxUiAdminTokens } from "@haxtheweb/d-d-d/lib/HaxUiAdminTokens.js";
import { SITE_ADMIN_TITLEBAR_STYLES } from "@haxtheweb/haxcms-elements/lib/core/admin/site-admin-sections.js";
import { HaxUiAdminIcons } from "@haxtheweb/d-d-d/lib/HaxUiAdminIcons.js";
import {
  DDDIndicatorStyles,
  renderDDDIndicator,
} from "@haxtheweb/d-d-d/lib/DDDIndicator.js";
import "@haxtheweb/simple-toolbar/lib/simple-toolbar-button.js";
import "@haxtheweb/simple-fields/lib/simple-context-menu.js";
import { toJS } from "mobx";
import { store } from "./AppHaxStore.js";
import { findSite } from "./app-hax-find-site.js";
import "./app-hax-user-access-modal.js";
import "./app-hax-confirmation-modal.js";
import "./app-hax-site-address-modal.js";
import { haxcmsApiMessage } from "@haxtheweb/haxcms-elements/lib/core/utils/HAXCMSApiMessages.js";
import { confirmSiteDownload } from "./app-hax-site-download.js";

let appHaxSiteBarInstanceCount = 0;
// EXPORT (so make available to other documents that reference this file) a class, that extends LitElement
// which has the magic life-cycles and developer experience below added
export class AppHaxSiteBars extends I18NMixin(SimpleColors) {
  // a convention I enjoy so you can change the tag name in 1 place
  static get tag() {
    return "app-hax-site-bar";
  }

  // HTMLElement life-cycle, built in; use this for setting defaults
  constructor() {
    super();
    this.t = this.t || {};
    this.t = {
      ...this.t,
      copy: "Copy",
      download: "Download",
      archive: "Archive",
      copyOperation: "copy",
      downloadOperation: "download",
      archiveOperation: "archive",
      createTemplate: "Create Kit",
      userAccess: "User Access",
      options: "Options",
      openOptions: "Open options",
      optionsFor: "Options for {title}",
      lastUpdated: "Last updated",
      site: "site",
      openSite: "Open {title}",
      siteThemeScreenshot: "Screenshot of {title} theme",
      confirm: "Confirm",
      cancel: "Cancel",
      siteOperationConfirmTitle: "{operationName} {siteName}?",
      siteOperationConfirmMessage:
        "Are you sure you want to {operation} {siteName}?",
      siteOperationSuccessful: "{siteName} {operation} successful",
      siteOperationFailed: "{siteName} {operation} failed",
      copySiteTitle: "Copy {title}?",
      copySiteMessage:
        'Makes a new site with the same pages, files and settings, called "{title} (copy)". The original is not changed.',
      copySiteConfirm: "Copy site",
      archiveSiteTitle: "Archive {title}?",
      archiveSiteMessage:
        "{title} leaves your active sites. You can restore it or download it from Archived at any time.",
      archiveSiteConfirm: "Archive site",
      changeAddress: "Change address",
      siteAddressChanged: "Address changed: {title}",
      siteCopied: "Site copied: {title}",
      siteArchived: "Site archived: {title}",
      downloadPreparing: "Getting {siteName} ready to download",
      createTemplateFrom: "Create a Kit from {siteName}?",
      createTemplateMessage:
        "Choose how to turn this site into a reusable Kit: download the Kit file or save it to your Kits.",
      saveToTemplates: "Save to Kits",
      downloadSkeleton: "Download Kit",
      downloadSkeletonNotConfigured: "Download Kit endpoint is not configured.",
      skeletonDownloaded: "Kit downloaded: {siteName}",
      unableToDownloadSkeleton: "Unable to download the site as a Kit.",
      saveTemplateNotConfigured: "Save Kit endpoint is not configured.",
      savedToTemplates: "Kit saved: {siteName}",
      unableToSaveTemplate: "Unable to save site as a Kit.",
      siteStatus: "Site status",
      pageCheckFix: "{count} to fix",
      pageCheckReview: "{count} to review",
      pageCheckClear: "Page check clear",
      unpublishedChanges: "{count} unpublished",
      published: "Published",
      pageCheckNotRun: "Page check not run",
      remixedFrom: "Remixed from {title}",
      remixedFromDetail: "Remixed from {title} by {author}, {license}",
      runPageCheck: "Run page check",
      archived: "Archived",
      restore: "Restore",
      siteRestored: "Site restored: {siteName}",
      siteRestoreFailed: "Unable to restore {siteName}",
      restoreSiteTitle: "Restore {title}?",
      restoreSiteMessage: "{title} goes back to your active sites.",
      restoreSiteConfirm: "Restore site",
      siteDownloadFailed: "Unable to download {siteName}",
    };
    this.registerLocalization({
      context: this,
      localesPath:
        new URL("../../locales/app-hax-site-bar.en.json", import.meta.url)
          .href + "/../",
    });
    this.showOptions = false;
    this.inprogress = false;
    this.textInfo = {};
    this.siteId = "";
    this.returnFocusTo = null;
    this.description = "";
    this.lastUpdatedTime = 0;
    this.status = null;
    this.archived = false;
    this.archivedName = "";
    this._imageFailed = false;
    this.moreOptionsId = `moreOptions-${appHaxSiteBarInstanceCount}`;
    appHaxSiteBarInstanceCount += 1;
  }

  // properties that you wish to use as data in HTML, CSS, and the updated life-cycle
  static get properties() {
    return {
      ...super.properties,
      showOptions: { type: Boolean },
      inprogress: { type: Boolean, reflect: true },
      textInfo: { type: Object },
      siteId: { type: String, reflect: true, attribute: "site-id" },
      /** where focus returns after a dialog opened from off the page */
      returnFocusTo: { type: Object, attribute: false },
      title: { type: String },
      slug: { type: String },
      description: { type: String },
      siteUrl: { type: String, attribute: "site-url" },
      image: { type: String },
      lastUpdatedTime: { type: Number, attribute: "last-updated-time" },
      moreOptionsId: { type: String },
      /**
       * what needs attention on this site, from listSites
       * metadata.site.status (haxtheweb/issues#3455):
       * { pageCheck: { state, fix, check }, publish: { changes },
       *   remixedFrom: { title, source, author, license } }
       */
      status: { type: Object, attribute: false },
      /** an archived site: shown to restore, not to open */
      archived: { type: Boolean, reflect: true },
      /** the archived site's folder name, for restore */
      archivedName: { type: String, attribute: "archived-name" },
      /** the screenshot did not load, so the placeholder shows */
      _imageFailed: { type: Boolean, state: true },
    };
  }

  toggleOptionsMenu() {
    if (!this.shadowRoot) {
      return;
    }
    const menu = this.shadowRoot.querySelector("simple-context-menu");
    const button = this.shadowRoot.querySelector(`#${this.moreOptionsId}`);
    if (menu && button) {
      menu.toggle(button);
    }
  }

  /** put focus on this card's options button */
  focusOptions() {
    const button =
      this.shadowRoot &&
      this.shadowRoot.querySelector(`#${this.moreOptionsId}`);
    if (button) button.focus();
  }

  // the site options also run from Merlin on a site bar that is never
  // put on the page (no shadow root, no menu to close)
  closeOptionsMenu() {
    if (!this.shadowRoot) {
      return;
    }
    const menu = this.shadowRoot.querySelector("simple-context-menu");
    if (menu) {
      menu.close();
    }
  }

  handleKeydown(e, callback) {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      callback.call(this);
    }
  }

  // Extract site machine name from full path
  getSiteMachineName() {
    if (!this.slug) return "";
    // Extract just the last part of the path (machine name)
    const parts = this.slug.split("/").filter((part) => part.length > 0);
    return parts.length > 0 ? parts[parts.length - 1] : this.slug;
  }
  copySite() {
    this.closeOptionsMenu();
    this.siteOperation("copySite", this.t.copy, "icons:content-copy");
  }

  /**
   * Download starts right away, as an archived site's does: it changes
   * nothing, so there is nothing to confirm (haxtheweb/issues#3559 S23)
   */
  async downloadSite() {
    this.closeOptionsMenu();
    const site = this.getSiteRecord();
    if (!site) {
      console.error("Site not found for ID:", this.siteId);
      return;
    }
    await confirmSiteDownload(
      site,
      this.t,
      this._operationVerb("downloadSite"),
    );
  }

  archiveSite() {
    this.closeOptionsMenu();
    this.siteOperation("archiveSite", this.t.archive, "icons:archive");
  }

  /** whether this server lets sites change their address */
  _supportsRename() {
    return !!(
      store.AppHaxAPI &&
      typeof store.AppHaxAPI.supportsCall === "function" &&
      store.AppHaxAPI.supportsCall("renameSite")
    );
  }

  /** change where this site is served from (haxtheweb/issues#3548) */
  changeAddress() {
    this.closeOptionsMenu();
    const site = this.getSiteRecord();
    const name =
      (site && site.metadata && site.metadata.site
        ? site.metadata.site.name
        : "") || this.getSiteMachineName();
    if (!name || !this._supportsRename()) {
      return;
    }
    const title = this._cardTitle() || name;
    const modal = document.createElement("app-hax-site-address-modal");
    modal.siteTitle = title;
    modal.siteName = name;
    modal.siteUrl = this.slug || this.siteUrl || `/${name}/`;
    let renamed = false;
    modal.addEventListener("app-hax-site-renamed", (e) => {
      renamed = true;
      store.toast(
        this.t.siteAddressChanged.replace("{title}", () => title),
        3000,
        { hat: "random" },
      );
      store.refreshSiteListing();
      // focus goes to the site's card once it is listed again
      globalThis.dispatchEvent(
        new CustomEvent("app-hax-focus-site", {
          detail: { name: e.detail.name },
        }),
      );
    });
    modal.addEventListener(
      "close",
      () => {
        modal.remove();
        if (!renamed) {
          if (this.isConnected) {
            this.focusOptions();
          } else if (this.returnFocusTo) {
            this.returnFocusTo.focus();
          }
        }
      },
      { once: true },
    );
    document.body.appendChild(modal);
    modal.openModal();
    return modal;
  }
  // translated verb for an operation such as copySite / archiveSite
  /**
   * A site as people know it: its title, with the folder name added when
   * another of their sites has the same title.
   */
  _siteDisplayName(site) {
    if (!site) {
      return "";
    }
    const name =
      site.metadata && site.metadata.site ? site.metadata.site.name : "";
    const title = site.title || name;
    const items =
      store && store.manifest && Array.isArray(store.manifest.items)
        ? store.manifest.items
        : [];
    const shared = items.some(
      (other) => other && other.id !== site.id && other.title === title,
    );
    return shared && name && name !== title ? `${title} (${name})` : title;
  }
  /** the title this card shows (its heading), for names of its controls */
  _cardTitle() {
    if (this.title) {
      return this.title;
    }
    const site = this.getSiteRecord ? this.getSiteRecord() : null;
    if (site) {
      return this._siteDisplayName(site);
    }
    const heading = this.querySelector('[slot="heading"]');
    return heading ? heading.textContent.trim() : "";
  }
  _operationVerb(op) {
    const verb = op.replace("Site", "");
    return this.t[`${verb}Operation`] || verb;
  }

  createTemplate() {
    this.closeOptionsMenu();
    const site = this.getSiteRecord();
    if (!site) {
      return;
    }
    this.openCreateTemplateDialog(site);
  }

  /** the site's folder name, as its address ends */
  _folder() {
    return this.getSiteMachineName ? this.getSiteMachineName() : "";
  }

  getSiteRecord() {
    if (!store || !store.manifest || !Array.isArray(store.manifest.items)) {
      return null;
    }
    return toJS(findSite(store.manifest.items, this.siteId, this._folder()));
  }

  openCreateTemplateDialog(site) {
    if (!site || !site.metadata || !site.metadata.site) {
      return;
    }
    const siteName = site.metadata.site.name || this.title || this.t.site;
    const modal = document.createElement("app-hax-confirmation-modal");
    modal.title = this.t.createTemplateFrom.replace(
      "{siteName}",
      () => siteName,
    );
    modal.message = this.t.createTemplateMessage;
    modal.confirmText = this.t.saveToTemplates;
    // Cancel closes; downloading is its own choice with a download icon
    modal.altText = this.t.downloadSkeleton;
    modal.altIcon = HaxUiAdminIcons.download;
    modal.altAction = this.downloadSiteSkeleton.bind(this, site);
    modal.modal = true;
    modal.cancelIsNeutral = true;
    modal.cancelActionOnPassiveClose = false;
    modal.confirmAction = this.saveSiteAsTemplate.bind(this, site);
    document.body.appendChild(modal);
    modal.openModal();
    modal.addEventListener(
      "close",
      () => {
        if (document.body.contains(modal)) {
          document.body.removeChild(modal);
        }
      },
      { once: true },
    );
  }

  triggerJsonDownload(data, filename) {
    const fileName =
      filename && typeof filename === "string" && filename.trim() !== ""
        ? filename.trim()
        : "site-template.json";
    const fileData = JSON.stringify(data, null, 2);
    const blob = new Blob([fileData], { type: "application/json" });
    const objectUrl = globalThis.URL.createObjectURL(blob);
    const a = globalThis.document.createElement("a");
    a.href = objectUrl;
    a.setAttribute("download", fileName);
    a.style.display = "none";
    globalThis.document.body.appendChild(a);
    a.click();
    globalThis.document.body.removeChild(a);
    globalThis.URL.revokeObjectURL(objectUrl);
  }

  refreshTemplateResults() {
    let filter = globalThis.document.querySelector("app-hax-use-case-filter");
    if (!filter && store && store.appEl && store.appEl.shadowRoot) {
      filter = store.appEl.shadowRoot.querySelector("app-hax-use-case-filter");
    }
    if (filter && typeof filter.updateSkeletonResults === "function") {
      filter.updateSkeletonResults();
    }
  }

  async downloadSiteSkeleton(site) {
    const api = store && store.AppHaxAPI ? store.AppHaxAPI : null;
    const supportsDownloadSkeleton =
      api && typeof api.supportsCall === "function"
        ? api.supportsCall("downloadSiteSkeleton")
        : false;
    if (
      !store ||
      !api ||
      typeof api.makeCall !== "function" ||
      !supportsDownloadSkeleton
    ) {
      store.toast(this.t.downloadSkeletonNotConfigured, 3000, {
        hat: "random",
      });
      return;
    }
    const siteName =
      site &&
      site.metadata &&
      site.metadata.site &&
      typeof site.metadata.site.name === "string"
        ? site.metadata.site.name
        : "";
    if (!siteName) {
      return;
    }
    try {
      const response = await api.makeCall(
        "downloadSiteSkeleton",
        {
          site: {
            name: siteName,
            id: site.id,
          },
        },
        true,
      );
      const payload = response && response.data ? response.data : null;
      const skeletonData =
        payload && payload.skeleton ? payload.skeleton : payload;
      if (!skeletonData || typeof skeletonData !== "object") {
        throw new Error("Skeleton payload missing from response");
      }
      const fileName =
        payload && payload.filename && typeof payload.filename === "string"
          ? payload.filename
          : `${this.getSiteMachineName() || "site-template"}.json`;
      this.triggerJsonDownload(skeletonData, fileName);
      store.toast(
        this.t.skeletonDownloaded.replace("{siteName}", () => siteName),
        3000,
        {
          hat: "random",
        },
      );
    } catch (error) {
      if (store.appEl && store.appEl.playSound) {
        store.appEl.playSound("error");
      }
      console.error("downloadSiteSkeleton failed:", error);
      store.toast(this.t.unableToDownloadSkeleton, 4000, {
        hat: "random",
      });
    }
  }

  async saveSiteAsTemplate(site) {
    const api = store && store.AppHaxAPI ? store.AppHaxAPI : null;
    const supportsSaveTemplate =
      api && typeof api.supportsCall === "function"
        ? api.supportsCall("saveSiteAsTemplate")
        : false;
    if (
      !store ||
      !api ||
      typeof api.makeCall !== "function" ||
      !supportsSaveTemplate
    ) {
      store.toast(this.t.saveTemplateNotConfigured, 3000, {
        hat: "random",
      });
      return;
    }
    const siteName =
      site &&
      site.metadata &&
      site.metadata.site &&
      typeof site.metadata.site.name === "string"
        ? site.metadata.site.name
        : "";
    if (!siteName) {
      return;
    }
    try {
      const response = await api.makeCall(
        "saveSiteAsTemplate",
        {
          site: {
            name: siteName,
            id: site.id,
          },
        },
        true,
      );
      if (!response || response.status !== 200) {
        throw new Error("saveSiteAsTemplate did not return status 200");
      }
      this.refreshTemplateResults();
      store.toast(
        this.t.savedToTemplates.replace("{siteName}", () => siteName),
        3000,
        {
          hat: "random",
        },
      );
    } catch (error) {
      if (store.appEl && store.appEl.playSound) {
        store.appEl.playSound("error");
      }
      console.error("saveSiteAsTemplate failed:", error);
      store.toast(this.t.unableToSaveTemplate, 4000, {
        hat: "random",
      });
    }
  }

  openUserAccess() {
    // Close the options menu first
    this.closeOptionsMenu();

    // Set the active site ID so the modal can access store.activeSite
    store.activeSiteId = this.siteId;
    store.activeSiteName = this._folder();

    // Import simple-modal and then show the user access modal
    import("@haxtheweb/simple-modal/simple-modal.js").then(() => {
      // Create and show the user access modal
      const modal = document.createElement("app-hax-user-access-modal");

      // Set the site title for context
      if (this.title) {
        modal.siteTitle = this.title;
      }

      // Show the modal using the simple-modal system
      const evt = new CustomEvent("simple-modal-show", {
        bubbles: true,
        composed: true,
        cancelable: true,
        detail: {
          title: this.t.userAccess,
          // with an icon the title uses the titlebar size (16px), not the
          // page's h3 size
          titleIcon: HaxUiAdminIcons.community,
          elements: { content: modal },
          // run from Merlin the bar is not on the page: focus goes back to
          // whatever the caller says (Merlin's field)
          invokedBy: this.isConnected ? this : this.returnFocusTo || null,
          // the site admin titlebar (as the sign in dialog uses), sized
          // for one short form
          styles: {
            ...SITE_ADMIN_TITLEBAR_STYLES,
            "--simple-modal-title-align": "start",
            "--simple-modal-content-container-background":
              "var(--hax-ui-surface, light-dark(var(--ddd-theme-default-white), var(--ddd-theme-default-coalyGray)))",
            "--simple-modal-buttons-background":
              "var(--hax-ui-surface, light-dark(var(--ddd-theme-default-white), var(--ddd-theme-default-coalyGray)))",
            "--simple-modal-content-padding": "0",
            "--simple-modal-container-padding": "0",
            "--simple-modal-width": "90vw",
            "--simple-modal-max-width": "520px",
            "--simple-modal-min-width": "300px",
            "--simple-modal-z-index": "1000",
            "--simple-modal-backdrop-background": "rgba(0, 3, 33, 0.6)",
            "--simple-modal-height": "auto",
            "--simple-modal-min-height": "0",
            "--simple-modal-max-height": "80vh",
            "--simple-modal-border-radius": "var(--ddd-radius-sm, 8px)",
          },
        },
      });

      // a site bar run from Merlin is not on the page, so its event
      // would never reach the modal; send it from the window instead
      (this.isConnected ? this : globalThis).dispatchEvent(evt);
    });
  }

  // Site operation handler using new confirmation modal
  siteOperation(op, opName, _icon) {
    if (store.appEl && store.appEl.playSound) {
      store.appEl.playSound("click");
    }

    store.activeSiteOp = op;
    store.activeSiteId = this.siteId;
    store.activeSiteName = this._folder();

    // Find the site data from the store
    const site = this.getSiteRecord();

    if (!site) {
      console.error("Site not found for ID:", this.siteId);
      return;
    }

    // Create and configure the confirmation modal
    const modal = document.createElement("app-hax-confirmation-modal");
    // people know a site by its title; the folder name is only shown when
    // two sites share a title (as on its card)
    const title = this._siteDisplayName(site);
    if (op === "copySite" || op === "archiveSite") {
      const key = op === "copySite" ? "copySite" : "archiveSite";
      modal.title = this.t[`${key}Title`].replace("{title}", () => title);
      modal.message = this.t[`${key}Message`].replace("{title}", () => title);
      modal.confirmText = this.t[`${key}Confirm`];
    } else {
      modal.title = this.t.siteOperationConfirmTitle
        .replace("{operationName}", () => opName)
        .replace("{siteName}", () => title);
      modal.message = this.t.siteOperationConfirmMessage
        .replace("{operation}", () => this._operationVerb(op))
        .replace("{siteName}", () => title);
      modal.confirmText = this.t.confirm;
    }
    modal.cancelText = this.t.cancel;

    // archiving can be undone (Restore, or download from Archived), so it
    // is not styled as a destructive action (haxtheweb/issues#3542 C9)
    modal.dangerous = false;

    modal.confirmAction = this.confirmOperation.bind(this);
    modal.cancelAction = this.cancelOperation.bind(this);

    // Add modal to document and show it
    document.body.appendChild(modal);
    modal.openModal();

    // Clean up modal when it closes
    modal.addEventListener(
      "close",
      () => {
        document.body.removeChild(modal);
      },
      { once: true },
    );
  }

  cancelOperation() {
    store.activeSiteOp = "";
    store.activeSiteId = null;
    store.activeSiteName = "";
    globalThis.dispatchEvent(
      new CustomEvent("simple-modal-hide", {
        bubbles: true,
        composed: true,
      }),
    );
    // Error sound for cancel is now handled centrally in
    // app-hax-confirmation-modal to avoid duplicate sounds.
  }

  async confirmOperation() {
    const op = toJS(store.activeSiteOp);
    const site = toJS(store.activeSite);

    if (!site) {
      console.error("No active site found for operation:", op);
      return;
    }

    // site download follows a job and starts the download when it is done
    if (op === "downloadSite") {
      await confirmSiteDownload(site, this.t, this._operationVerb(op));
      return;
    }

    // Make the API call to perform the operation
    await store.AppHaxAPI.makeCall(
      op,
      {
        site: {
          name: site.metadata.site.name,
          id: site.id,
        },
      },
      true,
      () => {
        // copy and archive change the site listing
        store.refreshSiteListing();
      },
    );

    globalThis.dispatchEvent(
      new CustomEvent("simple-modal-hide", {
        bubbles: true,
        composed: true,
      }),
    );

    // Success sound for confirm is now handled centrally in
    // app-hax-confirmation-modal to avoid duplicate sounds.

    // Report the operation outcome accurately. A non-2xx status means the
    // operation failed — surface the backend message instead of a false
    // "successful" toast.
    const opResponse =
      store.AppHaxAPI && store.AppHaxAPI.lastResponse
        ? store.AppHaxAPI.lastResponse[op]
        : null;
    if (
      opResponse &&
      typeof opResponse === "object" &&
      typeof opResponse.status === "number" &&
      opResponse.status >= 400
    ) {
      const errMsg = haxcmsApiMessage(
        opResponse,
        this.t.siteOperationFailed
          .replace("{siteName}", () => site.metadata.site.name)
          .replace("{operation}", () => this._operationVerb(op)),
      );
      store.toast(errMsg, 3000, { hat: "random" });
    } else {
      const title = this._siteDisplayName(site);
      const done =
        op === "copySite"
          ? this.t.siteCopied.replace("{title}", () => title)
          : op === "archiveSite"
            ? this.t.siteArchived.replace("{title}", () => title)
            : this.t.siteOperationSuccessful
                .replace("{siteName}", () => title)
                .replace("{operation}", () => this._operationVerb(op));
      store.toast(done, 3000, {
        hat: "random",
      });
      // focus goes to the new copy's card once it is listed
      // (haxtheweb/issues#3542 C14)
      const cloneName =
        op === "copySite" && opResponse && opResponse.data
          ? opResponse.data.name
          : "";
      if (cloneName) {
        globalThis.dispatchEvent(
          new CustomEvent("app-hax-focus-site", {
            detail: { name: cloneName },
          }),
        );
      }
    }
  }

  // CSS - specific to Lit
  static get styles() {
    return [
      super.styles,
      ...HaxUiAdminTokens,
      ...DDDIndicatorStyles,
      css`
        /* site status: an icon with the DDD indicator in its corner and the
           state in words (haxtheweb/issues#3437), small enough that the
           badge sits on the icon's corner instead of covering it */
        .status {
          display: flex;
          flex-direction: column;
          gap: var(--hax-ui-gap);
          margin: var(--hax-ui-gap) 0 0;
          padding: 0;
          list-style: none;
          font-size: var(--app-hax-site-date-font-size);
          color: var(--hax-ui-text);
          --ddd-indicator-ring: var(--hax-ui-surface);
          --ddd-indicator-size: 12px;
          --ddd-indicator-dot-size: 10px;
        }
        .status li {
          display: flex;
          align-items: center;
          gap: var(--hax-ui-gap);
          line-height: var(--ddd-lh-120, 1.2);
        }
        .status .ddd-indicator-anchor {
          align-items: center;
          justify-content: center;
          flex: none;
          width: 24px;
          height: 24px;
        }
        .status li.not-run {
          color: var(--hax-ui-text-muted);
        }
        /* a long title stays on one line; the full credit is its tooltip */
        .status li.remix .words {
          min-width: 0;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
        .status simple-icon {
          --simple-icon-color: var(--hax-ui-text-muted);
          --simple-icon-width: 18px;
          --simple-icon-height: 18px;
        }
        /* a dashboard record card in the HAX UI admin layer: token surface,
           1px line, 8px corners, 14px title over a 12px muted date */
        :host {
          text-align: left;
          --app-hax-site-card-width: 180px;
          --app-hax-site-card-min-height: 0;
          --app-hax-site-image-height: auto;
          --app-hax-site-title-font-size: var(--hax-ui-admin-font-size);
          --app-hax-site-date-font-size: var(--hax-ui-admin-font-size-xs);
          --app-hax-site-card-content-padding: var(--hax-ui-gap-md)
            var(--hax-ui-gap) var(--hax-ui-gap-md) 10px;
          width: var(--app-hax-site-card-width);
          max-width: var(--app-hax-site-card-width);
          font-family: var(--hax-ui-admin-font-family);
          color: var(--hax-ui-text);
          background-color: var(--hax-ui-surface);
          border: 1px solid var(--hax-ui-line);
          border-radius: var(--hax-ui-radius-lg);
          min-height: var(--app-hax-site-card-min-height);
          /* a column, so the card can fill the height its list gives it */
          display: flex;
          flex-direction: column;
          box-sizing: border-box;
          transition:
            border-color var(--hax-ui-duration) var(--hax-ui-easing),
            box-shadow var(--hax-ui-duration) var(--hax-ui-easing);
          overflow: visible;
        }

        :host(:hover) {
          border-color: var(--hax-ui-line-strong);
          box-shadow: var(--hax-ui-shadow-popover);
        }

        :host(:focus-within) {
          border-color: var(--hax-ui-accent-strong);
          outline: var(--hax-ui-focus-width) solid var(--hax-ui-focus);
          outline-offset: 2px;
          z-index: 2;
        }

        #mainCard {
          display: flex;
          flex-direction: column;
          flex: 1 1 auto;
        }

        /* the status lines sit at the bottom: cards in a row line up even
           when one title wraps to two lines or one card has fewer lines */
        .cardContent {
          padding: var(--app-hax-site-card-content-padding);
          flex: 1 1 auto;
          display: flex;
          flex-direction: column;
        }

        .cardContent .status {
          margin-top: auto;
          padding-top: var(--hax-ui-gap);
        }

        .cardImage {
          width: 100%;
          overflow: hidden;
          border-top-left-radius: calc(var(--hax-ui-radius-lg) - 1px);
          border-top-right-radius: calc(var(--hax-ui-radius-lg) - 1px);
          border-bottom: 1px solid var(--hax-ui-line);
          background-color: var(--hax-ui-sunken);
        }

        .titleBar {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          gap: var(--hax-ui-gap);
          position: relative;
          overflow: visible;
        }

        .titleText {
          flex: 1;
          min-width: 0;
          display: flex;
          flex-direction: column;
          gap: 2px;
        }

        .more-options {
          display: flex;
          align-items: center;
          flex: none;
          color: var(--hax-ui-text-muted);
        }

        .more-options simple-icon-button-lite {
          --simple-icon-color: var(--hax-ui-text-muted);
          --simple-icon-width: var(--hax-ui-icon);
          --simple-icon-height: var(--hax-ui-icon);
          --simple-icon-button-border-radius: var(--hax-ui-radius);
        }

        .more-options simple-icon-button-lite::part(button) {
          width: var(--hax-ui-row-height);
          height: var(--hax-ui-row-height);
          border-radius: var(--hax-ui-radius);
        }

        .more-options simple-icon-button-lite:hover,
        .more-options simple-icon-button-lite:focus-within {
          color: var(--hax-ui-text);
          --simple-icon-color: var(--hax-ui-text);
        }

        .more-options simple-icon-button-lite::part(button):hover {
          background-color: var(--hax-ui-hover);
        }

        /* two lines before it is cut short: "Title (folder-name)" on sites
           that share a title stays readable without a mouse */
        ::slotted([slot="heading"]) {
          display: -webkit-box;
          -webkit-box-orient: vertical;
          -webkit-line-clamp: 2;
          line-clamp: 2;
          font-size: var(--app-hax-site-title-font-size);
          font-weight: var(--ddd-font-weight-bold, 700);
          color: var(--hax-ui-text);
          overflow: hidden;
          overflow-wrap: anywhere;
          line-height: var(--ddd-lh-120, 1.2);
          margin: 0;
        }

        ::slotted(a[slot="heading"]) {
          text-decoration: none;
        }

        ::slotted(a[slot="heading"]:hover) {
          text-decoration: underline;
        }

        .date {
          display: flex;
          gap: var(--hax-ui-gap);
          font-size: var(--app-hax-site-date-font-size);
          color: var(--hax-ui-text-muted);
          align-items: center;
          line-height: var(--ddd-lh-100, 1);
        }

        .date simple-icon {
          --simple-icon-color: var(--hax-ui-text-muted);
          --simple-icon-width: 12px;
          --simple-icon-height: 12px;
        }

        img {
          width: 100%;
          height: 100%;
          object-fit: cover;
          object-position: top left;
          display: block;
        }

        .imageLink {
          display: block;
          overflow: hidden;
          aspect-ratio: 4 / 3;
          height: var(--app-hax-site-image-height);
        }

        .imageLink:focus-visible {
          outline: none;
        }

        /* no screenshot: the same 4:3 area, so the card keeps its shape */
        .image-placeholder {
          display: flex;
          align-items: center;
          justify-content: center;
          width: 100%;
          height: 100%;
          color: var(--hax-ui-text-muted);
          background-color: var(--hax-ui-sunken);
        }

        .image-placeholder simple-icon {
          --simple-icon-color: var(--hax-ui-text-muted);
          --simple-icon-width: var(--ddd-icon-md, 48px);
          --simple-icon-height: var(--ddd-icon-md, 48px);
        }

        @media (max-width: 640px) {
          :host {
            --app-hax-site-card-width: clamp(120px, 30vw, 148px);
          }
        }

        @media (prefers-reduced-motion: reduce) {
          :host {
            transition: none;
          }
        }
      `,
    ];
  }

  /**
   * The card's picture: the theme screenshot, or, when there is none or it
   * fails to load, a placeholder of the same size so every card in the row
   * lines up and still reads as a site.
   */
  _renderPreview() {
    if (this.image && !this._imageFailed) {
      return html`<img
        src="${this.image}"
        alt="${this.t.siteThemeScreenshot.replace(
          "{title}",
          () => this.title || this.t.site,
        )}"
        loading="lazy"
        decoding="async"
        fetchpriority="low"
        @error="${this._imageError}"
      />`;
    }
    return html`<span class="image-placeholder" aria-hidden="true"
      ><simple-icon icon="av:web-asset"></simple-icon
    ></span>`;
  }

  _imageError() {
    this._imageFailed = true;
  }

  willUpdate(changedProperties) {
    if (super.willUpdate) {
      super.willUpdate(changedProperties);
    }
    // a new screenshot gets its own chance to load
    if (changedProperties.has("image")) {
      this._imageFailed = false;
    }
    // the card now shows another site: an options menu left open belonged
    // to the one before (haxtheweb/issues#3508)
    if (
      (changedProperties.has("siteId") &&
        changedProperties.get("siteId") !== undefined) ||
      (changedProperties.has("archivedName") &&
        changedProperties.get("archivedName") !== undefined)
    ) {
      this.closeOptionsMenu();
    }
  }

  // HTML - specific to Lit
  render() {
    return html`
      <div id="mainCard">
        <div class="cardImage">
          ${
            this.archived
              ? html`<span class="imageLink">${this._renderPreview()}</span>`
              : html`
                  <a
                    class="imageLink"
                    href="${this.siteUrl}"
                    data-hax-preload="prerender"
                    aria-label="${this.t.openSite.replace(
                      "{title}",
                      () => this._cardTitle() || this.t.site,
                    )}"
                    >${this._renderPreview()}</a
                  >
                `
          }
        </div>
        <div class="cardContent">
          <div class="titleBar">
            <div class="titleText">
              <slot name="heading"></slot>
              <div class="date">
                <simple-icon
                  icon="hax:calendar"
                  title="${this.t.lastUpdated}"
                ></simple-icon>
                <simple-datetime
                  title="${this.t.lastUpdated}"
                  format="m/j/y"
                  .timestamp="${this.lastUpdatedTime}"
                  unix
                ></simple-datetime>
              </div>
            </div>

            <div class="more-options">
              <simple-icon-button-lite
                id="${this.moreOptionsId}"
                icon="lrn:more-vert"
                @click="${this.toggleOptionsMenu}"
                label="${this.t.optionsFor.replace(
                  "{title}",
                  () => this._cardTitle() || this.t.site,
                )}"
                button-haspopup="menu"
                button-expanded="${this.showOptions ? "true" : "false"}"
                title="${this.t.options}"
              ></simple-icon-button-lite>
              <simple-context-menu
                title="${this.t.options}"
                @simple-context-menu-opened="${() => {
                  this.showOptions = true;
                }}"
                @simple-context-menu-closed="${() => {
                  this.showOptions = false;
                }}"
              >
                ${
                  this.archived
                    ? html`<simple-toolbar-button
                          icon="icons:unarchive"
                          icon-position="left"
                          align-horizontal="left"
                          show-text-label
                          label="${this.t.restore}"
                          @click=${this.restoreSite}
                        ></simple-toolbar-button>
                        <simple-toolbar-button
                          icon="file-download"
                          icon-position="left"
                          align-horizontal="left"
                          show-text-label
                          label="${this.t.download}"
                          @click=${this.downloadArchivedSite}
                        ></simple-toolbar-button>`
                    : html`
                        <simple-toolbar-button
                          icon="content-copy"
                          icon-position="left"
                          align-horizontal="left"
                          show-text-label
                          label="${this.t.copy}"
                          @click=${this.copySite}
                        ></simple-toolbar-button>
                        <simple-toolbar-button
                          icon="file-download"
                          icon-position="left"
                          align-horizontal="left"
                          show-text-label
                          label="${this.t.download}"
                          @click=${this.downloadSite}
                        ></simple-toolbar-button>
                        <simple-toolbar-button
                          icon="icons:add-circle"
                          icon-position="left"
                          align-horizontal="left"
                          show-text-label
                          label="${this.t.createTemplate}"
                          @click=${this.createTemplate}
                        ></simple-toolbar-button>
                        <simple-toolbar-button
                          icon="hax:admin-page"
                          icon-position="left"
                          align-horizontal="left"
                          show-text-label
                          label="${this.t.runPageCheck}"
                          @click=${this.runPageCheck}
                        ></simple-toolbar-button>
                        ${
                          this._supportsRename()
                            ? html`
                                <simple-toolbar-button
                                  icon="hax:admin-links"
                                  icon-position="left"
                                  align-horizontal="left"
                                  show-text-label
                                  label="${this.t.changeAddress}"
                                  @click=${this.changeAddress}
                                ></simple-toolbar-button>
                              `
                            : ""
                        }
                        <simple-toolbar-button
                          icon="archive"
                          icon-position="left"
                          align-horizontal="left"
                          show-text-label
                          label="${this.t.archive}"
                          @click=${this.archiveSite}
                        ></simple-toolbar-button>
                        ${
                          store &&
                          store.AppHaxAPI &&
                          typeof store.AppHaxAPI.supportsCall === "function" &&
                          store.AppHaxAPI.supportsCall("haxiamAddUserAccess")
                            ? html`
                                <simple-toolbar-button
                                  icon="account-circle"
                                  icon-position="left"
                                  align-horizontal="left"
                                  show-text-label
                                  label="${this.t.userAccess}"
                                  @click=${this.openUserAccess}
                                ></simple-toolbar-button>
                              `
                            : ""
                        }
                      `
                }
              </simple-context-menu>
            </div>
          </div>
          ${this.renderStatus()}
        </div>
      </div>
    `;
  }

  /**
   * archived, page check (or that it has not run) and, once a backend
   * reports it, publish state; always one line at least, so every card in
   * the carousel is the same height
   */
  renderStatus() {
    const s = this.status;
    const check = s && s.pageCheck ? s.pageCheck : null;
    const publish = s && s.publish ? s.publish : null;
    const count = (n) => String(Number(n) || 0);
    let checkWords = this.t.pageCheckNotRun;
    let checkState = "";
    if (check) {
      checkState = ["fix", "check"].includes(check.state)
        ? check.state
        : "clear";
      checkWords =
        checkState === "fix"
          ? this.t.pageCheckFix.replace("{count}", () => count(check.fix))
          : checkState === "check"
            ? this.t.pageCheckReview.replace("{count}", () =>
                count(check.check),
              )
            : this.t.pageCheckClear;
    }
    const changes = publish ? Number(publish.changes) || 0 : 0;
    // the site it was remixed from (haxtheweb/issues#2743), shown as text
    const remix =
      s && s.remixedFrom && typeof s.remixedFrom.title === "string"
        ? s.remixedFrom
        : null;
    const remixWords = remix
      ? this.t.remixedFrom.replace("{title}", () => remix.title)
      : "";
    const remixDetail = remix
      ? this.t.remixedFromDetail
          .replace("{title}", () => remix.title)
          .replace("{author}", () => String(remix.author || ""))
          .replace("{license}", () => String(remix.license || ""))
      : "";
    return html`<ul class="status" aria-label="${this.t.siteStatus}">
      ${
        this.archived
          ? html`<li>
              <span class="ddd-indicator-anchor"
                ><simple-icon
                  icon="icons:archive"
                  aria-hidden="true"
                ></simple-icon
                >${renderDDDIndicator({ state: "off" })}</span
              >${this.t.archived}
            </li>`
          : ""
      }
      <li class="${checkState ? "" : "not-run"}">
        <span class="ddd-indicator-anchor"
          ><simple-icon icon="hax:admin-page" aria-hidden="true"></simple-icon
          >${checkState ? renderDDDIndicator({ state: checkState }) : ""}</span
        >${checkWords}
      </li>
      ${
        remix
          ? html`<li class="remix" title="${remixDetail}">
              <span class="ddd-indicator-anchor"
                ><simple-icon icon="hax:remix" aria-hidden="true"></simple-icon
              ></span>
              <span class="words">${remixWords}</span>
            </li>`
          : ""
      }
      ${
        publish && !this.archived
          ? html`<li>
              <span class="ddd-indicator-anchor"
                ><simple-icon
                  icon="${changes > 0 ? "icons:cloud-upload" : "icons:cloud-done"}"
                  aria-hidden="true"
                ></simple-icon
                >${
                  changes > 0
                    ? renderDDDIndicator({
                        state: "count",
                        tone: "info",
                        count: changes,
                      })
                    : renderDDDIndicator({ state: "clear" })
                }</span
              >${
                changes > 0
                  ? this.t.unpublishedChanges.replace("{count}", () =>
                      count(changes),
                    )
                  : this.t.published
              }
            </li>`
          : ""
      }
    </ul>`;
  }

  /**
   * Where this card's preview is drawn, for the cross-document view
   * transition between the workbench and the site (haxtheweb/issues#3468).
   * The HAXcms shell's inline transition script calls this: an element inside
   * a shadow root can't carry a view-transition-name across documents, so the
   * shell stands a light DOM copy of the preview in its place. Returns null
   * when the preview isn't on screen. rect is in page coordinates, so a
   * saved copy still lines up after the workbench reloads at another scroll.
   */
  viewTransitionPreview() {
    const box = this.shadowRoot && this.shadowRoot.querySelector(".cardImage");
    if (!box) {
      return null;
    }
    const r = box.getBoundingClientRect();
    if (!r.width || r.bottom < 0 || r.top > globalThis.innerHeight) {
      return null;
    }
    const img = box.querySelector("img");
    return {
      rect: {
        left: r.left + globalThis.scrollX,
        top: r.top + globalThis.scrollY,
        width: r.width,
        height: r.height,
      },
      src: img ? img.currentSrc || img.src : "",
      radius: globalThis.getComputedStyle(box).borderRadius,
    };
  }

  /**
   * Open this site's Reports, which runs page check over every page and
   * stores the result for this card (haxtheweb/issues#3455)
   */
  runPageCheck() {
    // the card is reused for another site once the list changes, so a menu
    // left open moved onto that site (haxtheweb/issues#3508)
    this.closeOptionsMenu();
    if (!this.siteUrl) {
      return;
    }
    const url = new URL(this.siteUrl, globalThis.location.href);
    url.searchParams.set("admin", "admin-reports-accessibility");
    globalThis.location.href = url.href;
  }

  /**
   * Follow a download link with an anchor so it is treated as a real
   * navigation and not blocked as a popup by the browser.
   */
  openDownloadLink(link, name) {
    const a = globalThis.document.createElement("a");
    a.href = link;
    if (name) {
      a.setAttribute("download", name);
    }
    a.style.display = "none";
    globalThis.document.body.appendChild(a);
    a.click();
    globalThis.document.body.removeChild(a);
  }

  /** download an archived site as a zip; it stays archived */
  async downloadArchivedSite() {
    // the card is reused for another site once the list changes, so a menu
    // left open moved onto that site (haxtheweb/issues#3508)
    this.closeOptionsMenu();
    const name = this.title || this.archivedName;
    const api = store.AppHaxAPI;
    if (!this.archivedName || !api || typeof api.makeCall !== "function") {
      return;
    }
    // making the zip can take a while; say so, as a live site's download does
    store.toast(
      this.t.downloadPreparing.replace("{siteName}", () => name),
      3000,
      { hat: "random" },
    );
    let response = null;
    try {
      response = await api.makeCall("downloadArchivedSite", {
        archivedName: this.archivedName,
      });
    } catch (e) {
      response = { status: 500, data: { message: String(e) } };
    }
    const failed =
      !response ||
      (typeof response.status === "number" && response.status >= 400) ||
      !response.data ||
      !response.data.link;
    if (failed) {
      store.toast(
        haxcmsApiMessage(
          response,
          this.t.siteDownloadFailed.replace("{siteName}", () => name),
        ),
        4000,
        { hat: "random" },
      );
      return;
    }
    this.openDownloadLink(response.data.link, response.data.name);
  }

  /**
   * Restore asks first, like Archive (not styled as danger), and both name
   * the site by its title, as its card does (haxtheweb/issues#3542 C6)
   */
  restoreSite() {
    // the card is reused for another site once the list changes, so a menu
    // left open moved onto that site (haxtheweb/issues#3508)
    this.closeOptionsMenu();
    if (!this.archivedName) {
      return;
    }
    const title = this._cardTitle() || this.archivedName;
    const modal = document.createElement("app-hax-confirmation-modal");
    modal.title = this.t.restoreSiteTitle.replace("{title}", () => title);
    modal.message = this.t.restoreSiteMessage.replace("{title}", () => title);
    modal.confirmText = this.t.restoreSiteConfirm;
    modal.cancelText = this.t.cancel;
    modal.dangerous = false;
    modal.confirmAction = () => this._restoreArchivedSite(title);
    modal.cancelAction = () => {};
    document.body.appendChild(modal);
    modal.openModal();
    modal.addEventListener(
      "close",
      () => {
        if (modal.parentNode) modal.parentNode.removeChild(modal);
      },
      { once: true },
    );
    return modal;
  }

  /** move an archived site back among the live ones */
  async _restoreArchivedSite(title) {
    const name = title || this._cardTitle() || this.archivedName;
    const api = store.AppHaxAPI;
    if (!this.archivedName || !api || typeof api.makeCall !== "function") {
      return;
    }
    let response = null;
    try {
      response = await api.makeCall("restoreArchivedSite", {
        archivedName: this.archivedName,
      });
    } catch (e) {
      response = { status: 500, data: { message: String(e) } };
    }
    const failed =
      !response ||
      (typeof response.status === "number" && response.status >= 400);
    if (failed) {
      store.toast(
        haxcmsApiMessage(
          response,
          this.t.siteRestoreFailed.replace("{siteName}", () => name),
        ),
        4000,
        { hat: "random" },
      );
      return;
    }
    store.toast(
      this.t.siteRestored.replace("{siteName}", () => name),
      3000,
      { hat: "random" },
    );
    store.refreshSiteListing();
    this.dispatchEvent(
      new CustomEvent("app-hax-site-restored", {
        bubbles: true,
        composed: true,
        detail: { archivedName: this.archivedName },
      }),
    );
  }

  // HAX specific callback
  // This teaches HAX how to edit and work with your web component
  /**
   * haxProperties integration via file reference
   */
}
customElements.define(AppHaxSiteBars.tag, AppHaxSiteBars);
