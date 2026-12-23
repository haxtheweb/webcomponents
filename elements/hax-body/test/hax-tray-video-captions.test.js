import { fixture, expect, html, waitUntil } from "@open-wc/testing";
import "../lib/hax-tray.js";
import { HAXStore } from "../lib/hax-store.js";
import "../../video-player/video-player.js";
import "../../audio-player/audio-player.js";
import { installOfflineYouTubeStubs } from "../../a11y-media-player/test/offline-stubs.js";

installOfflineYouTubeStubs();

// content saved with a single `track` and content saved with a `tracks` list
// each get the caption field the player actually uses, and save unchanged
const OLD = "files/captions/old.vtt";
const NEW = "files/captions/new.vtt";
const LIST = [
  { src: "files/captions/es.vtt", label: "Spanish", srclang: "es" },
];
const json = JSON.stringify;

describe("hax-tray caption fields for video-player and audio-player", () => {
  let tray, stored;
  const schemas = {};

  before(async () => {
    for (const tag of ["video-player", "audio-player"]) {
      schemas[tag] = await (
        await fetch(globalThis.customElements.get(tag).haxProperties)
      ).json();
    }
  });
  beforeEach(async () => {
    const { elementList, haxTray, activeNode, editMode } = HAXStore;
    stored = { elementList, haxTray, activeNode, editMode };
    HAXStore.elementList = structuredClone(schemas);
    tray = await fixture(html`<hax-tray></hax-tray>`);
    HAXStore.haxTray = tray;
    await tray.updateComplete;
  });
  afterEach(() => {
    // the form applies a change 100ms later; drop one still waiting so it
    // never reaches the next test's block
    tray.editMode = false;
    clearTimeout(tray.__contextPropDebounce);
    Object.assign(HAXStore, stored);
  });

  // select a block the way the editor does and list its caption fields
  async function select(node) {
    tray.activeNode = node;
    HAXStore.activeNode = node;
    await tray.updateComplete;
    await HAXStore.refreshActiveNodeForm();
    const group = () =>
      tray.activeSchema[0].properties.find((g) => g.property === "configure");
    await waitUntil(() => group()?.properties, "settings never offered");
    return group()
      .properties.map((field) => field.property)
      .filter((name) => name === "track" || name === "tracks");
  }
  // the caption field the author sees, once the form has drawn it
  async function captionField() {
    const field = () =>
      tray.shadowRoot.querySelector(
        '#settingsform [name="settings.configure.track"]',
      );
    await waitUntil(() => field()?.value === OLD, "caption field never drawn");
    return field();
  }

  it("track only: the caption file is offered, filled in", async () => {
    const el = await fixture(
      html`<video-player source="files/v.mp4" track="${OLD}"></video-player>`,
    );
    expect(await select(el)).to.deep.equal(["track"]);
    expect(tray.activeValue.settings.configure.track).to.equal(OLD);
  });

  it("no captions: the text tracks list is offered", async () => {
    const el = await fixture(
      html`<video-player source="files/v.mp4"></video-player>`,
    );
    expect(await select(el)).to.deep.equal(["tracks"]);
  });

  it("tracks, with or without track: the text tracks list is offered", async () => {
    const list = await fixture(
      html`<video-player
        source="files/v.mp4"
        tracks="${json(LIST)}"
      ></video-player>`,
    );
    expect(await select(list)).to.deep.equal(["tracks"]);
    const both = await fixture(
      html`<video-player
        source="files/v.mp4"
        track="${OLD}"
        tracks="${json(LIST)}"
      ></video-player>`,
    );
    expect(await select(both)).to.deep.equal(["tracks"]);
  });

  it("one video's fields never change the next one's", async () => {
    const old = await fixture(
      html`<video-player source="files/v.mp4" track="${OLD}"></video-player>`,
    );
    const none = await fixture(
      html`<video-player source="files/v.mp4"></video-player>`,
    );
    expect(await select(old)).to.deep.equal(["track"]);
    expect(await select(none)).to.deep.equal(["tracks"]);
    expect(await select(old)).to.deep.equal(["track"]);
    expect(HAXStore.elementList).to.deep.equal(schemas);
  });

  it("track content saves unchanged after it is selected", async () => {
    const el = await fixture(
      html`<video-player source="files/v.mp4" track="${OLD}"></video-player>`,
    );
    await select(el);
    const saved = await HAXStore.nodeToContent(el);
    expect(saved).to.contain(` track="${OLD}"`);
    expect(saved).to.not.contain(" tracks=");
  });

  it("replacing the caption file saves the new one", async () => {
    const el = await fixture(
      html`<video-player source="files/v.mp4" track="${OLD}"></video-player>`,
    );
    HAXStore.editMode = true;
    await select(el);
    (await captionField()).value = NEW;
    await waitUntil(() => el.track === NEW, "caption file never replaced");
    expect(el.trackProperties.map((t) => t.src)).to.deep.equal([NEW]);
    const saved = await HAXStore.nodeToContent(el);
    expect(saved).to.contain(` track="${NEW}"`);
    expect(saved).to.not.contain(OLD);
  });

  it("clearing the caption file removes it and brings the list back", async () => {
    const el = await fixture(
      html`<video-player source="files/v.mp4" track="${OLD}"></video-player>`,
    );
    HAXStore.editMode = true;
    await select(el);
    (await captionField()).value = "";
    await waitUntil(() => !el.track, "caption file never cleared");
    expect(await HAXStore.nodeToContent(el)).to.not.contain(OLD);
    expect(await select(el)).to.deep.equal(["tracks"]);
  });

  it("audio-player keeps its closed captions field in every case", async () => {
    const cases = [
      html`<audio-player source="files/a.mp3"></audio-player>`,
      html`<audio-player source="files/a.mp3" track="${OLD}"></audio-player>`,
      html`<audio-player
        source="files/a.mp3"
        tracks="${json(LIST)}"
      ></audio-player>`,
    ];
    for (const template of cases) {
      expect(await select(await fixture(template))).to.deep.equal(["track"]);
    }
  });
});
