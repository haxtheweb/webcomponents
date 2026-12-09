import { fixture, expect, html, waitUntil } from "@open-wc/testing";
import "../lib/core/haxcms-seo-admin-dialog.js";
import { forgetLineage, fetchLineage } from "../lib/core/utils/site-lineage.js";

// A remix of ShareAlike work says so where its license is chosen
// (haxtheweb/issues#2743, kit-schema "Rules a Workbench keeps for lineage").

const ENTRY = {
  title: "Intro to the Web",
  source: "https://course.example.edu/intro-to-the-web/",
  author: { name: "Example University" },
  license: {
    id: "CC-BY-SA-4.0",
    url: "https://creativecommons.org/licenses/by-sa/4.0/",
  },
  modified: false,
  date: "2026-09-01",
};

const licenseField = (el) => {
  for (const group of el.groups || []) {
    for (const field of group.fields || []) {
      if (field.property === "manifest-license") {
        return field;
      }
    }
  }
  return null;
};

describe("haxcms-seo-admin-dialog and a ShareAlike lineage", () => {
  let original;
  let context;
  beforeEach(() => {
    original = globalThis.fetch;
    context = globalThis.HAXCMSContext;
    globalThis.HAXCMSContext = "published";
    forgetLineage();
  });
  afterEach(() => {
    globalThis.fetch = original;
    globalThis.HAXCMSContext = context;
    forgetLineage();
  });

  const withLineage = (entries) => {
    globalThis.fetch = async (url) =>
      String(url) === "_config/lineage.json" && entries
        ? new Response(JSON.stringify({ entries }), { status: 200 })
        : new Response("", { status: 404 });
  };

  it("adds the ShareAlike note to the license field", async () => {
    withLineage([ENTRY]);
    const el = await fixture(
      html`<haxcms-seo-admin-dialog></haxcms-seo-admin-dialog>`,
    );
    el.refreshFromManifest({ title: "Remix", license: "by-sa", metadata: {} });
    await waitUntil(
      () =>
        licenseField(el) &&
        licenseField(el).description.indexOf("ShareAlike") !== -1,
      "the license field names ShareAlike",
    );
  });

  it("leaves the license field as it was for a site with no lineage", async () => {
    withLineage(null);
    const el = await fixture(
      html`<haxcms-seo-admin-dialog></haxcms-seo-admin-dialog>`,
    );
    el.refreshFromManifest({ title: "Own", license: "by", metadata: {} });
    await fetchLineage();
    await el.updateComplete;
    expect(licenseField(el).description).to.equal(
      "License applied to your site content",
    );
  });
});
