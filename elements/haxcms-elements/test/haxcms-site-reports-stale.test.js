import { expect } from "@open-wc/testing";
import { outlineSignature } from "../lib/core/insights/haxcms-site-reports.js";

// haxtheweb/issues#3542 G3: a kept scan is not shown for an outline that
// has changed since
describe("site reports outline signature", () => {
  const manifest = () => ({
    items: [
      { id: "a", parent: null, order: 0, slug: "a", metadata: {} },
      { id: "b", parent: "a", order: 0, slug: "a/b", metadata: {} },
    ],
  });
  it("changes when a page is added, moved, renamed or unpublished", () => {
    const base = outlineSignature(manifest());
    expect(outlineSignature(manifest())).to.equal(base);
    const added = manifest();
    added.items.push({ id: "c", order: 1, slug: "c" });
    expect(outlineSignature(added)).to.not.equal(base);
    const moved = manifest();
    moved.items[1].parent = null;
    expect(outlineSignature(moved)).to.not.equal(base);
    const renamed = manifest();
    renamed.items[1].slug = "a/bee";
    expect(outlineSignature(renamed)).to.not.equal(base);
    const hidden = manifest();
    hidden.items[1].metadata.published = false;
    expect(outlineSignature(hidden)).to.not.equal(base);
  });
  it("ignores what does not change a scan", () => {
    const edited = manifest();
    edited.items[0].metadata.updated = 123;
    expect(outlineSignature(edited)).to.equal(outlineSignature(manifest()));
    expect(outlineSignature(null)).to.equal("");
  });
});
