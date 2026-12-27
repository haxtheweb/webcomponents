import { fixture, expect, html, oneEvent, waitUntil } from "@open-wc/testing";
import { sitePluginsApi } from "../lib/core/utils/haxcms-site-plugins-api.js";
import {
  YOUTUBE_BATCH,
  _resetYoutube,
  clockTime,
  durationSeconds,
  lookUpYoutube,
  youtubeProvider,
  youtubeSummary,
  youtubeVideo,
} from "../lib/core/insights/insights-youtube.js";
import "../lib/core/insights/insights-youtube-videos.js";

// Length and captions of YouTube videos, through the YouTube plugin's
// youtubeVideos operation (haxtheweb/issues#3574)
const api = sitePluginsApi();
const real = {
  makeCall: api.makeCall,
  callPluginOperation: api.callPluginOperation,
};
const PAGE = [{ pageId: "p", slug: "p", title: "Page" }];
const VIDEOS = ["found000001", "nocaption01", "gone0000001"].map((id) => ({
  id,
  hasTrack: false,
  pages: PAGE,
}));
const ANSWER = {
  status: 200,
  data: {
    items: [
      {
        id: "found000001",
        contentDetails: { duration: "PT1H2M3S", caption: "true" },
      },
      {
        id: "nocaption01",
        contentDetails: { duration: "PT57S", caption: "false" },
      },
    ],
  },
};
let entry;
let answer;
let asked;

beforeEach(() => {
  _resetYoutube();
  entry = { id: "youtube", status: "active", settingsEditable: false };
  answer = () => ANSWER;
  asked = [];
  api.makeCall = async () => ({ status: 200, data: entry ? [entry] : [] });
  api.callPluginOperation = async (plugin, operation, options) => {
    asked.push([plugin, operation, options.query.id.split(",")]);
    return answer();
  };
});

afterEach(() => {
  Object.assign(api, real);
  _resetYoutube();
});

describe("insights-youtube", () => {
  it("reads YouTube's durations and shows them as a clock", () => {
    expect(durationSeconds("PT4M13S")).to.equal(253);
    expect(durationSeconds("P1DT2H")).to.equal(93600);
    ["P0D", "PT0S", "", undefined, "4:13"].forEach((bad) =>
      expect(durationSeconds(bad)).to.equal(null),
    );
    expect(clockTime(253)).to.equal("4:13");
    expect(clockTime(3723)).to.equal("1:02:03");
  });

  it("asks 50 at a time, each id once, and adds up the answers", async () => {
    const ids = Array.from({ length: YOUTUBE_BATCH + 2 }, (_, i) => `id${i}`);
    expect(await lookUpYoutube([...ids, "id0"])).to.deep.equal({
      ok: true,
      problem: "",
    });
    expect(asked.map((a) => a[2].length)).to.deep.equal([50, 2]);
    await lookUpYoutube(VIDEOS.map((v) => v.id));
    expect(youtubeVideo("gone0000001")).to.deep.equal({ state: "missing" });
    expect(youtubeSummary(VIDEOS)).to.deep.equal({
      total: 3,
      asked: 3,
      found: 2,
      missing: 1,
      captions: 1,
      seconds: 3780,
    });
  });

  it("says what went wrong and keeps nothing from it", async () => {
    for (const [status, problem] of [
      [404, "old"],
      [403, "quota"],
      [400, "key"],
      [502, "failed"],
    ]) {
      answer = () => ({ status, data: null });
      expect((await lookUpYoutube(["a"])).problem).to.equal(problem);
    }
    answer = () => {
      throw new Error("offline");
    };
    expect((await lookUpYoutube(["a"])).problem).to.equal("failed");
    expect(youtubeVideo("a")).to.equal(null);
  });

  it("knows what is in the way of asking", async () => {
    const state = async (next) => {
      entry = next;
      return (await youtubeProvider()).state;
    };
    expect(await state({ id: "youtube", status: "active" })).to.equal("on");
    expect(await state({ id: "youtube", status: "available" })).to.equal("off");
    expect(
      await state({
        id: "youtube",
        status: "inactive",
        unmet: [{ key: "settings.apiKey" }],
      }),
    ).to.equal("needs-settings");
    expect(
      await state({ id: "youtube", status: "available", offered: false }),
    ).to.equal("unavailable");
    expect(await state(null)).to.equal("unavailable");
  });
});

describe("insights-youtube-videos", () => {
  const show = async (captionsOnly = false) => {
    const el = await fixture(
      html`<insights-youtube-videos
        .videos="${VIDEOS}"
        ?captions-only="${captionsOnly}"
      ></insights-youtube-videos>`,
    );
    await waitUntil(() => el.shadowRoot.querySelector("section"));
    return el;
  };
  const rows = (el) =>
    [...el.shadowRoot.querySelectorAll("tbody tr")].map((r) =>
      [...r.cells]
        .slice(0, 3)
        .map((c) => c.textContent.trim())
        .join("|"),
    );

  it("asks nothing until the button is pressed, then lists every video", async () => {
    const el = await show();
    expect(asked).to.deep.equal([]);
    expect(el.shadowRoot.querySelector("table")).to.equal(null);
    await expect(el).to.be.accessible();
    el.shadowRoot.querySelector(".look-up").click();
    await waitUntil(() => el.shadowRoot.querySelector("table"));
    expect(asked).to.have.length(1);
    expect(rows(el)).to.deep.equal([
      "found000001|1:02:03|Yes",
      "nocaption01|0:57|None",
      "gone0000001|Deleted or private|–",
    ]);
    await waitUntil(
      () =>
        el.shadowRoot.querySelector(".status").textContent ===
        "Looked up 3 videos",
    );
    await expect(el).to.be.accessible();
  });

  it("with captions-only, lists the ones a person has to look at", async () => {
    const el = await show(true);
    el.shadowRoot.querySelector(".look-up").click();
    await waitUntil(() => el.shadowRoot.querySelector("table"));
    expect(rows(el).map((r) => r.split("|")[0])).to.deep.equal([
      "nocaption01",
      "gone0000001",
    ]);
  });

  it("leads to the plugin when it is off, and says who can add the key", async () => {
    entry = { id: "youtube", status: "available" };
    let el = await show();
    expect(el.shadowRoot.querySelector(".look-up")).to.equal(null);
    const opened = oneEvent(el, "insights-open-plugin");
    el.shadowRoot.querySelector(".open-plugin").click();
    expect((await opened).detail).to.deep.equal({
      plugin: "youtube",
      configure: false,
    });
    await expect(el).to.be.accessible();
    entry = {
      id: "youtube",
      status: "inactive",
      settingsEditable: false,
      unmet: [{ key: "settings.apiKey" }],
    };
    el = await show();
    expect(el.shadowRoot.querySelector(".open-plugin")).to.equal(null);
    expect(el.shadowRoot.querySelector(".plugin").textContent).to.include(
      "Ask whoever runs this server",
    );
  });

  it("shows a problem as an alert", async () => {
    answer = () => ({ status: 403, data: null });
    const el = await show();
    el.shadowRoot.querySelector(".look-up").click();
    await waitUntil(() => el.shadowRoot.querySelector("[role=alert]"));
    expect(el.shadowRoot.querySelector("[role=alert]").textContent).to.include(
      "limit for today",
    );
  });

  it("shows nothing on a site with no YouTube videos", async () => {
    const el = await fixture(
      html`<insights-youtube-videos .videos="${[]}"></insights-youtube-videos>`,
    );
    expect(el.shadowRoot.querySelector("section")).to.equal(null);
  });
});
