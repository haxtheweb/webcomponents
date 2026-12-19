/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */

/**
 * The name an exported file is saved under: the site or page title with
 * the characters a file name can't hold on Windows, macOS or Linux taken
 * out, so every format of one export gets the same name
 * (haxtheweb/issues#3542 E8). "My site | Page one" becomes
 * "My site - Page one".
 * @param {string} name the site or page title
 * @param {string} fallback used when the title leaves nothing usable
 * @returns {string} a file name without an extension
 */
export function exportFileName(name, fallback = "export") {
  const clean = (value) =>
    String(value || "")
      // a title separator reads as a dash in a file name
      .replace(/[|/\\]/g, " - ")
      // Windows forbids these; control characters are never wanted
      // eslint-disable-next-line no-control-regex
      .replace(/[<>:"?*\u0000-\u001f\u007f]/g, "")
      .replace(/\s+/g, " ")
      .substring(0, 120);
  // no leading dots or dashes (hidden files), no trailing dots or spaces
  // (Windows); trimmed by index, not by an end-anchored pattern
  const trimEnds = (value) => {
    let start = 0;
    let end = value.length;
    while (start < end && " .-".indexOf(value.charAt(start)) !== -1) {
      start++;
    }
    while (end > start && " .".indexOf(value.charAt(end - 1)) !== -1) {
      end--;
    }
    return value.substring(start, end);
  };
  let base = trimEnds(clean(name));
  // names Windows reserves for devices
  if (/^(con|prn|aux|nul|com[0-9]|lpt[0-9])$/i.test(base)) {
    base = `${base}-export`;
  }
  return base || trimEnds(clean(fallback)) || "export";
}
