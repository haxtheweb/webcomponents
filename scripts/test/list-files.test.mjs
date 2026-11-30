// node --test scripts/test
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { listFiles } from "../lib/list-files.mjs";

function tree() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "list-files-"));
  const write = (rel, text = "x") => {
    fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
    fs.writeFileSync(path.join(dir, rel), text);
  };
  write("b/b.js");
  write("a/a.js");
  write("a/lib/deep/c.js");
  write("a/a.test.js");
  write("a/a.json");
  write("a/demo/skip.js");
  write("a/lib/test/skip.js");
  write(".hidden/h.js");
  write("a/.dot.js");
  write("Z/upper.js");
  write("linked-target/l.js");
  fs.symlinkSync(
    path.join(dir, "linked-target"),
    path.join(dir, "a/link"),
    "dir",
  );
  return dir;
}

test("lists matching files with the prefix, sorted the way glob sorted", () => {
  const dir = tree();
  const files = listFiles(dir, {
    prefix: "./x/",
    skipDirs: ["demo", "test"],
    include: (name) => name.endsWith(".js") && !name.endsWith(".test.js"),
  });
  assert.deepEqual(files, [
    "./x/a/a.js",
    "./x/a/lib/deep/c.js",
    "./x/a/link/l.js",
    "./x/b/b.js",
    "./x/linked-target/l.js",
    "./x/Z/upper.js",
  ]);
});

test("skips dot files and dot folders, and named folders at any depth", () => {
  const dir = tree();
  const files = listFiles(dir, { skipDirs: ["demo", "test"] });
  assert.ok(!files.some((f) => f.includes(".hidden") || f.includes(".dot")));
  assert.ok(!files.some((f) => f.includes("demo/") || f.includes("test/")));
  assert.ok(files.includes("a/a.json"));
});

test("follows a folder symlink once and survives a cycle", () => {
  const dir = tree();
  fs.symlinkSync(dir, path.join(dir, "b/loop"), "dir");
  const files = listFiles(dir, { include: (name) => name === "b.js" });
  assert.deepEqual(files, ["b/b.js"]);
});

test("a missing folder lists nothing", () => {
  assert.deepEqual(
    listFiles(path.join(os.tmpdir(), "no-such-folder-here")),
    [],
  );
});
