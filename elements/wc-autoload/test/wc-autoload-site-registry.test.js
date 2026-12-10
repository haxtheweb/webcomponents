import { expect } from "@open-wc/testing";
import { siteRegistryURLs, mergeSiteRegistry } from "../wc-autoload.js";

// haxcms-plugins spec/07 8.3: a page names extra registries (its HAXcms
// plugins' elements) with <meta name="hax-plugin-registry">; they merge into
// the built-in registry, built-in tags winning, this origin only.
describe("wc-autoload site registries", () => {
  const origin = globalThis.location.origin;

  it("reads same-origin registries named by meta tags, once each", () => {
    const doc = document.implementation.createHTMLDocument("t");
    const base = doc.createElement("base");
    base.href = `${origin}/sites/demo/`;
    doc.head.appendChild(base);
    for (const content of [
      "x/api/v1/plugins/elements.json",
      "x/api/v1/plugins/elements.json",
      "https://evil.example/registry.json",
    ]) {
      const meta = doc.createElement("meta");
      meta.setAttribute("name", "hax-plugin-registry");
      meta.setAttribute("content", content);
      doc.head.appendChild(meta);
    }
    expect(siteRegistryURLs(doc)).to.deep.equal([
      `${origin}/sites/demo/x/api/v1/plugins/elements.json`,
    ]);
  });

  it("finds nothing on a page without the meta tag", () => {
    const doc = document.implementation.createHTMLDocument("t");
    expect(siteRegistryURLs(doc)).to.deep.equal([]);
  });

  it("merges this origin's entries; built-in tags win; other entries are dropped", () => {
    const url = `${origin}/sites/demo/x/api/v1/plugins/scorm/assets/scorm-player.js`;
    const merged = mergeSiteRegistry(
      { "grid-plate": "@haxtheweb/grid-plate/grid-plate.js" },
      {
        "scorm-player": url,
        "grid-plate": `${origin}/evil.js`,
        "evil-element": "https://evil.example/x.js",
        "relative-element": "@haxtheweb/x/x.js",
        "not a tag": url,
      },
    );
    expect(merged).to.deep.equal({
      "grid-plate": "@haxtheweb/grid-plate/grid-plate.js",
      "scorm-player": url,
    });
  });
});
