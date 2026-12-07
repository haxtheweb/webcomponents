import { fixture, expect, html, waitUntil } from "@open-wc/testing";
import "../lib/core/haxcms-site-editor-ui.js";
import { store } from "../lib/core/haxcms-site-store.js";
import {
  startPageDraft,
  stopPageDraft,
  readPageDraft,
  clearAllPageDrafts,
} from "../lib/core/utils/HAXCMSPageDrafts.js";

// Pressing Save leaves edit mode and then sends the save. The copy of the
// edits kept in this browser has to be taken before edit mode goes off:
// after that the page is no longer watched, so a save pressed within
// seconds of the last change failed with nothing kept
// (haxtheweb/issues#1306).
describe("haxcms-site-editor-ui keeps unsaved edits when Save is pressed", () => {
  let el;
  let body;
  let savedEditMode;

  beforeEach(async () => {
    savedEditMode = store.editMode;
    el = await fixture(html`<haxcms-site-editor-ui></haxcms-site-editor-ui>`);
    await el.updateComplete;
    await clearAllPageDrafts();
    // stands in for hax-body: content, an undo history, stack-changed
    body = globalThis.document.createElement("div");
    body.textContent = "saved";
    body.undoStack = { canUndo: () => true };
    globalThis.document.body.appendChild(body);
  });

  afterEach(async () => {
    stopPageDraft();
    await clearAllPageDrafts();
    body.remove();
    el.editMode = false;
    store.editMode = savedEditMode;
  });

  it("takes the copy before edit mode goes off", async () => {
    el.editMode = true;
    await el.updateComplete;
    // a long idle time: only pressing Save can take this copy
    startPageDraft({
      siteName: "site",
      item: { id: "item-1", title: "Lesson 1" },
      body,
      idleMs: 100000,
    });
    body.textContent = "edited";
    body.dispatchEvent(new CustomEvent("stack-changed"));
    expect(await readPageDraft("site", "item-1")).to.equal(null);
    el._toggleEditMode();
    expect(el.editMode).to.equal(false);
    // what the editor does once edit mode is off
    stopPageDraft();
    await waitUntil(
      async () => (await readPageDraft("site", "item-1")) !== null,
      "copy kept",
    );
    expect((await readPageDraft("site", "item-1")).value).to.equal("edited");
  });

  it("takes no copy when edit mode is being entered", async () => {
    startPageDraft({
      siteName: "site",
      item: { id: "item-1", title: "Lesson 1" },
      body,
      idleMs: 100000,
    });
    body.textContent = "edited";
    body.dispatchEvent(new CustomEvent("stack-changed"));
    el.editMode = false;
    el._toggleEditMode();
    expect(el.editMode).to.equal(true);
    stopPageDraft();
    expect(await readPageDraft("site", "item-1")).to.equal(null);
  });
});
