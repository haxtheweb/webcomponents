// haxtheweb/issues#3431: what a server render (Lit SSR) writes into these
// shadow roots for their first paint. Both exist for editing, so a page drawn
// for a reader carries next to nothing for them; the browser uses the full
// styles.
import { expect } from "@open-wc/testing";
import { HAXCMSInPlace } from "../lib/core/micros/haxcms-in-place.js";
import "../lib/ui-components/layout/site-region.js";

const SiteRegion = globalThis.customElements.get("site-region");

describe("editing wrappers ssrStyles", () => {
  it("haxcms-in-place only stays out of the layout", () => {
    const shell = HAXCMSInPlace.ssrStyles;
    expect(shell.length).to.equal(1);
    expect(shell[0].cssText.replace(/\s+/g, "")).to.equal(
      ":host{display:contents;}",
    );
    expect(HAXCMSInPlace.elementStyles.length).to.be.greaterThan(1);
  });

  it("site-region needs no styles until it is edited", () => {
    expect(SiteRegion.ssrStyles).to.deep.equal([]);
    expect(SiteRegion.elementStyles.length).to.be.greaterThan(1);
  });
});
