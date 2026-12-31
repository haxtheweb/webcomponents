import { html, fixture, expect, waitUntil } from "@open-wc/testing";
import { GogglesState } from "@haxtheweb/haxcms-elements/lib/core/ui/haxcms-goggles.js";
import "../future-traveler-ar.js";
import {
  artPlacement,
  centroid,
  createLatch,
  eyesOf,
  glassesScore,
  gogglesScore,
  hatScore,
  headWidthOf,
  hsv,
  normalize,
  travelerState,
} from "../lib/future-traveler-ar-detect.js";
import {
  nearestTone,
  shade,
  SKIN_TONES,
  tracePixelFace,
} from "../lib/future-traveler-ar-pixel.js";
import { ERA_SCENES, sceneFor } from "../lib/future-traveler-ar-scenes.js";
import { HAX_TRAVELER_ERAS } from "@haxtheweb/hax-network-bar/lib/hax-future-traveler.js";

/** a frame of one color, w by h, like ImageData */
const frame = (w, h, rgb) => {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    data[i * 4] = rgb[0];
    data[i * 4 + 1] = rgb[1];
    data[i * 4 + 2] = rgb[2];
    data[i * 4 + 3] = 255;
  }
  return { data, width: w, height: h };
};
const paint = (img, test, rgb) => {
  for (let y = 0; y < img.height; y++) {
    for (let x = 0; x < img.width; x++) {
      if (test(x, y)) {
        const o = (y * img.width + x) * 4;
        img.data[o] = rgb[0];
        img.data[o + 1] = rgb[1];
        img.data[o + 2] = rgb[2];
      }
    }
  }
};
/**
 * A face in a 160 by 120 frame: eyes at (64, 70) and (96, 70), forehead
 * top at (80, 48), cheeks 44 wide on each side.
 */
const face = () => {
  const lms = new Array(478).fill(null).map(() => ({ x: 0.5, y: 0.6 }));
  const set = (i, x, y) => (lms[i] = { x: x / 160, y: y / 120 });
  set(468, 64, 70);
  set(473, 96, 70);
  set(33, 56, 70);
  set(133, 72, 70);
  set(362, 88, 70);
  set(263, 104, 70);
  set(10, 80, 48);
  set(234, 46, 75);
  set(454, 114, 75);
  set(50, 62, 86);
  set(280, 98, 86);
  set(168, 80, 68);
  set(1, 80, 84);
  set(152, 80, 108);
  return lms;
};
const SKIN = [214, 170, 140];

