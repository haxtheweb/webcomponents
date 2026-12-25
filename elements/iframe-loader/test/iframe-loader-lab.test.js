import { expect, fixture, html, waitUntil } from "@open-wc/testing";
import { HaxConsent } from "@haxtheweb/utils/lib/hax-consent.js";
import "../iframe-loader.js";

// haxtheweb/issues#3496: a lab from a supplier file, in iframe-loader
const LABS = "https://labs.example.org";
const FILE = `${LABS}/.well-known/lab-supplier.json`;
const SERVICE = "embed:labs.example.org";
const soc = {
  id: "soc",
  name: "SOC console",
  description: "Practice reading alerts.",
  version: "1.2.0",
  url: `${LABS}/soc/1.2.0/`,
  versions: `${LABS}/soc/{version}/`,
  needs: { network: ["self"], localAI: true },
  protocol: [1],
};
const chef = {
  id: "chef",
  name: "Chef",
  version: "2.0.0",
  url: `${LABS}/chef/`,
  needs: { network: ["self"] },
  protocol: [1],
};
const supplier = (labs = [soc, chef]) => ({
  labSupplier: 1,
  identity: {
    name: "Example Labs",
    machineName: "labs.example.org",
    owner: "Example Labs",
  },
  labs,
});

describe("iframe-loader with a lab", () => {
  let savedFetch;
  let requests;
  let file;
  beforeEach(() => {
    HaxConsent.clearAll();
    savedFetch = globalThis.fetch;
    requests = [];
    file = supplier();
    globalThis.fetch = async (url, init) => {
      if (!String(url).startsWith("https://")) {
        return savedFetch(url, init);
      }
      requests.push({ url: String(url), init });
      return file
        ? new Response(JSON.stringify(file), { status: 200 })
        : new Response("", { status: 404 });
    };
  });
  afterEach(() => {
    globalThis.fetch = savedFetch;
    HaxConsent.clearAll();
  });

  const panel = async (el) => {
    await waitUntil(
      () => el.shadowRoot.querySelector("iframe-loader-lab"),
      "the lab's code loads",
      { timeout: 8000 },
    );
    return el.shadowRoot.querySelector("iframe-loader-lab");
  };
  const phase = async (lab, name) => {
    await waitUntil(() => lab._phase === name, `reaches ${name}`);
    await lab.updateComplete;
  };
  const text = (lab) => lab.shadowRoot.textContent.replace(/\s+/g, " ");

  it("contacts nobody before the visitor allows the lab's host", async () => {
    const el = await fixture(
      html`<iframe-loader
        manifest="${FILE}"
        lab="labs.example.org#soc"
      ></iframe-loader>`,
    );
    const gate = el.shadowRoot.querySelector("hax-consent-gate");
    expect(gate.getAttribute("service")).to.equal(SERVICE);
    expect(el.shadowRoot.querySelector("iframe-loader-lab")).to.equal(null);
    expect(requests).to.have.length(0);
    HaxConsent.set(SERVICE, "allow");
    await panel(el);
    await waitUntil(() => requests.length === 1);
    expect(requests[0].url).to.equal(FILE);
    expect(requests[0].init.credentials).to.equal("omit");
    expect(requests[0].init.redirect).to.equal("error");
  });

  it("says what the lab needs, and loads it only on Start", async () => {
    HaxConsent.set(SERVICE, "allow");
    const el = await fixture(
      html`<iframe-loader
        manifest="${FILE}"
        lab="labs.example.org#soc"
      ></iframe-loader>`,
    );
    const lab = await panel(el);
    await phase(lab, "ask");
    expect(text(lab)).to.contain("SOC console");
    expect(text(lab)).to.contain("An AI app on your computer");
    expect(text(lab)).to.contain("This page can't check it");
    expect(lab.shadowRoot.querySelector("iframe")).to.equal(null);
    expect(el.querySelector("iframe")).to.equal(null);
    await expect(lab).shadowDom.to.be.accessible();
    lab.shadowRoot.querySelector("button").click();
    await phase(lab, "started");
    await waitUntil(() => lab.shadowRoot.querySelector("iframe"));
    const frame = lab.shadowRoot.querySelector("iframe");
    expect(frame.getAttribute("src")).to.equal(
      `${LABS}/soc/1.2.0/?hax-lab-host=${encodeURIComponent(globalThis.location.origin)}`,
    );
    expect(frame.getAttribute("sandbox")).to.equal(
      "allow-scripts allow-same-origin",
    );
    expect(frame.getAttribute("allow")).to.equal(
      "clipboard-write; local-network-access; local-network; loopback-network",
    );
    expect(frame.getAttribute("title")).to.equal("SOC console");
    // taking consent back takes the lab down
    HaxConsent.set(SERVICE, null);
    await el.updateComplete;
    expect(el.shadowRoot.querySelector("iframe-loader-lab")).to.equal(null);
    expect(lab._phase).to.equal("idle");
  });

  it("gives a lab without a local AI no way to ask for this computer", async () => {
    HaxConsent.set(SERVICE, "allow");
    const el = await fixture(
      html`<iframe-loader
        manifest="${FILE}"
        lab="labs.example.org#chef"
        local-network
        allow-forms
      ></iframe-loader>`,
    );
    const lab = await panel(el);
    await phase(lab, "ask");
    lab.shadowRoot.querySelector("button").click();
    await waitUntil(() => lab.shadowRoot.querySelector("iframe"));
    const frame = lab.shadowRoot.querySelector("iframe");
    expect(frame.getAttribute("allow")).to.equal("clipboard-write");
    expect(frame.getAttribute("sandbox")).to.contain("allow-forms");
  });

  it("pins a version, and says the description is for another", async () => {
    HaxConsent.set(SERVICE, "allow");
    const el = await fixture(
      html`<iframe-loader
        manifest="${FILE}"
        lab="labs.example.org#soc"
        version="1.0.0"
      ></iframe-loader>`,
    );
    const lab = await panel(el);
    await phase(lab, "ask");
    expect(lab._lab.labUrl).to.equal(`${LABS}/soc/1.0.0/`);
    expect(text(lab)).to.contain("This page uses version 1.0.0");
  });

  it("offers a plain address when the file can't be used, with its own consent", async () => {
    file = null;
    HaxConsent.set(SERVICE, "allow");
    const el = await fixture(
      html`<iframe-loader
        manifest="${FILE}"
        source="https://other.example/lab/"
      ></iframe-loader>`,
    );
    await waitUntil(
      () => el.shadowRoot.querySelector("hax-consent-gate"),
      "asks for the other host",
      { timeout: 8000 },
    );
    expect(
      el.shadowRoot.querySelector("hax-consent-gate").getAttribute("service"),
    ).to.equal("embed:other.example");
    HaxConsent.set("embed:other.example", "allow");
    const lab = await panel(el);
    await phase(lab, "ask");
    lab.shadowRoot.querySelector("button").click();
    await waitUntil(() => lab.shadowRoot.querySelector("iframe"));
    expect(lab.shadowRoot.querySelector("iframe").getAttribute("src")).to.equal(
      "https://other.example/lab/",
    );
  });

  it("explains a lab that can't be shown", async () => {
    file = null;
    HaxConsent.set(SERVICE, "allow");
    const el = await fixture(
      html`<iframe-loader manifest="${FILE}"></iframe-loader>`,
    );
    const lab = await panel(el);
    await phase(lab, "error");
    expect(text(lab)).to.contain("couldn't be loaded");
    file = supplier([{ ...soc, url: "https://evil.example/" }]);
    el.lab = "labs.example.org#soc";
    await waitUntil(() => lab._error === "supplier-invalid");
  });

  it("lets the author choose a lab, and stops it when it asks for more", async () => {
    HaxConsent.set(SERVICE, "allow");
    file = supplier([{ ...soc, needs: { network: ["self"] } }, chef]);
    const el = await fixture(
      html`<iframe-loader manifest="${FILE}"></iframe-loader>`,
    );
    el.haxeditModeChanged(true);
    const lab = await panel(el);
    await waitUntil(() => lab.editing);
    requests = [];
    await lab.updateComplete;
    const press = async (words) => {
      await lab.updateComplete;
      [...lab.shadowRoot.querySelectorAll("button")]
        .find((b) => b.textContent.includes(words))
        .click();
    };
    await press("Check the labs");
    await waitUntil(() => lab._check);
    await lab.updateComplete;
    await expect(lab).shadowDom.to.be.accessible();
    await press("Use SOC console");
    await el.updateComplete;
    expect(el.getAttribute("lab")).to.equal("labs.example.org#soc");
    expect(JSON.parse(el.getAttribute("approved")).needs).to.deep.equal({
      network: ["self"],
    });
    await lab.updateComplete;
    expect(text(lab)).to.contain("Save the page to keep it");
    // the lab now wants more than that
    file = supplier();
    el.haxeditModeChanged(false);
    await phase(lab, "error");
    expect(lab._error).to.equal("lab-changed");
    el.haxeditModeChanged(true);
    await waitUntil(() => lab.editing);
    await press("Check the labs");
    await waitUntil(() => lab._check.status === "grew");
    await press("Approve SOC console again");
    el.haxeditModeChanged(false);
    await phase(lab, "ask");
  });

  it("goes back to a plain frame when the manifest is taken away", async () => {
    HaxConsent.set(SERVICE, "allow");
    const el = await fixture(
      html`<iframe-loader manifest="${FILE}" source="about:blank"
        ><iframe src="about:blank" title="x"></iframe
      ></iframe-loader>`,
    );
    await panel(el);
    expect(el.querySelector("iframe")).to.equal(null);
    el.source = "https://labs.example.org/plain/";
    el.manifest = null;
    await el.updateComplete;
    await waitUntil(() => el.querySelector("iframe"));
    expect(el.querySelector("iframe").getAttribute("src")).to.equal(
      "https://labs.example.org/plain/",
    );
    expect(el.shadowRoot.querySelector("iframe-loader-lab")).to.equal(null);
  });
});
