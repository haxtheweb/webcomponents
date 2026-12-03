/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { html, css, nothing } from "lit";
import { DDD } from "@haxtheweb/d-d-d/d-d-d.js";
import { I18NMixin } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";
import {
  HaxUiAdminTokens,
  HaxUiDarkChromeDeclarations,
} from "@haxtheweb/d-d-d/lib/HaxUiAdminTokens.js";
import {
  HaxUiAdminControls,
  HaxUiAdminSimpleFields,
} from "@haxtheweb/d-d-d/lib/HaxUiAdminControls.js";
import "@haxtheweb/simple-fields/lib/simple-fields-field.js";
import "@haxtheweb/simple-icon/lib/simple-icons.js";
import "@haxtheweb/simple-icon/lib/simple-icon-lite.js";
import "@haxtheweb/hax-iconset/lib/simple-hax-iconset.js";
import {
  futureTraveler,
  HAX_TRAVELER_ERAS,
  HaxFutureTravelerStyles,
} from "@haxtheweb/hax-network-bar/lib/hax-future-traveler.js";
import {
  artPlacement,
  centroid,
  createLatch,
  eyesOf,
  eyeStrip,
  glassesScore,
  gogglesScore,
  HAT_BAND,
  hatScore,
  headWidthOf,
  travelerState,
} from "./lib/future-traveler-ar-detect.js";
import {
  drawPixelFace,
  nearestTone,
  skinRgbOf,
  tracePixelFace,
} from "./lib/future-traveler-ar-pixel.js";
import { sceneFor } from "./lib/future-traveler-ar-scenes.js";
import {
  GAZE_TARGETS,
  createSmoother,
  fitGaze,
  gazeFeatures,
  mapGaze,
} from "./lib/future-traveler-ar-gaze.js";

/** where HAX keeps the Future Traveler era you are on, and how it says it changed */
const ERA_KEY = "hax-future-traveler-era";
const ERA_EVENT = "hax-future-traveler-era-changed";
/**
 * The models ship in this package (lib/models/, Apache-2.0, MediaPipe's
 * float16 builds), so wherever the element is served they are beside it.
 * Google's copies are only tried when ours cannot be read. A site can point
 * model-src / scene-model-src at its own copies instead.
 */
const MODEL = new URL("./lib/models/face_landmarker.task", import.meta.url)
  .href;
const MODEL_FALLBACK =
  "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task";
/**
 * Where MediaPipe comes from when this package's own copy is not served
 * beside it. Pinned to the version in package.json.
 *
 * Privacy: @mediapipe/tasks-vision stays on 0.10.35. From 1.0.0 every task
 * posts usage metrics to Google (odml.pa.googleapis.com) with no way to turn
 * it off, and Google's MediaPipe privacy notice leaves user consent to the
 * site. 0.10.35 makes no network calls of its own; do not move past it
 * until a release can be run without that logging.
 */
const TASKS_VISION_FALLBACK =
  "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.35";
/** the person cut-out model, for scenes */
const SCENE_MODEL = new URL(
  "./lib/models/selfie_segmenter.tflite",
  import.meta.url,
).href;
const SCENE_MODEL_FALLBACK =
  "https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/latest/selfie_segmenter.tflite";
const DETECTS = ["auto", "gear", "goggles", "glasses"];
const LOOKS = ["traveler", "pixel"];
const SCENES_ON = ["off", "era"];
// pixels the detectors read: small, so each frame is cheap
const WORK_W = 160;
const WORK_H = 120;
// how long each calibration pose is watched, and how long to settle first
const CAL_SETTLE = 900;
const CAL_WATCH = 1600;
// how long each gaze calibration dot waits for the eyes to land, then is watched
const GAZE_SETTLE = 700;
const GAZE_WATCH = 1100;
/** where the eyes are on the screen, for the goggles (detail: { x, y } in px, or { on: false }) */
export const GAZE_EVENT = "hax-goggles-gaze";

const readEra = () => {
  try {
    return globalThis.localStorage.getItem(ERA_KEY) || "now";
  } catch {
    return "now";
  }
};

/**
 * `future-traveler-ar`
 * Put on the Future Traveler's hat and goggles in front of your camera and
 * HAX sees it: the hat on your head turns goggles mode on (its goggles ride
 * on the brim), and so do goggles pulled down over your eyes, or any glasses
 * once they have been shown to the camera. Take them off and it turns off.
 * While it is on you are the Future Traveler: he is drawn over your head,
 * hat and eyes in the era you are on, and changes as the era does. A small
 * picture in picture keeps the camera in the corner while it runs.
 *
 * Two looks are opt in. look="pixel" turns your face into pixel art in the
 * rpg-character style, traced from your own face (its shape, nose, mouth and
 * skin tone), under the Future Traveler's helmet and goggles: its mouth and
 * eyes move with yours, so the Future Traveler talks when you do.
 * scene="era" cuts you out of your room and stands you in an animated scene
 * from the era, after its HAX poster, with the era's own chrome over the
 * view (a broadcast card, a handheld's bezel, a browser window, a prompt).
 *
 * Everything happens in this browser: frames are read and dropped, never
 * stored or sent. Nothing loads (the face model included) until it is
 * started, and stopping it lets go of the camera.
 *
 * It fires `future-traveler-ar-changed` ({ traveler, goggles }) when the
 * state changes. Cancel that event to show goggles mode yourself (the HAX
 * editor does). Otherwise it puts on HAX's real goggles (the lenses that
 * show how the page is made), or draws goggle rims around the page where
 * those are not installed or `rims-only` is set.
 *
 * @demo demo/index.html
 * @element future-traveler-ar
 */
export class FutureTravelerAr extends I18NMixin(DDD) {
  static get tag() {
    return "future-traveler-ar";
  }

