import { expect } from "@open-wc/testing";
import {
  ERA_ORDER,
  eraLabel,
  eraPaletteSlots,
  nextEra,
  paintEra,
} from "../lib/hax-marketing-era.js";

describe("hax-marketing-era", () => {
  it("goes to the next era in time order and wraps around", () => {
    expect(ERA_ORDER[0]).to.equal("cave");
    expect(nextEra("cave")).to.equal(ERA_ORDER[1]);
    expect(nextEra("now")).to.equal("future");
    expect(nextEra(ERA_ORDER[ERA_ORDER.length - 1])).to.equal("cave");
  });

  it("names the era as people read it", () => {
    expect(eraLabel("cave")).to.equal("Cave walls");
  });

  it("fills every palette slot from an era, and none for today", () => {
    const slots = eraPaletteSlots("cave");
    expect(Object.keys(slots)).to.have.length(7);
    expect(eraPaletteSlots("now")).to.equal(null);
    expect(eraPaletteSlots("not-an-era")).to.equal(null);
  });

  it("paints a host and takes the paint off again for today", () => {
    const host = document.createElement("div");
    expect(paintEra(host, "egypt")).to.equal(true);
    expect(host.style.getPropertyValue("--ddd-palette-color-1")).to.not.equal(
      "",
    );
    expect(paintEra(host, "now")).to.equal(false);
    expect(host.style.getPropertyValue("--ddd-palette-color-1")).to.equal("");
  });
  it("gives back a theme's own palette for today", () => {
    const host = document.createElement("div");
    host.style.setProperty("--ddd-palette-color-1", "rebeccapurple");
    paintEra(host, "cave");
    expect(host.style.getPropertyValue("--ddd-palette-color-1")).to.not.equal(
      "rebeccapurple",
    );
    // the theme changes its own color while he is away
    host.style.setProperty("--ddd-palette-color-4", "teal");
    paintEra(host, "egypt");
    paintEra(host, "now");
    expect(host.style.getPropertyValue("--ddd-palette-color-1")).to.equal(
      "rebeccapurple",
    );
    expect(host.style.getPropertyValue("--ddd-palette-color-4")).to.equal(
      "teal",
    );
    expect(host.style.getPropertyValue("--ddd-palette-color-2")).to.equal("");
  });
});
