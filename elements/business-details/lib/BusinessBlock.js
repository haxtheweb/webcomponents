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
import {
  BusinessInfo,
  addressLine,
  dayName,
  directionsHref,
  formatMinutes,
  groupWeek,
  nowIn,
  openState,
  parseHours,
  phoneHref,
} from "./business-info.js";

/**
 * What the business blocks share: the words, the styles, and how the hours,
 * the address and the ways to get in touch are drawn. `info` is what they
 * draw; blocks other than business-details follow the one on the page.
 *
 * Whether it is open now depends on the visitor's clock, so it is only drawn
 * in the browser, after the first render. A page drawn on a server has the
 * week and no claim about now.
 */
export class BusinessBlock extends DDDSuper(I18NMixin(LitElement)) {
  constructor() {
    super();
    this.info = null;
    this.now = null;
    this.t = this.t || {};
    this.t = {
      ...this.t,
      hours: "Hours",
      visit: "Visit",
      contact: "Contact",
      openUntil: "Open until {time}",
      opensToday: "Closed, opens at {time}",
      opensTomorrow: "Closed, opens tomorrow at {time}",
      opensOn: "Closed, opens {day} at {time}",
      closed: "Closed",
      getDirections: "Get directions",
      mapOf: "Map of {place}",
      readReviews: "Read our reviews",
      readReviewsOn: "Read our reviews on {site}",
      nothingYet:
        "Add a Business details block to this page or to the footer, and its details show here.",
    };
    this.registerLocalization({
      context: this,
      namespace: "business-details",
      localesPath:
        new URL("../locales/business-details.en.json", import.meta.url).href +
        "/../",
    });
    this.__follow = () => {
      this.info = BusinessInfo.info;
    };
  }

  static get properties() {
    return {
      ...super.properties,
      info: { type: Object, attribute: false },
      now: { type: Object, state: true },
    };
  }

  /** does this block show the details of the block on the page? */
  get follows() {
    return true;
  }

  connectedCallback() {
    super.connectedCallback();
    if (this.follows) {
      BusinessInfo.addEventListener("change", this.__follow);
      this.__follow();
    }
    this.__clock = setInterval(() => this.__tick(), 30000);
    if (this.hasUpdated) {
      this.__tick();
    }
  }

  disconnectedCallback() {
    BusinessInfo.removeEventListener("change", this.__follow);
    clearInterval(this.__clock);
    super.disconnectedCallback();
  }

  firstUpdated(changedProperties) {
    if (super.firstUpdated) {
      super.firstUpdated(changedProperties);
    }
    this.__tick();
  }

  __tick() {
    this.now = nowIn(this.info ? this.info.timeZone : "");
  }

  updated(changedProperties) {
    if (super.updated) {
      super.updated(changedProperties);
    }
    if (changedProperties.has("info") && this.now) {
      const now = nowIn(this.info ? this.info.timeZone : "");
      if (now.day !== this.now.day || now.minutes !== this.now.minutes) {
        this.now = now;
      }
    }
  }

  static get styles() {
    return [
      super.styles,
      css`
        :host {
          display: block;
          --business-rule: light-dark(
            var(--ddd-theme-default-limestoneGray),
            var(--ddd-theme-default-slateLight)
          );
          color: inherit;
          font-size: var(--ddd-font-size-4xs);
          line-height: var(--ddd-lh-150);
        }
        :host([hidden]) {
          display: none;
        }
        .label {
          font-weight: var(
            --business-heading-font-weight,
            var(--ddd-font-weight-bold)
          );
          margin: 0 0 var(--ddd-spacing-2);
          font-size: var(--ddd-font-size-s);
          line-height: var(--ddd-lh-120);
          color: inherit;
        }
        .status {
          display: flex;
          align-items: baseline;
          gap: var(--ddd-spacing-2);
          margin: var(--business-status-margin, 0 0 var(--ddd-spacing-3));
          font-weight: var(--ddd-font-weight-bold);
        }
        /* filled when open, a ring when closed; the words say it too */
        .dot {
          flex: none;
          box-sizing: border-box;
          width: 0.75em;
          height: 0.75em;
          border: var(--ddd-border-size-sm) solid currentColor;
          border-radius: var(--ddd-radius-circle);
        }
        .status.open .dot {
          background-color: currentColor;
        }
        dl {
          margin: 0;
          max-width: 32rem;
          padding: 0;
          border: 0;
        }
        .row {
          display: flex;
          flex-wrap: wrap;
          justify-content: space-between;
          gap: 0 var(--ddd-spacing-4);
          padding: var(--ddd-spacing-1) 0;
          border-bottom: var(--ddd-border-size-xs) solid var(--business-rule);
        }
        .row:last-child {
          border-bottom: 0;
        }
        .row.today {
          font-weight: var(--ddd-font-weight-bold);
        }
        dt,
        dd {
          margin: 0;
          font-size: inherit;
          font-weight: inherit;
          line-height: inherit;
        }
        dd {
          font-variant-numeric: tabular-nums;
        }
        .as-written {
          margin: 0;
        }
        address {
          font-style: normal;
        }
        .links {
          display: flex;
          flex-direction: column;
          align-items: flex-start;
          margin-top: var(--ddd-spacing-1);
        }
        .link {
          display: inline-flex;
          align-items: center;
          gap: var(--ddd-spacing-2);
          min-height: var(--ddd-spacing-10);
          color: inherit;
          font-weight: var(--ddd-font-weight-bold);
          text-decoration: underline;
          text-underline-offset: 0.2em;
          overflow-wrap: anywhere;
          --simple-icon-width: var(--ddd-icon-4xs);
          --simple-icon-height: var(--ddd-icon-4xs);
        }
        .link:hover {
          text-decoration-thickness: 0.15em;
        }
        .link:focus-visible {
          outline: var(--ddd-focus-ring);
          outline-offset: var(--ddd-focus-offset, 2px);
        }
        .hint {
          margin: 0;
          font-style: italic;
        }
        /* paper can't say what is open now, or be tapped */
        @media print {
          .status,
          .hint,
          address + .links,
          .link.web {
            display: none;
          }
          .label {
            font-size: var(--ddd-font-size-xs);
          }
          .row {
            padding: 0;
          }
          .row.today {
            font-weight: inherit;
          }
          .link {
            min-height: 0;
            text-decoration: none;
          }
          section,
          .row {
            break-inside: avoid;
          }
        }
      `,
    ];
  }

