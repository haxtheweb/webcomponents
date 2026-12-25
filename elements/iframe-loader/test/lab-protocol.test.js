import { expect } from "@open-wc/testing";
import fc from "fast-check";
import {
  LIMITS,
  RESULTS,
  connectLab,
  parseMessage,
} from "../lib/lab/lab-protocol.js";
import { fuzzConfig } from "../../../scripts/test-setup/fuzz-config.mjs";

const RUNS = fuzzConfig({ defaultSeed: 20261226, defaultRuns: 300 });
const PAGE = "https://site.example.edu";
const LAB = "https://labs.example.org";
const say = (type, fields = {}) => ({
  protocol: "hax-lab",
  version: 1,
  type,
  ...fields,
});

// a page window and a lab frame, with everything the page posts kept
function page(options = {}) {
  const listeners = new Set();
  const timers = [];
  const sent = [];
  const contentWindow = {
    postMessage: (data, target) => sent.push({ data, target }),
  };
  const win = {
    location: { origin: PAGE },
    crypto: globalThis.crypto,
    addEventListener: (_, fn) => listeners.add(fn),
    removeEventListener: (_, fn) => listeners.delete(fn),
    setTimeout: (fn) => timers.push(fn),
    clearTimeout: () => {},
  };
  const seen = { ready: [], outcome: [], resize: [] };
  const connection = connectLab(
    { contentWindow },
    {
      labOrigin: LAB,
      context: { theme: "dark", locale: "en" },
      onReady: (e) => seen.ready.push(e),
      onOutcome: (e) => seen.outcome.push(e),
      onResize: (e) => seen.resize.push(e),
      win,
      ...options,
    },
  );
  return {
    connection,
    seen,
    sent,
    timers,
    listeners,
    from: (data, origin = LAB, source = contentWindow) =>
      listeners.forEach((fn) => fn({ data, origin, source })),
  };
}

describe("hax-lab protocol, the page's side", () => {
  it("answers ready with the page's theme and language, to the lab only", () => {
    const p = page();
    p.from(say("ready", { goals: [{ id: "a", label: "Find it" }] }));
    expect(p.seen.ready).to.deep.equal([
      { goals: [{ id: "a", label: "Find it" }] },
    ]);
    expect(p.sent).to.deep.equal([
      { target: LAB, data: say("context", { theme: "dark", locale: "en" }) },
    ]);
  });

  it("hears only the lab's origin and window, and nothing before ready", () => {
    const p = page();
    p.from(say("outcome", { goal: "a", result: "met" }));
    p.from(say("ready"), "https://evil.example");
    p.from(say("ready"), LAB, {});
    expect(p.seen).to.deep.equal({ ready: [], outcome: [], resize: [] });
  });

  it("keeps the goals of the first ready", () => {
    const p = page();
    p.from(say("ready", { goals: [{ id: "a", label: "A" }] }));
    p.from(say("ready", { goals: [{ id: "b", label: "B" }] }));
    p.from(say("outcome", { goal: "b", result: "met" }));
    p.from(say("outcome", { goal: "a", result: "partly" }));
    expect(p.seen.ready.length).to.equal(1);
    expect(p.seen.outcome).to.deep.equal([{ goal: "a", result: "partly" }]);
  });

  it("takes only the evidence it asked for", async () => {
    const p = page();
    p.from(say("ready"));
    const asked = p.connection.requestEvidence();
    const { request } = p.sent.at(-1).data;
    p.from(say("evidence", { request: "x".repeat(16), notes: "old" }));
    p.from(say("evidence", { request, notes: "new\u202e" }));
    expect((await asked).notes).to.equal("new");
  });

  it("stops waiting for evidence, and stops listening once closed", async () => {
    const p = page();
    p.from(say("ready"));
    const asked = p.connection.requestEvidence().catch((e) => e.message);
    p.timers.at(-1)();
    expect(await asked).to.contain("in time");
    p.connection.close();
    expect(p.listeners.size).to.equal(0);
  });

  it("never connects to the page's own origin, or to any origin", () => {
    for (const labOrigin of [PAGE, "*", "null", "http://labs.example.org"]) {
      expect(() => page({ labOrigin }), labOrigin).to.throw();
    }
  });

  it("gives a clean message or none, whatever arrives", () => {
    const any = fc.oneof(
      fc.anything(),
      fc
        .tuple(
          fc.constantFrom("ready", "resize", "outcome", "evidence", "context"),
          fc.dictionary(
            fc.constantFrom(
              "goals",
              "height",
              "goal",
              "result",
              "evidence",
              "request",
              "notes",
              "commands",
              "__proto__",
              "aiKey",
            ),
            fc.oneof(
              fc.anything(),
              fc.string({ unit: "binary" }),
              fc.constantFrom(...RESULTS, "a", "abcdefgh12345678"),
            ),
          ),
        )
        .map(([type, fields]) => ({ ...fields, ...say(type) })),
    );
    fc.assert(
      fc.property(any, (data) => {
        const message = parseMessage(data, "lab");
        expect({}.polluted).to.equal(undefined);
        if (message) {
          expect(["ready", "resize", "outcome", "evidence"]).to.include(
            message.type,
          );
          expect(message).to.not.have.property("aiKey");
          expect(JSON.stringify(message).length).to.be.below(
            LIMITS.evidence * 6 + 20000,
          );
          if (message.type === "outcome") {
            expect(RESULTS).to.include(message.result);
          }
        }
      }),
      RUNS,
    );
  });
});
