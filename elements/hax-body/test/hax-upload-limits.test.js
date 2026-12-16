import { fixture, expect, html } from "@open-wc/testing";
import { HAXStore } from "../lib/hax-store.js";
import "../lib/hax-upload-field.js";

// haxtheweb/issues#3542 A13: a file over the site's size limit was sent in
// full and then refused with "the server did not accept it"

const MB = 1024 * 1024;

describe("HAXStore upload limits", () => {
  afterEach(() => {
    HAXStore.setUploadLimits(null);
  });

  it("refuses nothing while the limit is not known", () => {
    HAXStore.setUploadLimits(null);
    expect(
      HAXStore.uploadRefusal({ name: "big.png", size: 500 * MB }),
    ).to.equal("");
  });

  it("ignores a limit that is not a positive number", () => {
    HAXStore.setUploadLimits({ maxUploadSizeMb: "lots" });
    expect(HAXStore.uploadLimits).to.equal(null);
    HAXStore.setUploadLimits({ maxUploadSizeMb: 0 });
    expect(HAXStore.uploadLimits).to.equal(null);
  });

  it("names the file's size and the limit when it is too large", () => {
    HAXStore.setUploadLimits({ maxUploadSizeMb: 100 });
    expect(HAXStore.uploadRefusal({ name: "ok.png", size: 100 * MB })).to.equal(
      "",
    );
    expect(
      HAXStore.uploadRefusal({ name: "big.png", size: 150 * MB }),
    ).to.equal("the file is 150 MB, and this site takes files up to 100 MB");
    HAXStore.setUploadLimits({ maxUploadSizeMb: 2 });
    expect(
      HAXStore.uploadRefusal({ name: "big.png", size: 2.5 * MB }),
    ).to.equal("the file is 2.5 MB, and this site takes files up to 2 MB");
  });
});

describe("hax-upload-field refuses an oversized file before sending it", () => {
  afterEach(() => {
    HAXStore.setUploadLimits(null);
  });

  it("cancels the upload and says why, once", async () => {
    const el = await fixture(
      html`<hax-upload-field quiet-failures></hax-upload-field>`,
    );
    HAXStore.setUploadLimits({ maxUploadSizeMb: 1 });
    const failures = [];
    let started = 0;
    el.addEventListener("hax-upload-failed", (e) => failures.push(e.detail));
    el.addEventListener("hax-upload-start", () => started++);
    const original = HAXStore.toast;
    let toasted = 0;
    HAXStore.toast = () => toasted++;
    const evt = new CustomEvent("upload-before", {
      cancelable: true,
      detail: { file: { name: "big.png", size: 3 * MB, type: "image/png" } },
    });
    try {
      el._fileAboutToUpload(evt);
    } finally {
      HAXStore.toast = original;
    }
    expect(evt.defaultPrevented).to.equal(true);
    expect(started).to.equal(0);
    expect(failures).to.have.length(1);
    expect(failures[0].message).to.equal(
      "Could not upload big.png: the file is 3.0 MB, and this site takes files up to 1 MB",
    );
    // the Files page shows it in place, so no toast on top
    expect(toasted).to.equal(0);
  });
});