describe("future-traveler-ar", () => {
  let element;
  beforeEach(async () => {
    element = await fixture(
      html`<future-traveler-ar inline></future-traveler-ar>`,
    );
  });

  it("starts idle, with the camera off and a start button", () => {
    expect(element.active).to.equal(false);
    expect(element.goggles).to.equal(false);
    const start = element.shadowRoot.querySelector("button.primary");
    expect(start).to.exist;
    expect(start.textContent).to.contain(element.t.start);
    expect(element.shadowRoot.querySelector(".stage").hidden).to.equal(true);
  });

  it("passes the a11y audit", async () => {
    await expect(element).shadowDom.to.be.accessible();
  });

  it("follows the era HAX changes to", async () => {
    globalThis.dispatchEvent(
      new CustomEvent("hax-future-traveler-era-changed", {
        detail: { era: "neon" },
      }),
    );
    await element.updateComplete;
    expect(element.era).to.equal("neon");
    expect(
      element.shadowRoot.querySelector(".badge svg").getAttribute("data-era"),
    ).to.equal("neon");
  });

  it("tells the page when goggles mode changes, and draws rims with rims-only", async () => {
    element.rimsOnly = true;
    let told = null;
    element.addEventListener("future-traveler-ar-changed", (e) => {
      told = e.detail;
    });
    element._apply({ traveler: true, goggles: true, art: true });
    await element.updateComplete;
    expect(told).to.deep.equal({ traveler: true, goggles: true });
    expect(element.shadowRoot.querySelector(".rims")).to.exist;
    expect(GogglesState.on).to.equal(false);
  });

  it("puts on HAX's real goggles when no one else shows goggles mode, and takes them off", async () => {
    element._apply({ traveler: true, goggles: true, art: true });
    await waitUntil(() => GogglesState.on === true);
    expect(element.shadowRoot.querySelector(".rims")).to.not.exist;
    element._apply({ traveler: false, goggles: false, art: false });
    await waitUntil(() => GogglesState.on === false);
  });

  it("leaves goggles mode to whoever cancels the change", async () => {
    element.addEventListener("future-traveler-ar-changed", (e) =>
      e.preventDefault(),
    );
    element._apply({ traveler: false, goggles: true, art: true });
    await element.updateComplete;
    expect(element.goggles).to.equal(true);
    expect(element.shadowRoot.querySelector(".rims")).to.not.exist;
    expect(GogglesState.on).to.equal(false);
  });

  it("view-only draws you as the Future Traveler and leaves goggles mode alone", async () => {
    element.viewOnly = true;
    await element.updateComplete;
    const start = element.shadowRoot.querySelector("button.primary");
    expect(start.textContent).to.contain(element.t.viewStart);
    let told = 0;
    element.addEventListener("future-traveler-ar-changed", () => told++);
    element.active = true;
    element._apply({ traveler: false, goggles: true, art: true });
    await element.updateComplete;
    expect(told).to.equal(0);
    expect(element.goggles).to.equal(true);
    expect(element._status).to.equal(element.t.viewOn);
    expect(element.shadowRoot.querySelector(".rims")).to.not.exist;
    expect(GogglesState.on).to.equal(false);
    expect(
      element.shadowRoot.querySelector("button.primary").textContent,
    ).to.contain(element.t.viewStop);
    element.stop();
    await element.updateComplete;
    expect(told).to.equal(0);
    expect(element._status).to.equal(element.t.viewStopped);
  });

  it("stopping takes goggles mode off and says why", async () => {
    element.rimsOnly = true;
    let why = null;
    element.addEventListener("future-traveler-ar-stopped", (e) => {
      why = e.detail.reason;
    });
    element._apply({ traveler: true, goggles: true, art: true });
    element.stop();
    await element.updateComplete;
    expect(element.goggles).to.equal(false);
    expect(element.traveler).to.equal(false);
    expect(element.active).to.equal(false);
    expect(why).to.equal("user");
  });

  it("stays to say why when the camera or tracking cannot start", async () => {
    let why = null;
    element.addEventListener("future-traveler-ar-stopped", (e) => {
      why = e.detail.reason;
    });
    element._fail(element.t.noModel);
    await element.updateComplete;
    expect(why).to.equal("failed");
    expect(element.isConnected).to.equal(true);
    expect(element.shadowRoot.querySelector(".status").textContent).to.contain(
      element.t.noModel,
    );
  });

  it("Escape stops it from inside the card only", async () => {
    element.rimsOnly = true;
    element.active = true;
    await element.updateComplete;
    globalThis.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    expect(element.active).to.equal(true);
    element.shadowRoot.querySelector("button.primary").dispatchEvent(
      new KeyboardEvent("keydown", {
        key: "Escape",
        bubbles: true,
        composed: true,
      }),
    );
    expect(element.active).to.equal(false);
  });

  it("offers Close when floating, not when inline", async () => {
    expect(element.shadowRoot.querySelector("button.ghost")).to.not.exist;
    const floating = await fixture(
      html`<future-traveler-ar></future-traveler-ar>`,
    );
    const close = floating.shadowRoot.querySelector("button.ghost");
    expect(close.textContent).to.contain(floating.t.close);
    close.click();
    expect(floating.isConnected).to.equal(false);
  });

  describe("dark mode", () => {
    const root = document.documentElement;
    const body = document.body;
    let previous;
    beforeEach(() => {
      previous = {
        scheme: root.style.colorScheme,
        background: body.style.backgroundColor,
        color: body.style.color,
      };
      root.style.colorScheme = "dark";
      body.style.backgroundColor = "Canvas";
      body.style.color = "CanvasText";
    });
    afterEach(() => {
      root.style.colorScheme = previous.scheme;
      body.style.backgroundColor = previous.background;
      body.style.color = previous.color;
    });
    it("passes the a11y audit in dark mode", async () => {
      await expect(element).shadowDom.to.be.accessible();
    });
  });
});

