import { fixture, expect, html } from "@open-wc/testing";
import "../fill-in-the-blanks.js";
import { render } from "lit";
import { MarkTheWords } from "@haxtheweb/mark-the-words/mark-the-words.js";

// directions text comes from this.t, so read what actually renders
const directionsText = (tpl) => {
  const div = document.createElement("div");
  render(tpl, div);
  return div.textContent.replace(/\s+/g, " ");
};

describe("FillInTheBlanks test", () => {
  let element;

  beforeEach(async () => {
    element = await fixture(html`<fill-in-the-blanks></fill-in-the-blanks>`);
    await element.updateComplete;
  });

  // Basic functionality tests
  it("instantiates the element with default values", async () => {
    expect(element).to.exist;
    expect(element.tagName.toLowerCase()).to.equal("fill-in-the-blanks");
  });

  it("has correct default property values", async () => {
    expect(element.question).to.equal("Fill in the blanks");
    expect(element.statement).to.equal("");
    expect(element.wordList).to.deep.equal([]);
    expect(element.answers).to.deep.equal([]);
    expect(element.numberCorrect).to.equal(0);
    expect(element.numberGuessed).to.equal(0);
    expect(element.isMarkTheWords).to.equal(false);
  });

  it("extends MarkTheWords correctly", async () => {
    expect(element.constructor).to.equal(
      globalThis.customElements.get("fill-in-the-blanks"),
    );
    expect(Object.getPrototypeOf(element.constructor)).to.equal(MarkTheWords);
  });

  // Accessibility tests
  it("passes the a11y audit with default state", async () => {
    await expect(element).shadowDom.to.be.accessible();
  });

  it("passes the a11y audit with statement content", async () => {
    element.statement = "The [cat] is on the [mat].";
    await element.updateComplete;
    await expect(element).shadowDom.to.be.accessible();
  });

  it("passes the a11y audit when showing answers", async () => {
    element.statement = "The [cat] is on the [mat].";
    element.showAnswer = true;
    await element.updateComplete;
    await expect(element).shadowDom.to.be.accessible();
  });

  // Property validation and reflection tests
  it("reflects question property to attribute", async () => {
    const testQuestion = "Fill in these blanks please";
    element.question = testQuestion;
    await element.updateComplete;

    expect(element.getAttribute("question")).to.equal(testQuestion);
  });

  it("reflects statement property to attribute", async () => {
    const testStatement = "The [quick] brown fox jumps over the [lazy] dog.";
    element.statement = testStatement;
    await element.updateComplete;

    expect(element.getAttribute("statement")).to.equal(testStatement);
  });

  it("updates properties when attributes change", async () => {
    element.setAttribute("question", "New question");
    element.setAttribute("statement", "Test [answer] here.");
    await element.updateComplete;

    expect(element.question).to.equal("New question");
    expect(element.statement).to.equal("Test [answer] here.");
  });

  // Statement parsing and answer extraction tests
  it("parses simple bracketed answers correctly", async () => {
    element.statement = "The [cat] is on the [mat].";
    await element.updateComplete;

    expect(element.answers).to.have.length(2);
    expect(element.answers[0].answer).to.equal("cat");
    expect(element.answers[1].answer).to.equal("mat");
    expect(element.wordList).to.have.length(6); // "The", "[cat]", "is", "on", "the", "[mat]."
  });

  it("parses synonym answers with tilde separator", async () => {
    element.statement = "Programming is [good~great~awesome].";
    await element.updateComplete;

    expect(element.answers).to.have.length(1);
    expect(element.answers[0].answer).to.deep.equal([
      "good",
      "great",
      "awesome",
    ]);
    expect(element.answers[0].text).to.equal("[good~great~awesome]");
  });

  it("parses multiple choice answers with pipe separator", async () => {
    element.statement = "The color is [red|blue|green|yellow].";
    await element.updateComplete;

    expect(element.answers).to.have.length(1);
    expect(element.answers[0].answer).to.equal("red"); // First option is correct
    expect(element.answers[0].possible).to.include("red");
    expect(element.answers[0].possible).to.include("blue");
    expect(element.answers[0].possible).to.include("green");
    expect(element.answers[0].possible).to.include("yellow");
    expect(element.answers[0].possible).to.have.length(4);
  });

  it("handles mixed answer types in same statement", async () => {
    element.statement =
      "HAX is [good~great] at creating [content|videos|games].";
    await element.updateComplete;

    expect(element.answers).to.have.length(2);
    expect(element.answers[0].answer).to.deep.equal(["good", "great"]);
    expect(element.answers[1].answer).to.equal("content");
    expect(element.answers[1].possible).to.include("content");
    expect(element.answers[1].possible).to.include("videos");
    expect(element.answers[1].possible).to.include("games");
  });

  it("handles complex statements with punctuation", async () => {
    element.statement = "Hello, the [world] is [beautiful~amazing]!";
    await element.updateComplete;

    expect(element.answers).to.have.length(2);
    expect(element.answers[0].answer).to.equal("world");
    expect(element.answers[1].answer).to.deep.equal(["beautiful", "amazing"]);
    expect(element.wordList).to.have.length(5); // "Hello,", "the", "[world]", "is", "[beautiful~amazing]!"
  });

  // User interaction and rendering tests
  it("renders text input fields for single answers", async () => {
    element.statement = "The [cat] is sleeping.";
    await element.updateComplete;

    const textFields =
      element.shadowRoot.querySelectorAll('input[type="text"]');
    expect(textFields).to.have.length(1);
    expect(textFields[0].getAttribute("data-answer-index")).to.equal("0");
  });

  it("renders select fields for multiple choice answers", async () => {
    element.statement = "Choose [red|blue|green].";
    await element.updateComplete;

    const selectFields = element.shadowRoot.querySelectorAll("select");
    expect(selectFields).to.have.length(1);
    expect(selectFields[0].getAttribute("data-answer-index")).to.equal("0");
  });

  it("renders mixed input types correctly", async () => {
    element.statement = "The [cat] likes [fish|meat|vegetables].";
    await element.updateComplete;

    const textFields =
      element.shadowRoot.querySelectorAll('input[type="text"]');
    const selectFields = element.shadowRoot.querySelectorAll("select");

    expect(textFields).to.have.length(1);
    expect(selectFields).to.have.length(1);
  });

  it("shows correct number of options in select dropdown", async () => {
    element.statement = "Pick [option1|option2|option3|option4].";
    await element.updateComplete;

    const selectField = element.shadowRoot.querySelector("select");
    expect(selectField.options).to.have.length(5); // Empty option + 4 choices
    expect(selectField.options[0].text).to.equal("");
    expect(selectField.options[0].value).to.equal("");
  });

  // Answer validation tests
  it("validates correct single answers", async () => {
    element.statement = "The [cat] is on the [mat].";
    await element.updateComplete;

    // Simulate user input
    const textFields =
      element.shadowRoot.querySelectorAll('input[type="text"]');
    textFields[0].value = "cat";
    textFields[1].value = "mat";

    expect(element.isCorrect()).to.be.true;
    expect(element.numberCorrect).to.equal(2);
    expect(element.numberGuessed).to.equal(2);
  });

  it("validates correct synonym answers", async () => {
    element.statement = "Programming is [good~great~awesome].";
    await element.updateComplete;

    const textField = element.shadowRoot.querySelector('input[type="text"]');
    textField.value = "great";

    expect(element.isCorrect()).to.be.true;
    expect(element.numberCorrect).to.equal(1);
  });

  it("validates incorrect answers", async () => {
    element.statement = "The [cat] is on the [mat].";
    await element.updateComplete;

    const textFields =
      element.shadowRoot.querySelectorAll('input[type="text"]');
    textFields[0].value = "dog";
    textFields[1].value = "floor";

    expect(element.isCorrect()).to.be.false;
    expect(element.numberCorrect).to.equal(0);
    expect(element.numberGuessed).to.equal(2);
  });

  it("handles partial correct answers", async () => {
    element.statement = "The [cat] is on the [mat].";
    await element.updateComplete;

    const textFields =
      element.shadowRoot.querySelectorAll('input[type="text"]');
    textFields[0].value = "cat";
    textFields[1].value = "floor";

    expect(element.isCorrect()).to.be.false;
    expect(element.numberCorrect).to.equal(1);
    expect(element.numberGuessed).to.equal(2);
  });

  it("ignores case sensitivity", async () => {
    element.statement = "The [Cat] is sleeping.";
    await element.updateComplete;

    const textField = element.shadowRoot.querySelector('input[type="text"]');
    textField.value = "cat";

    expect(element.isCorrect()).to.be.true;
    expect(element.numberCorrect).to.equal(1);
  });

  it("trims whitespace from user answers", async () => {
    element.statement = "The [cat] is sleeping.";
    await element.updateComplete;

    const textField = element.shadowRoot.querySelector('input[type="text"]');
    textField.value = "  cat  ";

    expect(element.isCorrect()).to.be.true;
    expect(element.numberCorrect).to.equal(1);
  });

  it("counts guesses only for non-empty answers", async () => {
    element.statement = "The [cat] is on the [mat].";
    await element.updateComplete;

    const textFields =
      element.shadowRoot.querySelectorAll('input[type="text"]');
    textFields[0].value = "cat";
    textFields[1].value = "";

    expect(element.guessCount()).to.equal(1);
  });

  // Reset functionality tests
  it("resets user answers correctly", async () => {
    element.statement = "The [cat] is on the [mat].";
    await element.updateComplete;

    // Fill in answers
    const textFields =
      element.shadowRoot.querySelectorAll('input[type="text"]');
    textFields[0].value = "cat";
    textFields[1].value = "mat";

    // Mark as correct first
    expect(element.isCorrect()).to.be.true;

    // Reset
    element.resetAnswer();
    await element.updateComplete;

    // Check fields are cleared
    const resetFields =
      element.shadowRoot.querySelectorAll('input[type="text"]');
    resetFields.forEach((field) => {
      expect(field.value).to.equal("");
    });

    // Check answer states are reset
    element.answers.forEach((answer) => {
      expect(answer.userGuessCorrect).to.be.false;
    });
  });

  it("resets select field indices", async () => {
    element.statement = "Choose [red|blue|green].";
    await element.updateComplete;

    const selectField = element.shadowRoot.querySelector("select");
    selectField.value = "red";

    expect(element.isCorrect()).to.be.true;

    element.resetAnswer();
    await element.updateComplete;

    const resetSelectField = element.shadowRoot.querySelector("select");
    if (resetSelectField.selectedIndex !== undefined) {
      expect(resetSelectField.selectedIndex).to.equal(0);
    }
  });

  // Visual feedback tests
  it("applies correct styling when showing answers", async () => {
    element.statement = "The [cat] is on the [mat].";
    await element.updateComplete;

    const textFields =
      element.shadowRoot.querySelectorAll('input[type="text"]');
    textFields[0].value = "cat";
    textFields[1].value = "wrong";

    element.isCorrect(); // This sets userGuessCorrect flags
    element.showAnswer = true;
    await element.updateComplete;

    const updatedFields =
      element.shadowRoot.querySelectorAll('input[type="text"]');
    expect(updatedFields[0].classList.contains("correct")).to.be.true;
    expect(updatedFields[1].classList.contains("incorrect")).to.be.true;
  });

  it("disables fields when showing answers", async () => {
    element.statement = "The [cat] is sleeping.";
    element.showAnswer = true;
    await element.updateComplete;

    const textField = element.shadowRoot.querySelector('input[type="text"]');
    expect(textField.hasAttribute("disabled")).to.be.true;
  });

  // Directions rendering test
  it("renders custom directions for fill-in-the-blanks", async () => {
    const directions = element.renderDirections();
    // text spans multiple template chunks around the checkAnswer binding
    const directionsString = directionsText(directions);

    expect(directionsString).to.include("Read the sentance");
    expect(directionsString).to.include("type or select the answer");
    expect(directionsString).to.include("press");
    expect(directionsString).to.include("to test your answers");
  });

  // HAX integration tests
  it("has proper HAX properties configuration", async () => {
    expect(element.constructor.haxProperties).to.exist;
    expect(element.constructor.haxProperties).to.include("haxProperties.json");
  });

  it("supports HAX demoSchema configuration", async () => {
    // This test verifies the structure matches what's in haxProperties.json
    expect(element.constructor.tag).to.equal("fill-in-the-blanks");
  });

  // Edge cases and error handling
  it("handles empty statements gracefully", async () => {
    element.statement = "";
    await element.updateComplete;

    expect(element.answers).to.deep.equal([]);
    expect(element.wordList).to.deep.equal([]);
    expect(() => element.isCorrect()).to.not.throw;
  });

  it("handles statements without brackets", async () => {
    element.statement = "This is a normal sentence.";
    await element.updateComplete;

    expect(element.answers).to.have.length(0);
    expect(element.wordList).to.have.length(5);
    expect(element.isCorrect()).to.be.true; // No answers to check
  });

  it("handles malformed bracket syntax", async () => {
    element.statement = "This has [unclosed bracket and closed] but wrong [.";
    await element.updateComplete;

    // the bracket that closes is one blank, whatever its words; the
    // trailing "[" never closes, so it stays text (haxtheweb/issues#3492)
    expect(element.answers).to.have.length(1);
    expect(element.answers[0].answer).to.equal("unclosed bracket and closed");
  });

  it("handles consecutive brackets", async () => {
    element.statement = "First [answer] then [another] immediately.";
    await element.updateComplete;

    expect(element.answers).to.have.length(2);
    expect(element.answers[0].answer).to.equal("answer");
    expect(element.answers[1].answer).to.equal("another");
  });

  it("handles bracket with no content", async () => {
    element.statement = "Empty [] brackets here.";
    await element.updateComplete;

    expect(element.answers).to.have.length(1);
    expect(element.answers[0].answer).to.equal("");
  });

  it("shuffles multiple choice options", async () => {
    // Test that shuffling function exists and works
    const originalArray = ["a", "b", "c", "d"];
    const testArray = [...originalArray];

    element.shuffleArray(testArray);

    // Array should have same elements but potentially different order
    expect(testArray).to.have.length(originalArray.length);
    expect(testArray).to.include.members(originalArray);
  });

  it("handles rapid statement changes", async () => {
    const statements = [
      "First [test] here.",
      "Second [example] statement.",
      "Third [answer] version.",
    ];

    for (const statement of statements) {
      element.statement = statement;
      await element.updateComplete;
    }

    expect(element.answers).to.have.length(1);
    expect(element.answers[0].answer).to.equal("answer");
  });

  // Performance and lifecycle tests
  it("only rebuilds word list when statement changes", async () => {
    element.statement = "The [cat] is here.";
    await element.updateComplete;

    const originalWordList = element.wordList;
    const originalAnswers = element.answers;

    // Change a different property
    element.question = "New question";
    await element.updateComplete;

    expect(element.wordList).to.deep.equal(originalWordList);
    expect(element.answers).to.deep.equal(originalAnswers);
  });

  it("updates correctly when statement is modified", async () => {
    element.statement = "Original [answer].";
    await element.updateComplete;

    expect(element.answers).to.have.length(1);
    expect(element.answers[0].answer).to.equal("answer");

    element.statement = "Modified [different] text.";
    await element.updateComplete;

    expect(element.answers).to.have.length(1);
    expect(element.answers[0].answer).to.equal("different");
  });

  // Regression: slotted feedback children must not wipe statement-derived
  // answers (base QuestionElement scans light dom for <input> answers on
  // first paint and would reset answers to [])
  it("renders fields with attribute statement and slotted feedback children", async () => {
    const wrapper = document.createElement("div");
    document.body.appendChild(wrapper);
    wrapper.innerHTML = `<fill-in-the-blanks statement="People tend to put [milk~milky] on their cereal though it's not always the case. Some people do not eat a [traditional] breakfast because they are [weird|funny|young] .">
      <div slot="feedbackIncorrect"><p>Try again</p></div>
      <div slot="feedbackCorrect"><p>Correct</p></div>
      <div slot="hint">Think about breakfast.</div>
    </fill-in-the-blanks>`;
    const element = wrapper.querySelector("fill-in-the-blanks");
    await element.updateComplete;

    expect(element.answers).to.have.length(3);
    expect(
      element.shadowRoot.querySelectorAll("[data-answer-index]").length,
    ).to.equal(3);
    wrapper.remove();
  });

  // Integration test using HAX demo schema
  it("works with HAX demoSchema example", async () => {
    element.question = "Complete this sentence";
    element.statement =
      "[hax] is really [good~great] at authoring [content|kittens|kites|moons] which is nice..";
    await element.updateComplete;

    expect(element.answers).to.have.length(3);
    expect(element.answers[0].answer).to.equal("hax");
    expect(element.answers[1].answer).to.deep.equal(["good", "great"]);
    expect(element.answers[2].answer).to.equal("content");
    expect(element.answers[2].possible).to.include.members([
      "content",
      "kittens",
      "kites",
      "moons",
    ]);

    // Should render one text field and two other fields (one text for synonyms, one select for multiple choice)
    const allFields = element.shadowRoot.querySelectorAll(
      "[data-answer-index]",
    );
    expect(allFields).to.have.length(3);
  });
});

