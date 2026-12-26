import { fixture, expect, html, waitUntil } from "@open-wc/testing";
import "../image-gallery.js";
import {
  layoutPhotoRows,
  photoRowHeight,
  watchPhotoRows,
} from "../lib/photo-rows.js";

// groups sizes back into the rows they make in a wall of this width
const rowsOf = (sizes, width, gap) => {
  const rows = [];
  let used = Infinity;
  sizes.forEach((size) => {
    if (used + gap + size.width > width) {
      rows.push([]);
      used = -gap;
    }
    rows[rows.length - 1].push(size);
    used += gap + size.width;
  });
  return rows;
};

const photo = (width, height) =>
  `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="100%" height="100%"/></svg>`,
  )}`;

describe("photo rows layout", () => {
  const ratios = [1.5, 1, 0.75, 1.33, 2, 1.5, 0.66, 1.78, 1, 1.33, 1.5];

  [320, 390, 768, 1280, 1920].forEach((width) => {
    it(`fills every row at ${width}px without changing a photo's shape`, () => {
      const sizes = layoutPhotoRows(ratios, width, { gap: 4 });
      expect(sizes.length).to.equal(ratios.length);
      const rows = rowsOf(sizes, width, 4);
      rows.forEach((row) => {
        const used =
          row.reduce((n, s) => n + s.width, 0) + 4 * (row.length - 1);
        expect(used).to.be.at.most(width);
        expect(used).to.be.above(width - 1);
        expect(new Set(row.map((s) => s.height)).size).to.equal(1);
      });
      const tallest = photoRowHeight(width) * 1.9;
      sizes.forEach((s, i) => {
        if (s.height < tallest) {
          expect(s.width / s.height).to.be.closeTo(ratios[i], 0.01);
        }
      });
    });
  });

  it("holds one tall photo to a sane height", () => {
    const [size] = layoutPhotoRows([0.5], 1200, { gap: 4 });
    expect(size.width).to.be.closeTo(1200, 0.1);
    expect(size.height).to.be.at.most(photoRowHeight(1200) * 1.9);
  });

  it("gives nothing for no photos or no width, and copes with a bad shape", () => {
    expect(layoutPhotoRows([], 1000)).to.deep.equal([]);
    expect(layoutPhotoRows([1, 1], 0)).to.deep.equal([]);
    layoutPhotoRows([0, NaN, undefined, 1], 1000).forEach((s) => {
      expect(s.width).to.be.above(0);
      expect(s.height).to.be.above(0);
    });
  });

  it("reports a wall's width, and each change, until stopped", async () => {
    const wall = await fixture(html`<div style="width:500px"></div>`);
    const widths = [];
    const stop = watchPhotoRows(wall, (w) => widths.push(w));
    await waitUntil(() => widths.length === 1);
    wall.style.width = "300px";
    await waitUntil(() => widths.length === 2);
    expect(widths).to.deep.equal([500, 300]);
    stop();
  });

  it("settles when its own scrollbar changes the width back and forth", async () => {
    const wall = await fixture(html`<div style="width:500px"></div>`);
    const widths = [];
    const stop = watchPhotoRows(wall, (w) => widths.push(w));
    await waitUntil(() => widths.length === 1);
    wall.style.width = "485px";
    await waitUntil(() => widths.length === 2);
    wall.style.width = "500px";
    await new Promise((r) =>
      requestAnimationFrame(() => requestAnimationFrame(r)),
    );
    expect(widths).to.deep.equal([500, 485]);
    stop();
  });
});

describe("image-gallery rows mode", () => {
  const tiles = (el) => [...el.shadowRoot.querySelectorAll(".rows-item")];

  const make = async () => {
    const wrap = await fixture(
      html`<div style="width:900px">
        <image-gallery mode="rows">
          <img src="${photo(300, 200)}" alt="wide" />
          <img src="${photo(200, 300)}" alt="tall" />
          <img src="${photo(200, 200)}" alt="square" />
          <img src="${photo(400, 200)}" alt="widest" />
        </image-gallery>
      </div>`,
    );
    const el = wrap.querySelector("image-gallery");
    await waitUntil(
      () => Object.keys(el._ratios).length === 4 && tiles(el)[3]?.style.width,
      "photos never sized",
    );
    await el.updateComplete;
    return { wrap, el };
  };

  it("sizes each tile to its photo's shape and passes the a11y audit", async () => {
    const { el } = await make();
    const shapes = tiles(el).map((t) => t.offsetWidth / t.offsetHeight);
    [1.5, 0.667, 1, 2].forEach((r, i) => {
      expect(shapes[i]).to.be.closeTo(r, 0.03);
    });
    await expect(el).shadowDom.to.be.accessible();
  });

  it("lays the rows out again when the gallery changes width", async () => {
    const { wrap, el } = await make();
    const before = tiles(el)[0].style.width;
    wrap.style.width = "320px";
    await waitUntil(() => tiles(el)[0].style.width !== before);
    expect(el.shadowRoot.querySelector(".rows-layout").scrollWidth).to.equal(
      320,
    );
  });

  it("uses the size written on an img before it loads", async () => {
    const el = await fixture(
      html`<image-gallery mode="rows">
        <img src="${photo(100, 100)}" width="600" height="300" alt="a" />
      </image-gallery>`,
    );
    expect(el.images[0].ratio).to.equal(2);
    expect(tiles(el)[0].querySelector("img").loading).to.equal("lazy");
  });

  it("opens the photo a tile is clicked for", async () => {
    const { el } = await make();
    let detail;
    el.addEventListener("simple-modal-show", (e) => {
      detail = e.detail;
    });
    tiles(el)[1].click();
    expect(detail.title).to.equal("tall");
    expect(el.activeIndex).to.equal(1);
  });

  it("puts HAX's block bar on the tile of the image being edited", async () => {
    const { el } = await make();
    expect(el.haxchildContextTarget(el.children[2])).to.equal(tiles(el)[2]);
  });

  it("stops watching in another mode and starts again when rows return", async () => {
    const { el } = await make();
    el.mode = "grid";
    await el.updateComplete;
    expect(el._rowsWall).to.equal(null);
    el.mode = "rows";
    await el.updateComplete;
    await waitUntil(() => tiles(el)[0].style.width);
    expect(el._rowsWall).to.exist;
  });
});
