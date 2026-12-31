/**
 * Copyright 2024 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import "@haxtheweb/hax-iconset/lib/simple-hax-iconset.js";
import "@haxtheweb/simple-icon/lib/simple-icons.js";
import { SimpleIconsetStore } from "@haxtheweb/simple-icon/lib/simple-iconset.js";
import { css, html, unsafeCSS } from "lit";
import {
  DDDBreakpoints,
  DDDContentWidths,
  DDDSidebarWidths,
  DDDContainerWidths,
} from "./DDDLayout.js";
export * from "./DDDLayout.js";
import { DDDStatusTokens } from "./DDDStatusTokens.js";
export { DDDStatusTokens };
// utility classes (letter spacing, box shadow, radius, background, font
// weight / family, header border modifiers) are opt-in and live in
// DDDUtilityClasses.js; they are not part of DDDAllStyles or DDDReset
/**
 * Instructional design meshing with styles. What we use to represent concepts
 */
export const learningComponentNouns = {
  content: "Content",
  assessment: "Assessment",
  quiz: "Quiz",
  submission: "Submission",
  lesson: "Lesson",
  module: "Module",
  task: "Task",
  activity: "Activity",
  project: "Project",
  practice: "Practice",
  unit: "Unit",
  objectives: "Learning Objectives",
  takeaways: "Key Takeaways",
};

export const learningComponentVerbs = {
  connection: "Connection",
  knowledge: "Did You Know?",
  strategy: "Learning Strategy",
  discuss: "Discuss",
  listen: "Listen",
  make: "Make",
  observe: "Observe",
  present: "Present",
  read: "Read",
  reflect: "Reflect",
  research: "Research",
  watch: "Watch",
  write: "Write",
};

export const learningComponentTypes = {
  ...learningComponentVerbs,
  ...learningComponentNouns,
};

export const learningComponentColors = {
  content: "blue-grey",
  assessment: "red",
  quiz: "blue",
  submission: "deep-purple",
  lesson: "purple",
  module: "red",
  task: "blue-grey",
  activity: "orange",
  project: "deep-orange",
  practice: "brown",
  unit: "light-green",
  objectives: "indigo",
  takeaways: "blue",
  connection: "green",
  knowledge: "cyan",
  strategy: "teal",
  discuss: "blue",
  listen: "purple",
  make: "orange",
  observe: "yellow",
  present: "light-blue",
  read: "lime",
  reflect: "amber",
  research: "deep-orange",
  watch: "pink",
  write: "deep-purple",
};

export function iconFromPageType(type) {
  switch (type) {
    case "content":
      return "lrn:page";
    case "assessment":
      return "lrn:assessment";
    case "quiz":
      return "lrn:quiz";
    case "submission":
      return "icons:move-to-inbox";
    case "lesson":
      return "hax:lesson";
    case "module":
      return "hax:module";
    case "unit":
      return "hax:unit";
    case "task":
      return "hax:task";
    case "activity":
      return "hax:ticket";
    case "project":
      return "hax:bulletin-board";
    case "practice":
      return "hax:shovel";
    case "connection":
      return "courseicons:chem-connection";
    case "knowledge":
      return "courseicons:knowledge";
    case "strategy":
      return "courseicons:strategy";
    case "discuss":
      return "courseicons:strategy";
    case "listen":
      return "courseicons:listen";
    case "make":
      return "courseicons:strategy";
    case "observe":
      return "courseicons:strategy";
    case "present":
      return "courseicons:strategy";
    case "read":
      return "courseicons:strategy";
    case "reflect":
      return "courseicons:strategy";
    case "research":
      return "courseicons:strategy";
    case "watch":
      return "courseicons:strategy";
    case "write":
      return "lrn:write";
    case "takeaways":
      return "editor:format-list-bulleted";
  }
  return "courseicons:learning-objectives";
}

export const ApplicationAttributeData = {
  primary: {
    0: "Pugh blue",
    1: "Beaver blue",
    2: "Nittany navy",
    3: "Potential midnight",
    4: "Coaly gray",
    5: "Limestone gray",
    6: "Slate gray",
    7: "Creek teal",
    8: "Sky blue",
    9: "Shrine tan",
    10: "Roar golden",
    11: "Original 87 pink",
    12: "Discovery coral",
    13: "Wonder purple",
    14: "Artherton violet",
    15: "Invent orange",
    16: "Keystone yellow",
    17: "Opportunity green",
    18: "Future lime",
    19: "Forest green",
    20: "Landgrant brown",
    21: "Global Neon",
    22: "Error",
    23: "Warning",
    24: "Info",
    25: "Success",
    "palette-1": "Palette color 1",
    "palette-2": "Palette color 2",
    "palette-3": "Palette color 3",
    "palette-4": "Palette color 4",
    "palette-5": "Palette color 5",
    "palette-6": "Palette color 6",
    "palette-7": "Palette color 7",
  },
  accent: {
    0: "Sky Max",
    1: "Slate Max",
    2: "Limestone Max",
    3: "Shrine Max",
    4: "Roar Max",
    5: "Creek Max",
    6: "White",
    7: "Error Light",
    8: "Warning Light",
    9: "Info Light",
    10: "Success Light",
    11: "Alert Immediate",
    12: "Alert Urgent",
    13: "Alert All Clear",
    14: "Alert Non Emergency",
  },
  margin: {
    center: "Center",
    xs: "X-Small",
    s: "Small",
    m: "Medium",
    l: "Large",
    xl: "X-Large",
  },
  padding: {
    xs: "X-Small",
    s: "Small",
    m: "Medium",
    l: "Large",
    xl: "X-Large",
  },
  border: {
    xs: "X-Small",
    sm: "Small",
    md: "Medium",
    lg: "Large",
  },
  "border-radius": {
    xs: "Rounded",
    md: "Rounder",
    xl: "Roundest",
  },
  "box-shadow": {
    sm: "Drop shadow",
  },
  "design-treatment": {
    // heading treatments
    vert: "Vertical line",
    "horz-10p": "Horizontal line 10%",
    "horz-25p": "Horizontal line 25%",
    "horz-50p": "Horizontal line 50%",
    "horz-full": "Horizontal line 100%",
    "horz-md": "Horizontal line Medium",
    "horz-lg": "Horizontal line Large",
    bg: "Background color",
    // text treatment
    "dropCap-sm": "Drop Cap - Small",
    "dropCap-md": "Drop Cap - Medium",
    "dropCap-lg": "Drop Cap - Large",
  },
  "font-family": {
    primary: "Roboto",
    secondary: "Roboto Slab",
    navigation: "Roboto Condensed",
  },
  "font-weight": {
    light: "Light",
    medium: "Medium",
    bold: "Bold",
  },
  "font-size": {
    "3xs": "Smaller",
    s: "Large",
    m: "Larger",
    l: "Largest",
  },
  "instructional-action": learningComponentTypes,
};

// primary / accent options named for what they mean rather than for a DDD
// color; these labels hold in every design system
export const DDDMeaningColorOptions = {
  // status colors name a meaning; palette colors name a slot of the active
  // palette, which every design system fills with its own color
  primary: [
    "22",
    "23",
    "24",
    "25",
    "palette-1",
    "palette-2",
    "palette-3",
    "palette-4",
    "palette-5",
    "palette-6",
    "palette-7",
  ],
  accent: ["6", "7", "8", "9", "10", "11", "12", "13", "14"],
};

/**
 * What a color picker calls a primary / accent option. Under DDD it is
 * DDD's own name ("Nittany navy"). Under a design system that remaps DDD's
 * colors the option shows that system's color, so it takes the name that
 * system gives it ("Blue 80"), or a numbered one ("Primary 2") when the
 * system has no name for it. Options named for their meaning keep it.
 * @param {String} type "primary" or "accent"
 * @param {String|Number} option the data-primary / data-accent value
 * @returns {String}
 */
export function DDDColorOptionLabel(type, option) {
  const options = ApplicationAttributeData[type];
  const dddLabel = options && options[option] != null ? options[option] : "";
  if (!dddLabel || !DDDMeaningColorOptions[type]) {
    return dddLabel;
  }
  const manager =
    globalThis.DesignSystemManager && globalThis.DesignSystemManager.instance;
  const names =
    manager && typeof manager.activeColorNames === "function"
      ? manager.activeColorNames()
      : null;
  if (!names) {
    return dddLabel;
  }
  if (names[type] && names[type][option]) {
    return names[type][option];
  }
  if (DDDMeaningColorOptions[type].includes(String(option))) {
    return dddLabel;
  }
  return `${type === "primary" ? "Primary" : "Accent"} ${option}`;
}

// ensure we get keys back in the right format
export function HAXOptionSampleFactory(type) {
  return Object.keys(ApplicationAttributeData[type]).map((key) => {
    return {
      value: key,
      html: ["primary", "accent"].includes(type)
        ? html`<d-d-d-sample
            @click="${updatePreviewColorVar}"
            type="${type}"
            option="${key}"
            tooltip
          ></d-d-d-sample>`
        : html`<d-d-d-sample type="${type}" option="${key}"></d-d-d-sample>`,
    };
  });
}

function updatePreviewColorVar(e) {
  let target = e.target;
  globalThis.document.body.style.setProperty(
    `--ddd-sample-theme-${target.type}`,
    `var(--ddd-${target.type}-${target.option})`,
  );
}

// attributes need to be driven from a cannonical list
// @note this may need ways of overriding it in the future but at least
// we've consolidated everything into one place for these small design mods
export const instructionalStyles = Object.keys(learningComponentColors).map(
  (item) => {
    let color = learningComponentColors[item];
    return css`
      [data-instructional-action="${unsafeCSS(item)}"] {
        --instructional-action-color: var(
          --simple-colors-default-theme-${unsafeCSS(color)}-8,
          ${unsafeCSS(color)}
        );
      }

      [data-instructional-action="${unsafeCSS(item)}"]::before {
        -webkit-mask-image: url("${unsafeCSS(
          SimpleIconsetStore.getIcon(iconFromPageType(item)),
        )}");
      }
    `;
  },
);

