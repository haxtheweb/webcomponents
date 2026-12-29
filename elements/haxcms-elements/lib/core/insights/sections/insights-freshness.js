/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { LitElement, html, css, nothing } from "lit";
import { I18NMixin } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";
import { InsightsStyles } from "../insights-styles.js";
import { insightsRecord, onInsightsRecordChange } from "../insights-records.js";
import "../insights-settings-form.js";
import {
  cachedEditHistory,
  editHistoryAvailable,
  loadEditHistory,
  recentlySavedPages,
} from "../insights-edit-history.js";

const LIMIT = 50;

/** "2025-01-24" -> "Jan 24, 2025" in the page language, read as UTC */
function formatDay(iso) {
  if (!iso) {
    return "";
  }
  const d = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) {
    return iso;
  }
  const doc = globalThis.document;
  const lang =
    doc && doc.documentElement && doc.documentElement.lang
      ? doc.documentElement.lang
      : undefined;
  try {
    return d.toLocaleDateString(lang, {
      year: "numeric",
      month: "short",
      day: "numeric",
      timeZone: "UTC",
    });
  } catch {
    return iso;
  }
}

/**
 * `insights-freshness`
 * Reports screen: created and updated dates stored with each page. Key
 * numbers, a timeline of edit events, time since each page was saved
 * (coloured by the spec's age bands), pages likely to change each term
 * (term words or dates in the title or text, with the matched words), bulk
 * saves and every page's dates.
 * Edit history comes from the site's git history through the page
 * revisions endpoint (insights-edit-history.js); where there is no server it
 * shows what it needs. Reminders need scheduled scans and show as Coming soon.
 *
 * @element insights-freshness
 * @fires insights-open-page - { slug } to visit a page
 */
class InsightsFreshness extends I18NMixin(LitElement) {
  static get tag() {
    return "insights-freshness";
  }

  static get properties() {
    return {
      results: { attribute: false },
      density: { type: String, reflect: true },
      _expanded: { state: true },
      _canHistory: { state: true },
      _kept: { state: true },
      _history: { state: true },
      _historyLoading: { state: true },
    };
  }

