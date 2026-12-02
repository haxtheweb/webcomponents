/**
 * Copyright 2026 cjh6976-prog, Brandon Park, The Pennsylvania State University
 * @license Apache-2.0
 */
import { html, css, nothing } from "lit";
import { keyed } from "lit/directives/keyed.js";
import {
  adminConfirm,
  adminSaveDiscardStay,
} from "@haxtheweb/haxcms-elements/lib/core/admin/haxcms-admin-confirm.js";
import { DDD } from "@haxtheweb/d-d-d/d-d-d.js";
import { I18NMixin } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";
import {
  HaxUiAdminStyles,
  HaxUiAdminIcons,
  HaxUiDialogTitlebarStyles,
} from "@haxtheweb/d-d-d/lib/HaxUiAdminStyles.js";
import "@haxtheweb/simple-icon/lib/simple-icon-lite.js";
import "@haxtheweb/haxcms-elements/lib/core/haxcms-language-picker.js";
import "./code-history.js";
import "./authentication-prompt.js";

/** Global code editing content for the existing HAX system settings shell.
 * @element custom-code
 * @fires custom-code-state - Dirty/saving state for the shell's leave guard.
 * @fires custom-code-focus-action - Restore focus to actions hosted by the shell.
 * @fires custom-code-cancel - Return to settings from initial target selection.
 */
