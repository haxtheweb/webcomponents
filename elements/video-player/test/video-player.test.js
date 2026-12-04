import { fixture, expect, html } from "@open-wc/testing";

import "../video-player.js";
import "@haxtheweb/page-contents-menu/page-contents-menu.js";
import { activityKey } from "@haxtheweb/user-action/lib/xapi.js";
import { HaxConsent } from "@haxtheweb/utils/lib/hax-consent.js";
import {
  readPreferenceEntry,
  writePreferenceEntry,
} from "@haxtheweb/utils/lib/user-preferences.js";

// HAX schemas ship as JSON next to the element; read one whether the class
// returns the object or the URL of its file
const haxSchema = async (C) => {
  const hp = C.haxProperties;
  return typeof hp === "string" ? (await fetch(hp)).json() : hp;
};

describe("video-player test", () => {
  let element;
  beforeEach(async () => {
    element = await fixture(html`
      <video-player id="example" accent-color="amber" linkable>
        <video>
          <source
            src="https://iandevlin.github.io/mdn/video-player-with-captions/video/sintel-short.mp4"
            type="video/mp4"
          />
        </video>
      </video-player>
    `);
  });

  it("passes the a11y audit", async () => {
    await expect(element).shadowDom.to.be.accessible();
  });
});

describe("video-player haxProperties", () => {
  it("has haxProperties static getter", async () => {
    const ctor = globalThis.customElements.get("video-player");
    const props = await haxSchema(ctor);
    expect(props).to.exist;
    expect(props.canScale).to.exist;
    expect(props.gizmo).to.exist;
    expect(props.settings).to.exist;
  });

  it("has demoSchema", async () => {
    const ctor = globalThis.customElements.get("video-player");
    const props = await haxSchema(ctor);
    expect(props.demoSchema).to.exist;
    expect(props.demoSchema.length).to.be.greaterThan(0);
    expect(props.demoSchema[0].tag).to.equal("video-player");
  });

  it("has saveOptions with unsetAttributes", async () => {
    const ctor = globalThis.customElements.get("video-player");
    const props = await haxSchema(ctor);
    expect(props.saveOptions).to.exist;
    expect(props.saveOptions.unsetAttributes).to.exist;
  });
});

describe("video-player defaults", () => {
  let el;
  beforeEach(async () => {
    el = await fixture(html`<video-player></video-player>`);
  });

  it("sets default property values", () => {
    expect(el.crossorigin).to.equal("anonymous");
    expect(el.dark).to.equal(false);
    expect(el.darkTranscript).to.equal(false);
    expect(el.disableInteractive).to.equal(false);
    expect(el.hideTimestamps).to.equal(false);
    expect(el.hideTranscript).to.equal(false);
    expect(el.hideYoutubeLink).to.equal(false);
    expect(el.lang).to.equal("en");
    expect(el.playing).to.equal(false);
    expect(el.allowBackgroundPlay).to.equal(false);
    expect(el.learningMode).to.equal(false);
    expect(el.linkable).to.equal(false);
    expect(el.sources).to.deep.equal([]);
    expect(el.tracks).to.deep.equal([]);
    expect(el.source).to.equal("");
    expect(el.stickyCorner).to.equal("none");
    expect(el.audioDescriptionSource).to.equal("");
    expect(el.audioDescriptionEnabled).to.equal(false);
  });

  it("has correct tag", () => {
    const ctor = globalThis.customElements.get("video-player");
    expect(ctor.tag).to.equal("video-player");
  });
});

describe("video-player _computeMediaType", () => {
  let el;
  beforeEach(async () => {
    el = await fixture(html`<video-player></video-player>`);
  });

  it("returns audio type for mp3", () => {
    expect(el._computeMediaType("file.mp3")).to.equal("audio/mp3");
  });

  it("returns audio type for wav", () => {
    expect(el._computeMediaType("file.wav")).to.equal("audio/wav");
  });

  it("returns audio type for aac", () => {
    expect(el._computeMediaType("file.aac")).to.equal("audio/aac");
  });

  it("returns audio type for flac", () => {
    expect(el._computeMediaType("file.flac")).to.equal("audio/flac");
  });

  it("returns audio type for oga", () => {
    expect(el._computeMediaType("file.oga")).to.equal("audio/oga");
  });

  it("returns video type for mp4", () => {
    expect(el._computeMediaType("file.mp4")).to.equal("video/mp4");
  });

  it("returns video type for webm", () => {
    expect(el._computeMediaType("file.webm")).to.equal("video/webm");
  });

  it("returns video type for mov", () => {
    expect(el._computeMediaType("file.mov")).to.equal("video/mov");
  });

  it("returns video type for ogv", () => {
    expect(el._computeMediaType("file.ogv")).to.equal("video/ogv");
  });

  it("returns empty for unknown extension", () => {
    expect(el._computeMediaType("file.txt")).to.equal("");
  });

  it("returns empty for null source", () => {
    expect(el._computeMediaType(null)).to.equal("");
  });
});

