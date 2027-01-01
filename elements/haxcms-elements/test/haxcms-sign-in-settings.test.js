import { fixture, expect, html, waitUntil } from "@open-wc/testing";
import { setViewport } from "@web/test-runner-commands";
import "../lib/core/ui/haxcms-sign-in-settings.js";
import { answerAdminDialogs } from "./fixtures/admin-dialog-answers.js";

const KEYS = [
  {
    id: "abc",
    name: "Work laptop",
    createdAt: Date.UTC(2026, 10, 2),
    lastUsedAt: Date.UTC(2026, 11, 3),
    host: "hax.example",
    worksHere: true,
  },
  {
    id: "def",
    name: "Phone",
    createdAt: Date.UTC(2026, 10, 2),
    lastUsedAt: null,
    host: "other.example",
    worksHere: false,
  },
];

// stands in for the backend: answers in order, and remembers what was asked
const backend = (over = {}, keys = []) => {
  const asked = [];
  let list = keys;
  const ok = (data = {}) => ({ status: 200, code: "", message: "", data });
  return {
    asked,
    passkeysSupported: () => true,
    accountAssurance: async () =>
      ok({
        methods: ["password"],
        passkeyCount: list.length,
        passkeysAvailable: true,
        passwordChangeable: true,
        passwordMinLength: 12,
      }),
    listPasskeys: async () => ok({ passkeys: list }),
    accountEmail: async () => ok({ email: "", pending: "", mailReady: true }),
    setEmail: async (email) => {
      asked.push(["setEmail", email]);
      return ok({ email: "", pending: email, mailReady: true });
    },
    confirmEmail: async (code) => {
      asked.push(["confirmEmail", code]);
      return ok({ email: "me@x.test", pending: "", mailReady: true });
    },
    removeEmail: async () => {
      asked.push(["removeEmail"]);
      return ok({ email: "", pending: "", mailReady: true });
    },
    changePassword: async (p) => {
      asked.push(["changePassword", p]);
      return ok();
    },
    addPasskey: async (name) => {
      asked.push(["addPasskey", name]);
      list = [...list, { ...KEYS[0], name }];
      return ok();
    },
    renamePasskey: async (id, name) => {
      asked.push(["renamePasskey", id, name]);
      list = list.map((p) => (p.id === id ? { ...p, name } : p));
      return ok();
    },
    removePasskey: async (id) => {
      asked.push(["removePasskey", id]);
      list = list.filter((p) => p.id !== id);
      return ok();
    },
    ...over,
  };
};

const make = async (account) => {
  const el = await fixture(
    html`<haxcms-sign-in-settings
      .account="${account}"
    ></haxcms-sign-in-settings>`,
  );
  await el.__loading;
  await el.updateComplete;
  return el;
};
const $ = (el, s) => el.shadowRoot.querySelector(s);
const type = async (el, id, text) => {
  const field = $(el, "#" + id);
  await waitUntil(() => field.field);
  field.field.value = text;
  field.field.dispatchEvent(new Event("input", { bubbles: true }));
  await waitUntil(() => field.value === text);
  await el.updateComplete;
};
const saved = (el) => {
  const got = [];
  el.addEventListener("haxcms-sign-in-settings-saved", (e) =>
    got.push(e.detail),
  );
  return got;
};
const press = (el, name) =>
  $(el, `[data-testid="haxcms-sign-in-settings-${name}"]`).click();

