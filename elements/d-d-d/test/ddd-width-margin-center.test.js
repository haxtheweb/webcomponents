import { fixture, expect, html, waitUntil } from "@open-wc/testing";
import { setViewport } from "@web/test-runner-commands";
import "../d-d-d.js";
import "../../a11y-details/a11y-details.js";
import "../../a11y-figure/a11y-figure.js";
import "../../awesome-explosion/awesome-explosion.js";
import "../../count-up/count-up.js";
import "../../date-card/date-card.js";
import "../../editable-table/editable-table.js";
import "../../event-badge/event-badge.js";
import "../../hax-marketing-theme/lib/hax-story-link.js";
import "../../merit-badge/merit-badge.js";
import "../../polaris-theme/lib/polaris-story-card.js";
import "../../polaris-theme/lib/polaris-tile.js";
import "../../post-card/post-card.js";
import "../../product-glance/product-glance.js";
import "../../simple-cta/simple-cta.js";
import "../../simple-fields/lib/simple-tag.js";
import "../../simple-img/simple-img.js";
import "../../type-writer/type-writer.js";

const COLUMN = 800;
const PIXEL =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='80'/%3E";

// the space left and right of a block inside its column
const sides = (column, el) => {
  const outer = column.getBoundingClientRect();
  const inner = el.getBoundingClientRect();
  return {
    left: inner.left - outer.left,
    right: outer.right - inner.right,
    width: inner.width,
  };
};
const column = async (content, width = COLUMN) => {
  const el = await fixture(
    html`<div style="width: ${width}px">
      <d-d-d></d-d-d>
      ${content}
    </div>`,
  );
  // the page-level DDD sheet is in place once a width rule applies
  const probe = globalThis.document.createElement("div");
  probe.setAttribute("data-font-weight", "black");
  el.append(probe);
  await waitUntil(
    () => globalThis.getComputedStyle(probe).fontWeight === "900",
    "DDD page styles",
  );
  probe.remove();
  return el;
};

