import { fixture, expect, html, waitUntil } from "@open-wc/testing";
import { setViewport } from "@web/test-runner-commands";
import { store } from "../lib/core/haxcms-site-store.js";
import {
  READING_DEFAULTS,
  READING_INK,
  TEXTURE_STRENGTH_MAX,
  contrastRatio,
  dimLimits,
  readingStyle,
  readingSettings,
  textureFor,
} from "../lib/core/utils/HAXCMSReadingSettingsMixin.js";
import {
  readPreference,
  writePreference,
  clearPreference,
} from "@haxtheweb/utils/lib/user-preferences.js";
import {
  HIGHLIGHT_BLOCK,
  HIGHLIGHT_BOLD,
  HIGHLIGHT_WORD,
  ReadAloud,
  blockIndexAt,
  blockRange,
  boldLength,
  canHighlight,
  canSpeak,
  markWordStarts,
  mediaName,
  proseTextNodes,
  readAloudBlocks,
  voicesFor,
  whenMediaEnds,
  wordStarts,
} from "../lib/core/utils/reading-aids.js";
import "@haxtheweb/clean-one/clean-one.js";
import { HAL9000Instance } from "@haxtheweb/hal-9000/hal-9000.js";
import {
  voiceCommands,
  wakePhrase,
} from "@haxtheweb/voice-commands/lib/voice-command-registry.js";
import "@haxtheweb/learn-two-theme/learn-two-theme.js";

// other themes left on the page by earlier tests repeat these landmarks
const OTHER_THEMES = [
  "landmark-no-duplicate-banner",
  "landmark-no-duplicate-contentinfo",
  "landmark-no-duplicate-main",
  "landmark-unique",
];
const KEYS = Object.keys(READING_DEFAULTS).map((k) => `reading.${k}`);
const forget = () => KEYS.forEach((k) => clearPreference(k));
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);

