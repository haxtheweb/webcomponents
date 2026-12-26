import { fixture, expect, html, oneEvent, waitUntil } from "@open-wc/testing";
import {
  SITE_AUDITS,
  auditAddress,
  isPublicHost,
} from "../lib/core/utils/site-audits.js";
import "../lib/core/haxcms-site-audits.js";
import "../lib/core/haxcms-seo-admin-dialog.js";

const cards = (el) => [...el.shadowRoot.querySelectorAll(".card")];
const links = (el) => [...el.shadowRoot.querySelectorAll(".card a")];

describe("site audits: the address outside tools get", () => {
  const LOCAL = "http://localhost:3000/sites/bio/";

  it("knows a public host from one only this computer or network has", () => {
    for (const host of ["example.edu", "sites.example.edu", "btopro.com"]) {
      expect(isPublicHost(host), host).to.equal(true);
    }
    for (const host of [
      "",
      "localhost",
      "127.0.0.1",
      "192.168.1.4",
      "[::1]",
      "bio.localhost",
      "mysite.ddev.local",
      "wiki.internal",
      "site.test",
    ]) {
      expect(isPublicHost(host), host).to.equal(false);
    }
  });

  // each way HAX is deployed: what is set as Domain, where it is open
  const CASES = {
    "vanity domain": ["https://example.edu", LOCAL, "https://example.edu/"],
    "domain typed without https": [
      "example.edu",
      LOCAL,
      "https://example.edu/",
    ],
    "domain with a sub-folder": [
      "https://example.edu/bio",
      LOCAL,
      "https://example.edu/bio",
    ],
    "single site, top level, no domain": [
      "",
      "https://site.example.edu/",
      "https://site.example.edu/",
    ],
    "multi-site or HAXiam, no domain": [
      "",
      "https://hax.example.edu/abc123/sites/bio/?admin=seo#top",
      "https://hax.example.edu/abc123/sites/bio/",
    ],
    "domain wins over where it is open": [
      "https://bio.example.edu",
      "https://hax.example.edu/abc123/sites/bio/",
      "https://bio.example.edu/",
    ],
  };
  Object.keys(CASES).forEach((name) => {
    it(`${name}`, () => {
      const [domain, openAt, expected] = CASES[name];
      const found = auditAddress(domain, openAt);
      expect(found.url.href).to.equal(expected);
      expect(found.guessed).to.equal(domain === "");
    });
  });

  it("has none on this computer, in Make, or for a domain that is not public", () => {
    expect(auditAddress("", LOCAL)).to.equal(null);
    expect(auditAddress("", "https://browser.hax.cloud/sites/bio/")).to.equal(
      null,
    );
    expect(auditAddress("", "https://make.hax.cloud/sites/bio/")).to.equal(
      null,
    );
    expect(auditAddress("localhost", "https://hax.example.edu/")).to.equal(
      null,
    );
  });

  it("never takes a script, a file or an address with a password in it", () => {
    for (const bad of [
      "javascript:alert(1)//example.edu",
      "data:text/html,example.edu",
      "file:///example.edu/x",
      "https://me:secret@example.edu/",
      "https://",
    ]) {
      expect(auditAddress(bad, LOCAL), bad).to.equal(null);
    }
  });

  it("puts the whole address in each tool's link, encoded", () => {
    const { url } = auditAddress("https://example.edu/a b&c=1", LOCAL);
    const by = (id) => SITE_AUDITS.find((audit) => audit.id === id).link(url);
    expect(new URL(by("pagespeed")).searchParams.get("url")).to.equal(url.href);
    expect(new URL(by("wave")).searchParams.get("url")).to.equal(url.href);
    expect(new URL(by("rich-results")).searchParams.get("url")).to.equal(
      url.href,
    );
    expect(by("ora")).to.equal("https://ora.ai/score/example.edu");
    expect(decodeURIComponent(by("schema").split("#url=")[1])).to.equal(
      url.href,
    );
  });
});

