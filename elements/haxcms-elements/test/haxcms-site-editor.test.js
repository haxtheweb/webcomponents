// Tests for haxcms-site-editor — the HAXcms site editor element.
// This is a massive 3259-line file; we focus on the pure-logic helper methods
// that don't require the full HAX editor backend to be operational.
// Direct import so istanbul instruments haxcms-site-editor.js.
import { fixture, expect, html, waitUntil } from "@open-wc/testing";
import "../lib/core/haxcms-site-editor.js";
import { intercept } from "mobx";
import { store } from "../lib/core/haxcms-site-store.js";
import "@haxtheweb/hax-body/lib/hax-store.js";
import {
  pageDraftKey,
  clearAllPageDrafts,
  keepPageDraftAgain,
  markPageDraftSaved,
  listSitePageDrafts,
  pageDraftDiffers,
  stopPageDraft,
} from "../lib/core/utils/HAXCMSPageDrafts.js";
import { answerAdminDialogs } from "./fixtures/admin-dialog-answers.js";
import { saveUnsavedWork } from "@haxtheweb/utils/lib/data-loss-trap.js";

function makeManifest() {
  return {
    id: "se-site",
    title: "SE Site",
    metadata: {
      site: { name: "se-site", lang: "en" },
      platform: {},
      theme: { element: "test-theme", variables: {}, regions: {} },
    },
    items: [
      {
        id: "page-1",
        title: "Page One",
        slug: "page-1",
        location: "pages/page-1/index.html",
        order: 1,
        parent: null,
        indent: 0,
        metadata: {
          published: true,
          locked: false,
          status: "",
          created: 1,
          updated: 2,
        },
      },
    ],
  };
}

describe("haxcms-site-editor instantiation", () => {
  let element;
  let saved = {};

  beforeEach(async () => {
    saved = {
      manifest: store.manifest,
      editMode: store.editMode,
      activeId: store.activeId,
      appReady: store.appReady,
    };
    store.manifest = makeManifest();
    store.editMode = false;
    store.activeId = null;
    store.appReady = true;
    element = await fixture(html`<haxcms-site-editor></haxcms-site-editor>`);
  });

  afterEach(() => {
    store.manifest = saved.manifest;
    store.editMode = saved.editMode;
    store.activeId = saved.activeId;
    store.appReady = saved.appReady;
  });

  it("instantiates with the correct tag", () => {
    expect(element).to.exist;
    expect(element.tagName.toLowerCase()).to.equal("haxcms-site-editor");
  });

  it("has the expected static tag property", () => {
    const ctor = customElements.get("haxcms-site-editor");
    expect(ctor.tag).to.equal("haxcms-site-editor");
  });

  it("has the expected default property state", () => {
    expect(element.method).to.equal("POST");
    expect(element.editMode).to.equal(false);
    expect(element.__maxRefreshRetries).to.equal(2);
    expect(element.__refreshRetryCounts).to.exist;
  });

  it("breaks the shadow root by design (createRenderRoot returns this)", () => {
    expect(element.createRenderRoot()).to.equal(element);
  });
});

describe("haxcms-site-editor settings saves (haxtheweb/issues#3542 E2)", () => {
  let element;
  let saved = {};
  let fired;
  const record = () => fired++;

  beforeEach(async () => {
    saved = { manifest: store.manifest, appReady: store.appReady };
    store.manifest = makeManifest();
    store.appReady = true;
    fired = 0;
    element = await fixture(html`<haxcms-site-editor></haxcms-site-editor>`);
    globalThis.addEventListener("haxcms-trigger-update", record);
  });

  afterEach(() => {
    globalThis.removeEventListener("haxcms-trigger-update", record);
    store.manifest = saved.manifest;
    store.appReady = saved.appReady;
  });

  it("loads the site again in place, without reloading the page", async () => {
    const response = { detail: { response: { status: 200, data: {} } } };
    element._handleManifestResponse(response);
    element._handleAppearanceSettingsResponse(response);
    element._handleAllowedBlocksResponse(response);
    element._handleEditorSettingsResponse(response);
    element._handlePlatformSettingsResponse(response);
    // each asks for site.json again; a page reload would end this run
    expect(fired).to.equal(5);
  });
});

describe("haxcms-site-editor _extractPageBreakItemId", () => {
  let element;
  let saved = {};

  beforeEach(async () => {
    saved = {
      manifest: store.manifest,
      editMode: store.editMode,
      activeId: store.activeId,
      appReady: store.appReady,
    };
    store.manifest = makeManifest();
    store.editMode = false;
    store.activeId = null;
    store.appReady = true;
    element = await fixture(html`<haxcms-site-editor></haxcms-site-editor>`);
  });

  afterEach(() => {
    store.manifest = saved.manifest;
    store.editMode = saved.editMode;
    store.activeId = saved.activeId;
    store.appReady = saved.appReady;
  });

  it("returns null for non-string content", () => {
    expect(element._extractPageBreakItemId(null)).to.equal(null);
    expect(element._extractPageBreakItemId(undefined)).to.equal(null);
    expect(element._extractPageBreakItemId(123)).to.equal(null);
    expect(element._extractPageBreakItemId({})).to.equal(null);
  });

  it("returns null for empty string", () => {
    expect(element._extractPageBreakItemId("")).to.equal(null);
  });

  it("returns null for content without page-break", () => {
    expect(element._extractPageBreakItemId("<p>hello</p>")).to.equal(null);
  });

  it("returns null for page-break without item-id", () => {
    expect(
      element._extractPageBreakItemId("<page-break></page-break>"),
    ).to.equal(null);
  });

  it("extracts item-id with double quotes", () => {
    const content = '<page-break item-id="abc-123"></page-break>';
    expect(element._extractPageBreakItemId(content)).to.equal("abc-123");
  });

  it("extracts item-id with single quotes", () => {
    const content = "<page-break item-id='xyz-789'></page-break>";
    expect(element._extractPageBreakItemId(content)).to.equal("xyz-789");
  });

  it("extracts item-id from content with surrounding elements", () => {
    const content =
      '<p>Intro</p><page-break item-id="page-42"></page-break><p>More</p>';
    expect(element._extractPageBreakItemId(content)).to.equal("page-42");
  });

  it("is case insensitive on the tag name", () => {
    const content = '<PAGE-BREAK item-id="upper-1"></PAGE-BREAK>';
    expect(element._extractPageBreakItemId(content)).to.equal("upper-1");
  });

  it("extracts only the first page-break item-id", () => {
    const content =
      '<page-break item-id="first"></page-break><page-break item-id="second"></page-break>';
    expect(element._extractPageBreakItemId(content)).to.equal("first");
  });
});

