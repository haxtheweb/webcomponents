// The editor's alt text prompt (haxtheweb/issues#3437) uses the same rules as
// the Dashboard's Image alt text review, so the two always agree.
import { fixture, expect, html } from "@open-wc/testing";
import {
  loadAltRules,
  imagesNeedingAlt,
} from "../lib/core/utils/haxcms-alt-check.js";
import { altStatus } from "../lib/core/insights/insights-analyzer.js";

describe("haxcms-alt-check", () => {
  let rules;
  before(async () => {
    rules = await loadAltRules();
  });

  const reasons = (root) =>
    imagesNeedingAlt(root, rules).map((hit) => hit.reason);

  it("lists an image with no alt attribute", async () => {
    const el = await fixture(
      html`<div>
        <img src="files/media-1.png" />
        <p>text</p>
      </div>`,
    );
    expect(reasons(el)).to.deep.equal(["noAlt"]);
  });

  it('leaves alt="" alone: the author said it is decorative', async () => {
    const el = await fixture(html`<div><img src="files/a.png" alt="" /></div>`);
    expect(reasons(el)).to.deep.equal([]);
  });

  it("lists a file name or a placeholder word as alt", async () => {
    const el = await fixture(
      html`<div>
        <img src="files/cat.png" alt="cat.png" />
        <img src="files/b.png" alt="image" />
        <img src="files/c.png" alt="A tabby cat asleep on a keyboard" />
      </div>`,
    );
    expect(reasons(el)).to.deep.equal(["fileName", "placeholder"]);
  });

  it("covers media-image by its source attribute", async () => {
    const el = await fixture(
      html`<div><media-image source="files/x.jpg"></media-image></div>`,
    );
    expect(reasons(el)).to.deep.equal(["noAlt"]);
  });

  it("agrees with the Dashboard review for every case it lists", async () => {
    const el = await fixture(
      html`<div>
        <img src="files/a.png" />
        <img src="files/a.png" alt="" />
        <a href="/x"><img src="files/a.png" alt="" /></a>
        <img src="files/a.png" alt="a.png" />
        <img src="files/a.png" alt="A photo of the lab bench" />
      </div>`,
    );
    const listed = imagesNeedingAlt(el, rules).map((hit) => hit.node);
    el.querySelectorAll("img").forEach((img) => {
      const alt = img.hasAttribute("alt") ? img.getAttribute("alt") : null;
      const report = altStatus(
        alt,
        { inLink: !!img.closest("a[href]"), file: "a.png" },
        rules.spec,
      );
      expect(listed.includes(img), img.outerHTML).to.equal(
        report.status === "fix",
      );
    });
  });

  it("returns nothing without a root or rules", () => {
    expect(imagesNeedingAlt(null, rules)).to.deep.equal([]);
    expect(imagesNeedingAlt(document.body, null)).to.deep.equal([]);
  });
});
