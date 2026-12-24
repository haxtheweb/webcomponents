#!/usr/bin/env node

/**
 * Which translations were made from English that has since been reworded?
 *
 * A missing translation is easy to see. One made from older English is not:
 * the file has text in it, so a translation pass takes it for finished and the
 * old meaning ships in every other language.
 *
 * scripts/translation-sources.json remembers, for each translated string, a
 * short hash of the English its translations were made from. When the English
 * no longer matches, the string is listed here until it is translated again.
 *
 *   node scripts/translation-sources.mjs             list strings to retranslate
 *   node scripts/translation-sources.mjs --json      the same, for a tool to read
 *   node scripts/translation-sources.mjs --strict    exit 1 if there are any, or
 *       a translated setting names no property, attribute or slot to check it by
 *   node scripts/translation-sources.mjs <files>     only these English files
 *   node scripts/translation-sources.mjs --record    after translating: remember
 *       the English now. A string stays listed while any language still has the
 *       text it had on the base branch (--base <ref>, default origin/master).
 *   node scripts/translation-sources.mjs --record --keep <namespace>:<key>
 *       the old translations still fit (a typo or punctuation fix)
 *
 * English is read from locales/<namespace>.en.json, or for block settings from
 * lib/<tag>.haxProperties.json. Settings written inside the element's JS are
 * not covered; the count is printed.
 *
 * Feature PRs only change English, so a listed string is expected there and
 * never blocks. The translation pass clears the list.
 */
import { spawnSync } from "node:child_process";
import console from "node:console";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const RECORD = "scripts/translation-sources.json";
const IDENTITY = ["property", "attribute", "slot"];

export const hashOf = (text) =>
  createHash("sha256").update(text).digest("hex").slice(0, 10);

const readJson = (file) => JSON.parse(fs.readFileSync(file, "utf8"));

/**
 * Every string in a locale file, by path. Settings are named by the property,
 * attribute or slot they set, not their position, so reordering a block's
 * settings changes nothing.
 */
export function strings(node, prefix = "", out = new Map()) {
  if (typeof node === "string") {
    out.set(prefix, node);
  } else if (Array.isArray(node)) {
    node.forEach((item, i) => {
      // the default slot is named "", so it goes by "slot"
      const field = IDENTITY.find((id) => typeof item?.[id] === "string");
      strings(item, `${prefix}[${field ? item[field] || field : i}]`, out);
    });
  } else if (node && typeof node === "object") {
    Object.keys(node).forEach((key) => {
      if (!IDENTITY.includes(key)) {
        strings(node[key], prefix ? `${prefix}.${key}` : key, out);
      }
    });
  }
  return out;
}

/** Namespaces with translations: their English file and language files. */
export function findNamespaces(root) {
  const found = new Map();
  const elements = path.join(root, "elements");
  fs.readdirSync(elements)
    .sort()
    .forEach((element) => {
      const dir = path.join(elements, element, "locales");
      if (!fs.existsSync(dir)) {
        return;
      }
      fs.readdirSync(dir)
        .sort()
        .forEach((file) => {
          const match = file.match(/^(.+)\.([^.]+)\.json$/);
          if (!match) {
            return;
          }
          const [, namespace, language] = match;
          if (!found.has(namespace)) {
            found.set(namespace, { english: null, languages: new Map() });
          }
          const entry = found.get(namespace);
          const relative = `elements/${element}/locales/${file}`;
          if (language === "en") {
            entry.english = relative;
          } else {
            entry.languages.set(language, relative);
          }
          const settings = `elements/${element}/lib/${namespace}.json`;
          if (
            namespace.endsWith(".haxProperties") &&
            fs.existsSync(path.join(root, settings))
          ) {
            entry.english = settings;
          }
        });
    });
  return found;
}

/** Compare the English now with the English the translations came from. */
export function compare(root, only = null) {
  const file = path.join(root, RECORD);
  const recorded = fs.existsSync(file) ? readJson(file) : {};
  const stale = [];
  const current = {};
  const uncovered = [];
  const unnamed = [];
  findNamespaces(root).forEach((entry, namespace) => {
    if (!entry.languages.size) {
      return;
    }
    if (!entry.english) {
      uncovered.push(namespace);
      return;
    }
    if (only && !only.has(entry.english)) {
      return;
    }
    const english = strings(readJson(path.join(root, entry.english)));
    const translated = new Set();
    entry.languages.forEach((locale) => {
      strings(readJson(path.join(root, locale))).forEach((value, key) => {
        if (value.trim()) {
          translated.add(key);
        }
      });
    });
    current[namespace] = {};
    [...translated].sort().forEach((key) => {
      const text = english.get(key);
      if (text === undefined && /^settings\.\w+\[\d+\]/.test(key)) {
        unnamed.push({ namespace, key });
      }
      if (typeof text !== "string" || !text.trim()) {
        return;
      }
      const now = hashOf(text);
      current[namespace][key] = now;
      const was = recorded[namespace]?.[key];
      if (was && was !== now) {
        stale.push({
          namespace,
          key,
          english: text,
          file: entry.english,
          was,
        });
      }
    });
  });
  return { stale, current, uncovered, unnamed };
}

/** Files as they are on the base branch, in one git process. */
export function filesAt(root, ref, files) {
  const result = spawnSync("git", ["cat-file", "--batch"], {
    cwd: root,
    input: files.map((file) => `${ref}:${file}\n`).join(""),
    maxBuffer: 1024 * 1024 * 1024,
  });
  if (result.status !== 0) {
    throw new Error(`git cat-file failed: ${result.stderr}`);
  }
  const contents = new Map();
  let at = 0;
  files.forEach((file) => {
    const end = result.stdout.indexOf(10, at);
    const header = result.stdout.toString("utf8", at, end);
    at = end + 1;
    if (header.endsWith(" missing")) {
      return;
    }
    const size = Number(header.split(" ").pop());
    contents.set(file, result.stdout.toString("utf8", at, at + size));
    at += size + 1;
  });
  return contents;
}