  static get properties() {
    return {
      ...super.properties,
      /** the camera is on and watching */
      active: { type: Boolean, reflect: true },
      /** what to watch for: auto, gear (hat and goggles), goggles, glasses */
      detect: { type: String, reflect: true },
      /** the Future Traveler era to draw; follows the one HAX is on */
      era: { type: String, reflect: true },
      /** you are the Future Traveler (the hat is on) */
      traveler: { type: Boolean, reflect: true },
      /** goggles mode is on */
      goggles: { type: Boolean, reflect: true },
      /** draw what the tracking sees: face points, the ring and hat bands */
      showTracking: {
        type: Boolean,
        reflect: true,
        attribute: "show-tracking",
      },
      /** sit in the page instead of floating in the corner */
      inline: { type: Boolean, reflect: true },
      /** the face landmarker model file */
      modelSrc: { type: String, attribute: "model-src" },
      /** the folder holding MediaPipe's wasm files */
      wasmPath: { type: String, attribute: "wasm-path" },
      /** how you look while it is on: traveler (default) or pixel */
      look: { type: String, reflect: true },
      /** what is behind you: off (your room, default) or era (an animated scene from the era) */
      scene: { type: String, reflect: true },
      /** the person cut-out model, for scenes */
      sceneModelSrc: { type: String, attribute: "scene-model-src" },
      _sceneLive: { state: true },
      _tone: { state: true },
      /** goggles mode as rims around the page only, never HAX's real goggles */
      rimsOnly: { type: Boolean, reflect: true, attribute: "rims-only" },
      phase: { type: String, reflect: true },
      _status: { state: true },
      _faceSeen: { state: true },
      _calibrated: { state: true },
      _art: { state: true },
      _ownRims: { state: true },
      /** also follow where you look on the screen, after a short calibration, and tell the page (hax-goggles-gaze) */
      gaze: { type: Boolean, reflect: true },
      /** watch the eyes only: no hat or goggles detection, goggles mode is left to the page */
      gazeOnly: { type: Boolean, reflect: true, attribute: "gaze-only" },
      _gazeStep: { state: true },
      _gazeAt: { state: true },
      _gazeReady: { state: true },
    };
  }

  constructor() {
    super();
    this.active = false;
    this.detect = "auto";
    this.era = readEra();
    this.traveler = false;
    this.goggles = false;
    this.showTracking = false;
    this.inline = false;
    this.modelSrc = MODEL;
    this.wasmPath = "";
    this.rimsOnly = false;
    this.look = "traveler";
    this.scene = "off";
    this.sceneModelSrc = SCENE_MODEL;
    this._sceneLive = false;
    this._tone = 1;
    this.phase = "idle";
    this._status = "";
    this._faceSeen = false;
    this._calibrated = false;
    this._art = null;
    this._ownRims = false;
    this.gaze = false;
    this.gazeOnly = false;
    this._gazeStep = null;
    this._gazeAt = null;
    this._gazeReady = false;
    this._gazeFit = null;
    this._gazeSmooth = createSmoother();
    this._state = { traveler: false, goggles: false, art: false };
    this._latches = {
      hat: createLatch({ on: 0.45, off: 0.22 }),
      goggles: createLatch({ on: 0.8, off: 0.55 }),
      glasses: createLatch({ on: 0.7, off: 0.3 }),
    };
    this._learned = null;
    this._cal = null;
    this._lastScores = null;
    this.t = this.t || {};
    this.t = {
      ...this.t,
      title: "Future Traveler view",
      start: "Put on the goggles",
      startAbout:
        "Uses your camera to see when you put on the Future Traveler's hat and goggles, or any glasses. Frames stay in this browser.",
      stop: "Take off goggles",
      close: "Close",
      detect: "Detect",
      detectAuto: "Auto",
      detectGear: "Hat and goggles",
      detectGoggles: "Goggles only",
      detectGlasses: "Any glasses",
      era: "Era",
      calibrate: "Teach it my glasses",
      look: "Look",
      lookTraveler: "Future Traveler",
      lookPixel: "Pixel Future Traveler",
      scene: "Scene",
      sceneOff: "My room",
      sceneEra: "The era",
      noScene: "The scene could not load. Your room is showing instead.",
      showTracking: "Show tracking",
      camera: "Your camera, mirrored",
      loading: "Waking up the goggles...",
      noCamera:
        "The camera could not start. Allow camera access for this site and try again.",
      noModel:
        "The face tracking could not load. Check the connection and try again.",
      watching: "Watching. Put on the hat, or pull the goggles down.",
      watchingGlasses: "Watching. Put your glasses on.",
      noFace: "Looking for your face...",
      travelerOn:
        "Hat on: you are the Future Traveler, and you see what he sees.",
      gogglesOn: "Goggles on: you see what the Future Traveler sees.",
      gogglesOff: "Goggles off.",
      calOff: "Take your glasses off and look at the camera.",
      calOn: "Now put your glasses on and look at the camera.",
      calDone: "Got it. Glasses on turns goggles mode on.",
      calNeeded: "Show it your glasses first: press Teach it my glasses.",
      stopped: "Goggles off. The camera is off.",
      gazeAbout:
        "Uses your camera to follow where you look, so the goggles can pick what you are looking at. Frames stay in this browser.",
      gazeStart: "Follow my eyes",
      gazeStop: "Turn the camera off",
      gazeCalibrate: "Calibrate my eyes",
      gazeLook: "Look at the dot and keep your head still.",
      gazeDot: "Dot {n} of {total}",
      gazeCancel: "Stop calibrating",
      gazeReady:
        "Your eyes are calibrated. The goggles follow them when you say Follow my gaze.",
      gazeNotReady: "That calibration did not take. Try again in better light.",
    };
    this.registerLocalization({
      context: this,
      localesPath:
        new URL("./locales/future-traveler-ar.en.json", import.meta.url).href +
        "/../",
    });
    this._loop = this._loop.bind(this);
    this._followEra = (e) => {
      if (e.detail && typeof e.detail.era === "string") {
        this.era = e.detail.era;
      }
    };
    // Escape stops it only from inside the card: everywhere else Escape
    // belongs to the page (Merlin, dialogs, the goggles' own lenses)
    this._keys = (e) => {
      if (e.key === "Escape" && this.active) {
        e.stopPropagation();
        this.stop();
      }
    };
  }

