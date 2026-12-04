import { expect, waitUntil } from "@open-wc/testing";
import {
  HAX_TRAVELER_ERA_EVENT,
  HAX_TRAVELER_ERA_KEY,
  setTravelerEra,
  sharedEraDomain,
  storedEra,
} from "../lib/hax-traveler-era.js";
import {
  clearPreference,
  writePreference,
} from "@haxtheweb/utils/lib/user-preferences.js";

describe("hax-traveler-era", () => {
  afterEach(() => {
    clearPreference(HAX_TRAVELER_ERA_KEY);
  });

  it("shares the era only across hax.cloud", () => {
    expect(sharedEraDomain("hax.cloud")).to.equal("hax.cloud");
    expect(sharedEraDomain("learn.hax.cloud")).to.equal("hax.cloud");
    expect(sharedEraDomain("haxtheweb.org")).to.equal("");
    expect(sharedEraDomain("nothax.cloud")).to.equal("");
    expect(sharedEraDomain("hax.cloud.example.com")).to.equal("");
  });

  it("stores the era and announces it", async () => {
    let heard = null;
    const listen = (e) => {
      heard = e.detail;
    };
    globalThis.addEventListener(HAX_TRAVELER_ERA_EVENT, listen);
    expect(setTravelerEra("cave", "test")).to.equal("cave");
    globalThis.removeEventListener(HAX_TRAVELER_ERA_EVENT, listen);
    expect(storedEra()).to.equal("cave");
    expect(heard).to.deep.equal({ era: "cave", source: "test" });
  });

  it("treats anything that is not an era id as today", () => {
    expect(setTravelerEra("<b>x</b>")).to.equal("now");
    // the setting refuses a value that is not an era id
    expect(writePreference(HAX_TRAVELER_ERA_KEY, "a b; c")).to.equal(false);
    expect(storedEra()).to.equal("now");
  });

  it("draws him as the tab's icon away from today, and puts the site's back", async () => {
    setTravelerEra("now");
    const link = () => document.head.querySelector('link[rel~="icon"]');
    const href = () => (link() && link().getAttribute("href")) || "";
    await waitUntil(() => !href().startsWith("data:"), "today's icon");
    const before = href();
    setTravelerEra("egypt");
    await waitUntil(
      () => href().startsWith("data:image/svg+xml"),
      "the favicon becomes his drawing",
    );
    expect(
      document.documentElement.style.getPropertyValue(
        "--hax-traveler-era-accent",
      ),
    ).to.not.equal("");
    setTravelerEra("now");
    await waitUntil(() => href() === before, "the site's icon comes back");
  });
  it("follows a change made in another tab or frame, as storage", async () => {
    let heard = null;
    const listen = (e) => {
      heard = e.detail;
    };
    globalThis.addEventListener(HAX_TRAVELER_ERA_EVENT, listen);
    globalThis.dispatchEvent(
      new CustomEvent("hax-preference-changed", {
        detail: { key: HAX_TRAVELER_ERA_KEY, value: "rome", source: "storage" },
      }),
    );
    globalThis.removeEventListener(HAX_TRAVELER_ERA_EVENT, listen);
    expect(heard).to.deep.equal({ era: "rome", source: "storage" });
  });
});
