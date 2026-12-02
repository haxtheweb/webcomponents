/**
 * Copyright 2026 cjh6976-prog, Brandon Park, The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import {
  expect,
  fixture,
  fixtureCleanup,
  html,
  waitUntil,
} from "@open-wc/testing";
import "../custom-code.js";
import { createPreviewDocument } from "../lib/create-preview-document.js";
const api = () => ({
  source: async () => ({ javascript: "", css: "" }),
  history: async () => ({ revisions: [] }),
  hasAuthorization: () => true,
  now: Date.now,
  dispose: () => {},
});
async function openAccount(client) {
  const el = await fixture(html`<custom-code .api=${client}></custom-code>`);
  const chooser = el.shadowRoot.querySelector(".target-dialog");
  chooser.querySelector(".scope-picker")._select({ value: "user" });
  const next = chooser.querySelector(".target-continue");
  await waitUntil(() => !next.disabled);
  const background = el.shadowRoot.querySelector("code-workspace");
  next.click();
  await waitUntil(() => !!el.workspace);
  expect(el.workspace === background && !el.workspace.inert).to.equal(true);
  return el;
}

async function answerSwitch(choice) {
  const selector = {
    save: ".ok",
    discard: ".discard-leave",
    stay: ".cancel",
  }[choice];
  await waitUntil(
    () =>
      document
        .querySelector("haxcms-admin-confirm")
        ?.shadowRoot.querySelector("dialog")?.open,
  );
  const prompt = document.querySelector("haxcms-admin-confirm").shadowRoot;
  expect(prompt.querySelector(".cancel simple-icon-lite")).to.equal(null);
  prompt.querySelector(selector).click();
}

describe("HAX custom-code integration", () => {
  it("warns on browser leave only while code is unsaved, and removes its guard on close", async () => {
    const el = await openAccount(api());
    await waitUntil(() => el.workspace && el.workspace._sourceLoaded);
    const leaving = () => {
      const event = new Event("beforeunload", { cancelable: true });
      globalThis.dispatchEvent(event);
      return event.defaultPrevented;
    };
    expect(leaving()).to.equal(false);
    await el.workspace._replaceDraft("css", "h1 { color: purple; }");
    expect(leaving()).to.equal(true);
    await el.discard();
    expect(leaving()).to.equal(false);
    await el.workspace._replaceDraft("javascript", "const unsaved = true;");
    expect(leaving()).to.equal(true);
    el.remove();
    expect(leaving()).to.equal(false);
  });

  it("loads saved and historical source as inert text with exact whitespace", async () => {
    const saved = {
      javascript:
        '\n  const markup = "</template><img src=x onerror=alert(1)>&amp;";\n\t',
      css: "\n  body { color: blue; }\n\t",
    };
    const client = api();
    client.source = async () => saved;
    const el = await openAccount(client);
    await waitUntil(() => el.workspace && el.workspace._sourceLoaded);
    for (const language of ["javascript", "css"]) {
      const editor = el.workspace.querySelector(
        `code-editor[language="${language}"]`,
      );
      await editor.updateComplete;
      const monaco = editor.shadowRoot.querySelector("#codeeditor");
      expect(editor.value).to.equal(saved[language]);
      expect(monaco.value).to.equal(saved[language]);
      expect(editor.querySelector("img")).to.equal(null);
      editor.updateEditorValue();
      expect(monaco.value).to.equal(saved[language]);
    }
    expect(el.dirty).to.equal(false);

    const historical = '\nconst previous = "</template><img src=x>";\n';
    expect(
      await el.workspace.loadHistoryRevision("javascript", {
        code: historical,
      }),
    ).to.equal(true);
    expect(el.workspace._readDrafts().javascript).to.equal(historical);
    expect(el.workspace.querySelector("img")).to.equal(null);
    expect(el.dirty).to.equal(true);
    await el.workspace.discardDraft("javascript");
    expect(el.workspace._readDrafts()).to.deep.equal(saved);
    expect(el.dirty).to.equal(false);
  });

  it("saves site-dependent JavaScript despite a sample runtime error", async () => {
    const requests = [];
    const client = api();
    client.save = async (snapshot) => {
      requests.push(snapshot);
      return { revision: { id: "saved" } };
    };
    const el = await openAccount(client);
    await waitUntil(() => el.workspace && el.workspace._fixture);
    const code = "globalThis.siteOnlySetup();";
    await el.workspace._replaceDraft("javascript", code);
    await waitUntil(
      () => !!el.workspace._runtimeError,
      "Sample reports error",
      {
        timeout: 15000,
      },
    );
    await el.updateComplete;
    expect(el.shadowRoot.querySelector(".save-button").disabled).to.equal(
      false,
    );
    expect(await el.save()).to.equal(true);
    expect(requests).to.deep.equal([{ language: "javascript", code }]);
  });

  it("saves dirty JavaScript and CSS together from the footer", async () => {
    const requests = [];
    const client = api();
    client.save = async (snapshot) => {
      requests.push(snapshot);
      return { revision: { id: "saved" } };
    };
    const el = await openAccount(client);
    await waitUntil(() => el.workspace?._sourceLoaded);
    const workspace = el.workspace;
    const button = el.shadowRoot.querySelector(".save-button");
    const css = "body { color: blue; }";
    const javascript = "const savedTogether = true;";
    await workspace._replaceDraft("css", css);
    await el.updateComplete;
    expect(el.selectedLanguage).to.equal("javascript");
    expect(button.disabled).to.equal(false);
    await workspace._replaceDraft("javascript", javascript);
    button.click();
    await waitUntil(() => !el.saving && !el.dirty);
    expect(requests).to.deep.equal([
      { language: "javascript", code: javascript },
      { language: "css", code: css },
    ]);
    expect(el.shadowRoot.querySelector(".draft-status").textContent).to.include(
      "JavaScript and CSS saved.",
    );
    expect(button.disabled).to.equal(true);
  });

  it("saves valid CSS independently of invalid JavaScript", async () => {
    const requests = [];
    const client = api();
    client.save = async (snapshot) => {
      requests.push(snapshot);
      return { revision: { id: "saved" } };
    };
    const el = await openAccount(client);
    await waitUntil(() => el.workspace && el.workspace._sourceLoaded);
    await el.workspace._replaceDraft("javascript", "const broken = ;");
    const code = "\nbody { color: blue; }\n";
    await el.workspace._replaceDraft("css", code);
    el.workspace._setLanguage("css");
    await el.updateComplete;
    expect(el.shadowRoot.querySelector(".save-button").disabled).to.equal(true);
    expect(el.shadowRoot.querySelector(".draft-status").textContent).to.include(
      "Fix the JavaScript errors before saving.",
    );
    expect(await el.saveAll()).to.equal(false);
    expect(requests).to.deep.equal([]);
    expect(await el.save("css")).to.equal(true);
    expect(await el.save("javascript")).to.equal(false);
    expect(requests).to.deep.equal([{ language: "css", code }]);
    expect(el.workspace._readDrafts().javascript).to.equal("const broken = ;");
    expect(el.dirty).to.equal(true);
  });

  it("allows saving when sample assets fail but saved code loads", async () => {
    const fetch = globalThis.fetch;
    globalThis.fetch = (...args) =>
      String(args[0]).endsWith("/preview/preview.css")
        ? Promise.resolve(new Response("Unavailable", { status: 503 }))
        : fetch(...args);
    try {
      const client = api();
      let saves = 0;
      client.save = async () => {
        saves++;
        return { revision: { id: "saved" } };
      };
      const el = await openAccount(client);
      await waitUntil(
        () =>
          el.workspace &&
          el.workspace._sourceLoaded &&
          el.workspace._previewError,
      );
      await el.workspace._replaceDraft("css", "body { color: blue; }");
      expect(await el.save("css")).to.equal(true);
      expect(saves).to.equal(1);
    } finally {
      globalThis.fetch = fetch;
    }
  });

  it("preserves drafts and blocks saving when saved code fails to load", async () => {
    const client = api();
    client.source = async () => {
      throw new Error("Saved code unavailable");
    };
    let saves = 0;
    client.save = async () => {
      saves++;
    };
    const el = await openAccount(client);
    await waitUntil(() => el.workspace && el.workspace._previewError);
    const code = "body { color: blue; }";
    await el.workspace._replaceDraft("css", code);
    expect(await el.save("css")).to.equal(false);
    expect(saves).to.equal(0);
    expect(el.workspace._readDrafts().css).to.equal(code);
  });

  it("composes existing editors with separate drafts and an opaque preview", async () => {
    const el = await openAccount(api());
    await waitUntil(
      () => el.workspace && el.workspace._fixture,
      "Preview assets load",
      { timeout: 15000 },
    );
    expect(el.workspace.querySelectorAll("code-editor")).to.have.length(2);
    expect(
      el.workspace.querySelector("code-editor").getAttribute("font-size"),
    ).to.equal("14");
    await el.workspace.updateComplete;
    expect(
      el.workspace.shadowRoot.querySelector("iframe").getAttribute("sandbox"),
    ).to.equal("allow-scripts");
    const breadcrumb = el.shadowRoot.querySelector(".history-dialog nav");
    expect(breadcrumb).to.exist;
    expect(breadcrumb.textContent).to.include("System Settings");
    expect(breadcrumb.textContent).to.include("JS/CSS");
    expect(breadcrumb.querySelector("button")).to.equal(null);
    expect(
      breadcrumb.querySelector('simple-icon-lite[icon="hax:admin-editor"]'),
    ).to.exist;
    expect(
      breadcrumb.querySelector('[aria-current="page"]').textContent,
    ).to.equal("History");
    expect(
      el.shadowRoot
        .querySelector(".history-close-button")
        .getAttribute("aria-label"),
    ).to.equal("Close history");
  });
  it("keeps newer typing dirty when an earlier save finishes", async () => {
    let complete;
    const client = api();
    client.save = () =>
      new Promise((resolve) => {
        complete = resolve;
      });
    const el = await openAccount(client);
    await waitUntil(
      () => el.workspace && el.workspace._fixture,
      "Assets load",
      { timeout: 15000 },
    );
    await el.workspace._replaceDraft("css", "body { color: blue; }");
    await waitUntil(
      () => {
        if (el.workspace._runtimeError)
          throw new Error(el.workspace._runtimeError);
        return el.workspace.canSavePreview;
      },
      "Draft preview runs",
      {
        timeout: 15000,
      },
    );
    const task = el.save("css");
    await waitUntil(() => !!complete);
    await el.workspace._replaceDraft("css", "body { color: green; }");
    complete({ revision: { id: "saved" } });
    expect(await task).to.equal(true);
    expect(el.workspace._savedDrafts.css).to.equal("body { color: blue; }");
    expect(el.workspace._readDrafts().css).to.equal("body { color: green; }");
    expect(el.dirty).to.equal(true);
  });
  it("keeps both drafts on password cancellation", async () => {
    const client = api();
    client.hasAuthorization = () => false;
    const el = await openAccount(client);
    await waitUntil(
      () => el.workspace && el.workspace._fixture,
      "Assets load",
      { timeout: 15000 },
    );
    await el.workspace._replaceDraft("css", "body { color: blue; }");
    await waitUntil(
      () => {
        if (el.workspace._runtimeError)
          throw new Error(el.workspace._runtimeError);
        return el.workspace.canSavePreview;
      },
      "Preview ready",
      {
        timeout: 15000,
      },
    );
    const task = el.save("css");
    await waitUntil(() => !!el._authResolve);
    await waitUntil(() => {
      const prompt = el.shadowRoot.querySelector("authentication-prompt");
      const dialog =
        prompt.shadowRoot && prompt.shadowRoot.querySelector("dialog");
      return dialog && dialog.open;
    }, "Password dialog opens in the top layer");
    el.shadowRoot.querySelector("authentication-prompt").closePrompt();
    expect(await task).to.equal(false);
    expect(el.workspace._readDrafts().css).to.equal("body { color: blue; }");
    expect(el.dirty).to.equal(true);
  });
  it("executes modules in a nonce-stamped strict-CSP preview without credentials", async () => {
    const frame = document.createElement("iframe");
    frame.setAttribute("sandbox", "allow-scripts");
    const source = createPreviewDocument(
      "<html><head></head><body><ddd-card></ddd-card></body></html>",
      "",
      globalThis.location.href,
      {
        javascript:
          'const marker = "</script><img src=x>"; document.body.dataset.executed = "yes";',
        css: "",
      },
      123,
      "customElements.define('ddd-card', class extends HTMLElement {});",
    );
    expect(source).to.include("Content-Security-Policy");
    expect(source).not.to.include("Bearer");
    expect(source).not.to.include("</script><img");
    let ready = false;
    const listener = (event) => {
      if (
        event.source === frame.contentWindow &&
        event.data.type === "preview-ready"
      )
        ready = true;
    };
    globalThis.addEventListener("message", listener);
    try {
      frame.srcdoc = source;
      document.body.appendChild(frame);
      await waitUntil(() => ready, "Sandbox module executes");
    } finally {
      globalThis.removeEventListener("message", listener);
      frame.remove();
    }
  });
});

describe("in-memory custom-code drafts", () => {
  const saved = {
    javascript: "const saved = true;",
    css: "p { color: blue; }",
  };
  const open = async (client = api()) => {
    client.source = client.source || (async () => ({ ...saved }));
    const el = await openAccount(client);
    await waitUntil(() => el.workspace && el.workspace._sourceLoaded);
    return el;
  };
  it("does not write drafts to browser storage and reopening loads saved code", async () => {
    const original = Storage.prototype.setItem;
    const writes = [];
    Storage.prototype.setItem = function (key, value) {
      writes.push(key);
      return original.call(this, key, value);
    };
    try {
      const client = { ...api(), source: async () => ({ ...saved }) };
      let el = await open(client);
      await el.workspace._replaceDraft("javascript", "const unsaved = true;");
      await el.workspace._replaceDraft("css", "");
      expect(el.workspace._readDrafts().css).to.equal("");
      expect(el.dirty).to.equal(true);
      globalThis.dispatchEvent(new Event("pagehide"));
      el.remove();
      expect(
        writes.filter((key) => key.startsWith("hax-custom-code-draft:")),
      ).to.deep.equal([]);
      el = await open({ ...api(), source: async () => ({ ...saved }) });
      expect(el.workspace._readDrafts()).to.deep.equal(saved);
      expect(el.dirty).to.equal(false);
      expect(el.workspace._historyNotice).not.to.include("Recovered");
    } finally {
      Storage.prototype.setItem = original;
    }
  });
  it("removes legacy drafts from both stores without deleting unrelated settings", async () => {
    const key = `hax-custom-code-draft:v1:test-${globalThis.crypto.randomUUID()}`;
    const other = `unrelated-${globalThis.crypto.randomUUID()}`;
    try {
      for (const storage of [
        globalThis.localStorage,
        globalThis.sessionStorage,
      ]) {
        storage.setItem(
          key,
          JSON.stringify({
            version: 1,
            base: saved,
            drafts: { ...saved, javascript: "const oldDraft = true;" },
          }),
        );
        storage.setItem(other, "keep");
      }
      const el = await open({ ...api(), source: async () => ({ ...saved }) });
      expect(el.workspace._readDrafts()).to.deep.equal(saved);
      for (const storage of [
        globalThis.localStorage,
        globalThis.sessionStorage,
      ]) {
        expect(storage.getItem(key)).to.equal(null);
        expect(storage.getItem(other)).to.equal("keep");
      }
    } finally {
      for (const storage of [
        globalThis.localStorage,
        globalThis.sessionStorage,
      ]) {
        storage.removeItem(key);
        storage.removeItem(other);
      }
    }
  });
  it("does not mix drafts when the account changes in an existing workspace", async () => {
    let account = "first";
    const client = {
      ...api(),
      source: async () => ({ ...saved }),
      draftScope: async () => ({ key: account, isCurrent: () => true }),
    };
    const el = await open(client);
    await el.workspace._replaceDraft(
      "javascript",
      "const privateDraft = true;",
    );
    account = "second";
    el.workspace._loadPreview();
    await waitUntil(() => !!el.workspace._previewError);
    expect(el.workspace._sourceLoaded).to.equal(false);
    expect(el.workspace._previewError).to.include("account changed");
  });
  it("does not let delayed saved-code loading overwrite newer typing", async () => {
    let finish;
    const client = {
      ...api(),
      source: () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    };
    const el = await openAccount(client);
    await waitUntil(() => !!finish);
    await el.workspace._replaceDraft("javascript", "const newerTyping = true;");
    finish({ ...saved });
    await waitUntil(() => el.workspace._sourceLoaded);
    expect(el.workspace._readDrafts().javascript).to.equal(
      "const newerTyping = true;",
    );
  });
  it("keeps editing available when browser storage is blocked", async () => {
    const original = Storage.prototype.removeItem;
    Storage.prototype.removeItem = () => {
      throw new Error("Storage blocked");
    };
    try {
      const el = await open({ ...api(), source: async () => ({ ...saved }) });
      await el.workspace._replaceDraft("javascript", "const inMemory = true;");
      expect(el.workspace.canSaveDraft("javascript")).to.equal(true);
      expect(el.workspace._readDrafts().javascript).to.equal(
        "const inMemory = true;",
      );
    } finally {
      Storage.prototype.removeItem = original;
    }
  });
});

describe("custom-code scope selection", () => {
  const sites = [
    { id: "one", name: "one", title: "One", key: "one" },
    { id: "two", name: "two", title: "Two", key: "two" },
  ];

  function siteClient() {
    const client = api();
    client.sites = async () => ({ sites, operations: {} });
    client.forSite = (site) => ({
      ...api(),
      site,
      target: { scope: "site" },
      source: async () => ({
        javascript: "",
        css: "",
        overrides: { javascript: false, css: false },
        account: {
          javascript: "const common = 1;",
          css: "body { --inherited-preview: 1; }",
        },
      }),
    });
    return client;
  }

  it("shows the sample for account-wide edits and the homepage for one site", async () => {
    const client = siteClient();
    const previewUrl = (name) =>
      new URL(`../preview/preview.html?site=${name}`, import.meta.url).href;
    client.sites = async () => ({
      sites: sites.map((site) => ({
        ...site,
        url: `/_sites/${site.name}/`,
        previewUrl: previewUrl(site.name),
      })),
      operations: {},
    });
    const el = await openAccount(client);
    const preview = el.workspace.shadowRoot;
    await waitUntil(() => el._sites.length);
    await el.workspace.updateComplete;
    expect(
      preview.querySelector(".preview-frame").getAttribute("sandbox"),
    ).to.equal("allow-scripts");
    expect(preview.querySelector(".preview-site-picker")).to.equal(null);
    expect(preview.querySelector(".preview-mode")).to.equal(null);
    expect(preview.querySelector(".saved-preview-frame")).to.equal(null);
    expect(await el._selectTarget("one")).to.equal(true);
    await el.workspace.updateComplete;
    expect(
      el.workspace.shadowRoot
        .querySelector(".saved-preview-frame")
        .getAttribute("src"),
    ).to.equal(previewUrl("one"));
  });

  it("suggests scoped CSS selectors without blocking a valid save", async () => {
    const client = siteClient();
    const listSites = client.sites;
    client.sites = async () => {
      const result = await listSites();
      return {
        ...result,
        sites: result.sites.map((site) => ({ ...site, theme: "clean-one" })),
      };
    };
    const el = await openAccount(client);
    await waitUntil(() => el.workspace._sourceLoaded && el._sites.length);
    const css =
      "/* h1 { color: red; } */ p, .title { color: red; } @media (min-width: 50px) { a { color: blue; } } .card { & h2 { color: green; } }";
    const account = el.workspace;
    account._setLanguage("css");
    await account._replaceDraft("css", css);
    expect(account.validateDraft("css")).to.equal(true);
    await account.updateComplete;
    const accountAdvice = account.shadowRoot.querySelector(
      ".css-selector-advice",
    );
    expect(accountAdvice.hidden).to.equal(true);
    expect(accountAdvice.textContent.trim()).to.equal("");
    expect(el.shadowRoot.querySelector(".save-button").disabled).to.equal(
      false,
    );
    await account.discardDraft("css");

    expect(await el._selectTarget("one")).to.equal(true);
    const workspace = el.workspace;
    await waitUntil(() => workspace._sourceLoaded);
    workspace._setLanguage("css");
    await workspace._replaceDraft("css", css);
    await waitUntil(
      () => !workspace.shadowRoot.querySelector(".css-selector-advice").hidden,
    );
    const advice = workspace.shadowRoot.querySelector(".css-selector-advice");
    expect(advice.getBoundingClientRect().bottom).to.be.at.most(
      workspace.shadowRoot.querySelector(".editor").getBoundingClientRect().top,
    );
    expect(
      [...advice.querySelectorAll("code")].map((node) => node.textContent),
    ).to.deep.equal(["p, a", "clean-one.haxcms-theme-element p"]);
    expect(el.shadowRoot.querySelector(".save-button").disabled).to.equal(
      false,
    );
    workspace._setLanguage("javascript");
    await workspace.updateComplete;
    expect(advice.hidden).to.equal(true);
    workspace._setLanguage("css");
    await workspace._replaceDraft("css", ".my-section p { color: red; }");
    expect(workspace.validateDraft("css")).to.equal(true);
    await workspace.updateComplete;
    expect(advice.hidden).to.equal(true);
  });

  it("loads an inert account workspace while requiring an explicit scope and site", async () => {
    const client = siteClient();
    let releaseSites;
    client.sites = () =>
      new Promise((resolve) => {
        releaseSites = resolve;
      });
    const el = await fixture(html`<custom-code .api=${client}></custom-code>`);
    const dialog = el.shadowRoot.querySelector(".target-dialog");
    const button = dialog.querySelector(".target-continue");
    expect(dialog.open).to.equal(true);
    await waitUntil(
      () => el.shadowRoot.querySelector("code-workspace[inert]")?._sourceLoaded,
    );
    const background = el.shadowRoot.querySelector("code-workspace");
    expect(background.dataset.target).to.equal("user");
    expect(el.workspace).to.equal(undefined);
    expect(await el.save()).to.equal(false);
    expect(button.disabled).to.equal(true);
    const scope = dialog.querySelector(".scope-picker");
    await scope.updateComplete;
    expect(
      el.shadowRoot.activeElement.matches(".hax-ui-dialog-titlebar"),
    ).to.equal(true);
    expect(
      scope.shadowRoot.querySelector("input").getAttribute("aria-expanded"),
    ).to.equal("false");
    scope._select({ value: "site" });
    await el.updateComplete;
    expect(dialog.textContent).to.include("Loading your sites");
    releaseSites({ sites, operations: {} });
    await waitUntil(() => !el._sitesLoading);
    const site = dialog.querySelector(".site-picker");
    expect(site.value).to.equal("");
    expect(button.disabled).to.equal(true);
    site._select({ value: "two" });
    await el.updateComplete;
    expect(button.disabled).to.equal(false);
    button.click();
    await waitUntil(() => el.workspace && el.workspace._sourceLoaded);
    expect(background.isConnected).to.equal(false);
    expect(el.workspace.inert).to.equal(false);
    expect(el.shadowRoot.querySelector(".scope-picker").value).to.equal("site");
    expect(el.shadowRoot.querySelector(".site-picker").value).to.equal("two");
    expect(el.workspace.shadowRoot.activeElement.id).to.equal("editor-heading");
    for (const picker of el.shadowRoot.querySelectorAll(
      ".scope-picker, .site-picker",
    ))
      expect(
        picker.shadowRoot.querySelector("input").getAttribute("aria-expanded"),
      ).to.equal("false");
  });

  it("reports empty and failed site discovery and allows Escape to cancel", async () => {
    const client = siteClient();
    client.sites = async () => {
      throw new Error("Test site discovery failure");
    };
    const el = await fixture(html`<custom-code .api=${client}></custom-code>`);
    const dialog = el.shadowRoot.querySelector(".target-dialog");
    dialog.querySelector(".scope-picker")._select({ value: "site" });
    await waitUntil(() =>
      dialog.textContent.includes("Test site discovery failure"),
    );
    expect(dialog.querySelector(".target-continue").disabled).to.equal(true);
    client.sites = async () => ({ sites: [], operations: {} });
    dialog.querySelector("button.hax-ui-btn.ghost").click();
    await waitUntil(() => dialog.textContent.includes("No authorized sites"));
    expect(dialog.querySelector(".target-continue").disabled).to.equal(true);
    dialog.dispatchEvent(new Event("cancel", { cancelable: true }));
    await el.updateComplete;
    expect(el.workspace).to.equal(undefined);
    expect(el.shadowRoot.querySelector("code-workspace")).to.equal(null);
    await waitUntil(() => el.shadowRoot.activeElement?.matches(".target-open"));
  });

  it("guards scope and site selections, restores confirmed controls, and discards only when chosen", async () => {
    const client = siteClient();
    const el = await openAccount(client);
    await waitUntil(() => el.workspace._sourceLoaded && el._sites.length);
    const workspace = el.workspace;
    workspace._setPreviewElement("accent-card");
    await workspace._replaceDraft("css", "body { --account-draft: 1; }");
    const scope = el.shadowRoot.querySelector(".scope-picker");
    scope._select({ value: "site" });
    expect(el.shadowRoot.querySelector(".target-dialog")).to.equal(null);
    await answerSwitch("stay");
    await waitUntil(() => !el.targetSwitchPending);
    expect(el.workspace === workspace).to.equal(true);
    expect(scope.value).to.equal("user");
    expect(el.dirty).to.equal(true);

    scope._select({ value: "site" });
    await answerSwitch("discard");
    await waitUntil(() => el.shadowRoot.querySelector(".target-dialog")?.open);
    el.shadowRoot.querySelector(".target-cancel").click();
    await waitUntil(() => !el.targetSwitchPending);
    expect(el.workspace === workspace).to.equal(true);
    expect(el.dirty).to.equal(true);

    el.shadowRoot.querySelector(".scope-picker")._select({ value: "site" });
    await answerSwitch("discard");
    await waitUntil(
      () =>
        el.shadowRoot.querySelector(".target-dialog")?.open &&
        !el._sitesLoading,
    );
    const dialog = el.shadowRoot.querySelector(".target-dialog");
    const site = dialog.querySelector(".site-picker");
    await site.updateComplete;
    expect(
      el.shadowRoot.activeElement.matches(".hax-ui-dialog-titlebar"),
    ).to.equal(true);
    expect(
      site.shadowRoot.querySelector("input").getAttribute("aria-expanded"),
    ).to.equal("false");
    expect(site.value).to.equal("");
    site._select({ value: "one" });
    await el.updateComplete;
    dialog.querySelector(".target-continue").click();
    expect(await el._selectTarget("two")).to.equal(false);
    await waitUntil(
      () =>
        el.workspace?.dataset.target === "one" && el.workspace._sourceLoaded,
    );
    expect(document.querySelector("haxcms-admin-confirm")).to.equal(null);
    await el.workspace._replaceDraft("javascript", "const siteDraft = 1;");
    el.shadowRoot.querySelector(".site-picker")._select({ value: "two" });
    await answerSwitch("stay");
    await waitUntil(() => !el.targetSwitchPending);
    expect(el.shadowRoot.querySelector(".site-picker").value).to.equal("one");
    expect(el.dirty).to.equal(true);
    const toTwo = el._selectTarget("two");
    await answerSwitch("discard");
    expect(await toTwo).to.equal(true);
    await waitUntil(() => el.workspace._sourceLoaded);
    expect(await el._selectTarget("two")).to.equal(false);
    expect(await el._selectTarget("unauthorized")).to.equal(false);
    const toAccount = el._selectTarget("user");
    expect(await el._selectTarget("one")).to.equal(false);
    expect(await toAccount).to.equal(true);
    expect(el.workspace.shadowRoot.activeElement.id).to.equal("editor-heading");
    expect(
      el.shadowRoot
        .querySelector(".scope-picker")
        .shadowRoot.querySelector("input")
        .getAttribute("aria-expanded"),
    ).to.equal("false");
    await waitUntil(() => el.workspace._sourceLoaded);
    expect(el.workspace._readDrafts().css).to.equal("");
    expect(el.dirty).to.equal(false);
    expect(el.workspace._previewElement).to.equal("accent-card");
    el.shadowRoot.querySelector(".scope-picker")._select({ value: "site" });
    await waitUntil(() => el.shadowRoot.querySelector(".target-dialog")?.open);
    expect(document.querySelector("haxcms-admin-confirm")).to.equal(null);
  });

  it("confirms before copying account code into a clean site draft", async () => {
    const el = await openAccount(siteClient());
    await waitUntil(() => el._sites.length);
    expect(await el._selectTarget("one")).to.equal(true);
    const copyButton = el.workspace.querySelector(".scope-options button");
    await waitUntil(() => !copyButton.disabled);
    const editor = el.workspace.querySelector(
      'code-editor[language="javascript"]',
    );
    expect(editor.value).to.equal("");
    expect(editor.readOnly).to.equal(false);
    const prompt = () =>
      document.querySelector("haxcms-admin-confirm")?.shadowRoot;
    copyButton.click();
    await waitUntil(() => prompt()?.querySelector("dialog")?.open);
    expect(prompt().querySelector("h3").textContent).to.equal(
      "Replace the JavaScript draft?",
    );
    expect(prompt().querySelector("p").textContent).to.include(
      "saved account-wide code",
    );
    expect(prompt().querySelector("dialog.leave")).to.exist;
    expect(prompt().querySelector(".acts simple-icon-lite")).to.equal(null);
    expect(
      Array.from(prompt().querySelectorAll(".acts button"), (button) =>
        button.textContent.trim(),
      ),
    ).to.deep.equal(["Cancel", "Copy account code"]);
    expect(el.workspace._readDrafts().javascript).to.equal("");
    prompt().querySelector(".cancel").click();
    await waitUntil(() => !copyButton.disabled);
    expect(el.workspace._readDrafts().javascript).to.equal("");
    expect(el.dirty).to.equal(false);

    copyButton.click();
    await waitUntil(() => prompt()?.querySelector("dialog")?.open);
    prompt().querySelector(".ok").click();
    await waitUntil(() => !copyButton.disabled);
    expect(el.workspace._readDrafts().javascript).to.equal("const common = 1;");
    expect(el.workspace._savedDrafts.javascript).to.equal("");
  });

  it("re-enables both target dropdowns after canceling a site replacement", async () => {
    const el = await openAccount(siteClient());
    await waitUntil(() => el._sites.length);
    expect(await el._selectTarget("one")).to.equal(true);
    await waitUntil(() => el.workspace._sourceLoaded);
    const code = "const canceledSiteDraft = true;";
    await el.workspace._replaceDraft("javascript", code);
    const dialog = () =>
      document
        .querySelector("haxcms-admin-confirm")
        ?.shadowRoot.querySelector("dialog");
    const pickers = Array.from(
      el.shadowRoot.querySelectorAll(".scope-picker, .site-picker"),
    );
    for (const cancel of [
      () => dialog().querySelector(".cancel").click(),
      () => dialog().dispatchEvent(new Event("cancel", { cancelable: true })),
    ]) {
      const save = el.save("javascript");
      await waitUntil(() => dialog()?.open);
      expect(dialog().classList.contains("leave")).to.equal(true);
      expect(dialog().querySelector(".acts simple-icon-lite")).to.equal(null);
      expect(
        Array.from(dialog().querySelectorAll(".acts button"), (button) =>
          button.textContent.trim(),
        ),
      ).to.deep.equal(["Cancel", "Save"]);
      expect(pickers.map((picker) => picker.disabled)).to.deep.equal([
        true,
        true,
      ]);
      cancel();
      expect(await save).to.equal(false);
      await waitUntil(() => pickers.every((picker) => !picker.disabled));
      expect(dialog()).to.equal(undefined);
      expect(el.workspace._readDrafts().javascript).to.equal(code);
      expect(el.dirty).to.equal(true);
    }
  });

  it("previews a site replacement as soon as its draft changes", async () => {
    const client = siteClient();
    const forSite = client.forSite;
    const saves = [];
    client.forSite = (site) => ({
      ...forSite(site),
      save: async (snapshot) => {
        saves.push(snapshot);
        return { revision: { id: "replacement" } };
      },
    });
    const el = await openAccount(client);
    await waitUntil(() => el._sites.length);
    expect(await el._selectTarget("one")).to.equal(true);
    const workspace = el.workspace;
    await waitUntil(() => workspace.canSavePreview);
    const account = workspace.sourceData.account;
    const css = "body { --site-preview: 1; }";
    const javascript = "const siteOnly = 1;";
    const dialog = () =>
      document
        .querySelector("haxcms-admin-confirm")
        ?.shadowRoot.querySelector("dialog");
    for (const [language, otherLanguage, code] of [
      ["javascript", "css", javascript],
      ["css", "javascript", css],
    ]) {
      workspace._setLanguage(language);
      expect(workspace._readDrafts()[language]).to.equal("");
      expect(workspace._previewDocument).to.include(account[language]);
      await workspace._replaceDraft(language, code);
      await waitUntil(() => workspace.canSavePreview);
      expect(workspace._previewDocument).to.include(code);
      expect(workspace._previewDocument).not.to.include(account[language]);
      expect(workspace._previewDocument).to.include(account[otherLanguage]);
      expect(el.shadowRoot.querySelector(".scope-note").textContent).to.include(
        "Save to replace the account-wide code for this site.",
      );
      expect(saves).to.deep.equal([]);
      if (language === "javascript") {
        await workspace.discardDraft(language);
        await waitUntil(() => workspace.canSavePreview);
        expect(workspace._previewDocument).to.include(account[language]);
      }
    }

    await workspace._replaceDraft("javascript", javascript);
    const save = el.saveAll();
    await waitUntil(() => dialog()?.open);
    expect(dialog().querySelector("#message").textContent.trim()).to.equal(
      "Saving replaces the account-wide code for this site.",
    );
    dialog().querySelector(".ok").click();
    expect(await save).to.equal(true);
    expect(saves).to.deep.equal([
      { language: "javascript", code: javascript },
      { language: "css", code: css },
    ]);
    expect(workspace.sourceData.overrides).to.deep.equal({
      javascript: true,
      css: true,
    });
    expect(workspace._previewDocument).not.to.include(account.css);
  });

  it("saves both dirty languages before switching and retains a partial save on failure", async () => {
    const client = siteClient();
    const saves = [];
    let failCSS = true;
    client.save = async ({ language }) => {
      saves.push(language);
      if (failCSS && language === "css") throw new Error("Site access denied");
      return { revision: { id: "saved" } };
    };
    const el = await openAccount(client);
    await waitUntil(() => el.workspace._sourceLoaded && el._sites.length);
    const workspace = el.workspace;
    await workspace._replaceDraft("javascript", "const draft = 1;");
    await workspace._replaceDraft("css", "p { color: green; }");
    let switching = el._selectTarget(null);
    await answerSwitch("save");
    expect(await switching).to.equal(false);
    expect(el.shadowRoot.querySelector(".target-dialog")).to.equal(null);
    expect(el.workspace).to.equal(workspace);
    expect(saves).to.deep.equal(["javascript", "css"]);
    expect(workspace.hasUnsavedChanges("javascript")).to.equal(false);
    expect(workspace.hasUnsavedChanges("css")).to.equal(true);
    failCSS = false;
    switching = el._selectTarget(null);
    await answerSwitch("save");
    expect(await switching).to.equal(true);
    expect(saves).to.deep.equal(["javascript", "css", "css"]);
    await waitUntil(() => !el._sitesLoading);
    const chooser = el.shadowRoot.querySelector(".target-dialog");
    chooser.querySelector(".site-picker")._select({ value: "one" });
    await el.updateComplete;
    chooser.querySelector(".target-continue").click();
    await waitUntil(() => el.workspace?.dataset.target === "one");
    expect(el.shadowRoot.querySelector(".site-picker").value).to.equal("one");
  });

  it("confirms a site replacement once when saving before a target switch", async () => {
    const client = siteClient();
    const forSite = client.forSite;
    const saves = [];
    client.forSite = (site) => ({
      ...forSite(site),
      save: async (snapshot) => {
        saves.push(snapshot);
        return { revision: { id: "saved" } };
      },
    });
    const el = await openAccount(client);
    await waitUntil(() => el._sites.length);
    expect(await el._selectTarget("one")).to.equal(true);
    await waitUntil(() => el.workspace._sourceLoaded);
    const css = "body { color: blue; }";
    await el.workspace._replaceDraft("css", css);
    const switchTarget = el._selectTarget("user");
    await waitUntil(
      () =>
        document
          .querySelector("haxcms-admin-confirm")
          ?.shadowRoot.querySelector("dialog")?.open,
    );
    expect(
      document
        .querySelector("haxcms-admin-confirm")
        .shadowRoot.querySelector("#message")
        .textContent.trim(),
    ).to.equal("Saving replaces the account-wide code for this site.");
    await answerSwitch("save");
    expect(await switchTarget).to.equal(true);
    expect(saves).to.deep.equal([{ language: "css", code: css }]);
    expect(document.querySelector("haxcms-admin-confirm")).to.equal(null);
  });

  it("does not switch on invalid code, canceled authentication or newer typing", async () => {
    const client = siteClient();
    let authorized = false;
    let finishSave;
    client.hasAuthorization = () => authorized;
    client.save = () =>
      new Promise((resolve) => {
        finishSave = resolve;
      });
    const el = await openAccount(client);
    await waitUntil(() => el.workspace._sourceLoaded && el._sites.length);
    const workspace = el.workspace;
    await workspace._replaceDraft("javascript", "const =");
    let switching = el._selectTarget("one");
    await answerSwitch("save");
    expect(await switching).to.equal(false);
    expect(el.workspace).to.equal(workspace);
    expect(workspace._readDrafts().javascript).to.equal("const =");
    await workspace._replaceDraft("javascript", "const earlier = 1;");
    switching = el._selectTarget("one");
    await answerSwitch("save");
    const auth = el.shadowRoot.querySelector("authentication-prompt");
    await waitUntil(() => auth.shadowRoot.querySelector("dialog")?.open);
    auth.shadowRoot.querySelector(".close-button").click();
    expect(await switching).to.equal(false);
    expect(workspace._readDrafts().javascript).to.equal("const earlier = 1;");
    authorized = true;
    switching = el._selectTarget("one");
    await answerSwitch("save");
    await waitUntil(() => !!finishSave);
    expect(await el._selectTarget("two")).to.equal(false);
    await workspace._replaceDraft("javascript", "const newer = 2;");
    finishSave({ revision: { id: "saved" } });
    expect(await switching).to.equal(false);
    expect(el.workspace).to.equal(workspace);
    expect(workspace._savedDrafts.javascript).to.equal("const earlier = 1;");
    expect(workspace._readDrafts().javascript).to.equal("const newer = 2;");
    expect(el.dirty).to.equal(true);
  });
});

