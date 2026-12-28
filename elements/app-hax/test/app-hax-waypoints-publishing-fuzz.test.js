/**
 * Property tests for a site's publishing settings as the create dialog reads
 * and saves them (haxtheweb/issues#3483): whatever the site API answers, the
 * dialog keeps only rows that follow the rules, never adds or changes a
 * locked row, stores only http(s) addresses, and never goes past 32.
 */
import { expect } from "@open-wc/testing";
import fc from "fast-check";
import {
  isDateTime,
  isWaypointName,
  jobReport,
  publishingOf,
  publishingUpdate,
  safeAddress,
  WAYPOINT_MAX,
  WAYPOINT_SITE_STATUS,
} from "../lib/v2/app-hax-waypoints.js";
import { fuzzConfig } from "../../../scripts/test-setup/fuzz-config.mjs";

const RUNS = fuzzConfig({ defaultSeed: 20261219, defaultRuns: 300 });

const part = fc.constantFrom(
  "sites.example.edu",
  "a",
  "B_1",
  "x-y",
  "../z",
  "",
  "#",
);
const name = fc.oneof(
  fc.tuple(part, part).map(([a, b]) => `${a}#${b}`),
  fc.string(),
);
const address = fc.oneof(
  fc.constant(null),
  fc.constantFrom(
    "https://oer.example.edu/a/",
    "http://localhost:8080/",
    "javascript:alert(1)",
    "data:text/html,x",
    "https://u:p@example.edu/",
    "//example.edu/",
    "",
  ),
  fc.webUrl(),
  fc.string(),
);
const rawRow = fc.record(
  {
    waypoint: name,
    mode: fc.constantFrom("locked", "optional", "pinned", null),
    setBy: fc.constantFrom("install", "kit", "site", "anyone"),
    on: fc.oneof(fc.boolean(), fc.constant("yes")),
    status: fc.constantFrom(...WAYPOINT_SITE_STATUS, null, "done", "live "),
    address,
    job: fc.oneof(fc.constant(null), fc.string({ maxLength: 140 })),
    updated: fc.oneof(fc.constant(null), fc.string({ maxLength: 70 })),
  },
  { requiredKeys: [] },
);
const answer = fc.record({
  status: fc.constantFrom(200, 403, 404, 500),
  data: fc.oneof(
    fc.constant(null),
    fc.record({
      waypoints: fc.oneof(fc.array(rawRow, { maxLength: 40 }), fc.anything()),
      canonical: fc.oneof(fc.constant(null), name),
    }),
  ),
});
const ticked = fc.array(
  fc.record({
    id: fc.constantFrom("oer", "course", "w1", "w2"),
    supplier: fc.constantFrom("sites.example.edu", "github"),
    mode: fc.constantFrom("optional", "locked"),
    setBy: fc.constantFrom("install", "kit"),
  }),
  { maxLength: 40 },
);
const report = fc.record({
  status: fc.constantFrom(...WAYPOINT_SITE_STATUS, null),
  address: fc.constantFrom(null, "https://oer.example.edu/a/"),
  job: fc.constantFrom("j1", "j2"),
  updated: fc.constant("2026-12-19T15:00:00Z"),
});

