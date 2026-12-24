// The navigation font's fallback (lib/fonts/roboto-condensed): text drawn
// before Roboto Condensed loads takes the room it will take after, so a menu
// that fits on one line doesn't wrap first and then jump.
import { expect } from "@open-wc/testing";
import { DDDVariables } from "../lib/DDDStyles.js";

const css = new URL(
  "../lib/fonts/roboto-condensed/roboto-condensed.css",
  import.meta.url,
).href;

describe("navigation font fallback", () => {
  let link;
  before(async () => {
    link = globalThis.document.createElement("link");
    link.rel = "stylesheet";
    link.href = css;
    await new Promise((resolve, reject) => {
      link.onload = resolve;
      link.onerror = reject;
      globalThis.document.head.appendChild(link);
    });
  });
  after(() => link.remove());

  it("is named right after the font in the token", () => {
    expect(DDDVariables.cssText.replace(/\s+/g, " ")).to.contain(
      '--ddd-font-navigation: "Roboto Condensed", "Roboto Condensed Fallback", sans-serif;',
    );
  });

  it("only uses fonts on the device, never a file", () => {
    const faces = [...link.sheet.cssRules].filter((rule) =>
      rule.cssText.includes("Roboto Condensed Fallback"),
    );
    expect(faces.length).to.equal(4);
    faces.forEach((rule) => {
      expect(rule.cssText).to.contain("local(");
      expect(rule.cssText).to.not.contain("url(");
      expect(rule.cssText).to.contain("size-adjust");
    });
  });

  [400, 700].forEach((weight) => {
    it(`takes the same room at weight ${weight}`, async function () {
      const draw = (family) => {
        const el = globalThis.document.createElement("span");
        el.textContent = "Features Compare Learn Community Get started";
        el.style.cssText = `position:absolute;white-space:nowrap;font:${weight} 20px ${family}`;
        globalThis.document.body.appendChild(el);
        return el;
      };
      await globalThis.document.fonts.load(`${weight} 20px "Roboto Condensed"`);
      const local = await globalThis.document.fonts
        .load(`${weight} 20px "Roboto Condensed Fallback"`)
        .catch(() => []);
      // a machine with neither Arial, Liberation Sans nor Roboto has nothing
      // to size, and WebKit can hide installed fonts from pages
      if (!local.some((face) => face.status === "loaded")) {
        this.skip();
      }
      const real = draw('"Roboto Condensed"');
      const fallback = draw('"Roboto Condensed Fallback"');
      try {
        const ratio =
          fallback.getBoundingClientRect().width /
          real.getBoundingClientRect().width;
        expect(ratio).to.be.closeTo(1, 0.02);
        expect(fallback.getBoundingClientRect().height).to.be.closeTo(
          real.getBoundingClientRect().height,
          1,
        );
      } finally {
        real.remove();
        fallback.remove();
      }
    });
  });
});
