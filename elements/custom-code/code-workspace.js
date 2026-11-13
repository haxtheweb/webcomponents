/**
 * Copyright 2026 cjh6976-prog, Brandon Park, The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { adminConfirm } from "@haxtheweb/haxcms-elements/lib/core/admin/haxcms-admin-confirm.js";
import { haxUiStyles } from "./lib/hax-ui-styles.js";
import { html, css } from "lit";
import { keyed } from "lit/directives/keyed.js";
import { DDD } from "@haxtheweb/d-d-d/d-d-d.js";
import { DDDVariables } from "@haxtheweb/d-d-d/lib/DDDStyles.js";
import { validateJavaScript } from "./lib/dist/validate-javascript.js";
import { validateCSS } from "./lib/dist/validate-css.js";
import { createPreviewDocument } from "./lib/create-preview-document.js";

/** Layout for persistent code editors and the isolated sample site. */
export class CodeWorkspace extends DDD {
  static get properties() {
    return {
      ...super.properties,
      _previewDocument: { state: true },
      _previewError: { state: true },
      _runtimeError: { state: true },
      _previewStale: { state: true },
      _validationMessages: { state: true },
      selectedLanguage: { type: String },
      api: { attribute: false },
      _historyNotice: { state: true },
      _savedDrafts: { state: true },
    };
  }

  constructor() {
    super();
    this.selectedLanguage = "javascript";
    this._validationMessages = {};
    this._validationTimers = {};
    this._drafts = { javascript: "", css: "" };
    this._editedLanguages = new Set();
    this._previewRun = 0;
    this._historyNotice = "";
    this._savedDrafts = { javascript: "", css: "" };
    this._sourceLoaded = false;
  }

  connectedCallback() {
    super.connectedCallback();
    this._onEditorChange ||= this._scheduleValidation.bind(this);
    // code-editor emits a non-bubbling value-changed event.
    this.addEventListener("value-changed", this._onEditorChange, true);
    this._onPreviewMessage ||= this._handlePreviewMessage.bind(this);
    globalThis.addEventListener("message", this._onPreviewMessage);
    this._notifyPreviewState();
    this._loadPreview();
  }

  disconnectedCallback() {
    Object.values(this._validationTimers).forEach(clearTimeout);
    this.removeEventListener("value-changed", this._onEditorChange, true);
    globalThis.removeEventListener("message", this._onPreviewMessage);
    this._previewRun++;
    super.disconnectedCallback();

    if (this._previewController) {
      this._previewController.abort();
    }
  }

  /** Validate the selected language before saving without modifying its draft. */
  validateDraft(language = this.selectedLanguage) {
    if (language !== "javascript" && language !== "css") return false;
    clearTimeout(this._validationTimers[language]);
    delete this._validationTimers[language];
    const editor = this.querySelector(`code-editor[language="${language}"]`);
    if (!editor) return true;
    const validator = language === "css" ? validateCSS : validateJavaScript;
    const result = validator(editor.value ?? "");
    this._validationMessages = {
      ...this._validationMessages,
      [language]: result.message,
    };
    this.dispatchEvent(
      new CustomEvent("code-validation", {
        detail: { language, ...result },
        bubbles: true,
        composed: true,
      }),
    );
    this._updatePreview();
    this._notifyPreviewState();
    return result.valid;
  }

  validateJavaScriptDraft() {
    return this.validateDraft("javascript");
  }

  /** Called with the exact submitted snapshot after persistence succeeds. */
  markSaved(language, code) {
    if (language !== "javascript" && language !== "css") return;
    this._savedDrafts = { ...this._savedDrafts, [language]: code };
    this._historyNotice = `${language === "css" ? "CSS" : "JavaScript"} saved as a new version.`;
    this._notifyPreviewState();
  }

  hasUnsavedChanges(language = this.selectedLanguage) {
    const editor = this.querySelector(`code-editor[language="${language}"]`);
    return (editor ? (editor.value ?? "") : "") !== this._savedDrafts[language];
  }

