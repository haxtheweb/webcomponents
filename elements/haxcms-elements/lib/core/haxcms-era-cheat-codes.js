/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
/**
 * One cheat code for every era the Future Traveler visits (the era
 * contract, haxtheweb/issues#3462). Each is one uppercase word in the
 * developer commands (the > list). It sends the Future Traveler to that era,
 * which changes the system's sounds and the goggles' tint just as his mark
 * does, then plays one short effect that ends by itself.
 *
 * The effects never touch the page's content: they lay an overlay over the
 * page, or add a stylesheet that is taken away again, so nothing they do
 * can be saved. For a visitor who asks for less motion a code only travels.
 * Nothing flashes or changes faster than three times a second.
 *
 * Loaded with haxcms-cheat-codes.js, after the Konami code.
 */

import { HAX_TRAVELER_ERAS } from "@haxtheweb/hax-network-bar/lib/hax-future-traveler.js";
import {
  readPreference,
  writePreference,
} from "@haxtheweb/utils/lib/user-preferences.js";

/**
 * Show a cheat code toast. Cheats run in the site editor and on the
 * workbench, which both listen for haxcms-toast-show, so this does not need
 * the editor's HAXStore (loading it on the workbench would pull in the
 * whole editor).
 * @param {string} text
 */
export function cheatToast(text) {
  globalThis.dispatchEvent(
    new CustomEvent("haxcms-toast-show", {
      bubbles: true,
      cancelable: true,
      composed: true,
      detail: { text: text, duration: 3000 },
    }),
  );
}

// English defaults; translations come from the editor's this.t (haxcms
// namespace) when present, as the other cheat codes do
const ERA_CHEAT_T = {
  cheatEraFirelight: "🔥 FIRELIGHT! Back to the cave walls.",
  cheatEraPapyrus: "📜 PAPYRUS! Written ideas that travel",
  cheatEraSetSail: "⛵ SET SAIL! Letters to simplify language",
  cheatEraAllRoads: "🛣️ ALL ROADS! Every link from this page, paved.",
  cheatEraScriptorium: "🪶 SCRIPTORIUM! Save it, translate it, pass it on",
  cheatEraMovableType: "🖨️ MOVABLE TYPE! Set it once, share it with everyone",
  cheatEraFlyingMachine:
    "🪽 FLYING MACHINE! Dreaming the future of man and machine",
  cheatEraFullSteam: "🚂 FULL STEAM! Press something.",
  cheatEraDotDash: "💡 DOT DASH! Ideas at the speed of a wire",
  cheatEraOnAir: "📻 ON AIR! Mass communication standards in your living room",
  cheatEraOnAirSpeak: "You're listening to {title}.",
  cheatEraCodebreaker: "🔐 CODEBREAKER! Decoding...",
  cheatEraLiftoff: "🚀 LIFTOFF! A shared vision of the future of humanity",
  cheatEraDisco: "🪩 DISCO! Remix is born, home games",
  cheatEraGarage: "💾 GARAGE! Built in the garage, anyone can dream",
  cheatEraInsertCoin: "🕹️ INSERT COIN!",
  cheatEraInsertCoinPress: "PRESS START",
  cheatEraLinkCable: "🎮 LINK CABLE! Portable entertainment in your hands",
  cheatEraRebuild: "🧢 REBUILD! Break to fix, right to repair",
  cheatEraFourPlayer: "🎮 FOUR PLAYER! Seeing in three dimensions",
  cheatEraPreloader: "⏳ PRELOADER! Loading...",
  cheatEraRemix: "🔀 REMIX! Dream, remix, own, share, endlessly",
  cheatEraWarpSpeed: "✨ WARP SPEED! We build, own, remix, and share, together",
};
const _t = (context, key) =>
  context && context.t && context.t[key] ? context.t[key] : ERA_CHEAT_T[key];

// the setting that keeps his era (@haxtheweb/utils/lib/user-preferences.js)
const ERA_KEY = "hax.travelerEra";
const ERA_EVENT = "hax-future-traveler-era-changed";
const Z = "var(--ddd-z-modal, 10000)";

