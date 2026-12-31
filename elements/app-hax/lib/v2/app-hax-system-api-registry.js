/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { MicroFrontendRegistry } from "@haxtheweb/micro-frontend-registry/micro-frontend-registry.js";

const SYSTEM_STATE_KEY = "__AppHaxSystemApiRegistryState";
const SYSTEM_OPERATION_PREFIX = "@system/";
const SYSTEM_SPEC_BASE_PATH = "/system/api/v1";
const SYSTEM_METHODS = [
  "get",
  "post",
  "put",
  "patch",
  "delete",
  "options",
  "head",
];

function cleanString(value) {
  if (typeof value === "string") {
    return value.trim();
  }
  return "";
}

function normalizePath(value = "") {
  let normalized = cleanString(value);
  if (normalized === "") {
    return "";
  }
  if (normalized.charAt(0) !== "/") {
    normalized = "/" + normalized;
  }
  while (
    normalized.length > 1 &&
    normalized.charAt(normalized.length - 1) === "/"
  ) {
    normalized = normalized.substring(0, normalized.length - 1);
  }
  return normalized;
}

function deriveBasePath(appSettings = {}) {
  const siteApi = normalizePath(appSettings.siteApiBasePath || "");
  if (siteApi !== "") {
    const xApiIdx = siteApi.indexOf("/x/api");
    if (xApiIdx > 0) {
      return siteApi.substring(0, xApiIdx);
    }
  }
  return "";
}

function deriveSystemApiBasePath(appSettings = {}) {
  const basePath = deriveBasePath(appSettings);
  const rawSystemApiBasePath = cleanString(appSettings.systemApiBasePath || "");
  let fromSettings = normalizePath(rawSystemApiBasePath);
  if (fromSettings !== "") {
    // In HAXiam / multi-tenant contexts, systemApiBasePath may be relative
    // (no leading slash in the original value from appSettings) while
    // siteApiBasePath already includes the tenant base path. Only prepend the
    // base path for truly relative paths; if the original value already starts
    // with '/' it is an absolute server-root path and must not be prefixed.
    const isRelative = rawSystemApiBasePath.charAt(0) !== "/";
    if (
      basePath !== "" &&
      isRelative &&
      fromSettings.indexOf(basePath + "/") !== 0
    ) {
      fromSettings = basePath + fromSettings;
    }
    return fromSettings;
  }
  const explicitOpenApiPath = cleanString(appSettings.systemOpenApiPath || "");
  if (explicitOpenApiPath !== "") {
    return normalizePath(
      explicitOpenApiPath.replace(/\/openapi(?:\.json|\.yaml)?$/, ""),
    );
  }
  const fromConnectionSettings = cleanString(
    appSettings.connectionSettings || "",
  );
  // Only derive a system API base from connectionSettings when it actually
  // points at the real `<base>/session/connection-settings` endpoint. Demo /
  // fixture contexts set connectionSettings to a static JSON file (e.g.
  // `dist/dev/connectionSettings.json`) that does NOT match the suffix;
  // falling through here would produce a bogus base path and a 404 on
  // `<that path>/openapi.json`, so return "" and let the registry no-op.
  if (
    fromConnectionSettings !== "" &&
    /\/session\/connection-settings$/.test(fromConnectionSettings)
  ) {
    return normalizePath(
      fromConnectionSettings.replace(/\/session\/connection-settings$/, ""),
    );
  }
  const fromLoginPath = cleanString(appSettings.login || "");
  if (fromLoginPath !== "" && /\/session\/login$/.test(fromLoginPath)) {
    return normalizePath(fromLoginPath.replace(/\/session\/login$/, ""));
  }
  return "";
}

function getSystemOpenApiPath(appSettings = {}, systemApiBasePath = "") {
  const basePath = deriveBasePath(appSettings);
  let explicitPath = cleanString(appSettings.systemOpenApiPath || "");
  if (explicitPath !== "") {
    // Prepend tenant base path if the explicit path is relative
    if (explicitPath.charAt(0) !== "/" && basePath !== "") {
      explicitPath = basePath + "/" + explicitPath;
    }
    return explicitPath;
  }
  if (systemApiBasePath === "") {
    return "";
  }
  return `${systemApiBasePath}/openapi.json`;
}

