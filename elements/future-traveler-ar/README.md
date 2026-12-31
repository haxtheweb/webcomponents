# future-traveler-ar

Put on the Future Traveler's hat and goggles in front of your camera and HAX sees it.

- **Hat on**: goggles mode turns on (the goggles ride on the brim). Take the hat off and it turns off.
- **Goggles pulled down** over your eyes, with or without the hat: goggles mode on.
- **Any glasses**: press _Teach it my glasses_ (a look without them, then with them), and putting them on turns goggles mode on.
- While it is on you are the Future Traveler: he is drawn over your head, hat and eyes, in the era you are on. Change the era and he changes with it, here and across HAX.

Two looks are opt in (the default is just the helmet and goggles):

- **Look: Pixel Future Traveler** (`look="pixel"`): your face turned into pixel art in the `rpg-character` style, under his helmet and goggles. It is traced from your own face every frame (its shape, nose and mouth, outlined in black like a sprite, in the pixel skin tone nearest yours), so it is you as an RPG character, not a stock one. The mouth opens as far as yours and the eyes blink with yours, so the Future Traveler talks when you do.
- **Scene: The era** (`scene="era"`): you are cut out of your room and stood in an animated scene from the era, after its [HAX poster](https://github.com/haxtheweb/art/tree/main/haxtheweb/posters), with the era's own chrome over the view: firelit cave walls with handprints, the sun rising over the Nile, a Phoenician ship on rolling waves, a Roman road between marble columns, a candlelit illuminated page, a broadsheet with a red second impression, a Renaissance notebook sketching a wing, a steam-age bill with turning gears, a deco sunburst, the World of Tomorrow with a rocket going up, synthwave with neon rain, a handheld's dot matrix screen, a 1990s homepage window with a marquee, a terminal with code rain, a Gen X basement flyer under a sweeping stage light, and stars streaming past on the way to the future we build. Every era has one. Change the era and the scene changes.

A small picture in picture keeps the camera in the corner while it runs. _Take off goggles_ (or Escape, from inside the card) turns goggles mode off and lets go of the camera.

Frames are read in the browser and dropped: nothing is stored or sent. Nothing loads, the face model included, until it is started.

## Use

```html
<script type="module">
  import "@haxtheweb/future-traveler-ar/future-traveler-ar.js";
</script>
<future-traveler-ar></future-traveler-ar>
```

In HAX it runs from Merlin: _Developer mode: goggles by camera_ (`>developer/goggles-camera`). On any other page it puts on HAX's real goggles itself (the lenses that show how the page is made and who made it) when `@haxtheweb/haxcms-elements` is installed, and draws goggle rims around the page when it is not.

| Attribute         | What it does                                                                                                                                                                                                                         |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `detect`          | `auto` (default), `gear` (hat and goggles), `goggles`, `glasses`                                                                                                                                                                     |
| `era`             | Future Traveler era to draw; follows the one HAX is on                                                                                                                                                                               |
| `inline`          | sit in the page instead of floating in the corner                                                                                                                                                                                    |
| `show-tracking`   | draw the face points and the places the detectors read                                                                                                                                                                               |
| `look`            | `traveler` (default) or `pixel`                                                                                                                                                                                                      |
| `scene`           | `off` (default) or `era`                                                                                                                                                                                                             |
| `scene-model-src` | the MediaPipe selfie segmenter model, for scenes                                                                                                                                                                                     |
| `rims-only`       | goggles mode as rims around the page only, never HAX's real goggles                                                                                                                                                                  |
| `model-src`       | the MediaPipe face landmarker model file                                                                                                                                                                                             |
| `wasm-path`       | the folder holding MediaPipe's wasm files (defaults to the one beside the bundle that loaded). Used from this site, the host the element came from, `WCGlobalBasePath` / `WCGlobalCDNPath` or the HAX CDN; another host's is ignored |

### Events

- `future-traveler-ar-changed`, detail `{ traveler, goggles }`, when either changes. Call `preventDefault()` to show goggles mode yourself.
- `future-traveler-ar-stopped`, detail `{ reason }`: `user` (the button or Escape), `failed` (the camera or tracking could not start; the card stays to say why) or `removed`.
- `future-traveler-ar-closed` when the floating card's Close is pressed.

## Where MediaPipe and the models come from

Everything ships with HAX:

- **The models** are in this package, `lib/models/`: `face_landmarker.task` (face tracking, 3.6 MB) and `selfie_segmenter.tflite` (the person cut-out for scenes, 250 KB). They are MediaPipe's float16 builds, Apache-2.0, unchanged from Google's model storage (sha256 `64184e22…0bc9ff` and `191ac952…6658b`). Google's copies are only tried if ours cannot be read; set `model-src` / `scene-model-src` to use your own.
- **MediaPipe** (`@mediapipe/tasks-vision`, pinned to **0.10.35**) loads from beside this package; the HAX release ships its bundle and wasm. Where it is not served, a copy pinned to the same version loads from jsDelivr.
- **Why 0.10.35:** from 1.0.0, every MediaPipe task sends usage metrics to Google (`odml.pa.googleapis.com`) with no setting to turn it off, and [Google's MediaPipe privacy notice](https://developers.google.com/edge/mediapipe/solutions/privacy) leaves user consent to the site. 0.10.35 has every API this element uses and makes no network calls of its own. Stay on it until a newer release can run without that logging.

## How it sees

[MediaPipe Face Landmarker](https://ai.google.dev/edge/mediapipe/solutions/vision/face_landmarker) (Apache-2.0) finds the face. `lib/future-traveler-ar-detect.js` reads each frame, small and in the head's own frame of reference:

- **Hat**: red on top of the head. The band is placed from the eyes (a brim hides the forehead), read row by row, and scored by its best rows, so goggles resting on the brim do not hide it. The same rows beside the head are taken away, so a red wall does not count; white alone never counts.
- **Goggles**: a dark ring around each eye, read in eight slices; eyebrows only darken the top slices, so they do not count.
- **Glasses**: the strip across both eyes, compared with what calibration learned.

- **Pixel face**: `lib/future-traveler-ar-pixel.js` lays a grid in the head's own frame (a cell is a fifth of the distance between the eyes), fills the cells inside your face outline and draws the nose, eyes (a line when the lids close) and mouth (open as far as your lips are apart) from the landmarks. A few hundred cells, well under a millisecond a frame.
- **Scenes**: `lib/future-traveler-ar-scenes.js`, a backdrop and a chrome layer per era, drawn on canvas; no images to load.

Each reading has to hold for 400ms before it changes anything, so a hand passing your face or a blink does not flicker it.

## Commands

- `yarn run build`: format, custom-elements.json and docs data
- `yarn run test`: run tests

# Credits

A brighter future dreamed and developed by the Penn State [HAXTheWeb](https://hax.psu.edu/) initiative.
