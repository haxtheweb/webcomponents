import { expect } from "@open-wc/testing";
import {
  HAXCMS_PLUGIN_TIERS,
  haxcmsPluginTier,
} from "../lib/core/utils/HAXCMSPluginTiers.js";

describe("HAXCMSPluginTiers", () => {
  it("maps registry tiers to Core, Optional, Installed and Site", () => {
    expect(haxcmsPluginTier("system-core")).to.equal("core");
    expect(haxcmsPluginTier("core")).to.equal("core");
    expect(haxcmsPluginTier("system-optional")).to.equal("optional");
    expect(haxcmsPluginTier("system-contrib")).to.equal("installed");
    expect(haxcmsPluginTier("site")).to.equal("site");
    expect(haxcmsPluginTier("site-contrib")).to.equal("site");
  });

  it("treats a missing or unknown tier as installed", () => {
    expect(haxcmsPluginTier()).to.equal("installed");
    expect(haxcmsPluginTier("")).to.equal("installed");
    expect(haxcmsPluginTier("something-new")).to.equal("installed");
  });

  it("lists every key the screens label", () => {
    expect(HAXCMS_PLUGIN_TIERS).to.deep.equal([
      "core",
      "optional",
      "installed",
      "site",
    ]);
  });
});
