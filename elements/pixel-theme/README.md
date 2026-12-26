# pixel-theme

A game, a stream or a kid's project: pixel outlines, dialog boxes and a menu like a console game.

An ordinary HAXcms theme: a site's pages stay the same when the theme changes.

- `pixel-theme.js`: the theme, on the single column layout of `@haxtheweb/papermod-theme`
- `design-system/`: the Pixel tokens and their map to DDD. Change those, then run `yarn bridge` in this folder; the generated files in `lib/` are not edited by hand.
- `demo/index.html`: a small sample site

The theme starts on its own design system and takes any other a site picks. Any other theme can use Pixel as well.

The look pays homage to NES.css by B.C.Rikko (MIT). See `NOTICE`.
