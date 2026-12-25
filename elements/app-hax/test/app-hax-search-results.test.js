import { fixture, expect, html, waitUntil } from "@open-wc/testing";
import { setViewport } from "@web/test-runner-commands";

globalThis.appSettings = {};

const { store } = await import("../lib/v2/AppHaxStore.js");
const { AppHaxSearchResults } =
  await import("../lib/v2/app-hax-search-results.js");

function createSearchResults() {
  const el = new AppHaxSearchResults();
  el.searchItems = [];
  el.displayItems = [];
  el.sortOption = "newest";
  return el;
}

describe("AppHaxSearchResults pure logic", () => {
  describe("static tag", () => {
    it("has correct tag name", () => {
      expect(AppHaxSearchResults.tag).to.equal("app-hax-search-results");
    });
  });

  describe("constructor defaults", () => {
    it("initializes with default properties", () => {
      const el = createSearchResults();
      expect(el.searchItems).to.deep.equal([]);
      expect(el.displayItems).to.deep.equal([]);
      expect(el.searchTerm).to.equal("");
      expect(el.dark).to.be.false;
      expect(el.currentIndex).to.equal(1);
      expect(el.totalItems).to.equal(0);
      expect(el.sortOption).to.equal("newest");
    });
  });

  describe("getSortedItems", () => {
    let el;
    beforeEach(() => {
      el = createSearchResults();
    });
    it("returns empty array when displayItems is empty", () => {
      el.displayItems = [];
      expect(el.getSortedItems().length).to.equal(0);
    });
    it("returns empty array when displayItems is not array", () => {
      el.displayItems = null;
      expect(el.getSortedItems().length).to.equal(0);
    });
    it("sorts by az (title ascending)", () => {
      el.displayItems = [
        { title: "Zebra" },
        { title: "Apple" },
        { title: "Banana" },
      ];
      el.sortOption = "az";
      const result = el.getSortedItems();
      expect(result[0].title).to.equal("Apple");
      expect(result[1].title).to.equal("Banana");
      expect(result[2].title).to.equal("Zebra");
    });
    it("sorts by za (title descending)", () => {
      el.displayItems = [
        { title: "Apple" },
        { title: "Zebra" },
        { title: "Banana" },
      ];
      el.sortOption = "za";
      const result = el.getSortedItems();
      expect(result[0].title).to.equal("Zebra");
      expect(result[2].title).to.equal("Apple");
    });
    it("sorts by newest (updated descending)", () => {
      el.displayItems = [
        { title: "Old", metadata: { site: { updated: 1000 } } },
        { title: "New", metadata: { site: { updated: 3000 } } },
        { title: "Mid", metadata: { site: { updated: 2000 } } },
      ];
      el.sortOption = "newest";
      const result = el.getSortedItems();
      expect(result[0].title).to.equal("New");
      expect(result[1].title).to.equal("Mid");
      expect(result[2].title).to.equal("Old");
    });
    it("sorts by oldest (updated ascending)", () => {
      el.displayItems = [
        { title: "New", metadata: { site: { updated: 3000 } } },
        { title: "Old", metadata: { site: { updated: 1000 } } },
        { title: "Mid", metadata: { site: { updated: 2000 } } },
      ];
      el.sortOption = "oldest";
      const result = el.getSortedItems();
      expect(result[0].title).to.equal("Old");
      expect(result[1].title).to.equal("Mid");
      expect(result[2].title).to.equal("New");
    });
    it("sorts by theme name", () => {
      el.displayItems = [
        { title: "A", metadata: { theme: { element: "zeta-theme" } } },
        { title: "B", metadata: { theme: { element: "alpha-theme" } } },
      ];
      el.sortOption = "theme";
      store.themesData = {};
      const result = el.getSortedItems();
      expect(result[0].title).to.equal("B");
      expect(result[1].title).to.equal("A");
    });
    it("defaults to az for unknown sort option", () => {
      el.displayItems = [{ title: "Zebra" }, { title: "Apple" }];
      el.sortOption = "unknown";
      const result = el.getSortedItems();
      expect(result[0].title).to.equal("Apple");
    });
    it("handles missing title in sort", () => {
      el.displayItems = [
        { title: "Zebra" },
        {}, // no title
        { title: "Apple" },
      ];
      el.sortOption = "az";
      const result = el.getSortedItems();
      expect(result.length).to.equal(3);
    });
    it("handles missing metadata in date sort", () => {
      el.displayItems = [
        { title: "A", metadata: { site: { updated: 3000 } } },
        { title: "B" }, // no metadata
        { title: "C", metadata: { site: { updated: 1000 } } },
      ];
      el.sortOption = "newest";
      const result = el.getSortedItems();
      expect(result.length).to.equal(3);
    });
    it("uses theme name from themesData when available", () => {
      el.displayItems = [
        { title: "A", metadata: { theme: { element: "theme1" } } },
        { title: "B", metadata: { theme: { element: "theme2" } } },
      ];
      el.sortOption = "theme";
      store.themesData = {
        theme1: { name: "Zeta Theme" },
        theme2: { name: "Alpha Theme" },
      };
      const result = el.getSortedItems();
      expect(result[0].title).to.equal("B");
      expect(result[1].title).to.equal("A");
    });
  });

  describe("getThemeImage", () => {
    let el;
    beforeEach(() => {
      el = createSearchResults();
      store.themesData = {};
    });
    it("returns empty string when no theme element", () => {
      expect(el.getThemeImage({})).to.equal("");
    });
    it("returns empty string when theme not in themesData", () => {
      expect(
        el.getThemeImage({ metadata: { theme: { element: "unknown" } } }),
      ).to.equal("");
    });
    it("returns thumbnail when theme found", () => {
      store.themesData = { "my-theme": { thumbnail: "thumb.png" } };
      const result = el.getThemeImage({
        metadata: { theme: { element: "my-theme" } },
      });
      expect(result).to.equal("thumb.png");
    });
    it("returns empty when thumbnail is empty", () => {
      store.themesData = { "my-theme": { thumbnail: "" } };
      const result = el.getThemeImage({
        metadata: { theme: { element: "my-theme" } },
      });
      expect(result).to.equal("");
    });
  });

  describe("getItemDetails", () => {
    let el;
    beforeEach(() => {
      el = createSearchResults();
    });
    it("returns details object with created, updated, pages, url", () => {
      const item = {
        slug: "/sites/my-site",
        metadata: {
          site: { created: 1000, updated: 2000 },
          pageCount: 5,
        },
      };
      const details = el.getItemDetails(item);
      expect(details.created).to.equal(1000);
      expect(details.updated).to.equal(2000);
      expect(details.pages).to.equal(5);
      expect(details.url).to.equal("/sites/my-site");
    });
    it("defaults created to current time when missing", () => {
      const item = { slug: "/test" };
      const details = el.getItemDetails(item);
      expect(details.created).to.be.a("number");
      expect(details.url).to.equal("/test");
    });
    it("defaults pages to 0 when missing", () => {
      const item = { slug: "/test", metadata: { site: {} } };
      const details = el.getItemDetails(item);
      expect(details.pages).to.equal(0);
    });
  });

  describe("isAtStart / isAtEnd", () => {
    let el;
    beforeEach(() => {
      el = createSearchResults();
    });
    it("isAtStart returns true when shadowRoot is null", () => {
      expect(el.isAtStart).to.be.true;
    });
    it("isAtEnd returns true when shadowRoot is null", () => {
      expect(el.isAtEnd).to.be.true;
    });
  });

  describe("handleScroll", () => {
    let el;
    beforeEach(() => {
      el = createSearchResults();
    });
    it("does nothing when totalItems <= 1", () => {
      el.totalItems = 1;
      el.handleScroll({
        target: { scrollLeft: 100, scrollWidth: 500, clientWidth: 200 },
      });
      expect(el.currentIndex).to.equal(1);
    });
    it("sets currentIndex to totalItems when near end", () => {
      el.totalItems = 5;
      el.handleScroll({
        target: { scrollLeft: 300, scrollWidth: 500, clientWidth: 200 },
      });
      expect(el.currentIndex).to.equal(5);
    });
    it("calculates currentIndex based on scroll position", () => {
      el.totalItems = 10;
      el.handleScroll({
        target: { scrollLeft: 204, scrollWidth: 2000, clientWidth: 200 },
      });
      // itemWidth = 180 + 24 = 204; rawIndex = 204/204 = 1; floor(1) + 1 = 2
      expect(el.currentIndex).to.equal(2);
    });
  });
});

