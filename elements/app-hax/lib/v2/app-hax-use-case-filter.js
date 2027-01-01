/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { LitElement, html, css } from "lit";
import "@haxtheweb/simple-tooltip/simple-tooltip.js";
import { I18NMixin } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";
import "@haxtheweb/simple-icon/lib/simple-icons.js";
import "@haxtheweb/simple-icon/lib/simple-icon-lite.js";
import "@haxtheweb/hax-iconset/lib/simple-hax-iconset.js";
import { store } from "./AppHaxStore.js";
import { HaxUiAdminTokens } from "@haxtheweb/d-d-d/lib/HaxUiAdminTokens.js";
import { HaxUiAdminControls } from "@haxtheweb/d-d-d/lib/HaxUiAdminControls.js";
import { adminPrompt } from "@haxtheweb/haxcms-elements/lib/core/admin/haxcms-admin-confirm.js";
import { askImportUrl, isImportUrl } from "./app-hax-import-url-dialog.js";
import { showImportSummary } from "./app-hax-import-summary-dialog.js";
import "./app-hax-use-case.js";
import "./app-hax-search-results.js";
import "./app-hax-site-creation-modal.js";
import { BROWSE_PARAM } from "./app-hax-design-browser.js";
import { trimChars } from "@haxtheweb/utils/lib/safe-html.js";

export class AppHaxUseCaseFilter extends I18NMixin(LitElement) {
  static get tag() {
    return "app-hax-use-case-filter";
  }

  constructor() {
    super();
    this.t = this.t || {};
    this.t = {
      ...this.t,
      templates: "Kits",
      moreTemplates: "More Kits",
      browseAllTemplateStarters: "Browse all Kits",
      moreTemplatesTooltip: "More Kits",
      import: "Import",
      importContentFromExistingSource: "Import content from an existing source",
      importContent: "Import content",
      quickCreateOptions: "Quick create options",
      filterAndSearchSiteTemplates: "Filter and search Kits",
      search: "Search",
      searchHelp:
        "Type to search for Kits and existing sites. Press Escape to clear.",
      sortOptions: "Sort options",
      recentlyUpdated: "Recently updated",
      titleAZ: "Title A–Z",
      titleZA: "Title Z–A",
      leastRecentlyUpdated: "Least recently updated",
      themeName: "Theme name",
      clearFiltersHelp: "Clear all active filters and search terms",
      returnTo: "Continue building...",
      siteView: "Which sites to show",
      activeSites: "Active",
      archivedSites: "Archived",
      archivedSitesFailed: "Unable to load archived sites",
      previouslyCreatedSites: "Previously created sites",
      createNewSite: "Create New Site",
      browseAllStartingPoints: "All ways to start",
      optionsAvailable: "{count} options available",
      fromTemplate: "From a Kit",
      browseAllTemplates: "Browse all {count} Kits",
      browseAllThemes: "Browse all {count} themes",
      browseAllHelp: "Search and filter by use case, layout and design system",
      usedOnYourSites: "Used on your sites",
      templateBasedStarters: "Kits",
      noTemplatesMatchFilters: "No Kits match your current filters.",
      fromExistingSource: "From Existing Source",
      importOptions: "Import options",
      noImportOptionsMatchFilters:
        "No import options match your current filters.",
      fromAFile: "From a file",
      fromAFileDescription:
        "Pick any file. HAX works out what it is and uses the matching importer.",
      chooseAFile: "Choose a file…",
      fromAUrl: "From a URL",
      fromAUrlDescription: "Paste a link, then say what kind of site it is.",
      enterAUrlEllipsis: "Enter a URL…",
      importFromAUrl: "Import from a URL",
      url: "URL",
      whatKindOfSite: "What kind of site is it?",
      importAFile: "Import a file",
      pluginImporterTooltip: "Importer plugin",
      beforeYouImport: "Before you import",
      importSummaryIntro:
        "Here is what this import will bring over. Nothing has been imported yet.",
      whatComesOver: "What comes over",
      pagesItWillMake: "Pages it will make ({count})",
      chooseWhatComesOver: "Choose what to bring over",
      allPagesInTheSource: "All pages in the source ({count})",
      chooseAtLeastOne: "Choose at least one to import.",
      importKindCount: "{kind} ({count})",
      leftOutOrNotConverted: "Left out or not converted ({count})",
      importKindPages: "Pages",
      importKindPosts: "Posts",
      importKindSyllabus: "Syllabus",
      importKindPage: "Content pages",
      importKindAssignment: "Assignments",
      importKindDiscussion: "Discussions",
      importKindQuiz: "Quizzes",
      importKindLink: "Links",
      importKindFiles: "Files",
      continue: "Continue",
      noImporterForType: "HAX can't make a site from a {type} file.",
      noImporterForFile: "HAX can't make a site from this file.",
      supportedFileTypes:
        "Sites can be made from .docx, .odt, .pdf, .pptx, .odp, .xlsx, .ods, .md, .txt, .html or .htm",
      loadingTemplates: "Loading Kits...",
      noKitsMatchSearch: 'No Kits match "{term}".',
      clearSearch: "Clear search",
      showAllKits: "Show all Kits",
      archivedSitesHeading: "Archived sites",
      noTemplatesAvailable:
        "No Kits available. You can still start from a blank Kit.",
      blankSite: "Blank Kit",
      homePageTitle: "Home",
      homePageContent: "Edit this page to get started on your HAX site!",
      blankSiteDescriptionTheme: "The Clean One theme and one blank Home page",
      couldNotFindUseCase: "Could not find use-case: {useCase}",
      skeletonsEndpointNotConfigured: "Kits endpoint not configured",
      untitledTemplate: "Untitled Kit",
      customizable: "Customizable",
      untitledTheme: "Untitled Theme",
      startWithBlankSiteUsingTheme:
        "A blank Kit: this theme and one blank Home page",
      noTemplatesFound: "No Kits Found",
      failedToLoadData: "Failed to load data: {error}",
      templateMissingSkeletonUrl:
        "This Kit isn't configured yet (missing Kit URL).",
      templateInvalidSkeletonUrl:
        "This Kit isn't configured yet (invalid Kit URL).",
      failedToLoadTemplateSkeleton: "Failed to load the Kit.",
      newSite: "New site",
      importedSite: "Imported site",
      enterAUrl: "Enter a URL",
      cancel: "Cancel",
      importInvalidStructure: "Import did not return a valid structure",
      importFailed: "The import failed. Try again.",
      wordDocImportTitle: "Word Doc",
      wordDocImportDescription: "Import a .docx outline into a new HAX site",
      wordDocImportTooltip: "DOCX import",
      pdfImportDescription: "Import a .pdf outline into a new HAX site",
      pdfImportTooltip: "PDF import",
      powerpointImportDescription: "Import a .pptx outline into a new HAX site",
      powerpointImportTooltip: "PPTX import",
      excelImportDescription:
        "Import a .xlsx site structure into a new HAX site",
      excelImportTooltip: "XLSX import",
      htmlFileImportTitle: "HTML File",
      htmlFileImportDescription:
        "Import a .html/.htm outline into a new HAX site",
      htmlFileImportTooltip: "HTML file import",
      odtImportTitle: "OpenDocument Text",
      odtImportDescription: "Import an .odt outline into a new HAX site",
      odtImportTooltip: "ODT import",
      odpImportTitle: "OpenDocument Presentation",
      odpImportDescription:
        "Import an .odp presentation into a new HAX site; each slide becomes a page",
      odpImportTooltip: "ODP import",
      odsImportTitle: "OpenDocument Spreadsheet",
      odsImportDescription:
        "Import an .ods outline (title, slug, parent, content columns) into a new HAX site",
      odsImportTooltip: "ODS import",
      markdownImportTitle: "Markdown",
      markdownImportDescription: "Import a .md outline into a new HAX site",
      markdownImportTooltip: "Markdown import",
      textFileImportTitle: "Text File",
      textFileImportDescription:
        "Import a .txt file into a new HAX site; # headings become pages",
      textFileImportTooltip: "TXT import",
      gitbookImportDescription: "Import a GitBook repo into a new HAX site",
      gitBasedImport: "Git-based import",
      gitbookImportPrompt: "URL for the GitBook git repo",
      haxcmsImportDescription: "Import content from an existing HAXcms site",
      haxcmsImportTooltip: "HAXcms import",
      haxcmsImportPrompt: "URL for the HAXcms site",
      haxcmsZipImportTitle: "HAXcms site",
      haxcmsZipImportDescription:
        "Import a site downloaded from HAX (a .zip with site.json) into a new HAX site, with its theme, files and settings",
      haxcmsZipImportTooltip: "HAXcms site zip import",
      siteZipImportOff:
        "This server does not take site zips. Its operator can turn on site zip import.",
      notionImportDescription: "Import a Notion-exported git repo",
      notionImportTooltip: "Notion import",
      notionImportPrompt: "URL for the Notion git repo",
      htmlUrlImportTitle: "HTML URL",
      htmlUrlImportDescription: "Import remote HTML from a URL into HAX",
      htmlUrlImportTooltip: "HTML import",
      htmlUrlImportPrompt: "URL for the HTML content",
      pressbooksImportDescription: "Import a Pressbooks site URL into HAX",
      pressbooksImportTooltip: "Pressbooks import",
      pressbooksImportPrompt: "URL for the Pressbooks site",
      wordpressPagesImportTitle: "WordPress Pages",
      wordpressPagesImportDescription:
        "Import WordPress pages into a new HAX site",
      wordpressPagesImportTooltip: "WordPress import",
      wordpressPagesImportPrompt: "URL for the WordPress site",
      drupalImportDescription: "Import a Drupal site URL into HAX",
      drupalImportTooltip: "Drupal import",
      drupalImportPrompt: "URL for the Drupal site",
      ploneImportDescription: "Import a Plone site URL into HAX",
      ploneImportTooltip: "Plone import",
      ploneImportPrompt: "URL for the Plone site",
      openstaxImportDescription:
        "Import an OpenStax textbook into a new HAX site",
      openstaxImportTooltip: "OpenStax import",
      openstaxImportPrompt: "URL for the OpenStax book",
      vitepressImportDescription:
        "Import a VitePress docs repo into a new HAX site",
      vitepressImportPrompt: "URL for the VitePress git repo",
      quartoImportDescription: "Import a Quarto docs repo into a new HAX site",
      quartoImportPrompt: "URL for the Quarto git repo",
    };
    this.registerLocalization({
      context: this,
      localesPath:
        new URL(
          "../../locales/app-hax-use-case-filter.en.json",
          import.meta.url,
        ).href + "/../",
    });
    this.windowControllers = new AbortController();
    this.searchTerm = "";
    this.searchTermDisplay = "";
    this.disabled = false;
    this.showSearch = false;
    this.items = [];
    // importer plugins the backend offers (choices["import.platform"])
    this.pluginImporters = [];
    this.filteredItems = [];
    this.filteredSites = [];
    this.activeFilters = [];
    this.filters = [];
    this.searchQuery = "";
    this.demoLink = "";
    this.errorMessage = "";
    this.loading = false;
    this.kitsAsked = false;
    this.sitesAnswered = false;
    this.selectedCardIndex = null;
    this.returningSites = [];
    this.siteView = "active";
    this.archivedSites = [];
    this.allFilters = new Set();
    this.dark = false;
    this.isMobile = false;
    this.isLoggedIn = false;
    this.sortMenuOpen = false;
    // Default to sorting sites by most recently updated
    this.sortOption = "newest";
    // how many templates or themes show before "Browse all"
    this.shelfSize = 5;

    // Advanced template visibility (controlled via Merlin programs)
    this.showTerrible = false;
    this.showHidden = false;
    // URL-driven flow: allow deep-linking into a specific template / use-case
    // Example: ?use-case=course-template
    this.__useCaseParamHandled = false;
    this.__useCaseParamHandling = false;

    // Listen to store changes for dark mode and manifest updates
    if (typeof store !== "undefined") {
      import("mobx").then(({ autorun, toJS }) => {
        autorun(() => {
          const _mobx_val_0 = toJS(store.darkMode);
          Promise.resolve().then(() => {
            this.dark = _mobx_val_0;
          });
        });
        autorun(() => {
          const _mobx_val_0 = toJS(store.isMobile);
          Promise.resolve().then(() => {
            this.isMobile = _mobx_val_0;
          });
        });
        // Watch for appReady AND login state to trigger skeleton loading
        let hasLoaded = false;
        autorun(() => {
          const _mobx_val_0 = toJS(store.appReady);
          const _mobx_val_1 = toJS(store.isLoggedIn);
          const _mobx_val_2 = toJS(store.showTerribleTemplates);
          const _mobx_val_3 = toJS(store.showHiddenTemplates);
          const _mobx_val_4 = toJS(store.authTesting);
          Promise.resolve().then(() => {
            const appReady = _mobx_val_0;
            const loggedIn = _mobx_val_1;
            // session rehydration still running: its request tokens are not
            // set yet, so the Kit, theme and plugin requests would be refused
            // and the refused answers reload the dashboard. Wait for it, as
            // the sites list does (app-hax.js, haxtheweb/issues#3466)
            const authTesting = !!_mobx_val_4;

            this.isLoggedIn = loggedIn;

            // Track advanced template visibility flags from the store
            this.showTerrible = _mobx_val_2;
            this.showHidden = _mobx_val_3;

            // Trigger skeleton/theme loading when both app is ready and user is logged in
            // Only load once per session
            if (appReady && loggedIn && !authTesting && !hasLoaded) {
              hasLoaded = true;
              this.updateSkeletonResults();
              this.updateSiteResults();
            }
          });
        });

        // Rebuild skeleton/theme listing when toggles change
        let lastShowTerrible = null;
        let lastShowHidden = null;
        autorun(() => {
          const _mobx_val_0 = toJS(store.appReady);
          const _mobx_val_1 = toJS(store.isLoggedIn);
          const _mobx_val_2 = toJS(store.showTerribleTemplates);
          const _mobx_val_3 = toJS(store.showHiddenTemplates);
          Promise.resolve().then(() => {
            const appReady = _mobx_val_0;
            const loggedIn = _mobx_val_1;
            const showTerrible = _mobx_val_2;
            const showHidden = _mobx_val_3;

            if (lastShowTerrible === null && lastShowHidden === null) {
              lastShowTerrible = showTerrible;
              lastShowHidden = showHidden;
              return;
            }

            if (
              appReady &&
              loggedIn &&
              (showTerrible !== lastShowTerrible ||
                showHidden !== lastShowHidden)
            ) {
              lastShowTerrible = showTerrible;
              lastShowHidden = showHidden;
              this.updateSkeletonResults();
              // maintain filters list by re-appending site tags after rebuild
              this.updateSiteResults();
            }
          });
        });
        // Watch for manifest changes and update site results. An empty list
        // counts: after the last site is archived or deleted the cards must
        // go, or the next render hands the stale sites back to the results.
        autorun(() => {
          const _mobx_val_0 = toJS(store.manifest);
          Promise.resolve().then(() => {
            const manifest = _mobx_val_0;
            if (manifest && Array.isArray(manifest.items)) {
              this.updateSiteResults();
            }
          });
        });
      });
    }
  }

  static get properties() {
    return {
      searchTerm: { type: String },
      /** the search as typed, case kept, for messages */
      searchTermDisplay: { type: String },
      showSearch: { type: Boolean, reflect: true, attribute: "show-search" },
      showFilter: { type: Boolean, reflect: true, attribute: "show-filter" },
      disabled: { type: Boolean, reflect: true },
      items: { type: Array },
      filteredItems: { type: Array },
      filteredSites: { type: Array },
      activeFilters: { type: Array },
      filters: { type: Array },
      searchQuery: { type: String },
      demoLink: { type: String },
      errorMessage: { type: String },
      loading: { type: Boolean },
      /** Kits have been asked for: only then can there be "no Kits" */
      kitsAsked: { type: Boolean, attribute: false },
      /** the sites list has answered: only then can there be "no sites" */
      sitesAnswered: { type: Boolean, attribute: false },
      selectedCardIndex: { type: Number },
      returningSites: { type: Array },
      /** "active" or "archived": which sites Continue building... shows */
      siteView: { type: String, attribute: false },
      archivedSites: { type: Array, attribute: false },
      allFilters: { attribute: false },
      dark: { type: Boolean, reflect: true },
      isMobile: { type: Boolean, attribute: false },
      isLoggedIn: { type: Boolean },
      sortOption: { type: String, attribute: "sort-option" },
      sortMenuOpen: { type: Boolean },
      showTerrible: { type: Boolean, attribute: false },
      showHidden: { type: Boolean, attribute: false },
    };
  }

