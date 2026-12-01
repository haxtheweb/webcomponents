// Page check (haxtheweb/issues#3437): the top bar chip and the live field
// verdicts use the same rules as the Dashboard's reports, so they agree.
import { fixture, expect, html } from "@open-wc/testing";
import {
  loadAuditRules,
  auditPage,
  findingNode,
  imageAltVerdict,
  mediaTitleField,
} from "../lib/core/utils/haxcms-page-audit.js";
import { altStatus } from "../lib/core/insights/insights-analyzer.js";

describe("haxcms-page-audit", () => {
  let rules;
  before(async () => {
    rules = await loadAuditRules();
  });

  const kinds = (root) =>
    auditPage(root, rules).findings.map((f) => `${f.kind}:${f.status}`);

  it("is green for a clean page", async () => {
    const el = await fixture(
      html`<div>
        <h2>Intro</h2>
        <p>Text</p>
        <img src="files/cat.png" alt="A tabby cat asleep on a keyboard" />
        <h3>Detail</h3>
        <video-player
          source="files/a.mp4"
          media-title="Lab safety walkthrough"
          track="files/a.vtt"
        ></video-player>
      </div>`,
    );
    const result = auditPage(el, rules);
    expect(result.status).to.equal("ok");
    expect(result.findings).to.deep.equal([]);
  });

  it("flags headings out of order and an extra h1", async () => {
    const el = await fixture(
      html`<div>
        <h1>Again</h1>
        <h2>Ok</h2>
        <h4>Skipped</h4>
      </div>`,
    );
    expect(kinds(el)).to.deep.equal(["headingH1:fix", "headingSkip:fix"]);
    const skip = auditPage(el, rules).findings[1];
    expect(skip.data.from).to.equal("h2");
    expect(skip.data.to).to.equal("h4");
  });

  it("is red when something needs fixing, yellow when only review", async () => {
    const red = await fixture(html`<div><img src="files/a.png" /></div>`);
    expect(auditPage(red, rules).status).to.equal("fix");
    const yellow = await fixture(
      html`<div><img src="files/a.png" alt="" /></div>`,
    );
    expect(auditPage(yellow, rules).status).to.equal("check");
  });

  it("flags media titles and captions by the media report's rules", async () => {
    const el = await fixture(
      html`<div>
        <video-player source="files/a.mp4"></video-player>
        <video-player source="files/b.mp4" media-title="Video"></video-player>
        <video-player
          source="https://www.youtube.com/watch?v=x"
          media-title="Field trip"
        ></video-player>
      </div>`,
    );
    expect(kinds(el)).to.deep.equal([
      "mediaTitleMissing:fix",
      "captions:fix",
      "mediaTitleGeneric:check",
      "captions:fix",
      "captionsYoutube:check",
    ]);
  });

  it("flags tables without headers and links without text", async () => {
    const el = await fixture(
      html`<div>
        <table>
          <tr>
            <td>1</td>
          </tr>
        </table>
        <a href="/x"></a>
        <a href="/y">Named</a>
      </div>`,
    );
    expect(kinds(el)).to.deep.equal(["tableHeaders:fix", "linkName:fix"]);
  });

  it("points each finding at its element, by tag and position", async () => {
    const el = await fixture(
      html`<div>
        <img src="files/a.png" alt="A chart of enrolment" />
        <img src="files/b.png" />
      </div>`,
    );
    const [finding] = auditPage(el, rules).findings;
    expect(finding.index).to.equal(1);
    expect(findingNode(el, finding)).to.equal(el.querySelectorAll("img")[1]);
  });

  it("agrees with the Dashboard's alt review", async () => {
    const el = await fixture(
      html`<div>
        <img src="files/a.png" />
        <img src="files/a.png" alt="" />
        <a href="/x"><img src="files/a.png" alt="" /></a>
        <img src="files/a.png" alt="a.png" />
        <img src="files/a.png" alt="A photo of the lab bench" />
      </div>`,
    );
    el.querySelectorAll("img").forEach((img) => {
      const alt = img.hasAttribute("alt") ? img.getAttribute("alt") : null;
      const report = altStatus(
        alt,
        { inLink: !!img.closest("a[href]"), file: "a.png" },
        rules.spec,
      );
      expect(imageAltVerdict(img, rules).status, img.outerHTML).to.equal(
        report.status,
      );
    });
  });

  it("judges a value being typed, not only the saved one", async () => {
    const img = await fixture(html`<img src="files/a.png" />`);
    expect(imageAltVerdict(img, rules, "a.png").status).to.equal("fix");
    expect(imageAltVerdict(img, rules, "A red barn").status).to.equal("ok");
  });

  it("knows which elements have a media title field", async () => {
    const vp = await fixture(html`<video-player></video-player>`);
    expect(mediaTitleField(vp, rules).attribute).to.equal("media-title");
    const p = await fixture(html`<p></p>`);
    expect(mediaTitleField(p, rules)).to.equal(null);
  });

  it("returns a clean result without a root or rules", () => {
    expect(auditPage(null, rules).status).to.equal("ok");
    expect(auditPage(document.body, null).findings).to.deep.equal([]);
  });

  it("leaves a decorative image alone, unless it is a link", async () => {
    const el = await fixture(
      html`<div>
        <img src="files/a.png" alt="" data-decorative-image />
        <img src="files/b.png" alt="" />
        <a href="/x"><img src="files/c.png" alt="" data-decorative-image /></a>
        <img src="files/d.png" alt="A dog" data-decorative-image />
      </div>`,
    );
    // the linked one also leaves its link with no name
    expect(kinds(el)).to.deep.equal([
      "alt:check",
      "linkName:fix",
      "alt:fix",
      "alt:check",
    ]);
    const reasons = auditPage(el, rules)
      .findings.filter((f) => f.kind === "alt")
      .map((f) => f.data.reason);
    expect(reasons).to.deep.equal([
      "emptyAlt",
      "emptyAltInLink",
      "decorativeWithAlt",
    ]);
  });
});
