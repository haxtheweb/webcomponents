import { fixture, expect, html } from "@open-wc/testing";
import { LitElement } from "lit";
import {
  DDDIndicatorTokens,
  DDDIndicatorStyles,
  DDD_INDICATOR_STATES,
  dddIndicatorCount,
  renderDDDIndicator,
} from "../lib/DDDIndicator.js";

class DDDIndicatorTester extends LitElement {
  static get styles() {
    return [DDDIndicatorTokens, ...DDDIndicatorStyles];
  }
  static get properties() {
    return { opts: { type: Object } };
  }
  render() {
    return html`<span class="ddd-indicator-anchor"
      >x${renderDDDIndicator(this.opts || {})}</span
    >`;
  }
}
globalThis.customElements.define("ddd-indicator-tester", DDDIndicatorTester);

/* WCAG relative luminance and contrast, from hex */
function lum(hex) {
  const h = hex.replace("#", "");
  const c = [0, 2, 4].map((i) => parseInt(h.substr(i, 2), 16) / 255);
  const l = c.map((v) =>
    v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4),
  );
  return 0.2126 * l[0] + 0.7152 * l[1] + 0.0722 * l[2];
}
function contrast(a, b) {
  const x = lum(a);
  const y = lum(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

/* pull "--ddd-indicator-<name>: light-dark(var(.., #l), var(.., #d))" or a
   single "var(.., #x)" out of the token CSS, using the palette fallbacks */
function tokenPair(name) {
  const text = DDDIndicatorTokens.cssText.replace(/\s+/g, " ");
  const re = new RegExp(`--ddd-indicator-${name}:([^;]+);`);
  const m = text.match(re);
  if (!m) return null;
  const hexes = m[1].match(/#[0-9a-fA-F]{6}/g) || [];
  return hexes.length > 1
    ? { light: hexes[0], dark: hexes[1] }
    : { light: hexes[0], dark: hexes[0] };
}

const WHITE = "#ffffff";
const COALY = "#262626";
const MIDNIGHT = "#000321";
const TONES = ["error", "warning", "success", "info", "neutral"];

describe("DDDIndicator", () => {
  it("defines a fill and an on-colour token for every tone, plus ring and sizes", () => {
    TONES.forEach((tone) => {
      expect(tokenPair(tone), tone).to.not.equal(null);
      expect(tokenPair(`${tone}-on`), `${tone}-on`).to.not.equal(null);
    });
    expect(tokenPair("ring")).to.not.equal(null);
    expect(DDDIndicatorTokens.cssText).to.contain("--ddd-indicator-size");
    expect(DDDIndicatorTokens.cssText).to.contain("--ddd-indicator-dot-size");
  });

  it("every fill clears 3:1 on its surface and every glyph 4.5:1 on its fill", () => {
    TONES.forEach((tone) => {
      const fill = tokenPair(tone);
      const on = tokenPair(`${tone}-on`);
      expect(
        contrast(fill.light, WHITE),
        `${tone} light on white`,
      ).to.be.at.least(3);
      expect(
        contrast(fill.dark, COALY),
        `${tone} dark on coaly`,
      ).to.be.at.least(3);
      expect(
        contrast(fill.dark, MIDNIGHT),
        `${tone} dark on midnight`,
      ).to.be.at.least(3);
      expect(
        contrast(on.light, fill.light),
        `${tone} glyph light`,
      ).to.be.at.least(4.5);
      expect(contrast(on.dark, fill.dark), `${tone} glyph dark`).to.be.at.least(
        4.5,
      );
    });
  });

  it("keeps indicators apart from the answer status tokens", () => {
    expect(DDDIndicatorTokens.cssText).to.not.contain("--ddd-status-");
  });

  it("formats counts 1-9 then 9+", () => {
    expect(dddIndicatorCount(0)).to.equal("0");
    expect(dddIndicatorCount(4)).to.equal("4");
    expect(dddIndicatorCount(9)).to.equal("9");
    expect(dddIndicatorCount(10)).to.equal("9+");
    expect(dddIndicatorCount("nope")).to.equal("0");
  });

  it("gives every state its own shape so colour is never the only signal", () => {
    const shapes = Object.keys(DDD_INDICATOR_STATES).map(
      (k) => DDD_INDICATOR_STATES[k].shape,
    );
    expect(new Set(shapes).size).to.equal(shapes.length);
  });

  it("renders a decorative badge with shape, tone and corner", async () => {
    const el = await fixture(
      html`<ddd-indicator-tester
        .opts=${{ state: "fix" }}
      ></ddd-indicator-tester>`,
    );
    const b = el.shadowRoot.querySelector(".ddd-indicator");
    expect(b.getAttribute("aria-hidden")).to.equal("true");
    expect(b.dataset.shape).to.equal("alert");
    expect(b.dataset.tone).to.equal("error");
    expect(b.dataset.corner).to.equal("top");
    expect(getComputedStyle(b).position).to.equal("absolute");
  });

  it("puts presence and connection dots in the bottom corner", async () => {
    const el = await fixture(
      html`<ddd-indicator-tester
        .opts=${{ state: "online" }}
      ></ddd-indicator-tester>`,
    );
    const b = el.shadowRoot.querySelector(".ddd-indicator");
    expect(b.dataset.corner).to.equal("bottom");
    expect(b.hasAttribute("data-dot")).to.equal(true);
    expect(b.dataset.tone).to.equal("success");
  });

  it("widens the count pill for 9+ and honours tone, corner and part", async () => {
    const el = await fixture(
      html`<ddd-indicator-tester
        .opts=${{
          state: "count",
          count: 12,
          tone: "warning",
          corner: "bottom",
          part: "ddd-motion-beat",
        }}
      ></ddd-indicator-tester>`,
    );
    const b = el.shadowRoot.querySelector(".ddd-indicator");
    expect(b.classList.contains("ddd-motion-beat")).to.equal(true);
    expect(b.dataset.tone).to.equal("warning");
    expect(b.dataset.corner).to.equal("bottom");
    expect(b.querySelector("svg").getAttribute("viewBox")).to.equal(
      "0 0 26 18",
    );
    expect(b.querySelector("text").textContent.trim()).to.equal("9+");
  });
});
