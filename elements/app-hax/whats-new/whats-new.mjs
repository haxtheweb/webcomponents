/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
/**
 * What's New pipeline (haxtheweb/issues#3172): authored release entries and
 * tips in this folder become the data the HAXcms backends serve through
 * their notifications endpoints (whatsNew, tips).
 *
 *   node whats-new/whats-new.mjs validate        check the entries
 *   node whats-new/whats-new.mjs build           write lib/whats-new/
 *   node whats-new/whats-new.mjs check           fail when lib/ is stale
 *   node whats-new/whats-new.mjs capture [slug…] --base <url>
 *                                                screenshot entries that
 *                                                carry a capture recipe
 *
 * Source (not shipped): types.json, releases.json, announcements.json,
 * locales/<lang>.json.
 * Output (in app-hax's lib, so every build carries it and both backends
 * read it from their own build folder): lib/whats-new/whats-new.json (release
 * entries, newest release first), lib/whats-new/tips.json (the tip pool),
 * lib/whats-new/locales/<lang>.json and the screenshots in
 * lib/whats-new/visuals/.
 *
 * The data is the announcements plugin's format (haxcms-plugins, core
 * plugin "announcements"), so the entries move there unchanged once the
 * plugin platform lands. Source-only fields (status, version, notes, the
 * capture recipe) never reach the output: a release is named by its uuid,
 * never its version, so the build files say nothing about which release a
 * site runs. The backend adds its own version where it greets you.
 */
import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import console from "node:console";
import { fileURLToPath, URL } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const SOURCE_DIR = HERE;
export const OUT_DIR = path.join(HERE, "..", "lib", "whats-new");

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const VERSION = /^\d+\.\d+\.\d+$/;
const FILE = /^[a-z0-9]+(?:-[a-z0-9]+)*\.(webp|png|jpg|svg)$/;
const TAG = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)+$/;
const KINDS = ["update", "tip"];
const MAX_LABEL = 80;
const MAX_DESCRIPTION = 240;

/** read the authored source */
export function readSource(dir = SOURCE_DIR) {
  const read = (f) => JSON.parse(fs.readFileSync(path.join(dir, f), "utf8"));
  const locales = {};
  const localeDir = path.join(dir, "locales");
  if (fs.existsSync(localeDir)) {
    for (const f of fs.readdirSync(localeDir).sort()) {
      const m = f.match(/^([a-z]{2,3}(?:-[A-Za-z]{2,4})?)\.json$/);
      if (m) {
        locales[m[1]] = read(path.join("locales", f));
      }
    }
  }
  return {
    types: read("types.json"),
    releases: fs.existsSync(path.join(dir, "releases.json"))
      ? read("releases.json")
      : [],
    // screenshots other layers name by file (a backend's own tips)
    shots: fs.existsSync(path.join(dir, "shots.json")) ? read("shots.json") : [],
    items: read("announcements.json"),
    locales,
  };
}

function compareVersions(a, b) {
  const pa = String(a).split(".").map(Number);
  const pb = String(b).split(".").map(Number);
  for (let i = 0; i < 3; i++) {
    if ((pa[i] || 0) !== (pb[i] || 0)) {
      return (pa[i] || 0) - (pb[i] || 0);
    }
  }
  return 0;
}

/**
 * Everything wrong with the source, as readable lines
 * @param {{types: object[], items: object[], locales: object}} src
 * @param {{visualExists?: (file: string) => boolean}} [opts]
 * @returns {string[]}
 */
