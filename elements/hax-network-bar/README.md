# &lt;hax-network-bar&gt;

The bar across the top of every site in the HAX network. Each property is an icon in its own color: the one you are on opens into a pill with its name, and hovering or focusing any of them shows a card saying what it is for. Merlin sits in the middle; Discord, GitHub, Install HAX and the Future Traveler on the right. Nothing in the bar belongs to the site under it: a site draws its own header, links and controls below.

## Usage

```html
<script
  type="module"
  src="https://cdn.hax.cloud/cdn/build/es6/node_modules/@haxtheweb/hax-network-bar/hax-network-bar.js"
></script>
<hax-network-bar current="learn"></hax-network-bar>
```

`current` is one of `web`, `try`, `learn`, `elements`, `art` or `cloud`, or `rpg` on RPG me, which lights up Art (`browser` and `docs`, what two of them used to be called, still work).

## The network's record

What a property is called, where it lives, its color, its icon and the sentence on its card all come from one record, `HAX_NETWORK` in `lib/hax-network.js`:

| `current`  | Property        | Where                   | Color          |
| ---------- | --------------- | ----------------------- | -------------- |
| `web`      | HAXTheWeb       | haxtheweb.org           | keystoneYellow |
| `cloud`    | PRAW            | hax.cloud               | original87Pink |
| `try`      | Make            | browser.hax.cloud       | futureLime     |
| `learn`    | Learn           | learn.hax.cloud         | skyBlue        |
| `elements` | Web components  | webcomponents.hax.cloud | inventOrange   |
| `art`      | Art             | art.hax.cloud           | discoveryCoral |
| `rpg`      | RPG me (in Art) | rpg.art.hax.cloud       | athertonViolet |

`order` is the order the bar lists them. RPG me is not in it, and not in the bar at all: it is one of HAX Art's tools (its record says `within: "art"`), a stand-alone service at its own address that the Art site's menu links to. On RPG me (`current="rpg"`) the bar lights up Art, the property it lives within. To add, rename or move a property, change the record; the bar, its menu and its cards follow. The strings are translated through the bar's own `t`, whose English matches the record.

The same file holds the network's own icons (`HAX_NETWORK_GLYPHS`, `haxNetworkGlyph(id)`, `HaxNetworkGlyphStyles`). Each is two tones: the main strokes carry the shape; the accent is quiet at rest and takes the property's color, and moves, when its host (an element with class `glyph-host`) is hovered or focused. Nothing moves for a visitor who asks for less motion. Another element can draw them by adding `HaxNetworkGlyphStyles` to its styles and setting `--prop` on the host.

Below 900px, and on touch screens where there is no hover, the icons fold into one menu that lists every property with its sentence, with LinkedIn, Discord, GitHub and X at its foot (`HAX_MENU_COMMUNITY`). There Discord and the default GitHub link leave the bar's right side, since the menu holds them; anything a page puts in the `post` slot stays.

## Play

The bar is playful on purpose, and all of it answers hover and keyboard focus alike. Nothing moves for a visitor who asks for less motion; the colors still change.

- **Discord** talks and **GitHub** pushes, each taking a color; **Install HAX** pops and its arrow drops in.
- **The Future Traveler**, hovered today, remixes the other eras a block at a time, like turning a puzzle cube, then every block comes back to today and his bulb lights. Hovered in another era, he plays that era's own small motion. A click keeps the next era (`remix()`, or set `traveler-era`). Nothing flashes or changes faster than three times a second.

### The Future Traveler across time

