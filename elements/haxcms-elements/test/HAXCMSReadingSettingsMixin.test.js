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
  proseTextNodes,
  readAloudBlocks,
  voicesFor,
  wordStarts,
} from "../lib/core/utils/reading-aids.js";
import "@haxtheweb/clean-one/clean-one.js";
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

  it("reads the shared settings, with Dark from the site's dark mode", () => {
    writePreference("reading.page", "sepia");
    writePreference("reading.width", "wide");
    expect(readingSettings().page).to.equal("sepia");
    expect(readingSettings().width).to.equal("wide");
    store.darkMode = true;
    expect(readingSettings().page).to.equal("dark");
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
    // Aa is all that shows; its name says what it is for
    expect(btn.getAttribute("title")).to.equal("Reading preferences");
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

    it("the theme opens its panel at a clip, with Play it focused", async function () {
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
      globalThis.speechSynthesis.speak = (u) => {
        Promise.resolve().then(() => {
          u.onstart && u.onstart();
          u.onend && u.onend();
        });
      };
      try {
        el.ReadingSettingsClose();
        el.readAloudStart();
        await waitUntil(() => el.showReadingSettings, "panel opened");
        // the panel of the Aa button the reader can see (top bar, or the
        // bottom tray on a narrow screen)
        const panel = el.__readingPanel();
        await waitUntil(() =>
          panel.querySelector(
            '[data-testid="reading-settings-aloud-media-play"]',
          ),
        );
        expect(
          panel.querySelector(".reading-aloud-status").textContent.trim(),
        ).to.equal("Stopped at a video: Nile at dawn");
        await waitUntil(
          () =>
            el.shadowRoot.activeElement &&
            el.shadowRoot.activeElement.getAttribute("data-testid") ===
              "reading-settings-aloud-media-play",
          "Play it focused",
        );
        panel
          .querySelector('[data-testid="reading-settings-aloud-media-skip"]')
          .click();
        await waitUntil(() => el._readAloudState === "idle", "read to the end");
        await expect(el).shadowDom.to.be.accessible();
        el.readAloudStop();
        el.ReadingSettingsClose();
      } finally {
        delete globalThis.speechSynthesis.speak;
      }
    });
  });
});