describe("DDD width, margin and center on authored blocks", () => {
  before(async () => {
    await setViewport({ width: 1280, height: 900 });
  });
  after(async () => {
    await setViewport({ width: 1280, height: 800 });
  });

  for (const margin of ["xs", "s", "m", "l", "xl"]) {
    it(`a full-width block with ${margin} margin stays in its column`, async () => {
      const el = await column(
        html`<div class="b" data-width="100" data-margin="${margin}">
          Text
        </div>`,
      );
      const { left, right } = sides(el, el.querySelector(".b"));
      expect(left).to.be.above(0);
      expect(right).to.be.closeTo(left, 1);
    });
  }

  it("a narrower width only gives way when the margins don't fit", async () => {
    const block = html`<div class="b" data-width="75" data-margin="xl">T</div>`;
    const wide = await column(block);
    expect(sides(wide, wide.querySelector(".b")).width).to.be.closeTo(600, 1);
    const narrow = await column(block, 400);
    expect(sides(narrow, narrow.querySelector(".b")).right).to.be.at.least(63);
  });

  it("a block never subtracts the margin of the block it sits in", async () => {
    const el = await column(
      html`<div data-width="100" data-margin="xl">
        <div class="b" data-width="100">Text</div>
      </div>`,
    );
    const inner = el.querySelector(".b");
    expect(inner.getBoundingClientRect().width).to.be.closeTo(
      inner.parentElement.getBoundingClientRect().width,
      1,
    );
  });

  it("padding stays inside a full-width block", async () => {
    const el = await column(
      html`<div
        class="b"
        style="box-sizing: content-box"
        data-width="50"
        data-padding="l"
      >
        Text
      </div>`,
    );
    const block = el.querySelector(".b");
    // a part-width block keeps sizing the way it always has
    expect(sides(el, block).width).to.be.closeTo(496, 1);
    block.removeAttribute("style");
    block.setAttribute("data-width", "100");
    expect(sides(el, block).width).to.be.closeTo(COLUMN, 1);
  });

  for (const [name, attribute] of [
    ["Margin", "data-margin"],
    ["Float Position", "data-float-position"],
  ]) {
    it(`${name} > Center centers a basic image, on phones too`, async () => {
      for (const width of [1280, 390]) {
        await setViewport({ width, height: 900 });
        const el = await column(
          html`<img class="b" src="${PIXEL}" alt="" width="120" height="80" />`,
          300,
        );
        const img = el.querySelector(".b");
        img.setAttribute(attribute, "center");
        const { left, right } = sides(el, img);
        expect(left, `${width}px`).to.be.above(50);
        expect(right, `${width}px`).to.be.closeTo(left, 1);
      }
      await setViewport({ width: 1280, height: 900 });
    });
  }

  for (const [tag, markup] of Object.entries({
    iframe: html`<iframe title="t" width="200" height="80"></iframe>`,
    "a11y-details": html`<a11y-details
      ><div slot="summary">More</div>
      <div slot="details">Text</div></a11y-details
    >`,
    "a11y-figure": html`<a11y-figure img-src="${PIXEL}" img-alt="x"
      ><div slot="summary">More</div>
      <div slot="details">Text</div></a11y-figure
    >`,
    "awesome-explosion": html`<awesome-explosion></awesome-explosion>`,
    "count-up": html`<count-up start="1" end="5"></count-up>`,
    "date-card": html`<date-card
      month="May"
      date="4"
      day="Mon"
      title="Talk"
    ></date-card>`,
    "event-badge": html`<event-badge name="A" position="B"></event-badge>`,
    "hax-story-link": html`<hax-story-link
      label="Story"
      href="/a"
    ></hax-story-link>`,
    "merit-badge": html`<merit-badge></merit-badge>`,
    "polaris-story-card": html`<polaris-story-card
      label="Story"
      url="/a"
    ></polaris-story-card>`,
    "polaris-tile": html`<polaris-tile label="Tile" link="/a"></polaris-tile>`,
    "post-card": html`<post-card to="A" from="B"></post-card>`,
    "product-glance": html`<product-glance
      title="A"
      subtitle="B"
    ></product-glance>`,
    "simple-cta": html`<simple-cta label="Go" link="/a"></simple-cta>`,
    "simple-img": html`<simple-img
      src="${PIXEL}"
      alt=""
      width="120"
      height="80"
    ></simple-img>`,
    "simple-tag": html`<simple-tag value="Tag"></simple-tag>`,
    "type-writer": html`<type-writer text="Hi"></type-writer>`,
  })) {
    it(`Margin > Center centers ${tag}`, async () => {
      const el = await column(
        html`<p>Before</p>
          ${markup}`,
        1000,
      );
      const block = el.querySelector(tag);
      await block.updateComplete;
      block.setAttribute("data-margin", "center");
      await waitUntil(
        () => {
          const { left, right, width } = sides(el, block);
          return width > 0 && left > 20 && Math.abs(left - right) < 2;
        },
        `${tag} is not centered: ${JSON.stringify(sides(el, block))}`,
      );
    });
  }

  it("editable-table and merit-badge take up the margin they are given", async () => {
    const el = await column(
      html`<editable-table data-width="50" data-margin="l"
          ><table>
            <tr>
              <td>a</td>
            </tr>
          </table></editable-table
        >
        <merit-badge data-margin="l"></merit-badge>`,
    );
    const table = sides(el, el.querySelector("editable-table"));
    expect(table.left).to.be.closeTo(48, 1);
    expect(table.width).to.be.closeTo(400, 1);
    const badge = el.querySelector("merit-badge");
    await badge.updateComplete;
    expect(sides(el, badge).left).to.be.closeTo(48, 1);
    expect(badge.getBoundingClientRect().height).to.be.above(100);
  });

  it("a merit-badge with no spacing set keeps text beside it", async () => {
    const el = await column(html`<merit-badge></merit-badge>`);
    expect(
      globalThis.getComputedStyle(el.querySelector("merit-badge")).display,
    ).to.equal("inline");
  });
});
