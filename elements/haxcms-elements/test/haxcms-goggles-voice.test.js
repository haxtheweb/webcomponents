import { expect, fixture, html, waitUntil } from "@open-wc/testing";
import { emulateMedia } from "@web/test-runner-commands";
import { GogglesState } from "../lib/core/ui/haxcms-goggles.js";
import {
  GOGGLES_VOICE_COMMANDS,
  HaxcmsGogglesVoice,
  WAKE_WORD,
  findOnPage,
  wakePhrase,
} from "../lib/core/ui/haxcms-goggles-voice.js";
import { halCommandToRegExp } from "@haxtheweb/hal-9000/lib/hal-9000-listener.js";
import "@haxtheweb/super-daemon/super-daemon.js";

/** a stand-in for Merlin and its hal-9000, to see what listening asks of them */
const fakeMerlin = (consent) => {
  const hal = new EventTarget();
  Object.assign(hal, {
    toast: true,
    auto: false,
    enabled: false,
    commands: { "future close": () => {} },
    listener: { onDevice: false },
    needsSpeechConsent: async () => consent.needed,
  });
  return {
    voiceSearch: false,
    updateComplete: Promise.resolve(),
    voiceCommands: { "future close": () => {}, "future *search": () => {} },
    hal: hal,
    opened: 0,
    startListening() {
      this.opened++;
    },
  };
};

// plain custom elements to point at: an outer one holding three
class VoiceTestOuter extends HTMLElement {}
class VoiceTestInner extends HTMLElement {}
if (!globalThis.customElements.get("voice-test-outer")) {
  globalThis.customElements.define("voice-test-outer", VoiceTestOuter);
  globalThis.customElements.define("voice-test-inner", VoiceTestInner);
}

const goggles = () => globalThis.document.querySelector("haxcms-goggles");
const voice = () => {
  const g = goggles();
  return g && g.shadowRoot
    ? g.shadowRoot.querySelector("haxcms-goggles-voice")
    : null;
};
const putOn = async () => {
  GogglesState.set({ on: true, lensOn: true, lens: "code", person: null });
  await goggles().updateComplete;
};
const takeOff = async () => {
  GogglesState.set({ on: false, voice: false, lens: "code", person: null });
  await waitUntil(() => !goggles(), "the goggles come off");
};
const withVoice = async () => {
  GogglesState.set({ voice: true });
  await putOn();
  await waitUntil(() => voice(), "the voice strip is drawn");
  await voice().updateComplete;
  return voice();
};

