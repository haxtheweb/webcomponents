/**
 * Copyright 2026 cjh6976-prog, Brandon Park, The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { expect } from "@open-wc/testing";
import { CustomCodeAPI } from "../lib/custom-code-api.js";
const json = (status, data) =>
  new Response(JSON.stringify({ status, data }), {
    status,
    headers: { "content-type": "application/json" },
  });
describe("custom-code real-session client", () => {
  let now, credentials, requests, respond, api;
  beforeEach(() => {
    now = 100000;
    credentials = { jwt: "hax-jwt", userToken: "hax-user-token" };
    requests = [];
    respond = () =>
      json(200, {
        nonce: "encrypted-timestamp",
        expiresAt: now + 60000,
        expiresInSeconds: 60,
      });
    api = new CustomCodeAPI({
      credentials: () => credentials,
      endpoint: (op) => `/system/api/v1/${op}`,
      now: () => now,
      fetchImpl: async (url, options) => {
        requests.push({ url, ...options });
        return respond();
      },
    });
  });
  it("sends the real session credentials and only the password for reauthentication", async () => {
    await api.authenticate("account-password");
    expect(requests).to.have.length(1);
    expect(requests[0].headers.Authorization).to.equal("Bearer hax-jwt");
    expect(requests[0].headers["X-HAXCMS-User-Token"]).to.equal(
      "hax-user-token",
    );
    expect(JSON.parse(requests[0].body)).to.deep.equal({
      password: "account-password",
    });
  });
  it("reuses the nonce across payloads without extending the one-minute deadline", async () => {
    await api.authenticate("password");
    respond = () => json(200, { revision: { id: "revision" } });
    now += 30000;
    await api.save({ language: "javascript", code: "const first = 1;" });
    now += 29999;
    await api.save({ language: "css", code: "body {}" });
    expect(
      requests.slice(1).map((r) => r.headers["X-HAXCMS-Reauthentication"]),
    ).to.deep.equal(["encrypted-timestamp", "encrypted-timestamp"]);
    now++;
    expect(api.hasAuthorization()).to.equal(false);
  });
  it("clears the nonce on account changes and disposal", async () => {
    await api.authenticate("password");
    credentials = { jwt: "other", userToken: "other-user" };
    expect(api.hasAuthorization()).to.equal(false);
    await api.authenticate("password");
    api.dispose();
    expect(api.hasAuthorization()).to.equal(false);
  });
  it("ignores authentication completed after disposal", async () => {
    let finish;
    respond = () =>
      new Promise((resolve) => {
        finish = resolve;
      });
    const task = api.authenticate("password");
    while (!finish) await Promise.resolve();
    api.dispose();
    finish(
      json(200, {
        nonce: "late",
        expiresAt: now + 60000,
        expiresInSeconds: 60,
      }),
    );
    await task;
    expect(api.hasAuthorization()).to.equal(false);
  });
  it("retries once on REAUTH_REQUIRED with the same snapshot", async () => {
    let calls = 0,
      prompts = 0;
    respond = () =>
      ++calls === 1
        ? json(403, { code: "REAUTH_REQUIRED" })
        : json(200, { revision: {} });
    const snapshot = { language: "css", code: "body {}" };
    await api.save(snapshot, async () => {
      prompts++;
      return true;
    });
    expect(prompts).to.equal(1);
    expect(requests.map((r) => JSON.parse(r.body))).to.deep.equal([
      snapshot,
      snapshot,
    ]);
  });
  it("does not retry ambiguous network failures", async () => {
    respond = () => {
      throw new Error("Connection lost");
    };
    let prompts = 0;
    try {
      await api.save({ language: "css", code: "" }, async () => {
        prompts++;
        return true;
      });
    } catch (error) {
      expect(error.message).to.equal("Connection lost");
    }
    expect(requests).to.have.length(1);
    expect(prompts).to.equal(0);
  });
  it("preserves cooldowns and cancels expired saves without resending", async () => {
    respond = () =>
      json(429, { code: "AUTH_RATE_LIMITED", retryAfterSeconds: 60 });
    try {
      await api.authenticate("wrong");
    } catch (error) {
      expect(error.code).to.equal("AUTH_RATE_LIMITED");
    }
    expect(api.retryUntil).to.equal(now + 60000);
    respond = () => json(403, { code: "REAUTH_REQUIRED" });
    expect(
      await api.save({ language: "css", code: "" }, async () => false),
    ).to.equal(null);
    expect(requests).to.have.length(2);
  });
  it("recovers the original cooldown after a refresh using server time", async () => {
    let serverTime = 900000;
    const retryUntil = serverTime + 40000;
    respond = () =>
      json(200, {
        javascript: "",
        css: "",
        reauthentication: { serverTime, retryUntil },
      });
    await api.source();
    const originalDeadline = api.retryUntil;
    expect(originalDeadline).to.equal(now + 40000);
    now += 10000;
    serverTime += 10000;
    const refreshed = new CustomCodeAPI({
      credentials: () => credentials,
      endpoint: api.endpoint,
      fetchImpl: api.fetch,
      now: api.now,
    });
    await refreshed.source();
    expect(refreshed.retryUntil).to.equal(originalDeadline);
    expect(refreshed.hasAuthorization()).to.equal(false);
    now += 30000;
    serverTime += 30000;
    await refreshed.source();
    expect(refreshed.retryUntil).to.equal(0);
  });
  it("does not let an older source response clear a newer cooldown", async () => {
    let finish;
    respond = () =>
      new Promise((resolve) => {
        finish = resolve;
      });
    const source = api.source();
    while (!finish) await Promise.resolve();
    respond = () =>
      json(429, { code: "AUTH_RATE_LIMITED", retryAfterSeconds: 60 });
    try {
      await api.authenticate("wrong");
    } catch (error) {
      expect(error.code).to.equal("AUTH_RATE_LIMITED");
    }
    const deadline = api.retryUntil;
    finish(
      json(200, {
        javascript: "",
        css: "",
        reauthentication: { serverTime: now, retryUntil: 0 },
      }),
    );
    await source;
    expect(api.retryUntil).to.equal(deadline);
  });
  it("ignores cooldown recovery for an account that changed while loading", async () => {
    let finish;
    respond = () =>
      new Promise((resolve) => {
        finish = resolve;
      });
    const source = api.source();
    while (!finish) await Promise.resolve();
    credentials = { jwt: "other", userToken: "other-user" };
    finish(
      json(200, {
        javascript: "",
        css: "",
        reauthentication: { serverTime: now, retryUntil: now + 60000 },
      }),
    );
    try {
      await source;
      expect.fail("Stale account response must be rejected");
    } catch (error) {
      expect(error.name).to.equal("AbortError");
    }
    expect(api.retryUntil).to.equal(0);
  });
  it("scopes in-memory draft identity to the account and endpoint without exposing credentials", async () => {
    const first = await api.draftScope();
    expect(first.key).to.match(/^hax-custom-code-draft:v1:[a-f0-9]{64}$/);
    expect(first.key).not.to.include(credentials.userToken);
    expect(first.key).not.to.include(credentials.jwt);
    expect(first.isCurrent()).to.equal(true);
    credentials = { ...credentials, jwt: "refreshed-jwt" };
    expect((await api.draftScope()).key).to.equal(first.key);
    credentials = { jwt: "other-jwt", userToken: "other-user-token" };
    expect(first.isCurrent()).to.equal(false);
    const other = await api.draftScope();
    expect(other.key).not.to.equal(first.key);
    api.endpoint = () => "/another-installation/system/api/v1/getCustomCode";
    expect((await api.draftScope()).key).not.to.equal(other.key);
    api.dispose();
    expect(other.isCurrent()).to.equal(false);
  });
  it("fails closed for missing/external endpoints and anonymous sessions", async () => {
    for (const endpoint of [() => "", () => "https://example.invalid/save"]) {
      api.endpoint = endpoint;
      let failed = false;
      try {
        await api.source();
      } catch {
        failed = true;
      }
      expect(failed).to.equal(true);
    }
    api.endpoint = () => "/system/api/v1/getCustomCode";
    credentials = {};
    try {
      await api.source();
    } catch (error) {
      expect(error.code).to.equal("SESSION_INVALID");
    }
    expect(requests).to.have.length(0);
  });
});

describe("custom-code scope authorization", () => {
  it("shares the original nonce across immutable targets without extending expiry or mixing draft keys", async () => {
    let now = 100000;
    const requests = [];
    const account = new CustomCodeAPI({
      credentials: () => ({ jwt: "jwt", userToken: "user-token" }),
      endpoint: (operation) => `/system/${operation}`,
      now: () => now,
      fetchImpl: async (url, options) => {
        requests.push({ url, ...options });
        if (url.includes("reauthenticate"))
          return json(200, {
            nonce: "proof",
            expiresAt: 160000,
            expiresInSeconds: 60,
          });
        return json(200, {
          javascript: "",
          css: "",
          overrides: { javascript: false, css: false },
          account: { javascript: "", css: "" },
        });
      },
    });
    const operations = {
      getSiteCustomCode: "/x/api/v1/configuration/custom-code",
      saveSiteCustomCode: "/x/api/v1/configuration/custom-code",
      getSiteCustomCodeHistory: "/x/api/v1/configuration/custom-code/history",
    };
    const one = account.forSite(
      { name: "one", id: "id-one", key: "key-one" },
      operations,
    );
    const two = account.forSite(
      { name: "two", id: "id-two", key: "key-two" },
      operations,
    );
    await one.authenticate("password");
    expect(requests[0].url).to.include("scope=site");
    expect(requests[0].url).to.include("siteId=id-one");
    expect(account.hasAuthorization()).to.equal(true);
    now += 30000;
    await two.save({ language: "css", code: "" });
    expect(requests[1].headers["X-HAXCMS-Reauthentication"]).to.equal("proof");
    expect(requests[1].url).to.include("siteId=id-two");
    expect(JSON.parse(requests[1].body)).to.deep.equal({
      language: "css",
      code: "",
    });
    await account.source();
    await one.source();
    await two.source();
    const keys = await Promise.all([
      account.draftScope(),
      one.draftScope(),
      two.draftScope(),
    ]);
    expect(new Set(keys.map((entry) => entry.key)).size).to.equal(3);
    now = 160000;
    expect(two.hasAuthorization()).to.equal(false);
  });
});
