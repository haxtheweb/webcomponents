/**
 * Copyright 2020 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { LitElement, html, css } from "lit";

// an open tooltip checks where its target is every frame until the target
// has held still for this many, then this often (in ms)
const FOLLOW_STILL_FRAMES = 30;
const FOLLOW_STILL_MS = 100;

/**
  * `simple-tooltip`
  * `a simple tooltip forked with the same api minus apply removal`
     ### Styling
     The following custom properties and mixins are available for styling:
 
     Custom property | Description | Default
     ----------------|-------------|----------
     `--simple-tooltip-background` | The background color of the tooltip | `#616161`
     `--simple-tooltip-opacity` | The opacity of the tooltip | `0.9`
     `--simple-tooltip-text-color` | The text color of the tooltip | `white`
     `--simple-tooltip-delay-in` | Delay before tooltip starts to fade in | `500`
     `--simple-tooltip-delay-out` | Delay before tooltip starts to fade out | `0`
     `--simple-tooltip-duration-in` | Timing for animation when showing tooltip | `500`
     `--simple-tooltip-duration-out` | Timing for animation when hiding tooltip | `0`
     `--simple-tooltip-padding` | padding on the wrapper for the tip | `8px`
     `--simple-tooltip-margin` | margin on the wrapper for the tip | `0px`
  * @demo demo/index.html
  * @element simple-tooltip
  */