  async loadHistoryRevision(language, revision) {
    if (
      !["javascript", "css"].includes(language) ||
      !revision ||
      typeof revision.code !== "string"
    )
      return false;
    const editor = this.querySelector(`code-editor[language="${language}"]`);
    if (!editor) return false;
    const current = editor.value ?? "";
    if (
      current !== revision.code &&
      current !== this._savedDrafts[language] &&
      !(await adminConfirm({
        title: "Replace unsaved draft?",
        message:
          "The selected revision will replace this language's draft. Nothing changes on the server until you save.",
        confirmLabel: "Load revision",
      }))
    )
      return false;

    await this._replaceDraft(language, revision.code);
    this._historyNotice =
      "Version loaded into the editor for validation and live preview. Nothing has been saved.";
    return true;
  }

  /** Restore the selected draft to its last successful save, without writing. */
  async discardDraft(language = this.selectedLanguage) {
    if (
      !["javascript", "css"].includes(language) ||
      !this.hasUnsavedChanges(language)
    )
      return false;
    await this._replaceDraft(language, this._savedDrafts[language]);
    this._historyNotice = `${language === "css" ? "CSS" : "JavaScript"} draft discarded. Restored the last saved version.`;
    return true;
  }

  async _replaceDraft(language, code) {
    const editor = this.querySelector(`code-editor[language="${language}"]`);
    if (!editor) return;
    this._editedLanguages.add(language);
    const update = this._writeEditorSource(editor, code);
    this._scheduleValidation({ composedPath: () => [editor] });
    await update;
  }

  async _writeEditorSource(editor, code) {
    // editorValue parses source as HTML and its slotted-content path trims
    // whitespace. Keep source out of both paths; use the editor's text model.
    editor.value = code;
    await editor.updateComplete;
    if (editor.value !== code) return;
    // Typing updates the iframe model without updating monaco-element.value.
    // Reapplying that cached value must explicitly notify the iframe, since
    // Lit sees no change.
    const monaco =
      editor.shadowRoot && editor.shadowRoot.querySelector("#codeeditor");
    if (monaco) {
      if (monaco.value === code) {
        monaco.monacoValueChanged(code);
      } else {
        monaco.value = code;
      }
      await monaco.updateComplete;
    }
  }

  /** Focus the selected language control after authentication or navigation. */
  async focusLanguage() {
    await this.updateComplete;
    const button = this.shadowRoot.querySelector(
      ".language-toggle button.active",
    );
    if (button) button.focus();
  }

  _setLanguage(language) {
    this.selectedLanguage = language;
    this._notifyPreviewState();
    this.dispatchEvent(
      new CustomEvent("language-change", {
        detail: { language },
        bubbles: true,
        composed: true,
      }),
    );
  }

  _scheduleValidation(event) {
    for (const language of ["javascript", "css"]) {
      const editor = this.querySelector(`code-editor[language="${language}"]`);
      if (!editor || !event.composedPath().includes(editor)) continue;
      const value = editor.value ?? "";
      if (this._drafts[language] === value) continue;
      this._drafts[language] = value;
      this._editedLanguages.add(language);
      this._previewStale = true;
      this._notifyPreviewState();
      clearTimeout(this._validationTimers[language]);
      const label = language === "css" ? "CSS" : "JavaScript";
      this._validationMessages = {
        ...this._validationMessages,
        [language]: `Checking ${label}…`,
      };
      this.dispatchEvent(
        new CustomEvent("code-validation", {
          detail: {
            language,
            valid: false,
            pending: true,
            message: `Checking ${label}…`,
          },
          bubbles: true,
          composed: true,
        }),
      );
      this._validationTimers[language] = setTimeout(
        () => this.validateDraft(language),
        750,
      );
    }
  }

  _validateEditors() {
    this.validateDraft("javascript");
    this.validateDraft("css");
  }

  _readDrafts() {
    return Object.fromEntries(
      ["javascript", "css"].map((language) => {
        const editor = this.querySelector(
          `code-editor[language="${language}"]`,
        );
        return [
          language,
          editor ? (editor.value ?? "") : this._drafts[language],
        ];
      }),
    );
  }

  _updatePreview() {
    if (!this._fixture || Object.keys(this._validationTimers).length) return;
    const drafts = this._readDrafts();
    if (
      !validateJavaScript(drafts.javascript).valid ||
      !validateCSS(drafts.css).valid
    ) {
      this._previewStale = true;
      this._notifyPreviewState();
      return;
    }
    const snapshot = JSON.stringify(drafts);
    if (snapshot === this._appliedDrafts) {
      this._previewStale = false;
      this._notifyPreviewState();
      return;
    }
    this._previewRun++;
    this._runtimeError = "";
    this._previewReady = false;
    this._previewDocument = createPreviewDocument(
      this._fixture.markup,
      `${DDDVariables.cssText}\n${this._fixture.stylesheet}`,
      this._fixture.url,
      drafts,
      this._previewRun,
      this._fixture.components,
    );
    this._appliedDrafts = snapshot;
    this._previewStale = false;
    this._notifyPreviewState();
  }