describe("site inheritance history restoration", () => {
  it("restores inheritance as a new save while retaining a dirty editor until saved", async () => {
    const client = api();
    const site = { id: "one", name: "one", title: "One", key: "one" };
    const requests = [];
    client.sites = async () => ({ sites: [site], operations: {} });
    client.forSite = () => ({
      ...api(),
      target: { scope: "site" },
      site,
      source: async () => ({
        javascript: "",
        css: "body { color: red; }",
        overrides: { javascript: false, css: true },
        account: { javascript: "", css: "body { color: blue; }" },
      }),
      save: async (snapshot) => {
        requests.push(snapshot);
        return { revision: { id: "new-inherit-revision" } };
      },
    });
    const el = await openAccount(client);
    await waitUntil(
      () => el.workspace && el.workspace._sourceLoaded && el._sites.length,
    );
    await el._selectTarget("one");
    await waitUntil(() => el.workspace._sourceLoaded);
    await el.workspace.loadHistoryRevision("css", {
      code: "",
      override: false,
    });
    expect(el.workspace.hasUnsavedChanges("css")).to.equal(true);
    expect(requests).to.have.length(0);
    expect(await el.save("css")).to.equal(true);
    expect(requests).to.deep.equal([
      { language: "css", code: "", override: false },
    ]);
    expect(el.workspace.sourceData.overrides.css).to.equal(false);
  });
});

