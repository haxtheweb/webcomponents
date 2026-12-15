import { fixture, expect, html, waitUntil } from "@open-wc/testing";
import { store } from "../lib/core/haxcms-site-store.js";
import "../lib/ui-components/site/site-remix-button.js";

// the Remix with HAX button (haxtheweb/issues#2743): shown only when the
// site's license allows derivatives and it has an http(s) address
describe("site-remix-button", () => {
  let saved;
  beforeEach(() => {
    saved = store.manifest;
  });
  afterEach(() => {
    store.manifest = saved;
  });

  const manifest = (license, domain = "https://example.edu/course/") => ({
    id: "s1",
    title: "Course",
    license,
    metadata: { site: { name: "course", domain } },
    items: [],
  });

  it("links to HAX in the browser with the site's address when remixing is allowed", async () => {
    store.manifest = manifest("by-sa");
    const el = await fixture(html`<site-remix-button></site-remix-button>`);
    await waitUntil(() => el.shadowRoot.querySelector("a"), "link drawn");
    const a = el.shadowRoot.querySelector("a");
    const url = new URL(a.href);
    expect(url.origin).to.equal("https://browser.hax.cloud");
    expect(url.searchParams.get("remix")).to.equal(
      "https://example.edu/course/",
    );
    expect(a.getAttribute("rel")).to.contain("noopener");
    expect(a.textContent.trim()).to.equal("Remix with HAX");
    expect(el.hidden).to.be.false;
    await expect(el).shadowDom.to.be.accessible();
  });

  it("draws nothing when the license does not allow derivatives", async () => {
    store.manifest = manifest("by-nd");
    const el = await fixture(html`<site-remix-button></site-remix-button>`);
    await el.updateComplete;
    expect(el.shadowRoot.querySelector("a")).to.be.null;
    expect(el.hidden).to.be.true;
  });

  it("draws nothing for a site with no license", async () => {
    store.manifest = manifest("");
    const el = await fixture(html`<site-remix-button></site-remix-button>`);
    await el.updateComplete;
    expect(el.shadowRoot.querySelector("a")).to.be.null;
  });

  it("follows the license when it changes", async () => {
    store.manifest = manifest("by-nd");
    const el = await fixture(html`<site-remix-button></site-remix-button>`);
    await el.updateComplete;
    expect(el.hidden).to.be.true;
    store.manifest = manifest("by");
    await waitUntil(() => !el.hidden, "shown once the license allows it");
    expect(el.shadowRoot.querySelector("a")).to.exist;
  });
});
