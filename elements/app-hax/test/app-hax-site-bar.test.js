import { expect } from "@open-wc/testing";

globalThis.appSettings = {};

const { store } = await import("../lib/v2/AppHaxStore.js");
const { AppHaxSiteBars } = await import("../lib/v2/app-hax-site-bar.js");

function createSiteBar() {
  const el = new AppHaxSiteBars();
  el.siteId = "test-site";
  el.slug = "/sites/my-site";
  el.title = "My Site";
  return el;
}

describe("AppHaxSiteBars pure logic", () => {
  describe("static tag", () => {
    it("has correct tag name", () => {
      expect(AppHaxSiteBars.tag).to.equal("app-hax-site-bar");
    });
  });

  describe("constructor defaults", () => {
    it("initializes with default properties", () => {
      const el = createSiteBar();
      expect(el.showOptions).to.be.false;
      expect(el.inprogress).to.be.false;
      expect(el.siteId).to.equal("test-site");
      expect(el.description).to.equal("");
      expect(el.lastUpdatedTime).to.equal(0);
    });
    it("generates unique moreOptionsId per instance", () => {
      const el1 = new AppHaxSiteBars();
      const el2 = new AppHaxSiteBars();
      expect(el1.moreOptionsId).to.not.equal(el2.moreOptionsId);
    });
  });

  describe("getSiteMachineName", () => {
    let el;
    beforeEach(() => {
      el = createSiteBar();
    });
    it("returns empty string when slug is empty", () => {
      el.slug = "";
      expect(el.getSiteMachineName()).to.equal("");
    });
    it("returns empty string when slug is falsy", () => {
      el.slug = null;
      expect(el.getSiteMachineName()).to.equal("");
    });
    it("extracts last segment from path", () => {
      el.slug = "/sites/my-course";
      expect(el.getSiteMachineName()).to.equal("my-course");
    });
    it("handles trailing slash", () => {
      el.slug = "/sites/my-course/";
      expect(el.getSiteMachineName()).to.equal("my-course");
    });
    it("handles simple slug", () => {
      el.slug = "my-site";
      expect(el.getSiteMachineName()).to.equal("my-site");
    });
    it("handles nested path", () => {
      el.slug = "/tenant/sites/deep-site";
      expect(el.getSiteMachineName()).to.equal("deep-site");
    });
  });

  describe("getSiteRecord", () => {
    let el;
    beforeEach(() => {
      el = createSiteBar();
    });
    it("returns null when store.manifest has no items", () => {
      store.manifest = {};
      expect(el.getSiteRecord()).to.be.null;
    });
    it("returns null when store.manifest.items is not array", () => {
      store.manifest = { items: "not-array" };
      expect(el.getSiteRecord()).to.be.null;
    });
    it("returns null when site not found", () => {
      store.manifest = { items: [{ id: "other-site" }] };
      el.siteId = "missing-site";
      expect(el.getSiteRecord()).to.be.undefined;
    });
    it("returns the site record when found", () => {
      store.manifest = {
        items: [{ id: "test-site", title: "Test" }, { id: "other" }],
      };
      el.siteId = "test-site";
      const result = el.getSiteRecord();
      expect(result).to.exist;
      expect(result.id).to.equal("test-site");
    });
  });

  describe("handleKeydown", () => {
    let el;
    beforeEach(() => {
      el = createSiteBar();
    });
    it("calls callback on Enter", () => {
      let called = false;
      el.handleKeydown({ key: "Enter", preventDefault: () => {} }, () => {
        called = true;
      });
      expect(called).to.be.true;
    });
    it("calls callback on Space", () => {
      let called = false;
      el.handleKeydown({ key: " ", preventDefault: () => {} }, () => {
        called = true;
      });
      expect(called).to.be.true;
    });
    it("does not call callback on other keys", () => {
      let called = false;
      el.handleKeydown({ key: "Tab", preventDefault: () => {} }, () => {
        called = true;
      });
      expect(called).to.be.false;
    });
    it("prevents default on Enter", () => {
      let prevented = false;
      el.handleKeydown(
        {
          key: "Enter",
          preventDefault: () => {
            prevented = true;
          },
        },
        () => {},
      );
      expect(prevented).to.be.true;
    });
  });

  describe("triggerJsonDownload", () => {
    let el;
    let originalCreateObjectURL;
    let originalRevokeObjectURL;

    beforeEach(() => {
      el = createSiteBar();
      originalCreateObjectURL = globalThis.URL.createObjectURL;
      originalRevokeObjectURL = globalThis.URL.revokeObjectURL;
      globalThis.URL.createObjectURL = () => "blob:fake-url";
      globalThis.URL.revokeObjectURL = () => {};
    });
    afterEach(() => {
      globalThis.URL.createObjectURL = originalCreateObjectURL;
      globalThis.URL.revokeObjectURL = originalRevokeObjectURL;
    });
    it("creates download link and clicks it", () => {
      let clicked = false;
      // Stub createElement to track the anchor
      const originalCreate = document.createElement;
      let capturedAnchor = null;
      document.createElement = function (tag) {
        const node = originalCreate.call(this, tag);
        if (tag === "a") {
          capturedAnchor = node;
          node.click = () => {
            clicked = true;
          };
        }
        return node;
      };
      el.triggerJsonDownload({ test: "data" }, "test.json");
      document.createElement = originalCreate;
      expect(clicked).to.be.true;
      if (capturedAnchor) {
        expect(capturedAnchor.getAttribute("download")).to.equal("test.json");
      }
    });
    it("uses default filename when none provided", () => {
      const originalCreate = document.createElement;
      let capturedAnchor = null;
      document.createElement = function (tag) {
        const node = originalCreate.call(this, tag);
        if (tag === "a") {
          capturedAnchor = node;
          node.click = () => {};
        }
        return node;
      };
      el.triggerJsonDownload({ test: "data" });
      document.createElement = originalCreate;
      if (capturedAnchor) {
        expect(capturedAnchor.getAttribute("download")).to.equal(
          "site-template.json",
        );
      }
    });
    it("uses default filename for empty string", () => {
      const originalCreate = document.createElement;
      let capturedAnchor = null;
      document.createElement = function (tag) {
        const node = originalCreate.call(this, tag);
        if (tag === "a") {
          capturedAnchor = node;
          node.click = () => {};
        }
        return node;
      };
      el.triggerJsonDownload({ test: "data" }, "  ");
      document.createElement = originalCreate;
      if (capturedAnchor) {
        expect(capturedAnchor.getAttribute("download")).to.equal(
          "site-template.json",
        );
      }
    });
  });

  describe("cancelOperation", () => {
    let el;
    beforeEach(() => {
      el = createSiteBar();
      store.activeSiteOp = "copySite";
      store.activeSiteId = "test-site";
    });
    it("clears store active site op and id", () => {
      el.cancelOperation();
      expect(store.activeSiteOp).to.equal("");
      expect(store.activeSiteId).to.be.null;
    });
    it("dispatches simple-modal-hide event", () => {
      let fired = false;
      globalThis.addEventListener("simple-modal-hide", () => {
        fired = true;
      });
      el.cancelOperation();
      globalThis.removeEventListener("simple-modal-hide", () => {});
      expect(fired).to.be.true;
    });
  });

  describe("siteOperation", () => {
    let el;
    beforeEach(() => {
      el = createSiteBar();
      store.manifest = {
        items: [{ id: "test-site", metadata: { site: { name: "Test Site" } } }],
      };
      store.appEl = { playSound: () => {} };
    });
    afterEach(() => {
      store.appEl = null;
    });
    it("sets store activeSiteOp and activeSiteId", () => {
      el.siteOperation("copySite", "Copy", "icons:content-copy");
      expect(store.activeSiteOp).to.equal("copySite");
      expect(store.activeSiteId).to.equal("test-site");
    });
    it("plays click sound", () => {
      let soundPlayed = null;
      store.appEl = {
        playSound: (s) => {
          soundPlayed = s;
        },
      };
      el.siteOperation("copySite", "Copy", "icons:content-copy");
      expect(soundPlayed).to.equal("click");
    });
    it("does not throw when site not found", () => {
      el.siteId = "missing";
      expect(() =>
        el.siteOperation("copySite", "Copy", "icons:content-copy"),
      ).to.not.throw();
    });
  });

  describe("copySite/downloadSite/archiveSite", () => {
    let el;
    beforeEach(() => {
      el = createSiteBar();
      el.closeOptionsMenu = () => {};
      el.siteOperation = (op, name, _icon) => {
        el._lastOp = op;
        el._lastName = name;
      };
    });
    it("copySite calls siteOperation with copySite op", () => {
      el.copySite();
      expect(el._lastOp).to.equal("copySite");
      expect(el._lastName).to.equal("Copy");
    });
    // it changes nothing, so it starts without asking
    // (haxtheweb/issues#3559 S23)
    it("downloadSite starts right away, with one message", async () => {
      const api = store.AppHaxAPI;
      const toast = store.toast;
      const calls = [];
      const toasts = [];
      store.AppHaxAPI = {
        makeCall: async (op, data) => {
          calls.push([op, data.site.name]);
          return { status: 200, data: { link: "#site.zip" } };
        },
      };
      store.toast = (msg) => toasts.push(msg);
      el.getSiteRecord = () => ({
        id: "s1",
        metadata: { site: { name: "mine" } },
      });
      try {
        await el.downloadSite();
      } finally {
        store.AppHaxAPI = api;
        store.toast = toast;
      }
      expect(el._lastOp).to.equal(undefined);
      expect(calls).to.deep.equal([["downloadSite", "mine"]]);
      expect(toasts).to.deep.equal(["Getting mine ready to download"]);
    });
    it("archiveSite calls siteOperation with archiveSite op", () => {
      el.archiveSite();
      expect(el._lastOp).to.equal("archiveSite");
      expect(el._lastName).to.equal("Archive");
    });
  });

  describe("openCreateTemplateDialog", () => {
    let el;
    beforeEach(() => {
      el = createSiteBar();
    });
    it("does nothing when site is null", () => {
      expect(() => el.openCreateTemplateDialog(null)).to.not.throw();
    });
    it("does nothing when site has no metadata", () => {
      expect(() => el.openCreateTemplateDialog({ id: "x" })).to.not.throw();
    });
    it("does nothing when site.metadata has no site", () => {
      expect(() =>
        el.openCreateTemplateDialog({ metadata: {} }),
      ).to.not.throw();
    });
    it("creates modal when site has valid metadata", () => {
      const originalCreate = document.createElement;
      let modalCreated = false;
      document.createElement = function (tag) {
        const node = originalCreate.call(this, tag);
        if (tag === "app-hax-confirmation-modal") {
          modalCreated = true;
          node.openModal = () => {};
          node.addEventListener = () => {};
        }
        return node;
      };
      el.openCreateTemplateDialog({
        id: "test",
        metadata: { site: { name: "Test Site" } },
      });
      document.createElement = originalCreate;
      expect(modalCreated).to.be.true;
    });
  });

  describe("createTemplate", () => {
    let el;
    beforeEach(() => {
      el = createSiteBar();
      el.closeOptionsMenu = () => {};
    });
    it("returns early when no site record found", () => {
      store.manifest = { items: [] };
      expect(() => el.createTemplate()).to.not.throw();
    });
    it("opens dialog when site record found", () => {
      store.manifest = {
        items: [{ id: "test-site", metadata: { site: { name: "Test" } } }],
      };
      let dialogOpened = false;
      el.openCreateTemplateDialog = () => {
        dialogOpened = true;
      };
      el.createTemplate();
      expect(dialogOpened).to.be.true;
    });
  });

  describe("refreshTemplateResults", () => {
    let el;
    beforeEach(() => {
      el = createSiteBar();
    });
    it("does not throw when no filter found", () => {
      expect(() => el.refreshTemplateResults()).to.not.throw();
    });
    it("calls updateSkeletonResults when filter found in document", () => {
      let called = false;
      const fakeFilter = {
        updateSkeletonResults: () => {
          called = true;
        },
      };
      const originalQuery = document.querySelector;
      document.querySelector = () => fakeFilter;
      el.refreshTemplateResults();
      document.querySelector = originalQuery;
      expect(called).to.be.true;
    });
  });

  describe("downloadSiteSkeleton", () => {
    let el;
    beforeEach(() => {
      el = createSiteBar();
    });
    it("shows toast when API not configured", async () => {
      store.AppHaxAPI = {};
      let toastMsg = null;
      const origToast = store.toast;
      store.toast = (msg) => {
        toastMsg = msg;
      };
      await el.downloadSiteSkeleton({
        id: "x",
        metadata: { site: { name: "Test" } },
      });
      store.toast = origToast;
      expect(toastMsg).to.include("not configured");
    });
    it("shows toast when supportsCall returns false", async () => {
      store.AppHaxAPI = {
        makeCall: () => {},
        supportsCall: () => false,
      };
      let toastMsg = null;
      const origToast = store.toast;
      store.toast = (msg) => {
        toastMsg = msg;
      };
      await el.downloadSiteSkeleton({
        id: "x",
        metadata: { site: { name: "Test" } },
      });
      store.toast = origToast;
      expect(toastMsg).to.include("not configured");
    });
    it("returns early when siteName is empty", async () => {
      store.AppHaxAPI = {
        makeCall: () => {},
        supportsCall: () => true,
      };
      // Site without metadata.site.name
      expect(await el.downloadSiteSkeleton({ id: "x" })).to.be.undefined;
    });
  });

  describe("saveSiteAsTemplate", () => {
    let el;
    beforeEach(() => {
      el = createSiteBar();
    });
    it("shows toast when API not configured", async () => {
      store.AppHaxAPI = {};
      let toastMsg = null;
      const origToast = store.toast;
      store.toast = (msg) => {
        toastMsg = msg;
      };
      await el.saveSiteAsTemplate({
        id: "x",
        metadata: { site: { name: "Test" } },
      });
      store.toast = origToast;
      expect(toastMsg).to.include("not configured");
    });
    it("returns early when siteName is empty", async () => {
      store.AppHaxAPI = {
        makeCall: () => {},
        supportsCall: () => true,
      };
      expect(await el.saveSiteAsTemplate({ id: "x" })).to.be.undefined;
    });
  });

  describe("confirmOperation", () => {
    let el;
    beforeEach(() => {
      el = createSiteBar();
      store.activeSiteOp = "copySite";
      store.activeSiteId = "test-site";
      store.manifest = {
        items: [{ id: "test-site", metadata: { site: { name: "Test Site" } } }],
      };
      store.AppHaxAPI = {
        makeCall: async () => ({ status: 200 }),
        lastResponse: { copySite: { status: 200 } },
      };
      store.setProcessingVisual = () => {};
      store.clearProcessingVisual = () => {};
      store.refreshSiteListing = () => {};
      store.toast = () => {};
    });
    it("returns early when no active site", async () => {
      store.activeSiteId = null;
      store.manifest = { items: [] };
      expect(await el.confirmOperation()).to.be.undefined;
    });
    it("returns early when site not found in manifest", async () => {
      store.activeSiteId = "missing";
      store.manifest = { items: [{ id: "other" }] };
      expect(await el.confirmOperation()).to.be.undefined;
    });
  });
});

