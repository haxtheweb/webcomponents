/**
 * Copyright 2019 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { LitElement, html, css, render } from "lit";
import { oneDark } from "./lib/themes/one-dark.js";
import { hljs, highlightjs_line_numbers } from "./lib/highlightjs/highlight.js";
import { javascript } from "./lib/highlightjs/languages/javascript.js";
import { yaml } from "./lib/highlightjs/languages/yaml.js";
import { jsonLang } from "./lib/highlightjs/languages/json.js";
import { cssLang } from "./lib/highlightjs/languages/css.js";
import { phpLang } from "./lib/highlightjs/languages/php.js";
import { xml } from "./lib/highlightjs/languages/xml.js";
import { bash } from "./lib/highlightjs/languages/bash.js";
import { I18NMixin } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";
import "@haxtheweb/simple-icon/lib/simple-icon-lite.js";
import "@haxtheweb/simple-icon/lib/simple-icons.js";
import { DDDBlockStyles } from "@haxtheweb/d-d-d/lib/DDDBlock.js";

hljs.registerLanguage("javascript", javascript);
hljs.registerLanguage("json", jsonLang);
hljs.registerLanguage("css", cssLang);
hljs.registerLanguage("php", phpLang);
hljs.registerLanguage("yaml", yaml);
hljs.registerLanguage("xml", xml);
hljs.registerLanguage("html", xml);
// shell commands; "shell" and "sh" read the same way. "text" needs no
// language: highlight.js leaves text (and plain) unhighlighted
hljs.registerLanguage("bash", bash);
hljs.registerLanguage("shell", bash);

// display names for the block header type label; language names are proper
// nouns so they are not translated
const CODE_SAMPLE_LANGUAGE_NAMES = {
  javascript: "JavaScript",
  js: "JavaScript",
  html: "HTML",
  css: "CSS",
  xml: "XML",
  json: "JSON",
  yaml: "YAML",
  php: "PHP",
  bash: "Shell",
  shell: "Shell",
  sh: "Shell",
  text: "Plain text",
};
globalThis["hljs"] = hljs;
highlightjs_line_numbers();

/**
 * `code-sample`
 * `<code-sample>` uses [highlight.js](https://highlightjs.org/) for syntax highlighting.
 * @demo demo/index.html
 * @element code-sample
 */
class CodeSample extends I18NMixin(LitElement) {
  //styles function
  static get styles() {
    return [
      DDDBlockStyles,
      css`
        :host {
          display: block;
        }

        :host([hidden]),
        [hidden] {
          display: none;
        }

        pre {
          margin: 0;
        }

        pre,
        code {
          font-family: var(
            --code-sample-font-family,
            Operator Mono,
            Inconsolata,
            Roboto Mono,
            monaco,
            consolas,
            monospace
          );
          font-size: var(--code-sample-font-size, 0.875rem);
        }
        /** line ending highlight!!! */
        table {
          border-spacing: 0;
          width: 100%;
          padding: 0;
          margin: 0;
          border: 0;
        }
        /* line-number gutter stays physical on purpose: source code is
           left-to-right, so its gutter stays on the left in any page */
        td.hljs-ln-numbers {
          text-align: right;
          color: var(
            --code-sample-line-number-color,
            light-dark(#595959, #ccc)
          );
          border-right: 1px solid
            var(--code-sample-line-number-border-color, light-dark(#999, #666));
          vertical-align: top;
          padding-left: 8px;
          padding-right: 4px;

          -webkit-touch-callout: none;
          -webkit-user-select: none;
          -khtml-user-select: none;
          -moz-user-select: none;
          -ms-user-select: none;
          user-select: none;
        }
        tr {
          transition: background-color var(--ddd-duration-normal, 0.3s)
            ease-in-out;
        }
        @media (prefers-reduced-motion: reduce) {
          tr {
            transition: none;
          }
        }
        tr:hover {
          background-color: var(
            --code-sample-line-hover-color,
            light-dark(#3297fd11, #3297fd1f)
          );
        }
        tr:hover .hljs-ln-n {
          font-weight: bold;
        }
        .hljs-ln-n:before {
          content: attr(data-line-number);
        }
        /* physical on purpose: source code is left-to-right in any page */
        td.hljs-ln-code {
          padding-left: 16px;
        }
        .line-highlighted {
          background-color: var(
            --code-sample-line-highlighted-color,
            light-dark(#3297fd22, #3297fd33)
          );
        }

        .hljs {
          padding: 0;
          line-height: var(--code-sample-line-height, 1.3);
        }

        .demo:not(:empty) {
          padding: var(--code-sample-demo-padding, 0);
        }

        /* long lines scroll inside the block instead of widening the page
           (reflow at 320px, WCAG 1.4.10) */
        #code-container {
          position: relative;
          max-width: 100%;
          min-width: 0;
          overflow-x: auto;
        }
        /* the container is the one scroll area (it takes focus while it
           overflows), so highlight themes must not scroll the code element
           too; the code element grows to its longest line so the theme
           background stays behind every character that scrolls into view */
        #code-container #code code {
          overflow-x: visible;
          min-width: max-content;
        }
        #code-container:focus-visible {
          outline: var(--ddd-focus-ring);
          outline-offset: calc(-1 * var(--ddd-border-size-sm));
        }

        /* copy keeps its visible word (Copy / Done / Error), so it is a
           text header action rather than an icon-only button */
        #copyButton {
          padding: var(--ddd-spacing-0) var(--ddd-spacing-4);
          background: var(--code-sample-copy-button-bg-color, transparent);
          color: var(
            --code-sample-copy-button-color,
            light-dark(
              var(--ddd-theme-default-nittanyNavy),
              var(--ddd-theme-default-linkLight)
            )
          );
          font-size: var(--ddd-font-size-5xs);
          font-weight: var(--ddd-font-weight-medium);
          text-transform: uppercase;
        }
        #copyButton[hidden] {
          display: none;
        }

        :host([edit-mode]) .code-sample-wrapper,
        :host([edit-mode]) #copyButton {
          display: none;
        }

        code-editor {
          display: none;
        }

        :host([edit-mode]) code-editor {
          display: block;
        }
      `,
    ];
  }

