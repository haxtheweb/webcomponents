/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */

/**
 * Data helpers for timeline-player, kept free of the element so they run in
 * importers and tests (no DOM needed except readEvents).
 *
 * A timeline-player's events live in its light DOM as an ordinary list, so
 * the content reads fine with no JavaScript, in the static build and in a
 * screen reader:
 *
 *   <ol>
 *     <li>
 *       <time datetime="1969-07-20">July 20, 1969</time>
 *       <h3>Apollo 11 lands on the Moon</h3>
 *       <p>Details...</p>
 *     </li>
 *     <li data-start="-3200" data-end="-3000">
 *       <time>3200 BCE</time> to <time>3000 BCE</time>
 *       <h3>Writing appears in Mesopotamia</h3>
 *     </li>
 *   </ol>
 *
 * The first <time> is the start and the second the end; data-start and
 * data-end on the <li> win (HTML's datetime cannot hold years before 1; a
 * negative year there is BCE, so -3200 is 3200 BCE).
 * fromSimile() and fromTimelineJS() turn the data of the two timeline
 * libraries HAX content has come from into the same events, and
 * eventsToHTML() writes them back out as that list.
 */

const MONTH_DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

function isLeap(y) {
  return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
}

/**
 * Parse a date as timelines write it into a position in years.
 * Accepts 1969, 1969-07, 1969-07-20 (an ISO time after it is ignored),
 * -3200 (3200 BCE, as timelines write it: there is no year 0), "3200 BCE"
 * / "3200 BC" and
 * "1066 CE" / "AD 1066", a Date, or a number of years.
 * @param {*} input
 * @returns {{value:Number, year:Number, month:Number, day:Number}|null}
 *   year is astronomical (1 BCE is 0, 2 BCE is -1) and value is that year
 *   plus the fraction of it gone, for placing on a scale
 */
export function parseTimelineDate(input) {
  if (input === null || input === undefined || input === "") {
    return null;
  }
  if (input instanceof Date) {
    if (Number.isNaN(input.getTime())) {
      return null;
    }
    return fromParts(
      input.getUTCFullYear(),
      input.getUTCMonth() + 1,
      input.getUTCDate(),
    );
  }
  if (typeof input === "number") {
    if (!Number.isFinite(input)) {
      return null;
    }
    // a number is a year as written: negative is BCE
    const value = input < 0 ? input + 1 : input;
    return { value, year: Math.floor(value), month: 0, day: 0 };
  }
  let text = String(input).trim();
  if (text.length > 64) {
    return null;
  }
  let era = 1;
  const eraMatch = text.match(/^(?:(ad|ce)\s+)?(.*?)(?:\s*(bce|bc|ce|ad))?$/i);
  if (eraMatch) {
    text = eraMatch[2].trim();
    if (eraMatch[3] && /^bc/i.test(eraMatch[3])) {
      era = -1;
    }
  }
  text = text.replace(/,/g, "");
  const m = text.match(
    /^(-?\d{1,6})(?:-(\d{1,2})(?:-(\d{1,2}))?)?(?:[T\s].*)?$/,
  );
  if (!m) {
    return null;
  }
  let year = parseInt(m[1], 10);
  if (era === -1 || year < 0) {
    // 1 BCE is year 0 on the astronomical scale
    year = 1 - Math.abs(year);
  }
  const month = m[2] ? parseInt(m[2], 10) : 0;
  const day = m[3] ? parseInt(m[3], 10) : 0;
  if (month > 12 || day > 31) {
    return null;
  }
  return fromParts(year, month, day);
}

function fromParts(year, month, day) {
  let fraction = 0;
  if (month > 0) {
    const days = isLeap(year) ? 366 : 365;
    let before = 0;
    for (let i = 0; i < month - 1; i++) {
      before += MONTH_DAYS[i] + (i === 1 && isLeap(year) ? 1 : 0);
    }
    fraction = (before + Math.max(day, 1) - 1) / days;
  }
  return { value: year + fraction, year, month, day };
}

/**
 * Plain words for a year on the scale, used for tick labels only (event
 * dates show the text the author wrote).
 * @param {Number} year astronomical year
 * @param {String} bce the word for "before the common era"
 */
export function formatYear(year, bce = "BCE") {
  const y = Math.round(year);
  return y <= 0 ? `${1 - y} ${bce}` : `${y}`;
}

/**
 * Read the events from a timeline-player's light DOM.
 * @param {Element} host
 * @returns {Array<Object>} events in time order (list order breaks ties);
 *   each has start, end
 *   (parsed dates or null), the source <li>, its heading text and the nodes
 *   that make up its body (cloned when rendered)
 */
