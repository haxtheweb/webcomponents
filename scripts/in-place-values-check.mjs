#!/usr/bin/env node
/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
/**
 * In-place values check: every HAXcms theme lets a logged-in person change
 * the site and page values it draws, where it draws them.
 *
 * Invariant (praw RULES.md, "HAXcms Themes Make the Values They Draw
 * Editable In Place"): a site or page value a theme shows (site title,
 * description, icon, banner image, logo, author name, image, email and
 * social links; the active page's title, description, icon, image and
 * tags) sits inside an available
 * haxcms-in-place, outside edit mode. Navigation (menus, breadcrumbs, the
 * pager, child page lists) and the page's own content are not values a
 * theme draws and are not checked. After the page, the tags route
 * (x/displays/tags) and a missing page (the 404) are opened too, so a theme that draws the site's values
 * differently there is caught; the pages it lists are navigation (links to
 * those pages, like a menu) and are not checked. Its findings are keyed
 * "<field> on tags".
 *
 * How: serves this repo with @web/dev-server and opens the haxcms-elements
 * editor demo (logged in) in each theme from themes.json (?theme=). It puts
 * a marker value in every field of the store (no save; nothing leaves the
 * page) and walks the light and shadow trees for each marker that is drawn
 * and visible. A marker with no available haxcms-in-place around it is a
 * finding: { <theme>: { unwrapped: { <field>: 1 } } }.
 *
 * A theme added to themes.json is checked from its first pull request, so a
 * new theme ships with its values editable in place. Findings that predate
 * the check are in scripts/in-place-values.baseline.json, which only
 * shrinks; a fixed finding is removed with --update-baseline.
 *
 *   node scripts/in-place-values-check.mjs                  every theme
 *   node scripts/in-place-values-check.mjs --themes clean-one,polaris-flex-theme
 *   node scripts/in-place-values-check.mjs --update-baseline   drop fixed findings
 *   node scripts/in-place-values-check.mjs --update-baseline --allow-additions   only add (first baseline)
 *   node scripts/in-place-values-check.mjs --check-baseline <ref>   fail if the baseline grew
 *   node scripts/in-place-values-check.mjs --chrome /usr/bin/google-chrome
 *
 * Exit 1 on a finding missing from the baseline (or a grown baseline).
 */
import { execFileSync } from "node:child_process";
import console from "node:console";
import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import {
  LOCAL,
  launchChromium,
  runPool,
  startServer,
} from "./lib/demo-runner.mjs";
import {
  baselineGrowth,
  compareToBaseline,
  shrinkBaseline,
  sortBaseline,
} from "./lib/gate-baseline.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const BASELINE_REL = "scripts/in-place-values.baseline.json";
const BASELINE = path.join(root, BASELINE_REL);
const DEMO = "/elements/haxcms-elements/demo/index.html";
// routes HAXcms draws for every theme besides its pages, opened after the
// page (relative to the demo's base); id is the active item there
const ROUTES = [
  { name: "tags", path: "x/displays/tags?tag=MkTagQ", id: "x/displays/tags" },
  { name: "not found", path: "mk-no-such-page", id: "404" },
];
// themes that print site data rather than draw a site
const SKIP = ["haxcms-json-theme", "haxcms-print-theme"];

function option(name, fallback) {
  const i = process.argv.indexOf(name);
  return i > -1 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
}

function git(args) {
  try {
    return execFileSync("git", args, { cwd: root, encoding: "utf8" });
  } catch {
    return null;
  }
}

const parseBaseline = (text) => {
  try {
    return JSON.parse(text);
  } catch {
    return {};
  }
};
const readBaseline = () =>
  fs.existsSync(BASELINE)
    ? parseBaseline(fs.readFileSync(BASELINE, "utf8"))
    : {};

function checkBaselineShrinkOnly(ref) {
  const before = git(["show", `${ref}:${BASELINE_REL}`]);
  if (before === null) {
    console.log(
      `in-place-values: no ${BASELINE_REL} at ${ref} (first baseline).`,
    );
    return 0;
  }
  const grown = baselineGrowth(parseBaseline(before), readBaseline());
  if (!grown.length) {
    console.log(
      `in-place-values: ${BASELINE_REL} did not grow compared with ${ref}.`,
    );
    return 0;
  }
  console.log(
    `\n${BASELINE_REL} grew compared with ${ref}. The baseline only shrinks: wrap the value in haxcms-in-place instead.`,
  );
  grown.forEach((g) =>
    console.log(`  ${g.element}  ${g.key}  (${g.baseline} -> ${g.count})`),
  );
  return 1;
}