  getMinHeight() {
    if (this.shadowRoot && this.shadowRoot.querySelector("#code-container")) {
      if (
        this.shadowRoot.querySelector("#code-container").getBoundingClientRect()
          .height > 250
      ) {
        return (
          this.shadowRoot
            .querySelector("#code-container")
            .getBoundingClientRect().height + "px"
        );
      }
    }
    return "250px";
  }

  // render function
  render() {
    return html`<div class="ddd-block" part="frame">
      <div class="ddd-block-header" part="frame-header">
        <span class="ddd-block-chip" aria-hidden="true"
          ><simple-icon-lite icon="icons:code"></simple-icon-lite
        ></span>
        <span class="ddd-block-text"
          ><span class="ddd-block-label">${this._frameLabel}</span></span
        >
        <button
          type="button"
          class="ddd-block-action has-text"
          ?hidden="${!this.copyClipboardButton}"
          id="copyButton"
          title="${this.t.copyToClipboard}"
          @click="${this._copyToClipboard}"
        >
          ${this.t.copy}
        </button>
      </div>
      <div class="ddd-block-body">
        ${
          this._haxstate
            ? html`<code-editor
                language="${this.type}"
                style="--monaco-element-iframe-height:${this.getMinHeight()};"
              ></code-editor>`
            : ``
        }
        <div class="code-sample-wrapper">
          <div id="theme"></div>
          <div id="demo" class="demo"></div>
          <slot></slot>
          <div id="code-container">
            <pre id="code"></pre>
          </div>
        </div>
      </div>
    </div>`;
  }
  /**
   * Block header type label: Code, plus the language when one is set
   */
  get _frameLabel() {
    if (!this.type) {
      return this.t.code;
    }
    const name = CODE_SAMPLE_LANGUAGE_NAMES[this.type.toLowerCase()];
    return `${this.t.code} · ${name || this.type}`;
  }

  // haxProperty definition
  static get haxProperties() {
    return new URL("./lib/code-sample.haxProperties.json", import.meta.url)
      .href;
  }
  // properties available to the custom element for data binding
  static get properties() {
    return {
      ...super.properties,
      // Set to true to enable edit mode.
      editMode: {
        type: Boolean,
        reflect: true,
        attribute: "edit-mode",
      },
      _haxstate: {
        type: Boolean,
      },
      // Set to true to show a copy to clipboard button.
      copyClipboardButton: {
        type: Boolean,
        attribute: "copy-clipboard-button",
      },
      // Tagged template literal with custom styles.
      // Only supported in Shadow DOM.
      theme: {
        type: Object,
      },
      // Code type (optional). (eg.: html, js, css)
      // Options are the same as the available classes for `<code>` tag using highlight.js
      type: {
        type: String,
        reflect: true,
      },
      highlightStart: {
        type: Number,
        reflect: true,
        attribute: "highlight-start",
      },
      highlightEnd: {
        type: Number,
        reflect: true,
        attribute: "highlight-end",
      },
    };
  }

