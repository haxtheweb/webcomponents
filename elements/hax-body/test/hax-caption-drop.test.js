import { fixture, expect, html } from "@open-wc/testing";
import { HAXStore } from "../lib/hax-store.js";
import "../lib/hax-tray-upload.js";

// haxtheweb/issues#3488: a WebVTT file dropped on a video or audio player
// uploads and becomes one of its caption tracks, with no question asked.

function vttResponse(name = "talk.vtt") {
  return {
    detail: {
      file: { name, type: "text/vtt" },
      xhr: {
        status: 200,
        response: JSON.stringify({ data: { url: `files/${name}` } }),
        responseText: "",
      },
    },
  };
}

describe("HAXStore caption tracks", () => {
  let toast, toasts;
  beforeEach(() => {
    toast = HAXStore.toast;
    toasts = [];
    HAXStore.toast = (msg) => toasts.push(msg);
  });
  afterEach(() => {
    HAXStore.toast = toast;
  });

  it("knows a WebVTT file by its type or name", () => {
    expect(HAXStore._isCaptionFile({ name: "a.vtt", type: "" })).to.equal(true);
    expect(HAXStore._isCaptionFile({ name: "A.VTT" })).to.equal(true);
    expect(HAXStore._isCaptionFile({ name: "x", type: "text/vtt" })).to.equal(
      true,
    );
    expect(HAXStore._isCaptionFile({ name: "a.srt" })).to.equal(false);
    expect(HAXStore._isCaptionFile(null)).to.equal(false);
  });

  it("adds the file to the player's tracks", () => {
    const player = { tracks: [] };
    expect(HAXStore._attachCaptionTrack(player, "files/talk.vtt")).to.equal(
      true,
    );
    expect(player.tracks).to.deep.equal([{ src: "files/talk.vtt" }]);
    expect(toasts.join(" ")).to.contain("Configure");
  });

  it("keeps the tracks already there", () => {
    const first = {
      src: "files/en.vtt",
      label: "English",
      srclang: "en",
      kind: "captions",
    };
    const player = { tracks: [first] };
    HAXStore._attachCaptionTrack(player, "files/es.vtt");
    expect(player.tracks).to.deep.equal([first, { src: "files/es.vtt" }]);
  });

  it("keeps a legacy single track as the first one", () => {
    const player = { tracks: [], track: "files/old.vtt" };
    HAXStore._attachCaptionTrack(player, "files/new.vtt");
    expect(player.tracks).to.deep.equal([
      { src: "files/old.vtt" },
      { src: "files/new.vtt" },
    ]);
  });

  it("reads tracks kept as a JSON string", () => {
    const player = { tracks: '[{"src":"files/en.vtt"}]' };
    HAXStore._attachCaptionTrack(player, "files/fr.vtt");
    expect(player.tracks).to.deep.equal([
      { src: "files/en.vtt" },
      { src: "files/fr.vtt" },
    ]);
  });

  it("never adds the same file twice", () => {
    const player = { tracks: [{ src: "files/talk.vtt" }] };
    expect(HAXStore._attachCaptionTrack(player, "files/talk.vtt")).to.equal(
      false,
    );
    expect(player.tracks.length).to.equal(1);
    expect(toasts.join(" ")).to.contain("already");
  });
});

describe("hax-tray-upload caption drop", () => {
  let toast, insertLogic;
  beforeEach(() => {
    toast = HAXStore.toast;
    insertLogic = HAXStore.insertLogicFromValues;
    HAXStore.toast = () => {};
  });
  afterEach(() => {
    HAXStore.toast = toast;
    HAXStore.insertLogicFromValues = insertLogic;
    HAXStore.__mediaCaptionTarget = null;
    HAXStore.activePlaceHolder = null;
  });

  it("attaches the uploaded file to the player and places nothing", async () => {
    const el = await fixture(html`<hax-tray-upload></hax-tray-upload>`);
    const wrap = await fixture(
      html`<div>
        <span></span>
        <p></p>
      </div>`,
    );
    const player = wrap.querySelector("span");
    player.tracks = [];
    const placeHolder = wrap.querySelector("p");
    HAXStore.__mediaCaptionTarget = player;
    HAXStore.activePlaceHolder = placeHolder;
    let inserted = 0;
    HAXStore.insertLogicFromValues = () => {
      inserted += 1;
      return true;
    };
    await el._fileUploadResponse(vttResponse("talk.vtt"));
    expect(player.tracks.length).to.equal(1);
    expect(player.tracks[0].src).to.contain("talk.vtt");
    expect(inserted).to.equal(0);
    expect(placeHolder.isConnected).to.equal(false);
    expect(HAXStore.__mediaCaptionTarget).to.equal(null);
  });

  it("lets any other file go on as a normal upload", async () => {
    const el = await fixture(html`<hax-tray-upload></hax-tray-upload>`);
    const player = globalThis.document.createElement("span");
    globalThis.document.body.appendChild(player);
    player.tracks = [];
    HAXStore.__mediaCaptionTarget = player;
    let inserted = 0;
    HAXStore.insertLogicFromValues = () => {
      inserted += 1;
      return true;
    };
    const res = vttResponse("notes.txt");
    res.detail.file.type = "text/plain";
    await el._fileUploadResponse(res);
    expect(player.tracks.length).to.equal(0);
    expect(inserted).to.equal(1);
    expect(HAXStore.__mediaCaptionTarget).to.equal(null);
    player.remove();
  });
});
