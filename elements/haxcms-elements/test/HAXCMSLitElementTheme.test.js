// Tests for the HAXCMSLitElementTheme base class wiring.
// HAXCMSLitElementTheme is an abstract base (no custom element tag), so we
// register a thin test subclass and fixture that. This exercises the real
// mobx autoruns (editMode / trayStatus / activeItemContent), the theme-ready
// gate, the WCAG skip-link, and disconnect cleanup.
import { setViewport } from "@web/test-runner-commands";
import { sendKeys } from "@web/test-runner-commands";
import { fixture, expect, html, waitUntil } from "@open-wc/testing";
import { css } from "lit";
import { HAXCMSLitElementTheme } from "../lib/core/HAXCMSLitElementTheme.js";
import { store } from "../lib/core/haxcms-site-store.js";

class TestHaxcmsLitTheme extends HAXCMSLitElementTheme {}
customElements.define("test-haxcms-lit-theme", TestHaxcmsLitTheme);

// a theme that renders a skip link the way real themes do
class TestHaxcmsSkipTheme extends HAXCMSLitElementTheme {
  render() {
    return html`<a class="skip-link" href="#maincontent">Skip to content</a>
      <nav><button>menu</button></nav>
      <main id="maincontent">
        <div id="contentcontainer">
          <div id="slot"><slot></slot></div>
        </div>
      </main>`;
  }
}
customElements.define("test-haxcms-skip-theme", TestHaxcmsSkipTheme);

// one microtask + a lit update cycle, enough for the Promise.resolve()-deferred
// mobx autoruns in the constructor to copy store state onto the element
const flush = async (el) => {
  await new Promise((r) => setTimeout(r, 0));
  await el.updateComplete;
};

// two animation frames, mirroring firstUpdated's theme-ready reveal gate
const nextFrames = () =>
  new Promise((r) =>
    requestAnimationFrame(() => requestAnimationFrame(() => r())),
  );