class SimpleTooltip extends LitElement {
  //styles function
  /**
   * First paint of a server render (haxtheweb/issues#3431): a tooltip stays
   * hidden until it hydrates and is asked to show; without this, its text
   * would sit inline in the page until then.
   */
  static get ssrStyles() {
    return [
      css`
        :host {
          display: none;
        }
      `,
    ];
  }
  static get styles() {
    return [
      css`
        :host {
          display: block;
          position: absolute;
          outline: none;
          z-index: var(--ddd-z-tooltip, 10100);
          -moz-user-select: none;
          -ms-user-select: none;
          -webkit-user-select: none;
          user-select: none;
          cursor: default;
          pointer-events: none;
        }
        /* a shown tooltip can be hovered without disappearing (WCAG 1.4.13) */
        :host([data-showing]) {
          pointer-events: auto;
        }

        #tooltip {
          display: block;
          outline: none;
          font-size: var(--simple-tooltip-font-size, 10px);
          line-height: var(--simple-tooltip-line-height, var(--ddd-lh-100, 1));
          /* unset, these inherit from where the tooltip sits, as before */
          font-family: var(--simple-tooltip-font-family);
          font-weight: var(--simple-tooltip-font-weight);
          text-transform: var(--simple-tooltip-text-transform);
          background-color: var(--simple-tooltip-background, #616161);
          color: var(--simple-tooltip-text-color, white);
          padding: var(--simple-tooltip-padding, 8px);
          margin: var(--simple-tooltip-margin, 0px);
          border-radius: var(--simple-tooltip-border-radius, 2px);
          width: var(--simple-tooltip-width);
          /* a cap, so a long tip wraps instead of running across the page */
          max-width: var(--simple-tooltip-max-width, none);
          overflow-wrap: break-word;
        }

        @keyframes keyFrameScaleUp {
          0% {
            transform: scale(0);
          }

          100% {
            transform: scale(1);
          }
        }

        @keyframes keyFrameScaleDown {
          0% {
            transform: scale(1);
          }

          100% {
            transform: scale(0);
          }
        }

        @keyframes keyFrameFadeInOpacity {
          0% {
            opacity: 0;
          }

          100% {
            opacity: var(--simple-tooltip-opacity, 0.9);
          }
        }

        @keyframes keyFrameFadeOutOpacity {
          0% {
            opacity: var(--simple-tooltip-opacity, 0.9);
          }

          100% {
            opacity: 0;
          }
        }

        @keyframes keyFrameSlideDownIn {
          0% {
            transform: translateY(-2000px);
            opacity: 0;
          }

          10% {
            opacity: var(--ddd-opacity-20, 0.2);
          }

          100% {
            transform: translateY(0);
            opacity: var(--simple-tooltip-opacity, 0.9);
          }
        }

        @keyframes keyFrameSlideDownOut {
          0% {
            transform: translateY(0);
            opacity: var(--simple-tooltip-opacity, 0.9);
          }

          10% {
            opacity: var(--ddd-opacity-20, 0.2);
          }

          100% {
            transform: translateY(-2000px);
            opacity: 0;
          }
        }

        .fade-in-animation {
          opacity: 0;
          animation-delay: var(--simple-tooltip-delay-in, 500ms);
          animation-name: keyFrameFadeInOpacity;
          animation-iteration-count: 1;
          animation-timing-function: ease-in;
          animation-duration: var(--simple-tooltip-duration-in, 500ms);
          animation-fill-mode: forwards;
        }

        .fade-out-animation {
          opacity: var(--simple-tooltip-opacity, 0.9);
          animation-delay: var(--simple-tooltip-delay-out, 0ms);
          animation-name: keyFrameFadeOutOpacity;
          animation-iteration-count: 1;
          animation-timing-function: var(--ddd-timing-exit, ease-in);
          animation-duration: var(--simple-tooltip-duration-out, 500ms);
          animation-fill-mode: forwards;
        }

        .scale-up-animation {
          transform: scale(0);
          opacity: var(--simple-tooltip-opacity, 0.9);
          animation-delay: var(--simple-tooltip-delay-in, 500ms);
          animation-name: keyFrameScaleUp;
          animation-iteration-count: 1;
          animation-timing-function: ease-in;
          animation-duration: var(--simple-tooltip-duration-in, 500ms);
          animation-fill-mode: forwards;
        }

        .scale-down-animation {
          transform: scale(1);
          opacity: var(--simple-tooltip-opacity, 0.9);
          animation-delay: var(--simple-tooltip-delay-out, 500ms);
          animation-name: keyFrameScaleDown;
          animation-iteration-count: 1;
          animation-timing-function: var(--ddd-timing-exit, ease-in);
          animation-duration: var(--simple-tooltip-duration-out, 500ms);
          animation-fill-mode: forwards;
        }

        .slide-down-animation {
          transform: translateY(-2000px);
          opacity: 0;
          animation-delay: var(--simple-tooltip-delay-out, 500ms);
          animation-name: keyFrameSlideDownIn;
          animation-iteration-count: 1;
          animation-timing-function: cubic-bezier(0, 0, 0.2, 1);
          animation-duration: var(--simple-tooltip-duration-out, 500ms);
          animation-fill-mode: forwards;
        }

        .slide-down-animation-out {
          transform: translateY(0);
          opacity: var(--simple-tooltip-opacity, 0.9);
          animation-delay: var(--simple-tooltip-delay-out, 500ms);
          animation-name: keyFrameSlideDownOut;
          animation-iteration-count: 1;
          animation-timing-function: cubic-bezier(0.4, 0, 1, 1);
          animation-duration: var(--simple-tooltip-duration-out, 500ms);
          animation-fill-mode: forwards;
        }

        .cancel-animation {
          animation-delay: -30s !important;
        }

        /* reduced motion: near-zero duration, not none, because show and
           hide finish on animationend. The delay before showing is timing,
           not motion, and stays. */
        @media (prefers-reduced-motion: reduce) {
          .fade-in-animation,
          .fade-out-animation,
          .scale-up-animation,
          .scale-down-animation,
          .slide-down-animation,
          .slide-down-animation-out {
            animation-duration: var(--ddd-duration-reduced, 0.01ms);
          }
        }

        /* #tooltip.hidden (not .hidden) so the id-level width/padding/margin
           on #tooltip above cannot override the 1px visually-hidden box */
        #tooltip.hidden {
          position: absolute;
          left: -10000px;
          inset-inline-start: -10000px;
          inset-inline-end: initial;
          top: auto;
          width: 1px;
          height: 1px;
          padding: 0;
          margin: 0;
          overflow: hidden;
        }
      `,
    ];
  }

  // render function
  render() {
    return html` <div
      id="tooltip"
      class="hidden"
      @animationend="${this._onAnimationEnd}"
    >
      <slot></slot>
    </div>`;
  }

