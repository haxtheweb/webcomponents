import { fixture, expect, html, waitUntil } from "@open-wc/testing";
import "../lib/core/ui/app-hax-user-menu.js";
import "../lib/core/haxcms-site-editor-ui.js";
import { store } from "../lib/core/haxcms-site-store.js";

describe("app-hax-user-menu heading", () => {
  it("shows only the label when no context is given", async () => {
    const el = await fixture(
      html`<app-hax-user-menu label="admin"></app-hax-user-menu>`,
    );
    const header = el.shadowRoot.querySelector(".menu-header");
    expect(header.classList.contains("context")).to.be.false;
    expect(header.textContent.trim()).to.equal("admin");
  });

  it("shows what you are doing, where, then who", async () => {
    const el = await fixture(
      html`<app-hax-user-menu
        label="admin"
        doing="Editing"
        where="Office of Digital Learning"
        shortcut="Ctrl⇧1"
      ></app-hax-user-menu>`,
    );
    const header = el.shadowRoot.querySelector(".menu-header.context");
    expect(header).to.exist;
    const lines = [...header.querySelectorAll(".context-lines > span")].map(
      (s) => s.textContent.trim(),
    );
    expect(lines).to.deep.equal([
      "Editing",
      "Office of Digital Learning",
      "admin",
    ]);
    const where = header.querySelector(".context-where");
    expect(where.getAttribute("title")).to.equal("Office of Digital Learning");
    expect(header.querySelector("kbd").textContent.trim()).to.equal("Ctrl⇧1");
  });
});

describe("haxcms-site-editor-ui user menu context", () => {
  let savedManifest;
  let savedEditMode;
  beforeEach(() => {
    savedManifest = store.manifest;
    savedEditMode = store.editMode;
  });
  afterEach(() => {
    store.manifest = savedManifest;
    store.editMode = savedEditMode;
  });

  it("names the site, says Viewing or Editing, and links back to My Workbench", async () => {
    store.manifest = {
      id: "t",
      title: "My Test Site",
      metadata: { platform: {}, theme: { variables: {} } },
      items: [],
    };
    const element = await fixture(
      html`<haxcms-site-editor-ui></haxcms-site-editor-ui>`,
    );
    const menu = element.shadowRoot.querySelector("#user-menu");
    await waitUntil(
      () => menu.where === "My Test Site",
      "site title reaches the menu",
    );
    expect(menu.doing).to.equal("Viewing");
    element.editMode = true;
    await element.updateComplete;
    expect(menu.doing).to.equal("Editing");
    const back = element.shadowRoot.querySelector('[part="mysitesbtn"]');
    expect(back.getAttribute("label")).to.equal("My Workbench");
    // a link to the workbench: the generic icon, not the Future Traveler
    expect(back.getAttribute("icon")).to.equal("hax:workbench");
  });
});

describe("app-hax-user-menu Escape", () => {
  it("closes on Escape when focus is outside the menu", async () => {
    // haxtheweb/issues#3542 C8: open, then Escape with focus on the page
    const el = await fixture(html`<app-hax-user-menu></app-hax-user-menu>`);
    el.isOpen = true;
    await el.updateComplete;
    globalThis.document.body.dispatchEvent(
      new KeyboardEvent("keydown", {
        key: "Escape",
        bubbles: true,
        composed: true,
      }),
    );
    await el.updateComplete;
    expect(el.isOpen).to.equal(false);
  });

  // haxtheweb/issues#3542 E3: open over a dialog, Escape closed neither;
  // now the menu takes it first and the dialog stays open
  it("takes Escape before a dialog under it", async () => {
    const host = await fixture(
      html`<div>
        <app-hax-user-menu></app-hax-user-menu>
        <div id="dialog" tabindex="-1">dialog</div>
      </div>`,
    );
    const el = host.querySelector("app-hax-user-menu");
    const dialog = host.querySelector("#dialog");
    let dialogSawEscape = false;
    dialog.addEventListener("keydown", (e) => {
      if (e.key === "Escape") dialogSawEscape = true;
    });
    el.isOpen = true;
    await el.updateComplete;
    dialog.dispatchEvent(
      new KeyboardEvent("keydown", {
        key: "Escape",
        bubbles: true,
        composed: true,
        cancelable: true,
      }),
    );
    await el.updateComplete;
    expect(el.isOpen).to.equal(false);
    expect(dialogSawEscape).to.equal(false);
  });
});

describe("app-hax-user-menu focus return", () => {
  // Escape from an item put focus on the page body: the toggle is a
  // component whose button sits in its shadow root (WCAG 2.4.3)
  it("Escape inside the menu returns focus to the toggle's button", async () => {
    const el = await fixture(
      html`<app-hax-user-menu>
        <div slot="menuButton">
          <app-hax-user-menu-toggle
            aria-label="User menu"
          ></app-hax-user-menu-toggle>
        </div>
        <button slot="main-menu" id="item">Item</button>
      </app-hax-user-menu>`,
    );
    const toggle = el.querySelector("app-hax-user-menu-toggle");
    await toggle.updateComplete;
    el.isOpen = true;
    await el.updateComplete;
    const item = el.querySelector("#item");
    item.focus();
    item.dispatchEvent(
      new KeyboardEvent("keydown", {
        key: "Escape",
        bubbles: true,
        composed: true,
        cancelable: true,
      }),
    );
    await el.updateComplete;
    expect(el.isOpen).to.equal(false);
    const inner = toggle.shadowRoot.querySelector("button");
    expect(inner).to.exist;
    expect(toggle.shadowRoot.activeElement).to.equal(inner);
  });
});
