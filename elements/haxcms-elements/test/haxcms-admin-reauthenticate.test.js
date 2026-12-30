import { expect, waitUntil } from "@open-wc/testing";
import { adminReauthenticate } from "../lib/core/admin/haxcms-admin-reauthenticate.js";
import {
  REAUTH_HEADER,
  reauthenticationScope,
  withReauthentication,
} from "../lib/core/utils/haxcms-reauthentication.js";
import { HAXCMSSitePluginsAPI } from "../lib/core/utils/haxcms-site-plugins-api.js";
import { SITE_API_STATE_KEY } from "../lib/core/utils/site-api-auth-fetch.js";

const current = async () => {
  await waitUntil(() => document.querySelector("haxcms-admin-reauthenticate"));
  const el = document.querySelector("haxcms-admin-reauthenticate");
  await el.updateComplete;
  await waitUntil(() => el.shadowRoot.querySelector("dialog").open);
  return el;
};

// type into the simple-fields-field the way a person does
const type = async (el, text) => {
  const field = el.shadowRoot.querySelector("#password");
  await waitUntil(() => field.field);
  field.field.value = text;
  field.field.dispatchEvent(new Event("input", { bubbles: true }));
  await waitUntil(() => el.value === text);
  await el.updateComplete;
};

const refusal = (scope) => ({
  status: 403,
  data: {
    message: "A fresh sign-in check is required",
    code: "REAUTH_REQUIRED",
    scope,
  },
});

