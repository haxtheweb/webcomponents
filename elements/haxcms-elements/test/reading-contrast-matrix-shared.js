import { fixture, expect, html, waitUntil } from "@open-wc/testing";
import { emulateMedia, setViewport } from "@web/test-runner-commands";
import { autorun } from "mobx";
import "axe-core/axe.min.js";
import { store, applySiteColorScheme } from "../lib/core/haxcms-site-store.js";
import {
  READING_DEFAULTS,
  TEXTURE_STRENGTH_MAX,
} from "../lib/core/utils/HAXCMSReadingSettingsMixin.js";
import { clearPreference } from "@haxtheweb/utils/lib/user-preferences.js";
import { chromeContrastProblems } from "./reading-chrome-contrast.js";
// menus load when they come into view: load them now
import "@haxtheweb/replace-tag/replace-tag.js";
import "../lib/ui-components/navigation/site-menu.js";

/**
 * Every theme that offers Text settings keeps AA text contrast, the Text
 * button included, for every page colour, at full dimming with the
 * strongest texture, with the site light or dark and the system light or
 * dark (the system can be dark while the site is light), wide and on a
 * phone. That covers what the theme draws itself as well as the page: its
 * page title, menu, breadcrumb, previous / next, top bar and tray
 * (haxtheweb/issues#3542 I2).
 */
// the most a reader can push it: full dimming (held at AA by the mixin),
// the strongest texture, and the type settings at their far ends
const PUSHED = { dim: 1, texture: true, size: 3, font: "serif" };
// site: the site's (and the editor's) dark mode, which a page colour never
// changes (haxtheweb/issues#3542 I2)
const CASES = [
  { name: "the theme's own light", page: "light" },
  { name: "the theme's own dark", page: "dark", site: "dark" },
  { name: "light, pushed", page: "light", ...PUSHED },
  { name: "paper", page: "paper" },
  { name: "paper, pushed", page: "paper", ...PUSHED },
  { name: "sepia", page: "sepia" },
  { name: "sepia, pushed", page: "sepia", ...PUSHED },
  { name: "dark page on a light site", page: "dark" },
  { name: "dark, pushed", page: "dark", ...PUSHED },
  { name: "light page on a dark site", page: "light", site: "dark" },
  { name: "sepia on a dark site", page: "sepia", site: "dark" },
];
// a site with a page inside a page, so the title, menu and breadcrumb draw
const SITE = {
  id: "reading-matrix",
  title: "Reading Site",
  metadata: {
    site: { name: "reading-matrix", lang: "en" },
    platform: {},
    theme: { variables: {}, regions: {} },
  },
  items: [
    ["p1", "Parent page", "parent", null, 0],
    ["p2", "Child page", "parent/child", "p1", 0],
    ["p3", "Another page", "another", null, 1],
  ].map(([id, title, slug, parent, order]) => ({
    id,
    title,
    slug,
    location: `pages/${id}/index.html`,
    order,
    parent,
    indent: parent ? 1 : 0,
    metadata: { published: true },
  })),
};
const WIDTHS = [1280, 390];
const KEYS = Object.keys(READING_DEFAULTS).map((k) => `reading.${k}`);
const forget = () => KEYS.forEach((k) => clearPreference(k));
const nextFrame = () =>
  new Promise((resolve) => requestAnimationFrame(() => resolve()));

async function apply(el, c) {
  forget();
  store.darkMode = c.site === "dark";
  el.setReadingSetting("page", c.page);
  ["dim", "texture", "size", "font"].forEach((k) => {
    if (c[k] !== undefined) {
      el.setReadingSetting(k, c[k]);
    }
  });
  if (c.texture) {
    el.setReadingSetting("textureStrength", TEXTURE_STRENGTH_MAX[c.page] ?? 1);
  }
  // the theme follows the site's dark mode a tick later (HAXCMSThemeParts)
  await waitUntil(
    () => el.darkMode === undefined || el.darkMode === store.darkMode,
    "the theme never followed dark mode",
  );
  await el.updateComplete;
  // its own parts (breadcrumb, footer, panels) can follow a frame or more
  // later: wait until the colours behind the text stop changing
  await settled(el);
}