/* Logical Gaps:
  Heading colors; sizes; letter spacing; line height
  When to use chevron > with links?
  gradients need to be rotated (sometimes?)
  When to use // after headers?
*/
// fonts used
// DDD's font families, by name: HAX serves each one (lib/fonts.js)
export const DDDFonts = ["Roboto", "Roboto Slab", "Roboto Condensed"];
// CSS variables which is most of the system needed
export const DDDVariables = css`
  :root,
  :host {
    /* base colors */
    --ddd-theme-default-beaverBlue: #1e407c;
    --ddd-theme-default-beaver70: rgba(30, 64, 124, 0.7);
    --ddd-theme-default-beaver80: rgba(30, 64, 124, 0.8);
    --ddd-theme-default-landgrantBrown: #6a3028;
    --ddd-theme-default-nittanyNavy: #001e44;
    --ddd-theme-default-navy40: rgba(0, 30, 68, 0.4);
    --ddd-theme-default-navy60: rgba(0, 30, 68, 0.6);
    --ddd-theme-default-navy65: rgba(0, 30, 68, 0.65);
    --ddd-theme-default-navy70: rgba(0, 30, 68, 0.7);
    --ddd-theme-default-navy80: rgba(0, 30, 68, 0.8);
    --ddd-theme-default-black: #000000;
    --ddd-theme-default-potentialMidnight: #000321;
    --ddd-theme-default-potential0: rgba(0, 3, 33, 0);
    --ddd-theme-default-potential50: rgba(0, 3, 33, 0.5);
    --ddd-theme-default-potential70: rgba(0, 3, 33, 0.7);
    --ddd-theme-default-potential75: rgba(0, 3, 33, 0.75);
    --ddd-theme-default-pughBlue: #96bee6;
    --ddd-theme-default-coalyGray: #262626;
    --ddd-theme-default-keystoneYellow: #ffd100;
    --ddd-theme-default-slateGray: #314d64;
    --ddd-theme-default-slateLight: #ccdae6;
    --ddd-theme-default-slateMaxLight: #eef3f7;
    --ddd-theme-default-skyBlue: #009cde;
    --ddd-theme-default-skyLight: #ccf0ff;
    --ddd-theme-default-skyMaxLight: #e6f7ff;
    --ddd-theme-default-limestoneGray: #a2aaad;
    --ddd-theme-default-limestoneLight: #e4e5e7;
    --ddd-theme-default-limestoneMaxLight: #f2f2f4;
    --ddd-theme-default-white: #ffffff;
    --ddd-theme-default-shrineLight: #f7f2ee;
    --ddd-theme-default-shrineMaxLight: #fdfbf5;
    --ddd-theme-default-creekTeal: #3ea39e;
    --ddd-theme-default-creekLight: #cfeceb;
    --ddd-theme-default-creekMaxLight: #edf8f7;
    --ddd-theme-default-shrineTan: #b88965;
    --ddd-theme-default-roarGolden: #bf8226;
    --ddd-theme-default-roarLight: #f9eddc;
    --ddd-theme-default-roarMaxlight: #fffaf2;
    --ddd-theme-default-forestGreen: #4a7729;
    --ddd-theme-default-athertonViolet: #ac8dce;
    --ddd-theme-default-original87Pink: #bc204b;
    --ddd-theme-default-discoveryCoral: #f2665e;
    --ddd-theme-default-futureLime: #99cc00;
    --ddd-theme-default-wonderPurple: #491d70;
    --ddd-theme-default-inventOrange: #e98300;
    --ddd-theme-default-opportunityGreen: #008755;
    --ddd-theme-default-globalNeon: #ebff00;
    --ddd-theme-default-accent: #96bee6;
    --ddd-theme-default-white85: rgba(255, 255, 255, 0.85);
    --ddd-theme-default-white65: rgba(255, 255, 255, 0.65);

    /* 
  base colors, cannot be modified by user; SimpleColors hijacks this
  
  Theme level color, components pick up hues of theme color
  
  User can override these colors with their own theme colors
  */

    /* functional colors */
    --ddd-theme-default-link: #005fa9;
    --ddd-theme-default-link80: rgba(0, 95, 169, 0.8);
    --ddd-theme-default-linkLight: #cce9ff;
    --ddd-theme-default-disabled: #f4f4f4;
    --ddd-theme-default-error: #5f2120;
    --ddd-theme-default-errorLight: #fdeded;
    --ddd-theme-default-warning: #663c00;
    --ddd-theme-default-warningLight: #fff4e5;
    --ddd-theme-default-info: #014361;
    --ddd-theme-default-infoLight: #e5f6fd;
    --ddd-theme-default-success: #1e4620;
    --ddd-theme-default-successLight: #edf7ed;
    --ddd-theme-default-alertImmediate: #f8d3de;
    --ddd-theme-default-alertUrgent: #fff6cc;
    --ddd-theme-default-alertAllClear: #f2ffcc;
    --ddd-theme-default-alertNonEmergency: #e6f7ff;
    --ddd-theme-default-background: #eff2f5;

    /* DDDSpecific: Define primary colors in RGB for use in rgba() */
    --ddd-primary-0-rgb: 150, 190, 230, 0.7; /* Pugh Blue */
    --ddd-primary-1-rgb: 30, 64, 124; /* Beaver Blue */
    --ddd-primary-2-rgb: 0, 30, 68; /* Nittany Navy */
    --ddd-primary-3-rgb: 0, 3, 33; /* Potential Midnight */
    --ddd-primary-4-rgb: 38, 38, 38; /* Coaly Gray */
    --ddd-primary-5-rgb: 162, 170, 173; /* Limestone Gray */
    --ddd-primary-6-rgb: 49, 77, 100; /* Slate Gray */
    --ddd-primary-7-rgb: 62, 163, 158; /* Creek Teal */
    --ddd-primary-8-rgb: 0, 156, 222; /* Sky Blue */
    --ddd-primary-9-rgb: 184, 137, 101; /* Shrine Tan */
    --ddd-primary-10-rgb: 191, 130, 38; /* Roar Golden */
    --ddd-primary-11-rgb: 188, 32, 75, 0.7; /* Original 87 Pink */
    --ddd-primary-12-rgb: 242, 102, 94; /* Discovery Coral */
    --ddd-primary-13-rgb: 73, 29, 112; /* Wonder Purple */
    --ddd-primary-14-rgb: 172, 141, 206; /* Atherton Violet */
    --ddd-primary-15-rgb: 233, 131, 0; /* Invent Orange */
    --ddd-primary-16-rgb: 255, 209, 0; /* Keystone Yellow */
    --ddd-primary-17-rgb: 0, 135, 85; /* Opportunity Green */
    --ddd-primary-18-rgb: 153, 204, 0; /* Future Lime */
    --ddd-primary-19-rgb: 74, 119, 41; /* Forest Green */
    --ddd-primary-20-rgb: 106, 48, 40; /* Landgrant Brown */
    --ddd-primary-21-rgb: 235, 255, 0; /* Global Neon */
    --ddd-primary-22-rgb: 95, 33, 32; /* Error */
    --ddd-primary-23-rgb: 102, 60, 0; /* Warning */
    --ddd-primary-24-rgb: 1, 67, 97; /* Info */
    --ddd-primary-25-rgb: 30, 70, 32; /* Success */

    /* primary colors */
    --ddd-primary-0: var(
      --ddd-theme-default-pughBlue
    ); /* not enough contrast to white, accent-0, accent-1, accent-2, accent-3, accent-4, accent-5 */
    --ddd-primary-1: var(
      --ddd-theme-default-beaverBlue
    ); /* not enough contrast to black */
    --ddd-primary-2: var(
      --ddd-theme-default-nittanyNavy
    ); /* not enough contrast to black */
    --ddd-primary-3: var(
      --ddd-theme-default-potentialMidnight
    ); /* not enough contrast to black */
    --ddd-primary-4: var(
      --ddd-theme-default-coalyGray
    ); /* not enough contrast to black */
    --ddd-primary-5: var(
      --ddd-theme-default-limestoneGray
    ); /* not enough contrast to white, accent-0, accent-1, accent-2, accent-3, accent-4, accent-5 */
    --ddd-primary-6: var(
      --ddd-theme-default-slateGray
    ); /* not enough contrast to black */
    --ddd-primary-7: var(
      --ddd-theme-default-creekTeal
    ); /* not enough contrast to accent-0, accent-1, accent-2, accent-3, accent-4, accent-5 */
    --ddd-primary-8: var(
      --ddd-theme-default-skyBlue
    ); /* not enough contrast to accent-0, accent-1, accent-2, accent-3, accent-4, accent-5 */
    --ddd-primary-9: var(
      --ddd-theme-default-shrineTan
    ); /* not enough contrast to accent-5 3, 1*/
    --ddd-primary-10: var(
      --ddd-theme-default-roarGolden
    ); /* not enough contrast to accent-0, accent-1, accent-2 */
    --ddd-primary-11: var(--ddd-theme-default-original87Pink);
    --ddd-primary-12: var(
      --ddd-theme-default-discoveryCoral
    ); /* not enough contrast to accent-0, accent-1, accent-2, accent-3, accent-4, accent-5 */
    --ddd-primary-13: var(
      --ddd-theme-default-wonderPurple
    ); /* not enough contrast to black */
    --ddd-primary-14: var(
      --ddd-theme-default-athertonViolet
    ); /* not enough contrast to white, accent-0, accent-1, accent-2, accent-3, accent-4, accent-5 */
    --ddd-primary-15: var(
      --ddd-theme-default-inventOrange
    ); /* not enough contrast to white, accent-0, accent-1, accent-2, accent-3, accent-4, accent-5 */
    --ddd-primary-16: var(
      --ddd-theme-default-keystoneYellow
    ); /* not enough contrast to white, accent-0, accent-1, accent-2, accent-3, accent-4, accent-5 */
    --ddd-primary-17: var(--ddd-theme-default-opportunityGreen);
    --ddd-primary-18: var(
      --ddd-theme-default-futureLime
    ); /* not enough contrast to white, accent-0, accent-1, accent-2, accent-3, accent-4, accent-5 */
    --ddd-primary-19: var(--ddd-theme-default-forestGreen);
    --ddd-primary-20: var(
      --ddd-theme-default-landgrantBrown
    ); /* not enough contrast to black */
    --ddd-primary-21: var(
      --ddd-theme-default-globalNeon
    ); /* not enough contrast to white, accent-0, accent-1, accent-2, accent-3, accent-4, accent-5 */
    --ddd-primary-22: var(--ddd-theme-default-error);
    --ddd-primary-23: var(--ddd-theme-default-warning);
    --ddd-primary-24: var(--ddd-theme-default-info);
    --ddd-primary-25: var(--ddd-theme-default-success);

    /* the text color paired with each primary: what reads on that color as
       a background. A design system bridge may remap a primary to a lighter
       or darker color, so the pair travels with it (--ddd-primary-N-on). */
    --ddd-primary-0-on: black;
    --ddd-primary-1-on: white;
    --ddd-primary-2-on: white;
    --ddd-primary-3-on: white;
    --ddd-primary-4-on: white;
    --ddd-primary-5-on: black;
    --ddd-primary-6-on: white;
    --ddd-primary-7-on: black;
    --ddd-primary-8-on: black;
    --ddd-primary-9-on: black;
    --ddd-primary-10-on: black;
    --ddd-primary-11-on: white;
    --ddd-primary-12-on: black;
    --ddd-primary-13-on: white;
    --ddd-primary-14-on: black;
    --ddd-primary-15-on: black;
    --ddd-primary-16-on: black;
    --ddd-primary-17-on: black;
    --ddd-primary-18-on: black;
    --ddd-primary-19-on: white;
    --ddd-primary-20-on: white;
    --ddd-primary-21-on: black;
    --ddd-primary-22-on: white;
    --ddd-primary-23-on: white;
    --ddd-primary-24-on: white;
    --ddd-primary-25-on: white;

    /* accent colors */

    --ddd-accent-0: var(--ddd-theme-default-skyMaxLight);
    --ddd-accent-1: var(--ddd-theme-default-slateMaxLight);
    --ddd-accent-2: var(--ddd-theme-default-limestoneMaxLight);
    --ddd-accent-3: var(--ddd-theme-default-shrineMaxLight);
    --ddd-accent-4: var(--ddd-theme-default-roarMaxlight);
    --ddd-accent-5: var(--ddd-theme-default-creekMaxLight);
    --ddd-accent-6: var(--ddd-theme-default-white);
    --ddd-accent-7: var(--ddd-theme-default-errorLight);
    --ddd-accent-8: var(--ddd-theme-default-warningLight);
    --ddd-accent-9: var(--ddd-theme-default-infoLight);
    --ddd-accent-10: var(--ddd-theme-default-successLight);
    --ddd-accent-11: var(--ddd-theme-default-alertImmediate);
    --ddd-accent-12: var(--ddd-theme-default-alertUrgent);
    --ddd-accent-13: var(--ddd-theme-default-alertAllClear);
    --ddd-accent-14: var(--ddd-theme-default-alertNonEmergency);

    /*fonts*/
    --ddd-font-primary: "Roboto", "Franklin Gothic Medium", Tahoma, sans-serif;
    --ddd-font-secondary: "Roboto Slab", serif;
    /* the Fallback is a font the device has, sized to match, for the time
       before the navigation font loads (lib/fonts/roboto-condensed) */
    --ddd-font-navigation:
      "Roboto Condensed", "Roboto Condensed Fallback", sans-serif; /* navigation font */
    --ddd-font-mono:
      ui-monospace, SFMono-Regular, Menlo, Consolas, "Liberation Mono",
      "Courier New", monospace; /* code, keyboard input, tabular data */
    --ddd-font-heading: var(
      --ddd-font-primary
    ); /* headings and block titles; a design system may give them their own face */

    /* font weights - generalized */
    --ddd-font-weight-light: 300;
    --ddd-font-weight-regular: 400; /* default weight for body */
    --ddd-font-weight-medium: 500;
    --ddd-font-weight-bold: 700; /* default weight for headers */
    --ddd-font-weight-black: 900;

    /* font sizes */
    --ddd-font-size-6xs: 12px;
    --ddd-font-size-5xs: 14px;
    --ddd-font-size-4xs: 16px;
    --ddd-font-size-3xs: 18px;
    --ddd-font-size-xxs: 20px; /* h6; body default via --ddd-theme-body-font-size */
    --ddd-font-size-xs: 22px; /* h5 */
    --ddd-font-size-s: 24px; /* h4 */
    --ddd-font-size-ms: 28px; /* h3 */
    --ddd-font-size-m: 32px; /* h2 */
    --ddd-font-size-ml: 36px;
    --ddd-font-size-l: 40px; /* h1 */
    --ddd-font-size-xl: 48px;
    --ddd-font-size-xxl: 56px;
    --ddd-font-size-3xl: 64px;
    --ddd-font-size-4xl: 72px;
    /* a mark set inside another glyph's box (a number in a grid cell, a
       count on a badge): relative, so it scales with the text it sits in */
    --ddd-font-size-annotation: 0.6em;

    --ddd-font-size-type1-s: 80px;
    --ddd-font-size-type1-m: 150px;
    --ddd-font-size-type1-l: 200px;

    /* global override font styles for light-dom content */
    --ddd-theme-h1-font-size: var(--ddd-font-size-l);
    --ddd-theme-h2-font-size: var(--ddd-font-size-m);
    --ddd-theme-h3-font-size: var(--ddd-font-size-ms);
    --ddd-theme-h4-font-size: var(--ddd-font-size-s);
    --ddd-theme-h5-font-size: var(--ddd-font-size-xs);
    --ddd-theme-h6-font-size: var(--ddd-font-size-xxs);
    --ddd-theme-body-font-size: var(--ddd-font-size-xxs);

    /* letter spacing */
    --ddd-ls-16-sm: 0.08px;
    --ddd-ls-18-sm: 0.09px;
    --ddd-ls-20-sm: 0.1px;
    --ddd-ls-22-sm: 0.11px;
    --ddd-ls-24-sm: 0.12px;
    --ddd-ls-28-sm: 0.14px;
    --ddd-ls-32-sm: 0.16px;
    --ddd-ls-36-sm: 0.18px;
    --ddd-ls-40-sm: 0.2px;
    --ddd-ls-48-sm: 0.24px;
    --ddd-ls-56-sm: 0.28px;
    --ddd-ls-64-sm: 0.32px;
    --ddd-ls-72-sm: 0.36px;
    --ddd-ls-16-lg: 0.24px;
    --ddd-ls-18-lg: 0.27px;
    --ddd-ls-20-lg: 0.3px;
    --ddd-ls-22-lg: 0.33px;
    --ddd-ls-24-lg: 0.36px;
    --ddd-ls-28-lg: 0.42px;
    --ddd-ls-32-lg: 0.48px;
    --ddd-ls-36-lg: 0.54px;
    --ddd-ls-40-lg: 0.6px;
    --ddd-ls-48-lg: 0.72px;
    --ddd-ls-56-lg: 0.84px;
    --ddd-ls-64-lg: 0.96px;
    --ddd-ls-72-lg: 1.08px;

    /* line height */
    --ddd-lh-120: 120%;
    --ddd-lh-140: 140%;
    --ddd-lh-150: 150%;
    --ddd-lh-170: 170%; /* long-form reading body copy */
    /* single-line UI: icon buttons, chips, badges, grid cells. Unitless so
       each child keeps the same ratio to its own font size */
    --ddd-lh-100: 1;

    /* spacing */
    --ddd-spacing-0: 0px;
    --ddd-spacing-1: 4px; /*  body default */
    --ddd-spacing-2: 8px;
    --ddd-spacing-3: 12px; /* h6 */
    --ddd-spacing-4: 16px; /* h5 */
    --ddd-spacing-5: 20px; /* h4 */
    --ddd-spacing-6: 24px; /* h3 */
    --ddd-spacing-7: 28px; /* h2 */
    --ddd-spacing-8: 32px; /* h1 */
    --ddd-spacing-9: 36px;
    --ddd-spacing-10: 40px;
    --ddd-spacing-11: 44px;
    --ddd-spacing-12: 48px;
    --ddd-spacing-13: 52px;
    --ddd-spacing-14: 56px;
    --ddd-spacing-15: 60px;
    --ddd-spacing-16: 64px;
    --ddd-spacing-17: 68px;
    --ddd-spacing-18: 72px;
    --ddd-spacing-19: 76px;
    --ddd-spacing-20: 80px;
    --ddd-spacing-21: 84px;
    --ddd-spacing-22: 88px;
    --ddd-spacing-23: 92px;
    --ddd-spacing-24: 96px;
    --ddd-spacing-25: 100px;
    --ddd-spacing-26: 104px;
    --ddd-spacing-27: 108px;
    --ddd-spacing-28: 112px;
    --ddd-spacing-29: 116px;
    --ddd-spacing-30: 120px;
    /* insets inside a grid cell that is a size container (crossword
       squares, game boards): a share of the cell's width, so marks and
       numbers stay in place as the cell grows or shrinks */
    --ddd-cell-inset-xs: 4cqi;
    --ddd-cell-inset-sm: 6cqi;
    --ddd-cell-inset-md: 10cqi;

    /* borders */
    --ddd-border-xs: 1px solid var(--ddd-theme-default-limestoneLight);
    --ddd-border-sm: 2px solid var(--ddd-theme-default-limestoneLight);
    --ddd-border-md: 3px solid var(--ddd-theme-default-limestoneLight);
    --ddd-border-lg: 4px solid var(--ddd-theme-default-limestoneLight);

    --ddd-border-size-xs: 1px;
    --ddd-border-size-sm: 2px;
    --ddd-border-size-md: 3px;
    --ddd-border-size-lg: 4px;

    --ddd-theme-header-border-thickness-0: 0px;
    --ddd-theme-header-border-thickness-xs: 1px;
    --ddd-theme-header-border-thickness-sm: 2px;
    --ddd-theme-header-border-thickness-md: 3px;
    --ddd-theme-header-border-thickness-lg: 4px;

    --ddd-theme-header-border-treatment-0: 0px;
    --ddd-theme-header-border-treatment-10p: 10%; /* good */
    --ddd-theme-header-border-treatment-25p: 25%; /* good */
    --ddd-theme-header-border-treatment-50p: 50%; /* good */
    --ddd-theme-header-border-treatment-75p: 75%;
    --ddd-theme-header-border-treatment-full: 100%; /* good */
    --ddd-theme-header-border-treatment-sm: 28px;
    --ddd-theme-header-border-treatment-md: 56px; /* good */
    --ddd-theme-header-border-treatment-lg: 84px; /* good */

    --ddd-theme-header-border-thickness: var(
      --ddd-theme-header-border-thickness-lg
    );
    --ddd-theme-header-border-color: var(--ddd-theme-primary);
    --ddd-theme-header-border-treatment: var(
      --ddd-theme-header-border-treatment-lg
    );

    /* ===========================================
       DROP ZONES
       Consistent drag-and-drop visual feedback
       =========================================== */
    --ddd-drop-zone-outline-color: var(--ddd-theme-default-skyBlue, #009dc7);
    --ddd-drop-zone-outline-width: 2px;
    --ddd-drop-zone-outline-style: dashed;
    --ddd-drop-zone-outline-offset: 4px;
    --ddd-drop-zone-background-color: var(
      --ddd-theme-default-skyLight,
      #ccf0ff
    );
    --ddd-drop-zone-radius: var(--ddd-radius-xs);

    /* ===========================================
       BOX SHADOWS
       Elevation system for depth and hierarchy
       Usage: box-shadow: var(--ddd-boxShadow-md);
       =========================================== */
    --ddd-boxShadow-0: 0px 0px 0px 0px rgba(0, 0, 0, 0); /* No shadow */
    --ddd-boxShadow-sm: light-dark(
        rgba(0, 3, 33, 0.1),
        rgba(150, 190, 230, 0.08)
      )
      0px 4px 8px 0px; /* Subtle elevation */
    --ddd-boxShadow-md: light-dark(
        rgba(0, 3, 33, 0.15),
        rgba(150, 190, 230, 0.1)
      )
      0px 8px 16px 0px; /* Standard elevation */
    --ddd-boxShadow-lg: light-dark(
        rgba(0, 3, 33, 0.2),
        rgba(150, 190, 230, 0.12)
      )
      0px 12px 24px 0px; /* High elevation */
    --ddd-boxShadow-xl: light-dark(
        rgba(0, 3, 33, 0.25),
        rgba(150, 190, 230, 0.14)
      )
      0px 16px 32px 0px; /* Maximum elevation */

    /* ===========================================
       BREAKPOINTS
       Generated from DDDBreakpoints in lib/DDDLayout.js (the source of truth).
       CSS custom properties do NOT work inside media queries, so these
       properties are for reading from JS (getComputedStyle) and documentation.
       In media queries, import DDDBreakpoints and interpolate the number with
       unsafeCSS. Sizes are named by width, not device, so the same scale
       works for the viewport (themes) or an element's own width (grid-plate).
       =========================================== */
    --ddd-breakpoint-sm: ${unsafeCSS(DDDBreakpoints.sm)}px; /* narrow, phones */
    --ddd-breakpoint-md: ${unsafeCSS(
      DDDBreakpoints.md,
    )}px; /* tablets, sidebar collapses below this */
    --ddd-breakpoint-lg: ${unsafeCSS(
      DDDBreakpoints.lg,
    )}px; /* sidebar + content column + gutters fit */
    --ddd-breakpoint-xl: ${unsafeCSS(DDDBreakpoints.xl)}px; /* wide desktop */

    /* ===========================================
       LAYOUT
       Shared vocabulary for constructing themes and layout elements.
       Primitives are scales; the --ddd-theme-* aliases are what a theme
       sets (or overrides) to describe its regions, matching the
       --ddd-theme-header-border-* pattern.
       Usage: max-width: var(--ddd-theme-content-width);
              width: var(--ddd-theme-sidebar-width);
       =========================================== */
    --ddd-content-width-sm: ${unsafeCSS(DDDContentWidths.sm)}px;
    --ddd-content-width-md: ${unsafeCSS(
      DDDContentWidths.md,
    )}px; /* de-facto theme default */
    --ddd-content-width-lg: ${unsafeCSS(DDDContentWidths.lg)}px;

    --ddd-sidebar-width-rail: var(--ddd-spacing-14); /* collapsed, icons only */
    --ddd-sidebar-width-sm: ${unsafeCSS(DDDSidebarWidths.sm)}px;
    --ddd-sidebar-width-md: ${unsafeCSS(
      DDDSidebarWidths.md,
    )}px; /* de-facto theme default */
    --ddd-sidebar-width-lg: ${unsafeCSS(DDDSidebarWidths.lg)}px;

    --ddd-container-width-md: ${unsafeCSS(DDDContainerWidths.md)}px;
    --ddd-container-width-lg: ${unsafeCSS(DDDContainerWidths.lg)}px;

    --ddd-theme-content-width: var(--ddd-content-width-md);
    --ddd-theme-sidebar-width: var(--ddd-sidebar-width-md);
    --ddd-theme-container-width: var(--ddd-container-width-md);
    --ddd-theme-layout-gutter: var(--ddd-spacing-6);

    /* grid: column gap and per-item spacing for grid-plate and card grids */
    --ddd-grid-gap: var(--ddd-spacing-4);
    --ddd-grid-item-spacing: var(--ddd-spacing-4);

    /* ===========================================
       BORDER RADIUS
       Corner rounding for consistent shape language
       Usage: border-radius: var(--ddd-radius-md);
       =========================================== */
    --ddd-radius-0: 0px; /* Sharp corners */
    --ddd-radius-xs: 4px; /* Subtle rounding */
    --ddd-radius-sm: 8px; /* Small rounding */
    --ddd-radius-md: 12px; /* Medium rounding */
    --ddd-radius-lg: 16px; /* Large rounding */
    --ddd-radius-xl: 20px; /* Extra large rounding */
    --ddd-radius-rounded: 100px; /* Pill shape */
    --ddd-radius-circle: 100%; /* Perfect circle */

    /* ===========================================
       GRADIENTS
       Pre-defined gradient patterns for consistent theming
       Usage: background: var(--ddd-theme-default-gradient-navBar);
       =========================================== */
    --ddd-theme-default-gradient-navBar: linear-gradient(
      90deg,
      rgb(0, 30, 68) 0%,
      rgb(0, 30, 68) 31%,
      rgb(30, 64, 124) 76%,
      rgb(0, 3, 33) 100%
    );
    --ddd-theme-default-gradient-footer: linear-gradient(
      rgb(30, 64, 124) 0%,
      rgb(0, 30, 68) 65%,
      rgb(0, 30, 68) 100%
    );
    --ddd-theme-default-gradient-newsFeature: linear-gradient(
      360deg,
      rgb(30, 64, 124) 20%,
      rgb(0, 156, 222) 100%
    );
    --ddd-theme-default-gradient-buttons: linear-gradient(
      rgb(0, 156, 222) 0%,
      rgb(30, 64, 124) 85%
    );
    --ddd-theme-default-gradient-hero: linear-gradient(
      360deg,
      rgba(0, 30, 68, 0.8) 0%,
      rgba(0, 30, 68, 0.4) 50%,
      rgba(0, 3, 33, 0) 100%
    );
    --ddd-theme-default-gradient-hero2: linear-gradient(
      360deg,
      rgb(0, 30, 68) 0%,
      rgba(0, 30, 68, 0.4) 50%,
      rgba(0, 3, 33, 0) 100%
    );
    --ddd-theme-default-gradient-antihero: linear-gradient(
      180deg,
      rgba(0, 30, 68, 0.8) 0%,
      rgba(0, 30, 68, 0.4) 50%,
      rgba(0, 3, 33, 0) 100%
    );
    --ddd-theme-default-gradient-antihero2: linear-gradient(
      180deg,
      rgb(0, 30, 68) 0%,
      rgba(0, 30, 68, 0.4) 50%,
      rgba(0, 3, 33, 0) 100%
    );

    /* ===========================================
       ICON SIZING
       Standard icon dimensions for consistent UI
       Usage: width: var(--ddd-icon-md); height: var(--ddd-icon-md);
       =========================================== */
    --ddd-icon-4xs: 16px; /* Ultra-tiny icons (micro indicators, status dots) */
    --ddd-icon-3xs: 20px; /* Tiny icons (badges, indicators) */
    --ddd-icon-xxs: 24px; /* Small inline icons */
    --ddd-icon-xs: 32px; /* Default inline icons */
    --ddd-icon-sm: 40px; /* Button icons */
    --ddd-icon-md: 48px; /* Navigation icons */
    --ddd-icon-lg: 56px; /* Header icons */
    --ddd-icon-xl: 64px; /* Feature icons */
    --ddd-icon-2xl: 72px; /* Hero icons */
    --ddd-icon-3xl: 84px; /* Large decorative icons */
    --ddd-icon-4xl: 96px; /* Massive hero icons */

    /* ===========================================
       Z-INDEX SCALE
       Layering system for proper element stacking, lowest to highest.
       Each layer must sit above the one before it: a tooltip or popover
       opened from inside a modal has to render on top of that modal.
       Pick the token by what the element is, not by its number, and keep
       a deliberate order inside a layer with calc(var(--ddd-z-toast) + n).
       Role by role: docs/stacking-order.md
       Usage: z-index: var(--ddd-z-modal);
       =========================================== */
    --ddd-z-base: 0; /* Base layer */
    --ddd-z-dropdown: 100; /* Dropdown menus */
    --ddd-z-sticky: 200; /* Sticky positioned elements */
    --ddd-z-overlay: 300; /* Background overlays */
    --ddd-z-modal: 10000; /* Modal dialogs and critical UI */
    --ddd-z-tooltip: 10100; /* Tooltips and popovers, above modals */
    --ddd-z-toast: 100000000; /* Always on top: toasts and the system UI beside them */

    /* ===========================================
       OPACITY SCALE
       Standardized transparency values (base 4)
       Usage: opacity: var(--ddd-opacity-60);
       =========================================== */
    --ddd-opacity-0: 0; /* Fully transparent */
    --ddd-opacity-20: 0.2; /* Very light */
    --ddd-opacity-40: 0.4; /* Light */
    --ddd-opacity-60: 0.6; /* Medium */
    --ddd-opacity-80: 0.8; /* Strong */
    --ddd-opacity-100: 1; /* Fully opaque */

    /* ===========================================
       BACKDROP
       The scrim behind a modal dialog or bottom sheet
       Usage: dialog::backdrop { background-color: var(--ddd-backdrop); }
       =========================================== */
    --ddd-backdrop: rgb(0 3 33 / 0.6);

    /* ===========================================
       ANIMATION TIMING
       Standard animation and transition durations
       Usage: transition: all var(--ddd-duration-normal) var(--ddd-timing-ease);
       =========================================== */
    --ddd-duration-fast: 150ms; /* Quick interactions (2x speed) */
    --ddd-duration-normal: 300ms; /* Standard transitions */
    --ddd-duration-slow: 600ms; /* Slow transitions (1/2 speed) */
    --ddd-timing-ease: cubic-bezier(
      0.4,
      0,
      0.2,
      1
    ); /* Material design easing */
    /* easing by intent: things arriving decelerate, things leaving
       accelerate, emphasized is for larger moves that should feel deliberate */
    --ddd-timing-enter: cubic-bezier(
      0,
      0,
      0.2,
      1
    ); /* decelerate, elements entering */
    --ddd-timing-exit: cubic-bezier(
      0.4,
      0,
      1,
      1
    ); /* accelerate, elements leaving */
    --ddd-timing-emphasized: cubic-bezier(
      0.2,
      0,
      0,
      1
    ); /* large or deliberate moves */
    --ddd-timing-linear: linear; /* progress, spinners, continuous loops */
    /* for prefers-reduced-motion: near-zero rather than 0ms so transitionend
       still fires for code that waits on it */
    --ddd-duration-reduced: 0.01ms;

    /* ===========================================
       FOCUS SYSTEM
       Standardized focus indicators for accessibility
       Usage: outline: var(--ddd-focus-ring); outline-offset: var(--ddd-focus-offset);
       =========================================== */
    /* link blue on light surfaces, linkLight on dark ones: the dark blue
       ring is under 3:1 against dark pages (WCAG 1.4.11) */
    --ddd-focus-ring: 2px solid
      light-dark(
        var(--ddd-theme-default-link),
        var(--ddd-theme-default-linkLight)
      ); /* Focus ring style */
    --ddd-focus-offset: 2px; /* Focus ring offset distance */

    /* ===========================================
       TEXT FIELD HEIGHTS
       Standard heights for single-line inputs and selects;
       use as minimums for multi-line textareas
       Usage: height: var(--ddd-textfield-height-md);
       =========================================== */
    --ddd-textfield-height-sm: 40px; /* compact - clears the WCAG 2.5.8 AA 24px minimum */
    --ddd-textfield-height-md: 48px; /* default - 48px tap target, clears the WCAG 2.5.5 AAA 44px minimum */
    --ddd-textfield-height-lg: 56px; /* large - Material standard field height */

    /* ===========================================
       CONTROL SIZES AND TOUCH TARGETS
       Heights for buttons and other single-line controls. sm/md/lg match the
       text field heights so a button lines up with the field beside it.
       Interactive targets should never be smaller than --ddd-target-min.
       A control built to the touch target (a mobile menu button, a round
       footer button) takes --ddd-target-comfortable for its height, and for
       its width too when it is a square or a circle: 44px sits between sm
       and md, so it is named for what it is instead of a size letter.
       Usage: min-height: var(--ddd-control-height-md);
              min-width: var(--ddd-target-min);
              height: var(--ddd-target-comfortable, 44px);
       =========================================== */
    --ddd-control-height-xs: 32px; /* dense toolbars only */
    --ddd-control-height-sm: 40px; /* matches --ddd-textfield-height-sm */
    --ddd-control-height-md: 48px; /* default, matches --ddd-textfield-height-md */
    --ddd-control-height-lg: 56px; /* matches --ddd-textfield-height-lg */
    --ddd-target-min: 24px; /* WCAG 2.5.8 AA minimum target size */
    --ddd-target-comfortable: 44px; /* WCAG 2.5.5 AAA, preferred for touch; also the height of a control sized to the touch target */

    /* component tokens: a design system can say cards are square while
       buttons are pills. Each defaults to what the element used before the
       token existed, so nothing changes until a bridge maps one. Blocks
       with a deliberate design of their own (stop-note) have none. */
    --ddd-card-radius: var(--ddd-radius-xl);
    --ddd-card-padding: var(--ddd-surface-padding, var(--ddd-spacing-4));
    --ddd-card-border-width: var(--ddd-border-size-sm);
    --ddd-card-shadow: var(--ddd-boxShadow-sm);
    --ddd-card-background: light-dark(
      var(--ddd-theme-default-white),
      var(--ddd-theme-default-coalyGray)
    );
    --ddd-control-radius: var(--ddd-radius-xs);
    /* control height has no DDD value: buttons size themselves by padding,
       as they always have. initial leaves it unset so var() fallbacks
       apply; a bridge sets it when its system fixes button height. */
    --ddd-control-height: initial;
    --ddd-tag-radius: var(--ddd-radius-rounded);

    /* ===========================================
       DENSITY (semantic spacing)
       Named roles for the spacing a design system tunes: surface padding,
       the gap between stacked blocks, inline gaps, control padding. Each
       defaults to the DDD scale step blocks already use, so nothing moves
       until a design system bridge answers it; the scales stay fixed.
       Usage: padding: var(--ddd-surface-padding);
              margin-block: var(--ddd-stack-gap);
       =========================================== */
    --ddd-surface-padding: var(
      --ddd-spacing-4
    ); /* cards, callouts, collapse bodies */
    --ddd-surface-padding-lg: var(
      --ddd-spacing-6
    ); /* hero and feature surfaces */
    --ddd-stack-gap: var(--ddd-spacing-4); /* space between stacked blocks */
    --ddd-inline-gap: var(
      --ddd-spacing-2
    ); /* icon and label, button groups, chips */
    --ddd-control-padding-inline: var(--ddd-spacing-4); /* buttons and inputs */

    /* ===========================================
       MEDIA CONTROL
       The round play / pause button laid over decorative background
       motion, such as a hero video. Motion that plays on its own for more
       than five seconds needs a visible way to stop it (WCAG 2.2.2).
       Usage: inline-size: var(--ddd-media-control-size);
              inset-inline-end: var(--ddd-media-control-inset);
       =========================================== */
    --ddd-media-control-size: var(--ddd-control-height-md);
    --ddd-media-control-bg: var(--ddd-theme-default-navy80);
    --ddd-media-control-bg-hover: var(--ddd-theme-default-nittanyNavy);
    --ddd-media-control-color: var(--ddd-theme-default-white);
    --ddd-media-control-border: 2px solid var(--ddd-theme-default-white65);
    --ddd-media-control-focus-ring: 3px solid
      var(--ddd-theme-default-keystoneYellow);
    --ddd-media-control-inset: var(--ddd-spacing-4);
    --ddd-media-control-radius: var(--ddd-radius-circle);

    /* ===========================================
       INTERACTION STATES
       Opacity of a state layer drawn over a control (usually currentColor)
       for hover / focus / pressed / selected, plus the disabled opacity.
       Disabled matches the 0.5 the monorepo already uses.
       Usage: opacity: var(--ddd-state-disabled-opacity);
       =========================================== */
    --ddd-state-hover-opacity: 0.08;
    --ddd-state-focus-opacity: 0.12;
    --ddd-state-pressed-opacity: 0.12;
    --ddd-state-selected-opacity: 0.16;
    --ddd-state-disabled-opacity: 0.5;

    /* ===========================================
       READING MEASURE
       Comfortable line lengths for running text, in characters.
       Usage: max-width: var(--ddd-theme-measure);
       Opt-in for authored content: data-measure (or data-measure="sm|md|lg")
       on a block of running text or on the container around it.
       =========================================== */
    --ddd-measure-sm: 45ch;
    --ddd-measure-md: 65ch; /* default for body copy */
    --ddd-measure-lg: 80ch;
    --ddd-theme-measure: var(--ddd-measure-md);

    /* ===========================================
       EYEBROW
       A short label above a heading (kicker). Mark it up as a p with
       data-eyebrow inside an hgroup with the heading, so it stays out of
       the document outline. Letter spacing is its own value because the
       --ddd-ls-* steps are tuned for mixed case and read tight in uppercase.
       On a dark surface, set --ddd-eyebrow-color to
       var(--ddd-eyebrow-color-on-dark).
       Usage: <p data-eyebrow>For the glory</p>
       =========================================== */
    --ddd-eyebrow-font-family: var(--ddd-font-navigation);
    --ddd-eyebrow-font-size: var(--ddd-font-size-4xs);
    --ddd-eyebrow-font-weight: var(--ddd-font-weight-bold);
    --ddd-eyebrow-letter-spacing: 0.12em;
    /* small uppercase labels (block type labels, chips, tags): half the
       eyebrow's tracking, for text that sits inside a component */
    --ddd-label-letter-spacing: 0.06em;
    --ddd-eyebrow-line-height: var(--ddd-lh-120);
    --ddd-eyebrow-text-transform: uppercase;
    --ddd-eyebrow-color: light-dark(
      var(--ddd-theme-default-beaverBlue),
      var(--ddd-theme-default-pughBlue)
    );
    --ddd-eyebrow-color-on-dark: var(--ddd-theme-default-pughBlue);
    --ddd-eyebrow-gap: var(--ddd-spacing-2);

    /* ===========================================
       ASPECT RATIOS
       Usage: aspect-ratio: var(--ddd-aspect-video);
       =========================================== */
    --ddd-aspect-video: 16 / 9;
    --ddd-aspect-standard: 4 / 3;
    --ddd-aspect-square: 1 / 1;

    /* ===========================================
       LOADING / SKELETON
       Placeholders shown while content loads, so the layout holds its shape
       and nothing jumps when the real content arrives. Put aria-busy="true"
       on the region and one role="status" line that says what is loading;
       the skeleton blocks themselves are presentational.
       Usage: <span data-skeleton="text"></span>
              <span data-skeleton="media"></span>
       =========================================== */
    --ddd-skeleton-base: light-dark(
      var(--ddd-theme-default-limestoneLight),
      var(--ddd-theme-default-slateGray)
    );
    --ddd-skeleton-shine: light-dark(
      var(--ddd-theme-default-limestoneMaxLight),
      rgba(150, 190, 230, 0.25)
    );
    --ddd-skeleton-radius: var(--ddd-radius-xs);
    --ddd-skeleton-duration: 1.4s;
    --ddd-skeleton-text-height: 0.8em;

    /* ===========================================
       RANGE PIN LIFT
       The track of a scrubber bends up into a bump under its pin while
       the pin is grabbed (pointer down or keyboard focus), so you can see
       where you are and that you have hold of it, and on touch the bump
       shows above the fingertip. Space for the bump is always reserved so
       nothing jumps. For long-track scrubbers only (media seek bars), not
       short sliders, settings, or read-only progress.
       Usage: <simple-range-input lift></simple-range-input>
       A design system without a lift sets --ddd-range-lift-height and
       --ddd-range-lift-height-coarse to 0px.
       =========================================== */
    --ddd-range-lift-height: var(--ddd-spacing-3); /* fine pointers */
    --ddd-range-lift-height-coarse: var(
      --ddd-spacing-6
    ); /* touch: clears a fingertip */
    --ddd-range-lift-width: var(--ddd-spacing-16); /* width of the bump */
    --ddd-range-lift-rest: 0; /* share of the lift shown at rest, 0 to 1 */
    --ddd-range-lift-duration: var(--ddd-duration-fast); /* rise and settle */

    --simple-modal-content-container-color: light-dark(
      var(--ddd-primary-4),
      var(--ddd-accent-6)
    );
    --simple-modal-content-container-background: light-dark(
      var(--ddd-accent-6),
      var(--ddd-primary-4)
    );

    --simple-tooltip-opacity: 1;
    --simple-tooltip-delay-in: 0;
    --simple-tooltip-duration-in: 300ms;
    --simple-tooltip-duration-out: 0;
    --simple-tooltip-border-radius: 0;
    --simple-tooltip-font-size: var(--ddd-font-size-4xs);
  }
`;
// global styles from the design system. Not a reset so much as how DDD likes to present defaults
export const DDDGlobalStyles = css`
  /* smooth in-page scrolling only for people who have not asked for less
     motion; with it, Tab and skip links jump straight to their target */
  @media (prefers-reduced-motion: no-preference) {
    :root {
      scroll-behavior: smooth;
    }
  }
  :root {
    color-scheme: light dark;
    font-family: var(--ddd-font-primary);
    font-size: var(--ddd-theme-body-font-size);
    font-weight: var(--ddd-font-weight-regular);
    letter-spacing: normal;
  }
  /* a site's own light / dark choice wins over the system's, all the way
     out to the window (the system can be dark while the site is light).
     A theme whose reader picked a page colour (Text settings) draws in that
     page's scheme instead, so its own title and menu stay readable on it
     (haxtheweb/issues#3542 I2) */
  :root:has(> body.dark-mode),
  body.dark-mode .haxcms-theme-element:not([reading-page]),
  body.dark-mode {
    color-scheme: only dark;
  }
  :root:has(> body.light-mode),
  body.light-mode .haxcms-theme-element:not([reading-page]),
  body.light-mode {
    color-scheme: only light;
  }
  /* a footnote whose element has not loaded (or never will) still reads as
     a note where it was written, instead of running into the sentence */
  a11y-footnote:not(:defined) {
    font-size: 0.85em;
  }
  a11y-footnote:not(:defined)::before {
    content: " [";
  }
  a11y-footnote:not(:defined)::after {
    content: "]";
  }
`;
/* Data Attributes used by HAX */
/* Data Attributes used by HAX, in two parts around DDDSkeleton so the
   page-level sheet keeps the original rule order */
