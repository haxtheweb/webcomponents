import { fixture, expect, html, oneEvent, waitUntil } from "@open-wc/testing";
import {
  readPreference,
  clearPreference,
} from "@haxtheweb/utils/lib/user-preferences.js";
import {
  SITE_ADMIN_SECTIONS,
  SITE_ADMIN_CHILD_SECTIONS,
  SITE_ADMIN_ROUTE_CAPABILITIES,
  siteAdminRouteCapability,
  getSiteAdminSection,
  isSiteAdminShellRoute,
  resolveSiteAdminRoute,
  siteAdminRouteView,
} from "../lib/core/admin/site-admin-sections.js";
import "../lib/core/admin/haxcms-site-admin.js";
import { sitePluginsApi } from "../lib/core/utils/haxcms-site-plugins-api.js";
import "../lib/core/haxcms-site-details-dialog.js";

const MANIFEST = {
  title: "Intro to Biology",
  items: [
    { id: "item-1", title: "Welcome", parent: null },
    { id: "item-2", title: "Unit 1", parent: null },
  ],
  metadata: {
    site: {
      homePageId: "",
      settings: { sw: true, forceUpgrade: false },
    },
  },
};

// the switch _adminRouteCapability used before the registry existed
const PREVIOUS_CAPABILITIES = {
  appearance: "themeManifest",
  "theme-preview": "themeManifest",
  site: "siteManifest",
  blocks: "siteManifest",
  editor: "siteManifest",
  features: null,
  // this site's plugins (haxtheweb/issues#3506): always offered
  plugins: null,
  seo: "seoManifest",
  author: "authorManifest",
  structure: "outlineDesigner",
  "structure-import": "outlineDesigner",
  "structure-trash": "outlineDesigner",
  regions: "outlineDesigner",
  reports: "insights",
  content: null,
  views: null,
  revisions: null,
  transfer: null,
  files: "uploadMedia",
  // not in the old switch, so it fell through to the default
  about: null,
};

async function detailsInShell() {
  const shell = await fixture(
    html`<haxcms-site-admin
      style="--simple-modal-height: 720px"
    ></haxcms-site-admin>`,
  );
  shell.allowRoute = () => true;
  shell.route = "site";
  await waitUntil(() => shell._sectionEl, "section element created");
  await shell.updateComplete;
  const details = shell._sectionEl;
  await details.updateComplete;
  // replace whatever the store autorun loaded with a known manifest
  details.refreshFromManifest(JSON.parse(JSON.stringify(MANIFEST)));
  await details.updateComplete;
  await shell.updateComplete;
  return { shell, details };
}

const saveButton = (shell) => shell.shadowRoot.querySelector(".ftr .save");
const statusText = (shell) =>
  shell.shadowRoot.querySelector(".ftr .st").textContent.replace(/\s+/g, " ");

describe("site admin section registry", () => {
  it("orders sections like other CMS admin menus", () => {
    // Dashboard first, then content (with Structure, Page history and
    // Trash), media, look; settings and tools under Advanced; help last
    expect(
      SITE_ADMIN_SECTIONS.filter((s) => s.group === "primary").map(
        (s) => s.route,
      ),
    ).to.deep.equal(["reports", "content", "files", "appearance"]);
    expect(
      SITE_ADMIN_SECTIONS.filter((s) => s.group === "advanced").map(
        (s) => s.route,
      ),
    ).to.deep.equal(["features", "plugins", "site", "views", "transfer"]);
    expect(
      SITE_ADMIN_SECTIONS.filter((s) => s.group === "help").map((s) => s.route),
    ).to.deep.equal(["about"]);
  });

  it("maps every route to the same capability as before", () => {
    Object.keys(PREVIOUS_CAPABILITIES).forEach((route) => {
      expect(siteAdminRouteCapability(route), route).to.equal(
        PREVIOUS_CAPABILITIES[route],
      );
    });
    // plus the Reports screens, each gated like Reports
    const reportScreens = [
      "reports-accessibility",
      "reports-content",
      "reports-links",
      "reports-media",
      "reports-instructional",
      "reports-learning",
      "reports-cadence",
      "reports-freshness",
      "reports-metadata",
      "reports-components",
    ];
    reportScreens.forEach((route) => {
      expect(siteAdminRouteCapability(route), route).to.equal("insights");
    });
    expect(Object.keys(SITE_ADMIN_ROUTE_CAPABILITIES).sort()).to.deep.equal(
      Object.keys(PREVIOUS_CAPABILITIES).concat(reportScreens).sort(),
    );
    expect(siteAdminRouteCapability("nonexistent")).to.equal(null);
    expect(siteAdminRouteCapability("")).to.equal(null);
    expect(siteAdminRouteCapability(undefined)).to.equal(null);
  });

  it("puts every section in the shell", () => {
    expect(isSiteAdminShellRoute("admin")).to.equal(true);
    SITE_ADMIN_SECTIONS.forEach((s) => {
      expect(isSiteAdminShellRoute(s.route), s.route).to.equal(true);
      expect(s.tag, s.route).to.be.a("string");
      expect(s.load, s.route).to.be.a("function");
      expect(["form", "selection", "none"], s.route).to.include(s.footer);
    });
    // Structure is a part of Content with its own screen: outline-designer
    // scrolls inside itself and Save is in the bar
    const structure = resolveSiteAdminRoute("structure");
    expect(structure.section.route).to.equal("content");
    expect(siteAdminRouteView(structure).tag).to.equal(
      "haxcms-outline-editor-dialog",
    );
    expect(siteAdminRouteView(structure).footer).to.equal("form");
    expect(siteAdminRouteView(structure).fill).to.equal(true);
    expect(siteAdminRouteCapability("structure")).to.equal("outlineDesigner");
    // Trash is a part of Content too, gated with Structure
    expect(resolveSiteAdminRoute("structure-trash").section.route).to.equal(
      "content",
    );
    expect(siteAdminRouteCapability("structure-trash")).to.equal(
      "outlineDesigner",
    );
    // Blocks and Toolbar sit under Features, SEO under Details, each with
    // its own screen and gate
    [
      ["blocks", "features", "haxcms-allowed-blocks-ui", "siteManifest"],
      [
        "editor",
        "features",
        "haxcms-editor-settings-dialog-ui",
        "siteManifest",
      ],
      ["seo", "site", "haxcms-seo-admin-dialog", "seoManifest"],
    ].forEach(([route, parent, tag, capability]) => {
      const resolved = resolveSiteAdminRoute(route);
      expect(resolved.section.route, route).to.equal(parent);
      expect(siteAdminRouteView(resolved).tag, route).to.equal(tag);
      expect(siteAdminRouteView(resolved).footer, route).to.equal("form");
      expect(siteAdminRouteCapability(route), route).to.equal(capability);
    });
    expect(resolveSiteAdminRoute("editor").labelKey).to.equal("toolbar");
    // child and non-launcher routes keep their own openers
    expect(isSiteAdminShellRoute("theme-preview")).to.equal(false);
    // Structure's import step is a screen of Structure the rail does not list
    expect(isSiteAdminShellRoute("structure-import")).to.equal(true);
    const importStep = resolveSiteAdminRoute("structure-import");
    expect(importStep.section.route).to.equal("content");
    expect(siteAdminRouteView(importStep).tag).to.equal(
      "haxcms-outline-import-dialog",
    );
    expect(siteAdminRouteView(importStep).footer).to.equal("form");
    // Page history is a part of Content with its own screen
    expect(isSiteAdminShellRoute("revisions")).to.equal(true);
    const history = resolveSiteAdminRoute("revisions");
    expect(history.section.route).to.equal("content");
    expect(siteAdminRouteView(history).tag).to.equal(
      "haxcms-page-revisions-dialog",
    );
    expect(siteAdminRouteView(history).fill).to.equal(true);
    expect(siteAdminRouteView(resolveSiteAdminRoute("content")).tag).to.equal(
      "haxcms-content-admin-dialog",
    );
    expect(siteAdminRouteCapability("revisions")).to.equal(null);
  });

  it("form sections are the ones that save settings", () => {
    const forms = SITE_ADMIN_SECTIONS.filter((s) => s.footer === "form").map(
      (s) => s.route,
    );
    expect(forms).to.deep.equal(["appearance", "features", "site"]);
    expect(getSiteAdminSection("files").footer).to.equal("selection");
    expect(getSiteAdminSection("content").footer).to.equal("selection");
    expect(getSiteAdminSection("views").footer).to.equal("selection");
  });

  it("renders Author as SEO's page, a hidden part of Details", () => {
    expect(isSiteAdminShellRoute("author")).to.equal(true);
    const resolved = resolveSiteAdminRoute("author");
    expect(resolved.section.route).to.equal("site");
    expect(resolved.labelKey).to.equal("author");
    expect(siteAdminRouteView(resolved).tag).to.equal(
      "haxcms-seo-admin-dialog",
    );
    expect(siteAdminRouteCapability("author")).to.equal("authorManifest");
    expect(resolveSiteAdminRoute("nope")).to.equal(null);
  });
});

