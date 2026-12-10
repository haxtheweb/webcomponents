import { fixture, expect, html } from "@open-wc/testing";

import "../lib/lrnsys-button.js";

const anchor = (el) => el.shadowRoot.querySelector('a[part="simple-cta-link"]');

describe("lrnsys-button (simple-cta fallback)", () => {
  it("maps href and label onto the rendered link", async () => {
    const el = await fixture(html`
      <lrnsys-button
        label="Syllabus.pdf"
        href="https://example.com/syllabus.pdf"
        hover-class="red darken-4 white-text"
      ></lrnsys-button>
    `);
    expect(el.link).to.equal("https://example.com/syllabus.pdf");
    expect(anchor(el).getAttribute("href")).to.equal(
      "https://example.com/syllabus.pdf",
    );
    expect(el.shadowRoot.querySelector(".label").textContent).to.equal(
      "Syllabus.pdf",
    );
  });

  it("keeps an explicit link over href", async () => {
    const el = await fixture(html`
      <lrnsys-button
        href="https://example.com/old"
        link="https://example.com/new"
        label="Go"
      ></lrnsys-button>
    `);
    expect(anchor(el).getAttribute("href")).to.equal("https://example.com/new");
  });

  it("draws an icon only when one is set", async () => {
    const plain = await fixture(
      html`<lrnsys-button label="Go" icon=""></lrnsys-button>`,
    );
    expect(plain.shadowRoot.querySelector(".icon")).to.equal(null);
    const withIcon = await fixture(
      html`<lrnsys-button label="Go" icon="icons:launch"></lrnsys-button>`,
    );
    expect(
      withIcon.shadowRoot.querySelector(".icon").getAttribute("icon"),
    ).to.equal("icons:launch");
  });

  it("uses alt as the host title", async () => {
    const el = await fixture(
      html`<lrnsys-button
        alt="Download"
        href="https://example.com"
      ></lrnsys-button>`,
    );
    expect(el.getAttribute("title")).to.equal("Download");
  });

  it("passes the a11y audit", async () => {
    const el = await fixture(html`
      <lrnsys-button label="Go" href="https://example.com"></lrnsys-button>
    `);
    await expect(el).shadowDom.to.be.accessible();
  });
});
