import { fixture, expect, html } from "@open-wc/testing";

import "../pdf-browser-viewer.js";

// headless Chromium has no PDF viewer; these cover a browser that has one,
// pdf-browser-viewer-phone.test.js covers the rest
Object.defineProperty(globalThis.navigator, "pdfViewerEnabled", {
  configurable: true,
  get: () => true,
});

describe("pdf-browser-viewer test", () => {
  let element;
  beforeEach(async () => {
    element = await fixture(html`
      <pdf-browser-viewer title="test-title"></pdf-browser-viewer>
    `);
  });

  it("passes the a11y audit", async () => {
    await expect(element).shadowDom.to.be.accessible();
  });

  it("exposes haxProperties from the lib folder", () => {
    const url = customElements.get("pdf-browser-viewer").haxProperties;
    expect(url).to.contain("lib/pdf-browser-viewer.haxProperties.json");
  });
});

describe("pdf-browser-viewer rendering", () => {
  it("hides without a file and shows with one", async () => {
    const el = await fixture(html`<pdf-browser-viewer></pdf-browser-viewer>`);
    await el.updateComplete;
    expect(getComputedStyle(el).display).to.equal("none");
    el.file = "document.pdf";
    await el.updateComplete;
    expect(getComputedStyle(el).display).to.not.equal("none");
    const object = el.shadowRoot.querySelector("object");
    expect(object.getAttribute("data")).to.equal("document.pdf");
    expect(object.getAttribute("type")).to.equal("application/pdf");
    expect(object.getAttribute("width")).to.equal("100%");
    expect(object.getAttribute("height")).to.equal("400px");
    // fallback content for browsers that cannot render pdf objects
    const paragraph = el.shadowRoot.querySelector("object p");
    expect(paragraph.textContent).to.contain(
      "not configured to display PDF files",
    );
    const link = el.shadowRoot.querySelector("object a");
    expect(link.getAttribute("href")).to.equal("document.pdf");
    expect(link.textContent).to.equal("click here to download the PDF file.");
  });

  it("renders the card variant with a download button", async () => {
    // properties can still be set directly on the element; dashed
    // attribute authoring (heading/download-label/not-supported-message)
    // is proven by the dedicated regression test below
    const el = await fixture(
      html`<pdf-browser-viewer card file="report.pdf"></pdf-browser-viewer>`,
    );
    el.downloadLabel = "Save it";
    el.elevation = "3";
    await el.updateComplete;
    const cardContent = el.shadowRoot.querySelector(".card-content");
    expect(cardContent).to.exist;
    const card = cardContent.parentElement;
    expect(card.getAttribute("elevation")).to.equal("3");
    const object = cardContent.querySelector("object");
    expect(object.getAttribute("data")).to.equal("report.pdf");
    const button = el.shadowRoot.querySelector(".card-actions button");
    expect(button.textContent.trim()).to.equal("Save it");
    await expect(el).shadowDom.to.be.accessible();
  });

  it("maps dashed attributes onto the element properties", async () => {
    const el = await fixture(
      html`<pdf-browser-viewer
        card
        file="attr-card.pdf"
        heading="Annual report"
        download-label="Save it"
        not-supported-message="No PDF here"
        not-supported-link-message="grab the file instead"
      ></pdf-browser-viewer>`,
    );
    await el.updateComplete;
    expect(el.heading).to.equal("Annual report");
    expect(el.downloadLabel).to.equal("Save it");
    expect(el.notSupportedMessage).to.equal("No PDF here");
    expect(el.notSupportedLinkMessage).to.equal("grab the file instead");
    // the heading renders as a real heading element inside the card
    const heading = el.shadowRoot.querySelector(".card-heading");
    expect(heading).to.exist;
    expect(heading.textContent).to.equal("Annual report");
    const button = el.shadowRoot.querySelector(".card-actions button");
    expect(button.textContent.trim()).to.equal("Save it");
    const paragraph = el.shadowRoot.querySelector("object p");
    expect(paragraph.textContent).to.contain("No PDF here");
    const link = el.shadowRoot.querySelector("object a");
    expect(link.textContent).to.equal("grab the file instead");
    await expect(el).shadowDom.to.be.accessible();
  });

  it("applies custom messages for unsupported browsers", async () => {
    const el = await fixture(
      html`<pdf-browser-viewer file="doc.pdf"></pdf-browser-viewer>`,
    );
    el.notSupportedMessage = "No PDF here";
    el.notSupportedLinkMessage = "grab the file instead";
    await el.updateComplete;
    const paragraph = el.shadowRoot.querySelector("object p");
    expect(paragraph.textContent).to.contain("No PDF here");
    const link = el.shadowRoot.querySelector("object a");
    expect(link.textContent).to.equal("grab the file instead");
  });

  it("clears the file on demand", async () => {
    const el = await fixture(
      html`<pdf-browser-viewer file="gone-soon.pdf"></pdf-browser-viewer>`,
    );
    await el.updateComplete;
    el.clear();
    await el.updateComplete;
    expect(el.file).to.equal(undefined);
    expect(el.hasAttribute("file")).to.be.false;
    expect(getComputedStyle(el).display).to.equal("none");
  });
});

