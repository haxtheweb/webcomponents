/**
 * Copyright 2024 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { QuestionElement } from "./QuestionElement.js";
import { html } from "lit";
import {
  fillInItem,
  fillInResponse,
  fillInText,
  XAPI_ITEM_DELIMITER,
} from "@haxtheweb/user-action/lib/xapi.js";
import {
  answerHash,
  newAnswerSalt,
  HIDDEN_ANSWER_LABEL,
} from "./answer-hash.js";

// short answers match without case, so that is the form that gets hashed
const normalizeAnswer = (value) => String(value).toLowerCase();
// an answer saved as a hash that the editor shows masked, not retyped
const isHiddenAnswer = (a) =>
  Boolean(a && a.hash && a.salt && a.label === HIDDEN_ANSWER_LABEL);
/**
 * `short-answer-question`
 * `Ask the user a question from a set of possible answers.`
 * @demo demo/index.html
 * @element short-answer-question
 */
class ShortAnswerQuestion extends QuestionElement {
  static get tag() {
    return "short-answer-question";
  }
  /**
   * xAPI statements this element sends (see scripts/generate-xapi-vocabulary.mjs)
   */
  static get xapiVocabulary() {
    return {
      tag: "short-answer-question",
      event: "user-engagement",
      verbs: ["answered"],
      objectType: "http://adlnet.gov/expapi/activities/cmi.interaction",
      interactionType: "fill-in",
      definition: ["name", "interactionType", "correctResponsesPattern"],
      response: "the text the learner typed",
      result: [
        "success",
        "completion",
        "response",
        "score",
        "extensions.attempts",
        "extensions.max-attempts",
      ],
      countsTowardCompletion: true,
      done: "answered correctly or out of attempts",
    };
  }
  // xAPI fill-in: the response is what the learner typed (that is the
  // answer, so it is not a component id). Every authored option is an
  // accepted answer, compared without case, which is what a pattern without
  // {case_matters=true} means; options holding the "[,]" delimiter can not
  // be written as one item, so they are left out of the pattern.
  xapiDefinition() {
    // hashed answers can't be read back, so they are not in the pattern
    const accepted = (this.answers || [])
      .filter((a) => !isHiddenAnswer(a))
      .map((a) => (a && typeof a.label === "string" ? a.label : ""))
      .filter((label) => label && !label.includes(XAPI_ITEM_DELIMITER));
    return accepted.length
      ? { correctResponsesPattern: accepted.map((l) => fillInItem(l)) }
      : {};
  }
  learnerResponse() {
    return typeof this.shortanswer === "string" && this.shortanswer
      ? fillInResponse([this.shortanswer])
      : "";
  }
  _canRestoreGuess() {
    return true;
  }
  restoreLearnerResponse(response) {
    if (typeof response !== "string" || !response) {
      return false;
    }
    this.shortanswer = fillInText(response);
    return true;
  }
  forgetLearnerResponse() {
    this.shortanswer = null;
  }
  constructor() {
    super();
    this.t = {
      ...this.t,
      questionType: "Short answer",
      shortAnswerDirections:
        "Type the answer you feel answers the question. When you are done, select {checkAnswer}. You will get feedback indicating correctness of your answer.",
      yourAnswer: "Your answer",
      typeYourAnswerHere: "Type your answer here..",
    };
    // QuestionElement's shared strings live in each question type's own namespace
    this.registerLocalization({
      context: this,
      localesPath:
        new URL("../locales/short-answer-question.en.json", import.meta.url)
          .href + "/../",
    });
    this.guessDataValue = "shortanswer";
    this.shortanswer = null;
    // force this to true and use can't set
    this.singleOption = true;
    this.hashedAnswers = false;
  }

  /**
   * haxProperties integration via file reference
   */
  static get haxProperties() {
    return new URL(`./${this.tag}.haxProperties.json`, import.meta.url).href;
  }

  static get properties() {
    return {
      ...super.properties,
      shortanswer: { type: String },
      /**
       * Practice only: save each answer as sha256("<salt>:<answer>") so it is
       * not in view-source (haxtheweb/issues#3501). Not for graded work.
       */
      hashedAnswers: {
        type: Boolean,
        reflect: true,
        attribute: "hashed-answers",
      },
    };
  }

