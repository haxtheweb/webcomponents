/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { LitElement, html, css, nothing } from "lit";
import { DDDSuper } from "@haxtheweb/d-d-d/d-d-d.js";
import { I18NMixin } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";
import { sanitizeURLValue } from "@haxtheweb/utils/lib/url.js";
import "@haxtheweb/simple-icon/lib/simple-icon-lite.js";
import "@haxtheweb/simple-icon/lib/simple-icons.js";
import { connectLab } from "./lab/lab-protocol.js";
import {
  approvalFor,
  checkForWorkbench,
  clampHeight,
  frameAttributes,
  needsOf,
  resolveLab,
} from "./lab/lab-resolve.js";

const LOCALE = /^[A-Za-z]{2,3}(?:-[A-Za-z0-9]{1,8}){0,4}$/;
const MAX_OUTCOMES = 50;

/** An origin as a person reads it. */
function hostOf(origin) {
  try {
    return new URL(origin).host;
  } catch {
    return String(origin);
  }
}
/** Fill {name} placeholders; the values are shown as text. */
function fill(text, values = {}) {
  return String(text).replace(/\{(\w+)\}/g, (match, key) =>
    Object.hasOwn(values, key) ? String(values[key]) : match,
  );
}
/** What the lab is told about the page: its theme and language, nothing else. */
function pageContext() {
  const doc = globalThis.document;
  const dark =
    doc.body.classList.contains("dark-mode") ||
    globalThis.matchMedia("(prefers-color-scheme: dark)").matches;
  const locale = String(doc.documentElement.lang || "").trim();
  return {
    theme: dark ? "dark" : "light",
    ...(LOCALE.test(locale) ? { locale } : {}),
  };
}

/**
 * `iframe-loader-lab`
 * What `iframe-loader` draws when it has a `manifest`: a lab from a lab
 * supplier file (the HAX lab spec, https://github.com/haxtheweb/lab-schema),
 * haxtheweb/issues#3496. Not for use on its own; iframe-loader puts it in
 * place only once the visitor's consent allows the lab's host.
 *
 * Invariants:
 * - nothing from the lab loads before the learner presses Start, and what
 *   the lab says it needs is shown first, as the lab's own claim;
 * - a lab that now needs more than its author approved doesn't load;
 * - the frame has the sandbox iframe-loader gives any other site. It may ask
 *   to reach this computer only when the lab says it needs a local AI and
 *   speaks the protocol, or, for a plain address, when the author allowed it;
 * - what the lab reports is shown as text, and never counted or recorded.
 *
 * @fires iframe-loader-lab-ready - the lab connected: { goals, name, version }
 * @fires iframe-loader-lab-outcome - the lab reported a result: { goal, label, result, evidence }
 * @fires iframe-loader-lab-plain - the supplier file can't be used and the plain address is offered: { source }
 * @fires iframe-loader-lab-approve - the author chose a lab: { manifest, lab, approved }
 * @element iframe-loader-lab
 */
