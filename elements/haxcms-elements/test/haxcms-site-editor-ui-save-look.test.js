/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
// Theme Preview's "Save this look": the theme, palette and design system
// being previewed go through the same Appearance save as Site settings
import { fixture, expect, html } from "@open-wc/testing";
import "../lib/core/haxcms-site-editor-ui.js";
import "../lib/core/ui/haxcms-theme-preview-panel.js";
import { store } from "../lib/core/haxcms-site-store.js";
import { loadDesignSystemRegistry } from "../lib/core/utils/HAXCMSDesignSystems.js";

class SaveLookTheme extends HTMLElement {
  static get acceptsDesignSystems() {
    return true;
  }
}
globalThis.customElements.define("save-look-theme", SaveLookTheme);

function manifest() {
  return {
    id: "save-look-site",
    title: "Save look",
    metadata: {
      site: { name: "save-look-site", lang: "en" },
      platform: {},
      theme: { element: "save-look-theme", variables: {}, regions: {} },
    },
    items: [],
  };
}

describe("haxcms-site-editor-ui save from Theme Preview", () => {
  let saved;
  let editor;
  let panel;

  beforeEach(async () => {
    saved = {
      jwt: store.jwt,
      manifest: store.manifest,
      playSound: store.playSound,
      themeElement: store.themeElement,
    };
    store.jwt = "save-look-jwt";
    store.playSound = () => {};
    store.themeElement = document.createElement("save-look-theme");
    store.manifest = manifest();
    await loadDesignSystemRegistry();
    editor = await fixture(
      html`<haxcms-site-editor-ui></haxcms-site-editor-ui>`,
    );
    panel = document.createElement("haxcms-theme-preview-panel");
    document.body.appendChild(panel);
    await panel.updateComplete;
  });

  afterEach(() => {
    panel.remove();
    store.jwt = saved.jwt;
    store.manifest = saved.manifest;
    store.playSound = saved.playSound;
    store.themeElement = saved.themeElement;
  });

  it("saves the previewed design system and keeps it showing", async () => {
    // what the panel previews on the site
    store.manifest.metadata.theme = {
      ...store.manifest.metadata.theme,
      designSystem: "carbon",
    };
    let sentDetail = null;
    const listener = (e) => {
      sentDetail = e.detail;
    };
    globalThis.addEventListener("haxcms-save-appearance-settings", listener);
    try {
      await editor._handleThemePreviewSave({
        target: panel,
        detail: {
          theme: "save-look-theme",
          palette: "",
          designSystem: "carbon",
        },
      });
    } finally {
      globalThis.removeEventListener(
        "haxcms-save-appearance-settings",
        listener,
      );
    }
    expect(sentDetail).to.not.equal(null);
    expect(
      sentDetail.manifest.theme["manifest-metadata-theme-designSystem"],
    ).to.equal("carbon");
    // the look stays on the site, and closing the panel keeps it
    expect(store.manifest.metadata.theme.designSystem).to.equal("carbon");
    panel._restoreSnapshot();
    expect(store.manifest.metadata.theme.designSystem).to.equal("carbon");
    // the hidden Appearance section it used is gone
    expect(
      document.querySelector("haxcms-appearance-admin-dialog[hidden]"),
    ).to.equal(null);
  });
});
