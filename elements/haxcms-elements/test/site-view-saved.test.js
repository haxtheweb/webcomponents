import { fixture, expect, html, waitUntil } from "@open-wc/testing";
import "../lib/ui-components/magic/site-view.js";
import { SITE_API_STATE_KEY } from "../lib/core/utils/site-api-auth-fetch.js";
import { sitePluginsApi } from "../lib/core/utils/haxcms-site-plugins-api.js";

// site-view with a saved view (haxtheweb/issues#2958): the views plugin
// answers what it shows, a static copy reads the file beside its pages, and
// a view that is gone shows visitors nothing.

const UUID = "aaaaaaaa-0000-4000-8000-000000000001";
const results = (view = {}, records = null) => ({
  view: {
    uuid: UUID,
    title: "Field trips",
    description: "",
    display: "list",
    search: false,
    limit: 25,
    ...view,
  },
  fields: [
    { name: "title", title: "Title", type: "text" },
    { name: "tags", title: "Tags", type: "tags" },
    { name: "updated", title: "Updated", type: "date" },
    { name: "slug", title: "Link", type: "link" },
  ],
  total: 2,
  records: records || [
    {
      id: "a",
      title: "Caves",
      tags: ["Science"],
      updated: "2026-01-02T12:00:00.000Z",
      slug: "caves",
    },
    {
      id: "b",
      title: "Glaciers",
      tags: ["Ice"],
      updated: "2026-01-03T12:00:00.000Z",
      slug: "glaciers",
    },
  ],
});

