import { fixture, expect, html, waitUntil } from "@open-wc/testing";
import "../pdf-browser-viewer.js";

// security (JS-URL): the file value is written to an <a href>, so a script
// scheme must never get there while a real link still does.

function deepAnchors(root, found = []) {
  root.querySelectorAll("*").forEach((node) => {
    if (node.localName === "a" && node.hasAttribute("href")) found.push(node);
    if (node.shadowRoot) deepAnchors(node.shadowRoot, found);
  });
  return found;
}

describe("pdf-browser-viewer link url", () => {
  it("writes a real link to the anchor", async () => {
    const el = await fixture(
      html`<pdf-browser-viewer
        card
        file="https://haxtheweb.org/x"
      ></pdf-browser-viewer>`,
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
      html`<pdf-browser-viewer
        card
        file="java&#9;script:alert(1)"
      ></pdf-browser-viewer>`,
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

  it("keeps a PDF data url downloadable", async () => {
    const file = "data:application/pdf;base64,JVBERi0xLjQK";
    const el = await fixture(
      html`<pdf-browser-viewer card file="${file}"></pdf-browser-viewer>`,
    );
    await waitUntil(
      () =>
        deepAnchors(el.shadowRoot).some((a) => a.getAttribute("href") === file),
      "the data url reaches an anchor",
    );
  });
});
