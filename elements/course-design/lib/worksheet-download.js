/**
 * Copyright 2021 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { LitElement, html, css } from "lit";
import { I18NMixin } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";
import "@haxtheweb/simple-icon/lib/simple-icons.js";
import "@haxtheweb/simple-icon/lib/simple-icon-lite.js";
import { CourseDesignLinkRowStyles } from "./course-design-link-row-styles.js";
import { sanitizeURLValue } from "@haxtheweb/utils/lib/url.js";

export class WorksheetDownload extends I18NMixin(LitElement) {
  static get properties() {
    return {
      ...super.properties,
      title: { type: String },
      link: { type: String },
      /**
       * What the file is for readers (Reading, Syllabus, Handout...), shown
       * above the title; empty shows "Worksheet". Visual only: the element
       * is still a worksheet download underneath (haxtheweb/issues#3530)
       */
      label: { type: String },
      /** the file's size in bytes, shown after its type when set */
      fileSize: { type: Number, attribute: "file-size" },
    };
  }
  static get tag() {
    return "worksheet-download";
  }

  static get haxProperties() {
    return new URL("./worksheet-download.haxProperties.json", import.meta.url)
      .href;
  }
  /**
   * Implements haxHooks to tie into life-cycle if hax exists.
   */
  haxHooks() {
    return {
      editModeChanged: "haxeditModeChanged",
      activeElementChanged: "haxactiveElementChanged",
    };
  }
  /**
   * double-check that we are set to inactivate click handlers
   * this is for when activated in a duplicate / adding new content state
   */
  haxactiveElementChanged(el, val) {
    if (val) {
      this._haxstate = val;
    }
  }
  /**
   * Set a flag to test if we should block link clicking on the entire card
   * otherwise when editing in hax you can't actually edit it bc its all clickable.
   * if editMode goes off this helps ensure we also become clickable again
   */
  haxeditModeChanged(val) {
    this._haxstate = val;
  }
  /**
   * special support for HAX since the whole card is selectable
   */
  _clickLink(e) {
    if (this._haxstate) {
      // do not do default
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();
    }
  }
  constructor() {
    super();
    this.t = this.t || {};
    this.t = {
      ...this.t,
      worksheet: "Worksheet",
      download: "Download",
      opensInNewTab: "(opens in a new tab)",
    };
    this.registerLocalization({
      context: this,
      localesPath:
        new URL("../locales/worksheet-download.en.json", import.meta.url).href +
        "/../",
    });
    this.title = "";
    this.link = "";
    this.label = "";
    this.fileSize = null;
  }
  static get styles() {
    return [
      CourseDesignLinkRowStyles,
      css`
        .visually-hidden {
          position: absolute;
          width: 1px;
          height: 1px;
          padding: 0;
          margin: -1px;
          overflow: hidden;
          clip: rect(0 0 0 0);
          white-space: nowrap;
          border: 0;
        }
        .title {
          color: light-dark(
            var(--ddd-theme-default-nittanyNavy),
            var(--ddd-theme-default-white)
          );
        }
      `,
    ];
  }
  /**
   * Upper case file extension of the link (PDF, DOCX...) or empty when the
   * link has no recognisable extension
   */
  get fileType() {
    if (!this.link || typeof this.link !== "string") {
      return "";
    }
    let path = "";
    try {
      // pathname only, so a bare domain (example.com) is not read as a type
      path = new URL(this.link, "https://localhost/").pathname;
    } catch {
      path = this.link.split("#")[0].split("?")[0];
    }
    const file = path.split("/").pop();
    const match = /\.([a-z0-9]{1,5})$/i.exec(file);
    return match ? match[1].toUpperCase() : "";
  }
  /**
   * the size, readable in the page's language ("137 kB", "1.4 MB"), or ""
   * when there is no size to show
   */
  get fileSizeText() {
    const bytes = Number(this.fileSize);
    if (!Number.isFinite(bytes) || bytes <= 0) {
      return "";
    }
    const mb = bytes >= 1000 * 1000;
    const value = mb ? bytes / (1000 * 1000) : Math.max(1, bytes / 1000);
    try {
      return new Intl.NumberFormat(
        this.closest("[lang]")?.getAttribute("lang") || undefined,
        {
          style: "unit",
          unit: mb ? "megabyte" : "kilobyte",
          unitDisplay: "short",
          maximumFractionDigits: mb ? 1 : 0,
        },
      ).format(value);
    } catch {
      return `${Math.round(value)} ${mb ? "MB" : "kB"}`;
    }
  }

  /**
   * true when the link leaves this site: the browser ignores download there
   * and opens a new tab, so screen readers are told
   */
  get opensElsewhere() {
    if (!this.link) {
      return false;
    }
    try {
      const here = globalThis.location ? globalThis.location.href : undefined;
      return new URL(this.link, here).origin !== new URL(here).origin;
    } catch {
      return false;
    }
  }

  render() {
    const type = this.fileType;
    const eyebrow = [
      (this.label || "").trim() || this.t.worksheet,
      type,
      this.fileSizeText,
    ]
      .filter(Boolean)
      .join(" · ");
    return html`
      <div id="button_wrap">
        <a
          class="link-row"
          href="${sanitizeURLValue(this.link, "")}"
          target="_blank"
          download
          rel="noopener noreferrer"
          @click="${this._clickLink}"
        >
          <span class="tile" aria-hidden="true"
            ><simple-icon-lite
              icon="icons:file-download"
              aria-hidden="true"
            ></simple-icon-lite
          ></span>
          <span class="text">
            <span class="eyebrow">${eyebrow}</span>
            <span class="title">${this.title}</span>
          </span>
          <span class="action"
            ><simple-icon-lite
              icon="icons:file-download"
              aria-hidden="true"
            ></simple-icon-lite
            ><span class="tip">${this.t.download}</span></span
          >${
            this.opensElsewhere
              ? html`<span class="visually-hidden"
                  >${this.t.opensInNewTab}</span
                >`
              : ""
          }
        </a>
      </div>
    `;
  }
}
globalThis.customElements.define(WorksheetDownload.tag, WorksheetDownload);
