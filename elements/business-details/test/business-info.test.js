import { expect } from "@open-wc/testing";
import {
  parseHours,
  openState,
  nowIn,
  groupWeek,
  formatMinutes,
  phoneHref,
  directionsHref,
  structuredData,
} from "../lib/business-info.js";

const h = (hours, minutes = 0) => hours * 60 + minutes;
const day = (text, d, lang = "en") => parseHours(text, lang).days[d];

describe("business hours, as people write them", () => {
  it("reads days and times", () => {
    const { days, unread } = parseHours(
      "Mon-Thu 11am-9pm; Fri, Sat 11am-11pm; Sun closed",
      "en",
    );
    expect(unread).to.deep.equal([]);
    expect(days[1]).to.deep.equal([[h(11), h(21)]]);
    expect(days[4]).to.deep.equal([[h(11), h(21)]]);
    expect(days[6]).to.deep.equal([[h(11), h(23)]]);
    expect(days[0]).to.deep.equal([]);
  });

  [
    ["Mon 9-5", [[h(9), h(17)]]],
    ["Mon 11-9pm", [[h(11), h(21)]]],
    ["Mon 5-9pm", [[h(17), h(21)]]],
    ["Mon 11am-9", [[h(11), h(21)]]],
    ["Monday: 9:30 am – 5 p.m.", [[h(9, 30), h(17)]]],
    ["mo 09:00-17:30", [[h(9), h(17, 30)]]],
    ["Weekdays noon-midnight", [[h(12), h(24)]]],
    ["Daily 5pm-2am", [[h(17), h(26)]]],
    ["Fri-Mon 8am-1pm", [[h(8), h(13)]]],
    [
      "Mon 11:30am-2pm, 5pm-10pm",
      [
        [h(11, 30), h(14)],
        [h(17), h(22)],
      ],
    ],
    ["9am-5pm", [[h(9), h(17)]]],
    ["Daily 9am-5pm\nMon closed", []],
  ].forEach(([text, expected]) => {
    it(`reads "${text.replace("\n", " / ")}"`, () => {
      expect(day(text, 1)).to.deep.equal(expected);
    });
  });

  it("reads day names in the page's language", () => {
    expect(day("lunes 9:00-17:00", 1, "es")).to.deep.equal([[h(9), h(17)]]);
    expect(day("Mittwoch 9:00-17:00", 3, "de")).to.deep.equal([[h(9), h(17)]]);
  });

  it("keeps what it can't read, and says nothing about those days", () => {
    const { days, unread } = parseHours(
      "By appointment; Mon 9am-25pm; Someday 9am-5pm; Tue 9am-5pm",
      "en",
    );
    expect(unread).to.deep.equal([
      "By appointment",
      "Mon 9am-25pm",
      "Someday 9am-5pm",
    ]);
    expect(days[1]).to.equal(null);
    expect(days[2]).to.deep.equal([[h(9), h(17)]]);
  });
});

describe("open now", () => {
  const { days } = parseHours(
    "Mon-Thu 11am-2pm, 5pm-9pm; Fri 11am-1am; Sat-Sun closed",
    "en",
  );
  const at = (d, minutes) => openState(days, { day: d, minutes });

  it("is open until the next close", () => {
    expect(at(1, h(12))).to.include({ open: true, at: h(14) });
    expect(at(1, h(20, 59))).to.include({ open: true, at: h(21) });
  });
  it("says when it opens later today, tomorrow or on another day", () => {
    expect(at(1, h(15))).to.include({ open: false, at: h(17), inDays: 0 });
    expect(at(1, h(21))).to.include({ open: false, at: h(11), inDays: 1 });
    expect(at(6, h(12))).to.include({ open: false, day: 1, inDays: 2 });
  });
  it("stays open past midnight", () => {
    expect(at(6, h(0, 30))).to.include({ open: true, at: h(1) });
    expect(at(6, h(1))).to.include({ open: false });
  });
  it("wraps to next week, and is silent with no hours at all", () => {
    const sunday = parseHours("Sun 9am-10am", "en").days;
    expect(openState(sunday, { day: 0, minutes: h(11) })).to.include({
      open: false,
      inDays: 7,
    });
    expect(openState(Array(7).fill([]), { day: 0, minutes: 0 })).to.equal(null);
  });
  it("uses the business's own time zone", () => {
    const when = new Date("2026-07-06T02:30:00Z");
    expect(nowIn("America/New_York", when)).to.deep.equal({
      day: 0,
      minutes: h(22, 30),
    });
    expect(nowIn("Asia/Tokyo", when)).to.deep.equal({
      day: 1,
      minutes: h(11, 30),
    });
    expect(nowIn("Not/AZone", when).day).to.be.within(0, 6);
  });
});

describe("how details are written out", () => {
  it("puts days with the same hours in one row, Monday first", () => {
    const rows = groupWeek(parseHours("Mon-Fri 9-5; Sat 10am-2pm", "en").days);
    expect(rows.map((r) => r.days)).to.deep.equal([[1, 2, 3, 4, 5], [6], [0]]);
  });
  it("formats times for the language", () => {
    expect(formatMinutes(h(21), "en-US")).to.match(/^9\sPM$/);
    expect(formatMinutes(h(21, 30), "en-US")).to.match(/^9:30\sPM$/);
    expect(formatMinutes(h(21), "de")).to.contain("21:00");
  });
  it("makes links from the phone and the address", () => {
    expect(phoneHref("(555) 010-0142")).to.equal("tel:5550100142");
    expect(phoneHref("ask inside")).to.equal("");
    expect(directionsHref({ street: "1 A St & B", city: "C" })).to.contain(
      "destination=1%20A%20St%20%26%20B%2C%20C",
    );
    expect(directionsHref({ name: "No address" })).to.equal("");
  });
  it("writes schema.org data", () => {
    const data = structuredData({
      name: "Bella Notte",
      kind: "Restaurant",
      hours: "Fri 5pm-2am",
      street: "12 Main Street",
    });
    expect(data["@type"]).to.equal("Restaurant");
    expect(data.openingHoursSpecification).to.deep.equal([
      {
        "@type": "OpeningHoursSpecification",
        dayOfWeek: "Friday",
        opens: "17:00",
        closes: "02:00",
      },
    ]);
  });
});
