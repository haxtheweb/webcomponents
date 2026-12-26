# papermod-theme

Nineteen HAXcms themes that pay homage to well known open source themes. Each is an ordinary HAXcms theme: it works with the editor like any other, and a site's pages stay the same when the theme changes.

They are layouts over parts HAXcms already ships, styled with DDD tokens. None adds a design system of its own.

## Themes

Single column: a header with the site name, the top level pages and the tools, over one centered column.

| Tag                  | Name         | Pays homage to       | What sets it apart                                     |
| -------------------- | ------------ | -------------------- | ------------------------------------------------------ |
| `papermod-theme`     | PaperMod     | PaperMod (Hugo)      | tinted page, section pages as rounded cards            |
| `minima-theme`       | Minima       | Minima (Jekyll)      | heavy rule over the header, pages listed by date       |
| `astropaper-theme`   | AstroPaper   | AstroPaper (Astro)   | monospace headings on a warm page, accent titles       |
| `astro-cactus-theme` | Astro Cactus | Astro Cactus (Astro) | navigation under the site name, one line per page      |
| `coder-theme`        | Coder        | Coder (Hugo)         | spare header, one line per page                        |
| `terminal-theme`     | Terminal     | Terminal (Hugo)      | dark by design, monospace, orange accent               |
| `al-folio-theme`     | al-folio     | al-folio (Jekyll)    | fixed top bar, wide column, light headings             |
| `astrowind-theme`    | AstroWind    | AstroWind (Astro)    | fixed top bar, widest column, pages as a grid of cards |

Sidebar: a fixed column with the site name, its description, the site menu and the tools, beside the page.

| Tag                      | Name             | Pays homage to            | What sets it apart                                  |
| ------------------------ | ---------------- | ------------------------- | --------------------------------------------------- |
| `hyde-theme`             | Hyde             | Hyde (Jekyll)             | dark sidebar with its contents at the foot          |
| `chirpy-theme`           | Chirpy           | Chirpy (Jekyll)           | tinted sidebar, on this page column, pages as cards |
| `minimal-mistakes-theme` | Minimal Mistakes | Minimal Mistakes (Jekyll) | top bar, slim sidebar, on this page column          |
| `astrofy-theme`          | Astrofy          | Astrofy (Astro)           | centered sidebar, page on a rounded surface         |

Photo wall: the single column header, over photos that run edge to edge.

| Tag                | Name       | Pays homage to | What sets it apart                                         |
| ------------------ | ---------- | -------------- | ---------------------------------------------------------- |
| `photo-wall-theme` | Photo Wall | Gallery (Hugo) | pages are photos in full rows, and each opens on its photo |

Photo Wall draws each page from its own image (Page details, Image). The front page shows every page of the site that has one, a page with pages under it shows those, and a page inside a section ends with the rest of its section. A page with no image keeps its place in a section's wall, with its description. An `image-gallery` in a page runs edge to edge too.

New layouts: the single column header over a page that works a different way.

| Tag                  | Name         | Pays homage to     | What sets it apart                                                    |
| -------------------- | ------------ | ------------------ | --------------------------------------------------------------------- |
| `front-page-theme`   | Front Page   | Headline (Ghost)   | the newest story leads, then each section's newest                    |
| `margin-notes-theme` | Margin Notes | Tufte CSS          | anything floated right in the editor moves into the margin            |
| `start-page-theme`   | Start Page   | Homer              | sections are groups of link tiles, with a field that filters them     |
| `scroll-story-theme` | Scroll Story | Closeread (Quarto) | in a row of columns, the picture stays in view while the text scrolls |
| `stage-theme`        | Stage        | reveal.js          | each page fills the screen; arrow keys go across and down the outline |
| `garden-theme`       | Garden       | Quartz             | each page shows what links to it, what it links to, and a map of both |

None of them needs a new block or a plugin, and all of them work on a static site.

- **Start Page:** a page that stands for a link (Page details, Link) opens that link.
- **Stage:** arrow keys only move between slides when nothing else is using them, and up and down scroll a long slide first.
- **Garden:** links are read from the site's own pages in the visitor's browser, once per visit. A site over 400 pages shows no links.

## How they are built

| File                                                                       | What it is                                                                                                                                                    |
| -------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `lib/HomageThemeBase.js`                                                   | What every theme shares: page head, content slot, the list of pages under the active page, previous and next, search, the dark mode switch, the footer region |
| `lib/HomageColumnTheme.js`                                                 | The single column layout                                                                                                                                      |
| `lib/HomageSidebarTheme.js`                                                | The sidebar layout                                                                                                                                            |
| `lib/homage-page-list.js`                                                  | The pages under the active page, as title, date and description: a post index or the contents of a section                                                    |
| `lib/photo-wall-list.js`                                                   | Photo Wall's pages, in the same rows as `image-gallery`'s Full rows mode (`@haxtheweb/image-gallery/lib/photo-rows.js`)                                       |
| `lib/front-page-list.js`, `lib/start-page-board.js`, `lib/garden-links.js` | What Front Page, Start Page and Garden show, from the outline helpers in `lib/site-pages.js`                                                                  |
| `papermod-theme.js`, `lib/<tag>.js`                                        | One theme each: a layout, a few options, and its `--homage-*` colors, fonts and widths                                                                        |

A page with pages under it lists them after its own content, so a "Posts" page becomes the post index with no block to add. A page inside a section shows the date it was written under its title.

## Design systems

The chrome reads only DDD tokens, so every theme here takes a site's design system (`acceptsDesignSystems`).

## Demos

`demo/index.html` is PaperMod on a small blog. Each other theme has its own at `demo/<tag>/index.html`: the blog themes show the same blog under their own name, al-folio shows a research group site and AstroWind a small business landing page (the same content as the Academic and Landing Page skeletons). Photo Wall shows a small cookbook, with public domain recipes and photos (see `NOTICE`).

## Attribution

Each theme credits the theme it honors in its source and in `NOTICE`. No code, styles or assets from those themes are used. These are independent HAX themes, not affiliated with or endorsed by their authors.