describe("AppHaxUserAccessModal pure logic", () => {
  let AppHaxUserAccessModal;
  let store;

  before(async () => {
    await import("../lib/v2/app-hax-user-access-modal.js");
    // The class is not exported, but it's registered as a custom element
    AppHaxUserAccessModal = customElements.get("app-hax-user-access-modal");
    store = (await import("../lib/v2/AppHaxStore.js")).store;
  });

  function createModal() {
    const el = new AppHaxUserAccessModal();
    el.username = "";
    el.error = "";
    el.loading = false;
    return el;
  }

  describe("static tag", () => {
    it("has correct tag name", () => {
      expect(AppHaxUserAccessModal.tag).to.equal("app-hax-user-access-modal");
    });
  });

  describe("constructor defaults", () => {
    it("initializes with default properties", () => {
      const el = createModal();
      expect(el.username).to.equal("");
      expect(el.loading).to.be.false;
      expect(el.error).to.equal("");
      expect(el.siteTitle).to.equal("");
    });
    it("has translation object", () => {
      const el = createModal();
      expect(el.t).to.be.an("object");
      expect(el.t.userAccess).to.equal("User Access");
      expect(el.t.cancel).to.equal("Cancel");
    });
  });

  describe("_handleUsernameInput", () => {
    let el;
    beforeEach(() => {
      el = createModal();
    });
    it("sets username from event target value", () => {
      el._handleUsernameInput({ target: { value: "newuser" } });
      expect(el.username).to.equal("newuser");
    });
    it("clears error when user types", () => {
      el.error = "some error";
      el._handleUsernameInput({ target: { value: "x" } });
      expect(el.error).to.equal("");
    });
  });

  describe("_handleKeydown", () => {
    let el;
    beforeEach(() => {
      el = createModal();
    });
    it("calls _handleAddUser on Enter when username has content and not loading", () => {
      let called = false;
      el.username = "testuser";
      el.loading = false;
      el._handleAddUser = () => {
        called = true;
      };
      el._handleKeydown({ key: "Enter" });
      expect(called).to.be.true;
    });
    it("says a user name is needed on Enter when username is empty", async () => {
      el.username = "  ";
      el._focusField = () => {};
      el._handleKeydown({ key: "Enter" });
      await Promise.resolve();
      // haxtheweb/issues#3540: empty Add User says why instead of nothing
      expect(el.error).to.equal(el.t.enterAUsername);
    });
    it("does not call _handleAddUser on Enter when loading", () => {
      let called = false;
      el.username = "testuser";
      el.loading = true;
      el._handleAddUser = () => {
        called = true;
      };
      el._handleKeydown({ key: "Enter" });
      expect(called).to.be.false;
    });
    it("calls _handleCancel on Escape", () => {
      let called = false;
      el._handleCancel = () => {
        called = true;
      };
      el._handleKeydown({ key: "Escape" });
      expect(called).to.be.true;
    });
    it("does nothing on other keys", () => {
      let addUserCalled = false;
      let cancelCalled = false;
      el._handleAddUser = () => {
        addUserCalled = true;
      };
      el._handleCancel = () => {
        cancelCalled = true;
      };
      el._handleKeydown({ key: "Tab" });
      expect(addUserCalled).to.be.false;
      expect(cancelCalled).to.be.false;
    });
  });

  describe("_handleCancel", () => {
    let el;
    beforeEach(() => {
      el = createModal();
    });
    it("dispatches simple-modal-hide event", () => {
      let fired = false;
      globalThis.addEventListener("simple-modal-hide", () => {
        fired = true;
      });
      el._handleCancel();
      globalThis.removeEventListener("simple-modal-hide", () => {});
      expect(fired).to.be.true;
    });
    it("restores body overflow", () => {
      document.body.style.overflow = "hidden";
      el._handleCancel();
      expect(document.body.style.overflow).to.equal("");
    });
  });

  describe("_closeModal", () => {
    let el;
    beforeEach(() => {
      el = createModal();
    });
    it("dispatches simple-modal-hide event", () => {
      let fired = false;
      globalThis.addEventListener("simple-modal-hide", () => {
        fired = true;
      });
      el._closeModal();
      globalThis.removeEventListener("simple-modal-hide", () => {});
      expect(fired).to.be.true;
    });
  });

  describe("_showSuccessToast", () => {
    let el;
    beforeEach(() => {
      el = createModal();
      el.username = "newuser";
    });
    it("calls store.toast with success message", () => {
      let captured = null;
      const origToast = store.toast;
      store.toast = (msg, duration, extras) => {
        captured = { msg, duration, extras };
      };
      el._showSuccessToast();
      store.toast = origToast;
      expect(captured).to.exist;
      expect(captured.msg).to.equal("User access granted successfully!");
      expect(captured.duration).to.equal(4000);
      expect(captured.extras.userName).to.equal("newuser");
    });
  });

  describe("_handleAddUser", () => {
    let el;
    beforeEach(() => {
      el = createModal();
    });
    it("returns early when username is empty", async () => {
      el.username = "";
      await el._handleAddUser();
      expect(el.loading).to.be.false;
    });
    it("returns early when username is whitespace", async () => {
      el.username = "   ";
      await el._handleAddUser();
      expect(el.loading).to.be.false;
    });
    it("sets error when _addUserAccess throws", async () => {
      el.username = "testuser";
      el._addUserAccess = async () => {
        throw new Error("Network");
      };
      await el._handleAddUser();
      expect(el.error).to.include("Network error");
      expect(el.loading).to.be.false;
    });
    it("sets error when response status is not success", async () => {
      el.username = "testuser";
      el._addUserAccess = async () => ({ status: "error" });
      el._handleCancel = () => {}; // prevent modal close side effects
      await el._handleAddUser();
      expect(el.error).to.equal("User not found or unauthorized");
    });
    it("shows toast and resets username on success", async () => {
      el.username = "testuser";
      el._addUserAccess = async () => ({ status: "success" });
      el._handleCancel = () => {};
      let toastCalled = false;
      const origToast = store.toast;
      store.toast = () => {
        toastCalled = true;
      };
      await el._handleAddUser();
      store.toast = origToast;
      expect(toastCalled).to.be.true;
      expect(el.username).to.equal("");
      expect(el.loading).to.be.false;
    });
    it("plays success sound on success", async () => {
      el.username = "testuser";
      el._addUserAccess = async () => ({ status: "success" });
      el._handleCancel = () => {};
      let soundPlayed = null;
      store.appEl = {
        playSound: (s) => {
          soundPlayed = s;
        },
      };
      await el._handleAddUser();
      store.appEl = null;
      expect(soundPlayed).to.equal("success");
    });
  });

  describe("_addUserAccess", () => {
    let el;
    beforeEach(() => {
      el = createModal();
    });
    it("throws when no active site", async () => {
      store.activeSiteId = null;
      store.manifest = { items: [] };
      try {
        await el._addUserAccess("testuser");
        expect.fail("should have thrown");
      } catch (e) {
        expect(e.message).to.include("site name");
      }
    });
    it("throws when active site has no name", async () => {
      store.activeSiteId = "test";
      store.manifest = { items: [{ id: "test" }] };
      try {
        await el._addUserAccess("testuser");
        expect.fail("should have thrown");
      } catch (e) {
        expect(e.message).to.include("site name");
      }
    });
    it("uses activeSite.name when available", async () => {
      store.activeSiteId = "test";
      store.manifest = { items: [{ id: "test", name: "my-site" }] };
      store.AppHaxAPI = {
        makeCall: async (call, data) => ({ status: "success", call, data }),
      };
      const result = await el._addUserAccess("testuser");
      expect(result.status).to.equal("success");
      expect(result.data.siteName).to.equal("my-site");
    });
    it("uses activeSite.metadata.site.name as fallback", async () => {
      store.activeSiteId = "test";
      store.manifest = {
        items: [{ id: "test", metadata: { site: { name: "fallback-name" } } }],
      };
      store.AppHaxAPI = {
        makeCall: async (call, data) => ({ status: "success", call, data }),
      };
      const result = await el._addUserAccess("testuser");
      expect(result.data.siteName).to.equal("fallback-name");
    });
  });
});

