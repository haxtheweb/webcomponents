import { fixture, expect, html, waitUntil } from "@open-wc/testing";

import "../lib/hax-map.js";
import "../lib/hax-stax-browser.js";
import "../lib/hax-template-manager.js";
import { HAXStore } from "../lib/hax-store.js";

// Saved templates (haxtheweb/issues#3052): HAX keeps none itself; a
// provider lists, loads, saves, renames and removes them

function fakeProvider(scopes = ["user", "site"]) {
  const records = [];
  const calls = [];
  let next = 1;
  return {
    records,
    calls,
    async scopes() {
      return scopes.map((scope) => ({
        scope,
        label: scope === "user" ? "My templates" : "This site",
      }));
    },
    async list() {
      calls.push(["list"]);
      return records.map(({ id, scope, title, metadata }) => ({
        id,
        scope,
        title,
        metadata,
      }));
    },
    async load(scope, id) {
      calls.push(["load", scope, id]);
      const found = records.find((r) => r.scope === scope && r.id === id);
      return found ? found.content : "";
    },
    async save(record) {
      calls.push(["save", record]);
      const saved = Object.assign({ id: `template-${next++}` }, record);
      records.push(saved);
      return saved;
    },
    async rename(scope, id, title) {
      calls.push(["rename", scope, id, title]);
      const found = records.find((r) => r.scope === scope && r.id === id);
      found.title = title;
      return found;
    },
    async update(scope, id, { content, metadata }) {
      calls.push(["update", scope, id]);
      const found = records.find((r) => r.scope === scope && r.id === id);
      found.content = content;
      found.metadata = Object.assign({}, found.metadata, metadata || {});
      return found;
    },
    async remove(scope, id) {
      calls.push(["remove", scope, id]);
      const i = records.findIndex((r) => r.scope === scope && r.id === id);
      if (i !== -1) records.splice(i, 1);
    },
  };
}