describe("haxcms-site-editor response helpers", () => {
  let element;
  let saved = {};

  beforeEach(async () => {
    saved = {
      manifest: store.manifest,
      editMode: store.editMode,
      appReady: store.appReady,
    };
    store.manifest = makeManifest();
    store.editMode = false;
    store.appReady = true;
    element = await fixture(html`<haxcms-site-editor></haxcms-site-editor>`);
  });

  afterEach(() => {
    store.manifest = saved.manifest;
    store.editMode = saved.editMode;
    store.appReady = saved.appReady;
  });

  describe("_responseStatusCode", () => {
    it("returns 0 for null or non-object response", () => {
      expect(element._responseStatusCode(null)).to.equal(0);
      expect(element._responseStatusCode(undefined)).to.equal(0);
      expect(element._responseStatusCode("string")).to.equal(0);
    });

    it("returns numeric status directly", () => {
      expect(element._responseStatusCode({ status: 200 })).to.equal(200);
      expect(element._responseStatusCode({ status: 404 })).to.equal(404);
    });

    it("parses string status to number", () => {
      expect(element._responseStatusCode({ status: "200" })).to.equal(200);
      expect(element._responseStatusCode({ status: "404" })).to.equal(404);
    });

    it("returns 0 for non-numeric string status", () => {
      expect(element._responseStatusCode({ status: "not-a-number" })).to.equal(
        0,
      );
    });

    it("returns 0 when status is not present", () => {
      expect(element._responseStatusCode({})).to.equal(0);
    });
  });

  describe("_responseStatusText", () => {
    it("returns fallback for null or non-object response", () => {
      expect(element._responseStatusText(null)).to.equal(
        "That could not be done. Try again.",
      );
      expect(element._responseStatusText(null, "Custom fallback")).to.equal(
        "Custom fallback",
      );
    });

    it("returns statusText when present and non-empty", () => {
      expect(element._responseStatusText({ statusText: "Not Found" })).to.equal(
        "Not Found",
      );
    });

    it("trims whitespace from statusText", () => {
      expect(element._responseStatusText({ statusText: "  OK  " })).to.equal(
        "OK",
      );
    });

    it("falls back to message when statusText is empty", () => {
      expect(
        element._responseStatusText({ statusText: "", message: "Error msg" }),
      ).to.equal("Error msg");
    });

    it("falls back to data.message when statusText and message are empty", () => {
      expect(
        element._responseStatusText({
          statusText: "",
          message: "",
          data: { message: "Data msg" },
        }),
      ).to.equal("Data msg");
    });

    it("returns fallback when no message fields are present", () => {
      expect(element._responseStatusText({})).to.equal(
        "That could not be done. Try again.",
      );
    });
  });

  describe("_isSuccessfulResponse", () => {
    it("returns true for 2xx status", () => {
      expect(element._isSuccessfulResponse({ status: 200 })).to.equal(true);
      expect(element._isSuccessfulResponse({ status: 204 })).to.equal(true);
      expect(element._isSuccessfulResponse({ status: 299 })).to.equal(true);
    });

    it("returns true for status 0", () => {
      expect(element._isSuccessfulResponse({ status: 0 })).to.equal(true);
    });

    it("returns false for 4xx and 5xx status", () => {
      expect(element._isSuccessfulResponse({ status: 404 })).to.equal(false);
      expect(element._isSuccessfulResponse({ status: 500 })).to.equal(false);
    });

    it("returns true for null response (status 0 = success)", () => {
      // null response has status 0 which is treated as successful
      expect(element._isSuccessfulResponse(null)).to.equal(true);
    });
  });
});

describe("haxcms-site-editor _siteName", () => {
  let element;
  let saved = {};

  beforeEach(async () => {
    saved = {
      manifest: store.manifest,
      editMode: store.editMode,
      appReady: store.appReady,
    };
    store.manifest = makeManifest();
    store.editMode = false;
    store.appReady = true;
    element = await fixture(html`<haxcms-site-editor></haxcms-site-editor>`);
  });

  afterEach(() => {
    store.manifest = saved.manifest;
    store.editMode = saved.editMode;
    store.appReady = saved.appReady;
  });

  it("returns the site name from manifest.metadata.site.name", async () => {
    element.manifest = makeManifest();
    expect(element._siteName()).to.equal("se-site");
  });

  it("returns empty string when manifest is null", () => {
    element.manifest = null;
    expect(element._siteName()).to.equal("");
  });

  it("returns empty string when metadata.site is missing", () => {
    element.manifest = { id: "x", title: "X", metadata: {}, items: [] };
    expect(element._siteName()).to.equal("");
  });

  it("returns empty string when metadata.site.name is missing", () => {
    element.manifest = {
      id: "x",
      title: "X",
      metadata: { site: {} },
      items: [],
    };
    expect(element._siteName()).to.equal("");
  });
});

describe("haxcms-site-editor normalize helpers", () => {
  let element;
  let saved = {};

  beforeEach(async () => {
    saved = {
      manifest: store.manifest,
      editMode: store.editMode,
      appReady: store.appReady,
    };
    store.manifest = makeManifest();
    store.editMode = false;
    store.appReady = true;
    element = await fixture(html`<haxcms-site-editor></haxcms-site-editor>`);
  });

  afterEach(() => {
    store.manifest = saved.manifest;
    store.editMode = saved.editMode;
    store.appReady = saved.appReady;
  });

  describe("_normalizeEndpointTarget", () => {
    it("returns empty string for non-string or empty input", () => {
      expect(element._normalizeEndpointTarget(null)).to.equal("");
      expect(element._normalizeEndpointTarget("")).to.equal("");
      expect(element._normalizeEndpointTarget(123)).to.equal("");
    });

    it("trims whitespace", () => {
      expect(element._normalizeEndpointTarget("  /api  ")).to.equal("/api");
    });

    it("returns http/https URLs as-is", () => {
      expect(
        element._normalizeEndpointTarget("http://example.com/api"),
      ).to.equal("http://example.com/api");
      expect(
        element._normalizeEndpointTarget("https://example.com/api"),
      ).to.equal("https://example.com/api");
    });

    it("returns absolute paths as-is", () => {
      expect(element._normalizeEndpointTarget("/api/endpoint")).to.equal(
        "/api/endpoint",
      );
    });

    it("prepends slash to relative paths", () => {
      expect(element._normalizeEndpointTarget("api/endpoint")).to.equal(
        "/api/endpoint",
      );
    });
  });

  describe("_normalizeRequestMethod", () => {
    it("returns uppercased method when provided", () => {
      expect(element._normalizeRequestMethod("get")).to.equal("GET");
      expect(element._normalizeRequestMethod("post")).to.equal("POST");
      expect(element._normalizeRequestMethod("Put")).to.equal("PUT");
    });

    it("trims whitespace before uppercasing", () => {
      expect(element._normalizeRequestMethod("  get  ")).to.equal("GET");
    });

    it("falls back to this.method when argument is empty", () => {
      element.method = "PUT";
      expect(element._normalizeRequestMethod("")).to.equal("PUT");
    });

    it("falls back to POST when both argument and this.method are empty", () => {
      element.method = "";
      expect(element._normalizeRequestMethod("")).to.equal("POST");
    });

    it("falls back to POST when argument is non-string", () => {
      expect(element._normalizeRequestMethod(null)).to.equal("POST");
    });
  });
});

describe("haxcms-site-editor refresh retry helpers", () => {
  let element;
  let saved = {};

  beforeEach(async () => {
    saved = {
      manifest: store.manifest,
      editMode: store.editMode,
      appReady: store.appReady,
    };
    store.manifest = makeManifest();
    store.editMode = false;
    store.appReady = true;
    element = await fixture(html`<haxcms-site-editor></haxcms-site-editor>`);
  });

  afterEach(() => {
    store.manifest = saved.manifest;
    store.editMode = saved.editMode;
    store.appReady = saved.appReady;
  });

  describe("_getRefreshRetryKey", () => {
    it("returns target.id when present", () => {
      expect(element._getRefreshRetryKey({ id: "req-1" })).to.equal("req-1");
    });

    it("returns unknown-request when target has no id", () => {
      expect(element._getRefreshRetryKey({})).to.equal("unknown-request");
    });

    it("returns unknown-request when target is null", () => {
      expect(element._getRefreshRetryKey(null)).to.equal("unknown-request");
    });
  });

  describe("_incrementRefreshRetryCount", () => {
    it("increments from 0 to 1 on first call", () => {
      const result = element._incrementRefreshRetryCount({ id: "req-a" });
      expect(result.retryKey).to.equal("req-a");
      expect(result.retryCount).to.equal(1);
    });

    it("increments further on subsequent calls", () => {
      element._incrementRefreshRetryCount({ id: "req-b" });
      const result = element._incrementRefreshRetryCount({ id: "req-b" });
      expect(result.retryCount).to.equal(2);
    });
  });

  describe("_clearRefreshRetryCount", () => {
    it("clears a specific retry count by target", () => {
      element._incrementRefreshRetryCount({ id: "req-c" });
      element._clearRefreshRetryCount({ id: "req-c" });
      expect(element.__refreshRetryCounts["req-c"]).to.be.undefined;
    });

    it("clears a specific retry count by key string", () => {
      element._incrementRefreshRetryCount({ id: "req-d" });
      element._clearRefreshRetryCount("req-d");
      expect(element.__refreshRetryCounts["req-d"]).to.be.undefined;
    });

    it("is a no-op when key does not exist", () => {
      expect(() =>
        element._clearRefreshRetryCount("nonexistent"),
      ).to.not.throw();
    });
  });

  describe("_clearAllRefreshRetryCounts", () => {
    it("clears all retry counts", () => {
      element._incrementRefreshRetryCount({ id: "a" });
      element._incrementRefreshRetryCount({ id: "b" });
      element._clearAllRefreshRetryCounts();
      expect(Object.keys(element.__refreshRetryCounts).length).to.equal(0);
    });
  });

  describe("_resetRefreshRetryCountFromResponse", () => {
    it("clears retry count from event detail target", () => {
      element._incrementRefreshRetryCount({ id: "req-e" });
      element._resetRefreshRetryCountFromResponse({
        detail: { target: { id: "req-e" } },
      });
      expect(element.__refreshRetryCounts["req-e"]).to.be.undefined;
    });

    it("is a no-op when no target is available", () => {
      expect(() =>
        element._resetRefreshRetryCountFromResponse({}),
      ).to.not.throw();
      expect(() =>
        element._resetRefreshRetryCountFromResponse(null),
      ).to.not.throw();
    });
  });
});