export function validate(src, opts = {}) {
  const out = [];
  const visualExists = opts.visualExists || (() => true);
  const typeIds = new Set();
  const typeKeys = new Set();
  (src.types || []).forEach((t, i) => {
    const at = `types[${i}]`;
    if (!UUID.test(t.uuid || "")) out.push(`${at}: uuid is not a uuid`);
    if (typeIds.has(t.uuid)) out.push(`${at}: duplicate uuid ${t.uuid}`);
    typeIds.add(t.uuid);
    if (!SLUG.test(t.key || "")) out.push(`${at}: key must be kebab-case`);
    if (typeKeys.has(t.key)) out.push(`${at}: duplicate key ${t.key}`);
    typeKeys.add(t.key);
    if (!t.label) out.push(`${at}: label is required`);
    if (!t.icon) out.push(`${at}: icon is required`);
    if (!/^--ddd-primary-\d+$/.test(t.color || "")) {
      out.push(`${at}: color must be a --ddd-primary-N token`);
    }
    if (!["black", "white"].includes(t.ink)) {
      out.push(`${at}: ink must be black or white (text on the color)`);
    }
  });
  const releaseVersions = new Set();
  const releaseIds = new Set();
  (src.releases || []).forEach((r, i) => {
    const at = `releases[${i}]`;
    if (!VERSION.test((r && r.version) || "")) {
      out.push(`${at}: version must be like 26.12.0`);
    }
    if (!UUID.test((r && r.uuid) || "")) out.push(`${at}: uuid is not a uuid`);
    if (releaseVersions.has(r.version)) {
      out.push(`${at}: duplicate version ${r.version}`);
    }
    if (releaseIds.has(r.uuid)) out.push(`${at}: duplicate uuid ${r.uuid}`);
    releaseVersions.add(r.version);
    releaseIds.add(r.uuid);
  });
  const ids = new Set();
  const slugs = new Set();
  (src.items || []).forEach((e, i) => {
    const at = `announcements[${i}]${e && e.slug ? ` (${e.slug})` : ""}`;
    if (!UUID.test(e.uuid || "")) out.push(`${at}: uuid is not a uuid`);
    if (ids.has(e.uuid)) out.push(`${at}: duplicate uuid ${e.uuid}`);
    ids.add(e.uuid);
    if (!SLUG.test(e.slug || "")) out.push(`${at}: slug must be kebab-case`);
    if (slugs.has(e.slug)) out.push(`${at}: duplicate slug ${e.slug}`);
    slugs.add(e.slug);
    if (!KINDS.includes(e.kind)) {
      out.push(`${at}: kind must be one of ${KINDS.join(", ")}`);
    }
    if (!typeIds.has(e.type)) out.push(`${at}: type is not a type uuid`);
    if (!["draft", "ready"].includes(e.status)) {
      out.push(`${at}: status must be draft or ready`);
    }
    if (e.kind === "update" && !VERSION.test(e.version || "")) {
      out.push(`${at}: an update needs the release version it ships in`);
    } else if (e.kind === "update" && !releaseVersions.has(e.version)) {
      out.push(`${at}: release ${e.version} is not in releases.json`);
    }
    if (e.kind === "tip" && e.version) {
      out.push(`${at}: tips have no version`);
    }
    if (!e.label) {
      out.push(`${at}: label is required`);
    } else if (e.label.length > MAX_LABEL) {
      out.push(`${at}: label is over ${MAX_LABEL} characters`);
    } else if (/^new\b/i.test(e.label)) {
      out.push(`${at}: label should not start with "New"`);
    }
    // a tip shows the thing in use, so people can connect it to what they
    // can do
    if (
      e.kind === "tip" &&
      e.status === "ready" &&
      !(e.visual && e.visual.mode === "screenshot")
    ) {
      out.push(`${at}: a tip needs a screenshot of it in use`);
    }
    if (!e.description) {
      out.push(`${at}: description is required`);
    } else if (e.description.length > MAX_DESCRIPTION) {
      out.push(`${at}: description is over ${MAX_DESCRIPTION} characters`);
    }
    const v = e.visual;
    if (v) {
      if (v.mode === "screenshot") {
        if (!FILE.test(v.file || "")) {
          out.push(`${at}: visual.file must be a kebab-case image file name`);
        } else if (e.status === "ready" && !visualExists(v.file)) {
          out.push(
            `${at}: lib/whats-new/visuals/${v.file} is missing (run capture)`,
          );
        }
        if (!v.alt) out.push(`${at}: a screenshot needs alt text`);
      } else if (v.mode === "element") {
        if (!TAG.test(v.tag || "")) {
          out.push(`${at}: visual.tag must be a custom element tag`);
        }
      } else {
        out.push(`${at}: visual.mode must be screenshot or element`);
      }
    }
    (e.links || []).forEach((l, j) => {
      if (!l || !l.title || !/^https:\/\//.test(l.url || "")) {
        out.push(`${at}: links[${j}] needs a title and an https url`);
      }
    });
  });
  const shotFiles = new Set();
  (src.shots || []).forEach((shot, i) => {
    const at = `shots[${i}]${shot && shot.file ? ` (${shot.file})` : ""}`;
    if (!FILE.test((shot && shot.file) || "")) {
      out.push(`${at}: file must be a kebab-case image file name`);
    } else if (shotFiles.has(shot.file)) {
      out.push(`${at}: duplicate file`);
    } else if (!visualExists(shot.file)) {
      out.push(`${at}: lib/whats-new/visuals/${shot.file} is missing (run capture)`);
    }
    shotFiles.add(shot && shot.file);
    if (!shot || !shot.capture || !shot.capture.path) {
      out.push(`${at}: needs a capture recipe`);
    }
  });
  for (const [lang, entries] of Object.entries(src.locales || {})) {
    for (const id of Object.keys(entries || {})) {
      if (!ids.has(id) && !typeIds.has(id)) {
        out.push(`locales/${lang}.json: ${id} is not an entry or type uuid`);
      }
    }
  }
  return out;
}

