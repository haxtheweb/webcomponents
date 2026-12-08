import { fixture, expect, html, waitUntil } from "@open-wc/testing";
import { HAXStore } from "../lib/hax-store.js";
import "../lib/hax-image-drop-choice.js";
import "@haxtheweb/media-image/media-image.js";

const labels = {
  imagesDropped: "{count} images dropped",
  whatShouldHappen: "What should happen with this image?",
  replaceImage: "Replace image",
  replaceImageDesc: "Keeps caption, citation and style",
  addBelow: "Add below",
  addBelowDesc: "A new image right after this one",
  addThemBelow: "Add them below",
  addThemBelowDesc: "Each as its own image after this one",
  makeGallery: "Make a gallery",
  makeGalleryDesc: "This image plus the new one",
  makeGalleryManyDesc: "This image plus the {count} new ones",
  cancel: "Cancel",
};

describe("hax-image-drop-choice", () => {
  let chooser, target;
  beforeEach(async () => {
    const wrap = await fixture(html`
      <div>
        <media-image source="files/old.jpg" alt="Old"></media-image>
        <hax-image-drop-choice></hax-image-drop-choice>
      </div>
    `);
    target = wrap.querySelector("media-image");
    chooser = wrap.querySelector("hax-image-drop-choice");
  });

  it("offers replace, add below and gallery for one file", async () => {
    const answer = chooser.present(
      target,
      [{ source: "files/new.webp", name: "new.webp" }],
      labels,
    );
    await chooser.updateComplete;
    const choices = [...chooser.shadowRoot.querySelectorAll("ul button")].map(
      (b) => b.getAttribute("data-choice"),
    );
    expect(choices).to.deep.equal(["replace", "below", "gallery"]);
    expect(chooser.shadowRoot.querySelector("h2").textContent).to.equal(
      "new.webp",
    );
    chooser.shadowRoot.querySelector('[data-choice="below"]').click();
    expect(await answer).to.equal("below");
    expect(chooser.open).to.equal(false);
  });

  it("leaves replace out when several files are dropped", async () => {
    chooser.present(
      target,
      [
        { source: "files/a.webp", name: "a.webp" },
        { source: "files/b.webp", name: "b.webp" },
      ],
      labels,
    );
    await chooser.updateComplete;
    const choices = [...chooser.shadowRoot.querySelectorAll("ul button")].map(
      (b) => b.getAttribute("data-choice"),
    );
    expect(choices).to.deep.equal(["below", "gallery"]);
    expect(chooser.shadowRoot.querySelector("h2").textContent).to.equal(
      "2 images dropped",
    );
    chooser._choose("cancel");
  });

  it("asks about media with a playlist choice and no image thumbs", async () => {
    chooser.present(
      target,
      [{ source: "files/new.mp4", name: "new.mp4", type: "video/mp4" }],
      { ...labels, makeGallery: "Make a playlist" },
      "media",
    );
    await chooser.updateComplete;
    const root = chooser.shadowRoot;
    expect(chooser.kind).to.equal("media");
    expect(root.querySelector(".thumbs img")).to.equal(null);
    expect(
      root.querySelector(".thumbs simple-icon-lite").getAttribute("icon"),
    ).to.equal("av:movie");
    const playlist = root.querySelector('[data-choice="gallery"]');
    expect(playlist.querySelector(".choice-label").textContent).to.equal(
      "Make a playlist",
    );
    expect(
      playlist.querySelector("simple-icon-lite").getAttribute("icon"),
    ).to.equal("av:playlist-play");
    chooser._choose("cancel");
    // an image question afterwards is an image question again
    chooser.present(
      target,
      [{ source: "files/new.webp", name: "new.webp" }],
      labels,
    );
    await chooser.updateComplete;
    expect(chooser.kind).to.equal("image");
    expect(root.querySelector(".thumbs img")).to.not.equal(null);
    chooser._choose("cancel");
  });

  it("picks by number key and cancels with Escape", async () => {
    let answer = chooser.present(
      target,
      [{ source: "files/new.webp", name: "new.webp" }],
      labels,
    );
    await chooser.updateComplete;
    const dialog = chooser.shadowRoot.querySelector("[role=dialog]");
    dialog.dispatchEvent(
      new KeyboardEvent("keydown", { key: "3", bubbles: true }),
    );
    expect(await answer).to.equal("gallery");
    answer = chooser.present(
      target,
      [{ source: "files/new.webp", name: "new.webp" }],
      labels,
    );
    await chooser.updateComplete;
    chooser.shadowRoot
      .querySelector("[role=dialog]")
      .dispatchEvent(
        new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
      );
    expect(await answer).to.equal("cancel");
  });

  it("moves between choices with arrow keys", async () => {
    const answer = chooser.present(
      target,
      [{ source: "files/new.webp", name: "new.webp" }],
      labels,
    );
    await chooser.updateComplete;
    const root = chooser.shadowRoot;
    const buttons = [...root.querySelectorAll("ul button")];
    await waitUntil(() => root.activeElement === buttons[0]);
    const dialog = root.querySelector("[role=dialog]");
    dialog.dispatchEvent(
      new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }),
    );
    expect(root.activeElement).to.equal(buttons[1]);
    dialog.dispatchEvent(
      new KeyboardEvent("keydown", { key: "ArrowUp", bubbles: true }),
    );
    dialog.dispatchEvent(
      new KeyboardEvent("keydown", { key: "ArrowUp", bubbles: true }),
    );
    // wraps around to the last one
    expect(root.activeElement).to.equal(buttons[2]);
    chooser._choose("cancel");
    expect(await answer).to.equal("cancel");
  });

  it("looks like the file drop chooser", async () => {
    chooser.present(
      target,
      [{ source: "files/new.webp", name: "new.webp" }],
      labels,
    );
    await chooser.updateComplete;
    const root = chooser.shadowRoot;
    const first = root.querySelector("ul button");
    expect(first.classList.contains("choice")).to.equal(true);
    expect(first.querySelector(".choice-label").textContent).to.equal(
      "Replace image",
    );
    expect(first.querySelector(".choice-desc").textContent).to.equal(
      "Keeps caption, citation and style",
    );
    expect(first.querySelector("kbd.hax-ui-kbd").textContent).to.equal("1");
    expect(root.querySelector(".foot .hax-ui-btn")).to.not.equal(null);
    chooser._choose("cancel");
  });

  it("is accessible", async () => {
    chooser.present(
      target,
      [{ source: "files/new.webp", name: "new.webp" }],
      labels,
    );
    await chooser.updateComplete;
    await expect(chooser).shadowDom.to.be.accessible();
    chooser._choose("cancel");
  });
});

