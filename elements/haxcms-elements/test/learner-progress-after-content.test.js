// Learner progress and its button load once the page's content is showing.
// A theme that imports the button puts all of it back in front of the first
// render, so none may.
import { LitElement, html } from "lit";
import { fixture, expect, nextFrame } from "@open-wc/testing";
import { HAXCMSTheme } from "../lib/core/HAXCMSThemeWiring.js";
import { HAXCMSLearnerProgressMixin } from "../lib/core/utils/HAXCMSLearnerProgressMixin.js";

const THEMES = ["clean-one", "clean-two", "learn-two-theme", "training-theme"];

class AfterContentTheme extends HAXCMSLearnerProgressMixin(
  HAXCMSTheme(LitElement),
) {
  static get tag() {
    return "test-after-content-theme";
  }
  render() {
    return html`<my-learning-button></my-learning-button>
      <my-learning-button compact class="compact"></my-learning-button>
      <div id="contentcontainer">
        <div id="slot"><slot></slot></div>
      </div>`;
  }
}
customElements.define(AfterContentTheme.tag, AfterContentTheme);

describe("learner progress loads after the content", () => {
  THEMES.forEach((theme) => {
    it(`${theme} does not import it`, async () => {
      const source = await (
        await fetch(new URL(`../../${theme}/${theme}.js`, import.meta.url))
      ).text();
      expect(source).to.contain("HAXCMSLearnerProgressMixin");
      expect(source).to.not.match(
        /^import[^;]*(my-learning-button|haxcms-learner-progress)\.js/m,
      );
    });
  });

  it("waits for the site builder's first content, holding the button's place", async () => {
    let start = null;
    const builder = document.createElement("div");
    builder._afterFirstContent = (fn) => {
      start = fn;
    };
    const theme = document.createElement(AfterContentTheme.tag);
    theme.closest = (selector) =>
      selector === "haxcms-site-builder" ? builder : null;
    const wrap = await fixture(html`<div></div>`);
    wrap.appendChild(theme);
    await theme.updateComplete;
    await nextFrame();
    expect(customElements.get("my-learning-button")).to.equal(undefined);
    expect(globalThis.HAXCMSLearnerProgressInstance).to.equal(undefined);
    const compact = theme.shadowRoot.querySelector(".compact");
    const held = compact.getBoundingClientRect();
    expect(held.width).to.be.greaterThan(20);
    expect(held.height).to.equal(held.width);
    start();
    await customElements.whenDefined("my-learning-button");
    expect(theme.shadowRoot.querySelector("my-learning-button:defined")).to
      .exist;
  });
});
