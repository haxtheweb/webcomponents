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