describe("AppHaxSearchResults render", () => {
  const displayItems = [
    {
      id: "site-1",
      title: "Site One",
      slug: "/sites/site-one",
      author: "Author One",
      description: "First site",
      metadata: {
        site: { created: 1600000000, updated: 1700000000 },
        pageCount: 4,
        theme: {
          element: "my-theme",
          variables: { cssVariable: "--simple-colors-default-theme-blue-7" },
        },
      },
    },
    {
      id: "site-2",
      title: "Site Two",
      slug: "/sites/site-two",
      author: "Author Two",
      description: "Second site",
      metadata: {
        site: { created: 1500000000, updated: 1650000000 },
        pageCount: 2,
      },
    },
  ];

  afterEach(() => {
    store.themesData = {};
    store.appEl = null;
  });

  it("renders site cards for display items with theme thumbnails", async () => {
    store.themesData = {
      "my-theme": {
        thumbnail: "@haxtheweb/my-theme/lib/thumb.png",
        name: "My Theme",
      },
    };
    const el = await fixture(
      html`<app-hax-search-results></app-hax-search-results>`,
    );
    el.displayItems = displayItems;
    el.sortOption = "az";
    await el.updateComplete;
    expect(el.shadowRoot.querySelectorAll("app-hax-site-bar").length).to.equal(
      2,
    );
    // @haxtheweb/ package thumbnails resolve to a URL for the package path
    const resolved = el.getThemeImage(displayItems[0]);
    expect(resolved).to.include("my-theme/lib/thumb.png");
    // cards present means no-results block is absent
    expect(el.shadowRoot.querySelector("#noResult")).to.not.exist;
  });

  it("brings a new site's card into view without taking focus from a dialog (haxtheweb/issues#3559 S82)", async () => {
    const el = await fixture(
      html`<app-hax-search-results
        style="display:block;width:220px"
      ></app-hax-search-results>`,
    );
    el.displayItems = displayItems.map((shown) => ({
      ...shown,
      metadata: {
        ...shown.metadata,
        site: { ...shown.metadata.site, name: shown.id },
      },
    }));
    el.totalItems = displayItems.length;
    await el.updateComplete;
    const row = el.shadowRoot.querySelector("#results");
    const cards = [...el.shadowRoot.querySelectorAll("app-hax-site-bar")];
    const focused = [];
    cards.forEach((card) => {
      card.focusOptions = () => focused.push(card.dataset.siteName);
    });
    const name = cards[1].dataset.siteName;
    const show = (detail) =>
      globalThis.dispatchEvent(
        new CustomEvent("app-hax-focus-site", { detail }),
      );
    row.scrollLeft = 0;
    show({ name, focus: false });
    await waitUntil(() => row.scrollLeft > 0, "the card is scrolled to");
    expect(focused).to.deep.equal([]);
    show({ name });
    await waitUntil(() => focused.length === 1, "the card takes focus");
    expect(focused).to.deep.equal([name]);
  });

  it("shows no arrows when every card is in view, and a new search starts at the first card", async () => {
    const el = await fixture(
      html`<app-hax-search-results
        style="display:block;width:2400px"
      ></app-hax-search-results>`,
    );
    await setViewport({ width: 1400, height: 800 });
    el.displayItems = displayItems;
    el.totalItems = displayItems.length;
    await el.updateComplete;
    // measured here too: a test page in the background gets no resize
    // callbacks until it draws
    await waitUntil(() => {
      el._measureFit();
      return el._fits === true;
    }, "two cards fit");
    await el.updateComplete;
    expect(el.shadowRoot.querySelector("#scroll-left-btn").hidden).to.equal(
      true,
    );
    expect(el.shadowRoot.querySelector("#scroll-right-btn").hidden).to.equal(
      true,
    );
    // narrow, the same cards overflow and the arrows come back
    el.style.width = "220px";
    await waitUntil(() => {
      el._measureFit();
      return el._fits === false;
    }, "cards overflow");
    await el.updateComplete;
    expect(el.shadowRoot.querySelector("#scroll-right-btn").hidden).to.equal(
      false,
    );
    const row = el.shadowRoot.querySelector("#results");
    row.scrollLeft = 120;
    el.searchTerm = "site";
    await el.updateComplete;
    // back at the start: the first card is whole (the row snaps to its
    // edge, a few px in because of the row's padding)
    await waitUntil(() => {
      const first = row.querySelector("li");
      return (
        first &&
        first.getBoundingClientRect().left >= row.getBoundingClientRect().left
      );
    }, "first card in view");
    expect(el.currentIndex).to.equal(1);
    await setViewport({ width: 800, height: 600 });
  });

  it("renders no-results messaging with the search term", async () => {
    const el = await fixture(
      html`<app-hax-search-results></app-hax-search-results>`,
    );
    el.displayItems = [];
    el.searchTerm = "kittens";
    await el.updateComplete;
    const noResult = el.shadowRoot.querySelector("#noResult");
    expect(noResult).to.exist;
    expect(noResult.textContent).to.include("kittens");
  });

  it("renders no-results prompting a new site without a search term", async () => {
    const el = await fixture(
      html`<app-hax-search-results></app-hax-search-results>`,
    );
    el.displayItems = [];
    el.searchTerm = "";
    await el.updateComplete;
    const noResult = el.shadowRoot.querySelector("#noResult");
    expect(noResult).to.exist;
    expect(noResult.textContent).to.include("Create a new site");
  });

  it("evaluates isAtStart / isAtEnd against the rendered results element", async () => {
    const el = await fixture(
      html`<app-hax-search-results></app-hax-search-results>`,
    );
    el.displayItems = displayItems;
    await el.updateComplete;
    expect(el.isAtStart).to.be.true;
    expect(el.isAtEnd).to.be.a("boolean");
  });

  it("scrolls the results list on demand", async () => {
    const el = await fixture(
      html`<app-hax-search-results></app-hax-search-results>`,
    );
    el.displayItems = displayItems;
    await el.updateComplete;
    const results = el.shadowRoot.querySelector("#results");
    expect(results).to.exist;
    // at the start, snapping fully back to 0
    el.scrollLeft();
    // shadow a scroll position so the far branch runs too
    Object.defineProperty(results, "scrollLeft", {
      value: 500,
      configurable: true,
    });
    el.scrollLeft();
    el.scrollRight();
    el.goToPage(2);
    expect(el.currentIndex).to.equal(2);
    delete results.scrollLeft;
  });

  it("toggles tabindex on site details through openedChanged", async () => {
    const el = await fixture(
      html`<app-hax-search-results></app-hax-search-results>`,
    );
    el.displayItems = displayItems;
    await el.updateComplete;
    store.appEl = { playSound: () => {} };
    const details = el.shadowRoot.querySelector("app-hax-site-details");
    expect(details).to.exist;
    el.openedChanged({ detail: { value: false } });
    expect(details.getAttribute("tabindex")).to.equal("-1");
    el.openedChanged({ detail: { value: true } });
    expect(details.hasAttribute("tabindex")).to.be.false;
  });
});

