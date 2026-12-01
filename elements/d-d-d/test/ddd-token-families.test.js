import { expect } from "@open-wc/testing";
import {
  DDDVariables,
  DDDDataAttributes,
  DDDSkeleton,
  DDDAllStyles,
  DDDStatusTokens as DDDStatusTokensReexport,
} from "../lib/DDDStyles.js";
import { DDDStatusTokens } from "../lib/DDDStatusTokens.js";

// token -> value, read from the DDDVariables block
const text = DDDVariables.cssText;
const value = (name) => {
  const m = new RegExp(`${name}:\\s*([^;]+);`).exec(text);
  // normalize whitespace and the padding Prettier adds inside parentheses
  return m
    ? m[1]
        .replace(/\s+/g, " ")
        .replace(/\(\s+/g, "(")
        .replace(/\s+\)/g, ")")
        .replace(/,\s*/g, ", ")
        .trim()
    : undefined;
};

describe("DDD control sizes and touch targets", () => {
  it("defines the control height scale", () => {
    expect(value("--ddd-control-height-xs")).to.equal("32px");
    expect(value("--ddd-control-height-sm")).to.equal("40px");
    expect(value("--ddd-control-height-md")).to.equal("48px");
    expect(value("--ddd-control-height-lg")).to.equal("56px");
  });

  it("keeps sm / md / lg aligned with the text field heights", () => {
    ["sm", "md", "lg"].forEach((size) => {
      expect(value(`--ddd-control-height-${size}`)).to.equal(
        value(`--ddd-textfield-height-${size}`),
      );
    });
  });

  it("defines WCAG target sizes, and no control is smaller than the minimum", () => {
    expect(value("--ddd-target-min")).to.equal("24px");
    expect(value("--ddd-target-comfortable")).to.equal("44px");
    expect(parseInt(value("--ddd-control-height-xs"))).to.be.at.least(
      parseInt(value("--ddd-target-min")),
    );
  });
});

describe("DDD interaction states", () => {
  it("defines state layer opacities in increasing emphasis", () => {
    const hover = Number(value("--ddd-state-hover-opacity"));
    const focus = Number(value("--ddd-state-focus-opacity"));
    const pressed = Number(value("--ddd-state-pressed-opacity"));
    const selected = Number(value("--ddd-state-selected-opacity"));
    expect(hover).to.equal(0.08);
    expect(focus).to.equal(0.12);
    expect(pressed).to.equal(0.12);
    expect(selected).to.equal(0.16);
    expect(hover).to.be.below(focus);
    expect(pressed).to.be.below(selected);
  });

  it("matches the disabled opacity the monorepo already uses", () => {
    expect(value("--ddd-state-disabled-opacity")).to.equal("0.5");
  });
});

describe("DDD motion", () => {
  it("defines easing by intent", () => {
    expect(value("--ddd-timing-enter")).to.equal("cubic-bezier(0, 0, 0.2, 1)");
    expect(value("--ddd-timing-exit")).to.equal("cubic-bezier(0.4, 0, 1, 1)");
    expect(value("--ddd-timing-emphasized")).to.equal(
      "cubic-bezier(0.2, 0, 0, 1)",
    );
    expect(value("--ddd-timing-linear")).to.equal("linear");
  });

  it("keeps the reduced duration above zero so transitionend still fires", () => {
    expect(value("--ddd-duration-reduced")).to.equal("0.01ms");
  });
});

