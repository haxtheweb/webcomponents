// node --test scripts/test/*.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { dispatch } from "../release-dispatch.mjs";
import { packagesWithoutManifest } from "../element-manifests.mjs";

const WC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const read = (rel) => fs.readFileSync(path.join(WC, rel), "utf8");

/** a made-up gh and npm: `states` is what each look at the new run reports */
function fake({ onNpm = false, tag = true, before = [], states = [] } = {}) {
  const calls = [];
  const lines = [];
  let started = false;
  const run = (cmd, args) => {
    calls.push([cmd, ...args].join(" "));
    if (cmd === "npm") return { ok: onNpm, out: onNpm ? "26.12.2" : "" };
    if (args[0] === "api") return { ok: tag, out: "" };
    if (args[0] === "workflow") {
      started = true;
      return { ok: true, out: "" };
    }
    const now = started ? states.shift() : null;
    const runs = now ? [{ databaseId: 9, url: "RUN", ...now }] : [];
    return { ok: true, out: JSON.stringify(runs.concat(before)) };
  };
  return {
    calls,
    lines,
    started: () => started,
    go: (extra = {}) =>
      dispatch({
        repo: "kit-schema",
        version: "26.12.2",
        npmName: "@haxtheweb/kit-schema",
        poll: 0.001,
        timeout: 2,
        run,
        log: (l) => lines.push(l),
        ...extra,
      }),
  };
}

test("starts the workflow for the version, asks for approval, waits for success", async () => {
  const f = fake({
    before: [{ databaseId: 1, status: "completed", conclusion: "failure" }],
    states: [
      null,
      { status: "waiting" },
      { status: "in_progress" },
      { status: "completed", conclusion: "success" },
    ],
  });
  assert.equal(await f.go(), 0);
  assert.ok(
    f.calls.includes(
      "gh workflow run publish.yml -R haxtheweb/kit-schema -f version=26.12.2 -f dry-run=false",
    ),
  );
  assert.ok(f.lines.some((l) => /APPROVE.*RUN/.test(l)));
});

test("a failed or rejected run is a failure", async () => {
  const f = fake({ states: [{ status: "completed", conclusion: "failure" }] });
  assert.equal(await f.go(), 1);
});

test("starts nothing when the version is on npm, the tag is missing or a run is open", async () => {
  const done = fake({ onNpm: true });
  assert.equal(await done.go(), 0);
  assert.equal(done.started(), false);
  const untagged = fake({ tag: false });
  assert.equal(await untagged.go(), 1);
  assert.equal(untagged.started(), false);
  const busy = fake({
    before: [{ databaseId: 1, status: "waiting", url: "OPEN" }],
  });
  assert.equal(await busy.go(), 1);
  assert.equal(busy.started(), false);
  assert.ok(busy.lines.some((l) => l.includes("OPEN")));
});

test("gives up when no result comes", async () => {
  const f = fake();
  assert.equal(await f.go({ timeout: 0.05 }), 1);
});

test("npm-trust.sh covers every package the release network publishes", () => {
  const trust = read("scripts/npm-trust.sh");
  JSON.parse(read("scripts/ubiquity-network.json"))
    .repos.filter((e) => e.publish)
    .forEach((e) => {
      assert.ok(
        trust.includes(`\n${e.publish} haxtheweb/${e.repo}\n`),
        `${e.publish} is missing from scripts/npm-trust.sh`,
      );
    });
});

test("finds public packages whose package.json points at a manifest that is not there", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "element-manifests-"));
  const add = (name, pkg, manifest) => {
    const dir = path.join(root, "elements", name);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(
      path.join(dir, "package.json"),
      JSON.stringify({ name, ...pkg }),
    );
    if (manifest) {
      fs.writeFileSync(path.join(dir, "custom-elements.json"), "{}");
    }
  };
  const customElements = "custom-elements.json";
  add("lacks", { customElements });
  add("has", { customElements }, true);
  add("no-claim", {});
  add("hidden", { customElements, private: true });
  assert.deepEqual(
    packagesWithoutManifest(root).map((p) => p.pkg.name),
    ["lacks"],
  );
  fs.rmSync(root, { recursive: true, force: true });
});
