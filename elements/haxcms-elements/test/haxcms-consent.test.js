import { fixture, expect, html, aTimeout, waitUntil } from "@open-wc/testing";
import "../lib/core/haxcms-site-builder.js";
import "../lib/core/haxcms-site-editor-ui.js";
import { store } from "../lib/core/haxcms-site-store.js";
import { autorun, toJS } from "mobx";
import { HaxConsent } from "@haxtheweb/utils/lib/hax-consent.js";

// HAXcms asks for Google Analytics consent whenever a site has a gaID, and
// signed-in users can change every choice from the user menu
const manifest = (gaID, slugs = []) => ({
  metadata: { site: { settings: gaID ? { gaID: gaID } : {} } },
  items: slugs.map((slug, i) => ({ id: "item-" + i, slug: slug })),
});
const bar = () =>
  globalThis.document.querySelector('hax-consent-gate[variant="bar"]');

describe("haxcms-site-builder Google Analytics consent", () => {
  let builder;
  beforeEach(() => {
    HaxConsent.clearAll();
    HaxConsent.choicesUrl = null;
    builder = globalThis.document.createElement("haxcms-site-builder");
  });
  afterEach(() => {
    if (bar()) {
      bar().remove();
    }
    HaxConsent.clearAll();
  });

  it("shows the bar when the site has a gaID and no choice was made", async () => {
    await builder._consentGate(manifest("G-ABC123"));
    expect(bar()).to.exist;
    expect(bar().getAttribute("service")).to.equal("google-analytics");
    // first in the tab order
    expect(globalThis.document.body.firstElementChild).to.equal(bar());
  });

  it("shows nothing without a gaID, or once a choice is made", async () => {
    await builder._consentGate(manifest(null));
    expect(bar()).to.not.exist;
    HaxConsent.set("google-analytics", "deny");
    await builder._consentGate(manifest("G-ABC123"));
    expect(bar()).to.not.exist;
  });

  it("links privacy choices to the site's privacy page when it has one", async () => {
    await builder._consentGate(manifest("G-ABC123", ["welcome", "privacy"]));
    expect(HaxConsent.choicesUrl).to.equal("privacy");
    await builder._consentGate(manifest("G-ABC123", ["welcome"]));
    expect(HaxConsent.choicesUrl).to.equal(null);
  });

  it("takes the bar down when the gaID is removed, and never adds two", async () => {
    await builder._consentGate(manifest("G-ABC123"));
    await builder._consentGate(manifest("G-ABC123"));
    expect(
      globalThis.document.querySelectorAll('hax-consent-gate[variant="bar"]')
        .length,
    ).to.equal(1);
    await builder._consentGate(manifest(null));
    expect(bar()).to.not.exist;
  });

  it("follows the store's own manifest: a gaID added, then removed", async () => {
    const saved = toJS(store.manifest);
    const tick = () => waitUntil(() => runs.length && runs.at(-1).done);
    const runs = [];
    store.manifest = {
      ...manifest("G-ABC123", ["welcome", "privacy"]),
    };
    store.manifest.metadata.site.settings.gaID = null;
    const stop = autorun(() => {
      const run = { done: false };
      runs.push(run);
      builder._consentGate(store.manifest).then(() => (run.done = true));
    });
    try {
      await tick();
      expect(bar()).to.not.exist;
      expect(HaxConsent.choicesUrl).to.equal("privacy");
      store.manifest.metadata.site.settings.gaID = "G-ABC123";
      await tick();
      expect(bar()).to.exist;
      store.manifest.items[1].slug = "about";
      await tick();
      expect(HaxConsent.choicesUrl).to.equal(null);
      store.manifest.metadata.site.settings.gaID = null;
      await tick();
      expect(bar()).to.not.exist;
    } finally {
      stop();
      store.manifest = saved;
    }
  });
});

describe("haxcms-site-editor-ui My Settings menu item", () => {
  let element;
  beforeEach(async () => {
    element = await fixture(
      html`<haxcms-site-editor-ui></haxcms-site-editor-ui>`,
    );
    await aTimeout(0);
  });

  it("sits in the main menu right after My Learning, with the character inside it", () => {
    const menu = element.shadowRoot.querySelector("#user-menu");
    const items = [...menu.querySelectorAll('[slot="main-menu"]')].map(
      (n) => n.getAttribute("part") || n.tagName.toLowerCase(),
    );
    expect(items.indexOf("mysettingsbtn")).to.equal(
      items.indexOf("mylearningbtn") + 1,
    );
    expect(items.indexOf("customizecharacterbtn")).to.equal(-1);
    expect(
      element.shadowRoot.querySelector("#mysettingsbtn").getAttribute("label"),
    ).to.equal("My Settings");
  });

  it("opens My Settings in a dialog, on the person's character", async () => {
    let detail = null;
    const grab = (e) => {
      detail = e.detail;
      e.stopImmediatePropagation();
    };
    globalThis.addEventListener("simple-modal-show", grab, { capture: true });
    try {
      element.shadowRoot.querySelector("#mysettingsbtn").click();
      for (let i = 0; i < 50 && !detail; i++) {
        await aTimeout(20);
      }
    } finally {
      globalThis.removeEventListener("simple-modal-show", grab, {
        capture: true,
      });
    }
    expect(detail).to.not.equal(null);
    expect(detail.title).to.equal("My Settings");
    expect(detail.modal).to.equal(true);
    const content = detail.elements.content;
    expect(content.tagName.toLowerCase()).to.equal("haxcms-my-settings");
    expect(content.view).to.equal("character");
    expect(content.userName).to.equal(element.userName || "");
  });
});
