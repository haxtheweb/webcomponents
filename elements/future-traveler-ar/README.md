# future-traveler-ar

Put on the Future Traveler's hat and goggles in front of your camera and HAX sees it.

- **Hat on**: you are the Future Traveler (the era badge lights up).
- **Goggles pulled down** over your eyes: goggles mode turns on.
- **Goggles pushed back up**: goggles mode turns off; you are still the traveler.
- **Any glasses**: press *Teach it my glasses* (a look without them, then with them), and putting them on turns goggles mode on. With no real hat, the 2D Future Traveler, in the era you are on, is drawn over your head.

A small picture in picture keeps the camera in the corner while it runs. *Take off goggles* (or Escape) turns goggles mode off and lets go of the camera.

Frames are read in the browser and dropped: nothing is stored or sent. Nothing loads, the face model included, until it is started.

## Use

```html
<script type="module">
  import "@haxtheweb/future-traveler-ar/future-traveler-ar.js";
</script>
<future-traveler-ar></future-traveler-ar>
```

In HAX it runs from Merlin: *Developer mode: goggles by camera* (`>developer/goggles-camera`). There the real goggles go on when yours go down.

| Attribute | What it does |
| --- | --- |
| `detect` | `auto` (default), `gear` (hat and goggles), `goggles`, `glasses` |
| `era` | Future Traveler era to draw; follows the one HAX is on |
| `inline` | sit in the page instead of floating in the corner |
| `show-tracking` | draw the face points and the places the detectors read |
| `model-src` | the MediaPipe face landmarker model file |
| `wasm-path` | the folder holding MediaPipe's wasm files (defaults to the one beside the bundle that loaded) |

### Events

- `future-traveler-ar-changed`, detail `{ traveler, goggles }`, when either changes. Call `preventDefault()` to show goggles mode yourself; otherwise the element draws goggle rims around the page.
- `future-traveler-ar-stopped` when the camera stops.

## Where MediaPipe and the model come from

MediaPipe (`@mediapipe/tasks-vision`) loads from beside this package first. Until the HAX CDN serves it, that fails and a copy pinned to the same version loads from jsDelivr instead. The face model defaults to Google's copy; point `model-src` at a self-hosted one.

## How it sees

[MediaPipe Face Landmarker](https://ai.google.dev/edge/mediapipe/solutions/vision/face_landmarker) (Apache-2.0) finds the face. `lib/future-traveler-ar-detect.js` reads each frame, small and in the head's own frame of reference:

- **Hat**: a band above the forehead, as wide as the head, mostly red with white spots.
- **Goggles**: a dark ring around each eye, read in eight slices; eyebrows only darken the top slices, so they do not count.
- **Glasses**: the strip across both eyes, compared with what calibration learned.

Each reading has to hold for 400ms before it changes anything, so a hand passing your face or a blink does not flicker it.

## Commands

- `yarn run build`: format, custom-elements.json and docs data
- `yarn run test`: run tests

# Credits

A brighter future dreamed and developed by the Penn State [HAXTheWeb](https://hax.psu.edu/) initiative.
