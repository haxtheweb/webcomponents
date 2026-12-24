// node --test scripts/test/*.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync, execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const WC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const SCRIPT = path.join(WC, "scripts", "ubiquity-network.mjs");
const NETWORK = JSON.parse(
  fs.readFileSync(path.join(WC, "scripts", "ubiquity-network.json"), "utf8"),
);

/** run the CLI against a made-up $HAXTHEWEB_ROOT */
function cli(root, args) {
  const env = Object.assign({}, process.env, { HAXTHEWEB_ROOT: root });
  delete env.UBIQUITY_DRY_RUN;
  delete env.UBIQUITY_DRY_RUN_VERSION;
  const r = spawnSync(process.execPath, [SCRIPT, ...args], {
    env,
    encoding: "utf8",
  });
  return { status: r.status, out: r.stdout + r.stderr };
}

function write(root, rel, text) {
  const file = path.join(root, rel);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text);
}

function tempRoot() {
  return fs.mkdtempSync(path.join(os.tmpdir(), "ubiquity-network-"));
}

test("the network names every repo once, in a known phase, never also excluded", () => {
  const names = NETWORK.repos.map((e) => e.repo);
  assert.equal(new Set(names).size, names.length);
  NETWORK.repos.forEach((e) => {
    assert.ok(["core", "source", "satellite"].includes(e.phase), e.repo);
    assert.ok(e.branch, e.repo);
    if (e.phase === "source") {
      // a source is only read: nothing versions, tags or publishes it
      assert.equal(e.tag, "none", e.repo);
      assert.ok(!e.versionFile && !e.publish && !e.githubRelease, e.repo);
      assert.ok(e.copiedBy, e.repo);
    }
  });
  NETWORK.excluded.forEach((e) => {
    assert.ok(!names.includes(e.repo), e.repo);
    assert.ok(e.reason, e.repo);
  });
});

test("RPG me is a satellite that goes out before art, which links to it", () => {
  const sats = NETWORK.repos
    .filter((e) => e.phase === "satellite")
    .map((e) => e.repo);
  assert.ok(sats.indexOf("rpg-me") > -1);
  assert.ok(sats.indexOf("rpg-me") < sats.indexOf("art"));
  // praw builds hax.cloud from what was published, so it is a satellite too
  assert.ok(sats.includes("praw"));
});

test("versions --strict needs the release past every repo that publishes or bumps", () => {
  const root = tempRoot();
  write(
    root,
    "haxcms-nodejs/package.json",
    JSON.stringify({ version: "26.8.1" }),
  );
  write(root, "learn/package.json", JSON.stringify({ version: "26.8.0" }));
  let r = cli(root, ["versions", "--strict", "--version", "26.8.0"]);
  assert.equal(r.status, 1);
  assert.match(r.out, /not past haxcms-nodejs 26\.8\.1/);
  // learn only records the version: equal is fine, so it is not named
  assert.doesNotMatch(r.out, /learn/);
  r = cli(root, ["versions", "--strict", "--version", "26.11.0"]);
  assert.equal(r.status, 0, r.out);
  // a recording repo that is ahead still stops a release
  write(root, "learn/package.json", JSON.stringify({ version: "26.12.0" }));
  r = cli(root, ["versions", "--strict", "--version", "26.11.0"]);
  assert.equal(r.status, 1);
  assert.match(r.out, /learn 26\.12\.0/);
});

test("versions without --strict only warns", () => {
  const root = tempRoot();
  write(root, "create/package.json", JSON.stringify({ version: "26.9.0" }));
  const r = cli(root, ["versions", "--version", "26.8.0"]);
  assert.equal(r.status, 0);
  assert.match(r.out, /WARNING/);
});