describe("AppHaxSiteBars site status (haxtheweb/issues#3455)", () => {
  it("says page check has not run without a status, so every card has a status line", async () => {
    const { fixture: fx, html: h } = await import("@open-wc/testing");
    const el = await fx(h`<app-hax-site-bar></app-hax-site-bar>`);
    const rows = el.shadowRoot.querySelectorAll(".status li");
    expect(rows.length).to.equal(1);
    expect(rows[0].textContent).to.contain("Page check not run");
    expect(rows[0].classList.contains("not-run")).to.be.true;
    expect(rows[0].querySelector(".ddd-indicator")).to.equal(null);
  });
  it("marks an archived site, keeps its page check, and offers only Restore and Download", async () => {
    const { fixture: fx, html: h } = await import("@open-wc/testing");
    const el = await fx(h`<app-hax-site-bar
      archived
      archived-name="old-1"
      .status=${{ archived: true, pageCheck: { state: "check", check: 2 } }}
    ></app-hax-site-bar>`);
    const rows = el.shadowRoot.querySelectorAll(".status li");
    expect(rows[0].textContent).to.contain("Archived");
    expect(
      rows[0].querySelector(".ddd-indicator").getAttribute("data-shape"),
    ).to.equal("ring");
    expect(rows[1].textContent).to.contain("2 to review");
    const labels = Array.from(
      el.shadowRoot.querySelectorAll(
        "simple-context-menu simple-toolbar-button",
      ),
    ).map((b) => b.getAttribute("label"));
    expect(labels).to.deep.equal(["Restore", "Download"]);
    expect(el.shadowRoot.querySelector("a.imageLink")).to.equal(null);
  });
  it("downloads an archived site by its folder name without restoring it", async () => {
    const prevApi = store.AppHaxAPI;
    const calls = [];
    store.AppHaxAPI = {
      makeCall: async (call, data) => {
        calls.push([call, data]);
        return {
          status: 200,
          data: { link: "/x/old-1-abc.zip", name: "old-1.zip" },
        };
      },
    };
    const el = createSiteBar();
    el.archived = true;
    el.archivedName = "old-1";
    const opened = [];
    el.openDownloadLink = (link, name) => opened.push([link, name]);
    try {
      await el.downloadArchivedSite();
    } finally {
      store.AppHaxAPI = prevApi;
    }
    expect(calls).to.deep.equal([
      ["downloadArchivedSite", { archivedName: "old-1" }],
    ]);
    expect(opened).to.deep.equal([["/x/old-1-abc.zip", "old-1.zip"]]);
  });
  it("opens no link when an archived download fails", async () => {
    const prevApi = store.AppHaxAPI;
    const prevToast = store.toast;
    const toasts = [];
    store.AppHaxAPI = {
      makeCall: async () => ({
        status: 404,
        data: { message: "Site not found" },
      }),
    };
    store.toast = (msg) => toasts.push(msg);
    const el = createSiteBar();
    el.archivedName = "gone";
    const opened = [];
    el.openDownloadLink = (link) => opened.push(link);
    try {
      await el.downloadArchivedSite();
    } finally {
      store.AppHaxAPI = prevApi;
      store.toast = prevToast;
    }
    expect(opened).to.deep.equal([]);
    // getting it ready, then why it stopped
    expect(toasts.length).to.equal(2);
  });
  // haxtheweb/issues#3508: the card is reused for another site when the list
  // changes, so a menu left open after an action moved onto that site and a
  // second click ran against it. Every action closes the menu.
  it("closes the options menu after every action, live or archived", async () => {
    const { fixture: fx, html: h } = await import("@open-wc/testing");
    const run = async (el) => {
      const menu = el.shadowRoot.querySelector("simple-context-menu");
      const buttons = Array.from(
        el.shadowRoot.querySelectorAll(
          "simple-context-menu simple-toolbar-button",
        ),
      );
      expect(buttons.length).to.be.greaterThan(1);
      const stillOpen = [];
      for (const button of buttons) {
        el.toggleOptionsMenu();
        await menu.updateComplete;
        expect(menu.open, "menu opens").to.equal(true);
        // what a person clicks: the button inside the toolbar button
        const inner =
          button.shadowRoot && button.shadowRoot.querySelector("button");
        (inner || button).click();
        await menu.updateComplete;
        if (menu.open) {
          stillOpen.push(button.getAttribute("label"));
        }
        menu.close();
      }
      return stillOpen;
    };
    const prevApi = store.AppHaxAPI;
    // no API: the archived actions stop after closing the menu
    store.AppHaxAPI = null;
    try {
      const live = await fx(h`<app-hax-site-bar></app-hax-site-bar>`);
      live.siteOperation = () => {};
      live.openUserAccess = () => live.closeOptionsMenu();
      expect(await run(live)).to.deep.equal([]);
      const archived = await fx(h`<app-hax-site-bar
        archived
        archived-name="old-1"
      ></app-hax-site-bar>`);
      expect(await run(archived)).to.deep.equal([]);
    } finally {
      store.AppHaxAPI = prevApi;
    }
  });
  it("offers Run page check on a live site", async () => {
    const { fixture: fx, html: h } = await import("@open-wc/testing");
    const el = await fx(h`<app-hax-site-bar></app-hax-site-bar>`);
    const labels = Array.from(
      el.shadowRoot.querySelectorAll(
        "simple-context-menu simple-toolbar-button",
      ),
    ).map((b) => b.getAttribute("label"));
    expect(labels).to.include("Run page check");
    expect(labels).to.include("Archive");
    expect(labels).to.not.include("Restore");
  });
  it("shows page check in words with a DDD indicator, and no publish line unless reported", async () => {
    const { fixture: fx, html: h } = await import("@open-wc/testing");
    const el = await fx(h`<app-hax-site-bar
      .status=${{ pageCheck: { state: "fix", fix: 2, check: 1 } }}
    ></app-hax-site-bar>`);
    const rows = el.shadowRoot.querySelectorAll(".status li");
    expect(rows.length).to.equal(1);
    expect(rows[0].textContent).to.contain("2 to fix");
    const badge = rows[0].querySelector(".ddd-indicator");
    expect(badge).to.exist;
    expect(badge.getAttribute("data-tone")).to.equal("error");
    expect(badge.getAttribute("aria-hidden")).to.equal("true");
  });
  it("says review and clear states, and a reported publish state", async () => {
    const { fixture: fx, html: h } = await import("@open-wc/testing");
    const el = await fx(h`<app-hax-site-bar
      .status=${{
        pageCheck: { state: "check", fix: 0, check: 3 },
        publish: { changes: 4 },
      }}
    ></app-hax-site-bar>`);
    const rows = el.shadowRoot.querySelectorAll(".status li");
    expect(rows[0].textContent).to.contain("3 to review");
    expect(rows[1].textContent).to.contain("4 unpublished");
    el.status = { pageCheck: { state: "clear" } };
    await el.updateComplete;
    expect(el.shadowRoot.querySelector(".status li").textContent).to.contain(
      "Page check clear",
    );
  });
});

