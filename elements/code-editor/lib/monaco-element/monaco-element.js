import { LitElement, html, css } from "lit";
import { I18NMixin } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";
// hosts the monaco library may load from besides this page's own origin, the
// host this element itself came from and WCGlobalBasePath / WCGlobalCDNPath
const MONACO_LIB_HOSTS = ["cdn.hax.cloud", "cdn.webcomponents.psu.edu"];

/**
 * Where the monaco library loads from, or "" when it may not load there.
 * Security (dynamic code): the library runs in a frame with this page's
 * origin, so it only ever comes from this origin, the host this element was
 * loaded from, WCGlobalBasePath / WCGlobalCDNPath or the HAX CDN, over
 * http(s); never a data:, blob: or javascript: URL or another host.
 * @param {string} libPath
 * @returns {string} the absolute library folder, without a trailing slash
 */
export function safeMonacoLibPath(libPath) {
  if (typeof libPath !== "string" || libPath.trim() === "") {
    return "";
  }
  const base = globalThis.location ? globalThis.location.href : undefined;
  let url;
  try {
    url = new URL(libPath.trim(), base);
  } catch {
    return "";
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    return "";
  }
  const out = url.href.replace(/\/+$/, "");
  if (globalThis.location && url.origin === globalThis.location.origin) {
    return out;
  }
  const origins = [new URL(import.meta.url).origin];
  [globalThis.WCGlobalBasePath, globalThis.WCGlobalCDNPath].forEach((b) => {
    if (typeof b === "string" && b !== "") {
      try {
        origins.push(new URL(b, base).origin);
      } catch {
        // not a URL: a same-origin path, already allowed
      }
    }
  });
  if (origins.includes(url.origin)) {
    return out;
  }
  const host = url.hostname.toLowerCase();
  return url.protocol === "https:" &&
    MONACO_LIB_HOSTS.some((h) => host === h || host.endsWith("." + h))
    ? out
    : "";
}

/**
 * `monaco-element`
 * Webcomponent wrapper for the monaco editor.
 *
 * Sets value, language and theme.
 * Offers a value-changed event.
 *
 * Partly influenced by https://github.com/PolymerVis/monaco-editor
 *
 * @element monaco-element
 */
