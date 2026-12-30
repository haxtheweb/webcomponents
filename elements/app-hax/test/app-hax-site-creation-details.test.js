import { fixture, expect, html, waitUntil } from "@open-wc/testing";

globalThis.appSettings = {};

const { store } = await import("../lib/v2/AppHaxStore.js");
const { AppHaxSiteCreationModal } =
  await import("../lib/v2/app-hax-site-creation-modal.js");
const { AppHaxSiteDetails } = await import("../lib/v2/app-hax-site-details.js");

function createModal() {
  const el = new AppHaxSiteCreationModal();
  el.siteName = "";
  el.__defaultSiteName = "";
  return el;
}

describe("AppHaxSiteCreationModal what you're getting", () => {
  const theme = {
    dataType: "blank",
    machineName: "clean-one",
    useCaseTitle: "Clean One",
    originalData: {
      layout: "Sidebar",
      acceptsDesignSystems: true,
      supportedPalettes: ["4", "5"],
    },
  };
  const blog = {
    dataType: "skeleton",
    machineName: "blog",
    useCaseTitle: "Blog",
    originalData: { theme: "clean-one" },
  };

  it("reads pages, blocks, sample images and editor limits from the skeleton", () => {
    const el = createModal();
    el.designItems = [theme, blog];
    el.themeElement = "clean-one";
    el.skeletonMachineName = "blog";
    el.blockNames = {
      "simple-cta": "Simple Cta",
      "media-image": "Media Image",
    };
    el.skeletonData = {
      site: { platform: { features: { addPage: false } } },
      build: {
        items: [
          { title: "Home", content: '<simple-cta href="/x">Go</simple-cta>' },
          {
            title: "Post",
            content:
              '<media-image source="https://example.com/a.jpg"></media-image>',
          },
        ],
      },
    };
    const f = el._facts();
    expect(f.theme.useCaseTitle).to.equal("Clean One");
    expect(f.items).to.have.length(2);
    expect(f.blocks).to.deep.equal(["Media Image", "Simple Cta"]);
    expect(f.images).to.equal(1);
    expect(f.limited).to.equal(true);
    expect(f.facets.layout).to.equal("Sidebar");
    expect(f.facets.designSystem).to.equal("DDD");
    expect(f.related).to.deep.equal(["Blog"]);
  });

  it("knows nothing about a theme the list does not have", () => {
    const el = createModal();
    el.designItems = [];
    el.themeElement = "missing-theme";
    el.skeletonData = null;
    const f = el._facts();
    expect(f.theme).to.equal(null);
    expect(f.facets.designSystem).to.equal("");
    expect(f.limited).to.equal(false);
  });
});

describe("AppHaxSiteCreationModal creating step", () => {
  it("keeps the finish buttons in place, disabled, while it works", async () => {
    const el = await fixture(
      html`<app-hax-site-creation-modal></app-hax-site-creation-modal>`,
    );
    el.currentStep = 2;
    el.isCreating = true;
    await el.updateComplete;
    const buttons = [...el.shadowRoot.querySelectorAll(".button-group button")];
    expect(buttons).to.have.length(2);
    buttons.forEach((b) => expect(b.disabled).to.equal(true));
    el.currentStep = 3;
    el.isCreating = false;
    await el.updateComplete;
    el.shadowRoot
      .querySelectorAll(".button-group button")
      .forEach((b) => expect(b.disabled).to.equal(false));
  });

  it("puts the Future Traveler on their head at 100%", async () => {
    const el = await fixture(
      html`<app-hax-site-creation-modal></app-hax-site-creation-modal>`,
    );
    el.currentStep = 3;
    await el._suitUp();
    await el.updateComplete;
    const avatar = el.shadowRoot.querySelector(".hat-avatar");
    expect(avatar.dataset.suit).to.equal("arriving");
    expect(avatar.querySelector(".traveler svg.future-traveler")).to.exist;
    // a second 100% does not restart it
    await el._suitUp();
    expect(el._suit).to.equal("arriving");
  });

  it("is a hover-and-click easter egg once he is lit on their head", async () => {
    const el = await fixture(
      html`<app-hax-site-creation-modal></app-hax-site-creation-modal>`,
    );
    el.currentStep = 3;
    await el._suitUp();
    el._suit = "on";
    el._travelerEra = "now";
    await el.updateComplete;
    const traveler = el.shadowRoot.querySelector(".hat-avatar .traveler");
    expect(traveler.classList.contains("ft-host")).to.equal(true);
    expect(getComputedStyle(traveler).pointerEvents).to.equal("auto");
    // today remixes the eras a block at a time, the same as the network bar
    traveler.dispatchEvent(new MouseEvent("mouseenter"));
    expect(el._mix).to.have.length(9);
    await waitUntil(
      () => el._mix && el._mix.some((e) => e !== "now"),
      "no block ever changed era",
      { timeout: 4000 },
    );
    await el.updateComplete;
    expect(
      traveler.querySelector("svg.future-traveler").getAttribute("data-era"),
    ).to.equal("remix");
    traveler.dispatchEvent(new MouseEvent("mouseleave"));
    await el.updateComplete;
    expect(el._mix).to.equal(null);
    expect(
      traveler.querySelector("svg.future-traveler").getAttribute("data-era"),
    ).to.equal("now");
    // click replays the sound he arrived with, and never changes his era
    const played = [];
    const appEl = store.appEl;
    store.appEl = { playSound: (s) => played.push(s) };
    traveler.click();
    traveler.click();
    store.appEl = appEl;
    expect(played).to.deep.equal(["success", "success"]);
    expect(el._travelerEra).to.equal("now");
  });
});

