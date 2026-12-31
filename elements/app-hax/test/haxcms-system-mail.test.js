import { fixture, expect, html, waitUntil } from "@open-wc/testing";
import { setViewport } from "@web/test-runner-commands";
import "../lib/v2/admin/haxcms-system-mail.js";
import "../lib/v2/app-hax-site-login.js";
import { store } from "../lib/v2/AppHaxStore.js";

const SAVED = {
  host: "smtp.x.test",
  port: 587,
  security: "starttls",
  username: "mailer",
  hasPassword: true,
  fromAddress: "hax@x.test",
  fromName: "Our HAX",
  replyTo: "",
  address: "https://x.test/",
  ready: true,
  testTo: "me@x.test",
};
const EMPTY = {
  host: "",
  port: 587,
  security: "starttls",
  username: "",
  hasPassword: false,
  fromAddress: "",
  fromName: "",
  replyTo: "",
  address: "",
  ready: false,
  testTo: "",
};
const ok = (data) => ({ status: 200, code: "", message: "", data });

const make = async (answers) => {
  const asked = [];
  const el = await fixture(
    html`<haxcms-system-mail
      .request="${async (method, path, body) => {
        asked.push([method, path, body]);
        return answers[`${method} ${path}`];
      }}"
    ></haxcms-system-mail>`,
  );
  await el.__loading;
  await el.updateComplete;
  return { el, asked };
};
const $ = (el, s) => el.shadowRoot.querySelector(s);
const press = (el, name) =>
  $(el, `[data-testid="haxcms-system-mail-${name}"]`).click();
const type = async (el, id, text) => {
  const field = $(el, id);
  await waitUntil(() => field.field);
  field.field.value = text;
  field.field.dispatchEvent(new Event("input", { bubbles: true }));
  await el.updateComplete;
};

describe("haxcms-system-mail", () => {
  it("starts with this HAX's own address and offers no test yet", async () => {
    const { el } = await make({ "GET configuration/mail": ok(EMPTY) });
    expect($(el, "#mail-address").value).to.contain(location.origin);
    expect($(el, "[data-testid=haxcms-system-mail-test]")).to.equal(null);
    expect(el.shadowRoot.textContent).to.contain("Email is not set up.");
  });

  const POSTIE = { id: "postie", title: "Postie" };
  const pick = async (el, value) => {
    await waitUntil(() => $(el, "#mail-transport").field);
    const { field } = $(el, "#mail-transport");
    field.value = value;
    field.dispatchEvent(new Event("change", { bubbles: true }));
    await el.updateComplete;
  };

  it("offers a plugin to send through only where one can", async () => {
    const { el } = await make({ "GET configuration/mail": ok(SAVED) });
    expect($(el, "#mail-transport")).to.equal(null);
    const none = await make({
      "GET configuration/mail": ok({ ...SAVED, transport: "", transports: [] }),
    });
    expect($(none.el, "#mail-transport")).to.equal(null);
  });

  for (const scheme of ["light", "dark"]) {
    it(`leaves the mail server out when a plugin sends, and keeps it (${scheme})`, async () => {
      const { el, asked } = await make({
        "GET configuration/mail": ok({
          ...SAVED,
          transport: "",
          transports: [POSTIE],
        }),
        "PATCH configuration/mail": ok({
          ...SAVED,
          transport: "postie",
          transports: [POSTIE],
        }),
      });
      el.style.colorScheme = scheme;
      expect($(el, "#mail-host")).to.not.equal(null);
      await pick(el, "postie");
      expect($(el, "#mail-host")).to.equal(null);
      const send = $(el, "#mail-transport");
      expect(send.description).to.contain("under Plugins");
      // the help bubble is new with the choice: let it draw before the audit
      await waitUntil(() => {
        const tip = send.shadowRoot.querySelector("simple-tooltip");
        return tip && tip.shadowRoot && tip.shadowRoot.querySelector("slot");
      });
      await expect(el).shadowDom.to.be.accessible();
      press(el, "save");
      await waitUntil(() => $(el, ".note.good"));
      expect(asked[1][2].mailSettings.transport).to.equal("postie");
      await pick(el, "smtp");
      expect($(el, "#mail-host").value).to.equal("smtp.x.test");
      press(el, "save");
      await waitUntil(() => asked.length === 3);
      expect(asked[2][2].mailSettings.transport).to.equal("");
    });
  }

  it("says when the plugin that was picked is off", async () => {
    const { el } = await make({
      "GET configuration/mail": ok({
        ...SAVED,
        ready: false,
        transport: "postie",
        transports: [],
      }),
    });
    expect($(el, "#mail-transport").value).to.equal("postie");
    expect($(el, "#mail-transport").description).to.contain("turned off");
  });

  it("saves what is in the fields, and a password only when one is typed", async () => {
    const { el, asked } = await make({
      "GET configuration/mail": ok(SAVED),
      "PATCH configuration/mail": ok({ ...SAVED, fromName: "New" }),
    });
    expect($(el, "#mail-password").value).to.equal("");
    await type(el, "#mail-fromName", "New");
    press(el, "save");
    await waitUntil(() => $(el, ".note.good"));
    const sent = asked[1][2].mailSettings;
    expect(sent.fromName).to.equal("New");
    expect(sent.port).to.equal(587);
    expect("password" in sent).to.be.false;
    await type(el, "#mail-password", "a word");
    press(el, "save");
    await waitUntil(() => asked.length === 3);
    expect(asked[2][2].mailSettings.password).to.equal("a word");
    await waitUntil(() => el._values.password === "");
  });

  it("marks the field the backend refused and goes to it", async () => {
    const { el } = await make({
      "GET configuration/mail": ok(SAVED),
      "PATCH configuration/mail": {
        status: 400,
        data: { field: "host" },
        message: "x",
      },
    });
    press(el, "save");
    await waitUntil(() => el._wrong === "host");
    await waitUntil(() => el.shadowRoot.activeElement === $(el, "#mail-host"));
    expect($(el, "#mail-host").errorMessage).to.contain("server's name");
    await $(el, "#mail-host").updateComplete;
    await el.updateComplete;
    await expect(el).shadowDom.to.be.accessible();
  });

  it("sends a test and says where it went, or why not", async () => {
    const answers = {
      "GET configuration/mail": ok(SAVED),
      "POST configuration/mail/test": ok({ sentTo: "me@x.test" }),
    };
    const { el } = await make(answers);
    press(el, "test");
    await waitUntil(() => $(el, ".note.good"));
    expect($(el, ".note.good").textContent).to.contain("me@x.test");
    answers["POST configuration/mail/test"] = {
      status: 502,
      code: "MAIL_AUTH",
      message: "The mail server refused the user name or password",
      data: {},
    };
    press(el, "test");
    await waitUntil(() => $(el, ".note.bad"));
    expect($(el, ".note.bad").getAttribute("role")).to.equal("alert");
    expect($(el, ".note.bad").textContent).to.contain("refused the user name");
  });

  it("says so where it can't be set up", async () => {
    const { el } = await make({
      "GET configuration/mail": { status: 404, data: {} },
    });
    expect($(el, "form")).to.equal(null);
    expect(el.shadowRoot.textContent).to.contain("can't be set up here");
  });

  it("passes the audit, light and dark, and fits a phone", async () => {
    await setViewport({ width: 320, height: 700 });
    try {
      const { el } = await make({ "GET configuration/mail": ok(SAVED) });
      for (const b of el.shadowRoot.querySelectorAll("button")) {
        expect(b.querySelector("simple-icon-lite")).to.exist;
      }
      expect(el.scrollWidth).to.be.at.most(el.clientWidth);
      await expect(el).shadowDom.to.be.accessible();
      el.style.colorScheme = "dark";
      await Promise.all(
        el.shadowRoot.getAnimations().map((a) => a.finished.catch(() => {})),
      );
      el.style.backgroundColor = "#262626";
      await expect(el).shadowDom.to.be.accessible();
    } finally {
      await setViewport({ width: 1024, height: 768 });
    }
  });
});

