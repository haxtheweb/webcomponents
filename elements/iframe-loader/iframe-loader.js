/**
 * Copyright 2020 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { LitElement, html, css } from "lit";
import {
  sanitizeEmbeddableURL,
  isCrossOriginURL,
  isSameOriginUploadedMarkup,
  iframeSandboxForSource,
} from "@haxtheweb/utils/lib/url.js";
import "./lib/loading-indicator.js";
import { HaxConsentController } from "@haxtheweb/hax-consent-gate/lib/hax-consent-embeds.js";

// Permissions-Policy names for reaching the visitor's own computer or network
const IFRAME_LOADER_LOCAL_NETWORK = [
  "local-network-access",
  "local-network",
  "loopback-network",
];
// properties that change what the frame is allowed to do
const IFRAME_LOADER_PERMISSIONS = [
  "allowForms",
  "allowPopups",
  "allowModals",
  "allowDownloads",
  "localNetwork",
];

export class IframeLoader extends LitElement {
  _safeSource(source) {
    const safe = sanitizeEmbeddableURL(source, null);
    // uploaded .html/.xml are allowed to exist but never to be framed
    if (safe && isSameOriginUploadedMarkup(safe)) {
      return null;
    }
    return safe;
  }
  /**
   * Whether a source URL targets another origin than the current page.
   */
  _isCrossOriginSource(source) {
    return isCrossOriginURL(source);
  }
  /**
   * Applies the embed policy to a managed iframe: embeds like YouTube
   * require the origin referrer that strict page Referrer-Policy defaults
   * strip, and cross-origin isolated pages (COEP+COOP, e.g. `hax serve`
   * dev mode) block cross-origin frames that don't opt into credentialless
   * loading. Same-origin frames pass COEP checks automatically and keep
   * their credentials, so those are left alone.
   */
  _applyEmbedPolicy(frame, source) {
    if (!frame) {
      return;
    }
    frame.setAttribute("referrerpolicy", "strict-origin-when-cross-origin");
    const allow = this._allowFor(frame);
    if (allow) {
      frame.setAttribute("allow", allow);
    } else {
      frame.removeAttribute("allow");
    }
    if (
      globalThis.crossOriginIsolated === true &&
      this._isCrossOriginSource(source)
    ) {
      frame.setAttribute("credentialless", "");
    } else {
      frame.removeAttribute("credentialless");
    }
  }
  /**
   * The sandbox for a frame: the policy for its source, plus the extra
   * permissions the author turned on. Popups stay sandboxed (no
   * allow-popups-to-escape-sandbox), and nothing here can add top
   * navigation or same-origin access to a same-origin frame.
   */
  _sandboxFor(source) {
    const tokens = [iframeSandboxForSource(source)];
    if (this.allowForms) tokens.push("allow-forms");
    if (this.allowPopups) tokens.push("allow-popups");
    if (this.allowModals) tokens.push("allow-modals");
    if (this.allowDownloads) tokens.push("allow-downloads");
    return tokens.join(" ");
  }
  /**
   * The frame's allow attribute: whatever the author's own frame carried,
   * with local network access added only while localNetwork is on.
   * local-network-access is the older name for both newer permissions.
   */
  _allowFor(frame) {
    const current = (frame.getAttribute("allow") || "")
      .split(";")
      .map((part) => part.trim())
      .filter(
        (part) =>
          part && !IFRAME_LOADER_LOCAL_NETWORK.includes(part.split(/\s+/)[0]),
      );
    if (this.localNetwork) {
      current.push(...IFRAME_LOADER_LOCAL_NETWORK);
    }
    return current.join("; ");
  }
  /**
   * Sets the sandbox a frame should have (none for PDFs, which can't work
   * sandboxed) and reports whether it changed
   */
  _applySandbox(frame, source) {
    if (!frame) {
      return false;
    }
    const before = frame.getAttribute("sandbox");
    if (this.isPDF) {
      frame.removeAttribute("sandbox");
    } else {
      frame.setAttribute("sandbox", this._sandboxFor(source));
    }
    return before !== frame.getAttribute("sandbox");
  }
  static get tag() {
    return "iframe-loader";
  }
  static get properties() {
    return {
      loading: { type: Boolean },
      height: { type: String },
      width: { type: String },
      isPDF: {
        type: Boolean,
        reflect: true,
        attribute: "is-pdf",
      },
      disabled: {
        type: Boolean,
        reflect: true,
      },
      source: {
        type: String,
        reflect: true,
      },
      /**
       * Let the embedded page submit forms
       */
      allowForms: {
        type: Boolean,
        reflect: true,
        attribute: "allow-forms",
      },
      /**
       * Let the embedded page open pop-ups and new tabs (still sandboxed)
       */
      allowPopups: {
        type: Boolean,
        reflect: true,
        attribute: "allow-popups",
      },
      /**
       * Let the embedded page show alert, confirm and print dialogs
       */
      allowModals: {
        type: Boolean,
        reflect: true,
        attribute: "allow-modals",
      },
      /**
       * Let the embedded page download files
       */
      allowDownloads: {
        type: Boolean,
        reflect: true,
        attribute: "allow-downloads",
      },
      /**
       * Let the embedded page ask to reach the visitor's own computer or
       * network (such as a local AI app); the browser asks the visitor
       */
      localNetwork: {
        type: Boolean,
        reflect: true,
        attribute: "local-network",
      },
      /**
       * A lab supplier's file (/.well-known/lab-supplier.json, the HAX lab
       * spec). With one, the block shows a lab from it: what the lab says it
       * needs, then the lab once the learner starts it. source is then only
       * the plain address used when the file can't be
       */
      manifest: {
        type: String,
        reflect: true,
      },
      /**
       * Which of the supplier's labs, as <supplier>#<id>; empty for the
       * supplier's default
       */
      lab: {
        type: String,
        reflect: true,
      },
      /**
       * Keep the lab at this version, such as 1.2.0; empty for its current one
       */
      version: {
        type: String,
        reflect: true,
      },
      /**
       * What the author approved when choosing the lab, written by the editor
       */
      approved: {
        type: String,
        reflect: true,
      },
      _labSource: { state: true },
      _labReady: { state: true },
    };
  }
  static get styles() {
    return css`
      :host {
        display: block;
      }
      #container {
        position: relative;
      }
      :host([disabled]) #container {
        z-index: 1;
        opacity: var(--ddd-opacity-20, 0.2);
        background-color: var(
          --iframe-loader-disabled-background,
          var(--ddd-theme-default-white)
        );
        transition: var(--ddd-duration-normal, 0.3s)
          var(--ddd-timing-linear, linear) all;
      }
      :host([disabled]) #container:hover {
        opacity: var(--ddd-opacity-60, 0.6);
      }
      :host([disabled]) #slot {
        z-index: -1;
        pointer-events: none;
      }
      #loading-screen {
        display: flex;
        justify-content: center;
        align-items: center;
      }
      .loaded #loading-screen {
        display: none;
      }
      /* while loading the frame sits, unseen, over the loading screen rather
         than display:none, so a frame with loading="lazy" still starts loading
         (a lazy frame that is not rendered never loads, so never ends this) */
      .loading #slot {
        position: absolute;
        inset: 0;
        overflow: hidden;
        opacity: 0;
        pointer-events: none;
      }

      /* nothing moves with prefers-reduced-motion */
      @media (prefers-reduced-motion: reduce) {
        :host,
        *,
        *::before,
        *::after {
          animation-duration: 0.01ms !important;
          animation-iteration-count: 1 !important;
          transition-duration: 0.01ms !important;
          transition-delay: 0ms !important;
        }
      }
    `;
  }
  /**
   * The URL a frame points at: its src, or the one HAXcms held back until
   * the visitor allows that host (data-hax-consent-src)
   */
  _frameSrc(frame) {
    if (!frame) {
      return null;
    }
    return (
      frame.getAttribute("src") || frame.getAttribute("data-hax-consent-src")
    );
  }
  /**
   * Point the frame at source only once HaxConsent allows its host; until
   * then the frame has no src and the consent panel stands in its place.
   */
  _loadFrame(safeSource) {
    if (!this.__iframe) {
      return;
    }
    if (this.manifest) {
      this._dropFrame();
      return;
    }
    if (safeSource && this._consent.allowed) {
      this.__iframe.removeAttribute("data-hax-consent-src");
      if (this.__iframe.getAttribute("src") !== safeSource) {
        this.__iframe.setAttribute("src", safeSource);
      }
    } else if (safeSource) {
      this.__iframe.removeAttribute("src");
      this.__iframe.setAttribute("data-hax-consent-src", safeSource);
    } else {
      this.__iframe.removeAttribute("src");
    }
  }
  /**
   * A lab is drawn by iframe-loader-lab, so the plain frame goes. Its
   * address stays in source, and the frame comes back from it when the
   * manifest is taken away.
   */
  _dropFrame() {
    if (this.__iframe) {
      this.__iframe.removeEventListener("load", this.__iframeLoadingCallback);
      this.__iframe.removeAttribute("src");
      this.__iframe.remove();
      this.__iframe = null;
    }
  }
  /** What the learner did in the lab, asked of the lab itself */
  requestEvidence() {
    const lab = this.shadowRoot.querySelector("iframe-loader-lab");
    return lab
      ? lab.requestEvidence()
      : Promise.reject(new Error("no lab is connected"));
  }
  constructor() {
    super();
    // nothing is requested from another host until the visitor allows it
    this._consent = new HaxConsentController(this, () =>
      this.manifest
        ? this._labSource || sanitizeEmbeddableURL(this.manifest, null)
        : this._safeSource(this.source),
    );
    this.isPDF = false;
    this.disabled = false;
    this.allowForms = false;
    this.allowPopups = false;
    this.allowModals = false;
    this.allowDownloads = false;
    this.localNetwork = false;
    this.manifest = null;
    this.lab = null;
    this.version = null;
    this.approved = null;
    this._labSource = null;
    this._labReady = false;
    this.loading = true;
    this.height = 500;
    this.width = "100%";
    this.__iframe = null;
    // cache the bound callback once so listeners can actually be removed
    this.__iframeLoadingCallback = this.iframeLoadingCallback.bind(this);
    // if we have an initial iframe, go for it
    if (this.querySelector && this.querySelector("iframe")) {
      this.__iframe = this.querySelector("iframe");
      this.__iframe.addEventListener("load", this.__iframeLoadingCallback);
      // ensure source matches iframe source
      if (this._frameSrc(this.__iframe)) {
        this.source = this._safeSource(this._frameSrc(this.__iframe));
        this.height = this.__iframe.getAttribute("height") || this.height;
        this.width = this.__iframe.getAttribute("width") || this.width;
      }
    } else {
      this.source = null;
    }
    this.__observer = new MutationObserver((_mutations) => {
      if (this.querySelector("iframe")) {
        this.__iframe = this.querySelector("iframe");
        this.source = this._safeSource(this._frameSrc(this.__iframe));
        // ensure our own height/width mirror the supplied iframe so that
        // the updated() height/width sync below doesn't clobber it with
        // our stale defaults
        this.height = this.__iframe.getAttribute("height") || this.height;
        this.width = this.__iframe.getAttribute("width") || this.width;
        // Listen for new
        this.__iframe.addEventListener("load", this.__iframeLoadingCallback);
      }
    });
    this.__observer.observe(this, {
      childList: true,
    });
    // parent iframe loader gobbles child. this is to avoid issues
    if (this.querySelector && this.querySelector("iframe-loader")) {
      this.querySelector("iframe-loader").remove();
    }
  }

  iframeLoadingCallback(e) {
    clearTimeout(this.__debounce);
    this.__debounce = setTimeout(() => {
      this.loading = false;
      // e.path is a non-standard Chromium-ism that is undefined in other
      // browsers; composedPath is the standard way to resolve the target
      let path = e && e.composedPath ? e.composedPath() : [];
      if (path && path[0] && path[0].height) {
        this.height = path[0].height;
      }
    }, 500);
  }

  // Support being an editing interface element for HAX
  haxHooks() {
    return {
      preProcessNodeToContent: "haxpreProcessNodeToContent",
      editModeChanged: "haxeditModeChanged",
      activeElementChanged: "haxactiveElementChanged",
    };
  }
  // about to convert to content, ensure we are no longer the editable-table
  async haxpreProcessNodeToContent(node) {
    node.disabled = false;
    return node;
  }
  // ALWAYS enable edit mode if HAX is around
  haxactiveElementChanged(el, _val) {
    if (this.__iframe) {
      if (this.source !== this._frameSrc(this.__iframe)) {
        this.source = this._safeSource(this._frameSrc(this.__iframe));
      }
    } else {
      if (el && el.src && this.source !== el.src) {
        this.source = this._safeSource(el.src);
      }
    }
    this.disabled = true;
    el.disabled = true;
    return el;
  }
  // allow HAX to toggle edit state when activated
  haxeditModeChanged(val) {
    setTimeout(() => {
      this.disabled = val;
    }, 0);
  }
  /**
   * haxProperties integration via file reference
   */
  static get haxProperties() {
    return new URL(`./lib/${this.tag}.haxProperties.json`, import.meta.url)
      .href;
  }
  /**
   * LitElement lifecycle
   */
  firstUpdated(changedProperties) {
    if (super.firstUpdated) {
      super.firstUpdated(changedProperties);
    }
    if (this.manifest) {
      this._dropFrame();
    } else if (!this.querySelector("iframe")) {
      this.__iframe = globalThis.document.createElement("iframe");
      this.__iframe.setAttribute("width", this.width);
      this.__iframe.setAttribute("height", this.height);
      // frames must have a title for WCAG 2.4.1 (axe frame-title)
      this.__iframe.setAttribute("title", this.title || "Embedded content");
      // created frames need the load listener as well or loading never
      // clears and the slotted content stays hidden forever
      this.__iframe.addEventListener("load", this.__iframeLoadingCallback);
      const safeSource = this._safeSource(this.source);
      this.source = safeSource;
      this._loadFrame(safeSource);
      // PDFs can't work if this security is applied so we need to check
      this._applySandbox(this.__iframe, safeSource);
      this._applyEmbedPolicy(this.__iframe, safeSource);
      this.appendChild(this.__iframe);
    } else {
      // a caller supplied its own <iframe> child (e.g. via a slotted,
      // template-bound light DOM node). By this point any Lit-bound
      // attributes on that child (height/width/src) have been committed,
      // so mirror them onto our own properties. Otherwise our own stale
      // defaults (set before the caller's attributes were committed) would
      // overwrite the caller's real values in updated() below.
      this.height = this.__iframe.getAttribute("height") || this.height;
      this.width = this.__iframe.getAttribute("width") || this.width;
      // frames must have a title for WCAG 4.1.2 (axe frame-title); keep the
      // author's own title or aria-label when the supplied frame has one
      if (
        this.__iframe &&
        !this.__iframe.getAttribute("title") &&
        !this.__iframe.getAttribute("aria-label")
      ) {
        this.__iframe.setAttribute("title", this.title || "Embedded content");
      }
    }
    if (
      globalThis.HaxStore &&
      globalThis.HaxStore.instance &&
      globalThis.HaxStore.instance.editMode
    ) {
      this.disabled = true;
    }
  }
  /**
   * HTMLElement lifecycle
   */
  connectedCallback() {
    super.connectedCallback();
    // restore what disconnectedCallback released; the HAX editor moves
    // elements by removing and re-adding them
    this.__observer.observe(this, {
      childList: true,
    });
    if (this.__iframe) {
      this.__iframe.addEventListener("load", this.__iframeLoadingCallback);
    }
  }
  disconnectedCallback() {
    super.disconnectedCallback();
    if (this.__iframe) {
      this.__iframe.removeEventListener("load", this.__iframeLoadingCallback);
    }
    this.__observer.disconnect();
  }
  /** A frame of our own for source, when the author supplied none */
  _makeFrame() {
    const safeSource = this._safeSource(this.source);
    this.__iframe = globalThis.document.createElement("iframe");
    this.__iframe.setAttribute("width", this.width);
    this.__iframe.setAttribute("height", this.height);
    // frames must have a title for WCAG 2.4.1 (axe frame-title)
    this.__iframe.setAttribute("title", this.title || "Embedded content");
    // created frames need the load listener as well or loading never
    // clears and the slotted content stays hidden forever
    this.__iframe.addEventListener("load", this.__iframeLoadingCallback);
    this._applySandbox(this.__iframe, safeSource);
    this._loadFrame(safeSource);
    this._applyEmbedPolicy(this.__iframe, safeSource);
    this.appendChild(this.__iframe);
  }
  /**
   * LitElement lifecycle — derive reactive state before render
   */
  willUpdate(changedProperties) {
    if (super.willUpdate) super.willUpdate(changedProperties);
    // Sanitize source and derive isPDF in willUpdate so reactive sets batch
    // into the current update cycle. Setting source/isPDF in updated()
    // scheduled a redundant second update (Lit change-in-update warning).
    if (changedProperties.has("source")) {
      const safeSource = this._safeSource(this.source);
      if (safeSource !== this.source) {
        this.source = safeSource;
      }
      this.isPDF = false;
      if (safeSource && safeSource.endsWith(".pdf")) {
        this.isPDF = true;
      }
    }
    if (changedProperties.has("manifest") || changedProperties.has("source")) {
      this._labSource = null;
    }
    if (this.manifest && !this._labReady) {
      // only a block with a lab loads the code for one
      import("./lib/iframe-loader-lab.js").then(() => {
        this._labReady = true;
      });
    }
  }
  /**
   * LitElement lifecycle — DOM side-effects post render
   */
  updated(changedProperties) {
    if (super.updated) {
      super.updated(changedProperties);
    }
    if (this.manifest) {
      this._dropFrame();
      return;
    }
    // the manifest was taken away: back to a plain frame
    if (
      changedProperties.has("manifest") &&
      !this.__iframe &&
      this.hasUpdated
    ) {
      this._makeFrame();
    }
    // a change of consent re-renders without a property change: follow it
    if (this.__iframe && !changedProperties.has("source")) {
      this._loadFrame(this._safeSource(this.source));
    }
    let reframe = false;
    changedProperties.forEach((oldValue, propName) => {
      if (propName === "isPDF" && this.__iframe) {
        this._applySandbox(this.__iframe, this._safeSource(this.source));
      } else if (propName === "source") {
        const safeSource = this._safeSource(this.source);
        if (this.__iframe) {
          this._applySandbox(this.__iframe, safeSource);
          this._loadFrame(safeSource);
          this._applyEmbedPolicy(this.__iframe, safeSource);
        } else {
          this._makeFrame();
        }
      } else if (["height", "width"].includes(propName)) {
        if (this.__iframe) {
          this.__iframe.setAttribute(propName, this[propName]);
        }
      } else if (
        IFRAME_LOADER_PERMISSIONS.includes(propName) &&
        this.__iframe &&
        oldValue !== undefined &&
        !changedProperties.has("source")
      ) {
        // a frame keeps the sandbox and allow it loaded with, so a changed
        // permission only takes effect once the frame loads again
        const safeSource = this._safeSource(this.source);
        const sandboxChanged = this._applySandbox(this.__iframe, safeSource);
        const allowBefore = this.__iframe.getAttribute("allow");
        this._applyEmbedPolicy(this.__iframe, safeSource);
        if (
          sandboxChanged ||
          allowBefore !== this.__iframe.getAttribute("allow")
        ) {
          reframe = true;
        }
      }
    });
    if (reframe && this.__iframe.getAttribute("src")) {
      const src = this.__iframe.getAttribute("src");
      this.__iframe.removeAttribute("src");
      this.__iframe.setAttribute("src", src);
    }
  }
  // the plain address may be on another host, which has its own consent
  _labPlain(e) {
    this._labSource = e.detail.source;
  }
  _labApprove(e) {
    const { manifest, lab, approved } = e.detail;
    this.manifest = manifest;
    this.lab = lab;
    this.approved = approved;
  }
  render() {
    if (!this._consent.allowed) {
      // the panel stands where the frame will be; the frame waits, unloaded.
      // Its own wrapper (not #container), so the edit-mode dimming of the
      // frame preview never lowers the consent text's contrast
      return html`
        <div id="consent">${this._consent.gate()}</div>
        <div id="slot" style="display: none"><slot></slot></div>
      `;
    }
    if (this.manifest) {
      return html`<div id="lab">
        ${
          this._labReady
            ? html`<iframe-loader-lab
                .manifest="${this.manifest}"
                .lab="${this.lab || ""}"
                .version="${this.version || ""}"
                .approved="${this.approved || ""}"
                .source="${this.source || ""}"
                .labTitle="${this.title || ""}"
                .height="${String(this.height)}"
                .sandbox="${this._sandboxFor(this.manifest)}"
                .localNetwork="${this.localNetwork}"
                .editing="${this.disabled}"
                @iframe-loader-lab-plain="${this._labPlain}"
                @iframe-loader-lab-approve="${this._labApprove}"
              ></iframe-loader-lab>`
            : ""
        }
      </div>`;
    }
    return html`
      <div id="container" class="${this.loading ? "loading" : "loaded"}">
        <div id="loading-screen" style="height:${this.height}px;">
          <loading-indicator ?loading="${this.loading}"></loading-indicator>
        </div>
        <div id="slot" ?inert="${this.loading}">
          <slot></slot>
        </div>
      </div>
    `;
  }
}
globalThis.customElements.define(IframeLoader.tag, IframeLoader);