  constructor() {
    super();
    this.results = null;
    this.density = "default";
    this._expanded = {};
    this._canHistory = false;
    this._history = null;
    this._historyLoading = false;
    this._kept = false;
    this.__recordOff = null;
    this.t = this.t || {};
    this.t = {
      ...this.t,
      keyNumbers: "Key numbers",
      sinceLastEdit: "Since last edit",
      daysShort: "{n} d",
      noEdits: "No saved edits",
      editedRecently: "Edited in last {n} days",
      editedRecentlyYear: "Edited in last year",
      ofPages: "of {n} pages",
      ofPagesOne: "of 1 page",
      bulkSaved: "Bulk-saved",
      onDate: "on {date}",
      noBulkSaves: "no bulk saves",
      termSpecific: "Term-specific",
      titlesWithTermWords: "term words or dates",
      termInTextNote: "{n} in page text",
      oldestCreated: "Oldest created",
      onPages: "on {n} pages",
      onPagesOne: "on 1 page",
      neverSaved: "Never saved",
      noUpdatedDate: "no updated date",
      timeline: "Timeline",
      timelineDatesHint: "From when each page was made and last changed",
      today: "Today",
      noDatedChanges: "No dated changes yet",
      ageTitle: "Time since each page was saved",
      pagesCount: "{n} pages",
      pagesCountOne: "1 page",
      ageNeverSaved: "{n} never saved",
      ageBandsHint: "Amber from {warn} yr, red from {danger} yr",
      ageWarning: "getting old",
      ageDanger: "old",
      noAges: "No pages have a saved date yet",
      termTitle: "Likely to change each term",
      termHint:
        "Term words (syllabus, schedule, exam, staff…) or dates like Fall 2025 in the title or text",
      inTitle: "Title",
      inText: "Text",
      matchedIn: "Matched in {where}",
      noTerm: "No pages look tied to one term",
      bulkTitle: "Bulk saves",
      bulkHint: "Many pages saved together, usually an import or a move",
      bulkCaption: "Bulk saves",
      date: "Date",
      pages: "Pages",
      from: "From",
      to: "To",
      noBulk: "No bulk saves: pages were saved a few at a time",
      pagesTitle: "Pages",
      pagesHint: "Created and last saved dates for every page",
      pagesCaption: "Created and last saved dates for each page",
      page: "Page",
      created: "Created",
      updated: "Last saved",
      daysSince: "Days since",
      termReason: "Term-specific",
      actions: "Actions",
      notSaved: "Not saved",
      none: "None",
      noPages: "No pages in this scan",
      openPage: "Open page",
      openPageNamed: "Open page {title}",
      showAll: "Show all {n}",
      showFewer: "Show fewer",
      needsServer: "Needs a server",
      remindersHelp:
        "The bell on your workbench tells you when published pages have not been saved for this long.",
      remindLabel: "Remind me about pages not saved for",
      remindOff: "Never",
      remind90: "3 months",
      remind180: "6 months",
      remind365: "A year",
      remind730: "2 years",
      editHistoryTitle: "Edit history",
      editHistoryText:
        "Who changed what and when comes from the site's history.",
      editHistoryHint: "Latest changes to the {n} most recently saved pages",
      editHistoryHintOne: "Latest changes to the most recently saved page",
      loadHistory: "Show recent changes",
      loadingHistory: "Reading the site's history…",
      reloadHistory: "Reload",
      historyCaption: "Recent changes, newest first",
      historyWhen: "When",
      historyChange: "Change",
      historyWho: "Who",
      historyPages: "Pages",
      historyKindContent: "Content",
      historyKindStructure: "Structure",
      historyNone: "No saved changes in the site's history for these pages.",
      historyNoPages: "No page has a saved date yet.",
      historyFailed: "History for {n} pages could not be read.",
      historyFailedOne: "History for 1 page could not be read.",
      viewRevisions: "View revisions",
      viewRevisionsOf: "View revisions of {title}",
      // haxtheweb/issues#3542 D14: one name for revisions everywhere
      pageHistory: "Page history",
      pageHistoryOf: "Page history: {title}",
      morePages: "+{n} more",
      remindersTitle: "Reminders",
      remindersText: "Reminders for pages not touched in {days} days.",
      remindersTextYear: "Reminders for pages not touched in a year.",
    };
    this.registerLocalization({
      context: this,
      localesPath:
        new URL("../../../../locales/app-hax-top-bar.en.json", import.meta.url)
          .href + "/../",
    });
  }

  static get styles() {
    return [
      ...InsightsStyles,
      css`
        .events {
          list-style: none;
          margin: 0;
          padding: 0;
          border: 1px solid var(--hax-ui-line);
          border-radius: var(--hax-ui-radius);
        }
        .events li {
          display: flex;
          align-items: flex-start;
          gap: var(--hax-ui-gap-md);
          min-height: var(--insights-row);
          padding: var(--hax-ui-gap) var(--hax-ui-gap-md);
          border-bottom: 1px solid var(--hax-ui-line);
        }
        .events li:last-child {
          border-bottom: 0;
        }
        .events .hax-ui-pill {
          min-width: 96px;
          justify-content: center;
        }
        .cols {
          list-style: none;
          margin: 0;
          padding: var(--hax-ui-gap-md) 0 0;
          display: grid;
          grid-auto-flow: column;
          grid-auto-columns: minmax(0, 1fr);
          gap: var(--hax-ui-gap-md);
          align-items: end;
          min-height: 168px;
        }
        .cols li {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: flex-end;
          gap: var(--hax-ui-gap);
          font-size: var(--hax-ui-admin-font-size-xs);
        }
        .cols .col {
          width: 100%;
          max-width: 56px;
          min-height: 2px;
          border-radius: var(--hax-ui-radius) var(--hax-ui-radius) 0 0;
          background-color: var(--hax-ui-accent);
        }
        .cols .col[data-tone="warning"] {
          background-color: var(--insights-warning);
        }
        .cols .col[data-tone="danger"] {
          background-color: var(--hax-ui-danger);
        }
        .cols .lbl {
          color: var(--hax-ui-text-muted);
          white-space: nowrap;
        }
        .term mark {
          background-color: var(--hax-ui-accent-soft);
          color: inherit;
        }
        .events .t {
          flex: 1;
          min-width: 0;
        }
        .events .d {
          display: block;
          color: var(--hax-ui-text-muted);
          font-size: var(--hax-ui-admin-font-size-xs);
        }
        .more {
          margin-top: var(--hax-ui-gap-md);
        }
        .soon-text {
          flex: 1;
          display: flex;
          flex-direction: column;
          gap: var(--hax-ui-gap);
        }
        .edit-history h3 {
          display: flex;
          align-items: center;
          gap: var(--hax-ui-gap-md);
          flex-wrap: wrap;
        }
        .edit-history .grow {
          flex: 1;
        }
        .history .muted {
          color: var(--hax-ui-text-muted);
        }
        .history .nowrap {
          white-space: nowrap;
        }
        .history .page-cell {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: var(--hax-ui-gap-md);
        }
        .soon-panel {
          display: flex;
          gap: var(--hax-ui-gap-md);
          align-items: flex-start;
        }
        .soon-panel p {
          margin: 0;
        }
      `,
    ];
  }

