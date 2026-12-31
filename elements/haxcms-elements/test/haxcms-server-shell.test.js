// haxtheweb/issues#3431: a static page can arrive with its theme already drawn
// by the server (a declarative shadow root inside the theme element, marked
// data-haxcms-ssr). The builder adopts that element instead of replacing it,
// and the theme draws itself fresh in the same shadow root once its code
// loads: no hydration, so an export from another release still works.
import { expect, html, waitUntil } from "@open-wc/testing";
import "../lib/core/haxcms-site-builder.js";
import {
  replaceTagsInPlace,
  loadInPlaceWhenSeen,
  serverShellTheme,
} from "../lib/core/haxcms-site-builder.js";
import { HaxConsent } from "@haxtheweb/utils/lib/hax-consent.js";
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
    // the store never gets these test pages: draw after a short wait
    static get serverTakeoverTimeout() {
      return 30;
    }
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

describe("keeping the server's page content", () => {
  it("loadInPlaceWhenSeen leaves elements as painted and loads each tag once when seen", async () => {
    const host = parse(
      '<div><x-seen-a size="2"><p>a</p><x-seen-b></x-seen-b></x-seen-a>' +
        "<x-seen-a></x-seen-a></div>" +
        "<page-break></page-break><p>plain</p>" +
        "<template><x-seen-template></x-seen-template></template>",
    );
    const loaded = [];
    try {
      const before = host.innerHTML;
      const waiting = loadInPlaceWhenSeen(host, ["page-break"], (tag) => {
        loaded.push(tag);
        return Promise.resolve();
      });
      expect(waiting).to.equal(3);
      // nothing in the page changed
      expect(host.innerHTML).to.equal(before);
      expect(host.querySelector("replace-tag")).to.equal(null);
      for (let i = 0; i < 20 && loaded.length < 2; i++) {
        await nextFrames();
      }
      expect(loaded.sort()).to.deep.equal(["x-seen-a", "x-seen-b"]);
      expect(loadInPlaceWhenSeen(null)).to.equal(0);
    } finally {
      host.remove();
    }
  });
  it("loadInPlaceWhenSeen skips tags that are already defined", () => {
    globalThis.customElements.define(
      "x-seen-defined",
      class extends HTMLElement {},
    );
    const host = parse("<x-seen-defined></x-seen-defined>");
    try {
      const loaded = [];
      expect(
        loadInPlaceWhenSeen(host, [], (tag) => {
          loaded.push(tag);
          return Promise.resolve();
        }),
      ).to.equal(0);
      expect(loaded).to.deep.equal([]);
    } finally {
      host.remove();
    }
  });
  it("replaceTagsInPlace turns custom elements into replace-tag, nested ones too", () => {
    const host = parse(
      '<div><x-card size="2"><p>a</p><x-inner></x-inner></x-card></div>' +
        "<page-break></page-break><p>plain</p>" +
        "<template><x-in-template></x-in-template></template>",
    );
    try {
      const kept = host.querySelector("div > x-card p");
      expect(replaceTagsInPlace(host, ["page-break"])).to.equal(2);
      const outer = host.querySelector('div > replace-tag[with="x-card"]');
      expect(outer.getAttribute("size")).to.equal("2");
      // the children are moved, not copied
      expect(outer.querySelector("p")).to.equal(kept);
      expect(outer.querySelector('replace-tag[with="x-inner"]')).to.exist;
      expect(host.querySelector("page-break")).to.exist;
      expect(
        host.querySelector("template").content.querySelector("x-in-template"),
      ).to.exist;
      expect(replaceTagsInPlace(null)).to.equal(0);
    } finally {
      host.remove();
    }
  });
  it("a replace-tag it makes becomes its element once that is defined", async () => {
    await import("@haxtheweb/replace-tag/replace-tag.js");
    const errors = [];
    const onError = (e) => errors.push(String(e.reason || e.message));
    globalThis.addEventListener("unhandledrejection", onError);
    globalThis.addEventListener("error", onError);
    const host = parse('<x-kept-later size="2"><p>a</p></x-kept-later>');
    try {
      replaceTagsInPlace(host);
      const tag = host.querySelector("replace-tag");
      // upgraded as it went into the page, with its tag name to wait for
      expect(tag.getAttribute("with")).to.equal("x-kept-later");
      globalThis.customElements.define(
        "x-kept-later",
        class extends HTMLElement {},
      );
      let el = null;
      for (let i = 0; i < 50 && !el; i++) {
        await nextFrames();
        el = host.querySelector("x-kept-later");
      }
      expect(el).to.exist;
      expect(el.getAttribute("size")).to.equal("2");
      expect(el.querySelector("p").textContent).to.equal("a");
      expect(host.querySelector("replace-tag")).to.equal(null);
      expect(errors).to.deep.equal([]);
    } finally {
      globalThis.removeEventListener("unhandledrejection", onError);
      globalThis.removeEventListener("error", onError);
      host.remove();
    }
  });

  function keptPage(markup, id = "item-1") {
    const host = parse(
      `<x-keep-theme class="haxcms-theme-element" data-haxcms-ssr="${id}">${markup}</x-keep-theme>`,
    );
    return { host, theme: host.querySelector("x-keep-theme") };
  }

  it("keeps the nodes of the page it was drawn for, made like a fresh insert", () => {
    HaxConsent.clearAll();
    const before = store.activeId;
    store.activeId = "item-1";
    const { host, theme } = keptPage(
      '<p id="lead" onclick="alert(1)">Lead</p>' +
        "<x-widget></x-widget>" +
        '<iframe data-hax-consent-src="https://example.com/v" title="v"></iframe>' +
        '<aside data-haxcms-agent-tools><form action="x" data-haxcms-agent-tool toolname="search_site"></form></aside>' +
        '<form action="x" data-haxcms-agent-tool toolname="remix_site"></form>',
    );
    const lead = theme.querySelector("#lead");
    const builder = { __serverShellPage: "item-1" };
    try {
      const kept = Builder().prototype._keepServerContent.call(builder, theme);
      expect(kept).to.equal(true);
      expect(theme.querySelector("#lead")).to.equal(lead);
      expect(lead.hasAttribute("onclick")).to.equal(false);
      // kept as painted: loads in place, not swapped for a placeholder
      expect(theme.querySelector("x-widget")).to.exist;
      expect(theme.querySelector("replace-tag")).to.equal(null);
      expect(theme.querySelector("form, aside")).to.equal(null);
      expect(theme.querySelector("iframe").hasAttribute("src")).to.equal(false);
      expect(theme.querySelector("hax-consent-gate")).to.exist;
      // once only
      expect(builder.__serverShellPage).to.equal(null);
      expect(
        Builder().prototype._keepServerContent.call(builder, theme),
      ).to.equal(false);
    } finally {
      store.activeId = before;
      host.remove();
      HaxConsent.clearAll();
    }
  });

  it("puts the content in again when another page is active", () => {
    const before = store.activeId;
    store.activeId = "item-2";
    const { host, theme } = keptPage("<p>x</p>");
    try {
      expect(
        Builder().prototype._keepServerContent.call(
          { __serverShellPage: "item-1" },
          theme,
        ),
      ).to.equal(false);
      expect(
        Builder().prototype._keepServerContent.call(
          { __serverShellPage: null },
          theme,
        ),
      ).to.equal(false);
    } finally {
      store.activeId = before;
      host.remove();
    }
  });
});

