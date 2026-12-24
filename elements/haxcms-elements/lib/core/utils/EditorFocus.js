/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const selectionAt = (node) => {
  const root = node.getRootNode();
  return root.getSelection ? root.getSelection() : globalThis.getSelection();
};

/**
 * Whether the caret (or a selection) is inside a node. The editing area can
 * have focus without one, and typing then goes nowhere.
 * @param {Node} node
 * @returns {boolean}
 */
export function hasCaret(node) {
  const selection = selectionAt(node);
  return !!(
    selection &&
    selection.rangeCount &&
    selection.anchorNode &&
    node.contains(selection.anchorNode)
  );
}

/**
 * Put focus, and a caret, in the first block that can be typed in, once it
 * can take them (WCAG 2.4.3). While the page is drawn for editing the editor
 * is inert, and content read in anew replaces the block: focus() does nothing
 * then, or is undone a moment later, and typing would go nowhere. So this
 * tries until it has held for a while. It leaves someone who has gone
 * elsewhere alone.
 * @param {Function} getBody the hax-body, or null while there is none
 * @param {Function} lost whether focus is nowhere, and ours to set
 * @param {object} [options]
 * @param {number} [options.limit] ms to keep trying
 * @param {number} [options.hold] ms it has to last
 * @returns {Promise<boolean>} whether this put focus in a block
 */
export async function focusFirstBlock(
  getBody,
  lost,
  { limit = 4000, hold = 1000 } = {},
) {
  const start = Date.now();
  let since = start;
  let placed = false;
  while (Date.now() - start < limit) {
    if (lost()) {
      since = Date.now();
      const body = getBody();
      const block =
        body && body.querySelector(":scope > [contenteditable='true']");
      if (block) {
        block.focus({ preventScroll: true });
        if (!hasCaret(block)) {
          selectionAt(block).collapse(block, 0);
        }
        placed = !lost();
      }
    } else if (Date.now() - since >= hold) {
      return placed;
    }
    await wait(50);
  }
  return false;
}
