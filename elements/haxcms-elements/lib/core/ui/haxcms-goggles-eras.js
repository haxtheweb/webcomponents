/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { readPreference } from "@haxtheweb/utils/lib/user-preferences.js";

/**
 * How each era feels. The Future Traveler's mark keeps the era he was left
 * in (hax-future-traveler-mark). That era gives the system its sounds,
 * goggles on or off: a button push, a save, a cancel, a coin and the rest
 * are played the way that era would have played them (playHaxSound). With
 * the goggles on, it also tints them (band, glass and lens, and the
 * buttons on the pod).
 *
 * Today ("now") is HAX as it ships: the mascot's own colors and the
 * Future Traveler's own sounds. Every era, today included, is synthesized
 * here with the Web Audio API, so there are no audio files to ship or
 * license, and nothing loads until a sound is wanted.
 *
 * Colors per era:
 * - band: the strap and frame around the whole system (behind the pod)
 * - lens: the lit rim, the glass tint and what the lens points at
 * - button / ink: a pod button's surface and its text; pressed swaps them
 * Each pair is kept at 4.5:1 or better for text (ink on button) and 3:1 or
 * better for the lit rim against the band (haxcms-goggles-eras.test.js).
 */
export const HAX_GOGGLES_ERA_FEEL = {
  now: {
    short: "eraNow",
    band: "#1d5e3c",
    lens: "#2fd3e0",
    button: "#262626",
    ink: "#ffffff",
  },
  // torchlight on stone: ochre and fire
  cave: {
    short: "eraCave",
    band: "#3a2a1e",
    lens: "#f2a33a",
    button: "#5a3a22",
    ink: "#f0dfc2",
  },
  // painted gold, lapis and the sun disc of Ra
  egypt: {
    short: "eraEgypt",
    band: "#1a2b4a",
    lens: "#e8b33a",
    button: "#1f5fa8",
    ink: "#ffffff",
  },
  // royal purple and the sea
  phoenicia: {
    short: "eraPhoenicia",
    band: "#2a1f3d",
    lens: "#4aa8c9",
    button: "#6a2c70",
    ink: "#fff6e0",
  },
  // dressed stone, laurel gold and imperial red
  rome: {
    short: "eraRome",
    band: "#4a3d2c",
    lens: "#c9a227",
    button: "#9b1c1c",
    ink: "#f6efdd",
  },
  // dark wood, gold leaf and an illuminated blue
  scribes: {
    short: "eraScribes",
    band: "#3f2d22",
    lens: "#d9ad3c",
    button: "#1f4e8c",
    ink: "#f3e9cf",
  },
  // black ink and the red second color
  press: {
    short: "eraPress",
    band: "#1a1a1a",
    lens: "#e05a4f",
    button: "#b3261e",
    ink: "#ffffff",
  },
  // red chalk on toned paper
  renaissance: {
    short: "eraRenaissance",
    band: "#5a3a22",
    lens: "#e6d2a8",
    button: "#8a3b22",
    ink: "#fff3dc",
  },
  // sepia paper and brass: typewriter keys, a bell, a burst of steam
  steam: {
    short: "eraSteam",
    band: "#3d2b1f",
    lens: "#d9a441",
    button: "#5a4230",
    ink: "#f1e3c2",
  },
  // teal and gold: a music box
  nouveau: {
    short: "eraNouveau",
    band: "#1f3f3b",
    lens: "#e0bf5a",
    button: "#2f6f6a",
    ink: "#f3ecd6",
  },
  // black and gold: a jazz vibraphone, a muted horn
  deco: {
    short: "eraDeco",
    band: "#101010",
    lens: "#d4af37",
    button: "#1f1f1f",
    ink: "#d4af37",
  },
  // olive and signal yellow: a telegraph key and radio static
  wartime: {
    short: "eraWartime",
    band: "#3a4019",
    lens: "#ffd24a",
    button: "#4b5320",
    ink: "#efe3c4",
  },
  // space-age navy and orange: a theremin
  tomorrow: {
    short: "eraTomorrow",
    band: "#1a2a44",
    lens: "#e8742c",
    button: "#1f5f66",
    ink: "#fff7df",
  },
  // brown, orange and gold: a wah clavinet
  rainbow: {
    short: "eraRainbow",
    band: "#6b3a1e",
    lens: "#f2b632",
    button: "#4a2814",
    ink: "#f6e7c1",
  },
  // corporate blue and white: an FM marimba jingle
  stripes: {
    short: "eraStripes",
    band: "#0f3a7a",
    lens: "#ffffff",
    button: "#262626",
    ink: "#ffffff",
  },
  // night purple, pink and cyan: a synthwave saw
  neon: {
    short: "eraNeon",
    band: "#120024",
    lens: "#ff4fb0",
    button: "#1e0b3a",
    ink: "#2fe6ff",
  },
  // four greens: two square-wave channels
  handheld: {
    short: "eraHandheld",
    band: "#0f380f",
    lens: "#9bbc0f",
    button: "#306230",
    ink: "#e0f8d0",
  },
  // a red cap and dark shades: a guitar through a loud amp
  genx: {
    short: "eraGenx",
    band: "#2a2a28",
    lens: "#ff4a55",
    button: "#101317",
    ink: "#ffffff",
  },
  // navy, highlighter yellow and gray bevel buttons: MIDI and a modem
  web: {
    short: "eraWeb",
    band: "#1b1b8f",
    lens: "#ffff66",
    button: "#c0c0c0",
    ink: "#000000",
  },
  // console gray and polygon teal: a glassy FM bell with an echo
  polygon: {
    short: "eraPolygon",
    band: "#22252b",
    lens: "#7be3dc",
    button: "#3b4049",
    ink: "#ffffff",
  },
  // ink outline, cartoon yellow and blue: pops, boings, a slide whistle
  flash: {
    short: "eraFlash",
    band: "#111111",
    lens: "#ffe14d",
    button: "#2f9bd8",
    ink: "#111111",
  },
  // black and green phosphor: terminal beeps
  terminal: {
    short: "eraTerminal",
    band: "#000000",
    lens: "#33ff66",
    button: "#0a1f0d",
    ink: "#33ff66",
  },
  // today's colors heading into deep space
  future: {
    short: "eraFuture",
    band: "#0b1030",
    lens: "#2fd3e0",
    button: "#bc204b",
    ink: "#ffffff",
  },
};

/** the custom properties the goggles' own styles read their colors from */
const FEEL_PROPS = {
  band: "--haxcms-goggles-band",
  lens: "--haxcms-goggles-lens",
  button: "--haxcms-goggles-button",
  ink: "--haxcms-goggles-button-ink",
};

/** the feel of an era; anything unknown is today */
export function eraFeel(era) {
  return HAX_GOGGLES_ERA_FEEL[era] || HAX_GOGGLES_ERA_FEEL.now;
}

/**
 * Tint the goggles for an era. Today clears the properties so the goggles'
 * own defaults (the mascot's colors) show through.
 */
export function applyEraFeel(host, era) {
  if (!host || !host.style) {
    return;
  }
  const feel = HAX_GOGGLES_ERA_FEEL[era];
  Object.keys(FEEL_PROPS).forEach((key) => {
    if (feel && era !== "now") {
      host.style.setProperty(FEEL_PROPS[key], feel[key]);
    } else {
      host.style.removeProperty(FEEL_PROPS[key]);
    }
  });
}

/**
 * The sounds HAX plays, folded to the ones an era voices: a button push
 * (click), a save (success), a cancel or failure (error), a coin, the
 * goggles going on (goggles-on) and off (goggles-off), arriving in a time
 * period (travel), opening and closing (quiet), undo, redo, a warning,
 * a delete and a small achievement.
 */
export function soundKind(sound) {
  switch (sound) {
    case "goggles-on":
      return "on";
    case "goggles-off":
      return "off";
    case "travel":
    case "time-travel":
      return "travel";
    case "open":
    case "close":
    case "undo":
    case "redo":
    case "delete":
    case "achievement":
      return sound;
    case "warn":
    case "warning":
      return "warn";
    case "click":
    case "click2":
      return "click";
    case "success":
      return "success";
    case "coin":
    case "coin2":
      return "coin";
    default:
      return "error";
  }
}

// one context for every sound: browsers limit how many a page may open
let ctx = null;
function audio() {
  if (!ctx) {
    const Ctx = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!Ctx) {
      return null;
    }
    ctx = new Ctx();
  }
  if (ctx.state === "suspended" && ctx.resume) {
    ctx.resume().catch(() => {});
  }
  return ctx;
}

/** as loud as the recorded sounds, which play at a tenth */
const LOUD = 0.12;
const note = (n) => 440 * Math.pow(2, (n - 69) / 12);

/**
 * One voice: an oscillator through an envelope (and a filter, when given).
 * o: { type, f (Hz), to (Hz to glide to), at (s), len (s), vol, attack,
 * vib (Hz of vibrato), depth (Hz of it), filter: { type, f, to, q } }
 */
function tone(c, out, o) {
  const t = c.currentTime + (o.at || 0);
  const len = o.len || 0.1;
  const osc = c.createOscillator();
  osc.type = o.type || "sine";
  osc.frequency.setValueAtTime(o.f, t);
  if (o.to) {
    osc.frequency.exponentialRampToValueAtTime(o.to, t + len);
  }
  if (o.vib) {
    const lfo = c.createOscillator();
    const amt = c.createGain();
    lfo.frequency.value = o.vib;
    amt.gain.value = o.depth || 6;
    lfo.connect(amt).connect(osc.frequency);
    lfo.start(t);
    lfo.stop(t + len + 0.05);
  }
  const env = c.createGain();
  const vol = (o.vol || 1) * LOUD;
  const attack = o.attack || 0.005;
  env.gain.setValueAtTime(0.0001, t);
  env.gain.exponentialRampToValueAtTime(vol, t + attack);
  env.gain.exponentialRampToValueAtTime(0.0001, t + len);
  let node = osc;
  if (o.filter) {
    const f = c.createBiquadFilter();
    f.type = o.filter.type || "lowpass";
    f.Q.value = o.filter.q || 1;
    f.frequency.setValueAtTime(o.filter.f, t);
    if (o.filter.to) {
      f.frequency.exponentialRampToValueAtTime(o.filter.to, t + len);
    }
    node.connect(f);
    node = f;
  }
  node.connect(env).connect(out);
  osc.start(t);
  osc.stop(t + len + 0.05);
  return (o.at || 0) + len;
}