/** the code, the era it travels to, its effect and the toast it shows */
export const HAX_ERA_CHEAT_CODES = [
  ["FIRELIGHT", "cave", "firelight", "cheatEraFirelight", "🔥"],
  ["PAPYRUS", "egypt", "papyrus", "cheatEraPapyrus", "📜"],
  ["SETSAIL", "phoenicia", "setSail", "cheatEraSetSail", "⛵"],
  ["ALLROADS", "rome", "allRoads", "cheatEraAllRoads", "🛣️"],
  ["SCRIPTORIUM", "scribes", "scriptorium", "cheatEraScriptorium", "🪶"],
  ["MOVABLETYPE", "press", "movableType", "cheatEraMovableType", "🖨️"],
  [
    "FLYINGMACHINE",
    "renaissance",
    "flyingMachine",
    "cheatEraFlyingMachine",
    "🪽",
  ],
  ["FULLSTEAM", "steam", "fullSteam", "cheatEraFullSteam", "🚂"],
  ["DOTDASH", "nouveau", "dotDash", "cheatEraDotDash", "💡"],
  ["ONAIR", "deco", "onAir", "cheatEraOnAir", "📻"],
  ["CODEBREAKER", "wartime", "codebreaker", "cheatEraCodebreaker", "🔐"],
  ["LIFTOFF", "tomorrow", "liftoff", "cheatEraLiftoff", "🚀"],
  ["DISCO", "rainbow", "disco", "cheatEraDisco", "🪩"],
  ["GARAGE", "stripes", "garage", "cheatEraGarage", "💾"],
  ["INSERTCOIN", "neon", "insertCoin", "cheatEraInsertCoin", "🕹️"],
  ["LINKCABLE", "handheld", "linkCable", "cheatEraLinkCable", "🎮"],
  ["REBUILD", "genx", "rebuild", "cheatEraRebuild", "🧢"],
  ["FOURPLAYER", "polygon", "fourPlayer", "cheatEraFourPlayer", "🎮"],
  ["PRELOADER", "flash", "preloader", "cheatEraPreloader", "⏳"],
  ["REMIX", "now", "remix", "cheatEraRemix", "🔀"],
  ["WARPSPEED", "future", "warpSpeed", "cheatEraWarpSpeed", "✨"],
];

/** codes that already shipped and now also travel to their era */
const TRAVELING_CLASSICS = {
  _executeCheatGeocities: "web",
  _executeCheatDarkWeb: "terminal",
};

/** send the Future Traveler to an era: his mark, the goggles and the
 * system's sounds all follow the event */
export function travelTo(era) {
  // storage can be off; the event still moves everything on the page
  writePreference(ERA_KEY, era === "now" ? undefined : era);
  globalThis.dispatchEvent(
    new CustomEvent(ERA_EVENT, { detail: { era: era, source: "cheat" } }),
  );
}

/** the era the Future Traveler is in now ("now" when none is saved) */
export function currentEra() {
  return readPreference(ERA_KEY, "now") || "now";
}

/** send the Future Traveler one era on, from today through every era in
 * order and back around; returns the era he arrived in */
export function travelToNextEra() {
  const at = HAX_TRAVELER_ERAS.findIndex((e) => e.id === currentEra());
  const next = HAX_TRAVELER_ERAS[(at + 1) % HAX_TRAVELER_ERAS.length];
  travelTo(next.id);
  return next;
}

const still = () =>
  globalThis.matchMedia &&
  globalThis.matchMedia("(prefers-reduced-motion: reduce)").matches;

const doc = () => globalThis.document;

/** an element with inline styles, and text when given */
function el(tag, style = "", text = "") {
  const node = doc().createElement(tag);
  if (style) {
    node.style.cssText = style;
  }
  if (text) {
    node.textContent = text;
  }
  return node;
}

/** an svg element with attributes */
function svgEl(tag, attrs = {}) {
  const node = doc().createElementNS("http://www.w3.org/2000/svg", tag);
  Object.keys(attrs).forEach((k) => node.setAttribute(k, attrs[k]));
  return node;
}

/**
 * A layer over the whole page that clicks go through, taken away after
 * `ms` (it fades out over the last 400ms).
 */
