/**
 * Copyright 2025 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { LitElement, html } from "lit";
import { settleOnce } from "@haxtheweb/utils/lib/events.js";
import "@haxtheweb/jwt-login/jwt-login.js";
import { toJS, autorun } from "mobx";
import { licenseList } from "@haxtheweb/license-element/license-element.js";
import { MicroFrontendRegistry } from "@haxtheweb/micro-frontend-registry/micro-frontend-registry.js";
import { store } from "./AppHaxStore.js";
import { workbenchLanguageSet } from "./workbench-language.js";
import { pluginLanguage } from "@haxtheweb/haxcms-elements/lib/core/utils/haxcms-plugin-language.js";
import { isHardDenial } from "@haxtheweb/haxcms-elements/lib/core/utils/HAXCMSApiMessages.js";
import {
  REAUTH_HEADER,
  withReauthentication,
} from "@haxtheweb/haxcms-elements/lib/core/utils/haxcms-reauthentication.js";
import {
  configureAppHAXSystemApiRegistry,
  waitForAppHAXSystemApiRegistryReady,
  registerAppHAXPluginOperations,
  fetchAppHAXSystemOperation,
} from "./app-hax-system-api-registry.js";
import {
  extractSessionRequestTokens,
  hasSessionRequestTokens,
  applySessionRequestTokens,
  withSessionRequestTokens,
} from "@haxtheweb/haxcms-elements/lib/core/utils/session-request-tokens.js";
const SUPPORTED_SITE_LICENSES = Object.keys(new licenseList("select"));
const APP_HAX_SYSTEM_CALL_ALIASES = {
  getUserDataPath: {
    operationId: "sessionUserGet",
    method: "GET",
  },
  createSite: {
    operationId: "createSite",
    method: "POST",
  },
  copySite: {
    operationId: "cloneSite",
    method: "POST",
    pathParams: ["siteName"],
  },
  archiveSite: {
    operationId: "archiveSite",
    method: "POST",
    pathParams: ["siteName"],
  },
  // a site's address (haxtheweb/issues#3548): only where the server says in
  // its connection settings that it allows it
  checkSiteRename: {
    operationId: "checkSiteRename",
    method: "GET",
    pathParams: ["siteName"],
    requiresAppSettingsFlag: "siteRename",
  },
  renameSite: {
    operationId: "renameSite",
    method: "POST",
    pathParams: ["siteName"],
    requiresAppSettingsFlag: "siteRename",
  },
  downloadSite: {
    operationId: "downloadSite",
    method: "POST",
    pathParams: ["siteName"],
  },
  downloadSiteSkeleton: {
    operationId: "downloadSiteSkeleton",
    method: "POST",
    pathParams: ["siteName"],
  },
  saveSiteAsTemplate: {
    operationId: "saveSiteAsTemplate",
    method: "POST",
    pathParams: ["siteName"],
  },
  getSitesList: {
    operationId: "listSites",
    method: "GET",
  },
  getArchivedSites: {
    operationId: "listArchivedSites",
    method: "GET",
  },
  getNotifications: {
    operationId: "listNotifications",
    method: "GET",
  },
  // long-running jobs (haxtheweb/issues#3460)
  getJob: {
    operationId: "getJob",
    method: "GET",
    pathParams: ["jobId"],
  },
  getWhatsNew: {
    operationId: "getWhatsNew",
    method: "GET",
  },
  getTips: {
    operationId: "getTips",
    method: "GET",
  },
  restoreArchivedSite: {
    operationId: "restoreArchivedSite",
    method: "POST",
    pathParams: ["archivedName"],
  },
  downloadArchivedSite: {
    operationId: "downloadArchivedSite",
    method: "POST",
    pathParams: ["archivedName"],
  },
  skeletonsList: {
    operationId: "systemSkeletonsGet",
    method: "GET",
    queryDefaults: {
      includeDisabled: true,
    },
  },
  getSkeleton: {
    operationId: "systemSkeletonDetailGet",
    method: "GET",
    pathParams: ["skeletonName"],
  },
  themesList: {
    operationId: "systemThemesGet",
    method: "GET",
    queryDefaults: {
      includeDisabled: true,
    },
  },
  systemStatus: {
    operationId: "systemStatusGet",
    method: "GET",
  },
  status: {
    operationId: "systemStatusGet",
    method: "GET",
  },
  systemVersion: {
    operationId: "systemVersionGet",
    method: "GET",
  },
  entities: {
    operationId: "systemEntitiesGet",
    method: "GET",
  },
  schemas: {
    operationId: "systemSchemasGet",
    method: "GET",
  },
  getApiKeys: {
    operationId: "getApiKeys",
    method: "GET",
  },
  saveApiKeys: {
    operationId: "saveApiKeysPatch",
    method: "PATCH",
  },
  getMediaSettings: {
    operationId: "getMediaSettings",
    method: "GET",
  },
  saveMediaSettings: {
    operationId: "saveMediaSettingsPatch",
    method: "PATCH",
  },
  getLocalizationSettings: {
    operationId: "getLocalizationSettings",
    method: "GET",
  },
  saveLocalizationSettings: {
    operationId: "saveLocalizationSettingsPatch",
    method: "PATCH",
  },
  getPerformanceSettings: {
    operationId: "getPerformanceSettings",
    method: "GET",
  },
  savePerformanceSettings: {
    operationId: "savePerformanceSettingsPatch",
    method: "PATCH",
  },
  systemBlocksList: {
    operationId: "systemBlocksGet",
    method: "GET",
  },
  schemaFileOperation: {
    operationId: "schemaFileOperation",
    method: "POST",
  },
  renameSkeleton: {
    operationId: "systemSkeletonDetailPatch",
    method: "PATCH",
    pathParams: ["skeletonName"],
  },
  deleteSkeleton: {
    operationId: "systemSkeletonDetailDelete",
    method: "DELETE",
    pathParams: ["skeletonName"],
  },
  saveEnabledSkeletons: {
    operationId: "saveEnabledSkeletonsPatch",
    method: "PATCH",
  },
  saveEnabledThemes: {
    operationId: "saveEnabledThemesPatch",
    method: "PATCH",
  },
  saveEnabledBlocks: {
    operationId: "saveEnabledBlocksPatch",
    method: "PATCH",
  },
  // the plugin registry (haxcms-nodejs / haxcms-php plugin platform).
  // inLanguage: the answer holds text plugins wrote, so the request says
  // which language the workbench is shown in (?lang=)
  listSystemPlugins: {
    operationId: "listSystemPlugins",
    method: "GET",
    inLanguage: true,
  },
  // what enabled plugins add to the dashboard, including the importer
  // plugins a person can pick (choices["import.platform"])
  getSystemPluginContributions: {
    operationId: "getSystemPluginContributions",
    method: "GET",
    inLanguage: true,
  },
  enableSystemPlugin: {
    operationId: "enableSystemPlugin",
    method: "POST",
    pathParams: ["plugin"],
    inLanguage: true,
  },
  disableSystemPlugin: {
    operationId: "disableSystemPlugin",
    method: "POST",
    pathParams: ["plugin"],
    inLanguage: true,
  },
  getSystemPluginSettings: {
    operationId: "getSystemPluginSettings",
    method: "GET",
    pathParams: ["plugin"],
    inLanguage: true,
  },
  saveSystemPluginSettings: {
    operationId: "saveSystemPluginSettings",
    method: "POST",
    pathParams: ["plugin"],
    inLanguage: true,
  },
  haxiamAddUserAccess: {
    operationId: "haxiamAddUserAccess",
    method: "POST",
    // HAXiam-managed deployments only: the backend's connectionSettings
    // response only includes this key (a URL string) when the operator has
    // enabled HAXiam mode (PHP: config->iam === true). Plain self-hosted
    // PHP deploys and haxcms-nodejs (which does not implement this
    // operation) never set it, so supportsCall() below must also confirm
    // this signal is present before advertising the call as available.
    requiresAppSettingsFlag: "haxiamAddUserAccess",
  },
  // who can open a site: same HAXiam-only rule as haxiamAddUserAccess
  haxiamListUserAccess: {
    operationId: "haxiamListUserAccess",
    method: "POST",
    requiresAppSettingsFlag: "haxiamListUserAccess",
  },
  // Where a new site goes (haxtheweb/issues#3422): the Waypoints this
  // person, install and Kit allow, and the supplier jobs that set them up.
  // Only a backend that offers Waypoints (HAXiam) sends the `waypoints` flag
  // in its connection settings; without it the create dialog shows none.
  // Contract: lib/v2/app-hax-waypoints.js
  getSiteWaypoints: {
    operationId: "getSiteWaypoints",
    method: "GET",
    requiresAppSettingsFlag: "waypoints",
  },
  startWaypointJob: {
    operationId: "startWaypointJob",
    method: "POST",
    requiresAppSettingsFlag: "waypoints",
  },
  getWaypointJob: {
    operationId: "getWaypointJob",
    method: "GET",
    pathParams: ["jobId"],
    requiresAppSettingsFlag: "waypoints",
  },
  // a site's publishing settings, its Waypoint wiring (haxtheweb/issues#3483):
  // the site API of one site, called with that site's token
  // (haxcms-nodejs#522, haxcms-php#1034). Only made when the caller has the
  // site's token, so a backend without it answers nothing and nothing shows.
  getSitePublishing: {
    siteApi: "v1/publishing",
    method: "GET",
  },
  saveSitePublishing: {
    siteApi: "v1/publishing",
    method: "PUT",
  },
};
// this element will manage all connectivity to the backend
// this way everything is forced to request through calls to this
// so that it doesn't get messy down below in state
/**
 * Ask jwt-login to end the session: dispatches `jwt-login-logout` on
 * globalThis with detail { redirect }.
 */
