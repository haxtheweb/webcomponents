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
