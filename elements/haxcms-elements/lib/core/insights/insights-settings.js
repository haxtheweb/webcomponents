/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 *
 * A site's own Reports settings over the analyzer's rules. No browser needed:
 * the hax CLI's `site:report` uses it too (haxtheweb/issues#3574), so keep it
 * free of imports that need a page.
 */

/**
 * The analyzer's rules with this site's settings in place of the defaults.
 * The rules passed in are not changed.
 * @param {Object} spec insights-spec.json
 * @param {Object} settings a record's settings
 */
export function applyInsightsSettings(spec, settings) {
  const set = settings || {};
  const pick = (key, fallback) =>
    Number.isInteger(set[key]) ? set[key] : fallback;
  const bands = (spec.freshness && spec.freshness.ageBands) || {};
  const warningYears = pick("ageWarningYears", bands.warningYears);
  return {
    ...spec,
    content: {
      ...spec.content,
      longPageParagraphs: pick(
        "longPageParagraphs",
        spec.content.longPageParagraphs,
      ),
      paragraphsPerHeadingWarn: pick(
        "paragraphsPerHeadingWarn",
        spec.content.paragraphsPerHeadingWarn,
      ),
      thinMaxWords: pick("thinMaxWords", spec.content.thinMaxWords),
    },
    freshness: {
      ...spec.freshness,
      ageBands: {
        ...bands,
        warningYears,
        // very old is never sooner than old, whichever of the two was changed
        dangerYears: Math.max(
          pick("ageDangerYears", bands.dangerYears),
          warningYears,
        ),
      },
    },
  };
}