export function triggerJwtLogout(redirect = true) {
  globalThis.dispatchEvent(
    new CustomEvent("jwt-login-logout", {
      composed: true,
      bubbles: true,
      cancelable: false,
      detail: { redirect: redirect },
    }),
  );
}

// list calls that only read, so callers asking at the same moment can share
// one answer (AppHaxBackendAPI.makeCall)
const SHARED_READ_CALLS = new Set([
  "themesList",
  "skeletonsList",
  "getSystemPluginContributions",
]);

export class AppHaxBackendAPI extends LitElement {
  static get tag() {
    return "app-hax-backend-api";
  }

  constructor() {
    super();
    // Phase 3 (M1): no longer reading the access JWT from localStorage. The
    // token is initialized from globalThis.appSettings.jwt when present
    // (HAXiam / server-injected bootstrap), otherwise null. Rehydration after
    // a page reload happens via connectionTest + the HttpOnly refresh cookie.
    this.jwt =
      globalThis && globalThis.appSettings && globalThis.appSettings.jwt
        ? globalThis.appSettings.jwt
        : null;
    this.__loopBlock = false;
    this.__connectionTestPending = null;
    // true once the initial connectionTest rehydration attempt has completed
    // (success OR failure). Until then, jwt-changed events carrying an invalid
    // jwt (e.g. jwt-login's first render with jwt=null) must NOT clear the
    // session, because _clearAuthSession would set store.authTesting=false
    // while the connection test is still in flight, letting the login modal
    // autorun fire mid-rehydration.
    this.__rehydrationSettled = false;
    this.__retryCounts = {};
    this.__maxRefreshRetries = 2;
    this.__validatedJwt = "";
    this.__loginPending = false;
    // no global event target when rendered on a server
    if (globalThis.addEventListener) {
      globalThis.addEventListener("jwt-login-login", () => {
        this.__loginPending = true;
      });
    }
    this.__systemApiRegistryReady = Promise.resolve(false);
    this.__authFailureCount = 0;
    this.__lastAuthFailureTime = 0;
    this.__maxRapidFailures = 3;
    this.__rapidFailureWindowMs = 10000;
    this.method =
      globalThis && globalThis.appSettings && globalThis.appSettings.demo
        ? "GET"
        : "POST";
    this.basePath = "/";
    if (
      globalThis.document &&
      typeof globalThis.document.querySelector === "function" &&
      globalThis.document.querySelector("app-hax") &&
      globalThis.document.querySelector("app-hax").getAttribute
    ) {
      const basePathAttr = globalThis.document
        .querySelector("app-hax")
        .getAttribute("base-path");
      if (basePathAttr) {
        this.basePath = basePathAttr;
      }
    }
    this.lastResponse = {};
    this.appSettings = {};
    // Detect stale store.appSettings from previous context and update before autorun
    const freshAppSettings =
      globalThis.appSettings &&
      typeof globalThis.appSettings === "object" &&
      globalThis.appSettings.connectionTest
        ? globalThis.appSettings
        : null;
    const storeSettings = toJS(store.appSettings);
    if (
      freshAppSettings &&
      storeSettings.systemApiBasePath !== freshAppSettings.systemApiBasePath
    ) {
      store.appSettings = freshAppSettings;
      this.appSettings = freshAppSettings;
      if (this.appSettings.method) {
        this.method = this.appSettings.method;
      }
      if (this.appSettings.jwt) {
        this.jwt = this.appSettings.jwt;
      }
      this._configureSystemApiRegistry();
    }
    autorun(() => {
      const _mobx_val_0 = toJS(store.appSettings);
      Promise.resolve().then(() => {
        this.appSettings = _mobx_val_0;
        // allow setting in session driven environments
        if (this.appSettings.method) {
          this.method = this.appSettings.method;
        }
        if (this.appSettings.jwt) {
          this.jwt = this.appSettings.jwt;
        }
        this._configureSystemApiRegistry();
      });
    });
    autorun(() => {
      const _mobx_val_0 = toJS(store.token);
      Promise.resolve().then(() => {
        this.token = _mobx_val_0;
      });
    });
  }
  _hasValidJWT(jwt) {
    return jwt !== "null" && !!jwt;
  }
  /**
   * The token's own expiry has passed (read without verifying, like
   * jwt-login does); false when there is no token or no exp to read.
   */
  _jwtLooksExpired(jwt) {
    if (!this._hasValidJWT(jwt) || typeof jwt !== "string") {
      return false;
    }
    const parts = jwt.split(".");
    if (parts.length < 2) {
      return false;
    }
    try {
      let payload = parts[1].replace(/-/g, "+").replace(/_/g, "/");
      while (payload.length % 4) {
        payload += "=";
      }
      const parsed = JSON.parse(globalThis.atob(payload));
      return (
        !!parsed &&
        typeof parsed.exp === "number" &&
        parsed.exp * 1000 <= Date.now()
      );
    } catch {
      return false;
    }
  }
  _getRetryKey(call, data = {}) {
    const safeData = {};
    Object.keys(data).forEach((key) => {
      if (key !== "jwt" && key !== "token") {
        safeData[key] = data[key];
      }
    });
    return `${call}:${JSON.stringify(safeData)}`;
  }
  _incrementRetryCount(retryKey) {
    if (!this.__retryCounts[retryKey]) {
      this.__retryCounts[retryKey] = 0;
    }
    this.__retryCounts[retryKey] += 1;
    return this.__retryCounts[retryKey];
  }
  _clearRetryCount(retryKey) {
    if (this.__retryCounts[retryKey]) {
      delete this.__retryCounts[retryKey];
    }
  }
  _clearAllRetryCounts() {
    this.__retryCounts = {};
  }
  _configureSystemApiRegistry() {
    this.__systemApiRegistryReady = configureAppHAXSystemApiRegistry(
      this.appSettings,
      this.jwt,
    );
    return this.__systemApiRegistryReady;
  }
  /**
   * Security (SEC-SESSION): store the request tokens (userToken / siteToken)
   * that login, refresh and connection-test responses now carry, so an
   * editor that loaded connection-settings anonymously can make
   * token-protected calls without a page reload. Updates globalThis.appSettings
   * in place, replaces store.appSettings / this.appSettings with a copy that
   * has the tokens, and re-applies them to the system API registry.
   * @param {Object} payload login / refresh / connection-test response body,
   *   or an already-extracted { userToken, siteToken } object
   * @returns {boolean} true when tokens were found and applied
   */
  _applySessionRequestTokens(payload) {
    const tokens = extractSessionRequestTokens(payload);
    if (!hasSessionRequestTokens(tokens)) {
      return false;
    }
    if (globalThis.appSettings && typeof globalThis.appSettings === "object") {
      applySessionRequestTokens(globalThis.appSettings, tokens);
    }
    const current = toJS(store.appSettings);
    const next = withSessionRequestTokens(
      current && typeof current === "object" ? current : this.appSettings,
      tokens,
    );
    this.appSettings = withSessionRequestTokens(this.appSettings, tokens);
    if (next !== current) {
      store.appSettings = next;
    }
    this._configureSystemApiRegistry();
    return true;
  }
  // jwt-login re-broadcasts tokens from login / refresh responses
  sessionTokensReceived(e) {
    if (e && e.detail) {
      this._applySessionRequestTokens(e.detail);
    }
  }
  _getSystemOperationAlias(call = "") {
    if (
      !call ||
      !Object.prototype.hasOwnProperty.call(APP_HAX_SYSTEM_CALL_ALIASES, call)
    ) {
      return null;
    }
    return APP_HAX_SYSTEM_CALL_ALIASES[call];
  }
  supportsCall(call = "") {
    const alias = this._getSystemOperationAlias(call);
    if (!alias) {
      return false;
    }
    // Some operations are only valid in specific deployment environments
    // (e.g. HAXiam-managed). The backend signals this by including a
    // matching key in appSettings (populated from connectionSettings);
    // require that signal in addition to the static alias existing.
    if (alias.requiresAppSettingsFlag) {
      return !!(
        this.appSettings && this.appSettings[alias.requiresAppSettingsFlag]
      );
    }
    return true;
  }
  _applySystemQueryDefaults(alias = {}, payload = {}) {
    const updatedPayload = Object.assign({}, payload);
    const queryDefaults =
      alias && alias.queryDefaults && typeof alias.queryDefaults === "object"
        ? alias.queryDefaults
        : {};
    Object.keys(queryDefaults).forEach((key) => {
      if (
        !Object.prototype.hasOwnProperty.call(updatedPayload, key) ||
        typeof updatedPayload[key] === "undefined" ||
        updatedPayload[key] === null ||
        `${updatedPayload[key]}`.trim() === ""
      ) {
        updatedPayload[key] = queryDefaults[key];
      }
    });
    return updatedPayload;
  }
  _injectSystemPathParams(call = "", alias = {}, payload = {}, data = {}) {
    const updatedPayload = Object.assign({}, payload);
    const pathParams = Array.isArray(alias.pathParams) ? alias.pathParams : [];
    for (let i = 0; i < pathParams.length; i++) {
      const paramName = pathParams[i];
      const value = this._resolvePathParamValue(call, paramName, data);
      if (
        value !== "" &&
        !Object.prototype.hasOwnProperty.call(updatedPayload, paramName)
      ) {
        updatedPayload[paramName] = value;
      }
    }
    return updatedPayload;
  }
  _buildSystemOperationPayload(call = "", alias = {}, data = {}) {
    const requestData =
      data && typeof data === "object" && !Array.isArray(data)
        ? Object.assign({}, data)
        : {};
    let payload = Object.assign({}, requestData);
    if (Object.prototype.hasOwnProperty.call(payload, "jwt")) {
      delete payload.jwt;
    }
    if (Object.prototype.hasOwnProperty.call(payload, "token")) {
      delete payload.token;
    }
    if (Object.prototype.hasOwnProperty.call(payload, "user_token")) {
      delete payload.user_token;
    }
    payload = this._applySystemQueryDefaults(alias, payload);
    payload = this._injectSystemPathParams(call, alias, payload, requestData);
    if (alias && alias.method) {
      payload.__method = alias.method;
    }
    return payload;
  }
  _resolveResponseStatus(response = null) {
    if (!response || typeof response !== "object") {
      return 0;
    }
    if (typeof response.status === "number") {
      return response.status;
    }
    return 200;
  }
  _handleFailedRequestStatus(
    response = null,
    responseStatus = 0,
    retryKey = "",
    call = "",
    data = {},
    save = false,
    callback = false,
  ) {
    if (responseStatus === 401) {
      // expired/invalid bearer: try to refresh first when we still have a
      // jwt, mirroring the 403 path. Only clear the session when there are
      // no credentials to refresh or the retry cap is exceeded.
      if (this._hasValidJWT(this.jwt)) {
        return this._refreshOrClearSession(
          response,
          call,
          data,
          save,
          callback,
          retryKey,
        );
      }
      this._clearRetryCount(retryKey);
      this._clearAuthSession(true);
      return true;
    }
    // 404 is a missing record (both backends answer an unknown site or
    // skeleton with 404), not a lost session: surface it to the caller like
    // any other error instead of logging out (haxtheweb/issues#3209 item 2)
    if (responseStatus === 403) {
      // Distinguish a hard authorization denial (no refresh can fix it)
      // from a refreshable expired-bearer 403. Hard denials must NOT
      // trigger the refresh -> retry -> logout loop. Both backends send a
      // message code (issues#3157); isHardDenial() treats any code other
      // than a sign-in / request-token one as final, which is what keeps
      // "you can't do that" (site not owned, user not set up, feature
      // disabled, ...) from logging the user out.
      if (isHardDenial(response)) {
        // Hard denial: surface the error, leave the session intact.
        this._clearRetryCount(retryKey);
        return true;
      }
      // Refreshable 403 (expired bearer, or no hard-denial message):
      // keep the existing refresh -> retry -> clear behavior.
      return this._refreshOrClearSession(
        response,
        call,
        data,
        save,
        callback,
        retryKey,
      );
    }
    return false;
  }
  /**
   * Refresh and replay (a promise) until the retry cap for retryKey is
   * passed; past the cap, clear the count and the session and return true.
   */
  _refreshOrClearSession(response, call, data, save, callback, retryKey) {
    const retryCount = this._incrementRetryCount(retryKey);
    if (retryCount > this.__maxRefreshRetries) {
      this._clearRetryCount(retryKey);
      this._clearAuthSession(true);
      return true;
    }
    return this._refreshAndRetry(
      response,
      call,
      data,
      save,
      callback,
      retryKey,
    );
  }
  /**
   * Ask jwt-login for a fresh token and replay the call. Resolves with the
   * replayed response so the original caller gets the real result instead of
   * the 401/403 that triggered the refresh (haxtheweb/issues#3209 item 9).
   * Resolves with the original failed response when the refresh fails or
   * nobody answers in time.
   */
  _refreshAndRetry(failedResponse, call, data, save, callback, retryKey) {
    return new Promise((resolve) => {
      // a refresh error or the timeout settle with no value: failedResponse
      const finish = settleOnce("jwt-login-refresh-error", 15000, (value) =>
        resolve(value ? value : failedResponse),
      );
      globalThis.dispatchEvent(
        new CustomEvent("jwt-login-refresh-token", {
          composed: true,
          bubbles: true,
          cancelable: false,
          detail: {
            element: {
              obj: this,
              callback: "refreshRequest",
              params: [call, data, save, callback, retryKey, finish],
            },
          },
        }),
      );
    });
  }
  _finalizeCallResponse(call, response = {}, save = false, callback = false) {
    if (save) {
      this.lastResponse[call] = response;
    }
    if (callback) {
      callback();
    }
    return response;
  }
  async _makeSystemOperationCall(
    call = "",
    data = {},
    retryKey = "",
    save = false,
    callback = false,
  ) {
    const alias = this._getSystemOperationAlias(call);
    if (!alias || !alias.operationId) {
      return null;
    }
    await this._configureSystemApiRegistry();
    await waitForAppHAXSystemApiRegistryReady();
    const operationName = `@system/${alias.operationId}`;
    if (!MicroFrontendRegistry.has(operationName)) {
      return {};
    }
    const payload = this._buildSystemOperationPayload(call, alias, data);
    let addon = "";
    if (alias.inLanguage) {
      await workbenchLanguageSet();
      const lang = pluginLanguage();
      if (lang && alias.method === "GET") {
        payload.lang = lang;
      } else if (lang) {
        // a write's own query values go in its address
        addon = `?${new URLSearchParams({ lang })}`;
      }
    }
    let response = null;
    try {
      response = await MicroFrontendRegistry.call(
        operationName,
        payload,
        null,
        null,
        addon,
      );
    } catch {
      return {};
    }
    if (!response || typeof response !== "object") {
      return {};
    }
    const responseStatus = this._resolveResponseStatus(response);
    const handled = this._handleFailedRequestStatus(
      response,
      responseStatus,
      retryKey,
      call,
      data,
      save,
      callback,
    );
    if (handled && typeof handled.then === "function") {
      // refreshed and replayed: hand the caller the replayed result
      return handled;
    }
    if (handled) {
      // Return the real response (status + message) so callers can
      // detect and surface the failure instead of seeing an empty object.
      return response;
    }
    if (responseStatus > 0 && responseStatus < 400) {
      this._clearRetryCount(retryKey);
    }
    return response;
  }
  _triggerLogout(redirect = true) {
    triggerJwtLogout(redirect);
  }
  /**
   * @param {Boolean} triggerLogout also end the session through jwt-login
   * @param {Boolean} countFailure feed the "auth loop" reload guard. Only a
   *   session that was rejected counts; a wrong password, the anonymous first
   *   load and a logout are normal states (haxtheweb/issues#3209 item 4)
   */
  _clearAuthSession(triggerLogout = false, countFailure = true) {
    const now = Date.now();
    if (countFailure) {
      if (now - this.__lastAuthFailureTime < this.__rapidFailureWindowMs) {
        this.__authFailureCount++;
      } else {
        this.__authFailureCount = 1;
      }
      this.__lastAuthFailureTime = now;
    }

    if (countFailure && this.__authFailureCount > this.__maxRapidFailures) {
      console.warn("Auth loop detected; redirecting to login.");
      const redirectUrl = this._renderUrl(
        this.appSettings && this.appSettings.redirectUrl
          ? this.appSettings.redirectUrl
          : "",
      );
      if (redirectUrl) {
        globalThis.location.href = redirectUrl;
      } else {
        globalThis.location.reload();
      }
      return;
    }

    this.jwt = null;
    store.jwt = null;
    this.__validatedJwt = "";
    store.authValidated = false;
    store.authTesting = false;
    store.user = {
      name: "",
    };
    this._clearAllRetryCounts();
    this._configureSystemApiRegistry();
    if (triggerLogout) {
      this._triggerLogout();
    }
  }
  _renderUrl(pathOrUrl) {
    if (!pathOrUrl) {
      return "";
    }
    if (pathOrUrl.startsWith("http://") || pathOrUrl.startsWith("https://")) {
      return pathOrUrl;
    }
    // Absolute server-root path — not joined to basePath, to avoid a
    // double-slash when basePath is '/' (which would produce '//system/...'
    // and let the browser treat 'system' as a hostname).
    // security (JS-URL): a server-root path stays on this origin, so leading
    // slashes or backslashes collapse to one; "//host" and "/\host" would
    // otherwise be read as another host
    if (pathOrUrl.startsWith("/") || pathOrUrl.startsWith("\\")) {
      return "/" + pathOrUrl.replace(/^[/\\]+/, "");
    }
    return `${this.basePath}${pathOrUrl}`;
  }
  async _validateConnection() {
    if (!(this.appSettings && this.appSettings.connectionTest)) {
      const hasJWT = this._hasValidJWT(this.jwt);
      store.authValidated = hasJWT;
      store.authTesting = false;
      this.__rehydrationSettled = true;
      return hasJWT;
    }
    if (
      this._hasValidJWT(this.jwt) &&
      this.__validatedJwt &&
      this.__validatedJwt === this.jwt &&
      store.authValidated === true
    ) {
      return true;
    }
    if (this.__connectionTestPending) {
      return this.__connectionTestPending;
    }
    store.authTesting = true;
    // JWT travels via the Authorization Bearer header only. We no longer send
    // jwt/token as request params (query string or body) for security and to
    // match the NodeJS/PHP connectionTest backends which read Bearer only.
    const options = {
      method: this.method,
    };
    if (this._hasValidJWT(this.jwt)) {
      options.headers = {
        Authorization: `Bearer ${this.jwt}`,
      };
    }
    const requestUrl = this._renderUrl(this.appSettings.connectionTest);
    if (this.method !== "GET" && this.method !== "HEAD") {
      options.headers = Object.assign(options.headers || {}, {
        "Content-Type": "application/json",
      });
      options.body = JSON.stringify({});
    }
    this.__connectionTestPending = fetch(requestUrl, options)
      .then(async (response) => {
        if (!response.ok) {
          return {
            authenticated: false,
          };
        }
        try {
          return await response.json();
        } catch {
          return {
            authenticated: false,
          };
        }
      })
      .then((result) => {
        let isAuth = false;
        let nextJWT = null;
        let userName = null;
        if (result && result.authenticated) {
          isAuth = true;
          nextJWT = result.jwt || this.jwt;
          userName = result.user;
        } else if (result && result.status === 200 && result.jwt) {
          isAuth = true;
          nextJWT = result.jwt;
          if (result.user && typeof result.user === "string") {
            userName = result.user;
          }
        } else if (
          result &&
          result.jwt &&
          typeof result.jwt === "string" &&
          result.jwt !== ""
        ) {
          isAuth = true;
          nextJWT = result.jwt;
        } else if (
          result &&
          result.status === 200 &&
          result.data &&
          result.data.jwt
        ) {
          isAuth = true;
          nextJWT = result.data.jwt;
          if (result.data.user && typeof result.data.user === "string") {
            userName = result.data.user;
          }
        }
        if (isAuth && this._hasValidJWT(nextJWT)) {
          // pick up request tokens before the jwt change fans out
          this._applySessionRequestTokens(result);
          this.jwt = nextJWT;
          store.jwt = nextJWT;
          this.__validatedJwt = nextJWT;
          store.authValidated = true;
          if (userName && typeof userName === "string") {
            store.user = {
              ...(toJS(store.user) || {}),
              name: userName,
            };
          }
          return true;
        }
        store.authValidated = false;
        this.__validatedJwt = "";
        return false;
      })
      .catch((_err) => {
        store.authValidated = false;
        this.__validatedJwt = "";
        return false;
      })
      .finally(() => {
        store.authTesting = false;
        this.__connectionTestPending = null;
        this.__rehydrationSettled = true;
      });
    return this.__connectionTestPending;
  }
  async _syncUserAfterValidation() {
    if (this.__loopBlock) {
      return;
    }
    this.__loopBlock = true;
    const userData = await this.makeCall("getUserDataPath");
    if (userData && userData.data) {
      // a single-user install keeps no userName in userData.json; the
      // name the session check just confirmed is the one to keep, or the
      // menu says "user" and the saved character (keyed by name) is lost
      const current = toJS(store.user) || {};
      store.user = {
        name: userData.data.userName || current.name || "",
        avatarCode: userData.data.avatarCode || current.avatarCode || "",
      };
    } else {
      this._clearAuthSession(false);
    }
    this.__loopBlock = false;
  }
  _resolvePathParamValue(_call = "", paramName = "", requestData = {}) {
    const normalizedParamName = String(paramName || "").trim();
    if (!normalizedParamName) {
      return "";
    }
    const payload =
      requestData && typeof requestData === "object" ? requestData : {};
    if (normalizedParamName === "siteName") {
      if (
        payload.site &&
        typeof payload.site === "object" &&
        typeof payload.site.name === "string" &&
        payload.site.name.trim() !== ""
      ) {
        return payload.site.name.trim();
      }
      if (
        typeof payload.siteName === "string" &&
        payload.siteName.trim() !== ""
      ) {
        return payload.siteName.trim();
      }
      if (typeof payload.name === "string" && payload.name.trim() !== "") {
        return payload.name.trim();
      }
      return "";
    }
    if (normalizedParamName === "skeletonName") {
      if (
        typeof payload.skeletonName === "string" &&
        payload.skeletonName.trim() !== ""
      ) {
        return payload.skeletonName.trim();
      }
      if (typeof payload.name === "string" && payload.name.trim() !== "") {
        return payload.name.trim();
      }
      return "";
    }
    if (normalizedParamName === "name") {
      if (typeof payload.name === "string" && payload.name.trim() !== "") {
        return payload.name.trim();
      }
      if (
        typeof payload.skeletonName === "string" &&
        payload.skeletonName.trim() !== ""
      ) {
        return payload.skeletonName.trim();
      }
      if (
        payload.site &&
        typeof payload.site === "object" &&
        typeof payload.site.name === "string" &&
        payload.site.name.trim() !== ""
      ) {
        return payload.site.name.trim();
      }
      if (
        typeof payload.siteName === "string" &&
        payload.siteName.trim() !== ""
      ) {
        return payload.siteName.trim();
      }
      return "";
    }
    if (
      Object.prototype.hasOwnProperty.call(payload, normalizedParamName) &&
      typeof payload[normalizedParamName] !== "undefined" &&
      payload[normalizedParamName] !== null
    ) {
      const value = String(payload[normalizedParamName]).trim();
      if (value !== "") {
        return value;
      }
    }
    return "";
  }

