/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
// Capture helper (runs in the haxcms-elements demo page, never shipped):
// the demo has no git, so answer Page history's requests with a few sample
// versions the way haxcms-site-editor answers them from a real backend,
// then open Page history for the active page.
(() => {
  const now = Math.floor(Date.now() / 1000);
  const at = (s) => ({
    timestamp: now - s,
    date: new Date((now - s) * 1000).toISOString(),
  });
  const revisions = [
    {
      hash: "c3".repeat(20),
      author: "You",
      ...at(240),
      message: "Committed changes",
    },
    {
      hash: "b2".repeat(20),
      author: "You",
      ...at(5400),
      message: "Page details updated: meme-maker",
    },
    {
      hash: "a1".repeat(20),
      author: "Sam",
      ...at(86400 * 2),
      message: "Committed changes",
    },
    {
      hash: "9f".repeat(20),
      author: "Sam",
      ...at(86400 * 6),
      message: "Committed changes",
    },
  ];
  const content = {
    ["c3".repeat(20)]:
      "<h2>How to make a meme</h2><p>Find an image everyone knows, then add short text that turns it on its head.</p><ul><li>Find image</li><li>Write the caption</li><li>Share it</li></ul>",
    ["b2".repeat(20)]:
      "<h2>How to make a meme</h2><p>Find an image, then add text.</p><ul><li>Find image</li><li>Share it</li></ul>",
    ["a1".repeat(20)]:
      "<h2>Making memes</h2><p>Find an image, then add text.</p>",
    ["9f".repeat(20)]: "<h2>Making memes</h2>",
  };
  const answer = (name, data) =>
    setTimeout(
      () =>
        globalThis.dispatchEvent(new CustomEvent(name, { detail: { data } })),
      50,
    );
  globalThis.addEventListener(
    "haxcms-load-node-revisions",
    (e) => {
      e.stopImmediatePropagation();
      answer("haxcms-node-revisions-loaded", {
        nodeId: e.detail.nodeId,
        nodeTitle: "meme-maker",
        total: revisions.length,
        revisions,
      });
    },
    true,
  );
  globalThis.addEventListener(
    "haxcms-load-node-revision",
    (e) => {
      e.stopImmediatePropagation();
      const revision = revisions.find((r) => r.hash === e.detail.hash);
      answer("haxcms-node-revision-loaded", {
        nodeId: e.detail.nodeId,
        revision,
        content: content[e.detail.hash] || "",
        hasItemMetadata: true,
        itemMetadata: { title: "meme-maker", metadata: {} },
      });
    },
    true,
  );
  // answer a comparison with both versions, as the backend does
  const side = (hash) => ({
    revision: revisions.find((r) => r.hash === hash),
    content: content[hash] || "",
    hasItemMetadata: true,
    itemMetadata: { title: "meme-maker", metadata: {} },
  });
  globalThis.addEventListener(
    "haxcms-compare-node-revisions",
    (e) => {
      e.preventDefault();
      e.stopImmediatePropagation();
      const { nodeId, from, to } = e.detail;
      setTimeout(
        () =>
          globalThis.dispatchEvent(
            new CustomEvent("haxcms-node-revisions-compared", {
              detail: {
                from,
                to,
                data: { nodeId, from: side(from), to: side(to) },
              },
            }),
          ),
        50,
      );
    },
    true,
  );
  globalThis.dispatchEvent(
    new CustomEvent("haxcms-open-page-revisions", {
      bubbles: true,
      composed: true,
      detail: {},
    }),
  );
})();
