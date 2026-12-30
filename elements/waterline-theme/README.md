# waterline-theme

Two flat colors that meet at a hard line, edge to edge bands and very large type, under one floating bar. For a launch, a product or an organization that wants a big reveal.

An ordinary HAXcms theme: a site's pages stay the same when the theme changes.

## Colors

Both colors come from the palette the site picks (`lib/waterline-colors.js`). The palette's first color, held dark, is the deep one; its last color, held light, is the bright one. Each reads on the other in every palette. It starts on Boldly Blue.

## Design systems

It takes any design system a site picks. The two colors then come from that system's version of the palette, and the type is set in its typeface instead of Mona Sans.

## Regions

| Region | What it is |
| --- | --- |
| `header` | Replaces the site's name in the bar |
| `footerPrimary` | Replaces the large site name in the footer |
| `footerSecondary` | Small print beside the footer's links |

## Blocks

| Block | What it is |
| --- | --- |
| `waterline-opening` | Two colors meet at a line that turns over on scroll, with a word standing on it |
| `waterline-band` | A full width field of color: plain, bright or deep |
| `waterline-bars` | Labelled bars drawn to one scale |
| `waterline-cells`, `waterline-cell` | Links in a honeycomb |
| `waterline-people`, `waterline-person` | People with a photo or initials |

`lib/waterline-scroll.js` has the scroll scene the opening uses, for a site's own scenes. With reduced motion a scene stays still and shows all of its words.

A page whose content has its own `h1` (an opening, usually) goes without the theme's title band.
