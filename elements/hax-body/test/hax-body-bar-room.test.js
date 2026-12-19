// The block bar sits above the active block. Where the gap above that block
// is smaller than the bar, the editor makes room for it, so the bar never
// covers the text of the block before; the block being clicked or reached
// with the keyboard stays where it was on screen, and none of the room is
// saved with the content (haxtheweb/issues#3542 D3).
import { fixture, expect, html, waitUntil } from "@open-wc/testing";
import { sendMouse, setViewport } from "@web/test-runner-commands";
import "../hax-body.js";
import { HAXStore } from "../lib/hax-store.js";

const textRect = (el) => {
  const range = globalThis.document.createRange();
  range.selectNodeContents(el);
  return range.getBoundingClientRect();
};
const overlaps = (a, b) =>
  a.top < b.bottom && a.bottom > b.top && a.left < b.right && a.right > b.left;
const top = (el) => el.getBoundingClientRect().top;

describe("hax-body room for the block bar", () => {
  let wrap, body, first, second, third, savedTray;
  before(() => {
    // edit mode asks the tray which panel is open; no tray in this fixture
    savedTray = HAXStore.haxTray;
    if (!HAXStore.haxTray) HAXStore.haxTray = { trayDetail: "" };
    ["p", "h2"].forEach((tag) => {
      if (!HAXStore.validGridTagList.includes(tag)) {
        HAXStore.validGridTagList.push(tag);
      }
    });
  });
  after(async () => {
    HAXStore.haxTray = savedTray;
    await setViewport({ width: 800, height: 600 });
  });
  beforeEach(async () => {
    // room above and below, so the page can scroll either way
    wrap = await fixture(html`
      <div style="padding: 1200px 0 1200px 80px">
        <hax-body style="width: 480px">
          <p style="margin: 0">First block</p>
          <h2 style="margin: 0">Second block</h2>
          <p style="margin: 0">Third block</p>
        </hax-body>
      </div>
    `);
    body = wrap.querySelector("hax-body");
    body.editMode = true;
    // edit mode has started: it makes the first block active once it is in
    await waitUntil(
      () =>
        body.ready &&
        body.contextMenus &&
        !body.__editTransitionScroll &&
        body.activeNode,
      "edit mode started",
      { timeout: 3000 },
    );
    [first, second, third] = [...body.children];
    await showMiddle();
  });
  // the middle block in the middle of the screen, and the page at rest
  async function showMiddle() {
    // instant: the page may scroll smoothly, and the test measures where
    // things are on screen
    second.scrollIntoView({ block: "center", behavior: "instant" });
    await waitUntil(() => {
      const t = top(second);
      return t > 100 && t < globalThis.innerHeight - 100;
    }, "middle block on screen");
  }
  afterEach(async () => {
    HAXStore.activeNode = null;
    body.editMode = false;
    // leaving edit mode puts the scroll back a little later: let it land
    // before the next fixture
    await waitUntil(() => !body.__editTransitionScroll, "edit mode left", {
      timeout: 3000,
    });
  });
  const bar = () => body.shadowRoot.querySelector("#topcontextmenu");
  const barShown = () => {
    const r = bar().getBoundingClientRect();
    return r.height > 0 && !body.contextMenus.parent.hidden;
  };

  async function activate(node) {
    HAXStore.activeNode = node;
    await waitUntil(
      () =>
        body.activeNode === node &&
        barShown() &&
        body.__barRoom &&
        body.__barRoom.node === node &&
        bar().getBoundingClientRect().bottom <= top(node) + 1,
      "bar placed above the block",
    );
  }

  it("the bar does not cover the block above, and the block does not move", async () => {
    const was = top(second);
    await activate(second);
    expect(Math.abs(top(second) - was)).to.be.below(1);
    expect(overlaps(bar().getBoundingClientRect(), textRect(first))).to.equal(
      false,
    );
  });

  it("a click on a block leaves it where it was under the pointer", async () => {
    const r = third.getBoundingClientRect();
    const was = r.top;
    await sendMouse({
      type: "click",
      position: [Math.round(r.left + 20), Math.round(r.top + r.height / 2)],
    });
    // right after the click, before the bar has settled
    expect(Math.abs(top(third) - was)).to.be.below(1);
    if (HAXStore.activeNode !== third) HAXStore.activeNode = third;
    await activate(third);
    expect(Math.abs(top(third) - was)).to.be.below(1);
    expect(overlaps(bar().getBoundingClientRect(), textRect(second))).to.equal(
      false,
    );
  });

  it("moving on to another block takes the room away without moving it", async () => {
    await activate(second);
    const was = top(third);
    await activate(third);
    expect(Math.abs(top(third) - was)).to.be.below(1);
    expect(globalThis.getComputedStyle(second).marginTop).to.equal("0px");
    // back up: the block above stays put too
    const upWas = top(second);
    await activate(second);
    expect(Math.abs(top(second) - upWas)).to.be.below(1);
    expect(globalThis.getComputedStyle(third).marginTop).to.equal("0px");
  });

  it("works on a narrow screen, where the bar is taller", async () => {
    await setViewport({ width: 390, height: 700 });
    body.style.width = "300px";
    wrap.style.paddingLeft = "16px";
    await showMiddle();
    const was = top(second);
    await activate(second);
    await waitUntil(
      () => !overlaps(bar().getBoundingClientRect(), textRect(first)),
      "bar clears the block above",
    );
    expect(Math.abs(top(second) - was)).to.be.below(1);
    await setViewport({ width: 800, height: 600 });
  });

  it("saves none of the room", async () => {
    await activate(second);
    expect(
      parseFloat(globalThis.getComputedStyle(second).marginTop),
    ).to.be.above(0);
    const content = await body.haxToContent();
    expect(content).to.not.match(/margin-top:\s*[1-9]/);
    expect(content).to.not.include("nth-child");
    expect(second.getAttribute("style")).to.equal("margin: 0");
  });

  it("leaving edit mode drops the room", async () => {
    await activate(second);
    body.editMode = false;
    await waitUntil(
      () => globalThis.getComputedStyle(second).marginTop === "0px",
      "room gone",
    );
  });
});
