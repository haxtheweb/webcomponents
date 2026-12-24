import { fixture, expect, html, waitUntil } from "@open-wc/testing";
import { sendKeys } from "@web/test-runner-commands";
import { focusFirstBlock, hasCaret } from "../lib/core/utils/EditorFocus.js";

describe("focusFirstBlock (WCAG 2.4.3)", () => {
  let page, body, text;
  const lost = () =>
    globalThis.document.activeElement === globalThis.document.body;
  beforeEach(async () => {
    page = await fixture(
      html`<div>
        <div id="body">
          <hr />
          <p contenteditable="true">Words</p>
        </div>
        <button>Elsewhere</button>
      </div>`,
    );
    body = page.querySelector("#body");
    text = page.querySelector("p");
  });

  it("waits for an editor that is still inert", async () => {
    body.inert = true;
    let tries = 0;
    const done = focusFirstBlock(() => {
      tries++;
      return body;
    }, lost);
    await waitUntil(() => tries > 2, "it keeps trying");
    expect(lost(), "nothing can take focus yet").to.equal(true);
    body.inert = false;
    expect(await done).to.equal(true);
    expect(globalThis.document.activeElement).to.equal(text);
  });

  it("puts focus back when the editor drops it", async () => {
    const done = focusFirstBlock(() => body, lost);
    await waitUntil(() => !lost(), "no focus to drop");
    text.blur();
    expect(await done).to.equal(true);
    expect(globalThis.document.activeElement).to.equal(text);
  });

  it("leaves someone who has gone elsewhere alone", async () => {
    body.inert = true;
    const done = focusFirstBlock(() => body, lost);
    const button = page.querySelector("button");
    button.focus();
    body.inert = false;
    expect(await done).to.equal(false);
    expect(globalThis.document.activeElement).to.equal(button);
  });

  it("gives the editing area a caret when it only has focus", async () => {
    body.setAttribute("contenteditable", "true");
    body.focus();
    globalThis.getSelection().removeAllRanges();
    expect(hasCaret(body)).to.equal(false);
    expect(
      await focusFirstBlock(
        () => body,
        () => !hasCaret(body),
      ),
    ).to.equal(true);
    expect(hasCaret(text)).to.equal(true);
    await sendKeys({ type: "X" });
    expect(text.textContent).to.equal("XWords");
  });

  it("gives up in the end", async () => {
    expect(await focusFirstBlock(() => null, lost, { limit: 150 })).to.equal(
      false,
    );
  });
});
