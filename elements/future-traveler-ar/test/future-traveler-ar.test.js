import { html, fixture, expect, waitUntil } from "@open-wc/testing";
import { GogglesState } from "@haxtheweb/haxcms-elements/lib/core/ui/haxcms-goggles.js";
import "../future-traveler-ar.js";
import {
  artPlacement,
  centroid,
  coverRect,
  expressionOf,
  rpgPlacement,
  sceneFor,
  SCENES,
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

  it("places the RPG character with its eyes on yours", () => {
    const eyes = eyesOf(face(), 160, 120);
    const place = rpgPlacement(eyes);
    // the art's eyes (35.5 and 70.5 across, 64.5 down) land on the real ones
    // once scaled around the point between them
    const at = (ax, ay) => ({
      x: place.x + place.originX + (ax - place.originX) * place.scale,
      y: place.y + place.originY + (ay - place.originY) * place.scale,
    });
    expect(at(35.5, 64.5).x).to.be.closeTo(64, 0.01);
    expect(at(70.5, 64.5).x).to.be.closeTo(96, 0.01);
    expect(at(35.5, 64.5).y).to.be.closeTo(70, 0.01);
    expect(rpgPlacement(null)).to.equal(null);
    // given the head's width, its head covers yours, eye line still on yours
    const head = headWidthOf(face(), 160, 120);
    const big = rpgPlacement(eyes, head);
    expect(70 * big.scale).to.be.at.least(head * 1.25 - 0.01);
    const y = big.y + big.originY + (64.5 - big.originY) * big.scale;
    expect(y).to.be.closeTo(70, 0.01);
  });

  it("reads the face into an RPG expression", () => {
    const shapes = (o) => ({
      categories: Object.keys(o).map((k) => ({ categoryName: k, score: o[k] })),
    });
    expect(expressionOf(null)).to.equal("none");
    expect(expressionOf(shapes({}))).to.equal("none");
    expect(expressionOf(shapes({ jawOpen: 0.3 }))).to.equal("talking");
    expect(expressionOf(shapes({ jawOpen: 0.6, browInnerUp: 0.6 }))).to.equal(
      "surprised",
    );
    expect(
      expressionOf(
        shapes({ eyeBlinkLeft: 0.8, eyeBlinkRight: 0.8, jawOpen: 0.5 }),
      ),
    ).to.equal("blink");
    expect(
      expressionOf(shapes({ eyeBlinkLeft: 0.8, eyeBlinkRight: 0.1 })),
    ).to.equal("wink");
    expect(
      expressionOf(shapes({ mouthSmileLeft: 0.7, mouthSmileRight: 0.6 })),
    ).to.equal("happy");
    expect(
      expressionOf(shapes({ mouthFrownLeft: 0.5, mouthFrownRight: 0.5 })),
    ).to.equal("sad");
  });

  it("gives every era a scene, the bulletin board where it has no poster", () => {
    expect(sceneFor("steam").file).to.contain("1880s");
    expect(sceneFor("no-such-era")).to.equal(SCENES.now);
    Object.values(SCENES).forEach((scene) => {
      expect(scene.file).to.match(/\.webp$/);
      expect(scene.y).to.be.within(0, 1);
    });
  });

  it("crops a scene to fill the view without leaving gaps", () => {
    // a portrait poster in a 4:3 view, centered 40% down
    const r = coverRect(1080, 1350, 400, 300, 0.4);
    expect(r.w).to.be.closeTo(400, 0.01);
    expect(r.x).to.be.closeTo(0, 0.01);
    expect(r.y).to.be.at.most(0);
    expect(r.y + r.h).to.be.at.least(300);
    // the very top and bottom stay inside the image
    expect(coverRect(1080, 1350, 400, 300, 0).y).to.equal(0);
    const bottom = coverRect(1080, 1350, 400, 300, 1);
    expect(bottom.y + bottom.h).to.be.closeTo(300, 0.01);
  });
});

describe("future-traveler-ar looks and scenes", () => {
  it("is the Future Traveler and your room by default; the RPG look and scenes are opt in", async () => {
    const el = await fixture(
      html`<future-traveler-ar inline></future-traveler-ar>`,
    );
    expect(el.look).to.equal("traveler");
    expect(el.scene).to.equal("off");
  });

  it("draws your RPG character, wearing the Future Traveler hat while the real one is on, with your face's expression", async () => {
    const el = await fixture(
      html`<future-traveler-ar
        inline
        look="rpg"
        rpg-seed="btopro"
      ></future-traveler-ar>`,
    );
    await waitUntil(() => el._rpg === true);
    el.active = true;
    el._apply({ traveler: true, goggles: true, art: true });
    el._rpgAt = rpgPlacement(eyesOf(face(), 160, 120));
    el._expression = "talking";
    el.requestUpdate();
    await el.updateComplete;
    const rpg = el.shadowRoot.querySelector(".rpg rpg-character");
    expect(rpg).to.exist;
    expect(rpg.seed).to.equal("btopro");
    expect(rpg.hat).to.equal("future-traveler");
    expect(rpg.expression).to.equal("talking");
    expect(el.shadowRoot.querySelector(".art")).to.not.exist;
    el._apply({ traveler: false, goggles: false, art: false });
  });
});