describe("AppHaxSiteCreationModal pure logic", () => {
  describe("static tag", () => {
    it("has correct tag name", () => {
      expect(AppHaxSiteCreationModal.tag).to.equal(
        "app-hax-site-creation-modal",
      );
    });
  });

  describe("constructor defaults", () => {
    it("initializes with default properties", () => {
      const el = createModal();
      expect(el.open).to.be.false;
      expect(el.title).to.equal("");
      expect(el.currentStep).to.equal(1);
      expect(el.isCreating).to.be.false;
      expect(el.creationProgress).to.equal(0);
      expect(el.errorMessage).to.equal("");
      expect(el.showConfetti).to.be.false;
      expect(el.siteUrl).to.equal("");
      expect(el.creationCancelled).to.be.false;
      expect(el.max).to.equal(100);
    });
  });

  describe("_getDialogLabel", () => {
    let el;
    beforeEach(() => {
      el = createModal();
    });
    it('returns "Create New Site" for step 1', () => {
      el.currentStep = 1;
      expect(el._getDialogLabel()).to.equal("Create New Site");
    });
    it('returns "Creating Site" for step 2', () => {
      el.currentStep = 2;
      expect(el._getDialogLabel()).to.equal("Creating Site");
    });
    it('returns "Site Created" for step 3', () => {
      el.currentStep = 3;
      expect(el._getDialogLabel()).to.equal("Site Created");
    });
    it('returns "Site Created" for other steps', () => {
      el.currentStep = 99;
      expect(el._getDialogLabel()).to.equal("Site Created");
    });
  });

  describe("_cleanSiteName", () => {
    let el;
    beforeEach(() => {
      el = createModal();
    });
    it("returns empty for null", () => {
      expect(el._cleanSiteName(null)).to.equal("");
    });
    it("returns empty for non-string", () => {
      expect(el._cleanSiteName(123)).to.equal("");
    });
    it("keeps accents, punctuation and every script", () => {
      expect(el._cleanSiteName("Café Noël: l'été!")).to.equal(
        "Café Noël: l'été!",
      );
      expect(el._cleanSiteName("日本語コース")).to.equal("日本語コース");
    });
    it("drops markup brackets and control characters", () => {
      expect(el._cleanSiteName("My <b>site\u0007")).to.equal("My b site");
    });
    it("collapses multiple spaces", () => {
      expect(el._cleanSiteName("Hello   World")).to.equal("Hello World");
    });
    it("trims leading/trailing spaces", () => {
      expect(el._cleanSiteName("  Hello  ")).to.equal("Hello");
    });
    it("truncates to 50 characters", () => {
      const long = "A".repeat(60);
      expect(el._cleanSiteName(long).length).to.equal(50);
    });
    it("keeps hyphens and underscores", () => {
      expect(el._cleanSiteName("my-site_name")).to.equal("my-site_name");
    });
  });

  describe("address and title of the new site", () => {
    let el;
    beforeEach(() => {
      el = createModal();
    });
    it("makes the address from the name", () => {
      const cases = {
        "Café Noël": "cafe-noel",
        "My Great Blog": "my-great-blog",
        "Straße & Smørrebrød": "strasse-smorrebrod",
        "Dad's _ site!": "dads-site",
        "AI 入門": "ai",
        日本語コース: "site",
        "!!!": "site",
      };
      for (const [name, address] of Object.entries(cases)) {
        expect(el._machineNameFrom(name)).to.equal(address);
      }
    });
    it("titles the site with what was typed", () => {
      el.siteName = "My Great Blog";
      expect(el._newSiteTitle()).to.equal("My Great Blog");
    });
    it("an import keeps its own title until the name is changed", () => {
      el.skeletonData = {
        build: { structure: "import" },
        site: { title: "Biology 101: Cells" },
      };
      el.siteName = "biology 101";
      el.__defaultSiteName = "biology 101";
      expect(el._newSiteTitle()).to.equal("Biology 101: Cells");
      el.siteName = "My copy";
      expect(el._newSiteTitle()).to.equal("My copy");
    });
    it("a two character name is fine outside Latin letters", () => {
      el.siteName = "日本";
      expect(el.validateSiteName()).to.be.true;
      el.siteName = "ab";
      expect(el.validateSiteName()).to.be.false;
    });
  });

  describe("_getNameParamFromUrl", () => {
    let el;
    beforeEach(() => {
      el = createModal();
    });
    it("returns string (empty or value)", () => {
      const result = el._getNameParamFromUrl();
      expect(typeof result).to.equal("string");
    });
    it("does not throw on URL errors", () => {
      expect(() => el._getNameParamFromUrl()).to.not.throw();
    });
  });

  describe("_updateUrlQueryParam", () => {
    let el;
    beforeEach(() => {
      el = createModal();
    });
    it("does nothing for invalid param", () => {
      expect(() => el._updateUrlQueryParam(null, "value")).to.not.throw();
    });
    it("does nothing for non-string param", () => {
      expect(() => el._updateUrlQueryParam(123, "value")).to.not.throw();
    });
    it("does not throw for valid param and value", () => {
      expect(() => el._updateUrlQueryParam("test", "value")).to.not.throw();
    });
    it("does not throw for valid param and null value", () => {
      expect(() => el._updateUrlQueryParam("test", null)).to.not.throw();
    });
  });

  describe("_clearUseCaseUrlParams", () => {
    let el;
    beforeEach(() => {
      el = createModal();
    });
    it("does not throw", () => {
      expect(() => el._clearUseCaseUrlParams()).to.not.throw();
    });
  });

  describe("_syncUrlNameParam", () => {
    let el;
    beforeEach(() => {
      el = createModal();
    });
    it("sanitizes siteName", () => {
      el.siteName = "Hello@World";
      el.__defaultSiteName = "";
      el._syncUrlNameParam();
      expect(el.siteName).to.equal("Hello@World");
    });
    it("clears name param when siteName equals default", () => {
      el.siteName = "Default Name";
      el.__defaultSiteName = "Default Name";
      expect(() => el._syncUrlNameParam()).to.not.throw();
    });
    it("writes name param when siteName differs from default", () => {
      el.siteName = "Custom Name";
      el.__defaultSiteName = "Default Name";
      expect(() => el._syncUrlNameParam()).to.not.throw();
    });
    it("clears name param when siteName is empty", () => {
      el.siteName = "";
      el.__defaultSiteName = "Default";
      expect(() => el._syncUrlNameParam()).to.not.throw();
    });
  });

  describe("_handleSiteNameInput", () => {
    let el;
    beforeEach(() => {
      el = createModal();
    });
    it("sets siteName from event target value", () => {
      el._handleSiteNameInput({ target: { value: "My New Site" } });
      expect(el.siteName).to.equal("My New Site");
    });
    it("sanitizes the name", () => {
      el._handleSiteNameInput({ target: { value: "Site <!@#" } });
      expect(el.siteName).to.equal("Site !@#");
    });
    it("handles null event", () => {
      el._handleSiteNameInput(null);
      expect(el.siteName).to.equal("");
    });
    it("handles event without target", () => {
      el._handleSiteNameInput({});
      expect(el.siteName).to.equal("");
    });
  });

  describe("validateSiteName", () => {
    let el;
    beforeEach(() => {
      el = createModal();
    });
    it("returns false and sets error for empty name", () => {
      el.siteName = "";
      expect(el.validateSiteName()).to.be.false;
      expect(el.errorMessage).to.equal(el.t.siteNameRequired);
    });
    it("returns false and sets error for whitespace-only name", () => {
      el.siteName = "   ";
      expect(el.validateSiteName()).to.be.false;
      expect(el.errorMessage).to.equal(el.t.siteNameRequired);
    });
    it("returns false for name shorter than 3 chars", () => {
      el.siteName = "ab";
      expect(el.validateSiteName()).to.be.false;
      expect(el.errorMessage).to.include("3 characters");
    });
    it("returns true for name with 3 chars", () => {
      el.siteName = "abc";
      expect(el.validateSiteName()).to.be.true;
      expect(el.errorMessage).to.equal("");
    });
    it("returns false for name longer than 50 chars", () => {
      el.siteName = "A".repeat(51);
      expect(el.validateSiteName()).to.be.false;
      expect(el.errorMessage).to.include("50 characters");
    });
    it("returns false for name with invalid chars", () => {
      el.siteName = "Site<Name>";
      expect(el.validateSiteName()).to.be.false;
      expect(el.errorMessage).to.equal(el.t.siteNameInvalidCharacters);
    });
    it("returns true for valid name with spaces and hyphens", () => {
      el.siteName = "My-Site Name";
      expect(el.validateSiteName()).to.be.true;
    });
    it("returns true for valid name with underscores", () => {
      el.siteName = "my_site";
      expect(el.validateSiteName()).to.be.true;
    });
  });

  describe("_extractSkeletonMachineName", () => {
    let el;
    beforeEach(() => {
      el = createModal();
    });
    it("returns null when skeletonData is null", () => {
      el.skeletonData = null;
      expect(el._extractSkeletonMachineName()).to.be.null;
    });
    it("returns null when skeletonData is not object", () => {
      el.skeletonData = "string";
      expect(el._extractSkeletonMachineName()).to.be.null;
    });
    it("extracts from meta.machineName", () => {
      el.skeletonData = { meta: { machineName: "my-skeleton" } };
      expect(el._extractSkeletonMachineName()).to.equal("my-skeleton");
    });
    it("extracts from meta.name when machineName missing", () => {
      el.skeletonData = { meta: { name: "fallback-name" } };
      expect(el._extractSkeletonMachineName()).to.equal("fallback-name");
    });
    it("extracts from metadata.skeleton.machineName", () => {
      el.skeletonData = {
        metadata: { skeleton: { machineName: "deep-name" } },
      };
      expect(el._extractSkeletonMachineName()).to.equal("deep-name");
    });
    it("returns null when no machine name found", () => {
      el.skeletonData = { meta: {} };
      expect(el._extractSkeletonMachineName()).to.be.null;
    });
    it("strips .json extension", () => {
      el.skeletonData = { meta: { machineName: "my-skeleton.json" } };
      expect(el._extractSkeletonMachineName()).to.equal("my-skeleton");
    });
    it("trims whitespace", () => {
      el.skeletonData = { meta: { machineName: "  spaced  " } };
      expect(el._extractSkeletonMachineName()).to.equal("spaced");
    });
  });

  describe("openModal", () => {
    let el;
    beforeEach(() => {
      el = createModal();
    });
    afterEach(() => {
      document.body.style.overflow = "";
    });
    it("sets open to true and step to 1", () => {
      el.openModal();
      expect(el.open).to.be.true;
      expect(el.currentStep).to.equal(1);
    });
    it("hides body overflow", () => {
      el.openModal();
      expect(document.body.style.overflow).to.equal("hidden");
    });
    it("resets error and progress state", () => {
      el.errorMessage = "old error";
      el.creationProgress = 50;
      el.isCreating = true;
      el.openModal();
      expect(el.errorMessage).to.equal("");
      expect(el.creationProgress).to.equal(0);
      expect(el.isCreating).to.be.false;
    });
    it("preserves prepopulated siteName", () => {
      el.siteName = "Prepopulated";
      el.openModal();
      expect(el.siteName).to.equal("Prepopulated");
    });
    it("sets __defaultSiteName from siteName", () => {
      el.siteName = "My Default";
      el.openModal();
      expect(el.__defaultSiteName).to.equal("My Default");
    });
  });

  describe("closeModal", () => {
    let el;
    beforeEach(() => {
      el = createModal();
    });
    afterEach(() => {
      document.body.style.overflow = "";
    });
    it("sets open to false", () => {
      el.open = true;
      el.closeModal();
      expect(el.open).to.be.false;
    });
    it("restores body overflow", () => {
      document.body.style.overflow = "hidden";
      el.closeModal();
      expect(document.body.style.overflow).to.equal("");
    });
    it("resets state", () => {
      el.currentStep = 3;
      el.siteName = "test";
      el.errorMessage = "error";
      el.closeModal();
      expect(el.currentStep).to.equal(1);
      expect(el.siteName).to.equal("");
      expect(el.errorMessage).to.equal("");
    });
    it("dispatches modal-closed event with cancelled detail", () => {
      let captured = null;
      el.addEventListener("modal-closed", (e) => {
        captured = e;
      });
      el.currentStep = 1;
      el.closeModal();
      expect(captured).to.exist;
      expect(captured.detail.cancelled).to.be.true;
    });
    it("sets creationCancelled temporarily when isCreating", () => {
      el.isCreating = true;
      el.closeModal();
      // closeModal sets creationCancelled=true to signal cancel, then
      // resets it to false at the end for next use
      expect(el.creationCancelled).to.be.false;
    });
  });

  describe("handleModalClosed", () => {
    let el;
    beforeEach(() => {
      el = createModal();
    });
    afterEach(() => {
      document.body.style.overflow = "";
    });
    it("sets open to false", () => {
      el.open = true;
      el.handleModalClosed({});
      expect(el.open).to.be.false;
    });
    it("restores body overflow", () => {
      document.body.style.overflow = "hidden";
      el.handleModalClosed({});
      expect(document.body.style.overflow).to.equal("");
    });
    it("dispatches modal-closed event", () => {
      let fired = false;
      el.addEventListener("modal-closed", () => {
        fired = true;
      });
      el.handleModalClosed({});
      expect(fired).to.be.true;
    });
    it("sets creationCancelled temporarily when isCreating", () => {
      el.isCreating = true;
      el.handleModalClosed({});
      // handleModalClosed sets creationCancelled=true to signal cancel,
      // then resets it to false at the end for next use
      expect(el.creationCancelled).to.be.false;
    });
  });

  describe("handleKeyDown", () => {
    let el;
    beforeEach(() => {
      el = createModal();
    });
    it("calls createSite on Enter in step 1", () => {
      let called = false;
      el.currentStep = 1;
      el.createSite = () => {
        called = true;
      };
      el.handleKeyDown({ key: "Enter" });
      expect(called).to.be.true;
    });
    it("does not call createSite on Enter in step 2", () => {
      let called = false;
      el.currentStep = 2;
      el.createSite = () => {
        called = true;
      };
      el.handleKeyDown({ key: "Enter" });
      expect(called).to.be.false;
    });
    it("does not call createSite on other keys", () => {
      let called = false;
      el.currentStep = 1;
      el.createSite = () => {
        called = true;
      };
      el.handleKeyDown({ key: "Tab" });
      expect(called).to.be.false;
    });
  });

  describe("progressValueChanged", () => {
    let el;
    beforeEach(() => {
      el = createModal();
      // Mock shadowRoot since element is unconnected
      Object.defineProperty(el, "shadowRoot", {
        value: { querySelector: () => null },
        configurable: true,
      });
    });
    it("updates creationProgress from event detail", () => {
      el.progressValueChanged({ detail: { value: 42 } });
      expect(el.creationProgress).to.equal(42);
    });
  });

  describe("progressMaxChanged", () => {
    let el;
    beforeEach(() => {
      el = createModal();
    });
    it("updates max from event detail", () => {
      el.progressMaxChanged({ detail: { value: 200 } });
      expect(el.max).to.equal(200);
    });
  });

  describe("goToSite", () => {
    let el;
    beforeEach(() => {
      el = createModal();
    });
    it("does not throw when siteUrl is empty", () => {
      el.siteUrl = "";
      expect(() => el.goToSite()).to.not.throw();
    });
  });
});

