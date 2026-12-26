// The demo keeps its files in the page, so Files' folder actions can be tried
// on the preview site (haxtheweb/issues#3525)
import { expect } from "@open-wc/testing";
import { DemoFiles } from "../lib/core/utils/haxcms-demo-files.js";

const LIST = new URL(
  "../demo/dist/dev/site-api/listFiles.json",
  import.meta.url,
).href;

describe("haxcms demo files", () => {
  let demo, saved;
  beforeEach(async () => {
    saved = globalThis.store;
    globalThis.store = {
      manifest: {
        items: ["One", "Two", "Three"].map((title) => ({ id: title, title })),
      },
    };
    demo = new DemoFiles((await (await fetch(LIST)).json()).data.files);
  });
  afterEach(() => {
    globalThis.store = saved;
  });
  const names = (folder) =>
    demo.listFiles({ folder }).data.files.map((file) => file.name);
  const uuid = (name) => demo.files.find((file) => file.name === name).uuid;

  it("starts with folders inside folders and an empty one", () => {
    const top = demo.listFiles({ folder: "files" }).data;
    expect(top.folders.map((one) => one.name)).to.deep.equal([
      "archive",
      "branding",
      "placeholders",
      "posters",
    ]);
    const posters = top.folders[3];
    expect([posters.files, posters.folders]).to.deep.equal([6, 1]);
    expect(demo.listFiles({}).data.total).to.equal(20);
  });

  it("makes, fills, renames and deletes folders", () => {
    expect(demo.createSiteFolder({ folder: "files/new/in" }).status).to.equal(
      200,
    );
    expect(demo.createSiteFolder({ folder: "files/a b" }).status).to.equal(400);
    const move = {
      operation: "move-files",
      files: [uuid("future-traveler.png")],
      folder: "files/new/in",
    };
    demo.updateSiteFolder({ ...move, preview: true });
    expect(names("files/new/in")).to.deep.equal([]);
    demo.updateSiteFolder(move);
    expect(names("files/new/in")).to.deep.equal(["future-traveler.png"]);
    const full = demo.deleteSiteFolder({}, "?folder=files%2Fnew");
    expect(full.status).to.equal(409);
    demo.updateSiteFolder({
      operation: "rename",
      folder: "files/new",
      newName: "old",
    });
    expect(names("files/old/in")).to.deep.equal(["future-traveler.png"]);
    expect(demo.listFiles({ folder: "files/new" }).status).to.equal(404);
    expect(
      demo.deleteSiteFolder({}, "?folder=files%2Farchive").status,
    ).to.equal(200);
  });

  it("says which pages use a file, and stops at a locked one", () => {
    const move = (name, more) =>
      demo.updateSiteFolder({
        operation: "move-files",
        files: [uuid(name)],
        folder: "files/archive",
        ...more,
      });
    const seen = move("placeholder-3x2.svg", { preview: true }).data;
    expect(seen.pages.map((page) => page.title)).to.deep.equal(["One", "Two"]);
    expect(move("placeholder-3x2.svg").data.pagesUpdated).to.equal(2);
    expect(move("hax-logo-still.png").status).to.equal(423);
    expect(
      move("hax-logo-still.png", { updateReferences: false }).status,
    ).to.equal(200);
  });
});
