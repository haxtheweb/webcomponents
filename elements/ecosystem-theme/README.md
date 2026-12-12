# &lt;ecosystem-theme&gt;

The hax.cloud theme, and a plain sidebar theme anywhere else. PRAW builds hax.cloud from its ecosystem webs (one page per web, tile and tour); the interactive [`<ecosystem-web>`](../ecosystem-web) is region content that hax.cloud places, so a site that picks this theme without one gets the site's menu beside each page and nothing to load ([haxtheweb/issues#3531](https://github.com/haxtheweb/issues/issues/3531)).

## Regions

What is particular to a site is its region content ([haxtheweb/issues#3408](https://github.com/haxtheweb/issues/issues/3408)), in the standard regions:

| Region | Where |
| --- | --- |
| `header` | Under the network bar, before the breadcrumb |
| `contentTop` | Above the page, across its width. A record without the web is a band (hax.cloud's home-page greeting); `simple-cta` buttons in it sit beside the words |
| `sidebarFirst` | Beside the page, under the site's menu |
| `contentBottom` | Under the page content |
| `footerPrimary`, `footerSecondary` | The footer. Lines and lists of links run in a row |

## The web as region content

Place `<ecosystem-web src="ecosystem-webs.json"></ecosystem-web>` in a region (hax.cloud puts it in `contentTop`, visible everywhere) and the theme routes it:

- every page whose `metadata.ecosystem` names a web, tile or tour opens the web there; selecting a tile, opening a sub-web or picking a tour moves the site to that page, so the address bar is always a link to what is on screen
- the selected tile's text is the web's details panel, so a tile page's own content is not shown twice
- the site's menu opens from the web's own menu button, and the breadcrumb follows the web
- a page outside the webs (Tours, Recent) shows the whole web with its content below; a page that stands on its own hides the web and offers an **Ecosystem web** button back to it

Only the web placed in a region steers the site: an `<ecosystem-web>` inside page content is a figure.

Above every page, when `metadata.theme.variables.network` is `"hax"`: the HAX network strip ([`<hax-network-bar>`](../hax-network-bar)), with Merlin, which can jump to every web, tile and tour of the site as well as across the network.

## Embed

Add `?embed` to any page's address to draw it for an iframe on another site: the network strip, the row under it, the outline and the footer are left out, and what remains is the page's title, a link that opens the page on the site itself, the web (when the page is part of one) and the page content. Moving around the web inside the frame keeps the embed view. The `embed` attribute on the theme does the same.

```html
<iframe
  src="https://hax.cloud/stories/ee450a19?embed"
  title="James Kane IV on hax.cloud"
  loading="lazy"
  style="width:100%;height:640px;border:0"
></iframe>
```

Embedded, only the web is drawn from `contentTop`; other records there are left out.

## Page data

Each page says what it shows in `metadata.ecosystem`:

| Page   | `metadata.ecosystem`                  |
| ------ | ------------------------------------- |
| A web  | `{"web": "sdgs"}`                     |
| A tile | `{"web": "sdgs", "node": "sdg_4"}`    |
| A tour | `{"web": "main", "tour": "everyone"}` |

With the web placed, a page outside the webs shows the home web with its content below. Set `metadata.ecosystemView` to `"page"` on a page that stands on its own (Growth, an animation): it shows only its content, and the bar above it has an **Ecosystem web** button back to the home web.

A page whose content starts with `<p data-eyebrow>Group</p>` shows that line above its title.

## Site settings

`metadata.theme.variables` in site.json:

| Variable | What it does |
| --- | --- |
| `network` | `"hax"` draws the HAX network bar above the page |
| `networkCurrent` | Which network site the bar marks as this one; left out, the bar finds it from the address |

## Use

```html
<script type="module">
  import "@haxtheweb/ecosystem-theme/ecosystem-theme.js";
</script>
```

Set the theme in site.json:

```json
"theme": {
  "element": "ecosystem-theme",
  "path": "@haxtheweb/ecosystem-theme/ecosystem-theme.js",
  "name": "Ecosystem"
}
```

The demo is a five-page cut of hax.cloud: the ecosystem web, the UN goals web, goal 4, Tours and the Everyone tour. Its region records (the greeting, the web and the footer) are in `demo/_config/`.

## Develop

```bash
yarn start   # demo
yarn test
```

## License

Apache-2.0, see [LICENSE](LICENSE).
