import { fixture, expect, html, oneEvent, waitUntil } from "@open-wc/testing";
import "../lib/hax-tray-files.js";
import "../lib/hax-tray-upload.js";
import { foldersChanged } from "../lib/hax-file-folders.js";
import { clearPreference } from "@haxtheweb/utils/lib/user-preferences.js";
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

  it("an upload rereads the list when it is showing, and waits when it is not (haxtheweb/issues#3593 T10)", async () => {
    const el = await make();
    // on screen: read again
    let before = calls.length;
    globalThis.dispatchEvent(new CustomEvent("hax-file-uploaded"));
    await waitUntil(() => calls.length === before + 1 && !el.loading);
    // not drawn (its panel is not the one up): nothing is asked for, and the
    // list is marked as waiting
    el.style.display = "none";
    before = calls.length;
    globalThis.dispatchEvent(new CustomEvent("hax-file-uploaded"));
    await waitUntil(() => el.__stale === true);
    expect(calls.length).to.equal(before);
    // shown again: the list it sat out is read, once
    el.style.display = "";
    el._shownAgain();
    await waitUntil(() => calls.length === before + 1 && !el.loading);
    expect(el.__stale).to.equal(false);
    el._shownAgain();
    await el.updateComplete;
    expect(calls.length).to.equal(before + 1);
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

  const fakeGuess = () => {
    const guess = HAXStore.guessGizmo;
    HAXStore.guessGizmo = (type, map, skip, exclusive) => {
      const image = {
        tag: "media-image",
        properties: { source: map.source },
        gizmo: { title: "Image", icon: "editor:insert-photo" },
      };
      const link = {
        tag: "a",
        properties: { href: map.source },
        gizmo: { title: "Link", icon: "editor:insert-link" },
      };
      if (type !== "image") return exclusive ? [link] : [link];
      return exclusive ? [image] : [link, image];
    };
    return () => {
      HAXStore.guessGizmo = guess;
    };
  };
  // catch the insert at the element, before the store (no editor here)
  const insertedBlocks = (el) =>
    new Promise((resolve) => {
      el.addEventListener(
        "hax-insert-content-array",
        (e) => {
          e.stopPropagation();
          resolve(e);
        },
        { once: true },
      );
    });
  const actionButtons = (el) => [
    ...el.shadowRoot.querySelectorAll(".selection-actions button"),
  ];

  it("a click selects a file instead of inserting it", async () => {
    const el = await make();
    let inserted = 0;
    el.addEventListener("hax-tray-button-click", () => inserted++);
    const tile = el.shadowRoot.querySelector(".tile");
    expect(tile.getAttribute("aria-pressed")).to.equal("false");
    tile.click();
    await el.updateComplete;
    expect(inserted).to.equal(0);
    expect(tile.getAttribute("aria-pressed")).to.equal("true");
    expect(el.shadowRoot.querySelector(".selection").textContent).to.include(
      "1 selected",
    );
    tile.click();
    await el.updateComplete;
    expect(tile.getAttribute("aria-pressed")).to.equal("false");
    expect(el.shadowRoot.querySelector(".selection")).to.equal(null);
  });

  it("one selected file offers every block that can show it, best guess first", async () => {
    const restoreGuess = fakeGuess();
    try {
      const el = await make();
      el.shadowRoot.querySelector(".tile").click();
      await el.updateComplete;
      const labels = actionButtons(el).map((b) => b.textContent.trim());
      expect(labels).to.deep.equal(["Insert as Image", "Insert as Link"]);
      setTimeout(() => actionButtons(el)[1].click());
      const e = await oneEvent(el, "hax-tray-button-click");
      expect(e.detail.eventName).to.equal("insert-tag");
      expect(e.detail.value).to.equal("a");
      expect(e.detail.properties.href).to.equal("files/lake.jpg");
      await el.updateComplete;
      expect(el.selected).to.deep.equal([]);
    } finally {
      restoreGuess();
    }
  });

  it("offers Set as page media for an image on a HAXcms page", async () => {
    const restoreGuess = fakeGuess();
    const hadStore = Object.prototype.hasOwnProperty.call(globalThis, "store");
    const store = globalThis.store;
    globalThis.store = { activeItem: { id: "item-1" } };
    const toast = HAXStore.toast;
    HAXStore.toast = () => {};
    try {
      const el = await make();
      el.shadowRoot.querySelector(".tile").click();
      await el.updateComplete;
      const media = actionButtons(el).find((b) =>
        b.textContent.includes("Set as page media"),
      );
      expect(media).to.exist;
      setTimeout(() => media.click());
      const e = await oneEvent(globalThis, "haxcms-save-node-details");
      expect(e.detail).to.deep.equal({
        id: "item-1",
        operation: "setMedia",
        media: "files/lake.jpg",
      });
    } finally {
      HAXStore.toast = toast;
      if (hadStore) globalThis.store = store;
      else delete globalThis.store;
      restoreGuess();
    }
  });

  it("several images go in as one gallery, in the order picked", async () => {
    const el = await make();
    el.items = [
      ...el.items,
      {
        title: "dock.png",
        image: "files/dock.png",
        type: "image",
        map: { source: "files/dock.png", title: "dock.png" },
      },
    ];
    await el.updateComplete;
    const tiles = el.shadowRoot.querySelectorAll(".tile");
    tiles[2].click();
    tiles[0].click();
    await el.updateComplete;
    const labels = actionButtons(el).map((b) => b.textContent.trim());
    expect(labels).to.deep.equal(["Insert as image gallery", "Insert all"]);
    const caught = insertedBlocks(el);
    actionButtons(el)[0].click();
    const e = await caught;
    expect(e.detail.length).to.equal(1);
    expect(e.detail[0].tag).to.equal("image-gallery");
    const holder = globalThis.document.createElement("div");
    holder.innerHTML = e.detail[0].content;
    expect(
      [...holder.querySelectorAll("media-image")].map((i) =>
        i.getAttribute("source"),
      ),
    ).to.deep.equal(["files/dock.png", "files/lake.jpg"]);
  });

  it("a mixed selection inserts each file as its own block", async () => {
    const restoreGuess = fakeGuess();
    try {
      const el = await make();
      const tiles = el.shadowRoot.querySelectorAll(".tile");
      tiles[0].click();
      tiles[1].click();
      await el.updateComplete;
      const labels = actionButtons(el).map((b) => b.textContent.trim());
      expect(labels).to.deep.equal(["Insert all"]);
      const caught = insertedBlocks(el);
      actionButtons(el)[0].click();
      const e = await caught;
      expect(e.detail.map((b) => b.tag)).to.deep.equal(["media-image", "a"]);
    } finally {
      restoreGuess();
    }
  });

  it("changing the source clears the selection", async () => {
    const el = await make();
    el.shadowRoot.querySelector(".tile").click();
    await el.updateComplete;
    el._sourceChanged({ detail: { value: "0" } });
    expect(el.selected).to.deep.equal([]);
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

  it("is accessible with files selected", async () => {
    const el = await make();
    el.shadowRoot.querySelector(".tile").click();
    await el.updateComplete;
    await expect(el).to.be.accessible();
  });

  it("is accessible with files selected in dark mode", async () => {
    const el = await make();
    // the HAX UI tokens are light-dark() pairs keyed on color-scheme
    el.style.setProperty("--hax-ui-color-scheme", "dark");
    el.style.backgroundColor = "var(--hax-ui-surface)";
    el.shadowRoot.querySelector(".tile").click();
    await el.updateComplete;
    expect(getComputedStyle(el).colorScheme).to.equal("dark");
    await expect(el).to.be.accessible();
  });
});

// haxtheweb/issues#3525
describe("folders in the tray and the upload field", () => {
  let calls, restore, savedStore;
  const FOLDERS = [
    { path: "files/media", name: "media", files: 2, folders: 1, size: 9 },
    { path: "files/My Old", name: "My Old", files: 1, folders: 0, size: 9 },
  ];
  beforeEach(() => {
    calls = [];
    const { has, call } = MicroFrontendRegistry;
    MicroFrontendRegistry.has = () => true;
    MicroFrontendRegistry.call = async (name, params) => {
      calls.push([name, params]);
      if (name === "@site/listSiteFolders") {
        return { status: 200, data: { folders: FOLDERS } };
      }
      const inside = params.folder === "files/media";
      return {
        status: 200,
        data: {
          folder: params.folder,
          folders: params.folder === "files" ? FOLDERS : [],
          files: [
            inside || !params.folder
              ? {
                  name: "clip.mp4",
                  url: "files/media/clip.mp4",
                  mimetype: "video/mp4",
                }
              : {
                  name: "lake.pdf",
                  url: "files/lake.pdf",
                  mimetype: "application/pdf",
                },
          ],
        },
      };
    };
    savedStore = globalThis.store;
    globalThis.store = { manifest: { metadata: { site: { name: "tray" } } } };
    foldersChanged();
    restore = () => {
      MicroFrontendRegistry.has = has;
      MicroFrontendRegistry.call = call;
      globalThis.store = savedStore;
      clearPreference("hax-upload-field.folders");
    };
  });
  afterEach(() => restore());

  /** what an upload is sent with once it goes ahead */
  const sent = (field) => {
    const formData = new FormData();
    field.__allowUpload = true;
    field.__localUpload = true;
    field.__localUploadNodeId = "item-1";
    field._fileAboutToUpload(
      new CustomEvent("upload-before", {
        cancelable: true,
        detail: {
          file: { name: "a.png", size: 1, type: "image/png" },
          formData,
        },
      }),
    );
    return Object.fromEntries(formData);
  };

  it("opens a folder in the tray and uploads into it", async () => {
    const el = await fixture(
      html`<hax-tray-files
        ><hax-tray-upload slot="after-filter" upload-only></hax-tray-upload
      ></hax-tray-files>`,
    );
    el.apps = [siteApp];
    el.appIndex = 0;
    await waitUntil(() => el.folders.length === 2 && !el.loading);
    await el.updateComplete;
    const upload = el.querySelector("hax-tray-upload");
    expect(sent(upload)).to.deep.equal({ nodeId: "item-1" });
    el.shadowRoot.querySelector('.tile[data-folder="media"]').click();
    await waitUntil(() => el.items.some((i) => i.title === "clip.mp4"));
    await el.updateComplete;
    expect(
      [...el.shadowRoot.querySelectorAll(".crumb")].map((c) =>
        c.textContent.trim(),
      ),
    ).to.deep.equal(["files", "media"]);
    expect(sent(upload)).to.deep.equal({
      nodeId: "item-1",
      subfolder: "media",
    });
    await expect(el).shadowDom.to.be.accessible();
    // a filter looks in every folder and says where each file is
    el._likeChanged({ detail: { value: "clip" } });
    await waitUntil(() => calls.at(-1)[1]["filter.nameContains"] === "clip");
    expect(calls.at(-1)[1].folder).to.equal(undefined);
    await waitUntil(() => el.shadowRoot.querySelector(".where"));
    expect(el.shadowRoot.querySelector(".where").textContent).to.equal(
      "files / media",
    );
  });

  it("asks the upload field for a folder and keeps the last one", async () => {
    const make = async () => {
      const el = await fixture(html`<hax-upload-field></hax-upload-field>`);
      await waitUntil(() => el.shadowRoot.querySelector(".folder-picker"));
      return el;
    };
    const el = await make();
    const picker = el.shadowRoot.querySelector(".folder-picker");
    // a name new files can't go under is not offered
    expect(picker.itemsList.map((o) => o.text)).to.deep.equal([
      "files",
      "files / media",
    ]);
    expect(sent(el)).to.deep.equal({ nodeId: "item-1" });
    picker.value = "files/media";
    await waitUntil(() => sent(el).subfolder === "media");
    const next = await make();
    expect(next.shadowRoot.querySelector(".folder-picker").value).to.equal(
      "files/media",
    );
    expect(sent(next).subfolder).to.equal("media");
    // that folder is gone: nothing makes it again
    FOLDERS.shift();
    foldersChanged();
    await waitUntil(() => sent(next).subfolder === undefined);
  });

  it("does not ask when a host says where, or the site has no folders", async () => {
    const el = await fixture(html`<hax-upload-field></hax-upload-field>`);
    el.uploadFolder = "";
    await el._loadFolders();
    await el.updateComplete;
    expect(el.shadowRoot.querySelector(".folder-picker")).to.equal(null);
  });
});
