/**
 * Copyright 2020 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { LitElement, html, css } from "lit";
import { I18NMixin } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";
/**
  * `a11y-details`
  * accessible progressive disclosure with detail and summary
 ### Styling
 #### Summary Button
 Custom property | Description | Default
 ----------------|-------------|----------
 --a11y-details-summary-fontSize | font-size | 0.8em
 --a11y-details-summary-color | text color | #000
--a11y-details-summary-backgroundColor | background-color | #fff
--a11y-details-summary-borderColor | border-color | #ddd
--a11y-details-summary-borderWidth | border-width | 1px
 --a11y-details-summary-borderStyle | border-style | solid
 --a11y-details-summary-borderRadius | border-radius | 3px
 --a11y-details-summary-padding | padding | 0.5em
 
 #### Summary Button (:focus state)
 Custom property | Description | Default
 ----------------|-------------|----------
 --a11y-details-summary-focus-color | text color | #000
 --a11y-details-summary-focus-backgroundColor | background-color | #fff
 --a11y-details-summary-focus-borderColor | border-color | #000
 --a11y-details-summary-focus-borderWidth | border-width | 1px
 --a11y-details-summary-focus-borderStyle | border-style | dotted
 --a11y-details-summary-focus-borderRadius | border-radius | 3px
 
 #### Details
 Custom property | Description | Default
 ----------------|-------------|----------
 --a11y-details-fontSize | font-size  | 0.8em
 --a11y-details-color | text color | #000
--a11y-details-backgroundColor | background-color | rgba(255,255,255,1)
--a11y-details-borderColor | border-color | #999
--a11y-details-borderWidth | border-width | 1px
 --a11y-details-borderStyle | border-style | solid
 --a11y-details-borderRadius | border-radius | 3px
 --a11y-details-padding | padding | 0.5em
 --a11y-details-left | left position | 0
 --a11y-details-right | right position | 0
 --a11y-details-maxHeight | max-height | 400px
 
  *
  * @microcopy - language worth noting:
  *  -
  *
  * @customElement
  * @lit-html
  * @lit-element
  * @demo demo/index.html
  */
