/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 *
 * The signed-in person's own password and passkeys, front end side
 * (haxtheweb/issues#3505): the requests, and the browser's passkey prompts.
 * The backend decides everything; nothing here keeps a password, a passkey
 * or a nonce. Actions that need a fresh sign-in check go through
 * withReauthentication, so the person is asked only when the backend asks.
 */
import { withReauthentication } from "./haxcms-reauthentication.js";

async function send(method, path, body, nonce) {
  const { fetchAppHAXAccount } =
    await import("@haxtheweb/app-hax/lib/v2/app-hax-system-api-registry.js");
  return fetchAppHAXAccount(method, path, body, nonce);
}

/**
 * What proof this account can give and what can be changed here.
 * @returns {Promise<{status: number, data: object}>} 404 where the
 *   deployment has no such thing (HAXiam, no sign-in at all)
 */
export async function accountAssurance() {
  return send("GET", "session/assurance");
}

/** whether this browser, at this address, can use passkeys at all */
export function passkeysSupported() {
  return (
    globalThis.isSecureContext === true &&
    typeof globalThis.PublicKeyCredential === "function" &&
    !!(globalThis.navigator && globalThis.navigator.credentials)
  );
}

function toBytes(value) {
  const text = globalThis.atob(
    String(value).replace(/-/g, "+").replace(/_/g, "/"),
  );
  return Uint8Array.from(text, (c) => c.charCodeAt(0));
}

function fromBytes(buffer) {
  return globalThis
    .btoa(
      Array.from(new Uint8Array(buffer), (b) => String.fromCharCode(b)).join(
        "",
      ),
    )
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

const withIds = (list) =>
  (Array.isArray(list) ? list : []).map((c) => ({ ...c, id: toBytes(c.id) }));

/**
 * The browser's prompt for a new passkey.
 * @param {object} options as the backend made them
 * @returns {Promise<object|null>} what the backend needs to keep it, or null
 *   when the person cancelled or this device can't make one
 */
export async function createPasskey(options) {
  let made = null;
  try {
    made = await globalThis.navigator.credentials.create({
      publicKey: {
        ...options,
        challenge: toBytes(options.challenge),
        user: { ...options.user, id: toBytes(options.user.id) },
        excludeCredentials: withIds(options.excludeCredentials),
      },
    });
    const answer = made.response;
    return {
      id: fromBytes(made.rawId),
      response: {
        clientDataJSON: fromBytes(answer.clientDataJSON),
        authenticatorData: fromBytes(answer.getAuthenticatorData()),
        publicKey: fromBytes(answer.getPublicKey()),
        publicKeyAlgorithm: answer.getPublicKeyAlgorithm(),
        transports: answer.getTransports ? answer.getTransports() : [],
      },
    };
  } catch (e) {
    // a passkey for this account is already on the device
    if (e && e.name === "InvalidStateError") {
      throw e;
    }
    return null;
  }
}

/**
 * The browser's prompt to use a passkey.
 * @returns {Promise<object|null>} the answer, or null when it was cancelled
 */
export async function answerPasskey(options) {
  try {
    const got = await globalThis.navigator.credentials.get({
      publicKey: {
        ...options,
        challenge: toBytes(options.challenge),
        allowCredentials: withIds(options.allowCredentials),
      },
    });
    return {
      id: fromBytes(got.rawId),
      response: {
        clientDataJSON: fromBytes(got.response.clientDataJSON),
        authenticatorData: fromBytes(got.response.authenticatorData),
        signature: fromBytes(got.response.signature),
      },
    };
  } catch {
    return null;
  }
}

/** The challenge to answer with a passkey, for one scope. */
export async function passkeyChallenge(scope) {
  return send("POST", "session/reauthenticate/options", { scope });
}

export async function changePassword(newPassword) {
  return withReauthentication((nonce) =>
    send("POST", "user/password", { newPassword }, nonce),
  );
}

export async function listPasskeys() {
  return send("GET", "user/passkeys");
}

/**
 * Add a passkey: the fresh sign-in check, the browser's prompt, then keep it.
 * @returns {Promise<object>} the last answer; `cancelled` is true when the
 *   person closed the browser's prompt
 */
export async function addPasskey(name) {
  const options = await withReauthentication((nonce) =>
    send("POST", "user/passkeys/options", {}, nonce),
  );
  if (options.status !== 200) {
    return options;
  }
  let credential = null;
  try {
    credential = await createPasskey(options.data);
  } catch {
    return { status: 409, code: "PASSKEY_EXISTS", message: "", data: {} };
  }
  if (!credential) {
    return { status: 0, code: "", message: "", data: {}, cancelled: true };
  }
  return send("POST", "user/passkeys", { name, credential });
}

export async function renamePasskey(id, name) {
  return send("PATCH", `user/passkeys/${encodeURIComponent(id)}`, { name });
}

export async function removePasskey(id) {
  return withReauthentication((nonce) =>
    send("DELETE", `user/passkeys/${encodeURIComponent(id)}`, undefined, nonce),
  );
}

/** The account's email address: { email, pending, mailReady }. */
export async function accountEmail() {
  return send("GET", "user/email");
}

/** Send a code to a new address; it counts once confirmEmail has the code. */
export async function setEmail(email) {
  return withReauthentication((nonce) =>
    send("POST", "user/email", { email }, nonce),
  );
}

export async function confirmEmail(code) {
  return send("POST", "user/email/verify", { code });
}

export async function removeEmail() {
  return withReauthentication((nonce) =>
    send("DELETE", "user/email", undefined, nonce),
  );
}
