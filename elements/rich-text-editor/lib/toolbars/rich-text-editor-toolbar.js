/**
 * Copyright 2019 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { LitElement, html, css } from "lit";
import { SimpleToolbarBehaviors } from "@haxtheweb/simple-toolbar/simple-toolbar.js";
import "@haxtheweb/simple-toolbar/lib/simple-toolbar-button.js";
import { RichTextStyles } from "@haxtheweb/rich-text-editor/lib/buttons/rich-text-editor-button.js";
import { RichTextEditorRangeBehaviors } from "@haxtheweb/rich-text-editor/lib/singletons/rich-text-editor-range-behaviors.js";
import "@haxtheweb/rich-text-editor/lib/singletons/rich-text-editor-prompt.js";
import "@haxtheweb/absolute-position-behavior/absolute-position-behavior.js";
import { normalizeEventPath } from "@haxtheweb/utils/lib/events.js";
import { isWebKit } from "@haxtheweb/utils/lib/browser.js";
import "@haxtheweb/rich-text-editor/lib/buttons/rich-text-editor-source-code.js";
import "@haxtheweb/rich-text-editor/lib/buttons/rich-text-editor-heading-picker.js";
import "@haxtheweb/rich-text-editor/lib/buttons/rich-text-editor-symbol-picker.js";
import "@haxtheweb/rich-text-editor/lib/buttons/rich-text-editor-emoji-picker.js";
import "@haxtheweb/rich-text-editor/lib/buttons/rich-text-editor-underline.js";
import "@haxtheweb/rich-text-editor/lib/buttons/rich-text-editor-image.js";
import "@haxtheweb/rich-text-editor/lib/buttons/rich-text-editor-link.js";
import "@haxtheweb/rich-text-editor/lib/buttons/rich-text-editor-language.js";
import "@haxtheweb/rich-text-editor/lib/buttons/rich-text-editor-unlink.js";
import { stripHtmlComments } from "../stripHtmlComments.js";
import { extractBodyContents } from "@haxtheweb/utils/lib/safe-html.js";
import { sanitizeHTMLString } from "@haxtheweb/utils/lib/sanitize.js";

globalThis.RichTextEditorToolbars = globalThis.RichTextEditorToolbars || [];
/**
 * RichTextEditorToolbarBehaviors
 *
 * @extends SimpleToolbarBehaviors
 * @extends RichTextToolbarStyles
 * @customElement
 * @class
 * @lit-html
 * @lit-element
 */
