import { fixture, expect, html } from "@open-wc/testing";

import "../lib/simple-fields-field.js";

// A row-layout field on a phone: the label wraps and the value shrinks with
// the row, so the input never runs past the field's edge
describe("simple-fields-field in a narrow row", () => {
  for (const type of ["number", "text"]) {
    it(`keeps a ${type} input inside the field at 240px`, async () => {
      const wrap = await fixture(html`
        <div style="width: 240px">
          <simple-fields-field
            type=${type}
            label="Entries to keep"
            description="Oldest entries are dropped beyond this"
            value=${type === "number" ? "2000" : "a value"}
            style="--simple-fields-input-max-width: 100%"
          ></simple-fields-field>
        </div>
      `);
      const field = wrap.querySelector("simple-fields-field");
      await field.updateComplete;
      const input = field.shadowRoot.querySelector("input");
      expect(input).to.exist;
      const host = field.getBoundingClientRect();
      const box = input.getBoundingClientRect();
      expect(box.width).to.be.greaterThan(0);
      expect(Math.round(box.right)).to.be.at.most(Math.round(host.right));
    });
  }
});
