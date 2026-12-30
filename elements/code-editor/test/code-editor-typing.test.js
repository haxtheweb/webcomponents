import { expect, fixture, html, waitUntil } from "@open-wc/testing";
import { sendKeys } from "@web/test-runner-commands";
import { LitElement } from "lit";
import "../code-editor.js";

// a screen that keeps what is typed and hands it back, as Lit screens do
class CodeEditorTypingHost extends LitElement {
  static get properties() {
    return { code: { type: String } };
  }
  constructor() {
    super();
    this.code = "";
    this.heard = [];
  }
  render() {
    return html`<code-editor
      language="css"
      .editorValue="${this.code}"
      @value-changed="${(e) => {
        this.heard.push(e.detail.value);
        this.code = e.detail.value;
      }}"
    ></code-editor>`;
  }
}
globalThis.customElements.define(
  "code-editor-typing-host",
  CodeEditorTypingHost,
);

const open = async () => {
  const host = await fixture(
    html`<code-editor-typing-host></code-editor-typing-host>`,
  );
  const editor = host.shadowRoot.querySelector("code-editor");
  await editor.updateComplete;
  return {
    host,
    editor,
    monaco: editor.shadowRoot.querySelector("#codeeditor"),
  };
};

describe("code-editor: a screen that hands the value back (haxtheweb/issues#3596)", () => {
  it("never puts an older value over what was typed since", async () => {
    const { host, editor, monaco } = await open();
    const typed = (value) =>
      monaco.dispatchEvent(new CustomEvent("value-changed", { detail: value }));
    const pushed = [];
    const { monacoValueChanged } = monaco;
    monaco.monacoValueChanged = (value) => pushed.push(value);
    typed("a");
    await editor.updateComplete;
    // more keys arrive before the screen has drawn the first
    typed("ab");
    await host.updateComplete;
    typed("abc");
    await editor.updateComplete;
    await host.updateComplete;
    await editor.updateComplete;
    await monaco.updateComplete;
    expect(pushed).to.deep.equal([]);
    expect(editor.value).to.equal("abc");
    // a value the screen comes up with itself still goes in
    host.code = "from elsewhere";
    await host.updateComplete;
    await editor.updateComplete;
    await monaco.updateComplete;
    expect(pushed).to.deep.equal(["from elsewhere"]);
    monaco.monacoValueChanged = monacoValueChanged;
  });

  it("keeps every key of fast typing", async function () {
    this.timeout(20000);
    const { host, monaco } = await open();
    const area = () =>
      monaco.iframe &&
      monaco.iframe.contentDocument &&
      monaco.iframe.contentDocument.querySelector("textarea.inputarea");
    try {
      await waitUntil(area, "", { timeout: 8000 });
    } catch {
      // Monaco comes from node_modules, which the test server does not always serve
      this.skip();
    }
    area().focus();
    await sendKeys({ type: "color red and some more words typed quickly" });
    await waitUntil(
      () => host.code === "color red and some more words typed quickly",
      `the screen has "${host.code}"`,
      { timeout: 4000 },
    );
  });
});
