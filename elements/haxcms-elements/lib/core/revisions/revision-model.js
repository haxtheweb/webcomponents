/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 *
 * Page history (revisions) model: what a revision did, who made it and how
 * two versions differ. Pure functions, no DOM except HTML-to-text, so the
 * screens and tests share one source of truth.
 *
 * Commit subjects carry an op-code prefix (haxtheweb/issues#3191):
 *   [<actor>:<operationId>[:<txn>]] <summary>
 *   actor  H human | A agent | S system; X when there is no prefix
 * Backends that already parse it send actor / op / txn / summary on each
 * revision; older backends send only `message`, so the same parse runs here.
 * History from before op codes has no prefix; its HAX-written messages are
 * still recognised by their wording, so old revisions get a label too.
 */
/** same pattern the backends use (haxcms-nodejs commitContext.js) */
const PREFIX_PATTERN =
  /^\[([HAS]):([A-Za-z][A-Za-z0-9]{0,47})(?::([a-z0-9]{4}))?\] (.*)$/;

/**
 * HAX commit messages from before op codes, mapped to the op that writes
 * them now. First match wins.
 */
const LEGACY_MESSAGES = [
  [/^Committed changes$/i, "updateContentByIdOrSlug"],
  [/^Page details updated/i, "updateItem"],
  [
    /^(Page (renamed|description changed|tags changed|icon changed|image changed|locked|unlocked|published|unpublished|hidden from the menu|shown in the menu|address changed|address setting changed|moved)|Related pages changed)\b/i,
    "updateItem",
  ],
  [/^Node operation:/i, "updateItem"],
  [/^Page added/i, "createItem"],
  [/^\d+ pages added/i, "createItem"],
  [/^Page deleted/i, "deleteItem"],
  [/^Outline updated in bulk/i, "updateSiteOutline"],
  [/^Bulk replace/i, "replaceContent"],
  [/^Bulk slug normalization/i, "normalizeSiteSlugs"],
  [/^Page revision restored/i, "restoreItemRevision"],
  [/^Page restored from trash/i, "restoreTrashItem"],
  [/^A new journey begins/i, "siteCreate"],
  [/^Managed files/i, "system"],
  [/^Style guide updated/i, "system"],
];

/**
 * Which filter chip a change belongs to. Anything else is "other".
 */
export const REVISION_FAMILIES = Object.freeze({
  updateContentByIdOrSlug: "content",
  replaceContent: "content",
  updateSiteOutline: "structure",
  normalizeSiteSlugs: "structure",
  deleteItem: "structure",
  updateItem: "details",
  createItem: "created",
  siteCreate: "created",
  createSite: "created",
  restoreItemRevision: "restore",
  // a page brought back from the Trash is a restore too
  restoreTrashItem: "restore",
});

/** i18n keys for each op; the screen supplies the words */
export const REVISION_LABEL_KEYS = Object.freeze({
  updateContentByIdOrSlug: "opContent",
  replaceContent: "opReplace",
  updateSiteOutline: "opOutline",
  normalizeSiteSlugs: "opSlugs",
  deleteItem: "opDeleted",
  updateItem: "opDetails",
  createItem: "opCreated",
  siteCreate: "opSiteCreated",
  createSite: "opSiteCreated",
  restoreItemRevision: "opRestore",
  restoreTrashItem: "opRestore",
  // a file renamed, edited or removed in Files rewrites the pages using it
  createFile: "opFile",
  updateFileByUuid: "opFile",
  deleteFileByUuid: "opFile",
  replaceFileContent: "opFile",
  direct: "opDirect",
  system: "opSystem",
  upgradeManagedFiles: "opSystem",
});

/** the order filter chips appear in */
export const REVISION_FILTERS = Object.freeze([
  "all",
  "content",
  "structure",
  "details",
  "restore",
]);

/**
 * Split a commit subject into actor, op, txn and summary.
 * @param {string} message
 */
export function parseCommitMessage(message) {
  const raw = String(message || "");
  const unquoted =
    raw.length > 1 &&
    raw.charAt(0) === "'" &&
    raw.charAt(raw.length - 1) === "'"
      ? raw.substring(1, raw.length - 1)
      : raw;
  const match = PREFIX_PATTERN.exec(unquoted);
  if (!match) {
    return {
      actor: "X",
      op: "",
      txn: "",
      summary: unquoted.replace(/\s+/g, " ").trim(),
    };
  }
  return {
    actor: match[1],
    op: match[2],
    txn: match[3] || "",
    summary: String(match[4] || "")
      .replace(/\s+/g, " ")
      .trim(),
  };
}

/** older backends wrote a page details change as its operation's name */
const LEGACY_NODE_OPERATION =
  /^Node operation: ([A-Za-z]+) on (.*?)(?: \([^)]*\))?$/;