  static get styles() {
    return [
      ...HaxUiAdminTokens,
      ...HaxUiAdminControls,
      css`
        /* Continue building... heading with the Active / Archived switch */
        .returnTo-head {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: space-between;
          gap: var(--hax-ui-gap-lg);
        }
        .returnTo-head h2 {
          margin-bottom: 0;
        }
        :root {
          --page-column-width: 800px;
        }
        :host {
          overflow: hidden;
          display: block;
          max-width: 100%;
          font-family: var(--ddd-font-primary, sans-serif);
          margin-top: 2px;
        }
        :host([dark]) {
          --accent-color: var(--ddd-theme-default-white, white);
        }
        :host([light]) {
          --accent-color: var(--ddd-theme-default-nittanyNavy, #001e44);
        }
        .contentSection {
          width: 100%;
          margin: 0;
          padding: 0;
          box-sizing: border-box;
        }

        /* section layout (HAX UI): every area shares one 24px left edge,
           a 22px section heading over a 1px rule, then its cards */
        .quick-create {
          padding: var(--ddd-spacing-5, 20px) var(--ddd-spacing-6, 24px)
            var(--ddd-spacing-5, 20px);
          background-color: var(--ddd-theme-default-limestoneLight);
          color: var(--ddd-theme-default-nittanyNavy, #001e44);
        }

        :host([dark]) .quick-create,
        body.dark-mode .quick-create {
          background-color: var(--ddd-theme-default-nittanyNavy, #001e44);
          color: var(--accent-color);
        }

        .quick-create h2 {
          color: inherit;
        }

        .quick-create-grid {
          display: flex;
          justify-content: flex-start;
          gap: var(--hax-ui-gap-lg);
          overflow-x: auto;
          overflow-y: hidden;
          padding-bottom: var(--ddd-spacing-2, 8px);
          scrollbar-width: thin;
          scroll-snap-type: x mandatory;
        }

        .quick-create-grid > div {
          flex: 0 0 auto;
          scroll-snap-align: start;
        }

        .quick-create-grid app-hax-use-case {
          flex: 0 0 auto;
        }

        /* a Kit's place while the Kits load: a plain tile the size of the
           card, which is there for its size only */
        .quick-create-grid > .quick-create-pending {
          background-color: var(--hax-ui-sunken);
          border-radius: var(--hax-ui-radius-lg);
        }
        .quick-create-pending app-hax-use-case {
          visibility: hidden;
        }

        .template-group {
          width: 100%;
          box-sizing: border-box;
        }

        /* group headings inside a section: the admin rail's group title,
           small caps over a hairline that runs to the edge */
        .template-group-heading {
          display: flex;
          align-items: center;
          gap: var(--hax-ui-gap-lg);
          margin: var(--ddd-spacing-6, 24px) 0 var(--hax-ui-gap-lg);
          font-family: var(--hax-ui-admin-font-family);
          font-size: var(--hax-ui-admin-font-size-xs);
          font-weight: var(--ddd-font-weight-bold, 700);
          letter-spacing: 0.04em;
          text-transform: uppercase;
          color: var(--hax-ui-text-muted);
        }
        .template-group-heading::after {
          content: "";
          flex: 1;
          border-top: 1px solid var(--hax-ui-line);
        }

        .template-results {
          display: grid;
          grid-template-columns: repeat(
            auto-fill,
            var(--app-hax-use-case-card-width, 180px)
          );
          gap: var(--hax-ui-gap-lg);
          justify-content: flex-start;
          padding: 0;
          box-sizing: border-box;
        }

        /* From Existing Source: one card for files, one for URLs */
        .import-cards {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: var(--ddd-spacing-6, 24px);
        }
        @media (max-width: 768px) {
          .import-cards {
            grid-template-columns: minmax(0, 1fr);
          }
        }
        .import-card {
          display: flex;
          flex-direction: column;
          gap: var(--hax-ui-gap-lg);
          padding: var(--ddd-spacing-5, 20px);
          border: 1px solid var(--hax-ui-line);
          border-radius: var(--ddd-radius-md, 12px);
          background-color: var(--hax-ui-surface);
          color: var(--hax-ui-text);
          font-family: var(--hax-ui-admin-font-family);
        }
        .import-card-head {
          display: flex;
          align-items: center;
          gap: var(--hax-ui-gap-lg);
        }
        .import-card-icon {
          flex: none;
          display: grid;
          place-items: center;
          width: 44px;
          height: 44px;
          border-radius: var(--hax-ui-radius-lg);
          background-color: var(--hax-ui-accent-soft);
          color: var(--hax-ui-accent-strong);
          --simple-icon-width: 22px;
          --simple-icon-height: 22px;
        }
        .import-card h4 {
          margin: 0;
          font-size: var(--ddd-font-size-xs, 22px);
          font-weight: var(--ddd-font-weight-bold, 700);
          color: light-dark(
            var(--ddd-theme-default-nittanyNavy, #001e44),
            var(--ddd-theme-default-white, #fff)
          );
        }
        .import-card p {
          margin: 2px 0 0;
          font-size: 15px;
          color: var(--hax-ui-text-muted);
        }
        .import-kinds {
          list-style: none;
          margin: 0;
          padding: 0;
        }
        .import-kinds.two-col {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          column-gap: var(--ddd-spacing-4, 16px);
        }
        /* long type names wrap under themselves, never under the icon */
        .import-kinds li {
          font-size: 15px;
          display: flex;
          align-items: flex-start;
          gap: var(--hax-ui-gap-md);
          padding: var(--hax-ui-gap-sm, 4px) 0;
          --simple-icon-width: 20px;
          --simple-icon-height: 20px;
        }
        .import-kinds simple-icon-lite {
          flex: none;
          color: var(--hax-ui-accent-strong);
        }
        .import-kind-text {
          min-width: 0;
          overflow-wrap: anywhere;
        }
        @media (max-width: 420px) {
          .import-kinds.two-col {
            grid-template-columns: minmax(0, 1fr);
          }
        }
        .import-kind-name {
          font-weight: var(--ddd-font-weight-medium, 500);
        }
        .import-kind-ext {
          font-size: 13px;
          color: var(--hax-ui-text-muted);
        }
        .import-card-button {
          align-self: flex-start;
          height: var(--ddd-control-height-sm, 40px);
          padding: 0 var(--hax-ui-gap-lg);
          border: 1px solid var(--hax-ui-primary);
          border-radius: var(--hax-ui-radius);
          background-color: var(--hax-ui-primary);
          color: var(--hax-ui-on-primary);
          font-family: var(--hax-ui-admin-font-family);
          font-size: var(--hax-ui-admin-font-size);
          font-weight: var(--ddd-font-weight-bold, 700);
          cursor: pointer;
        }
        .import-card-button:hover,
        .import-card-button:focus-visible {
          background-color: var(--hax-ui-primary-hover, var(--hax-ui-primary));
        }
        .import-card-button:focus-visible {
          outline: var(--hax-ui-focus-width, 2px) solid var(--hax-ui-focus);
          outline-offset: 2px;
        }

        #returnToSection {
          padding-left: var(--ddd-spacing-6, 24px);
          padding-right: var(--ddd-spacing-6, 24px);
        }
        #returnToSection app-hax-search-results {
          box-sizing: border-box;
        }

        #startJourneySection {
          padding-left: var(--ddd-spacing-6, 24px);
          padding-right: var(--ddd-spacing-6, 24px);
        }

        .decorative-line {
          border-bottom: 1px solid var(--hax-ui-line);
          box-sizing: border-box;
          width: 100%;
          margin: 0 0 var(--hax-ui-gap-lg) 0;
        }

        #from-template-heading {
          margin-top: var(--hax-ui-gap-lg);
        }

        :host(:not([show-filter])) app-hax-search-results {
          width: 100%;
        }

        /* section headings: the admin panel heading (22px bold) */
        h2,
        .returnTo h2,
        .startNew h2 {
          font-family: var(--hax-ui-admin-font-family);
          font-size: 22px;
          font-weight: var(--ddd-font-weight-bold, 700);
          line-height: 1.2;
          color: var(--hax-ui-text);
          margin: 0 0 var(--hax-ui-gap-lg) 0;
        }
        .quick-create h2 {
          margin-bottom: var(--hax-ui-gap-lg);
        }
        #returnToSection,
        #startJourneySection {
          padding-top: var(--ddd-spacing-6, 24px);
        }
        .startNew,
        .returnTo {
          position: relative;
          display: flex;
          flex-direction: column;
          justify-content: flex-start;
          align-items: stretch;
        }
        .upper-filter {
          position: relative;
          display: inline-block;
          flex: 1;
          min-width: 200px;
          width: 60%;
        }
        /* search and sort: a 40px HAX UI field and a 32px icon button */
        input[type="text"] {
          width: 100%;
          height: var(--hax-ui-field-height);
          padding: 0 calc(var(--hax-ui-icon) + 24px) 0 var(--hax-ui-gap-lg);
          font-size: var(--hax-ui-admin-font-size);
          font-family: var(--hax-ui-admin-font-family);
          border-radius: var(--hax-ui-radius);
          border: 1px solid var(--hax-ui-line-strong);
          background: var(--hax-ui-surface);
          color: var(--hax-ui-text);
          transition: border-color var(--hax-ui-duration) var(--hax-ui-easing);
          box-sizing: border-box;
          margin: 0;
        }
        input[type="text"]::placeholder {
          color: var(--hax-ui-text-muted);
        }
        input[type="text"]:hover {
          border-color: var(--hax-ui-text-muted);
        }
        input[type="text"]:focus {
          border-color: var(--hax-ui-accent-strong);
          outline: var(--hax-ui-focus-width) solid var(--hax-ui-focus);
          outline-offset: 1px;
        }
        .search-icon {
          position: absolute;
          right: var(--hax-ui-gap-lg);
          top: 50%;
          transform: translateY(-50%);
          color: var(--hax-ui-text-muted);
          pointer-events: none;
          z-index: 1;
          --simple-icon-width: var(--hax-ui-icon);
          --simple-icon-height: var(--hax-ui-icon);
        }
        .filter {
          margin: var(--ddd-spacing-4, 16px) auto;
          width: 100%;
          max-width: 700px;
          box-sizing: border-box;
          font-family: var(--ddd-font-primary, sans-serif);
          transition: box-shadow var(--ddd-duration-normal, 0.3s) ease-in-out;
          padding-left: var(--ddd-spacing-5, 20px);
          padding-right: var(--ddd-spacing-5, 20px);
          display: flex;
          flex-wrap: wrap;
          gap: var(--ddd-spacing-3, 12px);
          align-items: center;
        }

        .contentSection > div:has(.filter) {
          display: flex;
          justify-content: center;
        }

        input[type="checkbox"] {
          display: none;
        }
        .sort-control {
          display: flex;
          align-items: center;
          gap: var(--hax-ui-gap);
          position: relative;
        }
        .sort-button {
          color: var(--hax-ui-text);
          background: var(--hax-ui-surface);
          border: 1px solid var(--hax-ui-line-strong);
          border-radius: var(--hax-ui-radius);
          padding: 0;
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          transition:
            background-color var(--hax-ui-duration) var(--hax-ui-easing),
            border-color var(--hax-ui-duration) var(--hax-ui-easing);
          width: var(--hax-ui-row-height);
          height: var(--hax-ui-row-height);
          --simple-icon-width: var(--hax-ui-icon);
          --simple-icon-height: var(--hax-ui-icon);
        }
        .sort-button:hover,
        .sort-button[aria-expanded="true"] {
          background: var(--hax-ui-hover);
          border-color: var(--hax-ui-accent-strong);
        }
        .sort-button:focus-visible {
          outline: var(--hax-ui-focus-width) solid var(--hax-ui-focus);
          outline-offset: 2px;
        }
        .sort-menu {
          position: absolute;
          top: 100%;
          right: 0;
          margin-top: var(--hax-ui-gap);
          padding: var(--hax-ui-gap);
          background: var(--hax-ui-surface);
          border: 1px solid var(--hax-ui-line-strong);
          border-radius: var(--hax-ui-radius-lg);
          box-shadow: var(--hax-ui-shadow-popover);
          min-width: 200px;
          z-index: var(--ddd-z-dropdown, 100);
        }
        .sort-menu-item {
          display: flex;
          align-items: center;
          width: 100%;
          min-height: var(--hax-ui-row-height);
          padding: 0 var(--hax-ui-gap-md);
          background: none;
          border: none;
          border-radius: var(--hax-ui-radius);
          text-align: left;
          cursor: pointer;
          font-family: var(--hax-ui-admin-font-family);
          font-size: var(--hax-ui-admin-font-size);
          color: var(--hax-ui-text);
          transition: background-color var(--hax-ui-duration)
            var(--hax-ui-easing);
        }
        .sort-menu-item {
          gap: var(--hax-ui-gap);
        }
        .sort-check {
          --simple-icon-width: var(--hax-ui-icon);
          --simple-icon-height: var(--hax-ui-icon);
          width: var(--hax-ui-icon);
          flex-shrink: 0;
          color: var(--hax-ui-accent-strong);
        }
        .sort-menu-item[aria-checked="true"] {
          font-weight: var(--ddd-font-weight-bold, 700);
        }
        .sort-menu-item:hover {
          background: var(--hax-ui-hover);
        }
        .sort-menu-item:focus-visible {
          outline: var(--hax-ui-focus-width) solid var(--hax-ui-focus);
          outline-offset: -2px;
        }

        /* Visually hidden content for screen readers */
        .visually-hidden {
          position: absolute !important;
          width: 1px !important;
          height: 1px !important;
          padding: 0 !important;
          margin: -1px !important;
          overflow: hidden !important;
          clip: rect(0, 0, 0, 0) !important;
          white-space: nowrap !important;
          border: 0 !important;
        }

        /* Loading and fallback messages */
        .loading-message,
        .no-results-wrap {
          grid-column: 1 / -1;
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: var(--ddd-spacing-3, 12px);
          padding-bottom: var(--ddd-spacing-6, 24px);
        }
        .no-results-wrap .no-results {
          padding-bottom: 0;
        }
        .no-results {
          grid-column: 1 / -1;
          text-align: center;
          padding: var(--ddd-spacing-8, 32px);
          font-size: var(--ddd-font-size-s, 16px);
          color: var(--ddd-theme-default-slateGray, #666);
          font-family: var(--ddd-font-primary, sans-serif);
        }
        :host([dark]) .loading-message,
        :host([dark]) .no-results,
        body.dark-mode .loading-message,
        body.dark-mode .no-results {
          color: var(--ddd-theme-default-limestoneGray, #ccc);
        }
        .fallback-message {
          grid-column: 1 / -1;
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: var(--ddd-spacing-4, 16px);
        }
        .fallback-message .no-results {
          padding: var(--ddd-spacing-4, 16px) 0;
        }
        .fallback-message app-hax-use-case {
          max-width: 300px;
        }

        @media (max-width: 780px) {
          .contentSection {
            display: block;
          }
          :host([show-filter]) .filter {
            display: flex;
            width: 250px;
            max-width: 20vw;
          }
          h4,
          .returnTo h4,
          .startNew h4 {
            font-size: var(--ddd-font-size-m, 20px);
          }
        }

        @media (max-width: 600px) {
          .contentSection {
            display: block;
          }
          h4,
          .returnTo h4,
          .startNew h4 {
            font-size: var(--ddd-font-size-s, 18px);
          }

          .template-results {
            grid-template-columns: repeat(
              auto-fill,
              minmax(clamp(120px, 30vw, 144px), 1fr)
            );
            gap: var(--ddd-spacing-2, 8px);
          }

          /* phones: wrap every create option into the results grid so
             none sit off-screen in a sideways scroller */
          .quick-create {
            padding-left: var(--ddd-spacing-4, 16px);
            padding-right: var(--ddd-spacing-4, 16px);
          }
          .quick-create-grid {
            display: grid;
            grid-template-columns: repeat(
              auto-fill,
              minmax(clamp(120px, 30vw, 144px), 1fr)
            );
            gap: var(--ddd-spacing-2, 8px);
            overflow: visible;
            scroll-snap-type: none;
            padding-bottom: 0;
          }
          .quick-create-grid > div,
          .quick-create-grid app-hax-use-case {
            min-width: 0;
            --app-hax-use-case-card-width: 100%;
          }
        }

        @media (max-width: 480px) {
          h4,
          .returnTo h4,
          .startNew h4 {
            font-size: var(--ddd-font-size-s, 16px);
            margin: 0 0 var(--ddd-spacing-3, 12px) 0;
          }
          .template-results,
          .quick-create-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
          #returnToSection app-hax-search-results {
            min-width: 100%;
          }
        }
        .no-results {
          font-size: var(--ddd-font-size-s, 16px);
          color: light-dark(
            var(--ddd-theme-default-coalyGray, #222),
            var(--ddd-theme-default-white, white)
          );
        }

        /* nothing moves with prefers-reduced-motion */
        @media (prefers-reduced-motion: reduce) {
          :host,
          *,
          *::before,
          *::after {
            animation-duration: 0.01ms !important;
            animation-iteration-count: 1 !important;
            transition-duration: 0.01ms !important;
            transition-delay: 0ms !important;
          }
        }
      `,
    ];
  }

  _getUseCaseParamFromUrl() {
    try {
      const url = new URL(globalThis.location.href);
      const useCase = url.searchParams.get("use-case");
      if (useCase) {
        return useCase;
      }
      const useCaseAlt = url.searchParams.get("use_case");
      if (useCaseAlt) {
        return useCaseAlt;
      }
      const useCaseAlt2 = url.searchParams.get("useCase");
      if (useCaseAlt2) {
        return useCaseAlt2;
      }
    } catch {
      // do nothing
    }
    return "";
  }

