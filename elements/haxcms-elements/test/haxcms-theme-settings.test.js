import { fixture, expect, html, waitUntil } from "@open-wc/testing";
import { MicroFrontendRegistry } from "@haxtheweb/micro-frontend-registry/micro-frontend-registry.js";
import { store } from "../lib/core/haxcms-site-store.js";
import { HAXCMSLitElementTheme } from "../lib/core/HAXCMSLitElementTheme.js";
import {
  fetchThemeSettings,
  THEME_SETTINGS_CHANGED,
} from "../lib/core/utils/site-theme-settings.js";
import "../lib/core/haxcms-appearance-admin-dialog.js";

// theme settings (haxtheweb/issues#3467): the values a site saved for a
// theme's settings form, read by the theme and edited under Appearance

class SettingsTestTheme extends HAXCMSLitElementTheme {
  static get tag() {
    return "settings-test-theme";
  }
  static get hasThemeSettings() {
    return true;
  }
}
globalThis.customElements.define(SettingsTestTheme.tag, SettingsTestTheme);

class PlainTestTheme extends HAXCMSLitElementTheme {
  static get tag() {
    return "plain-test-theme";
  }
}
globalThis.customElements.define(PlainTestTheme.tag, PlainTestTheme);

const FIELDS = [
  { property: "tagline", title: "Tagline", inputMethod: "textfield" },
  { property: "counter", title: "Show a hit counter", inputMethod: "boolean" },
];