describe("AppHaxUserAccessModal render", () => {
  afterEach(() => {
    document.body.style.overflow = "";
  });

  it("renders all modal states and focuses the input after connecting", async () => {
    const el = await fixture(
      html`<app-hax-user-access-modal></app-hax-user-access-modal>`,
    );
    await el.updateComplete;
    expect(el.shadowRoot.querySelector("simple-fields-field#username")).to
      .exist;
    expect(document.body.style.overflow).to.equal("hidden");
    // empty username shows the placeholder character block
    expect(el.shadowRoot.querySelector(".empty-character")).to.exist;
    // populated states render their branches
    el.username = "btopol";
    el.siteTitle = "My Site";
    el.error = "User not found or unauthorized";
    el.loading = true;
    await el.updateComplete;
    expect(el.shadowRoot.querySelector("rpg-character")).to.exist;
    expect(el.shadowRoot.querySelector(".site-title").textContent).to.equal(
      "My Site",
    );
    expect(el.shadowRoot.querySelector(".error")).to.exist;
    expect(el.shadowRoot.querySelector(".loading")).to.exist;
    // firstUpdated focus timeout fires without issue
    await new Promise((r) => setTimeout(r, 150));
  });

  it("uses the HAX UI field and action bar: a labelled input, Cancel then Add User", async () => {
    const el = await fixture(
      html`<app-hax-user-access-modal></app-hax-user-access-modal>`,
    );
    await el.updateComplete;
    // a simple-fields field with its own label (haxtheweb/issues#3540)
    const field = el.shadowRoot.querySelector("simple-fields-field#username");
    expect(field).to.exist;
    expect(field.label).to.equal(el.t.enterUsername);
    expect(field.classList.contains("hax-ui-simple-field")).to.be.true;
    const buttons = [...el.shadowRoot.querySelectorAll(".buttons button")];
    expect(buttons.map((b) => b.classList.contains("primary"))).to.deep.equal([
      false,
      true,
    ]);
    // the dialog's titlebar already says User Access
    expect(el.shadowRoot.querySelector("h3")).to.equal(null);
    el.error = "User not found or unauthorized";
    await el.updateComplete;
    expect(el.shadowRoot.querySelector('[role="alert"] .error')).to.exist;
  });

  // simple-modal asks focusInitial where focus starts: the field, not the
  // close button (haxtheweb/issues#3542 C13)
  it("starts focus in the username field when the dialog asks", async () => {
    const el = await fixture(
      html`<app-hax-user-access-modal></app-hax-user-access-modal>`,
    );
    await el.updateComplete;
    globalThis.document.body.focus();
    el.focusInitial();
    const field = el.shadowRoot.querySelector("#username");
    await waitUntil(
      () => el.shadowRoot.activeElement === field,
      "username field focused",
    );
  });

  it("draws every name in the access list the same size, the owner's too", async () => {
    const el = await fixture(
      html`<app-hax-user-access-modal></app-hax-user-access-modal>`,
    );
    el.access = { owner: "ada", users: ["grace"] };
    await el.updateComplete;
    const names = [...el.shadowRoot.querySelectorAll(".person-name")];
    expect(names.length).to.equal(2);
    expect(getComputedStyle(names[0]).fontSize).to.equal(
      getComputedStyle(names[1]).fontSize,
    );
    expect(getComputedStyle(names[0]).fontWeight).to.equal(
      getComputedStyle(names[1]).fontWeight,
    );
  });

  it("sets siteTitle from the active site on first render", async () => {
    const savedActiveSiteId = store.activeSiteId;
    const savedManifest = store.manifest;
    store.activeSiteId = "site-9";
    store.manifest = { items: [{ id: "site-9", title: "Active Site Title" }] };
    const el = await fixture(
      html`<app-hax-user-access-modal></app-hax-user-access-modal>`,
    );
    await el.updateComplete;
    expect(el.siteTitle).to.equal("Active Site Title");
    store.activeSiteId = savedActiveSiteId;
    store.manifest = savedManifest;
  });
});

