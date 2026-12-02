// The top bar's three groups: the page tools on the left, the search in
// the middle, preview on the right. Whatever the width, a tool never sits
// under the search field. With room the field is 360px in the middle; as
// the bar narrows it moves over and narrows, and at 680px it folds to a
// button.
import { fixture, expect, html, aTimeout } from "@open-wc/testing";
import { setViewport } from "@web/test-runner-commands";
import "../lib/core/haxcms-site-editor-ui.js";

const settle = async (ms = 150) => {
  await aTimeout(ms);
  await new Promise((r) => requestAnimationFrame(r));
};

describe("haxcms-site-editor-ui top bar fit", () => {
  let el;
  beforeEach(async () => {
    el = await fixture(html`<haxcms-site-editor-ui></haxcms-site-editor-ui>`);
    await aTimeout(0);
    el.painting = false;
    el.pageAllowed = true;
    el.editMode = true;
    await el.updateComplete;
  });
  afterEach(async () => {
    el.editMode = false;
    await setViewport({ width: 1280, height: 800 });
  });

  const measure = () => {
    const root = el.shadowRoot;
    const tools = Array.from(
      root.querySelector(".left-toolbar-buttons").children,
    ).filter((tool) => tool.getBoundingClientRect().width > 0);
    const lastTool = tools[tools.length - 1].getBoundingClientRect();
    const field = root
      .querySelector("#search")
      .shadowRoot.querySelector(".field")
      .getBoundingClientRect();
    const right = root
      .querySelector(".topbar-right-group")
      .getBoundingClientRect();
    return {
      tools: tools.length,
      lastTool: Math.round(lastTool.right),
      fieldLeft: Math.round(field.left),
      fieldRight: Math.round(field.right),
      fieldWidth: Math.round(field.width),
      rightLeft: Math.round(right.left),
    };
  };

  [1440, 1280, 1000, 855, 720].forEach((width) => {
    it(`no edit tool sits under the search at ${width}px`, async () => {
      await setViewport({ width: width, height: 800 });
      await settle();
      const m = measure();
      // Cancel and Save are there, so this is the crowded bar
      expect(m.tools).to.be.above(4);
      expect(m.lastTool).to.be.at.most(m.fieldLeft);
      expect(m.fieldRight).to.be.at.most(m.rightLeft + 1);
      expect(m.fieldWidth).to.be.at.least(100);
    });
  });

  it("the search folds to a button at 680px", async () => {
    await setViewport({ width: 680, height: 800 });
    await settle();
    const m = measure();
    expect(m.fieldWidth).to.equal(40);
    expect(m.fieldRight).to.be.at.most(m.rightLeft + 1);
  });

  // a phone's bar in view mode, with the developer tools (goggles, audit)
  // and Preview on the right: Edit is the way in, so it is never pushed
  // off the bar, and at 412px the house and Add page fit beside it
  const editShowing = () => {
    const root = el.shadowRoot;
    const group = root
      .querySelector(".left-toolbar-buttons")
      .getBoundingClientRect();
    const edit = root.querySelector("#editbutton").getBoundingClientRect();
    return {
      edit: edit,
      inside:
        edit.width > 0 &&
        Math.round(edit.left) >= Math.round(group.left) &&
        Math.round(edit.right) <= Math.round(group.right),
    };
  };
  [412, 390, 360, 320].forEach((width) => {
    it(`Edit stays on a ${width}px phone's bar with the dev tools`, async () => {
      el.editMode = false;
      el.developerMode = true;
      await el.updateComplete;
      await setViewport({ width: width, height: 800 });
      // the switch out of edit mode slides the bar's buttons for 300ms
      await settle(500);
      expect(editShowing().inside).to.equal(true);
    });
  });
  it("the house and Add page fit beside Edit at 412px", async () => {
    el.editMode = false;
    el.developerMode = true;
    await el.updateComplete;
    await setViewport({ width: 412, height: 800 });
    await settle(500);
    const root = el.shadowRoot;
    const group = root.querySelector(".left-toolbar-buttons");
    expect(group.scrollWidth).to.be.at.most(group.clientWidth + 1);
  });

  // editing on a phone: the tools sit whole beside Cancel and Save, none
  // half under Cancel, and the goggles wait for view mode
  [412, 360].forEach((width) => {
    it(`edit tools sit whole beside Cancel at ${width}px`, async () => {
      el.developerMode = true;
      await el.updateComplete;
      await setViewport({ width: width, height: 800 });
      await settle(500);
      const root = el.shadowRoot;
      const group = root.querySelector(".left-toolbar-buttons");
      expect(group.scrollWidth).to.be.at.most(group.clientWidth + 1);
      const tool = root.querySelector("#content-edit").getBoundingClientRect();
      const cancel = root
        .querySelector("#cancelbutton")
        .getBoundingClientRect();
      expect(Math.round(cancel.left)).to.be.at.least(Math.round(tool.right));
      const goggles = root.querySelector("#gogglesbutton");
      expect(goggles.getBoundingClientRect().width).to.equal(0);
    });
  });

  // Merlin's hidden popover anchor takes no room, at any width: the field
  // gets the space, keeps a gap from the page tools, and still starts 16px
  // after the anchor's end (where the popover draws its own field)
  [1280, 760].forEach((width) => {
    it(`the hidden Merlin anchor takes no room at ${width}px`, async () => {
      await setViewport({ width: width, height: 800 });
      await settle(300);
      const root = el.shadowRoot;
      const anchor = root.querySelector("#merlin").getBoundingClientRect();
      const m = measure();
      expect(Math.round(anchor.width)).to.equal(0);
      expect(m.fieldLeft - Math.round(anchor.right)).to.be.within(16, 18);
      expect(m.fieldLeft - m.lastTool).to.be.at.least(8);
    });
  });
});
