/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { expect, waitUntil } from "@open-wc/testing";
import "../lib/core/haxcms-site-builder.js";
import { store } from "../lib/core/haxcms-site-store.js";

// haxtheweb/issues#3461: the router's 404 draws the lost page (the Future
// Traveler's flashlight and ways back) in whatever theme is on screen, with
// the plain list of remedies inside it as the fallback.
describe("haxcms-site-builder 404", () => {
  let builder;
  let theme;
  let originalTheme;

  beforeEach(() => {
    originalTheme = store.themeElement;
    const Builder = globalThis.customElements.get("haxcms-site-builder");
    builder = new Builder();
    theme = globalThis.document.createElement("div");
    theme.appendChild(globalThis.document.createElement("p"));
    globalThis.document.body.appendChild(theme);
    store.themeElement = theme;
  });

  afterEach(() => {
    store.themeElement = originalTheme;
    theme.remove();
  });

  it("replaces the theme's content with the lost page and keeps the plain list inside it", async () => {
    builder.__lastPage = { title: "Goggles", slug: "goggles" };
    builder.display404Error();
    const view = theme.querySelector("site-lost-page");
    expect(view).to.exist;
    expect(theme.children.length).to.equal(1);
    expect(view.from).to.deep.equal({ title: "Goggles", slug: "goggles" });
    // the fallback: the same remedies the plain 404 always listed
    expect(view.querySelector("ul a[href='./']")).to.exist;
    expect(view.querySelector("ul a[href^='x/displays/search']")).to.exist;
    await waitUntil(
      () => globalThis.customElements.get("site-lost-page"),
      "the lost page loads",
    );
    await waitUntil(() => view.shadowRoot, "the lost page draws");
  });
});