  /** Whether the current sample finished without an observed runtime error. */
  get canSavePreview() {
    return (
      !!this._previewReady &&
      !this._runtimeError &&
      !this._previewError &&
      !this._previewStale &&
      this._appliedDrafts === JSON.stringify(this._readDrafts())
    );
  }

  /** Syntax checks gate saves; the isolated sample is advisory. */
  canSaveDraft(language = this.selectedLanguage) {
    if (!this._sourceLoaded || !["javascript", "css"].includes(language))
      return false;
    const validate = language === "css" ? validateCSS : validateJavaScript;
    return validate(this._readDrafts()[language]).valid;
  }

  _notifyPreviewState() {
    this.dispatchEvent(
      new CustomEvent("preview-state", {
        detail: {
          canSave: this.canSaveDraft(),
          message:
            this._runtimeError ||
            this._previewError ||
            "Waiting for the current draft preview to run.",
        },
        bubbles: true,
        composed: true,
      }),
    );
  }

  _handlePreviewMessage(event) {
    const frame = this.shadowRoot.querySelector("iframe");
    const data = event.data;
    if (!frame || event.source !== frame.contentWindow || !data) return;
    if (data.runId !== this._previewRun) return;
    if (data.type === "preview-ready") {
      this._previewReady = true;
    } else if (
      data.type === "preview-error" &&
      typeof data.message === "string"
    ) {
      this._runtimeError = `Preview runtime error: ${data.message.slice(0, 2000)}`;
    } else {
      return;
    }
    this._notifyPreviewState();
  }

  async _loadPreview() {
    if (this._previewController) this._previewController.abort();
    const controller = new AbortController();
    this._previewController = controller;
    this._previewError = "";

    // Source loading and sample loading are independent: a broken sample
    // must not prevent inspecting or saving valid code.
    const savedTask = this._loadSavedCode(controller);

    try {
      const fixtureUrl = new URL("./preview/preview.html", import.meta.url);
      const urls = [
        fixtureUrl,
        new URL("preview.css", fixtureUrl),
        new URL("../lib/dist/preview-components.js", fixtureUrl),
      ];
      const [markup, stylesheet, components] = await Promise.all(
        urls.map(async (url) => {
          const response = await globalThis.fetch(url, {
            signal: controller.signal,
            cache: "no-store",
          });
          if (!response.ok)
            throw new Error(`Preview asset returned HTTP ${response.status}.`);
          return response.text();
        }),
      );
      if (controller.signal.aborted || this._previewController !== controller)
        return;

      this._fixture = { markup, stylesheet, components, url: fixtureUrl.href };
      this._updatePreview();
    } catch (error) {
      if (
        !controller.signal.aborted &&
        this._previewController === controller
      ) {
        this._previewError = error.message || "Unable to load the sample site.";
        this._notifyPreviewState();
      }
    }
    await savedTask;
  }

  async _loadSavedCode(controller) {
    this._sourceLoaded = false;
    try {
      const { javascript, css } = await this.api.source(controller.signal);
      if (controller.signal.aborted || this._previewController !== controller)
        return;
      this._savedDrafts = { javascript, css };
      // Initialize from saved files, without overwriting typing during loading.
      for (const [language, code] of Object.entries({ javascript, css })) {
        if (controller.signal.aborted || this._previewController !== controller)
          return;
        const editor = this.querySelector(
          `code-editor[language="${language}"]`,
        );
        if (this._editedLanguages.has(language) || (editor && editor.value))
          continue;
        this._drafts[language] = code;
        if (editor) await this._writeEditorSource(editor, code);
      }
      if (controller.signal.aborted || this._previewController !== controller)
        return;
      this._sourceLoaded = true;
      this._validateEditors();
    } catch (error) {
      if (
        !controller.signal.aborted &&
        this._previewController === controller
      ) {
        this._previewError = error.message || "Unable to load saved code.";
        this._notifyPreviewState();
      }
    }
  }