export class IframeLoaderLab extends DDDSuper(I18NMixin(LitElement)) {
  static get tag() {
    return "iframe-loader-lab";
  }
  static get properties() {
    return {
      ...super.properties,
      manifest: { type: String },
      lab: { type: String },
      version: { type: String },
      approved: { type: String },
      /** a plain address to frame when the supplier file can't be used */
      source: { type: String },
      labTitle: { type: String, attribute: "lab-title" },
      height: { type: String },
      /** the sandbox the frame gets */
      sandbox: { type: String },
      localNetwork: { type: Boolean, attribute: "local-network" },
      /** the author is editing the page */
      editing: { type: Boolean, reflect: true },
      _phase: { state: true },
      _lab: { state: true },
      _error: { state: true },
      _outcomes: { state: true },
      _check: { state: true },
      _notice: { state: true },
    };
  }
  constructor() {
    super();
    this.manifest = "";
    this.lab = "";
    this.version = "";
    this.approved = "";
    this.source = "";
    this.labTitle = "";
    this.height = "500";
    this.sandbox = "allow-scripts allow-same-origin";
    this.localNetwork = false;
    this.editing = false;
    this._run = 0;
    this._reset();
    this._check = null;
    this._notice = "";
    this.t = {
      frameTitle: "Lab",
      loading: "Reading the lab's description…",
      needsIntro:
        "{name} runs from {host}. Before it loads, here is what it says version {version} needs:",
      needsUnknown: "{name} runs from {host}. It doesn't say what it needs.",
      needsClaim: "The lab says this about itself. This page can't check it.",
      needsNetworkSelf: "Network: only its own site.",
      needsNetworkOthers: "Network: its own site, and {others}.",
      needsNetworkUnknown: "Network: it doesn't say.",
      needsLocalAI:
        "An AI app on your computer, such as Ollama. Your browser asks you first.",
      needsCamera:
        "Your camera. This page never gives a lab the camera, so open the lab in a new tab to use it.",
      needsOtherVersion:
        "This page uses version {version}. The description is for version {current}, so version {version} may need more.",
      versionUnavailable:
        "The lab doesn't offer version {version}, so its current version is used.",
      plainIntro:
        "The lab's description couldn't be used, so this is a plain page from {host}. We can't say what it needs.",
      start: "Start the lab",
      openNewTab: "Open the lab in a new tab",
      connecting: "The lab is loading.",
      connected: "Connected to {name}.",
      outcomesHeading: "What the lab reports",
      outcomesClaim: "The lab says this about itself. It isn't recorded.",
      resultMet: "Met",
      resultPartly: "Partly met",
      resultNotYet: "Not yet",
      errorAddress:
        "The lab's address must be a secure web address on another site than this one, ending in /.well-known/lab-supplier.json.",
      errorUnavailable:
        "The lab's description couldn't be loaded. Try again later.",
      errorInvalid: "The lab's description isn't valid, so it isn't loaded.",
      errorVersion: "The lab version asked for isn't valid.",
      errorChoose:
        "The lab supplier doesn't list the lab this page asks for. Its author needs to choose one.",
      errorChanged:
        "This lab now asks for more than the page's author approved. It isn't loaded until they approve it again.",
      editIntro: "Learners start the lab here. Nothing loads until they do.",
      editCheck: "Check the labs",
      editSupplier:
        "Labs from {name} ({host}). Nobody has certified this supplier.",
      editNew: "Choose the lab this block uses.",
      editApproved: "You approved this lab, and it asks for nothing more.",
      editGrew:
        "This lab now asks for more than you approved. Learners can't start it until you approve it again.",
      editUse: "Use {name}",
      editApproveAgain: "Approve {name} again",
      editChosen: "Used here",
      editSaved: "{name} is used here. Save the page to keep it.",
      tagProgress: "Reports progress",
      tagComputer: "Reaches your computer",
      tagCamera: "Asks for a camera",
      tagOwnOrigin: "Own site only",
    };
    this.registerLocalization({
      context: this,
      localesPath:
        new URL("../locales/iframe-loader-lab.en.json", import.meta.url).href +
        "/../",
    });
  }
  static get styles() {
    return [
      super.styles,
      css`
        :host {
          display: block;
          font-family: var(--ddd-font-navigation);
        }
        .panel {
          border: var(--ddd-border-sm);
          border-radius: var(--ddd-radius-sm);
          padding: var(--ddd-spacing-5);
          color: light-dark(
            var(--ddd-theme-default-coalyGray),
            var(--ddd-theme-default-white)
          );
          background-color: light-dark(
            var(--ddd-theme-default-white),
            var(--ddd-theme-default-coalyGray)
          );
        }
        h3,
        h4 {
          margin: 0 0 var(--ddd-spacing-2);
          font-size: var(--ddd-font-size-xxs);
        }
        p,
        ul,
        .panel ul li,
        [role="status"] {
          font-family: var(--ddd-font-navigation);
          font-size: var(--ddd-font-size-4xs);
          line-height: var(--ddd-lh-150);
        }
        p,
        ul {
          margin: 0 0 var(--ddd-spacing-3);
          font-size: var(--ddd-font-size-4xs);
          line-height: var(--ddd-lh-150);
          overflow-wrap: anywhere;
        }
        ul {
          padding-inline-start: var(--ddd-spacing-6);
        }
        .labs {
          list-style: none;
          padding: 0;
          max-height: 400px;
          overflow: auto;
        }
        .labs > li {
          border-top: var(--ddd-border-xs);
          padding: var(--ddd-spacing-3) 0;
        }
        .actions {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: var(--ddd-spacing-3);
        }
        button,
        a.open {
          display: inline-flex;
          align-items: center;
          gap: var(--ddd-spacing-2);
          min-height: var(--ddd-spacing-11);
          box-sizing: border-box;
          padding: var(--ddd-spacing-2) var(--ddd-spacing-4);
          border-radius: var(--ddd-radius-xs);
          font-family: inherit;
          font-size: var(--ddd-font-size-4xs);
          font-weight: var(--ddd-font-weight-bold);
        }
        button {
          cursor: pointer;
          border: var(--ddd-border-sm);
          border-color: light-dark(transparent, var(--ddd-theme-default-white));
          color: var(--ddd-theme-default-white);
          background-color: var(--ddd-theme-default-nittanyNavy);
        }
        a.open {
          padding-inline: 0;
          color: light-dark(
            var(--ddd-theme-default-link),
            var(--ddd-theme-default-linkLight)
          );
        }
        button:focus-visible,
        a.open:focus-visible,
        .labs:focus-visible {
          outline: 2px solid currentcolor;
          outline-offset: 2px;
        }
        simple-icon-lite {
          --simple-icon-width: 20px;
          --simple-icon-height: 20px;
        }
        iframe {
          display: block;
          width: 100%;
          border: 0;
        }
        .after {
          margin-top: var(--ddd-spacing-3);
        }
      `,
    ];
  }

