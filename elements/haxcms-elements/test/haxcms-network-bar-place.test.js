import { expect } from "@open-wc/testing";
import {
  wantsNetworkBar,
  placeNetworkBar,
  placedNetworkBar,
  removeNetworkBar,
} from "../lib/core/utils/network-bar-place.js";
import { siteWantsNetworkBar } from "../lib/core/haxcms-site-store.js";

describe("the HAX network bar above the theme", () => {
  afterEach(() => {
    removeNetworkBar();
  });
  it("is wanted only for the theme variable network: hax", () => {
    expect(wantsNetworkBar({ variables: { network: "hax" } })).to.equal(true);
    expect(wantsNetworkBar({ variables: { network: "other" } })).to.equal(
      false,
    );
    expect(wantsNetworkBar({ variables: {} })).to.equal(false);
    expect(wantsNetworkBar(null)).to.equal(false);
  });
  // haxtheweb/issues#3535: one site setting for every theme
  it("is wanted from the site setting, which wins over the older theme variable", () => {
    const site = (settings, variables) => ({
      metadata: { site: { settings }, theme: { variables } },
    });
    expect(siteWantsNetworkBar(site({ networkBar: true }, {}))).to.equal(true);
    expect(
      siteWantsNetworkBar(site({ networkBar: false }, { network: "hax" })),
    ).to.equal(false);
    // a site made before the setting keeps its bar
    expect(siteWantsNetworkBar(site({}, { network: "hax" }))).to.equal(true);
    expect(siteWantsNetworkBar(site({}, {}))).to.equal(false);
    expect(siteWantsNetworkBar(null)).to.equal(false);
    expect(siteWantsNetworkBar({})).to.equal(false);
  });
  it("goes first in the body once, holding its place, and loads its code", async () => {
    let loads = 0;
    const load = () => {
      loads++;
      return Promise.resolve();
    };
    const bar = placeNetworkBar(document, load);
    expect(document.body.firstElementChild).to.equal(bar);
    expect(bar.hasAttribute("data-haxcms-network")).to.equal(true);
    expect(bar.style.position).to.equal("sticky");
    // placing it again keeps the one that is there
    expect(placeNetworkBar(document, load)).to.equal(bar);
    expect(
      document.body.querySelectorAll(":scope > hax-network-bar").length,
    ).to.equal(1);
    await Promise.resolve();
    expect(loads).to.equal(2);
  });
  it("keeps the bar a static page's server drew", () => {
    const drawn = document.createElement("hax-network-bar");
    drawn.setAttribute("data-haxcms-network", "");
    document.body.insertBefore(drawn, document.body.firstChild);
    expect(placeNetworkBar(document, () => Promise.resolve())).to.equal(drawn);
  });
  it("goes away with removeNetworkBar", () => {
    placeNetworkBar(document, () => Promise.resolve());
    removeNetworkBar();
    expect(placedNetworkBar()).to.equal(null);
    expect(
      document.documentElement.style.getPropertyValue("--haxcms-top-offset"),
    ).to.equal("");
  });
});

describe("the site builder and the network bar", () => {
  it("loads no placement code for a site outside the network", async () => {
    const { HAXCMSSiteBuilder } =
      await import("../lib/core/haxcms-site-builder.js");
    const builder = { themeData: { variables: {} } };
    HAXCMSSiteBuilder.prototype._networkBar.call(builder, "x-no-bar-theme");
    await Promise.resolve();
    expect(builder.__networkBarLoaded).to.equal(undefined);
    expect(placedNetworkBar()).to.equal(null);
  });
});
