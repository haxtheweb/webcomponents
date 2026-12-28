// The editor lists site-view from its settings file alone. Importing the
// element for them put video-player, media-playlist and a dozen more in
// front of everyone who signs in.
import { expect } from "@open-wc/testing";

const load = (rel) => fetch(new URL(rel, import.meta.url));

describe("site-view settings", () => {
  it("offer every display mode the renderer knows, by the same name", async () => {
    const { RENDERER_OPTIONS } =
      await import("../lib/core/utils/haxcms-views-render-utility.js");
    const { SiteView } =
      await import("../lib/ui-components/magic/site-view.js");
    const props = await (await fetch(SiteView.haxProperties)).json();
    const renderer = props.settings.configure.find(
      (field) => field.property === "renderer",
    );
    expect(renderer.options).to.deep.equal(
      Object.fromEntries(RENDERER_OPTIONS.map((o) => [o.value, o.text])),
    );
  });
  it("the editor UI does not import the element", async () => {
    const source = await (
      await load("../lib/core/haxcms-site-editor-ui.js")
    ).text();
    expect(source).to.not.match(/magic\/site-view\.js/);
    expect(source).to.contain("magic/site-view.haxProperties.json");
  });
});
