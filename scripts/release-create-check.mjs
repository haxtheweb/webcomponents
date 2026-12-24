#!/usr/bin/env node
/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 *
 * Run the HAX CLI's own tests against the haxcms-nodejs about to be released,
 * before anything is tagged. The CLI's publish workflow runs the same tests,
 * but only after haxcms-nodejs is tagged and on npm, when a failure means
 * moving a tag.
 *
 *   node scripts/release-create-check.mjs --create <dir> --nodejs <dir>
 *
 * haxcms-nodejs must be built (the release gate's --build does that). It is
 * packed the way npm would pack it and swapped into the CLI's node_modules
 * for the run only; what was installed there is put back afterwards. A plain
 * link would not do: a linked checkout loads its own copy of shared packages
 * such as twig, which the published one shares with the CLI.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import process from "node:process";
import console from "node:console";
import { spawn, spawnSync } from "node:child_process";

const option = (name) => {
  const i = process.argv.indexOf(name);
  return i > -1 ? process.argv[i + 1] : undefined;
};
const create = option("--create");
const nodejs = option("--nodejs");
if (!create || !nodejs) {
  console.log(
    "usage: node scripts/release-create-check.mjs --create <dir> --nodejs <dir>",
  );
  process.exit(1);
}

const target = path.join(
  path.resolve(create),
  "node_modules",
  "@haxtheweb",
  "haxcms-nodejs",
);
const backup = `${target}.create-check-backup`;
if (fs.existsSync(backup)) {
  console.log(
    `ERROR: ${backup} is left from an earlier run; move it back to ${target} first`,
  );
  process.exit(1);
}

const scratch = fs.mkdtempSync(path.join(os.tmpdir(), "create-check-"));
let swapped = false;
let had = false;
const restore = () => {
  if (swapped) {
    swapped = false;
    fs.rmSync(target, { recursive: true, force: true });
    if (had) fs.renameSync(backup, target);
    console.log("release-create-check: the CLI's haxcms-nodejs is put back");
  }
  fs.rmSync(scratch, { recursive: true, force: true });
};
process.on("exit", restore);

const must = (cmd, args, cwd) => {
  const r = spawnSync(cmd, args, {
    cwd,
    stdio: ["ignore", "ignore", "pipe"],
    maxBuffer: 64 * 1024 * 1024,
  });
  if (r.status === 0) return;
  console.log(
    `ERROR: ${cmd} ${args.join(" ")} failed: ${String(r.stderr || (r.error && r.error.message) || "").trim()}`,
  );
  process.exit(1);
};
must(
  "npm",
  [
    "pack",
    "--loglevel=error",
    "--ignore-scripts",
    "--pack-destination",
    scratch,
  ],
  path.resolve(nodejs),
);
const tarball = fs.readdirSync(scratch).find((f) => f.endsWith(".tgz"));
must("tar", ["-xzf", tarball], scratch);

had = Boolean(fs.lstatSync(target, { throwIfNoEntry: false }));
if (had) fs.renameSync(target, backup);
swapped = true;
fs.mkdirSync(path.dirname(target), { recursive: true });
fs.cpSync(path.join(scratch, "package"), target, { recursive: true });

console.log(
  "release-create-check: running the CLI's tests on this haxcms-nodejs",
);
// not spawnSync: Ctrl+C has to reach the handlers below so the swap is undone
const child = spawn("npm", ["test"], {
  cwd: path.resolve(create),
  stdio: "inherit",
});
["SIGINT", "SIGTERM", "SIGHUP"].forEach((signal) =>
  process.on(signal, () => child.kill(signal)),
);
child.on("error", (e) => {
  console.log(`ERROR: npm test did not start: ${e.message}`);
  process.exit(1);
});
child.on("close", (code) => process.exit(code === null ? 1 : code));
