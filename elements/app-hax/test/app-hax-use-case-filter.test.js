import { expect, waitUntil } from "@open-wc/testing";

globalThis.appSettings = {};

const { store } = await import("../lib/v2/AppHaxStore.js");
const { AppHaxUseCaseFilter } =
  await import("../lib/v2/app-hax-use-case-filter.js");
const { MicroFrontendRegistry } =
  await import("@haxtheweb/micro-frontend-registry/micro-frontend-registry.js");
const { enableServices } =
  await import("@haxtheweb/micro-frontend-registry/lib/microServices.js");
const { importSummaryCounts, importOutlineSize } =
  await import("../lib/v2/app-hax-import-summary-dialog.js");

function createFilter() {
  const el = new AppHaxUseCaseFilter();
  // Prevent autorun side-effects from causing issues
  el.items = [];
  el.filteredItems = [];
  el.filteredSites = [];
  el.returningSites = [];
  el.activeFilters = [];
  el.searchTerm = "";
  el.searchQuery = "";
  el.sortOption = "newest";
  return el;
}

describe("AppHaxUseCaseFilter pure logic", () => {
  describe("_normalizeUseCaseMachineName", () => {
    let el;
    beforeEach(() => {
      el = createFilter();
    });
    it("returns empty for null", () => {
      expect(el._normalizeUseCaseMachineName(null)).to.equal("");
    });
    it("returns empty for non-string", () => {
      expect(el._normalizeUseCaseMachineName(123)).to.equal("");
    });
    it("lowercases and trims", () => {
      expect(el._normalizeUseCaseMachineName("  MyTemplate  ")).to.equal(
        "mytemplate",
      );
    });
    it("takes last segment of path", () => {
      expect(el._normalizeUseCaseMachineName("path/to/template")).to.equal(
        "template",
      );
    });
    it("strips query string", () => {
      expect(el._normalizeUseCaseMachineName("template?foo=bar")).to.equal(
        "template",
      );
    });
    it("strips hash", () => {
      expect(el._normalizeUseCaseMachineName("template#section")).to.equal(
        "template",
      );
    });
    it("removes file extension", () => {
      expect(el._normalizeUseCaseMachineName("template.json")).to.equal(
        "template",
      );
    });
    it("replaces spaces with hyphens", () => {
      expect(el._normalizeUseCaseMachineName("my template")).to.equal(
        "my-template",
      );
    });
    it("replaces underscores with hyphens", () => {
      expect(el._normalizeUseCaseMachineName("my_template")).to.equal(
        "my-template",
      );
    });
    it("replaces non-alphanumeric with hyphens", () => {
      expect(el._normalizeUseCaseMachineName("my@template!")).to.equal(
        "my-template",
      );
    });
    it("collapses multiple hyphens", () => {
      expect(el._normalizeUseCaseMachineName("my---template")).to.equal(
        "my-template",
      );
    });
    it("strips leading/trailing hyphens", () => {
      expect(el._normalizeUseCaseMachineName("--template--")).to.equal(
        "template",
      );
    });
    it("handles complex path with extension and query", () => {
      expect(
        el._normalizeUseCaseMachineName("path/to/My Template.json?x=1"),
      ).to.equal("my-template");
    });
  });

  describe("_looseNormalizeUseCaseMachineName", () => {
    let el;
    beforeEach(() => {
      el = createFilter();
    });
    it("returns empty for falsy input", () => {
      expect(el._looseNormalizeUseCaseMachineName(null)).to.equal("");
    });
    it("strips -site- segment from middle", () => {
      expect(
        el._looseNormalizeUseCaseMachineName("course-site-template"),
      ).to.equal("course-template");
    });
    it("strips -site suffix", () => {
      expect(el._looseNormalizeUseCaseMachineName("course-site")).to.equal(
        "course",
      );
    });
    it("does not strip site when not a suffix", () => {
      expect(el._looseNormalizeUseCaseMachineName("site-template")).to.equal(
        "site-template",
      );
    });
    it("collapses hyphens after stripping", () => {
      expect(el._looseNormalizeUseCaseMachineName("a--site--b")).to.equal(
        "a-b",
      );
    });
  });

  describe("_deriveTemplateMachineName", () => {
    let el;
    beforeEach(() => {
      el = createFilter();
    });
    it("normalizes primary value", () => {
      expect(el._deriveTemplateMachineName("My Template")).to.equal(
        "my-template",
      );
    });
    it("falls back to fallbackTitle when primary is empty", () => {
      expect(el._deriveTemplateMachineName("", "Fallback Title")).to.equal(
        "fallback-title",
      );
    });
    it("falls back to fallbackTitle when primary is null", () => {
      expect(el._deriveTemplateMachineName(null, "Fallback")).to.equal(
        "fallback",
      );
    });
    it("returns empty when both are empty", () => {
      expect(el._deriveTemplateMachineName("", "")).to.equal("");
    });
  });

  describe("_getTemplateMachineNameCandidates", () => {
    let el;
    beforeEach(() => {
      el = createFilter();
    });
    it("returns empty array for null template", () => {
      expect(el._getTemplateMachineNameCandidates(null).length).to.equal(0);
    });
    it("includes machineName", () => {
      const result = el._getTemplateMachineNameCandidates({
        machineName: "my-template",
      });
      expect(result).to.include("my-template");
    });
    it("includes skeletonUrl (normalized)", () => {
      const result = el._getTemplateMachineNameCandidates({
        skeletonUrl: "path/to/skel.json",
      });
      expect(result).to.include("skel");
    });
    it("includes importType variants", () => {
      const result = el._getTemplateMachineNameCandidates({
        importType: "docx",
      });
      expect(result).to.include("import-docx");
      expect(result).to.include("docx");
    });
    it("includes themeElement", () => {
      const result = el._getTemplateMachineNameCandidates({
        themeElement: "clean-two",
      });
      expect(result).to.include("clean-two");
    });
    it("includes originalData.element", () => {
      const result = el._getTemplateMachineNameCandidates({
        originalData: { element: "my-theme" },
      });
      expect(result).to.include("my-theme");
    });
    it("includes useCaseTitle", () => {
      const result = el._getTemplateMachineNameCandidates({
        useCaseTitle: "Course Template",
      });
      expect(result).to.include("course-template");
    });
    it("deduplicates candidates", () => {
      const result = el._getTemplateMachineNameCandidates({
        machineName: "my-template",
        useCaseTitle: "My Template",
      });
      const count = result.filter((c) => c === "my-template").length;
      expect(count).to.equal(1);
    });
    it("filters out empty normalized values", () => {
      const result = el._getTemplateMachineNameCandidates({
        machineName: "!!!",
        useCaseTitle: "valid-template",
      });
      expect(result).to.include("valid-template");
      expect(result.length).to.equal(1);
    });
  });

  describe("_matchesUseCaseParam", () => {
    let el;
    beforeEach(() => {
      el = createFilter();
    });
    it("returns false for empty rawParam", () => {
      expect(el._matchesUseCaseParam({ machineName: "x" }, "")).to.be.false;
    });
    it("returns true for exact match", () => {
      expect(
        el._matchesUseCaseParam(
          { machineName: "course-template" },
          "course-template",
        ),
      ).to.be.true;
    });
    it("returns true for loose match (site segment stripped)", () => {
      expect(
        el._matchesUseCaseParam(
          { machineName: "course-site-template" },
          "course-template",
        ),
      ).to.be.true;
    });
    it("returns false for no match", () => {
      expect(
        el._matchesUseCaseParam(
          { machineName: "blog-template" },
          "course-template",
        ),
      ).to.be.false;
    });
    it("normalizes rawParam before matching", () => {
      expect(
        el._matchesUseCaseParam(
          { machineName: "course-template" },
          "Course Template",
        ),
      ).to.be.true;
    });
  });

  describe("_findTemplateByUseCaseParam", () => {
    let el;
    beforeEach(() => {
      el = createFilter();
    });
    it("returns null for empty param", () => {
      el.items = [{ machineName: "x" }];
      expect(el._findTemplateByUseCaseParam("")).to.be.null;
    });
    it("returns null for empty items", () => {
      el.items = [];
      expect(el._findTemplateByUseCaseParam("test")).to.be.null;
    });
    it("finds exact match in items", () => {
      el.items = [
        { machineName: "course-template" },
        { machineName: "blog-template" },
      ];
      const result = el._findTemplateByUseCaseParam("course-template");
      expect(result).to.exist;
      expect(result.machineName).to.equal("course-template");
    });
    it("finds loose match in items", () => {
      el.items = [{ machineName: "course-site-template" }];
      const result = el._findTemplateByUseCaseParam("course-template");
      expect(result).to.exist;
      expect(result.machineName).to.equal("course-site-template");
    });
    it("uses __allItems when items is empty", () => {
      el.items = [];
      el.__allItems = [{ machineName: "found-template" }];
      const result = el._findTemplateByUseCaseParam("found-template");
      expect(result).to.exist;
      expect(result.machineName).to.equal("found-template");
    });
    it("returns null when no match found", () => {
      el.items = [{ machineName: "blog" }];
      expect(el._findTemplateByUseCaseParam("course")).to.be.null;
    });
  });

  describe("iconForFilter", () => {
    let el;
    beforeEach(() => {
      el = createFilter();
    });
    it("returns lrn:write for blog", () => {
      expect(el.iconForFilter("blog")).to.equal("lrn:write");
    });
    it("returns icons:description for brochure", () => {
      expect(el.iconForFilter("brochure")).to.equal("icons:description");
    });
    it("returns hax:lesson for course", () => {
      expect(el.iconForFilter("course")).to.equal("hax:lesson");
    });
    it("returns icons:perm-identity for portfolio", () => {
      expect(el.iconForFilter("portfolio")).to.equal("icons:perm-identity");
    });
    it("returns hax:bricks for blank", () => {
      expect(el.iconForFilter("blank")).to.equal("hax:bricks");
    });
    it("returns icons:cloud-download for import", () => {
      expect(el.iconForFilter("import")).to.equal("icons:cloud-download");
    });
    it("returns icons:label for unknown filter", () => {
      expect(el.iconForFilter("unknown")).to.equal("icons:label");
    });
    it("handles case-insensitive input", () => {
      expect(el.iconForFilter("BLOG")).to.equal("lrn:write");
    });
  });

  describe("toggleFilterByButton", () => {
    let el;
    beforeEach(() => {
      el = createFilter();
    });
    it("adds filter when not present", () => {
      el.toggleFilterByButton("course");
      expect(el.activeFilters).to.include("course");
    });
    it("removes filter when present", () => {
      el.activeFilters = ["course", "blog"];
      el.toggleFilterByButton("course");
      expect(el.activeFilters).to.not.include("course");
      expect(el.activeFilters).to.include("blog");
    });
  });

  describe("handleSortChange", () => {
    let el;
    beforeEach(() => {
      el = createFilter();
    });
    it("sets sortOption from string value", () => {
      el.handleSortChange("az");
      expect(el.sortOption).to.equal("az");
      expect(el.sortMenuOpen).to.be.false;
    });
    it("sets sortOption from event target value", () => {
      el.handleSortChange({ target: { value: "newest" } });
      expect(el.sortOption).to.equal("newest");
    });
    it("defaults to newest for invalid value", () => {
      el.handleSortChange(null);
      expect(el.sortOption).to.equal("newest");
    });
    it("defaults to newest for object without target.value", () => {
      el.handleSortChange({});
      expect(el.sortOption).to.equal("newest");
    });
  });

  describe("toggleFilter", () => {
    let el;
    beforeEach(() => {
      el = createFilter();
    });
    it("adds filter from event", () => {
      el.toggleFilter({ target: { value: "course" } });
      expect(el.activeFilters).to.include("course");
    });
    it("removes filter from event when already present", () => {
      el.activeFilters = ["course"];
      el.toggleFilter({ target: { value: "course" } });
      expect(el.activeFilters).to.not.include("course");
    });
  });

  describe("removeFilter", () => {
    let el;
    beforeEach(() => {
      el = createFilter();
    });
    it("removes filter by detail", () => {
      el.activeFilters = ["course", "blog"];
      el.removeFilter({ detail: "course" });
      expect(el.activeFilters).to.not.include("course");
      expect(el.activeFilters).to.include("blog");
    });
  });

  describe("archived sites (haxtheweb/issues#3455)", () => {
    it("loads archived sites when switched to Archived and filters them by the search", async () => {
      const el = createFilter();
      const calls = [];
      const prevApi = store.AppHaxAPI;
      store.AppHaxAPI = {
        makeCall: async (call) => {
          calls.push(call);
          return {
            status: 200,
            data: {
              items: [
                { id: "a", title: "Old course", description: "fall" },
                { id: "b", title: "Blog", description: "notes" },
              ],
            },
          };
        },
      };
      try {
        expect(el.siteView).to.equal("active");
        el.setSiteView("archived");
        expect(el.siteView).to.equal("archived");
        await el.loadArchivedSites();
        expect(calls).to.include("getArchivedSites");
        expect(el.archivedSites.length).to.equal(2);
        el.searchTerm = "course";
        expect(el._archivedForDisplay().map((i) => i.id)).to.deep.equal(["a"]);
        el.setSiteView("active");
        expect(el.siteView).to.equal("active");
      } finally {
        store.AppHaxAPI = prevApi;
      }
    });
  });

  describe("quickKits (haxtheweb/issues#3455)", () => {
    it("leads with Club Website, Online Course and Blog, then the rest", () => {
      const el = createFilter();
      const kit = (machineName) => ({ dataType: "skeleton", machineName });
      expect(
        el
          .quickKits([
            kit("studio-user-template"),
            kit("blog"),
            kit("portfolio"),
            kit("online-course"),
            kit("club-website"),
          ])
          .map((i) => i.machineName),
      ).to.deep.equal(["club-website", "online-course", "blog"]);
      expect(
        el
          .quickKits([kit("blog"), kit("portfolio"), kit("docs")])
          .map((i) => i.machineName),
      ).to.deep.equal(["blog", "portfolio", "docs"]);
      expect(el.quickKits(null)).to.deep.equal([]);
    });
  });

  describe("quick create row while the Kits load", () => {
    const pending = (el) =>
      el.shadowRoot.querySelectorAll(".quick-create-pending");
    const cards = (el) =>
      el.shadowRoot.querySelectorAll(
        ".quick-create-grid > div app-hax-use-case",
      );
    let el;
    beforeEach(() => {
      el = createFilter();
      document.body.appendChild(el);
    });
    afterEach(() => {
      el.remove();
    });

    it("holds the three Kits' places, out of reach, until they arrive", async () => {
      el.items = [];
      el.loading = true;
      await el.updateComplete;
      expect(pending(el).length).to.equal(3);
      for (const place of pending(el)) {
        expect(place.getAttribute("aria-hidden")).to.equal("true");
        expect(place.inert).to.be.true;
      }
      const before = cards(el).length;
      el.items = ["club-website", "online-course", "blog"].map(
        (machineName) => ({
          dataType: "skeleton",
          machineName,
          useCaseTitle: machineName,
        }),
      );
      el.loading = false;
      await el.updateComplete;
      expect(pending(el).length).to.equal(0);
      expect(cards(el).length, "the row keeps its size").to.equal(before);
    });

    it("holds nothing once loading ended without Kits", async () => {
      el.items = [];
      el.kitsAsked = true;
      el.loading = false;
      await el.updateComplete;
      expect(pending(el).length).to.equal(0);
    });
  });

  describe("applyFilters", () => {
    let el;
    beforeEach(() => {
      el = createFilter();
    });
    it("filters items by dataType", () => {
      el.items = [
        {
          dataType: "skeleton",
          useCaseTitle: "Skel 1",
          useCaseTag: ["course"],
        },
        {
          dataType: "blank",
          useCaseTitle: "Blank 1",
          useCaseTag: ["portfolio"],
        },
        { dataType: "other", useCaseTitle: "Other", useCaseTag: [] },
      ];
      el.applyFilters();
      expect(el.filteredItems.length).to.equal(2);
    });
    it("filters items by search term", () => {
      el.items = [
        {
          dataType: "skeleton",
          useCaseTitle: "Course Template",
          useCaseTag: ["course"],
        },
        {
          dataType: "skeleton",
          useCaseTitle: "Blog Template",
          useCaseTag: ["blog"],
        },
      ];
      el.searchTerm = "course";
      el.applyFilters();
      expect(el.filteredItems.length).to.equal(1);
      expect(el.filteredItems[0].useCaseTitle).to.equal("Course Template");
    });
    it("filters items by tag search", () => {
      el.items = [
        {
          dataType: "skeleton",
          useCaseTitle: "Template 1",
          useCaseTag: ["course"],
        },
        {
          dataType: "skeleton",
          useCaseTitle: "Template 2",
          useCaseTag: ["blog"],
        },
      ];
      el.searchTerm = "blog";
      el.applyFilters();
      expect(el.filteredItems.length).to.equal(1);
      expect(el.filteredItems[0].useCaseTitle).to.equal("Template 2");
    });
    it("filters items by active filters", () => {
      el.items = [
        { dataType: "skeleton", useCaseTitle: "T1", useCaseTag: ["course"] },
        { dataType: "skeleton", useCaseTitle: "T2", useCaseTag: ["blog"] },
      ];
      el.activeFilters = ["course"];
      el.applyFilters();
      expect(el.filteredItems.length).to.equal(1);
      expect(el.filteredItems[0].useCaseTitle).to.equal("T1");
    });
    it("filters sites by dataType", () => {
      el.returningSites = [
        { dataType: "site", originalData: { title: "My Site" } },
        { dataType: "other", originalData: { title: "Other" } },
      ];
      el.applyFilters();
      expect(el.filteredSites.length).to.equal(1);
    });
    it("filters sites by search term in title", () => {
      el.returningSites = [
        { dataType: "site", originalData: { title: "Course Site" } },
        { dataType: "site", originalData: { title: "Blog Site" } },
      ];
      el.searchTerm = "course";
      el.applyFilters();
      expect(el.filteredSites.length).to.equal(1);
    });
    it("filters sites by search term in description", () => {
      el.returningSites = [
        {
          dataType: "site",
          originalData: { title: "Site 1", description: "A course about math" },
        },
        {
          dataType: "site",
          originalData: { title: "Site 2", description: "A blog about food" },
        },
      ];
      el.searchTerm = "math";
      el.applyFilters();
      expect(el.filteredSites.length).to.equal(1);
    });
    it("filters sites by search term in author", () => {
      el.returningSites = [
        { dataType: "site", originalData: { title: "S1", author: "John Doe" } },
        {
          dataType: "site",
          originalData: { title: "S2", author: "Jane Smith" },
        },
      ];
      el.searchTerm = "john";
      el.applyFilters();
      expect(el.filteredSites.length).to.equal(1);
    });
    it("filters sites by search term in slug", () => {
      el.returningSites = [
        {
          dataType: "site",
          originalData: { title: "S1", slug: "/courses/math" },
        },
        {
          dataType: "site",
          originalData: { title: "S2", slug: "/blogs/food" },
        },
      ];
      el.searchTerm = "courses";
      el.applyFilters();
      expect(el.filteredSites.length).to.equal(1);
    });
    it("filters sites by category string", () => {
      el.returningSites = [
        {
          dataType: "site",
          originalData: {
            title: "S1",
            metadata: { site: { category: "course" } },
          },
        },
        {
          dataType: "site",
          originalData: {
            title: "S2",
            metadata: { site: { category: "blog" } },
          },
        },
      ];
      el.activeFilters = ["course"];
      el.applyFilters();
      expect(el.filteredSites.length).to.equal(1);
    });
    it("filters sites by category array", () => {
      el.returningSites = [
        {
          dataType: "site",
          originalData: {
            title: "S1",
            metadata: { site: { category: ["course", "portfolio"] } },
          },
        },
        {
          dataType: "site",
          originalData: {
            title: "S2",
            metadata: { site: { category: ["blog"] } },
          },
        },
      ];
      el.activeFilters = ["portfolio"];
      el.applyFilters();
      expect(el.filteredSites.length).to.equal(1);
    });
    it("returns all when no search and no filters", () => {
      el.items = [
        { dataType: "skeleton", useCaseTitle: "T1", useCaseTag: ["course"] },
        { dataType: "blank", useCaseTitle: "T2", useCaseTag: ["blog"] },
      ];
      el.applyFilters();
      expect(el.filteredItems.length).to.equal(2);
    });
  });

  describe("_normalizeThemeSource", () => {
    let el;
    beforeEach(() => {
      el = createFilter();
    });
    it("normalizes array of themes into object", () => {
      const result = el._normalizeThemeSource([
        { machineName: "theme1", element: "t1", thumbnail: "t1.png" },
        { machineName: "theme2", element: "t2", screenshot: "s2.png" },
      ]);
      expect(result).to.be.an("object");
      expect(result["theme1"]).to.exist;
      expect(result["theme2"]).to.exist;
    });
    it("uses element as key when machineName missing", () => {
      const result = el._normalizeThemeSource([{ element: "my-theme" }]);
      expect(result["my-theme"]).to.exist;
    });
    it("skips entries with no machineName or element", () => {
      const result = el._normalizeThemeSource([
        { thumbnail: "t.png" },
        { machineName: "valid" },
      ]);
      expect(result["valid"]).to.exist;
      expect(Object.keys(result).length).to.equal(1);
    });
    it("falls back to screenshot when thumbnail missing", () => {
      const result = el._normalizeThemeSource([
        { machineName: "t", screenshot: "screenshot.png" },
      ]);
      expect(result["t"].thumbnail).to.equal("screenshot.png");
    });
    it("defaults thumbnail to empty string", () => {
      const result = el._normalizeThemeSource([{ machineName: "t" }]);
      expect(result["t"].thumbnail).to.equal("");
    });
    it("handles non-array input gracefully", () => {
      const result = el._normalizeThemeSource({});
      expect(result).to.be.an("object");
    });
  });

  describe("_getUseCaseMachineNameForTemplate", () => {
    let el;
    beforeEach(() => {
      el = createFilter();
    });
    it("returns empty for null template", () => {
      expect(el._getUseCaseMachineNameForTemplate(null)).to.equal("");
    });
    it("returns first candidate", () => {
      expect(
        el._getUseCaseMachineNameForTemplate({ machineName: "my-template" }),
      ).to.equal("my-template");
    });
    it("returns empty when no candidates", () => {
      expect(el._getUseCaseMachineNameForTemplate({})).to.equal("");
    });
  });

  describe("testKeydown", () => {
    let el;
    beforeEach(() => {
      el = createFilter();
    });
    it("toggles search on Escape", () => {
      let called = false;
      el.toggleSearch = () => {
        called = true;
      };
      el.testKeydown({ key: "Escape" });
      expect(called).to.be.true;
    });
    it("toggles search on Enter", () => {
      let called = false;
      el.toggleSearch = () => {
        called = true;
      };
      el.testKeydown({ key: "Enter" });
      expect(called).to.be.true;
    });
    it("does nothing on other keys", () => {
      let called = false;
      el.toggleSearch = () => {
        called = true;
      };
      el.testKeydown({ key: "Tab" });
      expect(called).to.be.false;
    });
  });

  describe("toggleFilterVisibility", () => {
    let el;
    beforeEach(() => {
      el = createFilter();
    });
    it("toggles showFilter property", () => {
      el.showFilter = false;
      el.toggleFilterVisibility();
      expect(el.showFilter).to.be.true;
      el.toggleFilterVisibility();
      expect(el.showFilter).to.be.false;
    });
  });

  describe("toggleSelection", () => {
    let el;
    beforeEach(() => {
      el = createFilter();
    });
    it("sets activeUseCase when different index", () => {
      el.activeUseCase = false;
      el.toggleSelection(3);
      expect(el.activeUseCase).to.equal(3);
    });
    it("deselects when same index", () => {
      el.activeUseCase = 3;
      el.toggleSelection(3);
      expect(el.activeUseCase).to.be.false;
    });
  });

  describe("handleSearch", () => {
    let el;
    beforeEach(() => {
      el = createFilter();
    });
    it("sets searchTerm from event and syncs store", () => {
      el.handleSearch({ target: { value: "Course" } });
      expect(el.searchTerm).to.equal("course");
      expect(store.searchTerm).to.equal("course");
      // messages show what was typed (haxtheweb/issues#3542 C4)
      expect(el.searchTermDisplay).to.equal("Course");
    });
  });

  describe("_jwtLoggedIn", () => {
    let el;
    beforeEach(() => {
      el = createFilter();
    });
    it("sets isLoggedIn true on detail true", () => {
      el._jwtLoggedIn({ detail: true });
      expect(el.isLoggedIn).to.be.true;
    });
    it("sets isLoggedIn false on detail false", () => {
      el._jwtLoggedIn({ detail: false });
      expect(el.isLoggedIn).to.be.false;
    });
  });

  describe("_getUseCaseParamFromUrl", () => {
    let el;
    // eslint-disable-next-line no-unused-vars -- written by the test, never read
    let originalHref;
    beforeEach(() => {
      el = createFilter();
      originalHref = globalThis.location.href;
    });
    afterEach(() => {
      // Can't easily restore location.href, but tests should not depend on it
    });
    it("returns empty when no param present", () => {
      // Default test page has no use-case param
      const result = el._getUseCaseParamFromUrl();
      // Could be empty or some value depending on test runner URL
      expect(typeof result).to.equal("string");
    });
    it("does not throw on URL parsing errors", () => {
      expect(() => el._getUseCaseParamFromUrl()).to.not.throw();
    });
  });

  describe("_updateUrlQueryParam", () => {
    let el;
    beforeEach(() => {
      el = createFilter();
    });
    it("does nothing for invalid param", () => {
      expect(() => el._updateUrlQueryParam(null, "value")).to.not.throw();
    });
    it("does nothing for non-string param", () => {
      expect(() => el._updateUrlQueryParam(123, "value")).to.not.throw();
    });
    it("does not throw for valid param", () => {
      expect(() =>
        el._updateUrlQueryParam("test-param", "value"),
      ).to.not.throw();
    });
  });

  describe("getImportItems", () => {
    let el;
    beforeEach(() => {
      el = createFilter();
    });
    it("returns array of import items", () => {
      const items = el.getImportItems();
      expect(items).to.be.an("array");
      expect(items.length).to.be.greaterThan(0);
    });
    it("all items have dataType import", () => {
      const items = el.getImportItems();
      items.forEach((item) => {
        expect(item.dataType).to.equal("import");
      });
    });
    it("includes docx import", () => {
      const items = el.getImportItems();
      const docx = items.find((i) => i.importType === "docx");
      expect(docx).to.exist;
      expect(docx.useCaseTitle).to.equal("Word Doc");
    });
    it("includes pdf import", () => {
      const items = el.getImportItems();
      const pdf = items.find((i) => i.importType === "pdf");
      expect(pdf).to.exist;
      expect(pdf.useCaseTitle).to.equal("PDF");
    });
    it("includes pptx import", () => {
      const items = el.getImportItems();
      const pptx = items.find((i) => i.importType === "pptx");
      expect(pptx).to.exist;
    });
    it("includes xlsx import", () => {
      const items = el.getImportItems();
      const xlsx = items.find((i) => i.importType === "xlsx");
      expect(xlsx).to.exist;
    });
    it("includes html file import", () => {
      const items = el.getImportItems();
      const html = items.find(
        (i) => i.importType === "html" && i.importKind === "file",
      );
      expect(html).to.exist;
    });
    it(" includes url-based imports", () => {
      const items = el.getImportItems();
      const urlImports = items.filter((i) => i.importKind === "url");
      expect(urlImports.length).to.be.greaterThan(0);
    });
    it("includes gitbook import", () => {
      const items = el.getImportItems();
      const gitbook = items.find((i) => i.importType === "gitbook");
      expect(gitbook).to.exist;
    });
    it("includes notion import", () => {
      const items = el.getImportItems();
      const notion = items.find((i) => i.importType === "notion");
      expect(notion).to.exist;
    });
    it("includes pressbooks import", () => {
      const items = el.getImportItems();
      const pb = items.find((i) => i.importType === "pressbooks");
      expect(pb).to.exist;
    });
    it("includes wordpress import", () => {
      const items = el.getImportItems();
      const wp = items.find((i) => i.importType === "wordpress");
      expect(wp).to.exist;
    });
    it("includes openstax import", () => {
      const items = el.getImportItems();
      const os = items.find((i) => i.importType === "openstax");
      expect(os).to.exist;
    });
    it("each item has useCaseTag array", () => {
      const items = el.getImportItems();
      items.forEach((item) => {
        expect(item.useCaseTag).to.be.an("array");
      });
    });
    it("each item has useCaseIcon array", () => {
      const items = el.getImportItems();
      items.forEach((item) => {
        expect(item.useCaseIcon).to.be.an("array");
      });
    });
  });

  describe("updateSiteResults", () => {
    let el;
    beforeEach(() => {
      el = createFilter();
    });
    it("is not an error while the sites list has not answered yet", () => {
      for (const manifest of [{}, { items: null }]) {
        store.manifest = manifest;
        el.updateSiteResults();
        expect(el.errorMessage).to.equal("");
        expect(el.returningSites).to.deep.equal([]);
      }
    });
    it("says no Kits and counts nothing only once Kits were asked for", async () => {
      document.body.appendChild(el);
      store.manifest = {};
      el.updateSiteResults();
      el.kitsAsked = false;
      el.items = [];
      el.filteredItems = [];
      await el.updateComplete;
      const text = () => el.shadowRoot.querySelector(".startNew").textContent;
      expect(text()).to.include(el.t.loadingTemplates);
      expect(text()).to.not.include(el.t.noTemplatesAvailable);
      expect(
        el.shadowRoot.querySelector("#template-count").textContent.trim(),
      ).to.equal("");
      el.kitsAsked = true;
      await el.updateComplete;
      expect(text()).to.include(el.t.noTemplatesAvailable);
      el.remove();
    });
    it("leaves the Kits' own loading state and error alone", () => {
      store.manifest = { items: [] };
      el.loading = true;
      el.errorMessage = "Kits failed";
      el.updateSiteResults();
      expect(el.loading).to.be.true;
      expect(el.errorMessage).to.equal("Kits failed");
    });
    it("processes site items from manifest", () => {
      store.manifest = {
        items: [
          {
            id: "s1",
            title: "Site 1",
            slug: "/sites/s1",
            metadata: { site: { category: "course" } },
          },
          {
            id: "s2",
            title: "Site 2",
            slug: "/sites/s2",
            metadata: { site: { category: ["blog", "portfolio"] } },
          },
        ],
      };
      el.updateSiteResults();
      expect(el.returningSites.length).to.equal(2);
      expect(el.returningSites[0].dataType).to.equal("site");
    });
    it("assigns Website tag when no category", () => {
      store.manifest = {
        items: [{ id: "s1", title: "Site 1", slug: "/s1", metadata: {} }],
      };
      el.updateSiteResults();
      expect(el.returningSites[0].useCaseTag).to.include("Website");
    });
    it("incorporates manifest tags from metadata.site.tags", () => {
      store.manifest = {
        items: [
          {
            id: "s1",
            title: "S",
            slug: "/s",
            metadata: { site: { tags: ["custom-tag"] } },
          },
        ],
      };
      el.updateSiteResults();
      expect(el.returningSites[0].useCaseTag).to.include("custom-tag");
    });
    it("incorporates manifest tags from metadata.tags", () => {
      store.manifest = {
        items: [
          {
            id: "s1",
            title: "S",
            slug: "/s",
            metadata: { tags: ["meta-tag"] },
          },
        ],
      };
      el.updateSiteResults();
      expect(el.returningSites[0].useCaseTag).to.include("meta-tag");
    });
    it("incorporates build type as tag", () => {
      store.manifest = {
        items: [
          { id: "s1", title: "S", slug: "/s", build: { type: "course" } },
        ],
      };
      el.updateSiteResults();
      expect(el.returningSites[0].useCaseTag).to.include("course");
    });
    it("handles string category", () => {
      store.manifest = {
        items: [
          {
            id: "s1",
            title: "S",
            slug: "/s",
            metadata: { site: { category: "portfolio" } },
          },
        ],
      };
      el.updateSiteResults();
      expect(el.returningSites[0].useCaseTag).to.include("portfolio");
    });
    it("handles string tags split by comma", () => {
      store.manifest = {
        items: [
          {
            id: "s1",
            title: "S",
            slug: "/s",
            metadata: { tags: "tag1,tag2,tag3" },
          },
        ],
      };
      el.updateSiteResults();
      expect(el.returningSites[0].useCaseTag).to.include("tag1");
      expect(el.returningSites[0].useCaseTag).to.include("tag2");
    });
    it("leaves errorMessage empty when there are no sites", () => {
      // the results list shows its own empty state; errorMessage is what the
      // Kits area shows when no Kits load
      store.manifest = { items: [] };
      el.updateSiteResults();
      expect(el.filteredSites).to.deep.equal([]);
      expect(el.errorMessage).to.equal("");
    });
    it("handles error gracefully", () => {
      store.manifest = null;
      el.updateSiteResults();
      expect(el.loading).to.be.false;
      expect(el.returningSites).to.deep.equal([]);
    });
  });

  describe("toggleDisplay", () => {
    let el;
    beforeEach(() => {
      el = createFilter();
    });
    it("selects card when isSelected is true", () => {
      el.filteredItems = [{ isSelected: false, showContinue: false }];
      el.toggleDisplay(0, { detail: { isSelected: true } });
      expect(el.selectedCardIndex).to.equal(0);
      expect(el.filteredItems[0].isSelected).to.be.true;
    });
    it("deselects card when isSelected is false", () => {
      el.filteredItems = [{ isSelected: true, showContinue: true }];
      el.selectedCardIndex = 0;
      el.toggleDisplay(0, { detail: { isSelected: false } });
      expect(el.selectedCardIndex).to.be.null;
      expect(el.filteredItems[0].isSelected).to.be.false;
    });
    it("deselects previously selected card when selecting new one", () => {
      el.filteredItems = [
        { isSelected: true, showContinue: true },
        { isSelected: false, showContinue: false },
      ];
      el.selectedCardIndex = 0;
      el.toggleDisplay(1, { detail: { isSelected: true } });
      expect(el.filteredItems[0].isSelected).to.be.false;
      expect(el.filteredItems[0].showContinue).to.be.false;
      expect(el.selectedCardIndex).to.equal(1);
    });
    it("handles fallback index -1", () => {
      el.filteredItems = [];
      el.toggleDisplay(-1, { detail: { isSelected: true } });
      expect(el.selectedCardIndex).to.equal(-1);
    });
  });

  describe("_resolveSameOriginPath", () => {
    let el;
    beforeEach(() => {
      el = createFilter();
    });
    it("returns empty for null", () => {
      expect(el._resolveSameOriginPath(null)).to.equal("");
    });
    it("returns empty for non-string", () => {
      expect(el._resolveSameOriginPath(123)).to.equal("");
    });
    it("returns empty for empty string", () => {
      expect(el._resolveSameOriginPath("")).to.equal("");
    });
    it("returns empty for #", () => {
      expect(el._resolveSameOriginPath("#")).to.equal("");
    });
    it("returns empty for scheme URLs", () => {
      expect(el._resolveSameOriginPath("https://evil.com/path")).to.equal("");
    });
    it("returns empty for scheme-relative URLs", () => {
      expect(el._resolveSameOriginPath("//evil.com/path")).to.equal("");
    });
    it("returns root-relative path as-is", () => {
      expect(el._resolveSameOriginPath("/api/path")).to.equal("/api/path");
    });
    it("resolves relative URL to same-origin path", () => {
      const result = el._resolveSameOriginPath("relative/path");
      expect(result).to.be.a("string");
    });
  });

  describe("handleFilterKeydown", () => {
    let el;
    beforeEach(() => {
      el = createFilter();
    });
    it("toggles filter on Space", () => {
      let called = false;
      el.toggleFilterByButton = () => {
        called = true;
      };
      el.handleFilterKeydown({ key: " ", preventDefault: () => {} }, "course");
      expect(called).to.be.true;
    });
    it("toggles filter on Enter", () => {
      let called = false;
      el.toggleFilterByButton = () => {
        called = true;
      };
      el.handleFilterKeydown(
        { key: "Enter", preventDefault: () => {} },
        "course",
      );
      expect(called).to.be.true;
    });
    it("does nothing on other keys", () => {
      let called = false;
      el.toggleFilterByButton = () => {
        called = true;
      };
      el.handleFilterKeydown(
        { key: "Tab", preventDefault: () => {} },
        "course",
      );
      expect(called).to.be.false;
    });
  });

  describe("updateSkeletonResults", () => {
    let el;
    beforeEach(() => {
      el = createFilter();
      // Mock shadowRoot for resetFilters which is called at the end
      Object.defineProperty(el, "shadowRoot", {
        value: {
          querySelector: () => ({ value: "" }),
          querySelectorAll: () => [],
        },
        configurable: true,
      });
    });
    it("sets error when API not configured", () => {
      store.AppHaxAPI = {};
      el.updateSkeletonResults();
      expect(el.errorMessage).to.include("not configured");
      expect(el.loading).to.be.false;
    });
    it("sets error when supportsCall returns false", () => {
      store.AppHaxAPI = {
        makeCall: () => {},
        supportsCall: () => false,
      };
      el.updateSkeletonResults();
      expect(el.errorMessage).to.include("not configured");
    });
    it("processes skeleton data from API", async () => {
      store.AppHaxAPI = {
        makeCall: async (call) => {
          if (call === "skeletonsList") {
            return {
              status: 200,
              data: [
                {
                  title: "Course Template",
                  machineName: "course-tpl",
                  category: ["course"],
                  "skeleton-url": "/skel/course.json",
                },
                {
                  title: "Blog Template",
                  machineName: "blog-tpl",
                  category: "blog",
                },
              ],
            };
          }
          return { status: 200, data: {} };
        },
        supportsCall: () => true,
      };
      el.updateSkeletonResults();
      // Wait for Promise.allSettled to resolve
      await new Promise((r) => setTimeout(r, 500));
      expect(el.items.length).to.be.greaterThan(0);
      const skeleton = el.items.find(
        (i) => i.useCaseTitle === "Course Template",
      );
      expect(skeleton).to.exist;
      expect(skeleton.dataType).to.equal("skeleton");
      expect(skeleton.skeletonUrl).to.equal("/skel/course.json");
    });
    // haxtheweb/issues#3596: the setting saved, and the Kit still showed
    it("leaves out Kits and themes turned off in System Settings", async () => {
      store.AppHaxAPI = {
        makeCall: async (call) =>
          call === "skeletonsList"
            ? {
                status: 200,
                data: [
                  { title: "Webcomic", category: "blog", enabled: false },
                  { title: "Podcast", category: "blog", enabled: true },
                ],
              }
            : { status: 200, data: {} },
        supportsCall: () => true,
      };
      const themesList = store.themesList;
      store.themesList = async () => ({
        status: 200,
        data: {
          "off-theme": { name: "Off theme", enabled: false },
          "on-theme": { name: "On theme", enabled: true },
        },
      });
      try {
        el.updateSkeletonResults();
        await waitUntil(() =>
          el.items.some((i) => i.useCaseTitle === "Podcast"),
        );
        const titles = el.__allItems.map((i) => i.useCaseTitle);
        expect(titles).to.include.members(["Podcast", "On theme"]);
        expect(titles).to.not.include("Webcomic");
        expect(titles).to.not.include("Off theme");
      } finally {
        store.themesList = themesList;
      }
    });
    it("handles string category", async () => {
      store.AppHaxAPI = {
        makeCall: async (call) => {
          if (call === "skeletonsList") {
            return { status: 200, data: [{ title: "T", category: "blog" }] };
          }
          return { status: 200, data: {} };
        },
        supportsCall: () => true,
      };
      el.updateSkeletonResults();
      await new Promise((r) => setTimeout(r, 500));
      expect(el.items[0].useCaseTag).to.include("blog");
    });
    it("assigns Empty tag when no category", async () => {
      store.AppHaxAPI = {
        makeCall: async (call) => {
          if (call === "skeletonsList") {
            return { status: 200, data: [{ title: "No Cat" }] };
          }
          return { status: 200, data: {} };
        },
        supportsCall: () => true,
      };
      el.updateSkeletonResults();
      await new Promise((r) => setTimeout(r, 500));
      expect(el.items[0].useCaseTag).to.include("Empty");
    });
    it("filters out hidden items when showHidden is false", async () => {
      store.AppHaxAPI = {
        makeCall: async (call) => {
          if (call === "skeletonsList") {
            return {
              status: 200,
              data: [{ title: "Visible" }, { title: "Hidden", hidden: true }],
            };
          }
          return { status: 200, data: {} };
        },
        supportsCall: () => true,
      };
      el.showHidden = false;
      el.updateSkeletonResults();
      await new Promise((r) => setTimeout(r, 500));
      // Only Visible skeleton + import items (no themes in empty response)
      const skeletons = el.items.filter((i) => i.dataType === "skeleton");
      expect(skeletons.length).to.equal(1);
      expect(skeletons[0].useCaseTitle).to.equal("Visible");
    });
    it("includes hidden items when showHidden is true", async () => {
      store.AppHaxAPI = {
        makeCall: async (call) => {
          if (call === "skeletonsList") {
            return {
              status: 200,
              data: [{ title: "Visible" }, { title: "Hidden", hidden: true }],
            };
          }
          return { status: 200, data: {} };
        },
        supportsCall: () => true,
      };
      el.showHidden = true;
      el.updateSkeletonResults();
      await new Promise((r) => setTimeout(r, 500));
      const skeletons = el.items.filter((i) => i.dataType === "skeleton");
      expect(skeletons.length).to.equal(2);
    });
    it("filters out terrible items when showTerrible is false", async () => {
      store.AppHaxAPI = {
        makeCall: async (call) => {
          if (call === "skeletonsList") {
            return {
              status: 200,
              data: [{ title: "Good" }, { title: "Bad", terrible: true }],
            };
          }
          return { status: 200, data: {} };
        },
        supportsCall: () => true,
      };
      el.showTerrible = false;
      el.updateSkeletonResults();
      await new Promise((r) => setTimeout(r, 500));
      const skeletons = el.items.filter((i) => i.dataType === "skeleton");
      expect(skeletons.length).to.equal(1);
      expect(skeletons[0].useCaseTitle).to.equal("Good");
    });
    it("includes terrible items when showTerrible is true", async () => {
      store.AppHaxAPI = {
        makeCall: async (call) => {
          if (call === "skeletonsList") {
            return {
              status: 200,
              data: [{ title: "Good" }, { title: "Bad", terrible: true }],
            };
          }
          return { status: 200, data: {} };
        },
        supportsCall: () => true,
      };
      el.showTerrible = true;
      el.updateSkeletonResults();
      await new Promise((r) => setTimeout(r, 500));
      const skeletons = el.items.filter((i) => i.dataType === "skeleton");
      expect(skeletons.length).to.equal(2);
    });
    it("includes import items in results", async () => {
      store.AppHaxAPI = {
        makeCall: async (call) => {
          if (call === "skeletonsList") {
            return { status: 200, data: [{ title: "Skel" }] };
          }
          return { status: 200, data: {} };
        },
        supportsCall: () => true,
      };
      el.updateSkeletonResults();
      await new Promise((r) => setTimeout(r, 500));
      const importItems = el.items.filter((i) => i.dataType === "import");
      expect(importItems.length).to.be.greaterThan(0);
    });
    it("processes theme data into blank items", async () => {
      store.AppHaxAPI = {
        makeCall: async (call) => {
          if (call === "skeletonsList") {
            return { status: 200, data: [] };
          }
          if (call === "themesList") {
            return {
              status: 200,
              data: [
                {
                  machineName: "clean-two",
                  element: "clean-two",
                  name: "Clean Two",
                  thumbnail: "t.png",
                },
              ],
            };
          }
          return { status: 200, data: {} };
        },
        supportsCall: () => true,
      };
      el.updateSkeletonResults();
      await new Promise((r) => setTimeout(r, 500));
      const blankItems = el.items.filter((i) => i.dataType === "blank");
      expect(blankItems.length).to.be.greaterThan(0);
      const cleanTwo = blankItems.find((i) => i.useCaseTitle === "Clean Two");
      expect(cleanTwo).to.exist;
    });
    it('does not set "No Templates Found" when import items exist', async () => {
      store.AppHaxAPI = {
        makeCall: async () => ({ status: 200, data: [] }),
        supportsCall: () => true,
      };
      el.updateSkeletonResults();
      await new Promise((r) => setTimeout(r, 500));
      // Import items are always added, so items is not empty
      expect(el.items.length).to.be.greaterThan(0);
      // No error since import items exist
      expect(el.errorMessage).to.equal("");
    });
    it("handles API error gracefully", async () => {
      store.AppHaxAPI = {
        makeCall: async () => {
          throw new Error("Network");
        },
        supportsCall: () => true,
      };
      el.updateSkeletonResults();
      await new Promise((r) => setTimeout(r, 500));
      // Promise.allSettled catches the rejection; skeletonArray becomes []
      // and only import items are loaded. No error message is set.
      expect(el.loading).to.be.false;
      // Import items are still added
      const importItems = el.items.filter((i) => i.dataType === "import");
      expect(importItems.length).to.be.greaterThan(0);
    });
    it("maps attributes to icons", async () => {
      store.AppHaxAPI = {
        makeCall: async (call) => {
          if (call === "skeletonsList") {
            return {
              status: 200,
              data: [
                {
                  title: "T",
                  attributes: [{ icon: "hax:site", tooltip: "Site" }],
                },
              ],
            };
          }
          return { status: 200, data: {} };
        },
        supportsCall: () => true,
      };
      el.updateSkeletonResults();
      await new Promise((r) => setTimeout(r, 500));
      expect(el.items[0].useCaseIcon).to.be.an("array");
      expect(el.items[0].useCaseIcon[0].icon).to.equal("hax:site");
    });
    it("handles priority sorting", async () => {
      store.AppHaxAPI = {
        makeCall: async (call) => {
          if (call === "skeletonsList") {
            return {
              status: 200,
              data: [
                { title: "Z Item", priority: 1 },
                { title: "A Item", priority: -1 },
              ],
            };
          }
          return { status: 200, data: {} };
        },
        supportsCall: () => true,
      };
      el.updateSkeletonResults();
      await new Promise((r) => setTimeout(r, 500));
      expect(el.items[0].useCaseTitle).to.equal("A Item");
      expect(el.items[1].useCaseTitle).to.equal("Z Item");
    });
  });

  describe("resetFilters", () => {
    let el;
    beforeEach(() => {
      el = createFilter();
      Object.defineProperty(el, "shadowRoot", {
        value: {
          querySelector: () => ({ value: "" }),
          querySelectorAll: () => [],
        },
        configurable: true,
      });
    });
    it("clears searchTerm and activeFilters", () => {
      el.searchTerm = "test";
      el.activeFilters = ["course"];
      el.resetFilters();
      expect(el.searchTerm).to.equal("");
      expect(el.activeFilters).to.deep.equal([]);
    });
    it("resets filteredItems to all valid dataTypes", () => {
      el.items = [
        { dataType: "skeleton", useCaseTitle: "S1" },
        { dataType: "blank", useCaseTitle: "B1" },
        { dataType: "import", useCaseTitle: "I1" },
        { dataType: "other", useCaseTitle: "O1" },
      ];
      el.resetFilters();
      expect(el.filteredItems.length).to.equal(3);
    });
    it("resets filteredSites to all returningSites", () => {
      el.returningSites = [{ dataType: "site" }, { dataType: "site" }];
      el.resetFilters();
      expect(el.filteredSites.length).to.equal(2);
    });
    it("syncs store.searchTerm", () => {
      store.searchTerm = "test";
      el.resetFilters();
      expect(store.searchTerm).to.equal("");
    });
  });
});

