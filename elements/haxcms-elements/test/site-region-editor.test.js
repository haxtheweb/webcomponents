import { expect, fixture, html, waitUntil } from "@open-wc/testing";
import { HAXStore } from "@haxtheweb/hax-body/lib/hax-store.js";
import { MicroFrontendRegistry } from "@haxtheweb/micro-frontend-registry/micro-frontend-registry.js";
import { store } from "../lib/core/haxcms-site-store.js";
import "../lib/ui-components/layout/site-region.js";
import { trimEmptyTail } from "../lib/core/micros/site-region-editor.js";

// Editing a region where it is (haxtheweb/issues#3408).

const RECORDS = [
  {
    id: "call-us",
    title: "Call us",
    location: "regions/call-us.html",
    order: 0,
    metadata: { region: "footerPrimary", visibility: "everywhere", page: null },
    content: "<p>Call 555-0100</p>",
  },
  {
    id: "about-note",
    title: "About note",
    location: "regions/about-note.html",
    order: 1,
    metadata: { region: "footerPrimary", visibility: "page", page: "about" },
    content: "<p>About footer</p>",
  },
];

const MANIFEST = {
  id: "region-site",
  title: "Regions",
  metadata: { site: { name: "region-site" }, theme: { regions: {} } },
  items: [
    { id: "home", parent: null, title: "Home", location: "x.html" },
    { id: "about", parent: null, title: "About", location: "y.html" },
  ],
};

