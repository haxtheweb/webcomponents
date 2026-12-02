/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 *
 * Module specifier resolution, the way the old build did it (SPEC.md,
 * "Specifier resolution"): node resolution from the importing file, a
 * package's entry taken from `module`, then `jsnext:main`, then `main`,
 * `exports` and `browser` ignored, symlinks left as they are, and the result
 * written relative to the importing file.
 *
 * It is the algorithm of `resolve` 1.22's sync resolver with the options
 * polymer-analyzer passed it (moduleDirectory bower_components and
 * node_modules, extensions .js .json .node, no realpath), written out so
 * every file system question is asked once per run.
 */
import { isBuiltin } from "node:module";
import fs from "node:fs";
import path from "node:path";

export const MODULE_DIRECTORIES = ["bower_components", "node_modules"];
export const EXTENSIONS = [".js", ".json", ".node"];

const PATH_SPECIFIER = /^(?:\.\.?(?:\/|$)|\/|([A-Za-z]:)?[/\\])/;

/** is this a full URL (left as it is)? */
export function isUrl(specifier) {
  return URL.canParse(specifier);
}

/** the specifier text written for `target` when imported from `importer` */
export function relativeSpecifier(importer, target) {
  let rel = path.relative(path.dirname(importer), target);
  if (path.sep === "\\") {
    rel = rel.replace(/\\/g, "/");
  }
  if (!/^\.{0,2}\//.test(rel)) {
    rel = `./${rel}`;
  }
  return rel;
}

/**
 * A resolver for one run. All answers about the file system are memoized,
 * so build one per run (files do not change during a build).
 */
export function createResolver() {
  const stats = new Map();
  const packages = new Map();
  const results = new Map();

  const stat = (p) => {
    let s = stats.get(p);
    if (s === undefined) {
      try {
        const st = fs.statSync(p, { throwIfNoEntry: false });
        s = !st ? 0 : st.isFile() || st.isFIFO() ? 1 : st.isDirectory() ? 2 : 0;
      } catch (e) {
        s = 0;
      }
      stats.set(p, s);
    }
    return s;
  };
  const isFile = (p) => stat(p) === 1;
  const isDirectory = (p) => stat(p) === 2;

  /** package.json of a folder with the entry field chosen, or null */
  const readPackage = (dir) => {
    if (packages.has(dir)) {
      return packages.get(dir);
    }
    let pkg = null;
    const file = path.join(dir, "package.json");
    if (isFile(file)) {
      try {
        pkg = JSON.parse(fs.readFileSync(file, "utf8"));
      } catch (e) {
        pkg = null;
      }
      if (pkg && typeof pkg === "object") {
        pkg.main = pkg.module || pkg["jsnext:main"] || pkg.main;
      }
    }
    packages.set(dir, pkg);
    return pkg;
  };

  const loadAsFile = (x) => {
    if (isFile(x)) {
      return x;
    }
    for (const ext of EXTENSIONS) {
      if (isFile(x + ext)) {
        return x + ext;
      }
    }
    return null;
  };

  const loadAsDirectory = (x) => {
    const pkg = readPackage(x);
    if (pkg && pkg.main) {
      if (typeof pkg.main !== "string") {
        // resolve throws here; the old build then left the specifier alone
        throw new Error(`package "${pkg.name}" main must be a string`);
      }
      const main = pkg.main === "." || pkg.main === "./" ? "index" : pkg.main;
      const m = loadAsFile(path.resolve(x, main));
      if (m) return m;
      const n = loadAsDirectory(path.resolve(x, main));
      if (n) return n;
    }
    return loadAsFile(path.join(x, "index"));
  };

  /** every folder a bare specifier is looked up in, nearest first */
  const moduleDirs = (start) => {
    const dirs = [];
    let dir = start;
    for (;;) {
      for (const m of MODULE_DIRECTORIES) {
        dirs.push(path.join(dir, m));
      }
      const parent = path.dirname(dir);
      if (parent === dir) {
        break;
      }
      dir = parent;
    }
    return dirs;
  };

  const loadNodeModules = (x, start) => {
    for (const modulesDir of moduleDirs(start)) {
      const candidate = path.join(modulesDir, x);
      if (isDirectory(path.dirname(candidate))) {
        const m = loadAsFile(candidate);
        if (m) return m;
        const n = loadAsDirectory(candidate);
        if (n) return n;
      }
    }
    return null;
  };

  /**
   * The absolute file `specifier` names from `importer` (an absolute path),
   * or null when it does not resolve. URLs and Node built-ins return null.
   */
  const resolveFile = (specifier, importer) => {
    const basedir = path.dirname(importer);
    const key = PATH_SPECIFIER.test(specifier)
      ? `${basedir}\0${specifier}`
      : // a bare specifier resolves the same from every file in one folder
        `${basedir}\0bare\0${specifier}`;
    if (results.has(key)) {
      return results.get(key);
    }
    let found = null;
    try {
      if (isUrl(specifier)) {
        found = null;
      } else if (PATH_SPECIFIER.test(specifier)) {
        let res = path.resolve(basedir, specifier);
        if (
          specifier === "." ||
          specifier === ".." ||
          specifier.endsWith("/")
        ) {
          res += "/";
        }
        found = loadAsFile(res) || loadAsDirectory(res);
      } else if (isBuiltin(specifier)) {
        found = null;
      } else {
        found = loadNodeModules(specifier, basedir);
      }
    } catch (e) {
      found = null;
    }
    results.set(key, found);
    return found;
  };

  return { resolveFile, isFile, isDirectory };
}

/**
 * What the old build wrote for one specifier: { specifier, file }.
 * `specifier` is the text to write (the input itself when it is a URL or does
 * not resolve); `file` is the absolute path it resolved to, or null.
 * `unresolvedBare` is true for a bare specifier that did not resolve (the
 * old build warned about those).
 */
export function resolveSpecifier(resolver, specifier, importer) {
  if (isUrl(specifier)) {
    return { specifier, file: null, unresolvedBare: false };
  }
  const file = resolver.resolveFile(specifier, importer);
  if (!file) {
    return {
      specifier,
      file: null,
      unresolvedBare: !/^\.{0,2}\//.test(specifier) && !isBuiltin(specifier),
    };
  }
  return {
    specifier: relativeSpecifier(importer, file),
    file,
    unresolvedBare: false,
  };
}
