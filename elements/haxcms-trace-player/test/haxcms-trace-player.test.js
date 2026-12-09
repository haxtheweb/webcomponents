import { html, fixture, expect, waitUntil } from "@open-wc/testing";
import "../haxcms-trace-player.js";
import {
  parseTraces,
  diffTraces,
  lockSpans,
  laneOf,
  normalizeTrace,
} from "../lib/trace-data.js";

// two runs of one outline save, as the haxcms-plugins reference engine
// records them (spec/06, Traces): the same order, different plugins
const before = {
  format: 1,
  trace: "t-before",
  origin: "operation:saveOutline",
  site: "7f3c2a1e-9b4d-4c8e-a6f2-3d1e5b7a9c04",
  haxcms: { version: "26.12.0", runtime: "nodejs", target: "server" },
  caller: { name: "workbench", version: "26.12.0", declared: true },
  events: [
    { seq: 0, ms: 0, kind: "request", op: "saveOutline" },
    {
      seq: 1,
      ms: 0,
      kind: "lock",
      lock: "acquired",
      scope: "site",
      waitedMs: 0,
    },
    {
      seq: 2,
      ms: 1,
      kind: "hook",
      hook: "entity.before.update",
      result: "ok",
      plugins: [],
    },
    {
      seq: 3,
      ms: 1,
      kind: "write",
      scope: "site",
      path: "pages/alpha/index.html",
    },
    { seq: 4, ms: 2, kind: "lock", lock: "released", scope: "site" },
    { seq: 5, ms: 2, kind: "response", op: "saveOutline", status: 200 },
  ],
};
const after = {
  ...before,
  trace: "t-after",
  caller: { name: "haxcms-mcp", version: "26.12.0", declared: true },
  events: before.events.map((e) =>
    e.kind === "hook"
      ? { ...e, plugins: ["fx-probe-a"] }
      : e.kind === "lock" && e.lock === "acquired"
        ? { ...e, waitedMs: 14 }
        : { ...e, ms: e.ms + 5 },
  ),
};
const vetoed = {
  format: 1,
  trace: "t-veto",
  origin: "operation:savePage",
  site: null,
  events: [
    { seq: 0, ms: 0, kind: "request", op: "savePage" },
    {
      seq: 1,
      ms: 0,
      kind: "hook",
      hook: "entity.before.create",
      result: "veto",
      plugins: ["fx-vetoer"],
    },
    {
      seq: 2,
      ms: 1,
      kind: "write",
      scope: "siteData",
      path: "<img src=x onerror=alert(1)>",
      result: "refused",
    },
    { seq: 3, ms: 1, kind: "response", op: "savePage", status: 409 },
  ],
};

describe("trace data", () => {
  it("reads NDJSON, one transaction per line, and skips a line that does not parse", () => {
    const text = `${JSON.stringify(before)}\n{not json}\n\n${JSON.stringify(vetoed)}\n`;
    const { traces, skipped } = parseTraces(text);
    expect(traces.map((t) => t.id)).to.deep.equal(["t-before", "t-veto"]);
    expect(skipped).to.equal(1);
    expect(traces[0].haxcms.runtime).to.equal("nodejs");
    expect(traces[1].site).to.equal("");
  });

  it("reads a JSON array, and a bare events array", () => {
    expect(parseTraces(JSON.stringify([before, after])).traces.length).to.equal(
      2,
    );
    const bare = normalizeTrace(before.events);
    expect(bare.id).to.equal("trace-1");
    expect(bare.events.length).to.equal(6);
  });

  it("keeps only spec/06 kinds, in seq order", () => {
    const t = normalizeTrace({
      trace: "x",
      events: [
        { seq: 2, kind: "response", status: 200 },
        { seq: 1, kind: "mystery" },
        { seq: 0, kind: "request" },
      ],
    });
    expect(t.events.map((e) => e.kind)).to.deep.equal(["request", "response"]);
  });

  it("compares event by event, ignoring ms and waitedMs (hook-107)", () => {
    const rows = diffTraces(before.events, after.events);
    const diff = rows.filter((r) => !r.same);
    expect(diff.length).to.equal(1);
    expect(diff[0].fields).to.deep.equal(["plugins"]);
    const short = diffTraces(before.events, before.events.slice(0, 4));
    expect(short.filter((r) => !r.same).map((r) => r.fields[0])).to.deep.equal([
      "onlyA",
      "onlyA",
    ]);
  });

  it("pairs lock acquisitions with their release, and puts events in lanes", () => {
    expect(lockSpans(before.events)).to.deep.equal([{ from: 1, to: 4 }]);
    expect(before.events.map(laneOf)).to.deep.equal([
      "request",
      "lock",
      "hook",
      "site",
      "lock",
      "request",
    ]);
  });
});

