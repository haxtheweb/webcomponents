/**
 * Copyright 2021 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 *
 * CREATIVE COMMONS CREDIT: All graphics and visuals gathered from: https://remixer.visualthinkery.com/a/OEG-postcard based on: https://creativecommons.org/licenses/by-sa/4.0/?ref=fahim.pages.dev
 * Work originally produced as part of edtechjoker class 5 - Web component development course
 * Group: 3b4b.
 * Github users:
 *   dronk6
 *   liljimmyk99
 *   francescaansell
 *   AshadRathod
 */
import { LitElement, html, css } from "lit";
import { I18NMixin } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";
/**
 * `post-card`
 * `sending you mail from afar, or the browser.`
 * @demo demo/index.html
 * @element post-card
 */
const postCardLines = new URL(
  `./lib/assets/postcard-lines.png`,
  import.meta.url,
).href;
const entireCardBg = new URL(`./lib/assets/postcard-bg.jpg`, import.meta.url)
  .href;
export class PostCard extends I18NMixin(LitElement) {
  static get tag() {
    return "post-card";
  }

  constructor() {
    super();
    this.t = {
      ...this.t,
      label: "Post Card",
      send: "To",
      receive: "From",
    };
    this.photoSrc = new URL(
      `./lib/assets/postcard-photo-stock.jpg`,
      import.meta.url,
    ).href;
    this.stampSrc = new URL(
      `./lib/assets/postcard-stamp-stock.jpg`,
      import.meta.url,
    ).href;
    this.postMarkLocations = "insert - locations - here";

    // through the mixin so the manager is loaded before we register;
    // the bare register event was lost when nothing on the page had
    // loaded i18n-manager yet
    this.registerLocalization({
      context: this,
      namespace: "post-card",
      localesPath:
        new URL("./locales/post-card.es.json", import.meta.url).href + "/../",
    });

    setTimeout(() => {
      import("./lib/PostCardPhoto.js");
      import("./lib/PostCardStamp.js");
      import("./lib/PostCardPostmark.js");
    }, 0);
  }
  /**
   * i18n-manager keeps what is registered with it: release this card while
   * it is off the page and register it again when it comes back (the HAX
   * editor moves elements by removing and re-adding them). Same as
   * releaseLocalization / restoreLocalization in i18n-manager's I18NMixin.js,
   * looked up at runtime so post-card keeps registering without importing
   * the manager.
   */
  connectedCallback() {
    super.connectedCallback();
    const manager =
      globalThis.I18NManagerStore && globalThis.I18NManagerStore.instance;
    if (this.__i18nReleased && manager) {
      this.__i18nReleased.forEach((detail) =>
        manager.registerLocalization(detail),
      );
    }
    this.__i18nReleased = null;
  }
  disconnectedCallback() {
    const manager =
      globalThis.I18NManagerStore && globalThis.I18NManagerStore.instance;
    if (manager && manager.deregisterLocalization && manager.elements) {
      const details = manager.elements.filter((e) => e.context === this);
      if (details.length) {
        this.__i18nReleased = details;
        manager.deregisterLocalization(this);
      }
    }
    super.disconnectedCallback();
  }
  /**
   * LitElement / popular convention
   */
  static get properties() {
    return {
      t: { type: Object },
      to: { type: String, reflect: true },
      from: { type: String, reflect: true },
      message: { type: String, reflect: true },
      photoSrc: { type: String, attribute: "photo-src", reflect: true },
      stampSrc: { type: String, attribute: "stamp-src", reflect: true },
      postMarkLocations: {
        type: String,
        reflect: true,
        attribute: "post-mark-locations",
      },
    };
  }

