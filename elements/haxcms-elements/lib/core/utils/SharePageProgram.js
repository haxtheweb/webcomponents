/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
/**
 * Share Page Program for Merlin
 * Returns the ways to share the page that is open: copy its link, and share
 * it to Google Classroom when people outside this HAXcms can reach it.
 */
import { store } from "@haxtheweb/haxcms-elements/lib/core/haxcms-site-store.js";
import { toJS } from "mobx";
import { sanitizeURLValue } from "@haxtheweb/utils/lib/url.js";
import { isPrivateSite } from "./HAXCMSWebMCP.js";

// English defaults for the labels this program shows; translations come from
// the context element's this.t (haxcms-site-editor-ui, haxcms namespace)
const SHARE_PAGE_T = {
  noActivePageFound: "No active page found",
  currentPageLowercase: "current page",
  copyLinkToPage: "Copy link to {title}",
  shareToClassroom: "Share {title} to Google Classroom",
};
const _t = (context, key) =>
  context && context.t && context.t[key] ? context.t[key] : SHARE_PAGE_T[key];

const LOCAL_HOST =
  /^(localhost|.*\.(localhost|local|test|internal|ddev\.site)|\[.*\]|(127|10|192\.168|169\.254|172\.(1[6-9]|2\d|3[01]))\..*)$/i;

/**
 * The page's address for people outside this HAXcms, or "" when it has none:
 * on the domain the site is published to, or else where it is open now.
 * A private site, an unpublished page and an address only this computer or
 * network can reach have none.
 */
export function publicPageAddress(manifest, item, pageLink) {
  if (
    !item ||
    isPrivateSite(manifest) ||
    (item.metadata && [false, "false"].includes(item.metadata.published))
  ) {
    return "";
  }
  const site = (manifest && manifest.metadata && manifest.metadata.site) || {};
  let domain = String(site.domain || "").trim();
  if (domain && !/^[a-z]+:\/\//i.test(domain)) {
    domain = `https://${domain}`;
  }
  try {
    const url = domain
      ? new URL(item.slug || "", domain.replace(/\/*$/, "/"))
      : new URL(pageLink);
    return url.protocol === "https:" && !LOCAL_HOST.test(url.hostname)
      ? url.href
      : "";
  } catch {
    return "";
  }
}

/**
 * Google's own address for sharing a link to a class. It is a plain link:
 * nothing is loaded from Google until someone follows it
 * (haxtheweb/issues#3347).
 */
export function classroomShareLink(address) {
  return `https://classroom.google.com/share?url=${encodeURIComponent(address)}`;
}

// what the result runs; Google Classroom asks which class, and what to make
const classroom = {
  open: (address) =>
    globalThis.open(
      sanitizeURLValue(classroomShareLink(address), ""),
      "_blank",
      "noopener,noreferrer",
    ),
};

export const createSharePageProgram = (context) => {
  return async (input, _values) => {
    const results = [];
    const activeItem = toJS(store.activeItem);

    if (!activeItem || !activeItem.id) {
      return [
        {
          title: _t(context, "noActivePageFound"),
          icon: "icons:warning",
          tags: ["error"],
          value: { disabled: true },
          eventName: "disabled",
          path: "CMS/action/share/page/error",
        },
      ];
    }

    const shareLink = context.getCurrentPageShareLink(activeItem);
    const pageTitle = activeItem.title || _t(context, "currentPageLowercase");
    const normalizedInput =
      input && input.trim() !== "" ? input.toLowerCase().trim() : "";

    if (
      normalizedInput === "" ||
      pageTitle.toLowerCase().includes(normalizedInput) ||
      shareLink.toLowerCase().includes(normalizedInput) ||
      "share link copy url current page".includes(normalizedInput)
    ) {
      results.push({
        title: _t(context, "copyLinkToPage").replace(
          "{title}",
          () => pageTitle,
        ),
        icon: "editor:insert-link",
        tags: ["CMS", "share", "link", "copy", "url", "page"],
        more: shareLink,
        value: {
          target: context,
          method: "copyCurrentPageShareLink",
          args: [shareLink, pageTitle],
        },
        eventName: "super-daemon-element-method",
        path: "CMS/action/share/page/current",
        context: ["CMS", "HAX"],
      });
    }

    const address = publicPageAddress(
      toJS(store.manifest),
      activeItem,
      shareLink,
    );
    if (
      address &&
      (normalizedInput === "" ||
        pageTitle.toLowerCase().includes(normalizedInput) ||
        "share to google classroom class assignment".includes(normalizedInput))
    ) {
      results.push({
        title: _t(context, "shareToClassroom").replace(
          "{title}",
          () => pageTitle,
        ),
        icon: "social:school",
        tags: ["CMS", "share", "link", "google", "classroom", "class"],
        more: address,
        value: { target: classroom, method: "open", args: [address] },
        eventName: "super-daemon-element-method",
        path: "CMS/action/share/page/classroom",
        context: ["CMS", "HAX"],
      });
    }

    return results;
  };
};
