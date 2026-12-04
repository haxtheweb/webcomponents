/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 *
 * Era scenes to stand in, after the HAX posters of each era
 * (https://github.com/haxtheweb/art/tree/main/haxtheweb/posters): an
 * animated backdrop behind you, and the era's own chrome over the whole
 * view (a broadcast card, a handheld's screen bezel, a browser window, a
 * terminal prompt), so the camera reads as a show from that time. Drawn on
 * canvas every frame, no images to load.
 *
 * Each scene has back(ctx, W, H, t) and front(ctx, W, H, t); t is seconds.
 */

const TAU = Math.PI * 2;

const fill = (ctx, color, W, H) => {
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, W, H);
};

const vertical = (ctx, W, H, stops) => {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  stops.forEach((c, i) => g.addColorStop(i / (stops.length - 1), c));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
};

/** rays from a point, turning slowly */
const rays = (ctx, x, y, r, n, a, b, turn) => {
  for (let i = 0; i < n; i++) {
    const s = (i / n) * TAU + turn;
    ctx.fillStyle = i % 2 ? a : b;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.arc(x, y, r, s, s + TAU / n);
    ctx.closePath();
    ctx.fill();
  }
};

const gear = (ctx, x, y, r, teeth, turn, color) => {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(turn);
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < teeth * 2; i++) {
    const a = (i / (teeth * 2)) * TAU;
    const rr = i % 2 ? r : r * 1.18;
    ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fill();
  ctx.globalCompositeOperation = "destination-out";
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.35, 0, TAU);
  ctx.fill();
  ctx.restore();
};

/** a caption bar along the bottom, in the era's type and colors */
const caption = (ctx, W, H, o) => {
  const h = Math.round(H * 0.14);
  ctx.fillStyle = o.bg;
  ctx.fillRect(0, H - h, W, h);
  if (o.rule) {
    ctx.fillStyle = o.rule;
    ctx.fillRect(0, H - h, W, Math.max(2, h * 0.06));
  }
  ctx.fillStyle = o.color;
  ctx.font = `${o.weight || "bold"} ${Math.round(h * 0.42)}px ${o.font}`;
  ctx.textBaseline = "middle";
  ctx.textAlign = o.align || "center";
  const x = o.align === "left" ? h * 0.4 : W / 2;
  ctx.fillText(o.text, x, H - h / 2, W - h * 0.8);
};

/** a title card along the top */
const title = (ctx, W, H, o) => {
  const h = Math.round(H * 0.11);
  ctx.fillStyle = o.color;
  ctx.font = `${o.weight || "bold"} ${Math.round(h * 0.62)}px ${o.font}`;
  ctx.textBaseline = "middle";
  ctx.textAlign = "center";
  if (o.glow) {
    ctx.shadowColor = o.glow;
    ctx.shadowBlur = h * 0.5;
  }
  ctx.fillText(o.text, W / 2, h * 0.7, W * 0.9);
  ctx.shadowBlur = 0;
};

const frameBorder = (ctx, W, H, color, width) => {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.strokeRect(width / 2, width / 2, W - width, H - width);
};

const scanlines = (ctx, W, H, alpha) => {
  ctx.fillStyle = `rgba(0,0,0,${alpha})`;
  for (let y = 0; y < H; y += 3) {
    ctx.fillRect(0, y, W, 1);
  }
};

// a fixed scatter, so stars and rain do not jump between frames
const scatter = (n, seed) => {
  const out = [];
  let s = seed;
  for (let i = 0; i < n; i++) {
    s = (s * 9301 + 49297) % 233280;
    const a = s / 233280;
    s = (s * 9301 + 49297) % 233280;
    out.push([a, s / 233280]);
  }
  return out;
};
const STARS = scatter(70, 7);
const DROPS = scatter(40, 11);
const COLUMNS = scatter(24, 5);

