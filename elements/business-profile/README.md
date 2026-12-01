# &lt;business-profile&gt;

Business details for small business HAX sites
> The facts about a business kept in one place: name, phone, email, address, hours, online ordering links, review link and menu file. The storefront theme and the business blocks read them, so a change on the Business details page shows on every page.

The package holds three blocks:

- `business-profile`: the facts. Shown as a summary card on the page that holds it, and written into the page head as schema.org `Restaurant` data for search engines. Edited through its HAX settings (hours and ordering links are lists).
- `business-hours`: the week's hours with whether the business is open right now, in the business's own time zone. `compact` shows only the open / closed line.
- `business-location`: the address with Get directions and Call links, and a Google map that waits for the visitor's consent (`HaxConsentController`, service `google-maps`) before anything is requested from Google. `show-map` turns the map on.

## Where the profile lives

Until regions can hold data (https://github.com/haxtheweb/issues/issues/3408), the profile is a `business-profile` block on a page of the site, usually hidden from the menu. The blocks and the storefront theme look for it on the page whose `metadata.businessProfile` is `true`, then on the page with the slug `business-details`. A `business-profile` on the page being edited takes over right away.

## Usage

```js
import '@haxtheweb/business-profile/business-profile.js';
import '@haxtheweb/business-profile/lib/business-hours.js';
import '@haxtheweb/business-profile/lib/business-location.js';
```

```html
<business-profile
  name="Pizzeria Bella"
  phone="(555) 123-4567"
  street="100 Example Street"
  locality="Springfield"
  region="PA"
  postal-code="16801"
  time-zone="America/New_York"
  hours='[{"day":"tuesday","open":"11:00","close":"21:00"}]'
  order-links='[{"label":"Order on DoorDash","url":"https://www.doordash.com/"}]'
></business-profile>
<business-hours heading="Hours"></business-hours>
<business-location heading="Find us" show-map></business-location>
```

Hours use 24 hour times; a day with no times is closed. Only `http(s)`, `tel:`, `mailto:` and site-relative links from the profile are drawn.

# Credits

A brighter future dreamed and developed by the Penn State [HAXTheWeb](https://hax.psu.edu/) initiative.
