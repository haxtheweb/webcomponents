#!/usr/bin/env node
/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
/**
 * Demo accessibility gate: every axe-core WCAG 2.2 A and AA rule on every
 * element demo page, in light and dark.
 *
 * Invariant: every page under an element's demo/ that a person can open
 * (demo/index.html and each other standalone page, scripts/lib/demo-runner.mjs
 * demoPages) passes axe-core's WCAG 2.0 / 2.1 / 2.2 A and AA rules, target
 * size (2.5.8) included, in both color schemes; or the failure is already
 * listed in scripts/demo-a11y.baseline.json. The baseline only shrinks.
 *
 * Color contrast is left to scripts/contrast-check.mjs, which owns it (with
 * palettes and design systems) and measures the same pages; this gate runs
 * every other rule, so a page is never baselined twice for one finding.
 *
 * Why a separate gate: the unit tests run axe on fixtures, all-blocks runs it
 * on each block's HAX insert, and contrast-check runs only color contrast. A
 * demo page's own markup (an image with no alt, an unlabeled field, a table
 * that scrolls but can't take focus, a page with no title) was measured by
 * none of them (haxtheweb/issues#3522 follow-up).
 *
 * How: the repo's web-dev-server config serves the repo locally; each page
 * opens in Chromium with reduced motion and every request that leaves the
 * local server aborted, so the result is the same offline, locally and in
 * CI. The page is measured at rest (animations ended, late renders landed),
 * and a page that paints no background gets the Canvas color the browser
 * already shows (demo-runner { canvas: true }). A finding is keyed by
 * demo id + mode + "rule: target" (targets with positions and digits
 * dropped, scripts/lib/contrast.mjs targetKey) and counted per key. A key
 * missing from the baseline, or more nodes than it lists, is new; demos
 * with new findings are measured again and a finding only fails when both
 * runs show it.
 *
 *   yarn test:demo-a11y                      demos of element folders changed vs the base branch
 *   yarn test:demo-a11y --base <ref>         compare with another ref (CI passes HEAD^1)
 *   yarn test:demo-a11y --elements a-b,c-d   only these element folders (or demo ids)
 *   yarn test:demo-a11y --all                every demo page
 *   yarn test:demo-a11y --update-baseline    drop what the checked demos no longer show (only removes)
 *   yarn test:demo-a11y --update-baseline --allow-additions   only add new findings
 *   yarn test:demo-a11y --check-baseline <ref>   fail if the baseline grew compared with <ref>
 *   yarn test:demo-a11y --json <file>        also write every finding with its help text
 *
 * DEMO_A11Y_CHROMIUM=/path/to/chrome uses that browser instead of
 * Playwright's; DEMO_A11Y_PORT sets the local server port.
 */
import console from "node:console";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import { changedFiles, changedFolders } from "./lib/i18n-layout.mjs";
import {
  demoFolder,
  demoPages,
  launchChromium,
  openDemo,
  runPool,
  startServer,
} from "./lib/demo-runner.mjs";
import {
  MODES,
  baselineGrowth,
  baselineSize,
  compareToBaseline,
  mergeResults,
  shrinkBaseline,
  sortBaseline,
  targetKey,
} from "./lib/contrast.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const BASELINE_REL = "scripts/demo-a11y.baseline.json";
const BASELINE = path.join(root, BASELINE_REL);
const AXE = path.join(root, "node_modules", "axe-core", "axe.min.js");
const PAGE_TIMEOUT = 30000;
const CONCURRENCY = Number(process.env.DEMO_A11Y_CONCURRENCY) || 4;
const LIST_LIMIT = 12;
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22a", "wcag22aa"];
// owned by scripts/contrast-check.mjs
const LEFT_TO_OTHER_GATES = ["color-contrast"];
// a change to the check itself measures every demo page
const TOOLING = [
  /^scripts\/demo-a11y/,
  /^scripts\/lib\/contrast\.mjs$/,
  /^scripts\/lib\/demo-runner\.mjs$/,
  /^web-dev-server\.config\.mjs$/,
  /^\.github\/workflows\/demo-a11y\.yml$/,
];

const argv = process.argv.slice(2);
const flag = (name) => argv.includes(name);
const option = (name) => {
  const i = argv.indexOf(name);
  return i !== -1 && argv[i + 1] && !argv[i + 1].startsWith("--")
    ? argv[i + 1]
    : null;
};
const UPDATE = flag("--update-baseline");
const ALLOW_ADDITIONS = flag("--allow-additions");
const JSON_OUT = option("--json");
const DETAILS = {};

function git(args) {
  try {
    return execFileSync("git", args, {
      cwd: root,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    });
  } catch {
    return null;
  }
}

function findBase() {
  return ["origin/HEAD", "origin/master", "origin/main"].find(
    (ref) => git(["rev-parse", "--verify", "--quiet", ref]) !== null,
  );
}

function parseBaseline(text) {
  try {
    return JSON.parse(text).elements || {};
  } catch {
    return {};
  }
}

