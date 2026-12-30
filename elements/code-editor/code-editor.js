/**
 * Copyright 2019 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { I18NMixin } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";
import { LitElement, html, css } from "lit";
import { SchemaBehaviors } from "@haxtheweb/schema-behaviors/schema-behaviors.js";
import "@haxtheweb/code-editor/lib/monaco-element/monaco-element.js";
import { removeTagsWithSpace } from "@haxtheweb/utils/lib/safe-html.js";
import { sanitizeHTMLForImport } from "@haxtheweb/utils/lib/sanitize.js";
// how long a screen gets to hand back what was typed before the value counts as
// a new one
const ECHO_MS = 2000;

/**
 * `code-editor`
 * `Wrapper on top of a code editor`
 *
 * @demo demo/index.html
 * @demo demo/updating.html Update contents
 * @microcopy - the mental model for this element
 * - monaco is the VS code editor
 * @element code-editor
 */
class CodeEditor extends I18NMixin(SchemaBehaviors(LitElement)) {
  /**
   * LitElement constructable styles enhancement
   */
  static get styles() {
    return [
      css`
        :host {
          display: flex;
          flex-direction: column;
          font-family: unset;
          align-items: stretch;
          margin: var(--code-pen-margin, 16px 0);
          width: calc(100% - 2px);
          /* the editor paints its own theme, so controls and scrollbars
             inside follow that theme and not the page */
          color-scheme: dark;
          background-color: var(--code-editor-bg-color, #1e1e1e);
          color: var(--code-editor-text-color, #c6c6c6);
          border: var(--code-editor-code-border);
          border-radius: var(--code-editor-code-border-radius);
          border: 1px solid var(--code-editor-label-color, #ddd);
        }
        :host([theme-colors="vs-dark"]) {
          color-scheme: dark;
          background-color: var(--code-editor-bg-color, #1e1e1e);
          color: var(--code-editor-text-color, #c6c6c6);
          border: 1px solid var(--code-editor-label-color, #000);
        }
        :host([theme-colors="vs"]) {
          color-scheme: light;
          background-color: #fffffe;
          color: #000;
          border: 1px solid var(--code-editor-label-color, #ddd);
        }
        :host([hidden]) {
          display: none !important;
        }
        .code-pen-container:not([hidden]) {
          width: calc(100% - 2 * var(--code-editor-margin, 12px));
          display: flex;
          height: var(--ddd-control-height-sm, 40px);
          justify-content: flex-end;
          align-items: center;
          margin: var(--code-editor-margin, 12px);
        }
        .code-pen-container span {
          display: inline-flex;
          line-height: 16px;
          font-size: 16px;
          padding: 12px 0;
        }
        code-pen-button {
          float: right;
          height: var(--ddd-control-height-sm, 40px);
          flex: 0 0 var(--ddd-control-height-sm, 40px);
        }
        :host([theme-colors="vs"]) code-pen-button::part(button) {
          filter: invert(1);
        }
        label {
          color: var(--code-editor-label-color, #444);
          transition: all var(--ddd-duration-slow, 0.6s) ease-in-out;
          flex: 0 0 auto;
          margin: var(--code-editor-margin, 12px);
        }
        :host([theme-colors="vs"]) label {
          color: var(--code-editor-label-color, #444);
        }
        :host([theme-colors="vs-dark"]) label {
          color: var(--code-editor-label-color, #bbb);
        }
        :host([hidden]) {
          display: none !important;
        }

        :host([focused]) label {
          color: var(
            --code-editor-float-label-active-color,
            var(--code-editor-label-color, currentColor)
          );
        }

        /* how to leave the editor, shown while it has focus (2.1.2): Tab
           types a tab inside Monaco until tab focus mode is on */
        .tab-hint {
          margin: var(--ddd-spacing-1, 4px) var(--code-editor-margin, 12px) 0;
          font-size: var(--ddd-font-size-4xs, 14px);
          line-height: var(--ddd-lh-140, 1.4);
          color: var(--code-editor-label-color, inherit);
        }
        .tab-hint[hidden] {
          display: none;
        }

        #loading {
          padding: 0 74px;
          flex: 1 1 auto;
          overflow: hidden;
          white-space: pre-wrap;
          text-overflow: ellipsis;
          font-family: var(--ddd-font-mono, monospace);
        }
        #codeeditor {
          flex: 1 1 auto;
          height: 100%;
        }
        #codeeditor[data-hidden] {
          height: 0px;
        }

        :host([focused]) #codeeditor {
          border: var(--code-editor-focus-code-border);
        }
        /* reduced motion: near-zero durations instead of none, so end events
           still fire. This is the DDD rule (d-d-d lib/DDDReducedMotion.js)
           written out, because this element does not extend DDD. */
        @media (prefers-reduced-motion: reduce) {
          :host,
          *,
          *::before,
          *::after {
            animation-duration: var(--ddd-duration-reduced, 0.01ms) !important;
            animation-iteration-count: 1 !important;
            transition-duration: var(--ddd-duration-reduced, 0.01ms) !important;
            transition-delay: 0ms !important;
          }
        }
      `,
    ];
  }
  /**
   * HTMLElement
   */
  constructor() {
    super();
    this.t = this.t || {};
    this.t = {
      ...this.t,
      checkItOutOnCodePen: "Check it out on code pen:",
      tabHint:
        "Tab types a tab here. To leave the editor with Tab, press Ctrl+M first (Ctrl+Shift+M on Mac).",
    };
    this.registerLocalization({
      context: this,
      localesPath:
        new URL("./locales/code-editor.en.json", import.meta.url).href + "/../",
    });
    this.codePenData = null;
    this.haxUIElement = true;
    this.value = "";
    this.editorValue = "";
    this.showCodePen = false;
    this.readOnly = false;
    this.theme = "vs-dark";
    this.language = "javascript";
    this.fontSize = 16;
    this.wordWrap = false;
    this.tabSize = 2;
    this.autofocus = false;
    this.hideLineNumbers = false;
    this.focused = false;
    this.ready = false;
    // helps in local testing and some edge cases of CDNs
    if (globalThis.WCGlobalBasePath) {
      this.libPath = globalThis.WCGlobalBasePath;
    } else {
      this.libPath =
        new URL("./code-editor.js", import.meta.url).href + "/../../../";
    }
    this.libPath += "monaco-editor/min/vs";
    // register synchronously so monaco-element-ready events dispatched
    // during the first update window are never dropped (issue #3102 bug 19);
    // the event is composed and bubbles up from the shadow child
    this.addEventListener("monaco-element-ready", this.editorReady.bind(this));
  }
  /**
   * LitElement render
   */
  render() {
    return html`
      <label for="codeeditor" ?hidden="${!this.title}" part="label"
        >${this.title}</label
      >
      <monaco-element
        id="codeeditor"
        ?data-hidden="${!this.ready}"
        ?autofocus="${this.autofocus}"
        ?hide-line-numbers="${this.hideLineNumbers}"
        lib-path="${this.libPath}"
        language="${this.language}"
        tab-size="${this.tabSize}"
        theme="${this.getTheme(this.theme)}"
        @value-changed="${this._editorDataChanged}"
        font-size="${this.fontSize}"
        ?word-wrap="${this.wordWrap}"
        ?read-only="${this.readOnly}"
        @code-editor-focus="${this._handleFocus}"
        @code-editor-blur="${this._handleBlur}"
        @monaco-element-ready="${(_e) => (this.ready = true)}"
        part="code"
      >
      </monaco-element>
      <pre
        id="loading"
        ?hidden="${this.ready}"
        style="font-size:${this.fontSize}px"
        part="preview"
      ><code>
  ${this.placeholder}</code></pre>
      <p
        class="tab-hint"
        part="tab-hint"
        id="tabhint"
        aria-live="polite"
        ?hidden="${!this.focused || this.readOnly}"
      >
        ${this.focused && !this.readOnly ? this.t.tabHint : ""}
      </p>
      <slot hidden></slot>
      ${
        this.showCodePen
          ? html`<div class="code-pen-container" part="code-pen">
              <span>${this.t.checkItOutOnCodePen} </span
              ><code-pen-button .data="${this.codePenData}"></code-pen-button>
            </div>`
          : ``
      }
    `;
  }

