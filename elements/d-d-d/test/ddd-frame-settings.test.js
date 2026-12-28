import { fixture, expect, html, waitUntil } from "@open-wc/testing";
import { setViewport } from "@web/test-runner-commands";
import "../d-d-d.js";
import "../../ai-usage-license/ai-usage-license.js";
import "../../author-card/author-card.js";
import "../../career-timeline/career-timeline.js";
import "../../course-design/lib/activity-box.js";
import "../../course-design/lib/block-quote.js";
import "../../course-design/lib/ebook-button.js";
import "../../course-design/lib/worksheet-download.js";
import "../../flash-card/flash-card.js";
import "../../full-width-image/full-width-image.js";
import "../../h5p-element/h5p-element.js";
import "../../hax-marketing-theme/lib/hax-story-link.js";
import "../../hax-marketing-theme/lib/hax-use-case-picker.js";
import "../../haxcms-elements/lib/ui-components/lesson-overview/lib/lesson-highlight.js";
import "../../ics-render/ics-render.js";
import "../../license-element/license-element.js";
import "../../linkedin-embed/linkedin-embed.js";
import "../../lrndesign-sidenote/lrndesign-sidenote.js";
import "../../media-playlist/media-playlist.js";
import "../../media-quote/media-quote.js";
import "../../merit-badge/merit-badge.js";
import "../../multiple-choice/multiple-choice.js";
import "../../person-testimonial/person-testimonial.js";
import "../../place-holder/place-holder.js";
import "../../polaris-theme/lib/polaris-cta.js";
import "../../privacy-choices/privacy-choices.js";
import "../../product-glance/product-glance.js";
import "../../q-r/q-r.js";
import "../../radar-chart/radar-chart.js";
import "../../simple-cta/simple-cta.js";
import "../../stop-note/stop-note.js";

const style = (el) => globalThis.getComputedStyle(el);
const page = (content) =>
  fixture(html`<div style="width: 800px">${content}</div>`);
const make = (tag, attrs = {}) => {
  const el = globalThis.document.createElement(tag);
  Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, v));
  return el;
};
async function block(tag, selector, attrs) {
  const el = make(tag, attrs);
  await page(el);
  await el.updateComplete;
  await waitUntil(
    () => el.shadowRoot.querySelector(selector),
    `${tag} has no ${selector}`,
  );
  const sheet = new CSSStyleSheet();
  sheet.replaceSync("*, :host { transition: none !important; }");
  el.shadowRoot.adoptedStyleSheets = [
    ...el.shadowRoot.adoptedStyleSheets,
    sheet,
  ];
  el.style.transition = "none";
  return { el, frame: el.shadowRoot.querySelector(selector) };
}

const FRAMES = [
  ["ai-usage-license", ".license-body"],
  ["activity-box", ".ddd-block"],
  ["author-card", ".author"],
  ["block-quote", "#wrap"],
  ["block-quote", ".ddd-block", { framed: "" }],
  ["career-timeline", ".wrapper"],
  ["ebook-button", ".link-row", { link: "/a", title: "Book" }],
  ["full-width-image", "#image"],
  ["h5p-element", ".h5p-el-frame"],
  ["hax-story-link", ".glyph-host"],
  ["hax-use-case-picker", ".card"],
  ["lesson-highlight", ".wrapper"],
  ["license-element", ".license-body"],
  ["linkedin-embed", "a"],
  ["lrndesign-sidenote", "#container"],
  ["media-quote", "figure"],
  ["multiple-choice", ".shell"],
  ["person-testimonial", ".card"],
  ["place-holder", ".wrapper"],
  ["polaris-cta", "a", { text: "Go", link: "/a" }],
  ["privacy-choices", ".wrap"],
  ["product-glance", ".wrapper"],
  ["q-r", ".frame", { data: "https://haxtheweb.org" }],
  ["simple-cta", ".btn", { label: "Go", link: "/a" }],
  ["stop-note", ".ddd-block"],
  ["worksheet-download", ".link-row", { link: "/a", title: "Sheet" }],
];