  _reset() {
    this._run++;
    if (this._connection) {
      this._connection.close();
    }
    this._connection = null;
    this._phase = "idle";
    this._lab = null;
    this._error = "";
    this._outcomes = [];
  }

  connectedCallback() {
    super.connectedCallback();
    if (this.hasUpdated) {
      this._waitForView();
    }
  }
  disconnectedCallback() {
    this._stopWaiting();
    this._reset();
    super.disconnectedCallback();
  }

  willUpdate(changed) {
    if (super.willUpdate) {
      super.willUpdate(changed);
    }
    const settings = [
      "manifest",
      "lab",
      "version",
      "approved",
      "source",
      "sandbox",
      "localNetwork",
      "editing",
    ];
    if (this.hasUpdated && settings.some((name) => changed.has(name))) {
      this._reset();
      this._again = true;
    }
    // choosing a lab writes the address back as the check read it
    if (
      this._check &&
      this._check.ok &&
      this._check.supplier !== this.manifest
    ) {
      this._check = null;
      this._notice = "";
    }
  }
  firstUpdated(changed) {
    if (super.firstUpdated) {
      super.firstUpdated(changed);
    }
    this._waitForView();
  }
  updated(changed) {
    if (super.updated) {
      super.updated(changed);
    }
    if (this._again) {
      this._again = false;
      this._waitForView();
    }
  }

