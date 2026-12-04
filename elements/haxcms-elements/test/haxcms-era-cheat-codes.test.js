import { expect, waitUntil } from "@open-wc/testing";
import {
  readPreference,
  writePreference,
  clearPreference,
} from "@haxtheweb/utils/lib/user-preferences.js";
import { emulateMedia } from "@web/test-runner-commands";
import { HAX_TRAVELER_ERAS } from "@haxtheweb/hax-network-bar/lib/hax-future-traveler.js";
import {
  HAX_TRAVELER_REGISTRY,
  HAX_TRAVELER_LEAPS,
  HAX_TRAVELER_PILLARS,
} from "@haxtheweb/hax-network-bar/lib/hax-future-traveler-registry.js";
import {
  HAX_ERA_CHEAT_CODES,
  addEraCheatCodeMethods,
  defineEraCheatCodes,
  travelTo,
} from "../lib/core/haxcms-era-cheat-codes.js";

describe("the era contract: every era's record and cheat code", () => {
  afterEach(() => {
    clearPreference("hax.travelerEra");
  });

  it("has a full record for every era the Future Traveler visits", () => {
    const leaps = HAX_TRAVELER_LEAPS.map((l) => l[0]);
    HAX_TRAVELER_ERAS.forEach((e) => {
      const r = HAX_TRAVELER_REGISTRY[e.id];
      expect(r, e.id).to.exist;
      expect(leaps, `${e.id} leap`).to.include(r.leap);
      expect(
        r.pillar === "all" || !!HAX_TRAVELER_PILLARS[r.pillar],
        `${e.id} pillar`,
      ).to.equal(true);
      expect(r.phrase, `${e.id} phrase`).to.be.a("string").and.not.empty;
      expect(r.innovation.then, `${e.id} then`).to.be.a("string").and.not.empty;
      expect(r.innovation.now, `${e.id} now`).to.be.a("string").and.not.empty;
      expect(r.threads.gathering, `${e.id} gathering`).to.be.a("string").and.not
        .empty;
      expect(r.goggles.spoken, `${e.id} spoken`).to.be.an("array").and.not
        .empty;
    });
    expect(Object.keys(HAX_TRAVELER_REGISTRY)).to.have.length(
      HAX_TRAVELER_ERAS.length,
    );
  });

  it("gives every era exactly one cheat code: one uppercase word", () => {
    const eras = HAX_ERA_CHEAT_CODES.map((c) => c[1]);
    const classics = { web: "GEOCITIES", terminal: "DARKWEB" };
    HAX_TRAVELER_ERAS.forEach((e) => {
      const code = HAX_TRAVELER_REGISTRY[e.id].cheat.code;
      expect(code, e.id).to.match(/^[A-Z]+$/);
      if (classics[e.id]) {
        expect(code).to.equal(classics[e.id]);
        expect(eras).to.not.include(e.id);
      } else {
        const found = HAX_ERA_CHEAT_CODES.find((c) => c[1] === e.id);
        expect(found, e.id).to.exist;
        expect(found[0], e.id).to.equal(code);
      }
    });
    expect(new Set(HAX_ERA_CHEAT_CODES.map((c) => c[0])).size).to.equal(
      HAX_ERA_CHEAT_CODES.length,
    );
  });

  it("travels: the era is kept and everything listening follows", async () => {
    let heard = null;
    const listen = (e) => {
      heard = e.detail.era;
    };
    globalThis.addEventListener("hax-future-traveler-era-changed", listen);
    travelTo("egypt");
    expect(readPreference("hax.travelerEra")).to.equal("egypt");
    expect(heard).to.equal("egypt");
    travelTo("now");
    expect(readPreference("hax.travelerEra")).to.equal(null);
    expect(heard).to.equal("now");
    globalThis.removeEventListener("hax-future-traveler-era-changed", listen);
  });

  it("lists every code in the developer commands only", () => {
    const options = [];
    const merlin = { defineOption: (o) => options.push(o) };
    defineEraCheatCodes({}, merlin);
    expect(options).to.have.length(HAX_ERA_CHEAT_CODES.length);
    options.forEach((o) => {
      expect(o.context).to.deep.equal([">"]);
      expect(o.priority).to.be.at.least(900000);
      expect(o.value.method).to.equal("_executeEraCheat");
    });
  });

  it("with less motion, a code only travels and leaves the page alone", async () => {
    await emulateMedia({ reducedMotion: "reduce" });
    const editor = {
      _executeCheatGeocities() {
        this.ranGeocities = true;
      },
    };
    const merlin = { close() {}, merlinSpeak() {} };
    addEraCheatCodeMethods(editor, merlin);
    for (const [code, era] of HAX_ERA_CHEAT_CODES) {
      editor._executeEraCheat(code);
      expect(readPreference("hax.travelerEra"), code).to.equal(
        era === "now" ? null : era,
      );
    }
    expect(
      globalThis.document.querySelectorAll("[data-hax-era-cheat]").length,
    ).to.equal(0);
    // the classics travel to their era, then do what they always did
    editor._executeCheatGeocities();
    expect(readPreference("hax.travelerEra")).to.equal("web");
    expect(editor.ranGeocities).to.equal(true);
    await emulateMedia({ reducedMotion: "no-preference" });
  });

  it("plays an effect that ends by itself", async () => {
    await emulateMedia({ reducedMotion: "no-preference" });
    const editor = {};
    const merlin = { close() {}, merlinSpeak() {} };
    addEraCheatCodeMethods(editor, merlin);
    editor._executeEraCheat("FOURPLAYER");
    expect(
      globalThis.document.querySelectorAll("[data-hax-era-cheat]").length,
    ).to.be.above(0);
    await waitUntil(
      () =>
        globalThis.document.querySelectorAll("[data-hax-era-cheat]").length ===
        0,
      "the effect never cleaned up",
      { timeout: 6000 },
    );
  });
});
