// The reading contrast matrix runs in parts so no one test file runs past
// the runner's per-file time limit (haxtheweb/issues#3542 I2)
import "@haxtheweb/clean-one/clean-one.js";
import "@haxtheweb/learn-two-theme/learn-two-theme.js";
import "@haxtheweb/bootstrap-theme/bootstrap-theme.js";
import "@haxtheweb/book-theme/book-theme.js";
import "@haxtheweb/spacebook-theme/spacebook-theme.js";
import "@haxtheweb/papermod-theme/papermod-theme.js";
import { contrastMatrix } from "./reading-contrast-matrix-shared.js";

contrastMatrix(
  [
    "clean-one",
    "learn-two-theme",
    "bootstrap-theme",
    "book-theme",
    "spacebook-theme",
    "papermod-theme",
  ],
  "part 1 of 3",
);