  _days() {
    const t = (this.results && this.results.thresholds) || {};
    return typeof t.editedRecentlyDays === "number"
      ? t.editedRecentlyDays
      : 365;
  }

  _p(n, one, many) {
    return n === 1 ? one : many.replace("{n}", () => n);
  }

  _sec() {
    return this.results && this.results.freshness
      ? this.results.freshness
      : null;
  }

  _openPage(slug) {
    if (!slug) {
      return;
    }
    this.dispatchEvent(
      new CustomEvent("insights-open-page", {
        bubbles: true,
        composed: true,
        cancelable: false,
        detail: { slug: slug },
      }),
    );
  }

  _openBtn(title, slug) {
    if (!slug) {
      return nothing;
    }
    return html`<button
      type="button"
      class="sbtn open"
      data-slug="${slug}"
      aria-label="${this.t.openPageNamed.replace("{title}", () => title)}"
      @click="${() => this._openPage(slug)}"
    >
      ${this.t.openPage}
    </button>`;
  }

  connectedCallback() {
    super.connectedCallback();
    this.__recordOff = onInsightsRecordChange((record) => {
      this._kept = !!record;
    });
    insightsRecord().then((record) => {
      this._kept = !!record;
    });
    editHistoryAvailable().then((ok) => {
      this._canHistory = ok;
      if (ok) {
        const sec = this._sec();
        this._history = cachedEditHistory(
          recentlySavedPages(sec ? sec.pages : []),
        );
      }
    });
  }

  disconnectedCallback() {
    if (this.__recordOff) {
      this.__recordOff();
      this.__recordOff = null;
    }
    super.disconnectedCallback();
  }

  async _loadHistory() {
    const sec = this._sec();
    const pages = recentlySavedPages(sec ? sec.pages : []);
    this._historyLoading = true;
    try {
      this._history = await loadEditHistory(pages);
    } finally {
      this._historyLoading = false;
    }
  }

  _openRevisions(page, target) {
    if (!page || !page.pageId) {
      return;
    }
    globalThis.dispatchEvent(
      new CustomEvent("haxcms-open-page-revisions", {
        bubbles: true,
        composed: true,
        cancelable: true,
        detail: {
          nodeId: page.pageId,
          nodeTitle: page.title || "",
          source: "insights-freshness",
          invokedBy: target || null,
        },
      }),
    );
  }

  _when(entry) {
    if (!entry.timestamp) {
      return entry.date || "";
    }
    try {
      return new Date(entry.timestamp * 1000).toLocaleString(
        globalThis.document && globalThis.document.documentElement.lang
          ? globalThis.document.documentElement.lang
          : undefined,
        { dateStyle: "medium", timeStyle: "short" },
      );
    } catch {
      return entry.date || "";
    }
  }

  _toggle(key) {
    this._expanded = { ...this._expanded, [key]: !this._expanded[key] };
  }

  _limit(key, list) {
    return this._expanded[key] ? list : list.slice(0, LIMIT);
  }

  _moreBtn(key, list) {
    if (list.length <= LIMIT) {
      return nothing;
    }
    return html`<div class="more">
      <button
        type="button"
        class="sbtn show-all"
        aria-expanded="${this._expanded[key] ? "true" : "false"}"
        @click="${() => this._toggle(key)}"
      >
        ${
          this._expanded[key]
            ? this.t.showFewer
            : this.t.showAll.replace("{n}", () => list.length)
        }
      </button>
    </div>`;
  }