test("coverage fails on a repo PRAW names that the network does not account for", () => {
  const root = tempRoot();
  const properties = {
    web: { repo: "haxtheweb.org" },
    art: { repo: "art" },
    rpg: { repo: "rpg-me", within: "art" },
  };
  write(root, "praw/ecosystem/network.json", JSON.stringify({ properties }));
  write(
    root,
    "praw/ecosystem/web/hax-ecosystem.json",
    JSON.stringify({ links: ["https://github.com/haxtheweb/wcfactory"] }),
  );
  let r = cli(root, ["coverage"]);
  assert.equal(r.status, 0, r.out);
  properties.zine = { repo: "hax-zine" };
  write(root, "praw/ecosystem/network.json", JSON.stringify({ properties }));
  write(
    root,
    "praw/ecosystem/web/hax-ecosystem.json",
    JSON.stringify({ links: ["https://github.com/haxtheweb/new-thing"] }),
  );
  r = cli(root, ["coverage"]);
  assert.equal(r.status, 1);
  assert.match(r.out, /hax-zine \(network property zine\)/);
  assert.match(r.out, /new-thing \(ecosystem map\)/);
});

test("coverage without a praw checkout is an error, not a pass", () => {
  const r = cli(tempRoot(), ["coverage"]);
  assert.equal(r.status, 1);
  assert.match(r.out, /praw checkout/);
});

test("satellites --dry-run reports what it would do and writes nothing", () => {
  const root = tempRoot();
  const dir = path.join(root, "rpg-me");
  write(
    root,
    "rpg-me/package.json",
    JSON.stringify(
      {
        version: "0.0.0",
        dependencies: { "@haxtheweb/rpg-character": "^26.8.0", lit: "^3.3.0" },
      },
      null,
      2,
    ) + "\n",
  );
  execFileSync("git", ["init", "-q", "-b", "main"], { cwd: dir });
  const before = fs.readFileSync(path.join(dir, "package.json"), "utf8");
  const r = cli(root, [
    "satellites",
    "--version",
    "26.11.0",
    "--dry-run",
    "--only",
    "rpg-me",
  ]);
  assert.equal(r.status, 0, r.out);
  assert.match(r.out, /version 0\.0\.0 -> 26\.11\.0/);
  assert.match(r.out, /@haxtheweb\/rpg-character \^26\.8\.0 -> \^26\.11\.0/);
  assert.doesNotMatch(r.out, /lit/);
  assert.match(r.out, /git tag -a v26\.11\.0/);
  assert.equal(fs.readFileSync(path.join(dir, "package.json"), "utf8"), before);
  assert.equal(
    execFileSync("git", ["tag"], { cwd: dir, encoding: "utf8" }),
    "",
  );
});

test("satellites stops at a missing checkout, before touching the rest", () => {
  const r = cli(tempRoot(), [
    "satellites",
    "--version",
    "26.11.0",
    "--dry-run",
    "--only",
    "learn",
  ]);
  assert.equal(r.status, 1);
  assert.match(r.out, /no checkout/);
});

const PUSH = fs.readFileSync(
  path.join(WC, "scripts", "ubiquity-push.sh"),
  "utf8",
);

test("every githubRelease repo gets github_release right after its tag push, and only those", () => {
  const flagged = NETWORK.repos
    .filter((e) => e.githubRelease)
    .map((e) => e.repo);
  assert.ok(flagged.includes("haxcms-nodejs"));
  assert.ok(flagged.includes("haxcms-php"));
  const called = [...PUSH.matchAll(/^github_release (\S+)$/gm)].map(
    (m) => m[1],
  );
  assert.deepEqual([...called].sort(), [...flagged].sort());
  flagged.forEach((repo) => {
    const entry = NETWORK.repos.find((e) => e.repo === repo);
    assert.notEqual(entry.tag, "none", `${repo} has no tag to release`);
    // the call comes after that repo's tag is pushed, before the next repo
    const start = PUSH.indexOf(`enter ~/haxtheweb/${repo}/`);
    const call = PUSH.indexOf(`github_release ${repo}\n`);
    const next = PUSH.indexOf("enter ~/haxtheweb/", start + 1);
    assert.ok(start > -1 && call > start && call < next, repo);
    const pushes = [...PUSH.slice(0, call).matchAll(/^\s*push \S+$/gm)];
    const push = pushes.length ? pushes[pushes.length - 1].index : -1;
    assert.ok(push > start, `${repo}: github_release before its tag push`);
  });
});

