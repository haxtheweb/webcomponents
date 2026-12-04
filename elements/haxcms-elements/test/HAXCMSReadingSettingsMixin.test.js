import { fixture, expect, html } from "@open-wc/testing";
import { setViewport } from "@web/test-runner-commands";
import { store } from "../lib/core/haxcms-site-store.js";
import {
  READING_DEFAULTS,
  READING_INK,
  TEXTURE_STRENGTH_MAX,
  contrastRatio,
  dimLimits,
  readingStyle,
  readingSettings,
  textureFor,
} from "../lib/core/utils/HAXCMSReadingSettingsMixin.js";
import {
  readPreference,
  writePreference,
  clearPreference,
} from "@haxtheweb/utils/lib/user-preferences.js";
import "@haxtheweb/clean-one/clean-one.js";
import "@haxtheweb/learn-two-theme/learn-two-theme.js";

// other themes left on the page by earlier tests repeat these landmarks
const OTHER_THEMES = [
  "landmark-no-duplicate-banner",
  "landmark-no-duplicate-contentinfo",
  "landmark-no-duplicate-main",
  "landmark-unique",
];
const KEYS = Object.keys(READING_DEFAULTS).map((k) => `reading.${k}`);
const forget = () => KEYS.forEach((k) => clearPreference(k));
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);