// The import cards in the v2 site creation chooser are the only way an end user
// reaches an importer, and each card names the @system/ service it calls. A card
// whose service is not registered does nothing when it is clicked, because
// MicroFrontendRegistry.call() returns null for a name it does not have. That is
// how the OpenStax importer shipped unreachable (haxtheweb/issues#2912), and
// nothing covered these cards until haxtheweb/issues#2923 added VitePress.
//
// Scope: the url-kind cards are the site importers registered by
// enableHAXcmsServices() in microServices.js, asserted here. The file-kind cards
// (docx, pdf, pptx, xlsx) resolve from the server's OpenAPI spec at runtime in
// app-hax-system-api-registry.js, so they are out of this file's reach.
describe("AppHaxUseCaseFilter import cards", () => {
  let importItems;
  let urlCards;

  before(() => {
    enableServices(["haxcms"]);
    // getImportItems() returns a static list and reads no element state
    importItems = createFilter().getImportItems();
    urlCards = importItems.filter((item) => item.importKind === "url");
  });

  it("offers import cards, each marked as an import with a callback", () => {
    expect(importItems.length).to.be.greaterThan(0);
    expect(urlCards.length).to.be.greaterThan(0);
    importItems.forEach((item) => {
      expect(item.dataType, item.importType).to.equal("import");
      expect(item.callback, item.importType).to.be.a("string").that.is.not
        .empty;
    });
  });

  it("every url import card calls a registered site import service", () => {
    urlCards.forEach((card) => {
      const label = `${card.importType} -> ${card.callback}`;
      expect(MicroFrontendRegistry.has(card.callback), label).to.equal(true);
      expect(
        MicroFrontendRegistry.get(card.callback).endpoint,
        label,
      ).to.include("/system/api/v1/site/import/");
    });
  });

  it("every url import card prompts for the param it sends", () => {
    urlCards.forEach((card) => {
      expect(card.param, card.importType).to.be.a("string").that.is.not.empty;
      expect(card.prompt, card.importType).to.be.a("string").that.is.not.empty;
    });
  });

  it("offers VitePress as a url import on the vitepress endpoint", () => {
    const vitepress = importItems.find(
      (item) => item.importType === "vitepress",
    );
    expect(vitepress, "a VitePress import card").to.exist;
    expect(vitepress.importKind).to.equal("url");
    expect(vitepress.callback).to.equal("@system/vitepressToSite");
    expect(vitepress.param).to.equal("repoUrl");
    expect(vitepress.prompt).to.equal("URL for the VitePress git repo");
    expect(vitepress.useCaseTitle).to.equal("VitePress");
    expect(vitepress.useCaseTag).to.include("Import");
    expect(MicroFrontendRegistry.get(vitepress.callback).endpoint).to.equal(
      "/system/api/v1/site/import/vitepress",
    );
  });

  it("offers Quarto as a url import on the quarto endpoint", () => {
    const quarto = importItems.find((item) => item.importType === "quarto");
    expect(quarto, "a Quarto import card").to.exist;
    expect(quarto.importKind).to.equal("url");
    expect(quarto.callback).to.equal("@system/quartoToSite");
    expect(quarto.param).to.equal("repoUrl");
    expect(quarto.prompt).to.equal("URL for the Quarto git repo");
    expect(quarto.useCaseTitle).to.equal("Quarto");
    expect(quarto.useCaseTag).to.include("Import");
    expect(MicroFrontendRegistry.get(quarto.callback).endpoint).to.equal(
      "/system/api/v1/site/import/quarto",
    );
  });
});

