import { expect } from "@open-wc/testing";
import { exportFileName } from "../lib/core/utils/export-file-name.js";

// haxtheweb/issues#3542 E8: one safe file name for every export format
describe("exportFileName", () => {
  it("drops characters a file name can't hold", () => {
    expect(exportFileName("e2eclaude1216 | Rerun page")).to.equal(
      "e2eclaude1216 - Rerun page",
    );
    expect(exportFileName('A: "B"? <c>*')).to.equal("A B c");
    expect(exportFileName("  ..hidden. ")).to.equal("hidden");
  });
  it("falls back when nothing usable is left", () => {
    expect(exportFileName("???", "my-site")).to.equal("my-site");
    expect(exportFileName("", "")).to.equal("export");
    expect(exportFileName("CON")).to.equal("CON-export");
  });
});
