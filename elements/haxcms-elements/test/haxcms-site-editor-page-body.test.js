// Page content goes into the page's own HAX body, never into a region's:
// while a region is open in place (haxtheweb/issues#3408) HAX's active body
// is one of the region's, and page content that loads then (going to
// another page, closing a dialog) must not replace the region's content.
import { expect } from "@open-wc/testing";
import { toJS } from "mobx";
import { HAXStore } from "@haxtheweb/hax-body/lib/hax-store.js";
import { HAXCMSSiteEditor } from "../lib/core/haxcms-site-editor.js";
import { store } from "../lib/core/haxcms-site-store.js";

function fakeBody(name) {
  return {
    name,
    imported: [],
    importContent(html) {
      this.imported.push(html);
    },
  };
}

// a stand-in for the editor: its h-a-x holds the page's hax-body
function editorWith(pageBody) {
  return {
    querySelector: (sel) =>
      sel === "h-a-x" && pageBody
        ? { shadowRoot: { querySelector: () => pageBody } }
        : null,
    pageHaxBody: HAXCMSSiteEditor.prototype.pageHaxBody,
    _bodyChanged: HAXCMSSiteEditor.prototype._bodyChanged,
    _readPageIntoBody: HAXCMSSiteEditor.prototype._readPageIntoBody,
  };
}

describe("haxcms-site-editor page content", () => {
  let saved;
  beforeEach(() => {
    saved = {
      active: HAXStore.activeHaxBody,
      regionEditing: store.regionEditing,
    };
  });
  afterEach(() => {
    HAXStore.activeHaxBody = saved.active;
    store.regionEditing = saved.regionEditing;
  });

  it("goes into the page's body while a region's body is active", () => {
    const page = fakeBody("page");
    const region = fakeBody("region");
    HAXStore.activeHaxBody = region;
    store.regionEditing = "footerPrimary";
    const editor = editorWith(page);
    editor._bodyChanged({ detail: "<p>About page</p>" });
    expect(page.imported).to.deep.equal(["<p>About page</p>"]);
    expect(toJS(HAXStore.activeHaxBody.imported)).to.deep.equal([]);
  });

  it("goes nowhere while a region is open and the page has no body of its own", () => {
    const region = fakeBody("region");
    HAXStore.activeHaxBody = region;
    store.regionEditing = "footerPrimary";
    editorWith(null)._bodyChanged({ detail: "<p>About page</p>" });
    expect(toJS(HAXStore.activeHaxBody.imported)).to.deep.equal([]);
  });

  it("with no region open, goes where it always has", () => {
    HAXStore.activeHaxBody = fakeBody("active");
    // the store may keep its own copy of what it is given: read it back
    const active = HAXStore.activeHaxBody;
    store.regionEditing = null;
    editorWith(null)._bodyChanged({ detail: "<p>Home</p>" });
    expect(toJS(active.imported)).to.deep.equal(["<p>Home</p>"]);
  });
});
