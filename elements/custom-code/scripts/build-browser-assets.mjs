// Browser dependencies are bundled ahead of time, never by the HAX server.
import { build } from "esbuild";
import { URL, fileURLToPath } from "node:url";
const root = new URL("../", import.meta.url);
for (const name of ["validate-javascript", "validate-css"]) {
  await build({
    entryPoints: [
      fileURLToPath(new URL(`scripts/validation/${name}.js`, root)),
    ],
    outfile: fileURLToPath(new URL(`lib/dist/${name}.js`, root)),
    bundle: true,
    format: "esm",
    platform: "browser",
    target: "es2022",
    minify: true,
    legalComments: "eof",
  });
}
await build({
  entryPoints: [fileURLToPath(new URL("preview/preview-components.js", root))],
  outfile: fileURLToPath(new URL("lib/dist/preview-components.js", root)),
  bundle: true,
  format: "iife",
  platform: "browser",
  target: "es2022",
  minify: true,
  legalComments: "eof",
  define: { "import.meta.url": "document.baseURI" },
});
