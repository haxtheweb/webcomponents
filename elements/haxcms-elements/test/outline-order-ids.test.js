// haxtheweb/issues#3431: the site store orders a manifest's items without
// building DOM (outlineOrderIds), so it can load on a server. The order a
// site shows (menu, previous/next, the outline) must not change, so this
// checks it against the path it replaced, JsonOutlineSchema's itemsToNodes +
// nodesToItems, on generated outlines: duplicate ids, empty and numeric ids,
// missing and cyclic parents, tied and repeated orders.
import { expect } from "@open-wc/testing";
import { JsonOutlineSchema } from "@haxtheweb/json-outline-schema/json-outline-schema.js";
import {
  outlineOrderIds,
  OUTLINE_NO_ID,
} from "../lib/core/haxcms-site-store.js";

// small seeded PRNG (mulberry32) so a failure replays
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function outline(seed) {
  const r = rng(seed);
  const pick = (list) => list[Math.floor(r() * list.length)];
  const count = Math.floor(r() * 25);
  const pool = ["a", "b", "c", "d", "e", "f", "g", "h", "0", "7", ""];
  const items = [];
  for (let i = 0; i < count; i++) {
    // mostly unique ids, sometimes a repeat or an odd one
    const id = r() < 0.8 ? `p${i}` : pick(pool);
    items.push({
      id,
      title: `T${i}`,
      location: `pages/${i}/index.html`,
      slug: `s${i}`,
      order: r() < 0.3 ? pick([0, 0, 1, 2]) : Math.floor(r() * 10),
      metadata: { published: r() < 0.9 },
      parent: null,
    });
  }
  for (const item of items) {
    const roll = r();
    if (roll < 0.35 || !items.length) {
      item.parent = null;
    } else if (roll < 0.9) {
      item.parent = pick(items).id; // may be itself or a cycle
    } else {
      item.parent = pick(["missing", "", "0"]);
    }
  }
  return items;
}

// what the store did before: build the tree in DOM and read it back
function viaNodes(items) {
  const site = new JsonOutlineSchema();
  const order = site.nodesToItems(site.itemsToNodes(items));
  return order.map((o) => items.findIndex((e) => e.id === o.id));
}

function viaIds(items) {
  return outlineOrderIds(items).map((id) =>
    items.findIndex((e) => e.id === id),
  );
}

// what the walk left on the items: their order and children
function shape(items) {
  return items.map((item) => ({
    order: item.order,
    children: item.children ? item.children.map((c) => items.indexOf(c)) : null,
  }));
}

describe("outlineOrderIds", () => {
  it("orders like the DOM tree it replaces, and leaves the same items behind", () => {
    let compared = 0;
    let bothThrew = 0;
    for (let seed = 1; seed <= 600; seed++) {
      const before = outline(seed);
      const after = structuredClone(before);
      // an id repeated as its own parent's id makes an item its own child;
      // the DOM path never finished on those (stack overflow), so the new
      // one must not quietly produce an order for them either
      let expected = null;
      let actual = null;
      try {
        expected = viaNodes(before);
      } catch (e) {
        expected = "threw";
      }
      try {
        actual = viaIds(after);
      } catch (e) {
        actual = "threw";
      }
      expect(actual, `seed ${seed} order`).to.deep.equal(expected);
      if (expected === "threw") {
        bothThrew++;
        continue;
      }
      compared++;
      expect(shape(after), `seed ${seed} items`).to.deep.equal(shape(before));
    }
    // most outlines are ordinary; make sure the comparison really ran
    expect(compared).to.be.greaterThan(500);
    expect(bothThrew).to.be.lessThan(100);
  });

  it("puts children after their parent, depth first, by order", () => {
    const items = [
      { id: "b", parent: null, order: 1 },
      { id: "b1", parent: "b", order: 0 },
      { id: "a", parent: null, order: 0 },
      { id: "a2", parent: "a", order: 5 },
      { id: "a1", parent: "a", order: 2 },
      { id: "x", parent: "gone", order: 0 },
    ];
    expect(outlineOrderIds(items)).to.deep.equal(["a", "a1", "a2", "b", "b1"]);
    // order renumbered within each level, as before
    expect(items.find((i) => i.id === "a2").order).to.equal(1);
  });

  it("an empty id matches no item", () => {
    const ids = outlineOrderIds([{ id: "", parent: null, order: 0 }]);
    expect(ids).to.deep.equal([OUTLINE_NO_ID]);
  });

  it("builds no DOM", () => {
    const create = document.createElement;
    let made = 0;
    document.createElement = function (...args) {
      made++;
      return create.apply(this, args);
    };
    try {
      outlineOrderIds(outline(42));
    } finally {
      document.createElement = create;
    }
    expect(made).to.equal(0);
  });
});
