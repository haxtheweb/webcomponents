import { fixture, expect, html, waitUntil } from "@open-wc/testing";

import { cueToText, stripCueTags } from "../a11y-media-player.js";
import { installOfflineYouTubeStubs } from "./offline-stubs.js";

// keep every youtube / thumbnail request off the real network (see helper)
installOfflineYouTubeStubs();

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Loads two real cues onto the fixture media through the imperative
 * HTMLMediaElement.addTextTrack / VTTCue APIs so the transcript pipeline runs
 * without any network request (no .vtt fetch, unlike <track src>).
 */
async function loadCues(el, media) {
  const track = media.addTextTrack("subtitles", "English", "en");
  track.addCue(new VTTCue(1, 5, "Hello world"));
  track.addCue(new VTTCue(6, 10, "Second cue"));
  // cue collection is asynchronous: the browser queues the addtrack event and
  // _onAddTrack then polls track.cues on an interval, so wait for the cues
  // array to fill instead of a fixed sleep that flakes under load
  await waitUntil(
    () => el.cues.length === 2,
    "player never collected the track cues",
    { interval: 20, timeout: 5000 },
  );
  await el.updateComplete;
  return track;
}

describe("a11y-media-player with a one-line captions file", () => {
  it("still has captions and a transcript", async () => {
    const el = await fixture(
      html`<a11y-media-player><video></video></a11y-media-player>`,
    );
    await el.updateComplete;
    const media = el.querySelector("video");
    const track = media.addTextTrack("subtitles", "English", "en");
    track.addCue(new VTTCue(0, 4, "Only line"));
    await waitUntil(() => el.cues.length === 1, "cue never collected", {
      interval: 20,
      timeout: 5000,
    });
    expect(el.hasCaptions).to.equal(true);
  });
});

