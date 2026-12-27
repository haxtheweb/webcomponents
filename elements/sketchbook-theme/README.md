# sketchbook-theme

Comics, zines, makers and illustrators: a paper page with uneven, hand-drawn outlines and handwriting.

An ordinary HAXcms theme: a site's pages stay the same when the theme changes.

- `sketchbook-theme.js`: the theme, on the single column layout of `@haxtheweb/papermod-theme`
- `design-system/`: the Sketchbook tokens and their map to DDD. Change those, then run `yarn bridge` in this folder; the generated files in `lib/` are not edited by hand.
- `demo/index.html`: a small sample site

The theme starts on its own design system and takes any other a site picks. Any other theme can use Sketchbook as well.

The look pays homage to PaperCSS by Rhyne Vlaservich (ISC). See `NOTICE`.
