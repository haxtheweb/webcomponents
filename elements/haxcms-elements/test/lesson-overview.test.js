import { fixture, expect, html, waitUntil } from "@open-wc/testing";
import { store } from "../lib/core/haxcms-site-store.js";
import {
  countPage,
  lessonStats,
  lessonFor,
  nextLesson,
  pagesUnder,
  roundMinutes,
} from "../lib/ui-components/lesson-overview/lib/lesson-stats.js";
import "../lib/ui-components/lesson-overview/lesson-overview.js";
import "../lib/ui-components/lesson-overview/lesson-end-cap.js";
import "@haxtheweb/video-player/video-player.js";

// a site: lesson one (with two pages under it), then lesson two
const ITEMS = [
  {
    id: "l1",
    title: "Lesson one",
    slug: "lesson-one",
    location: "pages/l1/index.html",
    parent: null,
    order: 0,
  },
  {
    id: "p1",
    title: "Reading",
    slug: "lesson-one/reading",
    location: "pages/p1/index.html",
    parent: "l1",
    order: 0,
  },
  {
    id: "p2",
    title: "Practice",
    slug: "lesson-one/practice",
    location: "pages/p2/index.html",
    parent: "l1",
    order: 1,
  },
  {
    id: "l2",
    title: "Lesson two",
    slug: "lesson-two",
    location: "pages/l2/index.html",
    parent: null,
    order: 1,
  },
];
const words = (n) => Array.from({ length: n }, () => "word").join(" ");

function manifest(items) {
  return {
    id: "lesson-site",
    title: "Lesson site",
    metadata: {
      site: { name: "lesson-site", lang: "en" },
      platform: {},
      theme: { element: "test-theme", variables: {}, regions: {} },
    },
    items,
  };
}

// put the site in the store and answer its pages from `pages`
function useSite(pages, active = "l1") {
  const saved = {
    manifest: store.manifest,
    activeId: store.activeId,
    fetch: globalThis.fetch,
  };
  store.manifest = manifest(ITEMS);
  store.activeId = active;
  globalThis.fetch = async (url) => {
    const path = new URL(url).pathname;
    const hit = Object.keys(pages).find((loc) => path.endsWith(loc));
    return hit
      ? new Response(pages[hit], { status: 200 })
      : new Response("", { status: 404 });
  };
  return () => {
    store.manifest = saved.manifest;
    store.activeId = saved.activeId;
    globalThis.fetch = saved.fetch;
  };
}

describe("lesson-stats", () => {
  it("counts what a page holds, a playlist once", () => {
    const c = countPage(`<p>${words(10)}</p>
      <multiple-choice></multiple-choice><true-false-question></true-false-question>
      <self-reflective-nudge></self-reflective-nudge>
      <video-player source="a.mp4"></video-player>
      <audio-player source="a.mp3"></audio-player>
      <media-playlist><video-player></video-player><audio-player></audio-player></media-playlist>
      <media-image><img src="x.png" alt=""></media-image><img src="y.png" alt="">
      <editable-table><table><tr><td>1</td></tr></table></editable-table>
      <learning-component type="objectives"><ul><li>One</li><li>Two</li></ul></learning-component>
      <script>do not count these words</script>`);
    expect(c.activities).to.equal(3);
    expect(c.videos).to.equal(1);
    expect(c.audio).to.equal(1);
    expect(c.playlists).to.equal(1);
    expect(c.images).to.equal(2);
    expect(c.dataTables).to.equal(1);
    expect(c.objectives).to.equal(2);
    expect(c.words).to.be.at.least(10);
    // no saved lengths: all of it is media of unknown length
    expect(c.videoUnknown + c.audioUnknown + c.playlistUnknown).to.equal(3);
  });

  it("adds up saved media lengths, and a playlist only when every clip has one", () => {
    const c = countPage(`
      <video-player media-duration="90"></video-player>
      <audio-player media-duration="30"></audio-player>
      <video-player></video-player>
      <media-playlist>
        <video-player media-duration="60"></video-player>
        <audio-player media-duration="15"></audio-player>
      </media-playlist>
      <media-playlist>
        <video-player media-duration="60"></video-player>
        <video-player></video-player>
      </media-playlist>
      <video src="v.mp4"></video>`);
    expect(c.videoSeconds).to.equal(150);
    expect(c.audioSeconds).to.equal(45);
    // the player without a length, the half-known playlist, the plain video
    expect(c.videoUnknown).to.equal(2);
    expect(c.playlistUnknown).to.equal(1);
  });

  it("finds the lesson, its pages and the next lesson from the outline", () => {
    expect(lessonFor(ITEMS, ITEMS[0]).id).to.equal("l1");
    expect(lessonFor(ITEMS, ITEMS[2]).id).to.equal("l1");
    expect(lessonFor(ITEMS, null, "l2").id).to.equal("l2");
    expect(pagesUnder(ITEMS, "l1").map((i) => i.id)).to.deep.equal([
      "l1",
      "p1",
      "p2",
    ]);
    expect(nextLesson(ITEMS, ITEMS[0]).id).to.equal("l2");
    expect(nextLesson(ITEMS, ITEMS[3])).to.equal(null);
  });

  it("totals a lesson and rounds the way people say it", async () => {
    const pages = {
      "pages/l1/index.html": `<p>${words(300)}</p>`,
      "pages/p1/index.html": `<p>${words(300)}</p><multiple-choice></multiple-choice>`,
      "pages/p2/index.html": `<video-player media-duration="125"></video-player>`,
    };
    const s = await lessonStats(ITEMS[0], ITEMS, async (loc) => pages[loc]);
    expect(s.pages).to.equal(3);
    expect(s.readingMinutes).to.equal(3);
    expect(s.activityMinutes).to.equal(2);
    expect(s.media).to.equal(1);
    expect(s.mediaUnknown).to.equal(0);
    expect(s.videoSeconds).to.equal(125);
    expect(roundMinutes(7)).to.equal(7);
    expect(roundMinutes(12)).to.equal(10);
    expect(roundMinutes(0)).to.equal(1);
  });
});

