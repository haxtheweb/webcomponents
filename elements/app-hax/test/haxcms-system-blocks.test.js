import { expect, waitUntil } from "@open-wc/testing";
import { HAXStore } from "@haxtheweb/hax-body/lib/hax-store.js";
import "../lib/v2/admin/haxcms-system-settings.js";

// System settings > Blocks (haxtheweb/issues#2818): which blocks the editor
// offers across the install. The panel opens, reads the backend's answer
// from inside its data envelope, and says why a save was refused.

function fakeApi(responses, calls) {
  return {
    supportsCall: (name) =>
      Object.prototype.hasOwnProperty.call(responses, name),
    makeCall: async (name, data) => {
      calls.push({ name, data });
      return responses[name];
    },
  };
}

describe("haxcms-system-settings Blocks", () => {
  let savedApi;
  beforeEach(() => {
    savedApi = globalThis.AppHaxAPI;
  });
  afterEach(() => {
    globalThis.AppHaxAPI = savedApi;
  });

  it("is a panel that opens, not a coming-soon one", () => {
    const el = document.createElement("haxcms-system-settings");
    const blocks = el.panelList.find((p) => p.key === "blocks");
    expect(blocks).to.exist;
    expect(blocks.disabled).to.not.equal(true);
    expect(blocks.soon).to.not.equal(true);
    el._openPanel("blocks");
    expect(el.activePanel).to.equal("blocks");
  });

  it("reads the block list from inside the backend's data envelope", async () => {
    const calls = [];
    globalThis.AppHaxAPI = {
      instance: fakeApi(
        {
          systemBlocksList: {
            status: 200,
            data: {
              apps: [],
              stax: [],
              autoloader: {
                "grid-plate": "@haxtheweb/grid-plate/grid-plate.js",
                "video-player": "@haxtheweb/video-player/video-player.js",
              },
              enabledBlocks: ["grid-plate"],
              chosen: true,
            },
          },
        },
        calls,
      ),
    };
    const picker = document.createElement("haxcms-system-allowed-blocks");
    const data = await picker._fetchSystemBlocksData();
    expect(calls[0].name).to.equal("systemBlocksList");
    expect(Object.keys(data.autoloader)).to.deep.equal([
      "grid-plate",
      "video-player",
    ]);
    expect(data.enabledBlocks).to.deep.equal(["grid-plate"]);
    expect(data.apps).to.deep.equal([]);
  });

  it("says why the backend refused a save", async () => {
    const el = document.createElement("haxcms-system-settings");
    el._callAppEndpointWithData = async (keys, data) => {
      expect(keys).to.deep.equal(["saveEnabledBlocks"]);
      expect(data).to.deep.equal({ enabledBlocks: [] });
      return {
        status: 400,
        data: { message: "Turn on at least one block", reason: "no-blocks" },
      };
    };
    await el._onAllowedBlocksSaved({
      detail: { allowedBlocksDefined: true, allowedBlocks: null },
    });
    expect(el.statusMessage).to.equal("Turn on at least one block");
  });

  it("saves the chosen blocks", async () => {
    const el = document.createElement("haxcms-system-settings");
    let sent = null;
    el._callAppEndpointWithData = async (keys, data) => {
      sent = data;
      return { status: 200, data: { enabledBlocks: data.enabledBlocks } };
    };
    await el._onAllowedBlocksSaved({
      detail: {
        allowedBlocksDefined: true,
        allowedBlocks: ["grid-plate", "video-player"],
      },
    });
    expect(sent).to.deep.equal({
      enabledBlocks: ["grid-plate", "video-player"],
    });
    expect(el.statusMessage).to.equal(el.t.enabledBlocksSaved);
  });

  it("keeps the saved choice while blocks go on loading, and after a save (haxtheweb/issues#3596)", async () => {
    const saved = {
      gizmoList: HAXStore.gizmoList,
      load: HAXStore._loadAppStoreData,
    };
    const listed = (tag) =>
      waitUntil(() => picker.haxBlocks.some((b) => b.tag === tag));
    const autoloader = {
      "grid-plate": "@haxtheweb/grid-plate/grid-plate.js",
      "self-check": "@haxtheweb/self-check/self-check.js",
      "video-player": "@haxtheweb/video-player/video-player.js",
    };
    globalThis.AppHaxAPI = {
      instance: fakeApi(
        {
          systemBlocksList: {
            status: 200,
            data: {
              apps: [],
              stax: [],
              autoloader,
              enabledBlocks: ["grid-plate", "video-player"],
            },
          },
        },
        [],
      ),
    };
    const block = (tag) => ({ tag, title: tag, meta: {} });
    HAXStore._loadAppStoreData = async () => {
      HAXStore.appStoreLoaded = true;
      HAXStore.gizmoList = Object.keys(autoloader).map(block);
    };
    const picker = document.createElement("haxcms-system-allowed-blocks");
    document.body.appendChild(picker);
    try {
      await waitUntil(() => picker.__inventoryBootstrapComplete);
      await listed("self-check");
      expect(picker._isBlockChecked("self-check")).to.equal(false);
      // another block registers
      HAXStore.gizmoList = [...HAXStore.gizmoList, block("late-block")];
      await listed("late-block");
      expect(picker._isBlockChecked("self-check")).to.equal(false);
      expect(picker._isBlockChecked("grid-plate")).to.equal(true);

      picker._setBlockChecked("grid-plate", false);
      expect(picker._isBlockChanged("grid-plate")).to.equal(true);
      picker.choiceSaved(picker._allowedBlocksForSave());
      expect(picker._isBlockChanged("grid-plate")).to.equal(false);
      HAXStore.gizmoList = [...HAXStore.gizmoList, block("later-block")];
      await listed("later-block");
      expect(Array.from(picker.allowedBlocks)).to.deep.equal(["video-player"]);
      // a block without a description says nothing about it
      expect(picker.shadowRoot.querySelector(".block-description")).to.equal(
        null,
      );
    } finally {
      picker.remove();
      HAXStore.gizmoList = saved.gizmoList;
      HAXStore._loadAppStoreData = saved.load;
    }
  });
});