class MonacoElement extends I18NMixin(LitElement) {
  /**
   * LitElement constructable styles enhancement
   */
  static get styles() {
    return [
      css`
        :host {
          display: block;
        }
        iframe {
          border: none;
          width: 100%;
          min-height: var(--monaco-element-iframe-floor, 250px);
          height: var(--monaco-element-iframe-min-height, 100%);
          padding: 0;
          margin: 0;
          resize: vertical;
        }
      `,
    ];
  }
  constructor() {
    super();
    this.t = this.t || {};
    this.t = {
      ...this.t,
      codeEditor: "Code editor",
    };
    this.registerLocalization({
      context: this,
      localesPath:
        new URL("../../locales/monaco-element.en.json", import.meta.url).href +
        "/../",
    });
    this.windowControllers = new AbortController();
    this.iframe = null;
    this.value = "";
    this.fontSize = 16;
    this.wordWrap = false;
    this.tabSize = 2;
    this.readOnly = false;
    this.eventTypes = {
      ready: "ready",
      focus: "focus",
      blur: "blur",
      valueChanged: "valueChanged",
      languageChanged: "languageChanged",
      themeChanged: "themeChanged",
    };
    this.language = "javascript";
    this.theme = "vs-dark";
    this.libPath = "node_modules/monaco-editor/min/vs";
    this.autofocus = false;
    this.hideLineNumbers = false;
    this.editorReference = this.generateUUID();
  }
  /**
   * LitElement
   */
  render() {
    return html` <iframe
      id="iframe"
      frameborder="0"
      aria-label="${this.t.codeEditor}"
    ></iframe>`;
  }
  /**
   * LitElement / popular convention
   */
  static get properties() {
    return {
      value: {
        type: String,
      },
      fontSize: {
        type: Number,
        attribute: "font-size",
      },
      wordWrap: {
        type: Boolean,
        attribute: "word-wrap",
      },
      readOnly: {
        type: Boolean,
        attribute: "read-only",
      },
      /**
       * THIS MAKES MULTIPLES EDITORS WORK BECAUSE OF EVENTS
       * DO NOT MESS WITH THIS AND IT HAS TO BE SET
       */
      uniqueKey: {
        type: String,
        attribute: "unique-key",
      },
      eventTypes: {
        type: Object,
      },
      language: {
        type: String,
      },
      theme: {
        type: String,
      },
      libPath: {
        type: String,
        attribute: "lib-path",
      },
      editorReference: {
        type: String,
        reflect: true,
        attribute: "editor-reference",
      },
      /**
       * automatically set focus on the iframe
       */
      autofocus: {
        type: Boolean,
        reflect: true,
      },
      /**
       * hide line numbers
       */
      hideLineNumbers: {
        type: Boolean,
        attribute: "hide-line-numbers",
      },
      tabSize: {
        type: Number,
        attribute: "tab-size",
      },
    };
  }
  /**
   * Generate a UUID
   */
  generateUUID() {
    return "ss-s-s-s-sss".replace(/s/g, this._uuidPart);
  }
  _uuidPart() {
    return Math.floor((1 + Math.random()) * 0x10000)
      .toString(16)
      .substring(1);
  }
  get document() {
    if (this.iframe && this.iframe.contentWindow) {
      return this.iframe.contentWindow.document;
    }
    return undefined;
  }
  updated(changedProperties) {
    changedProperties.forEach((oldValue, propName) => {
      if (propName == "value") {
        this.monacoValueChanged(this[propName]);
      }
      if (propName == "language") {
        this.monacoLanguageChanged(this[propName]);
      }
      if (propName == "theme") {
        this.monacoThemeChanged(this[propName]);
      }
    });
  }
  firstUpdated(changedProperties) {
    super.firstUpdated(changedProperties);
    if (!this.__init) {
      setTimeout(() => {
        this.initIFrame();
      }, 500);
    }
  }
  connectedCallback() {
    super.connectedCallback();
    if (!this.__init) this.initIFrame();
    globalThis.addEventListener(
      "message",
      (message) => {
        this.handleMessage(message);
      },
      { signal: this.windowControllers.signal },
    );
  }

  disconnectedCallback() {
    this.windowControllers.abort();

    this.__init = false;
    super.disconnectedCallback();
  }

