/**
 * Copyright 2018 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { LitElement, html } from "lit";
import { SimpleTourManager } from "@haxtheweb/simple-popover/lib/simple-tour.js";
import {
  HaxSchematizer,
  HaxElementizer,
} from "@haxtheweb/hax-body-behaviors/lib/HAXFields.js";
import {
  KeyboardShortcutManagerInstance,
  winEventsElement,
  stripMSWord,
  removeBadJSEventAttributes,
  nodeToHaxElement,
  haxElementToNode,
  validURL,
  camelToDash,
  htmlEntities,
  localStorageGet,
  localStorageSet,
  detectMarkdown,
  markdownToHTML,
  normalizeClipboardHTML,
  normalizeTypography,
  sanitizeHTMLForImport,
  sanitizeHTMLString,
} from "@haxtheweb/utils/utils.js";
import {
  isSameOriginUploadedMarkup,
  iframeSandboxForSource,
  urlHostMatches,
  sanitizeURLValue,
} from "@haxtheweb/utils/lib/url.js";
import {
  replaceLazyRun,
  stripInlineStyleAttributes,
} from "@haxtheweb/utils/lib/safe-html.js";
import {
  observable,
  makeObservable,
  computed,
  configure,
  autorun,
  toJS,
} from "mobx";
configure({ enforceActions: false }); // strict mode off
import { HAXElement } from "@haxtheweb/hax-body-behaviors/hax-body-behaviors.js";
import {
  I18NMixin,
  I18NManagerStore,
} from "@haxtheweb/i18n-manager/lib/I18NMixin.js";
import { enableServices } from "@haxtheweb/micro-frontend-registry/lib/microServices.js";
import { MicroFrontendRegistry } from "@haxtheweb/micro-frontend-registry/micro-frontend-registry.js";
import { SuperDaemonInstance } from "@haxtheweb/super-daemon/super-daemon.js";
import { defineCommunityOptions } from "./hax-community.js";
import "@haxtheweb/media-behaviors/media-behaviors.js";
import "@haxtheweb/editable-table/editable-table.js";
import "@haxtheweb/iframe-loader/iframe-loader.js";
import "@haxtheweb/hax-iconset/lib/hax-iconset-manifest.js";
import { UserScaffoldInstance } from "@haxtheweb/user-scaffold/user-scaffold.js";
import {
  readPreference,
  readPreferenceEntry,
  writePreferenceEntry,
} from "@haxtheweb/utils/lib/user-preferences.js";
import { eraDemoSchema } from "@haxtheweb/d-d-d/lib/demo-media/era-demo-media.js";
/** what a dropped file of one type becomes, by extension (My Settings) */
const FILE_DROP_CHOICE_KEY = "hax-file-drop-choice.remembered";
/** file types with their own HAX file icon (hax:file-<ext>) */
const FILE_DROP_ICONS = [
  "csv",
  "doc",
  "docx",
  "gif",
  "html",
  "jpg",
  "pdf",
  "png",
  "ppt",
  "rtf",
  "xls",
];
import "./hax-app.js";

/**
 * @element hax-store
 */

/**
 * The text "null" in an attribute is how an unset property reflects, so it is
 * not saved. A page's title is the exception: "null" there is what the
 * author typed, and dropping it renamed the page on the next save.
 */
function isNullText(tag, attribute, value) {
  if (value !== "null") {
    return false;
  }
  return !(tag === "page-break" && attribute === "title");
}

// what each tag's properties are on a brand new element, kept per tag
const PRISTINE_PROPERTY_DEFAULTS = new Map();
/**
 * The values a tag's properties have on a brand new element, before anyone
 * has set anything.
 * @param {string} tag custom element tag name
 * @returns {object|null} null when the tag is not defined or can't be made
 */
export function haxPristinePropertyDefaults(tag) {
  if (PRISTINE_PROPERTY_DEFAULTS.has(tag)) {
    return PRISTINE_PROPERTY_DEFAULTS.get(tag);
  }
  let defaults = null;
  const ctor = globalThis.customElements.get(tag);
  if (ctor && ctor.properties) {
    try {
      // made but never put in the page, so only its constructor has run
      const fresh = globalThis.document.createElement(tag);
      defaults = {};
      for (const name in ctor.properties) {
        defaults[name] = fresh[name];
      }
    } catch {
      defaults = null;
    }
  }
  PRISTINE_PROPERTY_DEFAULTS.set(tag, defaults);
  return defaults;
}
/**
 * Whether a property still holds the value a brand new element has, on a
 * block whose markup never set it. Saving it would add an attribute the
 * author didn't write, so a block nobody touched would change on save.
 * A property that is written to the tag by the element itself (reflect) is
 * not covered: its attribute is already on the block and saves as before.
 * @param {HTMLElement} node the block being saved
 * @param {string} tag its tag name
 * @param {string} prop property name
 * @param {string} attr the attribute it would save as
 * @param {*} value the property's value now
 * @returns {boolean}
 */
export function haxIsUnsetDefault(node, tag, prop, attr, value) {
  if (!node || typeof node.hasAttribute !== "function") {
    return false;
  }
  if (node.hasAttribute(attr)) {
    return false;
  }
  const defaults = haxPristinePropertyDefaults(tag);
  if (!defaults || !Object.prototype.hasOwnProperty.call(defaults, prop)) {
    return false;
  }
  const initial = defaults[prop];
  if (initial === undefined || initial === null) {
    return false;
  }
  if (initial === value) {
    return true;
  }
  if (typeof initial === "object" && value && typeof value === "object") {
    try {
      return JSON.stringify(initial) === JSON.stringify(value);
    } catch {
      return false;
    }
  }
  return false;
}
/**
 * The text editor names the block being edited (it is a textbox) and marks
 * that name with data-rte-editing-name; the name only exists while editing,
 * so it is removed before content is saved. An author's own aria-label has
 * no marker and is kept.
 *
 * @param {Node} node
 */
function stripEditingName(node) {
  if (node && node.hasAttribute && node.hasAttribute("data-rte-editing-name")) {
    node.removeAttribute("aria-label");
    node.removeAttribute("data-rte-editing-name");
  }
}

/**
 * Whether a locale entry names a field that is not in the group it was
 * written for
 */
function isMovedSetting(entry, fields) {
  const key = ["property", "attribute", "slot"].find(
    (k) => entry && typeof entry[k] === "string",
  );
  return (
    !!key && !(fields || []).some((field) => field && field[key] === entry[key])
  );
}
class HaxStore extends I18NMixin(winEventsElement(HAXElement(LitElement))) {
  /**
   * test a hook's existence in a target
   */
  testHook(el, op) {
    // support for primitives
    if (
      el &&
      el.tagName &&
      this.HTMLPrimativeTest(el) &&
      this.primativeHooks[el.tagName.toLowerCase()] &&
      this.primativeHooks[el.tagName.toLowerCase()][op]
    ) {
      return true;
    }
    return el && typeof el.haxHooks === "function" && el.haxHooks()[op];
  }
  /**
   * run a hook in a target if it exists
   */
  async runHook(el, op, data = []) {
    if (this.testHook(el, op)) {
      //console.warn('running hook: ' + op);
      if (this.HTMLPrimativeTest(el)) {
        return await this.primativeHooks[el.tagName.toLowerCase()][op](...data);
      }
      return await el[el.haxHooks()[op]](...data);
    }
    return false;
  }
  /**
   * #3050: Strip fragment / query / cache-bust suffixes from a media path so
   * a post-op source still aligns with the clean path persisted in content.
   */
  _cleanMediaPath(path) {
    return String(path || "")
      .split("#")[0]
      .split("?")[0];
  }
  /**
   * #3050: True when an element's current image src references `cleanPath`.
   * Matches on the full clean path OR the basename so both relative
   * (files/foo.jpg) and absolute same-origin URLs resolve to the same file.
   */
  _mediaSrcMatches(src, cleanPath) {
    const s = this._cleanMediaPath(src);
    if (!s || !cleanPath) return false;
    if (s === cleanPath) return true;
    if (s.indexOf(cleanPath) !== -1 || cleanPath.indexOf(s) !== -1) return true;
    const sBase = s.split("/").pop();
    const pBase = cleanPath.split("/").pop();
    if (sBase && pBase && sBase === pBase) return true;
    return false;
  }
  /**
   * #3050: Cache-bust every <img> in a shadow/light tree whose src references
   * `cleanPath`, piercing nested shadow roots. The ?t=<ts> lives only on the
   * DOM img attribute, never on serialized source properties, so saved content
   * stays clean. Reused by refreshMediaSource and by element haxHooks that
   * need to refresh their own internal <img>s.
   */
  _pokeMatchingImgs(root, cleanPath) {
    if (!root || typeof root.querySelectorAll !== "function" || !cleanPath) {
      return;
    }
    const ts = Date.now();
    const imgs = root.querySelectorAll("img");
    for (let i = 0; i < imgs.length; i++) {
      const cur = imgs[i].getAttribute("src") || imgs[i].src || "";
      const base = String(cur).split("?")[0];
      if (this._mediaSrcMatches(base, cleanPath)) {
        imgs[i].src = base + (base.indexOf("?") === -1 ? "?" : "&") + "t=" + ts;
      }
    }
    const all = root.querySelectorAll("*");
    for (let i = 0; i < all.length; i++) {
      if (all[i] && all[i].shadowRoot) {
        this._pokeMatchingImgs(all[i].shadowRoot, cleanPath);
      }
    }
  }
  /**
   * #3050: After a file op (rotate / compress / scale / transform / replace)
   * on `path`, refresh every place in the active page currently displaying
   * that file so the transformed bytes show live without a page reload.
   *
   * - Raw <img> in the page whose src references `path` are cache-busted in
   *   place.
   * - Custom elements implementing the `mediaSourceUpdated` haxHook are handed
   *   `(path, this)` and own their element-specific refresh (poke an internal
   *   shadow <img> via store._pokeMatchingImgs, recompute a background-image,
   *   etc.) without polluting persisted properties.
   * - Custom elements WITHOUT the hook but with a shadow root are walked for
   *   raw <img> matches so legacy/internal images still refresh.
   *
   * Authored content is light-DOM children of <hax-body> slotted into
   * <slot id="body">, so walking activeHaxBody reaches every page element.
   *
   * @param {string} path - clean URL / relative path of the file that changed
   */
  async refreshMediaSource(path) {
    if (!path || !this.activeHaxBody) return;
    const cleanPath = this._cleanMediaPath(path);
    if (!cleanPath) return;
    const all = this.activeHaxBody.querySelectorAll("*");
    for (let i = 0; i < all.length; i++) {
      const el = all[i];
      if (!el) continue;
      if (el.tagName === "IMG") {
        const cur = el.getAttribute("src") || el.src || "";
        if (this._mediaSrcMatches(cur, cleanPath)) {
          const base = String(cur).split("?")[0];
          const ts = Date.now();
          el.src = base + (base.indexOf("?") === -1 ? "?" : "&") + "t=" + ts;
        }
        continue;
      }
      if (this.testHook(el, "mediaSourceUpdated")) {
        // pass the store so the hook can reuse _mediaSrcMatches /
        // _pokeMatchingImgs without each element re-implementing them
        this.runHook(el, "mediaSourceUpdated", [cleanPath, this]);
        continue;
      }
      if (el.shadowRoot) {
        this._pokeMatchingImgs(el.shadowRoot, cleanPath);
      }
    }
  }
  /**
   * Selection normalizer
   */
  getSelection() {
    // try and obtain the selection from the nearest shadow
    // which would give us the selection object when running native ShadowDOM
    // with fallback support for the entire window which would imply Shady
    if (this.activeHaxBody) {
      const root = this.activeHaxBody.getRootNode();
      // native API on ShadowRoot (Chrome) or Document
      if (root.getSelection) {
        return root.getSelection();
      }
    }
    // missed on shadow root, hope the normal one will work
    return globalThis.getSelection();
  }
  /**
   * Get a normalized range based on current selection
   */
  getRange() {
    let sel = this.getSelection();
    if (sel && sel.getRangeAt && sel.rangeCount) {
      return sel.getRangeAt(0);
    } else if (sel) {
      return sel;
    } else {
      return false;
    }
  }

  /**
   * Try and guess the Gizmo based on what we were just handed
   */
  guessGizmo(guess, values, skipPropMatch = false, preferExclusive = false) {
    let matches = [],
      matchedTags = [];
    if (typeof guess !== typeof undefined) {
      // verify type
      if (this.validGizmoTypes.includes(guess)) {
        // now we can look through them
        // look for a match
        for (let gizmoposition in this.gizmoList) {
          let gizmo = toJS(this.gizmoList[gizmoposition]);
          let props = values.innerHTML ? { innerHTML: values.innerHTML } : {};
          // reset match per gizmo
          let match = false;
          // ensure this gizmo can handle things
          if (gizmo && gizmo.handles) {
            for (let i = 0; i < gizmo.handles.length; i++) {
              // WHAT!??!?!?!?!
              if (
                guess === gizmo.handles[i].type ||
                (guess === "*" && !match)
              ) {
                for (let property in gizmo.handles[i]) {
                  // ignore type.. but again.. WHAT?!?!?!
                  if (property !== "type") {
                    // check the values that came across to see if there's a match
                    // of any kind, we only need one but can then bind to multiple
                    if (typeof values[property] !== typeof undefined) {
                      // but ensure there's either no meta data OR
                      // the meta data needs to NOT say anything about hiding
                      if (
                        gizmo.handles[i][property] !== "" &&
                        (guess === "inline" ||
                          !gizmo.meta ||
                          (gizmo.meta &&
                            !gizmo.meta.inlineOnly &&
                            !gizmo.meta.hidden))
                      ) {
                        match = true;
                        props[gizmo.handles[i][property]] = values[property];
                      }
                    }
                  }
                }
                // omg... we just found a match on a property from who knows where!
                if (match || skipPropMatch) {
                  if (preferExclusive && gizmo.handles[i].type_exclusive) {
                    return [this.haxElementPrototype(gizmo, props, "")];
                  } else {
                    let keywords = {};
                    [...gizmo.handles].forEach((i) => {
                      if (!!i && !!i.type && i.type != "")
                        keywords[i.type.toLowerCase()] = true;
                    });
                    if (gizmo.tags && gizmo.tags.length > 0) {
                      [...gizmo.tags].forEach((i) => {
                        if (!!i && i != "") keywords[i.toLowerCase()] = true;
                      });
                    }
                    gizmo.keywords = Object.keys(keywords);
                    //prevent duplicates
                    if (!matchedTags.includes(gizmo.tag)) {
                      matches.push(this.haxElementPrototype(gizmo, props, ""));
                      matchedTags.push(gizmo.tag);
                    }
                  }
                }
              }
            }
          }
        }
      }
    }
    return matches;
  }
  /**
   * Simple workflow for logic from inserting based on
   * a series of criteria.
   * @param {object} values what is being placed ({ source, title, ... })
   * @param {Element} context element the insert event is fired from
   * @param {boolean} failOnAnything give up when the type can't be told
   * @param {boolean} linkOnMultiple insert a link when several blocks fit
   * @param {File} file the file that was dropped or uploaded, when there is
   *   one: several fitting blocks then ask with hax-file-drop-choice, which
   *   can also offer to bring the file's contents in
   */
  insertLogicFromValues(
    values,
    context,
    failOnAnything = false,
    linkOnMultiple = false,
    file = null,
  ) {
    // we have no clue what this is.. let's try and guess..
    let type =
      this.activePlaceHolderOperationType || this.guessGizmoType(values);
    // it was for this file only: the next one is told by its own type
    this.activePlaceHolderOperationType = null;
    if (type === "upload-only") {
      this.toast(this.t.uploadSuccessful);
      return false;
    }
    // told to insert a link based on operation executed
    if (type === "link") {
      linkOnMultiple = true;
    }
    // a file that was just uploaded is called by its name, never by its path
    // ("files/report.pdf"), in a link or anywhere else its title shows
    if (file?.name && values && values.title === values.source) {
      values = { ...values, title: file.name };
    }
    // we want to simplify insert but if we get wildcard... do whatever
    let preferExclusive = true;
    if (type == "*") {
      // allow for logic to bail completely if we are told to
      if (failOnAnything) {
        return false;
      }
      preferExclusive = false;
    }
    // an image's title becomes its alt text: a file name or address is not
    // a description (the page check flags it), so leave alt empty for the
    // author to write, the same as an image added to a gallery
    if (
      (type === "image" || type === "gif") &&
      values &&
      typeof values.title === "string" &&
      (values.title === values.source ||
        /[\\/]|\.[a-z0-9]{2,5}$/i.test(values.title))
    ) {
      values = { ...values, title: "" };
    }
    let haxElements = this.guessGizmo(type, values, false, preferExclusive);

    // Auto-handle image drop scenarios without showing picker
    // Also check activeNode so subsequent images in a multi-file drop
    // still route into a gallery after activePlaceHolder was cleared.
    if (type === "image" || type === "gif") {
      // Check if dropping into or onto an image-gallery - auto-add to it
      let targetGallery = null;
      targetGallery = this._nearestContainerTag(
        this.activePlaceHolder,
        "image-gallery",
      );
      if (!targetGallery && this.activeNode) {
        targetGallery = this._nearestContainerTag(
          this.activeNode,
          "image-gallery",
        );
      }
      if (targetGallery) {
        this._addImageToImageGallery(targetGallery, values.source);
        return true;
      }

      // #3066: unchanged for multi-file drop (handled upstream in
      // hax-tray-upload via the __imageBatchTotal gallery-construction
      // path). For the single-file-drop-onto-image case we're now in,
      // default to in-place replace rather than auto-wrapping into an
      // <image-gallery>. Use activePlaceHolder when it resolves as an
      // image (including <place-holder type="image">), otherwise fall
      // back to activeNode, then call _replaceImageInPlace which
      // preserves the existing image's slot, alt, and treatment props.
      let imageTarget = this._isImageElement(this.activePlaceHolder)
        ? this.activePlaceHolder
        : this._isImageElement(this.activeNode)
          ? this.activeNode
          : null;
      if (imageTarget) {
        // a <place-holder type="image"> is waiting to be filled, so fill it.
        // A real image gets asked about: replace it, add below, or gallery.
        if (imageTarget.tagName && imageTarget.tagName === "PLACE-HOLDER") {
          this._replaceImageInPlace(imageTarget, values);
        } else {
          this._offerImageDropChoice(imageTarget, [
            { source: values.source, name: this._fileNameFrom(values) },
          ]);
        }
        return true;
      }

      // Check if dropping into or onto a play-list - auto-add to that gallery
      let targetPlayList = null;
      // Prefer checking from the placeholder (where the drop occurred)
      targetPlayList = this._nearestContainerTag(
        this.activePlaceHolder,
        "play-list",
      );
      // Fallback: check from the active node (drop target container)
      if (!targetPlayList && this.activeNode) {
        targetPlayList = this._nearestContainerTag(
          this.activeNode,
          "play-list",
        );
      }
      if (targetPlayList) {
        this._addImageToPlayList(targetPlayList, values.source);
        return true;
      }
    }

    // Auto-handle media (video/audio) drops onto or into media-playlist / media players
    if (type === "video" || type === "audio") {
      let targetPlaylist = null;
      targetPlaylist = this._nearestContainerTag(
        this.activePlaceHolder,
        "media-playlist",
      );
      if (!targetPlaylist && this.activeNode) {
        targetPlaylist = this._nearestContainerTag(
          this.activeNode,
          "media-playlist",
        );
      }
      if (targetPlaylist) {
        const isAudio = type === "audio";
        const media = globalThis.document.createElement(
          isAudio ? "audio-player" : "video-player",
        );
        media.source = values.source;
        media.mediaTitle = values.title || values.source;
        this._addMediaToMediaPlaylist(targetPlaylist, media);
        return true;
      }
      // audio/video landed on a player that is not in a playlist (a page
      // drop on it, or an upload while it is the active block). Ask, the
      // way an image dropped on an image asks: replace it, add below, or
      // make a playlist of the two.
      const dropTarget = this.__mediaDropTarget;
      this.__mediaDropTarget = null;
      const playerTarget = [dropTarget, this.activeNode].find(
        (node) =>
          node &&
          node.isConnected &&
          this._isLonePlayer(node) &&
          node !== this.activePlaceHolder,
      );
      if (playerTarget) {
        this._offerMediaDropChoice(playerTarget, [
          {
            source: values.source,
            name: this._fileNameFrom(values),
            type: type === "audio" ? "audio/" : "video/",
          },
        ]);
        return true;
      }
    }

    // see if we got anything
    if (haxElements.length > 0) {
      // if we ONLY have 1 thing or we say "make it a link if multiple"
      // special case for pasting into the page
      if (
        file &&
        !linkOnMultiple &&
        type !== "image" &&
        type !== "gif" &&
        this._fileImportersFor(file, values).length > 0
      ) {
        // one block shows it, and its contents can come in as well (a CSV
        // as a table): still a question (haxtheweb/issues#3596)
        this._askFileDropChoice(haxElements, values, file, context);
      } else if (haxElements.length === 1 || linkOnMultiple) {
        if (
          haxElements.length === 1 &&
          typeof haxElements[0].tag !== typeof undefined
        ) {
          context.dispatchEvent(
            new CustomEvent("hax-insert-content", {
              bubbles: true,
              cancelable: true,
              composed: true,
              detail: this._asFileLink(haxElements[0], file),
            }),
          );
        } else if (linkOnMultiple) {
          context.dispatchEvent(
            new CustomEvent("hax-insert-content", {
              bubbles: true,
              cancelable: true,
              composed: true,
              detail: this._asFileLink(
                haxElements.find((item) => item.tag == "a"),
                file,
              ),
            }),
          );
        }
      } else if (type === "*") {
        // we could not tell what this is; a link to it is the honest answer.
        // Offering every element that takes a URL made people pick from a
        // list that mostly did not fit what they had.
        const link = haxElements.find((item) => item && item.tag === "a");
        if (!link) {
          this.toast(this.t.cantHandleLinkType);
          return false;
        }
        context.dispatchEvent(
          new CustomEvent("hax-insert-content", {
            bubbles: true,
            cancelable: true,
            composed: true,
            detail: this._asFileLink(link, file),
          }),
        );
      } else if (file && (type === "image" || type === "gif")) {
        // an image dropped on the page goes in as an image: putting images
        // in text is the everyday case and has to be one move, not a
        // question (an image dropped on an image still asks above)
        const shows = this._fileDropShowChoices(haxElements);
        const image =
          shows.find((el) => el.tag === "media-image") || shows[0] || null;
        if (image) {
          context.dispatchEvent(
            new CustomEvent("hax-insert-content", {
              bubbles: true,
              cancelable: true,
              composed: true,
              detail: image,
            }),
          );
        } else {
          this._askFileDropChoice(haxElements, values, file, context);
        }
      } else if (file) {
        // a dropped or uploaded file that more than one block fits: ask
        // right where it landed, or do what was chosen for its type before
        this._askFileDropChoice(haxElements, values, file, context);
      } else {
        // @todo this should somehow get it's options passed to and from merlin
        // hand off to hax-app-picker to deal with the rest of this
        this.haxAppPicker.presentOptions(
          haxElements,
          type,
          this.t.pickHowToPresent.replace("{type}", () => type),
          "gizmo",
        );
      }
      return true;
    } else {
      this.toast(this.t.cantHandleLinkType);
      return false;
    }
  }
  /**
   * Generic post-upload hook orchestrator for the tray upload / drag-drop
   * path. Resolves the candidate gizmo for the uploaded file's type and, if
   * that gizmo implements the `processFileUpload` haxHook, runs it. The hook
   * returns a transform spec { fileUuid, operation, valueMapping, fallbackType? }
   * which this method executes via @site/updateFileByUuid, mapping the response
   * into the #url field so the subsequent insertLogicFromValues inserts the
   * transformed source (e.g. a deck.json manifest instead of a raw .pptx).
   * This keeps the platform type-agnostic: an element opts into post-upload
   * conversion by implementing the hook, not by the platform hard-coding its
   * file type. On success activePlaceHolderOperationType is set to the
   * resolved type so the specialized gizmo is selected with the transformed
   * source; on failure it is set to the hook's fallbackType (if any) so the
   * file degrades gracefully (e.g. a plain link) instead of a broken
   * specialized element. If no hook / no candidate, #url is untouched and
   * insertLogicFromValues proceeds normally.
   * @param {Event} e upload-response event (e.detail.xhr.response is JSON)
   * @param {Element} context the upload field (has #url in its shadowRoot)
   */
  async applyFileUploadTransform(e, context) {
    if (!e || !e.detail || !e.detail.xhr || !context) return;
    let response = null;
    try {
      response = JSON.parse(e.detail.xhr.response);
    } catch {
      return;
    }
    const urlEl =
      context.shadowRoot && context.shadowRoot.querySelector("#url");
    if (!urlEl) return;
    const source = urlEl.value;
    const values = { source: source, title: source };
    let type =
      this.activePlaceHolderOperationType || this.guessGizmoType(values);
    if (type === "*" || !type) return;
    let haxElements = this.guessGizmo(type, values, false, true);
    if (!haxElements || !haxElements.length) return;
    const candidate = haxElements.find(
      (el) => el && typeof el.tag !== typeof undefined,
    );
    if (!candidate || !candidate.tag) return;
    if (!globalThis.customElements.get(candidate.tag)) return;
    const proto = globalThis.document.createElement(candidate.tag);
    if (!this.testHook(proto, "processFileUpload")) return;
    const transform = await this.runHook(proto, "processFileUpload", [
      values,
      response,
      this,
    ]);
    if (!transform || !transform.fileUuid || !transform.operation) {
      return;
    }
    const ready = await this._waitForSiteOp("@site/updateFileByUuid");
    if (
      !ready ||
      !MicroFrontendRegistry ||
      typeof MicroFrontendRegistry.call !== "function"
    ) {
      return;
    }
    let useTransformed = false;
    try {
      const d = await MicroFrontendRegistry.call(
        "@site/updateFileByUuid",
        { fileUuid: transform.fileUuid, operation: transform.operation },
        null,
        this,
      );
      const status = d && d.status ? d.status : 0;
      if (status === 200) {
        let mapped = "";
        if (transform.valueMapping) {
          mapped = transform.valueMapping.split(".").reduce(function (
            prev,
            curr,
          ) {
            return prev ? prev[curr] : null;
          }, d);
        }
        if (typeof mapped === "string" && mapped) {
          urlEl.value = mapped;
          useTransformed = true;
        }
      }
    } catch {
      // transform threw; leave #url at raw uploaded path
    }
    if (useTransformed) {
      // keep the specialized gizmo selection w/ the transformed source
      this.activePlaceHolderOperationType = type;
    } else if (transform.fallbackType) {
      // degrade to the element's declared fallback (e.g. a plain link)
      this.activePlaceHolderOperationType = transform.fallbackType;
      this.toast(this.t.transformFailedFileLink, 4000);
    }
  }
  /**
   * Poll until a @site/* micro-frontend operation is registered. The store
   * owns this so applyFileUploadTransform (and any future generic op runner)
   * does not depend on HaxUploadField._waitForSiteOp.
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
   * write to the store and communicate to all pieces
   */
  write(prop, value, obj) {
    if (obj) {
      obj.dispatchEvent(
        new CustomEvent("hax-store-write", {
          composed: true,
          bubbles: true,
          cancelable: false,
          detail: { property: prop, value: value, owner: obj },
        }),
      );
    }
  }
  /**
   * Find the nearest ancestor element matching tag name from a starting node
   */
  _nearestContainerTag(node, tagName) {
    let current = node;
    const match = (el) =>
      el && el.tagName && el.tagName.toLowerCase() === tagName;
    // If node supports closest (Elements), use it first for performance
    try {
      if (current && typeof current.closest === "function") {
        const found = current.closest(tagName);
        if (found) return found;
      }
    } catch {
      // intentionally empty
    }
    // Fallback manual traversal (covers non-Elements, shadow DOM, or when closest not available)
    while (current) {
      if (match(current)) return current;
      // Cross shadow DOM boundaries
      if (current.getRootNode && current.getRootNode().host) {
        current = current.getRootNode().host;
      } else {
        current = current.parentNode;
      }
    }
    return null;
  }

  /**
   * Check if an element is an image element by tag name or schema metadata
   */
  /**
   * Record what the site's file store accepts, from the CMS (HAXcms sends
   * uploadLimits with its file list). Anything that does not look like a
   * limit clears it, so nothing is refused on a guess.
   * @param {{maxUploadSizeMb: number}} [limits]
   */
  setUploadLimits(limits) {
    const mb =
      limits && typeof limits === "object"
        ? Number(limits.maxUploadSizeMb)
        : NaN;
    // the file types the site takes, when the CMS lists them: a refused
    // type can then be answered with what is accepted
    const extensions =
      limits && Array.isArray(limits.acceptedExtensions)
        ? limits.acceptedExtensions
            .filter((ext) => typeof ext === "string" && ext.trim() !== "")
            .map((ext) => ext.trim().replace(/^\./, "").toLowerCase())
        : null;
    const hasSize = Number.isFinite(mb) && mb > 0;
    this.uploadLimits =
      hasSize || extensions
        ? Object.assign(
            hasSize ? { maxUploadSizeMb: mb } : {},
            extensions ? { acceptedExtensions: extensions } : {},
          )
        : null;
  }
  /**
   * Why a file can't go to the site's file store, before it is sent, or ""
   * when it can (or when the limit is not known: the server decides then).
   * @param {File|{name: string, size: number}} file
   * @returns {string}
   */
  uploadRefusal(file) {
    const limits = this.uploadLimits;
    if (
      !limits ||
      !(limits.maxUploadSizeMb > 0) ||
      !file ||
      typeof file.size !== "number"
    ) {
      return "";
    }
    const maxBytes = limits.maxUploadSizeMb * 1024 * 1024;
    if (file.size <= maxBytes) {
      return "";
    }
    const mb = (bytes) => {
      const value = bytes / (1024 * 1024);
      return value >= 10 ? String(Math.round(value)) : value.toFixed(1);
    };
    return this.t.uploadTooLarge
      .replace("{size}", () => mb(file.size))
      .replace("{max}", () => String(limits.maxUploadSizeMb));
  }
  /**
   * Is this app store entry the site's own file store? HAXcms backends mark
   * it with details.siteFiles; older backends only gave it the author
   * "HAXCMS" or the title "Local files", which still count.
   */
  isSiteFilesApp(app) {
    if (!app || typeof app !== "object" || !app.details) {
      return false;
    }
    const details = app.details;
    if (details.siteFiles === true) {
      return true;
    }
    const author = String(details.author || "")
      .trim()
      .toLowerCase();
    const title = String(details.title || "")
      .trim()
      .toLowerCase();
    return author === "haxcms" || title === "local files";
  }
  _isImageElement(element) {
    if (!element || !element.tagName) {
      return false;
    }

    const tagName = element.tagName.toLowerCase();

    // Check for direct image element tag names
    const directImageElements = [
      "media-image",
      "img",
      "image",
      "a11y-figure",
      "full-width-image",
      "parallax-image",
    ];
    if (directImageElements.includes(tagName)) {
      return true;
    }

    // #3066: a <place-holder type="image"> stands in for an image, so it
    // counts as an image element for the purpose of in-place replace.
    if (tagName === "place-holder") {
      const placeholderType = (
        element.getAttribute("type") || ""
      ).toLowerCase();
      if (placeholderType === "image") {
        return true;
      }
    }

    // Check schema metadata for image tag
    const schema = this.haxSchemaFromTag(tagName);
    if (schema && schema.gizmo && schema.gizmo.tags) {
      // Check if the element's gizmo tags include 'image'
      return schema.gizmo.tags.some(
        (tag) => typeof tag === "string" && tag.toLowerCase() === "image",
      );
    }

    return false;
  }

