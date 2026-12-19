import { expect, aTimeout, waitUntil } from "@open-wc/testing";
import { adoptHeldIframes, gateIframes } from "../lib/hax-consent-embeds.js";
import {
  HaxConsent,
  consentServiceForUrl,
} from "@haxtheweb/utils/lib/hax-consent.js";

// page content as HAXcms inserts it: parsed, detached, then appended
const parse = (markup) =>
  globalThis.document.createRange().createContextualFragment(markup);

describe("consentServiceForUrl", () => {
  it("names the services with their own entry", () => {
    expect(
      consentServiceForUrl("https://www.youtube.com/embed/x").service,
    ).to.equal("youtube");
    expect(
      consentServiceForUrl("https://player.vimeo.com/video/1").service,
    ).to.equal("vimeo");
    expect(
      consentServiceForUrl("https://www.google.com/maps/embed?pb=1").service,
    ).to.equal("google-maps");
    expect(
      consentServiceForUrl("https://maps.google.co.uk/x").service,
    ).to.equal("google-maps");
  });
  it("asks per host for anything else, matching hosts at a dot boundary", () => {
    expect(
      consentServiceForUrl("https://open.spotify.com/embed/x").service,
    ).to.equal("embed:open.spotify.com");
    expect(consentServiceForUrl("https://evilyoutube.com/x").service).to.equal(
      "embed:evilyoutube.com",
    );
    expect(
      consentServiceForUrl("https://youtube.com.evil.test/x").service,
    ).to.equal("embed:youtube.com.evil.test");
    expect(
      consentServiceForUrl("https://google.evil.test/maps/x").service,
    ).to.equal("embed:google.evil.test");
  });
  it("needs nothing for this site, relative paths or other protocols", () => {
    expect(
      consentServiceForUrl(globalThis.location.origin + "/files/a.pdf"),
    ).to.equal(null);
    expect(consentServiceForUrl("/files/a.pdf")).to.equal(null);
    expect(consentServiceForUrl("javascript:alert(1)")).to.equal(null);
    expect(consentServiceForUrl("")).to.equal(null);
  });
});

describe("gateIframes", () => {
  let host;
  beforeEach(() => {
    HaxConsent.clearAll();
    host = globalThis.document.createElement("div");
    globalThis.document.body.appendChild(host);
  });
  afterEach(() => {
    host.remove();
    HaxConsent.clearAll();
  });

  it("holds back a cross-origin frame and puts the panel in front of it", () => {
    const frag = parse(
      '<p>Map</p><iframe src="https://www.google.com/maps/embed?pb=1" title="map"></iframe>',
    );
    expect(gateIframes(frag)).to.equal(1);
    host.appendChild(frag);
    const frame = host.querySelector("iframe");
    expect(frame.hasAttribute("src")).to.equal(false);
    expect(frame.style.display).to.equal("none");
    const gate = frame.previousElementSibling;
    expect(gate.tagName).to.equal("HAX-CONSENT-GATE");
    expect(gate.getAttribute("service")).to.equal("google-maps");
  });

  it("leaves same-origin and already allowed frames alone", () => {
    HaxConsent.set("vimeo", "allow");
    const frag = parse(
      '<iframe src="/files/a.html" title="a"></iframe><iframe src="https://player.vimeo.com/video/1" title="v"></iframe>',
    );
    expect(gateIframes(frag)).to.equal(0);
    host.appendChild(frag);
    expect(host.querySelectorAll("hax-consent-gate").length).to.equal(0);
    expect(host.querySelectorAll("iframe[src]").length).to.equal(2);
  });

  it("loads the frame in place on allow and holds it back again on withdraw", async () => {
    const frag = parse(
      '<iframe src="https://example.com/x" title="x"></iframe>',
    );
    gateIframes(frag);
    host.appendChild(frag);
    HaxConsent.set("embed:example.com", "allow");
    await aTimeout(0);
    const frame = host.querySelector("iframe");
    expect(frame.getAttribute("src")).to.equal("https://example.com/x");
    expect(frame.style.display).to.equal("");
    expect(host.querySelector("hax-consent-gate")).to.not.exist;
    HaxConsent.set("embed:example.com", "deny");
    await aTimeout(0);
    expect(frame.hasAttribute("src")).to.equal(false);
    expect(host.querySelector("hax-consent-gate")).to.exist;
  });

  it("loads a copy of a held frame on allow, as replace-tag makes when it swaps in the element", () => {
    const frag = parse(
      '<div><iframe src="https://example.com/x" title="x"></iframe></div>',
    );
    gateIframes(frag);
    host.appendChild(frag);
    // replace-tag puts cloneNode(true) copies of its children in the page
    const original = host.firstElementChild;
    const copy = original.cloneNode(true);
    original.replaceWith(copy);
    // the change event runs the release before set() returns
    HaxConsent.set("embed:example.com", "allow");
    const frame = host.querySelector("iframe");
    expect(frame.getAttribute("src")).to.equal("https://example.com/x");
    expect(frame.style.display).to.equal("");
    expect(host.querySelector("hax-consent-gate")).to.not.exist;
  });

  it("never loads a copied address whose own service is not the one allowed", () => {
    // a page can write both attributes: marked for an allowed service, the
    // address of another host must stay unloaded
    host.innerHTML =
      '<iframe data-hax-consent-src="https://evil.example.net/x" data-hax-consent-service="embed:example.com" title="x"></iframe>';
    HaxConsent.set("embed:example.com", "allow");
    expect(host.querySelector("iframe").hasAttribute("src")).to.equal(false);
  });

  it("only moves the src aside inside iframe-loader, which draws its own panel", () => {
    const frag = parse(
      '<iframe-loader><iframe src="https://example.com/y" title="y"></iframe></iframe-loader>',
    );
    gateIframes(frag);
    const frame = frag.querySelector("iframe");
    expect(frame.hasAttribute("src")).to.equal(false);
    expect(frame.getAttribute("data-hax-consent-src")).to.equal(
      "https://example.com/y",
    );
    expect(frag.querySelector("hax-consent-gate")).to.not.exist;
  });

  it("leaves a frame in a replace-tag placeholder for iframe-loader to gate", () => {
    // HAXcms renders content as replace-tag first; it becomes iframe-loader
    // with a copy of the frame, so a panel or hold here would be orphaned
    const frag = parse(
      '<replace-tag with="iframe-loader"><iframe src="https://example.com/r" title="r"></iframe></replace-tag>',
    );
    gateIframes(frag);
    const frame = frag.querySelector("iframe");
    expect(frame.hasAttribute("src")).to.equal(false);
    expect(frame.getAttribute("data-hax-consent-src")).to.equal(
      "https://example.com/r",
    );
    expect(frame.hasAttribute("data-hax-consent-service")).to.equal(false);
    expect(frag.querySelector("hax-consent-gate")).to.not.exist;
  });

  it("puts the panel in front of a wrapper that would hide it", () => {
    const frag = parse(
      '<responsive-iframe><iframe src="https://example.com/z" title="z"></iframe></responsive-iframe>',
    );
    gateIframes(frag);
    host.appendChild(frag);
    const wrapper = host.querySelector("responsive-iframe");
    expect(wrapper.previousElementSibling.tagName).to.equal("HAX-CONSENT-GATE");
    expect(wrapper.style.display).to.equal("none");
  });
});

