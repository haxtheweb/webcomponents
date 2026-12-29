/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { LitElement, html, css, nothing } from "lit";
import { I18NMixin } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";
import { HaxUiAdminIcons } from "@haxtheweb/d-d-d/lib/HaxUiAdminIcons.js";
import "@haxtheweb/simple-icon/lib/simple-icon-lite.js";
import "@haxtheweb/simple-icon/lib/simple-icons.js";
import "@haxtheweb/hax-iconset/lib/simple-hax-iconset.js";
import { InsightsStyles } from "./insights-styles.js";
import { PLUGINS_CHANGED } from "../utils/haxcms-plugin-front-end.js";
import {
  clockTime,
  lookUpYoutube,
  onYoutubeChange,
  youtubeLookupRunning,
  youtubeProvider,
  youtubeSummary,
  youtubeVideo,
} from "./insights-youtube.js";

const LIMIT = 50;

/**
 * `insights-youtube-videos`
 * The site's YouTube videos with their length and captions, in the Media and
 * Accessibility screens of Reports (haxtheweb/issues#3574). Asks only when
 * someone presses the button. With the YouTube plugin off, or without its
 * key, it says so and leads to it.
 *
 * @fires insights-open-page - { slug } to visit a page
 * @fires insights-open-plugin - { plugin, configure } to turn on the plugin
 *   or finish its settings
 * @element insights-youtube-videos
 */
class InsightsYoutubeVideos extends I18NMixin(LitElement) {
  static get tag() {
    return "insights-youtube-videos";
  }

  static get properties() {
    return {
      /** [{ id, hasTrack, pages: [{ slug, title }] }] from the analyzer */
      videos: { type: Array, attribute: false },
      /** list only the videos whose captions need a person */
      captionsOnly: { type: Boolean, attribute: "captions-only" },
      _provider: { state: true },
      _problem: { state: true },
      _expanded: { state: true },
      _tick: { state: true },
    };
  }

  constructor() {
    super();
    this.videos = [];
    this.captionsOnly = false;
    this._provider = null;
    this._problem = "";
    this._expanded = false;
    this._tick = 0;
    this.__unsubscribe = null;
    this.__pluginsChanged = () => this._readProvider();
    this.t = this.t || {};
    this.t = {
      ...this.t,
      title: "YouTube videos",
      hint: "Length and captions, from YouTube",
      captionsTitle: "Captions on YouTube",
      captionsHint: "Videos to check for captions",
      intro:
        "This site's server asks YouTube about these videos. It sends their ids and nothing else.",
      captionsNote:
        "YouTube may count captions it made automatically. Those have mistakes, so play the video and check them.",
      lookUp: "Look up on YouTube",
      lookUpAgain: "Look up again",
      lookingUp: "Looking up…",
      lookedUp: "Looked up {n} videos",
      lookedUpOne: "Looked up 1 video",
      pluginOff: "The YouTube plugin can look these up. It is off.",
      pluginOn: "Turn on the YouTube plugin",
      pluginKey: "The YouTube plugin needs an API key first.",
      pluginAddKey: "Add the API key",
      pluginAskAdmin: "Ask whoever runs this server to add it.",
      unavailable:
        "Available on a HAXcms server that offers the YouTube plugin.",
      problemOld: "The YouTube plugin on this server is too old for this.",
      problemQuota:
        "YouTube refused: the API key's limit for today may be used up, or the key does not allow the YouTube Data API.",
      problemKey: "YouTube refused the API key.",
      problemFailed: "YouTube could not be reached. Try again.",
      video: "Video",
      length: "Length",
      captions: "Captions",
      where: "Where",
      notAsked: "Not looked up",
      yes: "Yes",
      inHax: "Yes, in HAX",
      none: "None",
      missing: "Deleted or private",
      live: "No length",
      morePages: "+{n} more",
      openPage: "Open page",
      openPageNamed: "Open page {title}",
      openVideo: "{id} on YouTube, opens in a new tab",
      showAll: "Show all {n}",
      showFewer: "Show fewer",
      allCaptioned: "Every video YouTube answered for has captions.",
    };
    this.registerLocalization({
      context: this,
      localesPath:
        new URL(
          "../../../locales/insights-youtube-videos.en.json",
          import.meta.url,
        ).href + "/../",
    });
  }