const NODE_OPERATION_WORDS = {
  setTitle: "Page renamed",
  setDescription: "Page description changed",
  setTags: "Page tags changed",
  setIcon: "Page icon changed",
  setMedia: "Page image changed",
  setImage: "Page image changed",
  setRelatedItems: "Related pages changed",
  setLocked: "Page lock changed",
  setPublished: "Page publishing changed",
  setHideInMenu: "Page menu visibility changed",
  setSlug: "Page address changed",
  setOverridePathauto: "Page address setting changed",
  moveUp: "Page moved up",
  moveDown: "Page moved down",
  indent: "Page moved in a level",
  outdent: "Page moved out a level",
  setParent: "Page moved",
};

/**
 * "Node operation: setLocked on Syllabus (item-1)", as older backends
 * wrote it, in the words newer ones use ("Page lock changed: Syllabus").
 * Anything else comes back as it was.
 * @param {string} summary
 * @returns {string}
 */
export function readableSummary(summary) {
  const text = String(summary || "");
  const match = LEGACY_NODE_OPERATION.exec(text);
  if (!match) {
    return text;
  }
  const words = Object.prototype.hasOwnProperty.call(
    NODE_OPERATION_WORDS,
    match[1],
  )
    ? NODE_OPERATION_WORDS[match[1]]
    : "Page details updated";
  return `${words}: ${match[2]}`;
}

/** a page id as backends put it in a commit subject: "(item-…)" or a UUID */
const SUBJECT_ID =
  / ?\((item-[A-Za-z0-9_-]+|[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})\)/i;

/**
 * The page a commit subject names, as {id, title}: "Page deleted: The
 * Journal (item-9)" gives {id: "item-9", title: "The Journal"}. Empty
 * strings for what the subject does not say.
 * @param {string} summary the subject, ids still in it
 */
export function summarySubject(summary) {
  const text = String(summary || "");
  const idMatch = SUBJECT_ID.exec(text);
  const colon = text.indexOf(":");
  let title = colon > 0 ? text.substring(colon + 1) : "";
  title = title.replace(SUBJECT_ID, "").trim();
  return { id: idMatch ? idMatch[1] : "", title: title };
}

/**
 * A commit subject as people read it: no page ids ("(item-…)"), no commit
 * hashes ("… from 14c647e8ab4e") and a space after the label's colon
 * ("Page added:Rerun page" reads "Page added: Rerun page").
 * haxtheweb/issues#3542 B1. The raw message stays in Technical details.
 * @param {string} summary
 * @returns {string}
 */