describe("AppHaxUseCaseFilter template cards", () => {
  it("lists the starter cards as a list, each card a list item", async () => {
    const el = createFilter();
    globalThis.document.body.appendChild(el);
    await el.updateComplete;
    // set after connecting, which starts with an empty list
    el.filteredItems = [
      { dataType: "skeleton", useCaseTitle: "Course" },
      { dataType: "skeleton", useCaseTitle: "Blog" },
      { dataType: "blank", useCaseTitle: "Clean One" },
    ];
    await el.updateComplete;
    const lists = el.shadowRoot.querySelectorAll(".template-results");
    // Kits only: themes (blank Kits) are picked in the design browser, not
    // on a dashboard shelf (haxtheweb/issues#3455)
    expect(lists.length).to.equal(1);
    expect(
      el.shadowRoot.querySelector('app-hax-use-case[data-data-type="blank"]'),
    ).to.equal(null);
    lists.forEach((list) => {
      // a grid needs rows and arrow-key movement; these are cards in a list
      expect(list.getAttribute("role")).to.equal("list");
      Array.from(list.children).forEach((card) => {
        expect(card.getAttribute("role")).to.equal("listitem");
      });
    });
    expect(el.shadowRoot.querySelector('[role="gridcell"]')).to.equal(null);
    el.remove();
  });
});