  getTheme(theme) {
    let watch = globalThis.matchMedia && theme == "auto",
      dark =
        watch && globalThis.matchMedia("(prefers-color-scheme: dark)").matches,
      light =
        watch && globalThis.matchMedia("(prefers-color-scheme: light)").matches,
      other = !theme || theme == "auto" ? "vs-dark" : theme,
      color = dark ? "vs-dark" : light ? "vs" : other;
    this.setAttribute("theme-colors", color);
    return color;
  }

  get placeholder() {
    let content = `${this.editorValue || this.innerHTML}`;
    content = removeTagsWithSpace(content, /<\/?template/g);
    return removeTagsWithSpace(content, /<\/?iframe/g);
  }

  static get tag() {
    return "code-editor";
  }

  static get properties() {
    return {
      ...super.properties,
      libPath: {
        type: String,
      },
      /**
       * Heading shown above the editor.
       */
      title: {
        type: String,
      },
      /**
       * Show codePen button to fork it to there to run
       */
      showCodePen: {
        type: Boolean,
        reflect: true,
        attribute: "show-code-pen",
      },
      /**
       * Readonly setting for the editor
       */
      readOnly: {
        type: Boolean,
        reflect: true,
        attribute: "read-only",
      },
      /**
       * Code pen data, computed based on the HTML editor
       */
      codePenData: {
        type: Object,
        attribute: "code-pen-data",
      },
      /**
       * contents of the editor
       */
      editorValue: {
        type: String,
        attribute: "editor-value",
      },
      /**
       * value of the editor after the fact
       */
      value: {
        type: String,
      },
      /**
       * Theme for the Ace editor.
       */
      theme: {
        type: String,
        reflect: true,
        attribute: "theme",
      },
      /**
       * Mode / language for editor
       */
      mode: {
        type: String,
      },
      /**
       * Language to present color coding for
       */
      language: {
        type: String,
      },
      /**
       * font size for the editor
       */
      fontSize: {
        type: Number,
        attribute: "font-size",
      },
      wordWrap: {
        type: Boolean,
        attribute: "word-wrap",
      },
      /**
       * automatically set focus on the editor
       */
      autofocus: {
        type: Boolean,
        reflect: true,
      },
      /**
       * hide the line numbers
       */
      hideLineNumbers: {
        type: Boolean,
        attribute: "hide-line-numbers",
      },
      /**
       * does the monaco-editor have focus
       */
      focused: {
        type: Boolean,
        reflect: true,
      },
      /**
       * number of characters for tabs
       */
      tabSize: {
        type: Number,
        attribute: "tab-size",
      },
      ready: {
        type: Boolean,
      },
    };
  }

