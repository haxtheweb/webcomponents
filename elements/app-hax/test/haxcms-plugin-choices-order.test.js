import { expect, fixture, html } from "@open-wc/testing";
import "@haxtheweb/simple-fields/lib/simple-fields-field.js";
import { choicesAsWritten } from "../lib/v2/admin/haxcms-system-plugin-page.js";

// A plugin's select lists its choices in the order the plugin wrote them
// (haxtheweb/issues#3593 W5): the Log plugin's levels run from least to most
// severe, not by the alphabet.
describe("plugin settings: a select's choices keep their order", () => {
  const LEVELS = { info: "Info", warn: "Warnings", error: "Errors" };

  it("turns the plugin's map into a list, in the order written", () => {
    expect(choicesAsWritten(LEVELS)).to.deep.equal([
      { value: "info", text: "Info" },
      { value: "warn", text: "Warnings" },
      { value: "error", text: "Errors" },
    ]);
    expect(choicesAsWritten(undefined)).to.deep.equal([]);
    expect(choicesAsWritten(null)).to.deep.equal([]);
    expect(choicesAsWritten("nope")).to.deep.equal([]);
  });

  it("the field shows them that way, and the map alone would not", async () => {
    const shown = async (el) => {
      await el.updateComplete;
      return el.sortedOptions.map((option) => option.text);
    };
    const listed = await fixture(
      html`<simple-fields-field
        type="select"
        label="Lowest level kept"
        .itemsList="${choicesAsWritten(LEVELS)}"
      ></simple-fields-field>`,
    );
    expect(await shown(listed)).to.deep.equal(["Info", "Warnings", "Errors"]);
    const mapped = await fixture(
      html`<simple-fields-field
        type="select"
        label="Lowest level kept"
        .options="${LEVELS}"
      ></simple-fields-field>`,
    );
    expect(await shown(mapped)).to.deep.equal(["Errors", "Info", "Warnings"]);
  });
});
