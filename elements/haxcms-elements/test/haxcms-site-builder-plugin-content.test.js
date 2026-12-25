import { expect, waitUntil } from "@open-wc/testing";
import { runInAction } from "mobx";
import { store } from "../lib/core/haxcms-site-store.js";
import "../lib/core/haxcms-site-builder.js";

// haxtheweb/issues#3518: what plugins do to a page's content shows on every
// page change, and never reaches the editor
describe("haxcms-site-builder, content drawn by plugins", () => {
  const Builder = globalThis.customElements.get("haxcms-site-builder");
  let savedFetch;
  let saved;
  let meta;
  let asked;
  let answers;
  beforeEach(() => {
    savedFetch = globalThis.fetch;
    saved = { manifest: store.manifest, activeId: store.activeId };
    asked = [];
    answers = {};
    globalThis.fetch = async (url) => {
      const path = String(url).replace(globalThis.location.origin, "");
      asked.push(path);
      const key = Object.keys(answers).find((one) => path.includes(one));
      return key && answers[key] !== null
        ? new Response(answers[key], { status: 200 })
        : new Response("", { status: 404 });
    };
    meta = globalThis.document.createElement("meta");
    meta.name = "hax-plugin-content";
    meta.content = "x/api/v1/plugins/content.html?page={id}";
    globalThis.document.head.appendChild(meta);
    runInAction(() => {
      store.manifest = {
        id: "s",
        title: "S",
        metadata: { site: { name: "s" }, theme: {} },
        items: ["one", "two"].map((id, order) => ({
          id,
          title: id,
          slug: id,
          location: `pages/${id}/index.html`,
          order,
          parent: null,
          indent: 0,
          metadata: {},
        })),
      };
      store.activeId = "one";
    });
  });
  afterEach(() => {
    globalThis.fetch = savedFetch;
    meta.remove();
    runInAction(() => {
      store.activeId = saved.activeId;
      if (saved.manifest) {
        store.manifest = saved.manifest;
      }
    });
  });

  // the builder's own loading, with what it draws kept
  const builder = (extra = {}) => {
    const drawn = [];
    const stub = {
      outlineLocation: "/site/",
      activeItemLocation: "pages/one/index.html",
      _timeStamp: "",
      isLoggedIn: false,
      __warmPages: new Map(),
      _setThemeBusyState() {},
      display404Error() {
        drawn.push("404");
      },
      lastErrorChanged() {},
      _updateActiveItemContent: (html) => drawn.push(html),
      drawn,
      ...extra,
    };
    [
      "loadPageData",
      "_pluginContentUrl",
      "_pageBodyUrl",
      "_takeWarmPage",
      "_runPendingPageLoad",
      "_pageRequestKey",
      "_samePageRequest",
    ].forEach((name) => (stub[name] = Builder.prototype[name]));
    return stub;
  };

  it("draws what the plugins made of the page for a visitor", async () => {
    answers["content.html?page=one"] = "<p>marked</p>";
    const b = builder();
    await b.loadPageData();
    expect(b.drawn).to.deep.equal(["<p>marked</p>"]);
    expect(b.__contentDrawnByPlugins).to.equal(true);
    expect(asked).to.have.length(1);
  });

  it("reads the page's own file when there is no drawing", async () => {
    answers["pages/one/index.html"] = "<p>own</p>";
    const b = builder();
    await b.loadPageData();
    expect(b.drawn).to.deep.equal(["<p>own</p>"]);
    expect(b.__contentDrawnByPlugins).to.equal(false);
  });

  it("names nothing extra on a site without such a plugin", async () => {
    meta.remove();
    answers["pages/one/index.html"] = "<p>own</p>";
    const b = builder();
    await b.loadPageData();
    expect(asked).to.deep.equal(["/site/pages/one/index.html"]);
  });

  it("gives someone signed in the stored page only", async () => {
    answers["content.html"] = "<p>marked</p>";
    answers["pages/one/index.html"] = "<p>own</p>";
    const b = builder({ isLoggedIn: true });
    await b.loadPageData();
    expect(asked).to.deep.equal(["/site/pages/one/index.html"]);
    expect(b.drawn).to.deep.equal(["<p>own</p>"]);
  });

  it("drops a drawing that arrives after someone signed in", async () => {
    answers["content.html"] = "<p>marked</p>";
    answers["pages/one/index.html"] = "<p>own</p>";
    const b = builder();
    const loading = b.loadPageData();
    b.isLoggedIn = true;
    await loading;
    await waitUntil(() => b.drawn.length > 0);
    expect(b.drawn).to.deep.equal(["<p>own</p>"]);
  });

  it("opens the editor on the stored page, never on a drawing", async () => {
    answers["content.html"] = "<p>marked</p>";
    answers["pages/one/index.html"] = "<p>own</p>";
    const b = builder();
    await b.loadPageData();
    expect(b.drawn).to.deep.equal(["<p>marked</p>"]);
    // what the builder does when edit mode is asked for over a drawing
    const kept = Builder.prototype._editStoredPage.call(b, {
      newValue: true,
    });
    expect(kept).to.equal(null);
    const { editMode } = store;
    await waitUntil(() => store.editMode === true);
    expect(b.drawn.at(-1)).to.equal("<p>own</p>");
    store.editMode = editMode;
    // and with the stored page there, nothing is held up
    const change = { newValue: true };
    expect(Builder.prototype._editStoredPage.call(b, change)).to.equal(change);
  });

  it("only follows an address on this site's own origin", () => {
    const b = builder();
    meta.content = "https://evil.example/{id}";
    expect(b._pluginContentUrl("one")).to.equal("");
    meta.content = "x/api/v1/plugins/content.html?page={id}";
    expect(b._pluginContentUrl("a b&c")).to.contain("page=a%20b%26c");
  });
});