/** run ubiquity-push.sh's github_release against a fake gh */
function runGithubRelease(ghScript) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ubiquity-gh-"));
  const log = path.join(dir, "gh.log");
  fs.mkdirSync(path.join(dir, "bin"));
  fs.writeFileSync(
    path.join(dir, "bin", "gh"),
    `#!/bin/bash\necho "$*" >> "${log}"\n${ghScript}\n`,
    { mode: 0o755 },
  );
  const fn = PUSH.match(/^github_release\(\) \{[\s\S]*?^\}$/m)[0];
  const r = spawnSync(
    "bash",
    [
      "-c",
      `${fn}\nversion=26.12.0\ngithub_release haxcms-nodejs\necho "status $?"`,
    ],
    {
      encoding: "utf8",
      env: Object.assign({}, process.env, {
        PATH: `${path.join(dir, "bin")}:${process.env.PATH}`,
      }),
    },
  );
  const calls = fs.existsSync(log)
    ? fs.readFileSync(log, "utf8").trim().split("\n")
    : [];
  return { out: r.stdout, calls };
}

test("github_release creates a Latest Release when there is none", () => {
  const { out, calls } = runGithubRelease(
    '[ "$1 $2" = "release view" ] && exit 1; exit 0',
  );
  assert.equal(calls.length, 2);
  assert.match(
    calls[1],
    /^release create v26\.12\.0 --repo haxtheweb\/haxcms-nodejs --verify-tag --latest --title 26\.12\.0 --notes/,
  );
  assert.match(out, /status 0/);
  assert.doesNotMatch(out, /WARNING/);
});

test("github_release only marks an existing Release Latest", () => {
  const { calls } = runGithubRelease("exit 0");
  assert.equal(calls.length, 2);
  assert.equal(
    calls[1],
    "release edit v26.12.0 --repo haxtheweb/haxcms-nodejs --draft=false --latest",
  );
});

test("github_release warns with the command to finish, and lets the release go on", () => {
  const { out } = runGithubRelease("exit 1");
  assert.match(
    out,
    /WARNING: haxtheweb\/haxcms-nodejs: could not make v26\.12\.0 the Latest GitHub Release/,
  );
  assert.match(
    out,
    /gh release create v26\.12\.0 --repo haxtheweb\/haxcms-nodejs --verify-tag --latest/,
  );
  assert.match(out, /status 0/);
});

/**
 * run ubiquity-push.sh's own helpers (everything before ## RESUME) in a
 * repo-like folder, with stub commands first on PATH
 */
function runHelpers(body, stubs) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ubiquity-helpers-"));
  const bin = path.join(dir, "bin");
  const repo = path.join(dir, "kit-schema");
  fs.mkdirSync(bin);
  fs.mkdirSync(repo);
  // retries wait; tests do not
  stubs = Object.assign({ sleep: 'echo "(sleep $1)"' }, stubs);
  for (const [name, script] of Object.entries(stubs))
    fs.writeFileSync(path.join(bin, name), `#!/bin/bash\n${script}\n`, {
      mode: 0o755,
    });
  const prelude = PUSH.slice(0, PUSH.indexOf("## RESUME"));
  const r = spawnSync(
    "bash",
    [
      "-c",
      `${prelude}\nversion=26.12.0\nUBIQUITY_PUSHED=1\nUBIQUITY_AT=kit-schema\n${body}\necho RETURNED`,
    ],
    {
      cwd: repo,
      encoding: "utf8",
      env: Object.assign({}, process.env, {
        PATH: `${bin}:${process.env.PATH}`,
        COUNT: path.join(dir, "count"),
      }),
    },
  );
  fs.rmSync(dir, { recursive: true, force: true });
  return { status: r.status, out: r.stdout + r.stderr };
}

