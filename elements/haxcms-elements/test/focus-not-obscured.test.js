import { fixture, expect, html } from "@open-wc/testing";
import {
  focusObscuredBy,
  revealFocused,
} from "../lib/core/utils/FocusNotObscured.js";

// WCAG 2.2 SC 2.4.11: a focused control is never left entirely under a
// fixed or sticky bar the site draws
describe("FocusNotObscured", () => {
  async function page() {
    const el = await fixture(
      html`<div
        id="scroller"
        style="position: fixed; inset: 0; overflow-y: auto"
      >
        <div style="height: 300vh; padding-top: 150vh">
          <button id="target">Target</button>
        </div>
        <footer
          id="bar"
          style="position: fixed; left: 0; right: 0; bottom: 0; height: 80px; background: #222"
        ></footer>
        <footer
          id="band"
          style="position: fixed; left: 0; right: 0; top: 0; height: 80px"
        ></footer>
      </div>`,
    );
    return {
      scroller: el,
      target: el.querySelector("#target"),
      bar: el.querySelector("#bar"),
    };
  }

  it("finds the fixed bar covering all of a control and scrolls it clear", async () => {
    const { scroller, target, bar } = await page();
    // put the button right under the bottom bar
    const r = target.getBoundingClientRect();
    scroller.scrollTop += r.top - (globalThis.innerHeight - 50);
    expect(focusObscuredBy(target)).to.deep.equal([bar]);
    expect(revealFocused(target)).to.equal(true);
    expect(focusObscuredBy(target)).to.deep.equal([]);
    expect(target.getBoundingClientRect().bottom).to.be.at.most(
      bar.getBoundingClientRect().top,
    );
  });

  it("leaves a control alone when it shows, or under a bar that paints nothing", async () => {
    const { scroller, target } = await page();
    // under the transparent top band: visible, so not obscured
    const r = target.getBoundingClientRect();
    scroller.scrollTop += r.top - 20;
    expect(focusObscuredBy(target)).to.deep.equal([]);
    expect(revealFocused(target)).to.equal(false);
  });
});
