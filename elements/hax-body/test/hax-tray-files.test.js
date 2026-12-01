import { fixture, expect, html, oneEvent, waitUntil } from "@open-wc/testing";
import "../lib/hax-tray-files.js";
import { HAXStore } from "../lib/hax-store.js";
import { MicroFrontendRegistry } from "@haxtheweb/micro-frontend-registry/micro-frontend-registry.js";

const siteApp = {
  details: {
    title: "Local files",
    author: "HAXCMS",
    siteFiles: true,
    tags: [],
  },
  connection: {
    protocol: "https",
    url: "example.test",
    operations: {
      browse: {
        method: "GET",
        endPoint: "x/api/v1/files",
        search: { filename: { title: "File name", type: "string" } },
        resultMap: { defaultGizmoType: "image", items: "data.files" },
      },
    },
  },
};
const otherApp = {
  details: { title: "Unsplash", author: "Unsplash", tags: [] },
  connection: { operations: { browse: { search: {}, resultMap: {} } } },
};

describe("HAXStore.isSiteFilesApp", () => {
  it("finds the site's file store by its flag, and by what older backends sent", () => {
    expect(HAXStore.isSiteFilesApp(siteApp)).to.equal(true);
    expect(
      HAXStore.isSiteFilesApp({ details: { title: "Local files" } }),
    ).to.equal(true);
    expect(HAXStore.isSiteFilesApp({ details: { author: "HAXCMS" } })).to.equal(
      true,
    );
    expect(HAXStore.isSiteFilesApp(otherApp)).to.equal(false);
    expect(HAXStore.isSiteFilesApp(null)).to.equal(false);
  });
});

describe("hax-tray-files", () => {
  let calls, restore;
  beforeEach(() => {
    calls = [];
    const has = MicroFrontendRegistry.has,
      call = MicroFrontendRegistry.call;
    MicroFrontendRegistry.has = (name) => name === "@site/listFiles";
    MicroFrontendRegistry.call = async (name, params) => {
      calls.push({ name, params });
      return {
        status: 200,
        data: {
          page: { total: 3 },
          files: [
            { name: "lake.jpg", url: "files/lake.jpg", mimetype: "image/jpeg" },
            {
              name: "slip.pdf",
              url: "files/slip.pdf",
              mimetype: "application/pdf",
            },
          ],
        },
      };
    };
    restore = () => {
      MicroFrontendRegistry.has = has;
      MicroFrontendRegistry.call = call;
    };
  });
  afterEach(() => restore());

  const make = async () => {
    const el = await fixture(html`<hax-tray-files></hax-tray-files>`);
    el.apps = [otherApp, siteApp];
    el.appIndex = 1;
    await waitUntil(() => calls.length > 0 && !el.loading);
    await el.updateComplete;
    return el;
  };

  it("lists the site's files from the site API, a page at a time", async () => {
    const el = await make();
    expect(calls[0].name).to.equal("@site/listFiles");
    expect(calls[0].params["page.offset"]).to.equal(0);
    expect(el.items.map((i) => i.type)).to.deep.equal(["image", "pdf"]);
    const foot = el.shadowRoot.querySelector(".foot");
    expect(foot.textContent).to.include("2 of 3 files");
    expect(foot.textContent).to.include("Show more");
    expect(foot.textContent).to.include("Manage files");
  });

  it("filters on the server by name", async () => {
    const el = await make();
    el._likeChanged({ detail: { value: "lake" } });
    await waitUntil(() => calls.length === 2);
    expect(calls[1].params["filter.nameContains"]).to.equal("lake");
  });

  it("names the site's files and every other source in the Source select", async () => {
    const el = await make();
    const source = el.shadowRoot.querySelector("#source");
    expect(source.itemsList.map((o) => o.text)).to.deep.equal([
      "Unsplash",
      "Site files",
    ]);
    expect(source.value).to.equal("1");
  });

  it("a file tile inserts the block the store picks for it", async () => {
    const el = await make();
    const guess = HAXStore.guessGizmo;
    const asked = [];
    HAXStore.guessGizmo = (type, map) => {
      asked.push(type);
      return [{ tag: "media-image", properties: { source: map.source } }];
    };
    const tile = el.shadowRoot.querySelector(".tile");
    expect(tile.getAttribute("aria-label")).to.equal("Insert lake.jpg");
    setTimeout(() => tile.click());
    const e = await oneEvent(el, "hax-tray-button-click");
    expect(e.detail.eventName).to.equal("insert-tag");
    HAXStore.guessGizmo = guess;
    expect(asked).to.deep.equal(["image"]);
    expect(e.detail.value).to.equal("media-image");
    expect(e.detail.properties.source).to.equal("files/lake.jpg");
  });

  it("Manage files asks for Files admin", async () => {
    const el = await make();
    const manage = [...el.shadowRoot.querySelectorAll(".foot button")].find(
      (b) => b.textContent.includes("Manage files"),
    );
    setTimeout(() => manage.click());
    const e = await oneEvent(el, "hax-tray-files-manage");
    expect(e).to.exist;
  });

  it("is accessible", async () => {
    const el = await make();
    await expect(el).to.be.accessible();
  });
});