describe("HAXCMSLitElementTheme base wiring", () => {
  let element;
  let savedManifest;
  let savedEditMode;
  let savedTrayStatus;

  beforeEach(async () => {
    savedManifest = store.manifest;
    savedEditMode = store.editMode;
    savedTrayStatus = store.trayStatus;
    // keep a manifest populated so computed getters downstream never explode
    store.manifest = {
      id: "t",
      title: "T",
      metadata: { platform: {}, theme: { variables: {} } },
      items: [],
    };
    store.editMode = false;
    store.trayStatus = "";
    element = await fixture(
      html`<test-haxcms-lit-theme></test-haxcms-lit-theme>`,
    );
  });

  afterEach(() => {
    store.manifest = savedManifest;
    store.editMode = savedEditMode;
    store.trayStatus = savedTrayStatus;
  });

  it("instantiates with shadow DOM", () => {
    expect(element).to.exist;
    expect(element.tagName.toLowerCase()).to.equal("test-haxcms-lit-theme");
    expect(element.shadowRoot).to.exist;
  });

  it("has the expected default property state", async () => {
    // let the Promise-deferred mobx autoruns (editMode / trayStatus /
    // activeItemContent) settle before reading mirrored state
    await flush(element);
    expect(element.editMode).to.equal(false);
    expect(element.trayStatus).to.equal("");
    expect(element.isLoggedIn).to.equal(false);
    // no activeItemContent is loaded in this bare fixture, so the
    // activeItemContent autorun resolves emptyContent to true
    expect(element.emptyContent).to.equal(true);
    // themeReady is rAF-gated (covered by the "flips on after first paint"
    // test below); do not assert its exact pre-paint value here
    expect(typeof element.themeReady).to.equal("boolean");
  });

  it("reflects store.editMode onto the element and the edit-mode attribute", async () => {
    store.editMode = true;
    await flush(element);
    expect(element.editMode).to.equal(true);
    expect(element.hasAttribute("edit-mode")).to.equal(true);

    store.editMode = false;
    await flush(element);
    expect(element.editMode).to.equal(false);
    expect(element.hasAttribute("edit-mode")).to.equal(false);
  });

  it("reflects store.trayStatus onto the element", async () => {
    store.trayStatus = "collapsed";
    await flush(element);
    expect(element.trayStatus).to.equal("collapsed");
    expect(element.getAttribute("tray-status")).to.equal("collapsed");
  });

  it("re-establishes trayStatus sync after a disconnect and reconnect", async () => {
    // constructor-time autoruns are disposed on the first disconnect and
    // never re-created; the HAXCMSTheme mixin's connectedCallback re-pushes
    // activeItemContent / editMode and (issue 3106) trayStatus so a
    // reconnected theme keeps syncing trayStatus
    const parent = element.parentNode;
    element.remove();
    await flush(element);
    expect(element.__disposer.length).to.equal(0);
    parent.appendChild(element);
    await flush(element);
    expect(element.__disposer.length).to.be.at.least(1);
    store.trayStatus = "opened";
    await flush(element);
    expect(element.trayStatus).to.equal("opened");
    expect(element.getAttribute("tray-status")).to.equal("opened");
    store.trayStatus = "";
    await flush(element);
  });

  it("flips themeReady on after first paint and reflects theme-ready", async () => {
    await nextFrames();
    await element.updateComplete;
    expect(element.themeReady).to.equal(true);
    expect(element.hasAttribute("theme-ready")).to.equal(true);
  });

  it("renders the content container + slot scaffold", () => {
    expect(element.shadowRoot.querySelector("#contentcontainer")).to.exist;
    expect(element.shadowRoot.querySelector("#slot")).to.exist;
  });

  it("hides the slotted content area while in edit mode", async () => {
    element.editMode = true;
    await element.updateComplete;
    const slot = element.shadowRoot.querySelector("#slot");
    expect(getComputedStyle(slot).display).to.equal("none");
  });

  it("cleans up without throwing on disconnect", () => {
    expect(() => element.disconnectedCallback()).to.not.throw();
    // heading listeners bucket should be cleared by __removeHeadingListeners
    expect(element.__headingNodes.length).to.equal(0);
  });
});

describe("HAXCMSLitElementTheme skip link", () => {
  let element;
  let docClicks;
  const docListener = (e) => {
    docClicks.push(e.defaultPrevented);
  };

  let savedManifest;

  beforeEach(async () => {
    savedManifest = store.manifest;
    store.manifest = {
      id: "t",
      title: "T",
      metadata: { platform: {}, theme: { variables: {} } },
      items: [],
    };
    docClicks = [];
    globalThis.document.addEventListener("click", docListener);
    element = await fixture(
      html`<test-haxcms-skip-theme></test-haxcms-skip-theme>`,
    );
    // the theme stays visibility:hidden (unfocusable) until theme-ready
    await nextFrames();
    await element.updateComplete;
  });

  afterEach(() => {
    store.manifest = savedManifest;
    globalThis.document.removeEventListener("click", docListener);
  });

  it("moves focus to the named target inside the shadow root", async () => {
    const link = element.shadowRoot.querySelector(".skip-link");
    link.click();
    const target = element.shadowRoot.querySelector("#maincontent");
    // compare booleans: a failing DOM-node equality makes chai serialize
    // the whole tree, which stalls the runner
    expect(element.shadowRoot.activeElement === target).to.equal(true);
    expect(target.getAttribute("tabindex")).to.equal("-1");
  });

  it("prevents the default so hax-router does not treat it as navigation", async () => {
    element.shadowRoot.querySelector(".skip-link").click();
    // the router's document listener returns early on defaultPrevented
    expect(docClicks).to.deep.equal([true]);
  });

  it("falls back to the visible content container when the target is hidden", async () => {
    element.shadowRoot.querySelector("#maincontent").id = "renamed";
    element.shadowRoot.querySelector(".skip-link").click();
    const active = element.shadowRoot.activeElement;
    expect(active ? active.tagName : "none").to.equal("MAIN");
  });
});

