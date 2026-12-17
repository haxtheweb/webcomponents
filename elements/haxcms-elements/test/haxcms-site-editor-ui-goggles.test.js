import { fixture, expect, html, waitUntil } from "@open-wc/testing";
import { render } from "lit";
import "../lib/core/haxcms-site-editor-ui.js";
import { SuperDaemonInstance } from "@haxtheweb/super-daemon/super-daemon.js";
import { GogglesState } from "../lib/core/ui/haxcms-goggles.js";

// contributing to HAX goes through the goggles: Merlin's Community group
// leads with them and nothing links to the issue queue
describe("haxcms-site-editor-ui: contributing with the goggles", function () {
  this.timeout(15000);
  let element;

  beforeEach(async () => {
    element = await fixture(
      html`<haxcms-site-editor-ui></haxcms-site-editor-ui>`,
    );
    await element.updateComplete;
  });

  afterEach(async () => {
    GogglesState.set({ on: false });
    if (element.developerMode) {
      element.toggleDeveloperMode();
    }
    await element.updateComplete;
  });

  it("leads Merlin's Community group with the goggles", () => {
    const community = SuperDaemonInstance.allItems.filter(
      (o) => o.path && o.path.indexOf("Community/") === 0,
    );
    const goggles = community.filter((o) => o.path === "Community/Contribute");
    expect(goggles.length).to.be.at.least(1);
    expect(goggles[0].title).to.equal("Contribute with the goggles");
    expect(goggles[0].value.method).to.equal("contributeWithGoggles");
    expect(goggles[0].description).to.contain("translation");
    community
      .filter((o) => o.path !== "Community/Contribute")
      .forEach((o) => {
        expect(goggles[0].priority).to.be.below(o.priority);
        expect(String(o.value.args[0])).to.not.contain("haxtheweb/issues");
      });
    // the developer list keeps its own entry
    expect(
      SuperDaemonInstance.allItems.some((o) => o.path === ">developer/goggles"),
    ).to.be.true;
  });

  it("turns developer mode on and puts the goggles on, on the lens asked for", async () => {
    expect(element.developerMode).to.not.be.true;
    await element.contributeWithGoggles("flag");
    expect(element.developerMode).to.be.true;
    expect(GogglesState.on).to.be.true;
    expect(GogglesState.lens).to.equal("flag");
  });

  it("lists Community shortcuts straight into the goggles' report forms", () => {
    const want = {
      "Community/report-issue": ["flag", "bug", "Community: Report an issue"],
      "Community/request-feature": [
        "flag",
        "wish",
        "Community: Request a feature",
      ],
      "Community/report-docs": ["flag", "docs"],
      "Community/report-an-accessibility-issue": ["flag", "a11y"],
      "Community/report-translation": [
        "translate",
        "",
        "Community: Report a translation problem",
      ],
    };
    const contribute = SuperDaemonInstance.allItems.find(
      (o) => o.path === "Community/Contribute",
    );
    Object.keys(want).forEach((path) => {
      const o = SuperDaemonInstance.allItems.find((i) => i.path === path);
      expect(o, path).to.exist;
      expect(o.value.method).to.equal("contributeWithGoggles");
      expect(o.value.args).to.deep.equal(want[path].slice(0, 2));
      if (want[path][2]) {
        expect(o.title).to.equal(want[path][2]);
      }
      // right after "Contribute with the goggles"
      expect(o.priority).to.be.above(contribute.priority);
    });
    const issue = SuperDaemonInstance.allItems.find(
      (o) => o.path === "Community/report-issue",
    );
    expect(issue.tags).to.include("submit issue");
  });

  it("puts the goggles on Flag with the kind of report a shortcut asks for", async () => {
    await element.contributeWithGoggles("flag", "wish");
    expect(element.developerMode).to.be.true;
    expect(GogglesState.on).to.be.true;
    expect(GogglesState.lens).to.equal("flag");
    expect(GogglesState.flagKind).to.equal("wish");
    // plain "Contribute with the goggles" opens Flag on its usual kind
    await element.contributeWithGoggles();
    expect(GogglesState.flagKind).to.equal(null);
    await element.contributeWithGoggles("translate");
    expect(GogglesState.lens).to.equal("translate");
  });

  it("offers the Flag lens, not an issue link, when Merlin finds nothing", () => {
    const slot = SuperDaemonInstance.noResultsSlot("missing thing");
    const holder = globalThis.document.createElement("div");
    globalThis.document.body.appendChild(holder);
    render(slot, holder);
    const a = holder.querySelector("a");
    expect(a).to.exist;
    expect(a.getAttribute("href")).to.contain("goggles=flag");
    expect(a.getAttribute("href")).to.not.contain("haxtheweb/issues");
    holder.remove();
  });

  it("lists the goggles by camera with the developer programs", () => {
    const cam = SuperDaemonInstance.allItems.find(
      (o) => o.path === ">developer/goggles-camera",
    );
    expect(cam).to.exist;
    expect(cam.value.method).to.equal("gogglesByCamera");
  });

  it("puts the real goggles on when the camera sees them go down, and off when they go up or it stops", async () => {
    // no camera in tests: start does nothing here, the events are the contract
    const mod =
      await import("@haxtheweb/future-traveler-ar/future-traveler-ar.js");
    const start = mod.FutureTravelerAr.prototype.start;
    mod.FutureTravelerAr.prototype.start = function () {};
    try {
      await element.gogglesByCamera();
      const cam = globalThis.document.querySelector("future-traveler-ar");
      expect(cam).to.exist;
      cam._apply({ traveler: true, goggles: true, art: false, glow: true });
      await waitUntil(() => GogglesState.on === true);
      // the editor shows goggles mode, so the camera draws no rims of its own
      await cam.updateComplete;
      expect(cam.shadowRoot.querySelector(".rims")).to.not.exist;
      cam._apply({ traveler: true, goggles: false, art: false, glow: false });
      await waitUntil(() => GogglesState.on === false);
      cam._apply({ traveler: true, goggles: true, art: false, glow: true });
      await waitUntil(() => GogglesState.on === true);
      cam.stop();
      await waitUntil(() => GogglesState.on === false);
      expect(globalThis.document.querySelector("future-traveler-ar")).to.not
        .exist;
    } finally {
      mod.FutureTravelerAr.prototype.start = start;
    }
  });

  it("keeps the camera card when it could not start, so it can say why", async () => {
    const mod =
      await import("@haxtheweb/future-traveler-ar/future-traveler-ar.js");
    const start = mod.FutureTravelerAr.prototype.start;
    mod.FutureTravelerAr.prototype.start = function () {};
    try {
      await element.gogglesByCamera();
      const cam = globalThis.document.querySelector("future-traveler-ar");
      cam._fail(cam.t.noCamera);
      await cam.updateComplete;
      expect(cam.isConnected).to.be.true;
      expect(cam.shadowRoot.querySelector(".status").textContent).to.contain(
        cam.t.noCamera,
      );
      cam.remove();
    } finally {
      mod.FutureTravelerAr.prototype.start = start;
    }
  });
});
