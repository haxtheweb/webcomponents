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
describe("HAX custom-code integration", () => {
  it("loads saved and historical source as inert text with exact whitespace", async () => {
    const saved = {
      javascript:
        '\n  const markup = "</template><img src=x onerror=alert(1)>&amp;";\n\t',
      css: "\n  body { color: blue; }\n\t",
    };
    const client = api();
    client.source = async () => saved;
    const el = await fixture(html`<custom-code .api=${client}></custom-code>`);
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
    const el = await fixture(html`<custom-code .api=${client}></custom-code>`);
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

  it("saves valid CSS independently of invalid JavaScript", async () => {
    const requests = [];
    const client = api();
    client.save = async (snapshot) => {
      requests.push(snapshot);
      return { revision: { id: "saved" } };
    };
    const el = await fixture(html`<custom-code .api=${client}></custom-code>`);
    await waitUntil(() => el.workspace && el.workspace._sourceLoaded);
    await el.workspace._replaceDraft("javascript", "const broken = ;");
    const code = "\nbody { color: blue; }\n";
    await el.workspace._replaceDraft("css", code);
    el.workspace._setLanguage("css");
    await el.updateComplete;
    expect(el.shadowRoot.querySelector(".save-button").disabled).to.equal(
      false,
    );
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
      const el = await fixture(
        html`<custom-code .api=${client}></custom-code>`,
      );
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
    const el = await fixture(html`<custom-code .api=${client}></custom-code>`);
    await waitUntil(() => el.workspace && el.workspace._previewError);
    const code = "body { color: blue; }";
    await el.workspace._replaceDraft("css", code);
    expect(await el.save("css")).to.equal(false);
    expect(saves).to.equal(0);
    expect(el.workspace._readDrafts().css).to.equal(code);
  });

  it("composes existing editors with separate drafts and an opaque preview", async () => {
    const el = await fixture(html`<custom-code .api=${api()}></custom-code>`);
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
    const el = await fixture(html`<custom-code .api=${client}></custom-code>`);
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
    const el = await fixture(html`<custom-code .api=${client}></custom-code>`);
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

describe("tab-local custom-code draft recovery", () => {
  let key, saved;
  beforeEach(() => {
    key = `hax-custom-code-draft:v1:test-${globalThis.crypto.randomUUID()}`;
    saved = { javascript: "const saved = true;", css: "p { color: blue; }" };
  });
  afterEach(() => {
    fixtureCleanup();
    globalThis.sessionStorage.removeItem(key);
    globalThis.sessionStorage.removeItem(key + "-other");
  });
  const client = (scopeKey, getSaved) => {
    let active = true;
    return {
      ...api(),
      source: async () => ({ ...getSaved() }),
      draftScope: async () => ({ key: scopeKey, isCurrent: () => active }),
      dispose: () => {
        active = false;
      },
    };
  };
  const open = async (scopeKey, getSaved) => {
    const el = await fixture(
      html`<custom-code .api=${client(scopeKey, getSaved)}></custom-code>`,
    );
    await waitUntil(() => el.workspace && el.workspace._sourceLoaded);
    return el;
  };
  it("restores both drafts as inert text with exact whitespace and no backend save", async () => {
    const drafts = {
      javascript:
        '\n const markup = "</template><img src=x onerror=alert(1)>";\n\t',
      css: "\n p { color: magenta; }\n\t",
    };
    let el = await open(key, () => saved);
    for (const language of ["javascript", "css"])
      await el.workspace._replaceDraft(language, drafts[language]);
    el.remove();
    const record = JSON.parse(globalThis.sessionStorage.getItem(key));
    expect(Object.keys(record).sort()).to.deep.equal([
      "base",
      "drafts",
      "version",
    ]);
    expect(record.base).to.deep.equal(saved);
    expect(record.drafts).to.deep.equal(drafts);
    el = await open(key, () => saved);
    expect(el.workspace._readDrafts()).to.deep.equal(drafts);
    expect(el.dirty).to.equal(true);
    expect(el.workspace._historyNotice).to.include(
      "Recovered unsaved JavaScript and CSS",
    );
    expect(el.workspace.querySelector("img")).to.equal(null);
  });
  it("keeps empty drafts and clears recovery when they are discarded", async () => {
    let el = await open(key, () => saved);
    await el.workspace._replaceDraft("css", "");
    el.remove();
    el = await open(key, () => saved);
    expect(el.workspace._readDrafts().css).to.equal("");
    expect(el.dirty).to.equal(true);
    await el.workspace.discardDraft("css");
    el.workspace._persistDrafts();
    expect(globalThis.sessionStorage.getItem(key)).to.equal(null);
    expect(el.workspace._readDrafts()).to.deep.equal(saved);
  });
  it("clears the saved language while retaining another language's unsaved draft", async () => {
    let el = await open(key, () => saved);
    await el.workspace._replaceDraft("javascript", "const changed = true;");
    await el.workspace._replaceDraft("css", "p { color: magenta; }");
    saved.javascript = "const changed = true;";
    el.workspace.markSaved("javascript", saved.javascript);
    el.remove();
    el = await open(key, () => saved);
    expect(el.workspace._readDrafts()).to.deep.equal({
      javascript: saved.javascript,
      css: "p { color: magenta; }",
    });
    expect(el.workspace.hasUnsavedChanges("javascript")).to.equal(false);
    expect(el.workspace.hasUnsavedChanges("css")).to.equal(true);
    await el.workspace.discardDraft("css");
    el.workspace._persistDrafts();
    expect(globalThis.sessionStorage.getItem(key)).to.equal(null);
  });
  it("warns when the server version changed and retains that warning across another reload", async () => {
    let el = await open(key, () => saved);
    await el.workspace._replaceDraft("javascript", "const unsaved = true;");
    el.remove();
    saved.javascript = "const savedElsewhere = true;";
    for (let reload = 0; reload < 2; reload++) {
      el = await open(key, () => saved);
      expect(el.workspace._readDrafts().javascript).to.equal(
        "const unsaved = true;",
      );
      expect(el.workspace._savedDrafts.javascript).to.equal(saved.javascript);
      expect(el.workspace._historyNotice).to.include(
        "saved version also changed",
      );
      el.remove();
    }
  });
  it("does not restore one account's draft into another account", async () => {
    let el = await open(key, () => saved);
    await el.workspace._replaceDraft(
      "javascript",
      "const privateDraft = true;",
    );
    el.remove();
    el = await open(key + "-other", () => saved);
    expect(el.workspace._readDrafts()).to.deep.equal(saved);
    expect(el.dirty).to.equal(false);
    expect(globalThis.sessionStorage.getItem(key)).not.to.equal(null);
  });
  it("requires reopening instead of copying in-memory drafts into a changed account", async () => {
    const el = await open(key, () => saved);
    await el.workspace._replaceDraft(
      "javascript",
      "const privateDraft = true;",
    );
    el.workspace._persistDrafts();
    el.workspace.api = client(key + "-other", () => saved);
    el.workspace._loadPreview();
    await waitUntil(() => !!el.workspace._previewError);
    expect(el.workspace._sourceLoaded).to.equal(false);
    expect(el.workspace._previewError).to.include("account changed");
    expect(globalThis.sessionStorage.getItem(key + "-other")).to.equal(null);
    expect(globalThis.sessionStorage.getItem(key)).not.to.equal(null);
  });
  it("does not let delayed recovery overwrite newer typing", async () => {
    globalThis.sessionStorage.setItem(
      key,
      JSON.stringify({
        version: 1,
        base: saved,
        drafts: { ...saved, javascript: "const olderDraft = true;" },
      }),
    );
    let finish;
    const delayed = client(key, () => saved);
    delayed.draftScope = () =>
      new Promise((resolve) => {
        finish = resolve;
      });
    const el = await fixture(html`<custom-code .api=${delayed}></custom-code>`);
    await waitUntil(() => !!finish);
    await el.workspace._replaceDraft("javascript", "const newerTyping = true;");
    finish({ key, isCurrent: () => true });
    await waitUntil(() => el.workspace._sourceLoaded);
    expect(el.workspace._readDrafts().javascript).to.equal(
      "const newerTyping = true;",
    );
  });
  it("does not restore browser drafts before authenticated saved-code loading succeeds", async () => {
    const record = JSON.stringify({
      version: 1,
      base: saved,
      drafts: { ...saved, javascript: "const localOnly = true;" },
    });
    globalThis.sessionStorage.setItem(key, record);
    const denied = client(key, () => saved);
    denied.source = async () => {
      throw new Error("Sign in to HAX");
    };
    const el = await fixture(html`<custom-code .api=${denied}></custom-code>`);
    await waitUntil(() => el.workspace && !!el.workspace._previewError);
    expect(el.workspace._sourceLoaded).to.equal(false);
    expect(el.workspace._readDrafts().javascript).to.equal("");
    expect(globalThis.sessionStorage.getItem(key)).to.equal(record);
  });
  it("ignores malformed recovery data and loads the saved source", async () => {
    globalThis.sessionStorage.setItem(key, "{broken");
    const el = await open(key, () => saved);
    expect(el.workspace._readDrafts()).to.deep.equal(saved);
    expect(el.dirty).to.equal(false);
    expect(el.workspace._historyNotice).to.include("could not be recovered");
  });
  it("keeps editing and saving available when browser storage is unavailable", async () => {
    const el = await open(key, () => saved);
    const setItem = Storage.prototype.setItem;
    Storage.prototype.setItem = () => {
      throw new Error("Storage blocked");
    };
    try {
      await el.workspace._replaceDraft("javascript", "const retained = true;");
      el.workspace._persistDrafts();
      expect(el.workspace._readDrafts().javascript).to.equal(
        "const retained = true;",
      );
      expect(el.workspace.canSaveDraft("javascript")).to.equal(true);
      expect(el.workspace._historyNotice).to.include(
        "Draft recovery is unavailable",
      );
    } finally {
      Storage.prototype.setItem = setItem;
    }
  });
});
