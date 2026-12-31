/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { LitElement, html, css, nothing } from "lit";
import { I18NMixin } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";
import "@haxtheweb/simple-icon/lib/simple-icon-lite.js";
import "@haxtheweb/hax-iconset/lib/simple-hax-iconset.js";
import {
  HaxUiAdminStyles,
  HaxUiAdminIcons,
} from "@haxtheweb/d-d-d/lib/HaxUiAdminStyles.js";
import { haxcmsApiMessage } from "@haxtheweb/haxcms-elements/lib/core/utils/HAXCMSApiMessages.js";
import { fetchAppHAXAccount } from "../app-hax-system-api-registry.js";

const PATH = "configuration/schedules";
// how many sites of one job show before "Show all"
const FEW = 5;
// what core runs itself: key -> its name in this.t
const CORE = { "core:mail": "coreMail" };
const START = {
  timer: "startTimer",
  request: "startRequest",
  "signed-in": "startSignedIn",
  cron: "startCron",
};

/**
 * `haxcms-system-schedules`
 * System Settings: Scheduled jobs. What core and plugins do on a schedule,
 * how each job last went, when it is next due, and a button to run it now
 * (haxtheweb/issues#3581). When jobs run late, or this server can't start
 * them reliably, it shows the crontab line that does.
 *
 * @element haxcms-system-schedules
 */