const DDDDataAttributesStart = css`
  /* width: a share of the column, but never so wide that the block plus its
     own side margins runs past it. --ddd-width-gutter is both side margins
     together. The data-margin and data-float-position rules set it; it is
     reset here because custom properties inherit, so a block never subtracts
     the margin of the block it sits in. */
  @media (min-width: 600px) {
    [data-width] {
      --ddd-width-gutter: 0px;
    }
    [data-width="25"] {
      width: min(25%, 100% - var(--ddd-width-gutter));
    }
    [data-width="50"] {
      width: min(50%, 100% - var(--ddd-width-gutter));
    }
    [data-width="75"] {
      width: min(75%, 100% - var(--ddd-width-gutter));
    }
    [data-width="100"] {
      width: calc(100% - var(--ddd-width-gutter));
    }
    /* padding stays inside a full-width block that sizes by content box */
    [data-width="100"][data-padding] {
      box-sizing: border-box;
    }
  }

  /* center takes no room, so unlike the other spacing it applies on small
     screens too. Images and frames are inline, and auto margins only center a
     block-level box; blocks that are inline by default do the same in their
     own :host([data-margin="center"]) */
  [data-float-position="center"] {
    margin-inline: auto;
  }
  img[data-float-position="center"],
  :is(img, iframe)[data-margin="center"] {
    display: block;
  }
  /* simple-img writes display: inline-block in its own style attribute */
  simple-img[data-margin="center"] {
    display: block !important;
  }

  /* Float positioning for larger devices */
  @media (min-width: 1440px) {
    [data-float-position="left"] {
      float: left;
      margin: var(--ddd-spacing-8) var(--ddd-spacing-8) 0 var(--ddd-spacing-4);
      --ddd-width-gutter: calc(var(--ddd-spacing-8) + var(--ddd-spacing-4));
    }
    [data-float-position="right"] {
      float: right;
      margin: var(--ddd-spacing-8) var(--ddd-spacing-4) 0 var(--ddd-spacing-8);
      --ddd-width-gutter: calc(var(--ddd-spacing-8) + var(--ddd-spacing-4));
    }
    [data-hax-ray][data-float-position]:focus-within::after,
    [data-hax-ray][data-float-position]:hover::after {
      content: "Floating item";
      position: absolute;
      white-space: nowrap;
      font-style: normal;
      position: absolute;
      padding: var(--ddd-spacing-1) var(--ddd-spacing-2);
      color: var(--ddd-theme-font-color, var(--ddd-theme-default-white, #fff));
      background-color: var(--ddd-theme-default-info, rgba(175, 184, 193, 0.2));
      font-size: var(--ddd-theme-body-font-size);
      font-weight: var(--ddd-font-weight-regular);
      border-radius: var(--ddd-radius-xs);
      right: var(--ddd-spacing-4);
      left: unset;
      margin-top: -16px;
    }
    [data-hax-ray][data-float-position="left"]:focus-within::after,
    [data-hax-ray][data-float-position="left"]:hover::after {
      left: var(--ddd-spacing-4);
      right: unset;
    }
  }

  /* basic text operations, not DDD specific persay */
  [data-text-align="left"] {
    text-align: left;
  }
  [data-text-align="center"] {
    text-align: center;
  }
  [data-text-align="right"] {
    text-align: right;
  }
  [data-text-align="justify"] {
    text-align: justify;
  }
`;
/* Loading skeleton placeholders: data-skeleton="text|media|circle".
   Opt-in: part of the page-level sheet (DDDAllStyles) so authored
   content keeps working; an element that renders skeletons in its own
   shadow DOM adds DDDSkeleton to its styles. */
export const DDDSkeleton = css`
  /* skeleton placeholders while content loads, see LOADING tokens */
  [data-skeleton] {
    display: block;
    background-color: var(--ddd-skeleton-base);
    background-image: linear-gradient(
      90deg,
      transparent 0%,
      var(--ddd-skeleton-shine) 50%,
      transparent 100%
    );
    background-size: 200% 100%;
    background-repeat: no-repeat;
    border-radius: var(--ddd-skeleton-radius);
    color: transparent;
    animation: ddd-skeleton var(--ddd-skeleton-duration) var(--ddd-timing-ease)
      infinite;
  }
  [data-skeleton="text"] {
    height: var(--ddd-skeleton-text-height);
    margin-block: calc((1lh - var(--ddd-skeleton-text-height)) / 2);
  }
  [data-skeleton="media"] {
    aspect-ratio: var(--ddd-aspect-video);
    max-width: 100%;
  }
  [data-skeleton="circle"] {
    aspect-ratio: var(--ddd-aspect-square);
    border-radius: var(--ddd-radius-circle);
  }
  @keyframes ddd-skeleton {
    from {
      background-position: 150% 0;
    }
    to {
      background-position: -50% 0;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    [data-skeleton] {
      animation: none;
      background-image: none;
    }
  }
`;
const DDDDataAttributesEnd = css`
  /* eyebrow: short uppercase label above a heading, see EYEBROW tokens */
  [data-eyebrow] {
    font-family: var(--ddd-eyebrow-font-family);
    font-size: var(--ddd-eyebrow-font-size);
    font-weight: var(--ddd-eyebrow-font-weight);
    letter-spacing: var(--ddd-eyebrow-letter-spacing);
    line-height: var(--ddd-eyebrow-line-height);
    text-transform: var(--ddd-eyebrow-text-transform);
    color: var(--ddd-eyebrow-color);
    margin: 0 0 var(--ddd-eyebrow-gap);
  }
  [data-eyebrow="slash"]::after {
    content: " //";
    opacity: var(--ddd-opacity-80);
  }
  [data-eyebrow] + :is(h1, h2, h3, h4, h5, h6) {
    margin-top: 0;
  }

  /* reading measure: opt-in cap on line length, see READING MEASURE tokens.
     On a block of running text it caps that block. On a container it caps
     the running text directly inside it; media, tables and grids keep the
     full width. Nothing is capped unless the attribute is set. */
  :is(p, ul, ol, dl, blockquote, h1, h2, h3, h4, h5, h6)[data-measure],
  [data-measure] > :is(p, ul, ol, dl, blockquote, h1, h2, h3, h4, h5, h6) {
    max-width: var(--ddd-theme-measure);
  }
  [data-measure="sm"] {
    --ddd-theme-measure: var(--ddd-measure-sm);
  }
  [data-measure="md"] {
    --ddd-theme-measure: var(--ddd-measure-md);
  }
  [data-measure="lg"] {
    --ddd-theme-measure: var(--ddd-measure-lg);
  }

  [data-primary] {
    --lowContrast-override: unset;
    --ddd-theme-bgContrast: unset;
    --ddd-theme-primary: var(--ddd-primary-0);
  }
  [data-primary="0"] {
    --ddd-theme-primary: var(--ddd-primary-0);
    --ddd-theme-on-primary: var(--ddd-primary-0-on);
    --lowContrast-override: var(--ddd-primary-0-on);
  }
  [data-primary="1"] {
    --ddd-theme-primary: var(--ddd-primary-1);
    --ddd-theme-on-primary: var(--ddd-primary-1-on);
    --ddd-theme-bgContrast: var(--ddd-primary-1-on);
  }
  [data-primary="2"] {
    --ddd-theme-primary: var(--ddd-primary-2);
    --ddd-theme-on-primary: var(--ddd-primary-2-on);
    --ddd-theme-bgContrast: var(--ddd-primary-2-on);
  }
  [data-primary="3"] {
    --ddd-theme-primary: var(--ddd-primary-3);
    --ddd-theme-on-primary: var(--ddd-primary-3-on);
    --ddd-theme-bgContrast: var(--ddd-primary-3-on);
  }
  [data-primary="4"] {
    --ddd-theme-primary: var(--ddd-primary-4);
    --ddd-theme-on-primary: var(--ddd-primary-4-on);
    --ddd-theme-bgContrast: var(--ddd-primary-4-on);
  }
  [data-primary="5"] {
    --ddd-theme-primary: var(--ddd-primary-5);
    --ddd-theme-on-primary: var(--ddd-primary-5-on);
    --lowContrast-override: var(--ddd-primary-5-on);
  }
  [data-primary="6"] {
    --ddd-theme-primary: var(--ddd-primary-6);
    --ddd-theme-on-primary: var(--ddd-primary-6-on);
    --ddd-theme-bgContrast: var(--ddd-primary-6-on);
  }
  [data-primary="7"] {
    --ddd-theme-primary: var(--ddd-primary-7);
    --ddd-theme-on-primary: var(--ddd-primary-7-on);
    --lowContrast-override: var(--ddd-primary-7-on);
  }
  [data-primary="8"] {
    --ddd-theme-primary: var(--ddd-primary-8);
    --ddd-theme-on-primary: var(--ddd-primary-8-on);
    --lowContrast-override: var(--ddd-primary-8-on);
  }
  [data-primary="9"] {
    --ddd-theme-primary: var(--ddd-primary-9);
    --ddd-theme-on-primary: var(--ddd-primary-9-on);
    --lowContrast-override: var(--ddd-primary-9-on);
  }
  [data-primary="10"] {
    --ddd-theme-primary: var(--ddd-primary-10);
    --ddd-theme-on-primary: var(--ddd-primary-10-on);
    --lowContrast-override: var(--ddd-primary-10-on);
  }
  [data-primary="11"] {
    --ddd-theme-primary: var(--ddd-primary-11);
    --ddd-theme-on-primary: var(--ddd-primary-11-on);
    --ddd-theme-bgContrast: var(--ddd-primary-11-on);
  }
  [data-primary="12"] {
    --ddd-theme-primary: var(--ddd-primary-12);
    --ddd-theme-on-primary: var(--ddd-primary-12-on);
    --lowContrast-override: var(--ddd-primary-12-on);
  }
  [data-primary="13"] {
    --ddd-theme-primary: var(--ddd-primary-13);
    --ddd-theme-on-primary: var(--ddd-primary-13-on);
    --ddd-theme-bgContrast: var(--ddd-primary-13-on);
  }
  [data-primary="14"] {
    --ddd-theme-primary: var(--ddd-primary-14);
    --ddd-theme-on-primary: var(--ddd-primary-14-on);
    --lowContrast-override: var(--ddd-primary-14-on);
  }
  [data-primary="15"] {
    --ddd-theme-primary: var(--ddd-primary-15);
    --ddd-theme-on-primary: var(--ddd-primary-15-on);
    --lowContrast-override: var(--ddd-primary-15-on);
  }
  [data-primary="16"] {
    --ddd-theme-primary: var(--ddd-primary-16);
    --ddd-theme-on-primary: var(--ddd-primary-16-on);
    --lowContrast-override: var(--ddd-primary-16-on);
  }
  [data-primary="17"] {
    --ddd-theme-primary: var(--ddd-primary-17);
    --ddd-theme-on-primary: var(--ddd-primary-17-on);
    --lowContrast-override: var(--ddd-primary-17-on);
  }
  [data-primary="18"] {
    --ddd-theme-primary: var(--ddd-primary-18);
    --ddd-theme-on-primary: var(--ddd-primary-18-on);
    --lowContrast-override: var(--ddd-primary-18-on);
  }
  [data-primary="19"] {
    --ddd-theme-primary: var(--ddd-primary-19);
    --ddd-theme-on-primary: var(--ddd-primary-19-on);
    --ddd-theme-bgContrast: var(--ddd-primary-19-on);
  }
  [data-primary="20"] {
    --ddd-theme-primary: var(--ddd-primary-20);
    --ddd-theme-on-primary: var(--ddd-primary-20-on);
    --ddd-theme-bgContrast: var(--ddd-primary-20-on);
  }
  [data-primary="21"] {
    --ddd-theme-primary: var(--ddd-primary-21);
    --ddd-theme-on-primary: var(--ddd-primary-21-on);
    --lowContrast-override: var(--ddd-primary-21-on);
  }
  [data-primary="22"] {
    --ddd-theme-primary: var(--ddd-primary-22);
    --ddd-theme-on-primary: var(--ddd-primary-22-on);
    --ddd-theme-bgContrast: var(--ddd-primary-22-on);
  }
  [data-primary="23"] {
    --ddd-theme-primary: var(--ddd-primary-23);
    --ddd-theme-on-primary: var(--ddd-primary-23-on);
    --ddd-theme-bgContrast: var(--ddd-primary-23-on);
  }
  [data-primary="24"] {
    --ddd-theme-primary: var(--ddd-primary-24);
    --ddd-theme-on-primary: var(--ddd-primary-24-on);
    --ddd-theme-bgContrast: var(--ddd-primary-24-on);
  }
  [data-primary="25"] {
    --ddd-theme-primary: var(--ddd-primary-25);
    --ddd-theme-on-primary: var(--ddd-primary-25-on);
    --ddd-theme-bgContrast: var(--ddd-primary-25-on);
  }
  /* palette colors as a primary color: the color follows the active palette
     (and design system), so swapping either restyles the content live. A
     heading takes a shade of the palette color that keeps 4.5:1 on the page
     in light and dark. */
  [data-primary="palette-1"] {
    --ddd-theme-primary: var(--ddd-palette-color-1);
    --ddd-theme-on-primary: var(--ddd-palette-text-color-1);
    --ddd-theme-bgContrast: var(--ddd-palette-text-color-1);
  }
  [data-primary="palette-2"] {
    --ddd-theme-primary: var(--ddd-palette-color-2);
    --ddd-theme-on-primary: var(--ddd-palette-text-color-2);
    --ddd-theme-bgContrast: var(--ddd-palette-text-color-2);
  }
  [data-primary="palette-3"] {
    --ddd-theme-primary: var(--ddd-palette-color-3);
    --ddd-theme-on-primary: var(--ddd-palette-text-color-3);
    --ddd-theme-bgContrast: var(--ddd-palette-text-color-3);
  }
  [data-primary="palette-4"] {
    --ddd-theme-primary: var(--ddd-palette-color-4);
    --ddd-theme-on-primary: var(--ddd-palette-text-color-4);
    --ddd-theme-bgContrast: var(--ddd-palette-text-color-4);
  }
  [data-primary="palette-5"] {
    --ddd-theme-primary: var(--ddd-palette-color-5);
    --ddd-theme-on-primary: var(--ddd-palette-text-color-5);
    --ddd-theme-bgContrast: var(--ddd-palette-text-color-5);
  }
  [data-primary="palette-6"] {
    --ddd-theme-primary: var(--ddd-palette-color-6);
    --ddd-theme-on-primary: var(--ddd-palette-text-color-6);
    --ddd-theme-bgContrast: var(--ddd-palette-text-color-6);
  }
  [data-primary="palette-7"] {
    --ddd-theme-primary: var(--ddd-palette-color-7);
    --ddd-theme-on-primary: var(--ddd-palette-text-color-7);
    --ddd-theme-bgContrast: var(--ddd-palette-text-color-7);
  }
  :is(h1, h2, h3, h4, h5, h6)[data-primary^="palette-"] {
    color: light-dark(
      color-mix(in oklab, var(--ddd-theme-primary) 50%, #000000),
      color-mix(in oklab, var(--ddd-theme-primary) 40%, #ffffff)
    );
  }

  /* accent color */
  [data-accent] {
    --ddd-theme-colorContrast: black;
  }
  [data-accent="0"] {
    --ddd-theme-accent: var(--ddd-accent-0);
  }
  [data-accent="1"] {
    --ddd-theme-accent: var(--ddd-accent-1);
  }
  [data-accent="2"] {
    --ddd-theme-accent: var(--ddd-accent-2);
  }
  [data-accent="3"] {
    --ddd-theme-accent: var(--ddd-accent-3);
  }
  [data-accent="4"] {
    --ddd-theme-accent: var(--ddd-accent-4);
  }
  [data-accent="5"] {
    --ddd-theme-accent: var(--ddd-accent-5);
  }
  [data-accent="6"] {
    --ddd-theme-accent: var(--ddd-accent-6);
  }
  [data-accent="7"] {
    --ddd-theme-accent: var(--ddd-accent-7);
  }
  [data-accent="8"] {
    --ddd-theme-accent: var(--ddd-accent-8);
  }
  [data-accent="9"] {
    --ddd-theme-accent: var(--ddd-accent-9);
  }
  [data-accent="10"] {
    --ddd-theme-accent: var(--ddd-accent-10);
  }
  [data-accent="11"] {
    --ddd-theme-accent: var(--ddd-accent-11);
  }
  [data-accent="12"] {
    --ddd-theme-accent: var(--ddd-accent-12);
  }
  [data-accent="13"] {
    --ddd-theme-accent: var(--ddd-accent-13);
  }
  [data-accent="14"] {
    --ddd-theme-accent: var(--ddd-accent-14);
  }

  [data-primary="19"][data-accent="11"],
  [data-primary="11"][data-accent="11"] {
    --lowContrast-override: black;
  }

  /* font family */

  [data-font-family="primary"] {
    font-family: var(--ddd-font-primary);
  }
  [data-font-family="secondary"] {
    font-family: var(--ddd-font-secondary);
  }
  [data-font-family="navigation"] {
    font-family: var(--ddd-font-navigation);
  }

  /* font weight */

  [data-font-weight="light"] {
    font-weight: var(--ddd-font-weight-light);
  }
  [data-font-weight="regular"] {
    font-weight: var(--ddd-font-weight-regular);
  }
  [data-font-weight="medium"] {
    font-weight: var(--ddd-font-weight-medium);
  }
  [data-font-weight="bold"] {
    font-weight: var(--ddd-font-weight-bold);
  }
  [data-font-weight="black"] {
    font-weight: var(--ddd-font-weight-black);
  }

  /* font size */
  /* normal line height if we are letting use mess w/ font size */
  [data-font-size] {
    line-height: normal;
  }
  [data-font-size="6xs"] {
    font-size: var(--ddd-font-size-6xs);
  }
  [data-font-size="5xs"] {
    font-size: var(--ddd-font-size-5xs);
  }
  [data-font-size="4xs"] {
    font-size: var(--ddd-font-size-4xs);
  }
  [data-font-size="3xs"] {
    font-size: var(--ddd-font-size-3xs);
  }
  [data-font-size="xxs"] {
    font-size: var(--ddd-font-size-xxs);
  }
  [data-font-size="xs"] {
    font-size: var(--ddd-font-size-xs);
  }
  [data-font-size="s"] {
    font-size: var(--ddd-font-size-s);
  }
  [data-font-size="ms"] {
    font-size: var(--ddd-font-size-ms);
  }
  [data-font-size="m"] {
    font-size: var(--ddd-font-size-m);
  }
  [data-font-size="ml"] {
    font-size: var(--ddd-font-size-ml);
  }
  [data-font-size="l"] {
    font-size: var(--ddd-font-size-l);
  }
  [data-font-size="xl"] {
    font-size: var(--ddd-font-size-xl);
  }
  [data-font-size="xxl"] {
    font-size: var(--ddd-font-size-xxl);
  }
  [data-font-size="3xl"] {
    font-size: var(--ddd-font-size-3xl);
  }
  [data-font-size="4xl"] {
    font-size: var(--ddd-font-size-4xl);
  }
  [data-font-size="type1-s"] {
    font-size: var(--ddd-font-size-type1-s);
  }
  [data-font-size="type1-m"] {
    font-size: var(--ddd-font-size-type1-m);
  }
  [data-font-size="type1-l"] {
    font-size: var(--ddd-font-size-type1-l);
  }
  /* centered at every width */
  [data-margin="center"] {
    margin-left: auto;
    margin-right: auto;
    --ddd-width-gutter: 0px;
  }
  /* padding spacing in content, only apply above small screens */
  @media (min-width: 600px) {
    [data-design-treatment="bg"][data-padding="xs"],
    [data-accent][data-padding="xs"],
    [data-padding="xs"] {
      padding: var(--ddd-spacing-2);
      --ddd-frame-padding: var(--ddd-spacing-2);
      --ddd-instructional-pad-start: var(--ddd-spacing-2);
    }
    [data-design-treatment="bg"][data-padding="s"],
    [data-accent][data-padding="s"],
    [data-padding="s"] {
      padding: var(--ddd-spacing-4);
      --ddd-frame-padding: var(--ddd-spacing-4);
      --ddd-instructional-pad-start: var(--ddd-spacing-4);
    }
    [data-design-treatment="bg"][data-padding="m"],
    [data-accent][data-padding="m"],
    [data-padding="m"] {
      padding: var(--ddd-spacing-8);
      --ddd-frame-padding: var(--ddd-spacing-8);
      --ddd-instructional-pad-start: var(--ddd-spacing-8);
    }
    [data-design-treatment="bg"][data-padding="l"],
    [data-accent][data-padding="l"],
    [data-padding="l"] {
      padding: var(--ddd-spacing-12);
      --ddd-frame-padding: var(--ddd-spacing-12);
      --ddd-instructional-pad-start: var(--ddd-spacing-12);
    }
    [data-design-treatment="bg"][data-padding="xl"],
    [data-accent][data-padding="xl"],
    [data-padding="xl"] {
      padding: var(--ddd-spacing-16);
      --ddd-frame-padding: var(--ddd-spacing-16);
      --ddd-instructional-pad-start: var(--ddd-spacing-16);
    }
    /* margin spacing */
    [data-margin="xs"] {
      margin: var(--ddd-spacing-2);
      --ddd-width-gutter: calc(2 * var(--ddd-spacing-2));
    }
    [data-margin="s"] {
      margin: var(--ddd-spacing-4);
      --ddd-width-gutter: calc(2 * var(--ddd-spacing-4));
    }
    [data-margin="m"] {
      margin: var(--ddd-spacing-8);
      --ddd-width-gutter: calc(2 * var(--ddd-spacing-8));
    }
    [data-margin="l"] {
      margin: var(--ddd-spacing-12);
      --ddd-width-gutter: calc(2 * var(--ddd-spacing-12));
    }
    [data-margin="xl"] {
      margin: var(--ddd-spacing-16);
      --ddd-width-gutter: calc(2 * var(--ddd-spacing-16));
    }
  }
  /* on small screens a block that draws a box (a fill, an accent, a border
     or a shadow), such as a callout, keeps a little of its padding, so its
     text never touches the box (haxtheweb/issues#3542 I7) */
  @media (max-width: 599.98px) {
    [data-padding]:is(
      [data-design-treatment="bg"],
      [data-accent],
      [data-border],
      [data-box-shadow]
    ) {
      padding: var(--ddd-spacing-3);
      --ddd-instructional-pad-start: var(--ddd-spacing-3);
    }
    [data-padding="xs"]:is(
      [data-design-treatment="bg"],
      [data-accent],
      [data-border],
      [data-box-shadow]
    ) {
      padding: var(--ddd-spacing-2);
      --ddd-instructional-pad-start: var(--ddd-spacing-2);
    }
  }

  /* border width */
  p[data-border],
  blockquote[data-border],
  ol[data-border],
  ul[data-border],
  div[data-border] [data-border] {
    border-color: var(--ddd-theme-primary);
  }
  [data-border="xs"] {
    border: var(--ddd-border-xs);
    --ddd-theme-border-size: var(--ddd-border-size-xs);
  }
  [data-border="sm"] {
    border: var(--ddd-border-sm);
    --ddd-theme-border-size: var(--ddd-border-size-sm);
  }
  [data-border="md"] {
    border: var(--ddd-border-md);
    --ddd-theme-border-size: var(--ddd-border-size-md);
  }
  [data-border="lg"] {
    border: var(--ddd-border-lg);
    --ddd-theme-border-size: var(--ddd-border-size-lg);
  }

  /* border-radius */
  [data-border-radius="xs"] {
    border-radius: var(--ddd-radius-xs);
  }
  [data-border-radius="sm"] {
    border-radius: var(--ddd-radius-sm);
  }
  [data-border-radius="md"] {
    border-radius: var(--ddd-radius-md);
  }
  [data-border-radius="lg"] {
    border-radius: var(--ddd-radius-lg);
  }
  [data-border-radius="xl"] {
    border-radius: var(--ddd-radius-xl);
  }

  /* box-shadow */
  [data-box-shadow="sm"] {
    box-shadow: var(--ddd-boxShadow-sm);
  }
  [data-box-shadow="md"] {
    box-shadow: var(--ddd-boxShadow-md);
  }
  [data-box-shadow="lg"] {
    box-shadow: var(--ddd-boxShadow-lg);
  }
  [data-box-shadow="xl"] {
    box-shadow: var(--ddd-boxShadow-xl);
  }
`;
// joined with unsafeCSS, not css: a css template made only of
// interpolations trips template CSS minifiers in bundling sites
export const DDDDataAttributes = [
  unsafeCSS(DDDDataAttributesStart.cssText + DDDDataAttributesEnd.cssText),
  ...instructionalStyles,
];

