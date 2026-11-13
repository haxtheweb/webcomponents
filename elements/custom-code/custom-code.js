/**
 * Copyright 2026 cjh6976-prog, Brandon Park, The Pennsylvania State University
 * @license Apache-2.0
 */
import { html, css, nothing } from "lit";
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
    return this.shadowRoot && this.shadowRoot.querySelector("code-workspace");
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
    for (const language of ["javascript", "css"])
      await this.workspace.discardDraft(language);
    this._notifyState();
  }
  _authenticate() {
    if (this.api.hasAuthorization()) return Promise.resolve(true);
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
    if (resolve) resolve(success && this.api.hasAuthorization());
    this._focusAction("save");
  }
  /** Save the selected snapshot. Authorization failures preserve both drafts. */
  async save(language = this.selectedLanguage) {
    const workspace = this.workspace;
    if (this.saving || !workspace || !workspace.hasUnsavedChanges(language))
      return false;
    if (!workspace.validateDraft(language) || !workspace.canSaveDraft(language))
      return false;
    const snapshot = { language, code: workspace._readDrafts()[language] };
    this.saving = true;
    this.message = "";
    this._notifyState();
    try {
      if (!(await this._authenticate())) return false;
      const result = await this.api.save(snapshot, () => this._authenticate());
      if (!result || !this.isConnected) return false;
      workspace.markSaved(language, snapshot.code);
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
    for (const language of ["javascript", "css"]) {
      if (
        this.workspace &&
        this.workspace.hasUnsavedChanges(language) &&
        !(await this.save(language))
      )
        return false;
    }
    return !this.dirty;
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
    if (this.workspace) this.workspace._persistDrafts();
    this._finishAuthentication(false);
    if (this.api) this.api.dispose();
    super.disconnectedCallback();
  }
  render() {
    return html`
      <code-workspace
        .api=${this.api}
        .selectedLanguage=${this.selectedLanguage}
        @language-change=${this._languageChanged}
        @preview-state=${this._previewState}
      >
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
      </code-workspace>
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
                .api=${this.api}
                .language=${this.selectedLanguage}
                @load-code-revision=${this._loadRevision}
              ></code-history>`
            : ""
        }
      </dialog>
      <authentication-prompt
        .authorization=${this.api}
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
