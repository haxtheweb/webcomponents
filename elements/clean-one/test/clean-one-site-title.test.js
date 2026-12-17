// Clean One shows the site's name, a link home, in its top bar (and at the
// top of the page on a phone, where there is no top bar); a logged-in
// person can rename the site there (haxtheweb/issues#3542 I6)
globalThis.process = globalThis.process || {
  env: {
    NODE_ENV: "development",
  },
};
import { fixture, expect, html, waitUntil } from "@open-wc/testing";
import { emulateMedia, setViewport } from "@web/test-runner-commands";
import { autorun } from "mobx";
import {
  store,
  applySiteColorScheme,
} from "@haxtheweb/haxcms-elements/lib/core/haxcms-site-store.js";
import { READING_DEFAULTS } from "@haxtheweb/haxcms-elements/lib/core/utils/HAXCMSReadingSettingsMixin.js";
import { clearPreference } from "@haxtheweb/utils/lib/user-preferences.js";
import "../clean-one.js";

// drawn (the fixture's site may have no name yet, so not by its size)
const shown = (el) =>
  getComputedStyle(el).display !== "none" &&
  el.getBoundingClientRect().width > 0;
// text colour against the first opaque background behind it (the top bar
// is see-through, so that is the page behind it)
const rgb = (c) => {
  const m = c.match(/[\d.]+/g).map(Number);
  return { r: m[0], g: m[1], b: m[2], a: m.length > 3 ? m[3] : 1 };
};
const lum = ({ r, g, b }) => {
  const f = (v) => {
    v /= 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
};
function contrast(textEl) {
  const fg = rgb(getComputedStyle(textEl).color);
  let node = textEl;
  let bg = { r: 255, g: 255, b: 255 };
  while (node && node.nodeType === 1) {
    const c = rgb(getComputedStyle(node).backgroundColor);
    if (c.a > 0.5) {
      bg = c;
      break;
    }
    node = node.parentElement || (node.getRootNode && node.getRootNode().host);
  }
  const a = lum(fg),
    b = lum(bg);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}
const link = (title) => title.shadowRoot && title.shadowRoot.querySelector("a");
const inPlace = (title) =>
  title.shadowRoot && title.shadowRoot.querySelector("haxcms-in-place");

describe("clean-one site title", () => {
  let saved;
  before(() => {
    saved = { jwt: store.jwt, appSettings: store.appSettings };
  });
  afterEach(async () => {
    store.jwt = saved.jwt;
    store.appSettings = saved.appSettings;
    await setViewport({ width: 800, height: 600 });
  });

  it("shows the site title in the top bar as a link home", async () => {
    await setViewport({ width: 1280, height: 800 });
    const el = await fixture(html`<clean-one></clean-one>`);
    const title = el.shadowRoot.querySelector(".site-header site-title");
    expect(title, "a site title in the top bar").to.exist;
    await title.updateComplete;
    await waitUntil(() => link(title), "title drawn");
    title.siteTitle = "My site";
    await title.updateComplete;
    expect(shown(title)).to.equal(true);
    expect(link(title).textContent.trim()).to.equal("My site");
    expect(link(title).getAttribute("href")).to.equal(store.homeLink || "/");
    expect(link(title).querySelector("[data-in-place-text]")).to.exist;
    // the phone copy stays out of the way (and out of the reading order)
    const phone = el.shadowRoot.querySelector(".page-site-title");
    expect(getComputedStyle(phone).display).to.equal("none");
  });

  it("leads the page on a phone, where the top bar is hidden", async () => {
    await setViewport({ width: 390, height: 800 });
    const el = await fixture(html`<clean-one></clean-one>`);
    const phone = el.shadowRoot.querySelector("main site-title");
    await waitUntil(() => link(phone), "title drawn");
    phone.siteTitle = "My site";
    await waitUntil(() => shown(phone), "title shown");
    const bar = el.shadowRoot.querySelector(".site-header");
    expect(getComputedStyle(bar).display).to.equal("none");
    expect(link(phone).getAttribute("href")).to.equal(store.homeLink || "/");
    // above the page's own title
    const pageTitle = el.shadowRoot.querySelector("site-active-title");
    expect(
      phone.compareDocumentPosition(pageTitle) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).to.not.equal(0);
  });

  it("can be renamed in place when logged in, and not by a visitor", async () => {
    await setViewport({ width: 1280, height: 800 });
    store.appSettings = {};
    store.jwt = null;
    const el = await fixture(html`<clean-one></clean-one>`);
    const title = el.shadowRoot.querySelector(".site-header site-title");
    await waitUntil(() => inPlace(title), "title drawn");
    expect(inPlace(title).getAttribute("address")).to.equal("site:title");
    expect(inPlace(title).available).to.equal(false);
    store.jwt = "test-jwt";
    await waitUntil(() => inPlace(title).available, "editable in place", {
      timeout: 3000,
    });
  });

  it("keeps AA contrast for every page colour, site light or dark, wide and on a phone", async function () {
    this.timeout(60000);
    const stop = autorun(() => applySiteColorScheme(store.darkMode));
    const savedDark = store.darkMode;
    const forget = () =>
      Object.keys(READING_DEFAULTS).forEach((k) =>
        clearPreference(`reading.${k}`),
      );
    const problems = [];
    try {
      for (const width of [1280, 390]) {
        await setViewport({ width, height: 800 });
        const el = await fixture(
          html`<clean-one class="haxcms-theme-element"
            ><p>Reading text.</p></clean-one
          >`,
        );
        const titles = [...el.shadowRoot.querySelectorAll("site-title")];
        await waitUntil(() => titles.every((t) => link(t)), "titles drawn");
        titles.forEach((t) => {
          t.siteTitle = "My site";
        });
        await Promise.all(titles.map((t) => t.updateComplete));
        const title = titles.find((t) => shown(t));
        expect(title, `a site title shows at ${width}px`).to.exist;
        await emulateMedia({ colorScheme: "light", reducedMotion: "reduce" });
        for (const site of ["light", "dark"]) {
          for (const page of ["light", "paper", "sepia", "dark"]) {
            forget();
            store.darkMode = site === "dark";
            el.setReadingSetting("page", page);
            await waitUntil(
              () => el.darkMode === undefined || el.darkMode === store.darkMode,
              "theme follows dark mode",
            );
            await el.updateComplete;
            // the page colour reaches the title's surroundings
            const scheme = page === "dark" ? "dark" : "light";
            await waitUntil(
              () => getComputedStyle(title).colorScheme.includes(scheme),
              `the title takes the ${page} page`,
            );
            // measured once the colours are at rest
            const span = title.shadowRoot.querySelector(".site-name");
            await waitUntil(() => contrast(span) >= 4.5, "", {
              timeout: 2000,
            }).catch(() => {
              problems.push(
                `[${width}px, site ${site}, page ${page}] ${contrast(span).toFixed(2)}:1`,
              );
            });
          }
        }
      }
    } finally {
      forget();
      store.darkMode = savedDark;
      stop();
      globalThis.document.body.classList.remove("dark-mode", "light-mode");
      await emulateMedia({
        colorScheme: "light",
        reducedMotion: "no-preference",
      });
    }
    expect(problems, problems.join("\n")).to.deep.equal([]);
  });
});