/* Tag based application */
/* Tag based application, in two parts around DDDReadingList so the
   page-level sheet keeps the original rule order */
const DDDResetStart = css`
  /* helper class for accessibility of screen reader only content;
     lives here so every DDDSuper-based element ships it through
     super.styles without a separate styles-package import */
  .sr-only {
    position: absolute;
    left: -10000px;
    inset-inline-start: -10000px;
    inset-inline-end: initial;
    top: auto;
    width: 1px;
    height: 1px;
    overflow: hidden;
  }

  h1,
  h2,
  h3,
  h4,
  h5,
  h6 {
    font-family: var(--ddd-font-heading, var(--ddd-font-primary));
    font-weight: var(--ddd-font-weight-bold);
    line-height: normal;
    letter-spacing: normal;
  }

  h1 {
    margin: var(--ddd-spacing-12) 0 var(--ddd-spacing-8);
  }
  h2,
  h3,
  h4,
  h5,
  h6 {
    margin: var(--ddd-spacing-8) 0 var(--ddd-spacing-4);
    padding: 0;
  }
  h1 + h2,
  h1 + h3,
  h1 + h4,
  h1 + h5,
  h1 + h6,
  h2 + h3,
  h2 + h4,
  h2 + h5,
  h2 + h6,
  h3 + h4,
  h3 + h5,
  h3 + h6,
  h4 + h5,
  h4 + h6,
  h5 + h6 {
    margin-top: 0;
  }
  h1 {
    font-size: var(--ddd-theme-h1-font-size);
  }
  h2 {
    font-size: var(--ddd-theme-h2-font-size);
  }
  h3 {
    font-size: var(--ddd-theme-h3-font-size);
  }
  h4 {
    font-size: var(--ddd-theme-h4-font-size);
  }
  h5 {
    font-size: var(--ddd-theme-h5-font-size);
  }
  h6 {
    font-size: var(--ddd-theme-h6-font-size);
  }
  h1 + p,
  h2 + p,
  h3 + p,
  h4 + p,
  h5 + p,
  h6 + p {
    margin-top: 0;
  }
  p {
    margin: var(--ddd-spacing-6) 0;
  }
  dl {
    padding: var(--ddd-spacing-6);
    margin: 0;
    border: var(--ddd-border-sm);
    display: block;
    min-height: inherit;
  }
  dt {
    font-weight: var(--ddd-font-weight-bold);
    font-size: var(--ddd-theme-h6-font-size);
    display: block;
    min-height: inherit;
    padding: var(--ddd-spacing-1);
  }
  dd {
    margin-bottom: var(--ddd-spacing-4);
    margin-inline-start: var(--ddd-spacing-8);
    display: block;
    min-height: inherit;
    padding: var(--ddd-spacing-1);
  }

  /* An accent is always a light surface, in light and dark mode alike, so
     everything drawn on it (text, list markers, links, nested elements)
     takes its light-mode colors: the box draws in the light scheme and its
     text is the accent ink. Otherwise a dark page lends the box its
     dark-mode colors, such as pale list numbers on a pale yellow box. */
  p[data-accent],
  blockquote[data-accent],
  ol[data-accent],
  ul[data-accent],
  div[data-accent] {
    color-scheme: light;
    color: var(--ddd-theme-colorContrast);
    border: var(--ddd-border-sm);
    border-color: var(--ddd-theme-primary);
    border-width: var(--ddd-theme-border-size);
    background-color: var(--ddd-theme-accent);
  }
  p[data-accent]:not([data-padding]),
  blockquote[data-accent]:not([data-padding]),
  ol[data-accent]:not([data-padding]),
  ul[data-accent]:not([data-padding]),
  div[data-accent]:not([data-padding]),
  p[data-border]:not([data-padding]),
  blockquote[data-border]:not([data-padding]),
  ol[data-border]:not([data-padding]),
  ul[data-border]:not([data-padding]),
  div[data-border]:not([data-padding]) {
    padding: var(--ddd-surface-padding-lg, var(--ddd-spacing-6));
  }
  /* room for the markers inside an accent box; the :is() matches the
     specificity of the surface padding rules above so this wins whether or
     not the list sets data-padding */
  ol[data-accent]:is([data-padding], :not([data-padding])),
  ul[data-accent]:is([data-padding], :not([data-padding])) {
    padding-inline-start: var(--ddd-spacing-9);
  }
  /* p uniformity but ignore if either is in a slot */
  p:not([slot]) + p:not([slot]) {
    margin-top: 0;
  }

  /* heading presets */
  h1.type1 {
    font-size: var(--ddd-font-size-type1-s);
    font-weight: var(--ddd-font-weight-black);
    display: flex;
    text-align: center;
    justify-content: center;
    width: 100%;
    color: var(--ddd-theme-default-white);
    flex-wrap: nowrap;
    overflow-wrap: normal;
    text-wrap: wrap;
  }
  @media (min-width: 768px) {
    h1.type1 {
      font-size: var(--ddd-font-size-type1-m);
    }
  }
  @media (min-width: 1080px) {
    h1.type1 {
      font-size: var(--ddd-font-size-type1-l);
    }
  }

  h2.type2 {
    font-size: var(--ddd-font-size-4xl);
    color: var(--ddd-theme-default-beaverBlue);
  }
  .h2 > hr {
    width: 84px;
    border-width: 4px;
    margin-top: var(--ddd-spacing-6);
  }
  h2.type3 {
    font-size: var(--ddd-font-size-xxl);
    color: var(--ddd-theme-default-nittanyNavy);
  }

  a,
  a:any-link,
  a:-webkit-any-link {
    line-break: auto;
    font-weight: var(--ddd-font-weight-bold);
    text-decoration: none;
    background-color: var(--ddd-theme-accent);
  }
  body a,
  body a:any-link,
  body a:-webkit-any-link {
    color: light-dark(
      var(--ddd-theme-default-link),
      var(--ddd-theme-colorContrast, var(--ddd-theme-default-linkLight))
    );
  }
  @media (prefers-color-scheme: dark) {
    body a,
    body a:any-link,
    body a:-webkit-any-link {
      text-decoration: underline;
    }
  }
  body.dark-mode a,
  body.dark-mode a:any-link,
  body.dark-mode a:-webkit-any-link {
    text-decoration: underline;
  }
  a:hover {
    text-decoration: underline;
    cursor: pointer;
  }

  thead[data-primary] tr th {
    background-color: var(--ddd-theme-primary);
    color: var(--lowContrast-override, var(--ddd-theme-bgContrast, inherit));
    border-color: inherit;
  }

  table[data-primary] tbody > tr:nth-child(odd),
  table[data-primary] > tr:nth-child(odd) {
    background-color: var(--ddd-theme-primary);
    color: var(--ddd-theme-bgContrast, var(--lowContrast-override, inherit));
  }

  thead,
  tbody,
  tfoot,
  tr,
  td,
  th {
    padding: inherit;
    border-color: inherit !important;
  }

  thead,
  tbody,
  tfoot,
  tr,
  td,
  th {
    font-size: var(--ddd-theme-body-font-size);
    font-family: var(--ddd-font-primary);
    border: 1px solid;
  }
  table {
    border-collapse: collapse;
  }
  ul,
  ol {
    font-size: var(--ddd-theme-body-font-size);
    display: flex;
    flex-flow: column;
    gap: var(--ddd-spacing-3);
    font-family: var(--ddd-font-primary);
    margin: 0 0 var(--ddd-spacing-6) 0;
  }
  /** can't override margin requirements when in a more specific context **/
  grid-plate ul,
  grid-plate ol {
    margin: var(--grid-plate-item-padding, 16px);
    padding: var(--grid-plate-item-padding, 16px);
  }
  ul.link-list {
    list-style: none;
  }
  ul.link-list li::after {
    content: url('data:image/svg+xml; utf8, <svg style="width:32px;height:32px;" fill="%23005fa9" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path fill="%23005fa9" d="M10 6L8.59 7.41 13.17 12l-4.58 4.59L10 18l6-6z"/></svg>');
    height: calc(var(--ddd-theme-body-font-size) + 2px);
    width: calc(var(--ddd-theme-body-font-size) + 2px);
    display: inline-block;
    position: relative;
    bottom: calc(-1 * var(--ddd-spacing-1));
    left: 0px;
  }
`;
/* Reading list treatments for authored ul / ol. These only style page
   content (light DOM), so they ship in the page-level sheet
   (DDDAllStyles) and not in every DDDSuper shadow root. An element that
   renders authored HTML inside its own shadow DOM adds DDDReadingList
   to its styles. */
