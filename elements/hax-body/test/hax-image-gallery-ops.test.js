import { fixture, expect, html, oneEvent, waitUntil } from "@open-wc/testing";
import "../hax-body.js";
import "../lib/hax-plate-context.js";
import "@haxtheweb/media-image/media-image.js";
import "@haxtheweb/image-gallery/image-gallery.js";
import { HAXStore } from "../lib/hax-store.js";

const img = (name) =>
  html`<media-image source="files/${name}.jpg" alt="${name}"></media-image>`;

describe("hax-body image galleries", () => {
  let el;
  beforeEach(async () => {
    el = await fixture(
      html`<hax-body
        ><p>Before</p>
        ${img("one")} ${img("two")}
        <p>After</p></hax-body
      >`,
    );
    await el.updateComplete;
  });

  it("Make image gallery wraps only the given image, where it was", async () => {
    const [one] = el.querySelectorAll(":scope > media-image");
    const gallery = await el.haxMakeImageGallery([one]);
    expect(gallery.tagName).to.equal("IMAGE-GALLERY");
    expect([...gallery.children]).to.deep.equal([one]);
    expect(gallery.previousElementSibling.textContent).to.equal("Before");
    // the other image stays on the page
    expect(el.querySelectorAll(":scope > media-image").length).to.equal(1);
    expect(HAXStore.activeNode).to.equal(gallery);
  });

  it("a gallery in a grid column keeps the column", async () => {
    const [one] = el.querySelectorAll(":scope > media-image");
    one.setAttribute("slot", "col-2");
    const gallery = await el.haxMakeImageGallery([one]);
    expect(gallery.getAttribute("slot")).to.equal("col-2");
    expect(one.hasAttribute("slot")).to.equal(false);
  });

  it("Split into images puts every image back in order and removes the gallery", async () => {
    const [one, two] = el.querySelectorAll(":scope > media-image");
    const gallery = await el.haxMakeImageGallery([one, two]);
    gallery.setAttribute("slot", "col-1");
    const images = await el.haxSplitImageGallery(gallery);
    expect(images).to.deep.equal([one, two]);
    expect(gallery.isConnected).to.equal(false);
    expect(one.nextElementSibling).to.equal(two);
    expect(one.getAttribute("slot")).to.equal("col-1");
    expect(HAXStore.activeNode).to.equal(one);
  });

  it("only an image that is not in a gallery is loose", async () => {
    const [one, two] = el.querySelectorAll(":scope > media-image");
    expect(el._isLooseImage(one)).to.equal(true);
    expect(el._isLooseImage(el.querySelector("p"))).to.equal(false);
    const gallery = await el.haxMakeImageGallery([two]);
    expect(el._isLooseImage(two)).to.equal(false);
    expect(el._isLooseImage(gallery)).to.equal(false);
  });

  it("the block bar sits on a gallery image's tile, not on the hidden child", async () => {
    const [one, two] = el.querySelectorAll(":scope > media-image");
    const gallery = await el.haxMakeImageGallery([one, two]);
    await gallery.updateComplete;
    await waitUntil(() => gallery.images.length === 2);
    await gallery.updateComplete;
    const target = el._contextTarget(two);
    expect(target).to.not.equal(two);
    expect(target.getAttribute("data-index")).to.equal("1");
    expect(target.hasAttribute("data-hax-child-active")).to.equal(true);
    // another block becoming active clears the tile
    expect(el._contextTarget(el.querySelector("p"))).to.equal(
      el.querySelector("p"),
    );
    expect(target.hasAttribute("data-hax-child-active")).to.equal(false);
  });
});

describe("hax-plate-context gallery items", () => {
  const menu = async (node) => {
    const bar = await fixture(html`<hax-plate-context></hax-plate-context>`);
    bar.activeNode = node;
    await bar.updateComplete;
    bar.shadowRoot.querySelector("#layout").click();
    await bar.updateComplete;
    const items = [...bar.shadowRoot.querySelectorAll(".mi")];
    return {
      bar: bar,
      make: items.find((b) => b.textContent.includes("Make image gallery")),
      split: items.find((b) => b.textContent.includes("Split into images")),
    };
  };

  it("on an image: Make is on, Split says galleries only", async () => {
    const holder = await fixture(html`<div>${img("one")}</div>`);
    const { bar, make, split } = await menu(holder.firstElementChild);
    expect(make.disabled).to.equal(false);
    expect(split.disabled).to.equal(true);
    expect(split.textContent).to.include("Galleries only");
    setTimeout(() => make.click());
    const e = await oneEvent(bar, "hax-context-item-selected");
    expect(e.detail.eventName).to.equal("hax-make-gallery");
  });

  it("on an image in a gallery: Split is on, Make says in a gallery", async () => {
    const holder = await fixture(
      html`<image-gallery>${img("one")}${img("two")}</image-gallery>`,
    );
    const { bar, make, split } = await menu(holder.firstElementChild);
    expect(make.disabled).to.equal(true);
    expect(make.textContent).to.include("In a gallery");
    expect(split.disabled).to.equal(false);
    setTimeout(() => split.click());
    const e = await oneEvent(bar, "hax-context-item-selected");
    expect(e.detail.eventName).to.equal("hax-split-gallery");
  });

  it("on a paragraph: both are off and say why", async () => {
    const holder = await fixture(html`<div><p>Text</p></div>`);
    const { make, split } = await menu(holder.firstElementChild);
    expect(make.disabled).to.equal(true);
    expect(make.textContent).to.include("Images only");
    expect(split.disabled).to.equal(true);
  });
});
