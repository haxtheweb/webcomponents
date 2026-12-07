import { expect } from "@open-wc/testing";
import "../lib/core/haxcms-editor-builder.js";

// The connection settings script loading is not proof the settings
// arrived: a sign-in page answering in its place loads too. The editor
// builder asks once more, then goes on without a backend instead of
// showing an editor that cannot save.
const fixture = (name) =>
  new URL(`./fixtures/connection-settings/${name}`, import.meta.url).href;

describe("haxcms-editor-builder connection settings", () => {
  let builder;
  let savedSettings;
  let warn;
  let warnings;
  beforeEach(() => {
    savedSettings = globalThis.appSettings;
    delete globalThis.appSettings;
    globalThis.__haxcmsConnectionSettingsPromise = null;
    globalThis.__connectionSettingsFixtureLoads = 0;
    globalThis.document
      .querySelectorAll("script[data-haxcms-connection-settings]")
      .forEach((s) => s.remove());
    builder = globalThis.document.createElement("haxcms-editor-builder");
    warnings = [];
    warn = console.warn;
    console.warn = (...args) => warnings.push(args.join(" "));
  });
  afterEach(() => {
    console.warn = warn;
    globalThis.appSettings = savedSettings;
    globalThis.__haxcmsConnectionSettingsPromise = null;
    globalThis.document
      .querySelectorAll("script[data-haxcms-connection-settings]")
      .forEach((s) => s.remove());
  });

  it("uses settings the script sets", async () => {
    const loaded = await builder._loadConnectionSettingsScript(
      fixture("sets-settings.js"),
    );
    expect(loaded).to.equal(true);
    expect(builder.__hasConnectionSettings).to.equal(true);
    expect(globalThis.__connectionSettingsFixtureLoads).to.equal(1);
  });

  it("asks once more when the script sets nothing, then goes on without", async () => {
    // the test page is a demo context, which counts as connected on its own
    builder.__hasConnectionSettings = false;
    const loaded = await builder._loadConnectionSettingsScript(
      fixture("sets-nothing.js"),
    );
    expect(loaded).to.equal(false);
    expect(builder.__hasConnectionSettings).to.equal(false);
    expect(globalThis.__connectionSettingsFixtureLoads).to.equal(2);
    expect(warnings.join("\n")).to.contain("connection settings did not load");
    // a later call may try again
    expect(globalThis.__haxcmsConnectionSettingsPromise).to.equal(null);
  });
});
