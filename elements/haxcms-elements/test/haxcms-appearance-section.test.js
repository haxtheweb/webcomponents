import { fixture, expect, html, oneEvent, waitUntil } from "@open-wc/testing";
import { store } from "../lib/core/haxcms-site-store.js";
import "../lib/core/admin/haxcms-site-admin.js";
import "../lib/core/haxcms-appearance-admin-dialog.js";

function makeManifest() {
  return {
    id: "appearance-site",
    title: "Appearance Site",
    metadata: {
      site: { name: "appearance-site", lang: "en" },
      platform: {},
      theme: {
        element: "clean-one",
        variables: {
          image: "files/banner.jpg",
          imageAlt: "A banner",
          imageLink: "",
          icon: "icons:face",
          cssVariable: "--simple-colors-default-theme-blue-7",
          palette: "2",
        },
        regions: {
          header: ["item-2"],
          sidebarFirst: null,
          sidebarSecond: null,
          contentTop: null,
          contentBottom: null,
          footerPrimary: [{ node: "item-1" }],
          footerSecondary: null,
        },
      },
    },
    items: [
      {
        id: "item-1",
        title: "Welcome",
        slug: "welcome",
        location: "pages/welcome/index.html",
        order: 0,
        parent: null,
        indent: 0,
        metadata: {},
      },
      {
        id: "item-2",
        title: "Unit 1",
        slug: "unit-1",
        location: "pages/unit-1/index.html",
        order: 1,
        parent: null,
        indent: 0,
        metadata: {},
      },
    ],
  };
}

// what the Save tap sent for makeManifest() before the shell existed
// (captured from the pre-change element)
const BASELINE_PAYLOAD = {
  site: { name: "appearance-site" },
  manifest: {
    theme: {
      "manifest-metadata-theme-element": "clean-one",
      "manifest-metadata-theme-variables-palette": "2",
      "manifest-metadata-theme-variables-cssVariable": "blue",
      "manifest-metadata-theme-variables-image": "files/banner.jpg",
      "manifest-metadata-theme-variables-imageAlt": "A banner",
      "manifest-metadata-theme-variables-imageLink": "",
      "manifest-metadata-theme-variables-icon": "icons:face",
    },
  },
};

let savedManifest;
let savedSound;

async function settle(el) {
  // refreshFromManifest holds a value-change lock until the next tick
  await new Promise((r) => setTimeout(r, 10));
  await el.updateComplete;
}

/** the simple-fields that renders a field, wherever the element puts it */
function fieldsFor(el, key) {
  return [...el.shadowRoot.querySelectorAll("simple-fields")].find(
    (sf) => sf.value && Object.prototype.hasOwnProperty.call(sf.value, key),
  );
}

/** the accent color's HAX UI select */
function accentSelect(el) {
  return el.shadowRoot.querySelector(
    'select[name="manifest-metadata-theme-variables-cssVariable"]',
  );
}

/** change a field the way simple-fields reports an edit */
function setField(el, key, value) {
  const sf = fieldsFor(el, key);
  if (!sf && key === "manifest-metadata-theme-variables-cssVariable") {
    // the accent is a select of accent names; pick it like a person does
    const select = accentSelect(el);
    select.value = String(value)
      .replace("--simple-colors-default-theme-", "")
      .replace(/-7$/, "");
    select.dispatchEvent(new Event("change"));
    return;
  }
  // simple-fields reports its whole current value, edits included
  const current = sf.__testValue || sf.value;
  const next = Object.assign({}, JSON.parse(JSON.stringify(current)), {
    [key]: value,
  });
  sf.__testValue = next;
  sf.dispatchEvent(
    new CustomEvent("value-changed", { detail: { value: next } }),
  );
}

/** fire the section's save, today's Save tap or the shell's save() */
function triggerSave(el) {
  if (typeof el.save === "function") {
    return el.save();
  }
  return el._saveAppearanceSettingsTap();
}

async function appearance(attrs = {}) {
  const el = document.createElement("haxcms-appearance-admin-dialog");
  Object.assign(el, attrs);
  const host = await fixture(html`<div></div>`);
  host.appendChild(el);
  await settle(el);
  return el;
}