  // properties available to the custom element for data binding
  static get properties() {
    return {
      ...super.properties,

      /**
       * The id of the element that the tooltip is anchored to. This element
       * must be a sibling of the tooltip. If this property is not set,
       * then the tooltip will be centered to the parent node containing it.
       */
      for: { type: String },
      /**
       * Show and hide the tooltip only from code, not on hover or focus.
       */
      manualMode: { type: Boolean, attribute: "manual-mode" },
      /**
       * Positions the tooltip to the top, right, bottom, left of its content.
       */
      position: { type: String },
      /**
       * If true, no parts of the tooltip will ever be shown offscreen.
       */
      fitToVisibleBounds: {
        type: Boolean,
        attribute: "fit-to-visible-bounds",
      },
      /**
       * The spacing between the top of the tooltip and the element it is
       * anchored to.
       */
      offset: { type: Number },
      /**
       * This property is deprecated, but left over so that it doesn't
       * break exiting code. Please use `offset` instead. If both `offset` and
       * `marginTop` are provided, `marginTop` will be ignored.
       * @deprecated since version 1.0.3
       */
      marginTop: { type: Number, attribute: "margin-top" },
      /**
       * Milliseconds to wait before the tooltip's entry animation plays.
       */
      animationDelay: { type: Number, attribute: "animation-delay" },
      /**
       * The animation that will be played on entry.  This replaces the
       * deprecated animationConfig.  Entries here will override the
       * animationConfig settings.  You can enter your own animation
       * by setting it to the css class name.
       */
      animationEntry: { type: String, attribute: "animation-entry" },
      /**
       * The animation that will be played on exit.  This replaces the
       * deprecated animationConfig.  Entries here will override the
       * animationConfig settings.  You can enter your own animation
       * by setting it to the css class name.
       */
      animationExit: { type: String, attribute: "animation-exit" },
      _showing: { type: Boolean },
    };
  }

  /**
   * Convention we use
   */
  static get tag() {
    return "simple-tooltip";
  }

  /**
   * HTMLElement
   */
  constructor() {
    super();
    this.manualMode = false;
    this.position = "bottom";
    this.fitToVisibleBounds = false;
    this.offset = 14;
    this.marginTop = 14;
    this.animationEntry = "";
    this.animationExit = "";
    this.animationConfig = {
      entry: [{ name: "fade-in-animation", node: this, timing: { delay: 0 } }],
      exit: [{ name: "fade-out-animation", node: this }],
    };
    this.__boundAnimationEnd = this._onAnimationEnd.bind(this);
    // Accessibility (WCAG 1.4.13): the pointer can move from the target onto
    // the tooltip without it closing, so leaving either waits a moment
    this.__boundHostMouseEnter = () => clearTimeout(this.__hideTimer);
    this.__boundHostMouseLeave = () => this._hideSoon();
    this.__boundShow = () => {
      clearTimeout(this.__hideTimer);
      this.show();
    };
    // focus shows the tip when it is keyboard focus (:focus-visible). Focus
    // put back on a button by a dialog that a click closed is not: the tip
    // then stayed up over the page (haxtheweb/issues#3542 E3)
    this.__boundFocusShow = (e) => {
      let el = (e && e.target) || this._target;
      // a component target (simple-icon-button-lite) focuses a control in
      // its shadow root; only that innermost element matches :focus-visible
      while (el && el.shadowRoot && el.shadowRoot.activeElement) {
        el = el.shadowRoot.activeElement;
      }
      let visible = true;
      try {
        visible = !el || !el.matches || el.matches(":focus-visible");
      } catch {
        visible = true;
      }
      if (visible) {
        this.__boundShow();
      }
    };
    this.__boundHide = this.hide.bind(this);
    this.__boundHideSoon = () => this._hideSoon();
    // Accessibility (WCAG 1.4.13): Escape dismisses a shown tooltip without
    // moving the pointer or focus
    this.__boundEscape = (e) => {
      if (e.key === "Escape" && this._showing) this.hide();
    };
  }
  /**
   * Returns the target element that this tooltip is anchored to. It is
   * either the element given by the `for` attribute, or the immediate parent
   * of the tooltip.
   *
   * @type {Node}
   */
  get target() {
    let parentNode = this.parentNode;
    // If the parentNode is a document fragment, then we need to use the host.
    let ownerRoot = this.getRootNode();
    let target;
    if (this.for) {
      target = ownerRoot.querySelector("#" + CSS.escape(this.for));
    } else {
      target =
        parentNode.nodeType == Node.DOCUMENT_FRAGMENT_NODE
          ? ownerRoot.host
          : parentNode;
    }
    return target;
  }
  connectedCallback() {
    super.connectedCallback();
    this.addEventListener("webkitAnimationEnd", this.__boundAnimationEnd);
    this.addEventListener("mouseenter", this.__boundHostMouseEnter);
    this.addEventListener("mouseleave", this.__boundHostMouseLeave);
    if (!this.manualMode) {
      this._findTarget();
    }
  }
  /**
   * @return {void}
   * @override
   */
  disconnectedCallback() {
    globalThis.removeEventListener("keydown", this.__boundEscape, true);
    clearTimeout(this.__hideTimer);
    clearTimeout(this.__followTimer);
    this._removeListeners();
    this._unlinkTarget();
    this.removeEventListener("webkitAnimationEnd", this.__boundAnimationEnd);
    this.removeEventListener("mouseenter", this.__boundHostMouseEnter);
    this.removeEventListener("mouseleave", this.__boundHostMouseLeave);
    super.disconnectedCallback();
  }

