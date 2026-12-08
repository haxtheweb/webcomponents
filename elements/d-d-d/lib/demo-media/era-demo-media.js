/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */

/**
 * Placeholder media for the era you are building in.
 *
 * A demo insert (demoSchema) names today's placeholders in this folder. When
 * a block is inserted while the Future Traveler is in another era, each of
 * those becomes the same placeholder drawn as a small set piece from that
 * era: an 1880s WANTED poster with a reward of innovation, a 1940s "The
 * Future wants you" poster, a Gen X photocopied flyer. A meme gets a caption
 * from its time too. It is whimsy for whoever is building, so it never gets
 * in the way: the media is still plainly a placeholder and the block works
 * the same.
 *
 * The art is drawn by scripts/generate-demo-media.mjs from ERA_PIECES and the
 * era contract (hax-network-bar/lib/hax-future-traveler-registry.js,
 * haxtheweb/issues#3462). Callers pass the era in (the `hax.travelerEra`
 * setting), so this file reads nothing on its own.
 */

/** where the placeholders are served from */
export const DEMO_MEDIA_BASE =
  "https://cdn.hax.cloud/cdn/build/es6/node_modules/@haxtheweb/d-d-d/lib/demo-media/";

/** every placeholder shape: file name, pixel size, the label on its tag */
export const SHAPES = {
  "16x9": { file: "placeholder-16x9.svg", size: [1600, 900], label: "16:9" },
  "3x2": { file: "placeholder-3x2.svg", size: [600, 400], label: "3:2" },
  "3x2-b": {
    file: "placeholder-3x2-b.svg",
    size: [600, 400],
    label: "3:2 B",
    variant: "b",
  },
  "4x3": { file: "placeholder-4x3.svg", size: [400, 300], label: "4:3" },
  "2x1": { file: "placeholder-2x1.svg", size: [400, 200], label: "2:1" },
  "1x1": { file: "placeholder-1x1.svg", size: [300, 300], label: "1:1" },
  "3x4": { file: "placeholder-3x4.svg", size: [480, 640], label: "3:4" },
  person: {
    file: "placeholder-person.svg",
    size: [300, 300],
    label: "person",
    kind: "person",
  },
  stamp: {
    file: "placeholder-stamp.svg",
    size: [100, 120],
    label: "stamp",
    kind: "stamp",
  },
};

/**
 * Each era's set piece. `a` and `b` are the two lines on the poster (b is
 * the second image, for compare sliders and carousels); `meme` is the
 * caption meme-maker gets. frame, texture, backdrop and font name drawings
 * in the generator; `portrait: "oval"` hangs his portrait in a gilded frame.
 */
