// The reading contrast matrix runs in parts so no one test file runs past
// the runner's per-file time limit (haxtheweb/issues#3542 I2)
import "@haxtheweb/papermod-theme/lib/chirpy-theme.js";
import "@haxtheweb/carbon-theme/carbon-theme.js";
import "@haxtheweb/fluent-theme/fluent-theme.js";
import "@haxtheweb/material-theme/material-theme.js";
import "@haxtheweb/patternfly-theme/patternfly-theme.js";
import "@haxtheweb/primer-theme/primer-theme.js";
import { contrastMatrix } from "./reading-contrast-matrix-shared.js";

contrastMatrix(
  [
    "chirpy-theme",
    "carbon-theme",
    "fluent-theme",
    "material-theme",
    "patternfly-theme",
    "primer-theme",
  ],
  "part 2 of 3",
);
