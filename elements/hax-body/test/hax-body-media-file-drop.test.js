// Audio/video files dropped from the computer onto a player that is not in
// a playlist wait below it and are asked about once uploaded (replace, add
// below, make a playlist), the way an image dropped on an image is; they
// are not wrapped into a playlist the moment they land. A drop on a
// playlist still joins that playlist.
import { fixture, expect, html } from "@open-wc/testing";
import "../hax-body.js";
import { HAXStore } from "../lib/hax-store.js";

// edit mode is on once the body has rendered and painted with it
const settle = async (body) => {
  await body.updateComplete;
  await new Promise((r) => requestAnimationFrame(r));
};

function dropFiles(target, files) {
  const dataTransfer = new DataTransfer();
  files.forEach((f) => dataTransfer.items.add(f));
  const e = new DragEvent("drop", {
    bubbles: true,
    cancelable: true,
    composed: true,
    dataTransfer,
  });
  target.dispatchEvent(e);
}

describe("hax-body media file drop", () => {
  let body, savedTray, placeholders;
  const capture = (e) => placeholders.push(e.detail.placeHolderElement);
  before(() => {
    savedTray = HAXStore.haxTray;
    if (!HAXStore.haxTray) HAXStore.haxTray = { trayDetail: "" };
    globalThis.addEventListener("place-holder-file-drop", capture);
  });
  after(() => {
    HAXStore.haxTray = savedTray;
    globalThis.removeEventListener("place-holder-file-drop", capture);
  });
  beforeEach(() => {
    placeholders = [];
    HAXStore.__mediaDropTarget = null;
  });

  it("waits below a lone player instead of making a playlist", async () => {
    body = await fixture(html`
      <hax-body>
        <video-player source="files/a.mp4"></video-player>
        <p>After</p>
      </hax-body>
    `);
    body.editMode = true;
    await settle(body);
    const player = body.querySelector("video-player");
    dropFiles(player, [new File(["x"], "b.mp4", { type: "video/mp4" })]);
    expect(body.querySelector("media-playlist")).to.equal(null);
    expect(HAXStore.__mediaDropTarget).to.equal(player);
    expect(placeholders.length).to.equal(1);
    expect(placeholders[0].tagName).to.equal("P");
    expect(player.nextElementSibling).to.equal(placeholders[0]);
    placeholders[0].remove();
    body.editMode = false;
  });

  it("joins a playlist it is dropped on", async () => {
    body = await fixture(html`
      <hax-body>
        <media-playlist>
          <video-player source="files/a.mp4"></video-player>
        </media-playlist>
      </hax-body>
    `);
    body.editMode = true;
    await settle(body);
    const playlist = body.querySelector("media-playlist");
    dropFiles(playlist.querySelector("video-player"), [
      new File(["x"], "b.mp3", { type: "audio/mpeg" }),
    ]);
    expect(HAXStore.__mediaDropTarget).to.equal(null);
    expect(placeholders.length).to.equal(1);
    expect(placeholders[0].tagName).to.equal("AUDIO-PLAYER");
    expect(placeholders[0].parentNode).to.equal(playlist);
    body.editMode = false;
  });
});
