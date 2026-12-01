# &lt;storefront-theme&gt;

Storefront
> A HAXcms theme for small business sites: the phone number and the order button are always in reach, the pages are one tap away, and the address and hours sit in the footer of every page. On a phone a bar along the bottom of the screen keeps Call, Directions and Order one tap away.

Everything business specific comes from the business profile (`@haxtheweb/business-profile`). The brand mark is the site's own icon (Appearance > Branding), so one theme serves a pizza shop, a bakery or a barber. The Order and Call buttons take the palette's second color; everything else keeps the DDD defaults.

The demo (`demo/`) is a sample pizza shop (fictional) with the pages a small business Kit starts with: Home, Menu, About, Visit and a Business details page hidden from the menu. Its `site.json` keeps the palette fixed (`metadata.platform.features.palette: false`).

## Usage

```js
import '@haxtheweb/storefront-theme/storefront-theme.js';
```

Pick "Storefront" as the site theme, then add a page with a `business-profile` block and mark it with `metadata.businessProfile: true` (or give it the slug `business-details`).

# Credits

A brighter future dreamed and developed by the Penn State [HAXTheWeb](https://hax.psu.edu/) initiative.
