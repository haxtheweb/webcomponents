# @haxtheweb/unbundled-build

The build behind HAX's CDN and magic script. It writes every file a HAX site
loads to its own path, unbundled. Import specifiers are rewritten to
relative paths; nothing else is merged, renamed, hashed or reprinted. Files
therefore dedupe by path, and `video-player.js` still defines
`<video-player>` from wherever the autoloader imports it.

It replaced `polymer build` and the terser step in the `webcomponents`
release chain
([haxtheweb/issues#994](https://github.com/haxtheweb/issues/issues/994)).
[SPEC.md](./SPEC.md) describes exactly what it does and where that matches or
differs from the old build.

## Commands

```bash
# build to the config's outDir (default build/es6), emptying it first
hax-unbundled-build build [--root <dir>] [--config <file>]

# build to another folder instead (new or empty); used by the parity harness
hax-unbundled-build build --out /tmp/some-new-folder

# minify every .js/.mjs file under <dir> in place, one file at a time
hax-unbundled-build minify <dir> [--root <dir>] [--config <file>] [--no-cache]
```

## Config: `unbundled-build.config.json`

```json
{
  "entrypoints": ["dist/build.html"],
  "extraDependencies": [
    "node_modules/@haxtheweb/*/*.js",
    "!node_modules/**/*.map"
  ],
  "outDir": "build/es6",
  "target": ["chrome126", "edge126", "firefox128", "safari17.5"],
  "minify": { "exclude": ["node_modules/monaco-editor"] }
}
```

- `entrypoints`: where the import graph starts. A JS module, or an HTML page
  whose `<script src>`, stylesheets and inline module scripts are followed.
- `extraDependencies`: globs relative to the root that are always included.
  A leading `!` removes matches.
- `replace`: `{ "path": "other path" }`, ships the first file with the second
  one's content. For a package whose module entry is its development build:
  importers and the output path stay the same.
- `minify.exclude`: paths under the minified folder that are left as they
  are (vendor code that ships already minified).

## Development

```bash
yarn test:tools                     # node --test suites, including fixture parity
node tools/unbundled-build/harness/compare.mjs <expected> <actual>
```

`harness/` holds the parity tools used to prove each change against the old
build: the comparer, the magic-script check, and a runner for today's
builder. The `harness/` and `test/` folders are not published.

## License

Apache-2.0. See [LICENSE](./LICENSE) and [NOTICE](./NOTICE), which credits
Google's Polymer CLI tools, from which this tool was migrated.
