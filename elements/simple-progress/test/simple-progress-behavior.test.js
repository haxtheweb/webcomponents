import { fixture, expect, html } from "@open-wc/testing";
import { SimpleProgress } from "../simple-progress.js";

const flush = (ms = 20) => new Promise((r) => setTimeout(r, ms));

describe("simple-progress behavior", () => {
  it("exposes the expected static tag", () => {
    expect(SimpleProgress.tag).to.equal("simple-progress");
  });

  it("renders the bar and its styles into the shadow root", async () => {
    const el = await fixture(html`<simple-progress></simple-progress>`);
    expect(el.shadowRoot.querySelector("#primaryProgress")).to.exist;
    expect(el.shadowRoot.querySelector("style")).to.exist;
    expect(el.shadowRoot.textContent.includes("indeterminate-bar")).to.equal(
      true,
    );
  });

  it("defaults to enabled", async () => {
    const el = await fixture(html`<simple-progress></simple-progress>`);
    expect(el.disabled).to.equal(false);
    expect(el.hasAttribute("disabled")).to.equal(false);
  });

  it("toggles the disabled attribute from the property", async () => {
    const el = await fixture(html`<simple-progress></simple-progress>`);
    el.disabled = true;
    expect(el.hasAttribute("disabled")).to.equal(true);
    expect(el.disabled).to.equal(true);
    el.disabled = false;
    expect(el.hasAttribute("disabled")).to.equal(false);
    expect(el.disabled).to.equal(false);
  });

  it("adds the finished class when disabled and an animation iterates", async () => {
    const el = globalThis.document.createElement("simple-progress");
    const progress = el.shadowRoot.querySelector("#primaryProgress");
    expect(progress.classList.contains("finished")).to.equal(false);
    el.setAttribute("disabled", "");
    // attributeChangedCallback listens for the next animationiteration once
    progress.dispatchEvent(new Event("animationiteration"));
    expect(progress.classList.contains("finished")).to.equal(true);
  });

  it("removes the finished class when re-enabled", async () => {
    const el = globalThis.document.createElement("simple-progress");
    const progress = el.shadowRoot.querySelector("#primaryProgress");
    el.setAttribute("disabled", "");
    el._iterationCallback();
    expect(progress.classList.contains("finished")).to.equal(true);
    el.removeAttribute("disabled");
    expect(progress.classList.contains("finished")).to.equal(false);
  });

  it("re-renders cleanly when render() runs again", async () => {
    const el = await fixture(html`<simple-progress></simple-progress>`);
    el.render();
    expect(el.shadowRoot.querySelector("#primaryProgress")).to.exist;
    expect(el.shadowRoot.querySelectorAll("#primaryProgress").length).to.equal(
      1,
    );
  });

  it("passes the a11y audit while disabled", async () => {
    const el = await fixture(
      html`<simple-progress disabled></simple-progress>`,
    );
    await expect(el).shadowDom.to.be.accessible();
  });

  // Hidden while disabled, the bar never reaches the end of its pass, so the
  // listener waiting for that stayed on. They piled up one per page visit,
  // and the first pass of the next load ended the bar while it was loading.
  it("a load after several finished ones keeps its bar moving", async () => {
    const el = await fixture(html`<simple-progress></simple-progress>`);
    const progress = el.shadowRoot.querySelector("#primaryProgress");
    for (let i = 0; i < 3; i++) {
      el.disabled = true;
      el.disabled = false;
    }
    progress.dispatchEvent(new Event("animationiteration"));
    expect(progress.classList.contains("finished")).to.equal(false);
  });

  it("disabling twice waits for one iteration, not two", async () => {
    const el = await fixture(html`<simple-progress></simple-progress>`);
    const progress = el.shadowRoot.querySelector("#primaryProgress");
    let added = 0;
    const add = progress.addEventListener.bind(progress);
    const remove = progress.removeEventListener.bind(progress);
    const live = new Set();
    progress.addEventListener = (type, fn, options) => {
      added++;
      live.add(fn);
      return add(type, fn, options);
    };
    progress.removeEventListener = (type, fn) => {
      live.delete(fn);
      return remove(type, fn);
    };
    for (let i = 0; i < 5; i++) {
      el.disabled = true;
      el.disabled = false;
    }
    el.disabled = true;
    expect(added).to.equal(6);
    expect(live.size).to.equal(1);
  });
});