describe("site-region-editor", () => {
  let saved;
  let calls;
  let answers;

  beforeEach(() => {
    saved = {
      manifest: store.manifest,
      activeId: store.activeId,
      regionRecords: store.regionRecords,
      regionEditing: store.regionEditing,
      load: store.loadRegionRecords,
      call: MicroFrontendRegistry.call,
      context: globalThis.HAXCMSContext,
      haxEditMode: HAXStore.editMode,
      haxBody: HAXStore.activeHaxBody,
      toast: store.toast,
      sound: store.playSound,
    };
    store.manifest = MANIFEST;
    store.activeId = "about";
    store.regionRecords = RECORDS.map((r) => Object.assign({}, r));
    store.regionEditing = null;
    store.loadRegionRecords = () => Promise.resolve(store.regionRecords);
    store.toast = () => {};
    store.playSound = () => {};
    globalThis.HAXCMSContext = "";
    calls = [];
    answers = [];
    MicroFrontendRegistry.call = async (name, params) => {
      calls.push({ name, params: JSON.parse(JSON.stringify(params)) });
      return answers.length > 0
        ? answers.shift()
        : { status: name.indexOf("create") !== -1 ? 201 : 200, data: {} };
    };
  });

  afterEach(() => {
    store.manifest = saved.manifest;
    store.activeId = saved.activeId;
    store.regionRecords = saved.regionRecords;
    store.regionEditing = saved.regionEditing;
    store.loadRegionRecords = saved.load;
    store.toast = saved.toast;
    store.playSound = saved.sound;
    MicroFrontendRegistry.call = saved.call;
    globalThis.HAXCMSContext = saved.context;
    HAXStore.editMode = saved.haxEditMode;
    HAXStore.activeHaxBody = saved.haxBody;
  });

  async function openEditor() {
    const el = await fixture(
      html`<site-region-editor name="footerPrimary"></site-region-editor>`,
    );
    el.pageId = "about";
    await el.updateComplete;
    await el.open(RECORDS.map((r) => Object.assign({}, r)));
    await waitUntil(
      () => el.querySelectorAll("hax-body").length === 2,
      "a HAX body per record",
    );
    return el;
  }

  it("opens one HAX body per record and makes it the only thing editable", async () => {
    const el = await openEditor();
    expect(store.regionEditing).to.equal("footerPrimary");
    expect(HAXStore.editMode).to.equal(true);
    const bodies = el.querySelectorAll("hax-body");
    expect(HAXStore.activeHaxBody).to.equal(bodies[0]);
    // the active node is in the active body, so HAX inserts there
    await waitUntil(() => bodies[0].children.length > 0, "content imported");
    el._activate(bodies[1]);
    expect(HAXStore.activeHaxBody).to.equal(bodies[1]);
    expect(bodies[1].contains(HAXStore.activeNode)).to.equal(true);
    el._cancel();
  });

  it("saves only what changed, in the region's order", async () => {
    const el = await openEditor();
    // rename the first, move the second up, remove nothing, add one
    el._rowChanged(el._rows[0], "title", "Call us today");
    el._move(1, -1);
    el._add();
    await el.updateComplete;
    el._rowChanged(el._rows[2], "visibility", "pageAndChildren");
    const writes = await el._changes();
    const summary = writes.map((w) => [
      w.op,
      w.row.key.startsWith("new-") ? "new" : w.row.key,
      w.record && w.record.order,
      w.record && w.record.metadata.visibility,
      w.record && w.record.metadata.page,
    ]);
    expect(summary).to.deep.equal([
      ["save", "about-note", 0, "page", "about"],
      ["save", "call-us", 1, "everywhere", null],
      ["create", "new", 2, "pageAndChildren", "about"],
    ]);
    el._cancel();
  });

  // the region as the QA pass had it: A, B on every page, C on another page
  // only (haxtheweb/issues#3408)
  const ORDERED = [
    {
      id: "rec-a",
      title: "A",
      order: 0,
      metadata: {
        region: "footerPrimary",
        visibility: "everywhere",
        page: null,
      },
      content: "<p>A</p>",
    },
    {
      id: "rec-b",
      title: "B",
      order: 1,
      metadata: {
        region: "footerPrimary",
        visibility: "everywhere",
        page: null,
      },
      content: "<p>B</p>",
    },
    {
      id: "rec-c",
      title: "C",
      order: 2,
      metadata: { region: "footerPrimary", visibility: "page", page: "home" },
      content: "<p>C</p>",
    },
  ];

  async function openOrdered(records, shown) {
    store.regionRecords = records.map((r) => Object.assign({}, r));
    const el = await fixture(
      html`<site-region-editor name="footerPrimary"></site-region-editor>`,
    );
    el.pageId = "about";
    await el.updateComplete;
    await el.open(
      records
        .filter((r) => shown.includes(r.id))
        .map((r) => Object.assign({}, r)),
    );
    await waitUntil(
      () => el.querySelectorAll("hax-body").length === shown.length,
      "a HAX body per record",
    );
    return el;
  }

  function orders(writes) {
    return writes
      .filter((w) => w.op !== "delete")
      .map((w) => [w.row.key, w.record.order]);
  }

  it("reordering on one page never moves a record another page shows", async () => {
    // on About, C is hidden: move B above A
    const el = await openOrdered(ORDERED, ["rec-a", "rec-b"]);
    el._move(1, -1);
    const writes = await el._changes();
    // B and A swap the places they had; C stays last on Home
    expect(orders(writes)).to.deep.equal([
      ["rec-b", 0],
      ["rec-a", 1],
    ]);
    el._cancel();
  });

  it("a hidden record keeps its place, with its content, when one before it goes", async () => {
    // C between A and B; on About only A and B show. Remove A
    const records = [
      Object.assign({}, ORDERED[0], { order: 0 }),
      Object.assign({}, ORDERED[2], { order: 1 }),
      Object.assign({}, ORDERED[1], { order: 2 }),
    ];
    const el = await openOrdered(records, ["rec-a", "rec-b"]);
    el._remove(el._rows[0]);
    const writes = await el._changes();
    expect(writes[0]).to.include({ op: "delete" });
    expect(writes[0].row.key).to.equal("rec-a");
    expect(orders(writes)).to.deep.equal([
      ["rec-b", 1],
      ["rec-c", 0],
    ]);
    // a save replaces a record whole: C keeps its content and its page
    const c = writes.find((w) => w.row.key === "rec-c").record;
    expect(c.content).to.equal("<p>C</p>");
    expect(c.metadata).to.deep.equal(ORDERED[2].metadata);
    el._cancel();
  });

  it("writes nothing when a hidden record's content cannot be read", async () => {
    globalThis.HAXCMSContext = "php";
    const records = [
      Object.assign({}, ORDERED[0], { order: 0 }),
      Object.assign({}, ORDERED[2], { order: 1, content: undefined }),
      Object.assign({}, ORDERED[1], { order: 2 }),
    ];
    const fetchBefore = globalThis.fetch;
    globalThis.fetch = async () => new Response("", { status: 500 });
    try {
      const el = await openOrdered(records, ["rec-a", "rec-b"]);
      el._remove(el._rows[0]);
      let error = null;
      try {
        await el._changes();
      } catch (e) {
        error = e;
      }
      expect(error).to.not.equal(null);
      el._cancel();
    } finally {
      globalThis.fetch = fetchBefore;
    }
  });

  it("drops empty paragraphs at the end of a record, and nothing else", () => {
    expect(trimEmptyTail("<p>Hi</p>\n<p></p>\n")).to.equal("<p>Hi</p>\n");
    expect(trimEmptyTail("<p>Hi</p><p><br></p>  <p></p>")).to.equal(
      "<p>Hi</p>\n",
    );
    expect(trimEmptyTail("<p></p>")).to.equal("");
    // nothing to drop: exactly as written
    expect(trimEmptyTail("<p>Hi</p>")).to.equal("<p>Hi</p>");
    expect(trimEmptyTail("<p></p><p>Hi</p>")).to.equal("<p></p><p>Hi</p>");
  });

  it("starts a new record with a paragraph to type in, saved empty as nothing", async () => {
    const el = await openEditor();
    el._add();
    await el.updateComplete;
    const row = el._rows[el._rows.length - 1];
    await waitUntil(() => row.body.children.length > 0, "a paragraph");
    expect(row.body.firstElementChild.tagName).to.equal("P");
    const writes = await el._changes();
    const created = writes.find((w) => w.op === "create");
    expect(created.record.content).to.equal("");
    el._cancel();
  });

  it("sends each change to the entity record routes, then closes", async () => {
    const el = await openEditor();
    el._remove(el._rows[1]);
    el._rowChanged(el._rows[0], "title", "Call us today");
    let closed = null;
    el.addEventListener("site-region-editor-closed", (e) => {
      closed = e.detail;
    });
    await el._save();
    expect(calls.map((c) => c.name)).to.deep.equal([
      "@site/deleteEntityRecord",
      "@site/saveEntityRecord",
    ]);
    expect(calls[0].params).to.deep.equal({
      type: "region",
      key: "about-note",
    });
    expect(calls[1].params.type).to.equal("region");
    expect(calls[1].params.key).to.equal("call-us");
    expect(calls[1].params.title).to.equal("Call us today");
    expect(calls[1].params.metadata.region).to.equal("footerPrimary");
    expect(closed).to.deep.equal({ saved: true });
    expect(store.regionEditing).to.equal(null);
    expect(HAXStore.editMode).to.equal(!!saved.haxEditMode);
  });

  it("stays open with the reason when a save is refused", async () => {
    const el = await openEditor();
    el._rowChanged(el._rows[0], "title", "Changed");
    answers.push({
      status: 400,
      data: null,
      message: "metadata.region is too long",
    });
    let closed = false;
    el.addEventListener("site-region-editor-closed", () => {
      closed = true;
    });
    await el._save();
    await el.updateComplete;
    expect(closed).to.equal(false);
    expect(store.regionEditing).to.equal("footerPrimary");
    expect(
      el.shadowRoot.querySelector('[role="alert"]').textContent,
    ).to.contain("metadata.region is too long");
    el._cancel();
  });

  it("a lost connection reads as one, not as a server error (haxtheweb/issues#3559 S78)", async () => {
    const el = await openEditor();
    el._rowChanged(el._rows[0], "title", "Changed");
    answers.push({ status: 500, data: null, networkError: true });
    await el._save();
    await el.updateComplete;
    const alert = el.shadowRoot.querySelector('[role="alert"]').textContent;
    expect(alert).to.contain("the server could not be reached");
    expect(alert).to.not.contain("500");
    el._cancel();
  });

  it("never saves a record without a name", async () => {
    const el = await openEditor();
    el._rowChanged(el._rows[0], "title", "   ");
    await el._save();
    expect(calls.length).to.equal(0);
    expect(store.regionEditing).to.equal("footerPrimary");
    el._cancel();
  });

  it("keeps changes in this browser in the demo and sends nothing", async () => {
    globalThis.HAXCMSContext = "demo";
    const el = await openEditor();
    el._rowChanged(el._rows[0], "title", "Demo title");
    await el._save();
    expect(calls.length).to.equal(0);
    const kept = store.regionRecords.find((r) => r.id === "call-us");
    expect(kept.title).to.equal("Demo title");
    expect(typeof kept.content).to.equal("string");
  });

  it("Cancel gives HAX back its edit mode and drops the region's bodies", async () => {
    const before = HAXStore.haxBodies.length;
    const el = await openEditor();
    el._cancel();
    expect(store.regionEditing).to.equal(null);
    expect(HAXStore.editMode).to.equal(!!saved.haxEditMode);
    expect(HAXStore.haxBodies.length).to.equal(before);
  });
});

