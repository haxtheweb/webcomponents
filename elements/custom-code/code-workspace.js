/**
 * Copyright 2026 cjh6976-prog, Brandon Park, The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { adminConfirm } from "@haxtheweb/haxcms-elements/lib/core/admin/haxcms-admin-confirm.js";
import { haxUiStyles } from "./lib/hax-ui-styles.js";
import { html, css, nothing } from "lit";
import { keyed } from "lit/directives/keyed.js";
import { DDD } from "@haxtheweb/d-d-d/d-d-d.js";
import { DDDVariables } from "@haxtheweb/d-d-d/lib/DDDStyles.js";
import { validateJavaScript } from "./lib/dist/validate-javascript.js";
import { validateCSS } from "./lib/dist/validate-css.js";
import { createPreviewDocument } from "./lib/create-preview-document.js";
import { previewElements } from "./lib/preview-elements.js";
import "@haxtheweb/haxcms-elements/lib/core/haxcms-language-picker.js";

/** Layout for persistent code editors and the isolated sample site.
 * @slot scope-actions - Optional site-code buttons in the preview controls row.
 */
export class CodeWorkspace extends DDD {
  static get properties() {
    return {
      ...super.properties,
      _previewDocument: { state: true },
      _previewElement: { state: true },
      _showDraftPreview: { state: true },
      _savedPreviewRevision: { state: true },
      _previewError: { state: true },
      _runtimeError: { state: true },
      _layoutNotice: { state: true },
      _previewStale: { state: true },
      _validationMessages: { state: true },
      _broadCSSSelectors: { state: true },
      selectedLanguage: { type: String },
      api: { attribute: false },
      _historyNotice: { state: true },
      _savedDrafts: { state: true },
    };
  }

  constructor() {
    super();
    this.selectedLanguage = "javascript";
    this._previewElement = "all";
    this._showDraftPreview = false;
    this._siteCSSPort = null;
    this._savedPreviewRevision = 0;
    this._previewPickerRegistry = {};
    this._layoutNotice = false;
    this.t = {
      ...this.t,
      previewElement: "Preview element",
      showSamplePreview: "Show sample preview",
      previewHomepage: "Show homepage",
      openSavedSite: "Open saved site",
      homepagePreviewTitle: "Site homepage preview",
      homepagePreviewDescription:
        "Valid CSS edits appear on the homepage as you type. JavaScript comes from the saved site.",
      samplePreviewDescription:
        "Draft changes appear on sample content after validation.",
      broadCSSWarning: "Theme styles may override these selectors:",
      siteSelectorAdvice: "To target content in this theme, try",
      sectionSelectorAdvice:
        "Add a class to the section you want to style, then try",
      checkSavedSite: "Check the saved site to confirm the result.",
      previewAllElements: "All sample elements",
      previewLayoutNotice:
        "Preview layout notice: some resize updates were deferred by the browser.",
    };
    this._validationMessages = {};
    this._broadCSSSelectors = [];
    this._validationTimers = {};
    this._drafts = { javascript: "", css: "" };
    this._editedLanguages = new Set();
    this._previewRun = 0;
    this._historyNotice = "";
    this._savedDrafts = { javascript: "", css: "" };
    this._sourceLoaded = false;
    this._editorFrameObservers = new Set();
    this._cssLayoutFrame = 0;
  }

  connectedCallback() {
    super.connectedCallback();
    this._onEditorChange ||= this._scheduleValidation.bind(this);
    // code-editor emits a non-bubbling value-changed event.
    this.addEventListener("value-changed", this._onEditorChange, true);
    this._onEditorReady ||= this._scheduleCSSLayout.bind(this);
    this.addEventListener("monaco-element-ready", this._onEditorReady);
    this._onPreviewMessage ||= this._handlePreviewMessage.bind(this);
    globalThis.addEventListener("message", this._onPreviewMessage);
    this._clearStoredDrafts();
    this._notifyPreviewState();
    this._loadPreview();
    this._prepareEditorFrames();
  }

  disconnectedCallback() {
    globalThis.cancelAnimationFrame(this._cssLayoutFrame);
    this._cssLayoutFrame = 0;
    this._editorFrameObservers.forEach((observer) => observer.disconnect());
    this._editorFrameObservers.clear();
    Object.values(this._validationTimers).forEach(clearTimeout);
    this.removeEventListener("value-changed", this._onEditorChange, true);
    this.removeEventListener("monaco-element-ready", this._onEditorReady);
    globalThis.removeEventListener("message", this._onPreviewMessage);
    this._closeSiteCSSPort();
    this._previewRun++;
    super.disconnectedCallback();

    if (this._previewController) {
      this._previewController.abort();
    }
  }