describe("future-traveler-ar detection", () => {
  it("reads hue, saturation and value", () => {
    const red = hsv(220, 20, 30);
    expect(red.h < 18 || red.h > 335).to.equal(true);
    expect(red.s).to.be.greaterThan(0.8);
  });

  it("finds the eyes, their span and an upright roll either way round", () => {
    const eyes = eyesOf(face(), 160, 120);
    expect(eyes.span).to.be.closeTo(32, 0.01);
    expect(eyes.angle).to.be.closeTo(0, 0.001);
    const mirrored = face().map((p) => ({ x: 1 - p.x, y: p.y }));
    expect(eyesOf(mirrored, 160, 120).angle).to.be.closeTo(0, 0.001);
  });

  it("sees the red hat on top of the head, not a bare head", () => {
    const bare = frame(160, 120, SKIN);
    expect(hatScore(bare, face()).score).to.equal(0);
    // the hat as it is worn: red crown with white spots, a black brim and
    // goggles resting on it
    const hat = frame(160, 120, SKIN);
    paint(hat, (x, y) => y < 40 && x > 44 && x < 116, [205, 40, 10]);
    paint(hat, (x, y) => y < 22 && x > 60 && x < 74, [240, 236, 232]);
    paint(hat, (x, y) => y >= 30 && y < 40 && x > 52 && x < 108, [20, 16, 18]);
    paint(hat, (x, y) => y >= 40 && y < 50 && x > 44 && x < 116, [20, 16, 18]);
    const read = hatScore(hat, face());
    expect(read.score).to.be.greaterThan(0.6);
    expect(read.seen).to.be.greaterThan(0.3);
  });

  it("does not take a white wall, a red wall or a red shirt for the hat", () => {
    const white = frame(160, 120, [235, 235, 232]);
    expect(hatScore(white, face()).score).to.equal(0);
    const redWall = frame(160, 120, SKIN);
    paint(redWall, (x, y) => y < 46, [205, 25, 40]);
    expect(hatScore(redWall, face()).score).to.be.lessThan(0.22);
    const shirt = frame(160, 120, SKIN);
    paint(shirt, (x, y) => y > 95, [205, 25, 40]);
    expect(hatScore(shirt, face()).score).to.equal(0);
    // an orange door behind the head is not the hat's red
    const door = frame(160, 120, SKIN);
    paint(door, (x, y) => y < 46 && x > 44 && x < 116, [255, 156, 74]);
    expect(hatScore(door, face()).score).to.equal(0);
  });

  it("sees goggle rims around both eyes, not eyebrows alone", () => {
    const ring = (x, y, cx) => {
      const r = Math.hypot(x - cx, y - 70);
      return r >= 11 && r <= 20;
    };
    const goggles = frame(160, 120, SKIN);
    paint(goggles, (x, y) => ring(x, y, 64) || ring(x, y, 96), [15, 15, 15]);
    expect(gogglesScore(goggles, face()).score).to.be.greaterThan(0.8);
    const brows = frame(160, 120, SKIN);
    paint(
      brows,
      (x, y) => (ring(x, y, 64) || ring(x, y, 96)) && y < 64,
      [40, 25, 20],
    );
    expect(gogglesScore(brows, face()).score).to.be.lessThan(0.55);
  });

  it("tells learned glasses from no glasses", () => {
    const a = normalize([1, 0, 0, 1, 0, 0]);
    const b = normalize([0, 1, 1, 0, 1, 1]);
    const learned = { on: centroid([a]), off: centroid([b]) };
    expect(glassesScore(a, learned).score).to.be.greaterThan(0.7);
    expect(glassesScore(b, learned).score).to.be.lessThan(0.3);
    expect(glassesScore(a, null).score).to.equal(0.5);
  });

  it("latches only after the reading holds", () => {
    const latch = createLatch({ on: 0.6, off: 0.4, holdMs: 400 });
    expect(latch.feed(0.9, 0)).to.equal(null);
    expect(latch.feed(0.9, 450)).to.equal(true);
    // a short dip does not turn it off
    expect(latch.feed(0.1, 500)).to.equal(true);
    expect(latch.feed(0.9, 600)).to.equal(true);
    expect(latch.feed(0.1, 700)).to.equal(true);
    expect(latch.feed(0.1, 1150)).to.equal(false);
    // between the thresholds it holds
    expect(latch.feed(0.5, 2000)).to.equal(false);
  });

  it("adds the readings up: the hat alone turns goggles mode on", () => {
    expect(
      travelerState("auto", { hat: true, goggles: false, glasses: null }),
    ).to.deep.equal({ traveler: true, goggles: true, art: true });
    expect(
      travelerState("auto", { hat: false, goggles: true, glasses: null }),
    ).to.deep.equal({ traveler: false, goggles: true, art: true });
    expect(
      travelerState("auto", { hat: false, goggles: false, glasses: null }),
    ).to.deep.equal({ traveler: false, goggles: false, art: false });
    // each detect setting reads only its own gear
    expect(
      travelerState("glasses", { hat: true, goggles: true, glasses: false }),
    ).to.deep.equal({ traveler: false, goggles: false, art: false });
    expect(
      travelerState("goggles", { hat: true, goggles: false, glasses: true }),
    ).to.deep.equal({ traveler: false, goggles: false, art: false });
    expect(
      travelerState("glasses", { hat: false, goggles: false, glasses: true }),
    ).to.deep.equal({ traveler: false, goggles: true, art: true });
  });

  it("puts the goggles on for any face in face mode, whatever the gear", () => {
    expect(travelerState("face", { face: true })).to.deep.equal({
      traveler: false,
      goggles: true,
      art: true,
    });
    expect(
      travelerState("face", { face: false, hat: true, goggles: true }),
    ).to.deep.equal({ traveler: false, goggles: false, art: false });
  });

  it("keeps the goggles on through a face lost for a moment", () => {
    const latch = createLatch({ on: 0.5, off: 0.5, holdMs: 700 });
    latch.feed(1, 0);
    expect(latch.feed(1, 800)).to.equal(true);
    // a turn of the head
    expect(latch.feed(0, 900)).to.equal(true);
    expect(latch.feed(1, 1200)).to.equal(true);
    // gone for good
    latch.feed(0, 2000);
    expect(latch.feed(0, 2800)).to.equal(false);
  });

  it("places the Future Traveler over the head: his goggle line on the eyes, his helmet as wide as the head and hat", () => {
    const lms = face();
    const eyes = eyesOf(lms, 160, 120);
    const head = headWidthOf(lms, 160, 120);
    const place = artPlacement(eyes, head);
    const scale = place.size / 24;
    // centered between the eyes, lens line on the eye line
    expect(place.x + 12 * scale).to.be.closeTo(80, 0.01);
    expect(place.y + 16.6 * scale).to.be.closeTo(70, 0.01);
    // the helmet covers the head with room for a hat
    expect(17.6 * scale).to.be.greaterThan(head * 1.3);
    // your eyes land inside his lenses (radius 3.4 around 8.2 and 15.8)
    expect(Math.abs(64 - (place.x + 8.2 * scale))).to.be.lessThan(3.4 * scale);
    // no head width: guessed from the eyes
    expect(artPlacement(eyes, 0).size).to.be.greaterThan(0);
  });
});