describe("haxcms-site-admin launcher", () => {
  it("shows only the sections Features allow, in registry order", async () => {
    const shell = await fixture(html`<haxcms-site-admin></haxcms-site-admin>`);
    shell.allowRoute = (route) => route !== "files" && route !== "reports";
    await shell.updateComplete;
    const routes = [...shell.shadowRoot.querySelectorAll(".pcard, .acard")].map(
      (b) => b.getAttribute("data-route"),
    );
    // the launcher is the fallback when Reports is off; About comes last
    // Structure, Blocks, Toolbar and SEO open from their sections' parts
    expect(routes).to.deep.equal([
      "content",
      "appearance",
      "features",
      "plugins",
      "site",
      "views",
      "transfer",
      "about",
    ]);
  });

  it("asks the editor to route when a section is chosen", async () => {
    const shell = await fixture(html`<haxcms-site-admin></haxcms-site-admin>`);
    shell.allowRoute = () => true;
    await shell.updateComplete;
    setTimeout(() =>
      shell.shadowRoot.querySelector('.pcard[data-route="files"]').click(),
    );
    const e = await oneEvent(shell, "haxcms-site-admin-navigate");
    expect(e.detail.route).to.equal("files");
  });

  it("passes the a11y audit", async () => {
    const shell = await fixture(html`<haxcms-site-admin></haxcms-site-admin>`);
    shell.allowRoute = () => true;
    await shell.updateComplete;
    await expect(shell).shadowDom.to.be.accessible();
  });
});

describe("haxcms-site-details-dialog save payload", () => {
  it("fires haxcms-save-site-data with the payload both backends read", async () => {
    const el = document.createElement("haxcms-site-details-dialog");
    el.refreshFromManifest(JSON.parse(JSON.stringify(MANIFEST)));
    el._setValue("manifest-title", "  Introduction to Biology  ");
    el._setValue("manifest-metadata-site-homePageId", "item-2");
    el._setValue("manifest-metadata-site-settings-sw", false);
    el.inShell = true;
    setTimeout(() => el.save());
    const e = await oneEvent(globalThis, "haxcms-save-site-data");
    expect(e.detail).to.deep.equal({
      title: "Introduction to Biology",
      homePageId: "item-2",
      sw: false,
      forceUpgrade: false,
      pageCache: true,
      manifest: {
        site: {
          "manifest-title": "Introduction to Biology",
          "manifest-metadata-site-homePageId": "item-2",
        },
        seo: {
          "manifest-metadata-site-settings-sw": false,
          "manifest-metadata-site-settings-forceUpgrade": false,
          "manifest-metadata-site-settings-pageCache": true,
        },
      },
    });
  });

  it("turns the page cache off for this site only when asked (on unless the site says no)", async () => {
    const el = document.createElement("haxcms-site-details-dialog");
    el.refreshFromManifest(JSON.parse(JSON.stringify(MANIFEST)));
    expect(el.values["manifest-metadata-site-settings-pageCache"]).to.equal(
      true,
    );
    el._setValue("manifest-metadata-site-settings-pageCache", false);
    el.inShell = true;
    setTimeout(() => el.save());
    const e = await oneEvent(globalThis, "haxcms-save-site-data");
    expect(e.detail.pageCache).to.equal(false);
    expect(
      e.detail.manifest.seo["manifest-metadata-site-settings-pageCache"],
    ).to.equal(false);
  });

  it("will not save an empty title", () => {
    const el = document.createElement("haxcms-site-details-dialog");
    el.refreshFromManifest(JSON.parse(JSON.stringify(MANIFEST)));
    el._setValue("manifest-title", "   ");
    expect(el.canSave).to.equal(false);
    expect(el.save()).to.equal(false);
  });

  it("reports changes and discards them", async () => {
    const el = document.createElement("haxcms-site-details-dialog");
    el.refreshFromManifest(JSON.parse(JSON.stringify(MANIFEST)));
    setTimeout(() => el._setValue("manifest-title", "New title"));
    const e = await oneEvent(el, "haxcms-admin-section-state");
    expect(e.detail.dirty).to.equal(true);
    expect(e.detail.changes).to.deep.equal(["Title"]);
    expect(e.detail.canSave).to.equal(true);
    el.discard();
    expect(el.values["manifest-title"]).to.equal("Intro to Biology");
    expect(el.changedFields.length).to.equal(0);
  });
});