describe("FillInTheBlanks gap coverage", () => {
  let element;

  beforeEach(async () => {
    element = await fixture(html`<fill-in-the-blanks></fill-in-the-blanks>`);
    await element.updateComplete;
  });

  it("applies correct/incorrect classes to select blanks when showing answers", async () => {
    element.statement = "Choose [red|blue|green].";
    await element.updateComplete;

    // the status comes from grading what is selected
    let selectField = element.shadowRoot.querySelector("select");
    selectField.value = "red";
    element.showAnswer = true;
    await element.updateComplete;

    selectField = element.shadowRoot.querySelector("select");
    expect(selectField.classList.contains("correct")).to.be.true;

    selectField.value = "blue";
    element.requestUpdate();
    await element.updateComplete;

    selectField = element.shadowRoot.querySelector("select");
    expect(selectField.classList.contains("incorrect")).to.be.true;
  });

  it("renders a blank as plain text when no matching answer exists", async () => {
    element.statement = "The [cat] sat.";
    await element.updateComplete;
    expect(
      element.shadowRoot.querySelectorAll("[data-answer-index]").length,
    ).to.equal(1);

    // simulate a data mismatch: wordList still has the blank token but
    // the answers array no longer carries a matching record
    element.answers = [];
    await element.updateComplete;

    expect(
      element.shadowRoot.querySelectorAll("[data-answer-index]").length,
    ).to.equal(0);
    const text = element.shadowRoot.querySelector(".text");
    expect(text.textContent).to.include("[cat]");
  });
});