function layer(ms, style = "") {
  const node = el(
    "div",
    `position:fixed;inset:0;pointer-events:none;z-index:${Z};transition:opacity .4s ease;${style}`,
  );
  node.setAttribute("aria-hidden", "true");
  node.dataset.haxEraCheat = "";
  doc().body.appendChild(node);
  globalThis.setTimeout(() => {
    node.style.opacity = "0";
  }, ms - 400);
  globalThis.setTimeout(() => node.remove(), ms);
  return node;
}

/** a stylesheet for the page, taken away after `ms` */
function sheet(css, ms) {
  const node = el("style");
  node.textContent = css;
  node.dataset.haxEraCheat = "";
  doc().head.appendChild(node);
  globalThis.setTimeout(() => node.remove(), ms);
  return node;
}

/** the page's own filter, changed for `ms` and put back exactly */
function filterPage(filter, ms) {
  const body = doc().body;
  if (typeof body.dataset.haxEraFilter !== "undefined") {
    return;
  }
  body.dataset.haxEraFilter = body.style.filter || "";
  body.style.transition = "filter .6s ease-in-out";
  body.style.filter = `${body.dataset.haxEraFilter} ${filter}`.trim();
  globalThis.setTimeout(() => {
    body.style.filter = body.dataset.haxEraFilter || "";
    delete body.dataset.haxEraFilter;
  }, ms);
}