describe("haxcms-site-admin staged save", () => {
  it("keeps Save quiet until something changes", async () => {
    const { shell, details } = await detailsInShell();
    expect(saveButton(shell).disabled).to.equal(true);
    expect(statusText(shell)).to.contain("No unsaved changes");
    details._setValue("manifest-title", "New title");
    await shell.updateComplete;
    expect(saveButton(shell).disabled).to.equal(false);
    expect(saveButton(shell).classList.contains("primary")).to.equal(true);
    expect(statusText(shell)).to.contain("1 unsaved change");
    expect(statusText(shell)).to.contain("Title");
    expect(
      shell.shadowRoot
        .querySelector('.rail-item[data-route="site"]')
        .getAttribute("aria-current"),
    ).to.equal("page");
  });

  it("stays on the section and shows saved when the save succeeds", async () => {
    const { shell, details } = await detailsInShell();
    details._setValue("manifest-title", "New title");
    await shell.updateComplete;
    saveButton(shell).click();
    expect(shell._status).to.equal("saving");
    globalThis.dispatchEvent(
      new CustomEvent("haxcms-admin-save-result", {
        detail: { operation: "@site/updateSiteSummary", ok: true },
      }),
    );
    await shell.updateComplete;
    expect(shell._status).to.equal("saved");
    expect(shell.route).to.equal("site");
    expect(statusText(shell)).to.contain("All changes saved");
  });

  it("keeps the edits and says so when the save fails", async () => {
    const { shell, details } = await detailsInShell();
    details._setValue("manifest-title", "New title");
    await shell.updateComplete;
    saveButton(shell).click();
    globalThis.dispatchEvent(
      new CustomEvent("haxcms-admin-save-result", {
        detail: { operation: "@site/updateSiteSummary", ok: false },
      }),
    );
    await shell.updateComplete;
    expect(shell._status).to.equal("error");
    expect(details.values["manifest-title"]).to.equal("New title");
    expect(statusText(shell)).to.contain("Saving failed.");
    expect(shell.hasUnsavedChanges).to.equal(true);
  });

  it("passes the a11y audit with unsaved changes", async () => {
    const { shell, details } = await detailsInShell();
    details._setValue("manifest-title", "New title");
    await shell.updateComplete;
    await expect(shell).shadowDom.to.be.accessible();
  });
});

describe("haxcms-site-admin leaving with unsaved changes", () => {
  it("asks first, and Stay keeps the edits", async () => {
    const { shell, details } = await detailsInShell();
    details._setValue("manifest-title", "New title");
    await shell.updateComplete;
    let navigated = false;
    shell.addEventListener("haxcms-site-admin-navigate", () => {
      navigated = true;
    });
    shell.shadowRoot.querySelector('.rail-item[data-route="files"]').click();
    await shell.updateComplete;
    expect(navigated).to.equal(false);
    expect(shell.shadowRoot.querySelector('[role="alertdialog"]')).to.exist;
    shell.shadowRoot.querySelector(".leave .stay").click();
    await shell.updateComplete;
    expect(shell.shadowRoot.querySelector('[role="alertdialog"]')).to.not.exist;
    expect(details.values["manifest-title"]).to.equal("New title");
  });

  it("traps Tab in the three choices, each with its own icon and texture", async () => {
    const { shell, details } = await detailsInShell();
    details._setValue("manifest-title", "New title");
    await shell.updateComplete;
    shell.shadowRoot.querySelector('.rail-item[data-route="files"]').click();
    await shell.updateComplete;
    const acts = [...shell.shadowRoot.querySelectorAll(".leave .acts button")];
    expect(acts.map((b) => b.className.split(" ").pop())).to.deep.equal([
      "stay",
      "discard-leave",
      "save-leave",
    ]);
    // a label, an icon and a distinct look per choice
    const icons = acts.map((b) =>
      b.querySelector("simple-icon-lite").getAttribute("icon"),
    );
    expect(new Set(icons).size).to.equal(3);
    const discard = acts[1];
    expect(discard.classList.contains("danger")).to.equal(true);
    expect(getComputedStyle(discard).backgroundImage).to.contain(
      "repeating-linear-gradient",
    );
    const tab = (shiftKey = false) =>
      shell.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "Tab",
          shiftKey,
          bubbles: true,
          composed: true,
          cancelable: true,
        }),
      );
    acts[2].focus();
    tab();
    expect(shell.shadowRoot.activeElement).to.equal(acts[0]);
    tab(true);
    expect(shell.shadowRoot.activeElement).to.equal(acts[2]);
    tab();
    tab();
    expect(shell.shadowRoot.activeElement).to.equal(acts[1]);
  });

  it("Save / Discard show their shortcuts and Ctrl+Shift+/ discards", async () => {
    const { shell, details } = await detailsInShell();
    details._setValue("manifest-title", "New title");
    await shell.updateComplete;
    const save = saveButton(shell);
    const discard = shell.shadowRoot.querySelector(".ftr .discard");
    expect(save.getAttribute("data-shortcut")).to.equal("Ctrl\u21e7S");
    expect(save.getAttribute("aria-keyshortcuts")).to.equal("Control+Shift+S");
    expect(discard.getAttribute("data-shortcut")).to.equal("Ctrl\u21e7/");
    expect(getComputedStyle(save, "::after").content).to.contain("Ctrl");
    // the label stays the button's text
    expect(save.textContent.trim()).to.equal("Save");
    shell.dispatchEvent(
      new KeyboardEvent("keydown", {
        key: "?",
        code: "Slash",
        ctrlKey: true,
        shiftKey: true,
        bubbles: true,
        composed: true,
        cancelable: true,
      }),
    );
    await shell.updateComplete;
    expect(details.values["manifest-title"]).to.equal("Intro to Biology");
    expect(shell.hasUnsavedChanges).to.equal(false);
  });

  it("plain Ctrl+S saves too, only when there is something to save", async () => {
    const { shell, details } = await detailsInShell();
    let saves = 0;
    shell._save = () => {
      saves++;
    };
    const ctrlS = () => {
      const e = new KeyboardEvent("keydown", {
        key: "s",
        ctrlKey: true,
        bubbles: true,
        composed: true,
        cancelable: true,
      });
      shell.dispatchEvent(e);
      return e;
    };
    // nothing changed: the key is left alone
    expect(ctrlS().defaultPrevented).to.equal(false);
    expect(saves).to.equal(0);
    details._setValue("manifest-title", "New title");
    await shell.updateComplete;
    // something to save: it saves and the browser's Save page never opens
    expect(ctrlS().defaultPrevented).to.equal(true);
    expect(saves).to.equal(1);
  });

  it("Discard and leave restores the values and goes", async () => {
    const { shell, details } = await detailsInShell();
    details._setValue("manifest-title", "New title");
    await shell.updateComplete;
    shell.shadowRoot.querySelector('.rail-item[data-route="files"]').click();
    await shell.updateComplete;
    setTimeout(() =>
      shell.shadowRoot.querySelector(".leave .discard-leave").click(),
    );
    const e = await oneEvent(shell, "haxcms-site-admin-navigate");
    expect(e.detail.route).to.equal("files");
    expect(details.values["manifest-title"]).to.equal("Intro to Biology");
  });

  it("Save and leave saves, then goes once the save succeeds", async () => {
    const { shell, details } = await detailsInShell();
    details._setValue("manifest-title", "New title");
    await shell.updateComplete;
    let saves = 0;
    const countSave = () => {
      saves++;
    };
    globalThis.addEventListener("haxcms-save-site-data", countSave);
    let navigated = false;
    shell.addEventListener("haxcms-site-admin-navigate", () => {
      navigated = true;
    });
    shell.shadowRoot.querySelector('.rail-item[data-route="files"]').click();
    await shell.updateComplete;
    shell.shadowRoot.querySelector(".leave .save-leave").click();
    expect(saves).to.equal(1);
    expect(navigated).to.equal(false);
    globalThis.dispatchEvent(
      new CustomEvent("haxcms-admin-save-result", { detail: { ok: true } }),
    );
    expect(navigated).to.equal(true);
    globalThis.removeEventListener("haxcms-save-site-data", countSave);
  });

  it("holds the dialog open when it is closed with unsaved changes", async () => {
    const { shell, details } = await detailsInShell();
    details._setValue("manifest-title", "New title");
    await shell.updateComplete;
    const closeRequest = new CustomEvent("simple-modal-will-close", {
      bubbles: true,
      composed: true,
      cancelable: true,
      detail: {},
    });
    globalThis.dispatchEvent(closeRequest);
    expect(closeRequest.defaultPrevented).to.equal(true);
    await shell.updateComplete;
    expect(shell.shadowRoot.querySelector('[role="alertdialog"]')).to.exist;
  });

  it("lets the dialog close when nothing is unsaved", async () => {
    const { shell } = await detailsInShell();
    const closeRequest = new CustomEvent("simple-modal-will-close", {
      bubbles: true,
      composed: true,
      cancelable: true,
      detail: {},
    });
    globalThis.dispatchEvent(closeRequest);
    expect(closeRequest.defaultPrevented).to.equal(false);
    expect(shell.requestLeave(() => {})).to.equal(true);
  });
});

