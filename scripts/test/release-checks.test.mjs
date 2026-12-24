/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 *
 * release-publish.mjs --check --wait, and release-create-check.mjs.
 */
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import process from "node:process";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const WC = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
  "..",
);

function run(script, args, npm) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "release-checks-"));
  fs.writeFileSync(path.join(dir, "npm"), `#!/bin/bash\n${npm}\n`, {
    mode: 0o755,
  });
  const r = spawnSync(
    process.execPath,
    [path.join(WC, "scripts", script), ...args],
    {
      encoding: "utf8",
      env: Object.assign({}, process.env, {
        PATH: `${dir}:${process.env.PATH}`,
        SEEN: path.join(dir, "seen"),
      }),
    },
  );
  fs.rmSync(dir, { recursive: true, force: true });
  return { status: r.status, out: r.stdout + r.stderr };
}

// npm that serves everything but h-a-x, which it serves from the second look
const LATE = `case "$2" in
  @haxtheweb/h-a-x@*) [ -e "$SEEN" ] || { touch "$SEEN"; echo "npm error code E404" >&2; exit 1; };;
esac
echo '"x"'`;

test("release-publish --check --wait gives npm time to serve a publish", () => {
  const waited = run(
    "release-publish.mjs",
    ["--check", "--wait", "60", "--interval", "1"],
    LATE,
  );
  assert.equal(waited.status, 0, waited.out);
  assert.match(waited.out, /npm does not serve 1 yet/);
  const once = run("release-publish.mjs", ["--check"], LATE);
  assert.equal(once.status, 1);
  assert.match(once.out, /missing: @haxtheweb\/h-a-x@/);
});

test("release-publish --check --wait still fails when a package never shows up", () => {
  const { status, out } = run(
    "release-publish.mjs",
    ["--check", "--wait", "1", "--interval", "1"],
    `case "$2" in @haxtheweb/h-a-x@*) echo "npm error code E404" >&2; exit 1;; esac; echo '"x"'`,
  );
  assert.equal(status, 1);
  assert.match(out, /after waiting 1s/);
});

test("release-create-check tests the CLI on the packed haxcms-nodejs, then puts the installed one back", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "create-check-test-"));
  const create = path.join(root, "create");
  const nodejs = path.join(root, "haxcms-nodejs");
  const installed = path.join(
    create,
    "node_modules",
    "@haxtheweb",
    "haxcms-nodejs",
  );
  const write = (dir, version) => {
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(
      path.join(dir, "package.json"),
      JSON.stringify({ name: "@haxtheweb/haxcms-nodejs", version }),
    );
  };
  write(installed, "1.0.0");
  write(nodejs, "2.0.0");
  const versionIn = () =>
    JSON.parse(fs.readFileSync(path.join(installed, "package.json"))).version;
  const real = spawnSync("bash", ["-c", "command -v npm"], {
    encoding: "utf8",
  }).stdout.trim();
  const npm = (code) =>
    `[ "$1" = test ] || exec "${real}" "$@"
grep -o '"version":"[^"]*"' node_modules/@haxtheweb/haxcms-nodejs/package.json; exit ${code}`;
  const args = ["--create", create, "--nodejs", nodejs];
  const pass = run("release-create-check.mjs", args, npm(0));
  assert.equal(pass.status, 0, pass.out);
  assert.match(pass.out, /"version":"2\.0\.0"/);
  assert.equal(versionIn(), "1.0.0");
  const fail = run("release-create-check.mjs", args, npm(1));
  assert.equal(fail.status, 1);
  assert.equal(versionIn(), "1.0.0");
  assert.deepEqual(fs.readdirSync(path.dirname(installed)), ["haxcms-nodejs"]);
  fs.rmSync(root, { recursive: true, force: true });
});