  /**
   * Convention
   */
  static get tag() {
    return "code-sample";
  }
  constructor() {
    super();
    this._haxstate = false;
    this.editMode = false;
    this.highlightStart = null;
    this.highlightEnd = null;
    this._observer = null;
    this.theme = oneDark;
    this.type = "html";
    this.copyClipboardButton = false;
    this.t = {
      copy: "Copy",
      done: "Done",
      error: "Error",
      copyToClipboard: "Copy to clipboard",
      code: "Code",
    };
    this.registerLocalization({
      context: this,
      localesPath:
        new URL("./locales/code-sample.es.json", import.meta.url).href + "/../",
    });
  }
  /**
   * Implements haxHooks to tie into life-cycle if hax exists.
   */
  haxHooks() {
    return {
      gizmoRegistration: "haxgizmoRegistration",
      inlineContextMenu: "haxinlineContextMenu",
      activeElementChanged: "haxactiveElementChanged",
      editModeChanged: "haxeditModeChanged",
      preProcessNodeToContent: "haxpreProcessNodeToContent",
    };
  }
  /**
   * Ensure fields don't pass through to HAX if in that context
   */
  haxpreProcessNodeToContent(node) {
    return node;
  }

  /**
   * Store edited code as this element's light DOM: one inert
   * <template preserve-content>, which is what the element reads back
   * @param {String} code the code as written in the editor
   */
  _stampCodeTemplate(code) {
    // security (JS-XSS): parsed straight into an inert <template>, never a
    // live element, so markup in a code sample is never rendered or run
    // while editing, and a `</template>` in the code can't close it early
    const template = globalThis.document.createElement("template");
    template.setAttribute("preserve-content", "preserve-content");
    // eslint-disable-next-line haxtheweb-html/unsanitized-html-sink -- inert <template> content: code is stored as written, never rendered or run
    template.innerHTML = code || "";
    this.innerHTML = "";
    this.appendChild(template);
  }

  haxeditModeChanged(value) {
    if (!value && this.shadowRoot) {
      const codeEditor = this.shadowRoot.querySelector("code-editor");
      if (codeEditor) {
        this._stampCodeTemplate(codeEditor.value);
      }
    }
    this._haxstate = value;
  }

  // ensure that we are in edit mode as soon as we activate this element
  haxactiveElementChanged(element, value) {
    if (value) {
      this._haxstate = true;
      this.editMode = value;
    }
  }
  /**
   * @see haxHooks: gizmoRegistration
   */
  haxgizmoRegistration(store) {
    let list = [
      "javascript",
      "js",
      "json",
      "css",
      "php",
      "yaml",
      "xml",
      "html",
      "bash",
      "shell",
      "text",
    ];
    for (let i in list) {
      store.keyboardShortcuts["```" + list[i]] = {
        tag: "code-sample",
        properties: {
          type: list[i] === "js" ? "javascript" : list[i],
        },
        content: `<template preserve-content="preserve-content">${this.getExample(
          list[i],
        )}</template>`,
      };
    }
    // force the default to now be code-sample instead of code
    store.keyboardShortcuts["```"] = store.keyboardShortcuts["```html"];
  }
  /**
   * add buttons when it is in context
   */
  haxinlineContextMenu(ceMenu) {
    ceMenu.ceButtons = [
      {
        icon: "lrn:edit",
        callback: "haxToggleEdit",
        label: "Toggle edit mode",
      },
    ];
  }
  haxToggleEdit(_e) {
    this.editMode = !this.editMode;
    return true;
  }
  /**
   * returns a very simple example of the type of data requested
   */
  getExample(type) {
    switch (type) {
      case "css":
        return `
  .the-cheet[is="tothelimit"] {
    padding: 8px;
    margin: 4px;
  }
`;
      case "html":
        return `
  <blockquote>
  Dear Strongbad,
  In 5th grade I have to watch a <em>lame hygiene movie</em>. I was thinking
  you could make a <strong id="bad">better movie about hygiene</strong> than the cruddy school version.
  Your friend,
  John
  </blockquote>
`;
      case "javascript":
      case "js":
        return `const everyBody = "to the limit";
  let theCheat = true;
  if (theCheat) {
    return \`is \${everyBody}\`;
  }`;
      case "xml":
        return `<IAmLike>
  <ComeOn>fhqwhgads</ComeOn>
</IAmLike>`;
      case "yaml":
        return `- CaracterList:
  - Homestar Runner
  - Strongbad
  - The Cheat`;
      case "php":
        return `  $MrTheCheat = "wins the big race";
if ($MrTheCheat) {
  return "HaVe A tRoPhY";
}`;
      case "bash":
      case "shell":
        return `ls -la ~/strongbad-emails
grep -i "fhqwhgads" ~/strongbad-emails/*.txt`;
      case "text":
        return `Homestar Runner
Strongbad
The Cheat`;
      case "json":
        return `{
  "mainMenu": [
    "Characters",
    "Games",
    "Toons",
    "Email",
    "Store"
  ]
}`;
    }
  }

