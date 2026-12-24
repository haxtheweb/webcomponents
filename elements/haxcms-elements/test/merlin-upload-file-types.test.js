// Merlin's "Upload a file": once a file is picked, an image or video offers
// to go in the page as one, not only as a link
import { expect } from "@open-wc/testing";
import { SuperDaemonInstance } from "@haxtheweb/super-daemon/super-daemon.js";
import "../lib/core/haxcms-site-editor-ui.js";

describe("Merlin upload a file", () => {
  let el;
  let program;
  before(() => {
    el = globalThis.document.createElement("haxcms-site-editor-ui");
    globalThis.document.body.appendChild(el);
    program = SuperDaemonInstance.allItems.find(
      (item) => item.value && item.value.machineName === "hax-agent",
    ).value.program;
  });
  after(() => el.remove());

  // the block type each "insert in page" result asks the upload for
  const insertTypes = async (type) =>
    (await program("", { operation: "file-selected", type }))
      .map((result) => result.value.args)
      .filter((args) => args && args[1] === "insert-file")
      .map((args) => args[2]);

  ["mp4", "webm", "mov"].forEach((type) => {
    it(`offers ${type} as a video`, async () => {
      expect(await insertTypes(type)).to.deep.equal(["video"]);
    });
  });

  ["png", "jpg", "gif", "webp"].forEach((type) => {
    it(`offers ${type} as an image`, async () => {
      expect(await insertTypes(type)).to.deep.equal(["image"]);
    });
  });
});
