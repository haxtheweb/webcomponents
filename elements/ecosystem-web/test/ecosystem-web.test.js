import { html, fixture, expect, oneEvent, waitUntil } from "@open-wc/testing";
import {
  readPreference,
  clearPreference,
} from "@haxtheweb/utils/lib/user-preferences.js";
import "../ecosystem-web.js";

const BUNDLE = {
  order: ["main", "sub"],
  webs: {
    main: {
      mmd: [
        "flowchart TB",
        '  subgraph hub ["Hub"]',
        '    people(("People"))',
        "  end",
        '  subgraph pillars ["Pillars"]',
        '    open{{"Free and open"}}',
        "  end",
        '  subgraph parts ["Parts"]',
        '    cms["HAXcms"]',
        "  end",
        "  people ==>|hold| open",
        "  cms -->|keeps| open",
        "  %%@ group hub tier=0",
        "  %%@ group pillars tier=1",
        "  %%@ group parts tier=2",
        "  %%@ node cms icon=hax:hax2022 color=beaverBlue web=sub",
      ].join("\n"),
      json: {
        nodes: {
          cms: {
            desc: "The content system.",
            year: 2019,
            yearNote: "HAXcms ships",
            links: { repo: "https://github.com/haxtheweb/haxcms-nodejs" },
          },
          open: { year: 2018, yearNote: "The pillars" },
          people: { always: true },
        },
        tours: [
          {
            id: "everyone",
            label: "Everyone",
            scenes: [
              { caption: "People first.", nodes: ["people"] },
              { caption: "Then the pillar.", nodes: ["open"] },
            ],
          },
        ],
      },
    },
    sub: {
      mmd: [
        "flowchart TB",
        '  subgraph hub ["HAXcms"]',
        '    cms["cms"]',
        "  end",
        '  subgraph inside ["Inside"]',
        '    outline["Outline"]',
        "  end",
        "  cms -->|has| outline",
        "  %%@ group hub tier=0",
        "  %%@ node cms portal",
      ].join("\n"),
      json: { meta: { name: "HAXcms", parent: "main" }, nodes: {} },
    },
  },
  slugs: {
    "web:main": "ecosystem",
    "web:sub": "haxcms",
    "tile:main:cms": "ecosystem/haxcms",
    "tour:main:everyone": "tours/everyone",
  },
  layers: {
    fresh: { main: { cms: new Date().toISOString().slice(0, 10) } },
    released: { main: { cms: "2020-01-01" } },
  },
  icons: {
    "hax:hax2022": {
      vb: "0 0 24 24",
      d: '<path d="M2 2h20v20H2z" onclick="alert(1)"/><script>alert(1)</script>',
    },
  },
};

