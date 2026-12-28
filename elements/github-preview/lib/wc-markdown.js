/**
 * Copyright 2021 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { markdownToHTML } from "@haxtheweb/utils/lib/markdown.js";
import { sanitizeHTMLString } from "@haxtheweb/utils/lib/sanitize.js";
import { replaceLazyRun } from "@haxtheweb/utils/lib/safe-html.js";

export class WCMarkdown extends HTMLElement {
  static get observedAttributes() {
    return ["src"];
  }

  attributeChangedCallback(name, oldValue, newValue) {
    if (oldValue !== newValue) {
      this[name] = newValue;
    }
  }

  get src() {
    return this.getAttribute("src");
  }
  set src(value) {
    this.setAttribute("src", value);
    this.setSrc(value);
  }

  get value() {
    return this.__value;
  }
  set value(value) {
    this.__value = value;
    this.setValue();
  }

  constructor() {
    super();
    this.__value = "";
  }

  async connectedCallback() {
    this.style.display = "block";

    await this.renderSlotMD();
  }

  async renderSlotMD() {
    const scriptTag = this.getElementsByTagName("script")[0];

    if (scriptTag) {
      if (scriptTag.getAttribute("type") === "wc-content") {
        let content = WCMarkdown.dedentText(scriptTag.innerHTML);
        content = replaceLazyRun(content, [/&lt;(?=\/?script)/, "&gt;"], {
          replacement: (inner) => `<${inner}>`,
        });
        this.value = content;
      }
    } else {
      if (this.textContent) {
        this.__value = this.textContent;
        await this.setValue();
      }
    }
  }

  async setSrc(src) {
    this.__value = await this.fetchSrc(src);
    await this.setValue();
  }

  async fetchSrc(src) {
    const response = await fetch(src);
    return response.text();
  }

  async setValue() {
    let contents = this.__value;
    contents = WCMarkdown.prepare(contents);
    contents = await WCMarkdown.toHtml(contents);
    // security: sanitize markdown HTML before innerHTML assignment (prevents stored XSS)
    this.innerHTML = sanitizeHTMLString(contents);
  }

  // security: do not un-escape HTML entities for untrusted remote markdown (re-activates escaped markup)
  static prepare(markdown) {
    return markdown;
  }

  static async toHtml(markdown) {
    return await markdownToHTML(markdown);
  }
  /**
   * De-dents the code by getting the padding from the first line,
   * then removes the same indent amount padding from the rest of the lines
   *
   * @param {string} text - the text to dedent
   * @returns {string} the dedented text
   */
  static dedentText(text) {
    const lines = text.split("\n");

    // remove the first line if it is an empty line
    if (lines[0] === "") lines.splice(0, 1);

    const initline = lines[0];
    let fwdPad = 0;
    const usingTabs = initline[0] === "\t";
    const checkChar = usingTabs ? "\t" : " ";

    while (true) {
      if (initline[fwdPad] === checkChar) {
        fwdPad += 1;
      } else {
        break;
      }
    }

    const fixedLines = [];

    for (const line of lines) {
      let fixedLine = line;
      for (let i = 0; i < fwdPad; i++) {
        if (fixedLine[0] === checkChar) {
          fixedLine = fixedLine.substring(1);
        } else {
          break;
        }
      }
      fixedLines.push(fixedLine);
    }

    if (fixedLines[fixedLines.length - 1] === "")
      fixedLines.splice(fixedLines.length - 1, 1);

    return fixedLines.join("\n");
  }
}

globalThis.customElements.define("wc-markdown", WCMarkdown);
