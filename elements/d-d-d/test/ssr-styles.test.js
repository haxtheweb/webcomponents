// haxtheweb/issues#3406, #3431: what a server render (Lit SSR) writes into
// an element's shadow root for its first paint. Hydration adopts the full
// styles, so the browser never uses ssrStyles; these check the sets.
import { expect } from "@open-wc/testing";
import { css, LitElement } from "lit";
import { DDD, DDDSuper } from "../d-d-d.js";
import { DDDReset } from "../lib/DDDStyles.js";
import { DDDReducedMotion } from "../lib/DDDReducedMotion.js";
import { SimpleColorsStyles } from "@haxtheweb/simple-colors/simple-colors.js";
import { SimpleColors } from "@haxtheweb/simple-colors/simple-colors.js";
import "../lib/hax-palette-picker.js";

const own = css`
  :host {
    display: grid;
  }
`;
class SsrStylesTest extends DDD {
  static get styles() {
    return [super.styles, own];
  }
}
customElements.define("ssr-styles-test", SsrStylesTest);

class SsrStylesPlain extends DDDSuper(LitElement) {
  static get styles() {
    return [super.styles, own];
  }
}
customElements.define("ssr-styles-plain", SsrStylesPlain);

describe("ssrStyles", () => {
  it("SimpleColors still carries its theme sheet in the browser", () => {
    expect(SimpleColors.elementStyles).to.include(SimpleColorsStyles);
  });

  it("by default a DDD element keeps its own styles but not the reset or SimpleColors", () => {
    const full = SsrStylesTest.elementStyles;
    expect(full).to.include(DDDReset);
    expect(full).to.include(SimpleColorsStyles);
    const shell = SsrStylesTest.ssrStyles;
    expect(shell).to.include(own);
    expect(shell).to.include(DDDReducedMotion);
    expect(shell).to.not.include(DDDReset);
    expect(shell).to.not.include(SimpleColorsStyles);
    // nothing else is dropped
    expect(shell.length).to.equal(full.length - 2);
  });

  it("a class that asks for it keeps the reset, never SimpleColors", () => {
    class KeepsReset extends DDD {
      static get ssrKeepsDDDReset() {
        return true;
      }
    }
    const shell = KeepsReset.ssrStyles;
    expect(shell).to.include(DDDReset);
    expect(shell).to.not.include(SimpleColorsStyles);
    expect(shell.length).to.equal(KeepsReset.elementStyles.length - 1);
  });

  it("works for DDDSuper on its own, without SimpleColors", () => {
    const shell = SsrStylesPlain.ssrStyles;
    expect(shell).to.include(own);
    expect(shell).to.not.include(DDDReset);
  });

  it("the palette picker, shown only once opened, carries almost no styles", () => {
    for (const tag of ["hax-palette-picker"]) {
      const shell = customElements.get(tag).ssrStyles;
      expect(shell.length, tag).to.equal(1);
      expect(shell[0].cssText, tag).to.match(
        /:host\s*\{\s*display:\s*block;?\s*\}/,
      );
    }
  });
});
