import { expect } from "@open-wc/testing";
import { undoSignature } from "../lib/hax-undo-signature.js";

// Undo starts empty: marks the editor puts on the page are not edits
// (haxtheweb/issues#3559 S47)
describe("undoSignature", () => {
  it("is the same when only the editor's marks or attribute order differ", () => {
    const before =
      '<page-break title="A" data-hax-ray="" element-visible="" resource="#1"></page-break><p data-hax-active="data-hax-active" contenteditable="true" role="textbox" aria-label="Paragraph, editing" data-rte-editing-name="">Hi</p>';
    const after =
      '<page-break element-visible="" title="A" resource="#2"></page-break><p data-hax-ray="Paragraph">Hi</p>';
    expect(undoSignature(before)).to.equal(undoSignature(after));
  });

  it("leaves out what the editor learns about a heading or a picture (haxtheweb/issues#3559 S80, S100)", () => {
    expect(
      undoSignature(
        '<h2 data-original-level="H2">Hi</h2><self-check image-loaded="">x</self-check>',
      ),
    ).to.equal(undoSignature("<h2>Hi</h2><self-check>x</self-check>"));
  });

  it("differs when the words, a setting or an author's label differ", () => {
    const base = undoSignature('<p class="a">Hi</p>');
    expect(undoSignature('<p class="a">Ho</p>')).to.not.equal(base);
    expect(undoSignature('<p class="b">Hi</p>')).to.not.equal(base);
    expect(undoSignature('<p class="a" aria-label="x">Hi</p>')).to.not.equal(
      base,
    );
  });
});