test("npm_publish: by default the repo's publish workflow does it, and a failure stops the release", () => {
  const ok = runHelpers("npm_publish", {
    npm: 'echo "NPM CALLED"',
    node: 'echo "node $*"',
  });
  assert.equal(ok.status, 0);
  assert.match(ok.out, /release-dispatch\.mjs kit-schema --version 26\.12\.0/);
  assert.doesNotMatch(ok.out, /NPM CALLED/);
  const failed = runHelpers("npm_publish", { node: "exit 1" });
  assert.equal(failed.status, 1);
  assert.match(failed.out, /UBIQUITY_RESUME=kit-schema/);
  assert.doesNotMatch(failed.out, /RETURNED/);
});

test("npm_publish from this machine: a version npm already has counts as published", () => {
  const { status, out } = runHelpers("UBIQUITY_NPM=local npm_publish", {
    npm: 'echo "npm error 403 You cannot publish over the previously published versions: 26.12.0." >&2; exit 1',
  });
  assert.equal(status, 0);
  assert.match(out, /kit-schema 26\.12\.0 is already on npm; going on/);
  assert.match(out, /RETURNED/);
});

test("npm_publish from this machine: retries a network error, stops on a login error with the fix", () => {
  const flaky = runHelpers("UBIQUITY_NPM=local npm_publish", {
    npm: 'c=$(cat "$COUNT" 2>/dev/null || echo 0); echo $((c+1)) > "$COUNT"; [ "$c" -ge 1 ] && exit 0; echo "npm error code ECONNRESET" >&2; exit 1',
  });
  assert.equal(flaky.status, 0);
  assert.match(flaky.out, /retrying in 30s/);

  const otp = runHelpers("UBIQUITY_NPM=local npm_publish", {
    npm: 'echo "npm error code EOTP" >&2; exit 1',
  });
  assert.equal(otp.status, 1);
  assert.match(
    otp.out,
    /STOPPED in kit-schema: npm publish needs a one-time password/,
  );
  assert.match(otp.out, /npm publish --otp=/);
  assert.match(
    otp.out,
    /then pick up from here: UBIQUITY_RESUME=kit-schema yarn run ubiquity-publish/,
  );
  assert.doesNotMatch(otp.out, /RETURNED/);

  const login = runHelpers("UBIQUITY_NPM=local npm_publish", {
    npm: 'echo "npm error code ENEEDAUTH" >&2; exit 1',
  });
  assert.match(login.out, /npm is not logged in/);
  assert.match(login.out, /fix: npm login/);
});

test("push: a push with no answer stops with the likely cause and the resume line", () => {
  const hang = runHelpers("UBIQUITY_PUSH_TIMEOUT=1 push main", {
    git: "exec /bin/sleep 5",
  });
  assert.equal(hang.status, 1);
  assert.match(hang.out, /git push to origin main got no answer in 1s/);
  assert.match(hang.out, /keyring dialog/);
  assert.match(hang.out, /UBIQUITY_RESUME=kit-schema/);

  const rejected = runHelpers("push main", {
    git: 'echo "! [rejected] main -> main (fetch first)" >&2; exit 1',
  });
  assert.match(rejected.out, /git push to origin main failed/);
  assert.match(rejected.out, /git pull --no-rebase origin main/);

  assert.equal(runHelpers("push main", { git: "exit 0" }).status, 0);
});

test("any other stop names where it stopped; before STEP 5 it says to rerun", () => {
  const late = runHelpers("false || exit 3", {});
  assert.match(late.out, /STOPPED in kit-schema \(exit 3\)/);
  assert.match(late.out, /UBIQUITY_RESUME=kit-schema/);
  const early = runHelpers("UBIQUITY_PUSHED=; UBIQUITY_AT=setup; exit 1", {});
  assert.match(early.out, /nothing has been pushed yet/);
});

