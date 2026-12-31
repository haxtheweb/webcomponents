// Each block with a shadow root gets a MutationObserver while it is edited,
// and that observer watches the hax-body, which stays for as long as the
// editor does. Setting a block up twice replaced the observer without
// disconnecting it, so every trip through edit mode left one behind, holding
// the block (a page with a table stranded about 550 elements each time).
import { fixture, expect, html, waitUntil } from "@open-wc/testing";
import "../hax-body.js";

class ReleasedBlock extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" }).innerHTML = "<slot></slot>";
  }
}
globalThis.customElements.define("released-test-block", ReleasedBlock);

// observers now watching `target`
function watchObservers(target) {
  const live = new Set();
  const proto = globalThis.MutationObserver.prototype;
  const { observe, disconnect } = proto;
  proto.observe = function (node, options) {
    if (node === target) live.add(this);
    return observe.call(this, node, options);
  };
  proto.disconnect = function () {
    live.delete(this);
    return disconnect.call(this);
  };
  return {
    live,
    restore() {
      proto.observe = observe;
      proto.disconnect = disconnect;
    },
  };
}

describe("hax-body releases its blocks when edit mode ends", () => {
  let body;
  let watched;
  beforeEach(async () => {
    body = await fixture(
      html`<hax-body
        ><p>Text</p>
        <released-test-block><p>One</p></released-test-block>
        <released-test-block><p>Two</p></released-test-block></hax-body
      >`,
    );
    watched = watchObservers(body);
  });
  afterEach(() => watched.restore());

  it("setting a block up twice keeps one observer", () => {
    const block = body.querySelector("released-test-block");
    body.__applyDragDropState(block, true);
    body.__applyDragDropState(block, true);
    expect(watched.live.size).to.equal(1);
    body.__applyDragDropState(block, false);
    expect(watched.live.size).to.equal(0);
  });

  it("no observer is left behind after going in and out of edit mode", async () => {
    const after = [];
    for (let round = 0; round < 4; round++) {
      // entering edit mode sets the blocks up as the editor opens and again
      // when the page's content has been read in
      await body._applyContentEditable(true);
      await body._applyContentEditable(true);
      await waitUntil(
        () => body.querySelector("released-test-block[data-hax-ray]"),
        "blocks were set up for editing",
      );
      await body._applyContentEditable(false);
      await waitUntil(() => watched.live.size === 0, "blocks were let go");
      after.push(watched.live.size);
    }
    expect(after).to.deep.equal([0, 0, 0, 0]);
  });
});