  /**
   * #3066: Replace an image (or image place-holder) in place with a new
   * source. No gallery wrap. Preserves the original element's slot, alt,
   * card/box/round/size/offset, etc. If `imageTarget` is a <place-holder>,
   * the placeholder is replaced by a fresh <media-image> carrying the
   * placeholder's slot. The temporary <p> placeholder created in
   * hax-body dropEvent is removed if still attached.
   */
  _replaceImageInPlace(imageTarget, newValues) {
    if (!imageTarget) {
      return;
    }
    const newSource = newValues && newValues.source;
    const tagName = imageTarget.tagName
      ? imageTarget.tagName.toLowerCase()
      : "";

    let replacement = null;
    if (tagName === "place-holder") {
      // The drop landed on the placeholder itself; promote it to a
      // fresh <media-image> at the placeholder's slot.
      replacement = globalThis.document.createElement("media-image");
      replacement.alt = "";
      const slotAttr = imageTarget.getAttribute("slot");
      if (slotAttr) {
        replacement.setAttribute("slot", slotAttr);
      }
    } else {
      // in-place source update on an existing image element. Don't
      // touch unrelated props so the user's chosen treatment (card,
      // offset, alt, ...) carries through the replace.
      replacement = imageTarget;
    }

    // Set source via BOTH the property setter (for upgraded LitElement
    // instances) and the attribute (for un-upgraded elements in tests / HAX
    // authoring where the registry may not have upgraded the node yet).
    if (newSource) {
      replacement.source = newSource;
      try {
        replacement.setAttribute("source", newSource);
      } catch {
        // intentionally empty
      }
    }
    if (
      typeof newValues.alt === "string" &&
      newValues.alt !== "" &&
      ("alt" in replacement || tagName !== "place-holder")
    ) {
      replacement.alt = newValues.alt;
      try {
        replacement.setAttribute("alt", newValues.alt);
      } catch {
        // intentionally empty
      }
    }

    if (tagName === "place-holder") {
      // Replace in the light DOM via haxReplaceNode so undo, mutation
      // tracking, and integration with hax-body are unaffected.
      if (this.activeHaxBody && imageTarget.parentNode) {
        this.activeHaxBody.haxReplaceNode(imageTarget, replacement);
      } else if (imageTarget.parentNode) {
        imageTarget.parentNode.insertBefore(replacement, imageTarget);
        imageTarget.remove();
      }
    }

    // Remove any temporary <p> placeholder injected by hax-body dropEvent()
    // for positioning. Be defensive: it may have already been removed or
    // never created (e.g. when the drop was directly on the placeholder).
    try {
      if (
        this.activePlaceHolder &&
        this.activePlaceHolder !== replacement &&
        this.activePlaceHolder.tagName &&
        this.activePlaceHolder.tagName.toLowerCase() === "p" &&
        this.activePlaceHolder.parentNode
      ) {
        this.activePlaceHolder.parentNode.removeChild(this.activePlaceHolder);
      }
    } catch {
      // intentionally empty
    }

    this.activePlaceHolder = null;
    this.activeNode = replacement;
    this.toast(this.t.imageReplaced);
  }

  /**
   * A readable file name for the drop chooser's heading.
   */
  _fileNameFrom(values) {
    const raw = String(
      (values && (values.name || values.title || values.source)) || "",
    );
    const clean = raw.split("?")[0].split("#")[0];
    return clean.substring(clean.lastIndexOf("/") + 1) || raw;
  }
  /** whether a dropped or uploaded file is a WebVTT caption file */
  _isCaptionFile(file) {
    if (!file) {
      return false;
    }
    return file.type === "text/vtt" || /\.vtt$/i.test(`${file.name || ""}`);
  }
  /**
   * Add an uploaded WebVTT file to a video or audio player's tracks: it
   * joins any tracks already there (a legacy single `track` is kept as the
   * first), the same file is never added twice, and the player fills in kind
   * and language as it does for any track. Configure can label it after.
   * @returns {boolean} whether a track was added
   */
  _attachCaptionTrack(player, src) {
    if (!player || !src) {
      return false;
    }
    let tracks = player.tracks;
    if (typeof tracks === "string") {
      try {
        tracks = JSON.parse(tracks);
      } catch {
        tracks = [];
      }
    }
    tracks = Array.isArray(tracks) ? tracks.map((t) => ({ ...t })) : [];
    if (tracks.length === 0 && player.track) {
      tracks.push({ src: player.track });
    }
    if (tracks.some((t) => t && t.src === src)) {
      this.toast(this.t.captionsAlreadyOnPlayer, 4000);
      return false;
    }
    tracks.push({ src: src });
    player.tracks = tracks;
    this.toast(this.t.captionsAdded, 5000);
    return true;
  }
  /**
   * Let a host (HAXcms) offer to bring a dropped file's contents into the
   * page instead of showing the file. The file drop question lists every
   * importer that takes the file's extension under "Bring the contents in".
   * @param {object} importer { id, extensions: ["docx", ...], label, desc,
   *   icon, run({ file, ext, values, placeHolder }) }; run puts the
   *   contents where placeHolder is and takes placeHolder away
   * @returns {Function} takes the importer away again
   */
  registerFileImporter(importer) {
    if (
      !importer ||
      typeof importer.id !== "string" ||
      !/^[a-z0-9][a-z0-9-]*$/.test(importer.id) ||
      typeof importer.run !== "function" ||
      !Array.isArray(importer.extensions)
    ) {
      return () => {};
    }
    this.fileImporters = (this.fileImporters || []).filter(
      (i) => i.id !== importer.id,
    );
    this.fileImporters.push(importer);
    return () => {
      this.fileImporters = (this.fileImporters || []).filter(
        (i) => i !== importer,
      );
    };
  }
  /** the ways this host can bring the file's contents into the page */
  _fileImportersFor(file, values) {
    const ext = this._fileExtension(file, values);
    return ext
      ? (this.fileImporters || []).filter((i) => i.extensions.includes(ext))
      : [];
  }
  /**
   * A link to an uploaded file goes in as its own paragraph: a bare link in
   * the page has no block around it, so several files dropped together ran
   * into one line. Any other block, and a link that is not to a file just
   * uploaded, is left as it is.
   */
  _asFileLink(element, file) {
    if (!file || !element || element.tag !== "a") {
      return element;
    }
    const link = globalThis.document.createElement("a");
    const { href, innerText, ...rest } = element.properties || {};
    link.setAttribute("href", sanitizeURLValue(href, ""));
    for (const [name, value] of Object.entries(rest)) {
      if (["rel", "target", "title"].includes(name) && value) {
        link.setAttribute(name, value);
      }
    }
    link.textContent = innerText || file.name;
    return { ...element, tag: "p", content: link.outerHTML, properties: {} };
  }
  /** a file's extension in lower case ("pdf"), or "" when it has none */
  _fileExtension(file, values) {
    const name = (file && file.name) || this._fileNameFrom(values);
    const at = name.lastIndexOf(".");
    return at === -1
      ? ""
      : name
          .slice(at + 1)
          .toLowerCase()
          .replace(/[^a-z0-9]/g, "");
  }
  /**
   * The blocks that can show a dropped file, the one made for its type
   * first: a block that handles fewer types is more specific (the PDF
   * viewer before the iframe, both before a plain link).
   */
  _fileDropShowChoices(haxElements) {
    const breadth = (el) => {
      const handles = el && el.gizmo && el.gizmo.handles;
      return Array.isArray(handles) && handles.length ? handles.length : 1000;
    };
    return (haxElements || [])
      .filter((el) => el && el.tag)
      .map((el, i) => ({ el, i }))
      .sort((a, b) => breadth(a.el) - breadth(b.el) || a.i - b.i)
      .map(({ el }) => el);
  }
  /**
   * A dropped file that more than one block fits. Do what was chosen for
   * its type before ("Always do this", kept in My Settings), or ask right
   * where it landed: the ways to show it, and the ways to bring its
   * contents in that the host offers.
   */
  async _askFileDropChoice(haxElements, values, file, context) {
    const ext = this._fileExtension(file, values);
    const name = (file && file.name) || this._fileNameFrom(values);
    const placeHolder = this.activePlaceHolder;
    const ctx = {
      shows: this._fileDropShowChoices(haxElements),
      importers: this._fileImportersFor(file, values),
      ext,
      file,
      values,
      context,
      placeHolder,
    };
    const remembered = ext
      ? readPreferenceEntry(FILE_DROP_CHOICE_KEY, ext, null)
      : null;
    if (remembered && (await this._applyFileDropChoice(remembered, ctx))) {
      return remembered;
    }
    // the upload already finished; keep the drop's placeholder for the
    // choice and clear the store's pointer so a second drop or paste in
    // the meantime starts clean
    this.activePlaceHolder = null;
    await import("./hax-file-drop-choice.js");
    let chooser = globalThis.document.querySelector("hax-file-drop-choice");
    if (!chooser) {
      chooser = globalThis.document.createElement("hax-file-drop-choice");
      globalThis.document.body.appendChild(chooser);
    }
    const groups = [
      {
        id: "show",
        label: this.t.showIt,
        choices: ctx.shows.map((el) => ({
          id: `element:${el.tag}`,
          icon: el.gizmo && el.gizmo.icon,
          label: (el.gizmo && el.gizmo.title) || el.tag,
          desc: el.gizmo && el.gizmo.description,
        })),
      },
      {
        id: "import",
        label: this.t.bringContentsIn,
        choices: ctx.importers.map((i) => ({
          id: `import:${i.id}`,
          icon: i.icon,
          label: i.label,
          desc: i.desc,
        })),
      },
    ];
    const answer = await chooser.present(
      placeHolder,
      {
        name,
        ext,
        icon: FILE_DROP_ICONS.includes(ext)
          ? `hax:file-${ext}`
          : "hax:file-blank",
      },
      groups,
      {
        whatShouldFileBecome: this.t.whatShouldFileBecome,
        alwaysDoThisForType: this.t.alwaysDoThisForType,
        changeInMySettings: this.t.changeInMySettings,
        cancel: this.t.cancel,
      },
    );
    const choice = answer && answer.choice ? answer.choice : "cancel";
    this.activePlaceHolder = placeHolder || null;
    if (
      choice === "cancel" ||
      !(await this._applyFileDropChoice(choice, ctx))
    ) {
      this._removeDropPlaceHolder();
      this.toast(
        this.t.fileDropCancelled.replace("{name}", () => name),
        4000,
      );
      return "cancel";
    }
    if (answer.remember && ext) {
      writePreferenceEntry(FILE_DROP_CHOICE_KEY, ext, choice);
      this.toast(
        this.t.fileDropRemembered.replace("{ext}", () => ext),
        5000,
      );
    }
    return choice;
  }
  /**
   * Carry out a file drop choice: "element:<tag>" places that block where
   * the file was dropped, "import:<id>" hands the file to that importer.
   * False when the block or importer isn't offered here (another site, a
   * plugin that's off), so the question is asked instead.
   */
  async _applyFileDropChoice(choice, ctx) {
    const at = String(choice || "").indexOf(":");
    const kind = at === -1 ? "" : choice.slice(0, at);
    const id = at === -1 ? "" : choice.slice(at + 1);
    if (kind === "element") {
      const el = ctx.shows.find((item) => item.tag === id);
      if (!el || !ctx.context) {
        return false;
      }
      this.activePlaceHolder = ctx.placeHolder || null;
      ctx.context.dispatchEvent(
        new CustomEvent("hax-insert-content", {
          bubbles: true,
          cancelable: true,
          composed: true,
          detail: { ...this._asFileLink(el, ctx.file), replace: true },
        }),
      );
      return true;
    }
    if (kind === "import") {
      const importer = ctx.importers.find((i) => i.id === id);
      if (!importer || !ctx.file) {
        return false;
      }
      this.activePlaceHolder = ctx.placeHolder || null;
      try {
        await importer.run({
          file: ctx.file,
          ext: ctx.ext,
          values: ctx.values,
          placeHolder: ctx.placeHolder,
        });
      } catch (err) {
        globalThis.console?.warn?.(err);
        this.toast(this.t.fileImportFailed, 5000);
      }
      // a placeholder the importer left empty goes
      this.activePlaceHolder = ctx.placeHolder || null;
      this._removeDropPlaceHolder();
      return true;
    }
    return false;
  }
  /**
   * Image file(s) landed on an existing image. Ask, right beside it, whether
   * to replace it, add the new image(s) below it, or make a gallery of them.
   * `files` is [{ source, name }]; replace is only offered for one file.
   */
  async _offerImageDropChoice(imageTarget, files) {
    const placeHolder = this.activePlaceHolder;
    // the upload already finished; keep the drop's placeholder and target
    // for the choice, and clear the store's pointers so a second drop or
    // paste in the meantime starts clean
    this.activePlaceHolder = null;
    await import("./hax-image-drop-choice.js");
    let chooser = globalThis.document.querySelector("hax-image-drop-choice");
    if (!chooser) {
      chooser = globalThis.document.createElement("hax-image-drop-choice");
      globalThis.document.body.appendChild(chooser);
    }
    const choice = await chooser.present(imageTarget, files, {
      imagesDropped: this.t.imagesDropped,
      whatShouldHappen:
        files.length > 1
          ? this.t.whatShouldHappenWithImages
          : this.t.whatShouldHappenWithImage,
      replaceImage: this.t.replaceImage,
      replaceImageDesc: this.t.replaceImageDesc,
      addBelow: this.t.addBelow,
      addBelowDesc: this.t.addBelowDesc,
      addThemBelow: this.t.addThemBelow,
      addThemBelowDesc: this.t.addThemBelowDesc,
      makeGallery: this.t.makeGallery,
      makeGalleryDesc: this.t.makeGalleryDesc,
      makeGalleryManyDesc: this.t.makeGalleryManyDesc,
      cancel: this.t.cancel,
    });
    this._applyImageDropChoice(choice, imageTarget, files, placeHolder);
    return choice;
  }
  /**
   * A video-player / audio-player that is not already inside a playlist
   */
  _isLonePlayer(node) {
    if (!node || !node.tagName) return false;
    const tag = node.tagName.toLowerCase();
    if (tag !== "video-player" && tag !== "audio-player") return false;
    return !this._nearestContainerTag(node.parentNode, "media-playlist");
  }
  /**
   * Audio/video file(s) landed on a player that is not in a playlist. Ask,
   * right beside it, whether to replace it, add the new media below it, or
   * make a playlist of them. `files` is [{ source, name, type }]; replace
   * is only offered for one file.
   */
  async _offerMediaDropChoice(playerTarget, files) {
    const placeHolder = this.activePlaceHolder;
    this.activePlaceHolder = null;
    await import("./hax-image-drop-choice.js");
    let chooser = globalThis.document.querySelector("hax-image-drop-choice");
    if (!chooser) {
      chooser = globalThis.document.createElement("hax-image-drop-choice");
      globalThis.document.body.appendChild(chooser);
    }
    const choice = await chooser.present(
      playerTarget,
      files,
      {
        imagesDropped: this.t.mediaFilesDropped,
        whatShouldHappen: this.t.whatShouldHappenWithMedia,
        replaceImage: this.t.replaceMedia,
        replaceImageDesc: this.t.replaceMediaDesc,
        addBelow: this.t.addBelow,
        addBelowDesc: this.t.addMediaBelowDesc,
        addThemBelow: this.t.addThemBelow,
        addThemBelowDesc: this.t.addMediaThemBelowDesc,
        makeGallery: this.t.makePlaylist,
        makeGalleryDesc: this.t.makePlaylistDesc,
        makeGalleryManyDesc: this.t.makePlaylistManyDesc,
        cancel: this.t.cancel,
      },
      "media",
    );
    this._applyMediaDropChoice(choice, playerTarget, files, placeHolder);
    return choice;
  }
  /**
   * A video-player or audio-player for an uploaded file ({ source, name, type })
   */
  _mediaPlayerFor(file) {
    const isAudio =
      (file.type && file.type.startsWith("audio/")) ||
      /\.(mp3|ogg|oga|wav|m4a|flac|aac)$/i.test(file.name || file.source || "");
    const media = globalThis.document.createElement(
      isAudio ? "audio-player" : "video-player",
    );
    media.source = file.source;
    media.mediaTitle = file.name || file.source;
    return media;
  }
  /**
   * Carry out what was picked in the media drop chooser.
   */
  _applyMediaDropChoice(choice, playerTarget, files, placeHolder) {
    const list = (files || []).filter((f) => f && f.source);
    this.activePlaceHolder = placeHolder || null;
    if (!playerTarget || !playerTarget.isConnected || !list.length) {
      choice = "cancel";
    }
    if (choice === "replace" && list.length === 1) {
      const media = this._mediaPlayerFor(list[0]);
      if (playerTarget.getAttribute("slot")) {
        media.setAttribute("slot", playerTarget.getAttribute("slot"));
      }
      if (this.activeHaxBody) {
        this.activeHaxBody.haxReplaceNode(playerTarget, media);
      } else {
        playerTarget.replaceWith(media);
      }
      this._removeDropPlaceHolder();
      this.activeNode = media;
      this.toast(this.t.mediaReplaced, 4000);
    } else if (choice === "below") {
      let after = playerTarget;
      list.forEach((file) => {
        const media = this._mediaPlayerFor(file);
        if (playerTarget.getAttribute("slot")) {
          media.setAttribute("slot", playerTarget.getAttribute("slot"));
        }
        after.parentNode.insertBefore(media, after.nextSibling);
        after = media;
      });
      this._removeDropPlaceHolder();
      this.activeNode = after;
      this.toast(
        list.length > 1 ? this.t.mediaAddedBelowMany : this.t.mediaAddedBelow,
        4000,
      );
    } else if (choice === "gallery") {
      this._createMediaPlaylist(
        playerTarget,
        list.map((file) => this._mediaPlayerFor(file)),
      );
    } else {
      this._removeDropPlaceHolder();
      this.toast(this.t.mediaDropCancelled, 4000);
    }
  }
  /**
   * Carry out what was picked in the image drop chooser.
   */
  _applyImageDropChoice(choice, imageTarget, files, placeHolder) {
    const sources = (files || []).map((f) => f.source);
    // the helpers below clean up the drop's temporary placeholder
    this.activePlaceHolder = placeHolder || null;
    if (!imageTarget || !imageTarget.isConnected || !sources.length) {
      choice = "cancel";
    }
    if (choice === "replace" && sources.length === 1) {
      this._replaceImageInPlace(imageTarget, { source: sources[0] });
      this.toast(this.t.imageReplacedCheckAlt, 4000);
    } else if (choice === "below") {
      this._insertImagesAfter(imageTarget, sources);
    } else if (choice === "gallery") {
      this._createImageGallery(imageTarget, sources);
    } else {
      this._removeDropPlaceHolder();
      this.toast(
        sources.length > 1
          ? this.t.imagesDropCancelled
          : this.t.imageDropCancelled,
        4000,
      );
    }
  }
  /**
   * Put new images right after `imageTarget`, in the same slot and with the
   * same treatment, then drop the temporary placeholder.
   */
  _insertImagesAfter(imageTarget, sources) {
    const isMediaImage =
      imageTarget.tagName &&
      imageTarget.tagName.toLowerCase() === "media-image";
    let after = imageTarget;
    let last = null;
    sources.forEach((src) => {
      const img = globalThis.document.createElement("media-image");
      img.source = src;
      img.alt = "";
      if (imageTarget.getAttribute("slot")) {
        img.setAttribute("slot", imageTarget.getAttribute("slot"));
      }
      if (isMediaImage) {
        ["card", "box", "round", "size", "offset"].forEach((prop) => {
          if (imageTarget[prop] !== undefined && imageTarget[prop] !== null) {
            img[prop] = imageTarget[prop];
          }
        });
      }
      after.parentNode.insertBefore(img, after.nextSibling);
      after = img;
      last = img;
    });
    this._removeDropPlaceHolder();
    if (last) {
      this.activeNode = last;
    }
    this.toast(
      sources.length > 1 ? this.t.imagesAddedBelow : this.t.imageAddedBelow,
      4000,
    );
  }
  /**
   * Take away the temporary <p> hax-body put in for a file drop.
   */
  _removeDropPlaceHolder() {
    const ph = this.activePlaceHolder;
    if (
      ph &&
      ph.parentNode &&
      ph.tagName &&
      ph.tagName.toLowerCase() === "p" &&
      ph.textContent.trim() === "" &&
      ph.children.length === 0
    ) {
      ph.parentNode.removeChild(ph);
    }
    this.activePlaceHolder = null;
  }
  /**
   * Create an image gallery by wrapping the original image and adding the new image
   */
  _createImageGallery(originalImageElement, newImageSource) {
    // one source or a list of them (several files dropped at once)
    const newSources = (
      Array.isArray(newImageSource) ? newImageSource : [newImageSource]
    ).filter((src) => typeof src === "string" && src !== "");
    // Create the image-gallery element
    const gallery = globalThis.document.createElement("image-gallery");

    // Copy any slot attribute from the original image
    if (originalImageElement.getAttribute("slot")) {
      gallery.setAttribute("slot", originalImageElement.getAttribute("slot"));
    }

    // Clone the original image element. The gallery carries any slot now,
    // so the clone must not, or it would not render inside the gallery.
    const originalImageClone = originalImageElement.cloneNode(true);
    originalImageClone.removeAttribute("slot");
    gallery.appendChild(originalImageClone);

    // Add the new images, matching the original's treatment when it is a
    // media-image so the gallery reads as one set
    const isMediaImage =
      originalImageElement.tagName.toLowerCase() === "media-image";
    newSources.forEach((src) => {
      const newImage = globalThis.document.createElement("media-image");
      newImage.source = src;
      newImage.alt = "";
      if (isMediaImage) {
        ["card", "box", "round", "size", "offset"].forEach((prop) => {
          if (
            originalImageElement[prop] !== undefined &&
            originalImageElement[prop] !== null
          ) {
            newImage[prop] = originalImageElement[prop];
          }
        });
      }
      gallery.appendChild(newImage);
    });

    // Replace the original image with the gallery
    if (this.activeHaxBody && originalImageElement.parentNode) {
      this.activeHaxBody.haxReplaceNode(originalImageElement, gallery);
    }

    // If a temporary placeholder node was created for drop positioning, remove it
    try {
      if (
        this.activePlaceHolder &&
        this.activePlaceHolder.parentNode &&
        this.activePlaceHolder !== gallery &&
        this.activePlaceHolder.tagName.toLowerCase() === "p"
      ) {
        this.activePlaceHolder.parentNode.removeChild(this.activePlaceHolder);
      }
    } catch {
      // intentionally empty
    }

    // Clean up
    this.activePlaceHolder = null;

    // Set the new gallery as active
    this.activeNode = gallery;

    // Show success message
    this.toast(this.t.imageGalleryCreated);
  }

  /**
   * Add an image to an existing play-list
   */
  _addImageToPlayList(playListElement, imageSource) {
    // Create the new image element
    const newImage = globalThis.document.createElement("media-image");
    newImage.source = imageSource;
    newImage.alt = "";

    // Check if there are existing images in the play-list to copy properties from
    const existingImages = playListElement.querySelectorAll("media-image");
    if (existingImages.length > 0) {
      const firstImage = existingImages[0];
      // Copy relevant properties from first image for consistency
      ["card", "box", "round", "size", "offset"].forEach((prop) => {
        if (firstImage[prop] !== undefined && firstImage[prop] !== null) {
          newImage[prop] = firstImage[prop];
        }
      });
    }

    // Add the new image to the play-list
    playListElement.appendChild(newImage);

    // If a temporary placeholder node was created for drop positioning, remove it
    try {
      if (
        this.activePlaceHolder &&
        this.activePlaceHolder.parentNode &&
        this.activePlaceHolder !== playListElement
      ) {
        this.activePlaceHolder.parentNode.removeChild(this.activePlaceHolder);
      }
    } catch {
      // intentionally empty
    }

    // Clean up
    this.activePlaceHolder = null;

    // Set the play-list as active
    this.activeNode = playListElement;

    // Show success message
    this.toast(this.t.imageAddedToGallery);
  }

  /**
   * Add an image to an existing image-gallery
   */
  _addImageToImageGallery(galleryElement, imageSource) {
    // Create the new image element
    const newImage = globalThis.document.createElement("media-image");
    newImage.source = imageSource;
    newImage.alt = "";

    // Check if there are existing images in the gallery to copy properties from
    const existingImages = galleryElement.querySelectorAll("media-image");
    if (existingImages.length > 0) {
      const firstImage = existingImages[0];
      // Copy relevant properties from first image for consistency
      ["card", "box", "round", "size", "offset"].forEach((prop) => {
        if (firstImage[prop] !== undefined && firstImage[prop] !== null) {
          newImage[prop] = firstImage[prop];
        }
      });
    }

    // Add the new image to the gallery
    galleryElement.appendChild(newImage);

    // If a temporary placeholder node was created for drop positioning, remove it
    try {
      if (
        this.activePlaceHolder &&
        this.activePlaceHolder.parentNode &&
        this.activePlaceHolder !== galleryElement &&
        this.activePlaceHolder.tagName.toLowerCase() === "p"
      ) {
        this.activePlaceHolder.parentNode.removeChild(this.activePlaceHolder);
      }
    } catch {
      // intentionally empty
    }

    // Clean up
    this.activePlaceHolder = null;

    // Set the gallery as active
    this.activeNode = galleryElement;

    // Show success message
    this.toast(this.t.imageAddedToGallery);
  }

  /**
   * Check if an element is a media element (video or audio) by tag name or schema metadata
   */
  _isMediaElement(element) {
    if (!element || !element.tagName) {
      return false;
    }

    const tagName = element.tagName.toLowerCase();

    // Check for direct media element tag names
    const directMediaElements = ["video-player", "audio-player"];
    if (directMediaElements.includes(tagName)) {
      return true;
    }

    // Check schema metadata for media tags
    const schema = this.haxSchemaFromTag(tagName);
    if (schema && schema.gizmo && schema.gizmo.tags) {
      return schema.gizmo.tags.some(
        (tag) =>
          typeof tag === "string" &&
          ["video", "audio", "media"].includes(tag.toLowerCase()),
      );
    }

    return false;
  }

  /**
   * Create a media-playlist by wrapping the original media element and adding the new media element
   */
  _createMediaPlaylist(originalMediaElement, newMediaElement) {
    // one new player or a list of them (several files dropped at once)
    const newMedia = (
      Array.isArray(newMediaElement) ? newMediaElement : [newMediaElement]
    ).filter((el) => el && el.tagName);
    // Create the media-playlist element
    const playlist = globalThis.document.createElement("media-playlist");

    // Copy any slot attribute from the original media element
    if (originalMediaElement.getAttribute("slot")) {
      playlist.setAttribute("slot", originalMediaElement.getAttribute("slot"));
    }

    // Clone the original media element. The playlist carries any slot now,
    // so the clone must not, or it would not render inside the playlist.
    const originalMediaClone = originalMediaElement.cloneNode(true);
    originalMediaClone.removeAttribute("slot");

    // Add the original and the new media to the playlist
    playlist.appendChild(originalMediaClone);
    newMedia.forEach((el) => {
      el.removeAttribute("slot");
      playlist.appendChild(el);
    });

    // Replace the original media element with the playlist
    if (this.activeHaxBody && originalMediaElement.parentNode) {
      this.activeHaxBody.haxReplaceNode(originalMediaElement, playlist);
    }

    // If a temporary placeholder node was created for drop positioning, remove it
    try {
      if (
        this.activePlaceHolder &&
        this.activePlaceHolder.parentNode &&
        this.activePlaceHolder !== playlist &&
        this.activePlaceHolder.tagName.toLowerCase() === "p"
      ) {
        this.activePlaceHolder.parentNode.removeChild(this.activePlaceHolder);
      }
    } catch {
      // intentionally empty
    }

    // Clean up
    this.activePlaceHolder = null;

    // Set the new playlist as active
    this.activeNode = playlist;

    // Show success message
    this.toast(this.t.mediaPlaylistCreated);
  }

  /**
   * Add a media element to an existing media-playlist
   */
  _addMediaToMediaPlaylist(playlistElement, mediaElement) {
    // Add the media element to the playlist
    playlistElement.appendChild(mediaElement);

    // If a temporary placeholder node was created for drop positioning, remove it
    try {
      if (
        this.activePlaceHolder &&
        this.activePlaceHolder.parentNode &&
        this.activePlaceHolder !== playlistElement &&
        this.activePlaceHolder.tagName.toLowerCase() === "p"
      ) {
        this.activePlaceHolder.parentNode.removeChild(this.activePlaceHolder);
      }
    } catch {
      // intentionally empty
    }

    // Clean up
    this.activePlaceHolder = null;

    // Set the playlist as active
    this.activeNode = playlistElement;

    // Show success message
    this.toast(this.t.mediaAddedToPlaylist);
  }

  /**
   * Create a single image gallery from Magic File Wand
   */
  _createSingleImageGallery(imageSource) {
    // Create the play-list element
    const playList = globalThis.document.createElement("play-list");

    // Set gallery-friendly defaults using properties
    playList.pagination = true;
    playList.navigation = true;
    playList.loop = true;

    // Create the image element
    const image = globalThis.document.createElement("media-image");
    image.source = imageSource;
    image.alt = "";

    // Add the image to the play-list
    playList.appendChild(image);

    // Insert the play-list using normal insertion logic
    this.activeHaxBody.haxInsert("play-list", playList.innerHTML, {
      pagination: true,
      navigation: true,
      loop: true,
    });

    // Show success message
    this.toast(this.t.imageGalleryCreatedAddMore);
  }

