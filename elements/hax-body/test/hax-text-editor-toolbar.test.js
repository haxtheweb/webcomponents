import { expect, fixture, html, waitUntil } from "@open-wc/testing";
import { HAXStore } from "../lib/hax-store.js";
import { HaxTextEditorToolbar } from "../lib/hax-text-editor-toolbar.js";
import {
  TOOLBAR_TOOL_GROUPS,
  toolbarToolGetter,
} from "../lib/hax-toolbar-tools.js";

const supportedFeatures = [
  "addPage",
  "saveAndEdit",
  "deletePage",
  "styleGuide",
  "outlineDesigner",
  "insights",
  "siteManifest",
  "themeManifest",
  "authorManifest",
  "seoManifest",
  "addBlock",
  "contentMap",
  "viewSource",
  "uploadMedia",
  "onlineMedia",
  "pageBreak",
  "pageTemplates",
  "blockTemplates",
  "popularGizmos",
  "recentGizmos",
  "community",
];

const makePlatformConfig = (allowedBlocks = []) => ({
  __supportedFeatures: new Set(supportedFeatures),
  features: {},
  allowedBlocks: new Set(allowedBlocks),
});

const makeInlineGizmoButton = (tag, title) => ({
  type: "hax-text-editor-button",
  element: {
    gizmo: {
      tag,
      title,
      meta: {
        inlineOnly: true,
      },
    },
    settings: {
      inline: [],
    },
  },
});

describe("hax-text-editor-toolbar inline block filtering", () => {
  let toolbar;
  let originalPlatformConfig;
  let originalInlineGizmos;
  let originalDefaultConfig;

  beforeEach(() => {
    originalPlatformConfig = HAXStore.platformConfig;
    HAXStore.platformConfig = makePlatformConfig([]);
    if (!globalThis.HaxTextEditorToolbarConfig) {
      globalThis.HaxTextEditorToolbarConfig = {};
    }
    originalInlineGizmos = {
      ...(globalThis.HaxTextEditorToolbarConfig.inlineGizmos || {}),
    };
    originalDefaultConfig = globalThis.HaxTextEditorToolbarConfig.default;
    toolbar = new HaxTextEditorToolbar();
  });

  afterEach(() => {
    HAXStore.platformConfig = originalPlatformConfig;
    globalThis.HaxTextEditorToolbarConfig.inlineGizmos = originalInlineGizmos;
    if (typeof originalDefaultConfig === "undefined") {
      delete globalThis.HaxTextEditorToolbarConfig.default;
    } else {
      globalThis.HaxTextEditorToolbarConfig.default = originalDefaultConfig;
    }
  });

  it("filters disabled inline blocks while preserving allowed ones", () => {
    HAXStore.platformConfig = makePlatformConfig(["lrn-math"]);
    globalThis.HaxTextEditorToolbarConfig.inlineGizmos = {
      "moar-sarcasm": makeInlineGizmoButton("moar-sarcasm", "Sarcasm"),
      "lrn-math": makeInlineGizmoButton("lrn-math", "Math"),
    };

    toolbar.__updated = false;
    const config = toolbar.updateToolbarElements();
    const insertGroup = config.find(
      (item) => item && item.subtype === "hax-insert-button-group",
    );
    const insertTags = insertGroup.buttons.map(
      (button) => button.element.gizmo.tag,
    );

    expect(insertTags).to.deep.equal(["lrn-math"]);
  });

  it("retains inline blocks that are explicitly allowed", () => {
    HAXStore.platformConfig = makePlatformConfig(["moar-sarcasm", "lrn-math"]);
    globalThis.HaxTextEditorToolbarConfig.inlineGizmos = {
      "moar-sarcasm": makeInlineGizmoButton("moar-sarcasm", "Sarcasm"),
      "lrn-math": makeInlineGizmoButton("lrn-math", "Math"),
    };

    toolbar.__updated = false;
    const config = toolbar.updateToolbarElements();
    const insertGroup = config.find(
      (item) => item && item.subtype === "hax-insert-button-group",
    );
    const insertTags = insertGroup.buttons.map(
      (button) => button.element.gizmo.tag,
    );

    expect(insertTags).to.deep.equal(["moar-sarcasm", "lrn-math"]);
  });
});