  static get properties() {
    return {
      jwt: { type: String },
      basePath: { type: String, attribute: "base-path" },
      appSettings: { type: Object },
      method: { type: String },
      token: { type: String },
    };
  }

  render() {
    return html`<jwt-login
      jwt="${this.jwt}"
      url="${this._renderUrl(this.appSettings.login)}"
      method="${this.method}"
      refresh-url="${this._renderUrl(this.appSettings.refreshUrl)}"
      redirect-url="${this._renderUrl(this.appSettings.redirectUrl)}"
      logout-url="${this._renderUrl(this.appSettings.logout)}"
      id="jwt"
      @jwt-changed="${this.jwtChanged}"
      @jwt-login-login-failed="${this.jwtFailed}"
      @jwt-login-session-tokens="${this.sessionTokensReceived}"
    ></jwt-login>`;
  }

  // failed to get valid JWT, wipe current
  jwtFailed(_e) {
    this.__loginPending = false;
    this._clearAuthSession(false, false);
  }
  // event meaning we either got or removed the jwt
  async jwtChanged(e) {
    this.jwt = e.detail.value;
    this._configureSystemApiRegistry();
    if (!this._hasValidJWT(this.jwt)) {
      // RACE GUARD: jwt-login dispatches jwt-changed with a null jwt on its
      // very first render (page reload). If the connectionTest rehydration is
      // still pending (or hasn't settled yet), clearing the session here
      // stomps store.authTesting and opens the login modal even though the
      // refresh-cookie rehydration is about to succeed. Let the pending
      // validation decide instead.
      const connectionTestConfigured = !!(
        (this.appSettings && this.appSettings.connectionTest) ||
        (globalThis.appSettings && globalThis.appSettings.connectionTest)
      );
      if (
        this.__connectionTestPending ||
        (connectionTestConfigured && !this.__rehydrationSettled)
      ) {
        return;
      }
      // jwt removed (logout, failed login): nothing to count
      this._clearAuthSession(false, false);
      return;
    }
    // a fresh login can fan out into more than one jwt-changed while the
    // same connection test is pending, so the flag is read before and
    // consumed after the await
    const loginJustHappened = this.__loginPending === true;
    const isAuthenticated = await this._validateConnection();
    if (isAuthenticated) {
      this.__loginPending = false;
    }
    if (!isAuthenticated) {
      if (loginJustHappened) {
        if (!this.__loginPending) {
          // another jwt-changed for this login already reported it
          return;
        }
        this.__loginPending = false;
        // a good login whose session can't be confirmed (e.g. the browser
        // dropped the refresh cookie). Say so on the login form instead of
        // redirecting away silently (haxtheweb/issues#3209 item 6)
        this._clearAuthSession(false);
        this._triggerLogout(false);
        globalThis.dispatchEvent(
          new CustomEvent("app-hax-login-unverified", {
            composed: true,
            bubbles: true,
            cancelable: false,
            detail: true,
          }),
        );
        return;
      }
      this._clearAuthSession(true);
      return;
    }
    await this._syncUserAfterValidation();
  }