  /**
   * @deprecated Use show and hide instead.
   * @param {string} type Either `entry` or `exit`
   */
  playAnimation(type) {
    if (type === "entry") {
      this.show();
    } else if (type === "exit") {
      this.hide();
    }
  }

  /**
   * Cancels the animation and either fully shows or fully hides tooltip
   */
  cancelAnimation() {
    // Short-cut and cancel all animations and hide
    this.shadowRoot.querySelector("#tooltip").classList.add("cancel-animation");
  }

  /**
   * Shows the tooltip programatically
   * @return {void}
   */
  show() {
    // a pending grace-period hide from leaving the target is cancelled
    clearTimeout(this.__hideTimer);
    // If the tooltip is already showing, there's nothing to do.
    if (this._showing) return;
    // Focus can reach the target before this tooltip first renders (a dialog
    // focusing its first button as it opens): show once it has rendered.
    if (!this.shadowRoot || !this.shadowRoot.querySelector("#tooltip")) {
      this.updateComplete.then(() => {
        if (this.shadowRoot && this.shadowRoot.querySelector("#tooltip")) {
          this.show();
        }
      });
      return;
    }

    if (this.textContent.trim() === "") {
      // Check if effective children are also empty
      let allChildrenEmpty = true;
      let effectiveChildren = this.children;
      for (let i = 0; i < effectiveChildren.length; i++) {
        if (effectiveChildren[i].textContent.trim() !== "") {
          allChildrenEmpty = false;
          break;
        }
      }
      if (allChildrenEmpty) {
        return;
      }
    }

    this._showing = true;
    this.setAttribute("data-showing", "");
    this._linkTarget();
    globalThis.addEventListener("keydown", this.__boundEscape, true);
    this.shadowRoot.querySelector("#tooltip").classList.remove("hidden");
    this.shadowRoot
      .querySelector("#tooltip")
      .classList.remove("cancel-animation");
    this.shadowRoot
      .querySelector("#tooltip")
      .classList.remove(this._getAnimationType("exit"));
    this.updatePosition();
    this._follow();
    this._animationPlaying = true;
    this.shadowRoot
      .querySelector("#tooltip")
      .classList.add(this._getAnimationType("entry"));
  }
  /**
   * Keep an open tooltip with its target. A bar that slides or fades in
   * while the pointer rests on one of its buttons moves the button, and once
   * its animation ends the tooltip is measured from another box, which left
   * it at the window's far left (haxtheweb/issues#3559 S42). A target that
   * is gone takes its tooltip with it. It looks every frame while the target
   * moves, and a few times a second once it has been still for a while.
   */
  _follow() {
    globalThis.cancelAnimationFrame(this.__followFrame);
    clearTimeout(this.__followTimer);
    let still = 0;
    const placeOf = () => {
      const rect = this._target.getBoundingClientRect();
      return [rect.left, rect.top, rect.width, rect.height].join();
    };
    let place = this._target ? placeOf() : "";
    let parent = this.offsetParent;
    const step = () => {
      if (!this._showing || !this._target || !this.isConnected) {
        return;
      }
      if (this._target.getClientRects().length === 0) {
        this.hide();
        return;
      }
      const now = placeOf();
      if (now !== place || this.offsetParent !== parent) {
        place = now;
        parent = this.offsetParent;
        this.updatePosition();
        still = 0;
      } else {
        still++;
      }
      if (still < FOLLOW_STILL_FRAMES) {
        this.__followFrame = globalThis.requestAnimationFrame(step);
      } else {
        this.__followTimer = setTimeout(step, FOLLOW_STILL_MS);
      }
    };
    this.__followFrame = globalThis.requestAnimationFrame(step);
  }

  /**
   * Hides the tooltip programatically
   * @return {void}
   */
  _timeToMs(time) {
    if (typeof time !== "string") {
      return 0;
    }
    let t = time.trim();
    if (t.endsWith("ms")) {
      let ms = parseFloat(t.replace("ms", ""));
      return Number.isNaN(ms) ? 0 : ms;
    }
    if (t.endsWith("s")) {
      let s = parseFloat(t.replace("s", ""));
      return Number.isNaN(s) ? 0 : s * 1000;
    }
    let n = parseFloat(t);
    return Number.isNaN(n) ? 0 : n;
  }