describe("a server-drawn theme's first-paint styles", () => {
  it("keep the DDD reset, which lays out the page title drawn in the theme", async () => {
    const { DDDSuper } = await import("@haxtheweb/d-d-d/d-d-d.js");
    const { DDDReset } = await import("@haxtheweb/d-d-d/lib/DDDStyles.js");
    class DrawnTheme extends DDDSuper(HAXCMSLitElementTheme) {}
    globalThis.customElements.define("test-drawn-ddd-theme", DrawnTheme);
    expect(HAXCMSLitElementTheme.ssrKeepsDDDReset).to.equal(true);
    expect(DrawnTheme.elementStyles).to.include(DDDReset);
    expect(DrawnTheme.ssrStyles).to.include(DDDReset);
  });
});

describe("the page title a server drew", () => {
  it("stands in site-active-title until the store has the page's title", async () => {
    await import("../lib/ui-components/active-item/site-active-title.js");
    class TitleTheme extends HAXCMSLitElementTheme {
      static get serverTakeoverTimeout() {
        return 30;
      }
      render() {
        return html`<site-active-title></site-active-title><slot></slot>`;
      }
    }
    const tag = "test-shell-title-theme";
    const host = parse(
      shellMarkup(tag).replace(
        '<header class="from-server">Server header</header>',
        "<site-active-title><h1> Drawn   title </h1></site-active-title>",
      ),
    );
    const theme = host.querySelector(tag);
    try {
      globalThis.customElements.define(tag, TitleTheme);
      expect(theme.serverPageTitle).to.equal("Drawn title");
      await theme.updateComplete;
      const title = theme.shadowRoot.querySelector("site-active-title");
      await title.updateComplete;
      // a store without the page yet: the drawn title stays
      expect(title.querySelector("h1").textContent.trim()).to.equal(
        "Drawn title",
      );
      title._setTitle("");
      await title.updateComplete;
      expect(title.querySelector("h1").textContent.trim()).to.equal(
        "Drawn title",
      );
      // the store's title takes over, and from then on it is the store's
      title._setTitle("From the store");
      await title.updateComplete;
      expect(title.querySelector("h1").textContent.trim()).to.equal(
        "From the store",
      );
      title._setTitle("");
      await title.updateComplete;
      expect(title.querySelector("h1")).to.equal(null);
    } finally {
      host.remove();
    }
  });

  it("the light DOM copy of the title is never shown, and goes when the theme draws", async () => {
    await import("../lib/ui-components/active-item/site-active-title.js");
    class CopiedTitleTheme extends HAXCMSLitElementTheme {
      static get serverTakeoverTimeout() {
        return 30;
      }
      render() {
        return html`<site-active-title></site-active-title><slot></slot>`;
      }
    }
    const tag = "test-shell-copied-title-theme";
    // what haxcms-nodejs staticPages lightPageTitle adds: the drawn h1 stays
    // in the shadow root, a text copy goes in light DOM in a slot no theme has
    const host = parse(
      shellMarkup(tag)
        .replace(
          '<header class="from-server">Server header</header>',
          "<site-active-title><h1> Drawn   title </h1></site-active-title>",
        )
        .replace(
          "<p>Page text</p>",
          '<p>Page text</p><h1 slot="haxcms-page-title" data-haxcms-page-title>Drawn title</h1>',
        ),
    );
    const theme = host.querySelector(tag);
    try {
      // before the theme's code: the copy is assigned to no slot, so it is
      // not drawn; the page content stays in the default slot
      const copy = theme.querySelector(":scope > h1[data-haxcms-page-title]");
      expect(copy.assignedSlot).to.equal(null);
      expect(copy.getBoundingClientRect().height).to.equal(0);
      const content = theme.shadowRoot.querySelector("slot:not([name])");
      expect(content.assignedElements().includes(copy)).to.equal(false);
      globalThis.customElements.define(tag, CopiedTitleTheme);
      expect(theme.serverPageTitle).to.equal("Drawn title");
      await theme.updateComplete;
      const title = theme.shadowRoot.querySelector("site-active-title");
      await title.updateComplete;
      expect(title.querySelector("h1").textContent.trim()).to.equal(
        "Drawn title",
      );
      // the copy is gone: it can never be read as page content
      expect(
        theme.querySelector(":scope > h1[data-haxcms-page-title]"),
      ).to.equal(null);
      expect(theme.querySelector("p").textContent).to.equal("Page text");
    } finally {
      host.remove();
    }
  });

  it("a site-active-title outside a drawn theme starts empty", async () => {
    await import("../lib/ui-components/active-item/site-active-title.js");
    const title = globalThis.document.createElement("site-active-title");
    globalThis.document.body.appendChild(title);
    try {
      await title.updateComplete;
      expect(title.__serverTitleFallback).to.not.equal(true);
    } finally {
      title.remove();
    }
  });
});

