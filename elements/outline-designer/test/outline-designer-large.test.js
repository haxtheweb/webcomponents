import { fixture, expect, html, waitUntil } from "@open-wc/testing";
import "../outline-designer.js";

// thousands of pages (haxtheweb/issues#3261): what a row needs to know about
// its page is looked up instead of searched for, and rows away from the view
// draw only their title until they come near it. Neither may change what the
// outline says or saves.

function outline(units, lessons, subs = 0) {
  const items = [];
  const add = (id, parent, indent, order) =>
    items.push({
      id,
      title: `Page ${id}`,
      slug: id,
      location: `pages/${id}/index.html`,
      order,
      parent,
      indent,
      contents: "<p>x</p>",
      metadata: {},
    });
  for (let u = 0; u < units; u++) {
    add(`u${u}`, null, 0, u);
    for (let l = 0; l < lessons; l++) {
      add(`u${u}l${l}`, `u${u}`, 1, l);
      for (let s = 0; s < subs; s++) {
        add(`u${u}l${l}s${s}`, `u${u}l${l}`, 2, s);
      }
    }
  }
  return items;
}

const scroller = (items) => html`
  <div style="height: 500px; display: flex; flex-direction: column">
    <outline-designer
      style="flex: 1 1 auto; min-height: 0; overflow: auto"
      motion-profile="keyboard"
      reduced-motion="reduce"
      .items="${items}"
    ></outline-designer>
  </div>
`;
const row = (el, id) =>
  el.shadowRoot.querySelector(`li.item[data-item-id="${id}"]`);
const waiting = (li) => li.hasAttribute("data-row-pending");

async function large(items = outline(20, 20)) {
  const wrap = await fixture(scroller(items));
  const el = wrap.querySelector("outline-designer");
  await waitUntil(
    () => el.shadowRoot.querySelectorAll("li.item").length === items.length,
  );
  // the outline puts its pages in order once, just after it opens
  await waitUntil(() => row(el, items[0].id).querySelector(".trail"));
  await el.updateComplete;
  return el;
}

