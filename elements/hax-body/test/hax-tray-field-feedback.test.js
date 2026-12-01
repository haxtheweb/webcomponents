import { fixture, expect, html } from "@open-wc/testing";
import { HAXStore } from "../lib/hax-store.js";
import "../lib/hax-tray.js";
import "@haxtheweb/simple-fields/lib/simple-fields-field.js";

// haxtheweb/issues#3437: Configure fields show a live verdict under them
// (alt text, media titles), from whatever the application registered

describe("HAXStore field feedback", () => {
  it("asks the provider registered for a property", () => {
    HAXStore.registerFieldFeedback("ffTestProp", (value) =>
      value ? { status: "ok", label: "Looks OK", text: "fine" } : null,
    );
    const node = document.createElement("p");
    expect(HAXStore.fieldFeedback("ffTestProp", "x", node).status).to.equal(
      "ok",
    );
    expect(HAXStore.fieldFeedback("ffTestProp", "", node)).to.equal(null);
    expect(HAXStore.fieldFeedback("ffNothing", "x", node)).to.equal(null);
  });

  it("never lets a provider error reach the form", () => {
    HAXStore.registerFieldFeedback("ffThrows", () => {
      throw new Error("nope");
    });
    expect(
      HAXStore.fieldFeedback("ffThrows", "x", document.createElement("p")),
    ).to.equal(null);
  });
});

describe("hax-tray field feedback", () => {
  let tray;
  let form;
  let field;
  beforeEach(async () => {
    HAXStore.registerFieldFeedback("ffAlt", (value) =>
      value === "bad"
        ? { status: "fix", label: "Fix", text: "Needs words" }
        : { status: "ok", label: "Looks OK", text: "Reads well" },
    );
    tray = await fixture(html`<hax-tray></hax-tray>`);
    await tray.updateComplete;
    form = tray.shadowRoot.querySelector("#settingsform");
    field = document.createElement("simple-fields-field");
    field.setAttribute("name", "settings.configure.ffAlt");
    form.appendChild(field);
    await field.updateComplete;
    tray.activeNode = document.createElement("img");
  });

  const box = () =>
    field.nextElementSibling &&
    field.nextElementSibling.classList.contains("hax-field-feedback")
      ? field.nextElementSibling
      : null;

  it("shows the verdict under the field and follows the value", () => {
    field.value = "bad";
    tray._updateFieldFeedback();
    expect(box().querySelector(".hax-ui-pill").dataset.tone).to.equal("danger");
    expect(box().querySelector(".hax-ui-pill").textContent).to.equal("Fix");
    expect(box().textContent).to.contain("Needs words");
    expect(box().getAttribute("role")).to.equal("status");
    expect(field.getAttribute("data-feedback")).to.equal("fix");

    field.value = "A red barn";
    tray._updateFieldFeedback(field);
    expect(box().querySelector(".hax-ui-pill").dataset.tone).to.equal(
      "success",
    );
    expect(form.querySelectorAll(".hax-field-feedback").length).to.equal(1);
  });

  it("updates as the author types", () => {
    field.value = "bad";
    field.dispatchEvent(
      new CustomEvent("value-changed", { bubbles: true, composed: true }),
    );
    expect(box().dataset.status).to.equal("fix");
  });

  it("shows nothing for a field nobody registered", () => {
    field.setAttribute("name", "settings.configure.ffUnregistered");
    tray._updateFieldFeedback();
    expect(box()).to.equal(null);
    expect(field.hasAttribute("data-feedback")).to.equal(false);
  });

  it("draws a switch the provider offers and reports real changes only", async () => {
    const changes = [];
    let checked = false;
    HAXStore.registerFieldFeedback("ffDeco", () => ({
      status: checked ? "ok" : "check",
      label: checked ? "Looks OK" : "Check",
      text: "Empty",
      toggle: {
        label: "Decorative image",
        checked,
        onChange: (value) => {
          changes.push(value);
          checked = value;
        },
      },
    }));
    field.setAttribute("name", "settings.configure.ffDeco");
    tray._updateFieldFeedback();
    const sw = box().querySelector(
      "simple-fields-field.hax-field-feedback-toggle",
    );
    expect(sw.getAttribute("type")).to.equal("checkbox");
    expect(sw.label).to.equal("Decorative image");
    // the value it was drawn with is not a change
    sw.dispatchEvent(
      new CustomEvent("value-changed", { bubbles: true, composed: true }),
    );
    expect(changes).to.deep.equal([]);
    // its events never reach the element's settings form
    let leaked = false;
    form.addEventListener("value-changed", () => (leaked = true), {
      once: true,
    });
    sw.value = true;
    sw.dispatchEvent(
      new CustomEvent("value-changed", { bubbles: true, composed: true }),
    );
    expect(changes).to.deep.equal([true]);
    expect(leaked).to.equal(false);
    expect(box().dataset.status).to.equal("ok");
  });
});
