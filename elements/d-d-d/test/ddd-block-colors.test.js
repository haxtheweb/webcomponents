import { fixture, expect, html, waitUntil } from "@open-wc/testing";
import "../d-d-d.js";
import "../../bullet-check-list/bullet-check-list.js";
import "../../career-timeline/career-timeline.js";
import "../../ics-render/ics-render.js";
import "../../lrndesign-sidenote/lrndesign-sidenote.js";
import "../../media-playlist/media-playlist.js";
import "../../media-quote/media-quote.js";
import "../../play-list/play-list.js";
import "../../radar-chart/radar-chart.js";
import "../../self-reflective-nudge/self-reflective-nudge.js";
import "../../sheet-music/sheet-music.js";
import "../../slide-deck/slide-deck.js";
import "../../timeline-player/timeline-player.js";
import "../../vcf-render/vcf-render.js";

const PRIMARIES = Array.from({ length: 26 }, (_, i) => String(i));
const ACCENTS = Array.from({ length: 15 }, (_, i) => String(i));

const pen = globalThis.document
  .createElement("canvas")
  .getContext("2d", { willReadFrequently: true });
const rgb = (color) => {
  pen.clearRect(0, 0, 1, 1);
  pen.fillStyle = color;
  pen.fillRect(0, 0, 1, 1);
  return [...pen.getImageData(0, 0, 1, 1).data].slice(0, 3);
};
const luminance = (color) => {
  const [r, g, b] = rgb(color).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (ink, ground) => {
  if (ground === "rgba(0, 0, 0, 0)") {
    return 0;
  }
  const [dark, light] = [luminance(ink), luminance(ground)].sort(
    (a, b) => a - b,
  );
  return (light + 0.05) / (dark + 0.05);
};
const style = (el) => globalThis.getComputedStyle(el);
const same = (a, b) => expect(rgb(a).join()).to.equal(rgb(b).join());

const ics = [
  "BEGIN:VCALENDAR",
  "VERSION:2.0",
  "BEGIN:VEVENT",
  "UID:1",
  "DTSTART:20261015T180000Z",
  "DTEND:20261015T190000Z",
  "SUMMARY:Kickoff",
  "END:VEVENT",
  "END:VCALENDAR",
].join("\r\n");
const vcf = [
  "BEGIN:VCARD",
  "VERSION:3.0",
  "N:Doe;John;;;",
  "FN:John Doe",
  "TITLE:Director",
  "END:VCARD",
].join("\r\n");
const deck = `data:application/json,${encodeURIComponent(
  JSON.stringify({
    title: "Deck",
    slides: [
      { number: 1, title: "One", text: "First" },
      { number: 2, title: "Two", text: "Second" },
    ],
  }),
)}`;
const BLOCKS = {
  "bullet-check-list": html`<bullet-check-list
    title="List"
    status="info"
  ></bullet-check-list>`,
  "ics-render": html`<ics-render
    element-visible
    title="Dates"
    .calendarData="${ics}"
  ></ics-render>`,
  "lrndesign-sidenote": html`<lrndesign-sidenote label="Note"
    ><p>Text</p></lrndesign-sidenote
  >`,
  "media-playlist": html`<media-playlist
    ><video-player media-title="One" source="a.mp4"></video-player
  ></media-playlist>`,
  "play-list": html`<play-list
    ><p>One</p>
    <p>Two</p></play-list
  >`,
  "radar-chart": html`<radar-chart
    title="Chart"
    scores="3,2,4,3,2"
  ></radar-chart>`,
  "self-reflective-nudge": html`<self-reflective-nudge
    input="grade"
    prompt="How did it go?"
  ></self-reflective-nudge>`,
  "sheet-music": html`<sheet-music></sheet-music>`,
  "slide-deck": html`<slide-deck source="${deck}"></slide-deck>`,
  "timeline-player": html`<timeline-player title="Ideas"
    ><ol>
      <li>
        <time datetime="1969">1969</time>
        <h3>Apollo 11</h3>
      </li>
    </ol></timeline-player
  >`,
  "vcf-render": html`<vcf-render
    element-visible
    title="People"
    .contactData="${vcf}"
  ></vcf-render>`,
};
// what each block offers under Colors
const PRIMARY = Object.keys(BLOCKS).filter(
  (t) => !["lrndesign-sidenote", "timeline-player"].includes(t),
);
const ACCENT = [
  "ics-render",
  "lrndesign-sidenote",
  "media-playlist",
  "slide-deck",
  "timeline-player",
  "vcf-render",
];

async function block(tag, scheme = "light") {
  const wrap = await fixture(
    // a page sets its text colour in its own scheme, as every theme does
    html`<div
      style="color-scheme: ${scheme}; color: ${
        scheme === "dark" ? "#fff" : "#262626"
      }"
    >
      ${BLOCKS[tag]}
    </div>`,
  );
  const el = wrap.querySelector(tag);
  await waitUntil(
    () => el.shadowRoot.querySelector(".ddd-block-header"),
    `${tag} drew no header`,
    { timeout: 5000 },
  );
  const sheet = new CSSStyleSheet();
  sheet.replaceSync("*, :host { transition: none !important; }");
  el.shadowRoot.adoptedStyleSheets = [
    ...el.shadowRoot.adoptedStyleSheets,
    sheet,
  ];
  return { el, q: (s) => el.shadowRoot.querySelector(s) };
}

describe("Colors settings on content blocks", () => {
  for (const scheme of ["light", "dark"]) {
    for (const tag of PRIMARY) {
      it(`${tag}: every Primary colours the chip, readably (${scheme})`, async () => {
        const { el, q } = await block(tag, scheme);
        const low = [];
        for (const n of PRIMARIES) {
          el.setAttribute("data-primary", n);
          const chip = style(q(".ddd-block-chip"));
          same(
            chip.backgroundColor,
            style(el).getPropertyValue(`--ddd-primary-${n}`),
          );
          const r = ratio(chip.color, chip.backgroundColor);
          if (r < 4.5) {
            low.push(`${n} ${r.toFixed(2)}`);
          }
        }
        expect(low.join("; ")).to.equal("");
      });
    }
    for (const tag of ACCENT) {
      it(`${tag}: every Accent colours the header, readably (${scheme})`, async () => {
        const { el, q } = await block(tag, scheme);
        const low = [];
        for (const n of ACCENTS) {
          el.setAttribute("data-accent", n);
          const ground = style(q(".ddd-block-header")).backgroundColor;
          same(ground, style(el).getPropertyValue(`--ddd-accent-${n}`));
          el.shadowRoot
            .querySelectorAll(".ddd-block-header :is(span, button, a)")
            .forEach((text) => {
              // the chip and a pressed button have their own fill; a disabled
              // button is exempt
              if (
                text.closest(
                  ".ddd-block-chip, [aria-pressed='true'], [aria-expanded='true'], [aria-current], [disabled], [aria-disabled='true']",
                )
              ) {
                return;
              }
              const r = ratio(style(text).color, ground);
              if (r < 4.5) {
                low.push(
                  `${n} ${text.localName}.${text.className} ${r.toFixed(2)}`,
                );
              }
            });
        }
        expect(low.join("; ")).to.equal("");
      });
    }
  }

  it("a checklist status with a meaning wins over Primary", async () => {
    const { el, q } = await block("bullet-check-list");
    el.setAttribute("status", "stop");
    await el.updateComplete;
    const stop = style(q(".ddd-block-chip")).backgroundColor;
    el.setAttribute("data-primary", "17");
    expect(style(q(".ddd-block-chip")).backgroundColor).to.equal(stop);
  });

  it("Primary does not tint a slide deck's text", async () => {
    const { el, q } = await block("slide-deck");
    const text = style(q(".ddd-block")).color;
    el.setAttribute("data-primary", "0");
    expect(style(q(".ddd-block")).color).to.equal(text);
  });

  it("media-quote: Primary colours the rule and wins over Accent", async () => {
    const el = await fixture(
      html`<media-quote quote="A quote" data-accent="4"></media-quote>`,
    );
    const rule = () =>
      style(el.shadowRoot.querySelector(".text-overlay")).boxShadow;
    const accent = rule();
    el.setAttribute("data-primary", "12");
    expect(rule()).to.not.equal(accent);
  });

  it("career-timeline: Primary is the frame, Accent the surface", async () => {
    const wrap = await fixture(
      html`<div style="color-scheme: dark">
        <career-timeline
          ><career-org-item organization="HAX"></career-org-item
        ></career-timeline>
      </div>`,
    );
    const el = wrap.querySelector("career-timeline");
    const job = el.querySelector("career-org-item");
    await waitUntil(() => job.shadowRoot.querySelector("h3"));
    const frame = el.shadowRoot.querySelector(".wrapper");
    el.setAttribute("data-primary", "12");
    same(
      style(frame).borderTopColor,
      style(el).getPropertyValue("--ddd-primary-12"),
    );
    const low = [];
    for (const n of ACCENTS) {
      el.setAttribute("data-accent", n);
      const ground = style(frame).backgroundColor;
      same(ground, style(el).getPropertyValue(`--ddd-accent-${n}`));
      for (const text of [
        job.shadowRoot.querySelector("h3"),
        job.shadowRoot.querySelector(".org"),
      ]) {
        const r = ratio(style(text).color, ground);
        if (r < 4.5) {
          low.push(`${n} ${text.localName} ${r.toFixed(2)}`);
        }
      }
    }
    expect(low.join("; ")).to.equal("");
  });
});