  connectedCallback() {
    super.connectedCallback();
    globalThis.addEventListener(ERA_EVENT, this._followEra);
    this.addEventListener("keydown", this._keys);
  }

  disconnectedCallback() {
    globalThis.removeEventListener(ERA_EVENT, this._followEra);
    this.removeEventListener("keydown", this._keys);
    this.stop("removed");
    if (this._landmarker && this._landmarker.close) {
      this._landmarker.close();
    }
    this._landmarker = null;
    super.disconnectedCallback();
  }

  /** the package's own folder: beside this package in node_modules */
  _localVision() {
    const base = globalThis.WCGlobalBasePath
      ? globalThis.WCGlobalBasePath
      : new URL("./future-traveler-ar.js", import.meta.url).href + "/../../../";
    return base + "@mediapipe/tasks-vision";
  }

  /**
   * MediaPipe's bundle and the wasm folder that goes with it: this
   * package's own copy when it is served, else the pinned fallback.
   * wasm-path, when set, is used whichever bundle loaded.
   */
  async _loadVision() {
    const tries = [this._localVision(), TASKS_VISION_FALLBACK];
    for (const from of tries) {
      try {
        const vision = await import(from + "/vision_bundle.mjs");
        return { vision: vision, wasm: this.wasmPath || from + "/wasm" };
      } catch {
        // not served there: try the next place
      }
    }
    throw new Error("MediaPipe tasks-vision could not load");
  }

  /** load the face landmarker once, the first time the camera starts */
  async _loadLandmarker() {
    if (this._landmarker) {
      return this._landmarker;
    }
    const loaded = await this._loadVision();
    const vision = loaded.vision;
    const files = await vision.FilesetResolver.forVisionTasks(loaded.wasm);
    this._landmarker = await this._create(
      (model, delegate) =>
        vision.FaceLandmarker.createFromOptions(files, {
          baseOptions: { modelAssetPath: model, delegate: delegate },
          runningMode: "VIDEO",
          numFaces: 1,
        }),
      this.modelSrc,
      MODEL,
      MODEL_FALLBACK,
    );
    return this._landmarker;
  }

  /** load the person cut-out once, the first time a scene is wanted */
  async _loadSegmenter() {
    if (this._segmenter) {
      return this._segmenter;
    }
    const loaded = await this._loadVision();
    const vision = loaded.vision;
    const files = await vision.FilesetResolver.forVisionTasks(loaded.wasm);
    this._segmenter = await this._create(
      (model, delegate) =>
        vision.ImageSegmenter.createFromOptions(files, {
          baseOptions: { modelAssetPath: model, delegate: delegate },
          runningMode: "VIDEO",
          outputCategoryMask: false,
          outputConfidenceMasks: true,
        }),
      this.sceneModelSrc,
      SCENE_MODEL,
      SCENE_MODEL_FALLBACK,
    );
    return this._segmenter;
  }

  /**
   * Make a MediaPipe task: on the GPU where it can, else the CPU. A model
   * set on the element is the only one tried. Otherwise this package's copy
   * comes first and Google's only when ours cannot be read.
   */
  async _create(make, chosen, ours, fallback) {
    const models = chosen && chosen !== ours ? [chosen] : [ours, fallback];
    let last;
    for (const model of models) {
      for (const delegate of ["GPU", "CPU"]) {
        try {
          return await make(model, delegate);
        } catch (e) {
          last = e;
        }
      }
    }
    throw last;
  }

