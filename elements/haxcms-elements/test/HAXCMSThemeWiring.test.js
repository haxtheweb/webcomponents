// Tests for HAXCMSThemeWiring — the mixin and wiring class that connect
// HAXcms themes to the store. We register a thin test subclass that extends
// HAXCMSTheme(LitElement) and exercise the mixin's helper methods directly,
// plus the HAXCMSThemeWiring class's connect/disconnect/event-handler API.
import { fixture, expect, html, waitUntil } from "@open-wc/testing";
import { LitElement } from "lit";
// Direct import so istanbul instruments HAXCMSThemeWiring.js
import {
  HAXCMSTheme,
  HAXCMSThemeWiring,
  startLearnerProgress,
} from "../lib/core/HAXCMSThemeWiring.js";
import { store } from "../lib/core/haxcms-site-store.js";
import { HAXCMSLearnerProgressMixin } from "../lib/core/utils/HAXCMSLearnerProgressMixin.js";

class TestThemeWiring extends HAXCMSTheme(LitElement) {
  static get tag() {
    return "test-theme-wiring";
  }
  render() {
    return html`<div id="contentcontainer">
      <div id="slot"><slot></slot></div>
    </div>`;
  }
}
customElements.define(TestThemeWiring.tag, TestThemeWiring);

const flush = async (el) => {
  await new Promise((r) => setTimeout(r, 0));
  await el.updateComplete;
};

function makeManifest() {
  return {
    id: "tw-site",
    title: "TW Site",
    metadata: {
      site: { name: "tw-site", lang: "en" },
      platform: {},
      theme: {
        element: "test-theme",
        variables: {
          image: "banner.jpg",
          icon: "icons:page",
          cssVariable: "blue",
          hexCode: "#ff0074",
        },
        regions: {
          header: null,
          sidebarFirst: null,
          sidebarSecond: null,
          contentTop: null,
          contentBottom: null,
          footerPrimary: null,
          footerSecondary: null,
        },
      },
    },
    items: [
      {
        id: "page-1",
        title: "Page One",
        slug: "page-1",
        location: "pages/page-1/index.html",
        order: 1,
        parent: null,
        indent: 0,
        metadata: {
          published: true,
          locked: false,
          status: "",
          created: 1,
          updated: 2,
        },
      },
      {
        id: "page-2",
        title: "Page Two",
        slug: "page-2",
        location: "pages/page-2/index.html",
        order: 2,
        parent: null,
        indent: 0,
        metadata: {
          published: true,
          locked: false,
          status: "",
          created: 1,
          updated: 3,
        },
      },
    ],
  };
}

// Learner progress is course work: a theme opts in with
// HAXCMSLearnerProgressMixin and every other theme never downloads it
// (haxtheweb/issues#3431)
class TestLearnerTheme extends HAXCMSLearnerProgressMixin(
  HAXCMSTheme(LitElement),
) {
  static get tag() {
    return "test-learner-theme";
  }
  render() {
    return html`<div id="contentcontainer">
      <div id="slot"><slot></slot></div>
    </div>`;
  }
}
customElements.define(TestLearnerTheme.tag, TestLearnerTheme);

const source = async (rel) =>
  (await fetch(new URL(rel, import.meta.url))).text();

describe("HAXCMSThemeWiring learner progress", () => {
  it("is not imported by the theme wiring or site-menu", async () => {
    const wiring = await source("../lib/core/HAXCMSThemeWiring.js");
    expect(wiring).to.not.match(/^import[^;]*haxcms-learner-progress\.js/m);
    const menu = await source("../lib/ui-components/navigation/site-menu.js");
    expect(menu).to.not.match(/^import[^;]*haxcms-learner-progress\.js/m);
    expect(menu).to.not.contain("LearnerProgress.start()");
  });

  it("is never downloaded for a theme that does not opt in", async () => {
    const el = await fixture(html`<test-theme-wiring></test-theme-wiring>`);
    await flush(el);
    expect(globalThis.HAXCMSLearnerProgressInstance).to.equal(undefined);
  });

  it("starts once a theme with HAXCMSLearnerProgressMixin connects", async () => {
    expect(TestLearnerTheme.learnerProgress).to.equal(true);
    const el = await fixture(html`<test-learner-theme></test-learner-theme>`);
    const progress = await startLearnerProgress();
    expect(el.isConnected).to.equal(true);
    expect(progress).to.exist;
    expect(progress.started).to.equal(true);
    expect(globalThis.HAXCMSLearnerProgressInstance).to.equal(progress);
  });
});