describe("HAXCMSReadingSettingsMixin", () => {
  const savedDark = store.darkMode;
  beforeEach(() => {
    forget();
    store.darkMode = false;
  });
  after(() => {
    forget();
    store.darkMode = savedDark;
  });

  it("every default is the theme's own look", () => {
    const { vars, attrs } = readingStyle({ ...READING_DEFAULTS });
    expect(Object.values(vars).filter(Boolean)).to.deep.equal([]);
    expect(Object.values(attrs).filter(Boolean)).to.deep.equal([]);
  });

  it("reads the shared settings; with no page picked, the site's dark mode", () => {
    writePreference("reading.width", "wide");
    expect(readingSettings().page).to.equal("light");
    store.darkMode = true;
    expect(readingSettings().page).to.equal("dark");
    // a page the reader picked stays theirs, whatever the dark mode
    writePreference("reading.page", "sepia");
    expect(readingSettings().page).to.equal("sepia");
    expect(readingSettings().width).to.equal("wide");
  });

  it("clean-one's menu, the space below the page and My Learning take Sepia (#3542 I1)", async () => {
    const el = await fixture(html`<clean-one></clean-one>`);
    el.setReadingSetting("page", "sepia");
    // the button loads after the page's content
    await customElements.whenDefined("my-learning-button");
    await el.updateComplete;
    const bg = (node) => globalThis.getComputedStyle(node).backgroundColor;
    const hex = (h) =>
      `rgb(${rgb(h)
        .map((v) => Math.round(v * 255))
        .join(", ")})`;
    const sepia = hex(READING_INK.sepia.page);
    expect(bg(el)).to.equal(sepia);
    expect(bg(el.shadowRoot.querySelector(".menu-outline"))).to.equal(sepia);
    const pill = el.shadowRoot.querySelector("my-learning-button");
    await pill.updateComplete;
    expect(bg(pill.shadowRoot.querySelector("#button"))).to.equal(
      hex(READING_INK.sepia.surfaces[0]),
    );
    // and back to the theme's own look
    el.setReadingSetting("page", "light");
    await el.updateComplete;
    expect(bg(el.shadowRoot.querySelector(".menu-outline"))).to.not.equal(
      sepia,
    );
  });

  it("a page colour never changes the site's dark mode (#3542 I2)", async () => {
    const el = await fixture(html`<clean-one></clean-one>`);
    el.setReadingSetting("page", "dark");
    expect(store.darkMode).to.equal(false);
    expect(readPreference("reading.page")).to.equal("dark");
    expect(el.getAttribute("reading-page")).to.equal("dark");
    el.setReadingSetting("page", "sepia");
    expect(store.darkMode).to.equal(false);
    expect(el.getAttribute("reading-page")).to.equal("sepia");
    // Light in a dark site is the reader's light page
    store.darkMode = true;
    el.setReadingSetting("page", "light");
    expect(store.darkMode).to.equal(true);
    expect(el.getAttribute("reading-page")).to.equal("light");
    // and the one the site's dark mode draws is the theme's own look
    el.setReadingSetting("page", "dark");
    expect(store.darkMode).to.equal(true);
    expect(readPreference("reading.page", null)).to.equal(null);
    expect(el.hasAttribute("reading-page")).to.equal(false);
  });

  it("every page's text, muted text and links keep AA at full dimming", () => {
    Object.keys(READING_INK).forEach((page) => {
      const ink = READING_INK[page];
      [false, true].forEach((texture) => {
        const strength = texture ? TEXTURE_STRENGTH_MAX[page] : 1;
        const limits = dimLimits(page, texture, strength);
        ["text", "muted", "link"].forEach((role) => {
          // mixed toward the page by the limit (approximated in sRGB here;
          // the limit itself is found in oklab, as color-mix does)
          const d = limits[role];
          expect(d, `${page} ${role}`).to.be.within(0, 1);
          const mixed = rgb(ink[role]).map(
            (v, i) => v * (1 - d) + rgb(ink.page)[i] * d,
          );
          expect(
            contrastRatio(mixed, rgb(ink.page)),
            `${page} ${role} texture ${texture}`,
          ).to.be.at.least(4.4);
        });
      });
    });
  });

  it("dimming and texture tune the page's own colours", () => {
    const { vars, attrs } = readingStyle({
      ...READING_DEFAULTS,
      dim: 0.5,
      texture: true,
    });
    expect(attrs["reading-page"]).to.equal("light");
    expect(vars["--haxcms-reading-dim"]).to.match(/%$/);
    expect(vars["--haxcms-reading-texture"]).to.equal(textureFor("light", 1));
    expect(textureFor("dark", 5)).to.equal(textureFor("dark", 1));
  });

  it("clean-one offers Text settings and applies a choice", async () => {
    const el = await fixture(html`<clean-one></clean-one>`);
    await el.updateComplete;
    const btn = el.shadowRoot.querySelector("#readingsettingsbtn");
    expect(btn).to.exist;
    expect(btn.getAttribute("aria-expanded")).to.equal("false");
    // Aa is all that shows; its name says what it is for, and a tooltip
    // below it (not beside it, over the next button) says it on hover
    const tip = el.shadowRoot.querySelector(
      'simple-tooltip[for="readingsettingsbtn"]',
    );
    expect(tip).to.exist;
    expect(tip.getAttribute("position")).to.equal("bottom");
    expect(tip.textContent.trim()).to.equal("Reading preferences");
    expect(btn.querySelector(".reading-aa").textContent).to.equal("Aa");
    expect(btn.querySelector(".reading-btn-label").textContent).to.equal(
      "Reading preferences",
    );
    const label = btn.querySelector(".reading-btn-label");
    expect(label.getBoundingClientRect().width).to.be.at.most(1);
    await el.ReadingSettingsOpen();
    expect(btn.getAttribute("aria-expanded")).to.equal("true");
    const panel = el.shadowRoot.querySelector("#readingsettings");
    // every option from the reader: size, typeface, width, spacing, page,
    // dimming, texture
    // (and read aloud's speed, where the browser can speak)
    expect(panel.querySelectorAll(".reading-seg").length).to.equal(
      canSpeak() ? 6 : 5,
    );
    expect(panel.querySelector("#reading-dim")).to.exist;
    expect(panel.querySelector(".reading-switch")).to.exist;
    panel.querySelector(".reading-switch").click();
    await el.updateComplete;
    expect(readPreference("reading.texture")).to.equal(true);
    expect(panel.querySelector("#reading-texture-strength")).to.exist;
    expect(el.getAttribute("reading-page")).to.equal("light");
    const page = el.shadowRoot.querySelector(".haxcms-reading-page");
    expect(globalThis.getComputedStyle(page).backgroundImage).to.contain(
      "data:image/svg+xml",
    );
    await expect(el).shadowDom.to.be.accessible();
    el.ReadingSettingsClose();
  });

  it("the panel fits a phone and every control is reachable", async () => {
    await setViewport({ width: 360, height: 640 });
    try {
      const el = await fixture(html`<learn-two-theme></learn-two-theme>`);
      await el.updateComplete;
      await el.ReadingSettingsOpen();
      const panel = el.shadowRoot.querySelector("#readingsettings");
      const box = panel.getBoundingClientRect();
      expect(box.left).to.be.at.least(0);
      expect(box.right).to.be.at.most(360);
      const buttons = panel.querySelectorAll(".reading-seg button");
      buttons.forEach((b) => {
        const r = b.getBoundingClientRect();
        expect(r.height, b.textContent).to.be.at.least(24);
      });
      await expect(el).shadowDom.to.be.accessible();
      el.ReadingSettingsClose();
    } finally {
      await setViewport({ width: 1280, height: 800 });
    }
  });

  it("stays readable on every page colour, dimmed and textured", async () => {
    for (const page of ["paper", "sepia", "dark"]) {
      const el = await fixture(
        html`<clean-one
          ><p>Reading text with <a href="#x">a link</a> in it.</p></clean-one
        >`,
      );
      el.setReadingSetting("page", page);
      el.setReadingSetting("texture", true);
      el.setReadingSetting("dim", 1);
      await el.updateComplete;
      await el.ReadingSettingsOpen();
      expect(el.getAttribute("reading-page")).to.equal(page);
      // the content's contrast on the page colour; other themes left on the
      // page by earlier tests repeat the landmarks, which is not this test
      await expect(el).to.be.accessible({ ignoredRules: OTHER_THEMES });
      await expect(el).shadowDom.to.be.accessible({
        ignoredRules: OTHER_THEMES,
      });
      el.ReadingSettingsClose();
      forget();
      store.darkMode = false;
    }
  });

  it("clean-one's phone tray opens its own panel", async () => {
    const el = await fixture(html`<clean-one></clean-one>`);
    await el.ReadingSettingsOpen("tray");
    const tray = el.shadowRoot.querySelector("#readingsettings-tray");
    expect(tray.hasAttribute("data-open")).to.equal(true);
    expect(
      el.shadowRoot
        .querySelector("#readingsettingsbtn-tray")
        .getAttribute("aria-expanded"),
    ).to.equal("true");
    // the top bar's stays shut
    expect(
      el.shadowRoot.querySelector("#readingsettings").hasAttribute("data-open"),
    ).to.equal(false);
    el.ReadingSettingsClose();
  });

  it("arrow keys leave fields and sliders alone", async () => {
    const el = await fixture(html`<clean-one></clean-one>`);
    await el.ReadingSettingsOpen();
    const range = el.shadowRoot.querySelector("#reading-dim");
    const e = new KeyboardEvent("keydown", {
      key: "ArrowRight",
      bubbles: true,
      composed: true,
      cancelable: true,
    });
    range.dispatchEvent(e);
    expect(e.defaultPrevented).to.equal(false);
    el.ReadingSettingsClose();
  });

  describe("ways to read", () => {
    const content = () =>
      fixture(
        html`<div>
          <h2>Reading faster</h2>
          <p>Bold starts lead the eye <code>const x</code> along.</p>
          <ul>
            <li>One item</li>
            <li><p>Nested paragraph</p></li>
          </ul>
          <p lang="zh">中文没有空格</p>
          <p hidden>Hidden text</p>
        </div>`,
      );

    it("bolds a little under half of each word, one letter for short ones", () => {
      expect([1, 2, 3, 4, 5, 10].map(boldLength)).to.deep.equal([
        1, 1, 1, 2, 3, 5,
      ]);
    });

    it("finds word starts in prose only: not code, not hidden, not unspaced scripts", async () => {
      const el = await content();
      const nodes = proseTextNodes([el]);
      const text = nodes.map((n) => n.data).join(" ");
      expect(text).to.not.contain("const x");
      expect(text).to.not.contain("Hidden");
      const words = wordStarts(nodes).map(([n, a, b]) => n.data.slice(a, b));
      expect(words.slice(0, 3)).to.deep.equal(["Read", "fas", "Bo"]);
      expect(words.join("")).to.not.match(/[中文]/);
    });

    it("marks word starts without changing the content", async function () {
      if (!canHighlight()) {
        this.skip();
      }
      const el = await content();
      const before = el.innerHTML;
      markWordStarts([el]);
      expect(CSS.highlights.has(HIGHLIGHT_BOLD)).to.equal(true);
      expect(CSS.highlights.get(HIGHLIGHT_BOLD).size).to.be.above(5);
      expect(el.innerHTML).to.equal(before);
      markWordStarts([]);
      expect(CSS.highlights.has(HIGHLIGHT_BOLD)).to.equal(false);
    });

    it("reads leaf blocks in order and finds a word in them again", async () => {
      const el = await content();
      const blocks = readAloudBlocks([el]);
      expect(blocks.map((b) => b.el.tagName)).to.deep.equal([
        "H2",
        "P",
        "LI",
        "P",
        "P",
      ]);
      expect(blocks[1].text).to.not.contain("const");
      // "lead" in "Bold starts lead the eye "
      const at = blocks[1].text.indexOf("lead");
      expect(blockRange(blocks[1], at, at + 4).toString()).to.equal("lead");
      // the whole piece is underlined, code and all; only its prose is spoken
      const whole = blockRange(blocks[1]).toString();
      expect(whole.startsWith("Bold starts")).to.equal(true);
      expect(whole.endsWith("along.")).to.equal(true);
    });

    it("reads aloud piece by piece, marking the word, and stops clean", async function () {
      if (!canSpeak()) {
        this.skip();
      }
      const el = await content();
      const spoken = [];
      const states = [];
      const synth = globalThis.speechSynthesis;
      // a voice that answers at once: start, one word, end
      synth.speak = (u) => {
        spoken.push(u);
        Promise.resolve().then(() => {
          u.onstart && u.onstart();
          u.onboundary && u.onboundary({ name: "word", charIndex: 0 });
          if (spoken.length < 2) {
            u.onend && u.onend();
          }
        });
      };
      try {
        const reader = new ReadAloud((s) => states.push(s));
        reader.start(readAloudBlocks([el]), 1.25);
        await waitUntil(() => spoken.length === 2);
        expect(spoken[0].text).to.equal("Reading faster");
        expect(spoken[0].rate).to.equal(1.25);
        if (canHighlight()) {
          await waitUntil(
            () =>
              CSS.highlights.has(HIGHLIGHT_WORD) &&
              [...CSS.highlights.get(HIGHLIGHT_WORD)][0].toString() === "Bold",
          );
        }
        reader.stop();
        expect(states).to.deep.equal(["playing", "idle"]);
        if (canHighlight()) {
          expect(CSS.highlights.has(HIGHLIGHT_BLOCK)).to.equal(false);
          expect(CSS.highlights.has(HIGHLIGHT_WORD)).to.equal(false);
        }
      } finally {
        delete synth.speak;
      }
    });

    it("a new speed or voice carries on from the word being read, not the top (haxtheweb/issues#3532)", async function () {
      if (!canSpeak()) {
        this.skip();
      }
      const el = await fixture(
        html`<div><p>One two three four five six seven.</p></div>`,
      );
      const spoken = [];
      const synth = globalThis.speechSynthesis;
      const text = "One two three four five six seven.";
      // a voice that starts, reaches "four" and keeps talking
      synth.speak = (u) => {
        spoken.push(u);
        Promise.resolve().then(() => {
          u.onstart && u.onstart();
          if (spoken.length === 1) {
            u.onboundary &&
              u.onboundary({ name: "word", charIndex: text.indexOf("four") });
          }
        });
      };
      try {
        const reader = new ReadAloud();
        reader.start(readAloudBlocks([el]), 1);
        await waitUntil(() => reader._at === text.indexOf("four"));
        reader.setRate(1.5);
        expect(spoken.length).to.equal(2);
        expect(spoken[1].text).to.equal("four five six seven.");
        expect(spoken[1].rate).to.equal(1.5);
        // paused: the new voice waits for resume, then carries on there too
        reader.pause();
        reader.setVoice(null);
        expect(spoken.length).to.equal(2);
        reader.resume();
        expect(reader.state).to.equal("playing");
        expect(spoken[2].text).to.equal("four five six seven.");
        // the next piece, or a jump, starts at its top again
        reader.jumpTo(0);
        expect(spoken[3].text).to.equal(text);
        reader.stop();
      } finally {
        delete synth.speak;
      }
    });

    it("the panel offers bold word starts and read aloud, off in edit mode", async () => {
      const el = await fixture(
        html`<clean-one><p>Some page text to read.</p></clean-one>`,
      );
      await el.updateComplete;
      await el.ReadingSettingsOpen();
      const panel = el.shadowRoot.querySelector("#readingsettings");
      const ways = panel.querySelector(".reading-ways");
      expect(ways).to.exist;
      if (canSpeak()) {
        expect(
          panel.querySelector('[data-testid="reading-settings-aloud-play"]'),
        ).to.exist;
      }
      if (canHighlight()) {
        panel.querySelector('[data-testid="reading-settings-bold"]').click();
        await el.updateComplete;
        expect(readPreference("reading.bionic")).to.equal(true);
        await waitUntil(() => CSS.highlights.has(HIGHLIGHT_BOLD));
        const saved = store.editMode;
        store.editMode = true;
        try {
          await waitUntil(() => !CSS.highlights.has(HIGHLIGHT_BOLD));
        } finally {
          store.editMode = saved;
        }
      }
      await expect(el).shadowDom.to.be.accessible();
      el.ReadingSettingsClose();
      clearPreference("reading.bionic");
      markWordStarts([]);
    });
  });

  describe("read aloud: a voice, reading from here, videos and audio", () => {
    const say = { video: "Video: {name}", audio: "Audio: {name}" };
    const page = () =>
      fixture(
        html`<div>
          <p>First paragraph.</p>
          <video controls width="160" height="90" title="Pyramids tour"></video>
          <p>Second <b>paragraph</b> here.</p>
          <audio controls title="Nile sounds"></audio>
          <p>Third paragraph.</p>
        </div>`,
      );
    // a voice that starts each piece at once and never ends it
    const quietVoice = (spoken) => {
      globalThis.speechSynthesis.speak = (u) => {
        spoken.push(u);
        Promise.resolve().then(() => u.onstart && u.onstart());
      };
    };

    it("names videos and audio among the paragraphs, in page order", async () => {
      const el = await page();
      const blocks = readAloudBlocks([el], say);
      expect(blocks.map((b) => b.text)).to.deep.equal([
        "First paragraph.",
        "Video: Pyramids tour",
        "Second paragraph here.",
        "Audio: Nile sounds",
        "Third paragraph.",
      ]);
      expect(blocks[1].media).to.equal(true);
      expect(blockRange(blocks[1])).to.equal(null);
      // without the announcements, media isn't read at all
      expect(readAloudBlocks([el]).length).to.equal(3);
    });

    it("starts from the piece holding a place in the page", async () => {
      const el = await page();
      const blocks = readAloudBlocks([el], say);
      const bold = el.querySelector("b").firstChild;
      expect(blockIndexAt(blocks, bold)).to.equal(2);
      expect(blockIndexAt(blocks, null)).to.equal(0);
      expect(blockIndexAt(blocks, el.querySelector("audio"))).to.equal(3);
    });

    it("offers the voices for the page's language, or all when none match", () => {
      const voices = [
        { name: "A", lang: "en-US", voiceURI: "a" },
        { name: "B", lang: "en_GB", voiceURI: "b" },
        { name: "C", lang: "fr-FR", voiceURI: "c" },
      ];
      expect(voicesFor(voices, "en").map((v) => v.name)).to.deep.equal([
        "A",
        "B",
      ]);
      expect(voicesFor(voices, "de").length).to.equal(3);
      expect(voicesFor(voices, "").length).to.equal(3);
    });

    it("uses the chosen voice only for text in its language, and jumps", async function () {
      if (!canSpeak()) {
        this.skip();
      }
      const el = await fixture(
        html`<div>
          <p>English one.</p>
          <p lang="fr">Bonjour.</p>
          <p>English two.</p>
        </div>`,
      );
      const spoken = [];
      quietVoice(spoken);
      try {
        const reader = new ReadAloud();
        const voice = globalThis.speechSynthesis
          .getVoices()
          .find((v) => /^en/i.test(v.lang));
        reader.start(readAloudBlocks([el]), 1, 1, voice || null);
        await waitUntil(() => spoken.length === 1);
        expect(spoken[0].text).to.equal("Bonjour.");
        expect(spoken[0].voice).to.equal(null);
        reader.jumpTo(2);
        await waitUntil(() => spoken.length === 2);
        expect(spoken[1].text).to.equal("English two.");
        if (voice) {
          expect(spoken[1].voice).to.equal(voice);
        }
        expect(reader.index).to.equal(2);
        reader.stop();
        expect(reader.index).to.equal(-1);
      } finally {
        delete globalThis.speechSynthesis.speak;
      }
    });

    it("the theme starts at the selection and a click on a paragraph jumps there", async function () {
      if (!canSpeak()) {
        this.skip();
      }
      const el = await fixture(
        html`<clean-one
          ><p>One.</p>
          <p>Two <a href="#x">a link</a>.</p>
          <p>Three.</p></clean-one
        >`,
      );
      await el.updateComplete;
      const spoken = [];
      quietVoice(spoken);
      try {
        const ps = el.querySelectorAll("p");
        const range = document.createRange();
        range.selectNodeContents(ps[1]);
        const sel = getSelection();
        sel.removeAllRanges();
        sel.addRange(range);
        el.readAloudStart();
        await waitUntil(() => spoken.length === 1);
        expect(spoken[0].text).to.equal("Two a link.");
        sel.removeAllRanges();
        // a link keeps its own click
        el.querySelector("a").addEventListener("click", (e) =>
          e.preventDefault(),
        );
        el.querySelector("a").click();
        expect(spoken.length).to.equal(1);
        ps[2].click();
        await waitUntil(() => spoken.length === 2);
        expect(spoken[1].text).to.equal("Three.");
        el.readAloudStop();
        // not reading: a click does nothing
        ps[0].click();
        expect(spoken.length).to.equal(2);
      } finally {
        delete globalThis.speechSynthesis.speak;
      }
    });

    it("stops at a video or audio until it's played or skipped", async function () {
      if (!canSpeak()) {
        this.skip();
      }
      const el = await page();
      const spoken = [];
      // a voice that finishes every piece at once
      globalThis.speechSynthesis.speak = (u) => {
        spoken.push(u);
        Promise.resolve().then(() => {
          u.onstart && u.onstart();
          u.onend && u.onend();
        });
      };
      try {
        const states = [];
        const reader = new ReadAloud((st) => states.push(st));
        reader.start(readAloudBlocks([el], say));
        await waitUntil(() => reader.state === "media");
        expect(spoken.map((u) => u.text)).to.deep.equal([
          "First paragraph.",
          "Video: Pyramids tour",
        ]);
        expect(reader.media).to.equal(el.querySelector("video"));
        // skipping reads on to the next stop: the audio
        reader.carryOn();
        await waitUntil(() => spoken.length === 4 && reader.state === "media");
        expect(spoken[2].text).to.equal("Second paragraph here.");
        expect(reader.media).to.equal(el.querySelector("audio"));
        // playing it waits for it to end, then carries on
        const audio = el.querySelector("audio");
        audio.play = () => Promise.resolve();
        expect(reader.playMedia()).to.equal(true);
        expect(reader.state).to.equal("watching");
        audio.dispatchEvent(new Event("ended"));
        await waitUntil(() => spoken.length === 5);
        expect(spoken[4].text).to.equal("Third paragraph.");
        await waitUntil(() => reader.state === "idle");
        expect(states).to.include.members(["media", "watching", "playing"]);
      } finally {
        delete globalThis.speechSynthesis.speak;
      }
    });

    it("names a clip by its title, never its link", async () => {
      const el = await fixture(
        html`<div>
          <video-player
            media-title="Pyramids tour"
            source="https://example.com/pyramids.mp4"
            ><a href="https://example.com/pyramids.mp4"
              >https://example.com/pyramids.mp4</a
            ></video-player
          >
          <video-player title="https://example.com/v.mp4"
            ><span>x</span></video-player
          >
          <figure>
            <video controls width="160" height="90"></video>
            <figcaption>Nile at dawn</figcaption>
          </figure>
          <p>After.</p>
        </div>`,
      );
      const [titled, linked] = el.querySelectorAll("video-player");
      expect(mediaName(titled)).to.equal("Pyramids tour");
      expect(mediaName(linked)).to.equal("");
      expect(mediaName(el.querySelector("video"))).to.equal("Nile at dawn");
      // the player's own insides are never read as prose
      expect(readAloudBlocks([el], say).map((b) => b.text)).to.deep.equal([
        "Video: Pyramids tour",
        "Video",
        "Video: Nile at dawn",
        "Nile at dawn",
        "After.",
      ]);
    });

    it("keeps words apart across a line break or a block (#3542 I3)", async () => {
      const el = await fixture(
        html`<div>
          <p><strong>Topic of the Week:</strong><br />Is it <em>on</em>?</p>
          <span
            ><div>Week</div>
            <div>Is here</div></span
          >
        </div>`,
      );
      const blocks = readAloudBlocks([el]);
      expect(blocks.map((b) => b.text)).to.deep.equal([
        "Topic of the Week: Is it on?",
      ]);
      const loose = readAloudBlocks([el.querySelector("span")]);
      expect(loose.map((b) => b.text)).to.deep.equal(["Week. Is here"]);
      // a word after the break still maps back to its own text
      const at = blocks[0].text.indexOf("Is");
      expect(blockRange(blocks[0], at, at + 2).toString()).to.equal("Is");
    });

    it("hears a player's end from inside its shadow, YouTube included", async () => {
      const host = await fixture(html`<div></div>`);
      const inner = host.attachShadow({ mode: "open" });
      const player = globalThis.document.createElement("span");
      inner.appendChild(player);
      let ended = 0;
      const stop = whenMediaEnds(host, () => ended++);
      player.dispatchEvent(
        new CustomEvent("a11y-player-ended", { bubbles: true, composed: true }),
      );
      player.dispatchEvent(
        new CustomEvent("a11y-player-ended", { bubbles: true, composed: true }),
      );
      expect(ended).to.equal(1);
      stop();
      // a playlist carries on by choice, not at each item's end
      const list = globalThis.document.createElement("media-playlist");
      whenMediaEnds(list, () => ended++);
      list.dispatchEvent(new CustomEvent("a11y-player-ended"));
      expect(ended).to.equal(1);
    });

    it("goes back, goes on, and pauses a clip to wait at it", async function () {
      if (!canSpeak()) {
        this.skip();
      }
      const el = await page();
      const spoken = [];
      quietVoice(spoken);
      try {
        const pieces = [];
        const reader = new ReadAloud(
          () => {},
          (i) => pieces.push(i),
        );
        reader.start(readAloudBlocks([el], say));
        await waitUntil(() => spoken.length === 1);
        reader.next();
        await waitUntil(() => spoken.length === 2);
        expect(spoken[1].text).to.equal("Video: Pyramids tour");
        reader.previous();
        await waitUntil(() => spoken.length === 3);
        expect(spoken[2].text).to.equal("First paragraph.");
        // at the first piece, back starts it again
        reader.previous();
        await waitUntil(() => spoken.length === 4);
        expect(spoken[3].text).to.equal("First paragraph.");
        expect(pieces).to.deep.equal([0, 1, 0, 0]);
        // watching a clip: pause it and wait there; next goes past it
        const video = el.querySelector("video");
        let paused = 0;
        video.play = () => Promise.resolve();
        video.pause = () => paused++;
        reader.jumpTo(1);
        await waitUntil(() => spoken.length === 5);
        spoken[4].onend();
        expect(reader.state).to.equal("media");
        reader.playMedia();
        reader.holdMedia();
        expect(reader.state).to.equal("media");
        expect(paused).to.equal(1);
        reader.playMedia();
        reader.next();
        expect(paused).to.equal(2);
        await waitUntil(() => spoken.length === 6);
        expect(spoken[5].text).to.equal("Second paragraph here.");
        // past the last piece, reading stops
        reader.jumpTo(4);
        reader.next();
        expect(reader.state).to.equal("idle");
        expect(pieces[pieces.length - 1]).to.equal(-1);
      } finally {
        delete globalThis.speechSynthesis.speak;
      }
    });

    it("the theme shows a bar along the bottom, with Play it focused at a clip", async function () {
      if (!canSpeak()) {
        this.skip();
      }
      const el = await fixture(
        html`<clean-one
          ><p>Before.</p>
          <video controls width="160" height="90" title="Nile at dawn"></video>
          <p>After.</p></clean-one
        >`,
      );
      await el.updateComplete;
      const padded = globalThis.document.body.style.paddingBlockEnd;
      globalThis.speechSynthesis.speak = (u) => {
        Promise.resolve().then(() => {
          u.onstart && u.onstart();
          u.onend && u.onend();
        });
      };
      try {
        el.ReadingSettingsClose();
        el.readAloudStart();
        const bar = () =>
          globalThis.document.querySelector("haxcms-read-aloud-bar");
        await waitUntil(() => bar(), "bar shown");
        await waitUntil(() => el._readAloudState === "media", "at the clip");
        // the panel stays closed: the bar is where the choice is
        expect(el.showReadingSettings).to.not.equal(true);
        const root = bar().shadowRoot;
        await waitUntil(
          () =>
            root.activeElement &&
            root.activeElement.getAttribute("data-testid") ===
              "haxcms-read-aloud-bar-media-play",
          "Play it focused",
        );
        expect(root.querySelector(".where").textContent.trim()).to.equal(
          "2 of 3",
        );
        expect(root.querySelector(".what").textContent.trim()).to.equal(
          "Video: Nile at dawn",
        );
        expect(root.querySelector("[role=status]").textContent.trim()).to.equal(
          "Stopped at a video: Nile at dawn",
        );
        expect(
          root
            .querySelector('[data-testid="haxcms-read-aloud-bar-next"]')
            .textContent.trim(),
        ).to.equal("Skip it");
        await expect(bar()).shadowDom.to.be.accessible();
        root
          .querySelector('[data-testid="haxcms-read-aloud-bar-next"]')
          .click();
        await waitUntil(() => el._readAloudState === "idle", "read to the end");
        expect(bar()).to.equal(null);
        expect(globalThis.document.body.style.paddingBlockEnd).to.equal(padded);
      } finally {
        el.readAloudStop();
        delete globalThis.speechSynthesis.speak;
      }
    });

    it("the bar's pause, resume and stop drive the reading", async function () {
      if (!canSpeak()) {
        this.skip();
      }
      const el = await fixture(
        html`<clean-one
          ><p>One.</p>
          <p>Two.</p></clean-one
        >`,
      );
      await el.updateComplete;
      const spoken = [];
      quietVoice(spoken);
      try {
        el.readAloudStart();
        const bar = () =>
          globalThis.document.querySelector("haxcms-read-aloud-bar");
        await waitUntil(() => bar() && bar().state === "playing");
        await bar().updateComplete;
        const root = bar().shadowRoot;
        root
          .querySelector('[data-testid="haxcms-read-aloud-bar-pause"]')
          .click();
        expect(el._readAloudState).to.equal("paused");
        await bar().updateComplete;
        root
          .querySelector('[data-testid="haxcms-read-aloud-bar-resume"]')
          .click();
        expect(el._readAloudState).to.equal("playing");
        root
          .querySelector('[data-testid="haxcms-read-aloud-bar-next"]')
          .click();
        await waitUntil(() => spoken.length === 2);
        expect(spoken[1].text).to.equal("Two.");
        root
          .querySelector('[data-testid="haxcms-read-aloud-bar-stop"]')
          .click();
        expect(el._readAloudState).to.equal("idle");
        expect(bar()).to.equal(null);
      } finally {
        el.readAloudStop();
        delete globalThis.speechSynthesis.speak;
      }
    });

    it("holds at the end of a page, where back and next still work", async function () {
      if (!canSpeak()) {
        this.skip();
      }
      const el = await fixture(
        html`<div>
          <p>One.</p>
          <p>Two.</p>
        </div>`,
      );
      const spoken = [];
      quietVoice(spoken);
      try {
        const reader = new ReadAloud();
        reader.holdAtEnd = true;
        reader.start(readAloudBlocks([el], say));
        await waitUntil(() => spoken.length === 1);
        spoken[0].onend();
        await waitUntil(() => spoken.length === 2);
        spoken[1].onend();
        expect(reader.state).to.equal("ended");
        // back from the end reads the last piece again
        reader.previous();
        await waitUntil(() => spoken.length === 3);
        expect(spoken[2].text).to.equal("Two.");
        // next past the last piece is the end, and next there stops
        reader.next();
        expect(reader.state).to.equal("ended");
        reader.next();
        expect(reader.state).to.equal("idle");
      } finally {
        delete globalThis.speechSynthesis.speak;
      }
    });

    // a theme reading a page with a page after it; going there swaps in the
    // next page's content and says so, as the site builder does
    const twoPages = async () => {
      const el = await fixture(
        html`<clean-one><p>Page one ends here.</p></clean-one>`,
      );
      await el.updateComplete;
      const went = [];
      el._readingNextItem = () =>
        went.length ? null : { id: "p2", title: "Page two", slug: "page-two" };
      const before = store.activeId;
      el.__readingGo = (item) => {
        went.push(item.slug);
        store.activeId = item.id;
        el.innerHTML = "<p>Page two starts here.</p>";
        globalThis.dispatchEvent(
          new CustomEvent("json-outline-schema-active-body-changed"),
        );
      };
      const restore = () => {
        store.activeId = before;
      };
      return { el, went, restore };
    };
    // a voice that finishes every piece at once
    const quickVoice = (spoken) => {
      globalThis.speechSynthesis.speak = (u) => {
        spoken.push(u);
        Promise.resolve().then(() => {
          u.onstart && u.onstart();
          u.onend && u.onend();
        });
      };
    };
    const bar = () =>
      globalThis.document.querySelector("haxcms-read-aloud-bar");

    it("at the end of a page, offers the next one and reads on there", async function () {
      if (!canSpeak()) {
        this.skip();
      }
      clearPreference("reading.autoNext");
      const { el, went, restore } = await twoPages();
      const spoken = [];
      quickVoice(spoken);
      try {
        el.readAloudStart();
        await waitUntil(() => el._readAloudState === "ended", "end of page");
        await bar().updateComplete;
        const root = bar().shadowRoot;
        expect(root.querySelector(".what").textContent.trim()).to.equal(
          "End of page. Next: Page two",
        );
        expect(root.querySelector(".where").textContent.trim()).to.equal("");
        await waitUntil(
          () =>
            root.activeElement &&
            root.activeElement.getAttribute("data-testid") ===
              "haxcms-read-aloud-bar-next-page",
          "Next page focused",
        );
        // nothing moves until the reader says so
        expect(went).to.deep.equal([]);
        await expect(bar()).shadowDom.to.be.accessible();
        root
          .querySelector('[data-testid="haxcms-read-aloud-bar-next-page"]')
          .click();
        expect(went).to.deep.equal(["page-two"]);
        await waitUntil(
          () => spoken.some((u) => u.text === "Page two starts here."),
          "reads the next page from the top",
        );
        // the last page: reading stops at its end and the bar goes
        await waitUntil(() => el._readAloudState === "idle", "stopped");
        expect(bar()).to.equal(null);
      } finally {
        el.readAloudStop();
        restore();
        delete globalThis.speechSynthesis.speak;
      }
    });

    it("keeps going to the next page by itself when that box is checked", async function () {
      if (!canSpeak()) {
        this.skip();
      }
      clearPreference("reading.autoNext");
      const { el, went, restore } = await twoPages();
      const spoken = [];
      quietVoice(spoken);
      try {
        el.readAloudStart();
        await waitUntil(() => bar() && spoken.length === 1);
        await bar().updateComplete;
        // checked in the bar, it's remembered on this browser
        const box = bar().shadowRoot.querySelector(
          '[data-testid="haxcms-read-aloud-bar-auto-next"]',
        );
        box.dispatchEvent(
          new CustomEvent("value-changed", { detail: { value: true } }),
        );
        expect(readPreference("reading.autoNext", false)).to.equal(true);
        expect(el._reading.autoNext).to.equal(true);
        await waitUntil(() => bar().autoNext === true);
        spoken[0].onend();
        await waitUntil(() => went.length === 1, "went on by itself");
        await waitUntil(
          () => spoken.some((u) => u.text === "Page two starts here."),
          "reads the next page",
        );
      } finally {
        el.readAloudStop();
        restore();
        clearPreference("reading.autoNext");
        delete globalThis.speechSynthesis.speak;
      }
    });
  });

  describe("read aloud: voice control", () => {
    let fakeHal;
    let saved;
    beforeEach(() => {
      // the page's own hal-9000 never touches the microphone here
      saved = {
        request: globalThis.Hal9000.requestAvailability,
        start: HAL9000Instance.listener.start,
        abort: HAL9000Instance.listener.abort,
        recognition: globalThis.webkitSpeechRecognition,
      };
      HAL9000Instance.listener.start = () => true;
      HAL9000Instance.listener.abort = () => {};
      if (
        !globalThis.SpeechRecognition &&
        !globalThis.webkitSpeechRecognition
      ) {
        globalThis.webkitSpeechRecognition = function () {};
      }
      // a stand-in hal-9000: what read aloud asks of it
      fakeHal = new EventTarget();
      Object.assign(fakeHal, {
        canListen: true,
        toast: true,
        consent: false,
        spoken: [],
        notes: [],
        needsSpeechConsent() {
          return Promise.resolve(this.consent);
        },
        speak(text) {
          this.spoken.push(text);
          return Promise.resolve();
        },
        noteSpoken(text, speaking) {
          this.notes.push([text, speaking]);
        },
      });
      globalThis.Hal9000.requestAvailability = () => fakeHal;
    });
    afterEach(() => {
      globalThis.Hal9000.requestAvailability = saved.request;
      HAL9000Instance.listener.start = saved.start;
      HAL9000Instance.listener.abort = saved.abort;
      globalThis.webkitSpeechRecognition = saved.recognition;
      voiceCommands.unregister("read-aloud");
      clearPreference("reading.voiceRate");
      delete globalThis.speechSynthesis.speak;
    });

    const say = (phrase) => {
      const run = voiceCommands.commandMap()[wakePhrase(phrase)];
      expect(run, phrase).to.be.a("function");
      run();
    };
    const bar = () =>
      globalThis.document.querySelector("haxcms-read-aloud-bar");

    it("is off until turned on, then can be said instead of pressed", async function () {
      if (!canSpeak()) {
        this.skip();
      }
      const el = await fixture(
        html`<clean-one
          ><p>Before the clip.</p>
          <video controls width="160" height="90" title="Nile at dawn"></video>
          <p>After the clip.</p></clean-one
        >`,
      );
      await el.updateComplete;
      const spoken = [];
      globalThis.speechSynthesis.speak = (u) => {
        spoken.push(u);
        Promise.resolve().then(() => u.onstart && u.onstart());
      };
      try {
        el.ReadingSettingsClose();
        el.readAloudStart();
        await waitUntil(() => bar(), "bar shown");
        // reading aloud never listens by itself
        expect(voiceCommands.wanting).to.not.include("read-aloud");
        expect(voiceCommands.has("read-aloud")).to.equal(false);
        const root = bar().shadowRoot;
        await waitUntil(
          () =>
            root.querySelector('[data-testid="haxcms-read-aloud-bar-voice"]'),
          "voice control offered",
        );
        const toggle = root.querySelector(
          '[data-testid="haxcms-read-aloud-bar-voice"]',
        );
        expect(toggle.getAttribute("aria-pressed")).to.equal("false");
        toggle.click();
        await waitUntil(() => el._readAloudVoice, "voice on");
        expect(voiceCommands.wanting).to.include("read-aloud");
        await waitUntil(
          () => toggle.getAttribute("aria-pressed") === "true",
          "pressed",
        );
        // what can be said shows above the bar
        await waitUntil(() => {
          const list = root.querySelector("voice-commands");
          return list && list.shadowRoot && list.shadowRoot.querySelector("li");
        }, "what can be said");
        const said = [
          ...root
            .querySelector("voice-commands")
            .shadowRoot.querySelectorAll("li"),
        ].map((li) => li.textContent);
        expect(said).to.include("“pause”");
        expect(said).to.include("“slower”");
        await expect(bar()).shadowDom.to.be.accessible();
        // a heard command shows; another feature's does not
        fakeHal.dispatchEvent(
          new CustomEvent("hal-9000-matched", {
            detail: { phrase: wakePhrase("pause"), transcript: "pause" },
          }),
        );
        await waitUntil(
          () => root.querySelector(".heard").textContent.includes("pause"),
          "heard shown",
        );
        // pause and resume by voice
        say("pause");
        expect(el._readAloudState).to.equal("paused");
        say("keep going");
        expect(el._readAloudState).to.equal("playing");
        // faster and slower step through the Aa panel's speeds
        say("faster");
        expect(el._reading.voiceRate).to.equal(1.25);
        say("slower");
        say("slow down");
        expect(el._reading.voiceRate).to.equal(0.75);
        // what it reads is never taken for a command
        await waitUntil(
          () => fakeHal.notes.some(([t, on]) => on && t === "Before the clip."),
          "told hal-9000 what it says",
        );
        // at the clip it asks, and waits for the answer
        spoken[spoken.length - 1].onend();
        await waitUntil(
          () => spoken[spoken.length - 1].text === "Video: Nile at dawn",
          "names the clip",
        );
        spoken[spoken.length - 1].onend();
        await waitUntil(() => el._readAloudState === "media", "at the clip");
        expect(fakeHal.spoken).to.deep.equal([
          "Would you like to watch the video?",
        ]);
        await waitUntil(
          () =>
            root.querySelector(".what").textContent.trim() ===
            "Would you like to watch the video?",
          "the question shows",
        );
        expect(voiceCommands.commandMap()[wakePhrase("pause")]).to.equal(
          undefined,
        );
        // "no" goes on reading past it
        say("no thanks");
        await waitUntil(
          () => spoken.some((u) => u.text === "After the clip."),
          "reads on",
        );
        // stop by voice: reading and listening both end
        say("stop reading");
        expect(el._readAloudState).to.equal("idle");
        expect(el._readAloudVoice).to.equal(false);
        expect(voiceCommands.has("read-aloud")).to.equal(false);
        expect(voiceCommands.wanting).to.not.include("read-aloud");
      } finally {
        el.readAloudStop();
      }
    });

    it("says yes to play the clip", async function () {
      if (!canSpeak()) {
        this.skip();
      }
      const el = await fixture(
        html`<clean-one
          ><audio controls title="Harbor bells"></audio>
          <p>After.</p></clean-one
        >`,
      );
      await el.updateComplete;
      globalThis.speechSynthesis.speak = (u) => {
        Promise.resolve().then(() => {
          u.onstart && u.onstart();
          u.onend && u.onend();
        });
      };
      try {
        el.readAloudStart();
        await waitUntil(() => el._readAloudState === "media", "at the clip");
        await el.readAloudToggleVoice();
        expect(fakeHal.spoken).to.deep.equal([
          "Would you like to listen to the audio?",
        ]);
        const audio = el.querySelector("audio");
        let played = 0;
        audio.play = () => {
          played++;
          return Promise.resolve();
        };
        say("yes");
        expect(played).to.equal(1);
        expect(el._readAloudState).to.equal("watching");
        say("carry on (reading)");
        await waitUntil(() => el._readAloudState !== "watching", "reads on");
      } finally {
        el.readAloudStop();
      }
    });

    it("asks for speech consent first, and stays off when it is not given", async function () {
      if (!canSpeak()) {
        this.skip();
      }
      const el = await fixture(html`<clean-one><p>Only.</p></clean-one>`);
      await el.updateComplete;
      globalThis.speechSynthesis.speak = () => {};
      fakeHal.consent = true;
      try {
        el.readAloudStart();
        await waitUntil(() => bar(), "bar shown");
        await el.readAloudToggleVoice();
        const root = bar().shadowRoot;
        await waitUntil(
          () => root.querySelector("hax-consent-gate"),
          "consent asked in the bar",
        );
        expect(voiceCommands.wanting).to.not.include("read-aloud");
        globalThis.dispatchEvent(
          new CustomEvent("hax-consent-changed", {
            detail: { service: "speech", value: "deny" },
          }),
        );
        await waitUntil(
          () =>
            root.querySelector(".heard") &&
            root.querySelector(".heard").textContent.trim() ===
              "Voice control stays off.",
          "says it stays off",
        );
        expect(root.querySelector("hax-consent-gate")).to.equal(null);
        expect(el._readAloudVoice).to.equal(false);
      } finally {
        el.readAloudStop();
      }
    });
  });
});
