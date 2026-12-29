/**
 * Copyright 2018 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { LitElement, html, css, isServer } from "lit";
import {
  registerResponsiveElement,
  unregisterResponsiveElement,
  reregisterResponsiveElement,
} from "@haxtheweb/responsive-utility/responsive-utility.js";

// need to make this an object so that HAX can listen for it correctly
class GridPlateLayoutOptions {
  constructor() {
    this.resizeTimer = null;
    this.layouts = {
      1: {
        columnLayout: "1: full width",
        xs: ["100%"],
        sm: ["100%"],
        md: ["100%"],
        lg: ["100%"],
        xl: ["100%"],
      },
      "1-1": {
        columnLayout: "2: equal width",
        xs: ["100%", "100%"],
        sm: ["50%", "50%"],
        md: ["50%", "50%"],
        lg: ["50%", "50%"],
        xl: ["50%", "50%"],
      },
      "2-1": {
        columnLayout: "2: wide & narrow",
        xs: ["100%", "100%"],
        sm: ["50%", "50%"],
        md: ["66.6666667%", "33.3333337%"],
        lg: ["66.6666667%", "33.3333337%"],
        xl: ["66.6666667%", "33.3333337%"],
      },
      "1-2": {
        columnLayout: "2: narrow & wide",
        xs: ["100%", "100%"],
        sm: ["50%", "50%"],
        md: ["33.3333333%", "66.6666667%"],
        lg: ["33.3333333%", "66.6666667%"],
        xl: ["33.3333333%", "66.6666667%"],
      },
      "3-1": {
        columnLayout: "2: wider & narrower",
        xs: ["100%", "100%"],
        sm: ["50%", "50%"],
        md: ["75%", "25%"],
        lg: ["75%", "25%"],
        xl: ["75%", "25%"],
      },
      "1-3": {
        columnLayout: "2: narrower & wider",
        xs: ["100%", "100%"],
        sm: ["50%", "50%"],
        md: ["25%", "75%"],
        lg: ["25%", "75%"],
        xl: ["25%", "75%"],
      },
      "1-1-1": {
        columnLayout: "3: equal width",
        xs: ["100%", "100%", "100%"],
        sm: ["100%", "100%", "100%"],
        md: ["33.3333333%", "33.3333333%", "33.3333333%"],
        lg: ["33.3333333%", "33.3333333%", "33.3333333%"],
        xl: ["33.3333333%", "33.3333333%", "33.3333333%"],
      },
      "2-1-1": {
        columnLayout: "3: wide, narrow, and narrow",
        xs: ["100%", "100%", "100%"],
        sm: ["100%", "50%", "50%"],
        md: ["50%", "25%", "25%"],
        lg: ["50%", "25%", "25%"],
        xl: ["50%", "25%", "25%"],
      },
      "1-2-1": {
        columnLayout: "3: narrow, wide, and narrow",
        xs: ["100%", "100%", "100%"],
        sm: ["100%", "100%", "100%"],
        md: ["25%", "50%", "25%"],
        lg: ["25%", "50%", "25%"],
        xl: ["25%", "50%", "25%"],
      },
      "1-1-2": {
        columnLayout: "3: narrow, narrow, and wide",
        xs: ["100%", "100%", "100%"],
        sm: ["50%", "50%", "100%"],
        md: ["25%", "25%", "50%"],
        lg: ["25%", "25%", "50%"],
        xl: ["25%", "25%", "50%"],
      },
      "2-1-2": {
        columnLayout: "3: wide, narrow, and wide",
        xs: ["100%", "100%", "100%"],
        sm: ["100%", "100%", "100%"],
        md: ["40%", "20%", "40%"],
        lg: ["40%", "20%", "40%"],
        xl: ["40%", "20%", "40%"],
      },
      "1-1-1-1": {
        columnLayout: "4: equal width",
        xs: ["100%", "100%", "100%", "100%"],
        sm: ["50%", "50%", "50%", "50%"],
        md: ["25%", "25%", "25%", "25%"],
        lg: ["25%", "25%", "25%", "25%"],
        xl: ["25%", "25%", "25%", "25%"],
      },
    };
    this.options = {};
    let layoutFlip = Object.keys(this.layouts);
    // loop through all the supplied layouts to get the HAX layout options & descriptions
    for (let i = 0; i < layoutFlip.length; i++) {
      this.options[layoutFlip[i]] = this.layouts[layoutFlip[i]].columnLayout;
    }
  }
}
/**
 * `grid-plate`
 * `A grid plate based on a layout that manipulates it.`
 * @demo demo/index.html
 * @element grid-plate
 * @fires responsive-element - asks responsive-utility to track this element's size (sent on globalThis by registerResponsiveElement)
 */
