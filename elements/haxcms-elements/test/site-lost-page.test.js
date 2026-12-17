/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { fixture, expect, html, waitUntil } from "@open-wc/testing";
import {
  closestPages,
  editDistance,
  LostState,
  CLOSE_ENOUGH,
} from "../lib/core/ui/site-lost-page-state.js";
import { store } from "../lib/core/haxcms-site-store.js";
import "../lib/core/ui/site-lost-page.js";

const items = [
  { id: "a", title: "Welcome", slug: "welcome" },
  { id: "b", title: "Goggles", slug: "goggles" },
  { id: "c", title: "X-ray lens", slug: "goggles/x-ray-lens", parent: "b" },
  { id: "d", title: "The backpack", slug: "the-backpack" },
  {
    id: "e",
    title: "Secret",
    slug: "goggles-secret",
    metadata: { published: false },
  },
  {
    id: "f",
    title: "Hidden goggles",
    slug: "hidden-goggles",
    metadata: { hideInMenu: true },
  },
];

describe("site-lost-page closest pages", () => {
  it("measures edit distance", () => {
    expect(editDistance("gogles", "goggles")).to.equal(1);
    expect(editDistance("", "abc")).to.equal(3);
    expect(editDistance("same", "same")).to.equal(0);
  });

  it("offers the page a typo was aiming at", () => {
    const [best] = closestPages("hax-gogles", items, 1);
    expect(best.item.slug).to.equal("goggles");
    expect(best.score).to.be.above(CLOSE_ENOUGH);
  });

  it("matches the last part of a nested address and keeps its parent", () => {
    const [best] = closestPages("goggles/xray-lens", items, 1);
    expect(best.item.slug).to.equal("goggles/x-ray-lens");
    expect(best.parent.id).to.equal("b");
  });

  it("never offers unpublished or hidden pages", () => {
    const slugs = closestPages("goggles-secret", items, 10).map(
      (m) => m.item.slug,
    );
    expect(slugs).to.not.include("goggles-secret");
    expect(slugs).to.not.include("hidden-goggles");
  });

  it("finds nothing close for an unrelated address", () => {
    const [best] = closestPages("zzzzqqqq", items, 1);
    expect(best.score).to.be.at.most(CLOSE_ENOUGH);
  });

  it("offers nothing for an address that only shares a word (#3542 I8)", () => {
    const more = items.concat([
      { id: "r", title: "Rerun page renamed", slug: "rerun-page-renamed" },
    ]);
    const [best] = closestPages("this-page-does-not-exist", more, 1);
    expect(best.score).to.be.at.most(CLOSE_ENOUGH);
    // a near miss of the same page still is
    const [near] = closestPages("rerun-page", more, 1);
    expect(near.item.slug).to.equal("rerun-page-renamed");
    expect(near.score).to.be.above(CLOSE_ENOUGH);
  });

  it("copes with no items and very long addresses", () => {
    expect(closestPages("anything", null, 3)).to.deep.equal([]);
    const [best] = closestPages("goggles" + "x".repeat(5000), items, 1);
    expect(best).to.exist;
  });
});

describe("site-lost-page", () => {
  let saved;
  beforeEach(() => {
    saved = store.manifest;
    store.manifest = { title: "Field guide", items, metadata: {} };
  });
  afterEach(() => {
    store.manifest = saved;
  });

  it("names the missed address and offers the closest page", async () => {
    const el = await fixture(
      html`<site-lost-page .missed="${"hax-gogles"}"></site-lost-page>`,
    );
    const root = el.shadowRoot;
    expect(root.querySelector("code").textContent).to.equal("/hax-gogles");
    const best = root.querySelector("a.best");
    expect(best.getAttribute("href")).to.equal("goggles");
    expect(best.textContent.trim()).to.equal("Goggles");
    expect(LostState.missed).to.equal("hax-gogles");
    expect(LostState.offered).to.deep.equal(["Goggles"]);
  });

  it("leaves out Did you mean when nothing is close", async () => {
    const el = await fixture(
      html`<site-lost-page .missed="${"zzzzqqqq"}"></site-lost-page>`,
    );
    expect(el.shadowRoot.querySelector("a.best")).to.equal(null);
    expect(el.shadowRoot.querySelectorAll("li").length).to.equal(3);
  });

  it("encodes the address into the search link and never renders it as HTML", async () => {
    const missed = "<img src=x onerror=alert(1)>";
    const el = await fixture(
      html`<site-lost-page .missed="${missed}"></site-lost-page>`,
    );
    const root = el.shadowRoot;
    expect(root.querySelector("img[src='x']")).to.equal(null);
    expect(root.querySelector("code").textContent).to.equal("/" + missed);
    const search = root.querySelector("a[href^='x/displays/search']");
    expect(search.getAttribute("href")).to.equal(
      "x/displays/search?search=img%20src%20x%20onerror%20alert%201",
    );
  });

  it("describes the art and gives the report button an icon and a label", async () => {
    const el = await fixture(
      html`<site-lost-page .missed="${"nope"}"></site-lost-page>`,
    );
    const img = el.shadowRoot.querySelector(".wall img");
    expect(img.getAttribute("alt")).to.contain("404");
    const button = el.shadowRoot.querySelector("button");
    expect(
      button.querySelector("simple-icon-lite").getAttribute("icon"),
    ).to.equal("hax:goggles");
    expect(button.textContent.trim()).to.equal("Put on the goggles");
  });

  it("moves the beam to the pointer and back to the 404 when it leaves", async () => {
    const el = await fixture(
      html`<site-lost-page .missed="${"nope"}"></site-lost-page>`,
    );
    const wall = el.shadowRoot.querySelector(".wall");
    const r = wall.getBoundingClientRect();
    wall.dispatchEvent(
      new PointerEvent("pointermove", {
        clientX: r.left + r.width * 0.2,
        clientY: r.top + r.height * 0.7,
        bubbles: true,
      }),
    );
    await waitUntil(
      () =>
        Math.abs(
          parseFloat(wall.style.getPropertyValue("--site-lost-page-x")) - 20,
        ) < 0.5,
      "beam follows the pointer",
    );
    wall.dispatchEvent(
      new PointerEvent("pointerleave", { pointerType: "mouse" }),
    );
    await waitUntil(
      () =>
        Math.abs(
          parseFloat(wall.style.getPropertyValue("--site-lost-page-x")) - 36,
        ) < 0.5,
      "beam returns to the 404",
    );
  });

  it("keeps its light DOM fallback out of view once defined", async () => {
    const el = await fixture(
      html`<site-lost-page .missed="${"nope"}"
        ><p class="fallback">plain list</p></site-lost-page
      >`,
    );
    expect(el.shadowRoot.querySelector("slot")).to.equal(null);
    expect(el.querySelector(".fallback").assignedSlot).to.equal(null);
  });
});