function buildEndpoint(systemApiBasePath = "", openApiPath = "") {
  const normalizedBasePath = normalizePath(systemApiBasePath);
  if (normalizedBasePath === "") {
    return "";
  }
  let endpointPath = cleanString(openApiPath);
  if (endpointPath === "") {
    return "";
  }
  if (endpointPath.charAt(0) !== "/") {
    endpointPath = "/" + endpointPath;
  }
  if (endpointPath === SYSTEM_SPEC_BASE_PATH) {
    return normalizedBasePath;
  }
  if (endpointPath.indexOf(`${SYSTEM_SPEC_BASE_PATH}/`) === 0) {
    return `${normalizedBasePath}${endpointPath.substring(SYSTEM_SPEC_BASE_PATH.length)}`;
  }
  return `${normalizedBasePath}${endpointPath}`;
}

function buildOperationName(operationId = "") {
  const normalizedOperationId = cleanString(operationId);
  if (normalizedOperationId === "") {
    return "";
  }
  return `${SYSTEM_OPERATION_PREFIX}${normalizedOperationId}`;
}

function getState() {
  if (!globalThis[SYSTEM_STATE_KEY]) {
    globalThis[SYSTEM_STATE_KEY] = {
      appSettings: {},
      auth: {
        jwt: "",
        siteToken: "",
        userToken: "",
      },
      securitySchemes: {},
      systemApiBasePath: "",
      systemOpenApiPath: "",
      readyPromise: null,
      bootstrapping: false,
      bootstrapped: false,
      previousAuthProvider: null,
      providerApplied: false,
    };
  }
  return globalThis[SYSTEM_STATE_KEY];
}

function readSecuritySchemes(openApiSpec = {}) {
  if (
    !openApiSpec ||
    typeof openApiSpec !== "object" ||
    !openApiSpec.components ||
    typeof openApiSpec.components !== "object" ||
    !openApiSpec.components.securitySchemes ||
    typeof openApiSpec.components.securitySchemes !== "object"
  ) {
    return {};
  }
  return openApiSpec.components.securitySchemes;
}

function normalizeOperationSecurity(pathConfig = {}, operation = {}) {
  if (
    operation &&
    Object.prototype.hasOwnProperty.call(operation, "security")
  ) {
    if (Array.isArray(operation.security)) {
      return operation.security;
    }
    return [];
  }
  if (Array.isArray(pathConfig.security)) {
    return pathConfig.security;
  }
  return [];
}

function mapParams(pathConfig = {}, operation = {}) {
  const mapped = {};
  const params = [];
  if (Array.isArray(pathConfig.parameters)) {
    pathConfig.parameters.forEach((parameter) => params.push(parameter));
  }
  if (Array.isArray(operation.parameters)) {
    operation.parameters.forEach((parameter) => params.push(parameter));
  }
  params.forEach((parameter) => {
    if (!parameter || typeof parameter !== "object") {
      return;
    }
    const name = cleanString(parameter.name || "");
    if (name === "") {
      return;
    }
    const description =
      cleanString(parameter.description || "") ||
      `${cleanString(parameter.in || "query")} parameter`;
    mapped[name] = description;
  });
  return mapped;
}

function registerOrUpdate(definition = {}) {
  const name = cleanString(definition.name || "");
  if (name === "") {
    return;
  }
  if (MicroFrontendRegistry.has(name)) {
    if (MicroFrontendRegistry.MicroFrontend) {
      MicroFrontendRegistry.set(
        name,
        new MicroFrontendRegistry.MicroFrontend(definition),
      );
    } else {
      MicroFrontendRegistry.set(name, definition);
    }
  } else {
    MicroFrontendRegistry.add(definition);
  }
}

