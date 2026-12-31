/**
 * Copyright 2021 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { LitElement, css } from "lit";
import { RichTextEditorToolbarBehaviors } from "@haxtheweb/rich-text-editor/lib/toolbars/rich-text-editor-toolbar.js";
import "@haxtheweb/simple-icon/lib/simple-icon-lite.js";
import "@haxtheweb/simple-fields/lib/simple-fields-field.js";
import "./hax-text-editor-button.js";
import { HAXStore } from "./hax-store.js";
import { toolbarToolGetter } from "./hax-toolbar-tools.js";
import { sanitizeURLValue } from "@haxtheweb/utils/lib/url.js";
import { HaxContextBehaviors } from "./hax-context-behaviors.js";
import "./hax-text-editor-paste-button.js";
import { I18NMixin } from "@haxtheweb/i18n-manager/lib/I18NMixin.js";
import "./buttons/hax-text-editor-alignment-picker.js";
import "./buttons/hax-text-editor-heading-picker.js";
import "./buttons/hax-text-editor-tag-toggle.js";

/**
 * `hax-text-editor-toolbar`
 * a customized toolbar (with buttons) for HAX
 *
 * @extends RichTextEditorToolbarBehaviors
 * @extends LitElement
 * @customElement
 * @demo demo/index.html
 */
