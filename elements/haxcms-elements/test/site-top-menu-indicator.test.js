// site-top-menu underlines the link for the active page, or for its nearest
// parent that is drawn. A page hidden from the menu (hideInMenu, or under a
// hidden top-level parent) has no drawn link, so no link is current and the
// indicator must not keep pointing at the previous page
// (haxtheweb/issues#3441).
import { fixture, expect, html, waitUntil } from "@open-wc/testing";
import { runInAction } from "mobx";
import { store } from "../lib/core/haxcms-site-store.js";
import "../lib/ui-components/navigation/site-top-menu.js";

function page(id, order, metadata = {}, parent = null) {
  return {
    id,
    title: id,
    slug: id,
    location: `pages/${id}/index.html`,
    parent,
    order,
    indent: parent ? 1 : 0,
    metadata,
  };
}

function manifest() {
  return {
    id: "top-menu-site",
    title: "Top menu site",
    metadata: { site: { name: "top-menu" } },
    items: [
      page("home", 0),
      page("visit", 1),
      page("details", 2, { hideInMenu: true }),
      page("hidden-parent", 3, { hideInMenu: true }),
      page("hidden-child", 4, {}, "hidden-parent"),
      page("visit-child", 5, { hideInMenu: true }, "visit"),
    ],
  };
}

const activeLinks = (el) =>
  Array.from(el.shadowRoot.querySelectorAll("a.link.active")).map(
    (a) => a.dataset.id,
  );
const indicatorShown = (el) =>
  el.shadowRoot.querySelector("#indicator").classList.contains("activated");

// the menu follows store.activeId, the same way a route change drives it
async function setActive(el, id) {
  runInAction(() => {
    store.activeId = id;
  });
  await waitUntil(() => el.activeId === id, `menu follows ${id}`);
  await el.updateComplete;
}

describe("site-top-menu indicator", () => {
  let saved;
  let el;
  beforeEach(async () => {
    saved = { manifest: store.manifest, activeId: store.activeId };
    runInAction(() => {
      store.manifest = manifest();
      store.activeId = "home";
    });
    el = await fixture(html`<site-top-menu></site-top-menu>`);
    await waitUntil(
      () => el.shadowRoot.querySelectorAll("a.link").length === 2,
      "top-level links are drawn",
    );
    // the menu starts following the store shortly after first paint
    await waitUntil(() => el.activeId === "home", "menu follows the store");
    await el.updateComplete;
  });
  afterEach(() => {
    runInAction(() => {
      store.manifest = saved.manifest;
      store.activeId = saved.activeId;
    });
  });

  it("draws only the pages shown in the menu", () => {
    const ids = Array.from(el.shadowRoot.querySelectorAll("a.link")).map(
      (a) => a.dataset.id,
    );
    expect(ids).to.deep.equal(["home", "visit"]);
  });

  it("marks the active page's link and shows the indicator", async () => {
    await setActive(el, "visit");
    expect(activeLinks(el)).to.deep.equal(["visit"]);
    expect(indicatorShown(el)).to.equal(true);
  });

  it("hides the indicator on a page hidden from the menu", async () => {
    await setActive(el, "visit");
    await setActive(el, "details");
    expect(activeLinks(el)).to.deep.equal([]);
    expect(indicatorShown(el)).to.equal(false);
  });

  it("hides the indicator under a hidden top-level parent", async () => {
    await setActive(el, "home");
    await setActive(el, "hidden-child");
    expect(activeLinks(el)).to.deep.equal([]);
    expect(indicatorShown(el)).to.equal(false);
  });

  it("still marks the drawn parent of a hidden child page", async () => {
    await setActive(el, "home");
    await setActive(el, "visit-child");
    expect(activeLinks(el)).to.deep.equal(["visit"]);
    expect(indicatorShown(el)).to.equal(true);
  });

  it("shows the indicator again when moving back to a drawn page", async () => {
    await setActive(el, "details");
    await setActive(el, "home");
    expect(activeLinks(el)).to.deep.equal(["home"]);
    expect(indicatorShown(el)).to.equal(true);
  });

  it("leaves one active link after fast changes", async () => {
    // no wait between changes: the previous link must be tracked at once,
    // not after the positioning timeout
    el._activeIdChanged("home");
    el._activeIdChanged("visit");
    el._activeIdChanged("home");
    expect(activeLinks(el)).to.deep.equal(["home"]);
    el._activeIdChanged("details");
    expect(activeLinks(el)).to.deep.equal([]);
    expect(indicatorShown(el)).to.equal(false);
  });
});
