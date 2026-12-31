import { fixture, expect, html } from "@open-wc/testing";
import { LitElement, css } from "lit";
import * as DDDModule from "../d-d-d.js";
import { DDDTableStyles } from "../lib/DDDTable.js";

class DDDTableTester extends LitElement {
  static get properties() {
    return { mods: { type: String } };
  }
  static get styles() {
    return [DDDTableStyles];
  }
  render() {
    return html`<table class="ddd-table ${this.mods || ""}">
      <caption>
        Sales
      </caption>
      <thead>
        <tr>
          <th scope="col">Region</th>
          <th scope="col" class="num">Total</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <th scope="row">North</th>
          <td class="num">1,200</td>
        </tr>
        <tr>
          <th scope="row">South</th>
          <td data-numeric>$3.50</td>
        </tr>
        <tr>
          <th scope="row">West</th>
          <td>n/a</td>
        </tr>
      </tbody>
    </table>`;
  }
}
globalThis.customElements.define("ddd-table-tester", DDDTableTester);

// the DDD reset that DDDSuper shadow roots carry sizes table parts with the
// body font size and forces border-color: inherit !important on them
class DDDTableResetTester extends DDDTableTester {
  static get styles() {
    return [
      css`
        thead,
        tbody,
        tfoot,
        tr,
        td,
        th {
          border-color: inherit !important;
          font-size: 30px;
        }
      `,
      DDDTableStyles,
    ];
  }
}
globalThis.customElements.define("ddd-table-reset-tester", DDDTableResetTester);

// the DDD colour tokens come from DDDStyles on a real page; give the
// fixture its own so the light-dark() values compute
const tokens =
  "--ddd-theme-default-limestoneMaxLight: rgb(242, 242, 244); --ddd-theme-default-coalyGray: rgb(38, 38, 38); --ddd-theme-default-nittanyNavy: rgb(0, 30, 68); --ddd-theme-default-white: rgb(255, 255, 255); --ddd-theme-default-limestoneLight: rgb(228, 229, 231); --ddd-theme-default-slateGray: rgb(49, 77, 100); --ddd-theme-default-slateMaxLight: rgb(238, 243, 247); --ddd-theme-default-limestoneGray: rgb(162, 170, 173); --ddd-font-size-4xs: 16px; --ddd-spacing-1: 4px; --ddd-spacing-2: 8px; --ddd-spacing-3: 12px;";

const q = (el, sel) => el.shadowRoot.querySelector(sel);
const cs = (el, sel) => getComputedStyle(q(el, sel));

