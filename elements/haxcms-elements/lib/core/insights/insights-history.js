/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { LitElement, html, css, svg, nothing } from "lit";
import { I18NMixin } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";
import { InsightsStyles } from "./insights-styles.js";
import {
  cachedInsightsRecord,
  onInsightsRecordChange,
} from "./insights-records.js";

const WIDTH = 120;
const HEIGHT = 28;
const ROWS = 30;

/**
 * `insights-history`
 * What changed between a site's kept scans, for the Reports screens
 * (haxtheweb/issues#3574): a tile per measure with its change since the scan
 * before, a small line of its values over time, and every number in a table.
 *
 * @element insights-history
 */
class InsightsHistory extends I18NMixin(LitElement) {
  static get tag() {
    return "insights-history";
  }

  static get properties() {
    return {
      /** [{ key, label, better: "up" | "down" | "" }], key a kept total */
      measures: { type: Array, attribute: false },
    };
  }

  constructor() {
    super();
    this.measures = [];
    this.__unsubscribe = null;
    this.t = this.t || {};
    this.t = {
      ...this.t,
      noScans: "No scans saved yet. Scan the whole site to save the first one.",
      oneScan:
        "First scan saved {date}. Changes show after a scan on another day.",
      since: "since {date}",
      noChange: "No change",
      better: "better",
      worse: "worse",
      table: "Every saved scan",
      tableRecent: "The last {n} saved scans",
      date: "Date",
    };
    this.registerLocalization({
      context: this,
      localesPath:
        new URL("../../../locales/insights-history.en.json", import.meta.url)
          .href + "/../",
    });
  }

  connectedCallback() {
    super.connectedCallback();
    this.__unsubscribe = onInsightsRecordChange(() => this.requestUpdate());
  }

  disconnectedCallback() {
    if (this.__unsubscribe) {
      this.__unsubscribe();
      this.__unsubscribe = null;
    }
    super.disconnectedCallback();
  }

  static get styles() {
    return [
      ...InsightsStyles,
      css`
        :host {
          display: block;
          container-type: normal;
        }
        svg {
          display: block;
          width: 100%;
          height: ${HEIGHT}px;
          margin-top: var(--hax-ui-gap);
          overflow: visible;
        }
        polyline {
          fill: none;
          stroke: var(--hax-ui-accent);
          stroke-width: 2;
          vector-effect: non-scaling-stroke;
          stroke-linejoin: round;
        }
        details {
          margin-top: var(--hax-ui-gap-md);
          font-size: var(--hax-ui-admin-font-size-xs);
        }
        summary {
          cursor: pointer;
          width: fit-content;
        }
        summary:focus-visible {
          outline: var(--hax-ui-focus-width) solid var(--hax-ui-focus);
          outline-offset: 2px;
        }
        .tbl-wrap {
          margin-top: var(--hax-ui-gap-md);
        }
      `,
    ];
  }

  _date(at) {
    return new Date(at * 1000).toLocaleDateString(undefined, {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  }

  _line(values) {
    if (values.length < 2) {
      return nothing;
    }
    const low = Math.min(...values);
    const span = Math.max(...values) - low;
    const points = values
      .map((v, i) => {
        const x = (i / (values.length - 1)) * WIDTH;
        const y = span ? HEIGHT - ((v - low) / span) * HEIGHT : HEIGHT / 2;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(" ");
    // the same numbers are in the table below, so the line is decoration
    return html`<svg
      viewBox="0 0 ${WIDTH} ${HEIGHT}"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      ${svg`<polyline points="${points}"></polyline>`}
    </svg>`;
  }

  _change(measure, now, before) {
    const diff = now - before;
    if (diff === 0) {
      return this.t.noChange;
    }
    const amount = `${diff > 0 ? "+" : "−"}${Math.abs(diff).toLocaleString()}`;
    if (measure.better !== "up" && measure.better !== "down") {
      return amount;
    }
    // said in words, never by color alone
    const good = diff > 0 === (measure.better === "up");
    return `${amount} (${good ? this.t.better : this.t.worse})`;
  }

  _tile(measure, scans) {
    const having = scans.filter((s) => typeof s[measure.key] === "number");
    if (!having.length) {
      return nothing;
    }
    const last = having[having.length - 1];
    const before = having[having.length - 2];
    return html`<div class="kpi" data-key="${measure.key}">
      <span class="l">${measure.label}</span>
      <span class="v">${last[measure.key].toLocaleString()}</span>
      ${
        before
          ? html`<span class="l change"
              >${this._change(measure, last[measure.key], before[measure.key])}
              ${this.t.since.replace("{date}", () => this._date(before.at))}</span
            >`
          : nothing
      }
      ${this._line(having.map((s) => s[measure.key]))}
    </div>`;
  }

  render() {
    const record = cachedInsightsRecord();
    if (!record) {
      return nothing;
    }
    const scans = record.scans;
    if (!scans.length) {
      return html`<p class="hax-ui-empty empty">${this.t.noScans}</p>`;
    }
    if (scans.length === 1) {
      return html`<p class="hax-ui-empty empty">
        ${this.t.oneScan.replace("{date}", () => this._date(scans[0].at))}
      </p>`;
    }
    const rows = scans.slice(-ROWS).reverse();
    return html`<div class="kpis">
        ${this.measures.map((m) => this._tile(m, scans))}
      </div>
      <details>
        <summary>
          ${
            scans.length > ROWS
              ? this.t.tableRecent.replace("{n}", () => ROWS)
              : this.t.table
          }
        </summary>
        <div
          class="tbl-wrap"
          tabindex="0"
          role="region"
          aria-label="${this.t.table}"
        >
          <table>
            <thead>
              <tr>
                <th scope="col">${this.t.date}</th>
                ${this.measures.map(
                  (m) => html`<th scope="col" class="num">${m.label}</th>`,
                )}
              </tr>
            </thead>
            <tbody>
              ${rows.map(
                (s) =>
                  html`<tr>
                    <th scope="row">${this._date(s.at)}</th>
                    ${this.measures.map(
                      (m) =>
                        html`<td class="num">
                          ${
                            typeof s[m.key] === "number"
                              ? s[m.key].toLocaleString()
                              : "–"
                          }
                        </td>`,
                    )}
                  </tr>`,
              )}
            </tbody>
          </table>
        </div>
      </details>`;
  }
}

globalThis.customElements.define(InsightsHistory.tag, InsightsHistory);
export { InsightsHistory };