describe("haxcms-site-editor _buildRequestTarget", () => {
  let element;
  let saved = {};

  beforeEach(async () => {
    saved = {
      manifest: store.manifest,
      editMode: store.editMode,
      appReady: store.appReady,
    };
    store.manifest = makeManifest();
    store.editMode = false;
    store.appReady = true;
    element = await fixture(html`<haxcms-site-editor></haxcms-site-editor>`);
  });

  afterEach(() => {
    store.manifest = saved.manifest;
    store.editMode = saved.editMode;
    store.appReady = saved.appReady;
  });

  it("creates a target with default id and body", () => {
    const target = element._buildRequestTarget();
    expect(target.id).to.equal("site-request");
    expect(target.body).to.deep.equal({});
    expect(target.headers).to.deep.equal({});
  });

  it("creates a target with custom id, body, and headers", () => {
    const target = element._buildRequestTarget("my-req", { key: "val" }, null, {
      "X-Custom": "yes",
    });
    expect(target.id).to.equal("my-req");
    expect(target.body).to.deep.equal({ key: "val" });
    expect(target.headers["X-Custom"]).to.equal("yes");
  });

  it("generateRequest adds Authorization header when jwt is set", async () => {
    element.jwt = "test-jwt-token";
    const target = element._buildRequestTarget("req", {}, null, {});
    await target.generateRequest();
    expect(target.headers.Authorization).to.equal("Bearer test-jwt-token");
  });

  it("generateRequest calls requestExecutor when provided", async () => {
    let executorCalled = false;
    const executor = (_t) => {
      executorCalled = true;
      return "result";
    };
    const target = element._buildRequestTarget("req", {}, executor, {});
    const result = await target.generateRequest();
    expect(executorCalled).to.equal(true);
    expect(result).to.equal("result");
  });

  it("generateRequest returns null when no executor is provided", async () => {
    const target = element._buildRequestTarget("req", {}, null, {});
    const result = await target.generateRequest();
    expect(result).to.equal(null);
  });
});

