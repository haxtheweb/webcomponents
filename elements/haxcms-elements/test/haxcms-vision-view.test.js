import { expect } from "@open-wc/testing";
import { render } from "lit";
import {
  VISION_VIEWS,
  availableVisionViews,
  visionFilterDefs,
  visionFilterValue,
} from "../lib/core/utils/HAXCMSVisionView.js";
import { SPECIMEN_HTML } from "../lib/core/utils/HAXCMSSpecimen.js";

describe("View as (color vision views)", () => {
  it("starts on full color and has no blur view", () => {
    expect(VISION_VIEWS[0].value).to.equal("");
    expect(VISION_VIEWS.map((v) => v.value)).to.not.include("blur");
  });

  it("draws full color as no filter and an unknown name as none", () => {
    expect(visionFilterValue("")).to.equal("");
    expect(visionFilterValue("nope")).to.equal("");
  });

  it("draws grayscale without an SVG filter, so every browser gets it", () => {
    expect(visionFilterValue("grayscale")).to.equal("grayscale(1)");
    expect(availableVisionViews().map((v) => v.value)).to.include("grayscale");
  });

  it("points each color view at a filter it renders", () => {
    const host = document.createElement("div");
    render(visionFilterDefs, host);
    VISION_VIEWS.filter((v) => v.value && v.value !== "grayscale").forEach(
      (view) => {
        expect(visionFilterValue(view.value)).to.equal(
          `url(#haxcms-vision-${view.value})`,
        );
        expect(host.querySelector(`#haxcms-vision-${view.value}`)).to.exist;
      },
    );
  });
});

describe("Theme Preview specimen page", () => {
  it("holds the HTML primitives a page is written with", () => {
    const page = document.createElement("div");
    page.innerHTML = SPECIMEN_HTML;
    ["h2", "h3", "h4", "p", "ul", "ol", "blockquote", "table", "a"].forEach(
      (tag) => {
        expect(page.querySelector(tag), tag).to.exist;
      },
    );
    expect(page.querySelector("script")).to.equal(null);
  });
});
