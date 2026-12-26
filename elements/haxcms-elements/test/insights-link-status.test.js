import { fixture, expect, html, waitUntil } from "@open-wc/testing";
import { MicroFrontendRegistry } from "@haxtheweb/micro-frontend-registry/micro-frontend-registry.js";
import { analyzeSite } from "../lib/core/insights/insights-analyzer.js";
import {
  LINK_CHECK_BATCH,
  LINK_CHECK_OPERATION,
  LINK_RECORD_OPERATION,
  _resetLinkStatus,
  checkLinks,
  getLinkStatus,
  loadLinkStatus,
  recheckLinksWhenDue,
  linkStatusSummary,
} from "../lib/core/insights/insights-link-status.js";
import {
  INSIGHTS_READ_OPERATION,
  INSIGHTS_SETTINGS_OPERATION,
  resetInsightsRecord,
} from "../lib/core/insights/insights-records.js";
import "../lib/core/insights/sections/insights-links.js";
import "../lib/core/insights/sections/insights-overview.js";
import {
  loadSpec,
  loadFixtureSite,
  loadExtras,
  RESULT_OPTIONS,
} from "./insights-fixture-helpers.js";

// Outside link status (haxtheweb/issues#3167): the site's own backend
// answers POST x/api/v1/site/check-links. The registry is stubbed so the
// operation looks registered and each call is answered from `answer`.
let results;
let calls;
let answer;
let realHas;
let realCall;

function stubRegistry() {
  realHas = MicroFrontendRegistry.has;
  realCall = MicroFrontendRegistry.call;
  MicroFrontendRegistry.has = (name) =>
    name === LINK_CHECK_OPERATION
      ? true
      : realHas.call(MicroFrontendRegistry, name);
  MicroFrontendRegistry.call = async (name, params) => {
    calls.push({ name: name, links: params.links.slice() });
    return answer(params.links, calls.length);
  };
}

function restoreRegistry() {
  MicroFrontendRegistry.has = realHas;
  MicroFrontendRegistry.call = realCall;
}

function okAll(links) {
  return {
    status: 200,
    data: {
      results: links.map((href) => ({
        href: href,
        state: href.indexOf("canvas") !== -1 ? "broken" : "ok",
        reason: href.indexOf("canvas") !== -1 ? "http" : "",
        status: href.indexOf("canvas") !== -1 ? 404 : 200,
        finalUrl: "",
        cached: false,
      })),
    },
  };
}

before(async () => {
  const spec = await loadSpec();
  const site = await loadFixtureSite();
  results = analyzeSite(
    site.pages,
    site.manifest,
    spec,
    Object.assign({ extras: await loadExtras() }, RESULT_OPTIONS),
  );
});

beforeEach(() => {
  calls = [];
  answer = okAll;
  _resetLinkStatus();
  stubRegistry();
});

afterEach(() => {
  restoreRegistry();
  _resetLinkStatus();
});

describe("insights-link-status", () => {
  it("sends links in batches of LINK_CHECK_BATCH and keeps the answers", async () => {
    const hrefs = [];
    for (let i = 0; i < LINK_CHECK_BATCH + 5; i++) {
      hrefs.push(`https://example.org/${i}`);
    }
    const outcome = await checkLinks(hrefs);
    expect(calls.map((c) => c.links.length)).to.deep.equal([
      LINK_CHECK_BATCH,
      5,
    ]);
    expect(outcome.done).to.equal(LINK_CHECK_BATCH + 5);
    expect(getLinkStatus("https://example.org/3").state).to.equal("ok");
    expect(linkStatusSummary(hrefs).ok).to.equal(LINK_CHECK_BATCH + 5);
  });

  it("does not re-check answered links unless forced", async () => {
    await checkLinks(["https://example.org/a"]);
    await checkLinks(["https://example.org/a"]);
    expect(calls.length).to.equal(1);
    await checkLinks(["https://example.org/a"], { force: true });
    expect(calls.length).to.equal(2);
  });

  it("sends deferred links again", async () => {
    answer = (links, n) =>
      n === 1
        ? {
            status: 200,
            data: {
              results: links.map((href) => ({
                href: href,
                state: "skipped",
                reason: "deferred",
                status: null,
              })),
            },
          }
        : okAll(links);
    const outcome = await checkLinks(["https://example.org/slow"]);
    expect(calls.length).to.equal(2);
    expect(outcome.done).to.equal(1);
    expect(getLinkStatus("https://example.org/slow").state).to.equal("ok");
  });

  it("stops at a rate limit and reports the server's message", async () => {
    answer = () => ({
      status: 429,
      body: {
        status: 429,
        data: {
          message:
            "Link check limit reached: 1 checks per 15 minutes for this site. You can retry in 3 minutes.",
          code: "LINK_CHECK_RATE_LIMITED",
          params: { retryAfter: "3 minutes" },
          retryAfterSeconds: 170,
        },
      },
    });
    const hrefs = [];
    for (let i = 0; i < LINK_CHECK_BATCH * 2; i++) {
      hrefs.push(`https://example.org/${i}`);
    }
    const outcome = await checkLinks(hrefs);
    expect(calls.length).to.equal(1);
    expect(outcome.status).to.equal(429);
    expect(outcome.retryAfterSeconds).to.equal(170);
    expect(outcome.error).to.contain("3 minutes");
  });
});

