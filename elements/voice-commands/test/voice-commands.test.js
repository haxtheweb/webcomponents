import { html, fixture, expect, waitUntil } from "@open-wc/testing";
import {
  VoiceCommandRegistry,
  voiceCommands,
  voiceCommandRegistry,
  voicePhraseLabel,
  wakePhrase,
  WAKE_PREFIX,
} from "../lib/voice-command-registry.js";
import "../voice-commands.js";

const noop = () => {};

describe("voice command registry", () => {
  let reg;
  beforeEach(() => {
    reg = new VoiceCommandRegistry();
  });

  it("is one registry per page, kept on globalThis", () => {
    expect(voiceCommandRegistry()).to.equal(voiceCommands);
    expect(globalThis.HAXVoiceCommands).to.equal(voiceCommands);
  });

  it("takes commands keyed by phrase, as hal-9000 always has", () => {
    const pause = () => "paused";
    reg.register("merlin", { commands: { "scroll (down)": noop, pause } });
    const map = reg.commandMap();
    expect(Object.keys(map)).to.deep.equal(["scroll (down)", "pause"]);
    expect(map.pause()).to.equal("paused");
  });

  it("takes a list of commands, with the optional wake words in front", () => {
    reg.register("goggles", {
      wake: true,
      commands: [
        { id: "hello", say: ["hey future"], bare: true, run: noop },
        { id: "up", say: ["up (a level)", "parent"], run: noop },
      ],
    });
    expect(Object.keys(reg.commandMap())).to.deep.equal([
      "hey future",
      wakePhrase("up (a level)"),
      WAKE_PREFIX + "parent",
    ]);
  });

  it("gives a phrase two features claim to the higher priority", () => {
    const merlin = () => "merlin";
    const goggles = () => "goggles";
    reg.register("merlin", { commands: { "stop listening": merlin } });
    reg.register("goggles", {
      priority: 10,
      commands: { "Stop  Listening": goggles, up: noop },
    });
    const map = reg.commandMap();
    const keys = Object.keys(map);
    expect(keys).to.include("Stop  Listening");
    expect(keys).to.not.include("stop listening");
    expect(map["Stop  Listening"]()).to.equal("goggles");
    expect(reg.conflicts()).to.deep.equal([
      { phrase: "stop listening", kept: "goggles", dropped: "merlin" },
    ]);
  });

  it("on a priority tie, the feature registered most recently wins", () => {
    reg.register("a", { commands: { go: () => "a" } });
    reg.register("b", { commands: { go: () => "b" } });
    expect(reg.commandMap().go()).to.equal("b");
    // replacing a's commands keeps its place
    reg.register("a", { commands: { go: () => "a2" } });
    expect(reg.commandMap().go()).to.equal("b");
  });

  it("tries fixed phrases before ones that catch words", () => {
    reg.register("goggles", {
      priority: 10,
      commands: { "show (me) *what": noop, up: noop },
    });
    reg.register("read-aloud", { commands: { pause: noop } });
    expect(Object.keys(reg.commandMap())).to.deep.equal([
      "up",
      "pause",
      "show (me) *what",
    ]);
  });

  it("mutes a feature while another that mutes it is registered", () => {
    reg.register("merlin", { commands: { "future *search": noop } });
    reg.register("goggles", { mutes: ["merlin"], commands: { up: noop } });
    expect(Object.keys(reg.commandMap())).to.deep.equal(["up"]);
    reg.unregister("goggles");
    expect(Object.keys(reg.commandMap())).to.deep.equal(["future *search"]);
  });

  it("tracks which features want listening", () => {
    const heard = [];
    reg.subscribe((r) => heard.push(r.listening));
    expect(reg.listening).to.equal(false);
    reg.want("goggles");
    reg.want("goggles");
    reg.want("read-aloud");
    expect(reg.wanting).to.deep.equal(["goggles", "read-aloud"]);
    reg.want("goggles", false);
    expect(reg.listening).to.equal(true);
    // unregistering a feature stops its wish to listen too
    reg.unregister("read-aloud");
    expect(reg.listening).to.equal(false);
    expect(heard).to.deep.equal([true, true, true, false]);
  });

  it("lists what can be said, one line per command", () => {
    reg.register("goggles", {
      wake: true,
      priority: 10,
      commands: [
        { id: "up", say: ["up (a level)", "parent"], run: noop },
        { id: "find", say: ["show (me) *what"], run: noop },
        { id: "secret", say: ["xyzzy"], run: noop, hidden: true },
      ],
    });
    reg.register("read-aloud", {
      commands: [{ id: "pause", say: "pause", label: "Pause", run: noop }],
    });
    expect(reg.list().map((c) => c.say)).to.deep.equal([
      "up a level",
      "show me …",
      "pause",
    ]);
    expect(reg.list("read-aloud")).to.deep.equal([
      { feature: "read-aloud", id: "pause", say: "pause", label: "Pause" },
    ]);
    expect(reg.list("goggles", "something")[1].say).to.equal(
      "show me something",
    );
  });

  it("merges the phrases to bias recognition toward", () => {
    reg.register("merlin", { phrases: ["Insert video", "next"] });
    reg.register("read-aloud", { phrases: ["Next", "slower"] });
    expect(reg.phrases()).to.deep.equal(["Next", "slower", "Insert video"]);
  });

  it("keeps telling the others when one subscriber throws", () => {
    const warn = globalThis.console.warn;
    globalThis.console.warn = noop;
    let told = 0;
    reg.subscribe(() => {
      throw new Error("broken");
    });
    reg.subscribe(() => told++);
    reg.register("x", { commands: { go: noop } });
    globalThis.console.warn = warn;
    expect(told).to.equal(1);
  });

  it("labels phrases the way people read them", () => {
    expect(voicePhraseLabel("go (up) (a level)")).to.equal("go up a level");
    expect(voicePhraseLabel("select :thing now")).to.equal("select … now");
  });
});