test("UBIQUITY_RESUME starts at the named repo, a schema mid-loop, 6 or satellites", () => {
  const script = path.join(WC, "scripts", "ubiquity-push.sh");
  const prelude = PUSH.slice(0, PUSH.indexOf("## RESUME"));
  // the script's own lookup, printing where it would start instead of running
  const lookup = PUSH.slice(
    PUSH.indexOf('if [ -n "${UBIQUITY_RESUME:-}" ]'),
    PUSH.indexOf("## PREFLIGHT"),
  )
    .replace("version=$(cat ~/haxtheweb/webcomponents/.version)", "version=x")
    .replace('self="${BASH_SOURCE[0]}"', `self=${JSON.stringify(script)}`)
    .replace(
      /check_access\n\s*eval "\$body"/,
      'printf "%s\\n" "$body" | head -1',
    );
  const firstLine = (name) => {
    const r = spawnSync("bash", ["-c", `${prelude}\n${lookup}`], {
      encoding: "utf8",
      env: Object.assign({}, process.env, { UBIQUITY_RESUME: name }),
    });
    return (r.stdout + r.stderr)
      .replace(/^ubiquity: resuming at .*\n/, "")
      .trim();
  };
  assert.equal(firstLine("haxsite"), "enter ~/haxtheweb/haxsite/");
  assert.equal(firstLine("haxcms-nodejs"), "enter ~/haxtheweb/haxcms-nodejs/");
  assert.equal(firstLine("create"), "enter ~/haxtheweb/create/");
  assert.match(firstLine("kit-schema"), /^# STEP 5\.5 /);
  assert.match(firstLine("6"), /^# STEP 6 THESE NEED/);
  assert.match(firstLine("satellites"), /^## STEP 7 /);
  assert.match(
    firstLine("nope"),
    /UBIQUITY_RESUME=nope is not a step or a repo/,
  );
  assert.match(firstLine("a/b"), /UBIQUITY_RESUME=a\/b is not a repo name/);
});

test("version_and_tag: runs once, and leaves a repo that has the tag alone", () => {
  const git = (tagged, later) =>
    `case "$1" in tag) [ -n "${tagged}" ] && echo v26.12.0;; rev-list) echo ${later};; esac; exit 0`;
  const fresh = runHelpers("version_and_tag echo BUMPED", { git: git("", 0) });
  assert.match(fresh.out, /BUMPED[\s\S]*RETURNED/);

  const again = runHelpers("version_and_tag echo BUMPED", { git: git("y", 0) });
  assert.equal(again.status, 0);
  assert.doesNotMatch(again.out, /BUMPED|NOTE/);
  assert.match(again.out, /kit-schema is already tagged v26\.12\.0/);

  const fixed = runHelpers("version_and_tag echo BUMPED", { git: git("y", 2) });
  assert.match(fixed.out, /2 commit\(s\) came after v26\.12\.0/);
  assert.match(fixed.out, /git tag -f -a v26\.12\.0/);

  const failed = runHelpers("version_and_tag false", { git: git("", 0) });
  assert.equal(failed.status, 1);
  assert.match(failed.out, /could not be versioned and tagged v26\.12\.0/);
  // every place that versions or tags goes through it
  PUSH.slice(PUSH.search(/^## STEP 5 /m))
    .split("\n")
    .filter((l) => /^\s*[^#]*(commit-and-tag-version|git tag -a)/.test(l))
    .forEach((l) => assert.match(l, /^\s*version_and_tag /, l));
});

test("install_deps: installs only when node_modules is stale, from the repo's own lockfile", () => {
  const npm = (ls) => `[ "$1" = ls ] && exit ${ls}; echo "npm $*"`;
  const lock = (file) => `[ "$3" = "${file}" ] && exit 0; exit 1`;
  const yarn = 'echo "yarn $*"';
  const current = runHelpers("install_deps", { npm: npm(0), yarn });
  assert.equal(current.out.trim(), "RETURNED");
  const run = (file) =>
    runHelpers("install_deps", { npm: npm(1), yarn, git: lock(file) }).out;
  assert.match(run("package-lock.json"), /^npm ci$/m);
  assert.match(run("yarn.lock"), /^yarn install --frozen-lockfile$/m);
  assert.match(run("none"), /^npm install --no-package-lock$/m);
  const broken = runHelpers("install_deps", { npm: "exit 1", git: "exit 1" });
  assert.equal(broken.status, 1);
  assert.match(broken.out, /dependencies of kit-schema did not install/);
});

test("the schema tests stop the release, and are run before anything is pushed", () => {
  const tests = [...PUSH.matchAll(/^\s*npm test\b.*$/gm)];
  assert.equal(tests.length, 2);
  tests.forEach((m) => assert.match(m[0], /npm test \|\| stop /));
  assert.ok(tests[0].index < PUSH.search(/^## STEP 5 /m));
  // both lists name the same repos
  const early = PUSH.match(/^for repo in (.*); do$/m)[1].split(" ");
  const late = PUSH.match(/^for spec in (.*); do$/m)[1]
    .split(" ")
    .map((s) => s.split(":")[0]);
  assert.deepEqual(early, late);
});

test("a stop while waiting on npm for haxcms-nodejs resumes at 6, not at the last schema", () => {
  const step6 = PUSH.slice(PUSH.indexOf("# STEP 6 "));
  assert.ok(step6.indexOf("UBIQUITY_AT=6") > -1);
  assert.ok(step6.indexOf("UBIQUITY_AT=6") < step6.indexOf(" landed "));
});

test("satellites commits stamped files before pulling, so an upstream change to the repo does not stop it", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "ubiquity-sat-"));
  const git = (dir, ...args) => {
    const r = spawnSync("git", args, { cwd: dir, encoding: "utf8" });
    assert.equal(r.status, 0, `git ${args.join(" ")}: ${r.stderr}`);
    return r.stdout.trim();
  };
  const setup = (dir) => {
    git(dir, "config", "user.name", "t");
    git(dir, "config", "user.email", "t@example.com");
    git(dir, "config", "commit.gpgsign", "false");
    git(dir, "config", "tag.gpgsign", "false");
  };
  const lines = (a, z) => `${a}\n${"same\n".repeat(12)}${z}\n`;
  const origin = path.join(root, "origin.git");
  const art = path.join(root, "art");
  const other = path.join(root, "other");
  git(root, "init", "-q", "--bare", "-b", "main", origin);
  git(root, "clone", "-q", origin, art);
  setup(art);
  git(art, "checkout", "-q", "-B", "main");
  fs.writeFileSync(path.join(art, "index.txt"), lines("a", "z"));
  git(art, "add", "-A");
  git(art, "commit", "-qm", "one");
  git(art, "push", "-q", "origin", "main");
  git(root, "clone", "-q", origin, other);
  setup(other);
  fs.writeFileSync(path.join(other, "index.txt"), lines("a", "upstream"));
  git(other, "commit", "-qam", "upstream");
  git(other, "push", "-q", "origin", "main");
  // stamped here by the release, in the same file
  fs.writeFileSync(path.join(art, "index.txt"), lines("stamped", "z"));
  const r = spawnSync(
    process.execPath,
    [
      path.join(WC, "scripts", "ubiquity-network.mjs"),
      "satellites",
      "--version",
      "26.12.0",
      "--only",
      "art",
    ],
    {
      encoding: "utf8",
      env: Object.assign({}, process.env, { HAXTHEWEB_ROOT: root }),
    },
  );
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.equal(
    git(origin, "show", "main:index.txt") + "\n",
    lines("stamped", "upstream"),
  );
  assert.equal(git(origin, "tag", "-l"), "v26.12.0");
  fs.rmSync(root, { recursive: true, force: true });
});
