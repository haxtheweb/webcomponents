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
  const link = () => el.shadowRoot.querySelector("a");
  const name = () => link().getAttribute("aria-label");

  beforeEach(async () => {
    el = await fixture(html`<site-menu-button type="next"></site-menu-button>`);
    el.routerManifest = { items };
    el.activeRouterManifestIndex = 0;
    await el.updateComplete;
  });

  it("keeps its name until focus moves on, but goes to the new page", async () => {
    expect(name()).to.equal("Two");
    link().focus();
    el.activeRouterManifestIndex = 1;
    await el.updateComplete;
    expect(name()).to.equal("Two");
    expect(link().getAttribute("href")).to.equal("three");
    link().blur();
    await el.updateComplete;
    expect(name()).to.equal("Three");
  });

  it("is renamed at once when it doesn't have focus", async () => {
    el.activeRouterManifestIndex = 1;
    await el.updateComplete;
    expect(name()).to.equal("Three");
  });

  it("is one link, and no link to follow on the last page", async () => {
    expect(el.shadowRoot.querySelector("button")).to.equal(null);
    expect(link().tabIndex).to.equal(0);
    expect(link().hasAttribute("role")).to.equal(false);
    el.activeRouterManifestIndex = 2;
    await el.updateComplete;
    expect(link().hasAttribute("href")).to.equal(false);
    expect(link().getAttribute("role")).to.equal("link");
    expect(link().getAttribute("aria-disabled")).to.equal("true");
  });

  it("has a role for its name before the site is loaded", async () => {
    const early = await fixture(
      html`<site-menu-button type="next"></site-menu-button>`,
    );
    early.routerManifest = undefined;
    early.link = null;
    await early.updateComplete;
    expect(early.shadowRoot.querySelector("a").getAttribute("role")).to.equal(
      "link",
    );
    await expect(early).to.be.accessible();
  });

  it("follows no link while the page is edited", async () => {
    el.editMode = true;
    await el.updateComplete;
    expect(link().hasAttribute("href")).to.equal(false);
  });
});