export function displaySummary(summary) {
  return readableSummary(String(summary || "").replace(/\s+/g, " "))
    .replace(new RegExp(SUBJECT_ID.source, "gi"), "")
    .replace(/ from [0-9a-f]{7,40}(?=$|[\s:.,])/gi, "")
    .replace(/^([A-Za-z][A-Za-z ]{1,40}):(?=\S)/, "$1: ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Guess the op of a commit written before op codes, from its wording.
 * @param {string} summary
 * @returns {string} an op, or "" when the wording is not HAX's
 */
export function legacyOp(summary) {
  const text = String(summary || "").trim();
  for (let i = 0; i < LEGACY_MESSAGES.length; i++) {
    if (LEGACY_MESSAGES[i][0].test(text)) {
      return LEGACY_MESSAGES[i][1];
    }
  }
  return "";
}

/**
 * One revision as the screens use it. Takes the API row as-is and fills in
 * what the backend did not parse.
 * @param {Object} row from listItemRevisions
 * @returns {Object} the row plus actor, op, txn, summary, family, labelKey,
 *   inferred (op guessed from wording), external (not attributable to HAX)
 */
export function describeRevision(row) {
  const revision = Object.assign({}, row || {});
  const hasServerFields =
    typeof revision.actor === "string" && revision.actor !== "";
  const parsed = hasServerFields
    ? {
        actor: revision.actor,
        op: revision.op || "",
        txn: revision.txn || "",
        summary:
          typeof revision.summary === "string"
            ? revision.summary
            : parseCommitMessage(revision.message).summary,
      }
    : parseCommitMessage(revision.message);
  let op = parsed.op;
  let inferred = false;
  if (!op && parsed.actor === "X") {
    op = legacyOp(parsed.summary);
    inferred = op !== "";
  }
  revision.actor = parsed.actor;
  revision.op = op;
  revision.txn = parsed.txn;
  // the page the subject names: a save of several pages (a bulk outline
  // save) has one subject for all of them (haxtheweb/issues#3542 B2)
  const subject = summarySubject(readableSummary(parsed.summary));
  revision.subjectId = subject.id;
  revision.subjectTitle = subject.title;
  revision.summary = displaySummary(parsed.summary);
  revision.inferred = inferred;
  // no prefix and no HAX wording: made by hand, by another tool, or by an
  // agent writing files directly
  revision.external = parsed.actor === "X" && !inferred;
  revision.family = Object.prototype.hasOwnProperty.call(REVISION_FAMILIES, op)
    ? REVISION_FAMILIES[op]
    : "other";
  revision.labelKey = Object.prototype.hasOwnProperty.call(
    REVISION_LABEL_KEYS,
    op,
  )
    ? REVISION_LABEL_KEYS[op]
    : revision.external
      ? "opExternal"
      : "opOther";
  // outline changes the page file never saw (site.json only): moves,
  // renames, publish toggles. Backends send kind + changes on these rows.
  revision.changes = normalizeStructureChanges(revision.changes);
  revision.kind = revision.kind === "structure" ? "structure" : "content";
  revision.structureLabelKeys = structureLabelKeys(revision.changes);
  if (revision.kind === "structure") {
    revision.family = "structure";
    if (revision.structureLabelKeys.length) {
      revision.labelKey = revision.structureLabelKeys[0];
    }
  }
  revision.families = revisionFamilies(revision);
  return revision;
}

/** outline fields, in the order their labels are listed */
const STRUCTURE_FIELDS = [
  "parent",
  "order",
  "title",
  "slug",
  "published",
  "hideInMenu",
  "locked",
  // page details the backends now report on a history row
  // (haxtheweb/issues#3542 B6)
  "description",
  "tags",
];

/**
 * Keep only well formed {field, from, to} outline changes.
 * @param {*} changes from a listItemRevisions row
 * @returns {{field: string, from: string, to: string, fromId?: string,
 *   toId?: string}[]}
 */
export function normalizeStructureChanges(changes) {
  if (!Array.isArray(changes)) {
    return [];
  }
  const text = (v) => (v === undefined || v === null ? "" : String(v));
  return changes
    .filter(
      (c) =>
        c &&
        typeof c === "object" &&
        typeof c.field === "string" &&
        STRUCTURE_FIELDS.indexOf(c.field) !== -1,
    )
    .map((c) => {
      const out = { field: c.field, from: text(c.from), to: text(c.to) };
      if (c.fromId !== undefined && c.fromId !== null) {
        out.fromId = text(c.fromId);
      }
      if (c.toId !== undefined && c.toId !== null) {
        out.toId = text(c.toId);
      }
      return out;
    });
}

/**
 * Plain labels (i18n keys) for what an outline change did, most telling
 * first: Moved, Renamed, Address changed, Published / Unpublished, Hidden
 * from menus / Shown in menus, Locked / Unlocked. One key per kind.
 * @param {Object[]} changes normalized structure changes
 * @returns {string[]}
 */
export function structureLabelKeys(changes) {
  const has = {};
  (changes || []).forEach((c) => {
    has[c.field] = c;
  });
  const keys = [];
  if (has.parent || has.order) {
    keys.push("opMoved");
  }
  if (has.title) {
    keys.push("opRenamed");
  }
  if (has.slug) {
    keys.push("opAddressChanged");
  }
  if (has.published) {
    keys.push(has.published.to === "true" ? "opPublished" : "opUnpublished");
  }
  if (has.hideInMenu) {
    keys.push(has.hideInMenu.to === "true" ? "opHidden" : "opShown");
  }
  if (has.locked) {
    keys.push(has.locked.to === "true" ? "opLocked" : "opUnlocked");
  }
  if (has.description) {
    keys.push("opDescriptionChanged");
  }
  if (has.tags) {
    keys.push("opTagsChanged");
  }
  return keys;
}

/**
 * Index of the next older revision that changed the page's content, or -1.
 * Structure rows sit between content rows in the list and have no content
 * of their own to compare.
 */
export function previousContentIndex(revisions, index) {
  const list = revisions || [];
  for (let i = index + 1; i < list.length; i++) {
    if (list[i] && list[i].kind !== "structure") {
      return i;
    }
  }
  return -1;
}

/** index of the newest revision that changed the content, or -1 */
export function currentContentIndex(revisions) {
  return previousContentIndex(revisions, -1);
}

/** outline fields that are page details (the Page details form sets them) */
const DETAIL_FIELDS = [
  "title",
  "slug",
  "published",
  "hideInMenu",
  "locked",
  "description",
  "tags",
];

/**
 * Every filter chip a revision belongs to, so a chip's count matches the
 * rows that show what it names (haxtheweb/issues#3542 B4): an outline row
 * that renamed the page or changed its address is a Page details change
 * too, one that moved it is Structure, and the version that first wrote
 * the page's content (page added, site created) is Content.
 * @param {Object} revision a described revision
 * @returns {string[]}
 */
export function revisionFamilies(revision) {
  if (!revision) {
    return [];
  }
  const families = [revision.family];
  const add = (family) => {
    if (families.indexOf(family) === -1) {
      families.push(family);
    }
  };
  (revision.changes || []).forEach((c) => {
    if (DETAIL_FIELDS.indexOf(c.field) !== -1) {
      add("details");
    } else if (c.field === "parent" || c.field === "order") {
      add("structure");
    }
  });
  if (revision.family === "created" && revision.kind !== "structure") {
    add("content");
  }
  return families;
}

/**
 * Does a revision pass a filter chip? "created" and "other" only show
 * under All.
 */
export function revisionMatchesFilter(revision, filter) {
  if (!filter || filter === "all") {
    return true;
  }
  if (!revision) {
    return false;
  }
  const families = Array.isArray(revision.families)
    ? revision.families
    : [revision.family];
  return families.indexOf(filter) !== -1;
}

/**
 * Timestamp in ms from a revision's unix seconds, ms, or date string.
 */
export function revisionTime(revision) {
  if (!revision) {
    return 0;
  }
  const value = revision.timestamp;
  if (typeof value === "number" && value > 0) {
    return value < 1000000000000 ? value * 1000 : value;
  }
  if (typeof value === "string" && /^[0-9]+$/.test(value.trim())) {
    const n = parseInt(value, 10);
    return n < 1000000000000 ? n * 1000 : n;
  }
  const parsed = Date.parse(revision.date || "");
  return Number.isNaN(parsed) ? 0 : parsed;
}

/**
 * Group revisions (newest first) by local calendar day.
 * @param {Object[]} revisions
 * @param {number} [now] for tests
 * @returns {{key: string, kind: "today"|"yesterday"|"date", time: number,
 *   items: Object[]}[]}
 */
export function groupRevisionsByDay(revisions, now) {
  const today = new Date(typeof now === "number" ? now : Date.now());
  today.setHours(0, 0, 0, 0);
  const yesterday = new Date(today.getTime());
  yesterday.setDate(yesterday.getDate() - 1);
  const groups = [];
  let current = null;
  (revisions || []).forEach((revision) => {
    const time = revisionTime(revision);
    const day = new Date(time);
    day.setHours(0, 0, 0, 0);
    const key = time ? day.toISOString() : "unknown";
    if (!current || current.key !== key) {
      let kind = "date";
      if (time && day.getTime() === today.getTime()) {
        kind = "today";
      } else if (time && day.getTime() === yesterday.getTime()) {
        kind = "yesterday";
      }
      current = { key: key, kind: kind, time: time, items: [] };
      groups.push(current);
    }
    current.items.push(revision);
  });
  return groups;
}

const BLOCK_TAGS =
  "p,h1,h2,h3,h4,h5,h6,li,blockquote,pre,figcaption,td,th,dt,dd,summary,caption";

// inline tags: text in them runs on with the text around them
const INLINE_TAGS = new Set([
  "a",
  "abbr",
  "b",
  "bdi",
  "bdo",
  "br",
  "cite",
  "code",
  "data",
  "dfn",
  "em",
  "i",
  "img",
  "input",
  "kbd",
  "label",
  "mark",
  "option",
  "q",
  "s",
  "samp",
  "small",
  "span",
  "strong",
  "sub",
  "sup",
  "time",
  "u",
  "var",
  "wbr",
]);
// attributes HAX blocks keep their words in (a quiz's question, a
// figure's caption); read only on custom elements
const TEXT_ATTRIBUTES = ["question", "caption", "label", "alt", "title"];

/** words a custom element or form field holds in attributes, not text */
function attributeText(el) {
  const words = [];
  const tag = el.tagName.toLowerCase();
  if (tag.indexOf("-") !== -1) {
    TEXT_ATTRIBUTES.forEach((name) => {
      const value = el.getAttribute(name);
      if (value && value.trim()) {
        words.push(value.trim());
      }
    });
  }
  // a quiz's answers are inputs with a value
  if ((tag === "input" || tag === "option") && el.getAttribute("value")) {
    words.push(el.getAttribute("value").trim());
  }
  return words;
}

/**
 * Readable text of stored page HTML, one block per paragraph. Nothing is
 * rendered or run: DOMParser builds an inert document.
 *
 * Text outside paragraph-like blocks counts too, in document order: a link
 * or a quiz placed straight on the page is part of its text, so adding a
 * quiz shows as added and a link that stayed is not read as removed
 * (haxtheweb/issues#3542 B5).
 * @param {string} htmlString
 * @returns {string} blocks joined by blank lines
 */
export function htmlToText(htmlString) {
  const source = String(htmlString || "");
  if (!source.trim()) {
    return "";
  }
  if (typeof globalThis.DOMParser !== "function") {
    return source
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }
  const doc = new globalThis.DOMParser().parseFromString(
    "<body>" + source + "</body>",
    "text/html",
  );
  doc.querySelectorAll("script,style,template").forEach((el) => el.remove());
  const blocks = [];
  let loose = [];
  const flush = () => {
    const text = loose.join("").replace(/\s+/g, " ").trim();
    if (text) {
      blocks.push(text);
    }
    loose = [];
  };
  const walk = (node) => {
    node.childNodes.forEach((child) => {
      if (child.nodeType === 3) {
        loose.push(child.data);
        return;
      }
      if (child.nodeType !== 1) {
        return;
      }
      const tag = child.tagName.toLowerCase();
      if (child.matches(BLOCK_TAGS)) {
        // a block inside a block (li > p) is counted once, by its outer
        // block
        flush();
        loose.push(child.textContent);
        flush();
        return;
      }
      const inline = INLINE_TAGS.has(tag);
      if (!inline) {
        flush();
      }
      attributeText(child).forEach((words) => loose.push(` ${words} `));
      walk(child);
      if (!inline) {
        flush();
      }
    });
  };
  walk(doc.body);
  flush();
  return blocks.join("\n\n");
}

/** words, single spaces and paragraph breaks, kept in order */
export function tokenizeWords(text) {
  return String(text || "").match(/\n\n|[^\s]+|[ \t\n]+/g) || [];
}

// above this many cells the exact diff is too slow for the browser; the
// diff falls back to whole paragraphs
const MAX_DIFF_CELLS = 4000000;

/**
 * Longest-common-subsequence diff of two token lists.
 * @returns {{type: "eq"|"ins"|"del", text: string}[]} merged runs
 */
export function diffTokens(before, after) {
  const a = before || [];
  const b = after || [];
  let start = 0;
  while (start < a.length && start < b.length && a[start] === b[start]) {
    start++;
  }
  let endA = a.length;
  let endB = b.length;
  while (endA > start && endB > start && a[endA - 1] === b[endB - 1]) {
    endA--;
    endB--;
  }
  const ops = [];
  for (let i = 0; i < start; i++) {
    ops.push(["eq", a[i]]);
  }
  const midA = a.slice(start, endA);
  const midB = b.slice(start, endB);
  if (midA.length * midB.length > MAX_DIFF_CELLS) {
    midA.forEach((t) => ops.push(["del", t]));
    midB.forEach((t) => ops.push(["ins", t]));
  } else if (midA.length || midB.length) {
    const n = midA.length;
    const m = midB.length;
    // lengths of LCS of suffixes, one row at a time is not enough to walk
    // back, so keep the table as typed rows
    const table = new Array(n + 1);
    for (let i = 0; i <= n; i++) {
      table[i] = new Uint32Array(m + 1);
    }
    for (let i = n - 1; i >= 0; i--) {
      for (let j = m - 1; j >= 0; j--) {
        table[i][j] =
          midA[i] === midB[j]
            ? table[i + 1][j + 1] + 1
            : Math.max(table[i + 1][j], table[i][j + 1]);
      }
    }
    let i = 0;
    let j = 0;
    while (i < n && j < m) {
      if (midA[i] === midB[j]) {
        ops.push(["eq", midA[i]]);
        i++;
        j++;
      } else if (table[i + 1][j] >= table[i][j + 1]) {
        ops.push(["del", midA[i]]);
        i++;
      } else {
        ops.push(["ins", midB[j]]);
        j++;
      }
    }
    while (i < n) {
      ops.push(["del", midA[i++]]);
    }
    while (j < m) {
      ops.push(["ins", midB[j++]]);
    }
  }
  for (let i = endA; i < a.length; i++) {
    ops.push(["eq", a[i]]);
  }
  // merge neighbours of one type; whitespace between two changes of the
  // same kind joins them so a changed phrase reads as one run
  const runs = [];
  ops.forEach((op) => {
    const last = runs.length ? runs[runs.length - 1] : null;
    if (last && last.type === op[0]) {
      last.text += op[1];
    } else {
      runs.push({ type: op[0], text: op[1] });
    }
  });
  return runs;
}

/**
 * Word diff of two pages' text.
 * @param {string} beforeHtml older version
 * @param {string} afterHtml newer version
 * @returns {{runs: Object[], added: number, removed: number,
 *   changed: boolean}} added / removed count words
 */
export function diffPageText(beforeHtml, afterHtml) {
  const runs = diffTokens(
    tokenizeWords(htmlToText(beforeHtml)),
    tokenizeWords(htmlToText(afterHtml)),
  );
  let added = 0;
  let removed = 0;
  runs.forEach((run) => {
    const words = (run.text.match(/[^\s]+/g) || []).length;
    if (run.type === "ins") {
      added += words;
    } else if (run.type === "del") {
      removed += words;
    }
  });
  return {
    runs: runs,
    added: added,
    removed: removed,
    changed: added > 0 || removed > 0,
  };
}

/**
 * Line diff of two pages' stored HTML.
 * @returns {{runs: Object[], added: number, removed: number,
 *   changed: boolean}} added / removed count lines
 */
export function diffPageSource(beforeHtml, afterHtml) {
  const split = (s) =>
    String(s || "")
      .replace(/\r\n/g, "\n")
      .split("\n")
      .map((line) => line + "\n");
  const runs = diffTokens(split(beforeHtml), split(afterHtml));
  let added = 0;
  let removed = 0;
  runs.forEach((run) => {
    const lines = run.text.split("\n").length - 1;
    if (run.type === "ins") {
      added += lines;
    } else if (run.type === "del") {
      removed += lines;
    }
  });
  return {
    runs: runs,
    added: added,
    removed: removed,
    changed: added > 0 || removed > 0,
  };
}

/**
 * Shorten long unchanged stretches to a few words either side, so the
 * changes are what you read.
 * @param {Object[]} runs from diffTokens
 * @param {number} [context] words kept beside each change
 * @returns {Object[]} runs; a collapsed stretch is
 *   `{type: "skip", words: n}`
 */
export function collapseUnchanged(runs, context) {
  const keep = typeof context === "number" ? context : 12;
  const out = [];
  (runs || []).forEach((run, index) => {
    if (run.type !== "eq") {
      out.push(run);
      return;
    }
    const tokens = tokenizeWords(run.text);
    const wordIdx = [];
    tokens.forEach((t, i) => {
      if (/[^\s]/.test(t)) {
        wordIdx.push(i);
      }
    });
    const first = index === 0;
    const last = index === runs.length - 1;
    const head = first ? 0 : keep;
    const tail = last ? 0 : keep;
    if (wordIdx.length <= head + tail + 4) {
      out.push(run);
      return;
    }
    const headEnd = head > 0 ? wordIdx[head - 1] + 1 : 0;
    const tailStart = tail > 0 ? wordIdx[wordIdx.length - tail] : tokens.length;
    if (headEnd > 0) {
      out.push({ type: "eq", text: tokens.slice(0, headEnd).join("") });
    }
    out.push({ type: "skip", words: wordIdx.length - head - tail });
    if (tailStart < tokens.length) {
      out.push({ type: "eq", text: tokens.slice(tailStart).join("") });
    }
  });
  return out;
}

/**
 * Details that outline rows between two versions of the content already
 * account for. A rename saved from Structure only changes site.json, so the
 * page's own file first carries the new title at the next content edit; the
 * rename has its own row and is not that edit's doing.
 * @param {Object[]} revisions described revisions, newest first
 * @param {number} index the content revision
 * @param {number} parentIndex the version it is compared with, or -1
 * @returns {string[]} field names
 */
export function fieldsChangedBetween(revisions, index, parentIndex) {
  const list = revisions || [];
  const own = list[index] || {};
  const mine = (own.changes || []).map((c) => c.field);
  const fields = [];
  const end = parentIndex >= 0 ? parentIndex : list.length;
  for (let i = index + 1; i < end; i++) {
    const row = list[i] || {};
    (row.changes || []).forEach((c) => {
      if (mine.indexOf(c.field) === -1 && fields.indexOf(c.field) === -1) {
        fields.push(c.field);
      }
    });
  }
  return fields;
}

/** page fields a revision can carry (the .json variant, #2827) */
const META_FIELDS = [
  ["title", (m) => m.title],
  ["description", (m) => m.description],
  ["slug", (m) => m.slug],
  // a page is published unless it says otherwise; hidden and locked are off
  // unless set
  ["published", (m) => !(m.metadata && m.metadata.published === false)],
  ["hideInMenu", (m) => !!(m.metadata && m.metadata.hideInMenu)],
  ["locked", (m) => !!(m.metadata && m.metadata.locked)],
];

/**
 * Page details that differ between two revisions' item metadata.
 * @returns {{field: string, before: *, after: *}[]}
 */
export function diffItemMetadata(before, after) {
  if (!before || !after) {
    return [];
  }
  const changes = [];
  META_FIELDS.forEach(([field, read]) => {
    const a = read(before);
    const b = read(after);
    const norm = (v) =>
      v === undefined || v === null ? "" : typeof v === "string" ? v : v;
    if (JSON.stringify(norm(a)) !== JSON.stringify(norm(b))) {
      changes.push({ field: field, before: a, after: b });
    }
  });
  return changes;
}
