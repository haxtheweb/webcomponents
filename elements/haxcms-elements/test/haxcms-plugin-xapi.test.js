import { expect } from "@open-wc/testing";
import {
  loadPluginXapi,
  pluginXapiSettled,
} from "../lib/core/utils/haxcms-plugin-xapi.js";
import { PLUGINS_CHANGED } from "../lib/core/utils/haxcms-plugin-front-end.js";
import {
  setAddedXapiVocabulary,
  xapiTracked,
  xapiTrackableTags,
} from "@haxtheweb/user-action/lib/xapi-tracking.js";

const poll = {
  "fx-poll": {
    tag: "fx-poll",
    verbs: ["answered"],
    objectType: "http://adlnet.gov/expapi/activities/cmi.interaction",
    result: ["completion"],
    countsTowardCompletion: true,
    done: "voted",
  },
};

describe("what plugin blocks track (haxtheweb/issues#3507)", () => {
  const realFetch = globalThis.fetch;
  let asked;
  let answer;
  let meta;

  const name = (address) => {
    if (!meta) {
      meta = document.createElement("meta");
      meta.setAttribute("name", "hax-plugin-xapi");
      document.head.appendChild(meta);
    }
    meta.setAttribute("content", address);
  };
  const changed = async () => {
    globalThis.dispatchEvent(new CustomEvent(PLUGINS_CHANGED));
    await loadPluginXapi();
  };

  beforeEach(() => {
    asked = [];
    answer = async () => new Response(JSON.stringify(poll));
    globalThis.fetch = (url) => {
      asked.push(String(url));
      return answer();
    };
  });
  afterEach(() => {
    globalThis.fetch = realFetch;
    if (meta) {
      meta.remove();
      meta = null;
    }
    setAddedXapiVocabulary({});
  });

  it("asks for nothing on a page that names no list", async () => {
    const done = loadPluginXapi();
    expect(pluginXapiSettled(), "known at once").to.equal(true);
    await done;
    expect(asked).to.deep.equal([]);
  });

  it("reads the list the page names, again when a plugin is turned on or off", async () => {
    name("files/haxcms-managed/plugins/xapi.json");
    await changed();
    expect(asked).to.deep.equal([
      new URL("files/haxcms-managed/plugins/xapi.json", document.baseURI).href,
    ]);
    expect(xapiTrackableTags()).to.include("fx-poll");
    answer = async () => new Response("{}");
    await changed();
    expect(xapiTracked("fx-poll")).to.equal(null);
  });

  it("asks the site when the first such plugin is turned on after the page loaded", async () => {
    await changed();
    expect(asked[0].endsWith("/x/api/v1/plugins/xapi.json")).to.equal(true);
    expect(xapiTracked("fx-poll").done).to.equal("voted");
  });

  it("takes a list from this origin only, and settles when none can be read", async () => {
    name("https://example.com/xapi.json");
    await changed();
    expect(asked).to.deep.equal([]);
    name("xapi.json");
    answer = async () => new Response("not here", { status: 404 });
    await changed();
    answer = async () => new Response("<html>");
    await changed();
    answer = () => Promise.reject(new Error("offline"));
    await changed();
    expect(pluginXapiSettled()).to.equal(true);
    expect(xapiTracked("fx-poll")).to.equal(null);
  });

  it("keeps the last answer when two reads overlap", async () => {
    name("xapi.json");
    let release;
    answer = () =>
      new Promise((resolve) => {
        release = () => resolve(new Response(JSON.stringify(poll)));
      });
    globalThis.dispatchEvent(new CustomEvent(PLUGINS_CHANGED));
    const slow = loadPluginXapi();
    const releaseSlow = release;
    answer = async () => new Response("{}");
    await changed();
    releaseSlow();
    await slow;
    expect(xapiTracked("fx-poll")).to.equal(null);
  });
});
