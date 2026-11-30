// haxtheweb/issues#3431: the first paint of a server render (Lit SSR) keeps
// a tooltip hidden until it hydrates; the browser uses the full styles.
import { expect } from "@open-wc/testing";
import "../simple-tooltip.js";

describe("simple-tooltip ssrStyles", () => {
  it("stays hidden until it hydrates", () => {
    const Tooltip = customElements.get("simple-tooltip");
    const text = Tooltip.ssrStyles.map((s) => s.cssText).join("");
    expect(text).to.match(/:host\s*\{\s*display:\s*none;?\s*\}/);
    expect(Tooltip.elementStyles.length).to.be.greaterThan(0);
  });
});