describe("haxcms-goggles-voice (point, then speak)", () => {
  const consent = { needed: false };
  let merlin;
  let realMerlin;
  before(async () => {
    await emulateMedia({ reducedMotion: "reduce" });
    realMerlin = globalThis.SuperDaemonManager.requestAvailability;
  });
  beforeEach(() => {
    consent.needed = false;
    merlin = fakeMerlin(consent);
    globalThis.SuperDaemonManager.requestAvailability = () => merlin;
  });
  after(async () => {
    globalThis.SuperDaemonManager.requestAvailability = realMerlin;
    await emulateMedia({ reducedMotion: "no-preference" });
  });
  afterEach(async () => {
    if (GogglesState.on) {
      await takeOff();
    }
  });

  it("says every command in hal-9000's grammar, only after the wake word", () => {
    const ids = GOGGLES_VOICE_COMMANDS.map((c) => c.id);
    expect(new Set(ids).size).to.equal(ids.length);
    const el = new HaxcmsGogglesVoice();
    const all = [];
    GOGGLES_VOICE_COMMANDS.forEach((cmd) => {
      expect(el.t[cmd.id], cmd.id).to.be.a("string");
      cmd.say.forEach((say) => {
        const re = halCommandToRegExp(wakePhrase(say));
        // the phrase with its optional words left out, a find with words
        const plain = say
          .replace(/\s*\([^)]*\)\s*/g, " ")
          .replace("*what", "the video")
          .trim();
        expect(re.test(WAKE_WORD + " " + plain), say).to.equal(true);
        expect(re.test(plain), say).to.equal(false);
        all.push([cmd.id, re]);
      });
    });
    // one thing said is one command: no phrase is taken by two
    const said = [
      "future up a level",
      "future drill in",
      "future next",
      "future back",
      "future who made this",
      "future show me the repo",
      "future open issues",
      "future flag this",
      "future let go",
      "future find the video",
    ];
    said.forEach((s) => {
      const ids = new Set(all.filter(([, re]) => re.test(s)).map(([id]) => id));
      expect(ids.size, s).to.equal(1);
    });
  });

  it("finds pieces by kind, by tag said out loud, and by their words", async () => {
    const page = await fixture(html`
      <div>
        <voice-test-outer>
          <voice-test-inner>Light reactions</voice-test-inner>
          <voice-test-inner>Calvin cycle</voice-test-inner>
        </voice-test-outer>
        <h2>Photosynthesis basics</h2>
        <p>Plants turn light into sugar.</p>
      </div>
    `);
    const inner = page.querySelectorAll("voice-test-inner");
    expect(findOnPage("the heading", page)).to.deep.equal([
      page.querySelector("h2"),
    ]);
    expect(findOnPage("voice test inner", page)).to.deep.equal([...inner]);
    expect(findOnPage("calvin cycle", page)).to.deep.equal([inner[1]]);
    // the smallest piece holding the words, not everything around it
    expect(findOnPage("into sugar", page)).to.deep.equal([
      page.querySelector("p"),
    ]);
    expect(findOnPage("banana", page)).to.deep.equal([]);
    expect(findOnPage("", page)).to.deep.equal([]);
    expect(
      findOnPage(
        "calvin cycle",
        page,
        (el) => el.localName === "voice-test-outer",
      ),
    ).to.deep.equal([]);
  });

  it("comes on from the pod as one strip, and goes off with it", async () => {
    await putOn();
    const g = goggles();
    const button = [...g.shadowRoot.querySelectorAll(".pod button")].find(
      (b) => b.textContent.trim() === g.t.lensVoice,
    );
    expect(button.getAttribute("aria-pressed")).to.equal("false");
    button.click();
    await waitUntil(() => voice(), "the voice strip is drawn");
    const v = voice();
    await v.updateComplete;
    // turning Voice on starts listening; folded to one row
    await waitUntil(() => v.listening, "listening starts");
    await v.updateComplete;
    expect(v.expanded).to.equal(false);
    const mic = v.shadowRoot.querySelector(".mic");
    expect(mic.getAttribute("aria-pressed")).to.equal("true");
    expect(mic.textContent.trim()).to.equal(v.t.listening);
    mic.click();
    await v.updateComplete;
    expect(v.listening).to.equal(false);
    expect(mic.textContent.trim()).to.equal(v.t.notListening);
    await expect(v).shadowDom.to.be.accessible();
    // the goggles keep their readout clear of it
    await waitUntil(() => g.voiceRoom > 0, "the strip reports its height");
    await g.updateComplete;
    expect(g.style.getPropertyValue("--haxcms-goggles-voice-room")).to.equal(
      g.voiceRoom + "px",
    );
    // Commands opens and folds the list
    v.shadowRoot.querySelector(".toggle").click();
    await v.updateComplete;
    expect(v.shadowRoot.querySelectorAll(".cmd").length).to.be.greaterThan(8);
    await expect(v).shadowDom.to.be.accessible();
    v.shadowRoot.querySelector(".toggle").click();
    await v.updateComplete;
    expect(v.shadowRoot.querySelector(".more")).to.equal(null);
    button.click();
    await waitUntil(() => !voice(), "the voice strip goes away");
  });

  it("moves the goggles by command, holding the piece first", async () => {
    const page = await fixture(html`
      <voice-test-outer>
        <voice-test-inner id="a">A</voice-test-inner>
        <voice-test-inner id="b">B</voice-test-inner>
        <voice-test-inner id="c">C</voice-test-inner>
      </voice-test-outer>
    `);
    const [a, b, c] = page.querySelectorAll("voice-test-inner");
    const v = await withVoice();
    const g = goggles();
    g.letGo();
    g._target = null;
    v.run("up");
    expect(v._line.text).to.equal(v.t.pointFirst);
    g.holdOn(b);
    g.letGo();
    v.run("next");
    expect(g.pinned).to.equal(true);
    expect(g.pointedAt).to.equal(c);
    v.run("next");
    expect(g.pointedAt).to.equal(a);
    v.run("back");
    expect(g.pointedAt).to.equal(c);
    v.run("up");
    expect(g.pointedAt).to.equal(page);
    v.run("down");
    expect(g.pointedAt).to.equal(a);
    v.run("down");
    expect(v._line.text).to.equal(v.t.nothingInside);
    v.run("release");
    expect(g.pinned).to.equal(false);
  });

  it("finds a piece by name, and the next one when asked again", async () => {
    const page = await fixture(html`
      <voice-test-outer>
        <voice-test-inner>Light reactions</voice-test-inner>
        <voice-test-inner>Calvin cycle</voice-test-inner>
      </voice-test-outer>
    `);
    const inner = page.querySelectorAll("voice-test-inner");
    const v = await withVoice();
    const g = goggles();
    v.run("find", "", "voice test inner");
    expect(g.pinned).to.equal(true);
    expect(g.pointedAt).to.equal(inner[0]);
    v.run("find", "", "voice test inner");
    expect(g.pointedAt).to.equal(inner[1]);
    expect(v._line.text).to.contain("2");
    v.run("find", "", "calvin cycle");
    expect(g.pointedAt).to.equal(inner[1]);
    v.run("find", "", "nothing like this");
    expect(v._line.text).to.equal(
      v.t.foundNone.replace("{what}", "nothing like this"),
    );
  });

  it("shows what was said in one place, and what to try when it was not a command", async () => {
    const v = await withVoice();
    // the status area: the bubble shows speech, this keeps it for screen readers
    const line = () => v.shadowRoot.querySelector(".said");
    v._interim({ detail: { text: "future up a" } });
    await v.updateComplete;
    expect(line().textContent).to.contain("future up a");
    v._matched({ detail: { transcript: "Future up a level" } });
    await v.updateComplete;
    expect(line().textContent).to.contain("up a level");
    expect(line().textContent).to.not.contain("future");
    // talk that does not start with the wake word is not for the goggles
    v._noMatch({ detail: { alternatives: ["pass the salt"] } });
    await v.updateComplete;
    expect(v.expanded).to.equal(false);
    // a command that was not understood opens the list of things to try
    v._noMatch({ detail: { alternatives: ["future make it purple"] } });
    await v.updateComplete;
    expect(v.expanded).to.equal(true);
    expect(v.shadowRoot.querySelector(".try")).to.not.equal(null);
    expect(line().textContent).to.contain("future make it purple");
    // and it folds away once talking starts again
    v._interim({ detail: { text: "future who" } });
    await v.updateComplete;
    expect(v.expanded).to.equal(false);
    // opened on purpose, it stays open while talking
    v.run("help");
    v._interim({ detail: { text: "future who made" } });
    await v.updateComplete;
    expect(v.expanded).to.equal(true);
  });

  it("listens for the goggles' commands only, and never opens Merlin", async () => {
    const v = await withVoice();
    await waitUntil(() => v.listening, "listening starts");
    const hal = merlin.hal;
    expect(merlin.opened).to.equal(0);
    expect(hal.enabled).to.equal(true);
    expect(hal.toast).to.equal(false);
    expect(hal.auto).to.equal(true);
    const phrases = Object.keys(hal.commands);
    expect(phrases.length).to.be.greaterThan(20);
    phrases.forEach((p) =>
      expect(p.startsWith(WAKE_WORD + " "), p).to.equal(true),
    );
    expect(phrases).to.not.include("future *search");
    // stopping gives hal-9000 back as it was
    v.stopListening();
    expect(hal.enabled).to.equal(false);
    expect(hal.toast).to.equal(true);
    expect(Object.keys(hal.commands)).to.deep.equal(["future close"]);
  });

  it("asks for speech consent in the strip, then listens once allowed", async () => {
    consent.needed = true;
    const v = await withVoice();
    await waitUntil(() => v._asking, "the consent panel shows");
    await v.updateComplete;
    expect(merlin.opened).to.equal(0);
    expect(v.listening).to.equal(false);
    expect(
      v.shadowRoot.querySelector('hax-consent-gate[service="speech"]'),
    ).to.not.equal(null);
    consent.needed = false;
    globalThis.dispatchEvent(
      new CustomEvent("hax-consent-changed", {
        detail: { service: "speech", value: "allow" },
      }),
    );
    await waitUntil(() => v.listening, "listening starts once allowed");
    expect(v._asking).to.equal(false);
    // a no keeps it off, and says so
    v.stopListening();
    v._asking = true;
    globalThis.dispatchEvent(
      new CustomEvent("hax-consent-changed", {
        detail: { service: "speech", value: "deny" },
      }),
    );
    expect(v.listening).to.equal(false);
    expect(v._line.text).to.equal(v.t.speechStaysOff);
  });

  it("shows what is said in the bubble over the strip, and lets it go", async () => {
    const v = await withVoice();
    v._interim({ detail: { text: "future who made" } });
    await v.updateComplete;
    const bubble = () => v.shadowRoot.querySelector(".bubble");
    expect(bubble().textContent).to.contain("future who made");
    expect(bubble().classList.contains("live")).to.equal(true);
    // it sits over the strip, and the readout keeps clear of both
    const b = bubble().getBoundingClientRect();
    const strip = v.shadowRoot.querySelector(".strip").getBoundingClientRect();
    expect(b.bottom).to.be.at.most(strip.top);
    await waitUntil(
      () => goggles().voiceRoom >= strip.height + (strip.top - b.top),
      "room is kept for the bubble",
    );
    v._matched({ detail: { transcript: "future who made this" } });
    await v.updateComplete;
    expect(bubble().textContent).to.contain("who made this");
    v._bubble = false;
    await v.updateComplete;
    expect(bubble()).to.equal(null);
  });
});
