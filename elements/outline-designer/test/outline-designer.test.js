import { fixture, expect, html } from "@open-wc/testing";

import "../outline-designer.js";

describe("outline-designer test", () => {
  let element;
  beforeEach(async () => {
    element = await fixture(html`
      <outline-designer title="test-title"></outline-designer>
    `);
  });

  it("passes the a11y audit", async () => {
    await expect(element).shadowDom.to.be.accessible();
  });

  it("counts each page once in the unsaved summary (haxtheweb/issues#3593 T12)", async () => {
    const page = (id, more) =>
      Object.assign(
        { id, title: id, parent: null, indent: 0, order: 0, contents: "" },
        more,
      );
    element.items = [
      page("a"),
      page("b", { modified: true }),
      page("c", { modified: true }),
      // edited, then marked for deletion: one page "to delete", not also
      // one "changed"
      page("d", { modified: true, delete: true }),
      page("e", { new: true, modified: true }),
      // made and thrown away before a save
      page("f", { new: true, delete: true }),
    ];
    await element.updateComplete;
    const text = element._summaryText();
    expect(text).to.contain("1 new");
    expect(text).to.contain("2 changed");
    expect(text).to.contain("2 to delete");
    // 5 pages changed in all: no page is in two of the counts
    const counted = (text.match(/\d+(?= (new|changed|to delete))/g) || [])
      .map(Number)
      .reduce((a, b) => a + b, 0);
    expect(counted).to.equal(5);
  });

  it("re-syncs when items arrive after first render", async () => {
    element.items = [
      {
        id: "item-1",
        title: "Imported page",
        parent: null,
        indent: 0,
        order: 0,
        contents: "<p>Imported</p>",
        metadata: {
          locked: false,
        },
      },
      {
        id: "item-2",
        title: "Imported child page",
        parent: "item-1",
        // Start flat so the late-item resync has to recalculate nesting.
        indent: 0,
        order: 0,
        contents: "<p>Imported child</p>",
        metadata: {
          locked: false,
        },
      },
    ];
    await element.updateComplete;
    await new Promise((resolve) => setTimeout(resolve, 10));

    const renderedItems = element.shadowRoot.querySelectorAll("li.item");
    expect(element.items[1].indent).to.equal(1);
    expect(renderedItems.length).to.equal(2);
    expect(renderedItems[0].className).to.contain("indent-0");
    expect(renderedItems[1].className).to.contain("indent-1");
  });
});

/*
describe("A11y/chai axe tests", () => {
  it("outline-designer passes accessibility test", async () => {
    const el = await fixture(html` <outline-designer></outline-designer> `);
    await expect(el).to.be.accessible();
  });
  it("outline-designer passes accessibility negation", async () => {
    const el = await fixture(
      html`<outline-designer
        aria-labelledby="outline-designer"
      ></outline-designer>`
    );
    await assert.isNotAccessible(el);
  });
});

/*
// Custom properties test
describe("Custom Property Test", () => {
  it("outline-designer can instantiate a element with custom properties", async () => {
    const el = await fixture(html`<outline-designer .foo=${'bar'}></outline-designer>`);
    expect(el.foo).to.equal('bar');
  })
})
*/

/*
// Test if element is mobile responsive
describe('Test Mobile Responsiveness', () => {
    before(async () => {z   
      await setViewport({width: 375, height: 750});
    })
    it('sizes down to 360px', async () => {
      const el = await fixture(html`<outline-designer ></outline-designer>`);
      const width = getComputedStyle(el).width;
      expect(width).to.equal('360px');
    })
}) */

/*
// Test if element sizes up for desktop behavior
describe('Test Desktop Responsiveness', () => {
    before(async () => {
      await setViewport({width: 1000, height: 1000});
    })
    it('sizes up to 410px', async () => {
      const el = await fixture(html`<outline-designer></outline-designer>`);
      const width = getComputedStyle(el).width;
      expect(width).to.equal('410px');
    })
    it('hides mobile menu', async () => {
      const el await fixture(html`<outline-designer></outline-designer>`);
      const hidden = el.getAttribute('hidden');
      expect(hidden).to.equal(true);
    })
}) */
