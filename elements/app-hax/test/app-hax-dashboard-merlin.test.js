import { expect } from "@open-wc/testing";

// see app-hax.test.js: no demo session, so nothing reloads the page
globalThis.appSettings = {};

const { store } = await import("../lib/v2/AppHaxStore.js");
const { AppHaxUseCaseFilter } =
  await import("../lib/v2/app-hax-use-case-filter.js");
const { MicroFrontendRegistry } =
  await import("@haxtheweb/micro-frontend-registry/micro-frontend-registry.js");
const { AppHaxImportUrlDialog, askImportUrl } =
  await import("../lib/v2/app-hax-import-url-dialog.js");
const {
  siteRows,
  SITE_OPTIONS,
  fileExtension,
  dragTypeLabel,
  dragTypeMakesSite,
  isImportUrl,
  fileRows,
  goToSiteRows,
  importLabel,
  importName,
} = await import("../lib/v2/app-hax-dashboard-programs.js");
await import("../app-hax.js");
const { SuperDaemonInstance } =
  await import("@haxtheweb/super-daemon/super-daemon.js");

const DOCX =
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

function createFilter() {
  const el = new AppHaxUseCaseFilter();
  el.items = [];
  el.filteredItems = [];
  return el;
}

describe("dashboard Merlin: file types", () => {
  it("reads a file's extension", () => {
    expect(fileExtension("unit-3.outline.DOCX")).to.equal("docx");
    expect(fileExtension("README")).to.equal("");
    expect(fileExtension(null)).to.equal("");
  });

  it("names a dragged type and says if it makes a site", () => {
    expect(dragTypeLabel(DOCX)).to.equal(".docx");
    expect(dragTypeMakesSite(DOCX)).to.equal(true);
    expect(dragTypeMakesSite("application/pdf")).to.equal(true);
    expect(dragTypeMakesSite("text/html")).to.equal(true);
    expect(dragTypeMakesSite("image/png")).to.equal(false);
    expect(dragTypeMakesSite("")).to.equal(false);
  });

  it("names .odt, .md and .txt drags as site sources", () => {
    expect(dragTypeLabel("application/vnd.oasis.opendocument.text")).to.equal(
      ".odt",
    );
    expect(dragTypeLabel("text/plain")).to.equal(".txt");
    expect(
      dragTypeMakesSite("application/vnd.oasis.opendocument.text"),
    ).to.equal(true);
    expect(dragTypeMakesSite("text/markdown")).to.equal(true);
    expect(dragTypeMakesSite("text/plain")).to.equal(true);
  });

  it("only hands importers http(s) URLs", () => {
    expect(isImportUrl("https://news.example.edu")).to.equal(true);
    expect(isImportUrl(" http://example.org/x ")).to.equal(true);
    expect(isImportUrl("javascript:alert(1)")).to.equal(false);
    expect(isImportUrl("news.example.edu")).to.equal(false);
    expect(isImportUrl("")).to.equal(false);
  });
});

