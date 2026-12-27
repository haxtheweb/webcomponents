globalThis.process = globalThis.process || {
  env: {
    NODE_ENV: "development",
  },
};
import { fixture, expect, html, waitUntil } from "@open-wc/testing";
import { unsafeStatic, html as staticHtml } from "lit/static-html.js";
import { store } from "@haxtheweb/haxcms-elements/lib/core/haxcms-site-store.js";
import "../papermod-theme.js";
import "../lib/minima-theme.js";
import "../lib/astropaper-theme.js";
import "../lib/astro-cactus-theme.js";
import "../lib/coder-theme.js";
import "../lib/terminal-theme.js";
import "../lib/al-folio-theme.js";
import "../lib/astrowind-theme.js";
import "../lib/hyde-theme.js";
import "../lib/chirpy-theme.js";
import "../lib/minimal-mistakes-theme.js";
import "../lib/astrofy-theme.js";
import "../lib/photo-wall-theme.js";
import "../lib/front-page-theme.js";
import "../lib/margin-notes-theme.js";
import "../lib/start-page-theme.js";
import "../lib/scroll-story-theme.js";
import "../lib/stage-theme.js";
import "../lib/garden-theme.js";
import { photoWallPages } from "../lib/photo-wall-list.js";
import { frontPageStories } from "../lib/front-page-list.js";
import { boardGroups, filterBoard } from "../lib/start-page-board.js";
import { linksIn, neighborsOf } from "../lib/garden-links.js";
import {
  pageImage,
  showWholeImage,
} from "@haxtheweb/haxcms-elements/lib/core/utils/pageImage.js";
import { slidesAround } from "../lib/stage-theme.js";

const COLUMN = [
  "papermod-theme",
  "minima-theme",
  "astropaper-theme",
  "astro-cactus-theme",
  "coder-theme",
  "terminal-theme",
  "al-folio-theme",
  "astrowind-theme",
];
const SIDEBAR = [
  "hyde-theme",
  "chirpy-theme",
  "minimal-mistakes-theme",
  "astrofy-theme",
];
const WALL = ["photo-wall-theme"];
const LAYOUTS = {
  "front-page-theme": "front-page-list",
  "margin-notes-theme": "homage-page-list",
  "start-page-theme": "start-page-board",
  "scroll-story-theme": "homage-page-list",
  "stage-theme": "nav.ways",
  "garden-theme": "garden-links",
};

async function make(tag) {
  const t = unsafeStatic(tag);
  const element = await fixture(staticHtml`<${t}></${t}>`);
  await element.updateComplete;
  return element;
}

[...COLUMN, ...SIDEBAR, ...WALL, ...Object.keys(LAYOUTS)].forEach((tag) => {
  describe(tag, () => {
    let element;
    beforeEach(async () => {
      element = await make(tag);
    });

    it("is defined with its tag", () => {
      expect(globalThis.customElements.get(tag)).to.exist;
      expect(element.constructor.tag).to.equal(tag);
    });

    it("keeps the HAX content contract and a skip link", () => {
      const root = element.shadowRoot;
      expect(root.querySelector("a.skip-link[href='#contentcontainer']")).to
        .exist;
      expect(root.querySelector("#contentcontainer > #slot > slot")).to.exist;
      expect(
        root.querySelector(LAYOUTS[tag] || "homage-page-list, photo-wall-list"),
      ).to.exist;
    });

    it("says it takes a site's design system", () => {
      expect(element.constructor.acceptsDesignSystems).to.be.true;
    });

    it("passes the a11y audit", async () => {
      // the theme fades in on first paint; read colours once it has
      await waitUntil(
        () => globalThis.getComputedStyle(element).opacity === "1",
        "theme never finished fading in",
      );
      // with no site loaded the site title is empty, and axe can't follow a
      // skip link into the shadow root; both are covered in a loaded site
      await expect(element).shadowDom.to.be.accessible({
        ignoredRules: ["skip-link", "empty-heading"],
      });
    });
  });
});

describe("single column layout", () => {
  it("puts the top level pages in the header", async () => {
    const element = await make("papermod-theme");
    expect(element.shadowRoot.querySelector("header nav site-top-menu")).to
      .exist;
  });

  it("offers Text settings, except in a theme that is dark by design", async () => {
    const terminal = await make("terminal-theme");
    expect(terminal.shadowRoot.querySelector("[part='reading-settings-btn']"))
      .to.not.exist;
    const papermod = await make("papermod-theme");
    expect(papermod.shadowRoot.querySelector("[part='reading-settings-btn']"))
      .to.exist;
    expect(papermod.shadowRoot.querySelector("[part='dark-mode-btn']")).to.not
      .exist;
  });
});