  async makeCall(call, data = {}, save = false, callback = false) {
    // read-only list calls made at the same moment by different parts of the
    // dashboard (the store and the Kit list both ask for themes) share one
    // request; a call made after it answers still goes out
    // (haxtheweb/issues#3508)
    if (SHARED_READ_CALLS.has(call) && !save && !callback) {
      if (!this.__sharedReads) {
        this.__sharedReads = new Map();
      }
      const key = this._getRetryKey(call, data || {});
      if (this.__sharedReads.has(key)) {
        return this.__sharedReads.get(key);
      }
      const pending = this._makeCall(call, data, save, callback);
      this.__sharedReads.set(key, pending);
      const forget = () => {
        if (this.__sharedReads.get(key) === pending) {
          this.__sharedReads.delete(key);
        }
      };
      pending.then(forget, forget);
      return pending;
    }
    // turning a plugin on may need a fresh sign-in check (spec/03): the
    // person is asked, then the enable goes again with the nonce
    if (call === "enableSystemPlugin" && !callback) {
      return withReauthentication((reauth) =>
        this._makeCall(
          call,
          reauth
            ? Object.assign({}, data, {
                __headers: { [REAUTH_HEADER]: reauth },
              })
            : data,
          save,
          callback,
        ),
      );
    }
    return this._makeCall(call, data, save, callback);
  }