  /**
   * Convert a data mime type to gizmo type for rendering
   */
  mimeTypeToGizmoType(mime) {
    let parts = mime.split("/");
    switch (parts[0]) {
      case "audio":
        return "audio";
      case "image":
        if (parts[1] == "svg+xml") {
          return "svg";
        }
        return "image";
      case "video":
        return "video";
      case "text":
        if (["csv", "html", "markdown"].includes(parts[1])) {
          return parts[1];
        }
        return "document";
      case "application":
        if (parts[1] == "pdf") {
          return "pdf";
        }
        // map data files (geo-player); checked before zip, which a KMZ is
        if (
          [
            "vnd.google-earth.kmz",
            "vnd.google-earth.kml+xml",
            "geo+json",
            "gpx+xml",
          ].includes(parts[1])
        ) {
          return "geo";
        }
        if (["zip", "gzip", "x-tar"].includes(parts[1])) {
          return "archive";
        }
        return "document";
    }
  }
  /**
   * Guess the type of Gizmo when given some information about what we have.
   */
  guessGizmoType(guess) {
    if (typeof guess.source !== typeof undefined) {
      const source = guess.source.toLowerCase();
      if (
        source.indexOf(".mp3") !== -1 ||
        source.indexOf(".midi") !== -1 ||
        source.indexOf(".mid") !== -1 ||
        source.indexOf(".m4a") !== -1 ||
        source.indexOf(".wav") !== -1 ||
        source.indexOf(".ogg") !== -1 ||
        source.indexOf(".flac") !== -1 ||
        source.indexOf(".aac") !== -1
      ) {
        return "audio";
      } else if (
        source.indexOf(".mp4") !== -1 ||
        source.indexOf(".webm") !== -1 ||
        source.indexOf(".ogv") !== -1 ||
        source.indexOf(".mov") !== -1 ||
        source.indexOf(".mkv") !== -1 ||
        // .avi but not .avif (an image)
        /\.avi(?![a-z0-9])/.test(source) ||
        source.indexOf(".m4v") !== -1
      ) {
        return "video";
      } else if (
        source.indexOf(".png") !== -1 ||
        source.indexOf(".jpg") !== -1 ||
        source.indexOf(".jpeg") !== -1 ||
        source.indexOf(".webp") !== -1 ||
        source.indexOf(".avif") !== -1 ||
        source.indexOf(".bmp") !== -1
      ) {
        return "image";
      } else if (source.indexOf(".gif") !== -1) {
        return "gif";
      } else if (source.indexOf(".pdf") !== -1) {
        return "pdf";
      } else if (source.indexOf(".svg") !== -1) {
        return "svg";
      } else if (source.indexOf(".csv") !== -1) {
        return "csv";
      } else if (source.indexOf(".md") !== -1) {
        return "markdown";
      } else if (
        source.indexOf(".html") !== -1 ||
        source.indexOf(".htm") !== -1
      ) {
        return "html";
      } else if (/\.(kmz|kml|geojson|gpx)(?![a-z0-9])/.test(source)) {
        // map data files (geo-player)
        return "geo";
      } else if (source.indexOf(".pptx") !== -1) {
        // .pptx must be checked BEFORE the .ppt substring so it returns
        // "pptx" instead of falling through to "document" via .ppt.
        return "pptx";
      } else if (
        source.indexOf(".txt") !== -1 ||
        source.indexOf(".doc") !== -1 ||
        source.indexOf(".docx") !== -1 ||
        source.indexOf(".xls") !== -1 ||
        source.indexOf(".xlsx") !== -1 ||
        source.indexOf(".vtt") !== -1 ||
        source.indexOf(".ppt") !== -1
      ) {
        return "document";
      } else if (
        source.indexOf(".zip") !== -1 ||
        source.indexOf(".tar.gz") !== -1 ||
        source.indexOf(".tar") !== -1
      ) {
        return "archive";
      }
      // if it's external we can't assume what it actually is
      else if (
        globalThis.MediaBehaviors &&
        globalThis.MediaBehaviors.Video &&
        globalThis.MediaBehaviors.Video.getVideoType(source) != "external"
      ) {
        return "video";
      }
    }
    // no telling extension: fall back to the file's MIME type when we have it
    const mime =
      typeof guess.type === "string" ? guess.type.toLowerCase().trim() : "";
    if (mime === "image/gif") {
      return "gif";
    } else if (mime === "image/svg+xml") {
      return "svg";
    } else if (mime.startsWith("image/")) {
      return "image";
    } else if (mime.startsWith("audio/")) {
      return "audio";
    } else if (mime.startsWith("video/")) {
      return "video";
    } else if (mime === "application/pdf") {
      return "pdf";
    }
    // we don't know how to handle this so let's just
    // try ANYTHING that matches
    return "*";
  }
  /**
   * LitElement render
   */
  render() {
    return html` <slot></slot> `;
  }
  /**
   * convention
   */
  static get tag() {
    return "hax-store";
  }
  /**
   * Global toast bridge so we don't have to keep writing custom event
   */
  toast(
    message,
    duration = 2000,
    extras = {},
    classStyle = "capsule",
    closeText = this.t.close,
    eventCallback = null,
    slot = null,
  ) {
    // gets it all the way to the top immediately
    globalThis.dispatchEvent(
      new CustomEvent(this.toastShowEventName, {
        bubbles: true,
        composed: true,
        cancelable: true,
        detail: {
          text: message,
          duration: duration,
          classStyle: classStyle,
          closeText: closeText,
          eventCallback: eventCallback,
          slot: slot,
          ...extras,
        },
      }),
    );
  }
  /**
   * LitElement / popular convention
   */
  static get properties() {
    return {
      ...super.properties,
      /**
       * Local storage bridge
       */
      storageData: {
        type: Object,
      },
      platformConfig: {
        type: Object,
      },
      /**
       * Hax tray
       */
      haxTray: {
        type: Object,
      },
      /**
       * Hax cancel dialog
       */
      haxCancel: {
        type: Object,
      },
      /**
       * Hax autoloader element.
       */
      haxAutoloader: {
        type: Object,
      },
      /**
       * A list of all haxBodies that exist
       */
      haxBodies: {
        type: Array,
      },
      /**
       * An active placeholder item reference. This is used
       * for inline drag and drop event detection so that we
       * know what element replaces in context.
       */
      activePlaceHolder: {
        type: Object,
      },
      // we might not have this value, or we might have a specific way we want to handle this
      // other than just displaying the configuration of how to display this
      activePlaceHolderOperationType: {
        type: String,
      },
      /**
       * Possible appStore endpoint for loading in things dynamically.
       */
      appStore: {
        type: Object,
      },
      /**
       * Session object bridged in from a session method of some kind
       */
      sessionObject: {
        type: Object,
      },
      /**
       * skip the exit trap to prevent losing data
       */
      skipExitTrap: {
        type: Boolean,
      },

      /**
       * Available elements keyed by tagName and with
       * their haxProperties centrally registered.
       */
      elementList: {
        type: Object,
      },
      /**
       * Available hax stax which are just re-usable templates
       */
      staxList: {
        type: Array,
      },
      /**
       * Valid tag list, tag only and including primitives for a baseline.
       */
      validTagList: {
        type: Array,
      },
      /**
       * Valid tag list, tag only and including primitives for a baseline.
       */
      validGridTagList: {
        type: Array,
      },
      /**
       * Gizmo types which can be used to bridge apps to gizmos.
       */
      validGizmoTypes: {
        type: Array,
      },
      /**
       * Sandboxed environment test
       */
      _isSandboxed: {
        type: Boolean,
      },
      /**
       * Internal app store data property after request
       */
      __appStoreData: {
        type: Object,
      },
      ready: {
        type: Boolean,
      },
      /**
       * Support for deploy specific rewriting for things like JWTs
       */
      connectionRewrites: {
        type: Object,
      },
    };
  }
  /**
   * Local storage data changed; callback to store this data in user storage
   */
  _storageDataChanged(newValue) {
    if (newValue && this.ready && this.__storageDataProcessed) {
      localStorageSet("haxUserData", newValue);
    }
  }

  isSingleSlotElement(node) {
    let slots = Object.keys(this.slotsSchemaFromNode(node));
    return slots.length === 1 && slots[0].length === 0;
  }
  /**
   * If this is a text node or not so we know if the inline context
   * operations are valid.
   */
  isTextElement(node) {
    let tag;
    // resolve HAXelements vs nodes
    if (node != null && node.tagName) {
      tag = node.tagName.toLowerCase();
    } else if (node != null && node.tag) {
      tag = node.tag.toLowerCase();
    }
    if (tag && this.validTagList.includes(tag)) {
      if (
        [
          "p",
          "ol",
          "ul",
          "li",
          "dl",
          "dt",
          "dd",
          "a",
          "h1",
          "h2",
          "h3",
          "h4",
          "h5",
          "h6",
          "strike",
          "u",
          "b",
          "sub",
          "sup",
          "span",
          "mark",
          "kbd",
          "abbr",
          "i",
          "bold",
          "time",
          "cite",
          "em",
          "strong",
          "pre",
          "section",
          "blockquote",
          "code",
          "figure",
        ].includes(tag)
      ) {
        return true;
      }
    }
    return false;
  }
  /**
   * see if this is an inline element
   */
  isInlineElement(node) {
    let tag;
    // resolve HAXelements vs nodes
    if (node != null && node.tagName) {
      tag = node.tagName.toLowerCase();
    } else if (node != null && node.tag) {
      tag = node.tag.toLowerCase();
    } else if (typeof node === "string") {
      tag = node;
    }
    if (tag && this.validTagList.includes(tag)) {
      if (
        (this.haxSchemaFromTag(tag) &&
          this.haxSchemaFromTag(tag).meta &&
          this.haxSchemaFromTag(tag).meta.inlineOnly) ||
        [
          "a",
          "strike",
          "u",
          "b",
          "sub",
          "sup",
          "span",
          "code",
          "mark",
          "kbd",
          "time",
          "cite",
          "abbr",
          "i",
          "bold",
          "em",
          "strong",
        ].includes(tag)
      ) {
        return true;
      }
    }
    return false;
  }
  /**
   * test for being a valid grid plate, li is here because
   * nested lists make this really complicated
   */
  isGridPlateElement(node) {
    let tag;
    // resolve HAXelements vs nodes
    if (node && node.tagName) {
      tag = node.tagName.toLowerCase();
    } else if (node && node.tag) {
      tag = node.tag.toLowerCase();
    }
    if (tag && this.validGridTagList.includes(tag)) {
      return true;
    }
    // include schema-defined layouts (type: grid), not just primitive grid tags
    if (this.isLayoutElement(node)) {
      return true;
    }
    return false;
  }

  /**
   * test for being a valid layout based on `type: grid` in HAXProperties
   * @param {object} node custom element
   * @returns {boolean} whether custom element is layout
   */
  isLayoutElement(node) {
    let schema =
      !!node && !!node.tagName ? this.haxSchemaFromTag(node.tagName) || {} : {};
    return schema.type && schema.type === "grid";
  }

  /**
   * test for being a slot in a valid layout based on `type: grid` in parent's HAXProperties
   * @param {object} node custom element
   * @returns {boolean} whether custom element is slot in a layout
   */
  isLayoutSlot(node) {
    if (!node || !node.parentNode) return false;
    return this.isLayoutElement(node.parentNode);
  }

  /**
   * test for being thhe original <grid-plate> element
   * @param {object} node custom element
   * @returns {boolean} whether custom element is grid-plate
   */
  isOriginalGridPlate(node) {
    return !!node && node.tagName === "GRID-PLATE";
  }
  /**
   * gets schema for activeNode
   *
   * @returns {object} haxSchema for node
   * @memberof HaxStore
   */
  activeSchema() {
    return this.activeNode
      ? this.haxSchemaFromTag(this.activeNode.tagName)
      : undefined;
  }

  /**
   * gets schema for activeNode's parent
   *
   * @returns {object} haxSchema for parent node
   * @memberof HaxStore
   */
  activeParentSchema() {
    return this.activeNode && this.activeNode.parentNode
      ? this.haxSchemaFromTag(this.activeNode.parentNode.tagName)
      : undefined;
  }
  /**
   * provides metadata for slotted content of a given custom element
   *
   * @param {object} node ustom element with slots
   * @returns {object} Ex: {slotId: {...slotsSchemaFromNode, items: [slottedChild, slottedChild, etc.]}}
   * @memberof HaxStore
   */
  slottedContentByNode(node) {
    let slots = { ...(this.slotsSchemaFromNode(node) || {}) };
    if (!node) return slots;
    [...(node.children || [])].forEach((child) => {
      if (child.slot && child.slot !== "" && slots[child.slot]) {
        slots[child.slot].items = slots[child.slot].items || [];
        slots[child.slot].items.push(child);
      } else if ((!child.slot || child.slot === "") && slots[""]) {
        slots[""].items = slots[""].items || [];
        slots[""].items.push(child);
      }
    });
    return slots;
  }

  /**
   * provides metadata for slotted content of a given custom element
   *
   * @param {object} node custom element with slots
   * @returns {object} Ex: {slotId: {...node's haxSchema for slot, label: slot's title or id, editMode: properties to set slot in editMode, grid: parent node}
   * @memberof HaxStore
   */
  slotsSchemaFromNode(node) {
    if (!node || !node.tagName) return {};
    let slotsSchema = {},
      schema = this.haxSchemaFromTag(node.tagName || {}),
      slots = this.slotsFromSchema(schema);

    if (this.isOriginalGridPlate(node)) {
      let layout = node.layout || "1-1-1-1";
      layout.split("-").map((item, num) => {
        slots.push({
          slot: `col-${num + 1}`,
          title: `Column ${num + 1}`,
          excludedSlotWrappers: ["grid-plate"],
        });
      });
    }
    slots.forEach((slot) => {
      //need to empty this
      slot.items = undefined;
      slot.label = slot.title || slot.slot;
      slot.editMode = { ...schema.editMode, ...slot.editMode };
      slot.grid = node;
      if (!!slot.slot || slot.slot === "") slotsSchema[slot.slot] = slot;
    });
    return slotsSchema;
  }
  /**
   * gets a single slot's schema
   *
   * @param {object} node custom element with slots
   * @param {string} slotId unique id for slot
   * @returns
   * @memberof HaxStore
   */
  schemaBySlotId(node, slotId) {
    return (this.slotsSchemaFromNode(node) || {})[slotId];
  }

  /**
   * Notice _appStore changed.
   */
  _appStoreChanged(newValue, oldValue) {
    // if we have an endpoint defined, pull it
    if (newValue && oldValue) {
      // support having the request or remote loading
      // depending on the integration type
      if (newValue.url && !newValue.apps && this.shadowRoot) {
        this.loadAppStoreFromRemote();
      } else {
        // directly injected json object into the DOM
        this.__appStoreData = newValue;
      }
    }
  }

  /**
   * Load and attach items from the app store.
   */
  async _loadAppStoreData(appDataResponse) {
    // the ready timer, edit mode turning on and forceAppStoreLoad can each
    // start a load while another is still importing; one at a time, or
    // every app and stax registers twice (two identical upload targets)
    if (this.__appStoreLoading) {
      return this.__appStoreLoading;
    }
    this.__appStoreLoading = this._loadAppStoreDataNow(appDataResponse);
    try {
      return await this.__appStoreLoading;
    } finally {
      this.__appStoreLoading = null;
    }
  }
  async _loadAppStoreDataNow(appDataResponse) {
    if (appDataResponse != null) {
      let items = {};
      // autoload elements
      if (typeof appDataResponse.autoloader !== typeof undefined) {
        // ensure the list is in the right order so we can async dynamic imports
        // regardless of if its an array or object of values in the right format
        // force this to be an object
        appDataResponse.autoloader = Object.assign(
          {},
          appDataResponse.autoloader,
        );
        for (let i in appDataResponse.autoloader) {
          let CEname = i;
          let CEimport = appDataResponse.autoloader[i];
          // helps support array or object based app store spec
          // array was originally in the standard so this lets us support both
          if (!isNaN(CEname)) {
            CEname = appDataResponse.autoloader[i];
            CEimport = `@haxtheweb/${CEname}/${CEname}.js`;
          }
          // support for element response shipping w/ the UI for the element
          // this allows backends to define haxSchema at run time!
          if (typeof CEimport !== "string") {
            // definition over the wire
            if (CEimport.haxProperties) {
              this.setHaxProperties(
                appDataResponse.autoloader[i].haxProperties,
                CEname,
              );
            }
            CEimport = appDataResponse.autoloader[i].import;
          }
          // force this into the valid tag list so early paints will
          // correctly include the tag without filtering it out incorrectly
          this.validTagList.push(CEname);
          items[CEname] = CEimport;
        }
      }
      // load apps automatically
      if (typeof appDataResponse.apps !== typeof undefined) {
        let apps = appDataResponse.apps;
        for (let i = 0; i < apps.length; i++) {
          if (!this.platformAllows("onlineMedia")) {
            if (!Object.hasOwn(apps[i].connection.operations, "add")) continue;
          }

          let app = globalThis.document.createElement("hax-app");
          app.data = apps[i];
          this.appendChild(app);
        }
      }
      // load in stax dynamically
      if (typeof appDataResponse.stax !== typeof undefined) {
        let staxs = appDataResponse.stax;
        for (let i = 0; i < staxs.length; i++) {
          let stax = globalThis.document.createElement("hax-stax");
          stax.data = staxs[i];
          this.appendChild(stax);
        }
      }

      this.dispatchEvent(
        new CustomEvent("hax-store-app-store-loaded", {
          bubbles: true,
          cancelable: true,
          composed: true,
          detail: true,
        }),
      );
      // now process the dynamic imports
      await this._handleDynamicImports(items, this.haxAutoloader);

      this.appStoreLoaded = true;
      // every block's schema is in: anything built from blocks (templates)
      // can be checked against the full list now
      globalThis.dispatchEvent(
        new CustomEvent("hax-store-blocks-loaded", { detail: true }),
      );
    }
  }
  /**
   * Where an app store element is imported from, or null when it may not be.
   * A HAXcms plugin's block arrives as an absolute URL on this site
   * (haxcms-plugins spec/07 8.3) and is imported as given.
   * Security: the app store is JSON a site can point anywhere, so a
   * cross-origin module only comes from an origin we trust (or that the app
   * store explicitly opted into, see isAllowedExternalImport).
   */
  _elementImportPath(item, basePath) {
    if (this.isExternalURLImport(item)) {
      return this.isAllowedExternalImport(item) ? item : null;
    }
    return this.isSameOriginURLImport(item) ? item : `${basePath}${item}`;
  }
  /**
   * Handle all the dynamic imports of things told to autoload
   * This ensures we get the definitions quickly as far as
   * what is a safe / valid tag above but then we import in a way
   * that allows us to correctly associate the hax schema to where
   * it came from.
   */
  async _handleDynamicImports(items, haxAutoloader) {
    let basePath =
      new URL("./hax-store.js", import.meta.url).href + "/../../../../";
    if (globalThis.WCGlobalBasePath) {
      basePath = globalThis.WCGlobalBasePath;
    }
    this.__elementImportPaths = this.__elementImportPaths || {};
    // start every download now; the loop below still waits for and registers
    // them one at a time in the app store's order. Without this each element
    // waited a full round trip for the one before it.
    for (const i in items) {
      if (!globalThis.customElements.get(i)) {
        const early = this._elementImportPath(items[i], basePath);
        if (early) {
          // a failure is reported by the import in the loop
          import(early).catch(() => {});
        }
      }
    }
    for (let i in items) {
      // remember where each element came from so its package locales
      // can be found later (see _packageLocalesPath)
      if (typeof items[i] === "string") {
        this.__elementImportPaths[i] =
          this.isExternalURLImport(items[i]) ||
          this.isSameOriginURLImport(items[i])
            ? items[i]
            : `${basePath}${items[i]}`;
      }
      // try to skip an import
      if (globalThis.customElements.get(i)) {
        if (globalThis.customElements.get(i).haxProperties) {
          this.setHaxProperties(
            globalThis.customElements.get(i).haxProperties,
            i,
          );
        } else {
          // edge case of no definition
          try {
            let tmpEl = globalThis.document.createElement(i);
            haxAutoloader.appendChild(tmpEl);
          } catch {
            // intentionally empty
          }
        }
      } else {
        const importPath = this._elementImportPath(items[i], basePath);
        if (!importPath) {
          console.warn(
            `hax-store: refusing to import ${i} from ${items[i]}; external origin is not allow-listed`,
          );
          continue;
        }
        // we have to import and then respond to it being imported by checking again
        await import(importPath)
          .then((_response) => {
            // see if it imported now
            if (
              globalThis.customElements.get(i) &&
              globalThis.customElements.get(i).haxProperties
            ) {
              this.setHaxProperties(
                globalThis.customElements.get(i).haxProperties,
                i,
              );
            } else {
              // edge case of no definition
              haxAutoloader.appendChild(globalThis.document.createElement(i));
            }
          })
          .catch((error) => {
            /* Error handling */
            console.warn(error);
            // also try putting it in the autoloader and hope for the best
            haxAutoloader.appendChild(globalThis.document.createElement(i));
          });
      }
    }
  }
  /**
   * Is this an absolute URL on this page's own origin (a plugin's file
   * served by the site), rather than a path relative to the build?
   * @param {string} string
   * @returns {boolean}
   */
  isSameOriginURLImport(string) {
    try {
      return new URL(string).origin === location.origin;
    } catch {
      return false;
    }
  }
  isExternalURLImport(string) {
    let url;

    try {
      url = new URL(string);
    } catch {
      return false;
    }

    return new URL(url).origin !== location.origin;
  }
  /**
   * External origins that app store autoloader entries may import code
   * from. The page's own origin is always allowed (see isExternalURLImport);
   * everything else has to be an https URL on one of these hosts, unless
   * the app store sets `allowExternalImports: true`.
   * @returns {Array<string>} host names (subdomains match too)
   */
  static get allowedExternalImportHosts() {
    return ["cdn.hax.cloud", "cdn.webcomponents.psu.edu"];
  }
  /**
   * Is this cross-origin module URL allowed to be imported?
   * @param {string} string absolute URL
   * @returns {boolean}
   */
  isAllowedExternalImport(string) {
    if (this.appStore && this.appStore.allowExternalImports === true) {
      return true;
    }
    let url;
    try {
      url = new URL(string);
    } catch {
      return false;
    }
    if (url.protocol !== "https:") {
      return false;
    }
    const hosts = HaxStore.allowedExternalImportHosts;
    if (globalThis.WCGlobalBasePath) {
      // the configured CDN for this site is trusted by definition
      try {
        const cdn = new URL(globalThis.WCGlobalBasePath, location.href);
        if (cdn.protocol === "https:") {
          hosts.push(cdn.hostname);
        }
      } catch {
        // not a URL, same-origin path
      }
    }
    return urlHostMatches(url.href, hosts);
  }
  async _loadActiveDesignSystemIntegrations() {
    if (
      !globalThis.DesignSystemManager ||
      typeof globalThis.DesignSystemManager.requestAvailability !== "function"
    ) {
      return;
    }
    const manager = globalThis.DesignSystemManager.requestAvailability();
    if (
      !manager ||
      typeof manager.loadActiveSystemIntegrations !== "function"
    ) {
      return;
    }
    let isAuthenticated = true;
    if (
      globalThis.HAXCMS &&
      globalThis.HAXCMS.instance &&
      globalThis.HAXCMS.instance.store &&
      typeof globalThis.HAXCMS.instance.store.isLoggedIn !== "undefined"
    ) {
      isAuthenticated = !!globalThis.HAXCMS.instance.store.isLoggedIn;
    }
    await manager.loadActiveSystemIntegrations({
      editMode: !!this.editMode,
      isAuthenticated,
    });
  }
  _editModeChanged(newValue) {
    // trap for very slow loading environments that might miss on initial setup timing
    if (
      newValue &&
      !this.appStoreLoaded &&
      this.__appStoreData &&
      this.haxAutoloader
    ) {
      clearTimeout(this.__readyToProcessAppStoreData);
      this._loadAppStoreData(this.__appStoreData);
    }
    // also try force loading if we don't have app store data but do have appStore config
    else if (
      newValue &&
      !this.appStoreLoaded &&
      this.appStore &&
      this.appStore.url &&
      this.haxAutoloader
    ) {
      this.forceAppStoreLoad();
    }
    if (newValue) {
      this._loadActiveDesignSystemIntegrations();
    }
  }
  async _globalPreferencesChanged(newValue) {
    // regardless of what it is, reflect it globally but only after setup
    if (this.__storageDataProcessed && newValue && this.ready) {
      let storageData = this.storageData;
      // ensure storageData is an object
      if (typeof storageData === "string") {
        storageData = JSON.parse(storageData);
      }
      storageData.globalPreferences = newValue;
      this.storageData = storageData;
      this._storageDataChanged(this.storageData);
      // only translate if we are ready, and editing, and have a language other than default
      if (HAXStore.editMode) {
        clearTimeout(this._debounceLang);
        // debounce helps prevent flooding based on this variable being updated
        // we also don't need to instantly update language as it's an aggressive action
        // so this 100ms delay helps quiet this down
        this._debounceLang = setTimeout(async () => {
          // run through language matches as necessary to translate haxProperties definitions
          for (let i in this.elementList) {
            let el = this.elementList[i];
            // run through translations to see if we have any
            // apply as necessary; abstract out the current translation thing to be reused
            el = await this.attemptGizmoTranslation(i, el);
            this.elementList[i] = el;
          }
          this.gizmoList.forEach((el) => {
            // if a title / description exists; "translate" it to match what came across
            if (this.elementList[el.tag].gizmo.title) {
              el.title = this.elementList[el.tag].gizmo.title;
            }
            if (this.elementList[el.tag].gizmo.description) {
              el.description = this.elementList[el.tag].gizmo.description;
            }
          });
        }, 100);
      }
    }
  }
  updated(changedProperties) {
    if (super.updated) {
      super.updated(changedProperties);
    }
    changedProperties.forEach((oldValue, propName) => {
      if (propName == "appStore" && this[propName]) {
        this._appStoreChanged(this[propName], oldValue);
      }
      // composite observation; like the edit mode and forceAppStoreLoad
      // triggers, only until the app store has loaded. A second response
      // landing after that (two fetches on a cold load) would register
      // every app and stax again
      if (
        ["ready", "__appStoreData", "haxAutoloader"].includes(propName) &&
        this.ready &&
        this.__appStoreData &&
        this.haxAutoloader &&
        !this.appStoreLoaded
      ) {
        clearTimeout(this.__readyToProcessAppStoreData);
        this.__readyToProcessAppStoreData = setTimeout(() => {
          this._loadAppStoreData(this.__appStoreData);
        }, 0);
      }
      if (["haxAutoloader", "haxTray", "haxCancel"].includes(propName)) {
        // allow this to verify if everything is here or not
        clearTimeout(this.__storeReady);
        this.__storeReady = setTimeout(() => {
          this._storePiecesAllHere(
            this.haxAutoloader,
            this.activeHaxBody,
            this.haxTray,
            this.haxCancel,
          );
        }, 0);
      }
    });
  }
  _calculateActiveGizmo(activeNode) {
    if (activeNode == null || !activeNode.tagName) {
      return null;
    }
    for (let gizmoposition in this.gizmoList) {
      let gizmo = this.gizmoList[gizmoposition];
      if (gizmo.tag === activeNode.tagName.toLowerCase()) {
        return gizmo;
      }
    }
  }
  /**
   * generate appstore query
   */
  loadAppStoreFromRemote() {
    if (!this.appStore || typeof this.appStore !== "object") {
      return;
    }
    const appStoreParams =
      this.appStore.params && typeof this.appStore.params === "object"
        ? { ...this.appStore.params }
        : {};
    const appStoreHeaders =
      this.appStore.headers && typeof this.appStore.headers === "object"
        ? { ...this.appStore.headers }
        : {};
    const siteToken = appStoreParams.site_token
      ? String(appStoreParams.site_token).trim()
      : appStoreParams.siteToken
        ? String(appStoreParams.siteToken).trim()
        : "";
    if (
      siteToken !== "" &&
      !Object.prototype.hasOwnProperty.call(
        appStoreHeaders,
        "X-HAXCMS-Site-Token",
      ) &&
      !Object.prototype.hasOwnProperty.call(
        appStoreHeaders,
        "x-haxcms-site-token",
      )
    ) {
      appStoreHeaders["X-HAXCMS-Site-Token"] = siteToken;
    }
    delete appStoreParams.site_token;
    delete appStoreParams.siteToken;
    const searchParams = new URLSearchParams(appStoreParams);
    const queryString = searchParams.toString();
    let url =
      this.appStore.url && typeof this.appStore.url === "string"
        ? this.appStore.url
        : "";
    if (queryString !== "") {
      const bindingChar = url.indexOf("?") >= 0 ? "&" : "?";
      url += `${bindingChar}${queryString}`;
    }
    if (url === "") {
      return;
    }
    // the appStore setting and edit mode turning on (via forceAppStoreLoad)
    // can both ask before the first response lands; one request per url
    if (this.__appStoreFetchingUrl === url) {
      return;
    }
    this.__appStoreFetchingUrl = url;
    fetch(url, {
      method: this.method,
      headers: appStoreHeaders,
    })
      .then((response) => {
        if (response.ok) return response.json();
      })
      .then((json) => {
        this.__appStoreData = json;
      })
      .finally(() => {
        if (this.__appStoreFetchingUrl === url) {
          this.__appStoreFetchingUrl = null;
        }
      });
  }
  /**
   * Check if a platform capability is allowed
   * Defaults to true if platformConfig is not explicitly defined
   * @param {string} capability - Feature or Block name (e.g., 'delete', 'addPage', 'h4', 'inline-audio')
   * @returns {boolean} Whether the capability is allowed
   */
  platformAllows(capability) {
    if (!this.platformConfig || typeof this.platformConfig !== "object") {
      return true; // No restrictions if no platform config
    }
    const supportedFeatures =
      this.platformConfig.__supportedFeatures &&
      typeof this.platformConfig.__supportedFeatures.has === "function"
        ? this.platformConfig.__supportedFeatures
        : new Set();
    const features =
      this.platformConfig.features &&
      typeof this.platformConfig.features === "object"
        ? this.platformConfig.features
        : {};

    // If the capability is in the list of accepted features, evaluate as feature
    // If not defined, default to true (allowed), if it is defined, use its value
    if (supportedFeatures.has(capability)) {
      return features[capability] !== false;
    }

    if (this.platformConfig.allowedBlocks === null) {
      return false;
    }

    const hasExplicitAllowedBlocks =
      this.platformConfig.allowedBlocks &&
      typeof this.platformConfig.allowedBlocks.size === "number" &&
      this.platformConfig.allowedBlocks.size > 0;
    if (!hasExplicitAllowedBlocks) {
      return true;
    }

    // Non-feature capabilities are treated as explicit block allow-list entries.
    return this.platformConfig.allowedBlocks.has(capability);
  }
  /**
   * Whether this site hides a text toolbar tool (hax-toolbar-tools.js)
   * @param {string} id
   * @returns {boolean}
   */
  toolbarToolHidden(id) {
    const hidden = this.platformConfig && this.platformConfig.hiddenButtons;
    return !!hidden && hidden.includes(id);
  }
  /**
   * Evaluates whether to enable a feature based on the current audience in platformConfig
   * @param {string} expectedAudience - Audience name to compare against (e.g., 'novice', 'advanced', 'expert')
   * @returns {boolean} Whether the parameter matches the current audience
   */
  isPlatformAudience(expectedAudience) {
    if (!this.platformConfig || typeof this.platformConfig !== "object") {
      return "expert" === expectedAudience; // Default to expert mode if there's no platformConfig
    }
    return this.platformConfig.audience === expectedAudience;
  }
  /**
   * ready life cycle
   */
  firstUpdated(changedProperties) {
    if (super.firstUpdated) {
      super.firstUpdated(changedProperties);
    }
    // set this global flag so we know it's safe to start trusting data
    // that is written to global preferences / storage bin
    setTimeout(() => {
      this.__storageDataProcessed = true;
      if (this.storageData.globalPreferences) {
        this.write(
          "globalPreferences",
          this.storageData.globalPreferences,
          this,
        );
      }
    }, 0);
  }
  _storePiecesAllHere(haxAutoloader, activeHaxBody, haxTray, haxCancel) {
    if (!this.ready && activeHaxBody && haxAutoloader && haxTray && haxCancel) {
      // send that hax store is ready to go so now we can setup the rest
      this.dispatchEvent(
        new CustomEvent("hax-store-ready", {
          bubbles: true,
          cancelable: false,
          composed: true,
          detail: true,
        }),
      );
      // normalize the rich text editor prompts w/ the rest of HAX
      let rtep = globalThis.RichTextEditorPrompt.requestAvailability();
      if (rtep) {
        rtep.shadowRoot.querySelector("#formfields").schematizer =
          HaxSchematizer;
        rtep.shadowRoot.querySelector("#formfields").elementizer =
          HaxElementizer;
      }
      // these operations can be hidden in CMS environments
      if (haxTray.shadowRoot.querySelector("#haxcancelbutton")) {
        // associate the cancel button in the tray to the dialog
        haxCancel.shadowRoot
          .querySelector("#dialog")
          .associateEvents(
            haxTray.shadowRoot.querySelector("#haxcancelbutton"),
          );
        if (haxCancel.shadowRoot.querySelector("#dialog")) {
          globalThis.addEventListener(
            "simple-modal-confirmed",
            this._handleConfirmCancel.bind(this),
          );
        }
      }
      // an element's Frame button (block toolbar) opens the image framing
      // dialog; the image-framing field opens the same one
      globalThis.addEventListener(
        "hax-image-framing-open",
        this._openImageFraming.bind(this),
      );
      this.ready = true;
      // load previously stored user preferences from local storage
      try {
        let globalData = localStorageGet("haxUserData", {});
        this.storageData = globalData;
        this._storageDataChanged(this.storageData);
      } catch {
        // intentionally empty
      }
      // register built in primitive definitions
      this._buildPrimitiveDefinitions();
    }
  }
  /**
   * Frame an element's photo for each screen size from its toolbar, then
   * write the framing and focal point back and refresh its settings
   */
  async _openImageFraming(e) {
    const detail = e && e.detail ? e.detail : {};
    const el = detail.element;
    if (!el || !this.editMode) return;
    const property = detail.property || "framing";
    const { ImageFramingDialog } = await import("./image-framing-dialog.js");
    const gizmo =
      this.activeNode === el && this.activeGizmo ? this.activeGizmo : null;
    const result = await ImageFramingDialog.open({
      element: el,
      source: el.source || el.src || "",
      framing: el[property] || "",
      focalX: el.focalX,
      focalY: el.focalY,
      frames: typeof el.framingFrames === "function" ? el.framingFrames() : [],
      title: gizmo && gizmo.title ? gizmo.title : "",
      size:
        globalThis.matchMedia &&
        globalThis.matchMedia("(max-width: 599px)").matches
          ? "sm"
          : "lg",
    });
    if (!result) return;
    el[property] = result.framing;
    if (result.framing) {
      el.setAttribute(property, result.framing);
    } else {
      el.removeAttribute(property);
    }
    el.focalX = result.focalX;
    el.focalY = result.focalY;
    el.setAttribute("focal-x", result.focalX);
    el.setAttribute("focal-y", result.focalY);
    if (
      this.activeNode === el &&
      typeof this.refreshActiveNodeForm === "function"
    ) {
      await this.refreshActiveNodeForm();
    }
  }
  _handleConfirmCancel(e) {
    if (
      e.detail.invokedBy ===
      this.haxTray.shadowRoot.querySelector("#haxcancelbutton")
    ) {
      // the discarded block is not selected any more (#3542 D1)
      this.activeNode = null;
      this.editMode = false;
      this.dispatchEvent(
        new CustomEvent("hax-cancel", {
          bubbles: true,
          composed: true,
          cancelable: false,
          detail: e.detail,
        }),
      );
    }
  }

