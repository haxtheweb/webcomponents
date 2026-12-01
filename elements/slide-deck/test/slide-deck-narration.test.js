import { html, fixture, expect, waitUntil } from "@open-wc/testing";
import "../slide-deck.js";
import { clock } from "../slide-deck.js";

const MANIFEST = "/elements/slide-deck/test/fixtures/no-pptx.json";
const VTT = "/elements/slide-deck/test/fixtures/narration.vtt";
const MP3_1 = "/elements/slide-deck/demo/narration-1.mp3";
const MP3_2 = "/elements/slide-deck/demo/narration-2.mp3";

const cleanHash = () =>
  globalThis.history.replaceState(
    null,
    "",
    globalThis.location.pathname + globalThis.location.search,
  );

async function ready(element) {
  await waitUntil(() => element.status === "ready", "deck never loaded", {
    timeout: 5000,
  });
  await element.updateComplete;
  return element;
}

async function narratedDeck(extra = "") {
  return ready(
    await fixture(
      html`<slide-deck
        source="${MANIFEST}"
        deck-id="narration"
        silent-seconds="${extra}"
      >
        <audio data-slide="1" src="${MP3_1}" controls preload="auto">
          <track kind="captions" src="${VTT}" srclang="en" label="Captions" />
        </audio>
        <audio data-slide="2" src="${MP3_2}" controls preload="none"></audio>
      </slide-deck>`,
    ),
  );
}

async function plainDeck() {
  return ready(
    await fixture(
      html`<slide-deck source="${MANIFEST}" deck-id="plain"></slide-deck>`,
    ),
  );
}

const shadow = (element, selector) =>
  element.shadowRoot.querySelector(selector);

describe("slide-deck narration: light DOM", () => {
  afterEach(cleanHash);

  it("reads an audio element per slide, with its captions track", async () => {
    const element = await narratedDeck();
    expect(element.narration).to.deep.equal([
      { slide: 1, audio: MP3_1, captions: VTT },
      { slide: 2, audio: MP3_2, captions: "" },
    ]);
    expect(element.narrated).to.be.true;
  });

  it("follows the light DOM when audio is added or removed", async () => {
    const element = await plainDeck();
    expect(element.narrated).to.be.false;
    const audio = globalThis.document.createElement("audio");
    audio.setAttribute("data-slide", "3");
    audio.setAttribute("src", MP3_1);
    element.appendChild(audio);
    await waitUntil(() => element.narrated, "new audio never read");
    expect(element.narrationFor(element.slides[2]).audio).to.equal(MP3_1);
    audio.remove();
    await waitUntil(() => !element.narrated, "removed audio still read");
  });

  it("writes recorded files back as audio elements, the first preloading", async () => {
    const element = await plainDeck();
    element.narration = [
      { slide: 2, audio: "files/two.mp3", captions: "files/two.vtt" },
      { slide: 3, audio: "files/three.mp3", captions: "" },
    ];
    await element.updateComplete;
    const audios = element.querySelectorAll("audio[data-slide]");
    expect(audios.length).to.equal(2);
    expect(audios[0].getAttribute("src")).to.equal("files/two.mp3");
    expect(audios[0].getAttribute("preload")).to.equal("auto");
    expect(audios[0].hasAttribute("controls")).to.be.true;
    const track = audios[0].querySelector("track");
    expect(track.getAttribute("kind")).to.equal("captions");
    expect(track.getAttribute("src")).to.equal("files/two.vtt");
    expect(audios[1].getAttribute("preload")).to.equal("none");
    expect(audios[1].querySelector("track")).to.be.null;
  });

  it("shows clock times as m:ss", () => {
    expect(clock(0)).to.equal("0:00");
    expect(clock(75.9)).to.equal("1:15");
    expect(clock(-3)).to.equal("0:00");
  });
});

