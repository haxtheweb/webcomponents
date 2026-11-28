import { fixture, expect, html } from "@open-wc/testing";
import "../lib/super-daemon-search.js";

// a search field in a page's top bar must not take focus when the page loads
describe("super-daemon-search autofocus", () => {
  const field = (el) => el.shadowRoot.querySelector("#inputfilter");

  it("autofocuses by default (Merlin's dialog)", async () => {
    const el = await fixture(html`<super-daemon-search></super-daemon-search>`);
    expect(field(el).hasAttribute("autofocus")).to.equal(true);
  });

  it("does not autofocus with no-autofocus (top bar)", async () => {
    const el = await fixture(
      html`<super-daemon-search no-autofocus></super-daemon-search>`,
    );
    expect(field(el).hasAttribute("autofocus")).to.equal(false);
  });
});
