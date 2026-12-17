import { fixture, expect, html, waitUntil } from "@open-wc/testing";
import { sendKeys } from "@web/test-runner-commands";
import {
  focusOffScreen,
  revealOffScreen,
  watchFocusNotObscured,
} from "../lib/core/utils/FocusNotObscured.js";
import "@haxtheweb/image-gallery/image-gallery.js";
import "@haxtheweb/media-image/media-image.js";
import "@haxtheweb/flash-card/flash-card.js";
import "@haxtheweb/h5p-element/h5p-element.js";
import "@haxtheweb/mark-the-words/mark-the-words.js";
import "@haxtheweb/a11y-tabs/a11y-tabs.js";
import "@haxtheweb/license-element/license-element.js";
import "@haxtheweb/editable-table/editable-table.js";

// haxtheweb/issues#3542 A11Y-14 (WCAG 2.4.7 / 2.4.11 / 2.4.3): a control
// that takes keyboard focus is not left entirely off screen when content
// around it changes size after the browser scrolled it into view (a block
// that loads as it comes into view, an image or frame sizing itself late)

// the deepest focused element, through shadow roots
function deepActive() {
  let a = document.activeElement;
  while (a && a.shadowRoot && a.shadowRoot.activeElement) {
    a = a.shadowRoot.activeElement;
  }
  return a;
}

