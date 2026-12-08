/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { css } from "lit";

/**
 * Swipe to dismiss for toasts, the way a phone's notifications work: drag
 * a toast sideways, or toward the edge of the screen it came from, and let
 * go to put it away. A short drag springs back.
 *
 * Touch and pen only. A mouse keeps what it had (hover pauses the timer,
 * the close button closes it), and the timer, the close button and Esc
 * keep working on every device, touch included.
 *
 * The host (a toast element) gives it four hooks:
 * - canDismiss(): false while the toast may not be put away (always
 *   visible); the drag then springs back like a short one
 * - onStart(): a drag began; stop the clock so it does not run out mid drag
 * - onCancel(): the drag sprang back; start the clock again
 * - onDismiss(): the toast was swiped away; close it the way its close
 *   button does
 *
 * Movement uses the translate property, not transform, so it never fights
 * the keyframes toasts fade with (those animate transform).
 */
export class SimpleToastSwipe {
  constructor(host, options = {}) {
    this.host = host;
    this.canDismiss = options.canDismiss || (() => true);
    this.onStart = options.onStart || (() => {});
    this.onCancel = options.onCancel || (() => {});
    this.onDismiss = options.onDismiss || (() => {});
    /** share of the toast's width (or height) a drag has to cover */
    this.distance = 0.35;
    /** px per ms; a quick flick dismisses from a shorter drag */
    this.velocity = 0.5;
    this._pointer = null;
    this._settleTimer = null;
    this._suppressClick = false;
    this._lastOpened = undefined;
    this._onDown = this._onDown.bind(this);
    this._onMove = this._onMove.bind(this);
    this._onUp = this._onUp.bind(this);
    this._onCancelEvent = this._onCancelEvent.bind(this);
    this._onClick = this._onClick.bind(this);
    // listeners on the host itself: nothing to remove when it leaves
    host.addEventListener("pointerdown", this._onDown);
    host.addEventListener("pointermove", this._onMove);
    host.addEventListener("pointerup", this._onUp);
    host.addEventListener("pointercancel", this._onCancelEvent);
    host.addEventListener("lostpointercapture", this._onCancelEvent);
    // the click a finger lifting off a button sends after a drag is not a
    // press of that button
    host.addEventListener("click", this._onClick, true);
    if (host.addController) {
      host.addController(this);
    }
  }

  hostUpdated() {
    // a toast opening or closing starts from rest, whatever a drag left
    if (this.host.opened !== this._lastOpened) {
      this._lastOpened = this.host.opened;
      this.reset();
    }
  }

  hostDisconnected() {
    this.reset();
  }

  /** back to rest at once: no drag, no offset, no fade */
  reset() {
    if (this._settleTimer) {
      clearTimeout(this._settleTimer);
      this._settleTimer = null;
    }
    this._pointer = null;
    const s = this.host.style;
    s.removeProperty("translate");
    s.removeProperty("opacity");
    s.removeProperty("transition");
    // a host may pause its own animations while held (onStart)
    s.removeProperty("animation-play-state");
    this.host.removeAttribute("swiping");
  }

  /** true while a finger is dragging the toast */
  get dragging() {
    return !!(this._pointer && this._pointer.axis);
  }

  _reducedMotion() {
    if (typeof this.host._prefersReducedMotion === "function") {
      return !!this.host._prefersReducedMotion();
    }
    return !!(
      globalThis.matchMedia &&
      globalThis.matchMedia("(prefers-reduced-motion: reduce)").matches
    );
  }

  /** -1 when the toast sits in the top half (swipe up), 1 in the bottom */
  _edge() {
    const rect = this.host.getBoundingClientRect();
    const middle = rect.top + rect.height / 2;
    return middle < (globalThis.innerHeight || 0) / 2 ? -1 : 1;
  }

