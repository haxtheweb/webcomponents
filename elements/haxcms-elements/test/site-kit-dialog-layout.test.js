import { expect, waitUntil } from "@open-wc/testing";
import { setViewport } from "@web/test-runner-commands";
import "@haxtheweb/simple-modal/simple-modal.js";
import { _exportSiteAsSkeleton } from "../lib/core/utils/ExportSiteProgram.js";

// The Site Kit dialog keeps one scroll area: its title and its Download
// button stay on screen however long the feature list is.
function deepFind(root, selector) {
  const hit = root.querySelector(selector);
  if (hit) {
    return hit;
  }
  for (const node of root.querySelectorAll("*")) {
    if (node.shadowRoot) {
      const found = deepFind(node.shadowRoot, selector);
      if (found) {
        return found;
      }
    }
  }
  return null;
}

function scrollers(root, out = []) {
  for (const node of root.querySelectorAll("*")) {
    const cs = getComputedStyle(node);
    if (
      /(auto|scroll)/.test(cs.overflowY) &&
      node.scrollHeight > node.clientHeight + 1
    ) {
      out.push(node);
    }
    if (node.shadowRoot) {
      scrollers(node.shadowRoot, out);
    }
  }
  return out;
}

describe("Site Kit dialog layout", () => {
  afterEach(() => {
    globalThis.dispatchEvent(new CustomEvent("simple-modal-hide"));
  });

  for (const [width, height] of [
    [1280, 810],
    [679, 810],
    [390, 700],
  ]) {
    it(`keeps the title and Download button in view at ${width}x${height}`, async () => {
      await setViewport({ width, height });
      await _exportSiteAsSkeleton.call({}, {}, "Kit", "/");
      let panel = null;
      await waitUntil(() => {
        panel = deepFind(document, "haxcms-site-platform-ui");
        return (
          panel &&
          panel.shadowRoot &&
          panel.shadowRoot.querySelector(".actions button:not(.cancel)")
        );
      }, "the Kit dialog did not open");
      await panel.updateComplete;
      const list = panel.shadowRoot.querySelector(".panel-scroll");
      await waitUntil(
        () => list.scrollHeight > list.clientHeight,
        "the feature list did not fill the dialog",
      );
      // only the panel's own list scrolls
      const scrolling = scrollers(document).filter((n) => n !== list);
      expect(
        scrolling.map((n) => n.tagName + "#" + n.id + "." + n.className),
      ).to.deep.equal([]);
      const rect = panel.shadowRoot
        .querySelector(".actions button:not(.cancel)")
        .getBoundingClientRect();
      expect(rect.bottom).to.be.at.most(globalThis.innerHeight);
      expect(rect.top).to.be.at.least(0);
      // Cancel sits beside Download, in view, and closes the dialog
      // (haxtheweb/issues#3542 E7)
      const cancel = panel.shadowRoot.querySelector(".actions button.cancel");
      expect(cancel.textContent.trim()).to.equal("Cancel");
      expect(cancel.getBoundingClientRect().bottom).to.be.at.most(
        globalThis.innerHeight,
      );
      cancel.click();
      await waitUntil(() => !deepFind(document, "haxcms-site-platform-ui"));
      globalThis.dispatchEvent(new CustomEvent("simple-modal-hide"));
      await waitUntil(() => !deepFind(document, "haxcms-site-platform-ui"));
    });
  }
});
