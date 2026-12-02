/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 *
 * Find the import specifiers in a module and replace exactly those
 * characters. Nothing else in a file is touched (SPEC.md, "JavaScript").
 */
import { init, parse } from "es-module-lexer";

export const ready = init;

/**
 * The specifiers of a module that resolution applies to, in source order:
 * static imports, `export ... from`, and dynamic imports whose argument is
 * a string literal. Each is { start, end, value } where start/end delimit
 * the characters between the quotes and value is the unescaped text.
 * Throws when the lexer cannot read the source.
 */
export function findSpecifiers(source) {
  const [imports] = parse(source);
  const out = [];
  for (const imp of imports) {
    if (imp.n === undefined) {
      // import.meta, or a dynamic import of a non-literal: left alone
      continue;
    }
    if (imp.d === -1) {
      out.push({ start: imp.s, end: imp.e, value: imp.n, dynamic: false });
    } else if (imp.d >= 0) {
      const q = source[imp.s];
      if (q !== '"' && q !== "'") {
        continue;
      }
      out.push({
        start: imp.s + 1,
        end: imp.e - 1,
        value: imp.n,
        dynamic: true,
      });
    }
  }
  return out;
}

/** escape a path for the quote it is written inside */
function escapeFor(text, quote) {
  return text
    .replace(/\\/g, "\\\\")
    .replace(quote === "'" ? /'/g : /"/g, `\\${quote}`);
}

/**
 * Replace specifiers in `source`. `edits` is [{ start, end, text }] in
 * source order; each replaces source.slice(start, end), which sits between
 * quotes, so the text is escaped for that quote.
 */
export function splice(source, edits) {
  if (!edits.length) {
    return source;
  }
  let out = "";
  let last = 0;
  for (const e of edits) {
    const quote = source[e.start - 1];
    out += source.slice(last, e.start) + escapeFor(e.text, quote);
    last = e.end;
  }
  return out + source.slice(last);
}

// an end tag is `</script` followed by anything up to `>` (`</script >`,
// `</script\tfoo>`), as browsers end a script element
const SCRIPT = /<script\b([^>]*)>([\s\S]*?)<\/script\b[^>]*>/gi;
const ATTR = (name) =>
  new RegExp(
    `(?:^|\\s)${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s"'>]+))`,
    "i",
  );

function attr(attrs, name) {
  const m = ATTR(name).exec(attrs);
  return m ? m[1] || m[2] || m[3] || "" : null;
}

/**
 * The inline `<script type="module">` blocks of an HTML document, as
 * { start, end } offsets of their text, in order. Classic and external
 * scripts are not included.
 */
export function inlineModuleScripts(html) {
  const out = [];
  SCRIPT.lastIndex = 0;
  let m;
  while ((m = SCRIPT.exec(html))) {
    const attrs = m[1];
    if (attr(attrs, "src") !== null) continue;
    const type = attr(attrs, "type");
    if (!type || type.toLowerCase() !== "module") continue;
    const start = m.index + m[0].indexOf(">") + 1;
    out.push({ start, end: start + m[2].length });
  }
  return out;
}

/**
 * What an HTML entrypoint loads by URL: <script src> and
 * <link rel=stylesheet href> values, in order. Only followed for
 * entrypoints, as the old build did.
 */
export function htmlReferences(html) {
  const refs = [];
  const tag = /<(script|link)\b([^>]*)>/gi;
  let m;
  while ((m = tag.exec(html))) {
    if (m[1].toLowerCase() === "script") {
      const src = attr(m[2], "src");
      if (src) refs.push(src);
    } else {
      const rel = attr(m[2], "rel");
      const href = attr(m[2], "href");
      if (
        href &&
        rel &&
        rel.toLowerCase().split(/\s+/).includes("stylesheet")
      ) {
        refs.push(href);
      }
    }
  }
  return refs;
}