describe("HAX component preview and site action placement", () => {
  it("initializes the real HAX preview components inside the isolated sample", async () => {
    const el = await openAccount(api());
    await waitUntil(
      () => el.workspace && el.workspace._previewReady,
      "HAX component preview becomes ready",
      { timeout: 15000 },
    );
    expect(el.workspace._runtimeError).to.equal("");
    const content = new DOMParser().parseFromString(
      el.workspace._fixture.markup,
      "text/html",
    );
    expect(content.querySelector("accent-card")).to.exist;
    expect(content.querySelector("grid-plate")).to.exist;
    expect(content.querySelector("a11y-collapse[heading-button]")).to.exist;
    expect(
      content.querySelector("ddd-card, header, footer, nav, button"),
    ).to.equal(null);
  });

  it("shows Copy account code for either language in the preview controls row", async () => {
    const client = api();
    const site = { id: "one", name: "one", title: "One", key: "one" };
    client.sites = async () => ({ sites: [site], operations: {} });
    client.forSite = () => ({
      ...api(),
      target: { scope: "site" },
      site,
      source: async () => ({
        javascript: "",
        css: "",
        overrides: { javascript: false, css: false },
        account: { javascript: "", css: "" },
      }),
    });
    const el = await openAccount(client);
    await waitUntil(
      () => el.workspace && el.workspace._sourceLoaded && el._sites.length,
    );
    const accountButtons = el.workspace.querySelectorAll(
      ".scope-options button",
    );
    expect(accountButtons.length).to.equal(1);
    expect(
      Array.from(accountButtons).every((button) => button.disabled),
    ).to.equal(true);
    await el._selectTarget("one");
    await waitUntil(() =>
      el.workspace.querySelector(".scope-options button:enabled"),
    );
    const options = el.workspace.querySelector(
      '.scope-options[slot="scope-actions"]',
    );
    expect(options).to.exist;
    expect(options.tagName).to.equal("DIV");
    const buttons = options.querySelectorAll("button");
    expect(buttons.length).to.equal(1);
    const [button] = buttons;
    expect(button.textContent.trim()).to.equal("Copy account code");
    expect(button.disabled).to.equal(false);
    expect(getComputedStyle(button).borderTopStyle).to.equal("solid");
    el.workspace.sourceData.overrides.css = true;
    el.workspace._setLanguage("css");
    await el.updateComplete;
    expect(options.querySelector("button")).to.equal(button);
    expect(button.disabled).to.equal(false);
    expect(el.shadowRoot.querySelector(".scope-note button")).to.equal(null);
    expect(
      el.workspace.shadowRoot.querySelector(
        '.preview-section .preview-controls slot[name="scope-actions"]',
      ),
    ).to.exist;
  });
});

