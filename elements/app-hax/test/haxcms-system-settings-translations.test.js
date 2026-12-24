import { expect, fixture, html } from "@open-wc/testing";
import "../lib/v2/admin/haxcms-system-settings.js";

describe("haxcms-system-settings follows translations that load late", () => {
  it("renames its panels and keeps what is staged", async () => {
    const el = globalThis.document.createElement("haxcms-system-settings");
    (await fixture(html`<div></div>`)).appendChild(el);
    await el.updateComplete;
    el.panelValues = {
      ...el.panelValues,
      media: { ...el.panelValues.media, staged: 7 },
    };
    el.t = { ...el.t, themes: "Thèmes", themesIntro: "Quels thèmes" };
    await el.updateComplete;
    expect(el.panelMap.themes.label).to.equal("Thèmes");
    expect(el.panelMap.themes.intro).to.equal("Quels thèmes");
    expect(el.panelValues.media.staged).to.equal(7);
  });
});