/*
describe("A11y/chai axe tests", () => {
  it("pdf-browser-viewer passes accessibility test", async () => {
    const el = await fixture(html` <pdf-browser-viewer></pdf-browser-viewer> `);
    await expect(el).to.be.accessible();
  });
  it("pdf-browser-viewer passes accessibility negation", async () => {
    const el = await fixture(
      html`<pdf-browser-viewer
        aria-labelledby="pdf-browser-viewer"
      ></pdf-browser-viewer>`
    );
    await assert.isNotAccessible(el);
  });
});

/*
// Custom properties test
describe("Custom Property Test", () => {
  it("pdf-browser-viewer can instantiate a element with custom properties", async () => {
    const el = await fixture(html`<pdf-browser-viewer .foo=${'bar'}></pdf-browser-viewer>`);
    expect(el.foo).to.equal('bar');
  })
})
*/

/*
// Test if element is mobile responsive
describe('Test Mobile Responsiveness', () => {
    before(async () => {z   
      await setViewport({width: 375, height: 750});
    })
    it('sizes down to 360px', async () => {
      const el = await fixture(html`<pdf-browser-viewer ></pdf-browser-viewer>`);
      const width = getComputedStyle(el).width;
      expect(width).to.equal('360px');
    })
}) */

/*
// Test if element sizes up for desktop behavior
describe('Test Desktop Responsiveness', () => {
    before(async () => {
      await setViewport({width: 1000, height: 1000});
    })
    it('sizes up to 410px', async () => {
      const el = await fixture(html`<pdf-browser-viewer></pdf-browser-viewer>`);
      const width = getComputedStyle(el).width;
      expect(width).to.equal('410px');
    })
    it('hides mobile menu', async () => {
      const el await fixture(html`<pdf-browser-viewer></pdf-browser-viewer>`);
      const hidden = el.getAttribute('hidden');
      expect(hidden).to.equal(true);
    })
}) */

// Chromium's PDF plugin keeps its <object> (and through it the element)
// alive after removal, so the object is dropped while off the page and
// rendered again when the element is re-added (a HAX move).
describe("pdf-browser-viewer across removal and moves", () => {
  it("drops the <object> when removed and renders it again on reconnect", async () => {
    const wrap = await fixture(
      html`<div>
        <pdf-browser-viewer
          file="sample.pdf"
          card
          heading="Moves"
        ></pdf-browser-viewer>
      </div>`,
    );
    const el = wrap.querySelector("pdf-browser-viewer");
    await el.updateComplete;
    expect(el.shadowRoot.querySelector("object")).to.exist;
    el.remove();
    await el.updateComplete;
    expect(el.shadowRoot.querySelector("object")).to.equal(null);
    wrap.appendChild(el);
    await el.updateComplete;
    const obj = el.shadowRoot.querySelector("object");
    expect(obj).to.exist;
    expect(obj.getAttribute("data")).to.equal("sample.pdf");
  });
});
