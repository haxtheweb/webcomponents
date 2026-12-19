import { fixture, expect, html, waitUntil } from "@open-wc/testing";
import "../outline-designer.js";

// haxtheweb/issues#3542 D10: a row's Move up, Move down, Indent and Outdent
// are disabled where they could do nothing, and enabled everywhere else.
// Enabling is all that changed: pressing a move still changes the same data.
const page = (id, parent, order, indent, extra = {}) => ({
  id,
  title: id,
  slug: id,
  location: `pages/${id}/index.html`,
  order,
  parent,
  indent,
  contents: "<p>x</p>",
  metadata: { locked: false },
  ...extra,
});

// t1 (first top)      > a1 (first child), a2 (middle child), a3 (last child)
// t2 (middle top)     > o1 (only child)
// t3 (last top, locked)
function makeItems() {
  return [
    page("t1", null, 0, 0),
    page("a1", "t1", 0, 1),
    page("a2", "t1", 1, 1),
    page("a3", "t1", 2, 1),
    page("t2", null, 1, 0),
    page("o1", "t2", 0, 1),
    page("t3", null, 2, 0, { metadata: { locked: true } }),
  ];
}

// itemOp changes the data at once and re-renders a tick later; render now
const settle = async (el) => {
  el.requestUpdate();
  await el.updateComplete;
  await waitUntil(
    () => el.shadowRoot.querySelectorAll("li[data-item-id]").length === 7,
    "rows drawn",
  );
};

async function moves(el, id) {
  const li = el.shadowRoot.querySelector(`li[data-item-id="${id}"]`);
  const menu = await el._menuReady(li);
  await el.updateComplete;
  const state = {};
  ["up", "down", "in", "out"].forEach((value) => {
    const btn = menu.querySelector(`simple-toolbar-button[value="${value}"]`);
    state[value] = btn.hasAttribute("disabled") ? "off" : "on";
  });
  return state;
}

describe("outline-designer row menu: which moves are enabled", () => {
  let el;
  beforeEach(async () => {
    el = await fixture(
      html`<outline-designer reduced-motion="reduce"></outline-designer>`,
    );
    el.items = makeItems();
    await settle(el);
  });

  it("first top-level page: no Move up, Indent or Outdent", async () => {
    expect(await moves(el, "t1")).to.deep.equal({
      up: "off",
      down: "on",
      in: "off",
      out: "off",
    });
  });

  it("middle top-level page: up, down and indent; no Outdent", async () => {
    expect(await moves(el, "t2")).to.deep.equal({
      up: "on",
      down: "on",
      in: "on",
      out: "off",
    });
  });

  it("last top-level page: no Move down or Outdent, even when locked", async () => {
    expect(await moves(el, "t3")).to.deep.equal({
      up: "on",
      down: "off",
      in: "on",
      out: "off",
    });
  });

  it("first child: no Move up or Indent; Outdent on", async () => {
    expect(await moves(el, "a1")).to.deep.equal({
      up: "off",
      down: "on",
      in: "off",
      out: "on",
    });
  });

  it("middle child: every move on", async () => {
    expect(await moves(el, "a2")).to.deep.equal({
      up: "on",
      down: "on",
      in: "on",
      out: "on",
    });
  });

  it("last child: no Move down", async () => {
    expect(await moves(el, "a3")).to.deep.equal({
      up: "on",
      down: "off",
      in: "on",
      out: "on",
    });
  });

  it("only child: only Outdent", async () => {
    expect(await moves(el, "o1")).to.deep.equal({
      up: "off",
      down: "off",
      in: "off",
      out: "on",
    });
  });

  it("matches what each move does: enabled moves change the page, disabled ones do not", async () => {
    for (const id of ["t1", "t2", "t3", "a1", "a2", "a3", "o1"]) {
      for (const action of ["up", "down", "in", "out"]) {
        el.items = makeItems();
        await settle(el);
        const index = el.items.findIndex((i) => i.id === id);
        const expected = el._moveDoesNothing(index, action);
        const before = JSON.stringify(
          el.items.map((i) => [i.id, i.parent, i.order]),
        );
        el.itemOp(index, action);
        const after = JSON.stringify(
          el.items.map((i) => [i.id, i.parent, i.order]),
        );
        expect(after === before, `${id} ${action}`).to.equal(expected);
      }
    }
  });

  it("re-checks after a move: a page moved to the top loses Move up", async () => {
    const index = el.items.findIndex((i) => i.id === "a2");
    el.itemOp(index, "up");
    await settle(el);
    expect((await moves(el, "a2")).up).to.equal("off");
    expect((await moves(el, "a1")).up).to.equal("on");
  });

  it("a disabled move is skipped by the menu's keyboard focus", async () => {
    const li = el.shadowRoot.querySelector('li[data-item-id="t1"]');
    li.querySelector(".actions-menu-button").click();
    const menu = li.querySelector(".actions-menu");
    await waitUntil(() => menu.open, "menu opens");
    const up = menu.querySelector('simple-toolbar-button[value="up"]');
    expect(menu._isFocusableMenuNode(up)).to.equal(false);
    menu.close();
  });
});