  /**
   * Position cursor at the start of the position of the requested node
   */
  _positionCursorInNode(node, position = 0) {
    this.activeHaxBody.positionContextMenus();
    let range = globalThis.document.createRange();
    let sel = this.getSelection();
    range.setStart(node, position);
    range.collapse(true);
    sel.removeAllRanges();
    sel.addRange(range);
    return range;
  }
  /**
   * Re-apply editable / data-hax-ray state for inline insertion contexts.
   * This is intentionally called from inline insert paths so it does not
   * depend on MutationObserver timing or ignore-activation state.
   */
  _rehydrateInlineEditableState(node = null) {
    if (!this.editMode || !this.activeHaxBody) {
      return;
    }
    let root = node;
    if (!root) {
      let range = this.getRange();
      if (range && range.commonAncestorContainer) {
        root = range.commonAncestorContainer;
      }
    }
    if (!root) {
      root = this.activeNode;
    }
    if (!root) {
      return;
    }
    if (
      root.nodeType !== globalThis.Node.ELEMENT_NODE &&
      root.parentNode &&
      root.parentNode.tagName
    ) {
      root = root.parentNode;
    }
    if (!root || !root.tagName) {
      return;
    }
    if (
      this.isInlineElement(root) &&
      root.parentNode &&
      root.parentNode.tagName &&
      this.isTextElement(root.parentNode)
    ) {
      root = root.parentNode;
    }
    if (
      root !== this.activeHaxBody &&
      !this.activeHaxBody.contains(root) &&
      this.activeNode &&
      this.activeNode.tagName &&
      this.activeHaxBody.contains(this.activeNode)
    ) {
      root = this.activeNode;
    }
    if (root !== this.activeHaxBody && !this.activeHaxBody.contains(root)) {
      return;
    }
    let nodes = [root];
    if (root.querySelectorAll) {
      nodes = [...nodes, ...root.querySelectorAll("*")];
    }
    for (let i = 0; i < nodes.length; i++) {
      let current = nodes[i];
      if (
        current &&
        current.tagName &&
        this.activeHaxBody._validElementTest(current, true)
      ) {
        this.activeHaxBody.__applyNodeEditableStateWhenReady(current, true);
      }
    }
  }
  /**
   * Whether the page being edited has changes: something on its undo
   * history. Opening a page for editing and leaving it untouched must not
   * ask "Leave site?" (an editor with no undo history to read still asks).
   */
  _hasUnsavedEdits() {
    // whoever keeps the page's saved copy (HAXcms) knows best: its answer
    // compares the content, which opening the page does not change
    if (typeof this.hasUnsavedEditsCheck === "function") {
      const answer = this.hasUnsavedEditsCheck();
      if (typeof answer === "boolean") {
        return answer;
      }
    }
    const body = this.activeHaxBody;
    if (
      body &&
      body.undoStack &&
      typeof body.undoStack.canUndo === "function"
    ) {
      return body.undoStack.canUndo();
    }
    return true;
  }
  /**
   * Before the browser closes / changes paths, ask if they are sure they want to leave
   */
  _onBeforeUnload(_e) {
    // ensure we don't leave DURING edit mode with changes
    if (!this.skipExitTrap && this.editMode && this._hasUnsavedEdits()) {
      return "Are you sure you want to leave? Your work will not be saved!";
    }
  }
  /**
   * detect base64 object
   */
  isBase64(str) {
    try {
      return btoa(atob(str)) == str;
    } catch {
      return false;
    }
  }
  retrieveImageFromClipboardAsBlob(pasteEvent, callback) {
    if (pasteEvent.clipboardData == false) {
      if (typeof callback === "function") {
        return callback(undefined);
      }
    }
    let items = pasteEvent.clipboardData.items;
    if (items == null) {
      if (typeof callback === "function") {
        return callback(undefined);
      }
    }
    for (let i = 0; i < items.length; i++) {
      // Skip content if not image
      if (items[i].type.indexOf("image") === -1) continue;
      // Retrieve image on clipboard as blob
      let blob = items[i].getAsFile();

      if (typeof callback === "function") {
        return callback(blob);
      }
    }
  }

  // normalize this functionality with what we preovide in the View Source based method
  _onCommand(e) {
    if (e.detail.command && e.detail.command === "removeFormat") {
      // eslint-disable-next-line haxtheweb-html/unsanitized-html-sink -- stripMSWord of the node's own live markup; it only removes formatting
      this.activeNode.innerHTML = stripMSWord(this.activeNode.innerHTML);
    }
    // @todo this will help with keeping styling and slot in some situation
    // there's still something odd w/ ul/ol in grids that will need explored.
    if (e.detail.command && e.detail.command === "formatBlock") {
      // If we don't have an active node, there's nothing to preserve
      if (!this.activeNode) {
        return;
      }
      const originalNode = this.activeNode;
      const dataset = { ...originalNode.dataset };
      const slot = originalNode.slot;
      // Preserve selected non-HAX attributes (styling, ids, and non-hax data-*).
      const preservedAttributes = {};
      if (originalNode.attributes) {
        Array.from(originalNode.attributes).forEach((attr) => {
          const name = attr.name;
          const value = attr.value;
          // Skip HAX internals; focus on authoring-relevant styling/state
          if (
            name === "class" ||
            name === "style" ||
            name === "id" ||
            (name.indexOf("data-") === 0 && name.indexOf("data-hax") !== 0)
          ) {
            preservedAttributes[name] = value;
          }
        });
      }
      // the delay allows HAX / the browser to switch the element and insert
      // where it used to be, after which point we can quickly set the
      // primitives that get lost otherwise, as this is handled by the
      // browser to do the text editing transform as opposed to HAX
      // directly like web components get :)
      setTimeout(() => {
        const newNode = this.activeNode;
        if (!newNode) {
          return;
        }
        // Restore data-* values that are not HAX internals
        for (let i in dataset) {
          if (!i.startsWith("hax")) {
            newNode.dataset[i] = dataset[i];
          }
        }
        // if it had a slot, ensure we maintain that
        if (slot) {
          newNode.setAttribute("slot", slot);
        }
        // Re-apply preserved attributes (class, style, id, non-hax data-*)
        Object.keys(preservedAttributes).forEach((name) => {
          const value = preservedAttributes[name];
          if (name === "class") {
            const existing = (newNode.getAttribute("class") || "")
              .split(/\s+/)
              .filter((c) => c);
            const incoming = value.split(/\s+/).filter((c) => c);
            const merged = existing.slice(0);
            incoming.forEach((cls) => {
              if (merged.indexOf(cls) === -1) {
                merged.push(cls);
              }
            });
            if (merged.length > 0) {
              newNode.setAttribute("class", merged.join(" "));
            } else {
              newNode.removeAttribute("class");
            }
          } else {
            newNode.setAttribute(name, value);
          }
        });
        // Ensure the newly formatted block is still a live HAX text element:
        // make it editable, re-apply drag/drop + data-hax-ray, and ensure
        // focus / activeNode state are in sync with the new block.
        if (this.editMode && this.isTextElement(newNode)) {
          newNode.setAttribute("contenteditable", true);
          if (this.activeHaxBody) {
            // Apply full editable / drag-drop state, waiting for any
            // custom element upgrade if needed.
            this.activeHaxBody.__applyNodeEditableStateWhenReady(newNode, true);
            // Re-run HAX focus logic so context menus and activeNode
            // tracking are aligned with the converted block.
            this.activeHaxBody.__focusLogic(newNode);
          }
        }
      }, 0);
    }
    if (
      e.detail.command &&
      ["wrapRange", "createLink", "unlink", "insertHTML"].includes(
        e.detail.command,
      )
    ) {
      setTimeout(() => {
        this._rehydrateInlineEditableState();
      }, 0);
    }
  }
  /**
   * Intercept paste event and clean it up before inserting the contents
   */
  async _onPaste(e) {
    if (
      // only apply if we're editing, othewise don't listen
      this.editMode &&
      // ensure we're not in the surrounding UI elements that allow pasting
      !["HAX-TRAY", "BODY", "SIMPLE-MODAL", "SUPER-DAEMON"].includes(
        globalThis.document.activeElement.tagName,
      ) &&
      // special test for the table editor as it's a rare element that can accept text
      this.activeNode &&
      this.activeNode.tagName !== "EDITABLE-TABLE"
    ) {
      // only perform this on a text element that is active
      // otherwise inject a P so we can paste into it
      if (this.isTextElement(this.activeNode)) {
        // intentionally empty
      } else {
        this.activeNode = this.activeHaxBody.haxInsert("p", "", {});
      }
      let pasteContent = "";
      let originalContent = "";
      // intercept paste event
      if (e.clipboardData || e.originalEvent.clipboardData) {
        pasteContent = (e.originalEvent || e).clipboardData.getData(
          "text/html",
        );
        // if it is purely plain text it could fail to come across as HTML and be empty
        if (pasteContent == "") {
          pasteContent = (e.originalEvent || e).clipboardData.getData("text");
        }
      } else if (globalThis.clipboardData) {
        pasteContent = globalThis.clipboardData.getData("Text");
      }
      pasteContent = pasteContent.trim();
      // clear empty span tags that can pop up
      pasteContent = pasteContent.replace(/<span>\s*?<\/span>/g, " ");
      //remove styling
      pasteContent = stripInlineStyleAttributes(pasteContent);
      // clean up div tags that can come in from contenteditable pastes
      // p tags make more sense in the content area
      pasteContent = pasteContent.replace(/<div/g, "<p");
      pasteContent = pasteContent.replace(/<\/div>/g, "</p>");
      originalContent = pasteContent;

      // Check for markdown FIRST (before any other processing)
      // Get the plain text content for markdown detection
      let textContent = "";
      if (e.clipboardData || e.originalEvent.clipboardData) {
        textContent =
          (e.originalEvent || e).clipboardData.getData("text/plain") || "";
      } else if (globalThis.clipboardData) {
        textContent = globalThis.clipboardData.getData("Text") || "";
      }

      // If we detect markdown, prevent default and convert immediately
      if (
        textContent &&
        textContent.length > 0 &&
        textContent.length < 100000 &&
        detectMarkdown(textContent)
      ) {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();

        try {
          const markdownHTML = await markdownToHTML(textContent);
          if (markdownHTML && markdownHTML !== textContent) {
            pasteContent = markdownHTML;
            originalContent = pasteContent;
          }
        } catch (error) {
          console.warn("Failed to convert markdown to HTML:", error);
          // Continue with original content if markdown conversion fails
        }
      }
      // Performance-aware paste handling: check quick binary/blob tests
      // look for base64 like copy and paste of an image from clipboard
      else if (this.isBase64(originalContent)) {
        // stop normal paste
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        return this.retrieveImageFromClipboardAsBlob(e, (imageBlob) => {
          // If there's an image, display it in the canvas
          if (imageBlob) {
            let URLObj = globalThis.URL;
            let img = globalThis.document.createElement("img");
            // turn blob into a url to visualize locally, this is just temporary
            const blobUrl = URLObj.createObjectURL(imageBlob);
            img.onload = () => URLObj.revokeObjectURL(blobUrl);
            img.onerror = () => URLObj.revokeObjectURL(blobUrl);
            img.src = blobUrl;
            this.activeNode.parentNode.insertBefore(
              img,
              this.activeNode.nextElementSibling,
            );
            for (let i in e.clipboardData.items) {
              // generate a file name if one doesn't exist
              if (
                !e.clipboardData.items[i].name &&
                e.clipboardData.items[i].type
              ) {
                e.clipboardData.items[i].name =
                  "image-" +
                  Math.floor(Date.now() / 1000) +
                  e.clipboardData.items[i].type.replace("image/", ".");
              }
            }
            // cannot believe this actually works
            e.dataTransfer = e.clipboardData;
            // refernece of what to replace; this way while uploading, we still see
            // what we pasted and it's in place. It'll gracefully switch over to the
            // real file reference once it finishes uploading
            e.placeHolderElement = img;
            // fire this specialized event up so things like HAX can intercept
            this.dispatchEvent(
              new CustomEvent("place-holder-file-drop", {
                bubbles: true,
                cancelable: true,
                composed: true,
                detail: e,
              }),
            );
            return img;
          }
          return false;
        });
      }
      // we have a "file" paste
      else if (
        e.clipboardData &&
        e.clipboardData.files &&
        e.clipboardData.files.length > 0
      ) {
        // stop normal paste
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        // generate a place holder p tag to replace on upload
        let p = this.activeHaxBody.haxInsert("p", "", {});
        // cannot believe this actually works
        e.dataTransfer = e.clipboardData;
        for (let i in e.clipboardData.files) {
          // generate a file name if one doesn't exist
          if (!e.clipboardData.files[i].name && e.clipboardData.files[i].type) {
            e.clipboardData.files[i].name =
              "image-" +
              Math.floor(Date.now() / 1000) +
              e.clipboardData.files[i].type.replace("image/", ".");
          }
        }
        // refernece of what to replace; this way while uploading, we still see
        // what we pasted and it's in place. It'll gracefully switch over to the
        // real file reference once it finishes uploading
        e.placeHolderElement = p;
        // fire this specialized event up so things like HAX can intercept
        this.dispatchEvent(
          new CustomEvent("place-holder-file-drop", {
            bubbles: true,
            cancelable: true,
            composed: true,
            detail: e,
          }),
        );
      }

      // detect word garbage
      let inlinePaste = false;
      // the string to import as sanitized by hax
      let newContent = "";
      // verify this is HTML prior to treating it as such
      // HTML pasting to ensure it's clean is very slow
      // Clean paste content FIRST before any processing
      // Normalize Google Docs / Notion clipboard HTML (unwrap fake-bold <b>
      // and <span> wrappers) BEFORE stripMSWord, whose regex span-stripping
      // is fragile on nested spans.
      pasteContent = normalizeClipboardHTML(pasteContent);
      pasteContent = stripMSWord(pasteContent);
      // normalize curly "smart" quotes (Word / GDocs) to straight ASCII
      // quotes so content renders and encodes consistently across platforms
      pasteContent = normalizeTypography(pasteContent);

      // security: never write the raw clipboard markup into a node that
      // belongs to the live document, even a detached one: the browser
      // fetches <img src> and fires inline handlers (onerror, onload) the
      // moment innerHTML is set, and stripMSWord only strips script/style.
      // Parse in an inert document and sanitize first, then adopt the
      // already-safe nodes so the structure checks below see the same tree.
      let fragment = globalThis.document.createElement("div");
      fragment.appendChild(sanitizeHTMLForImport(pasteContent));
      let haxElements = [];

      // Check if we're pasting into the middle of an existing text element (inline paste)
      let range = this.getRange();
      let isInlinePaste = false;
      if (range && this.activeNode && this.isTextElement(this.activeNode)) {
        // If cursor is not at the beginning/end of the element, it's an inline paste
        let selection = this.getSelection();
        if (selection && !selection.isCollapsed) {
          // User has selected text - inline paste
          isInlinePaste = true;
        } else if (
          range.startOffset > 0 &&
          range.startOffset < this.activeNode.textContent.length
        ) {
          // Cursor is in the middle - inline paste
          isInlinePaste = true;
        }
      }

      // Check if we have mixed content (text + inline elements) without proper block wrapper
      // This needs to happen AFTER stripMSWord to work with cleaned content
      let hasTextNodes = Array.from(fragment.childNodes).some(
        (node) =>
          node.nodeType === Node.TEXT_NODE && node.textContent.trim() !== "",
      );
      let hasInlineElements = Array.from(fragment.children).some((child) =>
        [
          "strong",
          "em",
          "b",
          "i",
          "a",
          "span",
          "code",
          "mark",
          "kbd",
          "sup",
          "sub",
        ].includes(child.tagName.toLowerCase()),
      );
      let hasBlockElements = Array.from(fragment.children).some((child) =>
        this.__validGridTags().includes(child.tagName.toLowerCase()),
      );

      // If we have mixed content without proper block wrapper, wrap it
      // For inline paste, handle mixed content specially to preserve all text
      if (
        (hasTextNodes || hasInlineElements) &&
        !hasBlockElements &&
        fragment.children.length > 0
      ) {
        if (isInlinePaste) {
          // For inline paste, skip HAX element processing and handle directly as HTML
          newContent = pasteContent;
          inlinePaste = true;
          // Skip the rest of the processing and go straight to inline paste handler
        } else {
          pasteContent = `<p>${pasteContent}</p>`;
          // Update fragment with wrapped content (sanitized, inert parse)
          fragment.innerHTML = "";
          fragment.appendChild(sanitizeHTMLForImport(pasteContent));
        }
      }

      // test that this is valid HTML before we dig into it as elements
      // and that it actually has children prior to parsing for children
      // Skip this processing if we already handled inline mixed content above
      if (fragment.children && !(inlinePaste && newContent)) {
        // we force h2 to be highest document level on pasted content
        pasteContent = pasteContent.replace(/<h1>/g, "<h2>");
        pasteContent = pasteContent.replace(/<\/h1>/g, "</h2>");
        // convert all images to place-holder tags and then reference the internal file system object
        // this probably means nothing to the user but MIGHT be a real file in some cases that they
        // could potentially paste / find
        pasteContent = replaceLazyRun(pasteContent, ['<img src="file:', "/>"], {
          replacement: function (part) {
            let s = part.split('"');
            return `<place-holder type="image" text="file:${s[0]}"></place-holder>`;
          },
        });
        // edges that some things preserve empty white space needlessly
        haxElements = await this.htmlToHaxElements(pasteContent);
        // ensure that if we only have 1 element that we are wrapped correctly
        // as some things enjoy pasted absolute nonesense like a strong tag
        // that wraps all the rest of the content... looking at you Google Docs
        if (
          haxElements.length === 1 &&
          !this.__validGridTags().includes(haxElements[0].tag)
        ) {
          haxElements = await this.htmlToHaxElements(haxElements[0].content);
        }
      }
      const localFileImagePathRegex = /^files\/.*\.(?:jpg|jpeg|png|gif|webp)$/i;
      const isLocalFileImagePath = localFileImagePathRegex.test(pasteContent);
      // if interpretation as HTML fails then let's ignore this whole thing
      // as we allow normal contenteditable to handle the paste
      // we only worry about HTML structures
      if (haxElements.length === 0 && isLocalFileImagePath) {
        // ONLY use this logic if we're on an empty container
        // so that inline pastes of text keep current behavior
        if (this.activeNode.innerText.trim() !== "") {
          newContent = pasteContent;
          inlinePaste = true;
        } else {
          newContent = `<img src="${pasteContent}" alt="" loading="lazy" />`;
        }
      } else if (haxElements.length === 0 && validURL(pasteContent)) {
        // Check if there's selected text - if so, apply URL as link to selected text
        let range = this.getRange();
        let sel = this.getSelection();
        let selectedText = sel && !sel.isCollapsed ? sel.toString().trim() : "";

        if (selectedText && range) {
          // User has text selected and is pasting a URL - create a link
          e.preventDefault();
          e.stopPropagation();
          e.stopImmediatePropagation();

          let linkElement = globalThis.document.createElement("a");
          linkElement.setAttribute("href", pasteContent.trim());
          linkElement.setAttribute("target", "_blank");
          linkElement.setAttribute("rel", "noopener noreferrer");
          linkElement.textContent = selectedText;

          range.deleteContents();
          range.insertNode(linkElement);

          // Position cursor after the link
          setTimeout(() => {
            range.setStartAfter(linkElement);
            range.setEndAfter(linkElement);
            sel.removeAllRanges();
            sel.addRange(range);
          }, 0);

          return false;
        }

        // ONLY use this logic if we're on an empty container
        if (this.activeNode.innerText.trim() !== "") {
          inlinePaste = true;
        }

        // Instead of immediately processing, trigger Magic Link Wand for user choice
        if (!inlinePaste) {
          // Stop the paste and trigger Magic Link Wand
          e.preventDefault();
          e.stopPropagation();
          e.stopImmediatePropagation();

          // Trigger Magic Link Wand with the pasted URL
          if (globalThis.SuperDaemonInstance) {
            // Set the UserScaffold to indicate this is a paste action
            import("@haxtheweb/user-scaffold/user-scaffold.js").then(() => {
              globalThis.UserScaffoldInstance.action = {
                type: "paste",
                architype: "input",
              };
              globalThis.UserScaffoldInstance.data = {
                raw: pasteContent,
                text: pasteContent,
                value: pasteContent,
                architype: "url",
              };

              // Wave the Magic Link Wand
              globalThis.SuperDaemonInstance.waveWand(
                [
                  "",
                  "/",
                  {
                    operation: "url-selected",
                    url: pasteContent.trim(),
                    data: pasteContent,
                    context: "paste",
                  },
                  "hax-link-agent",
                  "Link Agent",
                ],
                this.activeHaxBody,
                "coin2",
              );
            });
          } else {
            // Fallback to original logic if SuperDaemon not available
            let values = {
              source: pasteContent,
              title: pasteContent,
            };
            if (!this.insertLogicFromValues(values, this, false, true)) {
              return false;
            }
          }
          return false;
        }

        // For inline URL pastes, defer to the unified inlinePaste insertion logic below.
        // This prevents duplicate insertion from insertLogicFromValues + inline insertion.
      } else if (haxElements.length === 0) {
        inlinePaste = true;
        // wrap in a paragraph tag if there is any this ensures it correctly imports
        // as it might not have evaluated above as having elements bc of the scrubber
        if (originalContent != pasteContent) {
          newContent = pasteContent;
        } else {
          return false;
        }
      }
      // account for incredibly basic pastes of single groups of characters
      else if (haxElements.length === 1 && haxElements[0].tag === "p") {
        newContent = pasteContent;
        inlinePaste = isInlinePaste; // Use our early detection instead of always true
      }
      // account for incredibly basic pastes of single groups of characters
      else if (
        haxElements.length === 1 &&
        haxElements[0].tag === "a" &&
        haxElements[0].properties.href
      ) {
        // Check if there's selected text - if so, apply URL as link to selected text
        let range = this.getRange();
        let sel = this.getSelection();
        let selectedText = sel && !sel.isCollapsed ? sel.toString().trim() : "";

        if (selectedText && range) {
          // User has text selected and is pasting a URL - create a link
          e.preventDefault();
          e.stopPropagation();
          e.stopImmediatePropagation();

          let linkElement = globalThis.document.createElement("a");
          linkElement.setAttribute("href", haxElements[0].properties.href);
          linkElement.setAttribute("target", "_blank");
          linkElement.setAttribute("rel", "noopener noreferrer");
          linkElement.textContent = selectedText;

          range.deleteContents();
          range.insertNode(linkElement);

          // Position cursor after the link
          setTimeout(() => {
            range.setStartAfter(linkElement);
            range.setEndAfter(linkElement);
            sel.removeAllRanges();
            sel.addRange(range);
          }, 0);

          return false;
        }

        // ONLY use this logic if we're on an empty container
        if (this.activeNode.innerText.trim() !== "") {
          newContent = haxElements[0].properties.href;
          inlinePaste = true;
        } else {
          // Instead of immediately processing, trigger Magic Link Wand for user choice
          e.preventDefault();
          e.stopPropagation();
          e.stopImmediatePropagation();

          // Trigger Magic Link Wand with the pasted URL from anchor tag
          if (globalThis.SuperDaemonInstance) {
            import("@haxtheweb/user-scaffold/user-scaffold.js").then(() => {
              globalThis.UserScaffoldInstance.action = {
                type: "paste",
                architype: "input",
              };
              globalThis.UserScaffoldInstance.data = {
                raw: haxElements[0].properties.href,
                text: haxElements[0].properties.href,
                value: haxElements[0].properties.href,
                architype: "url",
              };

              // Wave the Magic Link Wand
              globalThis.SuperDaemonInstance.waveWand(
                [
                  "",
                  "/",
                  {
                    operation: "url-selected",
                    url: haxElements[0].properties.href,
                    data: haxElements[0].properties.href,
                    title: haxElements[0].content,
                    context: "paste",
                  },
                  "hax-link-agent",
                  "Link Agent",
                ],
                this.activeHaxBody,
                "coin2",
              );
            });
          } else {
            // Fallback to original logic if SuperDaemon not available
            let values = {
              source: haxElements[0].properties.href,
              title: haxElements[0].content,
            };
            if (!this.insertLogicFromValues(values, this)) {
              return false;
            }
          }
          return false;
        }
      }
      // account for broken pastes in resolution, just let browser handle it
      else if (!this.isGridPlateElement(haxElements[0])) {
        return false;
      } else {
        for (let i in haxElements) {
          // special support for pasting into a list of items
          if (
            haxElements[i].tag == "p" &&
            ["li", "ol", "ul"].includes(this.activeNode.tagName.toLowerCase())
          ) {
            haxElements[i].tag = "li";
          }
          // special traps for word / other styles bleeding through
          delete haxElements[i].properties.style;
          delete haxElements[i].properties.start;
          delete haxElements[i].properties.align;
          // this is not the right function.
          let node = haxElementToNode({
            tag: haxElements[i].tag,
            content: haxElements[i].content
              .replace(/<span>&nbsp;<\/span>/g, " ")
              .trim(),
            properties: haxElements[i].properties,
          });
          newContent += await this.nodeToContent(node);
        }
      }
      // if we got here then we have HTML structures to pull together
      // this ensures that the below works out
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();
      try {
        // get the range that's active and selection
        let range = this.getRange();
        let sel = this.getSelection();
        // tee up a wrapper so we can walk and put every element in
        let newNodes = globalThis.document.createElement("div");
        // security: newContent may still be the (cleaned up) raw clipboard
        // string on the inline paste branches and these nodes are inserted
        // straight into the editable range, so sanitize before parsing
        newNodes.innerHTML = sanitizeHTMLString(newContent);
        if (range && sel) {
          for (let i in newNodes.children) {
            // delete nodes that are empty text elements
            if (
              newNodes.children[i].tagName &&
              this.isTextElement(newNodes.children[i]) &&
              newNodes.children[i].innerHTML === ""
            ) {
              newNodes.children[i].remove();
            }
          }
          if (inlinePaste) {
            let txt;
            // we got here via an inline paste trap for a URL or other inline content
            if (!validURL(pasteContent)) {
              // For mixed content (text + inline elements), insert all nodes in reverse order
              if (newNodes.childNodes && newNodes.childNodes.length > 1) {
                // Clone the nodes array since we'll be modifying it
                let nodesToInsert = Array.from(newNodes.childNodes);
                let lastInsertedNode = null;
                // Insert all nodes in reverse order (last to first)
                for (let i = nodesToInsert.length - 1; i >= 0; i--) {
                  let nodeToInsert = nodesToInsert[i].cloneNode(true);
                  range.insertNode(nodeToInsert);
                  // Keep track of the first node we insert (which will be the last in document order)
                  if (i === nodesToInsert.length - 1) {
                    lastInsertedNode = nodeToInsert;
                  }
                }
                // Position cursor at the end of the last inserted node
                setTimeout(() => {
                  if (lastInsertedNode) {
                    // If it's a text node, position at the end of the text
                    if (lastInsertedNode.nodeType === Node.TEXT_NODE) {
                      this._positionCursorInNode(
                        lastInsertedNode,
                        lastInsertedNode.textContent.length,
                      );
                    } else {
                      // If it's an element, position after it
                      let newRange = this.getRange();
                      if (newRange) {
                        newRange.setStartAfter(lastInsertedNode);
                        newRange.setEndAfter(lastInsertedNode);
                        let sel = this.getSelection();
                        if (sel) {
                          sel.removeAllRanges();
                          sel.addRange(newRange);
                        }
                      }
                    }
                  }
                }, 0);
                // Don't insert anything else, we're done
                return;
              } else if (newNodes.children && newNodes.children.length > 0) {
                while (newNodes.childNodes.length > 1) {
                  let nodeToInsert = Array.from(newNodes.childNodes).pop();
                  range.insertNode(nodeToInsert);
                }
                // this should append the HTML elements / textnodes correctly
                txt = Array.from(newNodes.childNodes).pop();
              } else {
                // just make a text node if this is NODE a link
                txt = globalThis.document.createTextNode(newNodes.innerHTML);
              }
            } else {
              // make a link because we have something that looks like one
              // and we passed all above checks
              txt = globalThis.document.createElement("a");
              txt.setAttribute("href", pasteContent);
              txt.setAttribute("rel", "noopener noreferrer");
              txt.setAttribute("target", "_blank");
              txt.innerText = pasteContent;
            }
            // Only insert txt if it exists (not for mixed content case)
            if (txt) {
              range.deleteContents();
              range.insertNode(txt);
            }
            setTimeout(() => {
              this._positionCursorInNode(txt, txt.length);
            }, 0);
          } else {
            let _enterSplit, activeEl, siblingEl;
            // only insert a P if we are splitting something
            if (
              this.activeNode.innerText.trim() !== "" &&
              range.endOffset != this.activeNode.innerText.length
            ) {
              _enterSplit = true;
              globalThis.document.execCommand("insertParagraph");
            }
            // sanity check and then insert our new paste node right AFTER the thing we are pasting in the middle of
            // this hopefully captures complex HTML pastes and inserts them in a logical way
            if (
              range.commonAncestorContainer &&
              range.commonAncestorContainer.parentNode
            ) {
              if (
                !siblingEl &&
                this.activeNode != range.commonAncestorContainer
              ) {
                siblingEl = range.commonAncestorContainer.parentNode;
                if (!siblingEl) {
                  siblingEl = range.commonAncestorContainer;
                }
              }
            }
            while (newNodes.firstElementChild) {
              activeEl = newNodes.firstElementChild;
              // should always be there but just in case there was no range
              // so we avoid an infinite loop
              if (siblingEl) {
                // account for a potential textnode
                if (siblingEl.getAttribute && siblingEl.getAttribute("slot")) {
                  activeEl.setAttribute("slot", siblingEl.getAttribute("slot"));
                }
                // if we split an item at the very front with the enter key
                // and we are pasting in complex content then we need to
                // make sure that we move things AHEAD of what will be moved down
                if (_enterSplit) {
                  this.activeHaxBody.haxReplaceNode(
                    siblingEl.previousElementSibling,
                    activeEl,
                  );
                  _enterSplit = false;
                } else if (siblingEl.parentNode) {
                  siblingEl.parentNode.insertBefore(
                    activeEl,
                    siblingEl.nextElementSibling,
                  );
                } else {
                  siblingEl.insertBefore(
                    activeEl,
                    siblingEl.nextElementSibling,
                  );
                }
              }
              // attempt insert after active
              else if (this.activeNode) {
                if (this.activeNode.getAttribute("slot")) {
                  activeEl.setAttribute(
                    "slot",
                    this.activeNode.getAttribute("slot"),
                  );
                }
                // if we have an empty element we are hitting paste on
                // then leverage it for the 1st item as opposed to making a new line
                if (this.activeNode.innerText.trim() === "") {
                  this.activeHaxBody.haxReplaceNode(this.activeNode, activeEl);
                } else {
                  this.activeNode.parentNode.insertBefore(
                    activeEl,
                    this.activeNode.nextElementSibling,
                  );
                }
              }
              // shouldn't be possible but just to be safe
              else {
                this.activeHaxBody.appendChild(activeEl);
              }
              // ensure every pasted block gets the same editable / drag-drop
              // state applied immediately; otherwise only the node that went
              // through haxReplaceNode (the 1st one) is selectable until the
              // MutationObserver eventually catches up (or a save/reload)
              if (this.activeHaxBody.editMode) {
                this.activeHaxBody.__applyNodeEditableStateWhenReady(
                  activeEl,
                  this.activeHaxBody.editMode,
                );
              }
              siblingEl = activeEl;
            }
            setTimeout(() => {
              if (
                activeEl &&
                activeEl.childNodes &&
                activeEl.childNodes.length > 0
              ) {
                // Position cursor at the end of the last child node to ensure it's at the end of content
                let lastChild =
                  activeEl.childNodes[activeEl.childNodes.length - 1];
                if (lastChild.nodeType === Node.TEXT_NODE) {
                  // If last child is a text node, position at end of text
                  this._positionCursorInNode(
                    lastChild,
                    lastChild.textContent.length,
                  );
                } else {
                  // If last child is an element, try to find the deepest last text node
                  let deepestTextNode =
                    this._findDeepestLastTextNode(lastChild);
                  if (deepestTextNode) {
                    this._positionCursorInNode(
                      deepestTextNode,
                      deepestTextNode.textContent.length,
                    );
                  } else {
                    // Fallback to positioning after the element
                    let range = this.getRange();
                    let sel = this.getSelection();
                    if (range && sel) {
                      range.setStartAfter(lastChild);
                      range.setEndAfter(lastChild);
                      sel.removeAllRanges();
                      sel.addRange(range);
                    }
                  }
                }
                activeEl = null;
                siblingEl = null;
              }
            }, 0);
          }
        }
      } catch (e) {
        console.warn(e);
      }
    }
  }
  /**
   * Helper method to find the deepest last text node within an element
   * Used for proper cursor positioning at the end of content
   */
  _findDeepestLastTextNode(element) {
    if (!element || !element.childNodes) {
      return null;
    }

    // Work backwards through child nodes to find the last text node or element with text
    for (let i = element.childNodes.length - 1; i >= 0; i--) {
      let node = element.childNodes[i];
      if (node.nodeType === Node.TEXT_NODE && node.textContent.trim()) {
        return node;
      } else if (node.nodeType === Node.ELEMENT_NODE) {
        // Recursively search in the element
        let deeperTextNode = this._findDeepestLastTextNode(node);
        if (deeperTextNode) {
          return deeperTextNode;
        }
      }
    }

    return null;
  }