/**
 * A face in stage pixels for the pixel tracer: an oval 80 wide and 100 tall
 * around (100, 100), eyes 30 apart on y 90, nose down the middle, mouth at
 * y 130 open by `open` pixels, lids `lid` pixels apart.
 */
const OVAL = [
  10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378,
  400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21,
  54, 103, 67, 109,
];
const pixelFace = ({ open = 0, lid = 6 } = {}) => {
  const pts = new Array(478).fill(null).map(() => ({ x: 100, y: 100 }));
  OVAL.forEach((id, k) => {
    const a = -Math.PI / 2 + (k / OVAL.length) * Math.PI * 2;
    pts[id] = { x: 100 + Math.cos(a) * 40, y: 100 + Math.sin(a) * 50 };
  });
  pts[468] = { x: 85, y: 90 };
  pts[473] = { x: 115, y: 90 };
  pts[159] = { x: 85, y: 90 - lid / 2 };
  pts[145] = { x: 85, y: 90 + lid / 2 };
  pts[386] = { x: 115, y: 90 - lid / 2 };
  pts[374] = { x: 115, y: 90 + lid / 2 };
  pts[168] = { x: 100, y: 90 };
  pts[1] = { x: 100, y: 112 };
  pts[61] = { x: 86, y: 130 };
  pts[291] = { x: 114, y: 130 };
  pts[13] = { x: 100, y: 130 - open / 2 };
  pts[14] = { x: 100, y: 130 + open / 2 };
  return pts;
};
const pixelEyes = () => ({
  right: { x: 85, y: 90 },
  left: { x: 115, y: 90 },
  center: { x: 100, y: 90 },
  span: 30,
  angle: 0,
});
const count = (traced, color) =>
  traced.cells.filter((c) => c.color === color).length;

