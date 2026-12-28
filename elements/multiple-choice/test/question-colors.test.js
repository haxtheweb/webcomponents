import { fixture, expect, html, waitUntil } from "@open-wc/testing";
import "../multiple-choice.js";
import "../lib/short-answer-question.js";
import "../../branching-scenario/branching-scenario.js";

const steps = (n) => Array.from({ length: n }, (_, i) => String(i));
const PRIMARIES = [
  ...steps(26),
  ...steps(7).map((n) => `palette-${Number(n) + 1}`),
];
const ACCENTS = steps(15);

const canvas = globalThis.document.createElement("canvas");
canvas.width = canvas.height = 1;
const pen = canvas.getContext("2d", { willReadFrequently: true });
function channels(color) {
  pen.clearRect(0, 0, 1, 1);
  pen.fillStyle = color;
  pen.fillRect(0, 0, 1, 1);
  return [...pen.getImageData(0, 0, 1, 1).data].slice(0, 3);
}
function luminance(color) {
  const [r, g, b] = channels(color).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function ratio(a, b) {
  const [dark, light] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (light + 0.05) / (dark + 0.05);
}
const style = (el) => globalThis.getComputedStyle(el);
const still = (el) => {
  const sheet = new CSSStyleSheet();
  sheet.replaceSync("*, :host { transition: none !important; }");
  el.shadowRoot.adoptedStyleSheets = [
    ...el.shadowRoot.adoptedStyleSheets,
    sheet,
  ];
};

async function question(scheme = "light") {
  const el = await fixture(
    html`<multiple-choice question="Pick one">
      <input value="Yes" data-correct="true" />
      <input value="No" />
    </multiple-choice>`,
    { parentNode: globalThis.document.createElement("div") },
  );
  el.parentElement.style.colorScheme = scheme;
  await waitUntil(() => el.shadowRoot.querySelector("simple-fields-field"));
  still(el);
  const q = (s) => el.shadowRoot.querySelector(s);
  return { el, q };
}

describe("question block colors", () => {
  it("Primary colours the chip and the action button", async () => {
    const { el, q } = await question();
    el.displayedAnswers[0].userGuess = true;
    el.requestUpdate();
    await waitUntil(() => q("#check") && !q("#check").disabled);
    const before = style(q(".ddd-block-chip")).backgroundColor;
    el.setAttribute("data-primary", "12");
    const primary = style(el).getPropertyValue("--ddd-theme-primary");
    expect(primary).to.not.equal("");
    expect(style(q(".ddd-block-chip")).backgroundColor).to.not.equal(before);
    expect(style(q("#check")).backgroundColor).to.equal(
      style(q(".ddd-block-chip")).backgroundColor,
    );
    expect(style(q("#check")).color).to.equal(
      style(q(".ddd-block-chip")).color,
    );
  });

  it("Accent colours the header, also while the question has focus", async () => {
    const { el, q } = await question();
    el.setAttribute("data-accent", "4");
    const tint = style(q(".ddd-block-header")).backgroundColor;
    expect(tint).to.not.equal("rgba(0, 0, 0, 0)");
    q("simple-fields-field").focus();
    expect(style(q(".ddd-block-header")).backgroundColor).to.equal(tint);
  });

  it("changes nothing without a color setting", async () => {
    const { q } = await question();
    expect(style(q(".ddd-block-header")).backgroundColor).to.equal(
      "rgba(0, 0, 0, 0)",
    );
  });

  for (const scheme of ["light", "dark"]) {
    it(`every Primary and Accent keeps readable text (${scheme})`, async () => {
      const { el, q } = await question(scheme);
      const low = [];
      const check = (what, ink, ground, min = 4.5) => {
        // no colour at all reads as black to the canvas, so name it
        const r = ground === "rgba(0, 0, 0, 0)" ? 0 : ratio(ink, ground);
        if (r < min) {
          low.push(`${what} ${r.toFixed(2)}`);
        }
      };
      for (const n of PRIMARIES) {
        el.setAttribute("data-primary", n);
        const chip = style(q(".ddd-block-chip"));
        check(`primary ${n}`, chip.color, chip.backgroundColor);
      }
      el.removeAttribute("data-primary");
      for (const n of ACCENTS) {
        el.setAttribute("data-accent", n);
        const ground = style(q(".ddd-block-header")).backgroundColor;
        check(`accent ${n}`, style(q(".ddd-block-label")).color, ground);
      }
      expect(low, low.join("; ")).to.have.length(0);
    });
  }

  it("a branching scenario answers the same two settings", async () => {
    const el = await fixture(
      html`<branching-scenario data-primary="12" data-accent="4"
        ><section data-scene="a"><p>Start</p></section></branching-scenario
      >`,
    );
    await el.updateComplete;
    still(el);
    const probe = (c) => channels(c).join();
    const own = style(el);
    expect(
      probe(
        style(el.shadowRoot.querySelector(".ddd-block-chip")).backgroundColor,
      ),
    ).to.equal(probe(own.getPropertyValue("--ddd-theme-primary")));
    expect(
      probe(
        style(el.shadowRoot.querySelector(".ddd-block-header")).backgroundColor,
      ),
    ).to.equal(probe(own.getPropertyValue("--ddd-theme-accent")));
  });
});