describe("AppHaxSiteBars preview without a screenshot", () => {
  it("draws a placeholder in the picture area when there is no image", async () => {
    const { fixture: fx, html: h } = await import("@open-wc/testing");
    const el = await fx(
      h`<app-hax-site-bar site-url="/sites/my-site/"></app-hax-site-bar>`,
    );
    const link = el.shadowRoot.querySelector("a.imageLink");
    expect(link).to.exist;
    expect(link.getAttribute("href")).to.equal("/sites/my-site/");
    expect(link.querySelector("img")).to.equal(null);
    const placeholder = link.querySelector(".image-placeholder");
    expect(placeholder).to.exist;
    expect(placeholder.getAttribute("aria-hidden")).to.equal("true");
  });
  it("swaps a screenshot that fails to load for the placeholder, and retries a new one", async () => {
    const {
      fixture: fx,
      html: h,
      waitUntil,
    } = await import("@open-wc/testing");
    const el = await fx(
      h`<app-hax-site-bar image="./does-not-exist.png"></app-hax-site-bar>`,
    );
    const img = el.shadowRoot.querySelector(".imageLink img");
    expect(img).to.exist;
    img.dispatchEvent(new Event("error"));
    await waitUntil(
      () => el.shadowRoot.querySelector(".imageLink .image-placeholder"),
      "placeholder after the image failed",
    );
    expect(el.shadowRoot.querySelector(".imageLink img")).to.equal(null);
    el.image = "./another.png";
    await el.updateComplete;
    expect(el.shadowRoot.querySelector(".imageLink img")).to.exist;
  });
  it("keeps the placeholder for an archived site without a link", async () => {
    const { fixture: fx, html: h } = await import("@open-wc/testing");
    const el = await fx(h`<app-hax-site-bar archived></app-hax-site-bar>`);
    expect(el.shadowRoot.querySelector("a.imageLink")).to.equal(null);
    expect(el.shadowRoot.querySelector("span.imageLink .image-placeholder")).to
      .exist;
  });
});