  /** start the camera and watch for the gear */
  async start() {
    if (this.active) {
      return;
    }
    this.active = true;
    this.phase = "loading";
    this._status = this.t.loading;
    // the face tracking loads while the camera is asked for
    const tracking = this._loadLandmarker().then(
      () => true,
      () => false,
    );
    await this.updateComplete;
    try {
      this._stream = await globalThis.navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: 640, height: 480 },
        audio: false,
      });
    } catch {
      this._fail(this.t.noCamera);
      return;
    }
    if (!this.active) {
      this._release();
      return;
    }
    // the picture shows right away; the goggles wake up behind it
    const video = this.shadowRoot.querySelector("video");
    video.srcObject = this._stream;
    video.play().catch(() => {
      // a muted inline camera may autoplay; if not, frames still arrive
    });
    if (!(await tracking)) {
      this._fail(this.t.noModel);
      return;
    }
    if (!this.active) {
      return;
    }
    this._work = globalThis.document.createElement("canvas");
    this._work.width = WORK_W;
    this._work.height = WORK_H;
    this._workCtx = this._work.getContext("2d", { willReadFrequently: true });
    Object.values(this._latches).forEach((l) => l.reset());
    this.phase = "watching";
    this._status =
      this.detect === "glasses" ? this.t.watchingGlasses : this.t.watching;
    if (this.gaze && !this._gazeFit) {
      this.calibrateGaze();
    }
    this._lastTime = -1;
    this._toneTick = 0;
    this._frame = globalThis.requestAnimationFrame(this._loop);
  }

  /** let go of the camera */
  _release() {
    if (this._frame) {
      globalThis.cancelAnimationFrame(this._frame);
      this._frame = null;
    }
    if (this._stream) {
      this._stream.getTracks().forEach((t) => t.stop());
      this._stream = null;
    }
    const video = this.shadowRoot && this.shadowRoot.querySelector("video");
    if (video) {
      video.srcObject = null;
    }
  }

  /**
   * Take the goggles off: goggles mode off, camera off.
   * @param {string} reason why, told in future-traveler-ar-stopped: "user"
   *   (the button, Escape), "failed" (camera or tracking would not start;
   *   the card stays to say so) or "removed" (taken out of the page)
   */
  stop(reason) {
    const why = reason === "failed" || reason === "removed" ? reason : "user";
    this._release();
    this._cal = null;
    this._gazeStep = null;
    this._gazeAt = null;
    this._gazeSmooth.reset();
    globalThis.dispatchEvent(
      new CustomEvent(GAZE_EVENT, { detail: { on: false } }),
    );
    const was = this.active;
    this.active = false;
    this.phase = "idle";
    this._art = null;
    this._faceSeen = false;
    this._apply({ traveler: false, goggles: false, art: false });
    if (was && why === "user") {
      this._status = this.t.stopped;
    }
    this.dispatchEvent(
      new CustomEvent("future-traveler-ar-stopped", {
        bubbles: true,
        composed: true,
        detail: { reason: why },
      }),
    );
  }

  _fail(message) {
    this.stop("failed");
    this._status = message;
  }

  /** the floating card, closed: out of the page */
  close() {
    this.dispatchEvent(
      new CustomEvent("future-traveler-ar-closed", {
        bubbles: true,
        composed: true,
      }),
    );
    this.remove();
  }

  /** teach it one pair of glasses: a look without them, then with them */
  calibrate() {
    if (!this.active) {
      return;
    }
    this._learned = null;
    this._calibrated = false;
    this._latches.glasses.reset();
    this._cal = {
      step: "off",
      from: globalThis.performance.now(),
      off: [],
      on: [],
    };
    this._status = this.t.calOff;
  }

  /** one frame: find the face, read the gear, place the art */
  _loop() {
    this._frame = globalThis.requestAnimationFrame(this._loop);
    const video = this.shadowRoot.querySelector("video");
    if (!video || video.readyState < 2 || !this._landmarker) {
      return;
    }
    const now = globalThis.performance.now();
    if (video.currentTime === this._lastTime) {
      return;
    }
    this._lastTime = video.currentTime;
    let result;
    try {
      result = this._landmarker.detectForVideo(video, now);
    } catch {
      return;
    }
    const lms =
      result && result.faceLandmarks && result.faceLandmarks[0]
        ? result.faceLandmarks[0]
        : null;
    this._faceSeen = !!lms;
    if (!lms) {
      // a lost face keeps what was last seen: thick goggles can hide it
      this._draw(null, null);
      if (!this._cal && !this._state.goggles && !this._state.traveler) {
        this._status = this.t.noFace;
      }
      return;
    }
    if (this.gaze) {
      this._gazeFrame(lms, now);
    }
    if (this.gazeOnly) {
      this._draw(lms, video);
      return;
    }
    this._workCtx.drawImage(video, 0, 0, WORK_W, WORK_H);
    const img = this._workCtx.getImageData(0, 0, WORK_W, WORK_H);
    if (this._cal) {
      this._calibrating(img, lms, now);
    }
    const wants = this.detect;
    const scores = {
      hat: wants === "auto" || wants === "gear" ? hatScore(img, lms) : null,
      goggles: wants !== "glasses" ? gogglesScore(img, lms) : null,
      glasses:
        this._learned && (wants === "auto" || wants === "glasses")
          ? glassesScore(eyeStrip(img, lms), this._learned)
          : null,
    };
    this._lastScores = scores;
    const seen = {
      // a band mostly out of the frame says nothing either way
      hat:
        scores.hat && scores.hat.seen >= 0.3
          ? this._latches.hat.feed(scores.hat.score, now)
          : this._latches.hat.value,
      goggles: scores.goggles
        ? this._latches.goggles.feed(scores.goggles.score, now)
        : null,
      glasses: scores.glasses
        ? this._latches.glasses.feed(scores.glasses.score, now)
        : null,
    };
    this._apply(travelerState(wants, seen));
    // your pixel skin tone, settled about twice a second
    if (this.look === "pixel" && !(this._toneTick++ % 30)) {
      const rgb = skinRgbOf(img, lms);
      if (rgb) {
        this._tone = nearestTone(rgb);
      }
    }
    this._draw(lms, video);
    this._drawScene(video, now);
  }

  /**
   * You in the era's scene: the animated backdrop, then you cut out of the
   * camera frame (mirrored like the video), then the era's chrome over all
   * of it on its own canvas above the Future Traveler.
   */
  _drawScene(video, now) {
    const canvas = this.shadowRoot.querySelector("canvas.scene");
    const chrome = this.shadowRoot.querySelector("canvas.chrome");
    const live = this.scene === "era" && !!this._segmenter;
    if (this._sceneLive !== live) {
      this._sceneLive = live;
    }
    if (!live || !canvas || !chrome) {
      return;
    }
    const m = this._mapper(video);
    [canvas, chrome].forEach((c) => {
      if (c.width !== m.W || c.height !== m.H) {
        c.width = m.W;
        c.height = m.H;
      }
    });
    try {
      this._segmenter.segmentForVideo(video, now, (result) => {
        const mask =
          result && result.confidenceMasks ? result.confidenceMasks[0] : null;
        if (mask) {
          this._maskToCanvas(mask);
        }
      });
    } catch {
      return;
    }
    const scene = sceneFor(this.era);
    const t = now / 1000;
    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, m.W, m.H);
    scene.back(ctx, m.W, m.H, t);
    if (this._maskCanvas) {
      // you, mirrored and cut out by the mask
      if (!this._person) {
        this._person = globalThis.document.createElement("canvas");
      }
      const person = this._person;
      person.width = m.W;
      person.height = m.H;
      const pctx = person.getContext("2d");
      const vw = m.vw * m.scale;
      const vh = m.vh * m.scale;
      const left = -(vw - m.W) / 2;
      const top = -(vh - m.H) / 2;
      pctx.save();
      pctx.translate(m.W, 0);
      pctx.scale(-1, 1);
      pctx.drawImage(video, left, top, vw, vh);
      pctx.globalCompositeOperation = "destination-in";
      pctx.drawImage(this._maskCanvas, left, top, vw, vh);
      pctx.restore();
      ctx.drawImage(person, 0, 0);
    }
    const cctx = chrome.getContext("2d");
    cctx.clearRect(0, 0, m.W, m.H);
    scene.front(cctx, m.W, m.H, t);
  }

  /** the segmenter's confidence mask as an alpha-only canvas */
  _maskToCanvas(mask) {
    const w = mask.width;
    const h = mask.height;
    const conf = mask.getAsFloat32Array();
    if (!this._maskCanvas) {
      this._maskCanvas = globalThis.document.createElement("canvas");
    }
    const c = this._maskCanvas;
    if (c.width !== w || c.height !== h) {
      c.width = w;
      c.height = h;
      this._maskData = new globalThis.ImageData(w, h);
    }
    const data = this._maskData.data;
    for (let i = 0; i < conf.length; i++) {
      data[i * 4 + 3] = conf[i] * 255;
    }
    c.getContext("2d").putImageData(this._maskData, 0, 0);
  }

  _calibrating(img, lms, now) {
    const c = this._cal;
    const since = now - c.from;
    if (since > CAL_SETTLE && since <= CAL_SETTLE + CAL_WATCH) {
      const strip = eyeStrip(img, lms);
      if (strip) {
        c[c.step].push(strip);
      }
    } else if (since > CAL_SETTLE + CAL_WATCH) {
      if (c.step === "off") {
        c.step = "on";
        c.from = now;
        this._status = this.t.calOn;
      } else {
        this._learned = { off: centroid(c.off), on: centroid(c.on) };
        this._calibrated = !!(this._learned.off && this._learned.on);
        this._cal = null;
        this._status = this.t.calDone;
      }
    }
  }

  /**
   * Teach it where you look: a dot moves around the screen, you look at
   * each one, and a map from your eyes to the screen is fit from what the
   * camera saw. Held for this visit only.
   */
  calibrateGaze() {
    if (!this.active) {
      return;
    }
    this._gazeFit = null;
    this._gazeReady = false;
    this._gazeSmooth.reset();
    this._gazeSamples = [];
    this._gazeFrom = null;
    this._gazeStep = 0;
    this._status = this.t.gazeLook;
  }

  _cancelGaze() {
    this._gazeStep = null;
    this._status = this._gazeReady ? this.t.gazeReady : "";
  }

  /** one frame for the eyes: collect while calibrating, else tell the page where they look */
  _gazeFrame(lms, now) {
    const f = gazeFeatures(lms);
    if (this._gazeStep !== null) {
      if (this._gazeFrom === null) {
        this._gazeFrom = now;
      }
      const since = now - this._gazeFrom;
      const target = GAZE_TARGETS[this._gazeStep];
      if (f && since > GAZE_SETTLE && since <= GAZE_SETTLE + GAZE_WATCH) {
        this._gazeSamples.push({ f: f, x: target.x, y: target.y });
      } else if (since > GAZE_SETTLE + GAZE_WATCH) {
        this._gazeFrom = now;
        if (this._gazeStep < GAZE_TARGETS.length - 1) {
          this._gazeStep = this._gazeStep + 1;
        } else {
          this._gazeStep = null;
          this._gazeFit = fitGaze(this._gazeSamples);
          this._gazeSamples = [];
          this._gazeReady = !!this._gazeFit;
          this._status = this._gazeReady
            ? this.t.gazeReady
            : this.t.gazeNotReady;
        }
      }
      return;
    }
    const p = this._gazeSmooth.feed(mapGaze(this._gazeFit, f));
    if (!p) {
      return;
    }
    const x = Math.round(p.x * globalThis.innerWidth);
    const y = Math.round(p.y * globalThis.innerHeight);
    this._gazeAt = { x: x, y: y };
    globalThis.dispatchEvent(
      new CustomEvent(GAZE_EVENT, { detail: { x: x, y: y } }),
    );
  }

  /** take on a new state; tell the page when traveler or goggles change */
  _apply(next) {
    const before = this._state;
    this._state = next;
    this.traveler = next.traveler;
    this.goggles = next.goggles;
    if (before.traveler === next.traveler && before.goggles === next.goggles) {
      return;
    }
    if (this.active && !this._cal) {
      if (next.goggles !== before.goggles) {
        this._status = next.goggles ? this.t.gogglesOn : this.t.gogglesOff;
      } else if (next.traveler) {
        this._status = this.t.travelerOn;
      }
    }
    const told = this.dispatchEvent(
      new CustomEvent("future-traveler-ar-changed", {
        bubbles: true,
        composed: true,
        cancelable: true,
        detail: { traveler: next.traveler, goggles: next.goggles },
      }),
    );
    if (this.gazeOnly) {
      // the page that asked for the eyes keeps goggles mode
    } else if (told && next.goggles !== before.goggles) {
      this._showGoggles(next.goggles);
    } else if (!told) {
      this._ownRims = false;
    }
  }

  /**
   * Nobody showed goggles mode for us: put on HAX's real goggles (their
   * lenses show how the page is made), loaded the first time they are
   * wanted. Where they are not installed, or with rims-only, goggle rims
   * are drawn around the page instead.
   */
  _showGoggles(on) {
    this._gogglesWanted = on;
    if (this.rimsOnly || (!on && !this._realGoggles)) {
      this._ownRims = on;
      return;
    }
    import("@haxtheweb/haxcms-elements/lib/core/ui/haxcms-goggles.js").then(
      (m) => {
        this._realGoggles = m.GogglesState;
        if (m.GogglesState.on !== this._gogglesWanted) {
          m.GogglesState.set(
            this._gogglesWanted ? { on: true, lensOn: true } : { on: false },
          );
        }
      },
      () => {
        this._ownRims = this._gogglesWanted;
      },
    );
  }

  /**
   * Where a normalized landmark lands on the stage, the video drawn to
   * cover it (cropped to fill) and mirrored like a selfie view.
   */
  _mapper(video) {
    const stage = this.shadowRoot.querySelector(".stage");
    const W = stage.clientWidth;
    const H = stage.clientHeight;
    const vw = video.videoWidth || 640;
    const vh = video.videoHeight || 480;
    const scale = Math.max(W / vw, H / vh);
    const dx = (vw * scale - W) / 2;
    const dy = (vh * scale - H) / 2;
    return {
      W,
      H,
      vw,
      vh,
      map: (p) => ({
        x: W - (p.x * vw * scale - dx),
        y: p.y * vh * scale - dy,
      }),
      scale,
    };
  }

  /** the Future Traveler over the head, and the tracking view */
  _draw(lms, video) {
    const fx = this.shadowRoot.querySelector("canvas.fx");
    if (!fx) {
      return;
    }
    const ctx = fx.getContext("2d");
    if (!lms || !video) {
      ctx.clearRect(0, 0, fx.width, fx.height);
      return;
    }
    const m = this._mapper(video);
    if (fx.width !== m.W || fx.height !== m.H) {
      fx.width = m.W;
      fx.height = m.H;
    }
    ctx.clearRect(0, 0, m.W, m.H);
    // landmarks on the stage, mirrored
    const onStage = lms.map((p) => {
      const q = m.map(p);
      return { x: q.x / m.W, y: q.y / m.H };
    });
    const eyes = eyesOf(onStage, m.W, m.H);
    this._art = this._state.art
      ? artPlacement(eyes, headWidthOf(onStage, m.W, m.H))
      : null;
    // your face in pixels, under his helmet and goggles
    if (this._state.art && this.look === "pixel") {
      const pts = onStage.map((p) => ({ x: p.x * m.W, y: p.y * m.H }));
      drawPixelFace(ctx, tracePixelFace(pts, eyes, this._tone));
    }
    if (this.showTracking) {
      this._tracking(ctx, onStage, eyes, m);
    }
  }

  /** the face points and the places the detectors read */
  _tracking(ctx, pts, eyes, m) {
    const accent = "#2fd3e0";
    ctx.fillStyle = accent;
    for (let i = 0; i < pts.length; i += 3) {
      ctx.fillRect(pts[i].x * m.W - 1, pts[i].y * m.H - 1, 2, 2);
    }
    if (!eyes) {
      return;
    }
    const s = this._lastScores || {};
    ctx.lineWidth = 2;
    // the ring the goggles detector reads
    ctx.strokeStyle = s.goggles && s.goggles.score >= 0.8 ? "#ffd100" : accent;
    [eyes.left, eyes.right].forEach((c) => {
      ctx.beginPath();
      ctx.arc(c.x, c.y, eyes.span * 0.36, 0, Math.PI * 2);
      ctx.arc(c.x, c.y, eyes.span * 0.6, 0, Math.PI * 2);
      ctx.stroke();
    });
    // the strip glasses are learned from
    ctx.save();
    ctx.translate(eyes.center.x, eyes.center.y);
    ctx.rotate(eyes.angle);
    ctx.setLineDash([4, 3]);
    ctx.strokeRect(
      -eyes.span * 0.95,
      -eyes.span * 0.45,
      eyes.span * 1.9,
      eyes.span * 0.9,
    );
    // the band the hat detector reads, on top of the head
    ctx.strokeStyle = s.hat && s.hat.score >= 0.45 ? "#ffd100" : accent;
    ctx.strokeRect(
      -eyes.span * HAT_BAND.half,
      -eyes.span * HAT_BAND.to,
      eyes.span * HAT_BAND.half * 2,
      eyes.span * (HAT_BAND.to - HAT_BAND.from),
    );
    ctx.restore();
  }

  _detectChanged(e) {
    const value = e.detail.value;
    if (DETECTS.indexOf(value) === -1 || value === this.detect) {
      return;
    }
    this.detect = value;
    Object.values(this._latches).forEach((l) => l.reset());
    if (this.active && !this._cal) {
      this._status =
        value === "glasses" && !this._learned
          ? this.t.calNeeded
          : value === "glasses"
            ? this.t.watchingGlasses
            : this.t.watching;
    }
  }

  _lookChanged(e) {
    const value = e.detail.value;
    if (LOOKS.indexOf(value) !== -1 && value !== this.look) {
      this.look = value;
    }
  }

  _sceneChanged(e) {
    const value = e.detail.value;
    if (SCENES_ON.indexOf(value) !== -1 && value !== this.scene) {
      this.scene = value;
    }
  }

  /** load what a look or scene needs the first time it is picked */
  updated(changedProperties) {
    if (super.updated) {
      super.updated(changedProperties);
    }
    if (
      (changedProperties.has("scene") || changedProperties.has("active")) &&
      this.scene === "era" &&
      this.active
    ) {
      this._loadSegmenter().catch(() => {
        this.scene = "off";
        this._status = this.t.noScene;
      });
    }
  }

  /** pick an era here and every HAX screen follows, as the top bar mark does */
  _eraChanged(e) {
    const value = e.detail.value;
    if (!value || value === this.era) {
      return;
    }
    this.era = value;
    try {
      if (value === "now") {
        globalThis.localStorage.removeItem(ERA_KEY);
      } else {
        globalThis.localStorage.setItem(ERA_KEY, value);
      }
    } catch {
      // storage off: the era holds for this visit
    }
    globalThis.dispatchEvent(
      new CustomEvent(ERA_EVENT, { detail: { era: value, source: this } }),
    );
  }

  _gazeButton() {
    return html`<button
      type="button"
      class="hax-ui-btn"
      @click="${this.calibrateGaze}"
      ?disabled="${this._gazeStep !== null}"
    >
      <simple-icon-lite icon="image:remove-red-eye"></simple-icon-lite>
      <span>${this.t.gazeCalibrate}</span>
    </button>`;
  }

  /** the calibration dots, then a ring where the eyes are */
  _renderGaze() {
    if (!this.gaze || !this.active) {
      return nothing;
    }
    if (this._gazeStep !== null) {
      const t = GAZE_TARGETS[this._gazeStep];
      return html`<div
        class="gaze-cal"
        role="dialog"
        aria-labelledby="gaze-say"
      >
        <span
          class="gaze-target"
          aria-hidden="true"
          style="left:${t.x * 100}%;top:${t.y * 100}%"
        ></span>
        <div class="gaze-say">
          <p id="gaze-say">${this.t.gazeLook}</p>
          <p>
            ${this.t.gazeDot
              .replace("{n}", this._gazeStep + 1)
              .replace("{total}", GAZE_TARGETS.length)}
          </p>
          <button
            type="button"
            class="hax-ui-btn ghost"
            @click="${this._cancelGaze}"
          >
            <simple-icon-lite icon="icons:close"></simple-icon-lite>
            <span>${this.t.gazeCancel}</span>
          </button>
        </div>
      </div>`;
    }
    return this._gazeAt
      ? html`<span
          class="gaze-ring"
          aria-hidden="true"
          style="left:${this._gazeAt.x}px;top:${this._gazeAt.y}px"
        ></span>`
      : nothing;
  }

  render() {
    const art = this._art;
    return html`
      ${this._ownRims ? html`<div class="rims" aria-hidden="true"></div>` : nothing}
      ${this._renderGaze()}
      <section class="card" aria-labelledby="title">
        <header>
          <span class="badge ft-host" ?data-lit="${this.traveler}"
            >${futureTraveler(this.era)}</span
          >
          <h2 id="title">${this.t.title}</h2>
        </header>
        <div class="stage" ?hidden="${!this.active}">
          <video
            playsinline
            muted
            aria-label="${this.t.camera}"
            ?data-behind="${this._sceneLive}"
          ></video>
          <canvas class="scene" aria-hidden="true"></canvas>
          <canvas class="fx" aria-hidden="true"></canvas>
          ${
            art
              ? html`<div
                  class="art"
                  aria-hidden="true"
                  style="width:${art.size}px;height:${art.size}px;left:${art.x}px;top:${art.y}px;transform-origin:50% ${art.originY * 100}%;transform:rotate(${art.angle}rad)"
                >
                  ${futureTraveler(this.era)}
                </div>`
              : nothing
          }
          <canvas class="chrome" aria-hidden="true"></canvas>
        </div>
        ${
          this.active && this.gazeOnly
            ? html`<div class="actions">
                ${this._gazeButton()}
                <button
                  type="button"
                  class="hax-ui-btn ghost"
                  aria-pressed="${this.showTracking ? "true" : "false"}"
                  @click="${() => (this.showTracking = !this.showTracking)}"
                >
                  <simple-icon-lite icon="image:grid-on"></simple-icon-lite>
                  <span>${this.t.showTracking}</span>
                </button>
                <button
                  type="button"
                  class="hax-ui-btn primary"
                  @click="${() => this.stop()}"
                >
                  <simple-icon-lite icon="av:videocam-off"></simple-icon-lite>
                  <span>${this.t.gazeStop}</span>
                </button>
              </div>`
            : this.active
              ? html`
                  <div class="controls">
                    <simple-fields-field
                      class="hax-ui-simple-field compact"
                      type="select"
                      label="${this.t.detect}"
                      .value="${this.detect}"
                      .itemsList="${[
                        { value: "auto", text: this.t.detectAuto },
                        { value: "gear", text: this.t.detectGear },
                        { value: "goggles", text: this.t.detectGoggles },
                        { value: "glasses", text: this.t.detectGlasses },
                      ]}"
                      @value-changed="${this._detectChanged}"
                    ></simple-fields-field>
                    <simple-fields-field
                      class="hax-ui-simple-field compact"
                      type="select"
                      label="${this.t.era}"
                      .value="${this.era}"
                      .itemsList="${HAX_TRAVELER_ERAS.map((e) => ({
                        value: e.id,
                        text: e.label,
                      }))}"
                      @value-changed="${this._eraChanged}"
                    ></simple-fields-field>
                    <simple-fields-field
                      class="hax-ui-simple-field compact"
                      type="select"
                      label="${this.t.look}"
                      .value="${this.look}"
                      .itemsList="${[
                        { value: "traveler", text: this.t.lookTraveler },
                        { value: "pixel", text: this.t.lookPixel },
                      ]}"
                      @value-changed="${this._lookChanged}"
                    ></simple-fields-field>
                    <simple-fields-field
                      class="hax-ui-simple-field compact"
                      type="select"
                      label="${this.t.scene}"
                      .value="${this.scene}"
                      .itemsList="${[
                        { value: "off", text: this.t.sceneOff },
                        { value: "era", text: this.t.sceneEra },
                      ]}"
                      @value-changed="${this._sceneChanged}"
                    ></simple-fields-field>
                  </div>
                  <div class="actions">
                    ${this.gaze ? this._gazeButton() : nothing}
                    ${
                      this.detect === "auto" || this.detect === "glasses"
                        ? html`<button
                            type="button"
                            class="hax-ui-btn"
                            @click="${this.calibrate}"
                            ?disabled="${!!this._cal}"
                          >
                            <simple-icon-lite
                              icon="image:remove-red-eye"
                            ></simple-icon-lite>
                            <span>${this.t.calibrate}</span>
                          </button>`
                        : nothing
                    }
                    <button
                      type="button"
                      class="hax-ui-btn ghost"
                      aria-pressed="${this.showTracking ? "true" : "false"}"
                      @click="${() => (this.showTracking = !this.showTracking)}"
                    >
                      <simple-icon-lite icon="image:grid-on"></simple-icon-lite>
                      <span>${this.t.showTracking}</span>
                    </button>
                    <button
                      type="button"
                      class="hax-ui-btn primary"
                      @click="${() => this.stop()}"
                    >
                      <simple-icon-lite icon="hax:goggles"></simple-icon-lite>
                      <span>${this.t.stop}</span>
                    </button>
                  </div>
                `
              : html`
                  <p class="about">
                    ${this.gazeOnly ? this.t.gazeAbout : this.t.startAbout}
                  </p>
                  <div class="actions">
                    ${
                      this.inline
                        ? nothing
                        : html`<button
                            type="button"
                            class="hax-ui-btn ghost"
                            @click="${this.close}"
                          >
                            <simple-icon-lite
                              icon="icons:close"
                            ></simple-icon-lite>
                            <span>${this.t.close}</span>
                          </button>`
                    }
                    <button
                      type="button"
                      class="hax-ui-btn primary"
                      @click="${this.start}"
                    >
                      <simple-icon-lite
                        icon="${this.gazeOnly ? "image:remove-red-eye" : "hax:goggles"}"
                      ></simple-icon-lite>
                      <span
                        >${this.gazeOnly ? this.t.gazeStart : this.t.start}</span
                      >
                    </button>
                  </div>
                `
        }
        <p class="status" role="status" aria-live="polite">${this._status}</p>
      </section>
    `;
  }

  static get styles() {
    return [
      super.styles,
      HaxUiAdminTokens,
      ...HaxUiAdminControls,
      ...HaxUiAdminSimpleFields,
      HaxFutureTravelerStyles,
      css`
        :host {
          /* camera chrome, like the goggles and the top bar: HAX UI dark
             in every theme, so the video sits in the same frame anywhere */
          color-scheme: dark;
          ${HaxUiDarkChromeDeclarations}
          display: block;
          position: fixed;
          inset-block-end: var(--ddd-spacing-4);
          inset-inline-start: var(--ddd-spacing-4);
          z-index: calc(var(--ddd-z-toast, 100000000) + 6);
          width: var(--future-traveler-ar-width, 340px);
          max-width: calc(100vw - 2 * var(--ddd-spacing-4));
          font-family: var(--hax-ui-admin-font-family);
          color: var(--hax-ui-text);
        }
        :host([inline]) {
          position: relative;
          inset: auto;
          z-index: auto;
          width: auto;
          max-width: 100%;
          min-width: 0;
        }
        [hidden] {
          display: none !important;
        }
        .card {
          display: flex;
          flex-direction: column;
          gap: var(--hax-ui-gap);
          padding: var(--hax-ui-gap-lg);
          border: var(--ddd-border-xs);
          border-color: var(--hax-ui-line-strong);
          border-radius: var(--ddd-radius-md);
          background-color: var(--hax-ui-surface);
          box-shadow: var(--ddd-boxShadow-md);
        }
        header {
          display: flex;
          align-items: center;
          gap: var(--hax-ui-gap);
        }
        h2 {
          margin: var(--ddd-spacing-0);
          font-size: var(--ddd-font-size-4xs);
          font-weight: var(--ddd-font-weight-bold);
        }
        .badge {
          --future-traveler-size: 32px;
          display: inline-flex;
          width: 32px;
          height: 32px;
          opacity: 0.55;
          transition: opacity var(--hax-ui-duration) var(--hax-ui-easing);
        }
        .badge[data-lit] {
          opacity: 1;
        }
        .badge svg {
          width: 100%;
          height: 100%;
        }
        .stage {
          position: relative;
          aspect-ratio: 4 / 3;
          overflow: hidden;
          border-radius: var(--ddd-radius-sm);
          background-color: var(--ddd-theme-default-coalyGray, #262626);
        }
        video {
          position: absolute;
          inset: var(--ddd-spacing-0);
          width: 100%;
          height: 100%;
          object-fit: cover;
          transform: scaleX(-1);
        }
        video[data-behind] {
          visibility: hidden;
        }
        canvas.chrome {
          display: none;
        }
        video[data-behind] ~ canvas.chrome {
          display: block;
        }
        canvas.scene,
        canvas.fx,
        canvas.chrome {
          position: absolute;
          inset: var(--ddd-spacing-0);
          width: 100%;
          height: 100%;
          pointer-events: none;
        }
        .art {
          position: absolute;
          pointer-events: none;
        }
        .art svg {
          width: 100%;
          height: 100%;
          overflow: visible;
        }
        /* his lenses are glass here: your eyes show through them */
        .art .ft-lens {
          fill-opacity: 0.35;
        }
        /* the handheld icon sits on its own screen; over a face, only him */
        .art svg[data-era="handheld"] > g > rect:first-child {
          display: none;
        }
        .controls {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(120px, 1fr));
          gap: var(--hax-ui-gap);
        }
        .actions {
          display: flex;
          flex-wrap: wrap;
          gap: var(--hax-ui-gap);
        }
        .actions .primary {
          margin-inline-start: auto;
        }
        .about,
        .status {
          margin: var(--ddd-spacing-0);
          font-size: var(--ddd-font-size-4xs);
          line-height: var(--ddd-lh-140);
        }
        .status:empty {
          display: none;
        }
        /* goggles mode with no one else showing it: rims around the page */
        .gaze-cal {
          position: fixed;
          inset: 0;
          z-index: 1;
          background: rgba(0, 30, 68, 0.88);
        }
        .gaze-target {
          position: fixed;
          width: var(--ddd-spacing-6);
          height: var(--ddd-spacing-6);
          margin: calc(-1 * var(--ddd-spacing-3)) 0 0
            calc(-1 * var(--ddd-spacing-3));
          border-radius: 50%;
          background: var(--ddd-theme-default-keystoneYellow);
          box-shadow: 0 0 0 var(--ddd-spacing-2) rgba(255, 209, 0, 0.35);
        }
        .gaze-say {
          position: fixed;
          left: 50%;
          top: 30%;
          transform: translateX(-50%);
          max-width: min(420px, calc(100vw - 32px));
          text-align: center;
          color: var(--ddd-theme-default-white);
          font-size: var(--ddd-font-size-4xs);
        }
        .gaze-ring {
          position: fixed;
          width: var(--ddd-spacing-10);
          height: var(--ddd-spacing-10);
          margin: calc(-1 * var(--ddd-spacing-5)) 0 0
            calc(-1 * var(--ddd-spacing-5));
          border-radius: 50%;
          border: var(--ddd-border-size-sm) dashed
            var(--ddd-theme-default-keystoneYellow);
          box-shadow: 0 0 0 1px var(--ddd-theme-default-nittanyNavy);
          pointer-events: none;
        }
        @media (prefers-reduced-motion: no-preference) {
          .gaze-ring {
            transition:
              left 80ms linear,
              top 80ms linear;
          }
        }
        .rims {
          position: fixed;
          inset: var(--ddd-spacing-0);
          pointer-events: none;
          border: var(--ddd-spacing-2) solid #1d5e3c;
          border-radius: var(--ddd-radius-lg);
          box-shadow:
            inset 0 0 0 2px #2fd3e0,
            inset 0 0 var(--ddd-spacing-8) rgba(47, 211, 224, 0.45);
        }
        @media (prefers-reduced-motion: no-preference) {
          .rims {
            animation: rims-on 0.4s ease-out;
          }
          @keyframes rims-on {
            from {
              opacity: 0;
              transform: scale(1.04);
            }
          }
        }
      `,
    ];
  }
}

globalThis.customElements.define(FutureTravelerAr.tag, FutureTravelerAr);
