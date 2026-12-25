/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
/**
 * Page drafts: while a page is open in HAX, a copy of its unsaved edits is
 * kept in this browser (haxtheweb/issues#1306), so a save that never
 * reached the server, a refresh, a closed tab or a mistaken "discard"
 * can be undone by restoring the copy the next time the page is edited.
 *
 * The copy is taken about a second after the last change (and when the
 * tab is hidden or closing, and just before a save is sent). A change is
 * what the editor's undo history counts as one. A successful save drops
 * the copy, and so does undoing every change. Copies are per site and page,
 * kept for up to 7 days, and all of them are dropped on log out.
 *
 * Built on @haxtheweb/utils/lib/data-loss-trap.js; nothing here is HAX-body
 * specific beyond what read() looks at.
 */
import {
  watchUnsavedWork,
  saveUnsavedWork,
  readUnsavedWork,
  listUnsavedWork,
  clearUnsavedWork,
  clearUnsavedWorkWhere,
} from "@haxtheweb/utils/lib/data-loss-trap.js";

const PREFIX = "haxcms-page|";
/** quiet time after typing before a copy is taken */
const PAGE_DRAFT_IDLE_MS = 1000;
const part = (value) => encodeURIComponent(String(value ?? ""));

/** The draft key of one page of one site. */
export function pageDraftKey(siteName, itemId) {
  return `${PREFIX}${part(siteName)}|${part(itemId)}`;
}

// attributes HAX puts on content while editing that never reach a save;
// selection moves them around without changing the page
const EDITOR_ONLY_ATTRIBUTES =
  /\s(?:data-hax-active|data-hax-empty|data-hax-keyboard-focus|data-hax-link-pending|contenteditable|draggable)(?:="[^"]*")?/g;

// attributes that are never part of what a page saves: the editor's own
// (the save strips data-hax-*, data-rte-*, contenteditable and draggable,
// HAXStore.nodeToContent), and ones drawn fresh on every render
const NEVER_SAVED = /^(?:data-hax-|data-rte-)/;
const NEVER_SAVED_NAMES = new Set([
  "contenteditable",
  "draggable",
  "element-visible",
  // a block with a picture says when it has arrived
  "image-loaded",
]);
// what a page-break writes out when Page details opens it: each says what
// leaving it out says (haxtheweb/issues#3559 S99)
const PAGE_BREAK_DEFAULTS = { "entity-type": "page", "link-target": "_self" };
// a page-break's linked-data id is new on every render, and is-logged-in
// mirrors who is looking
const PAGE_BREAK_RENDERED = new Set(["resource", "is-logged-in"]);
// a page-break's on/off settings: published="" and published="published" both
// say yes, and opening Page details rewrites one as the other
const PAGE_BREAK_FLAGS = new Set([
  "published",
  "locked",
  "hide-in-menu",
  "hide-title",
  "override-pathauto",
]);

/** the signed-in person, as page-break reads it to fill in an empty author */
function currentUser() {
  const store =
    globalThis.HAXCMS && globalThis.HAXCMS.requestAvailability
      ? globalThis.HAXCMS.requestAvailability().store
      : null;
  return (store && store.userData && store.userData.userName) || "";
}

function stripNeverSaved(root) {
  root.querySelectorAll("*").forEach((el) => {
    // the text editor names the block being edited (a textbox); that name
    // and role are not the page's (HAXStore stripEditingName)
    if (el.hasAttribute("data-rte-editing-name")) {
      el.removeAttribute("aria-label");
      if (el.getAttribute("role") === "textbox") {
        el.removeAttribute("role");
      }
    }
    const pageBreak = el.localName === "page-break";
    Array.from(el.attributes).forEach((attr) => {
      if (
        NEVER_SAVED.test(attr.name) ||
        NEVER_SAVED_NAMES.has(attr.name) ||
        (pageBreak && PAGE_BREAK_RENDERED.has(attr.name))
      ) {
        el.removeAttribute(attr.name);
      } else if (pageBreak && PAGE_BREAK_FLAGS.has(attr.name)) {
        attr.value = "";
      } else if (
        pageBreak &&
        (attr.value === "" || PAGE_BREAK_DEFAULTS[attr.name] === attr.value)
      ) {
        // an empty setting, or one at its default, says what a missing one does
        el.removeAttribute(attr.name);
      }
    });
    if (pageBreak) {
      // opening Page details fills in an empty author with the person looking
      if (el.getAttribute("author") === currentUser()) {
        el.removeAttribute("author");
      }
      // the same settings in another order are the same page
      const settings = Array.from(el.attributes)
        .map((attr) => [attr.name, attr.value])
        .sort((a, b) => (a[0] < b[0] ? -1 : 1));
      settings.forEach(([name]) => el.removeAttribute(name));
      settings.forEach(([name, value]) => el.setAttribute(name, value));
    }
  });
}