/**
 * What the backends serve: ready entries only, release entries grouped by
 * release (newest first, source order within one) and the tip pool. No
 * version, status, notes or capture recipe.
 */
export function buildFeed(src) {
  const ready = (src.items || []).filter((e) => e.status === "ready");
  const item = (e) => {
    const out = {
      uuid: e.uuid,
      slug: e.slug,
      kind: e.kind,
      type: e.type,
      label: e.label,
      description: e.description,
    };
    if (e.visual && e.visual.mode === "screenshot") {
      out.visual = {
        mode: "screenshot",
        file: e.visual.file,
        alt: e.visual.alt,
      };
    } else if (e.visual && e.visual.mode === "element") {
      out.visual = { mode: "element", tag: e.visual.tag };
    }
    if (e.links && e.links.length) {
      out.links = e.links.map((l) => ({ title: l.title, url: l.url }));
    }
    return out;
  };
  const types = [...(src.types || [])]
    .sort((a, b) => (a.order || 0) - (b.order || 0))
    .map((t) => ({
      uuid: t.uuid,
      key: t.key,
      label: t.label,
      description: t.description,
      icon: t.icon,
      color: t.color,
      ink: t.ink,
    }));
  const releases = [...(src.releases || [])]
    .sort((a, b) => compareVersions(b.version, a.version))
    .map((r) => ({
      uuid: r.uuid,
      items: ready
        .filter((e) => e.kind === "update" && e.version === r.version)
        .map(item),
    }))
    .filter((r) => r.items.length);
  const tips = ready.filter((e) => e.kind === "tip").map(item);
  const served = new Set();
  releases.forEach((r) => r.items.forEach((e) => served.add(e.uuid)));
  tips.forEach((e) => served.add(e.uuid));
  types.forEach((t) => served.add(t.uuid));
  const locales = {};
  for (const [lang, entries] of Object.entries(src.locales || {})) {
    const kept = {};
    for (const [id, text] of Object.entries(entries || {})) {
      if (served.has(id)) {
        kept[id] = text;
      }
    }
    if (Object.keys(kept).length) {
      locales[lang] = kept;
    }
  }
  return {
    whatsNew: { types, releases },
    tips: { types, items: tips },
    locales,
  };
}

const json = (o) => JSON.stringify(o, null, 2) + "\n";

/** the files build writes, relative to OUT_DIR, and their text */
export function outputFiles(src) {
  const { whatsNew, tips, locales } = buildFeed(src);
  const files = {
    "whats-new.json": json(whatsNew),
    "tips.json": json(tips),
  };
  for (const [lang, text] of Object.entries(locales)) {
    files[`locales/${lang}.json`] = json(text);
  }
  return files;
}

function visualExistsIn(dir) {
  return (file) => fs.existsSync(path.join(dir, "visuals", file));
}

function cmdValidate() {
  const problems = validate(readSource(), {
    visualExists: visualExistsIn(OUT_DIR),
  });
  problems.forEach((p) => console.error(p));
  return problems;
}

function cmdBuild() {
  const problems = cmdValidate();
  if (problems.length) {
    return problems;
  }
  const files = outputFiles(readSource());
  // the single-file feed of the first draft is gone
  fs.rmSync(path.join(OUT_DIR, "feed.json"), { force: true });
  const localeDir = path.join(OUT_DIR, "locales");
  if (fs.existsSync(localeDir)) {
    for (const f of fs.readdirSync(localeDir)) {
      if (!files[`locales/${f}`]) fs.rmSync(path.join(localeDir, f));
    }
  }
  for (const [rel, text] of Object.entries(files)) {
    const full = path.join(OUT_DIR, rel);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, text);
  }
  console.log(`whats-new: wrote ${Object.keys(files).join(", ")}`);
  return [];
}

