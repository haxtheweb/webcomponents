import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { compare, record, strings } from "../translation-sources.mjs";

const git = (root, ...args) =>
  execFileSync(
    "git",
    [
      "-c",
      "user.name=t",
      "-c",
      "user.email=t@example.com",
      "-c",
      "commit.gpgsign=false",
      ...args,
    ],
    { cwd: root, encoding: "utf8" },
  );

function write(root, file, data) {
  const full = path.join(root, file);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, JSON.stringify(data));
}

const locale = (lang) => `elements/my-tag/locales/my-tag.${lang}.json`;

/** a repo whose translations match their English */
function repo(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "sources-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  fs.mkdirSync(path.join(root, "scripts"));
  write(root, locale("en"), { save: "Save", kits: "Skeletons" });
  write(root, locale("fr"), { save: "Enregistrer", kits: "Squelettes" });
  write(root, locale("de"), { save: "Speichern", kits: "Skelette" });
  record(root, "HEAD");
  git(root, "init", "-q");
  git(root, "add", "-A");
  git(root, "commit", "-qm", "start");
  return root;
}
const keys = (root) => compare(root).stale.map((item) => item.key);

test("rewording the English lists the string", (t) => {
  const root = repo(t);
  assert.deepEqual(keys(root), []);
  write(root, locale("en"), { save: "Save", kits: "Kits" });
  assert.deepEqual(keys(root), ["kits"]);
});

test("a string stays listed until every language is translated", (t) => {
  const root = repo(t);
  write(root, locale("en"), { save: "Save", kits: "Kits" });
  write(root, locale("fr"), { save: "Enregistrer", kits: "Kits" });
  const { waiting } = record(root, "HEAD");
  assert.deepEqual(waiting, [
    { namespace: "my-tag", key: "kits", languages: ["de"] },
  ]);
  assert.deepEqual(keys(root), ["kits"]);
  write(root, locale("de"), { save: "Speichern", kits: "Kits" });
  assert.deepEqual(record(root, "HEAD"), { waiting: [], updated: 1 });
  assert.deepEqual(keys(root), []);
});

test("--keep accepts translations that still fit", (t) => {
  const root = repo(t);
  write(root, locale("en"), { save: "Save.", kits: "Skeletons" });
  record(root, "HEAD", new Set(["my-tag:save"]));
  assert.deepEqual(keys(root), []);
});

test("new and untranslated strings are not listed", (t) => {
  const root = repo(t);
  write(root, locale("en"), { save: "Save", kits: "Skeletons", more: "More" });
  assert.deepEqual(keys(root), []);
});

test("removed strings leave the record", (t) => {
  const root = repo(t);
  write(root, locale("en"), { save: "Save" });
  record(root, "HEAD");
  const saved = JSON.parse(
    fs.readFileSync(path.join(root, "scripts/translation-sources.json")),
  );
  assert.deepEqual(Object.keys(saved["my-tag"]), ["save"]);
});

test("block settings are followed by property, not position", (t) => {
  const root = repo(t);
  const settings = (...configure) => ({ settings: { configure } });
  const a = { property: "a", title: "A", icon: "x" };
  const b = { property: "b", title: "B" };
  const english = "elements/my-tag/lib/my-tag.haxProperties.json";
  write(root, english, settings(a, b));
  write(
    root,
    "elements/my-tag/locales/my-tag.haxProperties.fr.json",
    settings({ property: "a", title: "Un" }, { property: "b", title: "Deux" }),
  );
  record(root, "HEAD");
  write(root, english, settings(b, a));
  assert.deepEqual(keys(root), []);
  write(root, english, settings(b, { ...a, title: "Alpha", icon: "y" }));
  assert.deepEqual(keys(root), ["settings.configure[a].title"]);
});

test("strings reads nested option labels", () => {
  assert.deepEqual(
    [
      ...strings({
        settings: { configure: [{ slot: "", options: { en: "English" } }] },
      }),
    ],
    [["settings.configure[slot].options.en", "English"]],
  );
});

test("a translated setting with no name is reported, not skipped", (t) => {
  const root = repo(t);
  write(root, "elements/my-tag/lib/my-tag.haxProperties.json", {
    settings: {
      configure: [
        { property: "a", title: "A" },
        { slot: "", title: "Text" },
      ],
    },
  });
  write(root, "elements/my-tag/locales/my-tag.haxProperties.fr.json", {
    settings: { configure: [{ title: "Un" }, { slot: "", title: "Texte" }] },
  });
  assert.deepEqual(compare(root).unnamed, [
    {
      namespace: "my-tag.haxProperties",
      key: "settings.configure[0].title",
    },
  ]);
});