/**
 * Body HTML with what the editor or the render adds, and a save never
 * keeps, taken out: selecting or focusing a block changes these, the page
 * does not.
 */
export function comparablePageHTML(html = "") {
  const value = String(html);
  if (typeof globalThis.DOMParser !== "function") {
    return value.replace(EDITOR_ONLY_ATTRIBUTES, "");
  }
  // an inert parsed document: nothing in it runs or loads
  const doc = new globalThis.DOMParser().parseFromString(
    `<body>${value}</body>`,
    "text/html",
  );
  if (!doc.body) {
    return value.replace(EDITOR_ONLY_ATTRIBUTES, "");
  }
  stripNeverSaved(doc.body);
  return doc.body.innerHTML;
}

// anything but empty text blocks: media, embeds, any custom element
const SUBSTANTIAL_TAG = /<(?!\/?(?:p|div|span|br|h[1-6])\b)[a-z][\w-]*/i;

/**
 * True when HTML holds nothing a person wrote: no text and nothing but
 * empty text blocks (the blank paragraph the editor puts on a new page).
 * Such a page has no edits worth keeping (haxtheweb/issues#3508).
 */
export function isBlankPageHTML(html = "") {
  const value = comparablePageHTML(html);
  if (SUBSTANTIAL_TAG.test(value)) {
    return false;
  }
  // an inert parsed document (scripts never run) gives the text a person
  // would see; entities like &nbsp; come back as text
  const doc = new globalThis.DOMParser().parseFromString(value, "text/html");
  // trim() treats a non-breaking space as whitespace too
  const text = doc.body ? doc.body.textContent : "";
  return text.trim() === "";
}

let active = null;

/**
 * Start keeping a draft of the page open in a HAX body. One page at a time:
 * starting a new one stops the last (without a final copy; flush first if
 * one is wanted).
 * @param {Object} options
 * @param {string} options.siteName
 * @param {Object} options.item the page (id, title, slug, metadata)
 * @param {HTMLElement} options.body the hax-body holding it
 * @param {number} [options.idleMs]
 */
export function startPageDraft({ siteName, item, body, idleMs } = {}) {
  stopPageDraft();
  if (!siteName || !item || !item.id || !body) {
    return null;
  }
  const key = pageDraftKey(siteName, item.id);
  const state = {
    key,
    body,
    // the page as last saved, as this body shows it: the page as it opened
    // until a save (markPageDraftSaved) moves it on. Selecting blocks or
    // opening a tool adds undo history without changing the page, and must
    // not leave a draft behind (haxtheweb/issues#3466)
    saved: comparablePageHTML(body.innerHTML || ""),
  };
  const read = async (force = false) => {
    const content = body.innerHTML || "";
    if (content.trim() === "") {
      return null;
    }
    // no change on the undo history (none made, or all undone). Typing
    // reaches the undo history a moment later, so a copy forced because a
    // save is going out goes by the page itself instead
    if (
      !force &&
      body.undoStack &&
      typeof body.undoStack.canUndo === "function" &&
      !body.undoStack.canUndo()
    ) {
      return null;
    }
    if (state.saved !== null && comparablePageHTML(content) === state.saved) {
      return null;
    }
    // a page that opened blank and is still blank (only the placeholder
    // paragraph the editor adds) has nothing to keep
    if (isBlankPageHTML(state.saved || "") && isBlankPageHTML(content)) {
      return null;
    }
    return {
      value: content,
      meta: {
        itemId: String(item.id),
        title: item.title || "",
        slug: item.slug || "",
        updated:
          item.metadata && typeof item.metadata.updated === "number"
            ? item.metadata.updated
            : null,
      },
    };
  };
  state.watcher = watchUnsavedWork(key, () => read(true), {
    idleMs: typeof idleMs === "number" ? idleMs : PAGE_DRAFT_IDLE_MS,
  });
  state.read = read;
  state.onChange = () => state.watcher.touch();
  // hax-body's undo history says when the content really changed
  body.addEventListener("stack-changed", state.onChange);
  // typing reaches the undo history a moment later: count it as it happens,
  // and take a copy soon after, since one started while the tab closes may
  // never land
  body.addEventListener("input", state.onChange);
  active = state;
  return key;
}

