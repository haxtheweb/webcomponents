import { fixture, expect, html, waitUntil } from "@open-wc/testing";
import "../lib/core/haxcms-redirects-admin.js";
import { store } from "../lib/core/haxcms-site-store.js";

// Site Settings › Details › Redirects (haxtheweb/issues#3580). The site API
// is stubbed at the element's _call seam.
const LIST = [
  { from: "why", item: "page-1", source: "auto" },
  { from: "chat", url: "https://example.com/chat", source: "manual" },
];
const MANIFEST = {
  id: "s",
  title: "S",
  metadata: { site: { name: "s", settings: {} }, theme: { variables: {} } },
  items: [
    {
      id: "page-1",
      title: "Page One",
      slug: "page-one",
      location: "pages/page-1/index.html",
      order: 0,
      parent: null,
      indent: 0,
      metadata: { published: true },
    },
  ],
};

async function screen(calls, answers = {}) {
  const el = document.createElement("haxcms-redirects-admin");
  el._call = async (operation, params = {}, query = null) => {
    calls.push([operation, params, query]);
    return answers[operation] ?? { redirects: LIST, recording: true };
  };
  const host = await fixture(html`<div></div>`);
  host.appendChild(el);
  await waitUntil(() => !el.loading, "redirects load");
  await el.updateComplete;
  return el;
}
const button = (el, text) =>
  [...el.shadowRoot.querySelectorAll("button")].find((b) =>
    b.textContent.includes(text),
  );

describe("haxcms-redirects-admin", () => {
  let manifest;
  beforeEach(() => {
    manifest = store.manifest;
    store.manifest = structuredClone(MANIFEST);
  });
  afterEach(() => {
    store.manifest = manifest;
  });

  it("lists old addresses, and no button is red before it is confirmed", async () => {
    const el = await screen([]);
    expect(el.shadowRoot.querySelectorAll("li").length).to.equal(2);
    expect(el.shadowRoot.querySelectorAll("button.danger").length).to.equal(0);
    expect(button(el, "Delete")).to.exist;
    await expect(el).shadowDom.to.be.accessible();
  });

  // the confirmation is where the red is; press its action
  const confirmed = async (press) => {
    const done = press();
    await waitUntil(
      () =>
        document
          .querySelector("haxcms-admin-confirm")
          ?.shadowRoot?.querySelector("dialog")?.open,
    );
    const ok = document
      .querySelector("haxcms-admin-confirm")
      .shadowRoot.querySelector(".ok");
    expect(ok.classList.contains("danger-fill")).to.equal(true);
    ok.click();
    await done;
  };

  it("deletes one by its address, and clears the automatic ones", async () => {
    const calls = [];
    const el = await screen(calls);
    await confirmed(() => el._delete(LIST[0], false));
    expect(calls.at(-1)).to.deep.equal([
      "@site/deleteRedirects",
      {},
      { from: "why" },
    ]);
    await confirmed(() => el._clear(1));
    expect(calls.at(-1)).to.deep.equal([
      "@site/deleteRedirects",
      {},
      { source: "auto" },
    ]);
  });

  it("shows in the form why an address was refused", async () => {
    const el = await screen([], {
      "@site/addRedirect": { reason: "redirect-loop" },
    });
    const answer = await el._change("done", "@site/addRedirect", {});
    expect(answer).to.deep.equal({ ok: false, reason: "redirect-loop" });
    expect(el._reasons()["redirect-loop"]).to.equal(el.t.redirectsLoop);
    expect(el.redirects.length).to.equal(2);
  });

  it("puts the switch back when its save fails", async () => {
    const calls = [];
    const el = await screen(calls, {
      "@site/updateSiteSettings": { reason: "" },
    });
    await el._record(false);
    expect(calls.at(-1)[1]).to.deep.equal({
      settings: { recordRedirects: false },
    });
    expect(el.recording).to.equal(true);
  });

  it("keeps the switch when it saved", async () => {
    const el = await screen([], {
      "@site/updateSiteSettings": { settings: {} },
    });
    await el._record(false);
    expect(el.recording).to.equal(false);
  });

  it("says so when the list can't be read", async () => {
    const el = await screen([], { "@site/listRedirects": { reason: "" } });
    expect(el.shadowRoot.textContent).to.contain(el.t.redirectsLoadFailed);
  });
});
