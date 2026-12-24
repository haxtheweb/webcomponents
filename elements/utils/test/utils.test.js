import { expect } from "@open-wc/testing";
import {
  badJSEventAttributes,
  removeBadJSEventAttributes,
  copyToClipboard,
  b64toBlob,
  CSVtoArray,
  cleanVideoSource,
  lightChildrenToShadowRootSelector,
  normalizeEventPath,
  localStorageGet,
  mimeTypeToName,
  localStorageSet,
  localStorageDelete,
  utf2Html,
  htmlEntities,
  isElementInViewport,
  getRange,
  internalGetShadowSelection,
  haxElementToNode,
  nodeToHaxElement,
  sanitizeHTMLForImport,
  sanitizeHTMLString,
  isEventHandlerAttribute,
  isURLAttribute,
  sanitizeURLValue,
  normalizeClipboardHTML,
  normalizeTypography,
} from "../utils.js";

describe("Utils test", () => {
  // Security and sanitization function tests
  describe("Security Functions", () => {
    it("exports badJSEventAttributes array with dangerous event handlers", async () => {
      expect(badJSEventAttributes).to.be.an("array");
      expect(badJSEventAttributes.length).to.be.greaterThan(50);
      expect(badJSEventAttributes).to.include("onclick");
      expect(badJSEventAttributes).to.include("onload");
      expect(badJSEventAttributes).to.include("onerror");
      expect(badJSEventAttributes).to.include("onmouseover");
      expect(badJSEventAttributes).to.include("onpointerdown");
      expect(badJSEventAttributes).to.include("ontouchstart");
      expect(badJSEventAttributes).to.include("ontransitionend");
    });

    it("removeBadJSEventAttributes removes dangerous event handlers from element", async () => {
      const div = document.createElement("div");
      div.setAttribute("onclick", 'alert("xss")');
      div.setAttribute("onload", "maliciousCode()");
      div.setAttribute("onerror", "steal()");
      div.setAttribute("data-safe", "keep-this");

      const cleaned = removeBadJSEventAttributes(div);

      expect(cleaned.hasAttribute("onclick")).to.be.false;
      expect(cleaned.hasAttribute("onload")).to.be.false;
      expect(cleaned.hasAttribute("onerror")).to.be.false;
      expect(cleaned.hasAttribute("data-safe")).to.be.true;
    });

    it("removeBadJSEventAttributes removes dangerous handlers from nested elements", async () => {
      const div = document.createElement("div");
      const span = document.createElement("span");
      span.setAttribute("onclick", 'alert("nested xss")');
      span.setAttribute("onpointerdown", "steal()");
      div.appendChild(span);

      removeBadJSEventAttributes(div);

      const nestedSpan = div.querySelector("span");
      expect(nestedSpan.hasAttribute("onclick")).to.be.false;
      expect(nestedSpan.hasAttribute("onpointerdown")).to.be.false;
    });

    it("removeBadJSEventAttributes handles null/undefined elements gracefully", async () => {
      expect(() => removeBadJSEventAttributes(null)).to.not.throw;
      expect(() => removeBadJSEventAttributes(undefined)).to.not.throw;
      expect(removeBadJSEventAttributes(null)).to.be.null;
    });

    it("removeBadJSEventAttributes handles elements without attributes", async () => {
      const div = document.createElement("div");

      const result = removeBadJSEventAttributes(div);

      expect(result).to.equal(div);
      expect(() => removeBadJSEventAttributes(div)).to.not.throw;
    });

    it("removeBadJSEventAttributes removes srcdoc from iframe", async () => {
      const iframe = document.createElement("iframe");
      iframe.setAttribute("src", "https://example.org");
      iframe.setAttribute("srcdoc", "<h1>Unsafe</h1>");

      const cleaned = removeBadJSEventAttributes(iframe);

      expect(cleaned.hasAttribute("src")).to.be.true;
      expect(cleaned.hasAttribute("srcdoc")).to.be.false;
    });

    it("removeBadJSEventAttributes removes srcdoc from nested iframe", async () => {
      const div = document.createElement("div");
      const iframe = document.createElement("iframe");
      iframe.setAttribute("src", "https://example.org");
      iframe.setAttribute("srcdoc", "<script>alert('xss')</script>");
      div.appendChild(iframe);

      const cleaned = removeBadJSEventAttributes(div);
      const nestedIframe = cleaned.querySelector("iframe");

      expect(nestedIframe).to.exist;
      expect(nestedIframe.hasAttribute("src")).to.be.true;
      expect(nestedIframe.hasAttribute("srcdoc")).to.be.false;
    });

    it("keeps a decorative image's empty alt through a HAX element round trip", async () => {
      const img = document.createElement("img");
      img.setAttribute("src", "decor.png");
      img.setAttribute("alt", "");
      img.setAttribute("title", "");
      const element = await nodeToHaxElement(img);
      expect(element.properties.alt).to.equal("");
      // other empty attributes are still dropped
      expect(element.properties).to.not.have.property("title");
      const back = haxElementToNode(element);
      expect(back.getAttribute("alt")).to.equal("");
    });

    it("haxElementToNode does not set srcdoc on iframe", async () => {
      const iframe = haxElementToNode({
        tag: "iframe",
        properties: {
          src: "https://example.org",
          srcdoc: "<p>unsafe</p>",
        },
        content: "",
      });

      expect(iframe.hasAttribute("src")).to.be.true;
      expect(iframe.hasAttribute("srcdoc")).to.be.false;
    });

    it("haxElementToNode sanitizes content before it reaches a live element", async () => {
      const node = haxElementToNode({
        tag: "p",
        properties: {},
        content:
          '<img src="x" onerror="globalThis.__haxElementToNodeXSS = 1"> <a href="javascript:void(0)">x</a> <strong data-keep="1">ok</strong>',
      });
      expect(node.querySelector("[onerror]")).to.equal(null);
      expect(node.querySelector("a").hasAttribute("href")).to.equal(false);
      expect(node.querySelector("strong").getAttribute("data-keep")).to.equal(
        "1",
      );
      await new Promise((r) => setTimeout(r, 100));
      expect(globalThis.__haxElementToNodeXSS).to.equal(undefined);
    });

    it("haxElementToNode assigns array / object values to the camelCase property", async () => {
      const node = haxElementToNode({
        tag: "div",
        properties: {
          mediaItems: [{ src: "a.mp3" }],
          sourceData: { kind: "audio" },
          plainLabel: "kept as attribute",
        },
        content: "",
      });

      expect(node.mediaItems).to.deep.equal([{ src: "a.mp3" }]);
      expect(node.sourceData).to.deep.equal({ kind: "audio" });
      expect(node["media-items"]).to.be.undefined;
      expect(node.getAttribute("plain-label")).to.equal("kept as attribute");
    });

    it("nodeToHaxElement does not serialize srcdoc on iframe", async () => {
      const iframe = document.createElement("iframe");
      iframe.setAttribute("src", "https://example.org");
      iframe.setAttribute("srcdoc", "<p>unsafe</p>");

      const haxElement = await nodeToHaxElement(iframe, null);

      expect(haxElement.properties.src).to.equal("https://example.org");
      expect(haxElement.properties.srcdoc).to.be.undefined;
    });

    it("sanitizeHTMLForImport strips dangerous handlers and unsafe URL attributes", async () => {
      const fragment = sanitizeHTMLForImport(
        '<div onclick="bad()"><svg><a xlink:href="javascript:alert(1)">x</a></svg><iframe srcdoc="<h1>unsafe</h1>" src="https://example.org"></iframe></div>',
      );
      const host = document.createElement("div");
      host.appendChild(fragment);

      const wrapper = host.querySelector("div");
      const svgLink = host.querySelector("a");
      const iframe = host.querySelector("iframe");

      expect(wrapper.hasAttribute("onclick")).to.be.false;
      expect(svgLink.hasAttribute("xlink:href")).to.be.false;
      expect(iframe.hasAttribute("srcdoc")).to.be.false;
      expect(iframe.getAttribute("src")).to.equal("https://example.org");
    });

    it("sanitizeHTMLForImport sanitizes template contents recursively", async () => {
      const fragment = sanitizeHTMLForImport(
        '<template><div onpointerdown="bad()"><a link-url="javascript:alert(1)">x</a></div></template>',
      );
      const host = document.createElement("div");
      host.appendChild(fragment);
      const template = host.querySelector("template");
      const innerDiv = template.content.querySelector("div");
      const innerLink = template.content.querySelector("a");

      expect(innerDiv.hasAttribute("onpointerdown")).to.be.false;
      expect(innerLink.hasAttribute("link-url")).to.be.false;
    });

    it("isURLAttribute identifies custom URL-like attribute names", async () => {
      expect(isURLAttribute("href")).to.be.true;
      expect(isURLAttribute("xlink:href")).to.be.true;
      expect(isURLAttribute("link-url")).to.be.true;
      expect(isURLAttribute("data-src")).to.be.true;
      expect(isURLAttribute("nope")).to.be.false;
    });

    it("isEventHandlerAttribute catches platform handlers missing from the list", async () => {
      expect(isEventHandlerAttribute("onclick")).to.be.true;
      expect(isEventHandlerAttribute("ONCLICK")).to.be.true;
      // any handler the running browser exposes is caught, listed or not
      expect(isEventHandlerAttribute("onauxclick")).to.be.true;
      // custom element attributes that merely start with "on" are kept
      expect(isEventHandlerAttribute("one-line")).to.be.false;
      expect(isEventHandlerAttribute("only")).to.be.false;
      expect(isEventHandlerAttribute("data-onclick")).to.be.false;
    });

    it("removeBadJSEventAttributes strips oncommand (invoker commands)", async () => {
      const div = document.createElement("div");
      div.setAttribute("oncommand", "alert(1)");
      div.setAttribute("one-line", "");
      removeBadJSEventAttributes(div);
      // only meaningful where the browser supports the command event
      if ("oncommand" in HTMLElement.prototype) {
        expect(div.hasAttribute("oncommand")).to.be.false;
      }
      expect(div.hasAttribute("one-line")).to.be.true;
    });

    it("sanitizeHTMLString removes base, meta and lrn-math-controller", async () => {
      const out = sanitizeHTMLString(
        '<base href="https://evil.example/"><meta http-equiv="refresh" content="0;url=https://evil.example"><lrn-math-controller src="https://evil.example/x.js"></lrn-math-controller><lrn-math>x</lrn-math><p>ok</p>',
      );
      expect(out).to.not.include("<base");
      expect(out).to.not.include("<meta");
      expect(out).to.not.include("lrn-math-controller");
      expect(out).to.include("<lrn-math>x</lrn-math>");
      expect(out).to.include("<p>ok</p>");
    });

    it("sanitizeHTMLString removes SVG animations that rewrite href", async () => {
      const out = sanitizeHTMLString(
        '<svg><a><set attributeName="href" to="javascript:alert(1)"></set><animate attributeName="opacity" values="0;1"></animate><text>x</text></a></svg>',
      );
      expect(out).to.not.include("javascript:");
      expect(out).to.include("<animate");
    });

    it("sanitizeURLValue rejects unsafe protocols and preserves safe ones", async () => {
      expect(sanitizeURLValue("javascript:alert(1)", "")).to.equal("");
      expect(sanitizeURLValue("vbscript:alert(1)", "")).to.equal("");
      expect(sanitizeURLValue("https://example.org", "")).to.equal(
        "https://example.org",
      );
    });
  });

  // Data conversion and processing function tests
  describe("Data Conversion Functions", () => {
    it("b64toBlob converts base64 to Blob correctly", async () => {
      const base64Data = "SGVsbG8gV29ybGQ="; // "Hello World" in base64
      const contentType = "text/plain";

      const blob = b64toBlob(base64Data, contentType);

      expect(blob).to.be.instanceOf(Blob);
      expect(blob.type).to.equal(contentType);
      expect(blob.size).to.be.greaterThan(0);

      // Verify content
      const text = await blob.text();
      expect(text).to.equal("Hello World");
    });

    it("b64toBlob handles empty base64 data", async () => {
      const blob = b64toBlob("", "text/plain");

      expect(blob).to.be.instanceOf(Blob);
      expect(blob.size).to.equal(0);
    });

    it("b64toBlob uses default parameters", async () => {
      const base64Data = "SGVsbG8="; // "Hello"

      const blob = b64toBlob(base64Data);

      expect(blob).to.be.instanceOf(Blob);
      expect(blob.type).to.equal("");
    });

    it("b64toBlob handles custom slice size", async () => {
      const base64Data = "SGVsbG8gV29ybGQgVGVzdA=="; // "Hello World Test"

      const blob = b64toBlob(base64Data, "text/plain", 4);

      expect(blob).to.be.instanceOf(Blob);
      expect(blob.type).to.equal("text/plain");
    });

    it("CSVtoArray parses simple CSV correctly", async () => {
      const csv = "name,age,city\nJohn,30,New York\nJane,25,Boston";

      const result = CSVtoArray(csv);

      expect(result).to.be.an("array");
      expect(result).to.have.length(3);
      expect(result[0]).to.deep.equal(["name", "age", "city"]);
      expect(result[1]).to.deep.equal(["John", "30", "New York"]);
      expect(result[2]).to.deep.equal(["Jane", "25", "Boston"]);
    });

    it("CSVtoArray handles CSV with quoted values", async () => {
      const csv =
        'name,description\n"John Doe","A person with, comma"\n"Jane Smith","Another ""quoted"" person"';

      const result = CSVtoArray(csv);

      expect(result[1][0]).to.equal("John Doe");
      expect(result[1][1]).to.equal("A person with, comma");
      expect(result[2][1]).to.equal('Another "quoted" person');
    });

    it("CSVtoArray handles empty CSV", async () => {
      const result = CSVtoArray("");

      expect(result).to.be.an("array");
      expect(result).to.have.length(1);
      expect(result[0]).to.deep.equal([""]);
    });

    it("CSVtoArray handles CSV with carriage returns", async () => {
      const csv = "a,b\r\nc,d\r\n";

      const result = CSVtoArray(csv);

      expect(result).to.have.length(3);
      expect(result[0]).to.deep.equal(["a", "b"]);
      expect(result[1]).to.deep.equal(["c", "d"]);
    });

    it("utf2Html converts UTF-8 characters to HTML entities", async () => {
      const input = "café & naïve";

      const result = utf2Html(input);

      expect(result).to.include("caf&#233;");
      expect(result).to.include("&");
      expect(result).to.include("na&#239;ve");
    });

    it("htmlEntities converts HTML special characters", async () => {
      const input = '<script>alert("xss")</script> & "quotes"';

      const result = htmlEntities(input);

      expect(result).to.include("&#60;script&#62;");
      expect(result).to.include("&#60;/script&#62;");
      expect(result).to.include("&#38;");
      expect(result).to.include('"quotes"');
    });

    it("htmlEntities handles empty strings", async () => {
      expect(htmlEntities("")).to.equal("");
      expect(htmlEntities(null)).to.equal("");
      expect(htmlEntities(undefined)).to.equal("");
    });
  });

  // Video source cleaning tests
  describe("Video Source Cleaning", () => {
    it("cleanVideoSource handles YouTube URLs", async () => {
      const youtubeUrl = "https://www.youtube.com/watch?v=dQw4w9WgXcQ";

      const result = cleanVideoSource(youtubeUrl);

      expect(result).to.include("youtube");
      expect(result).to.include("dQw4w9WgXcQ");
    });

    it("cleanVideoSource handles Vimeo URLs", async () => {
      const vimeoUrl = "https://vimeo.com/123456789";

      const result = cleanVideoSource(vimeoUrl);

      expect(result).to.include("vimeo");
    });

    it("cleanVideoSource removes query parameters", async () => {
      const urlWithParams = "https://example.com/video.mp4?autoplay=1&mute=1";

      const result = cleanVideoSource(urlWithParams);

      expect(result).to.not.include("autoplay");
      expect(result).to.not.include("mute");
    });

    it("cleanVideoSource handles URLs without query parameters", async () => {
      const cleanUrl = "https://example.com/video.mp4";

      const result = cleanVideoSource(cleanUrl);

      expect(result).to.equal(cleanUrl);
    });
  });

  // Clipboard functionality tests (mocked for testing environment)
  describe("Clipboard Functions", () => {
    let originalClipboard;
    let originalDispatchEvent;

    beforeEach(() => {
      originalClipboard = globalThis.navigator.clipboard;
      originalDispatchEvent = globalThis.dispatchEvent;
    });

    afterEach(() => {
      Object.defineProperty(globalThis.navigator, "clipboard", {
        value: originalClipboard,
        configurable: true,
        writable: true,
      });
      globalThis.dispatchEvent = originalDispatchEvent;
    });

    it("copyToClipboard copies text and shows toast on success", async () => {
      const mockClipboard = {
        writeText: async (_text) => Promise.resolve(),
      };
      Object.defineProperty(globalThis.navigator, "clipboard", {
        value: mockClipboard,
        configurable: true,
        writable: true,
      });

      let toastEvent = null;
      globalThis.dispatchEvent = (event) => {
        if (event.type === "simple-toast-show") {
          toastEvent = event;
        }
      };

      const testValue = "Test clipboard text";
      await copyToClipboard(testValue);

      expect(toastEvent).to.not.be.null;
      expect(toastEvent.detail.text).to.include(testValue);
      expect(toastEvent.detail.duration).to.equal(5000);
    });

    it("copyToClipboard handles clipboard API failures", async () => {
      const mockClipboard = {
        writeText: async (_text) =>
          Promise.reject(new Error("Permission denied")),
      };
      Object.defineProperty(globalThis.navigator, "clipboard", {
        value: mockClipboard,
        configurable: true,
        writable: true,
      });

      let toastEvent = null;
      globalThis.dispatchEvent = (event) => {
        if (event.type === "simple-toast-show") {
          toastEvent = event;
        }
      };

      await copyToClipboard("test");

      expect(toastEvent).to.not.be.null;
      expect(toastEvent.detail.text).to.include("Failed to authorize");
    });

    it("copyToClipboard uses custom message", async () => {
      const mockClipboard = {
        writeText: async (_text) => Promise.resolve(),
      };
      Object.defineProperty(globalThis.navigator, "clipboard", {
        value: mockClipboard,
        configurable: true,
        writable: true,
      });

      let toastEvent = null;
      globalThis.dispatchEvent = (event) => {
        if (event.type === "simple-toast-show") {
          toastEvent = event;
        }
      };

      const customMessage = "Custom copy message";
      await copyToClipboard("test", customMessage);

      expect(toastEvent.detail.text).to.equal(customMessage);
    });

    it("copyToClipboard uses HAXCMSToast when available", async () => {
      const mockClipboard = {
        writeText: async (_text) => Promise.resolve(),
      };
      Object.defineProperty(globalThis.navigator, "clipboard", {
        value: mockClipboard,
        configurable: true,
        writable: true,
      });
      globalThis.HAXCMSToast = true;

      let toastEvent = null;
      globalThis.dispatchEvent = (event) => {
        toastEvent = event;
      };

      await copyToClipboard("test");

      expect(toastEvent.type).to.equal("haxcms-toast-show");

      delete globalThis.HAXCMSToast;
    });
  });

  // Local storage utilities tests
  describe("LocalStorage Functions", () => {
    beforeEach(() => {
      // Clear localStorage before each test
      globalThis.localStorage.clear();
    });

    it("localStorageSet stores value correctly", async () => {
      const key = "testKey";
      const value = { data: "test", number: 42 };

      localStorageSet(key, value);

      const stored = JSON.parse(globalThis.localStorage.getItem(key));
      expect(stored).to.deep.equal(value);
    });

    it("localStorageGet retrieves stored value", async () => {
      const key = "testKey";
      const value = { data: "test" };
      globalThis.localStorage.setItem(key, JSON.stringify(value));

      const retrieved = localStorageGet(key);

      expect(retrieved).to.deep.equal(value);
    });

    it("localStorageGet returns default value when key doesn't exist", async () => {
      const defaultValue = "default";

      const result = localStorageGet("nonexistentKey", defaultValue);

      expect(result).to.equal(defaultValue);
    });

    it("localStorageGet handles JSON parse errors", async () => {
      const key = "corruptedKey";
      globalThis.localStorage.setItem(key, "invalid json {");

      const result = localStorageGet(key, "default");

      expect(result).to.equal("default");
    });

    it("localStorageDelete removes stored value", async () => {
      const key = "testKey";
      globalThis.localStorage.setItem(key, "test value");

      localStorageDelete(key);

      expect(globalThis.localStorage.getItem(key)).to.be.null;
    });
  });

  // MIME type utilities tests
  describe("MIME Type Functions", () => {
    it("mimeTypeToName converts common MIME types", async () => {
      expect(mimeTypeToName("image/jpeg")).to.equal(".jpeg");
      expect(mimeTypeToName("image/png")).to.equal(".png");
      expect(mimeTypeToName("text/plain")).to.equal("text");
      expect(
        mimeTypeToName("application/vnd.oasis.opendocument.text"),
      ).to.equal(".odt");
      expect(
        mimeTypeToName("application/vnd.oasis.opendocument.presentation"),
      ).to.equal(".odp");
      expect(
        mimeTypeToName("application/vnd.oasis.opendocument.spreadsheet"),
      ).to.equal(".ods");
      expect(mimeTypeToName("application/pdf")).to.equal(".pdf");
    });

    it("mimeTypeToName handles unknown MIME types", async () => {
      const result = mimeTypeToName("application/unknown-type");
      expect(result).to.equal("file");
    });

    it("mimeTypeToName handles empty/null input", async () => {
      expect(mimeTypeToName("")).to.equal("file");
      expect(mimeTypeToName(null)).to.equal("file");
      expect(mimeTypeToName(undefined)).to.equal("file");
    });
  });

  // DOM utility tests
  describe("DOM Utilities", () => {
    it("lightChildrenToShadowRootSelector finds elements in light DOM", async () => {
      const container = document.createElement("div");
      container.attachShadow({ mode: "open" });
      const target = document.createElement("div");
      target.className = "test-class";
      container.shadowRoot.appendChild(target);
      const child = document.createElement("p");
      child.textContent = "Test content";
      container.appendChild(child);

      const result = lightChildrenToShadowRootSelector(
        container,
        ".test-class",
      );

      expect(result).to.be.null;
      expect(target.textContent).to.equal("Test content");
    });

    it("lightChildrenToShadowRootSelector returns null when no match", async () => {
      const container = document.createElement("div");

      const result = lightChildrenToShadowRootSelector(
        container,
        ".nonexistent",
      );

      expect(result).to.be.null;
    });

    it("normalizeEventPath handles events with path", async () => {
      const event = {
        path: [document.createElement("div"), document.body],
      };

      const result = normalizeEventPath(event);

      expect(result).to.equal(event.path);
    });

    it("normalizeEventPath handles events with composedPath", async () => {
      const path = [document.createElement("div"), document.body];
      const event = {
        composedPath: () => path,
      };

      const result = normalizeEventPath(event);

      expect(result).to.deep.equal(path);
    });

    it("normalizeEventPath handles events without path info", async () => {
      const target = document.createElement("div");
      const event = { target };

      const result = normalizeEventPath(event);

      expect(result).to.deep.equal([target]);
    });
  });

  // Viewport detection tests
  describe("Viewport Functions", () => {
    it("isElementInViewport detects elements in viewport", async () => {
      const element = document.createElement("div");
      // Mock getBoundingClientRect
      element.getBoundingClientRect = () => ({
        top: 100,
        left: 100,
        bottom: 200,
        right: 200,
      });

      // Mock window dimensions
      Object.defineProperty(window, "innerHeight", {
        value: 800,
        configurable: true,
      });
      Object.defineProperty(window, "innerWidth", {
        value: 1200,
        configurable: true,
      });

      const result = isElementInViewport(element);

      expect(result).to.be.true;
    });

    it("isElementInViewport detects elements outside viewport", async () => {
      const element = document.createElement("div");
      element.getBoundingClientRect = () => ({
        top: -100,
        left: -100,
        bottom: -50,
        right: -50,
      });

      const result = isElementInViewport(element);

      expect(result).to.be.false;
    });

    it("isElementInViewport handles threshold parameter", async () => {
      const element = document.createElement("div");
      element.getBoundingClientRect = () => ({
        top: 10,
        left: 10,
        bottom: 50,
        right: 50,
      });

      const result = isElementInViewport(element, 0.5);

      expect(result).to.be.a("boolean");
    });
  });

  // Selection and range utilities tests
  describe("Selection Utilities", () => {
    it("getRange gets current selection range", async () => {
      // Create a simple text node for testing
      const textNode = document.createTextNode("Test selection text");
      document.body.appendChild(textNode);

      // Create a range
      const range = document.createRange();
      range.selectNode(textNode);

      // Mock selection
      const mockSelection = {
        rangeCount: 1,
        getRangeAt: (_index) => range,
      };

      const result = getRange({ getSelection: () => mockSelection });

      expect(result).to.equal(range);

      // Cleanup
      document.body.removeChild(textNode);
    });

    it("getRange handles no selection", async () => {
      const mockSelection = {
        rangeCount: 0,
      };

      const result = getRange({ getSelection: () => mockSelection });

      expect(result).to.be.null;
    });

    it("internalGetShadowSelection finds selection in shadow DOM", async () => {
      const mockRoot = {
        getSelection: () => ({
          rangeCount: 1,
          getRangeAt: (_index) => document.createRange(),
        }),
      };

      const result = internalGetShadowSelection(mockRoot);

      expect(result).to.exist;
    });
  });

  // Error handling and edge cases
  describe("Error Handling", () => {
    it("handles null/undefined inputs gracefully across functions", async () => {
      expect(() => CSVtoArray(null)).to.not.throw;
      expect(() => htmlEntities(null)).to.not.throw;
      expect(() => utf2Html(undefined)).to.not.throw;
      expect(() => cleanVideoSource("")).to.not.throw;
    });

    it("handles malformed data gracefully", async () => {
      expect(() => CSVtoArray("malformed,csv\ndata")).to.not.throw;
      expect(() => b64toBlob("not-base64")).to.throw;
      expect(() => localStorageGet("key", null)).to.not.throw;
    });

    it("provides sensible defaults", async () => {
      expect(localStorageGet("nonexistent")).to.equal("");
      expect(mimeTypeToName("")).to.equal("file");
      expect(htmlEntities(null)).to.equal("");
    });
  });

  // Integration and performance tests
  describe("Integration Tests", () => {
    it("combines multiple utilities correctly", async () => {
      // Test a workflow that uses multiple utilities
      const csvData = "name,age\nJohn,30\nJane,25";
      const parsedData = CSVtoArray(csvData);

      // Store in localStorage
      localStorageSet("csvData", parsedData);

      // Retrieve and verify
      const retrieved = localStorageGet("csvData");
      expect(retrieved).to.deep.equal(parsedData);

      // Clean up
      localStorageDelete("csvData");
      expect(localStorageGet("csvData")).to.equal("");
    });

    it("handles large datasets efficiently", async () => {
      // Test with larger CSV
      let largeCsv = "id,name,description\n";
      for (let i = 0; i < 100; i++) {
        largeCsv += `${i},"Name ${i}","Description for item ${i}"\n`;
      }

      // no wall-clock budget: 100 rows under 1s measured runner load, not
      // the parser (too small to show quadratic behavior); check the rows
      const result = CSVtoArray(largeCsv);

      expect(result).to.have.length(102); // Header + 100 rows + trailing newline
    });

    it("maintains data integrity through conversions", async () => {
      const originalData =
        "Hello, World! This is a test with special chars: <>&\"'";

      // HTML entities conversion
      const htmlEncoded = htmlEntities(originalData);
      expect(htmlEncoded).to.not.equal(originalData);
      expect(htmlEncoded).to.include("&#60;");
      expect(htmlEncoded).to.include("&#62;");
      expect(htmlEncoded).to.include("&#38;");
      expect(htmlEncoded).to.include('"');
    });

    it("handles security scenarios correctly", async () => {
      const maliciousElement = document.createElement("div");
      maliciousElement.innerHTML =
        '<img src="x" onerror="alert(\'xss\')" onclick="steal()">';

      const cleaned = removeBadJSEventAttributes(maliciousElement);

      expect(cleaned.innerHTML).to.not.include("onerror=");
      expect(cleaned.innerHTML).to.not.include("onclick=");
      expect(cleaned.querySelector("img")).to.exist; // Image should still be there
      expect(cleaned.querySelector("img").hasAttribute("onerror")).to.be.false;
    });
  });

  // Performance and memory tests
  describe("Performance Tests", () => {
    it("handles repeated localStorage operations efficiently", async () => {
      // no wall-clock budget: localStorage speed is the browser's, not ours;
      // the round trip below is the real check
      for (let i = 0; i < 100; i++) {
        localStorageSet(`key${i}`, { value: i, data: `test${i}` });
      }

      for (let i = 0; i < 100; i++) {
        const value = localStorageGet(`key${i}`);
        expect(value.value).to.equal(i);
      }

      for (let i = 0; i < 100; i++) {
        localStorageDelete(`key${i}`);
      }
      expect(localStorageGet("key0")).to.not.be.ok;
    });

    it("handles large base64 conversions", async () => {
      // Create a larger base64 string
      const largeText = "Large test content ".repeat(1000);
      const base64Data = btoa(largeText);

      // no wall-clock budget: one 19KB decode under 1s measured runner load,
      // not b64toBlob; check the decoded size instead
      const blob = b64toBlob(base64Data, "text/plain");

      expect(blob.size).to.equal(largeText.length);
    });
  });

  // Clipboard normalization tests
  describe("Clipboard Normalization", () => {
    describe("Notion inputs", () => {
      it("preserves links wrapped in Notion spans", async () => {
        const input =
          '<span>Some text with a </span><span><a href="https://example.com">link</a></span><span> and more</span>';
        const result = normalizeClipboardHTML(input);

        expect(result).to.include('<a href="https://example.com">link</a>');
        expect(result).to.not.include("<span>");
      });

      it("keeps a heading copied from a HAX page a heading", () => {
        expect(
          normalizeClipboardHTML('<h2 id="one" role="none">One</h2>'),
        ).to.equal('<h2 id="one">One</h2>');
      });

      it("handles Notion nested spans with links", async () => {
        const input =
          '<span><span><a href="https://notion.so">Notion link</a></span></span>';
        const result = normalizeClipboardHTML(input);

        expect(result).to.include(
          '<a href="https://notion.so">Notion link</a>',
        );
        expect(result).to.not.include("<span>");
      });

      it("handles plain text mixed with linked text from Notion", async () => {
        const input =
          '<span>Before </span><span><a href="https://hax.psu.edu">HAX</a></span><span> after</span>';
        const result = normalizeClipboardHTML(input);

        expect(result).to.include("Before ");
        expect(result).to.include('<a href="https://hax.psu.edu">HAX</a>');
        expect(result).to.include(" after");
        expect(result).to.not.include("<span>");
      });
    });

    describe("Google Docs inputs", () => {
      it("unwraps fake GDocs bold tags but preserves real bold as strong", async () => {
        const input = '<b style="font-weight:700">Real bold</b><b>Not bold</b>';
        const result = normalizeClipboardHTML(input);

        expect(result).to.include("<strong>Real bold</strong>");
        expect(result).to.include("Not bold");
        expect(result).to.not.include("<b>");
      });

      it("converts GDocs font-weight spans to strong", async () => {
        const input = '<span style="font-weight:700">Bold span</span>';
        const result = normalizeClipboardHTML(input);

        expect(result).to.include("<strong>Bold span</strong>");
        expect(result).to.not.include("<span");
      });

      it("unwraps paragraphs inside list items from GDocs", async () => {
        const input =
          '<ul><li><p style="margin:0">Item 1</p></li><li><p>Item 2</p></li></ul>';
        const result = normalizeClipboardHTML(input);

        expect(result).to.include("<li>Item 1</li>");
        expect(result).to.include("<li>Item 2</li>");
        expect(result).to.not.include("<p");
      });

      it('removes GDocs role="text" attributes', async () => {
        const input = '<span role="text">Some text</span>';
        const result = normalizeClipboardHTML(input);

        expect(result).to.include("Some text");
        expect(result).to.not.include("role=");
      });

      it("removes GDocs generated class names", async () => {
        const input = '<p class="c0 c1">Text</p><span class="c2">More</span>';
        const result = normalizeClipboardHTML(input);

        expect(result).to.include("Text");
        expect(result).to.include("More");
        expect(result).to.not.include("class=");
      });

      it("preserves non-GDocs class names", async () => {
        const input = '<p class="hax-active">Text</p>';
        const result = normalizeClipboardHTML(input);

        expect(result).to.include('class="hax-active"');
      });
    });

    describe("Edge cases", () => {
      it("returns empty string for empty input", async () => {
        expect(normalizeClipboardHTML("")).to.equal("");
      });

      it("returns null/undefined as-is", async () => {
        expect(normalizeClipboardHTML(null)).to.equal(null);
        expect(normalizeClipboardHTML(undefined)).to.equal(undefined);
      });

      it("handles deeply nested spans", async () => {
        const input = "<span><span><span>Deep</span></span></span>";
        const result = normalizeClipboardHTML(input);

        expect(result).to.include("Deep");
        expect(result).to.not.include("<span>");
      });

      it("handles mixed content with links and bold", async () => {
        const input =
          '<span><a href="https://example.com">link</a></span><b style="font-weight:700">bold</b>';
        const result = normalizeClipboardHTML(input);

        expect(result).to.include('<a href="https://example.com">link</a>');
        expect(result).to.include("<strong>bold</strong>");
        expect(result).to.not.include("<span>");
      });

      it("handles complex GDocs list with bold and links", async () => {
        const input =
          '<ul><li><p class="c0"><b style="font-weight:700">Bold</b> and <a href="https://example.com">link</a></p></li></ul>';
        const result = normalizeClipboardHTML(input);

        expect(result).to.include("<strong>Bold</strong>");
        expect(result).to.include('<a href="https://example.com">link</a>');
        expect(result).to.include("<li>");
        expect(result).to.not.include("<p");
        expect(result).to.not.include("<b>");
      });
    });

    describe("Google AI internal attributes", () => {
      it("stripMSWord removes specific Google AI internal attributes", async () => {
        const { stripMSWord } = await import("../utils.js");
        const input =
          '<p jsaction="" jscontroller="zYmgkd#vvzi1e" jsuid="S3xTyd_h" jsname="abc" jsslot="def" jsan="ghi" jsdata="jkl">Text</p>';
        const result = stripMSWord(input);
        expect(result).to.include("<p>Text</p>");
        expect(result).to.not.include("jsaction");
        expect(result).to.not.include("jscontroller");
        expect(result).to.not.include("jsuid");
        expect(result).to.not.include("jsname");
        expect(result).to.not.include("jsslot");
        expect(result).to.not.include("jsan");
        expect(result).to.not.include("jsdata");
      });

      it("normalizeClipboardHTML removes specific Google AI internal attributes", async () => {
        const input =
          '<p jsaction="abc" jscontroller="x" jsuid="y" jsname="z" jsslot="w" jsan="q" jsdata="r">Text</p>';
        const result = normalizeClipboardHTML(input);
        expect(result).to.include("<p>Text</p>");
        expect(result).to.not.include("jsaction");
        expect(result).to.not.include("jscontroller");
        expect(result).to.not.include("jsuid");
        expect(result).to.not.include("jsname");
        expect(result).to.not.include("jsslot");
        expect(result).to.not.include("jsan");
        expect(result).to.not.include("jsdata");
      });
    });

    describe("stripMSWord integration", () => {
      it("stripMSWord handles <p> with attributes inside <li>", async () => {
        // Test the regex improvement directly by checking stripMSWord output
        const { stripMSWord } = await import("../utils.js");
        const input = '<li><p style="margin:0">Item</p></li>';
        const result = stripMSWord(input);

        expect(result).to.include("<li>Item</li>");
        expect(result).to.not.include("<p");
      });
    });

    describe("HAX paste pipeline integration (Google Docs full-paragraph wrappers)", () => {
      // Reproduces the exact patterns observed when pasting from Google Docs
      // into the HAX editor, where whole paragraphs are wrapped in a bare <b>
      // (no font-weight) and often an extra <span>. Mirrors the pipeline order
      // in HAXStore._onPaste: normalizeClipboardHTML THEN stripMSWord.
      it("unwraps <p><b>...</b></p> and <p><span><b>...</b></span></p> wrappers", async () => {
        const { stripMSWord } = await import("../utils.js");
        const input = [
          "<p><b></b></p>",
          "<p><span>Earlier in the class, we discussed fine arts.</span></p>",
          "<p><span><b>Graphic designers are trying to solve a problem.</b></span></p>",
          "<p><b>In each of these examples, you have an audience in mind.</b></p>",
        ].join("");
        const result = stripMSWord(normalizeClipboardHTML(input));

        expect(result).to.not.include("<b>");
        expect(result).to.not.include("</b>");
        expect(result).to.not.include("<span");
        // Regression guard: without normalizeClipboardHTML, stripMSWord would
        // promote these fake-bold <b> tags to <strong>, bolding everything.
        expect(result).to.not.include("<strong>Graphic designers");
        expect(result).to.not.include("<strong>In each of these examples");
        expect(result).to.include(
          "<p>Graphic designers are trying to solve a problem.</p>",
        );
        expect(result).to.include(
          "<p>In each of these examples, you have an audience in mind.</p>",
        );
        expect(result).to.include(
          "<p>Earlier in the class, we discussed fine arts.</p>",
        );
      });

      it("preserves real Google Docs bold (font-weight:700) as <strong>", async () => {
        const { stripMSWord } = await import("../utils.js");
        const input =
          '<p><b style="font-weight:700">Actually bold</b> and <b>not bold</b></p>';
        const result = stripMSWord(normalizeClipboardHTML(input));

        expect(result).to.include("<strong>Actually bold</strong>");
        expect(result).to.include("not bold");
        expect(result).to.not.include("<b>");
      });
    });

    describe("normalizeTypography", () => {
      it("converts curly double quotes to straight quotes", async () => {
        const input =
          "<p>He said \u201Chello\u201D and \u201Cgoodbye\u201D</p>";
        expect(normalizeTypography(input)).to.equal(
          '<p>He said "hello" and "goodbye"</p>',
        );
      });

      it("converts curly single quotes and apostrophes to straight quotes", async () => {
        const input = "<p>It\u2019s \u2018quoted\u2019</p>";
        expect(normalizeTypography(input)).to.equal("<p>It's 'quoted'</p>");
      });

      it("converts all curly quote variants to straight quotes", async () => {
        // singles: U+2018, U+2019, U+201A, U+201B -> '
        // doubles: U+201C, U+201D, U+201E, U+201F -> "
        const result = normalizeTypography(
          "\u2018\u2019\u201A\u201B\u201C\u201D\u201E\u201F",
        );
        expect(result).to.equal("'" + "'" + "'" + "'" + '"' + '"' + '"' + '"');
      });

      it("leaves attribute values intact so HTML parsing is not broken", async () => {
        const input = '<img alt="a \u201Cfancy\u201D image" src="x.png">';
        // curly quotes inside the alt value must NOT become " or the
        // attribute would be terminated early and break the markup
        expect(normalizeTypography(input)).to.equal(input);
      });

      it("normalizes quotes across nested elements", async () => {
        const input =
          "<ul><li>\u201Citem one\u201D</li><li>it\u2019s \u2018two\u2019</li></ul>";
        expect(normalizeTypography(input)).to.equal(
          "<ul><li>\"item one\"</li><li>it's 'two'</li></ul>",
        );
      });

      it("returns empty/null/undefined as-is", async () => {
        expect(normalizeTypography("")).to.equal("");
        expect(normalizeTypography(null)).to.equal(null);
        expect(normalizeTypography(undefined)).to.equal(undefined);
      });

      it("mirrors the HAX paste pipeline order with stripMSWord", async () => {
        const { stripMSWord } = await import("../utils.js");
        const input = '<p style="font-weight:700">\u201CHello\u201D</p>';
        const result = normalizeTypography(
          stripMSWord(normalizeClipboardHTML(input)),
        );
        expect(result).to.not.include("\u201C");
        expect(result).to.not.include("\u201D");
        expect(result).to.include('"Hello"');
      });
    });
  });
});

// haxtheweb/issues#3559 S29: using a template dropped csv-file, source, alt
describe("nodeToHaxElement on a parsed block that is not live yet", () => {
  class ParsedBlock extends HTMLElement {
    static get properties() {
      return {
        csvFile: { type: String, attribute: "csv-file" },
        accentColor: { type: String },
        published: { type: Boolean },
        alt: { type: String },
      };
    }
  }
  customElements.define("parsed-block-test", ParsedBlock);

  it("keeps the settings its attributes hold", async () => {
    const doc = new DOMParser().parseFromString(
      '<parsed-block-test csv-file="files/a.csv" published="" alt="" data-x="1"></parsed-block-test>',
      "text/html",
    );
    const el = await nodeToHaxElement(doc.body.firstElementChild, null);
    expect(el.properties.csvFile).to.equal("files/a.csv");
    expect(el.properties.published).to.equal(true);
    expect(el.properties.alt).to.equal("");
    expect(el.properties["data-x"]).to.equal("1");
  });
});
