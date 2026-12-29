import { fixture, expect, html, aTimeout } from "@open-wc/testing";
import "../lib/super-daemon-ui.js";
import { UserScaffoldInstance } from "@haxtheweb/user-scaffold/user-scaffold.js";
import { SuperDaemonInstance } from "../super-daemon.js";

// The results area for someone not using a mouse or not looking at it:
// "nothing matched" is spoken, and the scrolling list takes keyboard focus
// (haxtheweb/issues#3593, A1).
describe("super-daemon-ui results: keyboard and screen reader", () => {
  let element;
  beforeEach(async () => {
    element = await fixture(html`<super-daemon-ui></super-daemon-ui>`);
    UserScaffoldInstance.active = false;
    SuperDaemonInstance.programName = null;
    await aTimeout(0);
  });

  it("says nothing while loading, then speaks the empty message", async () => {
    const status = element.shadowRoot.querySelector("#results-status");
    expect(status.getAttribute("role")).to.equal("status");
    expect(status.textContent.trim()).to.equal("");
    element.loading = false;
    await element.updateComplete;
    const shown = element.shadowRoot
      .querySelector(".no-results")
      .textContent.trim();
    expect(shown).to.not.equal("");
    expect(status.textContent.trim()).to.equal(shown);
  });

  it("goes quiet again once there are results", async () => {
    element.loading = false;
    element.items = [
      { title: "Alpha", index: "alpha", value: {}, eventName: "e" },
    ];
    await element.updateComplete;
    await aTimeout(0);
    const status = element.shadowRoot.querySelector("#results-status");
    expect(status.textContent.trim()).to.equal("");
  });

  it("the results list takes focus, and an arrow key steps into it", async () => {
    element.loading = false;
    element.mini = true;
    element.items = [
      { title: "Alpha", index: "alpha", value: {}, eventName: "e" },
      { title: "Beta", index: "beta", value: {}, eventName: "e" },
    ];
    await element.updateComplete;
    await aTimeout(0);
    const listbox = element.shadowRoot.querySelector("#results-listbox");
    expect(listbox.getAttribute("tabindex")).to.equal("0");
    listbox.focus();
    expect(element.shadowRoot.activeElement).to.equal(listbox);
    // a key the list has no use for is left alone
    const other = new KeyboardEvent("keydown", {
      key: "a",
      bubbles: true,
      composed: true,
      cancelable: true,
    });
    listbox.dispatchEvent(other);
    expect(other.defaultPrevented).to.equal(false);
    expect(element.shadowRoot.activeElement).to.equal(listbox);
    const down = new KeyboardEvent("keydown", {
      key: "ArrowDown",
      bubbles: true,
      composed: true,
      cancelable: true,
    });
    listbox.dispatchEvent(down);
    expect(down.defaultPrevented).to.equal(true);
    const first = element.shadowRoot.querySelector("super-daemon-row");
    expect(element.shadowRoot.activeElement).to.equal(first);
  });
});
