import { html, fixture, expect, waitUntil } from "@open-wc/testing";
import "../timeline-player.js";
import {
  parseTimelineDate,
  readEvents,
  fromSimile,
  fromTimelineJS,
  eventsToHTML,
  formatYear,
} from "../lib/timeline-player-data.js";

const sample = html`
  <timeline-player title="Ideas" view="bands">
    <ol>
      <li>
        <time datetime="1969-07-20">July 20, 1969</time>
        <h3>Apollo 11</h3>
        <p>People walk on the Moon.</p>
      </li>
      <li data-start="-3200">
        <time>3200 BCE</time>
        <h3>Writing</h3>
        <p>Cuneiform in Mesopotamia.</p>
      </li>
      <li>
        <time datetime="1939">1939</time> to <time datetime="1940">1940</time>
        <h3>World of Tomorrow</h3>
      </li>
    </ol>
  </timeline-player>
`;

describe("timeline-player data", () => {
  it("parses ISO dates, BCE years and eras", () => {
    expect(parseTimelineDate("1969").value).to.equal(1969);
    const july = parseTimelineDate("1969-07-20");
    expect(july.year).to.equal(1969);
    expect(july.month).to.equal(7);
    expect(july.value).to.be.within(1969.5, 1969.6);
    expect(parseTimelineDate("1969-07-20T20:17:00Z").day).to.equal(20);
    expect(parseTimelineDate("3200 BCE").year).to.equal(-3199);
    expect(parseTimelineDate("44 BC").year).to.equal(-43);
    expect(parseTimelineDate("AD 1066").year).to.equal(1066);
    expect(parseTimelineDate("-3200").year).to.equal(-3199);
    expect(parseTimelineDate(-44).year).to.equal(-43);
    expect(parseTimelineDate("10,000 BCE").year).to.equal(-9999);
    expect(parseTimelineDate("")).to.equal(null);
    expect(parseTimelineDate("soon")).to.equal(null);
    expect(parseTimelineDate("1969-13")).to.equal(null);
    expect(parseTimelineDate("9".repeat(80))).to.equal(null);
  });

  it("labels years before 1 as BCE", () => {
    expect(formatYear(1969)).to.equal("1969");
    expect(formatYear(0)).to.equal("1 BCE");
    expect(formatYear(-3199, "BC")).to.equal("3200 BC");
  });

  it("reads TimelineJS 2 data as ELMS:LN exported it", () => {
    const events = fromTimelineJS({
      timeline: {
        headline: "History",
        date: [
          {
            startDate: "1969,7,20",
            endDate: "1969,7,20",
            headline: "Apollo 11",
            text: "<p>Moon</p>",
            asset: {
              media: "https://example.com/a.jpg",
              credit: "NASA",
              caption: "Buzz",
            },
          },
          { startDate: "", headline: "No date" },
        ],
      },
    });
    expect(events.length).to.equal(1);
    expect(events[0].start).to.equal("1969-07-20");
    expect(events[0].end).to.equal(null);
    expect(events[0].image).to.equal("https://example.com/a.jpg");
  });

  it("reads TimelineJS 3 and SIMILE data", () => {
    const tj3 = fromTimelineJS({
      events: [
        {
          start_date: { year: "1876", month: "3", day: "10" },
          end_date: { year: "1877" },
          text: { headline: "Telephone", text: "Call" },
        },
      ],
    });
    expect(tj3[0].start).to.equal("1876-03-10");
    expect(tj3[0].end).to.equal("1877");
    const simile = fromSimile({
      dateTimeFormat: "iso8601",
      events: [
        {
          start: "1440",
          title: "Press",
          description: "Books",
          link: "https://example.com",
        },
        { start: "1939", end: "1940", durationEvent: true, title: "Fair" },
        { title: "Missing start" },
      ],
    });
    expect(simile.length).to.equal(2);
    expect(simile[1].end).to.equal("1940");
  });

  it("writes events back out escaped, dropping unsafe addresses", () => {
    const out = eventsToHTML([
      {
        start: "-3200",
        title: "<b>Writing</b>",
        text: "a < b",
        image: "javascript:alert(1)",
        link: "https://example.com/?a=1&b=2",
      },
      { start: "1969-07-20", end: "1969-07-24", title: "Apollo" },
    ]);
    expect(out).to.contain('data-start="-3200"');
    expect(out).to.contain("3200 BCE");
    expect(out).to.contain("&lt;b&gt;Writing&lt;/b&gt;");
    expect(out).to.contain("a &lt; b");
    expect(out).to.not.contain("javascript:");
    expect(out).to.contain("a=1&amp;b=2");
    expect(out).to.contain('<time datetime="1969-07-20">');
    expect(out).to.contain('<time datetime="1969-07-24">');
    const keep = eventsToHTML(
      [{ start: "1990", title: "x", text: "<p>ok</p>" }],
      {
        sanitize: (s) => s.replace(/<script.*?<\/script>/g, ""),
      },
    );
    expect(keep).to.contain("<div><p>ok</p></div>");
  });
});