describe("app-hax-use-case-filter: importers for Merlin", () => {
  let el;
  beforeEach(() => {
    el = createFilter();
  });

  it("finds the file importer from a file name", () => {
    expect(el.importItemForFileName("a.docx").importType).to.equal("docx");
    expect(el.importItemForFileName("a.PDF").importType).to.equal("pdf");
    expect(el.importItemForFileName("a.pptx").importType).to.equal("pptx");
    expect(el.importItemForFileName("a.xlsx").importType).to.equal("xlsx");
    const htm = el.importItemForFileName("page.htm");
    expect(htm.importType).to.equal("html");
    expect(htm.importKind).to.equal("file");
    expect(el.importItemForFileName("map.png")).to.equal(null);
    expect(el.importItemForFileName("noextension")).to.equal(null);
  });

  it("finds the .odt, Markdown and text importers", () => {
    const odt = el.importItemForFileName("Unit 1.ODT");
    expect(odt.importType).to.equal("odt");
    expect(odt.callback).to.equal("@system/importOdt");
    expect(el.importItemForFileName("notes.md").callback).to.equal(
      "@system/importMd",
    );
    expect(el.importItemForFileName("notes.markdown").importType).to.equal(
      "md",
    );
    const txt = el.importItemForFileName("notes.txt");
    expect(txt.importType).to.equal("txt");
    expect(txt.callback).to.equal("@system/importMd");
    expect(el._fileExtensionsLabel(el.importItemFor("file", "md"))).to.equal(
      ".md, .markdown",
    );
  });

  it("finds the .odp and .ods importers", () => {
    const odp = el.importItemForFileName("deck.odp");
    expect(odp.importType).to.equal("odp");
    expect(odp.callback).to.equal("@system/importOdp");
    const ods = el.importItemForFileName("Outline.ODS");
    expect(ods.importType).to.equal("ods");
    // the spreadsheet importer reads .ods too
    expect(ods.callback).to.equal("@system/importXlsx");
    expect(
      dragTypeLabel("application/vnd.oasis.opendocument.presentation"),
    ).to.equal(".odp");
    expect(
      dragTypeMakesSite("application/vnd.oasis.opendocument.spreadsheet"),
    ).to.equal(true);
  });

  it("finds an importer by kind and type", () => {
    expect(el.importItemFor("url", "wordpress").callback).to.equal(
      "@system/wordpressToSite",
    );
    expect(el.importItemFor("url", "html").importKind).to.equal("url");
    expect(el.importItemFor("file", "html").importKind).to.equal("file");
    expect(el.importItemFor("url", "nope")).to.equal(null);
  });

  describe("processImportTemplate with a preset", () => {
    let calls;
    let originalCall;
    let modal;
    beforeEach(() => {
      calls = [];
      originalCall = MicroFrontendRegistry.call;
      MicroFrontendRegistry.call = async (name, params) => {
        calls.push({ name, params });
        return {
          status: 200,
          data: { items: [{ id: "a", title: "A" }], filename: "unit-3.docx" },
        };
      };
      modal = { openModal: () => (modal.opened = true) };
    });
    afterEach(() => {
      MicroFrontendRegistry.call = originalCall;
      store.clearProcessingVisual();
    });

    it("uses a dropped file instead of opening the picker", async () => {
      const file = new File(["x"], "unit-3.docx");
      await el.processImportTemplate(el.importItemFor("file", "docx"), modal, {
        file,
      });
      expect(calls.length).to.equal(1);
      expect(calls[0].name).to.equal("@system/importDocx");
      expect(calls[0].params.get("upload")).to.equal(file);
      expect(modal.opened).to.equal(true);
      expect(modal.siteName).to.equal("unit 3");
    });

    it("sends a dropped .odt to the ODT importer", async () => {
      const file = new File(["x"], "unit-3.odt");
      await el.processImportTemplate(el.importItemFor("file", "odt"), modal, {
        file,
      });
      expect(calls.length).to.equal(1);
      expect(calls[0].name).to.equal("@system/importOdt");
      expect(calls[0].params.get("upload")).to.equal(file);
      expect(calls[0].params.get("method")).to.equal("site");
      expect(modal.opened).to.equal(true);
    });

    it("uses a URL typed in Merlin instead of prompting", async () => {
      const item = el.importItemFor("url", "wordpress");
      await el.processImportTemplate(item, modal, {
        url: "https://news.example.edu",
      });
      expect(calls.length).to.equal(1);
      expect(calls[0].name).to.equal("@system/wordpressToSite");
      expect(calls[0].params[item.param || "repoUrl"]).to.equal(
        "https://news.example.edu",
      );
    });
  });
});

