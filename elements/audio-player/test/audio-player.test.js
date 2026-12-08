import { fixture, expect, html } from "@open-wc/testing";
import "../audio-player.js";

// HAX schemas ship as JSON next to the element; read one whether the class
// returns the object or the URL of its file
const haxSchema = async (C) => {
  const hp = C.haxProperties;
  return typeof hp === "string" ? (await fetch(hp)).json() : hp;
};

// a real audio file served by the test runner, so no test waits on the network
const localAudio = new URL(
  "../../haxcms-elements/demo/assets/placeholders/sample-audio.mp3",
  import.meta.url,
).href;

describe("audio-player test", function () {
  // this suite runs dozens of sequential a11y audits (boolean/crossorigin/
  // color property sweeps), each awaiting its own axe.run(); under test:all
  // concurrency this reliably exceeds mocha's 2000ms default, and a timed-out
  // test moves on to the next one while axe is still running, which then
  // throws "Axe is already running" on the next shadowDom.to.be.accessible()
  // call. Give the suite real headroom (see training-theme/haxor-slevin).
  this.timeout(10000);
  // a timed-out audit no longer cascades into "Axe is already running": the
  // runner page queues axe.run calls (scripts/test-setup/axe-run-queue.js)
  let element;
  beforeEach(async () => {
    element = await fixture(html`
      <audio-player
        source="${localAudio}"
        media-title="Test Audio"
        accent-color="blue"
      ></audio-player>
    `);
    await element.updateComplete;
  });

  it("basic setup", async () => {
    expect(element).to.exist;
    expect(element.tagName.toLowerCase()).to.equal("audio-player");
  });

  it("passes the a11y audit", async () => {
    await expect(element).shadowDom.to.be.accessible();
  });

  describe("Component structure and inheritance", () => {
    it("should have correct tag name", () => {
      expect(element.constructor.tag).to.equal("audio-player");
    });

    it("should extend VideoPlayer", () => {
      expect(element.constructor).to.equal(
        globalThis.customElements.get("audio-player"),
      );
      expect(element).to.be.instanceOf(
        globalThis.customElements.get("video-player") || Object,
      );
    });

    it("should always return audioOnly as true", () => {
      expect(element.audioOnly).to.equal(true);

      // audioOnly is a getter-only property (no setter), so assigning to it
      // throws a TypeError in strict mode. The getter always returns true.
      expect(() => {
        element.audioOnly = false;
      }).to.throw(TypeError);
      expect(element.audioOnly).to.equal(true);
    });
  });

  describe("Property validation with accessibility", () => {
    let testElement;

    beforeEach(async () => {
      testElement = await fixture(html` <audio-player></audio-player> `);
      await testElement.updateComplete;
    });

    describe("Inherited properties from VideoPlayer", () => {
      it("should handle source property", async () => {
        testElement.source = "https://example.com/audio.mp3";
        await testElement.updateComplete;
        expect(testElement.source).to.equal("https://example.com/audio.mp3");
        await expect(testElement).shadowDom.to.be.accessible();
      });

      it("should handle mediaTitle property", async () => {
        testElement.mediaTitle = "Custom Audio Title";
        await testElement.updateComplete;
        expect(testElement.mediaTitle).to.equal("Custom Audio Title");
        await expect(testElement).shadowDom.to.be.accessible();
      });

      it("should handle accentColor property", async () => {
        testElement.accentColor = "red";
        await testElement.updateComplete;
        expect(testElement.accentColor).to.equal("red");
        await expect(testElement).shadowDom.to.be.accessible();
      });

      it("should handle track property for captions", async () => {
        testElement.track = "https://example.com/captions.vtt";
        await testElement.updateComplete;
        expect(testElement.track).to.equal("https://example.com/captions.vtt");
        await expect(testElement).shadowDom.to.be.accessible();
      });

      it("should handle thumbnailSrc property", async () => {
        testElement.thumbnailSrc = "https://example.com/thumbnail.jpg";
        await testElement.updateComplete;
        expect(testElement.thumbnailSrc).to.equal(
          "https://example.com/thumbnail.jpg",
        );
        await expect(testElement).shadowDom.to.be.accessible();
      });

      // one test per property (instead of 16 audits in a single test) so each
      // audit pair gets its own timeout budget and a failure names the property
      const booleanProps = [
        "learningMode",
        "hideYoutubeLink",
        "linkable",
        "allowBackgroundPlay",
        "darkTranscript",
        "disableInteractive",
        "hideTimestamps",
        "hideTranscript",
      ];
      for (const prop of booleanProps) {
        it(`should handle boolean property ${prop}`, async () => {
          if (
            !testElement.hasOwnProperty(prop) &&
            !(prop in testElement.constructor.properties)
          ) {
            return;
          }
          testElement[prop] = true;
          await testElement.updateComplete;
          expect(testElement[prop]).to.equal(true);
          await expect(testElement).shadowDom.to.be.accessible();

          testElement[prop] = false;
          await testElement.updateComplete;
          expect(testElement[prop]).to.equal(false);
          await expect(testElement).shadowDom.to.be.accessible();
        });
      }

      for (const value of ["", "anonymous", "use-credentials"]) {
        it(`should handle crossorigin property "${value}"`, async () => {
          testElement.crossorigin = value;
          await testElement.updateComplete;
          expect(testElement.crossorigin).to.equal(value);
          await expect(testElement).shadowDom.to.be.accessible();
        });
      }

      it("should handle lang property", async () => {
        testElement.lang = "en-US";
        await testElement.updateComplete;
        expect(testElement.lang).to.equal("en-US");
        await expect(testElement).shadowDom.to.be.accessible();
      });
    });
  });

  describe("Audio-specific functionality", () => {
    it("should initialize as audio-only player", async () => {
      const testElement = await fixture(html`
        <audio-player source="https://example.com/audio.mp3"></audio-player>
      `);
      await testElement.updateComplete;

      expect(testElement.audioOnly).to.be.true;
      await expect(testElement).shadowDom.to.be.accessible();
    });

    it("should handle audio sources correctly", async () => {
      const testElement = await fixture(html`
        <audio-player
          source="${localAudio}"
          media-title="Audio Test"
        ></audio-player>
      `);
      await testElement.updateComplete;

      expect(testElement.source).to.include(".mp3");
      expect(testElement.mediaTitle).to.equal("Audio Test");
      await expect(testElement).shadowDom.to.be.accessible();
    });

    it("should support different audio formats", async () => {
      const audioFormats = [
        "https://example.com/audio.mp3",
        "https://example.com/audio.wav",
        "https://example.com/audio.ogg",
        "https://example.com/audio.m4a",
      ];

      for (const format of audioFormats) {
        const testElement = await fixture(html`
          <audio-player source="${format}"></audio-player>
        `);
        await testElement.updateComplete;

        expect(testElement.source).to.equal(format);
        expect(testElement.audioOnly).to.be.true;
        await expect(testElement).shadowDom.to.be.accessible();
      }
    });
  });

  describe("Accessibility scenarios with audio content", () => {
    it("should remain accessible with captions/transcript", async () => {
      const testElement = await fixture(html`
        <audio-player
          source="https://example.com/audio.mp3"
          track="https://example.com/captions.vtt"
          media-title="Accessible Audio"
        ></audio-player>
      `);
      await testElement.updateComplete;
      await expect(testElement).shadowDom.to.be.accessible();
    });

    it("should remain accessible with learning mode enabled", async () => {
      const testElement = await fixture(html`
        <audio-player
          source="https://example.com/audio.mp3"
          learning-mode
          media-title="Learning Audio"
        ></audio-player>
      `);
      await testElement.updateComplete;
      await expect(testElement).shadowDom.to.be.accessible();
    });

    it("should remain accessible with transcript options", async () => {
      const testElement = await fixture(html`
        <audio-player
          source="https://example.com/audio.mp3"
          dark-transcript
          hide-timestamps
          media-title="Transcript Audio"
        ></audio-player>
      `);
      await testElement.updateComplete;
      await expect(testElement).shadowDom.to.be.accessible();
    });

    it("should remain accessible with interactive features disabled", async () => {
      const testElement = await fixture(html`
        <audio-player
          source="https://example.com/audio.mp3"
          disable-interactive
          hide-transcript
          media-title="Non-interactive Audio"
        ></audio-player>
      `);
      await testElement.updateComplete;
      await expect(testElement).shadowDom.to.be.accessible();
    });
  });

  describe("HAX Properties and Integration", () => {
    it("should have haxProperties defined", async () => {
      expect(await haxSchema(element.constructor)).to.exist;
      expect((await haxSchema(element.constructor)).gizmo).to.exist;
      expect((await haxSchema(element.constructor)).settings).to.exist;
      expect((await haxSchema(element.constructor)).demoSchema).to.exist;
    });

    it("should have proper HAX gizmo configuration for audio", async () => {
      const haxProps = await haxSchema(element.constructor);
      expect(haxProps.gizmo.title).to.equal("Audio");
      expect(haxProps.gizmo.description).to.contain("Accessible");
      expect(haxProps.gizmo.icon).to.equal("hax:waveform");
      expect(haxProps.gizmo.color).to.equal("green");
      expect(haxProps.gizmo.tags).to.include("Media");
      expect(haxProps.gizmo.tags).to.include("mp3");
    });

    it("should handle audio file types correctly", async () => {
      const haxProps = await haxSchema(element.constructor);
      const handles = haxProps.gizmo.handles;

      const audioHandle = handles.find((handle) => handle.type === "audio");
      expect(audioHandle).to.exist;
      expect(audioHandle.type_exclusive).to.be.true;
      expect(audioHandle.source).to.equal("source");
    });

    it("should have proper HAX settings configuration", async () => {
      const haxProps = await haxSchema(element.constructor);
      const configItems = haxProps.settings.configure;

      // Verify source property configuration
      const sourceProp = configItems.find((item) => item.property === "source");
      expect(sourceProp).to.exist;
      expect(sourceProp.inputMethod).to.equal("haxupload");
      expect(sourceProp.noCamera).to.be.true;
      expect(sourceProp.validationType).to.equal("url");

      // Verify mediaTitle property
      const titleProp = configItems.find(
        (item) => item.property === "mediaTitle",
      );
      expect(titleProp).to.exist;
      expect(titleProp.inputMethod).to.equal("textfield");

      // accentColor lives in the advanced panel
      expect(configItems.find((item) => item.property === "accentColor")).to.not
        .exist;
      const colorProp = haxProps.settings.advanced.find(
        (item) => item.property === "accentColor",
      );
      expect(colorProp).to.exist;
      expect(colorProp.inputMethod).to.equal("colorpicker");

      // Verify track property for captions
      const trackProp = configItems.find((item) => item.property === "track");
      expect(trackProp).to.exist;
      expect(trackProp.noVoiceRecord).to.be.true;
    });

    it("should maintain accessibility with HAX demo schema", async () => {
      const demoSchema = (await haxSchema(element.constructor)).demoSchema[0];
      const haxTestElement = await fixture(html`
        <audio-player
          source="${demoSchema.properties.source}"
          media-title="${demoSchema.properties.mediaTitle}"
          crossorigin="${demoSchema.properties.crossorigin}"
        >
        </audio-player>
      `);
      await haxTestElement.updateComplete;
      await expect(haxTestElement).shadowDom.to.be.accessible();
    });
  });

  describe("Edge cases and error handling", () => {
    it("should remain accessible with missing source", async () => {
      const testElement = await fixture(html`
        <audio-player media-title="No Source Audio"></audio-player>
      `);
      await testElement.updateComplete;
      await expect(testElement).shadowDom.to.be.accessible();
    });

    it("should remain accessible with invalid source URL", async () => {
      const testElement = await fixture(html`
        <audio-player
          source="invalid-url"
          media-title="Invalid Source"
        ></audio-player>
      `);
      await testElement.updateComplete;
      await expect(testElement).shadowDom.to.be.accessible();
    });

    it("should handle missing media title gracefully", async () => {
      const testElement = await fixture(html`
        <audio-player source="https://example.com/audio.mp3"></audio-player>
      `);
      await testElement.updateComplete;
      await expect(testElement).shadowDom.to.be.accessible();
    });

    it("should handle malformed caption files", async () => {
      const testElement = await fixture(html`
        <audio-player
          source="https://example.com/audio.mp3"
          track="invalid-caption-url"
          media-title="Malformed Captions"
        ></audio-player>
      `);
      await testElement.updateComplete;
      await expect(testElement).shadowDom.to.be.accessible();
    });

    it("should handle unusual property values", async () => {
      const testElement = await fixture(html`<audio-player></audio-player>`);

      const edgeCaseValues = [
        "   \t\n   ", // whitespace
        "🎵 audio with emoji 🎶", // emoji
        "Very long audio title that might cause layout issues or other display problems",
        "Multi\nline\ntitle", // multiline
        "Title with 'quotes' and \"double quotes\" and special chars: !@#$%^&*()",
      ];

      // Only test mediaTitle with unusual values; setting source to invalid
      // values (whitespace, emoji) causes the underlying a11y-media-player to
      // attempt loading, which hangs in the test environment and exceeds the
      // 2000ms mocha timeout.
      for (const value of edgeCaseValues) {
        testElement.mediaTitle = value;
        await testElement.updateComplete;

        expect(testElement.mediaTitle).to.equal(value);
        await expect(testElement).shadowDom.to.be.accessible();
      }
    });
  });

  describe("Audio playback and controls", () => {
    it("should maintain audioOnly property throughout lifecycle", async () => {
      const testElement = await fixture(html`
        <audio-player source="https://example.com/audio.mp3"></audio-player>
      `);

      // Test during initialization
      expect(testElement.audioOnly).to.be.true;

      // Test after update
      testElement.source = "https://example.com/another-audio.mp3";
      await testElement.updateComplete;
      expect(testElement.audioOnly).to.be.true;

      // Test after property changes
      testElement.mediaTitle = "New Title";
      testElement.accentColor = "purple";
      await testElement.updateComplete;
      expect(testElement.audioOnly).to.be.true;
    });

    it("should handle background playback settings", async () => {
      const testElement = await fixture(html`
        <audio-player
          source="https://example.com/audio.mp3"
          allow-background-play
        ></audio-player>
      `);
      await testElement.updateComplete;

      expect(testElement.allowBackgroundPlay).to.be.true;
      expect(testElement.audioOnly).to.be.true;
      await expect(testElement).shadowDom.to.be.accessible();
    });

    it("should support learning mode restrictions", async () => {
      const testElement = await fixture(html`
        <audio-player
          source="https://example.com/audio.mp3"
          learning-mode
          media-title="Learning Audio"
        ></audio-player>
      `);
      await testElement.updateComplete;

      expect(testElement.learningMode).to.be.true;
      expect(testElement.audioOnly).to.be.true;
      await expect(testElement).shadowDom.to.be.accessible();
    });
  });

  describe("Constructor and inheritance behavior", () => {
    it("should call super() in constructor", () => {
      const testElement = new element.constructor();
      expect(testElement).to.be.instanceOf(element.constructor);
    });

    it("should maintain audioOnly getter behavior", () => {
      const testElement = new element.constructor();

      // Test getter behavior
      expect(testElement.audioOnly).to.be.true;

      // Object.defineProperty with a data descriptor ({ value, writable })
      // creates an own property that shadows the prototype getter. This is
      // standard JS behavior — the getter on the prototype is only invoked
      // when no own property exists. The getter itself always returns true,
      // which is what matters for real usage where the property is never
      // overridden via defineProperty.
      Object.defineProperty(testElement, "audioOnly", {
        value: false,
        writable: true,
      });

      // Own data property shadows the getter
      expect(testElement.audioOnly).to.equal(false);
      // But the prototype getter is unchanged
      expect(
        Object.getOwnPropertyDescriptor(
          Object.getPrototypeOf(testElement),
          "audioOnly",
        ).get.call(testElement),
      ).to.equal(true);
    });
  });

  describe("Customization and theming", () => {
    it("should support custom accent colors", async () => {
      const colors = [
        "red",
        "blue",
        "green",
        "#FF5733",
        "rgb(255, 87, 51)",
        "hsl(9, 100%, 60%)",
      ];

      for (const color of colors) {
        const testElement = await fixture(html`
          <audio-player
            source="https://example.com/audio.mp3"
            accent-color="${color}"
            media-title="Colored Audio"
          ></audio-player>
        `);
        await testElement.updateComplete;

        expect(testElement.accentColor).to.equal(color);
        await expect(testElement).shadowDom.to.be.accessible();
      }
    });

    it("should support transcript customization", async () => {
      const testElement = await fixture(html`
        <audio-player
          source="https://example.com/audio.mp3"
          track="https://example.com/transcript.vtt"
          dark-transcript
          hide-timestamps
          disable-interactive
          media-title="Custom Transcript"
        ></audio-player>
      `);
      await testElement.updateComplete;

      expect(testElement.darkTranscript).to.be.true;
      expect(testElement.hideTimestamps).to.be.true;
      expect(testElement.disableInteractive).to.be.true;
      await expect(testElement).shadowDom.to.be.accessible();
    });
  });
});