describe("AppHaxUseCaseFilter use-case deep link", () => {
  function linkedFilter(param) {
    const el = createFilter();
    el.__importLinkHandled = true;
    el._getUseCaseParamFromUrl = () => param;
    Object.defineProperty(el, "updateComplete", {
      get: () => Promise.resolve(true),
    });
    return el;
  }

  it("reopens the blank Kit dialog for use-case=blank-site", async () => {
    const el = linkedFilter("blank-site");
    const opened = [];
    el.continueAction = async (index) => opened.push(index);
    const toasts = [];
    const originalToast = store.toast;
    store.toast = (msg) => toasts.push(msg);
    try {
      await el._maybeAutoOpenUseCaseFromUrl();
    } finally {
      store.toast = originalToast;
    }
    expect(opened).to.deep.equal([-1]);
    expect(toasts).to.deep.equal([]);
    expect(el.__useCaseParamHandled).to.equal(true);
  });

  it("still reports a Kit that does not exist", async () => {
    const el = linkedFilter("no-such-kit");
    el.items = [{ machineName: "course", useCaseTitle: "Course" }];
    el.continueAction = async () => {
      throw new Error("continueAction should not run");
    };
    const toasts = [];
    const originalToast = store.toast;
    store.toast = (msg) => toasts.push(msg);
    try {
      await el._maybeAutoOpenUseCaseFromUrl();
    } finally {
      store.toast = originalToast;
    }
    expect(toasts.length).to.equal(1);
    expect(toasts[0]).to.contain("no-such-kit");
  });
});

