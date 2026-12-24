// A save (or the outline) answers while its page is open in the editor again:
// what the person has typed since must stay, and stay an unsaved edit
// (haxtheweb/issues#1306).
import { fixture, expect, html, waitUntil } from "@open-wc/testing";
import { HAXCMSSiteEditor } from "../lib/core/haxcms-site-editor.js";
import { store } from "../lib/core/haxcms-site-store.js";
import { HAXStore } from "@haxtheweb/hax-body/lib/hax-store.js";
import {
  startPageDraft,
  stopPageDraft,
  pageDraftDiffers,
  markPageDraftSaved,
  markPageDraftUnsaved,
  readPageDraft,
  clearAllPageDrafts,
} from "../lib/core/utils/HAXCMSPageDrafts.js";
import {
  readPageContent,
  mergePageDetails,
} from "../lib/core/utils/HAXCMSOpenPage.js";

const page = (text, title = "One", id = "item-1") =>
  `<page-break item-id="${id}" title="${title}" slug="one"></page-break><p>${text}</p>`;

// stands in for hax-body: imports finish when the test says so
function fakeBody() {
  const body = document.createElement("div");
  body.importing = false;
  body.imports = [];
  body._contentState = { getState: () => body.importing };
  body.undoStack = { canUndo: () => true };
  body.importContent = (content) => {
    body.imports.push(content);
    body.importing = true;
    body.innerHTML = "";
  };
  body.finish = () => {
    body.innerHTML = body.imports[body.imports.length - 1];
    body.importing = false;
    body.dispatchEvent(new CustomEvent("hax-body-content-ready"));
  };
  document.body.appendChild(body);
  return body;
}

describe("page content arriving while the page is being edited", () => {
  let el;
  let body;
  const words = () => body.querySelector("p").textContent;

  beforeEach(async () => {
    await clearAllPageDrafts();
    // the methods alone: a real editor follows the store's edit mode
    const proto = HAXCMSSiteEditor.prototype;
    el = { editMode: true };
    for (const name of [
      "_takePageContent",
      "_bodyImporting",
      "_extractPageBreakItemId",
      "_keptEditing",
    ]) {
      el[name] = proto[name];
    }
    body = fakeBody();
    el._takePageContent(body, page("Saved"), { entering: true });
    body.finish();
    startPageDraft({
      siteName: "site",
      item: { id: "item-1", title: "One" },
      body,
      idleMs: 100000,
    });
  });
  afterEach(async () => {
    stopPageDraft();
    await clearAllPageDrafts();
    body.remove();
  });

  it("keeps what was typed, and takes the server's page details", () => {
    body.querySelector("p").textContent = "Saved and more";
    el._takePageContent(body, page("Saved!", "Two"));
    expect(body.imports.length).to.equal(1);
    expect(words()).to.equal("Saved and more");
    const pageBreak = body.querySelector("page-break");
    expect(pageBreak.getAttribute("title")).to.equal("Two");
    expect(pageDraftDiffers()).to.equal(true);
  });

  it("keeps a page detail the person changed themselves", () => {
    body.querySelector("page-break").setAttribute("title", "Mine");
    el._takePageContent(body, page("Saved", "Two"));
    expect(body.querySelector("page-break").getAttribute("title")).to.equal(
      "Mine",
    );
  });

  it("does not draw the same page again under the caret", () => {
    const paragraph = body.querySelector("p");
    el._takePageContent(body, page("Saved"));
    el._takePageContent(body, page("Saved", "Two"));
    expect(body.imports.length).to.equal(1);
    expect(body.querySelector("p") === paragraph).to.equal(true);
    // details that came from the server are not an edit
    expect(pageDraftDiffers()).to.equal(false);
  });

  it("does not bring back the page as it was before the save", () => {
    // "keep editing": the old page is drawn once more before the new one
    body.querySelector("p").textContent = "Written";
    markPageDraftSaved("site", "item-1");
    el._takePageContent(body, page("Saved"));
    el._takePageContent(body, page("Written"));
    expect(body.imports.length).to.equal(1);
    expect(words()).to.equal("Written");
  });

  it("takes new content when nothing was changed here", () => {
    el._takePageContent(body, page("From elsewhere"));
    body.finish();
    expect(words()).to.equal("From elsewhere");
    expect(pageDraftDiffers()).to.equal(false);
  });

  it("takes content that arrives during an import once that is done", () => {
    el._takePageContent(body, page("First"));
    el._takePageContent(body, page("Second"));
    el._takePageContent(body, page("Third"));
    expect(body.imports.length).to.equal(2);
    body.finish();
    expect(body.imports.length).to.equal(3);
    body.finish();
    expect(words()).to.equal("Third");
  });

  it("another page always goes in, and so does edit mode starting", () => {
    body.querySelector("p").textContent = "Saved and more";
    el._takePageContent(body, page("About", "About", "item-2"));
    body.finish();
    expect(words()).to.equal("About");
    body.querySelector("p").textContent = "About and more";
    el._takePageContent(body, page("About", "About", "item-2"), {
      entering: true,
    });
    body.finish();
    expect(words()).to.equal("About");
  });

  it("a restored revision goes in over edits", () => {
    body.querySelector("p").textContent = "Saved and more";
    el.__replaceOpenPage = true;
    el._takePageContent(body, page("Older"));
    body.finish();
    expect(words()).to.equal("Older");
    // once: typing after it is safe again
    body.querySelector("p").textContent = "Older and more";
    el._takePageContent(body, page("Something else"));
    expect(words()).to.equal("Older and more");
  });

  it("outside edit mode content goes in as it always has", () => {
    el.editMode = false;
    body.querySelector("p").textContent = "Left behind";
    el._takePageContent(body, page("Saved"));
    body.finish();
    expect(words()).to.equal("Saved");
  });
});

