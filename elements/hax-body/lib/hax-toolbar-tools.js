/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 *
 * The text editor toolbar's tools that a site can hide
 * (haxtheweb/issues#3574). The ids are saved in site.json, in
 * metadata.platform.hiddenButtons, so an id never changes and is never used
 * again for something else. What is saved is what is hidden, so a new tool
 * shows on every site.
 *
 * Hiding a tool only takes its button away: its keyboard shortcut and what
 * was already made with it keep working. Headings, lists and quotes are
 * blocks, which Site Settings › Blocks controls, so they are not here.
 */

// id -> [the toolbar's getter for its button, the block tag that also has to
// be allowed, whether the novice toolbar has it]
const TOOLS = {
  bold: ["boldButton", "", true],
  italic: ["italicButton", "", true],
  underline: ["underlineButton", "u", false],
  strikethrough: ["strikethroughButton", "", true],
  highlight: ["markButton", "mark", false],
  subscript: ["subscriptButton", "", false],
  superscript: ["superscriptButton", "", false],
  code: ["codeButton", "code", false],
  keyboardKey: ["kbdButton", "kbd", false],
  abbreviation: ["abbrButton", "", false],
  language: ["languageButton", "", false],
  removeFormat: ["removeFormatButton", "", false],
  link: ["linkButton", "a", true],
  symbol: ["symbolButton", "", false],
  emoji: ["emojiButton", "", false],
  icon: ["iconButton", "", false],
  alignment: ["alignmentPicker", "", false],
};

/** the tools in the order Site Settings › Editor lists them, by group */
export const TOOLBAR_TOOL_GROUPS = {
  text: [
    "bold",
    "italic",
    "underline",
    "strikethrough",
    "highlight",
    "subscript",
    "superscript",
    "code",
    "keyboardKey",
    "abbreviation",
    "language",
    "removeFormat",
  ],
  insert: ["link", "symbol", "emoji", "icon"],
  paragraph: ["alignment"],
};

/** The toolbar getter that has a tool's button. */
export function toolbarToolGetter(id) {
  return TOOLS[id][0];
}

/** The block tag a tool needs, or "" when it needs none. */
export function toolbarToolTag(id) {
  return TOOLS[id][1];
}

/** Whether a tool is in the toolbar of an audience ("novice" or "expert"). */
export function toolbarToolFor(id, audience) {
  return audience !== "novice" || TOOLS[id][2];
}