  _getExitAnimationTiming() {
    let tip =
      this.shadowRoot && this.shadowRoot.querySelector
        ? this.shadowRoot.querySelector("#tooltip")
        : null;
    if (!tip || !globalThis.getComputedStyle) {
      return {
        delay: 0,
        duration: 0,
      };
    }
    let style = globalThis.getComputedStyle(tip);
    // can be comma-separated lists; use the first item
    let durationRaw = (style.animationDuration || "0s").split(",")[0].trim();
    let delayRaw = (style.animationDelay || "0s").split(",")[0].trim();
    return {
      delay: this._timeToMs(delayRaw),
      duration: this._timeToMs(durationRaw),
    };
  }

  hide() {
    // If the tooltip is already hidden, there's nothing to do.
    clearTimeout(this.__hideTimer);
    if (!this._showing) {
      return;
    }
    this.removeAttribute("data-showing");
    globalThis.removeEventListener("keydown", this.__boundEscape, true);

    // If the entry animation is still playing, don't try to play the exit
    // animation since this will reset the opacity to 1. Just end the animation.
    if (this._animationPlaying) {
      this._showing = false;
      this._cancelAnimation();
      return;
    } else {
      // Play Exit Animation
      this._onAnimationFinish();
    }
    this._showing = false;
    this._animationPlaying = true;

    // If duration-out is 0ms (common in DDD/HAX UI), some browsers won't emit
    // animationend; compute timing and ensure we still hide quickly.
    let timing = this._getExitAnimationTiming();
    let total = timing.delay + timing.duration;

    // force hide if we are open too long
    // helps older platforms and the monster known as Safari
    clearTimeout(this.__debounceCancel);
    this.__debounceCancel = setTimeout(
      () => {
        this._cancelAnimation();
      },
      Math.max(0, total + 50),
    );

    // If there's no exit animation time, hide immediately.
    if (total === 0) {
      // allow the exit class to apply before forcing the final state
      globalThis.requestAnimationFrame(() => this._onAnimationEnd());
    }
  }

