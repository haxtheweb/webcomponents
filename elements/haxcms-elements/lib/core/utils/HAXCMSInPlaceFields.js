/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
/**
 * In-place fields: the fixed list of values a theme or element may let a
 * logged-in person change where the value is drawn, and the one
 * single-field save each of them uses.
 *
 * An address names one value:
 *   site:<field>            the site's own value, e.g. site:title
 *   page:<field>:<page id>  one page's value, e.g. page:title:item-1
 *
 * Invariants:
 * - only an address whose scope and field are listed here can be edited
 *   or saved; anything else is refused before an event is fired
 * - each field maps to exactly one operation of a single-field endpoint
 *   (@site/updateSiteDetails for site:, @site/updateItem for page:), and
 *   the backends accept only their own fixed operation lists as well
 * - a page id is an id, not a selector or a path: letters, digits, "-" and
 *   "_" only
 * - a required field is never saved blank
 * - kinds: text is typed where it is drawn; icon and image are picked in
 *   the field's panel (an empty icon or image removes it)
 */

// scope -> field -> how it is edited and saved
const FIELDS = {
  site: {
    title: {
      operation: "setTitle",
      key: "title",
      kind: "text",
      required: true,
      label: "siteTitle",
    },
    description: {
      operation: "setDescription",
      key: "description",
      kind: "text",
      required: false,
      label: "siteDescription",
    },
    icon: {
      operation: "setIcon",
      key: "icon",
      kind: "icon",
      required: false,
      label: "siteIcon",
    },
    // the banner panel also offers its alt text, saved as site:imageAlt
    image: {
      operation: "setImage",
      key: "image",
      kind: "image",
      required: false,
      label: "banner",
      altField: "imageAlt",
    },
    imageAlt: {
      operation: "setImageAlt",
      key: "imageAlt",
      kind: "text",
      required: false,
      label: "bannerAlt",
    },
    // the site author (metadata.author): a resume's name and portrait; the
    // portrait's alt text is the author's name
    authorName: {
      operation: "setAuthorName",
      key: "authorName",
      kind: "text",
      required: false,
      label: "authorName",
      // the author settings, which a platform can turn off
      capability: "authorManifest",
    },
    authorImage: {
      operation: "setAuthorImage",
      key: "authorImage",
      kind: "image",
      required: false,
      label: "authorImage",
      capability: "authorManifest",
    },
    // the site's logo (the SEO settings' "Favicon"), sized into the site's
    // icons by the backends
    logo: {
      operation: "setLogo",
      key: "logo",
      kind: "image",
      required: false,
      label: "logo",
      capability: "seoManifest",
    },
    // a field kind is changed in its panel, with one simple-fields input
    license: {
      operation: "setLicense",
      key: "license",
      kind: "field",
      input: "select",
      options: "licenses",
      required: true,
      label: "license",
      capability: "authorManifest",
    },
    authorEmail: {
      operation: "setAuthorEmail",
      key: "authorEmail",
      kind: "field",
      input: "email",
      required: false,
      label: "authorEmail",
      capability: "authorManifest",
    },
    authorSocialLink: {
      operation: "setAuthorSocialLink",
      key: "authorSocialLink",
      kind: "field",
      input: "url",
      required: false,
      label: "authorSocialLink",
      capability: "authorManifest",
    },
    authorSocialLink2: {
      operation: "setAuthorSocialLink2",
      key: "authorSocialLink2",
      kind: "field",
      input: "url",
      required: false,
      label: "authorSocialLink2",
      capability: "authorManifest",
    },
  },
  page: {
    title: {
      operation: "setTitle",
      key: "title",
      kind: "text",
      required: true,
      label: "pageTitle",
    },
    description: {
      operation: "setDescription",
      key: "description",
      kind: "text",
      required: false,
      label: "pageDescription",
    },
    icon: {
      operation: "setIcon",
      key: "icon",
      kind: "icon",
      required: false,
      label: "pageIcon",
    },
    // metadata.tags, a comma separated list, through updateItem setTags
    tags: {
      operation: "setTags",
      key: "tags",
      kind: "field",
      input: "tags",
      required: false,
      label: "pageTags",
    },
    // metadata.image, through updateItem setImage (both backends)
    image: {
      operation: "setImage",
      key: "image",
      kind: "image",
      required: false,
      label: "pageImage",
    },
  },
};