describe("video-player _computeSRC", () => {
  let el;
  beforeEach(async () => {
    el = await fixture(html`<video-player></video-player>`);
  });

  it("returns source for null input", () => {
    expect(el._computeSRC(null, null)).to.equal(null);
  });

  it("does not throw for undefined input", () => {
    // Note: typeof source !== undefined is always true (bug in source),
    // so undefined source passes the guard and gets processed by MediaBehaviors
    expect(() => el._computeSRC(undefined, undefined)).to.not.throw();
  });

  it("cleans youtube source and extracts startTime", () => {
    el.source = "https://www.youtube.com/watch?v=abc123&t=30";
    el._computeSRC("https://www.youtube.com/watch?v=abc123&t=30", "youtube");
    // startTime should be set from t= parameter
    expect(el.startTime).to.equal("30");
  });
});

describe("video-player sourceProperties getter", () => {
  let el;
  beforeEach(async () => {
    el = await fixture(html`<video-player></video-player>`);
  });

  it("returns empty array when no sources", () => {
    el.sources = [];
    el.source = "";
    const result = el.sourceProperties;
    expect(result.length).to.equal(0);
  });

  it("prepends source property to array", () => {
    el.sources = [];
    el.source = "https://example.com/video.mp4";
    const result = el.sourceProperties;
    expect(result.length).to.equal(1);
    expect(result[0].src).to.equal("https://example.com/video.mp4");
  });

  it("parses string sources", () => {
    el.sources = JSON.stringify([{ src: "https://example.com/video.mp4" }]);
    el.source = "";
    const result = el.sourceProperties;
    expect(result.length).to.equal(1);
    expect(result[0].src).to.equal("https://example.com/video.mp4");
  });

  it("includes both source and sources", () => {
    el.sources = [{ src: "https://example.com/alt.webm" }];
    el.source = "https://example.com/main.mp4";
    const result = el.sourceProperties;
    expect(result.length).to.equal(2);
    expect(result[0].src).to.equal("https://example.com/main.mp4");
  });
});

describe("video-player trackProperties getter", () => {
  let el;
  beforeEach(async () => {
    el = await fixture(html`<video-player></video-player>`);
  });

  it("returns empty array when no tracks", () => {
    el.tracks = [];
    el.track = "";
    const result = el.trackProperties;
    expect(result.length).to.equal(0);
  });

  it("uses single track string as fallback", () => {
    el.tracks = [];
    el.track = "https://example.com/track.vtt";
    const result = el.trackProperties;
    expect(result.length).to.equal(1);
    expect(result[0].src).to.equal("https://example.com/track.vtt");
  });

  it("uses tracks array when provided", () => {
    el.tracks = [{ src: "https://example.com/en.vtt", srclang: "en" }];
    el.track = "https://example.com/old.vtt";
    const result = el.trackProperties;
    expect(result.length).to.equal(1);
    expect(result[0].src).to.equal("https://example.com/en.vtt");
    expect(result[0].srclang).to.equal("en");
    expect(result[0].kind).to.equal("subtitles");
  });

  it("parses string tracks", () => {
    el.tracks = JSON.stringify([{ src: "https://example.com/en.vtt" }]);
    el.track = "";
    const result = el.trackProperties;
    expect(result.length).to.equal(1);
    expect(result[0].src).to.equal("https://example.com/en.vtt");
  });

  it("sets defaults for label and kind", () => {
    el.tracks = [{ src: "https://example.com/en.vtt", srclang: "en" }];
    el.track = "";
    const result = el.trackProperties;
    expect(result[0].kind).to.equal("subtitles");
  });
});

describe("video-player isA11yMedia getter", () => {
  let el;
  beforeEach(async () => {
    el = await fixture(html`<video-player></video-player>`);
  });

  it("returns true for youtube source type", () => {
    el.sourceType = "youtube";
    expect(el.isA11yMedia).to.equal(true);
  });

  it("returns true for local source type", () => {
    el.sourceType = "local";
    expect(el.isA11yMedia).to.equal(true);
  });

  it("returns true when sourceData is empty", () => {
    el.sourceType = "";
    el.sources = [];
    el.source = "";
    expect(el.isA11yMedia).to.equal(true);
  });

  it("returns false for other source types with data", () => {
    el.sourceType = "vimeo";
    el.sources = [{ src: "https://vimeo.com/123" }];
    el.source = "";
    expect(el.isA11yMedia).to.equal(false);
  });
});

