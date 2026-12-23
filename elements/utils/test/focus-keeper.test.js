import { expect, fixture, html, waitUntil } from "@open-wc/testing";
import { sendKeys } from "@web/test-runner-commands";
import { keepFocus, deepActiveElement } from "../lib/focus-keeper.js";

// Focus keeper: a control that goes away hands focus to what is left near it
// (haxtheweb/issues#3559 S16)
describe("focus keeper", () => {
  let release;
  afterEach(() => {
    if (release) {
      release();
    }
    release = null;
  });

  const back = (test) =>
    waitUntil(test, "focus did not come back", { timeout: 4000 });

  it("goes to the control that replaced the one pressed", async () => {
    release = keepFocus();
    const el = await fixture(
      html`<section>
        <h2>Files</h2>
        <ul>
          <li><button data-id="a">Rename</button></li>
          <li><button data-id="b">Rename</button></li>
        </ul>
      </section>`,
    );
    const button = el.querySelector("[data-id=b]");
    button.focus();
    button.addEventListener("click", () => {
      // the list is drawn again from the server's answer
      const list = el.querySelector("ul");
      const copy = list.cloneNode(true);
      list.replaceWith(copy);
    });
    await sendKeys({ press: "Enter" });
    await back(
      () => deepActiveElement() === el.querySelector("ul [data-id=b]"),
    );
  });

  it("waits for a control that is only busy", async () => {
    release = keepFocus();
    const el = await fixture(
      html`<div>
        <button id="first">First</button><button id="save">Save</button>
      </div>`,
    );
    const save = el.querySelector("#save");
    save.addEventListener("click", () => {
      save.disabled = true;
      save.blur();
      setTimeout(() => {
        save.disabled = false;
      }, 300);
    });
    save.focus();
    await sendKeys({ press: "Enter" });
    await back(() => deepActiveElement() === save && !save.disabled);
  });

  it("goes to the heading of what is left when nothing replaced it", async () => {
    release = keepFocus();
    const el = await fixture(
      html`<section>
        <h2>Trash</h2>
        <div><button>Restore</button></div>
      </section>`,
    );
    const button = el.querySelector("button");
    button.addEventListener("click", () => button.parentNode.remove());
    button.focus();
    await sendKeys({ press: "Enter" });
    await back(() => deepActiveElement() === el.querySelector("h2"));
  });

  it("goes back to the screen a confirm was asked from", async () => {
    release = keepFocus();
    const el = await fixture(
      html`<section>
        <h2>Structure</h2>
        <button id="ask">Save</button>
      </section>`,
    );
    const ask = el.querySelector("#ask");
    const confirm = document.createElement("div");
    confirm.innerHTML = "<button id='yes'>Yes</button>";
    ask.addEventListener("click", () => {
      document.body.appendChild(confirm);
      confirm.firstChild.focus();
    });
    confirm.firstChild.addEventListener("click", () => {
      confirm.remove();
      ask.disabled = true;
    });
    ask.focus();
    await sendKeys({ press: "Enter" });
    await sendKeys({ press: "Enter" });
    await back(() => deepActiveElement() === el.querySelector("h2"));
  });

  it("uses the page's fallback when nothing near is left", async () => {
    const el = await fixture(
      html`<div>
        <button id="edit">Edit</button>
        <main><button id="gone">Remove</button></main>
      </div>`,
    );
    const edit = el.querySelector("#edit");
    release = keepFocus(() => edit);
    const gone = el.querySelector("#gone");
    gone.addEventListener("click", () => gone.remove());
    gone.focus();
    await sendKeys({ press: "Enter" });
    await back(() => deepActiveElement() === edit);
  });

  it("leaves focus a screen placed itself, and never takes it from nothing", async () => {
    release = keepFocus();
    const el = await fixture(
      html`<div><button id="a">A</button><button id="b">B</button></div>`,
    );
    const a = el.querySelector("#a");
    const b = el.querySelector("#b");
    a.addEventListener("click", () => {
      a.remove();
      b.focus();
    });
    a.focus();
    await sendKeys({ press: "Enter" });
    const keeper = globalThis.HAXFocusKeeper;
    keeper._check();
    expect(deepActiveElement()).to.equal(b);
    expect(keeper.record.el).to.equal(b);
    // a click on empty space: focus is meant to be nowhere
    b.blur();
    globalThis.dispatchEvent(new PointerEvent("pointerdown"));
    expect(keeper.timer).to.equal(null);
    expect(document.activeElement).to.equal(document.body);
  });

  it("leaves alone a control that code focused and then let go", async () => {
    release = keepFocus();
    const el = await fixture(
      html`<div><button id="a">A</button><input id="b" /></div>`,
    );
    const a = el.querySelector("#a");
    const b = el.querySelector("#b");
    a.focus();
    await sendKeys({ press: "Shift" });
    const keeper = globalThis.HAXFocusKeeper;
    // Shift did nothing to the button it was pressed on either
    a.blur();
    await Promise.resolve();
    expect(keeper.timer).to.equal(null);
    a.focus();
    await sendKeys({ press: "Shift" });
    b.focus();
    keeper._check();
    expect(keeper.record.el).to.equal(b);
    b.blur();
    await Promise.resolve();
    expect(keeper.timer).to.equal(null);
    expect(document.activeElement).to.equal(document.body);
  });

  it("still brings back a control nobody pressed when it is moved", async () => {
    release = keepFocus();
    const el = await fixture(
      html`<div>
        <button id="a">A</button>
        <p><button id="b">B</button></p>
      </div>`,
    );
    const a = el.querySelector("#a");
    const b = el.querySelector("#b");
    a.focus();
    await sendKeys({ press: "Shift" });
    const keeper = globalThis.HAXFocusKeeper;
    b.focus();
    keeper._check();
    el.prepend(b.parentNode);
    await back(() => deepActiveElement() === b);
  });
});
