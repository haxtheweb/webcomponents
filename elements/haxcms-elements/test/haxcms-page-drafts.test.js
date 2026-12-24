import { expect, waitUntil } from "@open-wc/testing";
import {
  pageDraftKey,
  comparablePageHTML,
  startPageDraft,
  stopPageDraft,
  flushPageDraft,
  markPageDraftSaved,
  markPageDraftUnsaved,
  pageDraftSending,
  keepBodyOnReread,
  pageDraftReread,
  readPageDraft,
  clearPageDraft,
  listSitePageDrafts,
  clearAllPageDrafts,
  pageDraftsToResume,
  isBlankPageHTML,
  pageDraftDiffers,
} from "../lib/core/utils/HAXCMSPageDrafts.js";
import { saveUnsavedWork } from "@haxtheweb/utils/lib/data-loss-trap.js";

// Unsaved page edits kept in this browser (haxtheweb/issues#1306).

// stands in for hax-body: light DOM content, an undo history that says
// whether anything changed, and the stack-changed event it fires
function fakeBody(html = "<p>saved</p>") {
  const body = globalThis.document.createElement("div");
  // eslint-disable-next-line haxtheweb-html/unsanitized-html-sink -- static test markup
  body.innerHTML = html;
  body.changes = 0;
  body.undoStack = { canUndo: () => body.changes > 0 };
  body.edit = (next) => {
    // eslint-disable-next-line haxtheweb-html/unsanitized-html-sink -- static test markup
    body.innerHTML = next;
    body.changes++;
    body.dispatchEvent(new CustomEvent("stack-changed"));
  };
  globalThis.document.body.appendChild(body);
  return body;
}

const item = {
  id: "item-1",
  title: "Lesson 1",
  slug: "lesson-1",
  metadata: { updated: 100 },
};