// haxtheweb/issues#3468: the card hands the shells' view transition script
// where its preview is drawn, and asks for its site to be prerendered
describe("AppHaxSiteBars view transition preview", () => {
  it("marks the site link for prerendering", async () => {
    const { fixture: fx, html: h } = await import("@open-wc/testing");
    const el = await fx(
      h`<app-hax-site-bar site-url="/sites/my-site/"></app-hax-site-bar>`,
    );
    const link = el.shadowRoot.querySelector("a.imageLink");
    expect(link.getAttribute("data-hax-preload")).to.equal("prerender");
  });
  it("reports the preview's place in page coordinates", async () => {
    const { fixture: fx, html: h } = await import("@open-wc/testing");
    const el = await fx(
      h`<app-hax-site-bar site-url="/sites/my-site/"></app-hax-site-bar>`,
    );
    const p = el.viewTransitionPreview();
    expect(p).to.not.equal(null);
    const box = el.shadowRoot
      .querySelector(".cardImage")
      .getBoundingClientRect();
    expect(p.rect.width).to.equal(box.width);
    expect(p.rect.height).to.equal(box.height);
    expect(p.rect.left).to.equal(box.left + globalThis.scrollX);
    expect(p.rect.top).to.equal(box.top + globalThis.scrollY);
    // a placeholder preview has no picture to copy
    expect(p.src).to.equal("");
    expect(typeof p.radius).to.equal("string");
  });
  it("has nothing to hand over when the preview is not on screen", async () => {
    const { fixture: fx, html: h } = await import("@open-wc/testing");
    const el = await fx(
      h`<app-hax-site-bar
        site-url="/sites/my-site/"
        style="position:absolute;top:-5000px"
      ></app-hax-site-bar>`,
    );
    expect(el.viewTransitionPreview()).to.equal(null);
  });
});