describe("hax-text-editor-toolbar compact bar", () => {
  let toolbar;
  let originalPlatformConfig;
  let originalInlineGizmos;

  const findSubtype = (items, subtype) =>
    (items || []).find((item) => item && item.subtype === subtype);

  beforeEach(() => {
    originalPlatformConfig = HAXStore.platformConfig;
    if (!globalThis.HaxTextEditorToolbarConfig) {
      globalThis.HaxTextEditorToolbarConfig = {};
    }
    originalInlineGizmos = {
      ...(globalThis.HaxTextEditorToolbarConfig.inlineGizmos || {}),
    };
    toolbar = new HaxTextEditorToolbar();
    toolbar.barSize = "compact";
  });

  afterEach(() => {
    HAXStore.platformConfig = originalPlatformConfig;
    globalThis.HaxTextEditorToolbarConfig.inlineGizmos = originalInlineGizmos;
  });

  it("keeps only insert-at-cursor tools and the bubble (format, lists and alignment are in the block bar)", () => {
    HAXStore.platformConfig = makePlatformConfig([]);
    globalThis.HaxTextEditorToolbarConfig.inlineGizmos = {};
    toolbar.__updated = false;
    const config = toolbar.updateToolbarElements();
    expect(findSubtype(config, "hax-symbol-insert-button-group")).to.exist;
    expect(findSubtype(config, "list-indent-button-group")).to.not.exist;
    expect(findSubtype(config, "basic-formatting-group")).to.not.exist;
    expect(findSubtype(config, "advanced-inline-button-group")).to.not.exist;
  });

  it("only accepts web, mail, phone and site links", () => {
    expect(toolbar._safeHref("haxtheweb.org/meme")).to.equal(
      "https://haxtheweb.org/meme",
    );
    expect(toolbar._safeHref("https://haxtheweb.org")).to.equal(
      "https://haxtheweb.org",
    );
    expect(toolbar._safeHref("mailto:a@b.co")).to.equal("mailto:a@b.co");
    expect(toolbar._safeHref("/about")).to.equal("/about");
    expect(toolbar._safeHref("#top")).to.equal("#top");
    expect(toolbar._safeHref("javascript:alert(1)")).to.equal("");
    expect(toolbar._safeHref("data:text/html,x")).to.equal("");
    expect(toolbar._safeHref("")).to.equal("");
  });

  it("moves inline formatting into the selection bubble", () => {
    HAXStore.platformConfig = makePlatformConfig([]);
    globalThis.HaxTextEditorToolbarConfig.inlineGizmos = {};
    toolbar.__updated = false;
    const config = toolbar.updateToolbarElements();
    const bubble = findSubtype(config, "hax-selection-bubble");
    expect(bubble).to.exist;
    const commands = bubble.buttons
      .filter((button) => button.command)
      .map((button) => button.command);
    expect(commands).to.include("bold");
    expect(commands).to.include("italic");
    expect(
      bubble.buttons.some(
        (button) => button.className === "hax-selection-link",
      ),
    ).to.equal(true);
    const more = findSubtype(bubble.buttons, "hax-selection-more");
    expect(more).to.exist;
    expect(more.buttons.length).to.be.greaterThan(0);
  });

  it("puts inline blocks that wrap a selection in More formats and keeps cursor inserts in the bar", () => {
    HAXStore.platformConfig = makePlatformConfig(["moar-sarcasm", "lrn-math"]);
    const atCursor = makeInlineGizmoButton("lrn-math", "Math");
    atCursor.element.gizmo.meta.selectionRequired = false;
    globalThis.HaxTextEditorToolbarConfig.inlineGizmos = {
      "moar-sarcasm": makeInlineGizmoButton("moar-sarcasm", "Sarcasm"),
      "lrn-math": atCursor,
    };
    toolbar.__updated = false;
    const config = toolbar.updateToolbarElements();
    const insertGroup = findSubtype(config, "hax-insert-button-group");
    expect(
      insertGroup.buttons.map((button) => button.element.gizmo.tag),
    ).to.deep.equal(["lrn-math"]);
    const more = findSubtype(
      findSubtype(config, "hax-selection-bubble").buttons,
      "hax-selection-more",
    );
    const moreTags = more.buttons
      .filter((button) => button.element)
      .map((button) => button.element.gizmo.tag);
    expect(moreTags).to.deep.equal(["moar-sarcasm"]);
  });

  it("uses today's full toolbar when all tools are shown", () => {
    HAXStore.platformConfig = makePlatformConfig([]);
    globalThis.HaxTextEditorToolbarConfig.inlineGizmos = {};
    toolbar.barSize = "full";
    toolbar.__updated = false;
    const config = toolbar.updateToolbarElements();
    expect(findSubtype(config, "hax-selection-bubble")).to.not.exist;
    expect(findSubtype(config, "basic-formatting-group")).to.exist;
  });
});

