import { html, fixture, expect, oneEvent } from "@open-wc/testing";
import {
  readPreferenceEntry,
  writePreferenceEntry,
} from "@haxtheweb/utils/lib/user-preferences.js";
import "../retro-tv.js";
import "../lib/programs/retro-tv-title-sequence.js";
import "../lib/programs/retro-tv-hax-tv.js";
import "../lib/programs/retro-tv-credits.js";
import "../lib/programs/retro-tv-home-computer.js";
import "../lib/programs/retro-tv-handheld.js";
import "../lib/programs/retro-tv-pc.js";
import "../lib/programs/retro-tv-disc.js";
import "../lib/programs/retro-tv-sign-on.js";

const settle = async (el) => {
  await el.updateComplete;
  await new Promise((r) => setTimeout(r, 0));
  await el.updateComplete;
};

describe("retro-tv", () => {
  let element;
  beforeEach(async () => {
    writePreferenceEntry("retro-tv.power", "retro-tv-test", undefined);
    element = await fixture(html`
      <retro-tv channel="4" controls>
        <retro-tv-sign-on channel="1"></retro-tv-sign-on>
        <retro-tv-title-sequence
          channel="3"
          crawl-title="Rewind"
        ></retro-tv-title-sequence>
        <retro-tv-hax-tv channel="4"></retro-tv-hax-tv>
        <retro-tv-credits channel="5" tape="001"></retro-tv-credits>
        <retro-tv-home-computer channel="7"></retro-tv-home-computer>
        <retro-tv-handheld channel="8"></retro-tv-handheld>
        <retro-tv-pc channel="9"></retro-tv-pc>
        <retro-tv-disc channel="10"></retro-tv-disc>
      </retro-tv>
    `);
    await settle(element);
  });

  it("is defined", () => {
    expect(customElements.get("retro-tv")).to.exist;
  });

  it("passes the a11y audit", async () => {
    await expect(element).shadowDom.to.be.accessible();
  });

  it("lists programs in channel order", () => {
    const channels = element.programs.map((p) => p.channel);
    expect(channels).to.deep.equal([1, 3, 4, 5, 7, 8, 9, 10]);
  });

  it("puts only the program on this channel on air", () => {
    const on = element.querySelectorAll("[on-air]");
    expect(on.length).to.equal(1);
    expect(on[0].tagName.toLowerCase()).to.equal("retro-tv-hax-tv");
    expect(on[0].getAttribute("slot")).to.equal("on-air");
  });

  it("names the screen after the program on air", () => {
    const screen = element.shadowRoot.querySelector(".screen");
    expect(screen.getAttribute("role")).to.equal("img");
    expect(screen.getAttribute("aria-label")).to.equal(
      "Future Travelers bouncing around the screen",
    );
  });

  it("tunes and fires retro-tv-channel-changed", async () => {
    setTimeout(() => element.tune(8));
    const ev = await oneEvent(element, "retro-tv-channel-changed");
    expect(ev.detail.channel).to.equal(8);
    await settle(element);
    expect(element.querySelector("retro-tv-handheld").onAir).to.be.true;
    expect(element.querySelector("retro-tv-hax-tv").onAir).to.be.false;
  });

  it("next and previous wrap around the programs", async () => {
    element.tune(10);
    await settle(element);
    element.next();
    await settle(element);
    expect(element.channel).to.equal(1);
    element.previous();
    await settle(element);
    expect(element.channel).to.equal(10);
  });

  it("shows static when no program has the channel", async () => {
    element.tune(2);
    await settle(element);
    expect(element.program).to.be.null;
    expect(element.shadowRoot.querySelector(".screen.empty")).to.exist;
    expect(element.querySelectorAll("[on-air]").length).to.equal(0);
  });

  it("uses the channel label or CH and the number", async () => {
    const osd = element.shadowRoot.querySelector(".osd.ch");
    expect(osd.textContent.trim()).to.equal("CH 04");
    element.channelLabel = "CH 03";
    await settle(element);
    expect(osd.textContent.trim()).to.equal("CH 03");
  });

  it("the dial and power button change channel and power", async () => {
    const knob = element.shadowRoot.querySelector("button.knob");
    const pwr = element.shadowRoot.querySelector("button.pwr");
    expect(knob).to.exist;
    expect(pwr).to.exist;
    knob.click();
    await settle(element);
    expect(element.channel).to.equal(5);
    // the dial's numbers mark the channel on air
    expect(
      element.shadowRoot.querySelector(".ring .cur").textContent.trim(),
    ).to.equal("5");
    setTimeout(() => pwr.click());
    const ev = await oneEvent(element, "retro-tv-power-changed");
    expect(ev.detail.power).to.be.false;
    await settle(element);
    expect(element.querySelectorAll("[on-air]").length).to.equal(0);
    expect(
      element.shadowRoot.querySelector(".screen").getAttribute("aria-label"),
    ).to.equal("TV is off");
    expect(pwr.getAttribute("aria-label")).to.equal("Turn the TV on");
  });

  it("knobs are decoration without controls", async () => {
    const el = await fixture(html`
      <retro-tv channel="3">
        <div channel="3" label="A plain program"></div>
      </retro-tv>
    `);
    await settle(el);
    expect(el.shadowRoot.querySelectorAll("button").length).to.equal(0);
    expect(
      el.shadowRoot.querySelector(".side").getAttribute("aria-hidden"),
    ).to.equal("true");
    expect(
      el.shadowRoot.querySelector(".screen").getAttribute("aria-label"),
    ).to.equal("A plain program");
  });

  it("passes still to every program", async () => {
    element.still = true;
    await settle(element);
    element.programs.forEach((p) => {
      expect(p.hasAttribute("still")).to.be.true;
    });
    element.still = false;
    await settle(element);
    expect(element.programs[0].hasAttribute("still")).to.be.false;
  });

  it("remembers power when remember-power is set", async () => {
    const el = await fixture(html`
      <retro-tv channel="4" remember-power="retro-tv-test">
        <retro-tv-hax-tv channel="4"></retro-tv-hax-tv>
      </retro-tv>
    `);
    await settle(el);
    el.togglePower();
    await settle(el);
    expect(readPreferenceEntry("retro-tv.power", "retro-tv-test")).to.equal(
      "off",
    );
    const again = await fixture(html`
      <retro-tv channel="4" remember-power="retro-tv-test">
        <retro-tv-hax-tv channel="4"></retro-tv-hax-tv>
      </retro-tv>
    `);
    await settle(again);
    expect(again.power).to.be.false;
  });

  it("moves power remembered under the old key into the setting", async () => {
    globalThis.localStorage.setItem("retro-tv-test", "off");
    const el = await fixture(html`
      <retro-tv channel="4" remember-power="retro-tv-test">
        <retro-tv-hax-tv channel="4"></retro-tv-hax-tv>
      </retro-tv>
    `);
    await settle(el);
    expect(el.power).to.be.false;
    expect(globalThis.localStorage.getItem("retro-tv-test")).to.equal(null);
  });

  it("replay restarts the program on air", async () => {
    const p = element.program;
    const run = p._run;
    element.replay();
    expect(p._run).to.equal(run + 1);
  });

  it("programs name themselves", () => {
    const names = element.programs.map((p) => p.programName);
    expect(names).to.deep.equal([
      "Sign on: HAX TV",
      "Rewind",
      "HAX TV: Future Travelers on the loose",
      "Credits",
      "Home computer, 1982",
      "Handheld, 1989",
      "PC, 1991",
      "Disc console, 1995",
    ]);
  });

  it("credits roll the default lines and the tape label", async () => {
    element.tune(5);
    await settle(element);
    const credits = element.querySelector("retro-tv-credits");
    await credits.updateComplete;
    const text = credits.shadowRoot.textContent;
    expect(text).to.contain("Future Traveler");
    expect(credits.shadowRoot.querySelector(".label").textContent).to.contain(
      "001",
    );
    credits.lines = [{ role: "Made by", name: "Our team" }];
    await credits.updateComplete;
    expect(credits.shadowRoot.textContent).to.contain("Our team");
  });

  it("the PC shows progress while loading", async () => {
    element.tune(9);
    await settle(element);
    const pc = element.querySelector("retro-tv-pc");
    pc.message = "Checking requirements...";
    pc.loading = true;
    await pc.updateComplete;
    const text = pc.shadowRoot.querySelector("pre").textContent;
    expect(text).to.contain("Checking requirements...");
    expect(text).to.contain("%");
  });

  it("the home computer loads the named program", async () => {
    element.tune(7);
    await settle(element);
    const hc = element.querySelector("retro-tv-home-computer");
    hc.still = true;
    hc.what = "language";
    hc.loading = true;
    await hc.updateComplete;
    hc.restart();
    await hc.updateComplete;
    expect(hc.shadowRoot.querySelector("pre").textContent).to.contain(
      'LOAD "LANGUAGE"',
    );
  });

  it("the dial runs 1 to 10 and turns with the channel", async () => {
    const marks = [...element.shadowRoot.querySelectorAll(".ring > *")].map(
      (m) => m.textContent.trim(),
    );
    expect(marks).to.deep.equal([
      "1",
      "2",
      "3",
      "4",
      "5",
      "6",
      "7",
      "8",
      "9",
      "10",
    ]);
    element.tune(10);
    await settle(element);
    expect(
      element.shadowRoot.querySelector(".ring .cur").textContent.trim(),
    ).to.equal("10");
    // the knob after 10 goes back around to 1, the sign-on card
    element.shadowRoot.querySelector("button.knob").click();
    await settle(element);
    expect(element.channel).to.equal(1);
    expect(element.program.tagName).to.equal("RETRO-TV-SIGN-ON");
  });

  it("the sign-on card shows HAX TV and a caption", async () => {
    element.tune(1);
    await settle(element);
    const card = element.querySelector("retro-tv-sign-on");
    await card.updateComplete;
    expect(card.shadowRoot.textContent).to.contain("HAX TV");
    expect(card.shadowRoot.textContent).to.contain("Ten years to lift off");
    card.caption = "Hello";
    await card.updateComplete;
    expect(card.shadowRoot.textContent).to.contain("Hello");
  });

  it("the disc console stands by in black and white", async () => {
    element.tune(10);
    await settle(element);
    const disc = element.querySelector("retro-tv-disc");
    await disc.updateComplete;
    expect(disc.shadowRoot.querySelector(".bw")).to.exist;
    expect(disc.shadowRoot.textContent).to.contain("Please stand by");
    expect(disc.screenLabel).to.contain("spiral");
  });
});
