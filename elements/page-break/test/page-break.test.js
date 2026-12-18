import { fixture, expect, html } from "@open-wc/testing";

import "../page-break.js";

describe("page-break test", () => {
  let element;
  beforeEach(async () => {
    element = await fixture(html`
      <page-break title="test-title"></page-break>
    `);
  });

  it("passes the a11y audit", async () => {
    await expect(element).shadowDom.to.be.accessible();
  });

  // haxtheweb/issues#2976: the page image is framed for the theme banner
  it("reads its page image framing from the image-framing attribute", async () => {
    const framing = '{"sm":{"x":0.12,"y":0,"w":0.763,"h":1}}';
    const el = await fixture(html`
      <page-break
        image="files/hero.jpg"
        image-framing="${framing}"
      ></page-break>
    `);
    expect(el.imageFraming).to.equal(framing);
  });

  it("names the banner's shapes for the framing field, not its own frames", () => {
    const shapes = element.framingShapes();
    expect(shapes.map((s) => s.id)).to.deep.equal(["sm", "md", "lg", "xl"]);
    shapes.forEach((s) => {
      expect(s.width).to.be.above(0);
      expect(s.height).to.be.above(0);
    });
    // page-break can't draw a size itself, so the dialog previews a box
    expect(element.framingFrames).to.equal(undefined);
  });
});

/*
describe("A11y/chai axe tests", () => {
  it("page-break passes accessibility test", async () => {
    const el = await fixture(html` <page-break></page-break> `);
    await expect(el).to.be.accessible();
  });
  it("page-break passes accessibility negation", async () => {
    const el = await fixture(
      html`<page-break aria-labelledby="page-break"></page-break>`
    );
    await assert.isNotAccessible(el);
  });
});

/*
// Custom properties test
describe("Custom Property Test", () => {
  it("page-break can instantiate a element with custom properties", async () => {
    const el = await fixture(html`<page-break .foo=${'bar'}></page-break>`);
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
      const el = await fixture(html`<page-break ></page-break>`);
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
      const el = await fixture(html`<page-break></page-break>`);
      const width = getComputedStyle(el).width;
      expect(width).to.equal('410px');
    })
    it('hides mobile menu', async () => {
      const el await fixture(html`<page-break></page-break>`);
      const hidden = el.getAttribute('hidden');
      expect(hidden).to.equal(true);
    })
}) */