describe("site-view with a saved view", () => {
  const realFetch = globalThis.fetch;
  const realCall = sitePluginsApi().callPluginOperation;
  const realState = globalThis[SITE_API_STATE_KEY];
  let asked;
  let answers;
  beforeEach(() => {
    asked = [];
    answers = {};
    globalThis.fetch = async (url, init) => {
      const at = String(url);
      if (!at.includes("plugins/views/") && !at.includes("views-")) {
        return realFetch(url, init);
      }
      asked.push(at);
      const key = Object.keys(answers).find((k) => at.includes(k));
      return key
        ? new Response(JSON.stringify(answers[key]), { status: 200 })
        : new Response("Not found", { status: 404 });
    };
  });
  afterEach(() => {
    globalThis.fetch = realFetch;
    sitePluginsApi().callPluginOperation = realCall;
    globalThis[SITE_API_STATE_KEY] = realState;
  });
  const settled = async (el) => {
    await waitUntil(() => asked.length && !el.loading);
    await el.updateComplete;
  };
  const text = (el) => el.shadowRoot.textContent.replace(/\s+/g, " ").trim();

  it("draws what the plugin answers, the way the view says", async () => {
    answers["/results"] = results();
    const el = await fixture(html`<site-view view="${UUID}"></site-view>`);
    await waitUntil(() => el.shadowRoot.querySelector(".result-list"));
    expect(asked).to.have.length(1);
    expect(asked[0]).to.contain(`/v1/plugins/views/views/${UUID}/results`);
    const links = [...el.shadowRoot.querySelectorAll("a")].map((a) =>
      a.getAttribute("href"),
    );
    expect(links).to.deep.equal(["caves", "glaciers"]);
    await expect(el).to.be.accessible();
  });

  it("writes dates the way people do in a table, with no link column", async () => {
    answers["/results"] = results({ display: "table" });
    const el = await fixture(
      html`<site-view lang="en" view="${UUID}"></site-view>`,
    );
    await waitUntil(() => el.shadowRoot.querySelector("tbody tr"));
    expect(text(el)).to.contain("Jan 2, 2026");
    expect(el.shadowRoot.querySelectorAll("thead th")).to.have.length(3);
  });

  it("reads the file beside the pages when there is no server, and searches it", async () => {
    answers[`views-${UUID}.json`] = results({ search: true, limit: 1 });
    const el = await fixture(html`<site-view view="${UUID}"></site-view>`);
    await waitUntil(() => el.shadowRoot.querySelector(".result-list"));
    expect(text(el)).to.contain("Caves").and.not.contain("Glaciers");
    expect(text(el)).to.contain("2 results");
    el.shadowRoot
      .querySelector("simple-fields-field")
      .dispatchEvent(
        new CustomEvent("value-changed", { detail: { value: "ICE gla" } }),
      );
    await waitUntil(() => text(el).includes("1 result"));
    expect(text(el)).to.contain("Glaciers").and.not.contain("Caves");
    await expect(el).to.be.accessible();
  });

  it("asks a published copy for its file only, unless a server is behind it", async () => {
    const was = [globalThis.HAXCMSContext, globalThis.HAXCMSSiteApi];
    answers[`views-${UUID}.json`] = results();
    answers["/results"] = results();
    globalThis.HAXCMSContext = "published";
    globalThis.HAXCMSSiteApi = undefined;
    const el = await fixture(html`<site-view view="${UUID}"></site-view>`);
    await waitUntil(() => el.shadowRoot.querySelector(".result-list"));
    expect(asked).to.have.length(1);
    expect(asked[0]).to.contain(`views-${UUID}.json`);
    asked.length = 0;
    globalThis.HAXCMSSiteApi = true;
    const live = await fixture(html`<site-view view="${UUID}"></site-view>`);
    await waitUntil(() => live.shadowRoot.querySelector(".result-list"));
    expect(asked).to.have.length(1);
    expect(asked[0]).to.contain("/results");
    [globalThis.HAXCMSContext, globalThis.HAXCMSSiteApi] = was;
  });

  it("sends the words to the server when there is one", async () => {
    answers["/results"] = results({ search: true });
    const el = await fixture(html`<site-view view="${UUID}"></site-view>`);
    await waitUntil(() => el.shadowRoot.querySelector("simple-fields-field"));
    el.shadowRoot
      .querySelector("simple-fields-field")
      .dispatchEvent(
        new CustomEvent("value-changed", { detail: { value: "a & b" } }),
      );
    await waitUntil(() => asked.length === 2);
    expect(asked[1]).to.contain("results?q=a+%26+b");
  });

  it("shows visitors nothing when the view is gone, and asks nobody why", async () => {
    let why = 0;
    sitePluginsApi().callPluginOperation = async () => {
      why++;
      return { status: 200, data: { reason: "deleted" } };
    };
    globalThis[SITE_API_STATE_KEY] = undefined;
    const el = await fixture(html`<site-view view="${UUID}"></site-view>`);
    await settled(el);
    expect(text(el)).to.equal("");
    expect(why).to.equal(0);
  });

  it("tells someone signed in which plugin to turn on", async () => {
    globalThis[SITE_API_STATE_KEY] = { auth: { jwt: "t" } };
    const said = [
      { reason: "plugin", plugin: { id: "feed-remix", title: "Feed remix" } },
      { reason: "deleted" },
      null,
    ];
    const words = [
      "Feed remix plugin, which is off",
      "deleted",
      "Views plugin",
    ];
    for (let i = 0; i < said.length; i++) {
      sitePluginsApi().callPluginOperation = async () => ({
        status: said[i] ? 200 : 404,
        data: said[i],
      });
      const el = await fixture(html`<site-view view="${UUID}"></site-view>`);
      await waitUntil(() => el.shadowRoot.querySelector(".note"));
      expect(text(el)).to.contain(words[i]);
      await expect(el).to.be.accessible();
    }
  });

  it("asks nothing for something that is no view", async () => {
    globalThis[SITE_API_STATE_KEY] = undefined;
    const el = await fixture(
      html`<site-view view="../../../secrets"></site-view>`,
    );
    await waitUntil(() => el.__request > 0);
    await el.updateComplete;
    expect(asked).to.deep.equal([]);
    expect(text(el)).to.equal("");
  });

  it("says that visitors don't see a private view, and says it of no other", async () => {
    const secret = results();
    secret.view.private = true;
    const el = await fixture(
      html`<site-view .preview="${secret}"></site-view>`,
    );
    const note = el.shadowRoot.querySelector(".note.private");
    expect(note.textContent).to.contain(
      "Only people who can edit this site see this.",
    );
    expect(text(el)).to.contain("Glaciers");
    await expect(el).to.be.accessible();
    el.preview = results();
    await el.updateComplete;
    expect(el.shadowRoot.querySelector(".note")).to.equal(null);
  });

  it("keeps only the view's id in the page", async () => {
    answers["/results"] = results();
    const el = await fixture(html`<site-view view="${UUID}"></site-view>`);
    await waitUntil(() => el.shadowRoot.querySelector(".result-list"));
    const node = globalThis.document.createElement("site-view");
    node.setAttribute("view", UUID);
    expect(el.haxPreProcessNodeToContent(node).innerHTML).to.equal("");
  });

  it("offers the site's views in its settings, keeping one that is gone", async () => {
    sitePluginsApi().callPluginOperation = async () => ({
      status: 200,
      data: { views: [{ uuid: "u1", title: "Recent pages" }] },
    });
    const el = await fixture(html`<site-view view="${UUID}"></site-view>`);
    const props = () => ({
      settings: { configure: [{ property: "view", options: {} }] },
    });
    el.haxsetupActiveElementForm(props());
    await waitUntil(() => el.__views && el.__views.length);
    const filled = props();
    el.haxsetupActiveElementForm(filled);
    expect(Object.keys(filled.settings.configure[0].options)).to.deep.equal([
      "",
      "u1",
      UUID,
    ]);
  });

  it("draws results it is handed without asking for any", async () => {
    const el = await fixture(
      html`<site-view .preview="${results()}"></site-view>`,
    );
    expect(text(el)).to.contain("Glaciers");
    expect(asked).to.deep.equal([]);
  });

  const pick = (el, at, value) =>
    el.shadowRoot
      .querySelectorAll(".filters simple-fields-field")
      [at].dispatchEvent(
        new CustomEvent("value-changed", { detail: { value } }),
      );

  it("lets visitors filter by what the view offers, and asks the server", async () => {
    answers["/results"] = {
      ...results(),
      choices: [
        { name: "tags", title: "Tags", values: [{ value: "Ice", count: 1 }] },
      ],
    };
    const el = await fixture(html`<site-view view="${UUID}"></site-view>`);
    await settled(el);
    pick(el, 0, "Ice");
    await waitUntil(() => asked.length === 2);
    const query = new URL(asked[1], globalThis.location.href).searchParams;
    expect(JSON.parse(query.get("pick"))).to.deep.equal({ tags: "Ice" });
    await settled(el);
    pick(el, 0, "");
    await waitUntil(() => asked.length === 3);
    expect(asked[2]).to.not.contain("pick");
    await expect(el).to.be.accessible();
  });

  it("adds more records when asked, once each, and keeps its place", async () => {
    answers["offset=1"] = results({ paging: true, limit: 1 });
    answers["/results"] = {
      ...results({ paging: true, limit: 1 }),
      records: results().records.slice(0, 1),
    };
    const el = await fixture(html`<site-view view="${UUID}"></site-view>`);
    await settled(el);
    const button = el.shadowRoot.querySelector(".more");
    button.focus();
    button.click();
    await waitUntil(() => !el.shadowRoot.querySelector(".more"));
    expect(el.shadowRoot.querySelectorAll(".result-list-item")).to.have.length(
      2,
    );
    await waitUntil(() => el.shadowRoot.activeElement?.matches(".count"));
  });

  it("filters, groups and pages the file of a static copy the way the server does", async () => {
    answers[`views-${UUID}.json`] = {
      ...results({ paging: true, limit: 1, group: "tags" }),
      choices: [
        {
          name: "tags",
          title: "Tags",
          values: [
            { value: "Ice", count: 1 },
            { value: "Science", count: 1 },
          ],
        },
      ],
      groups: [
        { value: "Ice", count: 1 },
        { value: "Science", count: 1 },
      ],
    };
    const el = await fixture(html`<site-view view="${UUID}"></site-view>`);
    await settled(el);
    expect(text(el)).to.contain("Caves").and.not.contain("Glaciers");
    el.shadowRoot.querySelector(".more").click();
    await waitUntil(() => text(el).includes("Glaciers"));
    expect(el.shadowRoot.querySelector(".more")).to.equal(null);
    expect(
      [...el.shadowRoot.querySelectorAll(".group h3")].map((h) =>
        h.textContent.trim(),
      ),
    ).to.deep.equal(["Ice (1)", "Science (1)"]);
    pick(el, 0, "ice");
    await waitUntil(() => text(el).includes("1 result"));
    expect(text(el)).to.contain("Glaciers").and.not.contain("Caves");
    await expect(el).to.be.accessible();
  });

  it("follows the page it is on, live and from the file", async () => {
    const was = globalThis.HAXCMS;
    const store = { activeId: "p1" };
    globalThis.HAXCMS = { requestAvailability: () => ({ store }) };
    const moved = () =>
      globalThis.document.body.dispatchEvent(
        new CustomEvent("json-outline-schema-active-item-changed"),
      );
    answers["/results"] = results({ here: true });
    const el = await fixture(html`<site-view view="${UUID}"></site-view>`);
    await settled(el);
    expect(asked[0]).to.contain("page=p1");
    moved();
    store.activeId = "p2";
    moved();
    await waitUntil(() => asked.length === 2);
    expect(asked[1]).to.contain("page=p2");
    el.remove();

    asked.length = 0;
    answers = {
      [`views-${UUID}.json`]: {
        ...results({ here: true }),
        pages: { p1: [1], p2: [0] },
      },
    };
    const still = await fixture(html`<site-view view="${UUID}"></site-view>`);
    await waitUntil(() => text(still).includes("Caves"));
    expect(text(still)).to.not.contain("Glaciers");
    store.activeId = "p1";
    moved();
    await waitUntil(() => text(still).includes("Glaciers"));
    expect(text(still)).to.not.contain("Caves");
    store.activeId = "p9";
    moved();
    await waitUntil(() => text(still) === "No results found.");
    globalThis.HAXCMS = was;
  });

  it("draws files to download, one number, and numbers and charts of groups", async () => {
    const file = {
      id: "f",
      title: "Syllabus",
      kind: "document",
      size: 2048,
      url: "files/a%20b.pdf",
    };
    const el = await fixture(
      html`<site-view
        .preview="${{
          view: { title: "Files", display: "downloads" },
          fields: [],
          total: 1,
          records: [file],
        }}"
      ></site-view>`,
    );
    const link = el.shadowRoot.querySelector(".downloads a");
    expect(link.getAttribute("href")).to.equal("files/a%20b.pdf");
    expect(link.hasAttribute("download")).to.equal(true);
    expect(text(el)).to.contain("PDF · 2 MB");
    await expect(el).to.be.accessible();

    const count = { ...results({ display: "number" }), total: 0, records: [] };
    el.preview = count;
    await el.updateComplete;
    expect(text(el)).to.equal("Field trips 0");

    const groups = [
      { value: "2026-01", count: 1200 },
      { value: "", count: 1 },
    ];
    el.preview = {
      ...results({ display: "number", group: "updated" }),
      groups,
    };
    await el.updateComplete;
    expect(text(el)).to.equal("January 2026 1,200 Not set 1");
    await expect(el).to.be.accessible();

    el.preview = { ...results({ display: "chart", group: "updated" }), groups };
    await el.updateComplete;
    expect(
      JSON.stringify(el.shadowRoot.querySelector("lrndesign-bar").data),
    ).to.equal('[["Updated","January 2026","Not set"],["Count",1200,1]]');
    expect(text(el)).to.contain("Charting Count by Updated");
  });

  it("keeps what a static page was drawn with until the view has loaded", async () => {
    let answer;
    const waiting = new Promise((resolve) => (answer = resolve));
    globalThis.fetch = async () => {
      await waiting;
      return new Response(JSON.stringify(results()), {
        headers: { "Content-Type": "application/json" },
      });
    };
    const host = await fixture(html`<div></div>`);
    host.setHTMLUnsafe(
      `<site-view view="${UUID}"><template shadowrootmode="open"><p id="drawn">Caves, Glaciers</p></template></site-view>`,
    );
    const el = host.querySelector("site-view");
    await el.updateComplete;
    expect(el.shadowRoot.querySelector("#drawn")).to.exist;
    answer();
    await waitUntil(() => !el.shadowRoot.querySelector("#drawn"));
    expect(el.shadowRoot.textContent).to.contain("Caves");
    expect(el.shadowRoot.textContent).to.contain("Glaciers");
  });

  describe("drawn by a plugin's element", () => {
    const own = (tag, attributes = []) =>
      results({ display: "events.month", element: { tag, attributes } });
    const wasAutoload = globalThis.WCAutoload;
    // the site's registry, and an import that defines the element, or fails
    const registry = (tag, works = true) => {
      globalThis.WCAutoload = {
        requestAvailability: () => ({
          registry: {
            list: { [tag]: "./x.js" },
            loadDefinition: async () => {
              if (!works) {
                return false;
              }
              globalThis.customElements.define(
                tag,
                class extends HTMLElement {},
              );
              return {};
            },
          },
        }),
      };
    };
    afterEach(() => {
      globalThis.WCAutoload = wasAutoload;
    });

    it("loads it, hands it the results and keeps it as they change", async () => {
      registry("test-month");
      const first = own("test-month", [
        { name: "layout", value: "month" },
        { name: "onclick", value: "alert(1)" },
      ]);
      const el = await fixture(
        html`<site-view .preview="${first}"></site-view>`,
      );
      await waitUntil(() => el.shadowRoot.querySelector("test-month"));
      const drawn = el.shadowRoot.querySelector("test-month");
      expect(drawn.results).to.equal(first);
      expect(drawn.getAttribute("layout")).to.equal("month");
      expect(drawn.hasAttribute("onclick")).to.equal(false);
      const next = own("test-month");
      el.preview = next;
      await el.updateComplete;
      expect(el.shadowRoot.querySelector("test-month")).to.equal(drawn);
      expect(drawn.results).to.equal(next);
      expect(drawn.hasAttribute("layout")).to.equal(false);
      el.preview = results();
      await el.updateComplete;
      expect(el.shadowRoot.querySelector("test-month")).to.equal(null);
      expect(text(el)).to.contain("Glaciers");
    });

    it("is a list when it can't load, or the site doesn't know it", async () => {
      registry("test-broken", false);
      for (const tag of ["test-broken", "test-unknown"]) {
        const el = await fixture(
          html`<site-view .preview="${own(tag)}"></site-view>`,
        );
        await waitUntil(() => el.shadowRoot.querySelector(".result-list"));
        expect(text(el)).to.contain("Glaciers");
        expect(el.shadowRoot.querySelector(tag)).to.equal(null);
        await expect(el).to.be.accessible();
      }
    });

    it("never makes an element of a tag that is no custom element", async () => {
      const el = await fixture(
        html`<site-view .preview="${own("script")}"></site-view>`,
      );
      expect(el.shadowRoot.querySelector("script")).to.equal(null);
      expect(text(el)).to.contain("Glaciers");
    });
  });
});
