/**
 * Copyright 2026 cjh6976-prog, Brandon Park, The Pennsylvania State University
 * @license Apache-2.0
 */
import { html, css, nothing } from "lit";
import { keyed } from "lit/directives/keyed.js";
import { adminConfirm } from "@haxtheweb/haxcms-elements/lib/core/admin/haxcms-admin-confirm.js";
import { DDD } from "@haxtheweb/d-d-d/d-d-d.js";
import { I18NMixin } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";
import {
  HaxUiAdminStyles,
  HaxUiAdminIcons,
  HaxUiDialogTitlebarStyles,
} from "@haxtheweb/d-d-d/lib/HaxUiAdminStyles.js";
import "@haxtheweb/simple-icon/lib/simple-icon-lite.js";
import "@haxtheweb/code-editor/code-editor.js";
import "./code-workspace.js";
import "@haxtheweb/haxcms-elements/lib/core/haxcms-language-picker.js";
import "./code-history.js";
import "./authentication-prompt.js";

/** Global code editing content for the existing HAX system settings shell.
 * @element custom-code
 * @fires custom-code-state - Dirty/saving state for the shell's leave guard.
 * @fires custom-code-focus-action - Restore focus to actions hosted by the shell.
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
      selectedLanguage: { state: true },
      saving: { state: true },
      message: { state: true },
      _historyOpen: { state: true },
      _canSave: { state: true },
      _revision: { state: true },
      _target: { state: true },
      _sites: { state: true },
      _siteError: { state: true },
      _contexts: { state: true },
      _overrideLanguage: { state: true },
    };
  }
  constructor() {
    super();
    this.username = "";
    this.externalActions = false;
    this.selectedLanguage = "javascript";
    this.saving = false;
    this.message = "";
    this._canSave = false;
    this._historyOpen = false;
    this._target = "user";
    this._sites = [];
    this._pickerRegistry = {};
    this._contexts = [];
    this._siteError = "";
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
      inherited: "This language currently uses your account-wide code.",
      replacing: "This language replaces your account-wide code for this site.",
      createReplacement: "Create site replacement",
      siteCodeOptions: "Site code options",
      copyAccount: "Copy account code",
      overrideTitle: "Replace account-wide code for this site?",
      overrideWarning:
        "Saving a site replacement stops this site from loading your account-wide code for this language, including future account-wide updates. Your other sites are unchanged. You can copy the account code into this draft first and edit it before saving.",
      emptyWarning:
        "Starting with an empty draft clears this language’s current draft text. Nothing is saved until you choose Save.",
      copyAndReview: "Copy account code and review",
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

        code-workspace[hidden] {
          display: none !important;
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
    return (
      this.shadowRoot &&
      Array.from(this.shadowRoot.querySelectorAll("code-workspace")).find(
        (workspace) => workspace.dataset.target === this._target,
      )
    );
  }
  /** True when either language differs from its last successful save. */
  get dirty() {
    return (
      !!this.shadowRoot &&
      Array.from(this.shadowRoot.querySelectorAll("code-workspace")).some(
        (workspace) =>
          ["javascript", "css"].some((language) =>
            workspace.hasUnsavedChanges(language),
          ),
      )
    );
  }
  willUpdate(changed) {
    if (changed.has("api") && this.api) {
      this._contexts = [{ key: "user", api: this.api }];
      this._target = "user";
    }
  }

  updated(changed) {
    if (changed.has("api") && this.api && typeof this.api.sites === "function")
      this._loadSites();
  }

  get activeAPI() {
    const context = this._contexts.find((entry) => entry.key === this._target);
    return context ? context.api : this.api;
  }

  async _loadSites() {
    const api = this.api;
    try {
      const result = await api.sites();
      if (!this.isConnected || api !== this.api) return;
      this._sites = result.sites;
      this._siteOperations = result.operations;
    } catch (error) {
      if (this.isConnected && api === this.api) this._siteError = error.message;
    }
  }

  async _selectTarget(key) {
    if (this.saving) return;
    for (const workspace of this.shadowRoot.querySelectorAll("code-workspace"))
      workspace._persistDrafts();
    if (key !== "user" && !this._contexts.some((entry) => entry.key === key)) {
      const site = this._sites.find((entry) => entry.key === key);
      if (!site) return;
      this._contexts = [
        ...this._contexts,
        { key, api: this.api.forSite(site, this._siteOperations) },
      ];
    }
    this._target = key;
    this.message = "";
    this._canSave = false;
    await this.updateComplete;
    if (this.workspace) {
      this.workspace._notifyPreviewState();
      this.workspace._scheduleCSSLayout();
    }
    this._notifyState();
  }

  async _copyAccountCode(language = this.selectedLanguage) {
    const workspace = this.workspace;
    if (!workspace || !workspace._sourceLoaded) return;
    if (
      workspace.hasUnsavedChanges(language) &&
      !(await adminConfirm({
        title: "Replace this unsaved draft?",
        message:
          "Copying account code replaces this language's current draft. Nothing is saved until you choose Save.",
        confirmLabel: this.t.copyAccount,
      }))
    )
      return;
    try {
      const current = await this.activeAPI.source();
      workspace.sourceData.account = current.account;
      await workspace.copyAccountCode(language);
      this._notifyState();
    } catch (error) {
      this.message = `Copy failed: ${error.message}`;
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
    await this.updateComplete;
    this.shadowRoot.querySelector(".override-dialog").showModal();
    return result;
  }

  async _finishReplacement(action) {
    const resolve = this._overrideResolve;
    this._overrideResolve = null;
    const language = this._overrideLanguage;
    const dialog = this.shadowRoot.querySelector(".override-dialog");
    if (dialog && dialog.open) dialog.close();
    if (action === "copy") await this._copyAccountCode(language);
    if (action === "empty") {
      this.workspace._pendingOverrides ||= new Set();
      this.workspace._pendingOverrides.add(language);
      await this.workspace._replaceDraft(language, "");
      this.workspace._notifyPreviewState();
    }
    if (resolve) resolve(action === "save");
    this._focusAction("save");
  }

  _notifyState() {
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
    if (event.currentTarget === this.workspace)
      this._canSave = event.detail.canSave;
    this._notifyState();
  }
  _languageChanged(event) {
    this.selectedLanguage = event.detail.language;
    this._notifyState();
  }
  /** Clear both drafts through the workspace; never writes to the server. */
  async discard() {
    if (this.saving || !this.workspace) return;
    for (const workspace of this.shadowRoot.querySelectorAll("code-workspace"))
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
    this._focusAction("save");
  }
  /** Save the selected snapshot. Authorization failures preserve both drafts. */
  async save(language = this.selectedLanguage) {
    const workspace = this.workspace;
    if (this.saving || !workspace || !workspace.hasUnsavedChanges(language))
      return false;
    if (!workspace.validateDraft(language) || !workspace.canSaveDraft(language))
      return false;
    const snapshot = {
      language,
      code: workspace._readDrafts()[language],
      ...(this._target !== "user" &&
      workspace._restoredOverrides &&
      workspace._restoredOverrides[language] === false
        ? { override: false }
        : {}),
    };
    this.saving = true;
    this.message = "";
    this._notifyState();
    try {
      if (
        this._target !== "user" &&
        !workspace.sourceData.overrides[language] &&
        snapshot.override !== false &&
        !(await this._replacementPrompt(language, true))
      )
        return false;
      if (!(await this._authenticate())) return false;
      const result = await this.activeAPI.save(snapshot, () =>
        this._authenticate(),
      );
      if (!result || !this.isConnected) return false;
      workspace.markSaved(language, snapshot.code);
      if (this._target !== "user")
        workspace.sourceData.overrides[language] = snapshot.override !== false;
      this.message = `${language === "css" ? "CSS" : "JavaScript"} saved.`;
      return true;
    } catch (error) {
      this.message = `Save failed: ${error.message}`;
      return false;
    } finally {
      this.saving = false;
      this._notifyState();
    }
  }
  /** Used by the system settings Save-and-leave action. New typing stays dirty. */
  async saveAll() {
    for (const context of this._contexts) {
      await this._selectTarget(context.key);
      if (!(await this._saveActiveLanguages())) return false;
    }
    return !this.dirty;
  }
  async _saveActiveLanguages() {
    for (const language of ["javascript", "css"]) {
      if (
        this.workspace &&
        this.workspace.hasUnsavedChanges(language) &&
        !(await this.save(language))
      )
        return false;
    }
    return true;
  }
  async _openHistory() {
    this._historyOpen = true;
    await this.updateComplete;
    this.shadowRoot.querySelector(".history-dialog").showModal();
  }
  _closeHistory() {
    const dialog = this.shadowRoot.querySelector(".history-dialog");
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
        @click=${() => this._openHistory()}
      >
        ${this.t.history}
      </button>
      <button
        class="hax-ui-btn ghost"
        type="button"
        ?disabled=${!dirty || this.saving}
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
        ?disabled=${!dirty || !this._canSave || this.saving}
        @click=${() => this.save()}
      >
        ${this.saving ? this.t.saving : this.t.save}
      </button>
    `;
  }
  disconnectedCallback() {
    for (const workspace of this.shadowRoot.querySelectorAll("code-workspace"))
      workspace._persistDrafts();
    this._finishReplacement("cancel");
    this._finishAuthentication(false);
    if (this.api) this.api.dispose();
    super.disconnectedCallback();
  }
  render() {
    return html`
      <div class="scope-controls">
        <haxcms-language-picker
          class="scope-picker"
          label=${this.t.scope}
          placeholder=${this.t.scope}
          .registry=${this._pickerRegistry}
          .options=${[
            { value: "user", label: this.t.allSites },
            ...(this._sites.length
              ? [{ value: "site", label: this.t.oneSite }]
              : []),
          ]}
          .value=${this._target === "user" ? "user" : "site"}
          ?disabled=${this.saving || !!this._overrideResolve}
          @value-changed=${(event) => {
            event.stopPropagation();
            if (event.detail.value === "user") this._selectTarget("user");
            else if (this._sites.length && this._target === "user")
              this._selectTarget(this._sites[0].key);
          }}
        ></haxcms-language-picker>
        ${
          this._target !== "user"
            ? html` <haxcms-language-picker
                class="site-picker"
                label=${this.t.site}
                placeholder=${this.t.selectSite}
                .registry=${this._pickerRegistry}
                .options=${this._sites.map((site) => ({ value: site.key, label: site.title }))}
                .value=${this._target}
                ?disabled=${this.saving || !!this._overrideResolve}
                @value-changed=${(event) => {
                  event.stopPropagation();
                  this._selectTarget(event.detail.value);
                }}
              ></haxcms-language-picker>`
            : nothing
        }
      </div>
      ${this._siteError ? html`<p role="status">${this._siteError}</p>` : nothing}
      ${
        this._target !== "user" &&
        this.workspace &&
        this.workspace._sourceLoaded
          ? html`<p class="scope-note">
              ${this.workspace.sourceData.overrides[this.selectedLanguage] ? this.t.replacing : this.t.inherited}
            </p>`
          : nothing
      }
      ${this._contexts.map((context) =>
        keyed(
          context.key,
          html`<code-workspace
            data-target=${context.key}
            ?hidden=${context.key !== this._target}
            .api=${context.api}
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
                ?disabled=${context.key === "user" || this.saving || !this.workspace || !this.workspace._sourceLoaded}
                @click=${() => this._copyAccountCode()}
              >
                ${this.t.copyAccount}
              </button>
              <button
                class="hax-ui-btn"
                type="button"
                ?disabled=${context.key === "user" || this.saving || !this.workspace || !this.workspace._sourceLoaded}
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
        ),
      )}
      ${this.externalActions ? nothing : html`<div class="panel-actions">${this.renderActions()}</div>`}
      <dialog
        class="history-dialog"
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
              >${this.activeAPI.site ? this.activeAPI.site.title : this.t.allSites}</span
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
            @click=${this._closeHistory}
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
      <dialog
        class="history-dialog override-dialog"
        aria-labelledby="override-title"
        @cancel=${(event) => {
          event.preventDefault();
          this._finishReplacement("cancel");
        }}
      >
        <div class="override-content">
          <h3 id="override-title">${this.t.overrideTitle}</h3>
          <p>
            ${this.activeAPI.site ? this.activeAPI.site.title : ""} ·
            ${this._overrideLanguage === "css" ? "CSS" : "JavaScript"}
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
              class="hax-ui-btn ghost"
              type="button"
              @click=${() => this._finishReplacement("copy")}
            >
              ${this.t.copyAndReview}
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
