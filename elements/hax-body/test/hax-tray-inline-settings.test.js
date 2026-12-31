import { fixture, expect, html, waitUntil } from "@open-wc/testing";
import "../lib/hax-tray.js";
import { HAXStore } from "../lib/hax-store.js";
import "../../vocab-term/vocab-term.js";
import "../../lrn-vocab/lrn-vocab.js";
import "../../a11y-footnote/a11y-footnote.js";

// A schema may declare settings.inline for the text editor toolbar next to
// the three form groups. Selecting such a block has to show its own form: when
// setup failed, the previous block's form stayed up and typing in it wrote
// that block's attributes onto the vocab term.
describe("hax-tray with blocks that declare settings.inline", () => {
  const TAGS = ["vocab-term", "lrn-vocab", "a11y-footnote"];
  const NOTE = {
    gizmo: { title: "Note" },
    settings: {
      configure: [
        { property: "title", title: "Title", inputMethod: "textfield" },
        { property: "status", title: "Status", inputMethod: "textfield" },
      ],
    },
  };
  const schemas = {};
  let tray, stored;

  before(async () => {
    for (const tag of TAGS) {
      schemas[tag] = await (
        await fetch(globalThis.customElements.get(tag).haxProperties)
      ).json();
      expect(schemas[tag].settings.inline, tag).to.be.an("array");
    }
  });
  beforeEach(async () => {
    const { elementList, haxTray, activeNode, editMode } = HAXStore;
    stored = { elementList, haxTray, activeNode, editMode };
    HAXStore.elementList = structuredClone({ ...schemas, "x-note": NOTE });
    tray = await fixture(html`<hax-tray></hax-tray>`);
    HAXStore.haxTray = tray;
    await tray.updateComplete;
  });
  afterEach(() => {
    tray.editMode = false;
    clearTimeout(tray.__contextPropDebounce);
    Object.assign(HAXStore, stored);
  });

  const fields = () =>
    (
      tray.activeSchema?.[0]?.properties?.find(
        (group) => group.property === "configure",
      )?.properties || []
    ).map((field) => field.property);

  async function select(node) {
    tray.activeNode = node;
    HAXStore.activeNode = node;
    await tray.updateComplete;
    await HAXStore.refreshActiveNodeForm();
  }

  for (const [markup, tag, expected] of [
    [
      html`<vocab-term term="HAX Camp" information="An event"></vocab-term>`,
      "vocab-term",
      "term",
    ],
    [html`<lrn-vocab term="Word">Meaning</lrn-vocab>`, "lrn-vocab", "term"],
    [html`<a11y-footnote>A note</a11y-footnote>`, "a11y-footnote", "noPreview"],
  ]) {
    it(`shows ${tag}'s own form after another block's`, async () => {
      const note = await fixture(
        html`<x-note title="Hold up" status="warning"></x-note>`,
      );
      await select(note);
      await waitUntil(() => fields().includes("status"), "note form");
      const block = await fixture(markup);
      await select(block);
      await waitUntil(() => fields().includes(expected), `${tag} form`);
      expect(fields()).to.not.include("status");
      expect(tray.activeValue.settings).to.have.all.keys(
        "configure",
        "design",
        "advanced",
        "developer",
      );
    });
  }

  it("fills in the term and leaves the shared schema alone", async () => {
    const block = await fixture(
      html`<vocab-term term="HAX Camp" information="An event"></vocab-term>`,
    );
    await select(block);
    await waitUntil(() => fields().includes("term"), "vocab form");
    const { configure } = tray.activeValue.settings;
    expect(configure.term).to.equal("HAX Camp");
    expect(configure.information).to.equal("An event");
    // the text editor toolbar still reads it from there
    expect(HAXStore.elementList["vocab-term"].settings.inline).to.deep.equal(
      schemas["vocab-term"].settings.inline,
    );
  });

  it("drops values typed for a block that is no longer the active one (haxtheweb/issues#3596)", async () => {
    const one = await fixture(html`<x-note title="One"></x-note>`);
    const two = await fixture(html`<x-note title="Two"></x-note>`);
    // what the tray would write once typing pauses
    const typed = (value) => {
      const real = globalThis.setTimeout;
      let write = null;
      globalThis.setTimeout = (run, wait) => {
        if (wait === 100) {
          write = run;
        }
        return 0;
      };
      try {
        tray.__valueChangedEvent({
          detail: { value: { settings: { configure: { title: value } } } },
        });
      } finally {
        globalThis.setTimeout = real;
      }
      return write;
    };
    await select(one);
    tray.editMode = true;
    const late = typed("late");
    tray.activeNode = two;
    late();
    expect(two.getAttribute("title")).to.equal("Two");
    // editing ended before the values were written
    const later = typed("later");
    tray.activeNode = null;
    expect(later).to.not.throw();
    await select(two);
    typed("kept")();
    expect(two.getAttribute("title")).to.equal("kept");
  });
});
