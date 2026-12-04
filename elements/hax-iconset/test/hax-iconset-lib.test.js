import { expect } from "@open-wc/testing";
import { SimpleIconsetStore } from "@haxtheweb/simple-icon/lib/simple-iconset.js";

// Directly import each lib file so istanbul instruments them.
import "../lib/simple-hax-iconset.js";
import { HaxIconsetManifest } from "../lib/hax-iconset-manifest.js";

describe("hax-iconset lib — simple-hax-iconset", () => {
  it("registers all 8 HAX iconsets in SimpleIconsetStore", () => {
    const expected = [
      "courseicons",
      "hax",
      "lrn",
      "mdextra",
      "mdi-social",
      "editable-table",
      "drawing",
      "paper-audio-icons",
    ];
    for (const name of expected) {
      expect(SimpleIconsetStore.iconsets[name]).to.exist;
      expect(typeof SimpleIconsetStore.iconsets[name]).to.equal("string");
    }
  });

  it("registers iconset paths that end with the svgs/<name>/ directory", () => {
    expect(SimpleIconsetStore.iconsets["hax"]).to.include("/svgs/hax/");
    expect(SimpleIconsetStore.iconsets["lrn"]).to.include("/svgs/lrn/");
    expect(SimpleIconsetStore.iconsets["courseicons"]).to.include(
      "/svgs/courseicons/",
    );
  });
});

describe("hax-iconset lib — hax-iconset-manifest", () => {
  it("exports an array of iconset definitions", () => {
    expect(Array.isArray(HaxIconsetManifest)).to.be.true;
    expect(HaxIconsetManifest.length).to.equal(8);
  });

  it("each manifest entry has a name and an icons array", () => {
    for (const entry of HaxIconsetManifest) {
      expect(entry.name).to.be.a("string");
      expect(Array.isArray(entry.icons)).to.be.true;
      expect(entry.icons.length).to.be.greaterThan(0);
    }
  });

  it("includes expected iconset names in the manifest", () => {
    const names = HaxIconsetManifest.map((e) => e.name);
    expect(names).to.include("courseicons");
    expect(names).to.include("hax");
    expect(names).to.include("lrn");
    expect(names).to.include("mdextra");
    expect(names).to.include("mdi-social");
    expect(names).to.include("editable-table");
    expect(names).to.include("drawing");
    expect(names).to.include("paper-audio-icons");
  });

  it("registers the manifest into SimpleIconsetStore.manifest", () => {
    // hax-iconset-manifest.js calls registerManifest at import time
    for (const entry of HaxIconsetManifest) {
      expect(SimpleIconsetStore.manifest[entry.name]).to.deep.equal(
        entry.icons,
      );
    }
  });

  it("populates SimpleIconsetStore.iconlist with name:icon pairs", () => {
    // Pick a few known icons and verify they appear in the iconlist
    expect(SimpleIconsetStore.iconlist).to.include("hax:vocab");
    expect(SimpleIconsetStore.iconlist).to.include("lrn:book");
    expect(SimpleIconsetStore.iconlist).to.include("courseicons:astro001");
  });

  it("hax iconset contains specific known icons", () => {
    const haxEntry = HaxIconsetManifest.find((e) => e.name === "hax");
    expect(haxEntry.icons).to.include("vocab");
    expect(haxEntry.icons).to.include("oer");
    expect(haxEntry.icons).to.include("settings");
  });

  it("drawing iconset has drawing tool icons", () => {
    const drawingEntry = HaxIconsetManifest.find((e) => e.name === "drawing");
    expect(drawingEntry.icons).to.include("draw-ellip");
    expect(drawingEntry.icons).to.include("select");
  });

  it("paper-audio-icons iconset has playback icons", () => {
    const audioEntry = HaxIconsetManifest.find(
      (e) => e.name === "paper-audio-icons",
    );
    expect(audioEntry.icons).to.include("play-arrow");
    expect(audioEntry.icons).to.include("pause");
  });
});

describe("hax-iconset — the Future Traveler", () => {
  it("lists the Future Traveler and not his old names", () => {
    const hax = HaxIconsetManifest.find((set) => set.name === "hax").icons;
    expect(hax).to.include("future-traveler");
    expect(hax).to.include("future-traveler-plain");
    // his goggles on their own: the short form, and search and commands
    expect(hax).to.include("future-goggles");
    expect(hax).to.not.include("world-traveler");
    expect(hax).to.not.include("world-traveler-plain");
  });

  it("has a workbench of its own, apart from the goggles", () => {
    const hax = HaxIconsetManifest.find((set) => set.name === "hax").icons;
    expect(hax).to.include("workbench");
    const url = SimpleIconsetStore.getIcon("hax:workbench");
    expect(url).to.match(/\/svgs\/hax\/workbench\.svg$/);
  });

  it("still draws content that uses the old names", async () => {
    for (const name of ["hax:world-traveler", "hax:world-traveler-plain"]) {
      const url = SimpleIconsetStore.getIcon(name);
      expect(url).to.match(/\/svgs\/hax\/world-traveler(-plain)?\.svg$/);
      const res = await fetch(url);
      expect(res.ok).to.be.true;
      expect(await res.text()).to.contain("<svg");
    }
  });
});

describe("hax-iconset — project area icons", () => {
  // the two HAXcms backends, drawn as a HAX block with their mark cut out
  const AREA_ICONS = ["php", "nodejs"];

  it("lists them in the hax set", () => {
    const hax = HaxIconsetManifest.find((set) => set.name === "hax").icons;
    for (const name of AREA_ICONS) {
      expect(hax).to.include(name);
      expect(SimpleIconsetStore.iconlist).to.include(`hax:${name}`);
    }
  });

  it("draws each on the 24 grid in one ink, so it takes any color", async () => {
    for (const name of AREA_ICONS) {
      const res = await fetch(SimpleIconsetStore.getIcon(`hax:${name}`));
      expect(res.ok).to.be.true;
      const doc = new DOMParser().parseFromString(
        await res.text(),
        "image/svg+xml",
      );
      const root = doc.documentElement;
      expect(root.nodeName).to.equal("svg");
      expect(root.getAttribute("viewBox")).to.equal("0 0 24 24");
      // one filled path: no strokes, no colors of its own, no lettering
      expect(root.children.length).to.equal(1);
      const path = root.children[0];
      expect(path.nodeName).to.equal("path");
      expect(path.getAttribute("fill")).to.equal(null);
      expect(path.getAttribute("stroke")).to.equal(null);
      expect(root.querySelector("text, image, mask, style, script")).to.equal(
        null,
      );
    }
  });
});