describe("AppHaxUseCaseFilter site list", () => {
  it("drops the last site's card when the list becomes empty", async () => {
    const original = store.manifest;
    const el = createFilter();
    try {
      const site = {
        id: "s1",
        title: "Only site",
        metadata: { site: { name: "only-site" } },
      };
      store.manifest = { items: [site] };
      await waitUntil(
        () => el.filteredSites.length === 1,
        "the site is listed",
      );
      // archiving or deleting the last site leaves an empty list
      store.manifest = { items: [] };
      await waitUntil(
        () => el.filteredSites.length === 0,
        "the archived site's card is dropped",
      );
      expect(el.returningSites).to.deep.equal([]);
      expect(el.errorMessage).to.equal("");
    } finally {
      store.manifest = original;
    }
  });
});

// haxtheweb/issues#3364: importer plugins the backend offers
// (choices["import.platform"]) join the import cards and run through
// site/import/{platform} with the plugin's id
describe("AppHaxUseCaseFilter importer plugins", () => {
  const contributions = {
    status: 200,
    data: {
      choices: {
        "import.platform": [
          {
            id: "importer-hugo",
            title: "Import from Hugo",
            description: "A Hugo site from a repository or a zip.",
            input: ["url", "upload"],
            uploads: [".zip"],
          },
          {
            id: "importer-jekyll",
            title: "Import from Jekyll",
            description: "A Jekyll site from a zip.",
            input: ["upload"],
            uploads: [".zip"],
          },
          { title: "no id, never offered" },
        ],
      },
    },
  };

  it("reads the importer plugins from a contributions answer", () => {
    const el = createFilter();
    expect(el._pluginChoices(contributions).map((r) => r.id)).to.deep.equal([
      "importer-hugo",
      "importer-jekyll",
    ]);
    expect(el._pluginChoices(null)).to.deep.equal([]);
    expect(el._pluginChoices({ data: {} })).to.deep.equal([]);
  });

  it("offers one entry per input a plugin takes, through siteImportByPlatform", () => {
    enableServices(["haxcms"]);
    const el = createFilter();
    el.pluginImporters = el._pluginChoices(contributions);
    const plugin = el.getImportItems().filter((item) => item.plugin);
    expect(
      plugin.map((i) => `${i.importKind}:${i.importType}`).sort(),
    ).to.deep.equal([
      "file:importer-hugo",
      "file:importer-jekyll",
      "url:importer-hugo",
    ]);
    plugin.forEach((item) => {
      expect(item.dataType).to.equal("import");
      expect(item.platform).to.equal(item.importType);
      expect(item.callback).to.equal("@system/siteImportByPlatform");
      expect(MicroFrontendRegistry.has(item.callback)).to.equal(true);
      expect(MicroFrontendRegistry.get(item.callback).endpoint).to.include(
        "/system/api/v1/site/import/{platform}",
      );
    });
    const url = plugin.find((i) => i.importKind === "url");
    expect(url.param).to.equal("url");
    const file = plugin.find((i) => i.importType === "importer-jekyll");
    expect(file.fileType).to.equal("zip");
    expect(el._fileExtensionsLabel(file)).to.equal(".zip");
  });

  it("a file type several importers take lists them all; a core type still picks core", () => {
    const el = createFilter();
    el.pluginImporters = el._pluginChoices(contributions);
    expect(
      el.importItemsForFileName("site.zip").map((i) => i.importType),
    ).to.deep.equal(["haxcms", "importer-hugo", "importer-jekyll"]);
    expect(
      el.importItemsForFileName("notes.docx").map((i) => i.importType),
    ).to.deep.equal(["docx"]);
    expect(el.importItemsForFileName("no-extension")).to.deep.equal([]);
    expect(el.importItemForFileName("site.zip").importType).to.equal("haxcms");
  });

  it("with no importer plugins the list is core's alone", () => {
    const el = createFilter();
    expect(el.getImportItems().some((item) => item.plugin)).to.equal(false);
  });
});

