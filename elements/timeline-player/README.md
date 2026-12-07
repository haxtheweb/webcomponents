# timeline-player

Events in time, three ways, from one list you write. The events are an ordinary list in the light DOM, so a timeline reads as that list with no JavaScript, in the static build and in a screen reader. The element adds two views on top of it, nodding to the timeline libraries HAX content came from:

- **Bands**: a detail band you drag, scroll or step through with the keyboard above an overview band of the whole span, like MIT's SIMILE Timeline. It opens at a zoom that spaces neighbouring events apart.
- **Slides**: one event at a time, with a strip of every event underneath, like TimelineJS.
- **List**: the list itself.

```html
<timeline-player title="Ideas that changed the world" view="bands">
  <ol>
    <li>
      <time datetime="1969-07-20">July 20, 1969</time>
      <h3>Apollo 11 lands on the Moon</h3>
      <p>People walk on another world.</p>
    </li>
    <li data-start="-3200" data-color="#bc204b">
      <time>3200 BCE</time>
      <h3>Writing appears in Mesopotamia</h3>
      <img src="tablet.jpg" alt="A clay tablet" />
    </li>
  </ol>
</timeline-player>
```

Each `<li>` is an event: the first `<time>` is its start and a second `<time>` its end (a span), the first heading or `<strong>` its title, an `<img>` its picture and everything else its text. `data-start` / `data-end` override the dates; use them before year 1, where a negative year is BCE (`-3200` is 3200 BCE). `data-color` colours the event. Events show in time order.

| Attribute           |                                           |
| ------------------- | ----------------------------------------- |
| `title`             | shown in the block header                 |
| `view`              | `bands` (default), `slides` or `list`     |
| `active-index`      | the open event                            |
| `hide-block-header` | no frame and header, inside another block |

It fires `timeline-player-change` (`detail.index`) when the open event changes. Arrow keys, Home and End move between events.

### Bringing timelines in

`lib/timeline-player-data.js` turns other timelines' data into the same list: `fromSimile(json)` for SIMILE Timeline JSON, `fromTimelineJS(json)` for TimelineJS 2 (as ELMS:LN exported it) and 3, then `eventsToHTML(events, { sanitize })` writes the `<ol>`, escaping every value and keeping only web and relative addresses.

## Commands

- `npm start` - development server
- `npm run build` - build and analyze
- `npm run test` - run tests
- `npm run release` - build, version bump, and publish

## Running tests

Tests run in headless Chrome through web-test-runner. If `npm test` stops with "The CHROME_PATH environment variable must be set", either install Google Chrome or point `CHROME_PATH` at a Chromium binary, for example one installed with `npx playwright install chromium`.

The a11y test runs twice: once as-is and once with `color-scheme: dark` on the document, so a contrast failure that only shows up in dark mode fails the test.

## Working with the component

- Edit `./timeline-player.js` for the component source
- Edit `./index.html` for the demo page
- Add dependencies via `npm install --save @whatever/repo`
- Place additional `.js` files under `/lib/`
- Update `/lib/timeline-player.haxProperties.json` for HAX wiring
- See `/locales/` for i18n translation files

# Credits

A brighter future dreamed and developed by the Penn State [HAXTheWeb](https://hax.psu.edu/) initiative.
