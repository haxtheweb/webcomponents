# pocket-theme

A phone-first HAXcms theme that reads a site's outline as an app.

- **Home:** the first page, with an angled photo hero and the first section that has pages under it, as a two-column grid of cards.
- **Collection:** a top-level page with pages under it shows them in a swipe carousel.
- **Tour:** a page with pages under it, below the top level, lists them as numbered stops with Play buttons.
- **Stop:** a page inside a tour gets a back button to its tour, "Stop n of total", and previous and next stop buttons.
- **Bottom bar:** Home, the next two top-level pages, a round Playlist button and Menu. Every button has an icon and a label.
- **Playlist:** every `audio-player` (or audio-file `video-player`) on every page, in outline order and grouped by parent page, played by one player that keeps playing while pages change. A page's own player hands off to it, at the same point, when you leave the page.

The default palette is DDD palette 0; a site palette overrides it. Page cards and the hero use each page's `metadata.image`, falling back to the nearest ancestor's.

## Demo

`demo/` is the **Audio tour** starter: two short walking tours with spoken stops, stored with the site in `demo/files/audio-tour/`.

## Commands

- `npm start` - development server
- `npm run build` - build and analyze
- `npm run test` - run tests

## Credits

A brighter future dreamed and developed by the Penn State [HAXTheWeb](https://hax.psu.edu/) initiative.