/**
 * A stand-in section for shell tests, so they do not depend on what a real
 * section renders. Swapped into a registry entry and restored after.
 */
class FakeAdminSection extends HTMLElement {
  constructor() {
    super();
    this.calls = [];
  }
  emit(detail) {
    this.dispatchEvent(
      new CustomEvent("haxcms-admin-section-state", {
        bubbles: true,
        composed: true,
        detail: detail,
      }),
    );
  }
  clearSelection() {
    this.calls.push(["clear"]);
  }
  runAction(id) {
    this.calls.push(["action", id]);
  }
  runHeaderAction(id) {
    this.calls.push(["header", id]);
  }
}
if (!globalThis.customElements.get("fake-admin-section")) {
  globalThis.customElements.define("fake-admin-section", FakeAdminSection);
}

async function fakeSectionShell(route, registryRoute = route) {
  // a section, or a part with its own screen (Structure, SEO, Author)
  const child = SITE_ADMIN_CHILD_SECTIONS[registryRoute];
  const entry =
    getSiteAdminSection(registryRoute) || (child && child.view) || null;
  const original = { tag: entry.tag, load: entry.load };
  entry.tag = "fake-admin-section";
  entry.load = () => Promise.resolve();
  const configured = [];
  const shell = await fixture(
    html`<haxcms-site-admin
      style="--simple-modal-height: 720px"
    ></haxcms-site-admin>`,
  );
  shell.allowRoute = () => true;
  shell.configureSection = (r, el) => {
    configured.push([r, el.isConnected, el.inShell]);
  };
  shell.route = route;
  await waitUntil(() => shell._sectionEl, "section element created");
  await shell.updateComplete;
  const restore = () => {
    entry.tag = original.tag;
    entry.load = original.load;
  };
  return { shell, section: shell._sectionEl, configured, restore };
}