describe("video-player xapiCountsTowardCompletion", () => {
  it("counts toward the page when a11y-media-player plays it", async () => {
    const el = await fixture(
      html`<video-player source="files/clip.mp4"></video-player>`,
    );
    expect(el.xapiCountsTowardCompletion()).to.equal(true);
  });

  it("is left out of the page when it renders a plain iframe", async () => {
    const el = await fixture(
      html`<video-player source="https://vimeo.com/76979871"></video-player>`,
    );
    expect(el.isA11yMedia).to.equal(false);
    expect(el.xapiCountsTowardCompletion()).to.equal(false);
  });

  it("is left out when sandboxed (webview), whatever the source", async () => {
    const el = await fixture(
      html`<video-player source="https://vimeo.com/76979871"></video-player>`,
    );
    Object.defineProperty(el, "sandboxed", { get: () => true });
    el.sourceType = "youtube";
    expect(el.xapiCountsTowardCompletion()).to.equal(false);
  });
});

describe("video-player playerId getter", () => {
  let el;
  beforeEach(async () => {
    el = await fixture(html`<video-player></video-player>`);
  });

  it("returns id-based playerId when id is set", () => {
    el.id = "my-video";
    expect(el.playerId).to.contain("my-video");
    expect(el.playerId).to.contain("-media");
  });

  it("returns schemaResourceID-based playerId when no id", () => {
    el.id = "";
    expect(el.playerId).to.contain("-media");
  });
});

describe("video-player youtubeId getter", () => {
  let el;
  beforeEach(async () => {
    el = await fixture(html`<video-player></video-player>`);
  });

  it("returns falsy when not youtube type", () => {
    el.sourceType = "";
    expect(!el.youtubeId).to.equal(true);
  });
});

describe("video-player hax hooks", () => {
  let el;
  beforeEach(async () => {
    el = await fixture(html`<video-player></video-player>`);
  });

  it("haxHooks returns expected hooks", () => {
    const hooks = el.haxHooks();
    expect(hooks.postProcessNodeToContent).to.equal(
      "haxpostProcessNodeToContent",
    );
    expect(hooks.inlineContextMenu).to.equal("haxinlineContextMenu");
    expect(hooks.mediaSourceUpdated).to.equal("haxmediaSourceUpdated");
  });

  it("haxinlineContextMenu adds timecode button", () => {
    const ceMenu = { ceButtons: [] };
    el.haxinlineContextMenu(ceMenu);
    expect(ceMenu.ceButtons.length).to.equal(1);
    expect(ceMenu.ceButtons[0].callback).to.equal("haxClickTimeCode");
  });

  it("haxpostProcessNodeToContent cleans empty sources and tracks", () => {
    let content = '<video-player sources="[]" tracks="[]"></video-player>';
    content = el.haxpostProcessNodeToContent(content);
    expect(content).to.not.contain('sources="[]"');
    expect(content).to.not.contain('tracks="[]"');
  });

  it("haxpostProcessNodeToContent cleans empty sources with comma", () => {
    let content = '<video-player sources="[]",></video-player>';
    content = el.haxpostProcessNodeToContent(content);
    expect(content).to.not.contain('sources="[]"');
  });

  it("haxmediaSourceUpdated returns early for missing path", () => {
    expect(el.haxmediaSourceUpdated(null, {})).to.equal(undefined);
  });

  it("haxmediaSourceUpdated returns early for missing store", () => {
    expect(el.haxmediaSourceUpdated("path", null)).to.equal(undefined);
  });

  it("haxmediaSourceUpdated returns early when store lacks _mediaSrcMatches", () => {
    expect(el.haxmediaSourceUpdated("path", {})).to.equal(undefined);
  });
});

describe("video-player haxClickTimeCode", () => {
  let el;
  beforeEach(async () => {
    el = await fixture(html`<video-player></video-player>`);
  });

  it("pauses and returns true", () => {
    let pauseCalled = false;
    el.pause = () => {
      pauseCalled = true;
    };
    // currentTime is a getter-only property, so use defineProperty
    Object.defineProperty(el, "currentTime", {
      get() {
        return 42;
      },
      configurable: true,
    });
    const result = el.haxClickTimeCode({});
    expect(pauseCalled).to.equal(true);
    expect(result).to.equal(true);
  });
});