/**
 * Runs in the page: marker values into the store, then every drawn marker
 * that no available haxcms-in-place wraps.
 */
async function findUnwrapped(opts) {
  const { patience } = opts;
  const store = globalThis.HAXCMS.instance.store;
  const M = {
    "site:title": "MkSiteTitleQ",
    "site:description": "MkSiteDescQ",
    "site:authorName": "MkAuthorNameQ",
    "site:authorEmail": "mkauthorq@example.com",
    "page:tags": "MkTagQ",
    "page:title": "MkPageTitleQ",
    "page:description": "MkPageDescQ",
  };
  const IMG = {
    "site:image": "mk-banner",
    "site:authorImage": "mk-author",
    "page:image": "mk-page",
    "site:logo": "mk-logo",
  };
  // values a theme usually draws as a link (an icon or a word that links)
  const HREF = {
    "site:authorEmail": "mkauthorq@example.com",
    "site:authorSocialLink": "mk-social-one",
    "site:authorSocialLink2": "mk-social-two",
  };
  const ICON = {
    "site:icon": "icons:account-balance",
    "page:icon": "icons:alarm",
  };
  const m = JSON.parse(JSON.stringify(store.manifest));
  const active = store.activeItem ? store.activeItem.id : m.items[0].id;
  m.title = M["site:title"];
  m.description = M["site:description"];
  m.metadata.author = Object.assign({}, m.metadata.author, {
    name: M["site:authorName"],
    image: "files/mk-author.jpg",
    email: M["site:authorEmail"],
    socialLink: "https://example.com/mk-social-one",
    socialLink2: "https://example.com/mk-social-two",
  });
  m.metadata.site = Object.assign({}, m.metadata.site, {
    logo: "files/mk-logo.png",
  });
  m.metadata.theme.variables = Object.assign({}, m.metadata.theme.variables, {
    image: "files/mk-banner.jpg",
    icon: ICON["site:icon"],
  });
  m.items = m.items.map((i) =>
    i.id === active
      ? Object.assign({}, i, {
          title: M["page:title"],
          description: M["page:description"],
          metadata: Object.assign({}, i.metadata, {
            image: "files/mk-page.jpg",
            icon: ICON["page:icon"],
            tags: [M["page:tags"], "MkTagTwo"],
          }),
        })
      : i,
  );
  store.editMode = false;
  // the demo may still be loading its own site.json; set the markers until
  // they stick and the theme has drawn the page with them
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  store.manifest = JSON.parse(JSON.stringify(m));
  await wait(500);
  for (let i = 0; i < 20 && store.manifest.title !== M["site:title"]; i++) {
    store.manifest = JSON.parse(JSON.stringify(m));
    await wait(500);
  }
  if (store.manifest.title !== M["site:title"]) {
    return { found: {}, seen: [], stuck: false };
  }
  // navigation, page content and editor chrome are not theme-drawn values
  const NOT_A_VALUE =
    /^(map-menu|site-menu|site-top-menu|site-breadcrumb|site-children-block|site-outline-block|site-recent-content-block|site-collection-list|site-query|page-break|haxcms-site-editor|simple-modal|simple-popover|super-daemon|hax-)/;
  const theme = store.themeElement;
  const skip = (el) => {
    let n = el;
    while (n) {
      if (n === theme) {
        return false;
      }
      // the page content: light children of the theme
      if (
        n.parentNode === theme &&
        n.nodeType === 1 &&
        !n.getAttribute("slot")
      ) {
        return true;
      }
      const tag = n.tagName ? n.tagName.toLowerCase() : "";
      if (NOT_A_VALUE.test(tag)) {
        return true;
      }
      // navigation a theme draws itself: a nav landmark, a breadcrumb, or
      // an item of a list of links (a menu): a link to a page, not the
      // page's value
      if (
        tag === "nav" ||
        (n.getAttribute && n.getAttribute("role") === "navigation") ||
        (typeof n.className === "string" && /breadcrumb/i.test(n.className)) ||
        (tag === "li" && n.querySelector && n.querySelector("a[href]"))
      ) {
        return true;
      }
      n = n.parentNode || n.host;
      if (n && n.nodeType === 11) {
        n = n.host;
      }
    }
    return true;
  };
  const wrapped = (el) => {
    let n = el;
    while (n) {
      if (n.tagName === "HAXCMS-IN-PLACE" && n.available) {
        return true;
      }
      n = n.parentNode || n.host;
      if (n && n.nodeType === 11) {
        n = n.host;
      }
    }
    return false;
  };
  const shown = (el) => {
    const r = el.getBoundingClientRect();
    const cs = globalThis.getComputedStyle(el);
    return r.width > 1 && r.height > 1 && cs.visibility !== "hidden";
  };
  const found = {};
  // where each unwrapped value is drawn, for the report
  const where = {};
  const describe = (el) => {
    const parts = [];
    let n = el;
    while (n && n !== theme && parts.length < 3) {
      if (n.tagName) {
        const cls =
          typeof n.className === "string" && n.className.trim()
            ? `.${n.className.trim().split(/\s+/)[0]}`
            : "";
        parts.unshift(`${n.tagName.toLowerCase()}${cls}`);
      }
      n = n.parentNode || n.host;
      if (n && n.nodeType === 11) {
        n = n.host;
      }
    }
    return parts.join(" > ");
  };
  // text drawn inside a picture (an element with role="img", like a TV
  // screen's title sequence) is part of that picture, not a value to type
  // into; it passes when the same value is also drawn, wrapped, elsewhere
  // on the page, and is a finding when it is not
  const pictured = (el) => {
    let n = el;
    while (n && n !== theme) {
      if (n.getAttribute && n.getAttribute("role") === "img") {
        return true;
      }
      // follow the drawn (flattened) tree: a slotted program sits in the
      // slot it is drawn in, inside the picture
      n = n.assignedSlot || n.parentNode || n.host;
      if (n && n.nodeType === 11) {
        n = n.host;
      }
    }
    return false;
  };
  const wrappedSeen = {};
  const inPicture = {};
  // every value seen drawn, wrapped or not: a theme that shows none of
  // them was not measured (the markers did not reach it)
  const seen = {};
  const note = (field, el) => {
    if (el && shown(el) && !skip(el)) {
      seen[field] = 1;
      if (wrapped(el)) {
        wrappedSeen[field] = 1;
      } else if (pictured(el)) {
        inPicture[field] = inPicture[field] || describe(el);
      } else {
        found[field] = 1;
        where[field] = where[field] || describe(el);
      }
    }
  };
  const walk = (rootNode) => {
    const tw = globalThis.document.createTreeWalker(rootNode, 5);
    let n;
    while ((n = tw.nextNode())) {
      if (n.nodeType === 3) {
        for (const [field, v] of Object.entries(M)) {
          if (n.textContent.includes(v)) {
            note(field, n.parentElement);
          }
        }
        continue;
      }
      // an element with its own shadow tree only passes src / image on to
      // what it draws inside, which the walk reaches; its attributes are not
      // the drawn value
      const passes = !!n.shadowRoot;
      const src = `${passes ? "" : n.getAttribute("src") || ""} ${passes ? "" : n.getAttribute("image") || ""} ${globalThis.getComputedStyle(n).backgroundImage || ""}`;
      for (const [field, v] of Object.entries(IMG)) {
        if (src.includes(v)) {
          note(field, n);
        }
      }
      const href = n.getAttribute("href") || "";
      for (const [field, v] of Object.entries(HREF)) {
        if (href.includes(v)) {
          note(field, n);
        }
      }
      const icon = n.getAttribute("icon");
      for (const [field, v] of Object.entries(ICON)) {
        if (icon === v) {
          note(field, n);
        }
      }
      if (n.shadowRoot) {
        walk(n.shadowRoot);
      }
    }
  };
  // the theme's own shadow tree, then anything slotted into it; a theme
  // draws lazily, so look again until something shows or 10s pass, then
  // once more after it settles
  const look = () => {
    if (theme.shadowRoot) {
      walk(theme.shadowRoot);
    }
    walk(theme);
  };
  for (let i = 0; i < patience && !Object.keys(seen).length; i++) {
    await wait(500);
    look();
  }
  // a theme can swap what it draws as it settles (a banner that shows the
  // site image, then the page's): keep looking for a few seconds and keep
  // everything seen
  for (let i = 0; i < 6; i++) {
    await wait(500);
    look();
  }
  for (const [field, at] of Object.entries(inPicture)) {
    if (!wrappedSeen[field]) {
      found[field] = 1;
      where[field] =
        where[field] || `${at} (in a picture, and not wrapped anywhere else)`;
    }
  }
  return { found, where, seen: Object.keys(seen), stuck: true };
}