// a theme that opts into autoScroll with the default target, the window
class TestHaxcmsScrollTheme extends HAXCMSLitElementTheme {
  constructor() {
    super();
    this.HAXCMSThemeSettings.autoScroll = true;
  }
}
customElements.define("test-haxcms-scroll-theme", TestHaxcmsScrollTheme);

describe("HAXCMSLitElementTheme page change scrolling", () => {
  let element;
  let spacer;
  let savedId;
  let savedContent;

  beforeEach(async () => {
    savedId = store.activeId;
    savedContent = store.activeItemContent;
    store.activeId = "page-a";
    store.activeItemContent = "<p>a</p>";
    // room to scroll, the way a long page gives it
    spacer = document.createElement("div");
    spacer.style.height = "4000px";
    document.body.appendChild(spacer);
    element = await fixture(
      html`<test-haxcms-scroll-theme></test-haxcms-scroll-theme>`,
    );
    await flush(element);
  });

  afterEach(() => {
    spacer.remove();
    globalThis.scrollTo(0, 0);
    store.activeId = savedId;
    store.activeItemContent = savedContent;
  });

  it("starts a new page at the top when the target is the window", async () => {
    globalThis.scrollTo(0, 1500);
    expect(globalThis.scrollY).to.be.greaterThan(0);
    store.activeId = "page-b";
    store.activeItemContent = "<p>b</p>";
    await flush(element);
    expect(globalThis.scrollY).to.equal(0);
  });

  it("does not move when the same page's content changes (a save)", async () => {
    globalThis.scrollTo(0, 1500);
    const y = globalThis.scrollY;
    store.activeItemContent = "<p>a, saved</p>";
    await flush(element);
    expect(globalThis.scrollY).to.equal(y);
  });

  it("publishes how far down the page the theme starts", async () => {
    await new Promise((r) => requestAnimationFrame(() => r()));
    await new Promise((r) => setTimeout(r, 50));
    // the body observer set it once the theme was laid out
    expect(
      element.style.getPropertyValue("--haxcms-theme-offset-top"),
    ).to.match(/^\d+px$/);
    // and it follows the theme when other suites shift the page around it
    element._syncThemeOffsetTop();
    const expected = Math.round(
      element.getBoundingClientRect().top + globalThis.scrollY,
    );
    expect(
      element.style.getPropertyValue("--haxcms-theme-offset-top"),
    ).to.equal(`${Math.max(0, expected)}px`);
  });
});

// a theme swap can draw the page-wide stylesheet while the previous theme's
// design system is still on (its icons, for one); it is drawn again once the
// system settles, and only by the theme that is still on the page
describe("HAXCMSLitElementTheme page-wide stylesheet and design systems", () => {
  class TestRestyleTheme extends HAXCMSLitElementTheme {
    HAXCMSGlobalStyleSheetContent() {
      return [
        css`
          .restyle-marker {
            --mark: ${globalThis.__restyleMark};
          }
        `,
      ];
    }
  }
  customElements.define("test-restyle-theme", TestRestyleTheme);

  it("draws it again when the design system changes", async () => {
    globalThis.__restyleMark = 1;
    const el = await fixture(html`<test-restyle-theme></test-restyle-theme>`);
    await el.updateComplete;
    expect(store.themeStyleElement.textContent).to.include("--mark: 1");
    globalThis.__restyleMark = 2;
    globalThis.dispatchEvent(new CustomEvent("design-system-active-changed"));
    expect(store.themeStyleElement.textContent).to.include("--mark: 2");
  });

  it("stops once the theme leaves the page", async () => {
    globalThis.__restyleMark = 3;
    const el = await fixture(html`<test-restyle-theme></test-restyle-theme>`);
    await el.updateComplete;
    el.remove();
    globalThis.__restyleMark = 4;
    globalThis.dispatchEvent(new CustomEvent("design-system-active-changed"));
    expect(store.themeStyleElement.textContent).to.not.include("--mark: 4");
  });
});

