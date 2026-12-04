# What's New pipeline

What's New tells people what changed in HAX, one entry at a time with a picture. Tips ("Did you know?") teach the system from a separate pool. Both are authored here and served by the HAXcms backends' notifications endpoints (haxcms-nodejs and haxcms-php), which the workbench bell reads. Tracked in [haxtheweb/issues#3172](https://github.com/haxtheweb/issues/issues/3172).

```
whats-new/                      source (not shipped)
  types.json                    the six types: icon, DDD color, text color
  releases.json                 each release version and its uuid
  announcements.json            the entries: release updates and tips
  shots.json                    screenshots other layers name by file (a backend's own tips)
  capture/<name>.js             helpers a capture recipe runs in the page (sample data)
  locales/<lang>.json           translations: { "<uuid>": { label, description, alt } }
  whats-new.mjs                 validate | build | check | capture
lib/whats-new/                  output (in every build; both backends read it from theirs)
  whats-new.json                release entries, newest release first
  tips.json                     the tip pool
  locales/<lang>.json
  visuals/<slug>.webp
```

**How it reaches people:**

- `GET notifications` lists "Welcome to HAX <version>" for the newest release until it is dismissed. Opening it shows that release's entries (`GET notifications/whats-new`). "What's new" in Search and commands opens them at any time.
- The same list carries "Tip of the day", picked from the pool by date. It never counts on the bell and can't be dismissed. Opening it, or "Tip of the day" in Search and commands, steps through the pool (`GET notifications/tips`), starting with today's tip.
- Other sources add their own items through the backend hook (page check findings now; logging, jobs and plugins later).

## Adding an entry

1. Add an object to `announcements.json`:

   | Field | |
   |---|---|
   | `uuid` | generate once (`crypto.randomUUID()`), never change it: seen marks and translations key on it |
   | `slug` | kebab-case handle |
   | `kind` | `update` (What's New) or `tip` |
   | `type` | a type **uuid** from `types.json` (Idea, Feature, Block, Theme, Template, Improvement) |
   | `version` | updates only: the release it ships in (`26.12.0`), which must be in `releases.json`. Groups entries by release; never shipped |
   | `status` | `draft` until approved, then `ready`. Only `ready` entries are built |
   | `label` | short title, no "New" prefix, 80 characters at most |
   | `description` | one or two sentences, 240 characters at most |
   | `visual` | optional for updates, required for a `ready` tip (see below). With none, the dialog shows the type's mark |
   | `links` | optional `[{ title, url }]` to tutorials or docs people can read (https) |
   | `notes` | optional, for reviewers (PRs, issues); never shipped |

2. Picture it. A `screenshot` visual names its file and needs `alt` text. Give it a `capture` recipe and the pipeline takes the picture for you:

   ```json
   "visual": {
     "mode": "screenshot",
     "file": "archived-sites.webp",
     "alt": "The workbench's Continue building row switched to Archived",
     "capture": {
       "path": "/elements/app-hax/demo/index.html?demo-login=auto",
       "steps": [
         { "waitFor": "app-hax-getting-started[open]" },
         { "eval": "document.querySelector('app-hax').shadowRoot.querySelector('app-hax-getting-started').closeTour('')" },
         { "click": "text=Archived" },
         { "pause": 1500 }
       ]
     }
   }
   ```

   Steps are `waitFor` (a selector, attached), `click`, `eval` (script in the page), `script` (a file in `capture/`, run in the page, for sample data a demo doesn't have), `type` (`{ "type": "text", "into": selector }`), `press` (a key), `mouse` (`[x, y]`, to show a hover) and `pause` (milliseconds, for an animation to settle). Selectors reach into shadow roots. `viewport` (default `[1280, 800]`) and `colorScheme` (default `light`) are optional. An `element` visual (`{ "mode": "element", "tag": "sheet-music" }`) is accepted for new blocks; the dialog shows the type's mark until it can render the block's demo live.

3. Run from `elements/app-hax`, with a demo server running at the repo root:

   ```bash
   node whats-new/whats-new.mjs capture <slug> --base http://localhost:8000
   node whats-new/whats-new.mjs build
   ```

   `capture` with no slugs re-takes every recipe. `build` validates first and writes `lib/whats-new/`.

4. Commit the source, `lib/whats-new/` and the picture in one PR.

`yarn lint:rules` (CI's rule-checks) runs `whats-new`: it fails on an invalid entry, a `ready` screenshot that was never captured, or a `lib/whats-new/` that doesn't match the source.

## Tips show the real thing

A tip points at a real part of the UI and shows it in use: the validator fails a `ready` tip without a screenshot. Use the words the UI uses ("Page history", "Search and commands"), so people can find what the picture shows.

## Layers: core, platform, install, plugins

What ships here is the core layer. Each backend merges more on top, by uuid, so a later layer replaces an entry (or type) with the same uuid and adds new ones:

| Layer | Where | For |
|---|---|---|
| core | this build's `lib/whats-new/` | what every HAX has |
| platform | the backend's `coreConfig/entities/notifications/*.json` (haxcms-nodejs `src/coreConfig/…`, haxcms-php `system/coreConfig/…`) | what that backend has; the git-backed Page history tip lives in both |
| install | the site's `_config/entities/notifications/*.json` | one install's own tips or announcements |
| plugins | `registerNotificationAlter(id, fn)` (Node) / `Notifications::registerAlter($id, $fn)` (PHP) | pruning or adding in code, for a runtime that lacks a feature |

Each layer file is `{ "types"?, "releases"?, "tips"? }`, with entries in the format above, split into as many key-named files as is easy to keep (`tips.json`, `logging.json`). Everything listed is shown; a platform that lacks a feature takes the entry out in its alter (haxcms-browser has no git, so its small plugin drops the Page history tip and adds one about saving sites to a folder).

Pictures: core entries name a `file` in `lib/whats-new/visuals/`. A platform or install entry can name one too (capture it here through `shots.json`), or carry its own same-origin or https `visual.src`. The backend and the bell both check `src`, and an entry with no safe picture is shown without one.

## Before a release

Collect what shipped since the last release (merged PRs and closed issues in [haxtheweb/issues](https://github.com/haxtheweb/issues)), write entries for what people will notice, capture, build, and open a PR for review. Not everything needs an entry; this is selective, not a changelog.

## What ships, and what doesn't

The output names each release by its uuid, never its version, and leaves out status, notes and capture recipes, so the build files say nothing about which release a site runs. The backend adds its own version only in the authenticated welcome. Dismissals are kept per person in the browser (the user-scaffold `notifications` preference) until user-scaffold syncs to the backend ([haxtheweb/issues#3459](https://github.com/haxtheweb/issues/issues/3459)).

## Where this is headed

The data is the announcements core plugin's format (types, entries, locales, visuals). Once the plugin platform lands, the announcements plugin can take these entries and add its items through the same notifications hook, along with its CLI commands (`hax whats-new`, `hax tips`).