describe("insights-links with a backend that checks links", () => {
  it("checks outside links and lists the ones to fix", async () => {
    const el = await fixture(
      html`<insights-links .results="${results}"></insights-links>`,
    );
    await waitUntil(() =>
      el.shadowRoot.querySelector(
        ".link-status .check-outside:not([aria-disabled])",
      ),
    );
    const kpi = el.shadowRoot.querySelector(".kpis");
    expect(kpi.textContent).to.contain("Not checked yet");
    el.shadowRoot.querySelector(".check-outside").click();
    await waitUntil(() => el.shadowRoot.querySelector("table.problems"));
    expect(calls.length).to.equal(1);
    expect(calls[0].links.sort()).to.deep.equal(
      results.links.outsideLinks.urls.map((u) => u.href).sort(),
    );
    const rows = el.shadowRoot.querySelectorAll("table.problems tbody tr");
    expect(rows.length).to.equal(1);
    expect(rows[0].dataset.state).to.equal("broken");
    expect(rows[0].textContent).to.contain("http://canvas.psu.edu/");
    expect(rows[0].textContent).to.contain("HTTP 404");
    expect(rows[0].querySelector(".open-page")).to.exist;
    const broken = el.shadowRoot.querySelector(".broken-kpi");
    expect(broken.dataset.tone).to.equal("danger");
    expect(broken.querySelector(".v").textContent.trim()).to.equal("1");
    expect(
      el.shadowRoot.querySelector(".check-outside").textContent,
    ).to.contain("Check again");
  });

  it("shows the rate limit message as an alert", async () => {
    answer = () => ({
      status: 429,
      body: {
        status: 429,
        data: {
          message:
            "Link check limit reached: 1 checks per 15 minutes for this site. You can retry in 3 minutes.",
        },
      },
    });
    const el = await fixture(
      html`<insights-links .results="${results}"></insights-links>`,
    );
    await waitUntil(() =>
      el.shadowRoot.querySelector(".link-status .check-outside"),
    );
    el.shadowRoot.querySelector(".check-outside").click();
    await waitUntil(() => el.shadowRoot.querySelector(".check-error"));
    const alert = el.shadowRoot.querySelector(".check-error");
    expect(alert.getAttribute("role")).to.equal("alert");
    expect(alert.textContent).to.contain("3 minutes");
  });
});

describe("insights-overview with checked outside links", () => {
  it("shows broken outside links and scores them in site health", async () => {
    await checkLinks(results.links.outsideLinks.urls.map((u) => u.href));
    const el = await fixture(
      html`<insights-overview .results="${results}"></insights-overview>`,
    );
    await waitUntil(() => el.shadowRoot.querySelector(".broken-tile"));
    const tile = el.shadowRoot.querySelector(".broken-tile");
    expect(tile.querySelector(".v").textContent.trim()).to.equal("1");
    expect(tile.textContent).to.contain("of 5 checked");
    const row = el.shadowRoot.querySelector('[data-check="outsideLinks"]');
    expect(row.textContent).to.contain("4 of 5 outside links answer");
    expect(row.textContent).to.contain("80%");
    expect(el.shadowRoot.querySelector(".soon-row")).to.equal(null);
  });

  it("points to Links before any check", async () => {
    const el = await fixture(
      html`<insights-overview .results="${results}"></insights-overview>`,
    );
    await waitUntil(() => el.shadowRoot.querySelector(".check-in-links"));
    setTimeout(() => el.shadowRoot.querySelector(".check-in-links").click());
    const ev = await new Promise((resolve) =>
      el.addEventListener("haxcms-site-admin-navigate", resolve, {
        once: true,
      }),
    );
    expect(ev.detail.route).to.equal("reports-links");
  });
});