describe("haxcms-site-editor event handlers", () => {
  let element;
  let saved = {};

  beforeEach(async () => {
    saved = {
      manifest: store.manifest,
      editMode: store.editMode,
      appReady: store.appReady,
      userData: store.userData,
    };
    store.manifest = makeManifest();
    store.editMode = false;
    store.appReady = true;
    store.userData = {};
    element = await fixture(html`<haxcms-site-editor></haxcms-site-editor>`);
  });

  afterEach(() => {
    store.manifest = saved.manifest;
    store.editMode = saved.editMode;
    store.appReady = saved.appReady;
    store.userData = saved.userData;
  });

  describe("_handleUserDataResponse", () => {
    it("sets store.userData and dispatches haxcms-user-data-updated", () => {
      let received = null;
      element.addEventListener("haxcms-user-data-updated", (e) => {
        received = e.detail;
      });
      element._handleUserDataResponse({
        detail: { response: { data: { name: "Test User" } } },
      });
      expect(store.userData).to.deep.equal({ name: "Test User" });
      expect(received).to.deep.equal({ name: "Test User" });
    });

    it("is a no-op when response has no data", () => {
      let received = false;
      element.addEventListener("haxcms-user-data-updated", () => {
        received = true;
      });
      element._handleUserDataResponse({ detail: { response: {} } });
      expect(received).to.equal(false);
    });
  });

  describe("_handleNodeDetailsResponse", () => {
    it("patches the item's place and the page-break a content save would send", () => {
      const pageBreak = globalThis.document.createElement("page-break");
      pageBreak.setAttribute("item-id", "page-1");
      pageBreak.setAttribute("slug", "page-1");
      pageBreak.setAttribute("order", "1");
      globalThis.document.body.appendChild(pageBreak);
      try {
        element._handleNodeDetailsResponse({
          detail: {
            response: {
              data: {
                id: "page-1",
                slug: "parent/page-1",
                parent: "page-0",
                order: 3,
                indent: 1,
              },
            },
          },
        });
        const item = store.findItem("page-1");
        expect(item.parent).to.equal("page-0");
        expect(item.order).to.equal(3);
        expect(item.indent).to.equal(1);
        expect(pageBreak.getAttribute("parent")).to.equal("page-0");
        expect(pageBreak.getAttribute("order")).to.equal("3");
        expect(pageBreak.getAttribute("slug")).to.equal("parent/page-1");
        // back to the top level: the page-break carries no parent
        element._handleNodeDetailsResponse({
          detail: {
            response: {
              data: { id: "page-1", slug: "page-1", parent: null, order: 0 },
            },
          },
        });
        expect(store.findItem("page-1").parent).to.equal(null);
        expect(pageBreak.hasAttribute("parent")).to.equal(false);
        expect(pageBreak.getAttribute("order")).to.equal("0");
      } finally {
        pageBreak.remove();
      }
    });
  });

  describe("_handleContentSearchResponse", () => {
    it("dispatches search results with matches from results array", () => {
      let received = null;
      globalThis.addEventListener(
        "haxcms-content-dashboard-search-results",
        (e) => {
          received = e.detail;
        },
      );
      try {
        element._handleContentSearchResponse({
          detail: {
            response: {
              data: {
                operation: "search",
                query: "test",
                results: [{ id: "page-1" }, { id: "page-2" }],
              },
            },
          },
        });
        expect(received).to.exist;
        expect(received.query).to.equal("test");
        expect(received.matches).to.include("page-1");
        expect(received.matches).to.include("page-2");
      } finally {
        globalThis.removeEventListener(
          "haxcms-content-dashboard-search-results",
          () => {},
        );
      }
    });

    it("dispatches replace results when operation is replace", () => {
      let received = null;
      const handler = (e) => {
        received = e.detail;
      };
      globalThis.addEventListener(
        "haxcms-content-dashboard-replace-results",
        handler,
      );
      try {
        element._handleContentSearchResponse({
          detail: {
            response: {
              data: {
                operation: "replace",
                query: "old",
                results: [],
              },
            },
          },
        });
        expect(received).to.exist;
        expect(received.operation).to.equal("replace");
      } finally {
        globalThis.removeEventListener(
          "haxcms-content-dashboard-replace-results",
          handler,
        );
      }
    });

    it("handles matches array as results source", () => {
      let received = null;
      const handler = (e) => {
        received = e.detail;
      };
      globalThis.addEventListener(
        "haxcms-content-dashboard-search-results",
        handler,
      );
      try {
        element._handleContentSearchResponse({
          detail: {
            response: {
              data: {
                matches: [{ id: "m1" }, { id: "m2" }],
              },
            },
          },
        });
        expect(received).to.exist;
        expect(received.matches).to.include("m1");
        expect(received.matches).to.include("m2");
      } finally {
        globalThis.removeEventListener(
          "haxcms-content-dashboard-search-results",
          handler,
        );
      }
    });

    it("handles string id by converting number ids to strings", () => {
      let received = null;
      const handler = (e) => {
        received = e.detail;
      };
      globalThis.addEventListener(
        "haxcms-content-dashboard-search-results",
        handler,
      );
      try {
        element._handleContentSearchResponse({
          detail: {
            response: {
              data: {
                results: [{ id: 123 }, { id: 456 }],
              },
            },
          },
        });
        expect(received.matches).to.include("123");
        expect(received.matches).to.include("456");
      } finally {
        globalThis.removeEventListener(
          "haxcms-content-dashboard-search-results",
          handler,
        );
      }
    });

    it("handles string results as match ids", () => {
      let received = null;
      const handler = (e) => {
        received = e.detail;
      };
      globalThis.addEventListener(
        "haxcms-content-dashboard-search-results",
        handler,
      );
      try {
        element._handleContentSearchResponse({
          detail: {
            response: {
              data: {
                results: ["str-id-1", "str-id-2"],
              },
            },
          },
        });
        expect(received.matches).to.include("str-id-1");
        expect(received.matches).to.include("str-id-2");
      } finally {
        globalThis.removeEventListener(
          "haxcms-content-dashboard-search-results",
          handler,
        );
      }
    });

    it("deduplicates match ids", () => {
      let received = null;
      const handler = (e) => {
        received = e.detail;
      };
      globalThis.addEventListener(
        "haxcms-content-dashboard-search-results",
        handler,
      );
      try {
        element._handleContentSearchResponse({
          detail: {
            response: {
              data: {
                results: [{ id: "dup" }, { id: "dup" }, { id: "unique" }],
              },
            },
          },
        });
        expect(received.matches.length).to.equal(2);
      } finally {
        globalThis.removeEventListener(
          "haxcms-content-dashboard-search-results",
          handler,
        );
      }
    });
  });

  describe("loadingChanged", () => {
    it("sets loading from event detail value", () => {
      element.loadingChanged({ detail: { value: true } });
      expect(element.loading).to.equal(true);
      element.loadingChanged({ detail: { value: false } });
      expect(element.loading).to.equal(false);
    });
  });

  describe("saveOutline reports to the site admin dialog", () => {
    // the same request as before, plus haxcms-admin-save-result so
    // Structure shows Saving and Saved like the other panels
    let realRequest, realSite, realHandle, results, calls;
    const onResult = (e) => results.push(e.detail);
    beforeEach(() => {
      results = [];
      calls = [];
      realRequest = element._requestJson;
      realSite = element._siteName;
      realHandle = element._handleOutlineResponse;
      element._siteName = () => "site";
      element._handleOutlineResponse = () => {};
      globalThis.addEventListener("haxcms-admin-save-result", onResult);
    });
    afterEach(() => {
      element._requestJson = realRequest;
      element._siteName = realSite;
      element._handleOutlineResponse = realHandle;
      globalThis.removeEventListener("haxcms-admin-save-result", onResult);
    });
    const items = [{ id: "a", title: "A" }];

    it("sends the same request and reports success", async () => {
      element._requestJson = (options) => {
        calls.push(options);
        options.onSuccess({ status: 200, data: { items: items } });
        return Promise.resolve({ status: 200 });
      };
      element.saveOutline({ detail: items });
      await new Promise((r) => setTimeout(r, 0));
      expect(calls.length).to.equal(1);
      expect(calls[0].requestId).to.equal("outlineupdateajax");
      expect(calls[0].operationName).to.equal("@site/updateSiteOutline");
      expect(calls[0].payload).to.deep.equal({
        site: { name: "site" },
        items: items,
      });
      expect(results).to.deep.equal([
        { operation: "@site/updateSiteOutline", ok: true },
      ]);
    });

    it("reports a failed request", async () => {
      element._requestJson = (options) => {
        calls.push(options);
        return Promise.resolve(null);
      };
      element.saveOutline({ detail: items });
      await new Promise((r) => setTimeout(r, 0));
      expect(calls.length).to.equal(1);
      expect(results).to.deep.equal([
        { operation: "@site/updateSiteOutline", ok: false },
      ]);
    });

    it("reports when there is no site to save to", () => {
      element._siteName = () => "";
      element._requestJson = (options) => calls.push(options);
      element.saveOutline({ detail: items });
      expect(calls.length).to.equal(0);
      expect(results).to.deep.equal([
        { operation: "@site/updateSiteOutline", ok: false },
      ]);
    });
  });

  describe("createNode keepOpen", () => {
    // the add area makes pages and keeps the admin dialog open
    let realRequest, realAllows, realManifest, hides, pushes, realPush;
    const onHide = () => {
      hides++;
    };
    beforeEach(() => {
      hides = 0;
      pushes = 0;
      realRequest = element._requestJson;
      realAllows = store.platformAllows;
      realManifest = element.manifest;
      realPush = globalThis.history.pushState;
      store.platformAllows = () => true;
      element.manifest = { metadata: { site: { name: "s" } } };
      element._requestJson = async (opts) => {
        opts.onSuccess({ data: { id: "n1", slug: "n1", title: "N" } });
      };
      globalThis.history.pushState = () => {
        pushes++;
      };
      globalThis.addEventListener("simple-modal-hide", onHide);
    });
    afterEach(() => {
      element._requestJson = realRequest;
      store.platformAllows = realAllows;
      element.manifest = realManifest;
      globalThis.history.pushState = realPush;
      globalThis.removeEventListener("simple-modal-hide", onHide);
    });

    it("closes the dialog and goes to the new page by default, as before", async () => {
      await element.createNode({ detail: { values: { node: {} } } });
      await new Promise((r) => setTimeout(r, 1000));
      expect(hides).to.equal(1);
      expect(pushes).to.equal(1);
    });

    it("keepOpen stays put, and the success event names the page", async () => {
      let success = null;
      const onSuccess = (e) => {
        success = e.detail;
      };
      globalThis.addEventListener("haxcms-create-node-success", onSuccess);
      try {
        await element.createNode({
          detail: { values: { node: {} }, keepOpen: true },
        });
        await new Promise((r) => setTimeout(r, 1000));
      } finally {
        globalThis.removeEventListener("haxcms-create-node-success", onSuccess);
      }
      expect(hides).to.equal(0);
      expect(pushes).to.equal(0);
      expect(success.item.id).to.equal("n1");
    });
  });

  describe("deleteNode keepOpen", () => {
    // the Content admin's bulk Delete keeps the admin dialog open
    let realRequest, realAllows, hides;
    const onHide = () => {
      hides++;
    };
    beforeEach(() => {
      hides = 0;
      realRequest = element._requestJson;
      realAllows = store.platformAllows;
      store.platformAllows = () => true;
      element._requestJson = () => {};
      globalThis.addEventListener("simple-modal-hide", onHide);
    });
    afterEach(() => {
      element._requestJson = realRequest;
      store.platformAllows = realAllows;
      globalThis.removeEventListener("simple-modal-hide", onHide);
    });

    it("closes the dialog by default, as before", () => {
      element.deleteNode({ detail: { item: { id: "a" } } });
      expect(hides).to.equal(1);
    });

    it("leaves the dialog open with keepOpen", () => {
      element.deleteNode({ detail: { item: { id: "a" }, keepOpen: true } });
      expect(hides).to.equal(0);
    });

    it("keepOpen only moves off the page when the deleted page is showing", () => {
      const realReplace = globalThis.history.replaceState;
      const realActive = store.activeId;
      let moves = 0;
      globalThis.history.replaceState = () => {
        moves++;
      };
      try {
        store.activeId = "showing";
        element._handleDeleteResponse({
          detail: { keepOpen: true, itemId: "other" },
        });
        expect(moves).to.equal(0);
        element._handleDeleteResponse({
          detail: { keepOpen: true, itemId: "showing" },
        });
        expect(moves).to.equal(1);
        element._handleDeleteResponse({ detail: {} });
        expect(moves).to.equal(2);
      } finally {
        globalThis.history.replaceState = realReplace;
        store.activeId = realActive;
      }
    });
  });

  describe("moving pages from inside the open admin", () => {
    // deleting the page showing, or renaming it in Structure, used to drop
    // ?admin=… and close the admin
    let realUrl;
    beforeEach(() => {
      realUrl = globalThis.location.href;
    });
    afterEach(() => {
      globalThis.history.replaceState({}, null, realUrl);
    });

    it("keeps the admin route on the new page URL only when the admin is open", () => {
      const base = globalThis.location.pathname;
      globalThis.history.replaceState({}, null, `${base}?admin=content`);
      expect(element._keepAdminRoute("fallback-page")).to.equal(
        "fallback-page?admin=content",
      );
      globalThis.history.replaceState({}, null, base);
      expect(element._keepAdminRoute("fallback-page")).to.equal(
        "fallback-page",
      );
    });

    it("a keepOpen delete of the page showing keeps ?admin; a plain delete does not", () => {
      const realReplace = globalThis.history.replaceState.bind(
        globalThis.history,
      );
      const realActive = store.activeId;
      const realFallback = store.fallbackItemSlug;
      const urls = [];
      realReplace({}, null, `${globalThis.location.pathname}?admin=content`);
      globalThis.history.replaceState = (state, title, url) => {
        urls.push(url);
      };
      const noPop = (e) => e.stopImmediatePropagation();
      globalThis.addEventListener("popstate", noPop, true);
      try {
        store.activeId = "showing";
        store.fallbackItemSlug = () => "home";
        element._handleDeleteResponse({
          detail: { keepOpen: true, itemId: "showing" },
        });
        element._handleDeleteResponse({ detail: { itemId: "showing" } });
        expect(urls).to.deep.equal(["home?admin=content", "home"]);
      } finally {
        globalThis.removeEventListener("popstate", noPop, true);
        globalThis.history.replaceState = realReplace;
        store.activeId = realActive;
        store.fallbackItemSlug = realFallback;
      }
    });
  });

  describe("__deleteNodeResponseChanged", () => {
    it("dispatches toast when response has title", () => {
      let toastReceived = null;
      const handler = (e) => {
        toastReceived = e.detail;
      };
      globalThis.addEventListener("haxcms-toast-show", handler);
      try {
        element.__deleteNodeResponseChanged({
          detail: { value: { data: { title: "Deleted Page" } } },
        });
        expect(toastReceived).to.exist;
        expect(toastReceived.text).to.include("Deleted Page");
      } finally {
        globalThis.removeEventListener("haxcms-toast-show", handler);
      }
    });

    it("is a no-op when response has no title", () => {
      let toastFired = false;
      const handler = () => {
        toastFired = true;
      };
      globalThis.addEventListener("haxcms-toast-show", handler);
      try {
        element.__deleteNodeResponseChanged({
          detail: { value: { data: {} } },
        });
        expect(toastFired).to.equal(false);
      } finally {
        globalThis.removeEventListener("haxcms-toast-show", handler);
      }
    });
  });
});