describe("timeline-player", () => {
  let element;
  beforeEach(async () => {
    element = await fixture(sample);
    await element.updateComplete;
  });

  it("reads the light DOM list in time order", () => {
    const events = readEvents(element);
    expect(events.map((e) => e.title)).to.deep.equal([
      "Writing",
      "World of Tomorrow",
      "Apollo 11",
    ]);
    expect(events[1].end.year).to.equal(1940);
    expect(events[1].dateText).to.equal("1939 – 1940");
  });

  it("draws a band event for every list item and opens the first", () => {
    const buttons = element.shadowRoot.querySelectorAll("button.event");
    expect(buttons.length).to.equal(3);
    expect(buttons[0].getAttribute("aria-current")).to.equal("true");
    expect(buttons[0].getAttribute("tabindex")).to.equal("0");
    expect(element.shadowRoot.querySelector(".card h3").textContent).to.equal(
      "Writing",
    );
    expect(element.shadowRoot.querySelectorAll(".tape").length).to.equal(1);
  });

  it("hides the list in bands and slides, and shows it in the list view", async () => {
    const slot = element.shadowRoot.querySelector(".list-slot");
    expect(getComputedStyle(slot).display).to.equal("none");
    element.view = "list";
    await element.updateComplete;
    expect(getComputedStyle(slot).display).to.not.equal("none");
    expect(element.shadowRoot.querySelector("button.event")).to.equal(null);
  });

  it("switches views from the header buttons, each with an icon and a label", async () => {
    const views = element.shadowRoot.querySelectorAll("button.view");
    expect(views.length).to.equal(3);
    views.forEach((b) => {
      expect(b.querySelector("simple-icon-lite")).to.exist;
      expect(b.textContent.trim().length).to.be.greaterThan(0);
    });
    views[1].click();
    await element.updateComplete;
    expect(element.view).to.equal("slides");
    expect(views[1].getAttribute("aria-pressed")).to.equal("true");
    expect(
      element.shadowRoot.querySelectorAll(".strip button").length,
    ).to.equal(3);
  });

  it("moves between events with the arrow keys, Home and End", async () => {
    const first = element.shadowRoot.querySelector(
      'button.event[data-index="0"]',
    );
    first.dispatchEvent(
      new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }),
    );
    await element.updateComplete;
    expect(element.activeIndex).to.equal(1);
    first.dispatchEvent(
      new KeyboardEvent("keydown", { key: "End", bubbles: true }),
    );
    await element.updateComplete;
    expect(element.activeIndex).to.equal(2);
    first.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Home", bubbles: true }),
    );
    await element.updateComplete;
    expect(element.activeIndex).to.equal(0);
  });

  it("steps through slides and announces the change", async () => {
    element.view = "slides";
    await element.updateComplete;
    let fired = null;
    element.addEventListener("timeline-player-change", (e) => {
      fired = e.detail.index;
    });
    const prev = element.shadowRoot.querySelector(
      '[data-testid="timeline-player-previous"]',
    );
    const next = element.shadowRoot.querySelector(
      '[data-testid="timeline-player-next"]',
    );
    expect(prev.disabled).to.equal(true);
    next.click();
    await element.updateComplete;
    expect(fired).to.equal(1);
    expect(element.shadowRoot.querySelector(".card h3").textContent).to.equal(
      "World of Tomorrow",
    );
  });

  it("puts previous and next in the header for bands and slides, not the list (haxtheweb/issues#3529)", async () => {
    const header = () =>
      element.shadowRoot.querySelector(".ddd-block-header .steps");
    expect(header()).to.exist;
    header()
      .querySelectorAll("button")
      .forEach((b) => {
        expect(b.querySelector("simple-icon-lite")).to.exist;
        expect(b.textContent.trim().length).to.be.greaterThan(0);
      });
    element.shadowRoot
      .querySelector('[data-testid="timeline-player-next"]')
      .click();
    await element.updateComplete;
    expect(element.activeIndex).to.equal(1);
    expect(header().querySelector(".count").textContent).to.contain("2");
    element.view = "slides";
    await element.updateComplete;
    expect(header()).to.exist;
    expect(element.shadowRoot.querySelector(".slide-nav")).to.equal(null);
    element.view = "list";
    await element.updateComplete;
    expect(header()).to.equal(null);
  });

  it("keeps its height as the reader steps between events (haxtheweb/issues#3529)", async () => {
    const el = await fixture(
      html`<timeline-player view="slides">
        <ol>
          <li>
            <time datetime="1900">1900</time>
            <h3>Short</h3>
            <p>One line.</p>
          </li>
          <li>
            <time datetime="1950">1950</time>
            <h3>Long</h3>
            <p>${"A much longer description of this event. ".repeat(20)}</p>
          </li>
        </ol>
      </timeline-player>`,
    );
    await el.updateComplete;
    el._select(1);
    await el.updateComplete;
    const tall = el.getBoundingClientRect().height;
    el._select(0);
    await el.updateComplete;
    expect(el.getBoundingClientRect().height).to.equal(tall);
  });

  it("opens an event's picture in a dialog for a closer look (haxtheweb/issues#3529)", async () => {
    const pixel =
      "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='40' height='20'/%3E";
    const el = await fixture(
      html`<timeline-player>
        <ol>
          <li>
            <time datetime="1900">1900</time>
            <h3>Pictured</h3>
            <img src="${pixel}" alt="A wide picture" />
          </li>
          <li>
            <time datetime="1950">1950</time>
            <h3>Not pictured</h3>
          </li>
        </ol>
      </timeline-player>`,
    );
    await el.updateComplete;
    const enlarge = el.shadowRoot.querySelector(
      '[data-testid="timeline-player-enlarge"]',
    );
    expect(enlarge.getAttribute("aria-label")).to.contain("A wide picture");
    enlarge.click();
    const dialog = el.shadowRoot.querySelector("dialog.zoom");
    await waitUntil(() => dialog.open);
    expect(dialog.querySelector("img").getAttribute("alt")).to.equal(
      "A wide picture",
    );
    await expect(el).shadowDom.to.be.accessible();
    el.shadowRoot
      .querySelector('[data-testid="timeline-player-zoom-close"]')
      .click();
    await waitUntil(() => !dialog.open);
    // an event without a picture keeps the picture's column, empty
    el._select(1);
    await el.updateComplete;
    expect(el.shadowRoot.querySelector(".card.has-media")).to.exist;
    expect(
      el.shadowRoot.querySelector('[data-testid="timeline-player-enlarge"]'),
    ).to.equal(null);
  });

  it("follows edits to the list", async () => {
    const li = document.createElement("li");
    li.innerHTML = '<time datetime="1991-08-06">1991</time><h3>The web</h3>';
    element.querySelector("ol").appendChild(li);
    await waitUntil(
      () => element.shadowRoot.querySelectorAll("button.event").length === 4,
      "the new event is drawn",
    );
  });

  it("opens with the active event in view, however wide the band", async () => {
    const el = await fixture(html`
      <div style="width: 480px">
        <timeline-player>
          <ol>
            <li data-start="-40000">
              <time>40,000 BCE</time>
              <h3>Cave walls</h3>
            </li>
            <li>
              <time datetime="1969">1969</time>
              <h3>Moon</h3>
            </li>
            <li>
              <time datetime="1971">1971</time>
              <h3>Email</h3>
            </li>
            <li>
              <time datetime="1991">1991</time>
              <h3>Web</h3>
            </li>
          </ol>
        </timeline-player>
      </div>
    `);
    const tp = el.querySelector("timeline-player");
    const inView = () => {
      const detail = tp.shadowRoot.querySelector(".detail");
      const btn = tp.shadowRoot.querySelector(
        `button.event[data-index="${tp.activeIndex}"]`,
      );
      if (!detail || !btn) {
        return false;
      }
      const d = detail.getBoundingClientRect();
      const b = btn.getBoundingClientRect();
      return b.left >= d.left && b.left <= d.right;
    };
    await waitUntil(inView, "the first event is in view");
    tp.activeIndex = 3;
    await waitUntil(inView, "the picked event scrolls into view", {
      timeout: 4000,
    });
  });

  it("clamps active-index to the events there are", async () => {
    element.activeIndex = 99;
    await element.updateComplete;
    await element.updateComplete;
    expect(element.activeIndex).to.equal(2);
  });

  it("passes the a11y audit in every view", async () => {
    await expect(element).shadowDom.to.be.accessible();
    element.view = "slides";
    await element.updateComplete;
    await expect(element).shadowDom.to.be.accessible();
    element.view = "list";
    await element.updateComplete;
    await expect(element).to.be.accessible();
  });

  describe("dark mode", () => {
    const root = document.documentElement;
    const body = document.body;
    let previous;
    beforeEach(() => {
      previous = {
        scheme: root.style.colorScheme,
        background: body.style.backgroundColor,
        color: body.style.color,
      };
      root.style.colorScheme = "dark";
      body.style.backgroundColor = "Canvas";
      body.style.color = "CanvasText";
    });
    afterEach(() => {
      root.style.colorScheme = previous.scheme;
      body.style.backgroundColor = previous.background;
      body.style.color = previous.color;
    });

    it("passes the a11y audit in dark mode", async () => {
      await expect(element).shadowDom.to.be.accessible();
      element.view = "slides";
      await element.updateComplete;
      await expect(element).shadowDom.to.be.accessible();
    });
  });
});

describe("timeline-player with no events", () => {
  it("says how to add them", async () => {
    const el = await fixture(html`<timeline-player></timeline-player>`);
    expect(el.shadowRoot.querySelector(".empty")).to.exist;
    await expect(el).shadowDom.to.be.accessible();
  });
});
