import { expect } from "@open-wc/testing";
import {
  setAddedXapiVocabulary,
  xapiCheckpointTags,
  xapiSilent,
  xapiTracked,
  xapiTrackableTags,
  xapiVocabulary,
  XAPI_VOCABULARY_CHANGED,
} from "../lib/xapi-tracking.js";
import { XAPI_TRACKABLE_TAGS } from "../lib/xapi-vocabulary.js";

const QUESTION = "http://adlnet.gov/expapi/activities/cmi.interaction";
const poll = {
  tag: "fx-poll",
  verbs: ["answered"],
  objectType: QUESTION,
  result: ["completion"],
  countsTowardCompletion: true,
  done: "voted",
};

describe("xapi tracking (haxtheweb/issues#3507)", () => {
  afterEach(() => setAddedXapiVocabulary({}));

  it("is HAX's own vocabulary until something is added", () => {
    expect(xapiTrackableTags()).to.deep.equal(XAPI_TRACKABLE_TAGS);
    expect(xapiTracked("multiple-choice").verbs).to.deep.equal(["answered"]);
    expect(xapiSilent("stop-note").readingCheckpoint).to.equal(true);
    expect(xapiTracked("fx-poll")).to.equal(null);
    expect(xapiTracked("constructor")).to.equal(null);
    expect(xapiSilent("toString")).to.equal(null);
  });

  it("adds blocks from outside, and takes them away again", () => {
    let fired = 0;
    const count = () => fired++;
    globalThis.addEventListener(XAPI_VOCABULARY_CHANGED, count);
    try {
      const entries = {
        "fx-poll": poll,
        "fx-gallery": { verbs: ["interacted"], objectType: "http://x.org/a" },
        "fx-aside": { tracks: false, reason: "read", readingCheckpoint: true },
        "fx-line": { tracks: false, reason: "decoration" },
      };
      expect(setAddedXapiVocabulary(entries)).to.equal(true);
      expect(xapiTracked("fx-poll").done).to.equal("voted");
      expect(xapiTrackableTags()).to.include("fx-poll");
      expect(xapiTrackableTags()).to.not.include("fx-gallery");
      expect(xapiVocabulary()).to.have.property("fx-gallery");
      expect(xapiCheckpointTags()).to.include("fx-aside");
      expect(xapiCheckpointTags()).to.not.include("fx-line");
      expect(xapiSilent("fx-line").reason).to.equal("decoration");
      expect(setAddedXapiVocabulary(entries), "the same again").to.equal(false);
      expect(fired).to.equal(1);
      setAddedXapiVocabulary({});
      expect(xapiTracked("fx-poll")).to.equal(null);
      expect(xapiTrackableTags()).to.deep.equal(XAPI_TRACKABLE_TAGS);
      expect(fired).to.equal(2);
    } finally {
      globalThis.removeEventListener(XAPI_VOCABULARY_CHANGED, count);
    }
  });

  it("never changes what one of ours counts for, or takes a tag unsafe in a selector", () => {
    const own = xapiTracked("multiple-choice");
    setAddedXapiVocabulary({
      "multiple-choice": { ...poll, countsTowardCompletion: false },
      "stop-note": poll,
      "fx-poll, *": poll,
      p: poll,
      "fx-none": null,
      "fx-no-verbs": { objectType: QUESTION },
    });
    expect(xapiTracked("multiple-choice")).to.equal(own);
    expect(xapiTracked("stop-note")).to.equal(null);
    expect(xapiTrackableTags()).to.deep.equal(XAPI_TRACKABLE_TAGS);
    expect(setAddedXapiVocabulary("nonsense")).to.equal(false);
  });
});
