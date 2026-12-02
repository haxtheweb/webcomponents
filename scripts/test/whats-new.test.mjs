// The What's New pipeline (elements/app-hax/whats-new): entries are
// validated, only ready ones reach the feed, and source-only fields
// (version, status, notes, the capture recipe) never ship.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  validate,
  buildFeed,
  readSource,
  check,
} from "../../elements/app-hax/whats-new/whats-new.mjs";

const TYPE = {
  uuid: "1d0d9f37-8a0d-4b35-98c5-5a2612df1370",
  key: "feature",
  label: "Feature",
  description: "Something new.",
  icon: "icons:stars",
  color: "--ddd-primary-8",
  ink: "black",
  order: 1,
};
const entry = (over = {}) => ({
  uuid: "8d80b1ee-82b8-4a37-9912-e0c430195761",
  slug: "my-workbench",
  kind: "update",
  type: TYPE.uuid,
  version: "26.12.0",
  status: "ready",
  label: "Your workbench",
  description: "Pick up where you left off.",
  links: [],
  ...over,
});

test("the committed entries are valid and the shipped feed matches them", () => {
  assert.deepEqual(check(), []);
});

test("a clean source has no problems", () => {
  assert.deepEqual(validate({ types: [TYPE], items: [entry()] }), []);
});

test("updates need a version, tips must not have one", () => {
  const problems = validate({
    types: [TYPE],
    items: [
      entry({ version: undefined }),
      entry({
        uuid: "df67c908-db56-48b4-a7f9-1246cf3c485e",
        slug: "a-tip",
        kind: "tip",
        version: "26.12.0",
      }),
    ],
  });
  assert.ok(problems.some((p) => p.includes("release version")));
  assert.ok(problems.some((p) => p.includes("tips have no version")));
});

test("screenshots need alt text and a captured file", () => {
  const problems = validate(
    {
      types: [TYPE],
      items: [
        entry({ visual: { mode: "screenshot", file: "my-workbench.webp" } }),
      ],
    },
    { visualExists: () => false },
  );
  assert.ok(problems.some((p) => p.includes("alt text")));
  assert.ok(problems.some((p) => p.includes("run capture")));
});

test("unknown types, duplicate slugs and New prefixes are caught", () => {
  const problems = validate({
    types: [TYPE],
    items: [
      entry({ label: "New workbench" }),
      entry({
        uuid: "df67c908-db56-48b4-a7f9-1246cf3c485e",
        type: "9b331c9c-bf93-40c3-be82-ccc3f34975a5",
      }),
    ],
  });
  assert.ok(problems.some((p) => p.includes('start with "New"')));
  assert.ok(problems.some((p) => p.includes("duplicate slug")));
  assert.ok(problems.some((p) => p.includes("not a type uuid")));
});

test("the feed has ready entries only, newest release first, tips last, no version", () => {
  const { feed } = buildFeed({
    types: [TYPE],
    items: [
      entry({ slug: "older", version: "26.11.0" }),
      entry({
        uuid: "df67c908-db56-48b4-a7f9-1246cf3c485e",
        slug: "a-tip",
        kind: "tip",
        version: undefined,
      }),
      entry({
        uuid: "9252affd-6004-43e7-9f19-9121e51e7260",
        slug: "newer",
        version: "26.12.0",
        notes: "internal",
        visual: {
          mode: "screenshot",
          file: "newer.webp",
          alt: "A picture",
          capture: { path: "/demo" },
        },
      }),
      entry({
        uuid: "9c250f30-dc39-4127-ba2b-52ee8f3ac431",
        slug: "draft",
        status: "draft",
      }),
    ],
  });
  assert.deepEqual(
    feed.items.map((e) => e.slug),
    ["newer", "older", "a-tip"],
  );
  const text = JSON.stringify(feed);
  for (const hidden of ["version", "status", "notes", "capture", "26.1"]) {
    assert.ok(!text.includes(hidden), `${hidden} leaked into the feed`);
  }
  assert.deepEqual(feed.items[0].visual, {
    mode: "screenshot",
    file: "newer.webp",
    alt: "A picture",
  });
});

test("translations ship only for served entries", () => {
  const src = {
    types: [TYPE],
    items: [entry(), entry({
      uuid: "9c250f30-dc39-4127-ba2b-52ee8f3ac431",
      slug: "draft",
      status: "draft",
    })],
    locales: {
      es: {
        "8d80b1ee-82b8-4a37-9912-e0c430195761": { label: "Tu banco" },
        "9c250f30-dc39-4127-ba2b-52ee8f3ac431": { label: "Borrador" },
      },
    },
  };
  assert.deepEqual(buildFeed(src).locales, {
    es: { "8d80b1ee-82b8-4a37-9912-e0c430195761": { label: "Tu banco" } },
  });
});

test("the committed source reads", () => {
  const src = readSource();
  assert.equal(src.types.length, 6);
  assert.ok(src.items.length > 0);
});
