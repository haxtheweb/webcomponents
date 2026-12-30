import { expect } from "@open-wc/testing";
import "../lib/core/haxcms-site-router.js";
import "../lib/core/haxcms-site-editor.js";
import { store } from "../lib/core/haxcms-site-store.js";
import {
  askOldAddress,
  isRedirectUrl,
  keepsOldAddresses,
  redirectPath,
} from "../lib/core/utils/site-redirects.js";

// Old page addresses in the front end (haxtheweb/issues#3580)
const page = (to) =>
  `<!DOCTYPE html><html><head><meta http-equiv="refresh" content="0; url=${to}"></head><body><main><h1><a href="${to}">T</a></h1></main></body></html>`;
const answer = (body, more = {}) => ({
  ok: true,
  redirected: false,
  url: "",
  text: async () => body,
  ...more,
});

describe("site-redirects", () => {
  const { fetch } = globalThis;
  afterEach(() => {
    globalThis.fetch = fetch;
  });

  it("knows what the address of a page can be", () => {
    expect(redirectPath("/about/us/")).to.equal("about/us");
    expect(redirectPath("2019/handbook.html")).to.equal("2019/handbook.html");
    for (const no of ["", "/", "files/a.pdf", "x/api", "_config/a", "a//b"]) {
      expect(redirectPath(no), no).to.equal(null);
    }
    expect(redirectPath("a/../b")).to.equal(null);
    expect(redirectPath("a?b")).to.equal(null);
    expect(isRedirectUrl("https://example.com/a")).to.equal(true);
    expect(isRedirectUrl("javascript:alert(1)")).to.equal(false);
  });

  it("knows whether a site keeps old addresses", () => {
    const site = (settings) => ({ metadata: { site: { settings } } });
    expect(keepsOldAddresses(site({}))).to.equal(true);
    expect(keepsOldAddresses(site({ recordRedirects: false }))).to.equal(false);
    expect(keepsOldAddresses(site({ private: true }))).to.equal(false);
  });

  it("follows a server's redirect and a static host's page", async () => {
    globalThis.fetch = async () =>
      answer("", { redirected: true, url: "https://a.test/new" });
    expect(await askOldAddress("https://a.test/old")).to.equal(
      "https://a.test/new",
    );
    globalThis.fetch = async () => answer(page("../new/"));
    expect(await askOldAddress("https://a.test/x1/old/")).to.equal(
      "https://a.test/x1/new/",
    );
  });

  it("follows a redirect Safari only shows in the address", async () => {
    globalThis.fetch = async () => answer("", { url: "https://a.test/new" });
    expect(await askOldAddress("https://a.test/old")).to.equal(
      "https://a.test/new",
    );
    // the same address is no redirect, with a fragment or without
    globalThis.fetch = async () => answer("", { url: "https://a.test/old" });
    expect(await askOldAddress("https://a.test/old")).to.equal("");
    expect(await askOldAddress("https://a.test/old#part")).to.equal("");
  });

  it("answers nothing for a page that is no redirect, or no answer", async () => {
    globalThis.fetch = async () => answer("<main><h1><a href='/a'>A</a></h1>");
    expect(await askOldAddress("https://a.test/old")).to.equal("");
    globalThis.fetch = async () => answer("", { ok: false });
    expect(await askOldAddress("https://a.test/old")).to.equal("");
    globalThis.fetch = async () => {
      throw new TypeError("offline");
    };
    expect(await askOldAddress("https://a.test/old")).to.equal("");
  });

  it("leaves another website to the browser", async () => {
    globalThis.fetch = async (_address, { redirect }) => {
      if (redirect === "follow") {
        throw new TypeError("blocked");
      }
      return { type: "opaqueredirect" };
    };
    expect(await askOldAddress("https://a.test/old")).to.equal(
      "https://a.test/old",
    );
  });
});