/** Stop keeping the open page's draft (a copy already kept stays). */
/**
 * Whether the page being edited differs from what was saved, read from
 * its content (editor-only attributes aside), or null when no page is
 * being kept. The undo history can't answer this: opening a page records
 * on it while the editor draws the content.
 * @returns {boolean|null}
 */
export function pageDraftDiffers() {
  if (!active) {
    return null;
  }
  const content = active.body.innerHTML || "";
  if (content.trim() === "") {
    return false;
  }
  return comparablePageHTML(content) !== active.saved;
}

export function stopPageDraft() {
  if (!active) {
    return;
  }
  active.body.removeEventListener("stack-changed", active.onChange);
  active.body.removeEventListener("input", active.onChange);
  active.watcher.stop();
  active = null;
}

/**
 * Take a copy of the open page now, if it differs from the page as last
 * saved (a page back as it was saved, or blank, drops the copy). Called
 * when a save is about to go out, the connection is lost or the session
 * ends: a save pressed right after typing used to find nothing on the undo
 * history yet, keep nothing, and lose the edits if that save never landed
 * (haxtheweb/issues#3508).
 */
export async function flushPageDraft() {
  if (!active) {
    return false;
  }
  const { key, read } = active;
  const snapshot = await read(true);
  if (!snapshot) {
    await clearUnsavedWork(key);
    return false;
  }
  return saveUnsavedWork(key, snapshot.value, snapshot.meta);
}

/**
 * The open page as a save is about to send it. Hand it to
 * markPageDraftSaved once that save lands: by then more may be typed.
 */
export function pageDraftSending() {
  return {
    page: active,
    html: active ? comparablePageHTML(active.body.innerHTML || "") : null,
  };
}

/**
 * A page was saved: drop its draft. When it is the page open in the body,
 * what was sent counts as saved, so staying in edit mode does not copy it
 * again. What was typed while the save was on its way was not sent: it stays
 * unsaved, and is copied.
 * @param {string} siteName
 * @param {string} itemId
 * @param {Object} [sent] pageDraftSending() from before the save. Without it
 *   what the body shows now counts as saved.
 */
export async function markPageDraftSaved(siteName, itemId, sent = null) {
  const key = pageDraftKey(siteName, itemId);
  const open = !!active && active.key === key;
  if (open && !sent) {
    active.saved = comparablePageHTML(active.body.innerHTML || "");
  } else if (open && sent.page === active) {
    active.saved = sent.html;
  }
  // otherwise the page was left and opened again since: it is measured from
  // what it opened with
  const cleared = await clearUnsavedWork(key);
  if (open && sent && pageDraftDiffers()) {
    await flushPageDraft();
  }
  return cleared;
}

/**
 * A save did not land and its page is already open again. It opened with
 * what was being saved, so that counts as unsaved too, not only what is
 * written from here.
 * @returns {boolean} whether that page is the one open
 */
export function markPageDraftUnsaved(siteName, itemId) {
  if (!active || active.key !== pageDraftKey(siteName, itemId)) {
    return false;
  }
  active.saved = null;
  // opening the page dropped the copy the save was sent with
  flushPageDraft();
  return true;
}

/** The page open in this body was put in it again as the server has it. */
export function pageDraftReread(body) {
  if (active && active.body === body) {
    active.saved = comparablePageHTML(body.innerHTML || "");
  }
}

// a page's HTML as its page-break's settings and everything else
function pageParts(html) {
  const doc = new globalThis.DOMParser().parseFromString(
    `<body>${comparablePageHTML(html || "")}</body>`,
    "text/html",
  );
  const pageBreak = doc.querySelector("page-break");
  const settings = new Map(
    pageBreak
      ? Array.from(pageBreak.attributes).map((attr) => [attr.name, attr.value])
      : [],
  );
  if (pageBreak) {
    pageBreak.remove();
  }
  return { settings, content: doc.body.innerHTML.trim() };
}

