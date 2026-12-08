# Demo media

Placeholder media HAX owns, for demo inserts (`demoSchema`) and for anything
an element inserts on its own (an "add image" button). Point at today's file
through the CDN:

```
https://cdn.hax.cloud/cdn/build/es6/node_modules/@haxtheweb/d-d-d/lib/demo-media/<file>
```

Every placeholder is plainly a placeholder (it carries a small "Placeholder"
tag with its shape) and is also a small set piece from the era the Future
Traveler is in while you build: an 1880s WANTED poster with a reward of
innovation, a 1940s "The Future wants you… to innovate" poster, a Gen X
photocopied "break to fix" flyer, an early web "under construction" window.
His portrait hangs in a gilded frame in the older eras. When a block is
inserted, `era-demo-media.js` swaps today's file for the active era's
(`eras/<era>/<file>`), and meme-maker gets a caption from that time.

| File | Use |
| --- | --- |
| `placeholder-3x2.svg` | default image (cards, figures, galleries, quotes) |
| `placeholder-3x2-b.svg` | a second, different image (compare sliders, carousels) |
| `placeholder-4x3.svg`, `placeholder-1x1.svg`, `placeholder-2x1.svg` | other landscape and square shapes |
| `placeholder-3x4.svg` | portrait (story cards, timelines) |
| `placeholder-16x9.svg` | wide (heroes, parallax, full-width) |
| `placeholder-person.svg` | a person (author, testimonial, badge, meme) |
| `placeholder-stamp.svg` | postage stamp, worth one idea (post-card) |
| `placeholder-traveler.glb` | 3D model of the Traveler's helmet and goggles (model-viewer) |

For audio, use `@haxtheweb/audio-player/lib/humans-plus-agents.mp3`.

The SVGs are drawn by `scripts/generate-demo-media.mjs` from each era's set
piece (`ERA_PIECES` in `era-demo-media.js`), his drawing for that era
(`hax-network-bar/lib/hax-future-traveler.js`) and its palette in the era
contract (`hax-future-traveler-registry.js`, haxtheweb/issues#3462). Change
those, then re-run the script; never hand-edit the SVGs.

`node scripts/rule-checks.mjs demo-media` keeps demo media on HAX hosts.