export class CustomCode extends I18NMixin(DDD) {
  static get tag() {
    return "custom-code";
  }
  static get properties() {
    return {
      ...super.properties,
      api: { attribute: false },
      username: { type: String },
      externalActions: { type: Boolean, attribute: "external-actions" },
      navigationPending: { attribute: false },
      selectedLanguage: { state: true },
      saving: { state: true },
      message: { state: true },
      _historyOpen: { state: true },
      _revision: { state: true },
      _target: { state: true },
      _sites: { state: true },
      _siteError: { state: true },
      _sitesLoading: { state: true },
      _targetDialog: { state: true },
      _proposedScope: { state: true },
      _proposedSite: { state: true },
      _loadingEditor: { state: true },
      _editorReady: { state: true },
    };
  }
  constructor() {
    super();
    this.username = "";
    this.externalActions = false;
    this.navigationPending = false;
    this.selectedLanguage = "javascript";
    this.saving = false;
    this.message = "";
    this._historyOpen = false;
    this._target = "";
    this._sites = [];
    this._pickerRegistry = { languages: {} };
    this._siteError = "";
    this._targetDialog = "";
    this._proposedScope = "";
    this._proposedSite = "";
    this._previewSelections = new Map();
    this.t = {
      ...this.t,
      save: "Save",
      fixDraft: "Fix the {language} errors before saving.",
      bothLanguagesSaved: "JavaScript and CSS saved.",
      discard: "Discard",
      history: "History",
      systemSettings: "System Settings",
      customCode: "JS/CSS",
      breadcrumb: "Breadcrumb",
      close: "Close history",
      saving: "Saving…",
      scope: "Apply changes to",
      allSites: "All my sites",
      oneSite: "One site",
      selectSite: "Select a site",
      site: "Site",
      chooseTarget: "Choose where to apply JS/CSS",
      continue: "Continue",
      loadingSites: "Loading your sites…",
      noSites: "No authorized sites are available.",
      sitesUnavailable: "Unable to load your authorized sites.",
      retrySites: "Retry loading sites",
      loadingEditor: "Loading the code editor…",
      editorUnavailable: "Unable to load the code editor.",
      switchTitle: "Save changes to JS/CSS?",
      switchBody:
        "You have unsaved changes. Save them, or discard them and continue.",
      stay: "Stay",
      discardAndContinue: "Discard and continue",
      saveAndContinue: "Save and continue",
      inherited: "This language currently uses your account-wide code.",
      replacing: "This language replaces your account-wide code for this site.",
      pendingReplacement:
        "Save to replace the account-wide code for this site.",
      siteCodeOptions: "Site code options",
      copyAccount: "Copy account code",
      copyAccountTitle: "Replace the {language} draft?",
      copyAccountWarning:
        "This replaces the draft with saved account-wide code. Save to apply it to this site.",
      replaceOnSave: "Saving replaces the account-wide code for this site.",
      cancel: "Cancel",
    };
  }
  static get styles() {
    return [
      super.styles,
      HaxUiAdminStyles,
      HaxUiDialogTitlebarStyles,
      css`
        :host {
          display: block;
          min-width: 0;
        }

        .scope-controls {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: var(--ddd-spacing-3);
          margin-bottom: var(--ddd-spacing-4);
        }

        .scope-controls haxcms-language-picker {
          flex: 0 1 calc(2 * var(--ddd-spacing-30));
          inline-size: calc(2 * var(--ddd-spacing-30));
          max-inline-size: 100%;
          min-width: 0;
          --haxcms-language-picker-font-size: var(--hax-ui-admin-font-size);
          --haxcms-language-picker-option-font-size: var(
            --hax-ui-admin-font-size
          );
          --haxcms-language-picker-input-height: var(--hax-ui-field-height);
          --haxcms-language-picker-border: var(--ddd-border-xs);
          --haxcms-language-picker-border-color: var(--hax-ui-line-strong);
          --haxcms-language-picker-radius: var(--hax-ui-radius);
        }

        .scope-note {
          margin: 0 0 var(--ddd-spacing-3);
          color: var(--hax-ui-text-muted);
          font-size: var(--hax-ui-admin-font-size);
        }

        .scope-options {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: var(--hax-ui-gap);
        }

        .scope-options button {
          border: var(--ddd-border-xs);
          border-color: var(--hax-ui-line-strong);
        }

        .override-content {
          padding: var(--ddd-spacing-4);
        }

        .panel-actions {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: flex-end;
          gap: var(--ddd-spacing-3);
          padding-block: var(--ddd-spacing-4);
          background: var(--hax-ui-surface);
        }

        .draft-status {
          flex: 1;
          margin: 0;
        }

        .history-dialog {
          width: min(1100px, calc(100vw - var(--ddd-spacing-8)));
          max-height: calc(100dvh - var(--ddd-spacing-8));
          padding: 0;
          border: var(--ddd-border-sm);
          border-radius: var(--ddd-radius-md);
          color: var(--hax-ui-text);
          background: var(--hax-ui-surface);
        }

        .target-dialog {
          box-sizing: border-box;
          width: min(
            calc(4 * var(--ddd-spacing-30)),
            calc(100vw - var(--ddd-spacing-8))
          );
          border: 1px solid var(--hax-ui-line-strong);
          border-radius: var(--hax-ui-radius-lg);
          overflow: visible;
          font-family: var(--hax-ui-admin-font-family);
          font-size: var(--hax-ui-admin-font-size);
        }

        /* Round the titlebar while leaving room for the picker list to open. */
        .target-dialog .hax-ui-dialog-titlebar {
          border-start-start-radius: calc(var(--hax-ui-radius-lg) - 1px);
          border-start-end-radius: calc(var(--hax-ui-radius-lg) - 1px);
        }

        .target-dialog .hax-ui-dialog-titlebar:focus {
          outline: none;
        }

        .target-dialog .scope-controls {
          margin-bottom: 0;
        }

        .hax-ui-dialog-close {
          transition:
            color var(--hax-ui-duration) var(--hax-ui-easing),
            opacity var(--hax-ui-duration) var(--hax-ui-easing);
        }

        .hax-ui-dialog-close:hover:not(:disabled),
        .hax-ui-dialog-close:focus-visible {
          background-color: transparent;
          color: var(--ddd-theme-default-skyBlue);
          opacity: 0.7;
        }

        .history-dialog::backdrop {
          background: var(
            --simple-modal-backdrop-background,
            var(--ddd-theme-default-potential70)
          );
        }

        .history-titlebar {
          display: flex;
          justify-content: space-between;
          align-items: center;
        }

        .breadcrumbs {
          display: flex;
          align-items: center;
          flex-wrap: wrap;
          gap: var(--simple-modal-breadcrumb-gap, var(--ddd-spacing-1));
        }

        .breadcrumb-label,
        .breadcrumb-current {
          display: inline-flex;
          align-items: center;
          gap: var(--simple-modal-breadcrumb-icon-gap, var(--ddd-spacing-1));
        }

        .breadcrumb-separator {
          opacity: 0.55;
          font-weight: var(--ddd-font-weight-regular);
        }

        .breadcrumbs simple-icon-lite {
          --simple-icon-color: currentColor;
          --simple-icon-width: var(
            --simple-modal-title-icon-size,
            var(--ddd-icon-xxs)
          );
          --simple-icon-height: var(
            --simple-modal-title-icon-size,
            var(--ddd-icon-xxs)
          );
        }

        code-editor[hidden] {
          display: none !important;
        }
        /* Keep the shared editor's live announcement without adding a row. */
        code-editor::part(tab-hint) {
          position: absolute;
          width: 1px;
          height: 1px;
          margin: 0;
          overflow: hidden;
          clip-path: inset(50%);
          white-space: nowrap;
        }
      `,
    ];
  }
  get workspace() {
    const workspace =
      this.shadowRoot && this.shadowRoot.querySelector("code-workspace");
    return workspace && workspace.dataset.target === this._target
      ? workspace
      : undefined;
  }
  /** True when either language differs from its last successful save. */
  get dirty() {
    const workspace = this.workspace;
    return (
      !!workspace &&
      ["javascript", "css"].some((language) =>
        workspace.hasUnsavedChanges(language),
      )
    );
  }
  get targetSwitchPending() {
    return this._targetDialog === "site" || !!this._switchController;
  }

