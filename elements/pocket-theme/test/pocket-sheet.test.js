import { fixture, expect, html, waitUntil } from "@open-wc/testing";
import "../lib/pocket-sheet.js";

describe("pocket-sheet", () => {
  it("opens as a modal dialog and closes from its labelled button", async () => {
    const opener = await fixture(html`<button>Open</button>`);
    const el = await fixture(
      html`<pocket-sheet heading="Playlist" close-label="Close"
        ><p>Body</p></pocket-sheet
      >`,
    );
    opener.focus();
    el.show();
    await el.updateComplete;
    const dialog = el.shadowRoot.querySelector("dialog");
    expect(dialog.open).to.equal(true);
    expect(dialog.getAttribute("aria-labelledby")).to.equal("title");
    expect(el.shadowRoot.querySelector("#title").textContent).to.equal(
      "Playlist",
    );
    const close = el.shadowRoot.querySelector(".close");
    expect(close.textContent.trim()).to.equal("Close");
    close.click();
    await el.updateComplete;
    expect(dialog.open).to.equal(false);
    expect(el.open).to.equal(false);
    await waitUntil(() => globalThis.document.activeElement === opener);
  });

  it("stays in step when the dialog closes itself (Escape)", async () => {
    const el = await fixture(
      html`<pocket-sheet heading="Menu"></pocket-sheet>`,
    );
    el.show();
    await el.updateComplete;
    el.shadowRoot.querySelector("dialog").close();
    await waitUntil(() => el.open === false);
  });

  it("passes the a11y audit when open", async () => {
    const el = await fixture(
      html`<pocket-sheet heading="Menu"><p>Pages</p></pocket-sheet>`,
    );
    el.show();
    await el.updateComplete;
    // the sheet slides up from 0.4 opacity; audit the settled colors, not a
    // half-faded first frame (no animation at all under reduced motion)
    const dialog = el.shadowRoot.querySelector("dialog");
    await Promise.all(dialog.getAnimations().map((a) => a.finished));
    await expect(el).shadowDom.to.be.accessible();
    el.hide();
  });

  it("is a labelled panel when docked, and show() moves focus to its heading", async () => {
    const el = await fixture(
      html`<pocket-sheet heading="Playlist" docked><p>Body</p></pocket-sheet>`,
    );
    expect(el.shadowRoot.querySelector("dialog")).to.equal(null);
    const panel = el.shadowRoot.querySelector("section.panel");
    expect(panel.getAttribute("aria-labelledby")).to.equal("title");
    el.show();
    expect(el.open).to.equal(false);
    expect(el.shadowRoot.activeElement.id).to.equal("title");
    await expect(el).shadowDom.to.be.accessible();
  });

  it("closes an open sheet when it docks", async () => {
    const el = await fixture(
      html`<pocket-sheet heading="Menu"><p>Pages</p></pocket-sheet>`,
    );
    el.show();
    await el.updateComplete;
    el.docked = true;
    await waitUntil(() => el.open === false);
    expect(el.shadowRoot.querySelector("dialog")).to.equal(null);
  });
});