export function readEvents(host) {
  if (!host) {
    return [];
  }
  const list = Array.from(host.children).find(
    (el) => el.tagName === "OL" || el.tagName === "UL",
  );
  if (!list) {
    return [];
  }
  const events = [];
  Array.from(list.children).forEach((li) => {
    if (li.tagName !== "LI") {
      return;
    }
    const times = Array.from(li.querySelectorAll("time"));
    const startRaw =
      li.getAttribute("data-start") ||
      (times[0] &&
        (times[0].getAttribute("datetime") || times[0].textContent.trim()));
    const endRaw =
      li.getAttribute("data-end") ||
      (times[1] &&
        (times[1].getAttribute("datetime") || times[1].textContent.trim()));
    const start = parseTimelineDate(startRaw);
    if (!start) {
      return;
    }
    let end = parseTimelineDate(endRaw);
    if (end && end.value < start.value) {
      end = null;
    }
    const heading = li.querySelector("h2, h3, h4, h5, h6, strong");
    const dateText = times
      .map((t) => t.textContent.trim())
      .filter((t) => t)
      .join(" – ");
    const media = li.querySelector("img");
    const body = Array.from(li.childNodes).filter(
      (n) =>
        n !== heading &&
        !(n.nodeType === 1 && (n.tagName === "TIME" || n.contains(heading))) &&
        !(n.nodeType === 1 && media && n === media) &&
        !(n.nodeType === 3 && !n.textContent.trim()) &&
        !(n.nodeType === 3 && /^[\s–—-]*(to)?[\s–—-]*$/i.test(n.textContent)),
    );
    events.push({
      li,
      start,
      end,
      title: heading
        ? heading.textContent.trim()
        : dateText || String(startRaw),
      dateText: dateText || String(startRaw),
      media,
      body,
      color: li.getAttribute("data-color") || "",
    });
  });
  // timelines run in time order; the list order breaks ties
  return events
    .map((e, i) => ({ e, i }))
    .sort((a, b) => a.e.start.value - b.e.start.value || a.i - b.i)
    .map((x) => x.e);
}

/**
 * Events from MIT SIMILE Timeline JSON ({ dateTimeFormat, events: [{ start,
 * end, durationEvent, title, description, image, link, caption }] }).
 * @param {Object} data
 * @returns {Array<Object>} plain events for eventsToHTML
 */
export function fromSimile(data) {
  const list = data && Array.isArray(data.events) ? data.events : [];
  return list
    .map((e) => ({
      start: e.start,
      end: e.durationEvent === false ? null : e.end || e.earliestEnd || null,
      title: e.title || "",
      text: e.description || "",
      image: e.image || "",
      link: e.link || "",
      caption: e.caption || "",
      color: e.color || "",
    }))
    .filter((e) => parseTimelineDate(e.start));
}

// TimelineJS 2 dates are "1969,7,20"; TimelineJS 3 uses { year, month, day }
function timelineJSDate(d) {
  if (!d) {
    return null;
  }
  if (typeof d === "object") {
    if (d.year === undefined || d.year === "") {
      return null;
    }
    const y = parseInt(d.year, 10);
    const pad = (n) => String(parseInt(n, 10)).padStart(2, "0");
    return [
      String(y),
      d.month ? pad(d.month) : null,
      d.month && d.day ? pad(d.day) : null,
    ]
      .filter((p) => p !== null)
      .join("-");
  }
  const parts = String(d)
    .split(/[,/]/)
    .map((p) => p.trim())
    .filter((p) => p);
  if (!parts.length) {
    return null;
  }
  const pad = (n) => String(parseInt(n, 10)).padStart(2, "0");
  return [
    parts[0],
    parts[1] ? pad(parts[1]) : null,
    parts[2] ? pad(parts[2]) : null,
  ]
    .filter((p) => p !== null)
    .join("-");
}

/**
 * Events from TimelineJS data, version 2 ({ timeline: { date: [{ startDate,
 * endDate, headline, text, asset: { media, credit, caption } }] } }, as
 * ELMS:LN's views_timelinejs exported it) or version 3 ({ events: [{
 * start_date, end_date, text: { headline, text }, media: { url, credit,
 * caption } }] }).
 * @param {Object} data
 * @returns {Array<Object>} plain events for eventsToHTML
 */
