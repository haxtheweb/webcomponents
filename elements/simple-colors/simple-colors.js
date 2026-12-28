/**
 * Copyright 2018 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { LitElement, html, css, unsafeCSS } from "lit";
import {
  SimpleColorsSharedStylesGlobal,
  SimpleColorsTable,
  simpleColorsRamp,
} from "@haxtheweb/simple-colors-shared-styles/simple-colors-shared-styles.js";

const colorNames = Object.keys(SimpleColorsTable);
// dark flips the scale: shade 1 is the darkest
const inverted = (color) => [...SimpleColorsTable[color]].reverse();

/**
 * The SimpleColors theme: accent and dark custom properties on the host and
 * its helper classes. Named so a server render can leave it out of an
 * element's first-paint styles (DDDSuper ssrStyles, haxtheweb/issues#3431).
 */
export const SimpleColorsStyles = css`
  ${unsafeCSS(
    `:host([dark]){${
      simpleColorsRamp("default", "accent", inverted("grey")) +
      colorNames
        .map((color) => simpleColorsRamp("default", color, inverted(color)))
        .join("")
    }}`,
  )}

  :host {
    accent-color: var(--simple-colors-default-theme-accent-7);
  }

  ${unsafeCSS(
    colorNames
      .map(
        (color) =>
          `:host([accent-color="${color}"]){${
            simpleColorsRamp("default", "accent", SimpleColorsTable[color]) +
            simpleColorsRamp("fixed", "accent", SimpleColorsTable[color])
          }}:host([dark][accent-color="${color}"]){${simpleColorsRamp(
            "default",
            "accent",
            inverted(color),
          )}}`,
      )
      .join(""),
  )}

  /* visually hidden, still read by screen readers */
  .sr-only {
    position: absolute;
    left: -10000px;
    top: auto;
    width: 1px;
    height: 1px;
    overflow: hidden;
  }
`;
const SimpleColorsSuper = function (SuperClass) {
  return class extends SuperClass {
    //styles function
    static get styles() {
      let styles = css("");
      if (super.styles) {
        styles = super.styles;
      }
      return [styles, SimpleColorsStyles];
    }

    // render function
    render() {
      return html` <slot></slot>`;
    }

    // properties available to the custom element for data binding
    static get properties() {
      return {
        ...super.properties,

        /**
         * a selected accent-"color": grey, red, pink, purple, etc.
         */
        accentColor: {
          attribute: "accent-color",
          type: String,
          reflect: true,
        },
        /**
         * make the default theme dark?
         */
        dark: {
          name: "dark",
          type: Boolean,
          reflect: true,
        },
      };
    }

    constructor() {
      super();
      this.accentColor = "grey";
      this.dark = false;
      this.colors = SimpleColorsSharedStylesGlobal.colors;
    }

    static get tag() {
      return "simple-colors";
    }

    /**
     * gets the current shade
     *
     * @param {string} the shade
     * @param {number} the inverted shade
     */
    invertShade(shade) {
      return SimpleColorsSharedStylesGlobal.invertShade(shade);
    }

    /**
     * gets the color information of a given CSS variable or class
     *
     * @param {string} the CSS variable (eg. `--simple-colors-fixed-theme-red-3`) or a class (eg. `.simple-colors-fixed-theme-red-3-text`)
     * @param {object} an object that includes the theme, color, and shade information
     */
    getColorInfo(colorName) {
      return SimpleColorsSharedStylesGlobal.getColorInfo(colorName);
    }

    /**
     * returns a variable based on color name, shade, and fixed theme
     *
     * @param {string} the color name
     * @param {number} the color shade
     * @param {boolean} the color shade
     * @returns {string} the CSS Variable
     */
    makeVariable(color = "grey", shade = 1, theme = "default") {
      return SimpleColorsSharedStylesGlobal.makeVariable(color, shade, theme);
    }

    /**
     * for large or small text given a color and its shade,
     * lists all the colors and shades that would be
     * WCAG 2.0 AA-compliant for contrast
     *
     * @param {boolean} large text? >= 18pt || (bold && >= 14pt)
     * @param {string} color name, e.g. "deep-purple"
     * @param {string} color shade, e.g. 3
     * @param {object} all of the WCAG 2.0 AA-compliant colors and shades
     */
    getContrastingColors(colorName, colorShade, isLarge) {
      return SimpleColorsSharedStylesGlobal.getContrastingColors(
        colorName,
        colorShade,
        isLarge,
      );
    }

    /**
     * for large or small text given a color and its shade,
     * lists all the shades of another color that would be
     * WCAG 2.0 AA-compliant for contrast
     *
     * @param {boolean} large text? >= 18pt || (bold && >= 14pt)
     * @param {string} color name, e.g. "deep-purple"
     * @param {string} color shade, e.g. 3
     * @param {string} contrasting color name, e.g. "grey"
     * @param {array} all of the WCAG 2.0 AA-compliant shades of the contrasting color
     */
    getContrastingShades(isLarge, colorName, colorShade, contrastName) {
      return SimpleColorsSharedStylesGlobal.getContrastingShades(
        isLarge,
        colorName,
        colorShade,
        contrastName,
      );
    }

    /**
     * determines if two shades are WCAG 2.0 AA-compliant for contrast
     *
     * @param {boolean} large text? >= 18pt || (bold && >= 14pt)
     * @param {string} color name, e.g. "deep-purple"
     * @param {string} color shade, e.g. 3
     * @param {string} contrasting color name, e.g. "grey"
     * @param {string} contrast shade, e.g. 12
     * @param {boolean} whether or not the contrasting shade is WCAG 2.0 AA-compliant
     */
    isContrastCompliant(
      isLarge,
      colorName,
      colorShade,
      contrastName,
      contrastShade,
    ) {
      return SimpleColorsSharedStylesGlobal.isContrastCompliant(
        isLarge,
        colorName,
        colorShade,
        contrastName,
        contrastShade,
      );
    }
  };
};
/**
  * `simple-colors`
  * a shared set of styles for `@haxtheweb`
 ### Styling
 See demo of "all of the colors" (`demo/colors.html`) for styling.
  *
 
  * @demo demo/index.html demo
  * @demo ./demo/how.html getting started
  * @demo ./demo/colors.html all of the colors
  * @demo ./demo/picker.html simple-colors-picker
  * @demo ./demo/extending.html extending simple-colors
  * @element simple-colors
  */
class SimpleColors extends SimpleColorsSuper(LitElement) {}
globalThis.customElements.define(SimpleColors.tag, SimpleColors);
export { SimpleColors, SimpleColorsSuper };