describe("AppHaxSiteBars remixed from (haxtheweb/issues#2743)", () => {
  it("shows the site it was remixed from as text, with the full credit as its tooltip", async () => {
    const { fixture: fx, html: h } = await import("@open-wc/testing");
    const el = await fx(h`<app-hax-site-bar
      .status=${{
        remixedFrom: {
          title: "Intro <b>to</b> the Web",
          source: "https://course.example.edu/intro/",
          author: "Example University",
          license: "CC-BY-SA-4.0",
        },
      }}
    ></app-hax-site-bar>`);
    const row = el.shadowRoot.querySelector(".status li.remix");
    expect(row).to.not.equal(null);
    expect(row.textContent).to.contain("Remixed from Intro <b>to</b> the Web");
    expect(row.querySelector("b")).to.equal(null);
    expect(row.querySelector("simple-icon").getAttribute("icon")).to.equal(
      "hax:remix",
    );
    expect(row.getAttribute("title")).to.equal(
      "Remixed from Intro <b>to</b> the Web by Example University, CC-BY-SA-4.0",
    );
    // the page check line is still there
    expect(el.shadowRoot.querySelectorAll(".status li").length).to.equal(2);
  });

  it("has no remix line for a site that wasn't remixed", async () => {
    const { fixture: fx, html: h } = await import("@open-wc/testing");
    const el = await fx(h`<app-hax-site-bar
      .status=${{ pageCheck: { state: "clear" } }}
    ></app-hax-site-bar>`);
    expect(el.shadowRoot.querySelector(".status li.remix")).to.equal(null);
  });
});

