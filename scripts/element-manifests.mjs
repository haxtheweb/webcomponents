#!/usr/bin/env node
/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 *
 * Write the custom-elements.json a package's package.json points at
 * ("customElements"), where the checkout does not have it. Many elements
 * gitignore that file because their build writes it, so it is on a
 * maintainer's machine but not in a clean checkout. The publish workflow runs
 * this first, so what CI publishes matches what a local publish ships.
 *
 *   node scripts/element-manifests.mjs                 write the missing ones
 *   node scripts/element-manifests.mjs --list <file>   also list them in <file>
 *   node scripts/element-manifests.mjs --check         write nothing; exit 1 if any is missing
 *
 * Manifests come from the same analyzer and settings as each element's build
 * (analyzeManifest in extract-element-docs.mjs), so dependencies must be
 * installed. A manifest that exists is never rewritten.
 */
import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import console from "node:console";
import { fileURLToPath } from "node:url";

const WC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

/** does this package point at a manifest that is not there? */
export function lacksManifest(dir, pkg) {
  return (
    typeof pkg.customElements === "string" &&
    !fs.existsSync(path.join(dir, pkg.customElements))
  );
}

/** every public package under root's elements/ and tools/ without its manifest */
export function packagesWithoutManifest(root = WC) {
  return ["elements", "tools"]
    .map((parent) => path.join(root, parent))
    .filter((parent) => fs.existsSync(parent))
    .flatMap((parent) =>
      fs.readdirSync(parent).map((name) => path.join(parent, name)),
    )
    .filter((dir) => fs.existsSync(path.join(dir, "package.json")))
    .map((dir) => ({
      dir,
      pkg: JSON.parse(fs.readFileSync(path.join(dir, "package.json"), "utf8")),
    }))
    .filter(({ dir, pkg }) => !pkg.private && lacksManifest(dir, pkg));
}

async function main(argv) {
  const todo = packagesWithoutManifest();
  if (argv.includes("--check")) {
    todo.forEach(({ pkg }) => console.log(`  missing: ${pkg.name}`));
    console.log(`element-manifests: ${todo.length} missing`);
    return todo.length ? 1 : 0;
  }
  const { analyzeManifest } = await import("./extract-element-docs.mjs");
  const written = [];
  const failed = [];
  todo.forEach(({ dir, pkg }) => {
    const manifest = analyzeManifest(dir, pkg);
    if (!manifest) {
      failed.push(pkg.name);
      return;
    }
    const file = path.join(dir, pkg.customElements);
    fs.writeFileSync(file, `${JSON.stringify(manifest, null, 2)}\n`);
    written.push(path.relative(WC, file));
  });
  const at = argv.indexOf("--list");
  if (at > -1 && argv[at + 1]) {
    fs.writeFileSync(argv[at + 1], written.map((f) => `${f}\n`).join(""));
  }
  console.log(`element-manifests: wrote ${written.length}`);
  if (failed.length) {
    console.log(
      `ERROR: no manifest could be made for ${failed.join(", ")}. Install dependencies (yarn install) and run it again.`,
    );
    return 1;
  }
  return 0;
}

// realpath both sides: a checkout reached through a symlink still runs
if (
  process.argv[1] &&
  fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  process.exitCode = await main(process.argv.slice(2));
}
