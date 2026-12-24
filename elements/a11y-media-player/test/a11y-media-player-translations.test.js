import { fixture, expect, html, waitUntil } from "@open-wc/testing";
import { installOfflineYouTubeStubs } from "./offline-stubs.js";
import "../a11y-media-player.js";

// keep every youtube / thumbnail request off the real network (see helper)
installOfflineYouTubeStubs();

const json = async (url) => (await fetch(url)).json();
const localeUrl = (lang) =>
  new URL(`../locales/a11y-media-player.${lang}.json`, import.meta.url).href;

/**
 * The controls name themselves from these strings alone, so a blank one is a
 * button with no name for screen reader users.
 */
describe("a11y-media-player translations", () => {
  let lang;
  beforeEach(() => {
    lang = globalThis.document.documentElement.getAttribute("lang");
  });
  afterEach(() => {
    if (lang === null) {
      globalThis.document.documentElement.removeAttribute("lang");
    } else {
      globalThis.document.documentElement.setAttribute("lang", lang);
    }
  });

  it("has no blank label in any language it ships", async () => {
    const manifest = await json(
      new URL(
        "../../i18n-manager/lib/translation-manifest.json",
        import.meta.url,
      ).href,
    );
    const languages =
      manifest.languageSets[manifest.manifest["a11y-media-player"]];
    expect(languages.length).to.be.above(90);
    const blank = [];
    await Promise.all(
      languages.map(async (code) => {
        const strings = await json(localeUrl(code));
        Object.keys(strings).forEach((key) => {
          if (!String(strings[key]).trim()) blank.push(`${code}.${key}`);
        });
      }),
    );
    expect(blank).to.deep.equal([]);
  });

  it("names its controls in the page's language", async () => {
    globalThis.document.documentElement.setAttribute("lang", "da");
    const danish = await json(localeUrl("da"));
    const el = await fixture(
      html`<a11y-media-player media-title="Lecture"
        ><video></video
      ></a11y-media-player>`,
    );
    await waitUntil(
      () => el.t.playLabel === danish.playLabel,
      "Danish strings load",
    );
    await el.updateComplete;
    const names = [...el.shadowRoot.querySelectorAll("a11y-media-button")].map(
      (button) => button.label,
    );
    expect(names.length).to.be.above(0);
    names.forEach((name) => expect(name).to.be.a("string").that.is.not.empty);
    expect(names).to.include(danish.rewindLabel);
  });
});