async function checkTheme(browser, origin, theme, patience = 20) {
  const context = await browser.newContext({
    viewport: { width: 1400, height: 1000 },
  });
  // never reach outside the local server
  await context.route("**/*", (route) =>
    LOCAL.test(route.request().url()) ? route.continue() : route.abort(),
  );
  const tab = await context.newPage();
  try {
    await tab.goto(`${origin}${DEMO}?theme=${theme}`);
    await tab.waitForFunction(
      (tag) =>
        globalThis.HAXCMS &&
        globalThis.HAXCMS.instance &&
        globalThis.HAXCMS.instance.store.themeElement &&
        globalThis.HAXCMS.instance.store.themeElement.tagName.toLowerCase() ===
          tag,
      theme,
      { timeout: 60000 },
    );
    await tab.waitForFunction(
      () => globalThis.HAXCMS.instance.store.isLoggedIn === true,
      null,
      { timeout: 30000 },
    );
    // the page and its content have loaded
    await tab.waitForFunction(
      () => {
        const s = globalThis.HAXCMS.instance.store;
        return !!(s.activeItem && s.activeItem.id && s.activeItemContent);
      },
      null,
      { timeout: 60000 },
    );
    const r = await tab.evaluate(findUnwrapped, { patience });
    if (process.env.IN_PLACE_VALUES_DEBUG) {
      console.log(theme, JSON.stringify(r));
    }
    if (!r.stuck) {
      return { theme, error: "the marker values did not reach the store" };
    }
    const found = Object.assign({}, r.found);
    const where = Object.assign({}, r.where);
    // the routes a theme draws beside its pages: each is opened in the same
    // tab; a site value found there is keyed with the route
    // ("site:title on tags")
    for (const route of ROUTES) {
      const reached = await tab
        .evaluate((to) => {
          globalThis.history.pushState({}, "", to);
          globalThis.dispatchEvent(new PopStateEvent("popstate"));
        }, route.path)
        .then(() =>
          tab.waitForFunction(
            (id) => {
              const s = globalThis.HAXCMS.instance.store;
              return !!(s.activeItem && s.activeItem.id === id);
            },
            route.id,
            { timeout: 20000 },
          ),
        )
        .then(
          () => true,
          () => false,
        );
      if (!reached) {
        return { theme, error: `the ${route.name} route did not open` };
      }
      const rr = await tab.evaluate(findUnwrapped, { patience: 10 });
      if (process.env.IN_PLACE_VALUES_DEBUG) {
        console.log(theme, route.name, JSON.stringify(rr));
      }
      // the pages a route lists (tag results) are links to those pages, like
      // a menu: navigation, not values; the site's own values drawn on the
      // route still change in place there
      for (const field of Object.keys(rr.found)) {
        if (field.startsWith("page:")) {
          continue;
        }
        found[`${field} on ${route.name}`] = 1;
        where[`${field} on ${route.name}`] = rr.where[field];
      }
    }
    return { theme, found, where, none: !r.seen.length };
  } catch (e) {
    return {
      theme,
      error: String(e && e.message ? e.message : e).split("\n")[0],
    };
  } finally {
    await context.close();
  }
}