describe("a HAXcms site zip imports with its theme, files and site config", () => {
  it("offers a HAXcms site file card on the HAXcms import service", () => {
    enableServices(["haxcms"]);
    const el = createFilter();
    const card = el.importItemFor("file", "haxcms");
    expect(card, "a HAXcms site zip card").to.exist;
    expect(card.callback).to.equal("@system/haxcmsToSite");
    expect(card.fileType).to.equal("zip");
    expect(el._fileExtensionsLabel(card)).to.equal(".zip");
    expect(MicroFrontendRegistry.get(card.callback).endpoint).to.equal(
      "/system/api/v1/site/import/haxcms",
    );
    // with no importer plugins a .zip goes straight to it
    expect(
      el.importItemsForFileName("my-site.zip").map((i) => i.importType),
    ).to.deep.equal(["haxcms"]);
    expect(el._importKinds("file").pop().importType).to.equal("haxcms");
  });

  it("keeps the site's own theme, title, theme code, config and lineage", () => {
    const el = createFilter();
    const modal = {
      themeElement: "clean-one",
      skeletonData: {
        build: { type: "haxcms", structure: "import", items: [], files: {} },
        site: { name: "dmd", theme: "clean-one" },
      },
    };
    const lineage = [{ title: "Source" }];
    el._carryHaxcmsSite(modal, {
      siteFiles: { "custom/build/custom.es6.js": "/staged/a.js" },
      config: { regions: [] },
      lineage: lineage,
      plugins: ["comments"],
      site: { title: " Digital Multimedia Design ", theme: "custom-dmd-theme" },
    });
    expect(modal.themeElement).to.equal("custom-dmd-theme");
    expect(modal.skeletonData.site.theme).to.equal("custom-dmd-theme");
    expect(modal.skeletonData.site.title).to.equal("Digital Multimedia Design");
    expect(modal.skeletonData.build.siteFiles).to.deep.equal({
      "custom/build/custom.es6.js": "/staged/a.js",
    });
    expect(modal.skeletonData.build.config).to.deep.equal({ regions: [] });
    expect(modal.skeletonData.build.lineage).to.equal(lineage);
    expect(modal.skeletonData.build.plugins).to.deep.equal(["comments"]);
  });

  it("adds nothing an import did not bring", () => {
    const el = createFilter();
    const modal = {
      themeElement: "clean-one",
      skeletonData: {
        build: { type: "haxcms", structure: "import", items: [] },
        site: { name: "plain", theme: "clean-one" },
      },
    };
    el._carryHaxcmsSite(modal, {
      siteFiles: {},
      config: null,
      lineage: null,
      plugins: null,
      site: { title: "", theme: null },
    });
    expect(modal.themeElement).to.equal("clean-one");
    expect(modal.skeletonData.build).to.deep.equal({
      type: "haxcms",
      structure: "import",
      items: [],
    });
    expect(modal.skeletonData.site.title).to.be.undefined;
  });

  it("says so when the server does not take site zips", () => {
    const el = createFilter();
    expect(
      el._siteZipImportOff({
        status: 403,
        body: { data: { reason: "DISABLED" } },
      }),
    ).to.equal(true);
    expect(el._siteZipImportOff({ status: 403, body: null })).to.equal(false);
    expect(
      el._siteZipImportOff({
        status: 400,
        body: { data: { reason: "INVALID_SITE" } },
      }),
    ).to.equal(false);
    expect(el._siteZipImportOff(null)).to.equal(false);
  });
});

