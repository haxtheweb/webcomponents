/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */

/**
 * A scene that plays as it is scrolled through. The element renders a tall
 * `.run` holding a sticky stage and implements `scene(progress)`, called
 * at most once a frame, only near the screen, with 0 at the start of the
 * run and 1 at its end. People who ask for reduced motion get `still` set
 * and one call with `stillAt`. Nothing is written on the element itself, so
 * a saved page never carries a scroll position.
 */
export const ScrollScene = (SuperClass) =>
  class extends SuperClass {
    static get properties() {
      return { ...super.properties, still: { state: true } };
    }
    constructor() {
      super();
      this.still = false;
      this.stillAt = 0;
      this.__frame = 0;
      this.__queueScene = () => {
        if (!this.__frame) {
          this.__frame = globalThis.requestAnimationFrame(() => {
            this.__frame = 0;
            this.__playScene();
          });
        }
      };
      this.__motionChanged = (e) => {
        this.still = e.matches;
      };
    }
    connectedCallback() {
      super.connectedCallback();
      this.__motion = globalThis.matchMedia("(prefers-reduced-motion: reduce)");
      this.still = this.__motion.matches;
      this.__motion.addEventListener("change", this.__motionChanged);
      globalThis.addEventListener("scroll", this.__queueScene, {
        passive: true,
      });
      globalThis.addEventListener("resize", this.__queueScene);
    }
    disconnectedCallback() {
      this.__motion.removeEventListener("change", this.__motionChanged);
      globalThis.removeEventListener("scroll", this.__queueScene);
      globalThis.removeEventListener("resize", this.__queueScene);
      globalThis.cancelAnimationFrame(this.__frame);
      this.__frame = 0;
      super.disconnectedCallback();
    }
    updated(changedProperties) {
      super.updated(changedProperties);
      if (changedProperties.has("still")) {
        this.__playScene(true);
      }
    }
    __playScene(always = false) {
      const box = this.getBoundingClientRect();
      const view = globalThis.innerHeight;
      if (!always && (box.bottom < -50 || box.top > view + 50)) {
        return;
      }
      const run = box.height - view;
      this.scene(
        this.still || run <= 0 ? this.stillAt : span(-box.top / run, 0, 1),
      );
    }
  };

/** how far progress is from a to b, 0 to 1 */
export const span = (progress, a, b) =>
  Math.min(1, Math.max(0, (progress - a) / (b - a)));

/** slow at both ends */
export const ease = (t) =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
