# HAXcms custom code

Account-wide and site-specific JavaScript and CSS editing content for **System Settings → Advanced → JS/CSS**. The app-hax settings screen owns the navigation, heading, and fixed footer. It sets `external-actions` and renders `renderActions()` in the footer outside the scrolling content. Standalone use keeps an inline action bar. This component composes the existing `code-editor` with separate drafts, syntax checks, an isolated sample preview, password reauthentication, and revision history.

This frontend PR depends on a matching HAX backend implementation. It does not introduce a demo login, mock JWT, mock server, or Vercel storage. A backend without the operations below displays an unavailable-endpoint message and cannot save.

## Integration

`app-hax/lib/v2/admin/haxcms-system-settings.js` creates a `CustomCodeAPI` using the current app-hax JWT and `appSettings.userToken`. Endpoint URLs are discovered through the on-premises `@system/` registry, preserving deployment base paths. Credentials and the reauthentication nonce are never supplied to the preview.

The nonce stays in memory, is reusable across code saves for 60 seconds, and is cleared on account changes, explicit authorization failures, disposal, or expiry. The backend must independently enforce identity, password checks, nonce integrity/age, and the three-failure 60-second cooldown. Client timers do not authorize writes.

## Proposed backend contract

The operation IDs below must be added to the backend OpenAPI system spec. Paths are proposed; discovery uses operation IDs rather than hardcoded paths.

| Operation ID | Method and proposed path | Request | `data` in successful response |
| --- | --- | --- | --- |
| `reauthenticate` | POST `/system/api/v1/session/reauthenticate` | `{ password }` | `{ nonce, expiresAt, expiresInSeconds: 60 }` |
| `getCustomCode` | GET `/system/api/v1/configuration/custom-code` | None | `{ javascript, css, reauthentication? }` |
| `saveCustomCode` | PATCH `/system/api/v1/configuration/custom-code` | `{ language: "javascript" or "css", code }` | `{ revision }` |
| `getCustomCodeHistory` | GET `/system/api/v1/configuration/custom-code/history` | Query `language`, optional revision `id` | `{ revisions }` or `{ revision }` |

All calls send `Authorization: Bearer <jwt>` and `X-HAXCMS-User-Token`. Saves additionally send `X-HAXCMS-Reauthentication`. Responses use `{ status: 200, data: ... }`; failures use the actual HTTP status and `{ status, data: { code, message, retryAfterSeconds? } }`.

The optional `reauthentication` field on `getCustomCode` is `{ retryUntil, serverTime }`, both
server epoch timestamps in milliseconds. `retryUntil` is the original cooldown deadline, or
zero when none is active. The client maps the remaining duration to its own clock so reopening
the prompt after refresh resumes the countdown. Reading status never checks a password,
extends a cooldown, issues a nonce, or writes attempt state. Nonces remain in memory only.

Revision metadata is `{ id, createdAt, kind, isCurrent }`; revision detail additionally contains `code`. `expiresAt` is an epoch timestamp in milliseconds. Error codes include `SESSION_INVALID`, `USER_TOKEN_INVALID`, `PASSWORD_INVALID`, `AUTH_RATE_LIMITED` (429), and `REAUTH_REQUIRED` (403). `REAUTH_REQUIRED` guarantees no write occurred; only that rejection prompts and retries once. Network errors and ambiguous write failures are not automatically retried.

History inspection renders code as text. Loading a revision changes only an editor draft; saving creates a new revision. Empty code is valid. Saved snapshots do not clear newer typing. The system settings shell guards navigation and closing when either draft is dirty.

## Account scope

A save applies to all sites owned by the authenticated HAX account. There is no installation-wide
mode. A scope selector can instead manage one verified-owned site. The backend derives the account from the verified JWT and matching
`X-HAXCMS-User-Token`; clients cannot select a different account in a path, query, or body.
Code, history, password-attempt state, and nonces are isolated by account. A site's public delivery
uses its owner, not the visitor's login. HAXiam uses canonical tenant directories, including the
source tenant of a shared symlink. Other installations use private server-side ownership records
created by the backend. Older unassigned sites require an explicit operator assignment; author
metadata is not ownership. Legacy installation-wide saves are not automatically migrated.
The existing account operation IDs, headers, request bodies, and response shapes remain compatible.

## Unsaved drafts

Unsaved JavaScript and CSS stay in memory only. Refreshing, closing the page, or
closing the settings panel discards unsaved drafts; reopening loads the last saved
server version. Drafts are never written to localStorage or sessionStorage. Legacy
custom-code draft records are removed from both stores when a workspace opens;
unrelated browser settings are preserved.