describe("what a finished save counts as saved", () => {
  let body;
  const open = () =>
    startPageDraft({
      siteName: "site",
      item: { id: "item-1", title: "One" },
      body,
      idleMs: 100000,
    });
  beforeEach(async () => {
    await clearAllPageDrafts();
    body = fakeBody();
    body.innerHTML = "<p>Start</p>";
    open();
  });
  afterEach(async () => {
    stopPageDraft();
    await clearAllPageDrafts();
    body.remove();
  });

  it("what was sent, not what was typed while it was on its way", async () => {
    body.innerHTML = "<p>Sent</p>";
    const sent = { shown: body.innerHTML, at: Date.now() + 1 };
    body.innerHTML = "<p>Sent and more</p>";
    await markPageDraftSaved("site", "item-1", sent);
    expect(pageDraftDiffers()).to.equal(true);
    expect((await readPageDraft("site", "item-1")).value).to.include(
      "Sent and more",
    );
  });

  it("drops the copy when nothing more was typed", async () => {
    body.innerHTML = "<p>Sent</p>";
    await markPageDraftSaved("site", "item-1", {
      shown: body.innerHTML,
      at: Date.now() + 1,
    });
    expect(pageDraftDiffers()).to.equal(false);
    expect(await readPageDraft("site", "item-1")).to.equal(null);
  });

  it("a page opened again since then goes by how it opened", async () => {
    await markPageDraftSaved("site", "item-1", {
      shown: "<p>Drawn a little differently</p>",
      at: Date.now() - 5000,
    });
    expect(pageDraftDiffers()).to.equal(false);
  });

  it("nothing, when the save failed", () => {
    expect(pageDraftDiffers()).to.equal(false);
    markPageDraftUnsaved("site", "item-1");
    expect(pageDraftDiffers()).to.equal(true);
  });
});

describe("page details", () => {
  it("are read without what the page-break draws, and cleaned", () => {
    const { details, text } = readPageContent(
      '<page-break item-id="a" title="T" resource="#1" onclick="x()"></page-break><p>Hi</p>',
    );
    expect(details).to.deep.equal({ "item-id": "a", title: "T" });
    expect(text).to.equal("<p>Hi</p>");
  });

  it("a detail taken away on the server goes away here", () => {
    const root = document.createElement("div");
    root.innerHTML = '<page-break title="T" icon="x"></page-break>';
    mergePageDetails(root, { title: "T", icon: "x" }, { title: "T" });
    expect(root.firstChild.hasAttribute("icon")).to.equal(false);
  });
});

describe("haxcms-site-editor while editing", () => {
  it("the store's content goes through the same check", async () => {
    const saved = {
      editMode: store.editMode,
      body: HAXStore.activeHaxBody,
      content: store.activeItemContent,
    };
    await clearAllPageDrafts();
    store.editMode = false;
    await fixture(html`<haxcms-site-editor></haxcms-site-editor>`);
    try {
      await waitUntil(() => HAXStore.appStoreLoaded, "", { timeout: 5000 });
    } catch {
      // no app store in this run
    }
    const body = fakeBody();
    store.activeItemContent = page("Saved");
    HAXStore.activeHaxBody = body;
    store.editMode = true;
    await waitUntil(() => body.imports.length === 1);
    body.finish();
    startPageDraft({ siteName: "site", item: { id: "item-1" }, body });
    body.querySelector("p").textContent = "Saved and more";
    store.activeItemContent = page("Saved!", "Two");
    await waitUntil(
      () => body.querySelector("page-break").getAttribute("title") === "Two",
    );
    expect(body.imports.length).to.equal(1);
    expect(body.querySelector("p").textContent).to.equal("Saved and more");
    stopPageDraft();
    store.editMode = false;
    HAXStore.activeHaxBody = saved.body;
    store.activeItemContent = saved.content;
    store.editMode = saved.editMode;
    body.remove();
    await clearAllPageDrafts();
  });
});
