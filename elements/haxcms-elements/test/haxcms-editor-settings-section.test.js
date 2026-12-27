import { fixture, expect, html, oneEvent, waitUntil } from "@open-wc/testing";
import "../lib/core/admin/haxcms-site-admin.js";
import "../lib/core/ui/haxcms-editor-settings-dialog-ui.js";
import { HAXStore } from "@haxtheweb/hax-body/lib/hax-store.js";

async function editorInShell() {
  const shell = await fixture(
    html`<haxcms-site-admin
      style="--simple-modal-height: 720px"
    ></haxcms-site-admin>`,
  );
  shell.allowRoute = () => true;
  shell.route = "editor";
  await waitUntil(() => shell._sectionEl, "section element created");
  const editor = shell._sectionEl;
  // the platformConfig autorun loads the baseline on connect
  await waitUntil(() => editor.__baseline === editor.audience, "loaded");
  await editor.updateComplete;
  await shell.updateComplete;
  return { shell, editor };
}

const saveButton = (shell) => shell.shadowRoot.querySelector(".ftr .save");

describe("haxcms-editor-settings-dialog-ui save payload", () => {
  it("fires haxcms-save-editor-settings with the same payload as before", async () => {
    const el = document.createElement("haxcms-editor-settings-dialog-ui");
    el.inShell = true;
    el._audienceChanged({ detail: { value: { audience: "novice" } } });
    setTimeout(() => el.save());
    const e = await oneEvent(el, "haxcms-save-editor-settings");
    // captured from the Editor dialog before it moved into the shell
    expect(e.detail).to.deep.equal({ audience: "novice" });
    expect(e.bubbles).to.equal(true);
    expect(e.composed).to.equal(true);
    expect(e.cancelable).to.equal(true);
  });

  it("will not save an audience the handler rejects", () => {
    const el = document.createElement("haxcms-editor-settings-dialog-ui");
    el.audience = "admin";
    expect(el.canSave).to.equal(false);
    expect(el.save()).to.equal(false);
    el.audience = "expert";
    expect(el.canSave).to.equal(true);
  });

  it("closes the modal after saving only when standalone", async () => {
    const standalone = document.createElement(
      "haxcms-editor-settings-dialog-ui",
    );
    setTimeout(() => standalone.save());
    const hide = await oneEvent(standalone, "simple-modal-hide");
    expect(hide.detail).to.equal(false);
    const inShell = document.createElement("haxcms-editor-settings-dialog-ui");
    inShell.inShell = true;
    let hides = 0;
    inShell.addEventListener("simple-modal-hide", () => hides++);
    expect(inShell.save()).to.equal(true);
    expect(hides).to.equal(0);
  });
});

