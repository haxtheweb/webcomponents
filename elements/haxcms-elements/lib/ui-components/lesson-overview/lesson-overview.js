/**
 * Copyright 2022 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { html, css } from "lit";
import { DDD } from "@haxtheweb/d-d-d/d-d-d.js";
import {
  DDDBlockStyles,
  renderDDDBlockHeader,
} from "@haxtheweb/d-d-d/lib/DDDBlock.js";
import { IntersectionObserverMixin } from "@haxtheweb/intersection-element/lib/IntersectionObserverMixin.js";
import { I18NMixin } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";
import { store } from "@haxtheweb/haxcms-elements/lib/core/haxcms-site-store.js";
import { autorun, toJS } from "mobx";
import "@haxtheweb/simple-icon/lib/simple-icon-lite.js";
import "@haxtheweb/simple-icon/lib/simple-icons.js";
import "@haxtheweb/hax-iconset/lib/simple-hax-iconset.js";
import "./lib/lesson-highlight.js";
import {
  outline,
  lessonFor,
  pagesUnder,
  lessonStats,
  roundMinutes,
} from "./lib/lesson-stats.js";

// a list item from settings: {text} from the HAX editor, or a string
const itemText = (o) => (o && typeof o === "object" ? o.text || "" : o);

// the highlights shown when the author placed no smart ones, in order
const OWN = [
  "readTime",
  "selfChecks",
  "video",
  "audio",
  "playlists",
  "images",
  "pages",
];

/**
 * `lesson-overview`
 * Opens a lesson (haxtheweb/issues#1135): how long it takes in plain words
 * ("About 7 minutes"), what the reader will meet (pages, things to try,
 * video, audio, playlists, images), optional objectives and things to have
 * ready, and a way in from the lesson's own page.
 *
 * Everything is counted in the browser from the site's own pages
 * (lib/lesson-stats.js), so it works on a static site with no service.
 * Video and audio add their own time when their length was saved with them
 * (video-player and audio-player save it as media-duration); media without
 * one shows as "plus media".
 *
 * Content made before keeps working: the prefix and default slots, and
 * every lesson-highlight smart key (objectives, pages, readTime,
 * selfChecks, video, videoLength, audio, images, dataTables), plus
 * playlists. With no smart highlights authored, it shows its own.
 *
 * @demo demo/index.html
 * @element lesson-overview
 */
class LessonOverview extends I18NMixin(IntersectionObserverMixin(DDD)) {
  static get tag() {
    return "lesson-overview";
  }

  constructor() {
    super();
    this.t = this.t || {};
    this.t = {
      ...this.t,
      hour: "hour",
      hours: "hours",
      minute: "minute",
      minutes: "minutes",
      // each count has one and many ("1 Video", "2 Videos")
      lessonAudioCount: "{count} Audio clips",
      lessonAudioCountOne: "{count} Audio clip",
      lessonImagesCount: "{count} Images",
      lessonImagesCountOne: "{count} Image",
      lessonObjectivesCount: "{count} Objectives",
      lessonObjectivesCountOne: "{count} Objective",
      lessonObjectivesSubtitle: "Goals for you as you learn",
      lessonDataTablesCount: "{count} Data tables",
      lessonDataTablesCountOne: "{count} Data table",
      lessonPagesCount: "{count} Pages",
      lessonPagesCountOne: "{count} Page",
      lessonLearningObjectivesCount: "{count} learning objectives",
      lessonLearningObjectivesCountOne: "{count} learning objective",
      lessonImagesLowerCount: "{count} images",
      lessonImagesLowerCountOne: "{count} image",
      lessonDataTablesLowerCount: "{count} data tables",
      lessonDataTablesLowerCountOne: "{count} data table",
      lessonApproxReading: "Approx. {time} of reading",
      lessonReadingEstimate: "This is just an estimate of words to read",
      lessonInteractiveItemsCount: "{count} Interactive items",
      lessonInteractiveItemsCountOne: "{count} Interactive item",
      lessonSelfChecksSubtitle:
        "Questions, self checks and other things to try as you learn",
      lessonActivityTime: "About {time} of things to try",
      lessonVideosCount: "{count} Videos",
      lessonVideosCountOne: "{count} Video",
      lessonPlaylistsCount: "{count} Playlists",
      lessonPlaylistsCountOne: "{count} Playlist",
      lessonVideoLength: "{time} of video",
      lessonAudioLength: "{time} of audio",
      lessonMediaSubtitle: "Watch or listen; its time adds to the estimate",
      lessonValueOfKey: "{value} of {key}",
      lessonOverview: "Lesson overview",
      lessonTakes: "This lesson takes",
      lessonAbout: "About {time}",
      lessonPlusMore: "plus {more}",
      lessonPlusMediaOnly: "plus media",
      lessonEstimateJoin: "{time}, {plus}",
      lessonOtherMedia: "other media",
      lessonEstimateHow:
        "Estimated from the lesson's own pages: about 200 words a minute and a minute and a half for each thing to try.",
      lessonEstimateHowMedia:
        "Estimated from the lesson's own pages: about 200 words a minute and a minute and a half for each thing to try, plus the length of its video and audio where it's known.",
      lessonObjectivesTitle: "By the end you will be able to",
      lessonNeedsTitle: "You'll need",
      lessonStart: "Start the lesson",
    };
    this.registerLocalization({
      context: this,
      namespace: "haxcms",
      localesPath:
        new URL("../../../locales/haxcms.en.json", import.meta.url).href +
        "/../",
    });
    this.ancestor = null;
    this.lesson = "";
    this.objectives = [];
    this.needs = [];
    this.hideEstimate = false;
    this._stats = null;
    this._lesson = null;
    this._first = null;
    this._authored = false;
  }