describe("Waypoints: publishing settings (property tests)", () => {
  it("keeps only answers whose every row follows the rules", () => {
    fc.assert(
      fc.property(answer, (a) => {
        const got = publishingOf(a);
        if (got === null) {
          return;
        }
        expect(got.waypoints.length).to.be.at.most(WAYPOINT_MAX);
        const names = got.waypoints.map((r) => r.waypoint);
        expect(new Set(names).size).to.equal(names.length);
        got.waypoints.forEach((r) => {
          expect(r.waypoint).to.match(
            /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}#[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/,
          );
          expect(["locked", "optional"]).to.include(r.mode);
          if (r.mode === "locked") {
            expect(r.on).to.equal(true);
            expect(r.setBy).to.not.equal("site");
          }
          if (r.address !== null) {
            expect(safeAddress(r.address)).to.equal(r.address);
          }
          if (r.status !== null) {
            expect(WAYPOINT_SITE_STATUS).to.include(r.status);
          }
        });
        if (got.canonical !== null) {
          expect(names).to.include(got.canonical);
        }
      }),
      RUNS,
    );
  });

  it("never adds, drops or changes a locked row's settings", () => {
    fc.assert(
      fc.property(
        answer,
        ticked,
        fc.dictionary(
          fc.constantFrom("sites.example.edu#oer", "github#w1", "a#a"),
          report,
        ),
        (a, picks, reports) => {
          const current = publishingOf(a);
          const body = publishingUpdate(current, picks, reports);
          if (body === null) {
            return;
          }
          expect(body.waypoints.length).to.be.at.most(WAYPOINT_MAX);
          const lockedBefore = current.waypoints.filter(
            (r) => r.mode === "locked",
          );
          const lockedAfter = body.waypoints.filter((r) => r.mode === "locked");
          expect(lockedAfter.map((r) => r.waypoint)).to.deep.equal(
            lockedBefore.map((r) => r.waypoint),
          );
          lockedAfter.forEach((r, i) => {
            const was = lockedBefore[i];
            expect([r.mode, r.setBy, r.on]).to.deep.equal([
              was.mode,
              was.setBy,
              was.on,
            ]);
          });
          // what the dialog sends passes the same checks it reads with
          expect(publishingOf({ status: 200, data: body })).to.not.equal(null);
        },
      ),
      RUNS,
    );
  });

  it("only ever reports an http(s) address, from a launch", () => {
    fc.assert(
      fc.property(
        fc.constantFrom("reserve", "beam", "broadcast", "preview", "take-down"),
        fc.record({
          id: fc.oneof(fc.constant("j1"), fc.string()),
          state: fc.constantFrom("queued", "working", "done", "failed"),
          result: fc.oneof(
            fc.constant(null),
            fc.record({ url: address, live: fc.boolean() }),
          ),
          finished: fc.oneof(fc.constant(undefined), fc.string()),
        }),
        (kind, job) => {
          const r = jobReport(kind, job);
          if (r === null) {
            return;
          }
          expect(r.job).to.match(/^[A-Za-z0-9_-]{1,128}$/);
          expect(isDateTime(r.updated)).to.equal(true);
          if (isDateTime(job.finished)) {
            expect(r.updated).to.equal(job.finished);
          }
          if (r.address !== null) {
            expect(kind).to.equal("broadcast");
            expect(safeAddress(r.address)).to.equal(r.address);
          }
          if (r.status !== null) {
            expect(WAYPOINT_SITE_STATUS).to.include(r.status);
          }
        },
      ),
      RUNS,
    );
  });

  it("reports a job's finish time only when it is a date-time", () => {
    const digits = (n) =>
      fc
        .integer({ min: 0, max: 10 ** n - 1 })
        .map((v) => String(v).padStart(n, "0"));
    const stamp = fc
      .tuple(
        digits(4),
        digits(2),
        digits(2),
        digits(2),
        digits(2),
        digits(2),
        fc.constantFrom("Z", "z", "+00:00", "-05:30", "+24:00", "", "+05:60"),
        fc.constantFrom("T", "t", " "),
      )
      .map(
        ([y, mo, d, h, mi, s, z, t]) =>
          `${y}-${mo}-${d}${t}${h}:${mi}:${s}${z}`,
      );
    fc.assert(
      fc.property(fc.oneof(stamp, fc.string({ maxLength: 40 })), (finished) => {
        const r = jobReport("beam", { id: "j1", state: "done", finished });
        expect(isDateTime(r.updated)).to.equal(true);
        expect(r.updated === finished).to.equal(isDateTime(finished));
        if (isDateTime(finished)) {
          expect(Number.isNaN(Date.parse(finished))).to.equal(false);
        }
      }),
      RUNS,
    );
  });

  it("names a Waypoint only with waypoint-schema's patterns", () => {
    const supplier = /^[a-z0-9]([a-z0-9.-]{0,251}[a-z0-9])?$/;
    const id = /^[a-z0-9][a-z0-9-]{0,62}$/;
    fc.assert(
      fc.property(
        fc.string({ maxLength: 80 }),
        fc.string({
          unit: fc.constantFrom("a", "Z", "0", ".", "-", "_", "#"),
          maxLength: 20,
        }),
        (a, b) => {
          [a, b, `${a}#${b}`, `${b}#${a}`, `${b}#${b}`].forEach((n) => {
            const parts = n.split("#");
            const want =
              parts.length === 2 &&
              supplier.test(parts[0]) &&
              id.test(parts[1]);
            expect(isWaypointName(n)).to.equal(want);
          });
        },
      ),
      RUNS,
    );
  });
});