describe("outline-designer with thousands of pages", () => {
  it("looks up what it used to search for, with the same answers", async () => {
    const el = await fixture(html`<outline-designer></outline-designer>`);
    let seed = 11;
    const random = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    const answers = () =>
      el.items.map((item) => [
        item.id,
        el.hasChildren(item.id),
        el.isCollapsed(item.id),
        el.getItemParents(item),
        el._levelOf(item.id),
        el._countAllDescendants(item.id),
        el._siblingPlace(item),
        el._isSelected(item.id),
      ]);
    for (let run = 0; run < 20; run++) {
      const items = outline(3, 3, 2);
      items.forEach((item) => {
        item.collapsed = random() < 0.3;
        item.delete = random() < 0.2;
        // older sites save "" for the top level; a parent can be missing
        if (item.parent === null && random() < 0.5) item.parent = "";
        if (random() < 0.05) item.parent = "gone";
      });
      // two pages with one id: the first one answers
      if (run % 4 === 0) items[7].id = items[6].id;
      el.items = items;
      el.hideDelete = run % 2 === 0;
      el.selectedPages = [items[1].id, items[4].id];
      expect(el._indexItems()).to.not.equal(null);
      const searched = answers();
      expect(el._withIndex(answers)).to.deep.equal(searched);
      expect(el._index).to.equal(null);
    }
  });

  it("keeps searching when ids are not all text", async () => {
    const el = await fixture(html`<outline-designer></outline-designer>`);
    const items = outline(1, 2);
    items[0].id = 4;
    items[1].parent = "4";
    items[2].parent = 4;
    el.items = items;
    expect(el._indexItems()).to.equal(null);
    expect(el._withIndex(() => el.hasChildren("4"))).to.equal(true);
    items.forEach((item) => (item.indent = 9));
    el._recurseUpdateIndent();
    expect(items.map((item) => item.indent)).to.deep.equal([0, 1, 1]);
  });

  it("sets depths and order as before", async () => {
    const el = await fixture(html`<outline-designer></outline-designer>`);
    const items = outline(3, 3, 2);
    const ids = items.map((item) => item.id);
    items.forEach((item) => (item.indent = "7"));
    el.items = [...items].reverse();
    el._recurseUpdateIndent();
    el._schemaOrderUpdate();
    expect(el.items.map((item) => item.id)).to.deep.equal(ids);
    expect(el.items.map((item) => item.indent)).to.deep.equal(
      ids.map((id) => (/s/.test(id) ? 2 : /l/.test(id) ? 1 : 0)),
    );
    // the same page objects, not copies
    expect(el.items.every((item) => items.includes(item))).to.equal(true);
  });

  it("draws only the title of rows away from the view", async () => {
    const el = await large();
    const last = row(el, "u19l19");
    expect(waiting(last)).to.equal(true);
    expect(last.querySelector(".trail")).to.equal(null);
    // what the keyboard, a screen reader and find in page use is there
    expect(last.querySelector(".label.shown").textContent).to.equal(
      "Page u19l19",
    );
    expect(last.getAttribute("role")).to.equal("treeitem");
    expect(last.getAttribute("aria-label")).to.equal("Page u19l19");
    expect(last.getAttribute("aria-level")).to.equal("2");
    expect(last.getAttribute("aria-setsize")).to.equal("20");
    expect(last.getAttribute("aria-posinset")).to.equal("20");
    // and it takes the room of a finished row
    expect(last.offsetHeight).to.equal(row(el, "u0l0").offsetHeight);
  });

  it("finishes rows as they come near the view", async () => {
    const el = await large();
    const tall = el.scrollHeight;
    el.scrollTop = el.scrollHeight;
    await waitUntil(
      () => !waiting(row(el, "u19l19")),
      "the last row was never finished",
    );
    expect(row(el, "u19l19").querySelector(".trail")).to.not.equal(null);
    expect(el.scrollHeight).to.equal(tall);
    const box = el.getBoundingClientRect();
    const unfinished = [...el.shadowRoot.querySelectorAll("#list > li")].filter(
      (li) => {
        const r = li.getBoundingClientRect();
        return waiting(li) && r.bottom > box.top && r.top < box.bottom;
      },
    );
    expect(unfinished.length).to.equal(0);
  });

  it("finishes a waiting row that is focused or whose menu opens", async () => {
    const el = await large();
    expect(waiting(row(el, "u15l3"))).to.equal(true);
    el.focusItem("u15l3");
    expect(el.shadowRoot.activeElement).to.equal(row(el, "u15l3"));
    await waitUntil(() => !waiting(row(el, "u15l3")));
    const far = row(el, "u5l10");
    expect(waiting(far)).to.equal(true);
    const menu = await el._menuReady(far);
    expect(menu).to.equal(far.querySelector(".actions-menu"));
    expect(menu.children.length).to.be.greaterThan(0);
  });

  it("saves the same pages whether or not their rows were drawn", async () => {
    const before = outline(20, 20).map((item) => item.id);
    const el = await large();
    expect(
      el.shadowRoot.querySelectorAll("li[data-row-pending]").length,
    ).to.be.greaterThan(100);
    // move a page nobody has scrolled to
    await el._moveByKeyboard(before.indexOf("u15l3"), "down");
    const { items } = await el.getData();
    const at = before.indexOf("u15l3");
    [before[at], before[at + 1]] = [before[at + 1], before[at]];
    expect(items.map((item) => item.id)).to.deep.equal(before);
    expect(
      items.filter((item) => item.modified).map((item) => item.id),
    ).to.have.members(["u15l3", "u15l4"]);
  });

  it("draws every row of an ordinary outline at once", async () => {
    const el = await fixture(
      html`<outline-designer .items="${outline(5, 10)}"></outline-designer>`,
    );
    await waitUntil(
      () => el.shadowRoot.querySelectorAll("li.item").length === 55,
    );
    expect(
      el.shadowRoot.querySelectorAll("li[data-row-pending]").length,
    ).to.equal(0);
  });
});
