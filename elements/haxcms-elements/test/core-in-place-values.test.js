import { fixture, expect, html, waitUntil } from "@open-wc/testing";
import { store } from "../lib/core/haxcms-site-store.js";
import { inPlaceField } from "../lib/core/utils/HAXCMSInPlaceFields.js";
import "../lib/ui-components/active-item/site-active-title.js";
import "../lib/ui-components/active-item/site-active-media-banner.js";
import "../lib/ui-components/active-item/site-active-tags.js";

// The core elements every theme can use make the values they draw
// changeable in place, so a theme built on them gets it without code:
// site-active-title (the page title and the page icon beside it) and
// site-active-media-banner (the page image and description).
describe("core elements: values changeable in place", () => {
  const saved = {
    manifest: store.manifest,
    activeId: store.activeId,
  };
  const setActive = (metadata, extra = {}) => {
    store.manifest = {
      title: "Site",
      metadata: {},
      items: [
        Object.assign(
          { id: "a", title: "Page A", slug: "a", metadata: metadata },
          extra,
        ),
      ],
    };
    store.activeId = "a";
  };
  after(() => {
    store.manifest = saved.manifest;
    store.activeId = saved.activeId;
  });

  it("lists the page image as a page field", () => {
    expect(inPlaceField("page:image:a")).to.include({
      operation: "setImage",
      key: "image",
      kind: "image",
      id: "a",
    });
  });

  it("site-active-title: the page icon beside the title, with a live preview", async () => {
    setActive({ icon: "icons:alarm" });
    const el = await fixture(html`<site-active-title></site-active-title>`);
    await waitUntil(() =>
      el.querySelector("haxcms-in-place[address^='page:icon']"),
    );
    const field = el.querySelector("haxcms-in-place[address^='page:icon']");
    expect(field.getAttribute("address")).to.equal("page:icon:a");
    expect(field.value).to.equal("icons:alarm");
    const icon = field.querySelector("simple-icon-lite");
    expect(icon.getAttribute("icon")).to.equal("icons:alarm");
    // a pick shows before it is saved; null is the saved icon again
    field.dispatchEvent(
      new CustomEvent("haxcms-in-place-draft", {
        bubbles: true,
        composed: true,
        detail: { address: "page:icon:a", value: "icons:home" },
      }),
    );
    await waitUntil(() => icon.getAttribute("icon") === "icons:home");
    field.dispatchEvent(
      new CustomEvent("haxcms-in-place-draft", {
        bubbles: true,
        composed: true,
        detail: { address: "page:icon:a", value: null },
      }),
    );
    await waitUntil(() => icon.getAttribute("icon") === "icons:alarm");
  });

  it("site-active-title: no icon address for a parent's title", async () => {
    setActive({ icon: "icons:alarm" });
    const el = await fixture(
      html`<site-active-title dynamic-methodology="above"></site-active-title>`,
    );
    el.dynamicMethodology = "above";
    await el.updateComplete;
    const field = el.querySelector("haxcms-in-place");
    if (field) {
      expect(field.getAttribute("address") || "").to.not.contain("page:icon");
    }
  });

  it("site-active-tags: the page's tags, as their comma separated list", async () => {
    setActive({ tags: ["alpha", "beta"] });
    const el = await fixture(html`<site-active-tags></site-active-tags>`);
    await waitUntil(() =>
      el.shadowRoot.querySelector("haxcms-in-place[address^='page:tags']"),
    );
    const field = el.shadowRoot.querySelector("haxcms-in-place");
    expect(field.getAttribute("address")).to.equal("page:tags:a");
    await waitUntil(() => field.value === "alpha,beta");
    expect(field.querySelectorAll("simple-tag").length).to.equal(2);
  });

  it("site-active-media-banner: the page image, even with no description", async () => {
    setActive({ image: "files/hero.jpg" });
    const el = await fixture(
      html`<site-active-media-banner></site-active-media-banner>`,
    );
    await waitUntil(() =>
      el.shadowRoot.querySelector("haxcms-in-place.image-field"),
    );
    const field = el.shadowRoot.querySelector("haxcms-in-place.image-field");
    expect(field.getAttribute("address")).to.equal("page:image:a");
    expect(field.value).to.equal("files/hero.jpg");
    const img = field.querySelector("img");
    expect(img.getAttribute("src")).to.equal("files/hero.jpg");
    field.dispatchEvent(
      new CustomEvent("haxcms-in-place-draft", {
        bubbles: true,
        composed: true,
        detail: { address: "page:image:a", value: "files/new.jpg" },
      }),
    );
    await waitUntil(() => img.getAttribute("src") === "files/new.jpg");
    // to a visitor the wrapper is not there: the image still fills the banner
    expect(getComputedStyle(field).display).to.equal("contents");
  });
});
