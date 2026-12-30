import { fixture, expect, html } from "@open-wc/testing";
import { HAXStore } from "../lib/hax-store.js";
import "../lib/hax-tray-upload.js";

// haxtheweb/issues#3401: an upload that never reached a server (status 0)
// must not be reported as the server refusing the file

async function failedToast(detail) {
  const el = await fixture(html`<hax-tray-upload></hax-tray-upload>`);
  const original = HAXStore.toast;
  let message = "";
  HAXStore.toast = (msg) => {
    message = msg;
  };
  try {
    el._uploadFailed({ detail });
  } finally {
    HAXStore.toast = original;
  }
  return { el, message };
}

describe("hax-tray-upload failed upload toast", () => {
  it("says the server could not be reached when there was no answer", async () => {
    const { el, message } = await failedToast({
      file: { name: "photo.jpg" },
      xhr: { status: 0, responseText: "" },
    });
    expect(message).to.equal(
      el.t.uploadOfFileFailed
        .replace("{name}", "photo.jpg")
        .replace("{reason}", el.t.uploadServerUnreachable),
    );
  });

  it("keeps the generic reason for a cancelled upload", async () => {
    const { el, message } = await failedToast({
      file: { name: "photo.jpg" },
      xhr: { status: 0, responseText: "" },
      aborted: true,
    });
    expect(message).to.equal(
      el.t.uploadOfFileFailed
        .replace("{name}", "photo.jpg")
        .replace("{reason}", el.t.uploadFailedReason),
    );
  });

  it("keeps the generic reason when the server answers with an error", async () => {
    const { el, message } = await failedToast({
      file: { name: "photo.jpg" },
      xhr: { status: 500, responseText: "<html>500</html>" },
    });
    expect(message).to.contain("photo.jpg");
    expect(message).to.not.contain(el.t.uploadServerUnreachable);
  });
});

describe("hax-tray-upload type of the next file", () => {
  afterEach(() => {
    HAXStore.activePlaceHolderOperationType = null;
    HAXStore.activePlaceHolder = null;
  });

  it("a refused image upload does not make the next file an image", async () => {
    HAXStore.activePlaceHolderOperationType = "image";
    await failedToast({
      file: { name: "photo.jpg" },
      xhr: { status: 500, responseText: "" },
    });
    expect(HAXStore.activePlaceHolderOperationType).to.equal(null);
  });

  it("a page drop starts without an earlier upload's type", async () => {
    const el = await fixture(html`<hax-tray-upload></hax-tray-upload>`);
    let dropped = 0;
    el.shadowRoot.querySelector("#fileupload").handleDrop = () => {
      dropped += 1;
    };
    HAXStore.activePlaceHolderOperationType = "image";
    el._placeHolderFileDrop({
      detail: { placeHolderElement: null, dataTransfer: { files: [] } },
    });
    expect(dropped).to.equal(1);
    expect(HAXStore.activePlaceHolderOperationType).to.equal(null);
  });
});

describe("hax-tray-upload image batch order", () => {
  it("keeps the order the files were dropped in, however uploads finish", async () => {
    // haxtheweb/issues#3542 D4: green then blue made a gallery of blue, green
    const el = await fixture(html`<hax-tray-upload></hax-tray-upload>`);
    const green = { name: "green.png", size: 10 };
    const blue = { name: "blue.png", size: 20 };
    const again = { name: "green.png", size: 10 };
    el.__imageBatchOrder = [green, blue, again].map((f) => el._batchKey(f));
    // uploads report back blue first, then the two greens (one wrapped)
    el.__imageBatch = [
      { url: "b", key: el._batchKey({ _file: blue, name: "blue.png" }) },
      { url: "g1", key: el._batchKey(green) },
      { url: "g2", key: el._batchKey(again) },
    ];
    el._orderImageBatch();
    expect(el.__imageBatch.map((i) => i.url)).to.deep.equal(["g1", "b", "g2"]);
  });
});

// haxtheweb/issues#3596: files dropped together went missing when an earlier
// upload had left its go-ahead behind
describe("hax-tray-upload files dropped together", () => {
  const waiting = (name) => ({
    name,
    status: "Pending",
    complete: false,
    error: "",
    abort: false,
    xhr: null,
    _file: new File(["x"], name, { type: "image/png" }),
  });

  it("the first file's answer keeps the ones still waiting", async () => {
    const el = await fixture(html`<hax-tray-upload></hax-tray-upload>`);
    const queue = el.shadowRoot.querySelector("#fileupload");
    const one = { ...waiting("one.png"), complete: true };
    const two = waiting("two.png");
    const failed = { ...waiting("old.png"), error: "Upload failed" };
    queue.files = [failed, one, two];
    await el._fileUploadResponse({
      detail: {
        file: one._file,
        xhr: {
          status: 200,
          response: JSON.stringify({
            status: 200,
            data: { file: { url: "files/one.png" } },
          }),
        },
      },
    });
    expect(queue.files.map((f) => f.name)).to.deep.equal(["two.png"]);
  });

  it("a page drop starts without an earlier upload's go-ahead", async () => {
    const el = await fixture(html`<hax-tray-upload></hax-tray-upload>`);
    el.__allowUpload = true;
    let allowed = null;
    el.shadowRoot.querySelector("#fileupload").handleDrop = () => {
      allowed = el.__allowUpload;
    };
    el._placeHolderFileDrop({
      detail: { placeHolderElement: null, dataTransfer: { files: [] } },
    });
    expect(allowed).to.equal(false);
  });
});