describe("audio-player in the DDD player frame", () => {
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const player = async (template) => {
    const el = await fixture(template);
    el.elementVisible = true;
    await el.updateComplete;
    await sleep(100);
    const inner = el.shadowRoot.querySelector("a11y-media-player");
    await inner.updateComplete;
    return inner;
  };

  it("labels the header as audio and has no screen without a thumbnail", async () => {
    const inner = await player(
      html`<audio-player
        source="${localAudio}"
        media-title="Test Audio"
      ></audio-player>`,
    );
    expect(inner.audioOnly).to.equal(true);
    // an unset thumbnail reaches the player as an empty attribute
    expect(inner.audioNoThumb).to.equal(true);
    expect(
      inner.shadowRoot.querySelector(".ddd-block-label").textContent.trim(),
    ).to.equal("Audio · interactive");
    expect(
      inner.shadowRoot
        .querySelector(".ddd-block-chip simple-icon-lite")
        .getAttribute("icon"),
    ).to.equal("hax:waveform");
    // no picture: no fullscreen, transcript always below
    expect(
      inner.shadowRoot.querySelector("#header-fullscreen").hidden,
    ).to.equal(true);
    expect(inner.fullFlex).to.equal(false);
    // play stays in the control bar
    const play = inner.shadowRoot.querySelector(
      '#controls a11y-media-button[icon="av:play-arrow"]',
    );
    expect(play).to.exist;
  });

  it("shows a thumbnail in a picture frame when one is given", async () => {
    const inner = await player(
      html`<audio-player
        source="${localAudio}"
        media-title="Test Audio"
        thumbnail-src="data:image/gif;base64,R0lGODlhAQABAAAAADs="
      ></audio-player>`,
    );
    expect(inner.audioNoThumb).to.equal(false);
    expect(inner.playerStyle).to.contain("padding-top:");
    expect(inner.playerStyle).to.contain("background-image");
    const box = inner.shadowRoot
      .querySelector("#player")
      .getBoundingClientRect();
    expect(box.height).to.be.above(0);
  });
});