describe("app-hax: Merlin in the dashboard bar", () => {
  let el;
  beforeEach(async () => {
    el = document.createElement("app-hax");
    document.body.appendChild(el);
    await el.updateComplete;
  });
  afterEach(() => {
    el.remove();
  });

  it("puts app-header-pre after the character, and the status bell then app-header-post before the HAX mark", () => {
    const left = el.shadowRoot.querySelector(".left-group");
    const leftOrder = Array.from(left.children).map(
      (n) => n.getAttribute("name") || n.localName,
    );
    expect(leftOrder.indexOf("app-hax-user-menu")).to.be.lessThan(
      leftOrder.indexOf("app-header-pre"),
    );
    const right = el.shadowRoot.querySelector(".right-group");
    const rightOrder = Array.from(right.children).map(
      (n) => n.getAttribute("name") || n.className || n.localName,
    );
    expect(rightOrder).to.deep.equal([
      "app-hax-attention",
      "app-header-post",
      "haxLogo",
    ]);
  });

  it("names the HAX mark as an image, never a tab stop (#3542 I10)", () => {
    const logo = el.shadowRoot.querySelector("#hlogo");
    expect(logo.getAttribute("role")).to.equal("img");
    expect(logo.getAttribute("aria-label")).to.equal("HAX Future Traveler");
    expect(logo.hasAttribute("aria-hidden")).to.equal(false);
    expect(logo.hasAttribute("tabindex")).to.equal(false);
  });

  it("lists the dashboard operations before Community, with no Editor group", () => {
    const options = SuperDaemonInstance.allItems;
    const community = options.filter((o) => o.path.indexOf("Community/") === 0);
    expect(community.length).to.be.greaterThan(0);
    expect(
      options.some((o) => (o.path || "").indexOf("HAX/community") === 0),
    ).to.equal(false);
    expect(
      options.some((o) =>
        /pedagogy|Teaching Excellence/.test(`${o.path} ${o.title}`),
      ),
    ).to.equal(false);
    community.forEach((o) => expect(o.priority).to.be.greaterThan(0));
    // the site operations are commands too, so / Commands is never empty
    const copy = options.find((o) => o.path === "Sites/Copy a site");
    expect(copy.context).to.include("/");
    expect(copy.priority).to.be.lessThan(0);
  });

  it("runs the getting started tour from Search and commands, any time", async () => {
    const tour = SuperDaemonInstance.allItems.find(
      (o) => o.path === "Dashboard/Getting started tour",
    );
    expect(tour.title).to.equal("Getting started tour");
    expect(tour.context).to.include("*");
    expect(tour.value.method).to.equal("openGettingStarted");
    const opened = await el.openGettingStarted(true);
    try {
      expect(opened.open).to.equal(true);
      expect(opened.getRootNode()).to.equal(el.shadowRoot);
    } finally {
      opened.closeTour();
    }
  });

  it("puts Merlin's field where the title was", () => {
    const center = el.shadowRoot.querySelector('[slot="center"]');
    expect(center.querySelector("super-daemon-search#merlinsearch")).to.exist;
    expect(center.querySelector("a")).to.equal(null);
  });

  it("says what a drop will do while a file is dragged", async () => {
    expect(el._merlinPlaceholder()).to.equal("Search or drop a file");
    el.fileDragActive = true;
    el.fileDragType = DOCX;
    expect(el._merlinPlaceholder()).to.equal("Drop .docx to make a site");
    await el.updateComplete;
    const veil = el.shadowRoot.querySelector(".file-drop-veil");
    expect(veil).to.exist;
    expect(veil.textContent).to.contain(
      "Drop to make a site from this .docx file",
    );
    el.fileDragType = "image/png";
    expect(el._merlinPlaceholder()).to.equal(
      "Drop a file to see what HAX can do with it",
    );
    el._resetFileDrag();
    await el.updateComplete;
    expect(el.shadowRoot.querySelector(".file-drop-veil")).to.equal(null);
  });

  it("gets a drop even when a later window listener stops it", async () => {
    // user-scaffold's window drop listener calls stopImmediatePropagation
    const stopper = (e) => {
      e.preventDefault();
      e.stopImmediatePropagation();
    };
    globalThis.addEventListener("drop", stopper);
    const dropped = [];
    const originalFileToSite = el.fileToSite;
    const originalAllowed = el._fileDropAllowed;
    el.fileToSite = (file) => dropped.push(file.name);
    el._fileDropAllowed = () => true;
    try {
      const dt = new DataTransfer();
      dt.items.add(new File(["x"], "unit-3.docx", { type: DOCX }));
      const target = el.shadowRoot.querySelector("main") || el;
      target.dispatchEvent(
        new DragEvent("dragenter", {
          bubbles: true,
          composed: true,
          cancelable: true,
          dataTransfer: dt,
        }),
      );
      expect(el.fileDragActive).to.equal(true);
      target.dispatchEvent(
        new DragEvent("drop", {
          bubbles: true,
          composed: true,
          cancelable: true,
          dataTransfer: dt,
        }),
      );
      expect(dropped).to.deep.equal(["unit-3.docx"]);
      expect(el.fileDragActive).to.equal(false);
    } finally {
      globalThis.removeEventListener("drop", stopper);
      el.fileToSite = originalFileToSite;
      el._fileDropAllowed = originalAllowed;
    }
  });

  it("clears the drop state when a drag stops without a drop", async () => {
    const originalAllowed = el._fileDropAllowed;
    el._fileDropAllowed = () => true;
    try {
      const dt = new DataTransfer();
      dt.items.add(new File(["x"], "unit-3.docx", { type: DOCX }));
      el.dispatchEvent(
        new DragEvent("dragenter", {
          bubbles: true,
          composed: true,
          dataTransfer: dt,
        }),
      );
      expect(el.fileDragActive).to.equal(true);
      await new Promise((r) => setTimeout(r, 1100));
      expect(el.fileDragActive).to.equal(false);
    } finally {
      el._fileDropAllowed = originalAllowed;
    }
  });

  it("offers to make a site from a file an importer takes", () => {
    const rows = fileRows(el, new File(["x"], "unit-3-outline.docx"));
    expect(rows[0].title).to.equal("Create a site from unit-3-outline.docx");
    expect(rows[0].value.method).to.equal("importFileToSite");
    expect(rows[0].path).to.equal("Import/Word Doc");
    expect(rows.map((r) => r.value.method)).to.deep.equal([
      "importFileToSite",
      "chooseFileForSite",
      "showImportOptions",
    ]);
  });

  it("says when no importer takes a file, and offers the way on", () => {
    const rows = fileRows(el, new File(["x"], "campus-map.png"));
    expect(rows.map((r) => r.value.method)).to.deep.equal([
      "chooseFileForSite",
      "openImportFromUrl",
    ]);
    expect(rows[0].description).to.equal(
      "HAX can't make a site from a .png file.",
    );
  });

  it("lists sites to go to, filtered by what was typed", () => {
    const original = store.manifest;
    store.manifest = {
      items: [
        {
          title: "Lab Safety",
          slug: "/sites/lab",
          metadata: { site: { name: "lab" } },
        },
        {
          title: "Portfolio",
          slug: "/sites/port",
          metadata: { site: { name: "port" } },
        },
      ],
    };
    try {
      const rows = goToSiteRows(el, store, "lab");
      expect(rows.length).to.equal(1);
      expect(rows[0].path).to.equal("Sites/Go to/Lab Safety");
      expect(rows[0].value.args).to.deep.equal(["/sites/lab"]);
      expect(goToSiteRows(el, store, "").length).to.equal(2);
    } finally {
      store.manifest = original;
    }
  });
});