describe("ecosystem-web", () => {
  let element;
  beforeEach(async () => {
    element = await fixture(html`<ecosystem-web></ecosystem-web>`);
    element.loadBundle(BUNDLE);
    await element.updateComplete;
  });

  it("draws one tile per node and one path per connection", () => {
    expect(element.shadowRoot.querySelectorAll(".node").length).to.equal(3);
    expect(element.shadowRoot.querySelectorAll(".edge").length).to.equal(2);
  });

  it("selects a tile from its attribute and shows its details", async () => {
    element.node = "cms";
    await element.updateComplete;
    const rail = element.shadowRoot.querySelector(".rail");
    expect(rail.textContent).to.contain("The content system.");
    expect(element.shadowRoot.querySelector(".node.sel")).to.exist;
  });

  it("reports the page path for a selected tile", async () => {
    setTimeout(() => {
      element.node = "cms";
    });
    const ev = await oneEvent(element, "ecosystem-web-changed");
    expect(ev.detail.path).to.equal("/ecosystem/haxcms");
  });

  it("opens a sub-web and offers the way back", async () => {
    element.openWeb("sub");
    // the old web fades out before the new one opens
    await new Promise((r) => setTimeout(r, 250));
    await element.updateComplete;
    expect(element.web).to.equal("sub");
    expect(element.shadowRoot.querySelector("h2").textContent).to.equal(
      "HAXcms",
    );
    expect(element.shadowRoot.querySelector(".rail").textContent).to.contain(
      "Back to the",
    );
  });

  // WCAG 2.4.3: hax.cloud's web was 161 Tab stops
  describe("the keyboard in the drawing", () => {
    const stops = () => [
      ...element.renderRoot.querySelectorAll('.nodes .node[tabindex="0"]'),
    ];
    const press = async (key) => {
      element.renderRoot.activeElement.dispatchEvent(
        new KeyboardEvent("keydown", { key, bubbles: true, composed: true }),
      );
      await element.updateComplete;
    };

    it("is one Tab stop, on the hub", () => {
      expect(stops().map((n) => n.dataset.id)).to.deep.equal(["people"]);
    });

    it("goes to every tile by arrow keys, and Tab stays on the last one", async () => {
      stops()[0].focus();
      const seen = new Set(["people"]);
      const keys = ["ArrowRight", "ArrowDown", "ArrowLeft", "ArrowUp"];
      for (let i = 0; i < 24; i++) {
        await press(keys[(i * 7 + (i >> 2)) % 4]);
        const at = element.renderRoot.activeElement;
        seen.add(at.dataset.id);
        expect(stops()).to.deep.equal([at]);
      }
      expect(seen.size).to.equal(3);
      await press("Home");
      expect(element.renderRoot.activeElement.dataset.id).to.equal("people");
      await press("Enter");
      expect(element.node).to.equal("people");
    });

    it("keeps to the tiles a tour shows, and steps no tour", async () => {
      element.pickTour("everyone");
      element.playing = false;
      element.step = 0;
      await element.updateComplete;
      expect(stops().map((n) => n.dataset.id)).to.deep.equal(["people"]);
      stops()[0].focus();
      await press("ArrowRight");
      expect(element.step).to.equal(0);
      expect(element.renderRoot.activeElement.dataset.id).to.equal("people");
    });
  });

  it("hides tiles a tour step has not reached", async () => {
    element.pickTour("everyone");
    element.goStep(0);
    await element.updateComplete;
    const off = element.shadowRoot.querySelectorAll(".node.off");
    expect(off.length).to.equal(2);
    expect(element.pathFor("main", "", "everyone", 0)).to.equal(
      "/tours/everyone/step-1",
    );
  });

  it("keeps the tours behind one button that names the tour picked", async () => {
    const r = element.shadowRoot;
    const btn = r.querySelector('button[aria-controls="tourlist"]');
    expect(btn.getAttribute("aria-expanded")).to.equal("false");
    expect(r.querySelector("#tourlist").hidden).to.be.true;
    btn.click();
    await element.updateComplete;
    expect(btn.getAttribute("aria-expanded")).to.equal("true");
    expect(r.querySelector("#tourlist").hidden).to.be.false;
    element.pickTour("everyone");
    await element.updateComplete;
    expect(btn.textContent.replace(/\s+/g, " ").trim()).to.equal(
      "Tour: Everyone",
    );
  });

  it("puts the details beside the drawing or below it, remembered", async () => {
    const r = element.shadowRoot;
    const pick = r.querySelector(".layoutpick");
    const [side, below] = pick.querySelectorAll("button");
    expect(side.getAttribute("aria-pressed")).to.equal("true");
    below.click();
    await element.updateComplete;
    expect(element.getAttribute("data-layout")).to.equal("below");
    expect(below.getAttribute("aria-pressed")).to.equal("true");
    expect(readPreference("ecosystem-web.layout")).to.equal("below");
    side.click();
    await element.updateComplete;
    expect(element.getAttribute("data-layout")).to.equal("side");
    clearPreference("ecosystem-web.layout");
  });

  it("offers the same web as lists", async () => {
    element.listView = true;
    await element.updateComplete;
    expect(element.shadowRoot.querySelectorAll(".list button").length).to.equal(
      3,
    );
  });

  it("draws tile glyphs inline from the bundle, without markup it does not know", () => {
    const gl = element.shadowRoot.querySelector(".node .gl");
    expect(gl).to.exist;
    expect(gl.querySelector("path").getAttribute("d")).to.equal(
      "M2 2h20v20H2z",
    );
    expect(gl.querySelector("path").hasAttribute("onclick")).to.be.false;
    expect(element.shadowRoot.querySelector("script")).to.equal(null);
    expect(element.shadowRoot.querySelector("foreignObject")).to.equal(null);
  });

  it("moves the camera without re-rendering and lifts a selected tile's connections", async () => {
    const net = element.shadowRoot.querySelector("svg.net");
    expect(net.getAttribute("viewBox")).to.match(
      /^-?[\d.]+ -?[\d.]+ [\d.]+ [\d.]+$/,
    );
    element.select("cms");
    await element.updateComplete;
    expect(net.classList.contains("focus")).to.be.true;
    const lifted = element.shadowRoot.querySelectorAll(".lift .edge");
    expect(lifted.length).to.equal(1);
    expect(lifted[0].getAttribute("pathLength")).to.equal("1");
    // the lifted copies are for sight only: the real tiles stay the buttons
    expect(
      element.shadowRoot.querySelector(".lift").getAttribute("aria-hidden"),
    ).to.equal("true");
    expect(
      element.shadowRoot.querySelectorAll(".lift [role=button]").length,
    ).to.equal(0);
  });

  it("draws tile art from a web's own images", async () => {
    const b = JSON.parse(JSON.stringify(BUNDLE));
    b.webs.main.mmd += "\n  %%@ node open image=pic";
    b.webs.main.json.images = { pic: "data:image/png;base64,AAAA" };
    element.loadBundle(b);
    await element.updateComplete;
    const img = element.shadowRoot.querySelector(".node image");
    expect(img.getAttribute("href")).to.equal("data:image/png;base64,AAAA");
  });

  it("reads the web through a lens, with a key and a note per tile", async () => {
    const r = element.shadowRoot;
    r.querySelector('[aria-controls="layers"]').click();
    await element.updateComplete;
    const lensBtn = [...r.querySelectorAll("#layers button")].find(
      (b) => b.textContent.trim() === "Freshness",
    );
    lensBtn.click();
    await element.updateComplete;
    expect(element.lens).to.equal("fresh");
    expect(r.querySelector("svg.net.lensing")).to.exist;
    expect(r.querySelector('.node.lens-a[aria-label^="HAXcms"]')).to.exist;
    // main changed long after the last release: a release is due
    expect(r.querySelector(".node.lens-a .lbadge .due")).to.exist;
    expect(r.querySelectorAll(".node.lens-na").length).to.equal(2);
    expect(r.querySelector(".lenskey").textContent).to.contain(
      "Changed in the last 90 days",
    );
    element.node = "cms";
    await element.updateComplete;
    expect(r.querySelector(".lensnote").textContent).to.contain(
      "Main has changed since the last release.",
    );
  });

  it("hides a kind of connection", async () => {
    element.toggleLayer("pillar");
    await element.updateComplete;
    expect(element.shadowRoot.querySelector("svg.net.hide-pillar")).to.exist;
  });

  it("searches the web as a combobox and selects what it finds", async () => {
    const r = element.shadowRoot;
    r.querySelector('[aria-controls="search"]').click();
    await element.updateComplete;
    const q = r.querySelector("#q");
    q.value = "haxc";
    q.dispatchEvent(new Event("input"));
    await element.updateComplete;
    expect(q.getAttribute("aria-expanded")).to.equal("true");
    const opts = r.querySelectorAll('#qres [role="option"]');
    expect(opts.length).to.equal(1);
    expect(q.getAttribute("aria-activedescendant")).to.equal("qo-cms");
    expect(r.querySelector("svg.net.searching .node.match")).to.exist;
    q.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter" }));
    await element.updateComplete;
    expect(element.node).to.equal("cms");
    expect(r.querySelector("svg.net.searching")).to.equal(null);
  });

  it("keeps search inside the web when a site wraps it", async () => {
    element.siteNav = true;
    await element.updateComplete;
    const btn = element.shadowRoot.querySelector('[aria-controls="search"]');
    expect(btn).to.exist;
    expect(btn.querySelector("simple-icon-lite")).to.exist;
    btn.click();
    await element.updateComplete;
    expect(element.shadowRoot.querySelector("#q")).to.exist;
  });

  it("lists the webs to jump between, sub-webs first", async () => {
    const r = element.shadowRoot;
    r.querySelector('[aria-controls="weblist"]').click();
    await element.updateComplete;
    // the ecosystem web shows the tree alone; it already lists every web
    const secs = r.querySelectorAll("#weblist .websec");
    expect(secs.length).to.equal(1);
    const all = [...secs[0].querySelectorAll("button.webjump")];
    expect(all.map((b) => b.textContent.trim())).to.deep.equal([
      "Ecosystem web",
      "HAXcms",
    ]);
    expect(all[0].getAttribute("aria-current")).to.equal("page");
    await expect(element).shadowDom.to.be.accessible();
    all[1].click();
    await waitUntil(() => element.web === "sub", "the sub-web opens");
    await element.updateComplete;
    expect(r.querySelector("#weblist").hidden).to.be.true;
  });

  it("grows the web over time and records finishing it", async () => {
    element.pickTour("_time");
    await element.updateComplete;
    const chip = [
      ...element.shadowRoot.querySelectorAll("#tourlist button"),
    ].find((b) => b.textContent.trim() === "Over time");
    expect(chip.getAttribute("aria-pressed")).to.equal("true");
    element.goStep(0);
    await element.updateComplete;
    // 2018 brings the pillar, with the hub that is always shown
    expect(element.shadowRoot.querySelectorAll(".node.off").length).to.equal(1);
    expect(element.shadowRoot.querySelector(".cap").textContent).to.contain(
      "2018",
    );
    setTimeout(() => element.goStep(9));
    const ev = await oneEvent(element, "user-engagement");
    expect(ev.detail.activityDisplay).to.equal("experienced");
    expect(ev.detail.objectName).to.equal("Ecosystem web: Over time");
    expect(ev.detail.resultCompletion).to.be.true;
  });

  it("shows the web's source to authors in the HAX editor", async () => {
    expect(element.shadowRoot.querySelector(".author")).to.equal(null);
    element.haxeditModeChanged(true);
    await element.updateComplete;
    const box = element.shadowRoot.querySelector(".author textarea");
    expect(box.value).to.contain("flowchart TB");
    expect(box.getAttribute("aria-label")).to.equal("hax-ecosystem.mmd");
  });

  it("passes the a11y audit with the strips open", async () => {
    element._toggle("layers");
    element.setLens("evidence");
    await element.updateComplete;
    await expect(element).shadowDom.to.be.accessible();
    element._toggle("search");
    element._q = "o";
    await element.updateComplete;
    await expect(element).shadowDom.to.be.accessible();
  });

  it("passes the a11y audit", async () => {
    await expect(element).shadowDom.to.be.accessible();
  });
});