  async _makeCall(call, data = {}, save = false, callback = false) {
    const requestData =
      data && typeof data === "object" && !Array.isArray(data)
        ? Object.assign({}, data)
        : {};
    const retryKey = this._getRetryKey(call, requestData);
    const systemAlias = this._getSystemOperationAlias(call);
    if (!systemAlias) {
      return this._finalizeCallResponse(call, {}, save, callback);
    }
    // after a reload the token lives only in memory, so there is none until
    // the startup connection test restores it from the refresh cookie. Wait
    // for that instead of sending the call without a token to collect a 401
    // and a second refresh (haxtheweb/issues#3508). A page can also start
    // with a token the server no longer takes (one written into the page,
    // or kept from before the session ended): the connection test answers
    // with the current one, so calls made while it is out wait for it too
    if (this.__connectionTestPending && call !== "connectionTest") {
      try {
        await this.__connectionTestPending;
      } catch {
        // the call goes out as before; a 401 still refreshes and replays
      }
    }
    // a token this page can already see has expired: refresh before the call
    // and replay it, instead of sending it to collect a 401 first
    // (haxtheweb/issues#3508). Only once per call: the replay skips this.
    if (!this.__preRefreshKeys) {
      this.__preRefreshKeys = new Set();
    }
    if (
      this._jwtLooksExpired(this.jwt) &&
      !this.__preRefreshKeys.has(retryKey)
    ) {
      this.__preRefreshKeys.add(retryKey);
      let replayed = null;
      try {
        replayed = await this._refreshAndRetry(
          null,
          call,
          requestData,
          false,
          false,
          retryKey,
        );
      } finally {
        this.__preRefreshKeys.delete(retryKey);
      }
      if (replayed) {
        return this._finalizeCallResponse(call, replayed, save, callback);
      }
      // no refresh happened: make the call as usual
    }
    if (systemAlias.siteApi) {
      const siteResponse = await this._makeSiteApiCall(
        systemAlias,
        requestData,
      );
      return this._finalizeCallResponse(call, siteResponse, save, callback);
    }
    const systemResponse = await this._makeSystemOperationCall(
      call,
      requestData,
      retryKey,
      save,
      callback,
    );
    return this._finalizeCallResponse(call, systemResponse, save, callback);
  }

