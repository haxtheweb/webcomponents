import { expect } from "@open-wc/testing";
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
});
