import { expect } from "@open-wc/testing";
import {
  inPlaceField,
  inPlaceOperations,
  inPlaceSave,
  SITE_DETAIL_OPERATIONS,
  IN_PLACE_FIELD_LABELS,
} from "../lib/core/utils/HAXCMSInPlaceFields.js";

// The allow-list: an address names one value a theme may let a person change
// where it is drawn. Anything not on the list is refused before an event is
// fired, so a crafted address can never reach a save endpoint.

describe("HAXCMSInPlaceFields", () => {
  it("parses the addresses on the list", () => {
    expect(inPlaceField("site:title")).to.include({
      scope: "site",
      field: "title",
      id: null,
      operation: "setTitle",
      key: "title",
      kind: "text",
      required: true,
      label: "siteTitle",
    });
    expect(inPlaceField("site:image")).to.include({
      operation: "setImage",
      kind: "image",
      required: false,
    });
    expect(inPlaceField("page:icon:item-1_A")).to.include({
      scope: "page",
      field: "icon",
      id: "item-1_A",
      operation: "setIcon",
      kind: "icon",
    });
    expect(inPlaceField("page:description:x")).to.include({
      operation: "setDescription",
      required: false,
    });
  });

  it("refuses anything else", () => {
    [
      undefined,
      null,
      42,
      "",
      "site",
      "site:",
      "site:content",
      "site:title:extra",
      "page:title",
      "page:title:",
      "page:title:../../etc",
      "page:title:a b",
      "page:title:<img>",
      "page:title:" + "a".repeat(129),
      "page:title:a:b",
      "theme:title",
      "__proto__:title",
      "site:__proto__",
      "site:constructor",
      "page:toString:item-1",
    ].forEach((address) => {
      expect(inPlaceField(address), String(address)).to.equal(null);
    });
  });

  it("lists each scope's operations within what the backends accept", () => {
    expect(inPlaceOperations("site")).to.deep.equal(SITE_DETAIL_OPERATIONS);
    expect(inPlaceOperations("page")).to.deep.equal([
      "setTitle",
      "setDescription",
      "setIcon",
      "setTags",
      "setImage",
    ]);
    expect(inPlaceOperations("nope")).to.deep.equal([]);
  });

  it("takes the author's name and portrait as site fields", () => {
    expect(inPlaceField("site:authorName")).to.include({
      operation: "setAuthorName",
      kind: "text",
    });
    expect(inPlaceField("site:authorImage")).to.include({
      operation: "setAuthorImage",
      kind: "image",
    });
    // a portrait's alt text is the author's name, not a field of its own
    expect(inPlaceField("site:authorImage").altField).to.equal(undefined);
    expect(SITE_DETAIL_OPERATIONS).to.include.members([
      "setAuthorName",
      "setAuthorImage",
    ]);
  });

  it("has an English name for every field", () => {
    ["site", "page"].forEach((scope) => {
      [
        "title",
        "description",
        "icon",
        "image",
        "imageAlt",
        "authorName",
        "authorImage",
      ].forEach((f) => {
        const field = inPlaceField(
          scope === "site" ? `site:${f}` : `page:${f}:p`,
        );
        if (field) {
          expect(IN_PLACE_FIELD_LABELS[field.label]).to.be.a("string");
        }
      });
    });
  });

  it("fires one single-field save per allowed address", () => {
    const seen = [];
    const listen = (e) => seen.push([e.type, Object.assign({}, e.detail)]);
    globalThis.addEventListener("haxcms-save-site-details", listen);
    globalThis.addEventListener("haxcms-save-node-details", listen);
    const respond = () => {};
    let sent;
    try {
      sent = [
        inPlaceSave("site:description", "New description", respond),
        inPlaceSave("page:title:about", "About HAX"),
        // a required field is never saved blank
        inPlaceSave("site:title", "   "),
        inPlaceSave("page:title:about", ""),
        // not on the list
        inPlaceSave("site:content", "<script>"),
        inPlaceSave("page:title:a/b", "x"),
        // a value that is not text is saved as empty
        inPlaceSave("site:imageAlt", { bad: true }),
      ];
    } finally {
      globalThis.removeEventListener("haxcms-save-site-details", listen);
      globalThis.removeEventListener("haxcms-save-node-details", listen);
    }
    expect(sent).to.deep.equal([true, true, false, false, false, false, true]);
    expect(seen).to.deep.equal([
      [
        "haxcms-save-site-details",
        {
          operation: "setDescription",
          address: "site:description",
          description: "New description",
          respond: respond,
        },
      ],
      [
        "haxcms-save-node-details",
        {
          operation: "setTitle",
          address: "page:title:about",
          title: "About HAX",
          id: "about",
          idOrSlug: "about",
        },
      ],
      [
        "haxcms-save-site-details",
        { operation: "setImageAlt", address: "site:imageAlt", imageAlt: "" },
      ],
    ]);
  });
});