describe("haxcms-site-editor lastErrorChanged", () => {
  let element;
  let saved = {};

  beforeEach(async () => {
    saved = {
      manifest: store.manifest,
      editMode: store.editMode,
      appReady: store.appReady,
      jwt: store.jwt,
    };
    store.manifest = makeManifest();
    store.editMode = false;
    store.appReady = true;
    store.jwt = null;
    element = await fixture(html`<haxcms-site-editor></haxcms-site-editor>`);
    element.jwt = null;
  });

  afterEach(() => {
    store.manifest = saved.manifest;
    store.editMode = saved.editMode;
    store.appReady = saved.appReady;
    store.jwt = saved.jwt;
  });

  it("is a no-op when e.detail.value is falsy", () => {
    expect(() => element.lastErrorChanged({ detail: {} })).to.not.throw();
    expect(() => element.lastErrorChanged(null)).to.not.throw();
  });

  it("dispatches jwt-login-logout for 401 when no jwt", () => {
    let logoutFired = false;
    const handler = () => {
      logoutFired = true;
    };
    element.addEventListener("jwt-login-logout", handler);
    try {
      element.lastErrorChanged({
        detail: { value: { status: 401 } },
      });
      expect(logoutFired).to.equal(true);
    } finally {
      element.removeEventListener("jwt-login-logout", handler);
    }
  });

  it("dispatches jwt-login-logout for 403 when no jwt", () => {
    let logoutFired = false;
    const handler = () => {
      logoutFired = true;
    };
    element.addEventListener("jwt-login-logout", handler);
    try {
      element.lastErrorChanged({
        detail: { value: { status: 403 } },
      });
      expect(logoutFired).to.equal(true);
    } finally {
      element.removeEventListener("jwt-login-logout", handler);
    }
  });

  it("dispatches jwt-login-refresh-token for 401 when jwt is present", () => {
    let refreshFired = false;
    const handler = () => {
      refreshFired = true;
    };
    element.addEventListener("jwt-login-refresh-token", handler);
    try {
      element.jwt = "test-jwt";
      element.lastErrorChanged({
        detail: { value: { status: 401 }, target: { id: "req-1" } },
      });
      expect(refreshFired).to.equal(true);
    } finally {
      element.removeEventListener("jwt-login-refresh-token", handler);
      element.jwt = null;
    }
  });

  it("dispatches toast for non-401/403/405 errors", () => {
    let toastReceived = null;
    const handler = (e) => {
      toastReceived = e.detail;
    };
    globalThis.addEventListener("haxcms-toast-show", handler);
    try {
      element.lastErrorChanged({
        detail: { value: { status: 500, statusText: "Internal Error" } },
      });
      expect(toastReceived).to.exist;
      expect(toastReceived.text).to.include("500");
      expect(toastReceived.text).to.include("Internal Error");
    } finally {
      globalThis.removeEventListener("haxcms-toast-show", handler);
    }
  });

  // A denial no refresh can fix used to refresh, retry (re-sending the
  // request, e.g. an outline save) and then log the user out.
  const watch = (el) => {
    const seen = { logout: false, refresh: false, toast: null };
    const onLogout = () => {
      seen.logout = true;
    };
    const onRefresh = () => {
      seen.refresh = true;
    };
    const onToast = (e) => {
      seen.toast = e.detail;
    };
    el.addEventListener("jwt-login-logout", onLogout);
    el.addEventListener("jwt-login-refresh-token", onRefresh);
    globalThis.addEventListener("haxcms-toast-show", onToast);
    seen.stop = () => {
      el.removeEventListener("jwt-login-logout", onLogout);
      el.removeEventListener("jwt-login-refresh-token", onRefresh);
      globalThis.removeEventListener("haxcms-toast-show", onToast);
    };
    return seen;
  };

  [
    [
      403,
      "FEATURE_DISABLED_OUTLINE",
      "Outline operations are disabled for this site",
    ],
    [403, "SITE_ACCESS_DENIED", "Access denied to site"],
    [403, "FILE_PATH_INVALID", "Invalid output file path"],
    [405, "METHOD_NOT_ALLOWED", "Method not allowed"],
  ].forEach(([status, code, message]) => {
    it(`keeps the session on a ${status} ${code} denial and shows why`, () => {
      element.jwt = "test-jwt";
      const seen = watch(element);
      try {
        element.lastErrorChanged({
          detail: {
            value: { status, statusText: message, code, message },
            target: { id: "outlineupdateajax" },
          },
        });
        expect(seen.refresh).to.equal(false);
        expect(seen.logout).to.equal(false);
        expect(seen.toast).to.exist;
        expect(seen.toast.text).to.include(message);
      } finally {
        seen.stop();
        element.jwt = null;
      }
    });
  });

  it("still refreshes on a 403 whose code is a stale sign-in", () => {
    element.jwt = "test-jwt";
    const seen = watch(element);
    try {
      element.lastErrorChanged({
        detail: {
          value: {
            status: 403,
            statusText: "Invalid bearer token",
            code: "AUTH_TOKEN_INVALID",
            message: "Invalid bearer token",
          },
          target: { id: "outlineupdateajax" },
        },
      });
      expect(seen.refresh).to.equal(true);
      expect(seen.logout).to.equal(false);
    } finally {
      seen.stop();
      element.jwt = null;
    }
  });

  it("still refreshes on a 403 with no code (older backends)", () => {
    element.jwt = "test-jwt";
    const seen = watch(element);
    try {
      element.lastErrorChanged({
        detail: { value: { status: 403 }, target: { id: "req-legacy" } },
      });
      expect(seen.refresh).to.equal(true);
    } finally {
      seen.stop();
      element.jwt = null;
    }
  });

  it("leaves 401 refresh handling unchanged whatever the code", () => {
    element.jwt = "test-jwt";
    const seen = watch(element);
    try {
      element.lastErrorChanged({
        detail: {
          value: { status: 401, code: "SITE_ACCESS_DENIED" },
          target: { id: "req-401" },
        },
      });
      expect(seen.refresh).to.equal(true);
    } finally {
      seen.stop();
      element.jwt = null;
    }
  });

  it("_emitRequestError carries the backend code from a __failed envelope", () => {
    let captured = null;
    const original = element.lastErrorChanged;
    element.lastErrorChanged = (e) => {
      captured = e.detail.value;
    };
    try {
      element._emitRequestError({ id: "x" }, 403, "shown text", {
        status: 403,
        __failed: {
          status: 403,
          code: "FEATURE_DISABLED_OUTLINE",
          message: "Outline operations are disabled for this site",
        },
      });
      expect(captured.status).to.equal(403);
      expect(captured.statusText).to.equal("shown text");
      expect(captured.code).to.equal("FEATURE_DISABLED_OUTLINE");
      expect(captured.message).to.equal(
        "Outline operations are disabled for this site",
      );
    } finally {
      element.lastErrorChanged = original;
    }
  });
});