  get _popupOpen() {
    return !!(this._targetDialog || this._confirmController);
  }

  get _targetControlsDisabled() {
    return (
      this.saving ||
      this.targetSwitchPending ||
      this.navigationPending ||
      this._popupOpen ||
      !!this._copyController
    );
  }

  willUpdate(changed) {
    if (changed.has("api")) {
      if (this._switchController) this._switchController.abort();
      if (this._copyController) this._copyController.abort();
      if (this._confirmController) this._confirmController.abort();
      this._editorLoad = null;
      this._loadingEditor = false;
      this._editorReady = false;
      this._previewSelections.clear();
      this._target = "";
      this._targetAPI = null;
      this._sites = [];
      this._siteError = "";
      this._sitesLoading = !!this.api && typeof this.api.sites === "function";
      this._targetDialog = this.api ? "initial" : "";
      this._proposedScope = "";
      this._proposedSite = "";
    }
  }

  updated(changed) {
    // The settings shell renders the footer before forwarding its leave state.
    if (changed.has("navigationPending")) this._notifyState();
    if (changed.has("api")) this._loadSites();
    if (changed.has("_targetDialog") && this._targetDialog) {
      this._showDialog(".target-dialog");
      if (this._targetDialog === "initial" && !this._editorReady) {
        this._notifyState();
        this._loadEditor();
      }
    }
  }

  get activeAPI() {
    return this._targetAPI || this.api;
  }

  _showDialog(selector) {
    const dialog = this.shadowRoot.querySelector(selector);
    if (!this.isConnected || !dialog || dialog.open) return;
    dialog.showModal();
  }

  async _confirm(options, ask = adminConfirm) {
    if (this._confirmController) return false;
    const controller = new AbortController();
    this._confirmController = controller;
    this._notifyState();
    try {
      return await ask({
        ...options,
        signal: controller.signal,
      });
    } finally {
      this._confirmController = null;
      this._notifyState();
    }
  }

  async _loadSites() {
    const api = this.api;
    if (this._sitesController) this._sitesController.abort();
    if (!api || typeof api.sites !== "function") return;
    const controller = new AbortController();
    this._sitesController = controller;
    this._sitesLoading = true;
    this._siteError = "";
    try {
      const result = await api.sites(controller.signal);
      if (controller.signal.aborted || api !== this.api) return;
      this._sites = result.sites;
      this._siteOperations = result.operations;
    } catch (error) {
      if (!controller.signal.aborted && api === this.api) {
        this._sites = [];
        this._siteError = error.message || this.t.sitesUnavailable;
      }
    } finally {
      if (!controller.signal.aborted && api === this.api) {
        this._sitesLoading = false;
      }
    }
  }

  _siteForTarget(key) {
    if (this._sitesLoading || this._siteError) return null;
    return this._sites.find((site) => site.key === key);
  }

  _activateTarget(key, site) {
    if (this.workspace)
      this._previewSelections.set(this._target, this.workspace._previewElement);
    this._targetAPI = site
      ? this.api.forSite(site, this._siteOperations)
      : this.api;
    this._target = key;
    this.message = "";
  }

  async _selectTarget(key, discard = false) {
    const chooseSite = key === null;
    if (!this._target || key === this._target || this._targetControlsDisabled)
      return false;
    if (
      chooseSite
        ? this._target !== "user"
        : key !== "user" && !this._siteForTarget(key)
    )
      return false;
    const controller = new AbortController();
    this._switchController = controller;
    this._notifyState();
    try {
      let choice;
      if (this.dirty && !discard) {
        const replacing = this._hasSiteReplacement(this.workspace);
        choice = await this._confirmTargetSwitch(replacing);
        if (
          controller.signal.aborted ||
          (choice !== "save" && choice !== "discard")
        )
          return false;
        if (
          choice === "save" &&
          this.dirty &&
          !(await this._saveActiveLanguages(replacing))
        )
          return false;
      }
      if (controller.signal.aborted) return false;
      if (chooseSite) {
        // Wait for a confirmed destination before throwing away a draft.
        this._discardOnSiteSelection = choice === "discard";
        this._proposedScope = "site";
        this._proposedSite = "";
        this._targetDialog = "site";
        this._loadSites();
        return true;
      }
      const site = this._siteForTarget(key);
      if (key !== "user" && !site) return false;
      // Replacing the workspace drops the old drafts only after a clean,
      // successfully saved, or explicitly discarded target is leaving.
      this._activateTarget(key, site);
      return true;
    } finally {
      // Commit the render before accepting another target selection.
      await this.updateComplete;
      this._switchController = null;
      this._notifyState();
      await this.updateComplete;
      if (
        !controller.signal.aborted &&
        !this._targetDialog &&
        !this.navigationPending
      )
        await this._focusEditorHeading();
    }
  }

