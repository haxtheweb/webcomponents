/**
 * Copyright 2020 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { LitElement, html, css, nothing } from "lit";
import { SimpleFieldsContainerBehaviors } from "./simple-fields-container.js";
import { SimpleFieldsRowStyles } from "./simple-fields-ui.js";
import "@haxtheweb/simple-icon/lib/simple-icon-lite.js";
import "@haxtheweb/simple-icon/lib/simple-icons.js";
import "@haxtheweb/simple-icon/simple-icon.js";

/**
 * @class SimpleFieldsFieldBehaviors
 */
const SimpleFieldsFieldBehaviors = function (SuperClass) {
  return class extends SimpleFieldsContainerBehaviors(SuperClass) {
    static get tag() {
      return "simple-fields-field";
    }
    static get styles() {
      return [
        super.styles,
        ...SimpleFieldsRowStyles,
        css`
          fieldset {
            margin: 0;
            padding: 0;
            border: none;
            background-color: transparent;
          }
          optgroup,
          option {
            border-radius: 0;
            background-color: var(
              --simple-fields-select-option-background-color,
              light-dark(
                var(--ddd-theme-default-white, #ffffff),
                var(--ddd-theme-default-coalyGray, #262626)
              )
            );
            color: light-dark(
              var(
                --simple-fields-color,
                var(--ddd-theme-default-coalyGray, #262626)
              ),
              var(
                --simple-fields-color,
                var(--ddd-theme-default-limestoneLight, #e4e5e7)
              )
            );
          }
          optgroup {
            opacity: var(--ddd-opacity-80, 0.8);
          }
          option[selected] {
            background-color: var(
              --simple-fields-select-option-selected-background-color,
              light-dark(rgba(0, 0, 0, 0.1), rgba(255, 255, 255, 0.2))
            );
          }
          legend {
            padding-inline-start: unset;
            padding-inline-end: unset;
          }
          #field-main-inner {
            position: relative;
          }
          #options {
            display: var(--simple-fields-radio-option-display, block);
            flex-wrap: var(--simple-fields-radio-option-flex-wrap, wrap);
          }
          fieldset.block-options #options {
            display: block;
          }
          .option {
            flex-direction: row;
            display: flex;
            flex-wrap: wrap;
            align-items: stretch;
            justify-content: space-between;
            margin-block: 0;
            margin-inline: 0 var(--simple-fields-margin-small, 8px);
            width: 100%;
          }
          fieldset.block-options .option {
            flex-direction: row-reverse;
            justify-content: flex-end;
          }
          .option:last-of-type {
            margin: 0;
          }
          .option:focus-within label {
            color: var(--simple-fields-accent-color, #003f7d);
            transition: color ease-in-out;
          }
          :host(
              [type="radio"][id="settings.configure.ddd-styles.ddd-card.data-accent"]
            )
            #options,
          :host(
              [type="radio"][id="settings.configure.ddd-styles.ddd-card.data-primary"]
            )
            #options {
            display: flex;
            flex-wrap: balance;
          }
          :host(
              [type="radio"][id="settings.configure.ddd-styles.ddd-card.data-accent"]
            )
            .option,
          :host(
              [type="radio"][id="settings.configure.ddd-styles.ddd-card.data-primary"]
            )
            .option {
            width: fit-content;
            margin: 0;
            padding: 4px;
            justify-content: center;
            display: flex;
            flex-direction: column;
          }
          :host(
              [type="radio"][id="settings.configure.ddd-styles.ddd-card.data-accent"]
            )
            .option
            label,
          :host(
              [type="radio"][id="settings.configure.ddd-styles.ddd-card.data-primary"]
            )
            .option
            label {
            margin: 0;
          }
          :host(
              [type="radio"][id="settings.configure.ddd-styles.ddd-card.data-accent"]
            )
            .option
            label
            d-d-d-sample,
          :host(
              [type="radio"][id="settings.configure.ddd-styles.ddd-card.data-primary"]
            )
            .option
            label
            d-d-d-sample {
            padding: 0;
          }

          /* Ubuntu-style settings row layout for multi-checkbox and radio
             groups (issue #2996): each option row gets label-left /
             control-right, vertically centered, with its own hover/focus
             affordance. Radio and checkbox share the fieldsetTemplate /
             .option path, so the treatment is identical. */
          :host([type="checkbox"]) .option,
          :host([type="radio"]) .option {
            align-items: center;
            border-radius: var(--simple-fields-border-radius, 4px);
            transition: background-color var(--ddd-duration-normal, 0.3s)
              ease-in-out;
          }
          :host([type="checkbox"]) .option label,
          :host([type="radio"]) .option label {
            flex: 1 1 auto;
            width: auto;
            text-align: start;
          }
          :host([type="checkbox"]) .option:hover,
          :host([type="radio"]) .option:hover {
            background-color: var(
              --simple-fields-row-hover-background-color,
              light-dark(rgba(0, 0, 0, 0.08), rgba(255, 255, 255, 0.12))
            );
          }
          :host([type="checkbox"]) .option:focus-within,
          :host([type="radio"]) .option:focus-within {
            outline: var(--simple-fields-row-focus-outline-width, 1px) solid
              var(
                --simple-fields-row-focus-outline-color,
                var(
                  --simple-fields-accent-color,
                  light-dark(
                    var(--ddd-theme-default-link, #005fa9),
                    var(--ddd-theme-default-linkLight, #cce9ff)
                  )
                )
              );
            outline-offset: -1px;
            transition: outline-color var(--ddd-duration-normal, 0.3s)
              ease-in-out;
          }
          :host([type]) fieldset .border-bottom {
            display: block;
          }
          .box-input {
            width: calc(100% - 4px);
            padding: 2px;
          }
          .box-input:focus {
            outline: none;
          }
          .field-main.inline {
            align-items: center;
          }
          /* Ubuntu-style settings row layout (issue #2996): label+description
             sit to the left, control is right-aligned and vertically
             centered. Applied per-type as each phase converts it.
             Self-contained as a flex row so non-inline types (e.g. select,
             bounded number) do not depend on .field-main.inline for
             display:flex. */
          .field-main.row-layout {
            display: flex;
            align-items: center;
            justify-content: space-between;
          }
          .field-main.row-layout #field-main-inner {
            display: flex;
            align-items: center;
            flex: 0 1 auto;
            min-width: 0;
          }
          /* the wrapper around an input shrinks with the row, so a narrow
             screen never pushes the value past the field's edge */
          .field-main.row-layout .input-option {
            min-width: 0;
          }
          input {
            background-color: var(
              --simple-fields-background-color,
              transparent
            );
            color: light-dark(
              var(
                --simple-fields-color,
                var(--ddd-theme-default-coalyGray, #262626)
              ),
              var(
                --simple-fields-color,
                var(--ddd-theme-default-limestoneLight, #e4e5e7)
              )
            );
          }
          input[type="text"] {
            padding: 0;
          }
          textarea {
            margin: 0;
            transition: height var(--ddd-duration-slow, 0.6s) ease-in-out;
            box-sizing: border-box;
            vertical-align: bottom;
            background-color: var(
              --simple-fields-background-color,
              transparent
            );
            color: light-dark(
              var(
                --simple-fields-color,
                var(--ddd-theme-default-coalyGray, #262626)
              ),
              var(
                --simple-fields-color,
                var(--ddd-theme-default-limestoneLight, #e4e5e7)
              )
            );
          }
          input::placeholder,
          textarea::placeholder {
            font-weight: var(
              --simple-fields-placeholder-font-weight,
              var(--ddd-font-weight-light, 300)
            );
            font-style: var(--simple-fields-placeholder-font-style, italic);
            opacity: var(--simple-fields-placeholder-opacity, 0.65);
            color: var(
              --simple-fields-placeholder-color,
              var(--ddd-theme-default-limestoneGray, #a2aaad)
            );
            transition: var(
              --simple-fields-placeholder-transition,
              opacity 0.2s ease-in-out,
              color 0.2s ease-in-out
            );
            font-size: var(--simple-fields-placeholder-font-size, inherit);
            letter-spacing: var(--ddd-ls-16-sm, 0.08px);
          }
          /* Enhanced visual state when input has focus but no value */
          input:focus::placeholder,
          textarea:focus::placeholder {
            opacity: var(--simple-fields-placeholder-focus-opacity, 0.8);
            color: var(
              --simple-fields-placeholder-focus-color,
              var(--simple-fields-accent-color, var(--ddd-primary-1, #1e407c))
            );
          }
          /* Better contrast when field has value vs placeholder */
          input:not(:placeholder-shown),
          textarea:not(:placeholder-shown) {
            font-weight: var(
              --simple-fields-font-weight,
              var(--ddd-font-weight-regular, 400)
            );
            font-style: normal;
            color: light-dark(
              var(
                --simple-fields-color,
                var(--ddd-theme-default-coalyGray, #262626)
              ),
              var(
                --simple-fields-color,
                var(--ddd-theme-default-limestoneLight, #e4e5e7)
              )
            );
          }
          select.field {
            width: calc(100% - 26px);
            padding-inline-end: 26px;
            background-color: var(
              --simple-fields-input-background-color,
              transparent
            );
            appearance: none;
            cursor: pointer;
            color-scheme: inherit;
            color: light-dark(
              var(
                --simple-fields-color,
                var(--ddd-theme-default-coalyGray, #262626)
              ),
              var(
                --simple-fields-color,
                var(--ddd-theme-default-limestoneLight, #e4e5e7)
              )
            );
          }
          :host([type="select"]) {
            cursor: pointer;
          }
          :host([type="select"]) simple-icon-lite {
            position: absolute;
            pointer-events: none;
            inset-inline-end: 0px;
          }
          select:focus,
          select:focus-within {
            outline: none;
          }
          /* Ubuntu-style settings row layout for single select (issue #2996):
             the select sizes to its selected value and sits right-aligned,
             with the chevron immediately adjacent so it aligns with where
             the native dropdown opens. Long values truncate to an ellipsis
             at the consistent max width. Multiple selects keep the legacy
             full-width list-box treatment (absolute chevron, full width). */
          .field-main.row-layout select.field {
            width: auto;
            max-width: var(--simple-fields-select-max-width, 140px);
            min-width: 0;
            flex: 0 1 auto;
            overflow: hidden;
            text-overflow: ellipsis;
            white-space: nowrap;
            border-radius: var(--simple-fields-border-radius, 4px);
            padding-block: 0;
            padding-inline: 4px 24px;
            caret-color: var(
              --simple-fields-accent-color,
              light-dark(
                var(--ddd-theme-default-link, #005fa9),
                var(--ddd-theme-default-linkLight, #cce9ff)
              )
            );
            line-height: 1.5;
          }
          :host([type="select"]) .field-main.row-layout simple-icon-lite {
            position: static;
            flex: 0 0 auto;
            margin-inline-start: -24px;
            pointer-events: none;
          }
          /* Bounded number fields (min/max/step) behave like a select-style
             stepper (issue #2996): compact, right-aligned value. Plain number
             fields without bounds stay full-width (Phase 5). */
          .field-main.row-layout input[type="number"] {
            width: auto;
            max-width: var(--simple-fields-number-max-width, 12ch);
            min-width: var(--simple-fields-min-width, 0);
            flex: 0 1 auto;
            text-align: end;
          }
          /* Raw color fields (issue #2996, Phase 4): the native color input
             renders as a small square swatch pinned right. */
          .field-main.row-layout input[type="color"] {
            width: auto;
            flex: 0 0 auto;
            height: var(--simple-fields-color-swatch-size, 20px);
            min-width: var(--simple-fields-min-width, 0);
            padding: 0;
          }
          /* Phase 5: single-line text entry fields (issue #2996). The control
             fills the right side of the row instead of being compact like
             select, number, or color, so the inner container grows and the
             input fills it. The focus underline (.border-bottom) stays as
             the primary focus affordance. Textarea is excluded (it keeps the
             legacy full-width treatment). */
          :host([type="text"]) .field-main.row-layout #field-main-inner,
          :host([type="number"]) .field-main.row-layout #field-main-inner,
          :host([type="password"]) .field-main.row-layout #field-main-inner,
          :host([type="email"]) .field-main.row-layout #field-main-inner,
          :host([type="tel"]) .field-main.row-layout #field-main-inner,
          :host([type="url"]) .field-main.row-layout #field-main-inner,
          :host([type="search"]) .field-main.row-layout #field-main-inner {
            flex: initial;
          }
          .field-main.row-layout input[type="number"],
          .field-main.row-layout input[type="text"],
          .field-main.row-layout input[type="password"],
          .field-main.row-layout input[type="email"],
          .field-main.row-layout input[type="tel"],
          .field-main.row-layout input[type="url"],
          .field-main.row-layout input[type="search"] {
            box-sizing: border-box;
            width: 100%;
            border-radius: var(--simple-fields-border-radius, 4px);
            min-width: var(--simple-fields-min-width, 0);
            flex: 1 1 auto;
            max-width: var(--simple-fields-input-max-width, 140px);
            padding: 0 4px;
            caret-color: var(
              --simple-fields-accent-color,
              light-dark(
                var(--ddd-theme-default-link, #005fa9),
                var(--ddd-theme-default-linkLight, #cce9ff)
              )
            );
            line-height: 1.5;
          }
          .field-main.row-layout input[type="number"] {
            width: stretch;
          }
          .field-main.row-layout select:focus,
          .field-main.row-layout input:focus {
            outline: var(--simple-fields-row-focus-outline-width, 1px) solid
              var(
                --simple-fields-row-focus-outline-color,
                var(
                  --simple-fields-accent-color,
                  light-dark(
                    var(--ddd-theme-default-link, #005fa9),
                    var(--ddd-theme-default-linkLight, #cce9ff)
                  )
                )
              );
            outline-offset: -1px;
            transition: outline-color var(--ddd-duration-normal, 0.3s)
              ease-in-out;
          }
          /* Styles the option that is currently selected inside the open list */
          select option:checked,
          select option:hover,
          select option:focus {
            color: light-dark(white, black) !important;
            background-color: var(
              --simple-fields-row-focus-outline-color,
              var(
                --simple-fields-accent-color,
                light-dark(
                  var(--ddd-theme-default-link, #005fa9),
                  var(--ddd-theme-default-linkLight, #cce9ff)
                )
              )
            ) !important;
          }
          :host([type="checkbox"]) span,
          :host([type="radio"]) span {
            position: relative;
            flex: 0 0 auto;
            display: flex;
          }
          /* a label-prefix (e.g. an image answer in multiple-choice) is
             taller than the label text; keep the text centered beside it */
          :host([type="checkbox"]) .label-text > span,
          :host([type="radio"]) .label-text > span {
            align-items: center;
          }
          :host([type="checkbox"]) fieldset.block-options span,
          :host([type="radio"]) fieldset.block-options span {
            flex: 0 0 auto;
          }
          :host([hovered][type="checkbox"]) .field-main-single,
          :host([hovered][type="radio"]) .field-main-single,
          .field-main-multi .option:hover {
            cursor: pointer;
            color: var(--simple-fields-accent-color, #003f7d);
          }
          :host([type="checkbox"]) span:focus-within,
          :host([type="radio"]) span:focus-within {
            color: var(--simple-fields-accent-color, #003f7d);
          }
          :host([type="checkbox"]) label.checkbox-label {
            flex: 1 1 auto;
            width: auto;
          }
          :host([type="radio"]) label.radio-label {
            flex: 1 1 auto;
            width: auto;
          }
          :host([type="checkbox"]),
          :host([type="radio"]) {
            min-height: 24px;
            padding: var(--simple-fields-margin-small, 8px);
            margin-bottom: 4px;
          }
          :host([type="checkbox"]) .option,
          :host([type="radio"]) .option {
            width: calc(100% - 8px);
            padding: 2px 4px;
          }
          :host([type="checkbox"]) input,
          :host([type="radio"]) input,
          .field-main.inline input[type="checkbox"].field,
          .field-main.inline input[type="radio"].field {
            z-index: -1;
            opacity: 0;
            min-width: 0;
            width: 0;
            margin: 0;
            flex: 0 1 0px;
          }
          :host([type="checkbox"]) simple-icon-lite,
          :host([type="radio"]) simple-icon-lite {
            flex: 0 0 auto;
          }
          :host([type="checkbox"]) simple-icon-lite:hover,
          :host([type="radio"]) simple-icon-lite:hover,
          :host([type="checkbox"]) span:focus-within simple-icon-lite,
          :host([type="radio"]) span:focus-within simple-icon-lite {
            color: var(--simple-fields-accent-color, #003f7d);
          }

          input[type="range"] {
            width: 100%;
            height: calc(
              var(--simple-fields-font-size, 16px) +
                var(--simple-fields-line-height, 22px)
            );
            padding: 0;
            margin: 0;
            box-sizing: border-box;
            -webkit-appearance: none;
          }
          input[type="range"]:focus {
            outline: none;
          }
          input[type="range"]::-webkit-slider-runnable-track {
            width: 100%;
            height: 16px;
            cursor: pointer;
            background: var(--simple-fields-border-color-light, #ccc);
            border-radius: 8px;
            transition: all 0.5ms ease-in-out;
          }
          :host([error]) input[type="range"]::-webkit-slider-runnable-track {
            background: var(--simple-fields-faded-error-color, #ffc0c0);
            transition: all 0.5ms ease-in-out;
          }
          input[type="range"]::-webkit-slider-thumb {
            height: 20px;
            width: 20px;
            border-radius: 50%;
            background-color: var(
              --simple-fields-background-color,
              transparent
            );
            box-shadow: 0 1px 5px 0 rgba(0, 0, 0, 0.6);
            cursor: pointer;
            -webkit-appearance: none;
            margin-top: -2px;
            transition: all 0.5ms ease-in-out;
          }
          input[type="range"][readonly]::-webkit-slider-thumb,
          input[type="range"][disabled]::-webkit-slider-thumb {
            cursor: not-allowed;
          }
          input[type="range"]:focus::-webkit-slider-thumb {
            background: var(
              --simple-fields-accent-color,
              light-dark(
                var(--ddd-theme-default-link, #005fa9),
                var(--ddd-theme-default-linkLight, #cce9ff)
              )
            );
            transition: all 0.5ms ease-in-out;
          }
          :host([error]) input[type="range"]::-webkit-slider-thumb {
            background: var(--simple-fields-error-color, #b40000);
            transition: all 0.5ms ease-in-out;
          }
          input[type="range"][readonly]::-webkit-slider-thumb,
          input[type="range"][disabled]::-webkit-slider-thumb {
            background: var(--simple-fields-border-color, #999);
            cursor: not-allowed;
            box-shadow: none;
            transition: all 0.5ms ease-in-out;
          }
          input[type="range"]::-moz-range-track {
            width: 100%;
            height: 16px;
            cursor: pointer;
            background: var(--simple-fields-border-color-light, #ccc);
            border-radius: 8px;
            transition: all 0.5ms ease-in-out;
          }
          input[type="range"][readonly]::-moz-range-track,
          input[type="range"][disabled]::-moz-range-track {
            cursor: not-allowed;
          }
          :host([error]) input[type="range"]::-moz-range-track {
            background: var(--simple-fields-faded-error-color, #ffc0c0);
            transition: all 0.5ms ease-in-out;
          }
          input[type="range"]::-moz-range-thumb {
            height: 20px;
            width: 20px;
            border-radius: 50%;
            background: var(--simple-fields-background-color, transparent);
            box-shadow: 0 1px 5px 0 rgba(0, 0, 0, 0.6);
            cursor: pointer;
            transition: all 0.5ms ease-in-out;
          }
          input[type="range"]:focus::-moz-range-thumb {
            background: var(
              --simple-fields-accent-color,
              light-dark(
                var(--ddd-theme-default-link, #005fa9),
                var(--ddd-theme-default-linkLight, #cce9ff)
              )
            );
            transition: all 0.5ms ease-in-out;
          }
          :host([error]) input[type="range"]::-moz-range-thumb {
            background: var(--simple-fields-error-color, #b40000);
            transition: all 0.5ms ease-in-out;
          }
          input[type="range"][readonly]::-moz-range-thumb,
          input[type="range"][disabled]::-moz-range-thumb {
            background: var(--simple-fields-border-color, #999);
            cursor: not-allowed;
            box-shadow: none;
            transition: all 0.5ms ease-in-out;
          }
          input[type="range"]::-ms-track {
            width: 100%;
            height: 16px;
            cursor: pointer;
            background: transparent;
            border-color: transparent;
            color: transparent;
            transition: all 0.5ms ease-in-out;
          }
          input[type="range"][readonly]::-ms-track,
          input[type="range"][disabled]::-ms-track {
            cursor: not-allowed;
          }
          :host([error]) input[type="range"]::-ms-track {
            background: var(--simple-fields-faded-error-color, #ffc0c0);
            transition: all 0.5ms ease-in-out;
          }
          input[type="range"]::-ms-fill-lower {
            background: var(--simple-fields-border-color-light, #ccc);
            border-radius: 8px;
          }
          input[type="range"]::-ms-fill-upper {
            background: var(--simple-fields-border-color-light, #ccc);
            border-radius: 8px;
          }
          input[type="range"]::-ms-thumb {
            height: 20px;
            width: 20px;
            border-radius: 50%;
            background: var(--simple-fields-background-color, transparent);
            box-shadow: 0 1px 5px 0 rgba(0, 0, 0, 0.6);
            cursor: pointer;
          }
          input[type="range"][readonly]::-ms-thumb,
          input[type="range"][disabled]::-ms-thumb {
            cursor: not-allowed;
          }
          input[type="range"]:focus::-ms-thumb {
            background: var(
              --simple-fields-accent-color,
              light-dark(
                var(--ddd-theme-default-link, #005fa9),
                var(--ddd-theme-default-linkLight, #cce9ff)
              )
            );
          }
          :host([error]) input[type="range"]::-ms-thumb {
            background: var(--simple-fields-error-color, #b40000);
            transition: all 0.5ms ease-in-out;
          }
          input[type="range"][redonly]::-ms-thumb,
          input[type="range"][disabled]::-ms-thumb {
            background: var(--simple-fields-border-color, #999);
            cursor: not-allowed;
            box-shadow: none;
            transition: all 0.5ms ease-in-out;
          }
          input[type="range"]:focus::-ms-fill-lower {
            background: var(--simple-fields-border-color-light, #ccc);
          }
          input[type="range"]:focus::-ms-fill-upper {
            background: var(--simple-fields-border-color-light, #ccc);
          }

          /* nothing moves with prefers-reduced-motion */
          @media (prefers-reduced-motion: reduce) {
            :host,
            *,
            *::before,
            *::after {
              animation-duration: 0.01ms !important;
              animation-iteration-count: 1 !important;
              transition-duration: 0.01ms !important;
              transition-delay: 0ms !important;
            }
          }
        `,
      ];
    }
    render() {
      return !this.hasFieldset ? super.render() : this.fieldsetTemplate;
    }

    static get properties() {
      return {
        ...super.properties,
        /**
         * hover state pegged to attribute
         */
        hovered: {
          type: Boolean,
          reflect: true,
        },
        /**
         * Hint for expected file type in file upload controls
         */
        accept: {
          type: String,
        },
        /**
         * Hint for form autofill feature
         */
        autocomplete: {
          type: String,
        },
        /**
         * Automatically focus on field when the page is loaded
         */
        autofocus: {
          type: Boolean,
        },
        /**
         * if element is a a list of radio or checkbox options,
         * will to display each item as a block instead of inline
         */
        blockOptions: {
          type: Boolean,
          attribute: "block-options",
        },
        /**
         * Media capture input method in file upload controls
         */
        capture: {
          type: String,
        },
        /**
         * a counter text and textareas: "character", "word" or unset for none
         */
        counter: {
          type: String,
        },
        /**
         * Name of form field to use for sending the element's directionality in form submission
         */
        dirname: {
          type: String,
        },
        /**
         * array of options [{value: "key", text: "Text"}] for select, radio options, and checkboxes,
         * so that they can appear in a prescribed order,
         * eg. [{value: "b", text: "Option B"}, {value: "a", text: "Option A"}, {value: "c", text: "Option C"}]
         */
        itemsList: {
          type: Array,
          attribute: "items-list",
        },
        /**
         * Value of the id attribute of the `<datalist>` of autocomplete options
         */
        list: {
          type: String,
        },
        /**
         * Maximum value for numeric field types
         */
        max: {
          type: Number,
        },
        /**
         * Maximum length (number of characters) of `value`
         */
        maxlength: {
          type: Number,
        },
        /**
         * Minimum value for numeric field types
         */
        min: {
          type: Number,
        },
        /**
         * Minimum length (number of characters) of `value`
         */
        minlength: {
          type: Number,
        },
        /**
         * Whether to allow multiple values
         */
        multiple: {
          type: Boolean,
        },
        /**
         * options {value: "Text"}  for select, radio options, and checkboxes,
         * which are sorted by key,
         * eg. {a: "Option A", b: "Option B", c: "Option C"}
         */
        options: {
          type: Object,
        },
        /**
         * Content to be appear in the form control when the form control is empty
         */
        placeholder: {
          type: String,
        },
        /**
         * Size of the control
         */
        size: {
          type: Number,
        },
        /*
         * Whether input subject to spell checking by browser/OS as "true", "default", or "false"
         */
        spellcheck: {
          type: String,
        },
        /**
         * Incremental values that are valid
         */
        step: {
          type: Number,
        },
        /**
         * Current value of the form control. Submitted with the form as part of a name/value pair.
         */
        value: {
          reflect: true,
        },
        /*
         * text wrapping for textarea,
         * "hard": automatically inserts line breaks (CR+LF)
         * "soft": all line breaks as CR+LF pair
         * "off" : no wrapping / <textarea> becomes horizontally scrollable
         */
        wrap: {
          type: Boolean,
        },
      };
    }
    constructor() {
      super();
      this.autocomplete = "off";
      this.autofocus = false;
      this.multiple = false;
      this.readonly = false;
      this.spellcheck = false;
      this.itemsList = [];
      this.options = {};
      this.hovered = false;
      this.wrap = false;
    }
    willUpdate(changedProperties) {
      if (super.willUpdate) super.willUpdate(changedProperties);
      // Ensure a unique id exists before render so label[for], name, and the
      // input id all match on the first paint. Generating it in updated()
      // scheduled a redundant second update (and flashed empty ids).
      if (!this.id) {
        this.id = this._generateUUID();
      }
      // Normalize the field type before render so the correct element
      // (input/select/textarea/fieldset) is stamped immediately. Running
      // this normalization inside _updateField() during updated() caused a
      // change-in-update when the type was corrected.
      this.type = this._getValidType(this.type);
    }
    firstUpdated(changedProperties) {
      if (super.firstUpdated) super.firstUpdated(changedProperties);
      // normalize state for interaction with checkbox / radio buttons
      if (["checkbox", "radio"].includes(this.type)) {
        this.addEventListener("click", this._selectionShortCut.bind(this));
        this.addEventListener("mousedown", this._hoverState.bind(this));
        this.addEventListener("mouseover", this._hoverState.bind(this));
        this.addEventListener("focusin", this._hoverState.bind(this));
        this.addEventListener("focusout", this._hoverStateOff.bind(this));
        this.addEventListener("mouseout", this._hoverStateOff.bind(this));
      }
      // radio groups: arrow keys move focus between options without
      // selecting (overriding native radio behavior), and Enter/Space
      // selects — or deselects if already selected — so a value is never
      // forced by navigation alone (issue #2996, Phase 3 feedback)
      if (this.type === "radio") {
        this.addEventListener("keydown", this._radioKeydown.bind(this));
      }
      // clicking anywhere on a single-select row should activate the
      // native select, not only a direct click on the combobox
      // (issue #2996, Phase 2 feedback)
      if (this.type === "select" && !this.multiple) {
        this.addEventListener("click", this._selectClickActivate.bind(this));
      }
    }
    _selectionShortCut(_e) {
      // the radio / multiple-value branches that used to follow were dead
      // code (the condition was a literal `true`), so only this ever ran
      let checked = !!this.value;
      this._handleIconClick(checked);
    }
    /**
     * keyboard handler for radio groups (issue #2996, Phase 3 feedback):
     * arrow keys move focus between options WITHOUT selecting (overriding
     * native radio behavior where arrows auto-select the destination), and
     * Enter/Space selects the focused option — or deselects it if already
     * selected, allowing "no value" to be set via keyboard instead of being
     * forced by arrow navigation.
     */
    _radioKeydown(e) {
      if (this.disabled || this.readonly) return;
      const key = e.key;
      const isArrow =
        key === "ArrowUp" ||
        key === "ArrowDown" ||
        key === "ArrowLeft" ||
        key === "ArrowRight";
      const isActivate = key === "Enter" || key === " ";
      if (!isArrow && !isActivate) return;
      const inputs = this.shadowRoot
        ? [...this.shadowRoot.querySelectorAll('input[type="radio"]')]
        : [];
      if (!inputs.length) return;
      const focused = this.shadowRoot.activeElement;
      const focusedIndex = inputs.indexOf(focused);
      if (isActivate) {
        e.preventDefault();
        if (focusedIndex < 0) return;
        const option = (this.sortedOptions || [])[focusedIndex];
        if (option) this._handleIconClick(this.getChecked(option), option);
        return;
      }
      // arrow keys: move focus only, do not select
      e.preventDefault();
      const start = focusedIndex < 0 ? 0 : focusedIndex;
      let nextIndex;
      if (key === "ArrowDown" || key === "ArrowRight") {
        nextIndex = (start + 1) % inputs.length;
      } else {
        nextIndex = (start - 1 + inputs.length) % inputs.length;
      }
      if (inputs[nextIndex]) inputs[nextIndex].focus();
    }
    /**
     * clicking anywhere on a single-select row activates the native
     * select: focus it and open its dropdown, so users do not have to
     * click directly on the combobox (issue #2996, Phase 2 feedback).
     * A direct click on the select itself is left to the native handler.
     */
    _selectClickActivate(e) {
      const path = e.composedPath ? e.composedPath() : [];
      if (path[0] === this.field) return;
      if (this.field && typeof this.field.focus === "function") {
        this.field.focus();
      }
      if (this.field && typeof this.field.showPicker === "function") {
        try {
          this.field.showPicker();
        } catch {
          // showPicker unsupported or blocked; focus is the fallback
        }
      }
    }
    _hoverState() {
      this.hovered = true;
    }
    _hoverStateOff() {
      this.hovered = false;
    }
    updated(changedProperties) {
      if (!this.field) this._updateField();
      // mirror isRowBasedField onto the host as a [row-layout] attribute
      // (issue #2996) so shared :host([row-layout]) CSS applies to every
      // row-based field type (checkbox, single select, bounded number)
      // without per-type selectors.
      if (this.isRowBasedField) this.setAttribute("row-layout", "");
      else this.removeAttribute("row-layout");
      changedProperties.forEach((oldValue, propName) => {
        if (propName === "id" && !this.id) this.id = this._generateUUID();
        if (this._getAttributes(this.type).includes(propName))
          this._updateAttribute(propName);
        if (propName === "value" && this.value !== oldValue)
          this.fieldValueChanged();
        if (
          ["counter", "maxlength", "type"].includes(propName) &&
          ["text", "textarea"].includes(this.type)
        )
          this._updateCount();
        if (
          (propName === "type" && this.type !== oldValue) ||
          ["itemsList", "options"].includes(propName)
        ) {
          this._updateField();
        }
      });
    }

    fieldValueChanged() {
      if (this.field.value !== this.value) this.field.value = this.value;
      this._fireValueChanged();
    }

    get hasFieldset() {
      return (
        (this.type === "radio" || this.type === "checkbox") && !this.noOptions
      );
    }

    /**
     * gets field element tag in shadow DOM
     *
     * @readonly
     * @returns {string}
     * @memberof SimpleFieldsField
     */
    get fieldElementTag() {
      return this.type === "select" || (this.type === "text" && !this.noOptions)
        ? "select"
        : this.type === "textarea"
          ? "textarea"
          : this.hasFieldset
            ? "fieldset"
            : "input";
    }

    /**
     * template label and field
     *
     * @readonly
     * @returns {object}
     * @memberof SimpleFieldsField
     */
    get fieldMainTemplate() {
      return html`
        <div
          class="${
            this.inline ||
            ["checkbox", "color", "radio"].includes(this.type || "text")
              ? "field-main inline"
              : "field-main"
          } ${
            this.sortedOptions && !this.sortedOptions.length > 0
              ? "field-main-multi"
              : "field-main-single"
          } ${this.isRowBasedField ? "row-layout" : ""}"
          part="field-main"
        >
          ${this.labelTemplate}
          <div id="field-main-inner" part="field-main-inner">
            ${this.prefixTemplate}
            ${
              this.fieldElementTag === "input"
                ? this.inputTemplate
                : this.fieldElementTag === "select"
                  ? this.selectTemplate
                  : this.fieldElementTag === "textarea"
                    ? this.textareaTemplate
                    : ``
            }
            ${this.suffixTemplate}
          </div>
        </div>
      `;
    }
    /**
     *
     * gets field metadata
     *
     * @readonly
     * @returns {object}
     * @memberof SimpleFieldsField
     */
    get fieldMeta() {
      return html`
        <div id="fieldmeta" aria-live="polite" part="field-meta"></div>
      `;
    }

    /**
     * template for `fieldset` in shadow DOM
     *
     * @readonly
     * @returns {object}
     * @memberof SimpleFieldsField
     */
    get fieldsetTemplate() {
      return html`
        <fieldset
          part="fieldset"
          class="${this.blockOptions ? "block-options" : "inline-options"}"
        >
          <legend
            class="label-main"
            ?hidden="${!this.label}"
            part="fieldset-legend"
          >
            <span class="label-text">
              <span
                >${this.label}${this.error || this.required ? "*" : ""}</span
              >
              ${this.inlineDescriptionTemplate}
            </span>
            ${this.infoToggleTemplate}
          </legend>
          <div id="options" part="fieldset-options">
            ${(this.sortedOptions || []).map(
              (option) => html`
                <div
                  class="option"
                  part="option"
                  @click="${(e) => {
                    /** @note this can cause issues in listening up above.. */
                    if (e.target.tagName === "DIV") {
                      e.preventDefault();
                      e.stopPropagation();
                      this._handleIconClick(this.getChecked(option), option);
                    }
                  }}"
                >
                  <label
                    for="${this.id}.${option.value}"
                    class="radio-label"
                    part="option-label"
                    >${
                      option.html
                        ? html`<div
                            @click="${(e) => {
                              // @note this can cause issues in listening up above..
                              e.preventDefault();
                              e.stopPropagation();
                              this._handleIconClick(
                                this.getChecked(option),
                                option,
                              );
                            }}"
                          >
                            ${option.html}
                          </div>`
                        : option.text
                    }</label
                  >${this.getInput(option)}
                </div>
              `,
            )}
          </div>
          ${this.fieldBottom}
        </fieldset>
      `;
    }
    _handleIconClick(checked, option) {
      if (!this.disabled && !this.readonly) {
        this.value = !option
          ? !checked
          : this.type === "radio" && checked
            ? undefined
            : this.type === "radio"
              ? (option || {}).value
              : checked
                ? (this.value || []).filter((i) => i !== option.value)
                : [...(this.value || []), (option || {}).value];
        if (this.multicheck && this.autovalidate) {
          this.error = false;
          this.validate();
        }
      }
    }
    getOptionIcon(checked) {
      return checked && this.type === "checkbox"
        ? "icons:check-box"
        : this.type === "checkbox"
          ? "icons:check-box-outline-blank"
          : checked
            ? "icons:radio-button-checked"
            : "icons:radio-button-unchecked";
    }
    getChecked(option) {
      return this.type !== "radio" && this.type !== "checkbox"
        ? false
        : !option
          ? !!this.value
          : this.type === "radio"
            ? this.value === (option || {}).value
            : (this.value || []).includes &&
              (this.value || []).includes((option || {}).value);
    }
    getInput(option) {
      let checked = this.getChecked(option);
      let icon = this.getOptionIcon(checked);
      return html`
        <span class="input-option" part="option-inner">
          <slot name="input-prefix"></slot>
          <input
            ?autofocus="${this.autofocus}"
            aria-describedby="${
              this.describedBy || "description error-message"
            }"
            aria-invalid="${this.error ? "true" : "false"}"
            @blur="${this._onFocusout}"
            @change="${this._handleFieldChange}"
            ?checked="${checked}"
            class="field ${
              ["checkbox", "color", "file", "radio", "range"].includes(
                this.type,
              )
                ? ""
                : "box-input"
            }"
            ?disabled="${this.disabled}"
            @focus="${this._onFocusin}"
            @click="${this._onFocusin}"
            ?hidden="${this.hidden}"
            id="${this.id}.${!option ? "" : option.value}"
            @input="${this._handleFieldChange}"
            name="${this.id}"
            .placeholder="${this.placeholder || ""}"
            ?readonly="${this.readonly}"
            ?required="${this.required}"
            tabindex="0"
            aria-label="${this._fieldAriaLabel()}"
            type="${this.type}"
            value="${!option ? this.value : (option || {}).value}"
            part="option-input"
          />
          <slot name="input-suffix"></slot>
          ${
            this.type !== "checkbox" && this.type !== "radio"
              ? ""
              : html`
                  <simple-icon-lite
                    icon="${icon}"
                    @click="${(e) => {
                      // @note this can cause issues in listening up above..
                      e.preventDefault();
                      e.stopPropagation();
                      this._handleIconClick(checked, option);
                    }}"
                    part="option-icon"
                  >
                  </simple-icon-lite>
                `
          }
        </span>
      `;
    }

    /**
     * template for `input` in shadow DOM
     *
     * @readonly
     * @returns {object}
     * @memberof SimpleFieldsField
     */
    get inputTemplate() {
      return this.getInput();
    }

    get multicheck() {
      return this.hasFieldset;
    }
    /**
     * gets whether or not the field has options
     *
     * @readonly
     * @memberof SimpleFieldsField
     */
    get noOptions() {
      return (
        this.itemsList.length < 1 && Object.keys(this.options || {}).length < 1
      );
    }

    /**
     * determines if number of items selected
     * is not between min and max
     *
     * @readonly
     */
    get numberError() {
      let items = this._getFieldValue() ? this._getFieldValue().length : false,
        min = this.type === "select" || this.multicheck ? this.min : false,
        max = this.type === "select" || this.multicheck ? this.max : false;
      let more = min && items && min > items ? min - items : false,
        less = max && items && max < items ? max - items : more;
      return less;
    }
    /**
     * gets a sorted list of option
     *
     * @readonly
     * @memberof SimpleFieldsField
     */
    get sortedOptions() {
      let sorted = (this.itemsList || []).map((item, _i) =>
        typeof item === "object" ? item : { value: item, text: item },
      );
      Object.keys(this.options || {})
        .sort((a, b) => (a > b ? 1 : -1))
        .forEach((key) => sorted.push({ value: key, text: this.options[key] }));
      return sorted;
    }
    /**
     * template for a single `option` element in a `select`
     *
     * @param {object} option
     * @returns {object}
     * @memberof SimpleFieldsField
     */
    _optionTemplate(option) {
      return html`
        <option
          part="select-option"
          .id="${this.id}.${option.value}"
          ?selected="${
            this.multiple
              ? this.value && this.value.includes(option.value)
              : this.value === option.value
          }"
          ?disabled="${option.disabled}"
          .value="${option.value}"
        >
          ${option.html ? html`${option.html}` : option.text}
        </option>
      `;
    }
    /**
     * renders a list of options, wrapping consecutive items that share
     * an optional `group` property in an `optgroup`. Items without a
     * `group` render exactly as before (no behavior change for existing
     * consumers that don't set `group`).
     *
     * @param {array} options
     * @returns {object}
     * @memberof SimpleFieldsField
     */
    _groupedOptionsTemplate(options) {
      const templates = [];
      let i = 0;
      while (i < options.length) {
        const option = options[i];
        if (option && option.group) {
          const group = option.group;
          const groupItems = [];
          while (
            i < options.length &&
            options[i] &&
            options[i].group === group
          ) {
            groupItems.push(options[i]);
            i++;
          }
          templates.push(html`
            <optgroup label="${group}" part="select-optgroup">
              ${groupItems.map((groupOption) =>
                this._optionTemplate(groupOption),
              )}
            </optgroup>
          `);
        } else {
          templates.push(this._optionTemplate(option));
          i++;
        }
      }
      return templates;
    }
    /**
     * template for `select` in shadow DOM
     *
     * @readonly
     * @returns {object}
     * @memberof SimpleFieldsField
     */
    get selectTemplate() {
      return html`
        <select
          ?autofocus="${this.autofocus}"
          aria-describedby="${this.describedBy || "description error-message"}"
          aria-invalid="${this.error ? "true" : "false"}"
          aria-label="${this._fieldAriaLabel()}"
          @blur="${this._onFocusout}"
          @change="${this._handleFieldChange}"
          class="field"
          ?disabled="${this.disabled}"
          @focus="${this._onFocusin}"
          ?hidden="${this.hidden}"
          id="${this.id}"
          ?multiple="${this.multiple}"
          name="${this.id}"
          ?readonly="${this.readonly}"
          ?required="${this.required}"
          tabindex="0"
          part="select"
        >
          ${this._groupedOptionsTemplate(this.sortedOptions || [])}
        </select>
        <simple-icon-lite
          icon="arrow-drop-down"
          part="select-icon"
        ></simple-icon-lite>
      `;
    }

    /**
     * overridden mutation observer
     *
     * @readonly
     * @memberof SimpleFieldsField
     */
    get slottedFieldObserver() {
      return undefined;
    }

    /**
     * template for `textarea` in shadow DOM. Value binds via the .value
     * property because Lit cannot patch expressions inside textarea child
     * content (dev-mode warns; the value never rendered through the old
     * child expression).
     *
     * @readonly
     * @returns {object}
     * @memberof SimpleFieldsField
     */
    /**
     * name for the control inside: the label, or the aria-label set on this
     * element when there is no visible label (a field named only by its
     * host would otherwise reach assistive tech with no name)
     *
     * @returns {string|object}
     */
    _fieldAriaLabel() {
      const name =
        this.label ||
        (typeof this.getAttribute === "function"
          ? this.getAttribute("aria-label")
          : "");
      return name ? name : nothing;
    }
    get textareaTemplate() {
      return html`
        <textarea
          aria-invalid="${this.error ? "true" : "false"}"
          aria-label="${this._fieldAriaLabel()}"
          aria-describedby="${this.describedBy || "description error-message"}"
          ?autofocus="${this.autofocus}"
          @blur="${this._onFocusout}"
          class="field box-input"
          @change="${this._handleFieldChange}"
          @keydown="${(e) => e.stopPropagation()}"
          ?disabled="${this.disabled}"
          @focus="${this._onFocusin}"
          ?hidden="${this.hidden}"
          id="${this.id}"
          @input="${this._handleFieldChange}"
          name="${this.id}"
          .placeholder="${this.placeholder || ""}"
          ?readonly="${this.readonly}"
          ?required="${this.required}"
          rows="4"
          tabindex="0"
          part="textarea"
          .value="${this.value || ""}"
        ></textarea>
      `;
    }
    /**
     * fires when value changes
     * @event value-changed
     */
    _fireValueChanged() {
      this.dispatchEvent(
        new CustomEvent("value-changed", {
          bubbles: true,
          cancelable: true,
          composed: true,
          detail: this,
        }),
      );
    }
    /**
     * handles field changes by field type
     *
     */
    _handleFieldChange(_e) {
      super._handleFieldChange();
      if (this.multicheck && this.autovalidate) {
        this.error = false;
        this.validate();
      }
    }

    /**
     * gets attributes that will only be set if they are defined
     * @param {string} [type=text] input type
     * @returns {array} list of attributes
     */
    _getAttributes(type) {
      let attributes = {
        checkbox: ["autocomplete", "form", "list"],
        color: ["autocomplete", "form", "list"],
        date: ["autocomplete", "form", "list", "max", "min", "step"],
        "datetime-local": ["form", "list", "max", "min", "step"],
        email: ["autocomplete", "form", "list", "placeholder"],
        file: ["autocomplete", "accept", "capture", "form", "list"],
        hidden: ["autocomplete", "form"],
        month: ["autocomplete", "form", "list", "max", "min", "step"],
        number: ["autocomplete", "form", "list", "max", "min", "step"],
        password: [
          "autocomplete",
          "form",
          "list",
          "maxlength",
          "maxlength",
          "pattern",
          "placeholder",
        ],
        radio: ["autocomplete", "form", "list"],
        range: ["autocomplete", "form", "list", "max", "min", "step"],
        search: [
          "autocomplete",
          "dirname",
          "form",
          "list",
          "maxlength",
          "maxlength",
          "placeholder",
        ],
        select: ["autocomplete", "form", "list", "size"],
        tel: [
          "autocomplete",
          "form",
          "list",
          "maxlength",
          "maxlength",
          "pattern",
          "placeholder",
        ],
        text: [
          "autocomplete",
          "dirname",
          "form",
          "list",
          "maxlength",
          "maxlength",
          "pattern",
          "placeholder",
        ],
        textarea: [
          "autocomplete",
          "autocomplete",
          "form",
          "maxlength",
          "maxlength",
          "placeholder",
          "spellcheck",
          "wrap",
        ],
        time: ["autocomplete", "form", "list", "max", "min", "step"],
        url: [
          "autocomplete",
          "form",
          "list",
          "maxlength",
          "maxlength",
          "placeholder",
        ],
        week: ["autocomplete", "form", "list", "max", "min", "step"],
      };
      return attributes[type];
    }
    _getFieldsetValue() {
      return super._getFieldsetValue();
    }
    /**
     * listens for focusout
     * overridden for fields in shadow DOM
     *
     * @param {boolean} [init=true] whether to start observing or disconnect observer
     * @memberof SimpleFieldsField
     */
    _observeAndListen(init = true) {
      if (init) {
        this.addEventListener("click", this.focus);
      } else {
        this.removeEventListener("click", this.focus);
      }
    }

    /**
     * updates field attributes based on field type
     *
     * @param {string} attribute
     */
    _updateAttribute(attribute) {
      if (
        this.field &&
        this[attribute] !== this.field.getAttribute(attribute)
      ) {
        if (this[attribute] || this[attribute] === 0) {
          this.field.setAttribute(attribute, this[attribute]);
        } else {
          this.field.removeAttribute(attribute, this[attribute]);
        }
      }
    }
    /**
     * updates field an type
     *
     * @memberof SimpleFieldsField
     */
    _updateField() {
      this.type = this._getValidType(this.type);
      this.field =
        this.shadowRoot && this.shadowRoot.querySelector(this.fieldElementTag)
          ? this.shadowRoot.querySelector(this.fieldElementTag)
          : undefined;
      this._getAttributes(this.type).forEach((attr) =>
        this._updateAttribute(attr),
      );
      if (this.type !== "select" && this.field) this._updateAttribute("value");
      if (this.field && this.__delayedFocus) this.focus();
    }
  };
};
/**
 *`simple-fields-field`
 * HTML inputs (excluding submit, reset, button, and image)
 * with label, description, error massage,
 * and aria-invalid functionality if needed.
 *
 * @customElement
 * @group simple-fields
 * @element simple-fields-field
 * @demo ./demo/field.html
 * @class SimpleFieldsField
 * @extends {SimpleFieldsFieldBehaviors(LitElement)}
 */
class SimpleFieldsField extends SimpleFieldsFieldBehaviors(LitElement) {}
globalThis.customElements.define(SimpleFieldsField.tag, SimpleFieldsField);
export { SimpleFieldsField, SimpleFieldsFieldBehaviors };
