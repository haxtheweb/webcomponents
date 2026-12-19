import { fixture, expect, html, waitUntil } from "@open-wc/testing";
import "../lib/core/haxcms-seo-admin-dialog.js";
import { forgetLineage, fetchLineage } from "../lib/core/utils/site-lineage.js";

// Attribution is opt in, next to the license (haxtheweb/issues#2743): only
// a site that turned it on is asked for its lineage; while it holds one the
// switch is locked on, and a remix of ShareAlike work says so where its
// license is chosen (kit-schema "Rules a Workbench keeps for lineage").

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

const fieldOf = (el, property) => {
  for (const group of el.groups || []) {
    for (const field of group.fields || []) {
      if (field.property === property) {
        return field;
      }
    }
  }
  return null;
};
const licenseField = (el) => fieldOf(el, "manifest-license");
const attributionField = (el) =>
  fieldOf(el, "manifest-metadata-site-settings-attribution");
const OPTED_IN = { site: { settings: { attribution: true } } };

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

  let asks = 0;
  const withLineage = (entries) => {
    asks = 0;
    globalThis.fetch = async (url) => {
      if (String(url) === "_config/lineage.json") {
        asks++;
      }
      return String(url) === "_config/lineage.json" && entries
        ? new Response(JSON.stringify({ entries }), { status: 200 })
        : new Response("", { status: 404 });
    };
  };

  // the attribution switch, drawn by simple-fields like the tray's fields
  const attributionInput = async (el) => {
    const pick = () => {
      const form = el.shadowRoot.querySelector(
        'simple-fields[data-field="manifest-metadata-site-settings-attribution"]',
      );
      return form ? form.querySelector("simple-fields-field") : null;
    };
    await waitUntil(pick, "the attribution switch is drawn");
    return pick();
  };

  it("adds the ShareAlike note to the license field", async () => {
    withLineage([ENTRY]);
    const el = await fixture(
      html`<haxcms-seo-admin-dialog></haxcms-seo-admin-dialog>`,
    );
    el.refreshFromManifest({
      title: "Remix",
      license: "by-sa",
      metadata: OPTED_IN,
    });
    await waitUntil(
      () =>
        licenseField(el) &&
        licenseField(el).description.indexOf("ShareAlike") !== -1,
      "the license field names ShareAlike",
    );
    // it holds a lineage, so attribution is locked on
    expect(attributionField(el).locked).to.equal(true);
    await el.updateComplete;
    const toggle = await attributionInput(el);
    expect(toggle.disabled).to.equal(true);
    expect(toggle.value).to.equal(true);
    expect(el._buildSavePayload().attribution).to.equal(true);
  });

  it("never asks a site that hasn't turned attribution on, and lets it opt in", async () => {
    withLineage([ENTRY]);
    const el = await fixture(
      html`<haxcms-seo-admin-dialog></haxcms-seo-admin-dialog>`,
    );
    el.refreshFromManifest({ title: "Own", license: "by", metadata: {} });
    await el.updateComplete;
    expect(asks).to.equal(0);
    expect(attributionField(el).locked).to.equal(false);
    const toggle = await attributionInput(el);
    expect(toggle.value).to.not.equal(true);
    expect(el._buildSavePayload().attribution).to.equal(false);
    toggle.value = true;
    await waitUntil(
      () => el._buildSavePayload().attribution === true,
      "switching attribution on is staged",
    );
  });

  it("leaves the license field as it was for an opted-in site with no lineage", async () => {
    withLineage(null);
    const el = await fixture(
      html`<haxcms-seo-admin-dialog></haxcms-seo-admin-dialog>`,
    );
    el.refreshFromManifest({ title: "Own", license: "by", metadata: OPTED_IN });
    await fetchLineage();
    await el.updateComplete;
    expect(licenseField(el).description).to.equal(
      "License applied to your site content",
    );
    // opted in with no lineage: the switch stays free to turn off
    expect(attributionField(el).locked).to.equal(false);
  });
});