/** problems, including lib/whats-new being out of step with the source */
export function check(dir = SOURCE_DIR, outDir = OUT_DIR) {
  const src = readSource(dir);
  const problems = validate(src, { visualExists: visualExistsIn(outDir) });
  if (problems.length) {
    return problems;
  }
  for (const [rel, text] of Object.entries(outputFiles(src))) {
    const full = path.join(outDir, rel);
    if (!fs.existsSync(full) || fs.readFileSync(full, "utf8") !== text) {
      problems.push(
        `lib/whats-new/${rel} is out of date: run node whats-new/whats-new.mjs build in elements/app-hax`,
      );
    }
  }
  return problems;
}

/**
 * Screenshot each ready entry that has a capture recipe, against a running
 * demo server, into lib/whats-new/visuals/<file> (webp, 1280 wide).
 * Recipe: { path, viewport?: [w, h], colorScheme?, steps?: [{ waitFor },
 * { click }, { type }, { press }, { mouse: [x, y] }, { eval },
 * { script: "<file in whats-new/capture>" }, { pause }] }. Selectors
 * pierce shadow roots. shots.json lists screenshots other layers name by
 * file (a backend's own tips), each with a recipe.
 */
async function cmdCapture(args) {
  const at = args.indexOf("--base");
  const base = at !== -1 ? args[at + 1] : "http://localhost:8000";
  const only = args.filter((a, i) => !a.startsWith("--") && args[i - 1] !== "--base");
  const { chromium } = await import("playwright");
  const sharp = (await import("sharp")).default;
  const src = readSource();
  // entries' own screenshots, and the ones other layers name by file
  const todo = [
    ...src.items
      .filter((e) => e.visual && e.visual.capture)
      .map((e) => ({
        name: e.slug,
        file: e.visual.file,
        capture: e.visual.capture,
      })),
    ...(src.shots || []).map((shot) => ({
      name: shot.file.replace(/\.[a-z]+$/, ""),
      file: shot.file,
      capture: shot.capture,
    })),
  ].filter((t) => !only.length || only.includes(t.name));
  const browser = await chromium.launch();
  const problems = [];
  try {
    for (const e of todo) {
      const c = e.capture;
      const [w, h] = c.viewport || [1280, 800];
      const page = await browser.newPage({
        viewport: { width: w, height: h },
        colorScheme: c.colorScheme || "light",
        reducedMotion: "reduce",
      });
      try {
        await page.goto(new URL(c.path, base).href, { waitUntil: "load" });
        for (const s of c.steps || []) {
          if (s.waitFor) {
            // attached, not visible: hosts like the tour are display: contents
            await page.waitForSelector(s.waitFor, {
              state: "attached",
              timeout: 30000,
            });
          } else if (s.click) {
            await page.click(s.click);
          } else if (s.eval) {
            await page.evaluate(s.eval);
          } else if (s.script) {
            // a helper in whats-new/capture/, run in the page
            const file = path.join(SOURCE_DIR, "capture", path.basename(s.script));
            await page.evaluate(fs.readFileSync(file, "utf8"));
          } else if (s.type) {
            await page.keyboard.type(String(s.type), { delay: 20 });
          } else if (s.press) {
            await page.keyboard.press(String(s.press));
          } else if (s.mouse) {
            // park the pointer (hide hover tooltips)
            await page.mouse.move(Number(s.mouse[0]) || 0, Number(s.mouse[1]) || 0);
          } else if (s.pause) {
            // a recipe step, not a test: lets an entrance animation settle
            await page.waitForTimeout(Number(s.pause));
          }
        }
        const png = await page.screenshot();
        const out = path.join(OUT_DIR, "visuals", e.file);
        fs.mkdirSync(path.dirname(out), { recursive: true });
        await sharp(png)
          .resize({ width: 1280, withoutEnlargement: true })
          .webp({ quality: 80 })
          .toFile(out);
        console.log(`whats-new: captured ${e.name} -> ${e.file}`);
      } catch (err) {
        problems.push(`${e.name}: capture failed: ${err.message}`);
      } finally {
        await page.close();
      }
    }
  } finally {
    await browser.close();
  }
  problems.forEach((p) => console.error(p));
  return problems;
}

const isMain =
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const [cmd, ...args] = process.argv.slice(2);
  const run = {
    validate: cmdValidate,
    build: cmdBuild,
    check: () => {
      const p = check();
      p.forEach((x) => console.error(x));
      return p;
    },
    capture: () => cmdCapture(args),
  }[cmd];
  if (!run) {
    console.error(
      "usage: node whats-new/whats-new.mjs <validate|build|check|capture> [slug…] [--base <url>]",
    );
    process.exit(2);
  }
  const problems = await run();
  process.exit(problems.length ? 1 : 0);
}
