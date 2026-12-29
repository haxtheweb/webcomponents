/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see License.md for full text.
 */
import { expect, fixture, html } from "@open-wc/testing";
import { LitElement } from "lit";
import {
  HAXStore,
  haxIsUnsetDefault,
  haxPristinePropertyDefaults,
} from "../lib/hax-store.js";

// A block nobody touched has to save as the markup it came in with. The
// save used to write every property that held a value, so a block that was
// authored without, say, an icon gained icon="..." the first time its page
// was saved (haxtheweb/issues#3593, T9).
class SaveDefaultsProbe extends LitElement {
  static get properties() {
    return {
      icon: { type: String },
      label: { type: String },
      options: { type: Object },
      tone: { type: String, reflect: true },
      count: { type: Number },
      open: { type: Boolean },
    };
  }
  constructor() {
    super();
    this.icon = "icons:expand-more";
    this.label = "expand";
    this.options = {};
    this.tone = "grey";
    this.count = 0;
    this.open = false;
  }
}
globalThis.customElements.define("save-defaults-probe", SaveDefaultsProbe);

describe("hax-store save: defaults the markup never set", () => {
  it("knows what a brand new element holds", () => {
    const defaults = haxPristinePropertyDefaults("save-defaults-probe");
    expect(defaults.icon).to.equal("icons:expand-more");
    expect(defaults.label).to.equal("expand");
    expect(defaults.options).to.deep.equal({});
    // asked for twice, answered from the same record
    expect(haxPristinePropertyDefaults("save-defaults-probe")).to.equal(
      defaults,
    );
  });

  it("has no answer for a tag that is not defined", () => {
    expect(haxPristinePropertyDefaults("save-defaults-nobody")).to.equal(null);
    const plain = document.createElement("save-defaults-nobody");
    expect(haxIsUnsetDefault(plain, "save-defaults-nobody", "x", "x", 1)).to.be
      .false;
  });

  it("an untouched block saves as it was written", async () => {
    const el = await fixture(
      html`<save-defaults-probe><p>Body</p></save-defaults-probe>`,
    );
    const saved = await HAXStore.nodeToContent(el);
    expect(saved).to.not.contain("icon=");
    expect(saved).to.not.contain("label=");
    expect(saved).to.not.contain("options=");
    expect(saved).to.not.contain("count=");
    expect(saved).to.contain("<p>Body</p>");
  });

  it("a value the author set still saves", async () => {
    const el = await fixture(html`<save-defaults-probe></save-defaults-probe>`);
    el.icon = "icons:add";
    el.options = { radio: true };
    el.count = 3;
    await el.updateComplete;
    const saved = await HAXStore.nodeToContent(el);
    expect(saved).to.contain('icon="icons:add"');
    expect(saved).to.contain("options=");
    expect(saved).to.contain("radio");
    expect(saved).to.contain('count="3"');
    expect(saved).to.not.contain("label=");
  });

  it("a default that was written in the markup stays in the markup", async () => {
    const el = await fixture(
      html`<save-defaults-probe
        icon="icons:expand-more"
        label="expand"
      ></save-defaults-probe>`,
    );
    const saved = await HAXStore.nodeToContent(el);
    expect(saved).to.contain('icon="icons:expand-more"');
    expect(saved).to.contain('label="expand"');
  });

  it("a property the element writes to its own tag saves as before", async () => {
    const el = await fixture(html`<save-defaults-probe></save-defaults-probe>`);
    const saved = await HAXStore.nodeToContent(el);
    expect(saved).to.contain('tone="grey"');
  });

  it("only speaks for properties it knows the first value of", () => {
    const el = document.createElement("save-defaults-probe");
    expect(haxIsUnsetDefault(el, "save-defaults-probe", "nope", "nope", "a")).to
      .be.false;
    expect(haxIsUnsetDefault(null, "save-defaults-probe", "icon", "icon", "a"))
      .to.be.false;
    expect(
      haxIsUnsetDefault(el, "save-defaults-probe", "icon", "icon", "other"),
    ).to.be.false;
    expect(
      haxIsUnsetDefault(
        el,
        "save-defaults-probe",
        "icon",
        "icon",
        "icons:expand-more",
      ),
    ).to.be.true;
  });
});