  // HTML primitives which are valid grid plate elements
  __validGridTags() {
    return [
      "p",
      "ol",
      "ul",
      "li",
      "div",
      "h1",
      "h2",
      "h3",
      "h4",
      "h5",
      "h6",
      "blockquote",
      "code",
      "section",
      "dl",
      "dd",
      "dt",
      "figure",
    ];
  }
  // internal list of HTML primitives which are valid
  __validTags() {
    return [
      "p",
      "div",
      "span",
      "mark",
      "abbr",
      "table",
      "caption",
      "sup",
      "sub",
      "u",
      "strike",
      "tr",
      "th",
      "td",
      "ol",
      "ul",
      "li",
      "a",
      "strong",
      "kbd",
      "tt",
      "em",
      "i",
      "b",
      "hr",
      "h1",
      "h2",
      "h3",
      "h4",
      "h5",
      "h6",
      "pre",
      "blockquote",
      "code",
      "figure",
      "figcaption",
      "img",
      "iframe",
      "video",
      "audio",
      // captions and descriptions for audio and video (WebVTT)
      "track",
      "picture",
      "section",
      "dl",
      "dt",
      "dd",
      "template",
      "webview",
      "time",
      "cite",
    ];
  }
  /**
   * Types that we deem as valid
   */
  __validGizmoTypes() {
    return [
      "data",
      "video",
      "audio",
      "text",
      "link",
      "file",
      "pdf",
      "image",
      "csv",
      "doc",
      "document",
      "archive",
      "markdown",
      "html",
      "content",
      "text",
      "gif",
      "inline",
      "pptx",
      "*",
    ];
  }
  /**
   * Created life-cycle to ensure a single global store.
   */
  constructor() {
    super();
    enableServices(["core"]);
    this.__pendingImageDrop = null;
    // hosts that can bring a dropped file's contents in (registerFileImporter)
    this.fileImporters = [];
    // the media player a dropped WebVTT file attaches to once uploaded
    this.__mediaCaptionTarget = null;
    // a lone video/audio player that audio/video files were dropped on;
    // once uploaded they ask what to do with it (hax-image-drop-choice)
    this.__mediaDropTarget = null;
    this.toastShowEventName = globalThis.HAXCMS
      ? "haxcms-toast-show"
      : "simple-toast-show";
    this.t = {
      close: "Close",
      uploadSuccessful: "Upload successful!",
      uploadTooLarge:
        "the file is {size} MB, and this site takes files up to {max} MB",
      cantHandleLinkType:
        "Sorry, HAX doesn't know how to handle that type of link yet.",
      pickHowToPresent: "Pick how to present this {type}",
      transformFailedFileLink:
        "Post-upload transform failed; inserted a file link.",
      imageReplaced: "Image replaced",
      imageReplacedCheckAlt:
        "Image replaced. Check that its alternative text still fits.",
      imagesDropped: "{count} images dropped",
      whatShouldHappenWithImage: "What should happen with this image?",
      whatShouldHappenWithImages: "What should happen with these images?",
      replaceImage: "Replace image",
      replaceImageDesc: "Keeps caption, citation and style",
      addBelow: "Add below",
      addBelowDesc: "A new image right after this one",
      addThemBelow: "Add them below",
      addThemBelowDesc: "Each as its own image after this one",
      makeGallery: "Make a gallery",
      makeGalleryDesc: "This image plus the new one",
      makeGalleryManyDesc: "This image plus the {count} new ones",
      imageAddedBelow: "Image added below. Give it alternative text.",
      imagesAddedBelow: "Images added below. Give each one alternative text.",
      cancel: "Cancel",
      imageDropCancelled:
        "The image was uploaded to your site files but not placed on the page.",
      imagesDropCancelled:
        "The images were uploaded to your site files but not placed on the page.",
      whatShouldFileBecome: "What should this file become?",
      showIt: "Show it",
      bringContentsIn: "Bring the contents in",
      alwaysDoThisForType: "Always do this for .{ext} files",
      changeInMySettings: "You can change this in My Settings.",
      fileDropCancelled:
        "{name} was uploaded to your site files but not placed on the page.",
      fileDropRemembered:
        "Dropped .{ext} files will do this from now on. Change it in My Settings.",
      fileImportFailed:
        "The contents could not be brought in. The file is still in your site files.",
      captionsAdded:
        "Captions added. Set their language and label in Configure.",
      captionsAlreadyOnPlayer: "These captions are already on this player.",
      imageGalleryCreated: "Image gallery created successfully!",
      imageAddedToGallery: "Image added to gallery successfully!",
      mediaFilesDropped: "{count} media files dropped",
      whatShouldHappenWithMedia: "What should happen with this media?",
      replaceMedia: "Replace it",
      replaceMediaDesc: "The new file plays here instead",
      addMediaBelowDesc: "A new player right after this one",
      addMediaThemBelowDesc: "Each as its own player after this one",
      makePlaylist: "Make a playlist",
      makePlaylistDesc: "This one plus the new one",
      makePlaylistManyDesc: "This one plus the {count} new ones",
      mediaReplaced: "Media replaced. Check its title and captions.",
      mediaAddedBelow: "Media added below.",
      mediaAddedBelowMany: "Media added below, each as its own player.",
      mediaDropCancelled:
        "The media was uploaded to your site files but not placed on the page.",
      imagesAddedToGallery: "{count} images added to the gallery",
      mediaAddedToPlaylistMany: "{count} files added to the playlist",
      mediaPlaylistCreated: "Media playlist created successfully!",
      mediaAddedToPlaylist: "Media added to playlist successfully!",
      imageGalleryCreatedAddMore:
        "Image gallery created! Add more images by editing the gallery.",
      notAValidTag: "{tag} is not a valid tag",
      termsOfService: "Terms of service:",
      searchApp: "Search {title}",
      insertEmoji: "Insert emoji",
      insertEmojiInline: "Insert emoji (inline token)",
      searchForEmoji: "Search for an emoji",
      insertSymbol: "Insert symbol",
      insertSymbolInline: "Insert symbol (inline token)",
      searchForSymbol: "Search for a symbol",
      joinHaxCommunity: "Join HAX community",
      userTutorials: "User Tutorials",
      // no longer in Merlin; kept until the nightly translations drop them
      // from every locale (translated files may not have keys en lacks)
      haxTeachingExcellence: "HAX Teaching Excellence",
      reportAnIssueTogether: "Report an issue together",
      leaveWithoutSaving:
        "Are you sure you want to leave? Your work will not be saved!",
      letsLearnHax: "Let's learn HAX",
    };
    // customizations to daemon
    if (
      typeof globalThis.speechSynthesis !== "undefined" &&
      (globalThis.SpeechRecognition ||
        globalThis.webkitSpeechRecognition ||
        globalThis.mozSpeechRecognition ||
        globalThis.msSpeechRecognition ||
        globalThis.oSpeechRecognition)
    ) {
      SuperDaemonInstance.voiceSearch = true;
    }
    SuperDaemonInstance.icon = "hax:future-traveler-plain";
    // ensure we are running HAX / ready and in edit mode before allowing commands to go through
    SuperDaemonInstance.allowedCallback = () => {
      if (this.ready && this.editMode) {
        return true;
      }
      return false;
    };

    // emoji picker; inline-triggerable via the ":: " token (see hax-body
    // __maybeTriggerInlineShortcut). Listed in Merlin ONLY when invoked inline
    // (inlineOnly) so it never clutters the global / and > browse / search
    // lists; the "::" shortcut chip still renders on its row in inline mode.
    // Resolved by machineName "insert-emoji" via runProgram / waveWand.
    SuperDaemonInstance.defineOption({
      i18n: {
        context: this,
        title: "insertEmoji",
        "value.name": "insertEmoji",
        "value.placeholder": "searchForEmoji",
        "shortcut.description": "insertEmojiInline",
      },
      title: this.t.insertEmoji,
      icon: "editor:insert-emoticon",
      tags: ["emoji"],
      inlineOnly: true,
      shortcut: {
        id: "inline-emoji",
        type: "markdown",
        trigger: "::",
        description: this.t.insertEmojiInline,
      },
      voice: "insert emoji",
      value: {
        name: this.t.insertEmoji,
        machineName: "insert-emoji",
        context: "/",
        placeholder: this.t.searchForEmoji,
        program: async (input, _values) => {
          if (!globalThis.SimplePickerEmojis) {
            await import("@haxtheweb/simple-picker/lib/SimplePickerEmojis.js");
          }
          let results = [];
          let txt = globalThis.document.createElement("textarea");
          let capped = false;
          for (let category of Object.keys(globalThis.SimplePickerEmojis)) {
            for (let emoji of globalThis.SimplePickerEmojis[category]) {
              if (input == "" || emoji.description.includes(input)) {
                // eslint-disable-next-line haxtheweb-html/unsanitized-html-sink -- textarea content is text (RCDATA): this only decodes an entity from the bundled emoji list
                txt.innerHTML = emoji.value;
                results.push({
                  title: emoji.description,
                  textCharacter: txt.value,
                  tags: [category],
                  value: {
                    target: this,
                    method: "_insertTextResult",
                    args: [txt.value],
                  },
                  context: ["/", "/HAX/text/emoji/" + txt.value],
                  eventName: "super-daemon-element-method",
                  path: "/HAX/text/emoji/" + txt.value,
                });
                if (input === "" && results.length >= 60) {
                  capped = true;
                  break;
                }
              }
            }
            if (capped) {
              break;
            }
          }
          return results;
        },
      },
      context: "*",
      eventName: "super-daemon-run-program",
      path: "/HAX/text/emoji",
    });

    // Human-readable names for the named HTML entities used by the symbol
    // picker. SimplePickerSymbols only carries the entity + alt (the glyph),
    // so without this map every row reads "symbols: ©". Entities not listed
    // here fall back to a title-cased version of the entity name.
    const SYMBOL_NAMES = {
      "&iexcl;": "Inverted exclamation",
      "&cent;": "Cent sign",
      "&pound;": "Pound sign",
      "&curren;": "Currency sign",
      "&yen;": "Yen sign",
      "&brvbar;": "Broken bar",
      "&sect;": "Section sign",
      "&uml;": "Diaeresis",
      "&copy;": "Copyright",
      "&ordf;": "Feminine ordinal",
      "&laquo;": "Left guillemet",
      "&not;": "Not sign",
      "&shy;": "Soft hyphen",
      "&reg;": "Registered sign",
      "&macr;": "Macron",
      "&deg;": "Degree sign",
      "&plusmn;": "Plus-minus sign",
      "&sup2;": "Superscript two",
      "&sup3;": "Superscript three",
      "&acute;": "Acute accent",
      "&micro;": "Micro sign",
      "&para;": "Pilcrow",
      "&cedil;": "Cedilla",
      "&sup1;": "Superscript one",
      "&ordm;": "Masculine ordinal",
      "&raquo;": "Right guillemet",
      "&frac14;": "One quarter",
      "&frac12;": "One half",
      "&frac34;": "Three quarters",
      "&iquest;": "Inverted question",
      "&times;": "Multiplication",
      "&divide;": "Division",
      "&forall;": "For all",
      "&part;": "Partial derivative",
      "&exist;": "There exists",
      "&empty;": "Empty set",
      "&nabla;": "Nabla",
      "&isin;": "Element of",
      "&notin;": "Not an element of",
      "&ni;": "Contains as member",
      "&prod;": "Product",
      "&sum;": "Sum",
      "&minus;": "Minus",
      "&lowast;": "Asterisk",
      "&radic;": "Square root",
      "&prop;": "Proportional to",
      "&infin;": "Infinity",
      "&ang;": "Angle",
      "&and;": "Logical and",
      "&or;": "Logical or",
      "&cap;": "Intersection",
      "&cup;": "Union",
      "&int;": "Integral",
      "&there4;": "Therefore",
      "&sim;": "Tilde",
      "&cong;": "Approximately equal",
      "&asymp;": "Almost equal",
      "&ne;": "Not equal",
      "&equiv;": "Identical to",
      "&le;": "Less than or equal",
      "&ge;": "Greater than or equal",
      "&sub;": "Subset of",
      "&sup;": "Superset of",
      "&nsub;": "Not a subset of",
      "&sube;": "Subset of or equal",
      "&supe;": "Superset of or equal",
      "&oplus;": "Circled plus",
      "&otimes;": "Circled times",
      "&perp;": "Perpendicular",
      "&sdot;": "Dot operator",
      "&OElig;": "Ligature OE",
      "&oelig;": "Ligature oe",
      "&Scaron;": "Capital S with caron",
      "&scaron;": "Small s with caron",
      "&Yuml;": "Y with diaeresis",
      "&fnof;": "Function",
      "&circ;": "Circumflex",
      "&tilde;": "Small tilde",
      "&ensp;": "En space",
      "&emsp;": "Em space",
      "&thinsp;": "Thin space",
      "&zwnj;": "Zero-width non-joiner",
      "&zwj;": "Zero-width joiner",
      "&lrm;": "Left-to-right mark",
      "&rlm;": "Right-to-left mark",
      "&ndash;": "En dash",
      "&mdash;": "Em dash",
      "&lsquo;": "Left single quote",
      "&rsquo;": "Right single quote",
      "&sbquo;": "Single low quote",
      "&ldquo;": "Left double quote",
      "&rdquo;": "Right double quote",
      "&bdquo;": "Double low quote",
      "&dagger;": "Dagger",
      "&Dagger;": "Double dagger",
      "&bull;": "Bullet",
      "&hellip;": "Horizontal ellipsis",
      "&permil;": "Per mille",
      "&prime;": "Prime",
      "&Prime;": "Double prime",
      "&lsaquo;": "Single left guillemet",
      "&rsaquo;": "Single right guillemet",
      "&oline;": "Overline",
      "&euro;": "Euro sign",
      "&trade;": "Trademark",
      "&larr;": "Left arrow",
      "&uarr;": "Up arrow",
      "&rarr;": "Right arrow",
      "&darr;": "Down arrow",
      "&harr;": "Left-right arrow",
      "&crarr;": "Carriage return arrow",
      "&lceil;": "Left ceiling",
      "&rceil;": "Right ceiling",
      "&lfloor;": "Left floor",
      "&rfloor;": "Right floor",
      "&loz;": "Lozenge",
      "&spades;": "Spade suit",
      "&clubs;": "Club suit",
      "&hearts;": "Heart suit",
      "&diams;": "Diamond suit",
      "&szlig;": "Sharp s",
      "&ETH;": "Capital Eth",
      "&eth;": "Small eth",
      "&THORN;": "Capital Thorn",
      "&thorn;": "Small thorn",
      "&AElig;": "Capital AE",
      "&aelig;": "Small ae",
      "&Agrave;": "A with grave",
      "&Aacute;": "A with acute",
      "&Acirc;": "A with circumflex",
      "&Atilde;": "A with tilde",
      "&Auml;": "A with diaeresis",
      "&Aring;": "A with ring",
      "&Ccedil;": "C with cedilla",
      "&Egrave;": "E with grave",
      "&Eacute;": "E with acute",
      "&Ecirc;": "E with circumflex",
      "&Euml;": "E with diaeresis",
      "&Igrave;": "I with grave",
      "&Iacute;": "I with acute",
      "&Icirc;": "I with circumflex",
      "&Iuml;": "I with diaeresis",
      "&Ntilde;": "N with tilde",
      "&Ograve;": "O with grave",
      "&Oacute;": "O with acute",
      "&Ocirc;": "O with circumflex",
      "&Otilde;": "O with tilde",
      "&Ouml;": "O with diaeresis",
      "&Oslash;": "O with stroke",
      "&Ugrave;": "U with grave",
      "&Uacute;": "U with acute",
      "&Ucirc;": "U with circumflex",
      "&Uuml;": "U with diaeresis",
      "&Yacute;": "Y with acute",
      "&agrave;": "a with grave",
      "&aacute;": "a with acute",
      "&acirc;": "a with circumflex",
      "&atilde;": "a with tilde",
      "&auml;": "a with diaeresis",
      "&aring;": "a with ring",
      "&ccedil;": "c with cedilla",
      "&egrave;": "e with grave",
      "&eacute;": "e with acute",
      "&ecirc;": "e with circumflex",
      "&euml;": "e with diaeresis",
      "&igrave;": "i with grave",
      "&iacute;": "i with acute",
      "&icirc;": "i with circumflex",
      "&iuml;": "i with diaeresis",
      "&ntilde;": "n with tilde",
      "&ograve;": "o with grave",
      "&oacute;": "o with acute",
      "&ocirc;": "o with circumflex",
      "&otilde;": "o with tilde",
      "&ouml;": "o with diaeresis",
      "&oslash;": "o with stroke",
      "&ugrave;": "u with grave",
      "&uacute;": "u with acute",
      "&ucirc;": "u with circumflex",
      "&uuml;": "u with diaeresis",
      "&yacute;": "y with acute",
      "&yuml;": "y with diaeresis",
      "&Alpha;": "Capital Alpha",
      "&Beta;": "Capital Beta",
      "&Gamma;": "Capital Gamma",
      "&Delta;": "Capital Delta",
      "&Epsilon;": "Capital Epsilon",
      "&Zeta;": "Capital Zeta",
      "&Eta;": "Capital Eta",
      "&Theta;": "Capital Theta",
      "&Iota;": "Capital Iota",
      "&Kappa;": "Capital Kappa",
      "&Lambda;": "Capital Lambda",
      "&Mu;": "Capital Mu",
      "&Nu;": "Capital Nu",
      "&Xi;": "Capital Xi",
      "&Omicron;": "Capital Omicron",
      "&Pi;": "Capital Pi",
      "&Rho;": "Capital Rho",
      "&Sigma;": "Capital Sigma",
      "&Tau;": "Capital Tau",
      "&Upsilon;": "Capital Upsilon",
      "&Phi;": "Capital Phi",
      "&Chi;": "Capital Chi",
      "&Psi;": "Capital Psi",
      "&Omega;": "Capital Omega",
      "&alpha;": "alpha",
      "&beta;": "beta",
      "&gamma;": "gamma",
      "&delta;": "delta",
      "&epsilon;": "epsilon",
      "&zeta;": "zeta",
      "&eta;": "eta",
      "&theta;": "theta",
      "&iota;": "iota",
      "&kappa;": "kappa",
      "&lambda;": "lambda",
      "&mu;": "mu",
      "&nu;": "nu",
      "&xi;": "xi",
      "&omicron;": "omicron",
      "&pi;": "pi",
      "&rho;": "rho",
      "&sigmaf;": "final sigma",
      "&sigma;": "sigma",
      "&tau;": "tau",
      "&upsilon;": "upsilon",
      "&phi;": "phi",
      "&chi;": "chi",
      "&psi;": "psi",
      "&omega;": "omega",
      "&thetasym;": "theta symbol",
      "&upsih;": "Upsilon with hook",
      "&piv;": "pi symbol",
    };
    // symbol picker; inline-triggerable via the ":::" token (see hax-body
    // __maybeTriggerInlineShortcut). Listed in Merlin ONLY when invoked inline
    // (inlineOnly) so it never clutters the global / and > browse / search
    // lists; the ":::" shortcut chip still renders on its row in inline mode.
    // Resolved by machineName "insert-symbol" via runProgram / waveWand.
    SuperDaemonInstance.defineOption({
      i18n: {
        context: this,
        title: "insertSymbol",
        "value.name": "insertSymbol",
        "value.placeholder": "searchForSymbol",
        "shortcut.description": "insertSymbolInline",
      },
      title: this.t.insertSymbol,
      icon: "editor:functions",
      tags: ["symbol"],
      inlineOnly: true,
      shortcut: {
        id: "inline-symbol",
        type: "markdown",
        trigger: ":::",
        description: this.t.insertSymbolInline,
      },
      voice: "insert symbol",
      value: {
        name: this.t.insertSymbol,
        machineName: "insert-symbol",
        context: "/",
        placeholder: this.t.searchForSymbol,
        program: async (input, _values) => {
          // SimplePickerSymbols is defined inline at the bottom of
          // simple-symbol-picker.js (no standalone data file), so importing
          // that module populates the globalThis entry as a side effect.
          if (!globalThis.SimplePickerSymbols) {
            await import("@haxtheweb/simple-picker/lib/simple-symbol-picker.js");
          }
          // resolve a readable name for an entity, falling back to a
          // title-cased version of the entity name when unmapped
          const nameFor = (entity) => {
            if (SYMBOL_NAMES[entity]) {
              return SYMBOL_NAMES[entity];
            }
            const raw = entity.replace(/^&/, "").replace(/;$/, "");
            return raw.charAt(0).toUpperCase() + raw.slice(1);
          };
          let results = [];
          let txt = globalThis.document.createElement("textarea");
          let capped = false;
          const q = input.toLowerCase();
          for (let category of Object.keys(globalThis.SimplePickerSymbols)) {
            for (let symbol of globalThis.SimplePickerSymbols[category]) {
              // eslint-disable-next-line haxtheweb-html/unsanitized-html-sink -- textarea content is text (RCDATA): this only decodes an entity from the bundled symbol list
              txt.innerHTML = symbol.value;
              const name = nameFor(symbol.value);
              const match =
                input == "" ||
                category.includes(input) ||
                name.toLowerCase().includes(q);
              if (match) {
                results.push({
                  title: name,
                  textCharacter: txt.value,
                  tags: [category],
                  value: {
                    target: this,
                    method: "_insertTextResult",
                    args: [txt.value],
                  },
                  context: ["/", "/HAX/text/symbol/" + txt.value],
                  eventName: "super-daemon-element-method",
                  path: "/HAX/text/symbol/" + txt.value,
                });
                if (input === "" && results.length >= 60) {
                  capped = true;
                  break;
                }
              }
            }
            if (capped) {
              break;
            }
          }
          return results;
        },
      },
      context: "*",
      eventName: "super-daemon-run-program",
      path: "/HAX/text/symbol",
    });

    // community: Tutorials and the Discord, at the very end of Merlin's
    // list; contributing (the goggles) is added by the HAXcms editor
    defineCommunityOptions(SuperDaemonInstance, this);
    // container for HTML primitives to have hooks declared on their behalf
    this.primativeHooks = {};
    this.__dragTarget = null;
    this.registerLocalization({
      context: this,
      namespace: "hax",
      basePath: import.meta.url + "/../../",
      // Remove locales array to rely on manifest-based detection
    });
    this.appSearch = null;
    this.method = "GET";
    this.haxSelectedText = "";
    this.__winEvents = {
      "super-daemon-close": "_superDaemonClosed",
      "hax-super-daemon-insert-tag": "_superDaemonInsert",
      "hax-register-properties": "_haxStoreRegisterProperties",
      onbeforeunload: "_onBeforeUnload",
      paste: "_onPaste",
      command: "_onCommand",
      "hax-register-app": "_haxStoreRegisterApp",
      "hax-register-stax": "_haxStoreRegisterStax",
      "hax-register-core-piece": "_haxStorePieceRegistrationManager",
      "hax-register-body": "_haxStoreRegisterBody",
      "hax-insert-content": "_haxStoreInsertContent",
      "hax-insert-content-array": "_haxStoreInsertMultiple",
      "hax-refresh-tray-form": "refreshActiveNodeForm",
      "rich-text-editor-prompt-open": "_richTextEditorPromptOpen",
      "rich-text-editor-prompt-confirm": "_richTextEditorPromptConfirm",
      "rich-text-editor-open-inline-program": "_handleRteInlineProgram",
    };
    // prevent leaving if we are in editMode
    globalThis.onbeforeunload = (e) => {
      if (!this.skipExitTrap && this.editMode && this._hasUnsavedEdits()) {
        let saving = this.t.leaveWithoutSaving;
        e.returnValue = saving;
        return saving;
      }
    };
    // establish the tour
    SimpleTourManager.registerNewTour({
      key: "hax",
      name: this.t.letsLearnHax,
      style: `
      simple-popover-manager::part(simple-popover) {
        max-width: 250px;
      }
      simple-popover-manager button {
        font-size: 12px;
        margin: 0px 2px;
      }
      simple-popover-manager p {
        padding: 0;
        margin: 0;
        font-size: 14px;
        line-height: 20px;
      }
      simple-popover-manager h3 {
        margin: 8px 2px;
      }`,
    });
    this.storageData = {};
    this.appStore = {
      url: "",
      params: {},
    };
    this.daemonKeyCombo = `${SuperDaemonInstance.key1} + ${SuperDaemonInstance.key2} + `;
    this.activeNode = null;
    this.activeEditingElement = null;
    this.haxBodies = [];
    this.activePlaceHolder = null;
    this.activePlaceHolderOperationType = null;
    this.activePlaceHolderCallback = null;
    this.sessionObject = {};
    this.editMode = false;
    this.skipExitTrap = false;
    this.appStoreLoaded = false;
    this.__appStoreLoading = null;
    this.__appStoreFetchingUrl = null;
    this.elementList = {};
    // live verdicts under Configure fields, by property (see
    // registerFieldFeedback)
    this.__fieldFeedback = {};
    // the tray side this browser remembers (trayAlign), otherwise left
    this.elementAlign = readPreference("hax-tray.align", "");
    if (!this.elementAlign || this.elementAlign == null) {
      this.elementAlign = "left";
    }
    this.trayStatus = "collapsed";
    this.trayDetail = "content-edit";
    this.appList = [];
    this.gizmoList = [];
    this.recentGizmoList =
      (UserScaffoldInstance &&
        UserScaffoldInstance.readMemory("recentGizmoList")) ||
      [];
    this.platformConfig = {};
    // Keep a master list of required blocks for the baseline HAX experience
    // NOTE: these can't be disabled by the user's skeleton
    this.requiredPrimitives = new Set([
      "webview",
      "h1",
      "h2",
      "ul",
      "ol",
      "li",
      "p",
      "a",
      "mark",
      "abbr",
      "img",
      "figure",
      "figcaption",
    ]);
    this.haxAutoloader = null;
    this.activeHaxBody = null;
    this.haxTray = null;
    this.haxCancel = null;
    this.staxList = [];
    // where people's saved templates come from and go (haxtheweb/issues#3052);
    // a CMS registers one with registerTemplateProvider()
    this.templateProvider = null;
    this.globalPreferences = {};
    this.activeApp = {};
    this.connectionRewrites = {};
    // what the site's file store takes, when the CMS says (setUploadLimits):
    // a file over the size is refused before it is sent
    this.uploadLimits = null;
    // change this in order to debug voice commands
    this.daemonCommands = {};
    // Markdown insertion shortcuts are registered into the shared
    // KeyboardShortcutManager registry (single source of truth, also read by
    // hax-body.keyboardShortCutProcess and the About dialog). The legacy
    // `keyboardShortcuts` map shape is still exposed via the getter below so
    // existing readers keep working. gizmoRegistration / gizmo.shortcut can
    // add or override these per-element.
    [
      // Heading triggers are labeled with their standard markdown heading
      // numbers even though HAX inserts them shifted (h2..h6) because pages
      // always own the h1 for the page title (a11y). The tag stays the actual
      // insertion target; the description communicates the markdown convention.
      {
        trigger: "#",
        tag: "h2",
        content: "",
        description: "Heading 1",
      },
      {
        trigger: "##",
        tag: "h3",
        content: "",
        description: "Heading 2",
      },
      {
        trigger: "###",
        tag: "h4",
        content: "",
        description: "Heading 3",
      },
      {
        trigger: "####",
        tag: "h5",
        content: "",
        description: "Heading 4",
      },
      {
        trigger: "#####",
        tag: "h6",
        content: "",
        description: "Heading 5",
      },
      {
        trigger: "######",
        tag: "h6",
        content: "",
        description: "Heading 6",
      },
      { trigger: "1.", tag: "ol", content: "<li></li>" },
      { trigger: "-", tag: "ul", content: "<li></li>" },
      { trigger: "*", tag: "ul", content: "<li></li>" },
      { trigger: "+", tag: "ul", content: "<li></li>" },
      { trigger: "---", tag: "hr", content: "" },
      { trigger: "***", tag: "hr", content: "" },
      { trigger: "___", tag: "hr", content: "" },
      { trigger: "```", tag: "code", content: "" },
      { trigger: ">", tag: "blockquote", content: "" },
    ].forEach((entry) =>
      KeyboardShortcutManagerInstance.register({
        id: `markdown-${entry.trigger}`,
        type: "markdown",
        trigger: entry.trigger,
        tag: entry.tag,
        content: entry.content || "",
        description: entry.description || `Insert ${entry.tag}`,
        context: "edit",
      }),
    );
    // used for helping to build out the primitives schemas
    this.__primsBuilder = {
      caption: {
        title: "Caption",
        icon: "av:call-to-action",
      },
      video: {
        title: "Video",
        icon: "av:play-circle-filled",
      },
      audio: {
        title: "Audio",
        icon: "image:music-note",
      },
      section: {
        title: "Section",
        icon: "image:crop-landscape",
      },
      dl: {
        title: "Data list",
        icon: "editor:format-list-bulleted",
      },
      dt: {
        title: "Data term",
        icon: "editor:format-list-bulleted",
      },
      dd: {
        title: "Data definition",
        icon: "editor:format-list-bulleted",
      },
      ol: {
        title: "Numbered list",
        description: "Create a numbered list.",
        icon: "editor:format-list-numbered",
      },
      ul: {
        title: "Bulleted list",
        description: "Create a bulleted list.",
        icon: "editor:format-list-bulleted",
      },
      li: {
        title: "List item",
        icon: "editor:format-list-bulleted",
      },
      h1: {
        title: "Heading",
        description: "Top-level section heading.",
        icon: "hax:h1",
      },
      h2: {
        title: "Heading",
        description: "Second-level section heading.",
        icon: "hax:h2",
        tags: ["Text", "h2", "html", "heading", "header"],
      },
      h3: {
        title: "Heading",
        description: "Third-level section heading.",
        icon: "hax:h3",
      },
      h4: {
        title: "Heading",
        description: "Fourth-level section heading.",
        icon: "hax:h4",
      },
      h5: {
        title: "Heading",
        description: "Fifth-level section heading.",
        icon: "hax:h5",
      },
      h6: {
        title: "Heading",
        description: "Sixth-level section heading.",
        icon: "hax:h6",
      },
      strike: {
        title: "Cross out",
        icon: "editor:format-strikethrough",
      },
      u: {
        title: "Underline",
        description: "Underline inline text.",
        icon: "editor:format-underlined",
      },
      sub: {
        title: "Subscript",
        icon: "mdextra:subscript",
      },
      sup: {
        title: "Superscript",
        icon: "mdextra:superscript",
      },
      div: {
        title: "DIV",
        icon: "image:crop-landscape",
      },
      span: {
        title: "SPAN",
        icon: "editor:short-text",
        handles: [
          {
            type: "inline",
            text: "text",
          },
        ],
      },
      i: {
        title: "Italic",
        icon: "editor:format-italic",
      },
      em: {
        title: "Emphasis",
        icon: "editor:format-italic",
      },
      strong: {
        title: "Bold",
        icon: "editor:format-bold",
      },
      b: {
        title: "Bold",
        icon: "editor:format-bold",
      },
      blockquote: {
        title: "Block quote",
        description: "Display quoted text as a block quote.",
        icon: "editor:format-quote",
      },
      code: {
        title: "Code",
        description: "Display code.",
        icon: "icons:code",
      },
      pre: {
        title: "Preformatted",
        description: "Preserve whitespace in preformatted text.",
        icon: "icons:code",
      },
      time: {
        title: "Time",
        icon: "icons:code",
      },
      cite: {
        title: "Citation",
        icon: "icons:code",
      },
      embed: {
        title: "Embedded object",
        icon: "icons:fullscreen",
      },
      picture: {
        title: "Picture",
        icon: "image:image",
      },
    };
    this.validTagList = this.__validTags();
    this.validGridTagList = this.__validGridTags();
    this.validGizmoTypes = this.__validGizmoTypes();
    this.styleGuideSchema = {};
    // test for sandboxed env
    let test = globalThis.document.createElement("webview");
    this._isSandboxed = typeof test.reload === "function";
    if (globalThis.document && globalThis.document.body) {
      globalThis.document.body.style.setProperty(
        "--hax-ui-headings",
        "#d4ff77",
      );
    }
    // mobx
    makeObservable(this, {
      daemonKeyCombo: observable,
      gizmoList: observable,
      recentGizmoList: observable,
      activeNode: observable,
      globalPreferences: observable,
      activeGizmo: computed,
      activeNodeIndex: computed,
      editMode: observable,
      elementAlign: observable,
      trayStatus: observable,
      trayDetail: observable,
      appList: observable,
      activeApp: observable,
      haxSelectedText: observable,
      activeEditingElement: observable,
      activeHaxBody: observable,
      appStoreLoaded: observable,
    });
    autorun(() => {
      const _mobx_val_0 = toJS(this.trayStatus);
      Promise.resolve().then(() => {
        const trayStatus = _mobx_val_0;
        this.dispatchEvent(
          new CustomEvent("hax-tray-status-changed", {
            bubbles: true,
            cancelable: true,
            composed: true,
            detail: trayStatus,
          }),
        );
      });
    });
    autorun(() => {
      const _mobx_val_0 = toJS(this.globalPreferences);
      Promise.resolve().then(() => {
        this._globalPreferencesChanged(_mobx_val_0);
      });
    });
    autorun(() => {
      const _mobx_val_0 = toJS(this.editMode);
      Promise.resolve().then(() => {
        this._editModeChanged(_mobx_val_0);
      });
    });
    // when recent updates anywhere, write this to memory
    autorun(() => {
      const _mobx_val_0 = toJS(this.recentGizmoList);
      Promise.resolve().then(() => {
        // the newest are at the end: keep those (cutting the length kept
        // the oldest six for good; haxtheweb/issues#3542 D2)
        const recentGizmoList = _mobx_val_0.slice(-6);
        // prevent writing to memory while we are writing to memory
        // so that MobX doesn't loop on itself
        if (recentGizmoList.length > 0 && !this.__writingMemory) {
          this.__writingMemory = true;
          UserScaffoldInstance.writeMemory(
            "recentGizmoList",
            recentGizmoList,
            "long",
          );
        } else {
          this.__writingMemory = false;
        }
      });
    });
  }
  /**
   * Note a block as just used: it moves to the end of recentGizmoList
   * (newest last, as everything reading it expects), once
   * @param {Object} gizmo the block's gizmo (needs a tag)
   */
  addRecentGizmo(gizmo) {
    if (!gizmo || !gizmo.tag) {
      return;
    }
    const kept = toJS(this.recentGizmoList || []).filter(
      (item) => item && item.tag !== gizmo.tag,
    );
    kept.push(gizmo);
    this.recentGizmoList = kept.slice(-12);
  }
  pushWithLimit(array, element, limit) {
    array.push(element);

    if (array.length > limit) {
      array.shift(); // Remove the first element (oldest)
    }
  }
  /**
   * Open an inline Merlin program at the cursor. Used by the `:: `/`::: `
   * inline-token trigger in hax-body (which strips the token first) and by
   * the rich-text-editor emoji/symbol toolbar buttons (no strip). `range`
   * should be collapsed at the insertion point; `token` is the string to
   * restore on cancel (e.g. ":: "), or null for the toolbar-button path.
   * Captures the range/selection/activeNode onto SuperDaemonInstance and
   * sets `inlineTextInsert` so `_insertTextResult` inserts at the cursor
   * instead of end-of-node.
   */
  _openInlineProgramAtCursor({
    machineName,
    name,
    placeholder,
    range,
    selection,
    activeBlock,
    token = null,
  }) {
    if (!range || !selection || !activeBlock || !machineName) {
      return false;
    }
    // The caller is responsible for stripping any inline token (e.g. ":: ")
    // before calling; `range` should be collapsed at the insertion point.
    // `token` is the string to restore on cancel (e.g. ":: "), or null for
    // the toolbar-button path where nothing was stripped.
    SuperDaemonInstance.activeRange = range.cloneRange();
    SuperDaemonInstance.activeSelection = selection;
    SuperDaemonInstance.activeNode = activeBlock;
    SuperDaemonInstance.mini = true;
    SuperDaemonInstance.inlineMode = true;
    SuperDaemonInstance.inlineTextInsert = true;
    SuperDaemonInstance.__inlineShortcutToken = token || null;
    SuperDaemonInstance.runProgram(
      "",
      "/",
      {},
      machineName,
      name,
      "",
      placeholder,
    );
    SuperDaemonInstance.open();
    return true;
  }
  /**
   * Find the innermost contenteditable element containing the given range's
   * start point. Used by _insertTextResult (inline-token / RTE-button paths)
   * to focus the correct editable before restoring the selection and
   * inserting, and by the RTE toolbar handler to position Merlin at the
   * active element instead of the rich-text-editor wrapper.
   */
  __editableForRange(range) {
    if (!range) return null;
    let node = range.startContainer;
    if (node && node.nodeType === globalThis.Node.TEXT_NODE) {
      node = node.parentElement || node.parentNode;
    }
    while (node && node !== globalThis.document.body) {
      if (node.isContentEditable) return node;
      node = node.parentNode;
    }
    return null;
  }
  /**
   * Handle a rich-text-editor toolbar button (emoji/symbol) requesting an
   * inline Merlin program at the RTE cursor. rich-text-editor cannot import
   * HAXStore (hax-body depends on rich-text-editor), so it dispatches a
   * bubbling event; this handler routes it through the shared
   * _openInlineProgramAtCursor helper with no token (button path = no strip).
   */
  _handleRteInlineProgram(e) {
    const detail = e.detail;
    if (!detail || !detail.range || !detail.target || !detail.machineName) {
      return;
    }
    // Position Merlin at the contenteditable block containing the cursor
    // (the "active element") rather than the rich-text-editor wrapper, and
    // align HAXStore.activeNode so the insert path focuses the correct
    // editable. Falls back to the RTE target if no contenteditable is found.
    const activeBlock = this.__editableForRange(detail.range) || detail.target;
    this.activeNode = activeBlock;
    this._openInlineProgramAtCursor({
      machineName: detail.machineName,
      name: detail.name,
      placeholder: detail.placeholder,
      range: detail.range,
      selection: detail.selection,
      activeBlock: activeBlock,
    });
  }
  // select the text in question and insert in the correct location
  async _insertTextResult(text) {
    // inline-token / RTE-button path: focus the contenteditable that
    // actually contains the captured range, restore the strip-point range,
    // then insert at the cursor immediately (before close() can clear state).
    // Focusing the correct editable is required so execCommand lands at the
    // restored selection instead of defaulting to the start of the element.
    if (
      SuperDaemonInstance.inlineTextInsert &&
      SuperDaemonInstance.activeRange
    ) {
      const editable = this.__editableForRange(SuperDaemonInstance.activeRange);
      if (editable && editable.focus) {
        editable.focus();
      } else if (this.activeNode && this.activeNode.focus) {
        this.activeNode.focus();
      }
      SuperDaemonInstance.activeSelection.removeAllRanges();
      SuperDaemonInstance.activeSelection.addRange(
        SuperDaemonInstance.activeRange,
      );
      globalThis.document.execCommand("insertHTML", false, text);
      this.__afterInlineInsert(editable || this.activeNode);
      // Mark as inserted so close() does NOT restore the stripped token
      // (the emoji/symbol replaced it). Without this, close() would re-insert
      // ":: " on top of the just-inserted emoji.
      SuperDaemonInstance.inlineTextInsert = false;
      return;
    }
    // legacy empty-block `/` path: collapse to end-of-node, then insert.
    // `activeNode` can be null when an inline-capable program (e.g. the
    // globally-unhidden emoji/symbol program) is selected from global
    // Merlin with no block active, so guard every access. If we have a
    // saved activeRange but no activeNode, fall back to cursor-accurate
    // insert (restore the range + execCommand) rather than crashing.
    if (this.activeNode) {
      if (this.activeNode.focus) {
        this.activeNode.focus();
      }
      if (SuperDaemonInstance.activeRange) {
        SuperDaemonInstance.activeRange.setStart(this.activeNode, 0);
        SuperDaemonInstance.activeRange.collapse(true);
        SuperDaemonInstance.activeSelection.removeAllRanges();
        SuperDaemonInstance.activeSelection.addRange(
          SuperDaemonInstance.activeRange,
        );
        SuperDaemonInstance.activeSelection.selectAllChildren(this.activeNode);
        SuperDaemonInstance.activeSelection.collapseToEnd();
      }
    } else if (
      SuperDaemonInstance.activeRange &&
      SuperDaemonInstance.activeSelection
    ) {
      const editable = this.__editableForRange(SuperDaemonInstance.activeRange);
      if (editable && editable.focus) {
        editable.focus();
      }
      SuperDaemonInstance.activeSelection.removeAllRanges();
      SuperDaemonInstance.activeSelection.addRange(
        SuperDaemonInstance.activeRange,
      );
      globalThis.document.execCommand("insertHTML", false, text);
      this.__afterInlineInsert(editable);
      return;
    }
    setTimeout(() => {
      const block = this.activeNode;
      if (block && block.textContent === "") {
        block.textContent = text;
        // replacing the contents drops the caret at offset 0, before the
        // insert; put it after so typing just carries on
        this.__caretToEnd(block);
      } else {
        globalThis.document.execCommand("insertHTML", false, text);
      }
      this.__afterInlineInsert(block);
    }, 0);
  }
  /**
   * After Merlin puts text into a block (an emoji or symbol, or what was
   * typed coming back on cancel), clear the block's empty-line hint right
   * away rather than waiting on a mutation observer that may not see it
   * @param {Element} block
   */
  __afterInlineInsert(block) {
    let el = block;
    if (el && el.nodeType === globalThis.Node.TEXT_NODE) {
      el = el.parentElement;
    }
    if (
      el &&
      this.activeHaxBody &&
      typeof this.activeHaxBody.__syncDataHaxEmpty === "function"
    ) {
      this.activeHaxBody.__syncDataHaxEmpty(el);
    }
  }
  /**
   * Collapse the selection to the end of a block's contents
   * @param {Node} node
   */
  __caretToEnd(node) {
    const sel = globalThis.getSelection ? globalThis.getSelection() : null;
    if (!sel || !node) {
      return;
    }
    const range = globalThis.document.createRange();
    range.selectNodeContents(node);
    range.collapse(false);
    sel.removeAllRanges();
    sel.addRange(range);
  }