function registerFromOpenApi(openApiSpec = {}, systemApiBasePath = "") {
  let count = 0;
  if (
    !openApiSpec ||
    typeof openApiSpec !== "object" ||
    !openApiSpec.paths ||
    typeof openApiSpec.paths !== "object"
  ) {
    return count;
  }
  const normalizedSystemBasePath = normalizePath(systemApiBasePath);
  if (normalizedSystemBasePath === "") {
    return count;
  }
  const pathKeys = Object.keys(openApiSpec.paths);
  for (let i = 0; i < pathKeys.length; i++) {
    const openApiPath = pathKeys[i];
    if (String(openApiPath).indexOf(SYSTEM_SPEC_BASE_PATH) !== 0) {
      continue;
    }
    const pathConfig = openApiSpec.paths[openApiPath];
    if (!pathConfig || typeof pathConfig !== "object") {
      continue;
    }
    for (
      let methodIndex = 0;
      methodIndex < SYSTEM_METHODS.length;
      methodIndex++
    ) {
      const method = SYSTEM_METHODS[methodIndex];
      if (!Object.prototype.hasOwnProperty.call(pathConfig, method)) {
        continue;
      }
      const operation = pathConfig[method];
      if (!operation || typeof operation !== "object") {
        continue;
      }
      const name = buildOperationName(operation.operationId || "");
      if (name === "") {
        continue;
      }
      const summary = cleanString(operation.summary || "");
      const description = cleanString(operation.description || "");
      registerOrUpdate({
        endpoint: buildEndpoint(normalizedSystemBasePath, openApiPath),
        name,
        title: summary || name,
        description: description || summary,
        params: mapParams(pathConfig, operation),
        headers: {},
        security: normalizeOperationSecurity(pathConfig, operation),
        method: method.toUpperCase(),
      });
      count += 1;
    }
  }
  return count;
}

function resolveToken(schemeName = "", scheme = {}, auth = {}) {
  const normalizedSchemeName = cleanString(schemeName).toLowerCase();
  const normalizedSchemeHeader = cleanString(scheme.name || "").toLowerCase();
  if (
    normalizedSchemeName.indexOf("bearer") !== -1 ||
    normalizedSchemeName.indexOf("jwt") !== -1
  ) {
    return cleanString(auth.jwt || "");
  }
  if (
    normalizedSchemeName.indexOf("site") !== -1 ||
    normalizedSchemeHeader === "site_token"
  ) {
    return cleanString(auth.siteToken || "");
  }
  if (
    normalizedSchemeName.indexOf("user") !== -1 ||
    normalizedSchemeHeader === "user_token"
  ) {
    return cleanString(auth.userToken || "");
  }
  return "";
}

function resolveQueryTokenHeaderName(schemeName = "", scheme = {}) {
  const tokenKey = cleanString(scheme.name || "").toLowerCase();
  const normalizedSchemeName = cleanString(schemeName).toLowerCase();
  if (
    tokenKey === "user_token" ||
    normalizedSchemeName.indexOf("user") !== -1
  ) {
    return "X-HAXCMS-User-Token";
  }
  if (
    tokenKey === "site_token" ||
    normalizedSchemeName.indexOf("site") !== -1
  ) {
    return "X-HAXCMS-Site-Token";
  }
  return "";
}

function headersForRequirement(requirement = {}, schemes = {}, auth = {}) {
  if (!requirement || typeof requirement !== "object") {
    return null;
  }
  const keys = Object.keys(requirement);
  if (keys.length === 0) {
    return {};
  }
  const headers = {};
  for (let i = 0; i < keys.length; i++) {
    const schemeName = keys[i];
    const scheme = schemes[schemeName] || {};
    const schemeType = cleanString(scheme.type || "").toLowerCase();
    const schemeIn = cleanString(scheme.in || "").toLowerCase();
    const schemeValue = cleanString(scheme.scheme || "").toLowerCase();
    if (schemeType === "http" && schemeValue === "bearer") {
      const token = resolveToken(schemeName, scheme, auth);
      if (token === "") {
        return null;
      }
      headers.Authorization = `Bearer ${token}`;
      continue;
    }
    if (schemeType === "apikey" && schemeIn === "header") {
      const token = resolveToken(schemeName, scheme, auth);
      const headerName = cleanString(scheme.name || schemeName);
      if (token === "" || headerName === "") {
        return null;
      }
      headers[headerName] = token;
      continue;
    }
    if (schemeType === "apikey" && schemeIn === "query") {
      const token = resolveToken(schemeName, scheme, auth);
      const headerName = resolveQueryTokenHeaderName(schemeName, scheme);
      if (token === "" || headerName === "") {
        return null;
      }
      headers[headerName] = token;
      continue;
    }
    if (schemeName === "bearerAuth") {
      const token = resolveToken(schemeName, scheme, auth);
      if (token === "") {
        return null;
      }
      headers.Authorization = `Bearer ${token}`;
      continue;
    }
    const fallbackToken = resolveToken(schemeName, scheme, auth);
    if (fallbackToken === "") {
      return null;
    }
    headers[schemeName] = fallbackToken;
  }
  return headers;
}