  firstUpdated(changedProperties) {
    if (super.firstUpdated) {
      super.firstUpdated(changedProperties);
    }
    // can't allow this to be null for a number of reasons related
    // to the tag's internals. This ensures it's not null on initial paint
    if (this.innerHTML === "") {
      this.innerHTML =
        '<template preserve-content="preserve-content">const great="example";</template>';
    }
    this._updateContent();
    setTimeout(() => {
      this._themeChanged(this.theme);
    }, 0);
    // keyboard users must be able to scroll long lines (WCAG 2.1.1), so the
    // code area joins the tab order only while it overflows
    const container = this.shadowRoot.querySelector("#code-container");
    if (container && globalThis.ResizeObserver) {
      this.__scrollObserver = new globalThis.ResizeObserver(() =>
        this._syncScrollFocus(),
      );
      this.__scrollObserver.observe(container);
      // the <code> element is what grows to its longest line; the boxes
      // around it keep the container's width
      if (this._code && this._code.isConnected) {
        this.__scrollObserver.observe(this._code);
      }
    }
    this._syncScrollFocus();
  }
  /**
   * The code area is in the tab order exactly while it scrolls sideways,
   * and is a named region only then; a page of short samples would
   * otherwise list many regions with the same name.
   */
  _syncScrollFocus() {
    const container =
      this.shadowRoot && this.shadowRoot.querySelector("#code-container");
    if (!container) {
      return;
    }
    if (container.scrollWidth > container.clientWidth) {
      container.setAttribute("tabindex", "0");
      container.setAttribute("role", "region");
      container.setAttribute("aria-label", this._frameLabel);
    } else {
      container.removeAttribute("tabindex");
      container.removeAttribute("role");
      container.removeAttribute("aria-label");
    }
  }
  /**
   * HTMLElement
   */
  connectedCallback() {
    super.connectedCallback();
    if (this.querySelector("template")) {
      this._observer = new MutationObserver((_mutations) => {
        if (this.shadowRoot) {
          this._updateContent();
        }
      });
      this._observer.observe(this, {
        attributes: true,
        childList: true,
        subtree: true,
      });
    } else if (this.childNodes.length) {
      console.error(
        "<code-sample>:",
        "content must be provided inside a <template> tag",
      );
    }
  }
  /**
   * HTMLElement
   */
  disconnectedCallback() {
    if (this._observer) {
      this._observer.disconnect();
      this._observer = null;
    }
    if (this.__scrollObserver) {
      this.__scrollObserver.disconnect();
      this.__scrollObserver = null;
    }
    super.disconnectedCallback();
  }
  /**
   * LitElement properties changed
   */
  updated(changedProperties) {
    changedProperties.forEach((oldValue, propName) => {
      if (propName === "editMode") {
        if (this.editMode) {
          import("@haxtheweb/code-editor/code-editor.js").then((_module) => {
            const codeEditor = this.shadowRoot.querySelector("code-editor");
            if (codeEditor) {
              // copy the <template> holding the code as nodes; a clone of a
              // template keeps its content inert
              codeEditor.replaceChildren(
                ...Array.from(this.childNodes, (node) => node.cloneNode(true)),
              );
            }
          });
        } else {
          const codeEditor = this.shadowRoot.querySelector("code-editor");
          if (codeEditor) {
            this._stampCodeTemplate(codeEditor.value);
          }
        }
      }
      if (propName == "theme" && this.shadowRoot) {
        this._themeChanged(this[propName]);
      }
      // we need both properties but because of how the mutation observer works
      // we'll be monitoring attributes (which these are reflected to)
      // so when we update these values, we're going to force a rebuild
      // of the shadow that's having highlightjs applied to it
      // delaying a micro helps ensure that the nodes are there prior to applying the highlighting
      if (
        propName === "highlightStart" &&
        this.shadowRoot &&
        this[propName] !== null &&
        this.highlightEnd !== null
      ) {
        setTimeout(() => {
          this.highlightLines(this.highlightStart, this.highlightEnd);
        }, 100);
      }
      if (
        propName === "highlightEnd" &&
        this.shadowRoot &&
        this[propName] !== null &&
        this.highlightStart !== null
      ) {
        setTimeout(() => {
          this.highlightLines(this.highlightStart, this.highlightEnd);
        }, 100);
      }
    });
  }
  // support highlighting lines now that we have line endings!
  highlightLines(start, end) {
    // verify selector exists
    if (this.shadowRoot.querySelector("code.hljs table tbody")) {
      Array.from(
        this.shadowRoot.querySelector("code.hljs table tbody").children,
      ).map((node, index) => {
        if (index < start - 1 || index > end - 1) {
          node.classList.remove("line-highlighted");
          node.setAttribute("part", "line");
        } else {
          node.classList.add("line-highlighted");
          node.setAttribute("part", "line line-highlighted");
        }
      });
    }
  }
  _themeChanged(theme) {
    if (theme) {
      let themeEl = this.shadowRoot
        ? this.shadowRoot.querySelector("#theme")
        : null;
      if (themeEl) {
        // The old clear-loop compared a bare NodeList with > 0 (always
        // false), so it was dead code that predates render-based theming.
        // It cannot be made live: lit render manages this container as a
        // ChildPart, and clearing it directly ejects the part marker nodes
        // and crashes re-theming, so container management stays with render.
        render(theme, themeEl);
      }
    }
  }
  _updateContent() {
    if (this._code && this._code.parentNode) {
      if (this.__scrollObserver) {
        this.__scrollObserver.unobserve(this._code);
      }
      this._code.parentNode.removeChild(this._code);
    }
    let template = this._getCodeTemplate();
    if (!template) {
      template = globalThis.document.createElement("template");
      template.setAttribute("preserve-content", "preserve-content");
      this.appendChild(template);
    }
    this._applyHighlightjs(template.innerHTML);
  }