  async _focusEditorHeading() {
    const workspace = this.workspace;
    if (!workspace) return;
    await workspace.updateComplete;
    if (workspace.isConnected)
      workspace.shadowRoot.getElementById("editor-heading").focus();
  }

  async _loadEditor() {
    if (this._loadingEditor) return false;
    this._loadingEditor = true;
    this.message = "";
    const load = Promise.all([
      import("@haxtheweb/code-editor/code-editor.js"),
      import("./code-workspace.js"),
    ]);
    this._editorLoad = load;
    try {
      await load;
      if (this._editorLoad !== load) return false;
      this._editorReady = true;
      return true;
    } catch {
      if (this._editorLoad === load) this.message = this.t.editorUnavailable;
      return false;
    } finally {
      if (this._editorLoad === load) {
        this._editorLoad = null;
        this._loadingEditor = false;
      }
    }
  }

  async _finishTargetSelection(accept) {
    const mode = this._targetDialog;
    if (!mode || (accept && mode === "site" && this._switchController)) return;
    const scope = this._proposedScope;
    const key = scope === "user" ? "user" : this._proposedSite;
    let site = this._siteForTarget(key);
    if (accept && scope !== "user" && (scope !== "site" || !site)) return;
    if (accept && mode === "initial" && !this._editorReady) {
      if (!(await this._loadEditor())) return;
      if (
        scope !== this._proposedScope ||
        (scope === "site" && key !== this._proposedSite)
      )
        return;
      site = this._siteForTarget(key);
      if (key !== "user" && !site) return;
    }
    this._editorLoad = null;
    this._loadingEditor = false;
    const dialog = this.shadowRoot.querySelector(".target-dialog");
    if (dialog && dialog.open) dialog.close();
    this._targetDialog = "";
    const discard = this._discardOnSiteSelection;
    this._discardOnSiteSelection = false;
    if (mode === "site" && accept) {
      await this._selectTarget(key, discard);
      return;
    }
    if (mode === "initial" && accept) this._activateTarget(key, site);
    this._notifyState();
    if (mode === "initial" && !accept) {
      this.dispatchEvent(
        new CustomEvent("custom-code-cancel", {
          bubbles: true,
          composed: true,
        }),
      );
      await this.updateComplete;
      const opener = this.shadowRoot.querySelector(".target-open");
      if (this.isConnected && opener) opener.focus();
    } else {
      await this.updateComplete;
      await this._focusEditorHeading();
    }
  }

  async _copyAccountCode(language = this.selectedLanguage) {
    const workspace = this.workspace;
    const api = this.activeAPI;
    if (this._targetControlsDisabled || !workspace || !workspace._sourceLoaded)
      return;
    const controller = new AbortController();
    this._copyController = controller;
    this._notifyState();
    try {
      if (
        !(await this._confirm({
          title: this.t.copyAccountTitle.replace(
            "{language}",
            language === "css" ? "CSS" : "JavaScript",
          ),
          message: this.t.copyAccountWarning,
          confirmLabel: this.t.copyAccount,
          cancelLabel: this.t.cancel,
          plainActions: true,
        })) ||
        controller.signal.aborted
      )
        return;
      const current = await api.source(controller.signal);
      if (controller.signal.aborted || workspace !== this.workspace) return;
      workspace.sourceData.account = current.account;
      await workspace.copyAccountCode(language);
    } catch (error) {
      if (!controller.signal.aborted)
        this.message = `Copy failed: ${error.message}`;
    } finally {
      this._copyController = null;
      this._notifyState();
    }
  }

  _confirmTargetSwitch(replacing) {
    return this._confirm(
      {
        title: this.t.switchTitle,
        message: replacing ? this.t.replaceOnSave : this.t.switchBody,
        saveLabel: this.t.saveAndContinue,
        discardLabel: this.t.discardAndContinue,
        stayLabel: this.t.stay,
      },
      adminSaveDiscardStay,
    );
  }

  connectedCallback() {
    super.connectedCallback();
    if (this.hasUpdated) this.requestUpdate("api", undefined);
    this._onBeforeUnload ||= this._warnBeforeUnload.bind(this);
    this._syncUnloadGuard();
  }

  _warnBeforeUnload(event) {
    if (!this.dirty && !this.saving) return;
    event.preventDefault();
    event.returnValue = true;
  }

