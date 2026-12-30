/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 *
 * The fresh sign-in check, front end side (haxtheweb/issues#3505).
 *
 * A backend refuses some actions with 403 and the code REAUTH_REQUIRED until
 * the person has just proved it is them (their password, or a passkey once
 * they have one): turning on a plugin whose
 * manifest asks for it, and a plugin operation whose contract says
 * x-hax-reauth (haxcms-plugins spec/05), and changing their password or
 * passkeys. The refusal names a scope. The proof for that scope gives a nonce, good for one request within a
 * minute, which goes back in the X-HAXCMS-Reauthentication header.
 *
 * withReauthentication() is the whole flow for a caller: send, and when the
 * answer is that refusal, ask (haxcms-admin-reauthenticate) and send once
 * more with the nonce. Nothing here keeps a password or a nonce.
 */

/** the header a nonce travels in */
export const REAUTH_HEADER = "X-HAXCMS-Reauthentication";

/** the code a backend refuses with */
export const REAUTH_REQUIRED = "REAUTH_REQUIRED";

// what a scope looks like: <plugin or area>.<action>, lowercase with dashes
const SCOPE = /^[a-z0-9]+(?:-[a-z0-9]+)*(?:\.[a-z0-9]+(?:-[a-z0-9]+)*)+$/;

function isObject(value) {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

/**
 * The scope an answer asks a fresh sign-in check for, or "" when the answer
 * is anything else. Reads every shape an answer arrives in: makeCall's
 * ({ status, data }), MicroFrontendRegistry's ({ status, code, body }) and
 * a plugin engine's own ({ status, body: { code, scope } }).
 * @param {*} answer
 * @returns {string}
 */
export function reauthenticationScope(answer) {
  if (!isObject(answer) || answer.status !== 403) {
    return "";
  }
  const holders = [answer.data, answer.body, answer];
  if (isObject(answer.body)) {
    holders.unshift(answer.body.data);
  }
  for (const holder of holders) {
    if (
      isObject(holder) &&
      holder.code === REAUTH_REQUIRED &&
      typeof holder.scope === "string" &&
      holder.scope.length <= 96 &&
      SCOPE.test(holder.scope)
    ) {
      return holder.scope;
    }
  }
  return "";
}

/**
 * Prove it is the signed-in person for a scope.
 * @param {string} scope
 * @param {string|object} proof a password, { assertion } or
 *   { recovery: true } (reauthenticateAppHAXSession)
 * @returns {Promise<{status: number, nonce: string, retryAfter: number}>}
 */
export async function reauthenticateSession(scope, proof) {
  const { reauthenticateAppHAXSession } =
    await import("@haxtheweb/app-hax/lib/v2/app-hax-system-api-registry.js");
  return reauthenticateAppHAXSession(scope, proof);
}

/**
 * Send a request, and when the backend answers that it needs a fresh
 * sign-in check, ask the person and send it once more with the nonce.
 * @param {function(string): Promise<*>} send makes the request; its
 *   argument is the nonce to put in REAUTH_HEADER, "" on the first try
 * @param {Object} [options] { ask }: stands in for the dialog (tests)
 * @returns {Promise<*>} the answer; the refusal itself when the person
 *   cancels
 */
export async function withReauthentication(send, options = {}) {
  const answer = await send("");
  const scope = reauthenticationScope(answer);
  if (scope === "") {
    return answer;
  }
  let ask = options && typeof options.ask === "function" ? options.ask : null;
  if (!ask) {
    ({ adminReauthenticate: ask } =
      await import("../admin/haxcms-admin-reauthenticate.js"));
  }
  const nonce = await ask({ scope });
  if (typeof nonce !== "string" || nonce === "") {
    return answer;
  }
  return send(nonce);
}