describe("app-hax-use-case-filter: the two import cards", () => {
  let el;
  beforeEach(async () => {
    el = document.createElement("app-hax-use-case-filter");
    document.body.appendChild(el);
    await el.updateComplete;
  });
  afterEach(() => el.remove());

  it("renders one file card and one URL card", async () => {
    el.filteredItems = el.getImportItems();
    el.items = el.getImportItems();
    await el.updateComplete;
    const cards = el.shadowRoot.querySelectorAll(".import-card");
    expect(cards.length).to.equal(2);
    const fileNames = Array.from(
      cards[0].querySelectorAll(".import-kind-name"),
    ).map((n) => n.textContent.trim());
    expect(fileNames).to.deep.equal([
      "Word Doc",
      "OpenDocument Text",
      "PowerPoint",
      "OpenDocument Presentation",
      "Excel",
      "OpenDocument Spreadsheet",
      "Markdown",
      "Text File",
      "PDF",
      "HTML File",
      "HAXcms site",
    ]);
    // both lists flow into two columns
    expect(cards[0].querySelector(".import-kinds.two-col")).to.exist;
    expect(cards[1].querySelector(".import-kinds.two-col")).to.exist;
    const urlNames = Array.from(
      cards[1].querySelectorAll(".import-kind-name"),
    ).map((n) => n.textContent.trim());
    expect(urlNames[0]).to.equal("WordPress Pages");
    expect(urlNames[urlNames.length - 1]).to.equal("HTML URL");
    expect(urlNames.length).to.equal(11);
    expect(
      el.shadowRoot.querySelectorAll(
        "app-hax-use-case[data-data-type='import']",
      ).length,
    ).to.equal(0);
  });

  it("shows only the card whose importers match", async () => {
    el.items = el.getImportItems();
    await el.updateComplete;
    el.filteredItems = el
      .getImportItems()
      .filter((i) => i.importKind === "url");
    await el.updateComplete;
    const cards = el.shadowRoot.querySelectorAll(".import-card");
    expect(cards.length).to.equal(1);
    expect(cards[0].querySelector("h4").textContent).to.equal("From a URL");
  });

  it("says when no importer takes a picked file", async () => {
    const toasts = [];
    const originalToast = store.toast;
    store.toast = (msg) => toasts.push(msg);
    let started = 0;
    el.startImport = async () => (started += 1);
    try {
      await el.importFile(new File(["x"], "campus-map.png"));
      expect(started).to.equal(0);
      expect(toasts[0]).to.contain("HAX can't make a site from a .png file.");
      await el.importFile(new File(["x"], "notes.docx"));
      expect(started).to.equal(1);
    } finally {
      store.toast = originalToast;
    }
  });

  it("runs the importer for the kind of site picked in the URL dialog", async () => {
    const started = [];
    el.startImport = async (item, preset) =>
      started.push([item.importType, preset.url]);
    const pending = el.importFromUrl();
    await new Promise((r) => setTimeout(r, 0));
    const dialog = document.querySelector("app-hax-import-url-dialog");
    await dialog.updateComplete;
    expect(dialog.kinds.length).to.equal(11);
    dialog.url = "https://news.example.edu";
    dialog.importType = "drupal";
    await dialog.updateComplete;
    dialog._continue();
    await pending;
    expect(started).to.deep.equal([["drupal", "https://news.example.edu"]]);
    expect(document.querySelector("app-hax-import-url-dialog")).to.equal(null);
  });

  // haxcms-browser ?remix= hands people ?import-url=&import-type=
  it("an import link opens the URL dialog filled in and waits for the person", async () => {
    const started = [];
    el.startImport = async (item, preset) =>
      started.push([item.importType, preset.url]);
    const before = globalThis.location.href;
    const link = new URL(before);
    link.searchParams.set("import-url", "https://lab.hax.cloud/");
    link.searchParams.set("import-type", "haxcms");
    link.searchParams.set("keep", "1");
    globalThis.history.replaceState(null, "", link.href);
    try {
      const taken = el._takeImportLinkFromUrl();
      expect(taken).to.deep.equal({
        url: "https://lab.hax.cloud/",
        importType: "haxcms",
      });
      // read once: the address no longer carries it, other params stay
      const after = new URL(globalThis.location.href);
      expect(after.searchParams.has("import-url")).to.equal(false);
      expect(after.searchParams.has("import-type")).to.equal(false);
      expect(after.searchParams.get("keep")).to.equal("1");
      const pending = el.importFromUrl(taken.url, taken.importType);
      await new Promise((r) => setTimeout(r, 0));
      const dialog = document.querySelector("app-hax-import-url-dialog");
      await dialog.updateComplete;
      expect(dialog.url).to.equal("https://lab.hax.cloud/");
      expect(dialog.importType).to.equal("haxcms");
      // nothing has started until the person continues
      expect(started).to.deep.equal([]);
      dialog._continue();
      await pending;
      expect(started).to.deep.equal([["haxcms", "https://lab.hax.cloud/"]]);
    } finally {
      globalThis.history.replaceState(null, "", before);
    }
  });

  it("an import link with a bad address or kind is dropped", () => {
    const before = globalThis.location.href;
    try {
      for (const [address, kind, expected] of [
        ["javascript:alert(1)", "haxcms", null],
        ["ftp://example.com/", "haxcms", null],
        [
          "https://example.com/",
          "not-a-kind",
          { url: "https://example.com/", importType: "" },
        ],
      ]) {
        const link = new URL(before);
        link.searchParams.set("import-url", address);
        link.searchParams.set("import-type", kind);
        globalThis.history.replaceState(null, "", link.href);
        expect(el._takeImportLinkFromUrl()).to.deep.equal(expected);
        expect(
          new URL(globalThis.location.href).searchParams.has("import-url"),
        ).to.equal(false);
      }
      globalThis.history.replaceState(null, "", before);
      expect(el._takeImportLinkFromUrl()).to.equal(null);
    } finally {
      globalThis.history.replaceState(null, "", before);
    }
  });
});