  /**
   * @return {void}
   */
  updatePosition() {
    if (!this._target) return;
    // offsetParent is null both when the tooltip is not rendered and when its
    // positioned ancestor sits in a shadow tree it cannot see (a dialog in
    // another element's shadow root). Only the first means there is nothing
    // to place; for the second, start from the viewport and let the
    // correction below settle it.
    const parent = this.offsetParent;
    if (!parent && this.getClientRects().length === 0) return;
    let offset = this.offset;
    // If a marginTop has been provided by the user (pre 1.0.3), use it.
    if (this.marginTop != 14 && this.offset == 14) offset = this.marginTop;
    let parentRect = parent
      ? parent.getBoundingClientRect()
      : {
          left: 0,
          top: 0,
          width: globalThis.innerWidth,
          height: globalThis.innerHeight,
        };
    let targetRect = this._target.getBoundingClientRect();
    let thisRect = this.getBoundingClientRect();
    let horizontalCenterOffset = (targetRect.width - thisRect.width) / 2;
    let verticalCenterOffset = (targetRect.height - thisRect.height) / 2;
    let targetLeft = targetRect.left - parentRect.left;
    let targetTop = targetRect.top - parentRect.top;
    let tooltipLeft, tooltipTop;
    // a tooltip above (or below) its target that would land outside the
    // box that clips it, such as the top of a scrolling side menu, opens on
    // the other side instead of drawing where nobody can see it
    // an unknown position ("auto", a typo) has no spot of its own and left
    // the tooltip drawn over its target, covering what you meant to click:
    // it takes the default, below the target (flipped above if that clips)
    let position = ["top", "bottom", "left", "right"].includes(this.position)
      ? this.position
      : "bottom";
    if (position === "top" || position === "bottom") {
      const clip = this._verticalClipBox();
      if (
        position === "top" &&
        targetRect.top - offset - thisRect.height < clip.top &&
        targetRect.bottom + offset + thisRect.height <= clip.bottom
      ) {
        position = "bottom";
      } else if (
        position === "bottom" &&
        targetRect.bottom + offset + thisRect.height > clip.bottom &&
        targetRect.top - offset - thisRect.height >= clip.top
      ) {
        position = "top";
      }
    } else if (position === "right" || position === "left") {
      // the same for a tooltip beside its target near the window's edge
      const right = globalThis.innerWidth;
      if (
        position === "right" &&
        targetRect.right + offset + thisRect.width > right &&
        targetRect.left - offset - thisRect.width >= 0
      ) {
        position = "left";
      } else if (
        position === "left" &&
        targetRect.left - offset - thisRect.width < 0 &&
        targetRect.right + offset + thisRect.width <= right
      ) {
        position = "right";
      }
    }
    switch (position) {
      case "top":
        tooltipLeft = targetLeft + horizontalCenterOffset;
        tooltipTop = targetTop - thisRect.height - offset;
        break;
      case "bottom":
        tooltipLeft = targetLeft + horizontalCenterOffset;
        tooltipTop = targetTop + targetRect.height + offset;
        break;
      case "left":
        tooltipLeft = targetLeft - thisRect.width - offset;
        tooltipTop = targetTop + verticalCenterOffset;
        break;
      case "right":
        tooltipLeft = targetLeft + targetRect.width + offset;
        tooltipTop = targetTop + verticalCenterOffset;
        break;
    }
    // which sides were placed at their own spot (not clipped to an edge)
    let leftAsIs = true;
    let topAsIs = true;
    if (this.fitToVisibleBounds) {
      // Clip the left/right side
      if (
        parentRect.left + tooltipLeft + thisRect.width >
        globalThis.innerWidth
      ) {
        this.style.right = "0px";
        this.style.left = "auto";
        leftAsIs = false;
      } else {
        leftAsIs = tooltipLeft >= 0;
        this.style.left = Math.max(0, tooltipLeft) + "px";
        this.style.right = "auto";
      }
      // Clip the top/bottom side.
      if (
        parentRect.top + tooltipTop + thisRect.height >
        globalThis.innerHeight
      ) {
        this.style.bottom = parentRect.height - targetTop + offset + "px";
        this.style.top = "auto";
        topAsIs = false;
      } else {
        topAsIs = tooltipTop >= -parentRect.top;
        this.style.top = Math.max(-parentRect.top, tooltipTop) + "px";
        this.style.bottom = "auto";
      }
    } else {
      this.style.left = tooltipLeft + "px";
      this.style.top = tooltipTop + "px";
    }
    // offsetParent is not always the box left and top are measured from (see
    // above), so measure where the tooltip landed against where it belongs
    // beside the target and move it by the difference.
    const placed = this.getBoundingClientRect();
    if (leftAsIs) {
      const dx = targetRect.left + (tooltipLeft - targetLeft) - placed.left;
      if (Math.abs(dx) > 0.5) this.style.left = tooltipLeft + dx + "px";
    }
    if (topAsIs) {
      const dy = targetRect.top + (tooltipTop - targetTop) - placed.top;
      if (Math.abs(dy) > 0.5) this.style.top = tooltipTop + dy + "px";
    }
    // fit-to-visible-bounds also keeps the tooltip inside the box that
    // clips it (a side panel that scrolls), not only the window: a tip on
    // an icon near the panel's edge slides in instead of being cut off
    if (this.fitToVisibleBounds) {
      this._fitInsideClip();
    }
  }
  /**
   * the visible box the tooltip can draw in: the window, narrowed by every
   * ancestor (across shadow roots) that clips what overflows it
   *
   * @returns {{left: number, right: number}}
   */
  _visibleClipBox() {
    let left = 0;
    let right = globalThis.innerWidth;
    let node = this.parentNode;
    while (node) {
      if (node.nodeType === 11) {
        node = node.host;
        continue;
      }
      if (node.nodeType !== 1 || node === globalThis.document.body) break;
      const style = globalThis.getComputedStyle(node);
      if (style.overflowX !== "visible") {
        const rect = node.getBoundingClientRect();
        left = Math.max(left, rect.left);
        right = Math.min(right, rect.right);
      }
      node = node.assignedSlot || node.parentNode;
    }
    return { left, right };
  }
  /**
   * the visible band the tooltip can draw in, top to bottom: the window,
   * narrowed by every ancestor (across shadow roots) that clips vertically
   *
   * @returns {{top: number, bottom: number}}
   */
  _verticalClipBox() {
    let top = 0;
    let bottom = globalThis.innerHeight;
    let node = this.parentNode;
    while (node) {
      if (node.nodeType === 11) {
        node = node.host;
        continue;
      }
      if (node.nodeType !== 1 || node === globalThis.document.body) break;
      const style = globalThis.getComputedStyle(node);
      if (style.overflowY !== "visible") {
        const rect = node.getBoundingClientRect();
        top = Math.max(top, rect.top);
        bottom = Math.min(bottom, rect.bottom);
      }
      node = node.assignedSlot || node.parentNode;
    }
    return { top, bottom };
  }
  _fitInsideClip() {
    const gap = 4;
    const box = this._visibleClipBox();
    const placed = this.getBoundingClientRect();
    if (placed.width === 0 || box.right - box.left < placed.width) return;
    let dx = 0;
    if (placed.left < box.left + gap) {
      dx = box.left + gap - placed.left;
    } else if (placed.right > box.right - gap) {
      dx = box.right - gap - placed.right;
    }
    if (Math.abs(dx) > 0.5) {
      const current = parseFloat(globalThis.getComputedStyle(this).left) || 0;
      this.style.left = current + dx + "px";
      this.style.right = "auto";
    }
  }