  static get properties() {
    return {
      ...super.properties,
      /** the page whose lesson to describe; empty is this page's lesson */
      ancestor: { type: String },
      /** the lesson's page id; the same as ancestor, for new content */
      lesson: { type: String },
      /** what learners will be able to do, one each ({text}, or a string) */
      objectives: { type: Array },
      /** what to have ready (materials, accounts, set up), one each */
      needs: { type: Array },
      /** hide the time estimate and the counts */
      hideEstimate: { type: Boolean, attribute: "hide-estimate" },
      _stats: { state: true },
      _lesson: { state: true },
      _first: { state: true },
      _authored: { state: true },
    };
  }

  connectedCallback() {
    super.connectedCallback();
    // another page, or the outline changed: count again
    this.__off = autorun(() => {
      toJS(store.manifest);
      toJS(store.activeId);
      if (this.elementVisible) {
        this.getSmartData();
      }
    });
  }

  disconnectedCallback() {
    if (this.__off) {
      this.__off();
      this.__off = null;
    }
    super.disconnectedCallback();
  }

  updated(changedProperties) {
    if (super.updated) {
      super.updated(changedProperties);
    }
    if (
      this.elementVisible &&
      (changedProperties.has("elementVisible") ||
        changedProperties.has("lesson") ||
        changedProperties.has("ancestor"))
    ) {
      this.getSmartData();
    }
  }

  /**
   * Count the lesson in the browser and fill in the smart highlights.
   * The argument (a site) is accepted for callers from before; the count always reads
   * the site on the page.
   */
  async getSmartData(_manualSite = null) {
    const items = outline();
    const lesson = lessonFor(
      items,
      toJS(store.activeItem),
      this.lesson || this.ancestor,
    );
    this._lesson = lesson;
    this._authored = !!this.querySelector("lesson-highlight[smart]");
    if (!lesson) {
      this._stats = null;
      this.querySelectorAll("lesson-highlight[smart]").forEach((item) => {
        item.hidden = true;
        item.loading = false;
      });
      return;
    }
    // Start the lesson: only on the lesson's own page, where the author put
    // the overview to open it
    const pages = pagesUnder(items, lesson.id);
    this._first = toJS(store.activeId) === lesson.id ? pages[1] || null : null;
    this.querySelectorAll("lesson-highlight[smart]").forEach((item) => {
      item.hidden = false;
      item.loading = true;
    });
    const s = await lessonStats(lesson, items);
    this._stats = s;
    this.updateSmartHighlightElements(this._smartData(s));
  }

