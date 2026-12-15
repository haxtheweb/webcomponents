import { fixture, expect, html, waitUntil } from "@open-wc/testing";
import { store } from "../lib/core/haxcms-site-store.js";
import { SiteRemixButton } from "../lib/ui-components/site/site-remix-button.js";

// "Remix with HAX" (haxtheweb/issues#2743): shows only when the site's
// license allows derivatives and it has a web address, and links to Make
// with the site's address, the same rule as WebMCP's remix_site.
const manifest = (license, domain = "https://example.edu/course/") => ({
  id: "remix-test",
  title: "Remix test",
  license,
  metadata: { site: { name: "remix-test", domain } },
  items: [],
});

describe("site-remix-button", () => {
  it("links to Make with the site's address when the license allows derivatives", () => {
    const href = SiteRemixButton.remixHref(manifest("by-sa"));
    const url = new URL(href);
    expect(url.origin).to.equal("https://browser.hax.cloud");
    expect(url.searchParams.get("remix")).to.equal(
      "https://example.edu/course/",
    );
  });

  it("offers nothing when the license keeps derivatives back or states none", () => {
    expect(SiteRemixButton.remixHref(manifest("by-nd"))).to.equal("");
    expect(SiteRemixButton.remixHref(manifest("by-nc-nd"))).to.equal("");
    expect(SiteRemixButton.remixHref(manifest(""))).to.equal("");
    expect(SiteRemixButton.remixHref(null)).to.equal("");
  });

  it("renders a labeled link from the site store, and hides for a license that forbids remixing", async () => {
    store.manifest = manifest("by");
    const el = await fixture(html`<site-remix-button></site-remix-button>`);
    await waitUntil(
      () => el.shadowRoot.querySelector("a"),
      "the remix link renders",
    );
    const link = el.shadowRoot.querySelector("a");
    expect(link.textContent.trim()).to.equal("Remix with HAX");
    expect(link.getAttribute("href")).to.contain(
      "remix=https%3A%2F%2Fexample.edu%2Fcourse%2F",
    );
    expect(el.hidden).to.equal(false);
    store.manifest = manifest("by-nd");
    await waitUntil(() => el.hidden === true, "hidden for no derivatives");
    expect(el.shadowRoot.querySelector("a")).to.equal(null);
  });

  it("passes the a11y audit", async () => {
    store.manifest = manifest("by-sa");
    const el = await fixture(html`<site-remix-button></site-remix-button>`);
    await waitUntil(() => el.shadowRoot.querySelector("a"), "renders");
    await expect(el).shadowDom.to.be.accessible();
  });
});
