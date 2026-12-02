/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 *
 * List files under a folder, fast: what the build scripts used glob v7's
 * `<dir>/**\/*.js` for, without its per-entry lstat calls (most of the time
 * the release chain's discovery steps spent was glob walking locale folders
 * and vendor copies).
 *
 * It matches what those globs returned:
 * - dot files and dot folders are skipped, as `**` and `*` skip them;
 * - folders named in `skipDirs` are not entered at any depth (the
 *   `<dir>/**\/demo/**` style ignore patterns);
 * - a symlink to a folder is followed, unless it leads back to a folder
 *   above it (a loop);
 * - paths are `${prefix}${path relative to dir}` with forward slashes,
 *   sorted by code unit (plain .sort()), the order master's glob 9+
 *   callers settled on so the committed registries do not reorder.
 *
 *   listFiles("elements", {
 *     prefix: "./elements/",
 *     skipDirs: ["demo", "test", "node_modules"],
 *     include: (name) => name.endsWith(".js"),
 *   });
 */
import fs from "node:fs";
import path from "node:path";

export function listFiles(
  dir,
  { prefix = "", skipDirs = [], include = () => true } = {},
) {
  const out = [];
  const skip = new Set(skipDirs);
  // the real folders on the way down: a symlink back to one of them is a
  // loop and is not followed (the same folder reached by two paths is
  // listed under both, as glob listed it)
  const visit = (abs, rel, ancestors) => {
    let real;
    try {
      real = fs.realpathSync(abs);
    } catch (e) {
      return;
    }
    if (ancestors.has(real)) return;
    const here = new Set(ancestors).add(real);
    let entries;
    try {
      entries = fs.readdirSync(abs, { withFileTypes: true });
    } catch (e) {
      return;
    }
    for (const entry of entries) {
      if (entry.name.startsWith(".")) continue;
      const childAbs = path.join(abs, entry.name);
      const childRel = rel ? `${rel}/${entry.name}` : entry.name;
      let isDir = entry.isDirectory();
      let isFile = entry.isFile();
      if (entry.isSymbolicLink()) {
        const st = fs.statSync(childAbs, { throwIfNoEntry: false });
        isDir = !!st && st.isDirectory();
        isFile = !!st && st.isFile();
      }
      if (isDir) {
        if (!skip.has(entry.name)) visit(childAbs, childRel, here);
      } else if (isFile && include(entry.name, childRel)) {
        out.push(`${prefix}${childRel}`);
      }
    }
  };
  visit(path.resolve(dir), "", new Set());
  return out.sort();
}