describe("AppHaxSearchResults card shape", () => {
  it("gives every card in the row the same height when one title wraps", async () => {
    // haxtheweb/issues#3542 C1: a card with a two-line title was taller
    const item = (id, title) => ({
      id,
      title,
      slug: `/${id}/`,
      description: "",
      metadata: { site: { name: id, created: 1, updated: 1 } },
    });
    const el = await fixture(
      html`<app-hax-search-results
        style="display:block;width:1200px"
      ></app-hax-search-results>`,
    );
    el.displayItems = [
      item("short", "Short"),
      item(
        "long",
        "A much longer site title that wraps onto two or three lines here",
      ),
      item("mid", "Middle"),
    ];
    el.searchTerm = "";
    await el.updateComplete;
    const bars = Array.from(el.shadowRoot.querySelectorAll("app-hax-site-bar"));
    expect(bars).to.have.length(3);
    await Promise.all(bars.map((bar) => bar.updateComplete));
    const heights = bars.map((bar) =>
      Math.round(bar.getBoundingClientRect().height),
    );
    expect(heights[0]).to.be.above(0);
    expect(new Set(heights).size).to.equal(1);
  });
});

describe("AppHaxSearchResults search and focus (haxtheweb/issues#3542 C4, C14)", () => {
  const sites = [
    {
      id: "s1",
      title: "Alpha",
      slug: "/sites/alpha",
      metadata: { site: { name: "alpha", updated: 2 } },
    },
    {
      id: "s2",
      title: "Beta",
      slug: "/sites/beta",
      metadata: { site: { name: "beta", updated: 1 } },
    },
  ];

  it("does not say there are no sites before the list has answered", async () => {
    const el = await fixture(
      html`<app-hax-search-results waiting></app-hax-search-results>`,
    );
    el.displayItems = [];
    await el.updateComplete;
    // counted, not compared: a failed comparison prints the whole element
    const empty = () => el.shadowRoot.querySelectorAll("#noResult").length;
    expect(empty()).to.equal(0);
    el.waiting = false;
    await el.updateComplete;
    expect(empty()).to.equal(1);
  });

  it("says how many sites a search leaves, and is not live as a whole", async () => {
    const el = await fixture(
      html`<app-hax-search-results></app-hax-search-results>`,
    );
    expect(el.shadowRoot.querySelectorAll("#site-count").length).to.equal(1);
    const count = el.shadowRoot.querySelector("#site-count");
    expect(count.getAttribute("role")).to.equal("status");
    el.displayItems = sites;
    el.searchTerm = "";
    await el.updateComplete;
    // nothing to say until someone searches
    expect(count.textContent.trim()).to.equal("");
    el.searchTerm = "a";
    await el.updateComplete;
    expect(count.textContent.trim()).to.equal(`Sites shown: ${sites.length}`);
    expect(
      el.shadowRoot.querySelectorAll(".carousel-container[aria-live]").length,
    ).to.equal(0);
  });

  it("the empty message keeps a space and the term as typed, with no pager", async () => {
    const el = await fixture(
      html`<app-hax-search-results></app-hax-search-results>`,
    );
    el.displayItems = [];
    el.searchTerm = "phys 212";
    el.displayTerm = "Phys 212";
    await el.updateComplete;
    const msg = el.shadowRoot.querySelector("#noResult").textContent;
    expect(msg.replace(/\s+/g, " ").trim()).to.equal('No results "Phys 212"');
    expect(el.shadowRoot.querySelector("#scroll-left-btn").hidden).to.equal(
      true,
    );
    expect(el.shadowRoot.querySelector("#scroll-right-btn").hidden).to.equal(
      true,
    );
  });

  it("a card stays with its site when the list changes", async () => {
    const el = await fixture(
      html`<app-hax-search-results></app-hax-search-results>`,
    );
    el.displayItems = [...sites];
    await el.updateComplete;
    const beta = el.shadowRoot.querySelector(
      'app-hax-site-bar[data-site-name="beta"]',
    );
    el.displayItems = [
      {
        id: "s3",
        title: "Alpha (copy)",
        slug: "/sites/alpha-1",
        metadata: { site: { name: "alpha-1", updated: 3 } },
      },
      ...sites,
    ];
    await el.updateComplete;
    expect(
      el.shadowRoot.querySelector('app-hax-site-bar[data-site-name="beta"]'),
    ).to.equal(beta);
  });

  it("focuses the new copy's card once it is listed", async () => {
    const el = await fixture(
      html`<app-hax-search-results></app-hax-search-results>`,
    );
    el.displayItems = [...sites];
    await el.updateComplete;
    globalThis.dispatchEvent(
      new CustomEvent("app-hax-focus-site", { detail: { name: "alpha-1" } }),
    );
    el.displayItems = [
      {
        id: "s3",
        title: "Alpha (copy)",
        slug: "/sites/alpha-1",
        metadata: { site: { name: "alpha-1", updated: 3 } },
      },
      ...sites,
    ];
    const card = () =>
      el.shadowRoot.querySelector('app-hax-site-bar[data-site-name="alpha-1"]');
    await waitUntil(
      () => card() && card().shadowRoot.activeElement,
      "focus on the new copy's card",
    );
    expect(card().shadowRoot.activeElement.id).to.equal(card().moreOptionsId);
  });
});

