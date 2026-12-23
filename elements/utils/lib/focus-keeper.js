/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 *
 * Focus keeper: puts keyboard focus back when the control holding it goes
 * away (WCAG 2.4.3, haxtheweb/issues#3559 S16).
 *
 * Saving, deleting, archiving and closing a menu all redraw or remove the
 * control that was just pressed. The browser then drops focus to <body>, and
 * the next Tab starts from the top of the page. Rather than each screen
 * handling each of its buttons, one watcher per window remembers where focus
 * was after the last key or pointer press. If focus is on <body> later, and
 * nobody pressed anything in between, it goes to, in order:
 *
 *  1. the same control, once it can take focus again (a button that was only
 *     disabled while its request ran)
 *  2. the control that replaced it in the nearest container still on screen
 *  3. that container's heading, or the first control in it
 *  4. a last resort the page registers (the Edit button)
 *
 * A screen that places focus itself is left alone: this only acts when
 * nothing else did. So is code that focuses a control nobody pressed and then
 * calls blur() on it: that focus was let go on purpose, not lost.
 */

const CHECK_EVERY = 150;
// a control that is only busy gets this long to come back on its own
const GRACE = 600;
// and a redrawn screen gets this long to bring its replacement
const SETTLE = 1500;
// how long after a press a late answer from the server can still move things
const WATCH_FOR = 30000;

const FOCUSABLE =
  'a[href],button,input:not([type="hidden"]),select,textarea,summary,[tabindex]:not([tabindex="-1"])';

const PAGE_LEVEL = "haxcms-site-builder,haxcms-site-editor-ui,app-hax,main";

/** the element that really has focus, through open shadow roots */
export function deepActiveElement() {
  let el = globalThis.document.activeElement;
  while (el && el.shadowRoot && el.shadowRoot.activeElement) {
    el = el.shadowRoot.activeElement;
  }
  return el;
}

function isLost(el) {
  return (
    !el ||
    el === globalThis.document.body ||
    el === globalThis.document.documentElement
  );
}

function isVisible(el) {
  return !!(
    el &&
    el.isConnected &&
    el.getClientRects().length > 0 &&
    globalThis.getComputedStyle(el).visibility !== "hidden"
  );
}

function canFocus(el) {
  return (
    isVisible(el) &&
    !el.disabled &&
    !el.closest("[inert]") &&
    el.getAttribute("aria-hidden") !== "true"
  );
}

/** an element and its ancestors, out through shadow roots */
function chainOf(el) {
  const chain = [];
  let node = el;
  while (node && node !== globalThis.document.body) {
    if (node.nodeType === 1) {
      chain.push(node);
    }
    node =
      node.assignedSlot ||
      node.parentNode ||
      (node.nodeType === 11 ? node.host : null);
  }
  return chain;
}

/** what tells a redrawn control apart from its neighbours */
function identityOf(el) {
  const names = [
    "id",
    "data-testid",
    "data-action",
    "data-id",
    "data-key",
    "data-tag",
    "name",
    "value",
    "aria-label",
    "label",
  ];
  const parts = {};
  names.forEach((name) => {
    const value = el.getAttribute(name);
    if (value) {
      parts[name] = value;
    }
  });
  const text = String(el.textContent || "")
    .replace(/\s+/g, " ")
    .trim();
  return { tag: el.localName, parts, text: text.substring(0, 80) };
}

function isSame(el, identity) {
  if (el.localName !== identity.tag) {
    return false;
  }
  const mine = identityOf(el);
  const keys = Object.keys(identity.parts);
  if (keys.length) {
    return keys.every((key) => mine.parts[key] === identity.parts[key]);
  }
  return identity.text !== "" && mine.text === identity.text;
}

/** elements matching a test under root, open shadow roots included */
function findAll(root, test, found = [], limit = 400) {
  const nodes = root.shadowRoot ? [root.shadowRoot, root] : [root];
  nodes.forEach((scope) => {
    scope.querySelectorAll("*").forEach((el) => {
      if (found.length >= limit) {
        return;
      }
      if (test(el)) {
        found.push(el);
      }
      if (el.shadowRoot) {
        findAll(el, test, found, limit);
      }
    });
  });
  return found;
}

class FocusKeeper {
  constructor() {
    this.fallbacks = [];
    this.record = null;
    // what had focus before, newest first: a confirm that closes leaves
    // nothing of itself, and the screen it was asked from is where to go
    this.trail = [];
    this.timer = null;
    this._pressed = this._pressed.bind(this);
    this._check = this._check.bind(this);
    this._left = this._left.bind(this);
  }

  start() {
    ["pointerdown", "keydown"].forEach((type) =>
      globalThis.addEventListener(type, this._pressed, {
        capture: true,
        passive: true,
      }),
    );
    globalThis.addEventListener("focusout", this._left, true);
  }

  stop() {
    ["pointerdown", "keydown"].forEach((type) =>
      globalThis.removeEventListener(type, this._pressed, { capture: true }),
    );
    globalThis.removeEventListener("focusout", this._left, true);
    this._disarm();
  }

  /** a key or pointer press: where focus is now is where the person is */
  _pressed(e) {
    this._disarm();
    // remembered before the press is handled, since handling it may remove
    // the control: a pointer press moves focus to what was pressed
    const path = e.composedPath ? e.composedPath() : [];
    let el = deepActiveElement();
    if (e.type === "pointerdown") {
      el =
        path.find((n) => n && n.nodeType === 1 && n.matches(FOCUSABLE)) || null;
    }
    if (isLost(el) || this._isPageContent(el)) {
      return;
    }
    if (this.record && this.record.el !== el) {
      this.trail = [this.record].concat(this.trail).slice(0, 3);
    }
    this.record = {
      el,
      chain: chainOf(el),
      identity: identityOf(el),
      // Tab, Shift and typing do nothing to a control that would lose it focus
      pressed:
        e.type === "pointerdown" || ["Enter", " ", "Escape"].includes(e.key)
          ? el
          : null,
      at: Date.now(),
      lostAt: 0,
    };
    this.timer = globalThis.setInterval(this._check, CHECK_EVERY);
  }

  /**
   * Focus left a control for nowhere. Chromium also says so when the control
   * is removed, moved, disabled or hidden, so look again once that is done.
   */
  _left(e) {
    const record = this.record;
    const el = e.composedPath ? e.composedPath()[0] : e.target;
    if (
      !this.timer ||
      !record ||
      e.relatedTarget ||
      !el ||
      el.nodeType !== 1 ||
      el === record.pressed
    ) {
      return;
    }
    const chain = chainOf(el);
    const seen = [];
    const moves = new globalThis.MutationObserver((list) => seen.push(...list));
    chain.forEach((node) => {
      if (node.parentNode) {
        moves.observe(node.parentNode, { childList: true });
      }
    });
    globalThis.queueMicrotask(() => {
      const moved = seen
        .concat(moves.takeRecords())
        .some((m) => Array.from(m.removedNodes).some((n) => chain.includes(n)));
      moves.disconnect();
      if (
        !moved &&
        this.record === record &&
        isLost(deepActiveElement()) &&
        canFocus(el)
      ) {
        this._disarm();
      }
    });
  }

  /** the editor places the caret in the page's own content itself */
  _isPageContent(el) {
    return !!(el && el.closest && el.closest("hax-body,[contenteditable]"));
  }

  _disarm() {
    if (this.timer) {
      globalThis.clearInterval(this.timer);
    }
    this.timer = null;
  }

  _check() {
    const record = this.record;
    if (!record || Date.now() - record.at > WATCH_FOR) {
      this._disarm();
      return;
    }
    const now = deepActiveElement();
    if (!isLost(now) && isVisible(now)) {
      record.lostAt = 0;
      // focus moved on: follow it, so what is watched is where it is now
      if (now !== record.el) {
        if (this._isPageContent(now)) {
          this._disarm();
          return;
        }
        this.trail = [Object.assign({}, record)].concat(this.trail).slice(0, 3);
        record.el = now;
        record.chain = chainOf(now);
        record.identity = identityOf(now);
      }
      return;
    }
    if (globalThis.document.hasFocus && !globalThis.document.hasFocus()) {
      return;
    }
    if (!record.lostAt) {
      record.lostAt = Date.now();
    }
    if (canFocus(record.el) && this._focus(record.el)) {
      return;
    }
    const lostFor = Date.now() - record.lostAt;
    if (lostFor < GRACE) {
      return;
    }
    // a list drawn again from the server's answer may take a moment more to
    // bring the same control back; past that, whatever is nearest will do
    const target = this._nearest(record, lostFor > SETTLE);
    if (target) {
      this._focus(target);
    } else if (lostFor > SETTLE) {
      this._disarm();
    }
  }

  /**
   * The closest thing to the lost control that is still on screen.
   * @param {Object} record
   * @param {boolean} anything false: only the control that replaced it
   */
  _nearest(record, anything) {
    const records = [record].concat(this.trail);
    for (let i = 0; i < records.length; i++) {
      const target = this._near(records[i], anything);
      if (target) {
        return target;
      }
    }
    return anything ? this._fallback() : null;
  }

  _near(record, anything) {
    const near = [];
    for (let i = 1; i < record.chain.length; i++) {
      const container = record.chain[i];
      // the whole page is not "near" the control: use the fallback
      if (container.matches(PAGE_LEVEL)) {
        break;
      }
      if (isVisible(container)) {
        near.push(container);
      }
    }
    for (const container of near) {
      const same = findAll(
        container,
        (el) => isSame(el, record.identity) && canFocus(el),
      )[0];
      if (same) {
        return same;
      }
    }
    if (!anything) {
      return null;
    }
    for (const container of near) {
      // a dialog or section is named by its heading; anything smaller (a
      // toolbar, a menu's own element) is better served by its control
      const target =
        findAll(
          container,
          (el) => /^h[1-6]$/.test(el.localName) && isVisible(el),
        )[0] ||
        findAll(container, (el) => el.matches(FOCUSABLE) && canFocus(el))[0];
      if (target) {
        return target;
      }
    }
    return null;
  }

  _fallback() {
    for (let i = this.fallbacks.length - 1; i >= 0; i--) {
      const el = this.fallbacks[i]();
      if (!el) {
        continue;
      }
      const control = el.matches(FOCUSABLE)
        ? el
        : el.shadowRoot && el.shadowRoot.delegatesFocus
          ? el
          : findAll(el, (n) => n.matches(FOCUSABLE) && canFocus(n))[0] || el;
      if (canFocus(control)) {
        return control;
      }
    }
    return null;
  }

  _focus(el) {
    if (/^h[1-6]$/.test(el.localName) && !el.hasAttribute("tabindex")) {
      el.setAttribute("tabindex", "-1");
    }
    el.focus({ preventScroll: true });
    return !isLost(deepActiveElement());
  }
}

/**
 * Start keeping focus in this window (once, however many ask), and say where
 * it goes when nothing near the lost control is left.
 * @param {Function} [fallback] returns the element to use as a last resort
 * @returns {Function} call it to withdraw the fallback
 */
export function keepFocus(fallback) {
  if (!globalThis.HAXFocusKeeper) {
    globalThis.HAXFocusKeeper = new FocusKeeper();
    globalThis.HAXFocusKeeper.start();
  }
  const keeper = globalThis.HAXFocusKeeper;
  if (typeof fallback === "function") {
    keeper.fallbacks.push(fallback);
  }
  return () => {
    keeper.fallbacks = keeper.fallbacks.filter((f) => f !== fallback);
  };
}
