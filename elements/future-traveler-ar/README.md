# future-traveler-ar

Put on the Future Traveler's hat and goggles in front of your camera and HAX sees it.

- **Hat on**: goggles mode turns on (the goggles ride on the brim). Take the hat off and it turns off.
- **Goggles pulled down** over your eyes, with or without the hat: goggles mode on.
- **Any glasses**: press *Teach it my glasses* (a look without them, then with them), and putting them on turns goggles mode on.
- While it is on you are the Future Traveler: he is drawn over your head, hat and eyes, in the era you are on. Change the era and he changes with it, here and across HAX.

Two looks are opt in (the default is just the helmet and goggles):

- **Look: My RPG character** (`look="rpg"`): your RPG character over you, its head covering yours and its eye line on yours. It wears the Future Traveler hat while the real one is on your head, and follows your face: it talks when you talk, blinks, winks, smiles and looks surprised.
- **Scene: The era** (`scene="era"`): you are cut out of your room and stood in front of the era's HAX poster from the [art repo](https://github.com/haxtheweb/art/tree/main/haxtheweb/posters). Change the era and the scene changes.

A small picture in picture keeps the camera in the corner while it runs. *Take off goggles* (or Escape, from inside the card) turns goggles mode off and lets go of the camera.

Frames are read in the browser and dropped: nothing is stored or sent. Nothing loads, the face model included, until it is started.

## Use

```html
<script type="module">
  import "@haxtheweb/future-traveler-ar/future-traveler-ar.js";
</script>
<future-traveler-ar></future-traveler-ar>
```

In HAX it runs from Merlin: *Developer mode: goggles by camera* (`>developer/goggles-camera`). On any other page it puts on HAX's real goggles itself (the lenses that show how the page is made and who made it) when `@haxtheweb/haxcms-elements` is installed, and draws goggle rims around the page when it is not.

| Attribute | What it does |
| --- | --- |
| `detect` | `auto` (default), `gear` (hat and goggles), `goggles`, `glasses` |
| `era` | Future Traveler era to draw; follows the one HAX is on |
| `inline` | sit in the page instead of floating in the corner |
| `show-tracking` | draw the face points and the places the detectors read |
| `look` | `traveler` (default) or `rpg` |
| `scene` | `off` (default) or `era` |
| `rpg-code` | your RPG character's code (rpg-me, the HAX user menu); in HAX the editor passes yours |
| `rpg-seed` | your RPG character's seed, when there is no code |
| `scene-model-src` | the MediaPipe selfie segmenter model, for scenes |
| `scene-base` | the folder holding the scene posters (defaults to the art repo's web-sized copies) |
| `rims-only` | goggles mode as rims around the page only, never HAX's real goggles |
| `model-src` | the MediaPipe face landmarker model file |
| `wasm-path` | the folder holding MediaPipe's wasm files (defaults to the one beside the bundle that loaded) |

### Events

- `future-traveler-ar-changed`, detail `{ traveler, goggles }`, when either changes. Call `preventDefault()` to show goggles mode yourself.
- `future-traveler-ar-stopped`, detail `{ reason }`: `user` (the button or Escape), `failed` (the camera or tracking could not start; the card stays to say why) or `removed`.
- `future-traveler-ar-closed` when the floating card's Close is pressed.

## Where MediaPipe and the model come from

MediaPipe (`@mediapipe/tasks-vision`) loads from beside this package first (pull request previews serve the branch's own copy). Where it is not served, a copy pinned to the same version loads from jsDelivr instead. The face model defaults to Google's copy; point `model-src` at a self-hosted one.

## How it sees

[MediaPipe Face Landmarker](https://ai.google.dev/edge/mediapipe/solutions/vision/face_landmarker) (Apache-2.0) finds the face. `lib/future-traveler-ar-detect.js` reads each frame, small and in the head's own frame of reference:

- **Hat**: red on top of the head. The band is placed from the eyes (a brim hides the forehead), read row by row, and scored by its best rows, so goggles resting on the brim do not hide it. The same rows beside the head are taken away, so a red wall does not count; white alone never counts.
- **Goggles**: a dark ring around each eye, read in eight slices; eyebrows only darken the top slices, so they do not count.
- **Glasses**: the strip across both eyes, compared with what calibration learned.

- **Expressions** (RPG look): MediaPipe's face blendshapes. Both eyes shut is `blink`, one is `wink`; mouth open is `talking`, with brows up `surprised`; a smile is `happy`, a frown `sad`.

Each reading has to hold for 400ms before it changes anything, so a hand passing your face or a blink does not flicker it.

## Commands

- `yarn run build`: format, custom-elements.json and docs data
- `yarn run test`: run tests

# Credits

A brighter future dreamed and developed by the Penn State [HAXTheWeb](https://hax.psu.edu/) initiative.