describe("fill-in-the-blanks scoring (issues#3206)", () => {
  it("gives blanks with the same options their own fields", async () => {
    const el = await fixture(
      html`<fill-in-the-blanks
        statement="Music is [sung|played] by [voices|strings] and [sung|played] in [voices|strings]."
      ></fill-in-the-blanks>`,
    );
    await el.updateComplete;
    const fields = Array.from(
      el.shadowRoot.querySelectorAll("[data-answer-index]"),
    );
    expect(fields.length).to.equal(4);
    expect(
      fields.map((f) => f.getAttribute("data-answer-index")),
    ).to.deep.equal(["0", "1", "2", "3"]);
    fields[0].value = "sung";
    fields[1].value = "voices";
    fields[2].value = "sung";
    fields[3].value = "voices";
    expect(el.isCorrect()).to.be.true;
    expect(el.numberCorrect).to.equal(4);
    expect(el.numberGuessed).to.equal(4);
  });

  it("gives repeated text blanks their own fields", async () => {
    const el = await fixture(
      html`<fill-in-the-blanks
        statement="A [cat] sat by a [cat] and a [dog]."
      ></fill-in-the-blanks>`,
    );
    await el.updateComplete;
    const fields = el.shadowRoot.querySelectorAll('input[type="text"]');
    expect(fields.length).to.equal(3);
    fields[0].value = "cat";
    fields[1].value = "cat";
    fields[2].value = "dog";
    expect(el.isCorrect()).to.be.true;
    expect(el.numberCorrect).to.equal(3);
  });

  it("marks a blank wrong again after it is changed to a wrong answer", async () => {
    const el = await fixture(
      html`<fill-in-the-blanks
        statement="The [cat] is on the [mat]."
      ></fill-in-the-blanks>`,
    );
    await el.updateComplete;
    const fields = el.shadowRoot.querySelectorAll('input[type="text"]');
    fields[0].value = "cat";
    fields[1].value = "floor";
    expect(el.isCorrect()).to.be.false;
    expect(el.answers[0].userGuessCorrect).to.be.true;
    // the learner changes the right answer to a wrong one and checks again
    fields[0].value = "dog";
    fields[1].value = "mat";
    expect(el.isCorrect()).to.be.false;
    expect(el.numberCorrect).to.equal(1);
    expect(el.answers[0].userGuessCorrect).to.be.false;
    expect(el.answers[1].userGuessCorrect).to.be.true;
    // what is shown green matches the count
    el.showAnswer = true;
    await el.updateComplete;
    expect(el.shadowRoot.querySelectorAll(".blank.correct").length).to.equal(
      el.numberCorrect,
    );
  });

  it("counts a synonym blank once even when synonyms repeat", async () => {
    const el = await fixture(
      html`<fill-in-the-blanks
        statement="It is [big~Big~large]."
      ></fill-in-the-blanks>`,
    );
    await el.updateComplete;
    el.shadowRoot.querySelector('input[type="text"]').value = "big";
    expect(el.isCorrect()).to.be.true;
    expect(el.numberCorrect).to.equal(1);
  });
});

