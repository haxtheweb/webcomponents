/**
 * Copyright 2018 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { LitElement, html, css } from "lit";
import "@haxtheweb/simple-icon/lib/simple-icon-lite.js";
import "@haxtheweb/simple-icon/lib/simple-icons.js";
import { I18NMixin } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";
import "@haxtheweb/simple-tooltip/simple-tooltip.js";
class MapMenuHeader extends I18NMixin(LitElement) {
  /**
   * LitElement constructable styles enhancement
   */
  static get styles() {
    return [
      css`
        :host {
          display: block;
          position: relative;
          transition: var(--ddd-duration-normal, 0.3s) ease-in;
          transition-property: opacity, color;
          /* optional rule above each row (USWDS side navigation); off unless
             a theme sets --map-menu-item-divider, e.g. 1px solid <color> */
          border-top: var(--map-menu-item-divider, none);
        }

        :host([hovered]) {
          opacity: var(--ddd-opacity-80, 0.8);
        }
        :host(:hover),
        :host(:focus) {
          opacity: 1;
        }

        a,
        a:visited {
          display: block;
          color: var(--map-menu-item-a-color, inherit);
          text-decoration: var(--map-menu-header-a-text-decoration, none);
          transition: background-color var(--ddd-duration-normal, 0.3s) ease;
          background-color: transparent;
        }

        :host(:dir(rtl)) {
          --map-menu-item-active-accent-direction: -1;
        }
        :host([active]) .control {
          color: var(
            --map-menu-item-a-active-color,
            var(--map-menu-item-a-color, inherit)
          );
          font-weight: var(--map-menu-item-button-active-font-weight, bold);
          text-decoration: var(
            --map-menu-active-item-text-decoration,
            var(--map-menu-header-a-text-decoration-hover, none)
          );
          background-color: var(--map-menu-item-a-active-background-color);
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
        /* hover / focus (and the path to it) look like the open page unless
           a theme gives them their own pair (--map-menu-item-a-hover-*) */
        :host([hovered]) .control,
        a:hover .control,
        a:focus-within .control,
        a:focus .control {
          color: var(
            --map-menu-item-a-hover-color,
            var(
              --map-menu-item-a-active-color,
              var(--map-menu-item-a-color, inherit)
            )
          );
          text-decoration: var(--map-menu-header-a-text-decoration-hover, none);
          background-color: var(
            --map-menu-item-a-hover-background-color,
            var(--map-menu-item-a-active-background-color)
          );
          border-radius: var(--map-menu-item-border-radius, 0px);
        }

        #link {
          display: flex;
          justify-content: flex-start;
          align-items: flex-start;
          flex-direction: column;
        }

        :host([hovered]) simple-icon-lite,
        :host(:hover) simple-icon-lite,
        :host(:focus-within) simple-icon-lite,
        :host(:focus) simple-icon-lite {
          visibility: none;
          opacity: 0;
          pointer-events: none;
        }

        simple-icon-lite {
          color: inherit;
          margin-left: 4px;
          display: inline-flex;
          --simple-icon-height: var(--map-menu-item-icon-height);
          --simple-icon-width: var(--map-menu-item-icon-height);
        }

        a:focus-visible {
          outline-offset: -2px;
        }
        .title {
          text-transform: var(--map-menu-text-transform, none);
          font-size: var(--map-menu-font-size);
          font-weight: var(--map-menu-font-weight);
          vertical-align: middle;
          max-width: 240px;
          margin-left: var(--map-menu-header-title-margin, 8px);
          /* long titles wrap rather than end in an ellipsis, so the whole
             title stays readable with larger text spacing (WCAG 1.4.12) */
          white-space: normal;
          overflow-wrap: anywhere;
        }

        /* the row is drawn by this span, not by a button: a button in a link
           is invalid, and was read out as "button link". The size is the one
           a button's text has, which rows without a menu font size kept */
        .control {
          box-sizing: border-box;
          font-size: 13.3333px;
          font-weight: normal;
          letter-spacing: normal;
          /* colors only, as in map-menu-item */
          transition: var(--ddd-duration-normal, 0.3s) ease-in;
          transition-property: color, background-color, box-shadow;
          cursor: pointer;
          font-family: inherit;
          color: inherit;
          display: flex;
          background-color: transparent;
          text-transform: none;
          width: 100%;
          justify-content: left;
          margin: 0;
          border: 0px;
          padding: var(--map-menu-header-button-padding, 10px 20px);
          text-align: left;
          border-radius: 0px;
          vertical-align: middle;
          line-height: var(
            --map-menu-item-button-height,
            var(--map-menu-item-height)
          );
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
          color: var(--simple-colors-default-theme-red-10, red);
        }
        :host([hide-in-menu]) {
          display: none !important;
        }
        :host(:not([icon=""])) .control {
          padding-left: 0;
        }
        :host(:not([icon=""])[is-flex]) .control {
          padding: var(--map-menu-header-button-padding);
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
          color: var(
            --map-menu-item-a-active-color,
            var(--ddd-theme-default-black, black)
          );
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
                    part="icon"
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
              : ``
          }
          <div class="title">${this.itemtitle}</div>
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
    return "map-menu-header";
  }
  /**
   * HTMLElement
   */
  constructor() {
    super();
    this.editControls = false;
    this.isFlex = false;
    this.iconLabel = null;
    this.icon = null;
    this.url = "";
    this.status = "";
    this.opened = false;
    this.active = false;
    this.published = true;
    this.hideInMenu = false;
    this.hovered = false;
    this.locked = false;
    this.itemtitle = "";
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
      this.addEventListener("click", this.__tap.bind(this));
      this.addEventListener("keydown", this.__keydown.bind(this));
    }, 0);
  }

  /**
   * LitElement life cycle - willUpdate: derive reactive state before render
   * so it batches into the current update cycle. Setting __collapseIcon /
   * __collapseAria in updated() scheduled a redundant second update
   * (Lit change-in-update warning).
   */
  willUpdate(changedProperties) {
    if (super.willUpdate) {
      super.willUpdate(changedProperties);
    }
    if (
      changedProperties.has("opened") &&
      changedProperties.get("opened") !== undefined
    ) {
      if (this.opened) {
        this.__collapseIcon = "icons:expand-more";
        this.__collapseAria = "collapse menu";
      } else {
        this.__collapseIcon = "icons:chevron-right";
        this.__collapseAria = "expand menu";
      }
    }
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
  /**
   * LitElement life cycle - properties definition
   */
  static get properties() {
    let props = {};
    if (super.properties) {
      props = super.properties;
    }
    return {
      ...props,
      opened: {
        type: Boolean,
        reflect: true,
      },
      itemtitle: {
        type: String,
      },
      iconLabel: {
        type: String,
        attribute: "icon-label",
      },
      editControls: {
        type: Boolean,
        attribute: "edit-controls",
      },
      isFlex: {
        type: Boolean,
        attribute: "is-flex",
      },
      url: {
        type: String,
      },
      hideInMenu: {
        type: Boolean,
        reflect: true,
        attribute: "hide-in-menu",
      },
      id: {
        type: String,
        reflect: true,
      },
      icon: {
        type: String,
        reflect: true,
      },
      active: {
        type: Boolean,
        reflect: true,
      },
      hovered: {
        type: Boolean,
        reflect: true,
      },
      published: {
        type: Boolean,
        reflect: true,
      },
      locked: {
        type: Boolean,
      },
      status: {
        type: String,
        reflect: true,
      },
      selected: {
        type: String,
        reflect: true,
      },
      __collapseIcon: {
        type: String,
      },
      __collapseAria: {
        type: String,
      },
    };
  }
  _openedChanged(newValue, _oldValue) {
    if (newValue) {
      this.__collapseIcon = "icons:expand-more";
      this.__collapseAria = "collapse menu";
    } else {
      this.__collapseIcon = "icons:chevron-right";
      this.__collapseAria = "expand menu";
    }
  }
  __selectedChanged(selected, id) {
    // guard empties: an unset id and an unset selected are both empty
    // strings on first paint and must not count as a match (they used to,
    // which auto-opened the submenu via toggle-header)
    if (selected && id && selected === id) {
      if (!this.parentNode.expanded) {
        this.dispatchEvent(
          new CustomEvent("toggle-header", {
            bubbles: true,
            cancelable: true,
            composed: true,
            detail: true,
          }),
        );
      }
      this.dispatchEvent(
        new CustomEvent("active-item", {
          bubbles: true,
          cancelable: true,
          composed: true,
          detail: this,
        }),
      );
    }
  }

  __tap(e) {
    // send to toggle event
    this.__toggleEventHandler(e);
  }

  __keydown(e) {
    // send to toggle event
    if (e.key === "Enter") {
      this.__toggleEventHandler(e);
    }
  }

  __toggleEventHandler(_e) {
    if (!this.parentNode.expanded) {
      this.dispatchEvent(
        new CustomEvent("toggle-header", {
          bubbles: true,
          cancelable: true,
          composed: true,
          detail: true,
        }),
      );
    }
  }
}
globalThis.customElements.define(MapMenuHeader.tag, MapMenuHeader);
export { MapMenuHeader };