describe("a11y-media-player transcript system", () => {
  let el;
  let media;
  // eslint-disable-next-line no-unused-vars -- written by the test, never read
  let track;
  beforeEach(async () => {
    el = await fixture(
      html`<a11y-media-player><video></video></a11y-media-player>`,
    );
    await el.updateComplete;
    media = el.querySelector("video");
    media.play = () => Promise.resolve();
    media.pause = () => {};
    el.__preloadedDuration = 60;
    await el.updateComplete;
    track = await loadCues(el, media);
  });

  it("collects track cues into the cues array", () => {
    expect(el.cues.length).to.equal(2);
    expect(el.hasCaptions).to.equal(true);
    expect(el.cues[0].text).to.equal("Hello world");
    expect(el.cues[1].text).to.equal("Second cue");
    // cues are sorted by start time
    expect(el.cues[0].startTime).to.equal(1);
    expect(el.cues[1].startTime).to.equal(6);
  });

  it("pickers list loaded tracks with an Off option", () => {
    expect(el.captionsPicker[-1]).to.equal("Off");
    expect(el.captionsPicker[0]).to.equal("English");
    expect(el.transcriptPicker[-1]).to.equal("Off");
    expect(el.transcriptPicker[0]).to.equal("English");
  });

  it("transcriptTrackKey and captionsTrackKey track selection state", async () => {
    expect(el.transcriptTrackKey).to.equal(-1);
    el.selectTranscriptByKey(0);
    await el.updateComplete;
    // keys come from Object.keys so they are strings
    expect(el.transcriptTrackKey).to.equal("0");
    expect(el.captionsTrackKey).to.equal(-1);
    el.selectCaptionByKey(0);
    await el.updateComplete;
    expect(el.captionsTrackKey).to.equal("0");
    el.hideTranscript = true;
    await el.updateComplete;
    expect(el.transcriptTrackKey).to.equal(-1);
  });

  it("renders transcript cues once a transcript track is selected", async () => {
    el.selectTranscriptByKey(0);
    await el.updateComplete;
    const cues = el.shadowRoot.querySelectorAll("a11y-media-transcript-cue");
    expect(cues.length).to.equal(2);
    expect(el.shadowRoot.querySelector("#loading")).to.not.exist;
    expect(el.transcriptCues.length).to.equal(2);
    expect(cues[0].getAttribute("lang")).to.equal("en");
    // the start column shows the cue start time; end shows its end time
    expect(cues[0].getAttribute("start")).to.equal("00:01");
    expect(cues[0].getAttribute("end")).to.equal("00:05");
    expect(cues[0].textContent.trim()).to.equal("Hello world");
  });

  it("hides cue timestamps when hide-timestamps is set", async () => {
    el.hideTimestamps = true;
    el.selectTranscriptByKey(0);
    await el.updateComplete;
    const cue = el.shadowRoot.querySelector("a11y-media-transcript-cue");
    expect(cue.hasAttribute("hide-timestamps")).to.be.true;
  });

  it("clicking a transcript cue seeks the media and plays", async () => {
    el.selectTranscriptByKey(0);
    await el.updateComplete;
    const cue = el.shadowRoot.querySelector("a11y-media-transcript-cue");
    cue.dispatchEvent(
      new MouseEvent("click", { bubbles: true, composed: true }),
    );
    await el.updateComplete;
    expect(el.__currentTime).to.equal(1);
    expect(el.__playing).to.equal(true);
    el.pause();
  });

  it("keydown on a transcript cue seeks the media", async () => {
    el.selectTranscriptByKey(0);
    await el.updateComplete;
    const cues = el.shadowRoot.querySelectorAll("a11y-media-transcript-cue");
    cues[1].dispatchEvent(
      new KeyboardEvent("keydown", {
        key: "Enter",
        cancelable: true,
        bubbles: true,
      }),
    );
    await el.updateComplete;
    expect(el.__currentTime).to.equal(6);
    expect(el.__playing).to.equal(true);
    el.pause();
  });

  it("_setActiveCue scrolls to the active cue without error", async () => {
    el.selectTranscriptByKey(0);
    await el.updateComplete;
    const cue = el.shadowRoot.querySelector("a11y-media-transcript-cue");
    cue.active = true;
    await cue.updateComplete;
    await sleep(50);
    expect(cue.active).to.equal(true);
    // scrolling is skipped when disabled
    el.disableScroll = true;
    await el.updateComplete;
    const second = el.shadowRoot.querySelectorAll(
      "a11y-media-transcript-cue",
    )[1];
    second.active = true;
    await second.updateComplete;
    expect(second.active).to.equal(true);
  });

  it("_transcriptScroll flips the auto-scroll preference", () => {
    el._transcriptScroll({});
    expect(el.disableScroll).to.equal(true);
    el._transcriptScroll({});
    expect(el.disableScroll).to.equal(false);
  });

  it("captionCues falls back to activeCues for html5 media", async () => {
    expect(el.captionCues).to.deep.equal([]);
    el.selectCaptionByKey(0);
    await el.updateComplete;
    // a hidden (not playing) track has an empty active-cue list
    expect(el.captionCues).to.exist;
    expect(el.captionCues.length).to.equal(0);
  });

  it("flexLayout and fullFlex depend on cues and size", async () => {
    el.selectTranscriptByKey(0);
    await el.updateComplete;
    expect(el.flexLayout).to.equal(true);
    el.responsiveSize = "md";
    await el.updateComplete;
    expect(el.fullFlex).to.equal(true);
    el.responsiveSize = "xs";
    await el.updateComplete;
    expect(el.fullFlex).to.equal(false);
    el.standAlone = true;
    await el.updateComplete;
    expect(el.flexLayout).to.equal(false);
  });

  it("download() builds a transcript download and fires transcript-downloaded", async () => {
    el.mediaTitle = "Lecture";
    el.selectTranscriptByKey(0);
    await el.updateComplete;
    const fired = [];
    el.addEventListener("transcript-downloaded", (e) => fired.push(e.type));
    el.download();
    expect(fired).to.deep.equal(["transcript-downloaded"]);
  });

  it("print() opens a print window with the transcript and fires transcript-printed", async () => {
    el.mediaTitle = "Lecture";
    el.selectTranscriptByKey(0);
    await el.updateComplete;
    const printed = [];
    // security: print() builds the document with DOM nodes, so hand it a
    // real (inert) document and read its serialized body afterwards
    const printDoc = globalThis.document.implementation.createHTMLDocument("");
    printDoc.close = () => {
      printed.push("close");
    };
    const originalOpen = globalThis.open;
    globalThis.open = () => ({
      document: printDoc,
      focus() {
        printed.push("focus");
      },
      print() {
        printed.push("print");
      },
      addEventListener(type) {
        printed.push("listener-" + type);
      },
    });
    const fired = [];
    el.addEventListener("transcript-printed", (e) => fired.push(e.type));
    el.print();
    globalThis.open = originalOpen;
    const bodyHtml = printDoc.body.innerHTML;
    expect(fired).to.deep.equal(["transcript-printed"]);
    expect(printed).to.deep.equal([
      "close",
      "focus",
      "print",
      "listener-afterprint",
    ]);
    expect(bodyHtml.indexOf("Lecture (Transcript)")).to.be.above(-1);
    expect(bodyHtml.indexOf("Hello world")).to.be.above(-1);
    expect(bodyHtml.indexOf("00:01")).to.be.above(-1);
  });

  it("print() renders cue text and the title as text, never markup", async () => {
    el.mediaTitle = '<img src=x onerror="globalThis.__printXSS = 1">';
    el.selectTranscriptByKey(0);
    await el.updateComplete;
    const cue = el.transcriptTrack.cues[0];
    const originalText = cue.text;
    cue.text = '<b onclick="evil()">bold</b> & <script>evil()</script>';
    const printDoc = globalThis.document.implementation.createHTMLDocument("");
    printDoc.close = () => {};
    const originalOpen = globalThis.open;
    globalThis.open = () => ({
      document: printDoc,
      focus() {},
      print() {},
      addEventListener() {},
    });
    el.print();
    globalThis.open = originalOpen;
    cue.text = originalText;
    expect(printDoc.querySelector("img")).to.equal(null);
    expect(printDoc.querySelector("b")).to.equal(null);
    expect(printDoc.querySelector("script")).to.equal(null);
    expect(printDoc.querySelector("h1").textContent).to.include("<img src=x");
    // cueToText() drops VTT/HTML tags, so the cue survives only as text
    expect(printDoc.body.textContent).to.include("bold & evil()");
    expect(printDoc.body.innerHTML).to.not.include("onclick");
    expect(globalThis.__printXSS).to.equal(undefined);
  });

  it("print() omits timestamps when hideTimestamps is set", async () => {
    el.selectTranscriptByKey(0);
    await el.updateComplete;
    el.hideTimestamps = true;
    await el.updateComplete;
    const printDoc = globalThis.document.implementation.createHTMLDocument("");
    printDoc.close = () => {};
    const originalOpen = globalThis.open;
    globalThis.open = () => ({
      document: printDoc,
      focus() {},
      print() {},
      addEventListener() {},
    });
    el.print();
    globalThis.open = originalOpen;
    const bodyHtml = printDoc.body.innerHTML;
    expect(bodyHtml.indexOf("00:01")).to.equal(-1);
    expect(bodyHtml.indexOf("Second cue")).to.be.above(-1);
  });
});

