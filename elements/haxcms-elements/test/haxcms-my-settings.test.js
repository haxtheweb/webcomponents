import { fixture, expect, html, waitUntil } from "@open-wc/testing";
import { setViewport } from "@web/test-runner-commands";
import {
  openMySettings,
  MY_SETTINGS_VIEWS,
} from "../lib/core/ui/haxcms-my-settings.js";
import {
  writePreference,
  clearAllPreferences,
} from "@haxtheweb/utils/lib/user-preferences.js";

const shown = (el) =>
  [...el.shadowRoot.querySelectorAll(".panel")].find((p) => !p.hidden);

describe("haxcms-my-settings", () => {
  beforeEach(() => clearAllPreferences());
  after(() => clearAllPreferences());

  it("opens on Privacy, with Saved on this browser one press away", async () => {
    const el = await fixture(html`<haxcms-my-settings></haxcms-my-settings>`);
    expect(MY_SETTINGS_VIEWS).to.deep.equal(["privacy", "saved"]);
    const privacy = el.shadowRoot.querySelector("#show-privacy");
    const saved = el.shadowRoot.querySelector("#show-saved");
    // an icon and a word on each, like every HAX view switcher
    expect(privacy.querySelector("simple-icon-lite")).to.exist;
    expect(privacy.textContent.trim()).to.equal("Privacy");
    expect(saved.textContent.trim()).to.equal("Saved on this browser");
    expect(privacy.getAttribute("aria-pressed")).to.equal("true");
    await waitUntil(
      () => el.shadowRoot.querySelector("privacy-choices"),
      "privacy choices drawn",
    );
    expect(shown(el).id).to.equal("panel-privacy");
    // the saved list loads the first time it is shown
    expect(el.shadowRoot.querySelector("haxcms-browser-settings")).to.not.exist;
    saved.click();
    await waitUntil(
      () => el.shadowRoot.querySelector("haxcms-browser-settings"),
      "saved settings drawn",
    );
    expect(saved.getAttribute("aria-pressed")).to.equal("true");
    expect(shown(el).id).to.equal("panel-saved");
  });

  it("lists saved settings without repeating the privacy choices", async () => {
    writePreference("hax.darkMode", true);
    writePreference("hax.consent", { youtube: "allow" });
    const el = await fixture(
      html`<haxcms-my-settings view="saved"></haxcms-my-settings>`,
    );
    await waitUntil(
      () => el.shadowRoot.querySelector("haxcms-browser-settings"),
      "saved settings drawn",
    );
    const list = el.shadowRoot.querySelector("haxcms-browser-settings");
    await list.updateComplete;
    const text = list.shadowRoot.textContent;
    expect(text).to.contain("Dark mode");
    expect(list.shadowRoot.querySelector("#group-privacy")).to.not.exist;
  });

  it("arrow keys move between the two views", async () => {
    const el = await fixture(html`<haxcms-my-settings></haxcms-my-settings>`);
    const privacy = el.shadowRoot.querySelector("#show-privacy");
    privacy.focus();
    privacy.dispatchEvent(
      new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }),
    );
    await el.updateComplete;
    expect(el.view).to.equal("saved");
    expect(el.shadowRoot.activeElement.id).to.equal("show-saved");
    expect(
      el.shadowRoot.querySelector("#show-privacy").getAttribute("tabindex"),
    ).to.equal("-1");
  });

  it("opens in a dialog on the view asked for", async () => {
    let detail = null;
    const grab = (e) => {
      detail = e.detail;
      e.stopImmediatePropagation();
    };
    globalThis.addEventListener("simple-modal-show", grab, { capture: true });
    try {
      await openMySettings(globalThis.document.body, { view: "saved" });
    } finally {
      globalThis.removeEventListener("simple-modal-show", grab, {
        capture: true,
      });
    }
    expect(detail.title).to.equal("My Settings");
    expect(detail.elements.content.view).to.equal("saved");
    expect(detail.elements.content.inDialog).to.equal(true);
  });

  it("is accessible in both views, on a phone too", async () => {
    writePreference("reading.size", 2);
    for (const width of [1280, 360]) {
      await setViewport({ width, height: 720 });
      for (const view of MY_SETTINGS_VIEWS) {
        const el = await fixture(
          html`<haxcms-my-settings view="${view}"></haxcms-my-settings>`,
        );
        await waitUntil(
          () =>
            el.shadowRoot.querySelector(
              view === "privacy"
                ? "privacy-choices"
                : "haxcms-browser-settings",
            ),
          `${view} drawn`,
        );
        const seg = el.shadowRoot.querySelector(".hax-ui-seg");
        expect(seg.getBoundingClientRect().right).to.be.at.most(width);
        el.shadowRoot.querySelectorAll(".hax-ui-seg button").forEach((b) => {
          expect(b.getBoundingClientRect().height).to.be.at.least(24);
        });
        await expect(el).shadowDom.to.be.accessible();
      }
    }
    await setViewport({ width: 1280, height: 800 });
  });
});
