import { html, fixture, expect, waitUntil } from "@open-wc/testing";
import "../slide-deck.js";
import { parseVTT, clock } from "../lib/slide-deck-vtt.js";

const MANIFEST = "/elements/slide-deck/test/fixtures/no-pptx.json";
const VTT = "/elements/slide-deck/test/fixtures/narration.vtt";
const NARRATION = JSON.stringify([
  {
    slide: 1,
    audio: "/elements/slide-deck/demo/narration-1.mp3",
    captions: VTT,
  },
  { slide: 2, audio: "/elements/slide-deck/demo/narration-2.mp3" },
]);

async function deck(narration = NARRATION, extra = {}) {
  const element = await fixture(
    html`<slide-deck
      source="${MANIFEST}"
      deck-id="narration"
      narration="${narration}"
      silent-seconds="${extra.silentSeconds || ""}"
    ></slide-deck>`,
  );
  await waitUntil(() => element.status === "ready", "deck never loaded", {
    timeout: 5000,
  });
  await element.updateComplete;
  return element;
}

const shadow = (element, selector) =>
  element.shadowRoot.querySelector(selector);

describe("slide-deck narration: WebVTT", () => {
  it("reads cues as seconds and plain text", () => {
    const cues = parseVTT(
      "WEBVTT\n\n1\n00:00:01.500 --> 00:00:04.000 align:start\n<b>Hello</b> there\n\nNOTE skipped\n\n01:02.000 --> 01:03.250\nSecond\nline\n",
    );
    expect(cues).to.deep.equal([
      { start: 1.5, end: 4, text: "Hello there" },
      { start: 62, end: 63.25, text: "Second line" },
    ]);
  });

  it("ignores cues it cannot time and text that is not WebVTT", () => {
    expect(parseVTT("WEBVTT\n\nnope --> 00:00:01.000\nText")).to.deep.equal([]);
    expect(parseVTT("")).to.deep.equal([]);
    expect(parseVTT(null)).to.deep.equal([]);
  });

  it("shows seconds as m:ss", () => {
    expect(clock(0)).to.equal("0:00");
    expect(clock(75.9)).to.equal("1:15");
    expect(clock(-3)).to.equal("0:00");
  });
});

const cleanHash = () =>
  globalThis.history.replaceState(
    null,
    "",
    globalThis.location.pathname + globalThis.location.search,
  );

describe("slide-deck narration: learners", () => {
  afterEach(cleanHash);
  it("adds nothing to a deck without narration", async () => {
    const element = await deck("[]");
    expect(element.narrated).to.be.false;
    expect(shadow(element, ".narration-header")).to.be.null;
    expect(shadow(element, ".narration")).to.be.null;
    expect(shadow(element, ".caption")).to.be.null;
  });

  it("offers Listen and Read, each with an icon and a label", async () => {
    const element = await deck();
    expect(element.narrated).to.be.true;
    const buttons = Array.from(
      element.shadowRoot.querySelectorAll(".narration-header button"),
    );
    const labels = buttons.map((button) => button.textContent.trim());
    expect(labels).to.include("Listen");
    expect(labels).to.include("Read");
    buttons.forEach((button) => {
      expect(button.querySelector("simple-icon-lite")).to.exist;
      expect(button.textContent.trim().length).to.be.above(0);
    });
  });

  it("loads the captions file of a slide for its transcript", async () => {
    const element = await deck();
    await waitUntil(() => element._cues[1], "captions never loaded", {
      timeout: 5000,
    });
    expect(element._cues[1][0].text).to.equal(
      "The text of each slide comes from the deck itself.",
    );
    expect(element._cues[2]).to.be.undefined;
  });

  it("reads the lecture a slide at a time: slide text, then what is said", async () => {
    const element = await deck();
    await waitUntil(() => element._cues[1], "captions never loaded", {
      timeout: 5000,
    });
    shadow(element, ".narration-header button[aria-pressed]").click();
    await element.updateComplete;
    expect(element.mode).to.equal("read");
    const read = shadow(element, ".read");
    expect(read.textContent).to.contain("First slide.");
    expect(read.textContent).to.contain("comes from the deck itself");
    expect(shadow(element, "#stage")).to.be.null;
    element.goTo(3);
    await element.updateComplete;
    expect(shadow(element, ".read").textContent).to.contain(
      "Nothing is said over this slide.",
    );
  });

  it("keeps a silent slide up for silent-seconds, then moves on while listening", async () => {
    const element = await deck(NARRATION, { silentSeconds: 1 });
    element.goTo(3);
    await element.updateComplete;
    element.goTo(2);
    element.listening = true;
    element.goTo(3);
    await element.updateComplete;
    // slide 3 is the last: listening ends there rather than holding
    expect(element._hold).to.equal(0);
    element.goTo(1);
    element._stopListening();
    await element.updateComplete;
    expect(element.silentHold).to.equal(1);
    const unset = await deck("[]");
    expect(unset.silentHold).to.equal(10);
  });

  it("does not turn the slide when arrow keys are pressed in a field", async () => {
    const element = await deck();
    const input = globalThis.document.createElement("input");
    shadow(element, ".ddd-block").appendChild(input);
    input.dispatchEvent(
      new KeyboardEvent("keydown", {
        key: "ArrowRight",
        bubbles: true,
        composed: true,
      }),
    );
    expect(element.slide).to.equal(1);
    shadow(element, ".ddd-block").dispatchEvent(
      new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }),
    );
    expect(element.slide).to.equal(2);
  });
});

