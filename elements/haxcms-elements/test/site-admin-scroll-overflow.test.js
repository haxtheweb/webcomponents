import { fixture, expect, html, waitUntil } from "@open-wc/testing";
import { store } from "../lib/core/haxcms-site-store.js";
import "../lib/core/admin/haxcms-site-admin.js";
import "../lib/core/insights/haxcms-site-reports.js";

/**
 * A long Site dashboard report (Accessibility, Media, Links, Cadence,
 * Freshness) holds visually hidden helpers (.sr-only captions and live
 * regions, position: absolute) far down its list. They have to stay inside
 * the report's own scroller: when no scroller on the way up was positioned
 * they hung below the admin box and the whole dialog scrolled into empty
 * space under the admin.
 */
describe("site admin: a long section stays inside the admin box", () => {
  const MANIFEST = {
    title: "Overflow site",
    items: [{ id: "p1", title: "One", slug: "one", parent: null }],
    metadata: { site: { settings: {} } },
  };

  it("the report's scroller is the containing block for its helpers", async () => {
    store.manifest = JSON.parse(JSON.stringify(MANIFEST));
    const el = await fixture(
      html`<div style="height: 400px; display: flex; flex-direction: column">
        <haxcms-site-reports section="learning"></haxcms-site-reports>
      </div>`,
    );
    const reports = el.querySelector("haxcms-site-reports");
    await waitUntil(
      () => reports.shadowRoot && reports.shadowRoot.querySelector(".screen"),
      "reports screen rendered",
    );
    const screen = reports.shadowRoot.querySelector(".screen");
    expect(getComputedStyle(screen).position).to.equal("relative");
    // a hidden helper at the bottom of a long list stays in the scroller
    const filler = document.createElement("div");
    filler.style.height = "3000px";
    const helper = document.createElement("span");
    helper.style.cssText =
      "position: absolute; width: 1px; height: 1px; overflow: hidden";
    helper.textContent = "hidden helper";
    screen.append(filler, helper);
    expect(reports.scrollHeight).to.be.at.most(reports.clientHeight + 1);
    expect(el.scrollHeight).to.be.at.most(el.clientHeight + 1);
    expect(screen.scrollHeight).to.be.above(screen.clientHeight);
  });

  it("nothing a section draws grows the dialog's scroll", async () => {
    const wrap = await fixture(
      html`<div style="height: 500px; overflow: auto">
        <haxcms-site-admin
          style="--simple-modal-height: 548px; --simple-modal-titlebar-height: 48px"
        ></haxcms-site-admin>
      </div>`,
    );
    const admin = wrap.querySelector("haxcms-site-admin");
    expect(getComputedStyle(admin).overflowY).to.equal("clip");
    // an absolutely positioned helper far below the admin's bottom edge
    const stray = document.createElement("span");
    stray.style.cssText = "position: absolute; top: 2400px; height: 1px";
    admin.shadowRoot.append(stray);
    expect(wrap.scrollHeight).to.be.at.most(wrap.clientHeight + 1);
  });
});
