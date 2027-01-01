/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 *
 * Translatable HAXcms API messages (haxtheweb/issues#3157).
 *
 * Both backends send their English `message` (or `error`) plus a stable
 * `code` and `params` from the shared list in ../../haxcms-api-codes.json.
 * haxcmsApiMessage() turns a response into text in the user's language
 * using locales/haxcms-api.<lang>.json, and falls back to the English
 * message the server sent.
 */
import { I18NManagerStore } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";

// English text for every code; keep in sync with locales/haxcms-api.en.json
export const HAXCMS_API_MESSAGES_EN = Object.freeze({
  AUTH_RATE_LIMITED:
    "Too many failed sign-in attempts. Please try again later.",
  AUTH_INVALID_CREDENTIALS: "Invalid username or password.",
  AUTH_TOKEN_INVALID:
    "Your sign-in has expired or is invalid. Please sign in again.",
  AUTH_REQUIRED_EXPORT: "Sign in to export as {format}.",
  AUTH_REQUIRED: "You need to sign in to do this.",
  AUTH_FAILED: "Sign-in failed.",
  REAUTH_REQUIRED: "Confirm it's you to continue.",
  REAUTH_PASSWORD_INVALID: "That password is not correct.",
  REAUTH_INPUT_INVALID: "A scope and a password are required.",
  REAUTH_PASSKEY_INVALID: "That passkey was not accepted. Try again.",
  PASSKEY_REQUIRED:
    "This account confirms with a passkey. Without it, sign in with a one-time link.",
  PASSKEY_NONE_HERE:
    "None of this account's passkeys work at this address. Sign in with a one-time link.",
  RECOVERY_REQUIRED: "Sign in with a one-time link first.",
  PASSWORD_TOO_SHORT: "Use at least 12 characters.",
  PASSWORD_INVALID: "That password can't be used. Try another one.",
  PASSWORD_NOT_CHANGEABLE:
    "This password is set where HAXcms is hosted, so it can't be changed here.",
  PASSKEY_ADDRESS: "Passkeys need a domain name, not an IP address.",
  PASSKEY_EXISTS: "That passkey is already added.",
  PASSKEY_LIMIT: "This account can't have more passkeys. Remove one first.",
  PASSKEY_NOT_ADDED: "That passkey could not be added. Try again.",
  PASSKEY_NAME_REQUIRED: "Give the passkey a name.",
  PASSKEY_NOT_FOUND: "That passkey was not found.",
  ACCOUNT_STORE_FAILED:
    "Sign-in settings could not be read or saved on the server.",
  MAIL_NOT_SET_UP: "Email is not set up on this server yet.",
  EMAIL_INVALID: "That is not an email address.",
  EMAIL_LIST_INVALID: "{address} is not an email address.",
  EMAIL_LIST_TOO_LONG: "Use at most {max} email addresses.",
  SCHEDULE_BUSY: "Another scheduled job is running. Try again in a minute.",
  SCHEDULE_NOT_FOUND: "That scheduled job was not found.",
  MAIL_LIMIT: "Too many messages were sent. Try again in 15 minutes.",
  MAIL_AUTH: "The mail server refused the user name or password.",
  MAIL_TLS:
    "The mail server could not be reached over a secure connection. Check the port and security setting.",
  MAIL_REFUSED: "The mail server refused the message. Check the From address.",
  MAIL_CONNECT:
    "The mail server could not be reached. Check the server and port.",
  MAIL_SERVICE:
    "The plugin that sends email could not send it. Check its settings, such as its key.",
  EMAIL_CODE_INVALID: "That code is not correct or has expired.",
  MAIL_SETTING_INVALID: "Check this mail setting: {field}.",
  SIGN_IN_LINK_ASKED:
    "If that account has a confirmed email address, a sign-in link is on its way.",
  SESSION_NONE: "No active session.",
  SESSION_STORE_UNAVAILABLE: "The session store is unavailable.",
  LOGGED_OUT: "You have been signed out.",
  USER_TOKEN_REQUIRED: "A user token is required for this request.",
  USER_TOKEN_INVALID:
    "Your request token is invalid. Reload the page and try again.",
  SITE_TOKEN_REQUIRED: "A site token is required for this request.",
  SITE_TOKEN_INVALID:
    "The site token is invalid. Reload the page and try again.",
  INSTALL_TOKEN_INVALID: "The install token is invalid or missing.",
  NOT_INSTALLED: "HAXcms is not installed.",
  INSTALL_STEP_INVALID: "Invalid install step.",
  SITE_ACCESS_DENIED: "You don't have access to this site.",
  ACCESS_DENIED: "Access denied.",
  HAXIAM_DISABLED: "HAXIAM mode is not enabled.",
  USER_NOT_SET_UP:
    "That user hasn't set up HAXIAM yet. They need to sign in first.",
  USER_ALREADY_HAS_ACCESS: "That user already has access to this site.",
  ACCESS_SELF_GRANT: "You can't grant access to yourself.",
  ACCESS_GRANTED: "Access granted.",
  ACCESS_GRANT_FAILED: "Unable to grant access.",
  FEATURE_DISABLED_OUTLINE: "Changing the outline is disabled for this site.",
  FEATURE_DISABLED_ADD_PAGE: "Adding pages is disabled for this site.",
  FEATURE_DISABLED_PAGE_DETAILS:
    "Editing page details is disabled for this site.",
  FEATURE_DISABLED_DELETE: "Deleting is disabled for this site.",
  FEATURE_DISABLED_FILES: "File operations are disabled for this site.",
  FEATURE_DISABLED_UPLOAD: "Uploading media is disabled for this site.",
  FEATURE_DISABLED_SETTINGS: "These settings are disabled for this site.",
  FEATURE_DISABLED: "This operation is disabled for this site.",
  METHOD_NOT_ALLOWED: "This request method is not allowed.",
  FORM_NOT_FOUND: "Form not found.",
  ROUTE_NOT_FOUND: "This API route doesn't exist.",
  API_HANDLER_MISSING: "The server can't handle this request.",
  OPENAPI_UNAVAILABLE: "Unable to load the API description.",
  SERVER_ERROR: "Something went wrong on the server.",
  REQUEST_TOO_LARGE: "The request is too large.",
  INPUT_TOO_LARGE: "The input is too large (maximum {maxBytes} bytes).",
  FILE_RATE_LIMITED:
    "Too many file operations on this site. Try again in {retryAfter}.",
  PAGE_LOCKED: "This page is locked. Unlock it to change it.",
  BLOCK_STALE:
    "Part of this page changed since it was loaded. Reload it and try again.",
  BLOCK_REFUSED: "This change can't be applied safely: {detail}",
  BLOCK_RATE_LIMITED:
    "Too many content changes on this site right now. Try again in {retryAfter} seconds.",
  LINK_CHECK_RATE_LIMITED:
    "Too many link checks on this site. Try again in {retryAfter}.",
  SITE_NAME_INVALID:
    "Site names can only use letters, numbers, hyphens and underscores.",
  USER_NAME_INVALID:
    "User names can only use letters, numbers, hyphens and underscores.",
  SITE_NAME_REQUIRED: "A site name is required.",
  SITE_NOT_FOUND: "Site not found.",
  SITE_CONTEXT_UNRESOLVED: "Unable to find the site for this request.",
  SITE_CREATE_FAILED: "Unable to create the site.",
  SITE_THEME_INVALID: "That theme can't be used for a new site.",
  SITE_CLONE_FAILED: "Unable to copy the site.",
  SITE_ARCHIVED: "Site archived.",
  SITE_ARCHIVE_FAILED: "Unable to archive the site.",
  SITE_RESTORED: "Site restored.",
  SITE_RESTORE_CONFLICT:
    "A site named {name} already exists. Rename or archive it, then restore this one, or download this one instead.",
  SITE_RESTORE_FAILED: "Unable to restore the site.",
  SITE_DOWNLOAD_FAILED: "Unable to download the site.",
  TEMPLATE_SAVE_FAILED: "Unable to save the site as a Kit.",
  TEMPLATE_NOT_FOUND: "Kit not found.",
  KIT_CHOICES_MALFORMED:
    "The answers for this Kit were sent in a form HAX can't read.",
  KIT_CHOICE_REQUIRED: 'Answer "{choice}" to start a site from this Kit.',
  KIT_CHOICE_INVALID: 'The answer for "{choice}" doesn\'t fit this Kit.',
  ITEM_COUNT_MISMATCH:
    "The number of pages changed unexpectedly, so nothing was saved.",
  ITEM_NOT_FOUND: "Page not found.",
  ITEM_UPDATE_FAILED: "Unable to update the page.",
  OUTLINE_INVALID: "The outline is invalid. Reload the page and try again.",
  OUTLINE_TOO_DEEP: "Pages can be nested at most {max} levels deep.",
  SITE_BUSY: "This site is busy saving another change. Try again in a moment.",
  TRASH_ENTRY_NOT_FOUND: "That page is no longer in the trash.",
  TRASH_PAGE_EXISTS: "A page with the same id is already in the site.",
  TRASH_RESTORE_FAILED: "The page could not be restored from the trash.",
  PAGE_BREAK_REQUIRED:
    "The content must include a page break. Only content after it is saved.",
  PAGE_ADDRESS_TAKEN: "Another page already has this address.",
  PAGE_UNDER_ITSELF: "A page can't be placed under itself or a page below it.",
  PAGE_PARENT_INVALID: "The parent page must be a page in this site.",
  PAGE_ADDRESS_REQUIRED: "The address can't be blank.",
  PAGE_POSITION_INVALID: "The position must be a whole number, 0 or more.",
  HOME_PAGE_INVALID: "The home page must be a page in this site.",
  LICENSE_INVALID: "The license must be one on the list.",
  LOGO_INVALID: "The logo must be a file in this site or a web address.",
  DOMAIN_INVALID: "The domain must be a web address.",
  ATTRIBUTION_REQUIRED:
    "This site credits work it was remixed from, so attribution stays on.",
  VALUE_NOT_FLAG: "{name} must be true or false.",
  VALUE_NOT_TEXT: "{name} must be text.",
  ONE_SITE_ONLY: "This HAXcms holds one site, and it already has it.",
  CONTENT_INVALID:
    "The page content is invalid. Reload the page and try again.",
  REVISION_NOT_FOUND: "Revision not found.",
  REVISION_LOAD_FAILED: "Unable to load the page history.",
  REVISION_RESTORE_FAILED: "Unable to restore that version of the page.",
  ALT_FORMATS_FAILED: "Unable to update alternative formats for this site.",
  BLOCK_NOT_FOUND: "Block not found.",
  CUSTOM_ELEMENT_NOT_FOUND: "Custom element not found.",
  VIEW_NOT_FOUND: "View not found.",
  REGION_NOT_FOUND: "Region not found.",
  SAVED_TEMPLATE_NOT_FOUND: "Template not found.",
  SCOPE_SHARED_BY_EVERYONE:
    "This host doesn't keep a copy for each person, so only This site is offered.",
  TEMPLATE_TOO_MANY_FILES: "A template can carry at most 50 files.",
  TEMPLATE_FILES_TOO_LARGE: "A template's files can be at most 25 MB together.",
  TEMPLATE_FILE_NO_FREE_NAME:
    "There's no free name in this site for one of the template's files.",
  THEME_NOT_FOUND: "Theme not found.",
  REPORT_UNKNOWN: "Unknown report.",
  FILE_UUID_INVALID: "A valid file ID is required.",
  FILE_NOT_FOUND: "File not found.",
  FILE_EXISTS: "A file with this name already exists.",
  FOLDER_NAME_INVALID:
    "A folder name starts with a letter or number and has only letters, numbers, dots, dashes and underscores.",
  FOLDER_NAME_TOO_LONG: "A folder name can have at most {max} characters.",
  FOLDER_TOO_DEEP: "Folders can go at most {max} levels deep.",
  FOLDER_MANAGED: "That folder is kept for the files HAXcms makes.",
  FOLDER_NOT_FOUND: "That folder was not found.",
  FOLDER_EXISTS: "A folder with this name already exists.",
  FOLDER_NOT_EMPTY: "Only an empty folder can be deleted.",
  FOLDER_TOP: "The top files folder can't be changed.",
  FOLDER_REQUIRED: "Choose a folder to move the file to.",
  FILES_TO_MOVE: "Choose from 1 to {max} files to move.",
  FILE_MOVE_FAILED: "The file could not be moved.",
  FILE_NAME_INVALID: "That file name can't be used.",
  FILE_PATH_INVALID: "Invalid file path.",
  FILE_OP_UNSUPPORTED: "Unsupported file operation.",
  FILE_OP_FAILED: "The file operation failed. Try again.",
  UPLOAD_MISSING: "No file was uploaded.",
  UPLOAD_READ_FAILED: "Unable to read the uploaded file.",
  UPLOAD_WRONG_TYPE: "Wrong file type. Expected {expected}.",
  UPLOAD_NOT_VALID: "The uploaded file isn't a valid {expected} file.",
  UPLOAD_XLS_UNSUPPORTED:
    "Legacy .xls files aren't supported. Save the file as .xlsx and try again.",
  UPLOAD_TYPE_NOT_ALLOWED: "This file type isn't allowed.",
  UPLOAD_TOO_LARGE: "The file is larger than the {maxMb} MB upload limit.",
  DOWNLOAD_TOO_LARGE: "The downloaded file is too large.",
  DOWNLOAD_FAILED: "Unable to download the remote file.",
  URL_NOT_ALLOWED: "That URL isn't allowed.",
  DECK_NAME_FAILED: "Unable to work out a deck name from the file name.",
  IMAGE_RASTER_ONLY:
    "Only raster images (such as JPG or PNG) can be edited this way.",
  IMAGE_FORMAT_UNSUPPORTED: "This image format can't be edited in place.",
  IMAGE_SUPPORT_UNAVAILABLE: "Image editing isn't available on this server.",
  IMAGE_OP_FAILED: "Unable to edit the image.",
  SEARCH_QUERY_TOO_LONG: "The search is too long (maximum {max} characters).",
  SELECTOR_INVALID: "Invalid selector.",
  SEARCH_TEXT_TOO_SHORT:
    "Search text must be longer than one character to replace it.",
  REPLACE_TEXT_TOO_SHORT:
    "Replacement text must be empty or longer than one character.",
  REPLACE_CONFIRM_REQUIRED: "Confirm the replacement to continue.",
  REMOVE_CONFIRM_REQUIRED:
    "Removing the matched text needs a second confirmation.",
  SEARCH_NO_MATCHES: "The search term wasn't found in the site content.",
  STYLE_GUIDE_EXTERNAL:
    "The style guide comes from an external source and can't be edited in HAXcms.",
  STYLE_GUIDE_SAVED: "Style guide saved.",
  STYLE_GUIDE_SAVE_FAILED: "Unable to save the style guide.",
  SETTINGS_LOAD_FAILED: "Unable to load settings.",
  LANGUAGE_NOT_FOUND: "Language not found.",
  LANGUAGES_LOAD_FAILED: "Unable to load languages.",
  SETTINGS_SAVE_FAILED: "Unable to save settings.",
  PLATFORM_SETTINGS_MISSING: "Platform settings are missing.",
  API_KEY_MISSING: "An API key for {provider} is required.",
  PROVIDER_UNSUPPORTED: "Unsupported app store provider.",
  UPSTREAM_UNREACHABLE: "Unable to reach the provider.",
  IMPORT_EMPTY: "The import didn't find any pages.",
  IMPORT_SOURCE_INVALID: "The import source couldn't be found or read.",
  IMPORT_FETCH_FAILED: "Unable to fetch the import source.",
  IMPORT_FAILED: "The import failed. Try again.",
  IMPORT_RIGHTS_RESERVED:
    "This source is marked all rights reserved, so it wasn't imported. Ask the owner for permission or for a license that allows reuse.",
  EXPORT_FORMAT_UNSUPPORTED: 'Export format "{format}" isn\'t supported.',
  EXPORT_FAILED: "The export failed. Try again.",
  CONVERSION_FAILED: "The conversion failed. Try again.",
  PARAM_REQUIRED: "A required value is missing: {param}.",
  INVALID_REQUEST: "Invalid request.",
  PARAM_INVALID: "Invalid value: {param}.",
  PLUGIN_NOT_ACTIVE: "The {plugin} plugin isn't running ({status}).",
  PLUGIN_NOT_INSTALLED: "That plugin isn't installed.",
  PLUGIN_REQUIRED: "Required plugins can't be turned off.",
  PLUGIN_BLOCKED: "This plugin is blocked for this HAXcms.",
  PLUGIN_LOCKED:
    "This plugin is locked on for this HAXcms and can't be turned off.",
  PLUGIN_SYSTEM_ENABLED:
    "This plugin is on for every site, so a site can't turn it off.",
  PLUGIN_SETTINGS_SCOPE: "This plugin's settings aren't saved here.",
  PLUGIN_RATE_LIMITED: "Too many requests. Try again shortly.",
  PLUGIN_DEPENDENCIES_OFF: "Turn on the plugins this one depends on first.",
  PLUGIN_HAS_DEPENDENTS:
    "Other plugins depend on this one. Turn them off first.",
  PLUGIN_NO_ENABLE_CHOICES:
    "This plugin has no choices to make when turning it on here.",
  PLUGIN_ENABLE_CHOICE_UNKNOWN: "This plugin has no choice called {choice}.",
  PLUGIN_ENABLE_CHOICE_INVALID:
    "The value given for {choice} isn't one this plugin accepts.",
  PLUGIN_NOT_EVERY_SITE: "This plugin isn't turned on site by site.",
  PLUGIN_WRONG_SCOPE: "This plugin can't be turned on here.",
  PLUGIN_NOT_OFFERED: "This plugin isn't offered to sites on this server.",
  PLUGIN_CANNOT_RUN_HERE: "This plugin can't run on this HAXcms. {why}.",
  PLUGIN_RUNTIME_MISSING:
    "This plugin doesn't run on this server: it ships {runtimes} only.",
  PLUGIN_OPERATION_NOT_IMPLEMENTED:
    "This plugin doesn't offer that action on this server.",
  PLUGIN_NO_IMPLEMENTER: "No enabled plugin provides {contract}.",
  PLUGIN_SCHEDULE_UNKNOWN:
    "The {plugin} plugin has no scheduled job named {job}.",
  PLUGIN_IMPORT_EMPTY: "The importer didn't return anything to import.",
  PLUGIN_SITE_REQUIRED: "This needs a site, and it was run without one.",
  PLUGIN_HOST_UNREACHABLE: "Unable to reach {host}.",
  IMPORT_SOURCE_KIND:
    "That importer takes a different kind of source: an uploaded file instead of a URL, or the other way around.",
  IMPORT_SPREADSHEET_EMPTY: "The spreadsheet is empty or has no header row.",
  IMPORT_ROW_FIELD_REQUIRED: "Row {row} needs a {field}.",
  IMPORT_ROW_DUPLICATE_SLUG:
    'Row {row} uses the slug "{slug}", which row {firstRow} already uses.',
  IMPORT_DOCUMENT_INVALID:
    "This file can't be imported: part of it is missing or isn't valid.",
  IMPORT_DOCUMENT_TOO_LARGE: "This file has more content than can be imported.",
  TRASH_UNAVAILABLE: "The trash isn't available for this site.",
  TRASH_MOVE_FAILED: "The page couldn't be moved to the trash.",
  MAGIC_LINK_DISABLED: "One-time sign-in links are turned off here.",
  MAGIC_LINK_BUSY: "Sign-in links are busy right now. Try again.",
  ACCOUNT_NOT_FOUND: 'There\'s no account named "{username}".',
  REDIRECT_NOT_FOUND: "That redirect was not found.",
  REDIRECT_CHOICE_MISSING: "Name the redirect to delete.",
  REDIRECT_PAGE_UNKNOWN: "The page this redirect leads to isn't in this site.",
  REDIRECT_PAGE_HAS_ADDRESS: "A page has this address now.",
  REDIRECT_EXISTS: "This address already has a redirect.",
  REDIRECT_LOOP: "This redirect would lead back to itself.",
  REDIRECT_LIMIT: "This site has as many redirects as it can hold.",
});

// translations land in `t` when the language changes (i18n-manager)
export const HAXCMSApiMessages = {
  t: { ...HAXCMS_API_MESSAGES_EN },
  _i18nUpdated() {},
};

let registered = false;
function ensureRegistered() {
  if (registered || !I18NManagerStore) {
    return;
  }
  registered = true;
  I18NManagerStore.registerLocalization({
    context: HAXCMSApiMessages,
    namespace: "haxcms-api",
    localesPath:
      new URL("../../../locales/app-hax-top-bar.en.json", import.meta.url)
        .href + "/../",
    updateCallback: "_i18nUpdated",
  });
}
ensureRegistered();
// lets packages that can't import haxcms-elements (hax-body) use it
if (typeof globalThis.haxcmsApiMessage !== "function") {
  globalThis.haxcmsApiMessage = (response, fallback) =>
    haxcmsApiMessage(response, fallback);
}

function isObject(value) {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function textOf(holder) {
  if (typeof holder.message === "string" && holder.message.trim() !== "") {
    return holder.message.trim();
  }
  if (typeof holder.error === "string" && holder.error.trim() !== "") {
    return holder.error.trim();
  }
  return "";
}

/**
 * Find the message, code and params in a response, wherever the backend or
 * a client wrapper put them: the response itself, `data`, `__failed`, or a
 * MicroFrontendRegistry error result's `body` / `body.data`.
 * @param {*} response
 * @returns {{code: string, params: object, message: string}}
 */
export function apiMessageParts(response) {
  const found = { code: "", params: {}, message: "" };
  if (typeof response === "string") {
    found.message = response.trim();
    return found;
  }
  if (!isObject(response)) {
    return found;
  }
  const holders = [response, response.data, response.__failed];
  if (isObject(response.body)) {
    holders.push(response.body, response.body.data, response.body.__failed);
  }
  for (const holder of holders) {
    if (!isObject(holder)) {
      continue;
    }
    const message = textOf(holder);
    const code = typeof holder.code === "string" ? holder.code : "";
    if (!found.code && code) {
      found.code = code;
      found.params = isObject(holder.params) ? holder.params : {};
      if (message) {
        found.message = message;
      }
    }
    if (!found.message && message) {
      found.message = message;
    }
    if (found.code && found.message) {
      break;
    }
  }
  return found;
}

/**
 * Codes on a 401/403 that a JWT refresh can fix: the sign-in itself is
 * missing, expired or invalid, or a request token is stale (refresh
 * responses carry fresh user / site tokens). Every other code is a
 * business-rule denial (site not owned, user not set up, feature disabled,
 * method not allowed, ...) that no refresh can change.
 */
export const REFRESHABLE_AUTH_CODES = Object.freeze([
  "AUTH_TOKEN_INVALID",
  "AUTH_REQUIRED",
  "AUTH_FAILED",
  "SESSION_NONE",
  "LOGGED_OUT",
  "USER_TOKEN_INVALID",
  "SITE_TOKEN_REQUIRED",
  "SITE_TOKEN_INVALID",
]);

/**
 * English messages that are hard denials even without a code (backends
 * from before codes existed) or that share a refreshable code (the header
 * form of USER_TOKEN_INVALID).
 */
export const HARD_DENIAL_MESSAGES = Object.freeze([
  "Admin access required",
  "Access denied",
  "system admin route requires system dashboard access",
  "X-HAXCMS-User-Token header is required for this endpoint",
  "Invalid X-HAXCMS-User-Token header",
]);

/**
 * True when a failed response is a denial that refreshing the session
 * cannot fix, so a client must surface it and keep the user signed in
 * rather than refresh -> retry -> log out. A response with no code and no
 * known message is NOT a hard denial (treated as a possibly expired token,
 * which is what clients did before codes existed).
 * @param {*} response API response, error envelope or message string
 * @returns {boolean}
 */
export function isHardDenial(response) {
  const parts = apiMessageParts(response);
  if (
    parts.message !== "" &&
    HARD_DENIAL_MESSAGES.indexOf(parts.message) !== -1
  ) {
    return true;
  }
  return parts.code !== "" && REFRESHABLE_AUTH_CODES.indexOf(parts.code) === -1;
}

function fill(template, params) {
  let missing = false;
  const text = template.replace(/\{(\w+)\}/g, (placeholder, name) => {
    if (Object.prototype.hasOwnProperty.call(params, name)) {
      return String(params[name]);
    }
    missing = true;
    return placeholder;
  });
  return missing ? null : text;
}

/**
 * Text in the user's language for a code, or null when there is no
 * translation for it (English in use, unknown code, or a param is missing).
 * @param {string} code
 * @param {object} params
 */
export function translateApiCode(code, params = {}) {
  if (
    !code ||
    !Object.prototype.hasOwnProperty.call(HAXCMSApiMessages.t, code)
  ) {
    return null;
  }
  const template = HAXCMSApiMessages.t[code];
  if (typeof template !== "string" || template === "") {
    return null;
  }
  return fill(template, isObject(params) ? params : {});
}

/**
 * Text to show people for an API response.
 * - a translated message when the user's language has one for the code
 * - otherwise the English message the server sent (it can be more specific)
 * - otherwise the English text for the code
 * - otherwise `fallback`
 * @param {*} response API response, error envelope or message string
 * @param {string} fallback text when the response has no message
 */
export function haxcmsApiMessage(response, fallback = "") {
  const parts = apiMessageParts(response);
  if (parts.code && HAXCMS_API_MESSAGES_EN[parts.code]) {
    const translated = translateApiCode(parts.code, parts.params);
    if (
      translated &&
      HAXCMSApiMessages.t[parts.code] !== HAXCMS_API_MESSAGES_EN[parts.code]
    ) {
      return translated;
    }
    if (parts.message) {
      return parts.message;
    }
    if (translated) {
      return translated;
    }
  }
  if (parts.message) {
    return parts.message;
  }
  return fallback;
}

/**
 * Text to show people for why a background job failed.
 * @param {object} job a job as the API sends it: `error`, and `errorCode`
 *   with `errorParams` when the message has a code
 * @param {string} fallback text when the job says nothing
 */
export function haxcmsJobError(job, fallback = "") {
  return haxcmsApiMessage(
    {
      message: job && typeof job.error === "string" ? job.error : "",
      code: job && job.errorCode,
      params: job && job.errorParams,
    },
    fallback,
  );
}