// WCAG 2.1.1: copying a heading's link is a button, not a click on the
// heading. Showing it must not move the page: an icon inserted on hover once
// rewrapped long headings and made the ones with a "horz" treatment 36px
// taller.
describe("HAXCMSLitElementTheme heading copy link", () => {
  // the theme hides its content, and so refuses focus, until it is ready
  const ready = async (el) => {
    await el.updateComplete;
    await waitUntil(() => getComputedStyle(el).visibility === "visible");
  };
  const page = async (content, width = "auto") => {
    const el = await fixture(
      html`<test-haxcms-lit-theme style="display:block;width:${width};"
        >${content}</test-haxcms-lit-theme
      >`,
    );
    await ready(el);
    el.__refreshHeadingListeners();
    return el;
  };
  const button = (heading) => heading.shadowRoot?.querySelector("button");

  // a theme shares its edit mode with every other through the store
  afterEach(() => {
    store.editMode = false;
  });

  it("has a named button that copies the heading's link", async () => {
    const el = await page(html`<h2 id="h2-one">A heading</h2>`);
    const heading = el.querySelector("h2");
    expect(button(heading).getAttribute("aria-label")).to.equal(
      "Copy link to A heading",
    );
    let target;
    el.copyLink = (node) => (target = node);
    button(heading).focus();
    await sendKeys({ press: "Enter" });
    // compared here: chai would print both elements, and never finish
    expect(target === heading).to.equal(true);
  });

  it("does nothing when the heading itself is clicked", async () => {
    const el = await page(html`<h2 id="h2-two">A heading</h2>`);
    let copied = false;
    el.copyLink = () => (copied = true);
    el.querySelector("h2").click();
    expect(copied).to.equal(false);
  });

  it("leaves the page's markup and the heading's name alone", async () => {
    const el = await page(html`<h3 id="h3-one">A <em>heading</em></h3>`);
    const heading = el.querySelector("h3");
    expect(heading.textContent).to.equal("A heading");
    expect(heading.querySelector("button")).to.equal(null);
    // the heading a screen reader meets holds the text and not the button
    const said = heading.shadowRoot.querySelector('[role="heading"]');
    expect(said.getAttribute("aria-level")).to.equal("3");
    expect(said.contains(button(heading))).to.equal(false);
    expect(heading.getAttribute("role")).to.equal("none");
  });

  it("links to the section when only that has an id", async () => {
    const el = await page(
      html`<section id="part"><h2>Part</h2></section>
        <h2>No id</h2>`,
    );
    const [part, none] = el.querySelectorAll("h2");
    let target;
    el.copyLink = (node) => (target = node);
    button(part).click();
    expect(target.id).to.equal("part");
    expect(none.shadowRoot).to.equal(null);
  });

  it("adds no button inside a link", async () => {
    const el = await page(html`<a href="#x"><h2 id="h2-in">In a link</h2></a>`);
    expect(el.querySelector("h2").shadowRoot).to.equal(null);
  });

  it("gives content that arrives later its buttons", async () => {
    const el = await page(html`<p>First</p>`);
    const section = document.createElement("section");
    section.innerHTML = '<h2 id="h2-late">Late</h2>';
    el.append(section);
    await waitUntil(() => !!button(el.querySelector("h2")));
  });

  // page-break does this to set a heading's level
  it("is still a heading after it is swapped for a copy", async () => {
    const el = await page(html`<h2 id="h2-swap">Swapped</h2>`);
    const old = el.querySelector("h2");
    const copy = document.createElement("h3");
    for (const { name, value } of old.attributes) {
      copy.setAttribute(name, value);
    }
    copy.append(...old.childNodes);
    old.replaceWith(copy);
    await waitUntil(() => !!button(copy));
    expect(
      copy.shadowRoot
        .querySelector('[role="heading"]')
        .getAttribute("aria-level"),
    ).to.equal("3");
  });

  it("touches nothing in the editor, where content is saved from", async () => {
    const el = await page(html`<p>First</p>`);
    const body = document.createElement("hax-body");
    body.innerHTML = '<h2 id="h2-edit">Being edited</h2>';
    el.append(body);
    el.__refreshHeadingListeners();
    el.editMode = true;
    el.insertAdjacentHTML("beforeend", '<h2 id="h2-mode">In edit mode</h2>');
    el.__refreshHeadingListeners();
    el.querySelectorAll("h2").forEach((heading) => {
      expect(heading.hasAttribute("role")).to.equal(false);
      expect(heading.shadowRoot).to.equal(null);
    });
    // back on the page, its own headings have their buttons
    el.editMode = false;
    await waitUntil(() => !!button(el.querySelector("#h2-mode")));
  });

  it("can run again on the same page", async () => {
    const el = await page(html`<h2 id="h2-again">Again</h2>`);
    el.__refreshHeadingListeners();
    expect(
      el.querySelector("h2").shadowRoot.querySelectorAll("button").length,
    ).to.equal(1);
  });

  it("keeps a long heading and the content after it where they were", async () => {
    const el = await fixture(
      html`<test-haxcms-lit-theme style="display:block;width:260px;"
        ><h2 id="h2-three" style="font-size:32px;margin:0;">
          Welcome to Getting Started with HAX
        </h2>
        <p>Next block</p></test-haxcms-lit-theme
      >`,
    );
    await ready(el);
    const heading = el.querySelector("h2");
    const next = el.querySelector("p");
    const measure = () => [
      heading.getBoundingClientRect().height,
      next.getBoundingClientRect().top,
    ];
    const before = measure();
    el.__refreshHeadingListeners();
    button(heading).focus();
    expect(heading.shadowRoot.activeElement?.localName).to.equal("button");
    expect(measure()).to.deep.equal(before);
    expect(button(heading).getBoundingClientRect().right).to.be.at.most(
      heading.getBoundingClientRect().right,
    );
  });

  it("never widens the page while the button is hidden", async () => {
    // the text fills the line, so a button after it would hang outside
    const el = await page(
      html`<div style="width:max-content;overflow:auto;">
        <h2 id="h2-full" style="margin:0;">Fills its line</h2>
      </div>`,
    );
    const heading = el.querySelector("h2");
    const box = heading.parentElement;
    expect(box.scrollWidth).to.equal(box.clientWidth);
    button(heading).focus();
    expect(box.scrollWidth).to.equal(box.clientWidth);
    button(heading).blur();
    expect(box.scrollWidth).to.equal(box.clientWidth);
  });

  it("puts the button after the text when shown, and back when hidden", async () => {
    const el = await page(html`<h2 id="h2-short">Short</h2>`);
    const link = button(el.querySelector("h2"));
    expect(link.classList.contains("before")).to.equal(true);
    expect(getComputedStyle(link).pointerEvents).to.equal("none");
    link.focus();
    expect(link.classList.contains("before")).to.equal(false);
    link.blur();
    expect(link.classList.contains("before")).to.equal(true);
  });
});

