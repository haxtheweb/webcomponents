// The getting started welcome (haxtheweb/issues#3435): it opens on its own on
// a person's first visit only (on their first site), and gets out of the way when a top
// bar menu opens.
import { fixture, expect, html, waitUntil } from "@open-wc/testing";
import "../lib/core/haxcms-site-editor-ui.js";
import { store } from "../lib/core/haxcms-site-store.js";
import { UserScaffoldInstance } from "@haxtheweb/user-scaffold/user-scaffold.js";
import { SuperDaemonInstance } from "@haxtheweb/super-daemon/super-daemon.js";
import { HAXStore } from "@haxtheweb/hax-body/lib/hax-store.js";
import { loadAuditRules } from "../lib/core/utils/haxcms-page-audit.js";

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

  it("remembers the first visit per person, on any site", () => {
    const first = element._welcomeSeenKey();
    expect(first).to.contain("welcome-tester");
    expect(element._welcomeShouldAutoOpen(), "first visit").to.equal(true);
    UserScaffoldInstance.writeMemory(first, true, "long");
    expect(element._welcomeShouldAutoOpen(), "second visit").to.equal(false);
    // the same person on another site: they know it already
    const savedManifest = store.manifest;
    store.manifest = { ...(savedManifest || {}), id: "another-site" };
    expect(element._welcomeSeenKey()).to.equal(first);
    expect(element._welcomeShouldAutoOpen(), "another site").to.equal(false);
    store.manifest = savedManifest;
    // another person still gets it once
    store.userData = { userName: "someone-else" };
    expect(element._welcomeSeenKey()).to.not.equal(first);
    expect(element._welcomeShouldAutoOpen(), "other person").to.equal(true);
    UserScaffoldInstance.deleteMemory(first, "long");
  });

  // haxtheweb/issues#3542 D7: the record was once kept per site
  it("honors the old per-site record of having seen it", () => {
    const old = element._welcomeSeenKey() + ":some-site";
    expect(element._welcomeShouldAutoOpen()).to.equal(true);
    UserScaffoldInstance.writeMemory(old, true, "long");
    try {
      expect(element._welcomeShouldAutoOpen()).to.equal(false);
      // another person's old record does not count
      store.userData = { userName: "someone-else" };
      expect(element._welcomeShouldAutoOpen()).to.equal(true);
    } finally {
      UserScaffoldInstance.deleteMemory(old, "long");
    }
  });

  it("never opens on its own after Don't show this welcome again", () => {
    UserScaffoldInstance.writeMemory("hasSeenHaxWelcome", true, "long");
    expect(element._welcomeShouldAutoOpen()).to.equal(false);
    UserScaffoldInstance.deleteMemory("hasSeenHaxWelcome", "long");
  });

  // haxtheweb/issues#3520: on a slow load the welcome opened while the
  // author was already typing and took the keyboard mid-word
  describe("waits for an idle author", () => {
    let savedTimeout;
    let savedReady;
    let pending;
    // run checkAndTriggerWelcomeProgram with its timer captured, so the
    // test decides when the welcome's delayed check runs
    const schedule = () => {
      pending = [];
      const realTimeout = globalThis.setTimeout;
      globalThis.setTimeout = (fn, ms) => {
        pending.push(fn);
        return 0;
      };
      try {
        element.checkAndTriggerWelcomeProgram();
      } finally {
        globalThis.setTimeout = realTimeout;
      }
      expect(pending.length, "the welcome is scheduled").to.equal(1);
      return pending[0];
    };
    beforeEach(() => {
      savedTimeout = globalThis.setTimeout;
      savedReady = store.appReady;
      store.appReady = true;
    });
    afterEach(() => {
      globalThis.setTimeout = savedTimeout;
      store.appReady = savedReady;
      element._stopWatchingAuthorInput();
    });

    it("stays shut, and unseen, once the author starts typing", async () => {
      const run = schedule();
      globalThis.document.body.dispatchEvent(
        new KeyboardEvent("keydown", { key: "T", bubbles: true }),
      );
      run();
      expect(SuperDaemonInstance.opened).to.equal(false);
      expect(
        UserScaffoldInstance.readMemory(element._welcomeSeenKey()),
        "still offered on a later visit",
      ).to.not.equal(true);
    });

    it("stays shut once the author clicks", async () => {
      const run = schedule();
      globalThis.document.body.dispatchEvent(
        new PointerEvent("pointerdown", { bubbles: true }),
      );
      run();
      expect(SuperDaemonInstance.opened).to.equal(false);
    });

    // haxtheweb/issues#3542 D7: it opened over Site Settings or a report
    it("waits for an open dialog or admin view to close", async () => {
      // run a scheduled step, catching the step it schedules next
      const step = (fn) => {
        const next = [];
        const realTimeout = globalThis.setTimeout;
        globalThis.setTimeout = (f) => {
          next.push(f);
          return 0;
        };
        try {
          fn();
        } finally {
          globalThis.setTimeout = realTimeout;
        }
        return next[0];
      };
      const savedAdmin = store.adminMode;
      try {
        store.adminMode = true;
        let run = step(schedule());
        expect(SuperDaemonInstance.opened, "not over the admin view").to.equal(
          false,
        );
        expect(run, "tries again later").to.be.a("function");
        // using the open view is not starting work on the page
        globalThis.document.body.dispatchEvent(
          new PointerEvent("pointerdown", { bubbles: true }),
        );
        run = step(run);
        expect(run, "still waiting").to.be.a("function");
        store.adminMode = false;
        // closed: it gives the author a moment, then opens
        run = step(run);
        expect(SuperDaemonInstance.opened).to.equal(false);
        step(run);
        expect(
          UserScaffoldInstance.readMemory(element._welcomeSeenKey()),
          "opened once the view closed",
        ).to.equal(true);
      } finally {
        store.adminMode = savedAdmin;
      }
    });

    it("opens for an author who has not started yet", async () => {
      const run = schedule();
      run();
      expect(
        UserScaffoldInstance.readMemory(element._welcomeSeenKey()),
        "opened and marked seen",
      ).to.equal(true);
    });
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

  it("does not interrupt an author who is already editing or typing", async () => {
    const savedEdit = store.editMode;
    try {
      expect(element._authorIsBusy(), "idle").to.equal(false);
      store.editMode = true;
      expect(element._authorIsBusy(), "edit mode").to.equal(true);
      store.editMode = false;
      // focus in an editable block, here inside a shadow root
      const host = document.createElement("div");
      document.body.appendChild(host);
      const root = host.attachShadow({ mode: "open" });
      const p = document.createElement("p");
      p.contentEditable = "true";
      p.textContent = "typing here";
      root.appendChild(p);
      p.focus();
      expect(element._authorIsBusy(), "typing in a block").to.equal(true);
      p.blur();
      host.remove();
      const input = document.createElement("input");
      document.body.appendChild(input);
      input.focus();
      expect(element._authorIsBusy(), "typing in a field").to.equal(true);
      input.remove();
      expect(element._authorIsBusy(), "idle again").to.equal(false);
    } finally {
      store.editMode = savedEdit;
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

  describe("page check chip (haxtheweb/issues#3437)", () => {
    let savedPreview;
    beforeEach(() => {
      savedPreview = element.previewMode;
      element.previewMode = false;
    });
    afterEach(() => {
      element.previewMode = savedPreview;
      element.auditStatus = "";
      element.auditFindings = [];
    });

    it("opening a finding waits for the page to be in the editor", async () => {
      const before = {
        editMode: store.editMode,
        editor: store.cmsSiteEditor.instance,
        body: HAXStore.activeHaxBody,
        node: HAXStore.activeNode,
      };
      const body = document.createElement("div");
      body.innerHTML = "<h2>Old copy</h2>";
      body.haxToContent = async () => body.innerHTML;
      document.body.appendChild(body);
      // the editor only knows of an import once the store is in edit mode
      const asked = [];
      let release;
      try {
        store.editMode = false;
        await element.updateComplete;
        store.cmsSiteEditor.instance = {
          whenEditModeReady: () => {
            asked.push(store.editMode);
            return new Promise((resolve) => {
              release = resolve;
            });
          },
        };
        HAXStore.activeHaxBody = body;
        HAXStore.activeNode = null;
        const opened = element._openAuditFinding({
          kind: "headingSkip",
          tag: "h2",
          index: 0,
        });
        await waitUntil(() => asked.length);
        expect(asked).to.deep.equal([true]);
        expect(HAXStore.activeNode).to.equal(null);
        body.innerHTML = "<h2>New copy</h2>";
        release();
        await opened;
        expect(HAXStore.activeNode).to.equal(body.querySelector("h2"));
      } finally {
        HAXStore.activeNode = before.node;
        HAXStore.activeHaxBody = before.body;
        store.cmsSiteEditor.instance = before.editor;
        store.editMode = before.editMode;
        body.remove();
      }
    });

    it("checks the saved page while viewing", async () => {
      await element._auditSaved(
        '<h2>One</h2><h4>Skip</h4><img src="files/a.png">',
      );
      expect(element.auditStatus).to.equal("fix");
      expect(element.auditFindings.map((f) => f.kind)).to.deep.equal([
        "headingSkip",
        "alt",
      ]);
      await element.updateComplete;
      const button = element.shadowRoot.querySelector("#auditbutton");
      expect(button.dataset.status).to.equal("fix");
      // state is never color alone: the badge shape, the count and the
      // label say it too (DDD indicator contract)
      const status = button.querySelector(".audit-status .ddd-indicator");
      expect(status.dataset.shape).to.equal("alert");
      expect(status.dataset.tone).to.equal("error");
      expect(button.hasAttribute("data-has-count")).to.equal(true);
      expect(
        button.querySelector(".audit-count text").textContent.trim(),
      ).to.equal("2");
      expect(button.getAttribute("aria-label")).to.equal(
        "Page check: 2 to fix, 0 to check",
      );
    });

    it("beats once when the page gets worse, and not when it gets better", async () => {
      await element._auditSaved("<h2>Fine</h2><p>Text</p>");
      await element._auditSaved('<h2>One</h2><img src="files/a.png">');
      await element.updateComplete;
      const badge = () =>
        element.shadowRoot.querySelector(
          "#auditbutton .audit-status .ddd-indicator",
        );
      expect(badge().classList.contains("ddd-motion-beat")).to.equal(true);
      element.__auditBeat = false;
      await element._auditSaved("<h2>Fine</h2><p>Text</p>");
      await element.updateComplete;
      expect(element.__auditBeat).to.equal(false);
      expect(badge().dataset.shape).to.equal("check");
    });

    it("shows a working badge while the rules load", async () => {
      element.auditStatus = "checking";
      await element.updateComplete;
      const button = element.shadowRoot.querySelector("#auditbutton");
      expect(
        button.querySelector(".audit-status .ddd-indicator").dataset.shape,
      ).to.equal("arc");
      expect(button.getAttribute("aria-label")).to.contain("checking");
    });

    it("is green with no findings", async () => {
      await element._auditSaved("<h2>Fine</h2><p>Text</p>");
      await element.updateComplete;
      expect(element.auditStatus).to.equal("ok");
      expect(
        element.shadowRoot
          .querySelector("#auditbutton")
          .getAttribute("aria-label"),
      ).to.equal("Page check: No known issues on this page");
    });

    it("lists each finding in its menu", async () => {
      await element._auditSaved(
        '<video-player source="files/a.mp4"></video-player>',
      );
      await element.updateComplete;
      const labels = Array.from(
        element.shadowRoot.querySelectorAll(
          "#auditmenu app-hax-user-menu-button.audit-finding",
        ),
      ).map((b) => b.getAttribute("label"));
      expect(labels).to.deep.equal([
        "Media has no title",
        "Video has no captions",
      ]);
    });

    it("gives Configure fields live verdicts", async () => {
      element._registerFieldFeedback(await loadAuditRules());
      const img = document.createElement("img");
      img.setAttribute("src", "files/a.png");
      expect(HAXStore.fieldFeedback("alt", "a.png", img)).to.include({
        status: "fix",
        label: "Fix",
      });
      expect(HAXStore.fieldFeedback("alt", "A red barn", img).status).to.equal(
        "ok",
      );
      const vp = document.createElement("video-player");
      expect(HAXStore.fieldFeedback("mediaTitle", "", vp).status).to.equal(
        "fix",
      );
      expect(HAXStore.fieldFeedback("mediaTitle", "Video", vp).status).to.equal(
        "check",
      );
      // decorative: a switch under the verdict, stored on the image
      const blank = document.createElement("img");
      blank.setAttribute("src", "files/b.png");
      blank.setAttribute("alt", "");
      const verdict = HAXStore.fieldFeedback("alt", "", blank);
      expect(verdict.status).to.equal("check");
      expect(verdict.toggle.label).to.equal(
        "Decorative image (no alt text needed)",
      );
      expect(verdict.toggle.checked).to.equal(false);
      verdict.toggle.onChange(true);
      expect(blank.hasAttribute("data-decorative-image")).to.equal(true);
      expect(blank.getAttribute("alt")).to.equal("");
      const marked = HAXStore.fieldFeedback("alt", "", blank);
      expect(marked.status).to.equal("ok");
      expect(marked.toggle.checked).to.equal(true);
      marked.toggle.onChange(false);
      expect(blank.hasAttribute("data-decorative-image")).to.equal(false);
      // inside a link the image is the link's name: no switch
      const link = document.createElement("a");
      link.setAttribute("href", "/x");
      link.appendChild(blank);
      expect(HAXStore.fieldFeedback("alt", "", blank).toggle).to.equal(null);
      // not an image: no verdict
      expect(
        HAXStore.fieldFeedback("alt", "x", document.createElement("p")),
      ).to.equal(null);
    });
  });
});
