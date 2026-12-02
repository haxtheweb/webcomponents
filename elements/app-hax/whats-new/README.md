# What's New pipeline

What's New tells people what changed in HAX, one entry at a time with a picture, from the workbench bell and from Search and commands ("What's new"). It also carries evergreen tips; the bell shows one each day. Tracked in [haxtheweb/issues#3172](https://github.com/haxtheweb/issues/issues/3172).

```
whats-new/                      source (not shipped)
  types.json                    the six types: icon, DDD color, text color
  announcements.json            the entries
  locales/<lang>.json           translations: { "<uuid>": { label, description, alt } }
  whats-new.mjs                 validate | build | check | capture
lib/whats-new/                  output (shipped with app-hax: CDN and both backends)
  feed.json
  locales/<lang>.json
  visuals/<slug>.webp
```

## Adding an entry

1. Add an object to `announcements.json`:

   | Field | |
   |---|---|
   | `uuid` | generate once (`crypto.randomUUID()`), never change it: seen marks and translations key on it |
   | `slug` | kebab-case handle |
   | `kind` | `update` (What's New) or `tip` |
   | `type` | a type **uuid** from `types.json` (Idea, Feature, Block, Theme, Template, Improvement) |
   | `version` | updates only: the release it ships in (`26.12.0`). Orders the feed; never shipped |
   | `status` | `draft` until approved, then `ready`. Only `ready` entries are built |
   | `label` | short title, no "New" prefix, 80 characters at most |
   | `description` | one or two sentences, 240 characters at most |
   | `visual` | optional, see below. With none, the dialog shows the type's mark |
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

   Steps are `waitFor` (a selector, attached), `click`, `eval` (script in the page) and `pause` (milliseconds, for an animation to settle). Selectors reach into shadow roots. `viewport` (default `[1280, 800]`) and `colorScheme` (default `light`) are optional. An `element` visual (`{ "mode": "element", "tag": "sheet-music" }`) is accepted for new blocks; the dialog shows the type's mark until it can render the block's demo live.

3. Run from `elements/app-hax`, with a demo server running at the repo root:

   ```bash
   node whats-new/whats-new.mjs capture <slug> --base http://localhost:8000
   node whats-new/whats-new.mjs build
   ```

   `capture` with no slugs re-takes every recipe. `build` validates first and writes `lib/whats-new/`.

4. Commit the source, `lib/whats-new/` and the picture in one PR.

`yarn lint:rules` (CI's rule-checks) runs `whats-new`: it fails on an invalid entry, a `ready` screenshot that was never captured, or a `lib/whats-new/` that doesn't match the source.

## Before a release

Collect what shipped since the last release (merged PRs and closed issues in [haxtheweb/issues](https://github.com/haxtheweb/issues)), write entries for what people will notice, capture, build, and open a PR for review. Not everything needs an entry; this is selective, not a changelog.

## What ships, and what doesn't

The feed is a static file in app-hax, so the CDN and every backend carry it with no API. It has no version, status or notes in it, so a site serving it says nothing about which release it runs. Seen marks are kept per person in the browser (the user-scaffold `whatsNew` preference), so an update stays "new" until that person opens it.

## Where this is headed

The data is the announcements core plugin's format (types, entries, locales, visuals). Once the plugin platform lands, the entries move into that plugin and the bell reads them from it, along with its CLI commands (`hax whats-new`, `hax tips`).
