import { expect, fixture, html, waitUntil } from "@open-wc/testing";

globalThis.appSettings = {};

const { loadWhatsNew } = await import("../lib/v2/app-hax-whats-new-data.js");
await import("../lib/v2/app-hax-attention.js");

/** a bell about sites only: its What's New feed loaded, then emptied */
async function bell() {
  await loadWhatsNew();
  const el = await fixture(html`<app-hax-attention></app-hax-attention>`);
  await waitUntil(() => el.messages.length > 0, "the feed loads");
  el.messages = [];
  el._countUnseen();
  await el.updateComplete;
  return el;
}

const site = (title, status) => ({
  id: title,
  title: title,
  slug: "/sites/" + title + "/",
  metadata: { site: status ? { status: status } : {} },
});

describe("app-hax-attention (haxtheweb/issues#3455)", () => {
  it("shows no badge until a site has a status", async () => {
    const el = await bell();
    el.sites = [site("one"), site("two")];
    await el.updateComplete;
    expect(el.overall).to.equal("");
    expect(el.shadowRoot.querySelector(".attention-status")).to.equal(null);
    expect(el.summary(el.findings)).to.equal("Nothing needs your attention");
  });

  it("rolls sites up to the worst state, worst first", async () => {
    const el = await bell();
    el.sites = [
      site("review", { pageCheck: { state: "check", fix: 0, check: 2 } }),
      site("clear", { pageCheck: { state: "clear", fix: 0, check: 0 } }),
      site("fix", { pageCheck: { state: "fix", fix: 3, check: 0 } }),
      site("publish", {
        pageCheck: { state: "clear" },
        publish: { changes: 1 },
      }),
    ];
    await el.updateComplete;
    expect(el.overall).to.equal("fix");
    expect(el.findings.map((f) => f.label)).to.deep.equal([
      "fix",
      "review",
      "publish",
    ]);
    expect(el.findings[0].description).to.equal("Page check: 3 to fix");
    expect(el.summary(el.findings)).to.equal(
      "1 site to fix, 1 to review, 1 with unpublished changes",
    );
    const button = el.shadowRoot.querySelector("#attentionbutton");
    expect(button.getAttribute("aria-label")).to.contain("1 site to fix");
    // one count across all three, in the worst one's tone
    const badge = el.shadowRoot.querySelector(
      ".attention-count .ddd-indicator",
    );
    expect(badge.getAttribute("data-tone")).to.equal("error");
    expect(badge.textContent.trim()).to.equal("3");
    expect(el.shadowRoot.querySelector(".attention-status")).to.equal(null);
  });

  it("is clear when every site with a status is clear", async () => {
    const el = await bell();
    el.sites = [site("clear", { pageCheck: { state: "clear" } })];
    await el.updateComplete;
    expect(el.overall).to.equal("clear");
    expect(el.summary(el.findings)).to.equal("All your sites are clear");
    // nothing to count: the clear state shows instead
    expect(el.shadowRoot.querySelector(".attention-count")).to.equal(null);
    expect(el.shadowRoot.querySelector(".attention-status")).to.not.equal(null);
  });

  it("counts unpublished changes alone in the info tone", async () => {
    const el = await bell();
    el.sites = [
      site("publish", {
        pageCheck: { state: "clear" },
        publish: { changes: 2 },
      }),
    ];
    await el.updateComplete;
    const badge = el.shadowRoot.querySelector(
      ".attention-count .ddd-indicator",
    );
    expect(badge.getAttribute("data-tone")).to.equal("info");
    expect(badge.textContent.trim()).to.equal("1");
  });
});
