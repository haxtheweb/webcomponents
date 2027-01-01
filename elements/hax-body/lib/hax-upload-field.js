/**
 * Copyright 2019 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { html, css } from "lit";
import { SimpleFieldsUpload } from "@haxtheweb/simple-fields/lib/simple-fields-upload.js";
import { winEventsElement, localStorageGet } from "@haxtheweb/utils/utils.js";
import { HAXStore } from "./hax-store.js";
import { SuperDaemonInstance } from "@haxtheweb/super-daemon/super-daemon.js";
import { I18NMixin } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";
import { MicroFrontendRegistry } from "@haxtheweb/micro-frontend-registry/micro-frontend-registry.js";
import "@haxtheweb/simple-icon/lib/simple-icon-lite.js";
import "@haxtheweb/hax-iconset/lib/simple-hax-iconset.js";
import { HaxUiAdminPrimitives } from "@haxtheweb/d-d-d/lib/HaxUiAdminTokens.js";
import {
  HaxUiAdminControls,
  HaxUiAdminSimpleFields,
} from "@haxtheweb/d-d-d/lib/HaxUiAdminControls.js";
import { canCropMime, croppedFileName } from "./hax-image-crop.js";
import "@haxtheweb/simple-fields/lib/simple-fields-field.js";
import {
  FOLDERS_CHANGED_EVENT,
  folderPath,
  folderProblem,
  folderTrail,
  hasFolders,
  lastUploadFolder,
  rememberUploadFolder,
  siteFolders,
} from "./hax-file-folders.js";
// #3028: reuse hax-file-actions' preset tables as the single source of truth
// for the Scale and Compress choices instead of duplicating them here. The op
// itself reuses the existing @site/updateFileByUuid backend.
import { SCALE_PRESETS, COMPRESS_PRESETS } from "./hax-file-actions.js";

// Advisory thresholds (recommendations only; never block). See issue #3028.
const COMPRESS_RECOMMEND_SIZE = 256 * 1024;
const RESIZE_RECOMMEND_LONGEST_SIDE = 1200;

/**
 * `hax-upload-field`
 * URL field with upload / media browser / camera sources used by HAX forms.
 *
 * Embedding in an admin field row (opt in; the default look is unchanged):
 * - `compact` lays the URL box and the source buttons out on one row at the
 *   control height, hides the "drop media here" hint text (dropping still
 *   works) and the URL box's own visible label (it keeps its accessible
 *   name), and draws "Image info" as a small disclosure row.
 * - `label-hidden` hides the legend visually while keeping it as the
 *   fieldset's accessible name, for hosts that render their own label.
 * - CSS custom properties, read only in `compact`:
 *   - `--hax-upload-field-font-size` (default `--hax-ui-admin-font-size`,
 *     14px)
 *   - `--hax-upload-field-control-height` URL box and button height
 *     (default `--ddd-textfield-height-sm`, 40px)
 *   - `--hax-upload-field-info-height` Image info row height (default
 *     `--hax-ui-row-height`, 32px)
 *   - colors follow the `--hax-ui-*` admin tokens when the host defines
 *     them, with DDD fallbacks
 *
 * @element hax-upload-field
 */
class HaxUploadField extends winEventsElement(I18NMixin(SimpleFieldsUpload)) {
  /**
   * HTMLElement life cycle
   */
  constructor() {
    super();
    this.showSources = true;
    this.autocomplete = "on";
    // Enable screen recording for hax upload field
    this.noScreenRecord = false;
    this.__winEvents = {
      "hax-app-picker-selection": "_haxAppPickerSelection",
      "jwt-token": "_jwtTokenRefreshed",
    };
    this.compact = false;
    this.labelHidden = false;
    this.uploadFolder = null;
    this.__folders = [];
    this.__pickedFolder = null;
    // #3028: inline image file-action recommendation state
    this.fileActions = false;
    this.__fileRecs = [];
    this.__lastUploadedFile = null;
    this.__fileActionsBusy = false;
    this.__fileActionsError = "";
    this.__infoOpen = false;
    this.__choice = "";
    this.__cropping = false;
    this.__savedName = "";
    // simple-fields-upload's words, translated in the simple-fields files
    const inherited = this.t || {};
    this.t = {
      ...inherited,
      whereUpload: "Where would you like to upload this",
      serverStorageLocationCantHandle: "Server storage location can't handle",
      fileUploadsMustHaveAFileExtension:
        "File uploads must have a file extension",
      uploads: "uploads",
      dropMediaHereOr: "Drop media here or choose:",
      selectMedia: "Select media",
      upload: "Upload",
      takePhoto: "Take photo",
      recordAudio: "Record audio",
      cancel: "Cancel",
      uploadMedia: "Upload media",
      uploadToFolder: "Upload to folder",
      uploadDisabled: "Uploading media is disabled for this site",
      uploadOfFileFailed: "Could not upload {name}: {reason}",
      uploadFailedReason: "the server did not accept it",
      uploadServerUnreachable: "the server could not be reached",
      imageInfo: "Image info",
      size: "Size",
      dimensions: "Dimensions",
      type: "Type",
      done: "done",
      noFileUuid: "File reference unavailable; re-upload to enable actions.",
      fileOpsUnavailable: "File operations are not available for this site.",
      fileOpFailed: "That could not be done. Try again.",
      fileExtensionNotAllowed:
        "This field only accepts the following file types:",
      fileTypeNotAllowed: "This field only accepts the following media types:",
      transformFailed:
        "The file could not be converted, so the original was kept.",
      imageGalleryCreated: "Image gallery created successfully!",
      updated: "Updated",
      kindImage: "Image",
      editImage: "Edit image",
      crop: "Crop",
      scale: "Scale",
      rotate: "Rotate",
      transform: "Transform",
      compress: "Compress",
      convertJpg: "Convert to JPG",
      sepia: "Sepia",
      blackAndWhite: "Black and white",
      chooseScale: "Scale this image to",
      chooseTransform: "Transform this image",
      chooseCompress: "Compress this image",
      recommendedScale: "Recommended: {size} or smaller",
      scaleTo: "Scale to {size}",
      recommendedCompress: "Recommended: compress to load faster",
      compressLevel: "Compress ({quality})",
      download: "Download",
      useCroppedImage: "Use cropped image",
      cropNote:
        "Saves a new file, {name}, and uses it in this block. The original stays in Files.",
      savedAs: "Saved",
      savedNote: "{name}. The original is still in Files.",
      cropFailed: "Unable to save the cropped image.",
      timeAgo: "{time} ago",
      justNow: "Just now",
      month: "month",
      months: "months",
      day: "day",
      days: "days",
      hour: "hour",
      hours: "hours",
      minute: "minute",
      minutes: "minutes",
      second: "second",
      seconds: "seconds",
    };
    // the words added or changed above are translated in the hax files
    this.registerLocalization({
      context: this,
      namespace: "hax",
      localesPath:
        new URL("../locales/hax.en.json", import.meta.url).href + "/../",
      keys: Object.keys(this.t).filter((k) => this.t[k] !== inherited[k]),
    });
  }

  static get tag() {
    return "hax-upload-field";
  }
  connectedCallback() {
    super.connectedCallback();
    this.__onFoldersChanged = () => this._loadFolders();
    globalThis.addEventListener(FOLDERS_CHANGED_EVENT, this.__onFoldersChanged);
    // after the host has said where uploads go, if it does
    Promise.resolve().then(() => this._loadFolders());
  }
  disconnectedCallback() {
    globalThis.removeEventListener(
      FOLDERS_CHANGED_EVENT,
      this.__onFoldersChanged,
    );
    super.disconnectedCallback();
  }
  _uploadsAllowed() {
    if (HAXStore && typeof HAXStore.platformAllows === "function") {
      return HAXStore.platformAllows("uploadMedia");
    }
    return true;
  }

  _canUpload() {
    return !this.__allowUpload && HAXStore;
  }