  _syncUnloadGuard() {
    if (!this._onBeforeUnload) return;
    if (this.isConnected && (this.dirty || this.saving))
      globalThis.addEventListener("beforeunload", this._onBeforeUnload);
    else globalThis.removeEventListener("beforeunload", this._onBeforeUnload);
  }

  _notifyState() {
    this._syncUnloadGuard();
    if (this.hasUpdated) this.requestUpdate();
    this.dispatchEvent(
      new CustomEvent("custom-code-state", {
        detail: { dirty: this.dirty, saving: this.saving },
        bubbles: true,
        composed: true,
      }),
    );
  }
  _previewState(event) {
    if (event.currentTarget !== this.workspace) return;
    this._notifyState();
  }
  _languageChanged(event) {
    this.selectedLanguage = event.detail.language;
    this._notifyState();
  }
  /** Clear both drafts through the workspace; never writes to the server. */
  async discard() {
    const workspace = this.workspace;
    if (this.saving || this.targetSwitchPending || !workspace) return;
    for (const language of ["javascript", "css"])
      await workspace.discardDraft(language);
    this._notifyState();
  }
  _authenticate() {
    if (this.activeAPI.hasAuthorization()) return Promise.resolve(true);
    if (this._authResolve) return Promise.resolve(false);
    const result = new Promise((resolve) => {
      this._authResolve = resolve;
    });
    this.shadowRoot.querySelector("authentication-prompt").open(false);
    return result;
  }
  _authenticated() {
    this._finishAuthentication(true);
  }
  _authenticationCancelled() {
    this._finishAuthentication(false);
  }
  _finishAuthentication(success) {
    const resolve = this._authResolve;
    this._authResolve = null;
    if (resolve) resolve(success && this.activeAPI.hasAuthorization());
    if (!this.targetSwitchPending) this._focusAction("save");
  }
  /** Save the selected snapshot. Authorization failures preserve both drafts. */
  async save(language = this.selectedLanguage) {
    const workspace = this.workspace;
    if (
      this._targetControlsDisabled ||
      !workspace ||
      !workspace.hasUnsavedChanges(language)
    )
      return false;
    return this._saveLanguages([language]);
  }

  /** Save both dirty languages. New typing stays dirty. */
  async saveAll() {
    if (this.targetSwitchPending || this.saving) return false;
    return this._saveActiveLanguages();
  }

  async _saveActiveLanguages(replacementConfirmed = false) {
    if (this._invalidDraftLanguage) return false;
    return (
      (await this._saveLanguages(
        ["javascript", "css"],
        replacementConfirmed,
      )) && !this.dirty
    );
  }

  get _invalidDraftLanguage() {
    const workspace = this.workspace;
    return workspace && workspace._sourceLoaded
      ? ["javascript", "css"].find(
          (language) =>
            workspace.hasUnsavedChanges(language) &&
            !workspace.canSaveDraft(language),
        )
      : undefined;
  }

  _hasSiteReplacement(workspace, languages = ["javascript", "css"]) {
    const api = this.activeAPI;
    return (
      !!(api && api.site) &&
      !!(workspace && workspace._sourceLoaded) &&
      languages.some(
        (language) =>
          workspace.hasUnsavedChanges(language) &&
          !workspace.sourceData.overrides[language] &&
          (!workspace._restoredOverrides ||
            workspace._restoredOverrides[language] !== false),
      )
    );
  }

  async _saveLanguages(languages, replacementConfirmed = false) {
    const workspace = this.workspace;
    if (!workspace) return true;
    const api = this.activeAPI;
    const drafts = workspace._readDrafts();
    this.saving = true;
    this.message = "";
    this._notifyState();
    let saved = 0;
    try {
      if (
        !replacementConfirmed &&
        this._hasSiteReplacement(workspace, languages)
      ) {
        if (
          languages.some(
            (language) =>
              workspace.hasUnsavedChanges(language) &&
              !workspace.validateDraft(language),
          )
        )
          return false;
        const confirmed = await this._confirm({
          title: this.t.switchTitle,
          message: this.t.replaceOnSave,
          confirmLabel: this.t.save,
          cancelLabel: this.t.cancel,
          plainActions: true,
        });
        if (!confirmed || workspace !== this.workspace || !this.isConnected)
          return false;
        const current = workspace._readDrafts();
        if (
          languages.some((language) => current[language] !== drafts[language])
        )
          return false;
      }
      for (const language of languages) {
        if (workspace !== this.workspace || !this.isConnected) return false;
        if (languages.length > 1) {
          const current = workspace._readDrafts();
          if (languages.some((name) => current[name] !== drafts[name]))
            return false;
        }
        if (workspace.hasUnsavedChanges(language)) {
          if (!(await this._saveLanguage(workspace, api, language)))
            return false;
          saved++;
        }
      }
      if (saved === 2) this.message = this.t.bothLanguagesSaved;
      return true;
    } catch (error) {
      this.message = `Save failed: ${error.message}`;
      return false;
    } finally {
      if (
        saved &&
        api.site &&
        api.site.previewUrl &&
        workspace === this.workspace
      )
        workspace.refreshSavedPreview();
      this.saving = false;
      this._notifyState();
    }
  }