/** the effects, one per code; each ends by itself */
const EFFECTS = {
  // the page goes dark and a torch glow follows your pointer
  firelight() {
    const node = layer(
      5000,
      "--x:50vw;--y:45vh;background:radial-gradient(circle at var(--x) var(--y),rgb(255 170 60 / .08) 0,rgb(255 140 40 / .05) 110px,rgb(18 10 4 / .9) 260px);",
    );
    const move = (e) => {
      node.style.setProperty("--x", `${e.clientX}px`);
      node.style.setProperty("--y", `${e.clientY}px`);
    };
    globalThis.addEventListener("pointermove", move);
    globalThis.setTimeout(
      () => globalThis.removeEventListener("pointermove", move),
      5000,
    );
  },
  // the page rolls up like a scroll and unrolls
  papyrus() {
    sheet(
      `@keyframes hax-era-papyrus{0%,100%{clip-path:inset(0 0 0 0)}45%,55%{clip-path:inset(0 0 92% 0)}}
      body{animation:hax-era-papyrus 1.8s ease-in-out}`,
      1900,
    );
    layer(1900, "background:linear-gradient(#e8d5a3,#d9c08a);opacity:.25;");
  },
  // headings spell themselves out over rolling waves
  setSail() {
    sheet(
      `@keyframes hax-era-spell{from{clip-path:inset(0 100% 0 0)}to{clip-path:inset(0 0 0 0)}}
      h1,h2,h3{animation:hax-era-spell 1.6s ease-out both}`,
      1800,
    );
    const node = layer(3500, "top:auto;height:90px;");
    const svg = svgEl("svg", {
      viewBox: "0 0 240 40",
      preserveAspectRatio: "none",
      width: "100%",
      height: "100%",
    });
    let d = "M-60 20";
    for (let i = 0; i < 26; i++) {
      d += " q6 -10 12 0 t12 0";
    }
    const path = svgEl("path", {
      d: d,
      fill: "none",
      stroke: "#1e7fa3",
      "stroke-width": "3",
    });
    path.animate([{ transform: "none" }, { transform: "translateX(24px)" }], {
      duration: 1400,
      iterations: Infinity,
    });
    svg.appendChild(path);
    node.appendChild(svg);
  },
  // roads are drawn from here to every link on the page
  allRoads() {
    const node = layer(4200);
    const w = globalThis.innerWidth;
    const h = globalThis.innerHeight;
    const svg = svgEl("svg", {
      viewBox: `0 0 ${w} ${h}`,
      width: "100%",
      height: "100%",
    });
    const ox = w / 2;
    const oy = h / 2;
    const links = Array.from(doc().querySelectorAll("a[href]"))
      .map((a) => a.getBoundingClientRect())
      .filter((r) => r.width && r.bottom > 0 && r.top < h)
      .slice(0, 30);
    links.forEach((r, i) => {
      const x = r.left + r.width / 2;
      const y = r.top + r.height / 2;
      const road = svgEl("path", {
        d: `M${ox} ${oy} Q${(ox + x) / 2} ${Math.min(oy, y) - 60} ${x} ${y}`,
        fill: "none",
        stroke: "#8d7f68",
        "stroke-width": "5",
        "stroke-linecap": "round",
        "stroke-dasharray": "2000",
        "stroke-dashoffset": "2000",
      });
      const line = svgEl("path", {
        d: road.getAttribute("d"),
        fill: "none",
        stroke: "#f6efdd",
        "stroke-width": "1.2",
        "stroke-dasharray": "8 8",
      });
      road.animate([{ strokeDashoffset: 2000 }, { strokeDashoffset: 0 }], {
        duration: 1400,
        delay: i * 40,
        fill: "forwards",
      });
      line.animate([{ opacity: 0 }, { opacity: 1 }], {
        duration: 400,
        delay: 1300 + i * 40,
        fill: "forwards",
      });
      line.style.opacity = "0";
      svg.appendChild(road);
      svg.appendChild(line);
    });
    svg.appendChild(
      svgEl("circle", {
        cx: ox,
        cy: oy,
        r: "9",
        fill: "#9b1c1c",
        stroke: "#c9a227",
        "stroke-width": "3",
      }),
    );
    node.appendChild(svg);
  },
  // the first letter of every paragraph becomes an illuminated capital
  scriptorium() {
    sheet(
      `p::first-letter{float:left;font-family:'Old English Text MT',UnifrakturCook,Luminari,Georgia,serif;font-size:2.8em;line-height:.9;color:#1f4e8c;background:#f1d27a;border:2px solid #c89b2a;padding:.04em .12em;margin:.06em .14em 0 0}`,
      6000,
    );
  },
  // text is set letter by letter, the red ink out of register
  movableType() {
    sheet(
      `@keyframes hax-era-set{from{clip-path:inset(0 100% 0 0)}to{clip-path:inset(0 0 0 0)}}
      p,li,h1,h2,h3{animation:hax-era-set 1.4s linear both;text-shadow:.06em .04em 0 rgb(179 38 30 / .5)}`,
      4000,
    );
  },
  // the page becomes a red-chalk sketch with construction lines
  flyingMachine() {
    filterPage("sepia(1) saturate(1.8) hue-rotate(-18deg) contrast(.92)", 5000);
    const node = layer(5000, "opacity:.45;");
    const svg = svgEl("svg", {
      viewBox: "0 0 100 100",
      preserveAspectRatio: "xMidYMid meet",
      width: "100%",
      height: "100%",
    });
    const chalk = { fill: "none", stroke: "#8a3b22", "stroke-width": ".3" };
    svg.appendChild(svgEl("circle", { cx: 50, cy: 50, r: 42, ...chalk }));
    svg.appendChild(
      svgEl("rect", { x: 12, y: 12, width: 76, height: 76, ...chalk }),
    );
    svg.appendChild(
      svgEl("path", {
        d: "M50 2V98M2 50H98M8 8 92 92M92 8 8 92",
        ...chalk,
        "stroke-dasharray": "1.5 1.2",
      }),
    );
    node.appendChild(svg);
  },
  // buttons puff smoke when pressed
  fullSteam() {
    const puff = (e) => {
      if (!e.target.closest || !e.target.closest("button,a,[role='button']")) {
        return;
      }
      [0, 1, 2].forEach((i) => {
        const p = el(
          "div",
          `position:fixed;left:${e.clientX - 10}px;top:${e.clientY - 10}px;width:${18 + i * 6}px;height:${18 + i * 6}px;border-radius:50%;background:#9a9080;opacity:0;pointer-events:none;z-index:${Z};`,
        );
        p.setAttribute("aria-hidden", "true");
        doc().body.appendChild(p);
        p.animate(
          [
            { opacity: 0.8, transform: "translate(0,0) scale(.4)" },
            {
              opacity: 0,
              transform: `translate(${10 + i * 8}px,${-40 - i * 14}px) scale(1.3)`,
            },
          ],
          { duration: 1100, delay: i * 120, easing: "ease-out" },
        ).onfinish = () => p.remove();
      });
    };
    globalThis.addEventListener("pointerdown", puff, true);
    globalThis.setTimeout(
      () => globalThis.removeEventListener("pointerdown", puff, true),
      10000,
    );
  },
  // carbon-filament bulbs light along the top, one after another
  dotDash() {
    const node = layer(
      4200,
      "bottom:auto;height:48px;display:flex;justify-content:space-evenly;align-items:center;background:linear-gradient(#1f3f3b,transparent);",
    );
    for (let i = 0; i < 9; i++) {
      const bulb = el(
        "div",
        "width:18px;height:24px;border-radius:50% 50% 40% 40%;border:2px solid #c9a94e;background:rgb(243 236 214 / .3);",
      );
      bulb.animate(
        [
          { background: "rgb(243 236 214 / .3)", boxShadow: "none" },
          {
            background: "#ffe08a",
            boxShadow: "0 0 14px 4px rgb(255 200 90 / .7)",
          },
        ],
        { duration: 500, delay: i * 350, fill: "forwards" },
      );
      node.appendChild(bulb);
    }
  },
  // a radio dial sweeps and the page title is announced
  onAir(editorInstance, SuperDaemonInstance) {
    const node = layer(
      3600,
      "top:auto;left:50%;right:auto;bottom:24px;width:min(480px,90vw);height:64px;transform:translateX(-50%);border-radius:12px;border:3px solid #d4af37;background:#101010;overflow:hidden;",
    );
    const ticks = el(
      "div",
      "position:absolute;inset:12px 16px;background:repeating-linear-gradient(90deg,#d4af37 0 2px,transparent 2px 22px);opacity:.6;",
    );
    const needle = el(
      "div",
      "position:absolute;top:6px;bottom:6px;left:16px;width:3px;background:#ff5a3c;",
    );
    needle.animate(
      [{ left: "16px" }, { left: "calc(100% - 20px)" }, { left: "62%" }],
      { duration: 2200, easing: "ease-in-out", fill: "forwards" },
    );
    node.append(ticks, needle);
    const title =
      (doc().title || "").split(/[|·–-]/)[0].trim() ||
      _t(editorInstance, "cheatEraOnAir");
    if (SuperDaemonInstance && SuperDaemonInstance.merlinSpeak) {
      SuperDaemonInstance.merlinSpeak(
        _t(editorInstance, "cheatEraOnAirSpeak").replace("{title}", title),
      );
    }
  },
  // the page title scrambles into cipher, then decodes
  codebreaker() {
    const node = layer(
      3200,
      "display:grid;place-items:center;background:rgb(44 48 24 / .55);",
    );
    const card = el(
      "div",
      "max-width:90vw;padding:20px 28px;border:3px solid #efe3c4;background:#2c3018;color:#efe3c4;font:700 clamp(20px,4vw,40px)/1.2 'Courier New',monospace;letter-spacing:.12em;text-align:center;",
    );
    node.appendChild(card);
    const plain = ((doc().title || "HAX").split(/[|·–-]/)[0].trim() || "HAX")
      .toUpperCase()
      .slice(0, 28);
    const A = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
    let shown = 0;
    let step = 0;
    const tick = globalThis.setInterval(() => {
      step++;
      if (step > 6) {
        shown++;
      }
      card.textContent = plain
        .split("")
        .map((ch, i) =>
          i < shown || ch === " " ? ch : A[(i * 7 + step * 11) % A.length],
        )
        .join("");
      if (shown >= plain.length) {
        globalThis.clearInterval(tick);
      }
    }, 110);
  },
  // three, two, one, then the pillar colors pass in order
  liftoff() {
    const node = layer(
      4600,
      "display:grid;place-items:center;font:900 min(30vw,240px)/1 'Arial Black',Arial,sans-serif;color:#1a2a44;text-shadow:0 0 0 #fff,4px 4px 0 #f3e6c4;",
    );
    const n = el("div", "", "3");
    node.appendChild(n);
    globalThis.setTimeout(() => {
      n.textContent = "2";
    }, 1000);
    globalThis.setTimeout(() => {
      n.textContent = "1";
    }, 2000);
    globalThis.setTimeout(() => {
      n.remove();
      const band = el(
        "div",
        "position:absolute;left:0;right:0;height:60vh;background:linear-gradient(#2a7f86 0 12.5%,#1e407c 0 25%,#e98300 0 37.5%,#3ea39e 0 50%,#ffd100 0 62.5%,#009cde 0 75%,#bc204b 0 87.5%,#99cc00 0);opacity:.7;",
      );
      node.appendChild(band);
      band.animate(
        [
          { transform: "translateY(110vh)" },
          { transform: "translateY(-120vh)" },
        ],
        { duration: 1400, easing: "ease-in", fill: "forwards" },
      );
    }, 3000);
  },
  // a mirror-ball glow drifts across the page
  disco() {
    const node = layer(5000, "mix-blend-mode:screen;opacity:.45;");
    ["#f2b632", "#e8742c", "#c8402a", "#f6e7c1", "#ff6fb5", "#7fd1ff"].forEach(
      (c, i) => {
        const spot = el(
          "div",
          `position:absolute;left:${10 + i * 14}%;top:${15 + ((i * 37) % 60)}%;width:22vmin;height:22vmin;border-radius:50%;background:radial-gradient(circle,${c},transparent 70%);`,
        );
        spot.animate(
          [
            { transform: "translate(0,0)" },
            {
              transform: `translate(${i % 2 ? -12 : 12}vw,${i % 3 ? 8 : -8}vh)`,
            },
          ],
          {
            duration: 2400 + i * 300,
            direction: "alternate",
            iterations: Infinity,
            easing: "ease-in-out",
          },
        );
        node.appendChild(spot);
      },
    );
  },
  // the page boots line by line, like loading from disk
  garage() {
    const node = layer(
      3600,
      "background:#111;color:#ffffff;font:700 18px/1.5 'Courier New',monospace;padding:24px;",
    );
    [
      "HAX HOME COMPUTER",
      "64K RAM READY",
      'LOAD "PAGE"',
      "SEARCHING FOR PAGE",
      "LOADING",
      "READY.",
    ].forEach((line, i) => {
      const row = el("div", "opacity:0;", line);
      row.animate([{ opacity: 0 }, { opacity: 1 }], {
        duration: 1,
        delay: 300 + i * 350,
        fill: "forwards",
      });
      node.appendChild(row);
    });
    node.animate(
      [{ clipPath: "inset(0 0 0 0)" }, { clipPath: "inset(100% 0 0 0)" }],
      { duration: 900, delay: 2600, easing: "steps(6, end)", fill: "forwards" },
    );
  },
  // an arcade attract screen
  insertCoin(editorInstance) {
    const node = layer(
      4000,
      "display:grid;place-items:center;align-content:center;gap:16px;background:rgb(20 8 31 / .78);box-shadow:inset 0 0 0 4px #ff4fb0,inset 0 0 40px #2fe6ff;font:900 clamp(28px,6vw,64px)/1 'Courier New',monospace;color:#2fe6ff;text-shadow:0 0 10px #2fe6ff;",
    );
    const press = el(
      "div",
      "color:#ffe14a;font-size:.5em;text-shadow:0 0 8px #ffe14a;",
      _t(editorInstance, "cheatEraInsertCoinPress"),
    );
    press.animate([{ opacity: 1 }, { opacity: 0.15 }], {
      duration: 500,
      direction: "alternate",
      iterations: Infinity,
      easing: "steps(1, end)",
    });
    node.append(el("div", "", "HAX"), press);
  },
  // the page shrinks to a four-green handheld screen
  linkCable() {
    filterPage("grayscale(1) contrast(1.15)", 5000);
    layer(
      5000,
      "background:#8bac0f;mix-blend-mode:multiply;box-shadow:inset 0 0 0 18px #2f2f3a,inset 0 0 0 22px #0f380f;",
    );
  },
  // the page cracks like glass, then snaps back together
  rebuild() {
    const node = layer(2000);
    const w = globalThis.innerWidth;
    const h = globalThis.innerHeight;
    const svg = svgEl("svg", {
      viewBox: `0 0 ${w} ${h}`,
      width: "100%",
      height: "100%",
    });
    const cx = w / 2;
    const cy = h * 0.45;
    const spokes = [0, 38, 81, 122, 163, 205, 248, 291, 330];
    spokes.forEach((deg, i) => {
      const a = (deg * Math.PI) / 180;
      const r1 = Math.max(w, h) * 0.8;
      const mid = r1 * (0.25 + (i % 3) * 0.08);
      const bend = ((i % 2 ? 1 : -1) * 14 * Math.PI) / 180;
      const crack = svgEl("path", {
        d: `M${cx} ${cy}L${cx + mid * Math.cos(a)} ${cy + mid * Math.sin(a)}L${cx + r1 * Math.cos(a + bend)} ${cy + r1 * Math.sin(a + bend)}`,
        fill: "none",
        stroke: "#e9e4d8",
        "stroke-width": "2",
        "stroke-dasharray": "3000",
        "stroke-dashoffset": "3000",
      });
      crack.animate([{ strokeDashoffset: 3000 }, { strokeDashoffset: 0 }], {
        duration: 260,
        fill: "forwards",
      });
      svg.appendChild(crack);
    });
    node.appendChild(svg);
    doc().body.animate(
      [
        { transform: "none" },
        { transform: "translate(-3px,2px)" },
        { transform: "translate(3px,-1px)" },
        { transform: "none" },
      ],
      { duration: 300, delay: 120 },
    );
    node.animate([{ opacity: 1 }, { opacity: 0 }], {
      duration: 300,
      delay: 1300,
      fill: "forwards",
    });
  },
  // the screen splits into four quadrants, one per player
  fourPlayer() {
    const node = layer(
      4000,
      "background:linear-gradient(#22252b,#22252b) 50% 0/6px 100% no-repeat,linear-gradient(#22252b,#22252b) 0 50%/100% 6px no-repeat;",
    );
    [
      ["P1", "#e5352b", "top:12px;left:12px;"],
      ["P2", "#2f9bd8", "top:12px;right:12px;"],
      ["P3", "#ffd21f", "bottom:12px;left:12px;"],
      ["P4", "#3ea34a", "bottom:12px;right:12px;"],
    ].forEach(([label, color, at]) =>
      node.appendChild(
        el(
          "div",
          `position:absolute;${at}padding:4px 10px;border-radius:6px;background:${color};color:#111;font:900 20px/1 'Arial Black',Arial,sans-serif;`,
          label,
        ),
      ),
    );
  },
  // a cartoon loading bar fills, then the page pops in
  preloader(editorInstance) {
    const node = layer(
      2600,
      "display:grid;place-items:center;align-content:center;gap:14px;background:#ffffff;color:#111;font:700 22px/1 'Comic Sans MS','Trebuchet MS',sans-serif;",
    );
    const bar = el(
      "div",
      "width:min(360px,80vw);height:26px;border:4px solid #111;border-radius:14px;overflow:hidden;background:#fff;",
    );
    const fillBar = el("div", "height:100%;width:0;background:#2f9bd8;");
    bar.appendChild(fillBar);
    fillBar.animate([{ width: "0%" }, { width: "100%" }], {
      duration: 1700,
      easing: "ease-in-out",
      fill: "forwards",
    });
    node.append(el("div", "", _t(editorInstance, "cheatEraPreloader")), bar);
    node.animate(
      [
        { transform: "scale(1)", opacity: 1 },
        { transform: "scale(1.15)", opacity: 0 },
      ],
      { duration: 350, delay: 1900, easing: "ease-in", fill: "forwards" },
    );
  },
  // the logo remixes block by block through the eras, then lands lit
  async remix() {
    const eras =
      await import("@haxtheweb/hax-network-bar/lib/hax-future-traveler.js");
    const { render } = await import("lit");
    const node = layer(
      5200,
      "display:grid;place-items:center;--future-traveler-size:min(40vmin,320px);",
    );
    const box = el("div", "", "");
    box.className = "ft-host";
    const holder = el("div");
    doc().body.appendChild(holder);
    const root = holder.attachShadow({ mode: "open" });
    root.adoptedStyleSheets = [eras.HaxFutureTravelerStyles.styleSheet];
    root.appendChild(box);
    node.appendChild(holder);
    const n = eras.HAX_TRAVELER_REMIX_GRID;
    const ids = eras.HAX_TRAVELER_ERAS.map((e) => e.id).filter(
      (id) => id !== "now",
    );
    const cells = Array.from({ length: n * n }, (_, i) => i);
    const mix = cells.map(() => "now");
    let k = 0;
    const order = [0, 4, 8, 2, 6, 1, 5, 3, 7];
    const tick = () => {
      if (k < order.length) {
        mix[order[k]] = ids[(k * 5 + 3) % ids.length];
        render(eras.futureTravelerMix([...mix]), box);
        k++;
        globalThis.setTimeout(tick, 380);
      } else if (k < order.length + n) {
        const row = k - order.length;
        cells
          .filter((i) => Math.floor(i / n) === row)
          .forEach((i) => {
            mix[i] = "now";
          });
        render(eras.futureTravelerMix([...mix]), box);
        k++;
        globalThis.setTimeout(tick, 340);
      } else {
        box.style.cssText = "";
        box.classList.add("ft-host");
        render(eras.futureTraveler("now"), box);
        // lit, as when he is hovered
        box.querySelector(".ft-lit")?.setAttribute("fill", "#ffd21f");
        box.querySelector(".ft-lit-rays")?.setAttribute("opacity", "1");
      }
    };
    render(eras.futureTravelerMix([...mix]), box);
    globalThis.setTimeout(tick, 300);
  },
  // stars drift past and the page eases forward
  warpSpeed() {
    const node = layer(3200, "overflow:hidden;");
    for (let i = 0; i < 28; i++) {
      const s = el(
        "div",
        `position:absolute;left:100%;top:${(i * 37) % 100}%;width:${18 + (i % 4) * 14}px;height:2px;border-radius:2px;background:${["#e8f0ff", "#2fd3e0", "#ffd21f", "#bc204b"][i % 4]};opacity:.7;`,
      );
      s.animate(
        [{ transform: "translateX(0)" }, { transform: "translateX(-110vw)" }],
        {
          duration: 1400 + (i % 5) * 260,
          delay: (i % 7) * 140,
          iterations: Infinity,
          easing: "linear",
        },
      );
      node.appendChild(s);
    }
    doc().body.animate(
      [
        { transform: "none" },
        { transform: "translateX(6px)" },
        { transform: "none" },
      ],
      { duration: 2600, easing: "ease-in-out" },
    );
  },
};