  _getBrowseParamFromUrl() {
    try {
      const value = new URL(globalThis.location.href).searchParams.get(
        BROWSE_PARAM,
      );
      return value === "themes" || value === "templates" ? value : "";
    } catch {
      return "";
    }
  }

  _updateUrlQueryParam(param, value) {
    if (!param || typeof param !== "string") {
      return;
    }
    try {
      const url = new URL(globalThis.location.href);
      if (value === null || typeof value === "undefined" || value === "") {
        url.searchParams.delete(param);
      } else {
        url.searchParams.set(param, value);
      }
      globalThis.history.replaceState(
        globalThis.history.state,
        "",
        `${url.pathname}${url.search}${url.hash}`,
      );
    } catch {
      // do nothing
    }
  }

  _getUseCaseMachineNameForTemplate(template) {
    if (!template) {
      return "";
    }
    const candidates = this._getTemplateMachineNameCandidates(template);
    if (candidates && candidates.length > 0) {
      return candidates[0];
    }
    return "";
  }

  _normalizeUseCaseMachineName(raw) {
    if (!raw || typeof raw !== "string") {
      return "";
    }
    let name = raw.trim().toLowerCase();
    // If it's a path/URL-ish string, take the last segment
    if (name.indexOf("/") !== -1) {
      name = name.split("/").pop();
    }
    // Strip query/hash if present
    if (name.indexOf("?") !== -1) {
      name = name.split("?").shift();
    }
    if (name.indexOf("#") !== -1) {
      name = name.split("#").shift();
    }
    // Remove file extension (e.g. .json)
    name = name.replace(/\.[^/.]+$/, "");
    // Normalize separators + strip non-url-safe chars
    name = name.replace(/[\s_]+/g, "-");
    name = name.replace(/[^a-z0-9-]/g, "-");
    name = name.replace(/-+/g, "-");
    name = trimChars(name, "-");
    return name;
  }

  _looseNormalizeUseCaseMachineName(raw) {
    let name = this._normalizeUseCaseMachineName(raw);
    if (!name) {
      return "";
    }
    // Many templates wind up with an extra "-site-" segment in their machine names.
    // Strip that segment so that (course-template) can match (course-site-template).
    name = name.replace(/-site-/g, "-");
    if (name.endsWith("-site")) {
      name = name.replace(/-site$/, "");
    }
    name = name.replace(/-+/g, "-");
    name = trimChars(name, "-");
    return name;
  }

  _deriveTemplateMachineName(primary, fallbackTitle = "") {
    const derived = this._normalizeUseCaseMachineName(primary);
    if (derived) {
      return derived;
    }
    return this._normalizeUseCaseMachineName(fallbackTitle);
  }

  _getTemplateMachineNameCandidates(template) {
    const candidates = [];
    if (!template) {
      return candidates;
    }
    if (template.machineName) {
      candidates.push(template.machineName);
    }
    if (template.skeletonUrl) {
      candidates.push(template.skeletonUrl);
    }
    if (template.importType) {
      candidates.push("import-" + template.importType);
      candidates.push(template.importType);
    }
    if (template.themeElement) {
      candidates.push(template.themeElement);
    }
    if (template.originalData && template.originalData.element) {
      candidates.push(template.originalData.element);
    }
    if (template.useCaseTitle) {
      candidates.push(template.useCaseTitle);
    }

    const normalized = candidates
      .map((c) => this._normalizeUseCaseMachineName(c))
      .filter((c) => c);
    return [...new Set(normalized)];
  }

  _matchesUseCaseParam(template, rawParam) {
    const target = this._normalizeUseCaseMachineName(rawParam);
    const targetLoose = this._looseNormalizeUseCaseMachineName(rawParam);
    if (!target) {
      return false;
    }

    const candidates = this._getTemplateMachineNameCandidates(template);
    for (let i = 0; i < candidates.length; i++) {
      const cand = candidates[i];
      if (cand === target) {
        return true;
      }
      const candLoose = this._looseNormalizeUseCaseMachineName(cand);
      if (candLoose && candLoose === targetLoose) {
        return true;
      }
    }
    return false;
  }

  _scrollUseCaseIndexIntoView(index) {
    if (typeof index !== "number" || index < 0) {
      return;
    }
    const el =
      this.shadowRoot &&
      this.shadowRoot.querySelector(
        `app-hax-use-case[data-item-index="${index}"]`,
      );
    if (el && typeof el.scrollIntoView === "function") {
      try {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
      } catch {
        el.scrollIntoView();
      }
    }
  }

  _findTemplateByUseCaseParam(rawParam) {
    const list =
      Array.isArray(this.__allItems) && this.__allItems.length > 0
        ? this.__allItems
        : this.items;

    if (!rawParam || !Array.isArray(list) || list.length === 0) {
      return null;
    }

    const target = this._normalizeUseCaseMachineName(rawParam);
    const targetLoose = this._looseNormalizeUseCaseMachineName(rawParam);

    // Pass 1: exact match
    for (let i = 0; i < list.length; i++) {
      const item = list[i];
      const candidates = this._getTemplateMachineNameCandidates(item);
      if (candidates.indexOf(target) !== -1) {
        return item;
      }
    }

    // Pass 2: loose match
    for (let i = 0; i < list.length; i++) {
      const item = list[i];
      const candidates = this._getTemplateMachineNameCandidates(item);
      for (let j = 0; j < candidates.length; j++) {
        const candLoose = this._looseNormalizeUseCaseMachineName(candidates[j]);
        if (candLoose && candLoose === targetLoose) {
          return item;
        }
      }
    }

    return null;
  }

  /**
   * ?import-url=<address>&import-type=<kind> (haxcms-browser's ?remix= link
   * hands people this): read once and taken out of the address, so a reload
   * does not ask again. Only an http(s) address and a kind the From a URL
   * dialog offers are kept; anything else is dropped.
   * @returns {{url: string, importType: string}|null}
   */
  _takeImportLinkFromUrl() {
    let url;
    try {
      url = new URL(globalThis.location.href);
    } catch {
      return null;
    }
    const address = url.searchParams.get("import-url");
    const kind = url.searchParams.get("import-type");
    if (address === null && kind === null) {
      return null;
    }
    url.searchParams.delete("import-url");
    url.searchParams.delete("import-type");
    globalThis.history.replaceState(
      globalThis.history.state,
      "",
      `${url.pathname}${url.search}${url.hash}`,
    );
    if (!isImportUrl(address || "") || String(address).length > 2048) {
      return null;
    }
    return {
      url: String(address).trim(),
      importType: this.importItemFor("url", kind) ? kind : "",
    };
  }

  async _maybeAutoOpenUseCaseFromUrl() {
    // an import link opens the From a URL dialog filled in; nothing is
    // imported until the person continues
    if (!this.__importLinkHandled && this.shadowRoot) {
      this.__importLinkHandled = true;
      const link = this._takeImportLinkFromUrl();
      if (link) {
        this.__useCaseParamHandled = true;
        await this.updateComplete;
        await this.importFromUrl(link.url, link.importType);
        return;
      }
    }
    if (this.__useCaseParamHandled || this.__useCaseParamHandling) {
      return;
    }

    const useCaseParam = this._getUseCaseParamFromUrl();
    if (!useCaseParam) {
      // ?browse=templates|themes: the design browser was open
      const browse = this._getBrowseParamFromUrl();
      if (browse && Array.isArray(this.items) && this.items.length > 0) {
        this.__useCaseParamHandled = true;
        await this.updateComplete;
        this.openDesignBrowser(browse === "themes" ? "blank" : "skeleton");
        return;
      }
      if (!browse) {
        this.__useCaseParamHandled = true;
      }
      return;
    }

    // The blank Kit is not in the Kit list: continueAction(-1) writes
    // use-case=blank-site while its dialog is open, so a reload or a shared
    // link reopens that same dialog instead of reporting an unknown Kit.
    if (this._normalizeUseCaseMachineName(useCaseParam) === "blank-site") {
      this.__useCaseParamHandled = true;
      await this.updateComplete;
      await this.continueAction(-1);
      return;
    }

    if (
      (!Array.isArray(this.items) || this.items.length === 0) &&
      (!Array.isArray(this.__allItems) || this.__allItems.length === 0)
    ) {
      return;
    }

    this.__useCaseParamHandling = true;

    try {
      await this.updateComplete;

      const template = this._findTemplateByUseCaseParam(useCaseParam);
      if (template) {
        // Update selection state so the UI reflects what was deep-linked.
        if (
          Array.isArray(this.filteredItems) &&
          this.filteredItems.length > 0
        ) {
          const idx = this.filteredItems.findIndex((i) =>
            this._matchesUseCaseParam(i, useCaseParam),
          );
          if (idx !== -1) {
            this.selectedCardIndex = idx;
            if (this.filteredItems[idx]) {
              this.filteredItems[idx].isSelected = true;
              this.filteredItems[idx].showContinue = true;
            }
            // Ensure the selected card is visible in the viewport.
            this._scrollUseCaseIndexIntoView(idx);
          } else if (template && template.dataType) {
            // Fallback: scroll to the relevant group heading.
            if (template.dataType === "skeleton") {
              this.scrollToGroup("from-template-heading", "skeleton");
            }
            if (template.dataType === "import") {
              this.scrollToGroup("from-existing-heading", "import");
            }
          }
        }

        await this.openTemplateModal(template);
      } else if (store && store.toast) {
        store.toast(
          this.t.couldNotFindUseCase.replace("{useCase}", () => useCaseParam),
          4000,
        );
      }

      this.__useCaseParamHandled = true;
    } catch {
      this.__useCaseParamHandled = true;
    }

    this.__useCaseParamHandling = false;
  }

  testKeydown(e) {
    if (e.key === "Escape" || e.key === "Enter") {
      this.toggleSearch();
    }
  }

  toggleFilterVisibility() {
    this.showFilter = !this.showFilter;
  }

  handleFilterKeydown(e, filter) {
    // Handle keyboard interaction for filter labels (Space and Enter)
    if (e.key === " " || e.key === "Enter") {
      e.preventDefault();
      this.toggleFilterByButton(filter);
    }
  }

  scrollToGroup(headingId, dataTypeToFocus) {
    const heading =
      this.shadowRoot && headingId
        ? this.shadowRoot.querySelector("#" + headingId)
        : null;
    if (heading) {
      heading.scrollIntoView({ behavior: "smooth", block: "start" });
      setTimeout(() => {
        this.focusFirstOption(dataTypeToFocus);
      }, 350);
    }
  }

  focusFirstOption(dataType) {
    if (!dataType || !Array.isArray(this.filteredItems)) {
      return;
    }
    // importers are two cards: focus the first one's button
    if (dataType === "import") {
      const button =
        this.shadowRoot &&
        this.shadowRoot.querySelector(".import-card .import-card-button");
      if (button) {
        try {
          button.focus({ preventScroll: true });
        } catch {
          button.focus();
        }
      }
      return;
    }
    const index = this.filteredItems.findIndex(
      (item) => item && item.dataType === dataType,
    );
    if (index === -1) {
      return;
    }

    const el =
      this.shadowRoot &&
      this.shadowRoot.querySelector(
        `app-hax-use-case[data-item-index="${index}"]`,
      );

    if (el && el.shadowRoot) {
      const focusTarget = el.shadowRoot.querySelector(
        'button.card, button.select, button, a[href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
      );
      if (focusTarget && typeof focusTarget.focus === "function") {
        try {
          focusTarget.focus({ preventScroll: true });
        } catch {
          focusTarget.focus();
        }
        return;
      }
    }

    // Fallback focus
    if (el && typeof el.focus === "function") {
      if (!el.hasAttribute("tabindex")) {
        el.setAttribute("tabindex", "-1");
      }
      el.focus();
    }
  }

  /**
   * The Kits on the Create New Site row: the workbench leads with Kits
   * (haxtheweb/issues#3455), these three first, then the next by priority
   * @param {Array} skeletons skeleton items, in priority order
   * @returns {Array} at most three
   */
  quickKits(skeletons) {
    const list = Array.isArray(skeletons) ? skeletons : [];
    const featured = ["club-website", "online-course", "blog"];
    return featured
      .map((name) => list.find((i) => i && i.machineName === name))
      .filter((i) => i)
      .concat(list.filter((i) => i && !featured.includes(i.machineName)))
      .slice(0, 3);
  }