  // reading the file tells its host the page was opened: not before the
  // block is nearly in view, and not while the author edits
  _waitForView() {
    this._stopWaiting();
    if (this.editing) {
      return;
    }
    this._observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          this._stopWaiting();
          this._resolve();
        }
      },
      { rootMargin: "200px" },
    );
    this._observer.observe(this);
  }
  _stopWaiting() {
    if (this._observer) {
      this._observer.disconnect();
      this._observer = null;
    }
  }

  async _resolve() {
    this._reset();
    const run = this._run;
    this._phase = "reading";
    const found = await resolveLab(
      {
        supplier: this.manifest,
        lab: this.lab,
        version: this.version,
        approved: this.approved,
        src: this.source,
      },
      { pageOrigin: globalThis.location.origin },
    );
    if (run !== this._run) {
      return;
    }
    if (found.ok) {
      this._lab = found;
      this._phase = "ask";
      if (found.mode === "plain") {
        // another host, so another consent: iframe-loader asks for it
        this._emit("iframe-loader-lab-plain", { source: found.labUrl });
      }
    } else {
      this._error = found.error;
      this._phase = "error";
    }
  }

  _emit(name, detail) {
    this.dispatchEvent(
      new CustomEvent(name, { detail, bubbles: true, composed: true }),
    );
  }

  /** The learner pressed Start. */
  async _start() {
    if (this._phase !== "ask") {
      return;
    }
    this._phase = "started";
    await this.updateComplete;
    const holder = this.shadowRoot.querySelector("#frame");
    const lab = this._lab;
    if (!holder || !lab) {
      return;
    }
    const run = this._run;
    const { speaks, src, allow } = frameAttributes(lab, {
      pageOrigin: globalThis.location.origin,
      localNetwork: this.localNetwork,
    });
    const frame = globalThis.document.createElement("iframe");
    frame.setAttribute("title", this._name());
    frame.setAttribute("sandbox", this.sandbox);
    frame.setAttribute("allow", allow);
    frame.setAttribute("referrerpolicy", "strict-origin-when-cross-origin");
    if (globalThis.crossOriginIsolated === true) {
      frame.setAttribute("credentialless", "");
    }
    frame.style.height = `${Math.max(parseInt(this.height, 10) || 500, lab.minHeight)}px`;
    if (speaks) {
      // listening before the frame loads, so its first message is heard
      this._connection = connectLab(frame, {
        labOrigin: lab.labOrigin,
        context: pageContext(),
        onResize: (height) => {
          frame.style.height = `${clampHeight(height)}px`;
        },
        onReady: ({ goals }) => {
          if (run === this._run) {
            this._phase = "connected";
            this._emit("iframe-loader-lab-ready", {
              goals,
              name: lab.name,
              version: lab.version,
            });
          }
        },
        onOutcome: (outcome) => {
          if (run === this._run) {
            this._outcome(outcome);
          }
        },
      });
    }
    frame.setAttribute("src", src);
    holder.replaceChildren(frame);
    // the button that had focus is gone
    frame.focus();
  }

  _outcome({ goal, result, evidence }) {
    const known = (this._connection ? this._connection.goals() || [] : []).find(
      (item) => item.id === goal,
    );
    const next = {
      goal,
      label: known ? known.label : goal,
      result,
      ...(evidence === undefined ? {} : { evidence }),
    };
    const at = this._outcomes.findIndex((item) => item.goal === goal);
    if (at === -1 && this._outcomes.length >= MAX_OUTCOMES) {
      return;
    }
    this._outcomes =
      at === -1
        ? [...this._outcomes, next]
        : this._outcomes.map((item, i) => (i === at ? next : item));
    this._emit("iframe-loader-lab-outcome", { ...next });
  }

  /** Ask the lab what the learner did: { commands, queries, notes, cut }. */
  requestEvidence() {
    return this._connection && this._phase === "connected"
      ? this._connection.requestEvidence()
      : Promise.reject(new Error("the lab is not connected"));
  }

  _name() {
    return this.labTitle || (this._lab && this._lab.name) || this.t.frameTitle;
  }

  // what a lab says it needs, as sentences
  _needs(needs, origin) {
    const n = needsOf({ needs, labOrigin: origin });
    if (!n.known) {
      return [];
    }
    const items = [];
    if (n.network === null) {
      items.push(this.t.needsNetworkUnknown);
    } else if (n.others.length) {
      items.push(
        fill(this.t.needsNetworkOthers, {
          others: n.others.map(hostOf).join(", "),
        }),
      );
    } else {
      items.push(this.t.needsNetworkSelf);
    }
    if (n.localAI) {
      items.push(this.t.needsLocalAI);
    }
    if (n.camera) {
      items.push(this.t.needsCamera);
    }
    return items;
  }

  _errorText(error) {
    return (
      {
        "supplier-fetch": this.t.errorUnavailable,
        "supplier-invalid": this.t.errorInvalid,
        version: this.t.errorVersion,
        "lab-needed": this.t.errorChoose,
        "lab-unknown": this.t.errorChoose,
        "lab-other-supplier": this.t.errorChoose,
        "lab-changed": this.t.errorChanged,
      }[error] || this.t.errorAddress
    );
  }

  render() {
    if (this.editing) {
      return this._renderEditing();
    }
    if (this._phase === "error") {
      return html`<div class="panel" role="alert">
        <p>${this._errorText(this._error)}</p>
      </div>`;
    }
    if (this._phase === "ask") {
      return this._renderAsk();
    }
    if (this._phase === "started" || this._phase === "connected") {
      return this._renderLab();
    }
    return html`<div class="panel" role="status">
      <p>${this.t.loading}</p>
    </div>`;
  }

  _openLink() {
    return html`<a
      class="open"
      href="${sanitizeURLValue(this._lab.labUrl, "")}"
      target="_blank"
      rel="noopener noreferrer"
      ><simple-icon-lite icon="icons:open-in-new"></simple-icon-lite>${
        this.t.openNewTab
      }</a
    >`;
  }

  _renderAsk() {
    const lab = this._lab;
    const host = hostOf(lab.labOrigin);
    const name = this._name();
    const plain = lab.mode === "plain";
    const needs = plain ? [] : this._needs(lab.needs, lab.labOrigin);
    const intro = plain
      ? this.t.plainIntro
      : needs.length
        ? this.t.needsIntro
        : this.t.needsUnknown;
    return html`<div class="panel">
      <h3>${name}</h3>
      <p>${fill(intro, { name, host, version: lab.currentVersion })}</p>
      ${
        needs.length
          ? html`<ul>
              ${needs.map((item) => html`<li>${item}</li>`)}
            </ul>`
          : nothing
      }
      ${
        !plain && lab.version !== lab.currentVersion
          ? html`<p>
              ${fill(this.t.needsOtherVersion, {
                version: lab.version,
                current: lab.currentVersion,
              })}
            </p>`
          : nothing
      }
      ${
        lab.note
          ? html`<p>
              ${fill(this.t.versionUnavailable, { version: this.version })}
            </p>`
          : nothing
      }
      ${plain ? nothing : html`<p>${this.t.needsClaim}</p>`}
      <div class="actions">
        <button type="button" @click="${this._start}">
          <simple-icon-lite icon="av:play-arrow"></simple-icon-lite>${
            this.t.start
          }
        </button>
        ${this._openLink()}
      </div>
    </div>`;
  }

  _renderLab() {
    const results = {
      met: this.t.resultMet,
      partly: this.t.resultPartly,
      not_yet: this.t.resultNotYet,
    };
    const speaks = this._lab.mode === "supplier" && this._lab.protocol;
    return html`<div id="frame"></div>
      <div class="actions after">
        ${
          speaks
            ? html`<span role="status"
                >${
                  this._phase === "connected"
                    ? fill(this.t.connected, { name: this._name() })
                    : this.t.connecting
                }</span
              >`
            : nothing
        }
        ${this._openLink()}
      </div>
      <div aria-live="polite">
        ${
          this._outcomes.length
            ? html`<div class="panel after">
                <h3>${this.t.outcomesHeading}</h3>
                <p>${this.t.outcomesClaim}</p>
                <ul>
                  ${this._outcomes.map(
                    (item) =>
                      html`<li>
                        ${item.label}:
                        ${results[item.result]}${
                          item.evidence ? html` (${item.evidence})` : nothing
                        }
                      </li>`,
                  )}
                </ul>
              </div>`
            : nothing
        }
      </div>`;
  }

  // --- the author, in the editor ------------------------------------

  async _checkLabs() {
    this._notice = this.t.loading;
    const run = this._run;
    const check = await checkForWorkbench(
      { supplier: this.manifest, lab: this.lab, approved: this.approved },
      { pageOrigin: globalThis.location.origin },
    );
    if (run === this._run) {
      this._check = check;
      this._notice = "";
    }
  }
  _use(lab) {
    const choice = approvalFor(this._check, lab.ref);
    if (choice) {
      this._check = { ...this._check, chosen: lab.ref, status: "approved" };
      this._notice = fill(this.t.editSaved, { name: lab.name });
      this._emit("iframe-loader-lab-approve", {
        manifest: choice.supplier,
        lab: choice.lab,
        approved: choice.approved,
      });
    }
  }
  _renderEditing() {
    const check = this._check;
    return html`<div class="panel">
      <h3>${this.labTitle || this.lab || this.t.frameTitle}</h3>
      <p>${this.t.editIntro}</p>
      <div class="actions">
        <button type="button" @click="${this._checkLabs}">
          <simple-icon-lite icon="icons:search"></simple-icon-lite>${
            this.t.editCheck
          }
        </button>
      </div>
      <div role="status">
        ${this._notice ? html`<p class="after">${this._notice}</p>` : nothing}
        ${
          check && !check.ok
            ? html`<p class="after">${this._errorText(check.error)}</p>`
            : nothing
        }
      </div>
      ${check && check.ok ? this._renderLabs(check) : nothing}
    </div>`;
  }
  _renderLabs(check) {
    const tags = {
      progress: this.t.tagProgress,
      computer: this.t.tagComputer,
      camera: this.t.tagCamera,
      "own-origin": this.t.tagOwnOrigin,
    };
    const status = {
      new: this.t.editNew,
      approved: this.t.editApproved,
      grew: this.t.editGrew,
    }[check.status];
    return html`<div class="after">
      <p>
        ${fill(this.t.editSupplier, {
          name: check.identity.name,
          host: hostOf(check.origin),
        })}
        ${this.t.needsClaim}
      </p>
      <p>${status}</p>
      <ul class="labs" tabindex="0" aria-label="${check.identity.name}">
        ${check.labs.map((lab) => {
          const chosen = lab.ref === check.chosen && check.status !== "new";
          const again = chosen && check.status === "grew";
          return html`<li>
            <h4>${lab.name}</h4>
            ${lab.description ? html`<p>${lab.description}</p>` : nothing}
            <ul>
              ${this._needs(lab.needs, check.origin).map(
                (item) => html`<li>${item}</li>`,
              )}
            </ul>
            ${
              lab.tags.length
                ? html`<p>${lab.tags.map((tag) => tags[tag]).join(" · ")}</p>`
                : nothing
            }
            ${
              chosen && !again
                ? html`<p><strong>${this.t.editChosen}</strong></p>`
                : html`<button type="button" @click="${() => this._use(lab)}">
                    <simple-icon-lite icon="icons:check"></simple-icon-lite
                    >${fill(again ? this.t.editApproveAgain : this.t.editUse, {
                      name: lab.name,
                    })}
                  </button>`
            }
          </li>`;
        })}
      </ul>
    </div>`;
  }
}
globalThis.customElements.define(IframeLoaderLab.tag, IframeLoaderLab);