describe("haxcms-site-editor refreshRequest", () => {
  let element;
  let saved = {};

  beforeEach(async () => {
    saved = {
      manifest: store.manifest,
      editMode: store.editMode,
      appReady: store.appReady,
      jwt: store.jwt,
    };
    store.manifest = makeManifest();
    store.editMode = false;
    store.appReady = true;
    store.jwt = null;
    element = await fixture(html`<haxcms-site-editor></haxcms-site-editor>`);
  });

  afterEach(() => {
    store.manifest = saved.manifest;
    store.editMode = saved.editMode;
    store.appReady = saved.appReady;
    store.jwt = saved.jwt;
  });

  it("clears retry count and dispatches toast when no jwt provided", () => {
    let toastFired = false;
    const handler = () => {
      toastFired = true;
    };
    globalThis.addEventListener("haxcms-toast-show", handler);
    try {
      element.refreshRequest(null, null, "retry-key");
      expect(toastFired).to.equal(true);
    } finally {
      globalThis.removeEventListener("haxcms-toast-show", handler);
    }
  });

  it("sets jwt and updates element body/headers when jwt is provided", () => {
    const fakeElement = {
      body: { jwt: "old" },
      headers: {},
      generateRequest: () => {},
    };
    element.refreshRequest("new-jwt", fakeElement);
    expect(element.jwt).to.equal("new-jwt");
    expect(fakeElement.body.jwt).to.equal("new-jwt");
    expect(fakeElement.headers.Authorization).to.equal("Bearer new-jwt");
  });
});

describe("haxcms-site-editor _autoEnterEditModeForCreatedNode", () => {
  let element;
  let saved = {};

  beforeEach(async () => {
    saved = {
      manifest: store.manifest,
      editMode: store.editMode,
      appReady: store.appReady,
    };
    store.manifest = makeManifest();
    store.editMode = false;
    store.appReady = true;
    element = await fixture(html`<haxcms-site-editor></haxcms-site-editor>`);
  });

  afterEach(() => {
    store.manifest = saved.manifest;
    store.editMode = saved.editMode;
    store.appReady = saved.appReady;
    if (element.__autoEditDisposer) {
      element.__autoEditDisposer();
      element.__autoEditDisposer = null;
    }
    if (element.__autoEditSafetyTimer) {
      clearTimeout(element.__autoEditSafetyTimer);
      element.__autoEditSafetyTimer = null;
    }
  });

  it("is a no-op when node is null or has no id", () => {
    element._merlinCreated = true;
    element._autoEnterEditModeForCreatedNode(null);
    expect(element._merlinCreated).to.equal(false);
    expect(element.__autoEditDisposer).to.be.undefined;
  });

  it("is a no-op when node.id is missing", () => {
    element._merlinCreated = true;
    element._autoEnterEditModeForCreatedNode({ title: "No ID" });
    expect(element._merlinCreated).to.equal(false);
  });

  it("sets up autorun disposer and safety timer for valid node", () => {
    element._merlinCreated = true;
    element._autoEnterEditModeForCreatedNode({ id: "new-page", title: "New" });
    expect(element.__autoEditDisposer).to.exist;
    expect(element.__autoEditSafetyTimer).to.exist;
  });

  it("tears down previous disposer when called again", () => {
    element._merlinCreated = true;
    element._autoEnterEditModeForCreatedNode({ id: "page-a", title: "A" });
    element._autoEnterEditModeForCreatedNode({ id: "page-b", title: "B" });
    // second call should have torn down the first disposer
    expect(element.__autoEditDisposer).to.exist;
    // the disposer should be a new one (can't compare directly but should exist)
  });
});

