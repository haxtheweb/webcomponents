import { expect } from "@open-wc/testing";
import { store } from "../lib/core/haxcms-site-store.js";
import { LTIResizingMixin } from "../lib/core/utils/LTIResizingMixin.js";

// The mixin loads h5p-resizer via ESGlobalBridge when the element is put on
// the page; stub the bridge loader so nothing is injected into the document,
// and spy on parent.postMessage (same window in the test frame) to observe
// the LTI protocol messages.

class LTIHost extends LTIResizingMixin(HTMLElement) {
  constructor() {
    super();
    this.HAXCMSThemeSettings = {};
  }
}
if (!globalThis.customElements.get("lti-resizing-test-host")) {
  globalThis.customElements.define("lti-resizing-test-host", LTIHost);
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

describe("LTIResizingMixin", () => {
  let savedBridge;
  let savedHAXCMS;
  let savedAppReady;
  let savedActiveItemContent;
  let postMessageCalls;
  let originalPostMessage;
  let bridgeLoads;
  let hosts;

  // an element on the page, removed (and its autorun stopped) after the test
  function host() {
    const el = globalThis.document.createElement("lti-resizing-test-host");
    globalThis.document.body.appendChild(el);
    hosts.push(el);
    return el;
  }

  beforeEach(() => {
    savedBridge = globalThis.ESGlobalBridge;
    savedHAXCMS = globalThis.HAXCMS;
    savedAppReady = store.appReady;
    savedActiveItemContent = store.activeItemContent;
    postMessageCalls = [];
    bridgeLoads = 0;
    hosts = [];
    originalPostMessage = globalThis.parent.postMessage;
    globalThis.ESGlobalBridge = {
      requestAvailability: () => ({
        load: () => {
          bridgeLoads++;
        },
      }),
    };
    store.appReady = false;
    store.activeItemContent = "";
  });

  afterEach(() => {
    hosts.forEach((el) => el.remove());
    globalThis.ESGlobalBridge = savedBridge;
    if (savedHAXCMS === undefined) {
      delete globalThis.HAXCMS;
    } else {
      globalThis.HAXCMS = savedHAXCMS;
    }
    store.appReady = savedAppReady;
    store.activeItemContent = savedActiveItemContent;
    globalThis.parent.postMessage = originalPostMessage;
  });

  function stubPostMessage() {
    globalThis.parent.postMessage = function (message, origin) {
      postMessageCalls.push({ message, origin });
    };
  }

  it("can be applied to a base class and instantiated", () => {
    const el = globalThis.document.createElement("lti-resizing-test-host");
    expect(el).to.exist;
  });

  // haxtheweb/issues#3431: a server render constructs themes without a page
  // to message or a document to load a script into
  it("constructing it loads nothing and posts nothing until it is on the page", () => {
    stubPostMessage();
    store.appReady = true;
    globalThis.document.createElement("lti-resizing-test-host");
    expect(bridgeLoads).to.equal(0);
    expect(postMessageCalls.length).to.equal(0);
    host();
    expect(bridgeLoads).to.equal(1);
    expect(postMessageCalls[0].message).to.equal(
      '{"subject":"lti.scrollToTop"}',
    );
  });

  it("stops posting once it leaves the page", () => {
    stubPostMessage();
    const el = host();
    el.remove();
    store.activeItemContent = "<p>after</p>";
    expect(postMessageCalls.length).to.equal(0);
  });

  it("posts lti.scrollToTop immediately and lti.frameResize after timers when content is ready", async () => {
    stubPostMessage();
    host();
    store.appReady = true;
    await wait(0);
    expect(postMessageCalls.length).to.be.greaterThan(0);
    expect(postMessageCalls[0].message).to.equal(
      '{"subject":"lti.scrollToTop"}',
    );
    // 100ms timer: frameResize + scrollToTop
    await wait(150);
    const subjects = postMessageCalls.map(
      (c) =>
        JSON.parse(c.message.replace(/, "height":(\d+) }/, ', "height": $1 }'))
          .subject,
    );
    expect(subjects).to.include("lti.frameResize");
    // 1000ms timer: another round
    await wait(1000);
    const frameResizes = postMessageCalls.filter(
      (c) => c.message.indexOf("lti.frameResize") !== -1,
    );
    expect(frameResizes.length).to.be.greaterThan(1);
  });

  it("uses the scrollTarget scrollHeight when HAXCMSThemeSettings.scrollTarget exists", async () => {
    stubPostMessage();
    const el = host();
    el.HAXCMSThemeSettings = { scrollTarget: { scrollHeight: 4321 } };
    store.activeItemContent = "<p>stuff</p>";
    await wait(150);
    // assert that a frameResize carrying this element's scrollTarget height
    // was posted
    const withScrollTarget = postMessageCalls.filter(
      (c) =>
        c.message.indexOf("lti.frameResize") !== -1 &&
        c.message.indexOf("4321") !== -1,
    );
    expect(withScrollTarget.length).to.be.greaterThan(0);
  });

  it("resolves the target origin from HAXCMS instance appSettings.ltiOrigin", async () => {
    stubPostMessage();
    globalThis.HAXCMS = {
      instance: {
        store: {
          appSettings: { ltiOrigin: "https://canvas.example.edu/courses/1" },
        },
      },
    };
    host();
    store.appReady = true;
    await wait(0);
    expect(postMessageCalls[0].origin).to.equal("https://canvas.example.edu");
  });

  it('never uses ltiOrigin "*" as the target origin (JS-MSG-001)', async () => {
    stubPostMessage();
    globalThis.HAXCMS = {
      instance: {
        store: { appSettings: { ltiOrigin: "*" } },
      },
    };
    host();
    store.appReady = true;
    await wait(0);
    expect(postMessageCalls[0].origin).to.not.equal("*");
    expect(postMessageCalls[0].origin).to.equal(globalThis.location.origin);
  });

  it("falls back to the location origin when no ltiOrigin is configured", async () => {
    stubPostMessage();
    host();
    store.appReady = true;
    await wait(0);
    expect(postMessageCalls[0].origin).to.equal(globalThis.location.origin);
  });

  it("falls back to the location origin when ltiOrigin is not a valid URL", async () => {
    stubPostMessage();
    globalThis.HAXCMS = {
      instance: {
        store: { appSettings: { ltiOrigin: "not a url at all :::" } },
      },
    };
    host();
    store.appReady = true;
    await wait(0);
    expect(postMessageCalls[0].origin).to.equal(globalThis.location.origin);
  });
});
