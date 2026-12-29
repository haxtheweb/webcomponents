/**
 * Copyright 2026 The Pennsylvania State University
 * @license Apache-2.0, see License.md for full text.
 */
import { expect } from "@open-wc/testing";
import { DDDStyleGuidePresets } from "@haxtheweb/d-d-d/lib/DDDStyleGuidePresets.js";

// A Kit page ships blocks already styled from the style guide. Each one has
// to carry everything its preset sets: the editor writes the preset's
// attributes back onto a block when it is touched, so a Kit block that is
// missing one changes on its first edit, and touched and untouched blocks of
// the same style look different (haxtheweb/issues#3593, T8).
const SKELETONS = [
  "academic",
  "art-portfolio",
  "audio-tour",
  "blog",
  "club-website",
  "department",
  "docs",
  "isc-graduate-portfolio",
  "landing-page",
  "online-course",
  "portfolio",
  "resume-journey",
  "studio-user-template",
  "writing",
];

describe("Kit skeletons and the style guide", () => {
  for (const name of SKELETONS) {
    it(`${name}: every styled block matches its preset`, async () => {
      const response = await fetch(
        new URL(`../demo/skeletons/${name}.json`, import.meta.url),
      );
      expect(response.ok, `${name}.json loads`).to.equal(true);
      const skeleton = await response.json();
      const problems = [];
      // page content sits at different depths; take every string that holds
      // a styled block, wherever it is
      const contents = [];
      const collect = (value) => {
        if (typeof value === "string") {
          if (value.indexOf("data-style-guide") !== -1) {
            contents.push(value);
          }
        } else if (value && typeof value === "object") {
          Object.values(value).forEach(collect);
        }
      };
      collect(skeleton);
      for (const content of contents) {
        const holder = document.createElement("template");
        holder.innerHTML = content;
        for (const block of holder.content.querySelectorAll(
          "[data-style-guide]",
        )) {
          const key = block.getAttribute("data-style-guide");
          const preset = DDDStyleGuidePresets[key];
          if (!preset) {
            problems.push(`unknown preset "${key}"`);
            continue;
          }
          for (const [attr, value] of Object.entries(preset.properties || {})) {
            if (block.getAttribute(attr) !== value) {
              problems.push(
                `<${block.localName}> ${key} needs ${attr}="${value}"`,
              );
            }
          }
        }
      }
      expect(problems, problems.join("\n")).to.deep.equal([]);
    });
  }
});