describe("voice-commands element", () => {
  afterEach(() => {
    voiceCommands.unregister("test-feature");
    voiceCommands.unregister("other-feature");
  });

  it("shows nothing when nothing can be said", async () => {
    const el = await fixture(
      html`<voice-commands feature="test-feature"></voice-commands>`,
    );
    expect(el.shadowRoot.querySelector("ul")).to.equal(null);
  });

  it("follows the registry as commands come and go", async () => {
    const el = await fixture(
      html`<voice-commands feature="test-feature"></voice-commands>`,
    );
    voiceCommands.register("other-feature", { commands: { nope: noop } });
    voiceCommands.register("test-feature", {
      wake: true,
      commands: [
        { id: "pause", say: ["pause", "hold on"], run: noop },
        { id: "slower", say: "slower", run: noop },
      ],
    });
    await waitUntil(() => el.shadowRoot.querySelectorAll("li").length === 2);
    const items = [...el.shadowRoot.querySelectorAll("li")].map(
      (li) => li.textContent,
    );
    expect(items).to.deep.equal(["“pause”", "“slower”"]);
    voiceCommands.unregister("test-feature");
    await waitUntil(() => !el.shadowRoot.querySelector("ul"));
  });

  it("passes the a11y audit", async () => {
    voiceCommands.register("test-feature", {
      commands: { pause: noop, stop: noop },
    });
    const el = await fixture(
      html`<voice-commands feature="test-feature"></voice-commands>`,
    );
    await expect(el).shadowDom.to.be.accessible();
  });

  describe("dark mode", () => {
    const root = document.documentElement;
    const body = document.body;
    let previous;
    beforeEach(() => {
      previous = {
        scheme: root.style.colorScheme,
        background: body.style.backgroundColor,
        color: body.style.color,
      };
      // light-dark() resolves against the used color-scheme. The explicit
      // Canvas background is needed because axe assumes a white page when
      // none is set, which would hide dark mode contrast failures.
      root.style.colorScheme = "dark";
      body.style.backgroundColor = "Canvas";
      body.style.color = "CanvasText";
    });
    afterEach(() => {
      root.style.colorScheme = previous.scheme;
      body.style.backgroundColor = previous.background;
      body.style.color = previous.color;
    });

    it("passes the a11y audit in dark mode", async () => {
      voiceCommands.register("test-feature", { commands: { pause: noop } });
      const el = await fixture(
        html`<voice-commands feature="test-feature"></voice-commands>`,
      );
      await expect(el).shadowDom.to.be.accessible();
    });
  });
});
