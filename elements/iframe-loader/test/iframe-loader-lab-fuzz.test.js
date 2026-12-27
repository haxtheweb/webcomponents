/**
 * Property tests for what a lab's host serves and what a page stores about it
 * (haxtheweb/issues#3496), ported from djfusco/cyber-hax-kit
 * test/lab-embed-fuzz.test.js (Apache-2.0). Whatever arrives: nothing throws,
 * a lab is always on its supplier's own origin and never the page's, it is
 * the one its reference names, one that needs more than its author approved
 * never resolves, and a plain address never hears about the page.
 */
import { assert } from "@open-wc/testing";
import fc from "fast-check";
import { isOrigin } from "../lib/lab/lab-protocol.js";
import {
  HEIGHT,
  approvalFor,
  checkForWorkbench,
  frameAttributes,
  resolveLab,
} from "../lib/lab/lab-resolve.js";
import {
  approvalOf,
  needsGrowth,
  parseApproved,
} from "../lib/lab/lab-supplier.js";
import { fuzzConfig } from "../../../scripts/test-setup/fuzz-config.mjs";

const RUNS = fuzzConfig({ defaultSeed: 20261225, defaultRuns: 150 });
const SITE = "https://site.example.edu";
const LABS = "https://labs.example.edu";
const M = `${LABS}/.well-known/lab-supplier.json`;
const HOST = "labs.example.edu";

const nasty = fc.constantFrom(
  "__proto__",
  "constructor",
  "prototype",
  "toString",
  "hasOwnProperty",
);
const bigString = fc.oneof(
  fc.string({ maxLength: 40 }),
  fc.string({ unit: "binary", maxLength: 40 }),
  fc.nat(5000).map((n) => "A".repeat(n)),
  fc.constantFrom(
    "\u0000\u001b[31m",
    "‮evil",
    "<img src=x onerror=alert(1)>",
    "\r\n",
    "\ud800",
    "😀".repeat(300),
  ),
);
// addresses an attacker or a careless paste could give
const hostileUrl = fc.oneof(
  fc.constantFrom(
    M,
    `${LABS}/soc/`,
    `${SITE}/.well-known/lab-supplier.json`,
    `${SITE}/.well-known/hax-lab.json`,
    `${SITE}/labs/`,
    `blob:${LABS}/abc`,
    `blob:${SITE}/abc`,
    "data:text/html,<script>1</script>",
    "javascript:alert(1)",
    "file:///etc/passwd",
    "http://labs.example.edu/",
    "http://localhost:5173/.well-known/lab-supplier.json",
    "http://127.0.0.1:5173/labs/soc/",
    "https://user:pw@labs.example.edu/.well-known/lab-supplier.json",
    "https://evil.example/.well-known/lab-supplier.json",
    "https://labs.example.edu/.well-known/lab-supplier.json?x=1",
    "https://labs.example.edu/.well-known/lab-supplier.json#frag",
    "HTTPS://LABS.EXAMPLE.EDU/.well-known/lab-supplier.json",
    "https://labs.example.edu/.well-known/kit-supplier.json",
    "https://xn--80ak6aa92e.com/",
    "https://[::1]/",
    "\u0000https://labs.example.edu/",
    "   https://labs.example.edu/soc/  ",
    "https://labs.example.edu:443/soc/",
    "https://site.example.edu:443/x",
    "",
    " ",
  ),
  fc.webUrl(),
  bigString,
);
const hostileVersion = fc.oneof(
  fc.constantFrom(
    "",
    "1.2.0",
    "1.0.0",
    "../../x",
    "%2e%2e",
    "a@b",
    "x.evil.example",
    "1.0.0#",
    " 2.0.0 ",
    "latest",
    "9".repeat(50),
  ),
  bigString,
);

