import { expect, fixture, html, oneEvent, waitUntil } from "@open-wc/testing";
import { MicroFrontendRegistry } from "@haxtheweb/micro-frontend-registry/micro-frontend-registry.js";
import {
  INSIGHTS_READ_OPERATION,
  INSIGHTS_SCAN_OPERATION,
  INSIGHTS_SETTINGS_OPERATION,
  applyInsightsSettings,
  insightsRecord,
  insightsScanDue,
  insightsScanTotals,
  rescanInsightsWhenDue,
  resetInsightsRecord,
  saveInsightsScan,
  saveInsightsSettings,
} from "../lib/core/insights/insights-records.js";
import { loadInsightsSpec } from "../lib/core/insights/insights-loader.js";
import "../lib/core/insights/insights-settings-form.js";
import "../lib/core/insights/insights-history.js";

// What Reports keeps for a site (haxtheweb/issues#3574)
const DAY = 86400;
const NOW = 1764633600;
const OPERATIONS = [
  INSIGHTS_READ_OPERATION,
  INSIGHTS_SETTINGS_OPERATION,
  INSIGHTS_SCAN_OPERATION,
];

/** a backend in memory, behind the registry */
function useBackend(start = { settings: {}, scans: [] }) {
  const real = {
    has: MicroFrontendRegistry.has,
    call: MicroFrontendRegistry.call,
  };
  const state = structuredClone(start);
  const calls = [];
  let refuse = null;
  MicroFrontendRegistry.has = (name) => OPERATIONS.includes(name);
  MicroFrontendRegistry.call = async (name, params) => {
    calls.push([name, params]);
    if (refuse) {
      return refuse;
    }
    if (name === INSIGHTS_SETTINGS_OPERATION) {
      Object.entries(params.settings).forEach(([key, value]) => {
        if (value === null) {
          delete state.settings[key];
        } else {
          state.settings[key] = value;
        }
      });
    }
    if (name === INSIGHTS_SCAN_OPERATION) {
      state.scans.push({ at: NOW, ...params.totals });
    }
    return { status: 200, data: structuredClone(state) };
  };
  return {
    calls,
    state,
    refuse(answer) {
      refuse = answer;
    },
    restore() {
      Object.assign(MicroFrontendRegistry, real);
      resetInsightsRecord();
    },
  };
}

const RESULTS = {
  scope: { mode: "site" },
  totals: {
    pages: 4,
    words: 900,
    paragraphs: 30,
    images: 2,
    videos: 0,
    accessibilityErrors: 1,
    readMinutes: 5,
  },
  pageCheck: { fix: 3, check: 2 },
  overview: { health: { score: 81 } },
};