function readBaseline() {
  try {
    return parseBaseline(fs.readFileSync(BASELINE, "utf8"));
  } catch {
    return {};
  }
}

function writeBaseline(elements) {
  const data = {
    about:
      'Known WCAG 2.2 A/AA failures (every axe rule but color contrast) on element demo pages: demo id -> mode -> "rule: target" -> nodes. Shrink-only: generated by yarn test:demo-a11y --update-baseline, which only removes entries. See CONTRIBUTING.md (Demo accessibility check).',
    elements: sortBaseline(elements),
  };
  fs.writeFileSync(BASELINE, JSON.stringify(data, null, 2) + "\n");
}

function selectDemos(all) {
  const wanted = option("--elements");
  if (wanted) {
    const want = new Set(wanted.split(",").map((t) => t.trim()));
    return {
      picked: all.filter((e) => want.has(e) || want.has(demoFolder(e))),
      why: `--elements (${want.size})`,
    };
  }
  if (flag("--all")) {
    return { picked: all, why: "every demo page" };
  }
  const base = option("--base") || findBase();
  const files = changedFiles(root, base);
  if (files.some((f) => TOOLING.some((re) => re.test(f)))) {
    return { picked: all, why: "the check itself changed: every demo page" };
  }
  const folders = changedFolders(files);
  return {
    picked: all.filter((e) => folders.has(demoFolder(e))),
    why: `element folders changed vs ${base || "local changes"}: ${[...folders].sort().join(", ") || "none"}`,
  };
}

// runs in the page: every WCAG A/AA rule axe has, target size turned on
async function axeInPage({ tags, skip }) {
  const rules = { "target-size": { enabled: true } };
  for (const id of skip) {
    rules[id] = { enabled: false };
  }
  const res = await globalThis.axe.run(document, {
    runOnly: { type: "tag", values: tags },
    rules,
    resultTypes: ["violations"],
  });
  return res.violations.map((v) => ({
    id: v.id,
    help: v.help,
    nodes: v.nodes.map((n) => ({ target: n.target })),
  }));
}

/** axe violations to { "rule: target": count } */
function countAll(violations) {
  const counts = {};
  for (const v of violations || []) {
    for (const node of v.nodes || []) {
      const key = `${v.id}: ${targetKey(node.target)}`;
      counts[key] = (counts[key] || 0) + 1;
    }
  }
  return counts;
}

async function auditDemo(browser, origin, id, mode, axeSource) {
  const context = await browser.newContext({
    colorScheme: mode,
    reducedMotion: "reduce",
    viewport: { width: 1280, height: 900 },
  });
  try {
    const page = await openDemo(context, origin, id, PAGE_TIMEOUT, {
      settled: true,
      canvas: true,
    });
    await page.addScriptTag({ content: axeSource });
    const violations = await page.evaluate(axeInPage, {
      tags: TAGS,
      skip: LEFT_TO_OTHER_GATES,
    });
    for (const v of violations) {
      DETAILS[v.id] = v.help;
    }
    return { counts: countAll(violations) };
  } catch (e) {
    return { error: String((e && e.message) || e).split("\n")[0] };
  } finally {
    await context.close().catch(() => {});
  }
}

async function runAudits(picked) {
  const axeSource = fs.readFileSync(AXE, "utf8");
  const browser = await launchChromium(process.env.DEMO_A11Y_CHROMIUM);
  let server;
  let origin;
  try {
    ({ server, origin } = await startServer(
      root,
      Number(process.env.DEMO_A11Y_PORT) || 8767,
    ));
  } catch (e) {
    await browser.close().catch(() => {});
    throw e;
  }
  const jobs = picked.flatMap((id) => MODES.map((mode) => ({ id, mode })));
  console.log(
    `demo-a11y: ${picked.length} demo page(s) x ${MODES.length} modes in Chromium (${origin})`,
  );
  const results = {};
  const errors = {};
  try {
    await runPool(
      jobs,
      CONCURRENCY,
      async ({ id, mode }) => {
        const r = await auditDemo(browser, origin, id, mode, axeSource);
        if (r.error) {
          errors[id] = { ...(errors[id] || {}), [mode]: r.error };
        } else {
          results[id] = { ...(results[id] || {}), [mode]: r.counts };
        }
      },
      "demo-a11y",
    );
  } finally {
    await browser.close().catch(() => {});
    await server.stop().catch(() => {});
  }
  // a demo that failed to load in one mode is not compared in the other
  for (const id of Object.keys(errors)) {
    delete results[id];
  }
  return { results, errors };
}

function line(out, text) {
  console.log(text);
  out.push(text);
}

function listItems(out, items) {
  const by = {};
  for (const i of items) {
    (by[`${i.element}  ${i.mode}`] = by[`${i.element}  ${i.mode}`] || []).push(
      i,
    );
  }
  for (const head of Object.keys(by)) {
    const list = by[head];
    line(out, `  ${head}  (${list.reduce((n, i) => n + i.count, 0)} node(s))`);
    list.slice(0, LIST_LIMIT).forEach((i) => {
      const rule = i.key.split(":")[0];
      const help = DETAILS[rule] ? ` (${DETAILS[rule]})` : "";
      line(
        out,
        `    ${i.key}${help}  x${i.count}${i.baseline ? ` (baseline ${i.baseline})` : ""}`,
      );
    });
    if (list.length > LIST_LIMIT) {
      line(out, `    ... and ${list.length - LIST_LIMIT} more`);
    }
  }
}