describe("haxcms-site-editor pages with unsaved edits waiting", () => {
  let element;
  let saved = {};
  const toasts = [];
  const record = (e) => toasts.push(e.detail);
  // entering edit mode for real starts the whole HAX editor; these tests
  // are about being sent there, so the request is counted and turned away
  let editRequests = 0;
  let stopIntercept = null;
  const twoPages = () => {
    const manifest = makeManifest();
    manifest.items.push({
      ...manifest.items[0],
      id: "page-2",
      title: "Page Two",
      slug: "page-2",
      order: 2,
    });
    return manifest;
  };

  beforeEach(async () => {
    saved = {
      manifest: store.manifest,
      editMode: store.editMode,
      activeId: store.activeId,
      activeItemContent: store.activeItemContent,
      appReady: store.appReady,
    };
    store.manifest = twoPages();
    store.editMode = false;
    store.appReady = true;
    element = await fixture(html`<haxcms-site-editor></haxcms-site-editor>`);
    element.manifest = twoPages();
    await clearAllPageDrafts();
    toasts.length = 0;
    editRequests = 0;
    stopIntercept = intercept(store, "editMode", (change) => {
      if (change.newValue === true) {
        editRequests += 1;
        return null;
      }
      return change;
    });
    globalThis.addEventListener("haxcms-toast-show", record);
  });

  afterEach(async () => {
    globalThis.removeEventListener("haxcms-toast-show", record);
    stopIntercept();
    if (element.__autoEditDisposer) {
      element.__autoEditDisposer();
      element.__autoEditDisposer = null;
    }
    clearTimeout(element.__autoEditSafetyTimer);
    element.__autoEditSafetyTimer = null;
    clearTimeout(element.__moreDraftsTimer);
    await clearAllPageDrafts();
    store.manifest = saved.manifest;
    store.editMode = saved.editMode;
    store.activeId = saved.activeId;
    store.activeItemContent = saved.activeItemContent;
    store.appReady = saved.appReady;
  });

  const keep = (id) =>
    saveUnsavedWork(pageDraftKey("se-site", id), `<p>${id}</p>`, {
      itemId: id,
      title: id,
    });

  it("says nothing when no edits are waiting", async () => {
    await element._notePageDrafts();
    expect(toasts).to.have.length(0);
  });

  it("names the one page and offers to resume it", async () => {
    await keep("page-1");
    await element._notePageDrafts();
    expect(toasts).to.have.length(1);
    expect(toasts[0].text).to.contain("Page One");
    const buttons = Array.from(toasts[0].slot.children);
    expect(buttons.map((button) => button.textContent)).to.deep.equal([
      "Resume editing",
      "Discard edits",
    ]);
  });

  it("offers the kept edits back when a page save does not land", () => {
    const jwt = element.jwt;
    element.jwt = "a-token";
    // a server failure: plain words, no status number, one button
    element.__lastRequestError = {
      status: 500,
      statusText: "Operation failed",
    };
    expect(element._offerEditsAfterFailedSave("page-1")).to.equal(true);
    expect(toasts[0].text).to.equal(
      "This page was not saved: the server could not save it. Your edits are kept in this browser.",
    );
    expect(toasts[0].slot.textContent).to.equal("Resume editing");
    // a refusal the backend explains keeps its reason
    toasts.length = 0;
    element.__lastRequestError = {
      status: 423,
      statusText: "Locked",
      message: "Page is locked.",
    };
    element._offerEditsAfterFailedSave("page-1");
    expect(toasts[0].text).to.equal(
      "This page was not saved: Page is locked. Your edits are kept in this browser.",
    );
    // signed out: the sign-in screen is next, nothing to offer here
    toasts.length = 0;
    element.jwt = "";
    expect(element._offerEditsAfterFailedSave("page-1")).to.equal(false);
    expect(toasts).to.have.length(0);
    element.jwt = jwt;
  });

  it("throws the kept edits away only after asking", async () => {
    await keep("page-1");
    await element._notePageDrafts();
    const discard = toasts[0].slot.children[1];
    // "Keep them" leaves the copy where it is
    let restore = answerAdminDialogs({ confirm: () => false });
    expect(
      await element._discardKeptPageDraft("se-site", {
        id: "page-1",
        title: "Page One",
      }),
    ).to.equal(false);
    restore();
    expect(await listSitePageDrafts("se-site")).to.have.length(1);
    // the button asks, and "Discard edits" removes the copy and says so
    toasts.length = 0;
    restore = answerAdminDialogs({ confirm: () => true });
    discard.click();
    await waitUntil(() => toasts.length > 0, "the discard is confirmed");
    restore();
    expect(toasts[0].text).to.equal("Discarded the unsaved edits to Page One");
    expect(await listSitePageDrafts("se-site")).to.have.length(0);
  });

  it("offers every page when several are waiting", async () => {
    await keep("page-1");
    await keep("page-2");
    // a page that is no longer in the site is not offered
    await keep("page-gone");
    await element._notePageDrafts();
    expect(toasts).to.have.length(1);
    expect(toasts[0].text).to.contain("2 pages");
    const buttons = Array.from(toasts[0].slot.children);
    expect(buttons.map((button) => button.textContent).sort()).to.deep.equal([
      "Page One",
      "Page Two",
    ]);
    expect(buttons.every((button) => button.tagName === "BUTTON")).to.be.true;
    // the page just finished with is left out of the next reminder
    toasts.length = 0;
    await element._notePageDrafts("page-1");
    expect(toasts[0].text).to.contain("Page Two");
    // one page left: resume it, or discard its kept edits
    expect(toasts[0].slot.children).to.have.length(2);
  });

  it("opens the page for editing when its button is used", async () => {
    await keep("page-1");
    store.activeId = "page-1";
    store.activeItemContent = '<page-break item-id="page-1"></page-break>';
    await element._notePageDrafts();
    toasts[0].slot.children[0].click();
    // the page is already on screen, so there is nothing to wait for
    expect(editRequests).to.equal(1);
    expect(element.__resumedDraftId).to.equal("page-1");
    expect(element.__autoEditDisposer).to.equal(null);
  });

  it("waits out a running import before putting kept edits back", async () => {
    // hax-body skips an import that arrives while another runs, which
    // dropped the kept edits on Resume editing (haxtheweb/issues#3540)
    let importing = true;
    const body = document.createElement("div");
    body._contentState = {
      getState: (name) => name === "importing" && importing,
    };
    let settled = false;
    const wait = element._bodySettled(body).then(() => {
      settled = true;
    });
    await waitUntil(() => body._contentState.getState("importing"));
    expect(settled).to.equal(false);
    importing = false;
    body.dispatchEvent(new CustomEvent("hax-body-content-ready"));
    await wait;
    expect(settled).to.equal(true);
  });

  // Edit was just pressed and the page has not settled yet: nothing has said
  // its content is ready, so the draft is not being kept yet
  async function openUnsettled() {
    store.activeId = "page-1";
    element.editMode = true;
    const body = document.createElement("div");
    // eslint-disable-next-line haxtheweb-html/unsanitized-html-sink -- static test markup
    body.innerHTML = "<p>saved</p>";
    document.body.appendChild(body);
    const type = (text) => {
      const p = body.querySelector("p");
      p.dispatchEvent(
        new InputEvent("beforeinput", {
          bubbles: true,
          composed: true,
          data: text,
        }),
      );
      p.append(text);
    };
    const started = element._startPageDraft(body);
    const close = async () => {
      element.editMode = false;
      element.__draftKey = null;
      body.dispatchEvent(new CustomEvent("hax-body-content-ready"));
      await started;
      stopPageDraft();
      body.remove();
    };
    return { body, type, started, close };
  }

  it("keeps what was typed before the page settled when a save never lands", async () => {
    const { type, close } = await openUnsettled();
    type(" and typed");
    // the copy taken as the save goes out
    expect(await element._keepPageDraft()).to.equal(true);
    const drafts = await listSitePageDrafts("se-site");
    expect(drafts.map((d) => d.value)).to.deep.equal([
      "<p>saved and typed</p>",
    ]);
    await close();
  });

  it("reads of the page after a save never wipe what was typed since", async () => {
    const page = (text, settings = "") =>
      `<page-break item-id="page-1" ${settings}></page-break><p>${text}</p>`;
    const { body, type, close } = await openUnsettled();
    const imports = [];
    body.importContent = (html) => {
      imports.push(html);
      // eslint-disable-next-line haxtheweb-html/unsanitized-html-sink -- static test markup
      body.innerHTML = html;
    };
    try {
      // opening the page puts it in
      element._readPageIntoBody(body, page("saved"), true);
      expect(imports.length).to.equal(1);
      // the same page again: nothing to do, typed or not
      element._readPageIntoBody(body, page("saved"), false);
      expect(imports.length).to.equal(1);
      type(" and typed");
      element._readPageIntoBody(
        body,
        page("saved", 'description="saved"'),
        false,
      );
      expect(imports.length).to.equal(1);
      expect(body.querySelector("p").textContent).to.equal("saved and typed");
      expect(
        body.querySelector("page-break").getAttribute("description"),
      ).to.equal("saved");
      // restoring a revision replaces the page, edits included
      element.__replaceEdits = true;
      element._readPageIntoBody(body, page("older"), false);
      expect(imports.length).to.equal(2);
      expect(body.querySelector("p").textContent).to.equal("older");
      // an emptied editor always takes the page
      body.replaceChildren();
      element._readPageIntoBody(body, page("older"), false);
      expect(imports.length).to.equal(3);
      // so does another page
      element._readPageIntoBody(
        body,
        page("other").replace("page-1", "page-2"),
        false,
      );
      expect(imports.length).to.equal(4);
    } finally {
      await close();
    }
  });

  it("never offers back edits that are being saved (Edit right after Save)", async () => {
    const asked = [];
    const restore = answerAdminDialogs({
      confirm: (message) => {
        asked.push(message);
        return false;
      },
    });
    const open = async (landed) => {
      element.__draftKey = null;
      await saveUnsavedWork(pageDraftKey("se-site", "page-1"), "<p>mine</p>");
      element.__pageSave = { key: "se-site|page-1", at: Date.now(), landed };
      const { body, started, close } = await openUnsettled();
      body.dispatchEvent(new CustomEvent("hax-body-content-ready"));
      await started;
      const left = await listSitePageDrafts("se-site");
      await close();
      return left.length;
    };
    try {
      expect(await open(Promise.resolve(true))).to.equal(0);
      expect(asked.length).to.equal(0);
      // the save never landed: they are offered
      await open(Promise.resolve(false));
      expect(asked.length).to.equal(1);
    } finally {
      restore();
      element.__pageSave = null;
    }
  });

  it("never takes what was typed early for the saved page", async () => {
    const { body, type, started, close } = await openUnsettled();
    type(" and typed");
    body.dispatchEvent(new CustomEvent("hax-body-content-ready"));
    await started;
    expect(pageDraftDiffers()).to.equal(true);
    expect(await element._keepPageDraft()).to.equal(true);
    expect(await listSitePageDrafts("se-site")).to.have.length(1);
    await close();
  });

  it("starts from the settled page when nothing was typed early", async () => {
    const { body, started, close } = await openUnsettled();
    // a block finishes drawing itself while the page settles
    body.querySelector("p").setAttribute("resource", "#drawn");
    body.dispatchEvent(new CustomEvent("hax-body-content-ready"));
    await started;
    expect(pageDraftDiffers()).to.equal(false);
    await close();
  });

  it("still offers edits kept earlier when typing starts right away", async () => {
    await keep("page-1");
    const { body, type, started, close } = await openUnsettled();
    type(" and typed");
    await element._keepPageDraft();
    let asked = "";
    const restore = answerAdminDialogs({
      confirm: () => {
        asked = "yes";
        return false;
      },
    });
    body.dispatchEvent(new CustomEvent("hax-body-content-ready"));
    await started;
    restore();
    expect(asked).to.equal("yes");
    await close();
  });

  it("does not ask about kept edits in the middle of typing", async () => {
    await keep("page-1");
    const { body, type, started, close } = await openUnsettled();
    let asked = 0;
    let last = 0;
    const restore = answerAdminDialogs({
      confirm: () => {
        asked = Date.now();
        return false;
      },
    });
    body.dispatchEvent(new CustomEvent("hax-body-content-ready"));
    // long enough that the question would have come up in the meantime
    const begun = Date.now();
    await waitUntil(
      () => {
        type("a");
        last = Date.now();
        return asked || last - begun > 1200;
      },
      "typed for a while",
      { interval: 50, timeout: 4000 },
    );
    expect(asked, "asked while typing").to.equal(0);
    await started;
    restore();
    expect(asked - last).to.be.at.least(550);
    await close();
  });

  it("keeps older edits for next time when saved before the question", async () => {
    await keep("page-1");
    const older = (await listSitePageDrafts("se-site"))[0].value;
    const { body, type, started, close } = await openUnsettled();
    let asked = 0;
    const restore = answerAdminDialogs({
      confirm: () => {
        asked++;
        return false;
      },
    });
    body.dispatchEvent(new CustomEvent("hax-body-content-ready"));
    await waitUntil(() => {
      type("a");
      return element.__unaskedDraft;
    });
    // Save: the copy of what was typed goes out with it, editing ends
    await element._keepPageDraft();
    element.editMode = false;
    await started;
    expect(asked).to.equal(0);
    // the save lands, which drops the copy of what it saved
    await markPageDraftSaved("se-site", "page-1");
    await element._putBackUnaskedDraft("se-site", "page-1");
    const left = await listSitePageDrafts("se-site");
    expect(left.map((d) => d.value)).to.deep.equal([older]);
    expect(element.__unaskedDraft).to.equal(null);
    restore();
    await close();
  });

  it("never puts older edits back over newer ones", async () => {
    await keep("page-1");
    const draft = (await listSitePageDrafts("se-site"))[0];
    await saveUnsavedWork(pageDraftKey("se-site", "page-1"), "<p>newer</p>");
    expect(await keepPageDraftAgain("se-site", "page-1", draft)).to.equal(
      false,
    );
    const left = await listSitePageDrafts("se-site");
    expect(left.map((d) => d.value)).to.deep.equal(["<p>newer</p>"]);
  });

  it("waits for the page's own content before editing it", async () => {
    store.activeId = "page-1";
    store.activeItemContent = '<page-break item-id="page-1"></page-break>';
    // page 2 is asked for while page 1 is still the one on screen
    element._enterEditModeOnPage("page-2");
    expect(editRequests).to.equal(0);
    store.activeId = "page-2";
    expect(editRequests).to.equal(0);
    store.activeItemContent = '<page-break item-id="page-2"></page-break>';
    expect(editRequests).to.equal(1);
    // and only once: a later change to the page does not ask again
    store.activeItemContent =
      '<page-break item-id="page-2"></page-break><p></p>';
    expect(editRequests).to.equal(1);
    expect(element.__autoEditDisposer).to.equal(null);
    expect(element.__autoEditSafetyTimer).to.equal(null);
  });

  it("keeps the reminder of what else waits for when editing ends", async () => {
    // content loading for a page that is not being edited is not the end
    // of an edit: the page picked to resume is still remembered
    element.__resumedDraftId = "page-1";
    store.activeItemContent = '<page-break item-id="page-2"></page-break>';
    await element.updateComplete;
    expect(element.__resumedDraftId).to.equal("page-1");
    expect(element.__moreDraftsTimer).to.be.undefined;
  });

  it("shows a locked page without opening it for editing", async () => {
    store.manifest.items[0].metadata.locked = true;
    store.activeId = "page-1";
    store.activeItemContent = '<page-break item-id="page-1"></page-break>';
    element._resumePageDraft("page-1");
    expect(element.__autoEditDisposer).to.be.undefined;
    expect(editRequests).to.equal(0);
  });
});

