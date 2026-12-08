/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { html, css } from "lit";
import { DDD } from "@haxtheweb/d-d-d/d-d-d.js";
import {
  DDDBlockStyles,
  renderDDDBlockHeader,
} from "@haxtheweb/d-d-d/lib/DDDBlock.js";
import { I18NMixin } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";
import { store } from "@haxtheweb/haxcms-elements/lib/core/haxcms-site-store.js";
import { autorun, toJS } from "mobx";
import "@haxtheweb/simple-icon/lib/simple-icon-lite.js";
import "@haxtheweb/simple-icon/lib/simple-icons.js";
import {
  outline,
  lessonFor,
  pagesUnder,
  nextLesson,
} from "./lib/lesson-stats.js";

// Security: an authored link only ever becomes a page in the site or a web
// address (relative, http or https), never a script or data URL
const safeHref = (href) => {
  const v = String(href || "").trim();
  if (!v) {
    return "";
  }
  try {
    const u = new URL(v, globalThis.document.baseURI);
    return u.protocol === "http:" || u.protocol === "https:" ? v : "";
  } catch {
    return "";
  }
};

// a list item from settings: {text} from the HAX editor, or a string
const itemText = (o) => (o && typeof o === "object" ? o.text || "" : o);

/**
 * `lesson-end-cap`
 * Closes a lesson (haxtheweb/issues#1135): what was covered (the lesson's
 * pages, from the site outline), the author's key points, a check-in (what
 * the author puts inside, usually a self-reflective-nudge), and where to go
 * next: the next lesson from the outline, a link the author sets, or back
 * to the start of the lesson. Outside HAXcms the authored parts show.
 *
 * @demo demo/index.html
 * @element lesson-end-cap
 */
class LessonEndCap extends I18NMixin(DDD) {
  static get tag() {
    return "lesson-end-cap";
  }

  constructor() {
    super();
    this.t = this.t || {};
    this.t = {
      ...this.t,
      lessonEndCapLabel: "Lesson wrap-up",
      lessonEndCapFinished: "You reached the end of {title}",
      lessonEndCapCovered: "What you covered",
      lessonEndCapPoints: "Key points",
      lessonEndCapNext: "Next: {title}",
      lessonEndCapAgain: "Back to the start of this lesson",
    };
    this.registerLocalization({
      context: this,
      namespace: "haxcms",
      localesPath:
        new URL("../../../locales/haxcms.en.json", import.meta.url).href +
        "/../",
    });
    this.lesson = "";
    this.points = [];
    this.nextLabel = "";
    this.nextLink = "";
    this._lesson = null;
    this._pages = [];
    this._next = null;
  }

  static get properties() {
    return {
      ...super.properties,
      /** the lesson's page id; empty is this page's lesson */
      lesson: { type: String },
      /** the key points to take away, one each ({text}, or a string) */
      points: { type: Array },
      /** text for the way forward, instead of the next lesson's title */
      nextLabel: { type: String, attribute: "next-label" },
      /** where the way forward goes, instead of the next lesson */
      nextLink: { type: String, attribute: "next-link" },
      _lesson: { state: true },
      _pages: { state: true },
      _next: { state: true },
    };
  }

  connectedCallback() {
    super.connectedCallback();
    this.__off = autorun(() => {
      toJS(store.manifest);
      const here = toJS(store.activeId);
      const items = outline();
      const lesson = lessonFor(items, toJS(store.activeItem), this.lesson);
      this._lesson = lesson;
      // the lesson's pages, not its own page or the one this is on
      this._pages = lesson
        ? pagesUnder(items, lesson.id)
            .slice(1)
            .filter((p) => p.id !== here)
        : [];
      this._next = nextLesson(items, lesson);
    });
  }

  disconnectedCallback() {
    if (this.__off) {
      this.__off();
      this.__off = null;
    }
    super.disconnectedCallback();
  }

