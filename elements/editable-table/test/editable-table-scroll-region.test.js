import { fixture, expect, html, waitUntil } from "@open-wc/testing";
import "../lib/editable-table-display.js";

const WIDE = [
  ["Meeting", "When", "Where", "Who runs it", "What to bring"],
  [
    "Book club meeting",
    "Every other Thursday, 7:00 PM",
    "Library, Room 201 and Zoom",
    "President",
    "This month's book, finished or not",
  ],
];

const inBox = (width, hideBlockHeader = false) =>
  fixture(
    html`<div style="width: ${width}px">
      <editable-table-display
        .data=${WIDE}
        column-header
        ?hide-block-header=${hideBlockHeader}
      ></editable-table-display>
    </div>`,
  );

const area = (el) =>
  el.shadowRoot.querySelector(".ddd-block-body, .embedded-scroll");

describe("editable-table scroll area (WCAG 2.1.1)", () => {
  it("is a focusable, named region when the table scrolls sideways", async () => {
    const el = (await inBox(220)).querySelector("editable-table-display");
    await waitUntil(() => area(el).getAttribute("tabindex") === "0");
    const a = area(el);
    expect(a.scrollWidth).to.be.greaterThan(a.clientWidth);
    expect(a.getAttribute("role")).to.equal("region");
    expect(a.getAttribute("aria-labelledby")).to.equal("hdr");
    expect(el.shadowRoot.getElementById("hdr")).to.exist;
  });

  it("adds no tab stop when the table fits", async () => {
    const el = (await inBox(1600)).querySelector("editable-table-display");
    await el.updateComplete;
    const a = area(el);
    expect(a.scrollWidth).to.be.at.most(a.clientWidth + 1);
    expect(a.hasAttribute("tabindex")).to.be.false;
    expect(a.hasAttribute("role")).to.be.false;
  });

  it("names the region itself when embedded without a block header", async () => {
    const el = (await inBox(220, true)).querySelector("editable-table-display");
    await waitUntil(() => area(el).getAttribute("tabindex") === "0");
    expect(area(el).classList.contains("embedded-scroll")).to.be.true;
    expect(area(el).getAttribute("aria-label")).to.equal(el.t.dataTable);
  });

  it("follows the box when it is resized", async () => {
    const wrap = await inBox(1600);
    const el = wrap.querySelector("editable-table-display");
    await el.updateComplete;
    expect(area(el).hasAttribute("tabindex")).to.be.false;
    wrap.style.width = "220px";
    await waitUntil(() => area(el).getAttribute("tabindex") === "0");
    wrap.style.width = "1600px";
    await waitUntil(() => !area(el).hasAttribute("tabindex"));
  });
});