describe("FocusNotObscured: focus pushed off screen", () => {
  it("brings a control the page scrolled away back into view", async () => {
    const el = await fixture(
      html`<div>
        <div style="height: 300vh"></div>
        <button id="target">Target</button>
        <div style="height: 300vh"></div>
      </div>`,
    );
    const target = el.querySelector("#target");
    globalThis.scrollTo({ top: 0, behavior: "instant" });
    expect(focusOffScreen(target)).to.equal(true);
    expect(revealOffScreen(target)).to.equal(true);
    expect(focusOffScreen(target)).to.equal(false);
    globalThis.scrollTo({ top: 0, behavior: "instant" });
  });

  it("leaves a control hidden on purpose alone (clipped slide, closed drawer)", async () => {
    const el = await fixture(
      html`<div>
        <div id="track" style="width: 200px; overflow: hidden">
          <div style="display: flex; width: 600px">
            <div style="width: 200px">one</div>
            <div style="width: 200px; margin-left: 3000px">
              <button id="slide">Slide</button>
            </div>
          </div>
        </div>
        <nav
          style="position: fixed; top: 0; left: 0; width: 200px; transform: translateX(-120%)"
        >
          <a id="drawer" href="#x">Drawer link</a>
        </nav>
      </div>`,
    );
    const slide = el.querySelector("#slide");
    const drawer = el.querySelector("#drawer");
    const track = el.querySelector("#track");
    expect(focusOffScreen(slide)).to.equal(true);
    expect(revealOffScreen(slide)).to.equal(false);
    expect(track.scrollLeft).to.equal(0);
    expect(focusOffScreen(drawer)).to.equal(true);
    expect(revealOffScreen(drawer)).to.equal(false);
  });

  it("follows focus moving inside one shadow root (no focusin reaches the document)", async () => {
    const stop = watchFocusNotObscured();
    try {
      const el = await fixture(
        html`<div>
          <div id="late" style="height: 10px"></div>
          <image-gallery mode="grid"
            ><media-image source="" alt="One"></media-image
            ><media-image source="" alt="Two"></media-image
          ></image-gallery>
          <div style="height: 150vh"></div>
        </div>`,
      );
      const gallery = el.querySelector("image-gallery");
      await waitUntil(
        () => gallery.shadowRoot.querySelectorAll("button").length === 2,
      );
      const [one, two] = gallery.shadowRoot.querySelectorAll("button");
      one.focus();
      await sendKeys({ press: "Tab" });
      await waitUntil(() => deepActive() === two, "second image focused");
      el.querySelector("#late").style.height = "300vh";
      await waitUntil(() => !focusOffScreen(two), "second image back in view", {
        timeout: 3000,
      });
    } finally {
      stop();
      globalThis.scrollTo({ top: 0, behavior: "instant" });
    }
  });

  it("follows Tab into a frame in the same shadow root as the last control", async () => {
    const stop = watchFocusNotObscured();
    try {
      const el = await fixture(
        html`<div>
          <div id="late" style="height: 10px"></div>
          <h5p-element
            ><iframe title="H5P activity" style="height: 300px"></iframe
          ></h5p-element>
          <div style="height: 150vh"></div>
        </div>`,
      );
      const h5p = el.querySelector("h5p-element");
      await waitUntil(
        () => h5p.shadowRoot && h5p.shadowRoot.querySelector("button"),
      );
      h5p.shadowRoot.querySelector("button").focus();
      await sendKeys({ press: "Tab" });
      await waitUntil(
        () => deepActive() && deepActive().localName === "iframe",
        "frame focused",
      );
      const frame = deepActive();
      el.querySelector("#late").style.height = "300vh";
      await waitUntil(() => !focusOffScreen(frame), "frame back in view", {
        timeout: 3000,
      });
    } finally {
      stop();
      globalThis.scrollTo({ top: 0, behavior: "instant" });
    }
  });

  // each element the focus-obscured advisory listed: Tab to its control,
  // then the content above it grows (as a block loading in does); focus
  // must end up back in view
  const cases = [
    [
      "image-gallery",
      html`<image-gallery mode="masonry"
        ><media-image source="" alt="Sample image 1"></media-image
        ><media-image source="" alt="Sample image 2"></media-image
      ></image-gallery>`,
    ],
    [
      "flash-card",
      html`<flash-card
        ><p slot="front">What is strawberry in Spanish?</p>
        <p slot="back">fresa</p></flash-card
      >`,
    ],
    [
      "h5p-element",
      html`<h5p-element
        ><iframe title="H5P activity" style="height: 300px"></iframe
      ></h5p-element>`,
    ],
    [
      "mark-the-words",
      html`<mark-the-words
        question="Select all of the contractions"
        statement="I have not been to the farm-house; it'll be fun!"
        ><input data-correct="true" value="it'll"
      /></mark-the-words>`,
    ],
    [
      "a11y-tabs",
      html`<a11y-tabs aria-label="Unit overview"
        ><a11y-tab label="Overview" icon="icons:info"
          ><p>What this unit covers.</p></a11y-tab
        ><a11y-tab label="Readings" icon="icons:book"
          ><p>Read chapter 2.</p></a11y-tab
        ></a11y-tabs
      >`,
    ],
    [
      "license-element",
      html`<license-element
        title="Wonderland"
        creator="Mad Hatter"
        source="https://haxtheweb.org/"
        license="by"
      ></license-element>`,
    ],
    [
      "editable-table",
      // narrow, so its table scrolls sideways and the scroll box is a tab
      // stop
      html`<editable-table
        column-header
        bordered
        striped
        style="display: block; width: 120px"
        ><table>
          <tr>
            <th>Week</th>
            <th>Topic</th>
          </tr>
          <tr>
            <td>1</td>
            <td>Introduction</td>
          </tr>
        </table></editable-table
      >`,
    ],
  ];
  cases.forEach(([tag, markup]) => {
    it(`keeps keyboard focus in view in ${tag} when content above it grows`, async () => {
      const stop = watchFocusNotObscured();
      try {
        const el = await fixture(
          html`<div>
            <div id="late" style="height: 10px"></div>
            <button id="start">Start</button>
            ${markup}
            <div style="height: 150vh"></div>
          </div>`,
        );
        const block = el.querySelector(tag);
        if (block.updateComplete) await block.updateComplete;
        await waitUntil(() => !!block.shadowRoot, `${tag} rendered`, {
          timeout: 4000,
        });
        el.querySelector("#start").focus();
        await sendKeys({ press: "Tab" });
        await waitUntil(
          () => deepActive() !== el.querySelector("#start"),
          `${tag} took focus`,
        );
        const control = deepActive();
        // the control is inside the element, not past it
        let host = control;
        while (host && host !== block) {
          host = host.parentNode || host.host;
        }
        expect(host, `${tag} holds the focused control`).to.equal(block);
        expect(focusOffScreen(control)).to.equal(false);
        // a block above loads in and pushes the control down out of view
        el.querySelector("#late").style.height = "300vh";
        await waitUntil(
          () => deepActive() === control && !focusOffScreen(control),
          `${tag} focused control back in view`,
          { timeout: 3000 },
        );
      } finally {
        stop();
        globalThis.scrollTo({ top: 0, behavior: "instant" });
      }
    });
  });
});
