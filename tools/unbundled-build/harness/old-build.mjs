#!/usr/bin/env node
/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see LICENSE for full text.
 *
 * Run today's builder (polymer-build, the way `polymer build` drives it)
 * against a project, writing to a folder of our choosing instead of
 * ./build. `polymer build` hardcodes ./build, so this calls the same API
 * steps polymer-cli does (lib/commands/build.js and lib/build/build.js):
 * load and validate polymer.json, then for each build in it merge the
 * project's sources and dependencies, split HTML, run the optimize streams
 * with the build's js/css/html options plus `moduleResolution`, rejoin and
 * write to <out>/<build name>; and write the normalized config to
 * <out>/polymer.json.
 *
 * The parity harness only: this goes away with polymer (PR 2).
 *
 *   node tools/unbundled-build/harness/old-build.mjs --root <project> [--out <dir>]
 *     [--polymer-from <dir>]   where polymer-build/-cli are installed
 *                              (default: this repo)
 *   Without --out a fresh mkdtemp folder is used and printed.
 *   HAX_BUILD_CACHE=0 turns off the patched transform cache, as it does for
 *   `polymer build`.
 */
import console from "node:console";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import process from "node:process";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));

export async function oldBuild({ root, out, polymerFrom }) {
  const req = createRequire(path.join(polymerFrom, "package.json"));
  const { ProjectConfig } = req("polymer-project-config");
  const polymerBuild = req("polymer-build");
  const mergeStream = req("merge-stream");
  const vinylFs = req("vinyl-fs");
  const streams = req("polymer-cli/lib/build/streams");
  const config = ProjectConfig.loadConfigFromFile(
    path.join(root, "polymer.json"),
  );
  if (!config) {
    throw new Error(`no usable polymer.json in ${root}`);
  }
  config.validate();
  fs.mkdirSync(out, { recursive: true });
  const project = new polymerBuild.PolymerProject(config);
  const builds = config.builds && config.builds.length ? config.builds : [{}];
  for (const options of builds) {
    const name = options.name || "default";
    let stream = mergeStream(
      polymerBuild.forkStream(project.sources()),
      polymerBuild.forkStream(project.dependencies()),
    );
    const splitter = new polymerBuild.HtmlSplitter();
    stream = streams.pipeStreams([
      stream,
      splitter.split(),
      polymerBuild.getOptimizeStreams({
        html: options.html,
        css: options.css,
        js: Object.assign({}, options.js, {
          moduleResolution: project.config.moduleResolution,
        }),
        entrypointPath: project.config.entrypoint,
        rootDir: project.config.root,
      }),
      splitter.rejoin(),
    ]);
    stream = stream.pipe(vinylFs.dest(path.join(out, name)));
    await streams.waitFor(stream);
  }
  fs.writeFileSync(path.join(out, "polymer.json"), config.toJSON());
  return out;
}

async function main() {
  const argv = process.argv.slice(2);
  const opts = { polymerFrom: path.resolve(here, "../../..") };
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === "--root") opts.root = path.resolve(argv[(i += 1)]);
    else if (argv[i] === "--out") opts.out = path.resolve(argv[(i += 1)]);
    else if (argv[i] === "--polymer-from")
      opts.polymerFrom = path.resolve(argv[(i += 1)]);
    else throw new Error(`unknown argument ${argv[i]}`);
  }
  if (!opts.root) throw new Error("--root <project> is required");
  if (!opts.out) {
    opts.out = fs.mkdtempSync(path.join(os.tmpdir(), "hax-old-build-"));
  } else if (fs.existsSync(opts.out) && fs.readdirSync(opts.out).length) {
    throw new Error(`--out ${opts.out} is not empty`);
  }
  // polymer resolves globs and the entrypoint against the working directory
  process.chdir(opts.root);
  const started = process.hrtime.bigint();
  await oldBuild(opts);
  const ms = Number(process.hrtime.bigint() - started) / 1e6;
  console.log(`old build: ${opts.out} (${(ms / 1000).toFixed(1)}s)`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
