import { expect } from "@open-wc/testing";
import "../lib/core/haxcms-site-builder.js";
import { store } from "../lib/core/haxcms-site-store.js";

// a theme that lists supportedPalettes is only ever given one of them
const Builder = () => globalThis.customElements.get("haxcms-site-builder");

class PaletteListTheme extends HTMLElement {
  static get supportedPalettes() {
    return ["4", "5"];
  }
}
globalThis.customElements.define("palette-list-theme", PaletteListTheme);

class AnyPaletteTheme extends HTMLElement {}
globalThis.customElements.define("any-palette-theme", AnyPaletteTheme);

function allowed(themeTag, palette, themeDefault) {
  const theme = globalThis.document.createElement(themeTag);
  return Builder().prototype._allowedThemePalette.call(
    { __themeDefaultPalette: themeDefault },
    theme,
    palette,
  );
}

describe("haxcms-site-builder theme palettes", () => {
  it("keeps a palette the theme supports", () => {
    expect(allowed("palette-list-theme", "4", 5)).to.equal("4");
  });

  it("gives an unsupported palette back to the theme's default", () => {
    expect(allowed("palette-list-theme", "2", 5)).to.equal("5");
  });

  it("uses the first supported palette when the default is not listed", () => {
    expect(allowed("palette-list-theme", "2", 9)).to.equal("4");
    expect(allowed("palette-list-theme", "2", undefined)).to.equal("4");
  });

  it("leaves no palette and themes without a list alone", () => {
    expect(allowed("palette-list-theme", "", 5)).to.equal("");
    expect(allowed("palette-list-theme", null, 5)).to.equal(null);
    expect(allowed("any-palette-theme", "2", 5)).to.equal("2");
  });
});

describe("haxcms-site-builder theme default palette", () => {
  // the palettes a site asks for in turn, and what is drawn after each
  function drawn(theme, themeDefault, palettes) {
    const { themeElement } = store;
    store.themeElement = theme;
    const builder = {
      __themeDefaultPalette: themeDefault,
      _allowedThemePalette: Builder().prototype._allowedThemePalette,
    };
    try {
      return palettes.map((palette) => {
        const answer = Builder().prototype._getThemePalette.call(builder, {
          variables: palette === null ? {} : { palette },
        });
        // data-palette reflects to dataPalette on a real theme
        theme.dataPalette = answer === null ? undefined : answer;
        return answer;
      });
    } finally {
      store.themeElement = themeElement;
    }
  }
  const make = () => globalThis.document.createElement("any-palette-theme");

  it("goes back to the theme's own palette when the site's is cleared", () => {
    expect(drawn(make(), 11, ["5", null])).to.deep.equal(["5", "11"]);
    expect(drawn(make(), 0, ["5", null])).to.deep.equal(["5", "0"]);
  });

  it("clears a site palette from a theme with no palette of its own", () => {
    const answers = drawn(make(), undefined, ["5", null, null]);
    expect(answers).to.deep.equal(["5", null, null]);
  });

  it("keeps a palette the theme set itself", () => {
    const theme = make();
    theme.dataPalette = "7";
    expect(drawn(theme, undefined, [null, null])).to.deep.equal(["7", "7"]);
  });
});
