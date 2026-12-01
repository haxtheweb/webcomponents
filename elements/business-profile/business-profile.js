/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { LitElement, html, css } from "lit";
import { DDDSuper } from "@haxtheweb/d-d-d/d-d-d.js";
import { I18NMixin } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";
import {
  BusinessProfileStore,
  DAYS,
  profileFromElement,
  addressLine,
  formatTime,
} from "./lib/business-profile-state.js";

/**
 * `business-profile`
 * The facts about a business, kept in one place: name, phone, address,
 * hours, ordering and review links, menu file. Shown as a summary card on
 * the page that holds it; the storefront theme, `business-hours` and
 * `business-location` all read it, and it writes schema.org Restaurant data
 * into the page head for search engines.
 *
 * @demo index.html
 * @element business-profile
 */
export class BusinessProfile extends DDDSuper(I18NMixin(LitElement)) {
  static get tag() {
    return "business-profile";
  }

  constructor() {
    super();
    this.name = "";
    this.cuisine = "";
    this.phone = "";
    this.email = "";
    this.street = "";
    this.locality = "";
    this.region = "";
    this.postalCode = "";
    this.timeZone = "";
    this.hours = [];
    this.orderLinks = [];
    this.reviewUrl = "";
    this.reviewSite = "";
    this.reviewScore = "";
    this.reviewCount = "";
    this.menuFile = "";
    this.t = this.t || {};
    this.t = {
      ...this.t,
      heading: "Business details",
      lede: "Everything below appears across the site: the header, footer, hours, map and ordering buttons.",
      name: "Name",
      phone: "Phone",
      email: "Email",
      address: "Address",
      hours: "Hours",
      ordering: "Online ordering",
      reviews: "Reviews",
      menu: "Menu file",
      closed: "Closed",
      notSet: "Not set",
      ratingOf: "{score} of 5",
      fromReviews: "from {count} reviews",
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
        new URL("./locales/business-profile.en.json", import.meta.url).href +
        "/../",
    });
  }

  static get properties() {
    return {
      ...super.properties,
      name: { type: String, reflect: true },
      cuisine: { type: String, reflect: true },
      phone: { type: String, reflect: true },
      email: { type: String, reflect: true },
      street: { type: String, reflect: true },
      locality: { type: String, reflect: true },
      region: { type: String, reflect: true },
      postalCode: { type: String, reflect: true, attribute: "postal-code" },
      timeZone: { type: String, reflect: true, attribute: "time-zone" },
      hours: { type: Array, reflect: true },
      orderLinks: { type: Array, reflect: true, attribute: "order-links" },
      reviewUrl: { type: String, reflect: true, attribute: "review-url" },
      reviewSite: { type: String, reflect: true, attribute: "review-site" },
      reviewScore: { type: String, reflect: true, attribute: "review-score" },
      reviewCount: { type: String, reflect: true, attribute: "review-count" },
      menuFile: { type: String, reflect: true, attribute: "menu-file" },
    };
  }

  updated(changedProperties) {
    if (super.updated) {
      super.updated(changedProperties);
    }
    // the profile being edited is the profile everything shows
    BusinessProfileStore.set(profileFromElement(this));
  }

  static get styles() {
    return [
      super.styles,
      css`
        :host {
          display: block;
          margin: var(--ddd-spacing-6) 0;
          font-family: var(--ddd-font-navigation);
        }
        .card {
          border: var(--ddd-border-sm);
          border-color: light-dark(
            var(--ddd-theme-default-limestoneGray),
            var(--ddd-theme-default-slateGray)
          );
          border-top: var(--ddd-spacing-2) solid var(--ddd-palette-color-1);
          border-radius: var(--ddd-radius-sm);
          background-color: light-dark(
            var(--ddd-theme-default-white),
            var(--ddd-theme-default-coalyGray)
          );
          color: light-dark(
            var(--ddd-theme-default-coalyGray),
            var(--ddd-theme-default-white)
          );
          padding: var(--ddd-spacing-6);
        }
        h2 {
          margin: var(--ddd-spacing-0) var(--ddd-spacing-0) var(--ddd-spacing-2)
            var(--ddd-spacing-0);
          font-size: var(--ddd-font-size-ms);
        }
        p.lede {
          margin: var(--ddd-spacing-0) var(--ddd-spacing-0) var(--ddd-spacing-4)
            var(--ddd-spacing-0);
          font-size: var(--ddd-font-size-4xs);
        }
        dl {
          display: grid;
          grid-template-columns: minmax(8em, max-content) 1fr;
          gap: var(--ddd-spacing-2) var(--ddd-spacing-6);
          margin: var(--ddd-spacing-0);
        }
        dt {
          font-weight: var(--ddd-font-weight-bold);
        }
        dd {
          margin: var(--ddd-spacing-0);
          overflow-wrap: anywhere;
        }
        ul {
          margin: var(--ddd-spacing-0);
          padding: var(--ddd-spacing-0);
          list-style: none;
        }
        @media (max-width: 600px) {
          dl {
            grid-template-columns: 1fr;
          }
          dd {
            margin-bottom: var(--ddd-spacing-3);
          }
        }
      `,
    ];
  }
  render() {
    const p = profileFromElement(this);
    const ns = html`<em>${this.t.notSet}</em>`;
    return html`
      <section class="card" aria-labelledby="h">
        <h2 id="h">${this.t.heading}</h2>
        <p class="lede">${this.t.lede}</p>
        <dl>
          <dt>${this.t.name}</dt>
          <dd>${p.name || ns}${p.cuisine ? ` · ${p.cuisine}` : ""}</dd>
          <dt>${this.t.phone}</dt>
          <dd>${p.phone || ns}</dd>
          <dt>${this.t.email}</dt>
          <dd>${p.email || ns}</dd>
          <dt>${this.t.address}</dt>
          <dd>${addressLine(p) || ns}</dd>
          <dt>${this.t.hours}</dt>
          <dd>
            <ul>
              ${DAYS.map((d) => {
                const h = p.hours.find((x) => x.day === d);
                return html`<li>
                  ${this.t[d]}:
                  ${
                    h && h.open && h.close
                      ? `${formatTime(h.open)} – ${formatTime(h.close)}`
                      : this.t.closed
                  }
                </li>`;
              })}
            </ul>
          </dd>
          <dt>${this.t.ordering}</dt>
          <dd>
            ${
              p.orderLinks.length
                ? html`<ul>
                    ${p.orderLinks.map((l) => html`<li>${l.label}</li>`)}
                  </ul>`
                : ns
            }
          </dd>
          <dt>${this.t.reviews}</dt>
          <dd>
            ${
              p.reviewSite
                ? [
                    p.reviewSite,
                    p.reviewScore
                      ? this.t.ratingOf.replace("{score}", p.reviewScore)
                      : "",
                    p.reviewCount
                      ? this.t.fromReviews.replace("{count}", p.reviewCount)
                      : "",
                  ]
                    .filter(Boolean)
                    .join(", ")
                : ns
            }
          </dd>
          <dt>${this.t.menu}</dt>
          <dd>${p.menuFile || ns}</dd>
        </dl>
      </section>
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
          namespace: `business-profile.haxProperties`,
          localesPath:
            new URL("./locales/business-profile.en.json", import.meta.url)
              .href + "/../",
        },
      }),
    );
  }

  static get haxProperties() {
    return new URL(`./lib/${this.tag}.haxProperties.json`, import.meta.url)
      .href;
  }
}

globalThis.customElements.define(BusinessProfile.tag, BusinessProfile);
