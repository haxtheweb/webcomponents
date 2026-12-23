// Bulk file action confirmation (haxtheweb/issues#3121)
import { fixture, expect, html } from "@open-wc/testing";
import "../lib/core/haxcms-files-admin-dialog.js";
import { store } from "../lib/core/haxcms-site-store.js";
import { answerAdminDialogs } from "./fixtures/admin-dialog-answers.js";

describe("haxcms-files-admin-dialog bulk confirmation", () => {
  let el, restoreDialogs, prompts, ran;
  const rows = (n) =>
    Array.from({ length: n }, (_, i) => ({
      path: `files/img-${i}.png`,
      name: `img-${i}.png`,
    }));

  beforeEach(async () => {
    el = await fixture(
      html`<haxcms-files-admin-dialog></haxcms-files-admin-dialog>`,
    );
    prompts = [];
    ran = [];
    restoreDialogs = () => {};
    el._canScale = () => true;
    el._canConvertToJpg = () => true;
    el._runBulkOp = async (r) => {
      ran.push(r.length);
    };
  });
  afterEach(() => {
    restoreDialogs();
  });
  const answer = (value) => {
    restoreDialogs();
    restoreDialogs = answerAdminDialogs({
      confirm: (msg) => {
        prompts.push(msg);
        return value;
      },
    });
  };

  it("delete confirms with the item count and stops on cancel", async () => {
    answer(false);
    await el._onBulkDelete(rows(3));
    expect(prompts.length).to.equal(1);
    expect(prompts[0]).to.contain("3");
    expect(ran).to.deep.equal([]);
  });

  it("multi-file overwrite actions name the action and count, and run only when confirmed", async () => {
    answer(true);
    await el._onBulkScale(rows(4), "md").catch(() => {});
    await el._onBulkRotate(rows(4));
    await el._onBulkCompress(rows(4), "light").catch(() => {});
    await el._onBulkTransform(rows(4), "convert-jpg");
    expect(prompts.length).to.be.greaterThan(0);
    prompts.forEach((p) => expect(p).to.contain("4"));
    expect(prompts.some((p) => p.startsWith("Rotate 4 files"))).to.equal(true);
    expect(
      prompts.some((p) => p.startsWith("Convert to JPG 4 files")),
    ).to.equal(true);
  });

  it("cancelling a multi-file rotate does not run the operation", async () => {
    answer(false);
    await el._onBulkRotate(rows(2));
    expect(prompts.length).to.equal(1);
    expect(ran).to.deep.equal([]);
  });

  it("single-file overwrite actions are not prompted", async () => {
    answer(false);
    await el._onBulkRotate(rows(1));
    expect(prompts.length).to.equal(0);
    expect(ran).to.deep.equal([1]);
  });

  it("non-destructive duplicate is never prompted", async () => {
    answer(false);
    await el._onBulkDuplicate(rows(5));
    expect(prompts.length).to.equal(0);
    expect(ran).to.deep.equal([5]);
  });
});

// haxtheweb/issues#3559 S5
describe("haxcms-files-admin-dialog delete names the pages in use", () => {
  let manifest;
  let el;
  beforeEach(async () => {
    manifest = store.manifest;
    store.manifest = {
      items: [
        { id: "a", title: "Home", metadata: { files: ["u1"] } },
        { id: "b", title: "About", metadata: { files: ["u1", "u2"] } },
        { id: "c", title: "Empty", metadata: {} },
      ],
    };
    el = await fixture(
      html`<haxcms-files-admin-dialog></haxcms-files-admin-dialog>`,
    );
  });
  afterEach(() => {
    store.manifest = manifest;
  });

  it("lists them, and says nothing for a file no page uses", () => {
    expect(el._usedOnText([{ uuid: "u2" }])).to.contain("About");
    expect(el._usedOnText([{ uuid: "u1" }])).to.contain("Home, About");
    expect(el._usedOnText([{ uuid: "u3" }])).to.equal("");
    expect(el._usedOnText([{ name: "no-uuid.png" }])).to.equal("");
  });
});