describe("haxcms-admin-reauthenticate", () => {
  afterEach(() => {
    document
      .querySelectorAll("haxcms-admin-reauthenticate")
      .forEach((n) => n.remove());
  });

  it("asks for the password and resolves with the nonce", async () => {
    const asked = [];
    const answer = adminReauthenticate({
      scope: "custom-code.save",
      check: async (scope, password) => {
        asked.push([scope, password]);
        return { status: 200, nonce: "v1.abc.123.def", retryAfter: 0 };
      },
    });
    const el = await current();
    const root = el.shadowRoot;
    const field = root.querySelector("#password");
    expect(field.getAttribute("type")).to.equal("password");
    expect(field.getAttribute("autocomplete")).to.equal("current-password");
    // the HAX dialog frame: a named dialog with a titled bar and a close
    expect(
      root.querySelector("dialog").getAttribute("aria-labelledby"),
    ).to.equal("title");
    expect(
      root.querySelector(".hax-ui-dialog-title").textContent.trim(),
    ).to.equal("Confirm it's you");
    expect(
      root.querySelector(".hax-ui-dialog-close").getAttribute("aria-label"),
    ).to.equal("Close");
    // both actions carry an icon and a label
    expect(
      root.querySelector(".ok simple-icon-lite").getAttribute("icon"),
    ).to.equal("hax:admin-unlock");
    expect(root.querySelector(".ok").textContent.trim()).to.equal("Continue");
    expect(
      root.querySelector(".cancel simple-icon-lite").getAttribute("icon"),
    ).to.equal("hax:admin-close");
    // nothing to check until something is typed
    expect(root.querySelector(".ok").disabled).to.be.true;
    await type(el, "  spaces kept  ");
    expect(root.querySelector(".ok").disabled).to.be.false;
    root.querySelector(".ok").click();
    expect(await answer).to.equal("v1.abc.123.def");
    // the password went to the check as typed, and nowhere else
    expect(asked).to.deep.equal([["custom-code.save", "  spaces kept  "]]);
    expect(el.value).to.equal("");
    expect(document.querySelector("haxcms-admin-reauthenticate")).to.equal(
      null,
    );
  });

  it("a wrong password says so, clears the field and stays open", async () => {
    let tries = 0;
    const answer = adminReauthenticate({
      scope: "custom-code.save",
      check: async () => {
        tries += 1;
        return tries === 1
          ? { status: 401, nonce: "", retryAfter: 0 }
          : { status: 200, nonce: "nonce-2", retryAfter: 0 };
      },
    });
    const el = await current();
    const root = el.shadowRoot;
    await type(el, "wrong");
    root.querySelector(".ok").click();
    await waitUntil(() => root.querySelector(".problem"));
    const problem = root.querySelector(".problem");
    expect(problem.getAttribute("role")).to.equal("alert");
    expect(problem.textContent.trim()).to.equal(
      "That password is not correct.",
    );
    expect(el.value).to.equal("");
    expect(root.querySelector("dialog").open).to.be.true;
    await type(el, "right");
    root.querySelector(".ok").click();
    expect(await answer).to.equal("nonce-2");
  });

  it("asks for a passkey once the account has one", async () => {
    const real = Object.getOwnPropertyDescriptor(
      globalThis.navigator.credentials.constructor.prototype,
      "get",
    );
    const fetched = globalThis.fetch;
    const asked = [];
    const assertionBytes = new Uint8Array([1, 2, 3]).buffer;
    const answers = [null, true];
    globalThis.navigator.credentials.get = async (o) => {
      expect(o.publicKey.challenge).to.be.an.instanceof(Uint8Array);
      if (!answers.shift()) {
        throw new DOMException("closed", "NotAllowedError");
      }
      return {
        rawId: assertionBytes,
        response: {
          clientDataJSON: assertionBytes,
          authenticatorData: assertionBytes,
          signature: assertionBytes,
        },
      };
    };
    try {
      const answer = adminReauthenticate({
        scope: "a.b",
        assurance: async () => ({
          status: 200,
          data: { methods: ["passkey"] },
        }),
        check: async (scope, proof) => {
          asked.push([scope, proof]);
          return { status: 200, nonce: "n", retryAfter: 0 };
        },
      });
      const el = await current();
      el._passkeyAnswer = async () => {
        const { answerPasskey } =
          await import("../lib/core/utils/haxcms-account.js");
        return answerPasskey({ challenge: "AQID", allowCredentials: [] });
      };
      const root = el.shadowRoot;
      expect(root.querySelector("#password")).to.equal(null);
      const ok = root.querySelector(".ok");
      expect(ok.textContent.trim()).to.equal("Use passkey");
      expect(root.activeElement).to.equal(ok);
      expect(ok.disabled).to.be.false;
      await expect(el).shadowDom.to.be.accessible();
      ok.click();
      await waitUntil(() => root.querySelector(".problem"));
      expect(asked.length).to.equal(0);
      root.querySelector(".ok").click();
      expect(await answer).to.equal("n");
      expect(asked[0][0]).to.equal("a.b");
      expect(asked[0][1].assertion.id).to.equal("AQID");
    } finally {
      delete globalThis.navigator.credentials.get;
      if (real) {
        Object.defineProperty(
          globalThis.navigator.credentials.constructor.prototype,
          "get",
          real,
        );
      }
      globalThis.fetch = fetched;
    }
  });

  it("does not ask someone who just came in with a one-time link", async () => {
    const asked = [];
    const nonce = await adminReauthenticate({
      scope: "a.b",
      assurance: async () => ({
        status: 200,
        data: { methods: ["recovery", "password"] },
      }),
      check: async (scope, proof) => {
        asked.push(proof);
        return { status: 200, nonce: "n", retryAfter: 0 };
      },
    });
    expect(nonce).to.equal("n");
    expect(asked).to.deep.equal([{ recovery: true }]);
  });

  it("says how to get back in when no passkey works here", async () => {
    const answer = adminReauthenticate({
      scope: "a.b",
      assurance: async () => ({ status: 200, data: { methods: [] } }),
    });
    const el = await current();
    expect(el.shadowRoot.querySelector("#message").textContent).to.contain(
      "one-time link",
    );
    expect(el.shadowRoot.querySelector(".ok")).to.equal(null);
    await expect(el).shadowDom.to.be.accessible();
    el.shadowRoot.querySelector(".cancel").click();
    expect(await answer).to.equal(null);
  });

  it("passes the accessibility audit, asking and after a wrong password", async () => {
    const answer = adminReauthenticate({
      scope: "custom-code.save",
      check: async () => ({ status: 401, nonce: "", retryAfter: 0 }),
    });
    const el = await current();
    const root = el.shadowRoot;
    await expect(el).shadowDom.to.be.accessible();
    await type(el, "wrong");
    root.querySelector(".ok").click();
    await waitUntil(() => root.querySelector(".problem"));
    await expect(el).shadowDom.to.be.accessible();
    // the field is named, and the dialog says what it is for
    expect(root.querySelector("#password").getAttribute("label")).to.equal(
      "Password",
    );
    expect(
      root.querySelector("dialog").getAttribute("aria-describedby"),
    ).to.equal("message");
    root.querySelector(".cancel").click();
    expect(await answer).to.equal(null);
  });

  it("the titlebar's close cancels too", async () => {
    const answer = adminReauthenticate({
      scope: "custom-code.save",
      check: async () => ({ status: 200, nonce: "never", retryAfter: 0 }),
    });
    const el = await current();
    el.shadowRoot.querySelector(".hax-ui-dialog-close").click();
    expect(await answer).to.equal(null);
  });

  it("resolves null from Cancel and from Escape", async () => {
    const check = async () => ({ status: 200, nonce: "never", retryAfter: 0 });
    const first = adminReauthenticate({ scope: "custom-code.save", check });
    let el = await current();
    el.shadowRoot.querySelector(".cancel").click();
    expect(await first).to.equal(null);
    const second = adminReauthenticate({ scope: "custom-code.save", check });
    el = await current();
    el.shadowRoot
      .querySelector("dialog")
      .dispatchEvent(new Event("cancel", { cancelable: true }));
    expect(await second).to.equal(null);
  });

  it("too many tries turns Continue off until the wait is over", async () => {
    const answer = adminReauthenticate({
      scope: "custom-code.save",
      check: async () => ({ status: 429, nonce: "", retryAfter: 30 }),
    });
    const el = await current();
    const root = el.shadowRoot;
    await type(el, "anything");
    root.querySelector(".ok").click();
    await waitUntil(() => root.querySelector(".problem"));
    expect(root.querySelector(".problem").textContent.trim()).to.contain(
      "Too many tries",
    );
    await type(el, "again");
    expect(root.querySelector(".ok").disabled).to.be.true;
    root.querySelector(".cancel").click();
    expect(await answer).to.equal(null);
  });

  it("a server without the check says so and offers only Cancel", async () => {
    const answer = adminReauthenticate({
      scope: "custom-code.save",
      check: async () => ({ status: 404, nonce: "", retryAfter: 0 }),
    });
    const el = await current();
    const root = el.shadowRoot;
    await type(el, "anything");
    root.querySelector(".ok").click();
    await waitUntil(() => root.querySelector(".problem"));
    expect(root.querySelector(".problem").textContent).to.contain(
      "can't run this check",
    );
    expect(root.querySelector(".ok")).to.equal(null);
    expect(root.querySelector("#password")).to.equal(null);
    root.querySelector(".cancel").click();
    expect(await answer).to.equal(null);
  });
});

