import { expect } from "@open-wc/testing";
import { store } from "../lib/core/haxcms-site-store.js";
import "../lib/core/haxcms-site-builder.js";
import "../lib/core/haxcms-site-editor.js";
import { drawnRegions } from "../lib/core/utils/site-regions.js";

// haxtheweb/issues#3559
const proto = (tag) => globalThis.customElements.get(tag).prototype;

describe("what the page shows while a save is on its way (S58)", () => {
  let editMode;
  let activeId;
  let manifest;
  const host = () => ({
    __pageContent: "<p>Old</p>",
    __pageContentOwner: "a",
    drawn: [],
    _updateActiveItemContent(html) {
      this.drawn.push(html);
      this.__pageContent = html;
    },
  });
  const say = (el, detail) =>
    proto("haxcms-site-builder")._pageSaving.call(el, { detail });

  beforeEach(() => {
    ({ editMode, activeId, manifest } = store);
    store.manifest = { items: [{ id: "a", slug: "a", metadata: {} }] };
    store.activeId = "a";
    store.editMode = false;
  });
  afterEach(() => {
    store.editMode = editMode;
    store.activeId = activeId;
    store.manifest = manifest;
  });

  it("shows the page as written, without its page-break", () => {
    const el = host();
    say(el, {
      itemId: "a",
      html: '<page-break item-id="a"></page-break><p>New</p>',
    });
    expect(el.drawn).to.deep.equal(["<p>New</p>"]);
  });

  it("leaves out what a second page-break makes a page of its own", () => {
    const el = host();
    say(el, {
      itemId: "a",
      html: '<page-break></page-break><p>One</p><page-break title="B"></page-break><p>Two</p>',
    });
    expect(el.drawn).to.deep.equal(["<p>One</p>"]);
  });

  it("draws it before the browser can paint the old text (S83)", async () => {
    const builder = proto("haxcms-site-builder");
    const el = host();
    let waited;
    el._updateActiveItemContent = function () {
      waited = builder._whenThemeReady.call(this, {
        localName: "div",
        hasUpdated: true,
      });
    };
    say(el, { itemId: "a", html: "<p>New</p>" });
    let task = false;
    setTimeout(() => {
      task = true;
    }, 0);
    await waited;
    expect(task).to.equal(false);
    // only for the save: other content keeps its wait
    expect(el.__drawWithoutWait).to.equal(false);
  });

  it("puts the saved page back when the save fails", () => {
    const el = host();
    say(el, { itemId: "a", html: "<p>New</p>" });
    say(el, { itemId: "a", failed: true });
    expect(el.drawn).to.deep.equal(["<p>New</p>", "<p>Old</p>"]);
  });

  it("does nothing for a page that is not the one showing", () => {
    const el = host();
    say(el, { itemId: "b", html: "<p>New</p>" });
    say(el, { itemId: "a", failed: true });
    expect(el.drawn).to.deep.equal([]);
  });
});

describe("what a page operation says it did (S69)", () => {
  it("names each move", () => {
    const t = {
      pageMovedUp: "up",
      pageMovedDown: "down",
      pageMovedIn: "in",
      pageMovedOut: "out",
      pageMoved: "moved",
      pageDetailsSaved: "details",
    };
    const say = (operation) =>
      proto("haxcms-site-editor")._nodeDetailMessage.call({ t }, { operation });
    expect(
      ["moveUp", "moveDown", "indent", "outdent", "setParent", "setTitle"].map(
        say,
      ),
    ).to.deep.equal(["up", "down", "in", "out", "moved", "details"]);
  });
});

describe("regions that hold something (S36)", () => {
  it("can leave out the empty ones", () => {
    const full = globalThis.document.createElement("site-region");
    const bare = globalThis.document.createElement("site-region");
    full.setAttribute("name", "footerPrimary");
    bare.setAttribute("name", "header");
    full.empty = false;
    bare.empty = true;
    globalThis.document.body.append(full, bare);
    const names = drawnRegions();
    const filled = drawnRegions(null, (el) => !el.empty);
    full.remove();
    bare.remove();
    expect([...names].sort()).to.deep.equal(["footerPrimary", "header"]);
    expect([...filled]).to.deep.equal(["footerPrimary"]);
  });
});
