/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
// Capture helper (runs in the haxcms-elements demo page, never shipped):
// show the site title's in-place pencil and its name, as pointing at the
// title does, by focusing the pencil from the keyboard.
(() => {
  const deep = (root, sel, out = []) => {
    root.querySelectorAll(sel).forEach((n) => out.push(n));
    root.querySelectorAll("*").forEach((n) => {
      if (n.shadowRoot) {
        deep(n.shadowRoot, sel, out);
      }
    });
    return out;
  };
  const value =
    deep(document, "haxcms-in-place[available]").find(
      (el) => el.getAttribute("address") === "site:title",
    ) || deep(document, "haxcms-in-place[available]")[0];
  if (!value) {
    return;
  }
  value.scrollIntoView({ block: "center" });
  const chip = value.shadowRoot && value.shadowRoot.querySelector(".chip");
  if (chip) {
    chip.focus({ focusVisible: true });
  }
})();