describe("a server-drawn theme waits for its page's data", () => {
  it("keeps the server's copy on screen until then, then draws in one go", async () => {
    class WaitsAWhile extends HAXCMSLitElementTheme {
      static get serverTakeoverTimeout() {
        return 400;
      }
      render() {
        return html`<header class="from-client">Client header</header>
          <main><slot></slot></main>`;
      }
    }
    const tag = "test-shell-theme-waits";
    const host = parse(shellMarkup(tag));
    const theme = host.querySelector(tag);
    try {
      globalThis.customElements.define(tag, WaitsAWhile);
      await new Promise((r) => requestAnimationFrame(() => r()));
      expect(theme.hasUpdated).to.equal(false);
      expect(theme.shadowRoot.querySelector(".from-server")).to.not.equal(null);
      expect(theme.shadowRoot.querySelector(".from-client")).to.equal(null);
      // the wait ends (here by the test theme's short timeout)
      await theme.updateComplete;
      expect(theme.hasUpdated).to.equal(true);
      expect(theme.shadowRoot.querySelector(".from-server")).to.equal(null);
      expect(theme.shadowRoot.querySelectorAll(".from-client").length).to.equal(
        1,
      );
    } finally {
      host.remove();
    }
  });

  it("draws as soon as the store holds its page", async () => {
    const prevManifest = store.manifest;
    const prevActive = store.activeId;
    class WaitsLong extends HAXCMSLitElementTheme {
      static get serverTakeoverTimeout() {
        return 60000;
      }
      render() {
        return html`<p class="from-client">client</p>`;
      }
    }
    const tag = "test-shell-theme-store";
    const host = parse(shellMarkup(tag).replace('"item-1"', '"item-ready"'));
    const theme = host.querySelector(tag);
    try {
      globalThis.customElements.define(tag, WaitsLong);
      await nextFrames();
      expect(theme.hasUpdated).to.equal(false);
      store.manifest = {
        items: [{ id: "item-ready", title: "Ready", metadata: {} }],
        metadata: {},
      };
      store.activeId = "item-ready";
      await theme.updateComplete;
      expect(theme.hasUpdated).to.equal(true);
      expect(theme.shadowRoot.querySelector(".from-client")).to.not.equal(null);
    } finally {
      store.activeId = prevActive;
      store.manifest = prevManifest;
      host.remove();
    }
  });

  it("a theme that wasn't drawn by a server renders right away", async () => {
    const { tag, define } = defineShellTheme();
    define();
    const theme = globalThis.document.createElement(tag);
    globalThis.document.body.appendChild(theme);
    try {
      await theme.updateComplete;
      expect(theme.hasUpdated).to.equal(true);
      expect(!theme.__serverTakeover).to.equal(true);
    } finally {
      theme.remove();
    }
  });
});