describe("counts before an importer plugin imports (site/import/{platform}/inspect)", () => {
  const SUMMARY = {
    counted: true,
    importer: "importer-hugo",
    filename: "field-notes",
    title: "Field Notes",
    kinds: { pages: 9, files: 3, quiz: 0, widgets: 2 },
    outline: [
      { title: "Welcome" },
      {
        title: "Posts",
        children: [{ title: "Second Walk" }, { title: "<b>First</b> Walk" }],
      },
    ],
    warnings: ["not converted: shortcode:notice (1)"],
  };
  const hugo = { plugin: true, platform: "importer-hugo" };
  let realCall;
  beforeEach(() => {
    enableServices(["haxcms"]);
    realCall = MicroFrontendRegistry.call;
  });
  afterEach(() => {
    MicroFrontendRegistry.call = realCall;
    document
      .querySelectorAll("app-hax-import-summary-dialog")
      .forEach((d) => d.remove());
  });

  it("lists the named kinds in order, other kinds after them, files last, and drops empty ones", () => {
    expect(
      importSummaryCounts(SUMMARY.kinds, {
        pages: "Pages",
        quiz: "Quizzes",
        files: "Files",
      }),
    ).to.deep.equal([
      { kind: "pages", count: 9, label: "Pages" },
      { kind: "widgets", count: 2, label: "widgets" },
      { kind: "files", count: 3, label: "Files" },
    ]);
    expect(importSummaryCounts(null)).to.deep.equal([]);
    expect(importOutlineSize(SUMMARY.outline)).to.equal(4);
  });

  it("asks the inspect route with the import's own payload and shows the counts as text", async () => {
    const el = createFilter();
    const calls = [];
    MicroFrontendRegistry.call = async (name, params) => {
      calls.push({ name, params });
      return { status: 200, data: SUMMARY };
    };
    const answer = el._confirmImportSummary(
      MicroFrontendRegistry,
      hugo,
      { url: "https://example.org/site.zip", platform: "importer-hugo" },
      "",
    );
    await waitUntil(() => {
      const d = document.querySelector("app-hax-import-summary-dialog");
      return d && d.shadowRoot && d.shadowRoot.querySelector("dialog[open]");
    });
    expect(calls[0].name).to.equal("@system/siteImportInspect");
    expect(calls[0].params.platform).to.equal("importer-hugo");
    const root = document.querySelector(
      "app-hax-import-summary-dialog",
    ).shadowRoot;
    const counts = [...root.querySelectorAll(".counts li")].map((li) =>
      li.textContent.replace(/\s+/g, " ").trim(),
    );
    expect(counts).to.deep.equal(["9 Pages", "2 widgets", "3 Files"]);
    expect(root.querySelector(".source").textContent).to.equal("Field Notes");
    // a plugin's titles are text, never markup
    expect(root.querySelector(".outline b")).to.equal(null);
    expect(root.querySelector(".outline").textContent).to.contain(
      "<b>First</b> Walk",
    );
    expect(root.querySelector(".left-out li").textContent).to.equal(
      "not converted: shortcode:notice (1)",
    );
    expect(root.activeElement).to.equal(root.querySelector(".ok"));
    root.querySelector(".ok").click();
    expect(await answer).to.equal(true);
  });

  it("passes axe, light and dark, and fits a phone-width screen", async () => {
    const { setViewport } = await import("@web/test-runner-commands");
    const el = createFilter();
    MicroFrontendRegistry.call = async () => ({ status: 200, data: SUMMARY });
    for (const scheme of ["light", "dark"]) {
      document.documentElement.style.colorScheme = scheme;
      const answer = el._confirmImportSummary(
        MicroFrontendRegistry,
        hugo,
        {},
        "a.zip",
      );
      await waitUntil(() => {
        const d = document.querySelector("app-hax-import-summary-dialog");
        return d && d.shadowRoot && d.shadowRoot.querySelector("dialog[open]");
      });
      const d = document.querySelector("app-hax-import-summary-dialog");
      await expect(d).shadowDom.to.be.accessible();
      d.shadowRoot.querySelector(".cancel").click();
      await answer;
    }
    document.documentElement.style.colorScheme = "";
    await setViewport({ width: 360, height: 640 });
    const answer = el._confirmImportSummary(
      MicroFrontendRegistry,
      hugo,
      {},
      "a.zip",
    );
    await waitUntil(() => {
      const d = document.querySelector("app-hax-import-summary-dialog");
      return d && d.shadowRoot && d.shadowRoot.querySelector("dialog[open]");
    });
    const root = document.querySelector(
      "app-hax-import-summary-dialog",
    ).shadowRoot;
    const box = root.querySelector("dialog").getBoundingClientRect();
    expect(box.width).to.be.at.most(360);
    expect(box.left).to.be.at.least(0);
    // both buttons can be reached on a phone without scrolling the page
    for (const btn of root.querySelectorAll(".acts button")) {
      const r = btn.getBoundingClientRect();
      expect(r.bottom).to.be.at.most(640);
      expect(r.height).to.be.at.least(24);
    }
    root.querySelector(".cancel").click();
    await answer;
    await setViewport({ width: 1280, height: 800 });
  });

  // haxtheweb/issues#3585: choose the kinds an import brings over
  describe("when the importer can leave kinds out (selectable)", () => {
    const COURSE = {
      counted: true,
      importer: "importer-cartridge",
      filename: "course",
      title: "Course",
      kinds: { page: 12, assignment: 4, quiz: 5, files: 30 },
      selectable: ["page", "assignment", "quiz"],
      outline: [{ title: "Week 1", children: [{ title: "Quiz 1" }] }],
    };
    const cartridge = { plugin: true, platform: "importer-cartridge" };
    async function open(data = COURSE) {
      const el = createFilter();
      MicroFrontendRegistry.call = async () => ({ status: 200, data });
      const answer = el._confirmImportSummary(
        MicroFrontendRegistry,
        cartridge,
        {},
        "course.imscc",
      );
      await waitUntil(() => {
        const d = document.querySelector("app-hax-import-summary-dialog");
        return d && d.shadowRoot && d.shadowRoot.querySelector("dialog[open]");
      });
      const d = document.querySelector("app-hax-import-summary-dialog");
      const box = (kind) =>
        d.shadowRoot.querySelector(`[data-kind="${kind}"] simple-fields-field`);
      const tick = async (kind, on) => {
        const input = await waitUntil(() => {
          const f = box(kind);
          return f && f.shadowRoot && f.shadowRoot.querySelector("input");
        }).then(() => box(kind).shadowRoot.querySelector("input"));
        if (input.checked !== on) {
          input.click();
        }
        await waitUntil(() => d._leftOut.includes(kind) === !on);
        await d.updateComplete;
      };
      return { d, root: d.shadowRoot, answer, box, tick };
    }

    it("offers a ticked checkbox for each kind, and says what always comes along", async () => {
      const { root, answer, box } = await open();
      expect(root.querySelector("legend").textContent).to.equal(
        "Choose what to bring over",
      );
      expect(root.querySelector(".counts")).to.equal(null);
      for (const [kind, label] of [
        ["page", "Content pages (12)"],
        ["assignment", "Assignments (4)"],
        ["quiz", "Quizzes (5)"],
      ]) {
        expect(box(kind).label).to.equal(label);
        expect(box(kind).value).to.equal(true);
      }
      expect(box("files")).to.equal(null);
      expect(
        root.querySelector('[data-kind="files"]').textContent.trim(),
      ).to.equal("Files (30)");
      root.querySelector(".ok").click();
      // everything kept: the import is asked for as it always was
      expect(await answer).to.equal(true);
    });

    it("answers with the kinds that were kept, and no longer promises every page", async () => {
      const { root, answer, tick } = await open();
      const pages = () =>
        root.querySelector(".pages summary").textContent.trim();
      expect(pages()).to.equal("Pages it will make (2)");
      await tick("quiz", false);
      expect(pages()).to.equal("All pages in the source (2)");
      root.querySelector(".ok").click();
      expect(await answer).to.deep.equal(["page", "assignment"]);
    });

    it("ticking a kind again puts it back", async () => {
      const { root, answer, tick } = await open();
      await tick("quiz", false);
      await tick("quiz", true);
      root.querySelector(".ok").click();
      expect(await answer).to.equal(true);
    });

    it("can't import nothing, and says so", async () => {
      const { root, answer, tick } = await open();
      const status = root.querySelector('[role="status"]');
      expect(status.textContent).to.equal("");
      for (const kind of COURSE.selectable) {
        await tick(kind, false);
      }
      expect(root.querySelector(".ok").disabled).to.equal(true);
      expect(status.textContent).to.equal("Choose at least one to import.");
      await tick("page", true);
      expect(root.querySelector(".ok").disabled).to.equal(false);
      root.querySelector(".cancel").click();
      expect(await answer).to.equal(false);
    });

    it("one kind is no choice: it shows the counts", async () => {
      const { root, answer } = await open({
        ...COURSE,
        kinds: { page: 12, files: 30 },
      });
      expect(root.querySelector("fieldset")).to.equal(null);
      expect(root.querySelectorAll(".counts li").length).to.equal(2);
      root.querySelector(".cancel").click();
      await answer;
    });

    it("passes axe, light and dark, with boxes the same height that fit a phone", async () => {
      const { setViewport } = await import("@web/test-runner-commands");
      await setViewport({ width: 360, height: 640 });
      try {
        for (const scheme of ["light", "dark"]) {
          document.documentElement.style.colorScheme = scheme;
          const { d, root, answer, tick } = await open();
          await tick("quiz", false);
          await expect(d).shadowDom.to.be.accessible();
          // the card a person sees: the field's own box, or the plain one
          const boxes = [...root.querySelectorAll(".choices li")].map((li) =>
            (
              li.querySelector("simple-fields-field") || li
            ).getBoundingClientRect(),
          );
          expect(new Set(boxes.map((b) => Math.round(b.height))).size).to.equal(
            1,
          );
          // the box sits beside its label, never on it, both mid-card
          const field = root.querySelector(
            '[data-kind="page"] simple-fields-field',
          );
          const label = field.shadowRoot
            .querySelector("[part~=label]")
            .getBoundingClientRect();
          const input = field.shadowRoot
            .querySelector("input")
            .getBoundingClientRect();
          const card = field.getBoundingClientRect();
          expect(
            input.left >= label.right || input.right <= label.left,
          ).to.equal(true);
          const middle = (r) => r.top + r.height / 2;
          expect(Math.abs(middle(input) - middle(card))).to.be.at.most(3);
          for (const b of boxes) {
            expect(b.right).to.be.at.most(360);
            expect(b.height).to.be.at.least(24);
          }
          root.querySelector(".cancel").click();
          await answer;
        }
      } finally {
        document.documentElement.style.colorScheme = "";
        await setViewport({ width: 1280, height: 800 });
      }
    });
  });

  it("Cancel stops the import", async () => {
    const el = createFilter();
    MicroFrontendRegistry.call = async () => ({ status: 200, data: SUMMARY });
    const answer = el._confirmImportSummary(
      MicroFrontendRegistry,
      hugo,
      {},
      "a.zip",
    );
    await waitUntil(() => {
      const d = document.querySelector("app-hax-import-summary-dialog");
      return d && d.shadowRoot && d.shadowRoot.querySelector("dialog[open]");
    });
    document
      .querySelector("app-hax-import-summary-dialog")
      .shadowRoot.querySelector(".cancel")
      .click();
    expect(await answer).to.equal(false);
    expect(document.querySelector("app-hax-import-summary-dialog")).to.equal(
      null,
    );
  });

  it("goes straight on when nothing is counted: core importers, counted false, no route", async () => {
    const el = createFilter();
    let asked = 0;
    MicroFrontendRegistry.call = async () => {
      asked++;
      return asked === 1
        ? { status: 200, data: { counted: false, importer: "importer-hugo" } }
        : { status: 404, data: null };
    };
    expect(
      await el._confirmImportSummary(
        MicroFrontendRegistry,
        { importType: "docx" },
        {},
        "",
      ),
    ).to.equal(true);
    expect(asked).to.equal(0);
    expect(
      await el._confirmImportSummary(MicroFrontendRegistry, hugo, {}, ""),
    ).to.equal(true);
    expect(
      await el._confirmImportSummary(MicroFrontendRegistry, hugo, {}, ""),
    ).to.equal(true);
    expect(document.querySelector("app-hax-import-summary-dialog")).to.equal(
      null,
    );
  });

  it("an importer that can't read the source says why and stops", async () => {
    const el = createFilter();
    const toasts = [];
    const realToast = store.toast;
    store.toast = (msg) => toasts.push(msg);
    MicroFrontendRegistry.call = async () => ({
      status: 422,
      data: { error: "no Hugo site found in notes" },
    });
    try {
      expect(
        await el._confirmImportSummary(MicroFrontendRegistry, hugo, {}, ""),
      ).to.equal(false);
    } finally {
      store.toast = realToast;
    }
    expect(toasts[toasts.length - 1]).to.equal("no Hugo site found in notes");
  });
});