  initIFrame() {
    this.iframe = this.shadowRoot.querySelector("#iframe");
    if (this.document && !this.__init) {
      this.__init = true;
      // Make the container in the iframe's own document: Monaco runs in the
      // iframe and rejects an element whose prototype comes from this page.
      const div = this.document.createElement("div");
      div.id = "container";
      this.document.body.appendChild(div);
      const libPath = safeMonacoLibPath(this.libPath);
      if (!libPath) {
        console.warn("monaco-element: library path refused", this.libPath);
        return;
      }
      // Security (JS-XSS): every value written into the bootstrap script is
      // a JSON string, number or boolean, so an attribute can never end the
      // string it sits in and become code
      const js = (value) => JSON.stringify(String(value ?? ""));
      const num = (value, fallback) =>
        Number.isFinite(Number(value)) ? Number(value) : fallback;
      let iframeScript = `
  var eventTypes = {
    ready: 'ready',
    focus: 'focus',
    blur: "blur",
    valueChanged: 'valueChanged',
    languageChanged: 'languageChanged',
    themeChanged: 'themeChanged',
  };

  class MonacoEditor {
    constructor(editorReference) {
      this._editorReference_ = editorReference;
      this.language = 'javascript';
      this.value = '';
      this.editor = null;
      this.setupEventListener('message', this.handleMessage.bind(this));
      this.setupEditor();
    }

    setupEditor() {
      require.config({ paths: { vs: ${js(libPath)} } });
      require(['vs/editor/editor.main'], () => {
        this.editor = monaco.editor.create(globalThis.document.getElementById('container'), {
          value: this.value,
          language: ${js(this.language)},
          scrollBeyondLastLine: false,
          automaticLayout: true,
          ${this.hideLineNumbers ? `lineNumbers: 'false',` : ``}
          fontSize: ${num(this.fontSize, 16)},
          wordWrap: ${!!this.wordWrap},
          readOnly: ${!!this.readOnly},
          automaticLayout: true,
          minimap: {
            enabled: true
          },
          tabSize: ${num(this.tabSize, 2)},
          autoIndent: true,
        });
        const model = this.editor.getModel();
        model.onDidChangeContent(() => {
          const value = model.getValue();
          this.onValueChanged(value);
        });
        this.ready();
      });
    }

    ready() {
      setTimeout(root => {
        this.postMessage(eventTypes.ready, null);
        if(${!!this.autofocus}) this.editor.focus();
        this.setupEventListener(
          eventTypes.valueChanged,
          this.onValueChanged.bind(this)
        );
        this.editor.onDidFocusEditorText(e=>{
          this.postMessage(eventTypes.focus, null);
        });
        this.editor.onDidBlurEditorText(e=>{
          this.postMessage(eventTypes.blur, null);
        });
        this.editor.onDidFocusEditorWidget(e=>{
          this.postMessage(eventTypes.focus, null);
        });
        this.editor.onDidBlurEditorWidget(e=>{
          this.postMessage(eventTypes.blur, null);
        });
      }, 100);
    }

    _handleMessage(data) {
      switch (data.event) {
        case eventTypes.valueChanged:
          this.onInputValueChanged(data.payload);
          break;
        case eventTypes.languageChanged:
          this.onLanguageChanged(data.payload);
          break;
        case eventTypes.themeChanged:
          this.onThemeChanged(data.payload);
          break;
        default:
          break;
      }
    }

    handleMessage(message) {
      // only the page that made this frame drives the editor
      if (message.source !== globalThis.parent) {
        return;
      }
      try {
        let data = message.data;
        if (typeof message.data === "string") {
          data = JSON.parse(message.data);
        }
        this._handleMessage(data);
      } catch (error) {
        console.warn(error);
        return;
      }
    }

    postMessage(event, payload) {
      var msg = {
        event: event,
        payload: payload,
        editorReference: this._editorReference_
      }
      globalThis.parent.postMessage(msg, globalThis.parent.location.href);
    }

    setupEventListener(type, callback) {
      globalThis.addEventListener(type, data => {
        callback(data);
      });
    }

    onInputValueChanged(newValue) {
      if (newValue !== this.value) {
        this.value = newValue;
        this.editor.getModel().setValue(newValue);
        this.postMessage(eventTypes.valueChanged, newValue);
      }
    } 

    onValueChanged(newValue) {
      if (newValue !== this.value) {
        this.value = newValue;
        this.postMessage(eventTypes.valueChanged, newValue);
      }
    }

    onLanguageChanged(newLang) {
      monaco.editor.setModelLanguage(this.editor.getModel(), newLang);
    }

    onThemeChanged(newValue) {
      monaco.editor.setTheme(newValue);
    }
  }

  new MonacoEditor(${js(this.editorReference)});`;
      this.insertScriptElement({
        src: `${libPath}/loader.js`,
        onload: () => {
          this.insertScriptElement({ text: iframeScript });
          this.insertStyle();
        },
      });
    }
    if (this.autofocus && this.iframe) this.iframe.focus();
  }

  handleMessage(message) {
    // Security (JS-MSG): only this element's own editor frame speaks to it
    if (
      !message ||
      !this.iframe ||
      message.source !== this.iframe.contentWindow
    ) {
      return;
    }
    try {
      let data = message.data;
      if (typeof message.data === "string") {
        data = JSON.parse(message.data);
      }
      this._handleMessage(data);
    } catch (error) {
      console.warn("[monaco-element] Error while parsing message:", error);
      return;
    }
  }

