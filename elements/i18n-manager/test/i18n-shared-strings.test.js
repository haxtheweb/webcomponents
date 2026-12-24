import { expect, fixture, html, waitUntil } from "@open-wc/testing";
import { LitElement } from "lit";
import { I18NManager } from "../i18n-manager.js";
import { I18NMixin, I18NManagerStore } from "../lib/I18NMixin.js";

// the shape scripts/generate-translation-manifest.js writes
const MANIFEST = {
  _meta: { languagesSupported: ["en", "fr", "nb", "tl"] },
  aliases: { nn: "nb", fil: "tl" },
  languageSets: [["en", "fr", "nb", "tl"]],
  manifest: { "own-theme": 0, shared: 0 },
};
const FILES = {
  "own-theme.en.json": { next: "Next", title: "Title" },
  "shared.en.json": { size: "Text size", title: "Blocks" },
  "own-theme.fr.json": { next: "Suivant", title: "Titre" },
  "shared.fr.json": {
    size: "Taille du texte",
    title: "Blocs",
    next: "Autre",
  },
  "own-theme.nb.json": { next: "Neste" },
  "shared.nb.json": { size: "Tekststørrelse" },
};

class SharedStringsThing extends I18NMixin(LitElement) {
  constructor() {
    super();
    this.t = { size: "Text size", next: "Next", title: "Title" };
    this.registerLocalization({
      context: this,
      namespace: "own-theme",
      localesPath: "/own",
    });
  }
  firstUpdated() {
    this.registerLocalization({
      context: this,
      namespace: "shared",
      localesPath: "/shared",
      keys: ["size"],
    });
  }
}
customElements.define("shared-strings-thing", SharedStringsThing);

describe("i18n-manager: shared strings and language matching", () => {
  const store = I18NManagerStore;
  let realFetch;
  let kept;
  let asked;

  beforeEach(() => {
    kept = {
      lang: store.lang,
      manifest: store.translationManifest,
      aliases: store.languageAliases,
      languages: store.translatedLanguages,
      loaded: store.manifestLoaded,
      targets: store.fetchTargets,
    };
    store.manifestLoaded = false;
    store.fetchTargets = {};
    asked = [];
    realFetch = globalThis.fetch;
    globalThis.fetch = async (url) => {
      const name = String(url).split("/").pop();
      asked.push(name);
      const body =
        name === "translation-manifest.json" ? MANIFEST : FILES[name];
      return { ok: !!body, json: async () => body };
    };
  });
  afterEach(() => {
    globalThis.fetch = realFetch;
    store.lang = "en";
    store.lang = kept.lang;
    store.translationManifest = kept.manifest;
    store.languageAliases = kept.aliases;
    store.translatedLanguages = kept.languages;
    store.manifestLoaded = kept.loaded;
    store.fetchTargets = kept.targets;
  });

  it("translates the named keys from the second namespace, and only those", async () => {
    const el = await fixture(
      html`<shared-strings-thing></shared-strings-thing>`,
    );
    store.lang = "fr";
    await waitUntil(() => el.t.size === "Taille du texte", "shared word");
    // the element's own words win over the same names in the shared file
    expect(el.t.next).to.equal("Suivant");
    expect(el.t.title).to.equal("Titre");
    store.lang = "en";
    await waitUntil(() => el.t.size === "Text size", "back to English");
    expect(el.t.next).to.equal("Next");
  });

  it("registers both again when the element is moved", async () => {
    const el = await fixture(
      html`<shared-strings-thing></shared-strings-thing>`,
    );
    const mine = () =>
      store.elements.filter((e) => e.context === el).map((e) => e.namespace);
    expect(mine()).to.deep.equal(["own-theme", "shared"]);
    const parent = el.parentNode;
    el.remove();
    expect(mine()).to.deep.equal([]);
    parent.appendChild(el);
    expect(mine()).to.deep.equal(["own-theme", "shared"]);
  });

  it("reads another code's files for a language that shares them", async () => {
    const el = await fixture(
      html`<shared-strings-thing></shared-strings-thing>`,
    );
    store.lang = "nn-NO";
    await waitUntil(() => el.t.next === "Neste", "Nynorsk reads Bokmål");
    expect(el.t.size).to.equal("Tekststørrelse");
    expect(asked).to.include("own-theme.nb.json");
    expect(asked.some((name) => name.includes(".nn"))).to.equal(false);
  });

  it("matches the first language it has, in the order given", async () => {
    expect(await store.matchLanguage(["en-US", "fr"])).to.equal("en-US");
    // English first: nothing to fetch
    expect(asked).to.deep.equal([]);
    expect(await store.matchLanguage(["xx", "fil-PH", "fr"])).to.equal(
      "fil-PH",
    );
    expect(await store.matchLanguage(["fr-CA"])).to.equal("fr-CA");
    expect(await store.matchLanguage(["xx"])).to.equal("en");
    expect(await store.matchLanguage([])).to.equal("en");
  });

  it("asks for the manifest once, and everyone waits for it", async () => {
    const manager = new I18NManager();
    const found = await Promise.all([
      manager.matchLanguage(["fr"]),
      manager.matchLanguage(["nn"]),
    ]);
    expect(found).to.deep.equal(["fr", "nn"]);
    expect(
      asked.filter((name) => name === "translation-manifest.json").length,
    ).to.equal(1);
  });
});
