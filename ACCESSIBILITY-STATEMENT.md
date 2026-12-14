# Accessibility Statement — haxtheweb/webcomponents

**Last updated:** December 2026  
**Contact:** hax@psu.edu  
**Standard:** WCAG 2.2 AA (since December 2026; previously WCAG 2.1 AA)

## Our Commitment

The `haxtheweb/webcomponents` monorepo is committed to ensuring that all web components and sites built with them are accessible to people with disabilities. Accessibility is one of our core project pillars: **Accessible**, **Free and Open**, **Platform Agnostic**, and **Sustainable**.

## What This Means

- **Perceivable**: Text alternatives for non-text content, captions for multimedia, content that can be presented in different ways without losing meaning
- **Operable**: All functionality available from a keyboard, enough time to read and use content, predictable navigation
- **Understandable**: Text readable and understandable, content appears and operates in predictable ways, help users avoid and correct mistakes
- **Robust**: Content interpreted reliably by a wide variety of user agents, including assistive technologies

## What We're Doing

### Automated Testing
- **444 test files** run axe-based accessibility assertions against WCAG 2.2 A and AA, target size (2.5.8) included, in CI via `yarn test:all`; a violation fails the pull request (`scripts/test-setup/axe-run-queue.js` turns on axe's `target-size` rule, which axe leaves off by default)
- **Every HAX block** (as HAX inserts it) is checked on one page against WCAG 2.2 A and AA, contrast and target size included, in light and dark mode (`yarn test:all-blocks-a11y`)
- **Element demos** are checked for color contrast in light and dark mode, forced colors, focus visibility, 320px reflow, target size (WCAG 2.5.8), dark mode and reduced motion on every pull request that changes them; known failures sit in shrink-only baselines
- The component gallery is audited against WCAG 2.2 A and AA on desktop and phone

### Audits behind the 2.2 claim
- [haxtheweb/issues#3376](https://github.com/haxtheweb/issues/issues/3376): 47 themes in light and dark, the site editor, all 19 Site Settings panels, the PHP installer and 229 element demos, against WCAG 2.2 A and AA
- [haxtheweb/issues#3432](https://github.com/haxtheweb/issues/issues/3432): every site in the HAX network
- [haxtheweb/issues#3522](https://github.com/haxtheweb/issues/issues/3522) (December 2026): all 245 element demos and every HAX block against WCAG 2.2 A and AA; the findings were fixed

### WCAG 2.2 criteria that need a person
axe tests target size (2.5.8), the one new WCAG 2.2 A/AA criterion it can measure. No tool checks these; they need a person, in review or in a manual audit:
- **Focus not obscured (2.4.11)**: sticky theme headers and the editor's top bar must not cover the focused control
- **Dragging movements (2.5.7)**: anything that can be dragged (outline-designer pages, sortable lists, drop zones) also has a click or keyboard way to do it
- **Consistent help (3.2.6)**, **redundant entry (3.3.7)** and **accessible authentication (3.3.8)**: help links stay in the same place, forms don't ask twice for what they already know, and sign-in allows pasting and password managers

### Design System
- **DDD (Design, Develop, Deliver) design system** provides contrast tooling and tokens targeting WCAG 2.0 AA
- **a11y-* element family** (a11y-collapse, a11y-tabs, a11y-details, a11y-figure...) makes accessibility a first-class surface
- Components built on **W3C web components standards** (custom elements, shadow DOM)
- **HAXSchema (haxProperties)** provides documented authoring-interoperability standard

### Contribution Requirements
- `hax audit` **required** before submitting theme or component changes
- DDD tokens for fonts, colors, padding, spacing, margins
- Extend the `DDD` class (`@haxtheweb/d-d-d`) for automatic DDD integration

## Known Limitations

We are honest about areas where accessibility can be improved:

- **No standalone accessibility bug register** exists in-repo yet (track via GitHub Issues)
- **Browser/device support matrix** — see below for evergreen browser commitments
- **AI-enabled components**: Not applicable — this monorepo contains no AI chat or generative components
- **Legacy components**: Not applicable — all 250+ components follow current accessibility standards
- Some **older components** may not fully meet WCAG 2.2 AA requirements; prioritize updates via the issue queue
- **The WCAG 2.2 criteria that need a person** (above) have no recorded screen reader or manual review yet; reports are welcome

## How You Can Help

- **Report accessibility issues** via GitHub Issues or email hax@psu.edu
- **Test with assistive technologies** (screen readers, keyboard navigation) and share findings
- **Contribute accessibility fixes** through the unified issue queue (`haxtheweb/issues`)
- **Participate in accessibility testing** — our CI runs axe-based tests on every PR

## Support

- **Email:** hax@psu.edu
- **GitHub:** [haxtheweb/issues](https://github.com/haxtheweb/issues)
- **Discord:** [discord.gg/aCGxmRHEJP](https://discord.gg/aCGxmRHEJP) (#accessibility channel)

## Verification

- **CI Testing:** All PRs run `yarn test:all` (axe, WCAG 2.2 A and AA) and the `all-blocks-a11y` check
- **Manual Testing:** Recommended with screen readers (NVDA, VoiceOver) and keyboard-only navigation
- **Component Gallery:** Live demos at the component gallery demonstrate accessible patterns

---

*This statement reflects our current status and commitments. As an evolving open source project, we acknowledge there is always more work to do to ensure accessibility for all users. We appreciate your partnership in making the HAX ecosystem more accessible.*

*Scored with the Higher Education Open Source Assessment Tool (HEOSAT), rubric version "2026.07 enhanced guidance edition". Accessibility is one of our four core project pillars: Accessible, Free and Open, OER 5Rs, Platform Agnostic, and Sustainable.*