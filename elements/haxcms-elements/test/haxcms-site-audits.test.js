import { fixture, expect, html, oneEvent, waitUntil } from "@open-wc/testing";
import {
  SITE_AUDITS,
  auditAddress,
  isPublicHost,
} from "../lib/core/utils/site-audits.js";
import { sitePluginsApi } from "../lib/core/utils/haxcms-site-plugins-api.js";
import { PLUGINS_CHANGED } from "../lib/core/utils/haxcms-plugin-front-end.js";
import "../lib/core/haxcms-site-audits.js";
import "../lib/core/haxcms-seo-admin-dialog.js";

const cards = (el) => [...el.shadowRoot.querySelectorAll(".card")];
const links = (el) => [...el.shadowRoot.querySelectorAll(".card a")];

describe("site audits: the address outside tools get", () => {
  const LOCAL = "http://localhost:3000/sites/bio/";

  it("knows a public host from one only this computer or network has", () => {
    for (const host of ["example.edu", "sites.example.edu", "btopro.com"]) {
      expect(isPublicHost(host), host).to.equal(true);
    }
    for (const host of [
      "",
      "localhost",
      "127.0.0.1",
      "192.168.1.4",
      "[::1]",
      "bio.localhost",
      "mysite.ddev.local",
      "wiki.internal",
      "site.test",
    ]) {
      expect(isPublicHost(host), host).to.equal(false);
    }
  });

  // each way HAX is deployed: what is set as Domain, where it is open
  const CASES = {
    "vanity domain": ["https://example.edu", LOCAL, "https://example.edu/"],
    "domain typed without https": [
      "example.edu",
      LOCAL,
      "https://example.edu/",
    ],
    "domain with a sub-folder": [
      "https://example.edu/bio",
      LOCAL,
      "https://example.edu/bio",
    ],
    "single site, top level, no domain": [
      "",
      "https://site.example.edu/",
      "https://site.example.edu/",
    ],
    "multi-site or HAXiam, no domain": [
      "",
      "https://hax.example.edu/abc123/sites/bio/?admin=seo#top",
      "https://hax.example.edu/abc123/sites/bio/",
    ],
    "domain wins over where it is open": [
      "https://bio.example.edu",
      "https://hax.example.edu/abc123/sites/bio/",
      "https://bio.example.edu/",
    ],
  };
  Object.keys(CASES).forEach((name) => {
    it(`${name}`, () => {
      const [domain, openAt, expected] = CASES[name];
      const found = auditAddress(domain, openAt);
      expect(found.url.href).to.equal(expected);
      expect(found.guessed).to.equal(domain === "");
    });
  });

  it("has none on this computer, in Make, or for a domain that is not public", () => {
    expect(auditAddress("", LOCAL)).to.equal(null);
    expect(auditAddress("", "https://browser.hax.cloud/sites/bio/")).to.equal(
      null,
    );
    expect(auditAddress("", "https://make.hax.cloud/sites/bio/")).to.equal(
      null,
    );
    expect(auditAddress("localhost", "https://hax.example.edu/")).to.equal(
      null,
    );
  });

  it("never takes a script, a file or an address with a password in it", () => {
    for (const bad of [
      "javascript:alert(1)//example.edu",
      "data:text/html,example.edu",
      "file:///example.edu/x",
      "https://me:secret@example.edu/",
      "https://",
    ]) {
      expect(auditAddress(bad, LOCAL), bad).to.equal(null);
    }
  });

  it("puts the whole address in each tool's link, encoded", () => {
    const { url } = auditAddress("https://example.edu/a b&c=1", LOCAL);
    const by = (id) => SITE_AUDITS.find((audit) => audit.id === id).link(url);
    expect(new URL(by("pagespeed")).searchParams.get("url")).to.equal(url.href);
    expect(new URL(by("wave")).searchParams.get("url")).to.equal(url.href);
    expect(new URL(by("rich-results")).searchParams.get("url")).to.equal(
      url.href,
    );
    expect(by("ora")).to.equal("https://ora.ai/score/example.edu");
    expect(decodeURIComponent(by("schema").split("#url=")[1])).to.equal(
      url.href,
    );
  });
});

