import { fixture, expect, html, waitUntil } from "@open-wc/testing";
import { setViewport } from "@web/test-runner-commands";
import {
  openMySettings,
  MY_SETTINGS_VIEWS,
} from "../lib/core/ui/haxcms-my-settings.js";
import {
  writePreference,
  readPreference,
  clearAllPreferences,
} from "@haxtheweb/utils/lib/user-preferences.js";
import { answerAdminDialogs } from "./fixtures/admin-dialog-answers.js";
import { loadAvatarCode } from "@haxtheweb/rpg-character/lib/rpg-character-avatar.js";
import { encodeCharacter } from "@haxtheweb/rpg-character/lib/rpg-character-code.js";

// a real character code, different from the one "ada" opens with
const SAVED = encodeCharacter({ base: 1, hair: 3, hat: 2 });

const DRAWN = {
  signin: "haxcms-sign-in-settings",
  character: "rpg-character-builder",
  privacy: "privacy-choices",
  language: "haxcms-language-picker",
  saved: "haxcms-browser-settings",
};

const shown = (el) =>
  [...el.shadowRoot.querySelectorAll(".panel")].find((p) => !p.hidden);

describe("haxcms-my-settings", () => {
  beforeEach(() => clearAllPreferences());
  after(() => clearAllPreferences());

  it("waits for the shown view's code before it counts as drawn", async () => {
    const el = await fixture(
      html`<haxcms-my-settings user-name="ada"></haxcms-my-settings>`,
    );
    // fixture() awaits updateComplete: the builder is already there, with
    // no polling, however slowly its code loaded
    expect(el.shadowRoot.querySelector("rpg-character-builder")).to.exist;
    el.view = "saved";
    await el.updateComplete;
    // its tag is in the template from the start; its code is what loads
    expect(customElements.get("haxcms-browser-settings")).to.exist;
  });

  it("has Sign-in only when the backend keeps the account", async () => {
    const labels = (el) =>
      [...el.shadowRoot.querySelectorAll(".hax-ui-seg button")].map((b) =>
        b.textContent.trim(),
      );
    const make = async (assurance, name = "ada") => {
      const el = document.createElement("haxcms-my-settings");
      el.assurance = assurance;
      el.userName = name;
      el.view = "saved";
      document.body.appendChild(el);
      await el.updateComplete;
      return el;
    };
    let asked = 0;
    // HAXiam, no sign-in, an older backend
    const none = await make(async () => {
      asked += 1;
      return { status: 404, data: {} };
    });
    await waitUntil(() => asked === 1);
    await none.updateComplete;
    expect(labels(none)).to.not.include("Sign-in");
    none.remove();
    const nobody = await make(async () => {
      asked += 1;
      return { status: 200, data: {} };
    }, "");
    expect(asked).to.equal(1);
    expect(labels(nobody)).to.not.include("Sign-in");
    nobody.remove();
    const some = await make(async () => ({
      status: 200,
      data: { methods: ["password"], passwordChangeable: true },
    }));
    await waitUntil(() => labels(some).includes("Sign-in"));
    expect(labels(some)[1]).to.equal("Sign-in");
    some.shadowRoot.querySelector("#show-signin").click();
    await some.updateComplete;
    expect(shown(some).querySelector("haxcms-sign-in-settings")).to.exist;
    some.remove();
  });

  it("opens on the person's character: Character, Privacy, Language, Saved on this browser", async () => {
    expect(MY_SETTINGS_VIEWS).to.deep.equal([
      "character",
      "signin",
      "privacy",
      "language",
      "saved",
    ]);
    const el = await fixture(
      html`<haxcms-my-settings user-name="ada"></haxcms-my-settings>`,
    );
    const labels = [
      ...el.shadowRoot.querySelectorAll(".hax-ui-seg button"),
    ].map((b) => b.textContent.trim());
    expect(labels).to.deep.equal([
      "Character",
      "Privacy",
      "Language",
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

  // what a change sends out: the toast text, and whether the dialog closed
  function listen(el) {
    const heard = { toasts: [], hides: 0 };
    const onToast = (e) => heard.toasts.push(e.detail.text);
    const onHide = (e) => {
      heard.hides++;
      e.stopPropagation();
    };
    globalThis.addEventListener("haxcms-toast-show", onToast);
    el.addEventListener("simple-modal-hide", onHide);
    heard.stop = () => {
      globalThis.removeEventListener("haxcms-toast-show", onToast);
      el.removeEventListener("simple-modal-hide", onHide);
    };
    return heard;
  }

  it("Save keeps the character, closes and says so; Cancel just closes", async () => {
    const el = await fixture(
      html`<haxcms-my-settings user-name="ada" in-dialog></haxcms-my-settings>`,
    );
    await waitUntil(
      () => el.shadowRoot.querySelector("rpg-character-builder"),
      "character builder drawn",
    );
    const heard = listen(el);
    const first = el.shadowRoot.querySelector("rpg-character-builder");
    expect(first.actions).to.equal(true);
    expect(first.seed).to.equal("ada");
    first.dispatchEvent(
      new CustomEvent("rpg-character-builder-save", {
        bubbles: true,
        composed: true,
        detail: { code: SAVED },
      }),
    );
    await waitUntil(() => heard.hides === 1, "dialog closed after Save");
    expect(loadAvatarCode("ada", {})).to.equal(SAVED);
    expect(heard.toasts).to.deep.equal(["Character saved."]);
    // shown again, it starts from what was saved
    await el.updateComplete;
    await waitUntil(
      () => el.shadowRoot.querySelector("rpg-character-builder") !== first,
      "builder renewed",
    );
    const second = el.shadowRoot.querySelector("rpg-character-builder");
    expect(second.code).to.equal(SAVED);
    second.dispatchEvent(
      new CustomEvent("rpg-character-builder-cancel", {
        bubbles: true,
        composed: true,
        detail: { code: second.code },
      }),
    );
    await waitUntil(() => heard.hides === 2, "dialog closed after Cancel");
    expect(heard.toasts.length).to.equal(1);
    expect(loadAvatarCode("ada", {})).to.equal(SAVED);
    heard.stop();
  });

  // Withdraw all stays in My Settings: the list shows the result
  // (haxtheweb/issues#3542 I5)
  it("withdrawing privacy choices asks first, says so and stays open", async () => {
    writePreference("hax.consent", { youtube: "allow" });
    const el = await fixture(
      html`<haxcms-my-settings view="privacy" in-dialog></haxcms-my-settings>`,
    );
    await waitUntil(
      () => el.shadowRoot.querySelector("privacy-choices"),
      "privacy choices drawn",
    );
    const list = el.shadowRoot.querySelector("privacy-choices");
    await list.updateComplete;
    const heard = listen(el);
    // Cancel in the confirm: nothing changes, the dialog stays
    let asked = [];
    let restore = answerAdminDialogs({
      confirm: (m) => {
        asked.push(m);
        return false;
      },
    });
    list.shadowRoot.querySelector("#withdraw").click();
    await waitUntil(() => asked.length === 1, "asked first");
    restore();
    const confirm = () =>
      globalThis.document.querySelector("haxcms-admin-confirm");
    expect(heard.hides).to.equal(0);
    expect(readPreference("hax.consent")).to.deep.equal({ youtube: "allow" });
    // the confirm looked like a choice of consequence
    restore = answerAdminDialogs({
      confirm: () => {
        const c = confirm();
        asked.push(c && c.danger);
        return true;
      },
    });
    list.shadowRoot.querySelector("#withdraw").click();
    await waitUntil(() => heard.toasts.length === 1, "withdrawn and said");
    restore();
    expect(asked[1]).to.equal(true);
    expect(readPreference("hax.consent")).to.equal(null);
    expect(heard.toasts).to.deep.equal([
      "Privacy choices withdrawn. Each service will ask again.",
    ]);
    expect(heard.hides).to.equal(0);
    heard.stop();
  });

  it("clearing saved settings asks first, then closes and says so", async () => {
    writePreference("hax.travelerEra", "neon");
    const el = await fixture(
      html`<haxcms-my-settings view="saved" in-dialog></haxcms-my-settings>`,
    );
    await waitUntil(
      () => el.shadowRoot.querySelector("haxcms-browser-settings"),
      "saved settings drawn",
    );
    const list = el.shadowRoot.querySelector("haxcms-browser-settings");
    await list.updateComplete;
    const heard = listen(el);
    const restore = answerAdminDialogs({ confirm: () => true });
    list.shadowRoot.querySelector("#clear-all").click();
    await waitUntil(() => heard.hides === 1, "dialog closed");
    restore();
    expect(readPreference("hax.travelerEra")).to.equal(null);
    expect(heard.toasts).to.deep.equal([
      "Saved settings cleared. HAX is back to how it starts on this browser.",
    ]);
    heard.stop();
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
    expect(el.view).to.equal("language");
    expect(el.shadowRoot.activeElement.id).to.equal("show-language");
    expect(
      el.shadowRoot.querySelector("#show-privacy").getAttribute("tabindex"),
    ).to.equal("-1");
  });

  it("remembers a picked workbench language, and goes back to the browser's", async () => {
    const el = await fixture(
      html`<haxcms-my-settings view="language"></haxcms-my-settings>`,
    );
    const picker = el.shadowRoot.querySelector("haxcms-language-picker");
    const back = () =>
      el.shadowRoot.querySelector(
        '[data-testid="haxcms-my-settings-browser-language"]',
      );
    expect(picker.value).to.equal("");
    expect(back()).to.equal(null);
    picker.dispatchEvent(
      new CustomEvent("value-changed", { detail: { value: "fr" } }),
    );
    await el.updateComplete;
    expect(readPreference("hax.language")).to.equal("fr");
    await el.updateComplete;
    const said = () =>
      el.shadowRoot.querySelector(".language [role=status]").textContent.trim();
    expect(said()).to.equal("Saved: français.");
    expect(picker.value).to.equal("fr");
    back().click();
    await el.updateComplete;
    expect(readPreference("hax.language", "")).to.equal("");
    await el.updateComplete;
    expect(said()).to.equal(el.t.languageSavedBrowser);
    expect(picker.value).to.equal("");
    expect(back()).to.equal(null);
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
            .assurance="${async () => ({
              status: 200,
              data: { methods: ["password"], passwordChangeable: true },
            })}"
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