class A11yDetails extends I18NMixin(LitElement) {
  //styles function
  static get styles() {
    return [
      css`
        :host,
        details {
          display: inline-flex;
          overflow: visible;
        }

        /* center it: auto margins only center a block-level box, and this one
           is inline by default */
        :host([data-margin="center"]) {
          display: flex;
          width: fit-content;
        }

        :host([hidden]) {
          display: none !important;
        }

        summary {
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: space-between;
          font-size: var(--a11y-details-summary-fontSize, 0.8em);
          color: var(
            --a11y-details-summary-color,
            var(--ddd-theme-default-black, #000000)
          );
          background-color: var(
            --a11y-details-summary-backgroundColor,
            var(--ddd-theme-default-white, #ffffff)
          );
          border-color: var(
            --a11y-details-summary-borderColor,
            var(--ddd-theme-default-limestoneLight, #ddd)
          );
          border-width: var(--a11y-details-summary-borderWidth, 1px);
          border-style: var(--a11y-details-summary-borderStyle, solid);
          border-radius: var(--a11y-details-summary-borderRadius, 3px);
          padding: var(--a11y-details-summary-padding, 0.5em);
        }

        summary:focus {
          outline: var(
            --a11y-details-summary-focus-outline,
            1px solid var(--ddd-theme-default-info, #006688)
          );
          color: var(
            --a11y-details-summary-focus-color,
            var(--a11y-details-summary-color, #000)
          );
          background-color: var(
            --a11y-details-summary-focus-backgroundColor,
            var(--a11y-details-summary-backgroundColor, #fff)
          );
          border-color: var(
            --a11y-details-summary-focus-borderColor,
            var(
              --a11y-details-borderColor,
              var(--ddd-theme-default-limestoneGray, #999999)
            )
          );
          border-width: var(
            --a11y-details-summary-focus-borderWidth,
            var(--a11y-details-summary-borderWidth, 1px)
          );
          border-style: var(
            --a11y-details-summary-focus-borderStyle,
            var(--a11y-details-summary-borderStyle, dotted)
          );
          border-radius: var(
            --a11y-details-summary-focus-borderRadius,
            var(--a11y-details-summary-borderRadius, 3px)
          );
        }

        #details-inner {
          position: absolute;
          display: none;
          max-height: 0px;
          transition: all var(--ddd-duration-slow, 0.6s) ease-in-out;
          overflow-y: auto;
          padding: 0;
          font-size: var(--a11y-details-fontSize, 0.8em);
          color: var(
            --a11y-details-color,
            var(--ddd-theme-default-black, #000000)
          );
          background-color: var(
            --a11y-details-backgroundColor,
            var(--ddd-theme-default-white, rgba(255, 255, 255, 1))
          );
          border-color: var(
            --a11y-details-borderColor,
            var(--ddd-theme-default-limestoneGray, #999999)
          );
          border-width: var(--a11y-details-borderWidth, 1px);
          border-style: var(--a11y-details-borderStyle, solid);
          border-radius: var(--a11y-details-borderRadius, 3px);
        }

        .close-text,
        details[open] .open-text,
        details:not([open]) .has-open-text,
        details[open] .has-close-text {
          display: none;
        }

        details[open] .close-text {
          display: inline;
        }

        ::slotted([slot="details"]) {
          display: block;
          height: auto;
          max-height: 0;
          overflow: hidden;
          transition: all var(--ddd-duration-slow, 0.6s) ease-in-out;
        }

        details[open] ::slotted([slot="details"]) {
          max-height: var(--a11y-details-maxHeight, 400px);
          transition: all var(--ddd-duration-slow, 0.6s) ease-in-out;
        }

        details[open] #details-inner {
          z-index: var(--ddd-z-dropdown, 100);
          display: block;
          inset-inline-start: var(--a11y-details-left, unset);
          inset-inline-end: var(--a11y-details-right, unset);
          padding: var(--a11y-details-padding, 0.5em);
          max-height: var(--a11y-details-maxHeight, 400px);
          padding: var(--a11y-details-padding, 0.5em);
          width: calc(auto - 2 * var(--a11y-details-padding, 0.5em));
          transition: all var(--ddd-duration-slow, 0.6s) ease-in-out;
        }

        /* a focus ring that reads on light and dark surfaces; outlines also
           survive forced colors, where box-shadows and backgrounds vanish */
        summary:focus-visible {
          outline: 2px solid
            light-dark(
              var(--ddd-theme-default-link, #005fa9),
              var(--ddd-theme-default-linkLight, #cce9ff)
            );
          outline-offset: 2px;
        }
        /* reduced motion: near-zero durations instead of none, so end events
           still fire. This is the DDD rule (d-d-d lib/DDDReducedMotion.js)
           written out, because this element does not extend DDD. */
        @media (prefers-reduced-motion: reduce) {
          :host,
          *,
          *::before,
          *::after {
            animation-duration: var(--ddd-duration-reduced, 0.01ms) !important;
            animation-iteration-count: 1 !important;
            transition-duration: var(--ddd-duration-reduced, 0.01ms) !important;
            transition-delay: 0ms !important;
          }
        }
      `,
    ];
  }

  // render function
  render() {
    return html` <details id="details">
        <summary
          @click="${this._handleClick}"
          @keyup="${this._handleKeyup}"
          tabindex="0"
          role="button"
        >
          <span class="open-text">${this.openText}</span>
          <span class="close-text">${this.closeText}</span>
          <slot name="summary" class="${this.summaryClasses}"
            >${this.t.details}</slot
          >
        </summary>
        <div id="details-inner"><slot name="details"></slot></div>
      </details>
      <slot hidden></slot>`;
  }