describe("HAXCMSReadingSettingsMixin", () => {
  const savedDark = store.darkMode;
  beforeEach(() => {
    forget();
    store.darkMode = false;
  });
  after(() => {
    forget();
    store.darkMode = savedDark;
  });

  it("every default is the theme's own look", () => {
    const { vars, attrs } = readingStyle({ ...READING_DEFAULTS });
    expect(Object.values(vars).filter(Boolean)).to.deep.equal([]);
    expect(Object.values(attrs).filter(Boolean)).to.deep.equal([]);
  });

  it("reads the shared settings, with Dark from the site's dark mode", () => {
    writePreference("reading.page", "sepia");
    writePreference("reading.width", "wide");
    expect(readingSettings().page).to.equal("sepia");
    expect(readingSettings().width).to.equal("wide");
    store.darkMode = true;
    expect(readingSettings().page).to.equal("dark");
  });

  it("every page's text, muted text and links keep AA at full dimming", () => {
    Object.keys(READING_INK).forEach((page) => {
      const ink = READING_INK[page];
      [false, true].forEach((texture) => {
        const strength = texture ? TEXTURE_STRENGTH_MAX[page] : 1;
        const limits = dimLimits(page, texture, strength);
        ["text", "muted", "link"].forEach((role) => {
          // mixed toward the page by the limit (approximated in sRGB here;
          // the limit itself is found in oklab, as color-mix does)
          const d = limits[role];
          expect(d, `${page} ${role}`).to.be.within(0, 1);
          const mixed = rgb(ink[role]).map(
            (v, i) => v * (1 - d) + rgb(ink.page)[i] * d,
          );
          expect(
            contrastRatio(mixed, rgb(ink.page)),
            `${page} ${role} texture ${texture}`,
          ).to.be.at.least(4.4);
        });
      });
    });
  });

  it("dimming and texture tune the page's own colours", () => {
    const { vars, attrs } = readingStyle({
      ...READING_DEFAULTS,
      dim: 0.5,
      texture: true,
    });
    expect(attrs["reading-page"]).to.equal("light");
    expect(vars["--haxcms-reading-dim"]).to.match(/%$/);
    expect(vars["--haxcms-reading-texture"]).to.equal(textureFor("light", 1));
    expect(textureFor("dark", 5)).to.equal(textureFor("dark", 1));
  });

  it("clean-one offers Text settings and applies a choice", async () => {
    const el = await fixture(html`<clean-one></clean-one>`);
    await el.updateComplete;
    const btn = el.shadowRoot.querySelector("#readingsettingsbtn");
    expect(btn).to.exist;
    expect(btn.getAttribute("aria-expanded")).to.equal("false");
    await el.ReadingSettingsOpen();
    expect(btn.getAttribute("aria-expanded")).to.equal("true");
    const panel = el.shadowRoot.querySelector("#readingsettings");
    // every option from the reader: size, typeface, width, spacing, page,
    // dimming, texture
    expect(panel.querySelectorAll(".reading-seg").length).to.equal(5);
    expect(panel.querySelector("#reading-dim")).to.exist;
    expect(panel.querySelector(".reading-switch")).to.exist;
    panel.querySelector(".reading-switch").click();
    await el.updateComplete;
    expect(readPreference("reading.texture")).to.equal(true);
    expect(panel.querySelector("#reading-texture-strength")).to.exist;
    expect(el.getAttribute("reading-page")).to.equal("light");
    const page = el.shadowRoot.querySelector(".haxcms-reading-page");
    expect(globalThis.getComputedStyle(page).backgroundImage).to.contain(
      "data:image/svg+xml",
    );
    await expect(el).shadowDom.to.be.accessible();
    el.ReadingSettingsClose();
  });

  it("the panel fits a phone and every control is reachable", async () => {
    await setViewport({ width: 360, height: 640 });
    try {
      const el = await fixture(html`<learn-two-theme></learn-two-theme>`);
      await el.updateComplete;
      await el.ReadingSettingsOpen();
      const panel = el.shadowRoot.querySelector("#readingsettings");
      const box = panel.getBoundingClientRect();
      expect(box.left).to.be.at.least(0);
      expect(box.right).to.be.at.most(360);
      const buttons = panel.querySelectorAll(".reading-seg button");
      buttons.forEach((b) => {
        const r = b.getBoundingClientRect();
        expect(r.height, b.textContent).to.be.at.least(24);
      });
      await expect(el).shadowDom.to.be.accessible();
      el.ReadingSettingsClose();
    } finally {
      await setViewport({ width: 1280, height: 800 });
    }
  });

  it("stays readable on every page colour, dimmed and textured", async () => {
    for (const page of ["paper", "sepia", "dark"]) {
      const el = await fixture(
        html`<clean-one
          ><p>Reading text with <a href="#x">a link</a> in it.</p></clean-one
        >`,
      );
      el.setReadingSetting("page", page);
      el.setReadingSetting("texture", true);
      el.setReadingSetting("dim", 1);
      await el.updateComplete;
      await el.ReadingSettingsOpen();
      expect(el.getAttribute("reading-page")).to.equal(page);
      // the content's contrast on the page colour; other themes left on the
      // page by earlier tests repeat the landmarks, which is not this test
      await expect(el).to.be.accessible({ ignoredRules: OTHER_THEMES });
      await expect(el).shadowDom.to.be.accessible({
        ignoredRules: OTHER_THEMES,
      });
      el.ReadingSettingsClose();
      forget();
      store.darkMode = false;
    }
  });

  it("clean-one's phone tray opens its own panel", async () => {
    const el = await fixture(html`<clean-one></clean-one>`);
    await el.ReadingSettingsOpen("tray");
    const tray = el.shadowRoot.querySelector("#readingsettings-tray");
    expect(tray.hasAttribute("data-open")).to.equal(true);
    expect(
      el.shadowRoot
        .querySelector("#readingsettingsbtn-tray")
        .getAttribute("aria-expanded"),
    ).to.equal("true");
    // the top bar's stays shut
    expect(
      el.shadowRoot.querySelector("#readingsettings").hasAttribute("data-open"),
    ).to.equal(false);
    el.ReadingSettingsClose();
  });

  it("arrow keys leave fields and sliders alone", async () => {
    const el = await fixture(html`<clean-one></clean-one>`);
    await el.ReadingSettingsOpen();
    const range = el.shadowRoot.querySelector("#reading-dim");
    const e = new KeyboardEvent("keydown", {
      key: "ArrowRight",
      bubbles: true,
      composed: true,
      cancelable: true,
    });
    range.dispatchEvent(e);
    expect(e.defaultPrevented).to.equal(false);
    el.ReadingSettingsClose();
  });
});