  /**
   * Merlin closed (Escape, click away or a result): its cancel may have
   * put typed text back into the block, so bring the block's empty-line
   * hint up to date once that has landed
   */
  _superDaemonClosed(_e) {
    const block = this.activeNode;
    setTimeout(() => {
      this.__afterInlineInsert(block);
    }, 0);
  }

  _openExternalLink(link) {
    globalThis.open(link, "_blank");
  }

  async _richTextEditorPromptOpen(e) {
    if (e.detail.element && e.detail.element.gizmo.tag) {
      const fakeNode = globalThis.document.createElement(
        e.detail.element.gizmo.tag,
      );
      // @see haxHook: setupActiveElementForm - allow elements to modify the properties to be rendered
      if (HAXStore.testHook(fakeNode, "setupActiveElementForm")) {
        await HAXStore.runHook(fakeNode, "setupActiveElementForm", [
          e.detail.element,
        ]);
      }
    }
    // support contextual hax hooks for active item form overwrites

    // verify that we are not overflowing, a lot of themes have this ability
    // which renders hax popups very difficult / unreliable to work with
    const compStyles = globalThis.getComputedStyle(globalThis.document.body);
    if (compStyles.getPropertyValue("overflow") == "hidden") {
      this.__overflowHiddenOnOpen = compStyles.getPropertyValue("overflow");
      globalThis.document.body.style.overflow = "auto";
    }
    setTimeout(() => {
      const actions = globalThis.document
        .querySelector("rich-text-editor-prompt")
        .shadowRoot.querySelector("simple-popover");
      if (typeof actions.scrollIntoViewIfNeeded === "function") {
        actions.scrollIntoViewIfNeeded(true);
      } else {
        actions.scrollIntoView({
          behavior: "smooth",
          inline: "center",
          block: "center",
        });
      }
    }, 100);
  }
  // set things back on close event
  _richTextEditorPromptConfirm(e) {
    const target =
      e.detail.value && e.detail.value.target ? e.detail.value.target : null;
    setTimeout(() => {
      // hack for newly created links
      if (this.activeNode && this.activeNode.tagName === "A" && target) {
        this.activeNode.setAttribute("target", target);
        this.refreshActiveNodeForm();
      }
      this._rehydrateInlineEditableState();
    }, 0);
    if (this.__overflowHiddenOnOpen) {
      globalThis.document.body.style.overflow = this.__overflowHiddenOnOpen;
      this.__overflowHiddenOnOpen = null;
    }
  }

