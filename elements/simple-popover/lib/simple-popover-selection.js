/**
 * Copyright 2020 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { html, LitElement, render } from "lit";
import "./simple-popover-manager.js";

class SimplePopoverSelection extends LitElement {
  constructor() {
    super();
    this.opened = false;
    this.disabled = false;
    this.event = "click";
    this.__boundOpenedToggle = this.openedToggle.bind(this);
    this.__boundOpenPopover = this.openPopover.bind(this);
    this.__boundClosePopover = this.closePopover.bind(this);
    this.__boundItemSelect = this.itemSelect.bind(this);
    this.__popoverItemListeners = [];
  }

  _addActivationListeners(eventType = this.event) {
    if (eventType === "click") {
      this.addEventListener("click", this.__boundOpenedToggle);
    } else if (eventType === "hover") {
      this.addEventListener("mouseenter", this.__boundOpenPopover);
      this.addEventListener("focusin", this.__boundOpenPopover);
      this.addEventListener("focusout", this.__boundClosePopover);
      this.addEventListener("mouseleave", this.__boundClosePopover);
      this.addEventListener("mouseout", this.__boundClosePopover);
    }
  }

  _removeActivationListeners(eventType = this.event) {
    if (eventType === "click") {
      this.removeEventListener("click", this.__boundOpenedToggle);
    } else if (eventType === "hover") {
      this.removeEventListener("mouseenter", this.__boundOpenPopover);
      this.removeEventListener("focusin", this.__boundOpenPopover);
      this.removeEventListener("focusout", this.__boundClosePopover);
      this.removeEventListener("mouseleave", this.__boundClosePopover);
      this.removeEventListener("mouseout", this.__boundClosePopover);
    }
  }

  _removePopoverItemListeners() {
    this.__popoverItemListeners.forEach((item) => {
      item.removeEventListener("click", this.__boundItemSelect);
    });
    this.__popoverItemListeners = [];
  }

  _addPopoverItemListeners() {
    this._removePopoverItemListeners();
    let children =
      globalThis.SimplePopoverManager.requestAvailability().querySelectorAll(
        "*",
      );
    for (let i in children) {
      if (children[i].addEventListener) {
        children[i].addEventListener("click", this.__boundItemSelect);
        this.__popoverItemListeners.push(children[i]);
      }
    }
  }

  openedToggle(_e) {
    if (!this.disabled) {
      this.opened = !this.opened;
    }
  }

  openedChanged(state) {
    if (!state) {
      this._removePopoverItemListeners();
    }
    if (state) {
      let popover = globalThis.SimplePopoverManager.requestAvailability();
      render(globalThis.document.createElement("div"), popover);
      let div = globalThis.document.createElement("div");
      let slot = this.querySelectorAll('[slot="options"]');
      // account for nesting in a single option area
      if (
        slot.length === 1 &&
        slot[0].children &&
        slot[0].children.length === 1 &&
        slot[0].children[0].tagName === "SLOT"
      ) {
        slot = slot[0].children[0].assignedNodes({ flatten: true });
      }
      for (let i in slot) {
        if (slot[i].cloneNode && slot[i].tagName) {
          let clone = slot[i].cloneNode(true);
          clone.removeAttribute("slot");
          div.appendChild(clone);
        }
      }
      let content;
      // security (JS-XSS): render the cloned nodes directly instead of
      // serializing to a string and re-parsing it, which could activate
      // previously inert markup inside the popover singleton.
      const options = Array.from(div.childNodes);
      // support for slot injected styles
      // this allows you to inject a style local to the manager's pop up
      // which means you can style things that otherwise would be impossible
      // due to how shadowDOM + things at the app level / singleton would allow
      if (this.querySelector('[slot="style"]')) {
        let styleData = this.querySelector('[slot="style"]');
        let style = globalThis.document.createElement("style");
        style.textContent = styleData.textContent;
        content = html`${options}${style}`;
      } else {
        content = html`${options}`;
      }
      let wrap = globalThis.document.createElement("div");
      wrap.setAttribute("slot", "body");
      popover.appendChild(wrap);
      render(content, wrap);
      // delay for render
      setTimeout(() => {
        // walk kids in the element and apply event listeners back to here
        this._addPopoverItemListeners();
        // select the item we were told to activate OR just the 1st element
        if (
          globalThis.SimplePopoverManager.requestAvailability().querySelector(
            "[data-simple-popover-selection-active]",
          )
        ) {
          globalThis.SimplePopoverManager.requestAvailability()
            .querySelector("[data-simple-popover-selection-active]")
            .focus();
        } else if (
          globalThis.SimplePopoverManager.requestAvailability() &&
          globalThis.SimplePopoverManager.requestAvailability().querySelector(
            ":first-child",
          )
        ) {
          globalThis.SimplePopoverManager.requestAvailability()
            .querySelector(":first-child")
            .focus();
        }
      }, 0);
    }
    // Use left-right orientation so popover appears on opposite side of menu
    // If tray is on left, popover appears on right, and vice versa
    globalThis.SimplePopoverManager.requestAvailability().setPopover(
      this,
      this.querySelector('[slot="button"]'),
      state,
      "lr",
    );
  }
  /**
   * The manager called and its time to pack it up. We got a better offer from someone else
   * to maintain the state of the singleton and thus, you no longer matter. Please pack up
   * your bags and don't let the door hit ya.
   */
  managerReset() {
    this.opened = false;
  }
  willUpdate(changedProperties) {
    if (super.willUpdate) super.willUpdate(changedProperties);
    // Handle opened change in willUpdate so the setPopover call (which sets
    // reactive props on the manager singleton) doesn't trigger a cross-element
    // change-in-update warning from within updated(). The openedChanged DOM
    // work (rendering content into the manager popover) is safe pre-render
    // since it operates on the manager's light DOM, not this element's
    // shadow DOM.
    if (
      changedProperties.has("opened") &&
      this.shadowRoot &&
      changedProperties.get("opened") !== undefined
    ) {
      this.openedChanged(this.opened);
    }
  }
  updated(changedProperties) {
    changedProperties.forEach((oldValue, propName) => {
      if (propName == "opened" && this.shadowRoot) {
        if (oldValue !== undefined) {
          this.dispatchEvent(
            new CustomEvent(`${propName}-changed`, {
              detail: this,
            }),
          );
        }
      }
      if (
        propName == "event" &&
        oldValue !== undefined &&
        oldValue !== this[propName]
      ) {
        this._removeActivationListeners(oldValue);
        this._addActivationListeners(this[propName]);
      }
    });
  }
  itemSelect(e) {
    // allow someone else deal with the item changing
    this.dispatchEvent(
      new CustomEvent("simple-popover-selection-changed", {
        bubbles: true,
        detail: e.target,
      }),
    );
    // close after an item is selected
    this.opened = false;
    setTimeout(() => {
      globalThis.SimplePopoverManager.requestAvailability().setPopover(
        this,
        this.querySelector('[slot="button"]'),
        false,
      );
      this.querySelector('[slot="button"]').focus();
    }, 0);
  }
  static get properties() {
    return {
      opened: {
        type: Boolean,
        reflect: true,
      },
      /**
       * disabled state
       */
      disabled: {
        type: Boolean,
        reflect: true,
      },
      /**
       * event activation type
       */
      event: {
        type: String,
      },
    };
  }
  firstUpdated(changedProperties) {
    if (super.firstUpdated) {
      super.firstUpdated(changedProperties);
    }
    this._addActivationListeners();
  }
  disconnectedCallback() {
    this._removeActivationListeners();
    this._removePopoverItemListeners();
    // nothing left to point at: the shared popover closes with it
    if (this.opened) {
      this.opened = false;
      globalThis.SimplePopoverManager.requestAvailability().opened = false;
    }
    super.disconnectedCallback();
  }
  openPopover() {
    if (!this.disabled) {
      setTimeout(() => {
        this.opened = true;
      }, 0);
    }
  }
  closePopover() {
    setTimeout(() => {
      this.opened = false;
    }, 0);
  }
  render() {
    return html`<slot name="button"></slot>`;
  }
}

globalThis.customElements.define(
  "simple-popover-selection",
  SimplePopoverSelection,
);
export { SimplePopoverSelection };