describe("AppHaxUseCaseFilter Kit list and session refresh", () => {
  it("waits for the session refresh before loading Kits and themes", async () => {
    const prev = {
      appReady: store.appReady,
      jwt: store.jwt,
      appSettings: store.appSettings,
      AppHaxAPI: store.AppHaxAPI,
      authTesting: store.authTesting,
    };
    // signed in with a stored token while the refresh is still running
    store.authTesting = true;
    store.AppHaxAPI = store.AppHaxAPI || {};
    store.appSettings = {};
    store.jwt = "a-jwt";
    store.appReady = true;
    const el = createFilter();
    let loads = 0;
    el.updateSkeletonResults = () => {
      loads++;
    };
    el.updateSiteResults = () => {};
    try {
      // let the store watchers run while the refresh is still going
      await waitUntil(() => !!el.isLoggedIn);
      await Promise.resolve();
      expect(loads).to.equal(0);
      store.authTesting = false;
      await waitUntil(() => loads === 1, "the Kit list never loaded");
      store.authTesting = true;
      store.authTesting = false;
      await Promise.resolve();
      await Promise.resolve();
      expect(loads).to.equal(1);
    } finally {
      store.appReady = prev.appReady;
      store.jwt = prev.jwt;
      store.appSettings = prev.appSettings;
      store.AppHaxAPI = prev.AppHaxAPI;
      store.authTesting = prev.authTesting;
    }
  });
});

describe("AppHaxUseCaseFilter search and sort (haxtheweb/issues#3542)", () => {
  let el;
  let savedManifest;
  beforeEach(async () => {
    savedManifest = store.manifest;
    el = createFilter();
    globalThis.document.body.appendChild(el);
    await el.updateComplete;
  });
  afterEach(() => {
    el.remove();
    store.manifest = savedManifest;
    store.searchTerm = "";
  });
  const sortItems = () => [
    ...el.shadowRoot.querySelectorAll("#sort-menu .sort-menu-item"),
  ];
  const active = () => el.shadowRoot.activeElement;

  it("C2: the sort menu marks the active sort and moves with arrows", async () => {
    el.sortOption = "az";
    await el._toggleSortMenu(true);
    const items = sortItems();
    expect(items.length).to.equal(5);
    items.forEach((i) =>
      expect(i.getAttribute("role")).to.equal("menuitemradio"),
    );
    const checked = items.filter(
      (i) => i.getAttribute("aria-checked") === "true",
    );
    expect(checked.length).to.equal(1);
    expect(checked[0].dataset.sort).to.equal("az");
    // focus starts on the active choice; only it is in the tab order
    expect(active()).to.equal(checked[0]);
    expect(items.filter((i) => i.tabIndex === 0).length).to.equal(1);
    const key = (k) =>
      active().dispatchEvent(
        new KeyboardEvent("keydown", { key: k, bubbles: true, composed: true }),
      );
    key("ArrowDown");
    expect(active().dataset.sort).to.equal("za");
    key("ArrowUp");
    key("ArrowUp");
    expect(active().dataset.sort).to.equal("newest");
    // wraps around
    key("ArrowUp");
    expect(active().dataset.sort).to.equal("theme");
    key("Home");
    expect(active().dataset.sort).to.equal("newest");
    key("End");
    expect(active().dataset.sort).to.equal("theme");
    key("Escape");
    await el.updateComplete;
    expect(el.sortMenuOpen).to.equal(false);
    await waitUntil(
      () => active() === el.shadowRoot.querySelector(".sort-button"),
      "focus back on the sort button",
    );
  });

  it("C2: choosing a sort closes the menu and returns to the button", async () => {
    await el._toggleSortMenu(true);
    sortItems()
      .find((i) => i.dataset.sort === "oldest")
      .click();
    await el.updateComplete;
    expect(el.sortOption).to.equal("oldest");
    expect(el.sortMenuOpen).to.equal(false);
    await waitUntil(
      () => active() === el.shadowRoot.querySelector(".sort-button"),
      "focus back on the sort button",
    );
  });

  it("C4: the empty Kit search shows the term as typed; Clear search refocuses the box", async () => {
    el.items = [
      { dataType: "skeleton", useCaseTitle: "Course", useCaseTag: [] },
    ];
    await el.updateComplete;
    const field = el.shadowRoot.querySelector("#searchField");
    field.value = "Phys 212";
    el.handleSearch({ target: field });
    await el.updateComplete;
    const message = el.shadowRoot.querySelector(".no-results");
    expect(message.textContent).to.contain('"Phys 212"');
    el.shadowRoot.querySelector(".no-results-wrap button").click();
    await el.updateComplete;
    expect(field.value).to.equal("");
    expect(active()).to.equal(field);
  });

  it("C5: the site list stays filtered when the listing reloads", async () => {
    store.manifest = {
      items: [
        { id: "a", title: "Physics", slug: "/a", metadata: { site: {} } },
        { id: "b", title: "Chemistry", slug: "/b", metadata: { site: {} } },
      ],
    };
    el.updateSiteResults();
    el.handleSearch({ target: { value: "phys" } });
    expect(el.filteredSites.map((s) => s.id)).to.deep.equal(["a"]);
    // an archive refreshes the listing: the box still says "phys"
    store.manifest = {
      items: [
        { id: "a", title: "Physics", slug: "/a", metadata: { site: {} } },
        { id: "c", title: "Biology", slug: "/c", metadata: { site: {} } },
      ],
    };
    el.updateSiteResults();
    expect(el.filteredSites.map((s) => s.id)).to.deep.equal(["a"]);
  });
});

describe("AppHaxUseCaseFilter opening a Kit (haxtheweb/issues#3546 C15)", () => {
  let saved;
  beforeEach(() => {
    saved = {
      set: store.setProcessingVisual,
      clear: store.clearProcessingVisual,
    };
  });
  afterEach(() => {
    store.setProcessingVisual = saved.set;
    store.clearProcessingVisual = saved.clear;
  });

  it("loads once however often the card is clicked, and shows progress on a slow load", async () => {
    const el = createFilter();
    const calls = { open: 0, busy: 0, cleared: 0 };
    store.setProcessingVisual = () => calls.busy++;
    store.clearProcessingVisual = () => calls.cleared++;
    let finish;
    el._openTemplateModal = () => {
      calls.open++;
      return new Promise((r) => {
        finish = r;
      });
    };
    const first = el.openTemplateModal({ dataType: "skeleton" });
    el.openTemplateModal({ dataType: "skeleton" });
    el.openTemplateModal({ dataType: "skeleton" });
    expect(calls.open).to.equal(1);
    await waitUntil(() => calls.busy === 1, "progress shown on a slow load");
    finish();
    await first;
    expect(calls.cleared).to.equal(1);
    // the next click loads again
    el._openTemplateModal = async () => {
      calls.open++;
    };
    await el.openTemplateModal({ dataType: "skeleton" });
    expect(calls.open).to.equal(2);
    // a quick load never flashes the notice
    expect(calls.busy).to.equal(1);
  });

  it("leaves a failure toast up instead of clearing it with the notice", async () => {
    const el = createFilter();
    const calls = { cleared: 0, busy: 0 };
    store.setProcessingVisual = () => calls.busy++;
    store.clearProcessingVisual = () => calls.cleared++;
    // a slow load: it fails once the progress notice is showing
    el._openTemplateModal = async () => {
      await waitUntil(() => calls.busy === 1, "progress shown on a slow load");
      store.toast("Could not load the Kit");
    };
    await el.openTemplateModal({ dataType: "skeleton" });
    expect(calls.cleared).to.equal(0);
  });
});