describe("haxcms-editor-settings-dialog-ui state", () => {
  it("reports the experience level change and discards it", async () => {
    const el = document.createElement("haxcms-editor-settings-dialog-ui");
    setTimeout(() =>
      el._audienceChanged({ detail: { value: { audience: "novice" } } }),
    );
    const e = await oneEvent(el, "haxcms-admin-section-state");
    expect(e.detail).to.deep.equal({
      dirty: true,
      changes: ["Experience Level"],
      canSave: true,
    });
    setTimeout(() => el.discard());
    const d = await oneEvent(el, "haxcms-admin-section-state");
    expect(d.detail.dirty).to.equal(false);
    expect(el.audience).to.equal("expert");
  });

  it("stages the select and marks it changed", async () => {
    const el = await fixture(
      html`<haxcms-editor-settings-dialog-ui
        in-shell
      ></haxcms-editor-settings-dialog-ui>`,
    );
    await waitUntil(() => el.__baseline === el.audience, "loaded");
    // drawn like the editor tray's Configure form (haxtheweb/issues#3542 E4)
    const pick = () => {
      const form = el.shadowRoot.querySelector(
        'simple-fields.hax-ui-side-panel[data-field="audience"]',
      );
      return form ? form.querySelector("simple-fields-field") : null;
    };
    await waitUntil(pick, "the experience level field is drawn");
    expect(el.shadowRoot.querySelector("select")).to.equal(null);
    pick().value = "novice";
    await waitUntil(() => el.audience === "novice", "novice is staged");
    await el.updateComplete;
    const dot = el.shadowRoot.querySelector(".fr[data-changed] .dot");
    // the dot's row holds only the field, not the preview image (V14)
    expect(
      el.shadowRoot.querySelector(".fr[data-changed] .toolbar-preview"),
    ).to.equal(null);
    expect(dot).to.not.equal(null);
    expect(dot.getAttribute("aria-label")).to.contain("changed");
    const preview = el.shadowRoot.querySelector(
      "hax-text-editor-toolbar-preview",
    );
    expect(preview.audience).to.equal("novice");
    expect(preview.label).to.equal(
      "Novice editing toolbar preview: Bold, Italic, Cross out, Link",
    );
  });

  it("drops its title and Save in the shell, keeps them standalone", async () => {
    const el = await fixture(
      html`<haxcms-editor-settings-dialog-ui></haxcms-editor-settings-dialog-ui>`,
    );
    expect(el.shadowRoot.querySelector("h2")).to.not.equal(null);
    expect(
      el.shadowRoot.querySelector(".standalone-actions .save"),
    ).to.not.equal(null);
    el.inShell = true;
    await el.updateComplete;
    expect(el.shadowRoot.querySelector("h2")).to.equal(null);
    expect(el.shadowRoot.querySelector(".standalone-actions")).to.equal(null);
  });
});

describe("haxcms-editor-settings-dialog-ui in the one admin dialog", () => {
  it("saves through the shell action bar", async () => {
    const { shell, editor } = await editorInShell();
    expect(saveButton(shell).disabled).to.equal(true);
    const next = editor.audience === "novice" ? "expert" : "novice";
    editor._audienceChanged({ detail: { value: { audience: next } } });
    await shell.updateComplete;
    expect(saveButton(shell).disabled).to.equal(false);
    setTimeout(() => saveButton(shell).click());
    const e = await oneEvent(globalThis, "haxcms-save-editor-settings");
    expect(e.detail).to.deep.equal({ audience: next });
    expect(shell._status).to.equal("saving");
  });

  it("passes the a11y audit with unsaved changes", async () => {
    const { shell, editor } = await editorInShell();
    editor._audienceChanged({ detail: { value: { audience: "novice" } } });
    await editor.updateComplete;
    await shell.updateComplete;
    // Save fades to its enabled color while its text changes at once: on a busy
    // machine axe can read the half-way color, so let the fade end first
    await Promise.all(
      saveButton(shell)
        .getAnimations()
        .map((fade) => fade.finished),
    );
    await expect(shell).shadowDom.to.be.accessible();
    await expect(editor).shadowDom.to.be.accessible();
  });
});

describe("haxcms-editor-settings-dialog-ui discard after a select change", () => {
  it("puts the select back to the loaded value", async () => {
    const el = await fixture(
      html`<haxcms-editor-settings-dialog-ui></haxcms-editor-settings-dialog-ui>`,
    );
    el.inShell = true;
    await el.updateComplete;
    const pick = () => {
      const form = el.shadowRoot.querySelector(
        'simple-fields[data-field="audience"]',
      );
      return form ? form.querySelector("simple-fields-field") : null;
    };
    await waitUntil(pick, "the experience level field is drawn");
    const loaded = el.audience;
    const other = loaded === "novice" ? "expert" : "novice";
    pick().value = other;
    await waitUntil(() => el.audience === other, "the change is staged");
    el.discard();
    await el.updateComplete;
    expect(el.audience).to.equal(loaded);
    await waitUntil(
      () => pick() && pick().value === loaded,
      "the field shows the loaded value again",
    );
  });
});

