import { expect } from "@open-wc/testing";
import { store } from "../lib/core/haxcms-site-store.js";
import {
  createEditSiteTitleProgram,
  createEditSiteDescriptionProgram,
  createEditSiteIconProgram,
} from "../lib/core/utils/EditSiteDetailsProgram.js";

// The Merlin programs that edit the site's title, description and icon.
// Each result is run the way super-daemon runs it
// (value.target[value.method](...value.args)) and must dispatch
// haxcms-save-site-details with one operation and one field, which
// haxcms-site-editor.saveSiteDetails() forwards to @site/updateSiteDetails.

const SAVE_EVENT = "haxcms-save-site-details";
const savedManifest = store.manifest;

function run(result) {
  const seen = [];
  const listen = (e) => seen.push({ ...e.detail });
  globalThis.addEventListener(SAVE_EVENT, listen);
  result.value.target[result.value.method](...result.value.args);
  globalThis.removeEventListener(SAVE_EVENT, listen);
  return seen;
}

describe("Merlin site detail programs", () => {
  beforeEach(() => {
    store.manifest = {
      id: "merlin-site",
      title: "Merlin Site",
      description: "Where Merlin lives",
      metadata: { site: { name: "merlin-site" }, theme: {} },
      items: [],
    };
  });
  after(() => {
    store.manifest = savedManifest;
  });

  it("Rename this site saves the typed title, trimmed", async () => {
    const results = await createEditSiteTitleProgram(null)("  New title ");
    expect(results.length).to.equal(1);
    expect(results[0].title).to.equal("Save site title: New title");
    expect(run(results[0])).to.deep.equal([
      { operation: "setTitle", title: "New title" },
    ]);
  });

  it("Rename this site offers the current title when nothing is typed", async () => {
    const results = await createEditSiteTitleProgram(null)("");
    expect(run(results[0])).to.deep.equal([
      { operation: "setTitle", title: "Merlin Site" },
    ]);
  });

  it("Update site description saves the typed description", async () => {
    const results = await createEditSiteDescriptionProgram(null)("A place");
    expect(results[0].title).to.equal("Save site description: A place");
    expect(run(results[0])).to.deep.equal([
      { operation: "setDescription", description: "A place" },
    ]);
  });

  it("Update site description keeps $ patterns in the typed text literal", async () => {
    const results =
      await createEditSiteDescriptionProgram(null)("cost $& more");
    expect(results[0].title).to.equal("Save site description: cost $& more");
  });

  it("Update site icon lists matching icons that save setIcon", async () => {
    const { SimpleIconsetStore } =
      await import("@haxtheweb/simple-icon/lib/simple-iconset.js");
    SimpleIconsetStore.registerManifest([
      { name: "zzsite", icons: ["zz-site-alpha"] },
    ]);
    const results = await createEditSiteIconProgram(null)("zz-site");
    expect(results.map((r) => r.icon)).to.deep.equal(["zzsite:zz-site-alpha"]);
    expect(results[0].title).to.equal("Zz Site Alpha (zzsite:zz-site-alpha)");
    expect(run(results[0])).to.deep.equal([
      { operation: "setIcon", icon: "zzsite:zz-site-alpha" },
    ]);
  });

  it("Update site icon says so when nothing matches", async () => {
    const results = await createEditSiteIconProgram(null)("zzzz-no-such-icon");
    expect(results.length).to.equal(1);
    expect(results[0].eventName).to.equal("disabled");
  });
});
