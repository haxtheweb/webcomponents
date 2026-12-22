#!/usr/bin/env node
/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE.md for full text.
 *
 * Regenerate the plugin list the haxcms-elements demo shows in
 * Site Settings › Plugins, from the real manifests in haxtheweb/haxcms-plugins,
 * so the demo lists the plugins HAXcms actually ships (titles, descriptions,
 * categories, icons, versions, settings forms) and doesn't drift from them.
 *
 *   elements/haxcms-elements/demo/dist/dev/site-api/plugins.json
 *
 * Only plugins a site would list are written: the shipped optional plugins,
 * leaving out hidden helpers and the platform importers (`implements:
 * import.platform`), which are system-level (whether a manifest should say
 * where a plugin may be turned on is open in haxtheweb/issues#3506).
 * The on/off states the demo starts in are not in this file; they live in
 * elements/haxcms-elements/lib/core/utils/haxcms-demo-site-plugins.js.
 *
 * Usage:
 *   node scripts/demo-site-plugins-fixture.mjs --plugins <haxcms-plugins checkout> [--check]
 *
 * --check exits 1 when the committed fixture differs from what the manifests
 * give, without writing it.
 */
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { parse } from "yaml";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.join(
  root,
  "elements/haxcms-elements/demo/dist/dev/site-api/plugins.json",
);

function arg(name) {
  const i = process.argv.indexOf(name);
  return i === -1 ? null : process.argv[i + 1];
}

const pluginsDir = arg("--plugins");
if (!pluginsDir || !fs.existsSync(path.join(pluginsDir, "optional-plugins"))) {
  console.error(
    "usage: node scripts/demo-site-plugins-fixture.mjs --plugins <haxcms-plugins checkout> [--check]",
  );
  process.exit(2);
}

let commit = "";
try {
  commit = execFileSync("git", ["-C", pluginsDir, "rev-parse", "HEAD"], {
    encoding: "utf8",
  }).trim();
} catch {
  commit = "";
}

const implementsName = (i) => (typeof i === "string" ? i : i && i.name);
const isPlatformImporter = (m) =>
  (m.implements || []).map(implementsName).includes("import.platform");

const dir = path.join(pluginsDir, "optional-plugins");
const plugins = [];
const settings = {};
for (const id of fs.readdirSync(dir).sort()) {
  const file = path.join(dir, id, "plugin.yaml");
  if (!fs.existsSync(file)) {
    continue;
  }
  const m = parse(fs.readFileSync(file, "utf8")) || {};
  if (m.hidden === true || isPlatformImporter(m)) {
    continue;
  }
  const entry = {
    id: m.id,
    title: m.title || m.id,
    description: m.description || "",
    version: String(m.version || ""),
    category: m.category || "other",
    icon: m.icon || "",
    tags: Array.isArray(m.tags) ? m.tags : [],
    staticCapable: m.staticCapable === true,
    dependencies: Array.isArray(m.dependencies) ? m.dependencies : [],
    suggests: Array.isArray(m.suggests) ? m.suggests : [],
  };
  if (Array.isArray(m.enableOptions) && m.enableOptions.length) {
    entry.enableOptions = m.enableOptions;
  }
  plugins.push(entry);
  if (typeof m.settings === "string") {
    const sf = path.join(dir, id, m.settings);
    if (fs.existsSync(sf)) {
      const s = JSON.parse(fs.readFileSync(sf, "utf8"));
      if (Array.isArray(s.configure) && s.configure.length) {
        settings[m.id] = s.configure;
      }
    }
  }
}

const out =
  JSON.stringify(
    {
      source: {
        repo: "https://github.com/haxtheweb/haxcms-plugins",
        commit,
        path: "optional-plugins/*/plugin.yaml",
        generator: "scripts/demo-site-plugins-fixture.mjs",
      },
      plugins,
      settings,
    },
    null,
    2,
  ) + "\n";

if (process.argv.includes("--check")) {
  const now = fs.existsSync(OUT) ? fs.readFileSync(OUT, "utf8") : "";
  // the source commit alone changing is not drift
  const strip = (s) => s.replace(/"commit": "[0-9a-f]*"/, '"commit": ""');
  if (strip(now) !== strip(out)) {
    console.error(
      `${path.relative(root, OUT)} is out of date; rerun without --check`,
    );
    process.exit(1);
  }
  console.log(`${path.relative(root, OUT)} matches the manifests`);
} else {
  fs.writeFileSync(OUT, out);
  console.log(`wrote ${path.relative(root, OUT)} (${plugins.length} plugins)`);
}
