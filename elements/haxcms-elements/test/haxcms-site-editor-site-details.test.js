import { expect, waitUntil } from "@open-wc/testing";
import { toJS } from "mobx";
import { store } from "../lib/core/haxcms-site-store.js";
import { HAXCMSSiteEditor } from "../lib/core/haxcms-site-editor.js";
import { MicroFrontendRegistry } from "@haxtheweb/micro-frontend-registry/micro-frontend-registry.js";

// haxcms-site-editor.saveSiteDetails(): forwards one field to
// @site/updateSiteDetails and patches store.manifest in place from the
// response, so a theme's in-place controls and Merlin show the saved value
// without a reload. The banner operations touch theme.variables image and
// imageAlt (removing the banner removes its alt text too).

describe("haxcms-site-editor saveSiteDetails", () => {
  const savedManifest = store.manifest;
  let has;
  let call;
  let sent;
  let reply;
  // the editor's own strings and helpers, without rendering the editor
  const editor = {
    t: new HAXCMSSiteEditor().t,
    setProcessingVisual() {},
  };
  const save = (detail) =>
    HAXCMSSiteEditor.prototype.saveSiteDetails.call(editor, { detail });

  beforeEach(() => {
    store.manifest = {
      id: "site",
      title: "Site",
      description: "",
      metadata: {
        site: { name: "site" },
        theme: { variables: { icon: "icons:home" } },
      },
      items: [],
    };
    has = MicroFrontendRegistry.has;
    call = MicroFrontendRegistry.call;
    sent = [];
    MicroFrontendRegistry.has = (name) => name === "@site/updateSiteDetails";
    MicroFrontendRegistry.call = async (name, payload) => {
      sent.push(payload);
      return { status: 200, data: reply(payload) };
    };
  });
  afterEach(() => {
    MicroFrontendRegistry.has = has;
    MicroFrontendRegistry.call = call;
  });
  after(() => {
    store.manifest = savedManifest;
  });

  const variables = () => toJS(store.manifest.metadata.theme.variables);

  it("sends one banner field and patches theme variables in place", async () => {
    reply = (p) => ({
      operation: p.operation,
      title: "Site",
      description: "",
      icon: "icons:home",
      image: "files/b.jpg",
      imageAlt: "",
    });
    await save({ operation: "setImage", image: "files/b.jpg" });
    expect(sent).to.deep.equal([
      { operation: "setImage", image: "files/b.jpg" },
    ]);
    expect(variables()).to.deep.equal({
      icon: "icons:home",
      image: "files/b.jpg",
    });

    reply = (p) => ({ ...p, image: "files/b.jpg", imageAlt: "Hills" });
    await save({ operation: "setImageAlt", imageAlt: "Hills" });
    expect(variables().imageAlt).to.equal("Hills");

    // an empty alt is kept as a choice (a decorative banner)
    reply = (p) => ({ ...p, image: "files/b.jpg", imageAlt: "" });
    await save({ operation: "setImageAlt", imageAlt: "" });
    expect(variables().imageAlt).to.equal("");

    // removing the banner removes its alt text; the icon is untouched
    reply = (p) => ({ ...p, image: "", imageAlt: "" });
    await save({ operation: "setImage", image: "" });
    expect(variables()).to.deep.equal({ icon: "icons:home" });
  });

  it("sends every site operation's own value and patches where it lives", async () => {
    // [operation, the value's name, the value, where site.json keeps it]
    const cases = [
      ["setAuthorName", "authorName", "Jane", ["author", "name"]],
      ["setAuthorImage", "authorImage", "files/me.png", ["author", "image"]],
      [
        "setAuthorEmail",
        "authorEmail",
        "jane@example.com",
        ["author", "email"],
      ],
      [
        "setAuthorSocialLink",
        "authorSocialLink",
        "https://example.social/@jane",
        ["author", "socialLink"],
      ],
      [
        "setAuthorSocialLink2",
        "authorSocialLink2",
        "https://example.org/jane",
        ["author", "socialLink2"],
      ],
      ["setLogo", "logo", "files/logo.png", ["site", "logo"]],
      ["setLicense", "license", "cc0", [null, "license"]],
    ];
    const at = ([group, key]) => {
      const m = toJS(store.manifest);
      return group ? (m.metadata[group] || {})[key] : m[key];
    };
    for (const [operation, name, value, place] of cases) {
      sent = [];
      reply = (p) => ({ operation: p.operation, [name]: p[name] });
      const ok = await save({ operation, [name]: value });
      expect(ok, operation).to.equal(true);
      // the value went with the operation
      expect(sent, operation).to.deep.equal([{ operation, [name]: value }]);
      expect(at(place), operation).to.equal(value);
      // an empty answer removes it (the license is never empty)
      if (operation !== "setLicense") {
        reply = (p) => ({ operation: p.operation, [name]: "" });
        await save({ operation, [name]: "" });
        expect(at(place), `${operation} removed`).to.equal(undefined);
      }
    }
  });
});