  willUpdate(changedProperties) {
    if (super.willUpdate) {
      super.willUpdate(changedProperties);
    }
    // Compute derived codePenData before render so the code-pen-button .data
    // binding is correct in the same render pass (avoids a trailing re-render).
    if (changedProperties.has("title") || changedProperties.has("value")) {
      this.codePenData = this._computeCodePenData(this.title, this.value);
    }
    // Legacy: pass down mode to language. Derive in willUpdate so the
    // reactive `language` set batches into the current update cycle.
    // Setting it in updated() (via _modeChanged) scheduled a redundant
    // second update (Lit change-in-update warning).
    if (changedProperties.has("mode")) {
      this.language = this.mode;
    }
  }
  updated(changedProperties) {
    if (super.updated) {
      super.updated(changedProperties);
    }
    changedProperties.forEach((oldValue, propName) => {
      if (propName == "editorValue") {
        this._editorValueChanged(this[propName]);
      }
      if (propName === "showCodePen") {
        // notify
        this.dispatchEvent(
          new CustomEvent("show-code-pen-changed", {
            detail: {
              value: this[propName],
            },
          }),
        );
        if (
          this[propName] &&
          !globalThis.customElements.get("code-pen-button")
        ) {
          import("@haxtheweb/code-editor/lib/code-pen-button.js");
        }
      }
      if (propName === "value") {
        // notify
        this.dispatchEvent(
          new CustomEvent("value-changed", {
            detail: {
              value: this[propName],
            },
          }),
        );
      }
      if (propName === "focused") {
        // notify
        this.dispatchEvent(
          new CustomEvent("focused-changed", {
            detail: {
              focused: this[propName],
            },
          }),
        );
      }
    });
  }
  /**
   * Update the post data whenever the editor has been updated
   */
  _computeCodePenData(title, editorValue) {
    // derive the CDN base from the generating page when it defines one,
    // falling back to the PSU CDN, and normalize a trailing slash
    let cdnBase =
      globalThis.WCGlobalCDNPath || "https://cdn.webcomponents.psu.edu/cdn/";
    if (!cdnBase.endsWith("/")) {
      cdnBase += "/";
    }
    return {
      title: title,
      html: editorValue,
      head: `<script>globalThis.WCGlobalCDNPath="${cdnBase}";</script><script src="${cdnBase}build.js"></script>`,
    };
  }
  /**
   * sets focused attribute when monaco-elements's focus event fires
   * @param {event} e the monaco-elements's focus event
   */
  _handleFocus(_e) {
    this.focused = true;
  }
  /**
   * unsets focused attribute when monaco-elements's blur event fires
   * @param {event} e the monaco-elements's blur event
   */
  _handleBlur(_e) {
    this.focused = false;
  }
  /**
   * LEGACY: pass down mode to language if that api is used
   */
  _modeChanged(_newValue) {
    this.language = this.mode;
  }

