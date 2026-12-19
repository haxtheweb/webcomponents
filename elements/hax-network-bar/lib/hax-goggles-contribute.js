/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
import { html } from "lit";

/**
 * Contributing to HAX happens through the goggles: one Merlin option, the
 * same everywhere it shows (the HAXcms editor, the sites dashboard and the
 * network bar on every public HAX site), so the goggles are the one way in.
 *
 * Each place that defines the option keeps these strings in its own `this.t`
 * (so they are translated with the rest of that element) and passes itself
 * as `host`. GOGGLES_CONTRIBUTE_T is the English those keys hold.
 */
export const GOGGLES_CONTRIBUTE_T = {
  gogglesContribute: "Contribute with the goggles",
  gogglesContributeAbout:
    "Put on the goggles to learn how HAX is made and help make it better: X-ray any piece to see the code behind it, see who built it, report a bug or an idea with a screenshot pointed right at it, fix a translation in your language, and find the open issues for what is in front of you.",
  gogglesProjectLinks: "More about the project",
  gogglesLinkLab: "HAX Lab: how to get involved",
  gogglesLinkPraw: "PRAW: the people, ideas and stories behind HAX",
  gogglesLinkLearn: "Learn HAX: tutorials",
  gogglesLinkCode: "HAX on GitHub: the code",
  gogglesReportIssue: "Community: Report an issue",
  gogglesReportIssueAbout:
    "Put on the goggles with Flag, click the piece that is broken and fill in what happened. Submit opens a GitHub issue already filled in, screenshot and all.",
  gogglesRequestFeature: "Community: Request a feature",
  gogglesRequestFeatureAbout:
    "Put on the goggles with Flag, click the piece you want more from and say what you wish it did. Submit opens a GitHub issue already filled in.",
  gogglesReportDocs: "Community: Report confusing help or docs",
  gogglesReportDocsAbout:
    "Put on the goggles with Flag, click the piece that confused you and say what was unclear. Submit opens a GitHub issue already filled in.",
  gogglesReportA11y: "Community: Report an accessibility problem",
  gogglesReportA11yAbout:
    "Put on the goggles with Flag, click the piece you could not use and say how you were trying to use it. Submit opens a GitHub issue already filled in.",
  gogglesSuggestTemplate: "Community: Suggest a template",
  gogglesSuggestTemplateAbout:
    "Put on the goggles with Flag, click the piece you'd like to reuse and say what it's for. Submit opens a GitHub issue with its HTML and a screenshot, so it can become a template anyone can insert.",
  gogglesReportTranslation: "Community: Report a translation problem",
  gogglesReportTranslationAbout:
    "Put on the goggles with Translate, click the words that are wrong in your language and give the right ones. Submit opens a GitHub issue already filled in.",
};

/** Where the details send people to learn more about the project (keys into `host.t`) */
export const GOGGLES_PROJECT_LINKS = [
  { label: "gogglesLinkLab", href: "https://lab.hax.cloud" },
  { label: "gogglesLinkPraw", href: "https://hax.cloud" },
  { label: "gogglesLinkLearn", href: "https://learn.hax.cloud" },
  { label: "gogglesLinkCode", href: "https://github.com/haxtheweb" },
];

/** Searches that find the option */
export const GOGGLES_CONTRIBUTE_TAGS = [
  "community",
  "contribute",
  "goggles",
  "bug",
  "Bug report",
  "Feature request",
  "idea",
  "issue",
  "report",
  "translate",
  "translation",
  "x-ray",
  "makers",
  "learn",
  "help",
];

/**
 * Shortcuts straight into one of the goggles' report forms, so a search for
 * "report issue" or "translation" lands on the thing someone came to do.
 * Each puts the goggles on with its lens and, for Flag, the kind of report
 * already picked; the form still opens on whatever piece they click, and
 * Submit sends it to GitHub prefilled, as from the goggles themselves.
 * `kind` is one of the Flag form's choices (bug, wish, docs, a11y, template).
 */