// the colours of the text and of everything behind it, through the slot
function colours(el) {
  const out = [];
  const add = (node) => {
    const cs = globalThis.getComputedStyle(node);
    out.push(cs.color, cs.backgroundColor, cs.backgroundImage.slice(0, 40));
  };
  // the theme itself, which fades in on first load
  out.push(globalThis.getComputedStyle(el).opacity);
  let node = el.querySelector("p");
  while (node && node !== globalThis.document.body) {
    if (node.nodeType === 1) {
      add(node);
    }
    node = node.assignedSlot || node.parentNode || node.host;
  }
  // and what the theme draws itself (title, breadcrumb, menu), whose parts
  // hear about a change on their own time
  const inside = (root) =>
    root.querySelectorAll("*").forEach((node) => {
      add(node);
      if (node.shadowRoot) inside(node.shadowRoot);
    });
  inside(el.shadowRoot);
  return out.join("|");
}
// reduced motion leaves fades a fraction of a millisecond, but until the
// next frame a colour that has just changed still reads as the old one
const fading = () =>
  globalThis.document
    .getAnimations()
    .some(
      (one) =>
        one instanceof globalThis.CSSTransition && one.playState !== "finished",
    );
async function settled(el) {
  let last = "";
  let same = 0;
  for (let i = 0; i < 60 && same < 3; i++) {
    await nextFrame();
    const now = colours(el);
    same = now === last && !fading() ? same + 1 : 0;
    last = now;
  }
}

async function contrastProblems(el) {
  const result = await globalThis.axe.run(el, {
    runOnly: { type: "rule", values: ["color-contrast"] },
  });
  return result.violations.flatMap((v) =>
    v.nodes.map((n) => `${n.target.join(" > ")}: ${n.failureSummary}`),
  );
}

export function contrastMatrix(THEMES, part) {
  describe(`Text settings keep AA in every theme that offers them (${part})`, function () {
    this.timeout(120000);
    const savedDark = store.darkMode;
    const savedSite = { manifest: store.manifest, activeId: store.activeId };
    let stopScheme;
    before(async () => {
      await setViewport({ width: 1280, height: 800 });
      store.manifest = SITE;
      store.activeId = "p2";
      // what haxcms-site-builder does on a real page
      stopScheme = autorun(() => applySiteColorScheme(store.darkMode));
    });
    after(async () => {
      forget();
      store.darkMode = savedDark;
      store.manifest = savedSite.manifest;
      store.activeId = savedSite.activeId;
      stopScheme();
      globalThis.document.body.classList.remove("dark-mode", "light-mode");
      await emulateMedia({
        colorScheme: "light",
        reducedMotion: "no-preference",
      });
    });

    THEMES.forEach((tag) => {
      it(tag, async () => {
        store.darkMode = false;
        const el = await fixture(
          html`<div>
            ${
              new DOMParser().parseFromString(
                `<${tag} class="haxcms-theme-element"><h2>Reading</h2><p>Reading text with <a href="#x">a link</a> in it.</p></${tag}>`,
                "text/html",
              ).body.firstElementChild
            }
          </div>`,
        );
        const theme = el.firstElementChild;
        await waitUntil(
          () => theme.shadowRoot?.querySelector(".reading-settings-btn"),
          `${tag} has no Text settings button`,
        );
        // a theme fades in once on first load (HAXCMSLitElementTheme): read
        // its colours once it is all there, the way a visitor reads them.
        // Measured mid-fade, its text blends into the page and every theme
        // that is first on a fresh page fails (only the first: the reduced
        // motion set further down makes the next ones appear at once)
        await waitUntil(
          () =>
            theme.hasAttribute("theme-ready") &&
            globalThis.getComputedStyle(theme).opacity === "1",
          `${tag} never finished appearing`,
          { timeout: 5000 },
        );
        await waitUntil(
          () => !theme.shadowRoot.querySelector("replace-tag"),
          `${tag}'s menu never loaded`,
          { timeout: 5000 },
        );
        const problems = [];
        const seen = [];
        for (const width of WIDTHS) {
          await setViewport({ width, height: 800 });
          // the menu shows, where the theme has one to open
          if ("menuOpen" in theme) {
            theme.menuOpen = true;
            await theme.updateComplete;
          }
          for (const os of ["dark", "light"]) {
            // reduced motion: colours are read where they land, not mid-fade
            await emulateMedia({ colorScheme: os, reducedMotion: "reduce" });
            for (const c of CASES) {
              await apply(theme, c);
              const at = `[${width}px, system ${os}, ${c.name}]`;
              (await contrastProblems(theme)).forEach((p) =>
                problems.push(`${at} ${p}`),
              );
              chromeContrastProblems(theme, seen).forEach((p) =>
                problems.push(`${at} ${p}`),
              );
            }
          }
        }
        await setViewport({ width: 1280, height: 800 });
        // it looked at the theme's own title and menu
        ["Child page", "Another page"].forEach((text) =>
          expect(seen, `${tag} drew "${text}"`).to.include(text),
        );
        forget();
        store.darkMode = false;
        expect(problems, problems.join("\n")).to.deep.equal([]);
      });
    });
  });
}
