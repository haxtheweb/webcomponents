import { expect, fixture, html } from "@open-wc/testing";
import "../lib/core/haxcms-seo-admin-dialog.js";
import "../lib/core/haxcms-site-details-dialog.js";
import "../lib/core/haxcms-content-admin-dialog.js";
import "../lib/core/haxcms-files-admin-dialog.js";

const MANIFEST = {
  title: "Biology",
  items: [],
  metadata: { author: {}, site: { settings: { lang: "en" } } },
};

// translation files load after an element is made, so its words change once
// it is already on screen; forms built from them have to follow
describe("admin forms follow translations that load late", () => {
  it("SEO and Details rename their fields and keep staged values", async () => {
    for (const [tag, key, name] of [
      ["haxcms-seo-admin-dialog", "manifest-description", "description"],
      ["haxcms-site-details-dialog", "manifest-title", "title"],
    ]) {
      const el = globalThis.document.createElement(tag);
      (await fixture(html`<div></div>`)).appendChild(el);
      await el.updateComplete;
      el.refreshFromManifest(JSON.parse(JSON.stringify(MANIFEST)));
      el.values = { ...el.values, [key]: "staged" };
      el.t = { ...el.t, [name]: "⟦translated⟧" };
      await el.updateComplete;
      expect(JSON.stringify(el.groups), tag).to.contain("⟦translated⟧");
      expect(el.values[key], tag).to.equal("staged");
    }
  });

  it("Content and Files tell the shell their new words", async () => {
    for (const tag of [
      "haxcms-content-admin-dialog",
      "haxcms-files-admin-dialog",
    ]) {
      const el = globalThis.document.createElement(tag);
      const box = await fixture(html`<div></div>`);
      box.appendChild(el);
      await el.updateComplete;
      let detail = null;
      box.addEventListener("haxcms-admin-section-state", (e) => {
        detail = e.detail;
      });
      el.t = Object.fromEntries(
        Object.entries(el.t).map(([k, v]) => [
          k,
          typeof v === "string" ? `⟦${v}⟧` : v,
        ]),
      );
      await el.updateComplete;
      expect(detail, tag).to.not.equal(null);
      expect(JSON.stringify(detail.addArea), tag).to.contain("⟦");
    }
  });
});
