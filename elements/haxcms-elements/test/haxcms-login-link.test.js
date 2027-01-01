import { expect, fixture, html, nextFrame, waitUntil } from "@open-wc/testing";
import { store } from "../lib/core/haxcms-site-store.js";
import {
  loginLinkOn,
  signInAddress,
  watchLoginLink,
} from "../lib/core/utils/site-login-link.js";
import "../lib/ui-components/layout/site-region.js";
import "../lib/ui-components/site/haxcms-login-link.js";
import "../lib/core/ui/haxcms-site-login.js";

// A site's "Log in" link (haxtheweb/issues#2345)
const CAMPUS =
  "https://hax.example.edu/login.php?return=%2Fbto108%2Fsites%2Fdemo%2F";
// what a change sets off is done by the next frame
const settle = () => nextFrame();
const links = () => [
  ...globalThis.document.querySelectorAll("haxcms-login-link"),
];
const site = (settings) => {
  store.manifest = {
    title: "Login link",
    items: [],
    metadata: { site: { name: "login-link", settings }, theme: {} },
  };
};
const signedOut = () =>
  globalThis.dispatchEvent(new CustomEvent("haxcms-not-logged-in"));

describe("where a login link goes", () => {
  it("to the sign-in page the server names, and back to this page", () => {
    const url = new URL(signInAddress("two/a page", CAMPUS));
    expect(url.origin + url.pathname).to.equal(
      "https://hax.example.edu/login.php",
    );
    expect(url.searchParams.get("return")).to.equal(
      "/bto108/sites/demo/two/a%20page",
    );
  });
  it("nowhere for what is no web address, or has no way back", () => {
    for (const bad of [
      "",
      undefined,
      "/login.php?return=/a/",
      "javascript:alert(1)?return=/a/",
      "https://hax.example.edu/login.php",
    ]) {
      expect(signInAddress("", bad)).to.equal("");
    }
  });
  it("a site asks for it with true and nothing else", () => {
    const on = (loginLink) =>
      loginLinkOn({ metadata: { site: { settings: { loginLink } } } });
    expect(on(true)).to.equal(true);
    expect(on("true")).to.equal(false);
    expect(on(undefined)).to.equal(false);
    expect(loginLinkOn(null)).to.equal(false);
  });
});

describe("when a login link shows", () => {
  let before = {};
  beforeEach(() => {
    before = {
      manifest: store.manifest,
      appSettings: store.appSettings,
      jwt: store.jwt,
    };
    watchLoginLink();
  });
  afterEach(async () => {
    site({});
    await settle();
    store.jwt = before.jwt;
    store.appSettings = before.appSettings;
    store.manifest = before.manifest;
    delete globalThis.HAXCMSSignIn;
  });

  it("never on a static copy, whatever the site says", async () => {
    site({ loginLink: true });
    await fixture(html`<site-region name="footerPrimary"></site-region>`);
    await settle();
    expect(links().length).to.equal(0);
  });

  it("as a link where people sign in elsewhere", async () => {
    globalThis.HAXCMSSignIn = CAMPUS;
    const footer = await fixture(
      html`<site-region name="footerPrimary"></site-region>`,
    );
    site({ loginLink: true });
    await waitUntil(() => links().length === 1);
    const [link] = links();
    await link.updateComplete;
    expect(link.parentElement).to.equal(footer);
    const a = link.shadowRoot.querySelector("a");
    expect(a.href.startsWith("https://hax.example.edu/login.php")).to.equal(
      true,
    );
    await expect(link).to.be.accessible();
  });

  it("once the backend says nobody is signed in, last in the footer, and goes away", async () => {
    site({ loginLink: true });
    store.appSettings = { login: "/system/api/v1/session/login" };
    const footer = await fixture(
      html`<site-region name="footerPrimary"></site-region>`,
    );
    await settle();
    expect(links().length).to.equal(0, "not before the backend answers");
    signedOut();
    await waitUntil(() => links().length === 1);
    const [link] = links();
    await link.updateComplete;
    expect(footer.lastElementChild).to.equal(link);
    const button = link.shadowRoot.querySelector("button");
    expect(button.textContent.trim()).to.equal("Log in");
    expect(button.getBoundingClientRect().height).to.be.at.least(24);
    await expect(link).to.be.accessible();
    // the region draws again: still one, still last
    await footer._buildRegion();
    await settle();
    expect(links().length).to.equal(1);
    expect(footer.lastElementChild).to.equal(links()[0]);
    // signed in
    store.jwt = "a.b.c";
    await waitUntil(() => links().length === 0);
    store.jwt = null;
    await waitUntil(() => links().length === 1);
    // turned off
    site({ loginLink: false });
    await waitUntil(() => links().length === 0);
  });

  it("at the end of each page's content where the theme draws no footer region", async () => {
    store.appSettings = { login: "/system/api/v1/session/login" };
    const page = globalThis.document.createElement("haxcms-site-builder");
    const theme = globalThis.document.createElement("div");
    page.appendChild(theme);
    globalThis.document.body.appendChild(page);
    signedOut();
    site({ loginLink: true });
    await waitUntil(() => links().length === 1, "in the content", {
      timeout: 4000,
    });
    expect(theme.lastElementChild).to.equal(links()[0]);
    expect(links()[0].alone).to.equal(true);
    // the next page
    theme.replaceChildren(globalThis.document.createElement("p"));
    await waitUntil(() => theme.lastElementChild === links()[0]);
    expect(theme.children.length).to.equal(2);
    // a theme with a footer takes its place
    const footer = await fixture(
      html`<site-region name="footerPrimary"></site-region>`,
    );
    await waitUntil(() => footer.lastElementChild === links()[0]);
    expect(links()[0].alone).to.equal(false);
    page.remove();
  });
});

