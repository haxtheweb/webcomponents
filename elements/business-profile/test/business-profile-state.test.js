import { expect } from "@open-wc/testing";
import {
  BusinessProfileStore,
  DAYS,
  profileFromElement,
  telHref,
  addressLine,
  directionsHref,
  safeHref,
  toMinutes,
  openState,
} from "../lib/business-profile-state.js";

const allDay = DAYS.map((day) => ({ day, open: "00:00", close: "23:59" }));
const closed = DAYS.map((day) => ({ day, open: "", close: "" }));

describe("business-profile-state", () => {
  it("reads the profile from a business-profile tag's attributes", () => {
    const el = globalThis.document.createElement("div");
    el.setAttribute("name", "Pizzeria Bella");
    el.setAttribute("postal-code", "16801");
    el.setAttribute(
      "hours",
      JSON.stringify([{ day: "monday", open: "11:00", close: "21:00" }]),
    );
    el.setAttribute("order-links", "not json");
    const p = profileFromElement(el);
    expect(p.name).to.equal("Pizzeria Bella");
    expect(p.postalCode).to.equal("16801");
    expect(p.hours).to.have.length(1);
    expect(p.orderLinks).to.deep.equal([]);
  });

  it("builds call, address and directions links", () => {
    const p = {
      name: "Bella",
      street: "100 Example St",
      locality: "Springfield",
      region: "PA",
      postalCode: "16801",
    };
    expect(telHref("(555) 123-4567")).to.equal("tel:5551234567");
    expect(telHref("")).to.equal("");
    expect(addressLine(p)).to.equal("100 Example St, Springfield, PA, 16801");
    expect(directionsHref(p)).to.contain(
      "https://www.google.com/maps/dir/?api=1&destination=",
    );
    expect(directionsHref({})).to.equal("");
  });

  it("only lets web, phone, mail and site-relative links through", () => {
    expect(safeHref("https://example.com/order")).to.equal(
      "https://example.com/order",
    );
    expect(safeHref("files/menu.pdf")).to.equal("files/menu.pdf");
    expect(safeHref("/menu")).to.equal("/menu");
    expect(safeHref("javascript:alert(1)")).to.equal("");
    expect(safeHref("//evil.example")).to.equal("");
    expect(safeHref("data:text/html,x")).to.equal("");
  });

  it("reads 24 hour times", () => {
    expect(toMinutes("11:30")).to.equal(690);
    expect(toMinutes("bad")).to.equal(null);
  });

  it("is open when every day is open all day", () => {
    expect(openState({ hours: allDay, timeZone: "UTC" }).open).to.equal(true);
  });

  it("is closed with no next opening when every day is closed", () => {
    const s = openState({ hours: closed, timeZone: "UTC" });
    expect(s.open).to.equal(false);
    expect(s.nextTime).to.equal(undefined);
  });

  it("shares one store and tells listeners when the profile changes", () => {
    let seen = null;
    const listen = (e) => {
      seen = e.detail;
    };
    BusinessProfileStore.addEventListener("change", listen);
    BusinessProfileStore.set({ name: "Bella", hours: [], orderLinks: [] });
    BusinessProfileStore.removeEventListener("change", listen);
    expect(seen.name).to.equal("Bella");
    const ld = JSON.parse(
      globalThis.document.head.querySelector("script#business-profile-ld")
        .textContent,
    );
    expect(ld["@type"]).to.equal("Restaurant");
    expect(ld.name).to.equal("Bella");
  });
});