function resolveHeaders(requirements = [], schemes = {}, auth = {}) {
  if (!Array.isArray(requirements) || requirements.length === 0) {
    return {};
  }
  for (let i = 0; i < requirements.length; i++) {
    const headers = headersForRequirement(requirements[i], schemes, auth);
    if (headers !== null) {
      return headers;
    }
  }
  return {};
}

function ensureAuthProvider(state) {
  if (state.providerApplied) {
    return;
  }
  if (
    !state.previousAuthProvider &&
    typeof MicroFrontendRegistry.authProvider === "function"
  ) {
    state.previousAuthProvider = MicroFrontendRegistry.authProvider;
  }
  const provider = async (security = [], context = {}) => {
    let headers = {};
    if (typeof state.previousAuthProvider === "function") {
      const previousHeaders = await state.previousAuthProvider(
        security,
        context,
      );
      if (previousHeaders && typeof previousHeaders === "object") {
        headers = Object.assign(headers, previousHeaders);
      }
    }
    const name =
      context && typeof context.name === "string" ? context.name : "";
    if (name.indexOf(SYSTEM_OPERATION_PREFIX) !== 0) {
      return headers;
    }
    return Object.assign(
      headers,
      resolveHeaders(security, state.securitySchemes, state.auth),
    );
  };
  if (typeof MicroFrontendRegistry.setAuthProvider === "function") {
    MicroFrontendRegistry.setAuthProvider(provider);
    state.providerApplied = true;
  }
}

function updateAuth(state, appSettings = {}, jwtValue, hasJwtOverride) {
  if (hasJwtOverride) {
    state.auth.jwt = cleanString(jwtValue || "");
  } else {
    const appJwt = cleanString(appSettings.jwt || "");
    if (appJwt !== "") {
      state.auth.jwt = appJwt;
    }
  }
  if (Object.prototype.hasOwnProperty.call(appSettings, "siteToken")) {
    state.auth.siteToken = cleanString(appSettings.siteToken || "");
  }
  if (Object.prototype.hasOwnProperty.call(appSettings, "userToken")) {
    state.auth.userToken = cleanString(appSettings.userToken || "");
  }
}

async function bootstrapFromOpenApi(
  state,
  systemApiBasePath,
  systemOpenApiPath,
) {
  const response = await fetch(systemOpenApiPath, {
    method: "GET",
    credentials: "include",
    headers: {
      Accept: "application/json",
    },
  });
  if (!response.ok) {
    throw new Error(`Unable to load system OpenAPI (${response.status})`);
  }
  const openApiSpec = await response.json();
  state.securitySchemes = readSecuritySchemes(openApiSpec);
  const count = registerFromOpenApi(openApiSpec, systemApiBasePath);
  if (count === 0) {
    throw new Error("No @system operations registered from OpenAPI");
  }
}

export function configureAppHAXSystemApiRegistry(appSettings = {}, jwtValue) {
  const state = getState();
  if (appSettings && typeof appSettings === "object") {
    state.appSettings = appSettings;
  } else if (!state.appSettings || typeof state.appSettings !== "object") {
    state.appSettings = {};
  }
  const hasJwtOverride = arguments.length > 1;
  updateAuth(state, state.appSettings, jwtValue, hasJwtOverride);
  ensureAuthProvider(state);
  const systemApiBasePath = deriveSystemApiBasePath(state.appSettings);
  const systemOpenApiPath = getSystemOpenApiPath(
    state.appSettings,
    systemApiBasePath,
  );
  if (systemApiBasePath === "" || systemOpenApiPath === "") {
    state.bootstrapping = false;
    state.bootstrapped = false;
    state.readyPromise = Promise.resolve(false);
    return state.readyPromise;
  }
  const sameBootstrapTarget =
    state.systemApiBasePath === systemApiBasePath &&
    state.systemOpenApiPath === systemOpenApiPath;
  if (
    sameBootstrapTarget &&
    state.bootstrapping === true &&
    state.readyPromise &&
    typeof state.readyPromise.then === "function"
  ) {
    return state.readyPromise;
  }
  const shouldReload = !sameBootstrapTarget || state.bootstrapped !== true;
  if (!shouldReload && state.readyPromise) {
    return state.readyPromise;
  }
  state.systemApiBasePath = systemApiBasePath;
  state.systemOpenApiPath = systemOpenApiPath;
  state.bootstrapping = true;
  state.readyPromise = (async () => {
    try {
      await bootstrapFromOpenApi(state, systemApiBasePath, systemOpenApiPath);
      state.bootstrapped = true;
      state.bootstrapping = false;
      return true;
    } catch {
      state.bootstrapped = false;
      state.bootstrapping = false;
      return false;
    }
  })();
  return state.readyPromise;
}