describe("haxcms-site-admin hosting", () => {
  it("configures a section before it connects", async () => {
    const { shell, section, configured, restore } =
      await fakeSectionShell("views");
    restore();
    expect(configured).to.deep.equal([["views", false, true]]);
    expect(section.parentNode).to.equal(shell);
    // Views' coming-soon actions live in a selection bar (compare as
    // booleans: a failing match on an element hangs the reporter)
    expect(!!shell.shadowRoot.querySelector(".ftr.selection")).to.equal(true);
    expect(shell.shadowRoot.querySelector(".ph h2").textContent).to.contain(
      "Views",
    );
  });

  it("renders a child route under its parent in the rail", async () => {
    const { shell, restore } = await fakeSectionShell("seo");
    restore();
    expect(shell.shadowRoot.querySelector(".ph h2").textContent).to.contain(
      "SEO",
    );
    // the section is marked as the one you are in, the child as the page
    expect(
      shell.shadowRoot
        .querySelector('.rail-row .rail-item[data-route="site"]')
        .getAttribute("aria-current"),
    ).to.equal("true");
    expect(
      shell.shadowRoot
        .querySelector('.rail-item.sub[data-route="seo"]')
        .getAttribute("aria-current"),
    ).to.equal("page");
    // Author is reached from SEO's page, not listed on its own
    expect(
      shell.shadowRoot.querySelector('.rail-item.sub[data-route="author"]'),
    ).to.equal(null);
  });

  it("drops its header for sections that draw their own", async () => {
    const entry = getSiteAdminSection("views");
    entry.header = false;
    const { shell, restore } = await fakeSectionShell("views");
    restore();
    delete entry.header;
    expect(shell.shadowRoot.querySelector(".ph")).to.equal(null);
  });

  it("rebuilds the section on reload", async () => {
    const { shell, section, configured, restore } =
      await fakeSectionShell("about");
    await shell.reload();
    restore();
    expect(configured.length).to.equal(2);
    expect(shell._sectionEl).to.not.equal(section);
    expect(section.parentNode).to.equal(null);
  });

  it("shows header actions and runs them on the section", async () => {
    const { shell, section, restore } = await fakeSectionShell("features");
    restore();
    section.emit({
      headerActions: [{ id: "skeleton", label: "Download as a Kit" }],
    });
    await shell.updateComplete;
    const button = shell.shadowRoot.querySelector(
      '.header-action[data-action="skeleton"]',
    );
    expect(button.textContent).to.contain("Download as a Kit");
    button.click();
    expect(section.calls).to.deep.equal([["header", "skeleton"]]);
    // header actions alone do not make a form section dirty
    expect(shell._status).to.equal("clean");
  });

  it("runs the selection bar through the section", async () => {
    const { shell, section, restore } = await fakeSectionShell("files");
    restore();
    const bar = () => shell.shadowRoot.querySelector(".ftr.selection");
    expect(bar().textContent).to.contain("Nothing selected");
    section.emit({
      selected: 0,
      actions: [
        { id: "move", label: "Move", icon: "hax:admin-files" },
        { id: "delete", label: "Delete", danger: true },
      ],
    });
    await shell.updateComplete;
    const move = bar().querySelector('[data-action="move"]');
    expect(move.disabled).to.equal(true);
    // Clear keeps its place with nothing selected (haxtheweb/issues#3542 F1)
    const idle = bar().querySelector(".clear");
    expect(idle.disabled).to.equal(true);
    expect(getComputedStyle(idle).visibility).to.equal("hidden");
    const before = move.getBoundingClientRect().left;
    section.emit({ selected: 3 });
    await shell.updateComplete;
    expect(move.getBoundingClientRect().left).to.equal(before);
    expect(bar().querySelector(".clear").disabled).to.equal(false);
    section.emit({ selected: 3 });
    await shell.updateComplete;
    expect(bar().textContent).to.contain("3 selected");
    expect(move.disabled).to.equal(false);
    expect(
      bar()
        .querySelector('[data-action="delete"]')
        .classList.contains("danger"),
    ).to.equal(true);
    move.click();
    bar().querySelector(".clear").click();
    expect(section.calls).to.deep.equal([["action", "move"], ["clear"]]);
    // a selection section never asks before leaving
    expect(shell.hasUnsavedChanges).to.equal(false);
    section.emit({ selected: 2, selectionText: "2 pages match" });
    await shell.updateComplete;
    expect(bar().textContent).to.contain("2 pages match");
    expect(bar().textContent).to.not.contain("2 selected");
  });
});

describe("haxcms-site-admin nested rail", () => {
  afterEach(() => {
    clearPreference("haxcms-site-admin.railGroupsOpen");
  });

  it("lists a section's parts and resolves Reports screens", () => {
    const reports = getSiteAdminSection("reports");
    // Reports itself is the overview; its screens hang under it
    expect(reports.children.map((c) => c.route)).to.deep.equal([
      "reports-accessibility",
      "reports-content",
      "reports-links",
      "reports-media",
      "reports-instructional",
      "reports-learning",
      "reports-cadence",
      "reports-freshness",
      "reports-metadata",
      "reports-components",
    ]);
    const resolved = resolveSiteAdminRoute("reports-media");
    expect(resolved.section.route).to.equal("reports");
    expect(resolved.labelKey).to.equal("reportsMedia");
    expect(isSiteAdminShellRoute("reports-media")).to.equal(true);
    // author keeps its own gate, not SEO's
    expect(siteAdminRouteCapability("author")).to.equal("authorManifest");
  });

  it("opens the current section's parts and toggles others", async () => {
    const { shell, restore } = await fakeSectionShell("about");
    restore();
    const root = shell.shadowRoot;
    expect(root.querySelector("#sub-about")).to.exist;
    expect(
      root
        .querySelector('.rail-toggle[data-route="about"]')
        .getAttribute("aria-expanded"),
    ).to.equal("true");
    expect(root.querySelector("#sub-reports")).to.equal(null);
    const toggle = root.querySelector('.rail-toggle[data-route="reports"]');
    expect(toggle.getAttribute("aria-label")).to.equal(
      "Show parts of Dashboard",
    );
    toggle.click();
    await shell.updateComplete;
    expect(
      root.querySelectorAll("#sub-reports .rail-item.sub").length,
    ).to.equal(10);
    // remembered for the next dialog
    expect(readPreference("haxcms-site-admin.railGroupsOpen")).to.include(
      "reports",
    );
    root.querySelector('.rail-toggle[data-route="reports"]').click();
    await shell.updateComplete;
    expect(root.querySelector("#sub-reports")).to.equal(null);
  });

  it("lists Structure, Page history and Trash under Content, not the import step", async () => {
    const { shell, restore } = await fakeSectionShell("structure");
    restore();
    const root = shell.shadowRoot;
    expect(root.querySelector('[data-route="structure-import"]')).to.equal(
      null,
    );
    expect(
      Array.from(root.querySelectorAll("#sub-content .rail-item.sub")).map(
        (b) => b.dataset.route,
      ),
    ).to.deep.equal(["structure", "revisions", "structure-trash"]);
    expect(
      root
        .querySelector('.rail-row .rail-item[data-route="content"]')
        .getAttribute("title"),
    ).to.not.contain("Import");
  });

  it("hides a part whose feature is off", async () => {
    const { shell, restore } = await fakeSectionShell("content");
    restore();
    shell.allowRoute = (route) => route !== "structure-trash";
    shell.requestUpdate();
    await shell.updateComplete;
    expect(
      Array.from(
        shell.shadowRoot.querySelectorAll("#sub-content .rail-item.sub"),
      ).map((b) => b.dataset.route),
    ).to.deep.equal(["structure", "revisions"]);
  });

  it("lists a section's parts in its hover text", async () => {
    const { shell, restore } = await fakeSectionShell("about");
    restore();
    const title = shell.shadowRoot
      .querySelector('.rail-row .rail-item[data-route="transfer"]')
      .getAttribute("title");
    expect(title).to.contain("Includes: Import, Export this page");
  });

  it("scrolls to a part on the open section and opens its group", async () => {
    const { shell, section, restore } = await fakeSectionShell("about");
    restore();
    section.attachShadow({ mode: "open" });
    section.shadowRoot.innerHTML = `<details data-group="shortcuts"><summary>Keys</summary><p>x</p></details>`;
    shell.shadowRoot
      .querySelector('.rail-item.sub[data-child="shortcuts"]')
      .click();
    await waitUntil(() => shell._anchor === "shortcuts", "revealed");
    expect(section.shadowRoot.querySelector("details").open).to.equal(true);
    await shell.updateComplete;
    expect(
      shell.shadowRoot
        .querySelector('.rail-item.sub[data-child="shortcuts"]')
        .getAttribute("aria-current"),
    ).to.equal("location");
  });

  it("goes to another section before scrolling to its part", async () => {
    const { shell, restore } = await fakeSectionShell("about");
    restore();
    const routes = [];
    shell.addEventListener("haxcms-site-admin-navigate", (e) =>
      routes.push(e.detail.route),
    );
    shell._toggleExpanded("transfer");
    await shell.updateComplete;
    shell.shadowRoot
      .querySelector('.rail-item.sub[data-child="export-site"]')
      .click();
    expect(routes).to.deep.equal(["transfer"]);
    expect(shell.__pendingAnchor).to.deep.equal({
      anchor: "export-site",
      key: "export-site",
    });
  });

  it("shows counts a section reports for its parts", async () => {
    const { shell, section, restore } = await fakeSectionShell("reports");
    restore();
    section.emit({
      railBadges: {
        "reports-accessibility": { badge: 31, tone: "danger" },
        "reports-media": { badge: 0, tone: "" },
      },
    });
    await shell.updateComplete;
    const badge = shell.shadowRoot.querySelector(
      '.rail-item.sub[data-route="reports-accessibility"] .rail-badge',
    );
    expect(badge.textContent.trim()).to.equal("31");
    expect(badge.getAttribute("data-tone")).to.equal("danger");
    expect(
      shell.shadowRoot.querySelector(
        '.rail-item.sub[data-route="reports-media"] .rail-badge',
      ),
    ).to.equal(null);
  });
});

