/**
 * Copyright 2018 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { LitElement, html, css } from "lit";
import "@haxtheweb/simple-icon/lib/simple-icon-lite.js";
import "@haxtheweb/simple-icon/lib/simple-icons.js";
import { I18NMixin } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";
import "@haxtheweb/simple-tooltip/simple-tooltip.js";
class MapMenuItem extends I18NMixin(LitElement) {
  /**
   * LitElement constructable styles enhancement
   */
  static get styles() {
    return [
      css`
        :host {
          display: block;
          position: relative;
          font-size: var(--map-menu-font-size);
          overflow: var(--map-menu-item-overflow, hidden);
          /* optional rule above each row (USWDS side navigation); off unless
             a theme sets --map-menu-item-divider, e.g. 1px solid <color> */
          border-top: var(--map-menu-item-divider, none);
        }
        simple-icon-lite {
          display: inline-flex;
          --simple-icon-height: var(--map-menu-item-icon-height);
          --simple-icon-width: var(--map-menu-item-icon-height);
          margin-right: 8px;
        }
        /* an unpublished page: struck through with its icon, in a red that
           keeps its contrast on light and dark menus (half-opacity red was
           close to invisible on a dark menu) */
        :host(:not([published])) {
          text-decoration: line-through;
          color: var(
            --map-menu-item-unpublished-color,
            light-dark(
              var(--ddd-theme-default-original87Pink, #bc204b),
              var(--ddd-theme-default-discoveryCoral, #f2665e)
            )
          );
        }

        :host([hide-in-menu]) {
          display: none !important;
        }

        a:focus-visible {
          outline-offset: -2px;
        }
        .title {
          text-transform: var(--map-menu-text-transform, none);
          font-size: var(--map-menu-font-size);
          font-weight: var(--map-menu-font-weight);
          vertical-align: middle;
          width: auto;
          /* long titles wrap rather than end in an ellipsis (WCAG 1.4.12) */
          white-space: normal;
          overflow-wrap: anywhere;
        }
        a,
        a:visited {
          display: block;
          color: var(--map-menu-item-a-color, inherit);
          text-decoration: var(--map-menu-item-a-text-decoration, none);
        }
        :host(:dir(rtl)) {
          --map-menu-item-active-accent-direction: -1;
        }
        :host([active]) .control,
        :host([active]) a .control {
          color: var(
            --map-menu-item-a-active-color,
            var(--map-menu-item-a-color, inherit)
          );
          font-weight: var(--map-menu-item-button-active-font-weight, bold);
          text-decoration: var(
            --map-menu-active-item-text-decoration,
            var(--map-menu-header-a-text-decoration-hover, none)
          );
          /* default: a tint of the row's own text color, which reads in
             light and dark whatever color the theme gives menu text; a
             theme that wants a solid fill sets the background and the text */
          background-color: var(
            --map-menu-item-a-active-background-color,
            color-mix(in srgb, currentColor 12%, transparent)
          );
          border-radius: var(--map-menu-item-border-radius, 0px);
          /* optional accent bar on the start edge of the active row, off
             unless a theme sets --map-menu-item-active-accent-width */
          box-shadow: inset
            calc(
              var(--map-menu-item-active-accent-direction, 1) *
                var(--map-menu-item-active-accent-width, 0px)
            )
            0 0 0
            var(
              --map-menu-item-active-accent-color,
              var(--ddd-theme-primary, currentColor)
            );
        }

        a:hover .control,
        a:active .control,
        a:focus .control {
          color: var(
            --map-menu-item-a-active-color,
            var(--map-menu-item-a-color, inherit)
          );
          text-decoration: var(--map-menu-header-a-text-decoration-hover, none);
          background-color: var(
            --map-menu-item-a-active-background-color,
            color-mix(in srgb, currentColor 12%, transparent)
          );
          border-radius: var(--map-menu-item-border-radius, 0px);
        }
        /* the row is drawn by this span, not by a button: a button in a link
           is invalid, and was read out as "button link". The size is the one
           a button's text has, which rows without a menu font size kept */
        .control {
          box-sizing: border-box;
          font-size: 13.3333px;
          font-weight: normal;
          letter-spacing: normal;
          cursor: pointer;
          color: inherit;
          /* colors only: with "all", every row also animates the visibility and
             weight it takes on, and the menu is laid out on every frame */
          transition: var(--ddd-duration-normal, 0.3s) ease-in;
          transition-property: color, background-color, box-shadow;
          display: flex;
          font-family: inherit;
          background-color: transparent;
          text-transform: none;
          width: 100%;
          justify-content: left;
          margin: 0px;
          border: 0;
          line-height: var(
            --map-menu-item-button-height,
            var(--map-menu-item-height)
          );
          padding: 10px 0 10px 30px;
          text-align: left;
          border-radius: 0;
          vertical-align: middle;
        }
        :host([is-nested]) .control {
          padding: 10px 20px;
          text-align: left;
        }
        :host(:not([icon=""])) .control {
          padding: 10px 0 10px 4px;
        }
        :host([status="new"]) a::after {
          border-right: 8px solid green;
          content: "";
          margin-left: -8px;
        }
        :host([status="modified"]) a::after {
          border-right: 8px solid orange;
          content: "";
          margin-left: -8px;
        }
        :host([status="delete"]) a::after {
          border-right: 8px solid red;
          content: "";
          margin-left: -8px;
        }
        #unpublished {
          color: inherit;
        }
        .no-icon {
          display: inline-flex;
        }
        .ops {
          position: absolute;
          display: block;
          right: 0px;
          height: var(--ddd-control-height-sm, 40px);
          top: 0px;
          z-index: 2;
          margin: 0 4px 0 0;
        }
        .ops .op {
          --simple-icon-height: 16px;
          --simple-icon-width: 16px;
          /* 28px across, the same as the Page Actions pencil (WCAG 2.2 asks
             for at least 24px) */
          --haxcms-page-operations-ops-icon-size: 14px;
          --haxcms-page-operations-ops-height: 28px;
          --haxcms-page-operations-ops-width: 28px;
          margin: 4px;
          color: var(--map-menu-item-a-active-color, currentColor);
        }

        /* nothing moves with prefers-reduced-motion */
        @media (prefers-reduced-motion: reduce) {
          :host,
          *,
          *::before,
          *::after {
            animation-duration: 0.01ms !important;
            animation-iteration-count: 1 !important;
            transition-duration: 0.01ms !important;
            transition-delay: 0ms !important;
          }
        }
      `,
    ];
  }
  /**
   * LitElement life cycle - render callback
   */
  render() {
    return html` <a href="${this.url}" title="${this.itemtitle}">
        <span class="control">
          ${
            !this.published
              ? html`<simple-icon-lite
                  id="unpublished"
                  title="${this.t.pageIsUnpublished}"
                  icon="icons:visibility-off"
                ></simple-icon-lite>`
              : ``
          }
          ${
            this.icon
              ? html`
                  <simple-icon-lite
                    icon="${this.icon}"
                    id="icon"
                  ></simple-icon-lite>
                  ${
                    this.iconLabel
                      ? html`<simple-tooltip for="icon"
                          >${this.iconLabel}</simple-tooltip
                        >`
                      : ``
                  }
                `
              : html`<div class="no-icon"></div>`
          }
          <span class="title">${this.itemtitle}</span>
        </span>
      </a>
      ${
        this.editControls && this.active
          ? html` <div class="ops">
              <haxcms-page-operations
                class="op"
                action-id="${this.id}"
              ></haxcms-page-operations>
            </div>`
          : ``
      }`;
  }
  static get tag() {
    return "map-menu-item";
  }
  constructor() {
    super();
    this.editControls = false;
    this.isNested = false;
    this.icon = null;
    this.iconLabel = null;
    this.itemtitle = "";
    this.url = "";
    this.active = false;
    this.hovered = false;
    this.hideInMenu = false;
    this.published = false;
    this.locked = false;
    this.status = "";
    this.t = {
      pageIsUnpublished: "Page is unpublished",
    };
    this.registerLocalization({
      context: this,
      namespace: "map-menu",
      localesPath:
        new URL("../locales/map-menu.es.json", import.meta.url).href + "/../",
    });
    setTimeout(() => {
      this.addEventListener("focusin", this.__active.bind(this));
      this.addEventListener("focusout", this.__deactive.bind(this));
      this.addEventListener("mouseover", this.__active.bind(this));
      this.addEventListener("mouseleave", this.__deactive.bind(this));
    }, 0);
  }

  __active() {
    this.hovered = true;
  }
  __deactive() {
    this.hovered = false;
  }
  /**
   * LitElement life cycle - properties definition
   */
  static get properties() {
    return {
      ...super.properties,
      icon: {
        type: String,
        reflect: true,
      },
      editControls: {
        type: Boolean,
        attribute: "edit-controls",
      },
      isNested: {
        type: Boolean,
        attribute: "is-nested",
      },
      hovered: {
        type: Boolean,
        reflect: true,
      },
      iconLabel: {
        type: String,
        attribute: "icon-label",
      },
      itemtitle: {
        type: String,
      },
      url: {
        type: String,
      },
      id: {
        type: String,
        reflect: true,
      },
      active: {
        type: Boolean,
        reflect: true,
      },
      selected: {
        type: String,
      },
      published: {
        type: Boolean,
        reflect: true,
      },
      hideInMenu: {
        type: Boolean,
        reflect: true,
        attribute: "hide-in-menu",
      },
      locked: {
        type: Boolean,
        reflect: true,
      },
      status: {
        type: String,
        reflect: true,
      },
    };
  }
  /**
   * LitElement life cycle - properties changed callback
   */
  updated(changedProperties) {
    changedProperties.forEach((oldValue, propName) => {
      if (["id", "selected"].includes(propName)) {
        this.__selectedChanged(this.selected, this.id);
      }
    });
  }
  __selectedChanged(selected, id) {
    if (selected === id) {
      Promise.resolve().then(() => {
        this.dispatchEvent(
          new CustomEvent("active-item", {
            bubbles: true,
            cancelable: true,
            composed: true,
            detail: this,
          }),
        );
      });
    }
  }

  _click() {
    this.blur();
    this.dispatchEvent(
      new CustomEvent("link-clicked", {
        bubbles: true,
        cancelable: true,
        composed: true,
        detail: { id: this.id },
      }),
    );
  }
}
globalThis.customElements.define(MapMenuItem.tag, MapMenuItem);
export { MapMenuItem };