  /**
   * LitElement shadow styles convention
   */
  static get styles() {
    return css`
      :host {
        --width-body: 690px;
        height: calc(var(--width-body) * (2 / 3));
        width: var(--width-body);
        margin: 20px;
        display: inline-grid;
        grid-template-rows: 1fr 1fr 1fr 1fr;
        grid-template-columns: 1fr 1fr 1fr 1fr 1fr;
        transition: all 0.35s ease-in-out;
      }
      /* center it: auto margins only center a block-level box, and this one is
         inline by default */
      :host([data-margin="center"]) {
        display: grid;
      }

      /* a paper postcard stays light in dark mode: color-scheme light keeps
         light-dark() values (slotted content included) on their light side
         and the ink colour is pinned so the text never turns white */
      .entireCard {
        color-scheme: light;
        color: var(--ddd-theme-default-coalyGray, #262626);
        height: calc(var(--width-body) * (2 / 3));
        width: var(--width-body);
        background-color: rgb(246, 240, 232);
        border: 1px solid lightgrey;
        box-shadow: grey 3px 3px 3px;
        text-align: center;
        display: inline-grid;
        grid-template-rows: 1fr 2fr 1fr;
        grid-template-columns: 1fr 1fr 1fr;
        text-transform: uppercase;
        font-family: "Patrick Hand", cursive;
      }

      .backgroundLines {
        display: block;
        z-index: 1;
        padding: 0px;
        border: none;
        width: var(--width-body);
        height: calc(var(--width-body) * (2 / 3));
      }

      .label {
        letter-spacing: 16px;
        font-size: 50px;
        font-weight: 400;
        color: rgb(202, 134, 134);
        text-align: center;
        z-index: 2;
      }

      .backgroundLines img {
        width: calc(var(--width-body) * (17 / 25));
        mix-blend-mode: multiply;
        transform: translate(14%, -10%);
      }

      .foregroundElements {
        z-index: 2;
        display: inline-grid;
        position: absolute;
        width: var(--width-body);
        height: calc(var(--width-body) * (2 / 3));
      }

      /* Inlcudes both the post mark and the stamp */
      .postage {
        grid-column: 4 / 5;
        grid-row: 1 / 2;
        font-family: "Bebas Neue", sans-serif;
        display: grid;
        display: inline-grid;
        grid-template-columns: 330px 1fr;
        grid-template-rows: 150px 1fr;
      }

      /* left/right in this card stay physical on purpose: the text sits on
         the address lines and stamp area of the postcard artwork */
      .stamp {
        z-index: 3;
        grid-area: 1 / 1 / 1 / 1;
        margin-left: 195px;
        margin-bottom: 20px;
        padding-top: 20px;
      }

      .postmark {
        z-index: 5;
        grid-area: 1 / 1 / 1 / 1;
        padding-top: 35px;
      }

      .image {
        grid-column: 1 / 3;
        grid-row: 1 / 4;
        border-radius: 1px;
        padding-top: 70px;
      }

      .tofrom {
        grid-column: 4 / 6;
        grid-row: 2 / 5;
        font-size: 20px;
      }

      .tofrom ::slotted(*),
      .tofrom .toContent,
      .tofrom .fromContent {
        width: 270px;
        margin: auto;
        opacity: var(--ddd-opacity-80, 0.8);
        text-align: center;
      }

      .to {
        height: 150px;
        margin-bottom: 20px;
      }

      .to ::slotted(*),
      .to .toContent {
        height: 100px;
        font-size: 40px;
        font-weight: bolder;
        letter-spacing: 2px;
        line-height: 1.25;
        margin-top: 12px;
        overflow: hidden;
      }

      .from {
        height: 140px;
      }

      .from ::slotted(*),
      .from .fromContent {
        height: 70px;
        font-size: 22px;
        font-weight: bolder;
        letter-spacing: 1px;
        line-height: var(--ddd-lh-100, 1);
        margin-top: 8px;
        overflow: hidden;
        display: flex;
        place-content: flex-end center;
        align-items: flex-end;
      }

      h2,
      h3 {
        margin: 0px;
      }

      .tofrom h3 {
        text-align: start;
        transform: rotate(-1deg);
        color: #ca8686;
        padding-inline-start: 20px;
      }

      .message {
        grid-column: 1 / 3;
        grid-row: 2 / 5;
        padding-inline-end: 20px;
        padding-bottom: 20px;
        padding-top: 200px;
        font-size: 22px;
        margin: auto;
      }

      .message ::slotted(*),
      .message .messageContent {
        width: 270px;
        height: 100px;
        font-weight: bolder;
        text-align: center;
        line-height: 1.1;
        overflow: hidden;
        align-self: center;
        display: flex;
        align-items: center;
        justify-content: center;
      }

      /* Query sizes sourced from: https://www.geeksforgeeks.org/how-to-target-desktop-tablet-and-mobile-using-media-query/ */
      @media (max-width: 370px) {
        :host {
          transform: scale(0.25);
          transition: all 0.35s ease-in-out;
        }
      }

      @media (min-width: 371px) and (max-width: 480px) {
        :host {
          transform: scale(0.5);
          transition: all 0.35s ease-in-out;
        }
      }

      @media (min-width: 481px) and (max-width: 600px) {
        :host {
          transform: scale(0.6);
          transition: all 0.35s ease-in-out;
        }
      }

      @media (min-width: 601px) and (max-width: 720px) {
        :host {
          transform: scale(0.8);
          transition: all 0.35s ease-in-out;
        }
      }

      @media (min-width: 721px) {
        :host {
          transform: scale(1);
          transition: all 0.35s ease-in-out;
        }
      }
      @media (prefers-reduced-motion: reduce) {
        :host {
          transition: none;
        }
      }
    `;
  }
  /**
   * LitElement render life cycle
   */
  render() {
    return html`
      <div class="entireCard" style="background-image: url(${entireCardBg});">
        <div class="backgroundLines">
          <h2 class="label">${this.t.label}</h2>
          <img loading="lazy" alt="" src="${postCardLines}" />
        </div>
        <div class="foregroundElements">
          <div class="postage">
            <post-card-postmark
              class="postmark"
              locations="${this.postMarkLocations}"
            ></post-card-postmark>
            <post-card-stamp
              class="stamp"
              image="${this.stampSrc}"
            ></post-card-stamp>
          </div>
          <div class="image">
            <post-card-photo image="${this.photoSrc}"></post-card-photo>
          </div>
          <div class="tofrom">
            <div class="to">
              <h3>${this.t.send}</h3>
              <slot name="to"><div class="toContent">${this.to}</div></slot>
            </div>
            <div class="from">
              <h3>${this.t.receive}:</h3>
              <slot name="from"
                ><div class="fromContent">${this.from}</div></slot
              >
            </div>
          </div>
          <div class="message">
            <slot name="message"
              ><div class="messageContent">${this.message}</div></slot
            >
          </div>
        </div>
      </div>
    `;
  }

  /**
   * haxProperties integration via file reference
   */
  static get haxProperties() {
    return new URL(`./lib/post-card.haxProperties.json`, import.meta.url).href;
  }
}

globalThis.customElements.define(PostCard.tag, PostCard);
