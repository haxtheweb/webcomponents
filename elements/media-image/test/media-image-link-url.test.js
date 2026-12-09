import { fixture, expect, html, waitUntil } from "@open-wc/testing";
import "../media-image.js";

// security (JS-URL): the link value is written to an <a href>, so a script
// scheme must never get there while a real link still does.

function deepAnchors(root, found = []) {
  root.querySelectorAll("*").forEach((node) => {
    if (node.localName === "a" && node.hasAttribute("href")) found.push(node);
    if (node.shadowRoot) deepAnchors(node.shadowRoot, found);
  });
  return found;
}

describe("media-image link url", () => {
  it("writes a real link to the anchor", async () => {
    const el = await fixture(
      html`<media-image
        source="https://cdn.hax.cloud/x.png"
        alt="x"
        link="https://haxtheweb.org/x"
      ></media-image>`,
    );
    await waitUntil(
      () =>
        deepAnchors(el.shadowRoot).some(
          (a) => a.getAttribute("href") === "https://haxtheweb.org/x",
        ),
      "the link reaches an anchor",
    );
  });

  it("never writes javascript: to an anchor", async () => {
    const el = await fixture(
      html`<media-image
        source="https://cdn.hax.cloud/x.png"
        alt="x"
        link="java&#9;script:alert(1)"
      ></media-image>`,
    );
    await el.updateComplete;
    const anchors = deepAnchors(el.shadowRoot);
    anchors.forEach((a) => {
      expect(a.getAttribute("href").replace(/\s/g, "")).to.not.match(
        /^javascript:/i,
      );
      expect(a.protocol).to.not.equal("javascript:");
    });
  });
});