describe("padding goes inside a block's frame, margin outside", () => {
  beforeEach(() => setViewport({ width: 1200, height: 900 }));
  after(() => setViewport({ width: 1200, height: 900 }));

  for (const [tag, selector, attrs] of FRAMES) {
    it(`${tag} ${selector}`, async () => {
      const { el, frame } = await block(tag, selector, attrs);
      const inset = () =>
        frame.getBoundingClientRect().left - el.getBoundingClientRect().left;
      const start = inset();
      const before = style(frame).padding;
      el.setAttribute("data-padding", "l");
      expect(style(frame).padding).to.equal("48px");
      expect(style(el).padding).to.equal("0px");
      expect(inset()).to.be.closeTo(start, 0.5);
      el.setAttribute("data-padding", "xs");
      expect(style(frame).padding).to.equal("8px");
      el.removeAttribute("data-padding");
      expect(style(frame).padding).to.equal(before);
      el.setAttribute("data-margin", "l");
      expect(style(el).margin).to.equal("48px");
      expect(style(frame).padding).to.equal(before);
    });
  }

  it("a block that is its own frame keeps padding on itself", async () => {
    const { el } = await block("flash-card", ".ddd-block-body");
    el.setAttribute("data-padding", "m");
    expect(style(el).padding).to.equal("32px");
  });

  it("padding makes a merit-badge bigger, not its content smaller", async () => {
    const { el, frame } = await block("merit-badge", ".ddd-block");
    const inner = () => {
      const { paddingLeft, paddingRight } = style(frame);
      return (
        frame.clientWidth - parseFloat(paddingLeft) - parseFloat(paddingRight)
      );
    };
    const before = inner();
    el.setAttribute("data-padding", "m");
    expect(style(frame).paddingLeft).to.equal("32px");
    expect(inner()).to.be.at.least(before);
  });

  it("padding on a container does not reach the blocks inside it", async () => {
    const el = await page(
      html`<div data-padding="xl"><stop-note title="Read"></stop-note></div>`,
    );
    const note = el.querySelector("stop-note");
    await note.updateComplete;
    expect(style(note.shadowRoot.querySelector(".ddd-block")).padding).to.equal(
      "0px",
    );
  });

  it("small screens keep each frame's own padding", async () => {
    await setViewport({ width: 390, height: 800 });
    const { el, frame } = await block("media-quote", "figure");
    const { el: card, frame: inner } = await block(
      "person-testimonial",
      ".card",
    );
    const own = style(inner).padding;
    el.setAttribute("data-padding", "xl");
    card.setAttribute("data-padding", "xl");
    expect(style(frame).padding).to.equal("0px");
    expect(style(inner).padding).to.equal(own);
  });
});

describe("Type settings reach the text", () => {
  const size = (el) => parseFloat(style(el).fontSize);

  it("list items, and the lists inside them, take the list's size", async () => {
    const el = await page(
      html`<ul>
          <li id="plain">Plain</li>
        </ul>
        <ol data-font-size="l" data-font-family="secondary">
          <li id="top">
            One
            <ul>
              <li id="nested">Nested</li>
            </ul>
          </li>
          <li>
            Two
            <ul data-font-size="4xs">
              <li id="own">Its own size</li>
            </ul>
          </li>
        </ol>`,
    );
    const li = (id) => el.querySelector(`#${id}`);
    expect(size(li("plain"))).to.equal(20);
    expect(size(li("top"))).to.equal(40);
    expect(size(li("nested"))).to.equal(40);
    expect(size(li("own"))).to.equal(16);
    expect(style(li("nested")).fontFamily).to.equal(
      style(li("top")).fontFamily,
    );
  });

  it("media-quote", async () => {
    const { el, frame } = await block("media-quote", ".content", {
      author: "Ada",
    });
    expect(size(frame)).to.equal(20);
    el.setAttribute("data-font-size", "l");
    el.setAttribute("data-font-family", "navigation");
    expect(size(frame)).to.equal(40);
    expect(size(el.shadowRoot.querySelector(".citation"))).to.equal(32);
    expect(style(frame).fontFamily).to.equal(style(el).fontFamily);
  });

  it("media-playlist titles", async () => {
    const el = await page(
      html`<media-playlist>
        <video-player media-title="One" source="a.mp4"></video-player>
        <video-player media-title="Two" source="b.mp4"></video-player>
      </media-playlist>`,
    );
    const list = el.querySelector("media-playlist");
    await waitUntil(() => list.shadowRoot.querySelector(".playlist-title"));
    const title = list.shadowRoot.querySelector(".playlist-title");
    const before = size(title);
    list.setAttribute("data-font-size", "l");
    expect(size(title)).to.equal(40).and.not.equal(before);
    expect(size(list.shadowRoot.querySelector(".playlist-number"))).to.be.below(
      40,
    );
  });

  it("ics-render event titles and details", async () => {
    const ics =
      "BEGIN:VCALENDAR\nVERSION:2.0\nBEGIN:VEVENT\nUID:1\nDTSTART:20261228T150000Z\nDTEND:20261228T160000Z\nSUMMARY:Kickoff\nLOCATION:Room A\nEND:VEVENT\nEND:VCALENDAR";
    const el = make("ics-render", {
      "data-source": `data:text/calendar,${encodeURIComponent(ics)}`,
    });
    await page(el);
    await waitUntil(() => el.shadowRoot.querySelector(".meta .title"));
    el.setAttribute("data-font-size", "l");
    expect(size(el.shadowRoot.querySelector(".meta .title"))).to.equal(40);
    expect(size(el.shadowRoot.querySelector(".meta .line"))).to.equal(32);
  });

  it("radar-chart legend and data table", async () => {
    const { el } = await block("radar-chart", "td");
    const cell = el.shadowRoot.querySelector("td");
    el.setAttribute("data-font-size", "l");
    expect(size(cell)).to.equal(40);
    expect(size(el.shadowRoot.querySelector("ul.legend li"))).to.equal(40);
  });
});