describe("haxcms-site-login", () => {
  const open = async () => {
    const el = await fixture(html`<haxcms-site-login></haxcms-site-login>`);
    return el;
  };
  const before = {};
  beforeEach(() => {
    before.jwt = store.jwt;
    before.settings = globalThis.appSettings;
    globalThis.appSettings = { login: "/login" };
  });
  afterEach(() => {
    store.jwt = before.jwt;
    globalThis.appSettings = before.settings;
  });

  it("asks for a name, then a password, and signs in through the page's backend", async () => {
    const el = await open();
    const asked = [];
    const listen = (e) => asked.push(e.detail);
    globalThis.addEventListener("jwt-login-login", listen);
    const fill = async (id, value) => {
      const field = el.shadowRoot.querySelector(id);
      field.value = value;
      field.dispatchEvent(new Event("input"));
      await el.updateComplete;
      el.shadowRoot.querySelector(".hax-ui-btn.primary").click();
      await el.updateComplete;
    };
    await fill("#username", "ada");
    await fill("#password", "word");
    globalThis.removeEventListener("jwt-login-login", listen);
    expect(asked).to.deep.equal([{ username: "ada", password: "word" }]);
    await expect(el).to.be.accessible();
    // closes only once the session is confirmed
    let closed = 0;
    el.addEventListener("simple-modal-hide", () => closed++);
    globalThis.dispatchEvent(
      new CustomEvent("jwt-logged-in", { detail: true }),
    );
    await settle();
    expect(closed).to.equal(0);
    store.appSettings = {};
    store.jwt = "a.b.c";
    await waitUntil(() => closed === 1);
  });

  it("says so when the session can't be confirmed", async () => {
    const el = await open();
    globalThis.dispatchEvent(
      new CustomEvent("jwt-logged-in", { detail: true }),
    );
    signedOut();
    await el.updateComplete;
    expect(el.errorMSG).to.equal(el.t.sessionNotVerified);
  });

  it("offers an emailed link only where one can be sent", async () => {
    globalThis.appSettings.emailSignIn = true;
    const el = await open();
    el.username = "ada";
    el.hidePassword = false;
    await el.updateComplete;
    const link = '[data-testid="app-hax-site-login-email-link"]';
    expect(el.shadowRoot.querySelector(link)).to.not.equal(null);
    globalThis.appSettings.emailSignIn = false;
    el.requestUpdate();
    await el.updateComplete;
    expect(el.shadowRoot.querySelector(link)).to.equal(null);
  });
});