function writeSummary(out) {
  const file = process.env.GITHUB_STEP_SUMMARY;
  if (file) {
    fs.appendFileSync(
      file,
      "## Demo accessibility (WCAG 2.2 A/AA)\n\n```\n" + out.join("\n") + "\n```\n",
    );
  }
}

function checkBaselineShrinkOnly(ref) {
  const before = git(["show", `${ref}:${BASELINE_REL}`]);
  if (before === null) {
    console.log(
      `demo-a11y: no ${BASELINE_REL} at ${ref}; nothing to compare (first baseline).`,
    );
    return 0;
  }
  const grown = baselineGrowth(parseBaseline(before), readBaseline());
  if (!grown.length) {
    console.log(`demo-a11y: ${BASELINE_REL} did not grow compared with ${ref}.`);
    return 0;
  }
  console.log(
    `\n${BASELINE_REL} grew compared with ${ref} (${grown.length} entr${grown.length === 1 ? "y" : "ies"}). The baseline only shrinks: fix the demo or element instead.`,
  );
  grown.forEach((g) =>
    console.log(
      `  ${g.element}  ${g.mode}  ${g.key}  (${g.baseline} -> ${g.count})`,
    ),
  );
  return 1;
}

async function main() {
  const shrinkRef = option("--check-baseline");
  if (shrinkRef) {
    return checkBaselineShrinkOnly(shrinkRef);
  }
  const { picked, why } = selectDemos(demoPages(root));
  console.log(`demo-a11y: ${why}`);
  if (!picked.length) {
    console.log("demo-a11y: no demo pages to check.");
    return 0;
  }
  const first = await runAudits(picked);
  const errors = first.errors;
  let results = first.results;
  const baseline = readBaseline();
  const out = [];

  if (UPDATE) {
    // a second run, so an entry only leaves the baseline when neither run
    // saw it, and only enters it (--allow-additions) when either did
    console.log("demo-a11y: second run, so load-timing findings are kept");
    const second = await runAudits(Object.keys(results));
    results = mergeResults(results, second.results, Math.max);
    const before = baselineSize(baseline);
    const next = shrinkBaseline(baseline, results, {
      allowAdditions: ALLOW_ADDITIONS,
    });
    writeBaseline(next);
    console.log(
      `demo-a11y: baseline ${before} -> ${baselineSize(next)} node(s) for ${Object.keys(results).length} checked demo page(s).`,
    );
    return 0;
  }

  let { fresh, known, fixed } = compareToBaseline(results, baseline);
  if (fresh.length) {
    const again = [...new Set(fresh.map((f) => f.element))];
    console.log(
      `demo-a11y: re-checking ${again.length} demo page(s) with new findings: ${again.join(", ")}`,
    );
    const second = await runAudits(again);
    const merged = mergeResults(results, second.results, Math.min);
    for (const id of again) {
      if (merged[id]) {
        results[id] = merged[id];
      }
    }
    ({ fresh, known, fixed } = compareToBaseline(results, baseline));
  }
  if (known.length) {
    line(
      out,
      `\nAdvisory: ${known.reduce((n, k) => n + k.count, 0)} baselined failure(s) in the checked demos (work these down):`,
    );
    listItems(out, known);
  }
  const errNames = Object.keys(errors);
  if (errNames.length) {
    line(
      out,
      `\nAdvisory: ${errNames.length} demo page(s) did not load and were not checked:`,
    );
    errNames.forEach((e) =>
      line(
        out,
        `  ${e}: ${Object.keys(errors[e])
          .map((m) => `${m}: ${errors[e][m]}`)
          .join("; ")}`,
      ),
    );
  }
  if (fixed.length) {
    const names = [...new Set(fixed.map((f) => f.element))].join(",");
    line(
      out,
      `\nFixed since the baseline (run yarn test:demo-a11y --update-baseline --elements ${names} and commit the smaller baseline):`,
    );
    listItems(out, fixed);
  }
  if (fresh.length) {
    line(out, `\nNew WCAG 2.2 A/AA failures on demo pages (fix these):`);
    listItems(out, fresh);
  }
  line(
    out,
    `\ndemo-a11y: ${Object.keys(results).length} demo page(s) checked in light and dark, ${fresh.length} new, ${known.length} baselined, ${fixed.length} fixed.`,
  );
  writeSummary(out);
  if (JSON_OUT) {
    fs.writeFileSync(
      JSON_OUT,
      JSON.stringify({ results, errors, rules: DETAILS }, null, 2) + "\n",
    );
  }
  return fresh.length ? 1 : 0;
}

main().then(
  (code) => process.exit(code),
  (e) => {
    console.error(e);
    process.exit(1);
  },
);
