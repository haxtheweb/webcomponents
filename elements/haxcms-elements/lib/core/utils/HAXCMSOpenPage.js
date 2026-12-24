/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 *
 * Page content that arrives while that page is open in the editor: a save
 * being answered, the outline loading again. Importing it empties the
 * editor first, so it must never run over what someone is typing.
 */
import { sanitizeHTMLForImport } from "@haxtheweb/utils/lib/sanitize.js";
import { comparablePageHTML } from "./HAXCMSPageDrafts.js";

// drawn by the page-break itself, never part of the page's details
const RENDERED = new Set(["resource", "is-logged-in"]);

/**
 * Page HTML in two parts: what its page-break says (title, slug, status...)
 * and everything else, comparable with what an editor holds.
 * @param {string} html
 * @returns {{details: Object|null, text: string}}
 */
export function readPageContent(html = "") {
  const holder = globalThis.document.implementation
    .createHTMLDocument("")
    .createElement("div");
  holder.appendChild(sanitizeHTMLForImport(String(html)));
  const pageBreak = holder.querySelector("page-break");
  let details = null;
  if (pageBreak) {
    details = {};
    for (const { name, value } of pageBreak.attributes) {
      if (!RENDERED.has(name)) {
        details[name] = value;
      }
    }
    pageBreak.remove();
  }
  return { details, text: comparablePageHTML(holder.innerHTML).trim() };
}

/**
 * Give an open page's page-break the details that changed on the server,
 * leaving alone each one the person has changed here.
 * @param {Element} root holds the page (the editor, or an inert copy)
 * @param {Object} before details the page was opened with
 * @param {Object} after details that just arrived
 */
export function mergePageDetails(root, before, after) {
  const pageBreak = root && root.querySelector("page-break");
  if (!pageBreak || !before || !after) {
    return;
  }
  for (const name of new Set([...Object.keys(before), ...Object.keys(after)])) {
    const was = before[name] ?? "";
    const now = after[name] ?? null;
    if (was === (now ?? "") || (pageBreak.getAttribute(name) ?? "") !== was) {
      continue;
    }
    if (now === null) {
      pageBreak.removeAttribute(name);
    } else {
      pageBreak.setAttribute(name, now);
    }
  }
}

/**
 * Whether the open editor keeps what it holds when this content arrives.
 * @param {Object} options
 * @param {string} options.arrived text of the content that arrived
 * @param {string} options.opened text that arrived before it
 * @param {string} options.shown text the editor holds
 * @param {boolean} options.changed the person has unsaved edits
 */
export function keepsOpenPage({ arrived, opened, shown, changed }) {
  // the same content drawn again, what is on screen already, or an answer to
  // something older than what has been written since
  return arrived === opened || arrived === shown || changed;
}
