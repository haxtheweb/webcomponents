/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 *
 * Focus follows a page change (WCAG 2.2 SC 2.4.3) for HAXcms themes.
 *
 * Invariant: when someone follows a link to another page of the site, their
 * place on the page moves with them. The router swaps the page without a
 * reload, so left alone the browser keeps focus on the control they pressed:
 * after Next at the foot of a page, the next Tab carried on into the footer
 * and past the whole new page, and a screen reader said nothing about it.
 *
 * How: focus the new page's title, the h1, once it shows that title. A screen
 * reader then says the page's name, and Tab goes on into its content. A theme
 * with no such heading gets its first h1, else its main landmark.
 *
 * Focus is only ever taken from the control that was used, or from nowhere.
 * Any key press, pointer press or scroll, focus moved by something else, or
 * the editor opening ends it. A page made in the editor opens for editing, so
 * its title is left alone: focus there cut off "Page created". Someone using a
 * mouse sees no change: no focus ring and no scrolling.
 */
import { holds } from "./FocusNotObscured.js";

const CHECK_EVERY = 20;
// how long to wait for the heading to show the new title before settling for
// the best one there is
const TITLE_WAIT = 1000;
// how long the theme's own scroll to the top gets before a title that is still
// off screen is brought into view
const SCROLL_WAIT = 500;
// how long a theme may still redraw the heading after it took focus
const WATCH_FOR = 2000;

const words = (text) => (text || "").replace(/\s+/g, " ").trim();

const isShown = (el) =>
  el.isConnected &&
  el.getClientRects().length > 0 &&
  getComputedStyle(el).visibility !== "hidden" &&
  !el.closest('[aria-hidden="true"], [inert]');

// any part of it, so a title peeking in at the foot counts
function isOffScreen(el) {
  const { top, bottom } = el.getBoundingClientRect();
  return top < 0 || bottom > globalThis.innerHeight;
}

function deepActive() {
  let active = globalThis.document.activeElement;
  while (active && active.shadowRoot && active.shadowRoot.activeElement) {
    active = active.shadowRoot.activeElement;
  }
  return active;
}

const isNowhere = (el) =>
  !el ||
  !el.isConnected ||
  el === globalThis.document.body ||
  el === globalThis.document.documentElement;

// every h1 on show in an element, through shadow roots
function shownTitles(root, found = []) {
  for (const el of root.querySelectorAll("*")) {
    if (el.localName === "h1" && isShown(el)) {
      found.push(el);
    }
    if (el.shadowRoot) {
      shownTitles(el.shadowRoot, found);
    }
  }
  return found;
}

function focusWithoutTabStop(el) {
  if (!el.hasAttribute("tabindex")) {
    el.setAttribute("tabindex", "-1");
    el.addEventListener("blur", () => el.removeAttribute("tabindex"), {
      once: true,
    });
  }
  el.focus({ preventScroll: true });
}

/**
 * Move focus to the page that was just opened
 * @param {HTMLElement} theme the active theme
 * @param {Function} getTitle returns the active page's title
 * @param {Function} getFallback returns where to go in a theme with no h1
 * @param {Function} isOpeningEditor returns true while the page waits to be edited
 * @returns {Function} stops it
 */
export function focusNewPage(
  theme,
  getTitle,
  getFallback,
  isOpeningEditor = () => false,
) {
  const started = Date.now();
  const from = deepActive();
  const controller = new AbortController();
  let timer = null;
  let focused = null;
  const stop = () => {
    clearTimeout(timer);
    controller.abort();
  };
  if (!isNowhere(from) && !holds(theme, from)) {
    return stop;
  }
  const pick = (waited) => {
    const titles = [
      ...shownTitles(theme),
      ...(theme.shadowRoot ? shownTitles(theme.shadowRoot) : []),
    ];
    const title = words(getTitle());
    const named = titles.find((h1) => title && words(h1.textContent) === title);
    if (named || waited < TITLE_WAIT) {
      return named || null;
    }
    return titles[0] || getFallback();
  };
  const check = () => {
    const waited = Date.now() - started;
    const active = deepActive();
    if (
      !theme.isConnected ||
      theme.editMode ||
      waited > WATCH_FOR ||
      !(isNowhere(active) || active === from || active === focused)
    ) {
      stop();
      return;
    }
    if (isOpeningEditor()) {
      // editMode is next, and ends this
    } else if (!focused || isNowhere(active)) {
      const target = pick(waited);
      if (target) {
        focusWithoutTabStop(target);
        focused = target;
      }
    } else if (
      waited > SCROLL_WAIT &&
      focused.matches(":focus-visible") &&
      isOffScreen(focused)
    ) {
      focused.scrollIntoView({ block: "center", behavior: "instant" });
    }
    timer = setTimeout(check, CHECK_EVERY);
  };
  for (const type of ["keydown", "pointerdown", "wheel", "touchmove"]) {
    globalThis.addEventListener(type, stop, {
      capture: true,
      passive: true,
      signal: controller.signal,
    });
  }
  timer = setTimeout(check, 0);
  return stop;
}
