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
    this._cooldownGeneration = 0;
    this.clearNonce();
  }

  /** An immutable target client shares only the account's in-memory password proof. */
  forSite(site, operations) {
    const root = this._authorization || this;
    const names = {
      getCustomCode: "getSiteCustomCode",
      saveCustomCode: "saveSiteCustomCode",
      getCustomCodeHistory: "getSiteCustomCodeHistory",
    };
    const client = new CustomCodeAPI({
      endpoint: (operation) =>
        names[operation]
          ? operations[names[operation]]
          : root.endpoint(operation),
      credentials: root.credentials,
      fetchImpl: root.fetch,
      now: root.now,
    });
    client.target = { scope: "site", siteName: site.name, siteId: site.id };
    client.site = site;
    client._authorization = root;
    return client;
  }

  sites(signal) {
    return this.request("getCustomCodeSites", { signal });
  }

  clearNonce() {
    if (this._authorization) return this._authorization.clearNonce();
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
    if (this._authorization) return this._authorization.hasAuthorization();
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
    query = { ...(this.target || {}), ...query };
    if (!endpoint)
      throw new Error(
        "This HAX backend does not provide custom-code endpoints yet. Your draft is preserved.",
      );
    const url = new URL(endpoint, globalThis.location.href);
    if (url.origin !== globalThis.location.origin)
      throw new Error("Custom-code endpoints must use this HAX server.");
    const { jwt, userToken } = this.credentials();
    const generation = this.generation;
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
      headers["X-HAXCMS-Reauthentication"] = (
        this._authorization || this
      ).nonce;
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
        [
          "SESSION_INVALID",
          "USER_TOKEN_INVALID",
          "REAUTH_REQUIRED",
          "PERMISSION_DENIED",
        ].includes(code)
      )
        this.clearNonce();
      const retry = data.retryAfterSeconds || envelope.retryAfterSeconds;
      if (
        code === "AUTH_RATE_LIMITED" &&
        Number.isInteger(retry) &&
        retry > 0 &&
        retry <= 60 &&
        generation === this.generation &&
        userToken === this.credentials().userToken
      ) {
        this.retryUntil = this.now() + retry * 1000;
        this._cooldownGeneration++;
      }
      throw Object.assign(
        new Error(
          data.message || envelope.message || "Unable to complete the request.",
        ),
        { code },
      );
    }
    if (
      operation !== "reauthenticate" &&
      (generation !== this.generation ||
        userToken !== this.credentials().userToken)
    )
      throw Object.assign(
        new Error(
          "The account changed while loading custom code. Reopen JS/CSS.",
        ),
        { name: "AbortError" },
      );
    return data;
  }

  async authenticate(password, signal, requester = this) {
    if (this._authorization)
      return this._authorization.authenticate(password, signal, this);
    this.clearNonce();
    const generation = this.generation;
    const { userToken } = this.credentials();
    const result = await requester.request("reauthenticate", {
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
    this._cooldownGeneration++;
    return result;
  }

  async source(signal) {
    const startedAt = this.now();
    const generation = this.generation;
    const cooldownGeneration = this._cooldownGeneration;
    const { userToken } = this.credentials();
    const result = await this.request("getCustomCode", { signal });
    if (
      generation !== this.generation ||
      userToken !== this.credentials().userToken
    )
      throw Object.assign(
        new Error("The HAX account changed while loading code. Reopen JS/CSS."),
        { name: "AbortError" },
      );
    if (typeof result.javascript !== "string" || typeof result.css !== "string")
      throw new Error("Invalid saved-code response.");
    const status = result.reauthentication;
    if (
      status &&
      Number.isSafeInteger(status.serverTime) &&
      status.serverTime > 0 &&
      Number.isSafeInteger(status.retryUntil) &&
      status.retryUntil >= 0 &&
      status.retryUntil <= status.serverTime + 60000 &&
      generation === this.generation &&
      cooldownGeneration === this._cooldownGeneration &&
      userToken === this.credentials().userToken
    ) {
      // Map the server's remaining duration to the local clock. Starting at
      // request time conservatively subtracts transit time and never adds a
      // fresh minute when the panel is recreated or the page is refreshed.
      this.retryUntil =
        status.retryUntil > status.serverTime
          ? startedAt + status.retryUntil - status.serverTime
          : 0;
      this._cooldownGeneration++;
    }
    this.sourceData = result;
    this._draftSourceContext = { generation, userToken };
    return result;
  }

  /** In-memory account/target identity; authorization is never written to storage. */
  async draftScope() {
    const generation = this.generation;
    const { jwt, userToken } = this.credentials();
    const source = this._draftSourceContext;
    if (
      source &&
      (source.generation !== generation || source.userToken !== userToken)
    )
      throw Object.assign(
        new Error(
          "The HAX account changed. Reopen JS/CSS to load its saved code.",
        ),
        { name: "AbortError" },
      );
    if (!jwt || !userToken) return null;
    const endpoint = await this.endpoint("getCustomCode");
    if (!endpoint) return null;
    const url = new URL(endpoint, globalThis.location.href);
    if (url.origin !== globalThis.location.origin) return null;
    const digest = await globalThis.crypto.subtle.digest(
      "SHA-256",
      new TextEncoder().encode(
        JSON.stringify(
          this.target
            ? [url.href, userToken, this.target.scope, this.site.key]
            : [url.href, userToken],
        ),
      ),
    );
    const key =
      "hax-custom-code-draft:v1:" +
      Array.from(new Uint8Array(digest), (byte) =>
        byte.toString(16).padStart(2, "0"),
      ).join("");
    const isCurrent = () =>
      generation === this.generation &&
      !!this.credentials().jwt &&
      userToken === this.credentials().userToken;
    if (source && !isCurrent())
      throw Object.assign(
        new Error(
          "The HAX account changed. Reopen JS/CSS to load its saved code.",
        ),
        { name: "AbortError" },
      );
    return isCurrent() ? { key, isCurrent } : null;
  }

  get _cooldownGeneration() {
    return this._authorization
      ? this._authorization._cooldownGeneration
      : this._cooldownVersion || 0;
  }

  set _cooldownGeneration(value) {
    if (this._authorization) this._authorization._cooldownGeneration = value;
    else this._cooldownVersion = value;
  }

  get retryUntil() {
    return this._authorization
      ? this._authorization.retryUntil
      : this._retryUntil || 0;
  }

  set retryUntil(value) {
    if (this._authorization) this._authorization.retryUntil = value;
    else this._retryUntil = value;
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