describe("haxcms-sign-in-settings", () => {
  it("changes the password once both match and are long enough", async () => {
    const account = backend();
    const el = await make(account);
    const said = saved(el);
    expect($(el, "#new-password").getAttribute("autocomplete")).to.equal(
      "new-password",
    );
    await type(el, "new-password", "elevenchars");
    press(el, "change-password");
    await waitUntil(() => $(el, ".problem"));
    expect($(el, ".problem").textContent.trim()).to.equal(
      "Use at least 12 characters.",
    );
    await type(el, "new-password", "twelve chars");
    await type(el, "repeat-password", "twelve chart");
    press(el, "change-password");
    await waitUntil(() =>
      $(el, ".problem").textContent.includes("not the same"),
    );
    expect(account.asked).to.deep.equal([]);
    await type(el, "repeat-password", "twelve chars");
    press(el, "change-password");
    await waitUntil(() => said.length);
    expect(account.asked).to.deep.equal([["changePassword", "twelve chars"]]);
    expect(said[0].close).to.be.true;
    expect(said[0].message).to.contain("Every other browser was signed out");
    // nothing of it stays behind
    expect(el._password + el._repeat).to.equal("");
  });

  it("says nothing when the check was declined, and why when refused", async () => {
    const answers = [
      { status: 403, code: "REAUTH_REQUIRED", message: "", data: {} },
      {
        status: 409,
        code: "PASSWORD_NOT_CHANGEABLE",
        message: "This password is set outside of HAXcms",
        data: {},
      },
    ];
    const el = await make(
      backend({ changePassword: async () => answers.shift() }),
    );
    await type(el, "new-password", "twelve chars");
    await type(el, "repeat-password", "twelve chars");
    press(el, "change-password");
    await waitUntil(() => answers.length === 1 && el._busy === "");
    expect($(el, ".problem")).to.equal(null);
    await el.updateComplete;
    press(el, "change-password");
    await waitUntil(() => $(el, ".problem"));
    expect($(el, ".problem").textContent).to.contain("outside of HAXcms");
  });

  it("does not offer a password that is set by the host", async () => {
    const base = await backend().accountAssurance();
    const el = await make(
      backend({
        accountAssurance: async () => ({
          ...base,
          data: { ...base.data, passwordChangeable: false },
        }),
      }),
    );
    expect($(el, "#new-password")).to.equal(null);
    expect(el.shadowRoot.textContent).to.contain("set where HAX is hosted");
  });

  it("confirms an email address with the code sent to it", async () => {
    const account = backend();
    const el = await make(account);
    const said = saved(el);
    expect($(el, "#email-code")).to.equal(null);
    await type(el, "new-email", " me@x.test ");
    press(el, "send-code");
    await waitUntil(() => $(el, "#email-code"));
    expect(el.shadowRoot.textContent).to.contain("code to me@x.test");
    await expect(el).shadowDom.to.be.accessible();
    await type(el, "email-code", "123456");
    press(el, "confirm-email");
    await waitUntil(() => said.length);
    expect(account.asked).to.deep.equal([
      ["setEmail", "me@x.test"],
      ["confirmEmail", "123456"],
    ]);
    expect(el.shadowRoot.textContent).to.contain("links go to me@x.test");
    press(el, "remove-email");
    await waitUntil(() => said.length === 2);
    expect(el.shadowRoot.textContent).to.not.contain("links go to");
  });

  it("suggests the address given while installing, and tells the bell once confirmed", async () => {
    const account = backend({
      accountEmail: async () => ({
        status: 200,
        data: {
          email: "",
          pending: "",
          suggested: "me@x.test",
          mailReady: true,
        },
      }),
    });
    const el = await make(account);
    let told = 0;
    const listen = () => told++;
    globalThis.addEventListener("app-hax-notifications-refresh", listen);
    expect(el._newEmail).to.equal("me@x.test");
    expect(account.asked).to.deep.equal([]);
    await el._sendCode(new Event("submit"));
    expect(account.asked[0]).to.deep.equal(["setEmail", "me@x.test"]);
    await el._confirmEmail(new Event("submit"));
    globalThis.removeEventListener("app-hax-notifications-refresh", listen);
    expect(told).to.equal(2);
    expect(el._newEmail).to.equal("");
  });

  it("says where email is set up, and leaves it out on an older backend", async () => {
    const el = await make(
      backend({
        accountEmail: async () => ({
          status: 200,
          data: { email: "", pending: "", mailReady: false },
        }),
      }),
    );
    expect($(el, "#new-email")).to.equal(null);
    expect(el.shadowRoot.textContent).to.contain("System Settings, Email");
    const old = await make(
      backend({ accountEmail: async () => ({ status: 404, data: {} }) }),
    );
    expect($(old, "#email-heading")).to.equal(null);
  });

  it("adds a passkey and shows it", async () => {
    const account = backend();
    const el = await make(account);
    const said = saved(el);
    expect(el.shadowRoot.textContent).to.contain("No passkeys yet.");
    await type(el, "passkey-name", " Desk ");
    press(el, "add-passkey");
    await waitUntil(() => said.length);
    expect(account.asked).to.deep.equal([["addPasskey", "Desk"]]);
    expect(said[0]).to.deep.equal({ message: "Passkey added.", close: false });
    expect($(el, "li strong").textContent).to.equal("Desk");
  });

  it("closing the browser's prompt adds nothing", async () => {
    const el = await make(
      backend({
        addPasskey: async () => ({ status: 0, data: {}, cancelled: true }),
      }),
    );
    press(el, "add-passkey");
    await waitUntil(() => $(el, ".problem"));
    expect($(el, ".problem").textContent.trim()).to.equal(
      "No passkey was added.",
    );
  });

  it("says so where passkeys can't work", async () => {
    const el = await make(backend({ passkeysSupported: () => false }));
    expect($(el, "#add-passkey")).to.equal(null);
    expect(el.shadowRoot.textContent).to.contain("need a secure address");
  });

  it("renames and removes, and names each button after its passkey", async () => {
    const account = backend({}, KEYS);
    const el = await make(account);
    const said = saved(el);
    const rows = [...el.shadowRoot.querySelectorAll("li")];
    expect(rows[0].textContent).to.contain("Last used");
    expect(rows[1].textContent).to.contain("Not used yet");
    expect(rows[1].textContent).to.contain("Only works at other.example");
    expect($(el, "button.rename").getAttribute("aria-label")).to.equal(
      "Rename Work laptop",
    );
    press(el, "rename");
    await el.updateComplete;
    await type(el, "rename-passkey", "Desk");
    press(el, "save-name");
    await waitUntil(() => said.length === 1);
    expect(account.asked.pop()).to.deep.equal(["renamePasskey", "abc", "Desk"]);
    expect(el.shadowRoot.activeElement).to.equal($(el, "button.rename"));

    const stop = answerAdminDialogs({ confirm: () => true });
    press(el, "remove");
    await waitUntil(() => said.length === 2);
    stop();
    expect(account.asked.pop()).to.deep.equal(["removePasskey", "abc"]);
    expect(el.shadowRoot.querySelectorAll("li").length).to.equal(1);
  });

  it("tells someone who came in with a one-time link", async () => {
    const base = await backend().accountAssurance();
    const el = await make(
      backend({
        accountAssurance: async () => ({
          ...base,
          data: { ...base.data, methods: ["recovery"] },
        }),
      }),
    );
    expect($(el, ".note").textContent).to.contain("one-time link");
  });

  it("every button has an icon and a label; passes the audit, light and dark", async () => {
    const el = await make(backend({}, KEYS));
    for (const b of el.shadowRoot.querySelectorAll("button")) {
      expect(b.querySelector("simple-icon-lite"), b.outerHTML).to.exist;
      expect(b.textContent.trim()).to.not.equal("");
    }
    await expect(el).shadowDom.to.be.accessible();
    el.style.colorScheme = "dark";
    // the buttons fade to their dark colors
    await Promise.all(
      el.shadowRoot.getAnimations().map((a) => a.finished.catch(() => {})),
    );
    await expect(el).shadowDom.to.be.accessible();
  });

  it("fits a phone without scrolling sideways", async () => {
    await setViewport({ width: 320, height: 640 });
    try {
      const el = await make(backend({}, KEYS));
      expect(el.scrollWidth).to.be.at.most(el.clientWidth);
    } finally {
      await setViewport({ width: 1024, height: 768 });
    }
  });
});
