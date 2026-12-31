/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see License.md for full text.
 *
 * Mechanical checks for HAX rules that nothing enforced yet. Each reads the
 * files git tracks, prints file:line (or file) for every finding and exits 1
 * when there is one.
 *
 *   node scripts/rule-checks.mjs typescript
 *     NO TypeScript (AGENTS.md): no .ts, .tsx, .mts or .cts source under
 *     elements/. Type declarations (.d.ts) are allowed: they describe the
 *     JavaScript for editors and are never compiled.
 *
 *   node scripts/rule-checks.mjs element-bundlers
 *     Unbundled delivery (AGENTS.md): no bundler config at the top of an
 *     element (elements/<name>/rollup.config.*, vite.config.*,
 *     webpack.config.*). Elements ship as written and the repo builds them
 *     together; a config like this comes in with an element scaffolded on its
 *     own and nothing here runs it.
 *
 *   node scripts/rule-checks.mjs node-version
 *     Node.js Version, Latest LTS (praw RULES.md 92dfb3b2): the root
 *     package.json engines.node, any .nvmrc or .node-version, and every
 *     node-version in .github/workflows name the current LTS, NODE_LTS below.
 *     Raise NODE_LTS when a new LTS line starts and fix what this flags.
 *
 *   node scripts/rule-checks.mjs test-sleeps [--base <git ref>] [--update-baseline]
 *     Testing, Poll, Don't Sleep (praw RULES.md 932f6cd4): a test waits for
 *     the condition it needs, never a fixed time. Counts fixed sleeps per
 *     test file (aTimeout(n), new Promise((r) => setTimeout(r, n)),
 *     page.waitForTimeout(n)). Sleeps that predate the rule are listed in
 *     scripts/test-sleeps.baseline.json; a file fails when it has more than
 *     its baseline count. With --base, the baseline itself may only shrink
 *     compared with that ref: no new file, no higher count. After removing
 *     sleeps, run with --update-baseline and commit the file.
 *
 *   node scripts/rule-checks.mjs aria-refs [--base <ref>] [--update-baseline]
 *     Shadow-Boundary ARIA References (praw RULES.md 410c4334): counts, per
 *     element file, id references (aria-labelledby, aria-describedby,
 *     aria-controls, aria-owns, aria-activedescendant, for) whose id is not
 *     written in the same file. A heuristic: ids handed to a template helper
 *     ({ id: "hdr" }) count, dynamic ids are skipped, light-DOM elements are
 *     skipped. Baseline: scripts/aria-refs.baseline.json.
 *
 *   node scripts/rule-checks.mjs a11y-collapse [--base <ref>] [--update-baseline]
 *     a11y-collapse heading-button (praw RULES.md WQoGOB82): counts
 *     <a11y-collapse> without heading-button in element code, demos and HAX
 *     schemas. Baseline: scripts/a11y-collapse.baseline.json.
 *
 *   node scripts/rule-checks.mjs package-names
 *     every elements/<name>/package.json is named @haxtheweb/<name> (AGENTS.md Package Names)
 *
 *   node scripts/rule-checks.mjs themes
 *     every theme in haxcms-elements/lib/themes.json reaches HAXCMSLitElementTheme
 *     (or HAXCMSLitElement) through its extends chain (AGENTS.md Theme Development)
 *
 *   node scripts/rule-checks.mjs element-docs [--base <ref>] [--update-baseline]
 *     an element (its main file defines a custom element) ships lib/<tag>.docs.json
 *     and its build script runs extract-element-docs (praw RULES.md f3c77167)
 *
 *   node scripts/rule-checks.mjs es-modules [--base <ref>] [--update-baseline]
 *     no CommonJS (module.exports, exports.x, require) in shipped element code
 *     (AGENTS.md ES Modules); vendored bundles that predate it are baselined
 *
 *   node scripts/rule-checks.mjs secrets
 *     no tracked file holds a high-confidence secret shape (AGENTS.md
 *     Sensitive Data); a value that has to ship is listed in
 *     scripts/secrets-allow.json by sha256, never by value, with why
 *
 *   node scripts/rule-checks.mjs mfr-haxcms|incorrect-colors|tracking-declared|link-rewrites [--base <ref>] [--update-baseline]
 *     mfr-haxcms: no new calls in the retired @haxcms/ micro-frontend
 *       namespace (praw RULES.md 82dc87fd)
 *     incorrect-colors: no wrong-answer style painted red; incorrect is
 *       purple (--ddd-status-incorrect-*) (RULES.md 8d0c033b)
 *     tracking-declared: a file that sends xAPI declares static get
 *       xapiVocabulary() so the person tracked can see it (RULES.md ea643795)
 *     link-rewrites: no http link rewrite or upgrade-insecure-requests
 *       (RULES.md f54de8cb)
 *
 *   node scripts/rule-checks.mjs link-hrefs [--base <ref>] [--update-baseline]
 *     an element's own link property (link, homeLink, licenseLink,
 *     authorWebsite, file, slug) goes through sanitizeURLValue() before an
 *     href (SECURITY-AUDIT.md, URLs)
 *
 *   node scripts/rule-checks.mjs preference-keys [--base <ref>] [--update-baseline]
 *     One place for browser settings (haxtheweb/issues#3454): counts, per
 *     element file, writes to localStorage (localStorage.setItem,
 *     localStorageSet). A setting goes through
 *     @haxtheweb/utils/lib/user-preferences.js so My Settings
 *     lists and clears it. The writes that stay (sign-in token, learner
 *     progress, checklist ticks, wizard state, editor data) are in
 *     scripts/preference-keys.baseline.json.
 *
 *   node scripts/rule-checks.mjs model-calls
 *     the AI Content rules (praw RULES.md): no element calls a model (a
 *     hosted provider's API or SDK, or a browser built-in model) unless
 *     scripts/ai-call-sites.json lists the call site with the test that
 *     covers each rule, and no test reaches a real model
 *
 *   node scripts/rule-checks.mjs wc-registry
 *     every @haxtheweb entry in wc-registry.json (what the magic script
 *     imports a tag from) names a file an element ships, and the
 *     haxcms-elements demo copy matches it (praw RULES.md 69qeidwq)
 *
 *   node scripts/rule-checks.mjs ddd-block
 *     an element tagged Instructional that is a block (not inlineOnly) draws
 *     the DDD block frame from d-d-d/lib/DDDBlock.js, itself or through a
 *     base class it imports (praw RULES.md, DDD Layers); BLOCK_EXEMPT lists
 *     the exceptions with their reason
 *
 *   node scripts/rule-checks.mjs test-ids
 *     Test IDs Are a Contract With Scripts (praw RULES.md 85995bb2,
 *     haxtheweb/issues#3478): every data-testid an element file writes is
 *     kebab-case, starts with a tag that file defines (<element>-<control>)
 *     and is written once in that file, so getByTestId() finds one control.
 *     A repeated control (a list of blocks) puts what makes it unique in the
 *     ID with a template part, e.g. hax-gizmo-browser-popular-${gizmo.tag}.
 *
 *   node scripts/rule-checks.mjs demo-media
 *     Demo media HAX owns: the media a demo insert (demoSchema) places on a
 *     page (images, audio, video, 3D models) is served by HAX
 *     (cdn.hax.cloud, hax.cloud), never hotlinked from a third-party host
 *     that can vanish or block us, as loremflickr did to flash-card. Shared
 *     placeholders live in elements/d-d-d/lib/demo-media/. Elements whose
 *     purpose is embedding a third-party service (YouTube, Spotify) list
 *     that host in DEMO_MEDIA_EMBEDS with the reason. Element code also
 *     never builds media URLs on a placeholder service (PLACEHOLDER_HOSTS).
 *
 *   node scripts/rule-checks.mjs color-scheme
 *     An element inherits the page's color scheme: DDD sets it on the page
 *     (light dark, or only light / only dark when the site picks one), so an
 *     element that declares color-scheme: light dark on itself follows the
 *     system instead of the site and its light-dark() colors land on the
 *     wrong background (a light site on a dark system). Only a theme (a class
 *     that reaches HAXCMSLitElementTheme) and :root / html rules may declare
 *     it; admin UI follows HAX UI with
 *     color-scheme: var(--hax-ui-color-scheme, inherit).
 *
 *   node scripts/rule-checks.mjs root-highlight
 *     No ::selection, ::highlight(), ::target-text, ::spelling-error or
 *     ::grammar-error rule that matches the root element (a bare one, *, html
 *     or :root). They inherit from it, so Chrome restyles every element on the
 *     page twice each time a view transition starts, which is every page
 *     change in a HAXcms site. Write *:where(:not(:root))::selection, which
 *     looks the same and keeps the selector's specificity.
 *
 *   Browser Support (non-Baseline APIs) is compared per changed file by
 *   scripts/baseline-apis-check.mjs, which needs ESLint, in the build workflow.
 *
 *   Every baseline only shrinks: with --base, a new file or a higher count
 *   in it fails.
 *
 *   node scripts/rule-checks.mjs all       every check above (no --base)
 *
 * Standard library only. Self-tests: scripts/test/rule-checks.test.mjs.
 */
import console from "node:console";
import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { check as whatsNewCheck } from "../elements/app-hax/whats-new/whats-new.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const NODE_LTS = 26;
const BASELINE = "scripts/test-sleeps.baseline.json";

function tracked(root, patterns) {
  const out = execFileSync("git", ["ls-files", "-z", "--", ...patterns], {
    cwd: root,
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
  });
  return out.split("\0").filter(Boolean);
}

/* ---------- NO TypeScript ---------- */
export function typescriptFindings(files) {
  return files
    .filter((f) => /\.(ts|tsx|mts|cts)$/.test(f) && !/\.d\.ts$/.test(f))
    .map(
      (f) =>
        `${f}: TypeScript source; HAX elements ship JavaScript (a .d.ts declaration is fine)`,
    );
}

/* ---------- no per-element bundler config ---------- */
export function elementBundlerFindings(files) {
  return files
    .filter((f) =>
      /^elements\/[^/]+\/(rollup|vite|webpack)\.config\.[cm]?js$/.test(f),
    )
    .map(
      (f) =>
        `${f}: bundler config in an element; elements ship unbundled and nothing in this repo runs it, delete it`,
    );
}

/* ---------- Node.js latest LTS ---------- */
// a version string names the LTS when its major version is NODE_LTS:
// "26", "26.x", "^26", ">=26", "26.11.0", "lts/*" (always the current LTS)
export function namesLts(value, lts = NODE_LTS) {
  const v = String(value)
    .trim()
    .replace(/^["']|["']$/g, "");
  if (/^lts\/\*$/i.test(v) || /^lts\/(\w+)$/i.test(v)) return true;
  const m = v.match(/^(?:v|\^|~|>=\s*)?(\d+)(?:\.(?:\d+|x|\*))*$/i);
  return !!m && Number(m[1]) === lts;
}

export function nodeVersionFindings(
  { pkg, versionFiles, workflows },
  lts = NODE_LTS,
) {
  const out = [];
  const engine = pkg && pkg.engines ? pkg.engines.node : undefined;
  if (!engine)
    out.push(`package.json: engines.node is missing; set it to "${lts}.x"`);
  else if (!namesLts(engine, lts))
    out.push(
      `package.json: engines.node is "${engine}", not Node ${lts} (latest LTS)`,
    );
  for (const [file, text] of Object.entries(versionFiles)) {
    if (!namesLts(text.trim(), lts))
      out.push(`${file}: "${text.trim()}" is not Node ${lts} (latest LTS)`);
  }
  for (const [file, text] of Object.entries(workflows)) {
    text.split("\n").forEach((line, i) => {
      const m = line.match(/^\s*-?\s*node-version:\s*(.+?)\s*(#.*)?$/);
      if (!m) return;
      let raw = m[1];
      if (/\$\{\{/.test(raw)) return; // a matrix value, checked where the matrix lists it
      const values = raw.startsWith("[")
        ? raw.replace(/^\[|\]$/g, "").split(",")
        : [raw];
      for (const v of values) {
        if (v.trim() && !namesLts(v, lts))
          out.push(
            `${file}:${i + 1}: node-version ${v.trim()} is not Node ${lts} (latest LTS)`,
          );
      }
    });
  }
  return out;
}

/* ---------- Poll, don't sleep ---------- */
const SLEEPS = [
  /\baTimeout\s*\(/g,
  /new\s+Promise\s*\(\s*\(?\s*(\w+)\s*\)?\s*=>\s*setTimeout\s*\(\s*\1\s*,/g,
  /\.waitForTimeout\s*\(/g,
];
export function countSleeps(text) {
  return SLEEPS.reduce((n, re) => n + (text.match(re) || []).length, 0);
}

export function sleepFindings(counts, baseline, what = COUNTED["test-sleeps"]) {
  const out = [];
  for (const [file, n] of Object.entries(counts)) {
    const allowed = baseline[file] || 0;
    if (n > allowed)
      out.push(`${file}: ${n} ${what.noun}, ${allowed} allowed; ${what.fix}`);
  }
  return out;
}

export function baselineGrowth(previous, next, name = BASELINE) {
  const out = [];
  for (const [file, n] of Object.entries(next)) {
    if (!(file in previous))
      out.push(`${name}: adds ${file} (${n}); the baseline only shrinks`);
    else if (n > previous[file])
      out.push(
        `${name}: raises ${file} from ${previous[file]} to ${n}; the baseline only shrinks`,
      );
  }
  return out;
}

/* ---------- Shadow-Boundary ARIA References ---------- */
// An id reference written in a shadow root only resolves inside that root.
// Counts static references (aria-labelledby, aria-describedby,
// aria-controls, aria-owns, aria-activedescendant, for) whose id is not
// written anywhere in the same file: the target lives in another tree, or
// nowhere. Elements that render into light DOM (createRenderRoot returning
// this) are skipped: their references resolve in the document.
const REF =
  /\s(aria-(?:labelledby|describedby|controls|owns|activedescendant)|for)\s*=\s*(["'])([^"'$`{}]*)\2/g;
const ID = /\sid\s*=\s*(["'])([^"'$`{}]+)\1/g;
export function countAriaRefs(text) {
  if (/createRenderRoot\s*\(\s*\)\s*\{\s*return\s+this\b/.test(text)) return 0;
  const ids = new Set();
  for (const m of text.matchAll(ID)) ids.add(m[2].trim());
  // ids handed to a shared template helper ({ id: "hdr" }) or set in code (el.id = "x")
  for (const m of text.matchAll(
    /(?:\bid\s*:|\.id\s*=)\s*(["'])([^"'$`{}]+)\1/g,
  ))
    ids.add(m[2].trim());
  let n = 0;
  for (const m of text.matchAll(REF)) {
    for (const id of m[3].split(/\s+/).filter(Boolean)) if (!ids.has(id)) n++;
  }
  return n;
}

/* ---------- a11y-collapse heading-button ---------- */
// <a11y-collapse> without heading-button: only the small toggle icon opens it
const COLLAPSE = /<a11y-collapse(?=[\s>/])([^>]*)>/g;
export function countCollapses(text) {
  let n = 0;
  for (const m of text.matchAll(COLLAPSE))
    if (!/\bheading-button\b/.test(m[1])) n++;
  return n;
}

/* ---------- ES Modules ---------- */
// CommonJS in shipped element code: module.exports, exports.x = or require()
export function countCommonJs(text) {
  return (
    text.match(
      /\bmodule\.exports\b|(^|[^.\w$])exports\.\w+\s*=|(^|[^.\w$])require\s*\(\s*["'`]/gm,
    ) || []
  ).length;
}

/* ---------- Element Docs Setup ---------- */
// an element (its main file defines a custom element) ships lib/<tag>.docs.json
// and its build script regenerates it
export function docsMissing(text, file, exists, pkg) {
  const m = file.match(/^elements\/([^/]+)\/\1\.js$/);
  if (!m || !/customElements\.define\s*\(/.test(text)) return 0;
  const build = pkg && pkg.scripts ? pkg.scripts.build || "" : "";
  // the extractor names the file after the element's tag, which can differ from the folder
  return exists(`elements/${m[1]}/lib`, ".docs.json") &&
    build.includes("extract-element-docs")
    ? 0
    : 1;
}

/* ---------- Package Names ---------- */
// every element's package.json is named @haxtheweb/<folder>
export function packageNameFindings(packages) {
  return Object.entries(packages)
    .filter(([dir, pkg]) => pkg.name !== `@haxtheweb/${dir}`)
    .map(
      ([dir, pkg]) =>
        `elements/${dir}/package.json: name is "${pkg.name}", not "@haxtheweb/${dir}"`,
    );
}

/* ---------- Theme Development ---------- */
// every theme in haxcms-elements/lib/themes.json reaches HAXCMSLitElement
// (usually through HAXCMSLitElementTheme) by its extends chain
export function themeFindings(themes, sources) {
  const parents = new Map();
  for (const text of Object.values(sources)) {
    for (const m of text.matchAll(
      /(?:class\s+(\w+)|(?:const|let)\s+(\w+)\s*=\s*\([^)]*\)\s*=>\s*class)\s+extends\s+([^{]+?)\s*\{/g,
    )) {
      const name = m[1] || m[2];
      if (!parents.has(name)) parents.set(name, m[3]);
    }
  }
  const reaches = (expr, depth = 0) => {
    if (/\bHAXCMSLitElement(Theme)?\b/.test(expr)) return true;
    if (depth > 8) return false;
    return [...expr.matchAll(/\b([A-Z]\w*)\b/g)].some(
      ([, n]) => parents.has(n) && reaches(parents.get(n), depth + 1),
    );
  };
  const out = [];
  for (const [tag, t] of Object.entries(themes)) {
    const file = "elements/" + String(t.path).replace(/^@haxtheweb\//, "");
    const text = sources[file];
    if (text === undefined) {
      out.push(
        `${file}: theme ${tag} is in themes.json but its file is missing`,
      );
      continue;
    }
    const decls = [
      ...text.matchAll(/class\s+\w+\s+extends\s+([^{]+?)\s*\{/g),
    ].map((m) => m[1]);
    if (!decls.some((e) => reaches(e)))
      out.push(
        `${file}: theme ${tag} does not extend HAXCMSLitElementTheme (or HAXCMSLitElement)`,
      );
  }
  return out;
}

/* ---------- Elements inherit the page's color scheme ---------- */
// files that define a class reaching HAXCMSLitElement(Theme) by its extends
// chain: a theme may set its own color-scheme (DDD's page rule on
// .haxcms-theme-element still wins when the site picks light or dark)
export function themeClassFiles(sources) {
  const parents = new Map();
  const classes = new Map();
  for (const [file, text] of Object.entries(sources)) {
    for (const m of text.matchAll(
      /(?:class\s+(\w+)|(?:const|let)\s+(\w+)\s*=\s*\([^)]*\)\s*=>\s*class)\s+extends\s+([^{]+?)\s*\{/g,
    )) {
      const name = m[1] || m[2];
      if (!parents.has(name)) parents.set(name, m[3]);
      if (!classes.has(file)) classes.set(file, []);
      classes.get(file).push(m[3]);
    }
  }
  const reaches = (expr, depth = 0) => {
    if (/\bHAXCMSLitElement(Theme)?\b/.test(expr)) return true;
    if (depth > 8) return false;
    return [...expr.matchAll(/\b([A-Z]\w*)\b/g)].some(
      ([, n]) => parents.has(n) && reaches(parents.get(n), depth + 1),
    );
  };
  const out = new Set();
  for (const [file, exprs] of classes)
    if (exprs.some((e) => reaches(e))) out.add(file);
  return out;
}

export function colorSchemeFindings(sources) {
  const themes = themeClassFiles(sources);
  const out = [];
  for (const [file, text] of Object.entries(sources)) {
    if (themes.has(file)) continue;
    for (const m of text.matchAll(
      /(^|[^\w-])color-scheme\s*:\s*(light\s+dark|dark\s+light)\s*[;}]/g,
    )) {
      const at = m.index + m[1].length;
      // the selector of the rule this declaration sits in
      const open = text.lastIndexOf("{", at);
      const start = Math.max(
        text.lastIndexOf("}", open),
        text.lastIndexOf("`", open),
      );
      const selector = text.slice(start + 1, open);
      if (/:root\b|(^|[\s,])html(\s*[,{]|\s*$)/.test(selector.trim())) continue;
      const line = text.slice(0, at).split("\n").length;
      out.push(
        `${file}:${line}: color-scheme: ${m[2]} on an element follows the system, not the site; leave it out so the page's scheme is inherited (admin UI: var(--hax-ui-color-scheme, inherit))`,
      );
    }
  }
  return out;
}

/* ---------- Highlight styles stay off the root element ---------- */
export function rootHighlightFindings(sources) {
  const out = [];
  for (const [file, text] of Object.entries(sources)) {
    for (const m of text.matchAll(
      /(^|[\s,{}`"'/])(\*|html|:root)?::(-moz-selection|selection|highlight\(|target-text|spelling-error|grammar-error)/gm,
    )) {
      const at = m.index + m[1].length;
      // the rest of the selector: only a real rule opens a block
      if (!/^[^;`"'}]*\{/.test(text.slice(at).replace(/\$\{[^}]*\}/g, "x")))
        continue;
      const name = `::${m[3]}${m[3].endsWith("(") ? "…)" : ""}`;
      out.push(
        `${file}:${text.slice(0, at).split("\n").length}: ${m[2] || ""}${name} matches the root element, so every view transition restyles the whole page; write *:where(:not(:root))${name}`,
      );
    }
  }
  return out;
}

/* ---------- Instructional elements draw the DDD block ---------- */
// The DDD layers rule (praw RULES.md): an instructional element (gizmo tag
// "Instructional") that stands as a block on the page draws the DDD block
// frame from d-d-d/lib/DDDBlock.js, itself or through a base class it
// imports (QuestionElement for the question types). Inline helpers
// (inlineOnly: footnotes, terms, math) sit inside text and draw no frame.
// Elements that are neither go here with the reason.
export const BLOCK_EXEMPT = {
  "star-rating":
    "a rating control placed inside other blocks (cards, rubric scales); a frame of its own would nest",
  "branching-scene":
    "one scene inside branching-scenario, which draws the frame around all of them",
  "lesson-highlight":
    "one highlight inside lesson-overview, which draws the frame around them",
  "ebook-button": "a link button, not a block",
  "worksheet-download": "a download button, not a block",
};
export function blockFindings(schemas, sources, exempt = BLOCK_EXEMPT) {
  // the file that defines each tag, and each file's own imports
  const defines = new Map();
  const imports = new Map();
  for (const [file, text] of Object.entries(sources)) {
    for (const m of text.matchAll(
      /static\s+get\s+tag\s*\(\)\s*\{\s*return\s+["']([a-z0-9-]+)["']/g,
    ))
      if (!defines.has(m[1])) defines.set(m[1], file);
    for (const m of text.matchAll(
      /customElements\.define\(\s*["']([a-z0-9-]+)["']/g,
    ))
      if (!defines.has(m[1])) defines.set(m[1], file);
    const deps = [];
    for (const m of text.matchAll(
      /^\s*(?:import|export)\s+(?:[^'";]*?\s+from\s+)?["']([^"']+)["']/gm,
    )) {
      const spec = m[1];
      if (spec.startsWith("@haxtheweb/"))
        deps.push("elements/" + spec.slice("@haxtheweb/".length));
      else if (spec.startsWith("."))
        deps.push(
          path.posix.normalize(path.posix.join(path.posix.dirname(file), spec)),
        );
    }
    imports.set(file, deps);
  }
  const drawsBlock = (file) => {
    const seen = new Set();
    const stack = [file];
    while (stack.length) {
      const f = stack.pop();
      if (seen.has(f)) continue;
      seen.add(f);
      for (const d of imports.get(f) || []) {
        if (d === "elements/d-d-d/lib/DDDBlock.js") return true;
        // only HAX's own element code, not the design system or utilities
        if (
          !/^elements\/(d-d-d|utils|i18n-manager|simple-icon|simple-colors)/.test(
            d,
          )
        )
          stack.push(d);
      }
    }
    return false;
  };
  const out = [];
  for (const [file, schema] of Object.entries(schemas)) {
    const gizmo = (schema && schema.gizmo) || {};
    const tags = (gizmo.tags || []).map((t) => String(t).toLowerCase());
    if (!tags.includes("instructional")) continue;
    const meta = Object.assign({}, schema.meta || {}, gizmo.meta || {});
    if (meta.inlineOnly) continue;
    const tag = path.posix.basename(file).replace(/\.haxProperties\.json$/, "");
    if (exempt[tag]) continue;
    const defined = defines.get(tag);
    if (!defined) {
      out.push(
        `${file}: ${tag} is tagged Instructional but no element file defines it`,
      );
      continue;
    }
    if (!drawsBlock(defined))
      out.push(
        `${defined}: ${tag} is an instructional block but does not draw the DDD block frame (DDDBlockStyles from @haxtheweb/d-d-d/lib/DDDBlock.js, class="ddd-block"); inline helpers set inlineOnly`,
      );
  }
  return out;
}

/* ---------- Demo media HAX owns ---------- */
// What a demo insert puts on a page has to load wherever HAX runs, so its
// media comes from HAX. Third-party media breaks without notice (loremflickr
// stopped answering; hax.cloud's redirect to www drops CORS headers).
export const DEMO_MEDIA_HOSTS = ["cdn.hax.cloud", "www.hax.cloud"];
// Elements that exist to embed one outside service may demo that service.
export const DEMO_MEDIA_EMBEDS = {
  "video-player": {
    hosts: ["www.youtube.com", "youtube.com", "youtu.be"],
    reason: "embeds YouTube, the most common video source authors use",
  },
  "media-playlist": {
    hosts: ["www.youtube.com", "youtube.com", "i.ytimg.com"],
    reason:
      "a playlist of video-player items; YouTube items and their thumbnails",
  },
  "spotify-embed": {
    hosts: ["open.spotify.com"],
    reason: "embeds Spotify",
  },
  "tableau-embed": {
    hosts: ["public.tableau.com"],
    reason: "embeds Tableau Public",
  },
  "twitter-embed": { hosts: ["x.com", "twitter.com"], reason: "embeds a post" },
  "h5p-element": {
    hosts: ["media.ed.science.psu.edu"],
    reason: "embeds an H5P activity from its host",
  },
  "iframe-loader": {
    hosts: ["haxtheweb.org"],
    reason: "embeds a page in an iframe",
  },
  "lti-launch": {
    hosts: ["tool.example"],
    reason:
      "beta; the tool URL is a reserved example domain the author replaces",
  },
};
// Hosts whose whole job is serving stand-in images or sounds.
export const PLACEHOLDER_HOSTS = [
  "loremflickr.com",
  "placehold.co",
  "placehold.it",
  "via.placeholder.com",
  "picsum.photos",
  "dummyimage.com",
  "thecatapi.com",
  "placekitten.com",
  "source.unsplash.com",
  "lorempixel.com",
  "placeimg.com",
  "fillmurray.com",
];
// lorem-data generates random test data from these services on purpose.
export const PLACEHOLDER_EXEMPT = {
  "elements/lorem-data/lib/lorem-data-behaviors.js":
    "a random data generator for demos and tests; never part of a page",
};
// a key that always names media, and keys that only do when the URL is a
// media file (source and url are links on citation, license, cards)
const MEDIA_KEY =
  /(^|[-_])(src|image|img|poster|photo|stamp|thumbnail|thumb|bg|avatar|environment)|(Src|Image|Img|Poster|Photo|Bg)$|^image(src|url)$/i;
const MAYBE_MEDIA_KEY = /(^|[-_])(source|url|media)|(Source|Url|Media)$/i;
const MEDIA_FILE =
  /\.(png|jpe?g|gif|webp|avif|svg|bmp|mp3|m4a|ogg|oga|wav|flac|mid|midi|mp4|m4v|webm|mov|vtt|glb|gltf|hdr|usdz|pdf)(?:[?#]|$)/i;
const MEDIA_ATTR =
  /\s(src|source|poster|thumbnail-src|image|image-src|img-src|image-url|media-source|photo-src|stamp-src|top-src|bottom-src|image-bg|environment-image)\s*=\s*(?:\\?["'])(https?:[^"'\\\s]+)/gi;
function hostOf(url) {
  try {
    return new URL(url).hostname.toLowerCase();
  } catch {
    return "";
  }
}
function demoMediaUrls(item) {
  const found = [];
  const walk = (value, key) => {
    if (typeof value === "string") {
      if (
        /^https?:\/\//i.test(value) &&
        (MEDIA_KEY.test(key || "") ||
          PLACEHOLDER_HOSTS.some((h) => hostOf(value).endsWith(h)) ||
          (MAYBE_MEDIA_KEY.test(key || "") && MEDIA_FILE.test(value)))
      )
        found.push(value);
      for (const m of value.matchAll(MEDIA_ATTR))
        if (
          m[1].toLowerCase() !== "source" ||
          MEDIA_FILE.test(m[2]) ||
          PLACEHOLDER_HOSTS.some((h) => hostOf(m[2]).endsWith(h))
        )
          found.push(m[2]);
    } else if (Array.isArray(value)) value.forEach((v) => walk(v, key));
    else if (value && typeof value === "object")
      for (const [k, v] of Object.entries(value)) walk(v, k);
  };
  walk(item.properties || {}, "");
  walk(item.content || "", "content");
  return found;
}
// demoSchema items -> findings. items: [{ file, item }]
export function demoMediaFindings(items, embeds = DEMO_MEDIA_EMBEDS) {
  const out = [];
  for (const { file, item } of items) {
    if (!item || typeof item !== "object") continue;
    const allowed = new Set([
      ...DEMO_MEDIA_HOSTS,
      ...((embeds[item.tag] && embeds[item.tag].hosts) || []),
    ]);
    for (const url of demoMediaUrls(item)) {
      const host = hostOf(url);
      if (!allowed.has(host))
        out.push(
          `${file}: ${item.tag || "?"} demo media ${url} is on ${host || "an unreadable host"}; ship it with HAX (elements/d-d-d/lib/demo-media/ or the element's lib/) and point at cdn.hax.cloud`,
        );
    }
  }
  return out;
}
// element code building a URL on a placeholder service
export function placeholderHostFindings(
  file,
  text,
  exempt = PLACEHOLDER_EXEMPT,
) {
  if (exempt[file]) return [];
  const out = [];
  text.split("\n").forEach((line, i) => {
    for (const host of PLACEHOLDER_HOSTS) {
      const at = line.indexOf(host);
      if (at === -1) continue;
      const before = line.charAt(at - 1);
      if (at === 0 || before === "/" || before === ".")
        out.push(
          `${file}:${i + 1}: uses the placeholder service ${host}; use a HAX-owned placeholder from elements/d-d-d/lib/demo-media/`,
        );
    }
  });
  return out;
}
// the balanced [...] after each "demoSchema" key in a JS file, as text
export function demoSchemaLiterals(text) {
  const out = [];
  const re = /demoSchema\s*[:=]\s*\[/g;
  let m;
  while ((m = re.exec(text))) {
    let depth = 0;
    let quote = null;
    const start = m.index + m[0].length - 1;
    for (let k = start; k < text.length; k++) {
      const ch = text[k];
      if (quote) {
        if (ch === "\\") k++;
        else if (ch === quote) quote = null;
      } else if (ch === '"' || ch === "'" || ch === "`") quote = ch;
      else if (ch === "[") depth++;
      else if (ch === "]" && --depth === 0) {
        out.push(text.slice(start, k + 1));
        break;
      }
    }
  }
  return out;
}

/* ---------- MFR Call Namespacing ---------- */
// "@haxcms/..." micro-frontend names: the retired namespace (praw RULES.md 82dc87fd);
// new calls use @system/ or @site/
export function countHaxcmsNamespace(text) {
  return (text.match(/["'`]@haxcms\/[\w-]+/g) || []).length;
}

/* ---------- Green for correct, purple for incorrect ---------- */
// a CSS rule whose selector names a wrong / incorrect state and paints it
// with a red-family color (praw RULES.md 8d0c033b, Meaning Channels).
// Use --ddd-status-incorrect-* (purple) instead.
const RED =
  /--ddd-theme-default-(?:error|original87Pink)\b|(?:^|[\s:,(])(?:red|crimson|#f00\b|#ff0000\b|#d32f2f\b|#e53935\b)/im;
export function countRedIncorrect(text) {
  let n = 0;
  for (const m of text.matchAll(/([^{}]*)\{([^{}]*)\}/g)) {
    if (
      /incorrect|wrong|is-error-answer/i.test(m[1]) &&
      /[.#\[:]/.test(m[1]) &&
      RED.test(m[2])
    )
      n++;
  }
  return n;
}

/* ---------- Tracking Is Visible to the Person Tracked ---------- */
// an element file that sends xAPI (dispatches user-engagement or builds a
// statement) declares static get xapiVocabulary(), which is what the
// "what's tracked" view and My learning read (praw RULES.md ea643795)
export function countUndeclaredTracking(text) {
  const sends =
    /new\s+CustomEvent\(\s*["'`]user-engagement["'`]|\bbuildStatement\s*\(/.test(
      text,
    );
  return sends && !/\bxapiVocabulary\b/.test(text) ? 1 : 0;
}

/* ---------- User-authored links are always respected ---------- */
// code that rewrites http:// links or turns on upgrade-insecure-requests
// (praw RULES.md f54de8cb: authored http links keep working)
/* ---------- One place for browser settings (haxtheweb/issues#3454) ---------- */
// a write to localStorage under a key of the element's own; settings go
// through @haxtheweb/utils/lib/user-preferences.js instead
export function countStorageWrites(text) {
  return (
    text.match(
      /\blocalStorage\s*\.\s*setItem\s*\(|(?<!function\s)\blocalStorageSet\s*\(/g,
    ) || []
  ).length;
}

export function countLinkRewrites(text) {
  return (
    text.match(
      /upgrade-insecure-requests|\.replace(?:All)?\(\s*(?:\/\^?\(?http:|\/\^?\(?http\\:|["'`]http:\/\/["'`]\s*,\s*["'`]https:\/\/["'`])/g,
    ) || []
  ).length;
}

/* ---------- link properties bound to href ---------- */
// security (JS-URL): an element's own link property (link, homeLink,
// licenseLink, authorWebsite, file, slug) written straight into an href can
// carry javascript:. It goes through sanitizeURLValue() first.
export function countUnguardedLinkHrefs(text) {
  return (
    text.match(
      /\bhref=["']?\$\{\s*this\.(?:[A-Za-z0-9_]*(?:Link|Website)|link|website|file|slug)\s*\}/g,
    ) || []
  ).length;
}

/* ---------- Sensitive Data ---------- */
// high-confidence secret shapes only: cloud keys, tokens and private keys
const SECRETS = [
  [/AKIA[0-9A-Z]{16}/, "an AWS access key id"],
  [/\bgh[pousr]_[0-9A-Za-z]{36,}\b/, "a GitHub token"],
  [/\bgithub_pat_[0-9A-Za-z_]{40,}\b/, "a GitHub fine-grained token"],
  [/\bxox[abpr]-[0-9A-Za-z-]{10,}/, "a Slack token"],
  [/\bsk-(?:proj-|ant-)?[A-Za-z0-9_-]{32,}/, "an AI provider API key"],
  [/\bAIza[0-9A-Za-z_-]{35}\b/, "a Google API key"],
  [
    /-----BEGIN (?:RSA |EC |DSA |OPENSSH |PGP )?PRIVATE KEY( BLOCK)?-----/,
    "a private key",
  ],
];
// allowed: { file, sha256 of the matched text, reason } from scripts/secrets-allow.json,
// for a value that has to ship (a restricted browser key); the file never repeats it
export function secretFindings(file, text, allowed = []) {
  const out = [];
  text.split("\n").forEach((line, i) => {
    for (const [re, what] of SECRETS) {
      const m = line.match(re);
      if (!m) continue;
      const hash = createHash("sha256").update(m[0]).digest("hex");
      if (allowed.some((a) => a.file === file && a.sha256 === hash)) continue;
      out.push(
        `${file}:${i + 1}: looks like ${what} (sha256 ${hash.slice(0, 12)}); never commit secrets (AGENTS.md Sensitive Data)`,
      );
    }
  });
  return out;
}

/* ---------- AI Content ---------- */
// A model call: a hosted provider's API or SDK, or the browser's built-in
// models. Today no element calls a model, so the AI Content rules in praw
// RULES.md (output validated, facts from the data, no self-approval,
// personal information stripped, nothing truncated silently, cost shown,
// tests make no paid calls) have no code to hold yet. This keeps it that
// way until a call site is reviewed against them: a new call site fails
// unless scripts/ai-call-sites.json lists it with the test that covers each
// rule, and a test file may never reach a real provider.
const MODEL_CALL =
  /api\.openai\.com|api\.anthropic\.com|generativelanguage\.googleapis\.com|api\.mistral\.ai|api\.groq\.com|openrouter\.ai\/api|\/v1\/chat\/completions|["'`]@anthropic-ai\/sdk["'`]|\bfrom\s+["'`]openai["'`]|["'`]@google\/generative-ai["'`]|\bLanguageModel\.create\s*\(|\bai\.languageModel\b|\b(?:Summarizer|Writer|Rewriter|Translator)\.create\s*\(/;
export function modelCallFindings(file, text, sites = []) {
  const out = [];
  const isTest = /\/test\//.test(file);
  text.split("\n").forEach((line, i) => {
    if (!MODEL_CALL.test(line)) return;
    if (isTest) {
      out.push(
        `${file}:${i + 1}: a test reaches a real model; tests run against a scripted fake provider (praw RULES.md AI Content: Tests Make No Paid or Networked Model Calls)`,
      );
    } else if (!sites.some((site) => site.file === file)) {
      out.push(
        `${file}:${i + 1}: a model call site that scripts/ai-call-sites.json does not list; list it with the test that covers each AI Content rule (praw RULES.md, AI Content)`,
      );
    }
  });
  return out;
}

/* ---------- Web Component Registry ---------- */
// wc-registry.json is what the magic script imports a tag from (praw RULES.md
// 69qeidwq): every @haxtheweb entry names a file this repo ships, and the
// copy the haxcms-elements demo serves says the same thing
export function registryFindings(registry, demo, exists) {
  const out = [];
  for (const [tag, spec] of Object.entries(registry)) {
    if (typeof spec !== "string") {
      out.push(`wc-registry.json: "${tag}" has no import path`);
      continue;
    }
    if (
      spec.startsWith("@haxtheweb/") &&
      !exists(`elements/${spec.slice("@haxtheweb/".length)}`)
    ) {
      out.push(
        `wc-registry.json: "${tag}" imports ${spec}, which no element ships`,
      );
    }
  }
  if (demo && JSON.stringify(demo) !== JSON.stringify(registry)) {
    const keys = new Set([...Object.keys(registry), ...Object.keys(demo)]);
    const differ = [...keys].filter((k) => registry[k] !== demo[k]);
    out.push(
      `elements/haxcms-elements/demo/wc-registry.json differs from wc-registry.json for ${differ.length} tag(s): ${differ.slice(0, 5).join(", ")}`,
    );
  }
  return out;
}

/* ---------- Test IDs Are a Contract With Scripts ---------- */
// praw RULES.md 85995bb2 (haxtheweb/issues#3478). Playwright scripts and the
// automated tutorial videos find a control with getByTestId(), which wants
// exactly one match: a test ID is <element>-<control>, kebab-case, and an
// element file writes each one once. Template parts (${...}) are what make a
// repeated control unique, so they count as one kebab-case word here.
const TEST_ID_ATTR = /data-testid=(?:"([^"\n]*)"|'([^'\n]*)')/g;
const TAG_DEFINED =
  /static\s+get\s+tag\s*\(\s*\)\s*\{\s*return\s+["']([a-z][a-z0-9-]*)["']|customElements\.define\(\s*["']([a-z][a-z0-9-]*)["']/g;

export function testIdFindings(file, text) {
  const out = [];
  const tags = [...text.matchAll(TAG_DEFINED)].map((m) => m[1] || m[2]);
  const seen = new Map();
  for (const m of text.matchAll(TEST_ID_ATTR)) {
    const value = m[1] ?? m[2];
    const line = text.slice(0, m.index).split("\n").length;
    const shape = value.replace(/\$\{[^}]*\}/g, "x");
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(shape)) {
      out.push(
        `${file}:${line}: data-testid "${value}" is not kebab-case <element>-<control>`,
      );
    } else if (tags.length && !tags.some((t) => shape.startsWith(`${t}-`))) {
      out.push(
        `${file}:${line}: data-testid "${value}" does not start with the element it is in (${tags.join(", ")}-)`,
      );
    }
    if (seen.has(value)) {
      out.push(
        `${file}:${line}: data-testid "${value}" is already written on line ${seen.get(value)}; each control needs its own ID`,
      );
    } else {
      seen.set(value, line);
    }
  }
  return out;
}

/* ---------- counted checks: per-file counts against a baseline that only shrinks ---------- */
const COUNTED = {
  "test-sleeps": {
    globs: ["elements/*/test/*.js", "elements/*/test/**/*.js"],
    count: countSleeps,
    noun: "fixed sleep(s)",
    fix: "wait for the condition instead (poll a property, an event or the DOM)",
  },
  "aria-refs": {
    globs: [
      "elements/*/*.js",
      "elements/*/lib/**/*.js",
      "elements/*/src/**/*.js",
    ],
    count: countAriaRefs,
    skip: /\.(min|umd)\.js$|\/lib\/[^/]*vendor|\/test\//,
    noun: "id reference(s) with no matching id in the same file",
    fix: "keep the control and its label in one shadow root, or set ariaLabelledByElements (praw RULES.md 410c4334)",
  },
  "a11y-collapse": {
    globs: [
      "elements/*/*.js",
      "elements/*/lib/**/*.js",
      "elements/*/demo/*.html",
      "elements/*/lib/*.haxProperties.json",
    ],
    count: countCollapses,
    skip: /\.(min|umd)\.js$|\/lib\/[^/]*vendor|\/test\//,
    noun: "a11y-collapse without heading-button",
    fix: "add heading-button so the whole heading opens it (praw RULES.md WQoGOB82)",
  },
  "es-modules": {
    globs: [
      "elements/*/*.js",
      "elements/*/lib/**/*.js",
      "elements/*/src/**/*.js",
    ],
    count: countCommonJs,
    skip: /\.(min|umd)\.js$|\/test\/|\/demo\//,
    noun: "CommonJS use(s) (module.exports, exports.x, require)",
    fix: "use ES module import / export (AGENTS.md ES Modules); a vendored UMD bundle goes in a .umd.js or .min.js file",
  },
  "element-docs": {
    globs: ["elements/*/*.js"],
    count: (text, file, root) => {
      const m = file.match(/^elements\/([^/]+)\/\1\.js$/);
      if (!m) return 0;
      const pkgFile = path.join(root, `elements/${m[1]}/package.json`);
      const pkg = fs.existsSync(pkgFile)
        ? JSON.parse(fs.readFileSync(pkgFile, "utf8"))
        : null;
      const hasDocs = (dir, ext) => {
        const full = path.join(root, dir);
        return (
          fs.existsSync(full) &&
          fs.readdirSync(full).some((n) => n.endsWith(ext))
        );
      };
      return docsMissing(text, file, hasDocs, pkg);
    },
    noun: "element without its docs data",
    fix: "generate lib/<tag>.docs.json and end the build script with node ../../scripts/extract-element-docs.mjs --write . (praw RULES.md f3c77167)",
  },
  "mfr-haxcms": {
    globs: ["elements/*/*.js", "elements/*/lib/**/*.js"],
    count: countHaxcmsNamespace,
    skip: /\.(min|umd)\.js$|\/lib\/[^/]*vendor|\/test\/|\/demo\//,
    noun: "call(s) in the retired @haxcms/ micro-frontend namespace",
    fix: "use @system/ or @site/ (praw RULES.md 82dc87fd, MFR Call Namespacing)",
  },
  "incorrect-colors": {
    globs: ["elements/*/*.js", "elements/*/lib/**/*.js"],
    count: countRedIncorrect,
    skip: /\.(min|umd)\.js$|\/lib\/[^/]*vendor|\/test\/|\/demo\//,
    noun: "wrong-answer style(s) painted red",
    fix: "incorrect is purple, never red: use --ddd-status-incorrect-* (praw RULES.md 8d0c033b)",
  },
  "tracking-declared": {
    globs: ["elements/*/*.js", "elements/*/lib/**/*.js"],
    count: countUndeclaredTracking,
    skip: /\.(min|umd)\.js$|\/lib\/[^/]*vendor|\/test\/|\/demo\//,
    noun: "file that sends xAPI without declaring static get xapiVocabulary()",
    fix: "declare what it sends so the What's tracked view and My learning can show it (praw RULES.md ea643795)",
  },
  "preference-keys": {
    globs: [
      "elements/*/*.js",
      "elements/*/lib/**/*.js",
      "elements/*/src/**/*.js",
    ],
    count: countStorageWrites,
    skip: /\.(min|umd)\.js$|\/lib\/[^/]*vendor|\/test\/|\/demo\/|latex2html5\.js$|elements\/utils\/lib\/(storage|user-preferences)\.js$/,
    noun: "localStorage write(s) under the element's own key",
    fix: "keep a setting in @haxtheweb/utils/lib/user-preferences.js (writePreference, and name it in HAX_PREFERENCES with any old key it replaces) so My Settings lists and clears it (haxtheweb/issues#3454)",
  },
  "link-rewrites": {
    globs: ["elements/*/*.js", "elements/*/lib/**/*.js"],
    count: countLinkRewrites,
    skip: /\.(min|umd)\.js$|\/lib\/[^/]*vendor|\/test\/|\/demo\//,
    noun: "http link rewrite(s) or upgrade-insecure-requests",
    fix: "keep authored links as written (praw RULES.md f54de8cb: authored http links keep working)",
  },
  "link-hrefs": {
    globs: ["elements/*/*.js", "elements/*/lib/**/*.js"],
    count: countUnguardedLinkHrefs,
    skip: /\.(min|umd)\.js$|\/lib\/[^/]*vendor|\/test\/|\/demo\//,
    noun: "link property bound straight to href",
    fix: 'pass it through sanitizeURLValue(value, "") from @haxtheweb/utils/lib/url.js so javascript: never reaches an href (SECURITY-AUDIT.md, URLs)',
  },
};
const baselineFile = (name) => `scripts/${name}.baseline.json`;

function counts(root, what) {
  const out = {};
  for (const f of tracked(root, what.globs)) {
    if (what.skip && what.skip.test(f)) continue;
    const n = what.count(fs.readFileSync(path.join(root, f), "utf8"), f, root);
    if (n) out[f] = n;
  }
  return out;
}

function counted(name, args, root) {
  const what = COUNTED[name];
  const now = counts(root, what);
  const rel = baselineFile(name);
  const file = path.join(root, rel);
  if (args.includes("--update-baseline")) {
    const sorted = Object.fromEntries(
      Object.keys(now)
        .sort()
        .map((k) => [k, now[k]]),
    );
    fs.writeFileSync(file, JSON.stringify(sorted, null, 2) + "\n");
    console.log(
      `${name}: baseline written with ${Object.keys(sorted).length} file(s)`,
    );
    return [];
  }
  const baseline = fs.existsSync(file)
    ? JSON.parse(fs.readFileSync(file, "utf8"))
    : {};
  const out = sleepFindings(now, baseline, what);
  const at = args.indexOf("--base");
  if (at !== -1 && args[at + 1]) {
    let previous = null;
    try {
      previous = JSON.parse(
        execFileSync("git", ["show", `${args[at + 1]}:${rel}`], {
          cwd: root,
          encoding: "utf8",
          stdio: ["ignore", "pipe", "ignore"],
        }),
      );
    } catch (e) {
      previous = null; // no baseline at the base yet: this pull request adds it
    }
    if (previous) out.push(...baselineGrowth(previous, baseline, rel));
  }
  const fewer = Object.entries(baseline).filter(
    ([f, n]) => (now[f] || 0) < n,
  ).length;
  if (fewer)
    console.log(
      `${name}: ${fewer} file(s) are now below the baseline; run with --update-baseline to lock that in`,
    );
  return out;
}

/* ---------- runner ---------- */
function run(check, args, root = ROOT) {
  if (check === "typescript")
    return typescriptFindings(tracked(root, ["elements"]));
  if (check === "element-bundlers")
    return elementBundlerFindings(tracked(root, ["elements"]));
  if (check === "node-version") {
    const read = (f) => fs.readFileSync(path.join(root, f), "utf8");
    const versionFiles = {};
    for (const f of [".nvmrc", ".node-version"])
      if (fs.existsSync(path.join(root, f))) versionFiles[f] = read(f);
    const workflows = {};
    for (const f of tracked(root, [".github/workflows"]))
      if (/\.ya?ml$/.test(f)) workflows[f] = read(f);
    return nodeVersionFindings({
      pkg: JSON.parse(read("package.json")),
      versionFiles,
      workflows,
    });
  }
  if (check === "package-names") {
    const packages = {};
    for (const f of tracked(root, ["elements/*/package.json"])) {
      const m = f.match(/^elements\/([^/]+)\/package\.json$/);
      if (m)
        packages[m[1]] = JSON.parse(
          fs.readFileSync(path.join(root, f), "utf8"),
        );
    }
    return packageNameFindings(packages);
  }
  if (check === "themes") {
    const themes = JSON.parse(
      fs.readFileSync(
        path.join(root, "elements/haxcms-elements/lib/themes.json"),
        "utf8",
      ),
    );
    const sources = {};
    for (const f of tracked(root, [
      "elements/*/*.js",
      "elements/*/lib/**/*.js",
    ])) {
      if (/\/test\/|\.min\.js$/.test(f)) continue;
      sources[f] = fs.readFileSync(path.join(root, f), "utf8");
    }
    return themeFindings(themes, sources);
  }
  if (check === "ddd-block") {
    const schemas = {};
    for (const f of tracked(root, ["elements/*/lib/*.haxProperties.json"])) {
      try {
        schemas[f] = JSON.parse(fs.readFileSync(path.join(root, f), "utf8"));
      } catch {
        // not JSON: other checks report it
      }
    }
    const sources = {};
    for (const f of tracked(root, [
      "elements/*/*.js",
      "elements/*/lib/**/*.js",
    ])) {
      if (/\/test\/|\/demo\/|\.min\.js$/.test(f)) continue;
      sources[f] = fs.readFileSync(path.join(root, f), "utf8");
    }
    return blockFindings(schemas, sources);
  }
  if (check === "color-scheme" || check === "root-highlight") {
    const sources = {};
    for (const f of tracked(root, [
      "elements/*/*.js",
      "elements/*/lib/**/*.js",
    ])) {
      if (/\/test\/|\/demo\/|\.min\.js$/.test(f)) continue;
      sources[f] = fs.readFileSync(path.join(root, f), "utf8");
    }
    return check === "root-highlight"
      ? rootHighlightFindings(sources)
      : colorSchemeFindings(sources);
  }
  if (check === "demo-media") {
    const items = [];
    for (const f of tracked(root, ["elements/*/lib/*.haxProperties.json"])) {
      try {
        const schema = JSON.parse(fs.readFileSync(path.join(root, f), "utf8"));
        for (const item of schema.demoSchema || [])
          items.push({ file: f, item });
      } catch {
        // not JSON: other checks report it
      }
    }
    const out = [];
    for (const f of tracked(root, [
      "elements/*/*.js",
      "elements/*/lib/**/*.js",
    ])) {
      if (/\/test\/|\/demo\/|\.min\.js$/.test(f)) continue;
      const text = fs.readFileSync(path.join(root, f), "utf8");
      out.push(...placeholderHostFindings(f, text));
      // demoSchema written in code: read each item's tag, properties and
      // content strings out of the literal text
      for (const literal of demoSchemaLiterals(text)) {
        const tag = (literal.match(/tag\s*:\s*["']([\w-]+)["']/) || [])[1];
        items.push({ file: f, item: { tag, content: literal } });
        for (const m of literal.matchAll(
          /["']?([\w-]+)["']?\s*:\s*["'](https?:\/\/[^"']+)["']/g,
        ))
          items.push({ file: f, item: { tag, properties: { [m[1]]: m[2] } } });
      }
    }
    return [...new Set([...out, ...demoMediaFindings(items)])];
  }
  if (check === "test-ids") {
    const out = [];
    for (const f of tracked(root, [
      "elements/*/*.js",
      "elements/*/lib/**/*.js",
    ])) {
      if (/\/test\/|\/demo\/|\.min\.js$/.test(f)) continue;
      const text = fs.readFileSync(path.join(root, f), "utf8");
      if (text.includes("data-testid")) out.push(...testIdFindings(f, text));
    }
    return out;
  }
  if (check === "whats-new") {
    // What's New entries are valid and lib/whats-new matches them
    // (haxtheweb/issues#3172, elements/app-hax/whats-new/README.md)
    return whatsNewCheck(
      path.join(root, "elements/app-hax/whats-new"),
      path.join(root, "elements/app-hax/lib/whats-new"),
    );
  }
  if (check === "wc-registry") {
    const read = (f) => JSON.parse(fs.readFileSync(path.join(root, f), "utf8"));
    const demoFile = "elements/haxcms-elements/demo/wc-registry.json";
    return registryFindings(
      read("wc-registry.json"),
      fs.existsSync(path.join(root, demoFile)) ? read(demoFile) : null,
      (f) => fs.existsSync(path.join(root, f)),
    );
  }
  if (check === "model-calls") {
    const sitesFile = path.join(root, "scripts/ai-call-sites.json");
    const sites = fs.existsSync(sitesFile)
      ? JSON.parse(fs.readFileSync(sitesFile, "utf8")).sites
      : [];
    const out = [];
    for (const f of tracked(root, [
      "elements/*/*.js",
      "elements/*/lib/**/*.js",
      "elements/*/src/**/*.js",
      "elements/*/test/**/*.js",
    ])) {
      if (/\.min\.js$|pptx-rendered\.js$/.test(f)) continue;
      out.push(
        ...modelCallFindings(
          f,
          fs.readFileSync(path.join(root, f), "utf8"),
          sites,
        ),
      );
    }
    return out;
  }
  if (check === "secrets") {
    const out = [];
    const allowFile = path.join(root, "scripts/secrets-allow.json");
    const allowed = fs.existsSync(allowFile)
      ? JSON.parse(fs.readFileSync(allowFile, "utf8")).allowed
      : [];
    for (const f of tracked(root, ["."])) {
      if (
        /(^|\/)node_modules\/|\.(png|jpe?g|gif|webp|ico|woff2?|ttf|otf|eot|mp3|mp4|webm|ogg|wav|zip|gz|pdf|wasm)$|\.min\.js$|(^|\/)yarn\.lock$|package-lock\.json$/.test(
          f,
        )
      )
        continue;
      const full = path.join(root, f);
      let text;
      try {
        if (fs.statSync(full).size > 2 * 1024 * 1024) continue;
        text = fs.readFileSync(full, "utf8");
      } catch (e) {
        continue;
      }
      out.push(...secretFindings(f, text, allowed));
    }
    return out;
  }
  if (COUNTED[check]) return counted(check, args, root);
  throw new Error(`unknown check "${check}"`);
}

const isMain =
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const [check, ...args] = process.argv.slice(2);
  const checks =
    check === "all"
      ? [
          "typescript",
          "element-bundlers",
          "node-version",
          "package-names",
          "themes",
          "secrets",
          "model-calls",
          "wc-registry",
          "whats-new",
          "ddd-block",
          "test-ids",
          "demo-media",
          "color-scheme",
          "root-highlight",
          ...Object.keys(COUNTED),
        ]
      : [check];
  if (!check) {
    console.error(
      `usage: node scripts/rule-checks.mjs <typescript|element-bundlers|node-version|package-names|themes|secrets|model-calls|wc-registry|whats-new|ddd-block|test-ids|demo-media|color-scheme|root-highlight|${Object.keys(COUNTED).join("|")}|all> [--base <ref>] [--update-baseline]`,
    );
    process.exit(2);
  }
  let failed = 0;
  for (const c of checks) {
    const findings = run(c, args);
    findings.forEach((f) => console.log(f));
    console.log(
      `${c}: ${findings.length ? findings.length + " finding(s)" : "OK"}`,
    );
    failed += findings.length;
  }
  process.exit(failed ? 1 : 0);
}
