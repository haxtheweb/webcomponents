import { fixture, expect, html, waitUntil } from "@open-wc/testing";
import "../map-menu.js";

// 12 sections of 12 pages each, far more than the menu is tall
const items = [];
for (let s = 0; s < 12; s++) {
  items.push({
    id: `s${s}`,
    title: `Section ${s}`,
    slug: `s${s}`,
    parent: null,
    metadata: { published: true },
  });
  for (let p = 0; p < 12; p++) {
    items.push({
      id: `s${s}-p${p}`,
      title: `Page ${s} ${p}`,
      slug: `s${s}/p${p}`,
      parent: `s${s}`,
      metadata: { published: true },
    });
  }
}

const gap = (menu) => {
  const row = menu.activeItem.getBoundingClientRect();
  const box = menu.getBoundingClientRect();
  return Math.abs(row.top - box.top - box.height / 2);
};

describe("map-menu auto scroll", () => {
  // the section of the active page is closed when the page becomes active; the
  // row used to be measured then, which left it off screen
  it("brings the active row to the middle, also in a section that was closed", async () => {
    const menu = await fixture(
      html`<map-menu
        style="height: 300px; --a11y-collapse-transition-duration: 0s"
        auto-scroll
        active-indicator
        lazy-children
        .data=${items}
      ></map-menu>`,
    );
    for (const id of ["s5-p6", "s9-p3", "s3-p8"]) {
      menu.selected = id;
      await waitUntil(
        () => menu.activeItem && menu.activeItem.id === id,
        `${id} is active`,
      );
      await waitUntil(
        () => gap(menu) < 5,
        `${id} is in the middle of the menu`,
      );
    }
  });

  it("ends on its target when a frame comes late", async () => {
    const menu = await fixture(html`<map-menu></map-menu>`);
    const box = (top, height) => ({
      getBoundingClientRect: () => ({ top, bottom: top + height }),
    });
    const scroller = { ...box(0, 100), scrollTop: 0 };
    const frames = [];
    const raf = globalThis.requestAnimationFrame;
    globalThis.requestAnimationFrame = (fn) => frames.push(fn);
    try {
      menu.__scrollHandler(box(450, 20), {
        duration: 50,
        scrollElement: scroller,
      });
      frames.shift()(1000);
      // 80ms after the first frame of a 50ms scroll
      frames.shift()(1080);
    } finally {
      globalThis.requestAnimationFrame = raf;
    }
    expect(scroller.scrollTop).to.equal(400);
    expect(frames.length).to.equal(0);
  });

  it("marks the active row with an indicator that lies over it", async () => {
    const menu = await fixture(
      html`<map-menu
        style="height: 300px"
        active-indicator
        .data=${items}
      ></map-menu>`,
    );
    const bar = menu.shadowRoot.querySelector("#activeindicator");
    menu.selected = "s4";
    await waitUntil(() => menu.activeItem && menu.activeItem.id === "s4");
    await waitUntil(() => {
      const row = menu.activeItem.getBoundingClientRect();
      const mark = bar.getBoundingClientRect();
      return (
        mark.height > 0 &&
        Math.abs(mark.top - row.top) < 2 &&
        Math.abs(mark.height - row.height) < 2
      );
    }, "the indicator is over the active row");
  });
});
