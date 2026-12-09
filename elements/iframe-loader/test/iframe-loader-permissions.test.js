import { fixture, expect, html, elementUpdated } from "@open-wc/testing";
import "../iframe-loader.js";
import { HaxConsent } from "@haxtheweb/utils/lib/hax-consent.js";

const LOCAL_NETWORK = "local-network-access; local-network; loopback-network";

describe("iframe-loader permissions", () => {
  // permissions, not consent: the test host is allowed up front
  before(() => HaxConsent.set("embed:btopro.com", "allow"));
  after(() => HaxConsent.clearAll());

  it("grants nothing extra by default", async () => {
    const el = await fixture(
      html`<iframe-loader source="https://btopro.com"></iframe-loader>`,
    );
    await elementUpdated(el);
    expect(el.allowForms).to.equal(false);
    expect(el.allowPopups).to.equal(false);
    expect(el.allowModals).to.equal(false);
    expect(el.allowDownloads).to.equal(false);
    expect(el.localNetwork).to.equal(false);
    const frame = el.querySelector("iframe");
    expect(frame.getAttribute("sandbox")).to.equal(
      "allow-scripts allow-same-origin",
    );
    expect(frame.hasAttribute("allow")).to.equal(false);
  });

  it("adds each sandbox permission the author turns on", async () => {
    const el = await fixture(
      html`<iframe-loader
        source="https://btopro.com"
        allow-forms
        allow-popups
        allow-modals
        allow-downloads
      ></iframe-loader>`,
    );
    await elementUpdated(el);
    const frame = el.querySelector("iframe");
    expect(frame.getAttribute("sandbox")).to.equal(
      "allow-scripts allow-same-origin allow-forms allow-popups allow-modals allow-downloads",
    );
    // pop-ups stay sandboxed and the frame can't navigate the page
    expect(frame.getAttribute("sandbox")).to.not.include("escape-sandbox");
    expect(frame.getAttribute("sandbox")).to.not.include("top-navigation");
  });

  it("never gives a same-origin frame its origin back", async () => {
    const el = await fixture(
      html`<iframe-loader
        source="/files/notes.txt"
        allow-forms
      ></iframe-loader>`,
    );
    await elementUpdated(el);
    expect(el.querySelector("iframe").getAttribute("sandbox")).to.equal(
      "allow-scripts allow-forms",
    );
  });

  it("delegates local network access only when asked", async () => {
    const el = await fixture(
      html`<iframe-loader
        source="https://btopro.com"
        local-network
      ></iframe-loader>`,
    );
    await elementUpdated(el);
    expect(el.querySelector("iframe").getAttribute("allow")).to.equal(
      LOCAL_NETWORK,
    );
  });

  it("keeps the allow list of a frame the author supplied", async () => {
    const el = await fixture(
      html`<iframe-loader local-network
        ><iframe
          src="https://btopro.com"
          allow="fullscreen; loopback-network"
        ></iframe
      ></iframe-loader>`,
    );
    await elementUpdated(el);
    const frame = el.querySelector("iframe");
    expect(frame.getAttribute("allow")).to.equal(
      `fullscreen; ${LOCAL_NETWORK}`,
    );
    el.localNetwork = false;
    await elementUpdated(el);
    expect(frame.getAttribute("allow")).to.equal("fullscreen");
  });

  it("reloads the frame when a permission changes so it takes effect", async () => {
    const el = await fixture(
      html`<iframe-loader source="https://btopro.com"></iframe-loader>`,
    );
    await elementUpdated(el);
    const frame = el.querySelector("iframe");
    const sources = [];
    const observer = new MutationObserver((records) =>
      records.forEach((r) => sources.push(frame.getAttribute(r.attributeName))),
    );
    observer.observe(frame, { attributeFilter: ["src"] });
    el.allowForms = true;
    await elementUpdated(el);
    observer
      .takeRecords()
      .forEach((r) => sources.push(frame.getAttribute(r.attributeName)));
    observer.disconnect();
    expect(frame.getAttribute("sandbox")).to.include("allow-forms");
    expect(frame.getAttribute("src")).to.equal("https://btopro.com");
    // src was cleared and set again, which is what reloads a frame
    expect(sources.length).to.be.greaterThan(0);
  });

  it("does not reload when nothing about the frame changed", async () => {
    const el = await fixture(
      html`<iframe-loader source="https://btopro.com"></iframe-loader>`,
    );
    await elementUpdated(el);
    const frame = el.querySelector("iframe");
    // a PDF has no sandbox, so turning forms on changes nothing
    el.isPDF = true;
    await elementUpdated(el);
    const observer = new MutationObserver(() => {});
    observer.observe(frame, { attributeFilter: ["src"] });
    el.allowForms = true;
    await elementUpdated(el);
    expect(observer.takeRecords().length).to.equal(0);
    observer.disconnect();
    expect(frame.hasAttribute("sandbox")).to.equal(false);
  });

  it("keeps the permissions on a PDF that later becomes a page", async () => {
    const el = await fixture(
      html`<iframe-loader
        source="https://btopro.com/manual.pdf"
        allow-downloads
      ></iframe-loader>`,
    );
    await elementUpdated(el);
    const frame = el.querySelector("iframe");
    expect(frame.hasAttribute("sandbox")).to.equal(false);
    el.source = "https://btopro.com";
    await elementUpdated(el);
    expect(frame.getAttribute("sandbox")).to.equal(
      "allow-scripts allow-same-origin allow-downloads",
    );
  });
});