describe("HAXCMSPageDrafts", () => {
  let body;
  afterEach(async () => {
    stopPageDraft();
    await clearAllPageDrafts();
    if (body) {
      body.remove();
      body = null;
    }
  });

  it("keys drafts by site and page", () => {
    expect(pageDraftKey("my site", "a|b")).to.equal(
      "haxcms-page|my%20site|a%7Cb",
    );
  });

  it("ignores editor-only attributes when comparing", () => {
    expect(
      comparablePageHTML(
        '<p data-hax-active="" contenteditable="true">x</p><img draggable>',
      ),
    ).to.equal("<p>x</p><img>");
  });

  it("ignores what opening Page details or a picture arriving writes (haxtheweb/issues#3559 S99, S100)", () => {
    expect(
      comparablePageHTML(
        '<page-break title="A" entity-type="page" link-target="_self"></page-break><self-check image-loaded="">x</self-check>',
      ),
    ).to.equal(
      comparablePageHTML(
        '<page-break title="A"></page-break><self-check>x</self-check>',
      ),
    );
    // another choice is an edit
    expect(
      comparablePageHTML(
        '<page-break title="A" link-target="_blank"></page-break>',
      ),
    ).to.not.equal(comparablePageHTML('<page-break title="A"></page-break>'));
  });

  it("keeps nothing when the undo history changed but the page did not", async () => {
    // selecting blocks or opening a tool can add undo history; the page as
    // it opened counts as saved (haxtheweb/issues#3466)
    body = fakeBody("<p>saved</p>");
    startPageDraft({ siteName: "site", item, body, idleMs: 20 });
    body.edit('<p data-hax-active="" data-hax-keyboard-focus="">saved</p>');
    await flushPageDraft();
    expect(await readPageDraft("site", "item-1")).to.equal(null);
  });

  it("says whether the page differs from what was saved, whatever the undo history holds", () => {
    // opening a page adds undo history while the editor draws it: "Leave
    // site?" asks from the content instead (haxtheweb/issues#3540)
    expect(pageDraftDiffers()).to.equal(null);
    body = fakeBody("<p>saved</p>");
    startPageDraft({ siteName: "site", item, body, idleMs: 100000 });
    body.edit('<p data-hax-active="" contenteditable="true">saved</p>');
    expect(pageDraftDiffers()).to.equal(false);
    body.edit("<p>saved and more</p>");
    expect(pageDraftDiffers()).to.equal(true);
    stopPageDraft();
    expect(pageDraftDiffers()).to.equal(null);
  });

  it("keeps nothing for a new page that is still blank (haxtheweb/issues#3508)", async () => {
    // a new page opens empty and the editor adds its blank paragraph:
    // that is not an edit anyone made
    body = fakeBody("");
    startPageDraft({ siteName: "site", item, body, idleMs: 20 });
    body.edit('<p data-hax-empty=""></p>');
    await flushPageDraft();
    expect(await readPageDraft("site", "item-1")).to.equal(null);
  });

  it("still keeps what was typed on a new page", async () => {
    body = fakeBody("");
    startPageDraft({ siteName: "site", item, body, idleMs: 20 });
    body.edit("<p>first words</p>");
    await flushPageDraft();
    const draft = await readPageDraft("site", "item-1");
    expect(draft && draft.value).to.equal("<p>first words</p>");
  });

  it("tells a blank page from one with something on it", () => {
    expect(isBlankPageHTML("")).to.be.true;
    expect(isBlankPageHTML('<p data-hax-empty=""></p>')).to.be.true;
    expect(isBlankPageHTML("<p><br></p><p>&nbsp;</p>")).to.be.true;
    expect(isBlankPageHTML("<p>hi</p>")).to.be.false;
    expect(isBlankPageHTML('<img src="a.jpg">')).to.be.false;
    expect(isBlankPageHTML("<video-player></video-player>")).to.be.false;
  });

  it("keeps a copy after an edit goes quiet", async () => {
    body = fakeBody();
    startPageDraft({ siteName: "site", item, body, idleMs: 20 });
    body.edit("<p>edited</p>");
    await waitUntil(
      async () => (await readPageDraft("site", "item-1")) !== null,
      "draft kept",
    );
    const draft = await readPageDraft("site", "item-1");
    expect(draft.value).to.equal("<p>edited</p>");
    expect(draft.meta.title).to.equal("Lesson 1");
    expect(draft.meta.itemId).to.equal("item-1");
    expect(draft.meta.updated).to.equal(100);
  });

  it("keeps nothing when nothing changed", async () => {
    body = fakeBody();
    startPageDraft({ siteName: "site", item, body, idleMs: 100000 });
    // a selection change fires no stack-changed and leaves canUndo false
    body.firstElementChild.setAttribute("data-hax-active", "");
    expect(await flushPageDraft()).to.be.false;
    expect(await readPageDraft("site", "item-1")).to.equal(null);
  });

  it("drops the copy when every change is undone", async () => {
    body = fakeBody();
    startPageDraft({ siteName: "site", item, body, idleMs: 100000 });
    body.edit("<p>edited</p>");
    await flushPageDraft();
    expect(await readPageDraft("site", "item-1")).to.not.equal(null);
    // undoing every change puts the page back as it was saved
    // eslint-disable-next-line haxtheweb-html/unsanitized-html-sink -- static test markup
    body.innerHTML = "<p>saved</p>";
    body.changes = 0;
    body.dispatchEvent(new CustomEvent("stack-changed"));
    await flushPageDraft();
    expect(await readPageDraft("site", "item-1")).to.equal(null);
  });

  it("keeps a copy when Save is pressed before the typing reaches the undo history (haxtheweb/issues#3508)", async () => {
    body = fakeBody();
    startPageDraft({ siteName: "site", item, body, idleMs: 100000 });
    // typed, but the undo history has not counted it yet
    // eslint-disable-next-line haxtheweb-html/unsanitized-html-sink -- static test markup
    body.innerHTML = "<p>saved and typed</p>";
    expect(body.undoStack.canUndo()).to.be.false;
    // the copy taken as the save goes out
    await flushPageDraft();
    const draft = await readPageDraft("site", "item-1");
    expect(draft && draft.value).to.equal("<p>saved and typed</p>");
  });

  it("compares pages without what the editor and the render add", () => {
    const editing =
      '<page-break title="T" resource="#a1" is-logged-in="" element-visible="" data-hax-ray=""></page-break>' +
      '<p data-hax-layout="true" data-hax-grid="true" data-hax-ray="Paragraph" role="textbox" aria-label="Paragraph, editing" data-rte-editing-name="">Text</p>';
    const reopened =
      '<page-break title="T" resource="#b2" element-visible="" data-hax-ray=""></page-break>' +
      '<p data-hax-layout="true" data-hax-ray="Paragraph">Text</p>';
    expect(comparablePageHTML(editing)).to.equal(comparablePageHTML(reopened));
    // what a person changes still counts
    expect(comparablePageHTML(editing)).to.not.equal(
      comparablePageHTML(editing.replace(">Text<", ">Text, edited<")),
    );
    expect(
      comparablePageHTML('<page-break title="T"></page-break>'),
    ).to.not.equal(comparablePageHTML('<page-break title="T2"></page-break>'));
    // an author's own role and aria-label are kept
    expect(
      comparablePageHTML('<div role="note" aria-label="Aside">x</div>'),
    ).to.equal('<div role="note" aria-label="Aside">x</div>');
  });

  it("drops the copy on save and does not copy the saved page again", async () => {
    body = fakeBody();
    startPageDraft({ siteName: "site", item, body, idleMs: 100000 });
    body.edit("<p>edited</p>");
    await flushPageDraft();
    await markPageDraftSaved("site", "item-1");
    expect(await readPageDraft("site", "item-1")).to.equal(null);
    // still editing; the undo history still has steps, but the body is
    // what was saved, apart from a selection attribute
    body.firstElementChild.setAttribute("data-hax-active", "");
    body.dispatchEvent(new CustomEvent("stack-changed"));
    await flushPageDraft();
    expect(await readPageDraft("site", "item-1")).to.equal(null);
    // a later edit is kept again
    body.edit("<p>edited again</p>");
    await flushPageDraft();
    expect((await readPageDraft("site", "item-1")).value).to.equal(
      "<p>edited again</p>",
    );
  });

  it("what is typed while a save is on its way stays unsaved", async () => {
    body = fakeBody();
    startPageDraft({ siteName: "site", item, body, idleMs: 100000 });
    body.edit("<p>sent</p>");
    const sent = pageDraftSending();
    body.edit("<p>sent and typed since</p>");
    await markPageDraftSaved("site", "item-1", sent);
    expect(pageDraftDiffers()).to.equal(true);
    expect((await readPageDraft("site", "item-1")).value).to.equal(
      "<p>sent and typed since</p>",
    );
    body.edit("<p>sent</p>");
    expect(pageDraftDiffers()).to.equal(false);
  });

  it("a save that failed leaves the page it was opened with unsaved", async () => {
    // opened again while the save was going out, with what was being saved
    body = fakeBody("<p>never stored</p>");
    startPageDraft({ siteName: "site", item, body, idleMs: 100000 });
    expect(pageDraftDiffers()).to.equal(false);
    expect(markPageDraftUnsaved("site", "another-page")).to.equal(false);
    expect(pageDraftDiffers()).to.equal(false);
    expect(markPageDraftUnsaved("site", "item-1")).to.equal(true);
    expect(pageDraftDiffers()).to.equal(true);
    await waitUntil(
      async () => (await readPageDraft("site", "item-1")) !== null,
      "a copy is kept again",
    );
    // reading the page again does not turn it into the saved one
    expect(
      keepBodyOnReread(body, "<p>old</p>", "<p>never stored</p>"),
    ).to.equal(true);
    expect(body.textContent).to.equal("never stored");
    expect(pageDraftDiffers()).to.equal(true);
    // the next save that lands settles it
    await markPageDraftSaved("site", "item-1", pageDraftSending());
    expect(pageDraftDiffers()).to.equal(false);
  });

  it("a save that lands after the page was opened again marks nothing typed since as saved", async () => {
    body = fakeBody();
    startPageDraft({ siteName: "site", item, body, idleMs: 100000 });
    body.edit("<p>sent</p>");
    const sent = pageDraftSending();
    stopPageDraft();
    startPageDraft({ siteName: "site", item, body, idleMs: 100000 });
    body.edit("<p>sent and typed since</p>");
    await markPageDraftSaved("site", "item-1", sent);
    expect(pageDraftDiffers()).to.equal(true);
  });

  it("stops listening once stopped, keeping the copy it has", async () => {
    body = fakeBody();
    startPageDraft({ siteName: "site", item, body, idleMs: 100000 });
    body.edit("<p>edited</p>");
    await flushPageDraft();
    stopPageDraft();
    body.edit("<p>after stop</p>");
    expect(await flushPageDraft()).to.be.false;
    expect((await readPageDraft("site", "item-1")).value).to.equal(
      "<p>edited</p>",
    );
  });

  it("keeps a draft for each page edited, one after another", async () => {
    // one hax-body shows every page: editing a second page must not drop
    // or overwrite the copy kept for the first
    body = fakeBody("<p>page one</p>");
    startPageDraft({ siteName: "site", item, body, idleMs: 100000 });
    body.edit("<p>page one edited</p>");
    await flushPageDraft();
    const second = { id: "item-2", title: "Lesson 2", slug: "lesson-2" };
    // eslint-disable-next-line haxtheweb-html/unsanitized-html-sink -- static test markup
    body.innerHTML = "<p>page two</p>";
    body.changes = 0;
    startPageDraft({ siteName: "site", item: second, body, idleMs: 100000 });
    body.edit("<p>page two edited</p>");
    await flushPageDraft();
    const drafts = await listSitePageDrafts("site");
    expect(drafts.map((draft) => draft.meta.itemId).sort()).to.deep.equal([
      "item-1",
      "item-2",
    ]);
    expect((await readPageDraft("site", "item-1")).value).to.equal(
      "<p>page one edited</p>",
    );
    expect((await readPageDraft("site", "item-2")).value).to.equal(
      "<p>page two edited</p>",
    );
  });

  it("says which pages drafts can be resumed on", () => {
    const drafts = [
      { meta: { itemId: "b", title: "Old B" } },
      { meta: { itemId: "gone", title: "Deleted" } },
      { meta: { itemId: "a", title: "A" } },
      { meta: {} },
    ];
    const items = { a: { id: "a", title: "" }, b: { id: "b", title: "B" } };
    const findItem = (id) => items[id];
    // same order, the page's title as it is now, pages no longer there out
    expect(pageDraftsToResume(drafts, findItem)).to.deep.equal([
      { id: "b", title: "B" },
      { id: "a", title: "A" },
    ]);
    expect(pageDraftsToResume(drafts, findItem, "b")).to.deep.equal([
      { id: "a", title: "A" },
    ]);
    expect(pageDraftsToResume(null, findItem)).to.deep.equal([]);
  });

  it("lists one site's drafts and clears everything on log out", async () => {
    await saveUnsavedWork(pageDraftKey("site", "1"), "a", { itemId: "1" });
    await saveUnsavedWork(pageDraftKey("site", "2"), "b", { itemId: "2" });
    await saveUnsavedWork(pageDraftKey("other", "1"), "c", { itemId: "1" });
    expect(await listSitePageDrafts("site")).to.have.length(2);
    await clearPageDraft("site", "1");
    expect(await listSitePageDrafts("site")).to.have.length(1);
    await clearAllPageDrafts();
    expect(await listSitePageDrafts("site")).to.have.length(0);
    expect(await listSitePageDrafts("other")).to.have.length(0);
  });
});