describe("insights-records", () => {
  let backend = null;
  beforeEach(() => resetInsightsRecord());
  afterEach(() => {
    if (backend) {
      backend.restore();
      backend = null;
    }
  });

  it("answers null and saves nothing where there is no backend", async () => {
    const has = MicroFrontendRegistry.has;
    MicroFrontendRegistry.has = () => false;
    try {
      expect(await insightsRecord()).to.equal(null);
      expect(await saveInsightsScan(RESULTS)).to.equal(false);
      expect((await saveInsightsSettings({ rescanDays: 7 })).ok).to.equal(
        false,
      );
      expect(await rescanInsightsWhenDue({ now: NOW })).to.equal(null);
    } finally {
      MicroFrontendRegistry.has = has;
    }
  });

  it("reads once and shares the answer", async () => {
    backend = useBackend({ settings: { rescanDays: 7 }, scans: [] });
    const [a, b] = await Promise.all([insightsRecord(), insightsRecord()]);
    expect(a).to.equal(b);
    await insightsRecord();
    expect(backend.calls).to.have.length(1);
  });

  it("keeps the totals of a whole-site scan only", async () => {
    expect(insightsScanTotals(RESULTS)).to.deep.equal({
      pages: 4,
      words: 900,
      paragraphs: 30,
      images: 2,
      videos: 0,
      accessibilityErrors: 1,
      fix: 3,
      check: 2,
      score: 81,
    });
    expect(
      insightsScanTotals({ ...RESULTS, scope: { mode: "branch" } }),
    ).to.equal(null);
    expect(insightsScanTotals(null)).to.equal(null);
    // an unscored site has no score, not a zero
    expect(
      insightsScanTotals({
        ...RESULTS,
        overview: { health: { score: null } },
      }),
    ).to.not.have.property("score");
  });

  it("puts settings over the rules without changing them", async () => {
    const spec = await loadInsightsSpec();
    const before = JSON.stringify(spec);
    const own = applyInsightsSettings(spec, {
      thinMaxWords: 60,
      ageWarningYears: 5,
      longPageParagraphs: "9",
    });
    expect(own.content.thinMaxWords).to.equal(60);
    expect(own.content.longPageParagraphs).to.equal(
      spec.content.longPageParagraphs,
    );
    // very old is never sooner than old
    expect(own.freshness.ageBands).to.include({
      warningYears: 5,
      dangerYears: 5,
    });
    expect(JSON.stringify(spec)).to.equal(before);
    expect(applyInsightsSettings(spec, undefined)).to.deep.equal(spec);
  });

  it("scans again only when asked to and the last scan is old", async () => {
    const kept = (days, at) => ({
      settings: days ? { rescanDays: days } : {},
      scans: at ? [{ at, pages: 1 }] : [],
    });
    expect(insightsScanDue(null, NOW)).to.equal(false);
    expect(insightsScanDue(kept(0, NOW - 99 * DAY), NOW)).to.equal(false);
    expect(insightsScanDue(kept(7, NOW - 6 * DAY), NOW)).to.equal(false);
    expect(insightsScanDue(kept(7, NOW - 7 * DAY), NOW)).to.equal(true);
    expect(insightsScanDue(kept(7, 0), NOW)).to.equal(true);
    let scans = 0;
    const scan = async () => {
      scans++;
      return RESULTS;
    };
    backend = useBackend(kept(7, NOW - 8 * DAY));
    expect(await rescanInsightsWhenDue({ scan, now: NOW })).to.equal(RESULTS);
    expect(await rescanInsightsWhenDue({ scan, now: NOW - 5 * DAY })).to.equal(
      null,
    );
    expect(scans).to.equal(1);
    expect(
      await rescanInsightsWhenDue({
        now: NOW,
        scan: async () => {
          throw new Error("offline");
        },
      }),
    ).to.equal(null);
  });
});

