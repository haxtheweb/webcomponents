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
      _canSave: { state: true },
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
      _overrideLanguage: { state: true },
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
    this._canSave = false;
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
      switchTitle: "Save changes before switching targets.",
      switchBody:
        "Save or discard your changes to the current target before switching.",
      stay: "Stay",
      inherited: "This language currently uses your account-wide code.",
      replacing: "This language replaces your account-wide code for this site.",
      createReplacement: "Create site replacement",
      siteCodeOptions: "Site code options",
      copyAccount: "Copy account code",
      copyAccountTitle: "Replace the {language} draft?",
      copyAccountWarning:
        "This replaces the current draft with your saved account-wide code. Changes are saved only when you choose Save.",
      overrideTitle: "Replace account-wide code for this site?",
      overrideWarning:
        "Saving a replacement stops this site from using account-wide code for this language, including future updates.",
      emptyWarning:
        "Starting empty clears this draft. Save to apply the replacement.",
      saveReplacement: "Save site replacement",
      startEmpty: "Start with an empty draft",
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

        .history-dialog:not(.override-dialog)::backdrop {
          background: var(
            --simple-modal-backdrop-background,
            var(--ddd-theme-default-potential70)
          );
        }

        .override-dialog {
          width: min(960px, calc(100vw - var(--ddd-spacing-8)));
        }

        .override-dialog::backdrop {
          background-color: rgba(0, 3, 33, 0.32);
        }

        .popup-layer {
          display: contents;
        }

        .panel-popup-layer[data-open] {
          position: absolute;
          inset: 0;
          z-index: 4;
          display: grid;
          grid-template: minmax(0, 1fr) / minmax(0, 1fr);
          place-items: center;
          padding: var(--ddd-spacing-4);
          background-color: rgba(0, 3, 33, 0.32);
        }

        .panel-popup-layer > dialog {
          position: static;
          grid-area: 1 / 1;
          box-sizing: border-box;
          max-width: 100%;
          max-height: 100%;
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
    return !!(
      this._targetDialog ||
      this._overrideResolve ||
      this._confirmController
    );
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
      if (this.externalActions) {
        // The settings shell queues focus when it updates its outer titlebar.
        globalThis.setTimeout(() => {
          if (this._targetDialog) this._showDialog(".target-dialog");
        }, 0);
      } else {
        this._showDialog(".target-dialog");
      }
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
    if (this.externalActions) dialog.show();
    else dialog.showModal();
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
        container: this.externalActions
          ? this.shadowRoot.querySelector(".panel-popup-layer")
          : undefined,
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
    this._canSave = false;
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
        choice = await this._confirm(
          {
            title: this.t.switchTitle,
            message: this.t.switchBody,
            saveLabel: this.t.save,
            discardLabel: this.t.discard,
            stayLabel: this.t.stay,
          },
          adminSaveDiscardStay,
        );
        if (
          controller.signal.aborted ||
          (choice !== "save" && choice !== "discard")
        )
          return false;
        if (
          choice === "save" &&
          this.dirty &&
          !(await this._saveActiveLanguages())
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

  async _finishTargetSelection(accept, restoreFocus = true) {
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
    if (!restoreFocus) return;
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

  async _replacementPrompt(language, saving = false) {
    if (this._overrideResolve) return false;
    this._overrideLanguage = language;
    this._overrideSaving = saving;
    const result = new Promise((resolve) => {
      this._overrideResolve = resolve;
    });
    const resolve = this._overrideResolve;
    this._notifyState();
    await this.updateComplete;
    if (this._overrideResolve === resolve) this._showDialog(".override-dialog");
    return result;
  }

  /** Dismiss pre-save prompts before the settings shell runs its leave guard. */
  cancelPopupsForNavigation() {
    if (!this._popupOpen) return false;
    if (this._switchController) this._switchController.abort();
    if (this._copyController) this._copyController.abort();
    if (this._confirmController) this._confirmController.abort();
    if (this._targetDialog) this._finishTargetSelection(false, false);
    this._finishReplacement("cancel", false);
    return true;
  }

  async _finishReplacement(action, restoreFocus = true) {
    const resolve = this._overrideResolve;
    if (!resolve) return;
    this._overrideResolve = null;
    const language = this._overrideLanguage;
    const dialog = this.shadowRoot.querySelector(".override-dialog");
    if (dialog && dialog.open) dialog.close();
    if (action === "empty") {
      const workspace = this.workspace;
      workspace._pendingOverrides ||= new Set();
      workspace._pendingOverrides.add(language);
      await workspace._replaceDraft(language, "");
      workspace._notifyPreviewState();
    }
    resolve(action === "save");
    this._notifyState();
    if (restoreFocus && !this.targetSwitchPending) this._focusAction("save");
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
    this._canSave = event.detail.canSave;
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

  /** Used by the system settings Save-and-leave action. New typing stays dirty. */
  async saveAll() {
    if (this.targetSwitchPending || this.saving) return false;
    return this._saveActiveLanguages();
  }

  async _saveActiveLanguages() {
    return (await this._saveLanguages(["javascript", "css"])) && !this.dirty;
  }

  async _saveLanguages(languages) {
    const workspace = this.workspace;
    if (!workspace) return true;
    const api = this.activeAPI;
    const drafts = workspace._readDrafts();
    this.saving = true;
    this.message = "";
    this._notifyState();
    try {
      for (const language of languages) {
        if (workspace !== this.workspace || !this.isConnected) return false;
        if (languages.length > 1) {
          const current = workspace._readDrafts();
          if (languages.some((name) => current[name] !== drafts[name]))
            return false;
        }
        if (
          workspace.hasUnsavedChanges(language) &&
          !(await this._saveLanguage(workspace, api, language))
        )
          return false;
      }
      return true;
    } catch (error) {
      this.message = `Save failed: ${error.message}`;
      return false;
    } finally {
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
      api.site &&
      !workspace.sourceData.overrides[language] &&
      snapshot.override !== false &&
      !(await this._replacementPrompt(language, true))
    )
      return false;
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
    const dirty =
      !!workspace && workspace.hasUnsavedChanges(this.selectedLanguage);
    return html`
      <div class="st muted draft-status" role="status">
        ${this.message || (this.dirty ? "Unsaved code changes" : "No unsaved changes")}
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
        ?disabled=${!dirty || this._targetControlsDisabled}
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
        ?disabled=${!dirty || !this._canSave || this._targetControlsDisabled}
        @click=${() => this.save()}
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
    this._finishReplacement("cancel");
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
    return html`
      ${this._target ? this._renderTargetControls() : nothing}
      ${
        this._target !== "user" &&
        this.workspace &&
        this.workspace._sourceLoaded
          ? html`<p class="scope-note">
              ${this.workspace.sourceData.overrides[this.selectedLanguage] ? this.t.replacing : this.t.inherited}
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
              ?disabled=${target === "user" || this._targetControlsDisabled || !this.workspace || !this.workspace._sourceLoaded}
              @click=${() => this._copyAccountCode()}
            >
              ${this.t.copyAccount}
            </button>
            <button
              class="hax-ui-btn"
              type="button"
              ?disabled=${target === "user" || this._targetControlsDisabled || !this.workspace || !this.workspace._sourceLoaded}
              @click=${() => this._replacementPrompt(this.selectedLanguage)}
            >
              ${this.t.createReplacement}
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
      <div
        class="popup-layer ${this.externalActions ? "panel-popup-layer" : ""}"
        ?data-open=${this._popupOpen}
      >
        ${this._renderTargetDialog()}
        <dialog
          class="history-dialog override-dialog"
          aria-labelledby="override-title"
          @cancel=${(event) => {
            event.preventDefault();
            this._finishReplacement("cancel");
          }}
          @keydown=${(event) => {
            if (event.key !== "Escape") return;
            event.preventDefault();
            event.stopPropagation();
            this._finishReplacement("cancel");
          }}
        >
          <div class="override-content">
            <h3 id="override-title">${this.t.overrideTitle}</h3>
            <p>
              ${this.activeAPI && this.activeAPI.site ? this.activeAPI.site.title : ""}
              · ${this._overrideLanguage === "css" ? "CSS" : "JavaScript"}
            </p>
            <p>${this.t.overrideWarning}</p>
            ${this._overrideSaving ? nothing : html`<p>${this.t.emptyWarning}</p>`}
            <div class="panel-actions">
              <button
                class="hax-ui-btn ghost"
                type="button"
                autofocus
                @click=${() => this._finishReplacement("cancel")}
              >
                ${this.t.cancel}
              </button>
              <button
                class="hax-ui-btn primary"
                type="button"
                @click=${() => this._finishReplacement(this._overrideSaving ? "save" : "empty")}
              >
                ${this._overrideSaving ? this.t.saveReplacement : this.t.startEmpty}
              </button>
            </div>
          </div>
        </dialog>
      </div>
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