describe("fresh sign-in check: reading a refusal", () => {
  it("finds the scope in every shape an answer arrives in", () => {
    expect(reauthenticationScope(refusal("custom-code.save"))).to.equal(
      "custom-code.save",
    );
    // MicroFrontendRegistry's shape
    expect(
      reauthenticationScope({
        status: 403,
        data: null,
        code: "REAUTH_REQUIRED",
        body: refusal("custom-code.enable"),
      }),
    ).to.equal("custom-code.enable");
    // a plugin engine's own
    expect(
      reauthenticationScope({
        status: 403,
        data: { error: "x", code: "REAUTH_REQUIRED", scope: "a-b.c" },
      }),
    ).to.equal("a-b.c");
  });

  it("is empty for anything else", () => {
    expect(reauthenticationScope(null)).to.equal("");
    expect(reauthenticationScope({ status: 200, data: {} })).to.equal("");
    expect(
      reauthenticationScope({ status: 403, data: { code: "SITE_NOT_OWNED" } }),
    ).to.equal("");
    // the code on another status, a missing scope and a malformed one
    expect(
      reauthenticationScope({ ...refusal("custom-code.save"), status: 401 }),
    ).to.equal("");
    expect(
      reauthenticationScope({ status: 403, data: { code: "REAUTH_REQUIRED" } }),
    ).to.equal("");
    expect(reauthenticationScope(refusal("Not A Scope"))).to.equal("");
    expect(reauthenticationScope(refusal("noaction"))).to.equal("");
  });
});

