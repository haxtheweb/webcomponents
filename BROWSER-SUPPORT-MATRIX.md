# Browser/Device Support Matrix — haxtheweb/webcomponents

**Last updated:** November 2026  
**Scope:** All 250+ web components in the HAX monorepo  
**Standard:** Evergreen browser support — auto-update channels only

## Philosophy

HAX components support **all evergreen browsers** with auto-update enabled. We do not maintain support for legacy browser versions (IE 11, old Chrome/Firefox/Safari versions). This approach aligns with our **Platform Agnostic** pillar and reduces maintenance burden, allowing us to focus on accessibility and feature development.

## Supported Browsers

| Browser | Platform | Version Support | Testing |
|---------|----------|----------------|---------|
| **Chrome** | Desktop (Windows, macOS, Linux) | Latest -1 version | Automated (CI) + Manual |
| **Chrome** | Mobile (Android) | Latest version | Responsive testing |
| **Firefox** | Desktop (Windows, macOS, Linux) | Latest -1 version | Full suite run outside CI (`yarn test:all:firefox`) + Manual |
| **Firefox** | Mobile (Android) | Latest version | Responsive testing |
| **Safari** | Desktop (macOS) | Latest version | Full suite run outside CI (`yarn test:all:webkit`) + Manual |
| **Safari** | Mobile (iOS/iPadOS) | Latest version | Responsive testing |
| **Edge** | Desktop (Windows) | Latest -1 version | Covered by Chromium CI (same engine) + Manual |

## Build floor

Built output targets **Chrome 126, Edge 126, Firefox 128 and Safari 17.5**, and nothing older:

- the release build minifies with esbuild at this target (`target` in `unbundled-build.config.json`, `@haxtheweb/unbundled-build`);
- elements with their own Rollup build use the same list (`target` in `elements/*/rollup.config.js`);
- new elements scaffolded with `hax webcomponent` (haxtheweb/create) start with it.

The floor is what the build may assume. Syntax these versions support is shipped as written; anything newer is lowered where esbuild can, and a file it cannot lower fails the build. It is not a promise to test these exact versions: the table above says what is tested. Raise all three places together.

## Testing Methodology

- **Automated CI**: `yarn test:all` runs Playwright Chromium + axe a11ySuite on every PR.  Firefox and WebKit are deliberately not run on PRs (too slow); see below.
- **Other engines, locally**: the full suite can run in Firefox or WebKit with `yarn test:all:firefox` and `yarn test:all:webkit` (first run: `npx playwright@1.63.0 install firefox webkit`). Run these before a release or after touching rendering, SVG, clipboard or file APIs. It is slower than Chromium alone, so it is a task run by a person or agent on a machine that can install the browsers, not a CI job. The Baseline lint (`baseline-js/use-baseline`) is the cheap PR-time signal for platform APIs that are missing in other engines.
- **Platform capability lint**: `yarn lint` warns on Web APIs that are not Baseline widely available, and a pull request may not add more of them: the build workflow's "No new non-Baseline APIs" step (`yarn lint:baseline-apis`, `scripts/baseline-apis-check.mjs`) fails when a changed element file has more of these warnings than on the base branch. The rule does not follow control flow, so a feature check (`typeof`, `"in"`, try/catch) makes the code safe at runtime but does not clear the warning; the check itself is flagged too. Use a feature check where the code needs a real fallback, and mark a deliberate exception with an `eslint-disable-next-line baseline-js/use-baseline -- why` note (or, for an API used across many elements, an `ignoreFeatures` entry with its reason in `eslint.config.mjs`).
- **`open()` / `globalThis.open()`**: exempt from the Baseline lint (`ignoreFeatures: ["window"]`). It works in every supported browser; MDN only flags iOS Safari, which blocks popups (especially `_blank`) that are not opened directly from a user gesture. So call `globalThis.open(url, "_blank", "noopener")` synchronously inside the click/keyboard handler, not after an `await`, a timer or a network response. Code that could run outside a user event (module load, constructor, render, SSR in Node) should guard with `typeof globalThis.open === "function"`; a guard inside a click handler is unnecessary, since handlers never run during SSR.
- **Manual QA**: Locally via haxcms-nodejs, haxcms-php as well as built in `npm start` capabilities
- **Responsive**: All components tested at mobile, tablet, and desktop breakpoints
- **QA Pipeline**: After passing local testing, then local platform, then CI/CD, it goes manually up to dev servers for testing before landing on staging. Only after passing staging via manual review does it get tagged and released to the general public.

## Known Exclusions

The following are **not supported** and not tested:

- Internet Explorer (any version), including IE 11
- Safari versions older than current major releases (though likely work after 2023)
- Firefox ESR (Extended Support Release) versions (though likely work after 2023)

## Mobile Support

- **iOS Safari**: Tested on latest iOS version via responsive design tools
- **Android Chrome**: Tested on latest Android version via responsive design tools
- **No native app** — all components are web-based and responsive

## Declaration

> **HAX components are designed for evergreen browsers with auto-update enabled.**
> 
> We intentionally do not support legacy browsers to:
> - Maximize accessibility through modern web standards
> - Reduce security vulnerabilities from outdated browser versions
> - Minimize maintenance burden, allowing faster feature delivery
> - Align with WCAG 2.1 AA best practices for browser support

## How to Request Legacy Browser Support

If your institution requires support for a specific legacy browser version, please:
1. **Open a GitHub Issue** at `haxtheweb/issues` with label `browser-support`
2. **Describe the use case** and which component(s) are affected
3. **Note** that adding legacy support will increase maintenance overhead and may impact accessibility roadmap priorities

## Verification

- **CI Status**: All PRs must pass `yarn test:all` before merge
- **Component Gallery**: Live demos at the component gallery test against current browser versions
- **Accessibility Statement**: References this matrix for procurement and compliance reviews

---

*This matrix is intentionally concise — we support evergreen browsers only. For institutional legacy browser requirements, see the "How to Request Legacy Browser Support" section above.*

*Aligned with HEOSAT AS5 recommendations and our project pillar: Platform Agnostic.*