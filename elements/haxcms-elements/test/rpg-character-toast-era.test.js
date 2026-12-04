import { fixture, expect, html, waitUntil } from "@open-wc/testing";
import "../lib/core/ui/rpg-character-toast/rpg-character-toast.js";
import {
  clearPreference,
  writePreference,
} from "@haxtheweb/utils/lib/user-preferences.js";

const KEY = "hax.travelerEra";
const show = () =>
  globalThis.dispatchEvent(
    new CustomEvent("rpg-character-toast-show", {
      detail: { text: "Saving", hat: "construction", duration: 60000 },
    }),
  );

describe("rpg-character-toast in the Future Traveler's era", () => {
  afterEach(() => clearPreference(KEY));

  it("wears its own hat today", async () => {
    const el = await fixture(html`<rpg-character-toast></rpg-character-toast>`);
    show();
    await el.updateComplete;
    expect(el.shadowRoot.querySelector(".traveler")).to.not.exist;
    expect(
      el.shadowRoot.querySelector("rpg-character").getAttribute("hat"),
    ).to.equal("construction");
  });

  it("wears his helmet and goggles in the era he is in", async () => {
    writePreference(KEY, "cave");
    const el = await fixture(html`<rpg-character-toast></rpg-character-toast>`);
    show();
    await waitUntil(
      () => el.shadowRoot.querySelector(".traveler svg"),
      "the helmet is drawn",
    );
    expect(
      el.shadowRoot.querySelector(".traveler svg").getAttribute("data-era"),
    ).to.equal("cave");
    expect(
      el.shadowRoot.querySelector("rpg-character").getAttribute("hat"),
    ).to.equal("none");
  });
});
