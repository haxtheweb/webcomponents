// The getting started welcome (haxtheweb/issues#3435): it opens on its own on
// an author's first visit to a site only, and gets out of the way when a top
// bar menu opens.
import { fixture, expect, html, waitUntil } from "@open-wc/testing";
import "../lib/core/haxcms-site-editor-ui.js";
import { store } from "../lib/core/haxcms-site-store.js";
import { UserScaffoldInstance } from "@haxtheweb/user-scaffold/user-scaffold.js";
import { SuperDaemonInstance } from "@haxtheweb/super-daemon/super-daemon.js";

describe("haxcms-site-editor-ui welcome", () => {
  let element;
  let saved;

  beforeEach(async () => {
    saved = {
      jwt: store.jwt,
      manifest: store.manifest,
      userData: store.userData,
      dismissed: UserScaffoldInstance.readMemory("hasSeenHaxWelcome"),
    };
    store.jwt = "welcome-test-jwt";
    store.userData = { userName: "welcome-tester" };
    UserScaffoldInstance.deleteMemory("hasSeenHaxWelcome", "long");
    element = await fixture(
      html`<haxcms-site-editor-ui></haxcms-site-editor-ui>`,
    );
    await element.updateComplete;
  });

  afterEach(() => {
    SuperDaemonInstance.close();
    UserScaffoldInstance.deleteMemory(element._welcomeSeenKey(), "long");
    if (saved.dismissed) {
      UserScaffoldInstance.writeMemory("hasSeenHaxWelcome", true, "long");
    }
    store.jwt = saved.jwt;
    store.userData = saved.userData;
  });

  it("remembers the first visit per site and per author", () => {
    const first = element._welcomeSeenKey();
    expect(first).to.contain("welcome-tester");
    expect(element._welcomeShouldAutoOpen(), "first visit").to.equal(true);
    UserScaffoldInstance.writeMemory(first, true, "long");
    expect(element._welcomeShouldAutoOpen(), "second visit").to.equal(false);
    // another author on the same site still gets it once
    store.userData = { userName: "someone-else" };
    expect(element._welcomeSeenKey()).to.not.equal(first);
    expect(element._welcomeShouldAutoOpen(), "other author").to.equal(true);
  });

  it("never opens on its own after Don't show this welcome again", () => {
    UserScaffoldInstance.writeMemory("hasSeenHaxWelcome", true, "long");
    expect(element._welcomeShouldAutoOpen()).to.equal(false);
    UserScaffoldInstance.deleteMemory("hasSeenHaxWelcome", "long");
  });

  it("closes when the Site Settings menu or the user menu opens", async () => {
    for (const menu of ["siteMenuOpen", "userMenuOpen"]) {
      SuperDaemonInstance.opened = true;
      await SuperDaemonInstance.runProgram(
        "",
        "CMS",
        { operation: "welcome", searchOnShortcut: true },
        async () => [],
        "Show getting started tasks",
      );
      expect(element._welcomeShowing(), `${menu}: welcome showing`).to.equal(
        true,
      );
      element[menu] = true;
      await element.updateComplete;
      await waitUntil(
        () => !SuperDaemonInstance.opened,
        `${menu} opening closes the welcome`,
      );
      element[menu] = false;
      await element.updateComplete;
    }
  });

  it("leaves Merlin alone when it shows something else", async () => {
    SuperDaemonInstance.opened = true;
    await SuperDaemonInstance.runProgram(
      "",
      "CMS",
      { operation: "file-upload" },
      async () => [],
      "Upload",
    );
    element.siteMenuOpen = true;
    await element.updateComplete;
    expect(SuperDaemonInstance.opened).to.equal(true);
    element.siteMenuOpen = false;
  });

  describe("alt text notice (haxtheweb/issues#3437)", () => {
    let shown;
    let savedReady;
    const listen = (e) => {
      shown = e.detail;
    };
    beforeEach(() => {
      shown = null;
      savedReady = store.appReady;
      store.appReady = true;
      globalThis.addEventListener("haxcms-toast-show", listen);
    });
    afterEach(() => {
      globalThis.removeEventListener("haxcms-toast-show", listen);
      store.appReady = savedReady;
    });

    it("says how many images need alt text, with Review", () => {
      element.altTextNotice(3, null);
      expect(shown.text).to.equal("3 images on this page need alt text");
      expect(shown.tone).to.equal("warning");
      const labels = [...shown.slot.childNodes].map((b) => b.textContent);
      expect(labels).to.deep.equal(["Review"]);
    });

    it("offers Mark as decorative for the one image being edited", () => {
      const img = document.createElement("img");
      element.altTextNotice(1, img);
      expect(shown.text).to.equal("1 image on this page needs alt text");
      const buttons = [...shown.slot.childNodes];
      expect(buttons.map((b) => b.textContent)).to.deep.equal([
        "Review",
        "Mark as decorative",
      ]);
      buttons[1].click();
      expect(img.getAttribute("alt")).to.equal("");
    });

    it("says nothing for zero", () => {
      element.altTextNotice(0, null);
      expect(shown).to.equal(null);
    });
  });
});
