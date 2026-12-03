/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */

/**
 * How each era feels through the goggles. The Future Traveler's mark keeps
 * the era he was left in (hax-future-traveler-mark); with the goggles on,
 * that era tints them (band, glass and lens, and the buttons on the pod)
 * and gives the system its sounds: a button push, a save, a cancel and a
 * coin are played the way that era would have played them.
 *
 * Today ("now") is the goggles as they ship: the mascot's own colors and
 * HAX's recorded sounds. Every other era is synthesized here with the Web
 * Audio API, so there are no audio files to ship or license, and nothing
 * loads until the goggles go on.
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
 * (click), a save (success), a cancel or failure (error), a coin, and the
 * goggles going on (goggles-on) and coming off (goggles-off).
 */
export function soundKind(sound) {
  switch (sound) {
    case "goggles-on":
      return "on";
    case "goggles-off":
      return "off";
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
  wartime: {
    // a telegraph key: one dit
    click: (c, o) =>
      tone(c, o, { type: "square", f: 700, len: 0.06, vol: 0.5 }),
    // dit dah dit: received
    success: (c, o) => {
      tone(c, o, { type: "square", f: 700, len: 0.07, vol: 0.5 });
      tone(c, o, { type: "square", f: 700, at: 0.11, len: 0.22, vol: 0.5 });
      return tone(c, o, {
        type: "square",
        f: 700,
        at: 0.37,
        len: 0.07,
        vol: 0.5,
      });
    },
    // the signal drops to static
    error: (c, o) =>
      Math.max(
        noise(c, o, { f: 1800, q: 0.5, len: 0.4, vol: 0.8 }),
        tone(c, o, { type: "sawtooth", f: 110, len: 0.3, vol: 0.3 }),
      ),
    coin: (c, o) => {
      tone(c, o, { type: "square", f: 880, len: 0.06, vol: 0.5 });
      return tone(c, o, {
        type: "square",
        f: 880,
        at: 0.1,
        len: 0.06,
        vol: 0.5,
      });
    },
  },
  tomorrow: {
    // a theremin blip
    click: (c, o) =>
      tone(c, o, { f: 880, to: 1320, len: 0.12, vib: 7, depth: 12 }),
    // gliding up into orbit
    success: (c, o) =>
      tone(c, o, {
        f: 440,
        to: 1760,
        len: 0.8,
        vib: 6,
        depth: 18,
        attack: 0.05,
      }),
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
 * The goggles going on and coming off, in every era. Today has these too:
 * there is no recording of them, so they are made here like the rest.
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
  // the set warms up and tunes in; off: the switch, and static fading
  wartime: {
    on: (c, o) => {
      noise(c, o, { f: 800, to: 3000, q: 0.6, len: 0.45, vol: 0.6 });
      tone(c, o, { f: 300, to: 1000, len: 0.45, vol: 0.25 });
      return tone(c, o, {
        type: "square",
        f: 700,
        at: 0.5,
        len: 0.25,
        vol: 0.45,
      });
    },
    off: (c, o) => {
      tone(c, o, { type: "square", f: 120, len: 0.04, vol: 0.5 });
      return noise(c, o, { f: 2000, to: 400, q: 0.5, len: 0.6, vol: 0.6 });
    },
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

/**
 * What each sound is meant to be, so a soundboard (or a person) can judge
 * whether it lands: one short line per era and sound.
 */
export const HAX_GOGGLES_ERA_SOUND_ABOUT = {
  now: {
    click: "Recorded click",
    success: "Recorded success",
    error: "Recorded hit",
    coin: "Recorded coin",
    on: "A soft shimmer up",
    off: "The shimmer back down",
  },
  steam: {
    click: "A typewriter key",
    success: "The carriage bell",
    error: "A valve lets off steam",
    coin: "A register drawer and bell",
    on: "Brass clamps shut, the boiler builds",
    off: "The boiler vents",
  },
  nouveau: {
    click: "One music box tine",
    success: "A music box arpeggio",
    error: "A minor fall",
    coin: "Two tines",
    on: "Wound up, then it plays",
    off: "Winding down",
  },
  deco: {
    click: "A vibraphone bar",
    success: "A rolled major seventh",
    error: "A muted horn, wah-wah",
    coin: "Two vibraphone notes",
    on: "A harp glissando up",
    off: "The glissando down",
  },
  wartime: {
    click: "A telegraph dit",
    success: "Dit dah dit: received",
    error: "Radio static",
    coin: "Two dits",
    on: "The set warms up and tunes in",
    off: "The switch, static fading",
  },
  tomorrow: {
    click: "A theremin blip",
    success: "Gliding up into orbit",
    error: "Falling back to earth",
    coin: "A quick whoop",
    on: "Whoop into orbit, two beeps",
    off: "Powering down",
  },
  rainbow: {
    click: "A clavinet through a wah",
    success: "A funky run up",
    error: "A wah sliding down",
    coin: "Two wah notes",
    on: "A wah chord opens",
    off: "The wah chord closes",
  },
  stripes: {
    click: "An FM marimba",
    success: "The corporate jingle",
    error: "Two low marimba notes",
    coin: "Two high marimba notes",
    on: "The tube set thumps on, a jingle",
    off: "The picture shrinks to a dot",
  },
  neon: {
    click: "Detuned saws",
    success: "An arpeggio into the night",
    error: "A saw sweeping down",
    coin: "Two notes with an echo",
    on: "A synth riser",
    off: "The filter falls shut",
  },
  handheld: {
    click: "A square-wave tick",
    success: "A five-note chiptune run",
    error: "Three notes down",
    coin: "Two notes up",
    on: "The power switch, a boot chirp",
    off: "A blip down as the screen fades",
  },
  web: {
    click: "A MIDI woodblock",
    success: "Modem chirps, then a chord",
    error: "A busy signal",
    coin: "Two MIDI notes",
    on: "Dialing in",
    off: "Hanging up",
  },
  polygon: {
    click: "A glassy bell",
    success: "A shimmer in a big room",
    error: "A thud from the disc tray",
    coin: "Two bells with an echo",
    on: "A deep whoosh into a bell chord",
    off: "The room empties",
  },
  flash: {
    click: "A cartoon pop",
    success: "A slide whistle up",
    error: "A boing",
    coin: "Two quick zips",
    on: "A zip up and a pop",
    off: "A zip down",
  },
  terminal: {
    click: "A key",
    success: "Two beeps",
    error: "The terminal bell, low",
    coin: "Three quick beeps",
    on: "A power hum, the ready beep",
    off: "A beep, then quiet",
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
];

/** the recipe for a sound in an era, if it has one */
function recipe(era, kind) {
  const everyday = VOICES[era];
  if (everyday && everyday[kind]) {
    return everyday[kind];
  }
  return ENGAGE[era] ? ENGAGE[era][kind] : null;
}

/**
 * Whether an era has its own everyday sounds (push, save, cancel, coin).
 * Today plays the recorded ones; only its goggles on/off are made here.
 */
export function eraHasVoice(era) {
  return !!VOICES[era];
}

/**
 * Play a HAX sound the way an era would. Returns how long it lasts in
 * milliseconds, or 0 when the era has no voice of its own (or the browser
 * can't make sound), so the caller plays the recorded one instead.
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

/**
 * Where the sound players look while the goggles are on. haxcms-site-store
 * and app-hax check globalThis.HAXGogglesVoice before playing a recorded
 * sound, so they need nothing from this file until the goggles put it there.
 */
export function speakFor(era) {
  if (eraHasVoice(era)) {
    globalThis.HAXGogglesVoice = {
      era: era,
      play: (sound) => playEraSound(era, sound),
    };
  } else {
    delete globalThis.HAXGogglesVoice;
  }
}
