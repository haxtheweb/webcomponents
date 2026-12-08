import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  DEMO_MEDIA_BASE,
  SHAPES,
  ERA_PIECES,
  eraDemoMediaUrl,
  eraDemoSchema,
} from "../../elements/d-d-d/lib/demo-media/era-demo-media.js";
import { HAX_TRAVELER_REGISTRY } from "../../elements/hax-network-bar/lib/hax-future-traveler-registry.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const MEDIA = path.join(root, "elements/d-d-d/lib/demo-media");

test("demo media: every era in the contract has a set piece, and only those", () => {
  assert.deepEqual(
    Object.keys(ERA_PIECES).sort(),
    Object.keys(HAX_TRAVELER_REGISTRY).sort(),
  );
  for (const [era, piece] of Object.entries(ERA_PIECES)) {
    assert.equal(piece.a.length, 2, `${era} a`);
    assert.equal(piece.b.length, 2, `${era} b`);
    assert.equal(piece.meme.length, 2, `${era} meme`);
  }
});

test("demo media: every era has every shape drawn (node scripts/generate-demo-media.mjs)", () => {
  for (const era of Object.keys(ERA_PIECES))
    for (const { file } of Object.values(SHAPES)) {
      const f =
        era === "now" ? path.join(MEDIA, file) : path.join(MEDIA, "eras", era, file);
      assert.ok(fs.existsSync(f), `missing ${path.relative(root, f)}`);
    }
});

test("demo media: today and unknown eras leave the schema as it was", () => {
  const schema = [
    { tag: "simple-img", properties: { src: `${DEMO_MEDIA_BASE}placeholder-3x2.svg` } },
  ];
  assert.equal(eraDemoSchema(schema, "now"), schema);
  assert.equal(eraDemoSchema(schema, "atlantis"), schema);
  assert.equal(eraDemoSchema(schema, undefined), schema);
  assert.equal(eraDemoSchema(undefined, "steam"), undefined);
});

test("demo media: another era swaps placeholders everywhere, and only placeholders", () => {
  const schema = [
    {
      tag: "lrndesign-timeline",
      properties: {
        events: [{ imagesrc: `${DEMO_MEDIA_BASE}placeholder-3x4.svg` }],
        link: "https://haxtheweb.org/",
      },
      content: `<media-image source="${DEMO_MEDIA_BASE}placeholder-1x1.svg"></media-image>`,
    },
  ];
  const got = eraDemoSchema(schema, "steam");
  assert.notEqual(got, schema);
  assert.equal(
    got[0].properties.events[0].imagesrc,
    `${DEMO_MEDIA_BASE}eras/steam/placeholder-3x4.svg`,
  );
  assert.equal(got[0].properties.link, "https://haxtheweb.org/");
  assert.ok(got[0].content.includes(`${DEMO_MEDIA_BASE}eras/steam/placeholder-1x1.svg`));
  // the stored schema is untouched
  assert.equal(
    schema[0].properties.events[0].imagesrc,
    `${DEMO_MEDIA_BASE}placeholder-3x4.svg`,
  );
  // a file that is not one of ours stays put
  const other = eraDemoSchema(
    [{ tag: "x", properties: { src: `${DEMO_MEDIA_BASE}placeholder-traveler.glb` } }],
    "steam",
  );
  assert.equal(other[0].properties.src, `${DEMO_MEDIA_BASE}placeholder-traveler.glb`);
});

test("demo media: a meme gets a caption from its time", () => {
  const got = eraDemoSchema(
    [{ tag: "meme-maker", properties: { topText: "a", bottomText: "b", imageUrl: `${DEMO_MEDIA_BASE}placeholder-3x2.svg` } }],
    "genx",
  );
  assert.deepEqual(
    [got[0].properties.topText, got[0].properties.bottomText],
    ERA_PIECES.genx.meme,
  );
  assert.equal(got[0].properties.imageUrl, `${DEMO_MEDIA_BASE}eras/genx/placeholder-3x2.svg`);
});

test("demo media: era URLs only take a well-formed era id", () => {
  assert.equal(eraDemoMediaUrl("placeholder-3x2.svg", "now"), `${DEMO_MEDIA_BASE}placeholder-3x2.svg`);
  assert.equal(eraDemoMediaUrl("placeholder-3x2.svg", "web"), `${DEMO_MEDIA_BASE}eras/web/placeholder-3x2.svg`);
  assert.equal(eraDemoMediaUrl("placeholder-3x2.svg", "../x"), `${DEMO_MEDIA_BASE}placeholder-3x2.svg`);
});