  /**
   * Notice code editor changes and reflect them into this element
   */
  _editorDataChanged(e) {
    // value coming up off of thiss
    this.value = e.detail;
    // what the editor said lately, so it is known when a screen hands it back
    const now = Date.now();
    this.__reported = [
      ...(this.__reported || []).filter((one) => now - one.at < ECHO_MS),
      { value: e.detail, at: now },
    ];
  }

  /**
   * Is this value one the editor reported itself a moment ago? A screen that
   * binds editorValue to what value-changed told it hands every key back, a
   * little late: by then more was typed, and putting the older text in again
   * would take those keys away and move the cursor.
   */
  _isEcho(value) {
    // not forgotten once answered: a screen can hand the same text back twice,
    // or answers can arrive out of order
    const now = Date.now();
    return (this.__reported || []).some(
      (one) => one.value === value && now - one.at < ECHO_MS,
    );
  }

  /**
   * Calculate what's in slot currently and then inject it into the editor.
   */
  updateEditorValue() {
    let content = "";
    // check for template tag; it is prefered but if not there support as text string
    if (this.children[0] && this.children[0].tagName !== "TEMPLATE") {
      let children = this.childNodes;
      if (children.length > 0) {
        // loop through everything found in the slotted area and put it back in
        for (let j = 0, len2 = children.length; j < len2; j++) {
          if (children[j].tagName) {
            content += children[j].outerHTML;
          } else {
            content += children[j].textContent;
          }
        }
      }
    } else if (this.children[0]) {
      // special test for an iframe being the 1st descendent that has html
      // right below it this is so that we can (legally as far as the spec is concerned)
      // support FULL <html> documents being edited
      if (
        this.children[0].content &&
        this.children[0].content.children &&
        this.children[0].content.children.length === 1 &&
        this.children[0].content.children[0].tagName === "IFRAME" &&
        this.children[0].content.children[0].innerHTML
      ) {
        content = this.children[0].content.children[0].innerHTML;
      } else {
        content = this.children[0].innerHTML;
      }
    }
    if (content) {
      this.shadowRoot.querySelector("#codeeditor").value = content.trim();
    }
  }
  _editorValueChanged(newValue) {
    if (newValue && !this._isEcho(newValue)) {
      // security (JS-XSS): the code goes into an inert <template>, never a
      // live element, so a `</template>` in it can't close the wrapper early
      // and let the rest of the code render or run
      const template = globalThis.document.createElement("template");
      // eslint-disable-next-line haxtheweb-html/unsanitized-html-sink -- inert <template> content: code is stored as written, never rendered or run
      template.innerHTML = newValue;
      this.innerHTML = "";
      this.appendChild(template);
      // keep value in sync immediately so consumers reading .value
      // don't get undefined before the monaco iframe round-trips
      this.value = newValue;
      this.updateEditorValue();
    }
  }
  /**
   * Implements haxHooks to tie into life-cycle if hax exists.
   */
  haxHooks() {
    return {
      preProcessNodeToContent: "haxpreProcessNodeToContent",
      activeElementChanged: "haxactiveElementChanged",
    };
  }
  /**
   * allow HAX to toggle edit state when activated
   */
  haxactiveElementChanged(el, val) {
    // overwrite the HAX dom w/ what our editor is supplying
    if (!val) {
      let replacement = this.getValueAsNode(el);
      if (el) {
        el.replaceWith(replacement);
      }
      el = replacement;
    }
    return el;
  }
  /**
   * Ensure fields don't pass through to HAX if in that context
   */
  haxpreProcessNodeToContent(node) {
    node.editorValue = null;
    node.codePenData = null;
    node.value = null;
    node.removeAttribute("value");
    node.removeAttribute("code-pen-data");
    return node;
  }
  /**
   * return HTML object of data
   * @returns {object} HTML object for managed data
   */
  getValueAsNode(wrap = null) {
    if (wrap == null) {
      wrap = globalThis.document.createElement("p");
    }
    if (this.value) {
      // security (JS-XSS): editor source becomes page markup here, so it is
      // parsed inertly and gets the same import sanitizing as a paste; code in
      // <template> (code-sample) is left as written, as on the render path
      wrap.replaceChildren(
        sanitizeHTMLForImport(this.value, { sanitizeTemplateContents: false }),
      );
    }
    // implies we were actually modifying the thing in question
    // which we wanted to leverage. Example, code-sample won't have code-sample as
    // an immediate child. This implies the wrap is there for editing the ENTIRE item
    // where as if the wrapper was code-sample and the tagName of the 1st child
    // was template, then we'd know this should be the inner material
    if (
      wrap.firstElementChild &&
      wrap.children.length === 1 &&
      wrap.firstElementChild.tagName === wrap.tagName
    ) {
      return wrap.firstElementChild;
    }
    return wrap;
  }
  /**
   * attached life cycle
   */
  connectedCallback() {
    super.connectedCallback();
    // mutation observer that ensures state of hax applied correctly
    this._observer = new MutationObserver((_mutations) => {
      this.updateEditorValue();
    });
  }
  disconnectedCallback() {
    if (this._observer) {
      this._observer.disconnect();
      this._observer = null;
    }
    super.disconnectedCallback();
  }
  editorReady(_e) {
    if (this.editorValue) {
      this.shadowRoot.querySelector("#codeeditor").value = this.editorValue;
    } else {
      this.updateEditorValue();
    }
    if (this._observer) {
      this._observer.observe(this, {
        childList: true,
        subtree: true,
        characterData: true,
        attributes: true,
      });
    }
  }
}
globalThis.customElements.define(CodeEditor.tag, CodeEditor);
export { CodeEditor };