describe("site-region edit control", () => {
  let saved;
  beforeEach(() => {
    saved = {
      jwt: store.jwt,
      appSettings: store.appSettings,
      editMode: store.editMode,
      regionEditing: store.regionEditing,
      regionRecords: store.regionRecords,
      load: store.loadRegionRecords,
      context: globalThis.HAXCMSContext,
    };
    store.loadRegionRecords = () => Promise.resolve(store.regionRecords);
    store.regionRecords = [];
    globalThis.HAXCMSContext = "";
  });
  afterEach(() => {
    store.jwt = saved.jwt;
    store.appSettings = saved.appSettings;
    store.editMode = saved.editMode;
    store.regionEditing = saved.regionEditing;
    store.regionRecords = saved.regionRecords;
    store.loadRegionRecords = saved.load;
    globalThis.HAXCMSContext = saved.context;
  });

  it("is offered to a signed-in editor outside edit mode, one region at a time", async () => {
    // signed in: a token, no connection test
    store.appSettings = {};
    store.jwt = "test-token";
    store.editMode = false;
    store.regionEditing = null;
    const el = await fixture(html`<site-region name="header"></site-region>`);
    await waitUntil(() => el.available, "offered");
    // an empty region says what it takes
    const chip = el.shadowRoot.querySelector(
      '[data-testid="site-region-edit"]',
    );
    expect(chip.getAttribute("aria-label")).to.equal("Add to Header");
    store.editMode = true;
    await waitUntil(() => !el.available, "not in edit mode");
    store.editMode = false;
    store.regionEditing = "footerPrimary";
    await new Promise((resolve) => requestAnimationFrame(resolve));
    await waitUntil(() => !el.available, "not while another region is open");
  });

  it("draws nothing at rest: an empty region says what it takes when pointed at", async () => {
    store.appSettings = {};
    store.jwt = "test-token";
    store.editMode = false;
    store.regionEditing = null;
    const el = await fixture(html`<site-region name="header"></site-region>`);
    await waitUntil(() => el.available && el.empty, "offered, empty");
    await el.updateComplete;
    const ghost = el.shadowRoot.querySelector(".ghost");
    const chip = el.shadowRoot.querySelector(
      '[data-testid="site-region-edit"]',
    );
    expect(ghost.textContent).to.equal("Add to Header");
    // the test browser has a fine pointer, not over the region
    expect(getComputedStyle(ghost).opacity).to.equal("0");
    expect(getComputedStyle(chip).opacity).to.equal("0");
    expect(getComputedStyle(el).outlineStyle).to.equal("none");
    // still there to point at
    expect(el.getBoundingClientRect().height).to.be.greaterThan(0);
    // keyboard: tabbing to the pencil shows it all
    chip.focus();
    expect(getComputedStyle(ghost).opacity).to.equal("1");
    expect(getComputedStyle(chip).opacity).to.equal("1");
  });

  it("opens a record asked for away from the page, once its page is in view", async () => {
    store.appSettings = {};
    store.jwt = "test-token";
    store.editMode = false;
    store.regionEditing = null;
    const savedManifest = store.manifest;
    const savedActive = store.activeId;
    store.manifest = MANIFEST;
    store.activeId = "home";
    store.regionRecords = RECORDS.map((r) => Object.assign({}, r));
    const el = await fixture(
      html`<site-region name="footerPrimary"></site-region>`,
    );
    await waitUntil(() => el.available, "offered");
    // asked for on another page: this page's region leaves it
    store.requestRegionEdit(
      { name: "footerPrimary", id: "about-note", pageId: "about" },
      "",
      60000,
    );
    await new Promise((resolve) => requestAnimationFrame(resolve));
    expect(el.editing).to.equal(false);
    expect(store.regionEditRequest).to.not.equal(null);
    // the page asked for comes into view: the region opens on that record
    store.activeId = "about";
    await waitUntil(() => el.editing, "opened");
    expect(store.regionEditRequest).to.equal(null);
    const editor = el.querySelector("site-region-editor");
    await waitUntil(
      () => editor._rows && editor._rows.length === 2,
      "records in the editor",
    );
    const asked = editor._rows.find((row) => row.key === "about-note");
    await waitUntil(
      () => HAXStore.activeHaxBody === asked.body,
      "HAX works in the record asked for",
      { timeout: 4000 },
    );
    editor._cancel();
    store.manifest = savedManifest;
    store.activeId = savedActive;
  });

  it("a request no region takes lapses with what it says", async () => {
    const savedToast = store.toast;
    const said = [];
    store.toast = (message) => said.push(message);
    const request = store.requestRegionEdit(
      { name: "sidebarSecond", id: null, pageId: null },
      "Second sidebar isn't on this page",
      20,
    );
    expect(store.regionEditRequest).to.equal(request);
    await waitUntil(() => store.regionEditRequest === null, "lapsed");
    expect(said).to.deep.equal(["Second sidebar isn't on this page"]);
    store.toast = savedToast;
  });

  it("steps back while something else is edited, with the page's content", async () => {
    store.appSettings = {};
    store.jwt = "test-token";
    store.editMode = false;
    store.regionEditing = null;
    const host = await fixture(
      html`<div>
        <site-region name="header"></site-region>
        <site-region name="footerPrimary"></site-region>
      </div>`,
    );
    const [header, footer] = host.querySelectorAll("site-region");
    await waitUntil(() => header.available && footer.available, "offered");
    expect(header.dimmed).to.equal(false);
    expect(getComputedStyle(header).opacity).to.equal("1");
    // a region open: the others and the page's content step back
    store.regionEditing = "footerPrimary";
    await waitUntil(() => header.dimmed, "the other region dims");
    expect(footer.dimmed).to.equal(false);
    expect(getComputedStyle(header).opacity).to.equal("0.5");
    expect(getComputedStyle(header).pointerEvents).to.equal("none");
    expect(document.body.hasAttribute("data-haxcms-region-editing")).to.equal(
      true,
    );
    // the page's content: the theme's light DOM, outside named slots
    const builder = document.createElement("haxcms-site-builder");
    const theme = document.createElement("div");
    const content = document.createElement("p");
    const slotted = document.createElement("p");
    slotted.setAttribute("slot", "named");
    theme.append(content, slotted);
    builder.appendChild(theme);
    document.body.appendChild(builder);
    expect(getComputedStyle(content).opacity).to.equal("0.5");
    expect(getComputedStyle(slotted).opacity).to.equal("1");
    // the page edited: every region steps back, the page's content doesn't
    store.regionEditing = null;
    store.editMode = true;
    await waitUntil(() => header.dimmed && footer.dimmed, "all regions dim");
    expect(document.body.hasAttribute("data-haxcms-region-editing")).to.equal(
      false,
    );
    expect(getComputedStyle(content).opacity).to.equal("1");
    // inside a part its theme already dims, a region isn't dimmed again
    footer.style.setProperty("--haxcms-site-region-dimmed-opacity", "1");
    expect(getComputedStyle(footer).opacity).to.equal("1");
    store.editMode = false;
    await waitUntil(() => !header.dimmed && !footer.dimmed, "back");
    builder.remove();
  });

  it("is never offered to visitors", async () => {
    store.jwt = null;
    const el = await fixture(html`<site-region name="header"></site-region>`);
    await el.updateComplete;
    await new Promise((resolve) => requestAnimationFrame(resolve));
    expect(el.available).to.equal(false);
    expect(
      el.shadowRoot.querySelector('[data-testid="site-region-edit"]'),
    ).to.equal(null);
  });
});

