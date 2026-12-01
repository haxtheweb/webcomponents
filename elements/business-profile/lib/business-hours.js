/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { html, css } from "lit";
import { LitElement } from "lit";
import { DDDSuper } from "@haxtheweb/d-d-d/d-d-d.js";
import { I18NMixin } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";
import "@haxtheweb/simple-icon/lib/simple-icon-lite.js";
import "@haxtheweb/simple-icon/lib/simple-icons.js";
import {
  BusinessProfileStore,
  DAYS,
  openState,
  formatTime,
  nowIn,
} from "./business-profile-state.js";

/**
 * `business-hours`
 * Hours from the business profile, with whether the business is open right
 * now in its own time zone. `compact` shows only today's line.
 * @element business-hours
 */
export class BusinessHours extends DDDSuper(I18NMixin(LitElement)) {
  static get tag() {
    return "business-hours";
  }
  constructor() {
    super();
    this.compact = false;
    this.heading = "Hours";
    this.profile = BusinessProfileStore.data;
    this.t = this.t || {};
    this.t = {
      ...this.t,
      openNow: "Open now",
      closedNow: "Closed now",
      closesAt: "Closes at {time}",
      opensAt: "Opens {day} at {time}",
      today: "today",
      tomorrow: "tomorrow",
      closed: "Closed",
      todayLabel: "Today",
      noHours: "Hours are not set yet.",
      sunday: "Sunday",
      monday: "Monday",
      tuesday: "Tuesday",
      wednesday: "Wednesday",
      thursday: "Thursday",
      friday: "Friday",
      saturday: "Saturday",
    };
    this.registerLocalization({
      context: this,
      localesPath:
        new URL("../locales/business-hours.en.json", import.meta.url).href +
        "/../",
    });
    this.__onChange = (e) => {
      this.profile = e.detail;
    };
  }
  static get properties() {
    return {
      ...super.properties,
      compact: { type: Boolean, reflect: true },
      heading: { type: String },
      profile: { type: Object, state: true },
    };
  }
  connectedCallback() {
    super.connectedCallback();
    BusinessProfileStore.addEventListener("change", this.__onChange);
    // a profile set while loading (e.g. by a business-profile on this page)
    // is not replaced by an empty result
    BusinessProfileStore.load().then((p) => {
      if (p) {
        this.profile = p;
      }
    });
    // the open state follows the clock
    this.__tick = setInterval(() => this.requestUpdate(), 60000);
  }
  disconnectedCallback() {
    BusinessProfileStore.removeEventListener("change", this.__onChange);
    clearInterval(this.__tick);
    super.disconnectedCallback();
  }
  static get styles() {
    return [
      super.styles,
      css`
        :host {
          display: block;
          font-family: var(--ddd-font-navigation);
          color: inherit;
        }
        .status {
          display: inline-flex;
          align-items: center;
          gap: var(--ddd-spacing-2);
          font-weight: var(--ddd-font-weight-bold);
          font-size: var(--ddd-font-size-xs);
        }
        .status simple-icon-lite {
          --simple-icon-height: var(--ddd-icon-xs);
          --simple-icon-width: var(--ddd-icon-xs);
        }
        .status .dot {
          display: inline-block;
          width: var(--ddd-spacing-3);
          height: var(--ddd-spacing-3);
          border-radius: var(--ddd-radius-circle);
          border: var(--ddd-border-xs);
          border-color: currentColor;
        }
        .status.open .dot {
          background-color: currentColor;
        }
        .next {
          display: block;
          font-size: var(--ddd-font-size-4xs);
          margin-top: var(--ddd-spacing-1);
        }
        h3 {
          margin: var(--ddd-spacing-0) var(--ddd-spacing-0) var(--ddd-spacing-3)
            var(--ddd-spacing-0);
          font-size: var(--ddd-font-size-s);
        }
        table {
          border-collapse: collapse;
          width: 100%;
          margin-top: var(--ddd-spacing-4);
          font-size: var(--ddd-font-size-4xs);
        }
        th,
        td {
          text-align: left;
          padding: var(--ddd-spacing-2) var(--ddd-spacing-3);
          border-bottom: var(--ddd-border-xs);
          border-color: light-dark(
            var(--ddd-theme-default-limestoneGray),
            var(--ddd-theme-default-slateGray)
          );
        }
        th {
          font-weight: var(--ddd-font-weight-regular);
        }
        tr.today th,
        tr.today td {
          font-weight: var(--ddd-font-weight-bold);
        }
        tr.today th {
          border-left: var(--ddd-spacing-1) solid currentColor;
        }
        .tag {
          font-size: var(--ddd-font-size-4xs);
          margin-left: var(--ddd-spacing-2);
        }
      `,
    ];
  }
  _dayLabel(d) {
    if (d === "today") {
      return this.t.today;
    }
    if (d === "tomorrow") {
      return this.t.tomorrow;
    }
    return this.t[d] || d;
  }
  render() {
    const p = this.profile;
    if (!p || !p.hours || !p.hours.length) {
      return html`<p>${this.t.noHours}</p>`;
    }
    const s = openState(p);
    const next = s.open
      ? this.t.closesAt.replace("{time}", formatTime(s.until))
      : s.nextTime
        ? this.t.opensAt
            .replace("{day}", this._dayLabel(s.nextDay))
            .replace("{time}", formatTime(s.nextTime))
        : "";
    const status = html`<p
        class="status ${s.open ? "open" : "closed"}"
        role="status"
      >
        <span class="dot" aria-hidden="true"></span>
        <simple-icon-lite
          icon="icons:schedule"
          aria-hidden="true"
        ></simple-icon-lite>
        <span>${s.open ? this.t.openNow : this.t.closedNow}</span>
      </p>
      <span class="next">${next}</span>`;
    if (this.compact) {
      return html`${status}`;
    }
    const today = DAYS[nowIn(p.timeZone).day];
    return html`
      ${this.heading ? html`<h3>${this.heading}</h3>` : ""} ${status}
      <table>
        <tbody>
          ${DAYS.slice(1)
            .concat(DAYS.slice(0, 1))
            .map((d) => {
              const h = p.hours.find((x) => x.day === d);
              return html`<tr class="${d === today ? "today" : ""}">
                <th scope="row">
                  ${this.t[d]}${
                    d === today
                      ? html`<span class="tag">(${this.t.todayLabel})</span>`
                      : ""
                  }
                </th>
                <td>
                  ${
                    h && h.open && h.close
                      ? `${formatTime(h.open)} – ${formatTime(h.close)}`
                      : this.t.closed
                  }
                </td>
              </tr>`;
            })}
        </tbody>
      </table>
    `;
  }
  /**
   * HAX hooks this element implements
   */
  haxHooks() {
    return {
      gizmoRegistration: "haxgizmoRegistration",
    };
  }

  /**
   * Register the haxProperties locales so HAX can translate the editor UI.
   */
  haxgizmoRegistration() {
    globalThis.dispatchEvent(
      new CustomEvent("i18n-manager-register-element", {
        detail: {
          namespace: `business-hours.haxProperties`,
          localesPath:
            new URL("../locales/business-hours.en.json", import.meta.url).href +
            "/../",
        },
      }),
    );
  }

  static get haxProperties() {
    return new URL(`./${this.tag}.haxProperties.json`, import.meta.url).href;
  }
}
globalThis.customElements.define(BusinessHours.tag, BusinessHours);