describe("haxcms-site-admin help group", () => {
  it("puts About on its own at the bottom of the rail", async () => {
    const { shell, restore } = await fakeSectionShell("views");
    restore();
    const help = shell.shadowRoot.querySelector(".rail-help");
    expect(help).to.exist;
    expect(help.querySelector('.rail-item[data-route="about"]')).to.exist;
    const items = [
      ...shell.shadowRoot.querySelectorAll(".rail-row .rail-item"),
    ].map((b) => b.dataset.route);
    expect(items[0]).to.equal("reports");
    expect(items[items.length - 1]).to.equal("about");
  });
});

describe("haxcms-site-admin section parts", () => {
  it("does not repeat a section as its own first part", () => {
    SITE_ADMIN_SECTIONS.forEach((section) => {
      (section.children || []).forEach((child) => {
        expect(child.key, section.route).to.not.equal(section.route);
        expect(child.anchor || "", section.route).to.not.equal(section.route);
      });
    });
    expect(
      getSiteAdminSection("site").children.map((c) => c.key),
    ).to.deep.equal(["seo", "author", "advanced"]);
    expect(
      getSiteAdminSection("features").children.map((c) => c.key),
    ).to.deep.equal(["cms", "hax", "blocks", "toolbar"]);
    expect(
      getSiteAdminSection("content").children.map((c) => c.key),
    ).to.deep.equal(["structure", "import", "history", "trash"]);
  });

  it("calls Reports the Dashboard inside Site settings", async () => {
    // inside Site settings it is plainly this site's; the site menu outside
    // the panel keeps "Site dashboard" (haxtheweb/issues#3436)
    const { shell, restore } = await fakeSectionShell("reports");
    restore();
    expect(
      shell.shadowRoot
        .querySelector('.rail-row .rail-item[data-route="reports"] .label')
        .textContent.trim(),
    ).to.equal("Dashboard");
    expect(shell.shadowRoot.querySelector(".ph h2").textContent).to.contain(
      "Dashboard",
    );
  });
});