JavaScript and CSS drafts belong to the current target. A dirty target switch
opens the HAX Save, Discard, or Stay prompt. When switching from **All my sites**
to **One site**, the prompt appears before the site picker if there are unsaved
changes. Canceling the site picker preserves any drafts you chose to discard.
Save validates and saves dirty
languages through the normal password and site replacement flows. A failed
save, canceled prompt, or newer unsaved edit leaves the current target open.
If one language saves before another fails, its successful save becomes the
new baseline. Discard drops the outgoing drafts and opens the selected target.
Stay restores the confirmed selections and keeps both drafts.

Closing System Settings through its X reuses the existing HAX leave prompt
with Stay, Discard and continue, and Save and continue. Refreshing or closing
the browser uses its native warning while the current target is dirty or a
save is in progress.

## Preview and accessibility

The sample iframe uses `sandbox="allow-scripts"` without same-origin access and a restrictive CSP. Components and code execute as inline scripts stamped with the document's CSP nonce; a CSP nonce and the reauthentication nonce are different values. Imports and exports in drafts are rejected. Preview results and scope warnings are usability checks, not proof that custom code is safe to run on a published site.

The footer's **Save** button saves changes in both languages and requires valid
syntax in each changed draft. Sample runtime errors and unavailable preview
assets do not block saving. The sample does not include every site's scripts or
allow network access. Saved code and history are loaded into the editor as inert
text, preserving whitespace exactly.

The workspace prepares the shared editor's empty iframe mount point in the iframe's own DOM
realm before Monaco initializes. This avoids the cross-document element check that can leave
editors blank inside the system-settings modal. The compatibility handling is local to this
package, disconnects its observers after initialization/removal, and does not modify the shared
`code-editor`, editor models, draft source, content security policy, or default editor spacing.
Because CSS initializes while hidden, the workspace remeasures its font and layout when that tab
becomes visible, before the next paint. This prevents fallback measurements from shifting the
CSS gutter later; it uses the original JavaScript spacing without changing gutter options.

The password prompt and history use native dialogs, keyboard focus management, labels, and live feedback. Editors use 14px text. The feature reuses DDD/HAX UI styles and the prototype's CSS class names and responsive layouts.

## Development

From this element directory:

```sh
yarn build
yarn test
```

`build` bundles the browser-only validators and self-contained preview components, then generates the component manifest and documentation. No root monorepo build is needed. `scripts/validation/` holds the validator sources; `lib/dist/` contains their reproducible browser bundles.

For integration testing, run the NodeJS backend with `npm run dev:linked-assets`. Actual saves require the matching backend routes; the backend PR will also implement persistence and loading each account’s code across its owned sites.

Related feature: https://github.com/haxtheweb/issues/issues/2845

## One-site replacement scope

Opening JS/CSS shows a scope dialog while the **All my sites** editor and
preview load behind it. The footer is visible, with its actions disabled until
you confirm a target. Choose **All my sites** or explicitly select a site under
**One site**, then choose **Continue**. Cancel or Escape returns to System
Settings. Site discovery shows loading, empty, and retryable error states; the
site scope requires an authorized site selection. After Continue, the editor's
dropdowns show the confirmed target and allow further changes.

Sites are loaded from `@system/getCustomCodeSites`. The response includes verified-owned site identities
and URLs discovered from the site OpenAPI spec. Site operations use `@site/getSiteCustomCode`,
`@site/saveSiteCustomCode`, and `@site/getSiteCustomCodeHistory`; their query includes
`scope=site`, exact `siteName` and manifest `siteId`. Server authorization is independent
of the selector and rejects another owner's site, stale identity and cross-tenant access.
There is no delegated-manager permission introduced by this feature.

Replacement is per language: saved site CSS replaces account CSS; JavaScript inherits
until independently replaced. Empty site saves intentionally suppress account code.
Loading and saving an inherited history revision restores inheritance as a new revision.
Saving a replacement stops future account updates from applying to that language.
Scope selection, target switching, copying account
code, and replacement warnings use full-screen modal backdrops.
**Copy account code** asks for confirmation before
replacing the selected language's draft with saved account source. The copy
stays in the draft until you save it. Loading history stays inert, and saving
an old version adds history, including replacement/inheritance status.

The existing account nonce is reused unchanged across authorized targets for its original
60 seconds. Site password confirmation uses the existing reauthentication operation with
the selected target query; its body remains password-only. Every operation independently
checks scope/ownership/tenant, including after queued saves. Cooldown remains account-wide.

