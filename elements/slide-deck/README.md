# slide-deck

Presents a PowerPoint deck imported by HAXcms, slide by slide, in the page.

```html
<slide-deck source="files/decks/my-talk/deck.json"></slide-deck>
```

The PPTX import route writes `deck.json` alongside the original file and its
extracted media. That manifest is the element's only required input:

```json
{
  "title": "My talk",
  "pptx": "files/decks/my-talk/original.pptx",
  "slides": [{ "number": 1, "title": "…", "html": "…", "notes": "…" }]
}
```

## How it renders

Content is layered, so a deck degrades rather than breaks:

- The manifest's per slide text and speaker notes always render. This is what
  assistive technology and site search read, and it is all that is needed for
  the deck to be navigable.
- When the manifest names a `pptx`, the original file is painted over that text
  by [`@aiden0z/pptx-renderer`](https://www.npmjs.com/package/@aiden0z/pptx-renderer).
  The renderer is only fetched once the deck scrolls into view, so a deck lower
  down a page costs nothing until it is looked at. If it cannot run, the text
  layer simply stays visible.

## Narration

A deck can carry the instructor's voice, recorded per slide, so a lecture can
be listened to, read, or walked through as a presentation
([haxtheweb/issues#3122](https://github.com/haxtheweb/issues/issues/3122)).

- Narration is kept in the light DOM, an `audio` element per slide with its
  WebVTT captions as a `track`, so the page works without this element or
  JavaScript, and the first clip is known to anything rendering the page:

  ```html
  <slide-deck source="files/decks/x/deck.json">
    <audio data-slide="1" src="files/slide-1.mp3" controls preload="auto">
      <track
        kind="captions"
        src="files/slide-1.vtt"
        srclang="en"
        label="Captions"
      />
    </audio>
    <audio
      data-slide="2"
      src="files/slide-2.mp3"
      controls
      preload="none"
    ></audio>
  </slide-deck>
  ```

  Captions are optional; the browser reads them from the track. Only the first
  clip preloads; the next slide's clip starts loading as the lecture reaches it.

- In the HAX editor, the deck shows a slide strip (which slides have audio) and
  the HAX upload field for the slide on screen, so narration can be recorded in
  the browser or uploaded while the slide stays in view. The Configure form
  lists the same files, one item per slide of the deck.
- Each narrated slide plays through an `audio-player` under the slide, so
  play and pause, seeking, speed, captions, the searchable transcript (click a
  line to play from it), download and print are the media player's own. Its
  play button starts the lecture: when a clip ends the next slide plays, and
  a slide with nothing recorded stays up for `silent-seconds` (10 by default)
  with a Continue / Pause lecture control. The speed carries from slide to
  slide.
- **Layout** (in the header of a narrated deck) puts the player below the
  slide, beside it on the left or right (on wide screens and in full
  screen), or hides it: the lecture keeps playing and the header gets a Play
  / Pause lecture button, so the slides can be watched on their own. The
  choice is the learner's and is kept for the next visit; `narration-layout`
  sets the deck's default. **Present** puts the deck in full screen: the
  header, the slide as large as it fits, and the narration where the layout
  puts it.
- A deck with any audio adds **Read** to the header views (Slides, Read, All
  slides): each slide's text with the player and its transcript, one slide at
  a time; the arrows and arrow keys page through. A deck without audio has no
  narration controls.

## Properties

| property          | attribute          | description                                                                                                            |
| ----------------- | ------------------ | ---------------------------------------------------------------------------------------------------------------------- |
| `source`          | `source`           | URL of `deck.json`, relative to the site or absolute                                                                   |
| `deckId`          | `deck-id`          | Distinguishes slide links when a page holds more than one deck                                                         |
| `slide`           | `slide`            | Currently displayed slide, 1 based                                                                                     |
| `mode`            | `mode`             | `slide` for one at a time, `grid` for every slide plus notes, `read` for the lecture as text                           |
| `narration`       | `narration`        | Files tied to slides: `[{ slide, audio, captions }]`                                                                   |
| `narrationLayout` | `narration-layout` | Where the narration player sits by default: `below` the slide or `side` (beside it on wide screens and in full screen) |
| `silentSeconds`   | `silent-seconds`   | Seconds a slide with nothing recorded stays up while listening (10 when unset)                                         |

Slides are reachable by URL as `#<deck-id>-slide-<n>`, and arrow keys, `Home`
and `End` move through a focused deck.

## Commands

- `npm start` - development server
- `npm run build` - build and analyze
- `npm run test` - run tests

# Credits

A brighter future dreamed and developed by the Penn State [HAXTheWeb](https://hax.psu.edu/) initiative.