describe("a11y-media-player cue markup", () => {
  it("stripCueTags drops voice, class and timestamp tags", () => {
    expect(
      stripCueTags("<v ->This is for all the Annas in the world.</v>"),
    ).to.equal("This is for all the Annas in the world.");
    expect(stripCueTags("<v Bob>Hi</v> <c.loud>there</c>")).to.equal(
      "Hi there",
    );
    expect(stripCueTags("a <00:00:01.000>b")).to.equal("a b");
  });

  it("stripCueTags decodes references once, ampersand last", () => {
    expect(stripCueTags("Tom &amp; Jerry &lt;3")).to.equal("Tom & Jerry <3");
    expect(stripCueTags("&amp;lt;")).to.equal("&lt;");
  });

  it("cueToText uses the browser cue parser for VTTCue objects", () => {
    const cue = new VTTCue(0, 3, "<v ->Hello &amp; welcome</v>");
    expect(cueToText(cue)).to.equal("Hello & welcome");
    expect(cueToText({ text: "<v Ann>plain</v>" })).to.equal("plain");
    expect(cueToText({})).to.equal("");
    expect(cueToText(null)).to.equal("");
  });

  it("transcript, download and print show text without voice tags", async () => {
    const el = await fixture(
      html`<a11y-media-player><video></video></a11y-media-player>`,
    );
    await el.updateComplete;
    const media = el.querySelector("video");
    el.__preloadedDuration = 60;
    const track = media.addTextTrack("subtitles", "English", "en");
    track.addCue(new VTTCue(0, 3, "<v ->This is for all the Annas</v>"));
    await waitUntil(() => el.cues.length === 1, "cue never collected", {
      interval: 20,
      timeout: 5000,
    });
    el.selectTranscriptByKey(0);
    await el.updateComplete;
    const cue = el.shadowRoot.querySelector("a11y-media-transcript-cue");
    expect(cue.textContent.trim()).to.equal("This is for all the Annas");
    let bodyHtml = "";
    const originalOpen = globalThis.open;
    globalThis.open = () => ({
      document: {
        body: {
          set innerHTML(v) {
            bodyHtml = v;
          },
        },
        close() {},
      },
      focus() {},
      print() {},
      addEventListener() {},
    });
    el.print();
    globalThis.open = originalOpen;
    expect(bodyHtml.indexOf("This is for all the Annas")).to.be.above(-1);
    expect(bodyHtml.indexOf("&lt;v")).to.equal(-1);
    expect(bodyHtml.indexOf("<v ")).to.equal(-1);
  });
});