describe("haxcms-trace-player", () => {
  let element;
  beforeEach(async () => {
    element = await fixture(html`
      <haxcms-trace-player
        view="timeline"
        .traces=${[before, after, vetoed]}
      ></haxcms-trace-player>
    `);
  });

  it("draws one event per column, in its lane, the first one current", () => {
    const events = element.shadowRoot.querySelectorAll("button.ev");
    expect(events.length).to.equal(6);
    expect(events[0].getAttribute("aria-current")).to.equal("step");
    expect(events[0].textContent).to.contain("saveOutline");
    expect(element.shadowRoot.querySelectorAll(".span").length).to.equal(1);
  });

  it("names the backend and the client the trace came from", () => {
    const summary = element.shadowRoot.querySelector(".summary").textContent;
    expect(summary).to.contain("nodejs 26.12.0 (server)");
    expect(summary).to.contain("via workbench 26.12.0");
    expect(summary).not.to.contain("by an agent");
  });

  it("says when the request said an agent or a person drove it, and drops anything else", async () => {
    element.traces = [{ ...before, actor: "agent" }];
    await element.updateComplete;
    expect(element.shadowRoot.querySelector(".summary").textContent).to.contain(
      "via workbench 26.12.0, by an agent",
    );
    element.traces = [{ ...before, actor: "human" }];
    await element.updateComplete;
    expect(element.shadowRoot.querySelector(".summary").textContent).to.contain(
      "by a person",
    );
    expect(normalizeTrace({ ...before, actor: "<b>robot</b>" }).actor).to.equal(
      null,
    );
  });

  it("steps forward and back, and says where it is", async () => {
    element.shadowRoot
      .querySelector('[data-testid="haxcms-trace-player-forward"]')
      .click();
    await element.updateComplete;
    expect(element.index).to.equal(1);
    const live = element.shadowRoot.querySelector('[aria-live="polite"]');
    expect(live.textContent).to.contain("Step 2 of 6");
    expect(live.textContent).to.contain("site write lock acquired");
    element.shadowRoot
      .querySelector('[data-testid="haxcms-trace-player-back"]')
      .click();
    await element.updateComplete;
    expect(element.index).to.equal(0);
  });

  it("jumps to an event when it is pressed", async () => {
    element.shadowRoot.querySelectorAll("button.ev")[3].click();
    await element.updateComplete;
    expect(element.index).to.equal(3);
    const detail = element.shadowRoot.querySelector(".detail").textContent;
    expect(detail).to.contain("pages/alpha/index.html");
  });

  it("marks a veto and a refused write, and draws every string as text", async () => {
    element.traceId = "t-veto";
    await element.updateComplete;
    const root = element.shadowRoot;
    expect(root.querySelectorAll(".ev[data-stop]").length).to.equal(2);
    expect(root.querySelector(".summary").textContent).to.contain("Vetoed");
    expect(root.querySelector(".summary").textContent).to.contain(
      "none (system engine)",
    );
    expect(root.querySelector("img")).to.equal(null);
    expect(root.textContent).to.contain("onerror");
  });

  it("compares two traces, marking only the events that differ", async () => {
    element.traceId = "t-before";
    element.compareId = "t-after";
    element.view = "compare";
    await element.updateComplete;
    const root = element.shadowRoot;
    expect(root.querySelectorAll("tbody tr").length).to.equal(6);
    expect(root.querySelectorAll("tbody tr[data-differs]").length).to.equal(1);
    expect(root.querySelector(".summary").textContent).to.contain(
      "1 of 6 events differ",
    );
    expect(
      root
        .querySelector('[data-testid="haxcms-trace-player-view-compare"]')
        .getAttribute("aria-pressed"),
    ).to.equal("true");
  });

  it("shows the same events as an ordered list", async () => {
    element.view = "list";
    await element.updateComplete;
    const items = element.shadowRoot.querySelectorAll("ol.steps li");
    expect(items.length).to.equal(6);
    expect(items[2].textContent).to.contain(
      "hook entity.before.update fired; no plugins ran.",
    );
  });

  it("passes the a11y audit", async () => {
    await expect(element).shadowDom.to.be.accessible();
  });

  describe("dark mode", () => {
    const root = document.documentElement;
    const body = document.body;
    let previous;
    beforeEach(() => {
      previous = {
        scheme: root.style.colorScheme,
        background: body.style.backgroundColor,
        color: body.style.color,
      };
      // light-dark() resolves against the used color-scheme. The explicit
      // Canvas background is needed because axe assumes a white page when
      // none is set, which would hide dark mode contrast failures.
      root.style.colorScheme = "dark";
      body.style.backgroundColor = "Canvas";
      body.style.color = "CanvasText";
    });
    afterEach(() => {
      root.style.colorScheme = previous.scheme;
      body.style.backgroundColor = previous.background;
      body.style.color = previous.color;
    });

    it("passes the a11y audit in dark mode", async () => {
      await expect(element).shadowDom.to.be.accessible();
    });

    it("passes the a11y audit in dark mode, comparing", async () => {
      element.view = "compare";
      await element.updateComplete;
      await expect(element).shadowDom.to.be.accessible();
    });
  });
});