describe("HAXCMSTheme mixin helper methods", () => {
  let element;
  let saved = {};

  beforeEach(async () => {
    saved = {
      manifest: store.manifest,
      editMode: store.editMode,
      location: store.location,
    };
    store.manifest = makeManifest();
    store.editMode = false;
    store.location = null;
    element = await fixture(html`<test-theme-wiring></test-theme-wiring>`);
  });

  afterEach(() => {
    store.manifest = saved.manifest;
    store.editMode = saved.editMode;
    store.location = saved.location;
  });

  describe("following the manifest (haxtheweb/issues#3550)", () => {
    const siteColor = () =>
      globalThis.document.body.style.getPropertyValue("--haxcms-color");
    let title;
    let activeId;
    beforeEach(() => {
      title = globalThis.document.title;
      activeId = store.activeId;
      store.activeId = "page-1";
    });
    afterEach(() => {
      store.activeId = activeId;
      globalThis.document.title = title;
    });

    it("updates the document title when a page or the site is renamed", async () => {
      store.manifest.items[0].title = "Renamed page";
      await waitUntil(
        () => globalThis.document.title === "TW Site | Renamed page",
      );
      store.manifest.title = "Renamed site";
      await waitUntil(
        () => globalThis.document.title === "Renamed site | Renamed page",
      );
    });

    it("updates the accent color and site color when they change", async () => {
      store.manifest.metadata.theme.variables.cssVariable =
        "--simple-colors-default-theme-green-7";
      await waitUntil(() => element.accentColor === "green");
      expect(siteColor()).to.equal(
        "var(--simple-colors-default-theme-green-7)",
      );
      store.manifest.metadata.theme.variables.cssVariable = null;
      await waitUntil(() => siteColor() === "#ff0074");
    });
  });

  describe("_getHexColor", () => {
    it("returns the shade-6 hex for a known SimpleColors color name", () => {
      // SimpleColorsSharedStyles is imported by HAXCMSThemeWiring, so
      // globalThis.SimpleColorsSharedStyles.colors should be available
      const hex = element._getHexColor("red");
      expect(typeof hex).to.equal("string");
      expect(hex.startsWith("#")).to.equal(true);
    });

    it("strips -text suffix from legacy materializeCSS names", () => {
      const hex1 = element._getHexColor("red");
      const hex2 = element._getHexColor("red-text");
      expect(hex1).to.equal(hex2);
    });

    it("returns #000000 for unknown color names", () => {
      expect(element._getHexColor("nonexistent-color")).to.equal("#000000");
    });
  });

  describe("_colorChanged", () => {
    it("sets hexColor from the color name when value is truthy", () => {
      element._colorChanged("red");
      expect(element.hexColor).to.exist;
      expect(typeof element.hexColor).to.equal("string");
    });

    it("does not set hexColor when value is falsy", () => {
      element.hexColor = "unchanged";
      element._colorChanged(null);
      expect(element.hexColor).to.equal("unchanged");
    });
  });

  describe("_editModeChanged", () => {
    it("syncs store.editMode and triggers style reapply when oldValue is defined", () => {
      let resizeFired = false;
      const handler = () => {
        resizeFired = true;
      };
      globalThis.addEventListener("resize", handler);
      try {
        element._editModeChanged(true, false);
        expect(store.editMode).to.equal(true);
        expect(resizeFired).to.equal(true);
      } finally {
        globalThis.removeEventListener("resize", handler);
      }
    });

    it("is a no-op when oldValue is undefined (first set)", () => {
      store.editMode = false;
      element._editModeChanged(true, undefined);
      expect(store.editMode).to.equal(false);
    });
  });

  describe("_contentContainerChanged", () => {
    it("connects wiring when container is first set", () => {
      const container = element.shadowRoot.querySelector("#contentcontainer");
      expect(() => {
        element._contentContainerChanged(container, undefined);
      }).to.not.throw();
    });

    it("disconnects and reconnects when container changes", () => {
      const container1 = element.shadowRoot.querySelector("#contentcontainer");
      element._contentContainerChanged(container1, undefined);
      const container2 = document.createElement("div");
      expect(() => {
        element._contentContainerChanged(container2, container1);
      }).to.not.throw();
    });

    it("disconnects when container becomes null", () => {
      const container = element.shadowRoot.querySelector("#contentcontainer");
      element._contentContainerChanged(container, undefined);
      expect(() => {
        element._contentContainerChanged(null, container);
      }).to.not.throw();
    });
  });

  describe("_locationChanged", () => {
    it("is a no-op when newValue is falsy", () => {
      expect(() => element._locationChanged(null, undefined)).to.not.throw();
    });

    it("is a no-op when newValue has no route property", () => {
      expect(() => element._locationChanged({}, undefined)).to.not.throw();
    });

    it("sets activeId to first item when route name is home", async () => {
      store.activeId = null;
      element._locationChanged({ route: { name: "home" } }, undefined);
      await flush(element);
      // home route falls back to first item in routerManifest
      expect(store.activeId).to.equal("page-1");
    });

    it("sets activeId to configured homePageId when set", async () => {
      store.manifest.metadata.site.homePageId = "page-2";
      store.activeId = null;
      element._locationChanged({ route: { name: "home" } }, undefined);
      await flush(element);
      expect(store.activeId).to.equal("page-2");
      delete store.manifest.metadata.site.homePageId;
    });

    it("falls back to first item when configured homePageId does not exist", async () => {
      store.manifest.metadata.site.homePageId = "nonexistent";
      store.activeId = null;
      element._locationChanged({ route: { name: "home" } }, undefined);
      await flush(element);
      expect(store.activeId).to.equal("page-1");
      delete store.manifest.metadata.site.homePageId;
    });

    it("falls back to first item when configured homePageId is unpublished and not logged in", async () => {
      store.manifest.metadata.site.homePageId = "page-2";
      store.manifest.items[1].metadata.published = false;
      store.activeId = null;
      // isLoggedIn defaults to false when no jwt
      store.jwt = null;
      element._locationChanged({ route: { name: "home" } }, undefined);
      await flush(element);
      expect(store.activeId).to.equal("page-1");
      delete store.manifest.metadata.site.homePageId;
      store.manifest.items[1].metadata.published = true;
    });

    it("does not change activeId for non-home routes", () => {
      store.activeId = null;
      element._locationChanged({ route: { name: "page-1" } }, undefined);
      expect(store.activeId).to.equal(null);
    });
  });

  describe("__styleReapply", () => {
    it("dispatches a resize event on globalThis", () => {
      let resizeFired = false;
      const handler = () => {
        resizeFired = true;
      };
      globalThis.addEventListener("resize", handler);
      try {
        element.__styleReapply();
        expect(resizeFired).to.equal(true);
      } finally {
        globalThis.removeEventListener("resize", handler);
      }
    });
  });

  describe("disposeDisposers", () => {
    it("clears the __disposer array", () => {
      element.__disposer = [() => {}, () => {}];
      element.disposeDisposers();
      expect(element.__disposer.length).to.equal(0);
    });

    it("is a no-op when __disposer is undefined", () => {
      element.__disposer = undefined;
      expect(() => element.disposeDisposers()).to.not.throw();
    });
  });

  describe("wiring instance autorun lifecycle (issue 3106)", () => {
    it("establishes the watchdog autorun once and guards a double-push", () => {
      // the wiring instance created by the mixin constructor establishes
      // its editor-reconnect watchdog autorun exactly once
      expect(element.HAXCMSThemeWiring.__disposer.length).to.equal(1);
      element.HAXCMSThemeWiring.establishDisposers();
      expect(element.HAXCMSThemeWiring.__disposer.length).to.equal(1);
    });

    it("disposes the wiring watchdog when the theme disconnects", async () => {
      // previously nothing ever disposed the wiring instance's own
      // autorun, so every removed theme leaked a zombie watchdog that
      // kept watching the store (one per theme swap)
      expect(element.HAXCMSThemeWiring.__disposer.length).to.equal(1);
      element.remove();
      await flush(element);
      expect(element.__disposer.length).to.equal(0);
      expect(element.HAXCMSThemeWiring.__disposer.length).to.equal(0);
    });

    it("re-establishes the wiring watchdog on reconnect", async () => {
      const parent = element.parentNode;
      element.remove();
      await flush(element);
      expect(element.HAXCMSThemeWiring.__disposer.length).to.equal(0);
      parent.appendChild(element);
      await flush(element);
      expect(element.HAXCMSThemeWiring.__disposer.length).to.equal(1);
    });

    it("keeps trayStatus in sync after a disconnect and reconnect", async () => {
      // constructor-time autoruns are disposed on the first disconnect and
      // never re-created; connectedCallback re-pushes activeItemContent /
      // editMode and (issue 3106) trayStatus so a reconnected theme keeps
      // syncing trayStatus
      const savedTrayStatus = store.trayStatus;
      const parent = element.parentNode;
      element.remove();
      await flush(element);
      parent.appendChild(element);
      await flush(element);
      store.trayStatus = "opened";
      await flush(element);
      expect(element.trayStatus).to.equal("opened");
      store.trayStatus = savedTrayStatus;
      await flush(element);
    });
  });

  describe("resetActive", () => {
    it("pushes state and dispatches popstate and active-item-changed", () => {
      store.location = { baseUrl: "/" };
      let popstateFired = false;
      let activeItemChanged = false;
      const popstateHandler = () => {
        popstateFired = true;
      };
      const activeItemHandler = () => {
        activeItemChanged = true;
      };
      globalThis.addEventListener("popstate", popstateHandler);
      element.addEventListener("haxcms-active-item-changed", activeItemHandler);
      try {
        element.resetActive();
        expect(popstateFired).to.equal(true);
        expect(activeItemChanged).to.equal(true);
      } finally {
        globalThis.removeEventListener("popstate", popstateHandler);
        element.removeEventListener(
          "haxcms-active-item-changed",
          activeItemHandler,
        );
      }
    });
  });
});