  // haxProperty definition
  static get haxProperties() {
    return new URL("./lib/a11y-details.haxProperties.json", import.meta.url)
      .href;
  }
  // properties available to the custom element for data binding
  static get properties() {
    return {
      ...super.properties,

      /**
       * optional text for when summary button is open,
       * eg. "Hide", "Less" or "Close"
       */
      closeText: {
        type: String,
        attribute: "close-text",
        reflect: true,
      },
      /**
       * optional text for when summary button is closed,
       * eg. "Show", "More" or "Open"
       */
      openText: {
        type: String,
        attribute: "open-text",
        reflect: true,
      },
    };
  }

  /**
   * Store the tag name to make it easier to obtain directly.
   * @notice function name must be here for tooling to operate correctly
   */
  static get tag() {
    return "a11y-details";
  }

  // life cycle
  constructor() {
    super();
    this.t = this.t || {};
    this.t = {
      ...this.t,
      details: "Details",
    };
    // explicit namespace so subclasses (a11y-figure) share this bucket
    this.registerLocalization({
      context: this,
      namespace: "a11y-details",
      localesPath:
        new URL("./locales/a11y-details.en.json", import.meta.url).href +
        "/../",
    });
    this.closeText = "";
    this.openText = "";
    this.tag = A11yDetails.tag;
  }
  /**
   * life cycle, element is removed from the DOM
   */
  disconnectedCallback() {
    if (this.observer && this.observer.disconnect) this.observer.disconnect();
    if (this.detailsObserver && this.detailsObserver.disconnect) {
      this.detailsObserver.disconnect();
    }
    super.disconnectedCallback();
  }
  /**
   * life cycle, element is (re)added to the DOM; the HAX editor moves
   * blocks by removing and re-adding them, so watch the children again
   */
  connectedCallback() {
    super.connectedCallback();
    if (this.hasUpdated) {
      this.observer.observe(this, { childList: true, subtree: true });
    }
  }
  firstUpdated(changedProperties) {
    if (super.firstUpdated) {
      super.firstUpdated(changedProperties);
    }
    this._updateElement();
    this.observer.observe(this, { childList: true, subtree: true });
  }
  /**
   * gets the details element in shadowRoot
   *
   * @readonly
   * @memberof A11yDetails
   */
  get details() {
    return this && this.shadowRoot && this.shadowRoot.querySelector("details")
      ? this.shadowRoot.querySelector("details")
      : undefined;
  }
  /**
   * gets classe sfor summary to hide summary slot if open/closed text is provided
   *
   * @readonly
   * @memberof A11yDetails
   */
  get summaryClasses() {
    return [
      this.openText && this.openText.trim && this.openText.trim() !== ""
        ? "has-open-text"
        : "",
      this.closeText && this.closeText.trim && this.closeText.trim() !== ""
        ? "has-close-text"
        : "",
    ].join(" ");
  }

  /**
   * mutation observer for a11y-details
   * @readonly
   * @returns {object}
   */
  get observer() {
    // one observer per instance, so disconnectedCallback stops the one that observes
    if (!this.__observer) {
      this.__observer = new MutationObserver((mutationsList) =>
        this._watchChildren(mutationsList),
      );
    }
    return this.__observer;
  }

