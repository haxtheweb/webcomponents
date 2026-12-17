import { fixture, expect, html, waitUntil } from "@open-wc/testing";
import "../privacy-choices.js";
import { HaxConsent } from "@haxtheweb/utils/lib/hax-consent.js";
import { HAX_CONSENT_SERVICES } from "@haxtheweb/hax-consent-gate/hax-consent-gate.js";

const KNOWN = HAX_CONSENT_SERVICES.length;

const rows = (el) => [...el.shadowRoot.querySelectorAll("li")];
const stateOf = (el, i) =>
  rows(el)[i].querySelector(".state").textContent.trim();

describe("privacy-choices", () => {
  let element;
  beforeEach(async () => {
    HaxConsent.clearAll();
    element = await fixture(html`<privacy-choices></privacy-choices>`);
  });

  it("passes the a11y audit", async () => {
    await expect(element).shadowDom.to.be.accessible();
  });

  it("lists every known service, each not chosen yet", () => {
    expect(KNOWN).to.equal(8);
    expect(rows(element).length).to.equal(KNOWN);
    rows(element).forEach((r, i) =>
      expect(stateOf(element, i)).to.contain("Not chosen yet"),
    );
  });

  it("drawing the list never stores anything", () => {
    expect(Object.keys(HaxConsent.choices()).length).to.equal(0);
  });

  it("follows choices made elsewhere without a reload", async () => {
    HaxConsent.set("youtube", "allow");
    HaxConsent.set("google-analytics", "deny");
    await element.updateComplete;
    expect(stateOf(element, 0)).to.equal("Not allowed");
    expect(stateOf(element, 1)).to.equal("Allowed");
  });

  // two states: unticking goes back to asking first, not a third
  // "Not allowed" state (haxtheweb/issues#3542 I5)
  it("ticking stores allow and unticking goes back to ask", async () => {
    element._change("vimeo", true);
    expect(HaxConsent.get("vimeo")).to.equal("allow");
    element._change("vimeo", false);
    expect(HaxConsent.get("vimeo")).to.equal(null);
    await element.updateComplete;
    expect(
      element.shadowRoot.querySelector('[role="status"]').textContent,
    ).to.contain("Vimeo will ask first");
    const vimeo = HAX_CONSENT_SERVICES.findIndex((s) => s.id === "vimeo");
    expect(stateOf(element, vimeo)).to.contain("Not chosen yet");
  });

  it("an embed host stays listed after it is unticked", async () => {
    HaxConsent.set("embed:example.com", "allow");
    await element.updateComplete;
    element._change("embed:example.com", false);
    await element.updateComplete;
    expect(rows(element).length).to.equal(KNOWN + 1);
    expect(stateOf(element, KNOWN)).to.contain("Not chosen yet");
  });

  it("lists hosts answered on embeds after the known services", async () => {
    HaxConsent.set("embed:example.com", "allow");
    await element.updateComplete;
    expect(rows(element).length).to.equal(KNOWN + 1);
    expect(rows(element)[KNOWN].textContent).to.contain("example.com");
  });

  it("Withdraw all returns every service to ask", async () => {
    HaxConsent.set("youtube", "allow");
    HaxConsent.set("embed:example.com", "deny");
    element.shadowRoot.querySelector("#withdraw").click();
    await element.updateComplete;
    expect(Object.keys(HaxConsent.choices()).length).to.equal(0);
    expect(rows(element).length).to.equal(KNOWN);
    expect(
      element.shadowRoot.querySelector('[role="status"]').textContent,
    ).to.contain("withdrawn");
  });
});

describe("privacy-choices change guard", () => {
  it("a first value-changed with no value stores nothing", async () => {
    HaxConsent.clearAll();
    const el = await fixture(html`<privacy-choices></privacy-choices>`);
    el._change("youtube", undefined);
    el._change("youtube", "");
    el._change("youtube", false);
    expect(HaxConsent.get("youtube")).to.equal(null);
  });
});

describe("privacy-choices in a dialog", () => {
  let el;
  beforeEach(async () => {
    HaxConsent.clearAll();
    el = await fixture(html`
      <div
        style="--simple-modal-height: 400px; --simple-modal-titlebar-height: 48px;"
      >
        <privacy-choices in-dialog></privacy-choices>
      </div>
    `);
    el = el.querySelector("privacy-choices");
    await el.updateComplete;
  });
  after(() => HaxConsent.clearAll());

  it("fills the dialog below its titlebar: the list scrolls, the bar stays", () => {
    expect(Math.round(el.getBoundingClientRect().height)).to.equal(352);
    const body = el.shadowRoot.querySelector(".body");
    expect(globalThis.getComputedStyle(body).overflowY).to.equal("auto");
    expect(body.scrollHeight).to.be.greaterThan(body.clientHeight);
    const bar = el.shadowRoot.querySelector(".footer").getBoundingClientRect();
    expect(Math.round(bar.bottom)).to.equal(
      Math.round(el.getBoundingClientRect().bottom),
    );
  });

  // My Settings is about this browser, not a site (#3542 I4)
  it("names this browser, not a site, in its heading", () => {
    const heading = el.shadowRoot.querySelector("#heading").textContent;
    expect(heading).to.contain("on this browser");
    expect(heading).to.not.contain("this site");
  });

  it("uses the HAX UI danger button in the action bar", () => {
    const btn = el.shadowRoot.querySelector("#withdraw");
    expect(btn.classList.contains("hax-ui-btn")).to.equal(true);
    expect(btn.classList.contains("danger")).to.equal(true);
    expect(btn.querySelector("simple-icon-lite")).to.exist;
  });

  it("passes the a11y audit", async () => {
    await expect(el).shadowDom.to.be.accessible();
  });
  it("withdraws in one press, or asks first when its host says so", async () => {
    let fired = 0;
    el.addEventListener("privacy-choices-withdrawn", () => fired++);
    el.shadowRoot.querySelector("#withdraw").click();
    await el.updateComplete;
    expect(fired).to.equal(1);
    // a host that asks first: no, then nothing happens
    el.confirmWithdraw = () => Promise.resolve(false);
    el.shadowRoot.querySelector("#withdraw").click();
    await el.updateComplete;
    await el.updateComplete;
    expect(fired).to.equal(1);
    el.confirmWithdraw = () => Promise.resolve(true);
    el.shadowRoot.querySelector("#withdraw").click();
    await waitUntil(() => fired === 2, "withdrawn after yes");
  });
});
