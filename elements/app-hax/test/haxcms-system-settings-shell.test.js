import { expect, waitUntil } from "@open-wc/testing";
import "../lib/v2/admin/haxcms-system-settings.js";

async function selectAccount(code) {
  await waitUntil(() => code.shadowRoot.querySelector(".target-dialog")?.open);
  const dialog = code.shadowRoot.querySelector(".target-dialog");
  dialog.querySelector(".scope-picker")._select({ value: "user" });
  const next = dialog.querySelector(".target-continue");
  await waitUntil(() => !next.disabled);
  next.click();
}

describe("haxcms-system-settings HAX UI shell", () => {
  let el;

  beforeEach(() => {
    el = document.createElement("haxcms-system-settings");
  });

  afterEach(() => el.remove());

  it("opens on Status and sends the old launcher route there", () => {
    expect(el.activePanel).to.equal("status");
    expect(el._normalizePanelKey("dashboard")).to.equal("status");
    expect(el._normalizePanelKey("")).to.equal("status");
    expect(el._normalizePanelKey("not-a-panel")).to.equal("status");
    expect(el._normalizePanelKey("themes")).to.equal("themes");
  });

  it("lists what works before what is coming soon", () => {
    const keys = (group) =>
      el.panelList.filter((p) => p.group === group).map((p) => p.key);
    // Blocks stays where it is in the primary list
    expect(keys("primary")).to.deep.equal([
      "status",
      "skeletons",
      "themes",
      "blocks",
    ]);
    expect(keys("advanced")).to.deep.equal([
      "media",
      "configuration",
      "integrations",
      "custom-code",
    ]);
  });

  it("enables global custom code and delegates dirty state to its workspace", async () => {
    el.__customCodeAPI = {
      source: async () => ({ javascript: "", css: "" }),
      hasAuthorization: () => false,
      sites: async () => ({
        sites: [{ key: "one", title: "Site One" }],
        operations: {},
      }),
      dispose() {},
    };
    expect(el.panelMap["custom-code"].disabled).to.equal(false);
    el.activePanel = "custom-code";
    document.body.appendChild(el);
    await el.updateComplete;
    const code = el.shadowRoot.querySelector("custom-code");
    expect(code).not.to.equal(null);
    expect(code.workspace).to.equal(undefined);
    await selectAccount(code);
    await waitUntil(() => el.shadowRoot.querySelector(".ftr .save-button"));
    const footer = el.shadowRoot.querySelector(".ftr");
    const body = el.shadowRoot.querySelector(".body");
    expect(body.nextElementSibling === footer).to.equal(true);
    expect(body.contains(footer)).to.equal(false);
    expect(code.externalActions).to.equal(true);
    expect(
      Array.from(code.shadowRoot.children).some((child) =>
        child.matches(".panel-actions"),
      ),
    ).to.equal(false);
    Object.defineProperty(code, "dirty", {
      configurable: true,
      get: () => true,
    });
    expect(el.needsLeaveCheck).to.equal(true);
    code.shadowRoot.querySelector(".scope-picker")._select({ value: "site" });
    const switchPrompt = () =>
      code.shadowRoot.querySelector("haxcms-admin-confirm")?.shadowRoot;
    await waitUntil(() => switchPrompt()?.querySelector("dialog")?.open);
    expect(code.shadowRoot.querySelector(".target-dialog")).to.equal(null);
    let left = false;
    el._navigatePanel("media");
    expect(el._pendingPanel).to.equal("media");
    await waitUntil(() => !code.targetSwitchPending);
    expect(switchPrompt()).to.equal(undefined);
    el._closeLeavePrompt();
    await el.updateComplete;
    await code.updateComplete;
    code.shadowRoot.querySelector(".scope-picker")._select({ value: "site" });
    await waitUntil(() => switchPrompt()?.querySelector("dialog")?.open);
    switchPrompt().querySelector(".discard-leave").click();
    await waitUntil(
      () => code.shadowRoot.querySelector(".target-dialog")?.open,
    );
    expect(el.requestLeave(() => (left = true))).to.equal(false);
    expect(left).to.equal(false);
    expect(el._pendingPanel).to.equal("custom-code");
    await code.updateComplete;
    expect(code.shadowRoot.querySelector(".target-dialog")).to.equal(null);
    expect(el.activePanel).to.equal("custom-code");
    el.remove();
  });

  it("returns to the previous panel and restores rail focus when scope selection is canceled", async () => {
    el.__customCodeAPI = { dispose() {} };
    el.activePanel = "media";
    document.body.appendChild(el);
    try {
      await el.updateComplete;
      el._openPanel("custom-code");
      await el.updateComplete;
      const code = el.shadowRoot.querySelector("custom-code");
      await waitUntil(
        () => code.shadowRoot.querySelector(".target-dialog")?.open,
      );
      const buttons = el.shadowRoot.querySelectorAll(".ftr button");
      expect(buttons.length).to.equal(3);
      expect(Array.from(buttons, (button) => button.disabled)).to.deep.equal([
        true,
        true,
        true,
      ]);
      code.shadowRoot.querySelector(".target-cancel").click();
      await waitUntil(() => el.shadowRoot.activeElement?.title === "JS/CSS");
      expect(el.activePanel).to.equal("media");
      expect(el.shadowRoot.querySelector("custom-code")).to.equal(null);
      expect(el.shadowRoot.querySelector(".leave")).to.equal(null);
    } finally {
      el.remove();
    }
  });

  it("keeps code actions below the scrollable body and connected to the workspace", async () => {
    const saves = [];
    el.__customCodeAPI = {
      source: async () => ({ javascript: "", css: "" }),
      history: async () => ({ revisions: [] }),
      hasAuthorization: () => true,
      save: async (snapshot) => {
        saves.push(snapshot);
        return { revision: { id: "saved" } };
      },
      dispose() {},
    };
    el.activePanel = "custom-code";
    el.style.height = "600px";
    document.body.appendChild(el);
    try {
      await el.updateComplete;
      const code = el.shadowRoot.querySelector("custom-code");
      await selectAccount(code);
      await waitUntil(() => code.workspace && code.workspace._sourceLoaded);
      const css = "body { color: blue; }";
      await code.workspace._replaceDraft("css", css);
      code.workspace._setLanguage("css");
      await waitUntil(() => {
        const button = el.shadowRoot.querySelector(".ftr .save-button");
        return button && !button.disabled;
      });
      const body = el.shadowRoot.querySelector(".body");
      const footer = el.shadowRoot.querySelector(".ftr");
      const before = footer.getBoundingClientRect();
      expect(body.getBoundingClientRect().bottom).to.be.at.most(before.top + 1);
      body.scrollTop = body.scrollHeight;
      expect(footer.getBoundingClientRect().top).to.be.closeTo(before.top, 1);
      const footerButtons = Array.from(footer.querySelectorAll("button"));
      expect(el.requestLeave(() => {})).to.equal(false);
      await waitUntil(() => footerButtons.every((button) => button.disabled));
      el.shadowRoot.querySelector("#leave-stay").click();
      await waitUntil(() => footerButtons.every((button) => !button.disabled));
      expect(code.workspace._readDrafts().css).to.equal(css);
      footer.querySelector(".save-button").click();
      await waitUntil(() => saves.length === 1 && !code.saving);
      expect(saves).to.deep.equal([{ language: "css", code: css }]);
      expect(code.dirty).to.equal(false);
      await waitUntil(() =>
        el.shadowRoot
          .querySelector(".ftr .draft-status")
          .textContent.includes("CSS saved"),
      );
      footer.querySelector(".history-button").click();
      await waitUntil(() =>
        code.shadowRoot
          .querySelector(".version-history-dialog")
          .matches(":modal"),
      );
      code._closeHistory();
      await waitUntil(
        () =>
          el.shadowRoot.activeElement ===
          footer.querySelector(".history-button"),
      );
    } finally {
      el.remove();
    }
  });

  it("leads the rail with Collapse menu, as site admin does", async () => {
    document.body.appendChild(el);
    await el.updateComplete;
    const rail = el.shadowRoot.querySelector("nav.rail");
    const first = rail.firstElementChild;
    expect(first.classList.contains("rail-collapse")).to.be.true;
    expect(first.getAttribute("aria-label")).to.equal("Collapse menu");
    expect(first.getAttribute("aria-controls")).to.equal(rail.id);
    expect(el.shadowRoot.querySelector(".rail-foot")).to.equal(null);
    first.click();
    await el.updateComplete;
    expect(
      el.shadowRoot.querySelector(".rail-collapse").getAttribute("aria-label"),
    ).to.equal("Expand menu");
    el._toggleRail();
    el.remove();
  });

  it("groups status rows by area and pulls problems to the top", () => {
    el.statusRows = el._normalizeStatusRows([
      { key: "runtime", tone: "info", title: "Runtime", value: "node22" },
      { key: "jwt-security", tone: "warning", title: "JWT", value: "Off" },
      { key: "published-directory", tone: "error", title: "Pub" },
      { key: "sites-directory", tone: "ok", title: "Sites" },
      { key: "config-directory", tone: "ok", title: "Config" },
      { key: "config-directory-path", tone: "info", title: "Config path" },
      { key: "php-curl", tone: "ok", title: "cURL" },
      { key: "something-new", tone: "info", title: "New" },
    ]);
    const sections = el._statusSections();
    expect(sections.map((section) => section.id)).to.deep.equal([
      "attention",
      "environment",
      "directories",
      "other",
    ]);
    // errors before warnings
    expect(sections[0].rows.map((row) => row.key)).to.deep.equal([
      "published-directory",
      "jwt-security",
    ]);
    // the duplicate config directory row is folded into the checked one
    expect(
      el
        ._visibleStatusRows()
        .some((row) => row.key === "config-directory-path"),
    ).to.equal(false);
    expect(el._statusCounts()).to.deep.equal({
      error: 1,
      warning: 1,
      ok: 3,
      info: 2,
    });
  });

  it("reads server upload limits in the forms both backends report", () => {
    expect(el._parseSizeMb("50mb")).to.equal(50);
    expect(el._parseSizeMb("64M")).to.equal(64);
    expect(el._parseSizeMb("2G")).to.equal(2048);
    expect(el._parseSizeMb("512K")).to.equal(0.5);
    expect(el._parseSizeMb("unlimited")).to.equal(null);
  });

  it("stages media edits, names them, and discards back to what loaded", () => {
    el._applyMediaSettingsRecord({
      jpegQuality: 80,
      maxUploadSizeMb: 1024,
      acceptedFormats: "jpg,png",
    });
    expect(el._isPanelDirty("media")).to.equal(false);
    el._setPanelPropertyValue("media", "jpegQuality", 70);
    el._setAcceptedFormats(["jpg", "png", "webp"]);
    expect(el._isPanelDirty("media")).to.equal(true);
    expect(el._panelChanges("media")).to.deep.equal([
      el.t.jpegQualityLabel,
      el.t.acceptedFileFormats,
    ]);
    el._discardPanel("media");
    expect(el._isPanelDirty("media")).to.equal(false);
    expect(el._getPanelValue("media").jpegQuality).to.equal(80);
  });

  it("describes skeleton toggles by name and saves the same payload shape", () => {
    const options = el._normalizeSkeletonOptions([
      { title: "Course", machineName: "course", category: ["Course"] },
      { title: "Blog", machineName: "blog", enabled: false },
    ]);
    el.skeletonOptions = options;
    el._syncCheckboxPanelDefaults("skeletons", options);
    expect(options[0].categories).to.deep.equal(["Course"]);
    expect(el._isPanelDirty("skeletons")).to.equal(false);
    el._setPanelPropertyValue("skeletons", options[1].property, true);
    expect(el._panelChanges("skeletons")).to.deep.equal(["Blog on"]);
    expect(
      el._buildSavePayload("skeletons", el._getPanelValue("skeletons")),
    ).to.deep.equal({ enabledSkeletons: ["course", "blog"] });
  });

  it("filters options by text, category and on/off", () => {
    const options = el._normalizeThemeOptions([
      { machineName: "clean-one", name: "Clean One", category: ["Course"] },
      { machineName: "polaris-theme", name: "Polaris", category: ["Website"] },
      { machineName: "journey-theme", name: "Journey", enabled: false },
    ]);
    el.themeOptions = options;
    el._syncCheckboxPanelDefaults("themes", options);
    el._filterView = "category:Course";
    expect(
      el._filteredOptions("themes", options).map((o) => o.machineName),
    ).to.deep.equal(["clean-one"]);
    el._filterView = "off";
    expect(
      el._filteredOptions("themes", options).map((o) => o.machineName),
    ).to.deep.equal(["journey-theme"]);
    el._filterView = "all";
    el._filterText = "pol";
    expect(
      el._filteredOptions("themes", options).map((o) => o.machineName),
    ).to.deep.equal(["polaris-theme"]);
  });

  it("uses the full theme screenshot for cards", () => {
    expect(
      el._themeScreenshotLarge(
        "/lib/theme-screenshots/theme-clean-one-thumb.jpg",
      ),
    ).to.equal("/lib/theme-screenshots/theme-clean-one.jpg");
    expect(el._themeScreenshotLarge("/x/custom.png")).to.equal("/x/custom.png");
  });
});
