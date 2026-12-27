import { fixture, expect, html, nextFrame } from "@open-wc/testing";
import "../pdf-browser-viewer.js";

// stands in for what the browser says about itself
const pretend = ({ viewer = true, phone = false }) => {
  const real = globalThis.matchMedia;
  Object.defineProperty(globalThis.navigator, "pdfViewerEnabled", {
    configurable: true,
    get: () => viewer,
  });
  globalThis.matchMedia = (query) =>
    query.includes("coarse")
      ? {
          matches: phone,
          addEventListener() {},
          removeEventListener() {},
        }
      : real.call(globalThis, query);
  return () => {
    delete globalThis.navigator.pdfViewerEnabled;
    globalThis.matchMedia = real;
  };
};
const make = async (extra = html``) => {
  const el = await fixture(
    html`<pdf-browser-viewer file="files/menu.pdf"></pdf-browser-viewer
      >${extra}`,
  );
  await el.updateComplete;
  await el.updateComplete;
  return el;
};

describe("pdf-browser-viewer where a PDF can't be read in the page", () => {
  let restore;
  afterEach(() => restore());

  it("shows the PDF in the page on a computer that can", async () => {
    restore = pretend({});
    const el = await make();
    expect(el.shadowRoot.querySelector("object")).to.exist;
    expect(el.shadowRoot.querySelector(".open-pdf")).to.not.exist;
  });

  [
    ["a phone", { phone: true }],
    ["a browser with no PDF viewer", { viewer: false }],
  ].forEach(([name, what]) => {
    it(`offers a button to open it on ${name}`, async () => {
      restore = pretend(what);
      const el = await make();
      const button = el.shadowRoot.querySelector(".open-pdf");
      expect(button.getAttribute("href")).to.equal("files/menu.pdf");
      expect(button.textContent.trim()).to.equal("Open the PDF");
      expect(button.getBoundingClientRect().height).to.be.at.least(44);
      expect(el.shadowRoot.querySelector("object")).to.not.exist;
      await expect(el).to.be.accessible();
    });
  });

  it("keeps the words an author wrote for this", async () => {
    restore = pretend({ viewer: false });
    const el = await fixture(
      html`<pdf-browser-viewer
        file="files/menu.pdf"
        not-supported-message="Too big for here."
        not-supported-link-message="Get the menu"
      ></pdf-browser-viewer>`,
    );
    await el.updateComplete;
    await el.updateComplete;
    const panel = el.shadowRoot.querySelector(".open-instead");
    expect(panel.querySelector("p").textContent).to.equal("Too big for here.");
    expect(panel.querySelector("a").textContent.trim()).to.equal(
      "Get the menu",
    );
  });

  it("never opens a script from the card's download button", async () => {
    restore = pretend({});
    const el = await fixture(
      html`<pdf-browser-viewer
        card
        file="javascript:globalThis.__pdfRan=1"
      ></pdf-browser-viewer>`,
    );
    el.shadowRoot.querySelector(".card-actions button").click();
    await nextFrame();
    expect(globalThis.__pdfRan).to.equal(undefined);
  });
});
