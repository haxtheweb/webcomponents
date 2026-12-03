import { expect, waitUntil } from "@open-wc/testing";
import { emulateMedia } from "@web/test-runner-commands";
import { HAX_TRAVELER_ERAS } from "@haxtheweb/hax-network-bar/lib/hax-future-traveler.js";
import {
  HAX_GOGGLES_ERA_FEEL,
  HAX_GOGGLES_ERA_SOUND_ABOUT,
  HAX_GOGGLES_SOUND_KINDS,
  applyEraFeel,
  eraHasVoice,
  playEraSound,
  playHaxSound,
  soundKind,
  travelerEra,
} from "../lib/core/ui/haxcms-goggles-eras.js";
import { GogglesState } from "../lib/core/ui/haxcms-goggles.js";
import { store } from "../lib/core/haxcms-site-store.js";

const ERA_KEY = "hax-future-traveler-era";
const overlay = () => globalThis.document.querySelector("haxcms-goggles");
// with reduced motion the overlay removes itself on the next tick
const takenOff = () => waitUntil(() => !overlay(), "goggles never came off");

// WCAG relative luminance and contrast
const lum = (hex) => {
  const c = hex.replace("#", "");
  const [r, g, b] = [0, 2, 4].map((i) => {
    const v = parseInt(c.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a, b) => {
  const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
};

describe("haxcms-goggles eras: each time period's tint and sounds", () => {
  before(async () => {
    await emulateMedia({ reducedMotion: "reduce" });
  });
  after(async () => {
    await emulateMedia({ reducedMotion: "no-preference" });
    globalThis.localStorage.removeItem(ERA_KEY);
  });
  afterEach(async () => {
    if (GogglesState.on) {
      GogglesState.set({ on: false, lensOn: true, lens: "code" });
      await takenOff();
    }
    globalThis.localStorage.removeItem(ERA_KEY);
  });

  it("has a feel for every era the Future Traveler visits", () => {
    HAX_TRAVELER_ERAS.forEach((e) => {
      expect(HAX_GOGGLES_ERA_FEEL[e.id], e.id).to.exist;
    });
  });

  it("keeps every era's pod readable and its lit rim visible", () => {
    Object.keys(HAX_GOGGLES_ERA_FEEL).forEach((id) => {
      const f = HAX_GOGGLES_ERA_FEEL[id];
      expect(contrast(f.ink, f.button), `${id} ink on button`).to.be.at.least(
        4.5,
      );
      expect(contrast(f.lens, f.band), `${id} rim on band`).to.be.at.least(3);
    });
  });

  it("gives every era but today a voice of its own", () => {
    HAX_TRAVELER_ERAS.forEach((e) => {
      expect(eraHasVoice(e.id), e.id).to.equal(e.id !== "now");
    });
  });

  it("folds HAX's sounds into a push, a save, a cancel and a coin", () => {
    expect(soundKind("click")).to.equal("click");
    expect(soundKind("click2")).to.equal("click");
    expect(soundKind("success")).to.equal("success");
    expect(soundKind("error")).to.equal("error");
    expect(soundKind("hit")).to.equal("error");
    expect(soundKind("coin2")).to.equal("coin");
    expect(soundKind("something-new")).to.equal("error");
  });

  it("plays all four sounds in every era, and leaves today to the recordings", () => {
    expect(playEraSound("now", "click")).to.equal(0);
    HAX_TRAVELER_ERAS.filter((e) => e.id !== "now").forEach((e) => {
      ["click", "success", "error", "coin"].forEach((s) => {
        expect(playEraSound(e.id, s), `${e.id} ${s}`).to.be.above(0);
      });
    });
  });

  it("plays the goggles going on and coming off in every era, today too", () => {
    expect(soundKind("goggles-on")).to.equal("on");
    expect(soundKind("goggles-off")).to.equal("off");
    HAX_TRAVELER_ERAS.forEach((e) => {
      expect(playEraSound(e.id, "goggles-on"), `${e.id} on`).to.be.above(0);
      expect(playEraSound(e.id, "goggles-off"), `${e.id} off`).to.be.above(0);
    });
  });

  it("plays every sound it lists in every era, today's recordings aside", () => {
    const recorded = ["click", "success", "error", "coin"];
    HAX_TRAVELER_ERAS.forEach((e) => {
      HAX_GOGGLES_SOUND_KINDS.forEach((k) => {
        if (e.id === "now" && recorded.includes(k)) {
          return;
        }
        const name = { on: "goggles-on", off: "goggles-off" }[k] || k;
        expect(playEraSound(e.id, name), `${e.id} ${k}`).to.be.above(0);
      });
    });
    expect(soundKind("warning")).to.equal("warn");
    expect(soundKind("time-travel")).to.equal("travel");
  });

  it("says what every sound in every era is meant to be", () => {
    HAX_TRAVELER_ERAS.forEach((e) => {
      HAX_GOGGLES_SOUND_KINDS.forEach((k) => {
        expect(HAX_GOGGLES_ERA_SOUND_ABOUT[e.id][k], `${e.id} ${k}`).to.be.a(
          "string",
        );
      });
    });
  });

  it("tints an element for an era and clears it for today", () => {
    const el = globalThis.document.createElement("div");
    applyEraFeel(el, "handheld");
    expect(el.style.getPropertyValue("--haxcms-goggles-band")).to.equal(
      HAX_GOGGLES_ERA_FEEL.handheld.band,
    );
    expect(el.style.getPropertyValue("--haxcms-goggles-button-ink")).to.equal(
      HAX_GOGGLES_ERA_FEEL.handheld.ink,
    );
    applyEraFeel(el, "now");
    expect(el.style.getPropertyValue("--haxcms-goggles-band")).to.equal("");
  });

  it("plays HAX's sounds in the era he was left in, goggles on or off", () => {
    globalThis.localStorage.setItem(ERA_KEY, "terminal");
    expect(travelerEra()).to.equal("terminal");
    ["click", "success", "error", "coin"].forEach((s) =>
      expect(playHaxSound(s), s).to.be.above(0),
    );
    // today leaves its recordings to the store, and makes the rest
    globalThis.localStorage.removeItem(ERA_KEY);
    expect(travelerEra()).to.equal("now");
    expect(playHaxSound("success")).to.equal(0);
    expect(playHaxSound("undo")).to.be.above(0);
    // a named era wins over the stored one
    expect(playHaxSound("click", "flash")).to.be.above(0);
  });

  it("has the HAXcms store play the era's sound, not the recording, out of the goggles", async () => {
    const was = { status: store.soundStatus, ready: store.appReady };
    store.soundStatus = true;
    store.appReady = true;
    let recorded = 0;
    const real = store._playRecorded;
    store._playRecorded = () => recorded++;
    try {
      globalThis.localStorage.setItem(ERA_KEY, "wartime");
      store.playSound("success");
      store.playSound("error");
      // the era sounds are loaded and played them: no recording
      await import("../lib/core/ui/haxcms-goggles-eras.js");
      await Promise.resolve();
      expect(recorded).to.equal(0);
      // today: the recordings
      globalThis.localStorage.removeItem(ERA_KEY);
      store.playSound("success");
      expect(recorded).to.equal(1);
    } finally {
      store._playRecorded = real;
      store.soundStatus = was.status;
      store.appReady = was.ready;
    }
  });

  it("puts the goggles on in the era he was left in", async () => {
    globalThis.localStorage.setItem(ERA_KEY, "deco");
    GogglesState.set({ on: true, lensOn: true, lens: "code" });
    const g = overlay();
    await g.updateComplete;
    expect(g._era).to.equal("deco");
    expect(g.style.getPropertyValue("--haxcms-goggles-lens")).to.equal(
      HAX_GOGGLES_ERA_FEEL.deco.lens,
    );
    GogglesState.set({ on: false });
    await takenOff();
  });

  it("travels to the next time period from the pod, with an icon and a name", async () => {
    GogglesState.set({ on: true, lensOn: true, lens: "code" });
    const g = overlay();
    await g.updateComplete;
    const button = g.shadowRoot.querySelector(".pod .lens.era");
    expect(button).to.exist;
    expect(button.querySelector("simple-icon-lite")).to.exist;
    expect(button.textContent.trim()).to.equal("Today");
    button.click();
    await g.updateComplete;
    expect(g._era).to.equal(HAX_TRAVELER_ERAS[1].id);
    expect(globalThis.localStorage.getItem(ERA_KEY)).to.equal(
      HAX_TRAVELER_ERAS[1].id,
    );
    expect(
      g.shadowRoot.querySelector(".pod .lens.era").textContent.trim(),
    ).to.equal("Cave walls");
    await expect(g).shadowDom.to.be.accessible({
      ignoredRules: ["color-contrast"],
    });
  });

  it("follows the era when the mark changes it while they are on", async () => {
    GogglesState.set({ on: true, lensOn: true, lens: "code" });
    const g = overlay();
    await g.updateComplete;
    globalThis.dispatchEvent(
      new CustomEvent("hax-future-traveler-era-changed", {
        detail: { era: "neon" },
      }),
    );
    await g.updateComplete;
    expect(g._era).to.equal("neon");
    expect(g.style.getPropertyValue("--haxcms-goggles-button")).to.equal(
      HAX_GOGGLES_ERA_FEEL.neon.button,
    );
  });
});