describe("audio-player HAX settings", () => {
  it("does not offer text alignment (same player as video-player)", async () => {
    const props = await haxSchema(
      globalThis.customElements.get("audio-player"),
    );
    expect(props.designSystem.textAlign).to.equal(false);
  });

  it("a new caption file (track) shows right away", async () => {
    const vtt = (text) =>
      "data:text/vtt;charset=utf-8," +
      encodeURIComponent(
        `WEBVTT\n\n00:00:00.000 --> 00:00:01.000\n${text} one\n\n00:00:01.000 --> 00:00:02.000\n${text} two\n`,
      );
    const el = await fixture(
      html`<audio-player
        source="${localAudio}"
        media-title="Test Audio"
        track="${vtt("Kilo")}"
      ></audio-player>`,
    );
    el.elementVisible = true;
    await el.updateComplete;
    const inner = () => el.shadowRoot.querySelector("a11y-media-player");
    const texts = () =>
      Array.from(
        inner().shadowRoot.querySelectorAll("a11y-media-transcript-cue"),
      ).map((c) => c.textContent.trim());
    const wait = async (fn) => {
      for (let i = 0; i < 80 && !fn(); i++) {
        await new Promise((r) => setTimeout(r, 50));
      }
      return fn();
    };
    expect(await wait(() => inner() && texts().includes("Kilo one"))).to.equal(
      true,
    );
    el.track = vtt("Lima");
    await el.updateComplete;
    expect(
      await wait(() => texts().join("|") === "Lima one|Lima two"),
    ).to.equal(true);
  });
});