  _handleMessage(data) {
    // bail if we don't have a valid editor reference
    if (data.editorReference !== this.editorReference) return;

    if (data.event === this.eventTypes.valueChanged) {
      const evt = new CustomEvent("value-changed", {
        bubbles: true,
        cancelable: true,
        detail: data.payload,
      });
      this.dispatchEvent(evt);
    } else if (data.event === this.eventTypes.ready) {
      this.onIFrameReady();
    } else if (data.event === this.eventTypes.focus) {
      this.onIFrameFocus();
    } else if (data.event === this.eventTypes.blur) {
      this.onIFrameBlur();
    }
  }
  onIFrameFocus() {
    this.dispatchEvent(
      new CustomEvent("code-editor-focus", {
        bubbles: true,
        composed: true,
        cancelable: true,
        detail: true,
      }),
    );
  }
  onIFrameBlur() {
    this.dispatchEvent(
      new CustomEvent("code-editor-blur", {
        bubbles: true,
        composed: true,
        cancelable: true,
        detail: true,
      }),
    );
  }

  onIFrameReady() {
    this.monacoValueChanged(this.value);
    this.monacoLanguageChanged(this.language);
    this.monacoThemeChanged(this.theme);
    // fire when we're ready
    setTimeout(() => {
      this.dispatchEvent(
        new CustomEvent("monaco-element-ready", {
          bubbles: true,
          composed: true,
          cancelable: true,
          detail: true,
        }),
      );
    }, 10);
  }

  monacoValueChanged(value) {
    this.postMessage(this.eventTypes.valueChanged, value);
  }

  monacoLanguageChanged(value) {
    this.postMessage(this.eventTypes.languageChanged, value);
  }

  monacoThemeChanged(value) {
    this.postMessage(this.eventTypes.themeChanged, value);
  }

  postMessage(event, payload) {
    if (!this.iframe) {
      return;
    }
    if (this.iframe.contentWindow != null) {
      this.iframe.contentWindow.postMessage(
        JSON.stringify({ event, payload }),
        globalThis.location.href,
      );
    }
  }

  insertScriptElement({ src, text, onload }) {
    let ele = this.document.createElement("script");
    if (src) ele.src = src;
    if (text) ele.text = text;
    if (onload) ele.onload = onload;
    // Security (CSP nonce / M2): this iframe is about:blank, so it inherits
    // the parent page's Content-Security-Policy. The HAXcms backend drops
    // 'unsafe-inline' from script-src in favor of a per-response nonce, so
    // the inline bootstrap script injected via `text` is blocked unless it
    // carries that nonce. The server exposes the nonce to same-origin JS via
    // <meta name="csp-nonce"> in the PARENT document (this.document is the
    // iframe's doc, which has no meta); read it from the parent and stamp it
    // on the inline script. External scripts (src) are covered by 'self'.
    // No-op when the meta is absent (static-published sites or local dev with
    // CSP disabled), preserving prior behavior.
    if (text && !src) {
      let nonceMeta = globalThis.document.querySelector(
        'meta[name="csp-nonce"]',
      );
      if (nonceMeta && nonceMeta.content) {
        ele.nonce = nonceMeta.content;
      }
    }
    this.document.head.appendChild(ele);
  }

  insertStyle() {
    let css = `
    body {
      height: 100vh;
      overflow: hidden;
      margin: 0;
    }    
    #container {
      width: 100%;
      height: 100%;
    }
    .debug-red {
      background : red;
    }
    .debug-green {
      background : green;
    }
    html,body {
      margin : 0px;
    }`;
    const head = this.document.head;
    const style = this.document.createElement("style");
    style.type = "text/css";
    style.appendChild(this.document.createTextNode(css));
    head.appendChild(style);
  }
}

if (!globalThis.customElements.get("monaco-element")) {
  globalThis.customElements.define("monaco-element", MonacoElement);
}
export { MonacoElement };
globalThis.MonacoData = globalThis.MonacoData || {};
