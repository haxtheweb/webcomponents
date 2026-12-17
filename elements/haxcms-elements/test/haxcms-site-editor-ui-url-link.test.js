// Import from URL, "Insert as Simple Link": the link goes in inside a
// paragraph, in place of the empty paragraph the cursor sat in, never as a
// bare block-level <a> (haxtheweb/issues#3542 D15)
import { expect } from "@open-wc/testing";
import { HAXCMSSiteEditorUI } from "../lib/core/haxcms-site-editor-ui.js";
import { HAXStore } from "@haxtheweb/hax-body/lib/hax-store.js";

// what hax-body's haxInsert does for a plain paragraph: put it after the
// active node, with the given HTML
function fakeBody(html) {
  const body = globalThis.document.createElement("div");
  body.innerHTML = html;
  body.activeNode = body.querySelector("[data-active]");
  body.haxInsert = (tag, content) => {
    const node = globalThis.document.createElement(tag);
    node.innerHTML = content;
    const at = body.activeNode;
    if (at && at.parentNode) {
      at.after(node);
    } else {
      body.appendChild(node);
    }
    return node;
  };
  return body;
}

describe("haxcms-site-editor-ui URL links", () => {
  let saved;
  const insert = (url) =>
    HAXCMSSiteEditorUI.prototype._insertLinkParagraph.call({}, url);
  beforeEach(() => {
    saved = HAXStore.activeHaxBody;
  });
  afterEach(() => {
    HAXStore.activeHaxBody = saved;
  });

  it("replaces the empty paragraph with a paragraph holding the link", () => {
    const body = fakeBody(`<h2>Title</h2><p data-active></p>`);
    HAXStore.activeHaxBody = body;
    insert("https://example.com/a?b=1&c=2");
    expect(body.children.length).to.equal(2);
    const p = body.children[1];
    expect(p.tagName).to.equal("P");
    const a = p.querySelector("a");
    expect(a.getAttribute("href")).to.equal("https://example.com/a?b=1&c=2");
    expect(a.getAttribute("target")).to.equal("_blank");
    expect(a.getAttribute("rel")).to.equal("noopener");
    expect(a.textContent).to.equal("https://example.com/a?b=1&c=2");
    expect(body.querySelector(":scope > a")).to.equal(null);
  });

  it("keeps a paragraph that has text and adds the link after it", () => {
    const body = fakeBody(`<p data-active>Read this:</p>`);
    HAXStore.activeHaxBody = body;
    insert("https://example.com");
    expect(body.children.length).to.equal(2);
    expect(body.children[0].textContent).to.equal("Read this:");
    expect(body.children[1].querySelector("a")).to.not.equal(null);
  });

  it("puts in nothing for a javascript: address", () => {
    const body = fakeBody(`<p data-active></p>`);
    HAXStore.activeHaxBody = body;
    expect(insert("javascript:alert(1)")).to.equal(null);
    expect(body.innerHTML).to.equal(`<p data-active=""></p>`);
  });
});