describe("sidebar layout", () => {
  it("puts the site menu in the sidebar", async () => {
    const element = await make("hyde-theme");
    expect(element.shadowRoot.querySelector("aside nav site-menu")).to.exist;
  });

  it("folds and opens the menu from its button", async () => {
    const element = await make("hyde-theme");
    const toggle = element.shadowRoot.querySelector(".menu-toggle");
    const before = element.menuOpen;
    toggle.click();
    await element.updateComplete;
    expect(element.menuOpen).to.equal(!before);
    expect(toggle.getAttribute("aria-expanded")).to.equal(
      element.menuOpen ? "true" : "false",
    );
  });

  it("adds a top bar only where the theme asks for one", async () => {
    const mm = await make("minimal-mistakes-theme");
    expect(mm.shadowRoot.querySelector("header.masthead site-top-menu")).to
      .exist;
    const hyde = await make("hyde-theme");
    expect(hyde.shadowRoot.querySelector("header.masthead")).to.not.exist;
  });
});

describe("homage-page-list", () => {
  afterEach(() => {
    store.manifest = null;
    store.activeId = null;
  });

  it("stays hidden with no pages under the active page", async () => {
    const list = await fixture(html`<homage-page-list></homage-page-list>`);
    await list.updateComplete;
    expect(list.empty).to.be.true;
    expect(list.shadowRoot.querySelectorAll("li").length).to.equal(0);
  });

  it("lists the published pages under the active page in outline order", async () => {
    const page = (id, parent, order, extra = {}) => ({
      id,
      parent,
      order,
      indent: parent ? 1 : 0,
      title: id,
      slug: id,
      location: `pages/${id}/index.html`,
      description: `About ${id}`,
      metadata: { created: 1736889000, published: true, ...extra },
    });
    store.manifest = {
      id: "test",
      title: "Test",
      metadata: { site: {}, theme: {} },
      items: [
        page("posts", null, 0),
        page("second", "posts", 1),
        page("first", "posts", 0),
        page("draft", "posts", 2, { published: false }),
        page("about", null, 1),
      ],
    };
    store.activeId = "posts";
    const list = await fixture(html`<homage-page-list></homage-page-list>`);
    await list.updateComplete;
    const links = [...list.shadowRoot.querySelectorAll("li a")];
    expect(links.map((a) => a.textContent)).to.deep.equal(["first", "second"]);
    expect(links[0].getAttribute("href")).to.equal("first");
    expect(
      list.shadowRoot.querySelector("time").getAttribute("datetime"),
    ).to.equal("2025-01-14");
    expect(list.empty).to.be.false;
  });
});