describe("AppHaxSiteBars restore and copy (haxtheweb/issues#3542 C6, C14)", () => {
  const prev = {};
  beforeEach(() => {
    prev.AppHaxAPI = store.AppHaxAPI;
    prev.toast = store.toast;
    prev.refresh = store.refreshSiteListing;
    prev.manifest = store.manifest;
  });
  afterEach(() => {
    store.AppHaxAPI = prev.AppHaxAPI;
    store.toast = prev.toast;
    store.refreshSiteListing = prev.refresh;
    store.manifest = prev.manifest;
    globalThis.document
      .querySelectorAll("app-hax-confirmation-modal")
      .forEach((m) => m.remove());
  });

  it("Restore asks first, not as danger, and names the site by its title", async () => {
    const {
      fixture: fx,
      html: h,
      waitUntil: wu,
    } = await import("@open-wc/testing");
    const calls = [];
    const toasts = [];
    store.AppHaxAPI = {
      makeCall: async (name, data) => {
        calls.push([name, data]);
        return { status: 200, data: {} };
      },
    };
    store.toast = (msg) => toasts.push(msg);
    store.refreshSiteListing = () => {};
    const el = await fx(
      h`<app-hax-site-bar archived archived-name="course-2"
        ><span slot="heading">Physics course</span></app-hax-site-bar
      >`,
    );
    const modal = el.restoreSite();
    await modal.updateComplete;
    expect(calls.length).to.equal(0);
    expect(modal.dangerous).to.equal(false);
    expect(modal.title).to.equal("Restore Physics course?");
    expect(modal.confirmText).to.equal("Restore site");
    await modal.confirmAction();
    expect(calls[0][0]).to.equal("restoreArchivedSite");
    expect(calls[0][1]).to.deep.equal({ archivedName: "course-2" });
    expect(toasts).to.deep.equal(["Site restored: Physics course"]);
    modal.closeModal();
    await wu(() => !modal.isConnected, "modal removed");
  });

  it("Cancel on the Restore confirm restores nothing", async () => {
    const { fixture: fx, html: h } = await import("@open-wc/testing");
    const calls = [];
    store.AppHaxAPI = { makeCall: async (n) => calls.push(n) };
    const el = await fx(
      h`<app-hax-site-bar archived archived-name="course-2"
        ><span slot="heading">Physics course</span></app-hax-site-bar
      >`,
    );
    const modal = el.restoreSite();
    await modal.updateComplete;
    modal.closeModal();
    expect(calls.length).to.equal(0);
  });

  it("after Copy it asks for focus on the new copy's card", async () => {
    const el = createSiteBar();
    store.activeSiteOp = "copySite";
    store.activeSiteId = "test-site";
    store.manifest = {
      items: [
        {
          id: "test-site",
          title: "My Site",
          metadata: { site: { name: "my-site" } },
        },
      ],
    };
    store.AppHaxAPI = {
      makeCall: async () => ({ status: 200 }),
      lastResponse: {
        copySite: { status: 200, data: { name: "my-site-1" } },
      },
    };
    store.refreshSiteListing = () => {};
    store.toast = () => {};
    const asked = [];
    const heard = (e) => asked.push(e.detail.name);
    globalThis.addEventListener("app-hax-focus-site", heard);
    await el.confirmOperation();
    globalThis.removeEventListener("app-hax-focus-site", heard);
    expect(asked).to.deep.equal(["my-site-1"]);
  });
});