// WCAG 1.4.10: break-word alone let a long path in a flex or grid column widen
// the page on a phone
describe("HAXCMSLitElementTheme long code on a phone", () => {
  const PATH = "https://raw.githubusercontent.com/haxtheweb/art/main/file";
  const inBuilder = async (content) => {
    await fixture(html`<test-haxcms-lit-theme></test-haxcms-lit-theme>`);
    // a stand-in for the site builder: only its name matters to the styles
    const site = document.createElement("haxcms-site-builder");
    site.style.cssText = "display:block;width:280px;";
    site.innerHTML = content;
    return site;
  };

  it("wraps inside a grid column", async () => {
    const site = await inBuilder(
      `<div style="display:grid"><p>Use <code>${PATH}</code></p></div>`,
    );
    document.body.append(site);
    expect(site.scrollWidth).to.be.at.most(280);
    site.remove();
  });

  it("keeps its column's width in a table", async () => {
    const site = await inBuilder(
      `<table><tr><td><code>${PATH}</code></td></tr></table>`,
    );
    document.body.append(site);
    expect(getComputedStyle(site.querySelector("code")).overflowWrap).to.equal(
      "break-word",
    );
    site.remove();
  });
});

// haxtheweb/issues#3599: a plain table ran off the page's right edge
describe("HAXCMSLitElementTheme plain table on a phone", () => {
  const table = `<table><thead><tr><th scope="col">Date</th><th scope="col">Town</th><th scope="col">Venue</th><th scope="col">Tickets</th></tr></thead>
    <tbody><tr><td>March 13</td><td>Philadelphia</td><td>Side Door (21+)</td><td><a href="#">Philadelphia tickets</a></td></tr></tbody></table>`;
  const show = async (width) => {
    await setViewport({ width, height: 800 });
    await fixture(html`<test-haxcms-lit-theme></test-haxcms-lit-theme>`);
    const site = document.createElement("haxcms-site-builder");
    site.style.cssText = `display:block;width:${width - 32}px;font-size:20px;`;
    site.innerHTML = table;
    site
      .querySelectorAll("th, td")
      .forEach((cell) => (cell.style.padding = "8px"));
    document.body.append(site);
    return site;
  };
  afterEach(async () => {
    document
      .querySelectorAll("body > haxcms-site-builder")
      .forEach((el) => el.remove());
    await setViewport({ width: 1280, height: 800 });
  });

  for (const width of [390, 360]) {
    it(`fits a ${width}px screen`, async () => {
      const site = await show(width);
      expect(site.scrollWidth).to.be.at.most(width - 32);
      site.querySelectorAll("td").forEach((cell) => {
        expect(cell.getBoundingClientRect().width).to.be.at.least(64);
      });
    });
  }

  it("leaves a wide screen and a table that scrolls alone", async () => {
    const wide = await show(1280);
    expect(getComputedStyle(wide.querySelector("td")).minWidth).to.not.equal(
      "80px",
    );
    wide.remove();
    const site = await show(390);
    const scroller = document.createElement("editable-table");
    scroller.append(site.querySelector("table"));
    site.append(scroller);
    expect(
      getComputedStyle(site.querySelector("td")).overflowWrap,
    ).to.not.equal("anywhere");
  });
});

// haxtheweb/issues#3559 S6: the transition takes every click until it ends
describe("HAXCMSLitElementTheme page transition", () => {
  let element;
  let real;
  let runs;

  beforeEach(async () => {
    element = await fixture(
      html`<test-haxcms-scroll-theme></test-haxcms-scroll-theme>`,
    );
    element.HAXCMSThemeSettings.locationStartViewTransition = true;
    runs = 0;
    real = document.startViewTransition;
    document.startViewTransition = (update) => {
      runs++;
      update();
      return { ready: Promise.resolve() };
    };
    element._location = { pathname: "/one", search: "", hash: "" };
    await element.updateComplete;
    runs = 0;
  });

  afterEach(() => {
    document.startViewTransition = real;
  });

  it("does not run when the router reports the same page again", async () => {
    element._location = { pathname: "/one", search: "", hash: "" };
    await element.updateComplete;
    element._location = { pathname: "/one", search: "?admin=files", hash: "" };
    await element.updateComplete;
    expect(runs).to.equal(0);
  });

  it("runs when the page changes", async () => {
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    element._location = { pathname: "/two", search: "", hash: "" };
    await element.updateComplete;
    expect(runs).to.equal(reduced ? 0 : 1);
  });
});
