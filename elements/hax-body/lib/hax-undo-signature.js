/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */

// the editor's own marks: a save strips them (HAXStore.nodeToContent)
const EDITOR_ATTRIBUTE = /^(?:data-hax-|data-rte-)/;
const EDITOR_NAMES = new Set([
  "contenteditable",
  "draggable",
  "element-visible",
  "is-logged-in",
  // the level a heading had when it was opened, for the style picker
  "data-original-level",
  // a block with a picture says when it has arrived
  "image-loaded",
]);

/**
 * What the editor's content says, without the marks the editor puts on it:
 * selecting a block or drawing it again moves those marks, and is not a step
 * to undo (haxtheweb/issues#3559 S47).
 * @param {string} content the editor's innerHTML
 * @returns {string} the same for two states that differ only in marks
 */
export function undoSignature(content) {
  // an inert parsed document: nothing in it runs or loads
  const doc = new globalThis.DOMParser().parseFromString(
    `<body>${content}</body>`,
    "text/html",
  );
  doc.body.querySelectorAll("*").forEach((el) => {
    if (el.hasAttribute("data-rte-editing-name")) {
      // the text editor names the block being edited
      el.removeAttribute("aria-label");
      if (el.getAttribute("role") === "textbox") {
        el.removeAttribute("role");
      }
    }
    // a page-break's linked-data id is new on every render
    if (el.localName === "page-break") {
      el.removeAttribute("resource");
    }
    const kept = Array.from(el.attributes)
      .map((attr) => [attr.name, attr.value])
      .sort((a, b) => (a[0] < b[0] ? -1 : 1));
    kept.forEach(([name]) => el.removeAttribute(name));
    kept.forEach(([name, value]) => {
      if (!EDITOR_ATTRIBUTE.test(name) && !EDITOR_NAMES.has(name)) {
        el.setAttribute(name, value);
      }
    });
  });
  return doc.body.innerHTML;
}