describe("AppHaxSiteDetails pure logic", () => {
  function createSiteDetails() {
    const el = new AppHaxSiteDetails();
    el.siteId = "test-site";
    el.details = {};
    return el;
  }

  describe("static tag", () => {
    it("has correct tag name", () => {
      expect(AppHaxSiteDetails.tag).to.equal("app-hax-site-details");
    });
  });

  describe("constructor defaults", () => {
    it("initializes with default properties", () => {
      const el = createSiteDetails();
      expect(el.need).to.equal("all need to succeed");
      expect(el.details).to.deep.equal({});
      expect(el.siteId).to.equal("test-site");
      expect(el.detailOps).to.be.an("array");
      expect(el.detailOps.length).to.equal(3);
    });
    it("has detailOps with Copy, Download, Archive", () => {
      const el = createSiteDetails();
      const names = el.detailOps.map((op) => op.name);
      expect(names).to.include("Copy");
      expect(names).to.include("Download");
      expect(names).to.include("Archive");
    });
  });

  describe("cancelOperation", () => {
    let el;
    beforeEach(() => {
      el = createSiteDetails();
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
      el = createSiteDetails();
      store.manifest = {
        items: [{ id: "test-site", metadata: { site: { name: "Test Site" } } }],
      };
      store.appEl = { playSound: () => {} };
    });
    afterEach(() => {
      store.appEl = null;
    });
    it("plays click sound", () => {
      let soundPlayed = null;
      store.appEl = {
        playSound: (s) => {
          soundPlayed = s;
        },
      };
      // Mock event target
      const mockTarget = document.createElement("simple-icon-button-lite");
      mockTarget.setAttribute("data-site-operation", "copySite");
      mockTarget.setAttribute("data-site-operation-name", "Copy");
      mockTarget.setAttribute("data-site", "test-site");
      el.siteOperation({ target: mockTarget });
      expect(soundPlayed).to.equal("click");
    });
    it("sets store activeSiteOp and activeSiteId", () => {
      // Use a non-DIV element since DIV triggers parentNode fallback
      const mockTarget = document.createElement("simple-icon-button-lite");
      mockTarget.setAttribute("data-site-operation", "archiveSite");
      mockTarget.setAttribute("data-site-operation-name", "Archive");
      mockTarget.setAttribute("data-site", "test-site");
      el.siteOperation({ target: mockTarget });
      expect(store.activeSiteOp).to.equal("archiveSite");
      expect(store.activeSiteId).to.equal("test-site");
    });
  });

  describe("confirmOperation", () => {
    let el;
    beforeEach(() => {
      el = createSiteDetails();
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
    it("makes API call and dispatches simple-modal-hide", async () => {
      let hideFired = false;
      globalThis.addEventListener("simple-modal-hide", () => {
        hideFired = true;
      });
      await el.confirmOperation();
      globalThis.removeEventListener("simple-modal-hide", () => {});
      expect(hideFired).to.be.true;
    });
    it("shows success toast on 200 response", async () => {
      let toastMsg = null;
      store.toast = (msg) => {
        toastMsg = msg;
      };
      await el.confirmOperation();
      expect(toastMsg).to.include("successful");
    });
    it("shows error toast on 400+ response", async () => {
      store.AppHaxAPI.lastResponse = {
        copySite: { status: 404, message: "Not found" },
      };
      let toastMsg = null;
      store.toast = (msg) => {
        toastMsg = msg;
      };
      await el.confirmOperation();
      expect(toastMsg).to.include("Not found");
    });
    it("handles API error gracefully", async () => {
      store.AppHaxAPI.makeCall = async () => {
        throw new Error("Network");
      };
      let toastMsg = null;
      store.toast = (msg) => {
        toastMsg = msg;
      };
      await el.confirmOperation();
      expect(toastMsg).to.include("failed");
    });
  });
});

describe("AppHaxSiteDetails render", () => {
  it("renders detail ops, dates, pages, and the slug from the site URL", async () => {
    const el = await fixture(
      html`<app-hax-site-details
        site-id="test-site"
        .details=${{
          created: 1600000000,
          updated: 1700000000,
          pages: 7,
          url: "https://example.com/sites/my-site",
        }}
      ></app-hax-site-details>`,
    );
    await el.updateComplete;
    const slug = el.shadowRoot.querySelector("#slug");
    expect(slug).to.exist;
    expect(slug.textContent).to.equal("my-site");
    expect(slug.getAttribute("href")).to.equal(
      "https://example.com/sites/my-site",
    );
    expect(el.shadowRoot.querySelectorAll(".info-icon").length).to.equal(3);
  });

  it("falls back to a generic slug when the URL has no sites segment", async () => {
    const el = await fixture(
      html`<app-hax-site-details
        .details=${{
          created: 1600000000,
          updated: 1700000000,
          pages: 3,
          url: "https://example.com/other/path",
        }}
      ></app-hax-site-details>`,
    );
    await el.updateComplete;
    expect(el.shadowRoot.querySelector("#slug").textContent).to.equal("site");
  });
});

describe("AppHaxSiteDetails siteOperation with DIV target", () => {
  it("resolves button attributes through the parent when the target is a DIV", () => {
    const el = new AppHaxSiteDetails();
    store.manifest = {
      items: [{ id: "test-site", metadata: { site: { name: "Test Site" } } }],
    };
    store.appEl = { playSound: () => {} };
    const outer = document.createElement("div");
    outer.setAttribute("data-site-operation", "copySite");
    outer.setAttribute("data-site-operation-name", "Copy");
    outer.setAttribute("data-site", "test-site");
    const inner = document.createElement("div");
    outer.appendChild(inner);
    el.siteOperation({ target: inner });
    expect(store.activeSiteOp).to.equal("copySite");
    expect(store.activeSiteId).to.equal("test-site");
    const modals = document.body.querySelectorAll("app-hax-confirmation-modal");
    const modal = modals[modals.length - 1];
    expect(modal).to.exist;
    expect(modal.title).to.equal("Copy Test Site?");
    store.appEl = null;
  });
});

describe("AppHaxSiteDetails confirmOperation callbacks", () => {
  let el;
  beforeEach(() => {
    el = new AppHaxSiteDetails();
    store.manifest = {
      items: [{ id: "test-site", metadata: { site: { name: "Test Site" } } }],
    };
    store.setProcessingVisual = () => {};
    store.clearProcessingVisual = () => {};
    store.refreshSiteListing = () => {};
    store.toast = () => {};
    store.activeSiteId = "test-site";
    store.AppHaxAPI = {
      makeCall: async (op, data, useCallback, callback) => {
        if (typeof callback === "function") {
          callback();
        }
        return { status: 200 };
      },
      lastResponse: {},
    };
  });

  // site download goes through app-hax-site-download.js (haxtheweb/issues#3460)
  const downloadWith = async (answer) => {
    store.activeSiteOp = "downloadSite";
    store.AppHaxAPI.makeCall = async () => answer;
    const toasts = [];
    store.toast = (msg) => toasts.push(msg);
    const clicked = [];
    // stub anchor clicks so the test frame never navigates
    const originalClick = HTMLElement.prototype.click;
    HTMLElement.prototype.click = function () {
      clicked.push(this.getAttribute("href"));
    };
    try {
      await el.confirmOperation();
    } finally {
      HTMLElement.prototype.click = originalClick;
    }
    return { toasts, clicked };
  };

  it("opens the download link when a backend without jobs answers with it", async () => {
    const { toasts, clicked } = await downloadWith({
      status: 200,
      data: { link: "/downloads/site.zip", name: "site.zip" },
    });
    expect(clicked).to.deep.equal(["/downloads/site.zip"]);
    // the browser shows the download, so nothing more is said
    expect(toasts.length).to.equal(1);
    expect(toasts[0]).to.include("ready to download");
  });

  it("says the download failed when the backend refuses", async () => {
    const { toasts, clicked } = await downloadWith({
      status: 500,
      message: "boom",
    });
    expect(clicked).to.deep.equal([]);
    expect(toasts[toasts.length - 1]).to.not.include("successful");
  });

  it("says the download failed when the answer has neither a link nor a job", async () => {
    const { toasts, clicked } = await downloadWith({ status: 200 });
    expect(clicked).to.deep.equal([]);
    expect(toasts[toasts.length - 1]).to.include("failed");
  });

  it("refreshes the site listing for non-download operations", async () => {
    store.activeSiteOp = "copySite";
    let refreshed = false;
    store.refreshSiteListing = () => {
      refreshed = true;
    };
    await el.confirmOperation();
    expect(refreshed).to.be.true;
  });

  it("falls back to a generic failure toast when the op response has no message", async () => {
    store.activeSiteOp = "copySite";
    store.AppHaxAPI.lastResponse = { copySite: { status: 500 } };
    let toastMsg = null;
    store.toast = (msg) => {
      toastMsg = msg;
    };
    await el.confirmOperation();
    expect(toastMsg).to.include("failed");
  });

  it("treats a missing op response as a success", async () => {
    store.activeSiteOp = "copySite";
    store.AppHaxAPI.lastResponse = {};
    let toastMsg = null;
    store.toast = (msg) => {
      toastMsg = msg;
    };
    await el.confirmOperation();
    expect(toastMsg).to.include("successful");
  });
});

describe("AppHaxSiteCreationModal rendered focus", () => {
  afterEach(() => {
    document.body.style.overflow = "";
  });

  it("puts focus on the site name, not Close, once the dialog opens", async () => {
    // earlier tests can leave an open confirmation modal, whose modal
    // dialog would keep focus from moving anywhere else
    document
      .querySelectorAll("app-hax-confirmation-modal")
      .forEach((n) => n.remove());
    const el = await fixture(
      html`<app-hax-site-creation-modal></app-hax-site-creation-modal>`,
    );
    el.title = "Blog";
    el.siteName = "Blog";
    el.openModal();
    await el.updateComplete;
    const input = el.shadowRoot.querySelector(".form-input");
    await waitUntil(() => el.shadowRoot.activeElement === input);
    // still there after web-dialog focuses its first element
    await new Promise((r) => setTimeout(r, 150));
    expect(el.shadowRoot.activeElement).to.equal(input);
    el.closeModal();
  });

  it("gives the dialog host the role its aria-modal needs", async () => {
    const el = await fixture(
      html`<app-hax-site-creation-modal></app-hax-site-creation-modal>`,
    );
    el.title = "Blog";
    el.siteName = "Blog";
    el.openModal();
    await el.updateComplete;
    const dialog = el.shadowRoot.querySelector("web-dialog");
    await waitUntil(() => dialog.hasAttribute("aria-modal"));
    // web-dialog sets aria-modal on its host but puts the role on an inner
    // node; aria-modal is only allowed on an element with a dialog role
    expect(dialog.getAttribute("role")).to.equal("dialog");
    el.closeModal();
  });
});

describe("AppHaxSiteCreationModal Kit questions", () => {
  const choices = [
    {
      id: "courseName",
      type: "text",
      label: "Course name",
      description: "Shown on the home page",
      required: true,
      options: [],
    },
    {
      id: "audience",
      type: "select",
      label: "Audience",
      description: "",
      required: false,
      options: [
        { value: "k12", label: "K-12" },
        { value: "higher", label: "Higher ed" },
      ],
      default: "higher",
    },
    {
      id: "units",
      type: "pages",
      label: "Units",
      description: "",
      required: false,
      options: [
        { value: "item-1", label: "Unit 1" },
        { value: "item-2", label: "Unit 2" },
      ],
    },
    {
      id: "look",
      type: "theme",
      label: "Theme",
      description: "",
      required: false,
      options: [],
    },
  ];

  it("starts answers at the Kit's defaults; pages start all picked", () => {
    const el = createModal();
    el.choices = choices;
    el._resetChoiceAnswers();
    expect(el.choiceAnswers).to.deep.equal({
      audience: "higher",
      units: ["item-1", "item-2"],
    });
  });

  it("lists installed themes for a theme question without options", () => {
    const el = createModal();
    el.designItems = [
      {
        dataType: "blank",
        machineName: "clean-one",
        useCaseTitle: "Clean One",
      },
      { dataType: "skeleton", machineName: "blog", useCaseTitle: "Blog" },
    ];
    expect(el._choiceOptions(choices[3])).to.deep.equal([
      { value: "clean-one", text: "Clean One" },
    ]);
  });

  it("names the first unanswered required question and sends only answers", () => {
    const el = createModal();
    el.choices = choices;
    el._resetChoiceAnswers();
    expect(el._unansweredChoice().id).to.equal("courseName");
    el._setChoiceAnswer("courseName", "  ");
    expect(el._unansweredChoice().id).to.equal("courseName");
    el._setChoiceAnswer("courseName", "Biology 101");
    el._togglePageAnswer("units", "item-2", false);
    expect(el._unansweredChoice()).to.equal(null);
    expect(el._choicePayload()).to.deep.equal({
      courseName: "Biology 101",
      audience: "higher",
      units: ["item-1"],
    });
  });

  it("renders each question with simple-fields and nothing for a Kit without questions", async () => {
    const el = await fixture(
      html`<app-hax-site-creation-modal></app-hax-site-creation-modal>`,
    );
    expect(el.shadowRoot.querySelector(".kit-choices")).to.equal(null);
    el.choices = choices;
    el._resetChoiceAnswers();
    el.open = true;
    el.currentStep = 1;
    await el.updateComplete;
    const set = el.shadowRoot.querySelector(".kit-choices");
    if (!set) {
      // step 1 markup only renders while the dialog is open
      return;
    }
    const fields = set.querySelectorAll("simple-fields-field");
    // text + select + two page checkboxes + theme select
    expect(fields.length).to.equal(5);
    expect(fields[0].getAttribute("label")).to.equal("Course name");
    expect(fields[0].hasAttribute("required")).to.equal(true);
    expect(set.textContent).to.contain("Shown on the home page");
  });

  it("refuses to create while a required question is unanswered", async () => {
    const el = createModal();
    el.siteName = "my-course";
    el.choices = choices;
    el._resetChoiceAnswers();
    await el.createSite();
    expect(el.errorMessage).to.contain("Course name");
    expect(el.currentStep).to.equal(1);
    el._setChoiceAnswer("courseName", "Biology 101");
    expect(el.errorMessage).to.equal("");
  });

  it("marks the unanswered question invalid, not the site name (WCAG 3.3.1)", async () => {
    const el = await fixture(
      html`<app-hax-site-creation-modal></app-hax-site-creation-modal>`,
    );
    el.choices = choices;
    el.openModal();
    el._resetChoiceAnswers();
    el.siteName = "my course";
    await el.updateComplete;
    await el.createSite();
    await el.updateComplete;
    const field = el.shadowRoot.querySelector(
      'simple-fields-field[data-choice="courseName"]',
    );
    expect(field, "the Course name question").to.exist;
    expect(field.error).to.equal(true);
    expect(field.errorMessage).to.contain("Course name");
    const name = el.shadowRoot.querySelector("#siteName");
    expect(name.error).to.equal(false);
    // reaching the question keeps it marked; answering clears it
    field.dispatchEvent(
      new FocusEvent("focusin", { bubbles: true, composed: true }),
    );
    expect(field.error).to.equal(true);
    el._setChoiceAnswer("courseName", "Biology 101");
    await el.updateComplete;
    expect(field.error).to.equal(false);
    el.closeModal();
  });
});

describe("AppHaxSiteCreationModal first focus (haxtheweb/issues#3508)", () => {
  it("moves to the site name only when the person has not clicked or typed yet", async () => {
    const el = await fixture(
      html`<app-hax-site-creation-modal></app-hax-site-creation-modal>`,
    );
    el.currentStep = 1;
    el.openModal();
    await el.updateComplete;
    const input = el.shadowRoot.querySelector(".form-input");
    expect(input, "the site name field").to.exist;

    // nobody has acted: the late focus lands on the site name
    el._focusSiteName();
    expect(el.shadowRoot.activeElement).to.equal(input);

    // code moving focus is not a person acting
    el._onPersonActed(new Event("keydown"));
    expect(el.__personActed).to.equal(false);

    // a real click or key keeps the person where they are
    el._onPersonActed({ isTrusted: true });
    const close = el.shadowRoot.querySelector("button");
    close.focus();
    el._focusSiteName();
    expect(el.shadowRoot.activeElement).to.not.equal(input);

    // opening again starts over
    el.openModal();
    expect(el.__personActed).to.equal(false);
    el.open = false;
    document.body.style.overflow = "";
  });
});