  static get styles() {
    return [
      super.styles,
      DDDBlockStyles,
      css`
        :host {
          display: block;
          margin: var(--ddd-spacing-6) 0;
        }
        .ddd-block-body {
          padding: var(--ddd-spacing-4) var(--ddd-spacing-5)
            var(--ddd-spacing-5);
        }
        h3 {
          margin: var(--ddd-spacing-4) var(--ddd-spacing-0) var(--ddd-spacing-2);
          font-size: var(--ddd-font-size-s);
        }
        h3:first-child {
          margin-top: var(--ddd-spacing-0);
        }
        ul {
          margin: var(--ddd-spacing-0);
          padding-inline-start: var(--ddd-spacing-6);
        }
        li {
          margin-bottom: var(--ddd-spacing-1);
        }
        .covered a {
          color: light-dark(
            var(--ddd-theme-default-link),
            var(--ddd-theme-default-linkLight)
          );
        }
        .check {
          margin-top: var(--ddd-spacing-4);
        }
        .ways {
          display: flex;
          flex-wrap: wrap;
          gap: var(--ddd-spacing-3);
          align-items: center;
          margin-top: var(--ddd-spacing-5);
        }
        .ddd-block-body a.next,
        .ddd-block-body a.again {
          display: inline-flex;
          align-items: center;
          gap: var(--ddd-spacing-2);
          min-height: var(--ddd-spacing-11);
          padding: var(--ddd-spacing-2) var(--ddd-spacing-5);
          border-radius: var(--ddd-radius-sm);
          border: var(--ddd-border-sm);
          font-weight: var(--ddd-font-weight-bold);
          text-decoration: none;
        }
        .ddd-block-body a.next {
          border-color: light-dark(
            var(--ddd-theme-default-coalyGray),
            var(--ddd-theme-default-white)
          );
          background-color: light-dark(
            var(--ddd-theme-default-coalyGray),
            var(--ddd-theme-default-white)
          );
          color: light-dark(
            var(--ddd-theme-default-white),
            var(--ddd-theme-default-coalyGray)
          );
        }
        .ddd-block-body a.again {
          border-color: light-dark(
            var(--ddd-theme-default-coalyGray),
            var(--ddd-theme-default-limestoneLight)
          );
          background-color: transparent;
          color: inherit;
        }
        .ddd-block-body a.next:hover,
        .ddd-block-body a.next:focus-visible,
        .ddd-block-body a.again:hover,
        .ddd-block-body a.again:focus-visible {
          text-decoration: underline;
        }
        .ddd-block-body a.next:focus-visible,
        .ddd-block-body a.again:focus-visible {
          outline: var(--ddd-focus-ring);
          outline-offset: var(--ddd-focus-offset);
        }
      `,
    ];
  }

  render() {
    const t = this.t;
    const title = this._lesson ? this._lesson.title : "";
    const nextHref =
      safeHref(this.nextLink) || (this._next ? this._next.slug : "");
    const nextText =
      this.nextLabel ||
      (this._next
        ? t.lessonEndCapNext.replace("{title}", () => this._next.title)
        : "");
    return html`<div class="ddd-block" role="group" aria-labelledby="hdr">
      ${renderDDDBlockHeader({
        id: "hdr",
        icon: "icons:flag",
        label: t.lessonEndCapLabel,
        title: title
          ? t.lessonEndCapFinished.replace("{title}", () => title)
          : "",
      })}
      <div class="ddd-block-body">
        ${
          this._pages.length
            ? html`<h3>${t.lessonEndCapCovered}</h3>
                <ul class="covered">
                  ${this._pages.map(
                    (p) => html`<li><a href="${p.slug}">${p.title}</a></li>`,
                  )}
                </ul>`
            : ""
        }
        ${
          this.points && this.points.length
            ? html`<h3>${t.lessonEndCapPoints}</h3>
                <ul>
                  ${this.points.map((o) => html`<li>${itemText(o)}</li>`)}
                </ul>`
            : ""
        }
        <div class="check"><slot></slot></div>
        <div class="ways">
          ${
            nextHref && nextText
              ? html`<a class="next" href="${nextHref}"
                  >${nextText}
                  <simple-icon-lite
                    icon="icons:arrow-forward"
                    aria-hidden="true"
                  ></simple-icon-lite
                ></a>`
              : ""
          }
          ${
            this._lesson
              ? html`<a class="again" href="${this._lesson.slug}"
                  >${t.lessonEndCapAgain}</a
                >`
              : ""
          }
        </div>
      </div>
    </div>`;
  }

  /**
   * haxProperties integration via file reference
   */
  static get haxProperties() {
    return new URL(`./lib/${this.tag}.haxProperties.json`, import.meta.url)
      .href;
  }
}
globalThis.customElements.define(LessonEndCap.tag, LessonEndCap);
export { LessonEndCap };