describe("slide-deck narration: authors", () => {
  afterEach(cleanHash);
  it("lists every slide of the deck while editing", async () => {
    const element = await deck();
    element.haxeditModeChanged(true);
    await element.updateComplete;
    expect(element.narration.length).to.equal(3);
    expect(element.narration.map((entry) => entry.title)).to.deep.equal([
      "1. One",
      "2. Two",
      "3. Three",
    ]);
    const chips = element.shadowRoot.querySelectorAll(".strip-slide");
    expect(chips.length).to.equal(3);
    expect(
      element.shadowRoot.querySelectorAll(".strip-slide[data-set]").length,
    ).to.equal(2);
    expect(shadow(element, ".authoring-title").textContent).to.contain(
      "Narration for slide 1",
    );
    // the learner controls give way to recording
    expect(shadow(element, ".narration-header")).to.be.null;
  });

  it("goes to a slide from its chip", async () => {
    const element = await deck();
    element.haxeditModeChanged(true);
    await element.updateComplete;
    element.shadowRoot.querySelectorAll(".strip-slide")[2].click();
    await element.updateComplete;
    expect(element.slide).to.equal(3);
  });

  it("records a file against the slide on screen", async () => {
    const element = await deck("[]");
    element.haxeditModeChanged(true);
    element.goTo(3);
    element._setNarration(3, "audio", "files/slide-3.mp3");
    await element.updateComplete;
    expect(element.narrationFor(element.slides[2]).audio).to.equal(
      "files/slide-3.mp3",
    );
    expect(element.narrated).to.be.true;
  });

  it("saves only what was recorded or uploaded", async () => {
    const element = await deck();
    element.haxeditModeChanged(true);
    await element.updateComplete;
    const node = await element.haxpreProcessNodeToContent(element);
    expect(node.narration).to.deep.equal([
      {
        slide: 1,
        audio: "/elements/slide-deck/demo/narration-1.mp3",
        captions: VTT,
      },
      { slide: 2, audio: "/elements/slide-deck/demo/narration-2.mp3" },
    ]);
  });

  it("saves no narration attribute when nothing was recorded", async () => {
    const element = await deck("[]");
    element.haxeditModeChanged(true);
    await element.updateComplete;
    const node = await element.haxpreProcessNodeToContent(element);
    expect(node.narration).to.deep.equal([]);
    expect(node.hasAttribute("narration")).to.be.false;
  });

  it("describes narration in its edit form, one fixed item per slide", async () => {
    const response = await fetch(
      "/elements/slide-deck/lib/slide-deck.haxProperties.json",
    );
    const props = await response.json();
    const field = props.settings.configure.find(
      (item) => item.property === "narration",
    );
    expect(field.inputMethod).to.equal("array");
    expect(field.fixedLength).to.be.true;
    expect(field.properties.map((item) => item.property)).to.deep.equal([
      "title",
      "audio",
      "captions",
    ]);
    expect(field.properties[1].inputMethod).to.equal("haxupload");
    // paging through slides to record them is not saved as where the deck opens
    expect(props.saveOptions.unsetAttributes).to.include("slide");
    expect(props.saveOptions.unsetAttributes).to.include("mode");
  });
});
