import js from "@eslint/js";
import litPlugin from "eslint-plugin-lit";
import wcPlugin from "eslint-plugin-wc";
import eslintConfigPrettier from "eslint-config-prettier";
import baselineJs from "eslint-plugin-baseline-js";
import globals from "globals";
import leakPatterns from "./scripts/eslint-rules/leak-patterns.mjs";
import htmlSinks from "./scripts/eslint-rules/html-sinks.mjs";
import urlSinks from "./scripts/eslint-rules/url-sinks.mjs";
import i18nReserved from "./scripts/eslint-rules/i18n-reserved.mjs";

/**
 * ESLint 9 flat config for the webcomponents monorepo.
 *
 * Scope: `elements/*\/**\/*.js` ESM Lit components. Prettier remains the
 * formatting authority (see .prettierrc.json); `eslint-config-prettier` is
 * applied last to disable any ESLint stylistic rules that could conflict.
 *
 * ESLint errors fail CI (see .github/workflows/build.yml); warnings do not.
 * The rules cover 2000+ pre-existing files, so they are deliberately limited
 * to correctness + a couple of team-specific conventions rather than a full
 * stylistic ruleset. Do not add stylistic/formatting rules here; those
 * belong in Prettier.
 */
export default [
  {
    // Global ignores (applies to every config entry below, including the
    // base `recommended` rules). Scope is elements/**/*.js ESM only, per the
    // plan: everything outside elements/, plus generated/vendored/CJS
    // tooling files, is out of scope for this initial rollout.
    ignores: [
      "**/node_modules/**",
      "**/dist/**",
      "**/build/**",
      "**/demo/**",
      "**/coverage/**",
      "**/*.min.js",
      "**/*.umd.js",
      "**/*.amd.js",
      "**/*.es6.js",
      "**/*.cjs",
      // Tests are not linted (they run under web-test-runner).
      "elements/**/test/**",
      "elements/**/*.test.js",
      // Minified browser loaders at the root (dist/build.js imports them).
      "build.js",
      "build-haxcms.js",
      "elements/h5p-element/lib/**",
      "elements/wave-player/lib/**",
      "elements/moment-element/lib/**",
      "elements/d-d-d/design-system/dist/**",
      // Vendored third-party libraries (not ours to lint or reformat).
      "elements/slide-deck/lib/pptx-rendered.js",
      "elements/file-system-broker/lib/xlsx/**",
      "elements/file-system-broker/lib/mammoth/**",
      "elements/la-tex/lib/latex2html5.js",
      "elements/music-player/lib/html-midi-player.js",
      "elements/sheet-music/lib/alphatab/**",
      "elements/q-r/lib/qr.js",
      "elements/code-sample/lib/highlightjs/**",
    ],
  },
  js.configs.recommended,
  {
    files: ["elements/**/*.js"],
    plugins: {
      lit: litPlugin,
      wc: wcPlugin,
    },
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "module",
      globals: {
        ...globals.browser,
        ...globals.es2021,
        // Third-party libraries loaded at runtime (es-global-bridge, script
        // tags or the host page) rather than imported as modules.
        Chartist: "readonly",
        css_beautify: "readonly",
        DatArchive: "readonly",
        Drupal: "readonly",
        H5PIntegration: "readonly",
        jsPDF: "readonly",
        js_beautify: "readonly",
        lunr: "readonly",
        MediaStreamRecorder: "readonly",
        moment: "readonly",
        OpenSeadragon: "readonly",
        PouchDB: "readonly",
        createUnityInstance: "readonly",
        YT: "readonly",
      },
    },
    rules: {
      ...litPlugin.configs.recommended.rules,
      ...wcPlugin.configs.recommended.rules,
      "no-restricted-syntax": [
        "error",
        // Team convention: imports of our own code (@haxtheweb/* packages and
        // relative paths) must name the exact file, extension included, e.g.
        // "@haxtheweb/simple-icon/lib/simple-icon-lite.js". Servers that do not
        // apply Node resolution (HAXcms, static hosts, CDNs) cannot find an
        // extensionless path, and a bare "@haxtheweb/pkg" relies on package.json
        // "main". Third-party packages (lit, mobx, ...) are not affected, and
        // template-literal dynamic imports are not checked.
        {
          selector:
            ":matches(ImportDeclaration, ExportNamedDeclaration, ExportAllDeclaration, ImportExpression)[source.value=/^(@haxtheweb|\\.)(?!.*\\.[A-Za-z0-9]+$)/]",
          message:
            "Import @haxtheweb/* and relative modules by their full file path with the .js extension (e.g. @haxtheweb/simple-icon/lib/simple-icon-lite.js), not an extensionless or bare package path.",
        },
      ],
      // Team convention: prefer globalThis over bare `window` for
      // global-scope JS (e.g. `window.customElements`, `window.dispatchEvent`)
      // so code behaves consistently outside a strict browser context.
      // `globalThis` resolves to the same object as `window` in a browser,
      // so this is a drop-in replacement for the vast majority of usages.
      // NOTE: no-restricted-globals flags every reference to the `window`
      // identifier, including member access like `window.location`, so this
      // is set to "warn" (non-blocking) rather than "error". For call sites
      // that intentionally need to assert a true browser `window` (rare),
      // add a targeted `// eslint-disable-next-line no-restricted-globals`
      // with a short comment explaining why `globalThis` won't do.
      "no-restricted-globals": [
        "warn",
        {
          name: "window",
          message:
            "Prefer `globalThis` over bare `window` for global-scope JS. If this usage genuinely requires the browser window object specifically, disable this rule inline with a comment explaining why.",
        },
      ],
      // A leading underscore marks an intentionally unused parameter (for
      // example an event handler signature that has to keep its arity).
      "no-unused-vars": ["error", { argsIgnorePattern: "^_" }],
      "no-undef": "error",
      // New code must use ===; `== null` is allowed. Existing == that works and
      // passes tests is recorded in eslint-suppressions.json so it stays out of
      // the report. Fixing one lowers the count; `npx eslint elements
      // --prune-suppressions` drops entries that no longer apply.
      eqeqeq: ["error", "always", { null: "ignore" }],
      "no-var": "error",
      // HAX UI convention: no browser alert() / confirm() / prompt(); use
      // the HAX UI confirm and prompt (haxcms-admin-confirm.js, hax-confirm-
      // dialog) so they follow HAX UI styling and stay accessible
      // (haxtheweb/issues#3295)
      "no-alert": "error",
    },
  },
  {
    // Memory-leak patterns (haxtheweb/issues#3246, rules and fixes in
    // scripts/eslint-rules/leak-patterns.mjs). Errors, with every hit that
    // predates the rules recorded in eslint-suppressions.json, so only new
    // code is reported; fixing an old one: `npx eslint elements
    // --prune-suppressions`.
    files: ["elements/**/*.js"],
    plugins: { "haxtheweb-leaks": leakPatterns },
    rules: {
      "haxtheweb-leaks/autorun-in-constructor": "error",
      "haxtheweb-leaks/disposer-without-disconnect": "error",
      "haxtheweb-leaks/disposer-is-a-function": "error",
      "haxtheweb-leaks/responsive-element-unregister": "error",
      "haxtheweb-leaks/live-document-parse": "error",
    },
  },
  {
    // Markup sinks (scripts/eslint-rules/html-sinks.mjs): a value that is not
    // a fixed string must be sanitized before it is written as HTML. Error,
    // with no suppressions-file baseline: a sink that is safe for a reason
    // the rule can't see carries an inline
    // `eslint-disable-next-line haxtheweb-html/unsanitized-html-sink -- <why>`
    // that a reviewer can check, so every new sink in any file is reported.
    files: ["elements/**/*.js"],
    plugins: { "haxtheweb-html": htmlSinks },
    rules: {
      "haxtheweb-html/unsanitized-html-sink": "error",
    },
  },
  {
    // URL sinks (scripts/eslint-rules/url-sinks.mjs): a link, form target,
    // frame source or page address that is not fixed goes through a URL
    // guard (sanitizeURLValue, sanitizeEmbeddableURL, safeNavigateHref) so
    // javascript: never gets there. Those guards are CodeQL barriers too
    // (.github/codeql/extensions), so passing this rule keeps the same line
    // out of CodeQL's js/xss and redirect alerts. Error; sinks that predate
    // the rule are recorded in eslint-suppressions.json, so only new code is
    // reported; fixing an old one: `npx eslint elements --prune-suppressions`.
    files: ["elements/**/*.js"],
    plugins: { "haxtheweb-url": urlSinks },
    rules: {
      "haxtheweb-url/unsanitized-url-sink": "error",
    },
  },
  {
    // I18NMixin keeps an element's English strings in this._t
    // (scripts/eslint-rules/i18n-reserved.mjs, haxtheweb/issues#3414): an
    // element using _t for anything else breaks its labels with no error.
    files: ["elements/**/*.js"],
    ignores: ["elements/i18n-manager/**"],
    plugins: { "haxtheweb-i18n": i18nReserved },
    rules: {
      "haxtheweb-i18n/reserved-t": "error",
    },
  },
  {
    // A handful of scripts under elements/ (e.g. the DDD design-system build
    // scripts) are Node-context ESM tooling, not browser-delivered component
    // code, so they need Node globals (process, Buffer, __dirname via
    // import.meta, etc.) rather than browser globals.
    files: [
      "elements/d-d-d/design-system/**/*.js",
      "elements/*/scripts/**/*.js",
      "elements/haxcms-elements/automation/**/*.js",
      "elements/haxcms-elements/theme-screenshot-automation.js",
    ],
    languageOptions: {
      globals: {
        ...globals.node,
      },
    },
  },
  {
    // Repository tooling outside elements/: the root scripts/ folder and the
    // root Node config files. `yarn lint` does not cover them, but the
    // lint-staged pre-commit hook lints any staged .js, and these run in Node
    // (CommonJS and ESM), so they need Node globals (require, process,
    // __dirname, Buffer, console). Browser globals too: Playwright scripts
    // pass functions that run in the page (document, getComputedStyle) to
    // page.evaluate().
    files: [
      "scripts/**/*.{js,mjs}",
      "*.config.{js,mjs}",
      "gulpfile.mjs",
      "automate-theme-screenshots.js",
      "generate-theme-screenshots.js",
      "generate-theme-screenshots-with-server.js",
    ],
    languageOptions: {
      globals: {
        ...globals.node,
        ...globals.browser,
      },
    },
  },
  {
    // Per-element dev-server / bundler config files (web-dev-server.config.mjs,
    // rollup.config.mjs, etc.) execute in Node during local dev, not in the
    // browser, so they need Node globals too.
    files: ["elements/**/*.config.{js,mjs,cjs}"],
    languageOptions: {
      globals: {
        ...globals.node,
      },
    },
  },
  {
    // Web platform compatibility: warn when elements use a JS built-in or Web API
    // that is not Baseline "widely available" (supported in current Chrome,
    // Firefox and Safari for 30+ months). Warn only. The rule does not follow
    // control flow: a feature check (typeof / "in" / try-catch) makes the code
    // safe at runtime but does NOT silence the warning (the check itself is
    // flagged too). A deliberate exception gets a short
    // `// eslint-disable-next-line baseline-js/use-baseline -- <why>` note, or
    // an `ignoreFeatures` entry below with its reason, so the fallback for
    // Firefox/Safari is a deliberate decision. This does not catch API misuse
    // in a widely supported API (see cross-browser CI for that).
    files: ["elements/**/*.js"],
    plugins: { "baseline-js": baselineJs },
    rules: {
      "baseline-js/use-baseline": [
        "warn",
        {
          available: "widely",
          includeWebApis: { preset: "auto" },
          includeJsBuiltins: { preset: "auto" },
          // "window": the only member of this web-features group that is not
          // widely available is `Window.open`, and only because MDN marks iOS
          // Safari as a partial implementation (it blocks popups opened with
          // `_blank` outside a user gesture). open() works in every supported
          // browser; see BROWSER-SUPPORT-MATRIX.md for how to call it. If a
          // future data update marks another `Window.*` member as limited,
          // this ignore hides it too, so revisit it on plugin upgrades.
          ignoreFeatures: ["window"],
        },
      ],
    },
  },
  {
    // Node-context tooling (Playwright/puppeteer scripts, build scripts) is not
    // shipped to browsers, so browser Baseline does not apply to it.
    files: [
      "elements/haxcms-elements/automation/**/*.js",
      "elements/haxcms-elements/theme-screenshot-automation.js",
      "elements/d-d-d/design-system/**/*.js",
      "elements/*/scripts/**/*.js",
      "elements/**/*.config.{js,mjs,cjs}",
    ],
    rules: { "baseline-js/use-baseline": "off" },
  },
  eslintConfigPrettier,
];
