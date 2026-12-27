globalThis.process = globalThis.process || {
  env: {
    NODE_ENV: "development",
  },
};
import { fixture, expect, html, waitUntil, nextFrame } from "@open-wc/testing";
import { setViewport } from "@web/test-runner-commands";
import { MainStreetTheme } from "../main-street-theme.js";
import "@haxtheweb/business-details/business-details.js";

const details = (order = "https://example.com/order") =>
  fixture(html`
    <business-details
      name="Brick and Basil"
      hours="Daily 12am-11:59pm"
      phone="(814) 555-0142"
      street="12 Main Street"
      city="Anytown"
      order-link="${order}"
    ></business-details>
  `);

describe("main-street-theme", () => {
  let element;
  beforeEach(async () => {
    element = await fixture(html`<main-street-theme></main-street-theme>`);
    await element.updateComplete;
  });
  afterEach(async () => {
    await setViewport({ width: 1000, height: 800 });
  });

  const settle = async () => {
    await nextFrame();
    await element.updateComplete;
    await nextFrame();
  };
  const all = (selector) => [...element.shadowRoot.querySelectorAll(selector)];

  it("is defined with its tag and takes any design system", () => {
    expect(globalThis.customElements.get("main-street-theme")).to.equal(
      MainStreetTheme,
    );
    expect(MainStreetTheme.acceptsDesignSystems).to.equal(true);
  });

  it("keeps the HAX content contract and a skip link", () => {
    const root = element.shadowRoot;
    expect(root.querySelector("a.skip-link[href='#contentcontainer']")).to
      .exist;
    expect(root.querySelector("#contentcontainer > #slot > slot")).to.exist;
    expect(root.querySelector("site-region[name='footerPrimary']")).to.exist;
  });

  it("is only a sign and an awning with no business details", () => {
    expect(all(".action, .hanger, .thumb")).to.have.length(0);
    expect(all(".awning")).to.have.length(1);
  });

  it("shows the details from the block, and drops them with it", async () => {
    const block = await details();
    await settle();
    expect(all(".hanger business-hours[now-only]")).to.have.length(1);
    expect(all(".sign .action").map((a) => a.getAttribute("href"))).to.eql([
      "tel:8145550142",
      "https://example.com/order",
    ]);
    expect(all(".thumb .action")).to.have.length(3);
    block.remove();
    await settle();
    expect(all(".action, .hanger")).to.have.length(0);
  });

  it("never draws an order link that runs a script", async () => {
    await details("javascript:alert(1)");
    await settle();
    expect(all(".action.main")).to.have.length(0);
  });

  it("keeps call, directions and order in reach on a phone", async () => {
    await setViewport({ width: 320, height: 640 });
    await details();
    await settle();
    const boxes = all(".thumb .action").map((a) => a.getBoundingClientRect());
    boxes.forEach((box) => {
      expect(box.height).to.be.at.least(44);
      expect(box.left).to.be.at.least(0);
      expect(box.right).to.be.at.most(320);
    });
    expect(all(".sign .action")[0].getBoundingClientRect().width).to.equal(0);
  });

  it("passes the a11y audit", async () => {
    await details();
    await settle();
    await waitUntil(
      () => globalThis.getComputedStyle(element).opacity === "1",
      "theme never finished fading in",
    );
    // with no site loaded the site title is empty, and axe can't follow a
    // skip link into the shadow root; both are covered in a loaded site
    await expect(element).shadowDom.to.be.accessible({
      ignoredRules: ["skip-link", "empty-heading"],
    });
  });
});