export const ERA_PIECES = {
  now: {
    frame: "card",
    texture: "dots",
    font: "sans",
    a: ["Your image here", "Swap in your own"],
    b: ["Another image", "Swap this one too"],
    meme: ["When the demo image", "is a placeholder"],
  },
  cave: {
    frame: "cave",
    texture: "stone",
    font: "serif",
    a: ["Paint it here", "Your idea, on the wall"],
    b: ["Hunt for an image", "Add it to the wall"],
    meme: ["Drew on the wall", "first blog post"],
  },
  egypt: {
    frame: "cartouche",
    texture: "paper",
    font: "serif",
    a: ["Write it down", "Your image, on papyrus"],
    b: ["Carry it far", "Ideas travel on paper"],
    meme: ["Wrote it down", "on paper. Revolutionary."],
  },
  phoenicia: {
    frame: "sail",
    texture: "paper",
    backdrop: "waves",
    font: "serif",
    a: ["Cargo: one image", "Ships with your idea"],
    b: ["Second shipment", "Another image aboard"],
    meme: ["Twenty-two letters", "that's the whole alphabet"],
  },
  rome: {
    frame: "tablet",
    texture: "stone",
    font: "serif",
    tracking: true,
    a: ["IMAGO HIC", "Image here"],
    b: ["IMAGO II", "Image the second"],
    meme: ["All roads", "lead to your site"],
  },
  scribes: {
    frame: "manuscript",
    texture: "paper",
    font: "serif",
    portrait: "oval",
    text: { head: "#3f2d22", sub: "#3f2d22" },
    a: ["Illuminate here", "Copied by hand, for now"],
    b: ["A second leaf", "Still copying"],
    meme: ["Copied it by hand", "no copy and paste"],
  },
  press: {
    frame: "broadsheet",
    texture: "halftone",
    font: "slab",
    a: ["EXTRA! EXTRA!", "Image to be set in type"],
    b: ["LATE EDITION", "Second image, hot off the press"],
    meme: ["Copy that", "a thousand times"],
  },
  renaissance: {
    frame: "sketch",
    texture: "paper",
    font: "serif",
    portrait: "oval",
    a: ["Studio d'immagine", "Sketch of an image to come"],
    b: ["Secondo studio", "Another dream on paper"],
    meme: ["Sketched a flying machine", "shipping soon"],
  },
  steam: {
    frame: "wanted",
    texture: "paper",
    font: "slab",
    portrait: "oval",
    tracking: true,
    a: ["WANTED", "Reward: innovation"],
    b: ["FOUND", "Innovation, full steam"],
    meme: ["Full steam ahead", "on innovation"],
  },
  nouveau: {
    frame: "nouveau",
    texture: "paper",
    font: "serif",
    portrait: "oval",
    a: ["Electric Marvels", "Your image, lit up"],
    b: ["Grand Exposition", "Another marvel"],
    meme: ["Electric light", "in every room"],
  },
  deco: {
    frame: "deco",
    texture: "lines",
    backdrop: "rays",
    font: "serif",
    portrait: "oval",
    tracking: true,
    a: ["COMING SOON", "To this very frame"],
    b: ["NOW SHOWING", "The second feature"],
    meme: ["Roaring into", "the twenties"],
  },
  wartime: {
    frame: "propaganda",
    texture: "paper",
    font: "poster",
    text: { head: "#1f2f55", sub: "#b3261e" },
    a: ["THE FUTURE WANTS YOU", "to innovate"],
    b: ["WE CAN DO IT", "together"],
    meme: ["Together we can", "overcome any obstacle"],
  },
  tomorrow: {
    frame: "fair",
    texture: "dots",
    backdrop: "rays",
    font: "sans",
    a: ["Tomorrow's picture", "today!"],
    b: ["Pavilion two", "A shared vision"],
    meme: ["The world of tomorrow", "is a shared vision"],
  },
  rainbow: {
    frame: "cassette",
    texture: "dots",
    backdrop: "rainbow",
    font: "sans",
    text: { head: "#6b3a1e", sub: "#6b3a1e" },
    a: ["Side A", "Record your own image"],
    b: ["Side B", "The remix"],
    meme: ["Recorded my own", "mixtape"],
  },
  stripes: {
    frame: "screen",
    texture: "lines",
    backdrop: "stripes",
    font: "mono",
    a: ["READY.", 'LOAD "IMAGE"'],
    b: ["RUN", "Second image loaded"],
    meme: ["Built it", "in a garage"],
  },
  neon: {
    frame: "neon",
    texture: "grid",
    backdrop: "synth",
    font: "mono",
    a: ["IMAGE.EXE", "jacking in soon"],
    b: ["IMAGE_2.EXE", "still loading"],
    meme: ["Jacked in", "logged on"],
  },
  handheld: {
    frame: "lcd",
    texture: "pixel",
    font: "pixel",
    a: ["PRESS START", "to add an image"],
    b: ["PLAYER 2", "has joined"],
    meme: ["Batteries low", "keep playing"],
  },
  genx: {
    frame: "zine",
    texture: "halftone",
    font: "poster",
    text: { head: "#2a2a28", sub: "#a81d25" },
    a: ["BREAK TO FIX", "your image goes here"],
    b: ["NOW REBUILD IT", "one piece at a time"],
    meme: ["Broke it", "now fix it"],
  },
  web: {
    frame: "window",
    texture: "tile",
    backdrop: "hazard",
    font: "serif",
    a: ["Under construction", "Image coming soon!"],
    b: ["Visitors: 000404", "Sign my guestbook"],
    meme: ["Under construction", "since 1996"],
  },
  polygon: {
    frame: "loading",
    texture: "dots",
    backdrop: "polys",
    font: "sans",
    a: ["NOW LOADING", "Image in three dimensions"],
    b: ["CONTINUE?", "Second image ready"],
    meme: ["Blew on the cartridge", "now it works"],
  },
  terminal: {
    frame: "terminal",
    texture: "scan",
    font: "mono",
    a: ["> there is no image_", "only code"],
    b: ["> image_02 found_", "wake up"],
    meme: ["There is no image", "only code"],
  },
  flash: {
    frame: "glossy",
    palette: { bg: "#dff1fb" },
    texture: "dots",
    font: "sans",
    a: ["Your image here", "Skip intro >"],
    b: ["Loading 99%", "Almost there!"],
    meme: ["Skip intro?", "Never."],
  },
  future: {
    frame: "space",
    texture: "stars",
    backdrop: "rise",
    font: "sans",
    a: ["Arriving soon", "Your image, from the future"],
    b: ["Next stop", "We build it together"],
    meme: ["We build, own,", "remix and share"],
  },
};

