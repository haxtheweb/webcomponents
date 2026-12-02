import { fixture, expect, html, waitUntil } from "@open-wc/testing";
import { store } from "../lib/v2/AppHaxStore.js";
import {
  gettingStartedKey,
  hasSeenGettingStarted,
} from "../lib/v2/app-hax-getting-started.js";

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
    globalThis.localStorage.removeItem(gettingStartedKey(NAME));
    el = await fixture(
      html`<app-hax-getting-started></app-hax-getting-started>`,
    );
  });

  afterEach(() => {
    if (el.open) {
      el.closeTour();
    }
    globalThis.localStorage.removeItem(gettingStartedKey(NAME));
    store.user = previousUser;
  });

  it("remembers per person whether the tour was seen", () => {
    expect(gettingStartedKey(NAME)).to.equal(
      "app-hax-getting-started:tour-tester",
    );
    expect(hasSeenGettingStarted(NAME)).to.equal(false);
    globalThis.localStorage.setItem(gettingStartedKey(NAME), "done");
    expect(hasSeenGettingStarted(NAME)).to.equal(true);
    expect(hasSeenGettingStarted("someone-else")).to.equal(false);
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
    globalThis.localStorage.removeItem(gettingStartedKey(NAME));
    el.openTour(4, true);
    await el.updateComplete;
    expect(primary(el).textContent.trim()).to.equal("Let's go!");
    primary(el).click();
    await el.updateComplete;
    expect(globalThis.localStorage.getItem(gettingStartedKey(NAME))).to.equal(
      "done",
    );
  });

  it("closing for an action does not mark it seen", async () => {
    el.openTour(1, true);
    await el.updateComplete;
    el.closeTour();
    expect(hasSeenGettingStarted(NAME)).to.equal(false);
  });
});
