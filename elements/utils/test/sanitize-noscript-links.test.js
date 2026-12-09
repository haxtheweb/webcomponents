import { expect } from "@open-wc/testing";
import {
  isURLAttribute,
  sanitizeHTMLForImport,
  sanitizeHTMLString,
} from "../lib/sanitize.js";

// Two rules of the sanitizer that a string comparison alone cannot show:
//
// 1. Sanitizing parses in an inert document (scripting off) but the result is
//    written to live innerHTML / unsafeHTML sinks (scripting on). <noscript>
//    is the one element the two parse differently, so anything inside it can
//    turn into markup only at the sink. It is dropped with its contents.
// 2. Elements name the attribute behind an <a href> "link", "license-link",
//    "author-website" and so on; javascript: is stripped from those too.

/** write sanitized markup to a live element, as the sinks do */
function liveInsert(html) {
  const host = globalThis.document.createElement("div");
  globalThis.document.body.appendChild(host);
  // eslint-disable-next-line haxtheweb-html/unsanitized-html-sink -- static test markup
  host.innerHTML = sanitizeHTMLString(html);
  return host;
}

const NOSCRIPT_PAYLOADS = [
  '<noscript><!--</noscript><img src="x" onerror="globalThis.__noscriptHit=1">--></noscript>',
  '<noscript><p title="</noscript><img src=x onerror=globalThis.__noscriptHit=1>"></p></noscript>',
  '<div><noscript><!--</noscript><a href="javascript:void 0" id="jsl">x</a>--></noscript></div>',
  '<svg><desc><noscript><!--</noscript><img src="x" onerror="globalThis.__noscriptHit=1">--></noscript></desc></svg>',
  '<template><noscript><!--</noscript><img src="x" onerror="globalThis.__noscriptHit=1">--></noscript></template>',
];

describe("sanitizer: noscript never reaches a live sink", () => {
  NOSCRIPT_PAYLOADS.forEach((payload, i) => {
    it(`drops noscript and what it holds (payload ${i + 1})`, () => {
      const out = sanitizeHTMLString(payload);
      expect(out.toLowerCase()).to.not.include("noscript");
      const host = liveInsert(payload);
      expect(host.querySelector("img, a, noscript")).to.equal(null);
      const template = host.querySelector("template");
      if (template) {
        expect(template.content.querySelector("img, noscript")).to.equal(null);
      }
      host.remove();
    });
  });

  it("drops it from the fragment path as well", () => {
    const frag = sanitizeHTMLForImport(NOSCRIPT_PAYLOADS[0]);
    expect(frag.querySelector("noscript")).to.equal(null);
    expect(frag.childNodes.length).to.equal(0);
  });

  it("keeps the content around a noscript", () => {
    const out = sanitizeHTMLString(
      "<p>before</p><noscript>turn on scripts</noscript><p>after</p>",
    );
    expect(out).to.equal("<p>before</p><p>after</p>");
  });

  it("leaves ordinary comments alone", () => {
    const out = sanitizeHTMLString("<p>a</p><!-- <p>old</p> --><p>b</p>");
    expect(out).to.equal("<p>a</p><!-- <p>old</p> --><p>b</p>");
  });
});

describe("sanitizer: link-style attributes are URL attributes", () => {
  const LINK_NAMES = [
    "link",
    "license-link",
    "more-link",
    "home-link",
    "social-link",
    "hyper-link",
    "image-link",
    "back-link",
    "author-website",
    "website",
    "file",
    "slug",
  ];

  it("treats each of them as a URL attribute", () => {
    LINK_NAMES.forEach((name) => {
      expect(isURLAttribute(name), name).to.equal(true);
    });
  });

  it("does not match names that only contain the words", () => {
    ["linked", "blink-rate", "profile", "websites-count", "title"].forEach(
      (name) => {
        expect(isURLAttribute(name), name).to.equal(false);
      },
    );
  });

  it("strips javascript: from them and keeps real links", () => {
    LINK_NAMES.forEach((name) => {
      const bad = sanitizeHTMLString(
        `<accent-card ${name}="java\tscript:alert(1)"></accent-card>`,
      );
      expect(bad, name).to.equal("<accent-card></accent-card>");
      const good = sanitizeHTMLString(
        `<accent-card ${name}="https://haxtheweb.org/x"></accent-card>`,
      );
      expect(good, name).to.equal(
        `<accent-card ${name}="https://haxtheweb.org/x"></accent-card>`,
      );
    });
  });
});

describe("sanitizer: link elements never ride along in content", () => {
  it("drops a remote stylesheet and every other link rel", () => {
    const out = sanitizeHTMLString(
      '<p>a</p><link rel="stylesheet" href="https://example.com/x.css"><link rel="preload" href="/x.js" as="script"><link rel="prefetch" href="https://example.com/y"><p>b</p>',
    );
    expect(out).to.equal("<p>a</p><p>b</p>");
  });

  it("drops one inside other markup and template content", () => {
    const out = sanitizeHTMLString(
      '<div><link rel="stylesheet" href="x.css"><span>kept</span></div><template><link rel="stylesheet" href="y.css"><b>t</b></template>',
    );
    expect(out.toLowerCase()).to.not.include("<link");
    expect(out).to.include("<span>kept</span>");
    expect(out).to.include("<b>t</b>");
  });

  it("drops it from the fragment path as well", () => {
    const frag = sanitizeHTMLForImport(
      '<link rel="stylesheet" href="https://example.com/x.css"><p>x</p>',
    );
    expect(frag.querySelector("link")).to.equal(null);
    expect(frag.querySelector("p")).to.not.equal(null);
  });

  it("leaves link-named custom elements and attributes alone", () => {
    const out = sanitizeHTMLString(
      '<link-preview-card href="https://haxtheweb.org"></link-preview-card><linkedin-embed vanityname="btopro"></linkedin-embed>',
    );
    expect(out).to.equal(
      '<link-preview-card href="https://haxtheweb.org"></link-preview-card><linkedin-embed vanityname="btopro"></linkedin-embed>',
    );
  });
});
