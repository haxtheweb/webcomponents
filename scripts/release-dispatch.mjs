#!/usr/bin/env node
/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 *
 * Publish one repo's release tag to npm through that repo's own publish.yml
 * (npm trusted publishing, haxtheweb/issues#3543) and wait for the result.
 * No npm login is used: it starts the workflow with your gh login, prints the
 * link to approve it, and exits 0 only when the run succeeded.
 *
 *   node scripts/release-dispatch.mjs <repo> [--version x.y.z] [--dry-run] [--timeout seconds]
 *   yarn run release-publish-ci              webcomponents: every element
 *   yarn run release-publish-ci --dry-run    list what would go out
 *
 * Without --version it uses lerna.json's. It starts nothing when the version
 * is already on npm, when the tag is not on GitHub, or while another publish
 * run of that repo is still open. It never approves a run itself.
 */
import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import console from "node:console";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const WC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OWNER = "haxtheweb";
const WORKFLOW = "publish.yml";

const sleep = (s) => new Promise((resolve) => setTimeout(resolve, s * 1000));

/** run a command; { ok, out, err }, never throws */
function exec(cmd, args) {
  const r = spawnSync(cmd, args, { encoding: "utf8" });
  return {
    ok: r.status === 0,
    out: String(r.stdout || "").trim(),
    err: String(r.stderr || (r.error && r.error.message) || "").trim(),
  };
}

/**
 * Start the publish workflow and wait for it.
 * @param {object} o repo, version, npmName (null: the workflow itself skips
 *   what is on npm), dryRun, timeout and poll in seconds, run (for tests), log
 * @returns {Promise<number>} exit code
 */
export async function dispatch(o) {
  const { repo, version, npmName = null, dryRun = false } = o;
  const { timeout = 7200, poll = 10, run = exec, log = console.log } = o;
  const slug = `${OWNER}/${repo}`;
  const listRuns = () => {
    const r = run("gh", [
      "run",
      "list",
      "-R",
      slug,
      "--workflow",
      WORKFLOW,
      "--limit",
      "20",
      "--json",
      "databaseId,status,conclusion,url",
    ]);
    return r.ok ? JSON.parse(r.out || "[]") : null;
  };

  if (
    npmName &&
    !dryRun &&
    run("npm", ["view", `${npmName}@${version}`, "version"]).out === version
  ) {
    log(`release-dispatch: ${npmName}@${version} is already on npm`);
    return 0;
  }
  if (!run("gh", ["api", `repos/${slug}/git/ref/tags/v${version}`]).ok) {
    log(
      `ERROR: ${slug} has no tag v${version} on GitHub (or gh cannot read it). Push the tag first; check gh auth status.`,
    );
    return 1;
  }
  const before = listRuns();
  if (!before) {
    log(`ERROR: gh could not list ${WORKFLOW} runs in ${slug}.`);
    return 1;
  }
  const open = before.find((r) => r.status !== "completed");
  if (open) {
    log(
      `ERROR: a publish run of ${slug} is still open: ${open.url}\nApprove it or cancel it, then run this again.`,
    );
    return 1;
  }

  const args = ["workflow", "run", WORKFLOW, "-R", slug];
  args.push("-f", `version=${version}`, "-f", `dry-run=${dryRun}`);
  const started = run("gh", args);
  if (!started.ok) {
    log(`ERROR: gh could not start ${WORKFLOW} in ${slug}: ${started.err}`);
    return 1;
  }

  // the new run shows up in the list a few seconds after the start
  const seen = new Set(before.map((r) => r.databaseId));
  const deadline = Date.now() + timeout * 1000;
  let last = "";
  let url = `https://github.com/${slug}/actions/workflows/${WORKFLOW}`;
  while (Date.now() < deadline) {
    // a lookup that fails (network) is just tried again
    const now = (listRuns() || []).find((r) => !seen.has(r.databaseId));
    if (now) {
      url = now.url;
      if (now.status === "completed") {
        const ok = now.conclusion === "success";
        log(
          `${ok ? "release-dispatch" : "ERROR"}: ${slug} ${version}${dryRun ? " (dry run)" : ""} ${now.conclusion}: ${url}`,
        );
        return ok ? 0 : 1;
      }
      if (now.status !== last) {
        last = now.status;
        log(
          last === "waiting"
            ? `release-dispatch: APPROVE ${slug} ${version} here: ${url}`
            : `release-dispatch: ${slug} ${version} is ${last}: ${url}`,
        );
      }
    }
    await sleep(poll);
  }
  log(`ERROR: no result from ${slug} in ${timeout}s: ${url}`);
  return 1;
}

async function main(argv) {
  const option = (name) => {
    const i = argv.indexOf(name);
    return i > -1 ? argv[i + 1] : undefined;
  };
  const repo = argv[0];
  const network = JSON.parse(
    fs.readFileSync(path.join(WC, "scripts", "ubiquity-network.json"), "utf8"),
  ).repos;
  const entry = network.find((e) => e.repo === repo);
  if (!entry || !(entry.publish || repo === "webcomponents")) {
    console.log(
      `usage: node scripts/release-dispatch.mjs <repo> [--version x.y.z] [--dry-run]\nrepos: webcomponents, ${network
        .filter((e) => e.publish)
        .map((e) => e.repo)
        .join(", ")}`,
    );
    return 1;
  }
  const version =
    option("--version") ||
    JSON.parse(fs.readFileSync(path.join(WC, "lerna.json"), "utf8")).version;
  if (!/^\d+\.\d+\.\d+$/.test(version)) {
    console.log(`ERROR: ${version} is not x.y.z`);
    return 1;
  }
  return dispatch({
    repo,
    version,
    npmName: entry.publish || null,
    dryRun: argv.includes("--dry-run"),
    timeout: Number(option("--timeout")) || undefined,
  });
}

// realpath both sides: ~/haxtheweb can be a symlink to the real checkout
if (
  process.argv[1] &&
  fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  process.exitCode = await main(process.argv.slice(2));
}
