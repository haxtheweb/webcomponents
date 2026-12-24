/**
 * Copyright 2019 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { LitElement, html, css } from "lit";
import { ifDefined } from "lit/directives/if-defined.js";
import { sanitizeURLValue } from "@haxtheweb/utils/lib/url.js";
import { store } from "@haxtheweb/haxcms-elements/lib/core/haxcms-site-store.js";
import { autorun, toJS } from "mobx";
import { DDDPulseEffectSuper } from "@haxtheweb/d-d-d/d-d-d.js";
import { HAXCMSThemeParts } from "../../core/utils/HAXCMSThemeParts.js";
import { HAXCMSI18NMixin } from "../../core/utils/HAXCMSI18NMixin.js";
import "@haxtheweb/simple-icon/lib/simple-icon-lite.js";
import "@haxtheweb/simple-icon/lib/simple-icons.js";
import { applyFromStore } from "../../core/utils/storeApply.js";
/**
 * `site-menu-button`
 * `Menu button based on the hierarchy`
 *
 * @demo demo/index.html
 */
class SiteMenuButton extends HAXCMSI18NMixin(
  HAXCMSThemeParts(DDDPulseEffectSuper(LitElement)),
) {
  /**
   * LitElement constructable styles enhancement
   */
  static get styles() {
    return [
      super.styles,
      css`
        :host {
          display: block;
          font-size: 16px;
        }
        :host([disabled]) {
          pointer-events: none;
          opacity: 0.3;
        }
        a {
          display: block;
          height: 100%;
          width: 100%;
          color: var(--site-menu-button-link-color);
          text-decoration: var(--site-menu-button-link-decoration, underline);
        }
        a:focus {
          outline: none;
        }
        /* a span, not a button: a button in a link is invalid, and was read
           out as "button link". The font and color are the ones a button gives
           what a theme slots in here */
        .control {
          box-sizing: border-box;
          font: 400 13.3333px Arial;
          letter-spacing: normal;
          word-spacing: normal;
          text-align: center;
          text-transform: none;
          color: ButtonText;
          display: flex;
          cursor: pointer;
          transition:
            color,
            outline var(--ddd-duration-normal, 0.3s) ease-in-out;
          outline: 2px transparent;
          min-width: unset;
          background-color: var(
            --site-menu-button-button-background-color,
            transparent
          );
          border: 0;
          border-radius: var(--site-menu-button-button-border-radius, 0);
          height: var(--site-menu-button-button-height, 100%);
          width: var(--site-menu-button-button-width, 100%);
          justify-content: center;
          align-items: center;
          padding: 0;
          margin: 0;
        }
        .control:hover,
        a:focus .control,
        a:active .control {
          outline: 2px solid var(--site-menu-button-button-hover-color, inherit);
          background-color: var(
            --site-menu-button-button-hover-background-color,
            inherit
          );
        }
        .control:hover simple-icon-lite,
        a:focus .control simple-icon-lite,
        a:active .control simple-icon-lite {
          color: var(--site-menu-button-button-hover-color, inherit);
        }
        simple-icon-lite {
          display: block;
          font-size: 16px;
          transition: var(--ddd-duration-normal, 0.3s) color ease;
          --simple-icon-width: var(--site-menu-button-icon-width, 32px);
          --simple-icon-height: var(--site-menu-button-icon-height, 32px);
          color: var(
            --site-menu-button-icon-fill-color,
            light-dark(black, var(--ddd-theme-default-linkLight))
          );
        }

        /* direction-label: a small "Previous" / "Next" under the arrow, so
           the button says what it does without hovering. Hidden on small
           screens, where themes show their compact buttons */
        .control.has-direction {
          flex-direction: column;
          gap: var(--ddd-spacing-1);
        }
        .direction {
          font-family: var(--ddd-font-navigation);
          font-size: var(--ddd-font-size-4xs);
          font-weight: var(--ddd-font-weight-medium);
          line-height: var(--ddd-lh-120);
          color: var(
            --site-menu-button-direction-color,
            var(
              --site-menu-button-icon-fill-color,
              light-dark(black, var(--ddd-theme-default-linkLight))
            )
          );
        }
        .control:hover .direction,
        a:focus .control .direction,
        a:active .control .direction {
          color: var(--site-menu-button-button-hover-color, inherit);
        }
        @media (max-width: 599.98px) {
          .direction {
            display: none;
          }
          .control.has-direction {
            gap: 0;
          }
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

        /* a focus ring that reads on light and dark surfaces; outlines also
           survive forced colors, where box-shadows and backgrounds vanish */
        a:focus-visible .control {
          outline: 2px solid
            var(
              --site-menu-button-focus-color,
              light-dark(
                var(--ddd-theme-default-link, #005fa9),
                var(--ddd-theme-default-linkLight, #cce9ff)
              )
            );
          outline-offset: 2px;
        }
      `,
    ];
  }
  /**
   * Store the tag name to make it easier to obtain directly.
   */
  static get tag() {
    return "site-menu-button";
  }
  constructor() {
    super();
    this.HAXCMSI18NMixinBase = "../../../";
    this.disabled = false;
    this.icon = "";
    this.position = "right";
    this.t = {
      noPreviousPage: "No previous page",
      noNextPage: "No next page",
      previous: "Previous",
      next: "Next",
    };
    this.hideLabel = false;
    this.directionLabel = false;
    this.__slottedText = "";
    this.__letGoOfLabel = this.__letGoOfLabel.bind(this);
    this.__disposer = this.__disposer ? this.__disposer : [];
    this.__disposer.push(
      autorun((_reaction) => {
        const _mobx_val_0 = toJS(store.activeRouterManifestIndex);
        applyFromStore(_reaction, () => {
          this.activeRouterManifestIndex = _mobx_val_0;
        });
      }),
    );
    this.__disposer.push(
      autorun((_reaction) => {
        const _mobx_val_0 = toJS(store.routerManifest);
        applyFromStore(_reaction, () => {
          this.routerManifest = _mobx_val_0;
        });
      }),
    );
    this.__disposer.push(
      autorun((_reaction) => {
        const _mobx_val_0 = toJS(store.editMode);
        applyFromStore(_reaction, () => {
          this.editMode = _mobx_val_0;
        });
      }),
    );
    import("@haxtheweb/simple-tooltip/simple-tooltip.js");
  }
  // compute a label that always has an accessible name; when the store has
  // no data this.label is undefined, so fall back to a type-based string so
  // axe button-name / aria-tooltip-name rules are satisfied without changing
  // behavior in the normal case where a label IS present
  get __accessibleLabel() {
    // when the theme slots visible text into prefix/suffix, the accessible
    // name must come from that content; an explicit aria-label here would
    // have to duplicate the slotted text or risk a label-content-name-mismatch
    // (the visible text is not required to be part of the label), so omit it
    // and let the content name the element. Return undefined so ifDefined in
    // render() removes the attribute entirely (an empty aria-label would
    // wrongly override the content name).
    if (this.__slottedText) {
      return undefined;
    }
    if (this.__saidLabel) {
      // the visible "Previous" / "Next" leads the name (WCAG 2.5.3 label in
      // name): "Next: Unit 1 Assignment"
      return this.__showDirection
        ? `${this.__directionText}: ${this.__saidLabel}`
        : this.__saidLabel;
    }
    return this.type === "next" ? this.t.noNextPage : this.t.noPreviousPage;
  }
  get __directionText() {
    return this.type === "next" ? this.t.next : this.t.previous;
  }
  // the caption only shows when asked for and the theme has not slotted its
  // own text into the button
  get __showDirection() {
    return (
      this.directionLabel &&
      !this.__slottedText &&
      ["prev", "next"].includes(this.type)
    );
  }
  // recompute the text slotted into prefix/suffix; slotchange only fires when
  // the assigned node list changes, so a MutationObserver also watches for
  // text mutated in place inside already-assigned nodes (e.g. a theme updating
  // its slotted page-title binding)
  __syncSlottedText() {
    let text = "";
    if (this.renderRoot) {
      this.renderRoot.querySelectorAll("slot").forEach((slot) => {
        slot.assignedNodes({ flatten: true }).forEach((node) => {
          if (node.textContent) {
            text += " " + node.textContent;
          }
        });
      });
    }
    this.__slottedText = text.replace(/\s+/g, " ").trim();
  }
  connectedCallback() {
    super.connectedCallback();
    this.__slotObserver = new MutationObserver(
      this.__syncSlottedText.bind(this),
    );
    this.__slotObserver.observe(this, {
      childList: true,
      characterData: true,
      subtree: true,
    });
  }
  // render function
  render() {
    // with nowhere to go it is a link that is turned off, still with a name
    const href =
      this.disabled || this.link === undefined || this.link === null
        ? undefined
        : sanitizeURLValue(this.link, "");
    return html`
      <a
        id="menulink"
        href="${ifDefined(href)}"
        role="${ifDefined(href === undefined ? "link" : undefined)}"
        aria-disabled="${href === undefined ? "true" : "false"}"
        aria-label="${ifDefined(this.__accessibleLabel)}"
        .part="${this.editMode ? `edit-mode-active link` : `link`}"
        @focusout="${this.__letGoOfLabel}"
      >
        <span
          class="control ${this.__showDirection ? "has-direction" : ""}"
          .part="${this.editMode ? `edit-mode-active button` : `button`}"
        >
          <slot name="prefix" @slotchange="${this.__syncSlottedText}"></slot>
          <simple-icon-lite icon="${this.icon}"></simple-icon-lite>
          ${
            this.__showDirection
              ? html`<span class="direction" aria-hidden="true"
                  >${this.__directionText}</span
                >`
              : ``
          }
          <slot name="suffix" @slotchange="${this.__syncSlottedText}"></slot>
        </span>
      </a>
      ${
        !this.hideLabel && this.__saidLabel
          ? html`
              <simple-tooltip
                for="menulink"
                offset="8"
                .position="${this.position}"
              >
                ${this.__saidLabel}
              </simple-tooltip>
            `
          : ``
      }
    `;
  }
  /**
   * Props
   */
  static get properties() {
    return {
      ...super.properties,
      type: {
        type: String,
        reflect: true,
      },
      /**
       * acitvely selected item
       */
      activeRouterManifestIndex: {
        type: Number,
      },
      routerManifest: {
        type: Object,
      },
      link: {
        type: String,
      },
      editMode: {
        type: Boolean,
        reflect: true,
        attribute: "edit-mode",
      },
      disabled: {
        type: Boolean,
        reflect: true,
        attribute: "disabled",
      },
      label: {
        type: String,
      },
      hideLabel: {
        type: Boolean,
        attribute: "hide-label",
      },
      /**
       * show a small "Previous" / "Next" caption under the arrow (above
       * small screens); the accessible name then starts with it
       */
      directionLabel: {
        type: Boolean,
        reflect: true,
        attribute: "direction-label",
      },
      /**
       * text currently slotted into prefix/suffix, tracked so the accessible
       * name can defer to the visible content (see __accessibleLabel)
       */
      __slottedText: {
        state: true,
      },
      /**
       * the label as it is shown and read, see __holdLabel
       */
      __saidLabel: {
        state: true,
      },
      icon: {
        type: String,
      },
      position: {
        type: String,
      },
      raised: {
        type: Boolean,
      },
    };
  }
  willUpdate(changedProperties) {
    if (super.willUpdate) {
      super.willUpdate(changedProperties);
    }
    // Derive reactive state in willUpdate so it batches into the current
    // update cycle. Setting these in updated() triggered Lit's
    // change-in-update warning because it scheduled a new update after the
    // previous one completed.
    // if type or router changes and we are the next button, it means prev isn't shown
    // make us pulse
    if (
      changedProperties.has("type") ||
      changedProperties.has("activeRouterManifestIndex")
    ) {
      if (this.type === "next" && this.activeRouterManifestIndex === 0) {
        this.dataPulse = "1";
      } else {
        this.dataPulse = null;
      }
    }
    // icon/position/direction derive from type
    if (changedProperties.has("type")) {
      if (this.type === "prev") {
        if (!this.icon) {
          this.icon = "icons:chevron-left";
        }
        if (!this.position) {
          this.position = "right";
        }
      } else if (this.type === "next") {
        if (!this.icon) {
          this.icon = "icons:chevron-right";
        }
        if (!this.position) {
          this.position = "left";
        }
      } else {
        this.icon = "";
        this.direction = "";
      }
    }
    // link/label derive from type/activeRouterManifestIndex/routerManifest,
    // and the "no page" labels from the translations
    if (
      (changedProperties.has("t") ||
        changedProperties.has("type") ||
        changedProperties.has("activeRouterManifestIndex") ||
        changedProperties.has("routerManifest")) &&
      this.routerManifest
    ) {
      this.link = this.pageLink(
        this.type,
        this.activeRouterManifestIndex,
        this.routerManifest.items,
      );
      this.label = this.pageLinkLabel(
        this.type,
        this.activeRouterManifestIndex,
        this.routerManifest.items,
      );
    }
    if (changedProperties.has("label")) {
      this.__holdLabel();
    }
    // disabled derives from type/activeRouterManifestIndex/routerManifest/editMode/link
    if (
      (changedProperties.has("type") ||
        changedProperties.has("activeRouterManifestIndex") ||
        changedProperties.has("routerManifest") ||
        changedProperties.has("editMode") ||
        changedProperties.has("link")) &&
      this.routerManifest
    ) {
      this.disabled = this.pageLinkStatus(
        this.type,
        this.activeRouterManifestIndex,
        this.routerManifest.items,
        this.editMode,
        this.link,
      );
    }
  }
  updated(changedProperties) {
    if (super.updated) {
      super.updated(changedProperties);
    }
    changedProperties.forEach((oldValue, propName) => {
      // type changed -> re-broadcast the super-daemon option (icon/position
      // are derived in willUpdate above)
      if (propName == "type") {
        this._typeChanged(this[propName], oldValue);
      }
      if (propName == "label") {
        this.dispatchEvent(
          new CustomEvent(`${propName}-changed`, {
            detail: {
              value: this[propName],
            },
          }),
        );
      }
    });
  }
  // Pressing Next opens a page and points the same button at the page after
  // it. Renamed while it still has focus, a screen reader says that page's
  // name as if it had opened, so the new name waits until focus has moved on.
  // The theme moves it (PageChangeFocus); the timer is for when it doesn't.
  __holdLabel() {
    clearTimeout(this.__labelTimer);
    if (this.hasUpdated && this.shadowRoot.activeElement) {
      this.__labelTimer = setTimeout(this.__letGoOfLabel, 3000);
    } else {
      this.__saidLabel = this.label;
    }
  }
  __letGoOfLabel() {
    clearTimeout(this.__labelTimer);
    this.__saidLabel = this.label;
  }
  _typeChanged(newValue) {
    // icon/position/direction are derived in willUpdate; this only
    // re-broadcasts the super-daemon navigation option for the new type.
    this.dispatchEvent(
      new CustomEvent("super-daemon-define-option", {
        bubbles: true,
        cancelable: true,
        composed: true,
        detail: {
          title: newValue + " page",
          icon: this.icon,
          tags: ["CMS", "page", "navigation"],
          value: {
            target: this,
            method: "clickLink",
          },
          context: "CMS",
          eventName: "super-daemon-element-method",
          path: "CMS/navigation/page/next",
        },
      }),
    );
  }
  clickLink(_e) {
    this.shadowRoot.querySelector("a").click();
  }
  pageLink(type, activeRouterManifestIndex, items) {
    if (type === "prev" && items) {
      if (
        activeRouterManifestIndex > 0 &&
        items[activeRouterManifestIndex - 1]
      ) {
        return items[activeRouterManifestIndex - 1].slug;
      }
      return null;
    } else if (type === "next" && items) {
      if (
        activeRouterManifestIndex < items.length - 1 &&
        items[activeRouterManifestIndex + 1]
      ) {
        return items[activeRouterManifestIndex + 1].slug;
      }
      return null;
    }
    // @todo add support for up and down as far as children and parent relationships
    else {
      return null;
    }
  }
  /**
   * true is disabled
   */
  pageLinkStatus(type, activeRouterManifestIndex, items, editMode, link) {
    if (editMode || link == null) {
      return true;
    }
    if (type === "prev") {
      if (activeRouterManifestIndex === 0 || activeRouterManifestIndex === -1) {
        return true;
      }
    } else if (type === "next" && items) {
      if (activeRouterManifestIndex >= items.length - 1) {
        return true;
      }
    }
    return false;
  }
  pageLinkLabel(type, activeRouterManifestIndex, items) {
    if (type === "prev" && items) {
      if (
        activeRouterManifestIndex === 0 ||
        activeRouterManifestIndex === -1 ||
        !items[activeRouterManifestIndex - 1]
      ) {
        return this.t.noPreviousPage;
      } else {
        return items[activeRouterManifestIndex - 1].title;
      }
    } else if (type === "next" && items) {
      if (
        activeRouterManifestIndex >= items.length - 1 ||
        !items[activeRouterManifestIndex + 1]
      ) {
        return this.t.noNextPage;
      } else {
        return items[activeRouterManifestIndex + 1].title;
      }
    }
  }
  disconnectedCallback() {
    clearTimeout(this.__labelTimer);
    if (this.__slotObserver) {
      this.__slotObserver.disconnect();
      this.__slotObserver = null;
    }
    for (let i in this.__disposer) {
      const disposer = this.__disposer[i];
      if (typeof disposer === "function") {
        disposer();
      } else if (disposer && typeof disposer.dispose === "function") {
        disposer.dispose();
      }
    }
    this.__disposer = [];
    super.disconnectedCallback();
  }
}
globalThis.customElements.define(SiteMenuButton.tag, SiteMenuButton);
export { SiteMenuButton };