describe("app-hax-site-login: a sign-in link by email", () => {
  let settings;
  let appEl;
  beforeEach(() => {
    settings = store.appSettings;
    appEl = store.appEl;
    store.appEl = { playSound: () => {}, reset: () => {} };
  });
  afterEach(() => {
    store.appSettings = settings;
    store.appEl = appEl;
  });
  const login = async (emailSignIn, answer) => {
    store.appSettings = { emailSignIn };
    const asked = [];
    const el = await fixture(
      html`<app-hax-site-login
        .request="${async (...a) => {
          asked.push(a);
          return answer;
        }}"
      ></app-hax-site-login>`,
    );
    el.username = "ada";
    el.hidePassword = false;
    await el.updateComplete;
    return { el, asked };
  };
  const button = (el) => $(el, "[data-testid=app-hax-site-login-email-link]");

  it("is offered only when the backend can send one", async () => {
    expect(button((await login(false)).el)).to.equal(null);
    expect(button((await login(undefined)).el)).to.equal(null);
    expect(button((await login(true)).el).textContent.trim()).to.equal(
      "Email me a sign-in link",
    );
  });

  it("asks once and says what happens next", async () => {
    const { el, asked } = await login(true, { status: 202 });
    button(el).click();
    button(el).click();
    await waitUntil(() => el.errorMSG.includes("on its way"));
    expect(asked).to.deep.equal([
      ["POST", "session/magic-link/request", { username: "ada" }],
    ]);
    await el.updateComplete;
    await expect(el).shadowDom.to.be.accessible();
  });

  it("can be tried again when it could not be sent", async () => {
    const { el, asked } = await login(true, { status: 0 });
    button(el).click();
    await waitUntil(() => el.errorMSG.includes("Try again"));
    button(el).click();
    await waitUntil(() => asked.length === 2);
  });
});