describe("haxcms-site-admin collapsible rail", () => {
  afterEach(() => {
    clearPreference("admin.railCollapsed");
  });

  it("collapses to icons, remembers it and opens out again", async () => {
    const { shell, restore } = await fakeSectionShell("reports");
    restore();
    shell._narrow = false;
    await shell.updateComplete;
    const root = shell.shadowRoot;
    const toggle = root.querySelector(".rail-collapse");
    expect(toggle.getAttribute("aria-expanded")).to.equal("true");
    expect(toggle.getAttribute("aria-label")).to.equal("Collapse menu");
    toggle.click();
    await shell.updateComplete;
    expect(root.querySelector(".section").classList.contains("rail-collapsed"))
      .to.be.true;
    expect(toggle.getAttribute("aria-expanded")).to.equal("false");
    expect(toggle.getAttribute("aria-label")).to.equal("Expand menu");
    expect(
      root
        .querySelector(".rail-collapse simple-icon-lite")
        .getAttribute("icon"),
    ).to.equal("hax:admin-rail-expand");
    expect(readPreference("admin.railCollapsed")).to.equal(true);
    // still every section, by icon, with its name kept for screen readers
    expect(root.querySelectorAll(".rail-row .rail-item").length).to.equal(
      shell.visibleSections.length,
    );
    expect(root.querySelector(".rail-toggle")).to.equal(null);
    // the open section's parts stay as icons
    expect(
      root.querySelectorAll("#sub-reports .rail-item.sub").length,
    ).to.equal(10);
    toggle.click();
    await shell.updateComplete;
    expect(root.querySelector(".section").classList.contains("rail-collapsed"))
      .to.be.false;
    // open is the default: nothing is kept
    expect(readPreference("admin.railCollapsed")).to.equal(null);
  });

  it("closes on Escape from Collapse menu and from the page body", async () => {
    // haxtheweb/issues#3542 E1: the rail toggle's aria-expanded kept Escape
    const { shell, restore } = await fakeSectionShell("views");
    restore();
    shell._narrow = false;
    shell._railCollapsed = false;
    await shell.updateComplete;
    let hides = 0;
    const count = () => hides++;
    globalThis.addEventListener("simple-modal-hide", count);
    try {
      const toggle = shell.shadowRoot.querySelector(".rail-collapse");
      expect(toggle.getAttribute("aria-expanded")).to.equal("true");
      toggle.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "Escape",
          bubbles: true,
          composed: true,
        }),
      );
      expect(hides).to.equal(1);
      globalThis.document.body.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "Escape",
          bubbles: true,
          composed: true,
        }),
      );
      expect(hides).to.equal(2);
    } finally {
      globalThis.removeEventListener("simple-modal-hide", count);
    }
  });

  it("names an icon in a tooltip on hover and focus while collapsed", async () => {
    const { shell, restore } = await fakeSectionShell("views");
    restore();
    shell._narrow = false;
    shell._railCollapsed = true;
    await shell.updateComplete;
    const root = shell.shadowRoot;
    const item = root.querySelector('.rail-row .rail-item[data-route="files"]');
    expect(item.getAttribute("title")).to.equal("");
    // focus the dialog gives on open (no keyboard yet): no tooltip
    item.focus();
    await shell.updateComplete;
    expect(root.querySelector(".rail-tip")).to.equal(null);
    item.blur();
    // keyboard focus names it
    shell.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Tab", bubbles: true }),
    );
    item.focus();
    await shell.updateComplete;
    expect(root.querySelector(".rail-tip").textContent.trim()).to.equal(
      "Files",
    );
    item.dispatchEvent(
      new KeyboardEvent("keydown", {
        key: "Escape",
        bubbles: true,
        composed: true,
      }),
    );
    await shell.updateComplete;
    expect(root.querySelector(".rail-tip")).to.equal(null);
    item.blur();
    item.dispatchEvent(
      new PointerEvent("pointerover", { bubbles: true, composed: true }),
    );
    await shell.updateComplete;
    expect(root.querySelector(".rail-tip").textContent.trim()).to.equal(
      "Files",
    );
    item.dispatchEvent(
      new PointerEvent("pointerout", { bubbles: true, composed: true }),
    );
    await shell.updateComplete;
    expect(root.querySelector(".rail-tip")).to.equal(null);
    // opened out, there is no tooltip: the label is on screen
    shell._railCollapsed = false;
    await shell.updateComplete;
    item.focus();
    await shell.updateComplete;
    expect(root.querySelector(".rail-tip")).to.equal(null);
  });

  it("opens over the section on a narrow screen and closes on a pick", async () => {
    const { shell, restore } = await fakeSectionShell("views");
    restore();
    shell._narrow = true;
    shell._railOpen = false;
    await shell.updateComplete;
    const root = shell.shadowRoot;
    expect(shell.railCollapsed).to.be.true;
    expect(root.querySelector(".rail-scrim")).to.equal(null);
    root.querySelector(".rail-collapse").click();
    await shell.updateComplete;
    expect(shell.railCollapsed).to.be.false;
    expect(root.querySelector(".section").classList.contains("rail-overlay")).to
      .be.true;
    // the narrow choice is not remembered as the desktop one
    expect(readPreference("admin.railCollapsed")).to.equal(null);
    root.querySelector(".rail-scrim").click();
    await shell.updateComplete;
    expect(shell.railCollapsed).to.be.true;
    root.querySelector(".rail-collapse").click();
    await shell.updateComplete;
    const routes = [];
    shell.addEventListener("haxcms-site-admin-navigate", (e) =>
      routes.push(e.detail.route),
    );
    root.querySelector('.rail-row .rail-item[data-route="files"]').click();
    await shell.updateComplete;
    expect(routes).to.deep.equal(["files"]);
    expect(shell._railOpen).to.be.false;
  });

  it("is accessible collapsed", async () => {
    const { shell, restore } = await fakeSectionShell("views");
    restore();
    shell._narrow = false;
    shell._railCollapsed = true;
    await shell.updateComplete;
    await expect(shell).shadowDom.to.be.accessible();
  });
});