describe("a server-drawn theme waits for the elements drawn in it", () => {
  it("draws once the elements the registry loads are defined", async () => {
    const prevManifest = store.manifest;
    const prevActive = store.activeId;
    const prevLoader = globalThis.WCAutoload;
    const asked = [];
    const prevRequest = prevLoader ? prevLoader.requestAvailability : null;
    const loader = prevLoader || { process: () => Promise.resolve() };
    loader.requestAvailability = () => ({
      registry: {
        list: { "x-drawn-later": "x-drawn-later.js" },
        loadDefinition: (tag) => asked.push(tag),
      },
    });
    globalThis.WCAutoload = loader;
    class WaitsForElements extends HAXCMSLitElementTheme {
      static get serverTakeoverTimeout() {
        return 60000;
      }
      render() {
        return html`<p class="from-client">client</p>`;
      }
    }
    const tag = "test-shell-theme-elements";
    const host = parse(
      shellMarkup(tag)
        .replace('"item-1"', '"item-elements"')
        .replace(
          "<slot></slot>",
          "<x-drawn-later></x-drawn-later><x-not-registered></x-not-registered><slot></slot>",
        ),
    );
    const theme = host.querySelector(tag);
    try {
      globalThis.customElements.define(tag, WaitsForElements);
      store.manifest = {
        items: [{ id: "item-elements", title: "Elements", metadata: {} }],
        metadata: {},
      };
      store.activeId = "item-elements";
      await waitUntil(() => asked.length > 0);
      // only what the registry knows is waited for
      expect(asked).to.deep.equal(["x-drawn-later"]);
      await nextFrames();
      expect(theme.hasUpdated).to.equal(false);
      globalThis.customElements.define(
        "x-drawn-later",
        class extends HTMLElement {},
      );
      await theme.updateComplete;
      expect(theme.hasUpdated).to.equal(true);
      expect(theme.shadowRoot.querySelector(".from-client")).to.not.equal(null);
    } finally {
      if (prevLoader) {
        prevLoader.requestAvailability = prevRequest;
      }
      globalThis.WCAutoload = prevLoader;
      store.activeId = prevActive;
      store.manifest = prevManifest;
      host.remove();
    }
  });
});

