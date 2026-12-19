/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { LitElement } from "lit";
import { RichTextEditorPromptButtonBehaviors } from "./rich-text-editor-prompt-button.js";

/**
 * Languages offered first; any BCP 47 code an author's content already
 * carries is added to the list when it is edited. Names come from the
 * browser (Intl.DisplayNames) in the author's own language, so the list
 * needs no translation.
 */
const LANGUAGES = [
  "ar",
  "bn",
  "cs",
  "da",
  "de",
  "el",
  "en",
  "es",
  "fa",
  "fi",
  "fr",
  "he",
  "hi",
  "hu",
  "id",
  "it",
  "ja",
  "ko",
  "la",
  "nl",
  "no",
  "pl",
  "pt",
  "ro",
  "ru",
  "sv",
  "sw",
  "th",
  "tr",
  "uk",
  "ur",
  "vi",
  "zh",
];

/**
 * names a language code in the author's language, or gives the code back
 */
function languageName(code) {
  try {
    const locale =
      (globalThis.document && globalThis.document.documentElement.lang) ||
      (globalThis.navigator && globalThis.navigator.language) ||
      "en";
    const name = new Intl.DisplayNames([locale], { type: "language" }).of(code);
    return name && name !== code ? `${name} (${code})` : code;
  } catch {
    return code;
  }
}

/**
 * `rich-text-editor-language`
 * marks the selected text as written in another language: wraps it in a
 * span with a lang attribute, so screen readers switch voice and the page
 * meets WCAG 3.1.2 Language of Parts. Choosing no language removes the mark.
 *
 * @customElement
 * @extends RichTextEditorPromptButtonBehaviors
 * @extends LitElement
 * @element rich-text-editor-language
 */
class RichTextEditorLanguage extends RichTextEditorPromptButtonBehaviors(
  LitElement,
) {
  static get tag() {
    return "rich-text-editor-language";
  }

  render() {
    return super.render();
  }

  constructor() {
    super();
    this.icon = "icons:translate";
    this.label = "Language";
    this.fieldLabel = "Language of the selected text";
    this.noLanguageLabel = "Not set (same as the page)";
    // no tag click binding: plain spans belong to other buttons
    this.tagsList = "";
    this.toggles = true;
    this.value = { lang: "" };
    this.fields = this._languageFields("");
  }

  /**
   * the prompt's one field: a list of languages, the current one included
   */
  _languageFields(current) {
    const codes = [...LANGUAGES];
    if (current && !codes.includes(current)) codes.unshift(current);
    const options = { "": this.noLanguageLabel };
    codes.forEach((code) => {
      options[code] = languageName(code);
    });
    return [
      {
        property: "lang",
        title: this.fieldLabel,
        inputMethod: "select",
        options,
      },
    ];
  }

  /**
   * the span already marking a language inside the selection, if there is
   * exactly one, otherwise the selection itself
   */
  get targetedNode() {
    const marked = this.__highlight.querySelectorAll("span[lang]");
    return marked.length === 1 ? marked[0] : this.__highlight;
  }

  getValue() {
    const node = this.targetedNode;
    const lang =
      node && node !== this.__highlight ? node.getAttribute("lang") || "" : "";
    this.fields = this._languageFields(lang);
    return { lang };
  }

  setToggled() {
    this.toggled = !!(this.value && this.value.lang);
  }

  /**
   * wraps, re-marks or unwraps the selection; done in the DOM directly
   * (not execCommand) so it behaves the same in every engine
   */
  updateSelection() {
    const lang = this.getPropValue("lang");
    const node = this.targetedNode;
    // only well-formed BCP 47 tags reach the page
    const valid = lang && /^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8})*$/.test(lang);
    if (node !== this.__highlight) {
      if (valid) {
        node.setAttribute("lang", lang);
      } else {
        while (node.firstChild)
          node.parentNode.insertBefore(node.firstChild, node);
        node.remove();
      }
      return;
    }
    if (!valid) return;
    const span = globalThis.document.createElement("span");
    span.setAttribute("lang", lang);
    while (this.__highlight.firstChild) {
      span.appendChild(this.__highlight.firstChild);
    }
    this.__highlight.appendChild(span);
  }
}

globalThis.customElements.define(
  RichTextEditorLanguage.tag,
  RichTextEditorLanguage,
);
export { RichTextEditorLanguage };
