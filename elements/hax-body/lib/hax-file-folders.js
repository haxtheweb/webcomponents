/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 *
 * Folders under a site's files/ (haxtheweb/issues#3525), for everything that
 * shows or fills them: the Files page, the editor tray's Files view and the
 * upload fields.
 *
 * Invariants:
 * - a folder is only ever asked for by its path in files/ (media/course-a);
 *   the backends decide what is really there;
 * - the name rules here are the ones both backends enforce
 *   (haxcms-nodejs src/lib/fileFolders.js, haxcms-php lib/FileFolders.php),
 *   so what a field accepts while typing the server accepts too;
 * - a backend that has no folder operations shows none of this: the lists
 *   and uploads work as they did.
 */
import { html, css } from "lit";
import { MicroFrontendRegistry } from "@haxtheweb/micro-frontend-registry/micro-frontend-registry.js";
import {
  readPreferenceEntry,
  writePreferenceEntry,
} from "@haxtheweb/utils/lib/user-preferences.js";
import "@haxtheweb/simple-icon/lib/simple-icon-lite.js";
import "@haxtheweb/simple-icon/lib/simple-icons.js";

export const FOLDER_ICON = "icons:folder";
/** said on globalThis when a folder was made, renamed, filled or deleted */
export const FOLDERS_CHANGED_EVENT = "hax-file-folders-changed";

const MAX_LEVELS = 8;
const MAX_NAME = 64;
const NAME = /^[a-z0-9][a-z0-9._-]*$/i;
const MANAGED = "haxcms-managed";
const LAST_FOLDER = "hax-upload-field.folders";

/** The path in files/ a value names: "files/media/" and "/media" are "media". */
export function folderPath(value) {
  const parts = String(value || "")
    .trim()
    .split("/");
  while (parts.length && parts[0] === "") parts.shift();
  while (parts.length && parts[parts.length - 1] === "") parts.pop();
  if (parts.length && parts[0].toLowerCase() === "files") parts.shift();
  return parts.join("/");
}

/** The folder a file is in, as a path in files/ ("" for files/ itself). */
export function folderOfFile(path) {
  const value = String(path || "");
  const end = value.lastIndexOf("/");
  return end === -1 ? "" : folderPath(value.slice(0, end));
}

/**
 * Which rule a folder path breaks: "name", "long", "deep" or "managed", or ""
 * when files can be put there.
 */
export function folderProblem(value) {
  const folder = folderPath(value);
  if (folder === "") return "";
  const parts = folder.split("/");
  if (parts[0].toLowerCase() === MANAGED) return "managed";
  if (parts.length > MAX_LEVELS) return "deep";
  for (const part of parts) {
    if (!NAME.test(part)) return "name";
    if (part.length > MAX_NAME) return "long";
  }
  return "";
}

/** Which rule one new folder name breaks when put in `parent`. */
export function folderNameProblem(name, parent = "") {
  const value = String(name || "").trim();
  if (value === "" || value.includes("/")) return "name";
  const within = folderPath(parent);
  // files/files is a folder like any other: check it as a name in its parent
  if (within === "" && value.toLowerCase() === "files") return "";
  return folderProblem(within ? `${within}/${value}` : value);
}

/** "files / media / course-a" */
export function folderTrail(value) {
  const folder = folderPath(value);
  return ["files", ...(folder ? folder.split("/") : [])].join(" / ");
}

/** The folders on the way to this one, files/ first: [{ path, name }] */
export function folderSteps(value) {
  const folder = folderPath(value);
  const steps = [{ path: "", name: "files" }];
  (folder ? folder.split("/") : []).forEach((name, i, all) => {
    steps.push({ path: all.slice(0, i + 1).join("/"), name });
  });
  return steps;
}

/** The site's backend has the folder operations. */
export function hasFolders() {
  return (
    !!MicroFrontendRegistry &&
    typeof MicroFrontendRegistry.has === "function" &&
    MicroFrontendRegistry.has("@site/listSiteFolders")
  );
}

/** folders from a response, with paths in files/ */
export function readFolders(data) {
  const folders = data && Array.isArray(data.folders) ? data.folders : [];
  return folders
    .filter((one) => one && typeof one.path === "string")
    .map((one) => ({
      path: folderPath(one.path),
      name: String(one.name || ""),
      files: Number(one.files) || 0,
      folders: Number(one.folders) || 0,
      size: Number(one.size) || 0,
    }));
}

let known = null;
globalThis.addEventListener(FOLDERS_CHANGED_EVENT, () => {
  known = null;
});
globalThis.addEventListener("hax-file-uploaded", () => {
  known = null;
});

/**
 * Every folder the site has. Asked for once and shared by every field on the
 * page until something changes one; [] when the backend has none or didn't
 * answer.
 */