describe("theme settings", () => {
  let saved;
  let fetched;
  beforeEach(() => {
    saved = {
      fetch: globalThis.fetch,
      context: globalThis.HAXCMSContext,
      call: MicroFrontendRegistry.call,
      has: MicroFrontendRegistry.has,
      manifest: store.manifest,
      toast: store.toast,
    };
    fetched = [];
    globalThis.fetch = async (url) => {
      fetched.push(String(url));
      if (String(url) === "_config/themes/settings-test-theme.json") {
        return new Response(
          JSON.stringify({ values: { tagline: "Static" }, schemaVersion: 1 }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      if (String(url) === "x/api/v1/themes/settings-test-theme/settings") {
        return new Response(
          JSON.stringify({
            status: 200,
            data: { values: { tagline: "Live" } },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      return new Response("", { status: 404 });
    };
    globalThis.HAXCMSContext = "";
  });
  afterEach(() => {
    globalThis.fetch = saved.fetch;
    globalThis.HAXCMSContext = saved.context;
    MicroFrontendRegistry.call = saved.call;
    MicroFrontendRegistry.has = saved.has;
    store.manifest = saved.manifest;
    store.toast = saved.toast;
  });

  it("reads the published file on a static host", async () => {
    expect(await fetchThemeSettings("settings-test-theme")).to.deep.equal({
      tagline: "Static",
    });
  });

  it("reads the site API on a live server", async () => {
    globalThis.HAXCMSContext = "nodejs";
    expect(await fetchThemeSettings("settings-test-theme")).to.deep.equal({
      tagline: "Live",
    });
  });

  it("is {} for a theme with no file and for a name that is not a theme", async () => {
    expect(await fetchThemeSettings("other-theme")).to.deep.equal({});
    expect(await fetchThemeSettings("../site")).to.deep.equal({});
    expect(fetched).to.not.include("_config/themes/../site.json");
  });

  it("gives a theme that has settings its values as themeSettings", async () => {
    const el = await fixture(html`<settings-test-theme></settings-test-theme>`);
    await waitUntil(() => el.themeSettings.tagline === "Static");
    // the editor's save reaches the theme on the page without a reload
    globalThis.dispatchEvent(
      new CustomEvent(THEME_SETTINGS_CHANGED, {
        detail: { theme: "settings-test-theme", values: { tagline: "Saved" } },
      }),
    );
    expect(el.themeSettings).to.deep.equal({ tagline: "Saved" });
    // another theme's save is not this theme's
    globalThis.dispatchEvent(
      new CustomEvent(THEME_SETTINGS_CHANGED, {
        detail: { theme: "other-theme", values: { tagline: "Other" } },
      }),
    );
    expect(el.themeSettings.tagline).to.equal("Saved");
  });

  it("never asks for settings for a theme without a form", async () => {
    const el = await fixture(html`<plain-test-theme></plain-test-theme>`);
    await el.updateComplete;
    expect(el.themeSettings).to.deep.equal({});
    expect(fetched.filter((url) => url.indexOf("plain-test-theme") !== -1)).to
      .be.empty;
  });

  it("shows the theme's form under Appearance and saves only what changed", async () => {
    store.manifest = {
      id: "theme-settings-site",
      title: "Theme settings site",
      metadata: {
        site: { name: "theme-settings-site" },
        theme: { element: "settings-test-theme", variables: {} },
      },
      items: [],
    };
    store.toast = () => {};
    const calls = [];
    MicroFrontendRegistry.has = (name) =>
      name === "@site/getThemeSettings" || name === "@site/saveThemeSettings";
    MicroFrontendRegistry.call = async (name, params) => {
      calls.push([name, params]);
      if (name === "@site/getThemeSettings") {
        return {
          status: 200,
          data: {
            theme: params.themeName,
            fields: FIELDS,
            values: { tagline: "Hello", counter: true },
            saved: false,
          },
        };
      }
      if (name === "@site/saveThemeSettings") {
        return {
          status: 200,
          data: { values: { tagline: "Hi", counter: true } },
        };
      }
      return { status: 404, data: null };
    };
    let themeHeard = null;
    const listen = (e) => {
      themeHeard = e.detail;
    };
    globalThis.addEventListener(THEME_SETTINGS_CHANGED, listen);
    let manifestPayload = null;
    const onSave = (e) => {
      manifestPayload = e.detail;
      e.preventDefault();
    };
    globalThis.addEventListener("haxcms-save-appearance-settings", onSave);
    try {
      const el = await fixture(
        html`<haxcms-appearance-admin-dialog
          in-shell
        ></haxcms-appearance-admin-dialog>`,
      );
      await waitUntil(() => el.groups.some((g) => g.key === "themeSettings"));
      // rebuilding the groups (the theme registry loading) keeps the form
      // without asking again
      el.refreshFromManifest();
      expect(el.groups.some((g) => g.key === "themeSettings")).to.equal(true);
      expect(
        calls.filter((c) => c[0] === "@site/getThemeSettings").length,
      ).to.equal(1);
      // refreshFromManifest ignores value changes until its next tick
      await waitUntil(() => !el.__valueChangeLock);
      const keys = el.groups.map((g) => g.key);
      // right under Theme
      expect(keys.indexOf("themeSettings")).to.equal(keys.indexOf("theme") + 1);
      const group = el.groups.find((g) => g.key === "themeSettings");
      expect(group.fields.map((f) => f.setting)).to.deep.equal([
        "tagline",
        "counter",
      ]);
      expect(el.values["themeSettings-tagline"]).to.equal("Hello");
      expect(el.changedFields).to.be.empty;
      el._onFieldValueChanged({
        detail: { value: { "themeSettings-tagline": "Hi" } },
      });
      expect(el.changedFields).to.deep.equal(["Tagline"]);
      expect(el.save()).to.equal(true);
      await waitUntil(() => themeHeard !== null);
      const save = calls.find((c) => c[0] === "@site/saveThemeSettings");
      expect(save[1]).to.deep.equal({
        themeName: "settings-test-theme",
        values: { tagline: "Hi" },
      });
      expect(themeHeard).to.deep.equal({
        theme: "settings-test-theme",
        values: { tagline: "Hi", counter: true },
      });
      // the manifest save never carries theme settings
      expect(
        Object.keys(manifestPayload.manifest.theme).some((key) =>
          key.startsWith("themeSettings-"),
        ),
      ).to.equal(false);
      await waitUntil(() => el.changedFields.length === 0);
    } finally {
      globalThis.removeEventListener(THEME_SETTINGS_CHANGED, listen);
      globalThis.removeEventListener("haxcms-save-appearance-settings", onSave);
    }
  });

  it("has no theme settings group when the backend has no form for the theme", async () => {
    store.manifest = {
      id: "theme-settings-site",
      title: "Theme settings site",
      metadata: {
        site: { name: "theme-settings-site" },
        theme: { element: "plain-test-theme", variables: {} },
      },
      items: [],
    };
    MicroFrontendRegistry.has = (name) => name === "@site/getThemeSettings";
    let asked = 0;
    MicroFrontendRegistry.call = async () => {
      asked += 1;
      return { status: 404, data: null, message: "Theme not found" };
    };
    const el = await fixture(
      html`<haxcms-appearance-admin-dialog
        in-shell
      ></haxcms-appearance-admin-dialog>`,
    );
    await waitUntil(() => asked > 0);
    await el.updateComplete;
    expect(el.groups.some((g) => g.key === "themeSettings")).to.equal(false);
  });
  it("never asks for the settings of a shipped theme that has none (haxtheweb/issues#3542 E6)", async () => {
    store.manifest = {
      id: "theme-settings-site",
      title: "Theme settings site",
      metadata: {
        site: { name: "theme-settings-site" },
        theme: { element: "clean-portfolio-theme", variables: {} },
      },
      items: [],
    };
    MicroFrontendRegistry.has = (name) => name === "@site/getThemeSettings";
    let asked = 0;
    MicroFrontendRegistry.call = async () => {
      asked += 1;
      return { status: 404, data: null };
    };
    const el = await fixture(
      html`<haxcms-appearance-admin-dialog
        in-shell
      ></haxcms-appearance-admin-dialog>`,
    );
    await waitUntil(() => el.groups.some((g) => g.key === "theme"));
    await el._loadThemeSettingsGroup("clean-portfolio-theme");
    expect(asked).to.equal(0);
    expect(el.groups.some((g) => g.key === "themeSettings")).to.equal(false);
  });
});