  // prettier-ignore
  static get styles() {
    return [super.styles, haxUiStyles,
    css`
      :host {
        display: block;
        font-family: var(--hax-ui-admin-font-family);
        color: var(--hax-ui-text);
      }

      .workspace {
        display: grid;
        grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
        gap: var(--ddd-spacing-4);
        margin-top: 0;
      }

      .editor-section, .preview-section, .preview-status {
        min-width: 0;
        border: 1px solid var(--hax-ui-line);
        border-radius: var(--ddd-radius-sm);
        overflow: hidden;
      }

      .heading {
        padding: var(--ddd-spacing-3) var(--ddd-spacing-4);
        background: var(--hax-ui-content-group);
        color: var(--hax-ui-text);
        border-bottom: 1px solid var(--hax-ui-line);
      }

      .editor-controls {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: var(--ddd-spacing-4);
        flex-wrap: wrap;
        padding: var(--ddd-spacing-2) var(--ddd-spacing-3);
      }

      .language-toggle {
        display: inline-grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        width: calc(2 * var(--ddd-spacing-24));
        max-width: 100%;
        border: 1px solid var(--hax-ui-line-strong);
        border-radius: var(--ddd-radius-xs);
        overflow: hidden;
      }

      .language-toggle button {
        box-sizing: border-box;
        min-width: 0;
        font: inherit;
        font-size: 13px;
        font-weight: var(--ddd-font-weight-regular, 400);
        line-height: var(--ddd-lh-120);
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: var(--ddd-spacing-1);
        height: calc(var(--hax-ui-row-height) - 2px);
        padding: 0 10px;
        border: 0;
        border-right: 1px solid var(--hax-ui-line-strong);
        background: transparent;
        color: var(--panel-text);
      }

      .language-toggle button:last-child {
        border-right: 0;
      }

      .language-toggle button.active {
        background: var(--hax-ui-accent-soft);
        box-shadow: inset 0 -3px 0 var(--hax-ui-accent-strong);
        font-weight: var(--ddd-font-weight-bold);
      }

      .language-toggle button:not(.active):hover {
        background: var(--hax-ui-hover);
      }

      .language-toggle button:focus-visible {
        outline: var(--hax-ui-focus-width) solid var(--hax-ui-focus);
        outline-offset: -3px;
      }

      .change-dot {
        display: inline-block;
        flex: none;
        width: var(--ddd-spacing-2);
        height: var(--ddd-spacing-2);
        border-radius: var(--ddd-radius-circle);
        background: var(--ddd-theme-default-skyBlue);
      }

      .history-notice {
        grid-column: 1 / -1;
        margin: 0;
        overflow-wrap: anywhere;
        font-size: var(--ddd-font-size-5xs);
      }

      .preview-section {
        border-color: var(--hax-ui-line);
        background: var(--hax-ui-surface);
      }

      .preview-canvas {
        padding: var(--ddd-spacing-4);
        background: light-dark(var(--ddd-theme-default-slateMaxLight), var(--ddd-theme-default-slateGray));
      }

      .preview-window {
        border: 1px solid var(--hax-ui-line);
        border-radius: var(--ddd-radius-sm);
        overflow: hidden;
        box-shadow: var(--ddd-boxShadow-sm);
      }

      .preview-toolbar {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: var(--ddd-spacing-2);
        padding: var(--ddd-spacing-2) var(--ddd-spacing-3);
        background: light-dark(var(--ddd-theme-default-limestoneMaxLight), var(--ddd-theme-default-nittanyNavy));
        color: var(--hax-ui-text);
        border-bottom: 1px solid light-dark(var(--ddd-theme-default-limestoneLight), color-mix(in srgb, var(--ddd-theme-default-white) 18%, transparent));
        font-family: var(--hax-ui-admin-font-family);
        font-size: var(--ddd-font-size-5xs);
      }

      .preview-badge {
        padding: var(--ddd-spacing-1) var(--ddd-spacing-2);
        border-radius: var(--ddd-radius-xs);
        background: light-dark(var(--ddd-theme-default-slateLight), var(--ddd-theme-default-slateGray));
        font-weight: var(--ddd-font-weight-bold);
      }

      .validation-status, .preview-draft-status, .preview-runtime-status {
        grid-column: 1 / -1;
        margin: 0;
        padding: var(--ddd-spacing-4);
        overflow-wrap: anywhere;
        font-size: var(--ddd-font-size-5xs);
      }

      .editor-title, .preview-title {
        margin: 0;
        font-family: var(--hax-ui-admin-font-family);
        font-size: var(--ddd-font-size-4xs);
        font-weight: var(--ddd-font-weight-bold);
        line-height: var(--ddd-lh-150);
      }

      .editor-description, .preview-description {
        margin: var(--ddd-spacing-1) 0 0;
        font-family: var(--hax-ui-admin-font-family);
        font-size: var(--ddd-font-size-5xs);
        line-height: var(--ddd-lh-150);
      }

      .editor, iframe {
        height: clamp(320px, 48vh, 620px);
      }

      ::slotted(code-editor) {
        display: flex;
        height: 100%;
        min-width: 0;
        margin: 0;
      }

      ::slotted([hidden]) {
        display: none !important;
      }

      iframe {
        display: block;
        width: 100%;
        border: 0;
        background: light-dark(var(--ddd-theme-default-white), var(--ddd-theme-default-coalyGray));
      }

      @media (max-width: 768px) {
        .workspace {
          grid-template-columns: minmax(0, 1fr);
        }
      }
    `];
  }

