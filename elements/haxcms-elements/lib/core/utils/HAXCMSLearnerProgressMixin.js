/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { css } from "lit";
import { whenIdle } from "@haxtheweb/utils/lib/idle.js";
import { startLearnerProgress } from "../HAXCMSThemeWiring.js";

/**
 * Opt a HAXcms theme into learner progress: the learner profile on this
 * device, xAPI statements for pages read and activities done, saved answers
 * for questions and checklists, and resume points for media and slide decks
 * (core/haxcms-learner-progress.js).
 *
 * Learner progress is course and education work, so it is not part of the
 * HAXCMSTheme layer: a theme that presents it (My learning, page progress,
 * progress in the site menu) applies this mixin, and every other theme never
 * downloads it. It and `my-learning-button` are imported once the page's
 * content is showing, so they never compete with it. A theme writes
 * <my-learning-button> in its template and never imports it: an import there
 * puts all of learner progress back in front of the first render. The styles
 * here hold the button's place until it loads, so nothing moves.
 *
 *   class MyTheme extends HAXCMSLearnerProgressMixin(
 *     DDDSuper(HAXCMSLitElementTheme),
 *   ) {}
 */
export const HAXCMSLearnerProgressMixin = function (SuperClass) {
  return class extends SuperClass {
    static get learnerProgress() {
      return true;
    }
    static get styles() {
      return [
        super.styles || [],
        css`
          my-learning-button:not(:defined) {
            display: inline-flex;
            vertical-align: middle;
            box-sizing: border-box;
            width: var(--my-learning-button-width, 166px);
            height: var(--ddd-control-height-sm, 40px);
          }
          my-learning-button[compact]:not(:defined) {
            width: var(--ddd-control-height-sm, 40px);
          }
        `,
      ];
    }
    connectedCallback() {
      super.connectedCallback();
      const start = () => {
        startLearnerProgress();
        import("@haxtheweb/haxcms-elements/lib/ui-components/progress/my-learning-button.js").catch(
          (e) => console.warn(e),
        );
      };
      const builder = this.closest("haxcms-site-builder");
      if (builder && builder._afterFirstContent) {
        builder._afterFirstContent(start, 3000);
      } else {
        whenIdle(start, { timeout: 1000 });
      }
    }
  };
};
