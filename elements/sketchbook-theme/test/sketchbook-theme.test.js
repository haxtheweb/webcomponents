globalThis.process = globalThis.process || {
  env: {
    NODE_ENV: "development",
  },
};
import { fixture, expect, html, waitUntil } from "@open-wc/testing";
import { SketchbookTheme } from "../sketchbook-theme.js";
import { DesignSystemManager } from "@haxtheweb/d-d-d/lib/DesignSystemManager.js";
import { SKETCHBOOK_SYSTEM } from "../lib/SketchbookDesignSystem.js";

describe("sketchbook-theme", () => {
  let element;
  beforeEach(async () => {
    element = await fixture(html`<sketchbook-theme></sketchbook-theme>`);
    await element.updateComplete;
  });

  it("is defined with its tag", () => {
    expect(globalThis.customElements.get("sketchbook-theme")).to.equal(
      SketchbookTheme,
    );
  });

  it("starts on Sketchbook and takes any design system", () => {
    expect(SketchbookTheme.acceptsDesignSystems).to.equal(true);
    expect(SketchbookTheme.defaultDesignSystem).to.equal(SKETCHBOOK_SYSTEM);
    expect(DesignSystemManager.active).to.equal(SKETCHBOOK_SYSTEM);
    expect(DesignSystemManager.isActiveCompatible("ddd")).to.equal(true);
  });

  it("maps identity tokens and leaves DDD's structure alone", () => {
    const styles = globalThis.getComputedStyle(element);
    expect(styles.getPropertyValue("--sketchbook-palette-ink")).to.not.equal(
      "",
    );
    expect(styles.getPropertyValue("--ddd-font-primary")).to.include(",");
    expect(styles.getPropertyValue("--ddd-spacing-4").trim()).to.equal("16px");
  });

  it("keeps the HAX content contract and a skip link", () => {
    const root = element.shadowRoot;
    expect(root.querySelector("a.skip-link[href='#contentcontainer']")).to
      .exist;
    expect(root.querySelector("#contentcontainer > #slot > slot")).to.exist;
  });

  it("passes the a11y audit", async () => {
    await waitUntil(
      () => globalThis.getComputedStyle(element).opacity === "1",
      "theme never finished fading in",
    );
    // with no site loaded the site title is empty, and axe can't follow a
    // skip link into the shadow root; both are covered in a loaded site
    await expect(element).shadowDom.to.be.accessible({
      ignoredRules: ["skip-link", "empty-heading"],
    });
  });
});