class HaxTextEditorToolbar extends RichTextEditorToolbarBehaviors(
  I18NMixin(HaxContextBehaviors(LitElement)),
) {
  //styles function
  static get styles() {
    return [
      //super.styles,
      ...super.baseStyles,
      ...super.stickyStyles,
      css`
        :host {
          --rich-text-editor-button-color: var(--hax-ui-color);
          --rich-text-editor-button-bg: var(--hax-ui-background-color);
          --rich-text-editor-button-border-color: transparent;
          --rich-text-editor-button-hover-color: var(--hax-ui-color);
          --rich-text-editor-button-hover-bg: var(
            --hax-ui-background-color-secondary
          );
          --rich-text-editor-button-toggled-color: var(--hax-ui-color-accent);
          --rich-text-editor-button-toggled-bg: var(--hax-ui-background-color);
          --rich-text-editor-button-toggled-border-color: var(
            --hax-ui-color-accent
          );
          --rich-text-editor-button-disabled-opacity: 1;
          --rich-text-editor-button-disabled-color: var(
            --hax-ui-disabled-color
          );
          --rich-text-editor-button-disabled-bg: var(--hax-ui-background-color);
          --rich-text-editor-button-disabled-border-color: transparent;
          width: fit-content;
        }
        #morebutton {
          align-self: flex-end;
        }
        ::slotted([icon-position]:hover) {
          --rich-text-editor-button-toggled-bg: var(
            --hax-ui-background-color-accent
          );
        }
        ::slotted(.group) {
          flex: 0 0 auto;
          justify-content: center;
          padding: 0px;
          --simple-toolbar-button-width: 26px;
          --simple-toolbar-button-height: 26px;
        }
        ::slotted(.list-indent-button-group) {
          line-height: 20px;
        }
        ::slotted(.group),
        ::slotted([icon-position]) {
          z-index: 1;
        }
        ::slotted([icon-position]),
        :host([collapsed]) ::slotted(.group) {
          flex: 0 0 auto;
        }
        :host ::slotted(*:focus),
        :host ::slotted(*:focus-within) {
          z-index: 2 !important;
        }
        :host ::slotted(*:hover) {
          z-index: 3 !important;
        }
        div {
          --simple-toolbar-button-width: 26px;
          --simple-toolbar-button-height: 26px;
          line-height: 30px;
          height: 30px;
        }
        rich-text-editor-button,
        ::slotted(rich-text-editor-button) {
          height: 30px;
          --simple-toolbar-button-width: 26px;
          --simple-toolbar-button-height: 26px;
          line-height: 30px;
        }
      `,
    ];
  }

  /** this toolbar's settings: the site's, or the ones being previewed */
  _toolHidden(id) {
    return this.previewPlatform
      ? this.previewPlatform.hiddenButtons.includes(id)
      : HAXStore.toolbarToolHidden(id);
  }
  _isNovice() {
    return this.previewPlatform
      ? this.previewPlatform.audience === "novice"
      : HAXStore.isPlatformAudience("novice");
  }

  _platformAllowsTag(tag) {
    if (!tag) {
      return true;
    }
    if (HAXStore.requiredPrimitives && HAXStore.requiredPrimitives.has(tag)) {
      return true;
    }
    return HAXStore.platformAllows(tag);
  }
  _buttonTag(button) {
    if (!button) {
      return null;
    }
    if (button.tag) {
      return button.tag;
    }
    if (button.element && button.element.gizmo && button.element.gizmo.tag) {
      return button.element.gizmo.tag;
    }
    return null;
  }

  _filterButtonsByTag(buttons = []) {
    return buttons.filter((button) => {
      const tag = this._buttonTag(button);
      return tag ? this._platformAllowsTag(tag) : true;
    });
  }

  /**
   * the buttons of these tools (hax-toolbar-tools.js), without the ones this
   * site hides or whose block it does not allow
   */
  _tools(...ids) {
    return this._filterButtonsByTag(
      ids
        .filter((id) => !this._toolHidden(id))
        .map((id) => this[toolbarToolGetter(id)]),
    );
  }

  // render function
  render() {
    return super.toolbarTemplate;
  }

  /**
   * Store the tag name to make it easier to obtain directly.
   * @notice function name must be here for tooling to operate correctly
   */
  /**
   * localized name for the block being edited (see setEditingName)
   *
   * @param {object} target the element being edited
   * @returns {string}
   */
  editingTargetName(target) {
    const tag = target && target.tagName ? target.tagName.toLowerCase() : "";
    const keys = {
      p: "blockP",
      h1: "blockH1",
      h2: "blockH2",
      h3: "blockH3",
      h4: "blockH4",
      h5: "blockH5",
      h6: "blockH6",
      pre: "blockPre",
      blockquote: "blockquoteButton",
      li: "blockListItem",
    };
    const block = (this.t && this.t[keys[tag]]) || (this.t && this.t.blockText);
    if (!block || !this.t || !this.t.editingBlock) {
      return super.editingTargetName(target);
    }
    return this.t.editingBlock.replace("{block}", block);
  }
  static get tag() {
    return "hax-text-editor-toolbar";
  }

  // life cycle
  constructor() {
    super();
    this.tag = HaxTextEditorToolbar.tag;
    this.t = {
      undoButton: "Undo",
      redoButton: "Redo",
      formatButton: "Format",
      blockP: "Paragraph",
      blockH1: "Heading 1",
      blockH2: "Heading 2",
      blockH3: "Heading 3",
      blockH4: "Heading 4",
      blockH5: "Heading 5",
      blockH6: "Heading 6",
      blockPre: "Preformatted",
      blockText: "Text",
      blockListItem: "List item",
      editingBlock: "{block}, editing",
      h1Button: "Header 1",
      h2Button: "Header 2",
      italicButton: "Italic",
      boldButton: "Bold",
      underlineButton: "Underline",
      strikethroughButton: "Cross out",
      codeButton: "Code",
      markButton: "Highlight",
      kbdButton: "Keyboard key",
      abbrButton: "Abbreviation",
      languageButton: "Language",
      languageField: "Language of the selected text",
      languageNotSet: "Not set (same as the page)",
      removeFormatButton: "Remove format",
      linkButton: "Link",
      unlinkButton: "Remove Link",
      cutButton: "Cut",
      copyButton: "Copy",
      pasteButton: "Paste Clipboard",
      subscriptButton: "Subscript",
      superscriptButton: "Superscript",
      symbolButton: "Insert Symbol",
      emojiButton: "Insert Emoticon",
      imageButton: "Insert Image",
      orderedListButton: "Numbered list",
      unorderedListButton: "Bulleted list",
      blockquoteButton: "Blockquote",
      indentButton: "Indent",
      outdentButton: "Outdent",
      alignmentPicker: "Text alignment",
      moreFormats: "More formats",
      fewerFormats: "Fewer formats",
      addLink: "Add link",
      editLink: "Edit link",
      applyLink: "Apply link",
      updateLink: "Update link",
      linkAddress: "Link address",
      linkPlaceholder: "Paste or type a link",
      linkNewWindow: "Open in new window",
      linkOpensNewWindow: "Opens in new window",
      linkOptions: "Link options",
      cancel: "Cancel",
    };
    this.registerLocalization({
      context: this,
      namespace: "hax",
    });
    this.sourceView = false;
    this.haxUIElement = true;
    globalThis.HaxTextEditorToolbarConfig =
      globalThis.HaxTextEditorToolbarConfig || {};
    globalThis.HaxTextEditorToolbarConfig.inlineGizmos =
      globalThis.HaxTextEditorToolbarConfig.inlineGizmos || {};
    globalThis.HaxTextEditorToolbarConfig.default = globalThis
      .HaxTextEditorToolbarConfig.default || [...this.defaultConfig];
    this.config = globalThis.HaxTextEditorToolbarConfig.default;
    this.sticky = false;
    this.barSize = "full";
    this._positionSelectionBubble = this._positionSelectionBubble.bind(this);
    this._handleBubbleToggle = this._handleBubbleToggle.bind(this);
    this._platformChanged = this._platformChanged.bind(this);
    this.addEventListener("button-toggled", this._handleBubbleToggle);
    this.__updated = false;
    this.__inList = false;
    this.__hasSelection = false;
    this.setTarget(undefined);
    // stable handlers, so what connectedCallback adds can be taken off again
    this._handleHaxStoreReady = this._handleHaxStoreReady.bind(this);
    this._handleElementRegister = this._handleElementRegister.bind(this);
    this._handlePaste = this._handlePaste.bind(this);
    this.trapKeys = this.trapKeys.bind(this);
  }
  /**
   * default config for a format button
   *
   * @readonly
   */
  get undoButton() {
    return {
      ...super.undoButton,
      label: this.t.undoButton,
    };
  }
  /**
   * default config for a format button
   *
   * @readonly
   */
  get redoButton() {
    return {
      ...super.redoButton,
      label: this.t.redoButton,
    };
  }
  /**
   * default config for a format button
   *
   * @readonly
   */
  get formatButton() {
    return {
      ...super.formatButton,
      label: this.t.formatButton,
      blocks: this.formatBlocks,
      // Use HAX-specific heading picker so we can convert
      // blocks via haxChangeTagName instead of relying on
      // execCommand('formatBlock'), which drops HAX wiring.
      type: "hax-text-editor-heading-picker",
    };
  }

  get formatBlocks() {
    return [
      { label: this.t.blockP, tag: "p" },
      { label: this.t.blockquoteButton, tag: "blockquote" },
      { label: this.t.blockH2, tag: "h2" },
      { label: this.t.blockH3, tag: "h3" },
      { label: this.t.blockH4, tag: "h4" },
      { label: this.t.blockH5, tag: "h5" },
      { label: this.t.blockH6, tag: "h6" },
      { label: this.t.blockPre, tag: "pre" },
    ];
  }
  /**
   * default config for a heading 1 button
   *
   * @readonly
   */
  get h1Button() {
    return {
      ...super.h1Button,
      label: this.t.h1Button,
      type: "hax-text-editor-tag-toggle",
    };
  }
  /**
   * default config for a heading 2 button
   *
   * @readonly
   */
  get h2Button() {
    return {
      ...super.h2Button,
      tag: "h2",
      label: this.t.blockH2,
      type: "hax-text-editor-tag-toggle",
    };
  }
  /**
   * default config for a heading 3 button
   *
   * @readonly
   */
  get h3Button() {
    return {
      ...super.h2Button,
      commandVal: "h3",
      icon: "hax:h3",
      tag: "h3",
      label: this.t.blockH3,
      type: "hax-text-editor-tag-toggle",
    };
  }
  /**
   * default config for a bold button
   *
   * @readonly
   */
  get boldButton() {
    return {
      ...super.boldButton,
      label: this.t.boldButton,
    };
  }
  /**
   * default config for an italic button
   *
   * @readonly
   */
  get italicButton() {
    return {
      ...super.italicButton,
      label: this.t.italicButton,
    };
  }
  /**
   * default config for an underline button
   *
   * @readonly
   */
  get underlineButton() {
    return {
      ...super.underlineButton,
      tag: "u",
      label: this.t.underlineButton,
    };
  }
  /**
   * default config for an underline button
   *
   * @readonly
   */
  get strikethroughButton() {
    return {
      ...super.strikethroughButton,
      label: this.t.strikethroughButton,
    };
  }
  /**
   * default config for a <code></code> button
   *
   * @readonly
   */
  get codeButton() {
    return {
      ...super.codeButton,
      tag: "code",
      icon: "hax:html-code",
      label: this.t.codeButton,
    };
  }
  /**
   * default config for a <code></code> button
   *
   * @readonly
   */
  get markButton() {
    return {
      ...super.markButton,
      tag: "mark",
      icon: "editor:highlight",
      label: this.t.markButton,
    };
  }
  /**
   * default config for a keyboard key (kbd) button
   *
   * @readonly
   */
  get kbdButton() {
    return {
      ...super.kbdButton,
      tag: "kbd",
      icon: "hardware:keyboard",
      label: this.t.kbdButton,
    };
  }
  /**
   * default config for a <code></code> button
   *
   * @readonly
   */
  get abbrButton() {
    return {
      ...super.abbrButton,
      icon: "hax:abbr",
      label: this.t.abbrButton,
    };
  }
  /**
   * default config for a language button: marks the selected text as
   * written in another language, so screen readers switch voice
   * (WCAG 3.1.2 Language of Parts)
   *
   * @readonly
   */
  get languageButton() {
    return {
      ...super.languageButton,
      icon: "icons:translate",
      label: this.t.languageButton,
      fieldLabel: this.t.languageField,
      noLanguageLabel: this.t.languageNotSet,
    };
  }
  /**
   * default config for a remove format button
   *
   * @readonly
   */
  get removeFormatButton() {
    return {
      ...super.removeFormatButton,
      label: this.t.removeFormatButton,
    };
  }
  /**
   * default config for a style button group: format, bold, italic, and remove format
   *
   * @readonly
   */
  get advancedInlineButtonGroup() {
    const buttons = this._isNovice()
      ? [
          ...this._filterButtonsByTag(this.linkButtonGroup.buttons),
          ...this._tools("strikethrough"),
        ]
      : this._tools(
          "strikethrough",
          "highlight",
          "abbreviation",
          "language",
          "code",
          "keyboardKey",
          "underline",
        );

    return {
      type: "button-group",
      subtype: "advanced-inline-button-group",
      buttons: buttons,
    };
  }
  /**
   * default config for a link button
   *
   * @readonly
   */
  get linkButton() {
    return {
      ...super.linkButton,
      label: this.t.linkButton,
      allowTarget: true,
    };
  }
  /**
   * default config for a link button
   *
   * @readonly
   */
  get unlinkButton() {
    return {
      ...super.unlinkButton,
      label: this.t.unlinkButton,
    };
  }
  /**
   * Link and Remove Link go together
   *
   * @readonly
   */
  get linkButtonGroup() {
    return {
      ...super.linkButtonGroup,
      buttons: this._toolHidden("link") ? [] : super.linkButtonGroup.buttons,
    };
  }
  /**
   * default config for a cut button
   *
   * @readonly
   */
  get cutButton() {
    return {
      ...super.cutButton,
      label: this.t.cutButton,
    };
  }
  /**
   * default config for a copy button
   *
   * @readonly
   */
  get copyButton() {
    return {
      ...super.copyButton,
      label: this.t.copyButton,
    };
  }
  /**
   * default config for a paste button
   *
   * @readonly
   */
  get pasteButton() {
    return {
      ...super.pasteButton,
      label: this.t.pasteButton,
      shortcutKeys: undefined,
      type: "hax-text-editor-paste-button",
    };
  }
  /**
   * default config for a subscript button
   *
   * @readonly
   */
  get subscriptButton() {
    return {
      ...super.subscriptButton,
      label: this.t.subscriptButton,
    };
  }
  /**
   * default config for a superscript button
   *
   * @readonly
   */
  get superscriptButton() {
    return {
      ...super.superscriptButton,
      label: this.t.superscriptButton,
    };
  }
  /**
   * default config for a symbol button
   *
   * @readonly
   */
  get symbolButton() {
    return {
      ...super.symbolButton,
      label: this.t.symbolButton,
    };
  }
  /**
   * default config for an emoji button
   *
   * @readonly
   */
  get emojiButton() {
    return {
      ...super.emojiButton,
      label: this.t.emojiButton,
    };
  }
  /**
   * default config for an image button
   *
   * @readonly
   */
  get imageButton() {
    return {
      ...super.imageButton,
      label: this.t.imageButton,
    };
  }
  /**
   * default config for an ordered list button
   *
   * @readonly
   */
  get orderedListButton() {
    return {
      ...super.orderedListButton,
      command: "ol",
      tag: "ol",
      label: this.t.orderedListButton,
      type: "hax-text-editor-tag-toggle",
    };
  }
  /**
   * default config for an unordered list button
   *
   * @readonly
   */
  get unorderedListButton() {
    return {
      ...super.unorderedListButton,
      command: "ul",
      tag: "ul",
      label: this.t.unorderedListButton,
      type: "hax-text-editor-tag-toggle",
    };
  }
  /**
   * default config for a blockquote button
   * Note: Blockquote is available in the format dropdown, not as a toolbar button
   *
   * @readonly
   */
  get blockquoteButton() {
    return {
      ...super.blockquoteButton,
      tag: "blockquote",
      label: "Blockquote",
      type: "hax-text-editor-tag-toggle",
    };
  }
  /**
   * Override parent's listIndentButtonGroup to exclude blockquote button
   * since blockquote is in the format dropdown
   *
   * @readonly
   */
  get listIndentButtonGroup() {
    return {
      type: "button-group",
      subtype: "list-indent-button-group",
      buttons: [this.listButtonGroup, this.indentButton, this.outdentButton],
    };
  }
  /**
   * default config for an indent button
   *
   * @readonly
   */
  get indentButton() {
    return {
      ...super.indentButton,
      label: this.t.indentButton,
      type: "hax-text-editor-tag-toggle",
    };
  }
  /**
   * default config for an outdent button
   *
   * @readonly
   */
  get outdentButton() {
    return {
      ...super.outdentButton,
      label: this.t.outdentButton,
      type: "hax-text-editor-tag-toggle",
    };
  }
  /**
   * default config for alignment picker
   *
   * @readonly
   */
  get alignmentPicker() {
    return {
      label: "",
      type: "hax-text-editor-alignment-picker",
    };
  }
  /**
   * default config for a view source button
   *
   * @readonly
   */
  get sourceButton() {
    return {
      ...super.sourceButton,
    };
  }
  get haxSymbolInsertButtonGroup() {
    return {
      type: "button-group",
      subtype: "hax-symbol-insert-button-group",
      buttons: this._tools("symbol", "emoji", "icon"),
    };
  }

  get iconButton() {
    return {
      ...super.iconButton,
      label: "Insert Icon",
    };
  }

  // Button group for basic formatting: bold, italic, superscript, subscript, remove formatting
  get basicFormattingGroup() {
    // Default to expert mode if no platformConfig
    let buttons = this._tools(
      "bold",
      "italic",
      "subscript",
      "superscript",
      "removeFormat",
    );

    if (this._isNovice()) {
      buttons = [
        // the page title is the h1, so headings in the page start at h2
        ...this._filterButtonsByTag([
          this.h2Button,
          this.h3Button,
          this.blockquoteButton,
        ]),
        ...this._tools("bold", "italic"),
      ];
    }

    return {
      type: "button-group",
      subtype: "basic-formatting-group",
      buttons: buttons,
    };
  }

  get defaultConfig() {
    let buttonGroups = [
      this.formatButton,
      this.listIndentButtonGroup,
      ...this._tools("alignment"),
      this.basicFormattingGroup,
      this.linkButtonGroup,
      this.haxSymbolInsertButtonGroup,
      this.advancedInlineButtonGroup,
    ];

    if (this._isNovice()) {
      buttonGroups = [
        this.listIndentButtonGroup,
        this.basicFormattingGroup,
        this.advancedInlineButtonGroup,
      ];
    }

    // a group with every tool hidden would leave its divider behind
    return buttonGroups.filter(
      (group) => !group.buttons || group.buttons.length > 0,
    );
  }

  /**
   * the block bar's text part: block format, lists and alignment live in
   * hax-plate-context's format menu, so this toolbar keeps the
   * insert-at-cursor tools (shown with More tools) and the inline
   * formatting bubble that appears only while text is selected
   */
  get compactConfig() {
    if (this._isNovice()) {
      return this.defaultConfig;
    }
    return [this.haxSymbolInsertButtonGroup, this.selectionBubbleGroup].filter(
      (group) =>
        group.subtype === "hax-selection-bubble" || group.buttons.length > 0,
    );
  }
  /**
   * the bubble layout applies (not for the novice audience)
   */
  get usesBubble() {
    return this.barSize === "compact" && !this._isNovice();
  }
  /**
   * config for the active bar size
   */
  get activeConfig() {
    return this.usesBubble ? this.compactConfig : this.defaultConfig;
  }
  /**
   * compact bar: inline elements that wrap selected text join the bubble's
   * More formats; ones that insert at the cursor stay in the bar
   */
  _compactConfigWithInlineElements(buttons = []) {
    const needsSelection = (button) => {
      const element = button.element || {};
      const gizmo = element.gizmo || {};
      const meta = gizmo.meta || {};
      return meta.selectionRequired !== false;
    };
    const atCursor = buttons.filter((button) => !needsSelection(button));
    const onSelection = buttons.filter(needsSelection);
    const config = [...this.compactConfig];
    const bubble = config.find(
      (item) => item && item.subtype === "hax-selection-bubble",
    );
    if (bubble && onSelection.length > 0) {
      const more = bubble.buttons.find(
        (item) => item && item.subtype === "hax-selection-more",
      );
      if (more) more.buttons = [...more.buttons, ...onSelection];
    }
    if (atCursor.length > 0) {
      config.splice(config.indexOf(bubble), 0, {
        type: "button-group",
        subtype: "hax-insert-button-group",
        buttons: atCursor,
      });
    }
    // nothing behind More formats: no button for it. The bubble itself
    // stays, as Ctrl+K and a link's card open in it
    if (bubble) {
      const more = bubble.buttons[bubble.buttons.length - 1];
      if (more.buttons.length === 0) {
        bubble.buttons = bubble.buttons.filter(
          (button) => button.className !== "hax-selection-more-toggle",
        );
      }
      this.__bubbleEmpty =
        bubble.buttons.length === 1 && more.buttons.length === 0;
    }
    return config;
  }
  /**
   * Bold, Italic, Link and Remove Link up front; the rest of the inline
   * formats behind More formats
   */
  get selectionBubbleGroup() {
    return {
      type: "button-group",
      subtype: "hax-selection-bubble",
      buttons: [
        ...this._tools("bold", "italic"),
        // Remove Link lives on the link card (caret in a link)
        ...(this._platformAllowsTag("a") && !this._toolHidden("link")
          ? [this.bubbleLinkButton]
          : []),
        this.selectionMoreToggle,
        {
          type: "button-group",
          subtype: "hax-selection-more",
          buttons: this._tools(
            "underline",
            "strikethrough",
            "highlight",
            "abbreviation",
            "language",
            "code",
            "keyboardKey",
            "subscript",
            "superscript",
            "removeFormat",
          ),
        },
      ],
    };
  }
  /**
   * Link in the bubble edits the link in place (see _startLinkEdit)
   */
  get bubbleLinkButton() {
    return {
      type: "simple-toolbar-button",
      className: "hax-selection-link",
      icon: "link",
      label: this.t.linkButton,
    };
  }
  get selectionMoreToggle() {
    return {
      type: "simple-toolbar-button",
      className: "hax-selection-more-toggle",
      icon: "icons:expand-more",
      label: this.t.moreFormats,
      toggles: true,
    };
  }

  get filteredBlocks() {
    const blocks = this.formatBlocks.filter((block) =>
      this._platformAllowsTag(block.tag),
    );
    return this.getFilteredBlocks(blocks);
  }

  get formatButtonElement() {
    return this.formatButton.type
      ? this.querySelector(this.formatButton.type)
      : undefined;
  }

  /**
   * determines if current range is in scope of the target
   * overrides default behavior so that the entire target can be selected
   *
   * @readonly
   */
  get isRangeInScope() {
    return (
      this.range &&
      this.target &&
      this.rangeNodeOrParentNode(this.range) &&
      (this.range.commonAncestorContainer === this.target ||
        this.target.contains(this.range.commonAncestorContainer))
    );
  }

  /**
   * list of event handlers for a given target
   *
   * @param {*} target
   * @returns
   */
  targetHandlers(target) {
    let handlers = super.targetHandlers(target);
    delete handlers.paste;
    return handlers;
  }

  updated(changedProperties) {
    if (super.updated) super.updated(changedProperties);
    if (this.previewPlatform && changedProperties.has("config")) {
      this._showPreview();
    }
    if (this.__ready) {
      changedProperties.forEach((oldValue, propName) => {
        if (propName === "parentSchema" || propName === "target")
          this.updateBlocks();
        if (propName === "activeNode" && this.activeNode !== oldValue) {
          this.setTarget(this.activeNode);
          this._updateContextualVisibility();
        }
        if (propName === "range") {
          this._updateContextualVisibility();
        }
        if (propName === "range" || propName === "barSize") {
          this._positionSelectionBubble();
        }
      });
    }
  }
  willUpdate(changedProperties) {
    // Build config here (before super) so the base toolbar's willUpdate sees
    // the config change and rebuilds the buttons once, inside this update.
    // Assigning config in firstUpdated / updated scheduled a full second
    // rebuild (Lit change-in-update warning).
    if (!this.hasUpdated) {
      const config = this.updateToolbarElements();
      if (config) this.config = config;
    }
    this.bubbleMode = this.usesBubble;
    if (
      this.hasUpdated &&
      (changedProperties.has("barSize") ||
        changedProperties.has("previewPlatform"))
    ) {
      // fewer / all tools: rebuild the buttons for the new layout
      this.__updated = false;
      const config = this.updateToolbarElements();
      if (config) this.config = config;
    }
    if (super.willUpdate) super.willUpdate(changedProperties);
  }
  firstUpdated(changedProperties) {
    if (super.firstUpdated) super.firstUpdated(changedProperties);
    // the text waiting for a link stays highlighted while its field has
    // focus; ::highlight() has to be styled where the content lives
    if (
      globalThis.document.head &&
      !globalThis.document.head.querySelector("style[data-hax-link-pending]")
    ) {
      const style = globalThis.document.createElement("style");
      style.setAttribute("data-hax-link-pending", "");
      // not on the root: see *::selection in d-d-d/lib/DDDStyles.js
      style.textContent =
        "*:where(:not(:root))::highlight(hax-link-pending){background-color:color-mix(in srgb, #009cde 28%, transparent);}";
      globalThis.document.head.appendChild(style);
    }
    this.__prompt.haxUIElement = true;
    this.__prompt.classList.add("ignore-activation");
    this.addEventListener("keydown", this.trapKeys);
  }
  /**
   * keeps keys from HAX
   *
   * @param {*} e
   * @memberof HaxTextEditorToolbar
   */
  _handlePaste(e) {
    e.stopPropagation();
  }
  /**
   * keeps keys from HAX
   *
   * @param {*} e
   * @memberof HaxTextEditorToolbar
   */
  trapKeys(e) {
    e.stopPropagation();
  }

  updateBlocks() {
    let filter = this.filteredBlocks;
    if (
      this.formatButtonElement &&
      this.formatButtonElement.blocks !== filter
    ) {
      this.formatButtonElement.blocks = filter;
      if (filter.length < 2) {
        this.formatButtonElement.setAttribute("disabled", "disabled");
      } else {
        this.formatButtonElement.removeAttribute("disabled");
      }
    }
  }

  getRange() {
    let range = HAXStore.getRange();
    return !range || range.rangeCount < 1 ? undefined : HAXStore.getRange();
  }

  getSelection() {
    return HAXStore.getSelection();
  }
  /**
   * moves toolbar into position before the target
   * (can be overriden for custom positioning)
   * @param {object} target
   */
  positionByTarget(_target) {
    return;
  }
  /**
   * when an element is registered,
   * check its properties
   *
   * @param {event} e
   * @memberof HaxTextEditorToolbar
   */
  _handleElementRegister(e) {
    let detail = e.detail || {},
      tag = detail.tag || {},
      props = detail.properties || {};
    this._setInlineElement(tag, props);
  }
  /**
   * when hax-store is ready,
   * check its registered elements
   *
   * @param {event} e
   * @memberof HaxTextEditorToolbar
   */
  _handleHaxStoreReady(_e) {
    this.__ready = true;
    let elements = HAXStore.elementList || {},
      keys = Object.keys(elements);
    keys.forEach((key) => this._setInlineElement(key, elements[key]));
  }
  /**
   * if an an element is inline,
   * adds it to list of inline elements
   *
   * @param {*} tag
   * @param {*} props
   * @returns
   * @memberof HaxTextEditorToolbar
   */
  async _setInlineElement(tag, props) {
    // skip a tag this toolbar already has. The list of them is shared, so
    // another toolbar on the page may have added it first
    if (
      !tag ||
      !props ||
      (this.__inlineTags && this.__inlineTags.has(tag)) ||
      tag.indexOf("-") < 0
    )
      return;
    let element = { ...props },
      gizmo = props.gizmo || {},
      title = tag.replace(/-./g, (x) => x.toUpperCase()[1]),
      custom = tag.split("-").length > 1,
      meta = gizmo.meta || {},
      inlineOnly = meta.inlineOnly,
      handles = gizmo.handles || [],
      handlesInline =
        handles.filter((handle) => handle.type === "inline").length > 1,
      inline = custom && (inlineOnly || handlesInline);
    if (!element.gizmo) {
      element.gizmo = {};
    }
    if (!element.gizmo.tag) {
      element.gizmo.tag = tag;
    }
    if (!element.gizmo.title) element.gizmo.title = title;
    if (inline) {
      if (!globalThis.HaxTextEditorToolbarConfig.inlineGizmos[tag]) {
        globalThis.HaxTextEditorToolbarConfig.inlineGizmos[tag] = {
          element: element,
          type: "hax-text-editor-button",
        };
      }
      this.__updated = false;
      setTimeout((_e) => {
        // several inline gizmos can register in one tick; only the first
        // timeout gets a config back (the rest return undefined)
        const config = this.updateToolbarElements();
        if (config) this.config = config;
      }, 500);
    }
  }
  /**
   * updates the toolbar buttons
   * to include custom inline element buttons
   *
   * @returns
   * @memberof HaxTextEditorToolbar
   */
  updateToolbarElements() {
    if (this.__updated) return;
    this.__updated = true;
    let buttons = Object.keys(
      globalThis.HaxTextEditorToolbarConfig.inlineGizmos || {},
    ).map((key) => globalThis.HaxTextEditorToolbarConfig.inlineGizmos[key]);
    this.__inlineTags = new Set(
      Object.keys(globalThis.HaxTextEditorToolbarConfig.inlineGizmos || {}),
    );
    buttons = this._filterButtonsByTag(buttons);
    if (this.usesBubble) {
      return this._compactConfigWithInlineElements(buttons);
    }
    return buttons.length === 0
      ? [...(this.activeConfig || [])]
      : [
          ...(this.activeConfig || []),
          {
            type: "button-group",
            subtype: "hax-insert-button-group",
            buttons: buttons,
          },
        ];
  }

  /**
   * Checks if current range or activeNode is inside a list element
   * @returns {boolean}
   */
  _isInList() {
    // First check activeNode (the currently selected item in HAX)
    // This ensures buttons stay visible even when focus shifts (e.g., clicking alignment)
    if (this.activeNode) {
      let node = this.activeNode;
      while (node && node !== this.target) {
        if (
          node.tagName &&
          (node.tagName === "UL" ||
            node.tagName === "OL" ||
            node.tagName === "LI")
        ) {
          return true;
        }
        node = node.parentNode;
      }
    }

    // Fallback to checking range if activeNode doesn't indicate a list
    if (!this.range) return false;
    let node = this.range.commonAncestorContainer;
    if (node.nodeType === Node.TEXT_NODE) {
      node = node.parentNode;
    }
    while (node && node !== this.target) {
      if (
        node.tagName &&
        (node.tagName === "UL" ||
          node.tagName === "OL" ||
          node.tagName === "LI")
      ) {
        return true;
      }
      node = node.parentNode;
    }
    return false;
  }

  /**
   * Updates visibility of contextual buttons based on selection and cursor position
   */
  _updateContextualVisibility() {
    // Check if any picker is currently expanded (dropdown open)
    // If so, preserve the current button state to avoid flickering
    const alignmentPicker = this.querySelector(
      "hax-text-editor-alignment-picker",
    );
    const isPickerExpanded = alignmentPicker && alignmentPicker.expanded;

    this.__inList = this._isInList();
    this.__hasSelection = this.range && !this.range.collapsed;

    // Show/hide indent/outdent buttons based on whether we're in a list
    // Don't update visibility if a picker is expanded to prevent buttons from disappearing
    const listIndentGroup = this.querySelector(".list-indent-button-group");
    if (listIndentGroup && !isPickerExpanded) {
      const indentButton = listIndentGroup.querySelector('[command="indent"]');
      const outdentButton = listIndentGroup.querySelector(
        '[command="outdent"]',
      );
      if (indentButton) {
        indentButton.style.display = this.__inList ? "" : "none";
      }
      if (outdentButton) {
        outdentButton.style.display = this.__inList ? "" : "none";
      }
    }

    // Show/hide selection-dependent buttons in the advanced inline group
    // These buttons only work when text is selected: strikethrough, mark, abbr, code, underline
    const advancedInlineGroup = this.querySelector(
      ".advanced-inline-button-group",
    );
    if (advancedInlineGroup) {
      const allButtons = advancedInlineGroup.querySelectorAll(
        "rich-text-editor-button, rich-text-editor-underline, [command], [tag]",
      );
      allButtons.forEach((button) => {
        // All buttons in this group require a selection
        button.style.display = this.__hasSelection ? "" : "none";
      });
    }

    // Show/hide selection-dependent inline insert buttons
    // Check the selectionRequired property in the element's HAX schema
    const haxInsertGroup = this.querySelector(".hax-insert-button-group");
    if (haxInsertGroup) {
      const insertButtons = haxInsertGroup.querySelectorAll(
        "hax-text-editor-button",
      );
      insertButtons.forEach((button) => {
        // Check if the element has selectionRequired in its meta
        const element = button.element || {};
        const gizmo = element.gizmo || {};
        const meta = gizmo.meta || {};

        // If selectionRequired is explicitly false, always show the button
        // Otherwise, default to requiring selection for inline elements
        if (meta.selectionRequired === false) {
          button.style.display = ""; // Always visible
        } else {
          // Default: inline elements require selection
          button.style.display = this.__hasSelection ? "" : "none";
        }
      });
    }
  }
  static get properties() {
    return {
      ...super.properties,
      /**
       * "compact": block format, lists, alignment and inserts in the bar,
       * inline formatting in a bubble on text selection;
       * "full": every button in the bar
       */
      barSize: {
        type: String,
        attribute: "bar-size",
        reflect: true,
      },
      /**
       * { audience, hiddenButtons } to draw the toolbar with, in place of
       * what the site has saved. Set before the first render, by
       * hax-text-editor-toolbar-preview
       */
      previewPlatform: { type: Object, attribute: false },
      /**
       * set when inline formatting is in the selection bubble
       */
      bubbleMode: {
        type: Boolean,
        attribute: "bubble-mode",
        reflect: true,
      },
    };
  }

  connectedCallback() {
    super.connectedCallback();
    this.__platformBuilt = this._platformKey;
    globalThis.addEventListener(
      "hax-platform-config-changed",
      this._platformChanged,
    );
    globalThis.addEventListener("hax-store-ready", this._handleHaxStoreReady);
    globalThis.addEventListener(
      "hax-register-properties",
      this._handleElementRegister,
    );
    // back in the page: pick up inline elements registered in between
    if (this.__ready) this._handleHaxStoreReady();
  }

  /**
   * The link prompt is one element shared by every toolbar on the page; these
   * go with the rest of its listeners when this toolbar leaves.
   */
  _listenToPrompt() {
    super._listenToPrompt();
    const { signal } = this.__promptControllers;
    this.__prompt.addEventListener("keydown", this.trapKeys, { signal });
    this.__prompt.addEventListener("paste", this._handlePaste, { signal });
  }

  registerButton(button) {
    super.registerButton(button);
    // nothing is being edited in a preview, which would gray every button
    if (this.previewPlatform) button.disabled = false;
  }

  /** the buttons as they look with text selected and every format open */
  _showPreview() {
    this.__inList = false;
    (this.buttons || []).forEach((button) => {
      if (["indent", "outdent"].includes(button.command)) {
        button.style.display = "none";
      }
    });
    const bubble = this.selectionBubble;
    if (bubble && !this.__bubbleEmpty) {
      bubble.setAttribute("data-open", "");
      bubble.setAttribute("data-more", "");
      bubble.setAttribute("data-tip", "up");
    }
  }

  /** the site settings the buttons depend on, as one value to compare */
  get _platformKey() {
    const platform = HAXStore.platformConfig || {};
    return JSON.stringify([
      platform.audience,
      platform.hiddenButtons,
      platform.allowedBlocks ? [...platform.allowedBlocks] : null,
    ]);
  }

  /** a saved Editor or Blocks setting changes the buttons in place */
  _platformChanged() {
    if (this.__platformBuilt !== this._platformKey) {
      this.__platformBuilt = this._platformKey;
      this._rebuildButtons();
    }
  }

  _rebuildButtons() {
    if (!this.hasUpdated) return;
    this._endLinkEdit(false);
    this.bubbleMode = this.usesBubble;
    this.__updated = false;
    const config = this.updateToolbarElements();
    if (config) this.config = config;
  }

  disconnectedCallback() {
    globalThis.removeEventListener(
      "hax-platform-config-changed",
      this._platformChanged,
    );
    globalThis.removeEventListener(
      "hax-store-ready",
      this._handleHaxStoreReady,
    );
    globalThis.removeEventListener(
      "hax-register-properties",
      this._handleElementRegister,
    );
    this._listenForBubbleMoves(false);
    this._endLinkEdit(false);
    if (super.disconnectedCallback) super.disconnectedCallback();
  }

  get selectionBubble() {
    return this.querySelector(".hax-selection-bubble");
  }

  /**
   * More formats / Fewer formats in the selection bubble
   */
  _handleBubbleToggle(e) {
    const button = e.detail;
    const bubble = this.selectionBubble;
    if (!bubble || !button || !button.classList) return;
    if (button.classList.contains("hax-selection-link")) {
      this._startLinkEdit();
      return;
    }
    if (!button.classList.contains("hax-selection-more-toggle")) {
      return;
    }
    if (button.toggled) {
      // order for the staggered reveal
      const more = bubble.querySelector(".hax-selection-more");
      if (more) {
        Array.from(more.children).forEach((item, i) =>
          item.style.setProperty("--hax-more-i", i),
        );
      }
      bubble.setAttribute("data-more", "");
      button.label = this.t.fewerFormats;
    } else {
      bubble.removeAttribute("data-more");
      button.label = this.t.moreFormats;
    }
    this._positionSelectionBubble();
  }

  _listenForBubbleMoves(listen) {
    if (listen && !this.__bubbleListening) {
      this.__bubbleListening = true;
      globalThis.addEventListener("scroll", this._positionSelectionBubble, {
        capture: true,
        passive: true,
      });
      // scroll events do not leave a shadow root, and themes often scroll
      // the page inside one, so listen on every shadow root above the block
      this.__bubbleScrollRoots = [];
      let root = this.target && this.target.getRootNode ? this.target : null;
      while (root && root.getRootNode) {
        root = root.getRootNode();
        if (!root || root === globalThis.document || !root.host) break;
        root.addEventListener("scroll", this._positionSelectionBubble, {
          capture: true,
          passive: true,
        });
        this.__bubbleScrollRoots.push(root);
        root = root.host;
      }
      globalThis.addEventListener("resize", this._positionSelectionBubble, {
        passive: true,
      });
    } else if (!listen && this.__bubbleListening) {
      this.__bubbleListening = false;
      globalThis.removeEventListener("scroll", this._positionSelectionBubble, {
        capture: true,
      });
      (this.__bubbleScrollRoots || []).forEach((root) =>
        root.removeEventListener("scroll", this._positionSelectionBubble, {
          capture: true,
        }),
      );
      this.__bubbleScrollRoots = [];
      globalThis.removeEventListener("resize", this._positionSelectionBubble);
    }
  }

  _hideSelectionBubble(bubble = this.selectionBubble) {
    if (this.__linkEdit) return;
    this._removeLinkCard(bubble);
    if (bubble && bubble.hasAttribute("data-open")) {
      bubble.removeAttribute("data-open");
      bubble.removeAttribute("data-more");
      const toggle = bubble.querySelector(".hax-selection-more-toggle");
      if (toggle) {
        toggle.toggled = false;
        toggle.label = this.t.moreFormats;
      }
    }
    this._listenForBubbleMoves(false);
  }

  /**
   * the link the range sits in, inside the block being edited
   */
  _linkFromRange(range) {
    if (!range || !this.target) return null;
    // Link options makes the link itself the block being edited
    if (this.target.tagName === "A") return this.target;
    let node = range.commonAncestorContainer;
    while (node && node !== this.target) {
      if (node.nodeType === 1 && node.tagName === "A") return node;
      node = node.parentNode;
    }
    if (!range.collapsed && range.cloneContents) {
      const frag = range.cloneContents();
      if (frag.childNodes.length === 1 && frag.firstChild.tagName === "A") {
        const start = range.startContainer;
        const el = start.nodeType === 1 ? start : start.parentNode;
        const a = el && el.closest ? el.closest("a") : null;
        if (a && this.target.contains(a)) return a;
      }
    }
    return null;
  }

  /**
   * In the compact bar, show the inline formatting bubble just below the
   * selected text (above it when there is no room below), with its tip
   * pointing at the middle of the selection. A caret in a link shows the
   * link's address with Edit and Remove Link instead.
   */
  _positionSelectionBubble() {
    const bubble = this.selectionBubble;
    if (!bubble || this.previewPlatform) return;
    const range = this.__linkEdit ? this.__linkEdit.range : this.range;
    const inScope = this.__linkEdit || (this.range && this.isRangeInScope);
    const hasSelection =
      this.usesBubble &&
      !this.__bubbleEmpty &&
      inScope &&
      range &&
      !range.collapsed &&
      range.toString().trim() !== "";
    const caretLink =
      this.usesBubble && inScope && range && range.collapsed
        ? this._linkFromRange(range)
        : null;
    if (!hasSelection && !caretLink && !this.__linkEdit) {
      // keep the bubble while one of its own buttons has focus, so a click
      // on it does not make it vanish mid-action
      if (!bubble.contains(globalThis.document.activeElement)) {
        this._hideSelectionBubble(bubble);
      }
      return;
    }
    if (!this.__linkEdit) {
      if (caretLink) {
        this._showLinkCard(bubble, caretLink);
      } else {
        this._removeLinkCard(bubble);
      }
      const link = bubble.querySelector(".hax-selection-link");
      if (link) link.toggled = !!(hasSelection && this._linkFromRange(range));
    }
    let rect = range.getBoundingClientRect();
    if ((!rect || (!rect.width && !rect.height)) && caretLink) {
      rect = caretLink.getBoundingClientRect();
    }
    if (!rect || (rect.width === 0 && rect.height === 0)) {
      this._hideSelectionBubble(bubble);
      return;
    }
    bubble.setAttribute("data-open", "");
    this._listenForBubbleMoves(true);
    const gap = 10;
    const edge = 8;
    const width = bubble.offsetWidth;
    const height = bubble.offsetHeight;
    const viewWidth = globalThis.innerWidth;
    const viewHeight = globalThis.innerHeight;
    const center = rect.left + rect.width / 2;
    const room = this._roomBesideTray(viewWidth, width + edge * 2);
    const left = Math.max(
      room.left + edge,
      Math.min(center - width / 2, room.right - width - edge),
    );
    let top = rect.bottom + gap;
    let tip = "up";
    if (top + height > viewHeight - edge && rect.top - gap - height > edge) {
      top = rect.top - gap - height;
      tip = "down";
    }
    const tipX = Math.max(12, Math.min(center - left, width - 12));
    bubble.style.left = `${Math.round(left)}px`;
    bubble.style.top = `${Math.round(top)}px`;
    // position: fixed is relative to the window only when no ancestor makes
    // its own containing block (a theme's transform, filter or container
    // query does); measure where it landed and take out the difference
    const landed = bubble.getBoundingClientRect();
    const offX = Math.round(landed.left - left);
    const offY = Math.round(landed.top - top);
    if (offX || offY) {
      bubble.style.left = `${Math.round(left - offX)}px`;
      bubble.style.top = `${Math.round(top - offY)}px`;
    }
    bubble.style.setProperty(
      "--hax-selection-bubble-tip-x",
      `${Math.round(tipX)}px`,
    );
    bubble.setAttribute("data-tip", tip);
  }

  /**
   * the open side panel is drawn over the page, so the bubble keeps to the
   * room next to it. On a phone, where the panel leaves too little, the
   * whole window is used.
   */
  _roomBesideTray(viewWidth, needed) {
    const all = { left: 0, right: viewWidth };
    const tray = HAXStore.haxTray;
    const panel =
      tray &&
      !tray.collapsed &&
      tray.shadowRoot &&
      tray.shadowRoot.querySelector(".wrapper");
    if (!panel) return all;
    const rect = panel.getBoundingClientRect();
    if (!rect.width || !rect.height) return all;
    const room =
      rect.left + rect.width / 2 < viewWidth / 2
        ? { left: Math.max(0, rect.right), right: viewWidth }
        : { left: 0, right: Math.min(viewWidth, rect.left) };
    return room.right - room.left >= needed ? room : all;
  }

  // ---------- links in the bubble ----------
  /**
   * the link form and link card hold on to their own link and range. The
   * toolbar's highlight element, added on any key or click in the toolbar,
   * would land in the page (pushing the text away from the form) or inside
   * the link itself, where Link options would read it as link text
   */
  _addHighlight() {
    const bubble = this.selectionBubble;
    if (this.__linkEdit || (bubble && bubble.hasAttribute("data-mode"))) return;
    super._addHighlight();
  }
  _bubbleButton(icon, label, onClick) {
    const b = globalThis.document.createElement("button");
    b.type = "button";
    b.className = "hax-bubble-btn";
    b.setAttribute("aria-label", label);
    b.title = label;
    const i = globalThis.document.createElement("simple-icon-lite");
    i.setAttribute("icon", icon);
    i.setAttribute("aria-hidden", "true");
    b.appendChild(i);
    b.addEventListener("mousedown", (e) => e.preventDefault());
    b.addEventListener("click", onClick);
    return b;
  }
  _opensNewWindow(link) {
    return (
      !!link && (link.getAttribute("target") || "").toLowerCase() === "_blank"
    );
  }
  /**
   * a caret in a link: its address (opens in a new tab), whether readers
   * get a new window, Edit link, Remove Link and Link options
   */
  _showLinkCard(bubble, link) {
    let card = bubble.querySelector(".hax-link-card");
    const href = link.getAttribute("href") || "";
    const newWindow = this._opensNewWindow(link);
    // the side panel can change the link while its card is showing
    if (
      card &&
      card.__link === link &&
      card.__href === href &&
      card.__newWindow === newWindow
    ) {
      return;
    }
    this._removeLinkCard(bubble);
    card = globalThis.document.createElement("div");
    card.className = "hax-link-card";
    card.__link = link;
    card.__href = href;
    card.__newWindow = newWindow;
    const go = globalThis.document.createElement("a");
    go.href = this._safeHref(href) || "#";
    go.target = "_blank";
    go.rel = "noopener noreferrer";
    go.textContent = href.replace(/^https?:\/\//, "");
    go.title = href;
    card.appendChild(go);
    if (newWindow) {
      const mark = globalThis.document.createElement("span");
      mark.className = "hax-link-new-window";
      mark.setAttribute("role", "img");
      mark.setAttribute("aria-label", this.t.linkOpensNewWindow);
      mark.title = this.t.linkOpensNewWindow;
      const icon = globalThis.document.createElement("simple-icon-lite");
      icon.setAttribute("icon", "icons:open-in-new");
      icon.setAttribute("aria-hidden", "true");
      mark.appendChild(icon);
      card.appendChild(mark);
    }
    card.appendChild(
      this._bubbleButton("editor:mode-edit", this.t.editLink, () =>
        this._startLinkEdit(link),
      ),
    );
    card.appendChild(
      this._bubbleButton("mdextra:unlink", this.t.unlinkButton, () => {
        this._unwrapLink(link);
      }),
    );
    const options = this._bubbleButton("image:tune", this.t.linkOptions, () =>
      this._openLinkOptions(link),
    );
    options.classList.add("labeled");
    options.append(this.t.linkOptions);
    card.appendChild(options);
    bubble.setAttribute("data-mode", "link-card");
    bubble.appendChild(card);
  }
  _removeLinkCard(bubble = this.selectionBubble) {
    if (!bubble) return;
    const card = bubble.querySelector(".hax-link-card");
    if (card) card.remove();
    if (bubble.getAttribute("data-mode") === "link-card") {
      bubble.removeAttribute("data-mode");
    }
  }
  /**
   * the less common settings (Target, Title text, Rel) are the link's own
   * form in the side panel: select the link and open it
   */
  _openLinkOptions(link) {
    if (!link || !link.isConnected) return;
    if (this.__highlight && link.contains(this.__highlight)) {
      this._removeHighlight();
    }
    this._hideSelectionBubble();
    HAXStore.activeNode = link;
    const tray = HAXStore.haxTray;
    if (!tray) return;
    tray.trayDetail = "content-edit";
    tray.collapsed = false;
    if (tray.focusTrayDetail) tray.focusTrayDetail();
  }
  _unwrapLink(link) {
    if (!link || !link.parentNode) return;
    const parent = link.parentNode;
    if (HAXStore.activeNode === link) HAXStore.activeNode = parent;
    while (link.firstChild) parent.insertBefore(link.firstChild, link);
    link.remove();
    parent.normalize();
    this._hideSelectionBubble();
  }
  /**
   * links may be web addresses, mail, phone, in-page anchors or site
   * paths; anything else (e.g. script URLs) is not accepted
   */
  _safeHref(value) {
    const v = (value || "").trim();
    if (!v) return "";
    if (/^(https?:|mailto:|tel:)/i.test(v)) return v;
    if (/^[#/?.]/.test(v)) return v;
    if (/^[a-z][a-z0-9+.-]*:/i.test(v)) return "";
    if (/^[^\s/]+\.[^\s]+$/.test(v)) return `https://${v}`;
    return "";
  }
  /**
   * Link turns the bubble into a link field in place; the selected text
   * stays highlighted while the field has focus
   */
  _startLinkEdit(existing) {
    const bubble = this.selectionBubble;
    const base = this.range ? this.range.cloneRange() : null;
    if (!bubble || !base) return;
    const link = existing || this._linkFromRange(base);
    if (link) base.selectNodeContents(link);
    if (base.collapsed) return;
    const from = bubble.offsetWidth;
    this._removeLinkCard(bubble);
    this.__linkEdit = { range: base, link: link };
    this.__promptOpen = true;
    // progressive enhancement: without the Highlight API the link field
    // still works, the text just is not tinted
    /* eslint-disable baseline-js/use-baseline */
    if (globalThis.CSS && CSS.highlights && globalThis.Highlight) {
      CSS.highlights.set("hax-link-pending", new globalThis.Highlight(base));
    }
    /* eslint-enable baseline-js/use-baseline */
    const form = globalThis.document.createElement("form");
    form.className = "hax-link-form";
    form.setAttribute("aria-label", link ? this.t.editLink : this.t.addLink);
    const lead = globalThis.document.createElement("simple-icon-lite");
    lead.setAttribute("icon", "link");
    lead.setAttribute("aria-hidden", "true");
    const input = globalThis.document.createElement("input");
    input.type = "text";
    input.inputMode = "url";
    input.placeholder = this.t.linkPlaceholder;
    input.setAttribute("aria-label", this.t.linkAddress);
    input.value = link ? link.getAttribute("href") || "" : "";
    const apply = this._bubbleButton(
      "icons:check",
      link ? this.t.updateLink : this.t.applyLink,
      () => form.requestSubmit(),
    );
    apply.classList.add("apply");
    apply.disabled = !this._safeHref(input.value);
    const cancel = this._bubbleButton("icons:close", this.t.cancel, () =>
      this._endLinkEdit(true),
    );
    input.addEventListener("input", () => {
      apply.disabled = !this._safeHref(input.value);
      input.removeAttribute("aria-invalid");
    });
    // simple-fields-field fires value-changed for its first value too, so
    // the state is read from it, never toggled
    const newWindow = globalThis.document.createElement("simple-fields-field");
    newWindow.className = "hax-ui-simple-field compact hax-link-target";
    newWindow.setAttribute("type", "checkbox");
    newWindow.setAttribute("data-testid", "hax-text-editor-toolbar-new-window");
    newWindow.label = this.t.linkNewWindow;
    newWindow.value = this._opensNewWindow(link);
    this.__linkEdit.newWindow = newWindow.value;
    newWindow.addEventListener("value-changed", (e) => {
      const edit = this.__linkEdit;
      const checked = !!(e.detail && e.detail.value === true);
      if (!edit || edit.newWindow === checked) return;
      edit.newWindow = checked;
      // the editor leaves focus in the page on a click in its toolbars;
      // Enter and Escape have to reach this form, not the page
      newWindow.focus();
    });
    // the checkbox is in its own shadow root, so Enter does not submit the
    // form by itself
    newWindow.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        form.requestSubmit();
      }
    });
    form.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        this._endLinkEdit(true);
      }
    });
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const href = this._safeHref(input.value);
      if (!href) {
        input.setAttribute("aria-invalid", "true");
        return;
      }
      this._applyLink(href);
    });
    form.append(lead, input, apply, cancel, newWindow);
    bubble.setAttribute("data-mode", "link-edit");
    bubble.appendChild(form);
    this._positionSelectionBubble();
    if (!this._reducedMotion && bubble.animate) {
      bubble.animate(
        [{ width: `${from}px` }, { width: `${bubble.offsetWidth}px` }],
        { duration: 180, easing: "cubic-bezier(0.2, 0, 0, 1)" },
      );
    }
    setTimeout(() => this._focusLinkInput(input), 0);
  }
  /**
   * opened from the keyboard, the bubble may still be fading in, and a
   * field that is not visible yet cannot take or keep focus: what is typed
   * next would replace the selected text. Check for a few frames.
   */
  _focusLinkInput(input, frames = 12) {
    if (!this.__linkEdit || !input.isConnected) return;
    const focused = input.getRootNode().activeElement;
    // the author has already moved on to another control in the form
    if (focused && focused !== input && input.form.contains(focused)) return;
    if (focused !== input) {
      input.focus();
      input.select();
    }
    if (frames > 0) {
      requestAnimationFrame(() => this._focusLinkInput(input, frames - 1));
    }
  }
  get _reducedMotion() {
    return (
      !!globalThis.matchMedia &&
      globalThis.matchMedia("(prefers-reduced-motion: reduce)").matches
    );
  }
  _restoreRange(range) {
    if (!range || !this.target) return;
    if (this.target.focus) this.target.focus({ preventScroll: true });
    const sel = this.getSelection ? this.getSelection() : null;
    if (sel) {
      sel.removeAllRanges();
      sel.addRange(range);
    }
  }
  _applyLink(href) {
    const edit = this.__linkEdit;
    if (!edit) return;
    this._endLinkEdit(false);
    this._restoreRange(edit.range);
    let link = edit.link;
    if (link) {
      link.setAttribute("href", href);
    } else {
      const made = globalThis.document.execCommand("createLink", false, href);
      const sel = this.getSelection ? this.getSelection() : null;
      const r = sel && sel.rangeCount ? sel.getRangeAt(0) : null;
      link = made && r ? this._linkFromRange(r) : null;
      // WebKit cannot put the document selection back inside shadow DOM,
      // so the restore above leaves nothing selected and createLink does
      // nothing; wrap the saved range in the link directly instead
      if (!link) link = this._wrapRangeInLink(edit.range, href);
    }
    if (link) {
      // only when the author changed it: _top, _parent and named targets
      // set in Link options survive an address change
      if (edit.newWindow !== this._opensNewWindow(link)) {
        if (edit.newWindow) link.setAttribute("target", "_blank");
        else link.removeAttribute("target");
      }
      // caret after the link shows its address with Edit and Remove Link
      const after = globalThis.document.createRange();
      after.selectNodeContents(link);
      after.collapse(false);
      this._restoreRange(after);
      if (!this._reducedMotion && link.animate) {
        link.animate(
          [
            { backgroundColor: "var(--hax-ui-landed)" },
            { backgroundColor: "transparent" },
          ],
          { duration: 900, easing: "ease-out" },
        );
      }
    }
  }
  /**
   * wraps a range in <a href> without the selection, for engines where
   * execCommand cannot reach it (WebKit with content in shadow DOM)
   */
  _wrapRangeInLink(range, href) {
    // security: only addresses _safeHref accepts (web, mail, phone, in-page
    // or site paths, never script URLs), with the characters that could end
    // an attribute or start markup percent-encoded, as a parsed URL has them
    const safe = sanitizeURLValue(this._safeHref(href), "");
    if (!range || range.collapsed || !safe) return null;
    const link = globalThis.document.createElement("a");
    link.href = safe.replace(
      /[<>"'`]/g,
      (c) => "%" + c.charCodeAt(0).toString(16).toUpperCase(),
    );
    try {
      range.surroundContents(link);
    } catch {
      // the range crosses element edges: move its contents into the link
      link.appendChild(range.extractContents());
      range.insertNode(link);
    }
    if (link.parentNode) link.parentNode.normalize();
    return link;
  }
  _endLinkEdit(restore) {
    const edit = this.__linkEdit;
    this.__linkEdit = null;
    this.__promptOpen = false;
    // progressive enhancement: without the Highlight API the link field
    // still works, the text just is not tinted
    /* eslint-disable baseline-js/use-baseline */
    if (globalThis.CSS && CSS.highlights) {
      CSS.highlights.delete("hax-link-pending");
    }
    /* eslint-enable baseline-js/use-baseline */
    const bubble = this.selectionBubble;
    if (bubble) {
      const form = bubble.querySelector(".hax-link-form");
      if (form) form.remove();
      if (bubble.getAttribute("data-mode") === "link-edit") {
        bubble.removeAttribute("data-mode");
      }
    }
    if (restore && edit) {
      this._restoreRange(edit.range);
      this._positionSelectionBubble();
    }
  }
  /**
   * Ctrl / Cmd + K edits the link in place in the bubble layout
   */
  _handleShortcutKeys(e, key) {
    if (
      this.usesBubble &&
      e &&
      (e.ctrlKey || e.metaKey) &&
      !e.shiftKey &&
      !e.altKey &&
      (e.key === "k" || e.key === "K")
    ) {
      e.preventDefault();
      this._startLinkEdit();
      return;
    }
    return super._handleShortcutKeys(e, key);
  }
}
globalThis.customElements.define(
  "hax-text-editor-toolbar",
  HaxTextEditorToolbar,
);
export { HaxTextEditorToolbar };
