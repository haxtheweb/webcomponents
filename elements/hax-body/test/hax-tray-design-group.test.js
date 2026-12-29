import { fixture, expect, html, aTimeout, waitUntil } from "@open-wc/testing";
import "../lib/hax-tray.js";
import { splitDesignSettings } from "../lib/hax-tray.js";
import { HAXStore } from "../lib/hax-store.js";
import { I18NManagerStore } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";

const field = (property, more = {}) => ({
  property,
  title: property,
  inputMethod: "textfield",
  ...more,
});
const section = (property, properties = []) => ({
  title: property,
  property,
  properties,
  hidden: properties.length === 0,
  disabled: properties.length === 0,
});
const padding = {
  attribute: "data-padding",
  title: "Padding",
  inputMethod: "textfield",
};
const ddd = (colors = [], spacing = [padding]) => ({
  inputMethod: "collapse",
  property: "ddd-styles",
  properties: [section("ddd-card", colors), section("ddd-spacing", spacing)],
});
const names = (list) => list.map((item) => item.property || item.attribute);
const colorsOf = (groups) =>
  groups.design[0].properties.find((item) => item.property === "ddd-card");

describe("splitDesignSettings", () => {
  it("moves the design system's fields into a group of their own", () => {
    const settings = {
      configure: [field("title"), ddd()],
      advanced: [field("delay")],
      developer: [field("lang")],
    };
    const before = JSON.stringify(settings);
    const groups = splitDesignSettings(settings);
    expect(names(groups.configure)).to.deep.equal(["title"]);
    expect(names(groups.design)).to.deep.equal(["ddd-styles"]);
    expect(names(groups.advanced)).to.deep.equal(["delay"]);
    expect(names(groups.developer)).to.deep.equal(["lang"]);
    // the store's schema is shared, so it stays as it was
    expect(JSON.stringify(settings)).to.equal(before);
  });

  it("puts a block's Accent color with the Colors", () => {
    const settings = {
      configure: [ddd()],
      advanced: [field("icon"), field("accentColor")],
      developer: [],
    };
    const before = JSON.stringify(settings);
    const groups = splitDesignSettings(settings);
    expect(names(groups.advanced)).to.deep.equal(["icon"]);
    expect(names(colorsOf(groups).properties)).to.deep.equal(["accentColor"]);
    expect(colorsOf(groups).hidden).to.be.false;
    expect(colorsOf(groups).disabled).to.be.false;
    expect(JSON.stringify(settings)).to.equal(before);
  });

  it("does not put two accent fields side by side", () => {
    const groups = splitDesignSettings({
      configure: [ddd([{ attribute: "data-accent", title: "Accent color" }])],
      advanced: [field("accentColor")],
      developer: [],
    });
    expect(names(groups.advanced)).to.deep.equal(["accentColor"]);
  });

  it("leaves a block without design settings alone", () => {
    const groups = splitDesignSettings({
      configure: [field("title"), ddd([], [])],
      advanced: [field("accentColor")],
      developer: [],
    });
    expect(groups.design).to.deep.equal([]);
    expect(names(groups.configure)).to.deep.equal(["title"]);
    expect(names(groups.advanced)).to.deep.equal(["accentColor"]);
  });

  it("knows another design system's section too", () => {
    const groups = splitDesignSettings({
      configure: [
        field("title"),
        {
          inputMethod: "collapse",
          property: "bootstrap-styles",
          properties: [{ title: "Text", property: "text", properties: [] }],
        },
      ],
      advanced: [],
      developer: [],
    });
    expect(names(groups.design)).to.deep.equal(["bootstrap-styles"]);
  });
});

describe("hax-tray Design group", () => {
  let tray, stored;
  const SCHEMAS = {
    "x-card": {
      gizmo: { title: "Card" },
      settings: {
        configure: [field("title"), ddd()],
        advanced: [field("accentColor"), field("delay")],
        developer: [],
      },
    },
    "x-bare": {
      gizmo: { title: "Bare" },
      settings: { configure: [ddd()], advanced: [], developer: [] },
    },
  };
  beforeEach(async () => {
    const { elementList, haxTray, activeNode, editMode } = HAXStore;
    stored = { elementList, haxTray, activeNode, editMode };
    HAXStore.elementList = structuredClone(SCHEMAS);
    tray = await fixture(html`<hax-tray></hax-tray>`);
    HAXStore.haxTray = tray;
    await tray.updateComplete;
  });
  afterEach(() => {
    tray.editMode = false;
    clearTimeout(tray.__contextPropDebounce);
    Object.assign(HAXStore, stored);
  });
  async function select(node) {
    tray.activeNode = node;
    HAXStore.activeNode = node;
    await tray.updateComplete;
    await HAXStore.refreshActiveNodeForm();
  }
  const group = (name) =>
    tray.activeSchema[0].properties.find((item) => item.property === name);

  it("sits between Configure and Advanced, with what the block has set", async () => {
    const card = await fixture(
      html`<x-card title="Hi" data-padding="m" accent-color="blue"></x-card>`,
    );
    await select(card);
    expect(names(tray.activeSchema[0].properties)).to.deep.equal([
      "configure",
      "design",
      "advanced",
      "developer",
    ]);
    expect(names(group("configure").properties)).to.deep.equal(["title"]);
    expect(group("configure").expanded).to.be.true;
    expect(group("design").expanded).to.be.false;
    expect(group("design").hidden).to.be.false;
    expect(
      tray.activeValue.settings.design["ddd-styles"]["ddd-spacing"][
        "data-padding"
      ],
    ).to.equal("m");
    expect(tray.activeValue.settings.configure.title).to.equal("Hi");
  });

  it("opens first when there is nothing to configure", async () => {
    await select(await fixture(html`<x-bare></x-bare>`));
    expect(group("configure").hidden).to.be.true;
    expect(group("design").expanded).to.be.true;
  });

  it("writes a design choice onto the block", async () => {
    const card = await fixture(html`<x-card title="Hi"></x-card>`);
    await select(card);
    HAXStore.editMode = true;
    tray.editMode = true;
    const form = tray.shadowRoot.querySelector("#settingsform");
    const name = "settings.design.ddd-styles.ddd-spacing.data-padding";
    await waitUntil(() => form.formElements && form.formElements[name]);
    // let the form report its starting values first
    await aTimeout(200);
    form.formElements[name].element.value = "l";
    await waitUntil(() => card.getAttribute("data-padding") === "l");
  });
});

describe("translated labels of a field that changed groups", () => {
  it("are found by name in the group it moved to", async () => {
    const properties = {
      settings: {
        configure: [
          { property: "title", title: "Title" },
          { property: "alt", title: "Alt" },
        ],
        advanced: [{ property: "icon", title: "Icon" }],
      },
    };
    const manager = I18NManagerStore;
    const load = manager.loadNamespaceFile;
    manager.loadNamespaceFile = async () => ({
      settings: {
        configure: [{ property: "title", title: "Titulo" }],
        advanced: [
          { property: "icon", title: "Icono" },
          { property: "alt", title: "Texto alternativo" },
        ],
      },
    });
    try {
      const out = await HAXStore.attemptGizmoTranslation("x-moved", properties);
      expect(out.settings.configure.map((f) => f.title)).to.deep.equal([
        "Titulo",
        "Texto alternativo",
      ]);
      expect(out.settings.advanced[0].title).to.equal("Icono");
    } finally {
      manager.loadNamespaceFile = load;
    }
  });
});
