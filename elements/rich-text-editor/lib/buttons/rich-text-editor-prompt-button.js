/**
 * Copyright 2019 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { LitElement } from "lit";
import { RichTextEditorButtonBehaviors } from "./rich-text-editor-button.js";
import { isWebKit } from "@haxtheweb/utils/lib/browser.js";
import { sanitizeHTMLString } from "@haxtheweb/utils/lib/sanitize.js";
import { sanitizeURLValue } from "@haxtheweb/utils/lib/url.js";
import "@haxtheweb/rich-text-editor/lib/singletons/rich-text-editor-prompt.js";

/**
 * RichTextEditorPromptButtonBehaviors
 *
 * @customElement
 * @class
 * @lit-html
 * @lit-element
 * @extends RichTextEditorButtonBehaviors
 */
const RichTextEditorPromptButtonBehaviors = function (SuperClass) {
  return class extends RichTextEditorButtonBehaviors(SuperClass) {
    /**
     * Store tag name to make it easier to obtain directly.
     */
    static get tag() {
      return "rich-text-editor-prompt-button";
    }

    // render function for template
    render() {
      return super.render();
    }

    // properties available to custom element for data binding
    static get properties() {
      return {
        ...super.properties,
        /**
         * fields for prompt popover.
         */
        fields: {
          type: Array,
        },
        /**
         * is element a custom inline widget element?
         */
        id: {
          name: "id",
          type: String,
          reflect: true,
          attribute: "id",
        },
        /**
         * prefilled value of prompt
         */
        value: {
          type: Object,
        },
        /**
         * contents node inside selected range
         */
        __wrap: {
          name: "__wrap",
          type: Object,
        },
        /**
         * contents node inside selected range
         */
        __oldValue: {
          name: "__oldValue",
          type: Object,
        },
      };
    }
    constructor() {
      super();
      this.editableSelection = false;
      this.fields = [
        {
          property: "innerHTML",
          title: "Text",
          inputMethod: "textfield",
          description: "Text currently selected",
          disabled: true,
          required: true,
        },
      ];
      this.tagsList = "span";
      this.value = { innerHTML: undefined };
    }

    firstUpdated(changedProperties) {
      super.firstUpdated(changedProperties);
    }

    /**
     * determines which command based on values passed from prompt
     * (can be overriden for custom prompt  commands)
     *
     * @readonly
     */
    get promptCommand() {
      // NOTE (issue #3077, bug 32): this condition is deliberately the
      // inverse of operationCommand. It is only consulted from
      // updateSelection(), which runs after confirm() has re-derived
      // toggled from the CONFIRMED value. For the link button (the only
      // prompt button that sets toggledCommand) that means: value has an
      // href (toggled) -> createLink, href cleared (not toggled) -> unlink.
      return this.toggledCommand && !this.toggled
        ? this.toggledCommand
        : this.command;
    }

    /**
     * determines commandVal based on values passed from prompt
     * (can be overriden for custom prompt command values)
     */
    get promptCommandVal() {
      return this.commandVal;
    }
    /**
     * determines if prompt also sets innerHTML of range
     * (can be overriden for custom prompts)
     */
    get setsInnerHTML() {
      let innerHTML = (this.fields || []).filter(
        (field) => field.property === "innerHTML",
      );
      return innerHTML && innerHTML.length > 0;
    }

    get targetedNode() {
      let firstMatch = this.__highlight.querySelectorAll(this.tagsList);
      return firstMatch.length === 1 ? firstMatch[0] : this.__highlight;
    }
    /**
     * override this custom function to perform a
     * custom operation when an element that matches the tags list is clicked
     *
     * @param {event} e click event
     */
    tagClickCallback(e = {}) {
      if (e.detail) this.open(e.detail);
    }

    /**
     * closes without updates
     */
    cancel() {
      this.close();
    }
    /**
     * closes prompt
     * @event rich-text-editor-prompt-close
     *
     */
    close() {
      this.__highlight.unwrap(this.range);
      if (this.range) this.range.collapse();
      this.dispatchEvent(
        new CustomEvent("rich-text-editor-prompt-close", {
          bubbles: true,
          cancelable: true,
          composed: true,
          detail: this,
        }),
      );
    }

    /**
     * updates insertion based on fields
     * @event rich-text-editor-prompt-confirm
     */
    confirm(val) {
      this.value = val;
      this.dispatchEvent(
        new CustomEvent("rich-text-editor-prompt-confirm", {
          bubbles: true,
          cancelable: true,
          composed: true,
          detail: this,
        }),
      );
      //this.update();
      this.setToggled();
      this.updateSelection();
      this.close();
    }

    /**
     * gets a field value (and trims it if it's a string)
     *
     * @param {string} prop field name
     * @returns {*}
     * @memberof RichTextEditorPrompt
     */
    getPropValue(prop) {
      let val = this.value ? { ...this.value } : false,
        rawVal =
          !val || !val[prop]
            ? false
            : val[prop].trim
              ? val[prop].trim()
              : val[prop];

      return rawVal && rawVal !== "" ? rawVal : false;
    }

    /**
     * gets value for prompt based on current selection
     * (can be overriden for custom prompt field values)
     */
    getValue() {
      return { innerHTML: this.targetedNode.innerHTML || "" };
    }

    /**
     * Handles selecting text and opening prompt
     * @param {object} node optional node to select instead of range
     * @event rich-text-editor-prompt-open
     */
    open(node) {
      this.highlightNode(node);
      this.value = this.getValue();
      this.dispatchEvent(
        new CustomEvent("rich-text-editor-prompt-open", {
          bubbles: true,
          cancelable: true,
          composed: true,
          detail: this,
        }),
      );
    }
    /**
     * sets inner HTML of selection
     *
     * @param {string} html
     */
    setInnerHTML(html) {
      // only assign real html: getPropValue returns literal false when
      // the value lacks the innerHTML property, and assigning it wrote
      // the string "false" into the targeted node (issue #3077, bug 30)
      // prompt text is author input that ends up in saved content, so
      // strip handlers / unsafe URLs before it reaches the DOM
      if (this.setsInnerHTML && !!html)
        this.targetedNode.innerHTML = sanitizeHTMLString(html);
    }
    /**
     * updates toggled based on values passed from prompt
     * (can be overriden for custom toggled state)
     */
    setToggled() {
      // track value presence like the image button sibling instead of
      // inverting it (issue #3077, bug 30)
      this.toggled = !!this.value;
    }
    /**
     * updates selection based on values passed from prompt
     */
    updateSelection() {
      let command = this.promptCommand,
        commandVal = this.promptCommandVal;
      this.setInnerHTML(this.getPropValue("innerHTML"));
      // WebKit: execCommand fails in shadow DOM because the native
      // selection can't be restored. Use direct DOM manipulation
      // inside the highlight for link creation/removal and underline.
      if (isWebKit() && !this.__highlight.hidden) {
        // reject javascript:/data:/vbscript: link targets
        if (command === "createLink" && commandVal) {
          let safeLink = sanitizeURLValue(commandVal, "");
          if (safeLink) {
            let a = globalThis.document.createElement("a");
            a.href = safeLink;
            while (this.__highlight.firstChild) {
              a.appendChild(this.__highlight.firstChild);
            }
            this.__highlight.appendChild(a);
          }
          return;
        } else if (command === "unlink") {
          let link = this.__highlight.querySelector("a");
          if (link) {
            while (link.firstChild) {
              link.parentNode.insertBefore(link.firstChild, link);
            }
            link.remove();
          }
          return;
        } else if (command === "underline") {
          let existing = this.__highlight.querySelector("u");
          if (existing) {
            // Already underlined — unwrap <u>
            while (existing.firstChild) {
              existing.parentNode.insertBefore(existing.firstChild, existing);
            }
            existing.remove();
          } else {
            // Wrap content in <u>
            let u = globalThis.document.createElement("u");
            while (this.__highlight.firstChild) {
              u.appendChild(this.__highlight.firstChild);
            }
            this.__highlight.appendChild(u);
          }
          return;
        }
      }
      if (this.targetedNode === this.__highlight) {
        this.selectNodeContents(this.targetedNode);
      } else {
        this.selectNode(this.targetedNode);
      }
      this._handleCommand(command, commandVal, this.range, this.value);
    }

    /**
     * Handles button tap
     * @param {event} e button tap event
     */
    _handleClick(e) {
      e.preventDefault();
      // WebKit shadow DOM: restore the composed range saved on mouseup
      // since this.range may be collapsed from the document-level selection
      if (this.__toolbar && this.__toolbar.__webkitSavedRange) {
        this.range = this.__toolbar.__webkitSavedRange;
      }
      this.open();
    }

    /**
     * Handles range change
     * @param {event} e button tap event
     */
    _rangeChanged(_newVal, _oldVal) {
      this.value = this.getValue();
      this.setToggled();
    }
  };
};
/**
 * `rich-text-editor-prompt-button`
 * prompts for more information for rich text editor
 * (custom buttons can extend RichTextEditorPromptButtonBehaviors)
 *
 * @extends RichTextEditorPromptButtonBehaviors
 * @extends LitElement
 * @customElement
 * @lit-html
 * @lit-element
 * @element rich-text-editor-prompt-button
 * @demo ./demo/buttons.html
 */
class RichTextEditorPromptButton extends RichTextEditorPromptButtonBehaviors(
  LitElement,
) {}
globalThis.customElements.define(
  RichTextEditorPromptButton.tag,
  RichTextEditorPromptButton,
);
export { RichTextEditorPromptButton, RichTextEditorPromptButtonBehaviors };
