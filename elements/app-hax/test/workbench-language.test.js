import { expect } from "@open-wc/testing";
import {
  clearPreference,
  writePreference,
} from "@haxtheweb/utils/lib/user-preferences.js";
import {
  WORKBENCH_LANGUAGE_KEY,
  applyWorkbenchLanguage,
  workbenchLanguageSet,
} from "../lib/v2/workbench-language.js";

describe("workbench language", () => {
  const root = globalThis.document.documentElement;
  const real = Object.getOwnPropertyDescriptor(
    globalThis.navigator,
    "languages",
  );
  const browser = (languages) =>
    Object.defineProperty(globalThis.navigator, "languages", {
      configurable: true,
      get: () => languages,
    });
  let before;

  beforeEach(() => {
    before = [root.getAttribute("lang"), root.getAttribute("dir")];
    clearPreference(WORKBENCH_LANGUAGE_KEY);
    root.lang = "en";
    root.removeAttribute("dir");
  });
  afterEach(() => {
    clearPreference(WORKBENCH_LANGUAGE_KEY);
    if (real) {
      Object.defineProperty(globalThis.navigator, "languages", real);
    } else {
      delete globalThis.navigator.languages;
    }
    ["lang", "dir"].forEach((name, i) =>
      before[i] === null
        ? root.removeAttribute(name)
        : root.setAttribute(name, before[i]),
    );
  });

  it("follows the browser when nothing is picked", async () => {
    browser(["fr-CA", "en"]);
    expect(await applyWorkbenchLanguage()).to.equal("fr-CA");
    expect(root.lang).to.equal("fr-CA");
  });

  it("says when the page is in its language", async () => {
    browser(["fr"]);
    applyWorkbenchLanguage();
    await workbenchLanguageSet();
    expect(root.lang).to.equal("fr");
  });

  it("skips a browser language HAX is not translated into", async () => {
    browser(["tlh", "de"]);
    expect(await applyWorkbenchLanguage()).to.equal("de");
  });

  it("leaves an English page alone for an English browser", async () => {
    browser(["en-US", "fr"]);
    expect(await applyWorkbenchLanguage()).to.equal("en");
    expect(root.hasAttribute("dir")).to.equal(false);
  });

  it("uses the picked language over the browser's, and goes back when cleared", async () => {
    browser(["fr"]);
    writePreference(WORKBENCH_LANGUAGE_KEY, "ja");
    expect(await applyWorkbenchLanguage()).to.equal("ja");
    writePreference(WORKBENCH_LANGUAGE_KEY, "en");
    expect(await applyWorkbenchLanguage()).to.equal("en");
    clearPreference(WORKBENCH_LANGUAGE_KEY);
    expect(await applyWorkbenchLanguage()).to.equal("fr");
  });

  it("reads right to left for a language that does", async () => {
    writePreference(WORKBENCH_LANGUAGE_KEY, "ar");
    await applyWorkbenchLanguage();
    expect(root.dir).to.equal("rtl");
    writePreference(WORKBENCH_LANGUAGE_KEY, "es");
    await applyWorkbenchLanguage();
    expect(root.dir).to.equal("ltr");
  });
});