describe("app-hax-search-results when the sites list does not load", () => {
  let el;
  const box = () => el.shadowRoot.querySelector("#failed");
  const button = () => box().querySelector("button");
  beforeEach(async () => {
    store.manifest = {};
    store.sitesFailed = 0;
    el = await fixture(
      html`<app-hax-search-results waiting></app-hax-search-results>`,
    );
    el.displayItems = [];
    await el.updateComplete;
  });
  afterEach(() => {
    store.sitesFailed = 0;
  });

  it("says nothing while the list is on its way", () => {
    expect(box().textContent.trim()).to.equal("");
  });

  it("says so, and says it again when Try again fails", async () => {
    store.sitesFailed += 1;
    await waitUntil(() => button(), "no message");
    expect(box().querySelector("[role=alert]").textContent).to.contain(
      el.t.sitesFailed,
    );
    button().click();
    await el.updateComplete;
    expect(box().textContent, "emptied").to.not.contain(el.t.sitesFailed);
    expect(!!button(), "the button keeps its place").to.equal(true);
    store.sitesFailed += 1;
    await waitUntil(
      () => box().textContent.includes(el.t.sitesFailed),
      "second failure is not said",
      { timeout: 3000 },
    );
  });

  it("goes to the list Try again brought (WCAG 2.4.3)", async () => {
    store.sitesFailed += 1;
    await waitUntil(() => button(), "no message");
    button().focus();
    button().click();
    store.sitesFailed = 0;
    el.waiting = false;
    await waitUntil(
      () =>
        el.shadowRoot.activeElement ===
        el.shadowRoot.querySelector(".carousel-container"),
      "focus is not on the list",
    );
    expect(!!button()).to.equal(false);
  });

  it("leaves a list that is already here alone", async () => {
    el.waiting = false;
    store.sitesFailed += 1;
    await el.updateComplete;
    await el.updateComplete;
    expect(!!button()).to.equal(false);
  });
});