  _addListeners() {
    if (this._target) {
      this._target.addEventListener("mouseenter", this.__boundShow);
      this._target.addEventListener("focus", this.__boundFocusShow);
      this._target.addEventListener("mouseleave", this.__boundHideSoon);
      this._target.addEventListener("blur", this.__boundHide);
      this._target.addEventListener("tap", this.__boundHide);
    }
  }

  _findTarget() {
    if (!this.manualMode) this._removeListeners();
    this._unlinkTarget();
    this._target = this.target;
    if (!this.manualMode) this._addListeners();
    this._linkTarget();
  }
  /**
   * hide after a short grace period, so the pointer can reach the tooltip
   */
  _hideSoon() {
    clearTimeout(this.__hideTimer);
    // long enough to cross the gap to the tooltip at an unhurried pace
    this.__hideTimer = setTimeout(() => this.hide(), 300);
  }
  /**
   * Hide after a short grace period, cancelled if the pointer moves onto
   * the tooltip or back to its target. Manual-mode hosts call this on
   * mouseleave so the tooltip stays hoverable (WCAG 1.4.13).
   */
  hideSoon() {
    this._hideSoon();
  }
  /**
   * the text this tooltip announces
   * @returns {string}
   */
  _tooltipText() {
    return (this.textContent || "").trim().replace(/\s+/g, " ");
  }
  /**
   * role=tooltip only while there is something to say
   */
  _syncRole() {
    if (this._tooltipText() !== "") {
      this.setAttribute("role", "tooltip");
    } else {
      this.removeAttribute("role");
    }
  }
  /**
   * Make the tooltip the target's description, so screen reader users hear
   * it. Skipped when it only repeats the target's name, and when the target
   * sits outside this tooltip's tree in a way ARIA references can't reach.
   */
  _linkTarget() {
    const target = this._target;
    if (!target || !target.getAttribute || !this.isConnected) return;
    const text = this._tooltipText();
    const name = (
      target.getAttribute("aria-label") ||
      target.getAttribute("label") ||
      target.getAttribute("title") ||
      target.textContent ||
      ""
    )
      .trim()
      .replace(/\s+/g, " ");
    if (!text || text.toLowerCase() === name.toLowerCase()) {
      this._unlinkTarget();
      return;
    }
    if (target.getRootNode() === this.getRootNode()) {
      if (!this.id) {
        SimpleTooltip.__count = (SimpleTooltip.__count || 0) + 1;
        this.id = `simple-tooltip-${SimpleTooltip.__count}`;
      }
      const ids = (target.getAttribute("aria-describedby") || "")
        .split(/\s+/)
        .filter((i) => i !== "");
      if (!ids.includes(this.id)) {
        ids.push(this.id);
        target.setAttribute("aria-describedby", ids.join(" "));
      }
      this.__linked = { target: target, id: this.id };
    } else if (
      "ariaDescribedByElements" in target &&
      target.getRootNode().host !== this
    ) {
      const els = target.ariaDescribedByElements || [];
      if (!els.includes(this)) {
        target.ariaDescribedByElements = [...els, this];
      }
      this.__linked = { target: target };
    }
  }
  /**
   * remove the description link made by _linkTarget
   */
  _unlinkTarget() {
    const linked = this.__linked;
    if (!linked) return;
    const target = linked.target;
    if (linked.id) {
      const ids = (target.getAttribute("aria-describedby") || "")
        .split(/\s+/)
        .filter((i) => i !== "" && i !== linked.id);
      if (ids.length) {
        target.setAttribute("aria-describedby", ids.join(" "));
      } else {
        target.removeAttribute("aria-describedby");
      }
    } else if (target.ariaDescribedByElements) {
      const els = target.ariaDescribedByElements.filter((e) => e !== this);
      target.ariaDescribedByElements = els.length ? els : null;
    }
    this.__linked = null;
  }