export function fromTimelineJS(data) {
  if (!data) {
    return [];
  }
  let out = [];
  if (data.timeline && Array.isArray(data.timeline.date)) {
    out = data.timeline.date.map((e) => ({
      start: timelineJSDate(e.startDate),
      end: timelineJSDate(e.endDate),
      title: e.headline || "",
      text: e.text || "",
      image: (e.asset && e.asset.media) || "",
      credit: (e.asset && e.asset.credit) || "",
      caption: (e.asset && e.asset.caption) || "",
    }));
  } else if (Array.isArray(data.events)) {
    out = data.events.map((e) => ({
      start: timelineJSDate(e.start_date),
      end: timelineJSDate(e.end_date),
      title: (e.text && e.text.headline) || "",
      text: (e.text && e.text.text) || "",
      image: (e.media && e.media.url) || "",
      credit: (e.media && e.media.credit) || "",
      caption: (e.media && e.media.caption) || "",
    }));
  }
  return out
    .map((e) => (e.end === e.start ? { ...e, end: null } : e))
    .filter((e) => parseTimelineDate(e.start));
}

function escapeHTML(value) {
  return String(value === null || value === undefined ? "" : value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// only web and relative addresses survive an import; anything else
// (javascript:, data:) is dropped
function safeURL(value) {
  const v = String(value || "").trim();
  if (!v) {
    return "";
  }
  if (/^[a-z][a-z0-9+.-]*:/i.test(v) && !/^https?:/i.test(v)) {
    return "";
  }
  return v;
}

// datetime only holds years 1 and later; earlier dates go in data-start/-end
function datetimeFor(raw) {
  const d = parseTimelineDate(raw);
  if (!d || d.year < 1) {
    return null;
  }
  const pad = (n) => String(n).padStart(2, "0");
  return [
    String(d.year).padStart(4, "0"),
    d.month ? pad(d.month) : null,
    d.month && d.day ? pad(d.day) : null,
  ]
    .filter((p) => p !== null)
    .join("-");
}

function labelFor(raw, bce) {
  const d = parseTimelineDate(raw);
  if (!d) {
    return escapeHTML(raw);
  }
  if (d.year < 1) {
    return `${1 - d.year} ${bce}`;
  }
  return escapeHTML(String(raw));
}

/**
 * Write plain events (from fromSimile / fromTimelineJS) as timeline-player
 * light DOM. Every value is escaped as text, and only http(s) and relative
 * image and link addresses are kept. A description is plain text unless
 * options.sanitize is given (TimelineJS text is HTML): its return value is
 * placed as is, so it must be a full sanitizer such as HAX's
 * sanitizeHTMLString.
 * @param {Array<Object>} events
 * @param {Object} [options]
 * @param {String} [options.headingLevel] "h3" by default
 * @param {String} [options.bce] word for before the common era
 * @param {Function} [options.sanitize] keeps a description's markup: called
 *   with the description, returns safe HTML
 * @returns {String} an <ol> of <li> events
 */
export function eventsToHTML(events, options = {}) {
  const h = /^h[2-6]$/.test(options.headingLevel || "")
    ? options.headingLevel
    : "h3";
  const bce = options.bce || "BCE";
  const items = (events || []).map((e) => {
    const attrs = [];
    const startDT = datetimeFor(e.start);
    const endDT = e.end ? datetimeFor(e.end) : null;
    // before year 1, written the way timelines write it: -3200 is 3200 BCE
    const asWritten = (raw) => String(parseTimelineDate(raw).year - 1);
    if (!startDT) {
      attrs.push(`data-start="${escapeHTML(asWritten(e.start))}"`);
    }
    if (e.end && !endDT && parseTimelineDate(e.end)) {
      attrs.push(`data-end="${escapeHTML(asWritten(e.end))}"`);
    }
    if (e.color) {
      attrs.push(`data-color="${escapeHTML(e.color)}"`);
    }
    const time = (raw, dt) =>
      dt
        ? `<time datetime="${dt}">${labelFor(raw, bce)}</time>`
        : `<time>${labelFor(raw, bce)}</time>`;
    let html = `<li${attrs.length ? " " + attrs.join(" ") : ""}>`;
    html += time(e.start, startDT);
    if (e.end && parseTimelineDate(e.end)) {
      html += ` – ${time(e.end, endDT)}`;
    }
    html += `<${h}>${escapeHTML(e.title)}</${h}>`;
    const image = safeURL(e.image);
    const link = safeURL(e.link);
    if (image) {
      html += `<img src="${escapeHTML(image)}" alt="${escapeHTML(e.caption || "")}" loading="lazy">`;
    }
    if (e.text) {
      html +=
        typeof options.sanitize === "function"
          ? `<div>${options.sanitize(String(e.text))}</div>`
          : `<p>${escapeHTML(e.text)}</p>`;
    }
    if (e.caption || e.credit) {
      html += `<p><small>${escapeHTML([e.caption, e.credit].filter((x) => x).join(" · "))}</small></p>`;
    }
    if (link) {
      html += `<p><a href="${escapeHTML(link)}">${escapeHTML(link)}</a></p>`;
    }
    return html + "</li>";
  });
  return `<ol>${items.join("")}</ol>`;
}