describe("DDD typography, measure and aspect ratios", () => {
  it("defines a monospace font stack ending in the generic family", () => {
    const mono = value("--ddd-font-mono");
    expect(mono.startsWith("ui-monospace")).to.be.true;
    expect(mono.endsWith("monospace")).to.be.true;
  });

  it("defines reading measures and a theme alias", () => {
    expect(value("--ddd-measure-sm")).to.equal("45ch");
    expect(value("--ddd-measure-md")).to.equal("65ch");
    expect(value("--ddd-measure-lg")).to.equal("80ch");
    expect(value("--ddd-theme-measure")).to.equal("var(--ddd-measure-md)");
  });

  it("defines aspect ratios", () => {
    expect(value("--ddd-aspect-video")).to.equal("16 / 9");
    expect(value("--ddd-aspect-standard")).to.equal("4 / 3");
    expect(value("--ddd-aspect-square")).to.equal("1 / 1");
  });

  it("resolves the new tokens in a rendered element", async () => {
    const host = globalThis.document.createElement("div");
    const root = host.attachShadow({ mode: "open" });
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(text);
    root.adoptedStyleSheets = [sheet];
    root.innerHTML = `<span style="aspect-ratio: var(--ddd-aspect-video); min-height: var(--ddd-control-height-md)"></span>`;
    globalThis.document.body.appendChild(host);
    try {
      const style = getComputedStyle(root.querySelector("span"));
      expect(style.aspectRatio).to.equal("16 / 9");
      expect(style.minHeight).to.equal("48px");
    } finally {
      host.remove();
    }
  });
});

describe("DDD range pin lift", () => {
  it("defines the scrubber lift tokens on the DDD scales", () => {
    expect(value("--ddd-range-lift-height")).to.equal("var(--ddd-spacing-3)");
    expect(value("--ddd-range-lift-height-coarse")).to.equal(
      "var(--ddd-spacing-6)",
    );
    expect(value("--ddd-range-lift-width")).to.equal("var(--ddd-spacing-16)");
    expect(value("--ddd-range-lift-rest")).to.equal("0");
    expect(value("--ddd-range-lift-duration")).to.equal(
      "var(--ddd-duration-fast)",
    );
  });
});

