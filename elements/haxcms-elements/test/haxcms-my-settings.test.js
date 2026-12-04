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
import { loadAvatarCode } from "@haxtheweb/rpg-character/lib/rpg-character-avatar.js";
import { encodeCharacter } from "@haxtheweb/rpg-character/lib/rpg-character-code.js";

// a real character code, different from the one "ada" opens with
const SAVED = encodeCharacter({ base: 1, hair: 3, hat: 2 });

const DRAWN = {
  character: "rpg-character-builder",
  privacy: "privacy-choices",
  saved: "haxcms-browser-settings",
};

const shown = (el) =>
  [...el.shadowRoot.querySelectorAll(".panel")].find((p) => !p.hidden);

describe("haxcms-my-settings", () => {
  beforeEach(() => clearAllPreferences());
  after(() => clearAllPreferences());

  it("opens on the person's character: Character, Privacy, Saved on this browser", async () => {
    expect(MY_SETTINGS_VIEWS).to.deep.equal(["character", "privacy", "saved"]);
    const el = await fixture(
      html`<haxcms-my-settings user-name="ada"></haxcms-my-settings>`,
    );
    const labels = [
      ...el.shadowRoot.querySelectorAll(".hax-ui-seg button"),
    ].map((b) => b.textContent.trim());
    expect(labels).to.deep.equal([
      "Character",
      "Privacy",
      "Saved on this browser",
    ]);
    expect(
      el.shadowRoot
        .querySelector("#show-character")
        .getAttribute("aria-pressed"),
    ).to.equal("true");
    await waitUntil(
      () => el.shadowRoot.querySelector("rpg-character-builder"),
      "character builder drawn",
    );
    expect(shown(el).id).to.equal("panel-character");
  });

  it("Save keeps the character, Cancel undoes what was not saved", async () => {
    const el = await fixture(
      html`<haxcms-my-settings user-name="ada"></haxcms-my-settings>`,
    );
    await waitUntil(
      () => el.shadowRoot.querySelector("rpg-character-builder"),
      "character builder drawn",
    );
    const first = el.shadowRoot.querySelector("rpg-character-builder");
    expect(first.actions).to.equal(true);
    expect(first.seed).to.equal("ada");
    const opened = first.code;
    first.dispatchEvent(
      new CustomEvent("rpg-character-builder-save", {
        bubbles: true,
        composed: true,
        detail: { code: SAVED },
      }),
    );
    // a fresh builder on what was saved, so Save goes quiet again
    await waitUntil(
      () => el.shadowRoot.querySelector("rpg-character-builder") !== first,
      "builder renewed after Save",
    );
    expect(loadAvatarCode("ada", {})).to.equal(SAVED);
    const second = el.shadowRoot.querySelector("rpg-character-builder");
    expect(second.code).to.equal(SAVED);
    second.code = opened;
    second.dispatchEvent(
      new CustomEvent("rpg-character-builder-cancel", {
        bubbles: true,
        composed: true,
        detail: { code: opened },
      }),
    );
    await waitUntil(
      () => el.shadowRoot.querySelector("rpg-character-builder") !== second,
      "builder renewed after Cancel",
    );
    expect(el.shadowRoot.querySelector("rpg-character-builder").code).to.equal(
      SAVED,
    );
    expect(loadAvatarCode("ada", {})).to.equal(SAVED);
  });

  it("with nobody signed in: Privacy first, Saved on this browser one press away", async () => {
    const el = await fixture(html`<haxcms-my-settings></haxcms-my-settings>`);
    expect(el.shadowRoot.querySelector("#show-character")).to.not.exist;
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

  it("arrow keys move between the views, and wrap", async () => {
    const withUser = await fixture(
      html`<haxcms-my-settings user-name="ada"></haxcms-my-settings>`,
    );
    const char = withUser.shadowRoot.querySelector("#show-character");
    char.focus();
    char.dispatchEvent(
      new KeyboardEvent("keydown", { key: "ArrowLeft", bubbles: true }),
    );
    await withUser.updateComplete;
    expect(withUser.view).to.equal("saved");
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

  it("is accessible in every view, on a phone too", async () => {
    writePreference("reading.size", 2);
    for (const width of [1280, 360]) {
      await setViewport({ width, height: 720 });
      for (const view of MY_SETTINGS_VIEWS) {
        const el = await fixture(
          html`<haxcms-my-settings
            user-name="ada"
            view="${view}"
          ></haxcms-my-settings>`,
        );
        await waitUntil(
          () => el.shadowRoot.querySelector(DRAWN[view]),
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
