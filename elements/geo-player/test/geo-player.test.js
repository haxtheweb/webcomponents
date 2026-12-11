import { html, fixture, expect } from "@open-wc/testing";
import "../geo-player.js";

describe("GeoPlayer test", () => {
  let element;
  beforeEach(async () => {
    element = await fixture(html`
      <geo-player source="files/lesson21.kmz" label="Cave sites"
        ><p>Placemarks for the caves in this lesson.</p></geo-player
      >
    `);
  });

  it("basic will it blend", async () => {
    expect(element).to.exist;
  });

  it("reads the format from the file name", async () => {
    expect(element.resolvedType).to.equal("kmz");
    element.source = "maps/route.GPX?v=2";
    await element.updateComplete;
    expect(element.resolvedType).to.equal("gpx");
  });

  it("lets type override the file name", async () => {
    element.source = "files/route";
    element.type = "geojson";
    await element.updateComplete;
    expect(element.resolvedType).to.equal("geojson");
    element.type = "nonsense";
    await element.updateComplete;
    expect(element.resolvedType).to.equal("");
  });

  it("names the map with its label and links the file", async () => {
    const heading = element.shadowRoot.querySelector("h3.ddd-block-title");
    expect(heading.textContent.trim()).to.equal("Cave sites");
    const link = element.shadowRoot.querySelector('a[part="download"]');
    expect(link.getAttribute("href")).to.equal("files/lesson21.kmz");
    expect(link.hasAttribute("download")).to.equal(true);
    expect(link.textContent.trim()).to.equal("Download for Google Earth");
  });

  it("never links a javascript: source", async () => {
    element.source = "javascript:alert(1)";
    await element.updateComplete;
    expect(element.shadowRoot.querySelector('a[part="download"]')).to.equal(
      null,
    );
  });

  it("says when no file is set", async () => {
    element.source = "";
    await element.updateComplete;
    expect(element.shadowRoot.querySelector('a[part="download"]')).to.equal(
      null,
    );
    expect(element.shadowRoot.querySelector(".notice").textContent).to.contain(
      "No map file",
    );
  });

  it("passes the a11y audit", async () => {
    await expect(element).shadowDom.to.be.accessible();
  });

  describe("dark mode", () => {
    const root = document.documentElement;
    const body = document.body;
    let previous;
    beforeEach(() => {
      previous = {
        scheme: root.style.colorScheme,
        background: body.style.backgroundColor,
        color: body.style.color,
      };
      // light-dark() resolves against the used color-scheme. The explicit
      // Canvas background is needed because axe assumes a white page when
      // none is set, which would hide dark mode contrast failures.
      root.style.colorScheme = "dark";
      body.style.backgroundColor = "Canvas";
      body.style.color = "CanvasText";
    });
    afterEach(() => {
      root.style.colorScheme = previous.scheme;
      body.style.backgroundColor = previous.background;
      body.style.color = previous.color;
    });

    it("passes the a11y audit in dark mode", async () => {
      await expect(element).shadowDom.to.be.accessible();
    });
  });
});