describe("video-player play/pause/seek delegation", () => {
  let el;
  beforeEach(async () => {
    el = await fixture(html`<video-player></video-player>`);
  });

  it("pause does not throw when no player", () => {
    expect(() => el.pause()).to.not.throw();
  });

  it("play does not throw when no player", () => {
    expect(() => el.play()).to.not.throw();
  });

  it("seek does not throw when no player", () => {
    expect(() => el.seek(30)).to.not.throw();
  });

  it("currentTime returns 0 when no player", () => {
    expect(el.currentTime).to.equal(0);
  });
});

describe("video-player restart", () => {
  let el;
  beforeEach(async () => {
    el = await fixture(html`<video-player></video-player>`);
  });

  it("restart with startTime calls seek and play", () => {
    let seekValue = null;
    let playCalled = false;
    el.startTime = 10;
    el.seek = (t) => {
      seekValue = t;
    };
    el.play = () => {
      playCalled = true;
    };
    el.pause = () => {};
    el.endTimeTest = () => {};
    el.restart();
    expect(seekValue).to.equal(10);
    expect(playCalled).to.equal(true);
  });

  it("restart without startTime seeks to 0", () => {
    let seekValue = null;
    el.startTime = null;
    el.seek = (t) => {
      seekValue = t;
    };
    el.play = () => {};
    el.pause = () => {};
    el.restart();
    expect(seekValue).to.equal(0);
  });

  it("restartEvent with startTime calls seek and endTimeTest", () => {
    let seekValue = null;
    let endTimeCalled = false;
    el.startTime = 15;
    el.seek = (t) => {
      seekValue = t;
    };
    el.endTimeTest = () => {
      endTimeCalled = true;
    };
    el.restartEvent();
    expect(seekValue).to.equal(15);
    expect(endTimeCalled).to.equal(true);
  });

  it("restartEvent without startTime does nothing", () => {
    let seekCalled = false;
    el.startTime = null;
    el.seek = () => {
      seekCalled = true;
    };
    el.restartEvent();
    expect(seekCalled).to.equal(false);
  });
});

describe("video-player playEvent/pauseEvent", () => {
  let el;
  beforeEach(async () => {
    el = await fixture(html`<video-player></video-player>`);
  });

  it("playEvent sets playing from event detail", () => {
    el.playEvent({ detail: { __playing: true } });
    expect(el.playing).to.equal(true);
  });

  it("pauseEvent sets playing from event detail", () => {
    el.playing = true;
    el.pauseEvent({ detail: { __playing: false } });
    expect(el.playing).to.equal(false);
  });

  it("playEvent with startTime seeks on first play", () => {
    let seekValue = null;
    let endTimeCalled = false;
    el.startTime = 10;
    el.seek = (t) => {
      seekValue = t;
    };
    el.endTimeTest = () => {
      endTimeCalled = true;
    };
    el.playEvent({ detail: { __playing: true } });
    expect(seekValue).to.equal(10);
    expect(endTimeCalled).to.equal(true);
    expect(el.__hasPlayed).to.equal(true);
  });

  it("playEvent does not seek on second play", () => {
    let seekCalled = false;
    el.startTime = 10;
    el.__hasPlayed = true;
    el.seek = () => {
      seekCalled = true;
    };
    el.playEvent({ detail: { __playing: true } });
    expect(seekCalled).to.equal(false);
  });
});

describe("video-player setSourceData", () => {
  let el;
  beforeEach(async () => {
    el = await fixture(html`<video-player></video-player>`);
  });

  it("toggles source to trigger update", () => {
    el.source = "https://example.com/video.mp4";
    el.setSourceData();
    expect(el.source).to.equal("https://example.com/video.mp4");
  });
});