  _label(text) {
    return text ? html`<h2 class="label">${text}</h2>` : nothing;
  }

  _status(days) {
    if (!this.now) {
      return nothing;
    }
    const state = openState(days, this.now);
    if (!state) {
      return nothing;
    }
    let words;
    if (state.open) {
      words = this.t.openUntil;
    } else if (state.inDays === 0) {
      words = this.t.opensToday;
    } else if (state.inDays === 1) {
      words = this.t.opensTomorrow;
    } else {
      words = this.t.opensOn;
    }
    return html`<p class="status ${state.open ? "open" : ""}">
      <span class="dot" aria-hidden="true"></span>
      <span
        >${words
          .replace("{day}", dayName(state.day))
          .replace("{time}", formatMinutes(state.at))}</span
      >
    </p>`;
  }

  _hours(info, { week = true } = {}) {
    const { days, unread } = parseHours(info.hours);
    const said = days.some((day) => day !== null);
    return html`
      ${said ? this._status(days) : nothing}
      ${
        week && said
          ? html`<dl>${groupWeek(days).map((row) => this._hoursRow(row))}</dl>`
          : nothing
      }
      ${week ? unread.map((line) => html`<p class="as-written">${line}</p>`) : nothing}
    `;
  }

  _hoursRow(row) {
    const first = dayName(row.days[0]);
    const last = dayName(row.days[row.days.length - 1]);
    const today = !!this.now && row.days.includes(this.now.day);
    return html`<div class="row ${today ? "today" : ""}">
      <dt>${row.days.length > 1 ? html`${first} – ${last}` : first}</dt>
      <dd>
        ${
          row.ranges.length > 0
            ? row.ranges
                .map(
                  ([open, close]) =>
                    `${formatMinutes(open)} – ${formatMinutes(close)}`,
                )
                .join(", ")
            : this.t.closed
        }
      </dd>
    </div>`;
  }

  _address(info) {
    if (!addressLine(info)) {
      return nothing;
    }
    const cityLine = [
      info.city,
      [info.region, info.postalCode].filter(Boolean).join(" "),
    ]
      .filter(Boolean)
      .join(", ");
    return html`<address>
        ${info.street}${info.street && cityLine ? html`<br />` : nothing}${cityLine}
      </address>
      <div class="links">
        <a
          class="link"
          href="${sanitizeURLValue(directionsHref(info), "")}"
          target="_blank"
          rel="noopener noreferrer"
          ><simple-icon-lite
            icon="maps:directions"
            aria-hidden="true"
          ></simple-icon-lite
          >${this.t.getDirections}</a
        >
      </div>`;
  }

  _reviews(info) {
    const href = sanitizeURLValue(info.reviewLink, "");
    return href
      ? html`<a class="link web" href="${href}"
          ><simple-icon-lite
            icon="icons:star"
            aria-hidden="true"
          ></simple-icon-lite
          >${
            info.reviewSite
              ? this.t.readReviewsOn.replace("{site}", info.reviewSite)
              : this.t.readReviews
          }</a
        >`
      : nothing;
  }

  _contact(info) {
    const email = String(info.email || "").trim();
    return html`<div class="links">
      ${
        phoneHref(info.phone)
          ? html`<a
              class="link"
              href="${sanitizeURLValue(phoneHref(info.phone), "")}"
              ><simple-icon-lite
                icon="communication:call"
                aria-hidden="true"
              ></simple-icon-lite
              >${info.phone}</a
            >`
          : nothing
      }
      ${
        email
          ? html`<a
              class="link"
              href="${sanitizeURLValue(`mailto:${email}`, "")}"
              ><simple-icon-lite
                icon="communication:email"
                aria-hidden="true"
              ></simple-icon-lite
              >${email}</a
            >`
          : nothing
      }
      ${
        info.orderLink && sanitizeURLValue(info.orderLink, "")
          ? html`<a
              class="link web"
              href="${sanitizeURLValue(info.orderLink, "")}"
              ><simple-icon-lite
                icon="icons:shopping-cart"
                aria-hidden="true"
              ></simple-icon-lite
              >${info.orderLabel}</a
            >`
          : nothing
      }
      ${this._reviews(info)}
    </div>`;
  }
}
