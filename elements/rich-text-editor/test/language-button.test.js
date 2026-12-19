import { fixture, expect, html } from "@open-wc/testing";
import "../rich-text-editor.js";
import "../lib/buttons/rich-text-editor-language.js";

/**
 * The language button wraps, re-marks and unwraps the selection directly in
 * the DOM; these tests stand a plain element in for the highlight so they
 * check that logic without a live selection.
 */
describe("rich-text-editor-language", () => {
  let button;
  let highlight;

  beforeEach(async () => {
    button = await fixture(
      html`<rich-text-editor-language></rich-text-editor-language>`,
    );
    highlight = globalThis.document.createElement("span");
    highlight.innerHTML = "bonjour <b>tout</b> le monde";
    button.__highlight = highlight;
  });

  it("offers a language list with a way to clear it, and binds no tag", () => {
    expect(button.tagsList).to.equal("");
    expect(button.fields.length).to.equal(1);
    expect(button.fields[0].property).to.equal("lang");
    expect(button.fields[0].inputMethod).to.equal("select");
    expect(Object.keys(button.fields[0].options)).to.include("");
    expect(Object.keys(button.fields[0].options)).to.include("fr");
  });

  it("wraps the selection in a span carrying the chosen language", () => {
    button.value = { lang: "fr" };
    button.updateSelection();
    const span = highlight.querySelector("span[lang]");
    expect(span).to.exist;
    expect(span.getAttribute("lang")).to.equal("fr");
    // the selection keeps its own markup inside the new span
    expect(span.querySelector("b").textContent).to.equal("tout");
  });

  it("re-marks a span that already carries a language", () => {
    highlight.innerHTML = '<span lang="fr">bonjour</span>';
    expect(button.getValue().lang).to.equal("fr");
    button.value = { lang: "de" };
    button.updateSelection();
    expect(highlight.querySelectorAll("span[lang]").length).to.equal(1);
    expect(highlight.querySelector("span[lang]").getAttribute("lang")).to.equal(
      "de",
    );
  });

  it("removes the mark when no language is chosen, keeping the text", () => {
    highlight.innerHTML = '<span lang="fr">bonjour</span>';
    button.value = { lang: "" };
    button.updateSelection();
    expect(highlight.querySelector("span[lang]")).to.equal(null);
    expect(highlight.textContent).to.equal("bonjour");
  });

  it("keeps a code it doesn't list when the content already uses it", () => {
    highlight.innerHTML = '<span lang="gd">madainn mhath</span>';
    button.getValue();
    expect(Object.keys(button.fields[0].options)).to.include("gd");
  });

  it("never writes a malformed language code", () => {
    button.value = { lang: 'x" onclick="alert(1)' };
    button.updateSelection();
    expect(highlight.querySelector("span[lang]")).to.equal(null);
  });
});
