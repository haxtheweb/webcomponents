import { fixture, expect, html, oneEvent, waitUntil } from "@open-wc/testing";
import { HAXStore } from "../lib/hax-store.js";
import "../lib/hax-tray-upload.js";
import "../lib/hax-tray-files.js";

// The tray's Files view uploads into the library only. A batch of files
// must not be inserted into the page (each image used to replace the one
// before it), the list must catch up as files land, and the copy must not
// also answer page drops meant for the Blocks view's upload field.

function response(status, name = "photo.jpg") {
  return {
    detail: {
      file: { name, type: "image/jpeg" },
      xhr: {
        status,
        response: JSON.stringify({ data: { file: { url: `files/${name}` } } }),
        responseText: "",
      },
    },
  };
}

describe("hax-tray-upload upload-only", () => {
  let insertLogic;
  let toast;
  beforeEach(() => {
    insertLogic = HAXStore.insertLogicFromValues;
    toast = HAXStore.toast;
  });
  afterEach(() => {
    HAXStore.insertLogicFromValues = insertLogic;
    HAXStore.toast = toast;
  });

  it("does not answer page drops or page uploads", async () => {
    const el = await fixture(
      html`<hax-tray-upload upload-only></hax-tray-upload>`,
    );
    expect(el.uploadOnly).to.equal(true);
    expect(el.__winEvents).to.not.have.property("place-holder-file-drop");
    expect(el.__winEvents).to.not.have.property("hax-file-upload");
    const plain = await fixture(html`<hax-tray-upload></hax-tray-upload>`);
    expect(plain.__winEvents).to.have.property("place-holder-file-drop");
    expect(plain.__winEvents).to.have.property("hax-file-upload");
  });

  it("reports each uploaded file and inserts nothing", async () => {
    const el = await fixture(
      html`<hax-tray-upload upload-only></hax-tray-upload>`,
    );
    let inserted = 0;
    HAXStore.insertLogicFromValues = () => {
      inserted += 1;
      return true;
    };
    const heard = oneEvent(el, "hax-tray-upload-response");
    await el._fileUploadResponse(response(200, "one.jpg"));
    const event = await heard;
    expect(event.detail.ok).to.equal(true);
    expect(event.detail.file.name).to.equal("one.jpg");
    await el._fileUploadResponse(response(200, "two.jpg"));
    expect(inserted).to.equal(0);
  });

  it("reports a refused file without touching the page", async () => {
    const el = await fixture(
      html`<hax-tray-upload upload-only></hax-tray-upload>`,
    );
    const p = globalThis.document.createElement("p");
    globalThis.document.body.appendChild(p);
    HAXStore.activePlaceHolder = p;
    let message = "";
    HAXStore.toast = (msg) => {
      message = msg;
    };
    const heard = oneEvent(el, "hax-tray-upload-response");
    await el._fileUploadResponse(response(500));
    const event = await heard;
    expect(event.detail.ok).to.equal(false);
    expect(message).to.contain("photo.jpg");
    expect(p.isConnected).to.equal(true);
    p.remove();
    HAXStore.activePlaceHolder = null;
  });
});

describe("hax-tray-files after an upload", () => {
  it("reloads the site's files and counts the batch", async () => {
    const el = await fixture(html`<hax-tray-files></hax-tray-files>`);
    let loads = 0;
    el._load = () => {
      loads += 1;
    };
    Object.defineProperty(el, "isSiteFiles", { get: () => true });
    const messages = [];
    const toast = HAXStore.toast;
    HAXStore.toast = (msg) => messages.push(msg);
    try {
      const fire = (ok) =>
        el.dispatchEvent(
          new CustomEvent("hax-tray-upload-response", {
            bubbles: true,
            composed: true,
            detail: { ok, file: { name: "a.jpg" } },
          }),
        );
      fire(true);
      fire(true);
      fire(false);
      await waitUntil(() => loads > 0, "list did not reload");
      expect(messages).to.deep.equal([
        el.t.fileUploadedCount,
        el.t.filesUploadedCount.replace("{n}", "2"),
      ]);
    } finally {
      HAXStore.toast = toast;
    }
  });
});