  // a saved hash comes back as a masked answer the editor keeps as is
  processInput(index, inputs, answers) {
    const answer = super.processInput(index, inputs, answers);
    const input = inputs[index];
    if (input && typeof input.getAttribute === "function") {
      const hash = input.getAttribute("data-answer-hash");
      const salt = input.getAttribute("data-answer-salt");
      if (hash && salt) {
        return { ...answer, label: HIDDEN_ANSWER_LABEL, hash, salt };
      }
    }
    return answer;
  }

  /**
   * Save hashed answers in place of the plain ones. An answer the editor
   * still shows masked keeps its saved hash even with hashed mode off, so
   * the mask itself is never saved as an answer.
   */
  async haxpreProcessNodeToContent(node) {
    node = await super.haxpreProcessNodeToContent(node);
    if (!node.answers) {
      return node;
    }
    const saved = (node.answers || []).filter((a) => a);
    const inputs = Array.from(node.querySelectorAll("input:not([slot])"));
    inputs.forEach((input, i) => {
      const a = saved[i];
      if (!a) {
        return;
      }
      let hash = null;
      let salt = null;
      if (isHiddenAnswer(a)) {
        hash = a.hash;
        salt = a.salt;
      } else if (node.hashedAnswers && a.label) {
        salt = a.salt || newAnswerSalt();
        hash = answerHash(salt, normalizeAnswer(a.label));
      }
      if (hash) {
        input.removeAttribute("value");
        input.setAttribute("data-answer-hash", hash);
        input.setAttribute("data-answer-salt", salt);
      }
    });
    return node;
  }

  inactiveCase() {
    return this.shortanswer;
  }

  renderDirections() {
    return html`<p>
      ${this._tParts(this.t.shortAnswerDirections, {
        checkAnswer: html`<strong>${this.t.checkAnswer}</strong>`,
      })}
    </p>`;
  }

  renderInteraction() {
    return html`
      <simple-fields-field
        type="textarea"
        ?disabled="${this.disabled || this.showAnswer}"
        class="tag-option ${
          this.showAnswer ? (this.isCorrect() ? "correct" : "incorrect") : ""
        }"
        property="oer:answer"
        name="0"
        @keydown="${(e) => {
          // only check once an answer exists; Enter in the empty textarea
          // would otherwise evaluate a null answer and throw
          if (e.key === "Enter" && this.shortanswer) {
            this.checkAnswer(e);
          }
        }}"
        @value-changed="${this.valueUpdate}"
        .value="${this.shortanswer}"
        aria-label="${this.t.yourAnswer}"
        placeholder="${this.t.typeYourAnswerHere}"
      ></simple-fields-field>
    `;
  }

  resetAnswer(e) {
    // if we got it right, reset the whole interaction in case they want to take it again
    if (this.isCorrect()) {
      this.shortanswer = null;
    }

    super.resetAnswer(e);
    setTimeout(() => {
      this.shadowRoot.querySelector('simple-fields-field[name="0"]').focus();
      this.shadowRoot.querySelector('simple-fields-field[name="0"]').select();
    }, 0);
  }

  valueUpdate(e) {
    this.shortanswer = e.detail.value;
  }

  /**
   * Return if the current answers are correct
   */
  isCorrect() {
    // a null / empty / non-string answer can never be correct, and must not throw
    if (!this.shortanswer || typeof this.shortanswer !== "string") {
      return false;
    }
    const guess = normalizeAnswer(this.shortanswer);
    for (let i in this.displayedAnswers) {
      const a = this.displayedAnswers[i];
      if (a && a.hash && a.salt) {
        if (answerHash(a.salt, guess) === a.hash) {
          return true;
        }
      } else if (a && a.label && normalizeAnswer(a.label) === guess) {
        return true;
      }
    }
    return false;
  }
}
globalThis.customElements.define(ShortAnswerQuestion.tag, ShortAnswerQuestion);
export { ShortAnswerQuestion };
