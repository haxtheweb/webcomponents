import { html, fixture, expect } from "@open-wc/testing";
import "../future-traveler-ar.js";
import {
  artPlacement,
  centroid,
  createLatch,
  eyesOf,
  glassesScore,
  gogglesScore,
  hatScore,
  hsv,
  normalize,
  travelerState,
} from "../lib/future-traveler-ar-detect.js";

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

  it("tells the page when goggles mode changes, and draws rims when no one else does", async () => {
    let told = null;
    element.addEventListener("future-traveler-ar-changed", (e) => {
      told = e.detail;
    });
    element._apply({ traveler: true, goggles: true, art: false, glow: true });
    await element.updateComplete;
    expect(told).to.deep.equal({ traveler: true, goggles: true });
    expect(element.shadowRoot.querySelector(".rims")).to.exist;
  });

  it("leaves the rims to whoever cancels the change", async () => {
    element.addEventListener("future-traveler-ar-changed", (e) =>
      e.preventDefault(),
    );
    element._apply({ traveler: false, goggles: true, art: true, glow: false });
    await element.updateComplete;
    expect(element.goggles).to.equal(true);
    expect(element.shadowRoot.querySelector(".rims")).to.not.exist;
  });

  it("stopping takes goggles mode off", async () => {
    element._apply({ traveler: true, goggles: true, art: false, glow: true });
    element.stop();
    await element.updateComplete;
    expect(element.goggles).to.equal(false);
    expect(element.traveler).to.equal(false);
    expect(element.active).to.equal(false);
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

  it("sees the red hat above the forehead, not a bare head", () => {
    const bare = frame(160, 120, SKIN);
    expect(hatScore(bare, face()).score).to.equal(0);
    const hat = frame(160, 120, SKIN);
    paint(hat, (x, y) => y < 46, [205, 25, 40]);
    const read = hatScore(hat, face());
    expect(read.score).to.be.greaterThan(0.6);
    expect(read.seen).to.be.greaterThan(0.3);
  });

  it("does not take a red shirt below the face for the hat", () => {
    const shirt = frame(160, 120, SKIN);
    paint(shirt, (x, y) => y > 95, [205, 25, 40]);
    expect(hatScore(shirt, face()).score).to.equal(0);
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

  it("adds the readings up: hat is the traveler, goggles down is goggles mode", () => {
    expect(
      travelerState("auto", { hat: true, goggles: false, glasses: null }),
    ).to.deep.equal({
      traveler: true,
      goggles: false,
      art: false,
      glow: false,
    });
    expect(
      travelerState("auto", { hat: true, goggles: true, glasses: null }),
    ).to.deep.equal({ traveler: true, goggles: true, art: false, glow: true });
    // glasses with no hat: draw the 2D Future Traveler
    expect(
      travelerState("glasses", { hat: true, goggles: true, glasses: true }),
    ).to.deep.equal({ traveler: false, goggles: true, art: true, glow: false });
    // goggles only ignores the hat
    expect(
      travelerState("goggles", { hat: true, goggles: true, glasses: false }),
    ).to.deep.equal({ traveler: false, goggles: true, art: true, glow: false });
  });

  it("places the art so its lenses sit on the eyes", () => {
    const place = artPlacement(eyesOf(face(), 160, 120));
    const scale = place.size / 24;
    expect(place.x + 8.2 * scale).to.be.closeTo(64, 0.01);
    expect(place.x + 15.8 * scale).to.be.closeTo(96, 0.01);
    expect(place.y + 16.6 * scale).to.be.closeTo(70, 0.01);
  });
});
