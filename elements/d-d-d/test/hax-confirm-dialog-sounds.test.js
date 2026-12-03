import { html, fixture, expect, waitUntil } from "@open-wc/testing";
import "../lib/hax-confirm-dialog.js";

// the sounds HAX's sound player (the HAXcms store) was asked to play
const heard = [];
const listen = (e) => heard.push(e.detail.sound);

describe("hax-confirm-dialog sounds", () => {
  before(() => globalThis.addEventListener("playaudio", listen));
  after(() => globalThis.removeEventListener("playaudio", listen));
  beforeEach(() => (heard.length = 0));

  it("warns when a destructive confirm opens, and deletes on confirm", async () => {
    const el = await fixture(
      html`<hax-confirm-dialog destructive></hax-confirm-dialog>`,
    );
    await waitUntil(() => heard.includes("warn"), "no warning");
    el.shadowRoot.querySelector('[data-action="confirm"]').click();
    expect(heard).to.deep.equal(["warn", "delete"]);
  });

  it("stays quiet for a confirm that loses nothing", async () => {
    const el = await fixture(html`<hax-confirm-dialog></hax-confirm-dialog>`);
    await el.updateComplete;
    el.shadowRoot.querySelector('[data-action="confirm"]').click();
    expect(heard).to.deep.equal([]);
  });
});