  /**
   * Call one site's own API (`<site>/x/api/<path>`) with that site's token,
   * e.g. its publishing settings. data is { site, siteToken, body }: `site`
   * is the site's address (what createSite answers as its slug or link).
   * Security (SEC-SESSION): the tokens go only to this page's own origin,
   * under the site's own path; anything else isn't called. A refusal is
   * handed back as { status, data } and never ends the session: a site that
   * says no is not a lost sign-in.
   * @returns {Promise<object>} { status, data }, status 0 when not made
   */
  async _makeSiteApiCall(alias = {}, data = {}) {
    const notMade = { status: 0, data: null };
    const token =
      typeof data.siteToken === "string" ? data.siteToken.trim() : "";
    const site = typeof data.site === "string" ? data.site.trim() : "";
    if (
      token === "" ||
      site === "" ||
      !this.jwt ||
      typeof globalThis.fetch !== "function"
    ) {
      return notMade;
    }
    let url = null;
    try {
      const here = new URL(globalThis.location.href);
      const base = new URL(site, here);
      if (!base.pathname.endsWith("/")) {
        base.pathname += "/";
      }
      base.search = "";
      base.hash = "";
      url = new URL(`x/api/${alias.siteApi}`, base);
      if (
        base.origin !== here.origin ||
        url.origin !== here.origin ||
        url.pathname.indexOf(base.pathname) !== 0
      ) {
        return notMade;
      }
    } catch {
      return notMade;
    }
    const method = alias.method || "GET";
    const headers = {
      Accept: "application/json",
      Authorization: `Bearer ${this.jwt}`,
      "X-HAXCMS-Site-Token": token,
    };
    const init = { method, headers, credentials: "same-origin" };
    if (method !== "GET" && method !== "HEAD") {
      headers["Content-Type"] = "application/json";
      init.body = JSON.stringify(
        data.body && typeof data.body === "object" ? data.body : {},
      );
    }
    let response = null;
    try {
      response = await globalThis.fetch(url.href, init);
    } catch {
      return notMade;
    }
    let body = null;
    try {
      body = await response.json();
    } catch {
      body = null;
    }
    return {
      status: response.status,
      data: body && typeof body === "object" ? body.data : null,
    };
  }