He has collected the best ideas of every era, so the same icon can be drawn the way each era would have drawn it. Every era follows the era contract ([haxtheweb/issues#3462](https://github.com/haxtheweb/issues/issues/3462)): it keeps his five parts (helmet, wordmark, goggle band, lenses, bulb) and lens centers, names the HAX pillar it stands on and its leap in how people share ideas, and its cultural callbacks are things people gathered around.

- `lib/hax-future-traveler.js`: the drawings and motion (`HAX_TRAVELER_ERAS`, `futureTraveler(era, tint)`, `futureTravelerMix(cells, tints)` for today's remix, `HaxFutureTravelerStyles`)
- `lib/hax-future-traveler-registry.js`: each era's full record (phrase, then and now, threads, palette, cheat code, the names goggles voice listens for), for pages that explain the eras; the bar never loads it
- the sounds and goggles tint for each era are in `@haxtheweb/haxcms-elements/lib/core/ui/haxcms-goggles-eras.js`, auditioned in its soundboard demo (`demo/goggles-soundboard.html?era=<id>`)

| `traveler-era` | Era                         | Pillar            | Leap         | Cheat code      |
| -------------- | --------------------------- | ----------------- | ------------ | --------------- |
| `now`          | Today, the icon as it ships | All               | Network      | `REMIX`         |
| `cave`         | Cave walls                  | Sustainable       | Record       | `FIRELIGHT`     |
| `egypt`        | Egypt                       | Platform agnostic | Carry        | `PAPYRUS`       |
| `phoenicia`    | Phoenicia                   | Accessible        | Standardize  | `SETSAIL`       |
| `rome`         | Rome                        | Ubiquity          | Connect      | `ALLROADS`      |
| `scribes`      | Scholars and scribes        | Free and open     | Preserve     | `SCRIPTORIUM`   |
| `press`        | Printing press              | Efficient         | Copy         | `MOVABLETYPE`   |
| `renaissance`  | Renaissance                 | Remixable         | Imagine      | `FLYINGMACHINE` |
| `steam`        | 1880s steam age             | Extensible        | Mechanize    | `FULLSTEAM`     |
| `nouveau`      | 1900s modern marvel         | Ubiquity          | Connect      | `DOTDASH`       |
| `deco`         | 1920s roaring twenties      | Accessible        | Broadcast    | `ONAIR`         |
| `wartime`      | 1940s home front            | Sustainable       | Compute      | `CODEBREAKER`   |
| `tomorrow`     | 1960s world of tomorrow     | All               | Broadcast    | `LIFTOFF`       |
| `rainbow`      | 1970s rainbow               | Remixable         | Express      | `DISCO`         |
| `stripes`      | 1980s home computer         | Free and open     | Personalize  | `GARAGE`        |
| `neon`         | 1980s cyberpunk             | Ubiquity          | Imagine      | `INSERTCOIN`    |
| `handheld`     | Handheld, four greens       | Platform agnostic | Carry        | `LINKCABLE`     |
| `genx`         | 1990s Gen X                 | Remixable         | Express      | `REBUILD`       |
| `web`          | 1990s early web             | Free and open     | Network      | `GEOCITIES`     |
| `polygon`      | 64-bit polygons             | Extensible        | Connect      | `FOURPLAYER`    |
| `terminal`     | 1999 terminal               | Free and open     | Imagine      | `DARKWEB`       |
| `flash`        | 2000s web cartoon           | Efficient         | Personalize  | `PRELOADER`     |
| `future`       | A ubiquitous future         | All               | Co-construct | `WARPSPEED`     |

The bar loads that file, and adopts its styles, the first time the traveler is hovered, focused or clicked, so a page that never touches him never downloads it.

## At the top of a site's pages

A HAX site turns the bar on with the `network-bar` plugin ([haxtheweb/issues#3535](https://github.com/haxtheweb/issues/issues/3535)), which writes `<hax-network-bar pinned></hax-network-bar>` first in the body of every page, above the site's theme, live and in static publish. HAXcms itself has no network bar code; the autoloader loads the bar like any other tag.

`pinned` keeps the bar at the top of the page as it scrolls, over a theme's pinned header, and keeps `--haxcms-top-offset` on the page at its height, so the HAXcms editor bar and themes' pinned headers sit under it. A theme can line the bar's edges up with its content by setting `--hax-network-bar-gutter` on the page (`:root`), as hax-marketing-theme and ecosystem-theme do.

## Over a full platform

`<hax-network-bar compact>` is the bar for a platform with a top bar of its own (HAXcms in the browser): shorter, with no Merlin or Future Traveler because the editor under it has them, and with the `pre` slot in the middle for the platform's own status and functions. Below 1100px the `pre` slot takes its own row under the bar, at every width down to a phone.

```html
<hax-network-bar compact current="try">
  <span slot="pre">Running in your browser</span>
  <button slot="pre" type="button">Publish</button>
</hax-network-bar>
```

## Install HAX

Install HAX opens in place, so nobody loses the page they are on. It has a tab for every way to get HAX (`HAX_INSTALL_METHODS`): what it is, who it is best for, its quick steps with a Copy button on each command, and a link to that way's details on haxtheweb.org. Any page with the bar opens it from `#install`, or on one way's tab from `#install/<way>` (`browser`, `cli`, `nodejs`, `php`, `desktop`, `agent`).

## Merlin

The **Merlin** button (the Future Traveler, as in the HAX top bar) opens HAX's command palette with every place in the network to jump to: hax.cloud and its tours, the web components, HAXcms in your browser, Learn, Art, HAXTheWeb and GitHub (`HAX_NETWORK_DESTINATIONS`). Merlin (`@haxtheweb/super-daemon`) loads the first time the button is pressed, so a page that never opens him never downloads him.

A page can add its own places. The first time Merlin opens, the bar fires `hax-network-merlin` (bubbles, composed) with `{merlin, add}`; `add({title, href, about, icon, tags})` adds one, or use `merlin.defineOption()` for anything else. hax.cloud adds every web, tile and tour this way:

```js
bar.addEventListener("hax-network-merlin", (e) => {
  e.detail.add({
    title: "Tours",
    href: "/tours",
    about: "Walks through the web",
  });
});
```

Only http(s) links and same-site paths are followed.

## The demo strip

`<hax-network-bar demo>` is the thin strip over a HAXcms demo with no backend: the network's links, a notice that nothing is saved, the browser version and Install HAX. It keeps `--haxcms-top-offset` on the page at its height so the HAXcms editor bar sits under it.

A demo's own controls go in the `pre` slot. The HAXcms element demo puts the theme, palette and design system switcher there:

```html
<hax-network-bar demo current="elements">
  <haxcms-appearance-switcher slot="pre" sync-url></haxcms-appearance-switcher>
</hax-network-bar>
```

With the slot filled the notice and the browser link use their short wording. Below 1280px the slot is hidden.

## Styling

| Variable                      | Default                | What it sets                                        |
| ----------------------------- | ---------------------- | --------------------------------------------------- |
| `--hax-network-bar-max-width` | `1440px`               | Width of the row of links, centered                 |
| `--hax-network-bar-gutter`    | `var(--ddd-spacing-8)` | Space at either end, matched to the header under it |

The bar is HAX UI dark chrome in light and dark mode, the same as the HAX editor's own top bar, so the network reads as one place.

## License

Apache-2.0