describe("slide-deck narration: learners", () => {
  afterEach(cleanHash);

  it("adds nothing to a deck without audio", async () => {
    const element = await plainDeck();
    expect(shadow(element, ".narration-header")).to.be.null;
    expect(shadow(element, ".narration")).to.be.null;
    expect(shadow(element, ".caption")).to.be.null;
  });

  it("offers Listen and Read, each with an icon and a label", async () => {
    const element = await narratedDeck();
    const buttons = Array.from(
      element.shadowRoot.querySelectorAll(".narration-header button"),
    );
    const labels = buttons.map((button) => button.textContent.trim());
    expect(labels).to.include("Listen");
    expect(labels).to.include("Read");
    buttons.forEach((button) => {
      expect(button.querySelector("simple-icon-lite")).to.exist;
    });
  });

  it("has the browser read the captions track for the transcript", async () => {
    const element = await narratedDeck();
    await waitUntil(() => element._cues[1], "captions never loaded", {
      timeout: 5000,
    });
    expect(element._cues[1][0].text).to.equal(
      "The text of each slide comes from the deck itself.",
    );
    expect(element._cues[1][0].start).to.equal(0);
    expect(element._cues[2]).to.be.undefined;
  });

  it("plays the current slide's own audio element", async () => {
    const element = await narratedDeck();
    expect(element.__current).to.equal(
      element.querySelector('[data-slide="1"]'),
    );
    element.goTo(2);
    await element.updateComplete;
    expect(element.__current).to.equal(
      element.querySelector('[data-slide="2"]'),
    );
    element.goTo(3);
    await element.updateComplete;
    expect(element.__current).to.be.null;
  });

  it("reads the lecture a slide at a time: slide text, then what is said", async () => {
    const element = await narratedDeck();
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

  it("holds a silent slide for silent-seconds, 10 when unset", async () => {
    const element = await narratedDeck("1");
    expect(element.silentHold).to.equal(1);
    const unset = await plainDeck();
    expect(unset.silentHold).to.equal(10);
  });

  it("moves on from a silent slide after the hold while listening", async () => {
    const element = await ready(
      await fixture(
        html`<slide-deck
          source="/elements/slide-deck/test/fixtures/eight-slides.json"
          deck-id="hold"
          silent-seconds="1"
        >
          <audio data-slide="1" src="${MP3_1}"></audio>
        </slide-deck>`,
      ),
    );
    element.goTo(2);
    await element.updateComplete;
    element.listening = true;
    element._playCurrent();
    expect(element._hold).to.equal(1);
    await waitUntil(() => element.slide === 3, "never moved on", {
      timeout: 4000,
    });
    element._stopListening();
  });

  it("does not turn the slide when arrow keys are pressed in a field", async () => {
    const element = await narratedDeck();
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
    const element = await narratedDeck();
    element.haxeditModeChanged(true);
    await element.updateComplete;
    expect(element.narration.map((entry) => entry.title)).to.deep.equal([
      "1. One",
      "2. Two",
      "3. Three",
    ]);
    expect(element.shadowRoot.querySelectorAll(".strip-slide").length).to.equal(
      3,
    );
    expect(
      element.shadowRoot.querySelectorAll(".strip-slide[data-set]").length,
    ).to.equal(2);
    expect(shadow(element, ".authoring-title").textContent).to.contain(
      "Narration for slide 1",
    );
    expect(shadow(element, ".narration-header")).to.be.null;
    // the light DOM keeps only slides with a file, never titles
    expect(element.querySelectorAll("audio[data-slide]").length).to.equal(2);
  });

  it("goes to a slide from its chip", async () => {
    const element = await narratedDeck();
    element.haxeditModeChanged(true);
    await element.updateComplete;
    element.shadowRoot.querySelectorAll(".strip-slide")[2].click();
    await element.updateComplete;
    expect(element.slide).to.equal(3);
  });

  it("records a file against a slide into the light DOM", async () => {
    const element = await plainDeck();
    element.haxeditModeChanged(true);
    await element.updateComplete;
    element._setNarration(3, "audio", "files/slide-3.mp3");
    await element.updateComplete;
    const audio = element.querySelector('audio[data-slide="3"]');
    expect(audio.getAttribute("src")).to.equal("files/slide-3.mp3");
    expect(element.narrated).to.be.true;
  });

  it("saves audio elements, not a narration attribute", async () => {
    const element = await narratedDeck();
    element.haxeditModeChanged(true);
    element.goTo(2);
    await element.updateComplete;
    const node = await element.haxpreProcessNodeToContent(element);
    expect(node.hasAttribute("narration")).to.be.false;
    const audios = node.querySelectorAll("audio[data-slide]");
    expect(audios.length).to.equal(2);
    // preload is set again on save: only the first clip, whatever was played
    expect(audios[0].getAttribute("preload")).to.equal("auto");
    expect(audios[1].getAttribute("preload")).to.equal("none");
  });

  it("keeps its light DOM when saved and drops attributes that are view state", async () => {
    const response = await fetch(
      "/elements/slide-deck/lib/slide-deck.haxProperties.json",
    );
    const props = await response.json();
    expect(props.saveOptions.wipeSlot).to.be.false;
    ["slide", "mode", "narration"].forEach((name) =>
      expect(props.saveOptions.unsetAttributes).to.include(name),
    );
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
  });
});