describe("photo wall", () => {
  const photo = (width, height) =>
    `data:image/svg+xml,${encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"/>`,
    )}`;
  const page = (id, parent, order, metadata = {}) => ({
    id,
    parent,
    order,
    indent: parent ? 1 : 0,
    title: id,
    slug: id,
    location: `pages/${id}/index.html`,
    description: `About ${id}`,
    metadata: { published: true, ...metadata },
  });
  const items = () => [
    page("home", null, 0),
    page("soups", null, 1),
    page("pho", "soups", 1, { image: photo(200, 300) }),
    page("borscht", "soups", 0, { image: photo(300, 200) }),
    page("stock", "soups", 2),
    page("draft", "soups", 3, { published: false, image: photo(1, 1) }),
    page("cakes", null, 2),
    page("pavlova", "cakes", 0, { image: photo(400, 200) }),
    page("about", null, 3),
  ];
  const titles = (id) => photoWallPages(items(), id).items.map((i) => i.title);

  afterEach(() => {
    store.manifest = null;
    store.activeId = null;
  });

  it("shows every photo on the front page, sections taking turns", () => {
    expect(titles("home")).to.deep.equal(["borscht", "pavlova", "pho"]);
  });

  it("shows a section's published pages in order, photo or not", () => {
    expect(titles("soups")).to.deep.equal(["borscht", "pho", "stock"]);
  });

  it("ends a page with the rest of its section", () => {
    const { items: rest, section } = photoWallPages(items(), "pho");
    expect(rest.map((i) => i.title)).to.deep.equal(["borscht", "stock"]);
    expect(section).to.equal("soups");
  });

  it("shows nothing on a plain top level page or an unknown one", () => {
    expect(titles("about")).to.deep.equal([]);
    expect(titles("nope")).to.deep.equal([]);
  });

  const site = (id) => {
    store.manifest = {
      id: "test",
      title: "Test",
      metadata: { site: {}, theme: {} },
      items: items(),
    };
    store.activeId = id;
  };

  it("draws the wall with links named by title and full rows", async () => {
    site("soups");
    const wrap = await fixture(
      html`<div style="width:900px">
        <photo-wall-list label="Pages in this section"></photo-wall-list>
      </div>`,
    );
    const list = wrap.querySelector("photo-wall-list");
    await waitUntil(() => Object.keys(list._ratios).length === 2);
    await list.updateComplete;
    const links = [...list.shadowRoot.querySelectorAll("a")];
    expect(links.map((a) => a.getAttribute("href"))).to.deep.equal([
      "borscht",
      "pho",
      "stock",
    ]);
    expect(links[2].querySelector("img")).to.equal(null);
    expect(links[2].textContent).to.include("About stock");
    const { top, right } = list.shadowRoot
      .querySelector("ul")
      .getBoundingClientRect();
    const ends = new Map();
    list.shadowRoot.querySelectorAll("li").forEach((li) => {
      const box = li.getBoundingClientRect();
      ends.set(Math.round(box.top - top), box.right);
    });
    ends.forEach((end) => expect(end).to.be.closeTo(right, 1));
  });

  it("sets a wide photo edge to edge and a squarer one beside the title", async () => {
    site("pavlova");
    const element = await make("photo-wall-theme");
    await waitUntil(() => element.shape === "wide");
    site("pho");
    await waitUntil(() => element.shape === "side");
    await element.updateComplete;
    expect(element.shadowRoot.querySelector(".hero img").alt).to.equal("pho");
    site("about");
    await waitUntil(() => element.shape === "none");
    await element.updateComplete;
    expect(element.shadowRoot.querySelector(".hero")).to.equal(null);
  });

  it("lets the photo be changed in place and draws the pick before it is saved", async () => {
    site("pavlova");
    const element = await make("photo-wall-theme");
    await waitUntil(() => element.shadowRoot.querySelector(".photo-field"));
    const field = element.shadowRoot.querySelector(".photo-field");
    expect(field.address).to.equal("page:image:pavlova");
    const picked = photo(120, 90);
    field.dispatchEvent(
      new CustomEvent("haxcms-in-place-draft", {
        bubbles: true,
        composed: true,
        detail: { address: field.address, value: picked },
      }),
    );
    await element.updateComplete;
    expect(field.querySelector("img").getAttribute("src")).to.equal(picked);
  });

  it("opens the full photo from its button", async () => {
    site("pavlova");
    const element = await make("photo-wall-theme");
    await waitUntil(() => element.shadowRoot.querySelector(".full"));
    let detail;
    element.addEventListener("simple-modal-show", (e) => {
      detail = e.detail;
    });
    element.shadowRoot.querySelector(".full").click();
    await waitUntil(() => detail);
    expect(detail.title).to.equal("pavlova");
    expect(detail.elements.content.alt).to.equal("pavlova");
  });
});

describe("what the new layouts show", () => {
  const page = (id, parent, order, metadata = {}, extra = {}) => ({
    id,
    parent,
    order,
    slug: id,
    title: id,
    description: "",
    metadata,
    ...extra,
  });
  const site = [
    page("home", null, 0),
    page("news", null, 1),
    page("old", "news", 0, { created: 1 * 86400 }),
    page("new", "news", 1, { created: 3 * 86400 }),
    page("arts", null, 2),
    page("film", "arts", 0, { created: 2 * 86400 }),
    page("about", null, 3),
  ];
  const ids = (items) => items.map((item) => item.id);

  it("Front Page leads with the newest story and never repeats it", () => {
    const { lead, sections } = frontPageStories(site, "home");
    expect(lead.id).to.equal("new");
    expect(
      sections.map(({ page: p, stories }) => [p.id, ids(stories)]),
    ).to.deep.equal([
      ["news", ["old"]],
      ["arts", ["film"]],
    ]);
    expect(frontPageStories(site, "news").lead.id).to.equal("new");
    expect(frontPageStories(site, "about").lead).to.equal(null);
    expect(frontPageStories([], "home").lead).to.equal(null);
  });

  it("Front Page keeps outline order for pages made on the same day", () => {
    const day = 5 * 86400;
    const fresh = site.map((item) => ({
      ...item,
      // written in the reverse of the order they are meant to be read
      metadata: { created: day + 50 - item.order },
    }));
    const { lead, sections } = frontPageStories(fresh, "home");
    expect(lead.id).to.equal("old");
    expect(ids(sections[0].stories)).to.deep.equal(["new"]);
  });

  it("Start Page groups tiles by section and filters every word", () => {
    const groups = boardGroups(site, "home");
    expect(ids(groups.map((g) => g.page))).to.deep.equal(["news", "arts"]);
    expect(ids(boardGroups(site, "arts")[0].tiles)).to.deep.equal(["film"]);
    expect(boardGroups(site, "about")).to.deep.equal([]);
    // a group's name finds its tiles; every word has to match
    expect(ids(filterBoard(groups, "NEWS old")[0].tiles)).to.deep.equal([
      "old",
    ]);
    expect(filterBoard(groups, "zzz")).to.deep.equal([]);
    expect(filterBoard(groups, "  ").length).to.equal(2);
  });

  it("Stage finds the slides on each side", () => {
    const news = slidesAround(site, "news");
    expect([news.left.id, news.right.id, news.down.id]).to.deep.equal([
      "home",
      "arts",
      "old",
    ]);
    expect(news.up).to.equal(null);
    expect([news.at, news.of]).to.deep.equal([2, 4]);
    expect(slidesAround(site, "old").up.id).to.equal("news");
    expect(slidesAround(site, "nope").of).to.equal(0);
  });

  it("Garden reads links to this site's pages and no others", () => {
    const base = "https://example.com/garden/";
    const html = `<a href="news">1</a><a href="./film/">2</a>
      <a href="https://example.com/garden/old#part">3</a>
      <a href="https://other.example/garden/arts">4</a>
      <a href="javascript:alert(1)">5</a><a href="http://[">6</a>
      <a href="missing">7</a><a href="news">8</a>`;
    expect(linksIn(html, site, base)).to.deep.equal(["news", "film", "old"]);
  });

  it("Garden lists both directions and leaves out a page's own links", () => {
    const links = new Map([
      ["news", ["news", "film"]],
      ["film", ["old"]],
      ["about", ["news"]],
    ]);
    expect(neighborsOf(links, "news")).to.deep.equal({
      to: ["film"],
      from: ["about"],
    });
  });
});

describe("page images with a recorded size", () => {
  const small = "files/haxcms-managed/simple-img/a-e997466c.jpg";
  const item = (image, imageInfo) => ({ metadata: { image, imageInfo } });
  const info = { image: "files/a.jpg", width: 3000, height: 1500, small };

  it("uses the small copy and the size", () => {
    expect(pageImage(item("files/a.jpg", info))).to.deep.equal({
      image: "files/a.jpg",
      src: small,
      ratio: 2,
    });
  });

  it("ignores a record of another image, a bad size and a copy from elsewhere", () => {
    const plain = { image: "files/b.jpg", src: "files/b.jpg", ratio: 0 };
    expect(pageImage(item("files/b.jpg", info))).to.deep.equal(plain);
    expect(pageImage(item("files/b.jpg"))).to.deep.equal(plain);
    expect(
      pageImage(item("files/a.jpg", { ...info, width: 0 })).ratio,
    ).to.equal(0);
    [
      "https://example.com/x.jpg",
      "files/haxcms-managed/simple-img/../../x.jpg",
      "javascript:alert(1)",
      undefined,
    ].forEach((elsewhere) => {
      expect(
        pageImage(item("files/a.jpg", { ...info, small: elsewhere })).src,
      ).to.equal("files/a.jpg");
    });
    expect(pageImage({ metadata: {} })).to.equal(null);
    expect(pageImage(undefined)).to.equal(null);
  });

  it("falls back to the image when the copy isn't there, once", () => {
    const img = document.createElement("img");
    img.setAttribute("src", small);
    showWholeImage({ target: img }, "files/a.jpg");
    expect(img.getAttribute("src")).to.equal("files/a.jpg");
    showWholeImage({ target: img }, "files/a.jpg");
    expect(img.getAttribute("src")).to.equal("files/a.jpg");
  });

  it("lays the wall out before any photo has loaded", async () => {
    store.manifest = {
      items: [
        {
          id: "s",
          slug: "s",
          title: "S",
          parent: null,
          order: 0,
          metadata: {},
        },
        ...[2, 1, 0.5].map((ratio, order) => ({
          id: `p${order}`,
          slug: `p${order}`,
          title: `P${order}`,
          parent: "s",
          order,
          // no such files: nothing ever loads here
          metadata: {
            image: `files/none-${order}.jpg`,
            imageInfo: {
              image: `files/none-${order}.jpg`,
              width: 1000 * ratio,
              height: 1000,
            },
          },
        })),
      ],
    };
    store.activeId = "s";
    const wrap = await fixture(
      html`<div style="width:900px"><photo-wall-list></photo-wall-list></div>`,
    );
    const list = wrap.firstElementChild;
    await waitUntil(() => list._sizes.length === 3, "never laid out");
    const [wide, square, tall] = list._sizes;
    expect(wide.width / wide.height).to.be.closeTo(2, 0.05);
    expect(square.width / square.height).to.be.closeTo(1, 0.05);
    expect(tall.width / tall.height).to.be.closeTo(0.5, 0.05);
    store.manifest = null;
    store.activeId = null;
  });
});