export const ERA_SCENES = {
  // today: HAX blue, windows of ideas drifting by, a live lower third
  now: {
    back(ctx, W, H, t) {
      vertical(ctx, W, H, ["#001e44", "#1e407c", "#3e8ac6"]);
      for (let i = 0; i < 6; i++) {
        const x = ((i * 0.21 + t * 0.03 * (1 + (i % 3))) % 1.3) * W - W * 0.15;
        const y = H * (0.12 + ((i * 0.37) % 0.6));
        ctx.fillStyle = "rgba(255,255,255,0.14)";
        ctx.fillRect(x, y, W * 0.18, H * 0.12);
        ctx.fillStyle = "rgba(255,255,255,0.3)";
        ctx.fillRect(x, y, W * 0.18, H * 0.02);
      }
    },
    front(ctx, W, H, t) {
      caption(ctx, W, H, {
        bg: "rgba(0,30,68,0.88)",
        rule: "#ffd100",
        color: "#ffffff",
        font: "sans-serif",
        align: "left",
        text: "HAX LIVE  ·  The Future Traveler, today",
      });
      if (Math.floor(t * 1.5) % 2) {
        ctx.fillStyle = "#bc204b";
        ctx.beginPath();
        ctx.arc(W - H * 0.06, H * 0.06, H * 0.02, 0, TAU);
        ctx.fill();
      }
    },
  },
  // 1880s steam age: parchment, brass gears, an engraved bill
  steam: {
    back(ctx, W, H, t) {
      vertical(ctx, W, H, ["#efe2c0", "#d9c69a"]);
      gear(ctx, W * 0.08, H * 0.12, H * 0.16, 12, t * 0.4, "#8a6a3b");
      gear(ctx, W * 0.92, H * 0.14, H * 0.13, 10, -t * 0.5, "#8a6a3b");
      gear(ctx, W * 0.85, H * 0.6, H * 0.1, 9, t * 0.6, "#a7844d");
      gear(ctx, W * 0.12, H * 0.62, H * 0.09, 8, -t * 0.7, "#a7844d");
    },
    front(ctx, W, H) {
      frameBorder(ctx, W, H, "#5b4425", Math.max(3, W * 0.012));
      title(ctx, W, H, {
        color: "#3d2b14",
        font: "Georgia, serif",
        text: "THE GRAND & MARVELLOUS HAX",
      });
      caption(ctx, W, H, {
        bg: "#e6d5ab",
        rule: "#5b4425",
        color: "#3d2b14",
        font: "Georgia, serif",
        weight: "italic bold",
        text: "Open Source Authoring Engine  ·  Est. 1885",
      });
    },
  },
  // 1900s nouveau: cream, swaying green vines, a gilded arch
  nouveau: {
    back(ctx, W, H, t) {
      vertical(ctx, W, H, ["#f4ecd6", "#e5d8b4"]);
      ctx.strokeStyle = "#4f7a4a";
      ctx.lineWidth = Math.max(2, W * 0.008);
      [0.06, 0.94].forEach((side) => {
        ctx.beginPath();
        for (let y = 0; y <= H; y += 4) {
          const x = W * side + Math.sin(y / (H * 0.08) + t) * W * 0.03;
          if (y === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      });
      ctx.strokeStyle = "#b08d3c";
      ctx.beginPath();
      ctx.arc(W / 2, H * 0.95, W * 0.48, Math.PI, TAU);
      ctx.stroke();
    },
    front(ctx, W, H) {
      title(ctx, W, H, {
        color: "#2f5a33",
        font: "Georgia, serif",
        weight: "normal",
        text: "HAX",
      });
      caption(ctx, W, H, {
        bg: "#2f5a33",
        color: "#f4ecd6",
        font: "Georgia, serif",
        text: "A Modern Marvel of the New Century",
      });
    },
  },
  // 1920s deco: black and gold sunburst, stepped frame
  deco: {
    back(ctx, W, H, t) {
      fill(ctx, "#0d0d0d", W, H);
      rays(ctx, W / 2, H * 1.05, W, 28, "#1c1708", "#3a2f10", t * 0.05);
    },
    front(ctx, W, H) {
      frameBorder(ctx, W, H, "#c9a23f", Math.max(3, W * 0.01));
      frameBorder(ctx, W, H, "#c9a23f", Math.max(1, W * 0.003) + W * 0.025);
      title(ctx, W, H, {
        color: "#e3c26b",
        font: "Georgia, serif",
        text: "THE CAT'S PAJAMAS PRESENTS HAX",
      });
      caption(ctx, W, H, {
        bg: "#0d0d0d",
        rule: "#c9a23f",
        color: "#e3c26b",
        font: "Georgia, serif",
        text: "Humans  +  Agents  =  Amazing Experience",
      });
    },
  },
  // 1940s: olive drab rays, a stenciled call to build
  wartime: {
    back(ctx, W, H, t) {
      fill(ctx, "#4b5320", W, H);
      rays(ctx, W / 2, H * 0.55, W, 20, "#5a6327", "#c2b280", t * 0.03);
    },
    front(ctx, W, H) {
      title(ctx, W, H, {
        color: "#f2e8cf",
        font: "Impact, sans-serif",
        text: "WE CAN BUILD IT!",
      });
      caption(ctx, W, H, {
        bg: "#7a1f1f",
        color: "#f2e8cf",
        font: "Impact, sans-serif",
        weight: "normal",
        text: "EVERY ERA HAD ITS TOOLS. THIS ONE'S YOURS.",
      });
    },
  },
  // 1960s world of tomorrow: a rainbow sky, a dome and a rocket rising
  tomorrow: {
    back(ctx, W, H, t) {
      vertical(ctx, W, H, ["#1d6f8f", "#3fa7b5", "#e9d9a6"]);
      const colors = ["#e85d4a", "#f2a33a", "#f2d04a", "#5cb85c", "#3f8fd2"];
      colors.forEach((c, i) => {
        ctx.strokeStyle = c;
        ctx.lineWidth = H * 0.035;
        ctx.beginPath();
        ctx.arc(W * 0.2, H * 1.1, H * (0.75 + i * 0.035), Math.PI * 1.2, TAU);
        ctx.stroke();
      });
      ctx.fillStyle = "#d9733a";
      ctx.beginPath();
      ctx.ellipse(W / 2, H * 1.2, W * 0.9, H * 0.42, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = "#6fa8dc";
      ctx.beginPath();
      ctx.arc(W * 0.22, H * 0.8, H * 0.14, Math.PI, TAU);
      ctx.fill();
      const ry = H * 0.75 - ((t * 0.08) % 1) * H;
      ctx.fillStyle = "#f4f4f4";
      ctx.fillRect(W * 0.86, ry, W * 0.035, H * 0.16);
      ctx.fillStyle = "#e85d4a";
      ctx.beginPath();
      ctx.moveTo(W * 0.86, ry);
      ctx.lineTo(W * 0.8775, ry - H * 0.05);
      ctx.lineTo(W * 0.895, ry);
      ctx.fill();
    },
    front(ctx, W, H) {
      caption(ctx, W, H, {
        bg: "#f2e6c9",
        rule: "#1d6f8f",
        color: "#1d3f5c",
        font: "sans-serif",
        text: "HAX WORLD OF TOMORROW  ·  The home of the future, now!",
      });
    },
  },
  // 1970s: far-out rainbow arcs
  rainbow: {
    back(ctx, W, H, t) {
      fill(ctx, "#f6e6c4", W, H);
      const colors = ["#6b3a1f", "#c4572a", "#e8892f", "#f2c14e"];
      colors.forEach((c, i) => {
        ctx.strokeStyle = c;
        ctx.lineWidth = H * 0.07;
        ctx.beginPath();
        ctx.arc(
          W / 2,
          H * 0.95,
          H * (0.75 - i * 0.075) + Math.sin(t) * 2,
          Math.PI,
          TAU,
        );
        ctx.stroke();
      });
    },
    front(ctx, W, H) {
      title(ctx, W, H, {
        color: "#6b3a1f",
        font: "Georgia, serif",
        weight: "italic bold",
        text: "HAX",
      });
      caption(ctx, W, H, {
        bg: "#c4572a",
        color: "#f6e6c4",
        font: "Georgia, serif",
        text: "for out authoring for the far-out future",
      });
    },
  },
  // 1980s corporate: business-machine stripes
  stripes: {
    back(ctx, W, H) {
      fill(ctx, "#f5f5f5", W, H);
      ctx.fillStyle = "#1f3e8c";
      const bands = 14;
      for (let i = 0; i < bands; i++) {
        if (i % 2 === 0) {
          ctx.fillRect(0, (H * 0.1 * i) / 1.4, W, (H * 0.1) / 1.4);
        }
      }
    },
    front(ctx, W, H) {
      caption(ctx, W, H, {
        bg: "#111111",
        color: "#ffffff",
        font: "monospace",
        text: "HAX BUSINESS MACHINES  ·  HUMANS + AGENTS",
      });
    },
  },
  // 1980s cyberpunk: synthwave sun, a moving grid, neon rain
  neon: {
    back(ctx, W, H, t) {
      vertical(ctx, W, H, ["#14002b", "#3a0a52", "#14002b"]);
      const sx = W / 2;
      const sy = H * 0.5;
      const sr = H * 0.22;
      const g = ctx.createLinearGradient(0, sy - sr, 0, sy + sr);
      g.addColorStop(0, "#ffd36b");
      g.addColorStop(1, "#ff3fa4");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(sx, sy, sr, Math.PI, TAU);
      ctx.fill();
      ctx.fillStyle = "#14002b";
      for (let i = 1; i < 6; i++) {
        ctx.fillRect(sx - sr, sy - sr * (i / 6), sr * 2, sr * 0.04 * i);
      }
      ctx.strokeStyle = "#ff3fa4";
      ctx.lineWidth = 1;
      const horizon = H * 0.5;
      for (let i = 0; i < 10; i++) {
        const p = (i / 10 + t * 0.15) % 1;
        const y = horizon + (H - horizon) * p * p;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(W, y);
        ctx.stroke();
      }
      for (let i = -8; i <= 8; i++) {
        ctx.beginPath();
        ctx.moveTo(W / 2 + i * W * 0.02, horizon);
        ctx.lineTo(W / 2 + i * W * 0.2, H);
        ctx.stroke();
      }
      ctx.strokeStyle = "rgba(0,240,255,0.5)";
      DROPS.forEach(([a, b]) => {
        const y = ((b + t * 0.6) % 1) * H;
        ctx.beginPath();
        ctx.moveTo(a * W, y);
        ctx.lineTo(a * W - 2, y + H * 0.05);
        ctx.stroke();
      });
    },
    front(ctx, W, H) {
      title(ctx, W, H, {
        color: "#ff7ad0",
        glow: "#ff3fa4",
        font: "sans-serif",
        text: "H A X",
      });
      caption(ctx, W, H, {
        bg: "rgba(20,0,43,0.85)",
        rule: "#00f0ff",
        color: "#00f0ff",
        font: "monospace",
        text: "// SYSTEM ONLINE · NEO-CAMPUS 2085 //",
      });
      scanlines(ctx, W, H, 0.12);
    },
  },
  // handheld: four shades of green, scrolling hills, the screen bezel
  handheld: {
    back(ctx, W, H, t) {
      fill(ctx, "#9bbc0f", W, H);
      const px = Math.max(4, Math.round(W / 64));
      ctx.fillStyle = "#8bac0f";
      for (let x = 0; x < W; x += px) {
        const h = Math.round(
          (Math.sin((x + t * 20) / (W * 0.12)) * 0.08 + 0.3) * H,
        );
        ctx.fillRect(x, H - h, px, h);
      }
      ctx.fillStyle = "#306230";
      for (let x = 0; x < W; x += px) {
        const h = Math.round(
          (Math.sin((x + t * 45) / (W * 0.07)) * 0.05 + 0.15) * H,
        );
        ctx.fillRect(x, H - h, px, h);
      }
      ctx.fillStyle = "#0f380f";
      STARS.slice(0, 6).forEach(([a, b]) => {
        const x = ((a + t * 0.02) % 1) * W;
        ctx.fillRect(x, b * H * 0.35, px * 3, px);
      });
    },
    front(ctx, W, H) {
      const b = Math.max(6, W * 0.04);
      ctx.fillStyle = "#8e8e98";
      ctx.fillRect(0, 0, W, b);
      ctx.fillRect(0, H - b * 1.8, W, b * 1.8);
      ctx.fillRect(0, 0, b, H);
      ctx.fillRect(W - b, 0, b, H);
      ctx.fillStyle = "#2c2c54";
      ctx.font = `bold ${Math.round(b * 0.7)}px monospace`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(
        "DOT MATRIX WITH STEREO SOUND",
        W / 2,
        H - b * 0.9,
        W - b * 2,
      );
      ctx.fillStyle = "#bc204b";
      ctx.beginPath();
      ctx.arc(b * 0.5, H * 0.4, b * 0.18, 0, TAU);
      ctx.fill();
    },
  },
  // 1990s web: tiled stars, a scrolling marquee, a window title bar
  web: {
    back(ctx, W, H, t) {
      fill(ctx, "#000033", W, H);
      ctx.fillStyle = "#ffffff";
      STARS.forEach(([a, b], i) => {
        if ((Math.floor(t * 3) + i) % 7) {
          ctx.fillRect(a * W, b * H, 2, 2);
        }
      });
    },
    front(ctx, W, H, t) {
      const bar = Math.max(12, H * 0.07);
      ctx.fillStyle = "#c0c0c0";
      ctx.fillRect(0, 0, W, bar);
      ctx.fillStyle = "#000080";
      ctx.fillRect(2, 2, W - 4, bar - 4);
      ctx.fillStyle = "#ffffff";
      ctx.font = `bold ${Math.round(bar * 0.6)}px sans-serif`;
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText("hax.exe - Humans + Agents", bar * 0.3, bar / 2, W * 0.7);
      frameBorder(ctx, W, H, "#c0c0c0", 3);
      const h = Math.round(H * 0.1);
      ctx.fillStyle = "#000000";
      ctx.fillRect(0, H - h, W, h);
      ctx.fillStyle = "#00ff00";
      ctx.font = `bold ${Math.round(h * 0.5)}px monospace`;
      const msg =
        "*** Welcome to my HAX homepage! *** Best viewed in ANY browser *** You are visitor #001985 ***";
      const w = ctx.measureText(msg).width;
      const x = W - ((t * 60) % (w + W));
      ctx.fillText(msg, x, H - h / 2);
    },
  },
  // PlayStation-era polygons, turning slowly
  polygon: {
    back(ctx, W, H, t) {
      vertical(ctx, W, H, ["#0b0b1a", "#22224a"]);
      const shapes = ["#2e86de", "#e84393", "#00b894", "#fdcb6e"];
      shapes.forEach((c, i) => {
        ctx.save();
        ctx.translate(W * (0.15 + i * 0.23), H * (0.3 + (i % 2) * 0.25));
        ctx.rotate(t * (0.3 + i * 0.1));
        ctx.fillStyle = c;
        ctx.globalAlpha = 0.55;
        ctx.beginPath();
        const r = H * 0.12;
        ctx.moveTo(0, -r);
        ctx.lineTo(r * 0.87, r * 0.5);
        ctx.lineTo(-r * 0.87, r * 0.5);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      });
    },
    front(ctx, W, H, t) {
      if (Math.floor(t * 1.2) % 2) {
        caption(ctx, W, H, {
          bg: "rgba(0,0,0,0)",
          color: "#ffffff",
          font: "sans-serif",
          text: "PRESS START",
        });
      }
    },
  },
  // the Flash years: a loader bar that never quite finishes
  flash: {
    back(ctx, W, H, t) {
      vertical(ctx, W, H, ["#ff8a00", "#e52e71"]);
      rays(
        ctx,
        W / 2,
        H / 2,
        W,
        16,
        "rgba(255,255,255,0.08)",
        "rgba(0,0,0,0)",
        t * 0.4,
      );
    },
    front(ctx, W, H, t) {
      const h = Math.round(H * 0.035);
      const w = W * 0.5;
      const x = (W - w) / 2;
      const y = H - h * 3;
      ctx.fillStyle = "rgba(0,0,0,0.4)";
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(x, y, w * (0.4 + 0.59 * ((t * 0.2) % 1)), h);
      ctx.font = `bold ${Math.round(h * 1.1)}px sans-serif`;
      ctx.textAlign = "right";
      ctx.textBaseline = "bottom";
      ctx.fillText("[ skip intro ]", W - h, H - h * 0.5);
    },
  },
  // cave walls: firelit rock, handprints, a fire glow that breathes
  cave: {
    back(ctx, W, H, t) {
      vertical(ctx, W, H, ["#24190f", "#3a2a1e", "#5a4130"]);
      // the fire's light rises and falls slowly, never flickers
      const glow = 0.28 + Math.sin(t * 1.2) * 0.06;
      const g = ctx.createRadialGradient(W / 2, H, 0, W / 2, H, H);
      g.addColorStop(0, `rgba(242,163,58,${glow})`);
      g.addColorStop(1, "rgba(242,163,58,0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = "rgba(194,85,45,0.55)";
      [
        [0.1, 0.22, -0.3],
        [0.9, 0.2, 0.3],
        [0.14, 0.7, 0.2],
        [0.86, 0.68, -0.2],
      ].forEach(([x, y, r]) => {
        ctx.save();
        ctx.translate(W * x, H * y);
        ctx.rotate(r);
        const s = H * 0.05;
        ctx.beginPath();
        ctx.ellipse(0, s * 0.4, s * 0.62, s * 0.7, 0, 0, TAU);
        ctx.fill();
        [-0.5, -0.2, 0.1, 0.4].forEach((fx, i) => {
          ctx.fillRect(fx * s, -s * (0.9 + (i % 2) * 0.25), s * 0.22, s);
        });
        ctx.restore();
      });
      STARS.forEach(([a, b], i) => {
        ctx.fillStyle = i % 3 ? "rgba(194,85,45,0.4)" : "rgba(242,163,58,0.35)";
        ctx.fillRect(a * W, b * H, 3, 3);
      });
    },
    front(ctx, W, H) {
      title(ctx, W, H, {
        color: "#f2a33a",
        font: "Impact, sans-serif",
        weight: "normal",
        text: "HAX WAS HERE",
      });
      caption(ctx, W, H, {
        bg: "rgba(36,25,15,0.88)",
        rule: "#c2552d",
        color: "#f0dfc2",
        font: "sans-serif",
        text: "The first idea that outlived its maker",
      });
    },
  },
  // Egypt: sandstone, the sun disc rising over the river, painted bands
  egypt: {
    back(ctx, W, H, t) {
      vertical(ctx, W, H, ["#f2c56b", "#e8d5a3"]);
      const sunY = H * (0.42 - Math.min(1, t / 8) * 0.12);
      ctx.fillStyle = "#c9a227";
      ctx.beginPath();
      ctx.arc(W / 2, sunY, H * 0.2, 0, TAU);
      ctx.fill();
      ctx.fillStyle = "#c8401f";
      ctx.beginPath();
      ctx.arc(W / 2, sunY, H * 0.17, 0, TAU);
      ctx.fill();
      // pyramids on the far bank, the river in front
      ctx.fillStyle = "#c9a96b";
      [
        [0.18, 0.3],
        [0.36, 0.2],
        [0.78, 0.26],
      ].forEach(([x, s]) => {
        ctx.beginPath();
        ctx.moveTo(W * x - H * s, H * 0.72);
        ctx.lineTo(W * x, H * (0.72 - s));
        ctx.lineTo(W * x + H * s, H * 0.72);
        ctx.fill();
      });
      ctx.fillStyle = "#1f5fa8";
      ctx.fillRect(0, H * 0.72, W, H * 0.28);
      ctx.strokeStyle = "rgba(255,255,255,0.35)";
      ctx.lineWidth = Math.max(2, H * 0.006);
      for (let row = 0; row < 3; row++) {
        ctx.beginPath();
        const y = H * (0.78 + row * 0.06);
        for (let x = 0; x <= W; x += 8) {
          const yy = y + Math.sin(x / (W * 0.04) + t * 0.8 + row) * H * 0.008;
          if (x === 0) ctx.moveTo(x, yy);
          else ctx.lineTo(x, yy);
        }
        ctx.stroke();
      }
    },
    front(ctx, W, H) {
      const band = Math.max(6, H * 0.03);
      for (let x = 0; x < W; x += band * 3) {
        ["#1f5fa8", "#c9a227", "#c8401f"].forEach((c, i) => {
          ctx.fillStyle = c;
          ctx.fillRect(x + i * band, 0, band, band);
        });
      }
      title(ctx, W, H, {
        color: "#1a2b4a",
        font: "Georgia, serif",
        text: "HAX OF THE NILE",
      });
      caption(ctx, W, H, {
        bg: "#1a2b4a",
        rule: "#c9a227",
        color: "#e8d5a3",
        font: "Georgia, serif",
        text: "Written ideas that travel",
      });
    },
  },
  // Phoenicia: a trading ship on rolling waves under a purple sail
  phoenicia: {
    back(ctx, W, H, t) {
      vertical(ctx, W, H, ["#efe6d6", "#c9dde6"]);
      const sea = H * 0.62;
      const bob = Math.sin(t * 0.9) * H * 0.012;
      // the ship crosses slowly
      const x = ((0.45 + t * 0.02) % 1.4) * W - W * 0.2;
      ctx.fillStyle = "#6b4a2e";
      ctx.beginPath();
      ctx.moveTo(x - W * 0.12, sea - H * 0.04 + bob);
      ctx.lineTo(x + W * 0.12, sea - H * 0.04 + bob);
      ctx.lineTo(x + W * 0.08, sea + bob);
      ctx.lineTo(x - W * 0.08, sea + bob);
      ctx.fill();
      ctx.fillRect(x - 2, sea - H * 0.3 + bob, 4, H * 0.27);
      ctx.fillStyle = "#6a2c70";
      ctx.fillRect(x - W * 0.07, sea - H * 0.28 + bob, W * 0.14, H * 0.18);
      ctx.fillStyle = "#1e7fa3";
      ctx.fillRect(0, sea, W, H - sea);
      ctx.strokeStyle = "rgba(239,230,214,0.6)";
      ctx.lineWidth = Math.max(2, H * 0.008);
      for (let row = 0; row < 4; row++) {
        ctx.beginPath();
        const y = sea + H * (0.05 + row * 0.08);
        for (let px = 0; px <= W; px += 8) {
          const yy = y + Math.sin(px / (W * 0.05) + t * 1.1 + row) * H * 0.014;
          if (px === 0) ctx.moveTo(px, yy);
          else ctx.lineTo(px, yy);
        }
        ctx.stroke();
      }
    },
    front(ctx, W, H) {
      title(ctx, W, H, {
        color: "#6a2c70",
        font: "cursive",
        text: "Hax, by sea",
      });
      caption(ctx, W, H, {
        bg: "#2a1f3d",
        color: "#efe6d6",
        font: "Georgia, serif",
        text: "Letters to simplify language",
      });
    },
  },
  // Rome: marble columns, a road that runs to the horizon
  rome: {
    back(ctx, W, H, t) {
      vertical(ctx, W, H, ["#cfe2ef", "#f1ece4"]);
      // the road, its stones moving toward you
      ctx.fillStyle = "#b9ad9b";
      ctx.beginPath();
      ctx.moveTo(W * 0.46, H * 0.5);
      ctx.lineTo(W * 0.54, H * 0.5);
      ctx.lineTo(W * 0.9, H);
      ctx.lineTo(W * 0.1, H);
      ctx.fill();
      ctx.strokeStyle = "#8d8170";
      ctx.lineWidth = 2;
      for (let i = 0; i < 8; i++) {
        const k = ((i / 8 + t * 0.05) % 1) ** 2;
        const y = H * 0.5 + k * H * 0.5;
        const half = W * (0.04 + k * 0.36);
        ctx.beginPath();
        ctx.moveTo(W / 2 - half, y);
        ctx.lineTo(W / 2 + half, y);
        ctx.stroke();
      }
      [0.06, 0.18, 0.82, 0.94].forEach((x) => {
        ctx.fillStyle = "#f7f3ec";
        ctx.fillRect(W * x - W * 0.035, H * 0.18, W * 0.07, H * 0.82);
        ctx.fillStyle = "#ddd3c4";
        ctx.fillRect(W * x - W * 0.05, H * 0.15, W * 0.1, H * 0.04);
        ctx.strokeStyle = "#ddd3c4";
        for (let f = -1; f <= 1; f++) {
          ctx.beginPath();
          ctx.moveTo(W * x + f * W * 0.012, H * 0.2);
          ctx.lineTo(W * x + f * W * 0.012, H);
          ctx.stroke();
        }
      });
    },
    front(ctx, W, H) {
      frameBorder(ctx, W, H, "#9b1c1c", Math.max(3, W * 0.008));
      title(ctx, W, H, {
        color: "#3b2a2a",
        font: "Georgia, serif",
        text: "S·P·Q·HAX",
      });
      caption(ctx, W, H, {
        bg: "#9b1c1c",
        rule: "#c9a227",
        color: "#f7f3ec",
        font: "Georgia, serif",
        text: "All roads carry ideas",
      });
    },
  },
  // scholars and scribes: a candlelit page, an illuminated border
  scribes: {
    back(ctx, W, H, t) {
      fill(ctx, "#3f2d22", W, H);
      const glow = 0.5 + Math.sin(t * 1.3) * 0.05;
      const g = ctx.createRadialGradient(
        W * 0.85,
        H * 0.3,
        0,
        W * 0.85,
        H * 0.3,
        W * 0.6,
      );
      g.addColorStop(0, `rgba(255,214,140,${glow})`);
      g.addColorStop(1, "rgba(255,214,140,0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
      // ruled lines of a page, written out slowly
      ctx.fillStyle = "rgba(243,233,207,0.16)";
      const lines = 9;
      const done = (t * 0.6) % (lines + 2);
      for (let i = 0; i < lines; i++) {
        const w = Math.max(0, Math.min(1, done - i)) * W * 0.5;
        ctx.fillRect(W * 0.08, H * (0.2 + i * 0.06), w, H * 0.012);
      }
    },
    front(ctx, W, H) {
      const b = Math.max(6, W * 0.02);
      ctx.strokeStyle = "#d9ad3c";
      ctx.lineWidth = b * 0.4;
      ctx.strokeRect(b, b, W - b * 2, H - b * 2);
      ctx.fillStyle = "#1e3f8a";
      ctx.fillRect(b * 2, b * 2, H * 0.1, H * 0.1);
      ctx.fillStyle = "#d9ad3c";
      ctx.font = `bold ${Math.round(H * 0.08)}px Georgia, serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("H", b * 2 + H * 0.05, b * 2 + H * 0.053);
      caption(ctx, W, H, {
        bg: "#f3e9cf",
        rule: "#b3261e",
        color: "#2b1d14",
        font: "Georgia, serif",
        weight: "italic bold",
        text: "Save it, translate it, pass it on",
      });
    },
  },
  // printing press: newsprint, a red second impression, a headline
  press: {
    back(ctx, W, H, t) {
      fill(ctx, "#efe7d8", W, H);
      ctx.fillStyle = "rgba(26,26,26,0.12)";
      const cols = 4;
      for (let c = 0; c < cols; c++) {
        for (let r = 0; r < 14; r++) {
          const w = (0.7 + ((c * 7 + r * 3) % 5) / 20) * (W / cols - W * 0.04);
          ctx.fillRect(
            W * 0.02 + c * (W / cols),
            H * (0.24 + r * 0.045),
            w,
            H * 0.012,
          );
        }
      }
      // the roller passes now and then, leaving the page as it was
      const x = ((t * 0.12) % 1.6) * W - W * 0.3;
      ctx.fillStyle = "rgba(179,38,30,0.12)";
      ctx.fillRect(x, 0, W * 0.08, H);
    },
    front(ctx, W, H) {
      const h = Math.round(H * 0.14);
      ctx.fillStyle = "#efe7d8";
      ctx.fillRect(0, 0, W, h);
      ctx.fillStyle = "#1a1a1a";
      ctx.fillRect(0, h - 4, W, 4);
      ctx.font = `bold ${Math.round(h * 0.6)}px Georgia, serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "rgba(179,38,30,0.85)";
      ctx.fillText(
        "THE DAILY HAX",
        W / 2 + h * 0.04,
        h * 0.52 + h * 0.03,
        W * 0.9,
      );
      ctx.fillStyle = "#1a1a1a";
      ctx.fillText("THE DAILY HAX", W / 2, h * 0.52, W * 0.9);
      caption(ctx, W, H, {
        bg: "#1a1a1a",
        color: "#efe7d8",
        font: "Georgia, serif",
        text: "Set it once, share it with everyone",
      });
    },
  },
  // Renaissance: a red chalk notebook, a wing being sketched
  renaissance: {
    back(ctx, W, H, t) {
      vertical(ctx, W, H, ["#f1e2bf", "#e6d2a8", "#cdb27e"]);
      ctx.strokeStyle = "rgba(138,59,34,0.45)";
      ctx.lineWidth = Math.max(1.5, W * 0.003);
      ctx.beginPath();
      ctx.arc(W / 2, H * 0.45, H * 0.36, 0, TAU);
      ctx.stroke();
      ctx.strokeRect(W / 2 - H * 0.36, H * 0.09, H * 0.72, H * 0.72);
      // the wing's ribs are drawn in one at a time, then start again
      const ribs = 7;
      const shown = Math.floor((t * 0.8) % (ribs + 3));
      [-1, 1].forEach((side) => {
        const ox = W / 2 + side * W * 0.42;
        ctx.beginPath();
        ctx.moveTo(ox, H * 0.3);
        ctx.quadraticCurveTo(
          W / 2 + side * W * 0.25,
          H * 0.12,
          W / 2 + side * W * 0.12,
          H * 0.3,
        );
        ctx.stroke();
        for (let i = 0; i < Math.min(ribs, shown); i++) {
          const k = i / (ribs - 1);
          const x = ox - side * k * W * 0.3;
          ctx.beginPath();
          ctx.moveTo(x, H * (0.3 - Math.sin(k * Math.PI) * 0.1));
          ctx.lineTo(x - side * W * 0.02, H * 0.46);
          ctx.stroke();
        }
      });
    },
    front(ctx, W, H) {
      title(ctx, W, H, {
        color: "#8a3b22",
        font: "cursive",
        weight: "italic bold",
        text: "Codex HAX",
      });
      caption(ctx, W, H, {
        bg: "rgba(230,210,168,0.9)",
        rule: "#8a3b22",
        color: "#5a3a22",
        font: "cursive",
        weight: "italic bold",
        text: "Dreaming the future of man and machine",
      });
    },
  },
  // 1990s Gen X: a photocopied flyer, tape, a basement stage light
  genx: {
    back(ctx, W, H, t) {
      fill(ctx, "#2a2a28", W, H);
      // one stage light sweeping slowly
      const a = Math.sin(t * 0.5) * 0.5;
      ctx.save();
      ctx.translate(W / 2, -H * 0.1);
      ctx.rotate(a);
      const g = ctx.createLinearGradient(0, 0, 0, H * 1.2);
      g.addColorStop(0, "rgba(210,38,48,0.35)");
      g.addColorStop(1, "rgba(210,38,48,0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(-W * 0.03, 0);
      ctx.lineTo(W * 0.03, 0);
      ctx.lineTo(W * 0.3, H * 1.2);
      ctx.lineTo(-W * 0.3, H * 1.2);
      ctx.fill();
      ctx.restore();
      ctx.fillStyle = "rgba(255,255,255,0.03)";
      for (let y = 0; y < H; y += 5) {
        ctx.fillRect(0, y, W, 2);
      }
    },
    front(ctx, W, H) {
      ctx.fillStyle = "rgba(233,228,216,0.55)";
      [
        [0, 0, -0.5],
        [W, 0, 0.5],
      ].forEach(([x, y, r]) => {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(r);
        ctx.fillRect(-W * 0.09, H * 0.02, W * 0.18, H * 0.05);
        ctx.restore();
      });
      title(ctx, W, H, {
        color: "#d22630",
        font: "Impact, sans-serif",
        weight: "normal",
        text: "HAX  ·  LIVE IN THE BASEMENT",
      });
      caption(ctx, W, H, {
        bg: "#e9e4d8",
        color: "#2a2a28",
        font: "'Courier New', monospace",
        text: "Break to fix, right to repair",
      });
    },
  },
  // the future we build: stars rushing past, streaks of red, gold and cyan
  future: {
    back(ctx, W, H, t) {
      vertical(ctx, W, H, ["#05071a", "#0b1030", "#26306e"]);
      STARS.forEach(([a, b], i) => {
        // stars stream outward from the center
        const k = (b + t * 0.08 * (1 + (i % 3))) % 1;
        const x = W / 2 + (a - 0.5) * W * k * 2;
        const y = H / 2 + (((i * 0.37) % 1) - 0.5) * H * k * 2;
        ctx.fillStyle = `rgba(232,240,255,${0.3 + k * 0.7})`;
        ctx.fillRect(x, y, 1 + k * 3, 1 + k * 3);
      });
      ["#bc204b", "#ffd21f", "#2fd3e0"].forEach((c, i) => {
        ctx.save();
        ctx.translate(0, H * (0.6 + i * 0.05));
        ctx.rotate(-0.3);
        const g = ctx.createLinearGradient(0, 0, W * 1.2, 0);
        g.addColorStop(0, "rgba(0,0,0,0)");
        g.addColorStop(0.5, c);
        g.addColorStop(1, "rgba(0,0,0,0)");
        ctx.globalAlpha = 0.45;
        ctx.fillStyle = g;
        ctx.fillRect(-W * 0.1, 0, W * 1.3, H * 0.025);
        ctx.restore();
      });
      ctx.globalAlpha = 1;
    },
    front(ctx, W, H) {
      title(ctx, W, H, {
        color: "#e8f0ff",
        font: "sans-serif",
        glow: "#2fd3e0",
        text: "NEXT STOP: TOMORROW",
      });
      caption(ctx, W, H, {
        bg: "rgba(11,16,48,0.88)",
        rule: "#ffd21f",
        color: "#ffd21f",
        font: "sans-serif",
        text: "We build, own, remix, and share, together",
      });
    },
  },
  // terminal: green code rain and a prompt
  terminal: {
    back(ctx, W, H, t) {
      fill(ctx, "#020a02", W, H);
      const size = Math.max(8, Math.round(W / 40));
      ctx.font = `${size}px monospace`;
      ctx.textAlign = "left";
      ctx.textBaseline = "top";
      COLUMNS.forEach(([a, b], i) => {
        const x = a * W;
        const head = ((b + t * (0.15 + (i % 4) * 0.05)) % 1.4) * H;
        for (let k = 0; k < 10; k++) {
          const y = head - k * size;
          if (y < 0 || y > H) continue;
          ctx.fillStyle = k === 0 ? "#c8ffc8" : `rgba(0,255,90,${1 - k / 10})`;
          ctx.fillText("HAX01"[(i + k + Math.floor(t * 8)) % 5], x, y);
        }
      });
    },
    front(ctx, W, H, t) {
      const h = Math.round(H * 0.1);
      ctx.fillStyle = "rgba(2,10,2,0.9)";
      ctx.fillRect(0, H - h, W, h);
      ctx.fillStyle = "#33ff66";
      ctx.font = `${Math.round(h * 0.45)}px monospace`;
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      const cursor = Math.floor(t * 2) % 2 ? "_" : " ";
      ctx.fillText(`> boot agent.future.traveler${cursor}`, h * 0.3, H - h / 2);
      scanlines(ctx, W, H, 0.15);
    },
  },
};

/** the scene for an era; eras without one of their own stand in today */
export function sceneFor(era) {
  return ERA_SCENES[era] || ERA_SCENES.now;
}
