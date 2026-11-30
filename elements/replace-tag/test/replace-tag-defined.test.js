import { expect, waitUntil } from "@open-wc/testing";
import "../replace-tag.js";

// A replace-tag whose target is already defined swaps right away. One made
// outside the document (cloned, imported or parsed into a fragment, as the
// site builder and nested content do) used to stay a "Loading..." placeholder
// forever: it tried to swap in its constructor, before it had a parent.
class RtDefinedProbe extends HTMLElement {}
if (!customElements.get("rt-defined-probe")) {
  customElements.define("rt-defined-probe", RtDefinedProbe);
}
class RtDefinedOuter extends HTMLElement {}
if (!customElements.get("rt-defined-outer")) {
  customElements.define("rt-defined-outer", RtDefinedOuter);
}

describe("replace-tag with a defined target", () => {
  let host;
  beforeEach(() => {
    host = globalThis.document.createElement("div");
    globalThis.document.body.appendChild(host);
  });
  afterEach(() => {
    host.remove();
  });

  it("swaps a replace-tag imported from a template once it is connected", async () => {
    const tpl = globalThis.document.createElement("template");
    // eslint-disable-next-line haxtheweb-html/unsanitized-html-sink -- static test markup in an inert template
    tpl.innerHTML =
      '<replace-tag with="rt-defined-probe" title="b"><p>kept</p></replace-tag>';
    const node = globalThis.document.importNode(
      tpl.content.firstElementChild,
      true,
    );
    expect(node.parentNode).to.equal(null);
    host.appendChild(node);
    await waitUntil(() => host.querySelector("rt-defined-probe"));
    const swapped = host.querySelector("rt-defined-probe");
    expect(host.querySelector("replace-tag")).to.equal(null);
    expect(swapped.getAttribute("title")).to.equal("b");
    expect(swapped.hasAttribute("with")).to.equal(false);
    expect(swapped.hasAttribute("laser-loader")).to.equal(false);
    expect(swapped.querySelector("p").textContent).to.equal("kept");
  });

  it("swaps nested replace-tags parsed into a fragment", async () => {
    host.append(
      globalThis.document
        .createRange()
        .createContextualFragment(
          '<replace-tag with="rt-defined-outer"><replace-tag with="rt-defined-probe" title="a"><p>x</p></replace-tag></replace-tag>',
        ),
    );
    await waitUntil(
      () =>
        host.querySelector("rt-defined-outer > rt-defined-probe") &&
        !host.querySelector("replace-tag"),
    );
    expect(
      host.querySelector("rt-defined-outer > rt-defined-probe").textContent,
    ).to.equal("x");
  });
});