describe("hax-tray-upload batches picked together (Blocks view)", () => {
  const file = (name, type) => new File(["x"], name, { type });
  let body;
  beforeEach(() => {
    body = HAXStore.activeHaxBody;
    const host = globalThis.document.createElement("div");
    globalThis.document.body.appendChild(host);
    HAXStore.activeHaxBody = {
      host,
      haxInsert: (tag) => {
        const node = globalThis.document.createElement(tag);
        host.appendChild(node);
        return node;
      },
    };
    HAXStore.activePlaceHolder = null;
  });
  afterEach(() => {
    HAXStore.activeHaxBody.host.remove();
    HAXStore.activeHaxBody = body;
  });

  it("two or more images picked in the field become one gallery batch", async () => {
    const el = await fixture(html`<hax-tray-upload></hax-tray-upload>`);
    const queue = el.shadowRoot.querySelector("#fileupload");
    queue.dispatchEvent(
      new CustomEvent("upload-queue", {
        bubbles: true,
        composed: true,
        detail: {
          files: [file("a.jpg", "image/jpeg"), file("b.png", "image/png")],
        },
      }),
    );
    expect(el.__imageBatchTotal).to.equal(2);
    expect(el.__imageBatchPlaceHolder.tagName).to.equal("P");
    expect(el.__imageBatchPlaceHolder.isConnected).to.equal(true);
  });

  it("a single file and an upload-only copy are not batched", async () => {
    const el = await fixture(html`<hax-tray-upload></hax-tray-upload>`);
    el._uploadQueued({ detail: { files: [file("a.jpg", "image/jpeg")] } });
    expect(el.__imageBatchTotal).to.equal(0);
    const only = await fixture(
      html`<hax-tray-upload upload-only></hax-tray-upload>`,
    );
    only._uploadQueued({
      detail: {
        files: [file("a.jpg", "image/jpeg"), file("b.jpg", "image/jpeg")],
      },
    });
    expect(only.__imageBatchTotal).to.equal(0);
  });

  it("leaves a batch a page drop already started alone", async () => {
    const el = await fixture(html`<hax-tray-upload></hax-tray-upload>`);
    const dropped = globalThis.document.createElement("p");
    el._startBatches(
      [file("a.jpg", "image/jpeg"), file("b.jpg", "image/jpeg")],
      dropped,
    );
    el._uploadQueued({
      detail: {
        files: [
          file("a.jpg", "image/jpeg"),
          file("b.jpg", "image/jpeg"),
          file("c.jpg", "image/jpeg"),
        ],
      },
    });
    expect(el.__imageBatchTotal).to.equal(2);
    expect(el.__imageBatchPlaceHolder).to.equal(dropped);
  });

  it("images and media picked together each get their own block", async () => {
    const el = await fixture(html`<hax-tray-upload></hax-tray-upload>`);
    el._uploadQueued({
      detail: {
        files: [
          file("a.jpg", "image/jpeg"),
          file("b.jpg", "image/jpeg"),
          file("c.mp4", "video/mp4"),
          file("d.mp3", "audio/mpeg"),
        ],
      },
    });
    expect(el.__imageBatchTotal).to.equal(2);
    expect(el.__mediaBatchTotal).to.equal(2);
    expect(el.__mediaBatchPlaceHolder).to.not.equal(el.__imageBatchPlaceHolder);
  });
  it("images dropped on a gallery join it instead of nesting a gallery", async () => {
    const el = await fixture(html`<hax-tray-upload></hax-tray-upload>`);
    const gallery = globalThis.document.createElement("image-gallery");
    const existing = globalThis.document.createElement("media-image");
    existing.setAttribute("source", "files/old.jpg");
    const ph = globalThis.document.createElement("media-image");
    ph.setAttribute("uploading", "");
    gallery.append(existing, ph);
    globalThis.document.body.appendChild(gallery);
    el._startBatches(
      [file("a.jpg", "image/jpeg"), file("b.jpg", "image/jpeg")],
      ph,
    );
    expect(el.__imageBatchGallery).to.equal(gallery);
    el._addBatchToGallery(gallery, ph, [
      { url: "files/a.jpg", name: "a.jpg" },
      { url: "files/b.jpg", name: "b.jpg" },
    ]);
    expect(gallery.querySelector("image-gallery")).to.equal(null);
    const images = [...gallery.children];
    expect(images.length).to.equal(3);
    expect(images.every((img) => img.tagName === "MEDIA-IMAGE")).to.equal(true);
    expect(images[1]).to.equal(ph);
    expect(ph.hasAttribute("uploading")).to.equal(false);
    expect(images[1].source).to.equal("files/a.jpg");
    expect(images[2].source).to.equal("files/b.jpg");
    gallery.remove();
  });

  it("media dropped on a playlist joins it; on a lone player it asks", async () => {
    const el = await fixture(html`<hax-tray-upload></hax-tray-upload>`);
    const playlist = globalThis.document.createElement("media-playlist");
    const ph = globalThis.document.createElement("video-player");
    ph.setAttribute("uploading", "");
    playlist.appendChild(ph);
    globalThis.document.body.appendChild(playlist);
    el._startBatches(
      [file("a.mp4", "video/mp4"), file("b.mp3", "audio/mpeg")],
      ph,
    );
    expect(el.__mediaBatchPlaylist).to.equal(playlist);
    expect(el.__mediaBatchTarget).to.equal(null);
    el._addBatchToPlaylist(playlist, ph, [
      { url: "files/a.mp4", name: "a.mp4", type: "video/mp4" },
      { url: "files/b.mp3", name: "b.mp3", type: "audio/mpeg" },
    ]);
    expect([...playlist.children].map((c) => c.tagName)).to.deep.equal([
      "VIDEO-PLAYER",
      "AUDIO-PLAYER",
    ]);
    expect(playlist.querySelector("media-playlist")).to.equal(null);
    playlist.remove();
    // a lone player
    const player = globalThis.document.createElement("video-player");
    const p = globalThis.document.createElement("p");
    globalThis.document.body.append(player, p);
    HAXStore.__mediaDropTarget = player;
    el._startBatches(
      [file("a.mp4", "video/mp4"), file("b.mp4", "video/mp4")],
      p,
    );
    expect(el.__mediaBatchTarget).to.equal(player);
    expect(el.__mediaBatchPlaylist).to.equal(null);
    el._resetMediaBatch();
    expect(HAXStore.__mediaDropTarget).to.equal(null);
    player.remove();
    p.remove();
  });
});
