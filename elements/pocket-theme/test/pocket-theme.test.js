import { fixture, expect, html, waitUntil } from "@open-wc/testing";
import { store } from "@haxtheweb/haxcms-elements/lib/core/haxcms-site-store.js";
import "../pocket-theme.js";
import "../lib/pocket-sheet.js";

// pages are data: URLs so the playlist reads real page HTML without a server
const page = (body) => "data:text/html," + encodeURIComponent(body);
const savedManifest = store.manifest;
const savedActiveId = store.activeId;

const manifest = {
  title: "Audio tour",
  description: "Sample",
  metadata: { site: { name: "audio-tour" } },
  items: [
    {
      id: "home",
      title: "Welcome",
      slug: "welcome",
      order: 0,
      parent: null,
      indent: 0,
      location: page("<p>Home lede.</p>"),
      metadata: {},
    },
    {
      id: "tours",
      title: "Tours",
      slug: "tours",
      order: 1,
      parent: null,
      indent: 0,
      location: page("<p>Pick a tour.</p>"),
      metadata: { icon: "maps:directions-walk" },
    },
    {
      id: "t1",
      title: "Town walk",
      slug: "tours/town",
      order: 0,
      parent: "tours",
      indent: 1,
      location: page("<p>A town walk. More text.</p>"),
      metadata: {},
    },
    {
      id: "s1",
      title: "Stop 1: Depot",
      slug: "tours/town/stop-1",
      order: 0,
      parent: "t1",
      indent: 2,
      location: page(
        '<p>Where.</p><audio-player source="files/a.mp3" media-title="Depot"></audio-player>',
      ),
      metadata: {},
    },
    {
      id: "s2",
      title: "Stop 2: Bank",
      slug: "tours/town/stop-2",
      order: 1,
      parent: "t1",
      indent: 2,
      location: page(
        '<p>Where.</p><audio-player source="files/b.mp3" media-title="Bank"></audio-player>',
      ),
      metadata: {},
    },
    {
      id: "s3",
      title: "Stop 3: Green",
      slug: "tours/town/stop-3",
      order: 2,
      parent: "t1",
      indent: 2,
      location: page("<p>No audio here.</p>"),
      metadata: {},
    },
    {
      id: "about",
      title: "About",
      slug: "about",
      order: 2,
      parent: null,
      indent: 0,
      location: page(
        '<p>About.</p><video-player source="https://example.org/v.mp4"></video-player>',
      ),
      metadata: { icon: "icons:info-outline" },
    },
  ],
};

