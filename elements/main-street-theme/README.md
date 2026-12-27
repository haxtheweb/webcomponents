# main-street-theme

Main Street: a HAXcms theme for a shop people walk into. A painted sign, a striped awning, and an open or closed sign on the door.

The hours, phone, directions and order link come from one `business-details` block (`@haxtheweb/business-details`) in the site's footer region:

- the door sign says whether it is open now, and until when;
- the sign has the phone number and the order button;
- on a phone, Call, Directions and Order stay at the bottom of the screen.

With no `business-details` on the page, those parts are left out.

The paint, the awning, buttons and links follow the site's palette (Salmon Season until one is picked). The theme takes any design system.

## Commands

- `yarn start` - development server
- `yarn run build` - format, analyze and extract docs
- `yarn test` - run tests