describe("video-player audio description preference", () => {
  let el;
  beforeEach(async () => {
    el = await fixture(html`<video-player></video-player>`);
  });

  afterEach(() => {
    globalThis.localStorage.clear();
  });

  it("_loadAudioDescriptionPreference reads the audioDescription setting", () => {
    el.source = "https://example.com/video.mp4";
    el.audioDescriptionSource = "https://example.com/audio.mp3";
    writePreferenceEntry(
      "audioDescription",
      "https://example.com/video.mp4",
      true,
    );
    el._loadAudioDescriptionPreference();
    expect(el.audioDescriptionEnabled).to.equal(true);
  });

  it("moves the old per-video key into the setting and removes it", () => {
    el.source = "https://example.com/video.mp4";
    el.audioDescriptionSource = "https://example.com/audio.mp3";
    globalThis.localStorage.setItem(
      "video-player-ad-https://example.com/video.mp4",
      "true",
    );
    el._loadAudioDescriptionPreference();
    expect(el.audioDescriptionEnabled).to.equal(true);
    expect(
      globalThis.localStorage.getItem(
        "video-player-ad-https://example.com/video.mp4",
      ),
    ).to.equal(null);
  });

  it("_saveAudioDescriptionPreference writes the setting", () => {
    el.source = "https://example.com/video.mp4";
    el.audioDescriptionSource = "https://example.com/audio.mp3";
    el.audioDescriptionEnabled = true;
    el._saveAudioDescriptionPreference();
    expect(
      readPreferenceEntry("audioDescription", "https://example.com/video.mp4"),
    ).to.equal(true);
  });

  it("_saveAudioDescriptionPreference coerces null to false", () => {
    el.source = "https://example.com/video.mp4";
    el.audioDescriptionSource = "https://example.com/audio.mp3";
    el.audioDescriptionEnabled = null;
    el._saveAudioDescriptionPreference();
    expect(
      readPreferenceEntry("audioDescription", "https://example.com/video.mp4"),
    ).to.equal(false);
  });

  it("toggleAudioDescription toggles and saves", () => {
    el.source = "https://example.com/video.mp4";
    el.audioDescriptionSource = "https://example.com/audio.mp3";
    el.audioDescriptionEnabled = false;
    el.toggleAudioDescription();
    expect(el.audioDescriptionEnabled).to.equal(true);
    expect(
      readPreferenceEntry("audioDescription", "https://example.com/video.mp4"),
    ).to.equal(true);
  });

  it("_handleAudioDescriptionToggle sets enabled from event", () => {
    el.source = "https://example.com/video.mp4";
    el.audioDescriptionSource = "https://example.com/audio.mp3";
    el._handleAudioDescriptionToggle({
      detail: { audioDescriptionEnabled: true },
    });
    expect(el.audioDescriptionEnabled).to.equal(true);
  });
});

describe("video-player querySelectorAll SSR stub", () => {
  let el;
  beforeEach(async () => {
    el = await fixture(html`<video-player></video-player>`);
  });

  it("returns empty array", () => {
    const result = el.querySelectorAll("video");
    expect(result).to.deep.equal([]);
  });
});

describe("video-player raw iframe embed policy", () => {
  // issue #3112: the raw iframe path renders third-party embeds which need
  // the origin referrer, and cross-origin isolated pages (COEP+COOP, e.g.
  // `hax serve` dev mode) block cross-origin embed frames unless they opt
  // into credentialless loading; same-origin embeds pass COEP automatically
  let el;
  beforeEach(async () => {
    // this suite checks frame attributes, so Vimeo is allowed first
    HaxConsent.set("vimeo", "allow");
    el = await fixture(html`<video-player></video-player>`);
  });
  afterEach(() => HaxConsent.clearAll());

  const embedFrame = () =>
    el.shadowRoot.querySelector(".responsive-video-container iframe");
  const withCrossOriginIsolated = async (run) => {
    const descriptor = Object.getOwnPropertyDescriptor(
      globalThis,
      "crossOriginIsolated",
    );
    Object.defineProperty(globalThis, "crossOriginIsolated", {
      value: true,
      configurable: true,
      writable: true,
    });
    try {
      await run();
    } finally {
      if (descriptor) {
        Object.defineProperty(globalThis, "crossOriginIsolated", descriptor);
      } else {
        delete globalThis.crossOriginIsolated;
      }
    }
  };
  const renderEmbed = async (sourceType, src) => {
    el.elementVisible = true;
    el.sourceType = sourceType;
    el.sources = [{ src: src }];
    await el.updateComplete;
  };

  it("sends the referrer third-party embed players require", async () => {
    await renderEmbed("vimeo", "https://vimeo.com/123");
    const frame = embedFrame();
    expect(frame).to.exist;
    expect(frame.getAttribute("referrerpolicy")).to.equal(
      "strict-origin-when-cross-origin",
    );
    expect(frame.hasAttribute("credentialless")).to.equal(false);
  });

  it("marks cross-origin embeds credentialless on isolated pages", async () => {
    await withCrossOriginIsolated(async () => {
      await renderEmbed("vimeo", "https://vimeo.com/123");
      const frame = embedFrame();
      expect(frame).to.exist;
      expect(frame.getAttribute("referrerpolicy")).to.equal(
        "strict-origin-when-cross-origin",
      );
      expect(frame.hasAttribute("credentialless")).to.equal(true);
    });
  });

  it("leaves same-origin embeds alone even when isolated", async () => {
    await withCrossOriginIsolated(async () => {
      await renderEmbed("external", "/files/embedded-video-page");
      const frame = embedFrame();
      expect(frame).to.exist;
      expect(frame.getAttribute("referrerpolicy")).to.equal(
        "strict-origin-when-cross-origin",
      );
      expect(frame.hasAttribute("credentialless")).to.equal(false);
    });
  });
});