describe("haxcms-trace-player right to left", () => {
  it("keeps the current event in view beside the lane labels, which sit on the right", async () => {
    const many = {
      ...before,
      trace: "t-long",
      events: Array.from({ length: 24 }, (_, i) => ({
        seq: i,
        ms: i,
        kind: i === 0 ? "request" : i === 23 ? "response" : "hook",
        ...(i > 0 && i < 23
          ? { hook: `entity.before.update`, result: "ok", plugins: [] }
          : {}),
        ...(i === 0 || i === 23 ? { op: "saveOutline" } : {}),
      })),
    };
    const wrap = await fixture(html`
      <div dir="rtl" style="width: 420px">
        <haxcms-trace-player
          view="timeline"
          .traces=${[many]}
        ></haxcms-trace-player>
      </div>
    `);
    const el = wrap.querySelector("haxcms-trace-player");
    await el.updateComplete;
    el.seek(18);
    await el.updateComplete;
    const lanes = el.shadowRoot.querySelector(".lanes-wrap");
    const now = el.shadowRoot.querySelector('.ev[data-state="now"]');
    await waitUntil(() => {
      const r = now.getBoundingClientRect();
      const w = lanes.getBoundingClientRect();
      return r.left >= w.left - 1 && r.right <= w.right - 100;
    }, "the current event is hidden under the labels or off screen");
    const label = el.shadowRoot.querySelector(".lane-label");
    expect(label.getBoundingClientRect().right).to.be.closeTo(
      lanes.getBoundingClientRect().right,
      24,
    );
  });
});

describe("haxcms-trace-player loading a file", () => {
  it("reads the NDJSON export from src", async () => {
    const src = new URL("../demo/sample-traces.ndjson", import.meta.url).href;
    const el = await fixture(html`
      <haxcms-trace-player
        src="${src}"
        trace-id="t4-savePage-veto"
      ></haxcms-trace-player>
    `);
    await waitUntil(() => el.list.length === 5, "the export did not load");
    await el.updateComplete;
    expect(el.current.id).to.equal("t4-savePage-veto");
    expect(el.current.caller.name).to.equal("hax-cli");
  });

  it("says when the file cannot be loaded", async () => {
    const el = await fixture(html`
      <haxcms-trace-player src="./no-such-file.ndjson"></haxcms-trace-player>
    `);
    await waitUntil(() => el.loadError, "no error was shown");
    expect(el.shadowRoot.querySelector('[role="alert"]')).to.exist;
  });
});