  /**
   * Build HAX property definitions for primitives that we support.
   * @note if someone wants to MANUALLY inject definitions similar
   * to how this is doing so they can with this hack from a global
   * application context. This is going to inject a definition
   * at run time that's for a theoretical tag defined with this
   * but that hasn't been used yet.
    globalThis.addEventListener("hax-store-ready", function(e) {
        setTimeout(() => {
          globalThis.HaxStore.requestAvailability().setHaxProperties(globalThis.customElements.get('instruction-card').haxProperties, 'instruction-card');
        }, 1000);
      });
    });
   */
  _buildPrimitiveDefinitions() {
    // sandboxes need a webview definition
    // we don't want people making them but we need to
    // know how to edit them if asked
    if (this._isSandboxed) {
      let webview = {
        type: "element",
        editingElement: "core",
        canScale: true,
        designSystem: {
          card: true,
          primary: true,
        },
        canEditSource: true,
        settings: {
          configure: [
            {
              attribute: "src",
              title: "Source",
              description: "URL for this resource.",
              inputMethod: "textfield",
              icon: "link",
              required: true,
              validationType: "url",
            },
          ],
          advanced: [],
        },
      };
      this.setHaxProperties(webview, "webview");
    }
    let img = {
      canScale: true,
      type: "element",
      designSystem: {
        card: true,
        primary: true,
      },
      editingElement: "core",
      canEditSource: true,
      gizmo: {
        title: "Basic Image",
        description: "Basic image element.",
        icon: "image:image",
        color: "blue-grey",
        tags: ["Media", "media", "img", "html"],
        handles: [],
        meta: {
          author: "W3C",
        },
      },
      settings: {
        configure: [
          {
            attribute: "src",
            title: "Source",
            description: "Image URL.",
            inputMethod: "haxupload",
            fileActions: true,
            noVoiceRecord: true,
            noScreenRecord: true,
            icon: "link",
            required: true,
            validationType: "url",
          },
          {
            attribute: "alt",
            title: "Alt text",
            description: "Alternative text for accessibility and SEO.",
            inputMethod: "alt",
            icon: "accessibility",
          },
          {
            attribute: "height",
            title: "Height",
            description: "Height in pixels. Leave blank to use natural size.",
            inputMethod: "textfield",
            icon: "icons:swap-vert",
          },
        ],
        advanced: [
          {
            attribute: "loading",
            title: "Loading",
            description: "Choose when the image loads.",
            inputMethod: "select",
            options: {
              lazy: "Load when visible",
              auto: "Automatic",
            },
          },
          {
            attribute: "srcset",
            title: "Responsive sources (srcset)",
            description:
              "List image URLs and descriptors (eg. 480w or 2x) so browsers pick the best size for the screen. Stored as the standard srcset attribute.",
            inputMethod: "srcset",
            icon: "image:image",
          },
        ],
      },
      demoSchema: [
        {
          tag: "img",
          content: "",
          properties: {
            src: "https://cdn.hax.cloud/cdn/build/es6/node_modules/@haxtheweb/d-d-d/lib/demo-media/placeholder-3x2.svg",
            alt: "Placeholder image",
            loading: "lazy",
          },
        },
      ],
    };
    this.setHaxProperties(img, "img");
    let figure = {
      canScale: true,
      type: "grid",
      canEditSource: true,
      gizmo: {
        title: "Figure",
        description: "Basic figure element.",
        icon: "hax:figure",
        color: "blue-grey",
        tags: ["Media", "media", "figure", "html"],
        requiresChildren: "figcaption",
        handles: [],
        meta: {
          author: "W3C",
          hidden: true,
        },
      },
      settings: {
        configure: [],
      },
      demoSchema: [
        {
          tag: "figure",
          properties: {},
          content:
            '<img src="https://cdn.hax.cloud/cdn/build/es6/node_modules/@haxtheweb/d-d-d/lib/demo-media/placeholder-3x2.svg" alt="Placeholder image">\n<figcaption><p>Image Caption Here</p></figcaption>',
        },
      ],
    };
    this.setHaxProperties(figure, "figure");
    let figcaption = {
      canScale: true,
      type: "grid",
      editingElement: "core",
      canEditSource: true,
      gizmo: {
        title: "Figure caption",
        description: "Caption for a figure.",
        icon: "image:image",
        color: "blue-grey",
        tags: ["Media", "media", "caption", "figure", "html"],
        handles: [],
        requiresParent: "figure",
        meta: {
          author: "W3C",
          hidden: true,
        },
      },
      settings: {
        configure: [
          {
            slot: "",
            title: "Caption",
            description: "Text shown below the figure.",
            inputMethod: "code-editor",
          },
        ],
      },
      demoSchema: [
        {
          tag: "figcaption",
          properties: {},
          content: "Image Caption Here",
        },
      ],
    };
    this.setHaxProperties(figcaption, "figcaption");
    let mark = {
      type: "element",
      editingElement: "core",
      canScale: false,
      designSystem: {
        primary: true,
      },
      canEditSource: true,
      contentEditable: true,
      gizmo: {
        title: "Highlight",
        description: "Highlight inline text.",
        icon: "editor:highlight",
        color: "yellow",
        tags: ["Text", "highlight", "mark", "html"],
        handles: [],
        meta: {
          author: "W3C",
          hidden: true,
        },
      },
      settings: {
        configure: [
          {
            attribute: "innerText",
            title: "Text",
            description: "Highlighted text.",
            inputMethod: "textfield",
            required: true,
          },
        ],
        advanced: [],
        developer: [],
      },
      demoSchema: [
        {
          tag: "mark",
          content: "Highlight me",
          properties: {},
        },
      ],
    };
    this.setHaxProperties(mark, "mark");
    let abbr = {
      type: "element",
      editingElement: "core",
      canScale: false,
      designSystem: {
        primary: true,
      },
      canEditSource: true,
      contentEditable: true,
      gizmo: {
        title: "Abbreviation",
        description: "Abbreviation with full-term tooltip.",
        icon: "hax:abbr",
        color: "yellow",
        tags: ["Content", "text", "abbr", "html"],
        handles: [],
        meta: {
          author: "W3C",
          hidden: true,
        },
      },
      settings: {
        configure: [
          {
            attribute: "innerText",
            title: "Text",
            description: "Visible abbreviation text.",
            inputMethod: "textfield",
            required: true,
          },
          {
            attribute: "title",
            title: "Word",
            description: "Full term shown on hover.",
            inputMethod: "textfield",
            required: true,
          },
        ],
        advanced: [],
        developer: [],
      },
      demoSchema: [
        {
          tag: "abbr",
          content: "Abbr",
          properties: {
            title: "Abbreviation",
          },
        },
      ],
    };
    this.setHaxProperties(abbr, "abbr");
    let ahref = {
      type: "element",
      editingElement: "core",
      canScale: false,
      designSystem: {
        accent: true,
      },
      canEditSource: true,
      contentEditable: true,
      gizmo: {
        title: "Basic link",
        description: "Words that open a page, a website or a file.",
        icon: "icons:link",
        color: "blue-grey",
        tags: ["Text", "link", "a", "url", "html", "href", "address", "http"],
        handles: [],
        meta: {
          author: "W3C",
        },
      },
      settings: {
        configure: [
          {
            attribute: "href",
            title: "Link",
            description: "Destination URL.",
            inputMethod: "haxupload",
            noScreenRecord: true,
            noVoiceRecord: true,
            noCamera: true,
            icon: "link",
            required: true,
            validationType: "url",
          },
          {
            attribute: "innerText",
            title: "Text",
            description: "Visible link text.",
            inputMethod: "textfield",
            required: true,
          },
          {
            attribute: "target",
            title: "Target",
            description: "Where to open the link.",
            inputMethod: "select",
            options: {
              "": "Same window",
              _blank: "New window - _blank",
              _top: "Top window - _top",
              _parent: "Parent window - _parent",
            },
          },
        ],
        advanced: [],
        developer: [
          {
            attribute: "title",
            title: "Title text",
            description: "Advisory title for accessibility and SEO.",
            inputMethod: "textfield",
          },
          {
            attribute: "rel",
            title: "Rel",
            description: "Relationship to the destination (security/SEO).",
            inputMethod: "select",
            options: {
              noopener: "noopener",
              "noopener noreferrer": "noopener noreferrer",
              "nofollow ": "nofollow",
              "noopener noreferrer nofollow": "noopener noreferrer nofollow",
              opener: "opener",
            },
          },
        ],
      },
      demoSchema: [
        {
          tag: "p",
          content: '<a href="#">Link to content</a>',
          properties: {},
        },
      ],
    };
    // anything can be presented as a link
    this.validGizmoTypes.forEach((val) => {
      ahref.gizmo.handles.push({
        type: val,
        source: "href",
        title: "innerText",
        alt: "title",
      });
    });
    this.setHaxProperties(ahref, "a");
    let p = {
      type: "element",
      editingElement: "core",
      canScale: false,
      designSystem: true,
      canEditSource: true,
      contentEditable: true,
      gizmo: {
        title: "Paragraph",
        description: "Basic paragraph text.",
        icon: "hax:paragraph",
        color: "blue-grey",
        tags: ["Text", "p", "paragraph", "text", "html"],
        handles: [
          {
            type: "content",
            title: "innerHTML",
            alt: "title",
          },
        ],
        meta: {
          author: "W3C",
          outlineDesigner: true, // you sly dog you..
        },
      },
      settings: {
        configure: [],
        advanced: [],
      },
      demoSchema: [
        {
          tag: "p",
          content: "Deep thoughts..",
          properties: {},
        },
      ],
    };
    this.setHaxProperties(p, "p");
    if (this.platformAllows("table")) {
      // table tag which has a custom editing interface
      let table = {
        type: "element",
        editingElement: {
          tag: "editable-table",
          import: "@haxtheweb/editable-table/editable-table.js",
          callback: this.setupEditableTable.bind(this),
        },
        canScale: true,
        canEditSource: false,
        gizmo: {
          title: "Table",
          description: "Display tabular data.",
          icon: "image:grid-on",
          color: "blue-grey",
          tags: [
            "Instructional",
            "table",
            "data",
            "html",
            "grid",
            "matrix",
            "spreadsheet",
            "csv",
            "excel",
          ],
          meta: {
            hidden: true,
            author: "W3C",
          },
        },
        settings: {
          configure: [],
          advanced: [],
        },
      };
      this.setHaxProperties(table, "table");
      // kinda silly but need the definitions for editable-table as well
      let eTable = globalThis.document.createElement("editable-table");
      this.haxAutoloader.appendChild(eTable);
    }

    if (this.platformAllows("iframe")) {
      // iframe needs a wrapper or you can't select them because of the spec
      let iframe = {
        type: "element",
        editingElement: {
          tag: "iframe-loader",
          import: "@haxtheweb/iframe-loader/iframe-loader.js",
          callback: this.setupIframeLoader.bind(this),
        },
        canScale: false,
        designSystem: {
          card: true,
          primary: true,
        },
        canEditSource: false,
        gizmo: {
          title: "iFrame",
          description: "Embed external web content.",
          icon: "hax:iframe",
          color: "blue-grey",
          tags: [
            "Media",
            "iframe",
            "content",
            "url",
            "link",
            "embed",
            "https",
            "html",
            "address",
          ],
          handles: [],
          meta: {
            author: "W3C",
            hidden: true,
          },
        },
        settings: {
          configure: [
            {
              attribute: "src",
              title: "Source",
              description: "URL for this resource.",
              inputMethod: "textfield",
              icon: "link",
              required: true,
              validationType: "url",
            },
          ],
        },
      };
      this.setHaxProperties(iframe, "iframe");
      // gets the definition in by force as if iframes don't exist
      let iframeLoader = globalThis.document.createElement("iframe-loader");
      this.haxAutoloader.appendChild(iframeLoader);
    }

    for (let tag in this.__primsBuilder) {
      let primContentDemo = "";
      const configure = [];
      if (["h1", "h2", "h3", "h4", "h5", "h6"].includes(tag)) {
        primContentDemo = "Heading";
      } else if (tag == "ul" || tag == "ol") {
        primContentDemo = "<li>Item</li><li>Item</li>";
      }
      // list bullet / number styles are DDD style guide presets
      // (DDDStyleGuidePresets.js), not a field of their own
      this.setHaxProperties(
        {
          type: "element",
          editingElement: "core",
          canScale: false,
          designSystem: ["h1", "h2", "h3", "h4", "h5", "h6"].includes(tag)
            ? {
                text: true,
                card: true,
                primary: true,
                designTreatment: true,
              }
            : ["ol", "ul"].includes(tag)
              ? {
                  text: true,
                  card: true,
                  accent: true,
                  primary: true,
                }
              : false,
          canEditSource: true,
          contentEditable: true,
          gizmo: {
            title: this.__primsBuilder[tag].title,
            description: this.__primsBuilder[tag].description,
            icon: this.__primsBuilder[tag].icon,
            tags: this.__primsBuilder[tag].tags || [
              "Text",
              tag,
              "html",
              "text",
            ],
            handles: this.__primsBuilder[tag].handles || [],
            meta: {
              author: "W3C",
              // code is intentionally not inlineOnly here so its block
              // insert option is created for the Merlin block browser; it
              // stays inline via isInlineElement's own list.
              inlineOnly: [
                "em",
                "b",
                "strong",
                "i",
                "strike",
                "u",
                "sub",
                "sup",
                "span",
                "time",
                "cite",
              ].includes(tag)
                ? true
                : false,
              // blockquote + code are un-hidden so their block insert
              // options surface in edit-mode Merlin results (matching the
              // ``` and > markdown triggers).
              hidden: [
                "h1",
                "h2",
                "h3",
                "h4",
                "ul",
                "blockquote",
                "code",
              ].includes(tag)
                ? false
                : true,
              outlineDesigner: ["h2", "ul"].includes(tag) ? true : false, // Oh no you didn't..
            },
          },
          settings: {
            configure: configure,
            advanced: [],
          },
          saveOptions: ["h1", "h2", "h3", "h4", "h5", "h6"].includes(tag)
            ? {
                unsetAttributes: ["data-original-level"],
              }
            : {},
          demoSchema: [
            {
              tag: tag,
              content: primContentDemo,
              properties: {},
            },
          ],
        },
        tag,
      );
    }
    let hr = {
      canScale: true,
      type: "element",
      editingElement: "core",
      designSystem: {
        primary: true,
      },
      canEditSource: false,
      contentEditable: true,
      gizmo: {
        title: "Horizontal line",
        description: "A horizontal divider line",
        icon: "hax:hr",
        tags: ["Text", "hr", "html", "separator"],
        meta: {
          author: "W3C",
        },
      },
      settings: {
        configure: [],
        advanced: [],
      },
      demoSchema: [
        {
          tag: "hr",
          content: "",
          properties: {
            "data-width": "50",
          },
        },
      ],
    };
    this.setHaxProperties(hr, "hr");
  }
  /**
   * A standard event for registering the different pieces of HAX that check in
   * at run time. This allows for additional flexibility down the road as well as
   * registering pieces we never thought of for custom environments.
   * This also ensures that there are object references in the central store
   * but that load at an unknown time during spin up.
   *
   * @param {CustomEvent} e an event that has the piece to register and the object
   */
  _haxStorePieceRegistrationManager(e) {
    if (e.detail && e.detail.piece && e.detail.object) {
      this[e.detail.piece] = e.detail.object;
    }
  }
  /**
   * set up the editableTable to behave as the node itself
   */
  setupEditableTable(editor) {
    this.activeNode = editor;
    setTimeout(() => {
      editor.editMode = true;
      editor.focus();
    }, 0);
  }
  /**
   * set up the iframeLoader to behave as the node itself
   */
  setupIframeLoader(editor) {
    this.activeNode = editor;
    // SHOULD set this itself but just to be sure
    setTimeout(() => {
      editor.disabled = true;
    }, 0);
  }
  /**
   * Insert content in the body.
   */
  async _haxStoreInsertContent(e) {
    if (e.detail) {
      let details = e.detail;
      if (globalThis.customElements.get(details.tag)) {
        let prototypeNode = globalThis.document.createElement(details.tag);
        // @see haxHooks: preProcessInsertContent
        if (this.testHook(prototypeNode, "preProcessInsertContent")) {
          details = await this.runHook(
            prototypeNode,
            "preProcessInsertContent",
            [details, this.activeNode],
          );
        }
      }
      let properties = {};
      // support for properties to be set automatically optionally
      if (typeof details.properties !== typeof undefined) {
        properties = details.properties;
      }

      // Apply style guide defaults for elements inserted via Super Daemon or other insert methods
      // Check if this is coming from a context where we want to apply style guide defaults
      const styleGuideOverride = this._getStyleGuideSchemaOverride(details.tag);
      if (
        styleGuideOverride &&
        styleGuideOverride.demoSchema &&
        styleGuideOverride.demoSchema[0]
      ) {
        const demo = styleGuideOverride.demoSchema[0];
        if (demo.properties) {
          // Merge style guide properties with existing properties
          // Existing properties take precedence over style guide defaults
          properties = { ...demo.properties, ...properties };
        }
      }
      // Special handling for gallery creation
      if (
        properties._isGalleryCreation &&
        properties._originalImageElement &&
        properties._newImageSource
      ) {
        this._createImageGallery(
          properties._originalImageElement,
          properties._newImageSource,
        );
        return;
      }

      // Handle single image gallery creation (Magic File Wand)
      if (properties._isSingleImageGallery && properties._imageSource) {
        this._createSingleImageGallery(properties._imageSource);
        return;
      }

      // support / clean up properties / attributes that have innerHTML / innerText
      // these are reserved words but required for certain bindings
      if (properties.innerHTML) {
        if (details.content == "") {
          details.content = properties.innerHTML;
        }
        delete properties.innerHTML;
      }
      if (properties.innerText) {
        if (details.content == "") {
          details.content = properties.innerText;
        }
        delete properties.innerText;
      }
      // invoke insert or replacement on body, same function so it's easier to trace
      if (
        typeof details.__type !== typeof undefined &&
        details.__type === "inline"
      ) {
        let node = haxElementToNode({
          tag: details.tag,
          content: details.content,
          properties: properties,
        });
        // replace what WAS the active selection w/ this new node
        if (this.activePlaceHolder !== null) {
          this.activePlaceHolder.deleteContents();
          this.activePlaceHolder.insertNode(node);
          this._rehydrateInlineEditableState(node);
        }
        // set it to nothing
        this.activePlaceHolder = null;
      } else if (
        details.replace ||
        details.replacement ||
        details.nextToActive
      ) {
        let node = haxElementToNode({
          tag: details.tag,
          content: details.content,
          properties: properties,
        });
        if (this.activePlaceHolder) {
          this.activeHaxBody.haxReplaceNode(this.activePlaceHolder, node);
          this.activePlaceHolder = null;
        } else if (details.nextToActive && this.activeNode) {
          // special support for an active slot
          if (this.activeHaxBody.__slot && this.activeNode.haxLayoutContainer) {
            this.activeNode.appendChild(node);
          } else {
            this.activeNode.parentNode.insertBefore(node, this.activeNode);
          }
        } else {
          this.activeHaxBody.haxReplaceNode(this.activeNode, node);
        }
      } else if (
        this.activeNode &&
        this.activeNode.parentNode &&
        this.activeNode.parentNode.tagName !== "HAX-BODY"
      ) {
        let node = haxElementToNode({
          tag: details.tag,
          content: details.content,
          properties: properties,
        });
        // allow for inserting things into things but not grid plate
        if (this.activeNode.parentNode.haxLayoutContainer) {
          // support slot if we have one on the activeNode (most likely)
          if (this.activeNode.getAttribute("slot") != null) {
            node.setAttribute("slot", this.activeNode.getAttribute("slot"));
          }
          this.activeHaxBody.haxInsert(
            details.tag,
            details.content,
            properties,
          );
        } else {
          this.activeHaxBody.haxInsert(
            details.tag,
            details.content,
            properties,
          );
        }
      } else {
        this.activeHaxBody.haxInsert(details.tag, details.content, properties);
      }
      this.activeHaxBody.announceInsert([details.tag]);
    }
  }
  /**
   * if given a schema, returns slots as array
   *
   * @param {object} schema
   * @param {boolean} [optionalOnly=false]
   * @returns {array}
   * @memberof HaxStore
   */
  slotsFromSchema(schema, optionalOnly = false) {
    let settings = schema ? schema.settings : {},
      slotsList = [];
    return Object.keys({ ...(settings || {}) })
      .map((setting) =>
        (settings[setting] || []).filter((prop) => {
          let show = !optionalOnly || !prop.required;
          if (
            (!!prop.slot || prop.slot === "") &&
            !slotsList.includes(prop.slot) &&
            show
          ) {
            slotsList.push(prop.slot);
            return true;
          } else {
            return false;
          }
        }),
      )
      .flat();
  }
  /**
   * Check if style guide has schema overrides for a tag
   */
  _getStyleGuideSchemaOverride(tag) {
    if (this.styleGuideSchema && this.styleGuideSchema[tag]) {
      return this.styleGuideSchema[tag];
    }
    return null;
  }

  /**
   * get the schema from a tag
   */
  haxSchemaFromTag(tag) {
    if (tag && tag.toLowerCase) {
      tag = tag.toLowerCase();
      if (this.elementList && this.elementList[tag]) {
        let schema = { ...this.elementList[tag] };

        // Check for style guide overrides
        const styleGuideOverride = this._getStyleGuideSchemaOverride(tag);
        if (styleGuideOverride && styleGuideOverride.demoSchema) {
          schema.demoSchema = styleGuideOverride.demoSchema;
        }
        // placeholder media from the era the Future Traveler is in while
        // you build (a new array; today returns the schema's own)
        schema.demoSchema = eraDemoSchema(
          schema.demoSchema,
          readPreference("hax.travelerEra", "now"),
        );

        return schema;
      }
    }
    return {};
  }
  /**
   * Optional send array, to improve performance and event bubbling better
   */
  _haxStoreInsertMultiple(e) {
    if (e.detail) {
      let properties;
      // after the selected block, each one after the last, so they read in
      // the order they were sent (haxtheweb/issues#3559 S105)
      let after = this.activeHaxBody.activeNode;
      for (let i in e.detail) {
        properties = {};
        // support for properties to be set automatically optionally
        if (typeof e.detail[i].properties !== typeof undefined) {
          properties = e.detail[i].properties;
        }
        this.activeHaxBody.__addAbove = false;
        after = this.activeHaxBody.haxInsert(
          e.detail[i].tag,
          e.detail[i].content,
          properties,
          after,
        );
      }
      this.activeHaxBody.announceInsert(
        Object.values(e.detail).map(({ tag }) => tag),
      );
    }
  }

  /**
   * Set the activeHaxBody and add to the list so we know what to insert into.
   */
  _haxStoreRegisterBody(e) {
    if (e.detail) {
      this.haxBodies.push(e.detail);
      // default active the whatever is last here
      this.activeHaxBody = e.detail;
      // needed so that higher order things can respond to us having a body
      this.write("activeHaxBody", this.activeHaxBody, this);
      this.write("editMode", this.editMode, this);
      // allow this to verify if everything is here or not
      clearTimeout(this.__storeReady);
      this.__storeReady = setTimeout(() => {
        this._storePiecesAllHere(
          this.haxAutoloader,
          this.activeHaxBody,
          this.haxTray,
          this.haxCancel,
        );
      }, 0);
    }
  }
  // divert this event at haxTray
  _superDaemonInsert(e) {
    if (
      SuperDaemonInstance.programTarget &&
      e.detail.properties &&
      (e.detail.properties.src ||
        e.detail.properties.source ||
        e.detail.properties.href)
    ) {
      SuperDaemonInstance.programTarget.value =
        e.detail.properties.src ||
        e.detail.properties.source ||
        e.detail.properties.href;
    } else {
      this.haxTray._processTrayEvent(e);
    }
    SuperDaemonInstance.programTarget = null;
  }

  /**
   * Feature detect on the bar.
   */
  computePolyfillSafe() {
    /**
     * These are our bad actors in polyfill'ed browsers.
     * This means that https://github.com/webcomponents/webcomponentsjs/commit/ce464bb533bf39b544c312906499a6044ee0d30d
     * explains things but basically if shadow-dom is polyfilled
     * then we can't safely execute a DOM manipulating execCommand.
     * This
     */
    if (
      globalThis.document.head &&
      (globalThis.document.head.createShadowRoot ||
        globalThis.document.head.attachShadow)
    ) {
      return true;
    } else {
      console.warn("Shadow DOM missing, certain operations hidden");
      return false;
    }
  }

  /**
   * What makes two app store entries the same app: its name and where and
   * how it connects. Null when the entry has no connection to compare.
   */
  _appIdentity(app) {
    if (!app || !app.connection) {
      return null;
    }
    const details = app.details || {};
    return JSON.stringify([
      details.title || "",
      app.connection.protocol || "",
      app.connection.url || "",
      app.connection.operations || {},
    ]);
  }
  /**
   * Notice that an app was set in HAX; register it
   */
  _haxStoreRegisterApp(e) {
    if (e.detail) {
      const app = e.detail;
      // an app store loaded again registers the same apps again; keep one
      const key = this._appIdentity(app);
      if (
        key &&
        this.appList.some((existing) => this._appIdentity(existing) === key)
      ) {
        return;
      }
      app.index = this.appList.length;
      this.appList = [...this.appList, app];
      this.write("appList", toJS(this.appList), this);
      let defaultType = "media";
      if (
        app.connection.operations &&
        app.connection.operations.browse &&
        app.connection.operations.browse.resultMap &&
        app.connection.operations.browse.resultMap.defaultGizmoType
      ) {
        defaultType =
          app.connection.operations.browse.resultMap.defaultGizmoType;
      }
      // slash command context
      SuperDaemonInstance.defineOption({
        title: this.t.searchApp.replace("{title}", () => app.details.title),
        icon: app.details.icon,
        tags: ["Search", ...app.details.tags, defaultType],
        more:
          app.details.tos && app.details.tos.length > 0
            ? html`<div class="tos-text">${this.t.termsOfService}</div>
                <ul class="tos-text">
                  ${app.details.tos.map((item) => {
                    return html`
                      <li>
                        <a
                          href="${item.link}"
                          target="_blank"
                          rel="noopener nofollow noreferrer"
                          >${item.title}</a
                        >
                      </li>
                    `;
                  })}
                </ul>`
            : null,
        value: {
          name: this.t.searchApp.replace("{title}", () => app.details.title),
          context: "/",
          index: app.index,
          detail: app,
          program: async (input, values) => {
            const t1 = toJS(HAXStore.activeApp);
            const t2 = toJS(HAXStore.appList[values.index]);
            if (t1.index != t2.index) {
              HAXStore.activeApp = toJS(HAXStore.appList[values.index]);
            }
            // Synchronously reset the app-search broker to this app so that
            // requestEndPoint is populated from the app connection data
            // before we query. Without this, loadAppData reads a stale or
            // empty requestEndPoint when Merlin search runs outside HAX
            // edit mode (for example, from the admin dashboard before the
            // editor has loaded the app wiring), producing a request of
            // just ?filename=gif instead of the full x/api/v1 path.
            // hax-app-search only mirrors HAXStore.activeApp into its own
            // activeApp (which triggers _resetAppSearch) while editMode is
            // on, so we bypass that gate here for the Merlin search path.
            if (
              HAXStore.appSearch &&
              typeof HAXStore.appSearch._resetAppSearch === "function"
            ) {
              HAXStore.appSearch._resetAppSearch(values.detail);
            }
            let queryParam = Object.keys(
              values.detail.connection.operations.browse.search,
            )[0];
            let searchDataMap = {};
            searchDataMap[queryParam] = input;
            HAXStore.appSearch.updateSearchValues(searchDataMap);
            // _resetAppSearch scheduled an auto-fire loadAppData via the
            // updated() debounce; clear it so we do not double-fetch since
            // we call loadAppData directly below.
            clearTimeout(HAXStore.appSearch.__debounce);
            let data = await HAXStore.appSearch.loadAppData();
            let results = [];
            await data.forEach(async (item) => {
              let map = item.map;
              let gizmoType = item.type;
              // sanity check as well as guessing based on type if we absolutely have to
              if (
                (!gizmoType ||
                  gizmoType == null ||
                  gizmoType == "" ||
                  gizmoType == "undefined") &&
                map.source
              ) {
                gizmoType = HAXStore.guessGizmoType(map);
              }
              let haxElements = HAXStore.guessGizmo(
                gizmoType,
                map,
                false,
                true,
              );
              // see if we got anything
              if (haxElements.length > 0) {
                if (typeof haxElements[0].tag !== typeof undefined) {
                  haxElements[0].nextToActive = true;
                }
              }
              results.push({
                title: item.title,
                image: item.image,
                tags: [],
                value: {
                  value: haxElements[0].tag,
                  eventName: "insert-tag",
                  properties: haxElements[0].properties,
                },
                context: ["/", "/sources/" + app.details.title.toLowerCase()],
                eventName: "hax-super-daemon-insert-tag",
                path: "/sources/" + app.details.title.toLowerCase(),
              });
            });
            return results;
          },
        },
        context: ["HAX", "/"],
        eventName: "super-daemon-run-program",
        path: "/sources/" + app.details.title.toLowerCase(),
        // media search sits after Insert blocks (blocks rank 0): a group
        // follows the rank of its best result. The site's files lead the group
        priority: this.isSiteFilesApp(app) ? 10 : 20,
      });
      // preconnect apps at registration time
      if (app.connection && app.connection.protocol && app.connection.url) {
        let preconnectlink = globalThis.document.createElement("link");
        preconnectlink.rel = "preconnect";
        preconnectlink.href =
          app.connection.protocol + "://" + app.connection.url;
        globalThis.document.head.appendChild(preconnectlink);
      }
      // we don't care about this after it's launched
      if (
        typeof e.target.parentElement !== typeof undefined &&
        e.target.parentElement.tagName === "HAX-STORE"
      ) {
        e.target.parentElement.removeChild(e.target);
      }
    }
  }

  /**
   * Notice that a stax was set in HAX; register it
   */
  _haxStoreRegisterStax(e) {
    if (e.detail) {
      const newStax = e.detail;

      // Check for duplicates based on data-haxsg-id if available
      const newHaxsgId = newStax.details && newStax.details.haxsgId;
      if (newHaxsgId) {
        const existingStax = this.staxList.find(
          (stax) => stax.details && stax.details.haxsgId === newHaxsgId,
        );

        // If duplicate found, don't add it
        if (existingStax) {
          // Remove the element after processing to clean up
          if (
            typeof e.target.parentElement !== typeof undefined &&
            e.target.parentElement.tagName === "HAX-STORE"
          ) {
            e.target.parentElement.removeChild(e.target);
          }
          return;
        }
      }

      newStax.index = this.staxList.length;
      this.staxList = [...this.staxList, newStax];
      this.write("staxList", this.staxList, this);

      // we don't care about this after it's launched
      if (
        typeof e.target.parentElement !== typeof undefined &&
        e.target.parentElement.tagName === "HAX-STORE"
      ) {
        e.target.parentElement.removeChild(e.target);
      }
    }
  }
  // allow modification of the activation toggle in active body
  // this allows outside tags to inform the hax-body that they
  // are going to modify it's lightDOM children but that it
  // does NOT want it to process the changes
  // example; lightDom insert moved to shadow / processed differently
  // in a way not intended for users to actually have access to modify
  // after the fact
  activeBodyIgnoreActive(status) {
    this.activeHaxBody.__ignoreActive = status;
  }
  /**
   * Helper to convert dash to camel; important when reading attributes.
   */
  dashToCamel(str) {
    return str.replace(/-([a-z])/g, function (g) {
      return g[1].toUpperCase();
    });
  }
  /**
   * Convert HTML into HAX Elements; if its valid HTML
   */
  /**
   * Register where saved templates live (haxtheweb/issues#3052). HAX itself
   * stores none: a CMS hands it an object that lists, loads, saves, renames
   * and removes them, and the tray and outline call it. null takes it away.
   *
   * provider = {
   *   scopes(): Promise<[{ scope, label }]>   where a template can be kept
   *   list(): Promise<[{ id, scope, title, metadata }]>  no HTML
   *   load(scope, id): Promise<string>        one template's HTML
   *   save({ scope, title, metadata, content }): Promise<record>
   *   rename(scope, id, title): Promise<record>
   *   remove(scope, id): Promise<void>
   *   optional, for templates that carry the site files they use:
   *   carriesFiles(): Boolean
   *   carryFiles(scope, id): Promise<[{ path, size }]>
   *   use(scope, id): Promise<{ content, files }>
   * }
   * Every method rejects with an Error whose message can be shown.
   */
  registerTemplateProvider(provider) {
    this.templateProvider =
      provider && typeof provider === "object" ? provider : null;
    this.templatesChanged();
  }
  /**
   * Tell the tray (and anything else showing templates) to list them again
   */
  templatesChanged() {
    globalThis.dispatchEvent(
      new CustomEvent("hax-templates-changed", {
        bubbles: false,
        cancelable: false,
        composed: false,
        detail: { provider: this.templateProvider },
      }),
    );
  }
  /**
   * One saved template as HAX element objects, ready for
   * hax-insert-content-array. Asks the provider for its HTML only now, so
   * a list of templates never carries their content.
   * A template that carries files (ref.files > 0) is used rather than
   * loaded, so its files are copied into this site and its references
   * point at them.
   * @param {Object} ref { scope, id, files }
   * @returns {Promise<Array>}
   */
  async templateToHaxElements(ref) {
    const provider = this.templateProvider;
    if (!provider || !ref) {
      return [];
    }
    const content =
      ref.files > 0 &&
      typeof provider.use === "function" &&
      provider.carriesFiles?.()
        ? (await provider.use(ref.scope, ref.id)).content
        : await provider.load(ref.scope, ref.id);
    return this.htmlToHaxElements(typeof content === "string" ? content : "");
  }
  async htmlToHaxElements(html) {
    let elements = [];
    let fragment = sanitizeHTMLForImport(html, {
      sanitizeTemplateContents: true,
      encapsulateScriptTags: true,
    });
    // test that this is valid HTML before we dig into it as elements
    // and that it actually has children prior to parsing for children
    if (fragment.children) {
      const validTags = this.validTagList;
      const children = fragment.children;
      // loop over the new nodes
      for (let i = 0; i < children.length; i++) {
        // verify this tag is a valid one
        if (
          typeof children[i].tagName !== typeof undefined &&
          validTags.includes(children[i].tagName.toLowerCase())
        ) {
          elements.push(await nodeToHaxElement(children[i], null));
        }
      }
    }
    return elements;
  }

  /**
   * Force app store loading if it hasn't loaded yet
   */
  async forceAppStoreLoad() {
    // Only force load if not already loaded and we have the necessary pieces
    if (
      !this.appStoreLoaded &&
      this.ready &&
      this.__appStoreData &&
      this.haxAutoloader
    ) {
      await this._loadAppStoreData(this.__appStoreData);
    }
    // Also try to trigger from appStore property if set
    else if (
      !this.appStoreLoaded &&
      this.appStore &&
      this.appStore.url &&
      this.haxAutoloader
    ) {
      this.loadAppStoreFromRemote();
    }
  }