describe("future-traveler-ar pixel face", () => {
  it("traces the face onto a grid, outlined like an RPG sprite", () => {
    const traced = tracePixelFace(pixelFace(), pixelEyes(), 1);
    expect(traced.cell).to.equal(6);
    // about 80 by 100 pixels in 6 pixel cells
    const cols = new Set(traced.cells.map((c) => c.i));
    const rows = new Set(traced.cells.map((c) => c.j));
    expect(cols.size).to.be.within(12, 15);
    expect(rows.size).to.be.within(15, 18);
    expect(count(traced, "#000000")).to.be.greaterThan(30);
    expect(count(traced, SKIN_TONES[1])).to.be.greaterThan(60);
    expect(count(traced, shade(SKIN_TONES[1]))).to.be.greaterThan(5);
    expect(tracePixelFace(null, pixelEyes())).to.equal(null);
  });

  it("moves the mouth with yours: a line closed, rows and a tongue open", () => {
    const closed = tracePixelFace(pixelFace(), pixelEyes(), 1);
    const open = tracePixelFace(pixelFace({ open: 18 }), pixelEyes(), 1);
    expect(count(closed, "#e57373")).to.equal(0);
    expect(count(open, "#e57373")).to.be.greaterThan(0);
    expect(count(open, "#3b1717")).to.be.greaterThan(count(closed, "#3b1717"));
  });

  it("blinks when your lids close", () => {
    const awake = tracePixelFace(pixelFace(), pixelEyes(), 1);
    const shut = tracePixelFace(pixelFace({ lid: 0 }), pixelEyes(), 1);
    expect(count(awake, "#ffffff")).to.equal(2);
    expect(count(shut, "#ffffff")).to.equal(0);
  });

  it("picks the pixel skin tone nearest yours", () => {
    expect(nearestTone([250, 220, 192])).to.equal(0);
    expect(nearestTone([95, 60, 35])).to.equal(5);
  });
});

describe("future-traveler-ar era scenes", () => {
  it("gives every era a scene, today's where it has none of its own", () => {
    HAX_TRAVELER_ERAS.forEach((era) => {
      const scene = sceneFor(era.id);
      expect(scene.back, era.id).to.be.a("function");
      expect(scene.front, era.id).to.be.a("function");
    });
    expect(sceneFor("no-such-era")).to.equal(ERA_SCENES.now);
  });

  it("gives every era the Future Traveler visits a scene of its own", () => {
    HAX_TRAVELER_ERAS.forEach((era) => {
      expect(Object.keys(ERA_SCENES), era.id).to.include(era.id);
    });
  });

  it("draws every scene and its chrome without throwing", () => {
    const canvas = document.createElement("canvas");
    canvas.width = 320;
    canvas.height = 240;
    const ctx = canvas.getContext("2d");
    Object.keys(ERA_SCENES).forEach((id) => {
      ERA_SCENES[id].back(ctx, 320, 240, 12.5);
      ERA_SCENES[id].front(ctx, 320, 240, 12.5);
    });
    // something was drawn
    const px = ctx.getImageData(160, 20, 1, 1).data;
    expect(px[3]).to.be.greaterThan(0);
  });
});

describe("future-traveler-ar looks", () => {
  it("is the Future Traveler in your room by default; the pixel look and scenes are opt in", async () => {
    const el = await fixture(
      html`<future-traveler-ar inline></future-traveler-ar>`,
    );
    expect(el.look).to.equal("traveler");
    expect(el.scene).to.equal("off");
  });
});