/**
 * Remember the English now. A reworded string is only marked translated when
 * every language's text differs from the base branch, so a pass that covers
 * some languages cannot hide the rest.
 */
export function record(root, base, keep = new Set()) {
  const { stale, current } = compare(root);
  const waiting = [];
  if (stale.some(({ namespace, key }) => !keep.has(`${namespace}:${key}`))) {
    const at = spawnSync("git", ["merge-base", "HEAD", base], {
      cwd: root,
      encoding: "utf8",
    });
    if (at.status !== 0) {
      throw new Error(`cannot find ${base}; fetch it or pass --base <ref>`);
    }
    const namespaces = findNamespaces(root);
    const names = [...new Set(stale.map((item) => item.namespace))];
    const files = names.flatMap((name) => [
      ...namespaces.get(name).languages.values(),
    ]);
    const before = filesAt(root, at.stdout.trim(), files);
    const parsed = new Map();
    const text = (file, key, old) => {
      const id = `${old ? "old" : "new"}:${file}`;
      if (!parsed.has(id)) {
        const source = old
          ? before.get(file)
          : fs.readFileSync(path.join(root, file), "utf8");
        parsed.set(id, source ? strings(JSON.parse(source)) : new Map());
      }
      return parsed.get(id).get(key);
    };
    stale.forEach(({ namespace, key, was }) => {
      if (keep.has(`${namespace}:${key}`)) {
        return;
      }
      const languages = [...namespaces.get(namespace).languages]
        .filter(([, file]) => {
          const now = text(file, key, false);
          return now !== undefined && now === text(file, key, true);
        })
        .map(([language]) => language);
      if (languages.length) {
        current[namespace][key] = was;
        waiting.push({ namespace, key, languages });
      }
    });
  }
  const sorted = {};
  Object.keys(current)
    .sort()
    .forEach((namespace) => {
      if (Object.keys(current[namespace]).length) {
        sorted[namespace] = current[namespace];
      }
    });
  fs.writeFileSync(
    path.join(root, RECORD),
    `${JSON.stringify(sorted, null, 2)}\n`,
  );
  return { waiting, updated: stale.length - waiting.length };
}

function summary(stale, unnamed) {
  if (!process.env.GITHUB_STEP_SUMMARY) {
    return;
  }
  const cell = (text) =>
    text.replace(/\\/g, "\\\\").replace(/\|/g, "\\|").replace(/\s+/g, " ");
  const rows = stale
    .slice(0, 200)
    .map(
      ({ namespace, key, english }) =>
        `| ${cell(namespace)} | ${cell(key)} | ${cell(english)} |`,
    );
  fs.appendFileSync(
    process.env.GITHUB_STEP_SUMMARY,
    [
      "## Translations made from older English",
      "",
      stale.length
        ? `${stale.length} string(s) were reworded after they were translated. Nothing to do in a feature PR; the next translation pass picks them up.`
        : "None.",
      ...(rows.length
        ? ["", "| Namespace | Key | English now |", "| --- | --- | --- |"]
        : []),
      ...rows,
      ...(unnamed.length
        ? [
            "",
            `${unnamed.length} translated setting(s) cannot be checked: the locale entry has no property, attribute or slot.`,
            "",
            ...unnamed
              .slice(0, 50)
              .map(({ namespace, key }) => `- ${cell(`${namespace}:${key}`)}`),
          ]
        : []),
      "",
    ].join("\n"),
  );
}

function main(argv) {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
  const flags = new Set();
  const keep = new Set();
  const files = new Set();
  let base = "origin/master";
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--base") {
      base = argv[++i];
    } else if (argv[i] === "--keep") {
      keep.add(argv[++i]);
    } else if (argv[i].startsWith("--")) {
      flags.add(argv[i]);
    } else {
      files.add(argv[i].replace(/^\.\//, ""));
    }
  }
  if (flags.has("--record")) {
    const { waiting, updated } = record(root, base, keep);
    console.log(
      `translation-sources: recorded, ${updated} reworded string(s) cleared`,
    );
    waiting.forEach(({ namespace, key, languages }) =>
      console.log(
        `  still to translate: ${namespace}:${key} in ${languages.length} language(s): ${languages.slice(0, 12).join(" ")}${languages.length > 12 ? " ..." : ""}`,
      ),
    );
    return 0;
  }
  const { stale, uncovered, unnamed } = compare(
    root,
    files.size ? files : null,
  );
  if (flags.has("--json")) {
    console.log(JSON.stringify(stale, null, 2));
  } else {
    stale.forEach(({ namespace, key, english }) =>
      console.log(`  ${namespace}:${key}  ${english}`),
    );
    console.log(
      `translation-sources: ${stale.length} string(s) translated from older English`,
    );
    unnamed.forEach(({ namespace, key }) =>
      console.log(
        `  cannot check ${namespace}:${key}: give the locale entry the property, attribute or slot it translates`,
      ),
    );
    if (uncovered.length && !files.size) {
      console.log(
        `Not covered, English is inside the element's JS: ${uncovered.length} namespace(s)`,
      );
    }
  }
  summary(stale, unnamed);
  return flags.has("--strict") && stale.length + unnamed.length ? 1 : 0;
}

if (
  process.argv[1] &&
  fileURLToPath(import.meta.url) === fs.realpathSync(process.argv[1])
) {
  process.exitCode = main(process.argv.slice(2));
}