  _needs(key) {
    const sec = this._sec() || {};
    const own = sec[key];
    if (own && own.needs) {
      return own.needs;
    }
    const all = this.results && this.results.unavailable;
    const alt = key === "reminders" ? "schedules" : key;
    return all && all[alt] && all[alt].needs ? all[alt].needs : "";
  }

  render() {
    const sec = this._sec();
    if (!sec) {
      return nothing;
    }
    return html`<div class="sec">
      ${this._renderKpis(sec)}
      <div class="grid-2">
        ${this._renderTimeline(sec)} ${this._renderAges(sec)}
      </div>
      ${this._renderTerm(sec)} ${this._renderBulk(sec)}
      ${this._renderPages(sec)}
      ${this._canHistory ? this._renderHistory(sec) : nothing}
      ${this._kept ? this._renderReminders() : nothing} ${this._renderSoon()}
    </div>`;
  }

  _renderKpis(sec) {
    const k = sec.kpis || {};
    const total = this._pageCount(sec);
    const tiles = [
      {
        id: "since",
        label: this.t.sinceLastEdit,
        value:
          k.daysSinceLastEdit === null || k.daysSinceLastEdit === undefined
            ? "–"
            : this.t.daysShort.replace("{n}", () => k.daysSinceLastEdit),
        note: k.lastEdit ? formatDay(k.lastEdit) : this.t.noEdits,
        tone:
          this.results.nav &&
          this.results.nav.freshness &&
          this.results.nav.freshness.tone === "warning"
            ? "warning"
            : "",
      },
      {
        id: "recent",
        label:
          this._days() === 365
            ? this.t.editedRecentlyYear
            : this.t.editedRecently.replace("{n}", () => this._days()),
        value: k.editedRecently || 0,
        note: this._p(total, this.t.ofPagesOne, this.t.ofPages),
        tone: total && !k.editedRecently ? "warning" : "",
      },
      {
        id: "bulk",
        label: this.t.bulkSaved,
        value: k.bulkSaved || 0,
        note: k.bulkSaveDate
          ? this.t.onDate.replace("{date}", () => formatDay(k.bulkSaveDate))
          : this.t.noBulkSaves,
        tone: "",
      },
      {
        id: "term",
        label: this.t.termSpecific,
        value: k.termSpecific || 0,
        note: k.termInText
          ? `${this.t.titlesWithTermWords} · ${this.t.termInTextNote.replace("{n}", () => k.termInText)}`
          : this.t.titlesWithTermWords,
        tone: "",
      },
      {
        id: "oldest",
        label: this.t.oldestCreated,
        value:
          k.oldestCreatedYear === null || k.oldestCreatedYear === undefined
            ? "–"
            : k.oldestCreatedYear,
        note: this._p(
          k.oldestCreatedCount || 0,
          this.t.onPagesOne,
          this.t.onPages,
        ),
        tone: "",
      },
      {
        id: "never",
        label: this.t.neverSaved,
        value: k.neverSaved || 0,
        note: this.t.noUpdatedDate,
        tone: "",
      },
    ];
    return html`<section class="kpis" aria-label="${this.t.keyNumbers}">
      ${tiles.map(
        (s) =>
          html`<div class="kpi" data-kpi="${s.id}" data-tone="${s.tone}">
            <span class="l">${s.label}</span>
            <span class="v">${s.value}</span>
            <span class="l">${s.note}</span>
          </div>`,
      )}
    </section>`;
  }

  _pageCount(sec) {
    if (this.results.totals && this.results.totals.pages !== undefined) {
      return this.results.totals.pages;
    }
    return (sec.pages || []).length;
  }