export function waitForAppHAXSystemApiRegistryReady() {
  const state = getState();
  if (state.readyPromise && typeof state.readyPromise.then === "function") {
    return state.readyPromise;
  }
  return configureAppHAXSystemApiRegistry(
    state.appSettings || {},
    state.auth.jwt,
  );
}

/** a plugin id as the plugin registry names it (spec/02): lowercase, dashes */
const PLUGIN_ID = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/;

/**
 * Register one plugin's own operations, from the document the backend serves
 * for it at <system API>/plugins/<id>/openapi.json (spec/13 section 5). Each
 * operation is mounted under the system API, so it is called by name like
 * core's own (`@system/<operationId>`) and gets the same credentials. The
 * plugin page uses this to reach a plugin's screen operation and the
 * operations its actions name. Resolves to { operationId: method } for what
 * was registered, or null when the plugin serves no document (off, or no
 * system-scope operation).
 */
export async function registerAppHAXPluginOperations(pluginId = "") {
  const id = cleanString(pluginId);
  if (!PLUGIN_ID.test(id)) {
    return null;
  }
  const state = getState();
  await waitForAppHAXSystemApiRegistryReady();
  const base = normalizePath(state.systemApiBasePath || "");
  if (base === "") {
    return null;
  }
  // the document asks for the same credentials as the plugin registry
  const headers = Object.assign(
    { Accept: "application/json" },
    resolveHeaders(
      [{ bearerAuth: [], userTokenHeader: [] }],
      state.securitySchemes,
      state.auth,
    ),
  );
  let doc = null;
  try {
    const response = await fetch(`${base}/plugins/${id}/openapi.json`, {
      method: "GET",
      credentials: "include",
      headers,
    });
    if (!response.ok) {
      return null;
    }
    doc = await response.json();
  } catch {
    return null;
  }
  const ops = {};
  const prefix = `${SYSTEM_SPEC_BASE_PATH}/plugins/${id}/`;
  const paths =
    doc && doc.paths && typeof doc.paths === "object" ? doc.paths : {};
  // only this plugin's own mount point: a document cannot register anything
  // else under @system/
  const own = { paths: {} };
  Object.keys(paths).forEach((p) => {
    if (String(p).indexOf(prefix) !== 0) {
      return;
    }
    own.paths[p] = paths[p];
    SYSTEM_METHODS.forEach((method) => {
      const op = paths[p] && paths[p][method];
      if (op && typeof op.operationId === "string") {
        ops[op.operationId] = method.toUpperCase();
      }
    });
  });
  registerFromOpenApi(own, base);
  return ops;
}

// answers that a new access token would not change: the proof was wrong
const PROOF_REFUSED = ["REAUTH_PASSWORD_INVALID", "REAUTH_PASSKEY_INVALID"];

/**
 * One request about the signed-in account itself (its fresh sign-in check,
 * password or passkeys; haxtheweb/issues#3505) to the system API. What is
 * sent goes in this one request body and nowhere else: it is not kept,
 * logged or put in an address. An access token that ran out while the page
 * was open is refreshed once.
 * @param {string} method
 * @param {string} path below the system API, e.g. "user/passkeys"
 * @param {object} [body]
 * @param {string} [nonce] from a fresh sign-in check
 * @returns {Promise<{status: number, code: string, message: string, data: object, retryAfter: number}>}
 *   status 0 when it could not be sent
 */
