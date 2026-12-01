// node --test scripts/test/*.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  FLOOR,
  TOLERANCE,
  addedShift,
  cpuSlowdown,
  regression,
  themeFolder,
  themesForChanges,
  visibleThemes,
  warningAnnotation,
} from "../theme-shell-check.mjs";

const THEMES = {
  "clean-two": { path: "@haxtheweb/clean-two/clean-two.js" },
  "uswds-theme": { path: "@haxtheweb/uswds-theme/uswds-theme.js" },
  "coder-theme": { path: "@haxtheweb/papermod-theme/lib/coder-theme.js" },
  "papermod-theme": { path: "@haxtheweb/papermod-theme/papermod-theme.js" },
  "hidden-theme": { path: "@haxtheweb/hidden-theme/x.js", hidden: true },
  "bad-theme": { path: "@haxtheweb/bad-theme/x.js", terrible: true },
};

test("the themes the picker shows, and the folder each lives in", () => {
  assert.deepEqual(visibleThemes(THEMES), [
    "clean-two",
    "coder-theme",
    "papermod-theme",
    "uswds-theme",
  ]);
  assert.equal(themeFolder(THEMES["coder-theme"]), "papermod-theme");
  assert.equal(themeFolder({ path: "./custom/build/custom.es6.js" }), null);
  assert.equal(themeFolder(null), null);
});

test("a change reaches the themes in its folder, and the sentinels for shared code", () => {
  assert.deepEqual(
    themesForChanges(
      ["elements/papermod-theme/lib/HomageThemeBase.js"],
      THEMES,
    ),
    ["coder-theme", "papermod-theme"],
  );
  // shared code: the sentinels that exist here
  assert.deepEqual(
    themesForChanges(
      ["elements/haxcms-elements/lib/core/HAXCMSLitElementTheme.js"],
      THEMES,
    ),
    ["clean-two", "papermod-theme", "uswds-theme"],
  );
  assert.deepEqual(
    themesForChanges(["elements/hidden-theme/x.js"], THEMES),
    [],
  );
  assert.deepEqual(themesForChanges(["README.md"], THEMES), []);
});

test("the shift a drawing adds: before takeover, plus after beyond plain", () => {
  const results = {
    "drawn|1280|home": { cls: 0.1, before: 0.02, after: 0.08 },
    "plain|1280|home": { cls: 0.05 },
    "drawn|412|home": { cls: 0.3, before: 0, after: 0.3 },
    "plain|412|home": { cls: 0.29 },
    "drawn|1280|nested": { cls: 0.2, before: 0.2, after: 0 },
    "plain|1280|nested": { cls: null },
    "drawn|412|nested": { cls: null },
  };
  const { added, where } = addedShift(results);
  // 1280 nested: 0.2 before takeover, plain didn't load
  assert.equal(added, 0.2);
  assert.match(where, /^1280 nested/);
  assert.deepEqual(addedShift({}), { added: 0, where: "" });
});

test("a regression: past baseline plus tolerance and the floor, or no longer drawn", () => {
  assert.deepEqual(regression({ added: FLOOR, drawn: true }, null), []);
  assert.equal(
    regression({ added: FLOOR + 0.01, drawn: true }, null).length,
    1,
  );
  // a baseline above the floor allows its value plus the tolerance
  const known = { added: 0.3, drawn: true };
  assert.deepEqual(
    regression({ added: 0.3 + TOLERANCE - 0.001, drawn: true }, known),
    [],
  );
  assert.equal(
    regression({ added: 0.3 + TOLERANCE + 0.01, drawn: true }, known).length,
    1,
  );
  assert.deepEqual(regression({ added: 0, drawn: false }, known), [
    "no longer drawn",
  ]);
  // one that was never drawn isn't held to it
  assert.deepEqual(
    regression({ added: 0, drawn: false }, { added: 0, drawn: false }),
    [],
  );
  assert.deepEqual(regression(null, known), []);
});

test("cpuSlowdown: 1 to 20 times, anything else is full speed", () => {
  assert.equal(cpuSlowdown("6"), 6);
  assert.equal(cpuSlowdown("1.5"), 1.5);
  assert.equal(cpuSlowdown("20"), 20);
  for (const value of ["", null, undefined, "0", "0.5", "21", "fast", "-4"]) {
    assert.equal(cpuSlowdown(value), 1, String(value));
  }
});

test("warningAnnotation: one line, whatever the text holds", () => {
  assert.equal(
    warningAnnotation("glossy-portfolio-theme: adds 0.21"),
    "::warning title=Server-drawn theme::glossy-portfolio-theme: adds 0.21",
  );
  assert.equal(
    warningAnnotation("a\nb\r100%"),
    "::warning title=Server-drawn theme::a%0Ab%0D100%25",
  );
});
