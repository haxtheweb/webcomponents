import { html, fixture, expect, waitUntil } from "@open-wc/testing";
import "../business-profile.js";
import "../lib/business-hours.js";
import "../lib/business-location.js";
import { BusinessProfileStore, DAYS } from "../lib/business-profile-state.js";

const hours = JSON.stringify(
  DAYS.map((day) => ({ day, open: "00:00", close: "23:59" })),
);

describe("business-profile", () => {
  let element;
  beforeEach(async () => {
    element = await fixture(html`
      <business-profile
        name="Pizzeria Bella"
        phone="(555) 123-4567"
        street="100 Example Street"
        locality="Springfield"
        region="PA"
        postal-code="16801"
        time-zone="UTC"
        hours="${hours}"
        order-links='[{"label":"Order on DoorDash","url":"https://www.doordash.com/"}]'
      ></business-profile>
    `);
  });

  it("shows the facts as a summary card", () => {
    const text = element.shadowRoot.textContent;
    expect(text).to.contain("Pizzeria Bella");
    expect(text).to.contain("100 Example Street, Springfield, PA, 16801");
    expect(text).to.contain("Order on DoorDash");
  });

  it("is the profile everything else shows", () => {
    expect(BusinessProfileStore.data.name).to.equal("Pizzeria Bella");
    expect(BusinessProfileStore.data.hours).to.have.length(7);
  });

  it("passes the a11y audit", async () => {
    await expect(element).shadowDom.to.be.accessible();
  });
});

describe("business-hours", () => {
  beforeEach(() => {
    BusinessProfileStore.set({
      name: "Bella",
      timeZone: "UTC",
      hours: DAYS.map((day) => ({ day, open: "00:00", close: "23:59" })),
      orderLinks: [],
    });
  });

  it("says open now and lists the week", async () => {
    const el = await fixture(html`<business-hours></business-hours>`);
    await waitUntil(() => el.shadowRoot.querySelector(".status"));
    expect(el.shadowRoot.querySelector(".status").textContent).to.contain(
      "Open now",
    );
    expect(el.shadowRoot.querySelectorAll("tbody tr")).to.have.length(7);
    expect(el.shadowRoot.querySelectorAll("tr.today")).to.have.length(1);
    await expect(el).shadowDom.to.be.accessible();
  });

  it("shows only today's line when compact", async () => {
    const el = await fixture(html`<business-hours compact></business-hours>`);
    await waitUntil(() => el.shadowRoot.querySelector(".status"));
    expect(el.shadowRoot.querySelector("table")).to.equal(null);
  });

  it("follows the profile when it changes", async () => {
    const el = await fixture(html`<business-hours compact></business-hours>`);
    BusinessProfileStore.set({
      name: "Bella",
      timeZone: "UTC",
      hours: DAYS.map((day) => ({ day, open: "", close: "" })),
      orderLinks: [],
    });
    await waitUntil(
      () =>
        el.shadowRoot.querySelector(".status") &&
        el.shadowRoot
          .querySelector(".status")
          .textContent.includes("Closed now"),
    );
  });
});

describe("business-location", () => {
  beforeEach(() => {
    BusinessProfileStore.set({
      name: "Pizzeria Bella",
      phone: "(555) 123-4567",
      street: "100 Example Street",
      locality: "Springfield",
      region: "PA",
      postalCode: "16801",
      hours: [],
      orderLinks: [],
    });
  });

  it("shows the address with directions and call links", async () => {
    const el = await fixture(html`<business-location></business-location>`);
    await waitUntil(() => el.shadowRoot.querySelector("address"));
    const links = [...el.shadowRoot.querySelectorAll("a.action")];
    expect(links[0].getAttribute("href")).to.contain(
      "https://www.google.com/maps/dir/",
    );
    expect(links[0].getAttribute("rel")).to.equal("noopener noreferrer");
    expect(links[1].getAttribute("href")).to.equal("tel:5551234567");
  });

  it("asks before loading the map from Google", async () => {
    const el = await fixture(
      html`<business-location show-map></business-location>`,
    );
    await waitUntil(() => el.shadowRoot.querySelector(".map"));
    expect(el.shadowRoot.querySelector(".map iframe")).to.equal(null);
  });

  it("draws no map when show-map is off", async () => {
    const el = await fixture(html`<business-location></business-location>`);
    await waitUntil(() => el.shadowRoot.querySelector("address"));
    expect(el.shadowRoot.querySelector(".map")).to.equal(null);
    await expect(el).shadowDom.to.be.accessible();
  });
});
