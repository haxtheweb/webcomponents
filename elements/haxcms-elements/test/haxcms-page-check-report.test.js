import { expect } from "@open-wc/testing";
import { MicroFrontendRegistry } from "@haxtheweb/micro-frontend-registry/micro-frontend-registry.js";
import {
  PAGE_CHECK_OPERATION,
  pageCheckCounts,
  reportPageCheck,
} from "../lib/core/utils/haxcms-page-check-report.js";

// Page check results for the workbench (haxtheweb/issues#3455)
describe("haxcms-page-check-report", () => {
  it("counts findings to fix and to review", () => {
    expect(
      pageCheckCounts({
        status: "fix",
        findings: [
          { status: "fix" },
          { status: "check" },
          { status: "fix" },
          null,
        ],
      }),
    ).to.deep.equal({ fix: 2, check: 1 });
    expect(pageCheckCounts(null)).to.deep.equal({ fix: 0, check: 0 });
  });

  it("sends nothing when there is nothing to report", async () => {
    expect(await reportPageCheck({}, "save")).to.equal(false);
  });

  it("sends nothing where the backend has no page check operation", async () => {
    const had = MicroFrontendRegistry.has(PAGE_CHECK_OPERATION);
    if (had) {
      return;
    }
    expect(
      await reportPageCheck({ "item-1": { fix: 1, check: 0 } }, "save"),
    ).to.equal(false);
  });

  it("sends the same counts for the same pages once (haxtheweb/issues#3542)", async () => {
    const had = MicroFrontendRegistry.has;
    const call = MicroFrontendRegistry.call;
    const sent = [];
    MicroFrontendRegistry.has = (name) => name === PAGE_CHECK_OPERATION;
    MicroFrontendRegistry.call = async (name, params) => {
      sent.push(params);
      return { status: 200 };
    };
    try {
      const pages = { "item-9": { fix: 2, check: 1 } };
      const first = reportPageCheck(pages, "insights");
      const second = reportPageCheck(
        { "item-9": { fix: 2, check: 1 } },
        "insights",
      );
      expect(await first).to.equal(true);
      expect(await second).to.equal(true);
      // different counts are sent
      await reportPageCheck({ "item-9": { fix: 0, check: 1 } }, "insights");
      const forItem = sent.filter((p) => p.pages && p.pages["item-9"]);
      expect(forItem).to.have.length(2);
    } finally {
      MicroFrontendRegistry.has = had;
      MicroFrontendRegistry.call = call;
    }
  });
});