describe("pocket-theme", () => {
  let el;
  before(() => {
    store.manifest = manifest;
  });
  after(() => {
    store.manifest = savedManifest;
    store.activeId = savedActiveId;
  });
  beforeEach(async () => {
    el = await fixture(html`<pocket-theme></pocket-theme>`);
    await waitUntil(() => el.items && el.items.length === 7);
    await waitUntil(() => el.tracks.length === 2);
  });

  it("defaults to palette 0", () => {
    expect(el.getAttribute("data-palette")).to.equal("0");
  });

  it("reads each page's role from the outline", () => {
    const kind = (id) => el._kind(el._item(id));
    expect(kind("home")).to.equal("home");
    expect(kind("tours")).to.equal("collection");
    expect(kind("t1")).to.equal("tour");
    expect(kind("s2")).to.equal("stop");
    expect(kind("about")).to.equal("page");
  });

  it("builds one playlist of every page's audio, in outline order", () => {
    expect(el.tracks.map((t) => t.source)).to.deep.equal([
      "files/a.mp3",
      "files/b.mp3",
    ]);
    expect(el.tracks[0].group).to.equal("Town walk");
    expect(el.tracks[1].title).to.equal("Bank");
  });

  it("uses a page's first sentence as its card summary", () => {
    expect(el.ledes.t1).to.equal("A town walk.");
  });

  it("labels every bottom bar button", async () => {
    el.activeItem = el._item("home");
    await el.updateComplete;
    const labels = [
      ...el.shadowRoot.querySelectorAll(".nav a, .nav button"),
    ].map((b) => b.textContent.replace(/\s+/g, " ").trim());
    expect(labels).to.deep.equal([
      "Home",
      "Tours",
      "Playlist",
      "About",
      "Menu",
    ]);
    expect(
      el.shadowRoot.querySelectorAll(".nav simple-icon-lite").length,
    ).to.equal(5);
    // links and buttons line up: same icon row for the tabs, one label row.
    // Site pages give body text a tall line-height that links inherit and
    // buttons don't, so test under one.
    el.style.lineHeight = "30px";
    await el.updateComplete;
    const tops = (sel) =>
      [...el.shadowRoot.querySelectorAll(sel)].map((n) =>
        Math.round(n.getBoundingClientRect().top),
      );
    expect(
      new Set(tops(".nav li > :not(.fab) simple-icon-lite")).size,
    ).to.equal(1);
    expect(new Set(tops(".nav li > * > span:last-child")).size).to.equal(1);
  });

  it("shows the first collection as cards on home", async () => {
    el.activeItem = el._item("home");
    await el.updateComplete;
    const cards = el.shadowRoot.querySelectorAll(".grid ddd-card");
    expect(cards.length).to.equal(1);
    expect(cards[0].getAttribute("href")).to.equal("tours/town");
  });

  it("numbers a tour's stops and offers Play only where there is audio", async () => {
    el.activeItem = el._item("t1");
    await el.updateComplete;
    const rows = el.shadowRoot.querySelectorAll(".stops li");
    expect(rows.length).to.equal(3);
    expect(rows[0].querySelector("button")).to.exist;
    expect(rows[2].querySelector("button")).to.equal(null);
  });

  it("gives a stop its position and neighbors", async () => {
    el.activeItem = el._item("s2");
    await el.updateComplete;
    expect(el.shadowRoot.querySelector(".bar .count").textContent).to.equal(
      "Stop 2 of 3",
    );
    const links = [...el.shadowRoot.querySelectorAll(".pager a")].map((a) =>
      a.getAttribute("href"),
    );
    expect(links).to.deep.equal(["tours/town/stop-1", "tours/town/stop-3"]);
  });

  it("loads a track into the site player and shows it as now playing", async () => {
    el.activeItem = el._item("home");
    await el.loadTrack(1, false);
    await el.updateComplete;
    const player = el.shadowRoot.querySelector("#player");
    expect(player.getAttribute("source")).to.equal("files/b.mp3");
    expect(el.hasAttribute("has-track")).to.equal(true);
    expect(el.shadowRoot.querySelector(".mini .title").textContent).to.equal(
      "Bank",
    );
  });

  it("opens one sheet at a time", async () => {
    el._openSheet("playlist");
    el._openSheet("menu");
    await el.updateComplete;
    expect(el.shadowRoot.querySelector("#playlist").open).to.equal(false);
    expect(el.shadowRoot.querySelector("#menu").open).to.equal(true);
    el.shadowRoot.querySelector("#menu").hide();
  });

  it("docks the menu and playlist beside the page on wide screens, keeping the player", async () => {
    el.activeItem = el._item("home");
    await el.loadTrack(0, false);
    await el.updateComplete;
    const player = el.shadowRoot.querySelector("#player");
    el.wide = true;
    await el.updateComplete;
    const sheets = [...el.shadowRoot.querySelectorAll("pocket-sheet")];
    await Promise.all(sheets.map((sh) => sh.updateComplete));
    expect(sheets.map((sh) => sh.hasAttribute("docked"))).to.deep.equal([
      true,
      true,
    ]);
    expect(el.shadowRoot.querySelector(".dock").inert).to.equal(true);
    expect(
      el.shadowRoot.querySelector(".rail .brand").textContent.trim(),
    ).to.equal("Audio tour");
    // the same player element, so a playing track carries on
    expect(el.shadowRoot.querySelector("#player")).to.equal(player);
    el.wide = false;
    await el.updateComplete;
    expect(el.shadowRoot.querySelector(".dock").inert).to.equal(false);
  });

  it("passes the a11y audit with the panes docked", async () => {
    el.activeItem = el._item("t1");
    el.wide = true;
    await el.updateComplete;
    await waitUntil(
      () =>
        el.hasAttribute("theme-ready") && getComputedStyle(el).opacity === "1",
      "theme finished fading in",
      { timeout: 4000 },
    );
    await expect(el).shadowDom.to.be.accessible({
      ignoredRules: ["skip-link"],
    });
    el.wide = false;
  });

  it("passes the a11y audit", async () => {
    el.activeItem = el._item("s2");
    await el.updateComplete;
    // the theme base class fades in on first render; audit once it is opaque
    await waitUntil(
      () =>
        el.hasAttribute("theme-ready") && getComputedStyle(el).opacity === "1",
      "theme finished fading in",
      { timeout: 4000 },
    );
    // skip-link: the target (#contentcontainer) is in the shadow root with
    // the link; axe looks it up in the document, and HAXCMSLitElementTheme
    // moves focus to it on click (WCAG 2.4.1)
    await expect(el).shadowDom.to.be.accessible({
      ignoredRules: ["skip-link"],
    });
  });
});
