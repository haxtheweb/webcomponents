import { expect } from "@open-wc/testing";
import { MicroFrontendRegistry } from "@haxtheweb/micro-frontend-registry/micro-frontend-registry.js";
import {
  createMemoryTemplateProvider,
  createSiteTemplateProvider,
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
});
