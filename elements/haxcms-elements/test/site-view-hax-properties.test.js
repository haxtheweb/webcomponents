// The editor lists site-view from its settings alone. Importing the element
// for them put video-player, media-playlist and a dozen more in front of
// everyone who signs in.
import { expect } from "@open-wc/testing";
import { siteViewHaxProperties } from "../lib/ui-components/magic/site-view-hax-properties.js";

describe("site-view settings", () => {
  it("load without the element", () => {
    expect(customElements.get("site-view")).to.equal(undefined);
    const props = siteViewHaxProperties();
    expect(props.gizmo.title).to.equal("Site View");
    const renderer = props.settings.configure.find(
      (field) => field.property === "renderer",
    );
    expect(renderer.options.collection).to.equal("Collection");
  });
  it("are what the element reports", async () => {
    const { SiteView } =
      await import("../lib/ui-components/magic/site-view.js");
    expect(SiteView.haxProperties).to.deep.equal(siteViewHaxProperties());
  });
  it("the editor UI does not import the element", async () => {
    const source = await (
      await fetch(
        new URL("../lib/core/haxcms-site-editor-ui.js", import.meta.url),
      )
    ).text();
    expect(source).to.not.match(/magic\/site-view\.js/);
  });
});
