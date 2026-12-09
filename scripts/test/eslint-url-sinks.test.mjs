// Tests for scripts/eslint-rules/url-sinks.mjs and the CodeQL model pack that
// names the same guards as sanitizers.
// Run: node --test scripts/test/eslint-url-sinks.test.mjs (yarn test:scripts)
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { RuleTester } from "eslint";
import plugin from "../eslint-rules/url-sinks.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

const tester = new RuleTester({
  languageOptions: { ecmaVersion: "latest", sourceType: "module" },
});

// Without mocha-style globals, RuleTester.run asserts synchronously and
// throws on the first mismatch, so each run sits inside one node:test test.
RuleTester.describe = function (name, fn) {
  fn();
};
RuleTester.it = function (name, fn) {
  fn();
};

const rule = plugin.rules["unsanitized-url-sink"];
const error = { messageId: "sink" };

test("unsanitized-url-sink", () => {
  tester.run("unsanitized-url-sink", rule, {
    valid: [
      // fixed strings and fixed starts that settle the scheme
      `a.href = "https://haxtheweb.org";`,
      "a.href = `#${this.id}`;",
      "a.href = `/sites/${slug}`;",
      "a.href = `https://github.com/${org}/${repo}`;",
      `a.href = "/x/" + id;`,
      `a.href = "mailto:" + this.email;`,
      // guards
      `a.href = sanitizeURLValue(this.link, "");`,
      `a.href = this.ok ? sanitizeURLValue(this.link, "") : "#";`,
      `const safe = sanitizeURLValue(raw, ""); a.href = safe;`,
      `a.href = this._safeHref(value) || "#";`,
      `a.href = safeHref(value);`,
      `a.href = this._safeFileHref;`,
      `globalThis.location.href = safeNavigateHref(target);`,
      `globalThis.location.assign(sanitizeURLValue(next, "/"));`,
      `globalThis.open(sanitizeURLValue(url, ""), "_blank");`,
      `a.setAttribute("href", sanitizeURLValue(link, ""));`,
      `a.setAttribute("title", this.title);`,
      `a.setAttribute("href", "#top");`,
      // templates
      'html`<a href="${sanitizeURLValue(this.link, "")}">x</a>`;',
      'html`<a href="#${this.id}">x</a>`;',
      'html`<a href="/sites/${this.slug}">x</a>`;',
      'html`<img src="${this.source}" alt="">`;',
      'html`<link rel="stylesheet" href="${this.themePath}">`;',
      'html`<iframe src="${sanitizeEmbeddableURL(this.source, "")}"></iframe>`;',
      'html`<a title="${this.link}">x</a>`;',
      'css`a { --href: ${x}; }`;',
      // not the page address, and not a URL
      `this.location = location;`,
      `this.manifest.metadata.author.location = place;`,
      `globalThis.UserScaffoldInstance.action = { type: "drop" };`,
      `el.action = () => go();`,
    ],
    invalid: [
      { code: `a.href = this.link;`, errors: [error] },
      { code: `a.href = url.href;`, errors: [error] },
      { code: `form.action = this.endPoint;`, errors: [error] },
      { code: `globalThis.location.href = redirectUrl;`, errors: [error] },
      { code: `globalThis.location = next;`, errors: [error] },
      { code: `location.replace(next);`, errors: [error] },
      { code: `globalThis.document.location = next;`, errors: [error] },
      { code: `globalThis.open(url, "_blank");`, errors: [error] },
      { code: `a.setAttribute("href", link);`, errors: [error] },
      { code: `use.setAttribute("xlink:href", link);`, errors: [error] },
      {
        code: `use.setAttributeNS(ns, "xlink:href", link);`,
        errors: [error],
      },
      { code: "a.href = `${base}/x`;", errors: [error] },
      { code: `a.href = base + "/x";`, errors: [error] },
      { code: `a.href = new URL(raw, base).href;`, errors: [error] },
      {
        code: `let target = "#"; if (x) { target = this.link; } a.href = target;`,
        errors: [error],
      },
      { code: 'html`<a href="${this.link}">x</a>`;', errors: [error] },
      { code: "html`<a href=${this.slug}>x</a>`;", errors: [error] },
      {
        code: 'html`<svg><use xlink:href="${this.icon}"></use></svg>`;',
        errors: [error],
      },
      {
        code: 'html`<form action="${this.endPoint}" method="post"></form>`;',
        errors: [error],
      },
      {
        code: 'html`<button formaction="${this.go}">x</button>`;',
        errors: [error],
      },
      {
        code: 'html`<iframe title="x" src="${this.source}"></iframe>`;',
        errors: [error],
      },
      { code: 'html`<embed src="${this.source}">`;', errors: [error] },
      { code: 'html`<object data="${this.file}"></object>`;', errors: [error] },
    ],
  });
});

// Every row of the CodeQL model pack names a function the file it points at
// still exports: a renamed or moved guard would otherwise drop out of CodeQL
// silently and its callers would come back as alerts.
test("CodeQL sanitizer models name real exports", () => {
  const dir = path.join(
    ROOT,
    ".github/codeql/extensions/haxtheweb-sanitizers/models",
  );
  const rows = [];
  for (const file of fs.readdirSync(dir)) {
    const text = fs.readFileSync(path.join(dir, file), "utf8");
    for (const m of text.matchAll(
      /\["(?:file:)?(?:@haxtheweb\/)?(?:elements\/)?(utils\/lib\/[\w-]+\.js)", "Member\[(\w+)\]/g,
    )) {
      rows.push([m[1], m[2]]);
    }
  }
  assert.ok(rows.length >= 10, "model rows found");
  for (const [rel, name] of rows) {
    const source = fs.readFileSync(path.join(ROOT, "elements", rel), "utf8");
    assert.match(
      source,
      new RegExp(`export function ${name}\\b`),
      `${rel} exports ${name}`,
    );
  }
});
