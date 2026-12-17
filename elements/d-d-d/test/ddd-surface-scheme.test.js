import { fixture, expect, html, waitUntil } from "@open-wc/testing";
import "../d-d-d.js";

// Blocks whose fill does not change with the page's mode draw in the scheme
// of that fill, so markers, links and controls inside match it on a dark
// page; frames keep the default scheme so browsers paint no opaque band
// under an embed; a heading's instructional icon hangs its wrapped lines
describe("DDD surfaces draw in the scheme of their fill", () => {
  const scheme = (el) => globalThis.getComputedStyle(el).colorScheme;

  it("draws an accent box in the light scheme on a dark page", async () => {
    const el = await fixture(
      html`<div style="color-scheme: only dark">
        <d-d-d></d-d-d>
        <ol data-accent="12">
          <li>One</li>
        </ol>
        <p data-accent="2">Text <a href="#x">link</a></p>
      </div>`,
    );
    const ol = el.querySelector("ol");
    await waitUntil(() => scheme(ol) === "light", "accent scheme");
    // the box's ink is the accent ink, never the dark page's light text
    expect(globalThis.getComputedStyle(ol).color).to.equal("rgb(0, 0, 0)");
    // the list numbers are dark on the pale box
    const marker = globalThis.getComputedStyle(
      ol.querySelector("li"),
      "::marker",
    ).color;
    expect(marker).to.not.equal("rgb(187, 187, 187)");
    expect(scheme(el.querySelector("p[data-accent] a"))).to.equal("light");
  });

  it("matches a numbered primary fill's scheme to its ink", async () => {
    const el = await fixture(
      html`<div style="color-scheme: only dark">
        <d-d-d></d-d-d>
        <h3 class="light" data-design-treatment="bg" data-primary="8">
          Light fill
        </h3>
        <h3 class="dark" data-design-treatment="bg" data-primary="1">
          Dark fill
        </h3>
      </div>`,
    );
    await waitUntil(
      () => scheme(el.querySelector(".light")) === "light",
      "light fill scheme",
    );
    expect(scheme(el.querySelector(".dark"))).to.equal("dark");
  });

  it("keeps embeds in the default scheme", async () => {
    const el = await fixture(
      html`<div style="color-scheme: only dark">
        <d-d-d></d-d-d>
        <iframe title="embed" srcdoc="<p>hi</p>"></iframe>
      </div>`,
    );
    const frame = el.querySelector("iframe");
    await waitUntil(() => scheme(frame) === "normal", "frame scheme");
  });

  it("hangs a wrapped instructional heading after its icon", async () => {
    const el = await fixture(
      html`<div style="width: 320px">
        <d-d-d></d-d-d>
        <h3 data-instructional-action="read">
          Optional reading that is long enough to wrap to a second line
        </h3>
      </div>`,
    );
    const h = el.querySelector("h3[data-instructional-action]");
    await waitUntil(
      () => parseFloat(globalThis.getComputedStyle(h).paddingInlineStart) > 0,
      "hang padding",
    );
    // the icon takes no room in the text flow, so it no longer makes the
    // first line taller than the rest
    const icon = globalThis.getComputedStyle(h, "::before");
    expect(icon.position).to.equal("absolute");
    expect(globalThis.getComputedStyle(h).textIndent).to.equal("0px");
  });
});
