/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 *
 * Length and captions of a site's YouTube videos, for Reports
 * (haxtheweb/issues#3574). Asked of the YouTube plugin's `youtubeVideos`
 * operation: the site's server adds the API key and calls Google, so a
 * browser never holds the key or talks to Google.
 *
 * Nothing is asked until someone presses the button: opening a screen sends
 * nothing to another service. Answers are kept for the page's life and shared
 * by the screens. Google does not say whether captions it made itself count
 * as captions, so an answer of "yes" still needs a person to look.
 */
import { sitePluginsApi } from "../utils/haxcms-site-plugins-api.js";

export const YOUTUBE_PLUGIN = "youtube";
export const YOUTUBE_OPERATION = "youtubeVideos";
/** ids per request; Google answers for no more */
export const YOUTUBE_BATCH = 50;

// id -> { state: "found", seconds, captions } or { state: "missing" }
const videos = new Map();
const listeners = new Set();
let running = null;

function notify() {
  listeners.forEach((fn) => {
    try {
      fn();
    } catch {
      // a listener's failure is its own
    }
  });
}

/** Call `fn` whenever answers change. Returns the unsubscribe function. */
export function onYoutubeChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** The answer for a video id, or null when it has not been asked. */
export function youtubeVideo(id) {
  return videos.get(id) || null;
}

export function youtubeLookupRunning() {
  return running !== null;
}

/** "PT1H2M3S" as seconds; null for anything else (P0D is a live stream). */
export function durationSeconds(iso) {
  const m =
    /^P(?:(\d{1,4})D)?(?:T(?:(\d{1,4})H)?(?:(\d{1,4})M)?(?:(\d{1,4})S)?)?$/.exec(
      String(iso || ""),
    );
  if (!m) {
    return null;
  }
  const [days, hours, minutes, seconds] = m.slice(1).map((n) => Number(n || 0));
  const total = days * 86400 + hours * 3600 + minutes * 60 + seconds;
  return total > 0 ? total : null;
}

/** Seconds as 1:02:03 or 4:05. */
export function clockTime(total) {
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const two = (n) => String(n).padStart(2, "0");
  return hours
    ? `${hours}:${two(minutes)}:${two(total % 60)}`
    : `${minutes}:${two(total % 60)}`;
}

/**
 * What a list of videos adds up to.
 * @param {Array<{id: string, hasTrack: boolean}>} list from the analyzer
 */
export function youtubeSummary(list) {
  const summary = {
    total: 0,
    asked: 0,
    found: 0,
    missing: 0,
    captions: 0,
    seconds: 0,
  };
  (list || []).forEach((video) => {
    summary.total++;
    const answer = videos.get(video.id);
    if (!answer) {
      return;
    }
    summary.asked++;
    if (answer.state === "missing") {
      summary.missing++;
      return;
    }
    summary.found++;
    summary.seconds += answer.seconds || 0;
    if (answer.captions || video.hasTrack) {
      summary.captions++;
    }
  });
  return summary;
}

/**
 * Whether this site can ask, and if not, what is in the way:
 * { state: on | off | needs-settings | unavailable, settingsEditable }.
 */
export async function youtubeProvider() {
  let answer = null;
  try {
    answer = await sitePluginsApi().makeCall("listSystemPlugins");
  } catch {
    // no server to ask
  }
  const list = answer && Array.isArray(answer.data) ? answer.data : [];
  const entry = list.find((p) => p && p.id === YOUTUBE_PLUGIN);
  const is = (state) => ({
    state,
    settingsEditable: !!entry && entry.settingsEditable === true,
  });
  if (!entry || entry.blocked === true || entry.status === "refused") {
    return is("unavailable");
  }
  if (entry.status === "active") {
    return is("on");
  }
  if (entry.status === "inactive") {
    return is(
      (entry.unmet || []).some((u) =>
        String((u && u.key) || "").startsWith("settings."),
      )
        ? "needs-settings"
        : "unavailable",
    );
  }
  return is(entry.offered === false ? "unavailable" : "off");
}

/** What went wrong, from an answer that is not a list: quota, key, old or failed. */
function problemOf(answer) {
  const status = answer && answer.status;
  if (status === 404) {
    return "old";
  }
  if (status === 403 || status === 429) {
    return "quota";
  }
  if (status === 400) {
    return "key";
  }
  return "failed";
}

async function run(ids) {
  for (let i = 0; i < ids.length; i += YOUTUBE_BATCH) {
    const batch = ids.slice(i, i + YOUTUBE_BATCH);
    const answer = await sitePluginsApi().callPluginOperation(
      YOUTUBE_PLUGIN,
      YOUTUBE_OPERATION,
      { query: { id: batch.join(",") } },
    );
    const items =
      answer && answer.status === 200 && answer.data && answer.data.items;
    if (!Array.isArray(items)) {
      return { ok: false, problem: problemOf(answer) };
    }
    const found = new Map(items.map((item) => [item && item.id, item]));
    batch.forEach((id) => {
      const item = found.get(id);
      const details = (item && item.contentDetails) || {};
      videos.set(
        id,
        item
          ? {
              state: "found",
              seconds: durationSeconds(details.duration),
              captions: details.caption === "true" || details.caption === true,
            }
          : { state: "missing" },
      );
    });
    notify();
  }
  return { ok: true, problem: "" };
}

/**
 * Ask about videos, 50 at a time. One lookup runs at a time; a second call
 * waits for it.
 * @param {string[]} ids
 * @returns {Promise<{ok: boolean, problem: string}>}
 */
export async function lookUpYoutube(ids) {
  if (running) {
    return running;
  }
  running = run([...new Set(ids)])
    .catch(() => ({ ok: false, problem: "failed" }))
    .finally(() => {
      running = null;
      notify();
    });
  notify();
  return running;
}

/** Test-only: forget every answer. */
export function _resetYoutube() {
  videos.clear();
  running = null;
}
