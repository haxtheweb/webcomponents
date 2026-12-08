/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 *
 * What a lesson holds, counted in the browser from the site's own files
 * (haxtheweb/issues#1135): its pages from the outline, then each page's
 * HTML for words, things to try, video, audio, playlists, images,
 * objectives and data tables, so a reader knows what they'll meet before
 * they start. No service is called, so it works on a static site.
 *
 * Media length comes from the media itself: video-player and audio-player
 * save it as media-duration (whole seconds) when the page is saved in the
 * editor. Media without one (an older page, a plain <video>, YouTube the
 * editor couldn't load) is counted as media of unknown length.
 *
 * Security: a page's HTML is parsed into an inert document (DOMParser) and
 * only read; nothing from it is put into the page or run.
 */
import { store } from "@haxtheweb/haxcms-elements/lib/core/haxcms-site-store.js";
import { toJS } from "mobx";

// a little under silent reading speed: lesson text is studied, not skimmed
export const WORDS_PER_MINUTE = 200;
// a thing to try (a question, a self check, a game) takes about a minute
// and a half
export const ACTIVITY_MINUTES = 1.5;
// things to engage with: every question type, self checks and reflections,
// flash cards and the learning games
const ACTIVITY =
  /^(multiple-choice|self-check|self-reflective-nudge|fill-in-the-blanks|flash-card-set|memory-match|concept-[a-z]+-game|[a-z-]+-question)$/;
const VIDEO = /^(video-player|a11y-media-player|video)$/;
const AUDIO = /^(audio-player|audio|inline-audio)$/;
const TABLE = /^(table|editable-table|lrn-table)$/;
// a player that saves its length on save
const PLAYER = "video-player, audio-player";

/** the site's pages in outline order */
export function outline() {
  const m = toJS(store.manifest);
  return m && m.items ? m.items.slice() : [];
}

/** a page and everything under it, in order */
export function pagesUnder(items, id) {
  const out = [];
  const walk = (parent) => {
    items
      .filter((i) => i.parent === parent)
      .sort((a, b) => a.order - b.order)
      .forEach((i) => {
        out.push(i);
        walk(i.id);
      });
  };
  const top = items.find((i) => i.id === id);
  if (top) {
    out.push(top);
    walk(id);
  }
  return out;
}

/**
 * The lesson a block belongs to: the page named by `lesson`, else the
 * page itself when it has pages under it (the block is on the lesson's own
 * page), else the page's parent (the block is on a page inside the lesson)
 */
export function lessonFor(items, active, lesson) {
  if (lesson) {
    return items.find((i) => i.id === lesson) || null;
  }
  if (!active) {
    return null;
  }
  if (items.some((i) => i.parent === active.id)) {
    return active;
  }
  return items.find((i) => i.id === active.parent) || active;
}

/** the next page at the lesson's own level: the next lesson */
export function nextLesson(items, lesson) {
  if (!lesson) {
    return null;
  }
  return (
    items
      .filter((i) => i.parent === lesson.parent && i.order > lesson.order)
      .sort((a, b) => a.order - b.order)[0] || null
  );
}

// a saved length in whole seconds, or 0 when there isn't one
function savedSeconds(el) {
  const n = Math.round(Number(el.getAttribute("media-duration")));
  return Number.isFinite(n) && n > 0 ? n : 0;
}

/** count what is on one page's HTML */
export function countPage(htmlText) {
  const doc = new globalThis.DOMParser().parseFromString(
    htmlText || "",
    "text/html",
  );
  doc.querySelectorAll("script, style, template").forEach((n) => n.remove());
  const c = {
    activities: 0,
    videos: 0,
    audio: 0,
    playlists: 0,
    dataTables: 0,
    videoSeconds: 0,
    audioSeconds: 0,
    // video, audio and playlists whose length isn't known
    videoUnknown: 0,
    audioUnknown: 0,
    playlistUnknown: 0,
  };
  doc.body.querySelectorAll("*").forEach((el) => {
    const tag = el.tagName.toLowerCase();
    const parent = el.parentElement;
    // a playlist counts once, not each clip in it
    const inPlaylist = !!(parent && parent.closest("media-playlist"));
    if (ACTIVITY.test(tag)) {
      c.activities++;
    } else if (tag === "media-playlist") {
      c.playlists++;
      // its length is known only when every clip in it has one
      const clips = [...el.querySelectorAll(PLAYER)];
      if (clips.length && clips.every(savedSeconds)) {
        clips.forEach((clip) => {
          if (clip.tagName.toLowerCase() === "audio-player") {
            c.audioSeconds += savedSeconds(clip);
          } else {
            c.videoSeconds += savedSeconds(clip);
          }
        });
      } else {
        c.playlistUnknown++;
      }
    } else if (
      VIDEO.test(tag) &&
      !inPlaylist &&
      !(parent && parent.closest("video-player, audio-player"))
    ) {
      c.videos++;
      const s = tag === "video-player" ? savedSeconds(el) : 0;
      if (s) {
        c.videoSeconds += s;
      } else {
        c.videoUnknown++;
      }
    } else if (
      AUDIO.test(tag) &&
      !inPlaylist &&
      !(parent && parent.closest("audio-player"))
    ) {
      c.audio++;
      const s = tag === "audio-player" ? savedSeconds(el) : 0;
      if (s) {
        c.audioSeconds += s;
      } else {
        c.audioUnknown++;
      }
    } else if (
      TABLE.test(tag) &&
      !(parent && parent.closest("editable-table, lrn-table"))
    ) {
      c.dataTables++;
    }
  });
  // objectives: each item of a learning-component of type objectives
  let objectives = 0;
  doc.body
    .querySelectorAll('learning-component[type="objectives"]')
    .forEach((lc) => {
      objectives += lc.querySelectorAll("li").length || 1;
    });
  c.objectives = objectives;
  c.words = ((doc.body.textContent || "").match(/\S+/g) || []).length;
  // a picture: a media-image once, a plain img not inside one
  c.images = [...doc.body.querySelectorAll("img, media-image")].filter(
    (el) =>
      el.tagName.toLowerCase() === "media-image" ||
      !el.parentElement.closest("media-image"),
  ).length;
  return c;
}

const KEYS = [
  "words",
  "activities",
  "videos",
  "audio",
  "playlists",
  "images",
  "objectives",
  "dataTables",
  "videoSeconds",
  "audioSeconds",
  "videoUnknown",
  "audioUnknown",
  "playlistUnknown",
];

/**
 * What a lesson holds: the counts of countPage over its pages, plus pages,
 * readingMinutes, activityMinutes, media (video, audio and playlists
 * together) and mediaUnknown (those whose length isn't known)
 * @param {object} lesson the lesson's outline item
 * @param {Array} items the site's outline
 * @param {Function} [read] reads a page's HTML from its location (tests)
 */
export async function lessonStats(lesson, items, read = readPage) {
  const pages = pagesUnder(items, lesson.id);
  const totals = { pages: pages.length };
  KEYS.forEach((k) => (totals[k] = 0));
  await Promise.all(
    pages.map(async (p) => {
      try {
        const c = countPage(await read(p.location));
        KEYS.forEach((k) => (totals[k] += c[k]));
      } catch {
        // a page that can't be read counts as empty
      }
    }),
  );
  totals.readingMinutes = Math.max(
    1,
    Math.ceil(totals.words / WORDS_PER_MINUTE),
  );
  totals.activityMinutes = Math.ceil(totals.activities * ACTIVITY_MINUTES);
  totals.media = totals.videos + totals.audio + totals.playlists;
  totals.mediaUnknown =
    totals.videoUnknown + totals.audioUnknown + totals.playlistUnknown;
  return totals;
}

// a page's HTML, from its location in the site
async function readPage(location) {
  const res = await fetch(new URL(location, globalThis.document.baseURI));
  return res.ok ? res.text() : "";
}

/**
 * Round an estimate the way people say it: to the minute under 10, then
 * to the nearest 5
 */
export function roundMinutes(minutes) {
  const m = minutes < 10 ? Math.ceil(minutes) : Math.round(minutes / 5) * 5;
  return Math.max(1, m);
}