async function main() {
  const shrinkRef = option("--check-baseline");
  if (shrinkRef) {
    return checkBaselineShrinkOnly(shrinkRef);
  }
  const themesFile = path.join(
    root,
    "elements/haxcms-elements/lib/themes.json",
  );
  const all = Object.keys(JSON.parse(fs.readFileSync(themesFile, "utf8")));
  const themes = option("--themes", all.join(","))
    .split(",")
    .filter((t) => /^[a-z0-9-]+$/.test(t) && !SKIP.includes(t));
  const { server, origin } = await startServer(
    root,
    Number(process.env.IN_PLACE_VALUES_PORT) || 8771,
  );
  const browser = await launchChromium(option("--chrome"));
  const results = {};
  const errors = [];
  const none = [];
  const drawnAt = {};
  try {
    await runPool(
      themes,
      Number(option("--concurrency", "3")),
      async (theme) => {
        const r = await checkTheme(browser, origin, theme);
        if (r.error) {
          errors.push(r);
          return;
        }
        if (r.none) {
          none.push(theme);
        }
        results[theme] = Object.keys(r.found).length
          ? { unwrapped: r.found }
          : {};
        drawnAt[theme] = r.where || {};
      },
      "in-place-values",
    );
    // a theme that drew nothing may only have been slow under load: look
    // once more with the browser to itself
    const again = none.splice(0);
    for (const theme of again) {
      const r = await checkTheme(browser, origin, theme, 60);
      if (r.error) {
        errors.push(r);
        delete results[theme];
        continue;
      }
      if (r.none) {
        none.push(theme);
      }
      results[theme] = Object.keys(r.found).length
        ? { unwrapped: r.found }
        : {};
      drawnAt[theme] = r.where || {};
    }
    // a new finding counts only when a second measurement, with the
    // browser to itself, shows it too
    if (!process.argv.includes("--update-baseline")) {
      const { fresh } = compareToBaseline(results, readBaseline());
      for (const theme of [...new Set(fresh.map((f) => f.element))]) {
        const r = await checkTheme(browser, origin, theme, 60);
        const both = {};
        const first = (results[theme] && results[theme].unwrapped) || {};
        for (const field of Object.keys(first)) {
          if (!r.error && r.found && r.found[field]) {
            both[field] = 1;
          }
        }
        results[theme] = Object.keys(both).length ? { unwrapped: both } : {};
      }
    }
  } finally {
    await browser.close();
    await server.stop();
  }
  const baseline = readBaseline();
  if (process.argv.includes("--update-baseline")) {
    // --allow-additions only adds (a first baseline); otherwise it only
    // shrinks, and CI fails a pull request whose baseline grew
    const next = shrinkBaseline(baseline, results, {
      allowAdditions: process.argv.includes("--allow-additions"),
    });
    fs.writeFileSync(
      BASELINE,
      `${JSON.stringify(sortBaseline(next), null, 2)}\n`,
    );
    console.log(`in-place-values: wrote ${BASELINE_REL}`);
  }
  const { fresh, known, fixed } = compareToBaseline(results, baseline);
  for (const k of known) {
    const at = (drawnAt[k.element] || {})[k.key];
    console.log(
      `known  ${k.element}  ${k.key}${at ? `  (drawn in ${at})` : ""}`,
    );
  }
  for (const f of fixed) {
    console.log(
      `fixed  ${f.element}  ${f.key}  (run with --update-baseline to drop it)`,
    );
  }
  for (const e of errors) {
    console.log(`error  ${e.theme}  ${e.error}`);
  }
  if (none.length) {
    console.log(`draws no site or page values: ${none.join(", ")}`);
  }
  // a check that sees nothing proves nothing: most themes draw at least the
  // page title, so many that draw none means the markers were not seen
  const checked = Object.keys(results).length;
  if (checked && none.length * 4 >= checked) {
    console.log(
      `\nin-place-values: ${none.length} of ${checked} themes drew none of the values; the check did not see them (a load or timing problem), so it does not pass.`,
    );
    return 1;
  }
  if (fresh.length) {
    console.log(
      `\n${fresh.length} value(s) a theme draws without haxcms-in-place. Wrap each in <haxcms-in-place address="..."> (allowed addresses: elements/haxcms-elements/lib/core/utils/HAXCMSInPlaceFields.js; rule: praw RULES.md "HAXcms Themes Make the Values They Draw Editable In Place"):`,
    );
    for (const f of fresh) {
      const at = (drawnAt[f.element] || {})[f.key];
      console.log(`  ${f.element}  ${f.key}${at ? `  (drawn in ${at})` : ""}`);
    }
    return 1;
  }
  console.log(
    `in-place-values: ${Object.keys(results).length} theme(s) checked, no new findings${errors.length ? `, ${errors.length} did not load` : ""}.`,
  );
  return errors.length ? 1 : 0;
}

main().then(
  (code) => process.exit(code),
  (e) => {
    console.error(e);
    process.exit(1);
  },
);