  async _saveLanguage(workspace, api, language) {
    if (!workspace.validateDraft(language) || !workspace.canSaveDraft(language))
      return false;
    const snapshot = {
      language,
      code: workspace._readDrafts()[language],
      ...(api.site &&
      workspace._restoredOverrides &&
      workspace._restoredOverrides[language] === false
        ? { override: false }
        : {}),
    };
    if (
      api !== this.activeAPI ||
      !(await this._authenticate()) ||
      api !== this.activeAPI
    )
      return false;
    const result = await api.save(
      snapshot,
      () => api === this.activeAPI && this.isConnected && this._authenticate(),
    );
    if (!result || !this.isConnected || workspace !== this.workspace)
      return false;
    if (api.site)
      workspace.sourceData.overrides[language] = snapshot.override !== false;
    workspace.markSaved(language, snapshot.code);
    this.message = `${language === "css" ? "CSS" : "JavaScript"} saved.`;
    return true;
  }
  async _openHistory() {
    this._historyOpen = true;
    await this.updateComplete;
    this.shadowRoot.querySelector(".version-history-dialog").showModal();
  }
  _closeHistory() {
    const dialog = this.shadowRoot.querySelector(".version-history-dialog");
    if (dialog.open) dialog.close();
  }
  _historyClosed() {
    this._historyOpen = false;
    this._focusAction("history");
  }
  async _loadRevision(event) {
    const { language, revision } = event.detail;
    if (await this.workspace.loadHistoryRevision(language, revision)) {
      this.selectedLanguage = language;
      this._closeHistory();
      this._notifyState();
    }
  }
  _focusAction(action) {
    if (!this.isConnected) return;
    const button = this.shadowRoot.querySelector(`.${action}-button`);
    if (button) button.focus();
    else
      this.dispatchEvent(
        new CustomEvent("custom-code-focus-action", {
          detail: { action },
          bubbles: true,
          composed: true,
        }),
      );
  }
  /** Render the same actions in the owning settings shell's fixed footer. */
  renderActions() {
    const workspace = this.workspace;
    const currentLanguageDirty =
      !!workspace && workspace.hasUnsavedChanges(this.selectedLanguage);
    const dirty = this.dirty;
    const invalidLanguage = this._invalidDraftLanguage;
    return html`
      <div class="st muted draft-status" role="status">
        ${
          invalidLanguage
            ? this.t.fixDraft.replace(
                "{language}",
                invalidLanguage === "css" ? "CSS" : "JavaScript",
              )
            : this.message ||
              (dirty ? "Unsaved code changes" : "No unsaved changes")
        }
      </div>
      <button
        class="hax-ui-btn ghost history-button"
        type="button"
        aria-haspopup="dialog"
        ?disabled=${!workspace || this._targetControlsDisabled}
        @click=${() => this._openHistory()}
      >
        ${this.t.history}
      </button>
      <button
        class="hax-ui-btn ghost"
        type="button"
        ?disabled=${!currentLanguageDirty || this._targetControlsDisabled}
        @click=${async () => {
          await workspace.discardDraft(this.selectedLanguage);
          this._notifyState();
        }}
      >
        ${this.t.discard}
      </button>
      <button
        class="hax-ui-btn primary save-button"
        type="button"
        ?disabled=${!dirty || !workspace || !workspace._sourceLoaded || !!invalidLanguage || this._targetControlsDisabled}
        @click=${() => this.saveAll()}
      >
        ${this.saving ? this.t.saving : this.t.save}
      </button>
    `;
  }
  disconnectedCallback() {
    this._editorLoad = null;
    if (this._sitesController) this._sitesController.abort();
    if (this._switchController) this._switchController.abort();
    if (this._copyController) this._copyController.abort();
    if (this._confirmController) this._confirmController.abort();
    globalThis.removeEventListener("beforeunload", this._onBeforeUnload);
    this._finishAuthentication(false);
    if (this.api) this.api.dispose();
    super.disconnectedCallback();
  }
  _renderTargetControls(choosing = false) {
    const scope = choosing
      ? this._proposedScope
      : this._target === "user"
        ? "user"
        : "site";
    const site = choosing ? this._proposedSite : this._target;
    const disabled = !choosing && this._targetControlsDisabled;
    return html`
      <div class="scope-controls">
        ${
          choosing && this._targetDialog === "site"
            ? nothing
            : html` <haxcms-language-picker
                class="scope-picker"
                label=${this.t.scope}
                placeholder=${this.t.scope}
                .registry=${this._pickerRegistry}
                .options=${[
                  { value: "user", label: this.t.allSites },
                  { value: "site", label: this.t.oneSite },
                ]}
                .value=${scope}
                ?required=${choosing}
                ?disabled=${disabled}
                @value-changed=${(event) => this._changeScope(event, choosing)}
              ></haxcms-language-picker>`
        }
        ${
          scope === "site"
            ? html` <haxcms-language-picker
                class="site-picker"
                label=${this.t.site}
                placeholder=${this.t.selectSite}
                .registry=${this._pickerRegistry}
                .options=${this._sites.map((site) => ({ value: site.key, label: site.title }))}
                .value=${site}
                ?required=${choosing}
                ?disabled=${disabled || this._sitesLoading || !this._sites.length}
                @value-changed=${(event) => this._changeSite(event, choosing)}
              ></haxcms-language-picker>`
            : nothing
        }
      </div>
      ${scope === "site" ? this._renderSiteStatus() : nothing}
    `;
  }