  /**
   * Call one of a plugin's own system-scope operations (its screen, or what a
   * screen action names), found in the plugin's OpenAPI document. Resolves to
   * the answer as makeCall does ({ status, data, message } on a refusal), or
   * to the raw Response when `download` is set, so the caller can save the
   * file under the name its Content-Disposition gives.
   * @param {String} plugin the plugin's id
   * @param {String} operationId the operation, from the plugin's contract
   * @param {Object} options { params, query, body, download }: params fill the
   *   address's {names}
   */
  async callPluginOperation(plugin, operationId, options = {}) {
    if (!this.__pluginOps) {
      this.__pluginOps = {};
    }
    if (!this.__pluginOps[plugin]) {
      this.__pluginOps[plugin] = await registerAppHAXPluginOperations(plugin);
    }
    const ops = this.__pluginOps[plugin];
    if (!ops || !ops[operationId]) {
      // forget a miss, so turning the plugin on and coming back works
      delete this.__pluginOps[plugin];
      return { status: 404, data: null, message: "" };
    }
    const params = (options && options.params) || {};
    const query = Object.assign({}, (options && options.query) || {}, params);
    if (options && options.download) {
      return fetchAppHAXSystemOperation(operationId, query);
    }
    const method = ops[operationId];
    const read = method === "GET" || method === "HEAD";
    const payload = read
      ? query
      : Object.assign({}, (options && options.body) || {}, params);
    // a write's own query values go in its address
    const addon = read
      ? ""
      : new URLSearchParams((options && options.query) || {}).toString();
    payload.__method = method;
    // an operation may ask for a fresh sign-in check (x-hax-reauth,
    // spec/05): the person is asked, then the call goes again
    const response = await withReauthentication(async (reauth) => {
      const sending = Object.assign({}, payload);
      if (reauth) {
        sending.__headers = { [REAUTH_HEADER]: reauth };
      }
      try {
        return await MicroFrontendRegistry.call(
          `@system/${operationId}`,
          sending,
          null,
          null,
          addon ? `?${addon}` : "",
        );
      } catch {
        return null;
      }
    });
    if (!response || typeof response !== "object") {
      return { status: 500, data: null, message: "" };
    }
    const status = this._resolveResponseStatus(response);
    if (status === 401 || status === 403) {
      // a lapsed session: refresh it the usual way so the next try works
      this._handleFailedRequestStatus(
        response,
        status,
        "",
        "",
        {},
        false,
        false,
      );
    }
    return response;
  }
  /**
   * Attempt to salvage the request that was kicked off
   * when our JWT needed refreshed
   */
  refreshRequest(
    jwt,
    call,
    data = {},
    save = false,
    callback = false,
    retryKey = "",
    resolve = null,
  ) {
    // force the jwt to be the updated jwt
    // this helps avoid any possible event timing issue
    if (jwt) {
      this.jwt = jwt;
      this._configureSystemApiRegistry();
      if (typeof resolve === "function") {
        // the waiting makeCall() saves the result and fires the callback
        // once, with the replayed response
        this._makeCall(call, data, false, false).then(resolve, () =>
          resolve(null),
        );
      } else {
        this._makeCall(call, data, save, callback);
      }
    } else {
      if (retryKey) {
        this._clearRetryCount(retryKey);
      }
      if (typeof resolve === "function") {
        resolve(null);
      }
    }
  }