describe("future-traveler-ar models", () => {
  it("uses the models that ship in this package", async () => {
    const el = await fixture(
      html`<future-traveler-ar inline></future-traveler-ar>`,
    );
    expect(el.modelSrc).to.match(/\/lib\/models\/face_landmarker\.task$/);
    expect(el.sceneModelSrc).to.match(
      /\/lib\/models\/selfie_segmenter\.tflite$/,
    );
    for (const src of [el.modelSrc, el.sceneModelSrc]) {
      const res = await fetch(src, { method: "HEAD" });
      expect(res.ok, src).to.equal(true);
    }
  });

  it("tries our model first, then Google's, each on the GPU then the CPU", async () => {
    const el = await fixture(
      html`<future-traveler-ar inline></future-traveler-ar>`,
    );
    const tried = [];
    const made = await el._create(
      async (model, delegate) => {
        tried.push(model + ":" + delegate);
        if (model === "google" && delegate === "CPU") {
          return "task";
        }
        throw new Error("no");
      },
      "ours",
      "ours",
      "google",
    );
    expect(made).to.equal("task");
    expect(tried).to.deep.equal([
      "ours:GPU",
      "ours:CPU",
      "google:GPU",
      "google:CPU",
    ]);
  });

  it("tries only the model a site sets", async () => {
    const el = await fixture(
      html`<future-traveler-ar inline></future-traveler-ar>`,
    );
    const tried = [];
    let failed = false;
    try {
      await el._create(
        async (model) => {
          tried.push(model);
          throw new Error("no");
        },
        "mine",
        "ours",
        "google",
      );
    } catch {
      failed = true;
    }
    expect(failed).to.equal(true);
    expect(tried).to.deep.equal(["mine", "mine"]);
  });
});

describe("future-traveler-ar camera size", () => {
  it("cycles small, medium and large from a button with an icon and a name", async () => {
    const el = await fixture(
      html`<future-traveler-ar camera-size="medium"></future-traveler-ar>`,
    );
    el.active = true;
    await el.updateComplete;
    const button = () => el.shadowRoot.querySelector(".actions .size");
    expect(button().querySelector("simple-icon-lite")).to.exist;
    expect(button().textContent.trim()).to.equal("Medium");
    button().click();
    await el.updateComplete;
    expect(el.getAttribute("camera-size")).to.equal("large");
    button().click();
    await el.updateComplete;
    expect(el.cameraSize).to.equal("small");
    expect(button().textContent.trim()).to.equal("Small");
    el.active = false;
    await el.updateComplete;
  });

  it("shows only the camera, its size and Take off when small", async () => {
    const el = await fixture(
      html`<future-traveler-ar camera-size="small"></future-traveler-ar>`,
    );
    el.active = true;
    await el.updateComplete;
    const shown = (sel) =>
      globalThis.getComputedStyle(el.shadowRoot.querySelector(sel)).display !==
      "none";
    expect(el.getBoundingClientRect().width).to.be.below(200);
    expect(shown(".controls")).to.equal(false);
    expect(shown(".actions .tracking")).to.equal(false);
    expect(shown(".actions .size")).to.equal(true);
    expect(shown(".actions .primary")).to.equal(true);
    await expect(el).shadowDom.to.be.accessible();
    el.active = false;
    await el.updateComplete;
  });

  it("has no size button sitting in the page", async () => {
    const el = await fixture(
      html`<future-traveler-ar inline></future-traveler-ar>`,
    );
    el.active = true;
    await el.updateComplete;
    expect(el.shadowRoot.querySelector(".actions .size")).to.equal(null);
    el.active = false;
    await el.updateComplete;
  });

  it("takes MediaPipe's wasm folder only from a host it trusts", async () => {
    const el = await fixture(
      html`<future-traveler-ar
        wasm-path="https://elsewhere.example/wasm"
      ></future-traveler-ar>`,
    );
    expect(el.wasmPath).to.equal("https://elsewhere.example/wasm");
    expect(el._wasmFolder()).to.equal("");
    const pinned =
      "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.35/wasm";
    el.wasmPath = pinned;
    expect(el._wasmFolder()).to.equal(pinned);
    el.wasmPath = "https://cdn.jsdelivr.net/npm/another-package/wasm";
    expect(el._wasmFolder()).to.equal("");
    el.wasmPath = "/wasm/";
    expect(el._wasmFolder()).to.equal(
      new URL("/wasm", globalThis.location.href).href,
    );
  });
});
