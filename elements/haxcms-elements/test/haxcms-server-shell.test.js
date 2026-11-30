// haxtheweb/issues#3431: a static page can arrive with its theme already drawn
// by the server (a declarative shadow root inside the theme element, marked
// data-haxcms-ssr). The builder adopts that element instead of replacing it,
// and the theme draws itself fresh in the same shadow root once its code
// loads: no hydration, so an export from another release still works.
import { expect, html } from "@open-wc/testing";
import "../lib/core/haxcms-site-builder.js";
import { serverShellTheme } from "../lib/core/haxcms-site-builder.js";
import { HAXCMSLitElementTheme } from "../lib/core/HAXCMSLitElementTheme.js";
import { store } from "../lib/core/haxcms-site-store.js";

const Builder = () => globalThis.customElements.get("haxcms-site-builder");

const nextFrames = () =>
  new Promise((r) =>
    requestAnimationFrame(() => requestAnimationFrame(() => r())),
  );

// the markup the static renderer writes for a theme it drew
function shellMarkup(tag, marked = true) {
  return (
    `<${tag} class="haxcms-theme-element"${marked ? ' data-haxcms-ssr="item-1"' : ""} theme-ready>` +
    `<template shadowrootmode="open"><style>:host{display:block}</style>` +
    `<header class="from-server">Server header</header><slot></slot></template>` +
    `<h1>Page title</h1><p>Page text</p></${tag}>`
  );
}

// parse markup the way a page load does (declarative shadow roots included)
function parse(markup) {
  const host = globalThis.document.createElement("div");
  host.setHTMLUnsafe(markup);
  globalThis.document.body.appendChild(host);
  return host;
}

let shellTagCount = 0;
// a fresh tag per test: the element has to upgrade after it was parsed
function defineShellTheme() {
  shellTagCount += 1;
  const tag = `test-shell-theme-${shellTagCount}`;
  class ShellTheme extends HAXCMSLitElementTheme {
    render() {
      return html`<header class="from-client">Client header</header>
        <main><slot></slot></main>`;
    }
  }
  return {
    tag,
    define: () => globalThis.customElements.define(tag, ShellTheme),
  };
}

describe("server-rendered theme shells", () => {
  it("serverShellTheme finds only a marked theme element", () => {
    const marked = parse(
      `<p>before</p>${shellMarkup("x-marked-theme")}<form hidden></form>`,
    );
    const unmarked = parse(shellMarkup("x-plain-theme", false));
    const notCustom = parse(
      '<div class="haxcms-theme-element" data-haxcms-ssr></div>',
    );
    try {
      const found = serverShellTheme(marked);
      expect(found).to.not.equal(null);
      expect(found.tagName.toLowerCase()).to.equal("x-marked-theme");
      expect(serverShellTheme(unmarked)).to.equal(null);
      expect(serverShellTheme(notCustom)).to.equal(null);
      expect(serverShellTheme(null)).to.equal(null);
    } finally {
      marked.remove();
      unmarked.remove();
      notCustom.remove();
    }
  });

  it("the builder notices a server-drawn theme and keeps it shown", async () => {
    const host = parse(
      `<haxcms-site-builder>${shellMarkup("x-shell-in-builder")}</haxcms-site-builder>`,
    );
    try {
      const builder = host.querySelector("haxcms-site-builder");
      expect(builder.serverShell).to.equal(true);
      await builder.updateComplete;
      expect(builder.hasAttribute("server-shell")).to.equal(true);
      const slot = builder.shadowRoot.querySelector("#slot");
      if (slot) {
        expect(getComputedStyle(slot).visibility).to.equal("visible");
      }
      const plain = globalThis.document.createElement("haxcms-site-builder");
      expect(plain.serverShell).to.equal(false);
    } finally {
      host.remove();
    }
  });

  it("adopts the server's theme element when the site's theme matches", () => {
    const host = parse(
      `${shellMarkup("x-adopted-theme")}<form class="tools" hidden></form>`,
    );
    const theme = host.querySelector("x-adopted-theme");
    const previous = store.themeElement;
    store.themeElement = null;
    const calls = [];
    Object.assign(host, {
      __serverShellTheme: theme,
      serverShell: true,
      themeData: { variables: {} },
      _applyThemePalette: (el) => calls.push(["palette", el]),
      _scheduleThemePaletteReapply: () => calls.push(["reapply"]),
    });
    try {
      Builder().prototype._themeNameChanged.call(host, "x-adopted-theme");
      expect(store.themeElement).to.equal(theme);
      // the page content and the other children stay where they were
      expect(theme.querySelector("h1").textContent).to.equal("Page title");
      expect(host.querySelector("form.tools")).to.not.equal(null);
      expect(host.children.length).to.equal(2);
      expect(host.serverShell).to.equal(true);
      expect(calls[0]).to.deep.equal(["palette", theme]);
      // taken once
      expect(host.__serverShellTheme).to.equal(null);
    } finally {
      store.themeElement = previous;
      host.remove();
    }
  });

  it("builds a new theme element when the site's theme is a different one", () => {
    const host = parse(shellMarkup("x-stale-theme"));
    const stale = host.querySelector("x-stale-theme");
    const previous = store.themeElement;
    store.themeElement = null;
    Object.assign(host, {
      __serverShellTheme: stale,
      serverShell: true,
      themeData: { variables: {} },
      _applyThemePalette: () => {},
      _scheduleThemePaletteReapply: () => {},
    });
    try {
      Builder().prototype._themeNameChanged.call(host, "x-other-theme");
      expect(store.themeElement.tagName.toLowerCase()).to.equal(
        "x-other-theme",
      );
      expect(stale.parentNode).to.equal(null);
      expect(host.serverShell).to.equal(false);
    } finally {
      store.themeElement = previous;
      host.remove();
    }
  });

  it("the theme replaces the server's shadow markup with its own render", async () => {
    const { tag, define } = defineShellTheme();
    const host = parse(shellMarkup(tag));
    const theme = host.querySelector(tag);
    try {
      expect(theme.shadowRoot.querySelector(".from-server")).to.not.equal(null);
      define();
      await theme.updateComplete;
      const root = theme.shadowRoot;
      expect(root.querySelector(".from-server")).to.equal(null);
      expect(root.querySelectorAll(".from-client").length).to.equal(1);
      expect(root.querySelectorAll("slot").length).to.equal(1);
      // light DOM (the page content) is untouched
      expect(theme.querySelector("h1").textContent).to.equal("Page title");
    } finally {
      host.remove();
    }
  });

  it("a server-drawn theme stays revealed while its code takes over", async () => {
    const { tag, define } = defineShellTheme();
    const host = parse(shellMarkup(tag));
    const theme = host.querySelector(tag);
    try {
      define();
      expect(theme.themeReady).to.equal(true);
      await theme.updateComplete;
      expect(theme.hasAttribute("theme-ready")).to.equal(true);
      expect(getComputedStyle(theme).visibility).to.equal("visible");
      await nextFrames();
      expect(theme.themeReady).to.equal(true);
    } finally {
      host.remove();
    }
  });

  it("an unmarked shadow root is left alone", async () => {
    const { tag, define } = defineShellTheme();
    const host = parse(shellMarkup(tag, false));
    const theme = host.querySelector(tag);
    try {
      define();
      await theme.updateComplete;
      // without the marker nothing is cleared (Lit adds its render after)
      expect(theme.shadowRoot.querySelector(".from-server")).to.not.equal(null);
    } finally {
      host.remove();
    }
  });
});
