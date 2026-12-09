import { expect, fixture, html, waitUntil } from "@open-wc/testing";
import { clearPreference } from "@haxtheweb/utils/lib/user-preferences.js";
import { emulateMedia } from "@web/test-runner-commands";
import { GogglesState } from "../lib/core/ui/haxcms-goggles.js";
import {
  GOGGLES_VOICE_COMMANDS,
  HaxcmsGogglesVoice,
  findOnPage,
  stripWake,
  wakePhrase,
} from "../lib/core/ui/haxcms-goggles-voice.js";
import { halCommandToRegExp } from "@haxtheweb/hal-9000/lib/hal-9000-listener.js";
import { voiceCommands } from "@haxtheweb/voice-commands/lib/voice-command-registry.js";
import "@haxtheweb/super-daemon/super-daemon.js";
import { FutureTravelerAr } from "@haxtheweb/future-traveler-ar/future-traveler-ar.js";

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
    // what the Future Traveler says back, out loud and in the toast
    spoken: [],
    toasts: [],
    speak(text) {
      this.spoken.push(text);
      return Promise.resolve();
    },
    setToast(text) {
      this.toasts.push(text);
    },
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
  GogglesState.set({
    on: false,
    voice: false,
    ar: false,
    lens: "code",
    person: null,
  });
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
  let realStart;
  before(async () => {
    await emulateMedia({ reducedMotion: "reduce" });
    realMerlin = globalThis.SuperDaemonManager.requestAvailability;
    // no real camera in a test: starting only marks it running
    realStart = FutureTravelerAr.prototype.start;
    FutureTravelerAr.prototype.start = function () {
      this.active = true;
    };
  });
  beforeEach(() => {
    consent.needed = false;
    merlin = fakeMerlin(consent);
    globalThis.SuperDaemonManager.requestAvailability = () => merlin;
  });
  after(async () => {
    globalThis.SuperDaemonManager.requestAvailability = realMerlin;
    FutureTravelerAr.prototype.start = realStart;
    await emulateMedia({ reducedMotion: "no-preference" });
  });
  afterEach(async () => {
    if (GogglesState.on) {
      await takeOff();
    }
  });

  it("says every command in hal-9000's grammar, with or without Hey / Ok Future", () => {
    const ids = GOGGLES_VOICE_COMMANDS.map((c) => c.id);
    expect(new Set(ids).size).to.equal(ids.length);
    const el = new HaxcmsGogglesVoice();
    // what hal-9000 does: the first phrase that fits runs
    const table = [];
    GOGGLES_VOICE_COMMANDS.forEach((cmd) => {
      expect(el.t[cmd.id], cmd.id).to.be.a("string");
      cmd.say.forEach((say) => {
        table.push([cmd.id, halCommandToRegExp(wakePhrase(say, cmd.bare))]);
      });
    });
    const runs = (said) => {
      const hit = table.find(([, re]) => re.test(said));
      return hit ? hit[0] : null;
    };
    GOGGLES_VOICE_COMMANDS.filter((c) => !c.bare).forEach((cmd) => {
      cmd.say.forEach((say) => {
        // the phrase with its optional words left out, a find with words
        const plain = say
          .replace(/\s*\([^)]*\)\s*/g, " ")
          .replace("*what", "my learning")
          .trim();
        ["", "future ", "ok future ", "okay future ", "hey future "].forEach(
          (lead) => expect(runs(lead + plain), lead + plain).to.equal(cmd.id),
        );
      });
    });
    // what is said, and the command it runs
    const said = {
      "ok future": "hello",
      hey: "hello",
      hello: "hello",
      "what can i do": "help",
      "what can i do here": "help",
      "select body": "find",
      "select the header": "find",
      "time travel": "travel",
      "travel time": "travel",
      "change the era": "travel",
      "change traveler": "travel",
      "next era": "travel",
      "hey future": "hello",
      future: "hello",
      "up a level": "up",
      "future drill in": "down",
      "what is this": "what",
      "what's that": "what",
      "what is my learning": "whatIs",
      "x-ray": "lensXray",
      "x-ray my learning": "whatIs",
      "who made this": "who",
      "who made my learning": "whoMade",
      "select my learning": "find",
      "show my learning": "find",
      "show me the code": "what",
      "show me the repo": "repo",
      "show commands": "help",
      "go to sleep": "sleep",
      "go to my learning": "find",
      "lenses off": "lensesOff",
      "ok future lenses on": "lensesOn",
      makers: "lensMakers",
      "flag this": "flag",
      "flag lens": "lensFlag",
      "camera on": "arOn",
      "camera off": "arOff",
      "voice off": "sleep",
      "take off the goggles": "gogglesOff",
      "ok future my learning": "pick",
      "hey future the video": "pick",
    };
    Object.keys(said).forEach((s) => expect(runs(s), s).to.equal(said[s]));
    // talk that is not for the goggles runs nothing
    expect(runs("pass the salt")).to.equal(null);
    // the wake words come off what is shown
    expect(stripWake("Okay Future, up a level")).to.deep.equal({
      wake: true,
      rest: "up a level",
    });
    expect(stripWake("up a level").wake).to.equal(false);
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
    // the parts of the page, as someone who knows its structure names them
    const doc = await fixture(html`
      <div>
        <header>Site name</header>
        <nav>Menu</nav>
        <main><article>Lesson</article></main>
        <aside>More</aside>
        <footer>Credits</footer>
      </div>
    `);
    const main = doc.querySelector("main");
    ["body", "the body", "content", "content area", "main", "page"].forEach(
      (w) => expect(findOnPage(w, doc), w).to.deep.equal([main]),
    );
    expect(findOnPage("header", doc)).to.deep.equal([
      doc.querySelector("header"),
    ]);
    expect(findOnPage("footer", doc)).to.deep.equal([
      doc.querySelector("footer"),
    ]);
    expect(findOnPage("navigation", doc)).to.deep.equal([
      doc.querySelector("nav"),
    ]);
    expect(findOnPage("sidebar", doc)).to.deep.equal([
      doc.querySelector("aside"),
    ]);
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
    // it sits at the top, and the goggles keep their readout below it
    const strip = v.shadowRoot.querySelector(".strip").getBoundingClientRect();
    expect(strip.top).to.be.below(globalThis.innerHeight / 3);
    await waitUntil(
      () => g.voiceTop > strip.bottom,
      "the strip says where it ends",
    );
    await g.updateComplete;
    expect(g.style.getPropertyValue("--haxcms-goggles-voice-top")).to.equal(
      g.voiceTop + "px",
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
    // Merlin's commands are in the shared registry, as Merlin puts them
    voiceCommands.register("merlin", {
      commands: { "future close": () => {}, "future *search": () => {} },
    });
    const v = await withVoice();
    await waitUntil(() => v.listening, "listening starts");
    const hal = merlin.hal;
    expect(merlin.opened).to.equal(0);
    // listening is asked of the registry; Merlin's own switches stay put
    expect(voiceCommands.wanting).to.include("goggles");
    expect(hal.enabled).to.equal(false);
    expect(hal.auto).to.equal(false);
    expect(hal.toast).to.equal(false);
    const phrases = Object.keys(voiceCommands.commandMap());
    expect(phrases.length).to.be.greaterThan(20);
    // every phrase is one of the goggles' own, in the same order
    const own = GOGGLES_VOICE_COMMANDS.flatMap((c) =>
      c.say.map((say) => wakePhrase(say, c.bare)),
    );
    expect(phrases).to.deep.equal(own);
    expect(phrases).to.not.include("future *search");
    // stopping gives hal-9000 back as it was, and Merlin its commands
    v.stopListening();
    expect(voiceCommands.wanting).to.not.include("goggles");
    expect(voiceCommands.has("goggles")).to.equal(false);
    expect(hal.toast).to.equal(true);
    expect(Object.keys(voiceCommands.commandMap())).to.deep.equal([
      "future close",
      "future *search",
    ]);
    voiceCommands.unregister("merlin");
  });

  it("answers out loud in Merlin's voice and toast while listening", async () => {
    const v = await withVoice();
    await waitUntil(() => v.listening, "listening starts");
    const hal = merlin.hal;
    // it says hello when it starts listening
    expect(hal.spoken).to.deep.equal([v.t.greeting]);
    expect(hal.toasts).to.deep.equal([v.t.greeting]);
    const outer = await fixture(
      html`<voice-test-outer
        ><voice-test-inner>one</voice-test-inner></voice-test-outer
      >`,
    );
    goggles().holdOn(outer.querySelector("voice-test-inner"));
    v.run("up");
    expect(hal.spoken.at(-1)).to.equal(
      v.t.movedTo.replace("{tag}", "voice test outer"),
    );
    expect(hal.toasts.at(-1)).to.equal(hal.spoken.at(-1));
    expect(v._line.text).to.equal(hal.spoken.at(-1));
    v.run("who");
    expect(hal.spoken.at(-1)).to.equal(
      v.t.showMakers.replace("{tag}", "voice test outer"),
    );
    // something for the goggles that was not a command
    v._noMatch({ detail: { alternatives: ["future make it purple"] } });
    expect(hal.spoken.at(-1)).to.equal(v.t.missedSay);
    // not listening: the strip says it, nothing is spoken
    v.stopListening();
    const said = hal.spoken.length;
    v.run("release");
    expect(hal.spoken.length).to.equal(said);
    expect(v._line.text).to.equal(v.t.letGo);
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

  it("turns the AR camera on and off from the pod, and never the goggles", async () => {
    await putOn();
    const g = goggles();
    const arButton = () =>
      [...g.shadowRoot.querySelectorAll(".pod button.lens")].find((b) =>
        b.textContent.includes(g.t.lensAr),
      );
    expect(arButton().getAttribute("aria-pressed")).to.equal("false");
    expect(arButton().querySelector("simple-icon-lite")).to.not.equal(null);
    arButton().click();
    const cam = () => globalThis.document.querySelector("future-traveler-ar");
    await waitUntil(() => cam() && cam().active, "the camera starts");
    await g.updateComplete;
    expect(arButton().getAttribute("aria-pressed")).to.equal("true");
    expect(cam().viewOnly).to.equal(true);
    expect(cam().detect).to.equal("face");
    // bottom right, clear of the pod at the top
    expect(cam().getBoundingClientRect().left).to.be.above(
      globalThis.innerWidth / 2,
    );
    // what it sees never takes the goggles off
    cam()._apply({ traveler: false, goggles: false, art: false });
    expect(GogglesState.on).to.equal(true);
    // its own Camera off button turns AR off
    cam().stop();
    await waitUntil(() => !cam(), "the camera card goes");
    expect(GogglesState.ar).to.equal(false);
    expect(GogglesState.on).to.equal(true);
    // taking the goggles off turns the camera off too
    GogglesState.set({ ar: true });
    await waitUntil(() => cam() && cam().active, "the camera starts again");
    await takeOff();
    expect(cam()).to.equal(null);
    expect(GogglesState.ar).to.equal(false);
  });

  it("runs the pod's buttons by voice, and picks pieces by their words", async () => {
    const page = await fixture(html`
      <voice-test-outer>
        <voice-test-inner>My learning</voice-test-inner>
        <voice-test-inner>Calvin cycle</voice-test-inner>
      </voice-test-outer>
    `);
    const [mine] = page.querySelectorAll("voice-test-inner");
    const v = await withVoice();
    const g = goggles();
    v.run("lensesOff");
    expect(GogglesState.lensOn).to.equal(false);
    v.run("lensesOn");
    expect(GogglesState.lensOn).to.equal(true);
    v.run("lensMakers");
    expect(GogglesState.lens).to.equal("makers");
    v.run("lensFlag");
    expect(GogglesState.lens).to.equal("flag");
    v.run("lensXray");
    expect(GogglesState.lens).to.equal("code");
    // time travel: the next era
    let era = null;
    const told = (e) => (era = e.detail.era);
    globalThis.addEventListener("hax-future-traveler-era-changed", told);
    v.run("travel");
    globalThis.removeEventListener("hax-future-traveler-era-changed", told);
    expect(era).to.be.a("string");
    clearPreference("hax.travelerEra");
    // "What is my learning": found, held, shown in X-ray
    v.run("whatIs", "", "my learning");
    expect(g.pointedAt).to.equal(mine);
    expect(g.pinned).to.equal(true);
    expect(GogglesState.lens).to.equal("code");
    v.run("whoMade", "", "calvin cycle");
    expect(g.pointedAt.textContent).to.equal("Calvin cycle");
    expect(GogglesState.lens).to.equal("makers");
    // "Ok Future, my learning" picks it; words that match nothing open the list
    v.run("pick", "", "my learning");
    expect(g.pointedAt).to.equal(mine);
    v.run("pick", "", "make it purple");
    expect(v.expanded).to.equal(true);
    expect(v._trying).to.equal(true);
    // and the goggles come off
    v.run("gogglesOff");
    expect(GogglesState.on).to.equal(false);
    await waitUntil(() => !goggles(), "the goggles come off");
  });

  it("turns the camera on and off by voice", async () => {
    const v = await withVoice();
    v.run("arOn");
    expect(GogglesState.ar).to.equal(true);
    expect(v._line.text).to.equal(v.t.cameraOn);
    v.run("arOff");
    expect(GogglesState.ar).to.equal(false);
  });

  it("shows what is said in the bubble under the strip, and lets it go", async () => {
    const v = await withVoice();
    v._interim({ detail: { text: "future who made" } });
    await v.updateComplete;
    const bubble = () => v.shadowRoot.querySelector(".bubble");
    expect(bubble().textContent).to.contain("future who made");
    expect(bubble().classList.contains("live")).to.equal(true);
    // it hangs under the strip, and the readout keeps below both
    const b = bubble().getBoundingClientRect();
    const strip = v.shadowRoot.querySelector(".strip").getBoundingClientRect();
    expect(b.top).to.be.at.least(strip.bottom);
    await waitUntil(
      () => goggles().voiceTop >= b.bottom,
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
