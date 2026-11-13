/**
 * Copyright 2026 cjh6976-prog, Brandon Park, The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
/** Browser client for the proposed on-premises @system custom-code contract.
 * Credentials are provided by app-hax; this client never creates a session.
 */
export class CustomCodeAPI {
  constructor({
    endpoint,
    credentials,
    fetchImpl = (...args) => globalThis.fetch(...args),
    now = Date.now,
  }) {
    this.endpoint = endpoint;
    this.credentials = credentials;
    this.fetch = fetchImpl;
    this.now = now;
    this.generation = 0;
    this.retryUntil = 0;
    this.clearNonce();
  }

  clearNonce() {
    this.nonce = "";
    this.expiresAt = 0;
    this.nonceUserToken = "";
  }

  dispose() {
    this.generation++;
    this.retryUntil = 0;
    this.clearNonce();
  }

  hasAuthorization() {
    const { jwt, userToken } = this.credentials();
    if (
      !jwt ||
      this.now() >= this.expiresAt ||
      this.nonceUserToken !== userToken
    )
      this.clearNonce();
    return !!this.nonce;
  }

  async request(operation, { method = "GET", body, signal, query = {} } = {}) {
    const endpoint = await this.endpoint(operation);
    if (!endpoint)
      throw new Error(
        "This HAX backend does not provide custom-code endpoints yet. Your draft is preserved.",
      );
    const url = new URL(endpoint, globalThis.location.href);
    if (url.origin !== globalThis.location.origin)
      throw new Error("Custom-code endpoints must use this HAX server.");
    const { jwt, userToken } = this.credentials();
    if (!jwt || !userToken) {
      this.clearNonce();
      throw Object.assign(
        new Error("Sign in to HAX before editing global code."),
        { code: "SESSION_INVALID" },
      );
    }
    const headers = {
      Authorization: `Bearer ${jwt}`,
      "X-HAXCMS-User-Token": userToken,
    };
    if (body) headers["Content-Type"] = "application/json";
    if (this.hasAuthorization())
      headers["X-HAXCMS-Reauthentication"] = this.nonce;
    Object.entries(query).forEach(([key, value]) =>
      url.searchParams.set(key, value),
    );
    const response = await this.fetch(url.href, {
      method,
      headers,
      signal,
      cache: "no-store",
      credentials: "same-origin",
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    if (
      !(response.headers.get("content-type") || "").includes("application/json")
    ) {
      throw new Error(
        `HAX returned HTTP ${response.status} instead of JSON. Check the custom-code endpoints.`,
      );
    }
    const envelope = await response.json();
    if (!envelope || typeof envelope !== "object")
      throw new Error("Invalid HAX response.");
    const data = envelope.data || envelope;
    if (!response.ok || envelope.status !== 200) {
      const code = data.code || envelope.code;
      if (
        ["SESSION_INVALID", "USER_TOKEN_INVALID", "REAUTH_REQUIRED"].includes(
          code,
        )
      )
        this.clearNonce();
      const retry = data.retryAfterSeconds || envelope.retryAfterSeconds;
      if (
        code === "AUTH_RATE_LIMITED" &&
        Number.isInteger(retry) &&
        retry > 0 &&
        retry <= 60
      ) {
        this.retryUntil = this.now() + retry * 1000;
      }
      throw Object.assign(
        new Error(
          data.message || envelope.message || "Unable to complete the request.",
        ),
        { code },
      );
    }
    return data;
  }

  async authenticate(password, signal) {
    this.clearNonce();
    const generation = this.generation;
    const { userToken } = this.credentials();
    const result = await this.request("reauthenticate", {
      method: "POST",
      body: { password },
      signal,
    });
    if (
      (signal && signal.aborted) ||
      generation !== this.generation ||
      userToken !== this.credentials().userToken
    )
      return null;
    if (
      typeof result.nonce !== "string" ||
      !result.nonce ||
      result.expiresInSeconds !== 60 ||
      !Number.isSafeInteger(result.expiresAt) ||
      result.expiresAt <= this.now()
    ) {
      throw new Error(
        "Invalid or expired authorization response. Please try again.",
      );
    }
    this.nonce = result.nonce;
    this.nonceUserToken = userToken;
    this.expiresAt = Math.min(result.expiresAt, this.now() + 60_000);
    this.retryUntil = 0;
    return result;
  }

  async source(signal) {
    const result = await this.request("getCustomCode", { signal });
    if (typeof result.javascript !== "string" || typeof result.css !== "string")
      throw new Error("Invalid saved-code response.");
    return result;
  }

  history(language, id = "", signal) {
    return this.request("getCustomCodeHistory", {
      signal,
      query: { language, ...(id ? { id } : {}) },
    });
  }

  /** Retry only an explicit pre-write authorization rejection, once. */
  async save(snapshot, reauthenticate) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        return await this.request("saveCustomCode", {
          method: "PATCH",
          body: snapshot,
        });
      } catch (error) {
        if (error.code !== "REAUTH_REQUIRED" || attempt !== 0) throw error;
        if (!(await reauthenticate())) return null;
      }
    }
    return null;
  }
}