describe("saved templates", () => {
  let originalProvider;
  beforeEach(() => {
    originalProvider = HAXStore.templateProvider;
  });
  afterEach(() => {
    HAXStore.registerTemplateProvider(originalProvider);
  });

  it("registerTemplateProvider announces hax-templates-changed", async () => {
    const provider = fakeProvider();
    let heard = null;
    const listener = (e) => {
      heard = e.detail.provider;
    };
    globalThis.addEventListener("hax-templates-changed", listener);
    HAXStore.registerTemplateProvider(provider);
    globalThis.removeEventListener("hax-templates-changed", listener);
    expect(heard).to.equal(provider);
    expect(HAXStore.templateProvider).to.equal(provider);
  });

  it("templateToHaxElements asks the provider for that one template only", async () => {
    const provider = fakeProvider();
    provider.records.push({
      id: "t1",
      scope: "site",
      title: "Callout",
      metadata: {},
      content: "<p>Hello</p>",
    });
    HAXStore.registerTemplateProvider(provider);
    const elements = await HAXStore.templateToHaxElements({
      scope: "site",
      id: "t1",
    });
    expect(provider.calls.filter((c) => c[0] === "load")).to.deep.equal([
      ["load", "site", "t1"],
    ]);
    expect(elements.length).to.equal(1);
    expect(elements[0].tag).to.equal("p");
  });

  describe("outline: Save as template", () => {
    let el;
    let body;
    let originalBody;
    beforeEach(async () => {
      originalBody = HAXStore.activeHaxBody;
      body = globalThis.document.createElement("div");
      body.innerHTML = `
        <page-break title="Home"></page-break>
        <p id="intro">Intro</p>
        <grid-plate id="grid" layout="1-1">
          <p id="left" slot="col-1">Left</p>
          <p id="right" slot="col-2">Right</p>
        </grid-plate>
        <ul id="list"><li id="li1">One</li></ul>
        <p id="outro">Outro</p>`;
      body.haxDeleteNode = (n) => n.remove();
      globalThis.document.body.appendChild(body);
      HAXStore.activeHaxBody = body;
      el = await fixture(html`<hax-map></hax-map>`);
      el.updateHAXMap();
      await el.updateComplete;
    });
    afterEach(() => {
      HAXStore.activeHaxBody = originalBody;
      body.remove();
    });

    it("shows no save button without a template provider", async () => {
      HAXStore.registerTemplateProvider(null);
      el.requestUpdate();
      await el.updateComplete;
      expect(el.shadowRoot.querySelector(".template-row")).to.equal(null);
    });

    it("offers Save page as template with nothing checked, with an icon and a label", async () => {
      HAXStore.registerTemplateProvider(fakeProvider());
      el.requestUpdate();
      await el.updateComplete;
      const button = el.shadowRoot.querySelector(".save-template-btn");
      expect(button.textContent.trim()).to.equal(el.t.savePageAsTemplate);
      expect(button.querySelector("simple-icon-lite")).to.not.equal(null);
    });

    it("a checked container brings its blocks once, list items only with their list, never Page details", () => {
      const grid = body.querySelector("#grid");
      const left = body.querySelector("#left");
      const li = body.querySelector("#li1");
      const pageBreak = body.querySelector("page-break");
      const outro = body.querySelector("#outro");
      expect(
        el._templateNodes([pageBreak, grid, left, li, outro]),
      ).to.deep.equal([grid, outro]);
    });

    it("saves the checked blocks as an area template in the first scope", async () => {
      const provider = fakeProvider();
      HAXStore.registerTemplateProvider(provider);
      el.__selected.add(body.querySelector("#grid"));
      el.__selected.add(body.querySelector("#left"));
      el.requestUpdate();
      await el.updateComplete;
      el.shadowRoot.querySelector(".save-template-btn").click();
      await waitUntil(() => el.shadowRoot.querySelector(".template-form"));
      expect(el.__templateForm.scope).to.equal("user");
      el._setTemplateForm("title", "Two columns");
      el._setTemplateForm("description", "A grid");
      await el.updateComplete;
      el.shadowRoot
        .querySelector(".template-form")
        .dispatchEvent(new Event("submit", { cancelable: true }));
      await waitUntil(() => provider.records.length === 1);
      const saved = provider.records[0];
      expect(saved.scope).to.equal("user");
      expect(saved.title).to.equal("Two columns");
      expect(saved.metadata.templateType).to.equal("area");
      expect(saved.metadata.description).to.equal("A grid");
      expect(saved.content).to.include("<grid-plate");
      expect(saved.content).to.include("Right");
      // the child inside the checked grid is not saved a second time
      expect(saved.content.split("Left").length).to.equal(2);
      expect(saved.content).to.not.include("page-break");
      await waitUntil(() => el.__templateForm === null);
    });

    it("saves the whole page, minus Page details, as a page template", async () => {
      const provider = fakeProvider(["site"]);
      HAXStore.registerTemplateProvider(provider);
      await el.openSaveTemplate("page");
      await el.updateComplete;
      // one scope: no Keep it in choice
      expect(
        el.shadowRoot.querySelector(
          '.template-form simple-fields-field[type="select"]',
        ),
      ).to.equal(null);
      el._setTemplateForm("title", "Lesson page");
      await el._saveTemplateSubmit(new Event("submit", { cancelable: true }));
      const saved = provider.records[0];
      expect(saved.scope).to.equal("site");
      expect(saved.metadata.templateType).to.equal("page");
      expect(saved.content).to.include("Intro");
      expect(saved.content).to.include("Outro");
      expect(saved.content).to.not.include("page-break");
    });

    it("puts the checked blocks into a saved template, keeping its name", async () => {
      const provider = fakeProvider(["site"]);
      provider.records.push({
        id: "t-old",
        scope: "site",
        title: "Outcomes",
        metadata: { templateType: "area" },
        content: "<p>old</p>",
      });
      HAXStore.registerTemplateProvider(provider);
      el.__selected.add(body.querySelector("#outro"));
      await el.openSaveTemplate("area");
      await el.updateComplete;
      expect(
        el.shadowRoot.querySelector(
          '[data-testid="hax-map-save-template-target"]',
        ),
      ).to.not.equal(null);
      el._setTemplateForm("target", "site|t-old");
      await el.updateComplete;
      expect(el.shadowRoot.querySelector("#templatename").hidden).to.equal(
        true,
      );
      await el._saveTemplateSubmit(new Event("submit", { cancelable: true }));
      expect(provider.records.length).to.equal(1);
      expect(provider.records[0].title).to.equal("Outcomes");
      expect(provider.records[0].content).to.include("Outro");
      expect(provider.records[0].content).to.not.include("old");
      expect(el.__templateForm).to.equal(null);
    });

    it("Escape closes the form without saving", async () => {
      const provider = fakeProvider();
      HAXStore.registerTemplateProvider(provider);
      await el.openSaveTemplate("page");
      await el.updateComplete;
      el.shadowRoot
        .querySelector(".template-form")
        .dispatchEvent(
          new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
        );
      await el.updateComplete;
      expect(el.__templateForm).to.equal(null);
      expect(provider.records.length).to.equal(0);
    });
  });

  describe("Templates tab", () => {
    it("marks saved templates with where they are kept and passes their reference", async () => {
      const browser = await fixture(
        html`<hax-stax-browser template-type="area"></hax-stax-browser>`,
      );
      browser.staxList = [
        {
          index: "saved-user-t1",
          templateRef: { scope: "user", id: "t1" },
          details: { title: "Callout", sourceLabel: "My templates" },
        },
        {
          index: "saved-site-t2",
          templateRef: { scope: "site", id: "t2" },
          details: {
            title: "Landing",
            sourceLabel: "This site",
            templateType: "page",
          },
        },
      ];
      await browser.updateComplete;
      const buttons = browser.shadowRoot.querySelectorAll("hax-tray-button");
      expect(buttons.length).to.equal(1);
      expect(buttons[0].getAttribute("label")).to.equal(
        "Callout (My templates)",
      );
      expect(buttons[0].templateRef).to.deep.equal({ scope: "user", id: "t1" });
    });

    it("rename and delete go through the provider; delete asks twice", async () => {
      const provider = fakeProvider();
      provider.records.push({
        id: "t1",
        scope: "site",
        title: "Old",
        metadata: {},
        content: "<p>x</p>",
      });
      HAXStore.registerTemplateProvider(provider);
      const manager = await fixture(
        html`<hax-template-manager
          .templates="${[
            {
              templateRef: { scope: "site", id: "t1" },
              details: { title: "Old", sourceLabel: "This site" },
            },
          ]}"
        ></hax-template-manager>`,
      );
      manager._startEditing(manager.templates[0]);
      manager.draftTitle = "New";
      await manager._rename(manager.templates[0]);
      expect(provider.records[0].title).to.equal("New");
      await manager.updateComplete;
      const del = manager.shadowRoot.querySelector(
        '[data-testid="hax-template-manager-delete"]',
      );
      del.click();
      await manager.updateComplete;
      expect(provider.records.length).to.equal(1);
      expect(del.textContent.trim()).to.equal(manager.t.confirmDelete);
      await manager._deleteClick(manager.templates[0]);
      expect(provider.records.length).to.equal(0);
    });
  });
});