describe("lesson-overview", () => {
  it("shows its own estimate and counts, one and many, with Start", async () => {
    const restore = useSite({
      "pages/l1/index.html": `<p>${words(500)}</p>`,
      "pages/p1/index.html": `<multiple-choice></multiple-choice><img src="a.png" alt="">`,
      "pages/p2/index.html": `<video-player source="v.mp4"></video-player>`,
    });
    try {
      const el = await fixture(html`<lesson-overview></lesson-overview>`);
      el.elementVisible = true;
      await waitUntil(() => el._stats, "counted");
      await el.updateComplete;
      const root = el.shadowRoot;
      // 3 minutes of reading and 2 of things to try, and a video of
      // unknown length
      // the time large, and what media adds on its own line under it
      const time = root.querySelector(".time");
      const plus = time.querySelector(".plus").textContent.trim();
      expect(plus).to.equal("plus media");
      expect(time.textContent.replace(plus, "").trim()).to.equal(
        "About 5 minutes",
      );
      expect(el.estimate()).to.equal("About 5 minutes, plus media");
      const titles = [...root.querySelectorAll("lesson-highlight")].map(
        (h) => h.title,
      );
      expect(titles).to.include("1 Interactive item");
      expect(titles).to.include("1 Video");
      expect(titles).to.include("1 Image");
      expect(titles).to.include("3 Pages");
      // on the lesson's own page: a way in, to its first page
      expect(root.querySelector("a.start").getAttribute("href")).to.equal(
        "lesson-one/reading",
      );
      await expect(el).shadowDom.to.be.accessible();
    } finally {
      restore();
    }
  });

  it("adds known watch and listen time to the estimate", async () => {
    const restore = useSite({
      "pages/l1/index.html": `<p>${words(200)}</p>`,
      "pages/p1/index.html": `<video-player media-duration="600"></video-player><audio-player media-duration="120"></audio-player>`,
      "pages/p2/index.html": `<video src="x.mp4"></video>`,
    });
    try {
      const el = await fixture(html`<lesson-overview></lesson-overview>`);
      el.elementVisible = true;
      await waitUntil(() => el._stats, "counted");
      expect(el.estimate()).to.equal(
        "About 1 minute, plus 10 minutes of video, 2 minutes of audio, and other media",
      );
      // all known: no "other media"
      el._stats = { ...el._stats, mediaUnknown: 0, videoUnknown: 0 };
      expect(el.estimate()).to.equal(
        "About 1 minute, plus 10 minutes of video and 2 minutes of audio",
      );
    } finally {
      restore();
    }
  });

  it("fills in highlights written before, and hides what has no count", async () => {
    const restore = useSite(
      {
        "pages/l1/index.html": `<p>${words(200)}</p>`,
        "pages/p1/index.html": `<video-player media-duration="90"></video-player><video-player media-duration="90"></video-player>`,
        "pages/p2/index.html": `<p>more</p>`,
      },
      "p1",
    );
    try {
      const el = await fixture(
        html`<lesson-overview>
          <lesson-highlight smart="pages"></lesson-highlight>
          <lesson-highlight smart="video"></lesson-highlight>
          <lesson-highlight smart="videoLength"></lesson-highlight>
          <lesson-highlight smart="selfChecks"></lesson-highlight>
          <lesson-highlight smart="notAKey"></lesson-highlight>
        </lesson-overview>`,
      );
      el.elementVisible = true;
      await waitUntil(() => el._stats, "counted");
      const smart = (k) => el.querySelector(`lesson-highlight[smart="${k}"]`);
      expect(smart("pages").title).to.equal("3 Pages");
      expect(smart("video").title).to.equal("2 Videos");
      expect(smart("video").subtitle).to.equal("3 minutes of video");
      expect(smart("videoLength").title).to.equal("3 minutes of video");
      expect(smart("selfChecks").hidden).to.equal(true);
      expect(smart("notAKey").hidden).to.equal(true);
      // its own highlights stay out when the author placed some
      expect(el.shadowRoot.querySelector("lesson-highlight")).to.equal(null);
      // on a page inside the lesson: no Start
      expect(el.shadowRoot.querySelector("a.start")).to.equal(null);
    } finally {
      restore();
    }
  });

  it("opens content saved with the few strings it had before", async () => {
    const restore = useSite(
      { "pages/l1/index.html": `<p>${words(200)}</p>` },
      "l1",
    );
    try {
      const el = await fixture(
        html`<lesson-overview
          t='{"hour":"hour","hours":"hours","minute":"minute","minutes":"minutes"}'
        >
          <lesson-highlight smart="pages"></lesson-highlight>
          <lesson-highlight smart="readTime"></lesson-highlight>
        </lesson-overview>`,
      );
      el.elementVisible = true;
      const smart = (k) => el.querySelector(`lesson-highlight[smart="${k}"]`);
      await waitUntil(() => smart("readTime").loaded, "filled in");
      await el.updateComplete;
      expect(smart("pages").title).to.equal("3 Pages");
      expect(smart("readTime").loading).to.equal(false);
      expect(el.shadowRoot.querySelector(".time").textContent.trim()).to.match(
        /^About \d+ minutes?$/,
      );
    } finally {
      restore();
    }
  });

  it("lists objectives and needs from settings or plain strings", async () => {
    const restore = useSite({ "pages/l1/index.html": "<p>hi</p>" });
    try {
      const el = await fixture(
        html`<lesson-overview
          hide-estimate
          .objectives="${[{ text: "Name the parts" }, "Explain why"]}"
          .needs="${[{ text: "A notebook" }]}"
        ></lesson-overview>`,
      );
      el.elementVisible = true;
      await waitUntil(() => el._stats, "counted");
      await el.updateComplete;
      const items = [...el.shadowRoot.querySelectorAll("li")].map((li) =>
        li.textContent.trim(),
      );
      expect(items).to.deep.equal([
        "Name the parts",
        "Explain why",
        "A notebook",
      ]);
      expect(el.shadowRoot.querySelector(".time")).to.equal(null);
    } finally {
      restore();
    }
  });
});

