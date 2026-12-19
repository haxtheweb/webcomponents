import { fixture, expect, html, waitUntil } from "@open-wc/testing";
import "../lib/core/ui/haxcms-browser-settings.js";
import { answerAdminDialogs } from "./fixtures/admin-dialog-answers.js";
import {
  readPreference,
  writePreference,
  clearAllPreferences,
} from "@haxtheweb/utils/lib/user-preferences.js";

const rows = (el) =>
  [...el.shadowRoot.querySelectorAll("li")].map((li) =>
    li.textContent.replace(/\s+/g, " ").trim(),
  );

describe("haxcms-browser-settings", () => {
  beforeEach(() => {
    clearAllPreferences();
  });
  afterEach(() => {
    clearAllPreferences();
  });

  it("says when nothing is remembered", async () => {
    const el = await fixture(
      html`<haxcms-browser-settings></haxcms-browser-settings>`,
    );
    expect(el.shadowRoot.querySelector(".empty")).to.exist;
    expect(el.shadowRoot.querySelector("#clear-all").disabled).to.equal(true);
  });

  it("lists every remembered setting in words, old keys included", async () => {
    writePreference("hax.darkMode", true);
    writePreference("reading.page", "sepia");
    writePreference("reading.dim", 0.4);
    globalThis.localStorage.setItem("outline-designer-density", "roomy");
    const el = await fixture(
      html`<haxcms-browser-settings></haxcms-browser-settings>`,
    );
    const list = rows(el).join("|");
    expect(list).to.contain("Dark mode On");
    expect(list).to.contain("Page color Sepia");
    expect(list).to.contain("Text dimming 40%");
    expect(list).to.contain("List density Roomy");
    expect(
      globalThis.localStorage.getItem("outline-designer-density"),
    ).to.equal(null);
    // grouped under headings, each button named for what it clears
    expect(el.shadowRoot.querySelector("#group-display")).to.exist;
    expect(
      el.shadowRoot
        .querySelector('button[data-key="hax.darkMode"]')
        .getAttribute("aria-label"),
    ).to.equal("Clear Dark mode");
  });

  it("names an era and a lens, never their ids (haxtheweb/issues#3546)", async () => {
    writePreference("hax.travelerEra", "wartime");
    writePreference("goggles.lens", { lens: "flag" });
    const el = await fixture(
      html`<haxcms-browser-settings></haxcms-browser-settings>`,
    );
    const list = rows(el).join("|");
    expect(list).to.contain("Future Traveler's era 1940s home front");
    expect(list).to.contain("Goggles lens Flag");
    expect(list).to.not.contain("wartime");
  });

  it("clears one setting and says so", async () => {
    writePreference("hax.darkMode", true);
    writePreference("hax.sound", false);
    const el = await fixture(
      html`<haxcms-browser-settings></haxcms-browser-settings>`,
    );
    el.shadowRoot.querySelector('button[data-key="hax.darkMode"]').click();
    await el.updateComplete;
    expect(readPreference("hax.darkMode")).to.equal(null);
    expect(readPreference("hax.sound")).to.equal(false);
    expect(rows(el).length).to.equal(1);
    expect(
      el.shadowRoot.querySelector('[role="status"]').textContent.trim(),
    ).to.equal("Dark mode cleared.");
  });

  it("clears everything after a danger confirm, and Cancel keeps it", async () => {
    writePreference("hax.darkMode", true);
    writePreference("hax.travelerEra", "neon");
    const el = await fixture(
      html`<haxcms-browser-settings></haxcms-browser-settings>`,
    );
    const asked = [];
    let restore = answerAdminDialogs({
      confirm: () => {
        const c = globalThis.document.querySelector("haxcms-admin-confirm");
        asked.push(c.danger);
        return false;
      },
    });
    el.shadowRoot.querySelector("#clear-all").click();
    await waitUntil(() => asked.length === 1, "asked first");
    restore();
    expect(asked[0]).to.equal(true);
    expect(readPreference("hax.travelerEra")).to.equal("neon");
    let cleared = 0;
    el.addEventListener("haxcms-browser-settings-cleared", () => cleared++);
    restore = answerAdminDialogs({ confirm: () => true });
    el.shadowRoot.querySelector("#clear-all").click();
    await waitUntil(() => cleared === 1, "cleared");
    restore();
    await el.updateComplete;
    expect(readPreference("hax.darkMode")).to.equal(null);
    expect(readPreference("hax.travelerEra")).to.equal(null);
    expect(el.shadowRoot.querySelector(".empty")).to.exist;
  });

  it("follows a change made elsewhere on the page", async () => {
    const el = await fixture(
      html`<haxcms-browser-settings></haxcms-browser-settings>`,
    );
    writePreference("hax-tray.align", "right");
    await waitUntil(() => rows(el).length === 1, "row added");
    expect(rows(el)[0]).to.contain("Right");
  });

  it("is accessible", async () => {
    writePreference("hax.darkMode", true);
    const el = await fixture(
      html`<haxcms-browser-settings></haxcms-browser-settings>`,
    );
    await expect(el).shadowDom.to.be.accessible();
  });
});