  _renderSiteStatus() {
    if (this._sitesLoading)
      return html`<p role="status">${this.t.loadingSites}</p>`;
    if (this._siteError)
      return html`
        <p role="status">${this._siteError}</p>
        <button
          type="button"
          class="hax-ui-btn ghost"
          @click=${this._loadSites}
        >
          ${this.t.retrySites}
        </button>
      `;
    if (!this._sites.length)
      return html`<p role="status">${this.t.noSites}</p>`;
    return nothing;
  }

  _changeScope(event, choosing) {
    event.stopPropagation();
    const { value } = event.detail;
    if (choosing) {
      this._proposedScope = value;
      this._proposedSite = "";
      return;
    }
    event.currentTarget.value = this._target === "user" ? "user" : "site";
    if (this._targetControlsDisabled) return;
    if (value === "user") this._selectTarget("user");
    else if (value === "site" && this._target === "user")
      this._selectTarget(null);
  }

  _changeSite(event, choosing) {
    event.stopPropagation();
    const { value } = event.detail;
    if (choosing) {
      this._proposedSite = value;
      return;
    }
    event.currentTarget.value = this._target;
    this._selectTarget(value);
  }

  _renderTargetDialog() {
    if (!this._targetDialog) return nothing;
    const canContinue =
      this._proposedScope === "user" ||
      (this._proposedScope === "site" &&
        !!this._siteForTarget(this._proposedSite));
    return html`
      <dialog
        class="history-dialog target-dialog"
        aria-labelledby="target-title"
        @keydown=${(event) => {
          if (event.key !== "Escape") return;
          event.stopPropagation();
          if (event.defaultPrevented) return;
          event.preventDefault();
          this._finishTargetSelection(false);
        }}
        @cancel=${(event) => {
          event.preventDefault();
          this._finishTargetSelection(false);
        }}
      >
        <div class="hax-ui-dialog-titlebar" tabindex="-1" autofocus>
          <h3 id="target-title" class="hax-ui-dialog-title">
            ${this.t.chooseTarget}
          </h3>
          <button
            class="hax-ui-dialog-close"
            type="button"
            aria-label=${this.t.cancel}
            @click=${() => this._finishTargetSelection(false)}
          >
            <simple-icon-lite
              icon=${HaxUiAdminIcons.close}
              aria-hidden="true"
            ></simple-icon-lite>
          </button>
        </div>
        <div class="override-content">
          ${this._renderTargetControls(true)}
          ${
            this._loadingEditor ||
            (this.message && this._targetDialog === "initial")
              ? html`<p role="status">
                  ${this._loadingEditor ? this.t.loadingEditor : this.message}
                </p>`
              : nothing
          }
          <div class="panel-actions">
            <button
              class="hax-ui-btn ghost target-cancel"
              type="button"
              @click=${() => this._finishTargetSelection(false)}
            >
              ${this.t.cancel}
            </button>
            <button
              class="hax-ui-btn primary target-continue"
              type="button"
              ?disabled=${!canContinue || this._loadingEditor}
              @click=${() => this._finishTargetSelection(true)}
            >
              ${this.t.continue}
            </button>
          </div>
        </div>
      </dialog>
    `;
  }