  _getCodeTemplate() {
    return this.children[0] && this.children[0].tagName === "TEMPLATE"
      ? this.children[0]
      : null;
  }

  _applyHighlightjs(str) {
    this._code = globalThis.document.createElement("code");
    if (this.type) this._code.classList.add(this.type);
    // eslint-disable-next-line haxtheweb-html/unsanitized-html-sink -- _entitize escapes <, > and quotes, so the code is shown as text
    this._code.innerHTML = this._entitize(this._cleanIndentation(str));
    if (
      this.shadowRoot &&
      this.shadowRoot.querySelector("#code") &&
      this._code &&
      this._code.innerHTML
    ) {
      this.shadowRoot.querySelector("#code").appendChild(this._code);
      hljs.highlightBlock(this._code);
      hljs.initLineNumbersOnLoad({}, this.shadowRoot.querySelector("code"));
      // new code can be wider than the old; keep watching the element
      // that holds it
      if (this.__scrollObserver) {
        this.__scrollObserver.observe(this._code);
      }
      this._syncScrollFocus();
    }
  }
  _cleanIndentation(str) {
    // first run of whitespace containing a newline, replaced everywhere by "\n"
    let i = 0;
    while (i < str.length) {
      if (!/\s/.test(str[i])) {
        i++;
        continue;
      }
      let j = i;
      let hasNewline = false;
      for (; j < str.length && /\s/.test(str[j]); j++) {
        if (str[j] === "\n") hasNewline = true;
      }
      if (hasNewline) return str.split(str.slice(i, j)).join("\n");
      i = j;
    }
    return str;
  }
  _entitize(str) {
    return String(str)
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/=""/g, "")
      .replace(/=&gt;/g, "=>")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }
  _copyToClipboard(event) {
    const copyButton = event.target;
    const textarea = this._textAreaWithClonedContent();
    textarea.select();

    try {
      globalThis.document.execCommand("copy", false);
      copyButton.textContent = this.t.done;
    } catch (err) {
      console.error(err);
      copyButton.textContent = this.t.error;
    }

    textarea.remove();

    setTimeout(() => {
      copyButton.textContent = this.t.copy;
    }, 1000);
  }
  _textAreaWithClonedContent() {
    const textarea = globalThis.document.createElement("textarea");
    globalThis.document.body.appendChild(textarea);
    textarea.value = this._cleanIndentation(this._getCodeTemplate().innerHTML);

    return textarea;
  }
}
globalThis.customElements.define(CodeSample.tag, CodeSample);
export { CodeSample };