describe("DDD loading skeleton", () => {
  it("defines skeleton tokens with light and dark fills", () => {
    expect(value("--ddd-skeleton-base")).to.match(/^light-dark\(/);
    expect(value("--ddd-skeleton-shine")).to.match(/^light-dark\(/);
    expect(value("--ddd-skeleton-radius")).to.equal("var(--ddd-radius-xs)");
    expect(value("--ddd-skeleton-duration")).to.equal("1.4s");
    expect(value("--ddd-skeleton-text-height")).to.equal("0.8em");
  });

  it("draws text, media and circle shapes", async () => {
    const host = globalThis.document.createElement("div");
    host.style.width = "320px";
    const root = host.attachShadow({ mode: "open" });
    root.adoptedStyleSheets = [
      text,
      ...DDDDataAttributes.map((s) => s.cssText),
      DDDSkeleton.cssText,
    ].map((css) => {
      const sheet = new CSSStyleSheet();
      sheet.replaceSync(css);
      return sheet;
    });
    root.innerHTML = `<div style="font-size: 20px; line-height: 30px">
      <span data-skeleton="text"></span>
      <span data-skeleton="media"></span>
      <span data-skeleton="circle" style="width: 48px"></span>
    </div>`;
    globalThis.document.body.appendChild(host);
    try {
      const [t, m, c] = root.querySelectorAll("[data-skeleton]");
      expect(getComputedStyle(t).height).to.equal("16px");
      expect(getComputedStyle(t).marginTop).to.equal("7px");
      expect(Math.round(m.getBoundingClientRect().height)).to.equal(180);
      expect(Math.round(c.getBoundingClientRect().height)).to.equal(48);
      expect(getComputedStyle(t).animationName).to.equal("ddd-skeleton");
    } finally {
      host.remove();
    }
  });
});

describe("DDD loading skeleton is opt-in", () => {
  it("is not in DDDDataAttributes but is in the page-level sheet", () => {
    const data = DDDDataAttributes.map((s) => s.cssText).join("");
    expect(data).to.not.include("[data-skeleton]");
    expect(data).to.not.include("@keyframes ddd-skeleton");
    expect(DDDSkeleton.cssText).to.include("[data-skeleton]");
    expect(DDDSkeleton.cssText).to.include("@keyframes ddd-skeleton");
    expect(DDDAllStyles).to.include(DDDSkeleton);
    // the skeleton tokens themselves stay in DDDVariables
    expect(text).to.include("--ddd-skeleton-base");
  });
});

describe("DDD form status tokens", () => {
  const status = DDDStatusTokens.cssText;
  it("live in the opt-in DDDStatusTokens module, not DDDVariables", () => {
    expect(text).to.not.include("--ddd-status-");
    expect(
      DDDAllStyles.map((s) => s.cssText)
        .join("")
        .includes("--ddd-status-"),
    ).to.be.false;
    expect((status.match(/--ddd-status-[\w-]+:/g) || []).length).to.equal(30);
    expect(DDDStatusTokensReexport).to.equal(DDDStatusTokens);
  });

  it("resolve on the host of an element that includes them", async () => {
    const host = globalThis.document.createElement("div");
    const root = host.attachShadow({ mode: "open" });
    root.adoptedStyleSheets = [text, status].map((css) => {
      const sheet = new CSSStyleSheet();
      sheet.replaceSync(css);
      return sheet;
    });
    root.innerHTML = `<span style="border: 2px var(--ddd-status-incorrect-line) var(--ddd-status-incorrect-signal)"></span>`;
    globalThis.document.body.appendChild(host);
    try {
      const style = getComputedStyle(root.querySelector("span"));
      expect(style.borderTopStyle).to.equal("dotted");
      expect(style.borderTopColor).to.not.equal("rgba(0, 0, 0, 0)");
    } finally {
      host.remove();
    }
  });

  it("give each line style one meaning, so states read apart without colour", () => {
    const line = (state) => {
      const m = new RegExp(`--ddd-status-${state}-line:\\s*([^;]+);`).exec(
        status,
      );
      return m ? m[1].trim() : undefined;
    };
    expect(line("correct")).to.equal("solid");
    expect(line("incorrect")).to.equal("dotted");
    expect(line("revealed")).to.equal("double");
    expect(line("disabled")).to.equal("dashed");
    // revealed shares its line with no other state
    ["default", "answered", "correct", "incorrect", "missing", "disabled"]
      .map(line)
      .forEach((style) => expect(style).to.not.equal(line("revealed")));
  });

  it("draw revealed wide enough for a double line to show as two lines", () => {
    const host = globalThis.document.createElement("div");
    const root = host.attachShadow({ mode: "open" });
    root.adoptedStyleSheets = [text, status].map((css) => {
      const sheet = new CSSStyleSheet();
      sheet.replaceSync(css);
      return sheet;
    });
    root.innerHTML = `<span style="border: var(--ddd-status-revealed-width) var(--ddd-status-revealed-line) var(--ddd-status-revealed-signal)"></span>`;
    globalThis.document.body.appendChild(host);
    try {
      const style = getComputedStyle(root.querySelector("span"));
      expect(style.borderTopStyle).to.equal("double");
      expect(parseFloat(style.borderTopWidth)).to.be.at.least(3);
    } finally {
      host.remove();
    }
  });
});

describe("DDD eyebrow", () => {
  it("defines eyebrow tokens from existing DDD values", () => {
    expect(value("--ddd-eyebrow-font-family")).to.equal(
      "var(--ddd-font-navigation)",
    );
    expect(value("--ddd-eyebrow-font-size")).to.equal(
      "var(--ddd-font-size-4xs)",
    );
    expect(value("--ddd-eyebrow-font-weight")).to.equal(
      "var(--ddd-font-weight-bold)",
    );
    expect(value("--ddd-eyebrow-text-transform")).to.equal("uppercase");
    expect(value("--ddd-eyebrow-letter-spacing")).to.equal("0.12em");
    expect(value("--ddd-eyebrow-gap")).to.equal("var(--ddd-spacing-2)");
  });

  it("styles data-eyebrow and pulls the heading after it up", async () => {
    const host = globalThis.document.createElement("div");
    const root = host.attachShadow({ mode: "open" });
    const sheets = [text, ...DDDDataAttributes.map((s) => s.cssText)].map(
      (css) => {
        const sheet = new CSSStyleSheet();
        sheet.replaceSync(css);
        return sheet;
      },
    );
    root.adoptedStyleSheets = sheets;
    root.innerHTML = `<hgroup><p data-eyebrow="slash">Unit 3</p><h2 style="margin-top: 20px">Heading</h2></hgroup>`;
    globalThis.document.body.appendChild(host);
    try {
      const p = getComputedStyle(root.querySelector("p"));
      expect(p.textTransform).to.equal("uppercase");
      expect(p.fontWeight).to.equal("700");
      expect(p.marginBottom).to.equal("8px");
      const after = getComputedStyle(root.querySelector("p"), "::after");
      expect(after.content).to.equal('" //"');
      // the inline margin wins, so check the rule exists instead
      const h = root.querySelector("h2");
      h.removeAttribute("style");
      expect(getComputedStyle(h).marginTop).to.equal("0px");
    } finally {
      host.remove();
    }
  });

  it("caps line length only where data-measure opts in", async () => {
    const host = globalThis.document.createElement("div");
    const root = host.attachShadow({ mode: "open" });
    root.adoptedStyleSheets = [
      text,
      ...DDDDataAttributes.map((s) => s.cssText),
    ].map((css) => {
      const sheet = new CSSStyleSheet();
      sheet.replaceSync(css);
      return sheet;
    });
    root.innerHTML = `<p id="plain">Text</p>
      <p id="own" data-measure>Text</p>
      <p id="small" data-measure="sm">Text</p>
      <div id="wrap" data-measure="lg"><p id="inside">Text</p><img id="media" alt="" /><div><p id="deep">Text</p></div></div>`;
    globalThis.document.body.appendChild(host);
    try {
      const ch = (id, n) => {
        const el = root.querySelector(id);
        // 1ch in this element's own font, measured rather than assumed
        const probe = globalThis.document.createElement("span");
        probe.style.cssText = `display:block;width:${n}ch;height:0`;
        el.appendChild(probe);
        const px = probe.getBoundingClientRect().width;
        probe.remove();
        return Math.round(px);
      };
      const max = (id) =>
        Math.round(
          parseFloat(getComputedStyle(root.querySelector(id)).maxWidth),
        );
      expect(getComputedStyle(root.querySelector("#plain")).maxWidth).to.equal(
        "none",
      );
      expect(max("#own")).to.equal(ch("#own", 65));
      expect(max("#small")).to.equal(ch("#small", 45));
      expect(max("#inside")).to.equal(ch("#inside", 80));
      // the container, media and deeper blocks keep their full width
      expect(getComputedStyle(root.querySelector("#wrap")).maxWidth).to.equal(
        "none",
      );
      expect(getComputedStyle(root.querySelector("#media")).maxWidth).to.equal(
        "none",
      );
      expect(getComputedStyle(root.querySelector("#deep")).maxWidth).to.equal(
        "none",
      );
    } finally {
      host.remove();
    }
  });
});

describe("DDD media control", () => {
  it("builds the media control from existing control and colour tokens", () => {
    expect(value("--ddd-media-control-size")).to.equal(
      "var(--ddd-control-height-md)",
    );
    expect(value("--ddd-media-control-bg")).to.equal(
      "var(--ddd-theme-default-navy80)",
    );
    expect(value("--ddd-media-control-radius")).to.equal(
      "var(--ddd-radius-circle)",
    );
    expect(value("--ddd-media-control-inset")).to.equal("var(--ddd-spacing-4)");
  });

  it("is at least the comfortable touch target", () => {
    expect(parseInt(value("--ddd-control-height-md"))).to.be.at.least(
      parseInt(value("--ddd-target-comfortable")),
    );
  });
});