  _onDown(e) {
    if (e.pointerType === "mouse" || !e.isPrimary || e.button > 0) {
      return;
    }
    if (this._settleTimer) {
      // still springing back or flying out from the last drag
      return;
    }
    this._suppressClick = false;
    this._pointer = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      axis: null,
      edge: 1,
      dx: 0,
      dy: 0,
      t: e.timeStamp,
      lastT: e.timeStamp,
      lastPos: 0,
      speed: 0,
    };
  }

  _onMove(e) {
    const p = this._pointer;
    if (!p || e.pointerId !== p.id) {
      return;
    }
    const dx = e.clientX - p.x;
    const dy = e.clientY - p.y;
    if (!p.axis) {
      // a few pixels of wobble is still a tap
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 8) {
        return;
      }
      p.axis = Math.abs(dx) >= Math.abs(dy) ? "x" : "y";
      p.edge = this._edge();
      try {
        this.host.setPointerCapture(p.id);
      } catch {
        // not capturable (pointer already gone); the drag still tracks
      }
      this.host.setAttribute("swiping", "");
      this.host.style.setProperty("transition", "none");
      this.onStart();
    }
    p.dx = dx;
    p.dy = dy;
    // speed along the axis, from the last two samples
    const pos = p.axis === "x" ? dx : dy;
    const dt = e.timeStamp - p.lastT;
    if (dt > 0) {
      p.speed = (pos - p.lastPos) / dt;
      p.lastPos = pos;
      p.lastT = e.timeStamp;
    }
    this._paint(p);
  }

  /** follow the finger; resist where letting go would not dismiss */
  _paint(p) {
    const closable = this.canDismiss();
    let x = 0;
    let y = 0;
    let travel = 0;
    if (p.axis === "x") {
      x = closable ? p.dx : p.dx * 0.2;
      travel = Math.abs(x) / Math.max(1, this.host.offsetWidth);
    } else {
      const toward = p.dy * p.edge > 0;
      y = toward && closable ? p.dy : p.dy * 0.2;
      travel = toward ? Math.abs(y) / Math.max(1, this.host.offsetHeight) : 0;
    }
    this.host.style.setProperty("translate", `${x}px ${y}px`);
    this.host.style.setProperty(
      "opacity",
      String(Math.max(0.3, 1 - Math.min(1, travel) * 0.7)),
    );
  }

  _shouldDismiss(p) {
    if (!this.canDismiss()) {
      return false;
    }
    if (p.axis === "x") {
      const far = Math.abs(p.dx) > this.host.offsetWidth * this.distance;
      const flick =
        Math.abs(p.speed) > this.velocity &&
        Math.abs(p.dx) > 24 &&
        Math.sign(p.speed) === Math.sign(p.dx);
      return far || flick;
    }
    const along = p.dy * p.edge;
    if (along <= 0) {
      return false;
    }
    const far = along > this.host.offsetHeight * 0.5;
    const flick = p.speed * p.edge > this.velocity && along > 16;
    return far || flick;
  }

  _onUp(e) {
    const p = this._pointer;
    if (!p || e.pointerId !== p.id) {
      return;
    }
    if (!p.axis) {
      // a tap: let its click through
      this._pointer = null;
      return;
    }
    this._suppressClick = true;
    setTimeout(() => {
      this._suppressClick = false;
    }, 0);
    if (this._shouldDismiss(p)) {
      this._flyOut(p);
    } else {
      this._springBack();
    }
  }

  _onCancelEvent(e) {
    const p = this._pointer;
    if (!p || e.pointerId !== p.id) {
      return;
    }
    // the browser took the gesture, or the capture went away mid drag.
    // A finger is already captured by the part it touched; taking the
    // capture for the toast makes that part lose it, and its
    // lostpointercapture bubbles up here. Only the toast's own counts.
    if (
      e.type === "lostpointercapture" &&
      (!p.axis || e.composedPath()[0] !== this.host)
    ) {
      return;
    }
    if (p.axis) {
      this._springBack();
    } else {
      this._pointer = null;
    }
  }

  _onClick(e) {
    if (this._suppressClick) {
      this._suppressClick = false;
      e.preventDefault();
      e.stopPropagation();
    }
  }

  /** wait for the move to finish, with a backstop if no event comes */
  _settle(done, ms) {
    this._settleTimer = setTimeout(() => {
      this._settleTimer = null;
      done();
    }, ms);
  }

  _springBack() {
    this._pointer = null;
    this.host.removeAttribute("swiping");
    const s = this.host.style;
    if (this._reducedMotion()) {
      this.reset();
      this.onCancel();
      return;
    }
    s.setProperty(
      "transition",
      "translate 150ms var(--ddd-timing-ease, ease-out), opacity 150ms var(--ddd-timing-ease, ease-out)",
    );
    s.setProperty("translate", "0px 0px");
    s.setProperty("opacity", "1");
    this._settle(() => {
      this.reset();
      this.onCancel();
    }, 170);
  }

  _flyOut(p) {
    this._pointer = null;
    const finish = () => {
      // close first: put back at rest before closing, it would show for a
      // frame where it started
      this.onDismiss();
      this.reset();
    };
    if (this._reducedMotion()) {
      finish();
      return;
    }
    const s = this.host.style;
    const rect = this.host.getBoundingClientRect();
    let x = 0;
    let y = 0;
    if (p.axis === "x") {
      const dir = p.dx < 0 ? -1 : 1;
      // far enough to clear the screen on that side
      x =
        dir < 0
          ? -(rect.right + 16)
          : (globalThis.innerWidth || rect.right) - rect.left + 16;
    } else {
      y =
        p.edge < 0
          ? -(rect.bottom + 16)
          : (globalThis.innerHeight || rect.bottom) - rect.top + 16;
    }
    s.setProperty(
      "transition",
      "translate 180ms var(--ddd-timing-exit, ease-in), opacity 180ms var(--ddd-timing-exit, ease-in)",
    );
    s.setProperty("translate", `${x}px ${y}px`);
    s.setProperty("opacity", "0");
    this._settle(finish, 200);
  }
}

/**
 * Styles a swipeable toast needs: the page does not scroll or zoom under a
 * finger on the toast (so the drag is not taken away), and text is not
 * selected while dragging.
 */
export const SimpleToastSwipeStyles = css`
  :host {
    touch-action: none;
  }
  :host([swiping]) {
    user-select: none;
    -webkit-user-select: none;
  }
`;
