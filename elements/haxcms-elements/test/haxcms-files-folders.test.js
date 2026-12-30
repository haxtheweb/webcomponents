// Folders in the Files page (haxtheweb/issues#3525): open one, make, rename
// and delete one, move files into one, and upload into the open one.
import { fixture, expect, html, waitUntil } from "@open-wc/testing";
import { answerAdminDialogs } from "./fixtures/admin-dialog-answers.js";
import { MicroFrontendRegistry } from "@haxtheweb/micro-frontend-registry/micro-frontend-registry.js";
import "../lib/core/haxcms-files-admin-dialog.js";

const file = (path, uuid) => ({
  path,
  uuid,
  name: path.split("/").pop(),
  mimetype: "text/plain",
  size: 4,
});
const FILES = [
  file("files/a.txt", "u-a"),
  file("files/b.txt", "u-b"),
  file("files/media/c.txt", "u-c"),
  file("files/media/course-a/d.txt", "u-d"),
];
const folder = (path, files, folders, size) => ({
  path,
  name: path.split("/").pop(),
  parent: path.slice(0, path.lastIndexOf("/")),
  files,
  folders,
  size,
});
const FOLDERS = [
  folder("files/empty", 0, 0, 0),
  folder("files/media", 2, 1, 8),
  folder("files/media/course-a", 1, 0, 4),
];

let calls, real, supported, uses, restoreDialogs;

function answerFor(name, params) {
  if (name === "@site/listFiles") {
    if (params.folder === undefined) {
      const like = params["filter.nameContains"] || "";
      const files = FILES.filter((one) => one.path.includes(like));
      return { status: 200, data: { files, total: files.length } };
    }
    if (params.folder === "files/gone") {
      return { status: 404, message: "That folder was not found" };
    }
    const files = FILES.filter(
      (one) => one.path.slice(0, one.path.lastIndexOf("/")) === params.folder,
    );
    return {
      status: 200,
      data: {
        files,
        total: files.length,
        folder: params.folder,
        folders: FOLDERS.filter((one) => one.parent === params.folder),
      },
    };
  }
  if (name === "@site/listSiteFolders") {
    return { status: 200, data: { folders: FOLDERS } };
  }
  return { status: 200, data: { ...uses, pagesUpdated: 0 } };
}

beforeEach(() => {
  calls = [];
  supported = true;
  uses = { pages: [], otherPlaces: [] };
  real = { has: MicroFrontendRegistry.has, call: MicroFrontendRegistry.call };
  MicroFrontendRegistry.has = (name) =>
    supported || !/Folder/.test(String(name));
  MicroFrontendRegistry.call = async (name, params, _cb, _caller, query) => {
    calls.push([name, params, query || ""]);
    return answerFor(name, params);
  };
  restoreDialogs = answerAdminDialogs({ confirm: () => true });
});
afterEach(() => {
  MicroFrontendRegistry.has = real.has;
  MicroFrontendRegistry.call = real.call;
  restoreDialogs();
  document
    .querySelectorAll("haxcms-admin-move-files")
    .forEach((el) => el.remove());
});

async function section() {
  const el = document.createElement("haxcms-files-admin-dialog");
  el.inShell = true;
  const host = await fixture(html`<div style="width:1200px"></div>`);
  host.appendChild(el);
  await el.updateComplete;
  el.siteName = "site";
  await el.refreshFiles();
  await waitUntil(() => el.rows.length > 0 && !el.loading);
  await el.updateComplete;
  return el;
}
const all = (el, selector) => [...el.shadowRoot.querySelectorAll(selector)];
const names = (el) =>
  all(el, ".fname .nm, .card .name").map((n) => n.textContent.trim());
const changes = () =>
  calls.filter(([name]) => /(create|update|delete)SiteFolder/.test(name));

/** the open move / name dialog, once it is up */
async function dialog() {
  await waitUntil(() => document.querySelector("haxcms-admin-move-files"));
  const el = document.querySelector("haxcms-admin-move-files");
  await waitUntil(() => el.shadowRoot && el.shadowRoot.querySelector("[open]"));
  return el;
}
const say = (field, value) =>
  field.dispatchEvent(new CustomEvent("value-changed", { detail: { value } }));
const button = (el) => el.shadowRoot.querySelector(".ok");
async function press(el) {
  await waitUntil(() => !button(el).disabled, "the action can be pressed");
  button(el).click();
}

