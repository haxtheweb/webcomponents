import { expect } from "@open-wc/testing";
import { MicroFrontendRegistry } from "@haxtheweb/micro-frontend-registry/micro-frontend-registry.js";
import {
  createMemoryTemplateProvider,
  createSiteTemplateProvider,
  fetchDemoTemplates,
  TEMPLATE_FILE_OPERATIONS,
  TEMPLATE_OPERATIONS,
} from "../lib/core/utils/site-template-provider.js";

// The HAXcms template provider (haxtheweb/issues#3052) talks to
// /x/api/v1/entities/template through the site API registry
describe("site template provider", () => {
  let originalCall;
  let calls;
  let answer;
  beforeEach(() => {
    originalCall = MicroFrontendRegistry.call;
    calls = [];
    MicroFrontendRegistry.call = async (name, params, cb, caller, addon) => {
      calls.push({ name, params: Object.assign({}, params), addon });
      return answer(name, params, addon);
    };
  });
  afterEach(() => {
    MicroFrontendRegistry.call = originalCall;
  });

  const labels = { user: "My templates", site: "This site" };

  it("offers My templates first, then This site", async () => {
    answer = () => ({ status: 200, data: { items: [], total: 0 } });
    const provider = createSiteTemplateProvider(labels);
    expect(await provider.scopes()).to.deep.equal([
      { scope: "user", label: "My templates" },
      { scope: "site", label: "This site" },
    ]);
  });

  it("leaves out My templates where the host refuses the user scope (HAXiam)", async () => {
    answer = (name, params) =>
      params.scope === "user"
        ? {
            status: 400,
            data: null,
            message: "the user scope is not per user on this host",
            body: { data: { reason: "scope-not-allowed" } },
          }
        : { status: 200, data: { items: [], total: 0 } };
    const provider = createSiteTemplateProvider(labels);
    expect(await provider.scopes()).to.deep.equal([
      { scope: "site", label: "This site" },
    ]);
    // asked once
    await provider.scopes();
    expect(calls.length).to.equal(2);
  });

  it("never asks for the user scope when the host says it is shared (haxtheweb/issues#3508)", async () => {
    const originalSettings = globalThis.appSettings;
    globalThis.appSettings = { sharedUserScope: true };
    try {
      answer = () => ({ status: 200, data: { items: [], total: 0 } });
      const provider = createSiteTemplateProvider(labels);
      expect(await provider.scopes()).to.deep.equal([
        { scope: "site", label: "This site" },
      ]);
      expect(calls.map((c) => c.params.scope)).to.deep.equal(["site"]);
    } finally {
      globalThis.appSettings = originalSettings;
    }
  });

  it("lists without HTML, tagging each record with its scope", async () => {
    answer = (name, params) => ({
      status: 200,
      data: {
        items:
          params.scope === "site"
            ? [{ id: "t1", title: "Hero", metadata: { templateType: "page" } }]
            : [],
        total: 1,
      },
    });
    const provider = createSiteTemplateProvider(labels);
    expect(await provider.list()).to.deep.equal([
      {
        id: "t1",
        scope: "site",
        title: "Hero",
        metadata: { templateType: "page" },
      },
    ]);
    calls
      .filter((c) => c.name === TEMPLATE_OPERATIONS.list)
      .forEach((c) => expect(c.params.type).to.equal("template"));
  });

  it("asks each scope once on load, then again after a change (haxtheweb/issues#3542)", async () => {
    let items = [{ id: "t1", title: "Hero", metadata: {} }];
    answer = (name, params) => ({
      status: 200,
      data: { items: params.scope === "site" ? items : [], total: 1 },
    });
    const provider = createSiteTemplateProvider(labels);
    expect((await provider.list()).map((t) => t.id)).to.deep.equal(["t1"]);
    // one list per scope: the scope check's answer is the list
    const lists = () =>
      calls.filter((c) => c.name === TEMPLATE_OPERATIONS.list).length;
    expect(lists()).to.equal(2);
    calls
      .filter((c) => c.name === TEMPLATE_OPERATIONS.list)
      .forEach((c) => expect(c.params.limit).to.equal(500));
    // a later list asks again, so a template saved since shows
    items = [...items, { id: "t2", title: "Footer", metadata: {} }];
    expect((await provider.list()).map((t) => t.id)).to.deep.equal([
      "t1",
      "t2",
    ]);
    expect(lists()).to.equal(4);
  });

  it("save sends the record as the body and the scope in the address", async () => {
    answer = () => ({ status: 201, data: { id: "template-1" } });
    const provider = createSiteTemplateProvider(labels);
    await provider.save({
      scope: "site",
      title: "Cols",
      metadata: { templateType: "area" },
      content: "<p>x</p>",
    });
    const call = calls[0];
    expect(call.name).to.equal(TEMPLATE_OPERATIONS.create);
    expect(call.addon).to.equal("?scope=site");
    expect(call.params).to.deep.equal({
      type: "template",
      title: "Cols",
      metadata: { templateType: "area" },
      content: "<p>x</p>",
    });
  });

  it("rename keeps the content, order and metadata it had", async () => {
    answer = (name) =>
      name === TEMPLATE_OPERATIONS.load
        ? {
            status: 200,
            data: {
              id: "t1",
              title: "Old",
              order: 3,
              metadata: { tags: ["a"] },
              content: "<p>kept</p>",
            },
          }
        : { status: 200, data: { id: "t1" } };
    const provider = createSiteTemplateProvider(labels);
    await provider.rename("user", "t1", "New");
    const put = calls.find((c) => c.name === TEMPLATE_OPERATIONS.save);
    expect(put.addon).to.equal("?scope=user");
    expect(put.params).to.deep.equal({
      type: "template",
      key: "t1",
      title: "New",
      order: 3,
      metadata: { tags: ["a"] },
      content: "<p>kept</p>",
    });
  });

  it("update replaces the blocks and keeps the name, order and metadata", async () => {
    answer = (name) =>
      name === TEMPLATE_OPERATIONS.load
        ? {
            status: 200,
            data: {
              id: "t1",
              title: "Kept name",
              order: 2,
              metadata: { templateType: "area", tags: ["a"] },
              content: "<p>old</p>",
            },
          }
        : { status: 200, data: { id: "t1" } };
    const provider = createSiteTemplateProvider(labels);
    await provider.update("site", "t1", { content: "<p>new</p>" });
    const put = calls.find((c) => c.name === TEMPLATE_OPERATIONS.save);
    expect(put.params).to.deep.equal({
      type: "template",
      key: "t1",
      title: "Kept name",
      order: 2,
      metadata: { templateType: "area", tags: ["a"] },
      content: "<p>new</p>",
    });
  });

  it("rejects with a message that can be shown", async () => {
    answer = () => ({
      status: 413,
      data: null,
      message: "content-too-large",
      body: { data: { reason: "content-too-large" } },
    });
    const provider = createSiteTemplateProvider(labels);
    let error = null;
    try {
      await provider.save({ scope: "site", title: "Big", content: "x" });
    } catch (e) {
      error = e;
    }
    expect(error.message).to.equal("content-too-large");
    expect(error.reason).to.equal("content-too-large");
    expect(error.status).to.equal(413);
  });

  it("the demo provider keeps templates for the visit: save, list, load, rename, remove", async () => {
    const provider = createMemoryTemplateProvider("This demo");
    expect(await provider.scopes()).to.deep.equal([
      { scope: "site", label: "This demo" },
    ]);
    const saved = await provider.save({
      scope: "site",
      title: "Cols",
      metadata: { templateType: "area" },
      content: "<p>x</p>",
    });
    expect(await provider.list()).to.deep.equal([
      {
        id: saved.id,
        scope: "site",
        title: "Cols",
        metadata: { templateType: "area" },
      },
    ]);
    expect(await provider.load("site", saved.id)).to.equal("<p>x</p>");
    await provider.rename("site", saved.id, "Columns");
    expect((await provider.list())[0].title).to.equal("Columns");
    await provider.update("site", saved.id, { content: "<p>y</p>" });
    expect(await provider.load("site", saved.id)).to.equal("<p>y</p>");
    expect((await provider.list())[0].title).to.equal("Columns");
    await provider.remove("site", saved.id);
    expect(await provider.list()).to.deep.equal([]);
  });

  // a template carries the files it uses (haxtheweb/issues#3499)
  describe("template files", () => {
    let originalHas;
    beforeEach(() => {
      originalHas = MicroFrontendRegistry.has;
    });
    afterEach(() => {
      MicroFrontendRegistry.has = originalHas;
    });

    it("carriesFiles only where the backend has both routes", () => {
      const provider = createSiteTemplateProvider(labels);
      MicroFrontendRegistry.has = (name) =>
        name !== TEMPLATE_FILE_OPERATIONS.use;
      expect(provider.carriesFiles()).to.equal(false);
      MicroFrontendRegistry.has = () => true;
      expect(provider.carriesFiles()).to.equal(true);
    });

    it("carryFiles posts the key with the scope on the address", async () => {
      answer = () => ({
        status: 200,
        data: { files: [{ path: "files/cat.png", size: 3 }] },
      });
      const provider = createSiteTemplateProvider(labels);
      expect(await provider.carryFiles("site", "template-a")).to.deep.equal([
        { path: "files/cat.png", size: 3 },
      ]);
      expect(calls[0].name).to.equal(TEMPLATE_FILE_OPERATIONS.carry);
      expect(calls[0].params).to.deep.equal({ key: "template-a" });
      expect(calls[0].addon).to.equal("?scope=site");
    });

    it("use answers the content and what moved", async () => {
      answer = () => ({
        status: 200,
        data: {
          content: '<img src="files/cat-2.png">',
          files: [
            { from: "files/cat.png", to: "files/cat-2.png", copied: true },
          ],
        },
      });
      const provider = createSiteTemplateProvider(labels);
      const used = await provider.use("user", "template-a");
      expect(used.content).to.equal('<img src="files/cat-2.png">');
      expect(used.files[0].to).to.equal("files/cat-2.png");
      expect(calls[0].name).to.equal(TEMPLATE_FILE_OPERATIONS.use);
      expect(calls[0].addon).to.equal("?scope=user");
    });

    it("a refusal rejects with the backend's message", async () => {
      answer = () => ({
        status: 400,
        data: null,
        message: "A template carries at most 50 files",
        body: { data: { reason: "too-many-files" } },
      });
      const provider = createSiteTemplateProvider(labels);
      let error = null;
      try {
        await provider.carryFiles("site", "template-a");
      } catch (e) {
        error = e;
      }
      expect(error.message).to.equal("A template carries at most 50 files");
      expect(error.reason).to.equal("too-many-files");
    });

    it("the demo provider starts from its seed and lists the files a template points at", async () => {
      const provider = createMemoryTemplateProvider("This demo", [
        {
          id: "demo-lab",
          title: "Lab",
          metadata: { templateType: "area" },
          content:
            '<img src="files/lab.svg" srcset="./files/lab.svg 1x, files/lab@2x.svg 2x"><a href="https://x.org/files/no.png">x</a><a href="files/../site.json">y</a>',
        },
      ]);
      expect((await provider.list()).map((t) => t.id)).to.deep.equal([
        "demo-lab",
      ]);
      expect(provider.carriesFiles()).to.equal(true);
      expect(await provider.carryFiles("site", "demo-lab")).to.deep.equal([
        { path: "files/lab.svg", size: 0 },
        { path: "files/lab@2x.svg", size: 0 },
      ]);
      const used = await provider.use("site", "demo-lab");
      expect(used.files.map((f) => [f.to, f.copied])).to.deep.equal([
        ["files/lab.svg", false],
        ["files/lab@2x.svg", false],
      ]);
      // a new template never takes a file list as sent
      const saved = await provider.save({
        title: "A",
        metadata: { files: [{ path: "files/forged.png", size: 1 }] },
        content: "<p>A</p>",
      });
      expect(saved.metadata.files).to.equal(undefined);
    });
  });

  describe("demo templates", () => {
    let originalFetch;
    beforeEach(() => {
      originalFetch = globalThis.fetch;
    });
    afterEach(() => {
      globalThis.fetch = originalFetch;
    });
    const respond = (files) => async (url) => {
      const key = String(url);
      return key in files
        ? new Response(files[key], { status: 200 })
        : new Response("", { status: 404 });
    };

    it("reads the site layout: the index, then each template's HTML", async () => {
      globalThis.fetch = respond({
        "_config/entities/templates.json": JSON.stringify({
          items: [
            { id: "demo-a", title: "A", metadata: { tags: ["x"] } },
            { id: "../nope", title: "Bad id" },
          ],
        }),
        "_config/templates/demo-a.html": "<p>A</p>",
      });
      expect(await fetchDemoTemplates()).to.deep.equal([
        {
          id: "demo-a",
          title: "A",
          metadata: { tags: ["x"] },
          content: "<p>A</p>",
        },
      ]);
    });

    it("no index is no templates", async () => {
      globalThis.fetch = respond({});
      expect(await fetchDemoTemplates()).to.deep.equal([]);
    });

    it("the demo's own fixture holds a screenful, some carrying files", async () => {
      const base = new URL("../demo/", import.meta.url).href;
      const records = await fetchDemoTemplates(base);
      expect(records.length).to.be.above(12);
      records.forEach((record) => expect(record.content).to.not.equal(""));
      const carrying = records.filter((r) => (r.metadata.files || []).length);
      expect(carrying.length).to.be.at.least(1);
      for (const record of carrying) {
        for (const file of record.metadata.files) {
          expect((await fetch(base + file.path)).ok, file.path).to.equal(true);
          expect(record.content).to.include(file.path);
        }
      }
    });
  });
});