Live site pages and managed exports use effective replacement/inherited sources. Clones
start with creator account defaults and no private site history. Exports carry public
source snapshots; archive/delete makes live management/delivery unavailable while private
history stays retained. Reassignment does not transfer or apply previous-owner overrides.
See the backend custom-code documentation for API details, lifecycle rules, PHP parity,
and the complete `npm run dev:linked-assets` manual verification procedure.


The preview fixture now composes HAX `accent-card`, `grid-plate`, and
`a11y-collapse` elements, with semantic text in their slots. It does not imitate
site navigation or include standalone HTML buttons/cards. These elements are bundled
locally and initialized inside the existing opaque CSP sandbox before draft code runs.

**Copy account code** fills the site draft with the saved account-wide code for
the selected language. It is disabled in **All my sites** mode. Editing an
inherited language directly starts a site replacement. The preview uses the
draft immediately in the sample preview, and saving applies it to the selected site.

**All my sites** previews unsaved changes on the isolated sample. In local Node
development, **One site** shows the selected site's saved homepage with its actual
theme. Valid CSS edits automatically replace the saved stylesheet in the preview.
The homepage still runs saved JavaScript. **Show sample preview** runs both drafts
on sample content. **Open saved site** opens the saved version in a new tab.
Saving refreshes the homepage.

In **One site**, broad CSS selectors such as `p` and `a` show a warning when the
site has a known theme. The warning suggests a theme-scoped selector, and valid
drafts can still be saved. **All my sites** shows syntax feedback.

Browser-generated ResizeObserver delivery notifications appear as a separate layout
notice within the preview. They do not indicate a parser error or block saving.
Only trusted notifications with the exact browser message and no exception object
receive this classification; thrown exceptions, resource failures and promise
rejections still use the existing runtime-error reporting.

The editor column stretches to match the adjacent preview panel. Each selected
code-editor and its Monaco iframe fill the available editor area; hidden language
editors remain hidden. The sizing is scoped to custom-code and does not change
the shared code-editor package or its gutter/font settings.

## Element-specific previews

The compact dropdown at the right of the preview controls row offers **All sample elements** and
17 individual HAX samples: Accent card, Column layout, Collapsible container, Tabs,
Details, Bullet check list, Block quote, Activity box, Call to action, Flash card,
Vocab, Multiple choice, Video, Table, two Heading samples (H1 and H2),
and Descriptive figure. Each
selected sample shows its HTML tag so users can target the component host or its
supported CSS custom properties. The dropdown uses compact titles, the standard
admin text size and a shorter list; it sits beside the site-code action buttons.
 Component shadow DOM still follows normal CSS encapsulation.

The H1 and H2 samples use the native heading elements registered in HAX. They
replace Date Card and Author Card; the native Video sample replaces the redundant
True False Question sample. The video is an original three-second silent title
card embedded as a data URL. The preview CSP permits data media only, so playback
works without account credentials or external requests. Playback begins only when
the user presses play. Remote video embeds remain blocked in this preview.

The element tags and titles are checked against the monorepo's canonical
`hax-elements-registry.json` during the element build. `lib/preview-elements.js`
is generated using the English HAX editor `gizmo.title` labels and local fixtures;
native elements and Column layout use registry labels. The dropdown and sample
captions use those editor names; HTML tags stay visible for code targeting. Do not
edit the generated catalog by hand.
The registry is a catalog, not a set of self-contained runnable examples. Only
samples with representative local markup and bundled imports are offered; media,
embeds and elements requiring external services are not loaded automatically.
Sample component icons are bundled as SVG data URLs, using the existing HAX
iconset registration API. `preview/preview-icons.json` lists the icons needed by
the samples and their interaction states. The build substitutes offline iconset
registrations only in the isolated preview bundle; shared icon packages and the
preview CSP are unchanged. Add any new sample icons to that list before rebuilding.

To extend the selection, add a registered `data-preview-element` section to
`preview/preview.html`, its local import to `preview/preview-components.js`, and
its package dependency, then rebuild and verify it in the sandbox.

Selecting an element rebuilds only the isolated sample with the current valid
JavaScript/CSS drafts. It never inserts example code into an editor, changes
saved sources or creates history. Each target remembers its sample selection until
the panel closes. The selector pauses while
validation is pending or a draft is invalid, keeping the existing previous-preview
notice. The existing CSP, opaque sandbox, password flow and server validation are
unchanged; examples do not receive credentials or network access.