  static get properties() {
    return {
      ...super.properties,
      showSources: {
        type: Boolean,
        reflect: true,
        attribute: "show-sources",
      },
      /**
       * Opt-in tight layout for admin field rows: URL box and source buttons
       * on one row at the control height, small Image info disclosure row
       */
      compact: { type: Boolean, reflect: true },
      /**
       * Hide the legend visually but keep it as the fieldset's accessible
       * name, for hosts that draw their own visible label
       */
      labelHidden: { type: Boolean, reflect: true, attribute: "label-hidden" },
      /**
       * #3028: opt-in flag on a haxupload/fileupload schema field. When true,
       * the field surfaces an Image Info panel (size / dimensions / mimetype)
       * with actionable compress/resize icons plus a collapsed Image Actions
       * area offering in-place transform/compress/scale run via
       * @site/updateFileByUuid. Stats + actions hydrate from the field's
       * current value (via @site/listFiles) so they appear for an already-set
       * source, not only after a fresh upload. Default false so nothing
       * changes for existing schemas.
       */
      fileActions: {
        type: Boolean,
        attribute: "file-actions",
        reflect: true,
      },
      /**
       * Optional schema field property. When declared on a haxupload /
       * fileupload field, the selected file is validated BEFORE upload.
       * `extensions` is an array like [".pptx"] matched against the file
       * name; `types` is an array of gizmo-type vocabulary strings (e.g.
       * ["image"], ["pptx"]) matched via HAXStore.guessGizmoType. A file
       * that does not match is blocked with a toast.
       */
      uploadRequirements: { type: Object, attribute: false },
      /**
       * Optional schema field property. When declared, after the normal
       * upload (POST /x/api/v1/files) returns {data:{file:{uuid,path}}},
       * the field calls @site/updateFileByUuid with {fileUuid, operation}
       * and maps the response via `valueMapping` (a dot-path like
       * "data.deckPath") to set the field value. If the operation fails,
       * an error toast is shown and the field keeps the uploaded file path.
       */
      uploadTransform: { type: Object, attribute: false },
      /**
       * The folder in files/ this field's uploads go into, set by a host
       * that shows which one that is (the Files page, the tray). null: the
       * field asks, once the site has folders (haxtheweb/issues#3525).
       */
      uploadFolder: { type: String, attribute: false },
      __folders: { type: Array, attribute: false },
      __pickedFolder: { type: String, attribute: false },
      __fileRecs: { type: Array, attribute: false },
      __lastUploadedFile: { type: Object, attribute: false },
      __fileActionsBusy: { type: Boolean, attribute: false },
      __fileActionsError: { type: String, attribute: false },
      __transformBusy: { type: Boolean, attribute: false },
      // Image info disclosure, open chooser, crop view, last crop saved
      __infoOpen: { type: Boolean, attribute: false },
      __choice: { type: String, attribute: false },
      __cropping: { type: Boolean, attribute: false },
      __savedName: { type: String, attribute: false },
    };
  }
  static get styles() {
    return [
      ...super.styles,
      ...HaxUiAdminPrimitives,
      ...HaxUiAdminControls,
      ...HaxUiAdminSimpleFields,
      css`
        /* Image info: the HAX UI admin layout of site admin Files. Buttons,
           pills, messages and inputs are the shared HaxUiAdminControls. */
        .file-actions-wrap {
          margin-top: var(--hax-ui-gap-md);
          font-family: var(--hax-ui-admin-font-family);
          font-size: var(--hax-ui-admin-font-size);
          color: var(--hax-ui-text);
        }
        .ii-heading {
          margin: 0;
          font-size: var(--hax-ui-admin-font-size);
        }
        /* the admin fieldset heading row (contract-admin-fieldset) */
        .ii-head {
          display: flex;
          align-items: center;
          gap: var(--hax-ui-gap);
          width: 100%;
          height: var(--hax-upload-field-info-height, var(--hax-ui-row-height));
          margin: 0;
          padding: 0 var(--hax-ui-gap-lg);
          border: 0;
          border-bottom: 1px solid var(--hax-ui-line);
          background-color: transparent;
          color: var(--hax-ui-text);
          font-family: inherit;
          font-size: var(
            --hax-upload-field-font-size,
            var(--hax-ui-admin-font-size)
          );
          font-weight: var(--ddd-font-weight-bold);
          text-align: left;
          cursor: pointer;
          --simple-icon-width: var(--hax-ui-icon);
          --simple-icon-height: var(--hax-ui-icon);
        }
        .ii-head:hover {
          background-color: var(--hax-ui-hover);
        }
        .ii-head:active {
          box-shadow: inset 0 0 0 999px
            var(--hax-ui-pressed, rgba(128, 128, 128, 0.28));
        }
        .ii-head:focus-visible {
          outline: var(--hax-ui-focus-width) solid var(--hax-ui-focus);
          outline-offset: calc(-1 * var(--hax-ui-focus-width));
        }
        .ii-head span {
          flex: 1;
        }
        .ii-head simple-icon-lite {
          color: var(--hax-ui-text-muted);
          transition: transform var(--hax-ui-duration) var(--hax-ui-easing);
        }
        .ii-head[aria-expanded="true"] simple-icon-lite {
          transform: rotate(90deg);
        }
        .ii-body {
          display: flex;
          flex-direction: column;
          gap: var(--hax-ui-gap-md);
          padding: var(--hax-ui-gap-md) var(--hax-ui-gap-lg);
        }
        .ii-body[hidden] {
          display: none;
        }
        /* site admin Files' File details list */
        .facts {
          display: grid;
          grid-template-columns:
            calc(var(--hax-ui-row-height) * 2 + var(--hax-ui-gap-md))
            minmax(0, 1fr);
          gap: var(--hax-ui-gap) var(--hax-ui-gap-md);
          margin: 0;
          font-size: calc(var(--hax-ui-admin-font-size) - 1px);
        }
        .facts dt,
        .facts dd {
          margin: 0;
        }
        .facts dt {
          color: var(--hax-ui-text-muted);
        }
        .facts dd {
          font-variant-numeric: tabular-nums;
        }
        .saved {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: var(--hax-ui-gap-md);
          margin: 0;
        }
        .rec {
          flex-wrap: wrap;
          align-items: center;
        }
        .rec span {
          flex: 1 1 auto;
        }
        /* a line between the facts and the actions */
        .ii-actions {
          display: flex;
          flex-wrap: wrap;
          gap: var(--hax-ui-gap);
          padding-top: var(--hax-ui-gap-md);
          border-top: 1px solid var(--hax-ui-line);
        }
        .folder-picker {
          width: 100%;
          margin: var(--hax-ui-gap-md) 0 0;
        }
        /* site admin Files' chooser */
        .choice {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: var(--hax-ui-gap-md);
          padding: var(--hax-ui-gap-md) var(--hax-ui-gap-lg);
          border: 1px solid var(--hax-ui-line-strong);
          border-radius: var(--hax-ui-radius-lg);
          background-color: var(--hax-ui-surface);
          box-shadow: var(--hax-ui-shadow-popover);
        }
        .choice-title {
          margin-right: auto;
          font-weight: var(--ddd-font-weight-bold);
        }
        .choice-opts {
          display: flex;
          flex-wrap: wrap;
          gap: var(--hax-ui-gap-md);
        }
        .choice.crop {
          display: block;
          padding: var(--hax-ui-gap-md);
        }
        .rec-status {
          font-size: var(--hax-ui-admin-font-size-xs);
        }
        .rec-status:empty {
          display: none;
        }
        .rec-status.error {
          color: var(--hax-ui-danger);
        }
        @media (prefers-reduced-motion: reduce) {
          .ii-head simple-icon-lite {
            transition: none;
          }
        }
        /* label-hidden: the fieldset keeps its name for assistive tech */
        :host([label-hidden]) legend[part="legend"],
        :host([compact]) #url::part(label),
        :host([compact]) span[part="drop-area-text"] {
          position: absolute;
          width: 1px;
          height: 1px;
          padding: 0;
          margin: -1px;
          overflow: hidden;
          clip: rect(0 0 0 0);
          white-space: nowrap;
          border: 0;
        }
        /* compact: everything below only applies when opted in */
        :host([compact]) {
          display: block;
          font-size: var(
            --hax-upload-field-font-size,
            var(--hax-ui-admin-font-size, 14px)
          );
        }
        /* in an admin field row the disclosure sits under a field label,
           so it reads as a row, not a heading */
        :host([compact]) .ii-head {
          font-weight: var(--ddd-font-weight-regular, 400);
        }
        :host([compact]) fieldset {
          min-inline-size: 0;
          margin: 0;
          padding: 0;
          border: 0;
        }
        :host([compact]) #fileupload {
          display: grid;
          grid-template-columns: minmax(0, 1fr) auto;
          align-items: center;
          column-gap: var(--hax-ui-gap-md, var(--ddd-spacing-2, 8px));
          row-gap: 0;
          padding: 0;
          font-size: inherit;
        }
        /* previews, recorders, the drop zone and the upload queue span the
           whole width under the URL row */
        :host([compact]) #fileupload > *,
        :host([compact]) #fileupload::part(drop-zone),
        :host([compact]) #fileupload::part(file-list) {
          grid-column: 1 / -1;
        }
        :host([compact]) #fileupload::part(drop-zone) {
          padding: 0;
        }
        :host([compact]) #fileupload > [part="browse-area"] {
          grid-column: 1;
          grid-row: 1;
          min-inline-size: 0;
        }
        /* while recording or taking a photo, cancel sits on its own row
           above the recorder rather than over the source buttons (it was
           absolutely placed on top of the microphone button) */
        :host([compact]) #fileupload > #cancel {
          position: static;
          grid-column: 1 / -1;
          justify-self: end;
          opacity: 1;
        }
        :host([compact]) #fileupload > #upload {
          grid-column: 2;
          grid-row: 1;
          flex-wrap: nowrap;
          width: auto;
          padding: 0;
        }
        /* narrow (a phone, a side panel): the source buttons drop under
           the URL, which keeps the full width instead of a few pixels */
        :host([compact]) {
          container: hax-upload-field / inline-size;
        }
        @container hax-upload-field (max-width: 420px) {
          #fileupload > #upload {
            grid-column: 1 / -1;
            grid-row: 2;
            justify-self: start;
            margin-top: var(--hax-ui-gap-md, var(--ddd-spacing-2, 8px));
          }
        }
        :host([compact]) .sources {
          display: flex;
          align-items: center;
          gap: var(--hax-ui-gap, var(--ddd-spacing-1, 4px));
        }
        :host([compact]) .sources simple-toolbar-button {
          margin: 0;
          color: var(--hax-ui-text, currentColor);
          --simple-toolbar-button-height: var(
            --hax-ui-icon,
            var(--ddd-icon-4xs, 16px)
          );
          --simple-icon-width: var(--hax-ui-icon, var(--ddd-icon-4xs, 16px));
          --simple-icon-height: var(--hax-ui-icon, var(--ddd-icon-4xs, 16px));
        }
        /* square buttons the height of the URL box */
        :host([compact]) .sources simple-toolbar-button::part(button) {
          box-sizing: border-box;
          width: var(
            --hax-upload-field-control-height,
            var(--ddd-textfield-height-sm, 40px)
          );
          height: var(
            --hax-upload-field-control-height,
            var(--ddd-textfield-height-sm, 40px)
          );
          min-width: 0;
          min-height: 0;
          padding: 0;
        }
        :host([compact]) #url {
          margin: 0;
          font-size: inherit;
        }
        :host([compact]) #url::part(field-main) {
          display: flex;
          margin: 0;
          padding: 0;
        }
        :host([compact]) #url::part(field-main-inner) {
          box-sizing: border-box;
          display: flex;
          align-items: center;
          flex: 1 1 auto;
          min-inline-size: 0;
          min-block-size: var(
            --hax-upload-field-control-height,
            var(--ddd-textfield-height-sm, 40px)
          );
          padding: 0 var(--hax-ui-gap-lg, var(--ddd-spacing-3, 12px));
          border: 1px solid
            var(
              --hax-ui-line-strong,
              var(--ddd-theme-default-limestoneGray, #a2aaad)
            );
          border-radius: var(--hax-ui-radius, var(--ddd-radius-xs, 4px));
          background-color: var(--hax-ui-surface, transparent);
        }
        :host([compact]) #url::part(field-main-inner):focus-within {
          outline: var(--hax-ui-focus-width, 2px) solid
            var(--hax-ui-focus, var(--ddd-theme-default-skyBlue, #009dc7));
          outline-offset: 1px;
        }
        :host([compact]) #url::part(option-inner) {
          display: flex;
          flex: 1 1 auto;
          align-self: stretch;
          align-items: center;
          min-inline-size: 0;
        }
        /* the input fills the box, so a tap anywhere in the URL box lands
           on it (WCAG 2.5.8): before, only a 21px strip in the middle did */
        :host([compact]) #url::part(option-input) {
          align-self: stretch;
          box-sizing: border-box;
          min-block-size: calc(
            var(
                --hax-upload-field-control-height,
                var(--ddd-textfield-height-sm, 40px)
              ) -
              2px
          );
        }
        :host([compact]) #url::part(option-input) {
          flex: 1 1 auto;
          min-inline-size: 0;
          font-family: inherit;
          font-size: var(
            --hax-upload-field-font-size,
            var(--hax-ui-admin-font-size, 14px)
          );
          color: var(--hax-ui-text, inherit);
        }
      `,
    ];
  }
  _resolveUploadJwtValue() {
    // Phase 3 (M1): the access JWT is no longer persisted to localStorage.
    // Read it from the live HAXcms site store when present; fall back to
    // localStorage for non-HAXcms backends that still persist it there.
    if (
      globalThis.HAXCMS &&
      globalThis.HAXCMS.instance &&
      globalThis.HAXCMS.instance.store &&
      typeof globalThis.HAXCMS.instance.store.jwt === "string" &&
      globalThis.HAXCMS.instance.store.jwt !== "" &&
      globalThis.HAXCMS.instance.store.jwt !== "null"
    ) {
      return globalThis.HAXCMS.instance.store.jwt;
    }
    const jwtValue = localStorageGet("jwt");
    return typeof jwtValue === "string" ? jwtValue : "";
  }
  _buildUploadHeaders(connection, jwtValue = "") {
    const headers =
      connection && connection.headers && typeof connection.headers === "object"
        ? { ...connection.headers }
        : {};
    if (
      jwtValue !== "" &&
      !Object.prototype.hasOwnProperty.call(headers, "Authorization") &&
      !Object.prototype.hasOwnProperty.call(headers, "authorization")
    ) {
      headers.Authorization = `Bearer ${jwtValue}`;
    }
    return headers;
  }
  /**
   * Detect the local HAXcms site file store: the app store entry both
   * backends build with details.siteFiles (HAXStore.isSiteFilesApp, which
   * also accepts the author / title older backends sent). External
   * providers (YouTube, Unsplash, etc.) only expose browse operations, so
   * they never reach the upload path; any custom provider with its own add
   * operation is treated as external.
   */
  _isLocalHaxcmsStore(app) {
    return HAXStore.isSiteFilesApp(app);
  }
  /**
   * Resolve the active node id for v1 file uploads. Prefers the dedicated
   * connectionRewrites.uploadNodeId set by haxcms-site-editor, falling back
   * to parsing nodeId out of the legacy appendUploadEndPoint string.
   */
  _resolveUploadNodeId() {
    if (HAXStore && HAXStore.connectionRewrites) {
      const rewrites = HAXStore.connectionRewrites;
      if (rewrites.uploadNodeId) {
        return String(rewrites.uploadNodeId);
      }
      if (rewrites.appendUploadEndPoint) {
        const match = String(rewrites.appendUploadEndPoint).match(
          /(?:^|&)nodeId=([^&]+)/,
        );
        if (match && match[1]) {
          try {
            return decodeURIComponent(match[1]);
          } catch {
            return match[1];
          }
        }
      }
    }
    return "";
  }
  /**
   * Respond to uploading a file
   */
  _fileAboutToUpload(e) {
    if (!this._uploadsAllowed()) {
      e.preventDefault();
      e.stopPropagation();
      HAXStore.toast(this.t.uploadDisabled, 5000);
      this.__allowUpload = false;
      this.shadowRoot.querySelector("#fileupload").files = [];
      return;
    }
    // a file over the site's size limit is refused here, before it is
    // sent: the person would otherwise wait for the whole upload to fail
    const tooLarge =
      e && e.detail && e.detail.file
        ? HAXStore.uploadRefusal(e.detail.file)
        : "";
    if (tooLarge) {
      e.preventDefault();
      e.stopPropagation();
      this.__allowUpload = false;
      const queue = this.shadowRoot
        ? this.shadowRoot.querySelector("#fileupload")
        : null;
      if (queue) {
        queue.files = [];
      }
      const message = this.t.uploadOfFileFailed
        .replace("{name}", () => e.detail.file.name || "")
        .replace("{reason}", () => tooLarge);
      this.dispatchEvent(
        new CustomEvent("hax-upload-failed", {
          bubbles: true,
          composed: true,
          cancelable: false,
          detail: { file: e.detail.file, message, refused: true },
        }),
      );
      // the Files page shows it in place; elsewhere (the editor) say it here
      if (!this.hasAttribute("quiet-failures")) {
        HAXStore.toast(message, 6000, { hat: "error" });
      }
      return;
    }
    // uploadRequirements: validate the selected file BEFORE upload. When
    // the schema field declares extensions and/or types, a file that does
    // not match is blocked with a toast so the user re-selects.
    if (this.uploadRequirements && !this._passesUploadRequirements(e)) {
      e.preventDefault();
      e.stopPropagation();
      this.__allowUpload = false;
      if (this.shadowRoot && this.shadowRoot.querySelector("#fileupload")) {
        this.shadowRoot.querySelector("#fileupload").files = [];
      }
      return;
    }
    if (this._canUpload()) {
      // cancel the event so we can jump in
      e.preventDefault();
      e.stopPropagation();
      // look for a match as to what gizmo types it supports
      let values = {
        source: e.detail.file.name,
        type: e.detail.file.type,
      };
      // account for no file type / extension on the upload and block it
      if (e.detail.file.type === "" && !e.detail.file.name.includes(".")) {
        HAXStore.toast(`${this.t.fileUploadsMustHaveAFileExtension}!`, 5000);
        // clear upload because it is never allowed anywhere
        this.shadowRoot.querySelector("#fileupload").files = [];
      } else {
        // we have no clue what this is.. let's try and guess..
        let type = HAXStore.guessGizmoType(values);
        // find targets that support this type
        let targets = HAXStore.getHaxAppStoreTargets(type);
        // make sure we have targets
        if (targets.length === 1) {
          this._haxAppPickerSelection({ detail: targets[0] });
        } else if (targets.length !== 0) {
          HAXStore.haxAppPicker.presentOptions(
            targets,
            type,
            `${this.t.whereUpload} ${type}?`,
            "app",
          );
        } else {
          HAXStore.toast(
            `${this.t.serverStorageLocationCantHandle} ${type} ${this.t.uploads}!`,
            5000,
          );
        }
      }
    } else {
      this.__allowUpload = false;
      // this upload goes ahead: whoever shows its results can clear an
      // earlier failure now
      this.dispatchEvent(
        new CustomEvent("hax-upload-start", {
          bubbles: true,
          composed: true,
          cancelable: false,
          detail: { file: e && e.detail ? e.detail.file || null : null },
        }),
      );
      // Local HAXcms v1 uploads send nodeId as a multipart form field.
      // The target/headers/field-name were wired in _haxAppPickerSelection;
      // here (the "let it proceed" pass) the simple-file-upload FormData is
      // live on e.detail.formData, so append nodeId before it ships.
      const localNodeId = this.__localUploadNodeId;
      if (
        this.__localUpload &&
        e &&
        e.detail &&
        e.detail.formData &&
        typeof e.detail.formData.append === "function" &&
        !e.defaultPrevented
      ) {
        if (localNodeId) {
          e.detail.formData.append("nodeId", String(localNodeId));
        }
        const folder = this._folderForUpload();
        if (folder) {
          e.detail.formData.append("subfolder", folder);
        }
      }
    }
  }
  /**
   * Validate the selected file against uploadRequirements (extensions
   * and/or types). Returns true when the file passes or no requirements
   * are declared, false when it should be blocked. Toasts the reason.
   */
  _passesUploadRequirements(e) {
    const req = this.uploadRequirements;
    if (!req) return true;
    const fileName =
      e && e.detail && e.detail.file && e.detail.file.name
        ? String(e.detail.file.name)
        : "";
    const fileType =
      e && e.detail && e.detail.file && e.detail.file.type
        ? String(e.detail.file.type)
        : "";
    // extensions: check file name suffix (case-insensitive)
    if (
      req.extensions &&
      Array.isArray(req.extensions) &&
      req.extensions.length > 0
    ) {
      const lower = fileName.toLowerCase();
      const matched = req.extensions.some(function (ext) {
        const e2 =
          typeof ext === "string"
            ? ext.toLowerCase()
            : String(ext || "").toLowerCase();
        return e2 && lower.endsWith(e2);
      });
      if (!matched) {
        HAXStore.toast(
          `${this.t.fileExtensionNotAllowed} ${req.extensions.join(", ")}`,
          5000,
        );
        return false;
      }
    }
    // types: check gizmo type via guessGizmoType
    if (req.types && Array.isArray(req.types) && req.types.length > 0) {
      const guessed = HAXStore.guessGizmoType({
        source: fileName,
        type: fileType,
      });
      if (!req.types.includes(guessed)) {
        HAXStore.toast(
          `${this.t.fileTypeNotAllowed} ${req.types.join(", ")}`,
          5000,
        );
        return false;
      }
    }
    return true;
  }
  /**
   * Event for an app being selected from a picker
   * This happens when multiple upload targets support the given type
   */
  _haxAppPickerSelection(e) {
    if (!this._uploadsAllowed()) {
      this.__allowUpload = false;
      HAXStore.toast(this.t.uploadDisabled, 5000);
      return;
    }
    // details for where to upload the file
    let connection = e.detail.connection;
    this.__appUsed = e.detail;
    this.shadowRoot.querySelector("#fileupload").method =
      connection.operations.add.method;
    let requestEndPoint = connection.protocol + "://" + connection.url;
    // ensure we build a url correctly
    if (requestEndPoint.substr(requestEndPoint.length - 1) !== "/") {
      requestEndPoint += "/";
    }
    // support local end point modification
    if (typeof connection.operations.add.endPoint !== typeof undefined) {
      requestEndPoint += connection.operations.add.endPoint;
    }
    const uploadJwtValue = this._resolveUploadJwtValue();
    const fileUpload = this.shadowRoot.querySelector("#fileupload");
    // Store base endpoint for potential retry after JWT refresh
    this.__baseEndpoint = requestEndPoint;
    // Reset per-upload local-v1 state; _haxAppPickerSelection runs for each
    // upload selection so this stays fresh across target changes.
    this.__localUploadNodeId = "";
    this.__localUpload = this._isLocalHaxcmsStore(e.detail);
    if (this.__localUpload) {
      // Local HAXcms site store: retarget to the v1 createFile endpoint
      // (POST /x/api/v1/files). The connection already points at
      // x/api/v1/files and carries X-HAXCMS-Site-Token in its headers, so
      // we do NOT append the legacy siteName/nodeId query string. nodeId
      // is sent as a multipart form field instead (see _fileAboutToUpload),
      // and the file is sent under the `upload` field name per the v1 spec.
      fileUpload.formDataName = "upload";
      this.__localUploadNodeId = this._resolveUploadNodeId();
    } else {
      // External app-store provider: preserve the legacy wiring. The file
      // is sent under the default `file-upload` field name and the
      // appendUploadEndPoint query string (siteName/nodeId) is appended.
      fileUpload.formDataName = "file-upload";
      if (HAXStore.connectionRewrites.appendUploadEndPoint != null) {
        requestEndPoint +=
          (requestEndPoint.includes("?") ? "&" : "?") +
          HAXStore.connectionRewrites.appendUploadEndPoint;
      } else if (
        globalThis.store &&
        globalThis.store.manifest &&
        globalThis.store.activeId
      ) {
        // Fallback: try to build parameters from HAXCMSStore if available.
        // This handles cases where appendUploadEndPoint wasn't set yet.
        requestEndPoint +=
          "?siteName=" +
          globalThis.store.manifest.metadata.site.name +
          "&nodeId=" +
          globalThis.store.activeId;
        console.warn(
          "HAXStore.connectionRewrites.appendUploadEndPoint was not set, using fallback from store",
        );
      } else {
        console.error(
          "Cannot determine siteName and nodeId for file upload - appendUploadEndPoint not set and store not available",
        );
      }
    }
    fileUpload.headers = this._buildUploadHeaders(connection, uploadJwtValue);
    fileUpload.target = requestEndPoint;
    // invoke file uploading...
    this.__allowUpload = true;
    setTimeout(() => {
      fileUpload.uploadFiles();
    }, 0);
  }
  /**
   * Handle JWT token refresh
   */
  _jwtTokenRefreshed(_e) {
    // If we have a pending upload retry, execute it now
    if (this.__pendingUploadRetry) {
      const fileUpload = this.shadowRoot.querySelector("#fileupload");
      if (fileUpload) {
        // Rebuild the endpoint with the new JWT
        let requestEndPoint = this.__pendingUploadRetry.baseEndpoint;
        const uploadJwtValue = this._resolveUploadJwtValue();
        if (this.__localUploadNodeId) {
          // Local v1 retarget: no appendUploadEndPoint query string; nodeId
          // is re-injected as a multipart form field in _fileAboutToUpload
          // when the retry upload proceeds.
          fileUpload.formDataName = "upload";
        } else if (HAXStore.connectionRewrites.appendUploadEndPoint != null) {
          requestEndPoint +=
            (requestEndPoint.includes("?") ? "&" : "?") +
            HAXStore.connectionRewrites.appendUploadEndPoint;
          fileUpload.formDataName = "file-upload";
        } else {
          // Fallback: try to build parameters from HAXCMSStore if available
          if (
            globalThis.store &&
            globalThis.store.manifest &&
            globalThis.store.activeId
          ) {
            requestEndPoint +=
              "?siteName=" +
              globalThis.store.manifest.metadata.site.name +
              "&nodeId=" +
              globalThis.store.activeId;
          }
          fileUpload.formDataName = "file-upload";
        }
        fileUpload.headers = this._buildUploadHeaders(
          this.__pendingUploadRetry.appUsed
            ? this.__pendingUploadRetry.appUsed.connection
            : null,
          uploadJwtValue,
        );
        fileUpload.target = requestEndPoint;
        // Retry the upload
        this.__allowUpload = true;
        fileUpload.uploadFiles();
      }
      this.__pendingUploadRetry = null;
    }
  }