describe("a link to an old address", () => {
  const { fetch } = globalThis;
  let router;
  let saved;
  let start;
  beforeEach(() => {
    saved = store.manifest;
    start = globalThis.location.href;
    store.manifest = {
      id: "r",
      title: "R",
      metadata: { site: { name: "r" }, theme: { variables: {} } },
      items: ["one", "two"].map((slug, order) => ({
        id: slug,
        title: slug,
        slug,
        location: `pages/${slug}/index.html`,
        order,
        parent: null,
        indent: 0,
        metadata: { published: true },
      })),
    };
    router = document.createElement("haxcms-site-router");
    router.baseURI = "/";
    document.body.appendChild(router);
  });
  afterEach(() => {
    router.remove();
    globalThis.fetch = fetch;
    globalThis.history.replaceState(null, "", start);
    store.manifest = saved;
  });
  const go = async (path) => {
    globalThis.history.pushState(null, "", path);
    router.router._resolve();
  };
  const settled = async (test) => {
    const { waitUntil } = await import("@open-wc/testing");
    await waitUntil(test, "settles");
  };

  it("opens the page it leads to, without a reload", async () => {
    await go("/one");
    globalThis.fetch = async () =>
      answer("", {
        redirected: true,
        url: `${globalThis.location.origin}/two`,
      });
    await go("/old-two#part");
    await settled(() => globalThis.location.pathname === "/two");
    expect(globalThis.location.hash).to.equal("#part");
    expect(store.location.route.name).to.equal("two");
  });

  it("shows the lost page when it leads nowhere, or in a circle", async () => {
    await go("/one");
    globalThis.fetch = async () => answer("<p>the site itself</p>");
    await go("/never-was");
    await settled(() => store.location.route.name === "404");
    globalThis.fetch = async () =>
      answer("", {
        redirected: true,
        url: `${globalThis.location.origin}/also-gone`,
      });
    await go("/one");
    await go("/gone");
    await settled(() => store.location.route.name === "404");
    expect(globalThis.location.pathname).to.equal("/gone");
  });

  it("forgets an answer that comes after the visitor moved on", async () => {
    await go("/one");
    let reply;
    globalThis.fetch = () => new Promise((resolve) => (reply = resolve));
    await go("/old-two");
    await go("/one");
    reply(answer("<p></p>"));
    await new Promise((resolve) => globalThis.requestAnimationFrame(resolve));
    expect(globalThis.location.pathname).to.equal("/one");
    expect(store.location.route.name).to.equal("one");
  });
});

describe("the note after a save", () => {
  let saved;
  beforeEach(() => {
    saved = store.manifest;
  });
  afterEach(() => {
    store.manifest = saved;
  });
  const { prototype } = customElements.get("haxcms-site-editor");
  const editor = {
    t: {
      oldAddressKept: "{message}. The old address will keep working.",
      oldAddressesKept: "{message}. The old addresses will keep working.",
    },
  };
  const site = (settings) => {
    store.manifest = {
      id: "n",
      title: "N",
      metadata: { site: { name: "n", settings }, theme: { variables: {} } },
      items: ["a", "b", "draft"].map((slug, order) => ({
        id: slug,
        title: slug,
        slug,
        location: `pages/${slug}/index.html`,
        order,
        parent: null,
        indent: 0,
        metadata: { published: slug !== "draft" },
      })),
    };
  };
  const kept = (pages) => prototype._addressesKept.call(editor, pages);

  it("counts published pages that moved", () => {
    site({});
    expect(kept([{ id: "a", slug: "a" }])).to.equal(0);
    expect(kept([{ id: "a", slug: "a2" }])).to.equal(1);
    expect(
      kept([
        { id: "a", slug: "a2" },
        { id: "b", slug: "b2" },
        { id: "draft", slug: "d2" },
        { id: "new", slug: "new" },
        null,
      ]),
    ).to.equal(2);
    const say = (n) =>
      prototype._withOldAddresses.call(editor, "Page saved", n);
    expect(say(0)).to.equal("Page saved");
    expect(say(1)).to.equal("Page saved. The old address will keep working.");
    expect(say(2)).to.equal("Page saved. The old addresses will keep working.");
  });

  it("promises nothing when moves aren't kept", () => {
    site({ recordRedirects: false });
    expect(kept([{ id: "a", slug: "a2" }])).to.equal(0);
    site({ private: true });
    expect(kept([{ id: "a", slug: "a2" }])).to.equal(0);
  });
});
