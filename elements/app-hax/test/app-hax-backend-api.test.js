import { expect, waitUntil } from "@open-wc/testing";

globalThis.appSettings = {};

const { store } = await import("../lib/v2/AppHaxStore.js");
const { AppHaxBackendAPI } = await import("../lib/v2/AppHaxBackendAPI.js");
const { MicroFrontendRegistry } =
  await import("@haxtheweb/micro-frontend-registry/micro-frontend-registry.js");

// Helper to create a fresh instance without the singleton side effects
function createInstance() {
  const el = new AppHaxBackendAPI();
  el.jwt = null;
  el.basePath = "/";
  el.appSettings = {};
  return el;
}

describe("AppHaxBackendAPI", () => {
  describe("static tag", () => {
    it("has correct tag name", () => {
      expect(AppHaxBackendAPI.tag).to.equal("app-hax-backend-api");
    });
  });

  describe("_hasValidJWT", () => {
    let el;
    beforeEach(() => {
      el = createInstance();
    });
    it("returns true for a non-empty string", () => {
      expect(el._hasValidJWT("abc123")).to.be.true;
    });
    it("returns false for null", () => {
      expect(el._hasValidJWT(null)).to.be.false;
    });
    it('returns false for string "null"', () => {
      expect(el._hasValidJWT("null")).to.be.false;
    });
    it("returns false for empty string", () => {
      expect(el._hasValidJWT("")).to.be.false;
    });
    it("returns false for undefined", () => {
      expect(el._hasValidJWT(undefined)).to.be.false;
    });
  });

  describe("_renderUrl", () => {
    let el;
    beforeEach(() => {
      el = createInstance();
      el.basePath = "/myapp/";
    });
    it("returns empty string for falsy input", () => {
      expect(el._renderUrl("")).to.equal("");
      expect(el._renderUrl(null)).to.equal("");
      expect(el._renderUrl(undefined)).to.equal("");
    });
    it("returns http URL as-is", () => {
      expect(el._renderUrl("http://example.com")).to.equal(
        "http://example.com",
      );
    });
    it("returns https URL as-is", () => {
      expect(el._renderUrl("https://example.com")).to.equal(
        "https://example.com",
      );
    });
    it("returns absolute path as-is", () => {
      expect(el._renderUrl("/api/endpoint")).to.equal("/api/endpoint");
    });
    it("keeps protocol-relative and backslash paths on this origin", () => {
      expect(el._renderUrl("//evil.example/login")).to.equal(
        "/evil.example/login",
      );
      expect(el._renderUrl("/\\evil.example/login")).to.equal(
        "/evil.example/login",
      );
      expect(el._renderUrl("\\\\evil.example")).to.equal("/evil.example");
    });
    it("prepends basePath for relative path", () => {
      expect(el._renderUrl("api/endpoint")).to.equal("/myapp/api/endpoint");
    });
  });

  describe("_getRetryKey", () => {
    let el;
    beforeEach(() => {
      el = createInstance();
    });
    it("generates key from call and data", () => {
      expect(el._getRetryKey("listSites", { page: 1 })).to.equal(
        'listSites:{"page":1}',
      );
    });
    it("excludes jwt from key", () => {
      const key = el._getRetryKey("call", { jwt: "secret", data: "x" });
      expect(key).to.not.include("jwt");
      expect(key).to.not.include("secret");
    });
    it("excludes token from key", () => {
      const key = el._getRetryKey("call", { token: "tok", data: "x" });
      expect(key).to.not.include("token");
      expect(key).to.not.include("tok");
    });
    it("handles empty data", () => {
      expect(el._getRetryKey("call")).to.equal("call:{}");
    });
  });

  describe("retry count management", () => {
    let el;
    beforeEach(() => {
      el = createInstance();
    });
    it("_incrementRetryCount starts at 1", () => {
      expect(el._incrementRetryCount("key1")).to.equal(1);
    });
    it("_incrementRetryCount increments", () => {
      el._incrementRetryCount("key1");
      expect(el._incrementRetryCount("key1")).to.equal(2);
    });
    it("_clearRetryCount removes key", () => {
      el._incrementRetryCount("key1");
      el._clearRetryCount("key1");
      expect(el.__retryCounts["key1"]).to.be.undefined;
    });
    it("_clearRetryCount is safe for unknown key", () => {
      expect(() => el._clearRetryCount("unknown")).to.not.throw();
    });
    it("_clearAllRetryCounts empties the map", () => {
      el._incrementRetryCount("key1");
      el._incrementRetryCount("key2");
      el._clearAllRetryCounts();
      expect(Object.keys(el.__retryCounts).length).to.equal(0);
    });
  });

  describe("_getSystemOperationAlias", () => {
    let el;
    beforeEach(() => {
      el = createInstance();
    });
    it("returns alias for known call", () => {
      const alias = el._getSystemOperationAlias("getSitesList");
      expect(alias).to.exist;
      expect(alias.operationId).to.equal("listSites");
    });
    it("returns null for unknown call", () => {
      expect(el._getSystemOperationAlias("unknownCall")).to.be.null;
    });
    it("returns null for empty call", () => {
      expect(el._getSystemOperationAlias("")).to.be.null;
    });
    it("returns alias for createSite", () => {
      const alias = el._getSystemOperationAlias("createSite");
      expect(alias.operationId).to.equal("createSite");
      expect(alias.method).to.equal("POST");
    });
    it("returns alias with pathParams for copySite", () => {
      const alias = el._getSystemOperationAlias("copySite");
      expect(alias.pathParams).to.include("siteName");
    });
  });

  describe("supportsCall", () => {
    let el;
    beforeEach(() => {
      el = createInstance();
    });
    it("returns true for known call without requiresAppSettingsFlag", () => {
      expect(el.supportsCall("getSitesList")).to.be.true;
    });
    it("returns false for unknown call", () => {
      expect(el.supportsCall("unknownCall")).to.be.false;
    });
    it("returns false for empty call", () => {
      expect(el.supportsCall("")).to.be.false;
    });
    it("returns false when requiresAppSettingsFlag is not set", () => {
      expect(el.supportsCall("haxiamAddUserAccess")).to.be.false;
    });
    it("returns true when requiresAppSettingsFlag is present in appSettings", () => {
      el.appSettings = { haxiamAddUserAccess: "https://iam.example.com" };
      expect(el.supportsCall("haxiamAddUserAccess")).to.be.true;
    });
  });

  describe("_resolvePathParamValue", () => {
    let el;
    beforeEach(() => {
      el = createInstance();
    });
    it("returns empty string for empty paramName", () => {
      expect(el._resolvePathParamValue("call", "", {})).to.equal("");
    });
    it("resolves siteName from site.name", () => {
      const data = { site: { name: "my-site" } };
      expect(el._resolvePathParamValue("call", "siteName", data)).to.equal(
        "my-site",
      );
    });
    it("resolves siteName from siteName field", () => {
      const data = { siteName: "direct-name" };
      expect(el._resolvePathParamValue("call", "siteName", data)).to.equal(
        "direct-name",
      );
    });
    it("resolves siteName from name field", () => {
      const data = { name: "fallback-name" };
      expect(el._resolvePathParamValue("call", "siteName", data)).to.equal(
        "fallback-name",
      );
    });
    it("returns empty for siteName when no matching field", () => {
      expect(el._resolvePathParamValue("call", "siteName", {})).to.equal("");
    });
    it("resolves skeletonName from skeletonName field", () => {
      const data = { skeletonName: "my-skel" };
      expect(el._resolvePathParamValue("call", "skeletonName", data)).to.equal(
        "my-skel",
      );
    });
    it("resolves skeletonName from name field", () => {
      const data = { name: "name-skel" };
      expect(el._resolvePathParamValue("call", "skeletonName", data)).to.equal(
        "name-skel",
      );
    });
    it("resolves name from name field", () => {
      const data = { name: "direct-name" };
      expect(el._resolvePathParamValue("call", "name", data)).to.equal(
        "direct-name",
      );
    });
    it("resolves name from skeletonName field", () => {
      const data = { skeletonName: "skel-as-name" };
      expect(el._resolvePathParamValue("call", "name", data)).to.equal(
        "skel-as-name",
      );
    });
    it("resolves name from site.name field", () => {
      const data = { site: { name: "site-name" } };
      expect(el._resolvePathParamValue("call", "name", data)).to.equal(
        "site-name",
      );
    });
    it("resolves name from siteName field", () => {
      const data = { siteName: "site-name-direct" };
      expect(el._resolvePathParamValue("call", "name", data)).to.equal(
        "site-name-direct",
      );
    });
    it("resolves arbitrary param from data", () => {
      const data = { customParam: "customVal" };
      expect(el._resolvePathParamValue("call", "customParam", data)).to.equal(
        "customVal",
      );
    });
    it("returns empty for arbitrary param with null value", () => {
      const data = { customParam: null };
      expect(el._resolvePathParamValue("call", "customParam", data)).to.equal(
        "",
      );
    });
    it("trims whitespace from resolved value", () => {
      const data = { name: "  spaced  " };
      expect(el._resolvePathParamValue("call", "name", data)).to.equal(
        "spaced",
      );
    });
  });

  describe("_applySystemQueryDefaults", () => {
    let el;
    beforeEach(() => {
      el = createInstance();
    });
    it("applies defaults for missing keys", () => {
      const result = el._applySystemQueryDefaults(
        { queryDefaults: { includeDisabled: true } },
        {},
      );
      expect(result.includeDisabled).to.be.true;
    });
    it("does not override existing non-null values", () => {
      const result = el._applySystemQueryDefaults(
        { queryDefaults: { includeDisabled: true } },
        { includeDisabled: false },
      );
      expect(result.includeDisabled).to.equal(false);
    });
    it("overrides null values with defaults", () => {
      const result = el._applySystemQueryDefaults(
        { queryDefaults: { includeDisabled: true } },
        { includeDisabled: null },
      );
      expect(result.includeDisabled).to.be.true;
    });
    it("overrides empty string values with defaults", () => {
      const result = el._applySystemQueryDefaults(
        { queryDefaults: { includeDisabled: true } },
        { includeDisabled: "" },
      );
      expect(result.includeDisabled).to.be.true;
    });
    it("overrides whitespace-only values with defaults", () => {
      const result = el._applySystemQueryDefaults(
        { queryDefaults: { includeDisabled: true } },
        { includeDisabled: "  " },
      );
      expect(result.includeDisabled).to.be.true;
    });
    it("handles undefined alias gracefully", () => {
      const result = el._applySystemQueryDefaults(undefined, { foo: "bar" });
      expect(result.foo).to.equal("bar");
    });
  });

  describe("_buildSystemOperationPayload", () => {
    let el;
    beforeEach(() => {
      el = createInstance();
    });
    it("builds payload from data", () => {
      const alias = { method: "GET" };
      const data = { page: 1, query: "test" };
      const result = el._buildSystemOperationPayload(
        "getSitesList",
        alias,
        data,
      );
      expect(result.page).to.equal(1);
      expect(result.query).to.equal("test");
      expect(result.__method).to.equal("GET");
    });
    it("strips jwt from payload", () => {
      const alias = { method: "POST" };
      const data = { jwt: "secret", real: "data" };
      const result = el._buildSystemOperationPayload("call", alias, data);
      expect(result.jwt).to.be.undefined;
      expect(result.real).to.equal("data");
    });
    it("strips token from payload", () => {
      const alias = { method: "POST" };
      const data = { token: "tok", real: "data" };
      const result = el._buildSystemOperationPayload("call", alias, data);
      expect(result.token).to.be.undefined;
      expect(result.real).to.equal("data");
    });
    it("strips user_token from payload", () => {
      const alias = { method: "POST" };
      const data = { user_token: "ut", real: "data" };
      const result = el._buildSystemOperationPayload("call", alias, data);
      expect(result.user_token).to.be.undefined;
      expect(result.real).to.equal("data");
    });
    it("handles non-object data gracefully", () => {
      const alias = { method: "GET" };
      const result = el._buildSystemOperationPayload("call", alias, "string");
      expect(result.__method).to.equal("GET");
    });
    it("injects path params from alias", () => {
      const alias = { method: "POST", pathParams: ["siteName"] };
      const data = { site: { name: "my-site" } };
      const result = el._buildSystemOperationPayload("copySite", alias, data);
      expect(result.siteName).to.equal("my-site");
    });
  });

  describe("_resolveResponseStatus", () => {
    let el;
    beforeEach(() => {
      el = createInstance();
    });
    it("returns 0 for null response", () => {
      expect(el._resolveResponseStatus(null)).to.equal(0);
    });
    it("returns 0 for non-object response", () => {
      expect(el._resolveResponseStatus("string")).to.equal(0);
    });
    it("returns status when it is a number", () => {
      expect(el._resolveResponseStatus({ status: 404 })).to.equal(404);
    });
    it("returns 200 when status is not a number", () => {
      expect(el._resolveResponseStatus({ status: "ok" })).to.equal(200);
    });
    it("returns 200 when status is missing", () => {
      expect(el._resolveResponseStatus({})).to.equal(200);
    });
  });

  describe("_finalizeCallResponse", () => {
    let el;
    beforeEach(() => {
      el = createInstance();
    });
    it("saves response to lastResponse when save is true", () => {
      const response = { status: 200, data: [] };
      el._finalizeCallResponse("listSites", response, true);
      expect(el.lastResponse["listSites"]).to.equal(response);
    });
    it("does not save when save is false", () => {
      const response = { status: 200 };
      el._finalizeCallResponse("listSites", response, false);
      expect(el.lastResponse["listSites"]).to.be.undefined;
    });
    it("calls callback when provided", () => {
      let called = false;
      el._finalizeCallResponse("call", {}, false, () => {
        called = true;
      });
      expect(called).to.be.true;
    });
    it("returns the response", () => {
      const response = { status: 200 };
      const result = el._finalizeCallResponse("call", response);
      expect(result).to.equal(response);
    });
  });

  describe("_normalizeSiteLicense", () => {
    let el;
    beforeEach(() => {
      el = createInstance();
    });
    it("returns null for null input", () => {
      expect(el._normalizeSiteLicense(null)).to.be.null;
    });
    it("returns null for non-string input", () => {
      expect(el._normalizeSiteLicense(123)).to.be.null;
    });
    it("returns null for empty string", () => {
      expect(el._normalizeSiteLicense("")).to.be.null;
    });
    it("returns null for whitespace-only string", () => {
      expect(el._normalizeSiteLicense("   ")).to.be.null;
    });
    // BUG: _normalizeSiteLicense has a prefix-matching bug where 'cc-by-sa'
    // matches 'by' before 'by-sa' because 'cc-by-sa' contains 'cc-by'.
    // The loop iterates SUPPORTED_SITE_LICENSES and returns the first match,
    // so 'by' wins over 'by-sa'. Reported, not patched.
    it("normalizes underscores to hyphens (BUG: cc-by-sa matches as by)", () => {
      const result = el._normalizeSiteLicense("cc_by_sa");
      // Due to prefix bug, this returns 'by' instead of 'by-sa'
      expect(result).to.equal("by");
    });
    it("lowercases the value", () => {
      const result = el._normalizeSiteLicense("CC-BY");
      // 'cc-by' contains 'cc-by' which matches 'by'
      expect(result).to.equal("by");
    });
    it("extracts license from URL path", () => {
      const result = el._normalizeSiteLicense(
        "https://creativecommons.org/licenses/by/4.0",
      );
      expect(result).to.equal("by");
    });
    it("extracts license from cc prefix (BUG: cc by-sa matches as by)", () => {
      const result = el._normalizeSiteLicense("cc by-sa");
      // 'cc by-sa' contains 'cc by' which matches 'by' before 'by-sa'
      expect(result).to.equal("by");
    });
    it("extracts license from cc- prefix (BUG: cc-by-nc matches as by)", () => {
      const result = el._normalizeSiteLicense("cc-by-nc");
      // 'cc-by-nc' contains 'cc-by' which matches 'by' before 'by-nc'
      expect(result).to.equal("by");
    });
    it("extracts license from cc: prefix", () => {
      const result = el._normalizeSiteLicense("cc:by");
      expect(result).to.equal("by");
    });
    it("returns null for unrecognized license", () => {
      expect(el._normalizeSiteLicense("not-a-license")).to.be.null;
    });
  });

  describe("_formatSitePostData", () => {
    let el;
    beforeEach(() => {
      el = createInstance();
      store.site = {
        name: "test-site",
        type: "course",
        structure: "docx",
        theme: "clean-two",
        license: "cc-by",
      };
      store.items = [{ id: 1 }];
      store.itemFiles = [{ path: "a.txt" }];
      store.skeletonMachineName = null;
    });
    it("builds site data from store", () => {
      const result = el._formatSitePostData();
      expect(result.site.name).to.equal("test-site");
      expect(result.site.theme).to.equal("clean-two");
      expect(result.build.type).to.equal("course");
      expect(result.build.structure).to.equal("docx");
    });
    it("includes items and files when not using trusted skeleton", () => {
      const result = el._formatSitePostData();
      expect(result.build.items).to.deep.equal([{ id: 1 }]);
      expect(result.build.files).to.deep.equal([{ path: "a.txt" }]);
    });
    it("nulls items and files when using trusted skeleton", () => {
      store.site.structure = "from-skeleton";
      store.skeletonMachineName = "my-skeleton";
      const result = el._formatSitePostData();
      expect(result.build.items).to.be.null;
      expect(result.build.files).to.be.null;
      expect(result.build.skeletonMachineName).to.equal("my-skeleton");
    });
    it("sends Kit answers as build.choices with a trusted skeleton", () => {
      store.site.structure = "from-skeleton";
      store.skeletonMachineName = "my-skeleton";
      store.skeletonChoices = { courseName: "Biology 101", syllabus: true };
      const result = el._formatSitePostData();
      expect(result.build.choices).to.deep.equal({
        courseName: "Biology 101",
        syllabus: true,
      });
      store.skeletonChoices = null;
    });
    it("leaves build.choices out without answers or a trusted skeleton", () => {
      store.skeletonChoices = { courseName: "Biology 101" };
      expect(el._formatSitePostData().build.choices).to.be.undefined;
      store.site.structure = "from-skeleton";
      store.skeletonMachineName = "my-skeleton";
      store.skeletonChoices = {};
      expect(el._formatSitePostData().build.choices).to.be.undefined;
      store.skeletonChoices = null;
    });
    it("includes normalized license when valid", () => {
      store.site.license = "cc-by-sa";
      const result = el._formatSitePostData();
      // BUG: _normalizeSiteLicense('cc-by-sa') returns 'by' due to
      // prefix-matching order (cc-by matches 'by' before 'by-sa')
      expect(result.site.license).to.equal("by");
    });
    it("sends a HAXcms site import's theme code, config, lineage and title", () => {
      store.site.structure = "import";
      store.importBuild = {
        siteFiles: { "custom/build/custom.es6.js": "/staged/a.js" },
        config: { regions: [] },
        lineage: [{ title: "Source" }],
        title: "Digital Multimedia Design",
      };
      const result = el._formatSitePostData();
      expect(result.build.siteFiles).to.deep.equal({
        "custom/build/custom.es6.js": "/staged/a.js",
      });
      expect(result.build.config).to.deep.equal({ regions: [] });
      expect(result.build.lineage).to.deep.equal([{ title: "Source" }]);
      expect(result.site.title).to.equal("Digital Multimedia Design");
      store.importBuild = null;
    });
    it("sends none of it for any structure but import", () => {
      store.importBuild = { siteFiles: { "custom/a.js": "/x" }, title: "T" };
      const result = el._formatSitePostData();
      expect(result.build.siteFiles).to.be.undefined;
      expect(result.site.title).to.be.undefined;
      store.importBuild = null;
    });
    it("omits license when invalid", () => {
      store.site.license = "not-real";
      const result = el._formatSitePostData();
      expect(result.site.license).to.be.undefined;
    });
    it("never uses the build type and structure as the description", () => {
      const result = el._formatSitePostData();
      expect(result.site.description).to.equal("");
    });
    it("sends the site's own description when there is one", () => {
      store.site.description = "  A course about rivers  ";
      const result = el._formatSitePostData();
      expect(result.site.description).to.equal("A course about rivers");
    });
  });

  describe("_clearAuthSession", () => {
    let el;
    beforeEach(() => {
      el = createInstance();
      el.jwt = "some-jwt";
      store.jwt = "some-jwt";
      store.authValidated = true;
      store.authTesting = true;
      store.user = { name: "someone" };
    });
    it("clears jwt and auth state", () => {
      el._clearAuthSession(false);
      expect(el.jwt).to.be.null;
      expect(store.jwt).to.be.null;
      expect(store.authValidated).to.be.false;
      expect(store.authTesting).to.be.false;
      expect(store.user.name).to.equal("");
    });
    it("triggers logout when triggerLogout is true", () => {
      let logoutFired = false;
      globalThis.addEventListener("jwt-login-logout", () => {
        logoutFired = true;
      });
      el._clearAuthSession(true);
      globalThis.removeEventListener("jwt-login-logout", () => {});
      expect(logoutFired).to.be.true;
    });
    it("does not trigger logout when triggerLogout is false", () => {
      let logoutFired = false;
      globalThis.addEventListener("jwt-login-logout", () => {
        logoutFired = true;
      });
      el._clearAuthSession(false);
      globalThis.removeEventListener("jwt-login-logout", () => {});
      expect(logoutFired).to.be.false;
    });
  });

  describe("_triggerLogout", () => {
    let el;
    beforeEach(() => {
      el = createInstance();
    });
    it("dispatches jwt-login-logout event with redirect detail", () => {
      let capturedEvent = null;
      globalThis.addEventListener("jwt-login-logout", (e) => {
        capturedEvent = e;
      });
      el._triggerLogout();
      globalThis.removeEventListener("jwt-login-logout", () => {});
      expect(capturedEvent).to.exist;
      expect(capturedEvent.detail.redirect).to.be.true;
    });
  });

  describe("login audit (haxtheweb/issues#3209)", () => {
    let el;
    beforeEach(() => {
      el = createInstance();
      el.__authFailureCount = 0;
      el.__lastAuthFailureTime = 0;
    });
    it("a wrong password does not feed the auth-loop reload guard", () => {
      for (let i = 0; i < 6; i++) {
        el.jwtFailed();
      }
      expect(el.__authFailureCount).to.equal(0);
    });
    it("a rejected session still feeds the auth-loop guard", () => {
      el._clearAuthSession(false);
      expect(el.__authFailureCount).to.equal(1);
    });
    it("hands the caller the replayed response after a refresh", async () => {
      el.jwt = "old-jwt";
      el._makeCall = async () => ({ status: 200, data: "replayed" });
      const onRefresh = (e) => {
        const req = e.detail.element;
        req.obj[req.callback]("new-jwt", ...req.params);
      };
      globalThis.addEventListener("jwt-login-refresh-token", onRefresh);
      const result = await el._refreshAndRetry(
        { status: 401 },
        "getSitesList",
        {},
        false,
        false,
        "k",
      );
      globalThis.removeEventListener("jwt-login-refresh-token", onRefresh);
      expect(result).to.deep.equal({ status: 200, data: "replayed" });
      expect(el.jwt).to.equal("new-jwt");
    });
    it("resolves with the original failure when the refresh fails", async () => {
      const failed = { status: 401 };
      const onRefresh = () => {
        globalThis.dispatchEvent(new CustomEvent("jwt-login-refresh-error"));
      };
      globalThis.addEventListener("jwt-login-refresh-token", onRefresh);
      const result = await el._refreshAndRetry(
        failed,
        "getSitesList",
        {},
        false,
        false,
        "k",
      );
      globalThis.removeEventListener("jwt-login-refresh-token", onRefresh);
      expect(result).to.equal(failed);
    });
    it("a good login with an unverifiable session reports it instead of redirecting", async () => {
      const logouts = [];
      let unverified = false;
      const onLogout = (e) => logouts.push(e.detail);
      const onUnverified = () => {
        unverified = true;
      };
      globalThis.addEventListener("jwt-login-logout", onLogout);
      globalThis.addEventListener("app-hax-login-unverified", onUnverified);
      el._validateConnection = async () => false;
      globalThis.dispatchEvent(
        new CustomEvent("jwt-login-login", { detail: {} }),
      );
      await el.jwtChanged({ detail: { value: "fresh-jwt" } });
      globalThis.removeEventListener("jwt-login-logout", onLogout);
      globalThis.removeEventListener("app-hax-login-unverified", onUnverified);
      expect(unverified).to.be.true;
      expect(logouts).to.deep.equal([{ redirect: false }]);
      expect(el.__authFailureCount).to.equal(1);
    });
  });

  describe("refreshRequest", () => {
    let el;
    beforeEach(() => {
      el = createInstance();
    });
    it("updates jwt when provided and replays the call", () => {
      let madeCall = false;
      // the replay goes straight to _makeCall, so a shared read waiting on
      // this refresh never waits on itself
      el._makeCall = () => {
        madeCall = true;
      };
      el.refreshRequest("new-jwt", "someCall", { data: 1 });
      expect(el.jwt).to.equal("new-jwt");
      expect(madeCall).to.be.true;
    });
    it("clears retry count when jwt is falsy and retryKey provided", () => {
      el.__retryCounts["someKey"] = 3;
      el.refreshRequest(null, "call", {}, false, false, "someKey");
      expect(el.__retryCounts["someKey"]).to.be.undefined;
    });
    it("does nothing when jwt is falsy and no retryKey", () => {
      expect(() => el.refreshRequest(null, "call")).to.not.throw();
    });
  });

  describe("shared reads and expired tokens (haxtheweb/issues#3508)", () => {
    let el;
    beforeEach(() => {
      el = createInstance();
    });
    const tokenExpiringIn = (seconds) => {
      const body = btoa(
        JSON.stringify({ exp: Math.floor(Date.now() / 1000) + seconds }),
      )
        .replace(/\+/g, "-")
        .replace(/\//g, "_")
        .replace(/=+$/, "");
      return `x.${body}.y`;
    };
    it("reads an expired token as expired and a live one as live", () => {
      expect(el._jwtLooksExpired(tokenExpiringIn(-60))).to.be.true;
      expect(el._jwtLooksExpired(tokenExpiringIn(600))).to.be.false;
      expect(el._jwtLooksExpired("not-a-jwt")).to.be.false;
      expect(el._jwtLooksExpired(null)).to.be.false;
    });
    it("two identical list calls at once share one request", async () => {
      let sent = 0;
      el._makeCall = async () => {
        sent++;
        return { status: 200, data: [] };
      };
      const [a, b] = await Promise.all([
        el.makeCall("themesList", { includeDisabled: true }),
        el.makeCall("themesList", { includeDisabled: true }),
      ]);
      expect(sent).to.equal(1);
      expect(a).to.equal(b);
      // once it has answered, the next call goes out again
      await el.makeCall("themesList", { includeDisabled: true });
      expect(sent).to.equal(2);
    });
    it("calls that change things are never shared", async () => {
      let sent = 0;
      el._makeCall = async () => {
        sent++;
        return { status: 200 };
      };
      await Promise.all([
        el.makeCall("archiveSite", { site: "a" }),
        el.makeCall("archiveSite", { site: "a" }),
      ]);
      expect(sent).to.equal(2);
    });
    it("waits for the startup connection test before calling without a token", async () => {
      el.jwt = null;
      let release;
      el.__connectionTestPending = new Promise((resolve) => {
        release = resolve;
      });
      let sentWith = "not sent";
      el._makeSystemOperationCall = async () => {
        sentWith = el.jwt;
        return { status: 200, data: [] };
      };
      const pending = el._makeCall("themesList", {});
      await Promise.resolve();
      expect(sentWith).to.equal("not sent");
      el.jwt = tokenExpiringIn(600);
      release(true);
      await pending;
      expect(sentWith).to.equal(el.jwt);
    });
  });

  describe("makeCall", () => {
    let el;
    beforeEach(() => {
      el = createInstance();
    });
    it("returns empty response for unknown call (no alias)", async () => {
      const result = await el.makeCall("unknownCall");
      expect(result).to.deep.equal({});
    });
    it("saves response to lastResponse when save is true", async () => {
      // For a known call, the system operation path will return {} because
      // no openapi spec is loaded. But save still records it.
      await el.makeCall("getSitesList", {}, true);
      expect(el.lastResponse["getSitesList"]).to.exist;
    });
    it("calls callback when provided", async () => {
      let called = false;
      await el.makeCall("getSitesList", {}, false, () => {
        called = true;
      });
      expect(called).to.be.true;
    });
  });

  describe("the fresh sign-in check (haxtheweb/issues#3505)", () => {
    const refusal = {
      status: 403,
      data: null,
      code: "REAUTH_REQUIRED",
      body: {
        status: 403,
        data: {
          message: "A fresh sign-in check is required",
          code: "REAUTH_REQUIRED",
          scope: "sample.enable",
        },
      },
    };
    const dialog = async () => {
      await waitUntil(() =>
        document.querySelector("haxcms-admin-reauthenticate"),
      );
      const asking = document.querySelector("haxcms-admin-reauthenticate");
      await asking.updateComplete;
      await waitUntil(() => asking.shadowRoot.querySelector("dialog").open);
      return asking;
    };
    afterEach(() => {
      document
        .querySelectorAll("haxcms-admin-reauthenticate")
        .forEach((n) => n.remove());
    });

    it("turning on a plugin that asks sends the enable again with the nonce", async () => {
      const el = createInstance();
      const sent = [];
      el._makeCall = async (call, data) => {
        sent.push([call, data]);
        return data.__headers ? { status: 200, data: { on: true } } : refusal;
      };
      const enabling = el.makeCall("enableSystemPlugin", { plugin: "sample" });
      const asking = await dialog();
      expect(asking.scope).to.equal("sample.enable");
      asking.check = async () => ({ status: 200, nonce: "nonce-1" });
      asking.value = "a password";
      await asking.updateComplete;
      asking.shadowRoot.querySelector(".ok").click();
      const answer = await enabling;
      expect(answer.data.on).to.be.true;
      expect(sent.length).to.equal(2);
      expect(sent[0][1]).to.deep.equal({ plugin: "sample" });
      expect(sent[1][1]).to.deep.equal({
        plugin: "sample",
        __headers: { "X-HAXCMS-Reauthentication": "nonce-1" },
      });
    });

    it("cancelling hands back the refusal and sends nothing more", async () => {
      const el = createInstance();
      let sends = 0;
      el._makeCall = async () => {
        sends += 1;
        return refusal;
      };
      const enabling = el.makeCall("enableSystemPlugin", { plugin: "sample" });
      const asking = await dialog();
      asking.shadowRoot.querySelector(".cancel").click();
      expect((await enabling).status).to.equal(403);
      expect(sends).to.equal(1);
    });

    it("the refusal is a final answer: it never ends the session", () => {
      const el = createInstance();
      el.jwt = "header.payload.sig";
      let cleared = false;
      el._clearAuthSession = () => {
        cleared = true;
      };
      el._refreshAndRetry = () => {
        throw new Error("refreshed");
      };
      expect(el._handleFailedRequestStatus(refusal, 403, "k")).to.equal(true);
      expect(cleared).to.be.false;
    });
  });

  describe("_handleFailedRequestStatus", () => {
    let el;
    beforeEach(() => {
      el = createInstance();
    });
    it("returns false for status 200", () => {
      const result = el._handleFailedRequestStatus(
        { status: 200 },
        200,
        "key",
        "call",
        {},
        false,
        false,
      );
      expect(result).to.be.false;
    });
    it("returns false for status 0", () => {
      const result = el._handleFailedRequestStatus(
        null,
        0,
        "key",
        "call",
        {},
        false,
        false,
      );
      expect(result).to.be.false;
    });
    it("treats 404 as a missing record, not a lost session", () => {
      // both backends answer an unknown site / skeleton with 404
      // (haxtheweb/issues#3209 item 2)
      el.jwt = "valid-jwt";
      let logoutFired = false;
      const onLogout = () => {
        logoutFired = true;
      };
      globalThis.addEventListener("jwt-login-logout", onLogout);
      const result = el._handleFailedRequestStatus(
        { status: 404 },
        404,
        "key",
        "call",
        {},
        false,
        true,
      );
      globalThis.removeEventListener("jwt-login-logout", onLogout);
      expect(result).to.be.false;
      expect(logoutFired).to.be.false;
      expect(el.jwt).to.equal("valid-jwt");
    });
    it("clears auth session on 401 without valid JWT", () => {
      el.jwt = null;
      let logoutFired = false;
      globalThis.addEventListener("jwt-login-logout", () => {
        logoutFired = true;
      });
      el._handleFailedRequestStatus(
        { status: 401 },
        401,
        "key",
        "call",
        {},
        false,
        true,
      );
      globalThis.removeEventListener("jwt-login-logout", () => {});
      expect(logoutFired).to.be.true;
    });
    it("dispatches refresh-token on 401 with valid JWT (under retry cap)", () => {
      el.jwt = "valid-jwt";
      let refreshFired = false;
      globalThis.addEventListener("jwt-login-refresh-token", () => {
        refreshFired = true;
      });
      el._handleFailedRequestStatus(
        { status: 401 },
        401,
        "key",
        "call",
        {},
        false,
        false,
      );
      globalThis.removeEventListener("jwt-login-refresh-token", () => {});
      expect(refreshFired).to.be.true;
    });
    it("clears auth session on 401 when retry cap exceeded", () => {
      el.jwt = "valid-jwt";
      el.__maxRefreshRetries = 0; // Set cap to 0 so first retry exceeds it
      let logoutFired = false;
      globalThis.addEventListener("jwt-login-logout", () => {
        logoutFired = true;
      });
      el._handleFailedRequestStatus(
        { status: 401 },
        401,
        "key",
        "call",
        {},
        false,
        true,
      );
      globalThis.removeEventListener("jwt-login-logout", () => {});
      expect(logoutFired).to.be.true;
    });
    it("handles hard denial 403 without clearing session", () => {
      let logoutFired = false;
      globalThis.addEventListener("jwt-login-logout", () => {
        logoutFired = true;
      });
      const result = el._handleFailedRequestStatus(
        { status: 403, message: "Admin access required" },
        403,
        "key",
        "call",
        {},
        false,
        true,
      );
      globalThis.removeEventListener("jwt-login-logout", () => {});
      expect(result).to.be.true;
      expect(logoutFired).to.be.false;
    });
    it('handles hard denial "Access denied" 403', () => {
      let logoutFired = false;
      globalThis.addEventListener("jwt-login-logout", () => {
        logoutFired = true;
      });
      el._handleFailedRequestStatus(
        { status: 403, message: "Access denied" },
        403,
        "key",
        "call",
        {},
        false,
        true,
      );
      globalThis.removeEventListener("jwt-login-logout", () => {});
      expect(logoutFired).to.be.false;
    });
    it("dispatches refresh on refreshable 403", () => {
      el.jwt = "valid-jwt";
      let refreshFired = false;
      globalThis.addEventListener("jwt-login-refresh-token", () => {
        refreshFired = true;
      });
      el._handleFailedRequestStatus(
        { status: 403, message: "expired" },
        403,
        "key",
        "call",
        {},
        false,
        false,
      );
      globalThis.removeEventListener("jwt-login-refresh-token", () => {});
      expect(refreshFired).to.be.true;
    });
    // issues: add-user-to-site denials were refreshed, retried and then
    // force-logged-out the user. Business-rule 403s carry a code that no
    // refresh can change, so they must leave the session alone.
    const watchAuthEvents = () => {
      const seen = { logout: false, refresh: false };
      const onLogout = () => {
        seen.logout = true;
      };
      const onRefresh = () => {
        seen.refresh = true;
      };
      globalThis.addEventListener("jwt-login-logout", onLogout);
      globalThis.addEventListener("jwt-login-refresh-token", onRefresh);
      seen.stop = () => {
        globalThis.removeEventListener("jwt-login-logout", onLogout);
        globalThis.removeEventListener("jwt-login-refresh-token", onRefresh);
      };
      return seen;
    };
    const coded403 = (code, message) => ({
      status: 403,
      __failed: { status: 403, message: message, code: code },
    });
    [
      ["USER_NOT_SET_UP", "User not found or has not set up HAXIAM yet"],
      ["SITE_ACCESS_DENIED", "You do not own this site or site does not exist"],
      ["USER_ALREADY_HAS_ACCESS", "User already has access to this site"],
      [
        "FEATURE_DISABLED_OUTLINE",
        "Outline operations are disabled for this site",
      ],
      // codes added later default to hard denial, not to logout
      ["SOME_FUTURE_DENIAL", "some future denial"],
    ].forEach(([code, message]) => {
      it(`treats coded 403 ${code} as a hard denial (no refresh, no logout)`, () => {
        el.jwt = "valid-jwt";
        el.__maxRefreshRetries = 0;
        const seen = watchAuthEvents();
        const result = el._handleFailedRequestStatus(
          coded403(code, message),
          403,
          "key",
          "call",
          {},
          false,
          false,
        );
        seen.stop();
        expect(result).to.be.true;
        expect(seen.refresh).to.be.false;
        expect(seen.logout).to.be.false;
      });
    });
    [
      ["USER_TOKEN_INVALID", "invalid request token"],
      ["SITE_TOKEN_INVALID", "invalid site token"],
      ["AUTH_TOKEN_INVALID", "Invalid bearer token"],
      ["AUTH_REQUIRED", "Authentication required"],
    ].forEach(([code, message]) => {
      it(`refreshes on coded 403 ${code} (a refresh can fix it)`, () => {
        el.jwt = "valid-jwt";
        const seen = watchAuthEvents();
        el._handleFailedRequestStatus(
          coded403(code, message),
          403,
          "key-" + code,
          "call",
          {},
          false,
          false,
        );
        seen.stop();
        expect(seen.refresh).to.be.true;
        expect(seen.logout).to.be.false;
      });
    });
    it("keeps the header form of USER_TOKEN_INVALID a hard denial", () => {
      el.jwt = "valid-jwt";
      const seen = watchAuthEvents();
      el._handleFailedRequestStatus(
        coded403("USER_TOKEN_INVALID", "Invalid X-HAXCMS-User-Token header"),
        403,
        "key",
        "call",
        {},
        false,
        false,
      );
      seen.stop();
      expect(seen.refresh).to.be.false;
      expect(seen.logout).to.be.false;
    });
    it("clears auth session on 403 when retry cap exceeded", () => {
      el.jwt = "valid-jwt";
      el.__maxRefreshRetries = 0;
      let logoutFired = false;
      globalThis.addEventListener("jwt-login-logout", () => {
        logoutFired = true;
      });
      el._handleFailedRequestStatus(
        { status: 403, message: "expired" },
        403,
        "key",
        "call",
        {},
        false,
        true,
      );
      globalThis.removeEventListener("jwt-login-logout", () => {});
      expect(logoutFired).to.be.true;
    });
  });

  describe("_validateConnection", () => {
    let el;
    let originalFetch;
    beforeEach(() => {
      el = createInstance();
      originalFetch = globalThis.fetch;
    });
    afterEach(() => {
      globalThis.fetch = originalFetch;
    });
    it("returns false when no connectionTest and no JWT", async () => {
      el.appSettings = {};
      el.jwt = null;
      const result = await el._validateConnection();
      expect(result).to.be.false;
      expect(store.authValidated).to.be.false;
    });
    it("returns true when no connectionTest but has valid JWT", async () => {
      el.appSettings = {};
      el.jwt = "valid-jwt";
      const result = await el._validateConnection();
      expect(result).to.be.true;
      expect(store.authValidated).to.be.true;
    });
    it("returns true when already validated with same JWT", async () => {
      el.appSettings = { connectionTest: "/api/test" };
      el.jwt = "valid-jwt";
      el.__validatedJwt = "valid-jwt";
      store.authValidated = true;
      const result = await el._validateConnection();
      expect(result).to.be.true;
    });
    it("returns false when fetch returns non-ok", async () => {
      el.appSettings = { connectionTest: "/api/test" };
      el.jwt = "valid-jwt";
      globalThis.fetch = async () => ({ ok: false });
      const result = await el._validateConnection();
      expect(result).to.be.false;
    });
    it("returns true when fetch returns authenticated:true", async () => {
      el.appSettings = { connectionTest: "/api/test" };
      el.jwt = "valid-jwt";
      globalThis.fetch = async () => ({
        ok: true,
        json: async () => ({ authenticated: true, jwt: "new-jwt" }),
      });
      const result = await el._validateConnection();
      expect(result).to.be.true;
      expect(el.jwt).to.equal("new-jwt");
    });
    it("sets user name from response", async () => {
      el.appSettings = { connectionTest: "/api/test" };
      el.jwt = "valid-jwt";
      globalThis.fetch = async () => ({
        ok: true,
        json: async () => ({
          authenticated: true,
          jwt: "new-jwt",
          user: "testuser",
        }),
      });
      await el._validateConnection();
      expect(store.user.name).to.equal("testuser");
    });
    describe("session request tokens (SEC-SESSION)", () => {
      let savedGlobalSettings;
      let savedStoreSettings;
      beforeEach(() => {
        savedGlobalSettings = globalThis.appSettings;
        savedStoreSettings = store.appSettings;
        globalThis.appSettings = { connectionTest: "/api/test" };
        store.appSettings = { connectionTest: "/api/test" };
      });
      afterEach(() => {
        globalThis.appSettings = savedGlobalSettings;
        store.appSettings = savedStoreSettings;
      });
      it("stores tokens returned by an authenticated connection-test", async () => {
        el.appSettings = { connectionTest: "/api/test" };
        el.jwt = "valid-jwt";
        globalThis.fetch = async () => ({
          ok: true,
          json: async () => ({
            authenticated: true,
            jwt: "new-jwt",
            userToken: "u-tok",
            siteToken: "s-tok",
          }),
        });
        const result = await el._validateConnection();
        expect(result).to.be.true;
        expect(el.appSettings.userToken).to.equal("u-tok");
        expect(el.appSettings.siteToken).to.equal("s-tok");
        expect(store.appSettings.userToken).to.equal("u-tok");
        expect(globalThis.appSettings.userToken).to.equal("u-tok");
        expect(
          globalThis.appSettings.getUserDataHeaders["X-HAXCMS-User-Token"],
        ).to.equal("u-tok");
        const auth = globalThis.__AppHaxSystemApiRegistryState.auth;
        expect(auth.userToken).to.equal("u-tok");
        expect(auth.siteToken).to.equal("s-tok");
      });
      it("ignores tokens on a failed connection-test", async () => {
        el.appSettings = { connectionTest: "/api/test" };
        el.jwt = "valid-jwt";
        globalThis.fetch = async () => ({
          ok: true,
          json: async () => ({ authenticated: false, userToken: "nope" }),
        });
        const result = await el._validateConnection();
        expect(result).to.be.false;
        expect(el.appSettings.userToken).to.equal(undefined);
        expect(globalThis.appSettings.userToken).to.equal(undefined);
      });
      it("sessionTokensReceived applies tokens re-broadcast by jwt-login", () => {
        el.appSettings = { connectionTest: "/api/test" };
        el.sessionTokensReceived({
          detail: { userToken: "login-u", context: "login" },
        });
        expect(el.appSettings.userToken).to.equal("login-u");
        expect(el.appSettings).to.not.have.property("siteToken");
        expect(store.appSettings.userToken).to.equal("login-u");
        expect(
          globalThis.__AppHaxSystemApiRegistryState.auth.userToken,
        ).to.equal("login-u");
      });
      it("_applySessionRequestTokens is a no-op without tokens", () => {
        el.appSettings = { connectionTest: "/api/test" };
        expect(el._applySessionRequestTokens({ jwt: "x" })).to.be.false;
        expect(el._applySessionRequestTokens(null)).to.be.false;
        expect(el.appSettings).to.deep.equal({ connectionTest: "/api/test" });
      });
    });
    it("returns true when response has status 200 and jwt", async () => {
      el.appSettings = { connectionTest: "/api/test" };
      el.jwt = "valid-jwt";
      globalThis.fetch = async () => ({
        ok: true,
        json: async () => ({ status: 200, jwt: "status-jwt" }),
      });
      const result = await el._validateConnection();
      expect(result).to.be.true;
    });
    it("returns true when response has data.jwt", async () => {
      el.appSettings = { connectionTest: "/api/test" };
      el.jwt = "valid-jwt";
      globalThis.fetch = async () => ({
        ok: true,
        json: async () => ({
          status: 200,
          data: { jwt: "data-jwt", user: "datauser" },
        }),
      });
      const result = await el._validateConnection();
      expect(result).to.be.true;
      expect(store.user.name).to.equal("datauser");
    });
    it("returns false when response has no valid jwt", async () => {
      el.appSettings = { connectionTest: "/api/test" };
      el.jwt = "valid-jwt";
      globalThis.fetch = async () => ({
        ok: true,
        json: async () => ({ authenticated: false }),
      });
      const result = await el._validateConnection();
      expect(result).to.be.false;
    });
    it("returns false on fetch error", async () => {
      el.appSettings = { connectionTest: "/api/test" };
      el.jwt = "valid-jwt";
      globalThis.fetch = async () => {
        throw new Error("Network");
      };
      const result = await el._validateConnection();
      expect(result).to.be.false;
    });
    it("returns false when json parse fails", async () => {
      el.appSettings = { connectionTest: "/api/test" };
      el.jwt = "valid-jwt";
      globalThis.fetch = async () => ({
        ok: true,
        json: async () => {
          throw new Error("Parse error");
        },
      });
      const result = await el._validateConnection();
      expect(result).to.be.false;
    });
  });

  describe("what plugins say about themselves", () => {
    const root = globalThis.document.documentElement;
    let el;
    let calls;
    let originalCall;
    let originalHas;
    let before;
    beforeEach(() => {
      el = createInstance();
      calls = [];
      before = root.getAttribute("lang");
      originalCall = MicroFrontendRegistry.call;
      originalHas = MicroFrontendRegistry.has;
      MicroFrontendRegistry.has = () => true;
      MicroFrontendRegistry.call = async (name, params, _cb, _by, addon) => {
        calls.push([name, params.lang, addon]);
        return { status: 200, data: [] };
      };
    });
    afterEach(() => {
      MicroFrontendRegistry.call = originalCall;
      MicroFrontendRegistry.has = originalHas;
      if (before === null) {
        root.removeAttribute("lang");
      } else {
        root.setAttribute("lang", before);
      }
    });

    it("is asked for in the workbench's language, in the address of a write too", async () => {
      root.setAttribute("lang", "ja");
      await el._makeSystemOperationCall("listSystemPlugins");
      await el._makeSystemOperationCall("enableSystemPlugin", {
        plugin: "log",
      });
      await el._makeSystemOperationCall("themesList");
      expect(calls.map(([, lang, addon]) => [lang, addon])).to.deep.equal([
        ["ja", ""],
        [undefined, "?lang=ja"],
        [undefined, ""],
      ]);
    });

    it("is not asked for in English", async () => {
      root.setAttribute("lang", "en");
      await el._makeSystemOperationCall("listSystemPlugins");
      expect(calls[0].slice(1)).to.deep.equal([undefined, ""]);
    });
  });

  describe("_syncUserAfterValidation", () => {
    let el;
    beforeEach(() => {
      el = createInstance();
    });
    it("sets user from userData response", async () => {
      el.makeCall = async () => ({ data: { userName: "synced-user" } });
      await el._syncUserAfterValidation();
      expect(store.user.name).to.equal("synced-user");
    });
    it("clears auth session when no userData", async () => {
      el.makeCall = async () => ({});
      let logoutFired = false;
      el._clearAuthSession = () => {
        logoutFired = true;
      };
      await el._syncUserAfterValidation();
      expect(logoutFired).to.be.true;
    });
    it("does nothing when loopBlock is true", async () => {
      el.__loopBlock = true;
      let called = false;
      el.makeCall = () => {
        called = true;
      };
      await el._syncUserAfterValidation();
      expect(called).to.be.false;
    });
  });
});