// Stored answers and re-checks (haxtheweb/issues#3574): the backend keeps
// each answer, and an editor's visit checks the old ones again
describe("insights-link-status: stored answers", () => {
  const DAY = 86400000;
  const NOW = Date.parse("2026-12-26T12:00:00Z");
  const OPERATIONS = [
    LINK_CHECK_OPERATION,
    LINK_RECORD_OPERATION,
    INSIGHTS_READ_OPERATION,
    INSIGHTS_SETTINGS_OPERATION,
  ];
  let stored;
  let settings;
  let scans;
  let checked;

  const row = (href, state, daysAgo, brokeDaysAgo) => ({
    href,
    state,
    reason: state === "broken" ? "http" : "",
    status: state === "broken" ? 404 : 200,
    finalUrl: "",
    checkedAt: new Date(NOW - daysAgo * DAY).toISOString(),
    brokeAt: brokeDaysAgo
      ? new Date(NOW - brokeDaysAgo * DAY).toISOString()
      : null,
  });
  const scanOf = (hrefs) => ({
    links: { outsideLinks: { urls: hrefs.map((href) => ({ href })) } },
  });

  beforeEach(() => {
    stored = [];
    settings = { linkRecheckDays: 7 };
    scans = [];
    checked = [];
    resetInsightsRecord();
    MicroFrontendRegistry.has = (name) => OPERATIONS.includes(name);
    MicroFrontendRegistry.call = async (name, params) => {
      if (name === LINK_RECORD_OPERATION) {
        return { status: 200, data: { results: stored } };
      }
      if (name === LINK_CHECK_OPERATION) {
        checked.push(...params.links);
        return answer(params.links);
      }
      if (params.settings) {
        settings = params.settings;
      }
      return { status: 200, data: { settings, scans } };
    };
  });

  afterEach(() => resetInsightsRecord());

  it("starts from the stored answers, but not over a newer one", async () => {
    await checkLinks(["https://a.test/"]);
    stored = [
      row("https://a.test/", "broken", 9, 3),
      row("https://b.test/", "broken", 9, 3),
    ];
    expect(await loadLinkStatus()).to.equal(true);
    expect(getLinkStatus("https://a.test/").state).to.equal("ok");
    expect(getLinkStatus("https://b.test/").brokeAt).to.equal(
      stored[1].brokeAt,
    );
  });

  it("checks only links with an old answer or none, oldest first", async () => {
    stored = [
      row("https://old.test/", "ok", 8),
      row("https://older.test/", "ok", 20),
      row("https://fresh.test/", "ok", 1),
    ];
    const hrefs = stored.map((r) => r.href).concat("https://new.test/");
    expect(
      await recheckLinksWhenDue({ now: NOW, scan: async () => scanOf(hrefs) }),
    ).to.equal(true);
    expect(checked).to.deep.equal([
      "https://new.test/",
      "https://older.test/",
      "https://old.test/",
    ]);
  });

  it("does nothing, not even a scan, when off or not due", async () => {
    let scanned = 0;
    const scan = async () => {
      scanned++;
      return scanOf(["https://a.test/"]);
    };
    stored = [row("https://a.test/", "ok", 6)];
    expect(await recheckLinksWhenDue({ now: NOW, scan })).to.equal(false);
    _resetLinkStatus();
    resetInsightsRecord();
    stored = [row("https://a.test/", "ok", 60)];
    settings = {};
    expect(await recheckLinksWhenDue({ now: NOW, scan })).to.equal(false);
    // no outside links when it was last scanned, two days ago
    _resetLinkStatus();
    resetInsightsRecord();
    stored = [];
    settings = { linkRecheckDays: 7 };
    scans = [{ at: (NOW - 2 * DAY) / 1000, pages: 1 }];
    expect(await recheckLinksWhenDue({ now: NOW, scan })).to.equal(false);
    expect(scanned).to.equal(0);
    expect(checked).to.deep.equal([]);
  });

  it("uses a scan that was just made, and leaves a failed one for later", async () => {
    stored = [row("https://a.test/", "ok", 8)];
    const scan = async () => {
      throw new Error("offline");
    };
    expect(await recheckLinksWhenDue({ now: NOW, scan })).to.equal(false);
    expect(
      await recheckLinksWhenDue({
        now: NOW,
        scan,
        results: scanOf(["https://a.test/"]),
      }),
    ).to.equal(true);
    expect(checked).to.deep.equal(["https://a.test/"]);
  });

  it("the Links screen says when a link stopped, and turns re-checks on", async () => {
    const hrefs = results.links.outsideLinks.urls.map((u) => u.href);
    settings = {};
    stored = [row(hrefs[0], "broken", 1, 3)];
    const el = await fixture(
      html`<insights-links .results="${results}"></insights-links>`,
    );
    await waitUntil(() => el.shadowRoot.querySelector(".problems .stopped"));
    expect(
      el.shadowRoot.querySelector(".problems .stopped").textContent,
    ).to.match(/Stopped working .*2026/);
    expect(el.shadowRoot.querySelector(".status-text").textContent).to.match(
      /Checked 1 outside link · Last checked .*2026/,
    );
    expect(el.shadowRoot.textContent).to.not.include("Coming soon");
    await waitUntil(() => el.shadowRoot.querySelector(".recheck"));
    await expect(el).to.be.accessible();
    const form = el.shadowRoot.querySelector(".recheck");
    form.dispatchEvent(
      new CustomEvent("insights-settings-saved", {
        detail: { changes: { linkRecheckDays: 7 } },
      }),
    );
    await waitUntil(() => checked.length === hrefs.length - 1);
    expect(checked).to.not.include(hrefs[0]);
  });
});