  /**
   * Convert a node to the correct content object for saving.
   * This DOES NOT accept a HAXElement which is similar
   */
  async nodeToContent(node) {
    // @see haxHooks: preProcessNodeToContent
    if (this.testHook(node, "preProcessNodeToContent")) {
      node = await this.runHook(node, "preProcessNodeToContent", [node]);
    }
    // preprocess could have destroyed the node in the process
    if (node && !node.tagName) {
      return node;
    }
    let tag = node.tagName.toLowerCase();
    // support sandboxed environments which
    // will hate iframe tags but love webview
    if (this._isSandboxed && tag === "webview") {
      tag = "iframe";
    }
    // force any and all content being taken from a dom node to content to be forced into sandbox mode
    // this way we can ensure that we don't have any scripts running that confuse the user into
    // leaking sensitive information
    if (tag === "iframe") {
      const frameSrc = node.getAttribute("src");
      // same-origin uploaded .html/.xml are never allowed to be framed
      if (isSameOriginUploadedMarkup(frameSrc)) {
        node.removeAttribute("src");
      }
      // allow-same-origin is only safe for cross-origin sources
      node.setAttribute("sandbox", iframeSandboxForSource(frameSrc));
    }

    let content = "";
    // start to rebuild the same tag we got in a generalized way
    content += "<" + tag;
    // account for things that say NOT to save slot values
    let props = this.elementList[tag];
    let propvals = {};
    // the name the text editor gives the block being edited never saves
    stripEditingName(node);
    // prevent these from being put in the DOM
    let badAttributes = [
      "data-rte-editing-name",
      "data-hax-ray",
      "data-hax-layout",
      "data-hax-grid",
      "data-hax-active",
      "data-hax-empty",
      "data-hax-auto",
      // contrast backdrop measured at run time (@haxtheweb/utils/lib/svg-contrast.js)
      "data-hax-contrast",
      '="true"',
      "contenteditable",
      "draggable",
      "role",
      "t",
    ];
    // remove any attributes that are not allowed
    for (let i = 0; i < badAttributes.length; i++) {
      node.removeAttribute(badAttributes[i]);
    }
    removeBadJSEventAttributes(node);
    // grab all of the original's attributes, and pass them to the replacement
    for (let j = 0, l = node.attributes.length; j < l; ++j) {
      let nodeName = node.attributes.item(j).nodeName;
      let value = node.attributes.item(j).value;
      // encode objects and arrays because they are special
      if (
        nodeName != "style" &&
        (typeof value === typeof Object || value.constructor === Array)
      ) {
        propvals[nodeName] = JSON.stringify(value).replace(
          new RegExp('"', "g"),
          "&quot;",
        );
      }
      // only write things that aren't empty
      else if (value != null && !isNullText(tag, nodeName, value)) {
        if (value === true || value === "true") {
          propvals[nodeName] = true;
        } else if (value === false) {
          // do nothing, no reason to record false unless written as text
          // in which case below will capture it
        } else {
          // ensure that value doesn't have " in it unencoded
          if (typeof value === "string" && value !== "") {
            value = value.replace(new RegExp("&", "g"), "&amp;");
            value = value.replace(new RegExp('"', "g"), "&quot;");
            value = value.replace(new RegExp("<", "g"), "&#60;");
            value = value.replace(new RegExp(">", "g"), "&#62;");
            propvals[nodeName] = value;
          }
          // special handling for empty string cause it might mean boolean
          // or it might be a string
          else if (value === "") {
            if (value == "" && node.attributes.item(j).value != "") {
              value = node.attributes.item(j).value;
            }
            propvals[nodeName] = value;
          } else {
            propvals[nodeName] = value;
          }
        }
      }
    }
    // now look through properties
    let tmpProps;
    // relatively cross library
    if (globalThis.customElements.get(tag)) {
      tmpProps = globalThis.customElements.get(tag).properties;
    }
    // weak fallback
    if (typeof tmpProps === typeof undefined) {
      tmpProps = node.__data;
    }
    if (typeof tmpProps !== typeof undefined) {
      for (let j in tmpProps) {
        // skip innerHTML and innerText as they should be handled as content, not attributes
        if (j === "innerHTML" || j === "innerText") {
          continue;
        }
        let nodeName = camelToDash(j);
        let value = null;
        // prefer local value over properties object if possible
        if (typeof node[j] !== typeof undefined) {
          value = node[j];
        }
        // never allow read only things to recorded as they
        // are run-time creation 99% of the time
        // this is very polymer specific but it allows readOnly and computed props
        // Lit's `state: true` marks internal reactive state, never an attribute
        // also __ is a popular convention for private values so let's skip them
        if (
          !tmpProps[j].readOnly &&
          !tmpProps[j].computed &&
          !tmpProps[j].state &&
          value !== tmpProps[j].value &&
          !nodeName.startsWith("__") &&
          !haxIsUnsetDefault(node, tag, j, nodeName, value)
        ) {
          // encode objects and arrays because they are special
          if (
            value != null &&
            (typeof value === "object" || value.constructor === Array)
          ) {
            if (value.constructor === Array && value != []) {
              try {
                propvals[nodeName] = JSON.stringify(value).replace(
                  new RegExp('"', "g"),
                  "&quot;",
                );
              } catch {
                // circular reference or other serialization issue, skip
              }
            } else if (typeof value === "object" && value != {}) {
              try {
                propvals[nodeName] = JSON.stringify(value).replace(
                  new RegExp('"', "g"),
                  "&quot;",
                );
              } catch {
                // circular reference or other serialization issue, skip
              }
            }
          }
          // only write things that aren't empty
          else if (value != null && !isNullText(tag, nodeName, value)) {
            if (value === true || value === "true") {
              propvals[nodeName] = true;
            } else if (value === false) {
              // do nothing, no reason to record false unless written as text
              // in which case below will capture it
            } else {
              // ensure that value doesn't have " in it unencoded
              if (typeof value === "string" && value !== "") {
                value = value.replace(new RegExp("&", "g"), "&amp;");
                value = value.replace(new RegExp('"', "g"), "&quot;");
                value = value.replace(new RegExp("<", "g"), "&#60;");
                value = value.replace(new RegExp(">", "g"), "&#62;");
                propvals[nodeName] = value;
              }
              // special handling for empty string cause it might mean boolean
              // or it might be a string
              else if (value === "") {
                if (value == "" && tmpProps[j].value != "") {
                  value = tmpProps[j].value;
                } else if (value === "" && tmpProps[j].value == "") {
                  // do nothing, the default value is empty
                  // so lets record less data
                }
              } else {
                propvals[nodeName] = value;
              }
            }
          }
        }
      }
    }
    // support for tag defining which properties NOT to save
    // for simplification, everything is an attribute during this
    // operation
    if (
      typeof props !== typeof undefined &&
      typeof props.saveOptions.unsetAttributes !== typeof undefined
    ) {
      for (let i in props.saveOptions.unsetAttributes) {
        delete propvals[props.saveOptions.unsetAttributes[i]];
      }
    }
    // specialized clean up for some that can leak through from above
    // and are edge case things because #hashtag gotta love HTML attributes
    // and the webview tag. facepalm.
    let delProps = ["inner-text", "inner-html", "tabindex", "guestinstance"];
    for (let delProp in delProps) {
      if (typeof propvals[delProps[delProp]] !== typeof undefined) {
        delete propvals[delProps[delProp]];
      }
    }
    // remove id attribute if it's empty, somehow misses above
    if (typeof propvals.id !== typeof undefined && propvals.id === "") {
      delete propvals.id;
    }
    // drop these known things we never want to save
    delete propvals.draggable;
    delete propvals.contenteditable;
    delete propvals.role;
    delete propvals.t;
    delete propvals["data-hax-ray"];
    delete propvals["data-hax-layout"];
    delete propvals["data-hax-grid"];
    delete propvals["data-hax-active"];
    delete propvals["data-hax-empty"];
    delete propvals["data-hax-auto"];
    delete propvals["schema-map"];
    // "it has scrolled into view" is what the page looks like right now,
    // not content: saved, it made a page that was only scrolled read as
    // edited, so Cancel asked about changes nobody made
    // (haxtheweb/issues#3546)
    delete propvals["element-visible"];
    if (propvals.class == "") {
      delete propvals.class;
    }
    // run through the rest and print to the dom
    for (let i in propvals) {
      if (propvals[i] === true) {
        content += " " + i;
      } else {
        content += " " + i + '="' + propvals[i] + '"';
      }
    }
    // set the opening tag, support self-closing void tags
    let voidTags = [
      "area",
      "base",
      "br",
      "col",
      "embed",
      "hr",
      "img",
      "input",
      "keygen",
      "link",
      "meta",
      "param",
      "source",
      "track",
      "wbr",
    ];
    if (voidTags.includes(tag)) {
      content += "/>";
    } else {
      content += ">";
    }
    // try and work against anything NOT a P tag
    if (typeof props === typeof undefined || !props.saveOptions.wipeSlot) {
      // get content that is in the slots
      let slotnodes = node.childNodes;
      // the progressiveEnhancement hook below writes a fresh fallback copy,
      // so an earlier saved copy (marked data-prog-fallback) is left out;
      // keeping it added one more copy on every save
      const skipOldFallback = this.testHook(node, "progressiveEnhancement");
      // ensure there's something inside of this
      if (slotnodes.length > 0) {
        // loop through everything found in the slotted area and put it back in
        for (let j = 0, len2 = slotnodes.length; j < len2; j++) {
          if (
            skipOldFallback &&
            slotnodes[j].nodeType === 1 &&
            slotnodes[j].hasAttribute("data-prog-fallback")
          ) {
            continue;
          }
          if (typeof slotnodes[j].tagName !== typeof undefined) {
            // if we're a custom element, keep digging, otherwise a simple
            // self append is fine unless template tag cause it's a special
            // case for the web in general as it'll register as not a primitive
            // even though it is...
            if (
              (!this.HTMLPrimativeTest(slotnodes[j]) ||
                (this.HTMLPrimativeTest(slotnodes[j]) &&
                  slotnodes[j].children.length > 0)) &&
              slotnodes[j].tagName !== "TEMPLATE"
            ) {
              content += await this.nodeToContent(slotnodes[j]);
            } else {
              stripEditingName(slotnodes[j]);
              for (let i = 0; i < badAttributes.length; i++) {
                slotnodes[j].removeAttribute(badAttributes[i]);
              }
              removeBadJSEventAttributes(slotnodes[j]);
              content += slotnodes[j].outerHTML;
            }
          }
          // keep comments with a special case since they need wrapped
          else if (slotnodes[j].nodeType === 8) {
            content += "<!-- " + slotnodes[j].textContent + " -->";
          }
          // keep everything NOT an element at this point, this helps
          // preserve whitespace because we're crazy about accuracy
          else if (
            slotnodes[j].nodeType !== 1 &&
            typeof slotnodes[j].textContent !== typeof undefined &&
            slotnodes[j].textContent !== "undefined"
          ) {
            content += htmlEntities(slotnodes[j].textContent);
          }
        }
      }
    }
    // @see haxHooks: progressiveEnhancement
    if (this.testHook(node, "progressiveEnhancement")) {
      content += await this.runHook(node, "progressiveEnhancement", [node]);
    }
    // don't put return for span since it's an inline tag
    if (tag === "span") {
      content += "</" + tag + ">";
    } else if (tag === "hr" || tag === "br" || tag === "img") {
      // do nothing for self-closing tags they'll resolve themselves
    }
    // close the tag, placing a return in output for block elements
    else {
      content += "</" + tag + ">" + "\n";
    }
    // spacing niceness for output readability
    content = content.replace(/&nbsp;/gm, " ");
    // target and remove hax specific things from output if they slipped through
    content = replaceLazyRun(content, [' data-hax-ray="', '"'], {
      ignoreCase: true,
      crossLines: true,
    });
    content = replaceLazyRun(content, [' data-hax-active="', '"'], {
      ignoreCase: true,
      crossLines: true,
    });
    content = replaceLazyRun(content, [' data-hax-contrast="', '"'], {
      ignoreCase: true,
      crossLines: true,
    });
    content = content.replace(/ class=""/gim, "");
    content = content.replace(/ style=""/gim, "");
    content = replaceLazyRun(content, [' contenteditable="', '"'], {
      ignoreCase: true,
      crossLines: true,
    });
    content = replaceLazyRun(content, [' data-rte-editing-name="', '"'], {
      ignoreCase: true,
      crossLines: true,
    });
    content = replaceLazyRun(content, [' t="', '"'], {
      ignoreCase: true,
      crossLines: true,
    });
    // wipe pure style spans which can pop up on copy paste if we didn't catch it
    // also ensure that we then remove purely visual chars laying around
    // this also helps clean up when we did a normal contenteditable paste
    // as opposed to our multi-element sanitizing option that we support
    content = replaceLazyRun(content, ['<span style="', '">'], {
      ignoreCase: true,
      replacement: "<span>",
    });
    content = content.replace(/<span>\s*?<\/span>/g, " ");
    content = content.replace(/<span><br\/><\/span>/gm, "");
    // account for things that on normal paste would pick up too many css vars
    content = replaceLazyRun(content, ['<strong style="', '">'], {
      ignoreCase: true,
      replacement: "<strong>",
    });
    content = replaceLazyRun(content, ['<b style="', '">'], {
      ignoreCase: true,
      replacement: "<b>",
    });
    content = replaceLazyRun(content, ['<strike style="', '">'], {
      ignoreCase: true,
      replacement: "<strike>",
    });
    content = replaceLazyRun(content, ['<em style="', '">'], {
      ignoreCase: true,
      replacement: "<em>",
    });
    content = replaceLazyRun(content, ['<i style="', '">'], {
      ignoreCase: true,
      replacement: "<i>",
    });
    // empty with lots of space
    content = content.replace(/<p>(\s*)<\/p>/gm, "<p></p>");
    // empty p / more or less empty
    content = content.replace(/<p>&nbsp;<\/p>/gm, "<p></p>");
    // br somehow getting through here
    content = content.replace(/<p><br\/><\/p>/gm, "<p></p>");
    content = content.replace(/<p><br><\/p>/gm, "<p></p>");
    // @see haxHooks: postProcessNodeToContent
    if (this.testHook(node, "postProcessNodeToContent")) {
      content = await this.runHook(node, "postProcessNodeToContent", [content]);
    }
    return content;
  }
  /**
   * Basic HTML Primitives test
   */
  HTMLPrimativeTest(node) {
    if (
      typeof node.tagName !== typeof undefined &&
      node.tagName.indexOf("-") === -1
    ) {
      return true;
    }
    return false;
  }
  /**
   * Filter app store apps to those that accept this file source.
   */
  getHaxAppStoreTargets(type) {
    const appList = toJS(this.appList);
    let targets = appList.filter((app) => {
      if (typeof app.connection.operations.add !== typeof undefined) {
        let add = app.connection.operations.add;
        if (
          typeof add.acceptsGizmoTypes !== typeof undefined &&
          add.acceptsGizmoTypes.includes(type)
        ) {
          return true;
        }
      }
      return false;
    });
    return targets;
  }
  /**
   * refresh / rebuild the form based on active item
   */
  /**
   * Register a live verdict for a Configure field. While the author types in
   * a field named `property` (alt, media-title...), the tray asks
   * `provider(value, node)` and shows what it returns under the field:
   * `{ status: "fix" | "check" | "ok", label, text }`, or null for nothing.
   * It may add `toggle: { label, checked, onChange(checked, field) }` for a
   * switch under the verdict (alt text's "Decorative image").
   * The application decides the rules (HAXcms uses the same ones as its
   * Dashboard reports), so editor and reports agree.
   * @param {string} property the element property the field edits
   * @param {Function} provider (value, node) => verdict or null
   */
  registerFieldFeedback(property, provider) {
    if (typeof property !== "string" || typeof provider !== "function") {
      return;
    }
    this.__fieldFeedback[property] = provider;
  }
  /**
   * The verdict for one field's current value on `node`, or null
   */
  fieldFeedback(property, value, node) {
    const provider = this.__fieldFeedback[property];
    if (!provider || !node) {
      return null;
    }
    try {
      return provider(value, node) || null;
    } catch {
      return null;
    }
  }
  async refreshActiveNodeForm() {
    this.haxTray.activeHaxElement = await nodeToHaxElement(
      this.haxTray.activeNode,
      null,
    );
    await this.haxTray._setupForm();
  }
  /**
   * Generate Hax Element prototype.
   */
  haxElementPrototype(gizmo, properties, content = "") {
    return {
      tag: gizmo.tag,
      properties: properties,
      content: content,
      gizmo: gizmo,
    };
  }
  /**
   * Slot content w/ support for custom elements in slot.
   */
  async getHAXSlot(node) {
    // we can skip all of this if we have a text element / HTML prim!
    if (this.isTextElement(node)) {
      return node.innerHTML;
    }
    let content = "";
    let slotnodes = node.childNodes;
    // ensure there's something inside of this
    if (slotnodes.length > 0) {
      // loop through everything found in the slotted area and put it back in
      for (let j = 0, len2 = slotnodes.length; j < len2; j++) {
        if (!slotnodes[j]) return;
        if (typeof slotnodes[j].tagName !== typeof undefined) {
          // if we're a custom element, keep digging, otherwise a simple
          // self append is fine.
          if (slotnodes[j].tagName.indexOf("-") > 0) {
            content += "  " + (await this.nodeToContent(slotnodes[j])) + "\n";
          } else {
            content += "  " + slotnodes[j].outerHTML + "\n";
          }
        }
        // keep comments with a special case since they need wrapped
        else if (slotnodes[j].nodeType === 8) {
          content += "<!-- " + slotnodes[j].textContent + " -->";
        }
        // keep everything NOT an element at this point, this helps
        // preserve whitespace because we're crazy about accuracy
        else if (
          slotnodes[j].nodeType !== 1 &&
          typeof slotnodes[j].textContent !== typeof undefined &&
          slotnodes[j].textContent !== "undefined"
        ) {
          content += slotnodes[j].textContent;
        }
      }
    }
    return content;
  }
  /**
   * Notice that a property off an element was set in HAX some place; register it here
   */
  async _haxStoreRegisterProperties(e) {
    if (e.detail && e.detail.properties && e.detail.tag) {
      // only register tag if we don't know about it already
      if (!this.elementList[e.detail.tag]) {
        let detail = e.detail;
        detail.properties = await this.attemptGizmoTranslation(
          detail.tag,
          detail.properties,
        );

        // look for a gizmo; it's not required, technically.
        let gizmo = detail.properties.gizmo;
        if (gizmo) {
          gizmo.tag = detail.tag;

          // validate whether platformConfig allows the block
          if (
            !this.platformAllows(gizmo.tag) &&
            !this.requiredPrimitives.has(gizmo.tag) &&
            !(gizmo.tag === "site-view" && this.platformAllows("views"))
          ) {
            gizmo.platformRestricted = true;
          } else {
            gizmo.platformRestricted = false;
          }

          let gizmos = this.gizmoList;
          gizmos.push(gizmo);
          this.gizmoList = [...gizmos];
          this.write("gizmoList", gizmos, this);
          // Auto-register any declarative shortcut(s) the gizmo declares
          // (haxProperties.gizmo.shortcut) into the shared registry BEFORE
          // building the insert option so the option can reference the
          // resolved shortcut id and render a chip in Merlin. Markdown
          // entries default their insert tag to the gizmo's tag when omitted.
          let insertShortcutId = "";
          if (gizmo.shortcut) {
            const shortcuts = Array.isArray(gizmo.shortcut)
              ? gizmo.shortcut
              : [gizmo.shortcut];
            shortcuts.forEach((entry, idx) => {
              if (!entry || typeof entry !== "object") return;
              const descriptor = { ...entry };
              if (
                (descriptor.type === "markdown" || descriptor.trigger) &&
                !descriptor.tag
              ) {
                descriptor.tag = gizmo.tag;
              }
              if (!descriptor.context) {
                descriptor.context = "edit";
              }
              const stored =
                KeyboardShortcutManagerInstance.register(descriptor);
              if (stored && stored.id && idx === 0) {
                insertShortcutId = stored.id;
              }
            });
          }
          // Fallback: if the gizmo's tag matches a registered markdown
          // shortcut (e.g. a primitive like h3/ul), surface that trigger so
          // its insert option still shows the matching markdown chip.
          if (!insertShortcutId) {
            const md = KeyboardShortcutManagerInstance.getMarkdownByTag(
              gizmo.tag,
            );
            if (md) {
              insertShortcutId = md.id;
            }
          }
          // only add in support for commands we'd expect to see
          if (!gizmo.meta || (!gizmo.meta.inlineOnly && !gizmo.meta.hidden)) {
            if (this.platformAllows("addBlock") && !gizmo.platformRestricted) {
              SuperDaemonInstance.defineOption({
                title: gizmo.title,
                description: gizmo.description || "",
                icon: gizmo.icon,
                tags: gizmo.tags || [],
                inline: true,
                value: {
                  value: gizmo.tag,
                  eventName: "insert-tag",
                  demoSchema: true,
                },
                context: "HAX",
                eventName: "hax-super-daemon-insert-tag",
                path: "HAX/insert/block/" + gizmo.tag,
                shortcut: insertShortcutId,
              });
            }
          }
        }
        this.elementList[detail.tag] = detail.properties;
        // only push new values on if we got something new
        if (
          !this.validTagList.find((element) => {
            return element === detail.tag;
          })
        ) {
          this.validTagList.push(detail.tag);
        }
        // push to grid list IF this marks itself as a grid
        if (
          detail.properties.type == "grid" &&
          !this.validGridTagList.find((element) => {
            return element === detail.tag;
          })
        ) {
          this.validGridTagList.push(detail.tag);
        }
        // @see haxHook: gizmoRegistration - allow elements to define their own
        // custom functionality to run when a gizmo is registered
        //console.warn(e.detail.tag);
        if (
          globalThis.customElements.get(e.detail.tag) &&
          this.testHook(
            globalThis.document.createElement(e.detail.tag),
            "gizmoRegistration",
          )
        ) {
          await this.runHook(
            globalThis.document.createElement(e.detail.tag),
            "gizmoRegistration",
            [this],
          );
        }
      }
      // delete this tag if it was in the autoloader as it has served it's purpose.
      if (
        typeof e.target.parentElement !== typeof undefined &&
        e.target.parentElement.tagName === "HAX-AUTOLOADER"
      ) {
        this.haxAutoloader.removeChild(e.target);
      }
    }
  }
  /**
   * Legacy markdown shortcut map derived from the shared registry.
   * Returns the { trigger: { tag, content } } shape HAXStore historically
   * held so existing readers (About dialog, hax-body fallback) keep working
   * without knowing about the registry. The registry remains the single
   * source of truth; mutating this object does not write back.
   */
  get keyboardShortcuts() {
    const map = {};
    KeyboardShortcutManagerInstance.getByType("markdown").forEach((d) => {
      map[d.trigger] = { tag: d.tag, content: d.content };
    });
    return map;
  }
  get activeGizmo() {
    let gizmo = toJS(this._calculateActiveGizmo(this.activeNode));
    this.write("activeGizmo", gizmo, this);
    return gizmo;
  }
  // find node index / order based on
  get activeNodeIndex() {
    let nodeLookup = null;
    if (this.activeNode) {
      Array.from(toJS(this.activeHaxBody).children).map((el, i) => {
        if (
          toJS(this.activeNode) === el ||
          toJS(this.activeNode).parentElement === el
        ) {
          nodeLookup = i;
        }
      });
    }
    return nodeLookup;
  }
  /**
   * Find the settings field a locale overlay entry translates.
   * Entries that name the field they translate (`property`, `attribute`
   * or `slot`) are matched on that key, so reordering fields in the base
   * haxProperties does not mislabel translations. Entries without one fall
   * back to the field at the same array index (original behavior).
   * @param {Array} fields settings group from the base haxProperties
   * @param {Object} entry translated entry from the locale overlay
   * @param {Number} index position of the entry in the overlay
   * @returns {Object|null} matching field, or null when there is none
   */
  _matchTranslatedSetting(fields, entry, index) {
    if (!entry || typeof entry !== "object") {
      return null;
    }
    const identity = ["property", "attribute", "slot"].find(
      (key) => typeof entry[key] === "string",
    );
    if (identity) {
      return (
        fields.find((field) => field && field[identity] === entry[identity]) ||
        null
      );
    }
    return fields[index] && typeof fields[index] === "object"
      ? fields[index]
      : null;
  }
  /**
   * Write translated text onto a list of settings fields. The block's own
   * schema decides which fields and options exist; a locale file only
   * supplies their text. So an option or a nested field the locale file does
   * not know yet stays, in the text it already has.
   * @param {Array} fields settings from the base haxProperties, changed in place
   * @param {Array} overlay the same settings from the locale file
   */
  _translateSettings(fields, overlay) {
    const isMap = (value) =>
      value && typeof value === "object" && !Array.isArray(value);
    overlay.forEach((entry, index) => {
      const target = this._matchTranslatedSetting(fields, entry, index);
      if (!target) {
        return;
      }
      for (let j in entry) {
        // identity keys only locate the field; never overwrite them
        if (["property", "attribute", "slot"].includes(j)) {
          continue;
        }
        if (j === "properties") {
          // fields of a repeating item
          if (Array.isArray(target[j]) && Array.isArray(entry[j])) {
            this._translateSettings(target[j], entry[j]);
          }
        } else if (j === "options" && isMap(target[j]) && isMap(entry[j])) {
          target[j] = Object.fromEntries(
            Object.entries(target[j]).map(([value, label]) => [
              value,
              Object.hasOwn(entry[j], value) ? entry[j][value] : label,
            ]),
          );
        } else {
          target[j] = entry[j];
        }
      }
    });
  }
  /**
   * Where a block's package keeps its locales, worked out from the import
   * path HAX loaded it with (app store autoloader, else the dynamic import
   * registry). Only @haxtheweb/<package>/ paths qualify; their locales sit
   * at the package root.
   */
  _packageLocalesPath(tag) {
    let importPath =
      this.__elementImportPaths && this.__elementImportPaths[tag];
    if (
      !importPath &&
      globalThis.DynamicImportRegistry &&
      globalThis.DynamicImportRegistry.instance &&
      typeof globalThis.DynamicImportRegistry.instance.getPathToTag ===
        "function"
    ) {
      importPath = globalThis.DynamicImportRegistry.instance.getPathToTag(tag);
    }
    if (typeof importPath !== "string") {
      return null;
    }
    // resolve first: unset base paths look like
    // .../@haxtheweb/hax-body/lib/hax-store.js/../../../../@haxtheweb/<pkg>/...
    // so the `..` segments must collapse before we look for the package
    let resolved;
    try {
      const url = new URL(importPath, globalThis.document.baseURI);
      // ignore any query / hash so only the path decides the package
      resolved = url.href.split(/[?#]/)[0];
    } catch {
      return null;
    }
    // the element's own package is the last @haxtheweb/<pkg> in the path
    const at = resolved.lastIndexOf("@haxtheweb/");
    if (at === -1) {
      return null;
    }
    const pkgEnd = resolved.indexOf("/", at + "@haxtheweb/".length);
    if (pkgEnd === -1) {
      return null;
    }
    return `${resolved.substring(0, pkgEnd)}/locales`;
  }
  /**
   * Register `<tag>.haxProperties` with the i18n manager so a block's editor
   * labels translate from its package's locales folder without a per-element
   * gizmoRegistration hook. File-based schemas
   * (<package>/lib/<tag>.haxProperties.json) resolve from the schema URL;
   * inline schemas resolve from the element's import path. Blocks that
   * already registered are left alone.
   */
  _registerHaxPropertiesLocales(tag) {
    if (typeof tag !== "string" || !tag) {
      return;
    }
    const namespace = `${tag}.haxProperties`;
    if (I18NManagerStore.elements.find((el) => el.namespace === namespace)) {
      return;
    }
    // built-in HTML blocks (p, h2, img, a...) have no hyphen and no custom
    // element definition; their schemas live in hax-body, so their editor
    // labels translate from hax-body's own locales folder
    if (!tag.includes("-")) {
      I18NManagerStore.registerLocalization({
        namespace: namespace,
        localesPath:
          new URL("../locales/hax.en.json", import.meta.url).href + "/../",
      });
      return;
    }
    const definition = globalThis.customElements.get(tag);
    if (!definition) {
      return;
    }
    // a block from outside the HAX build (a plugin's) says itself where its
    // labels are and which languages it has: the build's manifest lists only
    // its own elements
    const own = definition.haxPropertiesLocales;
    if (own && own.localesPath && Array.isArray(own.locales)) {
      I18NManagerStore.registerLocalization({
        namespace: namespace,
        localesPath: own.localesPath,
        locales: [...own.locales],
      });
      return;
    }
    let source;
    try {
      source = definition.haxProperties;
    } catch {
      return;
    }
    let localesPath = null;
    if (typeof source === "string") {
      if (source.split("?")[0].endsWith(`/lib/${tag}.haxProperties.json`)) {
        localesPath = new URL("../locales", source).href;
      }
    } else if (source && typeof source === "object") {
      localesPath = this._packageLocalesPath(tag);
    }
    if (!localesPath) {
      return;
    }
    I18NManagerStore.registerLocalization({
      namespace: namespace,
      localesPath: localesPath,
    });
  }
  async attemptGizmoTranslation(tag, properties) {
    let translationMap = null;
    this._registerHaxPropertiesLocales(tag);
    // support locales if available and not default lang
    try {
      translationMap = await I18NManagerStore.loadNamespaceFile(
        tag + ".haxProperties",
      );
    } catch {
      // intentionally empty
    }
    // if we have a map, rewrite the matching properties within the objects
    if (
      !translationMap &&
      globalThis.customElements.get(tag) &&
      globalThis.customElements.get(tag).haxProperties
    ) {
      try {
        translationMap = globalThis.customElements.get(tag).haxProperties;
        // support
        if (typeof translationMap === "string") {
          const response = await fetch(translationMap);
          if (response && response.ok && response.json) {
            translationMap = await response.json();
          } else {
            translationMap = false;
          }
        }
      } catch {
        translationMap = false;
      }
    }
    if (translationMap) {
      // gizmo shows user text
      if (properties.gizmo && translationMap.gizmo) {
        for (let i in translationMap.gizmo) {
          properties.gizmo[i] = translationMap.gizmo[i];
        }
      }
      // settings pages
      if (properties.settings && translationMap.settings) {
        ["configure", "advanced"].forEach((h) => {
          const fields = properties.settings[h];
          const overlay = translationMap.settings[h];
          if (!Array.isArray(overlay)) {
            return;
          }
          this._translateSettings(Array.isArray(fields) ? fields : [], overlay);
          // a field that changed groups after its locale file was written is
          // still found, by name, in the group it moved to
          ["configure", "advanced", "developer"].forEach((other) => {
            if (other !== h && Array.isArray(properties.settings[other])) {
              this._translateSettings(
                properties.settings[other],
                overlay.filter((entry) => isMovedSetting(entry, fields)),
              );
            }
          });
        });
      }
      // demo schema can be rewritten too
      if (properties.demoSchema && translationMap.demoSchema) {
        for (let i in translationMap.demoSchema) {
          if (
            translationMap.demoSchema[i] &&
            translationMap.demoSchema[i].properties &&
            properties.demoSchema[i] &&
            properties.demoSchema[i].properties
          ) {
            for (let j in translationMap.demoSchema[i].properties) {
              properties.demoSchema[i].properties[j] =
                translationMap.demoSchema[i].properties[j];
            }
          }
        }
      }
    }
    return properties;
  }
}
globalThis.customElements.define(HaxStore.tag, HaxStore);
export { HaxStore };
// window bridge for external projects that want to account for HAX
// yet don't want to require it as part of an import chain
globalThis.HaxStore = globalThis.HaxStore || {};
globalThis.HaxStore.requestAvailability = function () {
  if (!globalThis.HaxStore.instance) {
    globalThis.HaxStore.instance =
      globalThis.document.createElement("hax-store");
    if (globalThis.document && globalThis.document.body) {
      globalThis.document.body.appendChild(globalThis.HaxStore.instance);
    }
  }
  return globalThis.HaxStore.instance;
};
// export the singleton so everyone can directly reference it
export const HAXStore = globalThis.HaxStore.requestAvailability();

// debugging / developer console shortcuts
globalThis.Hax = globalThis.Hax || {};
globalThis.Hax.add = function (tag) {
  if (HAXStore.elementList[tag]) {
    // generate schema from the tag
    let schema = HAXStore.haxSchemaFromTag(tag);
    let target;
    if (schema.gizmo.tag && schema.demoSchema && schema.demoSchema[0]) {
      target = haxElementToNode(schema.demoSchema[0]);
    } else {
      target = globalThis.document.createElement(tag);
    }
    HAXStore.activeHaxBody.haxReplaceNode(HAXStore.activeNode, target);
    HAXStore.activeHaxBody.__focusLogic(target);
  } else {
    // do nothing, we tried to be a pro but failed :(
    HAXStore.toast(HAXStore.t.notAValidTag.replace("{tag}", () => tag));
  }
};
globalThis.Hax.delete = function () {
  if (HAXStore.activeNode != null) {
    HAXStore.activeHaxBody.haxDeleteNode(HAXStore.activeNode);
  }
};
globalThis.Hax.duplicate = function () {
  HAXStore.activeHaxBody.haxDuplicateNode(HAXStore.activeNode);
};

globalThis.Hax.move = function (dir = true) {
  if (dir) {
    HAXStore.activeHaxBody.haxMoveGridPlate(HAXStore.activeNode, -1);
  } else {
    HAXStore.activeHaxBody.haxMoveGridPlate(HAXStore.activeNode);
  }
};

globalThis.Hax.grid = function (op = true) {
  HAXStore.activeHaxBody.haxGridPlateOps(op);
};

globalThis.Hax.set = function (key, value) {
  HAXStore.write(key, value, globalThis);
};

globalThis.Hax.get = function (key) {
  return HAXStore[key];
};

globalThis.Hax.export = async function () {
  return await HAXStore.activeHaxBody.haxToContent();
};

globalThis.Hax.import = function (htmlContent = "<p></p>") {
  return HAXStore.activeHaxBody.importContent(htmlContent);
};