  connectedCallback() {
    super.connectedCallback();
    this.__unsubscribe = onYoutubeChange(() => {
      this._tick = this._tick + 1;
    });
    globalThis.addEventListener(PLUGINS_CHANGED, this.__pluginsChanged);
    this._readProvider();
  }

  disconnectedCallback() {
    if (this.__unsubscribe) {
      this.__unsubscribe();
      this.__unsubscribe = null;
    }
    globalThis.removeEventListener(PLUGINS_CHANGED, this.__pluginsChanged);
    super.disconnectedCallback();
  }

  async _readProvider() {
    this._provider = await youtubeProvider();
  }

  static get styles() {
    return [
      ...InsightsStyles,
      css`
        :host {
          display: block;
          container-type: normal;
        }
        p {
          margin: 0 0 var(--hax-ui-gap-md);
        }
        .bar {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: var(--hax-ui-gap-md);
          margin-bottom: var(--hax-ui-gap-md);
        }
        .where-cell {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: var(--hax-ui-gap-md);
          justify-content: space-between;
        }
        code {
          font-family: var(--ddd-font-mono, monospace);
          font-size: var(--hax-ui-admin-font-size-xs);
          white-space: nowrap;
        }
        .muted {
          color: var(--hax-ui-text-muted);
        }
        .more {
          margin-top: var(--hax-ui-gap-md);
        }
      `,
    ];
  }

  _fire(name, detail) {
    this.dispatchEvent(
      new CustomEvent(name, { bubbles: true, composed: true, detail }),
    );
  }

  async _lookUp() {
    this._problem = "";
    const answer = await lookUpYoutube(this.videos.map((v) => v.id));
    this._problem = answer.ok ? "" : answer.problem;
  }

  _problemText() {
    switch (this._problem) {
      case "":
        return "";
      case "old":
        return this.t.problemOld;
      case "quota":
        return this.t.problemQuota;
      case "key":
        return this.t.problemKey;
      default:
        return this.t.problemFailed;
    }
  }

  /** the videos to list: all, or those whose captions need a person */
  _rows() {
    if (!this.captionsOnly) {
      return this.videos;
    }
    return this.videos.filter((video) => {
      const answer = youtubeVideo(video.id);
      return (
        answer &&
        (answer.state === "missing" || (!answer.captions && !video.hasTrack))
      );
    });
  }

  render() {
    if (!this.videos || !this.videos.length || !this._provider) {
      return nothing;
    }
    const { state, settingsEditable } = this._provider;
    const summary = youtubeSummary(this.videos);
    return html`<section aria-labelledby="yt-title">
      <h3 class="block" id="yt-title">
        ${this.captionsOnly ? this.t.captionsTitle : this.t.title}<span
          class="hint"
          >${this.captionsOnly ? this.t.captionsHint : this.t.hint}</span
        >
      </h3>
      ${
        state === "on"
          ? this._renderAsk(summary)
          : this._renderPlugin(state, settingsEditable)
      }
      ${summary.asked ? this._renderTable(this._rows(), summary) : nothing}
    </section>`;
  }