class GridPlate extends LitElement {
  /**
   * LitElement render styles
   */
  static get styles() {
    return [
      css`
        :host {
          display: block;
          --hax-layout-container-outline-width: 1px;
          --hax-layout-container-hover-outline-width: 1px;
        }
        /* the Accent setting tints the area behind the columns. An accent is
           a light surface in light and dark mode alike, so what sits on it
           takes its light mode colours */
        :host([data-accent]:not([data-accent=""])) {
          color-scheme: light;
          background-color: var(--ddd-theme-accent);
          color: var(--ddd-theme-default-coalyGray, #262626);
        }
        :host .row {
          width: 100%;
          overflow-wrap: break-word;
          display: flex;
          flex-wrap: wrap;
          justify-content: space-between;
          align-items: stretch;
          margin: var(--grid-plate-row-margin, 0px);
          padding: var(--grid-plate-row-padding, 0px);
        }
        :host([disable-responsive]) .column {
          overflow: hidden;
        }
        :host .column {
          width: 100%;
          flex: 0 0 auto;
          min-height: 50px;
        }
        /* make sure that animation for nothing to 2 col doesn't jar layout */
        :host([layout="1-1"]) #col1 {
          width: 50%;
        }
        :host([layout="1-1-1"]) #col1 {
          width: 33.33%;
        }
        :host([layout="1-1-1-1"]) #col1 {
          width: 25%;
        }
        :host([layout="1-1-1-1-1"]) #col1 {
          width: 20%;
        }
        :host([layout="1-1-1-1-1-1"]) #col1 {
          width: 16.66%;
        }
        .column.not-shown {
          min-height: unset;
        }
        /* drawn by a server: the column widths for the grid's own width
           (the sizes ResponsiveUtility measures; the default breakpoints) */
        .row.ssr {
          container-type: inline-size;
        }
        .row.ssr > .column {
          width: var(--grid-plate-ssr-xs, 100%);
        }
        @container (min-width: 480px) {
          .row.ssr > .column {
            width: var(--grid-plate-ssr-sm, var(--grid-plate-ssr-xs, 100%));
          }
        }
        @container (min-width: 640px) {
          .row.ssr > .column {
            width: var(--grid-plate-ssr-md, var(--grid-plate-ssr-sm, 100%));
          }
        }
        @container (min-width: 1200px) {
          .row.ssr > .column {
            width: var(--grid-plate-ssr-lg, var(--grid-plate-ssr-md, 100%));
          }
        }
        @container (min-width: 1440px) {
          .row.ssr > .column {
            width: var(--grid-plate-ssr-xl, var(--grid-plate-ssr-lg, 100%));
          }
        }
        :host([data-hax-ray])
          .column
          ::slotted([contenteditable][data-hax-ray]:empty)::before {
          content: attr(data-hax-ray);
          opacity: var(--ddd-opacity-20, 0.2);
          transition: opacity var(--ddd-duration-normal, 0.3s) ease-in-out;
          margin: 0;
        }
        :host .column ::slotted(*) {
          margin: var(
            --grid-plate-item-margin,
            var(--ddd-grid-item-spacing, 16px)
          );
          padding: var(
            --grid-plate-item-padding,
            var(--ddd-grid-item-spacing, 16px)
          );
          max-width: calc(100% - 60px);
          max-width: -webkit-fill-available;
        }
        :host([data-hax-ray]) .column ::slotted(*) {
          /* if we have no values for these, but are in hax edit mode, at least have some
          so that selection boxes are apparent */
          margin: var(
            --grid-plate-item-margin,
            var(--ddd-grid-item-spacing, 16px)
          );
          padding: var(
            --grid-plate-item-padding,
            var(--ddd-grid-item-spacing, 16px)
          );
        }
        :host([ready][data-hax-ray]) [data-layout-slotname] {
          transition: var(
            --hax-layout-container-transition,
            width var(--ddd-duration-slow, 0.6s) ease-in-out,
            padding var(--ddd-duration-slow, 0.6s) ease-in-out,
            margin var(--ddd-duration-slow, 0.6s) ease-in-out
          );
        }
        /** this implies hax editing state is available **/
        :host([data-hax-ray]) div ::slotted(*) {
          border: var(
            ---hax-body-editable-outline,
            1px solid var(--hax-ui-disabled-color, #ddd)
          );
        }
        :host([data-hax-ray]) div ::slotted(*:hover) {
          border: var(
            --hax-body-active-outline-hover,
            1px solid var(--hax-ui-color-faded, #444)
          );
        }
        :host([data-hax-ray]) div ::slotted([data-hax-active]) {
          border: var(
            --hax-body-active-outline,
            1px solid var(--hax-ui-color-focus, #000)
          );
        }
        :host([data-hax-ray]) div ::slotted([data-hax-active]:hover) {
          border: var(
            --hax-body-active-drag-outline,
            1px solid
              var(
                --hax-ui-color-accent,
                var(--ddd-drop-zone-outline-color, #009dc7)
              )
          );
        }
        :host([data-hax-ray]) [data-layout-slotname] {
          outline: var(
            ---hax-body-editable-outline,
            1px solid var(--hax-ui-disabled-color, #ddd)
          );
          outline-style: dotted;
          outline-offset: var(--hax-layout-container-outline-offset, 0px);
        }
        :host([data-hax-ray]) [data-layout-slotname]:hover {
          outline-style: solid;
        }
        :host([data-hax-ray].hax-hovered) [data-layout-slotname].active {
          outline: var(
            --hax-body-active-drag-outline,
            1px solid
              var(
                --hax-ui-color-accent,
                var(--ddd-drop-zone-outline-color, #009dc7)
              )
          );
          outline-width: 2px;
        }
        :host([data-hax-ray]) div ::slotted(img.active),
        :host([data-hax-ray]) div ::slotted(*.active):before {
          background-color: var(
            --hax-layout-slotted-active-outline-color,
            var(
              --hax-layout-accent-color,
              var(--ddd-drop-zone-outline-color, #009dc7)
            )
          ) !important;
          outline: var(
            --hax-body-active-outline,
            1px solid var(--hax-ui-color-focus, #000)
          );
          outline-style: dotted;
        }
        /* drag and drop */
        :host([data-hax-ray]) .column ::slotted(*.hax-hovered)::before {
          content: " ";
          width: calc(100% + 32px);
          display: block;
          position: relative;
          margin: -28px -16px 12px;
          z-index: 2;
          height: 12px;
          border: none !important;
          transition: all var(--ddd-duration-normal, 0.3s) ease-in-out;
          background-color: var(--hax-body-target-background-color) !important;
        }
        :host([data-hax-ray]) .column ::slotted(img.hax-hovered) {
          outline: var(
            ---hax-body-editable-outline,
            1px solid var(--hax-ui-disabled-color, #ddd)
          );
          border-top: 8px
            var(--hax-contextual-action-hover-color, var(--hax-ui-color-accent));
          margin-top: -8px;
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
  constructor() {
    super();
    this.itemMargin = null;
    this.itemPadding = null;
    this.ready = false;
    // These are widths of the grid itself (it measures its own box), not of
    // the viewport. Content now sits in a readable column (about 65
    // characters, roughly 640-760px), so the chosen layout shows from 640px
    // of grid width (md); two columns hold down to 480px (sm) and everything
    // stacks below that (xs, phones). lg / xl mirror DDDBreakpoints. Kept as
    // literals on purpose: grid-plate ships inside authored content and must
    // not require the DDD stack. Overridable per instance via the
    // breakpoint-sm / -md / -lg / -xl attributes.
    this.breakpointSm = 480;
    this.breakpointMd = 640;
    this.breakpointLg = 1200;
    this.breakpointXl = 1440;
    this.columns = 4;
    this.disableResponsive = false;
    this.layout = "1-1";
    this.layouts = new GridPlateLayoutOptions().layouts;
    this.responsiveSize = "xs";
    globalThis.ResponsiveUtility.requestAvailability();
  }
  /**
   * LitElement render
   */
  render() {
    // drawn by a server (a static page's first paint), nothing has measured
    // the grid yet: each column carries its width at every size and the
    // grid picks one with a container query (see styles), so the drawn page
    // has the layout the browser computes once the grid's code runs
    if (isServer) {
      return html`
        <div class="row ssr">
          ${[1, 2, 3, 4, 5, 6].map(
            (num) => html`
              <div
                class="column ${
                  this.columns < num ? "not-shown" : "drag-enabled"
                }"
                id="col${num}"
                data-label="column ${num}"
                data-layout-slotname="col-${num}"
                part="layout-container"
                style="${this._ssrColumnWidths(num - 1)}"
              >
                <slot name="col-${num}"></slot>
              </div>
            `,
          )}
        </div>
      `;
    }
    return html`
      <div class="row">
        ${[1, 2, 3, 4, 5, 6].map(
          (num) => html`
            <div
              class="column ${
                this.columns < num ? "not-shown" : "drag-enabled"
              }"
              id="col${num}"
              data-label="column ${num}"
              data-layout-slotname="col-${num}"
              part="layout-container"
              .style="${this._getColumnWidth(num - 1, this.__columnWidths)}"
              @drop="${this._drop}"
              @dragenter="${this._dragEnter}"
              @dragleave="${this._dragleave}"
            >
              <slot name="col-${num}"></slot>
            </div>
          `,
        )}
      </div>
    `;
  }
  _drop(_e) {
    if (!this.dataHaxRay) return;
    this.querySelectorAll(".active").forEach((el) => {
      el.classList.remove("active");
    });
    this.shadowRoot.querySelectorAll(".active").forEach((el) => {
      el.classList.remove("active");
    });
  }
  _dragEnter(e) {
    if (!this.dataHaxRay) return;
    e.target.classList.add("active");
  }
  _dragleave(e) {
    if (!this.dataHaxRay) return;
    e.target.classList.remove("active");
  }
  static get tag() {
    return "grid-plate";
  }
  /**
   * Sends no xAPI statements on purpose (see
   * scripts/generate-xapi-vocabulary.mjs). Page reading notes when it was on screen, as evidence for the page's one reading record.
   */
  static get xapiVocabulary() {
    return {
      tag: "grid-plate",
      tracks: false,
      readingCheckpoint: true,
      reason: "a layout wrapper; what is inside it reports for itself",
    };
  }
  willUpdate(changedProperties) {
    if (super.willUpdate) super.willUpdate(changedProperties);
    // Derive __columnWidths from layout/responsiveSize/layouts/disableResponsive
    // in willUpdate so the reactive set batches into the current update cycle.
    // Setting it in firstUpdated scheduled a redundant second update (Lit
    // change-in-update warning). The updated() setTimeout re-derive stays
    // there because it debounces rapid layout/responsive changes.
    if (
      !this.hasUpdated ||
      changedProperties.has("responsiveSize") ||
      changedProperties.has("layout") ||
      changedProperties.has("layouts") ||
      changedProperties.has("disableResponsive")
    ) {
      this.__columnWidths = this._getColumnWidths(
        this.responsiveSize,
        this.layout,
        this.layouts,
        this.disableResponsive,
      );
    }
  }
  /**
   * life cycle
   */
  connectedCallback() {
    super.connectedCallback();
    // moved, or removed and added again: observe it again
    reregisterResponsiveElement(this);
  }
  disconnectedCallback() {
    // the utility's ResizeObserver keeps a registered element alive
    unregisterResponsiveElement(this);
    super.disconnectedCallback();
  }
  firstUpdated(changedProperties) {
    if (super.firstUpdated) super.firstUpdated(changedProperties);
    setTimeout(() => {
      this.ready = true;
    }, 100);
    this.resize();
    // defer registration a microtask because ResponsiveUtility synchronously
    // sets the responsive-size attribute (mapped to the reactive
    // responsiveSize property) when an element registers, which would
    // schedule a second update from inside firstUpdated (Lit
    // change-in-update warning); the microtask still runs before paint
    queueMicrotask(() => {
      registerResponsiveElement({
        element: this,
        attribute: "responsive-size",
        relativeToParent: false,
        sm: this.breakpointSm,
        md: this.breakpointMd,
        lg: this.breakpointLg,
        xl: this.breakpointXl,
      });
    });
  }
  /**
   * Wire to HAX
   */
  static get haxProperties() {
    return {
      type: "grid",
      canScale: true,
      designSystem: {
        card: true,
        accent: true,
        primary: true,
      },
      canEditSource: true,
      contentEditable: false,
      gizmo: {
        title: "Column layout",
        description: "Layout material in simple columns",
        icon: "hax:3-3-3-3",
        color: "grey",
        tags: ["Layout", "content", "grid"],
        handles: [],
        meta: {
          author: "HAXTheWeb core team",
          owner: "The Pennsylvania State University",
        },
      },
      settings: {
        configure: [
          {
            property: "layout",
            title: "Column Layout",
            description:
              "Style to present these items (may change for small screens)",
            inputMethod: "select",
            options: new GridPlateLayoutOptions().options,
          },
          {
            property: "disableResponsive",
            title: "Disable responsive",
            description:
              "Check box to keep columns on larger screens while still stacking on smallest screens",
            inputMethod: "boolean",
          },
          {
            property: "itemPadding",
            title: "Item Padding",
            description: "Padding inside each item",
            step: 4,
            max: 120,
            min: 0,
            inputMethod: "slider",
            suffix: "px",
          },
          {
            property: "itemMargin",
            title: "Item margins",
            description: "Margin between items",
            step: 4,
            max: 120,
            min: 0,
            inputMethod: "slider",
            suffix: "px",
          },
        ],
        advanced: [],
        developer: [],
      },
      saveOptions: {
        unsetAttributes: [
          "ready",
          "layouts",
          "columns",
          "options",
          "responsive-width",
          "responsive-size",
          "breakpoint-sm",
          "breakpoint-md",
          "breakpoint-lg",
          "breakpoint-xl",
        ],
      },
      demoSchema: [
        {
          tag: "grid-plate",
          properties: {
            itemMargin: 16,
            itemPadding: 16,
          },
          content:
            '<p slot="col-1">Column one content to replace</p><p slot="col-2">Column two content to replace</p>',
        },
      ],
    };
  }
  static get properties() {
    return {
      itemPadding: {
        type: Number,
        reflect: true,
        attribute: "item-padding",
      },
      itemMargin: {
        type: Number,
        reflect: true,
        attribute: "item-margin",
      },
      /**
       * Custom small breakpoint for the layouts; only updated on attached
       */
      breakpointSm: {
        type: Number,
        attribute: "breakpoint-sm",
      },
      /**
       * Custom medium breakpoint for the layouts; only updated on attached
       */
      breakpointMd: {
        type: Number,
        attribute: "breakpoint-md",
      },
      /**
       * Custom large breakpoint for the layouts; only updated on attached
       */
      breakpointLg: {
        type: Number,
        attribute: "breakpoint-lg",
      },
      /**
       * Custom extra-large breakpoint for the layouts; only updated on attached
       */
      breakpointXl: {
        type: Number,
        attribute: "breakpoint-xl",
      },
      /**
       * number of columns at this layout / responsive size
       */
      columns: {
        type: Number,
        reflect: true,
      },
      dataHaxRay: {
        type: String,
        attribute: "data-hax-ray",
        reflect: true,
      },
      /**
       * disables responsive layouts
       */
      disableResponsive: {
        type: Boolean,
        reflect: true,
        attribute: "disable-responsive",
      },
      /**
       * an object with a layout's column sizes
       * at the current responsive width
       */
      layout: {
        type: String,
        reflect: true,
      },
      /**
       * Predefined layouts of column sizes and various responsive widths. 
       * For example:```
  {
    "1-1-1-1": {                         //the name of the layout
      "xs": ["100%","100%","100%","100%] //the responsive width of each column when the grid is extra small
      "sm": ["50%","50%","50%","50%"]    //the responsive width of each column when the grid is small
      "md": ["50%","50%","50%","50%"]    //the responsive width of each column when the grid is medium
      "lg": ["25%","25%","25%","25%"]    //the responsive width of each column when the grid is large
      "xl": ["25%","25%","25%","25%"]    //the responsive width of each column when the grid is extra large
    },
    {...}
  }```
      */
      layouts: {
        type: Object,
      },
      ready: {
        type: Boolean,
        reflect: true,
      },
      /**
       * Responsive size as `xs`, `sm`, `md`, `lg`, or `xl`
       */
      responsiveSize: {
        type: String,
        reflect: true,
        attribute: "responsive-size",
      },
      /**
       * name of selected layout
       */
      __columnWidths: {
        type: String,
      },
    };
  }
  updated(changedProperties) {
    if (super.updated) super.updated(changedProperties);
    changedProperties.forEach((oldValue, propName) => {
      // if any of these changed, update col widths
      if (
        [
          "responsiveSize",
          "layout",
          "layouts",
          "disableResponsive",
          "itemPadding",
          "itemMargin",
        ].includes(propName)
      ) {
        clearTimeout(this.__calcWidthLock);
        this.__calcWidthLock = setTimeout(() => {
          this.__columnWidths = this._getColumnWidths(
            this.responsiveSize,
            this.layout,
            this.layouts,
            this.disableResponsive,
          );
        }, 0);
      }
      switch (propName) {
        case "itemMargin":
          if (this[propName] && this[propName] !== 16) {
            this.style.setProperty(
              "--grid-plate-item-margin",
              this[propName] + "px",
            );
          } else {
            this.style.removeProperty("--grid-plate-item-margin");
          }
          break;
        case "itemPadding":
          if (this[propName] && this[propName] !== 16) {
            this.style.setProperty(
              "--grid-plate-item-padding",
              this[propName] + "px",
            );
          } else {
            this.style.removeProperty("--grid-plate-item-padding");
          }
          break;
        // observer, ensure we are sized correctly after widths change
        case "__columnWidths":
          // widths changed because of layout somehow, wait for the resize transition
          // to have processed, then fire a resize event which we are listening
          this.resize();
          break;
        case "disableResponsive":
          // fire an event that this is a core piece of the system
          this.dispatchEvent(
            new CustomEvent("disable-responsive-changed", {
              detail: this[propName],
            }),
          );
          break;
      }
    });
  }
  resize() {
    globalThis.dispatchEvent(new Event("resize"));
  }
  /**
   * gets the column widths based on selected layout and current responsive width
   *
   * @param {string} a string that describes the current responsive width
   * @param {string} the name of selected layout
   * @param {object} predefined layouts of column sizes and various responsive widths
   * @param {boolean} disable responsive sizing?
   * @returns {object} an object with a layout's column sizes at the current responsive width
   */
  _getColumnWidths(
    responsiveSize = "sm",
    layout = "1-1",
    layouts,
    disableResponsive,
  ) {
    if (layouts) {
      const validSizes = ["xs", "sm", "md", "lg", "xl"];
      let newl = layouts[layout],
        //how old layout names map to the new ones
        oldLayouts = {
          12: "1",
          "8/4": "2-1",
          "6/6": "1-1",
          "4/8": "1-2",
          "4/4/4": "1-1-1",
          "3/3/3/3": "1-1-1-1",
        },
        size =
          disableResponsive !== false &&
          validSizes.includes(responsiveSize) &&
          responsiveSize !== "xs"
            ? "xl"
            : responsiveSize;
      if (!validSizes.includes(size)) {
        size = "md";
      }
      let oldl = oldLayouts[layout];
      if (newl !== undefined && newl[size] !== undefined) {
        //return the layout
        return layouts[layout][size];
      } else if (
        layouts[oldl] !== undefined &&
        layouts[oldl][size] !== undefined
      ) {
        //return new layout that maps to old one
        return layouts[oldl][size];
      } else if (typeof layouts["1-1"] !== typeof undefined) {
        //return 2-column layout
        return layouts["1-1"][size];
      }
    }
  }

  /**
   * A column's width at every responsive size, as custom properties the
   * server-drawn grid's container queries read
   * (--grid-plate-ssr-xs ... --grid-plate-ssr-xl)
   *
   * @param {number} column the index of the column
   * @returns {string} style text
   */
  _ssrColumnWidths(column) {
    return ["xs", "sm", "md", "lg", "xl"]
      .map((size) => {
        const widths = this._getColumnWidths(
          size,
          this.layout,
          this.layouts,
          this.disableResponsive,
        );
        const width =
          widths !== undefined && widths[column] !== undefined
            ? String(widths[column])
            : "";
        // a width is a length or a percentage; nothing else goes in a style
        return /^[0-9.]+(%|px|rem|em)?$/.test(width)
          ? `--grid-plate-ssr-${size}:${width};`
          : "";
      })
      .join("");
  }
  /**
   * gets a given column's current width based on layout and current responsive width
   *
   * @param {number} the index of the column
   * @param {object} an object with a layout's column sizes at the current responsive width
   * @returns {string} a given column's current width based on layout and current responsive width
   */
  _getColumnWidth(column, __columnWidths) {
    return __columnWidths !== undefined && __columnWidths[column] !== undefined
      ? "width:" + __columnWidths[column]
      : "min-height: unset";
  }
  /**
   * gets a given column's current width based on layout and current responsive width
   *
   * @param {string} the name of selected layout
   * @returns {number} the number of columns in this layout
   */
  _getColumns(__columnWidths) {
    return __columnWidths.length;
  }
  haxactiveElementChanged(_el, _val) {}
}
globalThis.customElements.define(GridPlate.tag, GridPlate);
export { GridPlate };