  async _prepareEditorFrames() {
    await this.updateComplete;
    for (const editor of this.querySelectorAll("code-editor")) {
      await editor.updateComplete;
      const monaco =
        editor.shadowRoot && editor.shadowRoot.querySelector("#codeeditor");
      if (!monaco) continue;
      await monaco.updateComplete;
      if (!this.isConnected) return;
      const frame = monaco.shadowRoot.querySelector("iframe");
      const doc = frame && frame.contentDocument;
      if (!doc || !doc.body) continue;
      // The shared wrapper appends an outer-document div into its iframe.
      // Monaco's instanceof checks reject that adopted node in some modal
      // lifecycles. Import only the empty mount point into the iframe's realm,
      // before the asynchronous loader constructs the editor or its model.
      const observer = new MutationObserver(() => prepare());
      const prepare = () => {
        const container = doc.getElementById("container");
        if (!container) return;
        if (
          !container.childNodes.length &&
          !(container instanceof doc.defaultView.HTMLElement)
        ) {
          container.replaceWith(doc.importNode(container, true));
        }
        observer.disconnect();
        this._editorFrameObservers.delete(observer);
      };
      this._editorFrameObservers.add(observer);
      observer.observe(doc.body, { childList: true });
      prepare();
    }
  }

  _scheduleCSSLayout() {
    if (this.selectedLanguage !== "css") return;
    globalThis.cancelAnimationFrame(this._cssLayoutFrame);
    // The parent reveals the CSS editor during its Lit update. Measure in
    // the next frame, after that update and before the visible editor paints.
    this._cssLayoutFrame = globalThis.requestAnimationFrame(() => {
      this._cssLayoutFrame = 0;
      if (!this.isConnected || this.selectedLanguage !== "css") return;
      const editor = this.querySelector('code-editor[language="css"]');
      const monaco = editor && editor.shadowRoot.querySelector("#codeeditor");
      const frame = monaco && monaco.shadowRoot.querySelector("iframe");
      if (!frame || !frame.clientWidth || !frame.clientHeight) return;
      const api = frame.contentWindow.monaco;
      if (!api || typeof api.editor.getEditors !== "function") return;
      // Hidden startup caches fallback font widths. Remeasure the visible
      // iframe; preserve Monaco's default gutter options and exact source.
      api.editor.remeasureFonts();
      for (const instance of api.editor.getEditors()) instance.layout();
    });
  }

  // Remove only legacy custom-code draft records. New drafts live in memory;
  // unavailable browser storage must not prevent editing or saving.
  _clearStoredDrafts() {
    for (const name of ["localStorage", "sessionStorage"]) {
      try {
        const storage = globalThis[name];
        for (let index = storage.length - 1; index >= 0; index--) {
          const key = storage.key(index);
          if (key && key.startsWith("hax-custom-code-draft:v1:"))
            storage.removeItem(key);
        }
      } catch {
        // The browser may disable storage entirely.
      }
    }
  }

  async _checkDraftAccount(controller) {
    if (typeof this.api.draftScope !== "function") return;
    const scope = await this.api.draftScope();
    if (
      controller.signal.aborted ||
      this._previewController !== controller ||
      !scope
    )
      return;
    if (
      !scope.isCurrent() ||
      (this._draftAccountKey && this._draftAccountKey !== scope.key)
    )
      throw Object.assign(
        new Error(
          "The HAX account changed. Reopen JS/CSS to load its saved code.",
        ),
        { name: "AbortError" },
      );
    this._draftAccountKey = scope.key;
  }

  /** Validate the selected language before saving without modifying its draft. */
  validateDraft(language = this.selectedLanguage) {
    if (language !== "javascript" && language !== "css") return false;
    clearTimeout(this._validationTimers[language]);
    delete this._validationTimers[language];
    const editor = this.querySelector(`code-editor[language="${language}"]`);
    if (!editor) return true;
    const code = editor.value ?? "";
    const result =
      language === "css"
        ? validateCSS(code, { selectorAdvice: true })
        : validateJavaScript(code);
    if (language === "css") {
      this._broadCSSSelectors = result.broadSelectors || [];
      this._syncSiteCSSPreview();
    }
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
    if (this._pendingOverrides) this._pendingOverrides.delete(language);
    if (this._restoredOverrides) delete this._restoredOverrides[language];
    this._savedDrafts = { ...this._savedDrafts, [language]: code };
    this._historyNotice = `${language === "css" ? "CSS" : "JavaScript"} saved as a new version.`;
    this._notifyPreviewState();
  }