describe("haxcms-site-audits", () => {
  it("draws a card with a new tab link for every tool", async () => {
    const el = await fixture(
      html`<haxcms-site-audits
        domain="https://example.edu"
      ></haxcms-site-audits>`,
    );
    expect(cards(el).length).to.equal(SITE_AUDITS.length);
    links(el).forEach((a) => {
      expect(a.href.startsWith("https://")).to.equal(true);
      expect(a.target).to.equal("_blank");
      expect(a.rel).to.equal("noopener noreferrer");
    });
    // every link has its own name for a screen reader
    expect(new Set(links(el).map((a) => a.textContent)).size).to.equal(
      SITE_AUDITS.length,
    );
    await expect(el).shadowDom.to.be.accessible();
  });

  it("keeps cards in a row the same height, and stacks them when narrow", async () => {
    const box = await fixture(
      html`<div style="width: 1000px">
        <haxcms-site-audits domain="https://example.edu"></haxcms-site-audits>
      </div>`,
    );
    const el = box.querySelector("haxcms-site-audits");
    const rows = () => {
      const out = {};
      cards(el).forEach((card) => {
        const { top, height } = card.getBoundingClientRect();
        (out[Math.round(top)] ??= []).push(Math.round(height));
      });
      return Object.values(out);
    };
    expect(rows()[0].length).to.equal(3);
    rows().forEach((row) => expect(new Set(row).size).to.equal(1));
    box.style.width = "300px";
    await waitUntil(() => rows().every((row) => row.length === 1), "stacked");
    expect(el.scrollWidth).to.be.at.most(300);
  });

  it("says when a tool grades the whole server, not the site", async () => {
    const el = await fixture(
      html`<haxcms-site-audits
        domain="https://example.edu/bio"
      ></haxcms-site-audits>`,
    );
    const ora = el.shadowRoot.querySelector('[data-audit="ora"]');
    expect(ora.textContent).to.contain("all of example.edu");
    el.domain = "https://example.edu";
    await el.updateComplete;
    expect(ora.textContent).to.not.contain("all of example.edu");
  });

  it("says so when the address is only where the site is open", async () => {
    const el = await fixture(
      html`<haxcms-site-audits
        open-at="https://hax.example.edu/sites/bio/"
      ></haxcms-site-audits>`,
    );
    const intro = el.shadowRoot.querySelector(".intro");
    expect(intro.textContent).to.contain(el.t.guessed);
    el.domain = "https://example.edu";
    await el.updateComplete;
    expect(intro.textContent).to.not.contain(el.t.guessed);
  });

  it("offers no links for a private site or one with no public address", async () => {
    const el = await fixture(
      html`<haxcms-site-audits
        domain="https://example.edu"
        private
      ></haxcms-site-audits>`,
    );
    expect(links(el).length).to.equal(0);
    expect(el.shadowRoot.textContent).to.contain(el.t.privateTitle);
    el.private = false;
    el.domain = "";
    el.openAt = "http://localhost:3000/";
    await el.updateComplete;
    expect(links(el).length).to.equal(0);
    await expect(el).shadowDom.to.be.accessible();
    setTimeout(() => el.shadowRoot.querySelector("button").click());
    await oneEvent(el, "haxcms-audit-domain");
  });
});

describe("audits in the SEO section", () => {
  const manifest = () => ({
    title: "Bio",
    description: "Cells",
    license: "by",
    metadata: {
      author: { name: "Ada" },
      site: {
        domain: "https://example.edu",
        settings: { lang: "en", private: false },
      },
    },
  });
  const seo = async () => {
    const el = await fixture(
      html`<haxcms-seo-admin-dialog in-shell></haxcms-seo-admin-dialog>`,
    );
    el.refreshFromManifest(manifest());
    await el.updateComplete;
    return el;
  };
  const input = (el, key) => {
    const field = el.shadowRoot.querySelector(
      `simple-fields[data-field="${key}"] simple-fields-field`,
    );
    return field && field.field;
  };
  const DOMAIN = "manifest-metadata-site-domain";
  const PRIVATE = "manifest-metadata-site-settings-private";

  it("comes first, closed", async () => {
    const el = await seo();
    const groups = [...el.shadowRoot.querySelectorAll("details")];
    expect(groups.map((group) => group.dataset.group)).to.deep.equal([
      "audits",
      "seo",
      "author",
    ]);
    expect(groups.map((group) => group.open)).to.deep.equal([
      false,
      true,
      false,
    ]);
  });

  it("follows Domain and Private before they are saved", async () => {
    const el = await seo();
    const audits = el.shadowRoot.querySelector("haxcms-site-audits");
    el._setValue(DOMAIN, "new.example.edu");
    await el.updateComplete;
    await audits.updateComplete;
    expect(
      audits.shadowRoot.querySelector(".intro strong").textContent,
    ).to.equal("https://new.example.edu/");
    el._setValue(PRIVATE, true);
    await el.updateComplete;
    await audits.updateComplete;
    expect(links(audits).length).to.equal(0);
  });

  it("puts the caret in Domain from Set the domain", async () => {
    const el = await seo();
    await waitUntil(() => input(el, DOMAIN), "domain field drawn");
    el.shadowRoot.querySelector('details[data-group="seo"]').open = false;
    el.shadowRoot
      .querySelector("haxcms-site-audits")
      .dispatchEvent(new CustomEvent("haxcms-audit-domain"));
    await waitUntil(
      () => input(el, DOMAIN).getRootNode().activeElement === input(el, DOMAIN),
      "domain has focus",
    );
  });

  it("shows the saved values again in every kind of field after Discard", async () => {
    const el = await seo();
    const KEYWORDS = "manifest-metadata-site-keywords";
    const SAME_AS = "manifest-metadata-site-sameAs";
    await waitUntil(() => input(el, PRIVATE), "fields drawn");
    const type = (key, value) => {
      const field = input(el, key);
      field.value = value;
      field.dispatchEvent(new Event("input", { bubbles: true }));
    };
    type(DOMAIN, "https://typed.example.edu");
    type(KEYWORDS, "typed");
    type(SAME_AS, "https://typed.example.edu/me");
    input(el, PRIVATE).click();
    await waitUntil(
      () =>
        el.values[DOMAIN] === "https://typed.example.edu" &&
        el.values[KEYWORDS] === "typed" &&
        el.values[SAME_AS] !== "" &&
        el.values[PRIVATE] === true,
      "edits staged",
    );
    el.discard();
    await waitUntil(
      () =>
        input(el, DOMAIN)?.value === "https://example.edu" &&
        input(el, KEYWORDS)?.value === "" &&
        input(el, SAME_AS)?.value === "" &&
        input(el, PRIVATE)?.checked === false,
      "fields show the saved values",
    );
    expect(el.changedFields.length).to.equal(0);
  });
});