  render() {
    const changedLanguages = ["javascript", "css"].filter((language) =>
      this.hasUnsavedChanges(language),
    );
    return html`
      <div class="workspace">
        <div class="editor-section" aria-labelledby="editor-heading">
          <div class="heading">
            <h3 class="editor-title" id="editor-heading">Code editor</h3>
            <p class="editor-description">
              JavaScript and CSS drafts are kept separately.
            </p>
          </div>
          <div class="editor-controls">
            <div
              class="language-toggle"
              role="group"
              aria-label="Code language"
            >
              ${["javascript", "css"].map(
                (language) =>
                  html` <button
                    type="button"
                    class=${this.selectedLanguage === language ? "active" : ""}
                    aria-pressed=${this.selectedLanguage === language ? "true" : "false"}
                    @click=${() => this._setLanguage(language)}
                  >
                    ${language === "css" ? "CSS" : "JavaScript"}
                    ${changedLanguages.includes(language) ? html`<span class="change-dot" role="img" aria-label="Unsaved changes"></span>` : ""}
                  </button>`,
              )}
            </div>
          </div>
          <div class="editor">
            <slot
              class="editor-slot"
              @slotchange=${this._validateEditors}
            ></slot>
          </div>
        </div>
        <div class="preview-section" aria-labelledby="preview-heading">
          <div class="heading">
            <h3 class="preview-title" id="preview-heading">Site preview</h3>
            <p class="preview-description">
              Draft preview · Changes appear automatically after validation.
              Save keeps them for your site.
            </p>
            <p
              class="preview-status"
              role="status"
              ?hidden=${!!this._previewDocument && !this._previewError}
            >
              ${this._previewError || "Loading sample site…"}
            </p>
          </div>
          <div class="preview-canvas">
            <div class="preview-window">
              <div class="preview-toolbar">
                <span class="preview-site-label"
                  >Learning studio · Sample site</span
                >
                <span class="preview-badge">Live preview</span>
              </div>
              ${keyed(
                this._previewRun,
                html`<iframe
                  class="preview-frame"
                  title="Sample Learning studio site preview"
                  srcdoc=${this._previewDocument || ""}
                  sandbox="allow-scripts"
                ></iframe>`,
              )}
            </div>
          </div>
        </div>
        <p class="history-notice" role="status" ?hidden=${!this._historyNotice}>
          ${this._historyNotice}
        </p>
        <p
          class="preview-draft-status"
          role="status"
          ?hidden=${!this._previewStale}
        >
          Showing the previous preview while the current draft is pending or
          invalid.
        </p>
        <p
          class="preview-runtime-status"
          role="status"
          ?hidden=${!this._runtimeError}
        >
          ${this._runtimeError} Sample runtime errors do not block saving valid
          syntax. Site scripts and network access may be unavailable in this
          isolated preview.
        </p>
        <p role="status" aria-live="polite" class="validation-status">
          ${this._validationMessages[this.selectedLanguage] || ""}
        </p>
      </div>
    `;
  }
}

globalThis.customElements.define("code-workspace", CodeWorkspace);