  _renderTimeline(sec) {
    const events = sec.events || [];
    return html`<section aria-labelledby="fr-timeline">
      <h3 class="block" id="fr-timeline">
        ${this.t.timeline}<span class="hint">${this.t.timelineDatesHint}</span>
      </h3>
      ${
        events.length
          ? html`<ol class="events">
              ${events.map(
                (e) =>
                  html`<li data-code="${e.code}">
                    <span class="hax-ui-pill" data-tone="${e.tone || ""}"
                      >${
                        e.code === "now" ? this.t.today : formatDay(e.date)
                      }</span
                    >
                    <span class="t"
                      >${e.title}<span class="d">${e.detail}</span></span
                    >
                  </li>`,
              )}
            </ol>`
          : html`<p class="hax-ui-empty empty">${this.t.noDatedChanges}</p>`
      }
    </section>`;
  }

  _renderAges(sec) {
    const buckets = sec.ageBuckets || [];
    const max = buckets.reduce((n, b) => Math.max(n, b.count), 0);
    const k = sec.kpis || {};
    const th = (this.results && this.results.thresholds) || {};
    const bands =
      typeof th.ageWarningYears === "number" &&
      typeof th.ageDangerYears === "number"
        ? this.t.ageBandsHint
            .replace("{warn}", () => th.ageWarningYears)
            .replace("{danger}", () => th.ageDangerYears)
        : "";
    return html`<section aria-labelledby="fr-ages">
      <h3 class="block" id="fr-ages">
        ${this.t.ageTitle}<span class="hint"
          >${this._p(
            this._pageCount(sec),
            this.t.pagesCountOne,
            this.t.pagesCount,
          )}${bands ? ` · ${bands}` : ""}${
            k.neverSaved
              ? html` ·
                ${this.t.ageNeverSaved.replace("{n}", () => k.neverSaved)}`
              : nothing
          }</span
        >
      </h3>
      ${
        max
          ? html`<ul class="cols">
              ${buckets.map(
                (b) =>
                  html`<li data-tone="${b.tone || ""}">
                    <span class="num">${b.count}</span>
                    <span
                      class="col"
                      data-tone="${b.tone || ""}"
                      aria-hidden="true"
                      style="height:${Math.max(
                        Math.round((b.count / max) * 120),
                        2,
                      )}px"
                    ></span>
                    <span class="lbl"
                      >${b.label}${
                        b.tone
                          ? html`<span class="sr-only"
                              >,
                              ${
                                b.tone === "danger"
                                  ? this.t.ageDanger
                                  : this.t.ageWarning
                              }</span
                            >`
                          : nothing
                      }</span
                    >
                  </li>`,
              )}
            </ul>`
          : html`<p class="hax-ui-empty empty">${this.t.noAges}</p>`
      }
    </section>`;
  }

  _renderTerm(sec) {
    const rows = sec.termSpecific || [];
    const shown = this._limit("term", rows);
    return html`<section aria-labelledby="fr-term">
      <h3 class="block" id="fr-term">
        ${this.t.termTitle}<span class="hint">${this.t.termHint}</span>
      </h3>
      ${
        rows.length
          ? html`<ul class="findings term">
                ${shown.map(
                  (r) =>
                    html`<li data-where="${r.where || "title"}">
                      <span class="t"
                        >${r.title}<span class="d"
                          >${r.reason}${
                            r.where === "text" && r.snippet
                              ? html` · “${this._mark(r.snippet, r.match)}”`
                              : nothing
                          }</span
                        ></span
                      >
                      <span
                        class="hax-ui-pill where"
                        data-tone="${r.where === "text" ? "accent" : ""}"
                        title="${this.t.matchedIn.replace("{where}", () =>
                          r.where === "text" ? this.t.inText : this.t.inTitle,
                        )}"
                        >${
                          r.where === "text" ? this.t.inText : this.t.inTitle
                        }</span
                      >
                      ${this._openBtn(r.title, r.slug)}
                    </li>`,
                )}
              </ul>
              ${this._moreBtn("term", rows)}`
          : html`<p class="hax-ui-empty empty">${this.t.noTerm}</p>`
      }
    </section>`;
  }

  /** the snippet with the matched words in <mark> */
  _mark(snippet, match) {
    const text = String(snippet || "");
    const i = match ? text.toLowerCase().indexOf(match.toLowerCase()) : -1;
    if (i === -1) {
      return text;
    }
    return html`${text.substring(0, i)}<mark>${text.substring(
      i,
      i + match.length,
    )}</mark>${text.substring(i + match.length)}`;
  }