describe("HAXStore image drop choices", () => {
  let saved = {};
  function stash(key) {
    if (!(key in saved)) {
      saved[key] = HAXStore[key];
    }
  }
  let host, img, ph, toasts;
  beforeEach(async () => {
    stash("activePlaceHolder");
    stash("activeNode");
    stash("activeHaxBody");
    stash("toast");
    toasts = [];
    HAXStore.toast = (msg) => toasts.push(msg);
    HAXStore.activeHaxBody = null;
    host = await fixture(html`
      <div>
        <media-image
          slot="col-1"
          source="files/old.jpg"
          alt="Old beans"
          card
        ></media-image>
        <p></p>
      </div>
    `);
    img = host.querySelector("media-image");
    ph = host.querySelector("p");
  });
  afterEach(() => {
    for (let key in saved) {
      HAXStore[key] = saved[key];
      delete saved[key];
    }
  });

  it("replace keeps the image and its alt text", () => {
    HAXStore._applyImageDropChoice(
      "replace",
      img,
      [{ source: "files/new.webp", name: "new.webp" }],
      ph,
    );
    expect(host.querySelectorAll("media-image").length).to.equal(1);
    expect(img.getAttribute("source")).to.equal("files/new.webp");
    expect(img.getAttribute("alt")).to.equal("Old beans");
    expect(ph.isConnected).to.equal(false);
    expect(toasts.join(" ")).to.contain("alternative text");
  });

  it("add below puts new images right after, in the same slot and style", () => {
    HAXStore._applyImageDropChoice(
      "below",
      img,
      [
        { source: "files/a.webp", name: "a.webp" },
        { source: "files/b.webp", name: "b.webp" },
      ],
      ph,
    );
    const imgs = host.querySelectorAll("media-image");
    expect(imgs.length).to.equal(3);
    expect(imgs[0]).to.equal(img);
    expect(imgs[1].source).to.equal("files/a.webp");
    expect(imgs[2].source).to.equal("files/b.webp");
    expect(imgs[1].getAttribute("slot")).to.equal("col-1");
    expect(imgs[1].card).to.equal(true);
    expect(imgs[1].alt).to.equal("");
    expect(ph.isConnected).to.equal(false);
    expect(HAXStore.activeNode).to.equal(imgs[2]);
  });

  it("gallery wraps the original and every new image", () => {
    HAXStore.activeHaxBody = {
      haxReplaceNode: (oldNode, newNode) => {
        oldNode.parentNode.insertBefore(newNode, oldNode);
        oldNode.remove();
      },
    };
    HAXStore._applyImageDropChoice(
      "gallery",
      img,
      [
        { source: "files/a.webp", name: "a.webp" },
        { source: "files/b.webp", name: "b.webp" },
      ],
      ph,
    );
    const gallery = host.querySelector("image-gallery");
    expect(gallery).to.exist;
    expect(gallery.getAttribute("slot")).to.equal("col-1");
    const inside = gallery.querySelectorAll("media-image");
    expect(inside.length).to.equal(3);
    expect(inside[0].getAttribute("source")).to.equal("files/old.jpg");
    expect(inside[0].hasAttribute("slot")).to.equal(false);
    expect(inside[2].source).to.equal("files/b.webp");
    expect(ph.isConnected).to.equal(false);
  });

  it("cancel leaves the page as it was and says the file was kept", () => {
    HAXStore._applyImageDropChoice(
      "cancel",
      img,
      [{ source: "files/new.webp", name: "new.webp" }],
      ph,
    );
    expect(host.querySelectorAll("media-image").length).to.equal(1);
    expect(img.getAttribute("source")).to.equal("files/old.jpg");
    expect(ph.isConnected).to.equal(false);
    expect(toasts[0]).to.contain("uploaded to your site files");
  });
});
