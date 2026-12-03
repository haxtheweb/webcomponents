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
  before(async () => {
    await emulateMedia({ reducedMotion: "reduce" });
  });
  after(async () => {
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
    // folded: one row, the mic chip off, the list closed
    expect(v.expanded).to.equal(false);
    expect(v.listening).to.equal(false);
    const mic = v.shadowRoot.querySelector(".mic");
    expect(mic.getAttribute("aria-pressed")).to.equal("false");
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
    const line = () => v.shadowRoot.querySelector(".said .line");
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
});