describe("app-hax-import-url-dialog", () => {
  it("continues only with an http(s) URL and a kind of site", async () => {
    const el = new AppHaxImportUrlDialog();
    el.kinds = [
      {
        importType: "wordpress",
        title: "WordPress Pages",
        icon: "hax:wordpress",
      },
    ];
    expect(el._canContinue()).to.equal(false);
    el.url = "javascript:alert(1)";
    el.importType = "wordpress";
    expect(el._canContinue()).to.equal(false);
    el.url = "https://news.example.edu";
    expect(el._canContinue()).to.equal(true);
    el.importType = "";
    expect(el._canContinue()).to.equal(false);
  });

  it("askImportUrl keeps a preset kind only when it is offered", async () => {
    const kinds = [
      { importType: "haxcms", title: "HAXcms", icon: "hax:hax2022" },
    ];
    for (const [preset, expected] of [
      ["haxcms", "haxcms"],
      ["drupal", ""],
      [undefined, ""],
    ]) {
      const pending = askImportUrl({
        kinds,
        url: "https://lab.hax.cloud/",
        importType: preset,
      });
      const dialog = document.querySelector("app-hax-import-url-dialog");
      expect(dialog.importType).to.equal(expected);
      await dialog.updateComplete;
      await new Promise((r) => setTimeout(r, 0));
      dialog._cancel();
      await pending;
    }
  });

  it("resolves null when cancelled", async () => {
    const el = new AppHaxImportUrlDialog();
    el.labels = { title: "Import from a URL" };
    document.body.appendChild(el);
    const pending = el.ask();
    await el.updateComplete;
    el._cancel();
    expect(await pending).to.equal(null);
  });
  // haxtheweb/issues#3364: a file type several importers take (a .zip of a
  // Hugo or Jekyll site) asks only what kind of site the file is
  it("given a file name, asks only for the kind and answers with no URL", async () => {
    const pending = askImportUrl({
      fileName: "field-notes.zip",
      kinds: [
        {
          importType: "importer-hugo",
          title: "Import from Hugo",
          icon: "icons:extension",
        },
        {
          importType: "importer-jekyll",
          title: "Import from Jekyll",
          icon: "icons:extension",
        },
      ],
      labels: { title: "Import a file", kind: "What kind of site is it?" },
    });
    const dialog = document.querySelector("app-hax-import-url-dialog");
    await dialog.updateComplete;
    const root = dialog.shadowRoot;
    expect(root.querySelector("#url")).to.equal(null);
    expect(root.querySelector(".file-name").textContent).to.include(
      "field-notes.zip",
    );
    expect(dialog._canContinue()).to.equal(false);
    const radios = root.querySelectorAll('input[name="kind"]');
    expect(radios.length).to.equal(2);
    radios[1].click();
    expect(dialog._canContinue()).to.equal(true);
    dialog._continue();
    expect(await pending).to.deep.equal({
      url: "",
      importType: "importer-jekyll",
    });
  });

  it("the URL is a simple-fields-field, read from its value-changed", async () => {
    const el = new AppHaxImportUrlDialog();
    el.kinds = [{ importType: "haxcms", title: "HAXcms", icon: "hax:hax2022" }];
    el.labels = { url: "URL" };
    document.body.appendChild(el);
    await el.updateComplete;
    const field = el.shadowRoot.querySelector("simple-fields-field#url");
    expect(field).to.not.equal(null);
    expect(field.getAttribute("type")).to.equal("url");
    field.dispatchEvent(
      new CustomEvent("value-changed", {
        detail: { value: "https://lab.hax.cloud/" },
      }),
    );
    expect(el.url).to.equal("https://lab.hax.cloud/");
    el.remove();
  });
});

