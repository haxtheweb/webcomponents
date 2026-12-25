# &lt;iframe-loader&gt;

Loader

> Adds a loading indicator for iframes.

## Usage

To use this web component in your project you can utilize one of the following styles of syntax.

```js
/* In an existing JS module / web component */
import "@haxtheweb/iframe-loader/iframe-loader.js";

/* CDN */
<script
  type="module"
  src="https://cdn.hax.cloud/cdn/build/es6/node_modules/@haxtheweb/iframe-loader/iframe-loader.js"
></script>;
```

```html
<iframe-loader source="https://example.org/lab/" height="600"></iframe-loader>
```

## What the embedded page may do

Every frame is sandboxed. A page from another site runs with
`allow-scripts allow-same-origin`, and a page from your own site with
`allow-scripts` only, so it can never reach your site as itself. PDFs are
not sandboxed, because browsers can't show them that way.

Some embeds, such as browser labs, need more. Turn on only what the page
needs, in the block's advanced settings:

| Attribute         | Setting                     | Lets the embedded page                                                                                             |
| ----------------- | --------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| `allow-forms`     | Allow forms                 | submit forms                                                                                                       |
| `allow-popups`    | Allow pop-ups               | open pop-ups and new tabs (they stay sandboxed)                                                                    |
| `allow-modals`    | Allow dialogs               | show alert, confirm and print dialogs                                                                              |
| `allow-downloads` | Allow downloads             | download files                                                                                                     |
| `local-network`   | Allow apps on this computer | ask to reach apps on the visitor's own computer or network, such as a local AI. The browser asks the visitor first |

```html
<iframe-loader
  source="https://example.org/lab/"
  allow-forms
  local-network
></iframe-loader>
```

Changing one of these on a frame that has loaded reloads it, because a
frame keeps the permissions it loaded with. A frame you put inside
`iframe-loader` keeps its own `allow` list; `local-network` adds to it.

## How embeds load

- **Consent.** A page from another site loads only once the visitor allows
  that host. Until then the consent panel stands in its place.
- **Cross-origin isolated pages.** On a page served with COEP and COOP, a
  frame from another site gets `credentialless`, so it loads without its
  host sending COEP or CORP headers. It then has no cookies and only
  temporary storage.
- **Lazy frames.** A frame you supply with `loading="lazy"` loads only when
  it is scrolled near the screen.

## Browser labs

A lab is a tool on another site that a learner practices in. With a
`manifest`, the block shows one from a lab supplier's file, following the
[HAX lab spec](https://github.com/haxtheweb/lab-schema):

```html
<iframe-loader
  manifest="https://labs.example.org/.well-known/lab-supplier.json"
  lab="labs.example.org#soc"
></iframe-loader>
```

- Nothing is asked of the lab's host until the visitor allows it. Then the
  block says what the lab says it needs, and the lab loads when the learner
  presses **Start the lab**.
- `lab` is the supplier's name and the lab's id. In the editor, **Check the
  labs** lists them and fills it in, with `approved`: what the lab needed when
  you chose it. If it asks for more later, it stops loading until you approve
  it again.
- `version` keeps the lab at one version, when its supplier keeps old ones.
- `source` is optional: a plain address to offer when the file can't be used.
- A lab that says it needs an AI app on the learner's computer may ask for it.
  `local-network` only counts for a plain address.
- A lab that speaks the lab protocol is told the page's theme and language,
  and what it reports is shown but never counted or recorded. The block sends
  `iframe-loader-lab-ready` and `iframe-loader-lab-outcome`, and
  `requestEvidence()` asks the lab what the learner did.

Without a `manifest` nothing changes, and none of this code loads.

## Develop / Demo

Running `npm start` will start a local development server and open your default browser to display it. It will start watching _.js and lib/_.js files for changes automatically for your demo.

```bash
$ npm start
```

## Contributing

1. Fork it! `git clone https://github.com/haxtheweb/webcomponents.git`
2. Create your feature branch: `git checkout -b my-new-feature`
3. Commit your changes: `git commit -m 'Add some feature'`
4. Push to the branch: `git push origin my-new-feature`
5. Submit a pull request :D

Loader

## License

[Apache-2.0 License](http://opensource.org/licenses/Apache-2.0)
