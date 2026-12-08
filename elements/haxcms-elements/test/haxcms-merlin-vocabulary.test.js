// Merlin vocabulary (haxtheweb/issues#3436): what an author types while
// viewing a page, and the command that should come first. Uses the real
// options haxcms-site-editor-ui defines and the real filter super-daemon-ui
// applies, so a renamed command or a lost tag shows up here.
import { fixture, expect, html, waitUntil } from "@open-wc/testing";
import { render } from "lit";
import "../lib/core/haxcms-site-editor-ui.js";
import { store } from "../lib/core/haxcms-site-store.js";
import { SuperDaemonInstance } from "@haxtheweb/super-daemon/super-daemon.js";
import "@haxtheweb/super-daemon/lib/super-daemon-ui.js";

// query -> path of the command that should rank first
const VOCABULARY = [
  ["outline", "CMS/admin/structure"],
  ["structure", "CMS/admin/structure"],
  ["accessibility", "CMS/admin/reports/accessibility"],
  ["alt text", "CMS/admin/reports/accessibility"],
  ["delete page", "CMS/action/delete/page"],
  ["publish", "CMS/action/publish/page"],
  ["unpublish", "CMS/action/publish/page"],
  ["logo", "CMS/admin/appearance"],
  ["color", "CMS/admin/appearance"],
  ["palette", "CMS/admin/appearance"],
  ["dashboard", "CMS/admin/reports"],
  ["workbench", "CMS/user/workbench"],
  ["download", "CMS/export/page"],
  ["shortcuts", "CMS/help/keyboard-shortcuts"],
  // regions are easy to miss (haxtheweb/issues#3408)
  ["regions", "CMS/admin/regions"],
  ["footer", "CMS/admin/regions"],
  ["sidebar", "CMS/admin/regions"],
];

describe("Merlin vocabulary while viewing a page", function () {
  this.timeout(20000);
  let element;
  let ui;
  let savedJwt;

  before(async () => {
    savedJwt = store.jwt;
    store.jwt = "vocabulary-test-jwt";
    element = await fixture(
      html`<haxcms-site-editor-ui></haxcms-site-editor-ui>`,
    );
    await element.updateComplete;
    await waitUntil(
      () =>
        SuperDaemonInstance.allItems.some(
          (i) => i.path === "CMS/admin/structure",
        ),
      "editor defined its Merlin commands",
    );
    ui = await fixture(html`<super-daemon-ui></super-daemon-ui>`);
  });

  after(() => {
    store.jwt = savedJwt;
  });

  function search(query) {
    const items = SuperDaemonInstance.filterItems(
      SuperDaemonInstance.allItems,
      SuperDaemonInstance.context,
    );
    return ui._computeFiltered(items, "index", query, false, true);
  }

  VOCABULARY.forEach(([query, path]) => {
    it(`"${query}" puts ${path} first`, () => {
      const results = search(query);
      expect(results.length, `"${query}" finds something`).to.be.greaterThan(0);
      expect(
        results[0].path,
        `"${query}" top results: ${results
          .slice(0, 4)
          .map((r) => r.title)
          .join(" | ")}`,
      ).to.equal(path);
    });
  });

  it('"logo" does not put Log out first', () => {
    expect(search("logo")[0].path).to.not.equal("CMS/user/logout");
  });

  it("admin commands say Site Settings, not Admin", () => {
    const admin = SuperDaemonInstance.allItems.filter(
      (i) => typeof i.path === "string" && i.path.indexOf("CMS/admin/") === 0,
    );
    expect(admin.length).to.be.greaterThan(3);
    admin.forEach((i) => {
      expect(i.title, i.path).to.not.match(/^Admin -/);
    });
  });

  describe("no results", () => {
    function slotLabels(term) {
      const host = document.createElement("div");
      render(SuperDaemonInstance.noResultsSlot(term), host);
      return [...host.querySelectorAll("simple-toolbar-button")].map((b) =>
        b.getAttribute("label"),
      );
    }

    it("offers to edit the page for a content search while viewing", () => {
      element.pageAllowed = true;
      const labels = slotLabels("video");
      expect(labels).to.include("Edit this page to add video");
    });

    it("suggests searches that work instead of a blank list", () => {
      const labels = slotLabels("zzzz");
      expect(labels).to.include.members(["page", "structure", "settings"]);
    });

    it("does not offer edit mode while already editing", async () => {
      element.pageAllowed = true;
      element.editMode = true;
      const labels = slotLabels("video");
      element.editMode = false;
      expect(labels).to.not.include("Edit this page to add video");
    });
  });
});
