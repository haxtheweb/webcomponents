import { expect } from "@open-wc/testing";
import { HAXCMSSiteEditorUI } from "../lib/core/haxcms-site-editor-ui.js";
import { HAXStore } from "@haxtheweb/hax-body/lib/hax-store.js";
import { store } from "../lib/core/haxcms-site-store.js";

// haxtheweb/issues#3542 D1: leaving edit mode by Cancel / Discard drops
// the selected block, so the tray stops offering its Configure form
describe("haxcms-site-editor-ui discard", () => {
  it("unselects the active block when editing is cancelled", () => {
    const sound = store.playSound;
    store.playSound = () => {};
    const p = document.createElement("p");
    document.body.appendChild(p);
    HAXStore.activeNode = p;
    const events = [];
    const ui = {
      editMode: true,
      dispatchEvent: (e) => events.push(e.type),
    };
    try {
      HAXCMSSiteEditorUI.prototype._cancelEditing.call(ui, null);
    } finally {
      store.playSound = sound;
      p.remove();
    }
    expect(HAXStore.activeNode).to.equal(null);
    expect(ui.editMode).to.equal(false);
    expect(events).to.deep.equal(["hax-cancel"]);
  });
});

// haxtheweb/issues#3542 E3: the house's quick links dropped over an open
// dialog when the pointer passed over the bar
describe("haxcms-site-editor-ui hover menus", () => {
  const enter = (ui) => {
    const target = document.createElement("div");
    target.setAttribute("data-menu", "site");
    const timers = [];
    const realTimeout = globalThis.setTimeout;
    globalThis.setTimeout = (fn) => {
      timers.push(fn);
      return 0;
    };
    try {
      HAXCMSSiteEditorUI.prototype._menuPointerEnter.call(ui, {
        pointerType: "mouse",
        currentTarget: target,
      });
    } finally {
      globalThis.setTimeout = realTimeout;
    }
    timers.forEach((fn) => fn());
  };
  const bar = () => ({
    editMode: false,
    adminDocked: false,
    siteMenuOpen: false,
    userMenuOpen: false,
    __menuHoverTimers: {},
  });

  it("opens on hover with nothing else open", () => {
    const ui = bar();
    enter(ui);
    expect(ui.siteMenuOpen).to.equal(true);
  });

  it("does not open on hover over the docked admin dialog", () => {
    const ui = bar();
    ui.adminDocked = true;
    enter(ui);
    expect(ui.siteMenuOpen).to.equal(false);
  });

  // haxtheweb/issues#3546: hover, then click before the hover delay ran.
  // The click opened Site Settings and the menu then opened over it.
  it("does not open when a dialog opened before the hover delay ran", () => {
    const ui = bar();
    const target = document.createElement("div");
    target.setAttribute("data-menu", "site");
    const timers = [];
    const realTimeout = globalThis.setTimeout;
    globalThis.setTimeout = (fn) => {
      timers.push(fn);
      return 0;
    };
    try {
      HAXCMSSiteEditorUI.prototype._menuPointerEnter.call(ui, {
        pointerType: "mouse",
        currentTarget: target,
      });
    } finally {
      globalThis.setTimeout = realTimeout;
    }
    // the click lands and docks the admin dialog, then the delay runs
    ui.adminDocked = true;
    timers.forEach((fn) => fn());
    expect(ui.siteMenuOpen).to.equal(false);
  });

  it("does not open on hover while a modal is open", () => {
    const real = globalThis.SimpleModal;
    globalThis.SimpleModal = { requestAvailability: () => ({ opened: true }) };
    try {
      const ui = bar();
      enter(ui);
      expect(ui.siteMenuOpen).to.equal(false);
    } finally {
      globalThis.SimpleModal = real;
    }
  });
});
