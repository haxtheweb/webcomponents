import { html, fixture, expect, oneEvent } from "@open-wc/testing";
import { GAZE_EVENT } from "../future-traveler-ar.js";
import {
  GAZE_TARGETS,
  createSmoother,
  fitGaze,
  gazeFeatures,
  mapGaze,
} from "../lib/future-traveler-ar-gaze.js";

/**
 * A face looking toward (lookX, lookY), each from -1 to 1: both irises
 * shift inside their eyes and the nose turns a little the same way.
 */
const face = (lookX, lookY) => {
  const lms = new Array(478).fill(null).map(() => ({ x: 0.5, y: 0.5 }));
  const set = (i, x, y) => (lms[i] = { x: x / 160, y: y / 120 });
  // the right eye (left of the frame) and the left eye, 16 wide
  set(33, 56, 70);
  set(133, 72, 70);
  set(159, 64, 67);
  set(145, 64, 73);
  set(362, 88, 70);
  set(263, 104, 70);
  set(386, 96, 67);
  set(374, 96, 73);
  set(468, 64 + lookX * 3, 70 + lookY * 1.5);
  set(473, 96 + lookX * 3, 70 + lookY * 1.5);
  set(1, 80 + lookX * 2, 84 + lookY * 2);
  return lms;
};

describe("future-traveler-ar gaze", () => {
  it("reads nothing from a face without irises", () => {
    expect(gazeFeatures(null)).to.equal(null);
    expect(gazeFeatures(new Array(468).fill({ x: 0, y: 0 }))).to.equal(null);
  });

  it("moves the same way for both eyes when you look aside", () => {
    const left = gazeFeatures(face(-1, 0));
    const ahead = gazeFeatures(face(0, 0));
    const right = gazeFeatures(face(1, 0));
    expect(ahead[1]).to.be.closeTo(0, 1e-9);
    expect(right[1]).to.be.greaterThan(ahead[1]);
    expect(left[1]).to.be.lessThan(ahead[1]);
    expect(gazeFeatures(face(0, 1))[2]).to.be.greaterThan(ahead[2]);
  });

  it("needs enough looking to fit", () => {
    expect(fitGaze([])).to.equal(null);
    expect(fitGaze([{ f: gazeFeatures(face(0, 0)), x: 0.5, y: 0.5 }])).to.equal(
      null,
    );
  });

  it("learns the dots and finds a point it was not shown", () => {
    const samples = [];
    GAZE_TARGETS.forEach((t) => {
      // the dots run from 0.1 to 0.9; looking runs from -1 to 1
      const lx = (t.x - 0.5) / 0.4;
      const ly = (t.y - 0.5) / 0.38;
      for (let i = 0; i < 4; i++) {
        samples.push({ f: gazeFeatures(face(lx, ly)), x: t.x, y: t.y });
      }
    });
    const fit = fitGaze(samples);
    expect(fit).to.not.equal(null);
    const p = mapGaze(fit, gazeFeatures(face(0.5, -0.5)));
    expect(p.x).to.be.closeTo(0.7, 0.05);
    expect(p.y).to.be.closeTo(0.31, 0.05);
    // past the edge of the screen it holds at the edge
    const far = mapGaze(fit, gazeFeatures(face(3, 3)));
    expect(far.x).to.equal(1);
    expect(far.y).to.equal(1);
  });

  it("eases small moves and follows a jump", () => {
    const s = createSmoother();
    s.feed({ x: 0.5, y: 0.5 });
    const small = s.feed({ x: 0.52, y: 0.5 });
    expect(small.x).to.be.lessThan(0.51);
    const jump = s.feed({ x: 0.9, y: 0.5 });
    expect(jump.x).to.be.greaterThan(0.65);
    s.reset();
    expect(s.feed(null)).to.equal(null);
  });

  it("gaze-only offers the eyes, not the goggles", async () => {
    const el = await fixture(
      html`<future-traveler-ar gaze gaze-only inline></future-traveler-ar>`,
    );
    const label = el.shadowRoot.querySelector(".actions .primary span");
    expect(label.textContent).to.equal(el.t.gazeStart);
    await expect(el).shadowDom.to.be.accessible();
  });

  it("gaze-only never puts goggles mode on or off", async () => {
    const el = await fixture(
      html`<future-traveler-ar gaze-only inline></future-traveler-ar>`,
    );
    let asked = null;
    el._showGoggles = (on) => (asked = on);
    el._apply({ traveler: true, goggles: true, art: true });
    el._apply({ traveler: false, goggles: false, art: false });
    expect(asked).to.equal(null);
  });

  it("tells the page where the eyes are once calibrated", async () => {
    const el = await fixture(
      html`<future-traveler-ar gaze gaze-only inline></future-traveler-ar>`,
    );
    el.active = true;
    el.calibrateGaze();
    let now = 0;
    // each dot is looked at until the next one shows
    GAZE_TARGETS.forEach((t, step) => {
      const lx = (t.x - 0.5) / 0.4;
      const ly = (t.y - 0.5) / 0.38;
      for (let i = 0; i < 100 && el._gazeStep === step; i++) {
        el._gazeFrame(face(lx, ly), now);
        now += 50;
      }
    });
    expect(el._gazeStep).to.equal(null);
    expect(el._gazeReady).to.equal(true);
    const heard = oneEvent(globalThis, GAZE_EVENT);
    el._gazeFrame(face(0, 0), now);
    const e = await heard;
    expect(e.detail.x).to.be.closeTo(globalThis.innerWidth / 2, 40);
    expect(e.detail.y).to.be.closeTo(globalThis.innerHeight / 2, 40);
    el.active = false;
  });
});
