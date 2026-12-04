import { fixture, expect, html, waitUntil } from "@open-wc/testing";
import "../lib/core/ui/haxcms-browser-settings.js";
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
    writePreference("darkMode", true);
    writePreference("readingColors", "sepia");
    globalThis.localStorage.setItem("outline-designer-density", "roomy");
    const el = await fixture(
      html`<haxcms-browser-settings></haxcms-browser-settings>`,
    );
    const list = rows(el).join("|");
    expect(list).to.contain("Dark mode On");
    expect(list).to.contain("Reading colours Sepia");
    expect(list).to.contain("List density Roomy");
    expect(
      globalThis.localStorage.getItem("outline-designer-density"),
    ).to.equal(null);
    // grouped under headings, each button named for what it clears
    expect(el.shadowRoot.querySelector("#group-display")).to.exist;
    expect(
      el.shadowRoot
        .querySelector('button[data-key="darkMode"]')
        .getAttribute("aria-label"),
    ).to.equal("Clear Dark mode");
  });

  it("clears one setting and says so", async () => {
    writePreference("darkMode", true);
    writePreference("soundStatus", false);
    const el = await fixture(
      html`<haxcms-browser-settings></haxcms-browser-settings>`,
    );
    el.shadowRoot.querySelector('button[data-key="darkMode"]').click();
    await el.updateComplete;
    expect(readPreference("darkMode")).to.equal(null);
    expect(readPreference("soundStatus")).to.equal(false);
    expect(rows(el).length).to.equal(1);
    expect(
      el.shadowRoot.querySelector('[role="status"]').textContent.trim(),
    ).to.equal("Dark mode cleared.");
  });

  it("clears everything after asking, and Cancel keeps it", async () => {
    writePreference("darkMode", true);
    writePreference("travelerEra", "neon");
    const el = await fixture(
      html`<haxcms-browser-settings></haxcms-browser-settings>`,
    );
    el.shadowRoot.querySelector("#clear-all").click();
    await el.updateComplete;
    el.shadowRoot.querySelector("#cancel-clear-all").click();
    await el.updateComplete;
    expect(readPreference("travelerEra")).to.equal("neon");
    el.shadowRoot.querySelector("#clear-all").click();
    await el.updateComplete;
    el.shadowRoot.querySelector("#confirm-clear-all").click();
    await el.updateComplete;
    expect(readPreference("darkMode")).to.equal(null);
    expect(readPreference("travelerEra")).to.equal(null);
    expect(el.shadowRoot.querySelector(".empty")).to.exist;
  });

  it("follows a change made elsewhere on the page", async () => {
    const el = await fixture(
      html`<haxcms-browser-settings></haxcms-browser-settings>`,
    );
    writePreference("trayAlign", "right");
    await waitUntil(() => rows(el).length === 1, "row added");
    expect(rows(el)[0]).to.contain("Right");
  });

  it("is accessible", async () => {
    writePreference("darkMode", true);
    const el = await fixture(
      html`<haxcms-browser-settings></haxcms-browser-settings>`,
    );
    await expect(el).shadowDom.to.be.accessible();
  });
});