  _renderBulk(sec) {
    const rows = sec.bulkSaves || [];
    const fmtTime = (s) => {
      try {
        const d = new Date(s * 1000);
        return [d.getHours(), d.getMinutes()]
          .map((n) => String(n).padStart(2, "0"))
          .join(":");
      } catch {
        return "";
      }
    };
    return html`<section aria-labelledby="fr-bulk">
      <h3 class="block" id="fr-bulk">
        ${this.t.bulkTitle}<span class="hint">${this.t.bulkHint}</span>
      </h3>
      ${
        rows.length
          ? html`<div class="tbl-wrap" tabindex="0">
              <table class="bulk">
                <caption class="sr-only">
                  ${this.t.bulkCaption}
                </caption>
                <thead>
                  <tr>
                    <th scope="col">${this.t.date}</th>
                    <th scope="col">${this.t.from}</th>
                    <th scope="col">${this.t.to}</th>
                    <th scope="col" class="num">${this.t.pages}</th>
                  </tr>
                </thead>
                <tbody>
                  ${rows.map(
                    (b) =>
                      html`<tr>
                        <td>${formatDay(b.date)}</td>
                        <td>${fmtTime(b.start)} UTC</td>
                        <td>${fmtTime(b.end)} UTC</td>
                        <td class="num">${b.count}</td>
                      </tr>`,
                  )}
                </tbody>
              </table>
            </div>`
          : html`<p class="hax-ui-empty empty">${this.t.noBulk}</p>`
      }
    </section>`;
  }

  _renderPages(sec) {
    const rows = sec.pages || [];
    const shown = this._limit("pages", rows);
    return html`<section aria-labelledby="fr-pages">
      <h3 class="block" id="fr-pages">
        ${this.t.pagesTitle}<span class="hint">${this.t.pagesHint}</span>
      </h3>
      ${
        rows.length
          ? html`<div class="tbl-wrap" tabindex="0">
                <table class="pages">
                  <caption class="sr-only">
                    ${this.t.pagesCaption}
                  </caption>
                  <thead>
                    <tr>
                      <th scope="col">${this.t.page}</th>
                      <th scope="col">${this.t.created}</th>
                      <th scope="col">${this.t.updated}</th>
                      <th scope="col" class="num">${this.t.daysSince}</th>
                      <th scope="col">${this.t.termReason}</th>
                      <th scope="col">
                        <span class="sr-only">${this.t.actions}</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    ${shown.map(
                      (p) =>
                        html`<tr data-page="${p.pageId}">
                          <td>${p.title}</td>
                          <td>${p.created ? formatDay(p.created) : "–"}</td>
                          <td>
                            ${p.updated ? formatDay(p.updated) : this.t.notSaved}
                          </td>
                          <td class="num">
                            ${
                              p.daysSinceUpdate === null ||
                              p.daysSinceUpdate === undefined
                                ? "–"
                                : p.daysSinceUpdate
                            }
                          </td>
                          <td>${p.termReason || ""}</td>
                          <td>${this._openBtn(p.title, p.slug)}</td>
                        </tr>`,
                    )}
                  </tbody>
                </table>
              </div>
              ${this._moreBtn("pages", rows)}`
          : html`<p class="hax-ui-empty empty">${this.t.noPages}</p>`
      }
    </section>`;
  }

