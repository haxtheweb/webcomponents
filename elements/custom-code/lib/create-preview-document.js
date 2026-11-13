/**
 * Copyright 2026 cjh6976-prog, Brandon Park, The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
// This function runs inside the sandbox, before any draft JavaScript.
async function runPreview({ javascript, css, runId, componentCode, cspNonce }) {
  const report = (message) => {
    globalThis.parent.postMessage(
      { type: "preview-error", runId, message: String(message).slice(0, 2000) },
      "*",
    );
  };
  globalThis.addEventListener(
    "error",
    (event) => report(event.message || "A preview resource failed to load."),
    true,
  );
  globalThis.addEventListener("unhandledrejection", (event) =>
    report(event.reason),
  );

  try {
    const components = document.createElement("script");
    components.nonce = cspNonce;
    components.textContent = componentCode;
    document.head.append(components);
    let timeout;
    try {
      await Promise.race([
        customElements.whenDefined("ddd-card"),
        new Promise((resolve, reject) => {
          timeout = setTimeout(
            () => reject(new Error("Unable to initialize ddd-card.")),
            10000,
          );
        }),
      ]);
    } finally {
      clearTimeout(timeout);
    }
    await Promise.all(
      Array.from(
        document.querySelectorAll("ddd-card"),
        (card) => card.updateComplete,
      ),
    );
  } catch (error) {
    report(`Component loading failed: ${error.message}`);
    return;
  }

  const style = document.createElement("style");
  style.textContent = css;
  document.head.append(style);

  // Inline module execution preserves module scope and top-level await while
  // using the response CSP nonce. Blob module URLs are blocked by HAX's CSP.
  const module = document.createElement("script");
  module.type = "module";
  module.nonce = cspNonce;
  module.textContent = `${javascript}\n;globalThis.setTimeout(() => {
    globalThis.parent.postMessage({ type: "preview-ready", runId: ${JSON.stringify(runId)} }, "*");
  }, 0);\n//# sourceURL=hax-preview:///custom-preview.js`;
  document.body.append(module);
}

/** Build a fresh fixture document; drafts are serialized as data, not HTML. */
export function createPreviewDocument(
  markup,
  stylesheet,
  fixtureUrl,
  drafts,
  runId,
  componentCode,
) {
  const preview = new DOMParser().parseFromString(markup, "text/html");
  for (const script of preview.querySelectorAll("script")) script.remove();
  for (const link of preview.querySelectorAll('link[rel="stylesheet"]'))
    link.remove();

  const nonceMeta = globalThis.document.querySelector('meta[name="csp-nonce"]');
  const cspNonce = nonceMeta
    ? nonceMeta.content
    : globalThis.crypto.randomUUID();
  const policy = preview.createElement("meta");
  policy.httpEquiv = "Content-Security-Policy";
  policy.content = `default-src 'none'; script-src 'nonce-${cspNonce}'; style-src 'unsafe-inline'; img-src data:; font-src data:; connect-src 'none'; form-action 'none'; base-uri 'none'`;
  preview.head.prepend(policy);

  const base = preview.createElement("base");
  base.href = fixtureUrl;
  // No external assets are loaded in the preview.
  base.remove();

  const style = preview.createElement("style");
  style.textContent = stylesheet;
  preview.head.append(style);

  const bootstrap = preview.createElement("script");
  // Explicit attribute survives serialization of the inert DOMParser document.
  bootstrap.setAttribute("nonce", cspNonce);
  const data = JSON.stringify({
    ...drafts,
    runId,
    componentCode,
    cspNonce,
  }).replace(/</g, "\\u003c");
  bootstrap.textContent = `(${runPreview.toString()})(${data});`;
  preview.body.append(bootstrap);
  return `<!doctype html>\n${preview.documentElement.outerHTML}`;
}