// haxtheweb/issues#3559 S7: opening Page details asked to discard changes
describe("page-break settings when comparing", () => {
  const was =
    '<page-break title="T" item-id="i" published="" entity-type="page"></page-break><p>x</p>';

  afterEach(() => {
    delete globalThis.HAXCMS;
  });

  it("reads the same settings written another way as unchanged", () => {
    globalThis.HAXCMS = {
      requestAvailability: () => ({
        store: { userData: { userName: "me" } },
      }),
    };
    const opened =
      '<page-break item-id="i" title="T" tags="" author="me" published="published" entity-type="page"></page-break><p>x</p>';
    expect(comparablePageHTML(opened)).to.equal(comparablePageHTML(was));
  });

  it("still sees a setting that changed", () => {
    [
      was.replace(' published=""', ""),
      was.replace('title="T"', 'title="T2"'),
      was.replace('item-id="i"', 'item-id="i" locked="locked"'),
      was.replace('item-id="i"', 'item-id="i" tags="a"'),
      was.replace('item-id="i"', 'item-id="i" author="someone"'),
    ].forEach((now) => {
      expect(comparablePageHTML(now)).to.not.equal(comparablePageHTML(was));
    });
  });
});

describe("the page being edited is read again after a save", () => {
  const page = (settings, content) =>
    `<page-break item-id="item-1" ${settings}></page-break>${content}`;
  const before = page('slug="old" title="T"', "<p>one</p>");
  const after = page('slug="new" title="T" description="one"', "<p>one</p>");
  let body;
  const open = () => {
    body = fakeBody(before);
    startPageDraft({ siteName: "site", item, body, idleMs: 100000 });
  };
  afterEach(async () => {
    stopPageDraft();
    await clearAllPageDrafts();
    body.remove();
  });

  it("keeps what was typed and takes the settings the server changed", () => {
    open();
    body.querySelector("p").append(" and more");
    expect(keepBodyOnReread(body, after, before)).to.equal(true);
    expect(body.querySelector("p").textContent).to.equal("one and more");
    const pageBreak = body.querySelector("page-break");
    // the next save must not send the old address back
    expect(pageBreak.getAttribute("slug")).to.equal("new");
    expect(pageBreak.getAttribute("description")).to.equal("one");
    // only the typing is unsaved
    body.querySelector("p").textContent = "one";
    expect(pageDraftDiffers()).to.equal(false);
  });

  it("keeps a setting changed here since", () => {
    open();
    body.querySelector("page-break").setAttribute("slug", "mine");
    expect(keepBodyOnReread(body, after, before)).to.equal(true);
    expect(body.querySelector("page-break").getAttribute("slug")).to.equal(
      "mine",
    );
    expect(pageDraftDiffers()).to.equal(true);
  });

  it("imports other content when nothing was typed", () => {
    open();
    const other = page('slug="old" title="T"', "<p>two</p>");
    expect(keepBodyOnReread(body, other, before)).to.equal(false);
    // once it is in, it is the saved page
    body.edit(other);
    expect(pageDraftDiffers()).to.equal(true);
    pageDraftReread(body);
    expect(pageDraftDiffers()).to.equal(false);
  });

  it("imports when the body is not the page being kept", () => {
    open();
    expect(keepBodyOnReread(document.body, after, before)).to.equal(false);
    stopPageDraft();
    expect(keepBodyOnReread(body, after, before)).to.equal(false);
  });
});