// haxtheweb/issues#3558
describe("hax-text-editor-toolbar links in the bubble", () => {
  let wrap;
  let block;
  let toolbar;
  let originalActiveNode;
  let originalTray;

  const form = () => toolbar.querySelector(".hax-link-form");
  const card = () => toolbar.querySelector(".hax-link-card");
  const checkbox = () => form().querySelector("simple-fields-field");
  const link = (id) => block.querySelector(`#${id}`);
  const select = (node, collapse = false) => {
    const range = document.createRange();
    range.selectNodeContents(node);
    if (collapse) range.collapse(true);
    const sel = globalThis.getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
    toolbar.range = range;
  };
  const openForm = async (existing) => {
    toolbar._startLinkEdit(existing);
    await waitUntil(
      () =>
        checkbox() &&
        checkbox().shadowRoot &&
        checkbox().shadowRoot.querySelector("input"),
      "the checkbox renders",
    );
    await checkbox().updateComplete;
  };
  const check = async (value) => {
    checkbox().value = value;
    await waitUntil(
      () => toolbar.__linkEdit.newWindow === value,
      "the form hears the checkbox",
    );
  };
  const submit = (href) => {
    if (href) {
      const input = form().querySelector("input");
      input.value = href;
      input.dispatchEvent(new Event("input"));
    }
    form().requestSubmit();
  };

  beforeEach(async () => {
    originalActiveNode = HAXStore.activeNode;
    originalTray = HAXStore.haxTray;
    wrap = await fixture(
      html`<div>
        <p contenteditable="true">
          <a id="plain" href="https://a.example">plain</a>
          <a id="blank" href="https://b.example" target="_blank">blank</a>
          <a id="top" href="https://c.example" target="_top">top</a>
          <span id="words">words</span>
        </p>
      </div>`,
    );
    block = wrap.querySelector("p");
    toolbar = new HaxTextEditorToolbar();
    toolbar.barSize = "compact";
    wrap.appendChild(toolbar);
    await toolbar.updateComplete;
    if (!toolbar.selectionBubble) {
      const bubble = document.createElement("div");
      bubble.className = "hax-selection-bubble";
      toolbar.appendChild(bubble);
    }
    toolbar.target = block;
  });

  afterEach(() => {
    toolbar._endLinkEdit(false);
    HAXStore.haxTray = originalTray;
    HAXStore.activeNode = originalActiveNode;
  });

  it("starts unchecked for a new link, and leaves it in the same window", async () => {
    select(link("words"));
    await openForm();
    expect(checkbox().label).to.equal("Open in new window");
    expect(checkbox().value).to.equal(false);
    submit("https://new.example");
    const made = block.querySelector('a[href="https://new.example"]');
    expect(made).to.exist;
    expect(made.hasAttribute("target")).to.equal(false);
  });

  it("opens a new link in a new window when checked", async () => {
    select(link("words"));
    await openForm();
    await check(true);
    submit("https://new.example");
    expect(
      block
        .querySelector('a[href="https://new.example"]')
        .getAttribute("target"),
    ).to.equal("_blank");
  });

  it("sets the target on a link made without execCommand (WebKit)", async () => {
    const original = document.execCommand;
    document.execCommand = () => false;
    try {
      select(link("words"));
      await openForm();
      await check(true);
      submit("https://new.example");
    } finally {
      document.execCommand = original;
    }
    expect(
      block
        .querySelector('a[href="https://new.example"]')
        .getAttribute("target"),
    ).to.equal("_blank");
  });

  it("shows an existing link's state and removes the target when unchecked", async () => {
    select(link("blank"));
    await openForm(link("blank"));
    expect(checkbox().value).to.equal(true);
    await check(false);
    submit();
    expect(link("blank").hasAttribute("target")).to.equal(false);
  });

  it("keeps another target when only the address changes", async () => {
    select(link("top"));
    await openForm(link("top"));
    expect(checkbox().value).to.equal(false);
    submit("https://changed.example");
    expect(link("top").getAttribute("href")).to.equal(
      "https://changed.example",
    );
    expect(link("top").getAttribute("target")).to.equal("_top");
  });

  it("changes nothing on Escape", async () => {
    select(link("plain"));
    await openForm(link("plain"));
    await check(true);
    form().dispatchEvent(
      new KeyboardEvent("keydown", { key: "Escape", cancelable: true }),
    );
    expect(form()).to.not.exist;
    expect(link("plain").hasAttribute("target")).to.equal(false);
  });

  it("passes accessibility checks", async () => {
    select(link("plain"));
    await openForm(link("plain"));
    await expect(form()).to.be.accessible();
  });

  it("marks a link that opens in a new window on its card", () => {
    toolbar._showLinkCard(toolbar.selectionBubble, link("plain"));
    expect(card().querySelector(".hax-link-new-window")).to.not.exist;
    // changed from the side panel while the card is up
    link("plain").setAttribute("target", "_blank");
    toolbar._showLinkCard(toolbar.selectionBubble, link("plain"));
    expect(
      card().querySelector(".hax-link-new-window").getAttribute("aria-label"),
    ).to.equal("Opens in new window");
  });

  it("Link options selects the link and opens its settings", () => {
    const tray = { trayDetail: "content-map", collapsed: true, focused: 0 };
    tray.focusTrayDetail = () => tray.focused++;
    HAXStore.haxTray = tray;
    toolbar._showLinkCard(toolbar.selectionBubble, link("plain"));
    const button = [...card().querySelectorAll("button")].find(
      (b) => b.textContent.trim() === "Link options",
    );
    button.click();
    expect(HAXStore.activeNode).to.equal(link("plain"));
    expect(tray.trayDetail).to.equal("content-edit");
    expect(tray.collapsed).to.equal(false);
    expect(tray.focused).to.equal(1);
  });

  it("keeps the toolbar's highlight element out of the link and the page", async () => {
    select(link("plain"));
    await openForm(link("plain"));
    toolbar._addHighlight();
    expect(wrap.querySelector("rich-text-editor-highlight")).to.not.exist;
    toolbar._endLinkEdit(false);
    toolbar._showLinkCard(toolbar.selectionBubble, link("plain"));
    toolbar._addHighlight();
    expect(wrap.querySelector("rich-text-editor-highlight")).to.not.exist;
    expect(link("plain").innerHTML).to.equal("plain");
  });
});