describe("insights-settings-form", () => {
  let backend = null;
  afterEach(() => backend.restore());
  const NUMBERS = [
    { key: "thinMaxWords", label: "Thin", min: 1, max: 5000, standard: 40 },
    { key: "longPageParagraphs", label: "Long", min: 1, max: 500, standard: 5 },
  ];
  const CHOICE = [
    {
      key: "reminderDays",
      label: "Remind me",
      options: [
        { value: "", text: "Never" },
        { value: "90", text: "3 months" },
      ],
    },
  ];
  async function render(fields, start) {
    backend = useBackend(start);
    await insightsRecord();
    const el = await fixture(
      html`<insights-settings-form
        .fields="${fields}"
      ></insights-settings-form>`,
    );
    await el.updateComplete;
    return el;
  }
  const type = (el, key, value) =>
    el.shadowRoot
      .querySelector(`[data-key="${key}"]`)
      .dispatchEvent(new CustomEvent("value-changed", { detail: { value } }));
  const submit = (el) =>
    el.shadowRoot.querySelector('button[type="submit"]').click();
  const message = (el) =>
    el.shadowRoot.querySelector(".message").textContent.trim();

  it("sends only what changed, and says so", async () => {
    const el = await render(NUMBERS);
    type(el, "thinMaxWords", "60");
    await el.updateComplete;
    setTimeout(() => submit(el));
    const e = await oneEvent(el, "insights-settings-saved");
    expect(e.detail.changes).to.deep.equal({ thinMaxWords: 60 });
    expect(backend.state.settings).to.deep.equal({ thinMaxWords: 60 });
    await el.updateComplete;
    expect(message(el)).to.equal("Saved");
  });

  it("stores the default as the default, and Use defaults clears the rest", async () => {
    const el = await render(NUMBERS, {
      settings: { thinMaxWords: 60, longPageParagraphs: 9 },
      scans: [],
    });
    type(el, "thinMaxWords", "40");
    await el.updateComplete;
    submit(el);
    await waitUntil(() => message(el) === "Saved");
    expect(backend.state.settings).to.deep.equal({ longPageParagraphs: 9 });
    [...el.shadowRoot.querySelectorAll("button")]
      .find((b) => b.type === "button")
      .click();
    await waitUntil(() => Object.keys(backend.state.settings).length === 0);
  });

  it("refuses a number out of range without sending it", async () => {
    const el = await render(NUMBERS);
    for (const bad of ["0", "5001", "4.5", "", "abc"]) {
      type(el, "thinMaxWords", bad);
      await el.updateComplete;
      submit(el);
      await el.updateComplete;
      expect(message(el), bad).to.contain("from 1 to 5000");
    }
    expect(backend.calls).to.have.length(1);
  });

  it("turns a choice on and off, and shows a value it has no option for", async () => {
    const el = await render(CHOICE, {
      settings: { reminderDays: 45 },
      scans: [],
    });
    const field = el.shadowRoot.querySelector("[data-key]");
    expect(field.itemsList.map((o) => o.text)).to.include("45 days");
    type(el, "reminderDays", "90");
    await el.updateComplete;
    submit(el);
    await waitUntil(() => backend.state.settings.reminderDays === 90);
    await waitUntil(() => message(el) === "Saved");
    type(el, "reminderDays", "");
    await el.updateComplete;
    submit(el);
    await waitUntil(() => !("reminderDays" in backend.state.settings));
  });

  it("keeps what was typed when the save is refused", async () => {
    const el = await render(NUMBERS);
    backend.refuse({ status: 400, data: { message: "No" } });
    type(el, "thinMaxWords", "60");
    await el.updateComplete;
    submit(el);
    await waitUntil(() => message(el) !== "");
    expect(message(el)).to.not.equal("Saved");
    expect(
      el.shadowRoot.querySelector('[data-key="thinMaxWords"]').value,
    ).to.equal("60");
  });

  it("saves on Enter in a number", async () => {
    const el = await render(NUMBERS);
    type(el, "thinMaxWords", "77");
    await el.updateComplete;
    const input = el.shadowRoot
      .querySelector('[data-key="thinMaxWords"]')
      .shadowRoot.querySelector("input");
    input.dispatchEvent(
      new KeyboardEvent("keydown", {
        key: "Enter",
        bubbles: true,
        composed: true,
      }),
    );
    await waitUntil(() => backend.state.settings.thinMaxWords === 77);
  });

  it("is accessible", async () => {
    const el = await render([...NUMBERS, ...CHOICE]);
    await expect(el).to.be.accessible();
  });
});

describe("insights-history", () => {
  let backend = null;
  afterEach(() => backend.restore());
  const MEASURES = [
    { key: "words", label: "Words" },
    { key: "fix", label: "To fix", better: "down" },
  ];
  async function render(scans) {
    backend = useBackend({ settings: {}, scans });
    await insightsRecord();
    const el = await fixture(
      html`<insights-history .measures="${MEASURES}"></insights-history>`,
    );
    return el;
  }

  it("says what to do with no scans or one", async () => {
    let el = await render([]);
    expect(el.shadowRoot.textContent).to.contain("No scans saved yet");
    backend.restore();
    el = await render([{ at: NOW, words: 5 }]);
    expect(el.shadowRoot.textContent).to.contain("First scan saved");
  });

  it("shows the change in words, a line and every number", async () => {
    const el = await render([
      { at: NOW - 2 * DAY, words: 1000, fix: 1 },
      { at: NOW - DAY, words: 1200, fix: 6 },
      { at: NOW, words: 1150, fix: 2 },
    ]);
    const tile = (key) =>
      el.shadowRoot
        .querySelector(`.kpi[data-key="${key}"]`)
        .textContent.replace(/\s+/g, " ");
    expect(tile("words")).to.contain("−50");
    expect(tile("words")).to.not.contain("worse");
    expect(tile("fix")).to.contain("−4 (better)");
    expect(el.shadowRoot.querySelectorAll("polyline").length).to.equal(2);
    expect(el.shadowRoot.querySelectorAll("tbody tr").length).to.equal(3);
    el.shadowRoot.querySelector("details").open = true;
    await expect(el).to.be.accessible();
  });
});
