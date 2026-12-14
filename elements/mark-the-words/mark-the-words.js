/**
 * Copyright 2021 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 *
 * @demo demo/index.html
 */
// dependencies / things imported
import { html, css, nothing } from "lit";
import "@haxtheweb/simple-toolbar/lib/simple-toolbar-button.js";
import {
  QuestionElement,
  choiceResponse,
} from "@haxtheweb/multiple-choice/lib/QuestionElement.js";

export class MarkTheWords extends QuestionElement {
  static get tag() {
    return "mark-the-words";
  }
  /**
   * xAPI statements this element sends (see scripts/generate-xapi-vocabulary.mjs)
   */
  static get xapiVocabulary() {
    return {
      tag: "mark-the-words",
      event: "user-engagement",
      verbs: ["answered"],
      objectType: "http://adlnet.gov/expapi/activities/cmi.interaction",
      interactionType: "choice",
      definition: [
        "name",
        "interactionType",
        "choices",
        "correctResponsesPattern",
      ],
      response: "ids of the words marked joined by [,]",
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
  // xAPI: marking words is sent as "choice", the closest conformant type:
  // the learner selects a subset of the passage's words. A word is picked by
  // its text (selectWord toggles the first word with that text), so each
  // distinct word, in passage order, is one choice; response = the ids of
  // the words marked.
  _xapiWords() {
    const seen = new Set();
    const words = [];
    (this.wordList || []).forEach((w) => {
      if (w && w.text && !seen.has(w.text)) {
        seen.add(w.text);
        words.push({ label: w.text, word: w });
      }
    });
    return this.xapiComponents(words);
  }
  // the pattern is only sent when it is unambiguous: every correct answer
  // (compared without case, as isCorrect does) is exactly one word
  xapiDefinition() {
    const components = this._xapiWords();
    const out = {
      choices: components.map(({ id, description }) => ({ id, description })),
    };
    const correct = Array.from(
      new Set(
        (this.displayedAnswers || [])
          .filter((a) => a && a.correct && a.label)
          .map((a) => String(a.label).toLowerCase()),
      ),
    );
    const ids = correct.map((label) =>
      components.filter((c) => c.answer.label.toLowerCase() === label),
    );
    if (correct.length && ids.every((list) => list.length === 1)) {
      const wanted = new Set(ids.map((list) => list[0].id));
      out.correctResponsesPattern = [
        choiceResponse(
          components.filter((c) => wanted.has(c.id)).map((c) => c.id),
        ),
      ];
    }
    return out;
  }
  learnerResponse() {
    return choiceResponse(
      this._xapiWords()
        .filter((c) => c.answer.word.selected)
        .map((c) => c.id),
    );
  }

  constructor() {
    super();
    this.t = {
      ...this.t,
      questionType: "Mark the words",
      selectAll: "Select all",
      markTheWordsDirections:
        "{selectAll} the words that apply. Then press {checkAnswer} to test your answers. You will get feedback indicating correctness of your answer.",
      numCorrectOutOfGuessed:
        "You have {correct} out of {total} correct ({guessed} guessed)",
      wordsSelectedFeedback: "Words selected feedback",
      wordsNotSelectedFeedback: "Words not selected feedback",
    };
    // QuestionElement's shared strings live in each question type's own namespace
    this.registerLocalization({
      context: this,
      localesPath:
        new URL("./locales/mark-the-words.en.json", import.meta.url).href +
        "/../",
    });
    this.guessDataValue = "displayedAnswers";
    this.displayedAnswers = [];
    this.wordList = [];
    this.question = "Mark the words that are correct";
    this.statement = "";
    this.numberCorrect = 0;
    this.numberGuessed = 0;
    this.isMarkTheWords = true;
  }

  getGuess() {
    return this.displayedAnswers.length > 0;
  }

  static get properties() {
    return {
      ...super.properties,
      wordList: { type: Array },
      statement: { type: String },
      missedAnswers: { type: Array },
      numberCorrect: { type: Number },
      numberGuessed: { type: Number },
    };
  }

  updated(changedProperties) {
    super.updated(changedProperties);
    // THIS NEEDS A TRAP TO ONLY REACT TO ITSELF OR ELSE THINGS THAT DON'T HAVE ANSWERS INFINITE LOOP
    if (
      this.isMarkTheWords &&
      this.shadowRoot &&
      this.statement &&
      (changedProperties.has("statement") || changedProperties.has("answers"))
    ) {
      this.rebuildWordList(this.statement);
    }
  }

  rebuildWordList(statement) {
    this.wordList = [];
    const wordList = statement.trim().split(/\s+/g);
    for (let i in wordList) {
      let answerMatch = this.displayedAnswers.find(
        (answer) =>
          answer.label &&
          wordList[i].toLowerCase() === answer.label.toLowerCase(),
      );
      this.wordList.push({
        text: wordList[i],
        selected: false,
        correct: null,
        selectedFeedback: answerMatch ? answerMatch.selectedFeedback : null,
        unselectedFeedback: answerMatch ? answerMatch.unselectedFeedback : null,
      });
    }
    this.requestUpdate();
  }

  // CSS - specific to Lit
  static get styles() {
    return [
      super.styles,
      css`
        :host {
          display: block;
        }

        button.selected,
        button.selected:focus,
        button.selected:hover {
          outline: 4px solid var(--ddd-theme-default-inventOrange);
        }
        .shell button.selected,
        .shell button.selected:focus,
        .shell button.selected:hover {
          outline: none;
          background-color: var(--ddd-status-answered-signal);
          color: var(--ddd-status-default-bg);
        }
        button:focus,
        button:hover {
          outline: 1px solid
            light-dark(
              var(--ddd-theme-default-limestoneLight),
              var(--ddd-theme-default-coalyGray)
            );
        }

        button {
          outline: none;
          border: none;
          margin: 0 4px;
          padding: 0 4px;
        }

        .text {
          margin: var(--ddd-spacing-4);
          padding: var(--ddd-surface-padding, var(--ddd-spacing-4));
          border: var(--ddd-border-sm);
          line-height: 2.2;
        }

        /* inside the compact question shell the sentence is the body */
        .shell .text {
          margin: 0;
          padding: 0;
          border: none;
        }
        /* words read as part of the sentence until chosen; beats the
           base button colours, which ignore dark mode */
        .shell .text button:not(.selected) {
          background-color: transparent;
          color: inherit;
        }
        .shell .text button {
          font: inherit;
          border-radius: var(--ddd-radius-xs);
          cursor: pointer;
        }
        .shell .text button:not(.selected):hover,
        .shell .text button:not(.selected):focus-visible {
          outline: none;
          background-color: var(--ddd-status-answered-bg);
          box-shadow: inset 0 calc(-1 * var(--ddd-border-size-sm)) 0
            var(--ddd-status-answered-signal);
        }
        @media (max-width: 600px) {
          .text {
            margin: var(--ddd-spacing-1);
            padding: var(--ddd-spacing-1);
          }
        }

        .tag-option {
          font-size: var(--ddd-font-size-s);
          height: auto;
          display: inline-block;
          font-family: var(--ddd-font-navigation);
          border-radius: var(--ddd-radius-md);
          background-color: light-dark(
            var(--ddd-theme-default-limestoneLight),
            var(--ddd-theme-default-coalyGray)
          );
          margin: 0;
          /* one-letter words ("a", "I") still give a 24px target (WCAG 2.5.8) */
          min-width: var(--ddd-spacing-6, 24px);
          text-align: center;
          box-sizing: border-box;
          cursor: pointer;
          user-select: none;
          transition: background-color var(--ddd-duration-normal, 0.3s) ease;
        }

        :host([show-answer]) .tag-option {
          cursor: unset;
          pointer-events: none;
        }

        :host(:not([show-answer])) .tag-option:hover,
        :host(:not([show-answer])) .tag-option:focus {
          background-color: light-dark(
            var(--ddd-theme-default-limestoneGray),
            var(--ddd-theme-default-slateGray)
          );
        }

        /* a focus ring that reads on light and dark surfaces; outlines also
           survive forced colors, where box-shadows and backgrounds vanish */
        /* specific enough to win over the sentence words' outline: none */
        :host(:not([show-answer])) button.tag-option.tag-option:focus-visible {
          outline: 2px solid
            light-dark(
              var(--ddd-theme-default-link, #005fa9),
              var(--ddd-theme-default-linkLight, #cce9ff)
            );
          outline-offset: 2px;
        }
      `,
    ];
  }

  selectWord(e) {
    let i = this.wordList.findIndex((word) => e.target.innerText === word.text);
    // latent guard: a click target matching no word must not throw
    if (i === -1) {
      return;
    }
    this.wordList[i].selected = !this.wordList[i].selected;
    this.requestUpdate();
  }

  isCorrect() {
    this.numberGuessed = 0;
    this.numberCorrect = 0;
    let gotRight = true;
    // dedupe correct answers so authoring the same word twice only counts once
    let uniqueCorrectAnswers = [];
    for (let j in this.displayedAnswers) {
      if (this.displayedAnswers[j].correct) {
        let label = this.displayedAnswers[j].label.toLowerCase();
        if (!uniqueCorrectAnswers.includes(label)) {
          uniqueCorrectAnswers.push(label);
        }
      }
    }

    for (let i in this.wordList) {
      if (
        this.wordList[i].selected &&
        uniqueCorrectAnswers.includes(this.wordList[i].text.toLowerCase())
      ) {
        this.wordList[i].correct = true;
        this.numberCorrect++;
      }
      // we selected something
      if (this.wordList[i].selected) {
        // it wasn't correct though
        if (!this.wordList[i].correct) {
          gotRight = false;
        }
        this.numberGuessed++;
      }
    }
    if (gotRight && this.numberCorrect !== this.numberGuessed) {
      gotRight = false;
    }
    if (this.numberCorrect !== uniqueCorrectAnswers.length) {
      gotRight = false;
    }
    return gotRight;
    // evaluate all the wordList selected vs if they are the correct answer
  }

  /**
   * Reset user answers and shuffle the board again.
   */
  resetAnswer(e) {
    if (this.isCorrect()) {
      this.wordList = [];
      this.rebuildWordList(this.statement);
    }
    super.resetAnswer(e);
  }
  // overload so we can process wordList for this
  // major thing this provides is disabling answer checking until we've made a selection
  guessCount() {
    return this.wordList.filter((word) => word.selected).length;
  }
  renderInteraction() {
    return html`<div class="text-wrap">
      <div class="text">
        ${this.wordList.map(
          (word) => html`
            <button
              ?disabled="${this.showAnswer}"
              aria-pressed="${word.selected ? "true" : "false"}"
              class="tag-option ${word.selected ? "selected" : ""} ${
                this.showAnswer && word.selected
                  ? word.correct
                    ? "correct"
                    : "incorrect"
                  : ""
              }"
              @click="${this.selectWord}"
            >
              ${word.text}
            </button>
          `,
        )}
      </div>
    </div>`;
  }

  // this manages the directions that are rendered and hard coded for the interaction
  renderDirections() {
    return html`<p>
      ${this._tParts(this.t.markTheWordsDirections, {
        selectAll: html`<strong>${this.t.selectAll}</strong>`,
        checkAnswer: html`<strong>${this.t.checkAnswer}</strong>`,
      })}
    </p>`;
  }

  // this manages the output of the feedback area
  renderFeedback() {
    return html` ${
      !this.edit
        ? html`
            ${
              this.showAnswer
                ? html` <p class="feedback">
                      ${this._tParts(this.t.numCorrectOutOfGuessed, {
                        correct: this.numberCorrect,
                        total: this.displayedAnswers.filter(
                          (answer) => answer.correct,
                        ).length,
                        guessed: this.numberGuessed,
                      })}
                    </p>
                    ${
                      this.wordList.filter((word) => word.selected).length > 0
                        ? html`
                            <h4>${this.t.wordsSelectedFeedback}</h4>
                            <dl>
                              ${this.wordList
                                .filter((word) => word.selected)
                                .map(
                                  (answer) => html`
                                    <dt
                                      class="${
                                        answer.correct ? "correct" : "incorrect"
                                      }"
                                    >
                                      ${answer.text}
                                    </dt>
                                    <dd>${answer.selectedFeedback}</dd>
                                  `,
                                )}
                            </dl>
                          `
                        : nothing
                    }
                    ${
                      this.wordList.filter(
                        (word) => !word.selected && word.unselectedFeedback,
                      ).length > 0
                        ? html`
                            <h4>${this.t.wordsNotSelectedFeedback}</h4>
                            <dl>
                              ${this.wordList
                                .filter(
                                  (word) =>
                                    !word.selected && word.unselectedFeedback,
                                )
                                .map(
                                  (answer) => html`
                                    <dd>${answer.unselectedFeedback}</dd>
                                  `,
                                )}
                            </dl>
                          `
                        : nothing
                    }
                    ${
                      this.querySelector &&
                      this.querySelector('[slot="feedbackIncorrect"]')
                        ? html`<slot
                            name="feedbackIncorrect"
                            property="oer:incorrectFeedback"
                          ></slot>`
                        : ``
                    }`
                : ``
            }
            ${
              this.showAnswer &&
              this.numberCorrect ===
                this.displayedAnswers.filter((answer) => answer.correct).length
                ? html` <p class="feedback">${this.correctText}</p>
                    ${
                      this.querySelector &&
                      this.querySelector('[slot="feedbackCorrect"]')
                        ? html`<slot
                            name="feedbackCorrect"
                            property="oer:correctFeedback"
                          ></slot>`
                        : ``
                    }`
                : ``
            }
            ${
              this.querySelector &&
              this.querySelector('[slot="hint"]') &&
              this.showAnswer &&
              this.numberCorrect !==
                this.displayedAnswers.filter((answer) => answer.correct).length
                ? html`
                    <h4>${this.t.needAHint}</h4>
                    <div>
                      <slot name="hint"></slot>
                    </div>
                  `
                : ``
            }
            ${
              this.querySelector &&
              this.querySelector('[slot="evidence"]') &&
              this.showAnswer &&
              this.numberCorrect ===
                this.displayedAnswers.filter((answer) => answer.correct).length
                ? html`
                    <h4>${this.t.evidence}</h4>
                    <div>
                      <slot name="evidence"></slot>
                    </div>
                  `
                : ``
            }
            <simple-toolbar-button
              ?disabled="${this.disabled || !this.showAnswer}"
              @click="${this.resetAnswer}"
              label="${this.t.tryAgain}"
            >
            </simple-toolbar-button>
          `
        : this.renderEditModeFeedbackAreas()
    }`;
  }

  // HAX specific callback
  // This teaches HAX how to edit and work with your web component
  static get haxProperties() {
    return new URL(`./lib/${this.tag}.haxProperties.json`, import.meta.url)
      .href;
  }
}

globalThis.customElements.define(MarkTheWords.tag, MarkTheWords);