/** today's placeholder file names */
const FILES = new Set(Object.values(SHAPES).map((s) => s.file));
const ERA_ID = /^[a-z0-9-]{1,32}$/;

/** the URL of a placeholder file for an era ("now" or unknown is today) */
export function eraDemoMediaUrl(file, era = "now") {
  return era && era !== "now" && ERA_PIECES[era] && ERA_ID.test(era)
    ? `${DEMO_MEDIA_BASE}eras/${era}/${file}`
    : `${DEMO_MEDIA_BASE}${file}`;
}

// today's placeholder in a string: the base, then one of the file names
const TODAY = new RegExp(
  `${DEMO_MEDIA_BASE.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&")}(placeholder-[a-z0-9-]+\\.svg)`,
  "g",
);
function swap(text, era) {
  return text.replace(TODAY, (whole, file) =>
    FILES.has(file) ? eraDemoMediaUrl(file, era) : whole,
  );
}
function swapAll(value, era) {
  if (typeof value === "string") return swap(value, era);
  if (Array.isArray(value)) return value.map((v) => swapAll(v, era));
  if (value && typeof value === "object") {
    const out = {};
    for (const [k, v] of Object.entries(value)) out[k] = swapAll(v, era);
    return out;
  }
  return value;
}

/**
 * A demoSchema for the era you are building in: a new array with today's
 * placeholders swapped for that era's, and meme-maker's caption from that
 * time. Today, an unknown era or a schema with nothing to swap comes back
 * as it was given (the same array), so nothing changes for most blocks.
 * @param {Array} demoSchema the element's demoSchema
 * @param {string} era an era id (`hax.travelerEra`); "now" is today
 */
export function eraDemoSchema(demoSchema, era = "now") {
  if (!Array.isArray(demoSchema) || !era || era === "now" || !ERA_PIECES[era])
    return demoSchema;
  return demoSchema.map((item) => {
    if (!item || typeof item !== "object") return item;
    const next = swapAll(item, era);
    if (next.tag === "meme-maker" && next.properties && ERA_PIECES[era].meme) {
      const [top, bottom] = ERA_PIECES[era].meme;
      next.properties = {
        ...next.properties,
        topText: top,
        bottomText: bottom,
      };
    }
    return next;
  });
}
