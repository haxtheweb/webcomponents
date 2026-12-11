import { html, fixture, expect } from "@open-wc/testing";
import { DDDGlobalStyles } from "@haxtheweb/d-d-d/lib/DDDStyles.js";
import { applySiteColorScheme } from "../lib/core/haxcms-site-store.js";
import "@haxtheweb/glossy-portfolio-theme/glossy-portfolio-theme.js";
import "@haxtheweb/night-draft-theme/night-draft-theme.js";
import "@haxtheweb/papermod-theme/lib/terminal-theme.js";
import "@haxtheweb/terrible-themes/lib/terrible-productionz-themes.js";
import "@haxtheweb/vhs-blog-theme/vhs-blog-theme.js";

// Themes that are dark by design stay dark on a site marked light. The page
// always gets body.light-mode or body.dark-mode, and DDD sets color-scheme on
// .haxcms-theme-element from it; a page rule on a shadow host beats the
// theme's own :host rule unless the theme's is !important. Losing that turned
// glossy-portfolio-theme's content links and captions light-on-dark (26.12.0).
const THEMES = [
  "glossy-portfolio-theme",
  "terminal-theme",
  "terrible-productionz-themes",
  "vhs-blog-theme",
];

describe("dark-by-design themes on a light site", function () {
  this.timeout(10000);
  let sheets;
  before(() => {
    // the page styles a HAXsite gets from DDD, where the light-mode rule lives
    sheets = document.adoptedStyleSheets;
    document.adoptedStyleSheets = [...sheets, DDDGlobalStyles.styleSheet];
    applySiteColorScheme(false);
  });
  after(() => {
    document.adoptedStyleSheets = sheets;
    document.body.classList.remove("light-mode", "dark-mode");
  });

  it("the page rule is active: a plain theme element is turned light", async () => {
    const plain = await fixture(html`<div class="haxcms-theme-element"></div>`);
    expect(getComputedStyle(plain).colorScheme).to.contain("light");
  });

  THEMES.forEach((tag) => {
    it(`${tag} keeps color-scheme dark, and so does its content`, async () => {
      const el = await fixture(
        `<${tag} class="haxcms-theme-element"><p>Some <a href="#x">linked text</a></p></${tag}>`,
      );
      await el.updateComplete;
      expect(getComputedStyle(el).colorScheme).to.contain("dark");
      expect(getComputedStyle(el).colorScheme).to.not.contain("light");
      const link = el.querySelector("a");
      expect(getComputedStyle(link).colorScheme).to.contain("dark");
    });
  });

  // night-draft's room is dark but its content is typed on a light sheet:
  // the theme stays dark and the content takes its light-page colors, so a
  // link is not drawn light on the cream paper
  it("night-draft-theme stays dark, and its content on the sheet is light", async () => {
    const el = await fixture(
      `<night-draft-theme class="haxcms-theme-element"><p>Some <a href="#x">linked text</a></p></night-draft-theme>`,
    );
    await el.updateComplete;
    expect(getComputedStyle(el).colorScheme).to.contain("dark");
    expect(getComputedStyle(el).colorScheme).to.not.contain("light");
    const link = el.querySelector("a");
    expect(getComputedStyle(link).colorScheme).to.contain("light");
    expect(getComputedStyle(link).colorScheme).to.not.contain("dark");
  });
});
