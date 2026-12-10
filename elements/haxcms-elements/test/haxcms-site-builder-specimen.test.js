/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { expect, waitUntil } from "@open-wc/testing";
import "../lib/core/haxcms-site-builder.js";
import { store } from "../lib/core/haxcms-site-store.js";

// Theme Preview's Specimen page is drawn in place of the page while it is
// on; the page itself is never changed and comes back when it goes off
describe("haxcms-site-builder specimen page", () => {
  let builder;
  let theme;
  let originalTheme;
  const item = {
    id: "specimen-1",
    title: "specimen-1",
    parent: null,
    slug: "specimen-1",
    order: 1,
    metadata: {},
  };

  beforeEach(() => {
    originalTheme = store.themeElement;
    const Builder = globalThis.customElements.get("haxcms-site-builder");
    builder = new Builder();
    theme = globalThis.document.createElement("div");
    globalThis.document.body.appendChild(theme);
    store.themeElement = theme;
  });

  afterEach(() => {
    store.themePreviewSpecimen = false;
    store.themeElement = originalTheme;
    theme.remove();
  });

  it("draws the specimen instead of the page while Theme Preview asks", async () => {
    store.themePreviewSpecimen = true;
    builder._activeItemContentChanged("<p id='mine'>My page</p>", item);
    await waitUntil(
      () => theme.querySelector("blockquote"),
      "specimen is on screen",
    );
    expect(theme.querySelector("#mine")).to.equal(null);
    store.themePreviewSpecimen = false;
    builder._activeItemContentChanged("<p id='mine'>My page</p>", item);
    await waitUntil(() => theme.querySelector("#mine"), "page is back");
    expect(theme.querySelector("blockquote")).to.equal(null);
  });

  it("never draws the specimen in edit mode", async () => {
    const editing = store.editMode;
    store.editMode = true;
    store.themePreviewSpecimen = true;
    try {
      builder._activeItemContentChanged("<p id='mine'>My page</p>", item);
      await waitUntil(() => theme.querySelector("#mine"), "page is drawn");
      expect(theme.querySelector("blockquote")).to.equal(null);
    } finally {
      store.editMode = editing;
    }
  });
});
