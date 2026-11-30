// haxtheweb/issues#3431: what a server render (Lit SSR) writes into these
// shadow roots for their first paint; the browser uses the full styles.
import { expect } from "@open-wc/testing";
import "../hax-marketing-theme.js";
import "../lib/hax-style-switcher.js";

describe("hax-marketing ssrStyles", () => {
  it("the theme keeps its full styles for its header and hero", () => {
    const Theme = customElements.get("hax-marketing-theme");
    expect(Theme.ssrStyles).to.deep.equal(Theme.elementStyles);
  });

  it("the style switcher, shown only once opened, carries almost no styles", () => {
    const shell = customElements.get("hax-style-switcher").ssrStyles;
    expect(shell.length).to.equal(1);
    expect(shell[0].cssText).to.match(/:host\s*\{\s*display:\s*block;?\s*\}/);
  });
});