// settings the server changed, on an element that still has the old ones
function takeSettings(el, before, after) {
  new Set([...before.keys(), ...after.keys()]).forEach((name) => {
    const old = before.get(name);
    const now = after.get(name);
    if (old === now || (el.getAttribute(name) || "") !== (old || "")) {
      return;
    }
    if (now === undefined) {
      el.removeAttribute(name);
    } else {
      el.setAttribute(name, now);
    }
  });
}

/**
 * The page open for editing was read again from the server (after a save).
 * Putting it in the body again would wipe what was typed since, so when the
 * page has unsaved edits, or was read back with the same content, the body
 * stays and only takes the settings the server changed on the page itself (a
 * new address, a description it filled in). A setting changed here since is
 * kept too.
 * @param {HTMLElement} body
 * @param {string} html the page as read now
 * @param {string} before the page as it was last read
 * @returns {boolean} true when the body was kept; false: import it
 */
export function keepBodyOnReread(body, html, before) {
  if (!active || active.body !== body || !html || !before) {
    return false;
  }
  const next = pageParts(html);
  const last = pageParts(before);
  if (!pageDraftDiffers() && last.content !== next.content) {
    return false;
  }
  const pageBreak = body.querySelector("page-break");
  if (pageBreak) {
    takeSettings(pageBreak, last.settings, next.settings);
  }
  // nothing of it is saved (markPageDraftUnsaved): it all stays an edit
  if (active.saved === null) {
    return true;
  }
  // not an edit: the page as last saved has them too
  const saved = new globalThis.DOMParser().parseFromString(
    `<body>${active.saved}</body>`,
    "text/html",
  );
  const savedBreak = saved.querySelector("page-break");
  if (savedBreak) {
    takeSettings(savedBreak, last.settings, next.settings);
    active.saved = comparablePageHTML(saved.body.innerHTML);
  }
  return true;
}

/**
 * The person chose to throw away the open page's edits (Discard changes):
 * stop copying it and drop the copy, so the discarded text is not offered
 * again on the next visit.
 */
export async function discardPageDraft() {
  if (!active) {
    return false;
  }
  const { key } = active;
  stopPageDraft();
  await clearUnsavedWork(key);
  return true;
}

/** The draft kept for a page, or null. */
export function readPageDraft(siteName, itemId) {
  return readUnsavedWork(pageDraftKey(siteName, itemId));
}

/** Drop a page's draft. */
export function clearPageDraft(siteName, itemId) {
  return clearUnsavedWork(pageDraftKey(siteName, itemId));
}

/**
 * Keep a draft that was read earlier again (its question was never asked).
 * A copy kept since is newer work, and stays.
 * @param {string} siteName
 * @param {string} itemId
 * @param {Object} draft from readPageDraft()
 * @returns {Promise<boolean>} whether it was put back
 */
export async function keepPageDraftAgain(siteName, itemId, draft) {
  if (!draft || (await readPageDraft(siteName, itemId))) {
    return false;
  }
  return saveUnsavedWork(
    pageDraftKey(siteName, itemId),
    draft.value,
    draft.meta,
  );
}

/** Every draft kept for a site, newest first. */
export function listSitePageDrafts(siteName) {
  return listUnsavedWork(`${PREFIX}${part(siteName)}|`);
}

// how many pages with unsaved edits are offered at once
export const PAGE_DRAFT_RESUME_MAX = 5;

/**
 * The pages a list of drafts (listSitePageDrafts) can be resumed on, in the
 * same order: one { id, title } per draft whose page is still in the site.
 * The title is the page's as it is now.
 * @param {Array<Object>} drafts
 * @param {Function} findItem (id) => the site's item, or nothing
 * @param {string} [exceptId] a page to leave out
 */
export function pageDraftsToResume(drafts, findItem, exceptId = null) {
  const pages = [];
  (Array.isArray(drafts) ? drafts : []).forEach((draft) => {
    const id = draft && draft.meta ? draft.meta.itemId : null;
    if (!id || (exceptId !== null && String(exceptId) === String(id))) {
      return;
    }
    const item = findItem(id);
    if (item) {
      pages.push({
        id: String(id),
        title: item.title || draft.meta.title || "",
      });
    }
  });
  return pages;
}

/** Drop every page draft in this browser (log out). */
export function clearAllPageDrafts() {
  stopPageDraft();
  return clearUnsavedWorkWhere(PREFIX);
}
