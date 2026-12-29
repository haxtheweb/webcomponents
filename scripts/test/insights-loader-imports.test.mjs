// node --test scripts/test/*.test.mjs
//
// Reports' loader (haxcms-elements insights-loader.js) is also read outside a
// page: the hax CLI's `site:report` imports it in a plain process to run the
// same checks. So nothing it loads up front may need a page to load. Lit and
// the translation system do, and came in through one message helper
// (haxtheweb/issues#3593 X3). This walks what the loader imports up front
// and fails when anything from outside this repo is among it.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ELEMENTS = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
  "..",
  "elements",
);
const LOADER = path.join(
  ELEMENTS,
  "haxcms-elements/lib/core/insights/insights-loader.js",
);
// import ... from "x", export ... from "x", import "x" (not await import())
const STATIC =
  /^\s*(?:import|export)\s[^;]*?from\s*"([^"]+)"|^\s*import\s*"([^"]+)"/gm;

function resolve(spec, from) {
  if (spec.startsWith(".")) {
    return path.normalize(path.join(path.dirname(from), spec));
  }
  const ours = /^@haxtheweb\/([^/]+)\/(.*)$/.exec(spec);
  return ours ? path.join(ELEMENTS, ours[1], ours[2]) : `outside:${spec}`;
}

/** every file the loader imports up front, each with the file that asked */
function upFront(entry) {
  const askedBy = new Map([[entry, null]]);
  const todo = [entry];
  while (todo.length) {
    const file = todo.pop();
    if (file.startsWith("outside:") || !fs.existsSync(file)) {
      continue;
    }
    const source = fs.readFileSync(file, "utf8");
    for (const match of source.matchAll(STATIC)) {
      const next = resolve(match[1] || match[2], file);
      if (!askedBy.has(next)) {
        askedBy.set(next, file);
        todo.push(next);
      }
    }
  }
  return askedBy;
}

test("Reports' loader loads nothing up front that needs a page", () => {
  assert.ok(fs.existsSync(LOADER), "the loader is where this test looks");
  const askedBy = upFront(LOADER);
  assert.ok(askedBy.size > 5, "its imports were followed");
  const outside = [...askedBy.keys()]
    .filter((file) => file.startsWith("outside:"))
    .map((file) => {
      const chain = [];
      for (let at = file; at; at = askedBy.get(at)) {
        chain.push(at.replace(`${ELEMENTS}${path.sep}`, ""));
      }
      return chain.join(" <- ");
    });
  assert.deepEqual(outside, []);
});

test("the walk sees an outside package when there is one", () => {
  // the message helper itself does bring Lit in: the walk has to notice
  const askedBy = upFront(
    path.join(ELEMENTS, "haxcms-elements/lib/core/utils/HAXCMSApiMessages.js"),
  );
  assert.ok([...askedBy.keys()].some((file) => file.startsWith("outside:")));
});