export const GOGGLES_SHORTCUTS = [
  {
    id: "report-issue",
    lens: "flag",
    kind: "bug",
    title: "gogglesReportIssue",
    about: "gogglesReportIssueAbout",
    icon: "icons:bug-report",
    tags: [
      "issue",
      "submit issue",
      "report issue",
      "report a bug",
      "bug",
      "broken",
      "problem",
      "error",
      "github",
    ],
  },
  {
    id: "request-feature",
    lens: "flag",
    kind: "wish",
    title: "gogglesRequestFeature",
    about: "gogglesRequestFeatureAbout",
    icon: "icons:lightbulb-outline",
    tags: [
      "feature",
      "feature request",
      "request",
      "idea",
      "wish",
      "suggestion",
      "github",
    ],
  },
  {
    id: "report-docs",
    lens: "flag",
    kind: "docs",
    title: "gogglesReportDocs",
    about: "gogglesReportDocsAbout",
    icon: "icons:help-outline",
    tags: ["docs", "documentation", "help", "confusing", "unclear", "github"],
  },
  {
    id: "suggest-template",
    lens: "flag",
    kind: "template",
    title: "gogglesSuggestTemplate",
    about: "gogglesSuggestTemplateAbout",
    icon: "icons:view-quilt",
    tags: ["template", "suggest template", "reuse", "stax", "github"],
  },
  {
    id: "report-a11y",
    // the breadcrumb reads the path in words; "a11y" is jargon
    // (haxtheweb/issues#3542 D14)
    path: "report-an-accessibility-issue",
    lens: "flag",
    kind: "a11y",
    title: "gogglesReportA11y",
    about: "gogglesReportA11yAbout",
    icon: "icons:accessibility",
    tags: [
      "accessibility",
      "a11y",
      "screen reader",
      "keyboard",
      "contrast",
      "can't use",
      "github",
    ],
  },
  {
    id: "report-translation",
    lens: "translate",
    kind: "",
    title: "gogglesReportTranslation",
    about: "gogglesReportTranslationAbout",
    icon: "icons:translate",
    tags: [
      "translation",
      "translate",
      "language",
      "wrong words",
      "localization",
      "i18n",
      "github",
    ],
  },
];

/**
 * Merlin's Community shortcuts into the goggles' report forms.
 * @param {object} host the element defining them; its `t` holds the
 *   shortcuts' keys from GOGGLES_CONTRIBUTE_T
 * @param {object} opts `method` (on host) called with (lens, kind) that puts
 *   the goggles on, and the `priority` and `context` for where they sit
 * @returns {Array} options for SuperDaemon's defineOption
 */
export function gogglesShortcutOptions(host, opts) {
  const o = opts || {};
  const t = (host && host.t) || GOGGLES_CONTRIBUTE_T;
  const say = (key) => t[key] || GOGGLES_CONTRIBUTE_T[key];
  return GOGGLES_SHORTCUTS.map((s, i) => ({
    i18n: { context: host, title: s.title, description: s.about },
    title: say(s.title),
    description: say(s.about),
    icon: s.icon,
    // just after "Contribute with the goggles", in this order
    priority: (o.priority || 0) + (i + 1) / 100,
    tags: ["community", "report", "goggles", ...s.tags],
    path: "Community/" + (s.path || s.id),
    context: o.context || "*",
    more: html`<span>${say(s.about)}</span>`,
    value: { target: host, method: o.method, args: [s.lens, s.kind] },
    eventName: "super-daemon-element-method",
  }));
}

/**
 * The goggles option for Merlin.
 * @param {object} host the element defining it; its `t` holds GOGGLES_CONTRIBUTE_T's keys
 * @param {object} opts `method` (on host) that puts the goggles on, and the
 *   `priority`, `context` and `path` for where it sits in that Merlin
 * @returns {object} an option for SuperDaemon's defineOption
 */
export function gogglesContributeOption(host, opts) {
  const o = opts || {};
  const t = (host && host.t) || GOGGLES_CONTRIBUTE_T;
  const say = (key) => t[key] || GOGGLES_CONTRIBUTE_T[key];
  return {
    i18n: {
      context: host,
      title: "gogglesContribute",
      description: "gogglesContributeAbout",
    },
    title: say("gogglesContribute"),
    description: say("gogglesContributeAbout"),
    icon: "hax:goggles",
    priority: o.priority || 0,
    tags: GOGGLES_CONTRIBUTE_TAGS.slice(),
    path: o.path || "Community/Contribute",
    context: o.context || "*",
    more: html`<span>${say("gogglesProjectLinks")}</span>
      <ul>
        ${GOGGLES_PROJECT_LINKS.map(
          (l) =>
            html`<li>
              <a href="${l.href}" target="_blank" rel="noopener noreferrer"
                >${say(l.label)}</a
              >
            </li>`,
        )}
      </ul>`,
    value: { target: host, method: o.method, args: o.args || [] },
    eventName: "super-daemon-element-method",
  };
}