describe("dashboard Merlin: site options", () => {
  let el;
  let original;
  beforeEach(async () => {
    original = store.manifest;
    store.manifest = {
      items: [
        {
          id: "s1",
          title: "Lab Safety",
          slug: "/sites/lab",
          metadata: { site: { name: "lab" } },
        },
      ],
    };
    el = document.createElement("app-hax");
    document.body.appendChild(el);
    await el.updateComplete;
  });
  afterEach(() => {
    store.manifest = original;
    el.remove();
  });

  it("covers every item of the site options menu", () => {
    expect(SITE_OPTIONS.map((o) => o[0])).to.deep.equal([
      "copy",
      "download",
      "archive",
      "address",
      "template",
      "access",
    ]);
    expect(siteRows(store, "lab").length).to.equal(1);
    expect(siteRows(store, "zzz").length).to.equal(0);
  });

  it("runs the site bar's own option code for the picked site", () => {
    const Bar = customElements.get("app-hax-site-bar");
    const calls = [];
    const saved = {};
    [
      "copySite",
      "downloadSite",
      "archiveSite",
      "changeAddress",
      "createTemplate",
    ].forEach((m) => {
      saved[m] = Bar.prototype[m];
      Bar.prototype[m] = function () {
        calls.push([m, this.siteId, this.isConnected]);
      };
    });
    try {
      el.siteOptionFromMerlin("copy", "s1");
      el.siteOptionFromMerlin("download", "s1");
      el.siteOptionFromMerlin("archive", "s1");
      el.siteOptionFromMerlin("address", "s1");
      el.siteOptionFromMerlin("template", "s1");
      el.siteOptionFromMerlin("copy", "missing");
    } finally {
      Object.keys(saved).forEach((m) => (Bar.prototype[m] = saved[m]));
    }
    expect(calls).to.deep.equal([
      ["copySite", "s1", false],
      ["downloadSite", "s1", false],
      ["archiveSite", "s1", false],
      ["changeAddress", "s1", false],
      ["createTemplate", "s1", false],
    ]);
  });

  it("closing the menu of a site bar off the page does nothing", () => {
    const bar = document.createElement("app-hax-site-bar");
    expect(() => bar.closeOptionsMenu()).not.to.throw();
    expect(() => bar.toggleOptionsMenu()).not.to.throw();
  });
});

// haxtheweb/issues#3596: "Import Import from Moodle…"
describe("importer names in Merlin", () => {
  it("says Import once", () => {
    expect(importLabel("Import {title}…", "Import from Moodle")).to.equal(
      "Import from Moodle…",
    );
    expect(importLabel("Import {title}", "Word document")).to.equal(
      "Import Word document",
    );
    expect(importLabel("Import {title}", "Important notes")).to.equal(
      "Import Important notes",
    );
    // the line under it already starts with "Import"
    expect(importName("Import from ELMS:LN")).to.equal("ELMS:LN");
    expect(importName("Word document")).to.equal("Word document");
    expect(importName("Important notes")).to.equal("Important notes");
  });
});