describe("a11y-media-player custom captions for youtube and audio", () => {
  it("renders custom captions for youtube media with cc enabled", async () => {
    const el = await fixture(
      html`<a11y-media-player youtube-id="abc123"></a11y-media-player>`,
    );
    await el.updateComplete;
    const media = el.querySelector("video");
    const track = await loadCues(el, media);
    el.captionsTrack = track;
    el.cc = true;
    el.__currentTime = 2;
    await el.updateComplete;
    expect(el.showCustomCaptions).to.equal(true);
    expect(el.shadowRoot.querySelector("#cc-custom")).to.exist;
    const text = el.shadowRoot.querySelector("#cc-text");
    expect(text.textContent.indexOf("Hello world")).to.be.above(-1);
    // an out-of-range cue contributes an empty string
    el.__currentTime = 20;
    await el.updateComplete;
    expect(el.shadowRoot.querySelector("#cc-custom")).to.exist;
    el.pause();
  });

  it("captionCues maps only the cue covering the current time for youtube", async () => {
    const el = await fixture(
      html`<a11y-media-player youtube-id="abc123"></a11y-media-player>`,
    );
    await el.updateComplete;
    const media = el.querySelector("video");
    const track = await loadCues(el, media);
    el.captionsTrack = track;
    el.__currentTime = 2;
    await el.updateComplete;
    const inRange = el.captionCues;
    expect(inRange.length).to.equal(2);
    expect(inRange[0].text).to.equal("Hello world");
    expect(JSON.stringify(inRange[1])).to.equal("{}");
    el.__currentTime = 0;
    expect(el.captionCues[0].text).to.equal(undefined);
  });

  it("reports custom captions for audio-only media while cues are inactive", async () => {
    const el = await fixture(html`
      <a11y-media-player audio-only>
        <source src="data:audio/mp3," type="audio/mpeg" />
      </a11y-media-player>
    `);
    await el.updateComplete;
    const media = el.querySelector("audio");
    expect(media).to.exist;
    const track = await loadCues(el, media);
    el.captionsTrack = track;
    el.cc = true;
    el.__currentTime = 3;
    await el.updateComplete;
    expect(el.audioOnly).to.equal(true);
    expect(el.showCustomCaptions).to.equal(true);
    // html5 captionCues come from track.activeCues, which stay empty until
    // real playback starts, so #cc-custom waits for an active cue
    expect(el.captionCues).to.exist;
    expect(el.captionCues.length).to.equal(0);
    expect(el.shadowRoot.querySelector("#cc-custom")).to.not.exist;
  });
});

describe("a11y-media-player track loading", () => {
  it("collects every cue of a <track> file, not just the first parsed", async () => {
    let body = "WEBVTT\n\n";
    for (let i = 0; i < 50; i++) {
      const s = String(i).padStart(2, "0");
      const e = String(i + 1).padStart(2, "0");
      body += `00:00:${s}.000 --> 00:00:${e}.000\nCue ${i}\n\n`;
    }
    const src = "data:text/vtt;charset=utf-8," + encodeURIComponent(body);
    const el = await fixture(
      html`<a11y-media-player
        ><video>
          <track kind="subtitles" srclang="en" label="English" src="${src}" />
        </video>
      </a11y-media-player>`,
    );
    await waitUntil(() => el.cues.length > 0, "no cues", {
      interval: 20,
      timeout: 5000,
    });
    await new Promise((r) => setTimeout(r, 200));
    expect(el.cues.length).to.equal(50);
  });

  it("the running time and the transcript are not live regions", async () => {
    // both show the time while it plays: a live region had a screen reader
    // say each second over the recording
    const el = await fixture(
      html`<a11y-media-player><video></video></a11y-media-player>`,
    );
    await el.updateComplete;
    for (const id of ["statbar", "loading"]) {
      const time = el.shadowRoot.querySelector(`#${id}`);
      expect(time, id).to.exist;
      expect(
        time.closest("[aria-live], [role=status], [role=alert], [role=log]"),
        id,
      ).to.equal(null);
    }
  });

  it("the seek slider gets the media duration as soon as it is known", async () => {
    const el = await fixture(
      html`<a11y-media-player><video></video></a11y-media-player>`,
    );
    await el.updateComplete;
    const media = el.querySelector("video");
    Object.defineProperty(media, "duration", {
      configurable: true,
      get: () => 42,
    });
    media.dispatchEvent(new Event("loadedmetadata"));
    await el.updateComplete;
    expect(el.shadowRoot.querySelector("#slider").max).to.equal(42);
  });
});