describe("video-player progressive enhancement", () => {
  it("names the hooks in haxHooks", async () => {
    const el = await fixture(html`<video-player></video-player>`);
    const hooks = el.haxHooks();
    expect(hooks.progressiveEnhancement).to.equal("haxprogressiveEnhancement");
    expect(hooks.editModeChanged).to.equal("haxeditModeChanged");
  });

  it("returns links to the media and tracks, or nothing without a source", async () => {
    const el = await fixture(
      html`<video-player
        source="https://example.com/v.mp4"
        media-title="Sample"
        .tracks=${[{ src: "https://example.com/en.vtt", label: "English" }]}
      ></video-player>`,
    );
    const out = el.haxprogressiveEnhancement(el);
    expect(out).to.contain('href="https://example.com/v.mp4"');
    expect(out).to.contain("Sample");
    expect(out).to.contain("Subtitles (English)");
    const none = await fixture(html`<video-player></video-player>`);
    expect(none.haxprogressiveEnhancement(none)).to.equal("");
  });

  it("removes a saved fallback when editing starts", async () => {
    const el = await fixture(
      html`<video-player source="https://example.com/v.mp4"
        ><div data-prog-fallback>old</div></video-player
      >`,
    );
    el.haxeditModeChanged(true);
    expect(el.querySelector("[data-prog-fallback]")).to.equal(null);
  });
});

describe("video-player audio description storage", () => {
  const getItem = Storage.prototype.getItem;
  const setItem = Storage.prototype.setItem;
  afterEach(() => {
    Storage.prototype.getItem = getItem;
    Storage.prototype.setItem = setItem;
  });

  it("writes the audio description source as a src attribute when enabled", async () => {
    const el = await fixture(
      html`<video-player
        source="https://example.com/v.mp4"
        audio-description-source="https://example.com/ad.mp3"
        audio-description-enabled
      ></video-player>`,
    );
    await el.updateComplete;
    const audio = el.shadowRoot.querySelector("#audio-description");
    expect(audio).to.exist;
    expect(audio.getAttribute("src")).to.equal("https://example.com/ad.mp3");
  });

  it("keeps working when storage is blocked", async () => {
    Storage.prototype.getItem = () => {
      throw new Error("blocked");
    };
    Storage.prototype.setItem = () => {
      throw new Error("blocked");
    };
    const el = await fixture(
      html`<video-player
        source="https://example.com/v.mp4"
        audio-description-source="https://example.com/ad.mp3"
      ></video-player>`,
    );
    await el.updateComplete;
    expect(el.audioDescriptionEnabled).to.equal(false);
    el._saveAudioDescriptionPreference();
  });

  it("reads the remembered preference", async () => {
    writePreferenceEntry("audioDescription", "https://example.com/v.mp4", true);
    const el = await fixture(
      html`<video-player
        source="https://example.com/v.mp4"
        audio-description-source="https://example.com/ad.mp3"
      ></video-player>`,
    );
    await el.updateComplete;
    expect(el.audioDescriptionEnabled).to.equal(true);
  });
});

