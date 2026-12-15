import { fixture, expect, html } from "@open-wc/testing";
import "../lib/short-answer-question.js";
import { ShortAnswerQuestion } from "../lib/short-answer-question.js";
import { render } from "lit";
import {
  answerHash,
  sha256Hex,
  HIDDEN_ANSWER_LABEL,
} from "../lib/answer-hash.js";

// directions text comes from this.t, so read what actually renders
const directionsText = (tpl) => {
  const div = document.createElement("div");
  render(tpl, div);
  return div.textContent.replace(/\s+/g, " ");
};

const flush = (ms = 60) => new Promise((r) => setTimeout(r, ms));

// seed a guess value so assertions on the bound textarea value and the
// guess flows below are deterministic from the start
const saFixture = () =>
  html`<short-answer-question question="Name a duck" .shortanswer=${"duck"}>
    <input correct value="Huey" />
    <input value="Mickey" />
  </short-answer-question>`;

describe("short-answer-question", () => {
  it("has the expected tag and forces single option", () => {
    expect(ShortAnswerQuestion.tag).to.equal("short-answer-question");
    const el = globalThis.document.createElement("short-answer-question");
    expect(el.singleOption).to.equal(true);
    expect(el.guessDataValue).to.equal("shortanswer");
    expect(el.shortanswer).to.equal(null);
  });

  it("exposes haxProperties as a file reference", () => {
    expect(
      ShortAnswerQuestion.haxProperties.endsWith(
        "short-answer-question.haxProperties.json",
      ),
    ).to.equal(true);
  });

  it("renders its own directions and a textarea interaction", async () => {
    const el = await fixture(saFixture());
    await el.updateComplete;
    expect(directionsText(el.renderDirections())).to.include("Type the answer");
    const field = el.shadowRoot.querySelector('simple-fields-field[name="0"]');
    expect(field).to.exist;
    expect(field.getAttribute("type")).to.equal("textarea");
    expect(field.getAttribute("aria-label")).to.equal("Your answer");
    // the answer text is bound into the textarea value
    expect(field.value).to.equal("duck");
  });

  it("valueUpdate records the typed answer", async () => {
    const el = await fixture(saFixture());
    await el.updateComplete;
    el.valueUpdate({ detail: { value: "Donald" } });
    await el.updateComplete;
    expect(el.shortanswer).to.equal("Donald");
  });

  it("isCorrect matches any answer label case-insensitively", async () => {
    const el = await fixture(saFixture());
    await el.updateComplete;
    el.shortanswer = "HUEY";
    expect(el.isCorrect()).to.equal(true);
    el.shortanswer = "huey";
    expect(el.isCorrect()).to.equal(true);
    // isCorrect matches ANY answer label, even an incorrect one, so use a
    // string that matches no label at all for the negative case
    el.shortanswer = "Goofy";
    expect(el.isCorrect()).to.equal(false);
    // and it also drives the interaction's correct/incorrect styling
    el.shortanswer = "Huey";
    el.showAnswer = true;
    await el.updateComplete;
    expect(
      el.shadowRoot
        .querySelector('simple-fields-field[name="0"]')
        .classList.contains("correct"),
    ).to.equal(true);
  });

  it("checks the answer through the full flow and resets afterwards", async () => {
    const el = await fixture(saFixture());
    await el.updateComplete;
    el.shortanswer = "Huey";
    el.checkAnswerCallback();
    await el.updateComplete;
    expect(el.showAnswer).to.equal(true);
    expect(el.isCorrect()).to.equal(true);
    el.resetAnswer();
    await el.updateComplete;
    await flush();
    // a correct answer resets the typed text as well as the board
    expect(el.shortanswer).to.equal(null);
    // re-seed a value so post-reset renders stay valid (see BUG note below)
    el.shortanswer = "reset-safe";
    await el.updateComplete;
    expect(el.showAnswer).to.equal(false);
  });

  it("inactiveCase reports the typed answer directly", async () => {
    const el = await fixture(saFixture());
    await el.updateComplete;
    // short-answer overrides inactiveCase to return the answer itself
    expect(el.inactiveCase()).to.equal("duck");
    el.shortanswer = "another duck";
    expect(el.inactiveCase()).to.equal("another duck");
  });

  it("isCorrect() is safe and false when shortanswer is null (was BUG: unguarded toLowerCase)", () => {
    // regression: short-answer-question.js:91-95 isCorrect() used to call
    // this.shortanswer.toLowerCase() without a null guard, so evaluating
    // correctness with an empty answer threw a TypeError. This was user
    // reachable: pressing Enter in the empty textarea fired checkAnswer
    // (the renderInteraction keydown handler had no guard) which called
    // isCorrect before anything had been typed
    const el = globalThis.document.createElement("short-answer-question");
    el.displayedAnswers = [{ label: "Huey", correct: true }];
    el.shortanswer = null;
    expect(el.isCorrect()).to.equal(false);
    el.shortanswer = "";
    expect(el.isCorrect()).to.equal(false);
  });
  it("Enter in the empty textarea does not fire the answer check (was BUG: unguarded keydown)", async () => {
    // regression: the renderInteraction keydown handler fired checkAnswer
    // on Enter regardless of whether an answer existed
    const el = await fixture(
      html`<short-answer-question question="Name a duck">
        <input correct value="Huey" />
        <input value="Mickey" />
      </short-answer-question>`,
    );
    await el.updateComplete;
    const field = el.shadowRoot.querySelector('simple-fields-field[name="0"]');
    expect(field).to.exist;
    let fired = 0;
    el.checkAnswer = () => {
      fired++;
    };
    field.dispatchEvent(
      new KeyboardEvent("keydown", {
        key: "Enter",
        bubbles: true,
        composed: true,
      }),
    );
    await el.updateComplete;
    expect(fired).to.equal(0);
    expect(el.showAnswer).to.equal(false);
    // once an answer exists Enter checks it again
    el.shortanswer = "Huey";
    field.dispatchEvent(
      new KeyboardEvent("keydown", {
        key: "Enter",
        bubbles: true,
        composed: true,
      }),
    );
    await el.updateComplete;
    expect(fired).to.equal(1);
  });

  describe("hashed answers (practice only, haxtheweb/issues#3501)", () => {
    it("sha256Hex matches the standard test vectors", () => {
      expect(sha256Hex("")).to.equal(
        "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
      );
      expect(sha256Hex("abc")).to.equal(
        "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
      );
    });

    it("saves a hash and a salt, never the answer", async () => {
      const el = await fixture(
        html`<short-answer-question
          question="Which port does SSH use?"
          hashed-answers
        >
          <input value="22" />
        </short-answer-question>`,
      );
      await el.updateComplete;
      await el.haxpreProcessNodeToContent(el);
      const input = el.querySelector("input:not([slot])");
      expect(input.hasAttribute("value")).to.equal(false);
      const salt = input.getAttribute("data-answer-salt");
      expect(salt).to.match(/^[0-9a-f]{16}$/);
      expect(input.getAttribute("data-answer-hash")).to.equal(
        answerHash(salt, "22"),
      );
      expect(el.outerHTML).to.not.include('value="22"');
    });

    it("checks a guess against the saved hash, without case", async () => {
      const salt = "0011223344556677";
      const el = await fixture(
        html`<short-answer-question question="Pick a duck">
          <input
            data-answer-salt="${salt}"
            data-answer-hash="${answerHash(salt, "huey")}"
          />
        </short-answer-question>`,
      );
      await el.updateComplete;
      expect(el.answers[0].label).to.equal(HIDDEN_ANSWER_LABEL);
      el.shortanswer = "HUEY";
      expect(el.isCorrect()).to.equal(true);
      el.shortanswer = "Dewey";
      expect(el.isCorrect()).to.equal(false);
      el.shortanswer = HIDDEN_ANSWER_LABEL;
      expect(el.isCorrect()).to.equal(false);
    });

    it("keeps a masked answer's hash on save, even with the mode off", async () => {
      const salt = "8899aabbccddeeff";
      const hash = answerHash(salt, "huey");
      const el = await fixture(
        html`<short-answer-question question="Pick a duck">
          <input data-answer-salt="${salt}" data-answer-hash="${hash}" />
        </short-answer-question>`,
      );
      await el.updateComplete;
      await el.haxpreProcessNodeToContent(el);
      const input = el.querySelector("input:not([slot])");
      expect(input.getAttribute("data-answer-hash")).to.equal(hash);
      expect(input.getAttribute("data-answer-salt")).to.equal(salt);
      expect(input.hasAttribute("value")).to.equal(false);
    });

    it("leaves hashed answers out of the xAPI pattern", async () => {
      const salt = "0011223344556677";
      const el = await fixture(
        html`<short-answer-question question="Pick a duck">
          <input value="Louie" />
          <input
            data-answer-salt="${salt}"
            data-answer-hash="${answerHash(salt, "huey")}"
          />
        </short-answer-question>`,
      );
      await el.updateComplete;
      const pattern = el.xapiDefinition().correctResponsesPattern || [];
      expect(pattern.join(" ")).to.include("Louie");
      expect(pattern.join(" ")).to.not.include(HIDDEN_ANSWER_LABEL);
    });

    it("saves plain answers when the mode is off", async () => {
      const el = await fixture(
        html`<short-answer-question question="Name a duck">
          <input value="Huey" />
        </short-answer-question>`,
      );
      await el.updateComplete;
      await el.haxpreProcessNodeToContent(el);
      const input = el.querySelector("input:not([slot])");
      expect(input.value).to.equal("Huey");
      expect(input.hasAttribute("data-answer-hash")).to.equal(false);
    });
  });
});