export async function fetchAppHAXAccount(method, path, body, nonce = "") {
  const notMade = {
    status: 0,
    code: "",
    message: "",
    data: {},
    retryAfter: 0,
  };
  const state = getState();
  await waitForAppHAXSystemApiRegistryReady();
  const base = normalizePath(state.systemApiBasePath || "");
  if (base === "") {
    return notMade;
  }
  // the language this screen is shown in: a message sent because of this
  // request is written in it (haxtheweb/issues#3579)
  const lang = globalThis.document?.documentElement?.lang || "";
  const once = async (jwt) => {
    const headers = Object.assign(
      { Accept: "application/json" },
      lang === "" ? {} : { "Accept-Language": lang },
      body === undefined ? {} : { "Content-Type": "application/json" },
      resolveHeaders(
        [{ bearerAuth: [], userTokenHeader: [] }],
        state.securitySchemes,
        jwt ? { ...state.auth, jwt } : state.auth,
      ),
      nonce ? { "X-HAXCMS-Reauthentication": nonce } : {},
    );
    let response = null;
    try {
      response = await fetch(`${base}/${path}`, {
        method,
        credentials: "include",
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
      });
    } catch {
      return notMade;
    }
    let answer = null;
    try {
      answer = await response.json();
    } catch {
      answer = null;
    }
    const isObject = (v) => !!v && typeof v === "object" && !Array.isArray(v);
    const top = isObject(answer) ? answer : {};
    const data = isObject(top.data) ? top.data : {};
    const wait = Number.parseInt(response.headers.get("Retry-After") || "", 10);
    return {
      status: response.status,
      code: cleanString(data.code || top.code || ""),
      message: cleanString(data.message || top.message || ""),
      data,
      retryAfter: Number.isFinite(wait) && wait > 0 ? wait : 0,
    };
  };
  const answer = await once("");
  if (answer.status !== 401 || PROOF_REFUSED.includes(answer.code)) {
    return answer;
  }
  const { requestSiteApiJwtRefresh } =
    await import("@haxtheweb/haxcms-elements/lib/core/utils/site-api-auth-fetch.js");
  const jwt = await requestSiteApiJwtRefresh();
  return typeof jwt === "string" && jwt !== "" ? once(jwt) : answer;
}

/**
 * Prove again that it is the signed-in person, for one scope (the fresh
 * sign-in check): POST <system API>/session/reauthenticate. Resolves to the
 * answer's status, the nonce when the proof was right (good for one request
 * within a minute, sent back in X-HAXCMS-Reauthentication) and how many
 * seconds to wait when the backend says to slow down. A backend without the
 * check answers 404.
 * @param {string} scope what the check is for, as the refusal named it
 * @param {string|object} proof the password, or { assertion } for a passkey's
 *   answer, or { recovery: true } after signing in with a one-time link
 * @returns {Promise<{status: number, nonce: string, retryAfter: number}>}
 */
export async function reauthenticateAppHAXSession(scope = "", proof = "") {
  const given = typeof proof === "string" ? { password: proof } : proof;
  if (
    typeof scope !== "string" ||
    scope === "" ||
    !given ||
    given.password === ""
  ) {
    return { status: 0, nonce: "", retryAfter: 0 };
  }
  const answer = await fetchAppHAXAccount("POST", "session/reauthenticate", {
    scope,
    ...given,
  });
  return {
    status: answer.status,
    nonce:
      answer.status === 200 && typeof answer.data.nonce === "string"
        ? answer.data.nonce
        : "",
    retryAfter: answer.retryAfter,
  };
}

/**
 * Call a registered system operation and hand back the raw Response, for an
 * answer that is a file (a plugin screen's download action) rather than
 * JSON. Credentials are added the same way as for every @system/ call.
 */
export async function fetchAppHAXSystemOperation(operationId = "", query = {}) {
  const name = buildOperationName(operationId);
  if (name === "" || !MicroFrontendRegistry.has(name)) {
    return null;
  }
  const state = getState();
  const definition = MicroFrontendRegistry.get(name);
  const params = new URLSearchParams();
  Object.keys(query || {}).forEach((k) => {
    if (query[k] !== undefined && query[k] !== null && query[k] !== "") {
      params.append(k, String(query[k]));
    }
  });
  const headers = resolveHeaders(
    definition.security || [],
    state.securitySchemes,
    state.auth,
  );
  const search = params.toString();
  return fetch(
    search ? `${definition.endpoint}?${search}` : definition.endpoint,
    { method: "GET", credentials: "include", headers },
  );
}