describe("preview resize notifications", () => {
  it("separates a real browser resize-loop notification from thrown errors and rejected promises", async () => {
    const frame = document.createElement("iframe");
    frame.setAttribute("sandbox", "allow-scripts");
    const messages = [];
    const listener = (event) => {
      if (event.source === frame.contentWindow && event.data.runId === 456)
        messages.push(event.data);
    };
    globalThis.addEventListener("message", listener);
    try {
      frame.srcdoc = createPreviewDocument(
        '<html><head></head><body><div id="resize-target" style="width:10px;height:10px"></div></body></html>',
        "",
        globalThis.location.href,
        {
          css: "",
          javascript: `
          const box = document.getElementById("resize-target");
          const observer = new ResizeObserver(() => {
            box.style.width = box.getBoundingClientRect().width === 10 ? "11px" : "10px";
          });
          globalThis.addEventListener("error", (event) => {
            if (event.isTrusted && event.error === null && event.message === "ResizeObserver loop completed with undelivered notifications.") {
              observer.disconnect();
              setTimeout(() => { throw new Error("ResizeObserver loop completed with undelivered notifications."); }, 0);
              Promise.reject(new Error("Draft promise rejection"));
            }
          });
          observer.observe(box);
        `,
        },
        456,
        "",
      );
      document.body.append(frame);
      await waitUntil(
        () =>
          messages.some(
            (message) => message.type === "preview-layout-notice",
          ) &&
          messages.some(
            (message) =>
              message.type === "preview-error" &&
              message.message.includes("ResizeObserver loop"),
          ) &&
          messages.some(
            (message) =>
              message.type === "preview-error" &&
              message.message.includes("Draft promise rejection"),
          ),
        "Native layout notifications are distinct from real draft failures",
        { timeout: 15000 },
      );
      expect(
        messages.filter((message) => message.type === "preview-layout-notice")
          .length,
      ).to.be.greaterThan(0);
    } finally {
      globalThis.removeEventListener("message", listener);
      frame.remove();
    }
  });

  it("keeps layout notices inside the preview without marking valid code as a runtime failure", async () => {
    const el = await openAccount(api());
    await waitUntil(() => el.workspace && el.workspace._previewReady);
    const workspace = el.workspace;
    const frame = workspace.shadowRoot.querySelector("iframe");
    workspace._handlePreviewMessage({
      source: frame.contentWindow,
      data: { runId: workspace._previewRun, type: "preview-layout-notice" },
    });
    await workspace.updateComplete;
    expect(workspace._runtimeError).to.equal("");
    expect(workspace.canSaveDraft("javascript")).to.equal(true);
    expect(
      workspace.shadowRoot.querySelector(
        ".preview-section .preview-layout-status",
      ).hidden,
    ).to.equal(false);
    expect(
      workspace.shadowRoot.querySelector(".preview-runtime-status").hidden,
    ).to.equal(true);
  });
});

