import { fixture, expect, html, waitUntil } from "@open-wc/testing";
import "../lib/hax-tray.js";

// haxtheweb/issues#3542 D1: after Discard the selected block is gone, and
// the tray's Configure form must not keep showing its settings
describe("hax-tray with nothing selected", () => {
  it("empties the Configure form when the active block goes away", async () => {
    const tray = await fixture(html`<hax-tray></hax-tray>`);
    await tray.updateComplete;
    const form = tray.shadowRoot.querySelector("#settingsform");
    // as _setupForm leaves it for a selected block
    tray.activeNode = document.createElement("p");
    tray.activeTagName = "Paragraph";
    tray.humanName = "Paragraph";
    await tray.updateComplete;
    form.fields = [
      {
        property: "settings",
        inputMethod: "collapse",
        properties: [{ property: "configure", properties: [] }],
      },
    ];
    form.value = { settings: { configure: { text: "discarded" } } };
    tray.activeNode = null;
    await tray.updateComplete;
    await waitUntil(() => tray.activeTagName === "", "form forgotten");
    expect(form.fields).to.deep.equal([]);
    expect(form.value).to.deep.equal({});
    expect(tray.activeSchema[0].properties).to.deep.equal([]);
    await tray.updateComplete;
    // Edit has nothing to configure
    expect(
      tray.shadowRoot.querySelector("#content-edit").hasAttribute("disabled"),
    ).to.equal(true);
  });
});