// English defaults for the field names; elements translate through this.t
export const IN_PLACE_FIELD_LABELS = {
  siteTitle: "Site title",
  siteDescription: "Site description",
  pageTitle: "Page title",
  pageDescription: "Page description",
  siteIcon: "Site icon",
  pageIcon: "Page icon",
  pageImage: "Page image",
  banner: "Banner",
  bannerAlt: "Banner alt text",
  authorName: "Author name",
  authorImage: "Author image",
  logo: "Logo",
  license: "License",
  authorEmail: "Author email",
  authorSocialLink: "Social link",
  authorSocialLink2: "Second social link",
  pageTags: "Page tags",
};

// every operation @site/updateSiteDetails accepts (the backends hold the
// same list); the editor sends no other site operation
export const SITE_DETAIL_OPERATIONS = [
  "setTitle",
  "setDescription",
  "setIcon",
  "setImage",
  "setImageAlt",
  "setAuthorName",
  "setAuthorImage",
  "setLogo",
  "setLicense",
  "setAuthorEmail",
  "setAuthorSocialLink",
  "setAuthorSocialLink2",
];

const SCOPE_EVENT = {
  site: "haxcms-save-site-details",
  page: "haxcms-save-node-details",
};

const PAGE_ID = /^[A-Za-z0-9_-]{1,128}$/;

/**
 * Parse and check an address against the list.
 * @param {String} address
 * @returns {Object|null} { address, scope, field, id, operation, key, kind,
 *                          required, label } or null when not allowed
 */
export function inPlaceField(address) {
  if (typeof address !== "string") {
    return null;
  }
  const parts = address.split(":");
  const scope = parts[0];
  const field = parts[1];
  if (!Object.prototype.hasOwnProperty.call(FIELDS, scope)) {
    return null;
  }
  const fields = FIELDS[scope];
  if (!Object.prototype.hasOwnProperty.call(fields, field)) {
    return null;
  }
  let id = null;
  if (scope === "site") {
    if (parts.length !== 2) {
      return null;
    }
  } else {
    if (parts.length !== 3 || !PAGE_ID.test(parts[2])) {
      return null;
    }
    id = parts[2];
  }
  return Object.assign(
    { address: address, scope: scope, field: field, id: id },
    fields[field],
  );
}

/** The operations a scope may send, for the editor to check saves against. */
export function inPlaceOperations(scope) {
  const fields = FIELDS[scope] || {};
  return Object.keys(fields).map((f) => fields[f].operation);
}

/**
 * Fire the single-field save for an allowed address. `respond(ok)` is
 * called by the editor when the save finishes (true) or fails (false).
 * @returns {Boolean} whether a save was sent
 */
export function inPlaceSave(address, value, respond) {
  const field = inPlaceField(address);
  if (!field) {
    return false;
  }
  const text = typeof value === "string" ? value : "";
  if (field.required && text.trim() === "") {
    return false;
  }
  const detail = { operation: field.operation, address: address };
  detail[field.key] = text;
  if (field.scope === "page") {
    detail.id = field.id;
    detail.idOrSlug = field.id;
  }
  if (typeof respond === "function") {
    detail.respond = respond;
  }
  globalThis.dispatchEvent(
    new CustomEvent(SCOPE_EVENT[field.scope], {
      bubbles: true,
      composed: true,
      cancelable: true,
      detail: detail,
    }),
  );
  return true;
}
