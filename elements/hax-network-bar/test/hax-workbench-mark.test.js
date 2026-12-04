import { fixture, expect, html, waitUntil } from "@open-wc/testing";
import {
  HAX_WORKBENCH_ERAS,
  HaxWorkbenchMark,
} from "../lib/hax-workbench-mark.js";
import { HAX_TRAVELER_REGISTRY } from "../lib/hax-future-traveler-registry.js";
import {
  HAX_TRAVELER_ERA_EVENT,
  HAX_TRAVELER_ERA_KEY,
} from "../lib/hax-traveler-era.js";
import { clearPreference } from "@haxtheweb/utils/lib/user-preferences.js";

const announce = (era) =>
  globalThis.dispatchEvent(
    new CustomEvent(HAX_TRAVELER_ERA_EVENT, {
      detail: { era, source: "test" },
    }),
  );

describe("hax-workbench-mark", () => {
  afterEach(() => {
    clearPreference(HAX_TRAVELER_ERA_KEY);
  });

  it("draws a workbench for every era in the contract, and only those", () => {
    const eras = Object.keys(HAX_TRAVELER_REGISTRY).sort();
    expect(Object.keys(HAX_WORKBENCH_ERAS).sort()).to.deep.equal(eras);
    eras.forEach((id) => {
      const wb = HAX_TRAVELER_REGISTRY[id].workbench;
      expect(wb, id).to.be.an("object");
      expect(wb.desk, id).to.be.a("string").and.not.empty;
      expect(wb.light, id).to.be.a("string").and.not.empty;
      expect(wb.motion, id).to.be.a("string").and.not.empty;
      expect(wb.reducedMotion, id).to.equal("still");
    });
  });

  it("renders each era as a decorative drawing", async () => {
    for (const id of Object.keys(HAX_WORKBENCH_ERAS)) {
      const el = await fixture(
        html`<hax-workbench-mark fixed era="${id}"></hax-workbench-mark>`,
      );
      const drawing = el.shadowRoot.querySelector("svg");
      expect(drawing.getAttribute("data-era"), id).to.equal(id);
      expect(drawing.getAttribute("aria-hidden")).to.equal("true");
      // every era lights something up
      expect(drawing.querySelector(".halo"), id).to.exist;
    }
  });

  it("draws today for an era it does not know", async () => {
    const el = await fixture(
      html`<hax-workbench-mark fixed era="atlantis"></hax-workbench-mark>`,
    );
    expect(el.drawnEra).to.equal("now");
    expect(
      el.shadowRoot.querySelector("svg").getAttribute("data-era"),
    ).to.equal("now");
  });

  it("starts in the stored era, follows a change and plays its motion", async () => {
    const el = await fixture(html`<hax-workbench-mark></hax-workbench-mark>`);
    expect(el).to.be.instanceOf(HaxWorkbenchMark);
    expect(el.era).to.equal("now");
    announce("rainbow");
    await waitUntil(() => el.era === "rainbow", "follows the era change");
    expect(el.playing).to.be.true;
    await el.updateComplete;
    expect(
      el.shadowRoot.querySelector("svg").getAttribute("data-era"),
    ).to.equal("rainbow");
  });

  it("stays put when fixed", async () => {
    const el = await fixture(
      html`<hax-workbench-mark fixed era="cave"></hax-workbench-mark>`,
    );
    announce("future");
    await el.updateComplete;
    expect(el.era).to.equal("cave");
    expect(el.playing).to.be.false;
  });
});