  // the counts under the names the smart highlights have always used
  _smartData(s) {
    return {
      pages: s.pages,
      readTime: s.readingMinutes,
      objectives: s.objectives || (this.objectives || []).length,
      images: s.images,
      dataTables: s.dataTables,
      selfChecks: s.activities,
      video: s.videos,
      // only when every video's length is known
      videoLength: s.videos && !s.videoUnknown ? s.videoSeconds : 0,
      audio: s.audio,
      playlists: s.playlists,
    };
  }

  // a count in words, one or many: "1 Video", "2 Videos"
  _n(key, value) {
    const one = this.t[`${key}One`];
    return (value === 1 && one ? one : this.t[key]).replace(
      "{count}",
      () => value,
    );
  }

  // "1 hour, 5 minutes"
  _hoursMinutes(value) {
    const t = this.t;
    const out = [];
    const hours = Math.floor(value / 60);
    const minutes = Math.floor(value - hours * 60);
    if (hours) {
      out.push(`${hours} ${hours === 1 ? t.hour : t.hours}`);
    }
    if (minutes) {
      out.push(`${minutes} ${minutes === 1 ? t.minute : t.minutes}`);
    }
    return out.join(", ");
  }

  // seconds of media as minutes in words, rounded up
  _mediaTime(seconds) {
    return this._hoursMinutes(Math.max(1, Math.ceil(seconds / 60)));
  }

  /** what a smart key shows: its title, subtitle and icon */
  _highlightFor(key, value, data) {
    const t = this.t;
    const s = this._stats || {};
    switch (key) {
      case "audio":
        return {
          title: this._n("lessonAudioCount", value),
          subtitle:
            !s.audioUnknown && s.audioSeconds
              ? t.lessonAudioLength.replace("{time}", () =>
                  this._mediaTime(s.audioSeconds),
                )
              : t.lessonMediaSubtitle,
          icon: "av:music-video",
        };
      case "playlists":
        return {
          title: this._n("lessonPlaylistsCount", value),
          subtitle: t.lessonMediaSubtitle,
          icon: "av:playlist-play",
        };
      case "images":
        return {
          title: this._n("lessonImagesCount", value),
          icon: "image:image",
        };
      case "objectives":
        return {
          title: this._n("lessonObjectivesCount", value),
          subtitle: t.lessonObjectivesSubtitle,
          icon: "editor:format-list-numbered",
        };
      case "dataTables":
        return {
          title: this._n("lessonDataTablesCount", value),
          icon: "image:grid-on",
        };
      case "pages": {
        const more = [];
        if (data.objectives) {
          more.push(this._n("lessonLearningObjectivesCount", data.objectives));
        }
        // content from before with no images highlight of its own hears
        // about them here, as it did
        if (
          data.images &&
          this._authored &&
          !this.querySelector('lesson-highlight[smart="images"]')
        ) {
          more.push(this._n("lessonImagesLowerCount", data.images));
        }
        if (data.dataTables) {
          more.push(this._n("lessonDataTablesLowerCount", data.dataTables));
        }
        return {
          title: this._n("lessonPagesCount", value),
          subtitle: more.join(", "),
          icon: "editor:insert-drive-file",
        };
      }
      case "readTime":
        return {
          title: t.lessonApproxReading.replace("{time}", () =>
            this._hoursMinutes(value),
          ),
          subtitle: t.lessonReadingEstimate,
          icon: "communication:import-contacts",
        };
      case "selfChecks":
        return {
          title: this._n("lessonInteractiveItemsCount", value),
          subtitle: s.activityMinutes
            ? t.lessonActivityTime.replace("{time}", () =>
                this._hoursMinutes(s.activityMinutes),
              )
            : t.lessonSelfChecksSubtitle,
          icon: "hardware:videogame-asset",
        };
      case "video":
        return {
          title: this._n("lessonVideosCount", value),
          subtitle: data.videoLength
            ? t.lessonVideoLength.replace("{time}", () =>
                this._mediaTime(data.videoLength),
              )
            : t.lessonMediaSubtitle,
          icon: "av:play-circle-outline",
        };
      case "videoLength":
        return {
          title: t.lessonVideoLength.replace("{time}", () =>
            this._mediaTime(value),
          ),
          icon: "av:play-circle-outline",
        };
      default:
        return {
          title: t.lessonValueOfKey
            .replace("{value}", () => value)
            .replace("{key}", () => key),
          icon: "hardware:videogame-asset",
        };
    }
  }

