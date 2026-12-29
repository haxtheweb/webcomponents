import { fixture, expect, html } from "@open-wc/testing";
import "../../d-d-d/d-d-d.js";
import "../grid-plate.js";
import "../../multiple-choice/multiple-choice.js";
import "../../stop-note/stop-note.js";

const ACCENTS = Array.from({ length: 15 }, (_, i) => String(i));
const CLEAR = "rgba(0, 0, 0, 0)";
const pen = globalThis.document
  .createElement("canvas")
  .getContext("2d", { willReadFrequently: true });
const luminance = (color) => {
  pen.clearRect(0, 0, 1, 1);
  pen.fillStyle = color;
  pen.fillRect(0, 0, 1, 1);
  const [r, g, b] = [...pen.getImageData(0, 0, 1, 1).data].map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (ink, ground) => {
  const [dark, light] = [luminance(ink), luminance(ground)].sort(
    (a, b) => a - b,
  );
  return (light + 0.05) / (dark + 0.05);
};
const style = (el) => globalThis.getComputedStyle(el);

async function grid(scheme) {
  // a page sets its text colour in its own scheme, as every theme does
  const wrap = await fixture(
    html`<div
      style="color-scheme: ${scheme}; color: ${
        scheme === "dark" ? "#fff" : "#262626"
      }"
    >
      <grid-plate layout="1-1">
        <h2 slot="col-1">Heading</h2>
        <p slot="col-1">Text with a <a href="#x">link</a></p>
        <ul slot="col-2">
          <li>Item</li>
        </ul>
        <div slot="col-2">Plain</div>
        <stop-note slot="col-2" title="Read">Note</stop-note>
        <multiple-choice slot="col-2" question="Pick one">
          <input value="Yes" data-correct="true" />
          <input value="No" />
        </multiple-choice>
      </grid-plate>
    </div>`,
  );
  const sheet = new CSSStyleSheet();
  sheet.replaceSync("* { transition: none !important; }");
  const before = globalThis.document.adoptedStyleSheets;
  globalThis.document.adoptedStyleSheets = [...before, sheet];
  const el = wrap.querySelector("grid-plate");
  await el.updateComplete;
  return {
    el,
    done: () => {
      globalThis.document.adoptedStyleSheets = before;
    },
  };
}

describe("grid-plate Accent", () => {
  for (const scheme of ["light", "dark"]) {
    it(`every Accent tints the layout and keeps its text readable (${scheme})`, async () => {
      const { el, done } = await grid(scheme);
      const low = [];
      const seen = new Set();
      for (const n of ACCENTS) {
        el.setAttribute("data-accent", n);
        const ground = style(el).backgroundColor;
        expect(ground, `accent ${n}`).to.not.equal(CLEAR);
        seen.add(ground);
        el.querySelectorAll("h2, p, a, li, div").forEach((text) => {
          const r = ratio(style(text).color, ground);
          if (r < 4.5) {
            low.push(`${n} ${text.localName} ${r.toFixed(2)}`);
          }
        });
      }
      done();
      expect(seen.size).to.be.above(5);
      expect(low.join("; ")).to.equal("");
    });
  }

  it("blocks inside a tinted layout stay readable on a dark page", async () => {
    const { el, done } = await grid("dark");
    el.setAttribute("data-accent", "4");
    const tint = style(el).backgroundColor;
    for (const tag of ["stop-note", "multiple-choice"]) {
      const block = el.querySelector(tag);
      await block.updateComplete;
      const root = block.shadowRoot;
      const frame = style(root.querySelector(".ddd-block")).backgroundColor;
      const ground = frame === CLEAR ? tint : frame;
      const text = [
        ...root.querySelectorAll(".ddd-block-label, .ddd-block-title"),
      ];
      expect(text.length, tag).to.be.above(0);
      text.forEach((t) =>
        expect(ratio(style(t).color, ground), tag).to.be.at.least(4.5),
      );
    }
    done();
  });

  it("changes nothing without an Accent, or with an empty one", async () => {
    const { el, done } = await grid("dark");
    for (const value of [null, ""]) {
      if (value !== null) {
        el.setAttribute("data-accent", value);
      }
      expect(style(el).backgroundColor).to.equal(CLEAR);
      expect(style(el).colorScheme).to.equal("dark");
      expect(style(el).color).to.equal("rgb(255, 255, 255)");
    }
    done();
  });
});
