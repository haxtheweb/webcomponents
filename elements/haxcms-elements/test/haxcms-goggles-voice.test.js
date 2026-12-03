import { expect, fixture, html, waitUntil } from "@open-wc/testing";
import { emulateMedia } from "@web/test-runner-commands";
import { GogglesState } from "../lib/core/ui/haxcms-goggles.js";
import {
  GOGGLES_VOICE_COMMANDS,
  HaxcmsGogglesVoice,
  wakePhrase,
} from "../lib/core/ui/haxcms-goggles-voice.js";
import { halCommandToRegExp } from "@haxtheweb/hal-9000/lib/hal-9000-listener.js";

// plain custom elements to look at: an outer one holding three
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

describe("haxcms-goggles-voice (look, then speak)", () => {
  before(async () => {
    await emulateMedia({ reducedMotion: "reduce" });
    // these tests are not about the opt-in: it was answered
    globalThis.sessionStorage.setItem("haxcms-goggles-voice-asked", "1");
  });
  after(async () => {
    await emulateMedia({ reducedMotion: "no-preference" });
    globalThis.sessionStorage.removeItem("haxcms-goggles-voice-asked");
  });
  afterEach(async () => {
    if (GogglesState.on) {
      await takeOff();
    }
  });

  it("says every command in Merlin's grammar, after the wake word", () => {
    const ids = GOGGLES_VOICE_COMMANDS.map((c) => c.id);
    expect(new Set(ids).size).to.equal(ids.length);
    const el = new HaxcmsGogglesVoice();
    GOGGLES_VOICE_COMMANDS.forEach((cmd) => {
      expect(el.t[cmd.id], cmd.id).to.be.a("string");
      cmd.say.forEach((say) => {
        const re = halCommandToRegExp(
          wakePhrase(say).replace(":name:", "future"),
        );
        // the phrase with its optional words left out
        const plain = say.replace(/\s*\([^)]*\)\s*/g, " ").trim();
        expect(re.test("future " + plain), say).to.equal(true);
        expect(re.test(plain), say).to.equal(false);
      });
    });
    expect(
      halCommandToRegExp("future (go) up (a level)").test(
        "future go up a level",
      ),
    ).to.equal(true);
  });

  it("comes on from the pod and goes off with it", async () => {
    await putOn();
    const g = goggles();
    const button = [...g.shadowRoot.querySelectorAll(".pod button")].find(
      (b) => b.textContent.trim() === g.t.lensVoice,
    );
    expect(button.getAttribute("aria-pressed")).to.equal("false");
    button.click();
    await waitUntil(() => voice(), "the voice layer is drawn");
    expect(GogglesState.voice).to.equal(true);
    await g.updateComplete;
    expect(button.getAttribute("aria-pressed")).to.equal("true");
    await voice().updateComplete;
    await expect(voice()).shadowDom.to.be.accessible();
    button.click();
    await waitUntil(() => !voice(), "the voice layer goes away");
  });

  it("moves the goggles by command, locking the target first", async () => {
    const page = await fixture(html`
      <voice-test-outer>
        <voice-test-inner id="a">A</voice-test-inner>
        <voice-test-inner id="b">B</voice-test-inner>
        <voice-test-inner id="c">C</voice-test-inner>
      </voice-test-outer>
    `);
    const [a, b, c] = page.querySelectorAll("voice-test-inner");
    GogglesState.set({ voice: true });
    await putOn();
    await waitUntil(() => voice(), "the voice layer is drawn");
    const g = goggles();
    const v = voice();
    v.run("up");
    expect(v._said).to.equal(v.t.pointFirst);
    g.holdOn(b);
    g.letGo();
    expect(g.pinned).to.equal(false);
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
    expect(v._said).to.equal(v.t.nothingInside);
    expect(v._heard.length).to.equal(4);
  });

  it("follows the eyes only after Follow my gaze, until a command locks", async () => {
    const page = await fixture(html`
      <voice-test-outer style="display:block;padding:40px">
        <voice-test-inner style="display:block;height:60px">A</voice-test-inner>
        <voice-test-inner style="display:block;height:60px">B</voice-test-inner>
      </voice-test-outer>
    `);
    const [a, b] = page.querySelectorAll("voice-test-inner");
    GogglesState.set({ voice: true });
    await putOn();
    await waitUntil(() => voice(), "the voice layer is drawn");
    const g = goggles();
    const v = voice();
    const lookAt = (el) => {
      const r = el.getBoundingClientRect();
      globalThis.dispatchEvent(
        new CustomEvent("hax-goggles-gaze", {
          detail: { x: r.left + 10, y: r.top + 10 },
        }),
      );
    };
    // the eyes do nothing until asked
    lookAt(a);
    expect(g.pointedAt).to.not.equal(a);
    v.gazeOn = true;
    v.run("gaze");
    expect(g.followGaze).to.equal(true);
    lookAt(a);
    expect(g.pointedAt).to.equal(a);
    lookAt(b);
    expect(g.pointedAt).to.equal(b);
    // a command locks it: the eyes no longer move it
    v.run("what");
    expect(g.pinned).to.equal(true);
    expect(g.followGaze).to.equal(false);
    lookAt(a);
    expect(g.pointedAt).to.equal(b);
  });

  it("asks before the microphone or camera, once", async () => {
    globalThis.sessionStorage.removeItem("haxcms-goggles-voice-asked");
    GogglesState.set({ voice: true });
    await putOn();
    await waitUntil(() => voice(), "the voice layer is drawn");
    const v = voice();
    await v.updateComplete;
    const d = v.shadowRoot.querySelector("dialog");
    expect(d.open).to.equal(true);
    v.shadowRoot.querySelector("dialog .ghost").click();
    expect(d.open).to.equal(false);
    expect(v.listening).to.equal(false);
    expect(v.gazeOn).to.equal(false);
    expect(
      globalThis.sessionStorage.getItem("haxcms-goggles-voice-asked"),
    ).to.equal("1");
  });
});