// Buttons a site hides: metadata.platform.hiddenButtons (haxtheweb/issues#3574)
describe("hax-text-editor-toolbar hidden buttons", () => {
  let platform;
  let inline;
  const ids = Object.values(TOOLBAR_TOOL_GROUPS).flat();

  beforeEach(() => {
    platform = HAXStore.platformConfig;
    inline = globalThis.HaxTextEditorToolbarConfig.inlineGizmos;
    globalThis.HaxTextEditorToolbarConfig.inlineGizmos = {};
  });
  afterEach(() => {
    HAXStore.platformConfig = platform;
    globalThis.HaxTextEditorToolbarConfig.inlineGizmos = inline;
  });

  const configOf = (hiddenButtons, barSize = "full", audience = "expert") => {
    HAXStore.platformConfig = {
      ...makePlatformConfig([]),
      audience,
      hiddenButtons,
    };
    const toolbar = new HaxTextEditorToolbar();
    toolbar.barSize = barSize;
    toolbar.__updated = false;
    return { toolbar, config: toolbar.updateToolbarElements() };
  };
  // every leaf button's label, whatever group it is in
  const labels = (items) =>
    items.flatMap((item) => (item.buttons ? labels(item.buttons) : item.label));

  it("every id has a button, and hiding one takes away that button only", () => {
    for (const barSize of ["full", "compact"]) {
      const all = labels(configOf([], barSize).config);
      ids
        .filter((id) => id !== "alignment")
        .forEach((id) => {
          const { toolbar, config } = configOf([id], barSize);
          const label = toolbar[toolbarToolGetter(id)].label;
          expect(all, id).to.include(label);
          const gone = all.filter((l) => !labels(config).includes(l));
          expect(gone, id).to.deep.equal(
            id === "link" && barSize === "full"
              ? [label, toolbar.unlinkButton.label]
              : [label],
          );
        });
    }
    expect(
      configOf(["alignment"]).config.some(
        (item) => item.type === "hax-text-editor-alignment-picker",
      ),
    ).to.equal(false);
  });

  it("an unknown id changes nothing", () => {
    expect(labels(configOf(["fromTheFuture"]).config)).to.deep.equal(
      labels(configOf([]).config),
    );
  });

  it("leaves no empty group, and keeps the bubble for Ctrl+K and link cards", () => {
    const full = configOf(ids).config;
    expect(full.map((item) => item.subtype || item.type)).to.deep.equal([
      "hax-text-editor-heading-picker",
      "list-indent-button-group",
    ]);
    const { toolbar, config } = configOf(ids, "compact");
    expect(config.map((item) => item.subtype)).to.deep.equal([
      "hax-selection-bubble",
    ]);
    expect(labels(config)).to.deep.equal([]);
    expect(toolbar.__bubbleEmpty).to.equal(true);
    configOf([], "compact");
  });

  it("applies to the novice toolbar", () => {
    const all = labels(configOf([], "full", "novice").config);
    const some = labels(configOf(["link", "bold"], "full", "novice").config);
    expect(all.filter((l) => !some.includes(l))).to.deep.equal([
      "Bold",
      "Link",
      "Remove Link",
    ]);
  });

  // the page title is the h1, and Reports counts another one as an error
  it("the novice toolbar has Heading 2 and 3, unless Blocks turns them off", () => {
    const { toolbar, config } = configOf([], "full", "novice");
    const headings = (items) =>
      items.flatMap((item) =>
        item.buttons
          ? headings(item.buttons)
          : /^h[1-6]$/.test(item.commandVal || "")
            ? [[item.commandVal, item.icon, item.label]]
            : [],
      );
    expect(headings(config)).to.deep.equal([
      ["h2", "hax:h2", "Heading 2"],
      ["h3", "hax:h3", "Heading 3"],
    ]);
    toolbar._platformAllowsTag = (tag) => tag !== "h3";
    toolbar.__updated = false;
    expect(headings(toolbar.updateToolbarElements())).to.deep.equal([
      ["h2", "hax:h2", "Heading 2"],
    ]);
  });

  it("rebuilds the buttons in place when the setting is saved", async () => {
    HAXStore.platformConfig = {
      ...makePlatformConfig([]),
      audience: "expert",
      hiddenButtons: [],
    };
    const toolbar = await fixture(
      html`<hax-text-editor-toolbar></hax-text-editor-toolbar>`,
    );
    const bold = () => toolbar.querySelector('[command="bold"]');
    await waitUntil(bold, "bold is drawn");
    HAXStore.platformConfig = {
      ...HAXStore.platformConfig,
      hiddenButtons: ["bold"],
    };
    globalThis.dispatchEvent(new CustomEvent("hax-platform-config-changed"));
    await waitUntil(() => !bold(), "bold is gone");
    expect(toolbar.querySelector('[command="italic"]')).to.not.equal(null);
  });
});