describe("haxcms-site-audits", () => {
  it("draws a card with a new tab link for every tool", async () => {
    const el = await fixture(
      html`<haxcms-site-audits
        domain="https://example.edu"
      ></haxcms-site-audits>`,
    );
    expect(cards(el).length).to.equal(SITE_AUDITS.length);
    links(el).forEach((a) => {
      expect(a.href.startsWith("https://")).to.equal(true);
      expect(a.target).to.equal("_blank");
      expect(a.rel).to.equal("noopener noreferrer");
    });
    // every link has its own name for a screen reader
    expect(new Set(links(el).map((a) => a.textContent)).size).to.equal(
      SITE_AUDITS.length,
    );
    await expect(el).shadowDom.to.be.accessible();
  });

  it("keeps cards in a row the same height, and stacks them when narrow", async () => {
    const box = await fixture(
      html`<div style="width: 1000px">
        <haxcms-site-audits domain="https://example.edu"></haxcms-site-audits>
      </div>`,
    );
    const el = box.querySelector("haxcms-site-audits");
    const rows = () => {
      const out = {};
      cards(el).forEach((card) => {
        const { top, height } = card.getBoundingClientRect();
        (out[Math.round(top)] ??= []).push(Math.round(height));
      });
      return Object.values(out);
    };
    expect(rows()[0].length).to.equal(3);
    rows().forEach((row) => expect(new Set(row).size).to.equal(1));
    box.style.width = "300px";
    await waitUntil(() => rows().every((row) => row.length === 1), "stacked");
    expect(el.scrollWidth).to.be.at.most(300);
  });

  it("says when a tool grades the whole server, not the site", async () => {
    const el = await fixture(
      html`<haxcms-site-audits
        domain="https://example.edu/bio"
      ></haxcms-site-audits>`,
    );
    const ora = el.shadowRoot.querySelector('[data-audit="ora"]');
    expect(ora.textContent).to.contain("all of example.edu");
    el.domain = "https://example.edu";
    await el.updateComplete;
    expect(ora.textContent).to.not.contain("all of example.edu");
  });

  it("says so when the address is only where the site is open", async () => {
    const el = await fixture(
      html`<haxcms-site-audits
        open-at="https://hax.example.edu/sites/bio/"
      ></haxcms-site-audits>`,
    );
    const intro = el.shadowRoot.querySelector(".intro");
    expect(intro.textContent).to.contain(el.t.guessed);
    el.domain = "https://example.edu";
    await el.updateComplete;
    expect(intro.textContent).to.not.contain(el.t.guessed);
  });

  it("offers no links for a private site or one with no public address", async () => {
    const el = await fixture(
      html`<haxcms-site-audits
        domain="https://example.edu"
        private
      ></haxcms-site-audits>`,
    );
    expect(links(el).length).to.equal(0);
    expect(el.shadowRoot.textContent).to.contain(el.t.privateTitle);
    el.private = false;
    el.domain = "";
    el.openAt = "http://localhost:3000/";
    await el.updateComplete;
    expect(links(el).length).to.equal(0);
    await expect(el).shadowDom.to.be.accessible();
    setTimeout(() => el.shadowRoot.querySelector("button").click());
    await oneEvent(el, "haxcms-audit-domain");
  });
});

