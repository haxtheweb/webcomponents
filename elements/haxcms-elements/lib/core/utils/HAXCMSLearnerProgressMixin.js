/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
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
 * downloads it. The module is imported when the theme connects, after the
 * theme is defined, so it never delays the first render.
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
    connectedCallback() {
      super.connectedCallback();
      startLearnerProgress();
    }
  };
};
