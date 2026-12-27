# business-details

Blocks for a small business site: when it is open, where it is, how to reach it and what things cost.

| Block                           | What it does                                                                                                                                                                                    |
| ------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `business-details`              | Hours, address, phone, email and an order link. Put one in the site's footer region and it is on every page.                                                                                    |
| `business-hours`                | Whether it is open now, and the week. `now-only` leaves the week out.                                                                                                                           |
| `business-location`             | Address, directions and a map. The map waits for the visitor's consent. `no-map` leaves it out.                                                                                                 |
| `business-reviews`              | Reviews side by side (`person-testimonial` in each), and a link to all of them. Writes no review data for search engines: Google shows no stars for a business that marks up reviews of itself. |
| `price-list`, `price-list-item` | A menu or a list of services with prices.                                                                                                                                                       |

`business-hours`, `business-location` and `main-street-theme` show the details of the `business-details` block on the page, so a change is made in one place. The block also writes schema.org data to the page for search engines.

```html
<business-details
  name="Bella Notte"
  kind="Restaurant"
  phone="(555) 010-0142"
  street="12 Main Street"
  city="Bellefonte"
  region="PA"
  postal-code="16823"
  hours="Mon-Thu 11am-9pm; Fri-Sat 11am-11pm; Sun closed"
  time-zone="America/New_York"
></business-details>
```

## Hours

Write them the way you would on the door: days, then times, with a semicolon or a new line between entries.

- `Mon-Fri 9-5; Sat 10am-2pm`
- `Daily 11am-midnight`
- `Tue-Sun 11:30am-2pm, 5pm-10pm` for two openings in a day
- `Mon-Sun 09:00-17:30` on a 24 hour clock

Day names work in English and in the page's language. An entry that can't be read shows as it was written, and is left out of open or closed.

## Commands

- `yarn start` - development server
- `yarn run build` - format, analyze and extract docs
- `yarn test` - run tests