  _renderWorkspace(target) {
    const workspace = this.workspace;
    const siteLoaded =
      target !== "user" && workspace && workspace._sourceLoaded;
    const replacesAccountCode =
      siteLoaded && workspace.sourceData.overrides[this.selectedLanguage];
    return html`
      ${this._target ? this._renderTargetControls() : nothing}
      ${
        siteLoaded
          ? html`<p class="scope-note">
              ${
                replacesAccountCode
                  ? this.t.replacing
                  : workspace.hasUnsavedChanges(this.selectedLanguage) &&
                      (!workspace._restoredOverrides ||
                        workspace._restoredOverrides[this.selectedLanguage] !==
                          false)
                    ? this.t.pendingReplacement
                    : this.t.inherited
              }
            </p>`
          : nothing
      }
      ${keyed(
        target,
        html`<code-workspace
          data-target=${target}
          ?inert=${!this._target}
          .api=${this.activeAPI}
          ._previewElement=${this._previewSelections.get(target) || "all"}
          .selectedLanguage=${this.selectedLanguage}
          @language-change=${this._languageChanged}
          @preview-state=${this._previewState}
        >
          <div
            class="scope-options"
            slot="scope-actions"
            role="group"
            aria-label=${this.t.siteCodeOptions}
          >
            <button
              class="hax-ui-btn"
              type="button"
              ?disabled=${!siteLoaded || this._targetControlsDisabled}
              @click=${() => this._copyAccountCode()}
            >
              ${this.t.copyAccount}
            </button>
          </div>
          <code-editor
            language="javascript"
            title="JavaScript"
            font-size="14"
            ?hidden=${this.selectedLanguage !== "javascript"}
          ></code-editor>
          <code-editor
            language="css"
            title="CSS"
            font-size="14"
            ?hidden=${this.selectedLanguage !== "css"}
          ></code-editor>
        </code-workspace>`,
      )}
    `;
  }

  render() {
    const workspaceTarget =
      this._target ||
      (this._editorReady && this._targetDialog === "initial" ? "user" : "");
    return html`
      ${
        workspaceTarget || this._targetDialog
          ? html`<div ?inert=${this._popupOpen}>
              ${workspaceTarget ? this._renderWorkspace(workspaceTarget) : nothing}
              ${this.externalActions ? nothing : html`<div class="panel-actions">${this.renderActions()}</div>`}
            </div>`
          : nothing
      }
      ${
        !this._target &&
        !this._targetDialog &&
        !this.externalActions &&
        this.api
          ? html`<button
              class="hax-ui-btn primary target-open"
              type="button"
              @click=${() => {
                this._proposedScope = "";
                this._proposedSite = "";
                this._targetDialog = "initial";
              }}
            >
              ${this.t.chooseTarget}
            </button>`
          : nothing
      }
      ${this._renderTargetDialog()}
      <dialog
        class="history-dialog version-history-dialog"
        aria-label="Code version history"
        @close=${this._historyClosed}
      >
        <div class="history-titlebar hax-ui-dialog-titlebar">
          <nav
            class="breadcrumbs hax-ui-dialog-title"
            aria-label=${this.t.breadcrumb}
          >
            <span class="breadcrumb-label">
              <simple-icon-lite
                src=${new URL("./icons/settings.svg", import.meta.url).href}
                aria-hidden="true"
              ></simple-icon-lite>
              <span>${this.t.systemSettings}</span>
            </span>
            <span class="breadcrumb-separator" aria-hidden="true">/</span>
            <span class="breadcrumb-label">
              <simple-icon-lite
                icon=${HaxUiAdminIcons.editor}
                aria-hidden="true"
              ></simple-icon-lite>
              <span>${this.t.customCode}</span>
            </span>
            <span class="breadcrumb-separator" aria-hidden="true">/</span>
            <span class="breadcrumb-label"
              >${this.activeAPI && this.activeAPI.site ? this.activeAPI.site.title : this.t.allSites}</span
            >
            <span class="breadcrumb-separator" aria-hidden="true">/</span>
            <span class="breadcrumb-current" aria-current="page"
              >${this.t.history}</span
            >
          </nav>
          <button
            class="history-close-button hax-ui-dialog-close"
            type="button"
            aria-label=${this.t.close}
            autofocus
            @click=${() => this._closeHistory()}
          >
            <simple-icon-lite
              src=${new URL("./icons/close.svg", import.meta.url).href}
              aria-hidden="true"
            ></simple-icon-lite>
          </button>
        </div>
        ${
          this._historyOpen
            ? html`<code-history
                .api=${this.activeAPI}
                .language=${this.selectedLanguage}
                @load-code-revision=${this._loadRevision}
              ></code-history>`
            : ""
        }
      </dialog>
      <authentication-prompt
        .authorization=${this.activeAPI}
        .username=${this.username}
        @authentication-success=${this._authenticated}
        @authentication-cancel=${this._authenticationCancelled}
      ></authentication-prompt>
    `;
  }
  static get haxProperties() {
    return new URL("./lib/custom-code.haxProperties.json", import.meta.url)
      .href;
  }
}
globalThis.customElements.define(CustomCode.tag, CustomCode);
