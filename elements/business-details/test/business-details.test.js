import { expect, fixture, html, nextFrame } from "@open-wc/testing";
import "../business-details.js";
import "../lib/business-hours.js";
import "../lib/business-location.js";
import "../lib/business-reviews.js";
import "../lib/price-list.js";

const LD = "#business-details-structured-data";
const page = () =>
  fixture(html`
    <main>
      <h1>A page</h1>
      <business-hours></business-hours>
      <business-location></business-location>
      <business-details
        name="Bella Notte"
        kind="Restaurant"
        phone="(555) 010-0142"
        email="hello@example.com"
        street="12 Main Street"
        city="Bellefonte"
        region="PA"
        postal-code="16823"
        hours="Daily 12am-11:59pm"
        order-link="https://example.com/order"
      ></business-details>
    </main>
  `);
const settle = async (el) => {
  await nextFrame();
  await el.updateComplete;
  await nextFrame();
};

describe("business blocks", () => {
  it("show the details from the one block that holds them", async () => {
    const main = await page();
    const hours = main.querySelector("business-hours");
    const place = main.querySelector("business-location");
    await settle(place);
    expect(hours.shadowRoot.querySelectorAll(".row").length).to.equal(1);
    expect(hours.shadowRoot.querySelector(".status.open")).to.exist;
    expect(place.shadowRoot.textContent).to.contain("12 Main Street");
    main.querySelector("business-details").setAttribute("street", "9 Elm");
    await settle(place);
    await settle(place);
    expect(place.shadowRoot.textContent).to.contain("9 Elm");
  });

  it("link to call, write, find and order", async () => {
    const main = await page();
    const links = [
      ...main
        .querySelector("business-details")
        .shadowRoot.querySelectorAll("a"),
    ].map((a) => a.getAttribute("href"));
    expect(links).to.include("tel:5550100142");
    expect(links).to.include("mailto:hello@example.com");
    expect(links).to.include("https://example.com/order");
    expect(links.some((l) => l.includes("google.com/maps/dir"))).to.equal(true);
  });

  it("never draw a link that runs a script", async () => {
    const el = await fixture(
      html`<business-details
        name="A"
        order-link="javascript:alert(1)"
      ></business-details>`,
    );
    expect(el.shadowRoot.querySelector("a")).to.not.exist;
  });

  it("ask nothing of the map's host before consent", async () => {
    const main = await page();
    const place = main.querySelector("business-location");
    await settle(place);
    expect(place.shadowRoot.querySelector("iframe")).to.not.exist;
    expect(place.shadowRoot.querySelector("hax-consent-gate")).to.exist;
  });

  it("write search engine data while they are on the page", async () => {
    const main = await page();
    const tag = () => document.head.querySelector(LD);
    expect(JSON.parse(tag().textContent)).to.include({
      "@type": "Restaurant",
      name: "Bella Notte",
    });
    main.querySelector("business-details").remove();
    expect(tag()).to.not.exist;
  });

  it("say what to add when there are no details", async () => {
    const el = await fixture(html`<business-hours></business-hours>`);
    await settle(el);
    expect(el.shadowRoot.querySelector(".hint")).to.exist;
  });

  it("show hours they can't read as they were written", async () => {
    const el = await fixture(
      html`<business-details
        name="A"
        hours="By appointment"
      ></business-details>`,
    );
    await settle(el);
    expect(el.shadowRoot.querySelector(".as-written").textContent).to.equal(
      "By appointment",
    );
    expect(el.shadowRoot.querySelector(".status")).to.not.exist;
  });

  it("save nothing they worked out into the page", async () => {
    const main = await page();
    const el = main.querySelector("business-details");
    await settle(el);
    expect(el.hasAttribute("info")).to.equal(false);
    expect(el.hasAttribute("now")).to.equal(false);
  });

  it("pass the a11y audit", async () => {
    const main = await page();
    await settle(main.querySelector("business-details"));
    await expect(main).to.be.accessible();
  });
});

describe("business-reviews", () => {
  const make = (link) =>
    fixture(html`
      <main>
        <h1>A page</h1>
        <business-reviews heading="What people say">
          <person-testimonial name="Dana" rating="5"
            ><p>Good pie.</p></person-testimonial
          >
        </business-reviews>
        <business-details
          name="Bella Notte"
          review-link="${link}"
          review-site="Google"
        ></business-details>
      </main>
    `);

  it("links to all of the reviews, from the details block", async () => {
    const main = await make("https://example.com/reviews");
    const el = main.querySelector("business-reviews");
    await settle(el);
    const a = el.shadowRoot.querySelector("a");
    expect(a.getAttribute("href")).to.equal("https://example.com/reviews");
    expect(a.textContent.trim()).to.equal("Read our reviews on Google");
    await expect(main).to.be.accessible();
  });

  it("never draws a link that runs a script", async () => {
    const main = await make("javascript:alert(1)");
    const el = main.querySelector("business-reviews");
    await settle(el);
    expect(el.shadowRoot.querySelector("a")).to.not.exist;
  });

  it("draws cards in a row at the same height", async () => {
    const el = await fixture(html`
      <business-reviews style="width: 800px">
        <person-testimonial name="Dana" rating="5"
          ><p>Good pie, good people, and they remembered my name.</p>
          <p>Twice.</p></person-testimonial
        >
        <person-testimonial><p>Good.</p></person-testimonial>
      </business-reviews>
    `);
    await settle(el);
    const [a, b] = [...el.querySelectorAll("person-testimonial")].map((t) =>
      t.shadowRoot.querySelector(".card").getBoundingClientRect(),
    );
    expect(a.top).to.equal(b.top);
    expect(a.height).to.be.closeTo(b.height, 0.5);
  });

  it("writes no review data for search engines", async () => {
    await make("https://example.com/reviews");
    const text = document.head.querySelector(LD).textContent;
    expect(text).to.not.match(/review|rating/i);
  });
});

describe("price-list", () => {
  it("is a list of names and prices, and passes the a11y audit", async () => {
    const el = await fixture(html`
      <price-list heading="Pizza" intro="14 inches" columns="2">
        <price-list-item name="Margherita" price="$14" note="vegetarian"
          ><p>Tomato and basil.</p></price-list-item
        >
        <price-list-item name="Clam" price="$19" sold-out></price-list-item>
      </price-list>
    `);
    const items = el.querySelectorAll("price-list-item");
    await items[1].updateComplete;
    expect(el.shadowRoot.querySelector("h2").textContent).to.equal("Pizza");
    expect(items[0].shadowRoot.querySelector(".price").textContent).to.equal(
      "$14",
    );
    expect(items[1].shadowRoot.querySelector(".note").textContent).to.contain(
      "Sold out",
    );
    await expect(el).to.be.accessible();
  });

  it("is only a list item inside a list", async () => {
    const el = await fixture(html`
      <div>
        <price-list heading="Pizza"></price-list>
        <price-list-item name="Margherita" price="$14"></price-list-item>
      </div>
    `);
    const item = el.querySelector("price-list-item");
    expect(item.hasAttribute("role")).to.equal(false);
    await expect(item).to.be.accessible();
    el.querySelector("price-list").append(item);
    expect(item.getAttribute("role")).to.equal("listitem");
    el.append(item);
    expect(item.hasAttribute("role")).to.equal(false);
  });
});
