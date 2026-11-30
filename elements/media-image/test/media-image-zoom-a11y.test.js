import { fixture, expect, html, waitUntil } from "@open-wc/testing";
import "../media-image.js";

// the zoomable image is a keyboard stop, so it is a named button that opens a dialog
describe("media-image zoom button", () => {
  const zoomTarget = (el) => el.shadowRoot.querySelector("media-image-image");

  it("names the zoom button with the alt text", async () => {
    const el = await fixture(
      html`<media-image
        source="https://example.com/a.jpg"
        alt="A red helmet"
      ></media-image>`,
    );
    const img = zoomTarget(el);
    expect(img.getAttribute("tabindex")).to.equal("0");
    expect(img.getAttribute("role")).to.equal("button");
    expect(img.getAttribute("aria-haspopup")).to.equal("dialog");
    expect(img.getAttribute("aria-label")).to.equal("A red helmet");
  });

  it("falls back to a generic name when there is no alt or title", async () => {
    const el = await fixture(
      html`<media-image source="https://example.com/a.jpg"></media-image>`,
    );
    const img = zoomTarget(el);
    expect(img.getAttribute("aria-label")).to.equal("Zoom image");
  });

  it("is not a button when zoom is off", async () => {
    const el = await fixture(
      html`<media-image
        source="https://example.com/a.jpg"
        alt="x"
        disable-zoom
      ></media-image>`,
    );
    await waitUntil(() => zoomTarget(el).getAttribute("tabindex") === "-1");
    const img = zoomTarget(el);
    expect(img.hasAttribute("role")).to.equal(false);
    expect(img.hasAttribute("aria-label")).to.equal(false);
  });

  it("passes axe with no alt text", async () => {
    const el = await fixture(
      html`<media-image source="https://example.com/a.jpg"></media-image>`,
    );
    await expect(el).to.be.accessible();
  });
});
