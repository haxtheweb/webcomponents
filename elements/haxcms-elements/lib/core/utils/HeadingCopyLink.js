/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 *
 * A "copy link" button on each heading of a page (WCAG 2.2 SC 2.1.1).
 *
 * Invariants:
 * - Copying a heading's link works by keyboard, touch and mouse, from one real
 *   button. The heading itself is not a click target: a click listener on it
 *   can't be reached by keyboard, and has a screen reader call it "clickable".
 * - The page's own markup is untouched. The button lives in a shadow root on
 *   the heading, so the heading's text, HTML and `h2 + p` styles are the same.
 * - The button is not part of the heading's name, or every entry in a screen
 *   reader's list of headings would end in it. The text sits in a heading of
 *   the same level inside the shadow root, and the host gives up its role.
 * - role="none" is only ever on a heading that has its button. The theme runs
 *   this again when headings are added, never in the editor, and pasting a
 *   copied heading takes the role off (normalizeClipboardHTML).
 * - Nothing moves when the button shows: it takes no space in the line.
 * - A hidden button never widens the page (WCAG 1.4.10): at rest it sits back
 *   over the end of the line, where it takes no clicks meant for the text.
 */
const BUTTON_AROUND =
  'a, button, summary, label, [role="button"], [role="tab"]';

const STYLES = `
  /* a mark with no width at the end of the last line, for the button to sit by */
  .end { position: relative; }
  button {
    position: absolute;
    inset-block-start: 50%;
    inset-inline-start: 0;
    transform: translateY(-50%);
    box-sizing: border-box;
    width: 24px;
    height: 24px;
    margin: 0;
    margin-inline-start: 4px;
    padding: 2px;
    border: 0;
    border-radius: var(--ddd-radius-xs, 4px);
    background: light-dark(
      var(--ddd-theme-default-white, #ffffff),
      var(--ddd-theme-default-coalyGray, #262626)
    );
    color: light-dark(
      var(--ddd-theme-default-coalyGray, #262626),
      var(--ddd-theme-default-white, #ffffff)
    );
    cursor: pointer;
    opacity: 0;
    pointer-events: none;
  }
  button.before { margin-inline-start: -24px; }
  svg { display: block; width: 100%; height: 100%; fill: currentColor; }
  :host(:hover) button, button:focus-visible { opacity: 1; pointer-events: auto; }
  button:focus-visible { outline: 2px solid currentColor; outline-offset: 1px; }
  @media print { button { display: none; } }
`;
// material "link", as in the HAX icon set
const ICON =
  "M3.9 12c0-1.71 1.39-3.1 3.1-3.1h4V7H7c-2.76 0-5 2.24-5 5s2.24 5 5 5h4v-1.9H7c-1.71 0-3.1-1.39-3.1-3.1zM8 13h8v-2H8v2zm9-6h-4v1.9h4c1.71 0 3.1 1.39 3.1 3.1s-1.39 3.1-3.1 3.1h-4V17h4c2.76 0 5-2.24 5-5s-2.24-5-5-5z";

let sheet = null;
function sharedSheet() {
  if (!sheet) {
    sheet = new CSSStyleSheet();
    sheet.replaceSync(STYLES);
  }
  return sheet;
}

// where a link to this heading goes: its own id, else its section's
export function headingLinkTarget(heading) {
  if (heading.id) {
    return heading;
  }
  return heading.parentNode && heading.parentNode.id
    ? heading.parentNode
    : null;
}

// a button can't go inside another control, slots included
function isInControl(heading) {
  let node = heading;
  while (node && node.nodeType) {
    if (node.nodeType === 1 && node.matches(BUTTON_AROUND)) {
      return true;
    }
    node = node.assignedSlot || node.parentNode || node.host;
  }
  return false;
}

// at the end of a full line the button would hang outside the heading, where
// the page may cut it off: pull it back over the end of the line
function keepInside(heading, button) {
  button.classList.remove("before");
  const box = heading.getBoundingClientRect();
  const { left, right } = button.getBoundingClientRect();
  if (left < box.left || right > box.right) {
    button.classList.add("before");
  }
}

// hidden again: back over the line, unless it is still focused or hovered
function rest(heading, button) {
  if (
    heading.shadowRoot.activeElement !== button &&
    !heading.matches(":hover")
  ) {
    button.classList.add("before");
  }
}

/**
 * Put the button on a heading, or refresh the one it has
 * @param {HTMLElement} heading h1 to h6 in the page's content
 * @param {string} label the button's name; {title} is the heading's text
 * @param {Function} copy called with the element the link goes to
 */
export function addHeadingCopyLink(heading, label, copy) {
  let button = heading.__copyLinkButton;
  if (!button) {
    if (heading.shadowRoot || !headingLinkTarget(heading)) {
      return;
    }
    // "none" with no button is a copy of a heading that had one: page-break
    // swaps headings to set their level and takes only the attributes along
    const role = heading.getAttribute("role");
    if ((role && role !== "none") || isInControl(heading)) {
      return;
    }
    const doc = heading.ownerDocument;
    const root = heading.attachShadow({ mode: "open" });
    root.adoptedStyleSheets = [sharedSheet()];
    const text = doc.createElement("span");
    text.setAttribute("role", "heading");
    text.setAttribute("aria-level", heading.localName[1]);
    text.append(doc.createElement("slot"));
    button = doc.createElement("button");
    button.type = "button";
    button.className = "before";
    const svg = doc.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    const path = doc.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("d", ICON);
    svg.append(path);
    button.append(svg);
    const end = doc.createElement("span");
    end.className = "end";
    // a word joiner: no width, and no line break between it and the text
    end.append("\u2060", button);
    root.append(text, end);
    heading.setAttribute("role", "none");
    heading.addEventListener("pointerenter", () => keepInside(heading, button));
    heading.addEventListener("pointerleave", () => rest(heading, button));
    button.addEventListener("focus", () => keepInside(heading, button));
    button.addEventListener("blur", () => rest(heading, button));
    heading.__copyLinkButton = button;
  }
  button.setAttribute(
    "aria-label",
    label.replace("{title}", heading.textContent.replace(/\s+/g, " ").trim()),
  );
  button.onclick = () => copy(headingLinkTarget(heading));
}
