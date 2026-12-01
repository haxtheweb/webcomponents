globalThis.process = globalThis.process || {
  env: {
    NODE_ENV: "development",
  },
};
import { fixture, expect, html, waitUntil } from "@open-wc/testing";
import { setViewport } from "@web/test-runner-commands";
import { BusinessProfileStore } from "@haxtheweb/business-profile/lib/business-profile-state.js";
import { StorefrontTheme } from "../storefront-theme.js";

const profile = {
  name: "Pizzeria Bella",
  phone: "(555) 123-4567",
  email: "hello@example.com",
  street: "100 Example Street",
  locality: "Springfield",
  region: "PA",
  postalCode: "16801",
  timeZone: "UTC",
  hours: [],
  orderLinks: [
    { label: "Order on DoorDash", url: "https://www.doordash.com/" },
    { label: "Bad link", url: "javascript:alert(1)" },
  ],
};

describe("storefront-theme", () => {
  beforeEach(() => {
    BusinessProfileStore.set(profile);
  });
  afterEach(async () => {
    await setViewport({ width: 800, height: 600 });
  });

  it("is a theme with a skip link and the content slot", async () => {
    const el = await fixture(html`<storefront-theme></storefront-theme>`);
    expect(el).to.be.instanceOf(StorefrontTheme);
    const skip = el.shadowRoot.querySelector("a.skip-link");
    expect(skip.getAttribute("href")).to.equal("#contentcontainer");
    expect(el.shadowRoot.querySelector("#contentcontainer #slot slot")).to
      .exist;
  });

  it("puts the phone and the first safe order link in the top bar", async () => {
    const el = await fixture(html`<storefront-theme></storefront-theme>`);
    await waitUntil(() => el.shadowRoot.querySelector("a.phone"));
    expect(
      el.shadowRoot.querySelector("a.phone").getAttribute("href"),
    ).to.equal("tel:5551234567");
    expect(
      el.shadowRoot.querySelector(".actions simple-cta").getAttribute("link"),
    ).to.equal("https://www.doordash.com/");
  });

  it("lists only safe order links in the footer", async () => {
    const el = await fixture(html`<storefront-theme></storefront-theme>`);
    await waitUntil(() => el.shadowRoot.querySelector("footer address"));
    const hrefs = [...el.shadowRoot.querySelectorAll("footer a")].map((a) =>
      a.getAttribute("href"),
    );
    expect(hrefs).to.include("https://www.doordash.com/");
    expect(hrefs.some((h) => h && h.startsWith("javascript:"))).to.equal(false);
  });

  it("passes the a11y audit", async () => {
    const el = await fixture(html`<storefront-theme></storefront-theme>`);
    await waitUntil(() => el.shadowRoot.querySelector("a.phone"));
    const label = () => {
      const cta = el.shadowRoot.querySelector(".actions simple-cta");
      const span =
        cta && cta.shadowRoot && cta.shadowRoot.querySelector(".label");
      return span ? span.textContent.trim() : "";
    };
    // a theme is hidden until it reveals itself (theme-ready, then a fade);
    // axe reads hidden text as no name, so audit what a visitor sees
    await waitUntil(
      () =>
        el.themeReady &&
        getComputedStyle(el).visibility === "visible" &&
        getComputedStyle(el).opacity === "1",
    );
    await waitUntil(() => label() === "Order online");
    await expect(el).shadowDom.to.be.accessible({
      // the skip-link target #contentcontainer is in the shadow root, which
      // axe's document.getElementById cannot reach
      ignoredRules: ["skip-link"],
    });
  });

  it("shows Call, Directions and Order in a bar on phones", async () => {
    await setViewport({ width: 390, height: 844 });
    const el = await fixture(html`<storefront-theme></storefront-theme>`);
    await waitUntil(
      () => el.shadowRoot.querySelectorAll("nav.quickbar a").length === 3,
    );
    const bar = el.shadowRoot.querySelector("nav.quickbar");
    expect(getComputedStyle(bar).display).to.equal("grid");
    expect(
      getComputedStyle(el.shadowRoot.querySelector(".actions")).display,
    ).to.equal("none");
    for (const a of bar.querySelectorAll("a")) {
      const r = a.getBoundingClientRect();
      expect(r.height).to.be.at.least(24);
    }
  });
});