describe("haxcms-appearance-admin-dialog", () => {
  beforeEach(() => {
    savedManifest = store.manifest;
    savedSound = store.playSound;
    store.playSound = () => {};
    store.manifest = makeManifest();
  });
  afterEach(() => {
    store.manifest = savedManifest;
    store.playSound = savedSound;
  });

  describe("palettes a theme supports", () => {
    const PALETTE = "manifest-metadata-theme-variables-palette";
    const THEME = "manifest-metadata-theme-element";
    async function withRegistry() {
      const el = await appearance({ inShell: true });
      el.__themesRegistry = {
        "clean-one": { element: "clean-one", supportedPalettes: ["4", "5"] },
        "polaris-flex-theme": { element: "polaris-flex-theme" },
      };
      return el;
    }

    it("drops a palette kept from a theme the new one does not support", async () => {
      const el = await withRegistry();
      setField(el, THEME, "polaris-flex-theme");
      await settle(el);
      setField(el, PALETTE, "2");
      await settle(el);
      setField(el, THEME, "clean-one");
      await settle(el);
      expect(el.values[PALETTE]).to.equal("");
    });

    it("keeps a palette the new theme supports", async () => {
      const el = await withRegistry();
      setField(el, THEME, "polaris-flex-theme");
      await settle(el);
      setField(el, PALETTE, "4");
      await settle(el);
      setField(el, THEME, "clean-one");
      await settle(el);
      expect(el.values[PALETTE]).to.equal("4");
    });
  });

  describe("a Kit that keeps its palette", () => {
    const PALETTE = "manifest-metadata-theme-variables-palette";
    beforeEach(() => {
      const manifest = makeManifest();
      manifest.metadata.platform = { features: { palette: false } };
      store.manifest = manifest;
    });

    it("offers no palette field, only the accent color", async () => {
      const el = await appearance({ inShell: true });
      const group = el
        ._buildAppearanceGroups(store.manifest)
        .find((g) => g.key === "palette");
      const properties = group.fields.map((f) => f.property);
      expect(properties).to.not.include(PALETTE);
      expect(properties).to.include(
        "manifest-metadata-theme-variables-cssVariable",
      );
    });

    it("keeps the Kit palette when a theme preview picks another", async () => {
      const el = await appearance({ inShell: true });
      el.applyThemePreviewSelection({
        theme: "polaris-flex-theme",
        palette: "7",
      });
      expect(el.values[PALETTE]).to.equal("2");
      expect(el.values["manifest-metadata-theme-element"]).to.equal(
        "polaris-flex-theme",
      );
    });
  });

  describe("save payload parity", () => {
    it("sends the loaded values unchanged", async () => {
      const el = await appearance({ inShell: true });
      setTimeout(() => triggerSave(el));
      const e = await oneEvent(globalThis, "haxcms-save-appearance-settings");
      expect(e.detail).to.deep.equal(BASELINE_PAYLOAD);
    });

    it("sends edited theme, palette, accent and branding", async () => {
      const el = await appearance({ inShell: true });
      setField(el, "manifest-metadata-theme-element", "polaris-flex-theme");
      setField(el, "manifest-metadata-theme-variables-palette", "5");
      setField(
        el,
        "manifest-metadata-theme-variables-cssVariable",
        "--simple-colors-default-theme-orange-7",
      );
      setField(el, "manifest-metadata-theme-variables-imageAlt", "New alt");
      setField(
        el,
        "manifest-metadata-theme-variables-imageLink",
        "https://example.com",
      );
      setField(el, "manifest-metadata-theme-variables-icon", "icons:home");
      setTimeout(() => triggerSave(el));
      const e = await oneEvent(globalThis, "haxcms-save-appearance-settings");
      const expected = JSON.parse(JSON.stringify(BASELINE_PAYLOAD));
      Object.assign(expected.manifest.theme, {
        "manifest-metadata-theme-element": "polaris-flex-theme",
        "manifest-metadata-theme-variables-palette": "5",
        "manifest-metadata-theme-variables-cssVariable": "orange",
        "manifest-metadata-theme-variables-imageAlt": "New alt",
        "manifest-metadata-theme-variables-imageLink": "https://example.com",
        "manifest-metadata-theme-variables-icon": "icons:home",
      });
      expect(e.detail).to.deep.equal(expected);
    });

    it("sends a theme preview selection the same way", async () => {
      const el = await appearance({ inShell: true });
      el.applyThemePreviewSelection({
        theme: "polaris-flex-theme",
        palette: "7",
      });
      setTimeout(() => triggerSave(el));
      const e = await oneEvent(globalThis, "haxcms-save-appearance-settings");
      const expected = JSON.parse(JSON.stringify(BASELINE_PAYLOAD));
      expected.manifest.theme["manifest-metadata-theme-element"] =
        "polaris-flex-theme";
      expected.manifest.theme["manifest-metadata-theme-variables-palette"] =
        "7";
      expect(e.detail).to.deep.equal(expected);
    });
  });

  describe("section state", () => {
    it("reports no changes once loaded from the manifest", async () => {
      const el = await appearance({ inShell: true });
      expect(el.changedFields).to.deep.equal([]);
      expect(el.canSave).to.equal(true);
    });

    // haxtheweb/issues#3546: after a theme save the Active flag stayed on
    // the old theme and the unsaved marks stayed lit, so picking the old
    // theme again in the same visit was not a change and saved nothing
    it("follows the manifest after a save", async () => {
      const themeField = (el) =>
        el.groups
          .find((g) => g.key === "theme")
          .fields.find(
            (f) => f.property === "manifest-metadata-theme-element",
          );
      const el = await appearance({ inShell: true });
      el.applyThemePreviewSelection({ theme: "polaris-flex-theme" });
      expect(el.changedFields).to.include("Theme");
      expect(themeField(el).activeValue).to.equal("clean-one");
      // the save lands: the manifest now holds the staged theme
      const next = makeManifest();
      next.metadata.theme.element = "polaris-flex-theme";
      store.manifest = next;
      await settle(el);
      expect(el.changedFields).to.deep.equal([]);
      expect(themeField(el).activeValue).to.equal("polaris-flex-theme");
      // so going back to the old theme is a change that can be saved
      el.applyThemePreviewSelection({ theme: "clean-one" });
      expect(el.changedFields).to.include("Theme");
      expect(
        el._buildSavePayload().manifest.theme[
          "manifest-metadata-theme-element"
        ],
      ).to.equal("clean-one");
    });

    it("keeps an unsaved edit when the manifest changes under it", async () => {
      const el = await appearance({ inShell: true });
      setField(el, "manifest-metadata-theme-variables-imageAlt", "New alt");
      const next = makeManifest();
      next.metadata.theme.variables.icon = "icons:home";
      store.manifest = next;
      await settle(el);
      expect(el.values["manifest-metadata-theme-variables-imageAlt"]).to.equal(
        "New alt",
      );
      expect(el.changedFields.length).to.equal(1);
    });

    it("counts a theme preview selection as unsaved changes", async () => {
      const el = document.createElement("haxcms-appearance-admin-dialog");
      el.inShell = true;
      const states = [];
      el.addEventListener("haxcms-admin-section-state", (e) =>
        states.push(e.detail),
      );
      // the editor's order: refresh, then the preview pick, then connect
      el.refreshFromManifest();
      el.applyThemePreviewSelection({
        theme: "polaris-flex-theme",
        palette: "7",
      });
      const last = states[states.length - 1];
      expect(last.dirty).to.equal(true);
      expect(last.changes).to.deep.equal(["Theme", "Palette"]);
      expect(last.canSave).to.equal(true);
      // connecting refreshes again and keeps the pick as a change
      const host = await fixture(html`<div></div>`);
      host.appendChild(el);
      await settle(el);
      expect(el.changedFields).to.deep.equal(["Theme", "Palette"]);
      expect(el.values["manifest-metadata-theme-element"]).to.equal(
        "polaris-flex-theme",
      );
    });

    it("reports field edits and marks the changed row", async () => {
      const el = await appearance({ inShell: true });
      setTimeout(() =>
        setField(el, "manifest-metadata-theme-variables-imageAlt", "New alt"),
      );
      const e = await oneEvent(el, "haxcms-admin-section-state");
      expect(e.detail.dirty).to.equal(true);
      expect(e.detail.changes).to.deep.equal(["Banner alt"]);
      expect(e.detail.canSave).to.equal(true);
      await el.updateComplete;
      const row = el.shadowRoot.querySelector(
        '.fr[data-field="manifest-metadata-theme-variables-imageAlt"]',
      );
      const dot = row.querySelector(".dot");
      expect(dot).to.exist;
      expect(dot.getAttribute("aria-label")).to.contain("changed");
      expect(el.shadowRoot.querySelectorAll(".fr .dot").length).to.equal(1);
    });

    it("has no region pickers: regions are Appearance › Regions", async () => {
      const el = await appearance({ inShell: true });
      expect(el.groups.map((g) => g.key)).to.deep.equal([
        "theme",
        "palette",
        "branding",
      ]);
      expect(el.shadowRoot.querySelector('[data-group="regions"]')).to.equal(
        null,
      );
      expect(
        Object.keys(el._buildSavePayload().manifest.theme).filter((key) =>
          key.includes("-regions-"),
        ),
      ).to.deep.equal([]);
    });

    it("discard restores the manifest values and drops the preview pick", async () => {
      const el = await appearance({ inShell: true });
      el.applyThemePreviewSelection({ theme: "polaris-flex-theme" });
      await settle(el);
      setField(el, "manifest-metadata-theme-variables-icon", "icons:home");
      expect(el.changedFields.length).to.equal(2);
      setTimeout(() => el.discard());
      const e = await oneEvent(el, "haxcms-admin-section-state");
      expect(e.detail.dirty).to.equal(false);
      expect(el.values["manifest-metadata-theme-element"]).to.equal(
        "clean-one",
      );
      expect(el.values["manifest-metadata-theme-variables-icon"]).to.equal(
        "icons:face",
      );
      // a later refresh does not bring the preview pick back
      el.refreshFromManifest();
      expect(el.changedFields).to.deep.equal([]);
    });

    it("cannot save without settings", async () => {
      store.manifest = { title: "x" };
      const el = await appearance({ inShell: true });
      expect(el.canSave).to.equal(false);
      expect(el.save()).to.equal(false);
    });
  });

  describe("in the one admin dialog", () => {
    it("drops its own title and buttons and offers Theme Preview in the header", async () => {
      const el = await appearance({ inShell: true });
      expect(el.shadowRoot.querySelector(".intro")).to.not.exist;
      expect(el.shadowRoot.querySelector(".actions")).to.not.exist;
      setTimeout(() => el._emitState());
      const e = await oneEvent(el, "haxcms-admin-section-state");
      expect(e.detail.headerActions).to.deep.equal([
        {
          id: "themePreview",
          label: "Theme Preview",
          icon: "hax:admin-preview",
          disabled: false,
        },
      ]);
    });

    it("does not close the modal after saving", async () => {
      const el = await appearance({ inShell: true });
      let hides = 0;
      const countHide = () => hides++;
      globalThis.addEventListener("simple-modal-hide", countHide);
      expect(el.save()).to.equal(true);
      await new Promise((r) => setTimeout(r, 20));
      globalThis.removeEventListener("simple-modal-hide", countHide);
      expect(hides).to.equal(0);
    });

    it("lights up Save for a theme preview selection", async () => {
      const shell = await fixture(
        html`<haxcms-site-admin
          style="--simple-modal-height: 720px"
        ></haxcms-site-admin>`,
      );
      shell.allowRoute = () => true;
      shell.configureSection = (route, el) => {
        el.refreshFromManifest();
        el.applyThemePreviewSelection({
          theme: "polaris-flex-theme",
          palette: "7",
        });
      };
      shell.route = "appearance";
      await waitUntil(() => shell._sectionEl, "section element created");
      await settle(shell._sectionEl);
      await shell.updateComplete;
      const save = shell.shadowRoot.querySelector(".ftr .save");
      expect(save.disabled).to.equal(false);
      expect(shell.hasUnsavedChanges).to.equal(true);
      expect(shell.shadowRoot.querySelector(".ftr .st").textContent).to.contain(
        "2 unsaved changes",
      );
      setTimeout(() => save.click());
      const e = await oneEvent(globalThis, "haxcms-save-appearance-settings");
      expect(
        e.detail.manifest.theme["manifest-metadata-theme-element"],
      ).to.equal("polaris-flex-theme");
    });

    it("opens the theme preview right away when nothing is unsaved", async () => {
      const shell = await fixture(
        html`<haxcms-site-admin></haxcms-site-admin>`,
      );
      shell.allowRoute = () => true;
      shell.configureSection = (route, el) => el.refreshFromManifest();
      shell.route = "appearance";
      await waitUntil(() => shell._sectionEl, "section element created");
      await settle(shell._sectionEl);
      setTimeout(() => shell._sectionEl.runHeaderAction("themePreview"));
      const e = await oneEvent(globalThis, "haxcms-open-theme-preview-program");
      expect(e.detail).to.deep.equal({ source: "appearance-admin-dialog" });
    });

    it("asks before leaving for the theme preview with unsaved changes", async () => {
      const shell = await fixture(
        html`<haxcms-site-admin></haxcms-site-admin>`,
      );
      shell.allowRoute = () => true;
      shell.configureSection = (route, el) => el.refreshFromManifest();
      shell.route = "appearance";
      await waitUntil(() => shell._sectionEl, "section element created");
      const el = shell._sectionEl;
      await settle(el);
      setField(el, "manifest-metadata-theme-variables-icon", "icons:home");
      await shell.updateComplete;
      let opened = false;
      const onOpen = () => {
        opened = true;
      };
      globalThis.addEventListener("haxcms-open-theme-preview-program", onOpen);
      el.runHeaderAction("themePreview");
      await shell.updateComplete;
      await new Promise((r) => setTimeout(r, 20));
      expect(opened).to.equal(false);
      expect(shell.shadowRoot.querySelector('[role="alertdialog"]')).to.exist;
      shell.shadowRoot.querySelector(".leave .discard-leave").click();
      await new Promise((r) => setTimeout(r, 20));
      globalThis.removeEventListener(
        "haxcms-open-theme-preview-program",
        onOpen,
      );
      expect(opened).to.equal(true);
      expect(el.changedFields).to.deep.equal([]);
    });
  });

  describe("standalone (not in the shell)", () => {
    it("keeps its title, Theme Preview and Save, and closes after saving", async () => {
      const el = await appearance();
      expect(el.shadowRoot.querySelector(".intro h2").textContent).to.contain(
        "Appearance",
      );
      const buttons = el.shadowRoot.querySelectorAll(".actions button");
      expect(buttons.length).to.equal(2);
      setTimeout(() => buttons[1].click());
      const e = await oneEvent(globalThis, "haxcms-save-appearance-settings");
      expect(e.detail).to.deep.equal(BASELINE_PAYLOAD);
      await oneEvent(globalThis, "simple-modal-hide");
    });

    it("Theme Preview closes the modal and opens the preview", async () => {
      const el = await appearance();
      setTimeout(() =>
        el.shadowRoot.querySelectorAll(".actions button")[0].click(),
      );
      await oneEvent(globalThis, "simple-modal-hide");
      const e = await oneEvent(globalThis, "haxcms-open-theme-preview-program");
      expect(e.detail.source).to.equal("appearance-admin-dialog");
    });
  });

  it("passes the a11y audit with unsaved changes", async () => {
    const el = await appearance({ inShell: true });
    el.applyThemePreviewSelection({ theme: "polaris-flex-theme" });
    await el.updateComplete;
    await expect(el).shadowDom.to.be.accessible({
      // simple-fields' own inner controls are covered by its own tests
      ignoredRules: ["color-contrast"],
    });
  });

  describe("accent color select", () => {
    it("is a HAX UI select of None plus the accent names, on the saved one", async () => {
      const el = await appearance({ inShell: true });
      const select = accentSelect(el);
      expect(!!select).to.equal(true);
      expect(select.classList.contains("hax-ui-select")).to.equal(true);
      const values = [...select.options].map((o) => o.value);
      expect(values[0]).to.equal("");
      expect(values).to.include("blue");
      expect(values).to.include("deep-purple");
      expect(values).to.not.include("accent");
      expect(select.value).to.equal("blue");
      const label = el.shadowRoot.querySelector(`label[for="${select.id}"]`);
      expect(label.textContent.trim()).to.equal("Accent color");
      expect(
        [...select.options]
          .find((o) => o.value === "deep-purple")
          .textContent.trim(),
      ).to.equal("Deep purple");
    });

    it("shows the chosen color in the swatch, and none as a slash", async () => {
      const el = await appearance({ inShell: true });
      const swatch = () => el.shadowRoot.querySelector(".accent-swatch");
      expect(swatch().getAttribute("style")).to.contain(
        "--simple-colors-default-theme-blue-7",
      );
      setField(el, "manifest-metadata-theme-variables-cssVariable", "");
      await el.updateComplete;
      expect(swatch().classList.contains("none")).to.equal(true);
    });

    it("marks the field changed and saves None as an empty accent", async () => {
      const el = await appearance({ inShell: true });
      setField(el, "manifest-metadata-theme-variables-cssVariable", "");
      await el.updateComplete;
      expect(el.changedFields).to.include("Accent color");
      setTimeout(() => triggerSave(el));
      const e = await oneEvent(globalThis, "haxcms-save-appearance-settings");
      expect(
        e.detail.manifest.theme[
          "manifest-metadata-theme-variables-cssVariable"
        ],
      ).to.equal("");
    });

    it("goes back to the saved color on discard", async () => {
      const el = await appearance({ inShell: true });
      setField(el, "manifest-metadata-theme-variables-cssVariable", "red");
      await el.updateComplete;
      expect(accentSelect(el).value).to.equal("red");
      el.discard();
      await el.updateComplete;
      expect(accentSelect(el).value).to.equal("blue");
      expect(el.changedFields).to.not.include("Accent color");
    });
  });

  describe("the theme choice", () => {
    it("is the theme browser, with each theme's description and facets", async () => {
      const el = await appearance({ inShell: true });
      el.__themesRegistry = {
        "clean-one": {
          element: "clean-one",
          name: "Clean One",
          description: "Online courses and documentation.",
          category: ["Course", "Documentation"],
          layout: "Sidebar",
          acceptsDesignSystems: true,
        },
      };
      const field = el
        ._buildAppearanceGroups(store.manifest)
        .find((g) => g.key === "theme")
        .fields.find((f) => f.property === "manifest-metadata-theme-element");
      expect(field.inputMethod).to.equal("haxcms-theme-browser");
      const option = field.options.find((o) => o.value === "clean-one");
      expect(option.description).to.equal("Online courses and documentation.");
      expect(option.category).to.deep.equal(["Course", "Documentation"]);
      expect(option.layout).to.equal("Sidebar");
      expect(option.acceptsDesignSystems).to.equal(true);
    });

    it("takes what a listed theme is for from the shipped themes.json", async () => {
      const el = await appearance({ inShell: true });
      const merged = el._withShippedThemeDetails(
        {
          "clean-one": {
            element: "clean-one",
            name: "Clean One",
            screenshot: "a.jpg",
            thumbnail: "a.jpg",
          },
          "my-theme": { element: "my-theme", description: "Ours" },
        },
        {
          "clean-one": {
            description: "Online courses and documentation.",
            category: ["Course"],
            layout: "Sidebar",
            thumbnail: "b.jpg",
          },
        },
      );
      expect(merged["clean-one"].description).to.equal(
        "Online courses and documentation.",
      );
      expect(merged["clean-one"].layout).to.equal("Sidebar");
      // the backend's own screenshot and name stay
      expect(merged["clean-one"].thumbnail).to.equal("a.jpg");
      expect(merged["clean-one"].name).to.equal("Clean One");
      // a theme themes.json does not know keeps what the backend sent
      expect(merged["my-theme"].description).to.equal("Ours");
    });

    it("keeps what a backend that sends the browsing fields says", async () => {
      const el = await appearance({ inShell: true });
      const fromBackend = {
        element: "clean-one",
        description: "From the backend.",
        priority: -2,
        category: ["Course"],
        layout: "Sidebar",
        designSystem: null,
        inspiredBy: null,
        inspiredByTheme: null,
        acceptsDesignSystems: true,
      };
      const merged = el._withShippedThemeDetails(
        { "clean-one": fromBackend },
        {
          "clean-one": {
            description: "Shipped.",
            category: ["Documentation"],
            layout: "Top nav",
          },
        },
      );
      expect(merged["clean-one"]).to.deep.equal(fromBackend);
    });
  });
});
