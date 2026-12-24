import { fixture, expect, html } from "@open-wc/testing";
import "../lib/ui-components/navigation/site-menu-button.js";

// Next points at the page after the one it just opened. Renamed while it
// still had focus, a screen reader said that page's name as if it had opened
describe("site-menu-button renamed by its own press", () => {
  const items = ["One", "Two", "Three"].map((title, i) => ({
    id: `i${i}`,
    title,
    slug: title.toLowerCase(),
  }));
  let el;
  const button = () => el.shadowRoot.querySelector("button");
  const name = () => button().getAttribute("aria-label");

  beforeEach(async () => {
    el = await fixture(html`<site-menu-button type="next"></site-menu-button>`);
    el.routerManifest = { items };
    el.activeRouterManifestIndex = 0;
    await el.updateComplete;
  });

  it("keeps its name until focus moves on, but goes to the new page", async () => {
    expect(name()).to.equal("Two");
    button().focus();
    el.activeRouterManifestIndex = 1;
    await el.updateComplete;
    expect(name()).to.equal("Two");
    expect(el.shadowRoot.querySelector("a").getAttribute("href")).to.equal(
      "three",
    );
    button().blur();
    await el.updateComplete;
    expect(name()).to.equal("Three");
  });

  it("is renamed at once when it doesn't have focus", async () => {
    el.activeRouterManifestIndex = 1;
    await el.updateComplete;
    expect(name()).to.equal("Three");
  });
});