describe("video-player DDD block header", () => {
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const visiblePlayer = async (template) => {
    const el = await fixture(template);
    el.elementVisible = true;
    await el.updateComplete;
    await sleep(50);
    return el;
  };

  it("lets a11y-media-player draw the header with the title and actions", async () => {
    const el = await visiblePlayer(
      html`<video-player
        source="https://example.com/v.mp4"
        media-title="Course Introduction"
        accent-color="red"
      ></video-player>`,
    );
    // one header only: the player's, inside the same DDD frame
    expect(el.shadowRoot.querySelector(".ddd-block")).to.exist;
    expect(el.shadowRoot.querySelector(".ddd-block-header")).to.equal(null);
    const player = el.shadowRoot.querySelector("a11y-media-player");
    expect(player.getAttribute("exportparts")).to.contain("media-header");
    expect(player.getAttribute("accent-color")).to.equal("red");
    await player.updateComplete;
    const header = player.shadowRoot.querySelector(".ddd-block-header");
    expect(
      header.querySelector(".ddd-block-label").textContent.trim(),
    ).to.equal("Video · interactive");
    expect(
      header.querySelector(".ddd-block-title").textContent.trim(),
    ).to.equal("Course Introduction");
    expect(header.querySelector("#settings-button")).to.exist;
    expect(
      header.querySelector("#settings-button").getAttribute("aria-label"),
    ).to.equal("Settings");
  });

  it("draws the header and transcript search on the surface a theme gives the player", async () => {
    // what a theme sets for a dark player on a light page
    const wrap = await fixture(
      html`<div
        style="color-scheme: light; --video-player-color: rgb(255, 255, 255); --video-player-bg-color: rgb(0, 30, 68);"
      >
        <video-player
          source="https://example.com/v.mp4"
          media-title="Course Introduction"
        ></video-player>
      </div>`,
    );
    const el = wrap.querySelector("video-player");
    el.elementVisible = true;
    await el.updateComplete;
    await sleep(50);
    const player = el.shadowRoot.querySelector("a11y-media-player");
    await player.updateComplete;
    const style = (selector) =>
      globalThis.getComputedStyle(player.shadowRoot.querySelector(selector));
    const ink = "rgb(255, 255, 255)";
    const surface = "rgb(0, 30, 68)";
    expect(style(".ddd-block-header").backgroundColor).to.equal(surface);
    expect(style(".ddd-block-title").color).to.equal(ink);
    expect(style(".ddd-block-label").color).to.equal(ink);
    expect(style("#simplesearch").backgroundColor).to.equal(surface);
    expect(style("#simplesearch").color).to.equal(ink);
    expect(style("#settings").backgroundColor).to.equal(surface);
    expect(style("#settings").color).to.equal(ink);
  });

  it("keeps the header's own light and dark ink when no theme gives a surface", async () => {
    const wrap = await fixture(
      html`<div style="color-scheme: light;">
        <video-player
          source="https://example.com/v.mp4"
          media-title="Course Introduction"
        ></video-player>
      </div>`,
    );
    const el = wrap.querySelector("video-player");
    el.elementVisible = true;
    await el.updateComplete;
    await sleep(50);
    const player = el.shadowRoot.querySelector("a11y-media-player");
    await player.updateComplete;
    const probe = globalThis.document.createElement("span");
    probe.style.color = "var(--ddd-theme-default-nittanyNavy)";
    wrap.appendChild(probe);
    expect(
      globalThis.getComputedStyle(
        player.shadowRoot.querySelector(".ddd-block-title"),
      ).color,
    ).to.equal(globalThis.getComputedStyle(probe).color);
  });

  it("keeps its own header for embeds that are not a11y-media-player", async () => {
    const el = await visiblePlayer(
      html`<video-player
        source="https://vimeo.com/144218562"
        media-title="Embedded"
      ></video-player>`,
    );
    const header = el.shadowRoot.querySelector(".ddd-block-header");
    expect(header).to.exist;
    expect(header.getAttribute("part")).to.contain("frame-header");
    expect(
      header.querySelector(".ddd-block-title").textContent.trim(),
    ).to.equal("Embedded");
  });

  it("keeps its header while the player waits to scroll into view", async () => {
    const el = await fixture(
      html`<video-player
        source="https://example.com/v.mp4"
        media-title="Later"
      ></video-player>`,
    );
    el.elementVisible = false;
    await el.updateComplete;
    expect(el.shadowRoot.querySelector(".video-placeholder")).to.exist;
    expect(
      el.shadowRoot
        .querySelector(".ddd-block-header .ddd-block-title")
        .textContent.trim(),
    ).to.equal("Later");
  });
});

// haxtheweb/issues#3274: in clean-two, page-contents-menu gives a
// video-player without an id one built from its resource, which is generated
// on every load. The player must keep one activity across visits.
describe("video-player activity key across loads", () => {
  const load = async () => {
    const host = await fixture(html`
      <div>
        <page-contents-menu relationship="parent"></page-contents-menu>
        <video-player
          source="https://www.youtube.com/watch?v=LrS7dqokTLE"
        ></video-player>
      </div>
    `);
    const menu = host.querySelector("page-contents-menu");
    menu.hierarchyTags = ["video-player"];
    const vp = host.querySelector("video-player");
    await vp.updateComplete;
    menu.updateMenu();
    return vp;
  };
  it("ignores the id page-contents-menu generated", async () => {
    // one load at a time, like two visits to the page
    const first = await load();
    const firstId = first.id;
    const firstKey = activityKey(first, first.xapiFingerprint());
    first.parentElement.remove();
    const second = await load();
    // the menu gave each load a different generated id
    expect(firstId).to.match(/^video-player[0-9a-f]{32}$/);
    expect(second.id).to.not.equal(firstId);
    expect(activityKey(second, second.xapiFingerprint())).to.equal(firstKey);
    expect(firstKey).to.match(/^video-player-[0-9a-z]+$/);
  });
});

