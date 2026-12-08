import { fixture, expect, html, oneEvent, waitUntil } from "@open-wc/testing";

import "../lib/hax-picker.js";
import { HAXStore } from "../lib/hax-store.js";

describe("hax-picker", () => {
  let el;
  beforeEach(async () => {
    el = await fixture(html`<hax-picker></hax-picker>`);
    await el.updateComplete;
  });

  it("instantiates with default props", () => {
    expect(el.tagName.toLowerCase()).to.equal("hax-picker");
    expect(el._elements).to.deep.equal([]);
    expect(el.selectionList).to.deep.equal([]);
    expect(el.pickerType).to.equal("gizmo");
    expect(el.activePreview).to.be.null;
  });

  describe("buildOptions gizmo type", () => {
    it("builds selectionList from gizmo elements", () => {
      const elements = [
        {
          gizmo: {
            icon: "icons:add",
            title: "Add",
            color: "blue",
            tag: "my-element",
            keywords: ["text", "content"],
          },
        },
        {
          gizmo: {
            icon: "icons:edit",
            title: "Edit",
            color: "red",
            tag: "edit-element",
            keywords: ["image"],
          },
        },
      ];
      el.buildOptions(elements, "element", "Pick one", "gizmo");
      expect(el.pickerType).to.equal("gizmo");
      expect(el.selectionList.length).to.equal(2);
      expect(el.selectionList[0].title).to.equal("Add");
      expect(el.selectionList[0].tag).to.equal("my-element");
      expect(el.selectionList[0].keywords).to.deep.equal(["text", "content"]);
    });

    it("populates keywords from gizmo keywords", () => {
      const elements = [
        {
          gizmo: {
            icon: "i",
            title: "T",
            color: "c",
            tag: "tag",
            keywords: ["Alpha", "Beta"],
          },
        },
      ];
      el.buildOptions(elements, "element", "Pick", "gizmo");
      expect(el.keywords).to.have.property("alpha");
      expect(el.keywords).to.have.property("beta");
    });
  });

  describe("buildOptions app type", () => {
    it("builds selectionList from app elements", () => {
      const elements = [
        {
          details: {
            icon: "app:icon",
            title: "App1",
            color: "green",
            tags: ["media", "video"],
          },
        },
      ];
      el.buildOptions(elements, "app", "Pick app", "app");
      expect(el.pickerType).to.equal("app");
      expect(el.selectionList.length).to.equal(1);
      expect(el.selectionList[0].title).to.equal("App1");
    });
  });

  describe("buildOptions default type", () => {
    it("passes elements through unchanged for unknown type", () => {
      const elements = [{ title: "raw" }];
      el.buildOptions(elements, "element", "Pick", "unknown");
      expect(el.selectionList).to.deep.equal(elements);
    });
  });

  describe("_isFiltered", () => {
    it("returns true when filter is off", () => {
      el.filterOn = false;
      el.filters = [];
      expect(el._isFiltered(["a", "b"])).to.equal(true);
    });

    it("returns true when filters is empty", () => {
      el.filterOn = true;
      el.filters = [];
      expect(el._isFiltered(["a", "b"])).to.equal(true);
    });

    it("returns true when keywords match a filter", () => {
      el.filterOn = true;
      el.filters = ["text"];
      expect(el._isFiltered(["text", "image"])).to.equal(true);
    });

    it("returns false when keywords do not match any filter", () => {
      el.filterOn = true;
      el.filters = ["video"];
      expect(el._isFiltered(["text", "image"])).to.equal(false);
    });
  });

  describe("_selected", () => {
    // hax-store listens for hax-insert-content at the window level (via its
    // __winEvents wiring) and processes the real dispatch from _selected.
    // No hax-body is registered in this harness so the store's replace path
    // would throw an unhandled rejection. Stub the singleton the same way
    // hax-store.test.js does; these tests only verify the picker's dispatch.
    let originalActiveHaxBody;
    beforeEach(() => {
      originalActiveHaxBody = HAXStore.activeHaxBody;
      HAXStore.activeHaxBody = {
        haxInsert() {},
        haxReplaceNode() {},
      };
    });
    afterEach(() => {
      HAXStore.activeHaxBody = originalActiveHaxBody;
    });

    it("dispatches hax-insert-content for gizmo type", async () => {
      el.pickerType = "gizmo";
      el._elements = [{ tag: "test-tag" }];
      const listener = oneEvent(el, "hax-insert-content");
      const fakeEvent = {
        target: { getAttribute: () => "0" },
        preventDefault: () => {},
        stopPropagation: () => {},
      };
      el._selected(fakeEvent);
      const e = await listener;
      expect(e.detail.tag).to.equal("test-tag");
      expect(e.detail.replace).to.equal(true);
    });

    it("dispatches hax-app-picker-selection for app type", async () => {
      el.pickerType = "app";
      el._elements = [{ details: { tag: "app1" } }];
      const listener = oneEvent(el, "hax-app-picker-selection");
      const fakeEvent = {
        target: { getAttribute: () => "0" },
        preventDefault: () => {},
        stopPropagation: () => {},
      };
      el._selected(fakeEvent);
      const e = await listener;
      expect(e.detail).to.deep.equal({ details: { tag: "app1" } });
    });
  });

  describe("options look like the file drop chooser", () => {
    const gizmos = () => [
      {
        tag: "video-player",
        gizmo: {
          icon: "av:play-circle-filled",
          title: "Video",
          description: "Play a video with captions",
          tag: "video-player",
          keywords: ["media"],
        },
      },
      {
        tag: "audio-player",
        gizmo: {
          icon: "av:music-video",
          title: "Audio",
          tag: "audio-player",
          keywords: ["media", "sound"],
        },
      },
      {
        tag: "iframe-loader",
        gizmo: {
          icon: "hax:iframe",
          title: "Iframe",
          tag: "iframe-loader",
          keywords: ["embed"],
        },
      },
    ];
    beforeEach(() => {
      el._isCurrent = () => false;
    });

    it("shows each option as a row with its name, line and number key", async () => {
      el.buildOptions(gizmos(), "element", "Change to", "gizmo");
      await el.updateComplete;
      const rows = [...el.shadowRoot.querySelectorAll("button.choice")];
      expect(rows.length).to.equal(3);
      expect(rows[0].querySelector(".choice-label").textContent).to.equal(
        "Video",
      );
      expect(rows[0].querySelector(".choice-desc").textContent.trim()).to.equal(
        "Play a video with captions",
      );
      expect(rows[1].querySelector(".choice-desc")).to.equal(null);
      expect(rows.map((r) => r.dataset.key)).to.deep.equal(["1", "2", "3"]);
    });

    it("marks the current block and leaves it out of the number keys", async () => {
      el._isCurrent = (element) => element.tag === "video-player";
      el.buildOptions(gizmos(), "element", "Change to", "gizmo");
      await el.updateComplete;
      const rows = [...el.shadowRoot.querySelectorAll("button.choice")];
      expect(rows[0].disabled).to.equal(true);
      expect(rows[0].querySelector(".current").textContent).to.equal("Current");
      expect(rows.map((r) => r.dataset.key)).to.deep.equal(["", "1", "2"]);
    });

    it("has a labelled filters button that says whether it is open", async () => {
      el.buildOptions(gizmos(), "element", "Change to", "gizmo");
      await el.updateComplete;
      const button = el.shadowRoot.querySelector("#filters button");
      expect(button.textContent.trim()).to.equal("Show filters");
      expect(button.getAttribute("aria-expanded")).to.equal("false");
      button.click();
      await el.updateComplete;
      expect(button.textContent.trim()).to.equal("Hide filters");
      expect(button.getAttribute("aria-expanded")).to.equal("true");
      expect(el.shadowRoot.querySelector("#hax-gizmo-filters").hidden).to.equal(
        false,
      );
    });

    it("moves with arrow keys and picks by number", async () => {
      const original = HAXStore.activeHaxBody;
      HAXStore.activeHaxBody = { haxInsert() {}, haxReplaceNode() {} };
      try {
        el.buildOptions(gizmos(), "element", "Change to", "gizmo");
        await el.updateComplete;
        const root = el.shadowRoot;
        const rows = [...root.querySelectorAll("button.choice")];
        await waitUntil(() => root.activeElement === rows[0]);
        const list = root.querySelector("ul");
        list.dispatchEvent(
          new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }),
        );
        expect(root.activeElement).to.equal(rows[1]);
        list.dispatchEvent(
          new KeyboardEvent("keydown", { key: "ArrowUp", bubbles: true }),
        );
        list.dispatchEvent(
          new KeyboardEvent("keydown", { key: "ArrowUp", bubbles: true }),
        );
        expect(root.activeElement).to.equal(rows[2]);
        const listener = oneEvent(el, "hax-insert-content");
        list.dispatchEvent(
          new KeyboardEvent("keydown", { key: "2", bubbles: true }),
        );
        const e = await listener;
        expect(e.detail.tag).to.equal("audio-player");
        expect(e.detail.replace).to.equal(true);
      } finally {
        HAXStore.activeHaxBody = original;
      }
    });

    it("is accessible", async () => {
      el.buildOptions(gizmos(), "element", "Change to", "gizmo");
      await el.updateComplete;
      await expect(el).shadowDom.to.be.accessible();
    });
  });

  describe("close", () => {
    it("dispatches simple-modal-hide and resets activePreview", async () => {
      el.activePreview = 3;
      const listener = oneEvent(globalThis, "simple-modal-hide");
      el.close();
      const e = await listener;
      expect(e.type).to.equal("simple-modal-hide");
      expect(el.activePreview).to.be.null;
    });
  });
});
