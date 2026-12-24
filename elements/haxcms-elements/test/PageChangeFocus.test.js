import { fixture, expect, html, waitUntil } from "@open-wc/testing";
import { sendKeys } from "@web/test-runner-commands";
import { focusNewPage } from "../lib/core/utils/PageChangeFocus.js";
import { HAXCMSLitElementTheme } from "../lib/core/HAXCMSLitElementTheme.js";
import { store } from "../lib/core/haxcms-site-store.js";

// WCAG 2.4.3: following a link to another page of a site moves focus to that
// page, so the next Tab goes on from its title and a screen reader says it

class TestPageFocusTheme extends HAXCMSLitElementTheme {
  static get properties() {
    return { ...super.properties, heading: { type: String } };
  }
  render() {
    return html`<nav><button id="next">Next</button></nav>
      <main id="main">
        ${this.heading ? html`<h1>${this.heading}</h1>` : ""}
        <div id="contentcontainer"><slot></slot></div>
      </main>`;
  }
}
customElements.define("test-page-focus-theme", TestPageFocusTheme);

describe("PageChangeFocus", () => {
  let theme;
  let stop;
  let title;

  beforeEach(async () => {
    title = "Quiz one";
    theme = await fixture(
      html`<test-page-focus-theme heading="Welcome"
        ><a href="#x" id="inside">In the page</a></test-page-focus-theme
      >`,
    );
    theme.editMode = false;
    // a theme is hidden, so nothing in it takes focus, until it has drawn
    await waitUntil(() => theme.themeReady);
  });
  afterEach(() => {
    if (stop) stop();
    stop = null;
  });

  const inTheme = (selector) => theme.shadowRoot.querySelector(selector);
  const start = () => {
    stop = focusNewPage(
      theme,
      () => title,
      () => inTheme("#main"),
    );
  };
  const focused = () => theme.shadowRoot.activeElement;

  it("waits for the heading to show the new title, then focuses it", async () => {
    inTheme("#next").focus();
    start();
    // still the last page's heading: not yet
    await waitUntil(() => focused() === inTheme("#next"));
    theme.heading = "Quiz one";
    await waitUntil(() => focused() === inTheme("h1"), "title not focused");
  });

  it("adds no Tab stop: the tabindex goes when focus moves on", async () => {
    theme.heading = "Quiz one";
    inTheme("#next").focus();
    start();
    await waitUntil(() => focused() === inTheme("h1"));
    expect(inTheme("h1").getAttribute("tabindex")).to.equal("-1");
    await sendKeys({ press: "Tab" });
    expect(document.activeElement.id).to.equal("inside");
    expect(inTheme("h1").hasAttribute("tabindex")).to.equal(false);
  });

  it("goes to the fallback in a theme with no heading", async () => {
    theme.heading = "";
    await theme.updateComplete;
    inTheme("#main").tabIndex = -1;
    inTheme("#next").focus();
    start();
    await waitUntil(() => focused() === inTheme("#main"), "no fallback", {
      timeout: 3000,
    });
  });

  it("follows a heading the theme draws again", async () => {
    theme.heading = "Quiz one";
    inTheme("#next").focus();
    start();
    await waitUntil(() => focused() === inTheme("h1"));
    const first = inTheme("h1");
    theme.heading = "";
    await theme.updateComplete;
    theme.heading = "Quiz one";
    await theme.updateComplete;
    expect(inTheme("h1")).to.not.equal(first);
    await waitUntil(() => focused() === inTheme("h1"), "lost the heading");
  });

  // each of these ends it: once the heading matches, focus still stays put
  const staysPut = async (el) => {
    theme.heading = "Quiz one";
    await theme.updateComplete;
    // longer than it checks, in frames rather than a sleep
    let frames = 0;
    await waitUntil(() => ++frames > 5);
    expect(focused()).to.not.equal(inTheme("h1"));
    if (el) expect(document.activeElement).to.equal(el);
  };

  it("leaves focus that is outside the theme alone", async () => {
    const outside = await fixture(html`<button>Merlin</button>`);
    outside.focus();
    start();
    await staysPut(outside);
  });

  it("stops at a key press", async () => {
    inTheme("#next").focus();
    start();
    await sendKeys({ press: "Shift" });
    await staysPut();
  });

  it("stops when something else takes focus", async () => {
    inTheme("#next").focus();
    start();
    theme.querySelector("#inside").focus();
    await staysPut(theme.querySelector("#inside"));
  });

  it("leaves a page alone that is about to open in the editor", async () => {
    let opening = true;
    let asked = 0;
    stop = focusNewPage(
      theme,
      () => "Welcome",
      () => inTheme("#main"),
      () => {
        asked++;
        return opening;
      },
    );
    await waitUntil(() => asked > 3);
    expect(focused()).to.equal(null);
    opening = false;
    await waitUntil(() => focused() === inTheme("h1"));
  });

  it("stops when editing starts", async () => {
    inTheme("#next").focus();
    start();
    theme.editMode = true;
    await staysPut();
  });
});

describe("HAXCMSLitElementTheme page change focus", () => {
  let theme;
  let saved;

  beforeEach(async () => {
    saved = store.manifest;
    store.manifest = {
      id: "t",
      title: "T",
      metadata: { platform: {}, theme: { variables: {} } },
      items: [],
    };
    theme = await fixture(
      html`<test-page-focus-theme heading="Two"></test-page-focus-theme>`,
    );
    theme.HAXCMSThemeSettings.locationStartViewTransition = false;
    theme.editMode = false;
  });
  afterEach(() => {
    store.manifest = saved;
  });
  const go = async (pathname, search = "") => {
    theme._location = { pathname, search };
    await theme.updateComplete;
  };

  it("runs when the page changes, not when the site first loads", async () => {
    await go("/one");
    expect(Boolean(theme.__pageFocus)).to.equal(false);
    await go("/two");
    expect(Boolean(theme.__pageFocus)).to.equal(true);
  });

  it("does not run when the same page is reported again", async () => {
    await go("/one");
    await go("/one", "?admin=files");
    expect(Boolean(theme.__pageFocus)).to.equal(false);
  });

  it("stops when the theme leaves the page", async () => {
    await go("/one");
    await go("/two");
    theme.remove();
    expect(theme.__pageFocus).to.equal(null);
  });
});