  hasUnsavedChanges(language = this.selectedLanguage) {
    const editor = this.querySelector(`code-editor[language="${language}"]`);
    return (
      !!(this._pendingOverrides && this._pendingOverrides.has(language)) ||
      (editor ? (editor.value ?? "") : "") !== this._savedDrafts[language]
    );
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
    if (this.api.target && typeof revision.override === "boolean") {
      this._restoredOverrides ||= {};
      this._restoredOverrides[language] = revision.override;
      this._pendingOverrides ||= new Set();
      this._pendingOverrides.add(language);
      this._syncSiteCSSPreview();
      this._notifyPreviewState();
    }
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
    if (this._pendingOverrides) this._pendingOverrides.delete(language);
    if (this._restoredOverrides) delete this._restoredOverrides[language];
    await this._replaceDraft(language, this._savedDrafts[language]);
    this._historyNotice = `${language === "css" ? "CSS" : "JavaScript"} draft discarded. Restored the last saved version.`;
    return true;
  }

  async copyAccountCode(language) {
    if (!this._sourceLoaded || !this.sourceData || !this.sourceData.account)
      return;
    this._pendingOverrides ||= new Set();
    this._pendingOverrides.add(language);
    await this._replaceDraft(language, this.sourceData.account[language]);
  }

  async _replaceDraft(language, code) {
    const editor = this.querySelector(`code-editor[language="${language}"]`);
    if (!editor) return;
    this._editedLanguages.add(language);
    const update = this._writeEditorSource(editor, code);
    this._scheduleValidation({ composedPath: () => [editor] });
    await update;
    if (language === "css") this._syncSiteCSSPreview();
    this._updatePreview();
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
    this._scheduleCSSLayout();
  }

