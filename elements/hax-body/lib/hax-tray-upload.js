/**
 * Copyright 2020 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import "lit";
import { HAXStore } from "./hax-store.js";
import { HaxUploadField } from "./hax-upload-field.js";
import { autorun, toJS } from "mobx";

class HaxTrayUpload extends HaxUploadField {
  /**
   * Convention we use
   */
  static get tag() {
    return "hax-tray-upload";
  }
  static get properties() {
    return {
      ...super.properties,
      /**
       * Upload into the media library only: nothing is inserted into the
       * page, and the copy reports each finished file with a
       * hax-tray-upload-response event so a file list can refresh. Used by
       * the tray's Files view, where clicking a file is how it is inserted.
       */
      uploadOnly: { type: Boolean, reflect: true, attribute: "upload-only" },
    };
  }
  /**
   * HTMLElement
   */
  constructor() {
    super();
    this.uploadOnly = false;
    this.hideInput = true;
    // Enable screen recording for the tray upload
    this.noScreenRecord = false;
    this.__mediaBatchTotal = 0;
    this.__mediaBatch = [];
    this.__mediaBatchPlaceHolder = null;
    this.__mediaBatchTarget = null;
    this.__mediaBatchPlaylist = null;
    // #3066: image-batch state — only fire the auto-gallery path when the user
    // drops 2+ image files at once. A single replacement image should replace
    // the existing image in place, not be wrapped into a <image-gallery>.
    this.__imageBatchTotal = 0;
    this.__imageBatch = [];
    this.__imageBatchPlaceHolder = null;
    this.__imageBatchTarget = null;
    this.__imageBatchGallery = null;
    this.__winEvents = this.__winEvents || {};
    this.__winEvents = {
      ...this.__winEvents,
      "place-holder-file-drop": "_placeHolderFileDrop",
      "hax-file-upload": "_uploadFile",
    };
    autorun(() => {
      const _mobx_val_0 = toJS(HAXStore.editMode);
      Promise.resolve().then(() => {
        this._editModeChanged(_mobx_val_0);
      });
    });
  }
  connectedCallback() {
    // Drops and uploads aimed at the page are window events. Only one tray
    // upload may answer them, or each file is uploaded and inserted once
    // per copy, so an upload-only copy leaves them to the other one.
    if (this.uploadOnly || this.hasAttribute("upload-only")) {
      const events = { ...this.__winEvents };
      delete events["place-holder-file-drop"];
      delete events["hax-file-upload"];
      this.__winEvents = events;
    }
    super.connectedCallback();
  }
  firstUpdated(changedProperties) {
    if (super.firstUpdated) super.firstUpdated(changedProperties);
    const queue = this.shadowRoot.querySelector("#fileupload");
    if (queue) {
      queue.addEventListener("upload-queue", (e) => this._uploadQueued(e));
    }
  }
  willUpdate(changedProperties) {
    if (super.willUpdate) super.willUpdate(changedProperties);
    // Derive label from the i18n t object in willUpdate so it batches into
    // the current update cycle. Setting label in updated() scheduled a
    // redundant second update (Lit change-in-update warning).
    if (changedProperties.has("t")) {
      this.label = this.t.uploadMedia;
    }
  }
  _editModeChanged(editMode) {
    if (
      !editMode &&
      this.shadowRoot &&
      this.shadowRoot.querySelector("#fileupload")
    ) {
      this.shadowRoot.querySelector("#fileupload").files = [];
    }
  }
  /**
   * Respond to successful file upload, now inject url into url field and
   * do a gizmo guess from there!
   */
  async _fileUploadResponse(e) {
    super._fileUploadResponse(e);
    if (this.uploadOnly) {
      this._uploadOnlyResponse(e);
      return;
    }
    // if we don't have a URL we shouldn't do asset configuration
    // the super class if successful will have set the #url field to a parsed value
    if (e.detail.xhr.status === 200 && this.shadowRoot.querySelector("#url")) {
      // Handle image dropped on a media player for thumbnail assignment
      if (HAXStore.__mediaThumbnailTarget) {
        const file = e.detail.file;
        if (file && file.type && file.type.startsWith("image/")) {
          HAXStore.__mediaThumbnailTarget.thumbnailSrc =
            this.shadowRoot.querySelector("#url").value;
          HAXStore.__mediaThumbnailTarget = null;
          if (
            HAXStore.activePlaceHolder &&
            HAXStore.activePlaceHolder.parentNode
          ) {
            HAXStore.activePlaceHolder.remove();
          }
          HAXStore.activePlaceHolder = null;
          this.option = "fileupload";
          return;
        }
      }

      // a WebVTT file dropped on a media player becomes its captions
      if (HAXStore.__mediaCaptionTarget) {
        const file = e.detail.file;
        const player = HAXStore.__mediaCaptionTarget;
        HAXStore.__mediaCaptionTarget = null;
        if (HAXStore._isCaptionFile(file) && player.isConnected) {
          HAXStore._attachCaptionTrack(
            player,
            this.shadowRoot.querySelector("#url").value,
          );
          if (
            HAXStore.activePlaceHolder &&
            HAXStore.activePlaceHolder.parentNode
          ) {
            HAXStore.activePlaceHolder.remove();
          }
          HAXStore.activePlaceHolder = null;
          this.option = "fileupload";
          return;
        }
      }

      // Handle batch media uploads into a media-playlist
      if (this.__mediaBatchTotal > 0) {
        const file = e.detail.file;
        const isMedia =
          file &&
          ((file.type &&
            (file.type.startsWith("audio/") ||
              file.type.startsWith("video/"))) ||
            /\.(mp3|mp4|webm|ogg|wav|mov|mkv|avi|m4a|m4v)$/i.test(file.name));
        if (isMedia) {
          this.__mediaBatch.push({
            url: this.shadowRoot.querySelector("#url").value,
            name: file.name,
            type: file.type,
          });
          if (
            this.__mediaBatch.length >= this.__mediaBatchTotal &&
            this.__mediaBatchTarget &&
            this.__mediaBatchTarget.isConnected
          ) {
            // dropped on a lone player: ask (add below / make a playlist)
            HAXStore.activePlaceHolder = this.__mediaBatchPlaceHolder;
            HAXStore._offerMediaDropChoice(
              this.__mediaBatchTarget,
              this.__mediaBatch.map((item) => ({
                source: item.url,
                name: item.name,
                type: item.type,
              })),
            );
            this._resetMediaBatch();
            this.option = "fileupload";
            return;
          }
          if (
            this.__mediaBatch.length >= this.__mediaBatchTotal &&
            this.__mediaBatchPlaylist &&
            this.__mediaBatchPlaylist.isConnected
          ) {
            // dropped on a playlist: the files join it where the drop's
            // placeholder sits, rather than a playlist inside the playlist
            this._addBatchToPlaylist(
              this.__mediaBatchPlaylist,
              this.__mediaBatchPlaceHolder,
              this.__mediaBatch,
            );
            this._resetMediaBatch();
            this.option = "fileupload";
            return;
          }
          if (this.__mediaBatch.length >= this.__mediaBatchTotal) {
            const playlist =
              globalThis.document.createElement("media-playlist");
            this.__mediaBatch.forEach((item) => {
              const isAudio =
                (item.type && item.type.startsWith("audio/")) ||
                /\.(mp3|ogg|wav|m4a|flac|aac)$/i.test(item.name);
              const media = globalThis.document.createElement(
                isAudio ? "audio-player" : "video-player",
              );
              media.source = item.url;
              media.mediaTitle = item.name;
              playlist.appendChild(media);
            });
            if (HAXStore.activeHaxBody && this.__mediaBatchPlaceHolder) {
              HAXStore.activeHaxBody.haxReplaceNode(
                this.__mediaBatchPlaceHolder,
                playlist,
              );
            }
            HAXStore.activePlaceHolder = null;
            HAXStore.activeNode = playlist;
            globalThis.dispatchEvent(
              new CustomEvent("hax-drop-focus-event", {
                bubbles: true,
                cancelable: true,
                composed: true,
                detail: playlist,
              }),
            );
            this._resetMediaBatch();
            this.option = "fileupload";
            return;
          }
          this.option = "fileupload";
          return;
        }
      }

      // Batch image uploads: 2+ image files dropped together. Dropped onto
      // an existing image they are asked about (add below / gallery);
      // otherwise they become one <image-gallery>. A single image goes
      // through insertLogicFromValues.
      if (this.__imageBatchTotal > 0) {
        const file = e.detail.file;
        const isImage =
          file &&
          ((file.type && file.type.startsWith("image/")) ||
            /\.(jpe?g|png|gif|webp|bmp|avif)$/i.test(file.name));
        if (isImage) {
          this.__imageBatch.push({
            url: this.shadowRoot.querySelector("#url").value,
            name: file.name,
            type: file.type,
            key: this._batchKey(file),
          });
          // uploads finish in any order: the gallery keeps the order the
          // files were dropped in (haxtheweb/issues#3542 D4)
          if (this.__imageBatch.length >= this.__imageBatchTotal) {
            this._orderImageBatch();
          }
          if (
            this.__imageBatch.length >= this.__imageBatchTotal &&
            this.__imageBatchTarget &&
            this.__imageBatchTarget.isConnected
          ) {
            HAXStore.activePlaceHolder = this.__imageBatchPlaceHolder;
            HAXStore._offerImageDropChoice(
              this.__imageBatchTarget,
              this.__imageBatch.map((item) => ({
                source: item.url,
                name: item.name,
              })),
            );
            this.__imageBatchTotal = 0;
            this.__imageBatch = [];
            this.__imageBatchPlaceHolder = null;
            this.__imageBatchTarget = null;
            this.__imageBatchGallery = null;
            this.option = "fileupload";
            return;
          }
          if (
            this.__imageBatch.length >= this.__imageBatchTotal &&
            this.__imageBatchGallery &&
            this.__imageBatchGallery.isConnected
          ) {
            // dropped on a gallery: the images join it where the drop's
            // placeholder sits, rather than a gallery inside the gallery
            // (which the outer gallery never shows)
            this._addBatchToGallery(
              this.__imageBatchGallery,
              this.__imageBatchPlaceHolder,
              this.__imageBatch,
            );
            this.__imageBatchTotal = 0;
            this.__imageBatch = [];
            this.__imageBatchPlaceHolder = null;
            this.__imageBatchTarget = null;
            this.__imageBatchGallery = null;
            this.option = "fileupload";
            return;
          }
          if (this.__imageBatch.length >= this.__imageBatchTotal) {
            const gallery = globalThis.document.createElement("image-gallery");
            // Clone properties from any pre-existing media-image already inside
            // the page so the new gallery is visually consistent with the page
            // being authored.
            let templateImage = null;
            if (
              this.__imageBatchPlaceHolder &&
              this.__imageBatchPlaceHolder.parentNode
            ) {
              templateImage = this.__imageBatchPlaceHolder.parentNode
                .querySelector
                ? this.__imageBatchPlaceHolder.parentNode.querySelector(
                    "media-image",
                  )
                : null;
            }
            this.__imageBatch.forEach((item) => {
              const img = globalThis.document.createElement("media-image");
              img.source = item.url;
              img.alt = "";
              if (templateImage) {
                ["card", "box", "round", "size", "offset"].forEach((prop) => {
                  if (
                    templateImage[prop] !== undefined &&
                    templateImage[prop] !== null
                  ) {
                    img[prop] = templateImage[prop];
                  }
                });
              }
              gallery.appendChild(img);
            });
            if (HAXStore.activeHaxBody && this.__imageBatchPlaceHolder) {
              HAXStore.activeHaxBody.haxReplaceNode(
                this.__imageBatchPlaceHolder,
                gallery,
              );
            }
            HAXStore.activePlaceHolder = null;
            HAXStore.activeNode = gallery;
            globalThis.dispatchEvent(
              new CustomEvent("hax-drop-focus-event", {
                bubbles: true,
                cancelable: true,
                composed: true,
                detail: gallery,
              }),
            );
            HAXStore.toast(this.t.imageGalleryCreated);
            this.__imageBatchTotal = 0;
            this.__imageBatch = [];
            this.__imageBatchPlaceHolder = null;
            this.__imageBatchTarget = null;
            this.__imageBatchGallery = null;
            this.option = "fileupload";
            return;
          }
          this.option = "fileupload";
          return;
        }
      }

      // Handle image-gallery uploading placeholder: fill in the source instead of
      // creating a new element, which lets the gallery animate the image in.
      if (
        HAXStore.activePlaceHolder &&
        HAXStore.activePlaceHolder.tagName === "MEDIA-IMAGE" &&
        HAXStore.activePlaceHolder.hasAttribute("uploading")
      ) {
        const file = e.detail.file;
        if (file && file.type && file.type.startsWith("image/")) {
          HAXStore.activePlaceHolder.source =
            this.shadowRoot.querySelector("#url").value;
          HAXStore.activePlaceHolder.removeAttribute("uploading");
          // Trigger the gallery new-image animation so the uploaded image fades in
          const gallery = HAXStore.activePlaceHolder.closest
            ? HAXStore.activePlaceHolder.closest("image-gallery")
            : null;
          if (gallery) {
            gallery._newImageElement = HAXStore.activePlaceHolder;
            setTimeout(() => {
              gallery._newImageElement = null;
            }, 600);
          }
          HAXStore.activePlaceHolder = null;
          this.option = "fileupload";
          return;
        }
      }

      // Handle media-playlist uploading placeholder: fill in source / swap tag type
      if (
        HAXStore.activePlaceHolder &&
        (HAXStore.activePlaceHolder.tagName === "VIDEO-PLAYER" ||
          HAXStore.activePlaceHolder.tagName === "AUDIO-PLAYER") &&
        HAXStore.activePlaceHolder.hasAttribute("uploading")
      ) {
        const file = e.detail.file;
        const isAudio =
          (file.type && file.type.startsWith("audio/")) ||
          /\.(mp3|ogg|wav|m4a|flac|aac)$/i.test(file.name);
        const isVideo =
          (file.type && file.type.startsWith("video/")) ||
          /\.(mp4|webm|ogg|mov|mkv|avi|m4v)$/i.test(file.name);
        if (isAudio || isVideo) {
          const url = this.shadowRoot.querySelector("#url").value;
          const placeholder = HAXStore.activePlaceHolder;
          const expectedTag = isAudio ? "AUDIO-PLAYER" : "VIDEO-PLAYER";
          if (placeholder.tagName === expectedTag) {
            placeholder.source = url;
            placeholder.mediaTitle = file.name;
            placeholder.removeAttribute("uploading");
          } else {
            // Tag mismatch: replace placeholder with correct media type
            const media = globalThis.document.createElement(
              isAudio ? "audio-player" : "video-player",
            );
            media.source = url;
            media.mediaTitle = file.name;
            if (placeholder.parentNode) {
              placeholder.parentNode.insertBefore(media, placeholder);
              placeholder.remove();
            }
          }
          HAXStore.activePlaceHolder = null;
          this.option = "fileupload";
          return;
        }
      }

      // Generic post-upload hook: let the candidate gizmo for this file
      // type run a processFileUpload haxHook to transform the uploaded file
      // (e.g. slide-deck converting a .pptx into a deck.json manifest) before
      // insertLogicFromValues resolves the element to insert. The platform
      // stays type-agnostic; an element opts in by implementing the hook. On
      // failure or no hook, #url keeps the raw path and the file is inserted
      // normally.
      await HAXStore.applyFileUploadTransform(e, this);
      this.newAssetConfigure(e.detail.file || null);
      // ensures that if we have selfie / audio it closes those widgets
      this.option = "fileupload";
    } else if (e.detail.xhr.status !== 403) {
      this._uploadFailed(e);
    }
  }
  /**
   * A drop, paste or Merlin upload runs with the tray's file list hidden,
   * so a refused upload has to say so where the user is looking, and
   * take back the empty block that was waiting for the file.
   */
  _uploadFailed(e) {
    this._toastUploadFailed(e);
    const placeholder = HAXStore.activePlaceHolder;
    if (
      placeholder &&
      placeholder.parentNode &&
      (placeholder.hasAttribute("uploading") ||
        (placeholder.tagName === "P" &&
          placeholder.textContent.trim() === "" &&
          placeholder.children.length === 0))
    ) {
      placeholder.remove();
    }
    HAXStore.activePlaceHolder = null;
    HAXStore.activePlaceHolderOperationType = null;
    HAXStore.activePlaceHolderCallback = null;
    this.__mediaBatchTotal = 0;
    this.__mediaBatch = [];
    this.__imageBatchTotal = 0;
    this.__imageBatch = [];
    this.__imageBatchTarget = null;
    this.__imageBatchGallery = null;
    this.__mediaBatchTarget = null;
    this.__mediaBatchPlaylist = null;
    HAXStore.__mediaDropTarget = null;
    this.option = "fileupload";
  }
  /**
   * Clear a finished (or abandoned) audio/video batch
   */
  _resetMediaBatch() {
    this.__mediaBatchTotal = 0;
    this.__mediaBatch = [];
    this.__mediaBatchPlaceHolder = null;
    this.__mediaBatchTarget = null;
    this.__mediaBatchPlaylist = null;
    HAXStore.__mediaDropTarget = null;
  }
  /**
   * What tells one dropped file from another: name and size (an upload
   * item may wrap the File it came from)
   * @param {File|Object} file
   * @returns {string}
   */
  _batchKey(file) {
    if (!file) {
      return "";
    }
    const inner = file._file || file;
    const size =
      typeof inner.size === "number"
        ? inner.size
        : typeof file.size === "number"
          ? file.size
          : "";
    return `${inner.name || file.name || ""}|${size}`;
  }
  /** put the uploaded batch back in the order its files were dropped in */
  _orderImageBatch() {
    const order = Array.isArray(this.__imageBatchOrder)
      ? this.__imageBatchOrder
      : [];
    const used = new Set();
    const rank = (item) => {
      // the same name and size twice: each takes the next free place
      for (let i = 0; i < order.length; i++) {
        if (order[i] === item.key && !used.has(i)) {
          used.add(i);
          return i;
        }
      }
      return order.length;
    };
    this.__imageBatch = this.__imageBatch
      .map((item, at) => ({ item, at, rank: rank(item) }))
      .sort((a, b) => a.rank - b.rank || a.at - b.at)
      .map((entry) => entry.item);
  }
  /**
   * Several images dropped on an image-gallery: fill the drop's uploading
   * placeholder with the first and put the rest right after it, styled like
   * the gallery's other images, then let the gallery animate the last in.
   */
  _addBatchToGallery(gallery, placeHolder, batch) {
    const existing = Array.from(gallery.children).find(
      (el) =>
        el.tagName === "MEDIA-IMAGE" &&
        el !== placeHolder &&
        !el.hasAttribute("uploading"),
    );
    const inGallery =
      placeHolder &&
      placeHolder.parentNode === gallery &&
      placeHolder.tagName === "MEDIA-IMAGE";
    let after = inGallery ? placeHolder : null;
    let last = null;
    batch.forEach((item, i) => {
      let img;
      if (i === 0 && inGallery) {
        img = placeHolder;
        img.removeAttribute("uploading");
      } else {
        img = globalThis.document.createElement("media-image");
        if (after) {
          gallery.insertBefore(img, after.nextSibling);
        } else {
          gallery.appendChild(img);
        }
      }
      img.source = item.url;
      img.alt = "";
      if (existing) {
        ["card", "box", "round", "size", "offset"].forEach((prop) => {
          if (existing[prop] !== undefined && existing[prop] !== null) {
            img[prop] = existing[prop];
          }
        });
      }
      after = img;
      last = img;
    });
    // a placeholder that was not in the gallery (a stray empty block) goes
    if (placeHolder && !inGallery && placeHolder.parentNode) {
      placeHolder.remove();
    }
    if (last) {
      gallery._newImageElement = last;
      setTimeout(() => {
        gallery._newImageElement = null;
      }, 600);
    }
    if (typeof gallery._updateImages === "function") {
      gallery._updateImages();
    }
    HAXStore.activePlaceHolder = null;
    HAXStore.activeNode = gallery;
    HAXStore.toast(
      HAXStore.t.imagesAddedToGallery.replace("{count}", () => batch.length),
    );
  }
  /**
   * Several audio/video files dropped on a media-playlist: the drop's
   * uploading placeholder becomes the first and the rest follow it.
   */
  _addBatchToPlaylist(playlist, placeHolder, batch) {
    const inPlaylist =
      placeHolder && placeHolder.parentNode === playlist ? placeHolder : null;
    let after = inPlaylist;
    batch.forEach((item) => {
      const media = HAXStore._mediaPlayerFor({
        source: item.url,
        name: item.name,
        type: item.type,
      });
      if (after) {
        playlist.insertBefore(media, after.nextSibling);
      } else {
        playlist.appendChild(media);
      }
      after = media;
    });
    if (placeHolder && placeHolder.parentNode) {
      placeHolder.remove();
    }
    HAXStore.activePlaceHolder = null;
    HAXStore.activeNode = playlist;
    HAXStore.toast(
      HAXStore.t.mediaAddedToPlaylistMany.replace(
        "{count}",
        () => batch.length,
      ),
    );
  }
  /**
   * An upload-only copy puts files in the library and never touches the
   * page: no insert, no placeholder, so a refused file is only reported.
   * Every finished file (a refusal too) is announced so the list showing
   * the library can catch up. A 403 is not finished: the base class
   * refreshes the token and sends the file again.
   */
  _uploadOnlyResponse(e) {
    const xhr = e.detail.xhr;
    if (!xhr || xhr.status === 403) return;
    const ok = xhr.status === 200;
    if (!ok) this._toastUploadFailed(e);
    this.option = "fileupload";
    this.dispatchEvent(
      new CustomEvent("hax-tray-upload-response", {
        bubbles: true,
        composed: true,
        cancelable: false,
        detail: { file: e.detail.file, ok },
      }),
    );
  }
  /** Say which file failed and why, where the user is looking */
  _toastUploadFailed(e) {
    HAXStore.toast(this._uploadFailedMessage(e), 6000);
  }

  _canUpload() {
    return !this.__allowUpload;
  }

  /**
   * Configure asset after upload or URL passed in.
   * @param {File} file the uploaded file, so a file that several blocks fit
   *   asks what it should become (hax-file-drop-choice)
   */
  newAssetConfigure(file = null) {
    let values = {
      source: this.shadowRoot.querySelector("#url").value,
      title: this.shadowRoot.querySelector("#url").value,
    };
    HAXStore.insertLogicFromValues(values, this, false, false, file);
  }
  /**
   * Files that go up together become one block where that makes sense, the
   * same for a page drop and for this field: 2+ audio/video files a
   * media-playlist, 2+ images (not svg) an image-gallery, filled in at
   * placeholder once the last of them lands. Anything else is inserted
   * file by file.
   */
  _startBatches(files, placeholder) {
    const mediaFiles = files.filter((f) => {
      const type = f.type || "";
      const name = f.name || "";
      return (
        type.startsWith("audio/") ||
        type.startsWith("video/") ||
        /\.(mp3|mp4|webm|ogg|wav|mov|mkv|avi|m4a|m4v)$/i.test(name)
      );
    });
    if (mediaFiles.length >= 2) {
      this.__mediaBatchTotal = mediaFiles.length;
      this.__mediaBatch = [];
      this.__mediaBatchPlaceHolder = placeholder;
      // a page drop on a playlist joins it; one on a lone player asks
      this.__mediaBatchPlaylist =
        placeholder && placeholder.parentNode
          ? HAXStore._nearestContainerTag(
              placeholder.parentNode,
              "media-playlist",
            )
          : null;
      const dropTarget = placeholder ? HAXStore.__mediaDropTarget : null;
      this.__mediaBatchTarget =
        !this.__mediaBatchPlaylist &&
        dropTarget &&
        HAXStore._isLonePlayer(dropTarget)
          ? dropTarget
          : null;
    } else {
      this.__mediaBatchTotal = 0;
      this.__mediaBatch = [];
      this.__mediaBatchPlaceHolder = null;
      this.__mediaBatchPlaylist = null;
      this.__mediaBatchTarget = null;
    }
    // a single image dropped on an image is asked about in
    // HAXStore.insertLogicFromValues; no auto-gallery is created.
    const imageFiles = files.filter((f) => {
      const type = f.type || "";
      const name = f.name || "";
      // exclude svg so vector illustrations don't accidentally batch into
      // a raster gallery.
      return (
        (type.startsWith("image/") && type !== "image/svg+xml") ||
        /\.(jpe?g|png|gif|webp|bmp|avif)$/i.test(name)
      );
    });
    if (imageFiles.length >= 2) {
      this.__imageBatchTotal = imageFiles.length;
      this.__imageBatch = [];
      this.__imageBatchOrder = imageFiles.map((f) => this._batchKey(f));
      this.__imageBatchPlaceHolder = placeholder;
      // a page drop on a gallery (its uploading placeholder sits inside
      // it): the images join that gallery
      this.__imageBatchGallery =
        placeholder && placeholder.parentNode
          ? HAXStore._nearestContainerTag(
              placeholder.parentNode,
              "image-gallery",
            )
          : null;
      // a page drop onto an existing image (not one inside a gallery, which
      // takes the files itself): ask what to do once they are uploaded
      const dropTarget = placeholder ? HAXStore.activeNode : null;
      this.__imageBatchTarget =
        dropTarget &&
        dropTarget.tagName !== "PLACE-HOLDER" &&
        HAXStore._isImageElement(dropTarget) &&
        !(dropTarget.closest && dropTarget.closest("image-gallery"))
          ? dropTarget
          : null;
    } else {
      this.__imageBatchTotal = 0;
      this.__imageBatch = [];
      this.__imageBatchPlaceHolder = null;
      this.__imageBatchTarget = null;
      this.__imageBatchGallery = null;
    }
  }
  /**
   * This field's own queue (browse or a drop on the field) is about to
   * upload. Several images or several media files picked together are
   * added to the page as one block, the way a page drop adds them; a page
   * drop has already set its batch up, and the field re-runs its queue
   * while files go up, so a batch in progress is left alone. An
   * upload-only copy never inserts, so it has nothing to batch.
   */
  _uploadQueued(e) {
    if (this.uploadOnly) return;
    if (this.__imageBatchTotal > 0 || this.__mediaBatchTotal > 0) return;
    const files = (e.detail && e.detail.files) || [];
    if (files.length < 2 || !HAXStore.activeHaxBody) return;
    this._startBatches(files, null);
    if (this.__imageBatchTotal > 0 || this.__mediaBatchTotal > 0) {
      // the batch fills in an empty block below the active one
      // (one each when the pick holds both images and media)
      const body = HAXStore.activeHaxBody;
      let placeholder =
        HAXStore.activePlaceHolder || body.haxInsert("p", "", {});
      if (this.__imageBatchTotal > 0) {
        this.__imageBatchPlaceHolder = placeholder;
        placeholder = null;
      }
      if (this.__mediaBatchTotal > 0) {
        this.__mediaBatchPlaceHolder =
          placeholder || body.haxInsert("p", "", {});
      }
    }
  }
  /**
   * A file event was detected from a drag and drop in the interface, most likely
   * from a place-holder tag
   */
  _placeHolderFileDrop(e) {
    // reference the active place holder element since place holders are
    // the only things possible for seeing these
    HAXStore.activePlaceHolder = e.detail.placeHolderElement;
    // a dropped file is told by its own type, not an earlier upload's
    HAXStore.activePlaceHolderOperationType = null;
    // nor sent on with an earlier upload's go-ahead: where each file goes is
    // decided again
    this.__allowUpload = false;
    this._startBatches(
      Array.from(e.detail.dataTransfer.files || []),
      HAXStore.activePlaceHolder,
    );
    // ! I can't believe this actually works. This takes the event
    // ! that was a drop event else where on the page and then repoints
    // ! it to simulate the drop event using the same event structure that
    // ! would have happened if they had used this element in the first place
    this.shadowRoot.querySelector("#fileupload").handleDrop(e.detail);
  }
  /**
   * A file event was detected from a drag and drop in the interface, most likely
   * from a place-holder tag
   */
  _uploadFile(e) {
    // reference the active place holder element since place holders are
    // the only things possible for seeing these
    HAXStore.activePlaceHolder = e.detail.placeHolderElement;
    HAXStore.activePlaceHolderOperationType = e.detail.operationType;
    // store the callback if provided
    HAXStore.activePlaceHolderCallback = e.detail.callback;
    // ! I can't believe this actually works. This takes the event
    // ! that was a drop event else where on the page and then repoints
    // ! it to simulate the drop event using the same event structure that
    // ! would have happened if they had used this element in the first place
    this.shadowRoot.querySelector("#fileupload").addFile(e.detail.file);
    this.shadowRoot.querySelector("#fileupload").uploadFiles();
  }
}

globalThis.customElements.define(HaxTrayUpload.tag, HaxTrayUpload);
export { HaxTrayUpload };