export const DDDReadingList = css`
  /* Reading list: a framed list with numbered circles (ol), dots (ul) and
     a PDF tag on links to PDF files. Two ways to apply it, sharing the
     same rules:
     1. a list placed right after a heading marked with the Read
        instructional action (original authoring pattern, no list markup)
     2. data-design-treatment="reading-required" or "reading-optional"
        on the ul / ol itself (style guide presets of the same names).
     The visible label is the authored heading before the list, so it is
     real, translatable text and not CSS generated content.
     Optional reading is told apart from required by a dashed frame and
     outlined markers, not by colour. */
  [data-instructional-action="read"] + ol,
  [data-instructional-action="read"] + ul,
  ol[data-design-treatment="reading-required"],
  ul[data-design-treatment="reading-required"],
  ol[data-design-treatment="reading-optional"],
  ul[data-design-treatment="reading-optional"] {
    list-style: none;
    counter-reset: ddd-reading;
    gap: 0;
    padding-block: var(--ddd-spacing-1);
    padding-inline: var(--ddd-spacing-4);
    border: var(--ddd-border-xs);
    border-color: light-dark(
      var(--ddd-theme-default-limestoneLight),
      var(--ddd-theme-default-limestoneGray)
    );
    border-radius: var(--ddd-radius-md);
  }
  [data-instructional-action="read"] + ol > li,
  [data-instructional-action="read"] + ul > li,
  ol[data-design-treatment="reading-required"] > li,
  ul[data-design-treatment="reading-required"] > li,
  ol[data-design-treatment="reading-optional"] > li,
  ul[data-design-treatment="reading-optional"] > li {
    counter-increment: ddd-reading;
    position: relative;
    padding-block: var(--ddd-spacing-3);
    padding-inline-start: var(--ddd-spacing-10);
    border-bottom: var(--ddd-border-xs);
    border-color: light-dark(
      var(--ddd-theme-default-limestoneLight),
      var(--ddd-theme-default-limestoneGray)
    );
  }
  [data-instructional-action="read"] + ol > li:last-child,
  [data-instructional-action="read"] + ul > li:last-child,
  ol[data-design-treatment="reading-required"] > li:last-child,
  ul[data-design-treatment="reading-required"] > li:last-child,
  ol[data-design-treatment="reading-optional"] > li:last-child,
  ul[data-design-treatment="reading-optional"] > li:last-child {
    border-bottom: none;
  }
  [data-instructional-action="read"] + ol > li::before,
  [data-instructional-action="read"] + ul > li::before,
  ol[data-design-treatment="reading-required"] > li::before,
  ul[data-design-treatment="reading-required"] > li::before,
  ol[data-design-treatment="reading-optional"] > li::before,
  ul[data-design-treatment="reading-optional"] > li::before {
    content: counter(ddd-reading);
    position: absolute;
    inset-inline-start: 0;
    top: var(--ddd-spacing-3);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    box-sizing: border-box;
    width: var(--ddd-icon-xxs);
    height: var(--ddd-icon-xxs);
    border-radius: var(--ddd-radius-circle);
    font-family: var(--ddd-font-navigation);
    font-size: var(--ddd-font-size-4xs);
    font-weight: var(--ddd-font-weight-bold);
    background-color: light-dark(
      var(--ddd-theme-default-nittanyNavy),
      var(--ddd-theme-default-linkLight)
    );
    color: light-dark(
      var(--ddd-theme-default-white),
      var(--ddd-theme-default-potentialMidnight)
    );
  }
  [data-instructional-action="read"] + ul > li::before,
  ul[data-design-treatment="reading-required"] > li::before,
  ul[data-design-treatment="reading-optional"] > li::before {
    content: "";
    width: var(--ddd-spacing-2);
    height: var(--ddd-spacing-2);
    top: calc(var(--ddd-spacing-3) + 0.6em);
    inset-inline-start: var(--ddd-spacing-2);
  }
  /* optional reading: dashed frame and outlined (not filled) markers */
  ol[data-design-treatment="reading-optional"],
  ul[data-design-treatment="reading-optional"] {
    border-style: dashed;
    border-color: var(--ddd-theme-default-limestoneGray);
  }
  ol[data-design-treatment="reading-optional"] > li,
  ul[data-design-treatment="reading-optional"] > li {
    border-bottom-style: dashed;
  }
  ol[data-design-treatment="reading-optional"] > li::before,
  ul[data-design-treatment="reading-optional"] > li::before {
    background-color: transparent;
    border: var(--ddd-border-sm);
    border-color: light-dark(
      var(--ddd-theme-default-slateGray),
      var(--ddd-theme-default-slateLight)
    );
    color: light-dark(
      var(--ddd-theme-default-slateGray),
      var(--ddd-theme-default-slateLight)
    );
  }
  ul[data-design-treatment="reading-optional"] > li::before {
    width: var(--ddd-spacing-3);
    height: var(--ddd-spacing-3);
    top: calc(var(--ddd-spacing-3) + 0.5em);
  }
  [data-instructional-action="read"] + ol a[href$=".pdf" i]::after,
  [data-instructional-action="read"] + ul a[href$=".pdf" i]::after,
  ol[data-design-treatment^="reading-"] a[href$=".pdf" i]::after,
  ul[data-design-treatment^="reading-"] a[href$=".pdf" i]::after {
    content: "PDF";
    display: inline-block;
    margin-inline-start: var(--ddd-spacing-2);
    padding: 0 var(--ddd-spacing-1);
    border: var(--ddd-border-xs);
    border-radius: var(--ddd-radius-xs);
    font-family: var(--ddd-font-navigation);
    font-size: var(--ddd-font-size-4xs);
    font-weight: var(--ddd-font-weight-bold);
    vertical-align: middle;
  }
`;
const DDDResetEnd = css`
  /* embedded media never pushes past the content column. A frame keeps
     the default (light) scheme: when a frame's scheme differs from the
     page it embeds, browsers paint the empty part of the frame an opaque
     page color, which on a dark site is a white band under most players
     (YouTube, Kaltura, NPR) whose pages never declare a scheme. */
  iframe {
    max-width: 100%;
    color-scheme: normal;
  }
  ul li,
  ol li {
    font-size: var(--ddd-theme-body-font-size);
  }
  /* items, and lists inside them, set the body size themselves; a size
     picked for the list has to reach them */
  :is(ul, ol)[data-font-size] :is(li, ul, ol):not([data-font-size]) {
    font-size: inherit;
    line-height: inherit;
  }
  :is(ul, ol)[data-font-family] :is(ul, ol):not([data-font-family]) {
    font-family: inherit;
  }
  ul li::marker,
  ol li::marker {
    unicode-bidi: isolate;
    font-variant-numeric: tabular-nums;
    text-transform: none;
    text-indent: 0px;
    text-align: start;
    text-align-last: start;
  }
  ul {
    list-style-type: square;
  }
  ol {
    list-style-type: decimal;
  }
  ul[data-design-treatment="disc"],
  ul[data-design-treatment="list-disc"],
  ul[type="disc"] {
    list-style-type: disc;
  }
  ul[data-design-treatment="circle"],
  ul[data-design-treatment="list-circle"],
  ul[type="circle"] {
    list-style-type: circle;
  }
  ul[data-design-treatment="square"],
  ul[data-design-treatment="list-square"],
  ul[type="square"] {
    list-style-type: square;
  }
  ol[data-design-treatment="decimal"],
  ol[data-design-treatment="list-decimal"],
  ol[type="1"] {
    list-style-type: decimal;
  }
  ol[data-design-treatment="decimal-leading-zero"],
  ol[data-design-treatment="list-decimal-leading-zero"],
  ol[type="01"] {
    list-style-type: decimal-leading-zero;
  }
  ol[data-design-treatment="lower-alpha"],
  ol[data-design-treatment="list-lower-alpha"],
  ol[type="a"] {
    list-style-type: lower-alpha;
  }
  ol[data-design-treatment="upper-alpha"],
  ol[data-design-treatment="list-upper-alpha"],
  ol[type="A"] {
    list-style-type: upper-alpha;
  }
  ol[data-design-treatment="lower-roman"],
  ol[data-design-treatment="list-lower-roman"],
  ol[type="i"] {
    list-style-type: lower-roman;
  }
  ol[data-design-treatment="upper-roman"],
  ol[data-design-treatment="list-upper-roman"],
  ol[type="I"] {
    list-style-type: upper-roman;
  }
  /* wider markers (iii., VIII., 01.) need more room than the default
     indent so they stay inside the list's box */
  ol[data-design-treatment="lower-roman"],
  ol[data-design-treatment="list-lower-roman"],
  ol[type="i"],
  ol[data-design-treatment="decimal-leading-zero"],
  ol[data-design-treatment="list-decimal-leading-zero"],
  ol[type="01"] {
    padding-inline-start: var(--ddd-spacing-14);
  }
  ol[data-design-treatment="upper-roman"],
  ol[data-design-treatment="list-upper-roman"],
  ol[type="I"] {
    padding-inline-start: var(--ddd-spacing-16);
  }
  /* markers: palette, then theme primary; a list that picks its own
     data-primary keeps it. A theme whose light-mode page is not the plain
     white DDD page (a tinted, cream or gray surface) sets
     --ddd-palette-marker-light-max to the OKLCH lightness a marker may
     reach there and keep 3:1: in light mode only the markers lighter than
     that are darkened to it, so every other bullet keeps its palette color
     and a list inside a block with its own data-palette keeps that
     palette (unset, it is 1 and nothing changes). A theme that needs more
     can set --ddd-palette-marker-on-surface and
     --ddd-palette-secondary-on-surface, which win over both. A palette's
     own marker and secondary roles never read a token something else
     remaps: DDD colors are named by value (the hex with its name beside
     it), not through --ddd-theme-default-*, which a design system bridge
     remaps, and simple-colors through its fixed ramp, not the default one,
     which a SimpleColors host with [dark] inverts. A palette stays the
     same whatever the design system or theme. */
  ul li::marker {
    color: var(
      --lowContrast-override,
      var(
        --ddd-palette-marker-on-surface,
        light-dark(
          oklch(
            from
              var(
                --ddd-palette-marker,
                var(--ddd-theme-primary, var(--ddd-theme-default-skyBlue))
              )
              min(l, var(--ddd-palette-marker-light-max, 1)) c h
          ),
          var(
            --ddd-palette-marker,
            var(--ddd-theme-primary, var(--ddd-theme-default-skyBlue))
          )
        )
      )
    );
  }
  ol li::marker {
    color: var(
      --lowContrast-override,
      var(
        --ddd-palette-marker-on-surface,
        light-dark(
          oklch(
            from var(--ddd-palette-marker, currentColor)
              min(l, var(--ddd-palette-marker-light-max, 1)) c h
          ),
          var(--ddd-palette-marker, currentColor)
        )
      )
    );
  }
  ul li li::marker,
  ol li li::marker {
    color: var(
      --lowContrast-override,
      var(
        --ddd-palette-secondary-on-surface,
        light-dark(
          oklch(
            from
              var(
                --ddd-palette-secondary,
                var(--ddd-theme-primary, var(--ddd-theme-default-skyBlue))
              )
              min(l, var(--ddd-palette-marker-light-max, 1)) c h
          ),
          var(
            --ddd-palette-secondary,
            var(--ddd-theme-primary, var(--ddd-theme-default-skyBlue))
          )
        )
      )
    );
  }
  ul[data-primary] li::marker,
  ol[data-primary] li::marker {
    color: var(
      --lowContrast-override,
      var(--ddd-theme-primary, var(--ddd-theme-default-skyBlue))
    );
  }
  blockquote {
    font-family: var(--ddd-font-primary);
    font-size: var(--ddd-theme-body-font-size);
    font-style: italic;
    border-left: var(--ddd-spacing-1) solid
      var(--ddd-palette-accent, var(--ddd-theme-primary));
    padding-left: var(--ddd-spacing-6);
    padding-bottom: var(--ddd-spacing-2);
    margin: var(--ddd-spacing-9) 0 var(--ddd-spacing-9) var(--ddd-spacing-10);
    line-height: var(--ddd-lh-150);
  }
  blockquote[data-primary] {
    border-left-color: var(--ddd-theme-primary);
  }
  hr {
    display: block;
    border: none;
    border-color: var(--ddd-theme-primary);
    border-top-width: var(--ddd-theme-header-border-thickness);
    border-top-style: solid;
    margin: 0 auto;
    padding: 0;
  }

  .h-invert {
    background-color: var(--ddd-theme-primary);
    color: var(--ddd-theme-bgContrast);
  }

  /** smooth transitions in hax when applying these design system attributes */
  [data-hax-ray][data-design-treatment],
  [data-hax-ray][data-accent],
  [data-hax-ray][data-primary],
  [data-hax-ray][data-padding],
  [data-hax-ray][data-margin],
  [data-hax-ray][data-width] {
    transition:
      padding var(--ddd-duration-normal, 0.3s) ease-in-out,
      margin var(--ddd-duration-normal, 0.3s) ease-in-out,
      border var(--ddd-duration-normal, 0.3s) ease-in-out,
      color var(--ddd-duration-normal, 0.3s) ease-in-out,
      width var(--ddd-duration-normal, 0.3s) ease-in-out,
      box-shadow var(--ddd-duration-normal, 0.3s) ease-in-out,
      border-radius var(--ddd-duration-normal, 0.3s) ease-in-out,
      background-color var(--ddd-duration-normal, 0.3s) ease-in-out;
  }

  /* treatment lines and instructional icons: palette, then theme primary;
     an element that picks its own data-primary keeps it */
  [data-design-treatment],
  [data-instructional-action] {
    --ddd-treatment-accent: var(
      --ddd-palette-accent,
      var(--ddd-theme-primary, var(--ddd-primary-0))
    );
    /* dark mode: a primary drawn on the page (not behind text) is half
       mixed with white, so even the darkest primary (navy, black) keeps
       3:1 against a dark page; palette accents already carry their own
       dark-mode colour */
    --ddd-treatment-accent-dark: var(
      --ddd-palette-accent,
      color-mix(
        in srgb,
        var(--ddd-theme-primary, var(--ddd-primary-0)) 50%,
        var(--ddd-theme-default-white)
      )
    );
  }
  [data-design-treatment][data-primary],
  [data-instructional-action][data-primary] {
    --ddd-treatment-accent: var(--ddd-theme-primary, var(--ddd-primary-0));
    --ddd-treatment-accent-dark: color-mix(
      in srgb,
      var(--ddd-theme-primary, var(--ddd-primary-0)) 50%,
      var(--ddd-theme-default-white)
    );
  }
  /* the action icon: palette chip, then theme primary, then the colour of
     the action type */
  [data-instructional-action] {
    --ddd-instructional-icon: var(
      --ddd-palette-chip,
      var(--ddd-theme-primary, var(--instructional-action-color, blue))
    );
    --ddd-instructional-icon-dark: var(
      --ddd-palette-chip,
      color-mix(
        in srgb,
        var(--ddd-theme-primary, var(--instructional-action-color, blue)) 50%,
        var(--ddd-theme-default-white)
      )
    );
  }
  [data-instructional-action][data-primary] {
    --ddd-instructional-icon: var(
      --ddd-theme-primary,
      var(--instructional-action-color, blue)
    );
    --ddd-instructional-icon-dark: color-mix(
      in srgb,
      var(--ddd-theme-primary, var(--instructional-action-color, blue)) 50%,
      var(--ddd-theme-default-white)
    );
  }
  [data-design-treatment="vert"] {
    border-bottom: none;
    border-left: var(--ddd-theme-header-border-thickness) solid
      light-dark(
        var(--ddd-treatment-accent),
        var(--ddd-treatment-accent-dark, var(--ddd-treatment-accent))
      );
    padding-left: var(--ddd-spacing-3);
  }

  [data-design-treatment="horz-10p"] {
    --ddd-theme-header-border-treatment: var(
      --ddd-theme-header-border-treatment-10p
    );
  }
  [data-design-treatment="horz-25p"] {
    --ddd-theme-header-border-treatment: var(
      --ddd-theme-header-border-treatment-25p
    );
  }
  [data-design-treatment="horz-50p"] {
    --ddd-theme-header-border-treatment: var(
      --ddd-theme-header-border-treatment-50p
    );
  }
  [data-design-treatment="horz-full"] {
    --ddd-theme-header-border-treatment: calc(
      var(--ddd-theme-header-border-treatment-full) - 32px
    );
  }
  [data-instructional-action][data-design-treatment="horz-full"] {
    --ddd-theme-header-border-treatment: calc(
      var(--ddd-theme-header-border-treatment-full) - 32px - 40px
    );
  }
  [data-design-treatment="horz-md"] {
    --ddd-theme-header-border-treatment: var(
      --ddd-theme-header-border-treatment-md
    );
  }
  [data-design-treatment="horz-lg"] {
    --ddd-theme-header-border-treatment: var(
      --ddd-theme-header-border-treatment-lg
    );
  }

  [data-design-treatment^="horz"]::after {
    content: "";
    transition: width var(--ddd-duration-normal, 0.3s) ease-in-out;
    width: var(--ddd-theme-header-border-treatment);
    border-bottom: var(--ddd-theme-header-border-thickness) solid
      light-dark(
        var(--ddd-treatment-accent),
        var(--ddd-treatment-accent-dark, var(--ddd-treatment-accent))
      );
    height: 0;
    display: block;
    padding-top: var(--ddd-spacing-2);
  }

  [data-instructional-action][data-design-treatment^="horz"]::after {
    content: "";
    width: var(--ddd-theme-header-border-treatment);
    border-bottom: var(--ddd-theme-header-border-thickness) solid
      light-dark(
        var(--ddd-treatment-accent),
        var(--ddd-treatment-accent-dark, var(--ddd-treatment-accent))
      );
    height: 0;
    display: block;
    position: relative;
    bottom: 12px;
    left: 32px;
    margin-left: var(--ddd-spacing-3);
  }

  [data-design-treatment="bg"] {
    background-color: var(--ddd-theme-primary, var(--ddd-primary-0));
    color: var(--ddd-theme-bgContrast, var(--lowContrast-override, black));
    padding: var(--ddd-spacing-3);
  }
  /* A numbered primary is the same color in light and dark mode, so a
     block filled with it draws in the scheme of that fill, not the page:
     light fills (black ink) in the light scheme, dark fills (white ink) in
     the dark one. Links, buttons and markers inside then match the fill
     whatever mode the page is in. */
  [data-design-treatment="bg"][data-primary="0"],
  [data-design-treatment="bg"][data-primary="5"],
  [data-design-treatment="bg"][data-primary="7"],
  [data-design-treatment="bg"][data-primary="8"],
  [data-design-treatment="bg"][data-primary="9"],
  [data-design-treatment="bg"][data-primary="10"],
  [data-design-treatment="bg"][data-primary="12"],
  [data-design-treatment="bg"][data-primary="14"],
  [data-design-treatment="bg"][data-primary="15"],
  [data-design-treatment="bg"][data-primary="16"],
  [data-design-treatment="bg"][data-primary="17"],
  [data-design-treatment="bg"][data-primary="18"],
  [data-design-treatment="bg"][data-primary="21"] {
    color-scheme: light;
  }
  [data-design-treatment="bg"][data-primary="1"],
  [data-design-treatment="bg"][data-primary="2"],
  [data-design-treatment="bg"][data-primary="3"],
  [data-design-treatment="bg"][data-primary="4"],
  [data-design-treatment="bg"][data-primary="6"],
  [data-design-treatment="bg"][data-primary="11"],
  [data-design-treatment="bg"][data-primary="13"],
  [data-design-treatment="bg"][data-primary="19"],
  [data-design-treatment="bg"][data-primary="20"],
  [data-design-treatment="bg"][data-primary="22"],
  [data-design-treatment="bg"][data-primary="23"],
  [data-design-treatment="bg"][data-primary="24"],
  [data-design-treatment="bg"][data-primary="25"] {
    color-scheme: dark;
  }

  [data-instructional-action][data-design-treatment="bg"] {
    padding: var(--ddd-spacing-2);
  }

  [data-instructional-action][data-design-treatment="bg"]::before {
    background-color: var(--ddd-theme-bgContrast, black);
    margin-right: var(--ddd-spacing-3);
    margin-left: var(--ddd-spacing-1);
  }
  /* A heading with an instructional icon hangs its wrapped lines after
     the icon: the icon sits in the start padding, out of the text flow, so
     a second line lines up with the first line's text instead of starting
     under the icon, and the icon no longer makes the first line taller than
     the rest. The doubled :is() outranks the data-padding rules, which set
     the padding shorthand; their start padding comes back through
     --ddd-instructional-pad-start. */
  :is(h1, h2, h3, h4, h5, h6)[data-instructional-action]:is(
      [data-design-treatment],
      :not([data-design-treatment])
    ) {
    --ddd-instructional-icon-offset: 0px;
    --ddd-instructional-hang: calc(var(--ddd-icon-sm) + 4px);
    padding-inline-start: calc(
      var(--ddd-instructional-pad-start, 0px) + var(--ddd-instructional-hang)
    );
  }
  :is(
      h1,
      h2,
      h3,
      h4,
      h5,
      h6
    )[data-instructional-action][data-design-treatment="bg"] {
    --ddd-instructional-pad-start: var(--ddd-spacing-2);
    --ddd-instructional-icon-offset: var(--ddd-spacing-1);
    --ddd-instructional-hang: calc(
      var(--ddd-icon-sm) + var(--ddd-spacing-1) + var(--ddd-spacing-3)
    );
    padding-block: var(--ddd-spacing-3);
    padding-inline-end: var(--ddd-spacing-3);
  }
  :is(h1, h2, h3, h4, h5, h6)[data-instructional-action]:is(
      [data-design-treatment],
      :not([data-design-treatment])
    )::before {
    /* no insets: it keeps its place at the start of the first line */
    position: absolute;
    z-index: auto;
    padding: 0;
    margin-block: calc((1lh - var(--ddd-icon-sm)) / 2) 0;
    margin-inline: calc(
        var(--ddd-instructional-icon-offset) - var(--ddd-instructional-hang)
      )
      0;
  }

  [data-instructional-action]::before {
    content: "";
    /* an empty box has no text baseline, and engines invent different ones
       for an empty inline-flex box (Firefox put the heading text below the
       icon); inline-block plus an explicit offset centers the icon on the
       text the same way everywhere */
    display: inline-block;
    vertical-align: calc(var(--ddd-icon-sm) / -2);
    position: relative;
    padding: 12px 0 0;
    margin: 8px 4px 0 0;
    z-index: 2;
    /* --lowContrast-override is the ink for text ON the primary; it suits
       the icon on a light page, but on a dark page it is black on dark, so
       dark mode uses the lightened primary instead */
    background-color: light-dark(
      var(--lowContrast-override, var(--ddd-instructional-icon)),
      var(--ddd-instructional-icon-dark, var(--ddd-instructional-icon))
    );
    mask-repeat: no-repeat;
    mask-size: contain;
    -webkit-mask-repeat: no-repeat;
    -webkit-mask-size: contain;
    height: var(--ddd-icon-sm);
    width: var(--ddd-icon-sm);
  }

  [data-design-treatment] {
    transition:
      var(--ddd-duration-normal, 0.3s) ease-in-out margin,
      var(--ddd-duration-normal, 0.3s) ease-in-out background-color,
      var(--ddd-duration-normal, 0.3s) ease-in-out padding,
      var(--ddd-duration-normal, 0.3s) ease-in-out border;
  }

  [data-accent] [data-design-treatment^="dropCap"] {
    min-height: calc(
      (var(--initialLetter) * var(--ddd-theme-body-font-size) + 20px)
    );
  }

  /* A drop cap sinks --initialLetter lines into its block, so the block is
     at least that many lines tall (1lh is one line of the block's own
     line-height) and contains the letter even when the text is shorter.
     flow-root also contains the floated letter browsers without
     initial-letter get from .dropCap-noSupport below. */
  [data-design-treatment^="dropCap"] {
    --initialLetter: 6;
    display: flow-root;
    min-height: calc(
      var(--initialLetter) * var(--ddd-theme-body-font-size) * 1.5
    );
    min-height: calc(var(--initialLetter) * 1lh);
  }

  [data-design-treatment^="dropCap"]::first-letter {
    -webkit-initial-letter: var(--initialLetter);
    text-transform: uppercase;
    initial-letter: var(--initialLetter);
    color: var(--ddd-theme-primary, currentColor);
    font-weight: var(--ddd-font-weight-bold);
    margin-right: var(--ddd-spacing-3);
    padding: 0 var(--ddd-spacing-1);
  }
  [data-design-treatment="dropCap-xs"] {
    --initialLetter: 2;
  }

  [data-design-treatment="dropCap-sm"] {
    --initialLetter: 4;
  }

  [data-design-treatment="dropCap-md"] {
    --initialLetter: 6;
  }

  [data-design-treatment="dropCap-lg"] {
    --initialLetter: 8;
  }

  [data-design-treatment="dropCap-xl"] {
    --initialLetter: 10;
  }

  [data-design-treatment="dropCap-xs"]::first-letter {
    margin-right: var(--ddd-spacing-1);
  }

  [data-design-treatment="dropCap-sm"]::first-letter {
    margin-right: var(--ddd-spacing-2);
  }

  [data-design-treatment="dropCap-md"]::first-letter {
    margin-right: var(--ddd-spacing-3);
  }

  [data-design-treatment="dropCap-lg"]::first-letter {
    margin-right: var(--ddd-spacing-4);
  }

  [data-design-treatment="dropCap-xl"]::first-letter {
    margin-right: var(--ddd-spacing-5);
  }

  /* dropCap outline for low contrasting colors 
  [data-design-treatment^="dropCap"][data-primary="0"]::first-letter,
  [data-design-treatment^="dropCap"][data-primary="5"]::first-letter,
  [data-design-treatment^="dropCap"][data-accent][data-primary="7"]::first-letter,
  [data-design-treatment^="dropCap"][data-accent][data-primary="8"]::first-letter,
  [data-design-treatment^="dropCap"][data-accent][data-primary="9"]::first-letter,
  [data-design-treatment^="dropCap"][data-accent][data-primary="10"]::first-letter,
  [data-design-treatment^="dropCap"][data-accent][data-primary="12"]::first-letter,
  [data-design-treatment^="dropCap"][data-primary="14"]::first-letter,
  [data-design-treatment^="dropCap"][data-primary="15"]::first-letter,
  [data-design-treatment^="dropCap"][data-primary="16"]::first-letter,
  [data-design-treatment^="dropCap"][data-primary="18"]::first-letter,
  [data-design-treatment^="dropCap"][data-primary="21"]::first-letter
  */

  /** These are for Firefox / browsers not supporting dropcap in order to fake support */

  .dropCap-noSupport [data-design-treatment^="dropCap"]::first-letter {
    font-size: 180px;
    float: left;
    padding: 8px 0px 0px 0px;
  }

  .dropCap-noSupport [data-design-treatment^="dropCap-xs"]::first-letter {
    font-size: 56px;
    float: left;
    padding: 4px 0px 0px 0px;
  }

  .dropCap-noSupport [data-design-treatment^="dropCap-sm"]::first-letter {
    font-size: 112px;
    float: left;
    padding: 4px 0px 0px 0px;
  }

  .dropCap-noSupport [data-design-treatment^="dropCap-md"]::first-letter {
    font-size: 168px;
    float: left;
    padding: 8px 0px 0px 0px;
  }

  .dropCap-noSupport [data-design-treatment^="dropCap-lg"]::first-letter {
    font-size: 230px;
    float: left;
    padding: 12px 0px 0px 0px;
  }

  .dropCap-noSupport [data-design-treatment^="dropCap-xl"]::first-letter {
    font-size: 300px;
    float: left;
    padding: 12px 0px 0px 0px;
  }

  /*
    h2 > hr {
      margin-top: var(--ddd-spacing-4);
    }
  */

  summary {
    display: flex;
    font-size: var(--ddd-theme-h4-font-size);
    font-weight: var(--ddd-font-weight-bold);
    color: light-dark(
      var(
        --lowContrast-override,
        var(--ddd-theme-primary, var(--ddd-theme-default-nittanyNavy))
      ),
      var(
        --lowContrast-override,
        var(--ddd-theme-primary, var(--ddd-theme-default-linkLight))
      )
    );
    background-color: light-dark(
      var(--ddd-theme-default-limestoneMaxLight),
      var(--ddd-theme-default-potentialMidnight)
    );
    cursor: pointer;
    text-wrap: wrap;
    align-items: center;
    padding: var(--ddd-spacing-5) var(--ddd-spacing-4);
    user-select: none;
    transition: all var(--ddd-duration-normal, 0.3s) ease-in-out;
  }
  summary::marker {
    content: "";
  }
  summary::after {
    content: "+";
    margin-left: auto;
    text-align: right;
    font-weight: var(--ddd-font-weight-regular);
    font-size: var(--ddd-font-size-m);
    line-height: var(--ddd-lh-100, 1);
  }
  details {
    overflow: hidden;
    display: block;
    position: relative;
    max-width: 650px;
    padding: 0;
    margin: 0;
  }
  details[disabled] {
    cursor: not-allowed;
    pointer-events: none;
    opacity: var(--ddd-state-disabled-opacity, 0.5);
  }
  details[open] > summary::after {
    content: "-";
  }
  details[open] > summary {
    color: light-dark(
      var(
        --lowContrast-override,
        var(--ddd-theme-primary, var(--ddd-theme-default-nittanyNavy))
      ),
      var(
        --lowContrast-override,
        var(--ddd-theme-primary, var(--ddd-theme-default-linkLight))
      )
    );
    filter: saturate(1.5);
  }
  details[open] > summary {
    background-color: light-dark(
      var(--ddd-theme-default-limestoneMaxLight),
      var(--ddd-theme-default-potentialMidnight)
    );
  }
  details summary:focus,
  details summary:hover {
    background-color: light-dark(
      var(--ddd-theme-default-limestoneLight),
      var(--ddd-theme-default-nittanyNavy)
    );
  }

  code {
    user-select: all;
    transition: all var(--ddd-duration-normal, 0.3s) ease 0s;
    display: inline-block;
    padding: 2px var(--ddd-spacing-1); /* breaking DDD spacing sys on purpose for code */
    margin: 0 var(--ddd-spacing-1);
    font-size: calc(var(--ddd-theme-body-font-size) - var(--ddd-spacing-1));
    background-color: var(
      --ddd-theme-code-background-color,
      light-dark(var(--ddd-theme-default-limestoneLight), black)
    );
    color: var(
      --ddd-theme-code-color,
      light-dark(black, var(--ddd-theme-default-limestoneLight))
    );
    line-height: var(--ddd-lh-100, 1);
    border-radius: var(--ddd-radius-xs);
    border: var(--ddd-border-md);
    border-style: groove;
    border-color: light-dark(var(--ddd-theme-default-limestoneMaxLight), black);
    font-family: var(--ddd-font-mono, monospace);
    letter-spacing: var(--ddd-ls-16-lg);
    pointer-events: auto;
  }
  code.block-code {
    padding: var(--ddd-spacing-2);
    margin: var(--ddd-spacing-5) 0;
  }
  code::-moz-selection {
    /* Code for Firefox */
    background: var(--ddd-theme-default-keystoneYellow);
  }
  code::selection {
    background: var(--ddd-theme-default-keystoneYellow);
  }

  pre {
    display: inline-block;
    padding: var(--ddd-spacing-4);
    overflow: auto;
    background-color: light-dark(
      var(--ddd-theme-default-limestoneMaxLight, rgba(175, 184, 193, 0.8)),
      var(--ddd-theme-default-coalyGray, rgba(175, 184, 193, 0.2))
    );
    color: inherit;
    border-radius: var(--ddd-radius-sm);
    margin: var(--ddd-spacing-1) 0;
    white-space: pre-wrap;
    font-size: var(--ddd-theme-body-font-size);
  }

  /* a keyboard key: Save with <kbd>Ctrl</kbd> + <kbd>S</kbd> */
  kbd {
    display: inline-block;
    padding: var(--ddd-spacing-0) var(--ddd-spacing-1);
    font-family: var(--ddd-font-mono, monospace);
    font-size: calc(var(--ddd-theme-body-font-size) - var(--ddd-spacing-1));
    line-height: var(--ddd-lh-120);
    white-space: nowrap;
    color: light-dark(
      var(--ddd-theme-default-coalyGray),
      var(--ddd-theme-default-white)
    );
    background-color: light-dark(
      var(--ddd-theme-default-limestoneMaxLight),
      var(--ddd-theme-default-potentialMidnight)
    );
    border: var(--ddd-border-size-xs) solid
      light-dark(
        var(--ddd-theme-default-limestoneGray),
        var(--ddd-theme-default-slateLight)
      );
    border-bottom-width: var(--ddd-border-size-md);
    border-radius: var(--ddd-radius-xs);
  }

  mark {
    font-weight: var(--ddd-font-weight-medium);
    padding: var(--ddd-spacing-1) var(--ddd-spacing-2);
    border-radius: var(--ddd-radius-xs);
    background-color: light-dark(
      var(--ddd-theme-primary, var(--ddd-theme-default-keystoneYellow)),
      var(--ddd-theme-primary, var(--ddd-theme-default-roarGolden))
    );
    color: var(--ddd-theme-bgContrast, black);
    box-decoration-break: clone;
  }
  abbr {
    background-color: var(--ddd-theme-primary, var(--ddd-theme-default-info));
    transition: all var(--ddd-duration-normal, 0.3s) ease 0s;
    padding: var(--ddd-spacing-1) var(--ddd-spacing-2);
    font-style: italic;
    text-decoration: underline;
    pointer-events: auto;
    cursor: pointer;
    outline-color: var(--ddd-theme-primary, var(--ddd-theme-default-info));
    color: var(--ddd-theme-bgContrast, var(--lowContrast-override, white));
    position: relative;
  }
  abbr:focus,
  abbr:active,
  abbr:hover {
    text-decoration: none;
    background-color: var(--ddd-theme-primary, var(--ddd-theme-default-info));
    outline-offset: 2px;
    outline-style: dotted;
    outline-width: 2px;
  }
  abbr:focus::after,
  abbr:active::after,
  abbr:hover::after {
    content: attr(title);
    position: absolute;
    white-space: nowrap;
    font-style: normal;
    position: absolute;
    bottom: 100%;
    left: 0;
    width: fit-content;
    height: fit-content;
    padding: var(--ddd-spacing-1) var(--ddd-spacing-2);
    color: var(--ddd-theme-font-color, var(--ddd-theme-default-white, #fff));
    background-color: var(--ddd-theme-default-info, rgba(175, 184, 193, 0.2));
    font-size: var(--ddd-theme-body-font-size);
    font-weight: var(--ddd-font-weight-regular);
    border-radius: var(--ddd-radius-xs);
  }
  div[slot="citation"] {
    font-size: var(--ddd-font-size-4xs);
  }
  /* never on the root: Chrome then restyles the whole page, twice, each time a
     view transition starts (every page change in a HAXcms site) */
  *:where(:not(:root))::selection {
    background-color: var(--ddd-theme-default-linkLight);
    color: black;
  }
  select {
    display: flex;
    box-sizing: border-box;
    transition: all var(--ddd-duration-normal, 0.3s) ease 0s;
    cursor: pointer;
    color: var(--ddd-theme-default-coalyGray);
    width: fit-content;
    border: var(--ddd-border-xs);
    background-color: var(--ddd-theme-default-white);
    font-family: var(--ddd-font-primary);
    font-weight: var(--ddd-font-weight-regular);
    font-size: var(--ddd-theme-body-font-size);
    line-height: 150%;
    letter-spacing: normal;
    padding: var(--ddd-spacing-2);
    border-radius: var(--ddd-radius-xs);
    border-color: var(--ddd-theme-default-potential50);
  }
  hax-body,
  .haxcms-theme-element {
    line-height: var(--ddd-lh-150);
    font-size: var(--ddd-theme-body-font-size);
    font-family: var(--ddd-font-primary);
    letter-spacing: normal;
    text-align: start;
  }
  @media (max-width: 900px) {
    hax-body,
    .haxcms-theme-element {
      text-align: start;
    }
  }
`;
export const DDDReset = unsafeCSS(DDDResetStart.cssText + DDDResetEnd.cssText);
/* For an element that renders authored HTML inside its own shadow DOM (on
   top of the DDDReset it gets from DDDSuper): the reading list rules
   followed by the reset rules that came after them, so the cascade order
   matches the page-level sheet exactly (for example a list-style
   treatment on a list after a Read heading). */
export const DDDReadingListStyles = [DDDReadingList, DDDResetEnd];

/* Breadcrumb: not part of the page-level sheet; site-breadcrumb (and any
   element that renders a .breadcrumb list) imports it into its styles */