describe("fresh sign-in check: ask, then send again", () => {
  it("an answer that asks for nothing is sent once and nobody is asked", async () => {
    const sent = [];
    const answer = await withReauthentication(
      async (nonce) => {
        sent.push(nonce);
        return { status: 200, data: { ok: true } };
      },
      {
        ask: async () => {
          throw new Error("asked");
        },
      },
    );
    expect(sent).to.deep.equal([""]);
    expect(answer.data.ok).to.be.true;
  });

  it("a refusal asks for its scope and sends once more with the nonce", async () => {
    const sent = [];
    const asked = [];
    const answer = await withReauthentication(
      async (nonce) => {
        sent.push(nonce);
        return nonce
          ? { status: 200, data: { saved: true } }
          : refusal("custom-code.save");
      },
      {
        ask: async (options) => {
          asked.push(options.scope);
          return "nonce-1";
        },
      },
    );
    expect(asked).to.deep.equal(["custom-code.save"]);
    expect(sent).to.deep.equal(["", "nonce-1"]);
    expect(answer.data.saved).to.be.true;
  });

  it("cancelling leaves the refusal as the answer", async () => {
    const sent = [];
    const answer = await withReauthentication(
      async (nonce) => {
        sent.push(nonce);
        return refusal("custom-code.save");
      },
      { ask: async () => null },
    );
    expect(sent).to.deep.equal([""]);
    expect(reauthenticationScope(answer)).to.equal("custom-code.save");
  });

  it("a second refusal is the answer: it never asks twice", async () => {
    let asks = 0;
    const answer = await withReauthentication(
      async () => refusal("custom-code.save"),
      {
        ask: async () => {
          asks += 1;
          return "used-up";
        },
      },
    );
    expect(asks).to.equal(1);
    expect(answer.status).to.equal(403);
  });
});

describe("site plugins API: the fresh sign-in check", () => {
  const context = globalThis.HAXCMSContext;
  const state = globalThis[SITE_API_STATE_KEY];
  let api;
  let sent;
  beforeEach(() => {
    globalThis.HAXCMSContext = "nodejs";
    globalThis[SITE_API_STATE_KEY] = {
      siteApiBasePath: "/sites/demo/x/api",
      auth: { siteToken: "token-1" },
    };
    api = new HAXCMSSitePluginsAPI();
    api.announceChanges = false;
    sent = [];
    // where the request leaves: refused until it carries a nonce
    api._answer = async (href, init) => {
      const nonce = init.headers[REAUTH_HEADER] || "";
      sent.push(`${init.method} ${new URL(href).pathname} [${nonce}]`);
      if (new URL(href).pathname.endsWith("/openapi.json")) {
        return {
          status: 200,
          data: {
            paths: {
              "/x/api/v1/plugins/custom-code/code": {
                post: { operationId: "customCodeSave" },
              },
            },
          },
        };
      }
      return nonce ? { status: 200, data: { done: true } } : refusal(scope);
    };
  });
  afterEach(() => {
    globalThis.HAXCMSContext = context;
    globalThis[SITE_API_STATE_KEY] = state;
    document
      .querySelectorAll("haxcms-admin-reauthenticate")
      .forEach((n) => n.remove());
  });
  let scope = "";
  // the person passes the check the dialog asks for
  const pass = async (nonce) => {
    const el = await current();
    el.check = async () => ({ status: 200, nonce, retryAfter: 0 });
    await type(el, "a password");
    el.shadowRoot.querySelector(".ok").click();
    return el.scope;
  };

  it("turning on a plugin that asks: asks, then enables with the nonce", async () => {
    scope = "custom-code.enable";
    const enabling = api.makeCall("enableSystemPlugin", {
      plugin: "custom-code",
    });
    expect(await pass("nonce-on")).to.equal("custom-code.enable");
    const answer = await enabling;
    expect(answer.status).to.equal(200);
    expect(sent).to.deep.equal([
      "POST /sites/demo/x/api/v1/plugins/custom-code/enable []",
      "POST /sites/demo/x/api/v1/plugins/custom-code/enable [nonce-on]",
    ]);
  });

  it("an operation that asks: asks, then calls with the nonce", async () => {
    scope = "custom-code.save";
    const saving = api.callPluginOperation("custom-code", "customCodeSave", {
      body: { css: { enabled: true, code: "a{}" } },
    });
    expect(await pass("nonce-save")).to.equal("custom-code.save");
    const answer = await saving;
    expect(answer.data.done).to.be.true;
    expect(sent.slice(1)).to.deep.equal([
      "POST /sites/demo/x/api/v1/plugins/custom-code/code []",
      "POST /sites/demo/x/api/v1/plugins/custom-code/code [nonce-save]",
    ]);
  });

  it("cancelling leaves the plugin off and hands back the refusal", async () => {
    scope = "custom-code.enable";
    const enabling = api.makeCall("enableSystemPlugin", {
      plugin: "custom-code",
    });
    const el = await current();
    el.shadowRoot.querySelector(".cancel").click();
    const answer = await enabling;
    expect(answer.status).to.equal(403);
    expect(sent.length).to.equal(1);
  });
});
