/**
 * Copyright 2019 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { LitElement, html, css } from "lit";
import { buildMenuTree } from "./lib/map-menu-tree.js";
import "@haxtheweb/map-menu/lib/map-menu-builder.js";
import "@haxtheweb/map-menu/lib/map-menu-container.js";
import { normalizeEventPath } from "@haxtheweb/utils/lib/events.js";
import { SchemaBehaviors } from "@haxtheweb/schema-behaviors/schema-behaviors.js";

/**
 * `map-menu`
 * `A series of elements that generate a hierarchical menu`
 *
 * @demo demo/index.html
 * @element map-menu
 */
class MapMenu extends SchemaBehaviors(LitElement) {
  /**
   * LitElement constructable styles enhancement
   */
  static get styles() {
    return [
      css`
        :host {
          --map-menu-item-icon-height: 18px;
          --map-menu-item-active-item-color: light-dark(
            rgba(100, 100, 255, 0.1),
            rgba(160, 160, 255, 0.2)
          );
          --map-menu-item-button-height: 20px;
          --map-menu-item-height: 20px;
          --map-menu-gap: 10px;
          display: block;
          overflow-y: scroll;
          position: relative;
          height: 100%;
          transition: all var(--ddd-duration-normal, 0.3s) ease-in-out;
          opacity: 1;
          background-color: transparent;
        }
        :host([is-flex]) {
          --map-menu-after-width: 0px;
          --map-menu-active-item-text-decoration: none;
          --a11y-collapse-transition-duration: var(
            --map-menu-flex-transition-duration,
            0.15s
          );

          z-index: 100;
        }

        #itemslist {
          display: var(--map-menu-items-list-display);
          flex-direction: var(--map-menu-items-list-flex-direction);
          flex: var(--map-menu-items-list-flex);
        }
        #activeindicator {
          background: var(--map-menu-item-active-item-color);
          /* moved with transform: sliding "top" lays the menu out every frame */
          transition: var(--ddd-duration-normal, 0.3s) ease-in-out;
          transition-property: transform, height;
          position: absolute;
          top: 0;
          pointer-events: none;
          z-index: -1;
          width: calc(100% + (2 * var(--map-menu-gap)));
          margin-left: calc(-2 * var(--map-menu-gap));
        }

        /* Menu Conditions */
        /* Layer 1 */
        :host([is-flex]) map-menu-builder {
          width: 100%;
          position: absolute;
        }
        :host([is-flex][is-horizontal]) map-menu-builder {
          position: static;
        }
        :host([is-flex]) map-menu-builder .wrapper {
          background-color: var(--map-menu-parent-background-color);
          width: var(--map-menu-parent-width);
          padding: var(--map-menu-parent-padding);
          margin: var(--map-menu-parent-margin);
          position: relative;
          max-width: 100%;
        }
        :host([is-flex][is-horizontal]) map-menu-builder .wrapper {
          background-color: var(--map-menu-parent-background-color);
          width: var(--map-menu-parent-width, 100%);
          padding: var(--map-menu-parent-padding);
          margin: var(--map-menu-parent-margin);
          display: inline-flex;
          flex-wrap: wrap;
          justify-content: center;
          align-items: flex-start;
        }
        /* a full bar goes on to a second row. Items squeezed to fit instead
           broke their words into single letters */
        :host([is-flex][is-horizontal])
          map-menu-builder
          .wrapper
          > map-menu-item,
        :host([is-flex][is-horizontal])
          map-menu-builder
          .wrapper
          > map-menu-submenu {
          flex-shrink: 0;
          max-width: min(100%, 280px);
        }

        :host([is-flex]) map-menu-builder map-menu-item,
        :host([is-flex]) map-menu-builder map-menu-submenu {
          color: var(--map-menu-layer-1-font-color);
          padding: var(--map-menu-layer-1-padding);
          margin: var(--map-menu-layer-1-margin, 0 auto);
          --a11y-collapse-icon-position: var(
            --map-menu-layer-1-icon-position,
            static
          );
          --map-menu-text-transform: var(
            --map-menu-layer-1-text-transform,
            uppercase
          );
        }

        :host([is-flex][is-horizontal]) map-menu-builder map-menu-item,
        :host([is-flex][is-horizontal]) map-menu-builder map-menu-submenu {
          border-left: 0;

          color: var(--map-menu-layer-1-font-color);
          --map-menu-font-weight: var(--map-menu-layer-1-font-weight, 500);
          border-bottom: var(
            --map-menu-layer-1-bottom-border,
            4px transparent solid
          );
        }

        :host([is-flex][is-horizontal]) map-menu-builder map-menu-submenu:hover,
        :host([is-flex][is-horizontal])
          map-menu-builder
          map-menu-submenu:active,
        :host([is-flex][is-horizontal])
          map-menu-builder
          map-menu-submenu:focus {
          border-bottom: var(
            --map-menu-layer-1-bottom-border-active,
            4px transparent solid
          );
        }

        /* Layer 2 */
        :host([is-flex]) map-menu-builder map-menu-builder {
          position: static;
        }

        :host([is-flex]) map-menu-builder map-menu-builder .wrapper {
          padding: 0;
          margin: 0 12px;
        }

        :host([is-flex][is-horizontal]) map-menu-builder map-menu-builder {
          position: absolute;
          left: 0;
          width: 100%;
          margin: var(--map-menu-layer-2-vertical-margin, 2px 0px);
          padding: var(--map-menu-layer-2-vertical-padding, 28px 0px 40px);
          background-color: var(
            --map-menu-layer-2-background-color,
            var(--ddd-theme-default-white, white)
          );
        }

        :host([is-flex][is-horizontal])
          map-menu-builder
          map-menu-builder
          .wrapper {
          background-color: transparent;
          max-width: 100%;
          display: grid;
          width: fit-content;
          grid-template-columns: repeat(4, 232px);
          grid-template-rows: repeat(10, min-content) 1fr;
          align-items: start;

          margin: var(--map-menu-layer-2-horizontal-margin, 0 auto);
          padding: var(--map-menu-layer-2-horizontal-padding, 0 46px);
        }

        map-menu-builder map-menu-builder map-menu-item,
        map-menu-builder map-menu-builder map-menu-submenu {
          border-left: 2px solid
            var(
              --map-menu-item-a-active-background-color,
              var(--ddd-theme-default-black, black)
            );
          margin-left: calc(var(--map-menu-gap) + 2px);
        }

        :host([is-flex]) map-menu-builder map-menu-builder map-menu-item,
        :host([is-flex]) map-menu-builder map-menu-builder map-menu-submenu {
          border: none;
          margin: 0;
          padding: 0;

          color: var(
            --map-menu-layer-2-font-color,
            var(--ddd-theme-default-coalyGray, #262626)
          );
          --map-menu-header-button-padding: 10px 20px;
          --map-menu-header-title-margin: 0;
          --map-menu-item-a-active-color: var(
            --map-menu-layer-2-active-color,
            var(--ddd-theme-default-coalyGray, #262626)
          );
          --map-menu-text-transform: var(
            --map-menu-layer-2-text-transform,
            uppercase
          );
        }

        :host([is-flex][is-horizontal])
          map-menu-builder
          map-menu-builder
          map-menu-item,
        :host([is-flex][is-horizontal])
          map-menu-builder
          map-menu-builder
          map-menu-submenu {
          border: none;
          margin: none;
          display: flex;
          flex-direction: row;
          flex-wrap: nowrap;

          color: var(
            --map-menu-layer-2-font-color,
            var(--ddd-theme-default-nittanyNavy, #001e44)
          );
          --map-menu-item-a-active-color: var(
            --map-menu-layer-2-active-color,
            var(--ddd-theme-default-coalyGray, #262626)
          );
          --map-menu-text-transform: var(
            --map-menu-layer-2-text-transform,
            uppercase
          );
          --map-menu-font-weight: var(--map-menu-layer-2-font-weight, 700);
        }

        :host([is-flex][is-horizontal])
          map-menu-builder
          map-menu-builder
          map-menu-submenu {
          order: 0;
          grid-row-end: span 20;
        }
        :host([is-flex][is-horizontal])
          map-menu-builder
          map-menu-builder
          map-menu-builder
          map-menu-item:nth-child(n + 10) {
          display: none;
        }
        :host([is-flex][is-horizontal])
          map-menu-builder
          map-menu-builder
          map-menu-submenu
          ~ map-menu-item {
          align-self: start;
          order: 1;
          grid-auto-flow: row;
        }

        :host([is-flex][is-horizontal])
          map-menu-builder
          map-menu-builder
          map-menu-submenu:hover,
        :host([is-flex][is-horizontal])
          map-menu-builder
          map-menu-builder
          map-menu-submenu:active,
        :host([is-flex][is-horizontal])
          map-menu-builder
          map-menu-builder
          map-menu-submenu:focus {
          border-bottom: var(
            --map-menu-layer-2-bottom-border-active,
            var(--map-menu-layer-1-bottom-border-active, none)
          );
        }

        /* Layer 3 */
        :host([is-flex]) map-menu-builder map-menu-builder map-menu-builder {
          position: relative;
          background-color: transparent;
        }

        :host([is-flex][is-horizontal])
          map-menu-builder
          map-menu-builder
          map-menu-builder {
          position: relative;
          margin: 0;
          padding: 0;
        }

        :host([is-flex])
          map-menu-builder
          map-menu-builder
          map-menu-builder
          .wrapper {
          display: inline-flex;
          flex-direction: column;
          flex-wrap: wrap;
        }

        :host([is-flex][is-horizontal])
          map-menu-builder
          map-menu-builder
          map-menu-builder
          .wrapper {
          border-left: none;
          margin: 0;
          padding: 0;
          display: inline-flex;
          flex-direction: column;
          flex-wrap: wrap;

          margin: var(--map-menu-layer-3-horizontal-margin, none);
          padding: var(--map-menu-layer-3-horizontal-padding, none);
        }

        map-menu-builder map-menu-builder map-menu-builder map-menu-item,
        map-menu-builder map-menu-builder map-menu-builder map-menu-submenu {
          border-left: 2px solid
            var(
              --map-menu-item-a-active-background-color,
              var(--ddd-theme-default-black, black)
            );
          margin-left: calc(var(--map-menu-gap) + 2px);
        }

        :host([is-flex])
          map-menu-builder
          map-menu-builder
          map-menu-builder
          map-menu-item,
        :host([is-flex])
          map-menu-builder
          map-menu-builder
          map-menu-builder
          map-menu-submenu {
          border: none;
          --map-menu-header-button-padding: 10px 20px;
        }

        :host([is-flex][is-horizontal])
          map-menu-builder
          map-menu-builder
          map-menu-builder
          map-menu-item,
        :host([is-flex][is-horizontal])
          map-menu-builder
          map-menu-builder
          map-menu-builder
          map-menu-submenu {
          --map-menu-text-transform: var(
            --map-menu-layer-3-text-transform,
            none
          );
          --map-menu-font-weight: var(--map-menu-layer-3-font-weight, 400);
          --map-menu-header-a-text-decoration-hover: var(
            --map-menu-layer-3-text-decoration,
            none
          );
          --map-menu-item-a-active-background-color: var(
            --map-menu-layer-3-active-background-color,
            var(--ddd-theme-default-limestoneMaxLight, #f2f2f4)
          );
        }

        :host([is-flex][is-horizontal])
          map-menu-builder
          map-menu-builder
          map-menu-builder
          map-menu-submenu:hover,
        :host([is-flex][is-horizontal])
          map-menu-builder
          map-menu-builder
          map-menu-builder
          map-menu-submenu:active,
        :host([is-flex][is-horizontal])
          map-menu-builder
          map-menu-builder
          map-menu-builder
          map-menu-submenu:focus {
          border-bottom: var(
            --map-menu-layer-3-bottom-border-active,
            var(--map-menu-layer-2-bottom-border-active, none)
          );
        }

        /* Layer 4 */
        map-menu-builder
          map-menu-builder
          map-menu-builder
          map-menu-builder
          map-menu-item,
        map-menu-builder
          map-menu-builder
          map-menu-builder
          map-menu-builder
          map-menu-submenu {
          border-left: 2px solid
            var(
              --map-menu-item-a-active-background-color,
              var(--ddd-theme-default-black, black)
            );
          margin-left: calc(var(--map-menu-gap) + 2px);
        }
        :host([is-flex])
          map-menu-builder
          map-menu-builder
          map-menu-builder
          map-menu-builder
          map-menu-item,
        :host([is-flex])
          map-menu-builder
          map-menu-builder
          map-menu-builder
          map-menu-builder
          map-menu-submenu {
          border-left: none;
          margin-left: none;
        }

        /* Layer 5 */
        map-menu-builder
          map-menu-builder
          map-menu-builder
          map-menu-builder
          map-menu-builder
          map-menu-item,
        map-menu-builder
          map-menu-builder
          map-menu-builder
          map-menu-builder
          map-menu-builder
          map-menu-submenu {
          border-left: 2px solid
            var(
              --map-menu-item-a-active-background-color,
              var(--ddd-theme-default-black, black)
            );
          margin-left: calc(var(--map-menu-gap) + 2px);
        }
        :host([is-flex])
          map-menu-builder
          map-menu-builder
          map-menu-builder
          map-menu-builder
          map-menu-builder
          map-menu-item,
        :host([is-flex])
          map-menu-builder
          map-menu-builder
          map-menu-builder
          map-menu-builder
          map-menu-builder
          map-menu-submenu {
          border-left: none;
          margin-left: none;
        }

        map-menu-container {
          padding: var(--map-menu-container-padding, 0);
          display: var(--map-menu-container-display);
          flex-direction: var(--map-menu-container-flex-direction);
          flex: var(--map-menu-container-flex);
          background-color: var(--map-menu-container-background-color);
          color: var(--map-menu-container-color);
        }

        /* turn default active color if indicator is on */
        :host([active-indicator]) map-menu-builder {
          --map-menu-item-active-item-color: transparent;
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
   * HTMLElement
   */
  constructor() {
    super();
    this.editControls = false;
    this.isFlex = false;
    this.isHorizontal = false;
    // how many levels of the outline the menu shows; deep enough for any
    // real site, with an end so nesting is not unlimited
    this.maxDepth = 10;
    this.disabled = false;
    this.title = "Content outline";
    this.data = null;
    this.items = [];
    this.lazyChildren = false;
    this.autoScroll = false;
    this.activeIndicator = false;
    // Bind listeners immediately so we don't miss initial active-item updates
    // when selected state is set quickly during first paint.
    this.addEventListener("link-clicked", this.__linkClickedHandler.bind(this));
    this.addEventListener("toggle-updated", this.__toggleUpdated.bind(this));
    this.addEventListener("active-item", this.__activeItemHandler.bind(this));
    this.addEventListener("opened-changed", this.__openChanged.bind(this));
    this.addEventListener(
      "map-meu-item-hidden-check",
      this._mapMeuItemHiddenCheckHandler.bind(this),
    );
  }
  /**
   * LitElement life cycle - render
   */
  render() {
    return html`
      <div id="itemslist" typeof="oer:TableOfContents">
        <map-menu-container>
          <div id="activeindicator"></div>
          <map-menu-builder
            id="builder"
            ?edit-controls="${this.editControls}"
            ?is-flex="${this.isFlex}"
            ?is-horizontal="${this.isHorizontal}"
            max-depth="${this.maxDepth}"
            .items="${this.items}"
            .selected="${this.selected}"
            ?lazy-children="${this.lazyChildren}"
          ></map-menu-builder>
        </map-menu-container>
      </div>
    `;
  }

  static get tag() {
    return "map-menu";
  }

  static get properties() {
    return {
      schemaMap: { type: Object },
      disabled: {
        type: Boolean,
        reflect: true,
      },
      editControls: {
        type: Boolean,
        attribute: "edit-controls",
      },
      isFlex: {
        type: Boolean,
        attribute: "is-flex",
      },
      isHorizontal: {
        type: Boolean,
        attribute: "is-horizontal",
        reflect: true,
      },
      maxDepth: {
        type: Number,
        attribute: "max-depth",
      },
      title: {
        type: String,
      },
      data: {
        type: Array,
      },
      /**
       * Support for JSON Outline Schema manifest format
       */
      manifest: {
        type: Object,
      },
      items: {
        type: Array,
      },
      /**
       * Current selected item.
       */
      selected: {
        type: String,
      },
      activeItem: {
        type: Object,
      },
      /**
       * Auto scroll an active element if not in view
       */
      autoScroll: {
        type: Boolean,
        attribute: "auto-scroll",
      },
      /**
       * Opt-in for large menus: a submenu's children are rendered the first
       * time it opens (or when it holds the selected item) instead of all at
       * once. Off by default; nothing changes for menus that don't set it.
       */
      lazyChildren: {
        type: Boolean,
        attribute: "lazy-children",
      },
      /**
       * Show active indicator animation
       */
      activeIndicator: {
        type: Boolean,
        reflect: true,
        attribute: "active-indicator",
      },
    };
  }
  /**
   * LitElement life cycle - properties changed
   */
  willUpdate(changedProperties) {
    if (super.willUpdate) {
      super.willUpdate(changedProperties);
    }
    if (changedProperties.has("manifest")) {
      this._manifestChanged(this.manifest);
    }
    if (changedProperties.has("data")) {
      this._dataChanged(this.data);
    }
  }
  /**
   * LitElement life cycle - properties changed
   */
  updated(changedProperties) {
    changedProperties.forEach((oldValue, propName) => {
      if (propName == "activeItem") {
        this.refreshActiveChildren(this[propName], oldValue);
      }
      // notify
      if (["manifest", "items", "selected"].includes(propName)) {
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

  /**
   * Listen for submenu collapse events and close all other submenus
   */
  __openChanged(e) {
    e.stopImmediatePropagation();
    e.preventDefault();
    e.stopPropagation();
    if (this.shadowRoot && this.isHorizontal) {
      this.shadowRoot
        .querySelectorAll("map-menu-submenu")
        .forEach((submenu) => {
          if (submenu.isNested == false) {
            if (submenu.hovered == false) {
              submenu.opened = false;
            }
          }
        });
    }
  }

  __activeItemHandler(e) {
    this.activeItem = e.detail;
  }

  _mapMeuItemHiddenCheckHandler(e) {
    const action = e.detail.action;
    const hiddenChild = e.detail.hiddenChild;
    if (action === "closed" && hiddenChild === true) {
      this.__updateActiveIndicator(this.activeItem, true);
    } else {
      this.__updateActiveIndicator(this.activeItem, false);
    }
  }

  /**
   * Set and unset active properties on children
   * @param {string} activeItem
   */
  refreshActiveChildren(newValue, oldValue) {
    if (newValue) {
      // set the new active attribute to the item
      newValue.setAttribute("active", "active");
      // convey the current page to assistive technology
      const link = newValue.querySelector && newValue.querySelector("a");
      if (link) {
        link.setAttribute("aria-current", "page");
      } else {
        newValue.setAttribute("aria-current", "page");
      }
      // move the highlight thingy
      if (this.activeIndicator) {
        this.__updateActiveIndicator(newValue);
      }
      // if auto scroll enabled then scroll element into view
      if (this.autoScroll) {
        // kick off smooth scroll
        this.__scrollWhenShown(newValue);
      }
    }

    if (oldValue) {
      oldValue.removeAttribute("active");
      const oldLink = oldValue.querySelector && oldValue.querySelector("a");
      if (oldLink) {
        oldLink.removeAttribute("aria-current");
      } else {
        oldValue.removeAttribute("aria-current");
      }
      this.__updateActiveIndicator(newValue);
    }
  }
  /**
   * Scroll to the active item once it is on screen. The section it sits in
   * opens after it becomes active; measured before that, the item has no
   * position and the menu scrolls to the wrong place.
   */
  __scrollWhenShown(item, framesLeft = 30) {
    requestAnimationFrame(() => {
      if (!this.isConnected || item !== this.activeItem) {
        return;
      }
      if (item.getClientRects().length > 0) {
        this.__scrollHandler(item, {
          duration: 50,
          delay: 0,
          scrollElement: this,
        });
      } else if (framesLeft > 0) {
        this.__scrollWhenShown(item, framesLeft - 1);
      }
    });
  }
  __scrollHandler(target, options) {
    // define default options
    const defaultOptions = {
      align: "top",
      delay: 0,
      duration: 300,
      scrollElement: globalThis,
    };
    // combine default and user defined options
    const _options = Object.assign({}, defaultOptions, options);
    // get the bound client
    const targetPosition = target.getBoundingClientRect();
    // get the scroll Element position
    _options.scrollElement.getBoundingClientRect();
    // get the height of the scroll Element
    const scrollElementHeight =
      _options.scrollElement.getBoundingClientRect().bottom -
      _options.scrollElement.getBoundingClientRect().top;
    // get the height of the element target
    const targetHeight = targetPosition.bottom - targetPosition.top;
    // get the offset of the scroll Element
    const startPosition = _options.scrollElement.scrollTop;
    // get the distance between the top of the scroll and the top of the bounding rectangles
    let distance =
      target.getBoundingClientRect().top -
      _options.scrollElement.getBoundingClientRect().top;
    /**
     * @todo weird trick to position the scroll over the target
     * I'm still not sure why this works :)
     */
    distance = distance - scrollElementHeight / 2;
    // see where the user wants to align the scroll
    switch (_options.align) {
      case "center":
        distance = distance + targetHeight / 2;
        break;
      case "bottom":
        distance = distance + targetHeight;
        break;
      default:
        break;
    }
    // record start time
    let startTime = null;
    // internal animation function
    function animation(currentTime) {
      if (startTime === null) startTime = currentTime;
      // a late frame ends on the target: past its duration the easing swings
      // back and throws the menu far beyond it
      const timeElapsed = Math.min(currentTime - startTime, _options.duration);
      let run = ease(timeElapsed, startPosition, distance, _options.duration);
      _options.scrollElement.scrollTop = run;
      if (timeElapsed < _options.duration) requestAnimationFrame(animation);
    }
    // define a ease-in-out
    function ease(t, b, c, d) {
      if ((t /= d / 2) < 1) return (c / 2) * t * t + b;
      return (-c / 2) * (--t * (t - 2) - 1) + b;
    }
    // start animation
    requestAnimationFrame(animation);
  }

  _manifestChanged(newValue) {
    if (newValue) {
      this.data = newValue.items;
    }
  }
  /**
   * Convert data from a linear array
   * to a nested array for template rendering
   */
  _dataChanged(data) {
    if (!data) return;
    // lazy menus are the large ones: build the tree in one pass
    if (this.lazyChildren) {
      this.items = [...buildMenuTree(data)];
      return;
    }
    const items = [];
    // find parents
    data.forEach((element) => {
      // find top level parents
      if (!element.parent) {
        items.push(element);
      }
    });
    // Recursively find and set children
    items.forEach((item, _i) => {
      this._setChildren(item, data);
    });
    // Update items array
    this.items = [...items];
  }

  /**
   * Recursively search through a data to find children
   * of a specified item.
   * @param {object} item item of an array to search on. Passed by reference.
   * @param {array} data linear array of the data set.
   * @return {void}
   */
  _setChildren(item, data) {
    // find all children
    const children = data.filter((d) => item.id === d.parent);
    item.children = children;
    if (item.children.length > 0) {
      item.children.forEach((child) => {
        // recursively call itself
        this._setChildren(child, data);
      });
    }
  }

  /**
   * Determine if a menu item has children
   */
  __hasChildren(item) {
    return item.children.length > 0;
  }

  /**
   * asdf
   */
  __linkClickedHandler(e) {
    this.selected = e.detail.id;
    this.dispatchEvent(
      new CustomEvent("selected", {
        bubbles: true,
        cancelable: true,
        composed: true,
        detail: e.detail.id,
      }),
    );
  }

  /**
   * When a user clicks the toggle button to collapse or
   * expand a submenu, this event gets triggered after
   * the animation has been triggered
   */
  __toggleUpdated(e) {
    const action = e.detail.opened ? "opened" : "closed";
    const target = normalizeEventPath(e)[0];
    if (typeof this.activeItem !== "undefined") {
      this.__updateActiveIndicator(this.activeItem, false);
      this.activeItem.dispatchEvent(
        new CustomEvent("map-menu-item-hidden-check", {
          bubbles: true,
          cancelable: true,
          composed: true,
          detail: Object.assign(
            {},
            {
              action: action,
              target: target,
            },
          ),
        }),
      );
    }
  }

  /**
   * Find out if
   */
  __isInViewport(element) {
    const scrollParent = this.__getScrollParent(element);
    if (!scrollParent) return false;

    let elementTop = element.offsetTop;
    let elementBottom = elementTop + element.offsetHeight;
    let viewportTop = scrollParent.offsetTop;
    let viewportBottom = viewportTop + scrollParent.offsetHeight;
    return elementBottom > viewportTop && elementTop < viewportBottom;
  }

  /**
   * Get scroll parent
   */
  __getScrollParent(node) {
    if (node == null) {
      return null;
    }

    if (node.scrollHeight > node.clientHeight) {
      return node;
    } else {
      return this.__getScrollParent(node.parentNode);
    }
  }

  /**
   * Move the highlight widget over active element
   */
  __updateActiveIndicator(element, hidden = false) {
    // run it through to set time just to let stuff set up
    setTimeout(() => {
      const activeindicator = this.shadowRoot.querySelector("#activeindicator");
      const top = element.offsetTop;
      // if the element is hidden the set the indicator height to zero to make it disapear
      const height = !hidden ? element.offsetHeight : 0;
      activeindicator.setAttribute(
        "style",
        `height:${height}px;transform:translateY(${top}px);`,
      );
    }, 200);
  }
  /**
   * Find out if any parents of the item are collapsed
   */
  __parentsHidden(node) {
    // get the parent node
    const parent = node.parentNode;
    // bail if we have no node to work with
    if (parent == null) return null;
    // if we found a submenu check if it is hidden
    if (parent.tagName === "MAP-MENU-SUBMENU") {
      // if open is set to false then we have
      // found a hidden parent
      if (!parent.opened) return true;
    }
    // wrap up and exit if we came all the way back to map-menu
    if (parent.tagName === "MAP-MENU") return false;
    // if we got all the way here then we need recursively run this
    // against the parent node
    return this.__parentsHidden(parent);
  }
}
globalThis.customElements.define(MapMenu.tag, MapMenu);
export { MapMenu };
