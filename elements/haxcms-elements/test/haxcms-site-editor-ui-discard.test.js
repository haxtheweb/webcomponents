import { expect } from "@open-wc/testing";
import { HAXCMSSiteEditorUI } from "../lib/core/haxcms-site-editor-ui.js";
import { HAXStore } from "@haxtheweb/hax-body/lib/hax-store.js";
import { store } from "../lib/core/haxcms-site-store.js";

// haxtheweb/issues#3542 D1: leaving edit mode by Cancel / Discard drops
// the selected block, so the tray stops offering its Configure form
describe("haxcms-site-editor-ui discard", () => {
  it("unselects the active block when editing is cancelled", () => {
    const sound = store.playSound;
    store.playSound = () => {};
    const p = document.createElement("p");
    document.body.appendChild(p);
    HAXStore.activeNode = p;
    const events = [];
    const ui = {
      editMode: true,
      dispatchEvent: (e) => events.push(e.type),
    };
    try {
      HAXCMSSiteEditorUI.prototype._cancelEditing.call(ui, null);
    } finally {
      store.playSound = sound;
      p.remove();
    }
    expect(HAXStore.activeNode).to.equal(null);
    expect(ui.editMode).to.equal(false);
    expect(events).to.deep.equal(["hax-cancel"]);
  });
});