export async function siteFolders(caller = null, fresh = false) {
  if (!hasFolders()) return [];
  if (!known || fresh) {
    const asked = MicroFrontendRegistry.call(
      "@site/listSiteFolders",
      {},
      null,
      caller,
    )
      .then((response) => {
        if (!response || Number(response.status) !== 200) {
          throw new Error("folders not listed");
        }
        return readFolders(response.data);
      })
      .catch(() => {
        // ask again next time
        if (known === asked) known = null;
        return [];
      });
    known = asked;
  }
  return known;
}

/** Say that the site's folders are not what they were. */
export function foldersChanged() {
  globalThis.dispatchEvent(new CustomEvent(FOLDERS_CHANGED_EVENT));
}

function siteKey() {
  const store = globalThis.store;
  const site =
    store && store.manifest && store.manifest.metadata
      ? store.manifest.metadata.site
      : null;
  return site && site.name ? String(site.name) : "";
}

/** The folder files were last put in on this site, on this browser. */
export function lastUploadFolder() {
  const key = siteKey();
  const folder = key ? readPreferenceEntry(LAST_FOLDER, key, "") : "";
  return typeof folder === "string" && !folderProblem(folder)
    ? folderPath(folder)
    : "";
}

export function rememberUploadFolder(folder) {
  const key = siteKey();
  if (key && !folderProblem(folder)) {
    writePreferenceEntry(LAST_FOLDER, key, folderPath(folder) || null);
  }
}

/**
 * The way to the open folder. Every step but the last is a button that opens
 * it; the last says where this is and takes the focus after a folder opens.
 */
export function renderFolderCrumbs({ folder, label, onOpen, disabled }) {
  const steps = folderSteps(folder);
  return html`<nav class="crumbs" aria-label="${label}">
    <ol>
      ${steps.map(
        (step, i) =>
          html`<li>
            ${
              i === steps.length - 1
                ? html`<span
                    class="crumb here"
                    aria-current="true"
                    tabindex="-1"
                    >${
                      i === 0
                        ? html`<simple-icon-lite
                            icon="${FOLDER_ICON}"
                            aria-hidden="true"
                          ></simple-icon-lite>`
                        : ""
                    }<span>${step.name}</span></span
                  >`
                : html`<button
                    type="button"
                    class="crumb"
                    data-folder="${step.path}"
                    ?disabled="${disabled}"
                    @click="${() => onOpen(step.path)}"
                  >
                    ${
                      i === 0
                        ? html`<simple-icon-lite
                            icon="${FOLDER_ICON}"
                            aria-hidden="true"
                          ></simple-icon-lite>`
                        : ""
                    }<span>${step.name}</span>
                  </button>`
            }
          </li>`,
      )}
    </ol>
  </nav>`;
}

export const FolderCrumbStyles = css`
  .crumbs {
    min-width: 0;
  }
  .crumbs ol {
    display: flex;
    flex-flow: row wrap;
    align-items: center;
    justify-content: flex-start;
    width: auto;
    max-width: none;
    margin: 0;
    padding: 0;
    list-style: none;
    text-align: start;
    font-size: var(--hax-ui-admin-font-size);
    line-height: 1.3;
  }
  .crumbs li {
    display: inline-flex;
    align-items: center;
    min-width: 0;
    max-width: 100%;
    margin: 0;
    padding: 0;
    font-size: inherit;
    line-height: inherit;
  }
  .crumbs li + li::before {
    content: "/";
    padding: 0 2px;
    color: var(--hax-ui-text-muted);
  }
  .crumbs .crumb {
    box-sizing: border-box;
    display: inline-flex;
    align-items: center;
    gap: var(--hax-ui-gap);
    min-width: 0;
    max-width: 100%;
    min-height: 32px;
    margin: 0;
    padding: 0 var(--hax-ui-gap);
    border: 0;
    border-radius: var(--hax-ui-radius);
    background-color: transparent;
    color: var(--hax-ui-text);
    font-family: inherit;
    font-size: inherit;
    --simple-icon-width: 16px;
    --simple-icon-height: 16px;
    --simple-icon-color: currentColor;
  }
  .crumbs .crumb > span {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    /* room for the underline, which overflow would cut */
    line-height: 1.7;
  }
  .crumbs button.crumb {
    cursor: pointer;
    text-decoration: underline;
    text-underline-offset: 3px;
  }
  .crumbs button.crumb:hover {
    background-color: var(--hax-ui-hover);
  }
  .crumbs button.crumb[disabled] {
    cursor: default;
  }
  .crumbs .here {
    font-weight: var(--ddd-font-weight-bold, 700);
  }
  .crumbs .crumb:focus-visible {
    outline: var(--hax-ui-focus-width) solid var(--hax-ui-focus);
    outline-offset: 1px;
  }
`;
