/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */

/** Display modes a site-view can use, as stored in its `renderer` */
export const RENDERER_OPTIONS = [
  { value: "collection", text: "Collection" },
  { value: "table", text: "Table" },
  { value: "grid", text: "Grid" },
  { value: "carousel", text: "Carousel" },
  { value: "image-gallery", text: "Image Gallery" },
  { value: "media-playlist", text: "Media Playlist" },
  { value: "list", text: "List" },
  { value: "content", text: "Content" },
  { value: "accordion", text: "Accordion" },
  { value: "tabs", text: "Tabs" },
  { value: "timeline", text: "Timeline" },
  { value: "chart", text: "Chart" },
  { value: "tree", text: "Tree" },
];

/**
 * site-view's HAX settings, on their own so the editor can list the block
 * without loading site-view and every element it can draw results with.
 */
export const siteViewHaxProperties = () => ({
  canScale: false,
  canEditSource: false,
  gizmo: {
    title: "Site View",
    description:
      "A dynamic block that queries and displays site data based on criteria",
    icon: "hax:admin-views",
    color: "grey",
    tags: ["Site", "views", "data", "display", "filter", "view"],
    handles: [],
    meta: {
      author: "HAXTheWeb core team",
      owner: "The Pennsylvania State University",
    },
  },
  settings: {
    configure: [
      {
        property: "src",
        title: "View URL",
        description:
          "Query parameters for the view data feed. You can obtain this from the Views dashboard.",
        inputMethod: "textfield",
        required: true,
      },
      {
        property: "renderer",
        title: "Display mode",
        description: "How the view results should be rendered",
        inputMethod: "select",
        options: RENDERER_OPTIONS.reduce((acc, opt) => {
          acc[opt.value] = opt.text;
          return acc;
        }, {}),
      },
      {
        property: "entity",
        title: "Entity type",
        description: "Entity type used for parsing the response",
        inputMethod: "select",
        options: {
          "": "Default (items)",
          item: "Item",
          page: "Page",
          file: "File",
          tag: "Tag",
          block: "Block",
          view: "View",
          theme: "Theme",
          region: "Region",
          customElement: "Custom Element",
        },
      },
    ],
    developer: [
      {
        property: "breakSiteView",
        title: "Break site view",
        description:
          "Convert to static content for direct editing; stops auto-updating from source.",
        inputMethod: "boolean",
      },
    ],
  },
  saveOptions: {
    unsetAttributes: ["edit-mode", "loading", "error", "results"],
  },
  demoSchema: [
    {
      tag: "site-view",
      properties: {
        src: "?display=list&displayOf=title&parent=__ACTIVE__",
        renderer: "collection",
      },
      content: "",
    },
  ],
});