describe("video-player consent for embeds", () => {
  // Vimeo and other hosts load nothing until the visitor allows them
  let el;
  beforeEach(async () => {
    HaxConsent.clearAll();
    el = await fixture(html`<video-player></video-player>`);
    el.elementVisible = true;
    el.sourceType = "vimeo";
    el.sources = [{ src: "https://player.vimeo.com/video/123" }];
    await el.updateComplete;
  });
  afterEach(() => HaxConsent.clearAll());

  const frame = () =>
    el.shadowRoot.querySelector(".responsive-video-container iframe");
  const gate = () =>
    el.shadowRoot.querySelector(".responsive-video-container hax-consent-gate");

  it("shows the Vimeo panel and no frame before consent", () => {
    expect(frame()).to.not.exist;
    expect(gate()).to.exist;
    expect(gate().getAttribute("service")).to.equal("vimeo");
  });

  it("keeps its header and caption around the panel", () => {
    expect(el.shadowRoot.querySelector("#videocaption")).to.exist;
  });

  it("loads the frame once Vimeo is allowed, and asks again when withdrawn", async () => {
    HaxConsent.set("vimeo", "allow");
    await el.updateComplete;
    expect(frame()).to.exist;
    expect(gate()).to.not.exist;
    HaxConsent.set("vimeo", null);
    await el.updateComplete;
    expect(frame()).to.not.exist;
    expect(gate()).to.exist;
  });

  it("leaves YouTube to the a11y-media-player gate", async () => {
    el.sourceType = "youtube";
    el.sources = [{ src: "https://www.youtube.com/watch?v=LrS7dqokTLE" }];
    await el.updateComplete;
    expect(el._consent.consent).to.equal(null);
  });
});

describe("video-player embed sizing", () => {
  // embedded hosts fill the block like YouTube / local media do
  let el;
  beforeEach(async () => {
    HaxConsent.set("vimeo", "allow");
    el = await fixture(html`<video-player></video-player>`);
    el.elementVisible = true;
    el.sourceType = "vimeo";
    el.sources = [{ src: "https://player.vimeo.com/video/123" }];
    await el.updateComplete;
  });
  afterEach(() => HaxConsent.clearAll());

  const frame = () =>
    el.shadowRoot.querySelector(".responsive-video-container iframe");

  it("fills the container width at 16:9 by default", () => {
    const box = el.shadowRoot
      .querySelector(".responsive-video-container")
      .getBoundingClientRect();
    const rect = frame().getBoundingClientRect();
    expect(Math.round(rect.width)).to.equal(Math.round(box.width));
    expect(Math.abs(rect.height - (rect.width * 9) / 16)).to.be.below(2);
  });

  it("puts the frame at the top of the block, with no empty box above it", () => {
    const container = el.shadowRoot.querySelector(
      ".responsive-video-container",
    );
    expect(container.querySelector("webview")).to.not.exist;
    const top = frame().getBoundingClientRect().top;
    expect(Math.abs(top - container.getBoundingClientRect().top)).to.be.below(
      1,
    );
    expect(
      Math.abs(
        container.getBoundingClientRect().height -
          frame().getBoundingClientRect().height,
      ),
    ).to.be.below(1);
  });

  it("keeps an authored pixel width / height as ratio and widest size", async () => {
    el.width = "400";
    el.height = "300px";
    await el.updateComplete;
    expect(el._embedSizeStyle).to.equal(
      "--video-player-embed-ratio: 400 / 300; --video-player-embed-max-width: 400px",
    );
    const rect = frame().getBoundingClientRect();
    expect(rect.width).to.be.at.most(400.5);
    expect(Math.abs(rect.height - (rect.width * 3) / 4)).to.be.below(2);
  });

  it("ignores non-pixel sizes", async () => {
    el.width = "100%";
    el.height = "auto";
    await el.updateComplete;
    expect(el._embedSizeStyle).to.equal("");
  });
});