  /**
   * mutation observer for <details/> in unnamed slot
   * @readonly
   * @returns {object}
   */
  get detailsObserver() {
    if (!this.__detailsObserver) {
      this.__detailsObserver = new MutationObserver(() =>
        this._updateElement(),
      );
    }
    return this.__detailsObserver;
  }
  /**
   * provides click for keyboard if open property is not supported by browser
   *
   * @param {event} e
   * @memberof A11yDetails
   */
  _handleClick(e) {
    if (this.details && typeof this.details.open === "undefined") {
      this.toggleOpen();
      e.preventDefault();
      e.stopPropagation();
    }
  }
  /**
   * provides support for keyboard if open property is not supported by browser
   *
   * @param {event} e
   * @memberof A11yDetails
   */
  _handleKeyup(e) {
    if (
      (this.details &&
        typeof this.details.open === "undefined" &&
        e.keyCode === 13) ||
      e.keyCode === 32
    ) {
      this.toggleOpen();
      e.preventDefault();
      e.stopPropagation();
    }
  }
  /**
   * toggles the element
   */
  toggleOpen() {
    if (this.details.hasAttribute("open")) {
      this.details.removeAttribute("open");
      if (this.details.open) this.details.open = false;
    } else {
      this.details.setAttribute("open", "");
      if (this.details.open) this.details.open = true;
    }
  }
  /**
   * updates an element based on changes in slot
   *
   * @memberof A11yDetails
   */
  _updateElement() {
    let details = this.querySelector("* > details"),
      summary = details ? details.querySelector("* > summary") : undefined;
    if (summary) this._copyToSlot("summary", summary.cloneNode(true));
    if (details) {
      let clone = details.cloneNode(true),
        filtered = clone.querySelectorAll("* > summary");
      Object.keys(filtered || {}).forEach((i) => filtered[i].remove());
      this._copyToSlot("details", clone, "div");
    }
  }
  /**
   * watches the element's slots for a <details/> element
   *
   * @param {object} mutationsList
   * @memberof A11yDetails
   */
  _watchChildren(mutationsList) {
    if (this._hasMutations(mutationsList)) {
      this._updateElement();
      this.detailsObserver.observe(this.querySelector("* > details"), {
        childList: true,
        subtree: true,
        characterData: true,
      });
    } else if (
      this._hasMutations(mutationsList, "removedNodes") &&
      !this.querySelector("* > details") &&
      this.detailsObserver.disconnect
    ) {
      this.detailsObserver.disconnect();
    }
  }
  /**
   * searches a mutations list to see if a <details/> element was added or removed
   *
   * @param {object} mutationsList
   * @param {string} [nodeListType="addedNodes"] "addedNodes" of "removedNodes"
   * @returns {boolean}
   * @memberof A11yDetails
   */
  _hasMutations(mutationsList, nodeListType = "addedNodes") {
    return (
      Object.keys(mutationsList || {}).filter((i) => {
        let nodes = mutationsList[i][nodeListType];
        return (
          Object.keys(nodes || {}).filter((j) => {
            let nodeName = nodes[j].tagName;
            return nodeName === "DETAILS";
          }).length > 0
        );
      }).length > 0
    );
  }
  /**
   * moves content cloned from unnamed slot to designated named slot
   *
   * @param {string} slotName 'details' or 'summary' slot
   * @param {string} tagName the tag that will become a slot
   * @param {object} clone content cloned from unnamed slot
   * @memberof A11yDetails
   */
  _copyToSlot(slotName, clone, tagName = "span") {
    let filteredNodes = Object.keys(clone.childNodes || {})
      .filter((i) => {
        let node = clone.childNodes[i];
        return !!node.tagName || node.textContent.trim().length > 0;
      })
      .map((i) => clone.childNodes[parseInt(i)]);
    if (filteredNodes.length === 1 && filteredNodes[0].tagName) {
      clone = filteredNodes[0];
      tagName = clone.tagName;
    }
    let slot = this._getSlot(slotName, tagName);
    // move the cloned nodes over: they are already parsed, no reparse
    slot.replaceChildren(...Array.from(clone.childNodes));
    clone.remove();
  }
  /**
   * gets an existing named slot or makes one
   *
   * @param {string} slotName
   * @returns {object}
   * @memberof A11yDetails
   */
  _getSlot(slotName, tagName = "span") {
    let slot = this.querySelector(`[slot=${slotName}]`);
    if (slot && slot.tagName !== tagName) slot.remove();
    if (!slot) {
      slot = globalThis.document.createElement(tagName);
      slot.slot = slotName;
      this.append(slot);
    }
    return slot;
  }
}
globalThis.customElements.define("a11y-details", A11yDetails);
export { A11yDetails };