  _renderPlugin(state, settingsEditable) {
    const configure = state === "needs-settings";
    const text = configure
      ? this.t.pluginKey
      : state === "off"
        ? this.t.pluginOff
        : this.t.unavailable;
    const button = state === "off" || (configure && settingsEditable);
    return html`<div class="bar plugin">
      <span class="muted"
        >${text}${
          configure && !settingsEditable
            ? html` ${this.t.pluginAskAdmin}`
            : nothing
        }</span
      >
      ${
        button
          ? html`<button
              type="button"
              class="sbtn open-plugin"
              @click="${() =>
                this._fire("insights-open-plugin", {
                  plugin: "youtube",
                  configure,
                })}"
            >
              <simple-icon-lite
                icon="${configure ? HaxUiAdminIcons.key : HaxUiAdminIcons.components}"
                aria-hidden="true"
              ></simple-icon-lite
              >${configure ? this.t.pluginAddKey : this.t.pluginOn}
            </button>`
          : nothing
      }
    </div>`;
  }

  _renderAsk(summary) {
    const busy = youtubeLookupRunning();
    const problem = this._problemText();
    const done =
      summary.asked === 1
        ? this.t.lookedUpOne
        : this.t.lookedUp.replace("{n}", () => summary.asked);
    return html`<p class="help">${this.t.intro}</p>
      <div class="bar">
        <button
          type="button"
          class="sbtn look-up"
          ?disabled="${busy}"
          @click="${this._lookUp}"
        >
          ${summary.asked ? this.t.lookUpAgain : this.t.lookUp}
        </button>
        <span class="status" role="status"
          >${busy ? this.t.lookingUp : summary.asked ? done : ""}</span
        >
      </div>
      ${
        problem
          ? html`<p class="hax-ui-message" data-tone="danger" role="alert">
              ${problem}
            </p>`
          : nothing
      }`;
  }

  _renderCaptions(video, answer) {
    if (video.hasTrack) {
      return html`<span class="hax-ui-pill" data-tone="success"
        >${this.t.inHax}</span
      >`;
    }
    if (!answer || answer.state === "missing") {
      return "–";
    }
    return html`<span
      class="hax-ui-pill"
      data-tone="${answer.captions ? "success" : "danger"}"
      >${answer.captions ? this.t.yes : this.t.none}</span
    >`;
  }

  _renderLength(answer) {
    if (!answer) {
      return html`<span class="muted">${this.t.notAsked}</span>`;
    }
    if (answer.state === "missing") {
      return html`<span class="hax-ui-pill" data-tone="danger"
        >${this.t.missing}</span
      >`;
    }
    return answer.seconds ? clockTime(answer.seconds) : this.t.live;
  }

  _renderTable(rows, summary) {
    if (!rows.length) {
      return summary.asked === summary.total
        ? html`<div class="hax-ui-empty empty">${this.t.allCaptioned}</div>`
        : nothing;
    }
    const shown = this._expanded ? rows : rows.slice(0, LIMIT);
    return html`<p class="help">${this.t.captionsNote}</p>
      <div class="tbl-wrap" tabindex="0">
        <table
          aria-label="${this.captionsOnly ? this.t.captionsTitle : this.t.title}"
        >
          <thead>
            <tr>
              <th scope="col">${this.t.video}</th>
              <th scope="col">${this.t.length}</th>
              <th scope="col">${this.t.captions}</th>
              <th scope="col">${this.t.where}</th>
            </tr>
          </thead>
          <tbody>
            ${shown.map((video) => {
              const answer = youtubeVideo(video.id);
              const [first] = video.pages;
              const more = video.pages.length - 1;
              return html`<tr data-video="${video.id}">
                <td>
                  <a
                    href="https://www.youtube.com/watch?v=${video.id}"
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="${this.t.openVideo.replace("{id}", () => video.id)}"
                    ><code>${video.id}</code></a
                  >
                </td>
                <td>${this._renderLength(answer)}</td>
                <td>${this._renderCaptions(video, answer)}</td>
                <td>
                  <div class="where-cell">
                    <span
                      >${first.title}${
                        more > 0
                          ? html` <span class="muted"
                              >${this.t.morePages.replace("{n}", () => more)}</span
                            >`
                          : nothing
                      }</span
                    >${
                      first.slug
                        ? html`<button
                            type="button"
                            class="sbtn"
                            aria-label="${this.t.openPageNamed.replace("{title}", () => first.title)}"
                            @click="${() => this._fire("insights-open-page", { slug: first.slug })}"
                          >
                            ${this.t.openPage}
                          </button>`
                        : nothing
                    }
                  </div>
                </td>
              </tr>`;
            })}
          </tbody>
        </table>
      </div>
      ${
        rows.length > LIMIT
          ? html`<button
              type="button"
              class="sbtn more"
              aria-expanded="${this._expanded ? "true" : "false"}"
              @click="${() => {
                this._expanded = !this._expanded;
              }}"
            >
              ${this._expanded ? this.t.showFewer : this.t.showAll.replace("{n}", () => rows.length)}
            </button>`
          : nothing
      }`;
  }
}

globalThis.customElements.define(
  InsightsYoutubeVideos.tag,
  InsightsYoutubeVideos,
);
export { InsightsYoutubeVideos };