  _manualModeChanged() {
    if (this.manualMode) this._removeListeners();
    else this._addListeners();
  }

  _cancelAnimation() {
    // Short-cut and cancel all animations and hide
    clearTimeout(this.__debounceCancel);
    this._animationPlaying = false;
    this.shadowRoot
      .querySelector("#tooltip")
      .classList.remove(this._getAnimationType("entry"));
    this.shadowRoot
      .querySelector("#tooltip")
      .classList.remove(this._getAnimationType("exit"));
    this.shadowRoot
      .querySelector("#tooltip")
      .classList.remove("cancel-animation");
    this.shadowRoot.querySelector("#tooltip").classList.add("hidden");
  }

  _onAnimationFinish() {
    if (this._showing) {
      this.shadowRoot
        .querySelector("#tooltip")
        .classList.remove(this._getAnimationType("entry"));
      this.shadowRoot
        .querySelector("#tooltip")
        .classList.remove("cancel-animation");
      this.shadowRoot
        .querySelector("#tooltip")
        .classList.add(this._getAnimationType("exit"));
    }
  }

  _onAnimationEnd() {
    // If no longer showing add class hidden to completely hide tooltip
    this._animationPlaying = false;
    if (!this._showing) {
      this.shadowRoot
        .querySelector("#tooltip")
        .classList.remove(this._getAnimationType("exit"));
      this.shadowRoot.querySelector("#tooltip").classList.add("hidden");
    }
  }

  _getAnimationType(type) {
    // These properties have priority over animationConfig values
    if (type === "entry" && this.animationEntry !== "") {
      return this.animationEntry;
    }
    if (type === "exit" && this.animationExit !== "") {
      return this.animationExit;
    }
    // If no results then return the legacy value from animationConfig
    if (
      this.animationConfig[type] &&
      typeof this.animationConfig[type][0].name === "string"
    ) {
      // Checking Timing and Update if necessary - Legacy for animationConfig
      if (
        this.animationConfig[type][0].timing &&
        this.animationConfig[type][0].timing.delay &&
        this.animationConfig[type][0].timing.delay !== 0
      ) {
        let timingDelay = this.animationConfig[type][0].timing.delay;
        // Has Timing Change - Update CSS
        if (type === "entry") {
          globalThis.document.documentElement.style.setProperty(
            "--simple-tooltip-delay-in",
            timingDelay + "ms",
          );
        } else if (type === "exit") {
          globalThis.document.documentElement.style.setProperty(
            "--simple-tooltip-delay-out",
            timingDelay + "ms",
          );
        }
      }
      return this.animationConfig[type][0].name;
    }
  }

  _removeListeners() {
    if (this._target) {
      this._target.removeEventListener("mouseenter", this.__boundShow);
      this._target.removeEventListener("focus", this.__boundFocusShow);
      this._target.removeEventListener("mouseleave", this.__boundHideSoon);
      this._target.removeEventListener("blur", this.__boundHide);
      this._target.removeEventListener("tap", this.__boundHide);
    }
  }
  /**
   * LitElement ready
   */
  firstUpdated(_changedProperties) {
    this._syncRole();
    this.setAttribute("tabindex", -1);
    this._findTarget();
    const slot = this.shadowRoot.querySelector("slot");
    if (slot) {
      slot.addEventListener("slotchange", () => {
        this._syncRole();
        this._linkTarget();
      });
    }
  }
  /**
   * LitElement life cycle - property changed
   */
  updated(changedProperties) {
    changedProperties.forEach((oldValue, propName) => {
      if (propName == "for") {
        this._findTarget(this[propName], oldValue);
      }
      if (propName == "manualMode") {
        this._manualModeChanged(this[propName], oldValue);
      }
      if (propName == "animationDelay") {
        this._delayChange(this[propName], oldValue);
      }
    });
  }
  _delayChange(newValue) {
    // Only Update delay if different value set
    if (newValue !== 500) {
      globalThis.document.documentElement.style.setProperty(
        "--simple-tooltip-delay-in",
        newValue + "ms",
      );
    }
  }
}
globalThis.customElements.define(SimpleTooltip.tag, SimpleTooltip);
export { SimpleTooltip };