  /**
   * Find the authored smart highlights and set their data; one with no
   * count (a key that isn't known, or a count of 0) hides
   */
  updateSmartHighlightElements(data) {
    this.querySelectorAll("lesson-highlight[smart]").forEach((item) => {
      if (!(item.getAttribute("smart") in data)) {
        item.loading = false;
        item.hidden = true;
      }
    });
    Object.keys(data).forEach((key) => {
      const item = this.querySelector(`lesson-highlight[smart="${key}"]`);
      if (!item) {
        return;
      }
      const value = data[key];
      item.loading = false;
      if (!value) {
        item.hidden = true;
        return;
      }
      item.loaded = true;
      const h = this._highlightFor(key, value, data);
      item.title = h.title;
      if (h.subtitle !== undefined) {
        item.subtitle = h.subtitle;
      }
      item.icon = h.icon;
    });
  }

  /**
   * The headline in two parts: reading and things to try ("About 7
   * minutes"), and what media adds ("plus 11 minutes of video and other
   * media", "plus media"; empty with no media). Video and audio count
   * where their length is known; the rest is "media".
   * @returns {{time: string, plus: string}}
   */
  estimateParts(s = this._stats) {
    if (!s) {
      return { time: "", plus: "" };
    }
    const t = this.t;
    const time = t.lessonAbout.replace("{time}", () =>
      this._hoursMinutes(roundMinutes(s.readingMinutes + s.activityMinutes)),
    );
    if (!s.media) {
      return { time, plus: "" };
    }
    const more = [];
    if (s.videoSeconds) {
      more.push(
        t.lessonVideoLength.replace("{time}", () =>
          this._mediaTime(s.videoSeconds),
        ),
      );
    }
    if (s.audioSeconds) {
      more.push(
        t.lessonAudioLength.replace("{time}", () =>
          this._mediaTime(s.audioSeconds),
        ),
      );
    }
    if (!more.length) {
      return { time, plus: t.lessonPlusMediaOnly };
    }
    if (s.mediaUnknown) {
      more.push(t.lessonOtherMedia);
    }
    const lang =
      globalThis.document.documentElement.getAttribute("lang") || undefined;
    let list = more.join(", ");
    try {
      list = new Intl.ListFormat(lang, {
        style: "long",
        type: "conjunction",
      }).format(more);
    } catch {
      // an unknown language tag: the plain list reads fine
    }
    return { time, plus: t.lessonPlusMore.replace("{more}", () => list) };
  }