export const DDDBreadcrumb = css`
  .breadcrumb {
    font-weight: var(--ddd-font-weight-light);
    margin: var(--ddd-spacing-6) 0;
    padding: 0;
    pointer-events: auto;
    list-style: "/";
    gap: var(--ddd-spacing-2);
    display: flex;
    flex-flow: row;
    color: light-dark(
      var(--ddd-theme-default-link),
      var(--ddd-theme-default-linkLight)
    );
    line-height: normal;
    text-align: start;
  }
  .breadcrumb li::marker {
    color: light-dark(black, white);
    font-weight: var(--ddd-font-weight-bold);
  }
  .breadcrumb li:first-child {
    list-style: none;
  }
  .breadcrumb li:last-child a {
    color: light-dark(black, white);
    pointer-events: none;
  }
  .breadcrumb li a {
    vertical-align: text-top;
    display: inline-block;
    padding: 0 var(--ddd-spacing-2);
    font-family: var(--ddd-font-navigation);
    font-weight: var(--ddd-font-weight-regular);
    text-decoration: none;
  }
  .breadcrumb li a:hover {
    text-decoration: underline;
    pointer-events: auto;
  }
`;
export const DDDPulseEffect = css`
  /* Apply primary color as pulse effect using CSS variable */
  :host([data-primary="0"]) {
    --ddd-animation-pulse-color: var(--ddd-primary-0-rgb);
  }
  :host([data-primary="1"]) {
    --ddd-animation-pulse-color: var(--ddd-primary-1-rgb);
  }
  :host([data-primary="2"]) {
    --ddd-animation-pulse-color: var(--ddd-primary-2-rgb);
  }
  :host([data-primary="3"]) {
    --ddd-animation-pulse-color: var(--ddd-primary-3-rgb);
  }
  :host([data-primary="4"]) {
    --ddd-animation-pulse-color: var(--ddd-primary-4-rgb);
  }
  :host([data-primary="5"]) {
    --ddd-animation-pulse-color: var(--ddd-primary-5-rgb);
  }
  :host([data-primary="6"]) {
    --ddd-animation-pulse-color: var(--ddd-primary-6-rgb);
  }
  :host([data-primary="7"]) {
    --ddd-animation-pulse-color: var(--ddd-primary-7-rgb);
  }
  :host([data-primary="8"]) {
    --ddd-animation-pulse-color: var(--ddd-primary-8-rgb);
  }
  :host([data-primary="9"]) {
    --ddd-animation-pulse-color: var(--ddd-primary-9-rgb);
  }
  :host([data-primary="10"]) {
    --ddd-animation-pulse-color: var(--ddd-primary-10-rgb);
  }
  :host([data-primary="11"]) {
    --ddd-animation-pulse-color: var(--ddd-primary-11-rgb);
  }
  :host([data-primary="12"]) {
    --ddd-animation-pulse-color: var(--ddd-primary-12-rgb);
  }
  :host([data-primary="13"]) {
    --ddd-animation-pulse-color: var(--ddd-primary-13-rgb);
  }
  :host([data-primary="14"]) {
    --ddd-animation-pulse-color: var(--ddd-primary-14-rgb);
  }
  :host([data-primary="15"]) {
    --ddd-animation-pulse-color: var(--ddd-primary-15-rgb);
  }
  :host([data-primary="16"]) {
    --ddd-animation-pulse-color: var(--ddd-primary-16-rgb);
  }
  :host([data-primary="17"]) {
    --ddd-animation-pulse-color: var(--ddd-primary-17-rgb);
  }
  :host([data-primary="18"]) {
    --ddd-animation-pulse-color: var(--ddd-primary-18-rgb);
  }
  :host([data-primary="19"]) {
    --ddd-animation-pulse-color: var(--ddd-primary-19-rgb);
  }
  :host([data-primary="20"]) {
    --ddd-animation-pulse-color: var(--ddd-primary-20-rgb);
  }
  :host([data-primary="21"]) {
    --ddd-animation-pulse-color: var(--ddd-primary-21-rgb);
  }
  :host([data-primary="22"]) {
    --ddd-animation-pulse-color: var(--ddd-primary-22-rgb);
  }
  :host([data-primary="23"]) {
    --ddd-animation-pulse-color: var(--ddd-primary-23-rgb);
  }
  :host([data-primary="24"]) {
    --ddd-animation-pulse-color: var(--ddd-primary-24-rgb);
  }
  :host([data-primary="25"]) {
    --ddd-animation-pulse-color: var(--ddd-primary-25-rgb);
  }

  /* two pulses, then it rests: an animated box-shadow repaints every frame,
     so an endless pulse kept the main thread busy for as long as the page
     was open, and motion that starts on its own must stop within five
     seconds (WCAG 2.2.2) */
  :host([data-pulse]) {
    --ddd-animation-pulse-size: var(--ddd-spacing-4);
    animation-delay: 2.8s;
    animation-name: pulse;
    animation-duration: 2s;
    animation-iteration-count: 2;
    z-index: 10000;
  }
  @media (prefers-reduced-motion: reduce) {
    :host([data-pulse]) {
      animation: none;
    }
  }
  :host([data-pulse="1"]) {
    --ddd-animation-pulse-size: var(--ddd-spacing-6);
  }
  :host([data-pulse="2"]) {
    --ddd-animation-pulse-size: var(--ddd-spacing-10);
  }
  :host([data-pulse]:not([data-primary])) {
    --ddd-animation-pulse-color: var(--ddd-primary-1-rgb);
  }
`;

export const DDDAnimations = css`
  @keyframes pulse {
    0% {
      box-shadow: 0 0 0 0 rgba(var(--ddd-animation-pulse-color));
    }
    70% {
      box-shadow: 0 0 0 var(--ddd-animation-pulse-size) rgba(0, 0, 0, 0); /* Use a transparent color derived from the original color */
    }
    100% {
      box-shadow: 0 0 0 0 rgba(0, 0, 0, 0); /* Same here */
    }
  }
`;

/* Palette accent roles (--ddd-palette-accent, -accent-ink, -marker,
   -secondary, -chip, -chip-ink, -tint) are set only inside a data-palette
   block, so with no palette they are undefined and every consumer falls
   back to what it drew before. They colour decorative accents only: seek
   bars, active edges, list markers, heading rules, instructional chips and
   their tint. Colour that carries meaning (--ddd-status-*, stop-note
   status, errors) never reads them.
   Accent priority, last match wins:
     1 element default   2 theme default (--ddd-theme-primary)
     3 theme palette     4 instructional significance / other indicator
     5 colour picked on the element itself (accent-color, data-primary)
   In var() fallbacks that reads 5, 4, 3, 2, 1.
   An accent or chip fill is always one of the palette colors, and its ink
   is the text color paired with that color (--ddd-palette-text-color-K on
   --ddd-palette-color-K), never a fixed DDD color, so the ink keeps the
   pair's 4.5:1 under every design system bridge.
   Each palette text color reads its hook first
   (--ddd-palette-N-text-color-K, unset in DDD): a design system bridge
   that remaps a palette color sets the hook where DDD's text color would
   drop below 4.5:1 on it (design-system/bridge/build-bridge.js). */