// hostile supplier files: mostly valid ones with something odd, plus anything at all
const goodManifest = {
  id: "lab",
  name: "Lab",
  version: "1.2.0",
  url: `${LABS}/v/`,
  versions: `${LABS}/{version}/`,
  size: { minHeight: 600, aspect: "16:9" },
  needs: { network: ["self"], localAI: false, camera: false },
  protocol: [1],
  goals: [{ id: "g", label: "G" }],
};
const identity = (machineName = HOST) => ({
  name: "Labs",
  machineName,
  owner: "Labs",
});
const wrap = (lab) => ({ labSupplier: 1, identity: identity(), labs: [lab] });
const value = fc.oneof(
  bigString,
  fc.anything({ maxDepth: 2 }),
  hostileUrl,
  fc.constantFrom(
    NaN,
    Infinity,
    -1,
    0,
    1e12,
    null,
    true,
    [],
    {},
    ["self"],
    ["*"],
    ["null"],
  ),
);
const fieldName = fc.oneof(
  fc.constantFrom(...Object.keys(goodManifest)),
  nasty,
  fc.string({ maxLength: 8 }),
);
const hostileLabOf = fc.oneof(
  fc.tuple(fieldName, value).map(([k, v]) => ({ ...goodManifest, [k]: v })),
  fc
    .tuple(fc.dictionary(fieldName, value, { maxKeys: 5 }))
    .map(([d]) => ({ ...goodManifest, ...d })),
  fc
    .record(
      {
        needs: fc.record(
          {
            network: fc.oneof(
              fc.array(fc.oneof(fc.constant("self"), hostileUrl), {
                maxLength: 5,
              }),
              value,
            ),
            localAI: value,
            camera: value,
          },
          { requiredKeys: [] },
        ),
      },
      { requiredKeys: [] },
    )
    .map((o) => ({ ...goodManifest, ...o })),
  fc
    .record({
      versions: fc.oneof(
        hostileUrl,
        fc.constantFrom(
          "https://{version}.example.edu/",
          `${LABS}{version}`,
          `${LABS}/{version}/../../x`,
          "https://evil.example/{version}",
          `${LABS}/{version}@evil.example/`,
        ),
      ),
    })
    .map((o) => ({ ...goodManifest, ...o })),
);
// the top of a supplier file, hostile: another supplier's name, a default that isn't listed, the old shapes
const hostileTop = fc.oneof(
  fc.constant({}),
  fc.record(
    {
      identity: fc.oneof(
        value,
        fc.constant(identity("evil.example")),
        fc.constant(identity("LABS.EXAMPLE.EDU")),
        fc.constant({ ...identity(), icon: "https://cdn.example/i.svg" }),
      ),
    },
    { requiredKeys: [] },
  ),
  fc.record({
    default: fc.oneof(value, fc.constantFrom("lab", "nope", "__proto__")),
  }),
  fc.constantFrom(
    { labSupplier: 2 },
    { labSupplier: undefined, haxLab: 1, publisher: { name: "P" } },
    { labSupplier: "1" },
  ),
);
const hostileManifest = fc.oneof(
  fc
    .tuple(hostileLabOf, hostileTop)
    .map(([lab, top]) => JSON.stringify({ ...wrap(lab), ...top })),
  // a "__proto__" key arrives as an own key, the way JSON.parse keeps it
  fc.constant(
    JSON.stringify(wrap(goodManifest)).replace(
      /^\{/,
      '{"__proto__":{"polluted":true},',
    ),
  ),
  fc.constant(
    JSON.stringify(wrap(goodManifest)).replace(
      '"needs":',
      '"needs":{"__proto__":{"localAI":true}},"x":',
    ),
  ),
  fc.anything().map((v) => {
    try {
      return JSON.stringify(v) ?? "null";
    } catch {
      return "null";
    }
  }),
  bigString,
);
// what a page stores as the lab and its approval: references and records, hostile or stale
const hostileRef = fc.oneof(
  fc.constantFrom(
    "",
    "lab",
    `${HOST}#lab`,
    ` ${HOST}#lab `,
    `${HOST}#nope`,
    "evil.example#lab",
    `${HOST.toUpperCase()}#lab`,
    `${HOST}#lab#x`,
    "#lab",
    `${HOST}#`,
    "__proto__",
    `${HOST}#__proto__`,
    "a/b",
  ),
  bigString,
);
const hostileApproved = fc.oneof(
  fc.constant(""),
  fc
    .record(
      {
        lab: fc.oneof(fc.constant(`${HOST}#lab`), hostileRef, value),
        sha256: fc.oneof(fc.constant("a".repeat(64)), value),
        needs: fc.oneof(
          fc.constant(null),
          value,
          fc.record(
            {
              network: fc.oneof(
                fc.array(fc.oneof(fc.constant("self"), hostileUrl), {
                  maxLength: 4,
                }),
                value,
              ),
              localAI: value,
              camera: value,
            },
            { requiredKeys: [] },
          ),
        ),
        protocol: value,
      },
      { requiredKeys: [] },
    )
    .map((o) => JSON.stringify(o)),
  fc.constant(JSON.stringify(approvalOf(`${HOST}#lab`, goodManifest, ""))),
  fc.constant(
    '{"lab":"labs.example.edu#lab","needs":{"__proto__":{"localAI":true}}}',
  ),
  bigString,
);
const fetchBody = (body) => async () => ({
  ok: true,
  status: 200,
  headers: new Map(),
  text: async () => body,
});

function assertSafe(r, { manifest, pageOrigin = SITE, approved = "" }) {
  assert.equal(typeof r, "object");
  assert.equal({}.polluted, undefined, "Object.prototype untouched");
  if (!r.ok) {
    assert.equal(typeof r.error, "string");
    return;
  }
  const u = new URL(r.labUrl);
  assert.ok(u.protocol === "https:" || u.protocol === "http:", r.labUrl);
  assert.ok(isOrigin(r.labOrigin) && u.origin === r.labOrigin, r.labUrl);
  assert.notEqual(r.labOrigin, pageOrigin, "never the page origin");
  assert.ok(!u.username && !u.password);
  if (u.protocol === "http:")
    assert.ok(
      ["localhost", "127.0.0.1", "[::1]"].includes(
        new URL(pageOrigin).hostname,
      ),
      "http on this computer only from a page on this computer",
    );
  if (r.mode === "supplier") {
    assert.equal(
      r.labOrigin,
      new URL(manifest).origin,
      "a supplier file's lab stays on its origin",
    );
    assert.equal(
      r.machineName,
      new URL(manifest).hostname,
      "machineName is the host the file came from",
    );
    assert.equal(r.ref, `${r.machineName}#${r.lab}`);
    // a lab that needs more than the page approved never resolves
    const rec = parseApproved(approved);
    if (rec && rec.lab === r.ref) {
      assert.equal(r.approvedOk, true);
      const n = r.needs;
      const now = n.known
        ? {
            needs: {
              ...(n.network === null ? {} : { network: n.network }),
              localAI: n.localAI,
              camera: n.camera,
            },
          }
        : {};
      assert.equal(needsGrowth(rec.needs, now, r.labOrigin).length, 0);
    } else
      assert.equal(
        r.approvedOk,
        false,
        "only a record for this lab approves it",
      );
  } else {
    assert.equal(r.mode, "plain");
    assert.equal(r.protocol, false);
    assert.equal(r.localAI, false);
  }
  assert.ok(typeof r.name === "string" && r.name.length <= 120);
  assert.ok(
    Number.isInteger(r.minHeight) &&
      r.minHeight >= 0 &&
      r.minHeight <= HEIGHT.max,
  );
  assert.ok(
    r.aspect === null ||
      (r.aspect.length === 2 &&
        r.aspect.every((n) => Number.isInteger(n) && n > 0)),
  );
  for (const localNetwork of [true, false]) {
    const a = frameAttributes(r, { pageOrigin, localNetwork });
    const speaks = r.mode === "supplier" && r.protocol;
    assert.equal(
      a.allow.includes("local-network"),
      speaks ? r.localAI === true : r.mode === "plain" && localNetwork,
    );
    assert.deepEqual(
      new URL(a.src).searchParams.getAll("hax-lab-host"),
      speaks ? [pageOrigin] : [],
    );
    assert.equal(new URL(a.src).origin, r.labOrigin);
    assert.ok(!/camera|microphone|geolocation|\*/.test(a.allow));
  }
}

describe("lab supplier files, hostile", () => {
  // found by the nightly hunt (haxtheweb/issues#3576, haxtheweb/issues#3577):
  // half a surrogate pair can't be URL-encoded, so it must never be put in an address
  for (const [label, version] of [
    ["a lone high surrogate", "\ud800"],
    ["a lone low surrogate", "\udc00"],
    ["a good version, then half a pair", "1.2.0\ud800"],
  ])
    it(`pinned: a lab version of ${label} is refused, not thrown`, async () => {
      const body = JSON.stringify(wrap({ ...goodManifest, version }));
      const opts = { pageOrigin: SITE, fetchImpl: fetchBody(body) };
      const lab = `${HOST}#lab`;

      const r = await resolveLab({ supplier: M, lab }, opts);
      assert.deepEqual([r.ok, r.error], [false, "supplier-invalid"]);

      const plain = await resolveLab(
        { supplier: M, lab, src: `${LABS}/soc/` },
        opts,
      );
      assertSafe(plain, { manifest: M });
      assert.deepEqual(
        [plain.ok, plain.mode, plain.fallbackFrom],
        [true, "plain", "supplier-invalid"],
      );

      const c = await checkForWorkbench({ supplier: M, lab }, opts);
      assert.deepEqual([c.ok, c.error], [false, "supplier-invalid"]);
    });

  it("hostile supplier files: resolution never throws and never leaves the supplier's origin", async () => {
    await fc.assert(
      fc.asyncProperty(
        hostileManifest,
        hostileVersion,
        hostileRef,
        hostileApproved,
        async (body, version, lab, approved) => {
          const r = await resolveLab(
            { supplier: M, version, lab, approved },
            { pageOrigin: SITE, fetchImpl: fetchBody(body) },
          );
          assertSafe(r, { manifest: M, approved });
          if (r.ok) {
            const want = typeof lab === "string" ? lab.trim() : "";
            if (want)
              assert.ok(
                want === r.ref,
                "a version 1 page gets the lab its full reference names, never another",
              );
          }
        },
      ),
      RUNS,
    );
  });

  it("hostile supplier files with a Tier 0 src: a fallback is still safe, and a changed lab never falls back", async () => {
    await fc.assert(
      fc.asyncProperty(
        hostileManifest,
        hostileUrl,
        hostileApproved,
        async (body, src, approved) => {
          const r = await resolveLab(
            { supplier: M, src, approved },
            { pageOrigin: SITE, fetchImpl: fetchBody(body) },
          );
          assertSafe(r, { manifest: M, approved });
          if (r.ok && r.mode === "plain") {
            assert.equal(typeof r.fallbackFrom, "string");
            assert.notEqual(r.fallbackFrom, "lab-changed");
          }
        },
      ),
      RUNS,
    );
  });

  it("hostile Workbench checks: never throw, and approve only a lab the file lists, with its own needs", async () => {
    await fc.assert(
      fc.asyncProperty(
        hostileManifest,
        hostileRef,
        hostileApproved,
        async (body, lab, approved) => {
          const c = await checkForWorkbench(
            { supplier: M, lab, approved },
            { pageOrigin: SITE, fetchImpl: fetchBody(body) },
          );
          assert.equal(typeof c.ok, "boolean");
          assert.equal({}.polluted, undefined);
          if (!c.ok) return assert.equal(typeof c.error, "string");
          assert.ok(["new", "approved", "grew"].includes(c.status));
          assert.match(c.sha256, /^[0-9a-f]{64}$/);
          for (const l of c.labs) {
            assert.ok(
              l.tags.every((t) =>
                ["progress", "computer", "camera", "own-origin"].includes(t),
              ),
            );
            assert.ok(
              ["", "free", "free-with-upgrades", "paid"].includes(l.cost),
            );
            const a = approvalFor(c, l.ref);
            const rec = parseApproved(a.approved);
            assert.deepEqual(
              [a.lab, a.supplier, rec.lab, rec.sha256],
              [l.ref, M, l.ref, c.sha256],
            );
            // approving what it needs now: checked again, it asks for nothing more
            const again = await checkForWorkbench(
              { supplier: M, lab: a.lab, approved: a.approved },
              { pageOrigin: SITE, fetchImpl: fetchBody(body) },
            );
            assert.equal(again.status, "approved");
          }
          assert.equal(approvalFor(c, "evil.example#lab"), null);
        },
      ),
      RUNS,
    );
  });

  it("hostile attributes: any supplier, version and src, on any page origin", async () => {
    const pageOrigin = fc.constantFrom(
      SITE,
      LABS,
      "http://localhost:8130",
      "https://localhost:8443",
      "null",
      "",
    );
    await fc.assert(
      fc.asyncProperty(
        hostileUrl,
        hostileVersion,
        hostileUrl,
        pageOrigin,
        async (manifest, version, src, page) => {
          // whatever the address, the lab origin answers with a good file for it
          const body = (() => {
            try {
              const u = new URL(manifest);
              const lab = {
                ...goodManifest,
                url: `${u.origin}/v/`,
                versions: `${u.origin}/{version}/`,
              };
              return JSON.stringify({
                labSupplier: 1,
                identity: identity(u.hostname),
                labs: [lab],
              });
            } catch {
              return "{}";
            }
          })();
          const r = await resolveLab(
            { supplier: manifest, version, src },
            { pageOrigin: page, fetchImpl: fetchBody(body) },
          );
          assertSafe(r, { manifest, pageOrigin: page });
          if (
            r.ok &&
            r.mode === "supplier" &&
            version &&
            version.trim() &&
            version.trim() !== "1.2.0"
          ) {
            assert.ok(
              r.labUrl.includes(encodeURIComponent(version.trim())),
              "the pinned version is the one used",
            );
          }
        },
      ),
      RUNS,
    );
  });

  // supplier files of many labs: good, hostile and duplicate entries, any reference asked for
  const listEntry = (id) =>
    fc.oneof(
      fc.constant({ ...goodManifest, id }),
      fc
        .tuple(fieldName, value)
        .map(([k, v]) => ({ ...goodManifest, id, [k]: v })),
      fc.constantFrom(
        { ...goodManifest, id, url: "https://evil.example/v/" },
        { ...goodManifest, id, icon: "https://cdn.example/i.svg" },
        { ...goodManifest, id, versions: "https://evil.example/{version}/" },
        {
          ...goodManifest,
          id,
          needs: { network: ["self", "https://ai.example"], localAI: true },
        },
        {
          ...goodManifest,
          id,
          license: { id: "MIT", url: "https://opensource.org/license/mit" },
        },
      ),
    );
  const labIds = fc.constantFrom("a", "b", "c", "lab");
  const hostileList = fc
    .oneof(
      fc
        .array(fc.tuple(labIds, fc.nat()), { maxLength: 6 })
        .chain((ids) => fc.tuple(...ids.map(([id]) => listEntry(id)))),
      fc.nat(60).map((n) =>
        Array.from({ length: n }, (_, i) => ({
          ...goodManifest,
          id: `l-${i}`,
        })),
      ),
    )
    .chain((labs) =>
      fc.oneof(
        fc.constant({
          labSupplier: 1,
          identity: { ...identity(), url: "https://anywhere.example/" },
          labs,
        }),
        fc.constantFrom("a", "b", "c", "lab", "l-3").map((d) => ({
          labSupplier: 1,
          identity: identity(),
          default: d,
          labs,
        })),
        fc
          .tuple(
            fc.constantFrom(
              "labSupplier",
              "identity",
              "labs",
              "default",
              "__proto__",
            ),
            value,
          )
          .map(([k, v]) => ({
            labSupplier: 1,
            identity: identity(),
            labs,
            [k]: v,
          })),
      ),
    )
    .map((m) => JSON.stringify(m));
  const hostileLab = fc.oneof(
    labIds.map((id) => `${HOST}#${id}`),
    labIds,
    fc.constantFrom(
      "",
      ` ${HOST}#a `,
      `${HOST}#l-0`,
      `${HOST}#l-55`,
      `${HOST}#__proto__`,
      `evil.example#a`,
      `${HOST}#A`,
      "a/b",
    ),
    bigString,
  );

  it("hostile supplier files of many labs: the lab the reference names, or the default; every rule applies to its entry", async () => {
    await fc.assert(
      fc.asyncProperty(
        hostileList,
        hostileLab,
        hostileVersion,
        async (body, lab, version) => {
          const r = await resolveLab(
            { supplier: M, lab, version },
            { pageOrigin: SITE, fetchImpl: fetchBody(body) },
          );
          assertSafe(r, { manifest: M });
          if (!r.ok) return;
          const m = JSON.parse(body);
          const want = typeof lab === "string" ? lab.trim() : "";
          if (want)
            assert.equal(r.ref, want, "the lab asked for, never another");
          else if (m.default !== undefined)
            assert.equal(r.lab, m.default, "no id: the default");
          else
            assert.equal(
              m.labs.length,
              1,
              "no id and no default: only with one lab listed",
            );
          const ids = m.labs.map((l) => l.id);
          assert.equal(
            new Set(ids).size,
            ids.length,
            "never from a list with a duplicate id",
          );
          assert.ok(m.labs.length <= 100);
          const e = m.labs.find((l) => l.id === r.lab);
          assert.equal(
            r.currentVersion,
            e.version,
            "the needs and version are that entry's",
          );
        },
      ),
      RUNS,
    );
  });
});