// haxcms-site-editor._detailsSave(): a save that names an in-place address
// must match the allow-list (scope, operation, page) or nothing is sent; a
// matching one is toasted with the field's name and answered through respond.
describe("haxcms-site-editor in-place saves", () => {
  let toasts;
  let toast;
  let playSound;
  let sent;
  const editor = {
    t: new HAXCMSSiteEditor().t,
    saveSiteDetails: async (e, message) => {
      sent.push(["site", e.detail, message]);
      return true;
    },
    saveNodeDetails: async (e, message) => {
      sent.push(["page", e.detail, message]);
      return false;
    },
  };
  const save = (detail, scope) =>
    HAXCMSSiteEditor.prototype._detailsSave.call(editor, { detail }, scope);

  beforeEach(() => {
    toasts = [];
    sent = [];
    toast = store.toast;
    playSound = store.playSound;
    store.toast = (msg) => toasts.push(msg);
    store.playSound = () => {};
  });
  afterEach(() => {
    store.toast = toast;
    store.playSound = playSound;
  });

  it("sends an allowed address and names the field in the toast", async () => {
    const answers = [];
    const ok = await save(
      {
        operation: "setTitle",
        address: "site:title",
        title: "New",
        respond: (r) => answers.push(r),
      },
      "site",
    );
    expect(ok).to.equal(true);
    expect(answers).to.deep.equal([true]);
    expect(sent).to.deep.equal([
      ["site", { operation: "setTitle", title: "New" }, "Site title saved"],
    ]);
    // a failed page save is answered false
    const pageAnswers = [];
    await save(
      {
        operation: "setDescription",
        address: "page:description:about",
        description: "x",
        id: "about",
        idOrSlug: "about",
        respond: (r) => pageAnswers.push(r),
      },
      "page",
    );
    expect(pageAnswers).to.deep.equal([false]);
    expect(sent[1][2]).to.equal("Page description saved");
  });

  it("refuses an address that does not match what it sends", async () => {
    const refused = [
      [{ operation: "setTitle", address: "site:content", title: "x" }, "site"],
      // operation smuggled under an allowed address
      [{ operation: "setImage", address: "site:title", image: "x" }, "site"],
      // page address sent as a site save
      [
        { operation: "setTitle", address: "page:title:about", title: "x" },
        "site",
      ],
      // a different page than the address names
      [
        {
          operation: "setTitle",
          address: "page:title:about",
          title: "x",
          id: "other",
          idOrSlug: "other",
        },
        "page",
      ],
    ];
    for (const [detail, scope] of refused) {
      const answers = [];
      detail.respond = (r) => answers.push(r);
      expect(await save(detail, scope)).to.equal(false);
      expect(answers).to.deep.equal([false]);
    }
    expect(sent).to.deep.equal([]);
    expect(toasts.length).to.equal(refused.length);
  });

  it("never sends a site operation the backends do not define", async () => {
    const ok = await HAXCMSSiteEditor.prototype.saveSiteDetails.call(editor, {
      detail: { operation: "setContent", content: "x" },
    });
    expect(ok).to.equal(false);
    expect(toasts).to.deep.equal(["That value cannot be changed in place."]);
  });

  it("refuses every in-place save while the page is open in HAX", async () => {
    const editMode = store.editMode;
    store.editMode = true;
    const answers = [];
    const ok = await save(
      {
        operation: "setTitle",
        address: "page:title:about",
        title: "x",
        id: "about",
        idOrSlug: "about",
        respond: (r) => answers.push(r),
      },
      "page",
    );
    expect(ok).to.equal(false);
    expect(answers).to.deep.equal([false]);
    expect(sent).to.deep.equal([]);
    expect(toasts).to.deep.equal([
      "Save or cancel your page edits first, then change this in place.",
    ]);
    // the editor's own saves (no address) still go through
    await save({ operation: "setDescription", description: "d" }, "site");
    expect(sent.length).to.equal(1);
    store.editMode = editMode;
  });

  it("keeps saves without an address working as before", async () => {
    await save({ operation: "setDescription", description: "d" }, "site");
    expect(sent).to.deep.equal([
      ["site", { operation: "setDescription", description: "d" }, null],
    ]);
  });
});

// haxtheweb/issues#3542 D9: unlocking toasted "Page details saved"; the
// response handler never saw which operation was asked for
describe("haxcms-site-editor saveNodeDetails toast", () => {
  let has;
  let call;
  let toast;
  let playSound;
  let allows;
  let toasts;
  const savedManifest = store.manifest;
  // the editor's own methods and strings, without rendering it (own data
  // properties, so Lit's reactive setters are never reached)
  const editor = Object.create(HAXCMSSiteEditor.prototype, {
    t: { value: new HAXCMSSiteEditor().t },
    setProcessingVisual: { value() {} },
    dispatchEvent: { value: () => true },
  });
  beforeEach(() => {
    store.manifest = {
      id: "site",
      title: "Site",
      metadata: { site: { name: "site" } },
      items: [
        {
          id: "item-1",
          title: "One",
          slug: "one",
          location: "pages/one/index.html",
          parent: null,
          order: 0,
          indent: 0,
          metadata: { locked: true },
        },
      ],
    };
    has = MicroFrontendRegistry.has;
    call = MicroFrontendRegistry.call;
    toast = store.toast;
    playSound = store.playSound;
    allows = store.platformAllows;
    toasts = [];
    store.platformAllows = () => true;
    store.toast = (msg) => toasts.push(msg);
    store.playSound = () => {};
    MicroFrontendRegistry.has = (name) => name === "@site/updateItem";
    MicroFrontendRegistry.call = async (name, payload) => ({
      status: 200,
      data: {
        id: "item-1",
        metadata: { locked: payload.locked },
      },
    });
  });
  afterEach(() => {
    MicroFrontendRegistry.has = has;
    MicroFrontendRegistry.call = call;
    store.toast = toast;
    store.playSound = playSound;
    store.platformAllows = allows;
  });
  after(() => {
    store.manifest = savedManifest;
  });

  [
    [false, "Page unlocked"],
    [true, "Page locked"],
  ].forEach(([locked, said]) => {
    it(`says "${said}" when setLocked is ${locked}`, async () => {
      const ok = await editor.saveNodeDetails({
        detail: { id: "item-1", operation: "setLocked", locked },
      });
      expect(ok).to.equal(true);
      await waitUntil(() => toasts.length > 0, "toasted", { timeout: 3000 });
      expect(toasts).to.deep.equal([said]);
    });
  });
});
