import { expect, fixture, html } from "@open-wc/testing";
import { haxElementToNode } from "../utils.js";
import { isUnsafeContentTag } from "../lib/sanitize.js";

// A HAX element's own tag decides what gets created, before any of its
// content is sanitized: a <script> made with createElement runs when it is
// connected, so the tag itself must never be one that runs or loads code.
describe("haxElementToNode root tag", () => {
  afterEach(() => {
    delete globalThis.__haxRootTagRan;
  });

  it("never creates a script that runs when inserted", async () => {
    const host = await fixture(html`<div></div>`);
    const node = haxElementToNode({
      tag: "script",
      content: "globalThis.__haxRootTagRan = true;",
      properties: {},
    });
    host.appendChild(node);
    expect(globalThis.__haxRootTagRan).to.equal(undefined);
    expect(host.querySelector("script")).to.equal(null);
  });

  it("refuses the other content-unsafe tags as the root", () => {
    ["SCRIPT", "base", "meta", "link", "noscript"].forEach((tag) => {
      const node = haxElementToNode({ tag, content: "", properties: {} });
      expect(isUnsafeContentTag(node.tagName)).to.equal(false);
    });
  });

  it("keeps ordinary and custom element tags", () => {
    ["p", "img", "video-player", "iframe"].forEach((tag) => {
      const node = haxElementToNode({ tag, content: "", properties: {} });
      expect(node.tagName.toLowerCase()).to.equal(tag);
    });
  });
});