describe("haxcms-site-editor saveManifest result for site admin", () => {
  let element;
  let saved = {};
  const results = [];
  const record = (e) => results.push(e.detail);

  beforeEach(async () => {
    saved = {
      manifest: store.manifest,
      editMode: store.editMode,
      appReady: store.appReady,
    };
    store.manifest = makeManifest();
    store.editMode = false;
    store.appReady = true;
    element = await fixture(html`<haxcms-site-editor></haxcms-site-editor>`);
    element.manifest = makeManifest();
    element.setProcessingVisual = () => {};
    // never reload the test page
    element._handleManifestResponse = () => {};
    results.length = 0;
    globalThis.addEventListener("haxcms-admin-save-result", record);
  });

  afterEach(() => {
    globalThis.removeEventListener("haxcms-admin-save-result", record);
    store.manifest = saved.manifest;
    store.editMode = saved.editMode;
    store.appReady = saved.appReady;
  });

  it("sends the same request and reports success", async () => {
    let sent = null;
    element._requestJson = async (options) => {
      sent = options;
      options.onSuccess({ status: 200 });
      return { status: 200 };
    };
    element.saveManifest({ detail: { manifest: { site: {} } } });
    await new Promise((r) => setTimeout(r, 0));
    expect(sent.operationName).to.equal("@site/updateSiteSummary");
    expect(sent.payload.site.name).to.equal("se-site");
    expect(results).to.deep.equal([
      { operation: "@site/updateSiteSummary", ok: true },
    ]);
  });

  it("reports failure when the request returns nothing", async () => {
    element._requestJson = async () => null;
    element.saveManifest({ detail: { manifest: { site: {} } } });
    await new Promise((r) => setTimeout(r, 0));
    expect(results).to.deep.equal([
      { operation: "@site/updateSiteSummary", ok: false },
    ]);
  });

  it("reports failure when there is no site to save to", async () => {
    element.manifest = { id: "x", title: "X", metadata: {}, items: [] };
    element.saveManifest({ detail: {} });
    expect(results).to.deep.equal([
      { operation: "@site/updateSiteSummary", ok: false },
    ]);
  });

  const otherSaves = [
    ["saveSEOSettings", "@site/updateSiteSeo", {}],
    ["saveAppearanceSettings", "@site/updateSiteAppearance", {}],
    ["savePlatformSettings", "@site/updateSitePlatform", { contentMap: true }],
    [
      "saveEditorSettings",
      "@site/updateSiteEditorSettings",
      { audience: "expert" },
    ],
    [
      "saveAllowedBlocks",
      "@site/updateSiteAllowedBlocks",
      { allowedBlocksDefined: true, allowedBlocks: ["p"] },
    ],
  ];
  it("saveSEOSettings sends attribution with the license (haxtheweb/issues#2743)", async () => {
    let sent = null;
    element._requestJson = async (options) => {
      sent = options;
      return { status: 200 };
    };
    element.saveSEOSettings({ detail: { attribution: true } });
    await waitUntil(() => sent, "the save was sent");
    expect(sent.payload.author.attribution).to.equal(true);
    expect(
      sent.payload.manifest.author[
        "manifest.metadata.site.settings.attribution"
      ],
    ).to.equal(true);
  });

  otherSaves.forEach(([method, operation, detail]) => {
    describe(method, () => {
      beforeEach(() => {
        // never reload the test page
        element._handleAppearanceSettingsResponse = () => {};
        element._handlePlatformSettingsResponse = () => {};
      });

      it("sends the same operation and reports success", async () => {
        let sent = null;
        element._requestJson = async (options) => {
          sent = options;
          options.onSuccess({ status: 200 });
          return { status: 200 };
        };
        element[method]({ detail: detail });
        await new Promise((r) => setTimeout(r, 0));
        expect(sent.operationName).to.equal(operation);
        expect(sent.payload.site.name).to.equal("se-site");
        expect(results).to.deep.equal([{ operation: operation, ok: true }]);
      });

      it("reports failure when the request returns nothing", async () => {
        element._requestJson = async () => null;
        element[method]({ detail: detail });
        await new Promise((r) => setTimeout(r, 0));
        expect(results).to.deep.equal([{ operation: operation, ok: false }]);
      });

      it("reports failure when there is no site to save to", () => {
        element.manifest = { id: "x", title: "X", metadata: {}, items: [] };
        element[method]({ detail: detail });
        expect(results).to.deep.equal([{ operation: operation, ok: false }]);
      });
    });
  });

  it("reports failure for an editor level it cannot save", () => {
    element.saveEditorSettings({ detail: { audience: "wizard" } });
    expect(results).to.deep.equal([
      { operation: "@site/updateSiteEditorSettings", ok: false },
    ]);
  });
});

// haxtheweb/issues#3559 S22: "500 Operation failed" before the useful message
describe("haxcms-site-editor failed page save", () => {
  it("leaves the message to a caller that says it itself", async () => {
    const element = await fixture(
      html`<haxcms-site-editor></haxcms-site-editor>`,
    );
    const toast = store.toast;
    const said = [];
    store.toast = (message) => said.push(message);
    try {
      const value = { status: 500, statusText: "Operation failed" };
      element.lastErrorChanged({
        detail: { value, target: { __quiet: true } },
      });
      expect(said).to.deep.equal([]);
      element.lastErrorChanged({ detail: { value, target: {} } });
      expect(said.length).to.equal(1);
    } finally {
      store.toast = toast;
    }
  });
});