describe("scores plugins add to the cards", () => {
  const URL_ = "https://example.edu/";
  const PAGESPEED = {
    plugin: "any-id",
    status: "ok",
    checkedAt: "2026-12-26T05:23:27.110Z",
    findings: [],
    summary: {
      url: URL_,
      device: "phone",
      scores: [
        { id: "performance", title: "Performance", value: 93, tone: "good" },
        { id: "best-practices", title: "x", value: 49, tone: "poor" },
        { id: "new-one", title: "Named by the plugin", value: 60, tone: "?" },
      ],
    },
  };
  const ORA = {
    status: "ok",
    checkedAt: "2026-12-24T18:06:33.102+00:00",
    summary: {
      url: URL_,
      scores: [{ id: "agent-readiness", value: 80, grade: "B", tone: "fair" }],
    },
  };
  const provider = (name, state, extra = {}) => ({
    plugin: `plugin-for-${name}`,
    title: name,
    provides: [`audit.${name}`],
    state,
    settingsEditable: true,
    ...extra,
  });
  let asked = [];
  let answer = null;
  let real;
  beforeEach(() => {
    asked = [];
    real = sitePluginsApi().insightsCheck;
    sitePluginsApi().insightsCheck = async (body) => {
      asked.push(body);
      return typeof answer === "function" ? answer(body) : answer;
    };
  });
  afterEach(() => {
    sitePluginsApi().insightsCheck = real;
  });
  const ok = (providers, results = {}) => ({
    status: 200,
    data: { providers, results },
  });
  const drawn = async (domain = "https://example.edu") => {
    const el = await fixture(
      html`<haxcms-site-audits domain="${domain}"></haxcms-site-audits>`,
    );
    await el.load();
    await el.updateComplete;
    return el;
  };
  const card = (el, id) => el.shadowRoot.querySelector(`[data-audit="${id}"]`);
  const button = (el, id) => card(el, id).querySelector("button");
  const text = (node) => node.textContent.replace(/\s+/g, " ").trim();

  it("asks nobody until it is told to load, and then only for what is saved", async () => {
    answer = ok([]);
    const el = await fixture(
      html`<haxcms-site-audits
        domain="https://example.edu"
      ></haxcms-site-audits>`,
    );
    expect(asked).to.deep.equal([]);
    await el.load();
    expect(asked).to.deep.equal([
      { provides: ["audit.pagespeed", "audit.ora"], url: URL_ },
    ]);
  });

  it("shows links only with no plugin, or with a backend that has no such route", async () => {
    for (const none of [ok([]), {}, { status: 404, data: null }]) {
      answer = none;
      const el = await drawn();
      expect(el.shadowRoot.querySelectorAll(".card button").length).to.equal(0);
      expect(links(el).length).to.equal(SITE_AUDITS.length);
    }
  });

  it("shows saved scores with their names, tones and when they were made", async () => {
    answer = ok([provider("pagespeed", "on"), provider("ora", "on")], {
      "audit.pagespeed": PAGESPEED,
      "audit.ora": ORA,
    });
    const el = await drawn();
    const scores = [...card(el, "pagespeed").querySelectorAll(".scores div")];
    expect(scores.map((row) => [text(row), row.dataset.tone])).to.deep.equal([
      ["Performance 93, good", "good"],
      ["Best practices 49, poor", "poor"],
      ["Named by the plugin 60, needs work", "fair"],
    ]);
    expect(text(card(el, "pagespeed"))).to.contain("2026");
    expect(text(card(el, "pagespeed"))).to.contain("Phone");
    expect(text(card(el, "ora"))).to.contain("80 (B)");
    expect(text(button(el, "ora"))).to.equal("Check now: ora");
    await expect(el).shadowDom.to.be.accessible();
  });

  it("sends to the plugin's page when it is off or has no key", async () => {
    answer = ok([
      provider("pagespeed", "needs-settings"),
      provider("ora", "off"),
    ]);
    const el = await drawn();
    setTimeout(() => button(el, "pagespeed").click());
    expect((await oneEvent(el, "haxcms-audit-plugin")).detail).to.deep.equal({
      plugin: "plugin-for-pagespeed",
      configure: true,
    });
    setTimeout(() => button(el, "ora").click());
    expect((await oneEvent(el, "haxcms-audit-plugin")).detail).to.deep.equal({
      plugin: "plugin-for-ora",
      configure: false,
    });
    await expect(el).shadowDom.to.be.accessible();
  });

  it("offers no key button where the key is only set for the whole system", async () => {
    answer = ok([
      provider("pagespeed", "needs-settings", { settingsEditable: false }),
    ]);
    const el = await drawn();
    expect(button(el, "pagespeed")).to.equal(null);
    expect(text(card(el, "pagespeed"))).to.contain(el.t.pluginKey);
  });

  it("checks one tool at a time when asked, says so, and shows the new score", async () => {
    let finish;
    answer = (body) =>
      body.fresh
        ? new Promise((done) => {
            finish = () => done(ok([], { "audit.pagespeed": PAGESPEED }));
          })
        : ok([provider("pagespeed", "on"), provider("ora", "on")], {
            "audit.pagespeed": { status: "unavailable", reason: "not-checked" },
          });
    const el = await drawn();
    const said = () => text(el.shadowRoot.querySelector('[role="status"]'));
    expect(text(card(el, "pagespeed"))).to.contain(el.t.notChecked);
    button(el, "pagespeed").click();
    button(el, "pagespeed").click();
    await el.updateComplete;
    expect(asked.slice(1)).to.deep.equal([
      { provides: ["audit.pagespeed"], url: URL_, fresh: true },
    ]);
    expect(button(el, "pagespeed").getAttribute("aria-disabled")).to.equal(
      "true",
    );
    expect(said()).to.contain("PageSpeed Insights: Checking");
    // the list reads again while the check runs: it keeps its place
    globalThis.dispatchEvent(new CustomEvent(PLUGINS_CHANGED));
    await waitUntil(() => asked.length === 3, "read again");
    await el.updateComplete;
    expect(text(card(el, "pagespeed"))).to.contain(el.t.checkingLong);
    finish();
    await waitUntil(
      () => card(el, "pagespeed").querySelector(".scores"),
      "scores drawn",
    );
    expect(said()).to.equal(`PageSpeed Insights: ${el.t.done}`);
    expect(button(el, "pagespeed").getAttribute("aria-disabled")).to.equal(
      "false",
    );
  });

  it("says why a check gave no score", async () => {
    const cases = [
      [{ reason: "key" }, "keyRefused"],
      [{ reason: "unreachable" }, "unreachable"],
      [{ reason: "rate-limited" }, "limited"],
      [{ reason: "something new" }, "failed"],
    ].map(([result, key]) => [ok([], { "audit.ora": result }), key]);
    cases.push(
      [{ status: 429, data: null }, "limited"],
      [{ status: 0, data: null }, "failed"],
      [ok([], {}), "failed"],
    );
    for (const [given, key] of cases) {
      answer = (body) => (body.fresh ? given : ok([provider("ora", "on")]));
      const el = await drawn();
      button(el, "ora").click();
      await waitUntil(
        () => card(el, "ora").querySelector(".hax-ui-message"),
        key,
      );
      expect(text(card(el, "ora").querySelector(".hax-ui-message"))).to.equal(
        el.t[key],
      );
    }
  });

  it("never shows one address's score for another", async () => {
    answer = ok([provider("ora", "on")], { "audit.ora": ORA });
    const el = await drawn();
    expect(text(card(el, "ora"))).to.contain("80 (B)");
    el.domain = "https://moved.example.edu";
    await el.updateComplete;
    expect(text(card(el, "ora"))).to.not.contain("80 (B)");
    await waitUntil(() => asked.length === 2, "reads for the new address");
    expect(asked[1].url).to.equal("https://moved.example.edu/");
    el.domain = "https://example.edu/bio";
    await el.updateComplete;
    expect(text(card(el, "ora"))).to.contain("all of example.edu");
    expect(button(el, "ora")).to.equal(null);
  });
});

