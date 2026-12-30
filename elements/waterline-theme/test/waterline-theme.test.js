globalThis.process = globalThis.process || {
  env: {
    NODE_ENV: "development",
  },
};
import { fixture, expect, html, waitUntil } from "@open-wc/testing";
import { DDDPaletteRegistry } from "@haxtheweb/d-d-d/lib/DDDPaletteRegistry.js";
import { WaterlineTheme } from "../waterline-theme.js";
import "../lib/waterline-opening.js";
import "../lib/waterline-band.js";
import "../lib/waterline-bars.js";
import "../lib/waterline-cells.js";
import "../lib/waterline-people.js";

const canvas = globalThis.document
  .createElement("canvas")
  .getContext("2d", { willReadFrequently: true });
const luminance = (color) => {
  canvas.clearRect(0, 0, 1, 1);
  canvas.fillStyle = color;
  canvas.fillRect(0, 0, 1, 1);
  const [r, g, b] = [...canvas.getImageData(0, 0, 1, 1).data].map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a, b) => {
  const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (high + 0.05) / (low + 0.05);
};

describe("waterline-theme", () => {
  let element;
  beforeEach(async () => {
    element = await fixture(html`<waterline-theme></waterline-theme>`);
    await element.updateComplete;
  });

  it("is defined and starts on Boldly Blue", () => {
    expect(globalThis.customElements.get("waterline-theme")).to.equal(
      WaterlineTheme,
    );
    expect(element.getAttribute("data-palette")).to.equal("11");
  });

  it("keeps the HAX content contract and a skip link", () => {
    const root = element.shadowRoot;
    expect(root.querySelector("a.skip-link[href='#contentcontainer']")).to
      .exist;
    expect(root.querySelector("#contentcontainer > #slot > slot")).to.exist;
  });

  it("offers its three regions", () => {
    const names = [...element.shadowRoot.querySelectorAll("site-region")].map(
      (region) => region.getAttribute("name"),
    );
    expect(names).to.deep.equal(["header", "footerPrimary", "footerSecondary"]);
  });

  it("takes a design system and sets its typeface", async () => {
    expect(WaterlineTheme.acceptsDesignSystems).to.equal(true);
    expect(element.systemType).to.equal(false);
    expect(
      globalThis
        .getComputedStyle(element)
        .getPropertyValue("--ddd-font-primary"),
    ).to.include("Mona Sans");
    element.systemType = true;
    await element.updateComplete;
    const styles = globalThis.getComputedStyle(element);
    expect(styles.getPropertyValue("--ddd-font-primary")).to.not.include(
      "Mona Sans",
    );
    expect(styles.getPropertyValue("--waterline-font")).to.not.include(
      "Mona Sans",
    );
  });

  it("passes the a11y audit", async () => {
    await waitUntil(
      () => globalThis.getComputedStyle(element).opacity === "1",
      "theme never finished fading in",
    );
    // with no site loaded the names are empty, and axe can't follow a skip
    // link into the shadow root; both are covered in a loaded site
    await expect(element).shadowDom.to.be.accessible({
      ignoredRules: ["skip-link", "link-name"],
    });
  });

  DDDPaletteRegistry.forEach((palette) => {
    it(`reads at 4.5:1 both ways in ${palette.key}`, async () => {
      element.dataPalette = Number(palette.dataPalette);
      await element.updateComplete;
      const footer = globalThis.getComputedStyle(
        element.shadowRoot.querySelector("footer"),
      );
      expect(ratio(footer.color, footer.backgroundColor)).to.be.at.least(4.5);
      expect(ratio(footer.color, "white")).to.be.at.least(4.5);
    });
  });
});

describe("waterline-opening", () => {
  it("draws its word once for readers and once for show", async () => {
    const el = await fixture(
      html`<waterline-opening word="Hello"
        ><h2 slot="front">Before</h2>
        <h2 slot="back">After</h2></waterline-opening
      >`,
    );
    const copy = el.shadowRoot.querySelector(".copy");
    expect(copy.textContent).to.equal("Hello");
    expect(copy.closest("[aria-hidden='true'][inert]")).to.exist;
    await expect(el).to.be.accessible();
  });

  it("draws a slotted mark twice and keeps the first one in the page", async () => {
    const el = await fixture(
      html`<waterline-opening
        ><b slot="word" id="mark">Mark</b></waterline-opening
      >`,
    );
    const copy = el.shadowRoot.querySelector(".copy");
    await waitUntil(() => copy.querySelector("b"), "the mark was not copied");
    expect(copy.querySelector("[id], [slot]")).to.equal(null);
    expect(el.querySelector("#mark")).to.exist;
  });

  it("writes no scroll position on the element", async () => {
    const el = await fixture(
      html`<waterline-opening word="Hello"></waterline-opening>`,
    );
    el.scene(0.5);
    expect(el.hasAttribute("style")).to.equal(false);
  });
});

describe("waterline blocks", () => {
  it("draws bars to one scale", async () => {
    const el = await fixture(
      html`<waterline-bars
        .rows="${[
          { label: "One", value: 50 },
          { label: "Two", value: 200 },
        ]}"
      ></waterline-bars>`,
    );
    const widths = [...el.shadowRoot.querySelectorAll(".bar")].map(
      (bar) => bar.style.width,
    );
    expect(widths).to.deep.equal(["25%", "100%"]);
    await expect(el).shadowDom.to.be.accessible();
  });

  it("links a cell and refuses a script address", async () => {
    const el = await fixture(
      html`<waterline-cells
        ><waterline-cell heading="One" link="one">A line</waterline-cell
        ><waterline-cell
          heading="Two"
          link="javascript:alert(1)"
        ></waterline-cell
      ></waterline-cells>`,
    );
    const hrefs = [...el.querySelectorAll("waterline-cell")].map((cell) =>
      cell.shadowRoot.querySelector("a").getAttribute("href"),
    );
    expect(hrefs).to.deep.equal(["one", ""]);
  });

  it("shows initials until there is a photo", async () => {
    const el = await fixture(
      html`<waterline-person name="Ada Lane">Keeps time</waterline-person>`,
    );
    expect(el.shadowRoot.querySelector("b").textContent).to.equal("AL");
    el.image = "data:image/gif;base64,R0lGODlhAQABAAAAACw=";
    await el.updateComplete;
    expect(el.shadowRoot.querySelector("img").alt).to.equal("Ada Lane");
    await expect(el).to.be.accessible();
  });

  it("keeps band text readable in each tone", async () => {
    for (const tone of ["plain", "bright", "deep"]) {
      const el = await fixture(
        html`<waterline-band tone="${tone}"><h2>Words</h2></waterline-band>`,
      );
      await expect(el).to.be.accessible();
    }
  });
});
