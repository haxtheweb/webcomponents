import { fixture, expect, html, waitUntil } from "@open-wc/testing";
import { store } from "../lib/core/haxcms-site-store.js";
import "../lib/ui-components/active-item/site-active-title.js";

// haxtheweb/issues#3542 D6: while editing, the page heading follows the
// title as it is typed in Page details, also after the editor has put in
// a new page-break (loading the page's content replaces it)
describe("site-active-title follows the title while editing", () => {
  let savedHax;
  let body;
  beforeEach(() => {
    savedHax = globalThis.HaxStore;
    body = globalThis.document.createElement("div");
    globalThis.document.body.appendChild(body);
    globalThis.HaxStore = {
      requestAvailability: () => ({ activeHaxBody: body }),
    };
    store.manifest = {
      title: "Site",
      metadata: {},
      items: [{ id: "a", title: "Page A", slug: "a", metadata: {} }],
    };
    store.activeId = "a";
  });
  afterEach(() => {
    store.editMode = false;
    globalThis.HaxStore = savedHax;
    body.remove();
  });

  const changeTitle = (pageBreak, title) => {
    pageBreak.title = title;
    pageBreak.setAttribute("title", title);
    globalThis.dispatchEvent(
      new CustomEvent("page-break-change", { detail: { value: pageBreak } }),
    );
  };

  it("updates the heading from the page-break that is there now", async () => {
    const first = globalThis.document.createElement("page-break");
    body.appendChild(first);
    const el = await fixture(html`<site-active-title></site-active-title>`);
    await waitUntil(() => el.querySelector("h1"), "drawn");
    expect(el.querySelector("h1").textContent.trim()).to.equal("Page A");
    store.editMode = true;
    await waitUntil(() => el.editMode === true, "editing");
    await waitUntil(() => el.activateController, "listening");
    // the editor loads the content: a new page-break replaces the first
    const second = globalThis.document.createElement("page-break");
    first.replaceWith(second);
    changeTitle(second, "Page A, renamed");
    await waitUntil(
      () => el.querySelector("h1").textContent.trim() === "Page A, renamed",
      "heading follows the typed title",
    );
    // a page-break that is not this page's is ignored
    const other = globalThis.document.createElement("page-break");
    changeTitle(other, "Somewhere else");
    await el.updateComplete;
    expect(el.querySelector("h1").textContent.trim()).to.equal(
      "Page A, renamed",
    );
  });
});