  _scheduleValidation(event) {
    for (const language of ["javascript", "css"]) {
      const editor = this.querySelector(`code-editor[language="${language}"]`);
      if (!editor || !event.composedPath().includes(editor)) continue;
      const value = editor.value ?? "";
      if (this._drafts[language] === value) continue;
      this._drafts[language] = value;
      if (this._restoredOverrides) delete this._restoredOverrides[language];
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

  _setPreviewElement(tag) {
    if (
      tag !== "all" &&
      !previewElements.some((element) => element.tag === tag)
    )
      return;
    if (tag === this._previewElement) return;
    this._previewElement = tag;
    this._updatePreview();
  }

  _previewUrl(value) {
    if (!value) return null;
    try {
      const url = new URL(value, globalThis.location.href);
      return url.origin === globalThis.location.origin ? url.href : null;
    } catch {
      return null;
    }
  }

  refreshSavedPreview() {
    this._closeSiteCSSPort();
    this._savedPreviewRevision++;
  }

  _closeSiteCSSPort() {
    if (this._siteCSSPort) this._siteCSSPort.close();
    this._siteCSSPort = null;
  }

  _syncSiteCSSPreview() {
    if (!this._siteCSSPort) return;
    let css = null;
    if (this.hasUnsavedChanges("css")) {
      if (!this._sourceLoaded || this._validationTimers.css) return;
      const restoresInheritance =
        this._restoredOverrides && this._restoredOverrides.css === false;
      css = restoresInheritance
        ? this.sourceData.account.css
        : this._readDrafts().css;
      if (!validateCSS(css).valid) return;
    }
    this._siteCSSPort.postMessage(css);
  }

  _connectSiteCSSPreview(event) {
    const wrapper = this.shadowRoot.querySelector(".saved-preview-frame");
    const inner =
      wrapper &&
      wrapper.contentDocument &&
      wrapper.contentDocument.querySelector("iframe");
    const [port] = event.ports;
    if (
      !inner ||
      !port ||
      event.source !== inner.contentWindow ||
      event.origin !== new URL(inner.src).origin ||
      event.origin === globalThis.location.origin
    )
      return;
    this._closeSiteCSSPort();
    this._siteCSSPort = port;
    this._syncSiteCSSPreview();
  }

  _previewSources(drafts) {
    return Object.fromEntries(
      Object.entries(drafts).map(([language, code]) => [
        language,
        this.sourceData &&
        this.sourceData.account &&
        !this.sourceData.overrides[language] &&
        !this.hasUnsavedChanges(language)
          ? this.sourceData.account[language]
          : code,
      ]),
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
    const sources = this._previewSources(drafts);
    const snapshot = JSON.stringify(sources);
    if (
      snapshot === this._appliedPreviewSources &&
      this._previewElement === this._appliedPreviewElement
    ) {
      this._previewStale = false;
      this._notifyPreviewState();
      return;
    }
    this._previewRun++;
    this._runtimeError = "";
    this._layoutNotice = false;
    this._previewReady = false;
    this._previewDocument = createPreviewDocument(
      this._fixture.markup,
      `${DDDVariables.cssText}\n${this._fixture.stylesheet}`,
      this._fixture.url,
      sources,
      this._previewRun,
      this._fixture.components,
      this._previewElement,
    );
    this._appliedPreviewSources = snapshot;
    this._appliedPreviewElement = this._previewElement;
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
      this._appliedPreviewSources ===
        JSON.stringify(this._previewSources(this._readDrafts()))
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
    if (event.data && event.data.type === "haxcms-draft-css-ready") {
      this._connectSiteCSSPreview(event);
      return;
    }
    const frame = this.shadowRoot.querySelector("iframe");
    const data = event.data;
    if (!frame || event.source !== frame.contentWindow || !data) return;
    if (data.runId !== this._previewRun) return;
    if (data.type === "preview-ready") {
      this._previewReady = true;
    } else if (data.type === "preview-layout-notice") {
      this._layoutNotice = true;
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
      const sourceData = await this.api.source(controller.signal);
      const { javascript, css } = sourceData;
      this.sourceData = sourceData;
      if (controller.signal.aborted || this._previewController !== controller)
        return;
      this._savedDrafts = { javascript, css };
      await this._checkDraftAccount(controller);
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

      .editor-section, .preview-section {
        background: var(--hax-ui-surface);
      }

      .editor-section {
        display: flex;
        flex-direction: column;
      }

      .editor {
        position: relative;
        flex: 1 1 auto;
        min-height: clamp(320px, 48vh, 620px);
        min-width: 0;
      }

      .heading {
        padding: var(--ddd-spacing-3) var(--ddd-spacing-4);
        background: var(--hax-ui-content-group);
        color: var(--hax-ui-text);
        border-bottom: 1px solid var(--hax-ui-line);
      }

      .editor-controls, .preview-controls {
        box-sizing: border-box;
        min-height: calc(var(--hax-ui-row-height) + var(--ddd-spacing-4));
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: var(--ddd-spacing-4);
        flex-wrap: wrap;
        padding: var(--ddd-spacing-2) var(--ddd-spacing-3);
      }

      .preview-controls {
        justify-content: flex-start;
        column-gap: var(--hax-ui-gap);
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

      .preview-element-picker {
        flex: 0 1 calc(2 * var(--ddd-spacing-25));
        inline-size: calc(2 * var(--ddd-spacing-25));
        max-inline-size: 100%;
        margin-inline-start: auto;
        min-width: 0;
        --haxcms-language-picker-font-size: var(--hax-ui-admin-font-size);
        --haxcms-language-picker-option-font-size: var(--hax-ui-admin-font-size);
        --haxcms-language-picker-max-height: 14rem;
        --haxcms-language-picker-input-height: var(--hax-ui-row-height);
        --haxcms-language-picker-border: var(--ddd-border-xs);
        --haxcms-language-picker-border-color: var(--hax-ui-line-strong);
        --haxcms-language-picker-radius: var(--hax-ui-radius);
      }

      .preview-layout-status {
        margin: 0;
        padding: var(--ddd-spacing-3);
        color: var(--hax-ui-text-muted);
        font-size: var(--hax-ui-admin-font-size-xs);
      }

      .validation-status, .preview-draft-status, .preview-runtime-status {
        grid-column: 1 / -1;
        margin: 0;
        padding: var(--ddd-spacing-4);
        overflow-wrap: anywhere;
        font-size: var(--ddd-font-size-5xs);
      }

      .css-selector-advice {
        margin: 0;
        padding: var(--ddd-spacing-2) var(--ddd-spacing-3);
        border-bottom: 1px solid var(--hax-ui-line);
        background: var(--hax-ui-warning-soft);
        color: var(--hax-ui-warning);
        overflow-wrap: anywhere;
        font-size: var(--ddd-font-size-5xs);
      }

      .css-selector-advice code {
        font-size: var(--ddd-font-size-6xs);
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

      iframe {
        height: clamp(320px, 48vh, 620px);
      }

      ::slotted(code-editor) {
        position: absolute;
        inset: 0;
        box-sizing: border-box;
        display: flex;
        width: 100%;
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
    const site = this.api && this.api.site;
    const theme =
      site &&
      typeof site.theme === "string" &&
      /^[a-z][a-z0-9]*(?:-[a-z0-9]+)+$/.test(site.theme)
        ? site.theme
        : "";
    const [broadSelector] = this._broadCSSSelectors;
    const savedSiteUrl = this._previewUrl(site && site.url);
    const savedPreviewUrl = this._previewUrl(site && site.previewUrl);
    const showHomepage = savedPreviewUrl && !this._showDraftPreview;
    return html`
      <div class="workspace">
        <div class="editor-section" aria-labelledby="editor-heading">
          <div class="heading">
            <h3 class="editor-title" id="editor-heading" tabindex="-1">
              Code editor
            </h3>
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
          <p
            class="css-selector-advice"
            role="status"
            ?hidden=${this.selectedLanguage !== "css" || !broadSelector}
          >
            ${
              broadSelector
                ? html`${this.t.broadCSSWarning}
                    <code>${this._broadCSSSelectors.join(", ")}</code>.
                    ${theme ? this.t.siteSelectorAdvice : this.t.sectionSelectorAdvice}
                    <code
                      >${theme ? `${theme}.haxcms-theme-element ${broadSelector}` : `.my-section ${broadSelector}`}</code
                    >. ${this.t.checkSavedSite}`
                : nothing
            }
          </p>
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
              ${
                showHomepage
                  ? this.t.homepagePreviewDescription
                  : this.t.samplePreviewDescription
              }
            </p>
            <p
              class="preview-status"
              role="status"
              ?hidden=${showHomepage || (!!this._previewDocument && !this._previewError)}
            >
              ${this._previewError || "Loading sample site…"}
            </p>
          </div>
          <div class="preview-controls">
            <slot name="scope-actions"></slot>
            ${
              savedPreviewUrl
                ? html`<button
                    class="hax-ui-btn preview-mode"
                    type="button"
                    @click=${() => {
                      this._showDraftPreview = !this._showDraftPreview;
                      if (this._showDraftPreview) this._closeSiteCSSPort();
                    }}
                  >
                    ${showHomepage ? this.t.showSamplePreview : this.t.previewHomepage}
                  </button>`
                : nothing
            }
            ${
              !showHomepage
                ? html`<haxcms-language-picker
                    class="preview-element-picker"
                    label=${this.t.previewElement}
                    placeholder=${this.t.previewElement}
                    label-hidden
                    ?disabled=${!this._fixture || this._previewStale}
                    .registry=${this._previewPickerRegistry}
                    .value=${this._previewElement}
                    .options=${[
                      { value: "all", label: this.t.previewAllElements },
                      ...previewElements.map((element) => ({
                        value: element.tag,
                        label: element.title,
                      })),
                    ]}
                    @value-changed=${(event) => {
                      event.stopPropagation();
                      this._setPreviewElement(event.detail.value);
                    }}
                  ></haxcms-language-picker>`
                : nothing
            }
          </div>
          <div class="preview-toolbar">
            <span class="preview-site-label"
              >${showHomepage ? site.title : "HAX components · Sample content"}</span
            >
            ${
              savedSiteUrl
                ? html`<a
                    class="hax-ui-btn ghost"
                    href=${savedSiteUrl}
                    target="_blank"
                    rel="noopener"
                    >${this.t.openSavedSite}</a
                  >`
                : nothing
            }
          </div>
          ${
            showHomepage
              ? keyed(
                  this._savedPreviewRevision,
                  html`<iframe
                    class="saved-preview-frame"
                    title=${this.t.homepagePreviewTitle}
                    src=${savedPreviewUrl}
                  ></iframe>`,
                )
              : keyed(
                  this._previewRun,
                  html`<iframe
                    class="preview-frame"
                    title="HAX component preview"
                    srcdoc=${this._previewDocument || ""}
                    sandbox="allow-scripts"
                  ></iframe>`,
                )
          }
          <p
            class="preview-layout-status"
            role="status"
            ?hidden=${showHomepage || !this._layoutNotice}
          >
            ${this.t.previewLayoutNotice}
          </p>
        </div>
        <p class="history-notice" role="status" ?hidden=${!this._historyNotice}>
          ${this._historyNotice}
        </p>
        <p
          class="preview-draft-status"
          role="status"
          ?hidden=${showHomepage || !this._previewStale}
        >
          Showing the previous preview while the current draft is pending or
          invalid.
        </p>
        <p
          class="preview-runtime-status"
          role="status"
          ?hidden=${showHomepage || !this._runtimeError}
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