describe("lesson-end-cap", () => {
  it("lists what was covered and offers the next lesson", async () => {
    const restore = useSite({}, "p2");
    try {
      const el = await fixture(
        html`<lesson-end-cap .points="${[{ text: "The main idea" }]}"
          ><p>How did it go?</p></lesson-end-cap
        >`,
      );
      await el.updateComplete;
      const root = el.shadowRoot;
      // the lesson's pages, not the one the wrap-up is on
      expect(
        [...root.querySelectorAll(".covered a")].map((a) => a.textContent),
      ).to.deep.equal(["Reading"]);
      expect(root.querySelector("a.next").textContent.trim()).to.equal(
        "Next: Lesson two",
      );
      expect(root.querySelector("a.next").getAttribute("href")).to.equal(
        "lesson-two",
      );
      expect(root.querySelector("a.again").getAttribute("href")).to.equal(
        "lesson-one",
      );
      await expect(el).shadowDom.to.be.accessible();
    } finally {
      restore();
    }
  });

  it("takes the author's next step, but never a script link", async () => {
    const restore = useSite({}, "p2");
    try {
      const el = await fixture(
        html`<lesson-end-cap
          next-label="Take the quiz"
          next-link="https://example.com/quiz"
        ></lesson-end-cap>`,
      );
      await el.updateComplete;
      const next = () => el.shadowRoot.querySelector("a.next");
      expect(next().getAttribute("href")).to.equal("https://example.com/quiz");
      el.nextLink = "javascript:alert(1)";
      await el.updateComplete;
      // falls back to the next lesson
      expect(next().getAttribute("href")).to.equal("lesson-two");
    } finally {
      restore();
    }
  });
});

describe("video-player media-duration", () => {
  it("saves the played length on save, and forgets it for a new source", async () => {
    const el = await fixture(
      html`<video-player
        source="https://example.com/a.mp4"
        start-time="10"
        end-time="70"
      ></video-player>`,
    );
    await el.updateComplete;
    // the player knows a 100 second file: 10 to 70 plays 60
    el.__getMediaPlayer = () => ({ duration: 100 });
    expect(el.playableSeconds()).to.equal(60);
    el.haxpreProcessNodeToContent(el);
    expect(el.getAttribute("media-duration")).to.equal("60");
    // not known yet (YouTube not loaded): what was saved stays
    el.__getMediaPlayer = () => ({ duration: 0 });
    el.haxpreProcessNodeToContent(el);
    expect(el.getAttribute("media-duration")).to.equal("60");
    // another file: the saved length no longer applies
    el.source = "https://example.com/b.mp4";
    await el.updateComplete;
    await el.updateComplete;
    expect(el.hasAttribute("media-duration")).to.equal(false);
  });

  it("keeps a saved length when the page loads", async () => {
    const el = await fixture(
      html`<video-player
        source="https://example.com/a.mp4"
        media-duration="42"
      ></video-player>`,
    );
    await el.updateComplete;
    expect(el.mediaDuration).to.equal(42);
    expect(el.getAttribute("media-duration")).to.equal("42");
  });
});
