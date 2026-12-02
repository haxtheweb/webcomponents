import { fixture, expect, html } from "@open-wc/testing";
import "../super-daemon.js";

describe("elementName test", () => {
  let element;
  beforeEach(async () => {
    element = await fixture(html`<super-daemon></super-daemon>`);
  });

  it("basic will it blend", async () => {
    expect(element).to.exist;
  });

  it("passes the a11y audit", async () => {
    await expect(element).shadowDom.to.be.accessible();
  });
});

describe("super-daemon dialog name", () => {
  it("is one named dialog when open: web-dialog's inner surface is not a second, unnamed one", async () => {
    const el = await fixture(html`<super-daemon></super-daemon>`);
    el.open();
    await el.updateComplete;
    const wd = el.shadowRoot.querySelector("web-dialog");
    expect(wd.getAttribute("role")).to.equal("dialog");
    expect(wd.getAttribute("aria-label")).to.not.equal("");
    const inner = wd.shadowRoot.querySelector("#dialog");
    expect(inner.getAttribute("role")).to.equal("none");
  });
});
