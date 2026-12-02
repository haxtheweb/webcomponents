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
});
