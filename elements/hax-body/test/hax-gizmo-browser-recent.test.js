import { fixture, expect, html, waitUntil } from "@open-wc/testing";
import "../lib/hax-gizmo-browser.js";
import { HAXStore } from "../lib/hax-store.js";

// haxtheweb/issues#3542 D2: Recent lists the block just inserted, first
describe("hax-gizmo-browser Recent", () => {
  let saved;
  let savedEdit;
  let savedAllows;
  beforeEach(() => {
    saved = HAXStore.recentGizmoList;
    savedEdit = HAXStore.editMode;
    savedAllows = HAXStore.platformAllows;
    HAXStore.platformAllows = () => true;
    HAXStore.editMode = true;
  });
  afterEach(() => {
    HAXStore.recentGizmoList = saved;
    HAXStore.editMode = savedEdit;
    HAXStore.platformAllows = savedAllows;
  });
  const g = (tag) => ({ tag, title: tag });
  const tags = (el) => el.recentGizmoList.map((x) => x.tag);

  it("puts a block used again first, even with more than five used", async () => {
    HAXStore.recentGizmoList = [];
    ["meme-maker", "play-list", "editable-table", "multiple-choice"].forEach(
      (t) => HAXStore.addRecentGizmo(g(t)),
    );
    ["iframe", "video-player"].forEach((t) => HAXStore.addRecentGizmo(g(t)));
    const el = await fixture(html`<hax-gizmo-browser></hax-gizmo-browser>`);
    await waitUntil(() => el.recentGizmoList.length === 5, "listed");
    expect(tags(el)).to.deep.equal([
      "video-player",
      "iframe",
      "multiple-choice",
      "editable-table",
      "play-list",
    ]);
    // inserting one already in the list brings it to the top
    HAXStore.addRecentGizmo(g("meme-maker"));
    await waitUntil(() => tags(el)[0] === "meme-maker", "moved up");
    HAXStore.addRecentGizmo(g("multiple-choice"));
    await waitUntil(() => tags(el)[0] === "multiple-choice", "moved up");
    expect(tags(el)).to.deep.equal([
      "multiple-choice",
      "meme-maker",
      "video-player",
      "iframe",
      "editable-table",
    ]);
  });

  it("keeps each block once, newest last, in the store", () => {
    HAXStore.recentGizmoList = [];
    HAXStore.addRecentGizmo(g("a-b"));
    HAXStore.addRecentGizmo(g("c-d"));
    HAXStore.addRecentGizmo(g("a-b"));
    HAXStore.addRecentGizmo(null);
    expect(HAXStore.recentGizmoList.map((x) => x.tag)).to.deep.equal([
      "c-d",
      "a-b",
    ]);
  });
});