  /**
   * Respond to successful file upload, now inject url into url field and
   * do a gizmo guess from there!
   */
  _fileUploadResponse(e) {
    // Handle 403 - JWT needs refresh
    if (e.detail.xhr.status === 403) {
      if (!this._uploadsAllowed()) {
        HAXStore.toast(this.t.uploadDisabled, 5000);
        this.__allowUpload = false;
        this.__pendingUploadRetry = null;
        if (this.shadowRoot.querySelector("#fileupload")) {
          this.shadowRoot.querySelector("#fileupload").files = [];
        }
        return;
      }
      // Store upload context for retry after token refresh
      this.__pendingUploadRetry = {
        baseEndpoint: this.__baseEndpoint,
        appUsed: this.__appUsed,
      };
      // Trigger JWT refresh
      globalThis.dispatchEvent(
        new CustomEvent("jwt-login-refresh-token", {
          composed: true,
          bubbles: true,
          cancelable: false,
          detail: {},
        }),
      );
      return;
    }
    // ensure we had a positive response
    if (e.detail.xhr.status === 200) {
      // a file dropped on the page: whatever lists the site's files reads
      // them again (hax-tray-files)
      globalThis.dispatchEvent(new CustomEvent("hax-file-uploaded"));
      try {
        // convert response to object
        let response = JSON.parse(e.detail.xhr.response);
        let data = {};
        let item = {};
        let map = null;
        // some upload flows can bypass app picker selection and configure
        // endpoint / headers directly, so __appUsed can be undefined
        if (
          this.__appUsed &&
          this.__appUsed.connection &&
          this.__appUsed.connection.operations &&
          this.__appUsed.connection.operations.add &&
          this.__appUsed.connection.operations.add.resultMap
        ) {
          map = this.__appUsed.connection.operations.add.resultMap;
        }
        if (map && map.gizmo && typeof map.gizmo === "object") {
          // look for the items element to draw our data from at its root
          if (
            typeof this._resolveObjectPath(map.item, response) !==
            typeof undefined
          ) {
            data = this._resolveObjectPath(map.item, response);
          }
          item.type = map.defaultGizmoType;
          // pull in prop matches
          for (let prop in map.gizmo) {
            item[prop] = this._resolveObjectPath(map.gizmo[prop], data);
          }
          // another sanity check, if we don't have a url but have a source bind that too
          if (
            typeof item.url === typeof undefined &&
            typeof item.source !== typeof undefined
          ) {
            item.url = item.source;
          }
          // gizmo type is also supported in the mapping element itself
          // Think an asset management backend as opposed to a specific
          // type of asset like video. If the item coming across can
          // effectively check what kind of gizmo is required for it
          // to work then we need to support that asset declaring the
          // gizmo type needed
          if (typeof map.gizmo.type !== typeof undefined) {
            item.type = this._resolveObjectPath(map.gizmo.type, data);
          }
        } else {
          if (response && typeof response.url === "string" && response.url) {
            item.url = response.url;
          } else if (
            response &&
            response.data &&
            typeof response.data.url === "string" &&
            response.data.url
          ) {
            item.url = response.data.url;
          } else if (
            response &&
            response.data &&
            typeof response.data.file === "string" &&
            response.data.file
          ) {
            item.url = response.data.file;
          }
        }
        // Local HAXcms v1 createFile returns {data:{file:{url, fullUrl, ...}}}
        // where `url` is a site-relative path (matches the browse resultMap's
        // gizmo.source mapping) and `fullUrl` is the absolute path (with
        // cache-buster), used only for preview thumbnails. Keep the relative
        // `url` here so the persisted source stays portable across base path
        // / domain changes instead of breaking when the URL changes.
        // set the value of the url which will update our URL and notify
        if (this.shadowRoot.querySelector("#url") && item.url) {
          this.shadowRoot.querySelector("#url").value = item.url;
        }
        //TODO need a way to get suggestedResources from HAXStore and then add uploaded resource
        //this.suggestedResources['item.url'] = ''; or this.suggestedResources['item.url'] = { name, icon, type, preview };

        // Execute callback if provided (e.g., for set-page-media operation)
        if (
          HAXStore.activePlaceHolderCallback &&
          typeof HAXStore.activePlaceHolderCallback === "function"
        ) {
          HAXStore.activePlaceHolderCallback({
            file: typeof item.url === "string" ? item.url : "",
            item: item,
            response: response,
          });
          // Clear callback after execution
          HAXStore.activePlaceHolderCallback = null;
        }
        // #3028: capture uploaded image metadata (uuid / dims / size) so the
        // inline recommendation UI can offer compress / resize run in place via
        // @site/updateFileByUuid.
        if (this.fileActions) {
          this._captureUploadedFileForRecs(response, item);
        }
        // uploadTransform: after the normal upload completes, run a
        // post-upload file operation (@site/updateFileByUuid) and map the
        // result into the field value. This is a generic mechanism — the
        // schema field declares the operation and valueMapping. If the op
        // fails, the field keeps the uploaded file path (graceful
        // degradation) and an error toast is shown.
        if (
          this.uploadTransform &&
          this.uploadTransform.operation &&
          response &&
          response.data &&
          response.data.file &&
          response.data.file.uuid
        ) {
          this._runUploadTransform(response, item);
        }
      } catch (e) {
        console.warn("Error parsing response", e);
      }
      if (this.shadowRoot.querySelector("#url")) {
        // this file went through, so no reason to keep it. Files dropped with
        // it that still wait or are on their way stay: emptying the whole
        // queue here lost them without a word (haxtheweb/issues#3596)
        const queue = this.shadowRoot.querySelector("#fileupload");
        queue.files = (queue.files || []).filter(
          (item) =>
            item._file !== e.detail.file &&
            !item.complete &&
            !item.error &&
            !item.abort,
        );
      }
    } else {
      // refused (a type the site turns away, too large, ...): say which file
      // and why, for whoever shows this field's results
      this.dispatchEvent(
        new CustomEvent("hax-upload-failed", {
          bubbles: true,
          composed: true,
          cancelable: false,
          detail: {
            file: e.detail.file || null,
            message: this._uploadFailedMessage(e),
          },
        }),
      );
    }
  }
  /**
   * "Could not upload <name>: <reason>", the reason being the server's own
   * message when it gave one.
   */
  _uploadFailedMessage(e) {
    const file = e && e.detail ? e.detail.file : null;
    const name = file && file.name ? file.name : "";
    const queue = this.shadowRoot
      ? this.shadowRoot.querySelector("#fileupload")
      : null;
    const xhr = e && e.detail ? e.detail.xhr : null;
    let reason = "";
    if (xhr && xhr.status === 0 && !e.detail.aborted) {
      // the request never got an answer (wrong host or port, offline,
      // blocked), so the server cannot have refused the file
      reason = this.t.uploadServerUnreachable;
    } else if (queue && typeof queue._responseMessage === "function") {
      reason = queue._responseMessage(xhr);
    }
    return this.t.uploadOfFileFailed
      .replace("{name}", () => name)
      .replace("{reason}", () => reason || this.t.uploadFailedReason);
  }
  /**
   * Run the post-upload transform declared by `uploadTransform`. Calls
   * @site/updateFileByUuid with {fileUuid, operation}, then maps the
   * response via `valueMapping` (a dot-path like "data.deckPath") and
   * sets the field value. On failure, toasts an error and leaves the
   * field at the uploaded file path.
   */
  async _runUploadTransform(response, _item) {
    const transform = this.uploadTransform;
    if (!transform || !transform.operation) return;
    const fileUuid =
      response && response.data && response.data.file && response.data.file.uuid
        ? response.data.file.uuid
        : "";
    if (!fileUuid) return;
    this.__transformBusy = true;
    try {
      const ready = await this._waitForSiteOp("@site/updateFileByUuid");
      if (
        !ready ||
        !MicroFrontendRegistry ||
        typeof MicroFrontendRegistry.call !== "function"
      ) {
        HAXStore.toast(this.t.transformFailed, 4000);
        return;
      }
      const d = await MicroFrontendRegistry.call(
        "@site/updateFileByUuid",
        { fileUuid: fileUuid, operation: transform.operation },
        null,
        this,
      );
      const status = d && d.status ? d.status : 0;
      if (status !== 200) {
        HAXStore.toast(this.t.transformFailed, 4000);
        return;
      }
      // map the response via valueMapping (dot-path)
      let mappedValue = "";
      if (transform.valueMapping) {
        mappedValue = this._resolveObjectPath(transform.valueMapping, d);
      }
      if (typeof mappedValue === "string" && mappedValue) {
        if (this.shadowRoot && this.shadowRoot.querySelector("#url")) {
          this.shadowRoot.querySelector("#url").value = mappedValue;
        }
        this.value = mappedValue;
        // notify value-changed so the hax-tray persists the new source
        this.dispatchEvent(
          new CustomEvent("value-changed", {
            bubbles: true,
            composed: true,
            cancelable: true,
            detail: { value: mappedValue },
          }),
        );
      }
    } catch {
      HAXStore.toast(this.t.transformFailed, 4000);
    } finally {
      this.__transformBusy = false;
    }
  }
  // add button for merlin
  get sources() {
    return html` <simple-toolbar-button
        ?disabled="${this.disabled}"
        label="${this.t.selectMedia}…"
        icon="hax:multimedia"
        @click="${this._clickMediaButton}"
        part="merlin"
        ?hidden="${!this.showSources}"
      >
      </simple-toolbar-button>
      ${super.sources}`;
  }
  valueChanged(e) {
    this.value = e.detail.value;
  }
  _clickMediaButton(_e) {
    let type = "";
    if (this.label.toLowerCase().includes("image")) {
      type = "image";
    } else if (this.label.toLowerCase().includes("video")) {
      type = "video";
    } else if (HAXStore.haxTray.activeHaxElement) {
      let tmp = HAXStore.guessGizmoType(
        HAXStore.haxTray.activeHaxElement.properties,
      );
      if (tmp != "*") {
        type = tmp;
      }
    }
    // `type` is a gizmo type hint (image/video/etc), not free-text search
    // input. Passing it as the `like` argument pre-fills the visible Merlin
    // search box with that literal word, which then also filters the
    // (unrelated) app-search items by title, producing "No results for this
    // term" since none of Merlin's registered search apps have "image" or
    // "video" in their title. Leave the search field empty (mirrors
    // hax-tray.js's working `runProgram("")` pattern) and pass the type
    // through as a value instead so it remains available if a program
    // wants to use it for scoping later.
    SuperDaemonInstance.runProgram("", "/", { type });

    //SuperDaemonInstance.appendContext();
    // allows for diverting input back to target
    if (this.tagName.toLowerCase() === "hax-upload-field") {
      SuperDaemonInstance.programTarget = this;
    }
    SuperDaemonInstance.open();
  }
  /**
   * #3028: append the inline image-action collapse after the inherited
   * upload markup. SimpleFieldsUpload.render() renders `${this.fields}` inside
   * a <fieldset>, so extending the fields getter is the single injection point.
   */
  get fields() {
    return html`${super.fields}${this._folderTemplate}${
      this._fileActionsTemplate
    }`;
  }
  /** the field asks where: it is shown, and no host says it */
  get _asksForFolder() {
    return (
      this.uploadFolder === null &&
      !this.hideInput &&
      !this.disabled &&
      this._uploadsAllowed()
    );
  }
  /** the folder in files/ the next upload goes into, "" for files/ itself */
  _folderForUpload() {
    if (!hasFolders()) return "";
    if (this.uploadFolder !== null) return folderPath(this.uploadFolder);
    // one that is no longer there is not made again by an upload
    return this._asksForFolder &&
      this.__folders.some((one) => one.path === this._folderPicked)
      ? this._folderPicked
      : "";
  }
  /** the folder chosen here, else the one last used on this site */
  get _folderPicked() {
    return this.__pickedFolder === null
      ? lastUploadFolder()
      : this.__pickedFolder;
  }
  async _loadFolders() {
    if (!this._asksForFolder) return;
    // a field drawn before the site's operations are known waits for them
    if (!hasFolders()) await this._waitForSiteOp("@site/listSiteFolders");
    if (!this.isConnected) return;
    const folders = (await siteFolders(this)).filter(
      (one) => !folderProblem(one.path),
    );
    if (this.isConnected && (folders.length || this.__folders.length)) {
      this.__folders = folders;
    }
  }
  _onFolderPicked(e) {
    e.stopPropagation();
    const value = e.detail ? e.detail.value : null;
    // the select says "" while it is being filled
    if (typeof value !== "string" || value === "") return;
    const folder = folderPath(value);
    if (folder === this._folderPicked) return;
    this.__pickedFolder = folder;
    rememberUploadFolder(folder);
  }
  /** Upload to folder: only on a site that has folders */
  get _folderTemplate() {
    if (!this._asksForFolder || !this.__folders.length) return html``;
    return html`<simple-fields-field
      class="folder-picker hax-ui-simple-field compact"
      type="select"
      label="${this.t.uploadToFolder}"
      .itemsList="${[
        { value: "files", text: folderTrail("") },
        ...this.__folders.map((one) => ({
          value: `files/${one.path}`,
          text: folderTrail(one.path),
        })),
      ]}"
      .value="${
        this._folderForUpload() ? `files/${this._folderForUpload()}` : "files"
      }"
      @value-changed="${this._onFolderPicked}"
    ></simple-fields-field>`;
  }
  get _fileActionsTemplate() {
    if (!this.fileActions) return html``;
    const f = this.__lastUploadedFile;
    const isImage = !!(f && this._isImageMime(f.type));
    if (!f || !isImage) return html``;
    return html`
      <div class="file-actions-wrap">
        <h3 class="ii-heading">
          <button
            type="button"
            class="ii-head"
            aria-expanded="${this.__infoOpen ? "true" : "false"}"
            aria-controls="image-info"
            @click="${this._toggleImageInfo}"
          >
            <span>${this.t.imageInfo}</span>
            <simple-icon-lite
              icon="hax:admin-chevron"
              aria-hidden="true"
            ></simple-icon-lite>
          </button>
        </h3>
        <div id="image-info" class="ii-body" ?hidden="${!this.__infoOpen}">
          ${
            this.__cropping ? this._cropTemplate(f) : this._imageInfoTemplate(f)
          }
        </div>
      </div>
    `;
  }
  /** facts, recommendations and edit actions, in the site admin Files style */
  _imageInfoTemplate(f) {
    const recs = this.__fileRecs || [];
    const hasUuid = !!f.uuid;
    const busy = this.__fileActionsBusy;
    return html`
      ${
        this.__savedName
          ? html`<p class="saved" role="status">
              <span class="hax-ui-pill" data-tone="success"
                >${this.t.savedAs}</span
              ><span class="hax-ui-note"
                >${this.t.savedNote.replace(
                  "{name}",
                  () => this.__savedName,
                )}</span
              >
            </p>`
          : ""
      }
      <dl class="facts">
        <dt>${this.t.type}</dt>
        <dd>${this._typeLabel(f)}</dd>
        <dt>${this.t.size}</dt>
        <dd>${this._fmtBytes(f.size)}</dd>
        <dt>${this.t.dimensions}</dt>
        <dd>${f.width && f.height ? f.width + " × " + f.height : "—"}</dd>
        <dt>${this.t.updated}</dt>
        <dd title="${this._fmtDate(f.dateCreated)}">
          ${this._fmtRelativeDate(f.dateCreated)}
        </dd>
      </dl>
      ${recs.map(
        (rec) =>
          html`<div class="hax-ui-message rec" data-tone="warning">
            <span>${rec.message}</span>
            <button
              type="button"
              class="hax-ui-btn"
              ?disabled="${busy || !hasUuid}"
              @click="${() => this._runFileRec(rec)}"
            >
              ${rec.label}
            </button>
          </div>`,
      )}
      ${
        hasUuid
          ? html`<div
                class="ii-actions"
                role="group"
                aria-label="${this.t.editImage}"
              >
                <button
                  type="button"
                  class="hax-ui-btn"
                  ?disabled="${busy || !this._canCrop(f)}"
                  @click="${this._openCrop}"
                >
                  ${this.t.crop}…
                </button>
                <button
                  type="button"
                  class="hax-ui-btn"
                  ?disabled="${busy}"
                  @click="${() => this._openChoice("scale")}"
                >
                  ${this.t.scale}…
                </button>
                <button
                  type="button"
                  class="hax-ui-btn"
                  ?disabled="${busy}"
                  @click="${() =>
                    this._onInlineFileAction({
                      detail: { action: "rotate", value: "rotate-90" },
                    })}"
                >
                  ${this.t.rotate}
                </button>
                <button
                  type="button"
                  class="hax-ui-btn"
                  ?disabled="${busy}"
                  @click="${() => this._openChoice("transform")}"
                >
                  ${this.t.transform}…
                </button>
                <button
                  type="button"
                  class="hax-ui-btn"
                  ?disabled="${busy}"
                  @click="${() => this._openChoice("compress")}"
                >
                  ${this.t.compress}…
                </button>
              </div>
              ${this.__choice ? this._choiceTemplate() : ""}`
          : ""
      }
      <div
        class="rec-status ${this.__fileActionsError ? "error" : ""}"
        aria-live="polite"
      >
        ${this.__fileActionsError}
      </div>
    `;
  }
  /** site admin Files' chooser: a bold title, one button each, ghost Cancel */
  _choiceTemplate() {
    const action = this.__choice;
    const titles = {
      scale: this.t.chooseScale,
      transform: this.t.chooseTransform,
      compress: this.t.chooseCompress,
    };
    let options = [];
    if (action === "scale") {
      options = Object.keys(SCALE_PRESETS).map((key) => ({
        value: key,
        label: SCALE_PRESETS[key].label,
      }));
    } else if (action === "transform") {
      options = [
        { value: "convert-jpg", label: this.t.convertJpg },
        { value: "sepia", label: this.t.sepia },
        { value: "black-and-white", label: this.t.blackAndWhite },
      ];
    } else if (action === "compress") {
      options = Object.keys(COMPRESS_PRESETS).map((key) => ({
        value: key,
        label: COMPRESS_PRESETS[key].label,
      }));
    }
    return html`<div
      class="choice"
      role="group"
      aria-labelledby="choice-title"
      @keydown="${this._onChoiceKeydown}"
    >
      <span class="choice-title" id="choice-title">${titles[action]}</span>
      <div class="choice-opts">
        ${options.map(
          (option) =>
            html`<button
              type="button"
              class="hax-ui-btn"
              ?disabled="${this.__fileActionsBusy}"
              @click="${() => this._runChoice(action, option.value)}"
            >
              ${option.label}
            </button>`,
        )}
      </div>
      <button
        type="button"
        class="hax-ui-btn ghost"
        @click="${this._closeChoice}"
      >
        ${this.t.cancel}
      </button>
    </div>`;
  }
  /** the in-browser crop: hax-image-crop with this field's buttons */
  _cropTemplate(f) {
    const src = f.fullUrl || f.source || "";
    const name = this._fileNameOf(f);
    return html`<div class="choice crop">
      <hax-image-crop
        src="${src}"
        file-name="${name}"
        mime-type="${f.type || ""}"
        note="${this.t.cropNote.replace("{name}", () =>
          this._croppedName(name, f.type),
        )}"
      >
        <button
          slot="actions"
          type="button"
          class="hax-ui-btn"
          ?disabled="${this.__fileActionsBusy}"
          @click="${this._downloadCrop}"
        >
          ${this.t.download}
        </button>
        <button
          slot="actions"
          type="button"
          class="hax-ui-btn ghost"
          ?disabled="${this.__fileActionsBusy}"
          @click="${this._closeCrop}"
        >
          ${this.t.cancel}
        </button>
        <button
          slot="actions"
          type="button"
          class="hax-ui-btn primary"
          ?disabled="${this.__fileActionsBusy}"
          @click="${this._useCroppedImage}"
        >
          ${this.t.useCroppedImage}
        </button>
      </hax-image-crop>
    </div>`;
  }
  _toggleImageInfo() {
    this.__infoOpen = !this.__infoOpen;
  }
  _openChoice(action) {
    this.__choice = this.__choice === action ? "" : action;
    if (this.__choice) {
      this.updateComplete.then(() => {
        const first = this.shadowRoot.querySelector(".choice-opts button");
        if (first) first.focus();
      });
    }
  }
  _closeChoice() {
    this.__choice = "";
  }
  _onChoiceKeydown(e) {
    if (e.key === "Escape") {
      e.stopPropagation();
      this._closeChoice();
    }
  }
  _runChoice(action, value) {
    this.__choice = "";
    this._onInlineFileAction({ detail: { action: action, value: value } });
  }
  /** Crop works on JPG, PNG and WebP: the formats a browser canvas writes */
  _canCrop(f) {
    return canCropMime(f && f.type);
  }
  _fileNameOf(f) {
    const raw = String((f && (f.source || f.fullUrl)) || "")
      .split("?")[0]
      .split("#")[0];
    return raw.split("/").pop() || "image";
  }
  _croppedName(name, mime) {
    return croppedFileName(name, mime);
  }
  _openCrop() {
    this.__choice = "";
    this.__savedName = "";
    this.__cropping = true;
  }
  _closeCrop() {
    this.__cropping = false;
  }
  async _downloadCrop() {
    const cropper = this.shadowRoot.querySelector("hax-image-crop");
    if (!cropper) return;
    try {
      await cropper.download();
    } catch (e) {
      cropper.error = e && e.message ? e.message : this.t.cropFailed;
    }
  }
  /**
   * Make the crop in the browser, upload it as a new file through the v1
   * createFile endpoint, and point this field at it. The original file is
   * left as it was (haxtheweb/issues#1149).
   */
  async _useCroppedImage() {
    const cropper = this.shadowRoot.querySelector("hax-image-crop");
    if (!cropper || this.__fileActionsBusy) return;
    this.__fileActionsBusy = true;
    this.__fileActionsError = "";
    try {
      let blob = null;
      try {
        blob = await cropper.toBlob();
      } catch (e) {
        cropper.error = e && e.message ? e.message : this.t.cropFailed;
        return;
      }
      const ready = await this._waitForSiteOp("@site/createFile");
      if (!ready) {
        cropper.error = this.t.fileOpsUnavailable;
        return;
      }
      const form = new FormData();
      form.append("upload", blob, cropper.croppedFileName);
      const nodeId = this._resolveUploadNodeId();
      if (nodeId) form.append("nodeId", nodeId);
      const folder = this._folderForUpload();
      if (folder) form.append("subfolder", folder);
      const d = await MicroFrontendRegistry.call(
        "@site/createFile",
        form,
        null,
        this,
      );
      const file = d && d.data && d.data.file ? d.data.file : null;
      if (!d || d.status !== 200 || !file || !file.url) {
        cropper.error =
          typeof globalThis.haxcmsApiMessage === "function"
            ? globalThis.haxcmsApiMessage(d, this.t.cropFailed)
            : this.t.cropFailed;
        return;
      }
      // the server may rename on a clash (name_1.jpg): use what it returns
      const urlField = this.shadowRoot.querySelector("#url");
      if (urlField) urlField.value = file.url;
      this.value = file.url;
      this._captureUploadedFileForRecs(d, { url: file.url });
      this.__savedName = file.name || this._fileNameOf({ source: file.url });
      this.__cropping = false;
    } catch {
      cropper.error = this.t.cropFailed;
    } finally {
      this.__fileActionsBusy = false;
    }
  }
  /** "Image · JPG", the site admin Files type label */
  _typeLabel(f) {
    const name = this._fileNameOf(f);
    const dot = name.lastIndexOf(".");
    let ext = dot > -1 ? name.substring(dot + 1) : "";
    if (!ext && f && f.type) ext = String(f.type).split("/").pop();
    ext = String(ext || "").toUpperCase();
    if (ext === "JPEG") ext = "JPG";
    return ext ? this.t.kindImage + " · " + ext : this.t.kindImage;
  }
  /** seconds or ms since the epoch (backends differ) to ms */
  _dateMs(v) {
    const n = typeof v === "number" ? v : parseInt(v, 10);
    if (!Number.isFinite(n) || n <= 0) return 0;
    return n < 1000000000000 ? n * 1000 : n;
  }
  /** relative time in the site admin Files wording */
  _fmtRelativeDate(v) {
    const ms = this._dateMs(v);
    if (!ms) return "—";
    const delta = Math.max(0, Math.floor((Date.now() - ms) / 1000));
    const unit = (n, one, many) => n + " " + (n === 1 ? one : many);
    const t = this.t;
    let time = "";
    if (delta < 5) return t.justNow;
    if (delta >= 2592000) {
      time = unit(Math.floor(delta / 2592000), t.month, t.months);
    } else if (delta >= 86400) {
      time = unit(Math.floor(delta / 86400), t.day, t.days);
    } else if (delta >= 3600) {
      const m = Math.floor((delta % 3600) / 60);
      time =
        unit(Math.floor(delta / 3600), t.hour, t.hours) +
        (m > 0 ? " " + unit(m, t.minute, t.minutes) : "");
    } else if (delta >= 60) {
      time =
        unit(Math.floor(delta / 60), t.minute, t.minutes) +
        " " +
        unit(delta % 60, t.second, t.seconds);
    } else {
      time = unit(delta, t.second, t.seconds);
    }
    return t.timeAgo.replace("{time}", () => time);
  }
  /**
   * Preserve SimpleFieldsUpload.updated (value-changed notify + delayed focus)
   * and hydrate stats + uuid from the current field value so the info panel
   * and actions appear for an already-set source, not only after a fresh
   * upload. Recompute recommendations when the value or opt-in flag changes.
   */
  updated(changedProperties) {
    if (super.updated) super.updated(changedProperties);
    if (!this.fileActions) return;
    let hydrate = false;
    changedProperties.forEach((oldValue, propName) => {
      if (propName === "value" || propName === "fileActions") hydrate = true;
    });
    if (hydrate) this._maybeHydrateFromValue();
  }
  /**
   * If the field has a value that we haven't yet hydrated from, resolve the
   * file record (uuid/size/mimetype/dateCreated) via @site/listFiles and read
   * pixel dimensions client-side. If the value is cleared, drop the cache.
   * Skips re-hydration when the value already matches the cached source
   * (e.g. a cache-busting ?t= query appended after an in-place op).
   */
  _maybeHydrateFromValue() {
    const v = typeof this.value === "string" ? this.value : "";
    const norm = this._normalizeSource(v);
    if (!v) {
      if (this.__lastUploadedFile) {
        this.__lastUploadedFile = null;
        this.__fileRecs = [];
      }
      return;
    }
    const cur = this.__lastUploadedFile
      ? this._normalizeSource(this.__lastUploadedFile.source)
      : "";
    if (norm === cur) {
      this._recomputeRecs();
      return;
    }
    this._hydrateFromFileValue(v);
  }
  async _hydrateFromFileValue(value) {
    const norm = this._normalizeSource(value);
    if (!norm) return;
    // For absolute same-origin URLs, drill to the files/... portion so the
    // record matching still aligns with the relative path the API returns.
    const filesPath = this._filesPathFromValue(norm);
    // The @site/listFiles `filename` filter matches against the file's
    // relativePath (no "files/" prefix) and entryName, so strip the prefix
    // for the filter or no results come back. Keep the prefixed `norm` for
    // matching the returned record's url/path (which DO carry "files/").
    const filenameFilter = filesPath.replace(/^files\//, "");
    // Only local site files (relative files/... paths or same-origin URLs
    // containing files/) can be operated on via @site/updateFileByUuid, so
    // only those warrant a listFiles UUID lookup. Remote URLs skip straight
    // to the client-side fallback (dims only, no uuid -> no actions).
    const isLocal = this._isLocalFileValue(norm);
    // Race guard: only the latest hydration call wins.
    const token = (this.__hydrateToken = (this.__hydrateToken || 0) + 1);
    const ready = isLocal
      ? await this._waitForSiteOp("@site/listFiles")
      : false;
    if (token !== this.__hydrateToken) return;
    if (
      ready &&
      MicroFrontendRegistry &&
      typeof MicroFrontendRegistry.call === "function"
    ) {
      try {
        const d = await MicroFrontendRegistry.call(
          "@site/listFiles",
          { filename: filenameFilter, "page.limit": 500 },
          null,
          this,
        );
        if (token !== this.__hydrateToken) return;
        if (d && d.status === 200 && d.data && Array.isArray(d.data.files)) {
          const rec = d.data.files.find(
            (r) =>
              r &&
              (r.url === filesPath ||
                r.path === filesPath ||
                r.url === norm ||
                r.path === norm ||
                r.url === value ||
                r.path === value),
          );
          if (rec) {
            this.__lastUploadedFile = {
              uuid: rec.uuid || "",
              width: 0,
              height: 0,
              size: rec.size || 0,
              type: rec.mimetype || "",
              dateCreated: rec.dateCreated || 0,
              source: rec.url || rec.path || norm,
              fullUrl: rec.fullUrl || "",
            };
            this._recomputeRecs();
            this._readDimsIntoCache(this.__lastUploadedFile, token);
            return;
          }
        }
      } catch {
        // intentionally empty
      }
    }
    // Fallback: client-side stats only (no uuid -> actions disabled with a
    // noFileUuid toast). Dims via Image(); size+mimetype via same-origin fetch.
    const mime = this._mimeFromUrl(norm);
    this.__lastUploadedFile = {
      uuid: "",
      width: 0,
      height: 0,
      size: 0,
      type: mime,
      dateCreated: 0,
      source: norm,
      fullUrl: value,
    };
    this._recomputeRecs();
    this._readDimsIntoCache(this.__lastUploadedFile, token);
    try {
      const resp = await fetch(value);
      if (token !== this.__hydrateToken) return;
      if (resp && resp.ok) {
        const blob = await resp.blob();
        if (token !== this.__hydrateToken) return;
        if (
          this.__lastUploadedFile &&
          this.__lastUploadedFile.source === norm
        ) {
          this.__lastUploadedFile.size = (blob && blob.size) || 0;
          if (!this.__lastUploadedFile.type && blob && blob.type) {
            this.__lastUploadedFile.type = blob.type;
          }
          this._recomputeRecs();
        }
      }
    } catch {
      // intentionally empty
    }
  }
  /**
   * Read pixel dimensions from the cached file's fullUrl (or source) and merge
   * them back if the hydration token is still current (no newer value won).
   */
  _readDimsIntoCache(f, token) {
    const url = (f && (f.fullUrl || f.source)) || "";
    if (!url) return;
    this._readImageDimsFromUrl(url).then((dims) => {
      if (
        token === this.__hydrateToken &&
        this.__lastUploadedFile &&
        this.__lastUploadedFile.source === f.source
      ) {
        this.__lastUploadedFile.width = dims.width;
        this.__lastUploadedFile.height = dims.height;
        this._recomputeRecs();
      }
    });
  }
  /**
   * Strip a cache-busting ?t=<ts> query so a post-op source still matches the
   * cached file's clean relative path.
   */
  _normalizeSource(v) {
    return String(v || "")
      .replace(/[?&]t=\d+/, "")
      .replace(/[?&]$/, "");
  }
  _mimeFromUrl(url) {
    const ext = String(url || "")
      .split("?")[0]
      .split(".")
      .pop()
      .toLowerCase();
    const map = {
      jpg: "image/jpeg",
      jpeg: "image/jpeg",
      png: "image/png",
      gif: "image/gif",
      webp: "image/webp",
      svg: "image/svg+xml",
    };
    return map[ext] || "";
  }
  /**
   * Extract the leading "files/..." portion of a value so an absolute
   * same-origin URL (e.g. https://host/sites/x/files/a.jpg) still resolves to
   * its file record via the relative-path listFiles filter. Returns the input
   * unchanged when no files/ segment is present.
   */
  _filesPathFromValue(v) {
    const s = String(v || "");
    const i = s.indexOf("files/");
    if (i === -1) return s;
    return s.substring(i);
  }
  /**
   * True when the value references a local site file: a relative path, or a
   * same-origin absolute URL containing a files/ segment. Remote (cross-origin)
   * URLs return false so we skip the listFiles UUID lookup for them.
   */
  _isLocalFileValue(v) {
    const s = String(v || "");
    if (!s) return false;
    if (s.indexOf("http://") !== 0 && s.indexOf("https://") !== 0) return true;
    if (s.indexOf("files/") === -1) return false;
    try {
      const u = new URL(s, globalThis.location.href);
      return u.origin === globalThis.location.origin;
    } catch {
      return false;
    }
  }
  /**
   * Capture an uploaded image's metadata from the v1 createFile response so
   * the inline UI can operate on it via @site/updateFileByUuid. Falls back to
   * a client-side Image() dimension read when the response omits width/height.
   */
  _captureUploadedFileForRecs(response, item) {
    const fileObj =
      response && response.data && response.data.file
        ? response.data.file
        : null;
    if (fileObj && this._isImageMime(fileObj.type)) {
      this.__lastUploadedFile = {
        uuid: fileObj.uuid || "",
        width: fileObj.width || 0,
        height: fileObj.height || 0,
        size: fileObj.size || 0,
        type: fileObj.type || "",
        dateCreated: fileObj.dateCreated || Math.floor(Date.now() / 1000),
        source: fileObj.url || (item && item.url) || "",
        fullUrl: fileObj.fullUrl || "",
      };
      const f = this.__lastUploadedFile;
      if ((!f.width || !f.height) && f.fullUrl) {
        this._readImageDimsFromUrl(f.fullUrl).then((dims) => {
          if (
            this.__lastUploadedFile &&
            this.__lastUploadedFile.source === f.source
          ) {
            this.__lastUploadedFile.width = dims.width;
            this.__lastUploadedFile.height = dims.height;
            this._recomputeRecs();
          }
        });
      }
    } else {
      this.__lastUploadedFile = null;
    }
    this._recomputeRecs();
  }
  /**
   * After a successful @site/updateFileByUuid op, refresh the cached uploaded
   * file metadata from the response record (new uuid / size / source) and
   * re-read pixel dimensions so recommendations recompute against the result.
   */
  _refreshUploadedFileFromResponse(d) {
    const fileRec = d && d.data ? d.data.file : null;
    if (!fileRec) return;
    const prev = this.__lastUploadedFile || {};
    const mime = fileRec.mimetype || fileRec.type || prev.type || "";
    this.__lastUploadedFile = {
      uuid: fileRec.uuid || prev.uuid || "",
      width: 0,
      height: 0,
      size: fileRec.size || 0,
      type: mime,
      dateCreated: fileRec.dateCreated || prev.dateCreated || 0,
      source: fileRec.url || fileRec.path || prev.source || "",
      fullUrl: fileRec.fullUrl || prev.fullUrl || "",
    };
    // Recompute immediately so the info panel's size + (!) flag update in
    // real time after a compress op (size drops below the threshold => flag
    // and compress chip disappear) without waiting on the dimension re-read.
    this._recomputeRecs();
    const f = this.__lastUploadedFile;
    if (f.fullUrl) {
      this._readImageDimsFromUrl(f.fullUrl).then((dims) => {
        if (
          this.__lastUploadedFile &&
          this.__lastUploadedFile.source === f.source
        ) {
          this.__lastUploadedFile.width = dims.width;
          this.__lastUploadedFile.height = dims.height;
          this._recomputeRecs();
        }
      });
    }
  }
  /**
   * Build the proactive recommendation list. Only compress / resize are
   * surfaced as recommendations; every action sits in the Image info buttons.
   */
  _recomputeRecs() {
    if (!this.fileActions) {
      this.__fileRecs = [];
      return;
    }
    const recs = [];
    const f = this.__lastUploadedFile;
    if (f && this._isImageMime(f.type)) {
      if (f.size && f.size > COMPRESS_RECOMMEND_SIZE) {
        recs.push({
          kind: "compress",
          level: "medium",
          message: this.t.recommendedCompress,
          label: this.t.compressLevel.replace(
            "{quality}",
            () => COMPRESS_PRESETS.medium.quality,
          ),
        });
      }
      if (f.width && f.height) {
        const longest = Math.max(f.width, f.height);
        if (longest > RESIZE_RECOMMEND_LONGEST_SIDE) {
          const key = this._closestScalePreset(longest);
          recs.push({
            kind: "scale",
            size: key,
            message: this.t.recommendedScale.replace(
              "{size}",
              () => SCALE_PRESETS[key].label,
            ),
            label: this.t.scaleTo.replace(
              "{size}",
              () => SCALE_PRESETS[key].label,
            ),
          });
        }
      }
    }
    this.__fileRecs = recs;
  }
  _isImageMime(mime) {
    return (
      typeof mime === "string" &&
      mime.indexOf("image/") === 0 &&
      mime !== "image/svg+xml"
    );
  }
  _closestScalePreset(longest) {
    const keys = ["xs", "sm", "md", "lg", "xl"];
    let chosen = "xl";
    for (let i = 0; i < keys.length; i++) {
      const w = SCALE_PRESETS[keys[i]].width;
      if (w <= longest) chosen = keys[i];
    }
    return chosen;
  }
  _readImageDimsFromUrl(url) {
    return new Promise((resolve) => {
      try {
        const img = new Image();
        img.onload = function () {
          resolve({
            width: img.naturalWidth || 0,
            height: img.naturalHeight || 0,
          });
        };
        img.onerror = function () {
          resolve({ width: 0, height: 0 });
        };
        img.src = url;
      } catch {
        resolve({ width: 0, height: 0 });
      }
    });
  }
  /**
   * Run a recommendation chip. Compress/scale go through @site/updateFileByUuid.
   */
  _runFileRec(rec) {
    if (this.__fileActionsBusy || !rec) return;
    const f = this.__lastUploadedFile;
    if (!f || !f.uuid) {
      HAXStore.toast(this.t.noFileUuid, 4000);
      return;
    }
    const params = { fileUuid: f.uuid };
    if (rec.kind === "compress") {
      params.operation = "compress";
      params.level = rec.level;
    } else if (rec.kind === "scale") {
      params.operation = "scale";
      params.size = rec.size;
    } else {
      return;
    }
    this._callFileOp(params, rec.label);
  }
  /**
   * Handle a transform/compress/scale/rotate choice from Image info's
   * buttons and choosers. Maps the {action, value} event to
   * the @site/updateFileByUuid params and runs the op on the uploaded file.
   */
  _onInlineFileAction(e) {
    if (this.__fileActionsBusy) return;
    const action = e && e.detail ? e.detail.action : "";
    const value =
      e && e.detail && typeof e.detail.value === "string" ? e.detail.value : "";
    if (!action) return;
    const f = this.__lastUploadedFile;
    if (!f || !f.uuid) {
      HAXStore.toast(this.t.noFileUuid, 4000);
      return;
    }
    const params = { fileUuid: f.uuid };
    if (action === "transform" || action === "rotate") {
      params.operation = value;
    } else if (action === "compress") {
      params.operation = "compress";
      params.level = value;
    } else if (action === "scale") {
      params.operation = "scale";
      params.size = value;
    } else {
      return;
    }
    this._callFileOp(params, action + ":" + value);
  }
  async _callFileOp(params, label) {
    this.__fileActionsBusy = true;
    this.__fileActionsError = "";
    try {
      const ready = await this._waitForSiteOp("@site/updateFileByUuid");
      if (
        !ready ||
        !MicroFrontendRegistry ||
        typeof MicroFrontendRegistry.call !== "function"
      ) {
        this.__fileActionsError = this.t.fileOpsUnavailable;
        HAXStore.toast(this.__fileActionsError, 4000);
        return;
      }
      const d = await MicroFrontendRegistry.call(
        "@site/updateFileByUuid",
        params,
        null,
        this,
      );
      const status = d && d.status ? d.status : 0;
      if (status !== 200) {
        // HAXcms registers a translator for backend messages (issues#3157)
        this.__fileActionsError =
          typeof globalThis.haxcmsApiMessage === "function"
            ? globalThis.haxcmsApiMessage(d, this.t.fileOpFailed)
            : d && typeof d.message === "string" && d.message
              ? d.message
              : d && d.data && d.data.message
                ? d.data.message
                : this.t.fileOpFailed;
        HAXStore.toast(this.__fileActionsError, 4000);
        return;
      }
      HAXStore.toast(label + " \u2014 " + this.t.done, 3000);
      // Refresh the cached file metadata from the op response so a subsequent
      // op uses the new uuid. In-place ops (compress / scale) change the file
      // size, which changes the deterministic uuid; without this the next op
      // would resolve a stale uuid and 404.
      this._refreshUploadedFileFromResponse(d);
      this._reloadSourceCacheBust();
    } catch {
      this.__fileActionsError = this.t.fileOpFailed;
      HAXStore.toast(this.__fileActionsError, 4000);
    } finally {
      this.__fileActionsBusy = false;
    }
  }
  /**
   * Poll until the @site/* operation is registered (the site API registry is
   * populated on site load). Avoids a hax-body -> haxcms-elements dependency
   * on the waitForHAXCMSSiteApiRegistryReady helper.
   */
  async _waitForSiteOp(operationName, timeoutMs = 5000) {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      if (
        MicroFrontendRegistry &&
        typeof MicroFrontendRegistry.has === "function" &&
        MicroFrontendRegistry.has(operationName)
      ) {
        return true;
      }
      await new Promise((r) => setTimeout(r, 60));
    }
    return false;
  }
  /**
   * After an in-place file op, force the live preview to re-render the
   * transformed image WITHOUT writing the cache-busting ?t= query into the
   * saved content.
   *
   * this.value is what the hax-tray persists into page content, so it must
   * stay clean (no ?t=). For in-place ops the clean path is unchanged, so
   * setting this.value is a no-op and no value-changed fires — the preview
   * would keep showing the stale HTTP-cached bytes. The browser's HTTP cache
   * for the clean URL can't be invalidated from JS, so the only way to force
   * a re-fetch is to change the URL.
   *
   * Solution: poke the <img> elements living in the active node's SHADOW DOM
   * directly with a cache-busted src (?t=<ts>) and leave it there (no revert).
   * Shadow DOM <img> srcs are NOT serialized into saved page content — HAX
   * serializes the light DOM, which carries the clean `source` property —
   * so ?t= never reaches saved content. When the op changed the path (e.g.
   * convert-jpg), setting this.value to the new clean path fires value-changed
   * and the element re-renders with the new URL (fresh, no cache issue), so no
   * poke is needed.
   */
  _reloadSourceCacheBust() {
    const urlField = this.shadowRoot.querySelector("#url");
    const f = this.__lastUploadedFile;
    let clean = f && f.source ? this._normalizeSource(f.source) : "";
    if (!clean) {
      let v = urlField ? urlField.value : "";
      if (!v && typeof this.value === "string") v = this.value;
      clean = this._normalizeSource(v);
    }
    if (!clean) return;
    const prevClean = this._normalizeSource(this.value || "");
    // Always keep this.value + #url clean so saved content never carries ?t=.
    if (urlField) urlField.value = clean;
    this.value = clean;
    // Path-changing ops (e.g. convert-jpg): the new clean path triggers a
    // value-changed → tray writes new source → element re-renders with the
    // new URL (fresh, no cache issue). No shadow-DOM poke needed.
    if (prevClean !== clean) return;
    // #3050: In-place ops (compress / scale / sepia / b&w / rotate): path
    // unchanged, so this.value doesn't change and no re-render fires. Refresh
    // EVERY place in the active page referencing this file — the active node's
    // shadow <img> AND any other element / raw <img> implementing the
    // mediaSourceUpdated haxHook — so the browser re-fetches the fresh bytes.
    // The cache-busting ?t= stays on the DOM img / shadow img only; light DOM
    // serialization reads the clean source property, so saved content is clean.
    if (HAXStore && typeof HAXStore.refreshMediaSource === "function") {
      HAXStore.refreshMediaSource(clean);
    }
  }
  /**
   * Format bytes for the Image Info panel (e.g. 312 KB, 1.4 MB).
   */
  _fmtBytes(bytes) {
    let v = typeof bytes === "number" && bytes > 0 ? bytes : 0;
    if (!v) return "\u2014";
    const u = ["B", "KB", "MB", "GB"];
    let i = 0;
    while (v >= 1024 && i < u.length - 1) {
      v /= 1024;
      i++;
    }
    return v.toFixed(v >= 10 || i === 0 ? 0 : 1) + " " + u[i];
  }
  /**
   * Format the dateCreated (seconds since epoch, matching the backend
   * FileRecord dateCreated) for the Image Info panel.
   */
  _fmtDate(seconds) {
    const ms = this._dateMs(seconds);
    if (!ms) return "\u2014";
    try {
      const d = new Date(ms);
      return d.toLocaleDateString() + " " + d.toLocaleTimeString();
    } catch {
      return "\u2014";
    }
  }
}

globalThis.customElements.define(HaxUploadField.tag, HaxUploadField);
export { HaxUploadField };