describe("site-region-editor and the top bar's Save and Cancel", () => {
  let saved;
  let calls;
  beforeEach(() => {
    saved = {
      regionRecords: store.regionRecords,
      regionEditing: store.regionEditing,
      load: store.loadRegionRecords,
      call: MicroFrontendRegistry.call,
      context: globalThis.HAXCMSContext,
      haxEditMode: HAXStore.editMode,
      haxBody: HAXStore.activeHaxBody,
      toast: store.toast,
      sound: store.playSound,
    };
    store.regionRecords = RECORDS.map((r) => Object.assign({}, r));
    store.loadRegionRecords = () => Promise.resolve(store.regionRecords);
    store.toast = () => {};
    store.playSound = () => {};
    globalThis.HAXCMSContext = "";
    calls = [];
    MicroFrontendRegistry.call = async (name) => {
      calls.push(name);
      return { status: 200, data: {} };
    };
  });
  afterEach(() => {
    store.regionRecords = saved.regionRecords;
    store.regionEditing = saved.regionEditing;
    store.loadRegionRecords = saved.load;
    store.toast = saved.toast;
    store.playSound = saved.sound;
    MicroFrontendRegistry.call = saved.call;
    globalThis.HAXCMSContext = saved.context;
    HAXStore.editMode = saved.haxEditMode;
    HAXStore.activeHaxBody = saved.haxBody;
  });

  async function open() {
    const el = await fixture(
      html`<site-region-editor name="footerPrimary"></site-region-editor>`,
    );
    el.pageId = "about";
    await el.open(RECORDS.map((r) => Object.assign({}, r)));
    return el;
  }

  it("never empties a record HAX has not loaded yet", async () => {
    const el = await open();
    // Save pressed before the content has reached HAX
    el._rows.forEach((row) => {
      row.imported = false;
    });
    el._rowChanged(el._rows[0], "title", "Renamed early");
    const writes = await el._changes();
    expect(writes.length).to.equal(1);
    expect(writes[0].record.content).to.equal("<p>Call 555-0100</p>");
    el._cancel();
  });

  it("has no Save, Cancel or Blocks of its own", async () => {
    const el = await open();
    await el.updateComplete;
    ["save", "cancel", "blocks"].forEach((name) => {
      expect(
        el.shadowRoot.querySelector(
          `[data-testid="site-region-editor-${name}"]`,
        ),
        name,
      ).to.equal(null);
    });
    expect(
      el.shadowRoot.querySelector('[data-testid="site-region-editor-add"]'),
    ).to.not.equal(null);
    el._cancel();
  });

  it("saves on haxcms-region-save and closes", async () => {
    const el = await open();
    el._rowChanged(el._rows[0], "title", "From the bar");
    let closed = null;
    el.addEventListener("site-region-editor-closed", (e) => {
      closed = e.detail;
    });
    globalThis.dispatchEvent(new CustomEvent("haxcms-region-save"));
    await waitUntil(() => closed !== null, "closed by the bar's Save");
    expect(closed).to.deep.equal({ saved: true });
    expect(calls).to.deep.equal(["@site/saveEntityRecord"]);
    expect(store.regionEditing).to.equal(null);
  });

  it("cancels on haxcms-region-cancel, and stops listening once closed", async () => {
    const el = await open();
    let closes = 0;
    el.addEventListener("site-region-editor-closed", () => {
      closes++;
    });
    globalThis.dispatchEvent(new CustomEvent("haxcms-region-cancel"));
    expect(closes).to.equal(1);
    expect(store.regionEditing).to.equal(null);
    // nothing listens now: no second close, nothing written (a save
    // would call the registry before its first await returns)
    globalThis.dispatchEvent(new CustomEvent("haxcms-region-cancel"));
    globalThis.dispatchEvent(new CustomEvent("haxcms-region-save"));
    expect(closes).to.equal(1);
    expect(el._saving).to.equal(false);
    expect(calls.length).to.equal(0);
  });
});