describe("ecosystem-web full screen inside a shadow root", () => {
  let host;
  let web;
  let exits;

  beforeEach(async () => {
    // ecosystem-theme renders the web inside its own shadow root
    host = await fixture(html`<div></div>`);
    host.attachShadow({ mode: "open" });
    web = globalThis.document.createElement("ecosystem-web");
    host.shadowRoot.appendChild(web);
    web.loadBundle(BUNDLE);
    await web.updateComplete;
    web.requestFullscreen = () => Promise.resolve();
    exits = 0;
    Object.defineProperty(globalThis.document, "exitFullscreen", {
      value: () => {
        exits += 1;
        return Promise.resolve();
      },
      configurable: true,
      writable: true,
    });
    // the browser retargets document.fullscreenElement to the shadow host
    Object.defineProperty(globalThis.document, "fullscreenElement", {
      get: () => host,
      configurable: true,
    });
  });

  afterEach(() => {
    delete globalThis.document.exitFullscreen;
    delete globalThis.document.fullscreenElement;
    delete host.shadowRoot.fullscreenElement;
  });

  it("leaves full screen from the exit button when nested", async () => {
    Object.defineProperty(host.shadowRoot, "fullscreenElement", {
      get: () => web,
      configurable: true,
    });
    web.present(true);
    web.present(false);
    expect(exits).to.equal(1);
    expect(web.hasAttribute("data-presenting")).to.be.false;
  });

  it("leaves another element's full screen alone", async () => {
    Object.defineProperty(host.shadowRoot, "fullscreenElement", {
      get: () => null,
      configurable: true,
    });
    web.present(true);
    web.present(false);
    expect(exits).to.equal(0);
  });
});