  _renderHistory(sec) {
    const pages = recentlySavedPages(sec.pages);
    const h = this._history;
    const entries = h ? h.entries : [];
    return html`<section
      class="edit-history"
      aria-busy="${this._historyLoading ? "true" : "false"}"
    >
      <h3 class="block">
        ${this.t.editHistoryTitle}<span class="hint"
          >${this._p(pages.length, this.t.editHistoryHintOne, this.t.editHistoryHint)}</span
        >
        <span class="grow"></span>
        ${
          pages.length
            ? html`<button
                type="button"
                class="sbtn load-history"
                ?disabled="${this._historyLoading}"
                @click="${this._loadHistory}"
              >
                ${h ? this.t.reloadHistory : this.t.loadHistory}
              </button>`
            : nothing
        }
      </h3>
      <p class="help" role="status" aria-live="polite">
        ${
          !pages.length
            ? this.t.historyNoPages
            : this._historyLoading
              ? this.t.loadingHistory
              : h && h.failed
                ? this._p(
                    h.failed,
                    this.t.historyFailedOne,
                    this.t.historyFailed,
                  )
                : this.t.editHistoryText
        }
      </p>
      ${
        h && !entries.length && !this._historyLoading
          ? html`<p class="hax-ui-empty empty">${this.t.historyNone}</p>`
          : nothing
      }
      ${
        entries.length
          ? html`<div class="tbl-wrap" tabindex="0">
                <table class="history" aria-label="${this.t.historyCaption}">
                  <thead>
                    <tr>
                      <th scope="col">${this.t.historyWhen}</th>
                      <th scope="col">${this.t.historyChange}</th>
                      <th scope="col">${this.t.historyWho}</th>
                      <th scope="col">${this.t.historyPages}</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${this._limit("history", entries).map((e) => {
                      const first = e.pages[0];
                      const more = e.pages.length - 1;
                      return html`<tr data-hash="${e.shortHash}">
                        <td class="nowrap">${this._when(e)}</td>
                        <td>
                          ${e.summary}
                          ${e.kinds.map(
                            (k) =>
                              html` <span class="hax-ui-pill" data-tone="muted"
                                >${
                                  k === "structure"
                                    ? this.t.historyKindStructure
                                    : this.t.historyKindContent
                                }</span
                              >`,
                          )}
                        </td>
                        <td>${e.author}</td>
                        <td>
                          ${
                            first
                              ? html`<span class="page-cell"
                                  ><span
                                    >${first.title}${
                                      more > 0
                                        ? html` <span class="muted"
                                            >${this.t.morePages.replace(
                                              "{n}",
                                              () => more,
                                            )}</span
                                          >`
                                        : nothing
                                    }</span
                                  ><button
                                    type="button"
                                    class="sbtn view-revisions"
                                    aria-label="${this.t.pageHistoryOf.replace(
                                      "{title}",
                                      () => first.title,
                                    )}"
                                    @click="${(ev) =>
                                      this._openRevisions(
                                        first,
                                        ev.currentTarget,
                                      )}"
                                  >
                                    ${this.t.pageHistory}
                                  </button></span
                                >`
                              : nothing
                          }
                        </td>
                      </tr>`;
                    })}
                  </tbody>
                </table>
              </div>
              ${this._moreBtn("history", entries)}`
          : nothing
      }
    </section>`;
  }

  _renderReminders() {
    return html`<section class="reminders" aria-labelledby="fr-remind">
      <h3 class="block" id="fr-remind">${this.t.remindersTitle}</h3>
      <insights-settings-form
        .fields="${[
          {
            key: "reminderDays",
            label: this.t.remindLabel,
            help: this.t.remindersHelp,
            options: [
              { value: "", text: this.t.remindOff },
              { value: "90", text: this.t.remind90 },
              { value: "180", text: this.t.remind180 },
              { value: "365", text: this.t.remind365 },
              { value: "730", text: this.t.remind730 },
            ],
          },
        ]}"
      ></insights-settings-form>
    </section>`;
  }

  /** what this screen could do with a HAXcms server behind the site */
  _renderSoon() {
    if (this._canHistory && this._kept) {
      return nothing;
    }
    return html`<section
      class="soon-panel"
      role="note"
      aria-label="${this.t.needsServer}"
    >
      <span class="hax-ui-pill" data-tone="soon">${this.t.needsServer}</span>
      <div class="soon-text">
        ${
          this._canHistory
            ? nothing
            : html`<p>
                <strong>${this.t.editHistoryTitle}.</strong>
                ${this.t.editHistoryText}
                <span class="needs-history"
                  >${this._needs("editHistory")}.</span
                >
              </p>`
        }
        ${
          this._kept
            ? nothing
            : html`<p>
                <strong>${this.t.remindersTitle}.</strong>
                ${
                  this._days() === 365
                    ? this.t.remindersTextYear
                    : this.t.remindersText.replace("{days}", () => this._days())
                }
                <span class="needs-reminders"
                  >${this._needs("reminders")}.</span
                >
              </p>`
        }
      </div>
    </section>`;
  }
}

globalThis.customElements.define(InsightsFreshness.tag, InsightsFreshness);
export { InsightsFreshness };