  /** the headline as one line of text ("About 7 minutes, plus media") */
  estimate(s = this._stats) {
    const { time, plus } = this.estimateParts(s);
    return plus
      ? this.t.lessonEstimateJoin
          .replace("{time}", () => time)
          .replace("{plus}", () => plus)
      : time;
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
        .takes {
          margin: var(--ddd-spacing-0);
          font-size: var(--ddd-font-size-xs);
          font-weight: var(--ddd-font-weight-medium);
          color: light-dark(
            var(--ddd-theme-default-coalyGray),
            var(--ddd-theme-default-limestoneLight)
          );
        }
        .time {
          margin: var(--ddd-spacing-0) var(--ddd-spacing-0) var(--ddd-spacing-4);
          font-size: var(--ddd-font-size-l);
          font-weight: var(--ddd-font-weight-bold);
          line-height: var(--ddd-lh-120);
        }
        /* what media adds sits under the time, smaller, so a long list
           of it reads on a phone */
        .time .plus {
          display: block;
          margin-top: var(--ddd-spacing-1);
          font-size: var(--ddd-font-size-s);
          font-weight: var(--ddd-font-weight-medium);
          line-height: var(--ddd-lh-140);
        }
        .time .plus:empty {
          display: none;
        }
        .counts,
        .counts ::slotted(*) {
          box-sizing: border-box;
        }
        .counts {
          display: grid;
          grid-template-columns: repeat(
            auto-fit,
            minmax(min(220px, 100%), 1fr)
          );
          gap: var(--ddd-spacing-2);
          margin-bottom: var(--ddd-spacing-2);
        }
        .counts[hidden] {
          display: none;
        }
        .counts ::slotted(lesson-highlight) {
          margin: var(--ddd-spacing-0);
          min-width: 0;
        }
        .how {
          margin: var(--ddd-spacing-0) var(--ddd-spacing-0) var(--ddd-spacing-4);
          font-size: var(--ddd-font-size-4xs);
          color: light-dark(
            var(--ddd-theme-default-coalyGray),
            var(--ddd-theme-default-limestoneLight)
          );
        }
        h3 {
          margin: var(--ddd-spacing-4) var(--ddd-spacing-0) var(--ddd-spacing-2);
          font-size: var(--ddd-font-size-s);
        }
        ul {
          margin: var(--ddd-spacing-0);
          padding-inline-start: var(--ddd-spacing-6);
        }
        li {
          margin-bottom: var(--ddd-spacing-1);
        }
        .ddd-block-body a.start {
          display: inline-flex;
          align-items: center;
          gap: var(--ddd-spacing-2);
          margin-top: var(--ddd-spacing-5);
          min-height: var(--ddd-spacing-11);
          padding: var(--ddd-spacing-2) var(--ddd-spacing-5);
          border-radius: var(--ddd-radius-sm);
          border: var(--ddd-border-sm);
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
          font-weight: var(--ddd-font-weight-bold);
          text-decoration: none;
        }
        .ddd-block-body a.start:hover,
        .ddd-block-body a.start:focus-visible {
          text-decoration: underline;
        }
        .ddd-block-body a.start:focus-visible {
          outline: var(--ddd-focus-ring);
          outline-offset: var(--ddd-focus-offset);
        }
      `,
    ];
  }

  render() {
    if (!this.elementVisible) {
      return html``;
    }
    const s = this._stats;
    const data = s ? this._smartData(s) : null;
    const own =
      s && !this._authored
        ? OWN.filter((k) => data[k]).map((k) =>
            this._highlightFor(k, data[k], data),
          )
        : [];
    return html`<div
      class="wrapper ddd-block"
      role="group"
      aria-labelledby="hdr"
    >
      ${renderDDDBlockHeader({
        id: "hdr",
        icon: "maps:map",
        label: this.t.lessonOverview,
        title: this._lesson ? this._lesson.title : "",
      })}
      <div class="ddd-block-body">
        ${
          s && !this.hideEstimate
            ? html`<p class="takes">${this.t.lessonTakes}</p>
                <p class="time">
                  ${this.estimateParts(s).time}<span class="plus"
                    >${this.estimateParts(s).plus}</span
                  >
                </p>`
            : ""
        }
        <slot name="prefix"></slot>
        <div class="counts" ?hidden="${this.hideEstimate}">
          <slot></slot>
          ${own.map(
            (h) =>
              html`<lesson-highlight
                icon="${h.icon}"
                title="${h.title}"
                subtitle="${h.subtitle || ""}"
              ></lesson-highlight>`,
          )}
        </div>
        ${
          s && !this.hideEstimate
            ? html`<p class="how">
                ${
                  s.media
                    ? this.t.lessonEstimateHowMedia
                    : this.t.lessonEstimateHow
                }
              </p>`
            : ""
        }
        ${
          this.objectives && this.objectives.length
            ? html`<h3>${this.t.lessonObjectivesTitle}</h3>
                <ul>
                  ${this.objectives.map((o) => html`<li>${itemText(o)}</li>`)}
                </ul>`
            : ""
        }
        ${
          this.needs && this.needs.length
            ? html`<h3>${this.t.lessonNeedsTitle}</h3>
                <ul>
                  ${this.needs.map((o) => html`<li>${itemText(o)}</li>`)}
                </ul>`
            : ""
        }
        ${
          this._first
            ? html`<a class="start" href="${this._first.slug}"
                >${this.t.lessonStart}
                <simple-icon-lite
                  icon="icons:arrow-forward"
                  aria-hidden="true"
                ></simple-icon-lite
              ></a>`
            : ""
        }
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
globalThis.customElements.define(LessonOverview.tag, LessonOverview);
export { LessonOverview };
