import { html, fixture, expect, waitUntil } from "@open-wc/testing";
import {
  readPreference,
  writePreference,
  clearPreference,
} from "@haxtheweb/utils/lib/user-preferences.js";
import "../slide-deck.js";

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
  const element = await ready(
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
  // the player is drawn once its definition has loaded
  await waitUntil(() => element._playerDefined, "player never defined", {
    timeout: 5000,
  });
  await element.updateComplete;
  return element;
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
});

describe("slide-deck narration: learners", () => {
  afterEach(cleanHash);

  it("adds nothing to a deck without audio", async () => {
    const element = await plainDeck();
    expect(shadow(element, "audio-player")).to.be.null;
    expect(shadow(element, ".silent")).to.be.null;
    expect(shadow(element, ".bar .view-read")).to.be.null;
  });

  it("puts Read with the other views in the header, with an icon and words", async () => {
    const element = await narratedDeck();
    const views = Array.from(
      element.shadowRoot.querySelectorAll(".bar .views button"),
    );
    expect(views.map((button) => button.textContent.trim())).to.deep.equal([
      "Slides",
      "Read",
      "All slides",
    ]);
    views.forEach((button) => {
      expect(button.querySelector("simple-icon-lite")).to.exist;
      expect(button.classList.contains("has-text")).to.be.true;
    });
    // no second row of narration buttons
    expect(shadow(element, ".narration-header")).to.be.null;
  });

  it("plays each slide's clip in an audio-player with its captions", async () => {
    const element = await narratedDeck();
    // the player is drawn once its definition has loaded
    await waitUntil(
      () => shadow(element, "audio-player.narration-player"),
      "player never drawn",
      { timeout: 5000 },
    );
    const player = shadow(element, "audio-player.narration-player");
    expect(player).to.exist;
    expect(player.source).to.equal(MP3_1);
    expect(player.dataset.slide).to.equal("1");
    expect(player.tracks).to.deep.equal([
      { src: VTT, kind: "captions", srclang: "en", label: "Captions" },
    ]);
    expect(player.mediaTitle).to.equal("Narration, slide 1");
    element.goTo(2);
    await element.updateComplete;
    const second = shadow(element, "audio-player.narration-player");
    expect(second).to.not.equal(player);
    expect(second.source).to.equal(MP3_2);
    expect(second.tracks).to.deep.equal([]);
    // a slide with nothing recorded offers to carry the lecture on
    element.goTo(3);
    await element.updateComplete;
    expect(shadow(element, "audio-player")).to.be.null;
    expect(shadow(element, ".silent").textContent).to.contain(
      "No narration on this slide",
    );
  });

  it("has the browser read the captions track for the grid", async () => {
    const element = await narratedDeck();
    await waitUntil(() => element._cues[1], "captions never loaded", {
      timeout: 5000,
    });
    expect(element._cues[1][0].text).to.equal(
      "The text of each slide comes from the deck itself.",
    );
    expect(element._cues[2]).to.be.undefined;
  });

  it("the player's play starts the lecture; the end of a clip moves on", async () => {
    const element = await narratedDeck();
    const player = shadow(element, "audio-player.narration-player");
    player.dispatchEvent(
      new CustomEvent("play", { detail: {}, bubbles: true, composed: true }),
    );
    expect(element.listening).to.be.true;
    // the clip reached its end: the next slide plays
    player.dispatchEvent(
      new CustomEvent("pause", {
        detail: { media: { ended: true } },
        bubbles: true,
        composed: true,
      }),
    );
    expect(element.slide).to.equal(2);
    expect(element.listening).to.be.true;
    await element.updateComplete;
    // a pause by the learner stops the lecture; an old player is ignored
    player.dispatchEvent(
      new CustomEvent("pause", { detail: {}, bubbles: true, composed: true }),
    );
    expect(element.listening).to.be.true;
    shadow(element, "audio-player.narration-player").dispatchEvent(
      new CustomEvent("pause", { detail: {}, bubbles: true, composed: true }),
    );
    expect(element.listening).to.be.false;
  });

  it("reads the lecture a slide at a time: slide text, then the player", async () => {
    const element = await narratedDeck();
    shadow(element, ".bar .view-read").click();
    await element.updateComplete;
    expect(element.mode).to.equal("read");
    const read = shadow(element, ".read");
    expect(read.textContent).to.contain("First slide.");
    expect(read.querySelector("audio-player.narration-player")).to.exist;
    expect(shadow(element, "#stage")).to.be.null;
    element.goTo(3);
    await element.updateComplete;
    expect(shadow(element, ".read").textContent).to.contain(
      "No narration on this slide",
    );
  });

  it("puts the narration below, beside or out of sight", async () => {
    clearPreference("media.transcriptPlacement");
    clearPreference("slide-deck.narrationSpeed");
    const element = await narratedDeck();
    const presentation = () => shadow(element, ".presentation");
    expect(presentation().dataset.layout).to.equal("below");
    expect(shadow(element, "#layout-tray")).to.be.null;
    const layout = shadow(element, ".bar .layout");
    expect(layout.textContent.trim()).to.equal("Layout");
    expect(layout.getAttribute("aria-expanded")).to.equal("false");
    layout.click();
    await element.updateComplete;
    expect(layout.getAttribute("aria-expanded")).to.equal("true");
    const option = (name) => shadow(element, `#layout-tray .layout-${name}`);
    expect(option("below").getAttribute("aria-pressed")).to.equal("true");
    // beside, on the left
    option("left").click();
    await element.updateComplete;
    expect(presentation().dataset.layout).to.equal("side");
    expect(presentation().dataset.side).to.equal("left");
    expect(option("left").getAttribute("aria-pressed")).to.equal("true");
    expect(option("right").getAttribute("aria-pressed")).to.equal("false");
    // hidden: the player stays, inert, and the header plays the lecture
    option("hidden").click();
    await element.updateComplete;
    const panel = shadow(element, ".narration-panel");
    expect(panel.inert).to.be.true;
    expect(panel.querySelector("audio-player")).to.exist;
    expect(shadow(element, ".bar .lecture").textContent.trim()).to.equal(
      "Play lecture",
    );
    // the choice is the learner's, kept for the next visit
    expect(readPreference("media.transcriptPlacement").layout).to.equal(
      "hidden",
    );
    clearPreference("media.transcriptPlacement");
    clearPreference("slide-deck.narrationSpeed");
  });

  it("shares the transcript place with video and audio players", async () => {
    clearPreference("media.transcriptPlacement");
    const element = await narratedDeck();
    // a video's transcript moved beside, on the left
    writePreference("media.transcriptPlacement", {
      layout: "side",
      side: "left",
    });
    await element.updateComplete;
    expect(shadow(element, ".presentation").dataset.layout).to.equal("side");
    expect(shadow(element, ".presentation").dataset.side).to.equal("left");
    // cleared: the author's layout again
    clearPreference("media.transcriptPlacement");
    await element.updateComplete;
    expect(shadow(element, ".presentation").dataset.layout).to.equal("below");
  });

  it("takes the author's layout until the learner picks one", async () => {
    clearPreference("media.transcriptPlacement");
    clearPreference("slide-deck.narrationSpeed");
    const element = await narratedDeck();
    element.narrationLayout = "side";
    await element.updateComplete;
    expect(shadow(element, ".presentation").dataset.layout).to.equal("side");
    element.setNarrationLayout("below");
    await element.updateComplete;
    expect(shadow(element, ".presentation").dataset.layout).to.equal("below");
    // editing always shows the recorder below the slide
    element._layout = "hidden";
    element.editing = true;
    expect(element.narrationPlacement).to.equal("below");
    clearPreference("media.transcriptPlacement");
    clearPreference("slide-deck.narrationSpeed");
  });

  it("offers no layout on a deck without narration", async () => {
    const element = await plainDeck();
    expect(shadow(element, ".bar .layout")).to.be.null;
    expect(shadow(element, ".narration-panel")).to.be.null;
  });

  it("keeps the learner's speed from slide to slide", async () => {
    const element = await narratedDeck();
    const player = shadow(element, "audio-player.narration-player");
    // the player announces a new speed on the window, from inside itself
    const fromPlayer = (host, rate) =>
      globalThis.dispatchEvent(
        new CustomEvent("playback-rate-changed", {
          detail: {
            getRootNode: () => ({ host }),
            media: { playbackRate: rate },
          },
        }),
      );
    fromPlayer(globalThis.document.body, 2);
    expect(element.speed).to.equal(1);
    fromPlayer(player, 1.5);
    expect(element.speed).to.equal(1.5);
    expect(readPreference("slide-deck.narrationSpeed")).to.equal(1.5);
    clearPreference("media.transcriptPlacement");
    clearPreference("slide-deck.narrationSpeed");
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
    shadow(element, ".silent .continue").click();
    expect(element.listening).to.be.true;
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