/** a burst of noise (steam, static, a key striking), filtered */
function noise(c, out, o) {
  const t = c.currentTime + (o.at || 0);
  const len = o.len || 0.05;
  const buf = c.createBuffer(1, Math.ceil(c.sampleRate * len), c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  const src = c.createBufferSource();
  src.buffer = buf;
  const f = c.createBiquadFilter();
  f.type = o.type || "bandpass";
  f.Q.value = o.q || 1;
  f.frequency.setValueAtTime(o.f || 2000, t);
  if (o.to) {
    f.frequency.exponentialRampToValueAtTime(o.to, t + len);
  }
  const env = c.createGain();
  env.gain.setValueAtTime((o.vol || 1) * LOUD, t);
  env.gain.exponentialRampToValueAtTime(0.0001, t + len);
  src.connect(f).connect(env).connect(out);
  src.start(t);
  src.stop(t + len);
  return (o.at || 0) + len;
}

/** an echo, for eras that had reverb in the box */
function echo(c, out, time = 0.18, back = 0.35) {
  const d = c.createDelay(1);
  d.delayTime.value = time;
  const fb = c.createGain();
  fb.gain.value = back;
  const mix = c.createGain();
  mix.gain.value = 1;
  mix.connect(out);
  mix.connect(d);
  d.connect(fb).connect(d);
  d.connect(out);
  return mix;
}

/** a run of notes, one after another: [midi, length in seconds] */
const run = (c, out, notes, o = {}) => {
  let at = o.at || 0;
  notes.forEach(([n, len]) => {
    tone(c, out, { ...o, f: note(n), at: at, len: (len || 0.1) * 1.6 });
    at += len || 0.1;
  });
  return at;
};

/**
 * Each era's four sounds. Every recipe gets (context, output) and returns
 * how long it lasts in seconds.
 */
const VOICES = {
  // today: the Future Traveler's own voice, a clean soft tone (the same
  // instrument as his shimmer, his arrival and the rest of today's sounds)
  now: {
    // a soft glass tap
    click: (c, o) =>
      Math.max(
        tone(c, o, { f: note(84), len: 0.06, vol: 0.5 }),
        tone(c, o, { f: note(96), len: 0.03, vol: 0.15 }),
      ),
    // a quick rise to the octave
    success: (c, o) =>
      run(
        c,
        o,
        [
          [72, 0.06],
          [79, 0.06],
          [84, 0.24],
        ],
        { vol: 0.6 },
      ),
    // two soft notes, down
    error: (c, o) =>
      run(
        c,
        o,
        [
          [74, 0.1],
          [67, 0.22],
        ],
        { vol: 0.55 },
      ),
    // two quick bright notes
    coin: (c, o) =>
      run(
        c,
        o,
        [
          [84, 0.05],
          [91, 0.18],
        ],
        { vol: 0.55 },
      ),
  },
  steam: {
    // a typewriter key strikes
    click: (c, o) =>
      Math.max(
        noise(c, o, { f: 3200, q: 2, len: 0.04, vol: 0.9 }),
        tone(c, o, { type: "square", f: 140, len: 0.03, vol: 0.4 }),
      ),
    // the carriage bell
    success: (c, o) =>
      Math.max(
        tone(c, o, { f: 2093, len: 0.9, vol: 0.7 }),
        tone(c, o, { f: 5243, len: 0.5, vol: 0.25 }),
      ),
    // a valve lets off steam
    error: (c, o) => noise(c, o, { f: 4000, to: 900, q: 0.7, len: 0.45 }),
    // a register drawer: a strike and the bell
    coin: (c, o) => {
      noise(c, o, { f: 2500, q: 2, len: 0.04 });
      return tone(c, o, { f: 1760, at: 0.05, len: 0.5, vol: 0.6 });
    },
  },
  nouveau: {
    // music box: one tine plucked
    click: (c, o) => tone(c, o, { type: "triangle", f: note(91), len: 0.25 }),
    success: (c, o) =>
      run(
        c,
        o,
        [
          [84, 0.09],
          [88, 0.09],
          [91, 0.09],
          [96, 0.3],
        ],
        { type: "triangle" },
      ),
    error: (c, o) =>
      run(
        c,
        o,
        [
          [87, 0.14],
          [80, 0.35],
        ],
        { type: "triangle" },
      ),
    coin: (c, o) =>
      run(
        c,
        o,
        [
          [91, 0.07],
          [96, 0.25],
        ],
        { type: "triangle" },
      ),
  },
  deco: {
    // a vibraphone bar, shimmering
    click: (c, o) =>
      tone(c, o, { f: note(79), len: 0.3, vib: 6, depth: 4, vol: 0.8 }),
    // a major seventh, rolled
    success: (c, o) => {
      [60, 64, 67, 71].forEach((n, i) =>
        tone(c, o, { f: note(n + 12), at: i * 0.05, len: 0.9, vib: 5 }),
      );
      return 1.05;
    },
    // a muted horn: wah-wah, down
    error: (c, o) =>
      run(
        c,
        o,
        [
          [55, 0.22],
          [52, 0.4],
        ],
        { type: "sawtooth", filter: { f: 300, to: 1200, q: 6 }, vol: 0.7 },
      ),
    coin: (c, o) =>
      run(
        c,
        o,
        [
          [76, 0.08],
          [83, 0.35],
        ],
        { vib: 6 },
      ),
  },
  tomorrow: {
    // a theremin blip
    click: (c, o) =>
      tone(c, o, { f: 880, to: 1320, len: 0.12, vib: 7, depth: 12 }),
    // falling back to earth
    error: (c, o) =>
      tone(c, o, {
        f: 990,
        to: 220,
        len: 0.6,
        vib: 6,
        depth: 18,
        attack: 0.03,
      }),
    coin: (c, o) =>
      tone(c, o, { f: 1320, to: 2640, len: 0.3, vib: 8, depth: 20 }),
  },
  rainbow: {
    // a clavinet through a wah
    click: (c, o) =>
      tone(c, o, {
        type: "sawtooth",
        f: note(57),
        len: 0.12,
        filter: { type: "bandpass", f: 500, to: 2400, q: 5 },
      }),
    success: (c, o) =>
      run(
        c,
        o,
        [
          [57, 0.08],
          [60, 0.08],
          [64, 0.08],
          [69, 0.3],
        ],
        {
          type: "sawtooth",
          filter: { type: "bandpass", f: 600, to: 3000, q: 4 },
        },
      ),
    error: (c, o) =>
      tone(c, o, {
        type: "sawtooth",
        f: note(52),
        to: note(45),
        len: 0.5,
        filter: { type: "bandpass", f: 2400, to: 400, q: 5 },
      }),
    coin: (c, o) =>
      run(
        c,
        o,
        [
          [69, 0.07],
          [76, 0.2],
        ],
        {
          type: "sawtooth",
          filter: { type: "bandpass", f: 800, to: 3000, q: 4 },
        },
      ),
  },
  stripes: {
    // an FM marimba: a body and a bright overtone that dies fast
    click: (c, o) =>
      Math.max(
        tone(c, o, { f: note(76), len: 0.18 }),
        tone(c, o, { f: note(76) * 4, len: 0.04, vol: 0.3 }),
      ),
    // the corporate jingle
    success: (c, o) => {
      [72, 79, 84].forEach((n, i) => {
        tone(c, o, { f: note(n), at: i * 0.12, len: 0.4 });
        tone(c, o, { f: note(n) * 4, at: i * 0.12, len: 0.05, vol: 0.3 });
      });
      return 0.65;
    },
    error: (c, o) =>
      run(
        c,
        o,
        [
          [64, 0.15],
          [57, 0.35],
        ],
        {},
      ),
    coin: (c, o) =>
      run(
        c,
        o,
        [
          [84, 0.08],
          [91, 0.25],
        ],
        {},
      ),
  },
  neon: {
    // two detuned saws through a closing filter
    click: (c, o) => {
      tone(c, o, {
        type: "sawtooth",
        f: note(69),
        len: 0.1,
        filter: { f: 3000, to: 400 },
      });
      return tone(c, o, {
        type: "sawtooth",
        f: note(69) * 1.008,
        len: 0.1,
        filter: { f: 3000, to: 400 },
      });
    },
    // an arpeggio into the night, echoing
    success: (c, o) => {
      const wet = echo(c, o, 0.16, 0.35);
      run(
        c,
        wet,
        [
          [57, 0.08],
          [64, 0.08],
          [69, 0.08],
          [72, 0.08],
          [76, 0.25],
        ],
        { type: "sawtooth", filter: { f: 4000, to: 800 }, vol: 0.7 },
      );
      return 1.1;
    },
    error: (c, o) =>
      tone(c, o, {
        type: "sawtooth",
        f: note(57),
        to: note(33),
        len: 0.5,
        filter: { f: 2400, to: 200 },
      }),
    coin: (c, o) => {
      const wet = echo(c, o, 0.12, 0.3);
      run(
        c,
        wet,
        [
          [76, 0.06],
          [81, 0.2],
        ],
        { type: "sawtooth", filter: { f: 5000, to: 1200 }, vol: 0.7 },
      );
      return 0.7;
    },
  },
  handheld: {
    // two square-wave channels, nothing else
    click: (c, o) =>
      tone(c, o, { type: "square", f: note(84), len: 0.04, vol: 0.4 }),
    success: (c, o) =>
      run(
        c,
        o,
        [
          [72, 0.07],
          [76, 0.07],
          [79, 0.07],
          [84, 0.07],
          [88, 0.2],
        ],
        { type: "square", vol: 0.4 },
      ),
    error: (c, o) =>
      run(
        c,
        o,
        [
          [60, 0.1],
          [55, 0.1],
          [48, 0.25],
        ],
        { type: "square", vol: 0.4 },
      ),
    coin: (c, o) =>
      run(
        c,
        o,
        [
          [86, 0.06],
          [93, 0.22],
        ],
        { type: "square", vol: 0.4 },
      ),
  },
  web: {
    // a General MIDI woodblock tick
    click: (c, o) =>
      tone(c, o, { type: "triangle", f: 1200, to: 900, len: 0.05 }),
    // modem chirps, then the handshake lands on a chord
    success: (c, o) => {
      [1270, 2225, 1270, 2225].forEach((f, i) =>
        tone(c, o, { f: f, at: i * 0.06, len: 0.06, vol: 0.4 }),
      );
      [60, 64, 67].forEach((n) =>
        tone(c, o, { type: "triangle", f: note(n + 12), at: 0.28, len: 0.5 }),
      );
      return 0.8;
    },
    // the line drops: a busy tone
    error: (c, o) => {
      tone(c, o, { f: 480, len: 0.2, vol: 0.5 });
      return tone(c, o, { f: 620, len: 0.2, vol: 0.5 });
    },
    coin: (c, o) =>
      run(
        c,
        o,
        [
          [79, 0.07],
          [84, 0.2],
        ],
        { type: "triangle" },
      ),
  },
  polygon: {
    // a glassy bell
    click: (c, o) =>
      Math.max(
        tone(c, o, { f: note(81), len: 0.2, vol: 0.7 }),
        tone(c, o, { f: note(81) * 3.5, len: 0.08, vol: 0.25 }),
      ),
    // shimmering upward, in a big room
    success: (c, o) => {
      const wet = echo(c, o, 0.21, 0.45);
      [69, 76, 81, 88].forEach((n, i) => {
        tone(c, wet, { f: note(n), at: i * 0.08, len: 0.6, vol: 0.6 });
        tone(c, wet, {
          f: note(n) * 3.5,
          at: i * 0.08,
          len: 0.1,
          vol: 0.15,
        });
      });
      return 1.4;
    },
    // a low thud from the disc tray
    error: (c, o) =>
      Math.max(
        tone(c, o, { f: 110, to: 55, len: 0.35 }),
        noise(c, o, { type: "lowpass", f: 400, len: 0.12, vol: 0.6 }),
      ),
    coin: (c, o) => {
      const wet = echo(c, o, 0.15, 0.35);
      run(
        c,
        wet,
        [
          [88, 0.06],
          [93, 0.25],
        ],
        { vol: 0.6 },
      );
      return 0.8;
    },
  },
  flash: {
    // a cartoon pop
    click: (c, o) => tone(c, o, { f: 1400, to: 300, len: 0.07 }),
    // a slide whistle, up
    success: (c, o) =>
      tone(c, o, {
        f: 500,
        to: 2000,
        len: 0.5,
        vib: 9,
        depth: 25,
        attack: 0.03,
      }),
    // a boing
    error: (c, o) =>
      tone(c, o, {
        type: "triangle",
        f: 300,
        to: 120,
        len: 0.5,
        vib: 14,
        depth: 40,
      }),
    coin: (c, o) => {
      tone(c, o, { f: 900, to: 1400, len: 0.08 });
      return tone(c, o, { f: 1400, to: 2100, at: 0.08, len: 0.15 });
    },
  },
  terminal: {
    // a key, then the bell
    click: (c, o) =>
      tone(c, o, { type: "square", f: 1000, len: 0.025, vol: 0.3 }),
    success: (c, o) => {
      tone(c, o, { type: "square", f: 880, len: 0.06, vol: 0.3 });
      return tone(c, o, {
        type: "square",
        f: 1320,
        at: 0.09,
        len: 0.08,
        vol: 0.3,
      });
    },
    error: (c, o) =>
      tone(c, o, { type: "square", f: 220, len: 0.3, vol: 0.35 }),
    coin: (c, o) =>
      run(
        c,
        o,
        [
          [84, 0.04],
          [88, 0.04],
          [91, 0.1],
        ],
        { type: "square", vol: 0.3 },
      ),
  },
};

/**
 * The goggles going on and coming off, in every era, today included.
 */
const ENGAGE = {
  // a soft shimmer up, and back down
  now: {
    on: (c, o) => {
      tone(c, o, { f: 520, to: 1040, len: 0.35, attack: 0.04, vol: 0.6 });
      return run(
        c,
        o,
        [
          [84, 0.06],
          [88, 0.06],
          [91, 0.25],
        ],
        { at: 0.18, vol: 0.5 },
      );
    },
    off: (c, o) =>
      Math.max(
        tone(c, o, { f: 1040, to: 400, len: 0.4, attack: 0.02, vol: 0.6 }),
        run(
          c,
          o,
          [
            [91, 0.06],
            [84, 0.2],
          ],
          { vol: 0.4 },
        ),
      ),
  },
  // brass clamps shut, the boiler builds pressure; off: it vents
  steam: {
    on: (c, o) => {
      tone(c, o, { type: "square", f: 90, len: 0.06, vol: 0.5 });
      noise(c, o, { f: 600, to: 3800, q: 0.8, len: 0.5, at: 0.05, vol: 0.6 });
      return tone(c, o, { f: 1760, at: 0.5, len: 0.6, vol: 0.5 });
    },
    off: (c, o) => {
      noise(c, o, { f: 3800, to: 500, q: 0.7, len: 0.6, vol: 0.8 });
      return tone(c, o, {
        type: "square",
        f: 80,
        at: 0.55,
        len: 0.08,
        vol: 0.5,
      });
    },
  },
  // the music box winds up and plays; off: it winds down
  nouveau: {
    on: (c, o) => {
      for (let i = 0; i < 5; i++) {
        noise(c, o, { f: 5000, q: 6, len: 0.02, at: i * 0.05, vol: 0.5 });
      }
      return run(
        c,
        o,
        [
          [79, 0.09],
          [84, 0.09],
          [88, 0.09],
          [91, 0.35],
        ],
        { type: "triangle", at: 0.28 },
      );
    },
    off: (c, o) =>
      run(
        c,
        o,
        [
          [91, 0.1],
          [88, 0.14],
          [84, 0.2],
          [79, 0.4],
        ],
        { type: "triangle" },
      ),
  },
  // a harp glissando up the stairs of the ballroom; off: back down
  deco: {
    on: (c, o) =>
      run(
        c,
        o,
        [60, 62, 64, 67, 69, 72, 74, 76, 79, 84].map((n) => [n, 0.035]),
        { type: "triangle", vol: 0.7 },
      ) + 0.3,
    off: (c, o) =>
      run(
        c,
        o,
        [84, 79, 76, 74, 72, 69, 67, 64, 62, 60].map((n) => [n, 0.035]),
        { type: "triangle", vol: 0.7 },
      ) + 0.3,
  },
  // the theremin whoops into orbit, two beeps; off: it powers down
  tomorrow: {
    on: (c, o) => {
      tone(c, o, { f: 300, to: 1500, len: 0.5, vib: 7, depth: 20 });
      tone(c, o, { f: 1500, at: 0.55, len: 0.07, vol: 0.6 });
      return tone(c, o, { f: 1500, at: 0.68, len: 0.07, vol: 0.6 });
    },
    off: (c, o) =>
      tone(c, o, {
        f: 1500,
        to: 150,
        len: 0.7,
        vib: 5,
        depth: 15,
        attack: 0.02,
      }),
  },
  // a wah chord opens up; off: it closes
  rainbow: {
    on: (c, o) => {
      [57, 61, 64].forEach((n) =>
        tone(c, o, {
          type: "sawtooth",
          f: note(n),
          len: 0.6,
          vol: 0.5,
          filter: { type: "bandpass", f: 400, to: 3200, q: 4 },
        }),
      );
      return 0.65;
    },
    off: (c, o) => {
      [57, 61, 64].forEach((n) =>
        tone(c, o, {
          type: "sawtooth",
          f: note(n - 5),
          len: 0.6,
          vol: 0.5,
          filter: { type: "bandpass", f: 3200, to: 300, q: 4 },
        }),
      );
      return 0.65;
    },
  },
  // the tube set thumps on and the jingle plays; off: the picture shrinks to a dot
  stripes: {
    on: (c, o) => {
      tone(c, o, { f: 60, to: 40, len: 0.15, vol: 0.8 });
      [72, 76, 79, 84].forEach((n, i) => {
        tone(c, o, { f: note(n), at: 0.12 + i * 0.09, len: 0.35 });
        tone(c, o, {
          f: note(n) * 4,
          at: 0.12 + i * 0.09,
          len: 0.04,
          vol: 0.3,
        });
      });
      return 0.8;
    },
    off: (c, o) => {
      tone(c, o, { f: 2400, to: 200, len: 0.25, vol: 0.5 });
      return tone(c, o, {
        type: "square",
        f: 70,
        at: 0.22,
        len: 0.05,
        vol: 0.4,
      });
    },
  },
  // a synth riser into the night; off: the filter falls shut
  neon: {
    on: (c, o) => {
      const wet = echo(c, o, 0.18, 0.3);
      tone(c, wet, {
        type: "sawtooth",
        f: note(45),
        to: note(57),
        len: 0.8,
        attack: 0.3,
        filter: { f: 200, to: 5000, q: 6 },
      });
      return 1.2;
    },
    off: (c, o) =>
      tone(c, o, {
        type: "sawtooth",
        f: note(57),
        to: note(33),
        len: 0.8,
        filter: { f: 5000, to: 150, q: 6 },
      }),
  },
  // power switch, then a boot chirp; off: the screen fades with a blip down
  handheld: {
    on: (c, o) => {
      tone(c, o, { type: "square", f: 60, len: 0.03, vol: 0.4 });
      return run(
        c,
        o,
        [
          [83, 0.06],
          [95, 0.3],
        ],
        { type: "square", at: 0.25, vol: 0.4 },
      );
    },
    off: (c, o) =>
      tone(c, o, {
        type: "square",
        f: note(84),
        to: note(48),
        len: 0.3,
        vol: 0.4,
      }),
  },
  // dialing in: modem tones and a chord; off: the click of hanging up
  web: {
    on: (c, o) => {
      [1070, 1270, 2025, 2225, 1270, 2225].forEach((f, i) =>
        tone(c, o, { f: f, at: i * 0.05, len: 0.05, vol: 0.35 }),
      );
      noise(c, o, { f: 2500, q: 0.5, len: 0.15, at: 0.3, vol: 0.35 });
      [60, 64, 67, 72].forEach((n) =>
        tone(c, o, { type: "triangle", f: note(n), at: 0.47, len: 0.5 }),
      );
      return 1;
    },
    off: (c, o) => {
      tone(c, o, { type: "triangle", f: note(72), to: note(60), len: 0.3 });
      return tone(c, o, {
        type: "square",
        f: 90,
        at: 0.3,
        len: 0.04,
        vol: 0.5,
      });
    },
  },
  // a deep whoosh opens into a bell chord in a big room; off: the room empties
  polygon: {
    on: (c, o) => {
      const wet = echo(c, o, 0.24, 0.45);
      noise(c, wet, {
        type: "lowpass",
        f: 200,
        to: 2000,
        len: 0.5,
        vol: 0.5,
      });
      [57, 64, 69, 76].forEach((n, i) => {
        tone(c, wet, { f: note(n), at: 0.35 + i * 0.03, len: 0.9, vol: 0.5 });
        tone(c, wet, {
          f: note(n) * 3.5,
          at: 0.35 + i * 0.03,
          len: 0.12,
          vol: 0.12,
        });
      });
      return 1.8;
    },
    off: (c, o) => {
      const wet = echo(c, o, 0.24, 0.4);
      [76, 69, 64, 57].forEach((n, i) =>
        tone(c, wet, { f: note(n), at: i * 0.06, len: 0.4, vol: 0.4 }),
      );
      noise(c, o, {
        type: "lowpass",
        f: 2000,
        to: 150,
        len: 0.5,
        at: 0.2,
        vol: 0.4,
      });
      return 1.2;
    },
  },
  // a zip up and a pop; off: a zip down
  flash: {
    on: (c, o) => {
      tone(c, o, { f: 300, to: 2400, len: 0.25, vib: 12, depth: 30 });
      return tone(c, o, { f: 1800, to: 400, at: 0.27, len: 0.08 });
    },
    off: (c, o) =>
      tone(c, o, {
        type: "triangle",
        f: 2400,
        to: 200,
        len: 0.35,
        vib: 12,
        depth: 30,
      }),
  },
  // a power hum and the ready beep; off: a beep, then the line goes quiet
  terminal: {
    on: (c, o) => {
      tone(c, o, { type: "sawtooth", f: 60, len: 0.4, attack: 0.1, vol: 0.2 });
      return tone(c, o, {
        type: "square",
        f: 1000,
        at: 0.45,
        len: 0.12,
        vol: 0.3,
      });
    },
    off: (c, o) => {
      tone(c, o, { type: "square", f: 1000, len: 0.08, vol: 0.3 });
      return tone(c, o, {
        type: "square",
        f: 500,
        at: 0.12,
        len: 0.12,
        vol: 0.3,
      });
    },
  },
};

/*
 * The rest of an era's sounds, from its instrument: opening and closing
 * (quiet), undo and redo, a warning, a delete, and a small achievement.
 * Each era plays them on the instrument it already voices with.
 */
const INSTRUMENT = {
  now: { root: 72, vol: 0.6 },
  steam: { root: 72, bell: 2.76 },
  nouveau: { root: 79, type: "triangle" },
  deco: { root: 67, vib: 5, depth: 4 },
  tomorrow: { root: 72, vib: 6, depth: 10 },
  rainbow: {
    root: 57,
    type: "sawtooth",
    filter: { type: "bandpass", f: 700, to: 2600, q: 4 },
  },
  stripes: { root: 72, bell: 4 },
  neon: {
    root: 69,
    type: "sawtooth",
    filter: { f: 3200, to: 800 },
    echo: [0.15, 0.3],
    vol: 0.7,
  },
  handheld: { root: 72, type: "square", vol: 0.4 },
  web: { root: 72, type: "triangle" },
  polygon: { root: 69, bell: 3.5, echo: [0.2, 0.4], vol: 0.7 },
  flash: { root: 72, slide: true },
  terminal: { root: 76, type: "square", vol: 0.3 },
  cave: { root: 69, type: "triangle", vib: 5, depth: 3 },
  egypt: { root: 69, type: "triangle", bell: 2 },
  phoenicia: { root: 67, type: "triangle", vib: 4, depth: 2 },
  rome: {
    root: 60,
    type: "sawtooth",
    filter: { f: 900, to: 1800, q: 2 },
    vol: 0.6,
  },
  scribes: { root: 62, vib: 4, depth: 2 },
  press: { root: 72, bell: 3 },
  renaissance: {
    root: 67,
    type: "triangle",
    filter: { f: 2400, to: 900 },
  },
  genx: {
    root: 52,
    type: "sawtooth",
    filter: { f: 1400, to: 600 },
    vol: 0.6,
  },
  future: { root: 76, echo: [0.12, 0.25], vol: 0.6 },
};

/** notes on an era's instrument: [midi, seconds], starting at `at` */
function play(c, out, I, notes, o = {}) {
  const dest = I.echo ? echo(c, out, I.echo[0], I.echo[1]) : out;
  let at = o.at || 0;
  notes.forEach(([n, len]) => {
    const f = note(n);
    const v = (I.vol || 1) * (o.vol || 1);
    tone(c, dest, {
      type: I.type || "sine",
      f: I.slide ? f * 0.75 : f,
      to: I.slide ? f : undefined,
      at: at,
      len: len * 1.6,
      vol: v,
      vib: I.vib,
      depth: I.depth,
      filter: I.filter,
    });
    if (I.bell) {
      tone(c, dest, { f: f * I.bell, at: at, len: 0.05, vol: v * 0.3 });
    }
    at += len;
  });
  return at + (I.echo ? 0.4 : 0.1);
}

function fromInstrument(era, kind) {
  const I = INSTRUMENT[era];
  if (!I) {
    return null;
  }
  const r = I.root;
  switch (kind) {
    // a quiet step up, a quiet step down
    case "open":
      return (c, o) =>
        play(
          c,
          o,
          I,
          [
            [r + 12, 0.05],
            [r + 19, 0.08],
          ],
          { vol: 0.45 },
        );
    case "close":
      return (c, o) =>
        play(
          c,
          o,
          I,
          [
            [r + 19, 0.05],
            [r + 12, 0.08],
          ],
          { vol: 0.45 },
        );
    // stepping back, stepping forward
    case "undo":
      return (c, o) =>
        play(
          c,
          o,
          I,
          [
            [r + 16, 0.06],
            [r + 12, 0.06],
            [r + 7, 0.1],
          ],
          { vol: 0.6 },
        );
    case "redo":
      return (c, o) =>
        play(
          c,
          o,
          I,
          [
            [r + 7, 0.06],
            [r + 12, 0.06],
            [r + 16, 0.1],
          ],
          { vol: 0.6 },
        );
    // a minor third, twice: careful
    case "warn":
      return (c, o) =>
        play(c, o, I, [
          [r + 19, 0.12],
          [r + 16, 0.12],
          [r + 19, 0.12],
          [r + 16, 0.2],
        ]);
    // swept away, then a low thunk
    case "delete":
      return (c, o) => {
        noise(c, o, { f: 3500, to: 300, q: 0.8, len: 0.3, vol: 0.5 });
        return play(c, o, I, [[r - 12, 0.15]], { at: 0.26 });
      };
    // a small bright run and a sparkle
    case "achievement":
      return (c, o) => {
        const end = play(c, o, I, [
          [r + 12, 0.06],
          [r + 16, 0.06],
          [r + 19, 0.06],
          [r + 24, 0.25],
        ]);
        tone(c, o, { f: note(r + 36), at: 0.2, len: 0.3, vol: 0.25 });
        return end;
      };
    default:
      return null;
  }
}

/* 1940s: the war effort. A bugle, a field drum, a field radio, a siren. */
// a bugle plays only its harmonics: C4 G4 C5 E5 G5 C6
const bugle = (c, out, notes, o = {}) => {
  let at = o.at || 0;
  notes.forEach(([n, len, cents]) => {
    const f = note(n) * Math.pow(2, (cents || 0) / 1200);
    tone(c, out, {
      type: "sawtooth",
      f: f,
      at: at,
      len: len * 1.3,
      attack: 0.03,
      vib: 5,
      depth: 3,
      vol: 0.55 * (o.vol || 1),
      filter: { f: 1700, q: 1.2 },
    });
    tone(c, out, {
      type: "square",
      f: f,
      at: at,
      len: len * 1.3,
      attack: 0.03,
      vol: 0.12 * (o.vol || 1),
      filter: { f: 1200 },
    });
    at += len;
  });
  return at + 0.1;
};
// one stroke of a field drum
const snare = (c, out, at = 0, vol = 1) => {
  noise(c, out, { f: 2200, q: 0.6, len: 0.09, at: at, vol: 0.9 * vol });
  return tone(c, out, {
    type: "triangle",
    f: 200,
    to: 150,
    at: at,
    len: 0.06,
    vol: 0.5 * vol,
  });
};
// a roll that builds
const roll = (c, out, len = 0.5, at = 0) => {
  const hits = Math.round(len / 0.035);
  for (let i = 0; i < hits; i++) {
    snare(c, out, at + i * 0.035, 0.3 + (0.7 * i) / hits);
  }
  return at + len;
};
// metal on metal: dog tags, a medal
const clink = (c, out, at = 0, vol = 1) => {
  tone(c, out, { f: 3150, at: at, len: 0.18, vol: 0.4 * vol });
  return tone(c, out, { f: 4730, at: at, len: 0.12, vol: 0.25 * vol });
};
// Morse on the field radio: "." and "-"
const morse = (c, out, code, at = 0, f = 650) => {
  code.split("").forEach((s) => {
    const len = s === "-" ? 0.18 : 0.06;
    tone(c, out, {
      type: "square",
      f: f,
      at: at,
      len: len,
      vol: 0.35,
      filter: { f: 1400 },
    });
    at += len + 0.06;
  });
  return at;
};
const WARTIME = {
  // a field drum stroke
  click: (c, o) => snare(c, o, 0, 0.8) + 0.05,
  // a flam, then the bugle sounds the charge up to a held top note
  success: (c, o) => {
    snare(c, o, 0, 0.6);
    snare(c, o, 0.03, 1);
    return bugle(
      c,
      o,
      [
        [67, 0.11],
        [72, 0.11],
        [76, 0.11],
        [79, 0.45],
      ],
      { at: 0.08 },
    );
  },
  // the bugle falls, sour at the bottom, and a muffled drum
  error: (c, o) => {
    const end = bugle(c, o, [
      [76, 0.16],
      [72, 0.16],
      [67, 0.4, -45],
    ]);
    noise(c, o, { type: "lowpass", f: 300, len: 0.25, at: 0.5, vol: 0.7 });
    return end;
  },
  // dog tags
  coin: (c, o) => {
    clink(c, o, 0);
    return clink(c, o, 0.08, 0.8) + 0.05;
  },
  // the field radio's tubes warm up, then Morse for V: dot dot dot dash
  on: (c, o) => {
    tone(c, o, {
      type: "sawtooth",
      f: 60,
      to: 120,
      len: 0.5,
      attack: 0.2,
      vol: 0.25,
      filter: { f: 300 },
    });
    noise(c, o, { f: 1500, q: 1.5, len: 0.2, at: 0.3, vol: 0.4 });
    return morse(c, o, "...-", 0.45);
  },
  // squelch, then the tubes power down
  off: (c, o) => {
    noise(c, o, { f: 1500, q: 1.5, len: 0.15, vol: 0.6 });
    return tone(c, o, {
      type: "sawtooth",
      f: 220,
      to: 50,
      at: 0.12,
      len: 0.5,
      vol: 0.3,
      filter: { f: 600 },
    });
  },
  // the air raid siren, wound up and down
  warn: (c, o) => {
    const t = c.currentTime;
    const osc = c.createOscillator();
    const env = c.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(280, t);
    osc.frequency.exponentialRampToValueAtTime(720, t + 0.55);
    osc.frequency.exponentialRampToValueAtTime(300, t + 1.2);
    const f = c.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.value = 1500;
    env.gain.setValueAtTime(0.0001, t);
    env.gain.exponentialRampToValueAtTime(LOUD * 0.5, t + 0.2);
    env.gain.exponentialRampToValueAtTime(0.0001, t + 1.2);
    osc.connect(f).connect(env).connect(o);
    osc.start(t);
    osc.stop(t + 1.25);
    return 1.25;
  },
  // a far-off artillery thump
  delete: (c, o) => {
    noise(c, o, { type: "lowpass", f: 400, to: 80, len: 0.5, vol: 1 });
    return tone(c, o, { f: 90, to: 35, len: 0.45, vol: 0.9 });
  },
  // a footlocker latch, a quiet one
  open: (c, o) =>
    noise(c, o, { type: "highpass", f: 3000, len: 0.03, vol: 0.4 }) + 0.05,
  close: (c, o) => {
    noise(c, o, { type: "highpass", f: 2500, len: 0.03, vol: 0.4 });
    return (
      noise(c, o, {
        type: "highpass",
        f: 2500,
        len: 0.03,
        at: 0.05,
        vol: 0.3,
      }) + 0.05
    );
  },
  // two bugle notes, back and forward
  undo: (c, o) =>
    bugle(
      c,
      o,
      [
        [72, 0.09],
        [67, 0.14],
      ],
      { vol: 0.6 },
    ),
  redo: (c, o) =>
    bugle(
      c,
      o,
      [
        [67, 0.09],
        [72, 0.14],
      ],
      { vol: 0.6 },
    ),
  // a medal: the bugle's top three and a clink
  achievement: (c, o) => {
    const end = bugle(
      c,
      o,
      [
        [72, 0.08],
        [76, 0.08],
        [79, 0.25],
      ],
      { vol: 0.7 },
    );
    clink(c, o, 0.3, 0.8);
    return end;
  },
};

/* 1960s: the World's Fair. A brass pickup, celesta over an organ chord. */
const worldsFair = (c, out, big = false) => {
  const wet = echo(c, out, 0.2, 0.35);
  // ba-da-DAAH
  [
    [67, 0, 0.1],
    [67, 0.12, 0.1],
    [72, 0.24, big ? 0.9 : 0.6],
  ].forEach(([n, at, len]) =>
    tone(c, wet, {
      type: "sawtooth",
      f: note(n),
      at: at,
      len: len,
      attack: 0.02,
      vol: 0.45,
      filter: { f: 2200, q: 1 },
    }),
  );
  // the organ: a major ninth, with a slow wobble
  [60, 64, 67, 71, 74].forEach((n) => {
    [1, 2, 3].forEach((h, i) =>
      tone(c, wet, {
        f: note(n) * h,
        at: 0.24,
        len: big ? 1.6 : 1.2,
        attack: 0.08,
        vib: 6,
        depth: 2,
        vol: [0.22, 0.1, 0.05][i],
      }),
    );
  });
  // the celesta runs up over it, and one high star
  [72, 76, 79, 83, 86, 88].forEach((n, i) => {
    tone(c, wet, { f: note(n), at: 0.3 + i * 0.07, len: 0.35, vol: 0.4 });
    tone(c, wet, {
      f: note(n) * 4,
      at: 0.3 + i * 0.07,
      len: 0.05,
      vol: 0.15,
    });
  });
  tone(c, wet, { f: note(96), at: 0.8, len: 0.6, vol: 0.3 });
  return big ? 2.2 : 1.7;
};

/*
 * Traveling to an era: the sound of arriving there as the Future Traveler,
 * played when the time period changes.
 */
const TRAVEL = {
  now: (c, o) => {
    tone(c, o, { f: 400, to: 1600, len: 0.4, attack: 0.05, vol: 0.5 });
    return run(
      c,
      o,
      [
        [84, 0.06],
        [88, 0.06],
        [91, 0.06],
        [96, 0.3],
      ],
      { at: 0.3, vol: 0.5 },
    );
  },
  // a steam locomotive's whistle, and the engine chuffing in
  steam: (c, o) => {
    [0, 0.18, 0.36].forEach((at, i) =>
      noise(c, o, { f: 900, q: 1, len: 0.12, at: at, vol: 0.3 + i * 0.15 }),
    );
    [440, 554, 659].forEach((f) =>
      tone(c, o, {
        f: f,
        at: 0.5,
        len: 0.9,
        attack: 0.08,
        vib: 5,
        depth: 4,
        vol: 0.35,
      }),
    );
    return 1.45;
  },
  // a carousel's music box flourish, up and back
  nouveau: (c, o) =>
    run(
      c,
      o,
      [79, 83, 86, 91, 95, 91, 86, 91].map((n) => [n, 0.07]),
      { type: "triangle" },
    ) + 0.3,
  // a jazz piano "ta-da" with a horn rip
  deco: (c, o) => {
    tone(c, o, {
      type: "sawtooth",
      f: note(55),
      to: note(67),
      len: 0.25,
      vol: 0.5,
      filter: { f: 1500, q: 2 },
    });
    [60, 64, 67, 70, 74].forEach((n) =>
      tone(c, o, { type: "triangle", f: note(n), at: 0.25, len: 1, vib: 5 }),
    );
    return 1.3;
  },
  // a drum roll into the bugle
  wartime: (c, o) => {
    roll(c, o, 0.5);
    return bugle(
      c,
      o,
      [
        [60, 0.12],
        [67, 0.12],
        [72, 0.12],
        [76, 0.12],
        [79, 0.5],
      ],
      { at: 0.5 },
    );
  },
  // the World of Tomorrow, in full
  tomorrow: (c, o) => worldsFair(c, o, true),
  // disco: two kicks and a wah chord
  rainbow: (c, o) => {
    [0, 0.25].forEach((at) =>
      tone(c, o, { f: 150, to: 45, at: at, len: 0.2, vol: 1 }),
    );
    [57, 61, 64, 69].forEach((n) =>
      tone(c, o, {
        type: "sawtooth",
        f: note(n),
        at: 0.5,
        len: 0.7,
        vol: 0.4,
        filter: { type: "bandpass", f: 500, to: 3000, q: 4 },
      }),
    );
    return 1.25;
  },
  // a station ID: marimba over a synth bass
  stripes: (c, o) => {
    run(
      c,
      o,
      [
        [36, 0.2],
        [43, 0.2],
        [48, 0.4],
      ],
      { type: "square", vol: 0.3, filter: { f: 600 } },
    );
    [72, 76, 79, 84, 88].forEach((n, i) => {
      tone(c, o, { f: note(n), at: i * 0.1, len: 0.4 });
      tone(c, o, { f: note(n) * 4, at: i * 0.1, len: 0.04, vol: 0.3 });
    });
    return 0.95;
  },
  // a laser zap into an arpeggio, echoing
  neon: (c, o) => {
    tone(c, o, { type: "sawtooth", f: 3000, to: 200, len: 0.2, vol: 0.4 });
    const wet = echo(c, o, 0.14, 0.35);
    run(
      c,
      wet,
      [57, 60, 64, 69, 72, 76, 81].map((n) => [n, 0.06]),
      { type: "sawtooth", filter: { f: 4000, to: 900 }, vol: 0.6, at: 0.2 },
    );
    return 1.2;
  },
  // a cartridge clicks in, then a fast chip sweep up
  handheld: (c, o) => {
    noise(c, o, { type: "highpass", f: 2000, len: 0.04, vol: 0.5 });
    return run(
      c,
      o,
      [60, 64, 67, 72, 76, 79, 84, 88].map((n) => [n, 0.04]),
      { type: "square", vol: 0.35, at: 0.12 },
    );
  },
  // a modem connects, and a ding
  web: (c, o) => {
    noise(c, o, { f: 2400, q: 0.4, len: 0.4, vol: 0.35 });
    [1650, 1850, 1650, 1850].forEach((f, i) =>
      tone(c, o, { f: f, at: i * 0.08, len: 0.08, vol: 0.3 }),
    );
    tone(c, o, { f: note(88), at: 0.45, len: 0.6, vol: 0.6 });
    return 1.05;
  },
  // a disc spins up into a choir-like chord
  polygon: (c, o) => {
    const wet = echo(c, o, 0.25, 0.4);
    tone(c, wet, {
      type: "triangle",
      f: 80,
      to: 900,
      len: 0.5,
      vol: 0.4,
    });
    [57, 64, 69, 73, 76].forEach((n) =>
      tone(c, wet, {
        type: "sawtooth",
        f: note(n),
        at: 0.45,
        len: 1,
        attack: 0.15,
        vol: 0.25,
        filter: { f: 1400 },
      }),
    );
    return 1.9;
  },
  // rewound: zip-zip, a pop and a boing
  flash: (c, o) => {
    tone(c, o, { f: 2400, to: 400, len: 0.1 });
    tone(c, o, { f: 2400, to: 400, at: 0.12, len: 0.1 });
    tone(c, o, { f: 1400, to: 300, at: 0.26, len: 0.07 });
    return tone(c, o, {
      type: "triangle",
      f: 300,
      to: 150,
      at: 0.36,
      len: 0.4,
      vib: 14,
      depth: 40,
    });
  },
  // typing fast at the prompt, then the beep
  terminal: (c, o) => {
    for (let i = 0; i < 8; i++) {
      noise(c, o, {
        type: "highpass",
        f: 3000,
        len: 0.02,
        at: i * 0.05 + (i % 3) * 0.01,
        vol: 0.4,
      });
    }
    return tone(c, o, {
      type: "square",
      f: 1000,
      at: 0.5,
      len: 0.12,
      vol: 0.3,
    });
  },
};

/*
 * The eras before the steam age, Gen X and the future we build (the era
 * contract, haxtheweb/issues#3462). Each plays every everyday sound its own
 * way, goes on and off, and arrives.
 */
// stone on stone, low
const knock = (c, out, at = 0, vol = 1) => {
  noise(c, out, { f: 420, q: 1.4, len: 0.07, at: at, vol: 0.9 * vol });
  return tone(c, out, {
    type: "triangle",
    f: 110,
    to: 80,
    at: at,
    len: 0.08,
    vol: 0.6 * vol,
  });
};
// a hide drum
const drum = (c, out, at = 0, vol = 1) =>
  tone(c, out, {
    f: 120,
    to: 55,
    at: at,
    len: 0.3,
    attack: 0.003,
    vol: 1.2 * vol,
  });
// a fire's crackle: scattered pops
const crackle = (c, out, len = 0.6, at = 0, vol = 1) => {
  const pops = [0.02, 0.09, 0.13, 0.22, 0.31, 0.36, 0.47, 0.55];
  pops
    .filter((p) => p < len)
    .forEach((p, i) =>
      noise(c, out, {
        f: 2500 + (i % 3) * 900,
        q: 2,
        len: 0.025,
        at: at + p,
        vol: 0.5 * vol,
      }),
    );
  return at + len;
};
// a bone flute: soft triangle, breathy vibrato
const flute = (c, out, notes, o = {}) =>
  run(c, out, notes, {
    type: "triangle",
    vib: 5,
    depth: 4,
    attack: 0.03,
    vol: 0.7,
    ...o,
  });
// the sistrum, shaken
const sistrum = (c, out, at = 0, n = 3) => {
  for (let i = 0; i < n; i++) {
    noise(c, out, { f: 7000, q: 3, len: 0.05, at: at + i * 0.06, vol: 0.5 });
  }
  return at + n * 0.06;
};
// a harp or lyre string: plucked, a quick fall
const pluck = (c, out, n, at = 0, vol = 1, len = 0.5) =>
  tone(c, out, {
    type: "triangle",
    f: note(n),
    at: at,
    len: len,
    attack: 0.003,
    vol: 0.9 * vol,
    filter: { f: 3200, to: 900 },
  });
const strum = (c, out, notes, step = 0.07, o = {}) => {
  let end = 0;
  notes.forEach((n, i) => {
    end = pluck(c, out, n, (o.at || 0) + i * step, o.vol || 1, o.len || 0.5);
  });
  return end;
};
// the sea: a swell of filtered noise
const swell = (c, out, up = true, at = 0, len = 0.9) =>
  noise(c, out, {
    type: "lowpass",
    f: up ? 300 : 1400,
    to: up ? 1400 : 250,
    q: 0.7,
    len: len,
    at: at,
    vol: 0.7,
  });
// a Roman cornu: a bright brass call
const cornu = (c, out, notes, o = {}) =>
  run(c, out, notes, {
    type: "sawtooth",
    attack: 0.025,
    vol: 0.5,
    filter: { f: 1400, q: 1.5 },
    ...o,
  });
// a coin: two high rings
const ring = (c, out, at = 0) => {
  tone(c, out, { f: 2637, at: at, len: 0.25, vol: 0.45 });
  return tone(c, out, { f: 3951, at: at + 0.05, len: 0.3, vol: 0.3 });
};
// a quill across vellum
const scratch = (c, out, at = 0, len = 0.12) =>
  noise(c, out, {
    f: 5200,
    to: 3600,
    q: 4,
    len: len,
    at: at,
    vol: 0.55,
  });
// a monastery bell
const bell = (c, out, n, at = 0, len = 1.2, vol = 1) => {
  tone(c, out, { f: note(n), at: at, len: len, vol: 0.7 * vol });
  tone(c, out, { f: note(n) * 2.4, at: at, len: len * 0.6, vol: 0.25 * vol });
  return tone(c, out, {
    f: note(n) * 3.0,
    at: at,
    len: len * 0.4,
    vol: 0.15 * vol,
  });
};
// a chant: two voices a fifth apart, slow to speak
const chant = (c, out, notes, o = {}) => {
  const at = o.at || 0;
  run(c, out, notes, { attack: 0.08, vib: 4, depth: 2, vol: 0.5, at: at });
  return run(
    c,
    out,
    notes.map(([n, len]) => [n - 7, len]),
    { attack: 0.08, vol: 0.35, at: at },
  );
};
// a press: the platen comes down on the type
const clack = (c, out, at = 0, vol = 1) => {
  noise(c, out, { f: 1800, q: 1.2, len: 0.05, at: at, vol: 0.9 * vol });
  return tone(c, out, {
    type: "square",
    f: 180,
    to: 120,
    at: at,
    len: 0.05,
    vol: 0.35 * vol,
    filter: { f: 900 },
  });
};
// a lute: plucked, nasal and short
const lute = (c, out, n, at = 0, vol = 1) =>
  tone(c, out, {
    type: "sawtooth",
    f: note(n),
    at: at,
    len: 0.4,
    attack: 0.002,
    vol: 0.5 * vol,
    filter: { f: 2600, to: 700, q: 2 },
  });
// a recorder: pure and a little breathy
const recorder = (c, out, notes, o = {}) => {
  noise(c, out, {
    f: 3000,
    q: 1,
    len: 0.06,
    at: o.at || 0,
    vol: 0.15,
  });
  return run(c, out, notes, { attack: 0.02, vib: 5, depth: 3, ...o });
};
// a guitar through a loud amp: a chug, a power chord
const chug = (c, out, n, at = 0, len = 0.09, vol = 1) => {
  tone(c, out, {
    type: "sawtooth",
    f: note(n),
    at: at,
    len: len,
    vol: 0.6 * vol,
    filter: { f: 520, q: 3 },
  });
  return tone(c, out, {
    type: "square",
    f: note(n) / 2,
    at: at,
    len: len,
    vol: 0.3 * vol,
    filter: { f: 300 },
  });
};
const powerChord = (c, out, n, at = 0, len = 0.9, vol = 1) => {
  [n, n + 7, n + 12].forEach((m, i) =>
    tone(c, out, {
      type: "sawtooth",
      f: note(m) * (1 + i * 0.002),
      at: at,
      len: len,
      attack: 0.004,
      vol: 0.45 * vol,
      filter: { f: 1800, to: 700, q: 1.5 },
    }),
  );
  return at + len;
};
// a quick snare-and-kick fill
const fill = (c, out, at = 0) => {
  [0, 0.08, 0.16, 0.24].forEach((t) =>
    noise(c, out, { f: 2400, q: 0.7, len: 0.07, at: at + t, vol: 0.7 }),
  );
  tone(c, out, { f: 110, to: 50, at: at + 0.32, len: 0.2, vol: 1 });
  return at + 0.36;
};
// the future: clean glass and air
const ping = (c, out, n, at = 0, vol = 1) =>
  tone(c, out, { f: note(n), at: at, len: 0.35, attack: 0.004, vol: vol });
const whoosh = (c, out, up = true, at = 0, len = 0.5) =>
  noise(c, out, {
    type: "highpass",
    f: up ? 500 : 5000,
    to: up ? 5000 : 500,
    q: 0.6,
    len: len,
    at: at,
    vol: 0.45,
  });

const CAST = {
  // stone, fire and a bone flute
  cave: {
    click: (c, o) => knock(c, o) + 0.02,
    success: (c, o) =>
      flute(c, o, [
        [69, 0.12],
        [72, 0.12],
        [74, 0.12],
        [76, 0.4],
      ]),
    error: (c, o) => {
      drum(c, o, 0, 0.9);
      return drum(c, o, 0.22, 0.7);
    },
    coin: (c, o) => {
      knock(c, o, 0, 0.6);
      return knock(c, o, 0.09, 0.9) + 0.05;
    },
    on: (c, o) => {
      crackle(c, o, 0.6);
      return flute(c, o, [[76, 0.5]], { at: 0.3 });
    },
    off: (c, o) => crackle(c, o, 0.5, 0, 0.6) + 0.1,
    travel: (c, o) => {
      [0, 0.25, 0.5, 0.62].forEach((t) => drum(c, o, t, 0.8));
      return flute(
        c,
        o,
        [
          [72, 0.12],
          [76, 0.12],
          [81, 0.45],
        ],
        { at: 0.8 },
      );
    },
  },
  // the sistrum and a harp
  egypt: {
    click: (c, o) => sistrum(c, o, 0, 1) + 0.02,
    success: (c, o) => strum(c, o, [64, 65, 68, 71, 76], 0.08),
    error: (c, o) => strum(c, o, [71, 68, 65, 64], 0.12, { len: 0.6 }),
    coin: (c, o) => {
      sistrum(c, o, 0, 2);
      return pluck(c, o, 76, 0.1);
    },
    on: (c, o) => strum(c, o, [57, 60, 64, 65, 69, 72, 76], 0.045),
    off: (c, o) => strum(c, o, [76, 72, 69, 65, 64, 60], 0.045),
    travel: (c, o) => {
      sistrum(c, o, 0, 4);
      return strum(c, o, [64, 68, 71, 76, 80], 0.09, { at: 0.3 });
    },
  },
  // a lyre on board, and the sea
  phoenicia: {
    click: (c, o) =>
      tone(c, o, {
        type: "square",
        f: 220,
        len: 0.04,
        vol: 0.4,
        filter: { f: 700 },
      }) + 0.02,
    success: (c, o) => strum(c, o, [67, 71, 74, 79], 0.09),
    error: (c, o) => swell(c, o, false, 0, 0.6),
    coin: (c, o) => strum(c, o, [79, 86], 0.08, { len: 0.35 }),
    on: (c, o) => {
      swell(c, o, true, 0, 0.7);
      return strum(c, o, [67, 74, 79], 0.08, { at: 0.5 });
    },
    off: (c, o) => swell(c, o, false, 0, 0.8),
    travel: (c, o) => {
      swell(c, o, true, 0, 0.9);
      return strum(c, o, [62, 67, 71, 74, 79], 0.08, { at: 0.6 });
    },
  },
  // the forum: a chisel, a cornu, a coin
  rome: {
    click: (c, o) => {
      noise(c, o, { f: 6000, q: 3, len: 0.03, vol: 0.6 });
      return tone(c, o, { f: 1900, len: 0.06, vol: 0.25 }) + 0.02;
    },
    success: (c, o) =>
      cornu(c, o, [
        [67, 0.1],
        [72, 0.1],
        [76, 0.1],
        [79, 0.4],
      ]),
    error: (c, o) =>
      cornu(c, o, [
        [67, 0.18],
        [60, 0.4],
      ]),
    coin: (c, o) => ring(c, o),
    on: (c, o) =>
      cornu(c, o, [
        [72, 0.12],
        [79, 0.45],
      ]),
    off: (c, o) =>
      cornu(c, o, [
        [67, 0.12],
        [60, 0.4],
      ]),
    travel: (c, o) => {
      [0, 0.15, 0.3].forEach((t) => drum(c, o, t, 0.6));
      return cornu(
        c,
        o,
        [
          [67, 0.1],
          [72, 0.1],
          [76, 0.1],
          [79, 0.1],
          [84, 0.45],
        ],
        { at: 0.45 },
      );
    },
  },
  // the scriptorium: a quill, a bell, a chant
  scribes: {
    click: (c, o) => scratch(c, o) + 0.02,
    success: (c, o) =>
      chant(c, o, [
        [69, 0.25],
        [71, 0.25],
        [74, 0.6],
      ]),
    error: (c, o) => bell(c, o, 50, 0, 1.2, 0.9),
    coin: (c, o) => bell(c, o, 86, 0, 0.6, 0.6),
    on: (c, o) => {
      bell(c, o, 74, 0, 1.2, 0.6);
      return chant(c, o, [[74, 0.7]], { at: 0.3 });
    },
    off: (c, o) => chant(c, o, [[69, 0.6]]),
    travel: (c, o) => {
      [79, 76, 74, 71].forEach((n, i) => bell(c, o, n, i * 0.25, 1, 0.5));
      return chant(
        c,
        o,
        [
          [67, 0.3],
          [74, 0.6],
        ],
        { at: 1.0 },
      );
    },
  },
  // movable type and the press
  press: {
    click: (c, o) => clack(c, o, 0, 0.7) + 0.02,
    success: (c, o) => {
      clack(c, o, 0, 0.6);
      clack(c, o, 0.14, 1);
      return tone(c, o, { f: 1568, at: 0.3, len: 0.7, vol: 0.5 });
    },
    error: (c, o) =>
      tone(c, o, {
        type: "square",
        f: 90,
        to: 60,
        len: 0.3,
        vol: 0.6,
        filter: { f: 500 },
      }),
    coin: (c, o) => {
      clack(c, o, 0, 0.6);
      return clack(c, o, 0.08, 0.8) + 0.05;
    },
    on: (c, o) => {
      noise(c, o, { f: 500, to: 2500, q: 1, len: 0.3, vol: 0.5 });
      return clack(c, o, 0.32, 1) + 0.05;
    },
    off: (c, o) => {
      clack(c, o, 0, 0.8);
      return noise(c, o, { f: 2500, to: 400, q: 1, len: 0.35, at: 0.06 });
    },
    travel: (c, o) => {
      [0, 0.24, 0.42, 0.56, 0.66, 0.74].forEach((t) => clack(c, o, t, 0.8));
      return tone(c, o, { f: 1568, at: 0.85, len: 0.8, vol: 0.5 });
    },
  },
  // a lute and a recorder in a workshop
  renaissance: {
    click: (c, o) => lute(c, o, 74, 0, 0.7) + 0.02,
    success: (c, o) => {
      [67, 71, 74, 79].forEach((n, i) => lute(c, o, n, i * 0.08));
      return 0.75;
    },
    error: (c, o) => {
      lute(c, o, 70, 0);
      return lute(c, o, 63, 0.16) + 0.1;
    },
    coin: (c, o) => {
      lute(c, o, 79, 0, 0.8);
      return lute(c, o, 86, 0.08, 0.8);
    },
    on: (c, o) =>
      recorder(c, o, [
        [74, 0.09],
        [76, 0.09],
        [79, 0.3],
      ]),
    off: (c, o) =>
      recorder(c, o, [
        [79, 0.09],
        [76, 0.09],
        [72, 0.3],
      ]),
    travel: (c, o) => {
      [67, 71, 74, 79, 83].forEach((n, i) => lute(c, o, n, i * 0.07));
      return recorder(
        c,
        o,
        [
          [79, 0.12],
          [83, 0.12],
          [86, 0.4],
        ],
        { at: 0.45 },
      );
    },
  },
  // a guitar through a loud amp, a basement show
  genx: {
    click: (c, o) => chug(c, o, 40, 0, 0.07, 0.8) + 0.02,
    success: (c, o) => {
      chug(c, o, 40, 0);
      chug(c, o, 40, 0.1);
      return powerChord(c, o, 45, 0.22, 0.8);
    },
    error: (c, o) =>
      tone(c, o, {
        type: "sawtooth",
        f: note(47),
        to: note(40),
        len: 0.5,
        vol: 0.55,
        filter: { f: 900, to: 300 },
      }),
    coin: (c, o) => {
      chug(c, o, 47, 0, 0.07);
      return chug(c, o, 52, 0.09, 0.09) + 0.05;
    },
    on: (c, o) => {
      tone(c, o, { f: 60, len: 0.3, vol: 0.5 });
      return powerChord(c, o, 40, 0.2, 0.6, 0.9);
    },
    off: (c, o) => {
      powerChord(c, o, 40, 0, 0.25, 0.6);
      return noise(c, o, { f: 300, q: 0.8, len: 0.06, at: 0.3, vol: 0.8 });
    },
    travel: (c, o) => {
      const at = fill(c, o, 0);
      return powerChord(c, o, 40, at, 1.0);
    },
  },
  // the future: glass, air, a chord that keeps rising
  future: {
    click: (c, o) => ping(c, o, 96, 0, 0.5) + 0.02,
    success: (c, o) => {
      [76, 81, 84, 88].forEach((n, i) => ping(c, o, n, i * 0.06, 0.7));
      return tone(c, o, {
        f: note(100),
        at: 0.26,
        len: 0.5,
        vol: 0.3,
      });
    },
    error: (c, o) =>
      tone(c, o, {
        f: note(76),
        to: note(64),
        len: 0.4,
        attack: 0.01,
        vol: 0.6,
      }),
    coin: (c, o) => {
      ping(c, o, 91, 0, 0.6);
      return ping(c, o, 98, 0.07, 0.6);
    },
    on: (c, o) => {
      whoosh(c, o, true, 0, 0.45);
      [76, 83, 88].forEach((n) =>
        tone(c, o, { f: note(n), at: 0.35, len: 0.6, attack: 0.05, vol: 0.4 }),
      );
      return 1.0;
    },
    off: (c, o) => {
      whoosh(c, o, false, 0, 0.45);
      return ping(c, o, 76, 0.4, 0.5);
    },
    travel: (c, o) => {
      whoosh(c, o, true, 0, 0.6);
      [64, 71, 76, 83, 88].forEach((n, i) =>
        tone(c, o, {
          f: note(n),
          at: 0.4 + i * 0.07,
          len: 0.8,
          attack: 0.04,
          vol: 0.35,
        }),
      );
      return 1.5;
    },
  },
};

/** sounds an era plays its own way, ahead of everything else */
const OVERRIDES = {
  wartime: WARTIME,
  tomorrow: { success: (c, o) => worldsFair(c, o) },
  ...CAST,
};

/**
 * What each sound is meant to be, so a soundboard (or a person) can judge
 * whether it lands: one short line per era and sound.
 */
export const HAX_GOGGLES_ERA_SOUND_ABOUT = {
  cave: {
    click: "Stone knocks on stone",
    success: "A bone flute runs up",
    error: "Two hide drum beats",
    coin: "Two stones clack",
    on: "A fire crackles, one flute note",
    off: "The fire dies down",
    travel: "Drums, then the flute",
    open: "A quiet step up",
    close: "A quiet step down",
    undo: "Three notes back",
    redo: "Three notes forward",
    warn: "A minor third, twice",
    delete: "Swept away, then a low thunk",
    achievement: "A small bright run and a sparkle",
  },
  egypt: {
    click: "A sistrum shake",
    success: "A harp arpeggio",
    error: "The harp falls",
    coin: "A sistrum and one harp string",
    on: "A harp glissando up",
    off: "The glissando down",
    travel: "The sistrum, then the harp",
    open: "A quiet step up",
    close: "A quiet step down",
    undo: "Three notes back",
    redo: "Three notes forward",
    warn: "A minor third, twice",
    delete: "Swept away, then a low thunk",
    achievement: "A small bright run and a sparkle",
  },
  phoenicia: {
    click: "An oar knocks the hull",
    success: "A lyre runs up",
    error: "A wave washes back",
    coin: "Two lyre strings",
    on: "A wave swells, the lyre answers",
    off: "The wave goes out",
    travel: "A swell, then the lyre",
    open: "A quiet step up",
    close: "A quiet step down",
    undo: "Three notes back",
    redo: "Three notes forward",
    warn: "A minor third, twice",
    delete: "Swept away, then a low thunk",
    achievement: "A small bright run and a sparkle",
  },
  rome: {
    click: "A chisel on stone",
    success: "A cornu calls up to a held note",
    error: "The cornu falls",
    coin: "A coin rings",
    on: "Two cornu notes",
    off: "The cornu, low",
    travel: "Marching drums into a fanfare",
    open: "A quiet step up",
    close: "A quiet step down",
    undo: "Three notes back",
    redo: "Three notes forward",
    warn: "A minor third, twice",
    delete: "Swept away, then a low thunk",
    achievement: "A small bright run and a sparkle",
  },
  scribes: {
    click: "A quill scratches",
    success: "A chant in fifths",
    error: "A low bell tolls",
    coin: "A handbell",
    on: "A bell, then a held chant",
    off: "The chant settles",
    travel: "Bells peal, then the chant",
    open: "A quiet step up",
    close: "A quiet step down",
    undo: "Three notes back",
    redo: "Three notes forward",
    warn: "A minor third, twice",
    delete: "Swept away, then a low thunk",
    achievement: "A small bright run and a sparkle",
  },
  press: {
    click: "A piece of type set",
    success: "The press comes down, and a bell",
    error: "The press jams",
    coin: "Two clacks",
    on: "The lever pulled, the platen down",
    off: "The platen lifts",
    travel: "The press speeds up, then the bell",
    open: "A quiet step up",
    close: "A quiet step down",
    undo: "Three notes back",
    redo: "Three notes forward",
    warn: "A minor third, twice",
    delete: "Swept away, then a low thunk",
    achievement: "A small bright run and a sparkle",
  },
  renaissance: {
    click: "A lute string",
    success: "A lute arpeggio",
    error: "Two lute notes, falling",
    coin: "Two high lute notes",
    on: "A recorder runs up",
    off: "The recorder runs down",
    travel: "A lute flourish and the recorder",
    open: "A quiet step up",
    close: "A quiet step down",
    undo: "Three notes back",
    redo: "Three notes forward",
    warn: "A minor third, twice",
    delete: "Swept away, then a low thunk",
    achievement: "A small bright run and a sparkle",
  },
  genx: {
    click: "A muted guitar chug",
    success: "Two chugs into a power chord",
    error: "A bent note sliding down",
    coin: "Two chugs up",
    on: "The amp hums on, a power chord",
    off: "A short chord, the amp pops off",
    travel: "A drum fill into a power chord",
    open: "A quiet step up",
    close: "A quiet step down",
    undo: "Three notes back",
    redo: "Three notes forward",
    warn: "A minor third, twice",
    delete: "Swept away, then a low thunk",
    achievement: "A small bright run and a sparkle",
  },
  future: {
    click: "A glass tick",
    success: "Bright pings rising",
    error: "One soft note gliding down",
    coin: "Two high pings",
    on: "A whoosh up into a chord",
    off: "A whoosh down, one ping",
    travel: "A whoosh into a rising chord",
    open: "A quiet step up",
    close: "A quiet step down",
    undo: "Three notes back",
    redo: "Three notes forward",
    warn: "A minor third, twice",
    delete: "Swept away, then a low thunk",
    achievement: "A small bright run and a sparkle",
  },
  now: {
    click: "A soft glass tap",
    success: "A quick rise to the octave",
    error: "Two soft notes, down",
    coin: "Two quick bright notes",
    on: "A soft shimmer up",
    off: "The shimmer back down",
    travel: "A shimmer and a bright run",
    open: "A quiet step up",
    close: "A quiet step down",
    undo: "Three notes back",
    redo: "Three notes forward",
    warn: "A minor third, twice",
    delete: "Swept away, then a low thunk",
    achievement: "A small bright run and a sparkle",
  },
  steam: {
    click: "A typewriter key",
    success: "The carriage bell",
    error: "A valve lets off steam",
    coin: "A register drawer and bell",
    on: "Brass clamps shut, the boiler builds",
    off: "The boiler vents",
    travel: "A locomotive chuffs in, whistle blowing",
    open: "A quiet step up",
    close: "A quiet step down",
    undo: "Three notes back",
    redo: "Three notes forward",
    warn: "A minor third, twice",
    delete: "Swept away, then a low thunk",
    achievement: "A small bright run and a sparkle",
  },
  nouveau: {
    click: "One music box tine",
    success: "A music box arpeggio",
    error: "A minor fall",
    coin: "Two tines",
    on: "Wound up, then it plays",
    off: "Winding down",
    travel: "A carousel flourish",
    open: "A quiet step up",
    close: "A quiet step down",
    undo: "Three notes back",
    redo: "Three notes forward",
    warn: "A minor third, twice",
    delete: "Swept away, then a low thunk",
    achievement: "A small bright run and a sparkle",
  },
  deco: {
    click: "A vibraphone bar",
    success: "A rolled major seventh",
    error: "A muted horn, wah-wah",
    coin: "Two vibraphone notes",
    on: "A harp glissando up",
    off: "The glissando down",
    travel: "A horn rip into a jazz chord",
    open: "A quiet step up",
    close: "A quiet step down",
    undo: "Three notes back",
    redo: "Three notes forward",
    warn: "A minor third, twice",
    delete: "Swept away, then a low thunk",
    achievement: "A small bright run and a sparkle",
  },
  wartime: {
    click: "A field drum stroke",
    success: "A drum flam, the bugle sounds the charge",
    error: "The bugle falls, sour, a muffled drum",
    coin: "Dog tags",
    on: "Field radio tubes warm up, Morse V for victory",
    off: "Squelch, the tubes power down",
    travel: "A drum roll into the bugle",
    open: "A footlocker latch",
    close: "The latch, twice",
    undo: "Two bugle notes down",
    redo: "Two bugle notes up",
    warn: "The air raid siren",
    delete: "A far-off artillery thump",
    achievement: "A bugle and a medal's clink",
  },
  tomorrow: {
    click: "A theremin blip",
    success: "The World of Tomorrow: brass pickup, celesta over an organ chord",
    error: "Falling back to earth",
    coin: "A quick whoop",
    on: "Whoop into orbit, two beeps",
    off: "Powering down",
    travel: "The World of Tomorrow, in full",
    open: "A quiet step up",
    close: "A quiet step down",
    undo: "Three notes back",
    redo: "Three notes forward",
    warn: "A minor third, twice",
    delete: "Swept away, then a low thunk",
    achievement: "A small bright run and a sparkle",
  },
  rainbow: {
    click: "A clavinet through a wah",
    success: "A funky run up",
    error: "A wah sliding down",
    coin: "Two wah notes",
    on: "A wah chord opens",
    off: "The wah chord closes",
    travel: "Disco kicks and a wah chord",
    open: "A quiet step up",
    close: "A quiet step down",
    undo: "Three notes back",
    redo: "Three notes forward",
    warn: "A minor third, twice",
    delete: "Swept away, then a low thunk",
    achievement: "A small bright run and a sparkle",
  },
  stripes: {
    click: "An FM marimba",
    success: "The corporate jingle",
    error: "Two low marimba notes",
    coin: "Two high marimba notes",
    on: "The tube set thumps on, a jingle",
    off: "The picture shrinks to a dot",
    travel: "A station ID over synth bass",
    open: "A quiet step up",
    close: "A quiet step down",
    undo: "Three notes back",
    redo: "Three notes forward",
    warn: "A minor third, twice",
    delete: "Swept away, then a low thunk",
    achievement: "A small bright run and a sparkle",
  },
  neon: {
    click: "Detuned saws",
    success: "An arpeggio into the night",
    error: "A saw sweeping down",
    coin: "Two notes with an echo",
    on: "A synth riser",
    off: "The filter falls shut",
    travel: "A laser zap into an arpeggio",
    open: "A quiet step up",
    close: "A quiet step down",
    undo: "Three notes back",
    redo: "Three notes forward",
    warn: "A minor third, twice",
    delete: "Swept away, then a low thunk",
    achievement: "A small bright run and a sparkle",
  },
  handheld: {
    click: "A square-wave tick",
    success: "A five-note chiptune run",
    error: "Three notes down",
    coin: "Two notes up",
    on: "The power switch, a boot chirp",
    off: "A blip down as the screen fades",
    travel: "A cartridge clicks in, a chip sweep",
    open: "A quiet step up",
    close: "A quiet step down",
    undo: "Three notes back",
    redo: "Three notes forward",
    warn: "A minor third, twice",
    delete: "Swept away, then a low thunk",
    achievement: "A small bright run and a sparkle",
  },
  web: {
    click: "A MIDI woodblock",
    success: "Modem chirps, then a chord",
    error: "A busy signal",
    coin: "Two MIDI notes",
    on: "Dialing in",
    off: "Hanging up",
    travel: "A modem connects, and a ding",
    open: "A quiet step up",
    close: "A quiet step down",
    undo: "Three notes back",
    redo: "Three notes forward",
    warn: "A minor third, twice",
    delete: "Swept away, then a low thunk",
    achievement: "A small bright run and a sparkle",
  },
  polygon: {
    click: "A glassy bell",
    success: "A shimmer in a big room",
    error: "A thud from the disc tray",
    coin: "Two bells with an echo",
    on: "A deep whoosh into a bell chord",
    off: "The room empties",
    travel: "A disc spins up into a choir chord",
    open: "A quiet step up",
    close: "A quiet step down",
    undo: "Three notes back",
    redo: "Three notes forward",
    warn: "A minor third, twice",
    delete: "Swept away, then a low thunk",
    achievement: "A small bright run and a sparkle",
  },
  flash: {
    click: "A cartoon pop",
    success: "A slide whistle up",
    error: "A boing",
    coin: "Two quick zips",
    on: "A zip up and a pop",
    off: "A zip down",
    travel: "Rewound: zip-zip, pop, boing",
    open: "A quiet step up",
    close: "A quiet step down",
    undo: "Three notes back",
    redo: "Three notes forward",
    warn: "A minor third, twice",
    delete: "Swept away, then a low thunk",
    achievement: "A small bright run and a sparkle",
  },
  terminal: {
    click: "A key",
    success: "Two beeps",
    error: "The terminal bell, low",
    coin: "Three quick beeps",
    on: "A power hum, the ready beep",
    off: "A beep, then quiet",
    travel: "Fast typing, then the beep",
    open: "A quiet step up",
    close: "A quiet step down",
    undo: "Three notes back",
    redo: "Three notes forward",
    warn: "A minor third, twice",
    delete: "Swept away, then a low thunk",
    achievement: "A small bright run and a sparkle",
  },
};

/** the sounds an era can voice, in the order a soundboard shows them */
export const HAX_GOGGLES_SOUND_KINDS = [
  "click",
  "success",
  "error",
  "coin",
  "on",
  "off",
  "travel",
  "open",
  "close",
  "undo",
  "redo",
  "warn",
  "delete",
  "achievement",
];

/** the recipe for a sound in an era, if it has one */
function recipe(era, kind) {
  const look = [OVERRIDES[era], VOICES[era], ENGAGE[era]];
  for (const set of look) {
    if (set && set[kind]) {
      return set[kind];
    }
  }
  if (kind === "travel") {
    return TRAVEL[era] || null;
  }
  return fromInstrument(era, kind);
}

/**
 * Whether an era has its own everyday sounds (push, save, cancel, coin).
 * Every era does, today (the Future Traveler's own) included.
 */
export function eraHasVoice(era) {
  return !!recipe(era, "click");
}

/**
 * Play a HAX sound the way an era would. Returns how long it lasts in
 * milliseconds, or 0 when the era has no voice for it (or the browser
 * can't make sound); then nothing plays.
 */
export function playEraSound(era, sound) {
  const make = recipe(era, soundKind(sound));
  if (!make) {
    return 0;
  }
  try {
    const c = audio();
    if (!c) {
      return 0;
    }
    const secs = make(c, c.destination);
    return Math.round((secs || 0.2) * 1000);
  } catch (e) {
    console.warn(e);
    return 0;
  }
}

/** the era the Future Traveler was left in (hax-future-traveler-mark) */
export function travelerEra() {
  return readPreference("hax.travelerEra", "now") || "now";
}

// the last sound played, so one press plays one sound
let lastSound = { key: "", at: 0 };

/**
 * Play a HAX sound in the time period being worked in: the era the Future
 * Traveler is in, with or without the goggles on (or `era`, when given).
 * Today plays the Future Traveler's own sounds; there are no recordings.
 * Returns how long it lasts in milliseconds (0 when nothing could play).
 *
 * One action, one sound: the same sound asked for twice at once (two
 * listeners hearing one press) plays once, and a dialog closing ("close")
 * gives way to a sound that just played (a cancel, a save), so they never
 * stack into noise.
 */
export function playHaxSound(sound, era) {
  const playIn = era || travelerEra();
  const key = `${playIn}:${sound}`;
  const now = Date.now();
  const since = now - lastSound.at;
  if (
    (key === lastSound.key && since < 60) ||
    (sound === "close" && since < 300)
  ) {
    return 0;
  }
  lastSound = { key: key, at: now };
  return playEraSound(playIn, sound);
}
