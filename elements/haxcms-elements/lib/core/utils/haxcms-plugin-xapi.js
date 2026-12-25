/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 *
 * What the blocks of this site's plugins track (haxtheweb/issues#3507,
 * haxcms-plugins spec/07 8.3), added to what HAX's own elements say, so a
 * plugin's block counts toward a page being done.
 *
 * Invariants:
 * - the page names the list (`<meta name="hax-plugin-xapi">`); a page that
 *   names none asks for nothing;
 * - it is read from this page's own origin only;
 * - a list that can't be read adds nothing and never holds a page up longer
 *   than WAIT_MS;
 * - turning a plugin on or off reads it again.
 */
import { setAddedXapiVocabulary } from "@haxtheweb/user-action/lib/xapi-tracking.js";
import { PLUGINS_CHANGED } from "./haxcms-plugin-front-end.js";

const WAIT_MS = 5000;
// where a served site answers it, for a page that named none when it loaded
const SERVED = "x/api/v1/plugins/xapi.json";
let loading = null;
let settled = false;
let listening = false;

async function read(address) {
  try {
    const url = new URL(address, globalThis.document.baseURI);
    if (url.origin !== globalThis.location.origin) {
      return {};
    }
    const response = await globalThis.fetch(url.href, {
      signal: AbortSignal.timeout(WAIT_MS),
    });
    return response.ok ? await response.json() : {};
  } catch {
    return {};
  }
}

function named() {
  const meta = globalThis.document.querySelector(
    'meta[name="hax-plugin-xapi"]',
  );
  return meta ? meta.getAttribute("content") || "" : "";
}

function load(address) {
  settled = address === "";
  const mine = (settled ? Promise.resolve({}) : read(address)).then(
    (entries) => {
      // a later read took over: its answer is the one that counts
      if (loading === mine) {
        setAddedXapiVocabulary(entries);
        settled = true;
      }
    },
  );
  loading = mine;
  return mine;
}

/**
 * Whether what plugin blocks track is known: at once on a page that names no
 * list
 */
export function pluginXapiSettled() {
  return settled;
}

/**
 * Read what the plugins' blocks track, once, and again when a plugin is
 * turned on or off. Resolves when it is known; never rejects.
 * @returns {Promise<void>}
 */
export function loadPluginXapi() {
  if (!listening) {
    listening = true;
    globalThis.addEventListener(PLUGINS_CHANGED, () => {
      load(named() || SERVED);
    });
  }
  return loading || load(named());
}