describe("DDDTable", () => {
  it("is a standalone module that adds nothing to the d-d-d exports", () => {
    expect(DDDModule.DDDTableStyles).to.equal(undefined);
    expect(DDDTableStyles.cssText).to.contain(".ddd-table");
  });

  it("tints the header row and divides body rows", async () => {
    const el = await fixture(
      html`<ddd-table-tester
        style="color-scheme: light; ${tokens}"
      ></ddd-table-tester>`,
    );
    const head = cs(el, "thead th");
    // a 6% tint of the text token, so it shows under every design system
    expect(head.backgroundColor).to.contain("0.06");
    expect(head.color).to.equal("rgb(0, 30, 68)");
    expect(head.borderBottomWidth).to.equal("2px");
    expect(head.borderBottomColor).to.equal("rgb(162, 170, 173)");
    expect(Number(head.fontWeight)).to.be.at.least(700);
    const cell = cs(el, "tbody tr:first-child td");
    expect(cell.borderBottomWidth).to.equal("1px");
    expect(cell.borderBottomColor).to.equal("rgb(228, 229, 231)");
    expect(cell.borderLeftStyle).to.equal("none");
    expect(cell.paddingTop).to.equal("8px");
    expect(cell.paddingLeft).to.equal("12px");
    // no divider under the last row: the frame closes the table
    expect(cs(el, "tbody tr:last-child td").borderBottomStyle).to.equal("none");
  });

  it("switches the header and dividers for dark mode", async () => {
    const el = await fixture(
      html`<ddd-table-tester
        style="color-scheme: dark; ${tokens}"
      ></ddd-table-tester>`,
    );
    const head = cs(el, "thead th");
    expect(head.backgroundColor).to.equal("rgb(49, 77, 100)");
    expect(head.color).to.equal("rgb(255, 255, 255)");
    expect(cs(el, "tbody tr:first-child td").borderBottomColor).to.equal(
      "rgb(49, 77, 100)",
    );
  });

  it("right-aligns numeric cells with tabular digits", async () => {
    const el = await fixture(
      html`<ddd-table-tester style="${tokens}"></ddd-table-tester>`,
    );
    ["td.num", "td[data-numeric]", "th.num"].forEach((sel) => {
      const s = cs(el, sel);
      expect(s.textAlign, sel).to.equal("end");
      expect(s.fontVariantNumeric, sel).to.equal("tabular-nums");
    });
    expect(cs(el, "tbody tr:last-child td").textAlign).to.equal("start");
  });

  it("stripes, borders and condenses through class modifiers", async () => {
    const el = await fixture(
      html`<ddd-table-tester
        mods="striped bordered condensed"
        style="color-scheme: light; ${tokens}"
      ></ddd-table-tester>`,
    );
    expect(cs(el, "tbody tr:nth-child(2) td").backgroundColor).to.contain(
      "0.04",
    );
    expect(cs(el, "tbody tr:nth-child(1) td").backgroundColor).to.equal(
      "rgba(0, 0, 0, 0)",
    );
    const cell = cs(el, "tbody tr:first-child td");
    expect(cell.borderLeftStyle).to.equal("solid");
    expect(cell.borderLeftWidth).to.equal("1px");
    expect(cell.paddingTop).to.equal("4px");
    expect(cell.paddingLeft).to.equal("8px");
  });

  it("accepts the same modifiers as attributes", async () => {
    const el = await fixture(
      html`<ddd-table-tester style="${tokens}"></ddd-table-tester>`,
    );
    const table = q(el, "table");
    table.setAttribute("striped", "");
    table.setAttribute("bordered", "");
    expect(cs(el, "tbody tr:nth-child(2) td").backgroundColor).to.not.equal(
      "rgba(0, 0, 0, 0)",
    );
    expect(cs(el, "tbody tr:first-child td").borderLeftStyle).to.equal("solid");
  });

  it("gives a column of row headers a stronger divider", async () => {
    const el = await fixture(
      html`<ddd-table-tester
        style="color-scheme: light; ${tokens}"
      ></ddd-table-tester>`,
    );
    const th = cs(el, "tbody tr:first-child th");
    expect(th.borderRightWidth).to.equal("2px");
    expect(th.borderRightColor).to.equal("rgb(228, 229, 231)");
  });

  it("pads the outer cells with --ddd-table-edge-padding", async () => {
    const el = await fixture(
      html`<ddd-table-tester
        style="${tokens} --ddd-table-edge-padding: 24px"
      ></ddd-table-tester>`,
    );
    expect(cs(el, "tbody tr:first-child th").paddingLeft).to.equal("24px");
    expect(cs(el, "tbody tr:first-child td").paddingRight).to.equal("24px");
    // inner edges keep the cell padding
    expect(cs(el, "tbody tr:first-child td").paddingLeft).to.equal("12px");
    el.mods = "bordered";
    await el.updateComplete;
    expect(cs(el, "tbody tr:first-child th").paddingLeft).to.equal("12px");
  });

  it("keeps its size and line colours under the DDD reset", async () => {
    const el = await fixture(
      html`<ddd-table-reset-tester
        style="color-scheme: light; ${tokens}"
      ></ddd-table-reset-tester>`,
    );
    expect(cs(el, "tbody tr:first-child td").fontSize).to.equal("16px");
    expect(cs(el, "thead th").borderBottomColor).to.equal("rgb(162, 170, 173)");
    el.mods = "bordered";
    await el.updateComplete;
    expect(cs(el, "tbody tr:first-child td").borderLeftColor).to.equal(
      "rgb(162, 170, 173)",
    );
  });

  it("lets custom properties override the DDD defaults", async () => {
    const el = await fixture(
      html`<ddd-table-tester
        style="${tokens} --ddd-table-header-background: rgb(1, 2, 3); --ddd-table-divider: rgb(4, 5, 6)"
      ></ddd-table-tester>`,
    );
    expect(cs(el, "thead th").backgroundColor).to.equal("rgb(1, 2, 3)");
    expect(cs(el, "tbody tr:first-child td").borderBottomColor).to.equal(
      "rgb(4, 5, 6)",
    );
  });

  describe("links outside the header", () => {
    class DDDTableLinkTester extends LitElement {
      static get properties() {
        return { own: { type: Boolean, reflect: true } };
      }
      static get styles() {
        return [
          DDDTableStyles,
          css`
            :host([own]) a {
              color: rgb(9, 9, 9);
            }
          `,
        ];
      }
      render() {
        return html`<table class="ddd-table">
          <tbody>
            <tr>
              <td><a href="#one">One</a></td>
            </tr>
          </tbody>
        </table>`;
      }
    }
    if (!customElements.get("ddd-table-link-tester")) {
      customElements.define("ddd-table-link-tester", DDDTableLinkTester);
    }
    const links =
      "--ddd-theme-default-link: rgb(1, 2, 3); --ddd-theme-default-linkLight: rgb(4, 5, 6);";
    const linkColor = async (style, own = false) =>
      cs(
        await fixture(
          html`<ddd-table-link-tester
            style="${links} ${style}"
            ?own=${own}
          ></ddd-table-link-tester>`,
        ),
        "td a",
      ).color;

    it("take the DDD link color of the page, light and dark", async () => {
      expect(await linkColor("color-scheme: light")).to.equal("rgb(1, 2, 3)");
      expect(await linkColor("color-scheme: dark")).to.equal("rgb(4, 5, 6)");
    });

    it("follow a table's own text color, and then its own link color", async () => {
      const own = "color-scheme: light; --ddd-table-color: rgb(7, 7, 7);";
      expect(await linkColor(own)).to.equal("rgb(7, 7, 7)");
      expect(
        await linkColor(`${own} --ddd-table-link-color: rgb(8, 8, 8)`),
      ).to.equal("rgb(8, 8, 8)");
    });

    it("are underlined, and lighter on a dark stripe", async () => {
      const el = await fixture(
        html`<ddd-table-link-tester
          style="${links} --ddd-theme-default-white: rgb(255, 255, 255); color-scheme: dark"
        ></ddd-table-link-tester>`,
      );
      expect(cs(el, "td a").textDecorationLine).to.equal("underline");
      el.shadowRoot.querySelector("table").classList.add("striped");
      const row = el.shadowRoot.querySelector("tbody tr");
      row.after(row.cloneNode(true));
      expect(cs(el, "tr:first-child a").color).to.equal("rgb(4, 5, 6)");
      expect(cs(el, "tr:last-child a").color).to.not.equal("rgb(4, 5, 6)");
    });

    it("leave an element's own link style alone", async () => {
      expect(await linkColor("color-scheme: light", true)).to.equal(
        "rgb(9, 9, 9)",
      );
    });
  });
});