export class HAXCMSSystemSchedules extends I18NMixin(LitElement) {
  static get tag() {
    return "haxcms-system-schedules";
  }
  constructor() {
    super();
    this.t = {
      loading: "Loading",
      unavailable: "Scheduled jobs can't be seen or run here.",
      none: "Nothing runs on a schedule yet. Jobs show up here when you turn on a plugin that has one.",
      startTimer: "Jobs run on their own while this server is running.",
      startRequest:
        "Jobs run on their own after someone visits. Pages from the page cache don't start any.",
      startSignedIn:
        "On this server, jobs may wait until someone who is signed in uses HAX. Cron is more reliable.",
      startCron: "On this server, jobs only run from cron.",
      zone: "Times are in this server's time zone, {zone}.",
      behind: "Jobs are running late, some by more than an hour.",
      cronHeading: "Run jobs from cron",
      cronHelp:
        "Add this line to the crontab of the user this server runs as. Don't use root. Change /path/to/haxcms to the folder HAX is in.",
      copy: "Copy",
      copied: "Copied",
      notCopied: "That could not be copied. Select the line and copy it.",
      never: "It hasn't run yet.",
      ran: "Last ran {time}. It worked.",
      broke: "It failed {time}.",
      next: "Next: {time}",
      retry: "Trying again: {time}",
      due: "Next: as soon as jobs run",
      runNow: "Run now",
      running: "Running",
      worked: "It worked.",
      didNotWork: "It didn't work.",
      skipped: "It didn't run. Its plugin may be off or waiting for something.",
      failed: "That didn't work. Try again.",
      showAll: "Show all {count} sites",
      coreMail: "Send email that is waiting",
    };
    this.registerLocalization({
      context: this,
      localesPath:
        new URL(
          "../../../locales/haxcms-system-schedules.en.json",
          import.meta.url,
        ).href + "/../",
    });
    /** makes a request; a stand-in in tests */
    this.request = fetchAppHAXAccount;
    this._data = null;
    this._state = "loading";
    this._running = "";
    this._note = null;
    this._open = [];
    this._copied = "";
  }
  static get properties() {
    return {
      request: { attribute: false },
      /** what the backend said */
      _data: { state: true },
      /** loading | here | unavailable */
      _state: { state: true },
      /** the key of the job that is running */
      _running: { state: true },
      /** what running one came to: { key, text, seen }; seen when its own lines say it */
      _note: { state: true },
      /** the jobs that show all their sites */
      _open: { state: true },
      /** "" | yes | no */
      _copied: { state: true },
    };
  }
  static get styles() {
    return [
      ...HaxUiAdminStyles,
      css`
        :host {
          display: block;
          font-family: var(--hax-ui-admin-font-family);
          font-size: var(--hax-ui-admin-font-size);
          color: var(--hax-ui-text);
        }
        .all {
          display: flex;
          flex-direction: column;
          gap: var(--ddd-spacing-6);
          max-width: 720px;
        }
        section {
          display: flex;
          flex-direction: column;
          gap: var(--ddd-spacing-2);
        }
        h3,
        p,
        ul,
        pre {
          margin: 0;
        }
        h3 {
          font-size: var(--ddd-font-size-4xs, 16px);
          font-weight: var(--ddd-font-weight-bold);
        }
        p {
          line-height: 1.45;
          color: var(--hax-ui-text-muted);
        }
        ul {
          padding: 0;
          list-style: none;
          border-top: 1px solid var(--hax-ui-line);
        }
        li {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: var(--hax-ui-gap-md);
          padding: var(--ddd-spacing-3) 0;
          border-bottom: 1px solid var(--hax-ui-line);
        }
        .what {
          flex: 1 1 260px;
          min-width: 0;
          display: flex;
          flex-direction: column;
          gap: var(--ddd-spacing-1);
          overflow-wrap: anywhere;
        }
        .site {
          color: var(--hax-ui-text);
          font-weight: var(--ddd-font-weight-bold);
        }
        .line {
          display: flex;
          align-items: flex-start;
          gap: var(--hax-ui-gap);
        }
        .bad {
          color: var(--hax-ui-danger);
        }
        .strong {
          color: var(--hax-ui-text);
          font-weight: var(--ddd-font-weight-bold);
        }
        .line simple-icon-lite {
          flex: none;
          --simple-icon-width: var(--ddd-icon-4xs, 20px);
          --simple-icon-height: var(--ddd-icon-4xs, 20px);
        }
        pre {
          padding: var(--ddd-spacing-3);
          background-color: var(--hax-ui-surface);
          border: 1px solid var(--hax-ui-line);
          border-radius: var(--hax-ui-radius);
          white-space: pre-wrap;
          overflow-wrap: anywhere;
          color: var(--hax-ui-text);
        }
        .hax-ui-btn {
          align-self: flex-start;
        }
        li .hax-ui-btn {
          align-self: center;
        }
      `,
    ];
  }
  firstUpdated(changed) {
    if (super.firstUpdated) {
      super.firstUpdated(changed);
    }
    this.__loading = this._load();
  }
  async _load() {
    const answer = await this.request("GET", PATH);
    if (answer.status === 200) {
      this._data = answer.data;
      this._state = "here";
    } else if (this._state === "loading") {
      this._state = "unavailable";
    }
  }
  async _run(job) {
    if (this._running) {
      return;
    }
    this._running = job.key;
    this._note = null;
    const say = (text, seen = false) => {
      this._note = { key: job.key, text, seen };
    };
    const answer = await this.request("POST", `${PATH}/run`, { job: job.key });
    if (answer.status === 200) {
      this._data = answer.data;
      if (answer.data.outcome === "ran") {
        say(this.t.worked, true);
      } else if (answer.data.outcome === "failed") {
        say(this.t.didNotWork, true);
      } else {
        say(this.t.skipped);
      }
    } else {
      say(haxcmsApiMessage(answer, this.t.failed));
      await this._load();
    }
    this._running = "";
  }
  async _copy() {
    try {
      await globalThis.navigator.clipboard.writeText(this._data.cronLine);
      this._copied = "yes";
    } catch {
      this._copied = "no";
    }
  }
  _time(ms) {
    const lang = globalThis.document?.documentElement?.lang || undefined;
    const how = { dateStyle: "medium", timeStyle: "short" };
    try {
      return new Intl.DateTimeFormat(lang, {
        ...how,
        timeZone: this._data.timeZone,
      }).format(ms);
    } catch {
      // a language or zone this browser does not know
      return new Intl.DateTimeFormat(undefined, how).format(ms);
    }
  }
  // a job that runs in many sites is one group
  _groups() {
    const groups = new Map();
    for (const found of this._data.jobs) {
      // core's own jobs come with an English title
      const job = CORE[found.key]
        ? { ...found, title: this.t[CORE[found.key]] }
        : found;
      const id = `${job.plugin}:${job.job}`;
      if (!groups.has(id)) {
        groups.set(id, { id, jobs: [] });
      }
      groups.get(id).jobs.push(job);
    }
    const bad = (job) => (job.ok === false ? 0 : 1);
    for (const group of groups.values()) {
      // sites with the same title show their folder too, as their cards do
      const titles = group.jobs.map((job) => job.siteTitle);
      group.jobs = group.jobs.map((job) => {
        const { site, siteTitle } = job;
        return site && titles.filter((t) => t === siteTitle).length > 1
          ? { ...job, siteTitle: `${siteTitle} (${site})` }
          : job;
      });
      group.jobs.sort(
        (a, b) =>
          bad(a) - bad(b) || a.siteTitle.localeCompare(b.siteTitle) || 0,
      );
    }
    return [...groups.values()].sort(
      (a, b) =>
        bad(a.jobs[0]) - bad(b.jobs[0]) ||
        a.jobs[0].title.localeCompare(b.jobs[0].title),
    );
  }
  _icon(name) {
    return html`<simple-icon-lite
      icon="${HaxUiAdminIcons[name]}"
      aria-hidden="true"
    ></simple-icon-lite>`;
  }
  _line(tone, text) {
    return html`<p class="line ${tone}">
      ${this._icon(tone === "bad" ? "error" : "check")}<span>${text}</span>
    </p>`;
  }
  _last(job) {
    if (job.ok === null) {
      return html`<p>${this.t.never}</p>`;
    }
    const when = this._time(job.last);
    if (job.ok) {
      return this._line(
        "",
        this.t.ran.replace("{time}", () => when),
      );
    }
    return html`${this._line(
      "bad",
      this.t.broke.replace("{time}", () => when),
    )}
    ${job.error ? html`<p lang="en">${job.error}</p>` : nothing}`;
  }
  _next(job) {
    if (job.next <= Date.now()) {
      return this.t.due;
    }
    return (job.ok === false ? this.t.retry : this.t.next).replace(
      "{time}",
      () => this._time(job.next),
    );
  }
  _job(job) {
    const running = this._running === job.key;
    const note = this._note?.key === job.key ? this._note : null;
    return html`<li>
      <div class="what">
        ${job.siteTitle ? html`<p class="site">${job.siteTitle}</p>` : nothing}
        ${this._last(job)}
        <p>${this._next(job)}</p>
        <div role="status">
          ${
            note
              ? html`<p class="${note.seen ? "hax-ui-sr-only" : "line strong"}">
                  ${note.seen ? nothing : this._icon("info")}
                  <span>${note.text}</span>
                </p>`
              : nothing
          }
        </div>
      </div>
      <button
        type="button"
        class="hax-ui-btn"
        data-job="${job.key}"
        aria-label="${[
          `${running ? this.t.running : this.t.runNow}: ${job.title}`,
          job.siteTitle,
        ]
          .filter(Boolean)
          .join(", ")}"
        aria-disabled="${this._running ? "true" : "false"}"
        @click="${() => this._run(job)}"
      >
        ${this._icon("refresh")} ${running ? this.t.running : this.t.runNow}
      </button>
    </li>`;
  }
  _group(group) {
    const [first] = group.jobs;
    const open = this._open.includes(group.id) || group.jobs.length <= FEW + 1;
    const shown = open ? group.jobs : group.jobs.slice(0, FEW);
    return html`<section aria-label="${first.title}">
      <h3>${first.title}</h3>
      ${first.pluginTitle ? html`<p>${first.pluginTitle}</p>` : nothing}
      <ul>
        ${shown.map((job) => this._job(job))}
      </ul>
      ${
        open
          ? nothing
          : html`<button
              type="button"
              class="hax-ui-btn ghost"
              @click="${() => this._showAll(group)}"
            >
              ${this._icon("chevron")}
              ${this.t.showAll.replace("{count}", () => group.jobs.length)}
            </button>`
      }
    </section>`;
  }
  async _showAll(group) {
    const next = group.jobs[FEW].key;
    this._open = [...this._open, group.id];
    await this.updateComplete;
    // the button that was pressed is gone; go on where the list does
    [...this.shadowRoot.querySelectorAll("[data-job]")]
      .find((button) => button.dataset.job === next)
      ?.focus();
  }
  _cron() {
    const { start, behind, cronLine } = this._data;
    if (!cronLine || (!behind && !["signed-in", "cron"].includes(start))) {
      return nothing;
    }
    return html`<section aria-labelledby="cron-heading">
      <h3 id="cron-heading">${this.t.cronHeading}</h3>
      <p>${this.t.cronHelp}</p>
      <pre dir="ltr"><code>${cronLine}</code></pre>
      <button type="button" class="hax-ui-btn" @click="${this._copy}">
        ${this._icon("copy")} ${this.t.copy}
      </button>
      <p role="status">
        ${{ yes: this.t.copied, no: this.t.notCopied }[this._copied] || ""}
      </p>
    </section>`;
  }
  render() {
    if (this._state === "loading") {
      return html`<p role="status">${this.t.loading}</p>`;
    }
    if (this._state === "unavailable") {
      return html`<p>${this.t.unavailable}</p>`;
    }
    const { jobs, behind, start, timeZone } = this._data;
    if (!jobs.length) {
      return html`<div class="all"><p>${this.t.none}</p></div>`;
    }
    return html`<div class="all">
      <section>
        <p>${this.t[START[start]] || ""}</p>
        <p>${this.t.zone.replace("{zone}", () => timeZone)}</p>
        ${behind ? this._line("bad", this.t.behind) : nothing}
      </section>
      ${this._cron()} ${this._groups().map((group) => this._group(group))}
    </div>`;
  }
}
globalThis.customElements.define(
  HAXCMSSystemSchedules.tag,
  HAXCMSSystemSchedules,
);
