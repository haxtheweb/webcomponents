/**
 * Copyright 2026 cjh6976-prog, Brandon Park, The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { expect, fixture, html, waitUntil } from "@open-wc/testing";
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
    expect(el.shadowRoot.querySelector("nav")).to.equal(null);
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