describe("HAXCMSThemeWiring class methods", () => {
  let saved = {};

  beforeEach(() => {
    saved = {
      manifest: store.manifest,
      editMode: store.editMode,
      jwt: store.jwt,
      activeId: store.activeId,
    };
    store.manifest = makeManifest();
    store.editMode = false;
    store.jwt = null;
    store.activeId = null;
  });

  afterEach(() => {
    store.manifest = saved.manifest;
    store.editMode = saved.editMode;
    store.jwt = saved.jwt;
    store.activeId = saved.activeId;
  });

  // every wiring instance establishes a live watchdog autorun on
  // construction; track them so afterEach disposes each one instead of
  // leaking autoruns across the suite
  const created = [];
  const makeWiring = () => {
    const wiring = new HAXCMSThemeWiring(document.createElement("div"), false);
    created.push(wiring);
    return wiring;
  };

  afterEach(() => {
    created.forEach((wiring) => wiring.disposeDisposers());
    created.length = 0;
  });

  describe("disposeDisposers / establishDisposers (issue 3106)", () => {
    it("establishes the watchdog autorun once and guards a double-push", () => {
      const wiring = makeWiring();
      expect(wiring.__disposer.length).to.equal(1);
      wiring.establishDisposers();
      expect(wiring.__disposer.length).to.equal(1);
    });

    it("disposes the watchdog autorun and allows re-establishment", () => {
      const wiring = makeWiring();
      wiring.disposeDisposers();
      expect(wiring.__disposer.length).to.equal(0);
      wiring.establishDisposers();
      expect(wiring.__disposer.length).to.equal(1);
    });

    it("is a no-op when __disposer is undefined", () => {
      const wiring = makeWiring();
      // dispose first so nuking the array does not orphan the autorun
      wiring.disposeDisposers();
      wiring.__disposer = undefined;
      expect(() => wiring.disposeDisposers()).to.not.throw();
    });
  });

  describe("connect / disconnect", () => {
    it("connect adds event listeners and disconnect aborts them", () => {
      const wiring = makeWiring();
      const fakeEl = document.createElement("div");
      const injector = document.createElement("div");
      expect(() => wiring.connect(fakeEl, injector)).to.not.throw();
      // disconnect should abort the windowControllers
      expect(() => wiring.disconnect(fakeEl)).to.not.throw();
    });

    it("connect aborts previous windowControllers before creating new ones", () => {
      const wiring = makeWiring();
      const fakeEl = document.createElement("div");
      const injector = document.createElement("div");
      wiring.connect(fakeEl, injector);
      // connecting again should abort the first set
      expect(() => wiring.connect(fakeEl, injector)).to.not.throw();
      wiring.disconnect(fakeEl);
    });
  });

  describe("_globalEditChanged", () => {
    it("sets editMode on the bound element from event detail", () => {
      const wiring = makeWiring();
      const fakeEl = document.createElement("div");
      wiring._globalEditChanged.call(fakeEl, { detail: true });
      expect(fakeEl.editMode).to.equal(true);
    });
  });

  describe("_activeItemUpdate", () => {
    it("sets store.activeId from event detail id", () => {
      const wiring = makeWiring();
      const fakeEl = document.createElement("div");
      wiring._activeItemUpdate.call(fakeEl, {
        detail: { id: "page-1", title: "Page One" },
      });
      expect(store.activeId).to.equal("page-1");
    });

    it("sets document title from event detail title", () => {
      const wiring = makeWiring();
      const fakeEl = document.createElement("div");
      const originalTitle = globalThis.document.title;
      wiring._activeItemUpdate.call(fakeEl, {
        detail: { id: "page-1", title: "Page One" },
      });
      // the same "Site | Page" format the store and the backends use
      expect(globalThis.document.title).to.equal(store.documentTitle);
      expect(globalThis.document.title).to.include(" | Page One");
      globalThis.document.title = originalTitle;
    });

    it("sets document title to routerManifest title when no detail id", () => {
      const wiring = makeWiring();
      const fakeEl = document.createElement("div");
      const originalTitle = globalThis.document.title;
      wiring._activeItemUpdate.call(fakeEl, { detail: {} });
      expect(globalThis.document.title).to.equal(store.documentTitle);
      globalThis.document.title = originalTitle;
    });

    it("sets document title to routerManifest title when detail is falsy", () => {
      const wiring = makeWiring();
      const fakeEl = document.createElement("div");
      const originalTitle = globalThis.document.title;
      wiring._activeItemUpdate.call(fakeEl, { detail: null });
      expect(globalThis.document.title).to.equal(store.documentTitle);
      globalThis.document.title = originalTitle;
    });
  });

  describe("_triggerUpdate", () => {
    it("dispatches haxcms-active-item-changed on the bound element", () => {
      const wiring = makeWiring();
      const fakeEl = document.createElement("div");
      let received = false;
      fakeEl.addEventListener("haxcms-active-item-changed", () => {
        received = true;
      });
      wiring._triggerUpdate.call(fakeEl, {});
      expect(received).to.equal(true);
    });
  });

  describe("first content insert", () => {
    let saved;
    beforeEach(() => {
      saved = store.activeItemContent;
    });
    afterEach(() => {
      store.activeItemContent = saved;
    });
    it("fills an empty theme with the page when nothing else is inserting it", async () => {
      store.activeItemContent = "<p>from the store</p>";
      const el = await fixture(html`<test-theme-wiring></test-theme-wiring>`);
      await new Promise((r) => setTimeout(r, 80));
      expect(el.querySelector("p")).to.not.equal(null);
      expect(el.querySelector("p").textContent).to.equal("from the store");
    });
    it("sanitizes the page before it is inserted but keeps authored markup", async () => {
      store.activeItemContent =
        '<p><img src="x" onerror="globalThis.__wiringXSS = 1"> <a href="javascript:void(0)">x</a></p>' +
        '<my-element data-keep="1" some-prop="2"><template><script>ok()</script></template></my-element>' +
        '<iframe src="https://example.org/embed" srcdoc="<b>no</b>"></iframe><base href="https://evil.example/">';
      const el = await fixture(html`<test-theme-wiring></test-theme-wiring>`);
      await new Promise((r) => setTimeout(r, 150));
      expect(globalThis.__wiringXSS).to.equal(undefined);
      expect(el.querySelector("[onerror]")).to.equal(null);
      expect(el.querySelector("a").hasAttribute("href")).to.equal(false);
      expect(el.querySelector("base")).to.equal(null);
      const custom = el.querySelector("my-element");
      expect(custom.getAttribute("data-keep")).to.equal("1");
      expect(custom.getAttribute("some-prop")).to.equal("2");
      // template contents stay parseable as a code sample
      expect(custom.querySelector("template")).to.not.equal(null);
      const iframe = el.querySelector("iframe");
      // a cross-origin frame waits for the visitor's consent: its authored
      // URL is kept aside, nothing is requested, and the panel stands in front
      expect(iframe.getAttribute("data-hax-consent-src")).to.equal(
        "https://example.org/embed",
      );
      expect(iframe.hasAttribute("src")).to.equal(false);
      expect(iframe.previousElementSibling.tagName).to.equal(
        "HAX-CONSENT-GATE",
      );
      expect(iframe.hasAttribute("srcdoc")).to.equal(false);
    });
    it("leaves the insert to the site builder when it says one is on its way", async () => {
      store.activeItemContent = "<p>from the store</p>";
      const el = document.createElement("test-theme-wiring");
      el.__haxcmsContentPending = true;
      const host = await fixture(html`<div></div>`);
      host.appendChild(el);
      await new Promise((r) => setTimeout(r, 80));
      expect(el.childNodes.length).to.equal(0);
    });
    it("fills a theme swapped in during Theme Preview with the Specimen page", async () => {
      store.activeItemContent = "<p>from the store</p>";
      store.themePreviewSpecimen = true;
      try {
        const el = await fixture(html`<test-theme-wiring></test-theme-wiring>`);
        await waitUntil(() => el.querySelector("blockquote"), "specimen drawn");
        expect(el.textContent).to.not.contain("from the store");
      } finally {
        store.themePreviewSpecimen = false;
      }
    });
  });
});