describe("haxcms-editor-settings-dialog-ui toolbar buttons", () => {
  let platform;
  beforeEach(() => {
    platform = HAXStore.platformConfig;
  });
  afterEach(() => {
    HAXStore.platformConfig = platform;
  });

  const show = async (hiddenButtons, audience = "expert") => {
    HAXStore.platformConfig = {
      audience,
      hiddenButtons,
      __supportedFeatures: new Set(),
      allowedBlocks: new Set(),
    };
    const el = await fixture(
      html`<haxcms-editor-settings-dialog-ui
        in-shell
      ></haxcms-editor-settings-dialog-ui>`,
    );
    await waitUntil(
      () => el.__baselineHidden.length === hiddenButtons.length,
      "loaded",
    );
    el.shadowRoot.querySelector('details[data-group="buttons"]').open = true;
    await waitUntil(() => field(el, "bold"), "the fields are drawn");
    return el;
  };
  const field = (el, id) =>
    el.shadowRoot.querySelector(`[data-button="${id}"] simple-fields-field`);

  it("shows what is hidden, stages a change and saves the hidden ids", async () => {
    // an id this version does not know is kept
    const el = await show(["code", "fromTheFuture"]);
    expect(field(el, "bold").value).to.equal(true);
    // simple-fields gives an unchecked box no value
    expect(!!field(el, "code").value).to.equal(false);
    expect(el.shadowRoot.querySelector(".count").textContent).to.equal(
      "1 hidden",
    );
    field(el, "bold").value = false;
    await waitUntil(() => el.hiddenButtons.includes("bold"), "staged");
    await el.updateComplete;
    expect(el.changedFields).to.deep.equal(["Bold"]);
    expect(
      el.shadowRoot.querySelector('[data-button="bold"] .dot'),
    ).to.not.equal(null);
    await expect(el).shadowDom.to.be.accessible();
    setTimeout(() => el.save());
    const e = await oneEvent(el, "haxcms-save-editor-settings");
    expect(e.detail).to.deep.equal({
      audience: "expert",
      hiddenButtons: ["bold", "code", "fromTheFuture"],
    });
  });

  it("after a save, a button can be changed back and saved again", async () => {
    const el = await show([]);
    el._showButton("bold", false);
    HAXStore.platformConfig = {
      ...HAXStore.platformConfig,
      hiddenButtons: ["bold"],
    };
    globalThis.dispatchEvent(new CustomEvent("hax-platform-config-changed"));
    expect(el.changedFields).to.deep.equal([]);
    el._showButton("bold", true);
    expect(el.changedFields).to.deep.equal(["Bold"]);
    setTimeout(() => el.save());
    const e = await oneEvent(el, "haxcms-save-editor-settings");
    expect(e.detail.hiddenButtons).to.deep.equal([]);
  });

  it("the toolbar preview follows each switch and Discard", async () => {
    const el = await show([]);
    const preview = el.shadowRoot.querySelector(
      "hax-text-editor-toolbar-preview",
    );
    expect(preview.label).to.contain("Bold");
    el._showButton("bold", false);
    await el.updateComplete;
    expect(preview.hiddenButtons).to.deep.equal(["bold"]);
    expect(preview.label).to.not.contain("Bold");
    el.discard();
    await el.updateComplete;
    expect(preview.hiddenButtons).to.deep.equal([]);
  });

  it("puts a discarded button back", async () => {
    const el = await show(["code"]);
    field(el, "code").value = true;
    await waitUntil(() => el.hiddenButtons.length === 0, "staged");
    el.discard();
    await el.updateComplete;
    expect(el.changedFields).to.deep.equal([]);
    await waitUntil(() => field(el, "code") && !field(el, "code").value);
  });

  it("lists only the buttons the chosen level has", async () => {
    const el = await show([], "novice");
    expect(
      [...el.shadowRoot.querySelectorAll("[data-button]")].map((row) =>
        row.getAttribute("data-button"),
      ),
    ).to.deep.equal(["bold", "italic", "strikethrough", "link"]);
    expect(el.shadowRoot.textContent).to.not.include("coming soon");
  });
});