// a HAX server writes page HTML with cross-origin frames held back (their
// address in data-hax-consent-src, no src); the front end finishes the job
describe("adoptHeldIframes", () => {
  let host;
  beforeEach(() => {
    HaxConsent.clearAll();
    host = globalThis.document.createElement("div");
    globalThis.document.body.appendChild(host);
  });
  afterEach(() => {
    host.remove();
    HaxConsent.clearAll();
  });

  it("puts the panel in front of a held frame the visitor has not allowed", async () => {
    host.innerHTML =
      '<iframe data-hax-consent-src="https://example.com/held" title="h"></iframe>';
    expect(adoptHeldIframes(host)).to.equal(1);
    const frame = host.querySelector("iframe");
    expect(frame.hasAttribute("src")).to.equal(false);
    expect(frame.getAttribute("data-hax-consent-service")).to.equal(
      "embed:example.com",
    );
    expect(frame.previousElementSibling.tagName).to.equal("HAX-CONSENT-GATE");
    // allowing later loads it in place, like a frame gateIframes held
    HaxConsent.set("embed:example.com", "allow");
    await waitUntil(() => frame.hasAttribute("src"), "the frame loads");
    expect(frame.getAttribute("src")).to.equal("https://example.com/held");
    expect(host.querySelector("hax-consent-gate")).to.not.exist;
  });

  it("loads a held frame the visitor already allowed, or one on this site", () => {
    HaxConsent.set("vimeo", "allow");
    host.innerHTML =
      '<iframe data-hax-consent-src="https://player.vimeo.com/video/2" title="v"></iframe>' +
      '<iframe data-hax-consent-src="/files/local.html" title="l"></iframe>';
    expect(adoptHeldIframes(host)).to.equal(0);
    const frames = host.querySelectorAll("iframe");
    expect(frames[0].getAttribute("src")).to.equal(
      "https://player.vimeo.com/video/2",
    );
    expect(frames[1].getAttribute("src")).to.equal(
      new URL("/files/local.html", globalThis.location.href).href,
    );
    expect(host.querySelectorAll("[data-hax-consent-src]").length).to.equal(0);
  });

  it("never loads an address that is not http(s), and escapes markup characters", () => {
    host.innerHTML =
      '<iframe data-hax-consent-src="javascript:alert(1)" title="x"></iframe>';
    expect(adoptHeldIframes(host)).to.equal(0);
    const frame = host.querySelector("iframe");
    expect(frame.hasAttribute("src")).to.equal(false);
    expect(frame.hasAttribute("data-hax-consent-src")).to.equal(false);
    HaxConsent.set("embed:example.com", "allow");
    host.innerHTML =
      '<iframe data-hax-consent-src="https://example.com/a?b=&quot;&gt;" title="q"></iframe>';
    adoptHeldIframes(host);
    const src = host.querySelector("iframe").getAttribute("src");
    expect(src.indexOf('"')).to.equal(-1);
    expect(src.indexOf(">")).to.equal(-1);
    expect(src.indexOf("https://example.com/a?b=")).to.equal(0);
  });

  it("leaves iframe-loader and frames this module already holds alone", () => {
    host.innerHTML =
      '<iframe-loader><iframe data-hax-consent-src="https://example.com/a" title="a"></iframe></iframe-loader>';
    expect(adoptHeldIframes(host)).to.equal(0);
    expect(
      host.querySelector("iframe").getAttribute("data-hax-consent-src"),
    ).to.equal("https://example.com/a");
    expect(host.querySelector("hax-consent-gate")).to.not.exist;
    const frag = parse(
      '<iframe src="https://example.com/b" title="b"></iframe>',
    );
    gateIframes(frag);
    host.appendChild(frag);
    expect(adoptHeldIframes(host)).to.equal(0);
    expect(host.querySelectorAll("hax-consent-gate").length).to.equal(1);
  });
});
