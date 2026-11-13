# HAXcms custom code

Global JavaScript and CSS editing content for **System Settings → Advanced → JS/CSS**. The app-hax settings screen owns the navigation, heading, and fixed footer. It sets `external-actions` and renders `renderActions()` in the footer outside the scrolling content. Standalone use keeps an inline action bar. This component composes the existing `code-editor` with separate drafts, syntax checks, an isolated sample preview, password reauthentication, and revision history.

This frontend PR depends on a matching HAX backend implementation. It does not introduce a demo login, mock JWT, mock server, or Vercel storage. A backend without the operations below displays an unavailable-endpoint message and cannot save.

## Integration

`app-hax/lib/v2/admin/haxcms-system-settings.js` creates a `CustomCodeAPI` using the current app-hax JWT and `appSettings.userToken`. Endpoint URLs are discovered through the on-premises `@system/` registry, preserving deployment base paths. Credentials and the reauthentication nonce are never supplied to the preview.

The nonce stays in memory, is reusable across code saves for 60 seconds, and is cleared on account changes, explicit authorization failures, disposal, or expiry. The backend must independently enforce identity, password checks, nonce integrity/age, and the three-failure 60-second cooldown. Client timers do not authorize writes.

## Proposed backend contract

The operation IDs below must be added to the backend OpenAPI system spec. Paths are proposed; discovery uses operation IDs rather than hardcoded paths.

| Operation ID | Method and proposed path | Request | `data` in successful response |
| --- | --- | --- | --- |
| `reauthenticate` | POST `/system/api/v1/session/reauthenticate` | `{ password }` | `{ nonce, expiresAt, expiresInSeconds: 60 }` |
| `getCustomCode` | GET `/system/api/v1/configuration/custom-code` | None | `{ javascript, css }` |
| `saveCustomCode` | PATCH `/system/api/v1/configuration/custom-code` | `{ language: "javascript" or "css", code }` | `{ revision }` |
| `getCustomCodeHistory` | GET `/system/api/v1/configuration/custom-code/history` | Query `language`, optional revision `id` | `{ revisions }` or `{ revision }` |

All calls send `Authorization: Bearer <jwt>` and `X-HAXCMS-User-Token`. Saves additionally send `X-HAXCMS-Reauthentication`. Responses use `{ status: 200, data: ... }`; failures use the actual HTTP status and `{ status, data: { code, message, retryAfterSeconds? } }`.

Revision metadata is `{ id, createdAt, kind, isCurrent }`; revision detail additionally contains `code`. `expiresAt` is an epoch timestamp in milliseconds. Error codes include `SESSION_INVALID`, `USER_TOKEN_INVALID`, `PASSWORD_INVALID`, `AUTH_RATE_LIMITED` (429), and `REAUTH_REQUIRED` (403). `REAUTH_REQUIRED` guarantees no write occurred; only that rejection prompts and retries once. Network errors and ambiguous write failures are not automatically retried.

History inspection renders code as text. Loading a revision changes only an editor draft; saving creates a new revision. Empty code is valid. Saved snapshots do not clear newer typing. The system settings shell guards navigation and closing when either draft is dirty.

## Preview and accessibility

The sample iframe uses `sandbox="allow-scripts"` without same-origin access and a restrictive CSP. Components and code execute as inline scripts stamped with the document's CSP nonce; a CSP nonce and the reauthentication nonce are different values. Imports and exports in drafts are rejected. Preview results and scope warnings are usability checks, not proof that custom code is safe to run on a published site.

Saving requires saved-code loading to succeed and valid syntax in the selected language. Sample runtime errors, unavailable preview assets, and an invalid draft in the other language do not block that save. The sample does not include every site's scripts or allow network access. Saved code and history are loaded into the editor as inert text, preserving whitespace exactly.

The password prompt and history use native dialogs, keyboard focus management, labels, and live feedback. Editors use 14px text. The feature reuses DDD/HAX UI styles and the prototype's CSS class names and responsive layouts.

## Development

From this element directory:

```sh
yarn build
yarn test
```

`build` bundles the browser-only validators and self-contained preview components, then generates the component manifest and documentation. No root monorepo build is needed. `scripts/validation/` holds the validator sources; `lib/dist/` contains their reproducible browser bundles.

For integration testing, run the NodeJS backend with `npm run dev:linked-assets`. Actual saves require the matching backend routes; the backend PR will also implement persistence and loading global code across sites.

Related feature: https://github.com/haxtheweb/issues/issues/2845