export const DDDPaletteStyles = css`
  /** Default Palette */
  html,
  :root {
    --ddd-palette-color-1: var(--ddd-theme-default-coalyGray);
    --ddd-palette-color-2: var(--simple-colors-default-theme-grey-9);
    --ddd-palette-color-3: var(--simple-colors-default-theme-grey-7);
    --ddd-palette-color-4: var(--simple-colors-default-theme-grey-5);
    --ddd-palette-color-5: var(--simple-colors-default-theme-grey-3);
    --ddd-palette-color-6: var(--simple-colors-default-theme-grey-11);
    --ddd-palette-color-7: var(--simple-colors-default-theme-amber-6);

    --ddd-palette-video-player-color: var(--ddd-theme-default-black);

    --ddd-palette-text-color-1: var(--ddd-theme-default-white);
    --ddd-palette-text-color-2: var(--simple-colors-default-theme-grey-4);
    --ddd-palette-text-color-3: var(--simple-colors-default-theme-grey-2);
    --ddd-palette-text-color-4: var(--simple-colors-default-theme-grey-10);
    --ddd-palette-text-color-5: var(--simple-colors-default-theme-grey-9);
    --ddd-palette-text-color-6: var(--simple-colors-default-theme-grey-4);
    --ddd-palette-text-color-7: var(--simple-colors-default-theme-grey-10);
  }

  /** Wisdom Walk Green */
  [data-palette="wisdom-walk-green"],
  [data-palette="0"] {
    --ddd-palette-color-1: var(--simple-colors-default-theme-green-10);
    --ddd-palette-color-2: var(--simple-colors-default-theme-lime-8);
    --ddd-palette-color-3: var(--simple-colors-fixed-theme-lime-7);
    --ddd-palette-color-4: var(--ddd-theme-default-futureLime);
    --ddd-palette-color-5: var(--simple-colors-default-theme-lime-5);
    --ddd-palette-color-6: var(--ddd-theme-default-inventOrange);
    --ddd-palette-color-7: var(--simple-colors-default-theme-orange-3);

    --ddd-palette-video-player-color: var(--ddd-theme-default-black);

    --ddd-palette-text-color-1: var(
      --ddd-palette-0-text-color-1,
      var(--simple-colors-fixed-theme-green-3)
    );
    --ddd-palette-text-color-2: var(
      --ddd-palette-0-text-color-2,
      var(--ddd-theme-default-white)
    );
    --ddd-palette-text-color-3: var(
      --ddd-palette-0-text-color-3,
      var(--ddd-theme-default-black)
    );
    --ddd-palette-text-color-4: var(
      --ddd-palette-0-text-color-4,
      var(--simple-colors-fixed-theme-teal-12)
    );
    --ddd-palette-text-color-5: var(
      --ddd-palette-0-text-color-5,
      var(--simple-colors-default-theme-lime-10)
    );
    --ddd-palette-text-color-6: var(
      --ddd-palette-0-text-color-6,
      var(--ddd-theme-default-coalyGray)
    );
    --ddd-palette-text-color-7: var(
      --ddd-palette-0-text-color-7,
      var(--simple-colors-default-theme-deep-orange-10)
    );
    /* accent roles: decorative accents only, never meaning (status) colours */
    --ddd-palette-accent: light-dark(
      var(--ddd-palette-color-3),
      var(--ddd-palette-color-4)
    );
    --ddd-palette-accent-ink: light-dark(
      var(--ddd-palette-text-color-3),
      var(--ddd-palette-text-color-4)
    );
    /* #99cc00 is futureLime */
    --ddd-palette-marker: light-dark(var(--ddd-palette-color-3), #99cc00);
    /* #e98300 is inventOrange */
    --ddd-palette-secondary: light-dark(
      var(--simple-colors-fixed-theme-green-10),
      #e98300
    );
    --ddd-palette-chip: light-dark(
      var(--ddd-palette-color-3),
      var(--ddd-palette-color-4)
    );
    --ddd-palette-chip-ink: light-dark(
      var(--ddd-palette-text-color-3),
      var(--ddd-palette-text-color-4)
    );
    --ddd-palette-tint: light-dark(
      color-mix(
        in srgb,
        var(--ddd-palette-color-3) 14%,
        var(--ddd-theme-default-white)
      ),
      color-mix(
        in srgb,
        var(--ddd-palette-color-4) 24%,
        var(--ddd-theme-default-potentialMidnight)
      )
    );
  }

  /** Very Violent Red */
  [data-palette="very-violent-red"],
  [data-palette="1"] {
    --ddd-palette-color-1: var(--simple-colors-fixed-theme-red-12);
    --ddd-palette-color-2: var(--simple-colors-fixed-theme-deep-orange-8);
    --ddd-palette-color-3: var(--simple-colors-default-theme-deep-orange-7);
    --ddd-palette-color-4: var(--ddd-theme-default-discoveryCoral);
    --ddd-palette-color-5: var(--simple-colors-default-theme-red-2);
    --ddd-palette-color-6: var(--ddd-theme-default-slateGray);
    --ddd-palette-color-7: var(--ddd-theme-default-pughBlue);

    /* text colors; to be used on top of corresponding palette-color */
    --ddd-palette-text-color-1: var(
      --ddd-palette-1-text-color-1,
      var(--simple-colors-fixed-theme-red-2)
    );
    --ddd-palette-text-color-2: var(
      --ddd-palette-1-text-color-2,
      var(--simple-colors-fixed-theme-red-1)
    );
    --ddd-palette-text-color-3: var(
      --ddd-palette-1-text-color-3,
      var(--simple-colors-default-theme-deep-orange-12)
    );
    --ddd-palette-text-color-4: var(
      --ddd-palette-1-text-color-4,
      var(--simple-colors-default-theme-red-12)
    );
    --ddd-palette-text-color-5: var(
      --ddd-palette-1-text-color-5,
      var(--simple-colors-default-theme-red-10)
    );
    --ddd-palette-text-color-6: var(
      --ddd-palette-1-text-color-6,
      var(--ddd-theme-default-skyLight)
    );
    --ddd-palette-text-color-7: var(
      --ddd-palette-1-text-color-7,
      var(--simple-colors-default-theme-blue-10)
    );
    /* accent roles: decorative accents only, never meaning (status) colours */
    --ddd-palette-accent: var(--ddd-palette-color-3);
    --ddd-palette-accent-ink: var(--ddd-palette-text-color-3);
    --ddd-palette-marker: var(--simple-colors-fixed-theme-deep-orange-7);
    /* nested list markers: the dark-mode color keeps 3:1 on a dark page */
    /* #f2665e is discoveryCoral */
    --ddd-palette-secondary: light-dark(var(--ddd-palette-color-2), #f2665e);
    --ddd-palette-chip: var(--ddd-palette-color-3);
    --ddd-palette-chip-ink: var(--ddd-palette-text-color-3);
    --ddd-palette-tint: light-dark(
      color-mix(
        in srgb,
        var(--ddd-palette-color-3) 14%,
        var(--ddd-theme-default-white)
      ),
      color-mix(
        in srgb,
        var(--ddd-palette-color-3) 24%,
        var(--ddd-theme-default-potentialMidnight)
      )
    );
  }

  /** Beetles Yellow */
  [data-palette="beetles-yellow"],
  [data-palette="2"] {
    --ddd-palette-color-1: var(--simple-colors-default-theme-orange-9);
    --ddd-palette-color-2: var(--simple-colors-fixed-theme-orange-7);
    --ddd-palette-color-3: var(--simple-colors-default-theme-orange-6);
    --ddd-palette-color-4: var(--simple-colors-fixed-theme-amber-6);
    --ddd-palette-color-5: var(--ddd-theme-default-keystoneYellow);
    --ddd-palette-color-6: var(--ddd-theme-default-creekTeal);
    --ddd-palette-color-7: var(--simple-colors-default-theme-cyan-1);

    --ddd-palette-video-player-color: var(--ddd-theme-default-black);

    /* text colors; to be used on top of corresponding palette-color */
    --ddd-palette-text-color-1: var(
      --ddd-palette-2-text-color-1,
      var(--simple-colors-fixed-theme-yellow-2)
    );
    --ddd-palette-text-color-2: var(
      --ddd-palette-2-text-color-2,
      var(--simple-colors-fixed-theme-orange-12)
    );
    --ddd-palette-text-color-3: var(
      --ddd-palette-2-text-color-3,
      var(--simple-colors-fixed-theme-orange-11)
    );
    --ddd-palette-text-color-4: var(
      --ddd-palette-2-text-color-4,
      var(--simple-colors-fixed-theme-orange-10)
    );
    --ddd-palette-text-color-5: var(
      --ddd-palette-2-text-color-5,
      var(--simple-colors-fixed-theme-deep-orange-11)
    );
    --ddd-palette-text-color-6: var(
      --ddd-palette-2-text-color-6,
      var(--simple-colors-fixed-theme-cyan-12)
    );
    --ddd-palette-text-color-7: var(
      --ddd-palette-2-text-color-7,
      var(--simple-colors-fixed-theme-light-blue-10)
    );
    /* accent roles: decorative accents only, never meaning (status) colours */
    --ddd-palette-accent: light-dark(
      var(--ddd-palette-color-2),
      var(--ddd-palette-color-4)
    );
    --ddd-palette-accent-ink: light-dark(
      var(--ddd-palette-text-color-2),
      var(--ddd-palette-text-color-4)
    );
    --ddd-palette-marker: light-dark(
      var(--ddd-palette-color-2),
      var(--ddd-palette-color-4)
    );
    /* #3ea39e is creekTeal */
    --ddd-palette-secondary: light-dark(#3ea39e, var(--ddd-palette-color-2));
    --ddd-palette-chip: light-dark(
      var(--ddd-palette-color-2),
      var(--ddd-palette-color-4)
    );
    --ddd-palette-chip-ink: light-dark(
      var(--ddd-palette-text-color-2),
      var(--ddd-palette-text-color-4)
    );
    --ddd-palette-tint: light-dark(
      color-mix(
        in srgb,
        var(--ddd-palette-color-2) 14%,
        var(--ddd-theme-default-white)
      ),
      color-mix(
        in srgb,
        var(--ddd-palette-color-4) 24%,
        var(--ddd-theme-default-potentialMidnight)
      )
    );
  }

  /* Offbrand Blue */
  [data-palette="offbrand-nittany-blue"],
  [data-palette="3"] {
    --ddd-palette-color-1: var(--ddd-theme-default-nittanyNavy);
    --ddd-palette-color-2: var(--simple-colors-fixed-theme-light-blue-10);
    --ddd-palette-color-3: var(--simple-colors-fixed-theme-light-blue-8);
    --ddd-palette-color-4: var(--simple-colors-fixed-theme-light-blue-6);
    --ddd-palette-color-5: var(--simple-colors-fixed-theme-cyan-2);
    --ddd-palette-color-6: var(--simple-colors-fixed-theme-orange-7);
    --ddd-palette-color-7: var(--ddd-theme-default-keystoneYellow);

    --ddd-palette-video-player-color: var(--ddd-theme-default-black);

    /* text colors; to be used on top of corresponding palette-color */
    --ddd-palette-text-color-1: var(
      --ddd-palette-3-text-color-1,
      var(--simple-colors-default-theme-light-blue-4)
    );
    --ddd-palette-text-color-2: var(
      --ddd-palette-3-text-color-2,
      var(--simple-colors-fixed-theme-cyan-2)
    );
    --ddd-palette-text-color-3: var(
      --ddd-palette-3-text-color-3,
      var(--ddd-theme-default-white)
    );
    --ddd-palette-text-color-4: var(
      --ddd-palette-3-text-color-4,
      var(--simple-colors-fixed-theme-blue-11)
    );
    --ddd-palette-text-color-5: var(
      --ddd-palette-3-text-color-5,
      var(--simple-colors-fixed-theme-light-blue-10)
    );
    --ddd-palette-text-color-6: var(
      --ddd-palette-3-text-color-6,
      var(--simple-colors-fixed-theme-orange-12)
    );
    --ddd-palette-text-color-7: var(
      --ddd-palette-3-text-color-7,
      var(--simple-colors-fixed-theme-orange-10)
    );
    /* accent roles: decorative accents only, never meaning (status) colours */
    --ddd-palette-accent: light-dark(
      var(--ddd-palette-color-3),
      var(--ddd-palette-color-4)
    );
    --ddd-palette-accent-ink: light-dark(
      var(--ddd-palette-text-color-3),
      var(--ddd-palette-text-color-4)
    );
    --ddd-palette-marker: light-dark(
      var(--ddd-palette-color-3),
      var(--ddd-palette-color-4)
    );
    --ddd-palette-secondary: var(--ddd-palette-color-6);
    --ddd-palette-chip: light-dark(
      var(--ddd-palette-color-3),
      var(--ddd-palette-color-4)
    );
    --ddd-palette-chip-ink: light-dark(
      var(--ddd-palette-text-color-3),
      var(--ddd-palette-text-color-4)
    );
    --ddd-palette-tint: light-dark(
      color-mix(
        in srgb,
        var(--ddd-palette-color-3) 14%,
        var(--ddd-theme-default-white)
      ),
      color-mix(
        in srgb,
        var(--ddd-palette-color-4) 24%,
        var(--ddd-theme-default-potentialMidnight)
      )
    );
  }

  /* Boring Blue Gray */
  [data-palette="boring-blue-gray"],
  [data-palette="4"] {
    --ddd-palette-color-1: var(--ddd-theme-default-coalyGray);
    --ddd-palette-color-2: var(--simple-colors-fixed-theme-blue-grey-9);
    --ddd-palette-color-3: var(--simple-colors-fixed-theme-blue-grey-8);
    --ddd-palette-color-4: var(--simple-colors-fixed-theme-blue-grey-6);
    --ddd-palette-color-5: var(--simple-colors-fixed-theme-blue-grey-4);
    --ddd-palette-color-6: var(--ddd-theme-default-slateGray);
    --ddd-palette-color-7: var(--simple-colors-fixed-theme-blue-grey-2);

    --ddd-palette-video-player-color: var(--ddd-theme-default-black);

    /* text colors; to be used on top of corresponding palette-color */
    --ddd-palette-text-color-1: var(
      --ddd-palette-4-text-color-1,
      var(--simple-colors-fixed-theme-blue-grey-2)
    );
    --ddd-palette-text-color-2: var(
      --ddd-palette-4-text-color-2,
      var(--simple-colors-fixed-theme-blue-grey-1)
    );
    --ddd-palette-text-color-3: var(
      --ddd-palette-4-text-color-3,
      var(--ddd-theme-default-white)
    );
    --ddd-palette-text-color-4: var(
      --ddd-palette-4-text-color-4,
      var(--simple-colors-fixed-theme-blue-grey-12)
    );
    --ddd-palette-text-color-5: var(
      --ddd-palette-4-text-color-5,
      var(--simple-colors-fixed-theme-blue-grey-11)
    );
    --ddd-palette-text-color-6: var(
      --ddd-palette-4-text-color-6,
      var(--simple-colors-fixed-theme-blue-grey-1)
    );
    --ddd-palette-text-color-7: var(
      --ddd-palette-4-text-color-7,
      var(--simple-colors-fixed-theme-blue-grey-10)
    );
    /* accent roles: decorative accents only, never meaning (status) colours */
    --ddd-palette-accent: light-dark(
      var(--ddd-palette-color-3),
      var(--ddd-palette-color-4)
    );
    --ddd-palette-accent-ink: light-dark(
      var(--ddd-palette-text-color-3),
      var(--ddd-palette-text-color-4)
    );
    --ddd-palette-marker: light-dark(
      var(--ddd-palette-color-3),
      var(--ddd-palette-color-4)
    );
    --ddd-palette-secondary: light-dark(
      var(--ddd-palette-color-4),
      var(--ddd-palette-color-7)
    );
    --ddd-palette-chip: light-dark(
      var(--ddd-palette-color-3),
      var(--ddd-palette-color-4)
    );
    --ddd-palette-chip-ink: light-dark(
      var(--ddd-palette-text-color-3),
      var(--ddd-palette-text-color-4)
    );
    --ddd-palette-tint: light-dark(
      color-mix(
        in srgb,
        var(--ddd-palette-color-3) 14%,
        var(--ddd-theme-default-white)
      ),
      color-mix(
        in srgb,
        var(--ddd-palette-color-4) 24%,
        var(--ddd-theme-default-potentialMidnight)
      )
    );
  }

  /** Monotone Gray */
  [data-palette="monotone"],
  [data-palette="5"] {
    --ddd-palette-color-1: var(--simple-colors-fixed-theme-grey-12);
    --ddd-palette-color-2: var(--ddd-theme-default-coalyGray);
    --ddd-palette-color-3: var(--simple-colors-fixed-theme-grey-9);
    --ddd-palette-color-4: var(--simple-colors-fixed-theme-grey-7);
    --ddd-palette-color-5: var(--simple-colors-fixed-theme-grey-5);
    --ddd-palette-color-6: var(--simple-colors-fixed-theme-grey-3);
    --ddd-palette-color-7: var(--ddd-theme-default-white);

    --ddd-palette-video-player-color: var(--ddd-theme-default-black);

    /* text colors; to be used on top of corresponding palette-color */
    --ddd-palette-text-color-1: var(
      --ddd-palette-5-text-color-1,
      var(--simple-colors-fixed-theme-blue-grey-1)
    );
    --ddd-palette-text-color-2: var(
      --ddd-palette-5-text-color-2,
      var(--simple-colors-fixed-theme-grey-1)
    );
    --ddd-palette-text-color-3: var(
      --ddd-palette-5-text-color-3,
      var(--simple-colors-fixed-theme-grey-1)
    );
    --ddd-palette-text-color-4: var(
      --ddd-palette-5-text-color-4,
      var(--simple-colors-fixed-theme-grey-1)
    );
    --ddd-palette-text-color-5: var(
      --ddd-palette-5-text-color-5,
      var(--simple-colors-fixed-theme-grey-12)
    );
    --ddd-palette-text-color-6: var(
      --ddd-palette-5-text-color-6,
      var(--simple-colors-fixed-theme-grey-12)
    );
    --ddd-palette-text-color-7: var(
      --ddd-palette-5-text-color-7,
      var(--simple-colors-fixed-theme-orange-12)
    );
    /* accent roles: decorative accents only, never meaning (status) colours */
    --ddd-palette-accent: light-dark(
      var(--ddd-palette-color-3),
      var(--ddd-palette-color-5)
    );
    --ddd-palette-accent-ink: light-dark(
      var(--ddd-palette-text-color-3),
      var(--ddd-palette-text-color-5)
    );
    --ddd-palette-marker: light-dark(
      var(--ddd-palette-color-3),
      var(--ddd-palette-color-5)
    );
    /* nested list markers: the dark-mode color keeps 3:1 on a dark page */
    --ddd-palette-secondary: light-dark(
      var(--ddd-palette-color-4),
      var(--ddd-palette-color-6)
    );
    --ddd-palette-chip: light-dark(
      var(--ddd-palette-color-3),
      var(--ddd-palette-color-5)
    );
    --ddd-palette-chip-ink: light-dark(
      var(--ddd-palette-text-color-3),
      var(--ddd-palette-text-color-5)
    );
    --ddd-palette-tint: light-dark(
      color-mix(
        in srgb,
        var(--ddd-palette-color-3) 14%,
        var(--ddd-theme-default-white)
      ),
      color-mix(
        in srgb,
        var(--ddd-palette-color-5) 24%,
        var(--ddd-theme-default-potentialMidnight)
      )
    );
  }

  /** Salmon Season */
  [data-palette="salmon-season"],
  [data-palette="6"] {
    --ddd-palette-color-1: var(--simple-colors-default-theme-pink-2);
    --ddd-palette-color-2: var(--simple-colors-default-theme-pink-4);
    --ddd-palette-color-3: var(--ddd-theme-default-original87Pink);
    --ddd-palette-color-4: var(--ddd-theme-default-discoveryCoral);
    --ddd-palette-color-5: var(--simple-colors-default-theme-red-10);
    --ddd-palette-color-6: var(--simple-colors-default-theme-lime-9);
    --ddd-palette-color-7: var(--simple-colors-default-theme-lime-5);

    --ddd-palette-video-player-color: var(--ddd-theme-default-black);
    --ddd-palette-video-player-caption-color: var(--ddd-theme-default-black);

    /* text colors; to be used on top of corresponding palette-color */
    --ddd-palette-text-color-1: var(
      --ddd-palette-6-text-color-1,
      var(--simple-colors-default-theme-pink-11)
    );
    --ddd-palette-text-color-2: var(
      --ddd-palette-6-text-color-2,
      var(--simple-colors-default-theme-pink-12)
    );
    --ddd-palette-text-color-3: var(
      --ddd-palette-6-text-color-3,
      var(--simple-colors-default-theme-pink-1)
    );
    --ddd-palette-text-color-4: var(
      --ddd-palette-6-text-color-4,
      var(--simple-colors-default-theme-red-12)
    );
    --ddd-palette-text-color-5: var(
      --ddd-palette-6-text-color-5,
      var(--simple-colors-default-theme-pink-2)
    );
    --ddd-palette-text-color-6: var(
      --ddd-palette-6-text-color-6,
      var(--simple-colors-default-theme-lime-1)
    );
    --ddd-palette-text-color-7: var(
      --ddd-palette-6-text-color-7,
      var(--simple-colors-default-theme-light-green-10)
    );
    /* accent roles: decorative accents only, never meaning (status) colours */
    --ddd-palette-accent: light-dark(
      var(--ddd-palette-color-3),
      var(--ddd-palette-color-4)
    );
    --ddd-palette-accent-ink: light-dark(
      var(--ddd-palette-text-color-3),
      var(--ddd-palette-text-color-4)
    );
    /* #bc204b is original87Pink */
    /* #f2665e is discoveryCoral */
    --ddd-palette-marker: light-dark(#bc204b, #f2665e);
    --ddd-palette-secondary: light-dark(
      var(--simple-colors-fixed-theme-lime-9),
      var(--simple-colors-fixed-theme-lime-5)
    );
    --ddd-palette-chip: light-dark(
      var(--ddd-palette-color-3),
      var(--ddd-palette-color-4)
    );
    --ddd-palette-chip-ink: light-dark(
      var(--ddd-palette-text-color-3),
      var(--ddd-palette-text-color-4)
    );
    --ddd-palette-tint: light-dark(
      color-mix(
        in srgb,
        var(--ddd-palette-color-3) 14%,
        var(--ddd-theme-default-white)
      ),
      color-mix(
        in srgb,
        var(--ddd-palette-color-4) 24%,
        var(--ddd-theme-default-potentialMidnight)
      )
    );
  }

  /** Tweedle Dee */
  [data-palette="tweedle-dee"],
  [data-palette="7"] {
    --ddd-palette-color-1: var(--simple-colors-default-theme-indigo-2);
    --ddd-palette-color-2: var(--simple-colors-default-theme-blue-5);
    --ddd-palette-color-3: var(--simple-colors-default-theme-light-blue-7);
    --ddd-palette-color-4: var(--simple-colors-default-theme-cyan-9);
    --ddd-palette-color-5: var(--simple-colors-default-theme-teal-10);
    --ddd-palette-color-6: var(--simple-colors-default-theme-purple-8);
    --ddd-palette-color-7: var(--simple-colors-default-theme-pink-7);

    --ddd-palette-video-player-color: var(--ddd-theme-default-black);

    /* text colors; to be used on top of corresponding palette-color */
    --ddd-palette-text-color-1: var(
      --ddd-palette-7-text-color-1,
      var(--simple-colors-default-theme-indigo-12)
    );
    --ddd-palette-text-color-2: var(
      --ddd-palette-7-text-color-2,
      var(--simple-colors-default-theme-light-blue-12)
    );
    --ddd-palette-text-color-3: var(
      --ddd-palette-7-text-color-3,
      var(--ddd-theme-default-black)
    );
    --ddd-palette-text-color-4: var(
      --ddd-palette-7-text-color-4,
      var(--simple-colors-default-theme-cyan-1)
    );
    --ddd-palette-text-color-5: var(
      --ddd-palette-7-text-color-5,
      var(--simple-colors-default-theme-teal-1)
    );
    --ddd-palette-text-color-6: var(
      --ddd-palette-7-text-color-6,
      var(--simple-colors-default-theme-purple-1)
    );
    --ddd-palette-text-color-7: var(
      --ddd-palette-7-text-color-7,
      var(--ddd-theme-default-white)
    );
    /* accent roles: decorative accents only, never meaning (status) colours */
    --ddd-palette-accent: var(--ddd-palette-color-3);
    --ddd-palette-accent-ink: var(--ddd-palette-text-color-3);
    --ddd-palette-marker: var(--simple-colors-fixed-theme-light-blue-7);
    /* nested list markers: the dark-mode color keeps 3:1 on a dark page */
    --ddd-palette-secondary: light-dark(
      var(--simple-colors-fixed-theme-pink-7),
      var(--simple-colors-fixed-theme-blue-5)
    );
    --ddd-palette-chip: var(--ddd-palette-color-3);
    --ddd-palette-chip-ink: var(--ddd-palette-text-color-3);
    --ddd-palette-tint: light-dark(
      color-mix(
        in srgb,
        var(--ddd-palette-color-3) 14%,
        var(--ddd-theme-default-white)
      ),
      color-mix(
        in srgb,
        var(--ddd-palette-color-3) 24%,
        var(--ddd-theme-default-potentialMidnight)
      )
    );
  }

  /* Sky and Ember */
  [data-palette="polaris-invent"],
  [data-palette="8"] {
    /* Derived from colors in polaris-invent-theme */
    --ddd-palette-color-1: var(--ddd-theme-default-skyBlue);
    --ddd-palette-color-2: var(--ddd-theme-default-beaver80);
    --ddd-palette-color-3: var(--ddd-theme-default-beaverBlue);
    --ddd-palette-color-4: var(--ddd-theme-default-nittanyNavy);
    --ddd-palette-color-5: var(--ddd-theme-default-limestoneLight);
    --ddd-palette-color-6: var(--ddd-theme-default-coalyGray);
    --ddd-palette-color-7: var(--ddd-theme-default-inventOrange);

    --ddd-palette-video-player-color: var(--ddd-theme-default-white);

    /* text colors; to be used on top of corresponding palette-color */
    --ddd-palette-text-color-1: var(
      --ddd-palette-8-text-color-1,
      var(--ddd-theme-default-coalyGray)
    );
    --ddd-palette-text-color-2: var(
      --ddd-palette-8-text-color-2,
      var(--ddd-theme-default-white)
    );
    --ddd-palette-text-color-3: var(
      --ddd-palette-8-text-color-3,
      var(--simple-colors-default-theme-cyan-2)
    );
    --ddd-palette-text-color-4: var(
      --ddd-palette-8-text-color-4,
      var(--simple-colors-default-theme-cyan-4)
    );
    --ddd-palette-text-color-5: var(
      --ddd-palette-8-text-color-5,
      var(--ddd-theme-default-coalyGray)
    );
    --ddd-palette-text-color-6: var(
      --ddd-palette-8-text-color-6,
      var(--ddd-theme-default-white)
    );
    --ddd-palette-text-color-7: var(
      --ddd-palette-8-text-color-7,
      var(--ddd-theme-default-coalyGray)
    );
    /* accent roles: decorative accents only, never meaning (status) colours */
    --ddd-palette-accent: var(--ddd-palette-color-1);
    --ddd-palette-accent-ink: var(--ddd-palette-text-color-1);
    --ddd-palette-marker: #009cde; /* skyBlue */
    /* #1e407c is beaverBlue */
    /* #e98300 is inventOrange */
    --ddd-palette-secondary: light-dark(#1e407c, #e98300);
    --ddd-palette-chip: var(--ddd-palette-color-1);
    --ddd-palette-chip-ink: var(--ddd-palette-text-color-1);
    --ddd-palette-tint: light-dark(
      color-mix(
        in srgb,
        var(--ddd-palette-color-1) 14%,
        var(--ddd-theme-default-white)
      ),
      color-mix(
        in srgb,
        var(--ddd-palette-color-1) 24%,
        var(--ddd-theme-default-potentialMidnight)
      )
    );
  }

  [data-palette="positively-purple"],
  [data-palette="9"] {
    --ddd-palette-color-1: var(--simple-colors-default-theme-deep-purple-2);
    --ddd-palette-color-2: var(--ddd-theme-default-wonderPurple);
    --ddd-palette-color-3: var(--ddd-theme-default-athertonViolet);
    --ddd-palette-color-4: var(--simple-colors-default-theme-deep-purple-11);
    --ddd-palette-color-5: var(--simple-colors-default-theme-deep-purple-12);
    --ddd-palette-color-6: var(--ddd-theme-default-shrineTan);
    --ddd-palette-color-7: var(--simple-colors-default-theme-brown-2);

    --ddd-palette-video-player-color: var(--ddd-theme-default-black);

    /* text colors; to be used on top of corresponding palette-color */
    --ddd-palette-text-color-1: var(
      --ddd-palette-9-text-color-1,
      var(--simple-colors-default-theme-deep-purple-11)
    );
    --ddd-palette-text-color-2: var(
      --ddd-palette-9-text-color-2,
      var(--ddd-theme-default-white)
    );
    --ddd-palette-text-color-3: var(
      --ddd-palette-9-text-color-3,
      var(--ddd-theme-default-coalyGray)
    );
    --ddd-palette-text-color-4: var(
      --ddd-palette-9-text-color-4,
      var(--simple-colors-default-theme-deep-purple-2)
    );
    --ddd-palette-text-color-5: var(
      --ddd-palette-9-text-color-5,
      var(--simple-colors-default-theme-deep-purple-5)
    );
    --ddd-palette-text-color-6: var(
      --ddd-palette-9-text-color-6,
      var(--ddd-theme-default-coalyGray)
    );
    --ddd-palette-text-color-7: var(
      --ddd-palette-9-text-color-7,
      var(--simple-colors-default-theme-brown-11)
    );
    /* accent roles: decorative accents only, never meaning (status) colours */
    --ddd-palette-accent: light-dark(
      var(--ddd-palette-color-2),
      var(--ddd-palette-color-3)
    );
    --ddd-palette-accent-ink: light-dark(
      var(--ddd-palette-text-color-2),
      var(--ddd-palette-text-color-3)
    );
    /* #491d70 is wonderPurple */
    /* #ac8dce is athertonViolet */
    --ddd-palette-marker: light-dark(#491d70, #ac8dce);
    /* #b88965 is shrineTan */
    --ddd-palette-secondary: #b88965;
    --ddd-palette-chip: light-dark(
      var(--ddd-palette-color-2),
      var(--ddd-palette-color-3)
    );
    --ddd-palette-chip-ink: light-dark(
      var(--ddd-palette-text-color-2),
      var(--ddd-palette-text-color-3)
    );
    --ddd-palette-tint: light-dark(
      color-mix(
        in srgb,
        var(--ddd-palette-color-2) 14%,
        var(--ddd-theme-default-white)
      ),
      color-mix(
        in srgb,
        var(--ddd-palette-color-3) 24%,
        var(--ddd-theme-default-potentialMidnight)
      )
    );
  }

  [data-palette="honey-bear"],
  [data-palette="10"] {
    --ddd-palette-color-1: var(--simple-colors-default-theme-deep-orange-1);
    --ddd-palette-color-2: var(--simple-colors-default-theme-deep-orange-3);
    --ddd-palette-color-3: var(--ddd-theme-default-landgrantBrown);
    --ddd-palette-color-4: var(--simple-colors-default-theme-brown-8);
    --ddd-palette-color-5: var(--simple-colors-default-theme-brown-11);
    --ddd-palette-color-6: var(--simple-colors-default-theme-amber-11);
    --ddd-palette-color-7: var(--simple-colors-default-theme-amber-12);

    --ddd-palette-video-player-color: var(--ddd-theme-default-black);

    /* text colors; to be used on top of corresponding palette-color */
    --ddd-palette-text-color-1: var(
      --ddd-palette-10-text-color-1,
      var(--ddd-theme-default-coalyGray)
    );
    --ddd-palette-text-color-2: var(
      --ddd-palette-10-text-color-2,
      var(--simple-colors-default-theme-orange-10)
    );
    --ddd-palette-text-color-3: var(
      --ddd-palette-10-text-color-3,
      var(--ddd-theme-default-white)
    );
    --ddd-palette-text-color-4: var(
      --ddd-palette-10-text-color-4,
      var(--simple-colors-default-theme-brown-1)
    );
    --ddd-palette-text-color-5: var(
      --ddd-palette-10-text-color-5,
      var(--simple-colors-default-theme-brown-2)
    );
    --ddd-palette-text-color-6: var(
      --ddd-palette-10-text-color-6,
      var(--simple-colors-default-theme-orange-3)
    );
    --ddd-palette-text-color-7: var(
      --ddd-palette-10-text-color-7,
      var(--simple-colors-default-theme-orange-4)
    );
    /* accent roles: decorative accents only, never meaning (status) colours */
    --ddd-palette-accent: light-dark(
      var(--ddd-palette-color-3),
      var(--ddd-palette-color-2)
    );
    --ddd-palette-accent-ink: light-dark(
      var(--ddd-palette-text-color-3),
      var(--ddd-palette-text-color-2)
    );
    /* #6a3028 is landgrantBrown */
    --ddd-palette-marker: light-dark(
      #6a3028,
      var(--simple-colors-fixed-theme-deep-orange-3)
    );
    --ddd-palette-secondary: light-dark(
      var(--simple-colors-fixed-theme-amber-11),
      var(--simple-colors-fixed-theme-deep-orange-1)
    );
    --ddd-palette-chip: light-dark(
      var(--ddd-palette-color-3),
      var(--ddd-palette-color-2)
    );
    --ddd-palette-chip-ink: light-dark(
      var(--ddd-palette-text-color-3),
      var(--ddd-palette-text-color-2)
    );
    --ddd-palette-tint: light-dark(
      color-mix(
        in srgb,
        var(--ddd-palette-color-3) 14%,
        var(--ddd-theme-default-white)
      ),
      color-mix(
        in srgb,
        var(--ddd-palette-color-2) 24%,
        var(--ddd-theme-default-potentialMidnight)
      )
    );
  }

  [data-palette="boldly-lion"],
  [data-palette="11"] {
    --ddd-palette-color-1: var(--ddd-theme-default-nittanyNavy);
    --ddd-palette-color-2: var(--ddd-theme-default-beaverBlue);
    --ddd-palette-color-3: var(--ddd-theme-default-pughBlue);
    --ddd-palette-color-4: var(--ddd-theme-default-slateGray);
    --ddd-palette-color-5: var(--ddd-theme-default-limestoneLight);
    --ddd-palette-color-6: var(--ddd-theme-default-coalyGray);
    --ddd-palette-color-7: var(--ddd-theme-default-keystoneYellow);

    --ddd-palette-video-player-color: var(--ddd-theme-default-white);
    --ddd-palette-video-player-caption-color: var(--ddd-theme-default-white);

    /* text colors; to be used on top of corresponding palette-color */
    --ddd-palette-text-color-1: var(
      --ddd-palette-11-text-color-1,
      var(--ddd-theme-default-white)
    );
    --ddd-palette-text-color-2: var(
      --ddd-palette-11-text-color-2,
      var(--ddd-theme-default-white)
    );
    --ddd-palette-text-color-3: var(
      --ddd-palette-11-text-color-3,
      var(--ddd-theme-default-coalyGray)
    );
    --ddd-palette-text-color-4: var(
      --ddd-palette-11-text-color-4,
      var(--ddd-theme-default-white)
    );
    --ddd-palette-text-color-5: var(
      --ddd-palette-11-text-color-5,
      var(--ddd-theme-default-nittanyNavy)
    );
    --ddd-palette-text-color-6: var(
      --ddd-palette-11-text-color-6,
      var(--ddd-theme-default-limestoneLight)
    );
    --ddd-palette-text-color-7: var(
      --ddd-palette-11-text-color-7,
      var(--ddd-theme-default-nittanyNavy)
    );
    /* accent roles: decorative accents only, never meaning (status) colours */
    --ddd-palette-accent: light-dark(
      var(--ddd-palette-color-2),
      var(--ddd-palette-color-3)
    );
    --ddd-palette-accent-ink: light-dark(
      var(--ddd-palette-text-color-2),
      var(--ddd-palette-text-color-3)
    );
    /* #1e407c is beaverBlue */
    /* #96bee6 is pughBlue */
    --ddd-palette-marker: light-dark(#1e407c, #96bee6);
    /* #001e44 is nittanyNavy */
    /* #ffd100 is keystoneYellow */
    --ddd-palette-secondary: light-dark(#001e44, #ffd100);
    --ddd-palette-chip: light-dark(
      var(--ddd-palette-color-2),
      var(--ddd-palette-color-3)
    );
    --ddd-palette-chip-ink: light-dark(
      var(--ddd-palette-text-color-2),
      var(--ddd-palette-text-color-3)
    );
    --ddd-palette-tint: light-dark(
      color-mix(
        in srgb,
        var(--ddd-palette-color-2) 14%,
        var(--ddd-theme-default-white)
      ),
      color-mix(
        in srgb,
        var(--ddd-palette-color-3) 24%,
        var(--ddd-theme-default-potentialMidnight)
      )
    );
  }

  /** Ocean Current */
  [data-palette="ocean-current"],
  [data-palette="12"] {
    --ddd-palette-color-1: var(--simple-colors-default-theme-indigo-1);
    --ddd-palette-color-2: var(--simple-colors-default-theme-blue-3);
    --ddd-palette-color-3: var(--simple-colors-default-theme-light-blue-6);
    --ddd-palette-color-4: var(--simple-colors-default-theme-cyan-7);
    --ddd-palette-color-5: var(--simple-colors-default-theme-teal-7);
    --ddd-palette-color-6: var(--simple-colors-default-theme-blue-grey-11);
    --ddd-palette-color-7: var(--simple-colors-default-theme-amber-7);

    --ddd-palette-video-player-color: var(--ddd-theme-default-black);

    /* text colors; to be used on top of corresponding palette-color */
    --ddd-palette-text-color-1: var(
      --ddd-palette-12-text-color-1,
      var(--simple-colors-default-theme-indigo-12)
    );
    --ddd-palette-text-color-2: var(
      --ddd-palette-12-text-color-2,
      var(--simple-colors-default-theme-light-blue-12)
    );
    --ddd-palette-text-color-3: var(
      --ddd-palette-12-text-color-3,
      var(--ddd-theme-default-coalyGray)
    );
    --ddd-palette-text-color-4: var(
      --ddd-palette-12-text-color-4,
      var(--ddd-theme-default-coalyGray)
    );
    --ddd-palette-text-color-5: var(
      --ddd-palette-12-text-color-5,
      var(--ddd-theme-default-black)
    );
    --ddd-palette-text-color-6: var(
      --ddd-palette-12-text-color-6,
      var(--simple-colors-default-theme-blue-grey-2)
    );
    --ddd-palette-text-color-7: var(
      --ddd-palette-12-text-color-7,
      var(--ddd-theme-default-coalyGray)
    );
    /* accent roles: decorative accents only, never meaning (status) colours */
    --ddd-palette-accent: var(--ddd-palette-color-4);
    --ddd-palette-accent-ink: var(--ddd-palette-text-color-4);
    --ddd-palette-marker: var(--simple-colors-fixed-theme-cyan-7);
    --ddd-palette-secondary: var(--simple-colors-fixed-theme-amber-7);
    --ddd-palette-chip: var(--ddd-palette-color-4);
    --ddd-palette-chip-ink: var(--ddd-palette-text-color-4);
    --ddd-palette-tint: light-dark(
      color-mix(
        in srgb,
        var(--ddd-palette-color-4) 14%,
        var(--ddd-theme-default-white)
      ),
      color-mix(
        in srgb,
        var(--ddd-palette-color-4) 24%,
        var(--ddd-theme-default-potentialMidnight)
      )
    );
  }

  /** Twilight Indigo */
  [data-palette="twilight-indigo"],
  [data-palette="13"] {
    --ddd-palette-color-1: var(--simple-colors-default-theme-deep-purple-1);
    --ddd-palette-color-2: var(--simple-colors-default-theme-indigo-3);
    --ddd-palette-color-3: var(--simple-colors-default-theme-indigo-6);
    --ddd-palette-color-4: var(--simple-colors-default-theme-deep-purple-8);
    --ddd-palette-color-5: var(--simple-colors-default-theme-purple-10);
    --ddd-palette-color-6: var(--simple-colors-default-theme-blue-grey-10);
    --ddd-palette-color-7: var(--simple-colors-default-theme-blue-grey-12);

    --ddd-palette-video-player-color: var(--ddd-theme-default-black);

    /* text colors; to be used on top of corresponding palette-color */
    --ddd-palette-text-color-1: var(
      --ddd-palette-13-text-color-1,
      var(--simple-colors-default-theme-deep-purple-12)
    );
    --ddd-palette-text-color-2: var(
      --ddd-palette-13-text-color-2,
      var(--simple-colors-default-theme-indigo-12)
    );
    --ddd-palette-text-color-3: var(
      --ddd-palette-13-text-color-3,
      var(--simple-colors-default-theme-indigo-12)
    );
    --ddd-palette-text-color-4: var(
      --ddd-palette-13-text-color-4,
      var(--simple-colors-default-theme-deep-purple-1)
    );
    --ddd-palette-text-color-5: var(
      --ddd-palette-13-text-color-5,
      var(--simple-colors-default-theme-purple-2)
    );
    --ddd-palette-text-color-6: var(
      --ddd-palette-13-text-color-6,
      var(--simple-colors-default-theme-blue-grey-1)
    );
    --ddd-palette-text-color-7: var(
      --ddd-palette-13-text-color-7,
      var(--simple-colors-default-theme-blue-grey-2)
    );
    /* accent roles: decorative accents only, never meaning (status) colours */
    --ddd-palette-accent: light-dark(
      var(--ddd-palette-color-4),
      var(--ddd-palette-color-3)
    );
    --ddd-palette-accent-ink: light-dark(
      var(--ddd-palette-text-color-4),
      var(--ddd-palette-text-color-3)
    );
    --ddd-palette-marker: light-dark(
      var(--simple-colors-fixed-theme-deep-purple-8),
      var(--simple-colors-fixed-theme-indigo-6)
    );
    --ddd-palette-secondary: light-dark(
      var(--simple-colors-fixed-theme-indigo-6),
      var(--simple-colors-fixed-theme-indigo-3)
    );
    --ddd-palette-chip: light-dark(
      var(--ddd-palette-color-4),
      var(--ddd-palette-color-3)
    );
    --ddd-palette-chip-ink: light-dark(
      var(--ddd-palette-text-color-4),
      var(--ddd-palette-text-color-3)
    );
    --ddd-palette-tint: light-dark(
      color-mix(
        in srgb,
        var(--ddd-palette-color-4) 14%,
        var(--ddd-theme-default-white)
      ),
      color-mix(
        in srgb,
        var(--ddd-palette-color-3) 24%,
        var(--ddd-theme-default-potentialMidnight)
      )
    );
  }

  /** Evergreen Earth */
  [data-palette="evergreen-earth"],
  [data-palette="14"] {
    --ddd-palette-color-1: var(--simple-colors-default-theme-green-2);
    --ddd-palette-color-2: var(--simple-colors-default-theme-green-5);
    --ddd-palette-color-3: var(--simple-colors-default-theme-light-green-7);
    --ddd-palette-color-4: var(--simple-colors-default-theme-lime-9);
    --ddd-palette-color-5: var(--simple-colors-default-theme-brown-7);
    --ddd-palette-color-6: var(--simple-colors-default-theme-amber-8);
    --ddd-palette-color-7: var(--simple-colors-default-theme-brown-11);

    --ddd-palette-video-player-color: var(--ddd-theme-default-black);

    /* text colors; to be used on top of corresponding palette-color */
    --ddd-palette-text-color-1: var(
      --ddd-palette-14-text-color-1,
      var(--simple-colors-default-theme-green-12)
    );
    --ddd-palette-text-color-2: var(
      --ddd-palette-14-text-color-2,
      var(--simple-colors-default-theme-green-12)
    );
    --ddd-palette-text-color-3: var(
      --ddd-palette-14-text-color-3,
      var(--ddd-theme-default-black)
    );
    --ddd-palette-text-color-4: var(
      --ddd-palette-14-text-color-4,
      var(--simple-colors-default-theme-lime-1)
    );
    --ddd-palette-text-color-5: var(
      --ddd-palette-14-text-color-5,
      var(--simple-colors-default-theme-brown-1)
    );
    --ddd-palette-text-color-6: var(
      --ddd-palette-14-text-color-6,
      var(--simple-colors-default-theme-amber-1)
    );
    --ddd-palette-text-color-7: var(
      --ddd-palette-14-text-color-7,
      var(--simple-colors-default-theme-brown-2)
    );
    /* accent roles: decorative accents only, never meaning (status) colours */
    --ddd-palette-accent: var(--ddd-palette-color-3);
    --ddd-palette-accent-ink: var(--ddd-palette-text-color-3);
    --ddd-palette-marker: var(--simple-colors-fixed-theme-light-green-7);
    /* nested list markers: the dark-mode color keeps 3:1 on a dark page */
    --ddd-palette-secondary: light-dark(
      var(--simple-colors-fixed-theme-amber-8),
      var(--simple-colors-fixed-theme-green-5)
    );
    --ddd-palette-chip: var(--ddd-palette-color-3);
    --ddd-palette-chip-ink: var(--ddd-palette-text-color-3);
    --ddd-palette-tint: light-dark(
      color-mix(
        in srgb,
        var(--ddd-palette-color-3) 14%,
        var(--ddd-theme-default-white)
      ),
      color-mix(
        in srgb,
        var(--ddd-palette-color-3) 24%,
        var(--ddd-theme-default-potentialMidnight)
      )
    );
  }

  /** Graphite Contrast */
  [data-palette="graphite-contrast"],
  [data-palette="15"] {
    --ddd-palette-color-1: var(--ddd-theme-default-coalyGray);
    --ddd-palette-color-2: var(--simple-colors-default-theme-blue-grey-9);
    --ddd-palette-color-3: var(--simple-colors-default-theme-grey-8);
    --ddd-palette-color-4: var(--simple-colors-default-theme-grey-5);
    --ddd-palette-color-5: var(--simple-colors-default-theme-blue-grey-3);
    --ddd-palette-color-6: var(--simple-colors-default-theme-cyan-7);
    --ddd-palette-color-7: var(--simple-colors-default-theme-amber-7);

    --ddd-palette-video-player-color: var(--ddd-theme-default-black);

    /* text colors; to be used on top of corresponding palette-color */
    --ddd-palette-text-color-1: var(
      --ddd-palette-15-text-color-1,
      var(--ddd-theme-default-white)
    );
    --ddd-palette-text-color-2: var(
      --ddd-palette-15-text-color-2,
      var(--ddd-theme-default-white)
    );
    --ddd-palette-text-color-3: var(
      --ddd-palette-15-text-color-3,
      var(--ddd-theme-default-white)
    );
    --ddd-palette-text-color-4: var(
      --ddd-palette-15-text-color-4,
      var(--ddd-theme-default-coalyGray)
    );
    --ddd-palette-text-color-5: var(
      --ddd-palette-15-text-color-5,
      var(--simple-colors-default-theme-blue-grey-12)
    );
    --ddd-palette-text-color-6: var(
      --ddd-palette-15-text-color-6,
      var(--ddd-theme-default-coalyGray)
    );
    --ddd-palette-text-color-7: var(
      --ddd-palette-15-text-color-7,
      var(--ddd-theme-default-coalyGray)
    );
    /* accent roles: decorative accents only, never meaning (status) colours */
    --ddd-palette-accent: var(--ddd-palette-color-6);
    --ddd-palette-accent-ink: var(--ddd-palette-text-color-6);
    --ddd-palette-marker: var(--simple-colors-fixed-theme-cyan-7);
    --ddd-palette-secondary: var(--simple-colors-fixed-theme-amber-7);
    --ddd-palette-chip: var(--ddd-palette-color-6);
    --ddd-palette-chip-ink: var(--ddd-palette-text-color-6);
    --ddd-palette-tint: light-dark(
      color-mix(
        in srgb,
        var(--ddd-palette-color-6) 14%,
        var(--ddd-theme-default-white)
      ),
      color-mix(
        in srgb,
        var(--ddd-palette-color-6) 24%,
        var(--ddd-theme-default-potentialMidnight)
      )
    );
  }

  /** Tidepool Teal: teal and aqua with coral and sand accents. Literal values; every
   * text-color-N meets WCAG AA (4.5:1) on color-N */
  [data-palette="tidepool-teal"],
  [data-palette="16"] {
    --ddd-palette-color-1: #00302c;
    --ddd-palette-color-2: #00594f;
    --ddd-palette-color-3: #00897b;
    --ddd-palette-color-4: #2ec4b6;
    --ddd-palette-color-5: #b2f2ea;
    --ddd-palette-color-6: #ff7f61;
    --ddd-palette-color-7: #ffe29a;

    --ddd-palette-video-player-color: var(--ddd-theme-default-black);

    /* text colors; to be used on top of corresponding palette-color */
    --ddd-palette-text-color-1: var(--ddd-palette-16-text-color-1, #0bcbbb);
    --ddd-palette-text-color-2: var(--ddd-palette-16-text-color-2, #adfbf2);
    --ddd-palette-text-color-3: var(--ddd-palette-16-text-color-3, #000000);
    --ddd-palette-text-color-4: var(--ddd-palette-16-text-color-4, #0a2926);
    --ddd-palette-text-color-5: var(--ddd-palette-16-text-color-5, #0e534a);
    --ddd-palette-text-color-6: var(--ddd-palette-16-text-color-6, #300b03);
    --ddd-palette-text-color-7: var(--ddd-palette-16-text-color-7, #5c4305);
    /* accent roles: decorative accents only, never meaning (status) colours */
    --ddd-palette-accent: light-dark(
      var(--ddd-palette-color-3),
      var(--ddd-palette-color-4)
    );
    --ddd-palette-accent-ink: light-dark(
      var(--ddd-palette-text-color-3),
      var(--ddd-palette-text-color-4)
    );
    --ddd-palette-marker: light-dark(
      var(--ddd-palette-color-3),
      var(--ddd-palette-color-4)
    );
    --ddd-palette-secondary: light-dark(
      var(--ddd-palette-color-2),
      var(--ddd-palette-color-6)
    );
    --ddd-palette-chip: light-dark(
      var(--ddd-palette-color-3),
      var(--ddd-palette-color-4)
    );
    --ddd-palette-chip-ink: light-dark(
      var(--ddd-palette-text-color-3),
      var(--ddd-palette-text-color-4)
    );
    --ddd-palette-tint: light-dark(
      color-mix(
        in srgb,
        var(--ddd-palette-color-3) 14%,
        var(--ddd-theme-default-white)
      ),
      color-mix(
        in srgb,
        var(--ddd-palette-color-4) 24%,
        var(--ddd-theme-default-potentialMidnight)
      )
    );
  }

  /** Desert Dune: umber, clay, terracotta and sand with sage and dusty teal accents. Literal values; every
   * text-color-N meets WCAG AA (4.5:1) on color-N */
  [data-palette="desert-dune"],
  [data-palette="17"] {
    --ddd-palette-color-1: #3b2416;
    --ddd-palette-color-2: #7a4a2a;
    --ddd-palette-color-3: #b5713e;
    --ddd-palette-color-4: #d9a066;
    --ddd-palette-color-5: #f1dfc4;
    --ddd-palette-color-6: #6e8b6b;
    --ddd-palette-color-7: #2f5d6b;

    --ddd-palette-video-player-color: var(--ddd-theme-default-black);

    /* text colors; to be used on top of corresponding palette-color */
    --ddd-palette-text-color-1: var(--ddd-palette-17-text-color-1, #d7ad93);
    --ddd-palette-text-color-2: var(--ddd-palette-17-text-color-2, #fcf9f7);
    --ddd-palette-text-color-3: var(--ddd-palette-17-text-color-3, #000000);
    --ddd-palette-text-color-4: var(--ddd-palette-17-text-color-4, #2d1c0b);
    --ddd-palette-text-color-5: var(--ddd-palette-17-text-color-5, #5f4216);
    --ddd-palette-text-color-6: var(--ddd-palette-17-text-color-6, #000000);
    --ddd-palette-text-color-7: var(--ddd-palette-17-text-color-7, #fbfdfd);
    /* accent roles: decorative accents only, never meaning (status) colours */
    --ddd-palette-accent: var(--ddd-palette-color-3);
    --ddd-palette-accent-ink: var(--ddd-palette-text-color-3);
    --ddd-palette-marker: var(--ddd-palette-color-3);
    --ddd-palette-secondary: light-dark(
      var(--ddd-palette-color-7),
      var(--ddd-palette-color-4)
    );
    --ddd-palette-chip: var(--ddd-palette-color-3);
    --ddd-palette-chip-ink: var(--ddd-palette-text-color-3);
    --ddd-palette-tint: light-dark(
      color-mix(
        in srgb,
        var(--ddd-palette-color-3) 14%,
        var(--ddd-theme-default-white)
      ),
      color-mix(
        in srgb,
        var(--ddd-palette-color-3) 24%,
        var(--ddd-theme-default-potentialMidnight)
      )
    );
  }

  /** Berry Bramble: berry and magenta with leaf green and gold accents. Literal values; every
   * text-color-N meets WCAG AA (4.5:1) on color-N */
  [data-palette="berry-bramble"],
  [data-palette="18"] {
    --ddd-palette-color-1: #2e0624;
    --ddd-palette-color-2: #6b0f4f;
    --ddd-palette-color-3: #a3176f;
    --ddd-palette-color-4: #d94e9b;
    --ddd-palette-color-5: #f7c6e2;
    --ddd-palette-color-6: #3f7d3a;
    --ddd-palette-color-7: #f2b33d;

    --ddd-palette-video-player-color: var(--ddd-theme-default-black);

    /* text colors; to be used on top of corresponding palette-color */
    --ddd-palette-text-color-1: var(--ddd-palette-18-text-color-1, #ed78d0);
    --ddd-palette-text-color-2: var(--ddd-palette-18-text-color-2, #f5b7e2);
    --ddd-palette-text-color-3: var(--ddd-palette-18-text-color-3, #fefbfd);
    --ddd-palette-text-color-4: var(--ddd-palette-18-text-color-4, #000000);
    --ddd-palette-text-color-5: var(--ddd-palette-18-text-color-5, #79114c);
    --ddd-palette-text-color-6: var(--ddd-palette-18-text-color-6, #ffffff);
    --ddd-palette-text-color-7: var(--ddd-palette-18-text-color-7, #3e2a04);
    /* accent roles: decorative accents only, never meaning (status) colours */
    --ddd-palette-accent: light-dark(
      var(--ddd-palette-color-3),
      var(--ddd-palette-color-4)
    );
    --ddd-palette-accent-ink: light-dark(
      var(--ddd-palette-text-color-3),
      var(--ddd-palette-text-color-4)
    );
    --ddd-palette-marker: light-dark(
      var(--ddd-palette-color-3),
      var(--ddd-palette-color-4)
    );
    --ddd-palette-secondary: light-dark(
      var(--ddd-palette-color-4),
      var(--ddd-palette-color-7)
    );
    --ddd-palette-chip: light-dark(
      var(--ddd-palette-color-3),
      var(--ddd-palette-color-4)
    );
    --ddd-palette-chip-ink: light-dark(
      var(--ddd-palette-text-color-3),
      var(--ddd-palette-text-color-4)
    );
    --ddd-palette-tint: light-dark(
      color-mix(
        in srgb,
        var(--ddd-palette-color-3) 14%,
        var(--ddd-theme-default-white)
      ),
      color-mix(
        in srgb,
        var(--ddd-palette-color-4) 24%,
        var(--ddd-theme-default-potentialMidnight)
      )
    );
  }

  /** Clear Sight: the Okabe-Ito colorblind-safe set. Literal values; every
   * text-color-N meets WCAG AA (4.5:1) on color-N */
  [data-palette="clear-sight"],
  [data-palette="19"] {
    --ddd-palette-color-1: #000000;
    --ddd-palette-color-2: #0072b2;
    --ddd-palette-color-3: #009e73;
    --ddd-palette-color-4: #56b4e9;
    --ddd-palette-color-5: #f0e442;
    --ddd-palette-color-6: #d55e00;
    --ddd-palette-color-7: #cc79a7;

    --ddd-palette-video-player-color: var(--ddd-theme-default-black);

    /* text colors; to be used on top of corresponding palette-color */
    --ddd-palette-text-color-1: var(--ddd-palette-19-text-color-1, #ffffff);
    --ddd-palette-text-color-2: var(--ddd-palette-19-text-color-2, #ffffff);
    --ddd-palette-text-color-3: var(--ddd-palette-19-text-color-3, #000000);
    --ddd-palette-text-color-4: var(--ddd-palette-19-text-color-4, #062232);
    --ddd-palette-text-color-5: var(--ddd-palette-19-text-color-5, #4c4706);
    --ddd-palette-text-color-6: var(--ddd-palette-19-text-color-6, #000000);
    --ddd-palette-text-color-7: var(--ddd-palette-19-text-color-7, #000000);
    /* accent roles: decorative accents only, never meaning (status) colours */
    --ddd-palette-accent: light-dark(
      var(--ddd-palette-color-2),
      var(--ddd-palette-color-3)
    );
    --ddd-palette-accent-ink: light-dark(
      var(--ddd-palette-text-color-2),
      var(--ddd-palette-text-color-3)
    );
    --ddd-palette-marker: light-dark(
      var(--ddd-palette-color-2),
      var(--ddd-palette-color-3)
    );
    --ddd-palette-secondary: var(--ddd-palette-color-6);
    --ddd-palette-chip: light-dark(
      var(--ddd-palette-color-2),
      var(--ddd-palette-color-3)
    );
    --ddd-palette-chip-ink: light-dark(
      var(--ddd-palette-text-color-2),
      var(--ddd-palette-text-color-3)
    );
    --ddd-palette-tint: light-dark(
      color-mix(
        in srgb,
        var(--ddd-palette-color-2) 14%,
        var(--ddd-theme-default-white)
      ),
      color-mix(
        in srgb,
        var(--ddd-palette-color-3) 24%,
        var(--ddd-theme-default-potentialMidnight)
      )
    );
  }

  /**
   * Link role: text color for links (and other palette-colored text) sitting
   * on the page surface. Invariant: it reads at 4.5:1 or better on the light
   * page surface in light mode and on the dark page surface in dark mode, in
   * every palette and under every bridged design system, whatever order a
   * palette's color slots run in. It keeps the palette's own accent hue: the
   * accent slots are clamped in OKLCH lightness (at most the light maximum in
   * light mode, at least the dark minimum in dark mode), so a bridge that
   * remaps the underlying colors cannot push it out of range. Browsers
   * without relative color syntax use DDD's link colors instead.
   * Themes and elements use this, never a palette slot by number, for text
   * on the page surface. Its two halves serve a surface that keeps one
   * lightness in both schemes (a white button in dark mode, say):
   * --ddd-palette-link-on-light reads on white and limestone max light,
   * --ddd-palette-link-on-dark on coaly gray and potential midnight.
   */
  html,
  :root,
  [data-palette] {
    --ddd-palette-link-light-max: 0.5;
    --ddd-palette-link-dark-min: 0.8;
  }
  [data-palette] {
    --ddd-palette-link-on-light: var(--ddd-theme-default-link);
    --ddd-palette-link-on-dark: var(--ddd-theme-default-linkLight);
    --ddd-palette-link: light-dark(
      var(--ddd-palette-link-on-light),
      var(--ddd-palette-link-on-dark)
    );
  }
  @supports (color: oklch(from red l c h)) {
    [data-palette="wisdom-walk-green"],
    [data-palette="0"] {
      --ddd-palette-link-on-light: oklch(
        from var(--ddd-palette-color-3)
          min(l, var(--ddd-palette-link-light-max)) c h
      );
      --ddd-palette-link-on-dark: oklch(
        from var(--ddd-palette-color-4) max(l, var(--ddd-palette-link-dark-min))
          c h
      );
    }
    [data-palette="very-violent-red"],
    [data-palette="1"] {
      --ddd-palette-link-on-light: oklch(
        from var(--ddd-palette-color-3)
          min(l, var(--ddd-palette-link-light-max)) c h
      );
      --ddd-palette-link-on-dark: oklch(
        from var(--ddd-palette-color-3) max(l, var(--ddd-palette-link-dark-min))
          c h
      );
    }
    [data-palette="beetles-yellow"],
    [data-palette="2"] {
      --ddd-palette-link-on-light: oklch(
        from var(--ddd-palette-color-2)
          min(l, var(--ddd-palette-link-light-max)) c h
      );
      --ddd-palette-link-on-dark: oklch(
        from var(--ddd-palette-color-4) max(l, var(--ddd-palette-link-dark-min))
          c h
      );
    }
    [data-palette="offbrand-nittany-blue"],
    [data-palette="3"] {
      --ddd-palette-link-on-light: oklch(
        from var(--ddd-palette-color-3)
          min(l, var(--ddd-palette-link-light-max)) c h
      );
      --ddd-palette-link-on-dark: oklch(
        from var(--ddd-palette-color-4) max(l, var(--ddd-palette-link-dark-min))
          c h
      );
    }
    [data-palette="boring-blue-gray"],
    [data-palette="4"] {
      --ddd-palette-link-on-light: oklch(
        from var(--ddd-palette-color-3)
          min(l, var(--ddd-palette-link-light-max)) c h
      );
      --ddd-palette-link-on-dark: oklch(
        from var(--ddd-palette-color-4) max(l, var(--ddd-palette-link-dark-min))
          c h
      );
    }
    [data-palette="monotone"],
    [data-palette="5"] {
      --ddd-palette-link-on-light: oklch(
        from var(--ddd-palette-color-3)
          min(l, var(--ddd-palette-link-light-max)) c h
      );
      --ddd-palette-link-on-dark: oklch(
        from var(--ddd-palette-color-5) max(l, var(--ddd-palette-link-dark-min))
          c h
      );
    }
    [data-palette="salmon-season"],
    [data-palette="6"] {
      --ddd-palette-link-on-light: oklch(
        from var(--ddd-palette-color-3)
          min(l, var(--ddd-palette-link-light-max)) c h
      );
      --ddd-palette-link-on-dark: oklch(
        from var(--ddd-palette-color-4) max(l, var(--ddd-palette-link-dark-min))
          c h
      );
    }
    [data-palette="tweedle-dee"],
    [data-palette="7"] {
      --ddd-palette-link-on-light: oklch(
        from var(--ddd-palette-color-3)
          min(l, var(--ddd-palette-link-light-max)) c h
      );
      --ddd-palette-link-on-dark: oklch(
        from var(--ddd-palette-color-3) max(l, var(--ddd-palette-link-dark-min))
          c h
      );
    }
    [data-palette="polaris-invent"],
    [data-palette="8"] {
      --ddd-palette-link-on-light: oklch(
        from var(--ddd-palette-color-1)
          min(l, var(--ddd-palette-link-light-max)) c h
      );
      --ddd-palette-link-on-dark: oklch(
        from var(--ddd-palette-color-1) max(l, var(--ddd-palette-link-dark-min))
          c h
      );
    }
    [data-palette="positively-purple"],
    [data-palette="9"] {
      --ddd-palette-link-on-light: oklch(
        from var(--ddd-palette-color-2)
          min(l, var(--ddd-palette-link-light-max)) c h
      );
      --ddd-palette-link-on-dark: oklch(
        from var(--ddd-palette-color-3) max(l, var(--ddd-palette-link-dark-min))
          c h
      );
    }
    [data-palette="honey-bear"],
    [data-palette="10"] {
      --ddd-palette-link-on-light: oklch(
        from var(--ddd-palette-color-3)
          min(l, var(--ddd-palette-link-light-max)) c h
      );
      --ddd-palette-link-on-dark: oklch(
        from var(--ddd-palette-color-2) max(l, var(--ddd-palette-link-dark-min))
          c h
      );
    }
    [data-palette="boldly-lion"],
    [data-palette="11"] {
      --ddd-palette-link-on-light: oklch(
        from var(--ddd-palette-color-2)
          min(l, var(--ddd-palette-link-light-max)) c h
      );
      --ddd-palette-link-on-dark: oklch(
        from var(--ddd-palette-color-3) max(l, var(--ddd-palette-link-dark-min))
          c h
      );
    }
    [data-palette="ocean-current"],
    [data-palette="12"] {
      --ddd-palette-link-on-light: oklch(
        from var(--ddd-palette-color-4)
          min(l, var(--ddd-palette-link-light-max)) c h
      );
      --ddd-palette-link-on-dark: oklch(
        from var(--ddd-palette-color-4) max(l, var(--ddd-palette-link-dark-min))
          c h
      );
    }
    [data-palette="twilight-indigo"],
    [data-palette="13"] {
      --ddd-palette-link-on-light: oklch(
        from var(--ddd-palette-color-4)
          min(l, var(--ddd-palette-link-light-max)) c h
      );
      --ddd-palette-link-on-dark: oklch(
        from var(--ddd-palette-color-3) max(l, var(--ddd-palette-link-dark-min))
          c h
      );
    }
    [data-palette="evergreen-earth"],
    [data-palette="14"] {
      --ddd-palette-link-on-light: oklch(
        from var(--ddd-palette-color-3)
          min(l, var(--ddd-palette-link-light-max)) c h
      );
      --ddd-palette-link-on-dark: oklch(
        from var(--ddd-palette-color-3) max(l, var(--ddd-palette-link-dark-min))
          c h
      );
    }
    [data-palette="graphite-contrast"],
    [data-palette="15"] {
      --ddd-palette-link-on-light: oklch(
        from var(--ddd-palette-color-6)
          min(l, var(--ddd-palette-link-light-max)) c h
      );
      --ddd-palette-link-on-dark: oklch(
        from var(--ddd-palette-color-6) max(l, var(--ddd-palette-link-dark-min))
          c h
      );
    }
    [data-palette="tidepool-teal"],
    [data-palette="16"] {
      --ddd-palette-link-on-light: oklch(
        from var(--ddd-palette-color-3)
          min(l, var(--ddd-palette-link-light-max)) c h
      );
      --ddd-palette-link-on-dark: oklch(
        from var(--ddd-palette-color-4) max(l, var(--ddd-palette-link-dark-min))
          c h
      );
    }
    [data-palette="desert-dune"],
    [data-palette="17"] {
      --ddd-palette-link-on-light: oklch(
        from var(--ddd-palette-color-3)
          min(l, var(--ddd-palette-link-light-max)) c h
      );
      --ddd-palette-link-on-dark: oklch(
        from var(--ddd-palette-color-3) max(l, var(--ddd-palette-link-dark-min))
          c h
      );
    }
    [data-palette="berry-bramble"],
    [data-palette="18"] {
      --ddd-palette-link-on-light: oklch(
        from var(--ddd-palette-color-3)
          min(l, var(--ddd-palette-link-light-max)) c h
      );
      --ddd-palette-link-on-dark: oklch(
        from var(--ddd-palette-color-4) max(l, var(--ddd-palette-link-dark-min))
          c h
      );
    }
    [data-palette="clear-sight"],
    [data-palette="19"] {
      --ddd-palette-link-on-light: oklch(
        from var(--ddd-palette-color-2)
          min(l, var(--ddd-palette-link-light-max)) c h
      );
      --ddd-palette-link-on-dark: oklch(
        from var(--ddd-palette-color-3) max(l, var(--ddd-palette-link-dark-min))
          c h
      );
    }
  }
`;

// export that has all of them for easy stamping as a single sheet
export const DDDAllStyles = [
  DDDGlobalStyles,
  DDDVariables,
  DDDPaletteStyles,
  DDDDataAttributesStart,
  DDDSkeleton,
  DDDDataAttributesEnd,
  ...instructionalStyles,
  DDDResetStart,
  DDDReadingList,
  DDDResetEnd,
  DDDAnimations,
];
