/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see License.md for full text.
 *
 * What a block on the page tracks: the generated vocabulary of HAX's own
 * elements (xapi-vocabulary.js) plus what the platform adds for blocks that
 * ship outside this repo, such as a HAXcms plugin's
 * (haxtheweb/issues#3507). Read it through these functions, since the added
 * part arrives after the page does and changes when a plugin is turned on
 * or off; XAPI_VOCABULARY alone is only the first part.
 *
 * Invariants:
 * - what an element here says about itself always wins over an added entry;
 * - an added tag is a plain custom element name, so it is safe in a selector;
 * - setting the added entries replaces all of them.
 */
import {
  XAPI_VOCABULARY,
  XAPI_TRACKABLE_TAGS,
  XAPI_DECLARED_SILENT,
  XAPI_READING_CHECKPOINT_TAGS,
} from "./xapi-vocabulary.js";

/** On the window once the added entries changed. */
export const XAPI_VOCABULARY_CHANGED = "xapi-vocabulary-changed";

const TAG = /^[a-z][a-z0-9]*(-[a-z0-9]+)+$/;
const has = (map, tag) => Object.prototype.hasOwnProperty.call(map, tag);
const texts = (list) =>
  Array.isArray(list) ? list.filter((v) => typeof v === "string") : [];

let added = {};
let addedSilent = {};

/**
 * What an element sends as statements, or null when it sends none
 * @param {string} tag
 * @returns {Object|null}
 */
export function xapiTracked(tag) {
  if (has(XAPI_VOCABULARY, tag)) {
    return XAPI_VOCABULARY[tag];
  }
  return has(added, tag) ? added[tag] : null;
}

/**
 * Why an element sends nothing on purpose, or null when it never said so
 * @param {string} tag
 * @returns {{tag: string, reason: string, readingCheckpoint: boolean}|null}
 */
export function xapiSilent(tag) {
  if (has(XAPI_DECLARED_SILENT, tag)) {
    return XAPI_DECLARED_SILENT[tag];
  }
  return has(addedSilent, tag) ? addedSilent[tag] : null;
}

/** Whether an element here says for itself what it tracks */
export function xapiIsOwn(tag) {
  return has(XAPI_VOCABULARY, tag) || has(XAPI_DECLARED_SILENT, tag);
}

/** Every element that sends statements: tag -> entry */
export function xapiVocabulary() {
  return { ...added, ...XAPI_VOCABULARY };
}

/** Tags whose activities count toward a page being done */
export function xapiTrackableTags() {
  return XAPI_TRACKABLE_TAGS.concat(
    Object.keys(added).filter((tag) => added[tag].countsTowardCompletion),
  );
}

/** Tags page reading notes as seen */
export function xapiCheckpointTags() {
  return XAPI_READING_CHECKPOINT_TAGS.concat(
    Object.keys(addedSilent).filter(
      (tag) => addedSilent[tag].readingCheckpoint,
    ),
  );
}

/**
 * Set what blocks from outside this repo track, in place of what was set
 * before. An entry that can't be used, or whose tag is one of ours, is left
 * out. Fires xapi-vocabulary-changed when that changes anything.
 * @param {Object} entries tag -> entry, as xapi-vocabulary.json has them
 * @returns {boolean} whether anything changed
 */
export function setAddedXapiVocabulary(entries) {
  const before = JSON.stringify([added, addedSilent]);
  const tracked = {};
  const silent = {};
  const source = entries && typeof entries === "object" ? entries : {};
  Object.keys(source)
    .sort()
    .forEach((tag) => {
      const e = source[tag];
      if (!TAG.test(tag) || xapiIsOwn(tag) || !e || typeof e !== "object") {
        return;
      }
      if (e.tracks === false) {
        silent[tag] = {
          tag,
          tracks: false,
          reason: String(e.reason || ""),
          readingCheckpoint: e.readingCheckpoint === true,
        };
      } else if (texts(e.verbs).length && typeof e.objectType === "string") {
        tracked[tag] = {
          ...e,
          tag,
          verbs: texts(e.verbs),
          result: texts(e.result),
          countsTowardCompletion: e.countsTowardCompletion === true,
          done: String(e.done || ""),
        };
      }
    });
  added = tracked;
  addedSilent = silent;
  if (JSON.stringify([added, addedSilent]) === before) {
    return false;
  }
  globalThis.dispatchEvent(new CustomEvent(XAPI_VOCABULARY_CHANGED));
  return true;
}