describe("store-fed parts have the site's data in their first render", () => {
  // as on the server, where Lit SSR runs the constructor and willUpdate only
  const manifest = {
    items: [
      {
        id: "a",
        title: "Section",
        slug: "section",
        parent: null,
        order: 0,
        metadata: {},
      },
      {
        id: "b",
        title: "Page",
        slug: "section/page",
        parent: "a",
        order: 0,
        metadata: {},
      },
      {
        id: "c",
        title: "Other",
        slug: "other",
        parent: null,
        order: 1,
        metadata: {},
      },
    ],
    metadata: {},
  };
  let prevManifest;
  let prevActive;
  beforeEach(() => {
    prevManifest = store.manifest;
    prevActive = store.activeId;
    store.manifest = manifest;
    store.activeId = "b";
  });
  afterEach(() => {
    store.activeId = prevActive;
    store.manifest = prevManifest;
  });

  it("site-breadcrumb has the trail", async () => {
    await import("../lib/ui-components/navigation/site-breadcrumb.js");
    const el = globalThis.document.createElement("site-breadcrumb");
    el.willUpdate(new Map());
    expect(el.items.map((i) => i.title)).to.deep.equal(["Section", "Page"]);
  });

  it("site-top-menu lists the top level pages", async () => {
    await import("../lib/ui-components/navigation/site-top-menu.js");
    const el = globalThis.document.createElement("site-top-menu");
    el.willUpdate(new Map());
    expect(el.__items.map((i) => i.title)).to.deep.equal(["Section", "Other"]);
  });
});

describe("a server-drawn theme waits for what it says it needs", () => {
  it("draws once serverTakeoverReady settles", async () => {
    const prevManifest = store.manifest;
    const prevActive = store.activeId;
    let ready;
    const needed = new Promise((r) => (ready = r));
    class NeedsASheet extends HAXCMSLitElementTheme {
      static get serverTakeoverTimeout() {
        return 60000;
      }
      serverTakeoverReady() {
        return needed;
      }
      render() {
        return html`<p class="from-client">client</p>`;
      }
    }
    const tag = "test-shell-theme-ready";
    const host = parse(shellMarkup(tag).replace('"item-1"', '"item-ready-2"'));
    const theme = host.querySelector(tag);
    try {
      globalThis.customElements.define(tag, NeedsASheet);
      store.manifest = {
        items: [{ id: "item-ready-2", title: "Ready", metadata: {} }],
        metadata: {},
      };
      store.activeId = "item-ready-2";
      await nextFrames();
      await nextFrames();
      expect(theme.hasUpdated).to.equal(false);
      ready();
      await theme.updateComplete;
      expect(theme.hasUpdated).to.equal(true);
      expect(theme.shadowRoot.querySelector(".from-client")).to.not.equal(null);
    } finally {
      store.activeId = prevActive;
      store.manifest = prevManifest;
      host.remove();
    }
  });
});