describe("audits in the SEO section", () => {
  const manifest = () => ({
    title: "Bio",
    description: "Cells",
    license: "by",
    metadata: {
      author: { name: "Ada" },
      site: {
        domain: "https://example.edu",
        settings: { lang: "en", private: false },
      },
    },
  });
  const seo = async () => {
    const el = await fixture(
      html`<haxcms-seo-admin-dialog in-shell></haxcms-seo-admin-dialog>`,
    );
    el.refreshFromManifest(manifest());
    await el.updateComplete;
    return el;
  };
  const input = (el, key) => {
    const field = el.shadowRoot.querySelector(
      `simple-fields[data-field="${key}"] simple-fields-field`,
    );
    return field && field.field;
  };
  const DOMAIN = "manifest-metadata-site-domain";
  const PRIVATE = "manifest-metadata-site-settings-private";

  it("comes first, closed", async () => {
    const el = await seo();
    const groups = [...el.shadowRoot.querySelectorAll("details")];
    expect(groups.map((group) => group.dataset.group)).to.deep.equal([
      "audits",
      "seo",
      "author",
    ]);
    expect(groups.map((group) => group.open)).to.deep.equal([
      false,
      true,
      false,
    ]);
  });

  it("reads saved scores only once it is opened, and goes to a plugin's page", async () => {
    const api = sitePluginsApi();
    const real = api.insightsCheck;
    let reads = 0;
    api.insightsCheck = async () => {
      reads++;
      return {};
    };
    try {
      const el = await seo();
      expect(reads).to.equal(0);
      el.shadowRoot.querySelector('details[data-group="audits"]').open = true;
      await waitUntil(() => reads === 1, "read when opened");
      setTimeout(() =>
        el.shadowRoot.querySelector("haxcms-site-audits").dispatchEvent(
          new CustomEvent("haxcms-audit-plugin", {
            detail: { plugin: "any-id", configure: true },
          }),
        ),
      );
      const e = await oneEvent(el, "haxcms-site-admin-navigate");
      expect(e.detail.route).to.equal("plugins");
      expect(api.takeShown()).to.deep.equal({
        plugin: "any-id",
        configure: true,
      });
      expect(api.takeShown()).to.equal(null);
    } finally {
      api.insightsCheck = real;
    }
  });

  it("asks first when the section has unsaved changes", async () => {
    const el = await seo();
    const went = [];
    el.addEventListener("haxcms-site-admin-navigate", () => went.push("went"));
    // a stand-in for the settings shell, which holds a section as its child
    const shell = document.createElement("haxcms-site-admin");
    let held = null;
    shell.requestLeave = (proceed) => {
      held = proceed;
    };
    el.parentNode.appendChild(shell);
    shell.appendChild(el);
    await el.updateComplete;
    el.shadowRoot.querySelector("haxcms-site-audits").dispatchEvent(
      new CustomEvent("haxcms-audit-plugin", {
        detail: { plugin: "any-id", configure: false },
      }),
    );
    expect(went).to.deep.equal([]);
    expect(sitePluginsApi().takeShown()).to.equal(null);
    held();
    expect(went).to.deep.equal(["went"]);
    expect(sitePluginsApi().takeShown().plugin).to.equal("any-id");
  });

  it("follows Domain and Private before they are saved", async () => {
    const el = await seo();
    const audits = el.shadowRoot.querySelector("haxcms-site-audits");
    el._setValue(DOMAIN, "new.example.edu");
    await el.updateComplete;
    await audits.updateComplete;
    expect(
      audits.shadowRoot.querySelector(".intro strong").textContent,
    ).to.equal("https://new.example.edu/");
    el._setValue(PRIVATE, true);
    await el.updateComplete;
    await audits.updateComplete;
    expect(links(audits).length).to.equal(0);
  });

  it("puts the caret in Domain from Set the domain", async () => {
    const el = await seo();
    await waitUntil(() => input(el, DOMAIN), "domain field drawn");
    el.shadowRoot.querySelector('details[data-group="seo"]').open = false;
    el.shadowRoot
      .querySelector("haxcms-site-audits")
      .dispatchEvent(new CustomEvent("haxcms-audit-domain"));
    await waitUntil(
      () => input(el, DOMAIN).getRootNode().activeElement === input(el, DOMAIN),
      "domain has focus",
    );
  });

  it("shows the saved values again in every kind of field after Discard", async () => {
    const el = await seo();
    const KEYWORDS = "manifest-metadata-site-keywords";
    const SAME_AS = "manifest-metadata-site-sameAs";
    await waitUntil(() => input(el, PRIVATE), "fields drawn");
    const type = (key, value) => {
      const field = input(el, key);
      field.value = value;
      field.dispatchEvent(new Event("input", { bubbles: true }));
    };
    type(DOMAIN, "https://typed.example.edu");
    type(KEYWORDS, "typed");
    type(SAME_AS, "https://typed.example.edu/me");
    input(el, PRIVATE).click();
    await waitUntil(
      () =>
        el.values[DOMAIN] === "https://typed.example.edu" &&
        el.values[KEYWORDS] === "typed" &&
        el.values[SAME_AS] !== "" &&
        el.values[PRIVATE] === true,
      "edits staged",
    );
    el.discard();
    await waitUntil(
      () =>
        input(el, DOMAIN)?.value === "https://example.edu" &&
        input(el, KEYWORDS)?.value === "" &&
        input(el, SAME_AS)?.value === "" &&
        input(el, PRIVATE)?.checked === false,
      "fields show the saved values",
    );
    expect(el.changedFields.length).to.equal(0);
  });
});