/**
 * Define every era's cheat code in Merlin's developer commands
 * @param {Object} editorInstance the HAXcms site editor UI
 * @param {Object} SuperDaemonInstance Merlin
 */
export function defineEraCheatCodes(editorInstance, SuperDaemonInstance) {
  HAX_ERA_CHEAT_CODES.forEach(([code, era, , , mark], i) => {
    SuperDaemonInstance.defineOption({
      title: code,
      icon: "hax:future-traveler",
      textCharacter: mark,
      tags: ["cheat", "era", "time", "future traveler", era],
      // developer commands only (the > list), never global search
      context: [">"],
      // ultra low: listed after every real developer command
      priority: 900100 + i,
      eventName: "super-daemon-element-method",
      path: `>cheat/${code.toLowerCase()}`,
      value: {
        target: editorInstance,
        method: "_executeEraCheat",
        args: [code],
      },
    });
  });
}

/**
 * Add the era cheat codes' method to the editor, and have the classics
 * that belong to an era (GEOCITIES, DARKWEB) travel there too
 * @param {Object} editorInstance the HAXcms site editor UI
 * @param {Object} SuperDaemonInstance Merlin
 */
export function addEraCheatCodeMethods(editorInstance, SuperDaemonInstance) {
  editorInstance._executeEraCheat = function (code) {
    const found = HAX_ERA_CHEAT_CODES.find((c) => c[0] === code);
    if (!found) {
      return;
    }
    const [, era, effect, toast] = found;
    travelTo(era);
    cheatToast(_t(editorInstance, toast));
    SuperDaemonInstance.close();
    if (!still() && EFFECTS[effect]) {
      Promise.resolve(
        EFFECTS[effect](editorInstance, SuperDaemonInstance),
      ).catch((e) => console.warn(e));
    }
  };
  Object.keys(TRAVELING_CLASSICS).forEach((method) => {
    const original = editorInstance[method];
    if (typeof original === "function") {
      editorInstance[method] = function (...args) {
        travelTo(TRAVELING_CLASSICS[method]);
        return original.apply(this, args);
      };
    }
  });
}