  render() {
    const skeletons = Array.isArray(this.items)
      ? this.items.filter((i) => i && i.dataType === "skeleton")
      : [];
    const quickSkeletons = this.quickKits(skeletons);
    // three Kits lead the row; until they arrive their places are held, so
    // the cards after them and the sites below do not move when they do
    const kitsPending =
      quickSkeletons.length === 0 &&
      (this.loading || (!this.kitsAsked && !(this.items && this.items.length)));

    return html`
      <div class="contentSection">
        <section class="quick-create" aria-labelledby="quick-create-heading">
          <h2 id="quick-create-heading">${this.t.createNewSite}</h2>
          <div
            class="quick-create-grid"
            role="list"
            aria-label="${this.t.quickCreateOptions}"
          >
            ${
              kitsPending
                ? [0, 1, 2].map(
                    () => html`
                      <div
                        class="quick-create-pending"
                        aria-hidden="true"
                        inert
                      >
                        <app-hax-use-case
                          .source=${""}
                          .title=${""}
                          .description=${""}
                          .iconImage=${[]}
                          ?dark="${this.dark}"
                        ></app-hax-use-case>
                      </div>
                    `,
                  )
                : ""
            }
            ${quickSkeletons.map(
              (item) => html`
                <div role="listitem">
                  <app-hax-use-case
                    .source=${item.useCaseImage || ""}
                    .title=${item.useCaseTitle || ""}
                    .description=${item.useCaseDescription || ""}
                    .demoLink=${item.demoLink || ""}
                    .iconImage=${item.useCaseIcon || []}
                    ?dark="${this.dark}"
                    @click=${() => this.openTemplateModal(item)}
                  ></app-hax-use-case>
                </div>
              `,
            )}

            <div role="listitem">
              <app-hax-use-case
                .source=${""}
                .title=${this.t.moreTemplates}
                .description=${this.t.browseAllTemplateStarters}
                .iconImage=${[
                  { icon: "icons:add", tooltip: this.t.moreTemplatesTooltip },
                ]}
                ?dark="${this.dark}"
                @click=${() => this.openDesignBrowser("skeleton")}
              ></app-hax-use-case>
            </div>

            <div role="listitem">
              <app-hax-use-case
                .source=${""}
                .title=${this.t.import}
                .description=${this.t.importContentFromExistingSource}
                .iconImage=${[
                  {
                    icon: "icons:cloud-download",
                    tooltip: this.t.importContent,
                  },
                ]}
                ?dark="${this.dark}"
                @click=${() =>
                  this.scrollToGroup("from-existing-heading", "import")}
              ></app-hax-use-case>
            </div>
          </div>
        </section>

        <div>
          <div
            class="filter"
            role="search"
            aria-label="${this.t.filterAndSearchSiteTemplates}"
          >
            <!-- Search bar -->
            <div class="upper-filter">
              <label for="searchField" class="visually-hidden"
                >${this.t.search}</label
              >
              <slot>
                <simple-icon-lite
                  class="search-icon"
                  icon="icons:search"
                  aria-hidden="true"
                ></simple-icon-lite>
              </slot>
              <input
                id="searchField"
                @input="${this.handleSearch}"
                @keydown="${this.testKeydown}"
                type="text"
                placeholder="${this.t.search}"
                aria-label="${this.t.search}"
                aria-describedby="search-help"
              />
              <div id="search-help" class="visually-hidden">
                ${this.t.searchHelp}
              </div>
            </div>
            <!-- Sort options for returning sites -->
            <div class="sort-control">
              <button
                class="sort-button"
                @click=${(e) => {
                  e.stopPropagation();
                  this._toggleSortMenu(!this.sortMenuOpen);
                }}
                @keydown=${(e) => {
                  if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                    e.preventDefault();
                    this._toggleSortMenu(true);
                  }
                }}
                aria-label="${this.t.sortOptions}"
                aria-expanded=${this.sortMenuOpen}
                aria-haspopup="menu"
                aria-controls="sort-menu"
              >
                <simple-icon-lite
                  icon="av:sort-by-alpha"
                  aria-hidden="true"
                ></simple-icon-lite>
              </button>
              ${
                this.sortMenuOpen
                  ? html`
                      <div
                        id="sort-menu"
                        class="sort-menu"
                        role="menu"
                        aria-label="${this.t.sortOptions}"
                        @keydown=${this._sortMenuKeydown}
                      >
                        ${this._sortChoices().map(
                          (choice) => html`
                            <button
                              role="menuitemradio"
                              class="sort-menu-item"
                              data-sort="${choice.value}"
                              aria-checked="${
                                this.sortOption === choice.value
                                  ? "true"
                                  : "false"
                              }"
                              tabindex="${
                                this.sortOption === choice.value ? "0" : "-1"
                              }"
                              @click=${() => this.handleSortChange(choice.value)}
                            >
                              <simple-icon-lite
                                class="sort-check"
                                icon="${
                                  this.sortOption === choice.value
                                    ? "icons:check"
                                    : ""
                                }"
                                aria-hidden="true"
                              ></simple-icon-lite>
                              ${choice.label}
                            </button>
                          `,
                        )}
                      </div>
                    `
                  : ""
              }
            </div>

            <div id="reset-help" class="visually-hidden">
              ${this.t.clearFiltersHelp}
            </div>
          </div>
        </div>
        <!-- Content Section -->
        <div>
          <!-- Returning Sites -->
          <section
            id="returnToSection"
            class="returnTo"
            aria-labelledby="return-to-heading"
          >
            <div class="returnTo-head">
              <h2 id="return-to-heading">
                ${
                  this.siteView === "archived"
                    ? this.t.archivedSitesHeading
                    : this.t.returnTo
                }
              </h2>
              <div
                class="hax-ui-seg"
                role="group"
                aria-label="${this.t.siteView}"
              >
                <button
                  type="button"
                  aria-pressed="${this.siteView !== "archived" ? "true" : "false"}"
                  @click=${() => this.setSiteView("active")}
                >
                  <simple-icon-lite
                    icon="icons:dashboard"
                    aria-hidden="true"
                  ></simple-icon-lite
                  >${this.t.activeSites}
                </button>
                <button
                  type="button"
                  aria-pressed="${this.siteView === "archived" ? "true" : "false"}"
                  @click=${() => this.setSiteView("archived")}
                >
                  <simple-icon-lite
                    icon="icons:archive"
                    aria-hidden="true"
                  ></simple-icon-lite
                  >${this.t.archivedSites}
                </button>
              </div>
            </div>
            <div class="decorative-line"></div>
            <div role="region" aria-label="${this.t.previouslyCreatedSites}">
              <app-hax-search-results
                .displayItems=${
                  this.siteView === "archived"
                    ? this._archivedForDisplay()
                    : this.filteredSites
                }
                ?archived="${this.siteView === "archived"}"
                ?waiting="${!this.sitesAnswered}"
                .searchTerm=${this.searchTerm}
                .displayTerm=${this.searchTermDisplay || ""}
                .sortOption=${this.sortOption}
                ?dark="${this.dark}"
              >
              </app-hax-search-results>
            </div>
          </section>

          <!-- Templates -->
          <section
            id="startJourneySection"
            class="startNew"
            aria-labelledby="create-site-heading"
          >
            <!-- one "Create New Site" on the dashboard (haxtheweb/issues#3438):
              the quick cards above carry it, this section lists the rest -->
            <h2 id="create-site-heading">${this.t.browseAllStartingPoints}</h2>
            <div class="decorative-line"></div>
            <div id="template-count" class="visually-hidden" role="status">
              ${
                // with none, the message below says so
                this.filteredItems.length > 0
                  ? this.t.optionsAvailable.replace(
                      "{count}",
                      () => this.filteredItems.length,
                    )
                  : ""
              }
            </div>

            ${
              this.filteredItems.length > 0
                ? (() => {
                    const skeletonEntries = [];
                    const importEntries = [];
                    this.filteredItems.forEach((item, index) => {
                      if (item && item.dataType === "skeleton") {
                        skeletonEntries.push({ item, index });
                      }
                      if (item && item.dataType === "import") {
                        importEntries.push({ item, index });
                      }
                    });

                    const browsing =
                      (this.searchTerm || "") === "" &&
                      this.activeFilters.length === 0;
                    const shelf = (entries, kind) => {
                      if (!browsing || entries.length <= this.shelfSize) {
                        return renderEntries(entries);
                      }
                      return html`${renderEntries(
                          this._shelfOrder(entries).slice(0, this.shelfSize),
                        )}
                        <div role="listitem">
                          <app-hax-use-case
                            class="browse-all"
                            .source=${""}
                            .title=${(kind === "skeleton"
                              ? this.t.browseAllTemplates
                              : this.t.browseAllThemes
                            ).replace("{count}", () => entries.length)}
                            .description=${this.t.browseAllHelp}
                            .iconImage=${[
                              {
                                icon: "icons:view-module",
                                tooltip: this.t.browseAllHelp,
                              },
                            ]}
                            ?dark="${this.dark}"
                            @click=${() => this.openDesignBrowser(kind)}
                          ></app-hax-use-case>
                        </div>`;
                    };
                    const renderEntries = (entries) => {
                      return entries.map(
                        (entry) => html`
                          <div role="listitem">
                            <app-hax-use-case
                              data-item-index="${entry.index}"
                              data-data-type="${entry.item.dataType}"
                              .source=${entry.item.useCaseImage || ""}
                              .title=${entry.item.useCaseTitle || ""}
                              .description=${entry.item.useCaseDescription || ""}
                              .demoLink=${entry.item.demoLink || ""}
                              .iconImage=${
                                this._usedThemes().has(
                                  entry.item.dataType === "blank"
                                    ? entry.item.machineName
                                    : (entry.item.originalData || {}).theme,
                                )
                                  ? [
                                      ...(entry.item.useCaseIcon || []),
                                      {
                                        icon: "icons:history",
                                        tooltip: this.t.usedOnYourSites,
                                      },
                                    ]
                                  : entry.item.useCaseIcon || []
                              }
                              .isSelected=${entry.item.isSelected || false}
                              .showContinue=${entry.item.showContinue || false}
                              ?dark="${this.dark}"
                              @toggle-display=${(e) =>
                                this.toggleDisplay(entry.index, e)}
                              @continue-action=${() =>
                                this.continueAction(entry.index)}
                            ></app-hax-use-case>
                          </div>
                        `,
                      );
                    };

                    return html`
                      <div
                        class="template-group"
                        role="region"
                        aria-labelledby="from-template-heading"
                      >
                        <h3
                          id="from-template-heading"
                          class="template-group-heading"
                        >
                          ${this.t.fromTemplate}
                        </h3>
                        ${
                          skeletonEntries.length > 0
                            ? html`<div
                                class="template-results"
                                role="list"
                                aria-label="${this.t.templateBasedStarters}"
                                aria-describedby="template-count"
                              >
                                ${shelf(skeletonEntries, "skeleton")}
                              </div>`
                            : html`<p
                                role="status"
                                class="no-results"
                                aria-live="polite"
                              >
                                ${this.t.noTemplatesMatchFilters}
                              </p>`
                        }
                      </div>

                      <div
                        class="template-group"
                        role="region"
                        aria-labelledby="from-existing-heading"
                      >
                        <h3
                          id="from-existing-heading"
                          class="template-group-heading"
                        >
                          ${this.t.fromExistingSource}
                        </h3>
                        ${
                          importEntries.length > 0
                            ? this._renderImportCards(importEntries)
                            : html`<p
                                role="status"
                                class="no-results"
                                aria-live="polite"
                              >
                                ${this.t.noImportOptionsMatchFilters}
                              </p>`
                        }
                      </div>
                    `;
                  })()
                : this.loading || (!this.kitsAsked && !this.items.length)
                  ? html`<p
                      role="status"
                      class="loading-message"
                      aria-live="polite"
                    >
                      ${this.t.loadingTemplates}
                    </p>`
                  : this.items && this.items.length > 0
                    ? html`<div class="no-results-wrap">
                        <p role="status" class="no-results" aria-live="polite">
                          ${
                            this.searchTerm
                              ? this.t.noKitsMatchSearch.replace(
                                  "{term}",
                                  () =>
                                    this.searchTermDisplay || this.searchTerm,
                                )
                              : this.t.noTemplatesMatchFilters
                          }
                        </p>
                        <button
                          type="button"
                          class="hax-ui-btn"
                          @click="${() => {
                            this.resetFilters();
                            // the button goes away with the message: put
                            // focus back in the search box (#3542 C4)
                            const field =
                              this.shadowRoot.querySelector("#searchField");
                            if (field) field.focus();
                          }}"
                        >
                          ${
                            this.searchTerm
                              ? this.t.clearSearch
                              : this.t.showAllKits
                          }
                        </button>
                      </div>`
                    : html`
                        <div class="fallback-message">
                          <p
                            role="status"
                            class="no-results"
                            aria-live="polite"
                          >
                            ${this.errorMessage || this.t.noTemplatesAvailable}
                          </p>
                          <app-hax-use-case
                            .source=""
                            .title="${this.t.blankSite}"
                            .description="${this.t.blankSiteDescriptionTheme}"
                            .iconImage=${[]}
                            .isSelected=${this.selectedCardIndex === -1}
                            .showContinue=${this.selectedCardIndex === -1}
                            ?dark="${this.dark}"
                            @toggle-display=${(e) => this.toggleDisplay(-1, e)}
                            @continue-action=${() => this.continueAction(-1)}
                          ></app-hax-use-case>
                        </div>
                      `
            }
          </section>
        </div>
      </div>

      <app-hax-design-browser
        id="designBrowser"
        .items=${(this.items || []).filter(
          (i) => i && (i.dataType === "skeleton" || i.dataType === "blank"),
        )}
        @design-chosen=${(e) => this.openTemplateModal(e.detail)}
      ></app-hax-design-browser>

      <!-- Site Creation Modal -->
      <app-hax-site-creation-modal
        id="siteCreationModal"
        @modal-closed=${this.handleModalClosed}
      ></app-hax-site-creation-modal>
    `;
  }

  openDesignBrowser(kind) {
    const browser = this.shadowRoot.querySelector("#designBrowser");
    if (browser) browser.show(kind);
  }

  // themes already used on this person's sites, from the sites the dashboard loaded
  _usedThemes() {
    const used = new Set();
    (this.returningSites || []).forEach((site) => {
      const od = site.originalData || {};
      const meta = od.metadata || {};
      if (meta.theme && meta.theme.element) used.add(meta.theme.element);
    });
    return used;
  }

  // shelf order: what you already use first, then the dashboard's priority order
  _shelfOrder(entries) {
    const used = this._usedThemes();
    const themeOf = (item) =>
      item.dataType === "blank"
        ? item.machineName
        : (item.originalData || {}).theme;
    return [...entries].sort((a, b) => {
      const ua = used.has(themeOf(a.item)) ? 0 : 1;
      const ub = used.has(themeOf(b.item)) ? 0 : 1;
      return ua - ub || a.index - b.index;
    });
  }

  getImportItems() {
    // These are local-only actions (no fetch) that kick off import/migration flows.
    // They are added into the same `items` array so search + filtering still works.
    return [
      {
        dataType: "import",
        importKind: "file",
        importType: "docx",
        callback: "@system/importDocx",
        fileType: "docx",
        useCaseTitle: this.t.wordDocImportTitle,
        useCaseImage: "",
        useCaseDescription: this.t.wordDocImportDescription,
        useCaseIcon: [
          { icon: "hax:file-docx", tooltip: this.t.wordDocImportTooltip },
        ],
        useCaseTag: ["Import", "Docx"],
        demoLink: "#",
      },
      {
        dataType: "import",
        importKind: "file",
        importType: "odt",
        callback: "@system/importOdt",
        fileType: "odt",
        useCaseTitle: this.t.odtImportTitle,
        useCaseImage: "",
        useCaseDescription: this.t.odtImportDescription,
        useCaseIcon: [
          { icon: "hax:file-doc", tooltip: this.t.odtImportTooltip },
        ],
        useCaseTag: ["Import", "ODT"],
        demoLink: "#",
      },
      {
        dataType: "import",
        importKind: "file",
        importType: "pdf",
        callback: "@system/importPdf",
        fileType: "pdf",
        useCaseTitle: "PDF",
        useCaseImage: "",
        useCaseDescription: this.t.pdfImportDescription,
        useCaseIcon: [
          { icon: "hax:file-pdf", tooltip: this.t.pdfImportTooltip },
        ],
        useCaseTag: ["Import", "PDF"],
        demoLink: "#",
      },
      {
        dataType: "import",
        importKind: "file",
        importType: "pptx",
        callback: "@system/importPptx",
        fileType: "pptx",
        useCaseTitle: "PowerPoint",
        useCaseImage: "",
        useCaseDescription: this.t.powerpointImportDescription,
        useCaseIcon: [
          { icon: "hax:file-ppt", tooltip: this.t.powerpointImportTooltip },
        ],
        useCaseTag: ["Import", "PPTX"],
        demoLink: "#",
      },
      {
        dataType: "import",
        importKind: "file",
        importType: "odp",
        callback: "@system/importOdp",
        fileType: "odp",
        useCaseTitle: this.t.odpImportTitle,
        useCaseImage: "",
        useCaseDescription: this.t.odpImportDescription,
        useCaseIcon: [
          { icon: "hax:file-ppt", tooltip: this.t.odpImportTooltip },
        ],
        useCaseTag: ["Import", "ODP"],
        demoLink: "#",
      },
      {
        dataType: "import",
        importKind: "file",
        importType: "xlsx",
        callback: "@system/importXlsx",
        fileType: "xlsx",
        useCaseTitle: "Excel",
        useCaseImage: "",
        useCaseDescription: this.t.excelImportDescription,
        useCaseIcon: [
          { icon: "hax:file-xls", tooltip: this.t.excelImportTooltip },
        ],
        useCaseTag: ["Import", "XLSX"],
        demoLink: "#",
      },
      {
        dataType: "import",
        importKind: "file",
        importType: "ods",
        // the spreadsheet importer reads .ods with the same columns
        callback: "@system/importXlsx",
        fileType: "ods",
        useCaseTitle: this.t.odsImportTitle,
        useCaseImage: "",
        useCaseDescription: this.t.odsImportDescription,
        useCaseIcon: [
          { icon: "hax:file-xls", tooltip: this.t.odsImportTooltip },
        ],
        useCaseTag: ["Import", "ODS"],
        demoLink: "#",
      },
      {
        dataType: "import",
        importKind: "file",
        importType: "md",
        callback: "@system/importMd",
        fileType: "md",
        useCaseTitle: this.t.markdownImportTitle,
        useCaseImage: "",
        useCaseDescription: this.t.markdownImportDescription,
        useCaseIcon: [
          { icon: "hax:markdown", tooltip: this.t.markdownImportTooltip },
        ],
        useCaseTag: ["Import", "Markdown"],
        demoLink: "#",
      },
      {
        dataType: "import",
        importKind: "file",
        importType: "txt",
        callback: "@system/importMd",
        fileType: "txt",
        useCaseTitle: this.t.textFileImportTitle,
        useCaseImage: "",
        useCaseDescription: this.t.textFileImportDescription,
        useCaseIcon: [
          { icon: "hax:file-blank", tooltip: this.t.textFileImportTooltip },
        ],
        useCaseTag: ["Import", "TXT"],
        demoLink: "#",
      },
      {
        dataType: "import",
        importKind: "file",
        importType: "html",
        callback: "@system/htmlToSite",
        fileType: "html",
        useCaseTitle: this.t.htmlFileImportTitle,
        useCaseImage: "",
        useCaseDescription: this.t.htmlFileImportDescription,
        useCaseIcon: [
          { icon: "icons:code", tooltip: this.t.htmlFileImportTooltip },
        ],
        useCaseTag: ["Import", "HTML"],
        demoLink: "#",
      },
      {
        // a site zip (what Download site gives): the same import as a
        // HAXcms site's address, with its own theme, files and site config
        dataType: "import",
        importKind: "file",
        importType: "haxcms",
        callback: "@system/haxcmsToSite",
        fileType: "zip",
        useCaseTitle: this.t.haxcmsZipImportTitle,
        useCaseImage: "",
        useCaseDescription: this.t.haxcmsZipImportDescription,
        useCaseIcon: [
          { icon: "hax:hax2022", tooltip: this.t.haxcmsZipImportTooltip },
        ],
        useCaseTag: ["Import", "HAXcms"],
        demoLink: "#",
      },
      {
        dataType: "import",
        importKind: "url",
        importType: "gitbook",
        callback: "@system/gitbookToSite",
        prompt: this.t.gitbookImportPrompt,
        param: "repoUrl",
        useCaseTitle: "GitBook",
        useCaseImage: "",
        useCaseDescription: this.t.gitbookImportDescription,
        useCaseIcon: [
          { icon: "mdi-social:github-circle", tooltip: this.t.gitBasedImport },
        ],
        useCaseTag: ["Import", "Git"],
        demoLink: "#",
      },
      {
        dataType: "import",
        importKind: "url",
        importType: "haxcms",
        callback: "@system/haxcmsToSite",
        prompt: this.t.haxcmsImportPrompt,
        param: "repoUrl",
        useCaseTitle: "HAXcms",
        useCaseImage: "",
        useCaseDescription: this.t.haxcmsImportDescription,
        useCaseIcon: [
          { icon: "hax:hax2022", tooltip: this.t.haxcmsImportTooltip },
        ],
        useCaseTag: ["Import", "HAXcms"],
        demoLink: "#",
      },
      {
        dataType: "import",
        importKind: "url",
        importType: "notion",
        callback: "@system/notionToSite",
        prompt: this.t.notionImportPrompt,
        param: "repoUrl",
        useCaseTitle: "Notion",
        useCaseImage: "",
        useCaseDescription: this.t.notionImportDescription,
        useCaseIcon: [{ icon: "book", tooltip: this.t.notionImportTooltip }],
        useCaseTag: ["Import", "Notion"],
        demoLink: "#",
      },
      {
        dataType: "import",
        importKind: "url",
        importType: "html",
        callback: "@system/htmlToSite",
        prompt: this.t.htmlUrlImportPrompt,
        param: "repoUrl",
        useCaseTitle: this.t.htmlUrlImportTitle,
        useCaseImage: "",
        useCaseDescription: this.t.htmlUrlImportDescription,
        useCaseIcon: [
          { icon: "icons:code", tooltip: this.t.htmlUrlImportTooltip },
        ],
        useCaseTag: ["Import", "HTML"],
        demoLink: "#",
      },
      {
        dataType: "import",
        importKind: "url",
        importType: "pressbooks",
        callback: "@system/pressbooksToSite",
        prompt: this.t.pressbooksImportPrompt,
        param: "repoUrl",
        useCaseTitle: "Pressbooks",
        useCaseImage: "",
        useCaseDescription: this.t.pressbooksImportDescription,
        useCaseIcon: [
          { icon: "hax:wordpress", tooltip: this.t.pressbooksImportTooltip },
        ],
        useCaseTag: ["Import", "Pressbooks"],
        demoLink: "#",
      },
      {
        dataType: "import",
        importKind: "url",
        importType: "wordpress",
        callback: "@system/wordpressToSite",
        prompt: this.t.wordpressPagesImportPrompt,
        param: "repoUrl",
        useCaseTitle: this.t.wordpressPagesImportTitle,
        useCaseImage: "",
        useCaseDescription: this.t.wordpressPagesImportDescription,
        useCaseIcon: [
          {
            icon: "hax:wordpress",
            tooltip: this.t.wordpressPagesImportTooltip,
          },
        ],
        useCaseTag: ["Import", "WordPress"],
        demoLink: "#",
      },
      {
        dataType: "import",
        importKind: "url",
        importType: "drupal",
        callback: "@system/drupalToSite",
        prompt: this.t.drupalImportPrompt,
        param: "repoUrl",
        useCaseTitle: "Drupal",
        useCaseImage: "",
        useCaseDescription: this.t.drupalImportDescription,
        useCaseIcon: [
          { icon: "hax:drupal", tooltip: this.t.drupalImportTooltip },
        ],
        useCaseTag: ["Import", "Drupal"],
        demoLink: "#",
      },
      {
        dataType: "import",
        importKind: "url",
        importType: "plone",
        callback: "@system/ploneToSite",
        prompt: this.t.ploneImportPrompt,
        param: "repoUrl",
        useCaseTitle: "Plone",
        useCaseImage: "",
        useCaseDescription: this.t.ploneImportDescription,
        useCaseIcon: [
          {
            icon: "communication:business",
            tooltip: this.t.ploneImportTooltip,
          },
        ],
        useCaseTag: ["Import", "Plone"],
        demoLink: "#",
      },
      {
        dataType: "import",
        importKind: "url",
        importType: "openstax",
        callback: "@system/openstaxToSite",
        prompt: this.t.openstaxImportPrompt,
        param: "repoUrl",
        useCaseTitle: "OpenStax",
        useCaseImage: "",
        useCaseDescription: this.t.openstaxImportDescription,
        useCaseIcon: [{ icon: "book", tooltip: this.t.openstaxImportTooltip }],
        useCaseTag: ["Import", "OpenStax"],
        demoLink: "#",
      },
      {
        dataType: "import",
        importKind: "url",
        importType: "vitepress",
        callback: "@system/vitepressToSite",
        prompt: this.t.vitepressImportPrompt,
        param: "repoUrl",
        useCaseTitle: "VitePress",
        useCaseImage: "",
        useCaseDescription: this.t.vitepressImportDescription,
        useCaseIcon: [
          { icon: "mdi-social:github-circle", tooltip: this.t.gitBasedImport },
        ],
        useCaseTag: ["Import", "VitePress"],
        demoLink: "#",
      },
      {
        dataType: "import",
        importKind: "url",
        importType: "quarto",
        callback: "@system/quartoToSite",
        prompt: this.t.quartoImportPrompt,
        param: "repoUrl",
        useCaseTitle: "Quarto",
        useCaseImage: "",
        useCaseDescription: this.t.quartoImportDescription,
        useCaseIcon: [
          { icon: "mdi-social:github-circle", tooltip: this.t.gitBasedImport },
        ],
        useCaseTag: ["Import", "Quarto"],
        demoLink: "#",
      },
      ...this._pluginImportItems(),
    ];
  }

  /**
   * The importer plugins in a contributions answer
   * (GET /system/api/v1/plugins/contributions, choices["import.platform"]):
   * each one's id, title, description and what it asks for.
   * @param {Object} response { status, data: { choices } }
   * @returns {Array}
   */
  _pluginChoices(response) {
    const data = response && response.data ? response.data : null;
    const choices =
      data && data.choices && Array.isArray(data.choices["import.platform"])
        ? data.choices["import.platform"]
        : [];
    return choices.filter(
      (row) => row && typeof row.id === "string" && row.id !== "",
    );
  }

  /**
   * Import entries for the importer plugins: one per input a plugin takes
   * (a URL, an upload), run through POST site/import/{platform} with the
   * plugin's id, like any importer.
   * @returns {Array}
   */
  _pluginImportItems() {
    const out = [];
    (this.pluginImporters || []).forEach((row) => {
      const inputs =
        Array.isArray(row.input) && row.input.length ? row.input : ["url"];
      const base = {
        dataType: "import",
        importType: row.id,
        platform: row.id,
        plugin: true,
        callback: "@system/siteImportByPlatform",
        useCaseTitle: row.title || row.id,
        useCaseImage: "",
        useCaseDescription: row.description || "",
        useCaseIcon: [
          { icon: "icons:extension", tooltip: this.t.pluginImporterTooltip },
        ],
        useCaseTag: ["Import", "Plugin"],
        demoLink: "#",
      };
      if (inputs.includes("url")) {
        out.push({
          ...base,
          importKind: "url",
          prompt: this.t.enterAUrl,
          param: "url",
        });
      }
      if (inputs.includes("upload")) {
        const uploads = Array.isArray(row.uploads)
          ? row.uploads.filter((ext) => typeof ext === "string")
          : [];
        out.push({
          ...base,
          importKind: "file",
          uploads: uploads,
          fileType: uploads.length ? uploads[0].replace(/^\./, "") : "*",
        });
      }
    });
    return out;
  }

  iconForFilter(filter) {
    switch (filter.toLowerCase()) {
      case "blog":
        return "lrn:write";
      case "brochure":
        return "icons:description";
      case "course":
        return "hax:lesson";
      case "portfolio":
        return "icons:perm-identity";
      case "blank":
        return "hax:bricks";
      case "import":
        return "icons:cloud-download";
      default:
        return "icons:label";
    }
  }
  toggleFilterByButton(filter) {
    if (this.activeFilters.includes(filter)) {
      this.activeFilters = this.activeFilters.filter((f) => f !== filter);
    } else {
      this.activeFilters = [...this.activeFilters, filter];
    }
    this.applyFilters();
    this.requestUpdate();
  }

  _handleOutsideSortClick(e) {
    if (!this.sortMenuOpen) return;

    const sortControl = this.shadowRoot.querySelector(".sort-control");
    if (!sortControl) return;

    if (!sortControl.contains(e.target)) {
      this.sortMenuOpen = false;
      this.requestUpdate();
    }
  }

  connectedCallback() {
    super.connectedCallback();

    globalThis.addEventListener("jwt-logged-in", this._jwtLoggedIn.bind(this), {
      signal: this.windowControllers.signal,
    });

    this._boundOutsideSortClick = this._handleOutsideSortClick.bind(this);
    document.addEventListener("click", this._boundOutsideSortClick);
    // plugins were turned on or off in System Settings: what they add to the
    // dashboard (importers, Kits) is read again (haxtheweb/issues#3508)
    globalThis.addEventListener(
      "haxcms-plugins-changed",
      () => {
        if (this.isLoggedIn) {
          this.updateSkeletonResults();
        }
      },
      { signal: this.windowControllers.signal },
    );
    // a restored site leaves the archive and joins the live sites
    this.addEventListener(
      "app-hax-site-restored",
      () => {
        this.loadArchivedSites();
      },
      { signal: this.windowControllers.signal },
    );
  }

  /** show the live sites or the archived ones */
  setSiteView(view) {
    this.siteView = view === "archived" ? "archived" : "active";
    if (this.siteView === "archived") {
      this.loadArchivedSites();
    }
  }

  async loadArchivedSites() {
    const api = store.AppHaxAPI;
    if (!api || typeof api.makeCall !== "function") {
      return;
    }
    let response = null;
    try {
      response = await api.makeCall("getArchivedSites", { _t: Date.now() });
    } catch {
      response = null;
    }
    const items =
      response && response.data && Array.isArray(response.data.items)
        ? response.data.items
        : null;
    if (!items) {
      store.toast(this.t.archivedSitesFailed, 3000, { hat: "random" });
      return;
    }
    this.archivedSites = items;
  }

  /** archived sites matching the search, by title or description */
  _archivedForDisplay() {
    const query = String(this.searchTerm || "").toLowerCase();
    return (this.archivedSites || []).filter(
      (item) =>
        !query ||
        String(item.title || "")
          .toLowerCase()
          .includes(query) ||
        String(item.description || "")
          .toLowerCase()
          .includes(query),
    );
  }

  disconnectedCallback() {
    document.removeEventListener("click", this._boundOutsideSortClick);
    this.windowControllers.abort();
    super.disconnectedCallback();
  }

  _jwtLoggedIn(e) {
    // When login status changes to true, refresh skeleton list
    if (e.detail === true) {
      this.isLoggedIn = true;
      this.updateSkeletonResults();
      this.updateSiteResults();
    } else if (e.detail === false) {
      this.isLoggedIn = false;
    }
  }

  willUpdate(changedProperties) {
    if (super.willUpdate) {
      super.willUpdate(changedProperties);
    }
    // Recompute filtered items/sites in willUpdate so the new arrays are
    // part of this update cycle. applyFilters() sets the reactive
    // filteredItems/filteredSites properties, so calling it from updated()
    // scheduled a redundant second update (Lit change-in-update warning).
    if (
      changedProperties.has("searchQuery") ||
      changedProperties.has("activeFilters") ||
      changedProperties.has("items")
    ) {
      this.applyFilters();
    }
  }

  updated(changedProperties) {
    // If a URL param like `?use-case=course-template` is present, try to
    // auto-open the corresponding template once the items are loaded.
    // This is async (awaits updateComplete) so it does not set reactive
    // properties synchronously inside the update cycle.
    if (changedProperties.has("items")) {
      this._maybeAutoOpenUseCaseFromUrl();
      // Template cards arrive after the quick-create row first renders, so
      // scroll snapping would keep the old first card in view and push the
      // new templates off the left edge. Start the row at the beginning.
      const grid = this.shadowRoot
        ? this.shadowRoot.querySelector(".quick-create-grid")
        : null;
      if (grid) {
        grid.scrollLeft = 0;
      }
    }
  }

  toggleSearch() {
    if (!this.disabled) {
      this.shadowRoot.querySelector("#searchField").value = "";
      store.appEl.playSound("click");
      this.showSearch = !this.showSearch;
      setTimeout(() => {
        this.shadowRoot.querySelector("#searchField").focus();
      }, 300);
    }
  }

  toggleSelection(index) {
    if (this.activeUseCase === index) {
      this.activeUseCase = false; // Deselect if the same card is clicked
    } else {
      this.activeUseCase = index; // Select the new card
    }
    this.requestUpdate();
  }

  handleSearch(event) {
    // matching ignores case; messages show the term as it was typed
    // (haxtheweb/issues#3542 C4)
    this.searchTermDisplay = event.target.value;
    const searchTerm = event.target.value.toLowerCase();
    this.searchTerm = searchTerm;
    // keep store in sync for other consumers like app-hax-search-results UI
    store.searchTerm = searchTerm;
    // delegate actual filtering to applyFilters so search + filters stay in sync
    this.applyFilters();
  }

  handleSortChange(value) {
    const sortValue =
      typeof value === "string"
        ? value
        : value && value.target && value.target.value
          ? value.target.value
          : "newest";
    this.sortOption = sortValue;
    const wasOpen = this.sortMenuOpen;
    this.sortMenuOpen = false;
    this.requestUpdate();
    if (wasOpen) this._focusSortButton();
  }

  /** the sort choices, in menu order */
  _sortChoices() {
    return [
      { value: "newest", label: this.t.recentlyUpdated },
      { value: "az", label: this.t.titleAZ },
      { value: "za", label: this.t.titleZA },
      { value: "oldest", label: this.t.leastRecentlyUpdated },
      { value: "theme", label: this.t.themeName },
    ];
  }

  /**
   * Open or close the sort menu. Opening puts focus on the active choice,
   * the way a menu of radio items works (haxtheweb/issues#3542 C2).
   */
  async _toggleSortMenu(open) {
    this.sortMenuOpen = open;
    if (!open) return;
    await this.updateComplete;
    const items = this._sortMenuItems();
    const active =
      items.find((i) => i.getAttribute("aria-checked") === "true") || items[0];
    if (active) active.focus();
  }

  _sortMenuItems() {
    return this.shadowRoot
      ? [...this.shadowRoot.querySelectorAll("#sort-menu .sort-menu-item")]
      : [];
  }

  _focusSortButton() {
    this.updateComplete.then(() => {
      const button = this.shadowRoot?.querySelector(".sort-button");
      if (button) button.focus();
    });
  }

  /** arrow keys move between choices; Escape closes and returns to the button */
  _sortMenuKeydown(e) {
    const items = this._sortMenuItems();
    if (!items.length) return;
    const current = items.indexOf(this.shadowRoot.activeElement);
    let next = -1;
    switch (e.key) {
      case "ArrowDown":
        next = (current + 1) % items.length;
        break;
      case "ArrowUp":
        next = (current - 1 + items.length) % items.length;
        break;
      case "Home":
        next = 0;
        break;
      case "End":
        next = items.length - 1;
        break;
      case "Escape":
        e.preventDefault();
        e.stopPropagation();
        this.sortMenuOpen = false;
        this._focusSortButton();
        return;
      case "Tab":
        this.sortMenuOpen = false;
        return;
      default:
        return;
    }
    e.preventDefault();
    items.forEach((item, i) =>
      item.setAttribute("tabindex", i === next ? "0" : "-1"),
    );
    items[next].focus();
  }

  toggleFilter(event) {
    const filterValue = event.target.value;

    if (this.activeFilters.includes(filterValue)) {
      this.activeFilters = [
        ...this.activeFilters.filter((f) => f !== filterValue),
      ];
    } else {
      this.activeFilters = [...this.activeFilters, filterValue];
    }
    this.applyFilters();
  }

  applyFilters() {
    const lowerCaseQuery = this.searchTerm.toLowerCase();

    // Filter skeletons and blank themes (from this.items)
    this.filteredItems = [
      ...this.items.filter((item) => {
        if (
          item.dataType !== "skeleton" &&
          item.dataType !== "blank" &&
          item.dataType !== "import"
        )
          return false;
        const matchesSearch =
          lowerCaseQuery === "" ||
          item.useCaseTitle.toLowerCase().includes(lowerCaseQuery) ||
          (item.useCaseTag &&
            item.useCaseTag.some((tag) =>
              tag.toLowerCase().includes(lowerCaseQuery),
            ));

        const matchesFilters =
          this.activeFilters.length === 0 ||
          (item.useCaseTag &&
            this.activeFilters.some((filter) =>
              item.useCaseTag.includes(filter),
            ));

        return matchesSearch && matchesFilters;
      }),
    ];
    // Filter sites (from this.returningSites)
    this.filteredSites = [
      ...this.returningSites.filter((item) => {
        if (item.dataType !== "site") {
          return false;
        }
        const original = item.originalData || {};
        const metadata = original.metadata || {};
        const siteMeta = metadata.site || {};
        // Prefer explicit site category metadata, but fall back to the
        // useCaseTag list (which may be populated from build data) so that
        // newly created sites still filter correctly by type.
        let siteCategory =
          typeof siteMeta.category !== "undefined" && siteMeta.category !== null
            ? siteMeta.category
            : item.useCaseTag || [];
        const title = (original.title || "").toLowerCase();
        const description = (original.description || "").toLowerCase();
        const author = (original.author || "").toLowerCase();
        const slug = (original.slug || "").toLowerCase();
        const tags = item.useCaseTag || [];

        const matchesSearch =
          lowerCaseQuery === "" ||
          title.indexOf(lowerCaseQuery) !== -1 ||
          description.indexOf(lowerCaseQuery) !== -1 ||
          author.indexOf(lowerCaseQuery) !== -1 ||
          slug.indexOf(lowerCaseQuery) !== -1 ||
          tags.some(
            (tag) => tag.toLowerCase().indexOf(lowerCaseQuery) !== -1,
          ) ||
          (typeof siteCategory === "string" &&
            siteCategory.toLowerCase().indexOf(lowerCaseQuery) !== -1) ||
          (Array.isArray(siteCategory) &&
            siteCategory.some(
              (cat) =>
                typeof cat === "string" &&
                cat.toLowerCase().indexOf(lowerCaseQuery) !== -1,
            ));

        const matchesFilters =
          this.activeFilters.length === 0 ||
          this.activeFilters.some((filter) => {
            if (typeof siteCategory === "string") {
              return siteCategory === filter;
            }
            if (Array.isArray(siteCategory)) {
              return siteCategory.indexOf(filter) !== -1;
            }
            return false;
          });

        return matchesSearch && matchesFilters;
      }),
    ];
  }

  removeFilter(event) {
    const filterToRemove = event.detail;
    this.activeFilters = this.activeFilters.filter((f) => f !== filterToRemove);
    this.applyFilters(); // Re-filter results
    this.requestUpdate();
  }

  resetFilters() {
    this.searchTerm = "";
    this.searchTermDisplay = "";
    store.searchTerm = "";
    this.activeFilters = [];
    // Show all options (templates, themes, and imports) and all sites
    this.filteredItems = [
      ...this.items.filter(
        (item) =>
          item.dataType === "skeleton" ||
          item.dataType === "blank" ||
          item.dataType === "import",
      ),
    ];
    this.filteredSites = [...this.returningSites];

    // Clear UI elements
    this.shadowRoot.querySelector("#searchField").value = "";
    this.shadowRoot
      .querySelectorAll('input[type="checkbox"]')
      .forEach((cb) => (cb.checked = false));

    this.requestUpdate();
  }

  _normalizeThemeSource(rawThemes = {}) {
    if (Array.isArray(rawThemes)) {
      const normalizedThemes = {};
      for (let i = 0; i < rawThemes.length; i++) {
        const theme = rawThemes[i];
        if (!theme || typeof theme !== "object") {
          continue;
        }
        const machineName =
          typeof theme.machineName === "string" ? theme.machineName.trim() : "";
        const element =
          typeof theme.element === "string" ? theme.element.trim() : "";
        const key = machineName || element;
        if (!key) {
          continue;
        }
        normalizedThemes[key] = {
          ...theme,
          machineName: machineName || key,
          element: element || key,
          thumbnail:
            typeof theme.thumbnail === "string" && theme.thumbnail.trim() !== ""
              ? theme.thumbnail
              : typeof theme.screenshot === "string"
                ? theme.screenshot
                : "",
        };
      }
      return normalizedThemes;
    }
    if (rawThemes && typeof rawThemes === "object") {
      return rawThemes;
    }
    return {};
  }

  updateSkeletonResults() {
    this.kitsAsked = true;
    this.loading = true;
    this.errorMessage = "";
    const api = store && store.AppHaxAPI ? store.AppHaxAPI : null;
    const supportsSkeletonsList =
      api && typeof api.supportsCall === "function"
        ? api.supportsCall("skeletonsList")
        : false;
    // Require API support for skeleton listing
    if (!supportsSkeletonsList) {
      this.errorMessage = this.t.skeletonsEndpointNotConfigured;
      this.loading = false;
      return;
    }

    // Reset filters for a clean rebuild
    this.allFilters = new Set();

    // Build promises: backend calls for skeletons and themes.
    const skeletonsPromise =
      api && typeof api.makeCall === "function"
        ? api.makeCall("skeletonsList")
        : Promise.reject(new Error("API not available"));
    let themesPromise = Promise.resolve({
      status: 200,
      data: {},
    });
    const supportsThemesList =
      api && typeof api.supportsCall === "function"
        ? api.supportsCall("themesList")
        : api && typeof api.makeCall === "function";
    if (supportsThemesList && api && typeof api.makeCall === "function") {
      // the store's request: loadThemesData reads the same answer
      themesPromise = store.themesList();
    }

    // importer plugins (haxtheweb/issues#3364): what the backend offers for
    // import.platform on the dashboard, with what each one asks for
    const supportsContributions =
      api && typeof api.supportsCall === "function"
        ? api.supportsCall("getSystemPluginContributions")
        : false;
    const contributionsPromise =
      supportsContributions && typeof api.makeCall === "function"
        ? api.makeCall("getSystemPluginContributions")
        : Promise.resolve(null);

    Promise.allSettled([skeletonsPromise, themesPromise, contributionsPromise])
      .then(([skeletonsData, themesData, contributionsData]) => {
        this.pluginImporters = this._pluginChoices(
          contributionsData && contributionsData.value,
        );
        // Process skeletons data (expects { status, data: [] })
        const skeletonArray =
          skeletonsData.value &&
          skeletonsData.value.data &&
          Array.isArray(skeletonsData.value.data)
            ? // the list carries Kits turned off in System Settings, for the
              // settings screen; they are not offered here
              // (haxtheweb/issues#3596)
              skeletonsData.value.data.filter((item) => item?.enabled !== false)
            : [];

        // Priority ordering: negative numbers float to the top.
        // 0 is default, positive numbers sink lower in the UI.
        const _getUseCasePriority = (useCase) => {
          if (!useCase) {
            return 0;
          }
          const original = useCase.originalData ? useCase.originalData : {};
          const raw =
            typeof original.priority !== "undefined"
              ? original.priority
              : typeof useCase.priority !== "undefined"
                ? useCase.priority
                : 0;
          const num = typeof raw === "number" ? raw : Number(raw);
          return Number.isFinite(num) ? num : 0;
        };

        const _sortUseCasesByPriority = (a, b) => {
          const pa = _getUseCasePriority(a);
          const pb = _getUseCasePriority(b);
          if (pa !== pb) {
            return pa - pb;
          }
          const at = a && a.useCaseTitle ? a.useCaseTitle : "";
          const bt = b && b.useCaseTitle ? b.useCaseTitle : "";
          return at.localeCompare(bt);
        };

        const skeletonItemsAll =
          skeletonArray.map((item) => {
            let tags = [];
            if (Array.isArray(item.category)) {
              tags = item.category.filter(
                (c) => typeof c === "string" && c.trim() !== "",
              );
            } else if (
              typeof item.category === "string" &&
              item.category.trim() !== ""
            ) {
              tags = [item.category.trim()];
            }
            if (tags.length === 0) tags = ["Empty"];

            // Only add filter tags when this entry will be visible.
            const isHidden = item && item.hidden ? true : false;
            const isTerrible = item && item.terrible ? true : false;
            const visible =
              (!isHidden || this.showHidden) &&
              (!isTerrible || this.showTerrible);
            if (visible) {
              tags.forEach((tag) => this.allFilters.add(tag));
            }

            const icons = Array.isArray(item.attributes)
              ? item.attributes.map((attr) => ({
                  icon: attr.icon || "",
                  tooltip: attr.tooltip || "",
                }))
              : [];
            let thumbnailPath = item.image || "";
            if (thumbnailPath && thumbnailPath.startsWith("@haxtheweb/")) {
              // Navigate from current file to simulate node_modules structure and resolve path
              // Current file: elements/app-hax/lib/v2/app-hax-use-case-filter.js
              // Need to go up to webcomponents root, then navigate to the package
              // In node_modules: @haxtheweb/package-name becomes ../../../@haxtheweb/package-name
              const packagePath = "../../../../" + thumbnailPath;
              thumbnailPath = new URL(packagePath, import.meta.url).href;
            }

            const skeletonUrl = item["skeleton-url"] || "";
            const machineName = this._deriveTemplateMachineName(
              item.machineName ||
                item.name ||
                item["machine-name"] ||
                skeletonUrl ||
                item.title ||
                "",
              item.title || "",
            );

            return {
              dataType: "skeleton",
              machineName: machineName,
              hidden: isHidden,
              terrible: isTerrible,
              useCaseTitle: item.title || this.t.untitledTemplate,
              useCaseImage: thumbnailPath || "",
              useCaseDescription: item.description || "",
              useCaseIcon: icons,
              useCaseTag: tags,
              demoLink: item["demo-url"] || "#",
              skeletonUrl: skeletonUrl,
              originalData: item,
            };
          }) || [];

        // Sort templates by priority so system defaults can float above legacy options.
        skeletonItemsAll.sort(_sortUseCasesByPriority);

        const skeletonItems = skeletonItemsAll.filter(
          (i) =>
            i &&
            (!i.hidden || this.showHidden) &&
            (!i.terrible || this.showTerrible),
        );

        // Process themes data into blank use cases (filter out hidden themes)
        const themePayload =
          themesData &&
          themesData.value &&
          typeof themesData.value === "object" &&
          Object.prototype.hasOwnProperty.call(themesData.value, "data")
            ? themesData.value.data
            : themesData &&
                Object.prototype.hasOwnProperty.call(themesData, "value")
              ? themesData.value
              : {};
        const themeSource = this._normalizeThemeSource(themePayload);
        const themesOffered = Object.entries(themeSource).filter(
          ([, theme]) => theme?.enabled !== false,
        );
        const themeItemsAll = themesOffered.map(([themeMachineName, theme]) => {
          let tags = [];
          if (Array.isArray(theme.category)) {
            tags = theme.category.filter(
              (c) => typeof c === "string" && c.trim() !== "",
            );
          } else if (
            typeof theme.category === "string" &&
            theme.category.trim() !== ""
          ) {
            tags = [theme.category.trim()];
          }
          if (tags.length === 0) tags = ["Blank"];

          const isHidden = theme && theme.hidden ? true : false;
          let isTerrible = theme && theme.terrible ? true : false;
          // Fallback: infer terrible themes by machine name prefix if backend didn't supply flag
          if (
            !isTerrible &&
            typeof themeMachineName === "string" &&
            themeMachineName.indexOf("terrible") === 0
          ) {
            isTerrible = true;
          }
          const visible =
            (!isHidden || this.showHidden) &&
            (!isTerrible || this.showTerrible);
          if (visible) {
            tags.forEach((tag) => this.allFilters.add(tag));
          }

          // Simple icon array for blank themes
          const icons = [{ icon: "icons:build", tooltip: this.t.customizable }];

          // Resolve thumbnail path using import.meta.url navigation
          let thumbnailPath = theme.thumbnail || "";
          if (thumbnailPath && thumbnailPath.startsWith("@haxtheweb/")) {
            // Navigate from current file to simulate node_modules structure and resolve path
            // Current file: elements/app-hax/lib/v2/app-hax-use-case-filter.js
            // Need to go up to webcomponents root, then navigate to the package
            // In node_modules: @haxtheweb/package-name becomes ../../../@haxtheweb/package-name
            const packagePath = "../../../../" + thumbnailPath;
            thumbnailPath = new URL(packagePath, import.meta.url).href;
          }

          const themeElement =
            theme && theme.element ? theme.element : themeMachineName;

          return {
            dataType: "blank",
            machineName: themeMachineName,
            themeElement: themeElement,
            hidden: isHidden,
            terrible: isTerrible,
            useCaseTitle: theme.name || this.t.untitledTheme,
            useCaseImage: thumbnailPath || "",
            useCaseDescription:
              theme.description || this.t.startWithBlankSiteUsingTheme,
            useCaseIcon: icons,
            useCaseTag: tags,
            demoLink: `https://webcomponents.hax.cloud/elements/haxcms-elements/demo/index.html?theme=${themeMachineName}`,
            originalData: theme,
          };
        });

        // Sort themes by priority so recommended themes float above legacy options.
        themeItemsAll.sort(_sortUseCasesByPriority);

        const themeItems = themeItemsAll.filter(
          (i) =>
            i &&
            (!i.hidden || this.showHidden) &&
            (!i.terrible || this.showTerrible),
        );
        // Add import options (local definitions)
        const importItems = this.getImportItems();
        // Ensure their tags are included in the global filter list
        importItems.forEach((item) => {
          if (item && Array.isArray(item.useCaseTag)) {
            item.useCaseTag.forEach((tag) => this.allFilters.add(tag));
          }
        });

        // Combine skeleton, theme, and import items
        this.__allItems = [
          ...skeletonItemsAll,
          ...themeItemsAll,
          ...importItems,
        ];
        this.items = [...skeletonItems, ...themeItems, ...importItems];
        this.filters = Array.from(this.allFilters).sort(); // Set AFTER all visible items

        if (this.items.length === 0 && !this.errorMessage) {
          this.errorMessage = this.t.noTemplatesFound;
        }

        this.resetFilters();
        // Merlin offers each importer by name; the plugin ones arrive here
        if (
          this.pluginImporters.length &&
          store.appEl &&
          typeof store.appEl.importersChanged === "function"
        ) {
          store.appEl.importersChanged();
        }
      })
      .catch((error) => {
        this.errorMessage = this.t.failedToLoadData.replace(
          "{error}",
          () => error.message,
        );
        this.items = [];
        this.filters = [];
      })
      .finally(() => {
        this.loading = false;
      });
  }

  updateSiteResults() {
    // Use store.manifest data instead of demo JSON
    const sitesData = store.manifest;
    // The sites list has not answered yet (every sign-in starts here). That is
    // not a failure: this runs again when store.manifest arrives.
    if (!sitesData || !sitesData.items) {
      this.returningSites = [];
      this.filteredSites = [];
      this.sitesAnswered = false;
      return;
    }
    this.sitesAnswered = true;

    // `loading` belongs to the Kits, which may still be on their way
    try {
      const siteItems = Array.isArray(sitesData.items)
        ? sitesData.items.map((item) => {
            // Start with any explicit category information at the site level
            let categorySource =
              item.metadata && item.metadata.site
                ? item.metadata.site.category
                : null;
            let tags = [];
            if (Array.isArray(categorySource)) {
              tags = categorySource.filter(
                (c) => typeof c === "string" && c.trim() !== "",
              );
            } else if (
              typeof categorySource === "string" &&
              categorySource.trim() !== ""
            ) {
              tags = [categorySource.trim()];
            }

            // Incorporate site tags from the manifest so that any tags the
            // user edits there become available as filters in the dashboard.
            let manifestTagsSource = null;
            if (
              item.metadata &&
              item.metadata.site &&
              item.metadata.site.tags
            ) {
              manifestTagsSource = item.metadata.site.tags;
            } else if (item.metadata && item.metadata.tags) {
              manifestTagsSource = item.metadata.tags;
            }

            if (Array.isArray(manifestTagsSource)) {
              manifestTagsSource
                .filter((c) => typeof c === "string" && c.trim() !== "")
                .forEach((t) => tags.push(t.trim()));
            } else if (
              typeof manifestTagsSource === "string" &&
              manifestTagsSource.trim() !== ""
            ) {
              manifestTagsSource
                .split(",")
                .map((t) => t.trim())
                .filter((t) => t !== "")
                .forEach((t) => tags.push(t));
            }

            // Incorporate build data (e.g., course, website) into tags when
            // available so new sites filter correctly by type
            let buildType = null;
            if (item.build && item.build.type) {
              buildType = item.build.type;
            } else if (
              item.metadata &&
              item.metadata.build &&
              item.metadata.build.type
            ) {
              buildType = item.metadata.build.type;
            }
            if (typeof buildType === "string" && buildType.trim() !== "") {
              tags.push(buildType.trim());
            }

            // Normalize, dedupe, and provide a sensible default. If no
            // category / tag info exists, assume the site is a generic Website
            // so that the Website filter still shows these sites.
            tags = [
              ...new Set(
                tags.filter((c) => typeof c === "string" && c.trim() !== ""),
              ),
            ];
            if (tags.length === 0) tags = ["Website"];

            tags.forEach((tag) => this.allFilters.add(tag)); // Add to global Set
            return {
              dataType: "site",
              useCaseTag: tags,
              originalData: item,
              ...item, // this spreads every prop into this area that way it can be filtered correctly
            };
          })
        : [];
      this.returningSites = [...siteItems];
      this.filters = Array.from(this.allFilters).sort(); // Set AFTER all items
      // keep what is typed in the search box applied: after an archive or
      // restore the list must still match the box (haxtheweb/issues#3542 C5)
      this.applyFilters();
      // No sites is not an error: the results list shows its own empty state.
      // errorMessage is what the Kits area shows when no Kits load.

      this.requestUpdate();
    } catch (error) {
      this.errorMessage = this.t.failedToLoadData.replace(
        "{error}",
        () => error.message,
      );
      this.returningSites = [];
      this.filteredSites = [];
      this.filters = [];
    }
  }

  toggleDisplay(index, event) {
    const isSelected = event.detail.isSelected;

    if (this.selectedCardIndex !== null && this.selectedCardIndex !== index) {
      // Deselect the previously selected card (only if it's not the fallback)
      if (
        this.selectedCardIndex !== -1 &&
        this.filteredItems[this.selectedCardIndex]
      ) {
        this.filteredItems[this.selectedCardIndex].isSelected = false;
        this.filteredItems[this.selectedCardIndex].showContinue = false;
      }
    }

    if (isSelected) {
      // Select the new card
      this.selectedCardIndex = index;
    } else {
      // Deselect the current card
      this.selectedCardIndex = null;
    }

    // Update the item state only if it exists (not fallback)
    if (index !== -1 && this.filteredItems[index]) {
      this.filteredItems[index].isSelected = isSelected;
      this.filteredItems[index].showContinue = isSelected;
    }
    this.requestUpdate();
  }

  async continueAction(index) {
    const modal = this.shadowRoot.querySelector("#siteCreationModal");
    if (!modal) {
      return;
    }

    // Handle fallback case when index is -1 (blank site with clean-one)
    if (index === -1) {
      // Keep URL in sync for link sharing
      this._updateUrlQueryParam("use-case", "blank-site");

      modal.title = this.t.blankSite;
      modal.description = this.t.blankSiteDescriptionTheme;
      modal.source = this._themeImage("clean-one");
      modal.template = "Blank Site";
      modal.themeElement = "clean-one";
      modal.skeletonMachineName = null;
      modal.choices = [];
      // Generate skeleton data for fallback blank site with Home page
      modal.skeletonData = {
        meta: {
          name: "clean-one",
          type: "skeleton",
        },
        site: {
          name: "clean-one",
          theme: "clean-one",
        },
        build: {
          type: "skeleton",
          structure: "from-skeleton",
          items: [
            {
              id: "item-home-clean-one",
              title: this.t.homePageTitle,
              slug: "home",
              order: 0,
              parent: null,
              indent: 0,
              content: this._homePageContent(),
              metadata: {
                published: true,
                hideInMenu: false,
                tags: [],
              },
            },
          ],
          files: [],
        },
        theme: {},
      };
      // Use the template title as the default site name for the blank site
      modal.siteName = modal.title;
      modal.openModal();
      return;
    }

    const selectedTemplate =
      Array.isArray(this.filteredItems) && typeof index === "number"
        ? this.filteredItems[index]
        : null;

    if (!selectedTemplate) {
      console.warn("No template found at index:", index);
      return;
    }

    await this.openTemplateModal(selectedTemplate);
  }

  _resolveSameOriginPath(rawUrl) {
    if (!rawUrl || typeof rawUrl !== "string") {
      return "";
    }
    const url = rawUrl.trim();
    if (url === "" || url === "#") {
      return "";
    }
    // Disallow scheme and scheme-relative URLs
    if (url.indexOf("://") !== -1 || url.indexOf("//") === 0) {
      return "";
    }
    // Root-relative is already safe
    if (url.indexOf("/") === 0) {
      return url;
    }
    // Resolve other relative URLs to a same-origin absolute path
    try {
      const resolved = new URL(url, globalThis.location.href);
      if (resolved.origin !== globalThis.location.origin) {
        return "";
      }
      return `${resolved.pathname}${resolved.search}${resolved.hash}`;
    } catch {
      return "";
    }
  }

  /**
   * Open a Kit's dialog. The Kit file loads before the dialog can open; on
   * a slow connection that took seconds with nothing on screen, so a card
   * looked like it ignored clicks and each extra click started another load
   * (haxtheweb/issues#3546 C15). Now a load past 300ms shows the processing
   * notice, and clicks while one is loading are not stacked.
   */
  async openTemplateModal(selectedTemplate) {
    if (this.__openingTemplate) {
      return;
    }
    this.__openingTemplate = true;
    let showedBusy = false;
    // a toast the load itself shows (could not load the Kit) replaces the
    // notice and must stay up
    let replaced = false;
    const onToast = () => {
      if (showedBusy) {
        replaced = true;
      }
    };
    const busy = setTimeout(() => {
      if (store && typeof store.setProcessingVisual === "function") {
        store.setProcessingVisual();
        showedBusy = true;
      }
    }, 300);
    globalThis.addEventListener("haxcms-toast-show", onToast);
    try {
      await this._openTemplateModal(selectedTemplate);
    } finally {
      clearTimeout(busy);
      globalThis.removeEventListener("haxcms-toast-show", onToast);
      if (
        showedBusy &&
        !replaced &&
        typeof store.clearProcessingVisual === "function"
      ) {
        store.clearProcessingVisual();
      }
      this.__openingTemplate = false;
    }
  }

  async _openTemplateModal(selectedTemplate) {
    const modal = this.shadowRoot.querySelector("#siteCreationModal");
    if (!modal || !selectedTemplate) {
      return;
    }

    // Keep URL in sync for link sharing. Import flows aren't a deep-linkable
    // "use case" template, so don't append `use-case=import-*` for them.
    if (selectedTemplate.dataType !== "import") {
      const useCaseMachineName =
        this._getUseCaseMachineNameForTemplate(selectedTemplate);
      if (useCaseMachineName) {
        this._updateUrlQueryParam("use-case", useCaseMachineName);
      }
    }

    // Set the template details in the modal
    modal.designItems = (this.items || []).filter(
      (i) => i && (i.dataType === "skeleton" || i.dataType === "blank"),
    );
    modal.kind = selectedTemplate.dataType;
    modal.demoLink = selectedTemplate.demoLink || "";
    modal.title = selectedTemplate.useCaseTitle;
    modal.description = selectedTemplate.useCaseDescription;
    modal.source = selectedTemplate.useCaseImage;
    modal.template = selectedTemplate.useCaseTitle;
    modal.skeletonMachineName = null;
    // a Kit with questions asks them before creating
    modal.choices =
      selectedTemplate.dataType === "skeleton" &&
      selectedTemplate.originalData &&
      Array.isArray(selectedTemplate.originalData.choices)
        ? selectedTemplate.originalData.choices
        : [];

    // Import options (existing sites / migrations)
    if (selectedTemplate.dataType === "import") {
      modal.themeElement = "clean-one";
      await this.processImportTemplate(selectedTemplate, modal);
      return;
    }

    // Handle skeleton templates by loading the skeleton file
    if (
      selectedTemplate.dataType === "skeleton" &&
      !selectedTemplate.skeletonUrl
    ) {
      if (store && store.appEl && store.appEl.playSound) {
        store.appEl.playSound("error");
      }
      if (store && store.toast) {
        store.toast(this.t.templateMissingSkeletonUrl, 4000);
      }
      return;
    }

    if (
      selectedTemplate.dataType === "skeleton" &&
      selectedTemplate.skeletonUrl
    ) {
      try {
        if (
          selectedTemplate.machineName &&
          typeof selectedTemplate.machineName === "string"
        ) {
          modal.skeletonMachineName = selectedTemplate.machineName;
        }
        const rawUrl = selectedTemplate.skeletonUrl || "";
        const safeUrl = this._resolveSameOriginPath(rawUrl);

        // Ensure skeleton URLs stay on this origin; allow relative paths in demos
        // but do not allow absolute external hosts.
        if (!safeUrl) {
          if (store && store.appEl && store.appEl.playSound) {
            store.appEl.playSound("error");
          }
          if (store && store.toast) {
            store.toast(this.t.templateInvalidSkeletonUrl, 4000);
          }
          console.warn("Refusing to load skeleton from URL:", rawUrl);
          return;
        }

        const requestOptions = {
          credentials: "include",
        };
        const requestHeaders = {};
        const appSettings =
          globalThis &&
          globalThis.appSettings &&
          typeof globalThis.appSettings === "object"
            ? globalThis.appSettings
            : {};
        const userTokenHeaderName =
          appSettings && typeof appSettings.userTokenHeader === "string"
            ? appSettings.userTokenHeader.trim()
            : "";
        const userTokenValue =
          appSettings && typeof appSettings.userToken === "string"
            ? appSettings.userToken.trim()
            : "";
        if (
          userTokenHeaderName !== "" &&
          userTokenValue !== "" &&
          !Object.prototype.hasOwnProperty.call(
            requestHeaders,
            userTokenHeaderName,
          )
        ) {
          requestHeaders[userTokenHeaderName] = userTokenValue;
        }
        let jwtValue = "";
        if (
          globalThis &&
          globalThis.AppHaxAPI &&
          typeof globalThis.AppHaxAPI.requestAvailability === "function"
        ) {
          const api = globalThis.AppHaxAPI.requestAvailability();
          if (api && typeof api.jwt === "string" && api.jwt.trim() !== "") {
            jwtValue = api.jwt.trim();
          }
        }
        if (
          jwtValue === "" &&
          appSettings &&
          typeof appSettings.jwt === "string" &&
          appSettings.jwt.trim() !== ""
        ) {
          jwtValue = appSettings.jwt.trim();
        }
        if (jwtValue !== "") {
          if (
            jwtValue.indexOf("Bearer ") !== 0 &&
            jwtValue.indexOf("bearer ") !== 0
          ) {
            jwtValue = `Bearer ${jwtValue}`;
          }
          if (
            !Object.prototype.hasOwnProperty.call(
              requestHeaders,
              "Authorization",
            )
          ) {
            requestHeaders.Authorization = jwtValue;
          }
        }
        if (Object.keys(requestHeaders).length > 0) {
          requestOptions.headers = requestHeaders;
        }
        const response = await fetch(safeUrl, requestOptions);
        if (response.ok) {
          const skeletonData = await response.json();
          // Store skeleton data for use in site creation
          modal.skeletonData = skeletonData.data || skeletonData;
          if (!modal.skeletonMachineName && modal.skeletonData.meta) {
            if (
              modal.skeletonData.meta.machineName &&
              typeof modal.skeletonData.meta.machineName === "string"
            ) {
              modal.skeletonMachineName = modal.skeletonData.meta.machineName;
            } else if (
              modal.skeletonData.meta.name &&
              typeof modal.skeletonData.meta.name === "string"
            ) {
              modal.skeletonMachineName = modal.skeletonData.meta.name;
            }
          }
          modal.themeElement =
            (modal.skeletonData.site && modal.skeletonData.site.theme) ||
            "clean-one";
        } else {
          if (store && store.appEl && store.appEl.playSound) {
            store.appEl.playSound("error");
          }
          if (store && store.toast) {
            store.toast(this.t.failedToLoadTemplateSkeleton, 4000);
          }
          console.warn(`Failed to load skeleton from ${safeUrl}`);
          modal.themeElement = "clean-one"; // fallback
          return;
        }
      } catch (error) {
        if (store && store.appEl && store.appEl.playSound) {
          store.appEl.playSound("error");
        }
        if (store && store.toast) {
          store.toast(this.t.failedToLoadTemplateSkeleton, 4000);
        }
        console.warn("Error loading skeleton:", error);
        modal.themeElement = "clean-one"; // fallback
        return;
      }
    } else if (selectedTemplate.dataType === "blank") {
      modal.skeletonMachineName = null;
      // Generate skeleton data for blank themes with a Home page
      const themeElement =
        selectedTemplate.themeElement ||
        (selectedTemplate.originalData && selectedTemplate.originalData.element
          ? selectedTemplate.originalData.element
          : selectedTemplate.machineName || "");

      if (themeElement) {
        modal.themeElement = themeElement;
        modal.skeletonData = {
          meta: {
            name: themeElement,
            type: "skeleton",
          },
          site: {
            name: themeElement,
            theme: themeElement,
          },
          build: {
            type: "skeleton",
            structure: "from-skeleton",
            items: [
              {
                id: `item-home-${themeElement}`,
                title: this.t.homePageTitle,
                slug: "home",
                order: 0,
                parent: null,
                indent: 0,
                content: this._homePageContent(),
                metadata: {
                  published: true,
                  hideInMenu: false,
                  tags: [],
                },
              },
            ],
            files: [],
          },
          theme: {},
        };
      } else {
        modal.themeElement = "clean-one"; // fallback
      }
    } else {
      modal.skeletonMachineName = null;
      modal.themeElement = "clean-one"; // fallback
    }

    // Prepopulate the site name from the selected template's title
    modal.siteName =
      selectedTemplate.useCaseTitle || modal.title || this.t.newSite;

    // Open the modal
    modal.openModal();
  }

  _normalizeImportedName(rawName) {
    if (!rawName || typeof rawName !== "string") {
      return this.t.importedSite;
    }
    // Remove file extension (if present), normalize separators, and trim.
    let name = rawName.replace(/\.[^/.]+$/, "");
    name = name.replace(/[_-]+/g, " ");
    name = name.replace(/\s+/g, " ").trim();
    return name || this.t.importedSite;
  }

  /**
   * The importers as two cards: From a file (any file; its type picks the
   * importer) and From a URL (one dialog asks what kind of site it is).
   * A card shows when any of its importers matches the search and filters.
   * @param {Array} importEntries { item, index } of the matching importers
   */
  _renderImportCards(importEntries) {
    const hasFile = importEntries.some(
      (entry) => entry.item.importKind === "file",
    );
    const hasUrl = importEntries.some(
      (entry) => entry.item.importKind === "url",
    );
    const fileKinds = this._importKinds("file");
    const urlKinds = this._importKinds("url");
    return html`<div
      class="import-cards"
      role="group"
      aria-label="${this.t.importOptions}"
    >
      ${
        hasFile
          ? html`<section
              class="import-card"
              aria-labelledby="import-file-title"
            >
              <div class="import-card-head">
                <span class="import-card-icon" aria-hidden="true"
                  ><simple-icon-lite icon="icons:file-upload"></simple-icon-lite
                ></span>
                <div>
                  <h4 id="import-file-title">${this.t.fromAFile}</h4>
                  <p>${this.t.fromAFileDescription}</p>
                </div>
              </div>
              <ul class="import-kinds two-col">
                ${fileKinds.map(
                  (item) =>
                    html`<li>
                      <simple-icon-lite
                        icon="${item.useCaseIcon[0].icon}"
                        aria-hidden="true"
                      ></simple-icon-lite>
                      <span class="import-kind-text"
                        ><span class="import-kind-name"
                          >${item.useCaseTitle}</span
                        >
                        <span class="import-kind-ext"
                          >${this._fileExtensionsLabel(item)}</span
                        ></span
                      >
                    </li>`,
                )}
              </ul>
              <button
                type="button"
                class="import-card-button"
                @click="${this.importFromAnyFile}"
              >
                ${this.t.chooseAFile}
              </button>
            </section>`
          : ""
      }
      ${
        hasUrl
          ? html`<section
              class="import-card"
              aria-labelledby="import-url-title"
            >
              <div class="import-card-head">
                <span class="import-card-icon" aria-hidden="true"
                  ><simple-icon-lite icon="icons:link"></simple-icon-lite
                ></span>
                <div>
                  <h4 id="import-url-title">${this.t.fromAUrl}</h4>
                  <p>${this.t.fromAUrlDescription}</p>
                </div>
              </div>
              <ul class="import-kinds two-col">
                ${urlKinds.map(
                  (item) =>
                    html`<li>
                      <simple-icon-lite
                        icon="${item.useCaseIcon[0].icon}"
                        aria-hidden="true"
                      ></simple-icon-lite>
                      <span class="import-kind-name">${item.useCaseTitle}</span>
                    </li>`,
                )}
              </ul>
              <button
                type="button"
                class="import-card-button"
                @click="${() => this.importFromUrl()}"
              >
                ${this.t.enterAUrlEllipsis}
              </button>
            </section>`
          : ""
      }
    </div>`;
  }

  /**
   * The importers of one kind, in the order the cards and the URL dialog
   * list them (URLs: site platforms first, then repos, then plain HTML).
   * @param {string} kind "file" or "url"
   * @returns {Array}
   */
  _importKinds(kind) {
    const order = {
      url: [
        "wordpress",
        "drupal",
        "haxcms",
        "pressbooks",
        "plone",
        "openstax",
        "gitbook",
        "notion",
        "vitepress",
        "quarto",
        "html",
      ],
      // two columns fill row by row, so each row pairs an office format
      // with its OpenDocument twin
      file: [
        "docx",
        "odt",
        "pptx",
        "odp",
        "xlsx",
        "ods",
        "md",
        "txt",
        "pdf",
        "html",
        "haxcms",
      ],
    };
    const items = this.getImportItems().filter(
      (item) => item.importKind === kind,
    );
    const rank = (item) => {
      const at = order[kind].indexOf(item.importType);
      return at === -1 ? order[kind].length : at;
    };
    return items.sort((a, b) => rank(a) - rank(b));
  }

  _fileExtensionsLabel(item) {
    if (Array.isArray(item.uploads)) {
      return item.uploads.join(", ");
    }
    if (item.importType === "html") {
      return ".html, .htm";
    }
    if (item.importType === "md") {
      return ".md, .markdown";
    }
    return `.${item.fileType}`;
  }

  /**
   * From a file: pick any file, then the importer its type picks runs
   * with it. A type no importer takes says so.
   */
  async importFromAnyFile() {
    await import("@haxtheweb/file-system-broker/file-system-broker.js");
    const broker = globalThis.FileSystemBroker.requestAvailability();
    let file = null;
    try {
      // the plain file input: any file, the type is worked out after
      file = await broker.loadFileFallback("*");
    } catch {
      // the picker was cancelled
      return;
    }
    if (file) {
      await this.importFile(file);
    }
  }

  /**
   * Run the importer a file's type picks, or say none takes it.
   * @param {File} file
   */
  async importFile(file) {
    const importers = this.importItemsForFileName(file && file.name);
    let importer = importers.length === 1 ? importers[0] : null;
    if (importers.length > 1) {
      // more than one importer takes this type (a .zip of a Hugo, Jekyll or
      // Astro site): ask what kind of site the file is
      const answer = await askImportUrl({
        fileName: file.name,
        kinds: importers.map((item) => ({
          importType: item.importType,
          title: item.useCaseTitle,
          description: item.useCaseDescription,
          icon: item.useCaseIcon[0].icon,
        })),
        labels: {
          title: this.t.importAFile,
          kind: this.t.whatKindOfSite,
          cancel: this.t.cancel,
          continue: this.t.continue,
        },
      });
      if (!answer) {
        return;
      }
      importer =
        importers.find((item) => item.importType === answer.importType) || null;
    }
    if (importer) {
      await this.startImport(importer, { file: file });
      return;
    }
    const parts = file && file.name ? file.name.split(".") : [];
    const ext = parts.length > 1 ? parts.pop().toLowerCase() : "";
    if (store && store.appEl && store.appEl.playSound) {
      store.appEl.playSound("error");
    }
    if (store && store.toast) {
      store.toast(
        `${
          ext
            ? this.t.noImporterForType.replace("{type}", () => `.${ext}`)
            : this.t.noImporterForFile
        } ${this.t.supportedFileTypes}`,
        5000,
      );
    }
  }

  /**
   * From a URL: one dialog takes the URL and asks what kind of site it
   * is; that importer then runs with the URL.
   * @param {string} url a URL to start the dialog with
   * @param {string} importType a kind to start the dialog with
   */
  async importFromUrl(url = "", importType = "") {
    const urlKinds = this._importKinds("url");
    const answer = await askImportUrl({
      url: url,
      importType: importType,
      kinds: urlKinds.map((item) => ({
        importType: item.importType,
        title: item.useCaseTitle,
        description: item.useCaseDescription,
        icon: item.useCaseIcon[0].icon,
      })),
      labels: {
        title: this.t.importFromAUrl,
        url: this.t.url,
        kind: this.t.whatKindOfSite,
        cancel: this.t.cancel,
        continue: this.t.continue,
      },
    });
    if (!answer) {
      return;
    }
    const importer = this.importItemFor("url", answer.importType);
    if (importer) {
      await this.startImport(importer, { url: answer.url });
    }
  }

  /**
   * The importer entry (one of getImportItems) for a kind and type, so
   * Merlin and a dropped file run the same importer the cards do.
   * @param {string} kind "file" or "url"
   * @param {string} type importType, e.g. "docx" or "wordpress"
   * @returns {Object|null}
   */
  importItemFor(kind, type) {
    return (
      this.getImportItems().find(
        (item) => item.importKind === kind && item.importType === type,
      ) || null
    );
  }

  /**
   * The file importer for a file name, worked out from its extension, or
   * null when no importer takes that type.
   * @param {string} fileName
   * @returns {Object|null}
   */
  importItemForFileName(fileName) {
    const importers = this.importItemsForFileName(fileName);
    return importers.length ? importers[0] : null;
  }

  /**
   * Every file importer that takes a file name's type: core's by its
   * extension, and the importer plugins that list the extension.
   * @param {string} fileName
   * @returns {Array}
   */
  importItemsForFileName(fileName) {
    if (!fileName || typeof fileName !== "string") {
      return [];
    }
    const parts = fileName.split(".");
    if (parts.length < 2) {
      return [];
    }
    const ext = parts.pop().toLowerCase();
    // .htm is the HTML File importer too, .markdown the Markdown one, and a
    // .zip may be a HAXcms site (what Download site gives)
    const aliases = { htm: "html", markdown: "md", zip: "haxcms" };
    const out = [];
    const core = this.importItemFor("file", aliases[ext] || ext);
    if (core && !core.plugin) {
      out.push(core);
    }
    this.getImportItems().forEach((item) => {
      if (
        item.plugin &&
        item.importKind === "file" &&
        Array.isArray(item.uploads) &&
        item.uploads.includes(`.${ext}`)
      ) {
        out.push(item);
      }
    });
    return out;
  }

  /**
   * Run an importer with its input already in hand: a file (dropped on
   * the dashboard or picked in Merlin) or a URL (typed in Merlin), so the
   * importer's own picker or URL prompt is skipped.
   * @param {Object} selectedTemplate an entry from getImportItems
   * @param {Object} preset { file } or { url }
   */
  async startImport(selectedTemplate, preset = {}) {
    const modal = this.shadowRoot
      ? this.shadowRoot.querySelector("#siteCreationModal")
      : null;
    if (!modal || !selectedTemplate) {
      return;
    }
    modal.title = selectedTemplate.useCaseTitle;
    modal.description = selectedTemplate.useCaseDescription;
    modal.source = selectedTemplate.useCaseImage;
    modal.template = selectedTemplate.useCaseTitle;
    modal.skeletonMachineName = null;
    modal.choices = [];
    modal.themeElement = "clean-one";
    await this.processImportTemplate(selectedTemplate, modal, preset);
  }

  /**
   * The screenshot of a theme, from its "from scratch" card, for dialogs
   * that build a site on that theme without a picture of their own
   * @param {String} themeElement theme tag, like clean-one
   * @returns {String} image url, or "" when the theme has none
   */

  // the starter Home page a blank site gets, in the person's language; the
  // words are text, so they are escaped before they go into the page
  _homePageContent() {
    const words = String(this.t.homePageContent || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
    return `<p>${words}</p>`;
  }
  _themeImage(themeElement) {
    const items = Array.isArray(this.items) ? this.items : [];
    const match = items.find(
      (i) =>
        i &&
        i.dataType === "blank" &&
        (i.themeElement === themeElement || i.machineName === themeElement),
    );
    return match && match.useCaseImage ? match.useCaseImage : "";
  }

  async processImportTemplate(selectedTemplate, modal, preset = {}) {
    try {
      const [{ MicroFrontendRegistry }, { enableServices }] = await Promise.all(
        [
          import("@haxtheweb/micro-frontend-registry/micro-frontend-registry.js"),
          import("@haxtheweb/micro-frontend-registry/lib/microServices.js"),
        ],
      );

      enableServices(["haxcms"]);

      let response = null;
      if (selectedTemplate.importKind === "file") {
        let file = preset && preset.file ? preset.file : null;
        if (!file) {
          const fileType = selectedTemplate.fileType || "docx";
          // Ensure the file broker is available
          if (fileType === "docx") {
            await import("@haxtheweb/file-system-broker/lib/docx-file-system-broker.js");
          } else {
            await import("@haxtheweb/file-system-broker/file-system-broker.js");
          }
          const broker = globalThis.FileSystemBroker.requestAvailability();
          // an importer plugin that names no file types takes any file
          file =
            fileType === "*"
              ? await broker.loadFileFallback("*")
              : await broker.loadFile(fileType);
        }
        if (!file) {
          return;
        }

        const formData = new FormData();
        // an importer plugin runs through site/import/{platform}
        if (selectedTemplate.platform) {
          formData.append("platform", selectedTemplate.platform);
        }
        formData.append("method", "site");
        formData.append("type", "import");
        formData.append("upload", file);

        // an importer plugin that counts ahead shows what comes over first
        const go = await this._confirmImportSummary(
          MicroFrontendRegistry,
          selectedTemplate,
          formData,
          file.name,
        );
        if (!go) {
          return;
        }
        // only some kinds were kept
        if (Array.isArray(go)) {
          formData.append("include", go.join(","));
        }
        store.setProcessingVisual();
        response = await MicroFrontendRegistry.call(
          selectedTemplate.callback,
          formData,
        );
      } else if (selectedTemplate.importKind === "url") {
        let promptUrl = preset && preset.url ? preset.url : null;
        if (!promptUrl) {
          const promptText = selectedTemplate.prompt || this.t.enterAUrl;
          promptUrl = await adminPrompt({
            title: selectedTemplate.useCaseTitle || this.t.importContent,
            label: promptText,
            placeholder: "https://",
            required: true,
            confirmLabel: this.t.import,
            cancelLabel: this.t.cancel,
          });
        }
        if (!promptUrl) {
          return;
        }
        const params = {};
        params[selectedTemplate.param || "repoUrl"] = promptUrl;
        // an importer plugin runs through site/import/{platform}
        if (selectedTemplate.platform) {
          params.platform = selectedTemplate.platform;
        }
        // an importer plugin that counts ahead shows what comes over first
        const go = await this._confirmImportSummary(
          MicroFrontendRegistry,
          selectedTemplate,
          params,
          "",
        );
        if (!go) {
          return;
        }
        // only some kinds were kept
        if (Array.isArray(go)) {
          params.include = go;
        }
        store.setProcessingVisual();
        response = await MicroFrontendRegistry.call(
          selectedTemplate.callback,
          params,
        );
      }

      if (
        response &&
        response.status == 200 &&
        response.data &&
        Array.isArray(response.data.items)
      ) {
        const items = response.data.items;
        const files = response.data.files ? response.data.files : [];
        const importedName = this._normalizeImportedName(
          response.data.filename || selectedTemplate.useCaseTitle,
        );

        modal.themeElement = modal.themeElement || "clean-one";
        modal.skeletonMachineName = null;
        modal.skeletonData = {
          meta: {
            name: selectedTemplate.importType,
            type: "import",
          },
          build: {
            type: selectedTemplate.importType,
            structure: "import",
            items: items,
            files: files,
          },
          site: {
            name: importedName,
            theme: modal.themeElement,
          },
          theme: {},
        };
        // a HAXcms site (a zip or its address) brings its own theme's code,
        // its site config and its lineage, and keeps its theme and title
        if (selectedTemplate.importType === "haxcms") {
          this._carryHaxcmsSite(modal, response.data);
        }
        if (
          response.data.site &&
          typeof response.data.site === "object" &&
          response.data.site.license &&
          typeof response.data.site.license === "string"
        ) {
          modal.skeletonData.site.license = response.data.site.license;
        }
        modal.siteName = importedName;
        // an import has no picture of its own: show the theme it will use
        if (!modal.source) {
          modal.source = this._themeImage(modal.themeElement);
        }
        store.clearProcessingVisual();
        modal.openModal();
      } else {
        if (store && store.appEl && store.appEl.playSound) {
          store.appEl.playSound("error");
        }
        store.clearProcessingVisual();
        if (store && store.toast) {
          store.toast(
            this._siteZipImportOff(response)
              ? this.t.siteZipImportOff
              : this.t.importInvalidStructure,
            this._siteZipImportOff(response) ? 5000 : 3000,
          );
        }
        console.warn("Import did not return a valid structure:", response);
      }
    } catch (error) {
      if (store && store.appEl && store.appEl.playSound) {
        store.appEl.playSound("error");
      }
      store.clearProcessingVisual();
      if (store && store.toast) {
        store.toast(this.t.importFailed, 3000);
      }
      console.warn("Import error:", error);
    } finally {
      // safety net: ensure the processing toast never lingers if an early
      // return or unhandled path left it showing.
      store.clearProcessingVisual();
    }
  }

  /**
   * What a HAXcms site import brings beyond its pages: its own theme's
   * code and settings form (siteFiles), its site config and lineage, its
   * theme and its title, and the plugins it had on. createSite checks each
   * of them again.
   * @param {Object} modal the site creation modal
   * @param {Object} data the import answer's data
   */
  _carryHaxcmsSite(modal, data) {
    const build = modal.skeletonData.build;
    const isObject = (value) =>
      !!value && typeof value === "object" && !Array.isArray(value);
    if (isObject(data.siteFiles) && Object.keys(data.siteFiles).length > 0) {
      build.siteFiles = data.siteFiles;
    }
    if (isObject(data.config)) {
      build.config = data.config;
    }
    if (Array.isArray(data.lineage) && data.lineage.length > 0) {
      build.lineage = data.lineage;
    }
    // the plugins it had on: the dialog asks before any is turned on
    if (Array.isArray(data.plugins) && data.plugins.length > 0) {
      build.plugins = data.plugins;
    }
    const site = isObject(data.site) ? data.site : {};
    if (typeof site.theme === "string" && site.theme !== "") {
      modal.themeElement = site.theme;
      modal.skeletonData.site.theme = site.theme;
    }
    if (typeof site.title === "string" && site.title.trim() !== "") {
      modal.skeletonData.site.title = site.title.trim();
    }
  }

  /**
   * True when the server refused a site zip because site zip import is off
   * (403, reason DISABLED)
   * @param {Object} response a MicroFrontendRegistry answer
   * @returns {boolean}
   */
  _siteZipImportOff(response) {
    return !!(
      response &&
      response.status === 403 &&
      response.body &&
      response.body.data &&
      response.body.data.reason === "DISABLED"
    );
  }

  /**
   * For an importer plugin: ask the backend what the import would bring over
   * (site/import/{platform}/inspect) and show it, with Import and Cancel.
   * Core importers, importers that do not count ahead and backends without
   * the inspect route go straight on to the import.
   * @param {Object} registry MicroFrontendRegistry
   * @param {Object} template the import entry (plugin, platform)
   * @param {FormData|Object} payload what the import itself is sent
   * @param {string} fileName the uploaded file's name, if any
   * @returns {Promise<boolean|string[]>} false when the person cancelled or
   *   the source can't be read, the kinds to bring over when they left some
   *   out, else true
   */
  async _confirmImportSummary(registry, template, payload, fileName) {
    if (!template || !template.plugin || !template.platform) {
      return true;
    }
    store.setProcessingVisual();
    let response = null;
    try {
      response = await registry.call("@system/siteImportInspect", payload);
    } catch {
      response = null;
    }
    store.clearProcessingVisual();
    const data = response && response.data ? response.data : null;
    if (response && response.status === 422 && data && data.error) {
      // the importer can't read this source: say why now, not after a second wait
      if (store && store.appEl && store.appEl.playSound) {
        store.appEl.playSound("error");
      }
      if (store && store.toast) {
        store.toast(String(data.error), 5000);
      }
      return false;
    }
    if (
      !response ||
      response.status !== 200 ||
      !data ||
      data.counted !== true
    ) {
      return true;
    }
    return showImportSummary({
      summary: data,
      fileName: fileName,
      labels: {
        title: this.t.beforeYouImport,
        intro: this.t.importSummaryIntro,
        counts: this.t.whatComesOver,
        pages: this.t.pagesItWillMake,
        choose: this.t.chooseWhatComesOver,
        allPages: this.t.allPagesInTheSource,
        chooseOne: this.t.chooseAtLeastOne,
        kindCount: this.t.importKindCount,
        leftOut: this.t.leftOutOrNotConverted,
        cancel: this.t.cancel,
        import: this.t.import,
      },
      kindNames: {
        pages: this.t.importKindPages,
        posts: this.t.importKindPosts,
        syllabus: this.t.importKindSyllabus,
        page: this.t.importKindPage,
        assignment: this.t.importKindAssignment,
        discussion: this.t.importKindDiscussion,
        quiz: this.t.importKindQuiz,
        link: this.t.importKindLink,
        files: this.t.importKindFiles,
      },
    });
  }

  _ensureFocusAfterDialog() {
    let active = globalThis.document.activeElement;
    while (active && active.shadowRoot && active.shadowRoot.activeElement) {
      active = active.shadowRoot.activeElement;
    }
    if (active && active !== globalThis.document.body) {
      return;
    }
    const root = this.shadowRoot;
    if (!root) {
      return;
    }
    const results = root.querySelector("app-hax-search-results");
    const firstSite =
      results && results.shadowRoot
        ? results.shadowRoot.querySelector("app-hax-site-bar")
        : null;
    const siteButton =
      firstSite && firstSite.shadowRoot
        ? firstSite.shadowRoot.querySelector("a, button")
        : null;
    const target =
      siteButton || root.querySelector("simple-fields-field, input, button");
    if (target && typeof target.focus === "function") {
      target.focus({ preventScroll: true });
    }
  }

  handleModalClosed(event) {
    // the opener was re-rendered while the dialog was open: focus the card
    // the dialog was for instead (WCAG 2.4.3)
    const back = event && event.detail ? event.detail.returnFocus : null;
    const cardIndex = this.selectedCardIndex;
    if ((!back || !back.isConnected) && cardIndex !== null) {
      this.updateComplete.then(() =>
        requestAnimationFrame(() =>
          requestAnimationFrame(() => {
            const card =
              this.shadowRoot &&
              this.shadowRoot.querySelector(
                `app-hax-use-case[data-item-index="${cardIndex}"]`,
              );
            const target =
              card && card.shadowRoot
                ? card.shadowRoot.querySelector("button")
                : null;
            if (target) {
              target.focus({ preventScroll: true });
            }
          }),
        ),
      );
    }
    // whatever happened above, focus never ends up on the page itself: the
    // newest site (a site was just made) or the search field takes it
    setTimeout(() => this._ensureFocusAfterDialog(), 250);
    // the card stays marked only while its dialog is open, whether the
    // dialog was cancelled or the site was created and the person stayed
    if (
      this.selectedCardIndex !== null &&
      this.filteredItems[this.selectedCardIndex]
    ) {
      this.filteredItems[this.selectedCardIndex].isSelected = false;
      this.filteredItems[this.selectedCardIndex].showContinue = false;
    }
    this.selectedCardIndex = null;
    this.requestUpdate();
  }
}
customElements.define("app-hax-use-case-filter", AppHaxUseCaseFilter);
