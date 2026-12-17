import { fixture, expect, html } from "@open-wc/testing";

import "../lib/worksheet-download.js";
import { WorksheetDownload } from "../lib/worksheet-download.js";

// HAX schemas ship as JSON next to the element; read one whether the class
// returns the object or the URL of its file
const haxSchema = async (C) => {
  const hp = C.haxProperties;
  return typeof hp === "string" ? (await fetch(hp)).json() : hp;
};

describe("worksheet-download", () => {
  it("registers the custom element", () => {
    expect(globalThis.customElements.get("worksheet-download")).to.exist;
  });

  it("has the expected static tag", () => {
    expect(WorksheetDownload.tag).to.equal("worksheet-download");
  });

  it("has default property values", async () => {
    const el = await fixture(html`<worksheet-download></worksheet-download>`);
    expect(el.title).to.equal("");
    expect(el.link).to.equal("");
  });

  it("renders a download link with the title and file icon", async () => {
    const el = await fixture(html`
      <worksheet-download
        title="Worksheet 1"
        link="files/worksheet-1.pdf"
      ></worksheet-download>
    `);
    await el.updateComplete;
    const link = el.shadowRoot.querySelector("#button_wrap a");
    expect(link.getAttribute("href")).to.equal("files/worksheet-1.pdf");
    expect(link.getAttribute("target")).to.equal("_blank");
    expect(link.hasAttribute("download")).to.be.true;
    expect(link.getAttribute("rel")).to.equal("noopener noreferrer");
    // the link itself is the keyboard-focusable control (no nested button,
    // no tabindex=-1 hiding it from the tab order)
    expect(link.hasAttribute("tabindex")).to.be.false;
    expect(el.shadowRoot.querySelector("button") === null).to.be.true;
    expect(link.textContent).to.include("Worksheet 1");
    // the tile shows a document and only the trailing action shows the
    // download arrow, so the row draws one download icon, not two
    expect(
      el.shadowRoot
        .querySelector(".tile simple-icon-lite")
        .getAttribute("icon"),
    ).to.equal("icons:description");
    expect(
      el.shadowRoot.querySelectorAll(
        'simple-icon-lite[icon="icons:file-download"]',
      ).length,
    ).to.equal(1);
    await expect(el).shadowDom.to.be.accessible();
  });

  it("ends the row with a round download icon whose label shows as a tooltip", async () => {
    const el = await fixture(html`
      <worksheet-download
        title="Worksheet 1"
        link="files/worksheet-1.pdf"
      ></worksheet-download>
    `);
    await el.updateComplete;
    const link = el.shadowRoot.querySelector("a.link-row");
    // the old bordered text chip is gone
    expect(el.shadowRoot.querySelector(".tag")).to.equal(null);
    const action = link.querySelector(".action");
    expect(action).to.exist;
    expect(
      action.querySelector("simple-icon-lite").getAttribute("icon"),
    ).to.equal("icons:file-download");
    const tip = action.querySelector(".tip");
    expect(tip.textContent.trim()).to.equal("Download");
    // hidden until hover / focus, but still part of the link name
    expect(globalThis.getComputedStyle(tip).opacity).to.equal("0");
    expect(tip.hasAttribute("aria-hidden")).to.be.false;
    expect(link.textContent).to.include("Download");
    await expect(el).shadowDom.to.be.accessible();
  });

  it("labels the row with the file type from the link", async () => {
    const el = await fixture(html`
      <worksheet-download
        title="Lab"
        link="files/lab-2.docx?v=3#top"
      ></worksheet-download>
    `);
    await el.updateComplete;
    expect(el.fileType).to.equal("DOCX");
    expect(el.shadowRoot.querySelector(".eyebrow").textContent).to.equal(
      "Worksheet · DOCX",
    );
    el.link = "https://example.com";
    await el.updateComplete;
    expect(el.fileType).to.equal("");
    expect(el.shadowRoot.querySelector(".eyebrow").textContent).to.equal(
      "Worksheet",
    );
  });

  it("exposes haxProperties with an upload-driven link setting", async () => {
    const props = await haxSchema(WorksheetDownload);
    expect(props.canScale).to.be.false;
    expect(props.gizmo.title).to.equal("Worksheet download");
    expect(props.settings.configure.length).to.equal(3);
    expect(props.settings.configure[2].property).to.equal("label");
    expect(props.settings.configure[1].validationType).to.equal("url");
    expect(props.settings.configure[1].inputMethod).to.equal("haxupload");
    expect(props.demoSchema[0].tag).to.equal("worksheet-download");
  });

  it("wires hax hooks and blocks clicks while active in hax", () => {
    const el = globalThis.document.createElement("worksheet-download");
    expect(el.haxHooks()).to.deep.equal({
      editModeChanged: "haxeditModeChanged",
      activeElementChanged: "haxactiveElementChanged",
    });
    let prevented = 0;
    const makeEvent = () => ({
      preventDefault: () => {
        prevented += 1;
      },
      stopPropagation: () => {},
      stopImmediatePropagation: () => {},
    });
    // clicks pass through until hax marks the element active
    el._clickLink(makeEvent());
    expect(prevented).to.equal(0);
    el.haxactiveElementChanged(el, true);
    el._clickLink(makeEvent());
    expect(prevented).to.equal(1);
    // leaving edit mode releases the click block
    el.haxeditModeChanged(false);
    el._clickLink(makeEvent());
    expect(prevented).to.equal(1);
    // edit mode alone also blocks clicks
    el.haxeditModeChanged(true);
    el._clickLink(makeEvent());
    expect(prevented).to.equal(2);
  });

  it("shows a label and the file size above the title, still a worksheet underneath (haxtheweb/issues#3530)", async () => {
    const el = await fixture(html`
      <worksheet-download
        title="The Seated Scribe, Louvre Museum, Paris"
        label="Reading"
        file-size="136579"
        link="files/documents/seated-scribe.pdf"
      ></worksheet-download>
    `);
    await el.updateComplete;
    const eyebrow = el.shadowRoot.querySelector(".eyebrow").textContent.trim();
    expect(eyebrow.startsWith("Reading · PDF · ")).to.be.true;
    expect(eyebrow).to.match(/137\s?kB/);
    // same-site file: it downloads, so nothing about a new tab
    expect(el.shadowRoot.querySelector(".visually-hidden")).to.equal(null);
    expect(el.tagName.toLowerCase()).to.equal("worksheet-download");
    await expect(el).shadowDom.to.be.accessible();
  });

  it("keeps showing Worksheet when no label is set", async () => {
    const el = await fixture(html`
      <worksheet-download title="Lab" link="files/lab.pdf"></worksheet-download>
    `);
    await el.updateComplete;
    expect(el.shadowRoot.querySelector(".eyebrow").textContent.trim()).to.equal(
      "Worksheet · PDF",
    );
  });

  it("tells screen readers a link to another site opens in a new tab", async () => {
    const el = await fixture(html`
      <worksheet-download
        title="Plan"
        link="https://example.org/plan.pdf"
        file-size="2400000"
      ></worksheet-download>
    `);
    await el.updateComplete;
    const note = el.shadowRoot.querySelector(".visually-hidden");
    expect(note.textContent.trim()).to.equal("(opens in a new tab)");
    expect(el.shadowRoot.querySelector("a.link-row").textContent).to.include(
      "(opens in a new tab)",
    );
    expect(el.shadowRoot.querySelector(".eyebrow").textContent).to.match(
      /2\.4\s?MB/,
    );
  });
});
