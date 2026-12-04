/**
 * Copyright 2026 cjh6976-prog, Brandon Park, The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 */
// Import just the browser-safe entry points used by the syntax check.
import parse from "css-tree/parser";
import { tokenize, tokenTypes } from "css-tree/tokenizer";

const broadTags = new Set([
  "p",
  "a",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "ol",
  "ul",
  "li",
  "dl",
  "blockquote",
  "img",
  "button",
]);
const groupingRules = new Set([
  "media",
  "supports",
  "layer",
  "container",
  "starting-style",
]);

function collectBroadSelectors(rules, tags) {
  rules.forEach((rule) => {
    if (rule.type === "Atrule" && groupingRules.has(rule.name.toLowerCase())) {
      if (rule.block) collectBroadSelectors(rule.block.children, tags);
    } else if (
      rule.type === "Rule" &&
      rule.prelude.type === "SelectorList" &&
      rule.block.children.some((node) => node.type === "Declaration")
    ) {
      rule.prelude.children.forEach(({ children }) => {
        const node = children.first;
        if (children.size !== 1 || node.type !== "TypeSelector") return;
        const tag = node.name.toLowerCase();
        if (broadTags.has(tag)) tags.add(tag);
      });
    }
  });
}

/** Check stylesheet syntax without applying or rewriting the user's CSS. */
export function validateCSS(code, { selectorAdvice = false } = {}) {
  let firstError;
  let stylesheet;
  const blocks = [];
  const closingTokens = new Map([
    [tokenTypes.Function, tokenTypes.RightParenthesis],
    [tokenTypes.LeftParenthesis, tokenTypes.RightParenthesis],
    [tokenTypes.LeftSquareBracket, tokenTypes.RightSquareBracket],
    [tokenTypes.LeftCurlyBracket, tokenTypes.RightCurlyBracket],
  ]);

  // CSS parsers can silently close blocks at EOF. Report unfinished drafts
  // explicitly, using CSS tokens so brackets inside strings/URLs are ignored.
  tokenize(code, (type, start) => {
    let message;
    if (closingTokens.has(type)) {
      blocks.push({ expected: closingTokens.get(type), start });
    } else if (
      [
        tokenTypes.RightParenthesis,
        tokenTypes.RightSquareBracket,
        tokenTypes.RightCurlyBracket,
      ].includes(type)
    ) {
      const block = blocks.pop();
      if (!block || block.expected !== type)
        message = "Unexpected closing bracket.";
    } else if (type === tokenTypes.BadString || type === tokenTypes.BadUrl) {
      message = "Malformed string or URL.";
    }
    if (message && !firstError) firstError = { offset: start, message };
  });

  if (!firstError && blocks.length) {
    firstError = {
      offset: blocks[0].start,
      message: "Unclosed block or function.",
    };
  }

  try {
    stylesheet = parse(code, {
      positions: true,
      onParseError(error) {
        if (!firstError) firstError = error;
      },
    });
  } catch (error) {
    if (error.name !== "SyntaxError") throw error;
    if (!firstError) firstError = error;
  }

  if (firstError) {
    if (firstError.line === undefined) {
      const lines = code.slice(0, firstError.offset).split(/\r\n|[\r\n\f]/);
      firstError.line = lines.length;
      firstError.column = lines[lines.length - 1].length + 1;
    }
    return {
      valid: false,
      line: firstError.line,
      column: firstError.column,
      message: `CSS syntax error at line ${firstError.line}, column ${firstError.column}: ${firstError.message}`,
    };
  }

  const broadSelectors = selectorAdvice ? new Set() : null;
  if (broadSelectors)
    collectBroadSelectors(stylesheet.children, broadSelectors);
  return {
    valid: true,
    message:
      "No CSS syntax errors found. Property values, browser support, and safety are not checked.",
    ...(broadSelectors ? { broadSelectors: [...broadSelectors] } : {}),
  };
}