describe("HAX preview element selector", () => {
  it("switches among every bundled registry sample without changing or saving drafts", async function () {
    this.timeout(45000);
    const { previewElements } = await import("../lib/preview-elements.js");
    const client = api();
    let saves = 0;
    client.save = async () => {
      saves++;
    };
    const el = await openAccount(client);
    await waitUntil(
      () => el.workspace && el.workspace._previewReady,
      "Sample gallery initializes",
      { timeout: 15000 },
    );
    const workspace = el.workspace;
    await workspace._replaceDraft(
      "javascript",
      "globalThis.previewSelectionTest = true;",
    );
    await workspace._replaceDraft(
      "css",
      "[data-preview-element] { outline: 2px solid purple; }",
    );
    workspace.validateDraft("javascript");
    workspace.validateDraft("css");
    await waitUntil(() => workspace._previewReady);
    const drafts = workspace._readDrafts();
    expect(previewElements.length).to.equal(17);
    const picker = workspace.shadowRoot.querySelector(
      ".preview-element-picker",
    );
    expect(picker.options.length).to.equal(previewElements.length + 1);
    expect(picker.closest(".preview-controls")).to.exist;
    expect(
      workspace.shadowRoot.querySelector(
        ".preview-toolbar .preview-element-picker",
      ),
    ).to.equal(null);
    picker._openList();
    await picker.updateComplete;
    const option = picker.shadowRoot.querySelector('[role="option"]');
    expect(getComputedStyle(option).fontSize).to.equal(
      getComputedStyle(picker.shadowRoot.querySelector("input")).fontSize,
    );
    picker._closeList();
    for (const element of previewElements) {
      const before = workspace._previewRun;
      picker._select({ value: element.tag, label: element.title });
      await waitUntil(
        () => workspace._previewRun > before && workspace._previewReady,
        `${element.tag} initializes`,
        { timeout: 15000 },
      );
      expect(workspace._runtimeError, element.tag).to.equal("");
      const rendered = new DOMParser().parseFromString(
        workspace._previewDocument,
        "text/html",
      );
      expect(
        rendered.querySelectorAll("[data-preview-element]").length,
      ).to.equal(1);
      expect(
        rendered
          .querySelector("[data-preview-element]")
          .getAttribute("data-preview-element"),
      ).to.equal(element.tag);
      expect(rendered.querySelector(element.tag)).to.exist;
      expect(workspace._readDrafts()).to.deep.equal(drafts);
      expect(workspace.hasUnsavedChanges("javascript")).to.equal(true);
      expect(workspace.hasUnsavedChanges("css")).to.equal(true);
    }
    workspace._setPreviewElement("all");
    await waitUntil(() => workspace._previewReady);
    const gallery = new DOMParser().parseFromString(
      workspace._previewDocument,
      "text/html",
    );
    expect(gallery.querySelectorAll("[data-preview-element]").length).to.equal(
      previewElements.length,
    );
    expect(saves).to.equal(0);
  });
  it("plays the embedded video inside the isolated preview", async function () {
    this.timeout(20000);
    const el = await openAccount(api());
    await waitUntil(
      () => el.workspace && el.workspace._previewReady,
      "Preview initializes",
      { timeout: 15000 },
    );
    const workspace = el.workspace;
    let result;
    const listener = (event) => {
      if (
        event.source ===
          workspace.shadowRoot.querySelector("iframe").contentWindow &&
        event.data.type === "sample-video-playback"
      )
        result = event.data;
    };
    globalThis.addEventListener("message", listener);
    try {
      workspace._setPreviewElement("video");
      await workspace._replaceDraft(
        "javascript",
        `
        const video = document.querySelector("video");
        video.muted = true;
        await video.play();
        await new Promise(resolve => video.addEventListener("timeupdate", resolve, { once: true }));
        video.pause();
        globalThis.parent.postMessage({ type: "sample-video-playback", time: video.currentTime, source: video.currentSrc }, "*");
      `,
      );
      workspace.validateDraft("javascript");
      await waitUntil(() => result, "Embedded video plays", { timeout: 15000 });
      expect(result.time).to.be.greaterThan(0);
      expect(result.source).to.match(/^data:video\/webm;base64,/);
      expect(workspace._runtimeError).to.equal("");
    } finally {
      globalThis.removeEventListener("message", listener);
    }
  });
  it("loads component icons as offline SVG images in the opaque preview", async function () {
    this.timeout(20000);
    const el = await openAccount(api());
    await waitUntil(
      () => el.workspace && el.workspace._previewReady,
      "Preview initializes",
      { timeout: 15000 },
    );
    const workspace = el.workspace;
    let result;
    const listener = (event) => {
      if (
        event.source ===
          workspace.shadowRoot.querySelector("iframe").contentWindow &&
        event.data.type === "sample-icon-images"
      )
        result = event.data;
    };
    globalThis.addEventListener("message", listener);
    try {
      await workspace._replaceDraft(
        "javascript",
        `
        await new Promise(resolve => globalThis.setTimeout(resolve, 100));
        const icons = [];
        function collect(root) {
          for (const element of root.querySelectorAll("*")) {
            if (["simple-icon", "simple-icon-lite"].includes(element.localName) && element.icon) icons.push(element);
            if (element.shadowRoot) collect(element.shadowRoot);
          }
        }
        collect(document);
        const failures = [];
        await Promise.all(icons.map(async icon => {
          if (!icon.src || !icon.src.startsWith("data:image/svg+xml;base64,")) {
            failures.push(icon.icon);
            return;
          }
          const image = new Image();
          image.src = icon.src;
          try { await image.decode(); } catch { failures.push(icon.icon); }
        }));
        globalThis.parent.postMessage({ type: "sample-icon-images", count: icons.length, failures }, "*");
      `,
      );
      workspace.validateDraft("javascript");
      await waitUntil(() => result, "Offline icons decode", { timeout: 15000 });
      expect(result.count).to.be.greaterThan(20);
      expect(result.failures).to.deep.equal([]);
      expect(workspace._runtimeError).to.equal("");
    } finally {
      globalThis.removeEventListener("message", listener);
    }
  });
});
