import { fixture, expect, html, waitUntil } from "@open-wc/testing";
import { store } from "../lib/v2/AppHaxStore.js";
import {
  GETTING_STARTED_PREFERENCE,
  addressAsksForSomething,
  hasSeenGettingStarted,
  markGettingStarted,
} from "../lib/v2/app-hax-getting-started.js";
import { UserScaffoldInstance } from "@haxtheweb/user-scaffold/user-scaffold.js";

const NAME = "tour-tester";

const scene = (el) => el.shadowRoot.querySelector(".scene");
const you = (el) => scene(el).querySelector(`rpg-character[seed="${NAME}"]`);
const primary = (el) =>
  [
    ...el.shadowRoot.querySelectorAll(".button-group .hax-ui-btn.primary"),
  ].pop();

describe("app-hax-getting-started", () => {
  let el;
  let previousUser;

  beforeEach(async () => {
    previousUser = store.user;
    store.user = { name: NAME, avatarCode: "" };
    markGettingStarted(NAME, "");
    el = await fixture(
      html`<app-hax-getting-started></app-hax-getting-started>`,
    );
  });

  afterEach(() => {
    if (el.open) {
      el.closeTour();
    }
    markGettingStarted(NAME, "");
    store.user = previousUser;
  });

  it("stays shut by itself when the address opens something else (haxtheweb/issues#3593)", () => {
    // a Kit's create dialog, the links the marketing site sends people in on
    expect(addressAsksForSomething("?use-case=blank-site")).to.equal(true);
    expect(addressAsksForSomething("?use-case=blog&name=my-blog")).to.equal(
      true,
    );
    expect(addressAsksForSomething("?browse=themes")).to.equal(true);
    expect(addressAsksForSomething("?name=my-site")).to.equal(true);
    expect(addressAsksForSomething("?admin=admin-status")).to.equal(true);
    // nothing asked for: the tour may open
    expect(addressAsksForSomething("")).to.equal(false);
    expect(addressAsksForSomething("?lang=es")).to.equal(false);
    expect(addressAsksForSomething("?case=use-case")).to.equal(false);
    expect(addressAsksForSomething(undefined)).to.equal(false);
  });

  it("remembers per person, in the user-scaffold profile, whether the tour was seen", () => {
    expect(hasSeenGettingStarted(NAME)).to.equal(false);
    markGettingStarted(NAME, "done");
    expect(hasSeenGettingStarted(NAME)).to.equal(true);
    expect(hasSeenGettingStarted("someone-else")).to.equal(false);
    // kept with the browser's other HAX settings, not a key of its own
    expect(
      UserScaffoldInstance.readPreference(GETTING_STARTED_PREFERENCE, {})[NAME],
    ).to.equal("done");
    expect(
      Object.keys(globalThis.localStorage).filter(
        (k) => k.indexOf("app-hax-getting-started") === 0,
      ),
    ).to.deep.equal([]);
  });

  it("shows again after every setting on this browser is cleared", async () => {
    markGettingStarted(NAME, "done");
    await UserScaffoldInstance.clearAll();
    expect(hasSeenGettingStarted(NAME)).to.equal(false);
  });

  it("renders nothing until opened", () => {
    expect(el.shadowRoot.querySelector("web-dialog")).to.equal(null);
  });

  it("is one dialog named Getting started", async () => {
    el.openTour(0, true);
    await el.updateComplete;
    const wd = el.shadowRoot.querySelector("web-dialog");
    expect(wd.getAttribute("role")).to.equal("dialog");
    expect(wd.getAttribute("aria-label")).to.equal("Getting started");
    await waitUntil(() => wd.shadowRoot.querySelector("#dialog"));
    expect(
      wd.shadowRoot.querySelector("#dialog").getAttribute("role"),
    ).to.equal("none");
  });

  it("puts the person's own character in every one of the five scenes", async () => {
    el.openTour(0, true);
    await el.updateComplete;
    for (let step = 0; step < 5; step++) {
      expect(el.step).to.equal(step);
      expect(you(el), `step ${step + 1}`).to.exist;
      if (step < 4) {
        primary(el).click();
        await el.updateComplete;
      }
    }
  });

  it("hands over the Future Traveler's headset and puts it on the person", async () => {
    el.openTour(0, true);
    await el.updateComplete;
    const wearer = scene(el).querySelector(".wearer");
    // the person's own character, under the full Future Traveler mark
    expect(wearer.querySelector(`rpg-character[seed="${NAME}"]`)).to.exist;
    expect(you(el).getAttribute("hat")).to.equal("none");
    const headset = wearer.querySelector(".headset.handoff");
    expect(headset.querySelector("svg.future-traveler")).to.exist;
    // it starts in the traveler's hand, to the left of the person
    await waitUntil(() => el._handoff.dx !== -220);
    expect(el._handoff.dx < 0).to.equal(true);
    // once it lands it stays on, eyes lit
    headset.dispatchEvent(
      new AnimationEvent("animationend", { animationName: "gs-handoff" }),
    );
    await el.updateComplete;
    expect(el.goggled).to.equal(true);
    expect(scene(el).querySelector(".wearer .headset.on")).to.exist;
  });

  it("steps with Next, Back and the step dots, and says where you are", async () => {
    el.openTour(0, true);
    await el.updateComplete;
    primary(el).click();
    await el.updateComplete;
    expect(el.step).to.equal(1);
    expect(el.shadowRoot.querySelector(".step-label").textContent).to.equal(
      "Step 2 of 5",
    );
    const dots = el.shadowRoot.querySelectorAll(".step-dot");
    expect(dots.length).to.equal(5);
    expect(dots[1].getAttribute("aria-current")).to.equal("step");
    dots[3].click();
    await el.updateComplete;
    expect(el.step).to.equal(3);
  });

  it("marks the tour seen for this person when skipped or finished", async () => {
    el.openTour(0, true);
    await el.updateComplete;
    el.closeTour("skipped");
    await el.updateComplete;
    expect(el.open).to.equal(false);
    expect(hasSeenGettingStarted(NAME)).to.equal(true);
    markGettingStarted(NAME, "");
    el.openTour(4, true);
    await el.updateComplete;
    expect(primary(el).textContent.trim()).to.equal("Let's go!");
    primary(el).click();
    await el.updateComplete;
    expect(
      UserScaffoldInstance.readPreference(GETTING_STARTED_PREFERENCE, {})[NAME],
    ).to.equal("done");
  });

  it("closing for an action does not mark it seen", async () => {
    el.openTour(1, true);
    await el.updateComplete;
    el.closeTour();
    expect(hasSeenGettingStarted(NAME)).to.equal(false);
  });

  // opened on its own after sign in, nothing had focus, and skipping it left
  // focus on the page body (WCAG 2.4.3): the workbench's main takes it
  it("puts focus on the workbench's main when there was nothing to return to", async () => {
    const host = document.createElement("div");
    host.attachShadow({ mode: "open" }).innerHTML =
      '<main tabindex="-1">Kits</main>';
    document.body.appendChild(host);
    const savedApp = store.appEl;
    store.appEl = host;
    try {
      document.activeElement && document.activeElement.blur();
      el.openTour(0, true);
      await el.updateComplete;
      el.closeTour("skipped");
      const main = host.shadowRoot.querySelector("main");
      await waitUntil(
        () => host.shadowRoot.activeElement === main,
        "main takes focus",
      );
    } finally {
      store.appEl = savedApp;
      host.remove();
    }
  });
});