  // set instance of API in store
  firstUpdated(changedProperties) {
    if (super.firstUpdated) {
      super.firstUpdated(changedProperties);
    }
    this._configureSystemApiRegistry();
    // set store refernece to this singleton
    store.AppHaxAPI = this;
    // site creation roped into the promise list
    // after knowing our data structure since we'll definitely call this
    store.newSitePromiseList = [
      ...store.newSitePromiseList,
      async () =>
        await this.makeCall("createSite", this._formatSitePostData(), true),
    ];
    if (this.appSettings && this.appSettings.connectionTest) {
      this._validateConnection().then((isAuthenticated) => {
        if (isAuthenticated) {
          this._syncUserAfterValidation();
        } else {
          // signed-out first load is a normal state, not an auth failure
          this._clearAuthSession(false, false);
        }
      });
    } else if (this._hasValidJWT(this.jwt)) {
      this.jwtChanged({
        detail: {
          value: this.jwt,
        },
      });
    } else {
      store.authValidated = false;
      store.authTesting = false;
    }
  }

  _normalizeSiteLicense(rawValue) {
    if (!rawValue || typeof rawValue !== "string") {
      return null;
    }
    const value = rawValue.trim().toLowerCase().replace(/_/g, "-");
    if (value === "") {
      return null;
    }
    if (SUPPORTED_SITE_LICENSES.includes(value)) {
      return value;
    }
    for (const code of SUPPORTED_SITE_LICENSES) {
      if (
        value.indexOf(`/licenses/${code}`) !== -1 ||
        value.indexOf(`cc ${code}`) !== -1 ||
        value.indexOf(`cc-${code}`) !== -1 ||
        value.indexOf(`cc:${code}`) !== -1
      ) {
        return code;
      }
    }
    return null;
  }
  // just easier to read here
  _formatSitePostData() {
    const site = toJS(store.site);
    // html contents if we are starting from a file import, otherwise its null
    const items = toJS(store.items);
    const itemFiles = toJS(store.itemFiles);
    const skeletonMachineName = toJS(store.skeletonMachineName);
    const useTrustedSkeleton =
      site &&
      site.structure === "from-skeleton" &&
      typeof skeletonMachineName === "string" &&
      skeletonMachineName !== "";
    const buildData = {
      site: {
        name: site.name,
        // the site's own description when the person gave one; never the
        // build type and structure ("course from-skeleton"), which became
        // the public description of every new site (haxtheweb/issues#3508)
        description:
          typeof site.description === "string" ? site.description.trim() : "",
        theme: site.theme,
      },
      build: {
        type: site.type,
        structure: site.structure,
        items: useTrustedSkeleton ? null : items,
        files: useTrustedSkeleton ? null : itemFiles,
      },
    };
    // the name as the person typed it; `name` is only the folder and address
    // made from it (haxtheweb/issues#3596)
    if (typeof site.title === "string" && site.title.trim() !== "") {
      buildData.site.title = site.title.trim();
    }
    // a HAXcms site import: its own theme's code, site config, lineage and
    // title (createSite reads them only for structure "import")
    const importBuild = toJS(store.importBuild);
    if (
      site &&
      site.structure === "import" &&
      importBuild &&
      typeof importBuild === "object"
    ) {
      ["siteFiles", "config", "lineage"].forEach((key) => {
        if (importBuild[key]) {
          buildData.build[key] = importBuild[key];
        }
      });
      if (
        !buildData.site.title &&
        typeof importBuild.title === "string" &&
        importBuild.title !== ""
      ) {
        buildData.site.title = importBuild.title;
      }
    }
    // the plugins the imported site had on that the person kept checked;
    // with none sent the backend turns none on
    if (site && site.structure === "import") {
      const kept = toJS(store.skeletonPlugins);
      if (Array.isArray(kept) && kept.length > 0) {
        buildData.build.plugins = kept;
      }
    }
    const normalizedLicense = this._normalizeSiteLicense(site.license);
    if (normalizedLicense) {
      buildData.site.license = normalizedLicense;
    }
    if (useTrustedSkeleton) {
      buildData.build.skeletonMachineName = skeletonMachineName;
      // the Kit's answers; the backend fills them into its own skeleton
      const choices = toJS(store.skeletonChoices);
      if (
        choices &&
        typeof choices === "object" &&
        !Array.isArray(choices) &&
        Object.keys(choices).length > 0
      ) {
        buildData.build.choices = choices;
      }
      // the Kit's plugins the person kept checked; an empty list turns none on
      const plugins = toJS(store.skeletonPlugins);
      if (Array.isArray(plugins)) {
        buildData.build.plugins = plugins;
      }
      return buildData;
    }
    return buildData;
  }

  updated(changedProperties) {
    if (super.updated) {
      super.updated(changedProperties);
    }
    changedProperties.forEach((oldValue, propName) => {
      if (propName === "jwt") {
        store.jwt = this[propName];
        this._configureSystemApiRegistry();
      }
      if (propName === "token") {
        store.token = this[propName];
      }
      if (propName === "appSettings") {
        this._configureSystemApiRegistry();
      }
    });
  }
}

globalThis.AppHaxAPI = globalThis.AppHaxAPI || {};

globalThis.AppHaxAPI.requestAvailability = () => {
  if (!globalThis.AppHaxAPI.instance) {
    globalThis.AppHaxAPI.instance = globalThis.document.createElement(
      AppHaxBackendAPI.tag,
    );
    if (globalThis.document && globalThis.document.body) {
      globalThis.document.body.appendChild(globalThis.AppHaxAPI.instance);
    }
  }
  return globalThis.AppHaxAPI.instance;
};
export const AppHaxAPI = globalThis.AppHaxAPI.requestAvailability();

customElements.define(AppHaxBackendAPI.tag, AppHaxBackendAPI);
