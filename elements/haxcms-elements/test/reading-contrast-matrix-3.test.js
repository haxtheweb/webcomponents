// The reading contrast matrix runs in parts so no one test file runs past
// the runner's per-file time limit (haxtheweb/issues#3542 I2)
import "@haxtheweb/shadcn-theme/shadcn-theme.js";
import "@haxtheweb/spectrum-theme/spectrum-theme.js";
import "@haxtheweb/tailwind-theme/tailwind-theme.js";
import "@haxtheweb/uswds-theme/uswds-theme.js";
import "@haxtheweb/webawesome-theme/webawesome-theme.js";
import { contrastMatrix } from "./reading-contrast-matrix-shared.js";

contrastMatrix(
  [
    "shadcn-theme",
    "spectrum-theme",
    "tailwind-theme",
    "uswds-theme",
    "webawesome-theme",
  ],
  "part 3 of 3",
);
