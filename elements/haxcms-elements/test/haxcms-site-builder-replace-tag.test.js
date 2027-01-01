import { expect } from "@open-wc/testing";
import {
  HAXCMSSiteBuilder,
  closingTagAt,
} from "../lib/core/haxcms-site-builder.js";

// Page content goes in with some of its elements held as replace-tag until
// they are seen. An element inside another of the same kind has to stay
// inside it, however the page was written: on one line or on several.
const held = (html) => {
  const doc = globalThis.document.implementation.createHTMLDocument("t");
  doc.body.innerHTML = HAXCMSSiteBuilder.prototype.replaceTagReplacement.call(
    {},
    html,
  );
  return doc.body;
};
const name = (el) => el.getAttribute("with") || el.localName;
const shape = (el) => [name(el), ...[...el.children].map((c) => shape(c))];

describe("haxcms-site-builder replaceTagReplacement", () => {
  const nested =
    '<a11y-collapse heading="Out"><p>1</p><a11y-collapse heading="In"><p>2</p></a11y-collapse><p>3</p></a11y-collapse><p>4</p>';
  const expected = [
    "body",
    ["a11y-collapse", ["p"], ["a11y-collapse", ["p"]], ["p"]],
    ["p"],
  ];

  it("keeps an element inside another of its kind on one line", () => {
    expect(shape(held(nested))).to.deep.equal(expected);
  });

  it("and with each tag on a line of its own", () => {
    expect(shape(held(nested.replace(/></g, ">\n<")))).to.deep.equal(expected);
  });

  it("keeps siblings after a deep one, and a longer tag name apart", () => {
    expect(
      shape(
        held(
          '<a11y-tabs><a11y-tab id="a"><a11y-tabs><a11y-tab id="b"></a11y-tab></a11y-tabs></a11y-tab><a11y-tab id="c"></a11y-tab></a11y-tabs><hr>',
        ),
      ),
    ).to.deep.equal([
      "body",
      ["a11y-tabs", ["a11y-tab", ["a11y-tabs", ["a11y-tab"]]], ["a11y-tab"]],
      ["hr"],
    ]);
  });

  it("keeps attributes and holds the first element", () => {
    const first = held(nested).firstElementChild;
    expect(first.localName).to.equal("replace-tag");
    expect(first.getAttribute("heading")).to.equal("Out");
  });

  it("closingTagAt finds an element's own end, or none", () => {
    expect(closingTagAt("<x-a><x-a></x-a></x-a>", "x-a", 0)).to.equal(16);
    expect(closingTagAt("<x-a><x-a></x-a>", "x-a", 0)).to.equal(-1);
    expect(closingTagAt("<x-a><x-ab></x-ab></x-a>", "x-a", 0)).to.equal(18);
  });
});
