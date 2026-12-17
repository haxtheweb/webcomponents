import { html, fixture, expect, oneEvent } from "@open-wc/testing";
import "../instructional-cadence.js";
import { sampleItems, sampleRows } from "./larch060-sample.js";

describe("InstructionalCadence test", () => {
  let element;
  beforeEach(async () => {
    element = await fixture(html`
      <instructional-cadence
        hide-score
        .items="${sampleItems}"
        .rows="${sampleRows}"
        course-title="LARCH 060"
      ></instructional-cadence>
    `);
  });

  it("basic will it blend", async () => {
    expect(element).to.exist;
  });

  it("lists lessons and interludes in reading order", async () => {
    const lessons = element.shadowRoot.querySelectorAll(
      "ol.lessons > li:not(.interlude)",
    );
    const interludes = element.shadowRoot.querySelectorAll(
      "ol.lessons > li.interlude",
    );
    expect(lessons.length).to.equal(5);
    expect(interludes.length).to.be.above(0);
  });

  it("draws a beat per page with rests", async () => {
    const strip = element.shadowRoot.querySelectorAll(".beats")[1];
    expect(strip.querySelectorAll(".beat").length).to.equal(13);
    expect(strip.querySelectorAll(".beat.rest").length).to.equal(4);
    expect(strip.querySelectorAll(".beat.climax").length).to.equal(1);
  });

  it("links a missing part to the page behind it", async () => {
    const links = element.shadowRoot.querySelectorAll("ul.parts li.miss a");
    expect(links.length).to.be.above(0);
  });

  it("lets a host take over page links", async () => {
    const link = element.shadowRoot.querySelector("ul.parts li.miss a");
    element.addEventListener("cadence-open-page", (e) => e.preventDefault());
    setTimeout(() => link.click());
    const e = await oneEvent(element, "cadence-open-page");
    expect(e.detail.slug).to.be.a("string");
  });

  it("re-groups lessons when the depth changes", async () => {
    element.lessonDepth = 2;
    await element.updateComplete;
    const lessons = element.shadowRoot.querySelectorAll(
      "ol.lessons > li:not(.interlude)",
    );
    expect(lessons.length).to.be.above(5);
  });

  it("shows an empty state without lessons", async () => {
    element.items = [];
    await element.updateComplete;
    expect(element.shadowRoot.querySelector("ol.lessons")).to.not.exist;
  });

  it("passes the a11y audit", async () => {
    await expect(element).shadowDom.to.be.accessible();
  });
});

describe("InstructionalCadence blank page trail (haxtheweb/issues#3542 G5)", () => {
  it("names the pages above a blank page, not just the lesson", async () => {
    const items = [
      { id: "l", parent: null, title: "Lesson", slug: "l", order: 0 },
      { id: "s", parent: "l", title: "Segment", slug: "l/s", order: 0 },
      { id: "a", parent: "s", title: "Intro", slug: "l/s/a", order: 0 },
      { id: "b", parent: "s", title: "Empty", slug: "l/s/b", order: 1 },
      { id: "c", parent: "s", title: "Practice", slug: "l/s/c", order: 2 },
    ];
    const rows = [
      { id: "l", words: 300 },
      { id: "s", words: 200 },
      { id: "a", words: 400 },
      { id: "b", words: 0 },
      { id: "c", words: 250 },
    ];
    const el = await fixture(html`
      <instructional-cadence
        lesson-depth="0"
        .items="${items}"
        .rows="${rows}"
      ></instructional-cadence>
    `);
    const blank = el.shadowRoot.querySelector("p.blank");
    expect(blank.textContent).to.contain("Lesson › Segment › Empty");
  });
});
