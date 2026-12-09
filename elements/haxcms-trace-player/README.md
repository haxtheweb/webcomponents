# haxcms-trace-player

Plays a HAXcms engine trace (haxcms-plugins spec/06, Traces): the request, every hook that fired and the plugins that ran it, the storage resolver, the site lock and store locks, each read, write and delete with its scope and relative path, and the response. It also says which backend recorded the trace and which client the request came from.

- **Timeline:** lanes for the request, hooks, locks and each storage scope, with play, back, forward, speed, timing (even steps, or the recorded `ms` slowed 250x) and a scrubber.
- **List:** the same events as an ordered list. This is the default for readers who prefer reduced motion.
- **Compare:** two traces side by side, event by event, ignoring `ms` and `waitedMs` (as the Node/PHP parity check does).

Every string from a trace is drawn as text, never as HTML.

```html
<haxcms-trace-player src="haxcms-traces.ndjson" trace-id="t1"></haxcms-trace-player>
<haxcms-trace-player src="haxcms-traces.ndjson" trace-id="t1" compare-id="t2" view="compare"></haxcms-trace-player>
```

It reads the log plugin's NDJSON export (one transaction per line), a JSON array, or one trace as JSON. Data can come from `src`, from a file the reader opens or drops on the player, or from the `traces` property. The workbench draws a plugin screen's `trace` block with it (the log plugin's Replay, spec/07 7.1a). `demo/sample-traces.ndjson` holds five transactions recorded by the haxcms-plugins reference engine.

## Commands

- `npm start` - development server
- `npm run build` - build and analyze
- `npm run test` - run tests
- `npm run release` - build, version bump, and publish

## Running tests

Tests run in headless Chrome through web-test-runner. If `npm test` stops with "The CHROME_PATH environment variable must be set", either install Google Chrome or point `CHROME_PATH` at a Chromium binary, for example one installed with `npx playwright install chromium`.

The a11y test runs twice: once as-is and once with `color-scheme: dark` on the document, so a contrast failure that only shows up in dark mode fails the test.

## Working with the component

- Edit `./haxcms-trace-player.js` for the component source
- Edit `./index.html` for the demo page
- Add dependencies via `npm install --save @whatever/repo`
- Place additional `.js` files under `/lib/`
- Update `/lib/haxcms-trace-player.haxProperties.json` for HAX wiring
- See `/locales/` for i18n translation files

# Credits

A brighter future dreamed and developed by the Penn State [HAXTheWeb](https://hax.psu.edu/) initiative.