describe("haxcms-site-admin Structure", () => {
  it("asks a section with its own save before leaving it", async () => {
    const { shell, section, restore } = await fakeSectionShell("structure");
    restore();
    let asked = 0;
    let answer = false;
    section.hasUnsavedChanges = true;
    section.confirmLeave = () => {
      asked++;
      return answer;
    };
    expect(shell.hasUnsavedChanges).to.be.false;
    expect(shell.needsLeaveCheck).to.be.true;
    const routes = [];
    shell.addEventListener("haxcms-site-admin-navigate", (e) =>
      routes.push(e.detail.route),
    );
    shell.shadowRoot
      .querySelector('.rail-row .rail-item[data-route="files"]')
      .click();
    expect(asked).to.equal(1);
    expect(routes).to.deep.equal([]);
    // the shell's own prompt is not used for it
    await shell.updateComplete;
    expect(shell.shadowRoot.querySelector(".leave")).to.equal(null);
    answer = true;
    shell.shadowRoot
      .querySelector('.rail-row .rail-item[data-route="files"]')
      .click();
    expect(routes).to.deep.equal(["files"]);
    // nothing unsaved: no question
    section.hasUnsavedChanges = false;
    expect(shell.needsLeaveCheck).to.be.false;
    shell.shadowRoot
      .querySelector('.rail-row .rail-item[data-route="content"]')
      .click();
    expect(asked).to.equal(2);
    expect(routes).to.deep.equal(["files", "content"]);
  });

  it("waits for a section that answers its leave check with a promise", async () => {
    const { shell, section, restore } = await fakeSectionShell("structure");
    restore();
    let answer = false;
    section.hasUnsavedChanges = true;
    section.confirmLeave = () => Promise.resolve(answer);
    const routes = [];
    shell.addEventListener("haxcms-site-admin-navigate", (e) =>
      routes.push(e.detail.route),
    );
    // Keep editing: no move
    expect(shell.requestLeave(() => routes.push("left"))).to.equal(false);
    await new Promise((r) => setTimeout(r, 0));
    expect(routes).to.deep.equal([]);
    // Discard changes: proceed runs once the answer comes back
    answer = true;
    expect(shell.requestLeave(() => routes.push("left"))).to.equal(false);
    expect(routes).to.deep.equal([]);
    await new Promise((r) => setTimeout(r, 0));
    expect(routes).to.deep.equal(["left"]);
  });

  it("folds extra bulk actions into More on a narrow screen", async () => {
    const { shell, section, restore } = await fakeSectionShell("files");
    restore();
    shell._narrow = true;
    section.emit({
      selected: 2,
      actions: [
        { id: "embed", label: "Embed in page" },
        { id: "rotate", label: "Rotate" },
        { id: "delete", label: "Delete…", danger: true },
      ],
    });
    await shell.updateComplete;
    const root = shell.shadowRoot;
    expect(
      [...root.querySelectorAll(".ftr > .bulk")].map((b) => b.dataset.action),
    ).to.deep.equal(["embed"]);
    const more = root.querySelector(".more-btn");
    expect(more.getAttribute("aria-expanded")).to.equal("false");
    more.click();
    await shell.updateComplete;
    const items = [...root.querySelectorAll(".more-menu .bulk")];
    expect(items.map((b) => b.dataset.action)).to.deep.equal([
      "rotate",
      "delete",
    ]);
    items[0].click();
    await shell.updateComplete;
    expect(section.calls).to.deep.equal([["action", "rotate"]]);
    expect(root.querySelector(".more-menu")).to.equal(null);
    // wide: every action in the bar
    shell._narrow = false;
    await shell.updateComplete;
    expect(root.querySelectorAll(".ftr > .bulk").length).to.equal(3);
  });

  it("fills the body, with a page header and a form action bar", async () => {
    const { shell, restore } = await fakeSectionShell("structure");
    restore();
    const root = shell.shadowRoot;
    expect(!!root.querySelector(".body.fill")).to.equal(true);
    expect(!!root.querySelector(".ph")).to.equal(true);
    expect(!!root.querySelector(".ftr .save")).to.equal(true);
    expect(!!root.querySelector(".ftr .discard")).to.equal(true);
  });
});

describe("haxcms-site-admin plugin screens", () => {
  const api = sitePluginsApi();
  const real = api.menuScreens;
  let list;
  beforeEach(() => {
    list = [{ plugin: "builder", label: "Builder", icon: "icons:build" }];
    api.menuScreens = async () => list;
  });
  afterEach(() => {
    api.menuScreens = real;
    api.takeShown();
  });

  async function shellOn(route, allowRoute = () => true) {
    const shell = await fixture(html`<haxcms-site-admin></haxcms-site-admin>`);
    shell.allowRoute = allowRoute;
    shell.route = route;
    await waitUntil(() => shell._pluginScreens.length);
    await shell.updateComplete;
    return shell;
  }
  const entry = (shell) =>
    shell.shadowRoot.querySelector('[data-plugin="builder"]');

  it("lists them in the launcher and opens the plugin's page", async () => {
    const shell = await shellOn("admin");
    expect(entry(shell).textContent).to.contain("Builder");
    setTimeout(() => entry(shell).click());
    const { detail } = await oneEvent(shell, "haxcms-site-admin-navigate");
    expect(detail.route).to.equal("plugins");
    expect(api.takeShown()).to.deep.equal({
      plugin: "builder",
      configure: true,
    });
    await expect(shell).to.be.accessible();
  });

  it("marks the entry, not Plugins, while its page is open; Plugins goes back to the list", async () => {
    const shell = await shellOn("plugins");
    await waitUntil(() => shell._sectionEl);
    const plugins = () =>
      shell.shadowRoot.querySelector('.rail-item[data-route="plugins"]');
    expect(plugins().getAttribute("aria-current")).to.equal("page");
    shell._sectionEl.dispatchEvent(
      new CustomEvent("haxcms-extend-page", {
        bubbles: true,
        composed: true,
        detail: { plugin: "builder" },
      }),
    );
    await shell.updateComplete;
    expect(entry(shell).getAttribute("aria-current")).to.equal("page");
    expect(plugins().getAttribute("aria-current")).to.equal("false");
    await expect(shell).to.be.accessible();
    const before = shell._sectionEl;
    plugins().click();
    await waitUntil(() => shell._sectionEl && shell._sectionEl !== before);
    await shell.updateComplete;
    expect(plugins().getAttribute("aria-current")).to.equal("page");
  });

  it("asks first when the open page has unsaved changes", async () => {
    const shell = await shellOn("plugins");
    await waitUntil(() => shell._sectionEl);
    shell._sectionEl.dispatchEvent(
      new CustomEvent("haxcms-admin-section-state", {
        detail: { dirty: true, changes: [], canSave: false },
      }),
    );
    await shell.updateComplete;
    entry(shell).click();
    await shell.updateComplete;
    expect(!!shell.shadowRoot.querySelector(".leave")).to.equal(true);
    expect(api.takeShown()).to.equal(null);
  });

  it("the views plugin's screen takes the place of core's, saved addresses included", async () => {
    const core = (shell) =>
      shell.shadowRoot.querySelector('.rail-item[data-route="views"]');
    const without = await shellOn("structure");
    expect(core(without)).to.not.equal(null);
    list = [{ plugin: "views", label: "Views", icon: "" }];
    const shell = await shellOn("structure");
    expect(core(shell)).to.equal(null);
    expect(
      shell.shadowRoot.querySelectorAll('[data-plugin="views"]'),
    ).to.have.length(1);
    let went = "";
    await fixture(
      html`<haxcms-site-admin
        route="views"
        @haxcms-site-admin-navigate="${(e) => (went = e.detail.route)}"
      ></haxcms-site-admin>`,
    );
    await waitUntil(() => went);
    expect(went).to.equal("plugins");
    expect(api.takeShown()).to.deep.equal({ plugin: "views", configure: true });
  });

  it("follows plugins being turned on or off, and hides with Plugins", async () => {
    const shell = await shellOn("admin");
    list = [];
    globalThis.dispatchEvent(new CustomEvent("haxcms-plugins-changed"));
    await waitUntil(() => !shell._pluginScreens.length);
    await shell.updateComplete;
    expect(entry(shell)).to.equal(null);
    list = [{ plugin: "builder", label: "Builder", icon: "" }];
    const held = await shellOn("admin", (route) => route !== "plugins");
    expect(entry(held)).to.equal(null);
  });
});