describe("fill-in-the-blanks multi-word blanks (issues#3492)", () => {
  it("keeps a multi-word answer in one blank", async () => {
    const el = await fixture(
      html`<fill-in-the-blanks
        statement="The sky is [light blue] today."
      ></fill-in-the-blanks>`,
    );
    await el.updateComplete;
    expect(el.answers).to.have.length(1);
    expect(el.answers[0].answer).to.equal("light blue");
    const fields = el.shadowRoot.querySelectorAll("[data-answer-index]");
    expect(fields.length).to.equal(1);
    expect(el.shadowRoot.querySelector(".text").textContent).to.not.contain(
      "blue]",
    );
    fields[0].value = "Light Blue ";
    expect(el.isCorrect()).to.be.true;
  });

  it("accepts multi-word synonyms", async () => {
    const el = await fixture(
      html`<fill-in-the-blanks
        statement="DNA is kept in [the nucleus ~ nucleus~cell nucleus]."
      ></fill-in-the-blanks>`,
    );
    await el.updateComplete;
    expect(el.answers).to.have.length(1);
    expect(el.answers[0].answer).to.deep.equal([
      "the nucleus",
      "nucleus",
      "cell nucleus",
    ]);
    const input = el.shadowRoot.querySelector('input[type="text"]');
    input.value = "cell nucleus";
    expect(el.isCorrect()).to.be.true;
    input.value = "cell";
    expect(el.isCorrect()).to.be.false;
  });

  it("offers multi-word drop-down options", async () => {
    const el = await fixture(
      html`<fill-in-the-blanks
        statement="Pick the [right answer|wrong one|another wrong one], then [go]."
      ></fill-in-the-blanks>`,
    );
    await el.updateComplete;
    expect(el.answers).to.have.length(2);
    expect(el.answers[0].answer).to.equal("right answer");
    expect([...el.answers[0].possible].sort()).to.deep.equal([
      "another wrong one",
      "right answer",
      "wrong one",
    ]);
    const select = el.shadowRoot.querySelector("select");
    const values = [...select.options].map((o) => o.value).filter(Boolean);
    expect(values.sort()).to.deep.equal([
      "another wrong one",
      "right answer",
      "wrong one",
    ]);
    select.value = "right answer";
    el.shadowRoot.querySelector('input[type="text"]').value = "go";
    expect(el.isCorrect()).to.be.true;
  });

  it("treats non-breaking spaces inside a blank as spaces", async () => {
    const el = await fixture(html`<fill-in-the-blanks></fill-in-the-blanks>`);
    el.statement = "It is [light\u00a0blue].";
    await el.updateComplete;
    expect(el.answers).to.have.length(1);
    expect(el.answers[0].answer).to.equal("light blue");
  });

  it("parses single-word blanks the same as before", async () => {
    const el = await fixture(
      html`<fill-in-the-blanks
        statement="[hax] is really [good~great] at authoring [content|kittens|kites|moons] which is nice.."
      ></fill-in-the-blanks>`,
    );
    await el.updateComplete;
    expect(el.wordList.map((w) => w.text)).to.deep.equal([
      "[hax]",
      "is",
      "really",
      "[good~great]",
      "at",
      "authoring",
      "[content|kittens|kites|moons]",
      "which",
      "is",
      "nice..",
    ]);
    expect(el.answers.map((a) => a.answer)).to.deep.equal([
      "hax",
      ["good", "great"],
      "content",
    ]);
  });

  it("sends multi-word answers in the xAPI pattern", async () => {
    const el = await fixture(
      html`<fill-in-the-blanks
        statement="It is [light blue~sky blue]."
      ></fill-in-the-blanks>`,
    );
    await el.updateComplete;
    expect(el.xapiDefinition().correctResponsesPattern).to.deep.equal([
      "light blue",
      "sky blue",
    ]);
  });
});