describe("haxcms-files-admin-dialog folders", () => {
  it("lists folders first and opens one, with the way back above it", async () => {
    const el = await section();
    expect(names(el)).to.deep.equal(["empty", "media", "a.txt", "b.txt"]);
    const media = el.shadowRoot.querySelector('[data-folder-path="media"]');
    expect(media.textContent).to.include("2 files, 1 folder");
    media.querySelector(".fname").click();
    await waitUntil(() => el.folder === "media" && names(el).includes("c.txt"));
    expect(names(el)).to.deep.equal(["course-a", "c.txt"]);
    await waitUntil(
      () => el.shadowRoot.activeElement?.textContent.trim() === "media",
      "the focus is where the folder is named",
    );
    const crumb = el.shadowRoot.querySelector('.crumbs [data-folder=""]');
    crumb.click();
    await waitUntil(() => names(el).includes("a.txt"));
    expect(el.folder).to.equal("");
  });

  it("shows every file with its folder in All files, and in a search", async () => {
    const el = await section();
    el.shadowRoot.querySelector('[data-view="all"]').click();
    await waitUntil(() => names(el).length === 4 && !el.loading);
    expect(calls.at(-1)[1].folder).to.equal(undefined);
    expect(
      all(el, ".where")
        .map((n) => n.textContent)
        .sort(),
    ).to.deep.equal([
      "files",
      "files",
      "files / media",
      "files / media / course-a",
    ]);
    el.shadowRoot.querySelector('[data-view="folders"]').click();
    await waitUntil(() => names(el).includes("empty"));
    el.filterNameContains = "media";
    await el.refreshFiles();
    await el.updateComplete;
    expect(names(el).sort()).to.deep.equal(["c.txt", "d.txt"]);
    expect(all(el, ".where")).to.have.length(2);
    expect(el.shadowRoot.querySelector(".status").textContent).to.include(
      "Results from every folder",
    );
  });

  it("is the flat list it was on a backend without folders", async () => {
    supported = false;
    const el = await section();
    expect(calls.every(([, params]) => params.folder === undefined)).to.equal(
      true,
    );
    expect(names(el)).to.have.length(4);
    expect(el.shadowRoot.querySelector(".places")).to.equal(null);
    el._toggleSelectAll(true);
    expect(el.selectionActions.some((a) => a.id === "move")).to.equal(false);
  });

  it("goes back to files/ and says so when the open folder is gone", async () => {
    const el = await section();
    el.folder = "gone";
    await el.refreshFiles();
    expect(el.folder).to.equal("");
    expect(el.errorMessage).to.equal("That folder was not found");
    expect(names(el)).to.include("a.txt");
  });

  it("makes a folder in the open one, checking the name while it is typed", async () => {
    const el = await section();
    await el.openFolder("media");
    el.shadowRoot.querySelector(".new-folder").click();
    const ask = await dialog();
    expect(button(ask).disabled).to.equal(true);
    const name = () => ask.shadowRoot.querySelector("#name");
    for (const [typed, rule] of [
      ["my photos!", /only letters, numbers/],
      ["a/b", /only letters, numbers/],
      ["x".repeat(65), /at most 64/],
      ["course-a", /already exists/],
    ]) {
      say(name(), typed);
      await ask.updateComplete;
      expect(name().error, typed).to.equal(true);
      expect(name().errorMessage).to.match(rule);
      expect(button(ask).disabled).to.equal(true);
    }
    // spaces become dashes, as they do in an uploaded file's name
    say(name(), " course  b ");
    await ask.updateComplete;
    expect(name().error).to.equal(false);
    await expect(ask).shadowDom.to.be.accessible();
    await press(ask);
    await waitUntil(() => changes().length === 1);
    expect(changes()[0].slice(0, 2)).to.deep.equal([
      "@site/createSiteFolder",
      { folder: "files/media/course-b" },
    ]);
  });

  it("shows what uses the files before it moves them, and can leave it alone", async () => {
    uses = {
      pages: [{ id: "p1", title: "Week 1", locked: false }],
      otherPlaces: [{ type: "region", id: "r1", title: "Footer" }],
    };
    const el = await section();
    el._toggleRowSelected(el.rows[0], true);
    el._toggleRowSelected(el.rows[1], true);
    el.runAction("move");
    const ask = await dialog();
    const where = ask.shadowRoot.querySelector("#where");
    // files/ is where they are, so it is not offered
    expect(where.itemsList.map((o) => o.text)).to.deep.equal([
      "Choose a folder",
      "files / empty",
      "files / media",
      "files / media / course-a",
      "New folder…",
    ]);
    say(where, "files/media");
    await waitUntil(() => changes().length === 1);
    const asked = {
      operation: "move-files",
      files: ["u-a", "u-b"],
      folder: "files/media",
    };
    expect(changes()[0][1]).to.deep.equal({ ...asked, preview: true });
    await waitUntil(() => ask.shadowRoot.querySelector(".used"));
    const used = ask.shadowRoot.querySelector(".used").textContent;
    expect(used).to.include("2 pages and settings");
    expect(used).to.include("Week 1");
    expect(used).to.include("Region: Footer");
    // the button fades from its disabled color to its own
    await Promise.all(
      ask.shadowRoot.getAnimations().map((one) => one.finished),
    );
    await expect(ask).shadowDom.to.be.accessible();
    say(ask.shadowRoot.querySelector("#update"), false);
    await ask.updateComplete;
    expect(ask.shadowRoot.querySelector(".warn").textContent).to.include(
      "no longer be",
    );
    await press(ask);
    await waitUntil(() => changes().length === 2);
    expect(changes()[1][1]).to.deep.equal({
      ...asked,
      updateReferences: false,
    });
  });

  it("does not move over a locked page unless its links are left", async () => {
    uses = {
      pages: [{ id: "p1", title: "Week 1", locked: true }],
      otherPlaces: [],
    };
    const el = await section();
    el._toggleRowSelected(el.rows[0], true);
    el.runAction("move");
    const ask = await dialog();
    say(ask.shadowRoot.querySelector("#where"), "files/media");
    await waitUntil(() => ask.shadowRoot.querySelector(".used"));
    expect(button(ask).disabled).to.equal(true);
    expect(ask.shadowRoot.querySelector(".used").textContent).to.include(
      "(locked)",
    );
    say(ask.shadowRoot.querySelector("#update"), false);
    await ask.updateComplete;
    expect(button(ask).disabled).to.equal(false);
    ask.shadowRoot.querySelector(".cancel").click();
    await waitUntil(() => !ask.isConnected);
    expect(changes()).to.have.length(1);
  });

  it("moves into a folder that is made on the way", async () => {
    const el = await section();
    el._toggleRowSelected(el.rows[0], true);
    el.runAction("move");
    const ask = await dialog();
    say(ask.shadowRoot.querySelector("#where"), "::new");
    await waitUntil(() => ask.shadowRoot.querySelector("#name"));
    say(ask.shadowRoot.querySelector("#name"), "files/2026/fall");
    await press(ask);
    await waitUntil(() => changes().length === 2);
    expect(changes()[1][1].folder).to.equal("files/2026/fall");
    expect(changes()[1][1].updateReferences).to.equal(true);
  });

  it("renames with F2, deletes an empty folder with Delete, goes up with Alt+Up", async () => {
    const el = await section();
    const key = (path, init) =>
      el.shadowRoot
        .querySelector(`[data-folder-path="${path}"] .fname`)
        .dispatchEvent(
          new KeyboardEvent("keydown", {
            bubbles: true,
            composed: true,
            cancelable: true,
            ...init,
          }),
        );
    key("media", { key: "F2" });
    const ask = await dialog();
    say(ask.shadowRoot.querySelector("#name"), "videos");
    await press(ask);
    await waitUntil(() => changes().length === 2 && !el.busy);
    expect(changes()[1][1]).to.deep.equal({
      operation: "rename",
      folder: "files/media",
      newName: "videos",
      updateReferences: true,
    });
    // one with something in it stays
    key("media", { key: "Delete" });
    await el.updateComplete;
    expect(changes()).to.have.length(2);
    key("empty", { key: "Delete" });
    await waitUntil(() => changes().length === 3 && !el.busy);
    expect(changes()[2]).to.deep.equal([
      "@site/deleteSiteFolder",
      {},
      "?folder=files%2Fempty",
    ]);
    await el.openFolder("media");
    key("media/course-a", { key: "ArrowUp", altKey: true });
    await waitUntil(() => el.folder === "");
  });

  it("uploads into the open folder, not into one with a refused name", async () => {
    const el = await section();
    el.nodeId = "item-1";
    await el.openFolder("media");
    await el.updateComplete;
    const field = el.shadowRoot.querySelector("hax-upload-field");
    expect(field.uploadFolder).to.equal("media");
    expect(el.addArea.label).to.equal("Drop files into media or");
    expect(el.addArea.disabled).to.equal(false);
    el.folder = "My Photos";
    await el.updateComplete;
    expect(el.addArea.disabled).to.equal(true);
    expect(el._folderNote).to.include("until this folder is renamed");
  });

  it("works as cards and is accessible in both layouts", async () => {
    const el = await section();
    await expect(el).shadowDom.to.be.accessible();
    el.parentNode.style.width = "360px";
    await waitUntil(() => el.compact);
    await el.updateComplete;
    expect(names(el)).to.deep.equal(["empty", "media", "a.txt", "b.txt"]);
    await expect(el).shadowDom.to.be.accessible();
    el.shadowRoot.querySelector(".card.folder:nth-child(2) .meta").click();
    await waitUntil(() => el.folder === "media");
  });
});