const RichTextEditorToolbarBehaviors = function (SuperClass) {
  return class extends RichTextEditorRangeBehaviors(
    SimpleToolbarBehaviors(SuperClass),
  ) {
    /**
     * Store tag name to make it easier to obtain directly.
     */
    static get tag() {
      return "rich-text-editor-toolbar";
    }
    /**
     * styles for small floating toolbar
     *
     * @readonly
     * @static
     */
    static get miniStyles() {
      return [
        css`
          :host {
            position: relative;
            height: 0;
            margin: 0 auto;
            padding: 0;
            border: none;
            background-color: none;
          }
          #container {
            display: flex;
            position: absolute;
            bottom: 0;
            margin: 0 auto;
            padding: 0;
            border: var(--rich-text-editor-border-width, 1px) solid
              var(--rich-text-editor-border-color, #ddd);
            background-color: var(
              --rich-text-editor-bg,
              var(--rich-text-editor-bg, #ffffff)
            );
          }
        `,
      ];
    }

    /**
     * base styles toolbar: simple toolbar base styles + custom styles for rich text
     *
     * @readonly
     * @static
     */
    static get baseStyles() {
      return [
        ...super.baseStyles,
        ...RichTextStyles,
        css`
          :host {
            border: var(--rich-text-editor-border-width, 1px) solid
              var(--rich-text-editor-border-color, #ddd);
            background-color: var(--rich-text-editor-bg, #ffffff);
          }
          #morebutton::part(button) {
            border-radius: var(
              --rich-text-editor-button-disabled-border-radius,
              0px
            );
          }
        `,
      ];
    }

    /**
     * default styles for toolbar: base + simple-toolbar sticky styles
     *
     * @readonly
     * @static
     */
    static get styles() {
      return [...this.baseStyles, ...super.stickyStyles];
    }
    /**
     * default config for an undo button
     *
     * @readonly
     */
    get undoButton() {
      return {
        command: "undo",
        icon: "undo",
        label: "Undo",
        shortcutKeys: "ctrl+z",
        type: "rich-text-editor-button",
      };
    }
    /**
     * default config for a redo button
     *
     * @readonly
     */
    get redoButton() {
      return {
        command: "redo",
        icon: "redo",
        label: "Redo",
        shortcutKeys: "ctrl+shift+z",
        type: "rich-text-editor-button",
      };
    }
    /**
     * default config for a history button group: undo + redo
     *
     * @readonly
     */
    get historyButtonGroup() {
      return {
        type: "button-group",
        subtype: "history-button-group",
        buttons: [this.undoButton, this.redoButton],
      };
    }
    /**
     * default config for a format button
     *
     * @readonly
     */
    get formatButton() {
      return {
        label: "Format",
        type: "rich-text-editor-heading-picker",
      };
    }
    /**
     * default config for a bold button
     *
     * @readonly
     */
    get boldButton() {
      return {
        command: "bold",
        icon: "editor:format-bold",
        label: "Bold",
        shortcutKeys: "ctrl+b",
        toggles: true,
        type: "rich-text-editor-button",
      };
    }
    /**
     * default config for an italic button
     *
     * @readonly
     */
    get italicButton() {
      return {
        command: "italic",
        icon: "editor:format-italic",
        label: "Italics",
        shortcutKeys: "ctrl+i",
        toggles: true,
        type: "rich-text-editor-button",
      };
    }
    /**
     * default config for an underline button
     *
     * @readonly
     */
    get underlineButton() {
      return { type: "rich-text-editor-underline" };
    }
    /**
     * default config for a strikethrough button
     *
     * @readonly
     */
    get strikethroughButton() {
      return {
        command: "strikeThrough",
        icon: "editor:format-strikethrough",
        label: "Strike Through",
        type: "rich-text-editor-button",
      };
    }
    /**
     * default config for a remove format button
     *
     * @readonly
     */
    get removeFormatButton() {
      return {
        command: "removeFormat",
        icon: "editor:format-clear",
        label: "Erase Format",
        type: "rich-text-editor-button",
      };
    }
    /**
     * default config for a heading 1 button
     *
     * @readonly
     */
    get h1Button() {
      return {
        command: "formatBlock",
        commandVal: "h1",
        icon: "hax:h1",
        label: "Header 1",
        toggles: true,
        type: "rich-text-editor-button",
      };
    }
    /**
     * default config for a heading 2 button
     *
     * @readonly
     */
    get h2Button() {
      return {
        command: "formatBlock",
        commandVal: "h2",
        icon: "hax:h2",
        label: "Header 2",
        toggles: true,
        type: "rich-text-editor-button",
      };
    }
    /**
     * default config for a remove format button
     *
     * @readonly
     */
    get codeButton() {
      return {
        command: "wrapRange",
        commandVal: "CODE",
        toggles: true,
        label: "Code",
        type: "rich-text-editor-button",
      };
    }
    /**
     * default config for a span format button
     *
     * @readonly
     */
    get markButton() {
      return {
        command: "wrapRange",
        commandVal: "MARK",
        toggles: true,
        label: "Mark",
        type: "rich-text-editor-button",
      };
    }
    /**
     * default config for a keyboard key (kbd) format button
     *
     * @readonly
     */
    get kbdButton() {
      return {
        command: "wrapRange",
        commandVal: "KBD",
        toggles: true,
        label: "Keyboard key",
        type: "rich-text-editor-button",
      };
    }
    /**
     * default config for a span format button
     *
     * @readonly
     */
    get abbrButton() {
      return {
        command: "wrapRange",
        commandVal: "ABBR",
        toggles: true,
        label: "Abbr",
        type: "rich-text-editor-button",
      };
    }
    /**
     * default config for a language button: marks the selected text as
     * written in another language (WCAG 3.1.2)
     *
     * @readonly
     */
    get languageButton() {
      return {
        label: "Language",
        type: "rich-text-editor-language",
      };
    }
    /**
     * default config for a style button group: format, bold, italic, and remove format
     *
     * @readonly
     */
    get basicInlineButtonGroup() {
      return {
        type: "button-group",
        subtype: "basic-inline-button-group",
        buttons: [
          this.formatButton,
          this.boldButton,
          this.italicButton,
          this.removeFormatButton,
        ],
      };
    }
    /**
     * default config for a link button
     *
     * @readonly
     */
    get linkButton() {
      return {
        icon: "link",
        label: "Link",
        shortcutKeys: "ctrl+k",
        type: "rich-text-editor-link",
      };
    }
    /**
     * default config for a unlink button
     *
     * @readonly
     */
    get unlinkButton() {
      return {
        icon: "mdextra:unlink",
        label: "Remove Link",
        type: "rich-text-editor-unlink",
      };
    }
    /**
     * default config for a link button group: link
     *
     * @readonly
     */
    get linkButtonGroup() {
      return {
        type: "button-group",
        subtype: "link-button-group",
        buttons: [this.linkButton, this.unlinkButton],
      };
    }
    /**
     * default config for a cut button
     *
     * @readonly
     */
    get cutButton() {
      return {
        command: "cut",
        icon: "content-cut",
        label: "Cut",
        shortcutKeys: "ctrl+x",
        type: "rich-text-editor-button",
      };
    }
    /**
     * default config for a copy button
     *
     * @readonly
     */
    get copyButton() {
      return {
        command: "copy",
        icon: "content-copy",
        label: "Copy",
        shortcutKeys: "ctrl+c",
        type: "rich-text-editor-button",
      };
    }
    /**
     * default config for a paste button
     *
     * @readonly
     */
    get pasteButton() {
      return {
        command: "paste",
        icon: "content-paste",
        label: "Paste",
        shortcutKeys: "ctrl+v",
        type: "rich-text-editor-button",
      };
    }
    /**
     * default config for a clipboard button group: cut, copy, and paste
     *
     * @readonly
     */
    get clipboardButtonGroup() {
      return {
        type: "button-group",
        subtype: "clipboard-button-group",
        buttons: [this.cutButton, this.copyButton, this.pasteButton],
      };
    }
    /**
     * default config for a subscript button
     *
     * @readonly
     */
    get subscriptButton() {
      return {
        command: "subscript",
        icon: "mdextra:subscript",
        label: "Subscript",
        radio: true,
        type: "rich-text-editor-button",
      };
    }
    /**
     * default config for a superscript button
     *
     * @readonly
     */
    get superscriptButton() {
      return {
        command: "superscript",
        icon: "mdextra:superscript",
        label: "Superscript",
        radio: true,
        type: "rich-text-editor-button",
      };
    }
    /**
     * default config for a script button group: subscript & superscript
     *
     * @readonly
     */
    get scriptButtonGroup() {
      return {
        type: "simple-toolbar-button-group",
        subtype: "script-button-group",
        "aria-label": "Subscript and Superscript",
        buttons: [this.subscriptButton, this.superscriptButton],
      };
    }
    /**
     * default config for a symbol button
     *
     * @readonly
     */
    get symbolButton() {
      return {
        symbolTypes: ["symbols"],
        type: "rich-text-editor-symbol-picker",
      };
    }
    /**
     * default config for a symbol button
     *
     * @readonly
     */
    get iconButton() {
      return {
        type: "rich-text-editor-icon-picker",
      };
    }
    /**
     * default config for an emoji button
     *
     * @readonly
     */
    get emojiButton() {
      return {
        type: "rich-text-editor-emoji-picker",
      };
    }
    /**
     * default config for an image button
     *
     * @readonly
     */
    get imageButton() {
      return {
        type: "rich-text-editor-image",
      };
    }
    /**
     * default config for an insert button group: image
     *
     * @readonly
     */
    get insertButtonGroup() {
      return {
        type: "button-group",
        subtype: "insert-button-group",
        buttons: [this.imageButton, this.symbolButton],
      };
    }
    /**
     * default config for an insert button group: image
     *
     * @readonly
     */
    get advancedInsertButtonGroup() {
      return {
        type: "button-group",
        subtype: "advanced-insert-button-group",
        buttons: [this.emojiButton],
      };
    }
    /**
     * default config for a justify left button
     *
     * @readonly
     */
    get justifyLeftButton() {
      return {
        command: "justifyLeft",
        icon: "editor:format-align-left",
        label: "Align Left",
        radio: true,
        type: "rich-text-editor-button",
      };
    }
    /**
     * default config for a justify center button
     *
     * @readonly
     */
    get justifyCenterButton() {
      return {
        command: "justifyCenter",
        icon: "editor:format-align-center",
        label: "Align Center",
        radio: true,
        type: "rich-text-editor-button",
      };
    }
    /**
     * default config for a justify left button
     *
     * @readonly
     */
    get justifyRightButton() {
      return {
        command: "justifyRight",
        icon: "editor:format-align-right",
        label: "Align Right",
        radio: true,
        type: "rich-text-editor-button",
      };
    }
    /**
     * default config for a justify center button
     *
     * @readonly
     */
    get justifyFullButton() {
      return {
        command: "justifyFull",
        icon: "editor:format-align-justify",
        label: "Justify",
        radio: true,
        type: "rich-text-editor-button",
      };
    }
    /**
     * default config for an insert button group: image
     *
     * @readonly
     */
    get justifyButtonGroup() {
      return {
        type: "simple-toolbar-button-group",
        subtype: "advanced-insert-button-group",
        "aria-label": "Text Alignment",
        required: true,
        buttons: [
          this.justifyLeftButton,
          this.justifyCenterButton,
          this.justifyRightButton,
          this.justifyFullButton,
        ],
      };
    }
    /**
     * default config for an ordered list button
     *
     * @readonly
     */
    get orderedListButton() {
      return {
        command: "insertOrderedList",
        icon: "editor:format-list-numbered",
        label: "Ordered List",
        radio: true,
        type: "rich-text-editor-button",
      };
    }
    /**
     * default config for an unordered list button
     *
     * @readonly
     */
    get unorderedListButton() {
      return {
        command: "insertUnorderedList",
        icon: "editor:format-list-bulleted",
        label: "Unordered List",
        radio: true,
        type: "rich-text-editor-button",
      };
    }
    /**
     * default config for a blockquote button
     *
     * @readonly
     */
    get blockquoteButton() {
      return {
        command: "formatBlock",
        commandVal: "blockquote",
        label: "Blockquote",
        icon: "editor:format-quote",
        shortcutKeys: "ctrl+'",
        toggles: true,
        type: "rich-text-editor-button",
      };
    }
    /**
     * default config for an indent button
     *
     * @readonly
     */
    get indentButton() {
      return {
        command: "indent",
        icon: "editor:format-indent-increase",
        label: "Increase Indent",
        shortcutKeys: "ctrl+]",
        type: "rich-text-editor-button",
        disabled: isWebKit(),
      };
    }
    /**
     * default config for an outdent button
     *
     * @readonly
     */
    get outdentButton() {
      return {
        command: "outdent",
        icon: "editor:format-indent-decrease",
        label: "Decrease Indent",
        shortcutKeys: "ctrl+[",
        type: "rich-text-editor-button",
        disabled: isWebKit(),
      };
    }
    /**
     * default config for a list and indent button group:
     * ordered, unordered, blockquote, indent, outdent
     *
     * @readonly
     */
    get listButtonGroup() {
      return {
        type: "simple-toolbar-button-group",
        subtype: "list-button-group",
        "aria-label": "List Type",
        buttons: [this.orderedListButton, this.unorderedListButton],
      };
    }
    /**
     * default config for a list and indent button group:
     * ordered, unordered, blockquote, indent, outdent
     *
     * @readonly
     */
    get listIndentButtonGroup() {
      return {
        type: "button-group",
        subtype: "list-indent-button-group",
        buttons: [
          this.listButtonGroup,
          this.blockquoteButton,
          this.indentButton,
          this.outdentButton,
        ],
      };
    }
    /**
     * default config for an save button
     *
     * @readonly
     */
    get saveButton() {
      return {
        command: "save",
        icon: "save",
        label: "Save",
        type: "rich-text-editor-button",
      };
    }
    /**
     * default config for a close button
     *
     * @readonly
     */
    get closeButton() {
      return {
        command: "cancel",
        icon: "close",
        label: "Cancel",
        type: "rich-text-editor-button",
      };
    }
    /**
     * default config for a save and close button group: save and close
     *
     * @readonly
     */
    get saveCloseButtonGroup() {
      return {
        type: "button-group",
        subtype: "save-close-button-group",
        buttons: [this.saveButton],
      };
    }
    /**
     * default config for a view source button
     *
     * @readonly
     */
    get sourceButton() {
      return { type: "rich-text-editor-source-code" };
    }
    /**
     * default config for a source button group: view source
     *
     * @readonly
     */
    get sourceButtonGroup() {
      return {
        type: "button-group",
        subtype: "source-button-group",
        buttons: [this.sourceButton],
      };
    }
    /**
     * default config for toolbar with
     * default history, style, link, clipboard, script, insert, and list button groups
     *
     * @readonly
     */
    get defaultConfig() {
      return [
        this.historyButtonGroup,
        this.basicInlineButtonGroup,
        this.linkButtonGroup,
        this.clipboardButtonGroup,
        this.scriptButtonGroup,
        this.insertButtonGroup,
        this.listIndentButtonGroup,
      ];
    }

    /**
     * default config for toolbar with
     * default a custom group of style buttons,
     * default link button group,
     * default script button group,
     * and a custom list button groups
     *
     * @readonly
     */
    get miniConfig() {
      return [
        {
          type: "button-group",
          buttons: [
            this.boldButton,
            this.italicButton,
            this.removeFormatButton,
          ],
        },
        this.linkButtonGroup,
        this.scriptButtonGroup,
        {
          type: "button-group",
          buttons: [this.orderedListButton, this.unorderedListButton],
        },
      ];
    }
    /**
     * a template that places toolbar in a container
     * so that it can be positioned absolutely
     *
     * @readonly
     */
    get miniTemplate() {
      return html` <div id="container">${super.toolbarTemplate}</div> `;
    }

    /**
     * default toolbar template uses simple-toolbar
     *
     * @readonly
     */
    get toolbarTemplate() {
      return super.toolbarTemplate;
    }

    // render function for template
    render() {
      return this.toolbarTemplate;
    }

    // properties available to custom element for data binding
    static get properties() {
      return {
        ...super.properties,
        /**
         * The label for the breadcrums area.
         */
        breadcrumbsLabel: {
          name: "breadcrumbsLabel",
          type: String,
          attribute: "breadcrumbs-label",
        },
        /**
         * The label for the breadcrums area.
         */
        breadcrumbsSelectAllLabel: {
          name: "breadcrumbsSelectAllLabel",
          type: String,
          attribute: "breadcrumbs-select-all-label",
        },
        /**
         * `rich-text-editor` element that is currently in `editing` mode
         */
        target: {
          name: "target",
          type: Object,
        },
        /**
         * `rich-text-editor` unique id
         */
        id: {
          name: "id",
          type: String,
          attribute: "id",
          reflect: true,
        },
        /**
         * current text selected range.
         */
        savedSelection: {
          name: "savedSelection",
          type: Object,
        },
        /**
         * selection singleton
         */
        registered: {
          type: Boolean,
        },
        // NOTE: `selectedNode` and `selectionAncestors` are intentionally
        // NOT reactive. They are set in _updateButtonRanges() (called from
        // updated() when `range` changes) and only propagated imperatively to
        // child buttons/breadcrumbs — render() never reads them. Keeping them
        // as plain instance properties avoids Lit's change-in-update warning.
        /**
         * Tracks inline widgets that require selection data
         */
        // clickableElements moved to non-reactive below (see note).
        /**
         * when to make toolbar visible:
         * "always" to keep it visible,
         * "selection" when there is an active selection,
         * or defaults to only when connected to a toolbar
         */
        show: {
          type: String,
          attribute: "show",
          reflect: true,
        },
        /**
         * Tracks inline widgets that require selection data
         */
        // NOTE: `clickableElements` is intentionally NOT a reactive
        // property. It is mutated by registerButton/deregisterButton and
        // re-assigned (`= {}`) by clearToolbar() (called from updateToolbar
        // in updated() when `config` changes). render() never reads it — it
        // is only consulted in event-handler methods. Keeping it as a plain
        // instance property avoids Lit's change-in-update warning.

        /**
         * contains cancelled edits
         */
        __canceledEdits: {
          type: Object,
        },
        /**
         * hides paste button in Firefox
         */
        __pasteDisabled: {
          name: "__pasteDisabled",
          type: Boolean,
          attribute: "paste-disabled",
          reflect: true,
        },
        // NOTE: `__prompt` is intentionally NOT a reactive property. It
        // stores the RichTextEditorPrompt singleton element assigned in
        // firstUpdated(); render() never reads it and all of its uses are
        // imperative (the event listeners added in firstUpdated and command
        // dispatch in subclasses). Keeping it as a plain instance field
        // avoids setting a reactive property inside firstUpdated, which
        // scheduled a redundant second update (Lit change-in-update warning).
        /**
         * whether prompt is open
         */
        __promptOpen: {
          name: "__promptOpen",
          type: Boolean,
        },
      };
    }
    constructor() {
      super();
      this.windowControllers = new AbortController();
      this.config = this.defaultConfig;
      this.clickableElements = {};
      this.breadcrumbsLabel = "Select";
      this.breadcrumbsSelectAllLabel = "All";
      this.__toolbar = this;
      if (globalThis.document.addEventListener) {
        globalThis.document.addEventListener(
          "selectionchange",
          this._handleTargetSelection.bind(this.__toolbar),
          { signal: this.windowControllers.signal },
        );
      }

      //stops mousedown from bubbling up and triggering HAX focus logic
      this.addEventListener("mousedown", (e) => {
        e.stopImmediatePropagation();
        // WebKit: prevent default to keep focus in contenteditable
        // so shadow DOM selection survives to the click event.
        // Non-WebKit: only preventDefault for picker interactions
        // (detected by the event target being inside the toolbar)
        if (isWebKit()) {
          e.preventDefault();
        }
      });
      // WebKit: capture the live range via pointerdown (fires before
      // mousedown) so we have a fallback if the range is lost anyway.
      // Do NOT null out __webkitSavedRange here — it may have been
      // saved by the mouseup handler with a valid composed range.
      this.addEventListener("pointerdown", () => {
        if (isWebKit()) {
          let range = this.getRange();
          if (range && !range.collapsed) {
            this.__webkitSavedRange = range.cloneRange();
          }
        }
      });
    }

    connectedCallback() {
      super.connectedCallback();
      globalThis.RichTextEditorToolbars.push(this);
      // re-attached after a removal: listen to the prompt again
      if (this.__prompt) {
        this._listenToPrompt();
      }
    }

    /**
     * tracks whether the page-wide prompt singleton is open. The prompt
     * outlives every toolbar, so its listeners are dropped on disconnect;
     * otherwise each removed toolbar (and the editor it controls) stays
     * reachable from the singleton and can never be collected.
     * @returns {void}
     */
    _listenToPrompt() {
      if (this.__promptControllers) {
        this.__promptControllers.abort();
      }
      this.__promptControllers = new AbortController();
      const options = { signal: this.__promptControllers.signal };
      this.__prompt.addEventListener(
        "open",
        () => {
          this.__promptOpen = true;
        },
        options,
      );
      this.__prompt.addEventListener(
        "close",
        () => {
          this.__promptOpen = false;
        },
        options,
      );
    }

    /**
     * life cycle, element is disconnected
     * @returns {void}
     */
    disconnectedCallback() {
      this.windowControllers.abort();
      if (this.__promptControllers) {
        this.__promptControllers.abort();
        this.__promptControllers = null;
      }
      globalThis.RichTextEditorToolbars =
        globalThis.RichTextEditorToolbars.filter((toolbar) => toolbar !== this);
      super.disconnectedCallback();
    }

    willUpdate(changedProperties) {
      if (super.willUpdate) super.willUpdate(changedProperties);
      // Generate a unique id in willUpdate (no DOM needed) so it batches into
      // the current update cycle. Setting reactive `id` in firstUpdated
      // scheduled a redundant second update (Lit change-in-update warning).
      if (!this.id) {
        this.id = this._generateUUID();
      }
      // Rebuild buttons when config changes in willUpdate (mirroring the
      // base toolbar's call) so the reactive registry updates inside
      // updateToolbar() batch into the current update cycle. Calling it from
      // updated() scheduled a redundant second update (Lit change-in-update
      // warning).
      if (changedProperties.has("config")) this.updateToolbar();
      // Visibility is derived from editor/show/range, so compute it in
      // willUpdate where it batches into the current update cycle. Setting
      // reactive `hidden` in updated() scheduled a redundant second update
      // (Lit change-in-update warning).
      if (
        changedProperties.has("editor") ||
        changedProperties.has("show") ||
        changedProperties.has("range")
      ) {
        this.hidden = this.disconnected;
      }
    }
    firstUpdated(changedProperties) {
      super.firstUpdated(changedProperties);
      if (this.hasBreadcrumbs && this.editor)
        this.positionByTarget(this.editor);
      this.__prompt = globalThis.RichTextEditorPrompt.requestAvailability();
      this._listenToPrompt();
      this.onmousedown = this._addHighlight;
      this.onkeydown = this._addHighlight;
    }

    updated(changedProperties) {
      super.updated(changedProperties);
      changedProperties.forEach((oldValue, propName) => {
        if (propName === "range") this._rangeChanged(this.range, oldValue);
        if (propName === "editor") this._editorChanged();
        if (["breadcrumbs", "sticky"].includes(propName) && !!this.breadcrumbs)
          this.breadcrumbs.sticky = this.sticky;
      });
    }

    /**
     * id of editor currently being controlled
     * @readonly
     * @returns {string}
     */
    get controls() {
      let controls = !this.target ? undefined : this.target.getAttribute("id");
      if (this.target) this.setAttribute("controls", controls);
      return controls;
    }

    /**
     * determines if the toolbar is hidden
     *
     * @readonly
     * @returns {boolean}
     */
    get disconnected() {
      return this.show == "always"
        ? false
        : this.show != "selection"
          ? !this.target
          : this.noSelection;
    }
    /**
     * determines if the toolbar has an extive selection
     *
     * @readonly
     * @returns {boolean}
     */
    get noSelection() {
      return !this.range || this.range.collapsed;
    }

    /**
     * mutation observer (a single cached instance, so observe() and
     * disconnect() always act on the same observer — issue #3077, bug 7)
     *
     * @memberof RichTextEditor
     */
    get observer() {
      if (!this.__observer) {
        this.__observer = new MutationObserver(
          this._handleTargetMutation.bind(this),
        );
      }
      return this.__observer;
    }

    /**
     * determines if current range is in scope of the target
     *
     * @readonly
     */
    get isRangeInScope() {
      return (
        this.range &&
        this.target &&
        this.rangeNodeOrParentNode(this.range) &&
        this.target.contains(this.rangeNodeOrParentNode(this.range))
      );
    }

    /**
     * cancels edits to active editor
     * @returns {void}
     * @event cancel
     */
    cancel() {
      this.dispatchEvent(
        new CustomEvent("cancel", {
          bubbles: true,
          cancelable: true,
          composed: true,
          detail: this,
        }),
      );
    }
    /**
     * closes toolbar
     * @returns {void}
     * @event disableediting
     *
     */
    close() {
      //if (editor) this.disableEditing(editor);
      this.target = undefined;
      this.positionByTarget(false);
      this.dispatchEvent(
        new CustomEvent("close", {
          bubbles: true,
          cancelable: true,
          composed: true,
          detail: this,
        }),
      );
    }

    /**
     * fires when editor changed
     * @event editor-change
     */
    _editorChanged() {
      this.dispatchEvent(
        new CustomEvent("editor-change", {
          bubbles: true,
          cancelable: true,
          composed: true,
          detail: this,
        }),
      );
    }

    /* ------- RANGES -------- */

    /**
     * function for getting range;
     * can be overriden
     */
    getRange() {
      if (!this.target) return undefined;
      // WebKit: use getComposedRanges to pierce shadow DOM boundaries.
      // Collect ALL shadow roots from the target's ancestor chain.
      if (isWebKit()) {
        let sel = globalThis.getSelection();
        if (sel && sel.getComposedRanges) {
          try {
            let allRoots = [];
            let node = this.target;
            while (node) {
              if (node.shadowRoot) allRoots.push(node.shadowRoot);
              let rn = node.getRootNode ? node.getRootNode() : null;
              if (rn && rn !== node && rn.host) node = rn.host;
              else node = node.parentNode;
            }
            if (allRoots.length > 0) {
              let cr = sel.getComposedRanges.apply(sel, allRoots);
              if (cr && cr.length > 0) {
                let sr = cr[0];
                let range = globalThis.document.createRange();
                range.setStart(sr.startContainer, sr.startOffset);
                range.setEnd(sr.endContainer, sr.endOffset);
                // only a selection inside the target counts; anything else
                // falls through to the scoped native check below
                if (this.rangeInTarget(range, this.target)) {
                  this.range = range;
                  return this.range;
                }
              }
            }
          } catch {
            // fall through to native fallback
          }
        }
      }
      // use the document selection with a composed-range scope check:
      // target.shadowRoot has no getSelection, so shadow-rooted targets
      // (LitElement, incl. rich-text-editor itself) always lost the range
      // here (issue #3077, bug 2)
      try {
        let sel = globalThis.document.getSelection
          ? globalThis.document.getSelection()
          : globalThis.getSelection();
        if (sel && sel.rangeCount > 0) {
          let candidate = sel.getRangeAt(0);
          if (candidate && this.rangeInTarget(candidate, this.target)) {
            this.range = candidate;
            return this.range;
          }
        }
        this.range = undefined;
      } catch {
        this.range = undefined;
      }
      return this.range;
    }
    getSelection() {
      return globalThis.getSelection();
    }
    /**
     * whether a range is fully inside the target, crossing shadow DOM
     * boundaries via shadow-root hosts (issue #3077, bug 2)
     *
     * @param {object} range
     * @param {object} target
     * @returns {boolean}
     */
    rangeInTarget(range, target) {
      if (!range || !target) return false;
      let container = range.commonAncestorContainer;
      if (!container || !container.nodeType) return false;
      if (target.contains(container)) return true;
      // walk up the composed tree, crossing shadow-root boundaries via
      // host, until we run out of ancestors (nodes have no composedPath,
      // so the old fallback never fired)
      let node = container;
      while (node) {
        if (node === target) return true;
        node = node.nodeType === 11 && node.host ? node.host : node.parentNode;
      }
      return false;
    }
    /**
     * maintains consistent range info across toolbar and target
     *
     * @param {object} editor
     * @param {range} range
     * @memberof RichTextEditorManager
     */
    updateRange(target, range = this.range) {
      if (!target) return;
      if (!target.range) target.range = range;
    }
    /**
     * updates buttons and fires when rane changes
     * @event range-changed
     * @param {event} e
     */
    _rangeChanged(_newValue, _oldValue) {
      this._updateButtonRanges();
      this.dispatchEvent(
        new CustomEvent("range-changed", {
          bubbles: true,
          composed: true,
          cancelable: true,
          detail: this,
        }),
      );
    }

    /* ------- BUTTONS AND BREADCRUMBS -------- */
    /**
     * clears toolbar and resets shortcuts
     *
     * @returns
     * @memberof SimpleToolbar
     */
    clearToolbar() {
      if (super.clearToolbar) super.clearToolbar();
      this.clickableElements = {};
    }

    /**
     * registers button when appended to toolbar
     *
     * @param {object} button button node
     * @memberof SimpleToolbar
     */
    deregisterButton(button) {
      if (super.deregisterButton) super.deregisterButton(button);
      (button.tagsArray || []).forEach(
        (tag) => delete this.clickableElements[tag],
      );
    }
    /**
     * registers button when appended to toolbar
     *
     * @param {object} button button node
     * @memberof SimpleToolbar
     */
    registerButton(button) {
      if (super.registerButton) super.registerButton(button);
      //firefox doesn't allow for clipboard button

      if (button.command === "paste" && !navigator.clipboard) {
        button.remove();
        return;
      }
      button.__toolbar = this;
      button.disabled = !this.target;
      (button.tagsArray || []).forEach((tag) => {
        if (button.tagClickCallback) this.clickableElements[tag] = button;
      });
    }
    /**
     * adds breadcrumbfeature
     *
     */
    _addBreadcrumbs() {
      if (!this.breadcrumbs) {
        this.breadcrumbs = globalThis.document.createElement(
          "rich-text-editor-breadcrumbs",
        );
        globalThis.document.body.appendChild(this.breadcrumbs);
      }
      this.breadcrumbs.label = this.breadcrumbsLabel;
      return this.breadcrumbs;
    }

    /**
     * Generate a UUID
     * @returns {string} unique id
     */
    _generateUUID() {
      let hex = Math.floor((1 + Math.random()) * 0x10000)
        .toString(16)
        .substring(1);
      return "rte-" + "ss-s-s-s-sss".replace(/s/g, hex);
    }
    /**
     * handles updated button
     *
     * @param {event} e
     */
    _handleButtonUpdate(e) {
      if (super._handleButtonUpdate) super._handleButtonUpdate(e);
    }
    /**
     * creates a div element to contain/group buttons based on config object
     *
     * @param {object} config object containing configuration for a group of buttons
     * @returns {object} div element as a button group
     * @memberof SimpleToolbar
     */
    _renderButtonGroup(config) {
      let group = super._renderButtonGroup(config);
      if (config.subtype && group.classList)
        group.classList.add(config.subtype);
      return group;
    }

    /**
     * updates buttons with selected range
     * @returns {void}
     */
    _updateButtonRanges() {
      if (this.isRangeInScope) {
        let nodes = [],
          getParentNode = (node) => {
            if (
              (node.tagName || "").toLowerCase() !==
              "rich-text-editor-highlight"
            )
              nodes.push(node);
            if (node.parentNode && node.parentNode !== this.target)
              getParentNode(node.parentNode);
          };
        if (this.rangeNodeOrParentNode(this.range) !== this.target)
          getParentNode(this.rangeNodeOrParentNode(this.range));
        nodes.push({
          nodeName: this.breadcrumbsSelectAllLabel,
          selectAll: this.target,
        });
        this.selectedNode = nodes[0];
        this.selectionAncestors = nodes.reverse();
        (this.buttons || []).forEach((button) => {
          button.range = undefined;
          button.range = this.range;
          button.selectedNode = this.selectedNode;
          button.selectionAncestors = this.selectionAncestors;
        });
        if (this.breadcrumbs) {
          this.breadcrumbs.selectionAncestors = this.selectionAncestors;
          this.breadcrumbs.hidden = this.disconnected;
          this.breadcrumbs.editor = this.editor;
        }
      }
    }
    /* ------- TARGET -------- */
    /**
     * undo for canceled edits
     *
     * @param {object} editor
     * @memberof RichTextEditorManager
     */
    cancelEdits(target = this.target) {
      this.revertTarget(target);
      this.unsetTarget(target);
    }

    get enabledTargetHandlers() {
      return {
        keydown: (e) => {
          this._removeHighlight();
          this._handleTargetFirstKey(e);
        },
        mousedown: this._removeHighlight.bind(this),
        mouseup: this._addHighlight.bind(this),
      };
    }
    /**
     * moves toolbar into position before the target
     * (can be overriden for custom positioning)
     * @param {object} target
     */
    positionByTarget(target) {
      if (target) {
        target.parentNode.insertBefore(this, target);
        this.slot = target.slot;
        if (this.hasBreadcrumbs) {
          this.breadcrumbs = this.breadcrumbs || this._addBreadcrumbs();
          this.target.parentNode.insertBefore(
            this.breadcrumbs,
            this.target.nextSibling,
          );
          this.breadcrumbs.slot = target.slot;
        }
      } else {
        globalThis.document.body.append(this);
        this.slot = undefined;
        if (this.breadcrumbs) {
          globalThis.document.body.append(this.breadcrumbs);
          this.breadcrumbs.slot = undefined;
        }
      }
    }

    /**
     * disables editing
     *
     * @param {object} editor
     * @memberof RichTextEditorManager
     */
    enableEditing(target = this.editor) {
      let handlers = this.enabledTargetHandlers;
      if (!!target && !target.hidden && !target.disabled) {
        if (target.makeSticky) target.makeSticky(this.sticky);
        this.positionByTarget(target);
        if (target && target.setAttribute) {
          target.setAttribute("contenteditable", "true");
        }

        Object.keys(handlers).forEach((handler) =>
          target.removeEventListener(handler, handlers[handler]),
        );

        this.setCanceledEdits();
        this.updateRange(target);
        this.observeChanges(true);

        this.getRoot(target).onselectionchange = (_e) => {
          if (!this.__promptOpen) {
            let currentRange = this.getRange();
            this.updateRange(target, currentRange);
            // WebKit: always keep __webkitSavedRange in sync with the
            // current composed range so it never goes stale
            if (isWebKit() && currentRange) {
              this.__webkitSavedRange = currentRange.cloneRange();
            }
          }
        };

        // WebKit: Safari does not reliably fire selectionchange with
        // non-collapsed ranges for content inside shadow DOM slots.
        // Capture the range on mouseup/keyup on the target itself,
        // which is the reliable moment a selection is finalized.
        if (isWebKit()) {
          const toolbarRef = this;
          if (!this.__webkitTargetSelHandler) {
            this.__webkitTargetSelHandler = () => {
              // Always update the saved range (including collapsed/caret)
              // so it reflects the CURRENT position, not a stale one
              let sel = globalThis.getSelection();
              if (sel && sel.getComposedRanges) {
                try {
                  let allRoots = [];
                  let nd = toolbarRef.target;
                  while (nd) {
                    if (nd.shadowRoot) allRoots.push(nd.shadowRoot);
                    let rn = nd.getRootNode ? nd.getRootNode() : null;
                    if (rn && rn !== nd && rn.host) nd = rn.host;
                    else nd = nd.parentNode;
                  }
                  let cr = sel.getComposedRanges.apply(sel, allRoots);
                  if (cr && cr.length > 0) {
                    let range = globalThis.document.createRange();
                    range.setStart(cr[0].startContainer, cr[0].startOffset);
                    range.setEnd(cr[0].endContainer, cr[0].endOffset);
                    // Always update both saved range and current range
                    toolbarRef.__webkitSavedRange = range;
                    toolbarRef.range = range;
                    return;
                  }
                } catch {
                  // intentionally empty
                }
              }
              // Fallback
              try {
                let r = toolbarRef.getRange();
                if (r) {
                  toolbarRef.__webkitSavedRange = r.cloneRange();
                }
              } catch {
                // intentionally empty
              }
            };
          }
          target.addEventListener("mouseup", this.__webkitTargetSelHandler);
          target.addEventListener("keyup", this.__webkitTargetSelHandler);
          // Double-click word selection is applied asynchronously;
          // defer with setTimeout to let the browser finalize it
          if (!this.__webkitDblClickHandler) {
            let tbRef = toolbarRef;
            this.__webkitDblClickHandler = () => {
              setTimeout(() => {
                if (tbRef.__webkitTargetSelHandler)
                  tbRef.__webkitTargetSelHandler();
              }, 10);
            };
          }
          target.addEventListener("dblclick", this.__webkitDblClickHandler);
        }

        this.dispatchEvent(
          new CustomEvent("enabled", {
            bubbles: true,
            composed: true,
            cancelable: true,
            detail: stripHtmlComments(this.target.innerHTML).trim(),
          }),
        );
      }
    }

    disableEditing(target = this.target) {
      let handlers = this.enabledTargetHandlers,
        range = this.getRange();
      if (target) {
        if (range) range.collapse(false);
        this.__highlight.emptyContents();
        this.getRoot(target).onselectionchange = undefined;
        // WebKit: clean up the target mouseup/keyup handlers
        if (isWebKit() && this.__webkitTargetSelHandler) {
          target.removeEventListener("mouseup", this.__webkitTargetSelHandler);
          target.removeEventListener("keyup", this.__webkitTargetSelHandler);
          if (this.__webkitDblClickHandler) {
            target.removeEventListener(
              "dblclick",
              this.__webkitDblClickHandler,
            );
          }
        }
        this.observeChanges(false);
        if (this.__source) this.__source.toggle(false);
        if (target && target.removeAttribute) {
          target.removeAttribute("contenteditable");
        }

        Object.keys(handlers).forEach((handler) =>
          target.removeEventListener(handler, handlers[handler]),
        );

        if (target.makeSticky) target.makeSticky(false);
        this.dispatchEvent(
          new CustomEvent("disabled", {
            bubbles: true,
            composed: true,
            cancelable: true,
            detail: stripHtmlComments(this.target.innerHTML).trim(),
          }),
        );
      }
    }

    /**
     * make an new editable element
     *
     * @param {object} editor an HTML object that can be edited
     * @returns {void}
     */
    insertNew(target) {
      let content = globalThis.document.createElement("rich-text-editor");
      target.parentNode.insertBefore(content, target);
      content.appendChild(target);
    }
    /**
     * set observer on or off
     *
     * @param {boolean} [on=true]
     * @memberof RichTextEditor
     */
    observeChanges(on = true) {
      if (on) {
        this.observer.observe(this.target, {
          attributes: false,
          childList: true,
          subtree: true,
          characterData: false,
        });
      } else {
        if (this.__observer) this.observer.disconnect();
      }
    }
    /**
     * revert content to before editing=true
     *
     * @memberof RichTextEditor
     */
    revertTarget(_target = this.target) {
      // eslint-disable-next-line haxtheweb-html/unsanitized-html-sink -- __canceledEdits is the target's own live markup saved when editing began
      if (this.target) this.target.innerHTML = this.__canceledEdits;
    }

    /**
     * sanitizesHTML
     * override this function to make your own filters
     *
     * @param {string} html html to be pasted
     * @returns {string} filtered html as string
     */
    sanitizeHTML(html = "") {
      if (typeof html !== "string") {
        html = html == null ? "" : String(html);
      }
      // detect a full <body>...</body> wrapper (the old detection used
      // literal dots so it never matched single-line html, and the strip
      // pattern matched a literal "<?body" with no replacement argument,
      // inserting the string "undefined" — issue #3077, bug 27)
      const bodyContents = extractBodyContents(html);
      if (bodyContents !== null) html = bodyContents;
      // security: this is the gate for pasted / source-edited / command HTML
      // before it is written into the editable target, so run the shared
      // sanitizer (inline handlers, javascript: URLs, srcdoc, <base>/<meta>,
      // stray scripts) and not just the <body> unwrap
      return sanitizeHTMLString(html);
    }
    /**
     * holds on to edits so cancel willwork
     *
     * @param {string} [html=this.innerHTML]
     * @memberof RichTextEditor
     */
    setCanceledEdits(html) {
      this.__canceledEdits = html
        ? html
        : this.target && this.target.innerHTML
          ? this.target.innerHTML
          : "";
    }
    setTarget(target) {
      let handlers = this.targetHandlers(target),
        oldTarget = this.target;
      if (target) {
        if (oldTarget && oldTarget.getAttribute) {
          if (oldTarget.getAttribute("role") === "textbox") {
            oldTarget.removeAttribute("role");
          }
          this.clearEditingName(oldTarget);
        }
        if (target && target.setAttribute) {
          // a list or table is made of its own kind of children; called a
          // textbox it stops being a list, so its items are no longer
          // counted or read as items. It keeps its own role and still gets
          // the editing name.
          if (!this.keepsOwnRole(target)) {
            target.setAttribute("role", "textbox");
          }
          this.setEditingName(target);
        }
        if (oldTarget !== target) {
          if (oldTarget) this.unsetTarget(oldTarget);
          Object.keys(handlers).forEach((handler) =>
            target.addEventListener(handler, handlers[handler]),
          );
          this.getRoot(target).onselectionchange = (_e) => {
            if (!this.__promptOpen) {
              let currentRange = this.getRange();
              this.updateRange(target, currentRange);
              if (isWebKit() && currentRange) {
                this.__webkitSavedRange = currentRange.cloneRange();
              }
            }
          };
          this.target = target;
          this.enableEditing(target);
        }
      }
      this.updateRange(this.target);
      if (this.breadcrumbs) this.breadcrumbs.controls = this.controls;
      this.buttons.forEach((button) => {
        if (button.command !== "close") button.disabled = !this.target;
      });
      if (target !== oldTarget) {
        this.range = undefined;
        this._rangeChanged();
      }
    }
    /**
     * whether a block keeps its own role while it is edited, because its
     * children only make sense inside that role
     *
     * @param {object} target the element being edited
     * @returns {boolean}
     */
    keepsOwnRole(target) {
      const tag = target && target.tagName ? target.tagName.toLowerCase() : "";
      return ["ul", "ol", "dl", "table"].indexOf(tag) !== -1;
    }
    /**
     * The block being edited is a textbox, and a textbox needs a name
     * (WCAG 4.1.2). Only one block is edited at a time, so the name moves
     * with the editor: it is added here, marked with
     * data-rte-editing-name so whatever saves the content knows the editor
     * added it and strips it, and removed when editing moves on. An
     * aria-label or aria-labelledby the author wrote is never touched.
     *
     * @param {object} target the element being edited
     */
    setEditingName(target) {
      if (
        !target ||
        !target.setAttribute ||
        target.hasAttribute("aria-label") ||
        target.hasAttribute("aria-labelledby")
      ) {
        return;
      }
      target.setAttribute("aria-label", this.editingTargetName(target));
      target.setAttribute("data-rte-editing-name", "");
    }
    /**
     * removes a name setEditingName added; an author's own label stays
     *
     * @param {object} target the element that was being edited
     */
    clearEditingName(target) {
      if (
        target &&
        target.hasAttribute &&
        target.hasAttribute("data-rte-editing-name")
      ) {
        target.removeAttribute("aria-label");
        target.removeAttribute("data-rte-editing-name");
      }
    }
    /**
     * the name screen readers hear for the block being edited, from its
     * kind of block (can be overridden for localized names)
     *
     * @param {object} target the element being edited
     * @returns {string}
     */
    editingTargetName(target) {
      const tag = target && target.tagName ? target.tagName.toLowerCase() : "";
      const names = {
        p: "Paragraph",
        h1: "Heading 1",
        h2: "Heading 2",
        h3: "Heading 3",
        h4: "Heading 4",
        h5: "Heading 5",
        h6: "Heading 6",
        pre: "Preformatted",
        blockquote: "Blockquote",
        li: "List item",
      };
      return `${names[tag] || "Text"}, editing`;
    }
    unsetTarget(target = this.target) {
      let handlers = this.targetHandlers(target);
      this.disableEditing(target);
      Object.keys(handlers).forEach((handler) =>
        target.removeEventListener(handler, handlers[handler]),
      );
      this.target = undefined;
    }
    /**
     * determines if target is empty
     *
     * @returns {string}
     * @memberof RichTextEditor
     */
    targetEmpty() {
      return (
        !this.target ||
        !this.target.innerHTML ||
        this.trimHTML(this.target) == ""
      );
    }

    /**
     * list of event handlers for a given target
     *
     * @param {*} target
     * @returns
     */
    targetHandlers(target) {
      return {
        dblclick: (e) => this._handleTargetClick(target, e),
        focus: (e) => this._handleTargetFocus(target, e),
        keydown: (e) => this._handleShortcutKeys(e),
        paste: (e) => this._handlePaste(e),
      };
    }
    /**
     * gets cleaned HTML from the target
     *
     * @returns {string}
     * @memberof RichTextEditor
     */

    get targetHTML() {
      return this.target ? this.outdentHTML(this.target.innerHTML) : undefined;
    }

    htmlMatchesTarget(html) {
      let outdentedHTML = html ? this.outdentHTML(html) : undefined,
        cleanHTML = outdentedHTML
          ? outdentedHTML.replace(/\s+/gm, "")
          : undefined,
        cleanTarget = this.targetHTML
          ? this.targetHTML.replace(/\s+/gm, "")
          : undefined;
      // boolean (the old return leaked a localeCompare number where 0
      // meant a match — issue #3077, bug 26)
      return !!cleanHTML && !!cleanTarget && cleanTarget === cleanHTML;
    }

    _handleTargetClick(target, e) {
      let eventPath = normalizeEventPath(e);
      if (!target || target.disabled) return;
      if (this.target !== target) {
        e.preventDefault();
        this.setTarget(target);
      } else {
        let els = Object.keys(this.clickableElements || {}),
          matched = false;
        eventPath.forEach((target) => {
          if (matched) return;
          let tagname = (target.tagName || "").toLowerCase();
          if (tagname && els.includes(tagname)) {
            matched = true;
            e.preventDefault();
            this.clickableElements[tagname].tagClickCallback({
              ...e,
              detail: target,
              eventPath: eventPath,
            });
          }
        });
      }
      this.range = this.getRange();
      this.updateRange();
    }
    _handleTargetFocus(target, _e) {
      if (!this.__promptOpen && !target.disabled) this.setTarget(target);
    }

    _handleTargetFirstKey(e) {
      if (this.targetEmpty() && e.key && this.target) {
        // write the first key into the TARGET, never into the toolbar
        // itself (issue #3077, bug 5)
        this.target.textContent = e.key;
        this.range = this.getRange();
        if (this.range) {
          this.range.selectNodeContents(this.target);
          this.range.collapse();
        }
      }
    }
    _handleTargetMutation(mutations = []) {
      this._handleTargetSelection();
      (mutations || []).forEach((mutation) => {
        if (mutation.type == "attributes") {
          // use the mutation record's actual target and the correctly
          // spelled contenteditable (issue #3077, bug 6)
          let target = mutation.target || this.target;
          if (!target) return;
          if ((target.disabled || target.hidden) && target.contenteditable) {
            this.disableEditing(target);
            target.tabindex = -1;
          } else if (
            !target.disabled &&
            !target.hidden &&
            target.contenteditable
          ) {
            this.enableEditing(target);
            target.tabindex = 0;
          }
        }
      });
    }
    _handleTargetSelection(_e) {
      if (!this.__promptOpen) {
        this.range = this.getRange();
        // WebKit: always keep saved range in sync (collapsed or not)
        if (isWebKit() && this.range) {
          this.__webkitSavedRange = this.range.cloneRange();
        }
      }
    }
    _handlePaste(e) {
      e.stopImmediatePropagation();
      this.pasteFromClipboard();
    }
    _addHighlight() {
      if (!this.__highlight.hidden) return;
      // WebKit: do NOT wrap the highlight here. The wrap()/unwrap() cycle
      // mutates the Range object in place and unwrap() moves the highlight
      // to document.body, leaving the Range's endContainer detached.
      // Instead, save the current native selection (which is still valid
      // on mouseup in the contenteditable) so it survives the upcoming
      // selectionchange collapse when the user clicks a toolbar button.
      if (isWebKit()) {
        let sel = globalThis.getSelection();
        if (sel && sel.rangeCount > 0) {
          let r = sel.getRangeAt(0);
          if (r && !r.collapsed) {
            this.__webkitSavedRange = r.cloneRange();
            this.range = r.cloneRange();
          }
        }
        return;
      }
      this.range = this.getRange();
      if (
        !this.target ||
        this.target.getAttribute("contenteditable") !== "true"
      )
        return;
      this.__highlight.wrap(this.range || this.getRange());
    }
    _removeHighlight() {
      this.__highlight.unwrap(this.range || this.getRange());
    }
  };
};
/**
  * `rich-text-editor-toolbar`
  * is a default toolbar for rich text editor 
  * (can customize by extending RichTextEditorToolbarBehaviors)
  *
  * ### Styling
 `<rich-text-editor-toolbar>` uses RichTextToolbarStyles constant to set 
 SimpleToolbarBehaviors's simple-toolbar/simple-toolbar-button variables.
 
 To further customize a toolbar and its buttons:
 
 Custom property | Description | Default
 ----------------|-------------|----------
 --rich-text-editor-border-color | default border color | #ddd
 --rich-text-editor-border-width | default border width | 1px
 --rich-text-editor-bg | default toolbar background | #ffffff
 --rich-text-editor-button-opacity | default button opacity | 1
 --rich-text-editor-button-color | default button color | #444
 --rich-text-editor-button-bg | default button background | #ffffff
 --rich-text-editor-button-border-color | overrides default border-color for buttons | transparent
 --rich-text-editor-button-toggled-opacity | overrides default opacity when button is toggled | 1
 --rich-text-editor-button-toggled-color | overrides default text color when button is toggled | #222
 --rich-text-editor-button-toggled-bg | overrides default background when button is toggled | #ddd
 --rich-text-editor-button-toggled-border-color | overrides default border-color when button is toggled | transparent
 --rich-text-editor-button-hover-opacity | overrides default opacity when button is hovered or focused | 1
 --rich-text-editor-button-hover-color | overrides default text color when button is hovered or focused  | #000
 --rich-text-editor-button-hover-bg | overrides default background when button is hovered or focused | #f0f0f0
 --rich-text-editor-button-hover-border-color | overrides default border-color when button is hovered or focused | unset
 --rich-text-editor-button-disabled-opacity | overrides default opacity when button is disabled | 1
 --rich-text-editor-button-disabled-color | overrides default text color when button is disabled | #666
 --rich-text-editor-button-disabled-bg | overrides default background when button is disabled | transparent
 --rich-text-editor-button-disabled-border-color | overrides default border-color when button is toggled | transparent
  *
  * @extends RichTextEditorToolbarBehaviors
  * @extends LitElement
  * @customElement
  * @lit-html
  * @lit-element
  * @element rich-text-editor-toolbar
  * @demo ./demo/toolbar.html
  */
class RichTextEditorToolbar extends RichTextEditorToolbarBehaviors(
  LitElement,
) {}
globalThis.customElements.define(
  RichTextEditorToolbar.tag,
  RichTextEditorToolbar,
);
export { RichTextEditorToolbar, RichTextEditorToolbarBehaviors };
